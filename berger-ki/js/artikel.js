// Material & Leistungen: eigener Artikelstamm (Sammlung „preise“, bisher
// „Eigene Preise“). Material mit Einkaufspreis und Aufschlag, Leistungen mit
// Zeit und Stundensatz – oder jeweils mit festem Verkaufspreis. Alte Einträge
// (nur Bezeichnung, Einheit, Preis) gelten als Material mit festem Preis.
// Reine Logik ohne DOM (tests/artikel.test.mjs).
export const ARTIKEL_ARTEN = [
  ['material', 'Material'],
  ['leistung', 'Leistung'],
];

const zahl = (v) => {
  const n = Number(String(v ?? '').trim().replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const cent = (n) => Math.round(n * 100) / 100;
const text = (v, max = 200) => String(v ?? '').trim().slice(0, max);

export const artVonArtikel = (a) => (a?.art === 'leistung' ? 'leistung' : 'material');

/** Verkaufspreis netto: fest, aus EK + Aufschlag (Material) oder aus Minuten × Stundensatz (Leistung). */
export function verkaufspreisVon(a, { stundensatz = 0, aufschlag = 0 } = {}) {
  if (a?.preisFest !== false) return cent(zahl(a?.preis));
  if (artVonArtikel(a) === 'leistung') return cent((zahl(a.minuten) / 60) * (zahl(a.stundensatz) || zahl(stundensatz)));
  const auf = a.aufschlag === '' || a.aufschlag == null ? zahl(aufschlag) : zahl(a.aufschlag);
  return cent(zahl(a.ek) * (1 + auf / 100));
}

/** Eingabe prüfen und vollständig machen. */
export function artikelDatensatz(d, { id, alt = {}, stundensatz = 0, aufschlag = 0, jetzt = new Date().toISOString() } = {}) {
  const bezeichnung = text(d.bezeichnung ?? alt.bezeichnung, 300);
  if (!bezeichnung) throw new Error('Bitte eine Bezeichnung eingeben.');
  const art = d.art === 'leistung' ? 'leistung' : d.art === 'material' ? 'material' : artVonArtikel(alt);
  const preisFest = d.preisFest === undefined ? alt.preisFest !== false : d.preisFest === true || d.preisFest === 'on' || d.preisFest === 'true';
  const a = {
    ...alt,
    id: alt.id || id,
    art,
    bezeichnung,
    beschreibung: text(d.beschreibung ?? alt.beschreibung, 1000),
    einheit: text(d.einheit ?? alt.einheit, 20) || (art === 'leistung' ? 'Std.' : 'Stk.'),
    artikelnummer: text(d.artikelnummer ?? alt.artikelnummer, 40),
    hersteller: text(d.hersteller ?? alt.hersteller, 80),
    warengruppe: text(d.warengruppe ?? alt.warengruppe, 60),
    lieferant: text(d.lieferant ?? alt.lieferant, 80),
    ek: art === 'material' ? cent(zahl(d.ek ?? alt.ek)) : 0,
    aufschlag: art === 'material' && String(d.aufschlag ?? alt.aufschlag ?? '').trim() !== '' ? zahl(d.aufschlag ?? alt.aufschlag) : '',
    minuten: art === 'leistung' ? Math.max(0, Math.round(zahl(d.minuten ?? alt.minuten))) : 0,
    stundensatz: art === 'leistung' && String(d.stundensatz ?? alt.stundensatz ?? '').trim() !== '' ? zahl(d.stundensatz ?? alt.stundensatz) : '',
    preisFest,
    geaendertAm: jetzt,
  };
  a.preis = preisFest ? cent(zahl(d.preis ?? alt.preis)) : verkaufspreisVon({ ...a, preisFest: false }, { stundensatz, aufschlag });
  if (a.preis < 0) throw new Error('Der Preis darf nicht negativ sein.');
  if (!preisFest && art === 'material' && !(a.ek > 0)) throw new Error('Bitte den Einkaufspreis angeben – oder einen festen Verkaufspreis.');
  if (!preisFest && art === 'leistung' && !(a.minuten > 0)) throw new Error('Bitte die Zeit in Minuten angeben – oder einen festen Preis.');
  return a;
}

/** Spanne in Prozent vom Verkaufspreis (nur Material mit EK). */
export function marge(a) {
  const vk = zahl(a?.preis);
  const ek = zahl(a?.ek);
  return vk > 0 && ek > 0 ? Math.round(((vk - ek) / vk) * 1000) / 10 : null;
}

/** Warengruppen in Gebrauch, alphabetisch. */
export function warengruppen(liste = []) {
  return [...new Set(liste.map((a) => text(a.warengruppe)).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'de'));
}

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');

/** Filtern nach Art, Warengruppe und Suchtext (alle Wörter müssen vorkommen). */
export function artikelFilter(liste = [], { art = '', gruppe = '', suche = '' } = {}) {
  const woerter = norm(suche).split(/\s+/).filter(Boolean);
  return liste.filter((a) => !a._geloescht)
    .filter((a) => !art || artVonArtikel(a) === art)
    .filter((a) => !gruppe || (gruppe === '-' ? !a.warengruppe : a.warengruppe === gruppe))
    .filter((a) => {
      if (!woerter.length) return true;
      const t = norm([a.bezeichnung, a.artikelnummer, a.hersteller, a.warengruppe, a.lieferant, a.beschreibung].join(' '));
      return woerter.every((w) => t.includes(w));
    })
    .sort((x, y) => String(x.bezeichnung || '').localeCompare(String(y.bezeichnung || ''), 'de'));
}

/** Angebotsposition aus einem Artikel. */
export function artikelAlsPosition(a, { menge = 1 } = {}) {
  const leistung = artVonArtikel(a) === 'leistung';
  return {
    art: leistung ? 'arbeit' : 'material',
    bezeichnung: a.bezeichnung,
    beschreibung: a.beschreibung || '',
    einheit: a.einheit || (leistung ? 'Std.' : 'Stk.'),
    menge: Number(menge) || 1,
    einzelpreis: zahl(a.preis),
    ...(!leistung && a.ek > 0 ? { ek: zahl(a.ek) } : {}),
    ...(a.artikelnummer ? { artikelnummer: a.artikelnummer } : {}),
    ...(a.lieferant ? { lieferant: a.lieferant } : {}),
    quelle: `Material & Leistungen${a.artikelnummer ? ` · Art.-Nr. ${a.artikelnummer}` : ''}`.slice(0, 80),
    artikelId: a.id,
  };
}

/** Großhandelsartikel (Datanorm/IDS) als eigenen Artikel übernehmen. */
export function artikelAusKatalog(k, { id, aufschlag = '', firmaAufschlag = 0 } = {}) {
  return artikelDatensatz({
    art: 'material', bezeichnung: k.text, einheit: k.einheit, artikelnummer: k.nr, lieferant: k.lieferant,
    hersteller: k.hersteller || '', warengruppe: k.warengruppe || '', ek: k.ek, aufschlag, preisFest: false,
  }, { id, aufschlag: Number(firmaAufschlag) || 0 });
}

// Preise aus den Stücklisten der Planer (betrieb.<schluessel>: { Bezeichnung: Preis })
export const PLANER_PREISE = [
  ['verteilerPreise', 'Verteiler und Zählerschrank'],
  ['leitungsPreise', 'Leitungsbedarf'],
  ['schalterPreise', 'Schalterprogramm'],
  ['blPreise', 'Beleuchtung'],
  ['rwmPreise', 'Rauchwarnmelder'],
  ['dnPreise', 'Datennetz'],
  ['wpPreise', 'Wärmepumpe'],
  ['klimaPreise', 'Klimaanlage'],
  ['erdungPreise', 'Erdungsanlage'],
  ['uesPreise', 'Überspannungsschutz'],
  ['nsPreise', 'Notstrom'],
  ['knxPreise', 'KNX / Smart Home'],
  ['altbauPreise', 'Altbau-Sanierung'],
];

/** Alle in Planern gespeicherten Preise als Liste (für die Ansicht „Aus den Planern“). */
export function planerPreise(betrieb = {}) {
  const liste = [];
  for (const [schluessel, planer] of PLANER_PREISE) {
    for (const [bezeichnung, preis] of Object.entries(betrieb[schluessel] || {})) {
      if (Number(preis) > 0) liste.push({ schluessel, planer, bezeichnung, preis: Number(preis) });
    }
  }
  return liste.sort((a, b) => a.planer.localeCompare(b.planer, 'de') || a.bezeichnung.localeCompare(b.bezeichnung, 'de'));
}
