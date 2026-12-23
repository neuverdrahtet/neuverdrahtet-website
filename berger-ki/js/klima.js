// Berger KI Software - Klimaanlagenplaner: Kühllast überschlägig je Raum
// (Fläche, Fenster nach Himmelsrichtung, Sonnenschutz, Personen, Geräte,
// Dachgeschoss), Innengeräte, Single- oder Multisplit mit Außengerät,
// Kältemittelleitungen und Füllmenge (CO₂-Äquivalent nach F-Gase-Verordnung),
// Kondensat, Elektroanschluss und Stückliste fürs Angebot.
// Überschlägige Richtwerte; ersetzt keine Kühllastberechnung nach VDI 2078.
// Reine Logik (tests/waerme-klima.test.mjs).

import { waehleQuerschnitt, mindestQuerschnitt } from './leitungsbedarf.js';
import { KAELTEMITTEL, co2Aequivalent, dichtheitsHinweis } from './protokolle.js';

const zahl = (v, d = 0) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : d;
};
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const de = (n) => String(n).replace('.', ',');
const txt = (v, n = 40) => String(v ?? '').trim().slice(0, n);

/** Solare Last je m² Fensterfläche (W/m², ohne Sonnenschutz, Richtwerte). */
export const RICHTUNGEN = { N: { name: 'Nord', w: 60 }, O: { name: 'Ost', w: 200 }, S: { name: 'Süd', w: 180 }, W: { name: 'West', w: 250 }, D: { name: 'Dachfenster', w: 350 } };
export const SONNENSCHUTZ = { kein: { name: 'kein', f: 1 }, innen: { name: 'innen (Rollo/Vorhang)', f: 0.7 }, aussen: { name: 'außen (Rollladen/Raffstore)', f: 0.3 } };
/** Innengeräte-Größen (kW Kälte) und Rohrdurchmesser Flüssig/Saug. */
export const INNEN = [
  { kw: 2.0, rohr: '1/4" + 3/8"' }, { kw: 2.5, rohr: '1/4" + 3/8"' }, { kw: 3.5, rohr: '1/4" + 3/8"' },
  { kw: 4.2, rohr: '1/4" + 1/2"' }, { kw: 5.0, rohr: '1/4" + 1/2"' }, { kw: 6.0, rohr: '3/8" + 5/8"' }, { kw: 7.0, rohr: '3/8" + 5/8"' },
];
/** Multisplit-Außengeräte: Nennleistung und max. Anzahl Innengeräte. */
export const MULTI = [{ kw: 4.1, max: 2 }, { kw: 5.2, max: 3 }, { kw: 6.8, max: 4 }, { kw: 8.0, max: 4 }, { kw: 10.0, max: 5 }, { kw: 12.5, max: 5 }];
const SICHERUNGEN = [10, 13, 16, 20, 25, 32];
const VORGEFUELLT = 5; // m je Innengerät ohne Nachfüllen (typisch)
const NACHFUELL = { '1/4"': 0.02, '3/8"': 0.04 }; // kg je m Flüssigkeitsleitung

export function klimaEingabe(e = {}) {
  const raeume = (Array.isArray(e.raeume) ? e.raeume : []).slice(0, 12).map((x, i) => ({
    id: txt(x.id || `k${i + 1}`), name: txt(x.name) || `Raum ${i + 1}`,
    flaeche: Math.max(0, Math.min(200, zahl(x.flaeche))),
    fenster: Math.max(0, Math.min(60, zahl(x.fenster))),
    richtung: RICHTUNGEN[x.richtung] ? x.richtung : 'S',
    sonnenschutz: SONNENSCHUTZ[x.sonnenschutz] ? x.sonnenschutz : 'innen',
    personen: Math.max(0, Math.min(30, Math.round(zahl(x.personen, 2)))),
    geraete: Math.max(0, Math.min(5000, zahl(x.geraete, 100))),
    dach: !!x.dach,
    leitung: Math.max(1, Math.min(50, zahl(x.leitung, 5))),
    pumpe: !!x.pumpe,
    innenKw: INNEN.some((g) => g.kw === zahl(x.innenKw)) ? zahl(x.innenKw) : 0, // 0 = automatisch
  }));
  return {
    raeume,
    system: ['single', 'multi'].includes(e.system) ? e.system : 'auto',
    kaeltemittel: KAELTEMITTEL[e.kaeltemittel] ? e.kaeltemittel : 'R32',
    zuleitung: Math.max(1, Math.min(100, zahl(e.zuleitung, 15))),
    geraet: e.geraet === 'nein' ? 'nein' : 'ja',
  };
}

/** Kühllast eines Raums in W mit Aufschlüsselung. */
export function kuehllast(r) {
  const grund = r.flaeche * (r.dach ? 50 : 30);
  const sonne = r.fenster * RICHTUNGEN[r.richtung].w * SONNENSCHUTZ[r.sonnenschutz].f;
  const personen = r.personen * 100;
  const w = Math.round(grund + sonne + personen + r.geraete);
  return { w, grund: Math.round(grund), sonne: Math.round(sonne), personen, geraete: r.geraete, wProM2: r.flaeche ? Math.round(w / r.flaeche) : 0 };
}

const innenFuer = (w) => INNEN.find((g) => g.kw * 1000 >= w * 1.1) || INNEN[INNEN.length - 1];

export function klima(eingabe) {
  const e = klimaEingabe(eingabe);
  const hinweise = [];
  const raeume = e.raeume.map((r) => {
    const kl = kuehllast(r);
    const auto = innenFuer(kl.w);
    const g = r.innenKw ? INNEN.find((x) => x.kw === r.innenKw) : auto;
    const zuKlein = g.kw * 1000 < kl.w;
    return { ...r, last: kl, innen: g.kw, rohr: g.rohr, auto: auto.kw, zuKlein };
  });
  if (raeume.some((r) => r.zuKlein)) hinweise.push(`Innengerät kleiner als die Kühllast: ${raeume.filter((r) => r.zuKlein).map((r) => r.name).join(', ')}.`);
  const summeLast = raeume.reduce((n, r) => n + r.last.w, 0);
  const summeInnen = r1(raeume.reduce((n, r) => n + r.innen, 0));
  const n = raeume.length;
  let system = e.system;
  if (system === 'auto') system = n >= 2 && n <= 5 ? 'multi' : 'single';
  if (system === 'multi' && (n < 2 || n > 5)) { system = 'single'; if (n > 5) hinweise.push('Mehr als 5 Räume: Single-Split je Raum oder mehrere Multisplit-Anlagen/VRF planen.'); }
  const aussen = [];
  if (system === 'multi') {
    const gleichzeitig = (summeLast / 1000) * 0.85;
    const ag = MULTI.find((m) => m.max >= n && m.kw >= gleichzeitig && summeInnen <= m.kw * 1.35) || MULTI[MULTI.length - 1];
    aussen.push({ kw: ag.kw, art: `Multisplit-Außengerät ${de(ag.kw)} kW für ${n} Innengeräte`, raeume: raeume.map((r) => r.id), leitung: raeume.reduce((s, r) => s + r.leitung, 0) });
    if (summeInnen > ag.kw * 1.35) hinweise.push('Summe der Innengeräte über 135 % des Außengeräts – Kombination beim Hersteller prüfen.');
  } else {
    for (const r of raeume) aussen.push({ kw: r.innen, art: `Split-Außengerät ${de(r.innen)} kW`, raeume: [r.id], leitung: r.leitung });
  }
  // Kältemittel: Grundfüllung ≈ 0,21 kg/kW + 0,05 kg, Nachfüllen über die vorgefüllte Länge hinaus
  let fuell = 0;
  for (const a of aussen) {
    const grundf = 0.21 * a.kw + 0.05;
    const nach = raeume.filter((r) => a.raeume.includes(r.id)).reduce((s, r) => s + Math.max(0, r.leitung - VORGEFUELLT) * (NACHFUELL[r.rohr.split(' ')[0]] || 0.02), 0);
    a.fuellung = r2(grundf + nach);
    a.nachfuellen = r2(nach);
    a.co2 = co2Aequivalent(e.kaeltemittel, a.fuellung);
    fuell += a.fuellung;
  }
  const co2Max = aussen.reduce((m, a) => (a.co2 && a.co2.t > (m?.t || -1) ? a.co2 : m), null);
  if (co2Max) hinweise.push(`${e.kaeltemittel}: größte Anlage ca. ${de(r2(Math.max(...aussen.map((a) => a.fuellung))))} kg = ${de(co2Max.t)} t CO₂-Äq. – ${dichtheitsHinweis(co2Max)}.`);
  if (aussen.some((a) => a.nachfuellen > 0)) hinweise.push(`Leitungen über ${VORGEFUELLT} m je Innengerät: Kältemittel nachfüllen (Herstellerangabe) und im Protokoll eintragen.`);
  if (KAELTEMITTEL[e.kaeltemittel] >= 150) hinweise.push('Die F-Gase-Verordnung (EU) 2024/573 schränkt Splitgeräte mit Kältemitteln hohen Treibhauspotenzials schrittweise ein (u. a. ab 2027 für Geräte bis 12 kW mit GWP ab 150, mit Ausnahmen) – Kältemittel bei der Gerätewahl prüfen. Keine Rechtsberatung.');
  hinweise.push('Arbeiten am Kältekreis (Befüllen, Öffnen, Dichtheitsprüfung) nur mit Sachkunde nach Chemikalien-Klimaschutzverordnung und zertifiziertem Betrieb. Keine Rechtsberatung.');
  // Elektro: Leistungsaufnahme Außengerät max. ≈ Kälteleistung ÷ 2,5, einphasig bis 7 kW
  for (const a of aussen) {
    a.pEl = r2(a.kw / 2.5);
    a.phasen = a.kw > 10 ? 3 : 1;
    a.strom = r1(a.phasen === 3 ? (a.pEl * 1000) / (Math.sqrt(3) * 400 * 0.95) : (a.pEl * 1000) / (230 * 0.95));
    a.sicherung = SICHERUNGEN.find((s) => s >= Math.max(10, a.strom * 1.5)) || 32;
    a.q = waehleQuerschnitt(e.zuleitung, a.strom, { netz: a.phasen === 3 ? '3' : '1', mindest: mindestQuerschnitt(a.sicherung) }).querschnitt;
  }
  const pElektrisch = r2(aussen.reduce((s, a) => s + a.pEl, 0));
  const leitungGesamt = raeume.reduce((s, r) => s + r.leitung, 0);
  return { eingabe: e, system, raeume, aussen, summeLast, summeInnen, fuellung: r2(fuell), pElektrisch, leitungGesamt, hinweise };
}

/** Stückliste fürs Angebot. */
export function klimaMaterial(k) {
  const e = k.eingabe;
  const m = [];
  if (!k.raeume.length) return m;
  const add = (bezeichnung, menge, einheit = 'Stk.') => { const x = m.find((y) => y.bezeichnung === bezeichnung); if (x) x.menge = r2(x.menge + menge); else m.push({ art: 'material', bezeichnung, einheit, menge }); };
  if (e.geraet === 'ja') {
    for (const r of k.raeume) add(`Wandgerät ${k.system === 'multi' ? 'Multisplit' : 'Split'} ${de(r.innen)} kW, ${e.kaeltemittel}`, 1);
    for (const a of k.aussen) add(`${a.art}, ${e.kaeltemittel}`, 1);
  }
  for (const r of k.raeume) {
    add(`Kältemittelleitung Kupfer gedämmt ${r.rohr} (Paar)`, Math.ceil(r.leitung + 1), 'm');
    add('Kondensatleitung 16 mm mit Gefälle', Math.ceil(r.leitung + 1), 'm');
    add('Leitungsabdeckung/Kabelkanal Klima 80 mm', Math.ceil(r.leitung), 'm');
    add('Kernbohrung/Wanddurchbruch 65 mm mit Hülse', 1);
    add('H07RN-F 4G1,5 Verbindungsleitung Innen-/Außengerät', Math.ceil(r.leitung + 2), 'm');
    if (r.pumpe) add('Kondensatpumpe', 1);
  }
  for (const a of k.aussen) {
    add(`NYM-J ${a.phasen === 3 ? 5 : 3}×${de(a.q)} mm² Zuleitung Außengerät`, Math.ceil(e.zuleitung * 1.1), 'm');
    add(`Leitungsschutzschalter ${a.phasen === 3 ? '3' : '1'}-polig C${a.sicherung} Klima`, 1);
    add('Wandkonsole Außengerät mit Schwingungsdämpfern', 1);
    add('Reparaturschalter/Trennschalter am Außengerät', 1);
  }
  const std = k.aussen.length * 5 + k.raeume.length * 4 + Math.max(0, k.leitungGesamt - k.raeume.length * 5) * 0.3;
  m.push({ art: 'arbeit', bezeichnung: 'Montage Innen- und Außengeräte, Leitungen verlegen, Kernbohrungen, Kondensat', einheit: 'Std.', menge: Math.round(std * 2) / 2 });
  m.push({ art: 'arbeit', bezeichnung: 'Druckprobe, Evakuieren, Inbetriebnahme und Protokoll (sachkundige Person)', einheit: 'Std.', menge: Math.round((1.5 * k.aussen.length + 0.5 * k.raeume.length) * 2) / 2 });
  m.push({ art: 'arbeit', bezeichnung: 'Elektroanschluss Klimaanlage: Zuleitung, Absicherung, Prüfung', einheit: 'Std.', menge: Math.round((2 + e.zuleitung / 10) * k.aussen.length * 2) / 2 });
  return m;
}

export function mitKlimaPositionen(positionen = [], k, { preise = {}, stundensatz = 0, id = (i) => `kl${i}` } = {}) {
  const neu = klimaMaterial(k).map((x, i) => ({ id: id(i), ...x, beschreibung: 'Klimaplanung', einzelpreis: x.art === 'arbeit' ? Number(stundensatz) || 0 : Number(preise[x.bezeichnung]) || 0, quelle: 'Klimaplaner', klAus: true }));
  const rest = positionen.filter((p) => !p.klAus);
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...neu] : [...rest.slice(0, nl), ...neu, ...rest.slice(nl)];
}

/** Räume aus dem Leitungsbedarf als Vorschlag (Wohn-, Schlaf-, Arbeits-, Kinderzimmer). */
export function klimaRaeumeAusLb(lb = {}) {
  return (lb.raeume || []).filter((r) => /wohn|schlaf|kind|arbeit|büro|buero|gäste|gaeste|zimmer/i.test(r.name) && !/bad|wc|flur/i.test(r.name)).slice(0, 12).map((r) => ({
    id: `lb:${r.id}`, name: r.name, flaeche: r2(zahl(r.laenge) * zahl(r.breite)) || '', dach: Number(r.geschoss) >= 2, personen: /schlaf/i.test(r.name) ? 2 : /kind/i.test(r.name) ? 1 : 2,
  }));
}

export function klimaProtokollWerte(k) {
  return {
    'anlage.art': k.system === 'multi' ? 'Multi-Split' : 'Split',
    'anlage.leistung': String(r1(k.aussen.reduce((s, a) => s + a.kw, 0))),
    'anlage.kaeltemittel': k.eingabe.kaeltemittel,
    'anlage.fuellmenge': de(r2(k.aussen.reduce((s, a) => s + a.fuellung - a.nachfuellen, 0))),
    'anlage.nachfuell': de(r2(k.aussen.reduce((s, a) => s + a.nachfuellen, 0))),
    'anlage.leitung': String(Math.max(...k.raeume.map((r) => r.leitung), 0)),
    'anlage.innen': k.raeume.map((r) => `${r.name}: ${de(r.innen)} kW`).join('\n'),
  };
}
