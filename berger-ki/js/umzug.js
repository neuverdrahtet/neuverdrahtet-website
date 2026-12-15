/**
 * Umzug zwischen Installationen: Sicherung (JSON aus „Alle Daten exportieren“)
 * prüfen und für den neuen Bestand aufbereiten. Damit lässt sich z. B. der
 * Bestand aus einer Werkora-Installation in eine eigenständige übernehmen –
 * Mitarbeiter, Termine und Zeiten aus Werkora werden dabei zu eigenen Daten.
 */
import { zaehlerZusammen } from './logik.js';

export const UMZUG_SAMMLUNGEN = ['kunden', 'projekte', 'preise', 'vorlagen', 'vertraege', 'lieferanten', 'akte', 'mitarbeiter', 'termine', 'zeiten', 'freigaben'];
export const SICHERUNG_FORMAT = 2;

const ID = /^[A-Za-z0-9_.-]{1,200}$/;
// Felder, die nur in der alten Installation Sinn ergeben
const BETRIEB_WEG = ['uebernommenIn', 'uebernommenAm', 'abo', 'kontingent'];
const MA_FELDER = ['name', 'farbe', 'funktion', 'telefon', 'email', 'wochenstunden', 'austrittsdatum', 'eintrittsdatum', 'geburtsdatum'];

/** Werkora-Mitarbeiter (öffentlich + voll) und eigene Akte zu einem Datensatz im eigenen Format. */
export function mitarbeiterFuerUmzug(werkoraMa = [], akte = []) {
  const akteById = Object.fromEntries(akte.map((a) => [a.id, a]));
  const ids = new Set([...werkoraMa.map((m) => m.id), ...akte.map((a) => a.id)]);
  return [...ids].filter((id) => id).map((id) => {
    const w = werkoraMa.find((m) => m.id === id) || {};
    const basis = { id };
    for (const k of MA_FELDER) if (w[k] !== undefined && w[k] !== null && w[k] !== '') basis[k] = w[k];
    if (!basis.name) basis.name = [w.vorname, w.nachname].filter(Boolean).join(' ');
    const { nurAkte, ...eigen } = akteById[id] || {};
    return { ...basis, ...eigen, id, name: basis.name || eigen.name || 'Mitarbeiter', ausWerkora: !!werkoraMa.length && !!w.id };
  }).filter((m) => m.name);
}

/** Prüft eine Sicherung und liefert { betrieb, sammlungen, anzahl, gesamt, quelle }. */
export function sicherungPruefen(daten) {
  if (!daten || typeof daten !== 'object' || Array.isArray(daten)) throw new Error('Das ist keine Sicherung von Berger KI (JSON-Objekt erwartet).');
  const sammlungen = {};
  const anzahl = {};
  for (const s of UMZUG_SAMMLUNGEN) {
    if (daten[s] === undefined) continue;
    if (!Array.isArray(daten[s])) throw new Error(`Sicherung beschädigt: „${s}“ ist keine Liste.`);
    const gesehen = new Set();
    const liste = [];
    for (const d of daten[s]) {
      if (!d || typeof d !== 'object' || d._geloescht) continue;
      const id = String(d.id ?? '');
      if (!ID.test(id)) throw new Error(`Sicherung beschädigt: ungültige ID in „${s}“.`);
      if (gesehen.has(id)) continue;
      gesehen.add(id);
      liste.push(d);
    }
    sammlungen[s] = liste;
    anzahl[s] = liste.length;
  }
  const betrieb = daten.betrieb && typeof daten.betrieb === 'object' && !Array.isArray(daten.betrieb) ? { ...daten.betrieb } : null;
  if (betrieb) for (const k of BETRIEB_WEG) delete betrieb[k];
  const gesamt = Object.values(anzahl).reduce((s, n) => s + n, 0);
  if (!betrieb && !gesamt) throw new Error('Die Sicherung enthält keine Daten.');
  return { betrieb, sammlungen, anzahl, gesamt, quelle: daten.quelle === 'werkora' ? 'werkora' : 'eigen' };
}

/** Firmendaten für den neuen Bestand: Sicherung übernimmt, Nummernkreise laufen nie rückwärts. */
export function betriebFuerUmzug(aktuell = {}, ausSicherung = {}) {
  return { ...(aktuell || {}), ...(ausSicherung || {}), ...zaehlerZusammen(aktuell || {}, ausSicherung || {}), eingerichtet: true };
}

/** Kurztext für die Rückfrage vor dem Einlesen. */
export function sicherungText(p) {
  const namen = { kunden: 'Kunden', projekte: 'Projekte', preise: 'Preise', vorlagen: 'Vorlagen', vertraege: 'Verträge', lieferanten: 'Lieferanten', akte: 'Akten-Einträge', mitarbeiter: 'Mitarbeiter', termine: 'Termine', zeiten: 'Zeiten', freigaben: 'Wochenfreigaben' };
  const teile = Object.entries(p.anzahl).filter(([, n]) => n).map(([s, n]) => `${n} ${namen[s]}`);
  return `${p.betrieb ? 'Firmendaten, ' : ''}${teile.join(', ') || 'keine Einträge'}`;
}
