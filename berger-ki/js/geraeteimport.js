// Prüftechnik (Crafturio Runde 30): Geräteliste und Messwerte aus CSV
// übernehmen, Kalibrierung des Messgeräts prüfen, Reparaturangebot aus den
// Mängeln, Prüfkosten für Sammelprüfungen kalkulieren.
//
// Grundsätze:
// - Es werden nur Werte übernommen, die in der Datei stehen. Nichts wird
//   geschätzt oder ergänzt; unlesbare Werte bleiben leer und werden gemeldet.
// - Der Import setzt kein Urteil und schließt keine Prüfung ab. Bewertung und
//   Unterschrift bleiben bei der prüfenden Elektrofachkraft.
// - Generischer CSV-Import: Herstellerformate sind nicht fest hinterlegt.
// Reine Logik ohne DOM (tests/geraeteimport.test.mjs).

import { leseTabelle } from './csvimport.js';
import { neuesGeraet, bewerteGeraetepruefung, SCHUTZKLASSEN } from './geraete.js';
import { zahl } from './pruefung.js';

export const IMPORT_HINWEIS = 'Generischer CSV-Import: Die Spalten werden über ihre Namen erkannt. '
  + 'Die Software vieler Prüfgeräte-Hersteller (z. B. Metrel, Gossen Metrawatt, Fluke, Benning, HT Instruments, Beha-Amprobe) '
  + 'kann Prüfdaten als CSV oder Excel ausgeben. Die genauen Formate sind hier nicht hinterlegt und nicht mit Originaldateien getestet – '
  + 'bitte die Vorschau prüfen. Übernommen werden nur Werte aus der Datei; das Urteil trifft die Elektrofachkraft.';

export const MAX_IMPORT = 2000;

// Feld, Anzeigename, Erkennung über den Spaltennamen. Reihenfolge zählt (Serien-Nr. vor Nr.).
export const G_SPALTEN = [
  ['seriennr', 'Serien-Nr.', /(serien|serial|s\/n\b|^sn\b)/i],
  ['nr', 'Inventar-Nr.', /(inventar|^inv\b|ident|kennung|barcode|qr|geräte?-?nr|geraete?-?nr|^id\b|^nr\b|^nummer|asset)/i],
  ['bezeichnung', 'Bezeichnung', /(bezeichnung|beschreibung|^gerät$|^geraet$|gerätename|geraetename|^name$|objekt|description)/i],
  ['hersteller', 'Hersteller', /(hersteller|fabrikat|marke|manufacturer)/i],
  ['typ', 'Typ', /(^typ|gerätetyp|geraetetyp|modell|model|type)/i],
  ['standort', 'Standort', /(standort|raum|abteilung|location|gebäude|gebaeude|^ort$)/i],
  ['schutzklasse', 'Schutzklasse', /(schutzklasse|^sk$|protection ?class|^klasse$)/i],
  ['laenge', 'Leitungslänge', /(länge|laenge|leitungs|length)/i],
  ['rpe', 'RPE (Ω)', /(^r[\s_-]?pe\b|r[\s_-]?sl\b|schutzleiterwiderstand|schutzleiter-widerstand|protective conductor resistance)/i],
  ['riso', 'Riso (MΩ)', /(^r[\s_-]?iso|isolationswiderstand|isolation|insulation)/i],
  ['ipe', 'IPE (mA)', /(^i[\s_-]?pe\b|i[\s_-]?sl\b|schutzleiterstrom|ersatzableitstrom|differenzstrom|protective conductor current)/i],
  ['ib', 'IB (mA)', /(^i[\s_-]?b\b|berührungsstrom|beruehrungsstrom|touch current|contact current)/i],
  ['datum', 'Prüfdatum', /(datum|date)/i],
];
const MESS = ['rpe', 'riso', 'ipe', 'ib'];
const STAMM = ['nr', 'bezeichnung', 'hersteller', 'typ', 'seriennr', 'standort', 'schutzklasse', 'laenge'];
// Grundeinheit je Messgröße und Umrechnung anderer Einheiten
const EINHEIT = {
  rpe: { basis: 'Ω', faktor: { mω: 0.001, ω: 1, ohm: 1 } },
  riso: { basis: 'MΩ', faktor: { ω: 0.000001, kω: 0.001, mω_gross: 1, gω: 1000 } },
  ipe: { basis: 'mA', faktor: { µa: 0.001, ua: 0.001, ma: 1, a: 1000 } },
  ib: { basis: 'mA', faktor: { µa: 0.001, ua: 0.001, ma: 1, a: 1000 } },
};

const text = (v, max = 120) => String(v ?? '').trim().slice(0, max);

/** Spalten zuordnen: { feld: index } über die Spaltennamen. */
export function geraeteSpalten(kopf = []) {
  const zu = {};
  kopf.forEach((k, i) => {
    const name = String(k || '').trim();
    if (!name) return;
    const treffer = G_SPALTEN.find(([feld, , re]) => !(feld in zu) && re.test(name));
    if (treffer) zu[treffer[0]] = i;
  });
  return zu;
}

/** Einheit aus Zelle oder Spaltenkopf lesen. */
function einheitVon(s) {
  const t = String(s || '');
  if (/GΩ|Gohm/i.test(t)) return 'gω';
  if (/MΩ|M[oO]hm/.test(t)) return 'mω_gross';
  if (/mΩ|m[oO]hm/.test(t)) return 'mω';
  if (/kΩ|kohm/i.test(t)) return 'kω';
  if (/µA|uA/.test(t)) return 'µa';
  if (/mA/i.test(t)) return 'ma';
  if (/(^|[\d\s])A\b/.test(t)) return 'a';
  if (/Ω|ohm/i.test(t)) return 'ω';
  return '';
}

/**
 * Messwert normalisieren: Zahl in der Grundeinheit des Felds als Text
 * (Dezimalkomma), Vergleichszeichen (<, >) bleiben erhalten.
 * Gibt { wert } oder { fehler } zurück; leer → { wert: '' }.
 */
export function messwert(feld, roh, kopf = '') {
  const s = String(roh ?? '').trim();
  if (!s || /^(-|–|n\/a|na|---)$/i.test(s)) return { wert: '' };
  const zeichen = (/^[<>≤≥]/.exec(s) || [''])[0];
  const zahlTeil = s.replace(/^[<>≤≥]\s*/, '').replace(/[^\d,.\-+eE]/g, '');
  const n = zahl(zahlTeil);
  if (n === null) return { fehler: `„${s}“ ist kein Messwert` };
  if (n < 0) return { fehler: `„${s}“: negativer Messwert` };
  const e = einheitVon(s.replace(/[\d\s,.<>≤≥+-]/g, '') ? s : '') || einheitVon(kopf);
  const def = EINHEIT[feld];
  let f = 1;
  if (e) {
    // MΩ ist bei Riso die Grundeinheit; bei RPE wäre MΩ unplausibel
    const schluessel = feld === 'riso' && e === 'mω_gross' ? 'mω_gross' : e;
    if (!(schluessel in def.faktor)) return { fehler: `„${s}“: Einheit passt nicht zu ${def.basis}` };
    f = def.faktor[schluessel];
  }
  const w = Math.round(n * f * 10000) / 10000;
  return { wert: `${zeichen === '≤' ? '<' : zeichen === '≥' ? '>' : zeichen}${String(w).replace('.', ',')}` };
}

function schutzklasse(v) {
  const s = String(v || '').trim().toUpperCase().replace(/^SK\s*/, '');
  const m = { 1: 'I', 2: 'II', 3: 'III', I: 'I', II: 'II', III: 'III' };
  return m[s] && SCHUTZKLASSEN.includes(m[s]) ? m[s] : '';
}

function datumIso(v) {
  const s = String(v || '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/.exec(s);
  if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}

/** Eine CSV-Zeile → { stamm, mess, datum, fehler[] }. */
function zeileLesen(z, zu, kopf) {
  const roh = (f) => (f in zu ? z[zu[f]] : '');
  const stamm = {};
  for (const f of STAMM) {
    if (!(f in zu)) continue;
    if (f === 'schutzklasse') { const sk = schutzklasse(roh(f)); if (sk) stamm.schutzklasse = sk; continue; }
    if (f === 'laenge') { const l = zahl(String(roh(f)).replace(/m$/i, '')); if (l !== null && l >= 0) stamm.laenge = String(l).replace('.', ','); continue; }
    const t = text(roh(f));
    if (t) stamm[f] = t;
  }
  const mess = {};
  const fehler = [];
  for (const f of MESS) {
    if (!(f in zu)) continue;
    const r = messwert(f, roh(f), kopf[zu[f]]);
    if (r.fehler) fehler.push(r.fehler);
    else if (r.wert !== '') mess[f] = r.wert;
  }
  return { stamm, mess, datum: datumIso(roh('datum')), fehler };
}

const schluessel = (g) => ({ nr: String(g.nr || '').trim().toLowerCase(), sn: String(g.seriennr || '').trim().toLowerCase() });

/** Passendes Gerät in der Liste: zuerst Inventar-Nr., dann Serien-Nr. */
function finde(geraete, stamm) {
  const nr = String(stamm.nr || '').trim().toLowerCase();
  const sn = String(stamm.seriennr || '').trim().toLowerCase();
  if (nr) { const g = geraete.find((x) => schluessel(x).nr === nr); if (g) return g; }
  if (sn) { const g = geraete.find((x) => schluessel(x).sn === sn); if (g) return g; }
  return null;
}

/**
 * Vorschau eines Imports in eine Geräteprüfung.
 * art: 'liste' (Geräteliste: neue Geräte anlegen, Stammdaten ergänzen)
 *    | 'messwerte' (nur Messwerte zu vorhandenen Geräten).
 * Gibt { zuordnung, neu[], aktualisiert[], unbekannt[], fehler[], ohneSchluessel } zurück.
 */
export function importVorschau(csvText, gp, { art = 'liste' } = {}) {
  const { kopf, zeilen } = leseTabelle(csvText);
  if (zeilen.length > MAX_IMPORT) throw new Error(`Höchstens ${MAX_IMPORT} Zeilen je Import.`);
  const zu = geraeteSpalten(kopf);
  if (!('nr' in zu) && !('seriennr' in zu) && !(art === 'liste' && 'bezeichnung' in zu)) {
    throw new Error('Keine Spalte für Inventar-Nr., Serien-Nr. oder Bezeichnung erkannt.');
  }
  if (art === 'messwerte' && !MESS.some((f) => f in zu)) throw new Error('Keine Messwert-Spalte erkannt (RPE, Riso, IPE, IB).');
  const geraete = gp?.geraete || [];
  const neu = []; const aktualisiert = []; const unbekannt = []; const fehler = [];
  let ohneSchluessel = 0;
  const gesehen = new Set();
  zeilen.forEach((z, i) => {
    if (!z.some((c) => String(c || '').trim())) return;
    const zeile = i + 2;
    const r = zeileLesen(z, zu, kopf);
    r.fehler.forEach((f) => fehler.push({ zeile, text: f }));
    const key = `${String(r.stamm.nr || '').toLowerCase()}|${String(r.stamm.seriennr || '').toLowerCase()}`;
    if (key !== '|' && gesehen.has(key)) { fehler.push({ zeile, text: 'Gerät steht doppelt in der Datei – Zeile übersprungen' }); return; }
    gesehen.add(key);
    const g = finde(geraete, r.stamm);
    if (g) { aktualisiert.push({ zeile, id: g.id, stamm: r.stamm, mess: r.mess, datum: r.datum }); return; }
    if (art === 'messwerte') { unbekannt.push({ zeile, nr: r.stamm.nr || '', seriennr: r.stamm.seriennr || '' }); return; }
    if (!r.stamm.nr && !r.stamm.seriennr) ohneSchluessel += 1;
    if (!r.stamm.bezeichnung && !r.stamm.nr && !r.stamm.seriennr) { fehler.push({ zeile, text: 'Zeile ohne Nr., Serien-Nr. und Bezeichnung übersprungen' }); return; }
    neu.push({ zeile, stamm: r.stamm, mess: r.mess, datum: r.datum });
  });
  return { zuordnung: zu, neu, aktualisiert, unbekannt, fehler, ohneSchluessel };
}

/**
 * Vorschau anwenden. Messwerte überschreiben nur, wenn die Datei einen Wert
 * hat; Stammdaten werden nur ergänzt (leere Felder), nie überschrieben.
 * Urteil, Sicht- und Funktionsprüfung bleiben unberührt.
 */
export function importAnwenden(gp, vorschau, { idFn, quelle = '' } = {}) {
  if (gp?.abgeschlossen) throw new Error('Die Prüfung ist abgeschlossen. Zum Importieren erst wieder öffnen.');
  const marke = quelle ? { messQuelle: text(quelle, 80) } : {};
  const nach = new Map(vorschau.aktualisiert.map((x) => [x.id, x]));
  const geraete = (gp.geraete || []).map((g) => {
    const x = nach.get(g.id);
    if (!x) return g;
    const ergaenzt = Object.fromEntries(Object.entries(x.stamm).filter(([k]) => !String(g[k] ?? '').trim()));
    return { ...g, ...ergaenzt, ...x.mess, ...(Object.keys(x.mess).length ? marke : {}) };
  });
  const intervall = gp.geraete?.[0]?.intervall || 12;
  for (const x of vorschau.neu) {
    geraete.push({ ...neuesGeraet({ ...x.stamm, intervall }, idFn), ...x.mess, ...(Object.keys(x.mess).length ? marke : {}) });
  }
  return { ...gp, geraete };
}

/** Kalibrierung des Messgeräts zum Prüfdatum: { ok, text }. */
export function kalibrierHinweis(gp) {
  if (!gp?.messgeraet && !gp?.kalibriertBis) return { ok: false, text: 'Messgerät und Kalibrierdatum fehlen im Protokoll.' };
  if (!gp.kalibriertBis) return { ok: false, text: 'Kalibrierdatum des Messgeräts fehlt.' };
  if (gp.datum && gp.kalibriertBis < gp.datum) return { ok: false, text: `Kalibrierung des Messgeräts ist am Prüfdatum abgelaufen (${gp.kalibriertBis.split('-').reverse().join('.')}).` };
  return { ok: true, text: '' };
}

/**
 * Mängelliste: Geräte mit Ergebnis „nicht bestanden“ mit den Gründen.
 */
export function maengelListe(gp) {
  return bewerteGeraetepruefung(gp).geraete.filter(({ b }) => b.status === 'mangel').map(({ g, b }) => ({
    id: g.id, nr: g.nr, bezeichnung: g.bezeichnung || 'Gerät', standort: g.standort,
    gruende: [...b.meldungen.filter((m) => m.art === 'mangel').map((m) => m.text), g.bemerkung].filter(Boolean),
  }));
}

/**
 * Positionen für ein Reparaturangebot: je mangelhaftem Gerät eine Position
 * „Instandsetzung“ und die Prüfung nach Instandsetzung. Preise kommen vom
 * Betrieb; ohne Preis bleibt er 0 und muss im Angebot gesetzt werden.
 */
export function reparaturPositionen(gp, { preisPruefung = 0, neueId = () => '' } = {}) {
  const liste = maengelListe(gp);
  if (!liste.length) throw new Error('Keine Geräte mit Mangel.');
  const pp = Number(String(preisPruefung ?? '').replace(',', '.')) || 0;
  const pos = liste.map((m) => ({
    id: neueId(), art: 'arbeit', einheit: 'Stk.', menge: 1, einzelpreis: 0,
    bezeichnung: `Instandsetzung ${m.nr ? `${m.nr} · ` : ''}${m.bezeichnung}`,
    beschreibung: [m.standort ? `Standort: ${m.standort}` : '', m.gruende.length ? `Befund: ${m.gruende.join('; ')}` : ''].filter(Boolean).join('. '),
  }));
  pos.push({
    id: neueId(), art: 'arbeit', einheit: 'Stk.', menge: liste.length, einzelpreis: pp,
    bezeichnung: 'Prüfung nach Instandsetzung (DIN EN 50678 / VDE 0701)', beschreibung: 'Je instand gesetztem Gerät inkl. Protokoll.',
  });
  return pos;
}

/**
 * Prüfkosten einer Sammelprüfung kalkulieren.
 * { anzahl, minutenJeGeraet, stundensatz, plakettePreis, pauschale, anfahrt }
 * → { stunden, lohn, plaketten, gesamt, jeGeraet, positionen }
 */
export function pruefkosten({ anzahl, minutenJeGeraet = 6, stundensatz, plakettePreis = 0, pauschale = 0, anfahrt = 0 } = {}, { neueId = () => '' } = {}) {
  const n = Math.round(Number(anzahl));
  const min = Number(String(minutenJeGeraet).replace(',', '.'));
  const satz = Number(String(stundensatz ?? '').replace(',', '.'));
  if (!(n > 0) || n > 100000) throw new Error('Bitte die Anzahl der Geräte angeben.');
  if (!(min > 0) || min > 240) throw new Error('Bitte die Minuten je Gerät angeben (1–240).');
  if (!(satz > 0)) throw new Error('Bitte den Stundensatz angeben.');
  const zahlOder0 = (v) => Number(String(v ?? '').replace(',', '.')) || 0;
  const pl = zahlOder0(plakettePreis); const pa = zahlOder0(pauschale); const an = zahlOder0(anfahrt);
  const stunden = Math.round((n * min / 60) * 100) / 100;
  const jeGeraet = Math.round((min / 60) * satz * 100) / 100;
  const lohn = Math.round(jeGeraet * n * 100) / 100;
  const plaketten = Math.round(pl * n * 100) / 100;
  const gesamt = Math.round((lohn + plaketten + pa + an) * 100) / 100;
  const positionen = [];
  if (an > 0) positionen.push({ id: neueId(), art: 'sonstiges', einheit: 'psch.', menge: 1, einzelpreis: an, bezeichnung: 'Anfahrt', beschreibung: '' });
  if (pa > 0) positionen.push({ id: neueId(), art: 'sonstiges', einheit: 'psch.', menge: 1, einzelpreis: pa, bezeichnung: 'Einrichten Prüfplatz, Geräteliste und Protokoll', beschreibung: '' });
  positionen.push({
    id: neueId(), art: 'arbeit', einheit: 'Stk.', menge: n, einzelpreis: jeGeraet,
    bezeichnung: 'Prüfung ortsveränderlicher elektrischer Geräte (DGUV V3, DIN EN 50699 / VDE 0702)',
    beschreibung: `Sichtprüfung, Messung und Funktionsprüfung je Gerät inkl. Protokoll (kalkuliert mit ${String(min).replace('.', ',')} Min. je Gerät).`,
  });
  if (pl > 0) positionen.push({ id: neueId(), art: 'material', einheit: 'Stk.', menge: n, einzelpreis: pl, bezeichnung: 'Prüfplakette', beschreibung: '' });
  return { stunden, lohn, plaketten, gesamt, jeGeraet, positionen };
}
