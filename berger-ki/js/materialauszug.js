// Berger KI Software - Materialauszug über mehrere Projekte: Material aller
// beauftragten, noch nicht berechneten Aufträge (optional nur mit Termin im
// Zeitraum) zusammenzählen, Lagerbestand abziehen und je Großhändler bestellen.
// Bereits abgehaktes oder schon bestelltes Material fehlt.
// Reine Logik (tests/materialauszug.test.mjs).
import { VARIANTEN, artVon } from './logik.js';
import { bestellStatus } from './bestellungen.js';

const rund = (n) => Math.round(n * 1000) / 1000;
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').replace(/,/g, '.').trim();
const OFFEN_BESTELLT = ['entwurf', 'bestellt', 'teil'];

/** Projekte für den Auszug: beauftragt, ohne Rechnung; mit `bis` nur Termine bis dahin (ohne Termin optional). */
export function auszugProjekte(projekte = [], { heute = '', bis = '', ohneTermin = true } = {}) {
  return projekte.filter((p) => {
    if (!p || p._geloescht || p.rechnung || p.sammelrechnung || p.sammel) return false;
    if (!(p.status === 'angenommen' || p.angebot?.unterschrift)) return false;
    if (!bis) return true;
    const termine = (p.termine || []).map((t) => t.datum).filter((d) => d && d >= heute).sort();
    return termine.length ? termine[0] <= bis : ohneTermin;
  });
}

/** Positions-IDs je Projekt, die schon in einer offenen Bestellung stehen. */
function schonBestellt(bestellungen = []) {
  const ids = new Set();
  for (const b of bestellungen) {
    if (b._geloescht || !OFFEN_BESTELLT.includes(bestellStatus(b))) continue;
    for (const pos of b.positionen || []) {
      if (b.projektId && pos.posId) ids.add(`${b.projektId}|${pos.posId}`);
      for (const q of pos.quellen || []) ids.add(`${q.projektId}|${q.posId}`);
    }
  }
  return ids;
}

/** Lagerbestand zu einer Zeile (Artikelnummer, sonst gleiche Bezeichnung und Einheit). */
function lagerTreffer(inventar, z) {
  return inventar.find((a) => a.art === 'lager' && !a._geloescht && !a.ausgemustert
    && ((z.artikelnummer && a.artikelnummer && a.artikelnummer === z.artikelnummer) || (norm(a.name) === norm(z.bezeichnung) && norm(a.einheit) === norm(z.einheit))));
}

/** Zusammengefasstes Material mit Projekten, Lagerbestand und Fehlmenge. */
export function materialAuszug(projekte = [], { inventar = [], bestellungen = [] } = {}) {
  const bestellt = schonBestellt(bestellungen);
  const zeilen = new Map();
  for (const p of projekte) {
    const abgehakt = p.materialAbgehakt || {};
    for (const [i, pos] of (p.ergebnis?.positionen || []).entries()) {
      if (artVon(pos) !== 'material' || VARIANTEN[pos.variante] || pos.metallzuschlagFuer) continue;
      const menge = Number(pos.menge) || 0;
      const id = pos.id || `i${i}`;
      if (!(menge > 0) || abgehakt[id] || bestellt.has(`${p.id}|${id}`)) continue;
      const key = pos.artikelnummer ? `${pos.lieferantId || pos.lieferant || ''}|${pos.artikelnummer}` : `|${norm(pos.bezeichnung)}|${norm(pos.einheit)}`;
      if (!zeilen.has(key)) {
        zeilen.set(key, { schluessel: key, bezeichnung: pos.bezeichnung || '', einheit: pos.einheit || 'Stk.', artikelnummer: pos.artikelnummer || '', lieferantId: pos.lieferantId || '', lieferant: pos.lieferant || '', ek: Number(pos.ek) > 0 ? Number(pos.ek) : null, menge: 0, projekte: [] });
      }
      const z = zeilen.get(key);
      z.menge = rund(z.menge + menge);
      z.projekte.push({ projektId: p.id, posId: id, titel: p.titel || p.ergebnis?.betreff || 'Projekt', menge });
    }
  }
  return [...zeilen.values()].map((z) => {
    const a = lagerTreffer(inventar, z);
    const lager = a ? rund(Math.max(0, Number(a.bestand) || 0)) : 0;
    return { ...z, lagerId: a?.id || '', lager, fehlt: rund(Math.max(0, z.menge - lager)) };
  }).sort((a, b) => (a.lieferant || 'zzz').localeCompare(b.lieferant || 'zzz', 'de') || a.bezeichnung.localeCompare(b.bezeichnung, 'de'));
}

/** Bestellungen je Großhändler aus den Fehlmengen (Zeilen ohne Fehlmenge fallen weg). */
export function auszugBestellgruppen(zeilen = [], { auswahl = null } = {}) {
  const gruppen = new Map();
  for (const z of zeilen) {
    if (!(z.fehlt > 0) || (auswahl && !auswahl.has(z.schluessel))) continue;
    const key = z.lieferantId || z.lieferant || '';
    if (!gruppen.has(key)) gruppen.set(key, { lieferantId: z.lieferantId, lieferant: z.lieferant || 'Großhandel', positionen: [] });
    gruppen.get(key).positionen.push({
      artikelnummer: z.artikelnummer, bezeichnung: z.bezeichnung, einheit: z.einheit, menge: z.fehlt, ek: z.ek, lagerId: z.lagerId,
      quellen: z.projekte.map((q) => ({ projektId: q.projektId, posId: q.posId })),
    });
  }
  return [...gruppen.values()].sort((a, b) => (a.lieferantId ? 0 : 1) - (b.lieferantId ? 0 : 1) || a.lieferant.localeCompare(b.lieferant, 'de'));
}
