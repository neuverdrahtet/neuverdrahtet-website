// Löschfristen und Aufbewahrung (DSGVO): welche Kundendaten und Anfragen weg
// dürfen bzw. müssen, welche nur noch für die gesetzliche Aufbewahrung
// liegen (gesperrt), Anonymisieren mit Protokoll.
// Aufbewahrung (Stand 2025): Buchungsbelege/Rechnungen 8 Jahre, Handels- und
// Geschäftsbriefe (z. B. Angebote) 6 Jahre, jeweils ab Ende des Kalenderjahres.
// Reine Logik (tests/runde18.test.mjs). Keine Rechtsberatung.
import { alleRechnungsbelege } from './logik.js';

export const LOESCH_STANDARD = { kundenInaktivJahre: 3, anfragenMonate: 12, mitarbeiterJahre: 3 };
export const AUFBEWAHRUNG = { beleg: 8, brief: 6 };
export const LOESCH_HINWEIS = 'Fristen nach Stand 2025: Rechnungen und Buchungsbelege 8 Jahre, Geschäftsbriefe und Angebote 6 Jahre, jeweils ab Ende des Kalenderjahres. Laufende Verfahren, Gewährleistung und offene Forderungen verlängern die Aufbewahrung. Keine Rechtsberatung – im Zweifel mit Steuerbüro oder Datenschutzbeauftragtem klären.';
export const MAX_PROTOKOLL = 200;

const datum = (s) => (/^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? String(s).slice(0, 10) : '');
const maxDatum = (...l) => l.map(datum).filter(Boolean).sort().pop() || '';
const jahrEnde = (iso, jahre) => (iso ? `${Number(iso.slice(0, 4)) + jahre}-12-31` : '');
const plusJahre = (iso, n) => (iso ? `${Number(iso.slice(0, 4)) + n}${iso.slice(4, 10)}` : '');
const plusMonate = (iso, n) => {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
};

/** Einstellungen (betrieb.loeschfristen) mit Standardwerten. */
export function loeschEinstellungen(betrieb = {}) {
  const e = betrieb.loeschfristen || {};
  const n = (k, min, max) => { const v = Number(e[k]); return Number.isFinite(v) && e[k] !== '' && e[k] != null ? Math.max(min, Math.min(max, Math.round(v))) : LOESCH_STANDARD[k]; };
  return { kundenInaktivJahre: n('kundenInaktivJahre', 1, 30), anfragenMonate: n('anfragenMonate', 1, 120), mitarbeiterJahre: n('mitarbeiterJahre', 1, 30) };
}

/**
 * Stand eines Kunden.
 * → { kunde, letzteAktivitaet, aufbewahrenBis, inaktiv, offen, status: 'aktiv'|'gesperrt'|'loeschbar', grund }
 */
export function kundenFrist(kunde, projekte = [], { heute, kundenInaktivJahre = LOESCH_STANDARD.kundenInaktivJahre } = {}) {
  const eigene = projekte.filter((p) => p && !p._geloescht && p.kundeId === kunde.id);
  const belege = alleRechnungsbelege(eigene);
  const letzterBeleg = maxDatum(...belege.map((b) => b.datum));
  const letzterBrief = maxDatum(...eigene.map((p) => p.angebot?.datum), ...eigene.flatMap((p) => (p.nachtraege || []).map((n) => n.datum)));
  const letzteAktivitaet = maxDatum(kunde.erstelltAm, kunde.geaendertAm, letzterBeleg, letzterBrief,
    ...eigene.flatMap((p) => [p.erstelltAm, p.geaendertAm, p.rechnung?.bezahltAm, ...(p.termine || []).map((t) => t.datum)]));
  const aufbewahrenBis = maxDatum(jahrEnde(letzterBeleg, AUFBEWAHRUNG.beleg), jahrEnde(letzterBrief, AUFBEWAHRUNG.brief));
  const offen = eigene.some((p) => p.rechnung && !p.rechnung.storno && p.status !== 'bezahlt' && !p.rechnung.bezahltAm && !p.bezahltAm)
    || eigene.some((p) => p.status === 'angenommen' && !p.rechnung);
  const inaktiv = !!letzteAktivitaet && plusJahre(letzteAktivitaet, kundenInaktivJahre) < heute;
  let status = 'aktiv';
  let grund = '';
  if (kunde.anonymisiert) { status = 'erledigt'; grund = 'bereits anonymisiert'; } else if (!inaktiv) { status = 'aktiv'; } else if (offen) { status = 'aktiv'; grund = 'offener Auftrag oder offene Rechnung'; } else if (aufbewahrenBis && aufbewahrenBis >= heute) {
    status = 'gesperrt';
    grund = `Aufbewahrung bis ${aufbewahrenBis.split('-').reverse().join('.')} – nur noch für Steuer/Buchhaltung nutzen, keine Werbung`;
  } else { status = 'loeschbar'; grund = aufbewahrenBis ? `Aufbewahrung endete ${aufbewahrenBis.split('-').reverse().join('.')}` : 'keine Belege, länger inaktiv'; }
  return { kunde, letzteAktivitaet, aufbewahrenBis, inaktiv, offen, status, grund, projekte: eigene.length, belege: belege.length };
}

/**
 * Übersicht für den Betrieb.
 * → { loeschbar: [...kundenFrist], gesperrt: [...], anfragen: [{ anfrage, bis }], mitarbeiter: [{ mitarbeiter, seit, bis }] }
 */
export function loeschUebersicht({ kunden = [], projekte = [], anfragen = [], mitarbeiter = [], heute, einstellungen = LOESCH_STANDARD } = {}) {
  const e = { ...LOESCH_STANDARD, ...einstellungen };
  const stand = kunden.filter((k) => k && !k._geloescht).map((k) => kundenFrist(k, projekte, { heute, kundenInaktivJahre: e.kundenInaktivJahre }));
  const anf = anfragen
    .filter((a) => a && !a._geloescht && !a.anonymisiert && a.status !== 'uebernommen' && datum(a.eingegangenAm))
    .map((a) => ({ anfrage: a, bis: plusMonate(datum(a.eingegangenAm), e.anfragenMonate) }))
    .filter((x) => x.bis < heute);
  const ma = mitarbeiter
    .filter((m) => m && !m._geloescht && !m.anonymisiert && datum(m.austrittsdatum) && plusJahre(datum(m.austrittsdatum), e.mitarbeiterJahre) < heute)
    .map((m) => ({ mitarbeiter: m, seit: datum(m.austrittsdatum), lohnBis: jahrEnde(datum(m.austrittsdatum), AUFBEWAHRUNG.beleg) }));
  return {
    loeschbar: stand.filter((x) => x.status === 'loeschbar').sort((a, b) => a.letzteAktivitaet.localeCompare(b.letzteAktivitaet)),
    gesperrt: stand.filter((x) => x.status === 'gesperrt').sort((a, b) => a.aufbewahrenBis.localeCompare(b.aufbewahrenBis)),
    anfragen: anf,
    mitarbeiter: ma,
  };
}

/** Kunde anonymisieren: nur ID, Kundennummer und Datum bleiben. */
export function kundeAnonymisieren(kunde, { am, von = '' } = {}) {
  return {
    id: kunde.id,
    ...(kunde.kundennummer ? { kundennummer: kunde.kundennummer } : {}),
    ...(kunde.erstelltAm ? { erstelltAm: kunde.erstelltAm } : {}),
    nachname: 'Anonymisiert', vorname: '', firma: '',
    anonymisiert: { am: String(am || '').slice(0, 10), von: String(von || '').slice(0, 80) },
  };
}

/** Projekt eines anonymisierten Kunden entpersonalisieren (Zahlen bleiben für Auswertungen). */
export function projektAnonymisieren(p) {
  const { ort, beschreibung, bilder, notizen, fragen, antworten, termine, chat, dokumente, kontakt, zugang, schluessel, ...rest } = p;
  return { ...rest, ort: '', beschreibung: '', bilder: [], fragen: [], antworten: [], termine: [], anonymisiert: true };
}

/** Anfrage anonymisieren (Kontaktdaten und Text weg, Quelle und Datum bleiben für die Auswertung). */
export function anfrageAnonymisieren(a, { am } = {}) {
  return { id: a.id, quelle: a.quelle || '', status: a.status || 'verworfen', eingegangenAm: a.eingegangenAm || '', leistung: a.leistung || '', anonymisiert: { am: String(am || '').slice(0, 10) } };
}

/** Protokolleintrag (ohne personenbezogene Daten) anhängen, höchstens MAX_PROTOKOLL Einträge. */
export function loeschProtokoll(liste = [], { am, von = '', art, anzahl = 1, text = '' }) {
  return [...liste, { am: String(am || '').slice(0, 25), von: String(von || '').slice(0, 80), art: String(art || ''), anzahl: Number(anzahl) || 0, text: String(text || '').slice(0, 200) }].slice(-MAX_PROTOKOLL);
}
