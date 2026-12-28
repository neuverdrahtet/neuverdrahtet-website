// Urlaub in der Mitarbeiter-App: Anträge (Mitarbeiter → Büro), Entscheidung
// im Büro und ein schmaler „Urlaubsstand“ je Mitarbeiter, den die App lesen
// darf (die Mitarbeiterakte mit Lohn- und Personaldaten bleibt gesperrt).
// Genehmigter Urlaub landet als Abwesenheit in der Akte (gleiche ID wie der
// Antrag). Resturlaub überträgt das Büro einmal im Jahr ins neue Jahr.
import { urlaubskonto, urlaubKorrektur, werktage, feiertagsSet, tageIn, isoTag } from './team.js';

export const ANTRAG_STATUS = { offen: 'Offen', genehmigt: 'Genehmigt', abgelehnt: 'Abgelehnt', zurueckgezogen: 'Zurückgezogen' };
const iso = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(x || '') ? x : '');
const runde = (n) => Math.round(n * 10) / 10;
const ueberlappt = (a, b) => a.von <= b.bis && b.von <= a.bis;

/** Arbeitstage eines Zeitraums nach Arbeitstagen pro Woche und Feiertagen des Bundeslands. */
export function urlaubstageIm({ von, bis, halb = false }, { tageProWoche = 5, land = '' } = {}) {
  if (!von || !bis || bis < von) return 0;
  const n = werktage(von, bis, Number(tageProWoche) || 5, feiertagsSet(von, bis, land));
  return halb && n ? 0.5 : n;
}

/**
 * Neuer Urlaubsantrag. stand: Urlaubsstand (urlaubSpiegel) für Arbeitstage
 * und Feiertage; bisher: eigene Anträge (für Überschneidungen).
 */
export function urlaubsantrag(d, { id, mitarbeiterId, uid = '', name = '', stand = null, bisher = [], heute = isoTag(), jetzt = new Date().toISOString() }) {
  const von = iso(d.von);
  const bis = iso(d.bis) || von;
  if (!von) throw new Error('Bitte das erste Urlaubsdatum angeben.');
  if (bis < von) throw new Error('„Bis“ liegt vor „von“.');
  if (von < heute) throw new Error('Urlaub in der Vergangenheit bitte direkt mit dem Büro klären.');
  if (bis > `${Number(heute.slice(0, 4)) + 2}-12-31`) throw new Error('So weit im Voraus geht es noch nicht.');
  const halb = !!d.halb && von === bis;
  const tage = urlaubstageIm({ von, bis, halb }, { tageProWoche: stand?.arbeitstage, land: stand?.land });
  if (!tage) throw new Error('In diesem Zeitraum liegen keine Arbeitstage.');
  const doppelt = bisher.some((a) => ['offen', 'genehmigt'].includes(a.status) && ueberlappt(a, { von, bis }))
    || (stand?.urlaub || []).some((a) => ueberlappt(a, { von, bis }));
  if (doppelt) throw new Error('Für diese Tage gibt es schon Urlaub oder einen Antrag.');
  return {
    id, mitarbeiterId: String(mitarbeiterId || ''), uid, name: String(name || '').slice(0, 80),
    von, bis, halb, tage, notiz: String(d.notiz || '').trim().slice(0, 300), status: 'offen', erstelltAm: jetzt,
  };
}

/** Entscheidung im Büro: genehmigt oder abgelehnt (mit optionaler Antwort). */
export function entscheideAntrag(a, status, { antwort = '', von = '', jetzt = new Date().toISOString() } = {}) {
  if (!['genehmigt', 'abgelehnt'].includes(status)) throw new Error('Unbekannte Entscheidung.');
  if (a.status !== 'offen') throw new Error('Über diesen Antrag ist schon entschieden.');
  return { ...a, status, antwort: String(antwort || '').trim().slice(0, 300), entschiedenVon: String(von || '').slice(0, 80), entschiedenAm: jetzt };
}

/** Mitarbeiter zieht einen offenen Antrag zurück. */
export function zieheZurueck(a, { jetzt = new Date().toISOString() } = {}) {
  if (a.status !== 'offen') throw new Error('Nur offene Anträge lassen sich zurückziehen.');
  return { ...a, status: 'zurueckgezogen', geaendertAm: jetzt };
}

/** Genehmigten Antrag als Urlaub in die Akte (Abwesenheiten) übernehmen – mehrfach aufrufbar. */
export function urlaubInAkte(abwesenheiten = [], a) {
  const eintrag = { id: a.id, art: 'urlaub', von: a.von, bis: a.bis, halb: !!a.halb, notiz: a.notiz ? `Antrag: ${a.notiz}`.slice(0, 200) : 'Urlaubsantrag aus der App' };
  return [...abwesenheiten.filter((x) => x.id !== a.id), eintrag];
}

/**
 * Was die Mitarbeiter-App über den eigenen Urlaub lesen darf: Anspruch,
 * Übertrag, Arbeitstage, Ein-/Austritt, die Urlaubszeiträume (ohne Krankheit)
 * und die Buchungen im Zeitkonto.
 */
export function urlaubSpiegel(m, { land = '', heute = isoTag(), jetzt = new Date().toISOString() } = {}) {
  const ab = `${Number(heute.slice(0, 4)) - 1}-01-01`;
  const urlaub = (m.abwesenheiten || []).filter((a) => a.art === 'urlaub' && a.bis >= ab)
    .sort((a, b) => a.von.localeCompare(b.von)).slice(-150)
    .map((a) => ({ id: a.id, von: a.von, bis: a.bis, halb: !!a.halb }));
  const uebertrag = Object.fromEntries(Object.entries(m.urlaubUebertrag || {}).filter(([j, n]) => /^\d{4}$/.test(j) && Number.isFinite(Number(n))).map(([j, n]) => [j, Number(n)]));
  return {
    id: m.id, mitarbeiterId: m.id, name: String(m.name || '').slice(0, 80),
    urlaubstage: Number(m.urlaubstage) || 0, arbeitstage: Number(m.arbeitstage) || 5,
    eintrittsdatum: m.eintrittsdatum || '', austrittsdatum: m.austrittsdatum || '', land: land || '',
    uebertrag, urlaub,
    ...(urlaubKorrekturen(m) ? { korrektur: urlaubKorrekturen(m) } : {}),
    // Zeitkonto-Buchungen (ohne Notiz), damit die Mitarbeiter-App den vollen Saldo zeigt
    zeitBuchungen: (m.zeitBuchungen || []).slice(-200).map((b) => ({ datum: b.datum, art: b.art, minuten: Number(b.minuten) || 0 })),
    aktualisiertAm: jetzt,
  };
}

/** Korrekturen je Jahr als Zahl (nur Summe – keine Gründe in der Mitarbeiter-App). */
function urlaubKorrekturen(m) {
  const out = {};
  for (const j of Object.keys(m.urlaubKorrektur || {})) {
    if (!/^\d{4}$/.test(j)) continue;
    const n = urlaubKorrektur(m, Number(j));
    if (n) out[j] = n;
  }
  return Object.keys(out).length ? out : null;
}

/** Gleicher Inhalt? (aktualisiertAm zählt nicht) – damit das Büro nur Änderungen schreibt. */
export function spiegelGleich(a, b) {
  if (!a || !b) return false;
  const { aktualisiertAm: x, ...ra } = a;
  const { aktualisiertAm: y, ...rb } = b;
  return JSON.stringify(ra) === JSON.stringify(rb);
}

/** Urlaubskonto aus dem Urlaubsstand (Mitarbeiter-App), dazu offene Anträge als „beantragt“. */
export function kontoAusSpiegel(sp, jahr, { heute = isoTag(), antraege = [] } = {}) {
  const m = {
    urlaubstage: sp.urlaubstage, arbeitstage: sp.arbeitstage, eintrittsdatum: sp.eintrittsdatum, austrittsdatum: sp.austrittsdatum,
    urlaubUebertrag: sp.uebertrag, urlaubKorrektur: sp.korrektur || {}, abwesenheiten: (sp.urlaub || []).map((a) => ({ ...a, art: 'urlaub' })),
  };
  const k = urlaubskonto(m, jahr, { heute, land: sp.land });
  const start = `${jahr}-01-01`;
  const ende = `${jahr}-12-31`;
  const frei = feiertagsSet(start, ende, sp.land);
  const beantragt = antraege.filter((a) => a.status === 'offen' && a.bis >= start && a.von <= ende)
    .reduce((s, a) => s + tageIn(a, start, ende, sp.arbeitstage || 5, frei), 0);
  return { ...k, beantragt, frei: runde(k.rest - beantragt) };
}

/**
 * Resturlaub eines Jahres ins Folgejahr: je Mitarbeiter der Rest (nicht
 * negativ) und ob schon ein Übertrag eingetragen ist.
 */
export function uebertragVorschlag(mitarbeiter, jahr, { land = '', heute = isoTag() } = {}) {
  return mitarbeiter
    .filter((m) => !m.ausgeschieden && (!m.austrittsdatum || m.austrittsdatum > `${jahr}-12-31`) && Number(m.urlaubstage) > 0)
    .map((m) => {
      const rest = urlaubskonto(m, jahr, { heute: heute > `${jahr}-12-31` ? `${jahr}-12-31` : heute, land }).rest;
      const vorhanden = m.urlaubUebertrag?.[String(jahr + 1)];
      return { id: m.id, name: m.name, rest: Math.max(0, runde(rest)), vorhanden: vorhanden === undefined ? null : Number(vorhanden) };
    });
}

/** Übertrag fürs Jahr eintragen (0–60 Tage, halbe Tage erlaubt). */
export function mitUebertrag(m, jahr, tage) {
  const roh = String(tage ?? '').trim().replace(',', '.');
  const n = roh === '' ? 0 : Number(roh);
  if (!(n >= 0 && n <= 60) || Math.round(n * 2) !== n * 2) throw new Error('Übertrag bitte als Tage zwischen 0 und 60 (halbe Tage erlaubt).');
  return { ...(m.urlaubUebertrag || {}), [String(jahr)]: n };
}

/** Text „12.01.–16.01.2027“ bzw. „12.01.2027 (halber Tag)“ – Datum deutsch, Zusätze übersetzt der Aufrufer. */
export function zeitraumText(a, datum) {
  return a.von === a.bis ? datum(a.von) : `${datum(a.von).slice(0, 6)}–${datum(a.bis)}`;
}
