// Schnellzugriff: zuletzt benutzte Seiten und Favoriten (je Gerät, localStorage).
// Reine Logik plus kleine Speicher-Helfer (tests/schnellzugriff.test.mjs).

export const ZULETZT_KEY = 'kk-zuletzt';
export const FAVORITEN_KEY = 'kk-favoriten';
export const ZULETZT_MAX = 6;
export const FAVORITEN_MAX = 12;

const routeOk = (r) => typeof r === 'string' && /^[a-z0-9-]{1,40}$/.test(r);
const liste = (v) => (Array.isArray(v) ? v.filter(routeOk) : []);

/** Besuch vorne einreihen, Doppelte raus, höchstens max. */
export function merkeBesuch(bisher, route, max = ZULETZT_MAX) {
  if (!routeOk(route)) return liste(bisher).slice(0, max);
  return [route, ...liste(bisher).filter((r) => r !== route)].slice(0, max);
}

/** Favorit an/aus; neue Favoriten hinten, höchstens max. */
export function favoritUmschalten(bisher, route, max = FAVORITEN_MAX) {
  const l = liste(bisher);
  if (!routeOk(route)) return l;
  return l.includes(route) ? l.filter((r) => r !== route) : [...l, route].slice(-max);
}

/** Einträge zu Routen (nur bekannte, Reihenfolge der Routen). */
export function schnellEintraege(routen, punktVon) {
  return liste(routen).map((r) => punktVon(r)).filter(Boolean);
}

const lies = (k, s) => { try { return liste(JSON.parse(s?.getItem?.(k) || '[]')); } catch { return []; } };
const schreib = (k, v, s) => { try { s?.setItem?.(k, JSON.stringify(v)); } catch { /* privat/voll */ } return v; };

export const zuletzt = (s = globalThis.localStorage) => lies(ZULETZT_KEY, s);
export const favoriten = (s = globalThis.localStorage) => lies(FAVORITEN_KEY, s);
export const besuchMerken = (route, s = globalThis.localStorage) => schreib(ZULETZT_KEY, merkeBesuch(lies(ZULETZT_KEY, s), route), s);
export const favoritSetzen = (route, s = globalThis.localStorage) => schreib(FAVORITEN_KEY, favoritUmschalten(lies(FAVORITEN_KEY, s), route), s);
