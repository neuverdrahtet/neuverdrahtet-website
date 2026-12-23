// Berger KI Software - Raumbezogene Planung aus dem Leitungsbedarf:
// Ausstattungswert (Richtwerte in Anlehnung an RAL-RG 678 / DIN 18015-2) und
// Rauchwarnmelder (Pflichträume nach Landesbauordnung, Anzahl nach DIN 14676).
// Reine Logik (tests/raumplanung.test.mjs).
import { lbEingabe } from './leitungsbedarf.js';

export const RAUMARTEN = {
  wohnen: { name: 'Wohnzimmer', re: /wohn|living/i },
  essen: { name: 'Esszimmer', re: /ess(zimmer|bereich|en)\b|essz/i },
  kueche: { name: 'Küche', re: /küche|kueche|kochen/i },
  schlafen: { name: 'Schlafzimmer', re: /schlaf|eltern/i },
  kind: { name: 'Kinderzimmer', re: /kind/i },
  arbeiten: { name: 'Arbeitszimmer', re: /arbeit|büro|buero|office|gäste|gaeste/i },
  bad: { name: 'Bad', re: /bad|dusche/i },
  wc: { name: 'WC', re: /\bwc\b|gäste-?wc|toilette/i },
  flur: { name: 'Flur/Diele', re: /flur|diele|treppe|galerie|eingang/i },
  hwr: { name: 'Hauswirtschaftsraum', re: /hauswirt|hwr|wasch/i },
  keller: { name: 'Keller/Abstellraum', re: /keller|abstell|lager|technik|heiz/i },
  garage: { name: 'Garage', re: /garage|carport/i },
  aussen: { name: 'Außenbereich', re: /au(ß|ss)en|terrasse|balkon|garten|hof|loggia/i },
};
const REIHENFOLGE = ['wc', 'bad', 'kueche', 'hwr', 'kind', 'schlafen', 'essen', 'wohnen', 'arbeiten', 'flur', 'garage', 'aussen', 'keller'];

/** Raumart aus dem Namen (WC vor Bad, Gäste-WC vor Gästezimmer). */
export function raumArt(name = '') {
  for (const k of REIHENFOLGE) if (RAUMARTEN[k].re.test(name)) return k;
  return 'wohnen';
}

/**
 * Richtwerte je Ausstattungswert 1 / 2 / 3: Steckdosen (Dosen), Lichtauslässe,
 * Datendosen, Gerätekreise; Wohn-/Schlafräume über 20 m² mit Zuschlag je 8 m².
 */
const SOLL = {
  wohnen: { steckdosen: [5, 7, 10], licht: [2, 2, 3], daten: [1, 2, 2], gross: [1, 1, 2] },
  essen: { steckdosen: [3, 4, 6], licht: [1, 2, 2], daten: [0, 1, 1], gross: [1, 1, 1] },
  kueche: { steckdosen: [5, 7, 9], licht: [2, 2, 3], daten: [0, 1, 1], geraete: [3, 4, 5], herd: [1, 1, 1] },
  schlafen: { steckdosen: [4, 6, 8], licht: [1, 2, 2], daten: [0, 1, 1], gross: [1, 1, 2] },
  kind: { steckdosen: [4, 6, 8], licht: [1, 2, 2], daten: [1, 1, 2], gross: [1, 1, 2] },
  arbeiten: { steckdosen: [5, 7, 9], licht: [1, 2, 2], daten: [1, 2, 3], gross: [1, 1, 2] },
  bad: { steckdosen: [2, 3, 4], licht: [2, 2, 3], daten: [0, 0, 0] },
  wc: { steckdosen: [1, 1, 2], licht: [1, 1, 1], daten: [0, 0, 0] },
  flur: { steckdosen: [1, 2, 3], licht: [1, 2, 3], daten: [0, 0, 1] },
  hwr: { steckdosen: [3, 4, 5], licht: [1, 1, 2], daten: [0, 0, 0], geraete: [2, 2, 3] },
  keller: { steckdosen: [1, 2, 3], licht: [1, 1, 2], daten: [0, 0, 0] },
  garage: { steckdosen: [1, 2, 3], licht: [1, 1, 2], daten: [0, 0, 1] },
  aussen: { steckdosen: [1, 1, 2], licht: [1, 1, 2], daten: [0, 0, 0] },
};
export const AUSSTATTUNGSWERTE = {
  1: 'Mindestausstattung',
  2: 'Standardausstattung',
  3: 'Komfortausstattung',
};
const FELDER = ['steckdosen', 'licht', 'daten', 'geraete', 'herd'];

export function sollAusstattung(art, flaeche, wert = 2) {
  const s = SOLL[art] || SOLL.wohnen;
  const i = Math.max(1, Math.min(3, Number(wert) || 2)) - 1;
  const z = s.gross && flaeche > 20 ? Math.ceil((flaeche - 20) / 8) * s.gross[i] : 0;
  const o = {};
  for (const f of FELDER) if (s[f]) o[f] = s[f][i] + (f === 'steckdosen' ? z : 0);
  return o;
}

/** Vergleich je Raum: soll, ist, fehlt (nur Felder mit Unterdeckung). */
export function ausstattung(eingabe, { wert } = {}) {
  const e = lbEingabe(eingabe);
  const w = Math.max(1, Math.min(3, Number(wert ?? eingabe?.ausstattungswert) || 2));
  const raeume = e.raeume.map((x) => {
    const art = raumArt(x.name);
    const flaeche = x.laenge && x.breite ? Math.round(x.laenge * x.breite * 10) / 10 : 0;
    const soll = sollAusstattung(art, flaeche, w);
    const ist = Object.fromEntries(Object.keys(soll).map((f) => [f, Number(x[f]) || 0]));
    const fehlt = Object.fromEntries(Object.keys(soll).filter((f) => ist[f] < soll[f]).map((f) => [f, soll[f] - ist[f]]));
    return { id: x.id, name: x.name, art, artName: RAUMARTEN[art].name, flaeche, soll, ist, fehlt, ok: !Object.keys(fehlt).length };
  });
  return { wert: w, name: AUSSTATTUNGSWERTE[w], raeume, unter: raeume.filter((r) => !r.ok).length };
}

/** Fehlende Werte auf das Soll anheben (nie absenken). */
export function ausstattungAnwenden(eingabe, wert) {
  const a = ausstattung(eingabe, { wert });
  const neu = structuredClone(eingabe);
  neu.ausstattungswert = a.wert;
  for (const r of a.raeume) {
    const x = (neu.raeume || []).find((y) => y.id === r.id);
    if (!x) continue;
    for (const [f, n] of Object.entries(r.soll)) if ((Number(x[f]) || 0) < n) x[f] = n;
  }
  return { eingabe: neu, geaendert: a.unter };
}

// ---------------- Rauchwarnmelder ----------------

/** Berlin und Brandenburg: zusätzlich Aufenthaltsräume (ohne Küche). */
const MIT_AUFENTHALT = ['BE', 'BB'];
const AUFENTHALT = ['wohnen', 'essen', 'arbeiten'];
export const RWM_ARTIKEL = 'Rauchwarnmelder DIN EN 14604, Q-Label, 10-Jahres-Batterie';

export function rauchmelder(eingabe, { land = 'NW', aufenthaltEmpfehlen = true, minuten = 15 } = {}) {
  const e = lbEingabe(eingabe);
  const l = String(land || 'NW').toUpperCase();
  const raeume = e.raeume.map((x) => {
    const art = raumArt(x.name);
    const flaeche = x.laenge && x.breite ? x.laenge * x.breite : 0;
    const laenge = Math.max(x.laenge || 0, x.breite || 0);
    let status = '';
    if (['schlafen', 'kind'].includes(art)) status = 'pflicht';
    else if (art === 'flur') status = 'pflicht';
    else if (AUFENTHALT.includes(art)) status = MIT_AUFENTHALT.includes(l) ? 'pflicht' : aufenthaltEmpfehlen ? 'empfohlen' : '';
    if (!status) return { id: x.id, name: x.name, art, status: '', anzahl: 0, grund: '' };
    // DIN 14676: je Raum bis 60 m² ein Melder, Flure über 15 m Länge mehrere
    let anzahl = Math.max(1, Math.ceil(flaeche / 60));
    if (art === 'flur' && laenge > 15) anzahl = Math.max(anzahl, Math.ceil(laenge / 15));
    const grund = art === 'flur' ? 'Flur als Rettungsweg' : ['schlafen', 'kind'].includes(art) ? 'Schlafraum' : status === 'pflicht' ? 'Aufenthaltsraum (Landesbauordnung)' : 'Aufenthaltsraum – empfohlen';
    return { id: x.id, name: x.name, art, status, anzahl, grund };
  }).filter((r) => r.status);
  const pflicht = raeume.filter((r) => r.status === 'pflicht').reduce((n, r) => n + r.anzahl, 0);
  const empfohlen = raeume.filter((r) => r.status === 'empfohlen').reduce((n, r) => n + r.anzahl, 0);
  return { land: l, raeume, pflicht, empfohlen, minuten };
}

/** Angebotspositionen (frühere ersetzen, vor einem Nachlass). */
export function mitRwmPositionen(positionen = [], r, { mitEmpfohlen = true, preis = 0, stundensatz = 0, id = (i) => `rwm${i}` } = {}) {
  const n = r.pflicht + (mitEmpfohlen ? r.empfohlen : 0);
  const rest = positionen.filter((p) => !p.rwmAus);
  if (!n) return rest;
  const neu = [
    { id: id(0), art: 'material', bezeichnung: RWM_ARTIKEL, beschreibung: r.raeume.filter((x) => mitEmpfohlen || x.status === 'pflicht').map((x) => `${x.name}${x.anzahl > 1 ? ` (${x.anzahl})` : ''}`).join(', '), einheit: 'Stk.', menge: n, einzelpreis: Number(preis) || 0, rwmAus: true },
    { id: id(1), art: 'arbeit', bezeichnung: 'Rauchwarnmelder montieren, Funktion prüfen, Inbetriebnahme dokumentieren (DIN 14676)', einheit: 'Std.', menge: Math.round(((n * r.minuten) / 60) * 100) / 100, einzelpreis: Number(stundensatz) || 0, rwmAus: true },
  ];
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...neu] : [...rest.slice(0, nl), ...neu, ...rest.slice(nl)];
}
