// Verbrauchsanalyse für Kunden: Lastgang oder Zählerstände als CSV (vom
// Netzbetreiber, Messstellenbetreiber, Smart Meter) lesen, Kennzahlen
// (Grundlast, Spitze, Tagesprofil, Tag-/Abendanteil, Winteranteil) und
// Vorschläge fürs Angebot. Gespeichert werden nur die Kennzahlen am Kunden.
// Reine Logik (tests/runde21.test.mjs).

export const VB_HINWEIS = 'Auswertung der hochgeladenen Messwerte. Hochrechnungen sind Schätzungen; für ein PV-/Speicherangebot zusätzlich den PV-Rechner nutzen.';
export const VB_MAX_ZEILEN = 120_000;
export const VB_MAX_ANALYSEN = 10;

const zahl = (s) => {
  let t = String(s ?? '').trim().replace(/\s|kwh|kw/gi, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

/** Zeitpunkt (ms, als UTC behandelte Ortszeit) aus „TT.MM.JJJJ HH:MM(:SS)“ oder ISO. */
export function zeitpunkt(datum, zeit = '') {
  const s = `${String(datum || '').trim()} ${String(zeit || '').trim()}`.trim();
  let m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const j = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return Date.UTC(j, Number(m[2]) - 1, Number(m[1]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0));
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0));
  return NaN;
}

/**
 * CSV lesen. Erkennt Trennzeichen, Kopfzeile (Datum/Zeit/Wert), Einheit
 * (kWh je Intervall, kW Leistung, Zählerstand). → { werte:[{t,kwh}], intervallMin, art, fehler }
 */
export function verbrauchCsvLesen(text) {
  const zeilen = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter((z) => z.trim()).slice(0, VB_MAX_ZEILEN);
  if (zeilen.length < 3) throw new Error('Die Datei enthält zu wenige Zeilen.');
  const probe = zeilen.slice(0, 20).join('\n');
  const trenner = [';', '\t', ','].map((t) => [t, (probe.match(new RegExp(t === '\t' ? '\t' : `\\${t}`, 'g')) || []).length]).sort((a, b) => b[1] - a[1])[0][0];
  const teile = (z) => z.split(trenner).map((x) => x.trim().replace(/^"|"$/g, ''));
  let kopfIdx = zeilen.findIndex((z) => /datum|zeit|date|time|von|beginn|zeitstempel/i.test(z) && /wert|verbrauch|kwh|kw|energie|menge|stand|bezug|leistung/i.test(z));
  let kopf = kopfIdx >= 0 ? teile(zeilen[kopfIdx]).map((x) => x.toLowerCase()) : [];
  const finde = (re, ausser = -1) => kopf.findIndex((k, i) => i !== ausser && re.test(k));
  let iDatum = finde(/datum|date|zeitstempel|beginn|von|timestamp/);
  let iZeit = finde(/^zeit$|uhrzeit|^time$|^von$|beginn/, iDatum);
  let iWert = finde(/bezug|verbrauch|wert|kwh|energie|menge|leistung|stand|^kw/);
  if (kopfIdx < 0 || iDatum < 0 || iWert < 0) {
    // ohne Kopfzeile: Spalte 1 Datum(+Zeit), letzte Zahl = Wert
    kopfIdx = -1; kopf = []; iDatum = 0; iZeit = -1; iWert = -2;
  }
  const kopfWert = kopf[iWert] || '';
  let art = /stand|zähler|zaehler/.test(kopfWert) ? 'stand' : /kwh|energie|verbrauch|menge|bezug|wert/.test(kopfWert) ? 'energie' : /kw|leistung/.test(kopfWert) ? 'leistung' : 'energie';
  const roh = [];
  let fehler = 0;
  for (const z of zeilen.slice(kopfIdx + 1)) {
    const t = teile(z);
    const wert = iWert === -2 ? zahl(t.slice(1).reverse().find((x) => Number.isFinite(zahl(x)))) : zahl(t[iWert]);
    const zp = zeitpunkt(t[iDatum], iZeit >= 0 && iZeit !== iDatum ? t[iZeit] : '');
    if (!Number.isFinite(zp) || !Number.isFinite(wert)) { fehler++; continue; }
    roh.push({ t: zp, w: wert });
  }
  if (roh.length < 3) throw new Error('Keine Messwerte erkannt – erwartet werden Datum/Uhrzeit und ein Wert je Zeile.');
  roh.sort((a, b) => a.t - b.t);
  const diffs = [];
  for (let i = 1; i < Math.min(roh.length, 500); i++) if (roh[i].t > roh[i - 1].t) diffs.push((roh[i].t - roh[i - 1].t) / 60000);
  diffs.sort((a, b) => a - b);
  const intervallMin = Math.max(1, Math.round(diffs[Math.floor(diffs.length / 2)] || 60));
  // Zählerstände: steigend → Differenzen
  const steigend = roh.every((x, i) => i === 0 || x.w >= roh[i - 1].w - 1e-9);
  if (art !== 'leistung' && steigend && roh.at(-1).w > roh[0].w * 1.0001 && roh[0].w > 50) art = 'stand';
  let werte;
  if (art === 'stand') werte = roh.slice(1).map((x, i) => ({ t: roh[i].t, kwh: Math.max(0, x.w - roh[i].w) }));
  else if (art === 'leistung') werte = roh.map((x) => ({ t: x.t, kwh: x.w * intervallMin / 60 }));
  else werte = roh.map((x) => ({ t: x.t, kwh: x.w }));
  return { werte, intervallMin, art, fehler };
}

const iso = (t) => new Date(t).toISOString().slice(0, 10);

/** Kennzahlen aus den Werten. */
export function verbrauchAnalyse({ werte = [], intervallMin = 60 }, { preis = 0.35 } = {}) {
  if (!werte.length) throw new Error('Keine Werte.');
  const h = intervallMin / 60;
  const summe = werte.reduce((n, x) => n + x.kwh, 0);
  const von = werte[0].t;
  const bis = werte.at(-1).t + intervallMin * 60000;
  const tage = Math.max(1, (bis - von) / 864e5);
  const jahr = summe / tage * 365;
  const tagesWerte = intervallMin >= 1440;
  const profilSumme = Array(24).fill(0);
  const profilN = Array(24).fill(0);
  const monate = {};
  let spitze = { kw: 0, t: von };
  let tag = 0; let abend = 0; let wochenende = 0; let wochenendeTage = new Set(); const alleTage = new Set();
  const nacht = [];
  for (const x of werte) {
    const d = new Date(x.t);
    const std = d.getUTCHours();
    const kw = x.kwh / h;
    const mon = iso(x.t).slice(0, 7);
    monate[mon] = (monate[mon] || 0) + x.kwh;
    alleTage.add(iso(x.t));
    if ([0, 6].includes(d.getUTCDay())) { wochenende += x.kwh; wochenendeTage.add(iso(x.t)); }
    if (tagesWerte) continue;
    profilSumme[std] += kw; profilN[std]++;
    if (kw > spitze.kw) spitze = { kw, t: x.t };
    if (std >= 8 && std < 18) tag += x.kwh;
    if (std >= 17 && std < 23) abend += x.kwh;
    if (std >= 1 && std < 5) nacht.push(kw);
  }
  nacht.sort((a, b) => a - b);
  const grundlastW = nacht.length ? Math.round(nacht[Math.floor(nacht.length * 0.25)] * 1000) : null;
  const profil = tagesWerte ? null : profilSumme.map((s, i) => (profilN[i] ? Math.round(s / profilN[i] * 1000) / 1000 : 0));
  const monatsliste = Object.entries(monate).sort((a, b) => a[0].localeCompare(b[0])).map(([m, kwh]) => ({ monat: m, kwh: Math.round(kwh) }));
  const winter = monatsliste.filter((m) => ['11', '12', '01', '02'].includes(m.monat.slice(5))).reduce((n, m) => n + m.kwh, 0);
  const sommer = monatsliste.filter((m) => ['05', '06', '07', '08'].includes(m.monat.slice(5))).reduce((n, m) => n + m.kwh, 0);
  const werktagSchnitt = (summe - wochenende) / Math.max(1, alleTage.size - wochenendeTage.size);
  const weSchnitt = wochenendeTage.size ? wochenende / wochenendeTage.size : null;
  const r = (n, s = 1) => Math.round(n * s) / s;
  return {
    von: iso(von), bis: iso(bis - 1), tage: r(tage, 10), intervallMin, summe: r(summe), jahr: r(jahr), kostenJahr: r(jahr * preis), preis,
    grundlastW, grundlastKwhJahr: grundlastW !== null ? r(grundlastW * 8.76) : null,
    spitzeKw: tagesWerte ? null : r(spitze.kw, 100), spitzeAm: tagesWerte ? '' : new Date(spitze.t).toISOString().slice(0, 16).replace('T', ' '),
    tagAnteil: tagesWerte || !summe ? null : r(tag / summe, 100), abendAnteil: tagesWerte || !summe ? null : r(abend / summe, 100),
    winterSommer: monatsliste.length >= 8 && sommer > 0 ? r(winter / sommer, 100) : null,
    wochenendeFaktor: weSchnitt !== null && werktagSchnitt > 0 ? r(weSchnitt / werktagSchnitt, 100) : null,
    profil, monate: monatsliste,
  };
}

/** Vorschläge fürs Angebot aus den Kennzahlen. */
export function verbrauchVorschlaege(a, { gewerbe = false } = {}) {
  const out = [];
  const eur = (n) => `${Math.round(n).toLocaleString('de-DE')} €`;
  if (a.grundlastW !== null && a.grundlastW > (gewerbe ? 1500 : 150)) {
    const ziel = gewerbe ? a.grundlastW * 0.7 : 100;
    const ersparnis = (a.grundlastW - ziel) * 8.76 * a.preis;
    out.push({ id: 'grundlast', titel: 'Hohe Grundlast', text: `Rund ${a.grundlastW} W laufen dauerhaft (≈ ${Math.round(a.grundlastKwhJahr).toLocaleString('de-DE')} kWh im Jahr). Stand-by, alte Kühl-/Gefriergeräte, Pumpen, Server prüfen – Messung vor Ort anbieten. Möglich: ≈ ${eur(ersparnis)} im Jahr.` });
  }
  if (a.tagAnteil !== null && a.tagAnteil >= 0.45) out.push({ id: 'pv', titel: 'PV mit hohem Eigenverbrauch', text: `${Math.round(a.tagAnteil * 100)} % des Stroms laufen zwischen 8 und 18 Uhr – passt gut zu einer PV-Anlage, viel Solarstrom wird direkt genutzt.` });
  else if (a.tagAnteil !== null && a.abendAnteil !== null && a.abendAnteil >= 0.3) out.push({ id: 'speicher', titel: 'PV mit Speicher', text: `${Math.round(a.abendAnteil * 100)} % des Verbrauchs liegen zwischen 17 und 23 Uhr – ohne Speicher wäre der Eigenverbrauch einer PV-Anlage gering; Speicher einplanen.` });
  if (a.spitzeKw !== null && a.spitzeKw >= 11) out.push({ id: 'spitze', titel: 'Hohe Leistungsspitzen', text: `Spitze ${String(a.spitzeKw).replace('.', ',')} kW (${a.spitzeAm}). Hausanschluss/Vorsicherung prüfen; bei Wallbox oder Wärmepumpe Lastmanagement anbieten.` });
  if (a.winterSommer !== null && a.winterSommer >= 1.8) out.push({ id: 'heizstrom', titel: 'Viel Strom im Winter', text: `Im Winter ${String(a.winterSommer).replace('.', ',')}× so viel wie im Sommer – Hinweis auf elektrische Heizung (Nachtspeicher, Heizlüfter, Durchlauferhitzer). Wärmepumpe oder Austausch prüfen, ggf. § 14a-Modul.` });
  if (!gewerbe && a.jahr > 6000) out.push({ id: 'effizienz', titel: 'Überdurchschnittlicher Verbrauch', text: `${Math.round(a.jahr).toLocaleString('de-DE')} kWh im Jahr hochgerechnet – Effizienz-Check (Großverbraucher messen) anbieten.` });
  if (a.wochenendeFaktor !== null && gewerbe && a.wochenendeFaktor > 0.6) out.push({ id: 'wochenende', titel: 'Verbrauch am Wochenende', text: `Am Wochenende läuft ${Math.round(a.wochenendeFaktor * 100)} % des Werktagsverbrauchs – Zeitschaltungen/Abschaltungen außerhalb der Betriebszeit prüfen.` });
  if (!out.length) out.push({ id: 'unauffaellig', titel: 'Unauffällig', text: 'Keine besonderen Auffälligkeiten in den Messwerten.' });
  return out;
}

/** Kennzahlen am Kunden speichern (ohne Rohdaten), höchstens 10. */
export function analyseSpeichern(kunde, a, { id, datei = '', heute } = {}) {
  const { profil, monate, ...rest } = a;
  const eintrag = { id, datum: heute, datei: String(datei).slice(0, 120), ...rest, profil, monate: (monate || []).slice(-24) };
  return { ...kunde, verbrauchsanalysen: [...(kunde.verbrauchsanalysen || []), eintrag].slice(-VB_MAX_ANALYSEN) };
}
