// Pläne mit Pins: Grundriss oder Plan je Projekt, nummerierte Markierungen
// (Mangel, Notiz, Elektro-Punkt, Foto). Mangel-Pins sind mit der Mängelliste
// des Projekts verknüpft. Reine Logik (tests/plaene.test.mjs).

export const PIN_ARTEN = {
  mangel: { name: 'Mangel', farbe: '#c0392b' },
  notiz: { name: 'Notiz', farbe: '#2563eb' },
  elektro: { name: 'Elektro-Punkt', farbe: '#d97706' },
  foto: { name: 'Foto', farbe: '#059669' },
};
/** Elektro-Symbole (Installationsplan); lb = Beitrag zur Zählung im Leitungsbedarf. */
export const SYMBOLE = {
  steckdose: { name: 'Steckdose', kurz: 'SD', lb: { steckdosen: 1 } },
  steckdose2: { name: 'Steckdose 2-fach', kurz: 'SD2', lb: { steckdosen: 2 } },
  steckdose3: { name: 'Steckdose 3-fach', kurz: 'SD3', lb: { steckdosen: 3 } },
  schalter: { name: 'Schalter/Taster', kurz: 'S', lb: { schalter: 1 } },
  wechsel: { name: 'Wechsel-/Kreuzschalter', kurz: 'W', lb: { schalter: 1, wechsel: 1 } },
  licht: { name: 'Deckenauslass', kurz: 'L', lb: { licht: 1 } },
  wandlicht: { name: 'Wandauslass', kurz: 'WL', lb: { licht: 1 } },
  rollladen: { name: 'Rollladen', kurz: 'R', lb: { rollladen: 1 } },
  daten: { name: 'Datendose', kurz: 'TD', lb: { daten: 1 } },
  herd: { name: 'Herdanschluss', kurz: 'H', lb: { herd: 1 } },
  geraet: { name: 'Gerätesteckdose', kurz: 'G', lb: { geraete: 1 } },
  rauchmelder: { name: 'Rauchwarnmelder', kurz: 'RM', lb: {} },
  verteiler: { name: 'Verteiler', kurz: 'UV', lb: {} },
  wallbox: { name: 'Wallbox', kurz: 'WB', lb: {} },
};
const LB_FELDER = ['steckdosen', 'licht', 'schalter', 'wechsel', 'rollladen', 'herd', 'geraete', 'daten'];
export const MAX_PINS = 400;
export const MAX_PLAENE = 30;

const zahl01 = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error('Ungültige Position.');
  return Math.round(Math.min(1, Math.max(0, n)) * 10000) / 10000;
};

/** Neuer Plan (Bild liegt in der Projektakte). */
export function neuerPlan({ id, titel = '', akteId = '', url = '', pfad = '', breite = 0, hoehe = 0, quelle = '', jetzt = new Date().toISOString() }) {
  if (!url) throw new Error('Plan-Datei fehlt.');
  if (!(breite > 0 && hoehe > 0)) throw new Error('Bildgröße unbekannt.');
  return {
    id: String(id), titel: String(titel || 'Plan').trim().slice(0, 80) || 'Plan', akteId: String(akteId || ''), url, pfad: String(pfad || ''),
    breite: Math.round(breite), hoehe: Math.round(hoehe), quelle: String(quelle || '').slice(0, 120), pins: [], erstelltAm: jetzt,
  };
}

/** Pin setzen; Nummer läuft je Plan fort (auch nach Löschen keine Doppelten). */
export function pinSetzen(plan, { id, x, y, art = 'notiz', text = '', mangelId = '', fotoId = '', von = '', symbol = '', raum = '', jetzt = new Date().toISOString() }) {
  if (!PIN_ARTEN[art]) throw new Error('Unbekannte Pin-Art.');
  const pins = plan.pins || [];
  if (pins.length >= MAX_PINS) throw new Error(`Höchstens ${MAX_PINS} Pins je Plan.`);
  const t = String(text || '').trim().slice(0, 300);
  const sym = art === 'elektro' && SYMBOLE[symbol] ? symbol : '';
  if (art !== 'foto' && !t && !mangelId && !sym) throw new Error('Bitte eine kurze Beschreibung eingeben.');
  const nr = Math.max(plan.letzteNr || 0, ...pins.map((p) => p.nr || 0)) + 1;
  const pin = { id: String(id), nr, x: zahl01(x), y: zahl01(y), art, text: t, mangelId: String(mangelId || ''), fotoId: String(fotoId || ''), von: String(von || ''), am: jetzt };
  if (sym) Object.assign(pin, { symbol: sym, raum: String(raum || '').trim().slice(0, 60) });
  return { ...plan, letzteNr: nr, pins: [...pins, pin] };
}

export function pinAendern(plan, pinId, aenderung = {}) {
  const erlaubt = {};
  if ('text' in aenderung) erlaubt.text = String(aenderung.text || '').trim().slice(0, 300);
  if ('x' in aenderung) erlaubt.x = zahl01(aenderung.x);
  if ('y' in aenderung) erlaubt.y = zahl01(aenderung.y);
  if ('fotoId' in aenderung) erlaubt.fotoId = String(aenderung.fotoId || '');
  if ('mangelId' in aenderung) erlaubt.mangelId = String(aenderung.mangelId || '');
  if ('symbol' in aenderung) erlaubt.symbol = SYMBOLE[aenderung.symbol] ? aenderung.symbol : '';
  if ('raum' in aenderung) erlaubt.raum = String(aenderung.raum || '').trim().slice(0, 60);
  if ('art' in aenderung) { if (!PIN_ARTEN[aenderung.art]) throw new Error('Unbekannte Pin-Art.'); erlaubt.art = aenderung.art; }
  if (!(plan.pins || []).some((p) => p.id === pinId)) throw new Error('Pin nicht gefunden.');
  return { ...plan, pins: plan.pins.map((p) => (p.id === pinId ? { ...p, ...erlaubt } : p)) };
}

export function pinEntfernen(plan, pinId) {
  const nr = Math.max(plan.letzteNr || 0, ...(plan.pins || []).map((p) => p.nr || 0));
  return { ...plan, letzteNr: nr, pins: (plan.pins || []).filter((p) => p.id !== pinId) };
}

/** Pin mit Mangel-Daten (Text, Status) aus der Mängelliste anreichern. */
export function pinAnsicht(pin, maengel = []) {
  const m = pin.mangelId ? maengel.find((x) => x.id === pin.mangelId) : null;
  return {
    ...pin,
    mangel: m || null,
    titel: (m ? m.text : [SYMBOLE[pin.symbol]?.name, pin.text].filter(Boolean).join(': ')) || PIN_ARTEN[pin.art]?.name || 'Pin',
    kurz: SYMBOLE[pin.symbol]?.kurz || '',
    status: pin.art === 'mangel' ? (m ? (m.status === 'erledigt' ? 'erledigt' : 'offen') : 'fehlt') : '',
  };
}

/** Pins nach Filter: art ('' = alle), nurOffen. */
export function pinsGefiltert(plan, { art = '', nurOffen = false, maengel = [] } = {}) {
  return (plan.pins || []).map((p) => pinAnsicht(p, maengel))
    .filter((p) => (!art || p.art === art) && (!nurOffen || p.art !== 'mangel' || p.status === 'offen'))
    .sort((a, b) => a.nr - b.nr);
}

/** Zähler für die Übersicht. */
export function planStand(plan, maengel = []) {
  const pins = (plan.pins || []).map((p) => pinAnsicht(p, maengel));
  const proArt = Object.fromEntries(Object.keys(PIN_ARTEN).map((k) => [k, pins.filter((p) => p.art === k).length]));
  return {
    gesamt: pins.length,
    proArt,
    offen: pins.filter((p) => p.status === 'offen').length,
    erledigt: pins.filter((p) => p.status === 'erledigt').length,
  };
}

/** Mängel des Projekts, die schon auf einem Plan stehen: Map mangelId → { plan, pin }. */
export function maengelAufPlaenen(plaene = []) {
  const m = new Map();
  for (const pl of plaene) for (const p of pl.pins || []) if (p.mangelId) m.set(p.mangelId, { plan: pl, pin: p });
  return m;
}

/** Zeilen für die PDF-Legende. */
export function planLegende(plan, maengel = []) {
  return pinsGefiltert(plan, { maengel }).map((p) => ({
    nr: p.nr,
    art: SYMBOLE[p.symbol] ? 'Elektro' : PIN_ARTEN[p.art].name,
    kurz: p.kurz,
    farbe: PIN_ARTEN[p.art].farbe,
    text: [p.titel, p.raum ? `Raum: ${p.raum}` : '', p.mangel?.ort ? `Ort: ${p.mangel.ort}` : '', p.mangel?.zustaendig ? `zuständig: ${p.mangel.zustaendig}` : ''].filter(Boolean).join('\n'),
    status: p.status === 'erledigt' ? `erledigt${p.mangel?.erledigtAm ? ` ${p.mangel.erledigtAm}` : ''}` : p.status === 'offen' ? (p.mangel?.frist ? `offen bis ${p.mangel.frist}` : 'offen') : '',
    fotoId: p.fotoId || p.mangel?.fotoId || '',
  }));
}

/** Bildgröße für die Darstellung (längste Seite höchstens max). */
export function zielGroesse(breite, hoehe, max = 2400) {
  const f = Math.min(1, max / Math.max(breite, hoehe));
  return { breite: Math.round(breite * f), hoehe: Math.round(hoehe * f) };
}

/** Elektro-Symbole aller Pläne je Raum zählen: [{ raum, symbole: {key: n}, lb: {feld: n} }]. */
export function elektroZaehlung(plaene = []) {
  const m = new Map();
  for (const pl of plaene) for (const p of pl.pins || []) {
    if (p.art !== 'elektro' || !SYMBOLE[p.symbol]) continue;
    const raum = String(p.raum || '').trim() || 'Ohne Raum';
    const k = raum.toLowerCase();
    if (!m.has(k)) m.set(k, { raum, symbole: {}, lb: {} });
    const z = m.get(k);
    z.symbole[p.symbol] = (z.symbole[p.symbol] || 0) + 1;
    for (const [f, n] of Object.entries(SYMBOLE[p.symbol].lb)) z.lb[f] = (z.lb[f] || 0) + n;
  }
  return [...m.values()].sort((a, b) => a.raum.localeCompare(b.raum, 'de'));
}

/**
 * Zählung in den Leitungsbedarf übernehmen: Räume gleichen Namens bekommen die
 * gezählten Werte (alle Zählfelder), fehlende Räume werden angelegt.
 */
export function lbAusPlaenen(eingabe = {}, plaene = [], { neueId = () => Math.random().toString(36).slice(2, 10) } = {}) {
  const neu = structuredClone(eingabe);
  neu.raeume ||= [];
  const z = elektroZaehlung(plaene).filter((x) => x.raum !== 'Ohne Raum');
  let angelegt = 0;
  let aktualisiert = 0;
  for (const x of z) {
    let r = neu.raeume.find((y) => String(y.name || '').trim().toLowerCase() === x.raum.toLowerCase());
    if (!r) { r = { id: neueId(), name: x.raum, geschoss: 0, verteilerId: '', entfernung: '', laenge: '', breite: '' }; neu.raeume.push(r); angelegt += 1; } else aktualisiert += 1;
    for (const f of LB_FELDER) r[f] = x.lb[f] || 0;
  }
  const ohneRaum = elektroZaehlung(plaene).find((x) => x.raum === 'Ohne Raum');
  return { eingabe: neu, angelegt, aktualisiert, ohneRaum: ohneRaum ? Object.values(ohneRaum.symbole).reduce((a, b) => a + b, 0) : 0 };
}
