// Arbeitszeitkonto und Arbeitszeitgesetz: Buchungen im Zeitkonto
// (Anfangssaldo, ausgezahlte Überstunden, Korrekturen) und Prüfung der
// erfassten Zeiten (Höchstarbeitszeit, Ruhezeit, Pausen, Sonn-/Feiertage).
// Reine Logik (tests/arbeitszeit.test.mjs). Keine Rechtsberatung.

import { feiertagsSet, plusTageIso, wochenStart } from './team.js';

export const KONTO_ARTEN = {
  start: 'Anfangssaldo / Übertrag',
  auszahlung: 'Überstunden ausgezahlt',
  korrektur: 'Korrektur',
};

export const ARBZG = { hoechst: 600, ruhe: 660, pausen: [[540, 45], [360, 30]], minPauseBlock: 15 };

const lebt = (x) => x && !x._geloescht;
const istDatum = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const uhrMin = (u) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(u || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const tagMin = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 60000);
const h = (min) => {
  const a = Math.abs(Math.round(min));
  return `${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')} Std.`;
};
const de = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;

/** „8“, „8,5“, „8:30“, „-2:15“, „+3“ → Minuten (gerundet). */
export function dauerMinuten(text) {
  const t = String(text ?? '').trim().replace(/\s/g, '').replace('−', '-');
  const m = /^([+-]?)(\d{1,4})(?::(\d{1,2}))?$/.exec(t) || /^([+-]?)(\d{1,4}(?:[.,]\d+)?)$/.exec(t);
  if (!m) return NaN;
  const vz = m[1] === '-' ? -1 : 1;
  if (m[3] !== undefined) { if (Number(m[3]) > 59) return NaN; return vz * (Number(m[2]) * 60 + Number(m[3])); }
  return vz * Math.round(Number(m[2].replace(',', '.')) * 60);
}

/** Buchung im Zeitkonto prüfen. Ausgezahlte Stunden mindern das Konto immer. */
export function kontoBuchung(e = {}, { id, jetzt = new Date().toISOString() } = {}) {
  const art = KONTO_ARTEN[e.art] ? e.art : 'korrektur';
  if (!istDatum(e.datum)) throw new Error('Bitte ein Datum angeben.');
  let minuten = dauerMinuten(e.stunden);
  if (!Number.isFinite(minuten) || minuten === 0) throw new Error('Bitte die Stunden angeben, z. B. 8,5 oder -2:30.');
  if (Math.abs(minuten) > 2000 * 60) throw new Error('Mehr als 2000 Stunden – bitte prüfen.');
  if (art === 'auszahlung') minuten = -Math.abs(minuten);
  return { id: e.id || id, datum: e.datum, art, minuten, notiz: String(e.notiz || '').trim().slice(0, 200), erstelltAm: e.erstelltAm || jetzt };
}

/** Summe der Buchungen bis einschließlich `bis` (Datum). */
export function buchungsSumme(buchungen = [], { bis = '9999-12-31', von = '0000-01-01' } = {}) {
  return (buchungen || []).filter((b) => b && b.datum >= von && b.datum <= bis).reduce((s, b) => s + (Number(b.minuten) || 0), 0);
}

/** Ausgezahlte Überstunden im Monat (positiv, in Minuten) – für den Lohnexport. */
export function ausgezahltImMonat(buchungen = [], monat) {
  return -(buchungen || []).filter((b) => b && b.art === 'auszahlung' && String(b.datum).startsWith(`${monat}-`)).reduce((s, b) => s + (Number(b.minuten) || 0), 0);
}

/**
 * Prüfung nach Arbeitszeitgesetz je Mitarbeiter und Tag:
 * - § 3: mehr als 10 Stunden Arbeit am Tag
 * - § 4: zu kurze Pausen (über 6 Std. 30 Min., über 9 Std. 45 Min.;
 *   Lücken zwischen Einträgen ab 15 Min. zählen als Pause)
 * - § 5: weniger als 11 Stunden Ruhezeit bis zum nächsten Arbeitsbeginn
 * - §§ 9/10: Arbeit an Sonn- und Feiertagen (Hinweis – im Notdienst erlaubt)
 * Liefert [{ mitarbeiterId, datum, art, schwere: 'verstoss'|'hinweis', text }].
 */
export function arbzgPruefung(zeiten = [], { von = '0000-01-01', bis = '9999-12-31', land = '' } = {}) {
  const liste = zeiten.filter((z) => lebt(z) && !z.laeuft && z.mitarbeiterId && istDatum(z.datum) && uhrMin(z.startzeit) !== null && uhrMin(z.endzeit) !== null
    && z.datum >= plusTageIso(von, -1) && z.datum <= bis && !/^(urlaub|krank|feiertag|sonderurlaub|berufsschule)/i.test(String(z.taetigkeit || '').trim()));
  const frei = feiertagsSet(von < '1900-01-01' ? (liste[0]?.datum || '2000-01-01') : von, bis > '2999-12-31' ? (liste.at(-1)?.datum || '2000-01-01') : bis, land);
  const raus = [];
  const nachMa = new Map();
  for (const z of liste) {
    const a = tagMin(z.datum) + uhrMin(z.startzeit);
    let e = tagMin(z.datum) + uhrMin(z.endzeit);
    if (e <= a) e += 1440;
    if (!nachMa.has(z.mitarbeiterId)) nachMa.set(z.mitarbeiterId, []);
    nachMa.get(z.mitarbeiterId).push({ z, a, e, netto: Math.max(0, Math.round(Number(z.dauerMinuten) || e - a - (Number(z.pauseMinuten) || 0))) });
  }
  for (const [mid, eintraege] of nachMa) {
    eintraege.sort((x, y) => x.a - y.a);
    const tage = new Map();
    for (const x of eintraege) {
      if (!tage.has(x.z.datum)) tage.set(x.z.datum, []);
      tage.get(x.z.datum).push(x);
    }
    const tagListe = [...tage.keys()].sort();
    for (const [i, datum] of tagListe.entries()) {
      const t = tage.get(datum);
      const imZeitraum = datum >= von && datum <= bis;
      const arbeit = t.reduce((s, x) => s + x.netto, 0);
      if (imZeitraum) {
        if (arbeit > ARBZG.hoechst) raus.push({ mitarbeiterId: mid, datum, art: 'hoechst', schwere: 'verstoss', text: `${de(datum)}: ${h(arbeit)} gearbeitet – mehr als 10 Std. (§ 3 ArbZG)` });
        let pause = t.reduce((s, x) => s + (Number(x.z.pauseMinuten) || 0), 0);
        for (let k = 1; k < t.length; k++) { const luecke = t[k].a - t[k - 1].e; if (luecke >= ARBZG.minPauseBlock) pause += luecke; }
        const noetig = ARBZG.pausen.find(([ab]) => arbeit > ab)?.[1] || 0;
        if (pause < noetig) raus.push({ mitarbeiterId: mid, datum, art: 'pause', schwere: 'verstoss', text: `${de(datum)}: ${pause} Min. Pause bei ${h(arbeit)} – mindestens ${noetig} Min. (§ 4 ArbZG)` });
        const wt = new Date(`${datum}T12:00:00Z`).getUTCDay();
        if (wt === 0 || frei.has(datum)) raus.push({ mitarbeiterId: mid, datum, art: 'sonntag', schwere: 'hinweis', text: `${de(datum)}: Arbeit am ${wt === 0 ? 'Sonntag' : 'Feiertag'} – nur in Ausnahmen erlaubt, z. B. Notdienst (§§ 9, 10 ArbZG); Ersatzruhetag gewähren` });
      }
      const naechster = tagListe[i + 1];
      if (naechster && tagMin(naechster) - tagMin(datum) <= 1440) {
        const ende = Math.max(...t.map((x) => x.e));
        const start = Math.min(...tage.get(naechster).map((x) => x.a));
        const ruhe = start - ende;
        if (ruhe >= 0 && ruhe < ARBZG.ruhe && naechster >= von && naechster <= bis) {
          raus.push({ mitarbeiterId: mid, datum: naechster, art: 'ruhe', schwere: 'verstoss', text: `${de(naechster)}: nur ${h(ruhe)} Ruhezeit seit Feierabend am ${de(datum)} – mindestens 11 Std. (§ 5 ArbZG)` });
        }
      }
    }
  }
  return raus.sort((a, b) => a.datum.localeCompare(b.datum) || a.mitarbeiterId.localeCompare(b.mitarbeiterId));
}

/** Für „Braucht dich“: Verstöße der letzten 14 Tage je Mitarbeiter (Hinweise zu Sonn-/Feiertagen nicht). */
export function arbzgAufgaben({ zeiten = [], mitarbeiter = [], heute, land = '', tage = 14 }) {
  const von = plusTageIso(heute, -tage);
  const v = arbzgPruefung(zeiten, { von, bis: heute, land }).filter((x) => x.schwere === 'verstoss');
  const name = Object.fromEntries(mitarbeiter.map((m) => [m.id, m.name]));
  const je = new Map();
  for (const x of v) { if (!je.has(x.mitarbeiterId)) je.set(x.mitarbeiterId, []); je.get(x.mitarbeiterId).push(x); }
  return [...je.entries()].map(([mid, l]) => ({
    art: 'arbzg', mitarbeiterId: mid,
    titel: `${name[mid] || 'Mitarbeiter'}: ${l.length} ${l.length === 1 ? 'Verstoß' : 'Verstöße'} gegen das Arbeitszeitgesetz`,
    sub: l.at(-1).text,
    route: `#/team/zeiten/${wochenStart(l.at(-1).datum)}`,
  }));
}
