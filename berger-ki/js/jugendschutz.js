// Jugendarbeitsschutz für Beschäftigte unter 18 (JArbSchG): Prüfung der
// erfassten Zeiten, Hinweise auf der Plantafel (Wochenende, langer
// Berufsschultag) und ärztliche Untersuchungen (§§ 32, 33).
// Grundlage: Geburtsdatum in der Akte, Zeiten, Azubi-Daten (Berufsschultage).
// Hilfe für die Planung, keine Rechtsberatung. Reine Logik (tests/runde23.test.mjs).

import { abwesenheitAusTaetigkeit } from './lohn.js';

export const JU_HINWEIS = 'Prüfung nach dem Jugendarbeitsschutzgesetz (Stand 2025) aus den erfassten Zeiten: höchstens 8 Std. am Tag (8,5 Std., wenn andere Tage der Woche kürzer sind), 40 Std. und 5 Tage in der Woche, Ruhepausen 30 Min. ab 4,5 Std. und 60 Min. ab 6 Std., Nachtruhe 20–6 Uhr, 12 Std. Freizeit zwischen zwei Arbeitstagen, grundsätzlich keine Arbeit an Samstagen, Sonn- und Feiertagen (Ausnahmen §§ 16–18). Ein Berufsschultag mit mehr als fünf Unterrichtsstunden zählt mit 8 Std., danach keine Beschäftigung mehr (§ 9). Keine Rechtsberatung.';
export const JU_ARTEN = {
  tag: 'Mehr als 8 Std. am Tag',
  woche: 'Mehr als 40 Std. in der Woche',
  tage: 'Mehr als 5 Arbeitstage in der Woche',
  pause: 'Ruhepause zu kurz',
  nacht: 'Arbeit zwischen 20 und 6 Uhr',
  ruhe: 'Weniger als 12 Std. Freizeit',
  samstag: 'Arbeit am Samstag',
  sonntag: 'Arbeit am Sonntag',
  schultag: 'Arbeit am langen Berufsschultag',
};
export const JU_UNTERSUCHUNG = { erst: 'ju_erst', nach: 'ju_nach' };

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const plus = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const plusMonate = (iso, n) => { const [j, m, t] = iso.split('-').map(Number); const d = new Date(Date.UTC(j, m - 1 + n, 1)); const letzter = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(t, letzter)); return d.toISOString().slice(0, 10); };
const wtag = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const montag = (iso) => plus(iso, -((wtag(iso) + 6) % 7));
const uhr = (u) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(u || '').trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

/** Alter in vollen Jahren an einem Tag (ohne Geburtsdatum: null). */
export function alterAm(geburtsdatum, tag) {
  if (!ISO.test(String(geburtsdatum || '')) || !ISO.test(String(tag || ''))) return null;
  const [gj, gm, gt] = geburtsdatum.split('-').map(Number);
  const [j, m, t] = tag.split('-').map(Number);
  return j - gj - (m < gm || (m === gm && t < gt) ? 1 : 0);
}

/** Tag des 18. Geburtstags. */
export const volljaehrigAm = (m) => (ISO.test(String(m?.geburtsdatum || '')) ? plusMonate(m.geburtsdatum, 18 * 12) : '');

/** Ist die Person an diesem Tag jugendlich (15–17)? */
export function istJugendlich(m, tag) {
  const a = alterAm(m?.geburtsdatum, tag);
  return a !== null && a < 18 && !(m?.austrittsdatum && m.austrittsdatum < tag);
}

/** Minuten eines Zeiteintrags (dauerMinuten oder Ende − Beginn − Pause). */
function minutenVon(e) {
  if (Number.isFinite(Number(e.dauerMinuten)) && e.dauerMinuten !== '' && e.dauerMinuten != null) return Math.max(0, Number(e.dauerMinuten));
  const a = uhr(e.startzeit);
  let b = uhr(e.endzeit);
  if (a === null || b === null) return 0;
  if (b <= a) b += 1440;
  return Math.max(0, b - a - (Number(e.pauseMinuten) || 0));
}

/** Berufsschultage der Person: { tage: [1..5], lang: 0..5 } (Wochentag nach getDay). */
export function schultage(m) {
  const a = m?.azubi || {};
  const tage = (Array.isArray(a.schultage) ? a.schultage : []).map(Number).filter((n) => n >= 1 && n <= 5);
  const lang = Number(a.langerSchultag) || 0;
  return { tage: [...new Set(tage)].sort(), lang: lang >= 1 && lang <= 5 ? lang : 0 };
}

/**
 * Zeiten eines Jugendlichen prüfen.
 * Liefert [{ datum, art, text }] – nur Tage, an denen die Person unter 18 war.
 */
export function juPruefung(zeiten = [], m, { von = '0000-01-01', bis = '9999-12-31' } = {}) {
  const eigene = zeiten.filter((e) => e && !e._geloescht && !e.laeuft && e.mitarbeiterId === m.id && ISO.test(e.datum || '') && e.datum >= von && e.datum <= bis && istJugendlich(m, e.datum));
  const st = schultage(m);
  const tage = new Map();
  for (const e of eigene) {
    const abw = abwesenheitAusTaetigkeit(e.taetigkeit);
    if (abw && abw !== 'schule') continue;
    const t = tage.get(e.datum) || { datum: e.datum, arbeit: 0, schule: 0, pause: 0, start: null, ende: null };
    if (abw === 'schule') t.schule += minutenVon(e);
    else {
      t.arbeit += minutenVon(e);
      t.pause += Math.max(0, Number(e.pauseMinuten) || 0);
      const a = uhr(e.startzeit);
      let b = uhr(e.endzeit);
      if (a !== null) { t.start = t.start === null ? a : Math.min(t.start, a); if (b !== null) { if (b <= a) b += 1440; t.ende = t.ende === null ? b : Math.max(t.ende, b); } }
    }
    tage.set(e.datum, t);
  }
  const out = [];
  const push = (datum, art, extra = '') => out.push({ datum, art, text: `${JU_ARTEN[art]}${extra ? ` (${extra})` : ''}` });
  const h = (min) => `${String(Math.floor(min / 60))}:${String(min % 60).padStart(2, '0')} Std.`;
  const liste = [...tage.values()].sort((a, b) => a.datum.localeCompare(b.datum));
  // Wochen: Summe Arbeit + Berufsschule (langer Schultag mit 8 Std.)
  const wochen = new Map();
  for (const t of liste) {
    const w = montag(t.datum);
    const x = wochen.get(w) || { arbeit: 0, tage: 0, kurz: false, lang: [] };
    const langerTag = st.lang && wtag(t.datum) === st.lang;
    const anr = t.arbeit + (langerTag ? Math.max(480, t.schule) : t.schule);
    x.arbeit += anr;
    if (t.arbeit > 0 || t.schule > 0) x.tage += 1;
    if (t.arbeit > 0 && t.arbeit < 480) x.kurz = true;
    if (t.arbeit > 480) x.lang.push(t);
    wochen.set(w, x);
  }
  for (const t of liste) {
    const wt = wtag(t.datum);
    const w = wochen.get(montag(t.datum));
    if (t.arbeit > 510 || (t.arbeit > 480 && !w.kurz)) push(t.datum, 'tag', h(t.arbeit));
    if (t.arbeit > 360 && t.pause < 60) push(t.datum, 'pause', `${t.pause} statt 60 Min.`);
    else if (t.arbeit > 270 && t.pause < 30) push(t.datum, 'pause', `${t.pause} statt 30 Min.`);
    if (t.arbeit > 0 && ((t.start !== null && t.start < 360) || (t.ende !== null && t.ende > 1200))) push(t.datum, 'nacht');
    if (t.arbeit > 0 && wt === 6) push(t.datum, 'samstag');
    if (t.arbeit > 0 && wt === 0) push(t.datum, 'sonntag');
    if (t.arbeit > 0 && st.lang && wt === st.lang) push(t.datum, 'schultag');
    const vortag = tage.get(plus(t.datum, -1));
    if (vortag && vortag.ende !== null && t.start !== null && t.arbeit > 0 && vortag.arbeit > 0 && t.start + 1440 - vortag.ende < 720) push(t.datum, 'ruhe', `${h(t.start + 1440 - vortag.ende)}`);
  }
  for (const [w, x] of wochen) {
    if (x.arbeit > 2400) push(w, 'woche', `KW ab ${w.split('-').reverse().join('.')}: ${h(x.arbeit)}`);
    if (x.tage > 5) push(w, 'tage', `${x.tage} Tage`);
  }
  return out.sort((a, b) => a.datum.localeCompare(b.datum));
}

/** Gilt ein Untersuchungsnachweis? */
const nachweisAm = (m, art) => (m?.nachweise || []).filter((n) => n.art === art && ISO.test(n.datum || '')).sort((a, b) => b.datum.localeCompare(a.datum))[0] || null;

/**
 * Ärztliche Untersuchungen: Erstuntersuchung höchstens 14 Monate vor Beginn
 * (§ 32), erste Nachuntersuchung ein Jahr nach Beginn, spätestens nach
 * 14 Monaten (§ 33). Beginn: Ausbildungs- bzw. Eintrittsdatum.
 * → { beginn, erst: 'ok'|'fehlt'|'alt', nach: 'ok'|'faellig'|'ueberfaellig'|'spaeter'|'entfaellt', nachAb, nachBis }
 */
export function juUntersuchungen(m, heute) {
  const beginn = (ISO.test(m?.azubi?.beginn || '') && m.azubi.beginn) || (ISO.test(m?.eintrittsdatum || '') && m.eintrittsdatum) || '';
  if (!beginn || !istJugendlich(m, beginn)) return { beginn, erst: 'entfaellt', nach: 'entfaellt', nachAb: '', nachBis: '' };
  const e = nachweisAm(m, JU_UNTERSUCHUNG.erst);
  const erst = !e ? 'fehlt' : e.datum < plusMonate(beginn, -14) ? 'alt' : 'ok';
  const nachAb = plusMonate(beginn, 12);
  const nachBis = plusMonate(beginn, 14);
  const n = nachweisAm(m, JU_UNTERSUCHUNG.nach);
  let nach;
  if (!istJugendlich(m, nachAb)) nach = 'entfaellt';
  else if (n && n.datum >= plusMonate(beginn, 9)) nach = 'ok';
  else if (heute > nachBis) nach = 'ueberfaellig';
  else if (heute >= plusMonate(nachAb, -2)) nach = 'faellig';
  else nach = 'spaeter';
  return { beginn, erst, nach, nachAb, nachBis };
}

/**
 * Plantafel-Hinweise für Jugendliche: Einsätze am Samstag/Sonntag und am
 * langen Berufsschultag. → { 'maId|tag': text }
 */
export function juPlanKonflikte(raster, mitarbeiter = []) {
  const mm = Object.fromEntries(mitarbeiter.map((m) => [m.id, m]));
  const out = {};
  for (const z of raster?.zeilen || []) {
    const m = mm[z.id];
    if (!m?.geburtsdatum) continue;
    const st = schultage(m);
    (z.zellen || []).forEach((zelle, i) => {
      const tag = raster.tage[i];
      if (!zelle.length || !istJugendlich(m, tag)) return;
      const wt = wtag(tag);
      if (wt === 0 || wt === 6) out[`${z.id}|${tag}`] = `🧒 unter 18 – ${wt === 6 ? 'Samstag' : 'Sonntag'}`;
      else if (st.lang && wt === st.lang) out[`${z.id}|${tag}`] = '🧒 unter 18 – langer Berufsschultag';
      else if (st.tage.includes(wt)) out[`${z.id}|${tag}`] = '🧒 Berufsschule – Unterricht anrechnen';
    });
  }
  return out;
}

/**
 * Übersicht aller Jugendlichen.
 * → [{ m, alter, volljaehrig, verstoesse, unters }]
 */
export function juUebersicht(mitarbeiter = [], zeiten = [], { heute, tage = 28 } = {}) {
  return mitarbeiter.filter((m) => istJugendlich(m, heute)).map((m) => ({
    m, alter: alterAm(m.geburtsdatum, heute), volljaehrig: volljaehrigAm(m),
    verstoesse: juPruefung(zeiten, m, { von: plus(heute, -tage), bis: heute }),
    unters: juUntersuchungen(m, heute),
  })).sort((a, b) => String(a.m.name || '').localeCompare(String(b.m.name || '')));
}

/** Aufgaben für die Startseite. */
export function juAufgaben(uebersicht = []) {
  const l = [];
  for (const u of uebersicht) {
    if (u.unters.erst === 'fehlt' || u.unters.erst === 'alt') l.push({ m: u.m, art: 'erst', text: `Erstuntersuchung fehlt: ${u.m.name} (§ 32 JArbSchG)` });
    if (u.unters.nach === 'faellig' || u.unters.nach === 'ueberfaellig') l.push({ m: u.m, art: 'nach', text: `Nachuntersuchung ${u.unters.nach === 'ueberfaellig' ? 'überfällig' : 'fällig'}: ${u.m.name} (bis ${u.unters.nachBis.split('-').reverse().join('.')})` });
    if (u.verstoesse.length) l.push({ m: u.m, art: 'zeiten', text: `Jugendarbeitsschutz: ${u.verstoesse.length} Hinweis${u.verstoesse.length === 1 ? '' : 'e'} bei ${u.m.name}` });
  }
  return l;
}
