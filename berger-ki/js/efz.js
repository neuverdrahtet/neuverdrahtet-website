// Entgeltfortzahlung im Krankheitsfall (EFZG) und U1-Erstattung (AAG).
// Baut auf den Krankheitsfällen der Fehlzeiten-Auswertung auf: Das Büro
// ordnet Fälle mit derselben Ursache einer Gruppe zu (ohne Diagnose), die
// App rechnet daraus den 6-Wochen-Anspruch (mit 6- und 12-Monats-Regel),
// die Wartezeit von 4 Wochen nach Beginn des Arbeitsverhältnisses und den
// voraussichtlichen U1-Erstattungsbetrag. Antragstand je Fall in m.efz.
// Keine Steuer- oder Rechtsberatung. Reine Logik (tests/runde23.test.mjs).

import { krankheitsFaelle } from './fehlzeiten.js';
import { werktage, feiertagsSet } from './team.js';

export const EFZ_HINWEIS = 'Nach dem Entgeltfortzahlungsgesetz (Stand 2025): Anspruch auf bis zu 6 Wochen je Krankheit, erst nach 4 Wochen ununterbrochenem Arbeitsverhältnis. Bei derselben Krankheit (Fortsetzungserkrankung) entsteht ein neuer Anspruch erst, wenn seit der letzten Arbeitsunfähigkeit 6 Monate vergangen sind oder seit Beginn der ersten 12 Monate. Danach zahlt die Krankenkasse Krankengeld. U1: Betriebe mit in der Regel höchstens 30 Beschäftigten bekommen das fortgezahlte Entgelt nach dem gewählten Erstattungssatz von der Krankenkasse erstattet (Antrag elektronisch über das Lohnprogramm). Ob es dieselbe Krankheit ist, klärt die Krankenkasse – keine Diagnose in die App. Keine Rechts- oder Steuerberatung.';
export const EFZ_TAGE = 42;
export const WARTEZEIT_TAGE = 28;
export const U1_SATZ_STANDARD = 80;
export const U1_GRENZE = 30;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const plus = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const plusMonate = (iso, n) => { const [j, m, t] = iso.split('-').map(Number); const d = new Date(Date.UTC(j, m - 1 + n, 1)); const l = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(t, l)); return d.toISOString().slice(0, 10); };
const kal = (von, bis) => Math.round((Date.parse(`${bis}T12:00:00Z`) - Date.parse(`${von}T12:00:00Z`)) / 864e5) + 1;
const r2 = (n) => Math.round(n * 100) / 100;

/**
 * Krankheitsfälle mit Entgeltfortzahlung.
 * → [{ key, von, bis, kalendertage, gruppe, efzVon, efzBis, efzTage, krankengeldAb, wartezeit, neuAnspruch, laeuft, endeBald }]
 */
export function efzFaelle(m, { heute } = {}) {
  const gruppen = m?.efz?.gruppen || {};
  const warteEnde = ISO.test(m?.eintrittsdatum || '') ? plus(m.eintrittsdatum, WARTEZEIT_TAGE) : '';
  const faelle = krankheitsFaelle(m?.abwesenheiten || []).map((f) => ({ ...f, key: f.von, gruppe: gruppen[f.von] || f.von }));
  const stand = new Map(); // gruppe → { start, verbraucht, letzteBis }
  return faelle.map((f) => {
    const g = stand.get(f.gruppe);
    let neu = !g;
    if (g && (plusMonate(g.letzteBis, 6) <= f.von || plusMonate(g.start, 12) <= f.von)) neu = true;
    const s = neu ? { start: f.von, verbraucht: 0, letzteBis: f.bis } : g;
    const ab = warteEnde && f.von < warteEnde ? warteEnde : f.von;
    let efzVon = '';
    let efzBis = '';
    let efzTage = 0;
    if (ab <= f.bis) {
      const rest = Math.max(0, EFZ_TAGE - s.verbraucht);
      efzTage = Math.min(rest, kal(ab, f.bis));
      if (efzTage > 0) { efzVon = ab; efzBis = plus(ab, efzTage - 1); }
    }
    s.verbraucht += efzTage;
    s.letzteBis = f.bis;
    stand.set(f.gruppe, s);
    const anspruchEnde = efzVon ? plus(efzVon, Math.max(0, EFZ_TAGE - (s.verbraucht - efzTage)) - 1) : '';
    const laeuft = !!heute && f.von <= heute && f.bis >= heute;
    return {
      key: f.key, von: f.von, bis: f.bis, kalendertage: f.kalendertage, gruppe: f.gruppe, efzVon, efzBis, efzTage,
      krankengeldAb: efzBis ? (f.bis > efzBis ? plus(efzBis, 1) : '') : (ab <= f.bis ? ab : ''),
      wartezeit: !!warteEnde && f.von < warteEnde, neuAnspruch: neu, gesamtGruppe: s.verbraucht,
      anspruchEnde, laeuft, endeBald: laeuft && !!anspruchEnde && anspruchEnde >= heute && kal(heute, anspruchEnde) <= 8,
      u1: m?.efz?.u1?.[f.key] || null,
    };
  });
}

/** Entgelt je Arbeitstag: Stundenlohn × Std. je Tag bzw. Monatsgehalt × 3 / 65 (13 Wochen). */
export function entgeltJeTag(m) {
  const lohn = Number(String(m?.lohn ?? '').replace(',', '.')) || 0;
  if (!lohn) return 0;
  if (m.lohnart === 'monat') return r2((lohn * 3) / 65);
  const tpw = Number(m.arbeitstage) || 5;
  const ws = Number(m.wochenstunden) || 40;
  return r2(lohn * (ws / tpw));
}

/**
 * Voraussichtliche U1-Erstattung eines Falls.
 * satz in %, agAnteil = pauschaler Zuschlag für AG-Anteile zur SV in % (nur wenn die Satzung es vorsieht, sonst 0).
 */
export function u1Erstattung(fall, m, { satz = U1_SATZ_STANDARD, agAnteil = 0, land = 'NW' } = {}) {
  if (!fall.efzVon) return { arbeitstage: 0, entgelt: 0, erstattung: 0 };
  const tage = werktage(fall.efzVon, fall.efzBis, Number(m.arbeitstage) || 5, feiertagsSet(fall.efzVon, fall.efzBis, land));
  const entgelt = r2(tage * entgeltJeTag(m));
  const basis = entgelt * (1 + (Number(agAnteil) || 0) / 100);
  return { arbeitstage: tage, entgelt, erstattung: r2((basis * (Number(satz) || 0)) / 100) };
}

/** U1 möglich? Beschäftigte ohne Azubis; Teilzeit ≤ 20 Std. = 0,5, ≤ 30 Std. = 0,75. */
export function u1Beschaeftigte(mitarbeiter = [], heute) {
  return mitarbeiter.filter((m) => !m._geloescht && !(m.austrittsdatum && m.austrittsdatum < heute) && !m.azubi?.aktiv && m.vertragsart !== 'ausbildung')
    .reduce((n, m) => { const ws = Number(m.wochenstunden); return n + (!ws || ws > 30 ? 1 : ws > 20 ? 0.75 : 0.5); }, 0);
}

/** Gruppe (gleiche Ursache) bzw. U1-Stand eines Falls setzen → neues m.efz. */
export function efzSetzen(efz = {}, key, { gruppe, u1 } = {}) {
  const neu = { gruppen: { ...(efz.gruppen || {}) }, u1: { ...(efz.u1 || {}) } };
  if (gruppe !== undefined) { if (!gruppe || gruppe === key) delete neu.gruppen[key]; else neu.gruppen[key] = gruppe; }
  if (u1 !== undefined) { if (u1) neu.u1[key] = { ...(neu.u1[key] || {}), ...u1 }; else delete neu.u1[key]; }
  return neu;
}

/** Übersicht aller Mitarbeiter mit Fällen eines Zeitraums. */
export function efzUebersicht(mitarbeiter = [], { heute, monate = 12, satz, agAnteil, land } = {}) {
  const ab = plusMonate(heute, -monate);
  return mitarbeiter.map((m) => {
    const faelle = efzFaelle(m, { heute }).filter((f) => f.bis >= ab).map((f) => ({ ...f, erst: u1Erstattung(f, m, { satz, agAnteil, land }) }));
    return { m, faelle };
  }).filter((x) => x.faelle.length).sort((a, b) => String(a.m.name).localeCompare(String(b.m.name)));
}

/** Aufgaben: EFZ endet bald, U1-Antrag offen (Fall beendet, nicht beantragt). */
export function efzAufgaben(uebersicht = [], { heute, u1 = true } = {}) {
  const l = [];
  for (const { m, faelle } of uebersicht) {
    for (const f of faelle) {
      if (f.endeBald) l.push({ m, f, art: 'ende', text: `Entgeltfortzahlung endet am ${f.anspruchEnde.split('-').reverse().join('.')}: ${m.name}` });
      if (u1 && f.efzTage && f.bis < heute && !f.u1?.beantragtAm && f.erst.erstattung > 0) l.push({ m, f, art: 'u1', text: `U1-Erstattung beantragen: ${m.name} (${f.efzTage} Tage)` });
    }
  }
  return l;
}
