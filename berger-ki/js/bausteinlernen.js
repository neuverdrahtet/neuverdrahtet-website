// Leistungsbausteine aus der Nachkalkulation lernen: Kalkulierte gegen
// tatsächliche Arbeitsstunden abgeschlossener Aufträge. Die Zeit wird je
// Auftrag erfasst, nicht je Position – die Abweichung eines Auftrags wird
// deshalb anteilig auf die Bausteine verteilt, die darin stecken
// (gewichtet nach ihren kalkulierten Stunden). Reine Logik
// (tests/bausteinlernen.test.mjs).

import { auftragsPositionen, anzeigeTitel } from './logik.js';
import { istMinuten } from './budget.js';

export const MIN_AUFTRAEGE = 3;
export const MIN_ABWEICHUNG = 10; // Prozent
const FAKTOR_GRENZEN = [0.4, 2.5]; // Ausreißer dämpfen (z. B. vergessene Zeiten)

const rund = (n, s = 100) => Math.round(n * s) / s;
const istStunde = (pos) => pos.art === 'arbeit' || /^std|^h$/i.test(String(pos.einheit || '').trim());
const abgeschlossen = (p) => !p._geloescht && (p.rechnung || ['berechnet', 'bezahlt'].includes(p.status));

/** Kalkulierte Stunden je Baustein in einem Auftrag: Map(bausteinId → Stunden). */
export function bausteinStunden(projekt) {
  const m = new Map();
  for (const pos of auftragsPositionen(projekt)) {
    if (!pos.baustein?.id || !istStunde(pos) || pos.variante) continue;
    m.set(pos.baustein.id, rund((m.get(pos.baustein.id) || 0) + (Number(pos.menge) || 0), 10000));
  }
  return m;
}

/**
 * Vorschläge für neue Arbeitszeiten. Liefert { vorschlaege, zuWenig, auftraege }.
 * vorschlaege: [{ baustein, auftraege, faktor, abweichung, stundenAlt, stundenNeu, teile, beispiele }]
 */
export function bausteinLernen({ projekte = [], zeiten = [], bausteine = [], minAuftraege = MIN_AUFTRAEGE, minAbweichung = MIN_ABWEICHUNG } = {}) {
  const daten = new Map();
  let auftraege = 0;
  for (const p of projekte.filter(abgeschlossen)) {
    const anteile = bausteinStunden(p);
    if (!anteile.size) continue;
    const soll = auftragsPositionen(p).filter((x) => istStunde(x) && !x.variante).reduce((n, x) => n + (Number(x.menge) || 0), 0);
    const ist = istMinuten(p, zeiten) / 60;
    if (!(soll > 0) || !(ist > 0)) continue;
    auftraege += 1;
    const faktor = Math.min(FAKTOR_GRENZEN[1], Math.max(FAKTOR_GRENZEN[0], ist / soll));
    for (const [id, std] of anteile) {
      if (!(std > 0)) continue;
      const d = daten.get(id) || { gewicht: 0, summe: 0, projekte: [] };
      d.gewicht += std; d.summe += std * faktor;
      d.projekte.push({ projektId: p.id, titel: anzeigeTitel(p), soll: rund(soll), ist: rund(ist), faktor: rund(faktor) });
      daten.set(id, d);
    }
  }
  const vorschlaege = [];
  const zuWenig = [];
  for (const b of bausteine.filter((x) => !x._geloescht)) {
    const d = daten.get(b.id);
    if (!d) continue;
    const arbeit = (b.teile || []).filter((t) => t.art === 'arbeit');
    if (!arbeit.length) continue;
    if (d.projekte.length < minAuftraege) { zuWenig.push({ baustein: b, auftraege: d.projekte.length }); continue; }
    const faktor = d.summe / d.gewicht;
    const abweichung = Math.round((faktor - 1) * 100);
    if (Math.abs(abweichung) < minAbweichung) continue;
    // auf 3 Minuten (0,05 Std.) runden, mindestens 3 Minuten
    const teile = arbeit.map((t) => ({ id: t.id, bezeichnung: t.bezeichnung, alt: t.menge, neu: Math.max(0.05, Math.round((t.menge * faktor) / 0.05) * 0.05) }))
      .map((t) => ({ ...t, neu: rund(t.neu) }));
    vorschlaege.push({
      baustein: b,
      auftraege: d.projekte.length,
      faktor: rund(faktor),
      abweichung,
      stundenAlt: rund(arbeit.reduce((n, t) => n + t.menge, 0)),
      stundenNeu: rund(teile.reduce((n, t) => n + t.neu, 0)),
      teile,
      beispiele: d.projekte.slice(-5),
      kalkuliert: !!b.kalkulation,
    });
  }
  vorschlaege.sort((a, b) => Math.abs(b.abweichung) - Math.abs(a.abweichung));
  return { vorschlaege, zuWenig, auftraege };
}

/** Baustein mit den vorgeschlagenen Zeiten (Bestandteile Arbeit). */
export function bausteinMitZeiten(b, v, { jetzt = new Date().toISOString() } = {}) {
  const neu = new Map(v.teile.map((t) => [t.id, t.neu]));
  return {
    ...b,
    teile: b.teile.map((t) => (neu.has(t.id) ? { ...t, menge: neu.get(t.id) } : t)),
    geaendertAm: jetzt,
    gelernt: { am: jetzt, auftraege: v.auftraege, faktor: v.faktor, stundenAlt: v.stundenAlt },
  };
}
