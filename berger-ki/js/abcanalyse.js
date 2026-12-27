// Kunden-ABC-Analyse: Kunden nach Netto-Umsatz der letzten 12 bzw. 36 Monate
// in A (die Kunden mit den ersten 80 % des Umsatzes), B (bis 95 %) und C
// (Rest). Dazu Deckungsbeitrag, Anzahl Aufträge, Trend gegen den
// Vorzeitraum und letzte Rechnung. Reine Logik (tests/runde17.test.mjs).

import { alleRechnungsbelege } from './logik.js';
import { deckungsbeitrag } from './deckungsbeitrag.js';

export const ABC_GRENZEN = { A: 80, B: 95 };
export const ABC_TEXT = { A: 'A-Kunde', B: 'B-Kunde', C: 'C-Kunde' };
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const minus = (iso, monate) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - monate); return d.toISOString().slice(0, 10); };

/**
 * ABC-Analyse. sortierung: 'umsatz' (Standard) oder 'db' (Deckungsbeitrag).
 * Liefert { von, bis, gesamt, gesamtDb, kunden: [{ kundeId, name, umsatz, anteil, kumuliert, klasse, db, dbQuote, auftraege, vorher, trend, letzte }], anzahl: {A,B,C} }.
 */
export function abcAnalyse(projekte = [], { kunden = [], heute, monate = 12, betrieb = {}, sortierung = 'umsatz' } = {}) {
  const von = minus(heute, monate);
  const vorVon = minus(heute, monate * 2);
  const je = new Map();
  const eintrag = (id) => {
    if (!je.has(id)) je.set(id, { kundeId: id, umsatz: 0, vorher: 0, db: 0, dbErloes: 0, projekte: new Set(), letzte: '' });
    return je.get(id);
  };
  const aktiv = (projekte || []).filter((p) => !p._geloescht && p.kundeId);
  for (const b of alleRechnungsbelege(aktiv)) {
    const d = String(b.datum || '');
    if (!d || d > heute) continue;
    const e = eintrag(b.projekt.kundeId);
    if (d >= von) {
      e.umsatz = cent(e.umsatz + b.netto);
      e.projekte.add(b.projekt.id);
      if (d > e.letzte) e.letzte = d;
    } else if (d >= vorVon) e.vorher = cent(e.vorher + b.netto);
  }
  // Deckungsbeitrag der Aufträge mit Rechnung im Zeitraum
  for (const p of aktiv) {
    const e = je.get(p.kundeId);
    if (!e || !e.projekte.has(p.id)) continue;
    try {
      const x = deckungsbeitrag(p, betrieb);
      e.db = cent(e.db + x.db);
      e.dbErloes = cent(e.dbErloes + x.erloes);
    } catch { /* ohne Nachkalkulation */ }
  }
  const name = new Map((kunden || []).map((k) => [k.id, k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ') || '(ohne Namen)']));
  const liste = [...je.values()].filter((e) => e.umsatz > 0).map((e) => ({
    kundeId: e.kundeId, name: name.get(e.kundeId) || '(gelöschter Kunde)', umsatz: e.umsatz, db: e.db,
    dbQuote: e.dbErloes > 0 ? Math.round((e.db / e.dbErloes) * 1000) / 10 : null,
    auftraege: e.projekte.size, vorher: e.vorher, letzte: e.letzte,
    trend: e.vorher > 0 ? Math.round(((e.umsatz - e.vorher) / e.vorher) * 1000) / 10 : null,
  }));
  const wert = (x) => (sortierung === 'db' ? Math.max(0, x.db) : x.umsatz);
  liste.sort((a, b) => wert(b) - wert(a) || b.umsatz - a.umsatz);
  const gesamt = cent(liste.reduce((n, x) => n + x.umsatz, 0));
  const basis = liste.reduce((n, x) => n + wert(x), 0);
  let kum = 0;
  const anzahl = { A: 0, B: 0, C: 0 };
  for (const x of liste) {
    const vorher = basis > 0 ? (kum / basis) * 100 : 100;
    kum += wert(x);
    x.anteil = basis > 0 ? Math.round((wert(x) / basis) * 1000) / 10 : 0;
    x.kumuliert = basis > 0 ? Math.round((kum / basis) * 1000) / 10 : 100;
    // Klasse nach dem Anteil vor diesem Kunden: der Kunde, der die 80 % überschreitet, ist noch A
    x.klasse = wert(x) <= 0 ? 'C' : vorher < ABC_GRENZEN.A ? 'A' : vorher < ABC_GRENZEN.B ? 'B' : 'C';
    anzahl[x.klasse]++;
  }
  return { von, bis: heute, monate, sortierung, gesamt, gesamtDb: cent(liste.reduce((n, x) => n + x.db, 0)), kunden: liste, anzahl };
}

/** Klasse eines Kunden aus einer Analyse ('' = kein Umsatz im Zeitraum). */
export const abcKlasse = (analyse, kundeId) => analyse?.kunden?.find((x) => x.kundeId === kundeId)?.klasse || '';

/** CSV (Semikolon, deutsches Komma). */
export function abcCsv(analyse) {
  const z = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
  const kopf = ['Klasse', 'Kunde', 'Umsatz netto', 'Anteil %', 'kumuliert %', 'Deckungsbeitrag', 'DB-Quote %', 'Aufträge', 'Vorzeitraum', 'Trend %', 'letzte Rechnung'];
  const zeilen = analyse.kunden.map((x) => [x.klasse, x.name, z(x.umsatz), z(x.anteil), z(x.kumuliert), z(x.db), z(x.dbQuote), x.auftraege, z(x.vorher), z(x.trend), x.letzte]);
  return [kopf, ...zeilen].map((r) => r.map((c) => (/[;"\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(';')).join('\r\n');
}
