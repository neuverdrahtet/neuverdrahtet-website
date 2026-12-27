// Lieferantenbewertung: je Großhändler aus den vorhandenen Daten –
// Liefertreue (Liefertermin gegen Wareneingang), Lieferzeit, Retouren,
// Abweichungen bei der Rechnungsprüfung, gezogenes Skonto und Preisniveau aus
// Preisanfragen. Daraus ein Punktwert (0–100) mit Rangliste und Vorschlag für
// neue Bestellungen. Reine Logik (tests/runde17.test.mjs).

import { gleicherLieferant } from './rechnungspruefung.js';

export const GEWICHTE = { liefertreue: 35, lieferzeit: 15, retouren: 15, rechnungen: 20, preis: 15 };
export const BEWERTUNG_MONATE = 12;

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const tage = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const minus = (iso, monate) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - monate); return d.toISOString().slice(0, 10); };
const quote = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);

/** Gruppe für einen Lieferantennamen finden oder anlegen. */
function gruppeFuer(gruppen, name) {
  const n = String(name || '').trim();
  if (!n) return null;
  let g = gruppen.find((x) => gleicherLieferant(x.name, n) || x.name.toLowerCase() === n.toLowerCase());
  if (!g) {
    g = { name: n, bestellungen: 0, mitTermin: 0, puenktlich: 0, verspaetet: 0, verspaetungTage: 0, lieferzeiten: [], offenVerzug: 0, bestellwert: 0, retouren: 0, retourenWert: 0, rechnungen: 0, abweichungen: 0, abweichungBetrag: 0, skontoGezogen: 0, skontoMoeglich: 0, preisVergleiche: 0, bestpreise: 0, preisAbstand: [] };
    gruppen.push(g);
  }
  return g;
}

/**
 * Bewertung aller Lieferanten im Zeitraum (Standard: 12 Monate bis heute).
 * Eingaben: bestellungen (inkl. Retouren), belege (Eingangsrechnungen),
 * projekte (für Preisanfragen), lieferanten (Stammdaten, für Namen).
 */
export function lieferantenBewertung({ bestellungen = [], belege = [], projekte = [], lieferanten = [] } = {}, { heute, monate = BEWERTUNG_MONATE } = {}) {
  const ab = minus(heute, monate);
  const gruppen = [];
  for (const l of lieferanten || []) if (!l._geloescht && l.name) gruppeFuer(gruppen, l.name);

  for (const b of bestellungen || []) {
    if (b._geloescht || b.status === 'entwurf' || b.status === 'storniert') continue;
    const datum = (b.bestelltAm || b.erstelltAm || '').slice(0, 10);
    if (!ISO.test(datum) || datum < ab || datum > heute) continue;
    const g = gruppeFuer(gruppen, b.lieferant);
    if (!g) continue;
    if (b.retoure) { g.retouren++; g.retourenWert = cent(g.retourenWert + (Number(b.betrag) || 0)); continue; }
    g.bestellungen++;
    g.bestellwert = cent(g.bestellwert + (b.positionen || []).reduce((n, p) => n + (Number(p.menge) || 0) * (Number(p.ek ?? p.preis) || 0), 0));
    const lieferungen = (b.lieferungen || []).filter((l) => ISO.test(l.datum || '')).map((l) => l.datum).sort();
    const komplett = b.status === 'geliefert' ? lieferungen.at(-1) : '';
    if (lieferungen.length) g.lieferzeiten.push(Math.max(0, tage(datum, lieferungen[0])));
    if (ISO.test(b.liefertermin || '')) {
      if (komplett) {
        g.mitTermin++;
        const spaet = tage(b.liefertermin, komplett);
        if (spaet <= 0) g.puenktlich++; else { g.verspaetet++; g.verspaetungTage += spaet; }
      } else if (b.liefertermin < heute) { g.mitTermin++; g.verspaetet++; g.offenVerzug++; g.verspaetungTage += tage(b.liefertermin, heute); }
    }
  }

  for (const r of belege || []) {
    if (r._geloescht || !ISO.test(r.datum || '') || r.datum < ab || r.datum > heute) continue;
    if (r.art && !['material', 'fremd'].includes(r.art) && !r.pruefung) continue;
    const g = gruppeFuer(gruppen, r.lieferant);
    if (!g) continue;
    g.rechnungen++;
    if (r.pruefung?.ergebnis === 'abweichung') { g.abweichungen++; g.abweichungBetrag = cent(g.abweichungBetrag + (Number(r.pruefung.differenz) || 0)); }
    if (r.skontoGezogen > 0) g.skontoGezogen = cent(g.skontoGezogen + r.skontoGezogen);
    if (r.skonto?.prozent > 0) g.skontoMoeglich++;
  }

  for (const p of projekte || []) {
    for (const a of p.preisanfragen || []) {
      if (!ISO.test(a.datum || '') || a.datum < ab) continue;
      const mitAntwort = (a.lieferanten || []).filter((l) => l.antwortAm && l.preise);
      if (mitAntwort.length < 2) continue;
      for (const pos of a.positionen || []) {
        const preise = mitAntwort.filter((l) => l.preise[pos.posId] != null && Number(l.preise[pos.posId]) > 0).map((l) => ({ l, preis: Number(l.preise[pos.posId]) }));
        if (preise.length < 2) continue;
        const min = Math.min(...preise.map((x) => x.preis));
        for (const { l, preis } of preise) {
          const g = gruppeFuer(gruppen, l.name);
          if (!g) continue;
          g.preisVergleiche++;
          if (preis <= min + 0.0001) g.bestpreise++;
          g.preisAbstand.push((preis - min) / min);
        }
      }
    }
  }

  const liste = gruppen.map((g) => {
    const schnittLieferzeit = g.lieferzeiten.length ? Math.round((g.lieferzeiten.reduce((n, x) => n + x, 0) / g.lieferzeiten.length) * 10) / 10 : null;
    const teil = {
      liefertreue: g.mitTermin ? g.puenktlich / g.mitTermin : null,
      lieferzeit: schnittLieferzeit === null ? null : Math.max(0, Math.min(1, (10 - schnittLieferzeit) / 9)),
      retouren: g.bestellungen ? Math.max(0, 1 - (g.retouren / g.bestellungen) * 4) : null,
      rechnungen: g.rechnungen ? Math.max(0, 1 - (g.abweichungen / g.rechnungen) * 2) : null,
      preis: g.preisAbstand.length ? Math.max(0, 1 - (g.preisAbstand.reduce((n, x) => n + x, 0) / g.preisAbstand.length) * 5) : null,
    };
    let summe = 0, gewicht = 0;
    for (const [k, w] of Object.entries(GEWICHTE)) if (teil[k] !== null) { summe += teil[k] * w; gewicht += w; }
    const punkte = gewicht >= 30 ? Math.round((summe / gewicht) * 100) : null;
    const hinweise = [];
    if (g.offenVerzug) hinweise.push(`${g.offenVerzug} Bestellung${g.offenVerzug === 1 ? '' : 'en'} überfällig`);
    if (g.verspaetet) hinweise.push(`${g.verspaetet}× zu spät (Ø ${Math.round(g.verspaetungTage / g.verspaetet)} Tage)`);
    if (g.abweichungen) hinweise.push(`${g.abweichungen} Rechnung${g.abweichungen === 1 ? '' : 'en'} mit Abweichung${g.abweichungBetrag > 0 ? ` (${String(g.abweichungBetrag.toFixed(2)).replace('.', ',')} €)` : ''}`);
    if (g.retouren) hinweise.push(`${g.retouren} Retoure${g.retouren === 1 ? '' : 'n'}`);
    if (g.skontoGezogen) hinweise.push(`Skonto gezogen: ${String(g.skontoGezogen.toFixed(2)).replace('.', ',')} €`);
    return {
      name: g.name, punkte, teil,
      note: punkte === null ? '' : punkte >= 80 ? 'A' : punkte >= 60 ? 'B' : 'C',
      bestellungen: g.bestellungen, bestellwert: g.bestellwert, mitTermin: g.mitTermin, puenktlich: g.puenktlich, liefertreue: quote(g.puenktlich, g.mitTermin), schnittLieferzeit,
      offenVerzug: g.offenVerzug, retouren: g.retouren, retourenWert: g.retourenWert, rechnungen: g.rechnungen, abweichungen: g.abweichungen, abweichungBetrag: g.abweichungBetrag,
      skontoGezogen: g.skontoGezogen, preisVergleiche: g.preisVergleiche, bestpreisQuote: quote(g.bestpreise, g.preisVergleiche), hinweise,
    };
  }).filter((x) => x.bestellungen || x.rechnungen || x.preisVergleiche || x.retouren);
  return liste.sort((a, b) => (b.punkte ?? -1) - (a.punkte ?? -1) || b.bestellungen - a.bestellungen || a.name.localeCompare(b.name));
}

/** Vorschlag für eine neue Bestellung: bester bewerteter Lieferant (mit Mindestdaten). */
export function besterLieferant(bewertung = [], { ausser = '' } = {}) {
  return bewertung.find((x) => x.punkte !== null && x.bestellungen >= 2 && (!ausser || !gleicherLieferant(x.name, ausser))) || null;
}

/** Bewertung eines Lieferanten nach Namen. */
export const bewertungFuer = (bewertung = [], name = '') => bewertung.find((x) => gleicherLieferant(x.name, name) || x.name.toLowerCase() === String(name).toLowerCase()) || null;

/** CSV (Semikolon). */
export function bewertungCsv(liste = []) {
  const z = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
  const kopf = ['Lieferant', 'Punkte', 'Note', 'Bestellungen', 'Liefertreue %', 'Ø Lieferzeit (Tage)', 'Retouren', 'Rechnungen', 'mit Abweichung', 'Abweichung €', 'Skonto gezogen €', 'Bestpreis-Quote %'];
  const zeilen = liste.map((x) => [x.name, z(x.punkte), x.note, x.bestellungen, z(x.liefertreue), z(x.schnittLieferzeit), x.retouren, x.rechnungen, x.abweichungen, z(x.abweichungBetrag), z(x.skontoGezogen), z(x.bestpreisQuote)]);
  return [kopf, ...zeilen].map((r) => r.map((c) => (/[;"\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(';')).join('\r\n');
}
