// Rahmenverträge mit Abrufaufträgen (Hausverwaltungen, Gewerbe, Kommunen):
// feste Preise und Stundensatz, Laufzeit, Höchstbetrag. Jeder Abruf wird ein
// eigener Auftrag mit Abrufnummer (p.rahmen). Verbrauch und Restbudget aus
// den Aufträgen, Warnung ab 80 %. Gespeichert am Kunden (kunde.rahmenvertraege).
// Reine Logik (tests/runde23.test.mjs).

import { summen } from './logik.js';

export const RV_HINWEIS = 'Verbrauch aus den Abrufaufträgen: Rechnung, sonst Angebot bzw. Kalkulation (netto). Mengen- und Preisänderungen im Abruf gehen nur mit Zustimmung des Kunden über den Rahmenvertrag hinaus.';
export const RV_WARN = 80;
export const RV_MAX_PREISE = 200;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const iso = (v) => (ISO.test(String(v || '')) ? String(v) : '');
const txt = (v, n = 120) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const zahl = (v) => { const s = String(v ?? '').trim().replace(/\s|€/g, ''); const n = Number(s.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; };
const tageZw = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

/** Preisliste aus Text: je Zeile „Bezeichnung; Einheit; Preis netto“. */
export function preiseAusText(text, { idVon = (i) => `rp${i}` } = {}) {
  return String(text || '').split(/\r?\n/).map((z) => z.trim()).filter(Boolean).slice(0, RV_MAX_PREISE).map((z, i) => {
    const teile = z.split(/\s*[;|\t]\s*/);
    const preis = zahl(teile.at(-1));
    const einheit = teile.length >= 3 ? txt(teile[teile.length - 2], 12) : 'Stk.';
    return { id: idVon(i), bezeichnung: txt(teile[0], 160), einheit: einheit || 'Stk.', preis };
  }).filter((p) => p.bezeichnung && p.preis > 0);
}
export const preiseText = (l = []) => l.map((p) => `${p.bezeichnung}; ${p.einheit}; ${String(p.preis).replace('.', ',')}`).join('\n');

/** Rahmenvertrag aus dem Formular. */
export function rahmenAusEingabe(d = {}, { id, alt = {} } = {}) {
  const titel = txt(d.titel, 120);
  if (!titel) throw new Error('Bitte einen Titel angeben (z. B. „Elektro-Instandhaltung 2026“).');
  const von = iso(d.von);
  const bis = iso(d.bis);
  if (von && bis && bis < von) throw new Error('Das Vertragsende liegt vor dem Beginn.');
  return {
    ...alt, id: String(alt.id || id || ''), titel, nummer: txt(d.nummer, 40), von, bis,
    budget: zahl(d.budget), stundensatz: zahl(d.stundensatz), anfahrt: zahl(d.anfahrt),
    preise: 'preise' in d ? preiseAusText(d.preise, { idVon: (i) => `${id || alt.id || 'rv'}-${i}` }) : (alt.preise || []),
    abrufNrPflicht: !!d.abrufNrPflicht, monatsrechnung: !!d.monatsrechnung, ansprechpartner: txt(d.ansprechpartner, 80), notiz: txt(d.notiz, 500),
    aktiv: d.aktiv === undefined ? alt.aktiv !== false : !!d.aktiv,
  };
}

/** Am Kunden speichern. */
export function rahmenSpeichern(kunde, rv) {
  return { ...kunde, rahmenvertraege: [...(kunde.rahmenvertraege || []).filter((x) => x.id !== rv.id), rv] };
}

/** Netto eines Abrufs: Rechnung, sonst Angebot/Kalkulation. */
export function abrufNetto(p) {
  const pos = p.rechnung?.positionen || p.ergebnis?.positionen || [];
  const satz = p.rechnung?.steuersatz ?? p.steuersatz ?? 19;
  return summen(pos, { steuersatz: satz }).netto;
}

/** Abrufe und Verbrauch. → { abrufe: [{ p, netto }], verbraucht, rest, anteil, warn, ueber } */
export function rahmenVerbrauch(rv, projekte = []) {
  const abrufe = projekte.filter((p) => p && !p._geloescht && p.rahmen?.id === rv.id && p.status !== 'abgelehnt')
    .map((p) => ({ p, netto: abrufNetto(p) })).sort((a, b) => String(a.p.rahmen.abrufDatum || '').localeCompare(String(b.p.rahmen.abrufDatum || '')));
  const verbraucht = Math.round(abrufe.reduce((n, a) => n + a.netto, 0) * 100) / 100;
  const budget = Number(rv.budget) || 0;
  const anteil = budget ? Math.round((verbraucht / budget) * 100) : 0;
  return { abrufe, verbraucht, rest: budget ? Math.round((budget - verbraucht) * 100) / 100 : null, anteil, warn: !!budget && anteil >= RV_WARN, ueber: !!budget && verbraucht > budget };
}

/** 'aktiv' | 'laeuftAb' (≤ 60 Tage) | 'abgelaufen' | 'beginnt' | 'inaktiv' */
export function rahmenStatus(rv, heute) {
  if (rv.aktiv === false) return 'inaktiv';
  if (rv.von && heute < rv.von) return 'beginnt';
  if (rv.bis && heute > rv.bis) return 'abgelaufen';
  if (rv.bis && tageZw(heute, rv.bis) <= 60) return 'laeuftAb';
  return 'aktiv';
}
export const RV_STATUS = { aktiv: '✓ aktiv', laeuftAb: '⚠ läuft bald aus', abgelaufen: '⛔ abgelaufen', beginnt: 'beginnt später', inaktiv: 'beendet' };

/** Nächste Abrufnummer: Vertrags-Nr. (oder RV) + -A001 … */
export function naechsteAbrufNr(rv, projekte = []) {
  const n = projekte.filter((p) => p?.rahmen?.id === rv.id).length + 1;
  return `${rv.nummer || 'RV'}-A${String(n).padStart(3, '0')}`;
}

/** Felder für einen neuen Abruf-Auftrag. */
export function abrufFelder(rv, kunde, { abrufNr = '', besteller = '', ort = '', heute, projekte = [] } = {}) {
  if (rahmenStatus(rv, heute) === 'abgelaufen') throw new Error('Der Rahmenvertrag ist abgelaufen.');
  if (rahmenStatus(rv, heute) === 'inaktiv') throw new Error('Der Rahmenvertrag ist beendet.');
  if (rv.abrufNrPflicht && !txt(abrufNr)) throw new Error('Für diesen Vertrag ist die Abruf-/Bestellnummer des Kunden Pflicht.');
  const nr = txt(abrufNr, 40) || naechsteAbrufNr(rv, projekte);
  return {
    kundeId: kunde.id, ort: txt(ort, 160),
    rahmen: { id: rv.id, titel: rv.titel, nummer: rv.nummer || '', abrufNr: nr, abrufDatum: heute, besteller: txt(besteller, 80) },
    referenz: nr,
  };
}

/** Position aus der Preisliste bzw. Stundensatz. */
export function rahmenPosition(rv, preisId, { id, menge = 1 } = {}) {
  const m = Math.max(0, zahl(menge)) || 1;
  if (preisId === '_stunde') {
    if (!rv.stundensatz) throw new Error('Im Vertrag ist kein Stundensatz hinterlegt.');
    return { id, art: 'arbeit', bezeichnung: `Arbeitszeit lt. Rahmenvertrag ${rv.nummer || rv.titel}`, menge: m, einheit: 'Std.', einzelpreis: rv.stundensatz, rahmen: true };
  }
  if (preisId === '_anfahrt') {
    if (!rv.anfahrt) throw new Error('Im Vertrag ist keine Anfahrtspauschale hinterlegt.');
    return { id, art: 'sonstiges', bezeichnung: 'Anfahrtspauschale lt. Rahmenvertrag', menge: m, einheit: 'psch.', einzelpreis: rv.anfahrt, rahmen: true };
  }
  const p = (rv.preise || []).find((x) => x.id === preisId);
  if (!p) throw new Error('Preis nicht gefunden.');
  return { id, art: /std/i.test(p.einheit) ? 'arbeit' : 'material', bezeichnung: p.bezeichnung, menge: m, einheit: p.einheit, einzelpreis: p.preis, rahmen: true };
}

/** Positionen eines Abrufs, die vom Vertragspreis abweichen. */
export function preisAbweichungen(rv, positionen = []) {
  const map = new Map((rv.preise || []).map((p) => [p.bezeichnung.toLowerCase(), p]));
  return positionen.filter((pos) => { const v = map.get(String(pos.bezeichnung || '').toLowerCase()); return v && Math.abs((Number(pos.einzelpreis) || 0) - v.preis) > 0.005; })
    .map((pos) => ({ pos, vertrag: map.get(String(pos.bezeichnung).toLowerCase()).preis }));
}

/** Alle Rahmenverträge mit Stand. */
export function rahmenUebersicht(kunden = [], projekte = [], heute) {
  const l = [];
  for (const k of kunden) for (const rv of k.rahmenvertraege || []) l.push({ kunde: k, rv, status: rahmenStatus(rv, heute), verbrauch: rahmenVerbrauch(rv, projekte) });
  return l.sort((a, b) => (a.status === 'inaktiv') - (b.status === 'inaktiv') || String(a.rv.bis || '9').localeCompare(String(b.rv.bis || '9')));
}

/** Aufgaben: Budget ≥ 80 %, überschritten, Vertrag läuft aus. */
export function rahmenAufgaben(uebersicht = []) {
  const l = [];
  for (const x of uebersicht) {
    if (['inaktiv', 'abgelaufen', 'beginnt'].includes(x.status)) continue;
    if (x.verbrauch.ueber) l.push({ ...x, text: `Rahmenvertrag überschritten: ${x.rv.titel} (${x.verbrauch.anteil} %)` });
    else if (x.verbrauch.warn) l.push({ ...x, text: `Rahmenvertrag zu ${x.verbrauch.anteil} % ausgeschöpft: ${x.rv.titel}` });
    if (x.status === 'laeuftAb') l.push({ ...x, text: `Rahmenvertrag läuft am ${x.rv.bis.split('-').reverse().join('.')} aus: ${x.rv.titel}` });
  }
  return l;
}
