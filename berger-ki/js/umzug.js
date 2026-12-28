/**
 * Umzug zwischen Installationen: Sicherung (JSON aus „Alle Daten exportieren“)
 * prüfen und für den neuen Bestand aufbereiten. Damit lässt sich z. B. der
 * Bestand aus einer Werkora-Installation in eine eigenständige übernehmen –
 * Mitarbeiter, Termine und Zeiten aus Werkora werden dabei zu eigenen Daten.
 */
import { zaehlerZusammen } from './logik.js';

export const UMZUG_SAMMLUNGEN = ['kunden', 'projekte', 'preise', 'vorlagen', 'vertraege', 'lieferanten', 'akte', 'mitarbeiter', 'termine', 'zeiten', 'freigaben', 'belege', 'inventar', 'fahrten', 'urlaubsantraege', 'kasse', 'subunternehmer', 'bestellungen', 'aufgaben', 'unterweisungen', 'quittungen', 'bausteine'];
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
  if (!daten || typeof daten !== 'object' || Array.isArray(daten)) throw new Error('Das ist keine Sicherung von Crafturio (JSON-Objekt erwartet).');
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

const ZEIT_FELDER = ['id', 'mitarbeiterId', 'datum', 'woche', 'startzeit', 'endzeit', 'pauseMinuten', 'dauerMinuten', 'projektId', 'taetigkeit', 'beschreibung', 'quelle', 'laeuft', 'startAm', 'uid', 'erstelltAm', 'aktualisiertAm', 'geaendertVon'];
const ganz = (n) => Math.max(0, Math.min(960, Math.round(Number(n) || 0)));

/** Werkora-Zeiteintrag ins eigene Format (nur bekannte Felder, wie in den Regeln). */
export function zeitFuerUmzug(z, wochenStart) {
  if (!z?.id || !z.mitarbeiterId || !/^\d{4}-\d{2}-\d{2}$/.test(z.datum || '')) return null;
  const d = {};
  for (const k of ZEIT_FELDER) if (z[k] !== undefined && z[k] !== null) d[k] = z[k];
  d.woche = /^\d{4}-\d{2}-\d{2}$/.test(d.woche || '') ? d.woche : wochenStart(d.datum);
  d.dauerMinuten = ganz(d.dauerMinuten);
  d.pauseMinuten = ganz(d.pauseMinuten);
  d.laeuft = d.laeuft === true;
  d.projektId = String(d.projektId || '').slice(0, 64);
  d.quelle = ['stempel', 'mitarbeiter', 'buero'].includes(d.quelle) ? d.quelle : 'buero';
  d.uid = String(d.uid || '');
  return d;
}

/**
 * Team aus Werkora in Berger KI übernehmen: Mitarbeiter (mit vorhandener
 * Akte), Termine und Zeiten unter denselben IDs. Was es in Berger KI schon
 * gibt, bleibt unangetastet (mehrfach ausführbar).
 */
export function werkoraTeamUebernahme({ mitarbeiter = [], termine = [], zeiten = [] }, vorhanden = {}, { wochenStart }) {
  const akte = (vorhanden.mitarbeiter || []).filter((m) => m.nurAkte);
  const da = (s) => new Set((vorhanden[s] || []).filter((x) => s !== 'mitarbeiter' || !x.nurAkte).map((x) => x.id));
  const maDa = da('mitarbeiter');
  const tDa = da('termine');
  const zDa = da('zeiten');
  const ma = mitarbeiterFuerUmzug(mitarbeiter, akte).filter((m) => !maDa.has(m.id));
  return {
    mitarbeiter: ma,
    termine: termine.filter((t) => t?.id && !t._geloescht && !tDa.has(t.id)).map((t) => ({ ...t, ausWerkora: true })),
    zeiten: zeiten.filter((z) => !z?._geloescht && !zDa.has(z?.id)).map((z) => zeitFuerUmzug(z, wochenStart)).filter(Boolean),
  };
}

/**
 * Einträge einer geprüften Sicherung für die Auswahl einzelner Dokumente
 * (Runde 27b): [{ schluessel: 'samm/id', samm, id, titel }].
 */
export function sicherungEintraege(p) {
  const titel = (samm, d) => String(
    (samm === 'kunden' && ([d.firma, [d.vorname, d.nachname].filter(Boolean).join(' ')].filter(Boolean).join(' – ')))
    || (samm === 'projekte' && [d.titel, d.rechnung?.nummer || d.angebot?.nummer].filter(Boolean).join(' · '))
    || d.titel || d.name || d.bezeichnung || d.nummer || d.lieferant || d.betreff || d.datum || d.id,
  ).slice(0, 120);
  const liste = [];
  for (const [samm, docs] of Object.entries(p?.sammlungen || {})) for (const d of docs) liste.push({ schluessel: `${samm}/${d.id}`, samm, id: d.id, titel: titel(samm, d) });
  return liste;
}

/**
 * Nur die gewählten Einträge (Menge von 'samm/id') und optional die
 * Firmendaten aus einer geprüften Sicherung – gleiche Form wie sicherungPruefen.
 */
export function sicherungAuswahl(p, auswahl, { betrieb = false } = {}) {
  const gewaehlt = auswahl instanceof Set ? auswahl : new Set(auswahl || []);
  const sammlungen = {};
  const anzahl = {};
  for (const [samm, docs] of Object.entries(p?.sammlungen || {})) {
    const liste = docs.filter((d) => gewaehlt.has(`${samm}/${d.id}`));
    if (liste.length) { sammlungen[samm] = liste; anzahl[samm] = liste.length; }
  }
  const gesamt = Object.values(anzahl).reduce((s, n) => s + n, 0);
  return { ...p, betrieb: betrieb ? p.betrieb : null, sammlungen, anzahl, gesamt };
}
