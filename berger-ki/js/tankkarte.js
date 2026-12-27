// Tank-/Ladekarten-Import: CSV der Tankkarte (DKV, UTA, Shell, Aral, Ladekarte …)
// einlesen, Fahrzeug über das Kennzeichen zuordnen, doppelte Zeilen erkennen.
// Plausibilität gegen das Fahrtenbuch (getankt ohne Fahrt, mehr als der Tank
// fasst, Verbrauch je 100 km). Die Buchungen fließen in die Fahrzeugkosten je
// km. Gespeichert am Fahrzeug (inventar, f.tankbuchungen). Reine Logik
// (tests/runde20.test.mjs).

export const TANK_MAX = 600; // je Fahrzeug, älteste fallen raus
export const TANK_STANDARD_LITER = 80;
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const normKennzeichen = (s) => String(s || '').toUpperCase().replace(/[^A-ZÄÖÜ0-9]/g, '');

function zahl(v) {
  let s = String(v ?? '').trim().replace(/\s|€|EUR|l\b|kWh/gi, '');
  if (!s) return NaN;
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(',', '.');
  return Number(s);
}
function datum(v) {
  const s = String(v ?? '').trim();
  let m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/.exec(s);
  if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : '';
}
const uhrVon = (v) => { const m = /(\d{1,2}):(\d{2})/.exec(String(v ?? '')); return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''; };

/** CSV-Zeilen mit Anführungszeichen; Trennzeichen ; , oder Tab wird erkannt. */
export function csvZeilen(text) {
  const t = String(text || '').replace(/^\uFEFF/, '');
  const erste = t.split(/\r?\n/).find((z) => z.trim()) || '';
  const trenner = [';', '\t', ','].map((c) => [c, erste.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const zeilen = [];
  let feld = '';
  let zeile = [];
  let inQ = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inQ) {
      if (c === '"' && t[i + 1] === '"') { feld += '"'; i++; } else if (c === '"') inQ = false; else feld += c;
    } else if (c === '"') inQ = true;
    else if (c === trenner) { zeile.push(feld); feld = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      zeile.push(feld); feld = '';
      if (zeile.some((x) => x.trim())) zeilen.push(zeile);
      zeile = [];
    } else feld += c;
  }
  zeile.push(feld);
  if (zeile.some((x) => x.trim())) zeilen.push(zeile);
  return { trenner, zeilen };
}

const SPALTEN = {
  datum: /^(trans\w*\s*)?datum|^date|belegdatum|tankdatum|lieferdatum/i,
  uhr: /uhrzeit|^zeit$|^time/i,
  kennzeichen: /kennzeichen|kfz|licen[cs]e|fahrzeug/i,
  produkt: /produkt|warenart|kraftstoff|artikel|leistung|sorte|product/i,
  menge: /menge|liter|^kwh|quantity|volume/i,
  brutto: /brutto|bruttobetrag|gesamt|betrag|amount|summe/i,
  netto: /netto/i,
  km: /km[-\s]?stand|kilometer|odometer|tachostand|^km$/i,
  station: /station|tankstelle|ort|standort|location|akzeptanzstelle/i,
  karte: /karte|card/i,
};

/** Kopfzeile zuordnen: welcher Index ist welches Feld? */
export function spaltenErkennen(kopf = []) {
  const map = {};
  kopf.forEach((h, i) => {
    const n = String(h || '').trim();
    for (const [k, re] of Object.entries(SPALTEN)) {
      if (map[k] !== undefined) continue;
      if (k === 'brutto' && /netto/i.test(n)) continue;
      if (k === 'datum' && /uhr|zeit/i.test(n) && !/datum/i.test(n)) continue;
      if (k === 'kennzeichen' && /karte|card/i.test(n)) continue;
      if (re.test(n)) { map[k] = i; break; }
    }
  });
  return map;
}

/**
 * CSV → Buchungen je Fahrzeug.
 * → { buchungen: [{ fahrzeugId, kennzeichen, datum, uhr, produkt, menge, einheit, brutto, netto, km, station, schluessel }], ohneFahrzeug: [kennzeichen], fehler: [zeile], spalten }
 */
export function tankCsvLesen(text, { fahrzeuge = [], steuersatz = 19 } = {}) {
  const { zeilen } = csvZeilen(text);
  const kopfIdx = zeilen.findIndex((z) => { const s = spaltenErkennen(z); return s.datum !== undefined && (s.brutto !== undefined || s.netto !== undefined); });
  if (kopfIdx < 0) throw new Error('Keine Kopfzeile mit Datum und Betrag gefunden – bitte die CSV der Tankkarte mit Spaltenüberschriften exportieren.');
  const sp = spaltenErkennen(zeilen[kopfIdx]);
  const fz = new Map(fahrzeuge.filter((f) => f.kennzeichen).map((f) => [normKennzeichen(f.kennzeichen), f]));
  const buchungen = [];
  const ohne = new Set();
  const fehler = [];
  for (let i = kopfIdx + 1; i < zeilen.length; i++) {
    const z = zeilen[i];
    const w = (k) => (sp[k] === undefined ? '' : String(z[sp[k]] ?? '').trim());
    const d = datum(w('datum'));
    let brutto = zahl(w('brutto'));
    let netto = zahl(w('netto'));
    if (!d || (!Number.isFinite(brutto) && !Number.isFinite(netto))) { if (z.some((x) => String(x).trim())) fehler.push(i + 1); continue; }
    if (!Number.isFinite(netto)) netto = brutto / (1 + steuersatz / 100);
    if (!Number.isFinite(brutto)) brutto = netto * (1 + steuersatz / 100);
    const kz = normKennzeichen(w('kennzeichen'));
    const f = fz.get(kz);
    if (!f) { ohne.add(w('kennzeichen') || '(ohne Kennzeichen)'); continue; }
    const produkt = w('produkt').slice(0, 60);
    const menge = zahl(w('menge'));
    const einheit = /strom|laden|kwh|ac\b|dc\b|hpc/i.test(`${produkt} ${zeilen[kopfIdx][sp.menge] || ''}`) ? 'kWh' : 'l';
    const km = zahl(w('km'));
    const uhr = uhrVon(w('uhr') || w('datum'));
    const b = { fahrzeugId: f.id, kennzeichen: f.kennzeichen, datum: d, uhr, produkt, menge: Number.isFinite(menge) ? Math.round(menge * 100) / 100 : 0, einheit, brutto: cent(brutto), netto: cent(netto), km: Number.isFinite(km) && km > 0 ? Math.round(km) : 0, station: w('station').slice(0, 80) };
    b.schluessel = [b.kennzeichen && normKennzeichen(b.kennzeichen), b.datum, b.uhr, b.menge, b.brutto].join('|');
    buchungen.push(b);
  }
  return { buchungen, ohneFahrzeug: [...ohne], fehler, spalten: sp };
}

/** Neue Buchungen an das Fahrzeug hängen; schon vorhandene (gleicher Schlüssel) werden übersprungen. */
export function tankbuchungenUebernehmen(fahrzeug, buchungen = [], { importId = '' } = {}) {
  const alt = fahrzeug.tankbuchungen || [];
  const da = new Set(alt.map((b) => b.schluessel));
  const neu = [];
  for (const b of buchungen) {
    if (b.fahrzeugId !== fahrzeug.id || da.has(b.schluessel)) continue;
    da.add(b.schluessel);
    const { fahrzeugId, kennzeichen, ...rest } = b;
    neu.push({ ...rest, importId });
  }
  const alle = [...alt, ...neu].sort((a, b) => `${a.datum}${a.uhr}`.localeCompare(`${b.datum}${b.uhr}`)).slice(-TANK_MAX);
  return { fahrzeug: { ...fahrzeug, tankbuchungen: alle }, neu: neu.length, doppelt: buchungen.filter((b) => b.fahrzeugId === fahrzeug.id).length - neu.length };
}

/** Tankkosten netto im Zeitraum (für die Fahrzeugkosten je km). */
export function tankSumme(fahrzeug, { von = '0000-01-01', bis = '9999-12-31' } = {}) {
  const l = (fahrzeug?.tankbuchungen || []).filter((b) => b.datum >= von && b.datum <= bis);
  return { netto: cent(l.reduce((n, b) => n + (b.netto || 0), 0)), brutto: cent(l.reduce((n, b) => n + (b.brutto || 0), 0)), liter: Math.round(l.filter((b) => b.einheit === 'l').reduce((n, b) => n + (b.menge || 0), 0) * 10) / 10, kwh: Math.round(l.filter((b) => b.einheit === 'kWh').reduce((n, b) => n + (b.menge || 0), 0) * 10) / 10, anzahl: l.length };
}

const plusTage = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/**
 * Plausibilität gegen das Fahrtenbuch.
 * → { auffaellig: [{ b, gruende: [] }], verbrauch: l/100 km | null, km, liter }
 */
export function tankPlausibel(fahrzeug, fahrten = [], { von = '0000-01-01', bis = '9999-12-31' } = {}) {
  const eigene = fahrten.filter((f) => !f.storniert && !f._geloescht && f.fahrzeugId === fahrzeug.id);
  const tage = new Set(eigene.map((f) => f.datum));
  const tank = Number(fahrzeug.tankLiter) > 0 ? Number(fahrzeug.tankLiter) : TANK_STANDARD_LITER;
  const auffaellig = [];
  const liste = (fahrzeug.tankbuchungen || []).filter((b) => b.datum >= von && b.datum <= bis);
  for (const b of liste) {
    const g = [];
    if (eigene.length && !tage.has(b.datum) && !tage.has(plusTage(b.datum, -1)) && !tage.has(plusTage(b.datum, 1))) g.push('getankt ohne Fahrt im Fahrtenbuch (±1 Tag)');
    if (b.einheit === 'l' && b.menge > tank * 1.05) g.push(`${String(b.menge).replace('.', ',')} l – mehr als der Tank fasst (${tank} l)`);
    const wd = new Date(`${b.datum}T12:00:00Z`).getUTCDay();
    if (wd === 0 || wd === 6) g.push(wd === 0 ? 'am Sonntag' : 'am Samstag');
    if (b.km) {
      const vorher = eigene.filter((f) => f.datum <= b.datum).sort((x, y) => (Number(y.kmEnde) || 0) - (Number(x.kmEnde) || 0))[0];
      if (vorher && Number(vorher.kmEnde) && Math.abs(b.km - Number(vorher.kmEnde)) > 300) g.push(`km-Stand ${b.km.toLocaleString('de-DE')} passt nicht zum Fahrtenbuch (${Number(vorher.kmEnde).toLocaleString('de-DE')})`);
    }
    if (g.length) auffaellig.push({ b, gruende: g });
  }
  const km = eigene.filter((f) => f.datum >= von && f.datum <= bis).reduce((n, f) => n + (Number(f.km) || 0), 0);
  const liter = liste.filter((b) => b.einheit === 'l').reduce((n, b) => n + (b.menge || 0), 0);
  const kwh = liste.filter((b) => b.einheit === 'kWh').reduce((n, b) => n + (b.menge || 0), 0);
  const verbrauch = km >= 100 && liter > 0 ? Math.round((liter / km) * 1000) / 10 : null;
  const verbrauchKwh = km >= 100 && kwh > 0 ? Math.round((kwh / km) * 1000) / 10 : null;
  const hinweis = verbrauch !== null && (verbrauch < 3 || verbrauch > 20) ? `Verbrauch ${String(verbrauch).replace('.', ',')} l/100 km ist ungewöhnlich – fehlen Fahrten im Fahrtenbuch oder Tankbuchungen?` : '';
  return { auffaellig, verbrauch, verbrauchKwh, km, liter: Math.round(liter * 10) / 10, kwh: Math.round(kwh * 10) / 10, hinweis };
}
