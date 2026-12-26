// Tourenplanung: Termine eines Tages (je Mitarbeiter) als Route mit
// geschätzten Fahrzeiten, bessere Reihenfolge, Zeitvorschlag und Link für
// Google Maps. Reine Funktionen; Koordinaten kommen von außen (geo.js).
import { OHNE } from './plantafel.js';
import { zugangFuer, zugangKurz } from './zugangshinweise.js';

export const STANDARD_DAUER = 60; // Minuten, wenn ein Termin kein Ende hat
const RASTER = 5; // Ankunftszeiten auf 5 Minuten runden

export const adresseVon = (x) => (x ? [x.strasse, [x.plz, x.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ').trim() : '');
const kName = (k) => (k ? k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ') : '');

export const minuten = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
export const uhrzeit = (min) => {
  const m = Math.max(0, Math.min(23 * 60 + 59, Math.round(min)));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/**
 * Stopps eines Tages aus den Plantafel-Einträgen (plantafelEintraege).
 * zeile: '' = alle, OHNE = ohne Zuteilung, sonst Mitarbeiter-ID.
 */
export function tourStopps({ eintraege = [], tag, zeile = '', projekte = [], kunden = [] }) {
  const pMap = Object.fromEntries(projekte.map((p) => [p.id, p]));
  const kMap = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const passt = (e) => (zeile === '' ? true : zeile === OHNE ? !e.mitarbeiterIds.length : e.mitarbeiterIds.includes(zeile));
  return eintraege
    .filter((e) => e.von <= tag && e.bis >= tag && passt(e) && e.status !== 'storniert')
    .map((e) => {
      const p = e.kiProjektId ? pMap[e.kiProjektId] : null;
      const k = p ? kMap[p.kundeId] : null;
      const mehrtaegig = e.von !== e.bis;
      let von = mehrtaegig && e.von < tag ? '' : e.zeit || '';
      let dauer = STANDARD_DAUER;
      if (e.quelle === 'ki' && p) {
        const t = (p.termine || []).find((x) => x.id === e.terminId);
        const d = minuten(t?.bis) - minuten(t?.von);
        if (t?.von && t?.bis && d > 0) dauer = d;
      }
      const adresse = (p && (adresseVon(p) || adresseVon(k))) || String(e.ort || '').trim();
      return {
        id: e.id, quelle: e.quelle, titel: e.titel, kunde: e.kunde || kName(k), adresse, von, dauer, mehrtaegig,
        mitarbeiterIds: e.mitarbeiterIds, kiProjektId: e.kiProjektId || '', terminId: e.terminId || '', roh: e.roh || null,
        zugang: p ? zugangKurz(zugangFuer(k, p)) : '',
      };
    })
    .sort((a, b) => (a.von || '99').localeCompare(b.von || '99') || a.titel.localeCompare(b.titel, 'de'));
}

/** Luftlinie in km (Haversine). */
export function luftlinieKm(a, b) {
  const r = (x) => (x * Math.PI) / 180;
  const dLat = r(b.lat - a.lat);
  const dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Geschätzte Fahrt: Straße ≈ 1,3 × Luftlinie; Stadt 30 km/h, Land 50 km/h,
 * längere Strecken 75 km/h; dazu 4 Minuten für Parken und Losfahren.
 */
export function fahrt(a, b) {
  if (!a || !b) return null;
  const km = luftlinieKm(a, b) * 1.3;
  if (km < 0.1) return { km: 0, minuten: 0 };
  const tempo = km < 10 ? 30 : km < 40 ? 50 : 75;
  return { km: Math.round(km * 10) / 10, minuten: Math.round(4 + (km / tempo) * 60) };
}

const kosten = (start, reihe, rueckkehr) => {
  let summe = 0;
  let vor = start;
  for (const s of reihe) { summe += fahrt(vor, s.geo)?.minuten || 0; vor = s.geo; }
  if (rueckkehr && reihe.length) summe += fahrt(vor, start)?.minuten || 0;
  return summe;
};

function* permutationen(liste) {
  if (liste.length <= 1) { yield liste; return; }
  for (let i = 0; i < liste.length; i++) {
    const rest = [...liste.slice(0, i), ...liste.slice(i + 1)];
    for (const p of permutationen(rest)) yield [liste[i], ...p];
  }
}

/**
 * Kürzeste Reihenfolge (nach Fahrzeit). Stopps ohne Koordinaten bleiben in
 * ihrer Reihenfolge am Ende. Bis 8 Stopps exakt, sonst nächster Nachbar + 2-opt.
 */
export function optimiereReihenfolge(start, stopps, { rueckkehr = true } = {}) {
  const mit = stopps.filter((s) => s.geo);
  const ohne = stopps.filter((s) => !s.geo);
  if (!start || mit.length < 2) return [...mit, ...ohne];
  let beste = mit;
  if (mit.length <= 8) {
    let bestK = Infinity;
    for (const p of permutationen(mit)) {
      const k = kosten(start, p, rueckkehr);
      if (k < bestK - 1e-9) { bestK = k; beste = p; }
    }
  } else {
    const rest = [...mit];
    beste = [];
    let vor = start;
    while (rest.length) {
      let i = 0;
      for (let j = 1; j < rest.length; j++) if (fahrt(vor, rest[j].geo).minuten < fahrt(vor, rest[i].geo).minuten) i = j;
      const [s] = rest.splice(i, 1);
      beste.push(s);
      vor = s.geo;
    }
    let besser = true;
    while (besser) {
      besser = false;
      for (let i = 0; i < beste.length - 1; i++) {
        for (let j = i + 1; j < beste.length; j++) {
          const neu = [...beste.slice(0, i), ...beste.slice(i, j + 1).reverse(), ...beste.slice(j + 1)];
          if (kosten(start, neu, rueckkehr) < kosten(start, beste, rueckkehr)) { beste = neu; besser = true; }
        }
      }
    }
  }
  return [...beste, ...ohne];
}

/**
 * Zeitplan entlang der Reihenfolge. neueZeiten=false: vorhandene Uhrzeiten
 * bleiben, es wird nur geprüft, ob die Fahrt dazwischen reicht (knapp).
 * neueZeiten=true: ab "beginn" lückenlos neu takten (Ankunft auf 5 Min.).
 */
export function zeitplan({ start = null, stopps = [], beginn = '07:30', rueckkehr = true, neueZeiten = false }) {
  let uhr = minuten(beginn) ?? 450;
  let vor = start;
  let km = 0;
  let fahrMin = 0;
  let offen = false; // eine Strecke ließ sich nicht schätzen
  const plan = stopps.map((s) => {
    const f = vor && s.geo ? fahrt(vor, s.geo) : null;
    if (!f) offen = true; else { km += f.km; fahrMin += f.minuten; }
    const frueheste = uhr + (f?.minuten || 0);
    const fest = minuten(s.von);
    let ankunft;
    let knapp = false;
    if (!neueZeiten && fest != null) { ankunft = fest; knapp = !!f && fest < frueheste; } else ankunft = Math.ceil(frueheste / RASTER) * RASTER;
    const ende = ankunft + (s.dauer || STANDARD_DAUER);
    uhr = Math.max(uhr, ende);
    vor = s.geo || null;
    return { ...s, fahrt: f, ankunft: uhrzeit(ankunft), ende: uhrzeit(ende), knapp, geaendert: neueZeiten && uhrzeit(ankunft) !== (s.von || '') };
  });
  let zurueck = null;
  if (rueckkehr && plan.length && start) {
    const f = vor ? fahrt(vor, start) : null;
    if (f) { km += f.km; fahrMin += f.minuten; zurueck = { fahrt: f, ankunft: uhrzeit(uhr + f.minuten) }; } else offen = true;
  }
  return { plan, zurueck, km: Math.round(km * 10) / 10, fahrMinuten: fahrMin, unvollstaendig: offen, knapp: plan.filter((p) => p.knapp).length };
}

/**
 * Links für Google Maps (Navigation, ohne API-Schlüssel). Ohne Startadresse
 * startet Google am aktuellen Standort. Google nimmt im Link höchstens 9
 * Zwischenziele; längere Touren werden in Abschnitte geteilt.
 */
export function mapsLinks(startAdresse, adressen, { rueckkehr = false } = {}) {
  const ziele = adressen.map((a) => String(a || '').trim()).filter(Boolean);
  if (!ziele.length) return [];
  if (rueckkehr && startAdresse) ziele.push(startAdresse);
  const punkte = [startAdresse || '', ...ziele];
  const links = [];
  for (let i = 0; i < punkte.length - 1; i += 10) {
    const teil = punkte.slice(i, i + 11);
    const p = new URLSearchParams({ api: '1', travelmode: 'driving' });
    if (teil[0]) p.set('origin', teil[0]);
    p.set('destination', teil[teil.length - 1]);
    if (teil.length > 2) p.set('waypoints', teil.slice(1, -1).join('|'));
    links.push(`https://www.google.com/maps/dir/?${p.toString()}`);
  }
  return links;
}

/**
 * Heutige Stopps in der Mitarbeiter-App: Plantafel-Termine und Termine der
 * zugeteilten Baustellen, nach Uhrzeit; gleiche Adresse hintereinander nur einmal.
 */
export function stoppsHeute({ termine = [], baustellen = [], heute }) {
  const bMap = Object.fromEntries(baustellen.map((b) => [b.id, b]));
  const bAdresse = (b) => (b ? b.ort || adresseVon(b.kunde) : '');
  const liste = [];
  const verknuepft = new Set();
  for (const t of termine) {
    if (t._geloescht || t.status === 'storniert') continue;
    const tag = String(t.start || '').slice(0, 10);
    const ende = t.ende && t.ende > tag ? t.ende : tag;
    if (!(tag <= heute && ende >= heute)) continue;
    const b = bMap[t.kiProjektId];
    const adresse = (b && bAdresse(b)) || String(t.ort || '').trim();
    liste.push({ von: tag === heute ? String(t.start).slice(11, 16) : '', titel: t.titel || 'Termin', adresse });
    verknuepft.add(t.id);
  }
  for (const b of baustellen) {
    for (const t of b.termine || []) {
      if (t.datum !== heute || (t.tafelTerminId && verknuepft.has(t.tafelTerminId))) continue;
      liste.push({ von: t.von || '', titel: t.titel || b.titel, adresse: bAdresse(b) });
    }
  }
  liste.sort((a, b) => (a.von || '99').localeCompare(b.von || '99'));
  return liste.filter((s, i) => s.adresse && (i === 0 || s.adresse !== liste[i - 1].adresse));
}
