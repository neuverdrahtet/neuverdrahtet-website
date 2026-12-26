// Messwerte von der Baustelle: Monteure tragen je Stromkreis Isolations-
// widerstand, Schleifenimpedanz und RCD-Werte in der Mitarbeiter-App ein
// (auch offline), das Büro übernimmt sie ins Prüfprotokoll. Reine Logik
// (tests/runde9.test.mjs). Die Bewertung nutzt dieselben Grenzwerte wie das
// Prüfprotokoll (pruefung.js); maßgeblich bleibt die prüfende Elektrofachkraft.

import { bewerteStromkreis, neuerStromkreis, zahl, SCHUTZ } from './pruefung.js';

export const MESS_PRAEFIX = '📏 Messwerte';
export const MAX_STROMKREISE = 60;

const t = (v, n = 60) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const wert = (v) => {
  const n = zahl(v);
  return n === null || n < 0 || n > 100000 ? '' : String(n).replace('.', ',');
};

/** Ein Stromkreis aus der Eingabe (nur bekannte Felder, Zahlen als Text mit Komma). */
export function messStromkreis(d = {}) {
  return {
    nr: t(d.nr, 12),
    bezeichnung: t(d.bezeichnung, 80),
    schutz: SCHUTZ.includes(d.schutz) ? d.schutz : 'B',
    in: wert(d.in) || '16',
    rcd: d.rcd === '' || d.rcd === 'ohne' ? '' : (wert(d.rcd) || '30'),
    riso: wert(d.riso), zs: wert(d.zs), ta: wert(d.ta), ia: wert(d.ia),
  };
}

const gemessen = (sk) => ['riso', 'zs', 'ta', 'ia'].some((k) => sk[k] !== '');

/** Messung (Liste von Stromkreisen) prüfen und bereinigen. */
export function messung(d = {}) {
  const stromkreise = (Array.isArray(d.stromkreise) ? d.stromkreise : []).map(messStromkreis)
    .filter((sk) => (sk.nr || sk.bezeichnung) && gemessen(sk)).slice(0, MAX_STROMKREISE);
  if (!stromkreise.length) throw new Error('Bitte mindestens einen Stromkreis mit Messwert eintragen.');
  return { stromkreise, geraet: t(d.geraet, 80), datum: /^\d{4}-\d{2}-\d{2}$/.test(d.datum || '') ? d.datum : '' };
}

/** Bewertung je Stromkreis: { status, maengel: [Text] } – rot in der App. */
export function messBewertung(sk) {
  const b = bewerteStromkreis(sk);
  return { status: b.status, maengel: b.meldungen.filter((m) => m.art === 'mangel').map((m) => m.text), hinweise: b.meldungen.filter((m) => m.art === 'hinweis').map((m) => m.text) };
}

/** Kurztext für Akte und Push. */
export function messText(m) {
  const n = m.stromkreise.length;
  const maengel = m.stromkreise.filter((sk) => messBewertung(sk).status === 'mangel').length;
  return `${MESS_PRAEFIX}: ${n} ${n === 1 ? 'Stromkreis' : 'Stromkreise'}${maengel ? ` – ${maengel} über Grenzwert` : ' – alle im Grenzwert'}`;
}

/**
 * Messung ins Prüfprotokoll übernehmen: gleicher Stromkreis (Nr. oder
 * Bezeichnung) bekommt die Messwerte, neue Stromkreise werden angehängt.
 * Vorhandene Stammdaten (Leitung, Querschnitt …) bleiben.
 */
export function messungInPruefung(pr, m, { idFn }) {
  const key = (sk) => (sk.nr ? `nr:${String(sk.nr).toLowerCase()}` : `bz:${String(sk.bezeichnung || '').toLowerCase()}`);
  const liste = [...(pr.stromkreise || [])];
  let neu = 0;
  let aktualisiert = 0;
  for (const sk of m.stromkreise) {
    const i = liste.findIndex((x) => key(x) === key(sk) || (sk.bezeichnung && String(x.bezeichnung || '').toLowerCase() === sk.bezeichnung.toLowerCase()));
    const messwerte = Object.fromEntries(['riso', 'zs', 'ta', 'ia'].filter((k) => sk[k] !== '').map((k) => [k, sk[k]]));
    if (i >= 0) {
      liste[i] = { ...liste[i], ...messwerte };
      aktualisiert += 1;
    } else {
      liste.push({ ...neuerStromkreis({ nr: sk.nr, bezeichnung: sk.bezeichnung, schutz: sk.schutz, in: sk.in, rcd: sk.rcd }, idFn), ...messwerte });
      neu += 1;
    }
  }
  return {
    pr: { ...pr, stromkreise: liste, messgeraet: pr.messgeraet || m.geraet || '' },
    neu, aktualisiert,
  };
}

/** Offene (noch nicht übernommene) Messungen eines Projekts. */
export const offeneMessungen = (p) => (p?.messungen || []).filter((x) => !x.uebernommen);

/** Eintrag für p.messungen aus einer Meldung. */
export function messEintrag(meld, m) {
  return { id: meld.id, am: meld.am, von: meld.name || '', mitarbeiterId: meld.mitarbeiterId || '', ...m, uebernommen: '' };
}
