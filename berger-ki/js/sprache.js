// App-Sprache für den Mitarbeiter-Zugang. Schlüssel ist der deutsche Text;
// fehlt eine Übersetzung, bleibt es deutsch. Platzhalter: {name}.
// Das Büro arbeitet immer auf Deutsch (Sprache bleibt dort „de“).
import { TEXTE } from './sprachen.js';

export const SPRACHEN = [
  ['de', 'Deutsch'], ['en', 'English'], ['pl', 'Polski'], ['ro', 'Română'],
  ['tr', 'Türkçe'], ['ru', 'Русский'], ['uk', 'Українська'], ['hr', 'Hrvatski / Srpski / Bosanski'],
];
const CODES = SPRACHEN.map(([c]) => c);
const SCHLUESSEL = 'kk-sprache';
// Browser-Sprachen, die auf eine angebotene Sprache passen
const AEHNLICH = { sr: 'hr', bs: 'hr', sh: 'hr', mo: 'ro' };

let aktiv = 'de';

export const sprache = () => aktiv;

export function setzeSprache(code) {
  aktiv = CODES.includes(code) ? code : 'de';
  if (typeof document !== 'undefined') document.documentElement.lang = aktiv;
  return aktiv;
}

/** Übersetzt einen deutschen Text in die aktive Sprache; {platzhalter} werden ersetzt. */
export function t(de, werte = {}) {
  const s = (aktiv !== 'de' && TEXTE[aktiv]?.[de]) || de;
  return String(s).replace(/\{(\w+)\}/g, (m, k) => (k in werte ? String(werte[k]) : m));
}

/** Gewählte Sprache des Geräts, sonst die erste passende Browser-Sprache, sonst Deutsch. */
export function gespeicherteSprache(speicher = globalThis.localStorage, browser = globalThis.navigator?.languages || []) {
  const gewaehlt = speicher?.getItem?.(SCHLUESSEL);
  if (CODES.includes(gewaehlt)) return gewaehlt;
  for (const l of browser) {
    const c = String(l || '').toLowerCase().split('-')[0];
    if (CODES.includes(c)) return c;
    if (AEHNLICH[c]) return AEHNLICH[c];
  }
  return 'de';
}

export function speichereSprache(code, speicher = globalThis.localStorage) {
  const c = setzeSprache(code);
  try { speicher?.setItem?.(SCHLUESSEL, c); } catch { /* privat */ }
  return c;
}

const LOCALE = { de: 'de-DE', en: 'en-GB', pl: 'pl-PL', ro: 'ro-RO', tr: 'tr-TR', ru: 'ru-RU', uk: 'uk-UA', hr: 'hr-HR' };

/** Kurzer Wochentag in der aktiven Sprache (z. B. „Mo“, „Mon“, „pon.“). */
export function wochentag(iso) {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(LOCALE[aktiv] || 'de-DE', { weekday: 'short' });
}

/** Zahl mit Tausenderpunkt nach Sprache. */
/** BCP-47-Gebietsschema der App-Sprache (Spracheingabe, Vorlesen). */
export const gebiet = () => LOCALE[aktiv] || 'de-DE';
export const zahl = (n) => Number(n || 0).toLocaleString(LOCALE[aktiv] || 'de-DE');
