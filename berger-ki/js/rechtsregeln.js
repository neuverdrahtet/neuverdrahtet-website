/**
 * Zentrales Rechtsregelwerk (Crafturio Runde 28a).
 *
 * Eine Stelle, an der jede gesetzliche Größe steht, die die App verwendet –
 * mit Quelle, Gültigkeit, Prüfdatum und dem Modul, das sie nutzt. Die Werte
 * kommen aus den Fachmodulen selbst (keine zweite Kopie); ein Test
 * (tests/rechtsregeln.test.mjs) stellt sicher, dass beide übereinstimmen.
 *
 * Die Übersicht ersetzt keine Prüfung: Keine Rechts- oder Steuerberatung.
 */
import { GWG_GRENZE, SAMMEL_VON, SAMMEL_BIS } from './afa.js';
import { BASISZINS } from './forderung.js';
import { AUFBEWAHRUNG } from './loeschfristen.js';
import { VP_STANDARD } from './verpflegung.js';
import { P35A_SATZ, P35A_MAX } from './paragraph35a.js';
import { BA_SATZ } from './bauabzug.js';

export const RR_HINWEIS = 'Übersicht der gesetzlichen Werte, die Crafturio verwendet, mit Quelle und Prüfdatum. Sie ersetzt keine Prüfung im Einzelfall – keine Rechts- oder Steuerberatung.';

/** Standard-Prüfintervall in Monaten, wenn eine Regel keins nennt. */
export const PRUEF_MONATE = 12;

const letzterBasiszins = BASISZINS.at(-1);

/**
 * id, bereich, titel, wert (Anzeige), quelle, gueltigAb (ISO), geprueftAm (ISO),
 * pruefMonate (optional), modul, aenderung ('halbjaehrlich' | 'jaehrlich' | 'gesetz').
 */
export const RECHTSREGELN = [
  { id: 'basiszins', bereich: 'Forderungen', titel: 'Basiszinssatz', wert: `${String(letzterBasiszins[1]).replace('.', ',')} % (ab ${letzterBasiszins[0]})`, zahl: letzterBasiszins[1], quelle: '§ 247 BGB, Bekanntgabe der Deutschen Bundesbank', gueltigAb: letzterBasiszins[0], geprueftAm: '2025-07-01', pruefMonate: 6, modul: 'forderung.js (BASISZINS)', aenderung: 'halbjaehrlich', hinweis: 'Ändert sich zum 1.1. und 1.7. Neuere Werte lassen sich in den Einstellungen nachtragen (Forderungsaufstellung).' },
  { id: 'verzugszins-verbraucher', bereich: 'Forderungen', titel: 'Verzugszins Verbraucher', wert: 'Basiszins + 5 Prozentpunkte', zahl: 5, quelle: '§ 288 Abs. 1 BGB', gueltigAb: '2002-01-01', geprueftAm: '2026-12-28', modul: 'logik.js (verzugszinssatz), forderung.js', aenderung: 'gesetz' },
  { id: 'verzugszins-unternehmen', bereich: 'Forderungen', titel: 'Verzugszins Unternehmen', wert: 'Basiszins + 9 Prozentpunkte', zahl: 9, quelle: '§ 288 Abs. 2 BGB', gueltigAb: '2014-07-29', geprueftAm: '2026-12-28', modul: 'logik.js (verzugszinssatz), forderung.js', aenderung: 'gesetz' },
  { id: 'verzugspauschale', bereich: 'Forderungen', titel: 'Verzugspauschale gegenüber Unternehmen', wert: '40 €', zahl: 40, quelle: '§ 288 Abs. 5 BGB', gueltigAb: '2014-07-29', geprueftAm: '2026-12-28', modul: 'logik.js (vorschlagMahngebuehr), forderung.js', aenderung: 'gesetz' },
  { id: 'pv-nullsteuersatz', bereich: 'Umsatzsteuer', titel: 'Nullsteuersatz Photovoltaik', wert: '0 %', zahl: 0, quelle: '§ 12 Abs. 3 UStG', gueltigAb: '2023-01-01', geprueftAm: '2026-12-28', modul: 'logik.js (STEUERARTEN, steuerHinweis)', aenderung: 'gesetz' },
  { id: 'reverse-charge-bau', bereich: 'Umsatzsteuer', titel: 'Steuerschuldnerschaft bei Bauleistungen', wert: 'Leistungsempfänger schuldet die USt', quelle: '§ 13b Abs. 2 Nr. 4, Abs. 5 UStG', gueltigAb: '2014-10-01', geprueftAm: '2026-12-28', modul: 'logik.js (STEUERARTEN), erechnung.js', aenderung: 'gesetz' },
  { id: 'kleinunternehmer', bereich: 'Umsatzsteuer', titel: 'Kleinunternehmerregelung', wert: 'Vorjahr ≤ 25.000 €, laufendes Jahr ≤ 100.000 € (netto)', quelle: '§ 19 UStG (Fassung ab 01.01.2025)', gueltigAb: '2025-01-01', geprueftAm: '2026-12-28', modul: 'Einstellungen (Häkchen), logik.js', aenderung: 'gesetz', hinweis: 'Die App prüft die Grenzen nicht selbst; der Betrieb setzt das Häkchen.' },
  { id: 'erechnung-empfang', bereich: 'Umsatzsteuer', titel: 'E-Rechnung zwischen Unternehmen (B2B)', wert: 'Empfang ab 2025 Pflicht; Ausstellung ab 2027 (Umsatz > 800.000 €) bzw. 2028', quelle: '§ 14 UStG (Wachstumschancengesetz)', gueltigAb: '2025-01-01', geprueftAm: '2026-12-28', modul: 'erechnung.js, erechnung-lesen.js', aenderung: 'gesetz' },
  { id: 'gwg', bereich: 'Abschreibung', titel: 'Geringwertige Wirtschaftsgüter', wert: `bis ${GWG_GRENZE} € netto sofort`, zahl: GWG_GRENZE, quelle: '§ 6 Abs. 2 EStG', gueltigAb: '2018-01-01', geprueftAm: '2026-12-28', modul: 'afa.js (GWG_GRENZE)', aenderung: 'gesetz' },
  { id: 'sammelposten', bereich: 'Abschreibung', titel: 'Sammelposten', wert: `${SAMMEL_VON}–${SAMMEL_BIS} € über 5 Jahre`, zahl: [SAMMEL_VON, SAMMEL_BIS], quelle: '§ 6 Abs. 2a EStG', gueltigAb: '2018-01-01', geprueftAm: '2026-12-28', modul: 'afa.js (SAMMEL_VON, SAMMEL_BIS)', aenderung: 'gesetz' },
  { id: 'aufbewahrung-belege', bereich: 'Aufbewahrung', titel: 'Aufbewahrung Rechnungen und Buchungsbelege', wert: `${AUFBEWAHRUNG.beleg} Jahre`, zahl: AUFBEWAHRUNG.beleg, quelle: '§ 147 Abs. 3 AO, § 14b UStG (Viertes Bürokratieentlastungsgesetz)', gueltigAb: '2025-01-01', geprueftAm: '2026-12-28', modul: 'loeschfristen.js (AUFBEWAHRUNG)', aenderung: 'gesetz', hinweis: 'Bücher, Jahresabschlüsse und Inventare weiter 10 Jahre.' },
  { id: 'aufbewahrung-briefe', bereich: 'Aufbewahrung', titel: 'Aufbewahrung Geschäftsbriefe und Angebote', wert: `${AUFBEWAHRUNG.brief} Jahre`, zahl: AUFBEWAHRUNG.brief, quelle: '§ 147 Abs. 3 AO, § 257 HGB', gueltigAb: '1977-01-01', geprueftAm: '2026-12-28', modul: 'loeschfristen.js (AUFBEWAHRUNG)', aenderung: 'gesetz' },
  { id: 'verpflegung', bereich: 'Reisekosten', titel: 'Verpflegungspauschalen Inland', wert: `${VP_STANDARD.satz8} € (> 8 Std.) / ${VP_STANDARD.satz24} € (24 Std.)`, zahl: [VP_STANDARD.satz8, VP_STANDARD.satz24], quelle: '§ 9 Abs. 4a EStG', gueltigAb: '2020-01-01', geprueftAm: '2026-12-28', modul: 'verpflegung.js (VP_STANDARD)', aenderung: 'jaehrlich', hinweis: 'Die Werte lassen sich in den Einstellungen anpassen.' },
  { id: 'p35a', bereich: 'Kunden', titel: 'Steuerermäßigung Handwerkerleistungen', wert: `${P35A_SATZ} % der Arbeitskosten, höchstens ${P35A_MAX.toLocaleString('de-DE')} € Arbeitskosten im Jahr`, zahl: [P35A_SATZ, P35A_MAX], quelle: '§ 35a Abs. 3 EStG', gueltigAb: '2009-01-01', geprueftAm: '2026-12-28', modul: 'paragraph35a.js (P35A_SATZ, P35A_MAX)', aenderung: 'gesetz' },
  { id: 'bauabzug', bereich: 'Steuern', titel: 'Bauabzugsteuer', wert: `${BA_SATZ} % ohne Freistellungsbescheinigung`, zahl: BA_SATZ, quelle: '§§ 48 ff. EStG', gueltigAb: '2002-01-01', geprueftAm: '2026-12-28', modul: 'bauabzug.js (BA_SATZ)', aenderung: 'gesetz' },
  { id: 'dienstwagen-elektro', bereich: 'Lohn', titel: 'Dienstwagen Elektro (0,25-%-Regel)', wert: 'Listenpreis bis 70.000 €, ab Anschaffung 01.07.2025 bis 100.000 €', quelle: '§ 6 Abs. 1 Nr. 4 EStG', gueltigAb: '2025-07-01', geprueftAm: '2026-12-28', modul: 'dienstwagen.js (dwSatz)', aenderung: 'gesetz' },
];

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Datum der nächsten fälligen Prüfung (ISO). */
export function naechstePruefung(regel) {
  const d = new Date(`${regel.geprueftAm}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + (regel.pruefMonate || PRUEF_MONATE));
  return d.toISOString().slice(0, 10);
}

/** Alle Regeln mit Status: aktuell | faellig (Prüfdatum überschritten). */
export function rechtsstand(heute) {
  return RECHTSREGELN.map((r) => {
    const naechste = naechstePruefung(r);
    return { ...r, naechste, status: naechste <= heute ? 'faellig' : 'aktuell' };
  });
}

/** Formale Prüfung des Regelwerks (für Tests): Pflichtfelder, Datumsformat, eindeutige IDs. */
export function regelwerkFehler(regeln = RECHTSREGELN) {
  const fehler = [];
  const ids = new Set();
  for (const r of regeln) {
    if (!r.id || ids.has(r.id)) fehler.push(`doppelte oder fehlende ID: ${r.id}`);
    ids.add(r.id);
    for (const f of ['bereich', 'titel', 'wert', 'quelle', 'modul', 'aenderung']) if (!r[f]) fehler.push(`${r.id}: ${f} fehlt`);
    if (!ISO.test(r.gueltigAb || '')) fehler.push(`${r.id}: gueltigAb ungültig`);
    if (!ISO.test(r.geprueftAm || '')) fehler.push(`${r.id}: geprueftAm ungültig`);
  }
  return fehler;
}
