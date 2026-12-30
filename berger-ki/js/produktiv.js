// Produktive Stunden: Zeiten auf Aufträgen gegen Fahrt, Lager/Werkstatt, Büro
// und Sonstiges – für den Betrieb und je Mitarbeiter, mit Vergleich zum
// nicht verrechenbaren Anteil aus dem Stundensatz-Rechner.
import { laufMinuten } from './team.js';

export const ZEIT_ARTEN = [
  ['auftrag', 'Auf Aufträgen', '🛠'],
  ['fahrt', 'Fahrt', '🚐'],
  ['lager', 'Lager / Werkstatt / Material', '📦'],
  ['buero', 'Büro / Besprechung', '🗂'],
  ['sonstiges', 'Sonstiges ohne Auftrag', '•'],
];

// Stichwörter je Art; dazu die Übersetzungen der Vorschläge der Mitarbeiter-App
// Für diese Vorschläge gibt es (noch) keine Übersetzungszeilen in sprachen.js; Test prüft das (sprache.test.mjs)
const uebersetzt = (de) => [String(de).toLowerCase()];
const STICHWORTE = {
  fahrt: ['fahrt', 'anfahrt', 'rückfahrt', 'unterwegs', 'tour', 'stau', ...uebersetzt('Fahrt')],
  lager: ['lager', 'werkstatt', 'material', 'großhandel', 'grosshandel', 'einkauf', 'aufräumen', 'fahrzeug', 'tanken', 'werkzeug', ...uebersetzt('Material holen'), ...uebersetzt('Werkstatt')],
  buero: ['büro', 'buero', 'verwaltung', 'besprechung', 'angebot', 'aufmaß', 'planung', 'schulung', 'unterweisung', 'telefon'],
};

/** Art eines Zeiteintrags: mit Auftrag „auftrag“, sonst nach Tätigkeit/Notiz. */
export function zeitArt(z) {
  if (String(z?.projektId || '').trim()) return 'auftrag';
  const text = `${z?.taetigkeit || ''} ${z?.beschreibung || ''}`.toLowerCase();
  for (const art of ['fahrt', 'lager', 'buero']) if (STICHWORTE[art].some((w) => w && text.includes(w))) return art;
  return 'sonstiges';
}

const leer = () => Object.fromEntries(ZEIT_ARTEN.map(([k]) => [k, 0]));
const quote = (s) => (s.gesamt > 0 ? Math.round((s.auftrag / s.gesamt) * 100) : null);

/**
 * Auswertung im Zeitraum (von/bis einschließlich, "YYYY-MM-DD").
 * zielProduktiv: Soll-Anteil in % (100 − nicht verrechenbar aus dem Stundensatz-Rechner).
 */
export function produktivAuswertung({ zeiten = [], mitarbeiter = [], von, bis, zielProduktiv = 85, jetzt = new Date() } = {}) {
  const name = Object.fromEntries(mitarbeiter.map((m) => [m.id, m.name || 'Mitarbeiter']));
  const betrieb = { ...leer(), gesamt: 0 };
  const jeMa = new Map();
  for (const z of zeiten) {
    if (!z || z._geloescht || !z.datum || z.datum < von || z.datum > bis) continue;
    const min = z.laeuft ? laufMinuten(z, jetzt) : Number(z.dauerMinuten) || 0;
    if (!(min > 0)) continue;
    const art = zeitArt(z);
    betrieb[art] += min;
    betrieb.gesamt += min;
    const id = z.mitarbeiterId || '';
    if (!jeMa.has(id)) jeMa.set(id, { id, name: name[id] || 'Ohne Zuordnung', ...leer(), gesamt: 0 });
    const m = jeMa.get(id);
    m[art] += min;
    m.gesamt += min;
  }
  const ziel = Math.max(0, Math.min(100, Number(zielProduktiv) || 0));
  const personen = [...jeMa.values()].map((m) => ({ ...m, quote: quote(m) })).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const q = quote(betrieb);
  return {
    von, bis, ziel,
    betrieb: { ...betrieb, quote: q, abweichung: q === null ? null : q - ziel },
    personen,
    // größter nicht produktiver Block (für den Hinweis)
    groesster: ['fahrt', 'lager', 'buero', 'sonstiges'].map((k) => [k, betrieb[k]]).sort((a, b) => b[1] - a[1]).find(([, v]) => v > 0)?.[0] || '',
  };
}

/** Soll-Anteil produktiv aus den gespeicherten Werten des Stundensatz-Rechners (Standard 15 % nicht verrechenbar). */
export function zielAusBetrieb(betrieb = {}) {
  const u = Number(betrieb?.kalkulationsgrundlage?.unproduktiv);
  return 100 - (Number.isFinite(u) && u >= 0 && u <= 90 ? u : 15);
}

export const stundenAus = (min) => Math.round((min / 60) * 10) / 10;
