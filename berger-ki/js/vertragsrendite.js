// Rentabilität der Wartungsverträge: Ertrag der letzten 12 Monate (gestellte
// Vertragsrechnungen, sonst Planwert) gegen Aufwand – erfasste Stunden auf
// den Vertragsprojekten und Einsatzterminen, Material, sonst die geschätzte
// Zeit je Einsatz (v.aufwand). Ampel und Vorschlag für den Preis, der die
// Zielmarge erreicht. Reine Logik (tests/runde19.test.mjs).
import { INTERVALLE, vertragsWert } from './vertraege.js';
import { alleRechnungsbelege, rundeCent, dauerMinuten } from './logik.js';

export const RENDITE_ZIEL = 30; // % Deckungsbeitrag
const minuten = (z) => Number(z.dauerMinuten) || dauerMinuten(z);

function jahrZurueck(heute) {
  const [j, m, t] = heute.split('-').map(Number);
  return new Date(Date.UTC(j - 1, m - 1, t)).toISOString().slice(0, 10);
}

/** Aufwand-Schätzung aus der Eingabe (Stunden und Material je Einsatz, Einsätze je Jahr). */
export function aufwandAusEingabe(d = {}) {
  const n = (v) => Number(String(v ?? '').replace(',', '.'));
  const stunden = n(d.stunden);
  const material = n(d.material || 0);
  const einsaetze = n(d.einsaetze || 0);
  if (!(stunden >= 0 && stunden <= 200)) throw new Error('Stunden je Einsatz zwischen 0 und 200.');
  if (!(material >= 0) || !(einsaetze >= 0 && einsaetze <= 365)) throw new Error('Material und Einsätze bitte als Zahl.');
  return { stunden: Math.round(stunden * 100) / 100, material: rundeCent(material), einsaetze: Math.round(einsaetze) };
}

/**
 * Rentabilität eines Vertrags.
 * termine: Plantafel-Termine (vertragId, datum, kiProjektId), zeiten: alle Zeiten.
 */
export function vertragsRendite(v, { projekte = [], zeiten = [], termine = [], betrieb = {}, heute, ziel = RENDITE_ZIEL } = {}) {
  const von = jahrZurueck(heute);
  const proJahr = INTERVALLE[v.intervall]?.proJahr || 1;
  const kostenStunde = Number(betrieb.stundenKosten) || 0;
  const vProjekte = projekte.filter((p) => !p._geloescht && p.vertragId === v.id);
  const rb = alleRechnungsbelege(vProjekte).filter((x) => x.datum >= von && x.datum <= heute);
  const ertragIst = rundeCent(rb.reduce((n, x) => n + x.netto, 0));
  const plan = vertragsWert(v, betrieb).jahrNetto;
  const ertrag = rb.length ? ertragIst : plan;
  // Einsätze: Termine mit vertragId im Zeitraum, sonst gemerkte Wartungstermine
  const vTermine = termine.filter((t) => !t._geloescht && t.vertragId === v.id && t.datum >= von && t.datum <= heute);
  const merk = (v.wartungstermine || []).filter((w) => w.datum >= von && w.datum <= heute);
  const einsaetzeIst = vTermine.length || merk.length;
  const projektIds = new Set([...vProjekte.map((p) => p.id), ...vTermine.map((t) => t.kiProjektId).filter(Boolean)]);
  const eigeneZeiten = zeiten.filter((z) => !z._geloescht && projektIds.has(z.projektId) && z.datum >= von && z.datum <= heute);
  const projektZeiten = vProjekte.flatMap((p) => (p.zeiten || []).filter((z) => z.datum >= von && z.datum <= heute));
  const stundenIst = Math.round(([...eigeneZeiten, ...projektZeiten].reduce((n, z) => n + minuten(z), 0) / 60) * 100) / 100;
  const materialIst = rundeCent(vProjekte.flatMap((p) => p.einkaeufe || []).filter((e) => !e.datum || (e.datum >= von && e.datum <= heute)).reduce((n, e) => n + (Number(e.betrag) || 0), 0));
  const a = v.aufwand || null;
  const einsaetze = einsaetzeIst || a?.einsaetze || (v.einplanen?.an ? proJahr : 0);
  const geschaetzt = !(stundenIst > 0) && !!a;
  const stunden = stundenIst > 0 ? stundenIst : a ? rundeCent(a.stunden * einsaetze) : 0;
  const material = materialIst > 0 ? materialIst : a ? rundeCent(a.material * einsaetze) : 0;
  const lohn = rundeCent(stunden * kostenStunde);
  const kosten = rundeCent(lohn + material);
  const db = rundeCent(ertrag - kosten);
  const quote = ertrag > 0 ? Math.round((db / ertrag) * 1000) / 10 : null;
  const ohneAufwand = !(stunden > 0) && !(material > 0);
  const ampel = ohneAufwand || quote === null ? 'grau' : quote < 0 ? 'rot' : quote < ziel ? 'gelb' : 'gruen';
  // Preis, der die Zielmarge erreicht (nur wenn darunter)
  const noetig = ampel === 'rot' || ampel === 'gelb' ? rundeCent(kosten / (1 - ziel / 100)) : null;
  const plusProzent = noetig && ertrag > 0 ? Math.ceil(((noetig - ertrag) / ertrag) * 1000) / 10 : null;
  return {
    v, ertrag, ertragIst, plan, rechnungen: rb.length, einsaetze, stunden, stundenIst, geschaetzt, material, lohn, kosten, db, quote, ampel,
    ohneAufwand, ohneKostensatz: !(kostenStunde > 0), noetig, plusProzent, jeStunde: stunden > 0 ? rundeCent(ertrag / stunden) : null,
  };
}

/** Alle aktiven Verträge, unrentable zuerst. */
export function renditeUebersicht(vertraege = [], ctx = {}) {
  const rang = { rot: 0, gelb: 1, grau: 2, gruen: 3 };
  const liste = vertraege.filter((v) => !v._geloescht && v.aktiv !== false).map((v) => vertragsRendite(v, ctx))
    .sort((a, b) => rang[a.ampel] - rang[b.ampel] || (a.quote ?? 999) - (b.quote ?? 999));
  const summe = (k) => rundeCent(liste.reduce((n, x) => n + (x[k] || 0), 0));
  const ertrag = summe('ertrag');
  const db = summe('db');
  return { liste, ertrag, kosten: summe('kosten'), db, quote: ertrag > 0 ? Math.round((db / ertrag) * 1000) / 10 : null, unrentabel: liste.filter((x) => x.ampel === 'rot').length };
}
