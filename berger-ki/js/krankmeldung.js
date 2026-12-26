// Krankmeldung aus der Mitarbeiter-App. Reine Logik (tests/runde9.test.mjs).
//
// Die Meldung nutzt die Sammlung „urlaubsantraege“ (gleiche Felder, gleiche
// Regeln) und ist am Text-Anfang KRANK_PRAEFIX erkennbar. Keine Diagnose und
// kein AU-Foto: Die AU holt der Arbeitgeber als eAU bei der Krankenkasse ab.
// Das Büro nimmt sie zur Kenntnis; dann steht der Zeitraum als „krank“ in der
// Akte (Arbeitszeitkonto, Lohnexport) und betroffene Einsätze werden zum
// Umplanen angezeigt.

import { urlaubstageIm } from './urlaub.js';

export const KRANK_PRAEFIX = '🤒 Krank';

const isoTag = (d = new Date()) => d.toISOString().slice(0, 10);
const iso = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
const plusTage = (tag, n) => {
  const d = new Date(`${tag}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const kalenderTage = (von, bis) => Math.round((Date.parse(`${bis}T12:00:00Z`) - Date.parse(`${von}T12:00:00Z`)) / 864e5) + 1;

/** Ist dieser Antrag eine Krankmeldung? */
export const istKrankmeldung = (a) => String(a?.notiz || '').startsWith(KRANK_PRAEFIX);

/** Hinweis der Mitarbeiterin/des Mitarbeiters ohne Präfix. */
export const krankHinweis = (a) => String(a?.notiz || '').slice(KRANK_PRAEFIX.length).replace(/^:\s*/, '').trim();

/**
 * Neue Krankmeldung. von: erster Krankheitstag (heute oder bis 3 Tage zurück),
 * bis: voraussichtlich letzter Tag (ohne Angabe = von). hinweis: freiwillig,
 * z. B. „Arzttermin morgen, melde mich dann“ – bitte keine Diagnose.
 */
export function krankmeldung(d = {}, { id, mitarbeiterId, uid = '', name = '', stand = null, bisher = [], heute = isoTag(), jetzt = new Date().toISOString() } = {}) {
  const von = iso(d.von) || heute;
  const bis = iso(d.bis) || von;
  if (von < plusTage(heute, -3)) throw new Error('Weiter zurück bitte direkt mit dem Büro klären.');
  if (von > plusTage(heute, 1)) throw new Error('Eine Krankmeldung gilt ab heute (oder morgen früh).');
  if (bis < von) throw new Error('„Bis“ liegt vor „von“.');
  if (kalenderTage(von, bis) > 42) throw new Error('Bitte höchstens sechs Wochen auf einmal melden.');
  const doppelt = bisher.some((a) => istKrankmeldung(a) && ['offen', 'genehmigt'].includes(a.status) && a.von <= bis && von <= a.bis);
  if (doppelt) throw new Error('Für diese Tage hast du dich schon krank gemeldet.');
  const arbeitstage = urlaubstageIm({ von, bis }, { tageProWoche: stand?.arbeitstage, land: stand?.land });
  const hinweis = String(d.hinweis || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  return {
    id, mitarbeiterId: String(mitarbeiterId || ''), uid, name: String(name || '').slice(0, 80),
    von, bis, halb: false,
    // die Regeln verlangen tage > 0 – am Wochenende zählen die Kalendertage
    tage: arbeitstage || kalenderTage(von, bis),
    notiz: `${KRANK_PRAEFIX}${hinweis ? `: ${hinweis}` : ''}`.slice(0, 300),
    status: 'offen', erstelltAm: jetzt,
  };
}

/** Büro nimmt die Krankmeldung zur Kenntnis (Status „genehmigt“, Anzeige „zur Kenntnis genommen“). */
export function krankZurKenntnis(a, { antwort = '', von = '', bis = '', jetzt = new Date().toISOString() } = {}) {
  if (!istKrankmeldung(a)) throw new Error('Das ist keine Krankmeldung.');
  if (a.status !== 'offen') throw new Error('Diese Krankmeldung ist schon erledigt.');
  const neuBis = iso(bis) && iso(bis) >= a.von ? iso(bis) : a.bis;
  return { ...a, bis: neuBis, status: 'genehmigt', antwort: String(antwort || '').trim().slice(0, 300), entschiedenVon: String(von || '').slice(0, 80), entschiedenAm: jetzt };
}

/** Krankheit in die Akte (Abwesenheiten) – mehrfach aufrufbar, ohne Diagnose. */
export function krankInAkte(abwesenheiten = [], a) {
  const eintrag = { id: a.id, art: 'krank', von: a.von, bis: a.bis, halb: false, notiz: 'Krankmeldung aus der App' };
  return [...abwesenheiten.filter((x) => x.id !== a.id), eintrag];
}

/** Termine (Sammlung „termine“ und Projekttermine), in denen die Person im Zeitraum eingeplant ist. */
export function betroffeneEinsaetze({ termine = [], projekte = [] } = {}, { mitarbeiterId, von, bis }) {
  const ueber = (a, b) => a <= bis && von <= (b || a);
  const liste = [];
  for (const t of termine) {
    if (t._geloescht || !(t.mitarbeiterIds || []).includes(mitarbeiterId)) continue;
    const d = String(t.datum || t.start || '').slice(0, 10);
    const e = String(t.ende || t.bis || d).slice(0, 10);
    if (d && ueber(d, e)) liste.push({ id: t.id, datum: d, titel: t.titel || 'Termin', projektId: t.kiProjektId || t.projektId || '', quelle: 'termine' });
  }
  for (const p of projekte) {
    if (p._geloescht) continue;
    for (const t of p.termine || []) {
      const ids = t.mitarbeiterIds || p.mitarbeiterIds || [];
      if (!ids.includes(mitarbeiterId) || !t.datum || !ueber(t.datum, t.bis || t.datum)) continue;
      if (liste.some((x) => x.id === t.id)) continue;
      liste.push({ id: t.id, datum: t.datum, titel: t.titel || p.titel || 'Einsatz', projektId: p.id, quelle: 'projekt' });
    }
  }
  return liste.sort((a, b) => a.datum.localeCompare(b.datum));
}

/** Abwesenheit (krank/urlaub …) einer Person an einem Tag oder null. */
export function abwesendAm(m, tag) {
  return (m?.abwesenheiten || []).find((x) => x.von <= tag && tag <= (x.bis || x.von)) || null;
}

/**
 * Konflikte der Plantafel: Zellen mit Einsätzen an Tagen, an denen die Person
 * abwesend ist. Liefert { `${zeileId}|${tag}`: art }.
 */
export function planKonflikte(raster, mitarbeiter = []) {
  const map = Object.fromEntries(mitarbeiter.map((m) => [m.id, m]));
  const out = {};
  for (const z of raster?.zeilen || []) {
    const m = map[z.id];
    if (!m) continue;
    (z.zellen || []).forEach((zelle, i) => {
      const tag = raster.tage[i];
      const a = zelle.length ? abwesendAm(m, tag) : null;
      if (a) out[`${z.id}|${tag}`] = a.art;
    });
  }
  return out;
}
