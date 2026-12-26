// Lagerhüter: Material, das seit 6 bzw. 12 Monaten nicht bewegt wurde, mit dem
// gebundenen Kapital (Bestand × Einkaufspreis). Beim Kalkulieren schlägt die
// App passende Lagerhüter vor; sonst Rückgabe an den Händler oder Abschreibung.
import { bestandOrte } from './inventar.js';

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const istDatum = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));

/** Monate zwischen zwei ISO-Daten (abgerundet). */
export function monateZwischen(von, bis) {
  if (!istDatum(von) || !istDatum(bis)) return 0;
  let m = (Number(bis.slice(0, 4)) - Number(von.slice(0, 4))) * 12 + Number(bis.slice(5, 7)) - Number(von.slice(5, 7));
  if (Number(bis.slice(8, 10)) < Number(von.slice(8, 10))) m -= 1;
  return Math.max(0, m);
}

/** Datum der letzten Bewegung (Zugang oder Entnahme; Inventur zählt nicht). */
export function letzteBewegung(artikel) {
  const daten = (artikel.verlauf || []).filter((b) => b.art !== 'inventur' && istDatum(b.datum)).map((b) => b.datum).sort();
  return daten.at(-1) || String(artikel.erstelltAm || '').slice(0, 10) || '';
}

/** Lagerhüter ab monate Monaten Ruhe, nach gebundenem Kapital sortiert. */
export function lagerhueter(inventar = [], { heute, monate = 6 } = {}) {
  const out = [];
  for (const a of inventar) {
    if (a._geloescht || a.ausgemustert || a.art !== 'lager') continue;
    const menge = bestandOrte(a).gesamt;
    if (!(menge > 0)) continue;
    const letzte = letzteBewegung(a);
    if (!letzte) continue;
    const ruhe = monateZwischen(letzte, heute);
    if (ruhe < monate) continue;
    out.push({ artikel: a, letzte, monate: ruhe, menge, wert: cent(menge * (Number(a.ek) || 0)) });
  }
  return out.sort((x, y) => y.wert - x.wert || y.monate - x.monate);
}

export function lagerhueterSumme(liste = []) {
  const alt = liste.filter((x) => x.monate >= 12);
  return {
    anzahl: liste.length,
    wert: cent(liste.reduce((n, x) => n + x.wert, 0)),
    ab12: { anzahl: alt.length, wert: cent(alt.reduce((n, x) => n + x.wert, 0)) },
  };
}

const norm = (s) => String(s || '').toLowerCase().replace(/[\s×x*]+/g, ' ').replace(/[^a-z0-9äöüß,. ]/g, '').trim();

/** Lagerhüter, die zu Materialpositionen passen (Artikelnummer, EAN oder Name). */
export function lagerhueterFuer(positionen = [], liste = []) {
  const out = [];
  for (const h of liste) {
    const a = h.artikel;
    const pos = positionen.find((p) => (p.art || 'material') === 'material' && (
      (a.artikelnummer && p.artikelnummer && String(a.artikelnummer) === String(p.artikelnummer))
      || (a.ean && p.ean && String(a.ean) === String(p.ean))
      || (norm(a.name).length >= 4 && norm(p.bezeichnung).includes(norm(a.name)))));
    if (pos) out.push({ ...h, position: pos });
  }
  return out;
}
