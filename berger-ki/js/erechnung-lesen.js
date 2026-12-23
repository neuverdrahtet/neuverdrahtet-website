// E-Rechnungen empfangen: XRechnung (UBL und CII) und ZUGFeRD/Factur-X lesen.
// Ohne KI und ohne Server – die Rechnungsdaten stehen maschinenlesbar in der Datei.
// Keine Steuerberatung: Die App übernimmt nur die Angaben aus der Rechnung.

// ---------------------------------------------------------------------------
// Kleiner XML-Parser (ohne DOM, damit er auch in Tests läuft)
// ---------------------------------------------------------------------------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const entschluessele = (s) => String(s).replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
  if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
  return ENT[e.toLowerCase()] ?? m;
});
const lokal = (name) => String(name).replace(/^.*:/, '');

/** XML-Text → Baum aus { name (ohne Präfix), attrs, kids, text }. */
export function parseXml(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const wurzel = { name: '#doc', attrs: {}, kids: [], text: '' };
  const stapel = [wurzel];
  const re = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/gi;
  let m;
  while ((m = re.exec(src))) {
    const oben = stapel[stapel.length - 1];
    if (m[1] !== undefined) oben.text += m[1];
    else if (m[2]) { if (stapel.length > 1) stapel.pop(); }
    else if (m[3]) {
      const attrs = {};
      for (const a of (m[4] || '').matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[lokal(a[1])] = entschluessele(a[2] ?? a[3] ?? '');
      const knoten = { name: lokal(m[3]), attrs, kids: [], text: '' };
      oben.kids.push(knoten);
      if (!m[5]) stapel.push(knoten);
    } else if (m[6] !== undefined) oben.text += entschluessele(m[6]);
  }
  const wurzelEl = wurzel.kids[0];
  if (!wurzelEl) throw new Error('Die Datei enthält kein lesbares XML.');
  return wurzelEl;
}

/** Erstes Kind über einen Pfad aus lokalen Namen, z. B. 'AccountingSupplierParty/Party/PartyName/Name'. */
function hol(k, pfad) {
  let x = k;
  for (const n of pfad.split('/')) { x = x?.kids.find((c) => c.name === n); if (!x) return null; }
  return x;
}
const txt = (k, pfad) => { const x = pfad ? hol(k, pfad) : k; return x ? x.text.trim() : ''; };
const alle = (k, name) => (k ? k.kids.filter((c) => c.name === name) : []);
/** Alle Nachfahren mit diesem Namen. */
function suche(k, name, out = []) { for (const c of k?.kids || []) { if (c.name === name) out.push(c); suche(c, name, out); } return out; }
const num = (s) => { const n = Number(String(s ?? '').trim().replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;

// UN/ECE-Einheiten → deutsche Bezeichnung (Rückweg zu erechnung.js)
const EINHEIT_NAME = { HUR: 'Std.', MIN: 'Min.', DAY: 'Tag', WEE: 'Woche', MON: 'Monat', MTK: 'm²', MTQ: 'm³', MTR: 'm', KMT: 'km', CMT: 'cm', MMT: 'mm', KGM: 'kg', GRM: 'g', TNE: 't', LTR: 'l', LS: 'psch.', SET: 'Satz', PR: 'Paar', XRO: 'Rolle', XSA: 'Sack', XBJ: 'Eimer', XCT: 'Karton', XPX: 'Palette', XPK: 'Paket', H87: 'Stk.', C62: 'Stk.', EA: 'Stk.', PCE: 'Stk.', NAR: 'Stk.' };
export const einheitName = (code) => EINHEIT_NAME[String(code || '').toUpperCase()] || (code ? String(code) : '');

/** CII-Datum (Format 102 = JJJJMMTT) oder ISO → JJJJ-MM-TT. */
const datum = (s) => {
  const t = String(s || '').trim();
  if (/^\d{8}$/.test(t)) return `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}`;
  const m = t.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
};
const adresse = (a) => [txt(a, 'StreetName') || txt(a, 'LineOne'), [txt(a, 'PostalZone') || txt(a, 'PostcodeCode'), txt(a, 'CityName')].filter(Boolean).join(' ')].filter(Boolean).join(', ');

// ---------------------------------------------------------------------------
// UBL (XRechnung als <Invoice> bzw. <CreditNote>)
// ---------------------------------------------------------------------------
function ausUbl(r) {
  const gutschrift = r.name === 'CreditNote';
  const lief = hol(r, 'AccountingSupplierParty/Party');
  const kaeufer = hol(r, 'AccountingCustomerParty/Party');
  const summen = hol(r, 'LegalMonetaryTotal');
  const steuerTeile = suche(hol(r, 'TaxTotal'), 'TaxSubtotal').map((t) => ({
    satz: num(txt(t, 'TaxCategory/Percent')), kategorie: txt(t, 'TaxCategory/ID'), netto: num(txt(t, 'TaxableAmount')), steuer: num(txt(t, 'TaxAmount')),
  }));
  const zeilen = alle(r, gutschrift ? 'CreditNoteLine' : 'InvoiceLine').map((z) => {
    const mengeEl = hol(z, gutschrift ? 'CreditedQuantity' : 'InvoicedQuantity');
    return {
      bezeichnung: txt(z, 'Item/Name') || txt(z, 'Item/Description') || txt(z, 'Note'),
      beschreibung: txt(z, 'Item/Description'),
      artikelnummer: txt(z, 'Item/SellersItemIdentification/ID'),
      menge: num(mengeEl?.text), einheit: einheitName(mengeEl?.attrs.unitCode),
      einzelpreis: num(txt(z, 'Price/PriceAmount')), betrag: num(txt(z, 'LineExtensionAmount')),
      steuersatz: num(txt(z, 'Item/ClassifiedTaxCategory/Percent')),
    };
  });
  const zahlung = hol(r, 'PaymentMeans');
  return {
    format: 'XRechnung (UBL)', profil: txt(r, 'CustomizationID'), gutschrift,
    typCode: txt(r, gutschrift ? 'CreditNoteTypeCode' : 'InvoiceTypeCode'),
    rechnungsnummer: txt(r, 'ID'), datum: datum(txt(r, 'IssueDate')),
    faelligAm: datum(txt(r, 'DueDate')) || datum(txt(r, 'PaymentMeans/PaymentDueDate')),
    zahlungsbedingung: txt(r, 'PaymentTerms/Note'),
    waehrung: txt(r, 'DocumentCurrencyCode') || 'EUR',
    lieferant: txt(lief, 'PartyLegalEntity/RegistrationName') || txt(lief, 'PartyName/Name'),
    lieferantAdresse: adresse(hol(lief, 'PostalAddress')),
    lieferantUstId: alle(lief, 'PartyTaxScheme').map((t) => txt(t, 'CompanyID')).find(Boolean) || '',
    lieferantMail: txt(lief, 'Contact/ElectronicMail') || txt(lief, 'EndpointID'),
    kaeufer: txt(kaeufer, 'PartyLegalEntity/RegistrationName') || txt(kaeufer, 'PartyName/Name'),
    leitwegId: txt(r, 'BuyerReference'),
    bestellnummer: txt(r, 'OrderReference/ID'),
    leistungVon: datum(txt(r, 'InvoicePeriod/StartDate')), leistungBis: datum(txt(r, 'InvoicePeriod/EndDate')) || datum(txt(r, 'Delivery/ActualDeliveryDate')),
    netto: num(txt(summen, 'TaxExclusiveAmount')) || num(txt(summen, 'LineExtensionAmount')),
    steuer: num(txt(hol(r, 'TaxTotal'), 'TaxAmount')),
    brutto: num(txt(summen, 'TaxInclusiveAmount')),
    vorausbezahlt: num(txt(summen, 'PrepaidAmount')),
    zahlbetrag: num(txt(summen, 'PayableAmount')),
    steuerTeile, positionen: zeilen,
    iban: txt(zahlung, 'PayeeFinancialAccount/ID'), verwendungszweck: txt(zahlung, 'PaymentID'),
    notiz: alle(r, 'Note').map((n) => n.text.trim()).filter(Boolean).join(' · '),
  };
}

// ---------------------------------------------------------------------------
// CII (ZUGFeRD/Factur-X und XRechnung als <CrossIndustryInvoice>)
// ---------------------------------------------------------------------------
function ausCii(r) {
  const dok = hol(r, 'ExchangedDocument');
  const tx = hol(r, 'SupplyChainTradeTransaction');
  const vertrag = hol(tx, 'ApplicableHeaderTradeAgreement');
  const lieferung = hol(tx, 'ApplicableHeaderTradeDelivery');
  const abr = hol(tx, 'ApplicableHeaderTradeSettlement');
  const lief = hol(vertrag, 'SellerTradeParty');
  const summen = hol(abr, 'SpecifiedTradeSettlementHeaderMonetarySummation');
  const typCode = txt(dok, 'TypeCode');
  const steuerTeile = alle(abr, 'ApplicableTradeTax').map((t) => ({
    satz: num(txt(t, 'RateApplicablePercent')), kategorie: txt(t, 'CategoryCode'), netto: num(txt(t, 'BasisAmount')), steuer: num(txt(t, 'CalculatedAmount')),
  }));
  const zeilen = alle(tx, 'IncludedSupplyChainTradeLineItem').map((z) => {
    const mengeEl = hol(z, 'SpecifiedLineTradeDelivery/BilledQuantity');
    const preis = hol(z, 'SpecifiedLineTradeAgreement/NetPriceProductTradePrice');
    const basis = num(txt(preis, 'BasisQuantity')) || 1;
    return {
      bezeichnung: txt(z, 'SpecifiedTradeProduct/Name') || txt(z, 'SpecifiedTradeProduct/Description'),
      beschreibung: txt(z, 'SpecifiedTradeProduct/Description'),
      artikelnummer: txt(z, 'SpecifiedTradeProduct/SellerAssignedID'),
      menge: num(mengeEl?.text), einheit: einheitName(mengeEl?.attrs.unitCode),
      einzelpreis: rund(num(txt(preis, 'ChargeAmount')) / basis), betrag: num(txt(z, 'SpecifiedLineTradeSettlement/SpecifiedTradeSettlementLineMonetarySummation/LineTotalAmount')),
      steuersatz: num(txt(z, 'SpecifiedLineTradeSettlement/ApplicableTradeTax/RateApplicablePercent')),
    };
  });
  const steuerGesamt = alle(summen, 'TaxTotalAmount');
  const bedingung = hol(abr, 'SpecifiedTradePaymentTerms');
  const zahlung = hol(abr, 'SpecifiedTradeSettlementPaymentMeans');
  return {
    format: /xrechnung/i.test(txt(r, 'ExchangedDocumentContext/GuidelineSpecifiedDocumentContextParameter/ID')) ? 'XRechnung (CII)' : 'ZUGFeRD / Factur-X',
    profil: txt(r, 'ExchangedDocumentContext/GuidelineSpecifiedDocumentContextParameter/ID'),
    gutschrift: typCode === '381', typCode,
    rechnungsnummer: txt(dok, 'ID'), datum: datum(txt(dok, 'IssueDateTime/DateTimeString')),
    faelligAm: datum(txt(bedingung, 'DueDateDateTime/DateTimeString')),
    zahlungsbedingung: txt(bedingung, 'Description'),
    waehrung: txt(abr, 'InvoiceCurrencyCode') || 'EUR',
    lieferant: txt(lief, 'Name') || txt(lief, 'SpecifiedLegalOrganization/TradingBusinessName'),
    lieferantAdresse: adresse(hol(lief, 'PostalTradeAddress')),
    lieferantUstId: alle(lief, 'SpecifiedTaxRegistration').map((t) => hol(t, 'ID')).filter((x) => x && x.attrs.schemeID === 'VA').map((x) => x.text.trim())[0]
      || alle(lief, 'SpecifiedTaxRegistration').map((t) => txt(t, 'ID')).find(Boolean) || '',
    lieferantMail: txt(lief, 'DefinedTradeContact/EmailURIUniversalCommunication/URIID') || txt(lief, 'URIUniversalCommunication/URIID'),
    kaeufer: txt(vertrag, 'BuyerTradeParty/Name'),
    leitwegId: txt(vertrag, 'BuyerReference'),
    bestellnummer: txt(vertrag, 'BuyerOrderReferencedDocument/IssuerAssignedID'),
    leistungVon: datum(txt(abr, 'BillingSpecifiedPeriod/StartDateTime/DateTimeString')),
    leistungBis: datum(txt(abr, 'BillingSpecifiedPeriod/EndDateTime/DateTimeString')) || datum(txt(lieferung, 'ActualDeliverySupplyChainEvent/OccurrenceDateTime/DateTimeString')),
    netto: num(txt(summen, 'TaxBasisTotalAmount')) || num(txt(summen, 'LineTotalAmount')),
    steuer: num((steuerGesamt.find((t) => !t.attrs.currencyID || t.attrs.currencyID === (txt(abr, 'InvoiceCurrencyCode') || 'EUR')) || steuerGesamt[0])?.text),
    brutto: num(txt(summen, 'GrandTotalAmount')),
    vorausbezahlt: num(txt(summen, 'TotalPrepaidAmount')),
    zahlbetrag: num(txt(summen, 'DuePayableAmount')),
    steuerTeile, positionen: zeilen,
    iban: txt(zahlung, 'PayeePartyCreditorFinancialAccount/IBANID'), verwendungszweck: txt(abr, 'PaymentReference'),
    notiz: alle(dok, 'IncludedNote').map((n) => txt(n, 'Content')).filter(Boolean).join(' · '),
  };
}

/** XML einer E-Rechnung lesen. Wirft bei fremden Formaten eine verständliche Meldung. */
export function liesERechnung(xmlText) {
  const r = parseXml(xmlText);
  let d;
  if (r.name === 'Invoice' || r.name === 'CreditNote') d = ausUbl(r);
  else if (r.name === 'CrossIndustryInvoice') d = ausCii(r);
  else throw new Error(`Diese XML-Datei ist keine E-Rechnung (gefunden: <${r.name}>). Erwartet wird XRechnung oder ZUGFeRD.`);
  if (!d.rechnungsnummer && !d.lieferant && !d.brutto) throw new Error('In der E-Rechnung fehlen Rechnungsnummer, Lieferant und Beträge.');
  // Brutto fehlt in manchen Dateien: aus Netto + Steuer
  if (!d.brutto && d.netto) d.brutto = rund(d.netto + d.steuer);
  if (!d.steuer && d.brutto && d.netto) d.steuer = rund(d.brutto - d.netto);
  return d;
}

/** Häufigster Steuersatz (nach Nettobetrag) und ob § 13b (Kategorie AE) vorliegt. */
export function hauptSteuer(d) {
  const teile = d.steuerTeile?.length ? d.steuerTeile : [];
  const reverseCharge = teile.some((t) => t.kategorie === 'AE');
  if (!teile.length) return { satz: d.netto ? Math.round((d.steuer / d.netto) * 100) : 19, reverseCharge, gemischt: false };
  const haupt = [...teile].sort((a, b) => b.netto - a.netto)[0];
  return { satz: reverseCharge ? 0 : haupt.satz, reverseCharge, gemischt: new Set(teile.map((t) => t.satz)).size > 1 };
}

/** Vorlage für das Formular „Eingangsrechnung erfassen“ (gleiche Felder wie die KI liefert). */
export function belegVorlageAusERechnung(d, { erlaubteSaetze = [0, 7, 19] } = {}) {
  if (d.gutschrift) throw new Error(`Das ist eine Gutschrift (${d.rechnungsnummer || 'ohne Nummer'}) von ${d.lieferant || 'einem Lieferanten'} über ${String(rund(d.brutto)).replace('.', ',')} € – Gutschriften bitte nicht als Eingangsrechnung erfassen, sondern mit der Rechnung verrechnen.`);
  if (d.waehrung && d.waehrung !== 'EUR') throw new Error(`Die Rechnung ist in ${d.waehrung} – bitte ohne Automatik in Euro erfassen.`);
  const st = hauptSteuer(d);
  const satz = erlaubteSaetze.includes(st.satz) ? st.satz : erlaubteSaetze.reduce((a, b) => (Math.abs(b - st.satz) < Math.abs(a - st.satz) ? b : a), 19);
  const hinweise = [];
  if (st.gemischt) hinweise.push('mehrere Steuersätze');
  if (d.vorausbezahlt) hinweise.push(`bereits ${String(rund(d.vorausbezahlt)).replace('.', ',')} € angezahlt, Restbetrag ${String(rund(d.zahlbetrag)).replace('.', ',')} €`);
  return {
    lieferant: d.lieferant, rechnungsnummer: d.rechnungsnummer, datum: d.datum, faelligAm: d.faelligAm,
    netto: rund(d.netto), steuer: rund(d.steuer), brutto: rund(d.brutto), steuersatz: satz, reverseCharge: st.reverseCharge,
    kommission: d.bestellnummer || '',
    positionen: d.positionen.filter((p) => p.bezeichnung).slice(0, 200).map((p) => ({ bezeichnung: p.bezeichnung.slice(0, 200), menge: p.menge || '', einheit: p.einheit || '', betrag: rund(p.betrag) })),
    notiz: [d.format, ...hinweise].join(' · ').slice(0, 200),
    quelle: 'erechnung',
  };
}

// ---------------------------------------------------------------------------
// ZUGFeRD: eingebettete XML aus dem PDF holen (PDFLib wird übergeben)
// ---------------------------------------------------------------------------
const RECHNUNGS_XML = /^(factur-x|zugferd-invoice|zugferd_invoice|xrechnung|ZUGFeRD-invoice)\.xml$/i;
const istRechnungsXml = (t) => /<(\w+:)?(CrossIndustryInvoice|Invoice|CreditNote)[\s>]/.test(t.slice(0, 4000));

/** Liefert den XML-Text aus einem ZUGFeRD-/Factur-X-PDF oder null, wenn keiner eingebettet ist. */
export async function xmlAusPdf(bytes, PDFLib) {
  const { PDFDocument, PDFName, PDFRawStream, PDFDict, decodePDFRawStream } = PDFLib;
  let doc;
  try { doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false }); } catch { return null; }
  const ctx = doc.context;
  const dekodiere = (stream) => {
    try { return new TextDecoder('utf-8').decode(decodePDFRawStream(stream).decode()); } catch { return ''; }
  };
  // 1. Über die Dateispezifikationen (Name factur-x.xml usw.)
  const kandidaten = [];
  for (const [, obj] of ctx.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict) || obj.get(PDFName.of('Type'))?.toString() !== '/Filespec') continue;
    const name = String(obj.get(PDFName.of('UF'))?.decodeText?.() || obj.get(PDFName.of('F'))?.decodeText?.() || '');
    const ef = obj.lookup(PDFName.of('EF'));
    const ref = ef instanceof PDFDict ? (ef.get(PDFName.of('UF')) || ef.get(PDFName.of('F'))) : null;
    const stream = ref ? ctx.lookup(ref) : null;
    if (stream instanceof PDFRawStream) kandidaten.push({ name, stream });
  }
  kandidaten.sort((a, b) => Number(RECHNUNGS_XML.test(b.name)) - Number(RECHNUNGS_XML.test(a.name)));
  for (const k of kandidaten) { const t = dekodiere(k.stream); if (istRechnungsXml(t)) return t; }
  // 2. Rückfall: jeder eingebettete Datenstrom vom Typ EmbeddedFile
  for (const [, obj] of ctx.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream) || obj.dict.get(PDFName.of('Type'))?.toString() !== '/EmbeddedFile') continue;
    const t = dekodiere(obj);
    if (istRechnungsXml(t)) return t;
  }
  return null;
}

/** Ist die Datei (nach Name/Typ) eine XML-Datei? */
export const istXmlDatei = (file) => /\.xml$/i.test(file?.name || '') || /(^|\/)(xml|.*\+xml)$/i.test(file?.type || '');
