// Material für Aufträge reservieren: Lagerbestand (Hauptlager) wird einem
// Auftrag zugeordnet; „frei“ = Bestand − Reservierungen. Entnahmen für den
// Auftrag lösen die Reservierung automatisch auf. Gespeichert am Lagerartikel
// (inventar, Feld reservierungen). Reine Logik (tests/runde18.test.mjs).
import { materialListe } from './logik.js';
import { passendeArtikel } from './materialanforderung.js';

export const MAX_RESERVIERUNGEN = 100;
const rund = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const txt = (v, n = 120) => String(v ?? '').trim().slice(0, n);

/** Summe der Reservierungen eines Artikels (optional ohne ein Projekt). */
export function reserviert(artikel, { ausser = '' } = {}) {
  return rund((artikel?.reservierungen || []).filter((r) => r.projektId !== ausser).reduce((s, r) => s + (Number(r.menge) || 0), 0));
}

/** Reservierte Menge eines Projekts an einem Artikel. */
export function reserviertFuer(artikel, projektId) {
  return rund((artikel?.reservierungen || []).filter((r) => r.projektId === projektId).reduce((s, r) => s + (Number(r.menge) || 0), 0));
}

/** Freier Bestand im Hauptlager (kann negativ sein, wenn mehr reserviert als da ist). */
export function freierBestand(artikel) {
  return rund((Number(artikel?.bestand) || 0) - reserviert(artikel));
}

/**
 * Menge für ein Projekt reservieren (ersetzt eine bestehende Reservierung desselben Projekts).
 * menge 0 hebt die Reservierung auf. Mehr als der für dieses Projekt freie Bestand geht nur mit { trotzdem: true }.
 */
export function reservieren(artikel, { projektId, projektName = '', menge, datum, von = '', trotzdem = false }) {
  if (artikel?.art !== 'lager') throw new Error('Nur Lagerartikel lassen sich reservieren.');
  if (!projektId) throw new Error('Bitte einen Auftrag wählen.');
  const m = rund(String(menge ?? '').replace(',', '.'));
  if (!Number.isFinite(m) || m < 0) throw new Error('Bitte eine Menge angeben.');
  const andere = (artikel.reservierungen || []).filter((r) => r.projektId !== projektId);
  if (m === 0) return { ...artikel, reservierungen: andere };
  const frei = rund((Number(artikel.bestand) || 0) - reserviert(artikel, { ausser: projektId }));
  if (m > frei + 1e-9 && !trotzdem) throw new Error(`Nur ${String(Math.max(0, frei)).replace('.', ',')} ${artikel.einheit || ''} frei.`.replace(/\s+\./, '.'));
  if (andere.length >= MAX_RESERVIERUNGEN) throw new Error('Zu viele Reservierungen an diesem Artikel.');
  return { ...artikel, reservierungen: [...andere, { projektId: txt(projektId, 60), projektName: txt(projektName), menge: m, am: txt(datum, 10), von: txt(von, 80) }] };
}

/** Reservierung eines Projekts aufheben. */
export function freigeben(artikel, projektId) {
  return { ...artikel, reservierungen: (artikel.reservierungen || []).filter((r) => r.projektId !== projektId) };
}

/** Nach einer Entnahme für ein Projekt: Reservierung um die entnommene Menge verringern. */
export function nachEntnahme(artikel, { projektId, menge }) {
  if (!projektId || !(artikel.reservierungen || []).some((r) => r.projektId === projektId)) return artikel;
  const m = rund(menge);
  const reservierungen = (artikel.reservierungen || []).map((r) => (r.projektId === projektId ? { ...r, menge: rund(r.menge - m) } : r)).filter((r) => r.menge > 0);
  return { ...artikel, reservierungen };
}

/** Artikel, bei denen mehr reserviert ist als im Lager liegt. */
export function reservierungsKonflikte(inventar = []) {
  return inventar
    .filter((a) => a && !a._geloescht && a.art === 'lager' && (a.reservierungen || []).length && freierBestand(a) < -1e-9)
    .map((a) => ({ artikel: a, bestand: rund(a.bestand), reserviert: reserviert(a), fehlt: rund(-freierBestand(a)), projekte: (a.reservierungen || []).map((r) => r.projektName || r.projektId) }));
}

/** Alle Reservierungen eines Projekts: [{ artikel, menge }]. */
export function projektReservierungen(inventar = [], projektId) {
  return inventar.filter((a) => !a._geloescht && a.art === 'lager').map((a) => ({ artikel: a, menge: reserviertFuer(a, projektId) })).filter((x) => x.menge > 0);
}

/**
 * Vorschlag aus dem Material des Angebots: je Position der passende Lagerartikel
 * (klare Übereinstimmung) und die Menge, die sich reservieren lässt.
 * → [{ schluessel, bezeichnung, bedarf, einheit, artikel, schon, frei, vorschlag }]
 */
export function reservierungsVorschlag(projekt, inventar = []) {
  const woerter = (t) => String(t || '').toLowerCase().replace(/[(),;]/g, ' ').split(/\s+/).filter((w) => w.length > 1);
  const geplant = new Map();
  const zeilen = [];
  for (const m of materialListe(projekt)) {
    if (!(m.menge > 0)) continue;
    const best = passendeArtikel(inventar, m.bezeichnung)[0];
    const n = woerter(m.bezeichnung).length;
    const a = best && best.treffer > 0 && best.treffer >= Math.min(2, n) ? inventar.find((x) => x.id === best.id) : null;
    if (!a) { zeilen.push({ schluessel: m.schluessel, bezeichnung: m.bezeichnung, bedarf: m.menge, einheit: m.einheit, artikel: null, schon: 0, frei: 0, vorschlag: 0 }); continue; }
    const schon = reserviertFuer(a, projekt.id);
    const basis = geplant.has(a.id) ? geplant.get(a.id) : rund((Number(a.bestand) || 0) - reserviert(a, { ausser: projekt.id }));
    const vorschlag = rund(Math.max(0, Math.min(m.menge, basis)));
    geplant.set(a.id, rund(basis - vorschlag));
    zeilen.push({ schluessel: m.schluessel, bezeichnung: m.bezeichnung, bedarf: m.menge, einheit: m.einheit, artikel: a, schon, frei: rund(Math.max(0, basis)), vorschlag });
  }
  return zeilen;
}
