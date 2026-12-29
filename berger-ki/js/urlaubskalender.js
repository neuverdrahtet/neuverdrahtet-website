// Urlaubskalender & Mindestbesetzung: Jahresübersicht aller Mitarbeiter mit
// Urlaub, Krankheit, Berufsschule, Betriebsurlaub; Regel „mindestens N Leute,
// davon X mit Qualifikation“; Warnung, wenn ein Urlaubsantrag die Besetzung
// unterschreitet. Reine Logik (tests/runde16.test.mjs).

import { feiertage } from './team.js';
import { qualiStand, qualiTitel } from './qualifikation.js';

export const KAL_ARTEN = {
  urlaub: { kurz: 'U', name: 'Urlaub' },
  krank: { kurz: 'K', name: 'Krank' },
  sonder: { kurz: 'S', name: 'Sonderurlaub' },
  schule: { kurz: 'B', name: 'Berufsschule' },
  unbezahlt: { kurz: 'F', name: 'Unbezahlt frei' },
  abwesend: { kurz: 'A', name: 'Abwesend (Grund in der Personalakte)' },
  betrieb: { kurz: 'BU', name: 'Betriebsurlaub' },
};
export const MB_QUALIS = ['efk', 'ersthelfer', 'eup', 'schalt', 'aus', 'buehne', 'fuehrerschein'];
export const MB_HINWEIS = 'Prüft nur die in der App eingetragenen Abwesenheiten und Nachweise. Hilfe für die Planung, keine Rechtsberatung.';

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const plus = (tag, n) => { const d = new Date(`${tag}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const wochentag = (tag) => new Date(`${tag}T00:00:00Z`).getUTCDay();

/** Alle Tage zwischen von und bis (inklusive). */
export function tageVon(von, bis) {
  const liste = [];
  for (let t = von; t <= bis && liste.length < 800; t = plus(t, 1)) liste.push(t);
  return liste;
}

/** Arbeitstag (Mo–Fr ohne Feiertag)? feiertagSet: Set der Feiertage. */
export const istArbeitstag = (tag, feiertagSet) => ![0, 6].includes(wochentag(tag)) && !feiertagSet.has(tag);

const feiertagSetFuer = (von, bis, land) => {
  const s = new Set();
  for (let j = Number(von.slice(0, 4)); j <= Number(bis.slice(0, 4)); j++) for (const [t] of feiertage(j, land)) s.add(t);
  return s;
};

/** Aktiv an diesem Tag (eingetreten, nicht ausgetreten, nicht gelöscht)? */
export const aktivAm = (m, tag) => !m._geloescht && (!m.eintrittsdatum || m.eintrittsdatum <= tag) && (!m.austrittsdatum || m.austrittsdatum >= tag);

/** Abwesenheit eines Mitarbeiters an einem Tag: Art oder ''. */
export function abwesendAm(m, tag, { betriebsurlaub = [] } = {}) {
  const a = (m.abwesenheiten || []).find((x) => x.von <= tag && tag <= (x.bis || x.von));
  if (a) return a.betriebsurlaub ? 'betrieb' : (KAL_ARTEN[a.art] ? a.art : 'urlaub');
  if ((betriebsurlaub || []).some((b) => b.von <= tag && tag <= b.bis)) return 'betrieb';
  return '';
}

/**
 * Kalender für einen Zeitraum: { tage: [{ tag, arbeitstag, feiertag }], zeilen: [{ m, tage: { tag: art|'' } , summe: { art: n } }] }
 */
export function urlaubskalender(mitarbeiter = [], { von, bis, land = 'NW', betriebsurlaub = [] } = {}) {
  const fs = feiertagSetFuer(von, bis, land);
  const fname = new Map();
  for (let j = Number(von.slice(0, 4)); j <= Number(bis.slice(0, 4)); j++) for (const [t, n] of feiertage(j, land)) fname.set(t, n);
  const tage = tageVon(von, bis).map((tag) => ({ tag, arbeitstag: istArbeitstag(tag, fs), feiertag: fname.get(tag) || '', wochenende: [0, 6].includes(wochentag(tag)) }));
  const zeilen = mitarbeiter.filter((m) => !m._geloescht && (!m.austrittsdatum || m.austrittsdatum >= von) && (!m.eintrittsdatum || m.eintrittsdatum <= bis)).map((m) => {
    const t = {}, summe = {};
    for (const d of tage) {
      if (!aktivAm(m, d.tag)) { t[d.tag] = 'aus'; continue; }
      const art = abwesendAm(m, d.tag, { betriebsurlaub });
      t[d.tag] = art;
      if (art && d.arbeitstag) summe[art] = (summe[art] || 0) + 1;
    }
    return { m, tage: t, summe };
  });
  return { tage, zeilen };
}

/** Regel normalisieren: { gesamt, qualis: [{ art, anzahl }] }. */
export function mbRegel(r = {}) {
  const gesamt = Math.max(0, Math.min(99, Math.round(Number(r.gesamt) || 0)));
  const qualis = (r.qualis || []).filter((q) => MB_QUALIS.includes(q.art) && Number(q.anzahl) > 0).map((q) => ({ art: q.art, anzahl: Math.min(99, Math.round(Number(q.anzahl))) }));
  return { gesamt, qualis };
}
export const regelAktiv = (r) => !!(r && (r.gesamt > 0 || (r.qualis || []).length));

/** Wer ist an einem Tag da? → [m] */
export function anwesendAm(mitarbeiter, tag, { betriebsurlaub = [], zusatz = null } = {}) {
  return mitarbeiter.filter((m) => aktivAm(m, tag) && !abwesendAm(m, tag, { betriebsurlaub })
    && !(zusatz && zusatz.mitarbeiterId === m.id && zusatz.von <= tag && tag <= zusatz.bis));
}

/**
 * Tage im Zeitraum, an denen die Mindestbesetzung nicht erreicht ist.
 * zusatz: geplante Abwesenheit { mitarbeiterId, von, bis } (z. B. Urlaubsantrag).
 * Betriebsurlaub-Tage zählen nicht (da ist der Betrieb zu).
 * → [{ tag, anwesend, fehlt: [text] }]
 */
export function besetzungsLuecken(mitarbeiter = [], regel, { von, bis, land = 'NW', betriebsurlaub = [], zusatz = null } = {}) {
  const r = mbRegel(regel);
  if (!regelAktiv(r) || !von || !bis) return [];
  const fs = feiertagSetFuer(von, bis, land);
  const luecken = [];
  for (const tag of tageVon(von, bis)) {
    if (!istArbeitstag(tag, fs)) continue;
    if ((betriebsurlaub || []).some((b) => b.von <= tag && tag <= b.bis)) continue;
    const da = anwesendAm(mitarbeiter, tag, { betriebsurlaub, zusatz });
    const fehlt = [];
    if (r.gesamt && da.length < r.gesamt) fehlt.push(`${da.length} von mindestens ${r.gesamt} da`);
    for (const q of r.qualis) {
      const n = da.filter((m) => qualiStand(m, q.art, tag) === 'ok').length;
      if (n < q.anzahl) fehlt.push(`${qualiTitel(q.art)}: ${n} von ${q.anzahl}`);
    }
    if (fehlt.length) luecken.push({ tag, anwesend: da.length, namen: da.map((m) => m.name || ''), fehlt });
  }
  return luecken;
}

/** Nur die Lücken, die durch den Antrag neu entstehen. */
export function antragsLuecken(mitarbeiter, regel, antrag, opt = {}) {
  const ohne = new Set(besetzungsLuecken(mitarbeiter, regel, { ...opt, von: antrag.von, bis: antrag.bis }).map((l) => l.tag));
  return besetzungsLuecken(mitarbeiter, regel, { ...opt, von: antrag.von, bis: antrag.bis, zusatz: { mitarbeiterId: antrag.mitarbeiterId, von: antrag.von, bis: antrag.bis } }).filter((l) => !ohne.has(l.tag));
}

/** Kurztext für Lücken („3 Tage unterbesetzt: 04.08., 05.08. …“). */
export function lueckenText(luecken, max = 4) {
  if (!luecken.length) return '';
  const d = (t) => `${t.slice(8, 10)}.${t.slice(5, 7)}.`;
  return `${luecken.length} ${luecken.length === 1 ? 'Tag' : 'Tage'} unterbesetzt: ${luecken.slice(0, max).map((l) => d(l.tag)).join(', ')}${luecken.length > max ? ' …' : ''} (${luecken[0].fehlt.join('; ')})`;
}
