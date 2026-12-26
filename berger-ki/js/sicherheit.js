// Sicherheitscheck vor Arbeitsbeginn (Last-Minute-Risikoanalyse): die
// 5 Sicherheitsregeln und Gefahren vor Ort abhaken. Kommt mit Zeitstempel in
// die Projektakte. Bei „Ich habe Bedenken“ wird das Büro sofort gewarnt.

export const SICHERHEITSREGELN = [
  ['freischalten', 'Freigeschaltet (allpolig, Sicherungen raus bzw. aus)'],
  ['sichern', 'Gegen Wiedereinschalten gesichert (Sperre, Schild)'],
  ['spannungsfrei', 'Spannungsfreiheit allpolig festgestellt'],
  ['erden', 'Geerdet und kurzgeschlossen (wo nötig)'],
  ['abdecken', 'Benachbarte, unter Spannung stehende Teile abgedeckt'],
];
export const GEFAHREN = [
  ['hoehe', 'Arbeiten in der Höhe (Leiter, Gerüst, Bühne)'],
  ['asbest', 'Verdacht auf Asbest oder andere Schadstoffe'],
  ['fremd', 'Andere Gewerke im Arbeitsbereich'],
  ['enge', 'Enge Räume oder schlechte Beleuchtung'],
  ['nass', 'Nässe oder Feuchträume'],
  ['verkehr', 'Straßenverkehr oder öffentlicher Bereich'],
  ['staub', 'Staub oder Lärm (Stemmen, Bohren)'],
];
export const REGEL_TITEL = Object.fromEntries(SICHERHEITSREGELN);
export const GEFAHR_TITEL = Object.fromEntries(GEFAHREN);
export const SICHERHEIT_HINWEIS = 'Hilfe für den Check vor Ort, keine Rechtsberatung. Maßgeblich sind DGUV Vorschrift 3, DIN VDE 0105-100 und die Gefährdungsbeurteilung des Betriebs.';
export const SICHERHEIT_PRAEFIX = '🦺 Sicherheitscheck';

const txt = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Eingabe prüfen. Regel: 'ja' oder 'entfaellt' (keine Arbeit an der Anlage). */
export function sicherheitsCheck(e = {}, { jetzt = new Date().toISOString() } = {}) {
  const stopp = !!e.stopp;
  const regeln = {};
  for (const [id, titel] of SICHERHEITSREGELN) {
    const v = e.regeln?.[id];
    if (v !== 'ja' && v !== 'entfaellt') {
      if (stopp) { regeln[id] = 'offen'; continue; }
      throw new Error(`Bitte „${titel}“ beantworten.`);
    }
    regeln[id] = v;
  }
  const gefahren = (Array.isArray(e.gefahren) ? e.gefahren : []).filter((g) => GEFAHR_TITEL[g]);
  const massnahmen = txt(e.massnahmen, 500);
  if (gefahren.length && !stopp && massnahmen.length < 3) throw new Error('Bitte die Schutzmaßnahmen kurz beschreiben.');
  const notiz = txt(e.notiz, 500);
  if (stopp && notiz.length < 3) throw new Error('Bitte kurz beschreiben, was nicht passt.');
  return { am: jetzt, regeln, gefahren, massnahmen, stopp, notiz };
}

export function sicherheitText(c) {
  if (c.stopp) return `⛔ ${SICHERHEIT_PRAEFIX}: Bedenken – Arbeit nicht begonnen (${c.notiz})`;
  const g = c.gefahren.length ? ` · Gefahren: ${c.gefahren.map((x) => GEFAHR_TITEL[x]).join(', ')}` : '';
  return `${SICHERHEIT_PRAEFIX}: 5 Regeln geprüft${g}`;
}

/** Eintrag fürs Projekt aus einer Meldung. */
export function sicherheitEintrag(meldung) {
  const c = meldung.daten.sicherheit;
  return { id: String(meldung.id), am: c.am || meldung.am, datum: String(c.am || meldung.am).slice(0, 10), von: txt(meldung.name, 80), mitarbeiterId: meldung.mitarbeiterId || '', regeln: c.regeln, gefahren: c.gefahren, massnahmen: c.massnahmen, stopp: !!c.stopp, notiz: c.notiz || '' };
}

export const offeneBedenken = (p) => (p?.sicherheitschecks || []).filter((c) => c.stopp && !c.geklaert);
