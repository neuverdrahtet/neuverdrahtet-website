// Betriebsurlaub & Brückentage: Betriebsferien planen, Urlaub der
// Mitarbeiter automatisch eintragen und abziehen, Plantafel-Warnung, fertige
// Hinweistexte für Kunden und Vorschläge für Brückentage im Bundesland.
// Reine Logik (tests/runde15.test.mjs). Keine Rechtsberatung.

import { feiertage, plusTageIso, werktage, feiertagsSet } from './team.js';

export const BU_HINWEIS = 'Betriebsurlaub wird vom Jahresurlaub abgezogen, wenn das im Arbeitsvertrag oder per Betriebsvereinbarung geregelt ist und rechtzeitig angekündigt wird – im Zweifel vorher klären (keine Rechtsberatung).';
export const BU_TEXT_ARTEN = { mail: 'E-Mail an Kunden', website: 'Website / soziale Netzwerke', abwesenheit: 'Abwesenheitsnotiz (Mail)', telefon: 'Ansage Anrufbeantworter' };
export const MAX_BETRIEBSURLAUB = 30;

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const txt = (v, n = 120) => String(v ?? '').trim().slice(0, n);
const datumDe = (s) => String(s || '').split('-').reverse().join('.');
const wochentag = (d) => new Date(`${d}T12:00:00Z`).getUTCDay(); // 0 = So
const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** Betriebsurlaub aus dem Formular. */
export function betriebsurlaubAusEingabe(d = {}, { id, alt = {} } = {}) {
  const von = DATUM.test(d.von || '') ? d.von : '';
  const bis = DATUM.test(d.bis || '') ? d.bis : '';
  if (!von || !bis) throw new Error('Bitte Beginn und Ende angeben.');
  if (bis < von) throw new Error('Das Ende liegt vor dem Beginn.');
  if (Date.parse(bis) - Date.parse(von) > 62 * 86400000) throw new Error('Höchstens zwei Monate am Stück.');
  return {
    ...alt,
    id: String(alt.id || id || ''),
    titel: txt(d.titel, 80) || 'Betriebsurlaub',
    von, bis,
    urlaubAbziehen: d.urlaubAbziehen === undefined ? alt.urlaubAbziehen !== false : !!d.urlaubAbziehen,
    notdienst: txt(d.notdienst, 200),
    notiz: txt(d.notiz, 500),
  };
}

/** Arbeitstage im Betriebsurlaub (ohne Wochenende und Feiertage). */
export function betriebsurlaubTage(bu, { land = 'NW', tageProWoche = 5 } = {}) {
  return werktage(bu.von, bu.bis, tageProWoche, feiertagsSet(bu.von, bu.bis, land));
}

const buAbwId = (buId) => `bu-${buId}`;

/** Urlaub in der Mitarbeiterakte eintragen (oder ersetzen). Ausgetretene/noch nicht eingetretene bleiben frei. */
export function betriebsurlaubInAkte(m, bu) {
  const abw = (m.abwesenheiten || []).filter((a) => a.id !== buAbwId(bu.id));
  if (!bu.urlaubAbziehen) return { ...m, abwesenheiten: abw };
  const von = m.eintrittsdatum && m.eintrittsdatum > bu.von ? m.eintrittsdatum : bu.von;
  const bis = m.austrittsdatum && m.austrittsdatum < bu.bis ? m.austrittsdatum : bu.bis;
  if (bis < von) return { ...m, abwesenheiten: abw };
  return { ...m, abwesenheiten: [...abw, { id: buAbwId(bu.id), art: 'urlaub', von, bis, halb: false, notiz: `${bu.titel || 'Betriebsurlaub'} (automatisch)`, betriebsurlaub: bu.id }] };
}

/** Eintrag wieder entfernen. */
export function betriebsurlaubAusAkte(m, buId) {
  return { ...m, abwesenheiten: (m.abwesenheiten || []).filter((a) => a.id !== buAbwId(buId)) };
}

/** Eigene Urlaube/Krankheit, die sich mit dem Betriebsurlaub überschneiden (Hinweis fürs Büro). */
export function ueberschneidungen(m, bu) {
  return (m.abwesenheiten || []).filter((a) => a.id !== buAbwId(bu.id) && a.von <= bu.bis && bu.von <= a.bis);
}

/** Liegt ein Tag im Betriebsurlaub? */
export function imBetriebsurlaub(datum, liste = []) {
  return (liste || []).find((b) => !b._geloescht && datum >= b.von && datum <= b.bis) || null;
}

/** Termine (Plantafel/Projekte), die in einen Betriebsurlaub fallen. */
export function termineImBetriebsurlaub(termine = [], liste = []) {
  return termine
    .map((t) => {
      const von = String(t.datum || t.von || '').slice(0, 10);
      const bis = DATUM.test(String(t.bisDatum || t.bis || '').slice(0, 10)) ? String(t.bisDatum || t.bis).slice(0, 10) : von;
      return { termin: t, bu: DATUM.test(von) ? (liste || []).find((b) => !b._geloescht && von <= b.bis && b.von <= bis) || null : null };
    })
    .filter((x) => x.bu);
}

/** Nächster oder laufender Betriebsurlaub. */
export function naechsterBetriebsurlaub(liste = [], heute) {
  return [...(liste || [])].filter((b) => !b._geloescht && b.bis >= heute).sort((a, b) => a.von.localeCompare(b.von))[0] || null;
}

/**
 * Brückentage im Jahr: Werktage zwischen Feiertag und Wochenende.
 * [{ von, bis, urlaubstage, freieTage, feiertag, text }]
 */
export function brueckentage(jahr, land = 'NW') {
  const ft = feiertage(Number(jahr), land);
  const frei = new Set(ft.map(([d]) => d));
  const istFrei = (d) => frei.has(d) || [0, 6].includes(wochentag(d));
  const vorschlaege = [];
  const gesehen = new Set();
  for (const [d, name] of ft) {
    const wt = wochentag(d);
    if ([0, 6].includes(wt)) continue;
    // nach links und rechts bis zum nächsten freien Block mit höchstens 2 Urlaubstagen suchen
    for (const richtung of [-1, 1]) {
      const tage = [];
      let t = plusTageIso(d, richtung);
      while (!istFrei(t) && tage.length < 3) { tage.push(t); t = plusTageIso(t, richtung); }
      if (!tage.length || tage.length > 2 || !istFrei(t)) continue;
      const von = richtung < 0 ? tage[tage.length - 1] : tage[0];
      const bis = richtung < 0 ? tage[0] : tage[tage.length - 1];
      const key = `${von}|${bis}`;
      if (gesehen.has(key)) continue;
      gesehen.add(key);
      // zusammenhängende freie Tage zählen
      let a = von; while (istFrei(plusTageIso(a, -1))) a = plusTageIso(a, -1);
      let b = bis; while (istFrei(plusTageIso(b, 1))) b = plusTageIso(b, 1);
      const freieTage = Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000) + 1;
      vorschlaege.push({ von, bis, urlaubstage: tage.length, freieTage, feiertag: name, ab: a, bisFrei: b, text: `${tage.length === 1 ? `${WT[wochentag(von)]} ${datumDe(von)}` : `${WT[wochentag(von)]} ${datumDe(von)} – ${WT[wochentag(bis)]} ${datumDe(bis)}`}: ${tage.length} Urlaubstag${tage.length === 1 ? '' : 'e'} für ${freieTage} freie Tage (${name})` });
    }
  }
  // zwischen den Jahren
  const weih = `${jahr}-12-24`;
  const silv = `${jahr}-12-31`;
  let ut = 0;
  for (let t = weih; t <= silv; t = plusTageIso(t, 1)) if (!istFrei(t)) ut++;
  if (ut) {
    const neujahr2 = `${Number(jahr) + 1}-01-01`;
    let b = neujahr2; while ([0, 6].includes(wochentag(plusTageIso(b, 1)))) b = plusTageIso(b, 1);
    let a = weih; while (istFrei(plusTageIso(a, -1))) a = plusTageIso(a, -1);
    const freieTage = Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000) + 1;
    vorschlaege.push({ von: weih, bis: silv, urlaubstage: ut, freieTage, feiertag: 'Weihnachten/Neujahr', ab: a, bisFrei: b, zwischenDenJahren: true, text: `Zwischen den Jahren (${datumDe(weih)} – ${datumDe(silv)}): ${ut} Urlaubstage für ${freieTage} freie Tage` });
  }
  return vorschlaege.sort((x, y) => x.von.localeCompare(y.von)).map((v) => ({ ...v, effizienz: Math.round((v.freieTage / v.urlaubstage) * 10) / 10 }));
}

/** Hinweistext für Kunden. */
export function betriebsurlaubText(bu, { art = 'mail', betrieb = {} } = {}) {
  const firma = betrieb.firmenname || 'unser Betrieb';
  const zeit = `vom ${datumDe(bu.von)} bis ${datumDe(bu.bis)}`;
  const wieder = datumDe(naechsterWerktag(bu.bis));
  const not = bu.notdienst ? `In dringenden Notfällen erreichen Sie uns unter: ${bu.notdienst}.` : '';
  const tel = betrieb.telefon ? ` Telefon ${betrieb.telefon}` : '';
  if (art === 'website') return `🏖 ${bu.titel || 'Betriebsurlaub'}: ${firma} ist ${zeit} geschlossen. Ab ${wieder} sind wir wieder für Sie da. ${not}`.trim();
  if (art === 'abwesenheit') return `Vielen Dank für Ihre Nachricht. ${firma} ist ${zeit} im Betriebsurlaub. Ihre Nachricht wird ab ${wieder} bearbeitet. ${not}`.replace(/\s+/g, ' ').trim();
  if (art === 'telefon') return `Guten Tag, Sie haben ${firma} erreicht. Wir sind ${zeit} im Betriebsurlaub und ab ${wieder} wieder für Sie da. ${not} Vielen Dank.`.replace(/\s+/g, ' ').trim();
  return [
    'Guten Tag,',
    '',
    `wir möchten Sie rechtzeitig informieren: ${firma} ist ${zeit} im Betriebsurlaub.`,
    `Ab ${wieder} sind wir wieder wie gewohnt für Sie da.`,
    not,
    'Wenn Sie vorher noch einen Termin brauchen, melden Sie sich gern bald bei uns.',
    '',
    'Freundliche Grüße',
    betrieb.inhaber || '',
    betrieb.firmenname || '',
    tel.trim(),
  ].filter((z, i, l) => z !== '' || l[i - 1] !== '').join('\n').trim();
}

function naechsterWerktag(d) {
  let t = plusTageIso(d, 1);
  while ([0, 6].includes(wochentag(t))) t = plusTageIso(t, 1);
  return t;
}
