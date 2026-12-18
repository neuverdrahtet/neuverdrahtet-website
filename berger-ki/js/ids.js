// IDS-Connect: Warenkorb mit dem Webshop des Großhändlers austauschen.
//   WKS = Warenkorb senden (Material aus Berger KI in den Shop, dort bestellen)
//   WKE = Warenkorb empfangen (im Shop zusammenstellen, Ergebnis zurück)
//   ADL = Artikel im Shop öffnen
// Der Browser schickt ein Formular (POST, multipart) an die IDS-Adresse des
// Shops. Der Shop schickt den Warenkorb als XML im Feld „warenkorb“ an die
// hookurl zurück; das ist der Berger-KI-Server (/api/ids/rueckweg), der ihn
// an die App weiterreicht. Reine Funktionen, ohne DOM.

import { einheit as einheitAusMe, verkaufspreis } from './datanorm.js';

export const IDS_NS = 'http://www.itek.de/Shop-Anbindung/Warenkorb/';
export const IDS_VERSIONEN = ['2.5', '2.5.1'];
export const IDS_AKTIONEN = { WKS: 'Warenkorb senden', WKE: 'Warenkorb empfangen', ADL: 'Artikel anzeigen' };
const MAX_POSITIONEN = 500;

const runde = (n, s = 4) => Math.round((Number(n) || 0) * 10 ** s) / 10 ** s;
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const text = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Gespeicherte IDS-Einstellungen eines Großhändlers prüfen und bereinigen. */
export function idsEinstellungen(e = {}) {
  const url = String(e.url || '').trim();
  if (url) {
    let u;
    try { u = new URL(url); } catch { throw new Error('Die IDS-Adresse des Shops ist keine gültige Internetadresse.'); }
    if (u.protocol !== 'https:') throw new Error('Die IDS-Adresse muss mit https:// beginnen.');
  }
  return {
    url,
    kundennummer: text(e.kundennummer, 50),
    benutzer: text(e.benutzer, 50),
    version: IDS_VERSIONEN.includes(String(e.version)) ? String(e.version) : '2.5',
  };
}

export const idsBereit = (l) => !!l?.ids?.url;

// ---------------------------------------------------------------------------
// Einheiten (QU): Berger KI ↔ IDS (UN/ECE-Codes)
// ---------------------------------------------------------------------------
const QU = { 'Stk.': 'PCE', m: 'MTR', 'm²': 'MTK', 'm³': 'MTQ', kg: 'KGM', g: 'GRM', l: 'LTR', km: 'KTM', t: 'TNE', mm: 'MMT', cm: 'CMT', Paar: 'PR', Satz: 'SET', Set: 'SET' };
const AUS_QU = { PCE: 'Stk.', C62: 'Stk.', MTR: 'm', MTK: 'm²', MTQ: 'm³', KGM: 'kg', GRM: 'g', LTR: 'l', KTM: 'km', TNE: 't', MMT: 'mm', CMT: 'cm', PR: 'Paar', SET: 'Satz', DZN: 'Dtzd.', HLT: 'hl', CMK: 'cm²', CMQ: 'cm³' };

export function quAusEinheit(e) {
  return QU[einheitAusMe(e)] || 'PCE';
}
export function einheitAusQu(qu) {
  const s = String(qu || '').trim();
  return AUS_QU[s.toUpperCase()] || einheitAusMe(s);
}

// ---------------------------------------------------------------------------
// Warenkorb als XML (für WKS)
// ---------------------------------------------------------------------------
export function xmlText(v) {
  return String(v ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

const zweiStellen = (n) => String(n).padStart(2, '0');

/**
 * Positionen → Warenkorb-XML. positionen: [{ artikelnummer, menge, einheit, bezeichnung, beschreibung }].
 * Nur Positionen mit Artikelnummer und Menge > 0; die anderen kommen in `ausgelassen`.
 */
export function warenkorbXml({ positionen = [], version = '2.5', kommission = '', jetzt = new Date() }) {
  const v = IDS_VERSIONEN.includes(version) ? version : '2.5';
  const ok = [];
  const ausgelassen = [];
  for (const p of positionen) {
    const nr = String(p.artikelnummer || '').trim();
    const menge = Number(p.menge) || 0;
    if (!nr || !(menge > 0)) ausgelassen.push(p);
    else ok.push({ ...p, nr, menge });
  }
  if (!ok.length) throw new Error('Keine Position mit Artikelnummer – im Shop kann nichts zugeordnet werden.');
  if (ok.length > MAX_POSITIONEN) throw new Error(`Höchstens ${MAX_POSITIONEN} Positionen auf einmal.`);
  const datum = `${jetzt.getFullYear()}-${zweiStellen(jetzt.getMonth() + 1)}-${zweiStellen(jetzt.getDate())}`;
  const zeit = `${zweiStellen(jetzt.getHours())}:${zweiStellen(jetzt.getMinutes())}:${zweiStellen(jetzt.getSeconds())}`;
  const schema = `${IDS_NS}warenkorb_senden_${v.replace(/\./g, '_')}.xsd`;
  const el = (name, wert) => (wert === '' || wert == null ? '' : `<${name}>${xmlText(wert)}</${name}>`);
  const positionenXml = ok.map((p) => `    <OrderItem>${el('ArtNo', p.nr)}${el('Qty', String(Math.ceil(p.menge * 100 - 1e-6) / 100))}${el('QU', quAusEinheit(p.einheit))}${el('Kurztext', text(p.bezeichnung, 100))}</OrderItem>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Warenkorb xmlns="${IDS_NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${IDS_NS} ${schema}">
  <WarenkorbInfo><Date>${datum}</Date><Time>${zeit}</Time><Version>${v}</Version></WarenkorbInfo>
  <Order>
    <OrderInfo><ModeOfShipment>Lieferung</ModeOfShipment><Cur>EUR</Cur>${el('Kommission', text(kommission, 80))}</OrderInfo>
${positionenXml}
  </Order>
</Warenkorb>
`;
  return { xml, anzahl: ok.length, ausgelassen, langeNummern: ok.filter((p) => p.nr.length > 15).map((p) => p.nr) };
}

// ---------------------------------------------------------------------------
// Formular an den Shop
// ---------------------------------------------------------------------------
/**
 * Felder des Formulars für eine Aktion. lieferant.ids = { url, kundennummer, benutzer, version },
 * passwort liegt nur auf dem Gerät. Liefert { url, felder: [[name, wert], …] }.
 */
export function idsFormular({ lieferant, passwort = '', aktion, hookurl = '', warenkorb = '', artikelnummer = '' }) {
  const e = idsEinstellungen(lieferant?.ids || {});
  if (!e.url) throw new Error(`Für ${lieferant?.name || 'diesen Großhändler'} ist keine IDS-Adresse eingetragen.`);
  if (!IDS_AKTIONEN[aktion]) throw new Error('Unbekannte IDS-Aktion.');
  const felder = [['kndnr', e.kundennummer], ['name_kunde', e.benutzer], ['pw_kunde', String(passwort || '')], ['version', e.version], ['action', aktion]];
  if (aktion === 'ADL') {
    if (!String(artikelnummer).trim()) throw new Error('Keine Artikelnummer.');
    felder.push(['ghnummer', String(artikelnummer).trim().slice(0, 35)]);
  } else {
    if (!hookurl) throw new Error('Rücksprungadresse fehlt (KI-Server nicht eingerichtet).');
    if (hookurl.length > 256) throw new Error('Rücksprungadresse ist zu lang.');
    felder.push(['hookurl', hookurl]);
    if (aktion === 'WKS') {
      if (!warenkorb) throw new Error('Leerer Warenkorb.');
      felder.push(['warenkorb', warenkorb]);
    }
  }
  return { url: e.url, felder };
}

/** Rücksprungadresse: Server + Sitzung + Ziel (App-Adresse, prüft der Server). */
export function idsHookUrl(serverBasis, { sitzung, ziel }) {
  const basis = String(serverBasis || '').replace(/\/+$/, '');
  if (!basis) return '';
  return `${basis}/api/ids/rueckweg?sitzung=${encodeURIComponent(sitzung)}&ziel=${encodeURIComponent(ziel)}`;
}

// ---------------------------------------------------------------------------
// Warenkorb vom Shop lesen (WKE / Rückgabe nach WKS)
// ---------------------------------------------------------------------------
function entities(s) {
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

const elementRe = (name) => new RegExp(`<(?:[\\w.-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?${name}\\s*>`, 'i');
/** Text eines Kind-Elements (CDATA erlaubt, innere Tags entfernt, Entities aufgelöst). */
function kind(block, name) {
  const m = elementRe(name).exec(block);
  if (!m) return '';
  const ohneCdata = m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, c) => xmlText(c));
  return entities(ohneCdata.replace(/<[^>]*>/g, '')).trim();
}
function bloecke(xml, name) {
  const re = new RegExp(`<(?:[\\w.-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?${name}\\s*>`, 'gi');
  return [...xml.matchAll(re)].map((m) => m[1]);
}
const zahl = (v) => {
  const s = String(v ?? '').trim();
  if (!s) return NaN;
  return Number(s.includes(',') && !s.includes('.') ? s.replace(',', '.') : s.replace(/,/g, ''));
};

/**
 * Warenkorb-XML lesen. Liefert { version, datum, rueckgabe ('warenkorb'|'bestellung'),
 * kommission, positionen: [{ artikelnummer, ean, menge, einheit, kurztext, langtext, ek, summe, hinweis }], summe, hinweise }.
 */
export function leseWarenkorb(xml) {
  const s = String(xml || '').replace(/^\uFEFF/, '').replace(/<!--[\s\S]*?-->/g, '');
  const wurzel = /<(?:[\w.-]+:)?([\w.-]+)[\s>]/.exec(s.replace(/<\?[\s\S]*?\?>/g, '').trim());
  if (!wurzel || wurzel[1].toLowerCase() !== 'warenkorb') throw new Error('Das ist kein IDS-Warenkorb.');
  const info = bloecke(s, 'WarenkorbInfo')[0] || '';
  const rkz = kind(info, 'RueckgabeKZ') || kind(s, 'RueckgabeKZ');
  const orderInfo = bloecke(s, 'OrderInfo')[0] || '';
  const hinweise = [];
  const positionen = bloecke(s, 'OrderItem').slice(0, MAX_POSITIONEN).map((b) => {
    const ref = bloecke(b, 'RefItems')[0] || '';
    const menge = zahl(kind(b, 'Qty'));
    const basis = zahl(kind(b, 'PriceBasis'));
    const netto = zahl(kind(b, 'NetPrice'));
    const angebot = zahl(kind(b, 'OfferPrice'));
    const preis = Number.isFinite(netto) && netto > 0 ? netto : Number.isFinite(angebot) && angebot > 0 ? angebot : NaN;
    const ek = Number.isFinite(preis) ? runde(preis / (basis > 0 ? basis : 1)) : null;
    const m = Number.isFinite(menge) && menge > 0 ? runde(menge, 3) : 0;
    const fehler = kind(b, 'Fehlertext');
    const pos = {
      artikelnummer: text(kind(b, 'ArtNo') || kind(ref, 'Supplier'), 35),
      ean: text(kind(b, 'EAN'), 14),
      menge: m,
      einheit: einheitAusQu(kind(b, 'QU')),
      kurztext: text(kind(b, 'Kurztext'), 160),
      langtext: String(kind(b, 'Langtext')).slice(0, 2000),
      ek,
      summe: ek != null ? cent(ek * m) : null,
      hinweis: text([kind(b, 'Hinweis'), fehler].filter(Boolean).join(' · '), 256),
    };
    if (fehler) hinweis(hinweise, `${pos.artikelnummer || pos.kurztext}: ${fehler}`);
    return pos;
  }).filter((p) => p.artikelnummer || p.kurztext);
  if (bloecke(s, 'OrderItem').length > MAX_POSITIONEN) hinweis(hinweise, `Nur die ersten ${MAX_POSITIONEN} Positionen übernommen.`);
  if (!positionen.length) throw new Error('Der Warenkorb ist leer.');
  const ohnePreis = positionen.filter((p) => p.ek == null).length;
  if (ohnePreis) hinweis(hinweise, `${ohnePreis} Position${ohnePreis === 1 ? '' : 'en'} ohne Preis – bitte nachtragen.`);
  return {
    version: kind(info, 'Version'),
    datum: (kind(info, 'Date').match(/^\d{4}-\d{2}-\d{2}/) || [''])[0],
    rueckgabe: /bestellung/i.test(rkz) ? 'bestellung' : 'warenkorb',
    kommission: text(kind(orderInfo, 'Kommission'), 80),
    positionen,
    summe: cent(positionen.reduce((n, p) => n + (p.summe || 0), 0)),
    hinweise,
  };
}
function hinweis(liste, t) { if (!liste.includes(t)) liste.push(t); }

// ---------------------------------------------------------------------------
// Übernahme
// ---------------------------------------------------------------------------
/** Warenkorb → Materialpositionen fürs Angebot (VK = EK + Aufschlag). */
export function positionenAusWarenkorb(wk, { aufschlag = 0, lieferant = '', lieferantId = '', id = () => '' } = {}) {
  return wk.positionen.map((p) => ({
    id: id(), art: 'material', bezeichnung: p.kurztext || p.artikelnummer, beschreibung: '',
    menge: p.menge || 1, einheit: p.einheit,
    einzelpreis: p.ek != null ? verkaufspreis(p.ek, aufschlag) : 0,
    ...(p.ek != null ? { ek: p.ek } : {}),
    artikelnummer: p.artikelnummer, lieferantId, lieferant,
    quelle: `${lieferant || 'Großhandel'}${p.artikelnummer ? ` Art.-Nr. ${p.artikelnummer}` : ''}`.slice(0, 80),
    ...(lieferantId ? { imKatalog: true } : {}),
  }));
}

/** Warenkorb → ein Einkauf in der Nachkalkulation (Summe netto). */
export function einkaufAusWarenkorb(wk, { id, datum, lieferant = '' }) {
  if (!(wk.summe > 0)) throw new Error('Der Warenkorb hat keine Preise – Einkauf bitte von Hand erfassen.');
  const n = wk.positionen.length;
  return {
    id, datum, art: 'material', lieferant: text(lieferant, 80) || 'Großhandel',
    text: `${wk.rueckgabe === 'bestellung' ? 'Bestellung' : 'Warenkorb'} ${n} Artikel${wk.kommission ? ` · ${wk.kommission}` : ''}`.slice(0, 300),
    betrag: wk.summe,
  };
}

/** Lagerartikel zu den Warenkorb-Positionen finden (Artikelnummer, sonst gleicher Name). */
export function lagerZuordnung(wk, lager = []) {
  const aktiv = lager.filter((x) => x.art === 'lager' && !x._geloescht && !x.ausgemustert);
  const klein = (s) => String(s || '').trim().toLowerCase();
  return wk.positionen.map((p) => ({
    position: p,
    artikel: aktiv.find((x) => p.artikelnummer && klein(x.artikelnummer) === klein(p.artikelnummer))
      || aktiv.find((x) => p.kurztext && klein(x.name) === klein(p.kurztext)) || null,
  }));
}

/** Positionen eines Projekts für den Warenkorb (nur dieser Großhändler bzw. alle mit Artikelnummer). */
export function positionenFuerShop(positionen, lieferantId) {
  const material = (positionen || []).filter((p) => (p.art || 'material') === 'material');
  const passend = material.filter((p) => p.artikelnummer && (!lieferantId || !p.lieferantId || p.lieferantId === lieferantId));
  return { passend, ohneNummer: material.filter((p) => !p.artikelnummer), andere: material.filter((p) => p.artikelnummer && lieferantId && p.lieferantId && p.lieferantId !== lieferantId) };
}

// ---------------------------------------------------------------------------
// Übertragung im Fragment (Server → App, falls das Shop-Fenster kein opener hat)
// ---------------------------------------------------------------------------
export function base64urlAusText(t) {
  const bytes = new TextEncoder().encode(t);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function textAusBase64url(b) {
  const s = String(b || '').replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '==='.slice((s.length + 3) % 4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
