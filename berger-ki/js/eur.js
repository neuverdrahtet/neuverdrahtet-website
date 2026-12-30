// Einnahmen-Überschuss-Rechnung (§ 4 Abs. 3 EStG) als Vorbereitung: nach
// Zahlungsdatum (Zufluss/Abfluss, § 11 EStG) aus Rechnungen, Eingangs-
// rechnungen, Kassenbuch und Anlagenverzeichnis. Brutto-Methode wie in der
// Anlage EÜR: vereinnahmte Umsatzsteuer ist Einnahme, gezahlte Vorsteuer und
// USt-Zahlungen ans Finanzamt sind Ausgaben. Reine Logik, ohne DOM.
// Keine Steuererklärung, keine Steuerberatung.

import { belegBetraege, gutschriftSumme, rundeCent } from './logik.js';
import { KOSTENARTEN, kostenartVon } from './bwa.js';
import { anlagenverzeichnis, GWG_GRENZE } from './afa.js';

export const EUR_HINWEIS = 'Vorbereitung der Einnahmen-Überschuss-Rechnung aus den Belegen in der App, nach Zahlungsdatum – keine Steuererklärung und keine Steuerberatung. Löhne, Abschreibungen außerhalb des Inventars, Privatanteile, Bewirtung und weitere Posten ergänzt das Steuerbüro.';

const cent = rundeCent;
const imJahr = (d, j) => String(d || '').startsWith(`${j}-`);

/**
 * Zahlungen auf einen Ausgangsbeleg: [{ datum, betrag }]. Teilzahlungen,
 * sonst die eine Zahlung, sonst (bezahlt ohne erfasste Zahlung) der
 * Zahlbetrag zum Bezahlt-Datum.
 */
export function zahlungenAuf(beleg, { bezahlt = false, offenBetrag = null } = {}) {
  if (beleg?.teilzahlungen?.length) return beleg.teilzahlungen.map((z) => ({ datum: z.datum, betrag: cent(z.betrag) }));
  if (beleg?.zahlung?.datum) return [{ datum: beleg.zahlung.datum, betrag: cent(beleg.zahlung.betrag) }];
  if (bezahlt && beleg?.bezahltAm) return [{ datum: beleg.bezahltAm, betrag: cent(offenBetrag ?? belegBetraege(beleg).zahlbetrag) }];
  return [];
}

/** Gestellte (nicht stornierte) Ausgangsbelege eines Projekts mit Bezahlt-Kennzeichen. */
function ausgangsbelege(p) {
  const liste = [];
  for (const a of p.abschlaege || []) if (a?.nummer && !a.storno) liste.push({ beleg: a, bezahlt: !!a.bezahlt, art: 'abschlag' });
  if (p.rechnung?.nummer) liste.push({ beleg: p.rechnung, bezahlt: p.status === 'bezahlt' || !!p.rechnung.bezahlt, art: 'rechnung' });
  return liste;
}

/**
 * EÜR eines Jahres. Ergebnis:
 * { jahr, einnahmen: { netto, ust, kasseNetto, kasseUst, ustErstattung, summe },
 *   ausgaben: { kosten: {kostenart: netto}, afa, vorsteuer, ustZahlungen, summe },
 *   gewinn, posten: [...], hinweise: [...] }
 */
export function eur({ projekte = [], belege = [], kasse = [], inventar = [], jahr, ust = {}, betrieb = {} } = {}) {
  const j = Number(jahr);
  const klein = !!betrieb.kleinunternehmer;
  const ein = { netto: 0, ust: 0, kasseNetto: 0, kasseUst: 0, ustErstattung: cent(Number(ust.erstattet) || 0), summe: 0 };
  const aus = { kosten: Object.fromEntries(Object.keys(KOSTENARTEN).map((k) => [k, 0])), afa: 0, vorsteuer: 0, ustZahlungen: cent(Number(ust.gezahlt) || 0), summe: 0 };
  const hinweise = [];
  const posten = [];

  for (const p of projekte) {
    if (p._geloescht) continue;
    for (const { beleg, bezahlt, art } of ausgangsbelege(p)) {
      const bb = belegBetraege(beleg);
      const brutto = cent(bb.zahlbetrag);
      if (!(brutto > 0)) continue;
      const steuer = klein ? 0 : cent(bb.steuer - bb.abzuege.steuer);
      const anteilSteuer = brutto ? steuer / brutto : 0;
      const gutschrift = gutschriftSumme(p, beleg.nummer);
      for (const z of zahlungenAuf(beleg, { bezahlt, offenBetrag: cent(brutto - gutschrift) })) {
        if (!imJahr(z.datum, j) || !(z.betrag > 0)) continue;
        const u = cent(z.betrag * anteilSteuer);
        ein.netto = cent(ein.netto + z.betrag - u);
        ein.ust = cent(ein.ust + u);
        posten.push({ art: 'einnahme', quelle: art, datum: z.datum, text: `${beleg.nummer}`, netto: cent(z.betrag - u), steuer: u, projektId: p.id });
      }
      if (bezahlt && !beleg.bezahltAm && !beleg.zahlung && !beleg.teilzahlungen?.length && imJahr(beleg.datum, j)) hinweise.push(`${beleg.nummer}: bezahlt, aber ohne Zahlungsdatum – fehlt in der EÜR.`);
    }
  }

  for (const b of belege) {
    if (b._geloescht || b.status !== 'bezahlt') continue;
    const datum = b.bezahltAm || b.zahlung?.datum || '';
    if (!datum) { if (imJahr(b.datum, j)) hinweise.push(`${[b.lieferant || 'Eingangsrechnung', b.rechnungsnummer].filter(Boolean).join(' ')}: bezahlt, aber ohne Zahlungsdatum – fehlt in der EÜR.`); continue; }
    if (!imJahr(datum, j)) continue;
    const f = b.art === 'gutschrift' || b.gutschrift ? -1 : 1;
    const netto = cent(f * (Number(b.netto) || 0));
    // § 13b: Steuer und Vorsteuer heben sich auf, Ausgabe ist der Nettobetrag
    const steuer = b.reverseCharge || klein ? 0 : cent(f * (Number(b.steuer) || 0));
    if (b.eurAnlage) { posten.push({ art: 'anlage', datum, text: `${b.lieferant || ''} ${b.rechnungsnummer || ''}`.trim(), netto, steuer, belegId: b.id }); aus.vorsteuer = cent(aus.vorsteuer + steuer); continue; }
    const k = kostenartVon(b);
    aus.kosten[k] = cent(aus.kosten[k] + netto);
    aus.vorsteuer = cent(aus.vorsteuer + steuer);
    posten.push({ art: 'ausgabe', kostenart: k, datum, text: `${b.lieferant || ''} ${b.rechnungsnummer || ''}`.trim(), netto, steuer, belegId: b.id });
    if (netto > GWG_GRENZE && ['werkzeug', 'fahrzeug', 'sonstiges'].includes(k) && !b.eurPruefungOk) hinweise.push({ belegId: b.id, text: `${[b.lieferant || 'Eingangsrechnung', b.rechnungsnummer].filter(Boolean).join(' ')} (${netto.toFixed(2).replace('.', ',')} € netto): Anlagegut? Dann über die AfA statt sofort als Ausgabe.`.replace(/\s+/g, ' ') });
  }

  const storniert = new Set(kasse.filter((e) => e.stornoVon).map((e) => e.stornoVon));
  for (const e of kasse) {
    if (e.stornoVon || storniert.has(e.id) || !imJahr(e.datum, j) || !['einnahme', 'ausgabe'].includes(e.art)) continue;
    const satz = Number(e.steuersatz) || 0;
    const brutto = Math.abs(Number(e.betrag) || 0);
    const netto = klein ? brutto : cent(brutto / (1 + satz / 100));
    const steuer = cent(brutto - netto);
    if (e.art === 'einnahme') {
      if (e.projektRechnung) continue; // Barzahlung einer Rechnung: zählt dort
      ein.kasseNetto = cent(ein.kasseNetto + netto);
      ein.kasseUst = cent(ein.kasseUst + steuer);
      posten.push({ art: 'einnahme', quelle: 'kasse', datum: e.datum, text: `Kasse Nr. ${e.nr || ''} ${e.text || ''}`.trim(), netto, steuer });
    } else {
      const k = KOSTENARTEN[e.kostenart] ? e.kostenart : e.fahrzeugId ? 'fahrzeug' : 'sonstiges';
      aus.kosten[k] = cent(aus.kosten[k] + netto);
      aus.vorsteuer = cent(aus.vorsteuer + steuer);
      posten.push({ art: 'ausgabe', kostenart: k, quelle: 'kasse', datum: e.datum, text: `Kasse Nr. ${e.nr || ''} ${e.text || ''}`.trim(), netto, steuer });
    }
  }

  const av = anlagenverzeichnis(inventar, j);
  aus.afa = cent(av.summen.afa);
  if (av.ohne.length) hinweise.push(`${av.ohne.length} Geräte/Fahrzeuge im Inventar ohne Kaufdatum oder Preis – ihre AfA fehlt.`);
  const anlageBelege = posten.filter((x) => x.art === 'anlage');
  if (anlageBelege.length) hinweise.push(`${anlageBelege.length} Eingangsrechnung${anlageBelege.length === 1 ? '' : 'en'} als Anlagegut markiert: nicht als Ausgabe gezählt, bitte im Inventar mit Kaufdatum und Preis erfassen (AfA).`);
  if (!ust.gezahlt && !ust.erstattet && !klein) hinweise.push('USt-Zahlungen an das Finanzamt und Erstattungen sind noch nicht eingetragen.');

  ein.summe = cent(ein.netto + ein.ust + ein.kasseNetto + ein.kasseUst + ein.ustErstattung);
  const kostenSumme = cent(Object.values(aus.kosten).reduce((s, v) => s + v, 0));
  aus.summe = cent(kostenSumme + aus.afa + aus.vorsteuer + aus.ustZahlungen);
  return { jahr: j, kleinunternehmer: klein, einnahmen: ein, ausgaben: { ...aus, kostenSumme }, gewinn: cent(ein.summe - aus.summe), posten: posten.sort((a, b) => a.datum.localeCompare(b.datum)), hinweise: hinweise.map((h) => (typeof h === 'string' ? { text: h } : h)), anlagen: av };
}

/** Zeilen für Tabelle/PDF/CSV: [Bereich, Bezeichnung, Betrag]. */
export function eurZeilen(r) {
  const z = [
    ['Einnahmen', r.kleinunternehmer ? 'Betriebseinnahmen (Kleinunternehmer)' : 'Betriebseinnahmen netto (Rechnungen)', r.einnahmen.netto],
    ['Einnahmen', 'Betriebseinnahmen netto (Kasse)', r.einnahmen.kasseNetto],
    ['Einnahmen', 'Vereinnahmte Umsatzsteuer', cent(r.einnahmen.ust + r.einnahmen.kasseUst)],
    ['Einnahmen', 'Umsatzsteuer-Erstattungen vom Finanzamt', r.einnahmen.ustErstattung],
    ...Object.entries(r.ausgaben.kosten).filter(([, v]) => v).map(([k, v]) => ['Ausgaben', KOSTENARTEN[k], v]),
    ['Ausgaben', 'Abschreibungen (AfA, GWG, Sammelposten)', r.ausgaben.afa],
    ['Ausgaben', 'Gezahlte Vorsteuer', r.ausgaben.vorsteuer],
    ['Ausgaben', 'An das Finanzamt gezahlte Umsatzsteuer', r.ausgaben.ustZahlungen],
  ].filter((x) => x[2]);
  return [...z, ['Summe', 'Betriebseinnahmen', r.einnahmen.summe], ['Summe', 'Betriebsausgaben', r.ausgaben.summe], ['Ergebnis', r.gewinn >= 0 ? 'Gewinn' : 'Verlust', r.gewinn]];
}

const de = (n) => cent(n).toFixed(2).replace('.', ',');
const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;

/** CSV (Semikolon, BOM): Übersicht und alle Posten mit Datum. */
export function eurCsv(r) {
  const kopf = [['Bereich', 'Bezeichnung', 'Betrag'], ...eurZeilen(r).map(([a, b, c]) => [a, b, de(c)])];
  const posten = [['Datum', 'Art', 'Kostenart', 'Text', 'Netto', 'Steuer'], ...r.posten.map((x) => [x.datum.split('-').reverse().join('.'), x.art === 'einnahme' ? 'Einnahme' : x.art === 'anlage' ? 'Anlagegut (nicht gezählt)' : 'Ausgabe', x.kostenart ? KOSTENARTEN[x.kostenart] : '', x.text, de(x.netto), de(x.steuer)])];
  const zeile = (r2) => r2.map((x) => (/^-?\d+,\d\d$/.test(x) ? x : q(x))).join(';');
  return `\ufeff${[...kopf.map(zeile), '', ...posten.map(zeile)].join('\r\n')}\r\n`;
}
