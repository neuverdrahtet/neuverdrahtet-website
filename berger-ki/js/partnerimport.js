// Partnerimport (Runde 31): Aufträge von Auftraggebern (Hausverwaltungen,
// Herstellern, Serviceplattformen, Versicherern) aus E-Mail-Text, CSV/Excel-CSV
// oder – über die KI – aus Screenshot bzw. PDF übernehmen.
//
// Ablauf: Dokument → erkannte Felder (mit „unsicher“-Markierung) → Original und
// Felder nebeneinander → Dublettenprüfung (Auftragsnummer, Endkunde) →
// Auftraggeber und Endkunde getrennt → Vertragsregeln des Auftraggebers →
// Bestätigung durch den Benutzer → Kundendienstauftrag → Tourenvorschlag.
//
// Nichts wird ohne Bestätigung angelegt. Felder, die nur geraten sind (ohne
// Beschriftung im Dokument), sind als unsicher markiert. Reine Logik
// (tests/partnerimport.test.mjs).

import { normName, normTel, normAdresse, normMail } from './dubletten.js';
import { leseTabelle } from './csvimport.js';
import { luftlinieKm } from './tour.js';

export const PI_HINWEIS = 'Erkannte Daten bitte mit dem Original vergleichen. Unsichere Felder sind markiert. Angelegt wird erst nach deiner Bestätigung.';
export const PI_MAX_TEXT = 20000;
export const PI_MAX_ZEILEN = 500;

export const PI_FELDER = [
  ['auftragsnummer', 'Auftragsnummer des Auftraggebers'],
  ['auftraggeber', 'Auftraggeber'],
  ['endkundeName', 'Endkunde'],
  ['strasse', 'Straße (Einsatzort)'],
  ['plz', 'PLZ'],
  ['ort', 'Ort'],
  ['telefon', 'Telefon'],
  ['email', 'E-Mail'],
  ['anlage', 'Anlage / Gerät'],
  ['hersteller', 'Hersteller'],
  ['seriennr', 'Seriennummer'],
  ['fehlercode', 'Fehlercode'],
  ['beschreibung', 'Beschreibung / Störung'],
  ['leistung', 'Leistung (z. B. kleine Wartung)'],
  ['termin', 'Wunschtermin (TT.MM.JJJJ)'],
  ['zeitfenster', 'Zeitfenster'],
  ['prio', 'Priorität'],
];

const LABEL = {
  auftragsnummer: /^(auftrags?[-\s]?(nr|nummer)|auftrag\s*nr|ticket(?:[-\s]?(nr|nummer|id))?|vorgang(?:s?[-\s]?(nr|nummer))?|referenz|ref\.?\s*nr|schadens?[-\s]?(nr|nummer)|order\s*(no|id)|job[-\s]?(nr|id))\b/i,
  auftraggeber: /^(auftraggeber|im auftrag von|hausverwaltung|verwaltung|partner|plattform|versicherung|absender)\b/i,
  endkundeName: /^(endkunde|kunde|kundin|mieter(?:in)?|eigentümer(?:in)?|name|ansprechpartner(?:in)?(?: vor ort)?|kontakt(?:person)?)\b/i,
  strasse: /^(straße|strasse|str\.|adresse|anschrift|einsatzort|objekt(?:adresse)?|lieferadresse)\b/i,
  plz: /^(plz|postleitzahl)\b/i,
  ort: /^(ort|stadt|wohnort)\b/i,
  telefon: /^(telefon|tel\.?|mobil|handy|rufnummer|phone)\b/i,
  email: /^(e-?mail|mail)\b/i,
  anlage: /^(anlage|gerät|geraet|gerätetyp|modell|typ|produkt)\b/i,
  hersteller: /^(hersteller|marke|fabrikat)\b/i,
  seriennr: /^(serien[-\s]?(nr|nummer)|s\/n|sn|fabrik[-\s]?(nr|nummer))\b/i,
  fehlercode: /^(fehler[-\s]?code|fehlernummer|störcode|error(?:\s*code)?)\b/i,
  beschreibung: /^(beschreibung|störung|stoerung|problem|schaden|fehlerbild|fehlerbeschreibung|anliegen|tätigkeit|auftragsbeschreibung|leistungsbeschreibung)\b/i,
  leistung: /^(leistung|leistungsart|auftragsart|wartungsart|art)\b/i,
  termin: /^(wunschtermin|termin|datum|ausführung(?:stermin)?|fällig(?: bis)?|bis spätestens)\b/i,
  zeitfenster: /^(zeitfenster|uhrzeit|erreichbar|zeit)\b/i,
  prio: /^(priorität|prioritaet|prio|dringlichkeit)\b/i,
};

const kurz = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Datum aus „TT.MM.JJJJ“, „TT.MM.JJ“ oder „JJJJ-MM-TT“ → ISO; sonst ''. */
export function datumIso(s) {
  const t = String(s || '').trim();
  let iso = '';
  let m = /(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) iso = `${m[1]}-${m[2]}-${m[3]}`;
  else {
    m = /\b(\d{1,2})\.(\d{1,2})\.(\d{2,4})\b/.exec(t);
    if (!m) return '';
    const j = m[3].length === 2 ? `20${m[3]}` : m[3];
    iso = `${j}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  const d = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : '';
}

function prioVon(s) {
  const t = String(s || '').toLowerCase();
  if (/notdienst|notfall|sofort|ausfall|heizung aus|kein strom|wasser läuft/.test(t)) return 'notdienst';
  if (/dringend|eilig|hoch|asap|zeitnah|kurzfristig/.test(t)) return 'dringend';
  return 'normal';
}

/** Leerer Datensatz. */
const leer = () => Object.fromEntries(PI_FELDER.map(([k]) => [k, '']));

/** „Straße 1, 12345 Ort“ bzw. „12345 Ort“ in Einzelfelder trennen. */
function adresseTrennen(d) {
  if (!d.plz && d.ort) {
    const m = /^(\d{5})\s+(.+)$/.exec(d.ort);
    if (m) { d.plz = m[1]; d.ort = m[2]; }
  }
  if (!d.plz && d.strasse) {
    const m = /^(.*?),?\s*(\d{5})\s+([^,\d]+)$/.exec(d.strasse);
    if (m) { d.strasse = m[1].replace(/,\s*$/, ''); d.plz = m[2]; d.ort = d.ort || m[3].trim(); }
  }
}

/** Felder ergänzen: PLZ/Ort trennen, Datum, Priorität, Plausibilität. */
function nachbearbeiten(d, unsicher) {
  adresseTrennen(d);
  if (d.termin) {
    const iso = datumIso(d.termin);
    if (iso) d.termin = iso; else { unsicher.add('termin'); }
  }
  if (d.plz && !/^\d{5}$/.test(d.plz)) unsicher.add('plz');
  if (d.email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(d.email)) unsicher.add('email');
  if (d.telefon && normTel(d.telefon).length < 7) unsicher.add('telefon');
  d.prio = ['normal', 'dringend', 'notdienst'].includes(d.prio) ? d.prio : prioVon(`${d.prio} ${d.beschreibung}`);
  if (!d.beschreibung) unsicher.add('beschreibung');
  return d;
}

/**
 * Liest einen Auftrag aus Text (E-Mail, kopierte Webseite, Fax-Text).
 * Beschriftete Zeilen („Auftragsnummer: …“) gelten als sicher; was nur über
 * Muster gefunden wird (PLZ, Telefon, E-Mail im Fließtext), als unsicher.
 */
export function auftragAusText(text, { auftraggeber = '' } = {}) {
  const roh = String(text || '').slice(0, PI_MAX_TEXT);
  if (roh.trim().length < 10) throw new Error('Bitte den Text der Auftrags-E-Mail einfügen.');
  const d = leer();
  const quelle = {};
  const unsicher = new Set();
  const zeilen = roh.split(/\r?\n/).map((z) => z.replace(/^[>\s*•-]+/, '').trim()).filter(Boolean);
  let offen = null; // mehrzeilige Beschreibung
  for (const z of zeilen) {
    const m = /^([^:]{2,40}):\s*(.*)$/.exec(z);
    const feld = m ? Object.keys(LABEL).find((k) => LABEL[k].test(m[1].trim())) : null;
    if (feld) {
      const wert = kurz(m[2], feld === 'beschreibung' ? 2000 : 200);
      if (!d[feld] && wert) { d[feld] = wert; quelle[feld] = z; }
      offen = feld === 'beschreibung' ? feld : null;
      if (feld === 'beschreibung' && !wert) offen = 'beschreibung';
      continue;
    }
    if (m && !feld) { offen = null; continue; }
    if (offen === 'beschreibung' && d.beschreibung.length < 2000) d.beschreibung = kurz(`${d.beschreibung} ${z}`, 2000);
  }
  adresseTrennen(d);
  // Muster im Fließtext (unsicher)
  const voll = zeilen.join('\n');
  const finde = (feld, re, gruppe = 0) => {
    if (d[feld]) return;
    const m = re.exec(voll);
    if (m) { d[feld] = kurz(m[gruppe]); quelle[feld] = kurz(m[0], 120); unsicher.add(feld); }
  };
  finde('email', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/);
  finde('telefon', /(?:\+49|0)[\d\s/()-]{7,}\d/);
  finde('auftragsnummer', /\b(?:Auftrag|Ticket|Vorgang|Referenz)\s*(?:Nr\.?|Nummer|#)?\s*[:#]?\s*([A-Z0-9][A-Z0-9-/]{3,})/i, 1);
  if (!d.plz) {
    const m = /([A-ZÄÖÜ][a-zäöüß.-]*(?:str\.|straße|strasse|weg|allee|platz|ring|gasse|damm|ufer|chaussee)\s*\d+\s*[a-z]?)\s*,?\s*(\d{5})\s+([A-ZÄÖÜ][a-zäöüß-]+)/.exec(voll)
      || /()\b(\d{5})\s+([A-ZÄÖÜ][a-zäöüß-]+)/.exec(voll);
    if (m) {
      if (!d.strasse && m[1]) { d.strasse = kurz(m[1]); unsicher.add('strasse'); }
      d.plz = m[2]; if (!d.ort) { d.ort = kurz(m[3]); unsicher.add('ort'); }
      unsicher.add('plz'); quelle.plz = kurz(m[0]);
    }
  }
  finde('termin', /\b\d{1,2}\.\d{1,2}\.\d{2,4}\b/);
  if (!d.beschreibung) {
    const absatz = roh.split(/\n\s*\n/).map((a) => a.trim()).find((a) => a.length > 30 && !/^([^:]{2,40}):/.test(a) && !/^(hallo|guten|sehr geehrte|mit freundlichen|viele grüße)/i.test(a));
    if (absatz) { d.beschreibung = kurz(absatz, 2000); unsicher.add('beschreibung'); }
  }
  if (!d.auftraggeber && auftraggeber) d.auftraggeber = kurz(auftraggeber, 120);
  nachbearbeiten(d, unsicher);
  return { daten: d, unsicher: [...unsicher], quelle, original: roh };
}

/** CSV/Excel-CSV: eine Zeile je Auftrag. Spalten werden über die Überschrift erkannt. */
export function auftraegeAusCsv(text, { auftraggeber = '' } = {}) {
  const { kopf, zeilen: daten } = leseTabelle(text);
  const zeilen = [kopf, ...daten];
  const zu = {};
  kopf.forEach((k, i) => {
    const feld = Object.keys(LABEL).find((f) => !(f in zu) && LABEL[f].test(k));
    if (feld) zu[feld] = i;
  });
  if (!('beschreibung' in zu) && !('auftragsnummer' in zu)) throw new Error('Keine Spalte für Auftragsnummer oder Beschreibung erkannt.');
  const fehler = [];
  const liste = [];
  zeilen.slice(1, PI_MAX_ZEILEN + 1).forEach((z, i) => {
    if (!z.some((v) => String(v || '').trim())) return;
    const d = leer();
    for (const [f, idx] of Object.entries(zu)) d[f] = kurz(z[idx], f === 'beschreibung' ? 2000 : 200);
    if (!d.auftraggeber && auftraggeber) d.auftraggeber = kurz(auftraggeber, 120);
    const unsicher = new Set();
    nachbearbeiten(d, unsicher);
    liste.push({ daten: d, unsicher: [...unsicher], quelle: {}, original: kopf.map((k, j) => `${k}: ${z[j] ?? ''}`).join('\n'), zeile: i + 2 });
  });
  if (zeilen.length - 1 > PI_MAX_ZEILEN) fehler.push(`Nur die ersten ${PI_MAX_ZEILEN} Zeilen werden übernommen.`);
  return { auftraege: liste, zuordnung: zu, fehler };
}

/** KI-Ergebnis (Worker /api/auftrag) in denselben Datensatz bringen. */
export function auftragAusKi(r = {}, { auftraggeber = '' } = {}) {
  const d = leer();
  for (const [k] of PI_FELDER) d[k] = kurz(r[k], k === 'beschreibung' ? 2000 : 200);
  if (!d.auftraggeber && auftraggeber) d.auftraggeber = kurz(auftraggeber, 120);
  const unsicher = new Set((Array.isArray(r.unsicher) ? r.unsicher : []).filter((k) => PI_FELDER.some(([f]) => f === k)));
  nachbearbeiten(d, unsicher);
  return { daten: d, unsicher: [...unsicher], quelle: {}, original: '' };
}

/**
 * Dublettenprüfung: gleiche Auftragsnummer beim gleichen Auftraggeber
 * (schon importiert) und passende Endkunden in der Kundenliste.
 */
export function dublettenPruefen(daten, { projekte = [], kunden = [], auftraggeberId = '' } = {}) {
  const nr = kurz(daten.auftragsnummer).toLowerCase();
  const auftrag = nr ? projekte.filter((p) => !p._geloescht && String(p.partner?.auftragsnummer || '').toLowerCase() === nr && (!auftraggeberId || !p.kundeId || p.kundeId === auftraggeberId)) : [];
  const vergleich = { firma: '', vorname: '', nachname: daten.endkundeName, strasse: daten.strasse, plz: daten.plz };
  const n = normName(vergleich);
  const a = normAdresse(vergleich);
  const t = normTel(daten.telefon);
  const m = normMail(daten.email);
  const endkunde = kunden.filter((k) => !k._geloescht && k.id !== auftraggeberId).map((k) => {
    const gruende = [];
    if (n && normName(k) === n) gruende.push('Name');
    if (a && normAdresse(k) === a) gruende.push('Adresse');
    if (t && normTel(k.telefon) === t) gruende.push('Telefon');
    if (m && normMail(k.email) === m) gruende.push('E-Mail');
    return { kunde: k, gruende };
  }).filter((x) => x.gruende.length).sort((x, y) => y.gruende.length - x.gruende.length).slice(0, 5);
  return { auftrag, endkunde };
}

/** Auftraggeber in der Kundenliste suchen (Name enthält / gleicher normierter Name). */
export function auftraggeberFinden(name, kunden = []) {
  const n = normName({ firma: name });
  if (!n) return null;
  return kunden.find((k) => !k._geloescht && normName(k) === n)
    || kunden.find((k) => !k._geloescht && k.firma && (normName(k).includes(n) || n.includes(normName(k))) && normName(k).length > 3)
    || null;
}

/**
 * Projekt-Zusatzfelder für den angelegten Kundendienstauftrag. Der
 * Rechnungsempfänger ist der Auftraggeber (kundeId); der Endkunde steht am
 * Auftrag und optional als eigener Kunde.
 */
export function partnerFelder(daten, { quelle = 'text', datei = '', jetzt = new Date().toISOString(), endkundeId = '' } = {}) {
  return {
    partner: {
      auftraggeber: kurz(daten.auftraggeber, 120),
      auftragsnummer: kurz(daten.auftragsnummer, 60),
      quelle, datei: kurz(datei, 120), importiertAm: jetzt,
      leistung: kurz(daten.leistung, 120),
      zeitfenster: kurz(daten.zeitfenster, 80),
      wunschtermin: ISO.test(daten.termin) ? daten.termin : '',
    },
    endkunde: {
      kundeId: endkundeId || '',
      name: kurz(daten.endkundeName, 120), telefon: kurz(daten.telefon, 40), email: kurz(daten.email, 120),
      strasse: kurz(daten.strasse, 120), plz: kurz(daten.plz, 10), ort: kurz(daten.ort, 80),
    },
    anlageInfo: (daten.anlage || daten.hersteller || daten.seriennr || daten.fehlercode)
      ? { bezeichnung: kurz(daten.anlage, 120), hersteller: kurz(daten.hersteller, 80), seriennr: kurz(daten.seriennr, 60), fehlercode: kurz(daten.fehlercode, 60) }
      : null,
  };
}

export const einsatzort = (d) => [d.strasse, [d.plz, d.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');

/** Meldungstext für den Kundendienstauftrag. */
export function meldungText(d) {
  const teile = [d.beschreibung || d.leistung || 'Auftrag des Auftraggebers'];
  const anlage = [d.hersteller, d.anlage].filter(Boolean).join(' ');
  if (anlage) teile.push(`Anlage: ${anlage}${d.seriennr ? ` (S/N ${d.seriennr})` : ''}`);
  if (d.fehlercode) teile.push(`Fehlercode: ${d.fehlercode}`);
  if (d.auftragsnummer) teile.push(`Auftrag ${d.auftraggeber ? `${d.auftraggeber} ` : ''}Nr. ${d.auftragsnummer}`);
  return teile.join('\n');
}

/**
 * Tourenvorschlag für einen neuen Einsatz: wer passt am besten?
 * kandidaten: [{ id, name, geo?, qualifikationen: [], termine: Anzahl am Tag, km: bisherige km am Tag, letzterOrt?: geo }]
 * Kriterien: Qualifikation (Pflicht), maximale Termine und Kilometer je Tag,
 * dann kürzeste Anfahrt vom letzten Einsatzort bzw. Standort, dann Auslastung.
 */
export function tourVorschlag({ ziel = null, kandidaten = [], benoetigt = [], maxTermine = 8, maxKm = 250 } = {}) {
  const pflicht = benoetigt.map((q) => String(q).toLowerCase()).filter(Boolean);
  return kandidaten.map((k) => {
    const hat = (k.qualifikationen || []).map((q) => String(q).toLowerCase());
    const fehlt = pflicht.filter((q) => !hat.some((h) => h.includes(q)));
    const von = k.letzterOrt || k.geo || null;
    const km = ziel && von ? Math.round(luftlinieKm(von, ziel) * 1.3 * 10) / 10 : null;
    const gruende = [];
    let passt = true;
    if (fehlt.length) { passt = false; gruende.push(`Qualifikation fehlt: ${fehlt.join(', ')}`); }
    if ((k.termine || 0) >= maxTermine) { passt = false; gruende.push(`schon ${k.termine} Termine (max. ${maxTermine})`); }
    if (km != null && (k.km || 0) + 2 * km > maxKm) { passt = false; gruende.push(`Tageskilometer über ${maxKm} km`); }
    if (km != null) gruende.push(`≈ ${String(km).replace('.', ',')} km Anfahrt`);
    else gruende.push('Entfernung unbekannt (keine Koordinaten)');
    gruende.push(`${k.termine || 0} Termin${k.termine === 1 ? '' : 'e'} an dem Tag`);
    return { ...k, passt, km, gruende, punkte: (passt ? 0 : 1000) + (km ?? 60) + (k.termine || 0) * 15 };
  }).sort((a, b) => a.punkte - b.punkte);
}
