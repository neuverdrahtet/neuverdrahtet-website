// Monatsauswertung Einnahmen & Ausgaben („BWA-light“): Umsatz aus den
// Ausgangsrechnungen, Kosten aus Eingangsrechnungen, Kassenausgaben und festen
// Monatskosten (Miete, Personal, Versicherung …) nach Kostenarten, Ergebnis je
// Monat, Vorjahresvergleich, CSV. Netto, nach Rechnungsdatum. Nur zur
// Orientierung – keine Steuerberatung. Reine Logik (tests/runde16.test.mjs).

import { alleRechnungsbelege } from './logik.js';

export const BWA_HINWEIS = 'Überblick aus den Belegen in der App (netto, nach Rechnungs- bzw. Buchungsdatum) – keine Steuerberatung und keine BWA nach DATEV. Abschreibungen, Lohnnebenkosten und Privatanteile fehlen, wenn sie nicht als feste Kosten eingetragen sind.';
export const KOSTENARTEN = {
  material: 'Material / Wareneinkauf',
  fremd: 'Fremdleistungen',
  personal: 'Personal',
  fahrzeug: 'Fahrzeuge',
  miete: 'Miete & Raumkosten',
  versicherung: 'Versicherungen & Beiträge',
  werkzeug: 'Werkzeug & Geräte',
  buero: 'Büro, Telefon & EDV',
  werbung: 'Werbung',
  sonstiges: 'Sonstige Kosten',
};
const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const leerKosten = () => Object.fromEntries(Object.keys(KOSTENARTEN).map((k) => [k, 0]));

/** Kostenart eines Eingangsbelegs. */
export function kostenartVon(b) {
  if (KOSTENARTEN[b?.kostenart]) return b.kostenart;
  if (b?.fahrzeugId) return 'fahrzeug';
  if (b?.art === 'fremd') return 'fremd';
  if (b?.art === 'material') return 'material';
  return 'sonstiges';
}

/** Feste Monatskosten normalisieren: { id, kostenart, titel, betrag (netto/Monat), von 'YYYY-MM', bis 'YYYY-MM' | '' }. */
export function fixkosten(e = {}, { id } = {}) {
  const betrag = cent(String(e.betrag ?? '').replace(',', '.'));
  if (!(betrag > 0)) throw new Error('Bitte den Betrag je Monat (netto) angeben.');
  const titel = String(e.titel || '').trim().slice(0, 80);
  if (!titel) throw new Error('Bitte angeben, wofür (z. B. Miete Halle).');
  const monat = (m) => (/^\d{4}-\d{2}$/.test(String(m || '')) ? m : '');
  const von = monat(e.von);
  if (!von) throw new Error('Bitte angeben, ab welchem Monat.');
  const bis = monat(e.bis);
  if (bis && bis < von) throw new Error('„Bis“ liegt vor „ab“.');
  return { id: e.id || id, kostenart: KOSTENARTEN[e.kostenart] ? e.kostenart : 'sonstiges', titel, betrag, von, bis };
}

const netto = (brutto, satz) => cent((Number(brutto) || 0) / (1 + (Number(satz) || 0) / 100));

/**
 * Auswertung eines Jahres.
 * → { jahr, monate: [{ monat, name, umsatz, kosten: {art}, kostenSumme, ergebnis, zukunft }], summe: {...}, kostenarten: [art mit Betrag] }
 */
export function bwa({ projekte = [], belege = [], kasse = [], fix = [], jahr, heute = '' } = {}) {
  const j = String(jahr);
  const monate = MONATE.map((name, i) => ({ monat: i + 1, name, umsatz: 0, kosten: leerKosten(), kostenSumme: 0, ergebnis: 0, zukunft: heute ? `${j}-${String(i + 1).padStart(2, '0')}` > heute.slice(0, 7) : false }));
  const m = (datum) => (String(datum || '').startsWith(`${j}-`) ? monate[Number(datum.slice(5, 7)) - 1] : null);
  for (const r of alleRechnungsbelege((projekte || []).filter((p) => !p._geloescht))) {
    const x = m(r.datum);
    if (x) x.umsatz = cent(x.umsatz + r.netto);
  }
  for (const b of belege || []) {
    if (b._geloescht) continue;
    const x = m(b.datum);
    if (!x) continue;
    const f = b.art === 'gutschrift' || b.gutschrift ? -1 : 1;
    const art = kostenartVon(b);
    x.kosten[art] = cent(x.kosten[art] + f * (Number(b.netto) || 0));
  }
  const storniert = new Set((kasse || []).filter((e) => e.stornoVon).map((e) => e.stornoVon));
  for (const e of kasse || []) {
    if (e.stornoVon || storniert.has(e.id)) continue;
    const x = m(e.datum);
    if (!x) continue;
    if (e.art === 'einnahme' && !e.projektRechnung) x.umsatz = cent(x.umsatz + netto(e.betrag, e.steuersatz));
    if (e.art === 'ausgabe') {
      const art = KOSTENARTEN[e.kostenart] ? e.kostenart : e.fahrzeugId ? 'fahrzeug' : 'sonstiges';
      x.kosten[art] = cent(x.kosten[art] + netto(e.betrag, e.steuersatz));
    }
  }
  for (const f of fix || []) {
    for (const x of monate) {
      const key = `${j}-${String(x.monat).padStart(2, '0')}`;
      if (x.zukunft || key < f.von || (f.bis && key > f.bis)) continue;
      x.kosten[f.kostenart] = cent(x.kosten[f.kostenart] + f.betrag);
    }
  }
  const summe = { umsatz: 0, kosten: leerKosten(), kostenSumme: 0, ergebnis: 0 };
  for (const x of monate) {
    x.kostenSumme = cent(Object.values(x.kosten).reduce((s, v) => s + v, 0));
    x.ergebnis = cent(x.umsatz - x.kostenSumme);
    summe.umsatz = cent(summe.umsatz + x.umsatz);
    for (const k of Object.keys(x.kosten)) summe.kosten[k] = cent(summe.kosten[k] + x.kosten[k]);
  }
  summe.kostenSumme = cent(Object.values(summe.kosten).reduce((s, v) => s + v, 0));
  summe.ergebnis = cent(summe.umsatz - summe.kostenSumme);
  summe.marge = summe.umsatz ? Math.round((summe.ergebnis / summe.umsatz) * 1000) / 10 : 0;
  summe.materialQuote = summe.umsatz ? Math.round((summe.kosten.material / summe.umsatz) * 1000) / 10 : 0;
  const kostenarten = Object.keys(KOSTENARTEN).filter((k) => summe.kosten[k]);
  return { jahr: Number(jahr), monate, summe, kostenarten };
}

/** Vergleich zum Vorjahr bis zum selben Monat: { umsatz, kosten, ergebnis } als Differenz in % (null ohne Vorjahr). */
export function bwaVergleich(akt, vor, { bisMonat = 12 } = {}) {
  const sum = (b, f) => b.monate.filter((x) => x.monat <= bisMonat).reduce((s, x) => s + f(x), 0);
  const pz = (a, b) => (b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : null);
  const a = { umsatz: sum(akt, (x) => x.umsatz), kosten: sum(akt, (x) => x.kostenSumme), ergebnis: sum(akt, (x) => x.ergebnis) };
  const v = { umsatz: sum(vor, (x) => x.umsatz), kosten: sum(vor, (x) => x.kostenSumme), ergebnis: sum(vor, (x) => x.ergebnis) };
  return { aktuell: a, vorjahr: v, umsatz: pz(a.umsatz, v.umsatz), kosten: pz(a.kosten, v.kosten), ergebnis: pz(a.ergebnis, v.ergebnis) };
}

/** CSV (Semikolon, deutsches Zahlenformat). */
export function bwaCsv(b) {
  const z = (n) => cent(n).toFixed(2).replace('.', ',');
  const kopf = ['Position', ...b.monate.map((x) => `${x.name} ${b.jahr}`), 'Summe'];
  const zeile = (titel, f, s) => [titel, ...b.monate.map((x) => z(f(x))), z(s)];
  const rows = [
    kopf,
    zeile('Umsatz (netto)', (x) => x.umsatz, b.summe.umsatz),
    ...Object.keys(KOSTENARTEN).filter((k) => b.summe.kosten[k]).map((k) => zeile(KOSTENARTEN[k], (x) => x.kosten[k], b.summe.kosten[k])),
    zeile('Kosten gesamt', (x) => x.kostenSumme, b.summe.kostenSumme),
    zeile('Ergebnis', (x) => x.ergebnis, b.summe.ergebnis),
  ];
  return `\ufeff${rows.map((r) => r.map((c) => (/[;"\n]/.test(c) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(';')).join('\r\n')}\r\n`;
}
