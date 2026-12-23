// Berger KI Software - Leitungsbedarf nach Aufmaß: aus Standorten
// (Hausanschluss, Zählerschrank, Verteiler, Wallbox) und Räumen mit ihren
// Verbrauchern (Steckdosen, Licht, Schalter, Rollläden, Herd, Geräte, Daten)
// die benötigten Meter je Leitungstyp, Stromkreise und Dosen schätzen.
// Wallbox, Verteiler-Zuleitung und Hauptleitung bekommen den kleinsten
// Querschnitt, der Mindestquerschnitt und Spannungsfall einhält.
// Richtwerte zur Kalkulation – ersetzen keine Planung nach DIN 18015 / DIN VDE.
// Reine Logik (tests/leitungsbedarf.test.mjs).
import { QUERSCHNITTE, spannungsfall } from './elektro.js';

export const GESCHOSSE = [[-1, 'Keller'], [0, 'EG'], [1, 'OG'], [2, 'DG'], [3, '3. OG']];
export const STANDARD = {
  geschosshoehe: 2.9, // Rohbau inkl. Decke
  raumhoehe: 2.5,
  reserve: 1, // m je Leitungsende im Verteiler
  verschnitt: 10, // %
  maxSteckdosen: 8, // Steckdosen je Stromkreis
  steckdosenQ: '1.5',
  verlegezeit: 0, // min je m, 0 = keine Arbeitsposition
  lichtIn: 16,
  zNetz: 0.3, // Ω Schleifenimpedanz am Hausanschluss (Auskunft Netzbetreiber)
};
/** Mindestquerschnitt Cu je Absicherung (Richtwert Verlegeart B2/C, ohne Häufung). */
export const MINDEST = [[16, 1.5], [20, 2.5], [25, 4], [32, 6], [40, 10], [50, 10], [63, 16], [80, 25], [100, 35], [125, 50]];
export const ZONE = 0.3; // Installationszone unter der Decke
const HOEHE_STECKDOSE = 0.3;
const HOEHE_SCHALTER = 1.05;

const zahl = (v, d = 0) => {
  if (v === undefined || v === null || v === '') return d;
  const n = typeof v === 'number' ? v : Number(String(v).trim().replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : d;
};
const anzahl = (v) => Math.max(0, Math.min(200, Math.round(zahl(v))));
const meter = (v) => Math.max(0, Math.min(500, zahl(v)));
const r1 = (n) => Math.round(n * 10) / 10;
const txt = (v, n = 60) => String(v ?? '').trim().slice(0, n);
const q = (x) => String(x).replace('.', ',');

const KAPPA = 56;
const WARM = 1.2; // Leiterwiderstand bei Betriebstemperatur (ca. 70 °C) gegenüber 20 °C
/** Schleifenwiderstand L-PE einer Strecke (warm), Ω. */
const schleife = (l, qs) => (2 * l * WARM) / (KAPPA * qs);
export const SF_ENDE = 3; // % ab Zähler bis Verbraucher (DIN 18015-1)

/**
 * Prüfung eines Endstromkreises: Spannungsfall beim Nennstrom des Schutzorgans
 * (mit dem Spannungsfall bis zum Verteiler) und Schleifenimpedanz am Ende
 * gegen U0/Ia (B-Charakteristik: Ia = 5 × In). Vorschlag: kleinster Querschnitt, der beides hält.
 */
export function pruefeKreis({ laenge, q, pole = 1, in: inn = 16 }, { z = 0.3, du = 0 } = {}) {
  const [f, u] = pole === 3 ? [Math.sqrt(3), 400] : [2, 230];
  const duK = (qs) => (f * laenge * inn) / (KAPPA * qs) / u * 100;
  const zsMax = 230 / (5 * inn);
  const zsK = (qs) => z + schleife(laenge, qs);
  const pruef = (qs) => du + duK(qs) <= SF_ENDE && zsK(qs) <= zsMax;
  const ok = pruef(q);
  const maxSf = Math.max(0, ((SF_ENDE - du) / 100) * u * KAPPA * q / (f * inn));
  const maxZs = Math.max(0, ((zsMax - z) * KAPPA * q) / (2 * WARM));
  const vorschlagQ = ok ? q : ([1.5, 2.5, 4, 6, 10].find((qs) => qs > q && pruef(qs)) || null);
  return {
    du: Math.round((du + duK(q)) * 100) / 100, zs: Math.round(zsK(q) * 100) / 100, zsMax: Math.round(zsMax * 100) / 100,
    maxLaenge: Math.floor(Math.min(maxSf, maxZs)), grund: ok ? '' : du + duK(q) > SF_ENDE ? 'Spannungsfall' : 'Abschaltbedingung', ok, vorschlagQ,
  };
}

/** Vorschläge übernehmen: Steckdosen- bzw. Lichtleitung je Raum auf den vorgeschlagenen Querschnitt. */
export function lbVorschlaegeAnwenden(eingabe, r) {
  const neu = structuredClone(eingabe);
  for (const k of r.endstromkreise.filter((x) => !x.ok && x.vorschlagQ)) {
    const raum = (neu.raeume || []).find((x) => x.id === k.raumId);
    if (!raum) continue;
    const q = String(k.vorschlagQ);
    if (k.art === 'steckdosen' && ['2.5', '4'].includes(q) && Number(q) > Number(raum.sdQ || 0)) raum.sdQ = q;
    if (k.art === 'licht' && q === '2.5') raum.lichtQ = '2.5';
  }
  return neu;
}

export const mindestQuerschnitt = (strom) => (MINDEST.find(([a]) => strom <= a) || MINDEST[MINDEST.length - 1])[1];

/** Kleinster Querschnitt ≥ Mindestquerschnitt mit Spannungsfall ≤ Grenze (Drehstrom). */
export function waehleQuerschnitt(laenge, strom, { grenze = 3, netz = '3', mindest = 0 } = {}) {
  const min = Math.max(mindestQuerschnitt(strom), mindest);
  for (const qs of QUERSCHNITTE) {
    if (qs < min) continue;
    const sf = spannungsfall({ netz, laenge: Math.max(laenge, 0.1), strom, querschnitt: qs });
    if (sf.prozent <= grenze) return { querschnitt: qs, prozent: sf.prozent, mindest: min };
  }
  const qs = QUERSCHNITTE[QUERSCHNITTE.length - 1];
  return { querschnitt: qs, prozent: spannungsfall({ netz, laenge, strom, querschnitt: qs }).prozent, mindest: min, zuLang: true };
}

const geschoss = (v) => (GESCHOSSE.some(([g]) => g === Number(v)) ? Number(v) : 0);

/** Eingabe bereinigen. */
export function lbEingabe(e = {}) {
  const verteiler = (e.verteiler || []).slice(0, 20).map((v, i) => ({
    id: txt(v.id || `v${i + 1}`, 40), name: txt(v.name, 40) || `Verteiler ${i + 1}`, geschoss: geschoss(v.geschoss),
    entfernung: meter(v.entfernung), absicherung: [25, 32, 35, 40, 50, 63].includes(zahl(v.absicherung)) ? zahl(v.absicherung) : 35,
  }));
  const vIds = new Set(verteiler.map((v) => v.id));
  const raeume = (e.raeume || []).slice(0, 80).map((x, i) => ({
    id: txt(x.id || `r${i + 1}`, 40), name: txt(x.name, 40) || `Raum ${i + 1}`, geschoss: geschoss(x.geschoss),
    verteilerId: vIds.has(x.verteilerId) ? x.verteilerId : '', entfernung: meter(x.entfernung),
    laenge: meter(x.laenge), breite: meter(x.breite), hoehe: meter(x.hoehe),
    steckdosen: anzahl(x.steckdosen), licht: anzahl(x.licht), schalter: anzahl(x.schalter), wechsel: anzahl(x.wechsel),
    rollladen: anzahl(x.rollladen), herd: anzahl(x.herd), geraete: anzahl(x.geraete), daten: anzahl(x.daten),
    sdQ: ['1.5', '2.5', '4'].includes(String(x.sdQ)) ? String(x.sdQ) : '', lichtQ: ['2.5'].includes(String(x.lichtQ)) ? '2.5' : '1.5',
  }));
  const wallboxen = (e.wallboxen || []).slice(0, 10).map((w, i) => ({
    id: txt(w.id || `w${i + 1}`, 40), name: txt(w.name, 40) || `Wallbox ${i + 1}`, geschoss: geschoss(w.geschoss),
    von: vIds.has(w.von) ? w.von : '', entfernung: meter(w.entfernung), leistung: zahl(w.leistung) === 22 ? 22 : 11, daten: !!w.daten,
  }));
  const zs = e.zaehlerschrank || {};
  return {
    geschosshoehe: zahl(e.geschosshoehe, STANDARD.geschosshoehe) || STANDARD.geschosshoehe,
    raumhoehe: zahl(e.raumhoehe, STANDARD.raumhoehe) || STANDARD.raumhoehe,
    reserve: Math.max(0, zahl(e.reserve, STANDARD.reserve)),
    verschnitt: Math.max(0, Math.min(50, zahl(e.verschnitt, STANDARD.verschnitt))),
    maxSteckdosen: Math.max(1, anzahl(e.maxSteckdosen) || STANDARD.maxSteckdosen),
    steckdosenQ: String(e.steckdosenQ) === '2.5' ? '2.5' : '1.5',
    verlegezeit: Math.max(0, Math.min(30, zahl(e.verlegezeit, 0))),
    lichtIn: zahl(e.lichtIn) === 10 ? 10 : 16,
    zNetz: Math.max(0.01, Math.min(3, zahl(e.zNetz, STANDARD.zNetz) || STANDARD.zNetz)),
    zaehlerschrank: { geschoss: geschoss(zs.geschoss), hakEntfernung: meter(zs.hakEntfernung), hakAbsicherung: [35, 50, 63, 80, 100].includes(zahl(zs.hakAbsicherung)) ? zahl(zs.hakAbsicherung) : 63 },
    verteiler, raeume, wallboxen,
  };
}

/** Leitungstyp-Schlüssel und Anzeigename. */
const NYM = (a, qs) => ({ key: `NYM-J ${a}x${q(qs)}`, typ: 'nym' });
const CAT = { key: 'Datenleitung Cat. 7', typ: 'daten' };

/**
 * Rechnung. Rückgabe: { eingabe, raeume:[{…, leitungen:{key:m}, stromkreise}], strecken:[…],
 * summen:[{key, meter, mitVerschnitt}], stromkreise:{verteilerName: n}, dosen:{geraete, abzweig}, hinweise }
 */
export function leitungsbedarf(eingabe) {
  const e = lbEingabe(eingabe);
  if (!e.raeume.length && !e.wallboxen.length && !e.verteiler.some((v) => v.entfernung > 0) && !e.zaehlerschrank.hakEntfernung) {
    throw new Error('Bitte mindestens einen Raum, eine Wallbox oder eine Zuleitung eintragen.');
  }
  const summe = new Map();
  const add = (k, m) => { if (m > 0) summe.set(k, (summe.get(k) || 0) + m); };
  const gh = e.geschosshoehe;
  const zs = e.zaehlerschrank;
  const vMap = new Map(e.verteiler.map((v) => [v.id, v]));
  const ort = (id) => vMap.get(id) || { id: '', name: 'Zählerschrank', geschoss: zs.geschoss };
  const kreise = new Map();
  const addKreis = (name, n) => kreise.set(name, (kreise.get(name) || 0) + n);
  const hinweise = [];
  const strecken = [];

  // Vor-Impedanz (Schleife L-PE) und Spannungsfall ab Zähler je Standort
  const vor = new Map([['', { z: e.zNetz, du: 0 }]]);
  // Hausanschluss → Zählerschrank (Hauptleitung, Spannungsfall ≤ 0,5 %)
  if (zs.hakEntfernung > 0) {
    const l = zs.hakEntfernung + 2 * e.reserve;
    const w = waehleQuerschnitt(l, zs.hakAbsicherung, { grenze: 0.5 });
    const key = `NYY-J 5x${q(w.querschnitt)}`;
    add(key, l);
    strecken.push({ name: 'Hausanschluss → Zählerschrank', key, meter: r1(l), prozent: w.prozent, grenze: 0.5, absicherung: zs.hakAbsicherung });
    vor.set('', { z: e.zNetz + schleife(l, w.querschnitt), du: 0 });
  }
  // Zählerschrank → Unterverteiler (Spannungsfall ≤ 1 %)
  for (const v of e.verteiler) {
    const dg = Math.abs(v.geschoss - zs.geschoss);
    if (!(v.entfernung > 0) && !dg) continue;
    const l = v.entfernung + dg * gh + 2 * e.reserve;
    const w = waehleQuerschnitt(l, v.absicherung, { grenze: 1 });
    const key = NYM(5, w.querschnitt).key;
    add(key, l);
    strecken.push({ name: `Zählerschrank → ${v.name}`, key, meter: r1(l), prozent: w.prozent, grenze: 1, absicherung: v.absicherung });
    vor.set(v.id, { z: vor.get('').z + schleife(l, w.querschnitt), du: w.prozent });
  }
  // Wallboxen: 11 kW = 16 A, 22 kW = 32 A; 3 % ab Zählerschrank, 2 % ab Unterverteiler
  for (const w of e.wallboxen) {
    const von = ort(w.von);
    const l = w.entfernung + Math.abs(w.geschoss - von.geschoss) * gh + e.reserve + 1;
    const strom = w.leistung === 22 ? 32 : 16;
    const grenze = w.von ? 2 : 3;
    // Dauerlast: mindestens 5x2,5 (11 kW) bzw. 5x6 (22 kW), Herstellerangaben gehen vor
    const qs = waehleQuerschnitt(l, strom, { grenze, mindest: w.leistung === 22 ? 6 : 2.5 });
    const key = NYM(5, qs.querschnitt).key;
    add(key, l);
    if (w.daten) add(CAT.key, l);
    addKreis(von.name, 1);
    strecken.push({ name: `${von.name} → ${w.name} (${w.leistung} kW)`, key, meter: r1(l), prozent: qs.prozent, grenze, absicherung: strom });
    if (w.leistung === 22) hinweise.push(`${w.name}: 22 kW sind beim Netzbetreiber genehmigungspflichtig, 11 kW anmeldepflichtig.`);
  }

  // Räume
  const sQ = e.steckdosenQ;
  let geraeteDosen = 0;
  let abzweig = 0;
  const endstromkreise = [];
  const raeume = e.raeume.map((x) => {
    const von = ort(x.verteilerId);
    const h = x.hoehe || e.raumhoehe;
    const halbU = x.laenge && x.breite ? x.laenge + x.breite : 7; // ohne Maße ca. 12 m²
    const umfang = 2 * halbU;
    const weg = x.entfernung + Math.abs(x.geschoss - von.geschoss) * gh + e.reserve + 0.5;
    const runter = Math.max(0, h - ZONE - HOEHE_STECKDOSE);
    const runterSchalter = Math.max(0, h - ZONE - HOEHE_SCHALTER);
    const l = new Map();
    const put = (k, m) => { if (m > 0) l.set(k, (l.get(k) || 0) + m); };
    const kS = x.steckdosen ? Math.ceil(x.steckdosen / e.maxSteckdosen) : 0;
    const qS = x.sdQ || sQ;
    const qL = x.lichtQ || '1.5';
    const verteilung = Math.min(umfang * 0.8, x.steckdosen * 3);
    put(NYM(3, qS).key, kS * weg + verteilung + x.steckdosen * runter);
    const kL = x.licht || x.schalter || x.rollladen ? 1 : 0;
    put(NYM(3, qL).key, kL * weg + x.licht * (halbU / 2 + 0.3));
    put(NYM(3, 1.5).key, Math.max(0, x.schalter - x.wechsel) * (runterSchalter + 0.5));
    // Wechsel-/Kreuzschaltung: Schalterleitungen 5x1,5 (zweiter Schalter mit Verbindung)
    put(NYM(5, 1.5).key, x.wechsel * (2 * runterSchalter + halbU / 2) + x.rollladen * (runterSchalter + 2));
    put(NYM(5, 2.5).key, x.herd * (weg + 1.5));
    put(NYM(3, 2.5).key, x.geraete * (weg + runter + 1));
    put(CAT.key, x.daten * (weg + runter + 1));
    const stromkreise = kS + kL + x.herd + x.geraete;
    // Einzelne Stromkreise mit einfacher Länge bis zum entferntesten Punkt
    const kreise = [];
    const vk = vor.get(x.verteilerId || '') || vor.get('');
    const kreis = (id, art, name, laenge, q, pole, inn) => kreise.push({ id: `${x.id}:${id}`, raumId: x.id, raum: x.name, art, name, laenge: r1(laenge), q: Number(q), pole, in: inn, ...pruefeKreis({ laenge, q: Number(q), pole, in: inn }, vk) });
    if (kL) kreis('licht', 'licht', `${x.name} Licht`, weg + halbU / 2 + 0.3, qL, 1, e.lichtIn);
    for (let i = 1; i <= kS; i++) kreis(`sd${i}`, 'steckdosen', `${x.name} Steckdosen${kS > 1 ? ` ${i}` : ''}`, weg + verteilung / kS + runter, qS, 1, 16);
    for (let i = 1; i <= x.herd; i++) kreis(`herd${i}`, 'herd', `${x.name} Herd`, weg + 1.5, 2.5, 3, 16);
    for (let i = 1; i <= x.geraete; i++) kreis(`g${i}`, 'geraet', `${x.name} Gerät ${i}`, weg + runter + 1, 2.5, 1, 16);
    endstromkreise.push(...kreise);
    addKreis(von.name, stromkreise);
    geraeteDosen += x.steckdosen + x.schalter + x.rollladen + x.daten + x.herd + x.geraete;
    abzweig += kL ? 1 + Math.max(0, x.licht - 1) : 0;
    abzweig += kS;
    for (const [k, m] of l) add(k, m);
    return { id: x.id, name: x.name, verteiler: von.name, weg: r1(weg), stromkreise, leitungen: Object.fromEntries([...l].map(([k, m]) => [k, r1(m)])) };
  });

  const faktor = 1 + e.verschnitt / 100;
  const rang = (k) => {
    const m = k.match(/(NYY|NYM)-J (\d+)x([\d,]+)/);
    return m ? (m[1] === 'NYY' ? 2000 : 0) + Number(m[2]) * 100 + Number(m[3].replace(',', '.')) : 9999;
  };
  const summen = [...summe].sort((a, b) => rang(a[0]) - rang(b[0])).map(([key, m]) => ({ key, meter: r1(m), mitVerschnitt: Math.ceil(m * faktor) }));
  const gesamtMeter = summen.reduce((n, s) => n + s.mitVerschnitt, 0);
  const sfWarn = strecken.filter((s) => s.prozent > s.grenze);
  for (const s of sfWarn) hinweise.push(`${s.name}: auch mit größtem Querschnitt über ${q(s.grenze)} % Spannungsfall – Standort prüfen.`);
  if (e.raeume.some((x) => !x.laenge || !x.breite)) hinweise.push('Räume ohne Länge und Breite sind mit ca. 12 m² gerechnet.');
  const zuLang = endstromkreise.filter((k) => !k.ok);
  if (zuLang.length) hinweise.push(`${zuLang.length} Stromkreis${zuLang.length === 1 ? '' : 'e'} zu lang für Spannungsfall oder Abschaltbedingung – siehe „Stromkreise prüfen“.`);
  return {
    eingabe: e, raeume, strecken, summen, gesamtMeter, endstromkreise,
    stromkreise: Object.fromEntries(kreise), stromkreiseGesamt: [...kreise.values()].reduce((a, b) => a + b, 0),
    dosen: { geraete: geraeteDosen, abzweig },
    arbeitStunden: e.verlegezeit > 0 ? Math.round(gesamtMeter * e.verlegezeit / 60 * 4) / 4 : 0,
    hinweise,
  };
}

const schluessel = (s) => String(s || '').toLowerCase().replace(/\s+/g, '').replace(/,/g, '.').replace(/×|\*/g, 'x');

/** Preis je Leitung: zuerst eigene Leitungspreise (betrieb), dann Preisliste (gleiche Bezeichnung enthalten, Einheit m). */
export function leitungsPreis(key, { leitungsPreise = {}, preise = [] } = {}) {
  if (Number(leitungsPreise[key]) > 0) return Number(leitungsPreise[key]);
  const k = schluessel(key);
  const treffer = preise.find((p) => /^(m|lfm|meter)\.?$/i.test(String(p.einheit || '').trim()) && Number(p.preis) > 0 && schluessel(p.bezeichnung).includes(k));
  return treffer ? Number(treffer.preis) : 0;
}

/** Angebotspositionen aus dem Ergebnis (Leitungen mit Verschnitt, optional Dosen und Verlegezeit). */
export function lbPositionen(r, { preise = {}, dosen = true, stundensatz = 0, id = (i) => `lb${i}` } = {}) {
  const pos = r.summen.map((s) => ({
    art: 'material', bezeichnung: s.key, beschreibung: 'Leitungsbedarf nach Aufmaß inkl. Verschnitt', einheit: 'm',
    menge: s.mitVerschnitt, einzelpreis: Number(preis(preise, s.key)) || 0, quelle: 'Leitungsbedarf',
  }));
  if (dosen && r.dosen.geraete) pos.push({ art: 'material', bezeichnung: 'Geräte-/Schalterdose UP', beschreibung: '', einheit: 'Stk.', menge: r.dosen.geraete, einzelpreis: Number(preis(preise, 'Geräte-/Schalterdose UP')) || 0, quelle: 'Leitungsbedarf' });
  if (dosen && r.dosen.abzweig) pos.push({ art: 'material', bezeichnung: 'Abzweigdose UP', beschreibung: '', einheit: 'Stk.', menge: r.dosen.abzweig, einzelpreis: Number(preis(preise, 'Abzweigdose UP')) || 0, quelle: 'Leitungsbedarf' });
  if (r.arbeitStunden > 0) pos.push({ art: 'arbeit', bezeichnung: 'Leitungen verlegen und anschließen', beschreibung: `${r.gesamtMeter} m Leitung`, einheit: 'Std.', menge: r.arbeitStunden, einzelpreis: Number(stundensatz) || 0, quelle: 'Leitungsbedarf' });
  return pos.map((p, i) => ({ id: id(i), ...p }));
}
const preis = (preise, key) => preise[key];

/** Frühere Leitungsbedarf-Positionen ersetzen; neue vor einem Nachlass einfügen. */
export function mitLbPositionen(positionen = [], neu = []) {
  const rest = positionen.filter((p) => !p.lbAus);
  const markiert = neu.map((p) => ({ ...p, lbAus: true }));
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...markiert] : [...rest.slice(0, nl), ...markiert, ...rest.slice(nl)];
}

/** Vorschläge je Raumart (angelehnt an eine mittlere Ausstattung, frei änderbar). */
export const RAUM_VORLAGEN = {
  Wohnzimmer: { steckdosen: 10, licht: 2, schalter: 2, wechsel: 1, rollladen: 2, daten: 2 },
  Küche: { steckdosen: 8, licht: 2, schalter: 1, herd: 1, geraete: 2, rollladen: 1 },
  Schlafzimmer: { steckdosen: 6, licht: 1, schalter: 2, wechsel: 1, rollladen: 1, daten: 1 },
  Kinderzimmer: { steckdosen: 6, licht: 1, schalter: 1, rollladen: 1, daten: 1 },
  Büro: { steckdosen: 8, licht: 1, schalter: 1, rollladen: 1, daten: 2 },
  Bad: { steckdosen: 4, licht: 2, schalter: 2, rollladen: 1 },
  WC: { steckdosen: 1, licht: 1, schalter: 1 },
  Flur: { steckdosen: 2, licht: 2, schalter: 3, wechsel: 2 },
  Hauswirtschaft: { steckdosen: 3, licht: 1, schalter: 1, geraete: 2 },
  Keller: { steckdosen: 3, licht: 1, schalter: 1 },
  Außen: { steckdosen: 2, licht: 2, schalter: 1 },
};
