// Verzugszinsen tagesgenau (mit Wechsel des Basiszinssatzes und Teilzahlungen
// nach § 367 BGB), Forderungsaufstellung und Angaben für den Online-Mahnantrag.
// Reine Logik (tests/runde21.test.mjs). Keine Rechtsberatung.
import { belegBetraege, teilzahlungsSumme, gutschriftSumme } from './logik.js';

export const FORDERUNG_HINWEIS = 'Berechnung als Hilfe nach §§ 286, 288, 367 BGB. Ob und ab wann Verzug vorliegt, hängt vom Einzelfall ab. Keine Rechtsberatung.';

/** Basiszinssatz der Deutschen Bundesbank (gültig ab). Spätere Werte aus den Einstellungen. */
export const BASISZINS = [
  ['2016-07-01', -0.88], ['2023-01-01', 1.62], ['2023-07-01', 3.12], ['2024-01-01', 3.62],
  ['2024-07-01', 3.37], ['2025-01-01', 2.27], ['2025-07-01', 1.27],
];

export const VERZUG_ARTEN = {
  mahnung: 'ab dem Tag nach der ersten Mahnung',
  dreissig: '30 Tage nach Rechnungszugang (§ 286 Abs. 3 BGB)',
  faellig: 'ab dem Tag nach dem vereinbarten Zahlungstermin',
  manuell: 'eigenes Datum',
};

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const plus = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const tage = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);
const zahl = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const de = (iso) => (istDatum(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');
const euro = (n) => `${cent(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

/** 1. Januar oder 1. Juli, mit dem der Halbjahreszeitraum eines Tages beginnt. */
const halbjahr = (iso) => `${iso.slice(0, 4)}-${Number(iso.slice(5, 7)) >= 7 ? '07' : '01'}-01`;

/**
 * Tabelle der Basiszinssätze: feste Werte, eigene Einträge (betrieb.basiszinsen
 * [{ab, satz}]) und der in den Einstellungen gepflegte aktuelle Satz
 * (betrieb.basiszins) ab Beginn des laufenden Halbjahres, wenn er neuer ist.
 */
export function basiszinsTabelle(betrieb = {}, heute = new Date().toISOString().slice(0, 10)) {
  const map = new Map(BASISZINS);
  for (const e of betrieb.basiszinsen || []) if (istDatum(e?.ab) && Number.isFinite(zahl(e.satz))) map.set(e.ab, zahl(e.satz));
  const akt = zahl(betrieb.basiszins);
  const ab = halbjahr(heute);
  const letzte = [...map.keys()].sort().at(-1);
  if (Number.isFinite(akt) && ab > letzte) map.set(ab, akt);
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

export function basiszinsAm(tabelle, datum) {
  let satz = tabelle[0]?.[1] ?? 0;
  for (const [ab, s] of tabelle) if (ab <= datum) satz = s;
  return satz;
}

/**
 * Zinsen von „von“ bis „bis“ (beide einschließlich) auf die Hauptforderung,
 * Satz = Basiszins + Aufschlag, taggenau /365. Zahlungen im Zeitraum werden
 * nach § 367 BGB erst auf Kosten, dann Zinsen, dann Hauptforderung verrechnet
 * (ab dem Tag der Zahlung läuft der neue Betrag).
 */
export function zinsPerioden({ betrag, von, bis, aufschlag = 5, tabelle = BASISZINS, zahlungen = [], kosten = 0 }) {
  let haupt = cent(betrag);
  let kostenOffen = cent(kosten);
  let zinsOffen = 0;
  let zinsGesamt = 0;
  const perioden = [];
  const verrechnung = [];
  if (!istDatum(von) || !istDatum(bis) || bis < von || !(haupt > 0)) return { perioden, zinsen: 0, zinsenOffen: 0, kostenOffen, hauptOffen: Math.max(0, haupt), verrechnung };
  const ende = plus(bis, 1);
  const zahl2 = zahlungen.filter((z) => istDatum(z.datum) && z.datum >= von && z.datum <= bis && Number(z.betrag) > 0).sort((a, b) => a.datum.localeCompare(b.datum));
  const grenzen = new Set([von, ende, ...tabelle.map(([ab]) => ab).filter((ab) => ab > von && ab < ende), ...zahl2.map((z) => z.datum)]);
  const liste = [...grenzen].sort();
  for (let i = 0; i < liste.length - 1; i++) {
    const a = liste[i];
    for (const z of zahl2.filter((x) => x.datum === a)) {
      let rest = cent(z.betrag);
      const k = Math.min(rest, kostenOffen); kostenOffen = cent(kostenOffen - k); rest = cent(rest - k);
      const zi = Math.min(rest, cent(zinsOffen)); zinsOffen = cent(zinsOffen - zi); rest = cent(rest - zi);
      const h = Math.min(rest, haupt); haupt = cent(haupt - h); rest = cent(rest - h);
      verrechnung.push({ datum: z.datum, betrag: cent(z.betrag), aufKosten: cent(k), aufZinsen: cent(zi), aufHaupt: cent(h), ueberschuss: cent(rest) });
    }
    const b = liste[i + 1];
    const n = tage(a, b);
    if (n <= 0 || haupt <= 0) continue;
    const satz = Math.round((basiszinsAm(tabelle, a) + aufschlag) * 100) / 100;
    const z = satz > 0 ? haupt * satz / 100 * n / 365 : 0;
    zinsOffen += z; zinsGesamt += z;
    perioden.push({ von: a, bis: plus(b, -1), tage: n, kapital: haupt, satz, zinsen: cent(z) });
  }
  return { perioden, zinsen: cent(zinsGesamt), zinsenOffen: cent(zinsOffen), kostenOffen, hauptOffen: haupt, verrechnung };
}

/** Beginn des Verzugs nach Art. Liefert '' wenn (noch) kein Verzug. */
export function verzugsbeginn(beleg = {}, { art = '', kunde = null, manuell = '' } = {}) {
  const a = art || ((beleg.mahnungen || []).length ? 'mahnung' : kunde?.firma ? 'dreissig' : 'mahnung');
  if (a === 'manuell') return istDatum(manuell) ? manuell : '';
  if (a === 'mahnung') return (beleg.mahnungen || [])[0]?.datum ? plus(beleg.mahnungen[0].datum, 1) : '';
  if (a === 'faellig') return istDatum(beleg.faelligAm) ? plus(beleg.faelligAm, 1) : '';
  if (a === 'dreissig') return istDatum(beleg.datum) ? plus(beleg.datum, 31) : '';
  return '';
}

/**
 * Forderungsaufstellung für eine Rechnung oder einen Abschlag.
 * → { hauptforderung, verzugAb, art, aufschlag, satzText, perioden, zinsen,
 *     kosten:[{text,betrag}], kostenSumme, gezahltVorher, verrechnung, offen:{haupt,zinsen,kosten}, gesamt, hinweise }
 */
export function forderungsaufstellung(projekt, beleg, { betrieb = {}, kunde = null, bis, art = '', manuell = '', pauschale = true, heute = new Date().toISOString().slice(0, 10) } = {}) {
  const stichtag = istDatum(bis) ? bis : heute;
  const brutto = belegBetraege(beleg).zahlbetrag;
  const gutschrift = gutschriftSumme(projekt || {}, beleg.nummer);
  const firma = !!kunde?.firma;
  const aufschlag = firma ? 9 : 5;
  const verzugAb = verzugsbeginn(beleg, { art, kunde, manuell });
  const alle = [...(beleg.teilzahlungen || []), ...(beleg.zahlung && !(beleg.teilzahlungen || []).length ? [beleg.zahlung] : [])];
  const vorher = alle.filter((z) => !verzugAb || z.datum < verzugAb);
  const waehrend = alle.filter((z) => verzugAb && z.datum >= verzugAb && z.datum <= stichtag);
  const gezahltVorher = cent(vorher.reduce((n, z) => n + (Number(z.betrag) || 0), 0));
  const hauptforderung = cent(brutto - gutschrift - gezahltVorher);
  const kosten = [];
  const gebuehren = cent((beleg.mahnungen || []).reduce((n, m) => n + (Number(m.gebuehr) || 0), 0));
  const hat40 = (beleg.mahnungen || []).some((m) => Number(m.gebuehr) >= 40);
  if (gebuehren > 0) kosten.push({ text: hat40 && firma ? 'Mahnkosten / Verzugspauschale (§ 288 Abs. 5 BGB)' : 'Mahngebühren', betrag: gebuehren });
  if (firma && pauschale && !hat40 && verzugAb && verzugAb <= stichtag) kosten.push({ text: 'Verzugspauschale (§ 288 Abs. 5 BGB)', betrag: 40 });
  const kostenSumme = cent(kosten.reduce((n, k) => n + k.betrag, 0));
  const tabelle = basiszinsTabelle(betrieb, heute);
  const z = verzugAb && verzugAb <= stichtag
    ? zinsPerioden({ betrag: hauptforderung, von: verzugAb, bis: stichtag, aufschlag, tabelle, zahlungen: waehrend, kosten: kostenSumme })
    : { perioden: [], zinsen: 0, zinsenOffen: 0, kostenOffen: kostenSumme, hauptOffen: Math.max(0, hauptforderung), verrechnung: [] };
  const hinweise = [];
  if (!verzugAb) hinweise.push('Noch kein Verzugsbeginn: erst mahnen oder Datum wählen.');
  if (art === 'dreissig' && !firma) hinweise.push('Bei Verbrauchern gilt die 30-Tage-Regel nur, wenn in der Rechnung darauf hingewiesen wurde.');
  if (firma && kosten.some((k) => /Pauschale/.test(k.text))) hinweise.push('Die 40-€-Pauschale wird auf spätere Kosten der Rechtsverfolgung (z. B. Anwalt) angerechnet.');
  if (tabelle.at(-1)[0] < halbjahr(stichtag)) hinweise.push('Basiszinssatz für das laufende Halbjahr fehlt – bitte in den Einstellungen prüfen.');
  const offen = { haupt: z.hauptOffen, zinsen: z.zinsenOffen, kosten: z.kostenOffen };
  return {
    hauptforderung, gutschrift, gezahltVorher, verzugAb, art: art || ((beleg.mahnungen || []).length ? 'mahnung' : firma ? 'dreissig' : 'mahnung'), bis: stichtag, aufschlag, firma,
    satzText: `${aufschlag} Prozentpunkte über dem jeweiligen Basiszinssatz`,
    perioden: z.perioden, zinsen: z.zinsen, verrechnung: z.verrechnung, kosten, kostenSumme, offen,
    gesamt: cent(offen.haupt + offen.zinsen + offen.kosten), hinweise,
  };
}

const adresse = (x = {}) => [x.strasse, [x.plz, x.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
const nameVon = (k = {}) => k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ') || k.name || '';

/** Angaben, die im Online-Mahnantrag (www.online-mahnantrag.de) abgefragt werden – zum Abtippen. */
export function mahnantragDaten(auf, { betrieb = {}, kunde = {}, beleg = {} } = {}) {
  return [
    ['Antragsteller', [betrieb.firma || betrieb.name, adresse(betrieb)].filter(Boolean).join(' · ')],
    ['Antragsgegner', [nameVon(kunde), kunde.firma ? '(Firma – Rechtsform und Vertreter angeben)' : '(Privatperson)', adresse(kunde)].filter(Boolean).join(' ')],
    ['Anspruch', 'Werkvertrag / Werklohn – passende Anspruchsart im Katalog wählen'],
    ['Rechnung', `Nr. ${beleg.nummer || '–'} vom ${de(beleg.datum) || '–'}`],
    ['Hauptforderung', euro(auf.offen.haupt)],
    ['Laufende Zinsen', auf.verzugAb ? `${auf.satzText} ab ${de(auf.verzugAb)} aus ${euro(auf.offen.haupt)}` : 'keine (kein Verzugsbeginn)'],
    ['Zinsen bis heute (Info)', euro(auf.zinsen)],
    ['Auslagen / Mahnkosten', auf.kosten.length ? auf.kosten.map((k) => `${k.text}: ${euro(k.betrag)}`).join('; ') : '–'],
    ['Bankverbindung', [betrieb.iban, betrieb.bank].filter(Boolean).join(' · ') || '–'],
  ];
}

/** Abschnitte für berichtPdf. */
export function forderungPdfAbschnitte(auf, { beleg = {}, kunde = {} } = {}) {
  return [
    { titel: 'Forderung', kopf: ['Angabe', 'Wert'], zeilen: [
      ['Schuldner', nameVon(kunde)],
      ['Rechnung', `${beleg.nummer || '–'} vom ${de(beleg.datum)}`],
      ['Hauptforderung', euro(auf.hauptforderung)],
      ...(auf.gezahltVorher ? [['davon vor Verzug gezahlt (abgezogen)', euro(auf.gezahltVorher)]] : []),
      ['Verzug ab', de(auf.verzugAb) || '–'],
      ['Zinssatz', auf.satzText],
      ['Stichtag', de(auf.bis)],
    ] },
    { titel: 'Zinsberechnung', kopf: ['Zeitraum', 'Kapital → Zinsen'], zeilen: auf.perioden.length ? auf.perioden.map((p) => [`${de(p.von)} – ${de(p.bis)} (${p.tage} Tage, ${String(p.satz).replace('.', ',')} %)`, `${euro(p.kapital)} → ${euro(p.zinsen)}`]) : [['Keine Zinsen', '–']] },
    ...(auf.verrechnung.length ? [{ titel: 'Zahlungen während des Verzugs (§ 367 BGB)', kopf: ['Zahlung', 'Verrechnung'], zeilen: auf.verrechnung.map((v) => [`${de(v.datum)}: ${euro(v.betrag)}`, `Kosten ${euro(v.aufKosten)} · Zinsen ${euro(v.aufZinsen)} · Hauptforderung ${euro(v.aufHaupt)}`]) }] : []),
    { titel: 'Offen am Stichtag', kopf: ['Posten', 'Betrag'], zeilen: [
      ['Hauptforderung', euro(auf.offen.haupt)],
      ['Zinsen', euro(auf.offen.zinsen)],
      ...auf.kosten.map((k) => [k.text, euro(k.betrag)]),
      ...(auf.kosten.length && auf.offen.kosten !== auf.kostenSumme ? [['Kosten noch offen', euro(auf.offen.kosten)]] : []),
      ['Gesamt', euro(auf.gesamt)],
    ] },
  ];
}
