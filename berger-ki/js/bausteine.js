// Leistungsbausteine: wiederkehrende Leistungen wie „Steckdose komplett“ aus
// Material, Arbeitszeit und Sonstigem – mit einem Tipp ins Angebot. Material
// kann an einen Großhandelsartikel (Datanorm) oder an „Eigene Preise“
// gebunden sein: Der Preis folgt dann dem aktuellen Einkaufspreis bzw. der
// Preisliste, Arbeit dem Stundensatz. Reine Logik (tests/bausteine.test.mjs).

import { verkaufspreis } from './datanorm.js';

export const TEIL_ARTEN = { material: 'Material', arbeit: 'Arbeit', sonstiges: 'Sonstiges' };

const zahl = (v) => {
  if (v === '' || v === null || v === undefined) return NaN;
  return typeof v === 'number' ? v : Number(String(v).trim().replace(/\./g, (m, i, s) => (s.includes(',') ? '' : m)).replace(',', '.'));
};
const txt = (v, n) => String(v ?? '').trim().slice(0, n);
const cent = (n) => Math.round(n * 100) / 100;

/** Einen Bestandteil prüfen. Arbeit in Minuten oder Stunden → Menge in Std. */
export function bausteinTeil(e = {}, { id } = {}) {
  const art = TEIL_ARTEN[e.art] ? e.art : 'material';
  let menge = zahl(e.menge);
  let einheit = txt(e.einheit, 12) || (art === 'arbeit' ? 'Std.' : 'Stk.');
  if (art === 'arbeit' && Number.isFinite(zahl(e.minuten)) && !Number.isFinite(menge)) { menge = zahl(e.minuten) / 60; einheit = 'Std.'; }
  const t = {
    id: e.id || id,
    art,
    bezeichnung: txt(e.bezeichnung, 200),
    menge: Number.isFinite(menge) ? Math.round(menge * 10000) / 10000 : NaN,
    einheit,
    preis: Number.isFinite(zahl(e.preis)) ? cent(zahl(e.preis)) : null,
  };
  if (!t.bezeichnung) throw new Error('Bitte jeden Bestandteil benennen.');
  if (!(t.menge > 0)) throw new Error(`„${t.bezeichnung}“: Menge muss größer als 0 sein.`);
  if (t.preis !== null && t.preis < 0) throw new Error(`„${t.bezeichnung}“: Preis darf nicht negativ sein.`);
  if (e.artikel?.lieferantId && e.artikel?.nr && art === 'material') {
    t.artikel = { lieferantId: String(e.artikel.lieferantId), nr: String(e.artikel.nr), lieferant: txt(e.artikel.lieferant, 80), text: txt(e.artikel.text, 200), ek: Number(e.artikel.ek) || 0 };
  } else if (e.preisId && art !== 'arbeit') t.preisId = String(e.preisId);
  if (art === 'arbeit' && e.eigenerSatz && t.preis !== null) t.eigenerSatz = true;
  if (t.preis === null && !t.artikel && !t.preisId && art !== 'arbeit') throw new Error(`„${t.bezeichnung}“: Bitte einen Preis angeben oder einen Artikel wählen.`);
  return t;
}

/** Baustein aus dem Formular. */
export function baustein(e = {}, { alt = null, id, jetzt = new Date().toISOString(), uidFn = () => Math.random().toString(36).slice(2, 10) } = {}) {
  const b = {
    ...(alt || {}),
    id: alt?.id || id,
    titel: txt(e.titel, 120),
    beschreibung: txt(e.beschreibung, 1000),
    einheit: txt(e.einheit, 12) || 'Stk.',
    gruppe: txt(e.gruppe, 60),
    teile: (e.teile || []).map((t) => bausteinTeil(t, { id: uidFn() })),
    erstelltAm: alt?.erstelltAm || jetzt,
    geaendertAm: jetzt,
  };
  if (!b.titel) throw new Error('Bitte einen Namen für den Baustein eingeben.');
  if (!b.teile.length) throw new Error('Ein Baustein braucht mindestens einen Bestandteil.');
  return b;
}

/**
 * Aktueller Preis eines Bestandteils. ctx: { stundensatz, aufschlag,
 * artikel(lieferantId, nr) → Katalogartikel|null, preise: [{ id, preis }] }.
 */
export function teilPreis(t, ctx = {}) {
  if (t.art === 'arbeit') {
    if (t.eigenerSatz && t.preis !== null) return { preis: t.preis, quelle: 'fest' };
    return { preis: cent(Number(ctx.stundensatz) || t.preis || 0), quelle: 'stundensatz' };
  }
  if (t.artikel) {
    const a = ctx.artikel?.(t.artikel.lieferantId, t.artikel.nr);
    if (a && a.ek > 0) return { preis: verkaufspreis(a.ek, ctx.aufschlag), quelle: 'katalog', ek: a.ek, ekAlt: t.artikel.ek, artikel: a };
    if (t.preis !== null) return { preis: t.preis, quelle: 'katalog-fehlt' };
    return { preis: verkaufspreis(t.artikel.ek || 0, ctx.aufschlag), quelle: 'katalog-fehlt', ek: t.artikel.ek || 0 };
  }
  if (t.preisId) {
    const pr = (ctx.preise || []).find((x) => x.id === t.preisId && !x._geloescht);
    if (pr) return { preis: cent(Number(pr.preis) || 0), quelle: 'preis' };
    return { preis: t.preis ?? 0, quelle: 'preis-fehlt' };
  }
  return { preis: t.preis ?? 0, quelle: 'fest' };
}

/** Preis je Baustein-Einheit, getrennt nach Arbeit/Material/Sonstiges. */
export function bausteinPreis(b, ctx = {}) {
  const teile = (b.teile || []).map((t) => ({ ...t, ...teilPreis(t, ctx) }));
  const summe = (art) => cent(teile.filter((t) => t.art === art).reduce((n, t) => n + t.menge * t.preis, 0));
  const arbeit = summe('arbeit');
  const material = summe('material');
  const sonstiges = summe('sonstiges');
  return {
    teile,
    arbeit, material, sonstiges,
    gesamt: cent(arbeit + material + sonstiges),
    stunden: Math.round(teile.filter((t) => t.art === 'arbeit').reduce((n, t) => n + t.menge, 0) * 10000) / 10000,
    fehlt: teile.filter((t) => /-fehlt$/.test(t.quelle)).length,
    geaendert: teile.filter((t) => t.quelle === 'katalog' && t.ekAlt && Math.abs(t.ek - t.ekAlt) >= 0.005).length,
  };
}

/** Positionen fürs Angebot: je Bestandteil eine Position, Menge × Anzahl. */
export function positionenAusBaustein(b, anzahl, ctx = {}, { uidFn = () => Math.random().toString(36).slice(2, 10) } = {}) {
  const n = zahl(anzahl);
  if (!(n > 0)) throw new Error('Bitte eine Anzahl größer als 0 eingeben.');
  return bausteinPreis(b, ctx).teile.map((t) => {
    const pos = {
      id: uidFn(),
      art: t.art,
      gewerk: b.gruppe || '',
      bezeichnung: t.bezeichnung,
      beschreibung: '',
      menge: Math.round(t.menge * n * 10000) / 10000,
      einheit: t.einheit,
      einzelpreis: t.preis,
      quelle: `Baustein ${b.titel}`.slice(0, 80),
      baustein: { id: b.id, titel: b.titel, teil: t.id },
    };
    if (t.quelle === 'katalog') Object.assign(pos, { ek: t.ek, artikelnummer: t.artikel.nr, lieferantId: t.artikel.lieferantId, lieferant: t.artikel.lieferant, imKatalog: true });
    if (t.quelle === 'preis') pos.eigenerPreis = true;
    return pos;
  });
}

/**
 * Neue Positionen anfügen; gleiche Bestandteile desselben Bausteins mit
 * gleichem Preis und gleicher Einheit werden zusammengezählt.
 */
export function bausteinEinfuegen(positionen = [], neue = []) {
  const liste = positionen.slice();
  let zusammen = 0;
  for (const pos of neue) {
    const i = liste.findIndex((x) => x.baustein && x.baustein.id === pos.baustein.id && x.baustein.teil === pos.baustein.teil && x.einzelpreis === pos.einzelpreis && x.einheit === pos.einheit && !x.variante);
    if (i >= 0) { liste[i] = { ...liste[i], menge: Math.round((Number(liste[i].menge) + pos.menge) * 10000) / 10000 }; zusammen++; } else liste.push(pos);
  }
  return { positionen: liste, zusammen };
}

/** Baustein aus Positionen eines Projekts (Mengen geteilt durch die Anzahl). */
export function bausteinAusPositionen(positionen, { titel, anzahl = 1, einheit = 'Stk.' } = {}) {
  const n = zahl(anzahl) > 0 ? zahl(anzahl) : 1;
  return {
    titel, einheit,
    teile: positionen.map((p) => ({
      art: ['arbeit', 'material', 'sonstiges'].includes(p.art) ? p.art : /^std/i.test(p.einheit || '') ? 'arbeit' : 'material',
      bezeichnung: p.bezeichnung, menge: Math.round(((Number(p.menge) || 0) / n) * 10000) / 10000, einheit: p.einheit, preis: Number(p.einzelpreis) || 0,
      ...(p.artikelnummer && p.lieferantId ? { artikel: { lieferantId: p.lieferantId, nr: p.artikelnummer, lieferant: p.lieferant || '', text: p.bezeichnung, ek: Number(p.ek) || 0 } } : {}),
    })),
  };
}

/** Vorlagen für den Start (Elektro). */
export const BAUSTEIN_BEISPIELE = [
  { titel: 'Steckdose komplett (UP)', gruppe: 'Elektro', teile: [
    { art: 'material', bezeichnung: 'Schuko-Steckdose UP inkl. Rahmen', menge: 1, einheit: 'Stk.', preis: 9.5 },
    { art: 'material', bezeichnung: 'Gerätedose UP', menge: 1, einheit: 'Stk.', preis: 0.8 },
    { art: 'material', bezeichnung: 'NYM-J 3×1,5 mm²', menge: 5, einheit: 'm', preis: 0.95 },
    { art: 'arbeit', bezeichnung: 'Schlitzen, Leitung verlegen, Dose setzen, anschließen', menge: 0.75, einheit: 'Std.' },
  ] },
  { titel: 'Lichtauslass mit Schalter', gruppe: 'Elektro', teile: [
    { art: 'material', bezeichnung: 'Ausschalter UP inkl. Wippe und Rahmen', menge: 1, einheit: 'Stk.', preis: 8.9 },
    { art: 'material', bezeichnung: 'Gerätedose / Abzweigdose', menge: 2, einheit: 'Stk.', preis: 0.8 },
    { art: 'material', bezeichnung: 'NYM-J 3×1,5 mm²', menge: 8, einheit: 'm', preis: 0.95 },
    { art: 'arbeit', bezeichnung: 'Leitung verlegen, Schalter und Auslass setzen, anschließen', menge: 1, einheit: 'Std.' },
  ] },
  { titel: 'Netzwerkdose Cat 6A', gruppe: 'Elektro', teile: [
    { art: 'material', bezeichnung: 'Datendose 2× RJ45 Cat 6A UP', menge: 1, einheit: 'Stk.', preis: 24 },
    { art: 'material', bezeichnung: 'Verlegekabel Cat 7', menge: 15, einheit: 'm', preis: 0.9 },
    { art: 'arbeit', bezeichnung: 'Kabel verlegen, Dose setzen, auflegen und messen', menge: 1.25, einheit: 'Std.' },
  ] },
];
