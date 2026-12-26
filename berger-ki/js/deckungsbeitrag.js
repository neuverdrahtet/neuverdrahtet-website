// Deckungsbeitrag je Auftrag, Kunde und Auftragsart: Erlös minus Material,
// Lohnkosten und Fremdleistungen (aus der Nachkalkulation). Ampel je Auftrag,
// Auswertung je Kunde und Auftragsart, Top/Flop des Jahres.
// Reine Logik (tests/deckungsbeitrag.test.mjs).
import { nachkalkulation, projektErgebnisse } from './logik.js';
import { auftragsartVon, auftragsartTitel } from './auftragsart.js';

// Grenzen der Ampel in % vom Erlös (DB-Quote)
export const AMPEL = { rot: 10, gelb: 25 };
const cent = (n) => Math.round(n * 100) / 100;
const quote = (db, erloes) => (erloes > 0 ? Math.round((db / erloes) * 1000) / 10 : null);

export function ampel(dbQuote) {
  if (dbQuote === null || dbQuote === undefined) return '';
  return dbQuote < AMPEL.rot ? 'rot' : dbQuote < AMPEL.gelb ? 'gelb' : 'gruen';
}
export const AMPEL_TEXT = { rot: 'kritisch', gelb: 'knapp', gruen: 'gut' };

/** Deckungsbeitrag eines Auftrags (Ist, sonst kalkuliert). */
export function deckungsbeitrag(projekt, betrieb = {}) {
  const n = nachkalkulation(projekt, betrieb);
  const x = n.ist;
  const db = cent(x.erloes - x.material - x.lohn - x.sonstiges);
  const q = quote(db, x.erloes);
  return { erloes: x.erloes, material: x.material, lohn: x.lohn, fremd: x.sonstiges, db, quote: q, ampel: ampel(q), berechnet: !!n.berechnet, geschaetzt: n.geschaetzt };
}

function summiere(eintraege) {
  const s = (k) => cent(eintraege.reduce((n, x) => n + (x[k] || 0), 0));
  const erloes = s('erloes');
  const db = s('db');
  const q = quote(db, erloes);
  return { anzahl: eintraege.length, erloes, material: s('material'), lohn: s('lohn'), fremd: s('fremd'), db, quote: q, ampel: ampel(q) };
}

/**
 * Auswertung eines Jahres über alle berechneten Aufträge.
 * kundeName(id) liefert den Anzeigenamen eines Kunden.
 */
export function deckungsbeitragAuswertung(projekte, betrieb = {}, { jahr = new Date().getFullYear(), kundeName = (id) => id || '', top = 10 } = {}) {
  const pe = projektErgebnisse(projekte, betrieb, { jahr });
  const auftraege = pe.liste.map((x) => {
    const db = cent(x.erloes - x.material - x.lohn - x.sonstiges);
    const q = quote(db, x.erloes);
    return { projekt: x.projekt, erloes: x.erloes, material: x.material, lohn: x.lohn, fremd: x.sonstiges, db, quote: q, ampel: ampel(q), geschaetzt: x.geschaetzt };
  });
  const gruppe = (schluessel, titel) => {
    const m = new Map();
    for (const a of auftraege) {
      const k = schluessel(a.projekt);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(a);
    }
    return [...m.entries()].map(([id, liste]) => ({ id, titel: titel(id), ...summiere(liste) })).sort((a, b) => b.db - a.db);
  };
  const nachDb = [...auftraege].sort((a, b) => b.db - a.db);
  const besten = nachDb.slice(0, top);
  return {
    jahr,
    gesamt: summiere(auftraege),
    auftraege,
    kunden: gruppe((p) => p.kundeId || '', (id) => (id ? kundeName(id) : 'ohne Kunde')),
    arten: gruppe((p) => auftragsartVon(p), auftragsartTitel),
    top: besten,
    // schwächste zuerst, ohne die schon unter „Top“ gezeigten
    flop: [...nachDb].reverse().filter((a) => !besten.includes(a)).slice(0, top),
  };
}

/** CSV (Semikolon, deutsches Komma) der Aufträge. */
export function deckungsbeitragCsv(auswertung, { titel = (p) => p.titel || p.id, kundeName = (id) => id || '' } = {}) {
  const z = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
  const esc = (t) => `"${String(t ?? '').replace(/"/g, '""')}"`;
  const kopf = ['Auftrag', 'Kunde', 'Auftragsart', 'Erlös netto', 'Material', 'Lohnkosten', 'Fremdleistungen', 'Deckungsbeitrag', 'DB-Quote %', 'Ampel'];
  const zeilen = auswertung.auftraege.map((a) => [esc(titel(a.projekt)), esc(kundeName(a.projekt.kundeId)), esc(auftragsartTitel(auftragsartVon(a.projekt))), z(a.erloes), z(a.material), z(a.lohn), z(a.fremd), z(a.db), z(a.quote), AMPEL_TEXT[a.ampel] || ''].join(';'));
  return [kopf.join(';'), ...zeilen].join('\r\n');
}
