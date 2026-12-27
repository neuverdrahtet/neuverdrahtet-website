// Materialbedarf vor Baubeginn: Ein paar Tage vor dem ersten Termin eines
// Auftrags wird das Material aus dem Angebot mit dem Bestand in Lager und
// Fahrzeugen verglichen. Was fehlt, wird mit einem Tipp zur Bestellung.
// Reine Logik ohne DOM (tests/materialbedarf.test.mjs).
import { materialListe } from './logik.js';
import { passendeArtikel } from './materialanforderung.js';
import { reserviert } from './materialreservierung.js';

export const VORLAUF_TAGE = 5;
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const rund = (n) => Math.round(n * 1000) / 1000;
const tageZwischen = (von, bis) => Math.round((Date.parse(`${bis}T12:00:00Z`) - Date.parse(`${von}T12:00:00Z`)) / 86400000);
const woerter = (t) => String(t || '').toLowerCase().replace(/[(),;]/g, ' ').split(/\s+/).filter((w) => w.length > 1);

/** Erster Termin eines Projekts (eigene Termine und Plantafel), ab heute. */
export function ersterTermin(projekt, tafelTermine = [], heute) {
  const daten = [
    ...(projekt.termine || []).map((t) => t.datum),
    ...tafelTermine.filter((t) => !t._geloescht && t.kiProjektId === projekt.id).map((t) => t.datum),
  ].filter((d) => DATUM.test(String(d || ''))).sort();
  // Hat die Arbeit schon begonnen (Termin in der Vergangenheit), ist es kein Baubeginn mehr.
  if (!daten.length || daten[0] < heute) return '';
  return daten[0];
}

/** Bestand eines Lagerartikels: Hauptlager plus alle Fahrzeuge. */
export function verfuegbar(artikel) {
  const wagen = Object.values(artikel.fahrzeugBestand || {}).reduce((s, n) => s + (Number(n) || 0), 0);
  return rund((Number(artikel.bestand) || 0) + wagen);
}

/** Passender Lagerartikel nur bei klarer Übereinstimmung (mind. 2 gleiche Wörter, bei kurzen Namen alle). */
export function lagerTreffer(inventar, bezeichnung) {
  const n = woerter(bezeichnung).length;
  const best = passendeArtikel(inventar, bezeichnung)[0];
  if (!best) return null;
  return best.treffer >= Math.min(2, n) && best.treffer > 0 ? best : null;
}

/**
 * Vergleich Angebot ↔ Bestand für ein Projekt.
 * Liefert je Materialposition { schluessel, bezeichnung, menge, einheit, artikel, vorhanden, fehlt }.
 * Abgehaktes Material (schon besorgt) zählt nicht. Mehrere Positionen auf
 * denselben Lagerartikel teilen sich dessen Bestand.
 */
export function materialAbgleich(projekt, inventar = []) {
  const abgehakt = projekt.materialAbgehakt || {};
  const rest = new Map();
  const zeilen = [];
  for (const m of materialListe(projekt)) {
    if (abgehakt[m.schluessel] || !(m.menge > 0)) continue;
    const a = lagerTreffer(inventar, m.bezeichnung);
    let vorhanden = 0;
    if (a) {
      // Für andere Aufträge reserviertes Material steht nicht zur Verfügung
      if (!rest.has(a.id)) rest.set(a.id, Math.max(0, rund(verfuegbar(a) - reserviert(a, { ausser: projekt.id }))));
      vorhanden = Math.min(rest.get(a.id), m.menge);
      rest.set(a.id, rund(rest.get(a.id) - vorhanden));
    }
    zeilen.push({ schluessel: m.schluessel, bezeichnung: m.bezeichnung, menge: m.menge, einheit: m.einheit, artikel: a ? { id: a.id, name: a.name, artikelnummer: a.artikelnummer || '' } : null, vorhanden: rund(vorhanden), fehlt: rund(m.menge - vorhanden) });
  }
  return zeilen;
}

/** Positionen für eine Bestellung aus den fehlenden Mengen. */
export function bedarfPositionen(zeilen) {
  return zeilen.filter((z) => z.fehlt > 0).map((z) => ({ bezeichnung: z.artikel?.name || z.bezeichnung, artikelnummer: z.artikel?.artikelnummer || '', menge: z.fehlt, einheit: z.einheit }));
}

/**
 * Aufträge, deren erster Termin in den nächsten `tage` Tagen liegt und für die
 * Material fehlt. Erledigt ist ein Auftrag, wenn das Büro den Bedarf geprüft
 * hat (materialbedarf.geprueftAm) oder schon eine Bestellung dafür besteht.
 */
export function materialVorBaubeginn({ projekte = [], tafelTermine = [], inventar = [], bestellungen = [], heute, tage = VORLAUF_TAGE }) {
  const bestellt = new Set(bestellungen.filter((b) => !b._geloescht && b.status !== 'storniert' && b.projektId).map((b) => b.projektId));
  const liste = [];
  for (const p of projekte) {
    if (p._geloescht || p.status !== 'angenommen' || p.materialbedarf?.geprueftAm || bestellt.has(p.id)) continue;
    const start = ersterTermin(p, tafelTermine, heute);
    if (!start) continue;
    const inTagen = tageZwischen(heute, start);
    if (inTagen > tage) continue;
    const zeilen = materialAbgleich(p, inventar);
    const fehlend = zeilen.filter((z) => z.fehlt > 0);
    if (!fehlend.length) continue;
    liste.push({ projekt: p, start, inTagen, zeilen, fehlend: fehlend.length });
  }
  return liste.sort((a, b) => a.start.localeCompare(b.start));
}

/** Kurztext für die Startseite. */
export function bedarfText(x) {
  const wann = x.inTagen === 0 ? 'heute' : x.inTagen === 1 ? 'morgen' : `in ${x.inTagen} Tagen`;
  return `Baubeginn ${wann} · ${x.fehlend} Position${x.fehlend === 1 ? '' : 'en'} nicht auf Lager`;
}
