// Online-Terminbuchung für den Kundendienst: das Büro gibt Zeitfenster frei,
// die App rechnet die freien aus (belegte Termine fallen weg) und stellt sie
// ins Kundenportal. Der Kunde wählt eines und beschreibt das Problem; das kommt
// als Nachricht ins Büro und wird dort mit einem Klick zum Kundendienstauftrag.
import { feiertagsSet } from './team.js';

const uhr = /^([01]\d|2[0-3]):[0-5]\d$/;
const minVon = (t) => (uhr.test(String(t || '')) ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null);
const zeit = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const tagIso = (d) => d.toISOString().slice(0, 10);
const plusTage = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return tagIso(d); };
const wochentag = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();

export const BUCHUNG_STANDARD = { aktiv: false, dauer: 60, von: '08:00', bis: '16:00', tage: [1, 2, 3, 4, 5], vorlauf: 1, wochen: 2, hinweis: '' };
export const WUNSCH_PRAEFIX = '📅 Terminwunsch:';
export const MAX_SLOTS = 40;

/** Einstellungen säubern (Formular oder gespeicherter Stand). */
export function buchungEinstellungen(e = {}) {
  const s = { ...BUCHUNG_STANDARD, ...e };
  const dauer = Math.round(Number(s.dauer));
  const von = uhr.test(s.von) ? s.von : BUCHUNG_STANDARD.von;
  const bis = uhr.test(s.bis) ? s.bis : BUCHUNG_STANDARD.bis;
  if (minVon(bis) <= minVon(von)) throw new Error('„Bis“ muss nach „Von“ liegen.');
  if (!(dauer >= 15 && dauer <= 480)) throw new Error('Dauer bitte zwischen 15 und 480 Minuten.');
  const tage = [...new Set((Array.isArray(s.tage) ? s.tage : []).map(Number).filter((t) => t >= 0 && t <= 6))].sort();
  if (s.aktiv && !tage.length) throw new Error('Bitte mindestens einen Wochentag wählen.');
  return {
    aktiv: !!s.aktiv, dauer, von, bis, tage,
    vorlauf: Math.min(14, Math.max(0, Math.round(Number(s.vorlauf) || 0))),
    wochen: Math.min(8, Math.max(1, Math.round(Number(s.wochen) || 2))),
    hinweis: String(s.hinweis || '').trim().slice(0, 300),
  };
}

/**
 * Freie Zeitfenster. belegt: [{ datum, von, bis }] – Termine ohne Uhrzeit blockieren
 * nichts (Baustellentage), Termine ohne Ende zählen mit der Fensterdauer.
 */
export function freieSlots({ einstellungen, belegt = [], heute, land = '' }) {
  const s = buchungEinstellungen(einstellungen);
  if (!s.aktiv) return [];
  const out = [];
  const start = plusTage(heute, Math.max(1, s.vorlauf));
  const ende = plusTage(heute, s.wochen * 7);
  const feiertage = land ? feiertagsSet(start, ende, land) : new Set();
  const proTag = new Map();
  for (const b of belegt) {
    const a = minVon(b.von);
    if (!b.datum || a === null) continue;
    const e = minVon(b.bis) ?? a + s.dauer;
    proTag.set(b.datum, [...(proTag.get(b.datum) || []), [a, e]]);
  }
  for (let d = start; d <= ende && out.length < MAX_SLOTS; d = plusTage(d, 1)) {
    if (!s.tage.includes(wochentag(d)) || feiertage.has(d)) continue;
    const besetzt = proTag.get(d) || [];
    for (let m = minVon(s.von); m + s.dauer <= minVon(s.bis) && out.length < MAX_SLOTS; m += s.dauer) {
      if (besetzt.some(([a, e]) => m < e && a < m + s.dauer)) continue;
      out.push({ datum: d, von: zeit(m), bis: zeit(m + s.dauer) });
    }
  }
  return out;
}

/** Belegte Zeiten aus den Projektterminen. */
export function belegteZeiten(projekte = []) {
  return projekte.filter((p) => !p._geloescht).flatMap((p) => (p.termine || []).map((t) => ({ datum: t.datum, von: t.von || '', bis: t.bis || '' })));
}

/** Nachrichtentext (die Regeln erlauben im Portal nur Name, Telefon und Text). */
export function terminwunschText({ datum, von, bis, anliegen }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(datum || '')) || !uhr.test(von) || !uhr.test(bis)) throw new Error('Bitte ein Zeitfenster wählen.');
  const a = String(anliegen || '').trim();
  if (a.length < 3) throw new Error('Bitte kurz beschreiben, worum es geht.');
  return `${WUNSCH_PRAEFIX} ${datum} ${von}–${bis}\n${a}`.slice(0, 2000);
}

/** Terminwunsch aus einer Portal-Nachricht lesen (oder null). */
export function terminwunschAusText(text) {
  const m = /^📅 Terminwunsch: (\d{4}-\d{2}-\d{2}) ([0-2]\d:[0-5]\d)–([0-2]\d:[0-5]\d)\n?([\s\S]*)$/.exec(String(text || ''));
  if (!m) return null;
  return { datum: m[1], von: m[2], bis: m[3], anliegen: m[4].trim() };
}

/** Für das Portal: nach Tag gruppiert. */
export function slotsNachTag(slots = []) {
  const tage = new Map();
  for (const s of slots) tage.set(s.datum, [...(tage.get(s.datum) || []), s]);
  return [...tage].map(([datum, liste]) => ({ datum, slots: liste }));
}
