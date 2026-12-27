// Prüfung ortsveränderlicher elektrischer Geräte: Wiederholungsprüfung
// (DIN EN 50699 / VDE 0702) und Prüfung nach Instandsetzung
// (DIN EN 50678 / VDE 0701). Reine Logik ohne DOM.
//
// Grenzwerte wie in der Praxis üblich; maßgeblich bleibt das Urteil der
// prüfenden Elektrofachkraft (Urteil je Gerät von Hand setzbar).

import { zahl } from './pruefung.js';

export const G_ARTEN = {
  wiederholung: 'Wiederholungsprüfung (DIN EN 50699 / VDE 0702)',
  instandsetzung: 'Prüfung nach Instandsetzung (DIN EN 50678 / VDE 0701)',
};
export const SCHUTZKLASSEN = ['I', 'II', 'III'];
export const URTEILE = { '': 'automatisch', ok: 'bestanden', mangel: 'nicht bestanden', fehlt: 'nicht vorgefunden / ausgemustert' };
/** Übliche Prüffristen in Monaten (Richtwerte nach DGUV Vorschrift 3, Durchführungsanweisung). */
export const INTERVALLE = [
  [3, '3 Monate (Baustelle)'],
  [6, '6 Monate (Werkstatt, Fertigung)'],
  [12, '12 Monate (Lager, Küche, Werkstatt)'],
  [24, '24 Monate (Büro, geringe Beanspruchung)'],
];

export const G_GRENZ = {
  rpeBasis: 0.3, // Ω bis 5 m Leitung
  rpeJe: 0.1, // Ω je weitere angefangene 7,5 m
  rpeMax: 1.0,
  riso: { I: 1.0, II: 2.0, III: 0.25 }, // MΩ
  risoHeiz: 0.3, // MΩ: Schutzklasse I mit Heizelementen
  ipe: 3.5, // mA Schutzleiterstrom
  ipeHeizJeKw: 1, // mA je kW, höchstens 10 mA
  ipeHeizMax: 10,
  ib: 0.5, // mA Berührungsstrom
};

const fmt = (n, stellen = 2) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: stellen }).format(n);

/** Grenzwert des Schutzleiterwiderstands aus der Leitungslänge. */
export function rpeGrenze(laengeM) {
  const l = zahl(laengeM);
  if (l === null || l <= 5) return G_GRENZ.rpeBasis;
  return Math.min(G_GRENZ.rpeMax, Math.round((G_GRENZ.rpeBasis + Math.ceil((l - 5) / 7.5) * G_GRENZ.rpeJe) * 100) / 100);
}

/** Grenzwerte für ein Gerät. */
export function grenzwerte(g) {
  const sk = SCHUTZKLASSEN.includes(g.schutzklasse) ? g.schutzklasse : 'I';
  const kw = zahl(g.heizKw);
  const heiz = sk === 'I' && kw !== null && kw > 0;
  return {
    rpe: sk === 'I' ? rpeGrenze(g.laenge) : null,
    riso: heiz && kw > 3.5 ? G_GRENZ.risoHeiz : G_GRENZ.riso[sk],
    ipe: sk === 'I' ? (heiz ? Math.min(G_GRENZ.ipeHeizMax, Math.max(G_GRENZ.ipe, kw * G_GRENZ.ipeHeizJeKw)) : G_GRENZ.ipe) : null,
    ib: sk === 'II' || sk === 'I' ? G_GRENZ.ib : null,
  };
}

/** Bewertung eines Geräts: { status: 'ok'|'mangel'|'offen'|'fehlt', meldungen }. */
export function bewerteGeraet(g) {
  const m = [];
  const mangel = (text) => m.push({ art: 'mangel', text });
  const gw = grenzwerte(g);
  const sk = SCHUTZKLASSEN.includes(g.schutzklasse) ? g.schutzklasse : 'I';
  let gemessen = false;
  if (g.sicht) { gemessen = true; if (g.sicht === 'mangel') mangel('Sichtprüfung: Mangel'); }
  const rpe = zahl(g.rpe);
  if (rpe !== null) {
    gemessen = true;
    if (gw.rpe !== null && rpe > gw.rpe) mangel(`Schutzleiterwiderstand ${fmt(rpe)} Ω über ${fmt(gw.rpe)} Ω`);
  } else if (sk === 'I' && (zahl(g.riso) !== null || zahl(g.ipe) !== null)) {
    m.push({ art: 'hinweis', text: 'Schutzklasse I: Schutzleiterwiderstand fehlt' });
  }
  const riso = zahl(g.riso);
  if (riso !== null) { gemessen = true; if (riso < gw.riso) mangel(`Isolationswiderstand ${fmt(riso)} MΩ unter ${fmt(gw.riso)} MΩ`); }
  const ipe = zahl(g.ipe);
  if (ipe !== null) { gemessen = true; if (gw.ipe !== null && ipe > gw.ipe) mangel(`Schutzleiterstrom ${fmt(ipe)} mA über ${fmt(gw.ipe)} mA`); }
  const ib = zahl(g.ib);
  if (ib !== null) { gemessen = true; if (gw.ib !== null && ib > gw.ib) mangel(`Berührungsstrom ${fmt(ib)} mA über ${fmt(gw.ib)} mA`); }
  if (g.funktion) { gemessen = true; if (g.funktion === 'mangel') mangel('Funktionsprüfung: Mangel'); }
  if (g.urteil === 'fehlt') return { status: 'fehlt', meldungen: [], gw };
  if (g.urteil === 'ok') return { status: 'ok', meldungen: m, gw, vonHand: true };
  if (g.urteil === 'mangel') return { status: 'mangel', meldungen: m, gw, vonHand: true };
  return { status: m.some((x) => x.art === 'mangel') ? 'mangel' : gemessen ? 'ok' : 'offen', meldungen: m, gw };
}

/** Datum + Monate (Monatsende beachten: 31.01. + 1 → 28./29.02.). */
export function plusMonate(datum, monate) {
  const [j, mo, t] = String(datum || '').split('-').map(Number);
  if (!j || !mo || !t) return '';
  const ziel = new Date(Date.UTC(j, mo - 1 + Number(monate || 0), 1));
  const letzter = new Date(Date.UTC(ziel.getUTCFullYear(), ziel.getUTCMonth() + 1, 0)).getUTCDate();
  ziel.setUTCDate(Math.min(t, letzter));
  return ziel.toISOString().slice(0, 10);
}

/** Nächste Prüfung eines bestandenen Geräts (nicht bestandene erst nach Instandsetzung erneut prüfen). */
export const naechsteFuerGeraet = (g, datum) => (g.urteil === 'fehlt' ? '' : plusMonate(datum, Number(g.intervall) || 12));

/** Zusammenfassung des Protokolls. */
export function bewerteGeraetepruefung(gp) {
  const geraete = (gp.geraete || []).map((g) => ({ g, b: bewerteGeraet(g) }));
  const zaehle = (s) => geraete.filter(({ b }) => b.status === s).length;
  const termine = geraete.filter(({ b }) => b.status === 'ok').map(({ g }) => naechsteFuerGeraet(g, gp.datum)).filter(Boolean).sort();
  return { geraete, ok: zaehle('ok'), mangel: zaehle('mangel'), offen: zaehle('offen'), fehlt: zaehle('fehlt'), naechste: termine[0] || '' };
}

let zaehler = 0;
const neueId = () => `g${Date.now().toString(36)}${(zaehler++).toString(36)}`;

/** Gerät (optional mit Stammdaten eines alten, ohne Messwerte). */
export function neuesGeraet(vorlage = {}, idFn = neueId) {
  return {
    id: idFn(), nr: vorlage.nr || '', bezeichnung: vorlage.bezeichnung || '', hersteller: vorlage.hersteller || '',
    typ: vorlage.typ || '', seriennr: vorlage.seriennr || '', standort: vorlage.standort || '',
    schutzklasse: vorlage.schutzklasse || 'I', laenge: vorlage.laenge || '', heizKw: vorlage.heizKw || '',
    intervall: vorlage.intervall || 12,
    sicht: '', rpe: '', riso: '', ipe: '', ib: '', funktion: '', urteil: '', bemerkung: '', plakette: '',
  };
}

/** Neues Protokoll; mit `vorlage` werden Geräte (ohne ausgemusterte) und Messgerät übernommen. */
export function neueGeraetepruefung({ id, datum, pruefer = '', art = 'wiederholung', bereich = '', vorlage = null, idFn = neueId } = {}) {
  return {
    id, art, datum, pruefer: pruefer || vorlage?.pruefer || '', bereich: bereich || vorlage?.bereich || '',
    messgeraet: vorlage?.messgeraet || '', kalibriertBis: vorlage?.kalibriertBis || '',
    geraete: (vorlage?.geraete || []).filter((g) => g.urteil !== 'fehlt').map((g) => neuesGeraet(g, idFn)),
    bemerkung: '', abgeschlossen: false, unterschrift: null,
  };
}

/** Nächste Inventarnummer: "G-007" → "G-008". */
export function naechsteInventarNr(nr, anzahl) {
  const m = /^(.*?)(\d+)$/.exec(String(nr || ''));
  if (!m) return String(anzahl + 1);
  return `${m[1]}${String(Number(m[2]) + 1).padStart(m[2].length, '0')}`;
}

/** Frühere Geräteprüfungen eines Kunden, neueste zuerst. */
export function fruehereGeraetepruefungen(projekte, { kundeId, ohneId = null } = {}) {
  return projekte
    .filter((p) => kundeId && p.kundeId === kundeId)
    .flatMap((p) => (p.geraetepruefungen || []).filter((gp) => gp.id !== ohneId && (gp.geraete || []).length).map((gp) => ({ projekt: p, gp })))
    .sort((a, b) => String(b.gp.datum).localeCompare(String(a.gp.datum)));
}

/** Fällige Geräteprüfungen: neuestes abgeschlossenes Protokoll je Kunde und Bereich. */
export function faelligeGeraetepruefungen(projekte, { heute, tage = 30 } = {}) {
  const g = new Date(`${heute}T12:00:00Z`);
  g.setUTCDate(g.getUTCDate() + tage);
  const bis = g.toISOString().slice(0, 10);
  const neueste = new Map();
  for (const p of projekte) {
    for (const gp of p.geraetepruefungen || []) {
      if (!gp.abgeschlossen) continue;
      const key = `${p.kundeId || p.id}|${String(gp.bereich || '').trim().toLowerCase()}`;
      const alt = neueste.get(key);
      if (!alt || String(gp.datum) > String(alt.gp.datum)) neueste.set(key, { projekt: p, gp });
    }
  }
  return [...neueste.values()]
    .map((x) => ({ ...x, naechste: bewerteGeraetepruefung(x.gp).naechste }))
    .filter((x) => x.naechste && x.naechste <= bis)
    .map((x) => ({ ...x, ueberfaellig: x.naechste < heute }))
    .sort((a, b) => a.naechste.localeCompare(b.naechste));
}

/** CSV der Geräteliste (Semikolon, für Excel). */
export function geraeteCsv(gp) {
  const q = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const st = { ok: 'bestanden', mangel: 'nicht bestanden', offen: 'nicht geprüft', fehlt: 'nicht vorgefunden' };
  const kopf = ['Inventar-Nr.', 'Bezeichnung', 'Hersteller', 'Typ', 'Serien-Nr.', 'Standort', 'Schutzklasse', 'RPE Ω', 'Riso MΩ', 'IPE mA', 'IB mA', 'Ergebnis', 'Geprüft am', 'Nächste Prüfung', 'Bemerkung'];
  const zeilen = bewerteGeraetepruefung(gp).geraete.map(({ g, b }) => [
    g.nr, g.bezeichnung, g.hersteller, g.typ, g.seriennr, g.standort, g.schutzklasse, g.rpe, g.riso, g.ipe, g.ib,
    st[b.status], gp.datum, b.status === 'ok' ? naechsteFuerGeraet(g, gp.datum) : '', g.bemerkung,
  ]);
  return [kopf, ...zeilen].map((z) => z.map(q).join(';')).join('\r\n');
}
