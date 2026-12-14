// E-Rechnung nach EN 16931 im deutschen Format XRechnung 3.0 (UBL 2.1).
// Reine Funktionen ohne DOM - in Node testbar (tests/erechnung.test.mjs).
//
// Seit 1.1.2025 müssen Unternehmen E-Rechnungen empfangen können, die
// Pflicht zum Ausstellen gilt ab 2027/2028 (§ 14 UStG). Eine XRechnung ist
// die rechtlich maßgebliche Rechnung, das PDF ist dann nur die Ansicht.
// Bei Privatkunden reicht weiterhin das PDF.
import { summen, positionsBetrag, rundeCent, kundenName, belegBetraege } from './logik.js';

export const XRECHNUNG_ID = 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0';

// Einheiten -> UN/ECE Recommendation 20/21 (in XRechnung zugelassen)
const EINHEITEN = [
  [/^(std|h|stunde|stunden|std\.)$/, 'HUR'],
  [/^(min|minute|minuten)$/, 'MIN'],
  [/^(tag|tage|tg)$/, 'DAY'],
  [/^(woche|wochen)$/, 'WEE'],
  [/^(monat|monate|mon)$/, 'MON'],
  [/^(m²|m2|qm)$/, 'MTK'],
  [/^(m³|m3|cbm)$/, 'MTQ'],
  [/^(m|lfm|lfdm|meter)$/, 'MTR'],
  [/^(km)$/, 'KMT'],
  [/^(cm)$/, 'CMT'],
  [/^(mm)$/, 'MMT'],
  [/^(kg)$/, 'KGM'],
  [/^(g)$/, 'GRM'],
  [/^(t|to|tonne|tonnen)$/, 'TNE'],
  [/^(l|ltr|liter)$/, 'LTR'],
  [/^(pauschal|psch|pau|ls|pauschale)$/, 'LS'],
  [/^(satz|set)$/, 'SET'],
  [/^(paar)$/, 'PR'],
  [/^(rolle|rollen)$/, 'XRO'],
  [/^(sack|säcke)$/, 'XSA'],
  [/^(eimer)$/, 'XBJ'],
  [/^(karton|kartons)$/, 'XCT'],
  [/^(palette|paletten)$/, 'XPX'],
  [/^(paket|pakete|pkt|pack)$/, 'XPK'],
  [/^(stk|stück|st|stck|x)$/, 'H87'],
];

export function einheitCode(einheit) {
  const e = String(einheit || '').trim().toLowerCase().replace(/\.$/, '');
  for (const [muster, code] of EINHEITEN) if (muster.test(e)) return code;
  return 'C62'; // "Einheit" - neutraler Standard
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const betrag = (n) => rundeCent(n).toFixed(2);
const zahl = (n) => String(Math.round((Number(n) || 0) * 10000) / 10000);
const el = (name, wert, attrs = '') => (wert === undefined || wert === null || wert === '' ? '' : `<${name}${attrs}>${esc(wert)}</${name}>`);
const eur = ' currencyID="EUR"';

/**
 * Prüft, ob alle Pflichtangaben für eine XRechnung vorliegen.
 * Liefert eine Liste verständlicher Hinweise (leer = alles da).
 */
export function fehlendeAngaben({ betrieb = {}, kunde = {} } = {}) {
  const f = [];
  if (!betrieb.firmenname) f.push('Firmenname (Firmendaten)');
  if (!betrieb.strasse || !betrieb.plz || !betrieb.ort) f.push('Anschrift deines Betriebs (Firmendaten)');
  if (!betrieb.email) f.push('E-Mail deines Betriebs (Firmendaten)');
  if (!betrieb.telefon) f.push('Telefon deines Betriebs (Firmendaten)');
  if (!betrieb.ustId && !betrieb.steuernummer) f.push('USt-IdNr. oder Steuernummer (Firmendaten)');
  if (!betrieb.iban) f.push('IBAN (Firmendaten)');
  if (!kunde) { f.push('Kunde'); return f; }
  if (!kunde.email) f.push('E-Mail des Kunden (dorthin geht die E-Rechnung)');
  if (!kunde.strasse || !kunde.plz || !kunde.ort) f.push('Anschrift des Kunden');
  return f;
}

function adresse({ strasse, plz, ort }) {
  return `<cac:PostalAddress>${el('cbc:StreetName', strasse)}${el('cbc:CityName', ort)}${el('cbc:PostalZone', plz)}<cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>`;
}

function steuerKategorie(tag, { kleinunternehmer, steuersatz }, mitGrund) {
  return kleinunternehmer
    ? `<cac:${tag}><cbc:ID>E</cbc:ID><cbc:Percent>0</cbc:Percent>${mitGrund ? '<cbc:TaxExemptionReason>Kleinunternehmer gemäß § 19 UStG</cbc:TaxExemptionReason>' : ''}<cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:${tag}>`
    : `<cac:${tag}><cbc:ID>S</cbc:ID><cbc:Percent>${zahl(steuersatz)}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:${tag}>`;
}

/**
 * XRechnung (UBL Invoice) für eine Rechnung oder Stornorechnung.
 * beleg: projekt.rechnung bzw. ein Storno-Beleg ({ ..., storno: true,
 * bezug: { nummer, datum } }). Bei Storno werden die Mengen negativ.
 */
export function xrechnungXml({ beleg, betrieb, kunde, projekt = {} }) {
  const fehlt = fehlendeAngaben({ betrieb, kunde });
  if (fehlt.length) throw new Error(`Für die E-Rechnung fehlt noch: ${fehlt.join(', ')}.`);
  const istStorno = !!beleg.storno;
  const faktor = istStorno ? -1 : 1;
  const steuer = { kleinunternehmer: !!beleg.kleinunternehmer, steuersatz: Number(beleg.steuersatz) || 0 };
  const positionen = (beleg.positionen || []).map((p) => ({ ...p, menge: faktor * (Number(p.menge) || 0) }));
  const s = summen(positionen, steuer);
  const gesamt = steuer.kleinunternehmer ? s.netto : s.brutto;
  // Schlussrechnung: bereits gezahlte Abschläge als Vorauszahlung (BT-113)
  const bb = belegBetraege(beleg);
  const vorausbezahlt = bb.abzuege.gesamt;
  const istAbschlag = !!beleg.abschlag && !istStorno;

  const notizen = [];
  if (istStorno) notizen.push(`Stornorechnung zu Rechnung ${beleg.bezug?.nummer || ''} vom ${beleg.bezug?.datum || ''}.${beleg.grund ? ` Grund: ${beleg.grund}` : ''}`);
  if (istAbschlag) notizen.push(`${beleg.lfd || 1}. Abschlagsrechnung${beleg.auftragNetto ? ` zum Auftrag über ${betrag(beleg.auftragNetto)} EUR netto` : ''}.`);
  if ((beleg.abschlaege || []).length) notizen.push(`Abzüglich Abschlagsrechnungen: ${beleg.abschlaege.map((a) => `${a.nummer} vom ${a.datum} (netto ${betrag(a.netto)} EUR, USt ${betrag(a.steuer)} EUR, brutto ${betrag(a.brutto)} EUR)`).join('; ')}.`);
  if (beleg.bericht) notizen.push(`Ausgeführte Arbeiten:\n${beleg.bericht}`);
  if (steuer.kleinunternehmer) notizen.push('Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.');
  if (projekt.ort) notizen.push(`Ausführungsort: ${projekt.ort}`);

  const verkaeuferSteuer = [
    betrieb.ustId ? `<cac:PartyTaxScheme><cbc:CompanyID>${esc(betrieb.ustId.replace(/\s+/g, ''))}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : '',
    betrieb.steuernummer ? `<cac:PartyTaxScheme><cbc:CompanyID>${esc(betrieb.steuernummer)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>FC</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : '',
  ].join('');
  // BR-CO-26: ohne USt-IdNr. muss eine Verkäuferkennung (BT-29) vorhanden sein
  const verkaeuferKennung = !betrieb.ustId && betrieb.steuernummer ? `<cac:PartyIdentification><cbc:ID>${esc(betrieb.steuernummer)}</cbc:ID></cac:PartyIdentification>` : '';

  const zeilen = positionen.map((p, i) => {
    const titel = String(p.bezeichnung || 'Position').slice(0, 200);
    return `<cac:InvoiceLine><cbc:ID>${i + 1}</cbc:ID>`
      + `<cbc:InvoicedQuantity unitCode="${einheitCode(p.einheit)}">${zahl(p.menge)}</cbc:InvoicedQuantity>`
      + `<cbc:LineExtensionAmount${eur}>${betrag(positionsBetrag(p))}</cbc:LineExtensionAmount>`
      + `<cac:Item>${el('cbc:Description', p.beschreibung)}<cbc:Name>${esc(titel)}</cbc:Name>${steuerKategorie('ClassifiedTaxCategory', steuer, false)}</cac:Item>`
      + `<cac:Price><cbc:PriceAmount${eur}>${zahl(Math.abs(Number(p.einzelpreis) || 0))}</cbc:PriceAmount></cac:Price>`
      + '</cac:InvoiceLine>';
  }).join('');

  const zahlung = istStorno
    ? 'Stornorechnung: Ein bereits gezahlter Betrag wird erstattet bzw. mit offenen Forderungen verrechnet.'
    : Number(beleg.zahlungszielTage) === 0 ? 'Zahlbar sofort ohne Abzug.' : `Zahlbar bis ${beleg.faelligAm} ohne Abzug.`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">`
    + `<cbc:CustomizationID>${XRECHNUNG_ID}</cbc:CustomizationID>`
    + '<cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>'
    + `<cbc:ID>${esc(beleg.nummer)}</cbc:ID>`
    + `<cbc:IssueDate>${esc(beleg.datum)}</cbc:IssueDate>`
    + (!istStorno && beleg.faelligAm ? `<cbc:DueDate>${esc(beleg.faelligAm)}</cbc:DueDate>` : '')
    + `<cbc:InvoiceTypeCode>${istStorno ? '384' : istAbschlag ? '326' : '380'}</cbc:InvoiceTypeCode>`
    + notizen.map((n) => el('cbc:Note', n)).join('')
    + '<cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>'
    + `<cbc:BuyerReference>${esc(kunde.leitwegId || kunde.kundennummer || beleg.nummer)}</cbc:BuyerReference>`
    + (beleg.leistungVon ? `<cac:InvoicePeriod><cbc:StartDate>${esc(beleg.leistungVon)}</cbc:StartDate><cbc:EndDate>${esc(beleg.leistungBis || beleg.leistungVon)}</cbc:EndDate></cac:InvoicePeriod>` : '')
    + (beleg.abschlaege || []).filter(() => !istStorno).map((a) => `<cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${esc(a.nummer)}</cbc:ID>${el('cbc:IssueDate', a.datum)}</cac:InvoiceDocumentReference></cac:BillingReference>`).join('')
    + (istStorno ? `<cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${esc(beleg.bezug?.nummer)}</cbc:ID>${el('cbc:IssueDate', beleg.bezug?.datum)}</cac:InvoiceDocumentReference></cac:BillingReference>` : '')
    + '<cac:AccountingSupplierParty><cac:Party>'
    + `<cbc:EndpointID schemeID="EM">${esc(betrieb.email)}</cbc:EndpointID>`
    + verkaeuferKennung
    + `<cac:PartyName><cbc:Name>${esc(betrieb.firmenname)}</cbc:Name></cac:PartyName>`
    + adresse(betrieb)
    + verkaeuferSteuer
    + `<cac:PartyLegalEntity><cbc:RegistrationName>${esc(betrieb.firmenname)}</cbc:RegistrationName></cac:PartyLegalEntity>`
    + `<cac:Contact><cbc:Name>${esc(betrieb.inhaber || betrieb.firmenname)}</cbc:Name><cbc:Telephone>${esc(betrieb.telefon)}</cbc:Telephone><cbc:ElectronicMail>${esc(betrieb.email)}</cbc:ElectronicMail></cac:Contact>`
    + '</cac:Party></cac:AccountingSupplierParty>'
    + '<cac:AccountingCustomerParty><cac:Party>'
    + `<cbc:EndpointID schemeID="EM">${esc(kunde.email)}</cbc:EndpointID>`
    + (kunde.kundennummer ? `<cac:PartyIdentification><cbc:ID>${esc(kunde.kundennummer)}</cbc:ID></cac:PartyIdentification>` : '')
    + adresse(kunde)
    + (kunde.ustId ? `<cac:PartyTaxScheme><cbc:CompanyID>${esc(kunde.ustId.replace(/\s+/g, ''))}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : '')
    + `<cac:PartyLegalEntity><cbc:RegistrationName>${esc(kundenName(kunde))}</cbc:RegistrationName></cac:PartyLegalEntity>`
    + '</cac:Party></cac:AccountingCustomerParty>'
    + '<cac:PaymentMeans><cbc:PaymentMeansCode>58</cbc:PaymentMeansCode>'
    + `<cbc:PaymentID>${esc(beleg.nummer)}</cbc:PaymentID>`
    + `<cac:PayeeFinancialAccount><cbc:ID>${esc(String(betrieb.iban).replace(/\s+/g, ''))}</cbc:ID>${el('cbc:Name', betrieb.kontoinhaber || betrieb.firmenname)}${betrieb.bic ? `<cac:FinancialInstitutionBranch><cbc:ID>${esc(betrieb.bic.replace(/\s+/g, ''))}</cbc:ID></cac:FinancialInstitutionBranch>` : ''}</cac:PayeeFinancialAccount>`
    + '</cac:PaymentMeans>'
    + `<cac:PaymentTerms><cbc:Note>${esc(zahlung)}</cbc:Note></cac:PaymentTerms>`
    + `<cac:TaxTotal><cbc:TaxAmount${eur}>${betrag(s.steuer)}</cbc:TaxAmount>`
    + `<cac:TaxSubtotal><cbc:TaxableAmount${eur}>${betrag(s.netto)}</cbc:TaxableAmount><cbc:TaxAmount${eur}>${betrag(s.steuer)}</cbc:TaxAmount>${steuerKategorie('TaxCategory', steuer, true)}</cac:TaxSubtotal>`
    + '</cac:TaxTotal>'
    + '<cac:LegalMonetaryTotal>'
    + `<cbc:LineExtensionAmount${eur}>${betrag(s.netto)}</cbc:LineExtensionAmount>`
    + `<cbc:TaxExclusiveAmount${eur}>${betrag(s.netto)}</cbc:TaxExclusiveAmount>`
    + `<cbc:TaxInclusiveAmount${eur}>${betrag(gesamt)}</cbc:TaxInclusiveAmount>`
    + (vorausbezahlt ? `<cbc:PrepaidAmount${eur}>${betrag(vorausbezahlt)}</cbc:PrepaidAmount>` : '')
    + `<cbc:PayableAmount${eur}>${betrag(gesamt - vorausbezahlt)}</cbc:PayableAmount>`
    + '</cac:LegalMonetaryTotal>'
    + zeilen
    + '</ubl:Invoice>\n';
}

export function xrechnungDateiname(beleg) {
  return `${beleg.storno ? 'Stornorechnung' : beleg.abschlag ? 'Abschlagsrechnung' : (beleg.abschlaege || []).length ? 'Schlussrechnung' : 'Rechnung'}_${String(beleg.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}_XRechnung.xml`;
}
