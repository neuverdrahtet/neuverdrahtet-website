// Adressen in Koordinaten umwandeln über OpenStreetMap Nominatim (frei, ohne
// Schlüssel). Nutzungsregeln: höchstens 1 Anfrage pro Sekunde, keine
// Massenabfragen – deshalb wird jedes Ergebnis auf dem Gerät gemerkt.
// https://operations.osmfoundation.org/policies/nominatim/
const CACHE = 'kk-geo';
const MAX = 500;
let letzte = 0;

export const geoSchluessel = (adresse) => String(adresse || '').toLowerCase().replace(/\s+/g, ' ').replace(/\s*,\s*/g, ',').trim();

function lade() {
  try { return JSON.parse(localStorage.getItem(CACHE) || '{}'); } catch { return {}; }
}
function merke(k, wert) {
  const c = lade();
  c[k] = { ...wert, am: Date.now() };
  const alle = Object.entries(c);
  if (alle.length > MAX) alle.sort((a, b) => a[1].am - b[1].am).slice(0, alle.length - MAX).forEach(([x]) => delete c[x]);
  try { localStorage.setItem(CACHE, JSON.stringify(c)); } catch { /* voll oder privat */ }
}

export function geoGemerkt(adresse) {
  const v = lade()[geoSchluessel(adresse)];
  return v && Number.isFinite(v.lat) ? { lat: v.lat, lng: v.lng } : (v ? null : undefined);
}

/** Koordinaten zu einer Adresse; null = nicht gefunden (wird auch gemerkt). */
export async function geocode(adresse, { fetcher = fetch } = {}) {
  const k = geoSchluessel(adresse);
  if (!k) return null;
  const gemerkt = geoGemerkt(adresse);
  if (gemerkt !== undefined) return gemerkt;
  const warte = 1100 - (Date.now() - letzte);
  if (warte > 0) await new Promise((r) => setTimeout(r, warte));
  letzte = Date.now();
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=de,at,ch,nl,be,lu,fr,pl,cz,dk&q=${encodeURIComponent(adresse)}`;
  const res = await fetcher(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Die Adresssuche (OpenStreetMap) antwortet gerade nicht.');
  const daten = await res.json();
  const treffer = Array.isArray(daten) && daten[0] ? { lat: Number(daten[0].lat), lng: Number(daten[0].lon) } : null;
  merke(k, treffer || { lat: null, lng: null });
  return treffer;
}

/** Adresse korrigieren lassen: gemerkten (Fehl-)Treffer vergessen. */
export function vergiss(adresse) {
  const c = lade();
  delete c[geoSchluessel(adresse)];
  try { localStorage.setItem(CACHE, JSON.stringify(c)); } catch { /* egal */ }
}
