// Berger KI Software - Stückliste Schalterprogramm aus dem Leitungsbedarf:
// Einsätze, Abdeckungen/Wippen und Rahmen für Steckdosen, Schalter, Rollladen-
// taster, Datendosen und Gerätesteckdosen; Außenbereiche mit IP44-Steckdosen.
// Reine Logik (tests/schalterprogramm.test.mjs).
import { lbEingabe } from './leitungsbedarf.js';

export const GRUPPIERUNG = {
  einzeln: { name: 'jede Steckdose einzeln', je: 1 },
  paarweise: { name: 'meist 2-fach (Standard)', je: 2 },
  dreifach: { name: 'meist 3-fach', je: 3 },
};
const AUSSEN = /au(ß|ss)en|terrasse|garten|balkon|carport|hof\b/i;

/** Rahmen für n Steckdosen bei Gruppen zu je `je`: volle Gruppen plus Rest. */
export function rahmenFuer(n, je) {
  const r = { 1: 0, 2: 0, 3: 0 };
  if (!n) return r;
  r[je] += Math.floor(n / je);
  const rest = n % je;
  if (rest) r[rest] += 1;
  return r;
}

/** Stückliste je Bezeichnung; serie wird vorangestellt (z. B. „Serie X reinweiß“). */
export function schalterprogramm(eingabe, { serie = '', gruppierung = 'paarweise' } = {}) {
  const e = lbEingabe(eingabe);
  const je = (GRUPPIERUNG[gruppierung] || GRUPPIERUNG.paarweise).je;
  const m = new Map();
  const vor = String(serie || '').trim().slice(0, 60);
  const add = (bez, n, gruppe, mitSerie = true) => {
    if (!(n > 0)) return;
    const key = mitSerie && vor ? `${bez} – ${vor}` : bez;
    m.set(key, { bezeichnung: key, einheit: 'Stk.', menge: (m.get(key)?.menge || 0) + n, gruppe });
  };
  const rahmen = { 1: 0, 2: 0, 3: 0 };
  for (const x of e.raeume) {
    const aussen = AUSSEN.test(x.name);
    const sd = x.steckdosen + x.geraete;
    if (aussen) {
      add('SCHUKO-Steckdose IP44 mit Klappdeckel, Aufputz', x.steckdosen, 'Steckdosen', false);
      add('SCHUKO-Steckdose 16 A Einsatz', x.geraete, 'Steckdosen');
      add('Abdeckung für SCHUKO-Steckdose', x.geraete, 'Steckdosen');
      rahmen[1] += x.geraete;
    } else {
      add('SCHUKO-Steckdose 16 A Einsatz', sd, 'Steckdosen');
      add('Abdeckung für SCHUKO-Steckdose', sd, 'Steckdosen');
      const r = rahmenFuer(x.steckdosen, je);
      for (const k of [1, 2, 3]) rahmen[k] += r[k];
      rahmen[1] += x.geraete; // Gerätesteckdosen einzeln
    }
    add('Wechselschalter-Einsatz 10 AX', x.schalter, 'Schalter');
    add('Wippe', x.schalter, 'Schalter');
    add('Jalousietaster-Einsatz', x.rollladen, 'Rollläden');
    add('Wippe für Jalousietaster', x.rollladen, 'Rollläden');
    add('Datendose Cat. 6A 2-fach, Einsatz', x.daten, 'Daten', false);
    add('Zentralplatte für Datendose', x.daten, 'Daten');
    if (!aussen) rahmen[1] += x.schalter + x.rollladen + x.daten;
    else rahmen[1] += x.daten;
    add('Herdanschlussdose', x.herd, 'Anschlussdosen', false);
    if (aussen && x.schalter) add('Schalter IP44 Aufputz', x.schalter, 'Schalter', false);
  }
  add('Rahmen 1-fach', rahmen[1], 'Rahmen');
  add('Rahmen 2-fach', rahmen[2], 'Rahmen');
  add('Rahmen 3-fach', rahmen[3], 'Rahmen');
  const reihenfolge = ['Steckdosen', 'Schalter', 'Rollläden', 'Daten', 'Rahmen', 'Anschlussdosen'];
  return [...m.values()].sort((a, b) => reihenfolge.indexOf(a.gruppe) - reihenfolge.indexOf(b.gruppe));
}

/** Angebotspositionen (frühere Schalterprogramm-Positionen ersetzen, vor einem Nachlass). */
export function mitSpPositionen(positionen = [], liste = [], { preise = {}, id = (i) => `sp${i}` } = {}) {
  const neu = liste.map((x, i) => ({ id: id(i), art: 'material', bezeichnung: x.bezeichnung, beschreibung: 'Schalterprogramm', einheit: x.einheit, menge: x.menge, einzelpreis: Number(preise[x.bezeichnung]) || 0, quelle: 'Schalterprogramm', spAus: true }));
  const rest = positionen.filter((p) => !p.spAus);
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...neu] : [...rest.slice(0, nl), ...neu, ...rest.slice(nl)];
}
