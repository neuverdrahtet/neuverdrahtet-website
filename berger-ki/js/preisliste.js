// KI liest Lieferanten-Preislisten: Excel/CSV als Text vorbereiten, Ergebnis
// der KI in „Eigene Preise“ oder in den Großhandelskatalog übernehmen.
import { entpackeZip, ausZeile, einheit as dnEinheit, verkaufspreis } from './datanorm.js';

export const MAX_TEXT = 120000;
export const MAX_ARTIKEL = 300;

const xmlText = (s) => String(s)
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');

/** Spaltenbuchstaben „AB“ → Index 27. */
const spalte = (ref) => [...String(ref).replace(/\d+/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/**
 * Excel (.xlsx) → Text, eine Zeile je Tabellenzeile, Zellen mit „ | “
 * getrennt (erstes Tabellenblatt; geteilte Texte und Inline-Texte).
 */
export async function xlsxText(bytes) {
  let dateien;
  try { dateien = await entpackeZip(bytes); } catch { throw new Error('Die Excel-Datei konnte nicht gelesen werden (nur .xlsx, nicht .xls).'); }
  const lies = (n) => { const d = dateien.find((x) => x.name === n); return d ? new TextDecoder().decode(d.bytes) : ''; };
  const geteilt = [...lies('sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)]
    .map((m) => xmlText([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')));
  const blatt = dateien.filter((d) => /^sheet\d+\.xml$/.test(d.name)).sort((a, b) => Number(a.name.match(/\d+/)[0]) - Number(b.name.match(/\d+/)[0]))[0];
  if (!blatt) throw new Error('In der Excel-Datei wurde kein Tabellenblatt gefunden.');
  const xml = new TextDecoder().decode(blatt.bytes);
  const zeilen = [];
  for (const z of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const zellen = [];
    for (const c of z[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attr = c[1];
      const innen = c[2] || '';
      const ref = /r="([A-Z]+)\d+"/.exec(attr)?.[1];
      const typ = /t="(\w+)"/.exec(attr)?.[1];
      let w = '';
      if (typ === 'inlineStr') w = xmlText([...innen.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join(''));
      else {
        const v = /<v>([\s\S]*?)<\/v>/.exec(innen)?.[1] ?? '';
        w = typ === 's' ? geteilt[Number(v)] ?? '' : xmlText(v);
      }
      const i = ref ? spalte(ref) : zellen.length;
      zellen[i] = String(w).replace(/\s+/g, ' ').trim();
    }
    const zeile = Array.from(zellen, (x) => x ?? '');
    while (zeile.length && !zeile[zeile.length - 1]) zeile.pop();
    if (zeile.some(Boolean)) zeilen.push(zeile.join(' | '));
  }
  if (!zeilen.length) throw new Error('Das Tabellenblatt ist leer.');
  return zeilen.join('\n');
}

/** Text für die KI kürzen (Kopf bleibt, Rest abgeschnitten) und melden, ob gekürzt. */
export function textFuerKi(text) {
  const t = String(text || '').replace(/\r/g, '').trim();
  if (t.length <= MAX_TEXT) return { text: t, gekuerzt: false };
  return { text: t.slice(0, t.lastIndexOf('\n', MAX_TEXT) > 0 ? t.lastIndexOf('\n', MAX_TEXT) : MAX_TEXT), gekuerzt: true };
}

const schluessel = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();

/**
 * Artikel → Einträge für „Eigene Preise“. Gleiche Bezeichnung (oder gleiche
 * Artikelnummer desselben Lieferanten) wird aktualisiert, sonst neu angelegt.
 * Preis = EK + Aufschlag; EK, Artikelnummer und Lieferant bleiben dabei.
 */
export function inEigenePreise(preise, artikel, { aufschlag = 0, lieferant = '', neueId, jetzt = new Date().toISOString() }) {
  const nachText = new Map(preise.filter((p) => !p._geloescht).map((p) => [schluessel(p.bezeichnung), p]));
  const nachNr = new Map(preise.filter((p) => !p._geloescht && p.artikelnummer).map((p) => [`${schluessel(p.lieferant)}|${p.artikelnummer}`, p]));
  const ergebnis = [];
  let neu = 0, geaendert = 0;
  for (const a of artikel) {
    const alt = (a.nr && nachNr.get(`${schluessel(lieferant)}|${a.nr}`)) || nachText.get(schluessel(a.text));
    const eintrag = {
      ...(alt || {}),
      id: alt?.id || neueId(),
      bezeichnung: a.text,
      einheit: a.einheit || alt?.einheit || 'Stk.',
      preis: verkaufspreis(a.preis, aufschlag),
      ek: a.preis,
      ...(a.nr ? { artikelnummer: a.nr } : {}),
      ...(lieferant ? { lieferant } : {}),
      quelle: 'preisliste',
      aktualisiertAm: jetzt,
    };
    if (alt) geaendert++; else neu++;
    ergebnis.push(eintrag);
    nachText.set(schluessel(a.text), eintrag);
    if (a.nr) nachNr.set(`${schluessel(lieferant)}|${a.nr}`, eintrag);
  }
  return { eintraege: ergebnis, neu, geaendert };
}

/**
 * Artikel in einen vorhandenen Katalog (Pakete eines Lieferanten) einmischen:
 * gleiche Artikelnummer wird ersetzt, ohne Nummer zählt die Bezeichnung.
 * Netto-/Listenpreis je nach Angabe der Preisliste.
 */
export function inKatalog(pakete, artikel) {
  const alle = [...pakete].sort((a, b) => (a.teil || 0) - (b.teil || 0)).flatMap((p) => (p.artikel || []).map(ausZeile));
  const index = new Map();
  alle.forEach((a, i) => { if (a.nr) index.set(`nr:${a.nr}`, i); if (!index.has(`t:${schluessel(a.text)}`)) index.set(`t:${schluessel(a.text)}`, i); });
  let neu = 0, geaendert = 0;
  for (const a of artikel) {
    const nr = a.nr || '';
    const k = nr ? `nr:${nr}` : `t:${schluessel(a.text)}`;
    const eintrag = {
      nr: nr || `KI-${schluessel(a.text).slice(0, 30).replace(/ /g, '-')}`,
      text: a.text, einheit: dnEinheit(a.einheit),
      listenpreis: a.art === 'liste' ? a.preis : null, nettopreis: a.art === 'liste' ? null : a.preis,
      rabattgruppe: a.rabattgruppe || '', warengruppe: '', ean: '',
    };
    if (index.has(k)) { alle[index.get(k)] = { ...alle[index.get(k)], ...eintrag, rabattgruppe: eintrag.rabattgruppe || alle[index.get(k)].rabattgruppe, ean: alle[index.get(k)].ean || '' }; geaendert++; }
    else { index.set(k, alle.length); index.set(`nr:${eintrag.nr}`, alle.length); alle.push(eintrag); neu++; }
  }
  return { artikel: alle, neu, geaendert };
}
