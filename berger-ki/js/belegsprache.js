// Belegsprache je Kunde: Angebote, Rechnungen und Mahnungen auf Deutsch oder
// Englisch. Feste Texte stehen hier; Positionstexte übersetzt die KI auf
// Wunsch (gespeichert in pos.en = { bezeichnung, beschreibung, quelle }).
import { ibanKurz } from './sepa.js';

export const BELEG_SPRACHEN = [['de', 'Deutsch'], ['en', 'English (Englisch)']];

export const belegSprache = (kunde) => (kunde?.belegsprache === 'en' ? 'en' : 'de');

const MONATE_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 22 Dec 2026 */
export function datumEn(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? `${Number(m[3])} ${MONATE_EN[Number(m[2]) - 1]} ${m[1]}` : '';
}

/** €1,234.56 (negativ: −€1,234.56) */
export function euroEn(n) {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  const s = Math.abs(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${v < 0 ? '−' : ''}€${s}`;
}

export function mengeEn(n) {
  const v = Number(n) || 0;
  return v.toLocaleString('en-GB', { maximumFractionDigits: 3 });
}

const EINHEITEN_EN = {
  'stk.': 'pcs', stk: 'pcs', stück: 'pcs', 'std.': 'h', std: 'h', stunde: 'h', stunden: 'h', h: 'h',
  psch: 'lump sum', 'psch.': 'lump sum', pauschal: 'lump sum', pausch: 'lump sum', 'pausch.': 'lump sum',
  'lfm': 'm', 'lfdm': 'm', 'lfd. m': 'm', m: 'm', 'm²': 'm²', 'm2': 'm²', 'm³': 'm³', 'm3': 'm³', kg: 'kg', t: 't', l: 'l',
  satz: 'set', set: 'set', paar: 'pair', rolle: 'roll', pak: 'pack', 'pak.': 'pack', 'pck.': 'pack', karton: 'box', tag: 'day', tage: 'days', km: 'km', 'einh.': 'unit',
};
export const einheitEn = (e) => EINHEITEN_EN[String(e || '').trim().toLowerCase()] ?? String(e || '');

export const ART_TITEL_EN = { arbeit: 'Labour', material: 'Materials', sonstiges: 'Equipment, disposal, travel & other' };

/** Übersetzung einer Position nur, wenn sie zum aktuellen deutschen Text gehört. */
export function posTextEn(pos) {
  const en = pos?.en;
  if (!en || en.quelle !== quelleVon(pos)) return null;
  return { bezeichnung: en.bezeichnung || pos.bezeichnung, beschreibung: pos.beschreibung ? (en.beschreibung || pos.beschreibung) : '' };
}
export const quelleVon = (pos) => `${pos?.bezeichnung || ''}\u241e${pos?.beschreibung || ''}`;

/**
 * Rechnungen sind festgeschrieben (Runde 26a): die englischen Texte liegen
 * deshalb neben den Positionen in beleg.uebersetzungEn [{ quelle, bezeichnung,
 * beschreibung }] und werden beim Lesen angehängt. Ältere Rechnungen mit
 * pos.en funktionieren weiter.
 */
export function positionenMitEn(beleg) {
  const liste = Array.isArray(beleg?.uebersetzungEn) ? beleg.uebersetzungEn : [];
  if (!liste.length) return beleg?.positionen || [];
  return uebersetzungAnwenden(beleg.positionen, new Map(liste.map((t) => [t.quelle, t])));
}

/** Neue Übersetzungen (Map quelle → { bezeichnung, beschreibung }) in uebersetzungEn übernehmen. */
export function uebersetzungEnMit(alt, map) {
  const neu = [...map].filter(([, t]) => t?.bezeichnung).map(([quelle, t]) => ({ quelle, bezeichnung: String(t.bezeichnung || ''), beschreibung: String(t.beschreibung || '') }));
  const ersetzt = new Set(neu.map((t) => t.quelle));
  return [...(Array.isArray(alt) ? alt : []).filter((t) => !ersetzt.has(t.quelle)), ...neu];
}

/** Positionen, deren englischer Text fehlt oder veraltet ist. */
export function fehlendeUebersetzungen(positionen) {
  return (positionen || []).filter((p) => String(p?.bezeichnung || '').trim() && !posTextEn(p));
}

/** Übersetzte Texte an die Positionen hängen (texte: [bez, beschr, bez, beschr, …]). */
export function mitUebersetzung(positionen, offen, texte) {
  const map = new Map();
  offen.forEach((p, i) => map.set(p, { bezeichnung: String(texte[2 * i] || '').trim(), beschreibung: String(texte[2 * i + 1] || '').trim(), quelle: quelleVon(p) }));
  return (positionen || []).map((p) => (map.has(p) && map.get(p).bezeichnung ? { ...p, en: map.get(p) } : p));
}

export function anredeEn(k) {
  if (k?.anrede === 'Herr' && k.nachname) return `Dear Mr ${k.nachname},`;
  if (k?.anrede === 'Frau' && k.nachname) return `Dear Ms ${k.nachname},`;
  return 'Dear Sir or Madam,';
}

export function anschriftEn(k) {
  if (!k) return [];
  const z = [];
  if (k.firma) z.push(k.firma);
  const titel = k.anrede === 'Herr' ? 'Mr' : k.anrede === 'Frau' ? 'Ms' : '';
  const person = [titel, k.vorname, k.nachname].filter(Boolean).join(' ');
  if (person) z.push(k.firma ? `Attn. ${person}` : person);
  if (k.strasse) z.push(k.strasse);
  if (k.plz || k.ort) z.push([k.plz, k.ort].filter(Boolean).join(' '));
  if (k.land && !/^(de|deutschland|germany)$/i.test(k.land)) z.push(k.land);
  return z;
}

export function steuerHinweisEn(steuerart) {
  if (steuerart === 'pv') return 'Zero VAT rate pursuant to Section 12 (3) of the German VAT Act (UStG) for the supply and installation of a photovoltaic system including battery storage.';
  if (steuerart === '13b') return 'Reverse charge pursuant to Section 13b of the German VAT Act (UStG): VAT is payable by the recipient of the service.';
  return '';
}

/** Kurztext zu Bedarfs-/Alternativposition (englisch). */
export function variantenTextEn(pos, bezug, nr) {
  if (pos.variante === 'bedarf') return 'Optional item – only if required, not included in the total';
  if (pos.variante !== 'alternativ') return '';
  if (!bezug) return 'Alternative item – not included in the total';
  return `Alternative to ${nr ? `item ${nr} ` : ''}“${posTextEn(bezug)?.bezeichnung || bezug.bezeichnung}” – not included in the total`;
}

/** Vorabinformation zur SEPA-Lastschrift (englisch). */
export function vorabInfoEn({ betrag, faelligAm, mandat, betrieb }) {
  const am = datumEn(faelligAm);
  return `We will collect the amount of ${euroEn(betrag)}${am ? ` on or after ${am}` : ''} by SEPA direct debit from your account ${ibanKurz(mandat?.iban)} (mandate reference ${mandat?.referenz || ''}, creditor ID ${String(betrieb?.glaeubigerId || '').toUpperCase()}). Please ensure sufficient funds are available; no bank transfer is needed.`;
}

/** Übersetzungen (Map: quelleVon(pos) → { bezeichnung, beschreibung }) auf eine Positionsliste anwenden. */
export function uebersetzungAnwenden(positionen, map) {
  return (positionen || []).map((p) => {
    const t = map.get(quelleVon(p));
    return t && t.bezeichnung && !posTextEn(p) ? { ...p, en: { ...t, quelle: quelleVon(p) } } : p;
  });
}
