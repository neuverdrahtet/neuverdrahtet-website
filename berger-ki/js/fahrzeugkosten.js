// Fahrzeugkosten je Kilometer: Tank-, Werkstatt-, Versicherungs- und
// Steuerbelege je Fahrzeug (Eingangsrechnungen und Kasse mit fahrzeugId) plus
// feste Kosten (Leasing/Monat, Versicherung/Jahr, Steuer/Jahr) am Fahrzeug,
// geteilt durch die Kilometer aus dem Fahrtenbuch. Vergleich der Fahrzeuge und
// Vorschlag für den Kilometersatz im Bausteinrechner. Reine Logik
// (tests/runde16.test.mjs).

import { fahrtenSummen } from './fahrtenbuch.js';
import { tankSumme } from './tankkarte.js';

export const FZ_KOSTEN = {
  tanken: 'Tanken / Laden',
  werkstatt: 'Werkstatt & Reifen',
  versicherung: 'Versicherung',
  steuer: 'Kfz-Steuer',
  leasing: 'Leasing / Finanzierung',
  sonstiges: 'Sonstiges (Wäsche, Parken, Maut …)',
};
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const zahl = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? cent(n) : 0; };
const netto = (brutto, satz) => cent((Number(brutto) || 0) / (1 + (Number(satz) || 0) / 100));
const leer = () => Object.fromEntries(Object.keys(FZ_KOSTEN).map((k) => [k, 0]));
const monate = (von, bis) => {
  const [jv, mv] = von.split('-').map(Number);
  const [jb, mb] = bis.split('-').map(Number);
  return Math.max(0, (jb - jv) * 12 + (mb - mv) + 1);
};

/** Feste Kosten am Fahrzeug normalisieren. */
export function fahrzeugFix(e = {}) {
  return { leasingMonat: zahl(e.leasingMonat), versicherungJahr: zahl(e.versicherungJahr), steuerJahr: zahl(e.steuerJahr), seit: /^\d{4}-\d{2}$/.test(String(e.seit || '')) ? e.seit : '' };
}

/** Kostenart eines Fahrzeugbelegs. */
export const fzArt = (b) => (FZ_KOSTEN[b?.fahrzeugArt] ? b.fahrzeugArt : 'sonstiges');

/**
 * Kosten eines Fahrzeugs im Zeitraum (von/bis 'YYYY-MM-DD', bis höchstens heute für feste Kosten).
 * → { fahrzeug, kosten: {art}, summe, km, jeKm, belege: n, monate }
 */
export function fahrzeugKosten(fahrzeug, { belege = [], kasse = [], fahrten = [], von, bis } = {}) {
  const kosten = leer();
  let n = 0;
  // Importierte Tankkarten-Buchungen ersetzen Tank-Belege (Sammelrechnung der Tankkarte), damit nichts doppelt zählt
  const tank = tankSumme(fahrzeug, { von, bis });
  if (tank.anzahl) { kosten.tanken = tank.netto; n += tank.anzahl; }
  for (const b of belege || []) {
    if (b._geloescht || b.fahrzeugId !== fahrzeug.id || b.datum < von || b.datum > bis) continue;
    if (tank.anzahl && fzArt(b) === 'tanken') continue;
    const f = b.art === 'gutschrift' || b.gutschrift ? -1 : 1;
    kosten[fzArt(b)] = cent(kosten[fzArt(b)] + f * (Number(b.netto) || 0));
    n++;
  }
  const storniert = new Set((kasse || []).filter((e) => e.stornoVon).map((e) => e.stornoVon));
  for (const e of kasse || []) {
    if (e.art !== 'ausgabe' || e.stornoVon || storniert.has(e.id) || e.fahrzeugId !== fahrzeug.id || e.datum < von || e.datum > bis) continue;
    if (tank.anzahl && fzArt(e) === 'tanken') continue;
    kosten[fzArt(e)] = cent(kosten[fzArt(e)] + netto(e.betrag, e.steuersatz));
    n++;
  }
  const fix = fahrzeugFix(fahrzeug.kosten || {});
  const start = fix.seit && fix.seit > von.slice(0, 7) ? fix.seit : von.slice(0, 7);
  const mz = fix.seit || fix.leasingMonat || fix.versicherungJahr || fix.steuerJahr ? monate(start, bis.slice(0, 7)) : 0;
  if (mz) {
    kosten.leasing = cent(kosten.leasing + fix.leasingMonat * mz);
    kosten.versicherung = cent(kosten.versicherung + (fix.versicherungJahr / 12) * mz);
    kosten.steuer = cent(kosten.steuer + (fix.steuerJahr / 12) * mz);
  }
  const summe = cent(Object.values(kosten).reduce((s, v) => s + v, 0));
  const km = fahrtenSummen(fahrten, fahrzeug.id, { von, bis }).gesamt;
  return { fahrzeug, kosten, summe, km, jeKm: km > 0 ? Math.round((summe / km) * 1000) / 1000 : null, belege: n, monate: mz, tankkarte: tank.anzahl };
}

/** Alle Fahrzeuge vergleichen, teuerstes je km zuerst; Fahrzeuge ohne km am Ende. */
export function fahrzeugVergleich(fahrzeuge = [], opt = {}) {
  return fahrzeuge.map((f) => fahrzeugKosten(f, opt)).sort((a, b) => (b.jeKm ?? -1) - (a.jeKm ?? -1));
}

/** Gewichteter Durchschnitt €/km über alle Fahrzeuge mit km (null ohne Daten). */
export function kmSatzVorschlag(liste = []) {
  const mit = liste.filter((x) => x.km > 0 && x.summe > 0);
  const km = mit.reduce((s, x) => s + x.km, 0);
  if (!km) return null;
  return Math.round((mit.reduce((s, x) => s + x.summe, 0) / km) * 100) / 100;
}
