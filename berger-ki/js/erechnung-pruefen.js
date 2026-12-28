// Prüfbericht für eine erzeugte XRechnung (UBL) – Crafturio Runde 26d.
// Prüft eine Teilmenge der Geschäftsregeln aus EN 16931 und dem deutschen
// XRechnung-Standard (Pflichtangaben, Rechenregeln, Steuerkategorien).
// Das ist KEINE offizielle Validierung: die macht der KoSIT-Validator, der
// in der Entwicklung (CI) Beispielrechnungen aus genau diesem Code prüft.
import { parseXml } from './erechnung-lesen.js';

const kind = (k, name) => (k?.kids || []).find((x) => x.name === name) || null;
const kinder = (k, name) => (k?.kids || []).filter((x) => x.name === name);
const pfad = (k, ...namen) => namen.reduce((x, n) => kind(x, n), k);
const txt = (k) => String(k?.text ?? '').trim();
const num = (k) => (k ? Number(txt(k)) : NaN);
const cent = (x) => Math.round(Number(x) * 100);
const gleich = (a, b) => Number.isFinite(a) && Number.isFinite(b) && cent(a) === cent(b);

export const HINWEIS = 'Plausibilitätsprüfung einer Teilmenge der Regeln (EN 16931, XRechnung). Keine offizielle Validierung – die Rechnung gilt dadurch nicht als „gültig“.';

/** Prüft eine XRechnung (UBL Invoice). Liefert { regeln: [{ id, ok, text }], fehler, geprueft }. */
export function pruefeXRechnung(xml) {
  const regeln = [];
  const r = (id, ok, text) => regeln.push({ id, ok: !!ok, text });
  let w;
  try { w = parseXml(xml); } catch (err) { return { regeln: [{ id: 'XML', ok: false, text: `Kein lesbares XML: ${err.message}` }], fehler: 1, geprueft: 1 }; }
  r('UBL', w.name === 'Invoice', 'Dokument ist eine UBL-Rechnung (Invoice)');
  const cust = txt(kind(w, 'CustomizationID'));
  r('BR-01', /xrechnung_3\.0/.test(cust), 'Spezifikationskennung XRechnung 3.0 (BT-24)');
  r('BR-02', txt(kind(w, 'ID')), 'Rechnungsnummer (BT-1)');
  r('BR-03', /^\d{4}-\d{2}-\d{2}$/.test(txt(kind(w, 'IssueDate'))), 'Rechnungsdatum (BT-2)');
  r('BR-04', ['380', '326', '384', '381', '875', '877'].includes(txt(kind(w, 'InvoiceTypeCode'))), 'Rechnungsart (BT-3)');
  r('BR-05', txt(kind(w, 'DocumentCurrencyCode')) === 'EUR', 'Währung (BT-5)');
  r('BR-DE-15', txt(kind(w, 'BuyerReference')), 'Käuferreferenz / Leitweg-ID (BT-10)');
  const vk = pfad(w, 'AccountingSupplierParty', 'Party');
  const kd = pfad(w, 'AccountingCustomerParty', 'Party');
  r('BR-06', txt(pfad(vk, 'PartyLegalEntity', 'RegistrationName')), 'Name des Verkäufers (BT-27)');
  r('BR-07', txt(pfad(kd, 'PartyLegalEntity', 'RegistrationName')), 'Name des Käufers (BT-44)');
  r('BR-08', kind(vk, 'PostalAddress'), 'Anschrift des Verkäufers (BG-5)');
  r('BR-DE-3', txt(pfad(vk, 'PostalAddress', 'CityName')) && txt(pfad(vk, 'PostalAddress', 'PostalZone')), 'Ort und PLZ des Verkäufers (BT-37, BT-38)');
  r('BR-10', kind(kd, 'PostalAddress'), 'Anschrift des Käufers (BG-8)');
  r('BR-DE-2', kind(vk, 'Contact'), 'Kontakt des Verkäufers (BG-6)');
  r('BR-DE-5/6/7', txt(pfad(vk, 'Contact', 'Name')) && txt(pfad(vk, 'Contact', 'Telephone')) && txt(pfad(vk, 'Contact', 'ElectronicMail')), 'Kontaktname, Telefon und E-Mail des Verkäufers');
  r('BR-DE-SELLER-EP', txt(kind(vk, 'EndpointID')), 'Elektronische Adresse des Verkäufers (BT-34)');
  r('BR-DE-BUYER-EP', txt(kind(kd, 'EndpointID')), 'Elektronische Adresse des Käufers (BT-49)');
  const steuerIds = kinder(vk, 'PartyTaxScheme').map((p) => txt(kind(p, 'CompanyID')));
  r('BR-CO-26', steuerIds.length || kinder(vk, 'PartyIdentification').length, 'USt-IdNr., Steuernummer oder Verkäuferkennung');

  // Zahlungsweg Überweisung braucht eine IBAN (BR-DE-23)
  const pm = kind(w, 'PaymentMeans');
  r('BR-DE-1', pm, 'Zahlungsanweisungen (BG-16)');
  if (txt(kind(pm, 'PaymentMeansCode')) === '58' || txt(kind(pm, 'PaymentMeansCode')) === '30') r('BR-DE-23', txt(pfad(pm, 'PayeeFinancialAccount', 'ID')), 'IBAN bei Überweisung (BT-84)');
  const terms = txt(pfad(w, 'PaymentTerms', 'Note'));
  if (terms.includes('#SKONTO#')) r('BR-DE-18', terms.split('\n').filter((z) => z.startsWith('#')).every((z) => /^#SKONTO#TAGE=\d+#PROZENT=\d+\.\d{2}#(BASISBETRAG=-?\d+\.\d{2}#)?$/.test(z)), 'Skonto im vorgeschriebenen Format');

  // Positionen und Summen
  const zeilen = kinder(w, 'InvoiceLine');
  r('BR-16', zeilen.length > 0, 'Mindestens eine Rechnungsposition (BG-25)');
  r('BR-21–26', zeilen.every((z) => txt(kind(z, 'ID')) && kind(z, 'InvoicedQuantity')?.attrs?.unitCode && Number.isFinite(num(kind(z, 'LineExtensionAmount'))) && txt(pfad(z, 'Item', 'Name')) && Number.isFinite(num(pfad(z, 'Price', 'PriceAmount')))), 'Jede Position mit Nummer, Menge/Einheit, Betrag, Bezeichnung und Preis');
  r('BR-27', zeilen.every((z) => num(pfad(z, 'Price', 'PriceAmount')) >= 0), 'Positionspreise nicht negativ');
  const mt = kind(w, 'LegalMonetaryTotal');
  const zeilenSumme = zeilen.reduce((n, z) => n + cent(num(kind(z, 'LineExtensionAmount'))), 0) / 100;
  const nachlaesse = kinder(w, 'AllowanceCharge').filter((a) => txt(kind(a, 'ChargeIndicator')) === 'false').reduce((n, a) => n + cent(num(kind(a, 'Amount'))), 0) / 100;
  const zuschlaege = kinder(w, 'AllowanceCharge').filter((a) => txt(kind(a, 'ChargeIndicator')) === 'true').reduce((n, a) => n + cent(num(kind(a, 'Amount'))), 0) / 100;
  const lineExt = num(kind(mt, 'LineExtensionAmount'));
  const exkl = num(kind(mt, 'TaxExclusiveAmount'));
  const inkl = num(kind(mt, 'TaxInclusiveAmount'));
  const voraus = kind(mt, 'PrepaidAmount') ? num(kind(mt, 'PrepaidAmount')) : 0;
  const zahlbar = num(kind(mt, 'PayableAmount'));
  const tt = kind(w, 'TaxTotal');
  const steuer = num(kind(tt, 'TaxAmount'));
  r('BR-CO-10', gleich(lineExt, zeilenSumme), 'Summe der Positionen = Positionssumme (BT-106)');
  r('BR-CO-13', gleich(exkl, (cent(lineExt) - cent(nachlaesse) + cent(zuschlaege)) / 100), 'Netto = Positionen − Nachlässe + Zuschläge (BT-109)');
  r('BR-CO-15', gleich(inkl, (cent(exkl) + cent(steuer)) / 100), 'Brutto = Netto + Umsatzsteuer (BT-112)');
  r('BR-CO-16', gleich(zahlbar, (cent(inkl) - cent(voraus)) / 100), 'Zahlbetrag = Brutto − Vorauszahlungen (BT-115)');
  // Steueraufschlüsselung je Kategorie
  const subs = kinder(tt, 'TaxSubtotal');
  r('BR-CO-18', subs.length > 0, 'Umsatzsteuer-Aufschlüsselung vorhanden (BG-23)');
  r('BR-CO-14', gleich(steuer, subs.reduce((n, s) => n + cent(num(kind(s, 'TaxAmount'))), 0) / 100), 'Steuer gesamt = Summe der Aufschlüsselung (BT-110)');
  for (const s of subs) {
    const kat = txt(pfad(s, 'TaxCategory', 'ID'));
    const satz = num(pfad(s, 'TaxCategory', 'Percent'));
    const basis = num(kind(s, 'TaxableAmount'));
    const betrag = num(kind(s, 'TaxAmount'));
    const katZeilen = zeilen.filter((z) => txt(pfad(z, 'Item', 'ClassifiedTaxCategory', 'ID')) === kat);
    const katBasis = (katZeilen.reduce((n, z) => n + cent(num(kind(z, 'LineExtensionAmount'))), 0) - kinder(w, 'AllowanceCharge').filter((a) => txt(pfad(a, 'TaxCategory', 'ID')) === kat).reduce((n, a) => n + (txt(kind(a, 'ChargeIndicator')) === 'true' ? -1 : 1) * cent(num(kind(a, 'Amount'))), 0)) / 100;
    r(`BR-${kat}-08`, gleich(basis, katBasis), `Steuerbasis Kategorie ${kat} = Positionen dieser Kategorie`);
    if (kat === 'S') r('BR-S-09', gleich(betrag, Math.round(basis * satz) / 100), `Steuer ${satz} % richtig berechnet`);
    else r(`BR-${kat}-09`, gleich(betrag, 0), `Keine Steuer in Kategorie ${kat}`);
    if (kat === 'E' || kat === 'AE') r(`BR-${kat}-10`, txt(pfad(s, 'TaxCategory', 'TaxExemptionReason')) || txt(pfad(s, 'TaxCategory', 'TaxExemptionReasonCode')), `Befreiungsgrund bei Kategorie ${kat}`);
    if (kat === 'AE') r('BR-AE-02', steuerIds.some(Boolean) && txt(pfad(kd, 'PartyTaxScheme', 'CompanyID')), 'USt-IdNr. von Verkäufer und Käufer bei § 13b');
  }
  const fehler = regeln.filter((x) => !x.ok).length;
  return { regeln, fehler, geprueft: regeln.length };
}
