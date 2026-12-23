// Großhandelskatalog: Datanorm 4 (und CSV) einlesen, Einkaufspreise mit den
// eigenen Rabattgruppen berechnen, Artikel suchen und Positionen zuordnen.
// Reine Logik ohne DOM/Datenbank - in Node testbar (tests/datanorm.test.mjs).
//
// Datanorm 4 (Semikolon-Sätze, Zeichensatz meist DOS/CP850):
//   V  Vorlauf (feste Breite): Datum TTMMJJ, 3 Infotexte, Version, Währung
//   A  Artikel: Kennz.;Artikelnr;Textkennz.;Kurztext1;Kurztext2;Preiskennz.
//      (1 = Listenpreis, 2 = Nettopreis);Preiseinheit (0=1,1=10,2=100,3=1000);
//      Mengeneinheit;Preis (in Cent je Preiseinheit);Rabattgruppe;Hauptwarengr.
//   B  Artikel Teil 2: Matchcode, EAN, Warengruppe
//   P  Preisänderung: je Artikel Nr;Preiskennz.;Preis;Rabattkennz.;Wert (×3)
//   R  Rabattgruppe (DATANORM.RAB): Gruppe;Kennz. (1 = Rabatt in 1/100 %,
//      2 = Multiplikator in 1/1000);Wert;Bezeichnung
//   S  Warengruppen (DATANORM.WRG)
// Datanorm 5 und das alte Datanorm 3 werden erkannt, aber (noch) nicht gelesen.

// ---------------------------------------------------------------------------
// Zeichensatz
// ---------------------------------------------------------------------------
const CP850 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´­±‗¾¶§÷¸°¨·¹³²■ ';
const UMLAUTE_850 = new Set([0x81, 0x84, 0x94, 0x8e, 0x99, 0x9a, 0xe1]);
const UMLAUTE_1252 = new Set([0xe4, 0xf6, 0xfc, 0xc4, 0xd6, 0xdc, 0xdf]);

/** Bytes -> Text: UTF-8, sonst CP850 (DOS) oder Windows-1252 nach Umlaut-Häufigkeit. */
export function dekodiere(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  try {
    const t = new TextDecoder('utf-8', { fatal: true }).decode(b);
    return t.charCodeAt(0) === 0xfeff ? t.slice(1) : t;
  } catch { /* kein UTF-8 */ }
  let n850 = 0;
  let n1252 = 0;
  for (const x of b) { if (UMLAUTE_850.has(x)) n850++; else if (UMLAUTE_1252.has(x)) n1252++; }
  if (n1252 > n850) return new TextDecoder('windows-1252').decode(b);
  let s = '';
  for (let i = 0; i < b.length; i += 8192) {
    s += String.fromCharCode(...Array.from(b.subarray(i, i + 8192), (x) => (x < 0x80 ? x : CP850.charCodeAt(x - 0x80))));
  }
  return s;
}

// ---------------------------------------------------------------------------
// ZIP (Großhändler liefern Datanorm meist gepackt)
// ---------------------------------------------------------------------------
/** Entpackt eine ZIP-Datei: [{ name, bytes }]. Nur "gespeichert" und "deflate". */
export async function entpackeZip(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let ende = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { ende = i; break; }
  if (ende < 0) throw new Error('Die ZIP-Datei ist beschädigt.');
  const anzahl = dv.getUint16(ende + 10, true);
  let p = dv.getUint32(ende + 16, true);
  const dateien = [];
  for (let k = 0; k < anzahl; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Die ZIP-Datei ist beschädigt.');
    const methode = dv.getUint16(p + 10, true);
    const groesse = dv.getUint32(p + 20, true);
    const nLen = dv.getUint16(p + 28, true);
    const eLen = dv.getUint16(p + 30, true);
    const cLen = dv.getUint16(p + 32, true);
    const lokal = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nLen));
    p += 46 + nLen + eLen + cLen;
    if (name.endsWith('/')) continue;
    const start = lokal + 30 + dv.getUint16(lokal + 26, true) + dv.getUint16(lokal + 28, true);
    const roh = b.subarray(start, start + groesse);
    let daten;
    if (methode === 0) daten = roh.slice();
    else if (methode === 8) {
      const strom = new Blob([roh]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      daten = new Uint8Array(await new Response(strom).arrayBuffer());
    } else throw new Error(`${name}: Packverfahren wird nicht unterstützt.`);
    dateien.push({ name: name.split('/').pop(), bytes: daten });
  }
  return dateien;
}

// ---------------------------------------------------------------------------
// Datanorm 4 lesen
// ---------------------------------------------------------------------------
const PE = { 0: 1, 1: 10, 2: 100, 3: 1000 };
const EINHEITEN = {
  st: 'Stk.', stk: 'Stk.', stck: 'Stk.', 'stk.': 'Stk.', stueck: 'Stk.', pce: 'Stk.', c62: 'Stk.',
  m: 'm', mtr: 'm', lfm: 'm', km: 'km', m2: 'm²', qm: 'm²', mtk: 'm²', m3: 'm³', cbm: 'm³',
  kg: 'kg', kgm: 'kg', g: 'g', l: 'l', ltr: 'l', pak: 'Pak.', pck: 'Pak.', pa: 'Pak.', rol: 'Rolle', rll: 'Rolle', rolle: 'Rolle',
  'm²': 'm²', 'm³': 'm³', meter: 'm', stück: 'Stk.', 'st.': 'Stk.', 'std.': 'Std.', pauschal: 'psch', psch: 'psch', 'pausch.': 'psch',
  satz: 'Satz', set: 'Set', paar: 'Paar', pr: 'Paar', ktn: 'Karton', krt: 'Karton', h: 'Std.', std: 'Std.',
};
export const einheit = (me) => EINHEITEN[String(me || '').trim().toLowerCase()] || String(me || '').trim() || 'Stk.';

const zahl = (s) => { const n = Number(String(s ?? '').trim()); return Number.isFinite(n) ? n : 0; };
const runde = (n, s = 4) => Math.round(n * 10 ** s) / 10 ** s;
const text = (...t) => t.map((x) => String(x || '').trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ').slice(0, 160);

/** Rabatt in % aus Rabatt-/Multiplikator-Kennzeichen (R- und P-Sätze). */
function rabattProzent(kz, wert) {
  if (String(kz) === '1') return runde(zahl(wert) / 100, 2);
  if (String(kz) === '2') return runde((1 - zahl(wert) / 1000) * 100, 2);
  return null;
}

/**
 * Liest eine oder mehrere Datanorm-Dateien (Texte, in Liefer-Reihenfolge:
 * Artikel .001, .002 …, DATPREIS, .RAB, .WRG). Liefert Kopf, Artikel,
 * Rabattgruppen (in %) und Warengruppen.
 */
export function leseDatanorm(texte) {
  const kopf = { version: '', datum: '', info: '', waehrung: 'EUR' };
  const artikel = new Map();
  const rabatte = {};
  const warengruppen = {};
  let ungelesen = 0;
  for (const t of [].concat(texte)) {
    for (const zeile of String(t).split(/\r?\n/)) {
      if (!zeile.trim()) continue;
      const art = zeile[0];
      if (art === 'V') {
        if (zeile[1] === ';') throw new Error('Das ist Datanorm 5. Bitte beim Großhändler Datanorm 4 anfordern – das bietet jeder Großhändler an.');
        const d = zeile.slice(2, 8);
        if (/^\d{6}$/.test(d)) kopf.datum = `20${d.slice(4, 6)}-${d.slice(2, 4)}-${d.slice(0, 2)}`;
        const info = zeile.slice(8, 48).trim();
        if (info && !kopf.info) kopf.info = info;
        const v = zeile.slice(123, 125).trim();
        if (/^\d\d$/.test(v)) kopf.version = v;
        if (/^[A-Z]{3}$/.test(zeile.slice(125, 128))) kopf.waehrung = zeile.slice(125, 128);
        continue;
      }
      if (!zeile.includes(';')) {
        if (/^[AB]/.test(art)) throw new Error('Das ist das alte Datanorm 3. Bitte beim Großhändler Datanorm 4 anfordern.');
        continue;
      }
      const f = zeile.split(';');
      if (art === 'A') {
        const nr = f[2]?.trim();
        if (!nr) { ungelesen++; continue; }
        if (f[1] === 'L') { artikel.delete(nr); continue; }
        const alt = artikel.get(nr) || {};
        const pe = PE[f[7]?.trim()] || 1;
        const preis = runde(zahl(f[9]) / 100 / pe);
        artikel.set(nr, {
          ...alt, nr, pe, text: text(f[4], f[5]), einheit: einheit(f[8]),
          listenpreis: f[6]?.trim() === '2' ? alt.listenpreis ?? null : preis,
          nettopreis: f[6]?.trim() === '2' ? preis : null,
          rabattgruppe: (f[10] || '').trim(), warengruppe: (f[11] || '').trim() || alt.warengruppe || '',
        });
      } else if (art === 'B') {
        const a = artikel.get(f[2]?.trim());
        if (!a) continue;
        if (f[1] === 'L') continue;
        const ean = (f[9] || '').trim();
        if (/^\d{8,14}$/.test(ean)) a.ean = ean;
        if ((f[11] || '').trim()) a.warengruppe = f[11].trim();
        if ((f[3] || '').trim()) a.matchcode = f[3].trim();
      } else if (art === 'P') {
        for (let i = 2; i + 2 < f.length; i += 9) {
          const a = artikel.get(f[i]?.trim());
          if (!a) continue;
          // Preis gilt wie im A-Satz je Preiseinheit
          const preis = runde(zahl(f[i + 2]) / 100 / (a.pe || 1));
          if (f[i + 1] === '2') a.nettopreis = preis;
          else if (f[i + 1] === '1') {
            a.listenpreis = preis;
            const r = rabattProzent(f[i + 3], f[i + 4]);
            a.nettopreis = r === null ? null : runde(preis * (1 - r / 100));
          }
        }
      } else if (art === 'R') {
        const r = rabattProzent(f[3], f[4]);
        if ((f[2] || '').trim() && r !== null) rabatte[f[2].trim()] = { prozent: r, text: (f[5] || '').trim() };
      } else if (art === 'S') {
        if ((f[2] || '').trim() && (f[3] || '').trim()) warengruppen[f[2].trim()] = f[3].trim();
        if ((f[4] || '').trim() && (f[5] || '').trim()) warengruppen[f[4].trim()] = f[5].trim();
      }
    }
  }
  return { kopf, artikel: [...artikel.values()].map(({ pe, ...a }) => a), rabatte, warengruppen, ungelesen };
}

// ---------------------------------------------------------------------------
// CSV (Export aus dem Webshop des Großhändlers oder Excel)
// ---------------------------------------------------------------------------
export function csvZeilen(t) {
  const erste = t.split(/\r?\n/, 1)[0];
  const trenner = [';', '\t', ','].sort((x, y) => erste.split(y).length - erste.split(x).length)[0];
  const zeilen = [];
  let feld = '';
  let zeile = [];
  let inQ = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inQ) {
      if (c === '"' && t[i + 1] === '"') { feld += '"'; i++; } else if (c === '"') inQ = false; else feld += c;
    } else if (c === '"') inQ = true;
    else if (c === trenner) { zeile.push(feld); feld = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      zeile.push(feld); zeilen.push(zeile); zeile = []; feld = '';
    } else feld += c;
  }
  if (feld || zeile.length) { zeile.push(feld); zeilen.push(zeile); }
  return zeilen.filter((z) => z.some((x) => x.trim()));
}

/** "1.234,56" / "12.50" / "12,5 €" -> Zahl (oder null). */
export function preisZahl(s) {
  let t = String(s ?? '').replace(/[€\s]|EUR/gi, '');
  if (!t) return null;
  if (/,\d{1,4}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(/,/g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const SPALTEN = [
  ['nr', /art(ikel)?[\s._-]*(nr|nummer)|^artikel$|bestell[\s-]*(nr|nummer)|^sku$|^material(nummer)?$/i],
  ['ean', /ean|gtin/i],
  ['einheit', /einheit|^me$|mengeneinh/i],
  ['nettopreis', /\bek\b|einkauf|netto|ihr[\s-]*preis|kundenpreis/i],
  ['listenpreis', /liste|brutto|\bvk\b|^preis/i],
  ['rabattgruppe', /rabatt[\s-]*gr/i],
  ['hersteller', /hersteller|marke/i],
  ['text', /bezeichnung|kurztext|beschreibung|artikelname|^name$|^text/i],
  ['preiseinheit', /preiseinheit|^pe$|preis\s*je/i],
];

/** CSV mit Kopfzeile lesen; Spalten werden am Namen erkannt. */
export function leseCsv(t) {
  const [kopfZeile, ...rest] = csvZeilen(String(t).replace(/^﻿/, ''));
  if (!kopfZeile) throw new Error('Die Datei ist leer.');
  const idx = {};
  kopfZeile.forEach((name, i) => {
    const n = name.trim();
    const treffer = SPALTEN.find(([key, re]) => !(key in idx) && re.test(n));
    if (treffer) idx[treffer[0]] = i;
  });
  if (!('nr' in idx) || !('text' in idx) || !('nettopreis' in idx || 'listenpreis' in idx)) {
    throw new Error('Spalten nicht erkannt: Die CSV braucht eine Kopfzeile mit Artikelnummer, Bezeichnung und Preis (EK/Netto oder Listenpreis).');
  }
  const wert = (z, k) => (k in idx ? String(z[idx[k]] ?? '').trim() : '');
  const artikel = new Map();
  for (const z of rest) {
    const nr = wert(z, 'nr');
    if (!nr) continue;
    const pe = preisZahl(wert(z, 'preiseinheit')) || 1;
    const netto = preisZahl(wert(z, 'nettopreis'));
    const liste = preisZahl(wert(z, 'listenpreis'));
    artikel.set(nr, {
      nr, text: text(wert(z, 'hersteller') && !wert(z, 'text').toLowerCase().startsWith(wert(z, 'hersteller').toLowerCase()) ? wert(z, 'hersteller') : '', wert(z, 'text')),
      einheit: einheit(wert(z, 'einheit')),
      listenpreis: liste === null ? null : runde(liste / pe), nettopreis: netto === null ? null : runde(netto / pe),
      rabattgruppe: wert(z, 'rabattgruppe'), warengruppe: '', ...(/^\d{8,14}$/.test(wert(z, 'ean')) ? { ean: wert(z, 'ean') } : {}),
    });
  }
  return { kopf: { version: 'CSV', datum: '', info: '', waehrung: 'EUR' }, artikel: [...artikel.values()], rabatte: {}, warengruppen: {}, ungelesen: 0 };
}

/**
 * Mehrere hochgeladene Dateien ({ name, bytes }) einlesen; ZIPs werden
 * entpackt, Datanorm-Dateien in der richtigen Reihenfolge gelesen.
 */
export async function leseDateien(dateien) {
  const alle = [];
  for (const d of dateien) {
    if (/\.zip$/i.test(d.name) || (d.bytes[0] === 0x50 && d.bytes[1] === 0x4b)) alle.push(...await entpackeZip(d.bytes));
    else alle.push(d);
  }
  const csv = alle.filter((d) => /\.(csv|txt)$/i.test(d.name) && !/^datanorm|^datpreis/i.test(d.name));
  const dn = alle.filter((d) => !csv.includes(d));
  if (csv.length && !dn.length) {
    const teile = csv.map((d) => leseCsv(dekodiere(d.bytes)));
    return { ...teile[0], artikel: teile.flatMap((x) => x.artikel) };
  }
  if (!dn.length) throw new Error('Keine Datanorm- oder CSV-Datei gefunden.');
  const rang = (n) => (/\.rab$/i.test(n) ? 3 : /\.wrg$/i.test(n) ? 4 : /^datpreis/i.test(n) ? 2 : 1);
  dn.sort((a, b) => rang(a.name) - rang(b.name) || a.name.localeCompare(b.name));
  const ergebnis = leseDatanorm(dn.map((d) => dekodiere(d.bytes)));
  if (!ergebnis.artikel.length) throw new Error('In den Dateien stehen keine Artikel (A-Sätze). Bitte die Artikeldatei (z. B. DATANORM.001) mit auswählen.');
  return ergebnis;
}

// ---------------------------------------------------------------------------
// Speichern: kompakt in Paketen (ein Dokument je 400 Artikel)
// ---------------------------------------------------------------------------
export const PAKET = 400;
// [nr, text, einheit, listenpreis, nettopreis, rabattgruppe, warengruppe, ean]
export const zuZeile = (a) => [a.nr, a.text, a.einheit, a.listenpreis ?? null, a.nettopreis ?? null, a.rabattgruppe || '', a.warengruppe || '', a.ean || ''];
export const ausZeile = ([nr, t, e, listenpreis, nettopreis, rabattgruppe, warengruppe, ean]) => ({ nr, text: t, einheit: e, listenpreis, nettopreis, rabattgruppe, warengruppe, ean });

export function katalogPakete(lieferantId, artikel, groesse = PAKET) {
  const pakete = [];
  for (let i = 0; i < artikel.length; i += groesse) {
    pakete.push({ id: `${lieferantId}-${String(pakete.length).padStart(4, '0')}`, lieferantId, teil: pakete.length, artikel: artikel.slice(i, i + groesse).map(zuZeile) });
  }
  return pakete;
}

/** Lieferant (Sammlung "lieferanten"): Name, Stand, Rabatte in %. */
export function lieferantDatensatz({ id, name, gelesen, alt = {}, anzahl, pakete, jetzt = new Date().toISOString() }) {
  const n = String(name || '').trim();
  if (!n) throw new Error('Bitte den Namen des Großhändlers eingeben.');
  const rabatte = { ...Object.fromEntries(Object.entries(gelesen?.rabatte || {}).map(([g, r]) => [g, r.prozent])), ...(alt.rabatte || {}) };
  return {
    ...alt, id: alt.id || id, name: n.slice(0, 80), anzahl, pakete,
    stand: gelesen?.kopf?.datum || alt.stand || '', format: gelesen?.kopf?.version ? (gelesen.kopf.version === 'CSV' ? 'CSV' : `Datanorm ${Number(gelesen.kopf.version) || 4}`) : alt.format || '',
    rabatte, rabattTexte: { ...(alt.rabattTexte || {}), ...Object.fromEntries(Object.entries(gelesen?.rabatte || {}).map(([g, r]) => [g, r.text])) },
    standardRabatt: alt.standardRabatt ?? 0, warengruppen: gelesen?.warengruppen && Object.keys(gelesen.warengruppen).length ? gelesen.warengruppen : alt.warengruppen || {},
    importiertAm: jetzt,
  };
}

/** Einkaufspreis je Einheit: Nettopreis, sonst Listenpreis minus Rabatt der Gruppe. */
export function einkaufspreis(a, lieferant = {}) {
  if (a.nettopreis !== null && a.nettopreis !== undefined) return runde(a.nettopreis, 4);
  if (a.listenpreis === null || a.listenpreis === undefined) return 0;
  const r = lieferant.rabatte?.[a.rabattgruppe] ?? lieferant.standardRabatt ?? 0;
  return runde(a.listenpreis * (1 - (Number(r) || 0) / 100), 4);
}

/** Verkaufspreis = EK + Materialaufschlag des Betriebs, auf Cent. */
export const verkaufspreis = (ek, aufschlag = 0) => Math.round(ek * (1 + (Number(aufschlag) || 0) / 100) * 100) / 100;

// ---------------------------------------------------------------------------
// Suchen und zuordnen
// ---------------------------------------------------------------------------
export function normalisiere(s) {
  return String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/(\d),(\d)/g, '$1.$2').replace(/[^\p{L}\p{N}.²³/+-]+/gu, ' ').trim();
}

/** Suchindex aus geladenen Paketen und Lieferanten. */
export function baueIndex(pakete, lieferanten) {
  const lMap = Object.fromEntries(lieferanten.map((l) => [l.id, l]));
  const index = [];
  for (const p of pakete) {
    const l = lMap[p.lieferantId];
    if (!l) continue;
    for (const z of p.artikel || []) index.push({ z, l, h: ` ${normalisiere(`${z[1]} ${z[0]}`)} ` });
  }
  return index;
}

const treffer = (e) => ({ ...ausZeile(e.z), lieferantId: e.l.id, lieferant: e.l.name, ek: einkaufspreis(ausZeile(e.z), e.l) });

/** Artikel eines Lieferanten über die Artikelnummer (oder null). */
export function artikelNachNr(index, lieferantId, nr) {
  const e = (index || []).find((x) => x.l.id === lieferantId && x.z[0] === nr);
  return e ? treffer(e) : null;
}

/** Artikel über Lieferant-ID oder – bei älteren Daten – Lieferantenname und Artikelnummer. */
export function artikelFuerMaterial(index, { artikelNr, lieferantId = '', lieferant = '' } = {}) {
  if (!artikelNr) return null;
  if (lieferantId) return artikelNachNr(index, lieferantId, artikelNr);
  const e = (index || []).find((x) => x.z[0] === artikelNr && (!lieferant || x.l.name === lieferant));
  return e ? treffer(e) : null;
}

/** Freie Suche: alle Wörter müssen vorkommen; Artikelnummer/EAN exakt zuerst. */
export function suche(index, anfrage, { limit = 40 } = {}) {
  const roh = String(anfrage || '').trim();
  const woerter = normalisiere(roh).split(' ').filter(Boolean);
  if (!woerter.length) return [];
  const exakt = roh.replace(/\s/g, '').toLowerCase();
  const liste = [];
  for (const e of index) {
    if (e.z[0].toLowerCase() === exakt || e.z[7] === exakt) { liste.push({ e, s: 1000 }); continue; }
    let s = 0;
    let alle = true;
    for (const w of woerter) {
      const i = e.h.indexOf(w);
      if (i < 0) { alle = false; break; }
      s += e.h[i - 1] === ' ' ? 3 : 1;
    }
    if (alle) liste.push({ e, s: s - e.z[1].length / 200 });
  }
  return liste.sort((a, b) => b.s - a.s).slice(0, limit).map((x) => treffer(x.e));
}

const STOPP = new Set(['und', 'mit', 'fuer', 'inkl', 'inklusive', 'ca', 'der', 'die', 'das', 'von', 'zum', 'zur', 'aus', 'in', 'im', 'auf', 'je', 'pro', 'liefern', 'montieren', 'stueck', 'stk', 'material', 'kleinmaterial']);

/**
 * Bester Katalogartikel zu einer Positionsbezeichnung (oder null). Gezählt
 * wird, wie viel der Bezeichnung im Artikeltext steckt; unter 60 % kein Vorschlag.
 */
export function besterTreffer(index, bezeichnung) {
  const woerter = [...new Set(normalisiere(bezeichnung).split(' ').filter((w) => w.length > 1 && !STOPP.has(w)))];
  if (!woerter.length) return null;
  const gesamt = woerter.reduce((n, w) => n + w.length, 0);
  let best = null;
  for (const e of index) {
    let s = 0;
    let n = 0;
    for (const w of woerter) if (e.h.includes(w)) { s += w.length + (e.h.includes(` ${w}`) ? 1 : 0); n++; }
    if (!n) continue;
    const q = Math.min(1, s / gesamt);
    if (!best || q > best.q || (q === best.q && e.z[1].length < best.e.z[1].length)) best = { e, q, n };
  }
  if (!best || best.q < 0.6 || (woerter.length > 1 && best.n < 2)) return null;
  return { ...treffer(best.e), sicherheit: Math.round(best.q * 100) };
}

/** Felder, die eine Position aus einem Katalogartikel bekommt. */
export function positionAusArtikel(a, { aufschlag = 0 } = {}) {
  return {
    art: 'material', bezeichnung: a.text, einheit: a.einheit, einzelpreis: verkaufspreis(a.ek, aufschlag),
    ek: a.ek, artikelnummer: a.nr, lieferantId: a.lieferantId, lieferant: a.lieferant,
    quelle: `${a.lieferant} Art.-Nr. ${a.nr}`.slice(0, 80), imKatalog: true,
  };
}

/**
 * Nach der KI-Kalkulation: Materialpositionen mit sicherem Katalogtreffer und
 * gleicher Einheit bekommen Artikelnummer und Großhandelspreis (EK + Aufschlag).
 * Eigene Preisliste, schon zugeordnete und pauschale Positionen bleiben.
 * Der Preis der KI bleibt in `kiPreis` (zum Zurücknehmen), `katalogAuto` markiert
 * die Zuordnung bis zur Prüfung. Liefert { positionen, anzahl }.
 */
export function katalogAufKalkulation(positionen, index, { aufschlag = 0, mindest = 75 } = {}) {
  let anzahl = 0;
  if (!index?.length) return { positionen, anzahl };
  const neu = positionen.map((pos) => {
    if ((pos.art || 'material') !== 'material' || pos.eigenerPreis || pos.artikelnummer) return pos;
    const e = einheit(pos.einheit);
    if (e === 'psch') return pos;
    const a = besterTreffer(index, pos.bezeichnung);
    if (!a || a.sicherheit < mindest || !(a.ek > 0) || einheit(a.einheit) !== e) return pos;
    anzahl++;
    return {
      ...pos, ...positionAusArtikel(a, { aufschlag }),
      bezeichnung: pos.bezeichnung, einheit: pos.einheit, menge: pos.menge,
      kiPreis: pos.einzelpreis, kiQuelle: pos.quelle || '', katalogText: a.text, katalogAuto: true,
    };
  });
  return { positionen: neu, anzahl };
}

/** Automatische Zuordnung zurücknehmen (KI-Preis und Quelle wiederherstellen). */
export function ohneKatalog(pos) {
  const { ek, artikelnummer, lieferantId, lieferant, imKatalog, kiPreis, kiQuelle, katalogText, katalogAuto, ...rest } = pos;
  return { ...rest, einzelpreis: kiPreis ?? pos.einzelpreis, quelle: kiQuelle ?? pos.quelle };
}

// ---------------------------------------------------------------------------
// Bestellung beim Großhändler
// ---------------------------------------------------------------------------
/** Material eines Projekts je Großhändler (ohne Zuordnung: "Ohne Großhändler"). */
export function bestellListe(positionen, { nurIds = null } = {}) {
  const gruppen = new Map();
  for (const pos of positionen) {
    if (nurIds && !nurIds.has(pos.id)) continue;
    const key = pos.lieferantId || '';
    if (!gruppen.has(key)) gruppen.set(key, { lieferantId: key, lieferant: pos.lieferant || 'Ohne Großhändler', zeilen: [] });
    gruppen.get(key).zeilen.push({ nr: pos.artikelnummer || '', menge: Number(pos.menge) || 0, einheit: pos.einheit || '', text: pos.bezeichnung || '' });
  }
  return [...gruppen.values()].sort((a, b) => (a.lieferantId ? 0 : 1) - (b.lieferantId ? 0 : 1) || a.lieferant.localeCompare(b.lieferant, 'de'));
}

const menge = (n) => String(Math.round(n * 1000) / 1000).replace('.', ',');

/** Bestelltext für E-Mail/WhatsApp an den Großhändler. */
export function bestellText(gruppe, { betreff = '', firma = '', kommission = '' } = {}) {
  return [
    `Bestellung${firma ? ` ${firma}` : ''}${gruppe.lieferantId ? ` bei ${gruppe.lieferant}` : ''}`,
    kommission ? `Kommission: ${kommission}` : '', betreff ? `Projekt: ${betreff}` : '', '',
    ...gruppe.zeilen.map((z) => `${menge(z.menge)} ${z.einheit}  ${z.nr ? `Art.-Nr. ${z.nr}  ` : ''}${z.text}`.replace(/\s{3,}/g, '  ').trim()),
  ].filter((z, i, a) => z !== '' || (i > 0 && a[i - 1] !== '')).join('\n');
}

/** CSV für den Webshop-Import (Schnellerfassung): Artikelnummer;Menge;Einheit;Bezeichnung */
export function bestellCsv(gruppe) {
  const q = (s) => (/[;"\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
  return ['Artikelnummer;Menge;Einheit;Bezeichnung', ...gruppe.zeilen.map((z) => [z.nr, menge(z.menge), z.einheit, z.text].map(q).join(';'))].join('\r\n');
}

// ---------------------------------------------------------------------------
// Preisvergleich zwischen Großhändlern (gleiche EAN in mehreren Katalogen)
// ---------------------------------------------------------------------------
const gueltigeEan = (ean) => /^\d{8,14}$/.test(String(ean || '').trim());

/** Alle Angebote zu einer EAN, günstigster EK zuerst. */
export function angeboteZuEan(index, ean) {
  if (!gueltigeEan(ean)) return [];
  const e = String(ean).trim();
  return (index || []).filter((x) => String(x.z[7] || '').trim() === e).map(treffer)
    .filter((a) => a.ek > 0).sort((a, b) => a.ek - b.ek);
}

/**
 * Vergleich der Katalog-Materialpositionen eines Projekts: je Position der
 * aktuelle und der günstigste Großhändler, dazu Summen je Großhändler für die
 * Artikel, die alle führen ("Komplett bei …").
 */
export function preisvergleich(positionen = [], index = []) {
  const zeilen = [];
  for (const [i, pos] of positionen.entries()) {
    if (!pos.artikelnummer || !(Number(pos.menge) > 0)) continue;
    const aktuell = artikelFuerMaterial(index, { artikelNr: pos.artikelnummer, lieferantId: pos.lieferantId, lieferant: pos.lieferant });
    if (!aktuell || !gueltigeEan(aktuell.ean)) continue;
    const angebote = angeboteZuEan(index, aktuell.ean);
    if (angebote.length < 2) continue;
    const best = angebote[0];
    const menge = Number(pos.menge);
    zeilen.push({
      index: i, id: pos.id, bezeichnung: pos.bezeichnung, menge, einheit: pos.einheit, ean: aktuell.ean,
      aktuell: { lieferantId: aktuell.lieferantId, lieferant: aktuell.lieferant, nr: aktuell.nr, ek: aktuell.ek },
      guenstigster: { lieferantId: best.lieferantId, lieferant: best.lieferant, nr: best.nr, ek: best.ek },
      angebote: angebote.map((a) => ({ lieferantId: a.lieferantId, lieferant: a.lieferant, nr: a.nr, ek: a.ek })),
      ersparnis: runde(Math.max(0, (aktuell.ek - best.ek) * menge), 2),
    });
  }
  // Summen je Großhändler über die Artikel, die er führt
  const lieferanten = new Map();
  for (const z of zeilen) {
    for (const a of z.angebote) {
      if (!lieferanten.has(a.lieferantId)) lieferanten.set(a.lieferantId, { lieferantId: a.lieferantId, lieferant: a.lieferant, summe: 0, anzahl: 0 });
      const l = lieferanten.get(a.lieferantId);
      l.summe += a.ek * z.menge;
      l.anzahl += 1;
    }
  }
  const proLieferant = [...lieferanten.values()].map((l) => ({ ...l, summe: runde(l.summe, 2), komplett: l.anzahl === zeilen.length }))
    .sort((a, b) => Number(b.komplett) - Number(a.komplett) || a.summe - b.summe);
  const aktuellSumme = runde(zeilen.reduce((n, z) => n + z.aktuell.ek * z.menge, 0), 2);
  const gemischt = runde(zeilen.reduce((n, z) => n + z.guenstigster.ek * z.menge, 0), 2);
  return { zeilen, proLieferant, aktuellSumme, gemischt, ersparnis: runde(aktuellSumme - gemischt, 2), komplettBester: proLieferant.find((l) => l.komplett) || null };
}

/**
 * Positionen auf andere Großhändler umstellen. `wahl` = Map(id → lieferantId)
 * oder "guenstigster" für alle. Mit `aufschlag` wird der VK neu berechnet.
 */
export function aufLieferantUmstellen(positionen, vergleich, { wahl = 'guenstigster', aufschlag = null } = {}) {
  const nachId = new Map(vergleich.zeilen.map((z) => [z.id, z]));
  let anzahl = 0;
  const neu = positionen.map((pos) => {
    const z = nachId.get(pos.id);
    if (!z) return pos;
    const ziel = wahl === 'guenstigster' ? z.guenstigster : z.angebote.find((a) => a.lieferantId === (wahl instanceof Map ? wahl.get(pos.id) : wahl));
    if (!ziel || ziel.lieferantId === z.aktuell.lieferantId) return pos;
    anzahl += 1;
    return { ...pos, lieferantId: ziel.lieferantId, lieferant: ziel.lieferant, artikelnummer: ziel.nr, ek: ziel.ek, ...(aufschlag !== null ? { einzelpreis: verkaufspreis(ziel.ek, aufschlag) } : {}) };
  });
  return { positionen: neu, anzahl };
}
