// Preis-Check beim Kalkulieren: ähnliche frühere Aufträge (gleiche
// Auftragsart, ähnliche Positionen) mit kalkulierten und tatsächlichen
// Stunden und dem Deckungsbeitrag – Warnung, wenn der Stundenansatz deutlich
// unter dem früheren Ist liegt. Reine Logik (tests/runde15.test.mjs).

import { sollStunden, istMinuten } from './budget.js';
import { deckungsbeitrag, AMPEL } from './deckungsbeitrag.js';
import { auftragsartVon } from './auftragsart.js';

export const MIN_VERGLEICHE = 2;
export const MIN_AEHNLICH = 0.25;
export const WARN_PROZENT = 15; // so viel mehr Ist als Soll löst eine Warnung aus

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const STOP = new Set(['und', 'oder', 'mit', 'ohne', 'inkl', 'inklusive', 'liefern', 'montieren', 'montage', 'lieferung', 'einbau', 'stk', 'stueck', 'pauschal', 'der', 'die', 'das', 'fuer', 'von', 'bis', 'ein', 'eine', 'einen', 'auf', 'aus']);
const norm = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const woerter = (p) => new Set((p?.ergebnis?.positionen || []).flatMap((x) => norm(x.bezeichnung).split(' ')).filter((w) => w.length >= 4 && !STOP.has(w) && !/^\d+$/.test(w)));
const ABGESCHLOSSEN = ['berechnet', 'bezahlt', 'abgeschlossen'];

/** Ähnlichkeit zweier Aufträge (0..1): Positionen (Jaccard) plus gleiche Auftragsart. */
export function auftragsAehnlichkeit(a, b) {
  const x = woerter(a);
  const y = woerter(b);
  let gemeinsam = 0;
  for (const w of x) if (y.has(w)) gemeinsam++;
  const jaccard = x.size && y.size ? gemeinsam / new Set([...x, ...y]).size : 0;
  const art = auftragsartVon(a) === auftragsartVon(b) ? 0.3 : 0;
  return Math.min(1, Math.round((jaccard * 0.7 + art) * 1000) / 1000);
}

/** Frühere Aufträge mit Soll- und Iststunden, die ähnlichsten zuerst. */
export function aehnlicheAuftraege(projekt, projekte = [], { zeiten = [], betrieb = {}, max = 5 } = {}) {
  return projekte
    .filter((p) => p && p.id !== projekt?.id && !p._geloescht && (ABGESCHLOSSEN.includes(p.status) || p.rechnung))
    .map((p) => {
      const soll = sollStunden(p);
      const ist = istMinuten(p, zeiten) / 60;
      if (!(soll > 0) || !(ist > 0)) return null;
      const aehnlich = auftragsAehnlichkeit(projekt, p);
      if (aehnlich < MIN_AEHNLICH) return null;
      const db = deckungsbeitrag(p, betrieb);
      return { projekt: p, aehnlich, sollStd: Math.round(soll * 10) / 10, istStd: Math.round(ist * 10) / 10, faktor: Math.round((ist / soll) * 100) / 100, dbQuote: db.quote, ampel: db.ampel, erloes: db.erloes };
    })
    .filter(Boolean)
    .sort((a, b) => b.aehnlich - a.aehnlich || String(b.projekt.rechnung?.datum || '').localeCompare(String(a.projekt.rechnung?.datum || '')))
    .slice(0, max);
}

/**
 * Preis-Check eines Angebots.
 * Ergebnis: { vergleiche, sollStd, faktor, erwartetStd, fehlenStd, dbQuote, warnungen, genug }
 */
export function preisCheck(projekt, projekte = [], { zeiten = [], betrieb = {}, max = 5 } = {}) {
  const vergleiche = aehnlicheAuftraege(projekt, projekte, { zeiten, betrieb, max });
  const sollStd = Math.round(sollStunden(projekt) * 10) / 10;
  const genug = vergleiche.length >= MIN_VERGLEICHE;
  const gewicht = vergleiche.reduce((s, v) => s + v.aehnlich, 0) || 1;
  const faktor = genug ? Math.round((vergleiche.reduce((s, v) => s + v.faktor * v.aehnlich, 0) / gewicht) * 100) / 100 : null;
  const quoten = vergleiche.filter((v) => Number.isFinite(v.dbQuote));
  const dbQuote = genug && quoten.length ? Math.round(quoten.reduce((s, v) => s + v.dbQuote, 0) / quoten.length * 10) / 10 : null;
  const erwartetStd = faktor && sollStd ? Math.round(sollStd * faktor * 10) / 10 : null;
  const warnungen = [];
  if (genug && faktor && sollStd && (faktor - 1) * 100 >= WARN_PROZENT) {
    warnungen.push(`Ähnliche Aufträge brauchten im Schnitt ${Math.round((faktor - 1) * 100)} % mehr Stunden als kalkuliert. Für dieses Angebot wären das etwa ${String(erwartetStd).replace('.', ',')} statt ${String(sollStd).replace('.', ',')} Std.`);
  }
  if (genug && !sollStd) warnungen.push('Im Angebot sind keine Arbeitsstunden kalkuliert – frühere ähnliche Aufträge hatten welche.');
  if (dbQuote !== null && dbQuote < AMPEL.gelb) warnungen.push(`Der Deckungsbeitrag ähnlicher Aufträge lag nur bei ${String(dbQuote).replace('.', ',')} % – Preis prüfen.`);
  return { vergleiche, sollStd, faktor, erwartetStd, fehlenStd: erwartetStd && erwartetStd > sollStd ? Math.round((erwartetStd - sollStd) * 10) / 10 : 0, dbQuote, warnungen, genug };
}

/** Kurztext für die Karte im Angebot. */
export function preisCheckText(c) {
  if (!c.genug) return c.vergleiche.length ? 'Erst ein ähnlicher abgerechneter Auftrag – für einen Vergleich braucht es mindestens zwei.' : 'Noch keine ähnlichen abgerechneten Aufträge mit erfassten Stunden.';
  if (c.warnungen.length) return c.warnungen[0];
  return `Passt: ähnliche Aufträge lagen im Schnitt bei Faktor ${String(c.faktor).replace('.', ',')} (Ist zu Soll).`;
}

export const preisCheckErloesSchnitt = (c) => (c.vergleiche.length ? cent(c.vergleiche.reduce((s, v) => s + (v.erloes || 0), 0) / c.vergleiche.length) : 0);
