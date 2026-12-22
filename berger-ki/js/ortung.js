// Stempeln mit Baustellen-Ortung: Beim Ein- und Ausstempeln wird – nur wenn
// der Betrieb es eingeschaltet hat und der Mitarbeiter im Browser zustimmt –
// einmalig der Standort gespeichert (kein Mitverfolgen dazwischen). Daraus:
// Baustelle vorschlagen und im Büro anzeigen, ob an der Baustelle gestempelt
// wurde. Reine Logik (tests/ortung.test.mjs); holeStandort() nutzt den Browser.

export const ORTUNG_RADIUS = 300; // Meter: bis hier gilt „an der Baustelle“
const GENAU_MAX = 5000;

const rund = (n, s) => Math.round(n * 10 ** s) / 10 ** s;
const zahl = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);

/** Koordinaten gültig? */
export const istGeo = (g) => !!g && Math.abs(zahl(g.lat)) <= 90 && Math.abs(zahl(g.lng)) <= 180;

/** Browser-Position auf das Nötige kürzen: 5 Nachkommastellen (~1 m), Genauigkeit in m. */
export function standortAus(pos, jetzt = new Date()) {
  const c = pos?.coords || pos || {};
  const g = { lat: rund(zahl(c.latitude ?? c.lat), 5), lng: rund(zahl(c.longitude ?? c.lng), 5) };
  if (!istGeo(g)) return ortFehlt('ungueltig', jetzt);
  return { ...g, genau: Math.min(GENAU_MAX, Math.max(1, Math.round(zahl(c.accuracy ?? c.genau) || GENAU_MAX))), am: jetzt.toISOString() };
}

/** Kein Standort: verweigert | nicht-verfuegbar | zeit | ungueltig. */
export function ortFehlt(grund, jetzt = new Date()) {
  return { fehlt: ['verweigert', 'nicht-verfuegbar', 'zeit', 'ungueltig'].includes(grund) ? grund : 'nicht-verfuegbar', am: jetzt.toISOString() };
}

/** Entfernung in Metern (Haversine). */
export function entfernungMeter(a, b) {
  if (!istGeo(a) || !istGeo(b)) return NaN;
  const r = 6371000;
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * r * Math.asin(Math.sqrt(h)));
}

/**
 * Prüfung eines gespeicherten Standorts gegen die Baustelle:
 * { status: da | weg | ungenau | ohne-baustelle | fehlt | aus, meter }
 * Die Genauigkeit wird zugunsten des Mitarbeiters abgezogen.
 */
export function ortPruefung(ort, baustelleGeo, radius = ORTUNG_RADIUS) {
  if (!ort) return { status: 'aus', meter: NaN };
  if (ort.fehlt) return { status: 'fehlt', meter: NaN, grund: ort.fehlt };
  if (!istGeo(baustelleGeo)) return { status: 'ohne-baustelle', meter: NaN };
  const meter = entfernungMeter(ort, baustelleGeo);
  const spiel = Math.min(Number(ort.genau) || 0, 1000);
  if (meter - spiel <= radius) return { status: 'da', meter };
  if (spiel >= 1000) return { status: 'ungenau', meter };
  return { status: 'weg', meter };
}

export const ORT_FEHLT_TEXT = { verweigert: 'Standort nicht freigegeben', 'nicht-verfuegbar': 'Standort nicht verfügbar', zeit: 'Standort nicht rechtzeitig gefunden', ungueltig: 'Standort ungültig' };

export function meterText(m) {
  if (!Number.isFinite(m)) return '';
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${String(rund(m / 1000, m < 10000 ? 1 : 0)).replace('.', ',')} km`;
}

/** Kurztext fürs Büro: „📍 an der Baustelle“, „⚠ 2,3 km entfernt“ … */
export function ortKurz(p) {
  if (p.status === 'da') return '📍 an der Baustelle';
  if (p.status === 'weg') return `⚠ ${meterText(p.meter)} von der Baustelle`;
  if (p.status === 'ungenau') return `📍 ungenau (${meterText(p.meter)})`;
  if (p.status === 'ohne-baustelle') return '📍 Standort gespeichert';
  if (p.status === 'fehlt') return `– ${ORT_FEHLT_TEXT[p.grund] || 'kein Standort'}`;
  return '';
}

/** Nächste Baustelle im Radius (für den Vorschlag beim Einstempeln) oder null. */
export function naechsteBaustelle(ort, baustellen = [], radius = ORTUNG_RADIUS) {
  if (!istGeo(ort)) return null;
  let beste = null;
  for (const b of baustellen) {
    const m = entfernungMeter(ort, b.geo);
    if (Number.isFinite(m) && m - Math.min(Number(ort.genau) || 0, 1000) <= radius && (!beste || m < beste.meter)) beste = { baustelle: b, meter: m };
  }
  return beste;
}

/** Link zur Karte (OpenStreetMap) für das Büro. */
export const kartenLink = (g) => (istGeo(g) ? `https://www.openstreetmap.org/?mlat=${g.lat}&mlon=${g.lng}#map=17/${g.lat}/${g.lng}` : '');

/** Standort einmalig vom Browser holen; liefert immer ein Objekt (ggf. mit fehlt). */
export function holeStandort({ timeout = 12000, geo = globalThis.navigator?.geolocation } = {}) {
  return new Promise((resolve) => {
    if (!geo?.getCurrentPosition) { resolve(ortFehlt('nicht-verfuegbar')); return; }
    let fertig = false;
    const ende = (wert) => { if (!fertig) { fertig = true; resolve(wert); } };
    const t = setTimeout(() => ende(ortFehlt('zeit')), timeout + 1000);
    geo.getCurrentPosition(
      (pos) => { clearTimeout(t); ende(standortAus(pos)); },
      (err) => { clearTimeout(t); ende(ortFehlt(err?.code === 1 ? 'verweigert' : err?.code === 3 ? 'zeit' : 'nicht-verfuegbar')); },
      { enableHighAccuracy: true, timeout, maximumAge: 60000 },
    );
  });
}
