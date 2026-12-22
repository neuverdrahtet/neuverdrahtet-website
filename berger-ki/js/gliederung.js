// Eigene Angebotsgliederung: Titel (pos.abschnitt) mit Zwischensummen.
// Vorschlag nach Räumen/Bereichen aus Bezeichnung und Beschreibung, dazu
// Hilfen zum Umbenennen, Verschieben und Auflösen. Reine Logik
// (tests/gliederung.test.mjs); Gruppierung selbst: gruppiere() in logik.js.
import { abschnittVon, hatGliederung, artVon } from './logik.js';

const MAX_TITEL = 80;
export const titelText = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TITEL);

// Räume/Bereiche: [Titel, Muster]. Reihenfolge = Vorrang bei mehreren Treffern.
const BEREICHE = [
  ['Zählerplatz & Verteilung', /z[äa]hler(schrank|platz)|unterverteil|hauptverteil|\bverteiler|sicherungskasten|\buv\b|\bhak\b|hausanschluss/i],
  ['Küche', /k[üu]che/i],
  ['Bad', /\bbad\b|badezimmer|\bwc\b|g[äa]ste-?wc|dusche/i],
  ['Wohnzimmer', /wohnzimmer|wohnbereich|esszimmer/i],
  ['Schlafzimmer', /schlafzimmer/i],
  ['Kinderzimmer', /kinderzimmer/i],
  ['Büro / Arbeitszimmer', /arbeitszimmer|\bb[üu]ro\b/i],
  ['Flur & Treppenhaus', /\bflur|diele|treppenhaus|\btreppe\b/i],
  ['Keller', /keller|waschk[üu]che|heizungsraum|hauswirtschaftsraum|\bhwr\b/i],
  ['Dachboden', /dachboden|spitzboden|dachgeschoss|\bdg\b/i],
  ['Garage & Carport', /garage|carport|wallbox|ladestation/i],
  ['Außenbereich', /au[ßs]en|garten|terrasse|balkon|fassade|hof\b|einfahrt/i],
  ['Photovoltaik & Speicher', /photovoltaik|\bpv\b|wechselrichter|stromspeicher|batteriespeicher|solarmodul/i],
  ['Netzwerk & Kommunikation', /netzwerk|\blan\b|cat\.?\s?[5-7]|router|sat-?anlage|antenne|klingel|sprechanlage/i],
];
const ALLGEMEIN = 'Allgemeine Leistungen';
const ALLGEMEIN_MUSTER = /anfahrt|entsorgung|baustelleneinrichtung|pr[üu]fung|messung|protokoll|dokumentation|kleinmaterial|befestigungsmaterial|inbetriebnahme/i;

/** Bereich einer Position aus Bezeichnung/Beschreibung/Annahme oder ''. */
export function bereichVon(pos) {
  const text = [pos?.bezeichnung, pos?.beschreibung, pos?.annahme].filter(Boolean).join(' ');
  const t = BEREICHE.find(([, m]) => m.test(text));
  return t ? t[0] : '';
}

/**
 * Vorschlag für eine Gliederung: { titel: [...], zuordnung: [Titel je Position] }
 * oder null, wenn keine sinnvolle Gliederung erkennbar ist (weniger als zwei
 * Bereiche). Zuerst Räume/Bereiche, sonst Gewerke. Positionen ohne Treffer:
 * allgemeine Leistungen (Anfahrt, Prüfung …) unter "Allgemeine Leistungen",
 * Arbeit/Material ohne Bereich zum Bereich der Nachbarposition.
 */
export function gliederungVorschlag(positionen = []) {
  const liste = positionen || [];
  if (liste.length < 2) return null;
  let zuordnung = liste.map((pos) => bereichVon(pos));
  const bereiche = new Set(zuordnung.filter(Boolean));
  if (bereiche.size < 2) {
    // Gewerke als Ersatz
    const gewerke = new Set(liste.map((pos) => titelText(pos.gewerk)).filter(Boolean));
    if (gewerke.size < 2) return null;
    zuordnung = liste.map((pos) => titelText(pos.gewerk));
  }
  // Lücken füllen: Allgemeines nach hinten, sonst Nachbarposition
  zuordnung = zuordnung.map((t, i) => {
    if (t) return t;
    if (ALLGEMEIN_MUSTER.test(`${liste[i].bezeichnung || ''} ${liste[i].beschreibung || ''}`) || artVon(liste[i]) === 'sonstiges') return ALLGEMEIN;
    for (let d = 1; d < liste.length; d++) {
      const vor = zuordnung[i - d];
      if (vor) return vor;
      const nach = zuordnung[i + d];
      if (nach) return nach;
    }
    return ALLGEMEIN;
  });
  const titel = [...new Set(zuordnung.filter((t) => t !== ALLGEMEIN))];
  if (zuordnung.includes(ALLGEMEIN)) titel.push(ALLGEMEIN);
  return { titel, zuordnung };
}

/**
 * Gliederung anwenden: Positionen erhalten ihren Titel und werden nach der
 * Reihenfolge der Titel sortiert (innerhalb eines Titels bleibt die Folge).
 */
export function gliederungAnwenden(positionen = [], zuordnung = [], titelFolge = null) {
  const folge = (titelFolge || [...new Set(zuordnung.map(titelText).filter(Boolean))]).map(titelText);
  const rang = (t) => { const i = folge.indexOf(t); return i < 0 ? folge.length : i; };
  return positionen
    .map((pos, i) => {
      const t = titelText(zuordnung[i]);
      const { abschnitt, ...rest } = pos;
      return { pos: t ? { ...rest, abschnitt: t } : rest, i, r: rang(t) };
    })
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.pos);
}

/** Titel in Reihenfolge (erstes Vorkommen). */
export function titelListe(positionen = []) {
  return [...new Set((positionen || []).map(abschnittVon).filter(Boolean))];
}

/** Titel umbenennen (leer = Titel auflösen, Positionen ohne Titel). */
export function titelUmbenennen(positionen = [], alt, neu) {
  const t = titelText(neu);
  return positionen.map((pos) => {
    if (abschnittVon(pos) !== alt) return pos;
    const { abschnitt, ...rest } = pos;
    return t ? { ...rest, abschnitt: t } : rest;
  });
}

/** Titel um eine Stelle nach oben (-1) oder unten (+1) verschieben. */
export function titelVerschieben(positionen = [], titel, richtung) {
  const folge = titelListe(positionen);
  const i = folge.indexOf(titel);
  const j = i + (richtung < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= folge.length) return positionen;
  [folge[i], folge[j]] = [folge[j], folge[i]];
  return gliederungAnwenden(positionen, positionen.map(abschnittVon), folge);
}

/** Gliederung ganz entfernen. */
export function gliederungAufheben(positionen = []) {
  return hatGliederung(positionen) ? positionen.map(({ abschnitt, ...rest }) => rest) : positionen;
}
