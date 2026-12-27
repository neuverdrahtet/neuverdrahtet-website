// Wochenzettel bestätigen: Monteure bestätigen ihre Stunden der Woche in der
// App mit Unterschrift. Das Büro sieht, wer offen ist, und ob nach der
// Bestätigung noch etwas geändert wurde. Die Unterschrift bleibt in der
// Meldung, in der Mitarbeiterakte steht nur der Vermerk. Reine Logik
// (tests/runde15.test.mjs).

import { wochenStart, kalenderwoche, plusTageIso, zeitenSignatur } from './team.js';

export const WZ_MAX_WOCHEN = 60; // so viele Vermerke bleiben in der Akte
export const WZ_STATUS = { bestaetigt: 'bestätigt', geaendert: 'nach Bestätigung geändert', offen: 'offen', leer: 'keine Zeiten' };

const minuten = (z) => Math.max(0, Math.round(Number(z.dauerMinuten) || 0));
const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/** Kurzer Prüfwert über die Einträge (ändert sich bei jeder Korrektur). */
export function wochenHash(eintraege) {
  const s = zeitenSignatur(eintraege);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Zeiten einer Woche eines Mitarbeiters. */
export function wochenDaten(zeiten = [], maId, montagRoh) {
  const montag = wochenStart(montagRoh);
  const bis = plusTageIso(montag, 6);
  const liste = zeiten.filter((z) => z && !z._geloescht && !z.laeuft && z.mitarbeiterId === maId && z.datum >= montag && z.datum <= bis);
  const tage = [];
  for (let t = montag; t <= bis; t = plusTageIso(t, 1)) {
    const m = liste.filter((z) => z.datum === t).reduce((n, z) => n + minuten(z), 0);
    if (m) tage.push({ datum: t, minuten: m });
  }
  const { kw, jahr } = kalenderwoche(montag);
  return { montag, bis, kw, jahr, minuten: liste.reduce((n, z) => n + minuten(z), 0), tage, anzahl: liste.length, hash: wochenHash(liste) };
}

/** Darf diese Woche bestätigt werden? (ab Freitag der Woche) */
export function bestaetigbar(montag, heute) {
  return DATUM.test(montag || '') && plusTageIso(montag, 4) <= heute;
}

/** Inhalt der Meldung aus der App (Unterschrift als Bild). */
export function wochenzettelMeldung(w, { unterschrift, name = '' }) {
  if (!unterschrift?.bild) throw new Error('Bitte unterschreiben.');
  if (!w.anzahl) throw new Error('In dieser Woche sind keine Zeiten eingetragen.');
  return {
    text: `Wochenzettel KW ${w.kw}/${w.jahr} bestätigt: ${Math.round(w.minuten / 6) / 10} Std.`.replace('.', ','),
    wochenzettel: { montag: w.montag, minuten: w.minuten, hash: w.hash, tage: w.tage.slice(0, 7), unterschrift: { bild: unterschrift.bild, name: String(unterschrift.name || name).slice(0, 80) } },
  };
}

/** Bestätigung aus einer Meldung in die Mitarbeiterakte (ohne Bild, nur Vermerk). */
export function wochenzettelUebernehmen(m, meld) {
  const w = meld?.daten?.wochenzettel;
  if (!m || !w || !DATUM.test(w.montag || '')) return null;
  const alt = m.wochenzettel || {};
  if (alt[w.montag]?.meldungId === meld.id) return null;
  const neu = { ...alt, [w.montag]: { minuten: Math.round(Number(w.minuten) || 0), hash: String(w.hash || '').slice(0, 20), am: String(meld.am || '').slice(0, 30), meldungId: String(meld.id || ''), name: String(w.unterschrift?.name || meld.name || '').slice(0, 80) } };
  const behalten = Object.keys(neu).sort().slice(-WZ_MAX_WOCHEN);
  return { ...m, wochenzettel: Object.fromEntries(behalten.map((k) => [k, neu[k]])) };
}

/** Stand der letzten abgeschlossenen Wochen eines Mitarbeiters. */
export function wochenzettelStand(m, zeiten = [], { heute, wochen = 6 } = {}) {
  const liste = [];
  let montag = wochenStart(heute);
  if (!bestaetigbar(montag, heute)) montag = plusTageIso(montag, -7);
  for (let i = 0; i < wochen; i++, montag = plusTageIso(montag, -7)) {
    if (m.eintrittsdatum && plusTageIso(montag, 6) < m.eintrittsdatum) break;
    const w = wochenDaten(zeiten, m.id, montag);
    const v = m.wochenzettel?.[montag] || null;
    const status = v ? (v.hash === w.hash ? 'bestaetigt' : 'geaendert') : w.anzahl ? 'offen' : 'leer';
    liste.push({ ...w, vermerk: v, status });
  }
  return liste;
}

/** Offene Wochenzettel aller Mitarbeiter (für Startseite und Lohn). */
export function offeneWochenzettel({ mitarbeiter = [], zeiten = [], heute, wochen = 4 } = {}) {
  return mitarbeiter
    .filter((m) => !m._geloescht && !(m.austrittsdatum && m.austrittsdatum < plusTageIso(heute, -28)))
    .map((m) => ({ m, wochen: wochenzettelStand(m, zeiten, { heute, wochen }).filter((w) => w.status === 'offen' || w.status === 'geaendert') }))
    .filter((x) => x.wochen.length);
}

/** Wochen eines Monats, die noch nicht (oder nicht mehr) bestätigt sind – für den Lohnexport. */
export function unbestaetigtImMonat(m, zeiten = [], monat) {
  const von = `${monat}-01`;
  const [j, mo] = monat.split('-').map(Number);
  const ende = `${monat}-${String(new Date(Date.UTC(j, mo, 0)).getUTCDate()).padStart(2, '0')}`;
  const liste = [];
  for (let montag = wochenStart(von); montag <= ende; montag = plusTageIso(montag, 7)) {
    const w = wochenDaten(zeiten, m.id, montag);
    if (!w.anzahl) continue;
    const v = m.wochenzettel?.[montag];
    if (!v) liste.push({ ...w, status: 'offen' });
    else if (v.hash !== w.hash) liste.push({ ...w, status: 'geaendert' });
  }
  return liste;
}

/** Spiegel für die App: Bestätigungen der letzten Wochen (ohne Bild). */
export function wochenzettelSpiegel(m) {
  const alle = Object.entries(m.wochenzettel || {}).sort(([a], [b]) => a.localeCompare(b)).slice(-10);
  return Object.fromEntries(alle.map(([k, v]) => [k, { am: v.am, hash: v.hash, minuten: v.minuten }]));
}

/** Daten aus der App prüfen (für die Meldung). */
export function wochenzettelPruefen(w = {}) {
  if (!DATUM.test(w.montag || '') || wochenStart(w.montag) !== w.montag) throw new Error('Woche ungültig.');
  const bild = String(w.unterschrift?.bild || '');
  if (!/^data:image\/png;base64,/.test(bild) || bild.length > 150000) throw new Error('Bitte unterschreiben.');
  const minuten = Math.round(Number(w.minuten) || 0);
  if (minuten < 0 || minuten > 7 * 24 * 60) throw new Error('Stunden ungültig.');
  return {
    montag: w.montag, minuten, hash: String(w.hash || '').slice(0, 20),
    tage: (Array.isArray(w.tage) ? w.tage : []).slice(0, 7).filter((t) => DATUM.test(t?.datum || '')).map((t) => ({ datum: t.datum, minuten: Math.max(0, Math.round(Number(t.minuten) || 0)) })),
    unterschrift: { bild, name: String(w.unterschrift?.name || '').slice(0, 80) },
  };
}
