// E-Rechnung nach EN 16931 im deutschen Format XRechnung 3.0 (UBL 2.1).
// Reine Funktionen ohne DOM - in Node testbar (tests/erechnung.test.mjs).
//
// Seit 1.1.2025 müssen Unternehmen E-Rechnungen empfangen können, die
// Pflicht zum Ausstellen gilt ab 2027/2028 (§ 14 UStG). Eine XRechnung ist
// die rechtlich maßgebliche Rechnung, das PDF ist dann nur die Ansicht.
// Bei Privatkunden reicht weiterhin das PDF.
import { summen, positionsBetrag, rundeCent, kundenName, belegBetraege, steuerHinweis, rabattVon, nettoEinzelpreis, istNachlass, nachlassVon, skontoVon, formatMenge } from './logik.js';

/**
 * Zahlungsbedingung (BT-20). Mit Skonto im XRechnung-Format
 * „#SKONTO#TAGE=10#PROZENT=2.00#“ (eigene Zeile, mit Zeilenumbruch).
 */
export function zahlungsbedingung(beleg, istStorno) {
  if (istStorno) return `${beleg.gutschrift ? 'Gutschrift' : 'Stornorechnung'}: Ein bereits gezahlter Betrag wird erstattet bzw. mit offenen Forderungen verrechnet.`;
  const sk = skontoVon(beleg);
  if (sk) return `#SKONTO#TAGE=${sk.tage}#PROZENT=${sk.prozent.toFixed(2)}#\nZahlbar bis ${beleg.faelligAm}. Bei Zahlung bis ${sk.bis} ${formatMenge(sk.prozent)} % Skonto (${betrag(sk.abzug)} EUR).`;
  return Number(beleg.zahlungszielTage) === 0 ? 'Zahlbar sofort ohne Abzug.' : `Zahlbar bis ${beleg.faelligAm} ohne Abzug.`;
}
/** Summe der Zeilenbeträge (vor dem Nachlass aufs Ganze). */
const zeilenSumme = (positionen) => rundeCent(positionen.reduce((n, p) => n + positionsBetrag(p), 0));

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

/**
 * Umsatzsteuer-Kategorie (EN 16931, UNTDID 5305): S = Regelsatz,
 * E = befreit (§ 19 UStG), AE = Reverse Charge (§ 13b UStG),
 * Z = Nullsatz (Photovoltaik, § 12 Abs. 3 UStG).
 */
export function steuerKat({ kleinunternehmer, steuersatz, steuerart }) {
  if (kleinunternehmer) return { code: 'E', satz: 0, grund: 'Kleinunternehmer gemäß § 19 UStG' };
  if (steuerart === '13b') return { code: 'AE', satz: 0, grund: 'Steuerschuldnerschaft des Leistungsempfängers (§ 13b UStG)', grundCode: 'VATEX-EU-AE' };
  if (steuerart === 'pv') return { code: 'Z', satz: 0 };
  return { code: 'S', satz: Number(steuersatz) || 0 };
}

function steuerKategorie(tag, steuer, mitGrund) {
  const k = steuerKat(steuer);
  const grund = mitGrund && k.grund ? `${k.grundCode ? `<cbc:TaxExemptionReasonCode>${k.grundCode}</cbc:TaxExemptionReasonCode>` : ''}<cbc:TaxExemptionReason>${esc(k.grund)}</cbc:TaxExemptionReason>` : '';
  return `<cac:${tag}><cbc:ID>${k.code}</cbc:ID><cbc:Percent>${zahl(k.satz)}</cbc:Percent>${grund}<cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:${tag}>`;
}

/**
 * XRechnung (UBL Invoice) für eine Rechnung oder Stornorechnung.
 * beleg: projekt.rechnung bzw. ein Storno-Beleg ({ ..., storno: true,
 * bezug: { nummer, datum } }). Bei Storno werden die Mengen negativ.
 */
export function xrechnungXml({ beleg, betrieb, kunde, projekt = {} }) {
  const fehlt = [...fehlendeAngaben({ betrieb, kunde }), ...(beleg.steuerart === '13b' && !kunde?.ustId ? ['USt-IdNr. des Kunden (Pflicht bei § 13b in der E-Rechnung)'] : [])];
  if (fehlt.length) throw new Error(`Für die E-Rechnung fehlt noch: ${fehlt.join(', ')}.`);
  const istStorno = !!beleg.storno;
  const faktor = istStorno ? -1 : 1;
  const steuer = { kleinunternehmer: !!beleg.kleinunternehmer, steuersatz: Number(beleg.steuersatz) || 0, steuerart: beleg.steuerart || '' };
  const positionen = (beleg.positionen || []).filter((p) => !p.ohneGb && !p.variante).map((p) => ({ ...p, menge: faktor * (Number(p.menge) || 0) }));
  const s = summen(positionen, steuer);
  const gesamt = steuer.kleinunternehmer ? s.netto : s.brutto;
  // Schlussrechnung: bereits gezahlte Abschläge als Vorauszahlung (BT-113)
  const bb = belegBetraege(beleg);
  const vorausbezahlt = bb.abzuege.gesamt;
  const istAbschlag = !!beleg.abschlag && !istStorno;

  const notizen = [];
  if (istStorno) notizen.push(`${beleg.gutschrift ? 'Gutschrift (Rechnungskorrektur)' : 'Stornorechnung'} zu Rechnung ${beleg.bezug?.nummer || ''} vom ${beleg.bezug?.datum || ''}.${beleg.grund ? ` Grund: ${beleg.grund}` : ''}`);
  if (istAbschlag) notizen.push(`${beleg.lfd || 1}. Abschlagsrechnung${beleg.auftragNetto ? ` zum Auftrag über ${betrag(beleg.auftragNetto)} EUR netto` : ''}.`);
  if ((beleg.abschlaege || []).length) notizen.push(`Abzüglich Abschlagsrechnungen: ${beleg.abschlaege.map((a) => `${a.nummer} vom ${a.datum} (netto ${betrag(a.netto)} EUR, USt ${betrag(a.steuer)} EUR, brutto ${betrag(a.brutto)} EUR)`).join('; ')}.`);
  if (beleg.bericht) notizen.push(`Ausgeführte Arbeiten:\n${beleg.bericht}`);
  if (steuer.kleinunternehmer) notizen.push('Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.');
  if (steuerHinweis(steuer.steuerart)) notizen.push(steuerHinweis(steuer.steuerart));
  if (projekt.ort) notizen.push(`Ausführungsort: ${projekt.ort}`);

  const verkaeuferSteuer = [
    betrieb.ustId ? `<cac:PartyTaxScheme><cbc:CompanyID>${esc(betrieb.ustId.replace(/\s+/g, ''))}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : '',
    betrieb.steuernummer ? `<cac:PartyTaxScheme><cbc:CompanyID>${esc(betrieb.steuernummer)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>FC</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : '',
  ].join('');
  // BR-CO-26: ohne USt-IdNr. muss eine Verkäuferkennung (BT-29) vorhanden sein
  const verkaeuferKennung = !betrieb.ustId && betrieb.steuernummer ? `<cac:PartyIdentification><cbc:ID>${esc(betrieb.steuernummer)}</cbc:ID></cac:PartyIdentification>` : '';

  const nl = nachlassVon(positionen);
  const zeilenPos = positionen.filter((p) => !istNachlass(p));
  const zeilen = zeilenPos.map((p, i) => {
    const titel = String(p.bezeichnung || 'Position').slice(0, 200);
    const brutto = Math.abs(Number(p.einzelpreis) || 0);
    const netto = Math.abs(nettoEinzelpreis(p));
    // Rabatt je Position als Preisnachlass (BT-147/BT-148)
    const preis = rabattVon(p)
      ? `<cac:Price><cbc:PriceAmount${eur}>${zahl(netto)}</cbc:PriceAmount><cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:Amount${eur}>${zahl(Math.round((brutto - netto) * 10000) / 10000)}</cbc:Amount><cbc:BaseAmount${eur}>${zahl(brutto)}</cbc:BaseAmount></cac:AllowanceCharge></cac:Price>`
      : `<cac:Price><cbc:PriceAmount${eur}>${zahl(brutto)}</cbc:PriceAmount></cac:Price>`;
    return `<cac:InvoiceLine><cbc:ID>${i + 1}</cbc:ID>`
      + `<cbc:InvoicedQuantity unitCode="${einheitCode(p.einheit)}">${zahl(p.menge)}</cbc:InvoicedQuantity>`
      + `<cbc:LineExtensionAmount${eur}>${betrag(positionsBetrag(p))}</cbc:LineExtensionAmount>`
      + `<cac:Item>${el('cbc:Description', p.beschreibung)}<cbc:Name>${esc(titel)}</cbc:Name>${steuerKategorie('ClassifiedTaxCategory', steuer, false)}</cac:Item>`
      + preis
      + '</cac:InvoiceLine>';
  }).join('');

  const zahlung = zahlungsbedingung(beleg, istStorno);
  // Nachlass aufs Ganze als Abschlag auf Belegebene (BG-20)
  const nachlassXml = nl ? `<cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReasonCode>95</cbc:AllowanceChargeReasonCode><cbc:AllowanceChargeReason>${esc(nl.label)}</cbc:AllowanceChargeReason>${nl.prozent ? `<cbc:MultiplierFactorNumeric>${zahl(nl.prozent)}</cbc:MultiplierFactorNumeric>` : ''}<cbc:Amount${eur}>${betrag(nl.betrag)}</cbc:Amount>${nl.prozent ? `<cbc:BaseAmount${eur}>${betrag(nl.basis)}</cbc:BaseAmount>` : ''}${steuerKategorie('TaxCategory', steuer, false)}</cac:AllowanceCharge>` : '';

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
    + nachlassXml
    + `<cac:TaxTotal><cbc:TaxAmount${eur}>${betrag(s.steuer)}</cbc:TaxAmount>`
    + `<cac:TaxSubtotal><cbc:TaxableAmount${eur}>${betrag(s.netto)}</cbc:TaxableAmount><cbc:TaxAmount${eur}>${betrag(s.steuer)}</cbc:TaxAmount>${steuerKategorie('TaxCategory', steuer, true)}</cac:TaxSubtotal>`
    + '</cac:TaxTotal>'
    + '<cac:LegalMonetaryTotal>'
    + `<cbc:LineExtensionAmount${eur}>${betrag(zeilenSumme(zeilenPos))}</cbc:LineExtensionAmount>`
    + `<cbc:TaxExclusiveAmount${eur}>${betrag(s.netto)}</cbc:TaxExclusiveAmount>`
    + `<cbc:TaxInclusiveAmount${eur}>${betrag(gesamt)}</cbc:TaxInclusiveAmount>`
    + (nl ? `<cbc:AllowanceTotalAmount${eur}>${betrag(nl.betrag)}</cbc:AllowanceTotalAmount>` : '')
    + (vorausbezahlt ? `<cbc:PrepaidAmount${eur}>${betrag(vorausbezahlt)}</cbc:PrepaidAmount>` : '')
    + `<cbc:PayableAmount${eur}>${betrag(gesamt - vorausbezahlt)}</cbc:PayableAmount>`
    + '</cac:LegalMonetaryTotal>'
    + zeilen
    + '</ubl:Invoice>\n';
}

export function xrechnungDateiname(beleg) {
  return `${beleg.gutschrift ? 'Gutschrift' : beleg.storno ? 'Stornorechnung' : beleg.abschlag ? 'Abschlagsrechnung' : (beleg.abschlaege || []).length ? 'Schlussrechnung' : 'Rechnung'}_${String(beleg.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}_XRechnung.xml`;
}

// ---------------------------------------------------------------------------
// ZUGFeRD / Factur-X (Profil EN 16931): dieselbe Rechnung als UN/CEFACT-CII-XML,
// eingebettet in ein PDF/A-3. Der Kunde sieht ein normales PDF, seine
// Buchhaltungssoftware liest die Daten aus dem eingebetteten XML.
// ---------------------------------------------------------------------------
export const ZUGFERD_PROFIL = 'urn:cen.eu:en16931:2017';
export const ZUGFERD_DATEI = 'factur-x.xml';

const ciiDatum = (iso) => `<udt:DateTimeString format="102">${String(iso || '').replace(/-/g, '')}</udt:DateTimeString>`;
const ciiAdresse = ({ strasse, plz, ort }) => `<ram:PostalTradeAddress>${el('ram:PostcodeCode', plz)}${el('ram:LineOne', strasse)}${el('ram:CityName', ort)}<ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>`;
const ciiSteuer = (steuer, { kopf = false } = {}) => {
  const k = steuerKat(steuer);
  return `<ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>${k.code}</ram:CategoryCode>${kopf && k.grundCode ? `<ram:ExemptionReasonCode>${k.grundCode}</ram:ExemptionReasonCode>` : ''}<ram:RateApplicablePercent>${zahl(k.satz)}</ram:RateApplicablePercent>`;
};

/** CII-XML (Factur-X/ZUGFeRD, Profil EN 16931) für Rechnung, Abschlag oder Storno. */
export function zugferdXml({ beleg, betrieb, kunde, projekt = {} }) {
  const fehlt = [...fehlendeAngaben({ betrieb, kunde }).filter((f) => !f.startsWith('E-Mail des Kunden')), ...(beleg.steuerart === '13b' && !kunde?.ustId ? ['USt-IdNr. des Kunden (Pflicht bei § 13b in der E-Rechnung)'] : [])];
  if (fehlt.length) throw new Error(`Für die ZUGFeRD-Rechnung fehlt noch: ${fehlt.join(', ')}.`);
  const istStorno = !!beleg.storno;
  const faktor = istStorno ? -1 : 1;
  const steuer = { kleinunternehmer: !!beleg.kleinunternehmer, steuersatz: Number(beleg.steuersatz) || 0, steuerart: beleg.steuerart || '' };
  const positionen = (beleg.positionen || []).filter((p) => !p.ohneGb && !p.variante).map((p) => ({ ...p, menge: faktor * (Number(p.menge) || 0) }));
  const s = summen(positionen, steuer);
  const gesamt = steuer.kleinunternehmer ? s.netto : s.brutto;
  const vorausbezahlt = belegBetraege(beleg).abzuege.gesamt;
  const istAbschlag = !!beleg.abschlag && !istStorno;

  const notizen = [];
  if (istStorno) notizen.push(`${beleg.gutschrift ? 'Gutschrift (Rechnungskorrektur)' : 'Stornorechnung'} zu Rechnung ${beleg.bezug?.nummer || ''} vom ${beleg.bezug?.datum || ''}.${beleg.grund ? ` Grund: ${beleg.grund}` : ''}`);
  if (istAbschlag) notizen.push(`${beleg.lfd || 1}. Abschlagsrechnung${beleg.auftragNetto ? ` zum Auftrag über ${betrag(beleg.auftragNetto)} EUR netto` : ''}.`);
  if ((beleg.abschlaege || []).length) notizen.push(`Abzüglich Abschlagsrechnungen: ${beleg.abschlaege.map((a) => `${a.nummer} vom ${a.datum} (netto ${betrag(a.netto)} EUR, USt ${betrag(a.steuer)} EUR, brutto ${betrag(a.brutto)} EUR)`).join('; ')}.`);
  if (beleg.bericht) notizen.push(`Ausgeführte Arbeiten:\n${beleg.bericht}`);
  if (steuer.kleinunternehmer) notizen.push('Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.');
  if (steuerHinweis(steuer.steuerart)) notizen.push(steuerHinweis(steuer.steuerart));
  if (projekt.ort) notizen.push(`Ausführungsort: ${projekt.ort}`);

  const nl = nachlassVon(positionen);
  const zeilenPos = positionen.filter((p) => !istNachlass(p));
  const ciiPreis = (p) => {
    const brutto = Math.abs(Number(p.einzelpreis) || 0);
    if (!rabattVon(p)) return `<ram:NetPriceProductTradePrice><ram:ChargeAmount>${zahl(brutto)}</ram:ChargeAmount></ram:NetPriceProductTradePrice>`;
    const netto = Math.abs(nettoEinzelpreis(p));
    return `<ram:GrossPriceProductTradePrice><ram:ChargeAmount>${zahl(brutto)}</ram:ChargeAmount><ram:AppliedTradeAllowanceCharge><ram:ChargeIndicator><udt:Indicator>false</udt:Indicator></ram:ChargeIndicator><ram:ActualAmount>${zahl(Math.round((brutto - netto) * 10000) / 10000)}</ram:ActualAmount></ram:AppliedTradeAllowanceCharge></ram:GrossPriceProductTradePrice>`
      + `<ram:NetPriceProductTradePrice><ram:ChargeAmount>${zahl(netto)}</ram:ChargeAmount></ram:NetPriceProductTradePrice>`;
  };
  const zeilen = zeilenPos.map((p, i) => '<ram:IncludedSupplyChainTradeLineItem>'
    + `<ram:AssociatedDocumentLineDocument><ram:LineID>${i + 1}</ram:LineID></ram:AssociatedDocumentLineDocument>`
    + `<ram:SpecifiedTradeProduct><ram:Name>${esc(String(p.bezeichnung || 'Position').slice(0, 200))}</ram:Name>${el('ram:Description', p.beschreibung)}</ram:SpecifiedTradeProduct>`
    + `<ram:SpecifiedLineTradeAgreement>${ciiPreis(p)}</ram:SpecifiedLineTradeAgreement>`
    + `<ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="${einheitCode(p.einheit)}">${zahl(p.menge)}</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>`
    + `<ram:SpecifiedLineTradeSettlement><ram:ApplicableTradeTax>${ciiSteuer(steuer)}</ram:ApplicableTradeTax>`
    + `<ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>${betrag(positionsBetrag(p))}</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation></ram:SpecifiedLineTradeSettlement>`
    + '</ram:IncludedSupplyChainTradeLineItem>').join('');

  const verkaeuferSteuer = [
    betrieb.ustId ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${esc(betrieb.ustId.replace(/\s+/g, ''))}</ram:ID></ram:SpecifiedTaxRegistration>` : '',
    betrieb.steuernummer ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="FC">${esc(betrieb.steuernummer)}</ram:ID></ram:SpecifiedTaxRegistration>` : '',
  ].join('');
  const zahlung = zahlungsbedingung(beleg, istStorno);
  const nachlassCii = nl ? `<ram:SpecifiedTradeAllowanceCharge><ram:ChargeIndicator><udt:Indicator>false</udt:Indicator></ram:ChargeIndicator>${nl.prozent ? `<ram:CalculationPercent>${zahl(nl.prozent)}</ram:CalculationPercent><ram:BasisAmount>${betrag(nl.basis)}</ram:BasisAmount>` : ''}<ram:ActualAmount>${betrag(nl.betrag)}</ram:ActualAmount><ram:ReasonCode>95</ram:ReasonCode><ram:Reason>${esc(nl.label)}</ram:Reason><ram:CategoryTradeTax>${ciiSteuer(steuer)}</ram:CategoryTradeTax></ram:SpecifiedTradeAllowanceCharge>` : '';
  const ausnahme = steuerKat(steuer).grund ? `<ram:ExemptionReason>${esc(steuerKat(steuer).grund)}</ram:ExemptionReason>` : '';

  return '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">'
    + `<rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>${ZUGFERD_PROFIL}</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext>`
    + `<rsm:ExchangedDocument><ram:ID>${esc(beleg.nummer)}</ram:ID><ram:TypeCode>${istStorno ? '384' : istAbschlag ? '326' : '380'}</ram:TypeCode><ram:IssueDateTime>${ciiDatum(beleg.datum)}</ram:IssueDateTime>`
    + notizen.map((n) => `<ram:IncludedNote><ram:Content>${esc(n)}</ram:Content></ram:IncludedNote>`).join('')
    + '</rsm:ExchangedDocument>'
    + '<rsm:SupplyChainTradeTransaction>'
    + zeilen
    + '<ram:ApplicableHeaderTradeAgreement>'
    + el('ram:BuyerReference', kunde.leitwegId || '')
    + '<ram:SellerTradeParty>'
    + (!betrieb.ustId && betrieb.steuernummer ? `<ram:ID>${esc(betrieb.steuernummer)}</ram:ID>` : '')
    + `<ram:Name>${esc(betrieb.firmenname)}</ram:Name>`
    + `<ram:DefinedTradeContact><ram:PersonName>${esc(betrieb.inhaber || betrieb.firmenname)}</ram:PersonName><ram:TelephoneUniversalCommunication><ram:CompleteNumber>${esc(betrieb.telefon)}</ram:CompleteNumber></ram:TelephoneUniversalCommunication><ram:EmailURIUniversalCommunication><ram:URIID>${esc(betrieb.email)}</ram:URIID></ram:EmailURIUniversalCommunication></ram:DefinedTradeContact>`
    + ciiAdresse(betrieb)
    + `<ram:URIUniversalCommunication><ram:URIID schemeID="EM">${esc(betrieb.email)}</ram:URIID></ram:URIUniversalCommunication>`
    + verkaeuferSteuer
    + '</ram:SellerTradeParty>'
    + '<ram:BuyerTradeParty>'
    + el('ram:ID', kunde.kundennummer)
    + `<ram:Name>${esc(kundenName(kunde))}</ram:Name>`
    + ciiAdresse(kunde)
    + (kunde.email ? `<ram:URIUniversalCommunication><ram:URIID schemeID="EM">${esc(kunde.email)}</ram:URIID></ram:URIUniversalCommunication>` : '')
    + (kunde.ustId ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${esc(kunde.ustId.replace(/\s+/g, ''))}</ram:ID></ram:SpecifiedTaxRegistration>` : '')
    + '</ram:BuyerTradeParty>'
    + '</ram:ApplicableHeaderTradeAgreement>'
    + `<ram:ApplicableHeaderTradeDelivery>${beleg.leistungBis || beleg.datum ? `<ram:ActualDeliverySupplyChainEvent><ram:OccurrenceDateTime>${ciiDatum(beleg.leistungBis || beleg.datum)}</ram:OccurrenceDateTime></ram:ActualDeliverySupplyChainEvent>` : ''}</ram:ApplicableHeaderTradeDelivery>`
    + '<ram:ApplicableHeaderTradeSettlement>'
    + `<ram:PaymentReference>${esc(beleg.nummer)}</ram:PaymentReference>`
    + '<ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>'
    + `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>58</ram:TypeCode><ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${esc(String(betrieb.iban).replace(/\s+/g, ''))}</ram:IBANID>${el('ram:AccountName', betrieb.kontoinhaber || betrieb.firmenname)}</ram:PayeePartyCreditorFinancialAccount>${betrieb.bic ? `<ram:PayeeSpecifiedCreditorFinancialInstitution><ram:BICID>${esc(betrieb.bic.replace(/\s+/g, ''))}</ram:BICID></ram:PayeeSpecifiedCreditorFinancialInstitution>` : ''}</ram:SpecifiedTradeSettlementPaymentMeans>`
    + `<ram:ApplicableTradeTax><ram:CalculatedAmount>${betrag(s.steuer)}</ram:CalculatedAmount><ram:TypeCode>VAT</ram:TypeCode>${ausnahme}<ram:BasisAmount>${betrag(s.netto)}</ram:BasisAmount>${ciiSteuer(steuer, { kopf: true }).replace('<ram:TypeCode>VAT</ram:TypeCode>', '')}</ram:ApplicableTradeTax>`
    + (beleg.leistungVon ? `<ram:BillingSpecifiedPeriod><ram:StartDateTime>${ciiDatum(beleg.leistungVon)}</ram:StartDateTime><ram:EndDateTime>${ciiDatum(beleg.leistungBis || beleg.leistungVon)}</ram:EndDateTime></ram:BillingSpecifiedPeriod>` : '')
    + nachlassCii
    + `<ram:SpecifiedTradePaymentTerms><ram:Description>${esc(zahlung)}</ram:Description>${!istStorno && beleg.faelligAm ? `<ram:DueDateDateTime>${ciiDatum(beleg.faelligAm)}</ram:DueDateDateTime>` : ''}</ram:SpecifiedTradePaymentTerms>`
    + '<ram:SpecifiedTradeSettlementHeaderMonetarySummation>'
    + `<ram:LineTotalAmount>${betrag(zeilenSumme(zeilenPos))}</ram:LineTotalAmount>`
    + (nl ? `<ram:AllowanceTotalAmount>${betrag(nl.betrag)}</ram:AllowanceTotalAmount>` : '')
    + `<ram:TaxBasisTotalAmount>${betrag(s.netto)}</ram:TaxBasisTotalAmount>`
    + `<ram:TaxTotalAmount currencyID="EUR">${betrag(s.steuer)}</ram:TaxTotalAmount>`
    + `<ram:GrandTotalAmount>${betrag(gesamt)}</ram:GrandTotalAmount>`
    + (vorausbezahlt ? `<ram:TotalPrepaidAmount>${betrag(vorausbezahlt)}</ram:TotalPrepaidAmount>` : '')
    + `<ram:DuePayableAmount>${betrag(gesamt - vorausbezahlt)}</ram:DuePayableAmount>`
    + '</ram:SpecifiedTradeSettlementHeaderMonetarySummation>'
    + (istStorno && beleg.bezug?.nummer ? `<ram:InvoiceReferencedDocument><ram:IssuerAssignedID>${esc(beleg.bezug.nummer)}</ram:IssuerAssignedID>${beleg.bezug.datum ? `<ram:FormattedIssueDateTime><qdt:DateTimeString format="102">${String(beleg.bezug.datum).replace(/-/g, '')}</qdt:DateTimeString></ram:FormattedIssueDateTime>` : ''}</ram:InvoiceReferencedDocument>` : '')
    + '</ram:ApplicableHeaderTradeSettlement>'
    + '</rsm:SupplyChainTradeTransaction>'
    + '</rsm:CrossIndustryInvoice>\n';
}
