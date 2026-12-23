// Berger KI Software - Angebotsvorlagen bearbeiten und Preise auf den
// aktuellen Stand bringen (Großhandelskatalog, Stundensatz, eigene Preise).
// Reine Logik (tests/vorlagen.test.mjs).
import { verkaufspreis } from './datanorm.js';

const ARTEN = ['arbeit', 'material', 'sonstiges'];
const zahl = (v) => (typeof v === 'number' ? v : Number(String(v ?? '').trim().replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')));
const r2 = (n) => Math.round(n * 100) / 100;
const istStunde = (einheit) => /^(std|h\b|stunde)/i.test(String(einheit || '').trim());

/** Prüft eine Position aus dem Formular; behält Katalogbezug und weitere Felder. */
export function vorlagePosition(e = {}, alt = {}) {
  const bezeichnung = String(e.bezeichnung ?? '').trim();
  if (!bezeichnung) throw new Error('Bitte eine Bezeichnung eingeben.');
  const menge = zahl(e.menge ?? 1);
  if (!Number.isFinite(menge) || menge <= 0 || menge > 1000000) throw new Error('Menge bitte als positive Zahl.');
  const einzelpreis = zahl(e.einzelpreis ?? 0);
  if (!Number.isFinite(einzelpreis) || einzelpreis < 0 || einzelpreis > 10000000) throw new Error('Einzelpreis bitte als Zahl ab 0.');
  const art = ARTEN.includes(e.art) ? e.art : alt.art || (istStunde(e.einheit) ? 'arbeit' : 'material');
  const pos = {
    ...alt,
    art,
    bezeichnung: bezeichnung.slice(0, 300),
    beschreibung: String(e.beschreibung ?? alt.beschreibung ?? '').trim().slice(0, 2000),
    menge: Math.round(menge * 1000) / 1000,
    einheit: String(e.einheit ?? alt.einheit ?? '').trim().slice(0, 20) || (art === 'arbeit' ? 'Std.' : 'Stk.'),
    einzelpreis: r2(einzelpreis),
    quelle: 'Vorlage',
  };
  if (!pos.beschreibung) delete pos.beschreibung;
  // Preis von Hand geändert: Katalogpreis gilt nicht mehr als geprüft
  if (alt.katalogAuto) delete pos.katalogAuto;
  return pos;
}

/** Kopf der Vorlage (Name, Betreff, Einleitung, Beschreibung). */
export function vorlageKopf(v, e = {}) {
  const name = String(e.name ?? v.name ?? '').trim();
  if (!name) throw new Error('Bitte einen Namen für die Vorlage eingeben.');
  return {
    ...v,
    name: name.slice(0, 80),
    betreff: String(e.betreff ?? v.betreff ?? '').trim().slice(0, 200) || name.slice(0, 80),
    einleitung: String(e.einleitung ?? v.einleitung ?? '').trim().slice(0, 2000),
    beschreibung: String(e.beschreibung ?? v.beschreibung ?? '').trim().slice(0, 2000),
  };
}

/** Position einfügen (index null = anhängen) oder ersetzen. */
export function vorlageMitPosition(v, index, pos, jetzt = new Date().toISOString()) {
  const positionen = (v.positionen || []).slice();
  if (index === null || index === undefined || index >= positionen.length) positionen.push(pos);
  else positionen[index] = pos;
  return { ...v, positionen, geaendertAm: jetzt };
}

export function vorlageOhnePosition(v, index, jetzt = new Date().toISOString()) {
  const positionen = (v.positionen || []).filter((_, i) => i !== index);
  if (!positionen.length) throw new Error('Eine Vorlage braucht mindestens eine Position.');
  return { ...v, positionen, geaendertAm: jetzt };
}

/** Position um eins nach oben (-1) oder unten (+1) schieben. */
export function vorlageVerschieben(v, index, richtung, jetzt = new Date().toISOString()) {
  const positionen = (v.positionen || []).slice();
  const ziel = index + richtung;
  if (ziel < 0 || ziel >= positionen.length) return v;
  [positionen[index], positionen[ziel]] = [positionen[ziel], positionen[index]];
  return { ...v, positionen, geaendertAm: jetzt };
}

const schluessel = (bez, einheit) => `${String(bez || '').trim().toLowerCase()}|${String(einheit || '').trim().toLowerCase()}`;

/**
 * Preisvorschläge je Position (nur Änderungen):
 *  1. Material mit Artikelnummer: aktueller EK aus dem Katalog + Materialaufschlag
 *  2. eigener Preis mit gleicher Bezeichnung und Einheit
 *  3. Arbeit in Stunden: aktueller Stundensatz
 * `artikel(pos)` liefert { ek, lieferant } oder null.
 */
export function vorlagePreisVorschlaege(v, { stundensatz = 0, aufschlag = 0, artikel = null, eigenePreise = [] } = {}) {
  const eigene = new Map((eigenePreise || []).filter((x) => x && Number(x.preis) > 0).map((x) => [schluessel(x.bezeichnung, x.einheit), Number(x.preis)]));
  const liste = [];
  (v.positionen || []).forEach((pos, index) => {
    const alt = Number(pos.einzelpreis) || 0;
    let neu = null;
    let grund = '';
    let ek;
    const a = pos.artikelnummer && artikel ? artikel(pos) : null;
    if (a && a.ek > 0) {
      neu = verkaufspreis(a.ek, aufschlag);
      ek = a.ek;
      grund = `Katalog${a.lieferant ? ` ${a.lieferant}` : ''}: EK ${String(r2(a.ek)).replace('.', ',')} € + ${String(aufschlag).replace('.', ',')} %`;
    } else if (eigene.has(schluessel(pos.bezeichnung, pos.einheit))) {
      neu = eigene.get(schluessel(pos.bezeichnung, pos.einheit));
      grund = 'eigener Preis';
    } else if ((pos.art || 'material') === 'arbeit' && istStunde(pos.einheit) && Number(stundensatz) > 0) {
      neu = r2(Number(stundensatz));
      grund = 'Stundensatz';
    }
    if (neu === null || Math.abs(neu - alt) < 0.005 && (ek === undefined || Number(pos.ek) === ek)) return;
    const menge = Number(pos.menge) || 0;
    liste.push({ index, bezeichnung: pos.bezeichnung, einheit: pos.einheit, menge, alt, neu: r2(neu), grund, ...(ek !== undefined ? { ek } : {}), diff: r2((neu - alt) * menge) });
  });
  return liste;
}

/** Ausgewählte Vorschläge übernehmen (auswahl: Set von Indizes; leer/null = alle). */
export function vorlagePreiseAnwenden(v, vorschlaege, { auswahl = null, jetzt = new Date().toISOString() } = {}) {
  const nehmen = vorschlaege.filter((x) => !auswahl || auswahl.has(x.index));
  if (!nehmen.length) return { vorlage: v, anzahl: 0 };
  const positionen = (v.positionen || []).slice();
  for (const x of nehmen) {
    const { katalogAuto, ...pos } = positionen[x.index];
    positionen[x.index] = { ...pos, einzelpreis: x.neu, ...(x.ek !== undefined ? { ek: x.ek } : {}) };
  }
  return { vorlage: { ...v, positionen, geaendertAm: jetzt, preiseAktualisiertAm: jetzt }, anzahl: nehmen.length };
}
