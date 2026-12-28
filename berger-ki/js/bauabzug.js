// Bauabzugsteuer (§§ 48 ff. EStG) aus Sicht des Betriebs als Leistender:
// Unternehmer-Kunden müssen 15 % der Gegenleistung einbehalten, wenn keine
// gültige Freistellungsbescheinigung vorliegt. Der Betrieb verschickt seine
// Freistellung (aus den Firmennachweisen) und bucht Einbehalte als Zahlung
// (Teilzahlung art 'bauabzug'), damit die Rechnung nicht im Mahnlauf landet.
// Reine Logik (tests/runde22.test.mjs). Keine Steuerberatung.

import { belegBetraege, teilzahlungsSumme } from './logik.js';

export const BA_SATZ = 15;
export const BA_HINWEIS = 'Hilfe zur Bauabzugsteuer (§§ 48 ff. EStG): Der Kunde behält 15 % ein, wenn ihm keine gültige Freistellungsbescheinigung vorliegt, und führt den Betrag ans Finanzamt ab. Der Einbehalt wird auf die eigenen Steuern angerechnet – Abrechnungsbeleg des Kunden aufbewahren. Keine Steuerberatung.';
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const iso = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '');
const plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** Neueste eigene Freistellung aus betrieb.firmennachweise. */
export function eigeneFreistellung(betrieb = {}, heute) {
  const n = (betrieb.firmennachweise || []).filter((x) => x.art === 'freistellung').sort((a, b) => String(b.ausgestellt || '').localeCompare(String(a.ausgestellt || '')))[0] || null;
  if (!n) return { n: null, status: 'fehlt' };
  if (n.gueltigBis && n.gueltigBis < heute) return { n, status: 'abgelaufen' };
  if (n.gueltigBis && n.gueltigBis <= plus(heute, 60)) return { n, status: 'bald' };
  return { n, status: 'ok' };
}

/** Freistellung gültig an einem Datum? */
export function freistellungAm(betrieb = {}, datum) {
  return (betrieb.firmennachweise || []).some((x) => x.art === 'freistellung' && (!x.ausgestellt || x.ausgestellt <= datum) && (!x.gueltigBis || x.gueltigBis >= datum));
}

/** Kunde ist Unternehmer bzw. juristische Person des öffentlichen Rechts (nur dann Bauabzug). */
export const bauabzugKunde = (kunde = {}) => !!(kunde && (kunde.firma || kunde.oeffentlich)) && !kunde.keinBauabzug;

export const einbehaltSumme = (beleg) => cent((beleg?.teilzahlungen || []).filter((z) => z.art === 'bauabzug').reduce((n, z) => n + (Number(z.betrag) || 0), 0));

/** 15 % des Bruttobetrags (Gegenleistung inkl. USt), bei § 13b ohne USt. */
export function bauabzugBetrag(beleg) {
  const b = belegBetraege(beleg);
  return cent(b.zahlbetrag * BA_SATZ / 100);
}

/** Zahlung für zahlungBuchen() bauen: Einbehalt des Kunden. */
export function bauabzugZahlung(beleg, { datum, betrag, finanzamt = '', zeitraum = '' } = {}) {
  if (!iso(datum)) throw new Error('Bitte das Datum des Einbehalts angeben.');
  const max = bauabzugBetrag(beleg);
  const b = betrag === undefined || betrag === '' ? max : cent(String(betrag).replace(',', '.'));
  if (!(b > 0)) throw new Error('Bitte einen Betrag über 0 € angeben.');
  if (b > max + 0.01) throw new Error(`Der Einbehalt darf höchstens 15 % betragen (${max.toFixed(2).replace('.', ',')} €).`);
  const notiz = ['Bauabzugsteuer (§ 48 EStG)', String(finanzamt).trim().slice(0, 80) && `FA ${String(finanzamt).trim().slice(0, 80)}`, String(zeitraum).trim().slice(0, 20) && `Anmeldung ${String(zeitraum).trim().slice(0, 20)}`].filter(Boolean).join(' · ');
  return { datum, betrag: b, art: 'bauabzug', name: 'Bauabzugsteuer (§ 48 EStG)', notiz };
}

/** Übersicht je Jahr: Rechnungen und Abschläge an Unternehmer-Kunden. */
export function bauabzugUebersicht(projekte = [], kunden = [], { betrieb = {}, jahr } = {}) {
  const km = new Map(kunden.map((k) => [k.id, k]));
  const zeilen = [];
  for (const p of projekte) {
    if (!p || p._geloescht) continue;
    const kunde = km.get(p.kundeId);
    if (!bauabzugKunde(kunde)) continue;
    const belege = [...(p.rechnung ? [{ b: p.rechnung, art: 'rechnung' }] : []), ...(p.abschlaege || []).filter((a) => !a.storno).map((a) => ({ b: a, art: 'abschlag' }))];
    for (const { b, art } of belege) {
      if (!b.datum || (jahr && !b.datum.startsWith(String(jahr)))) continue;
      const einbehalt = einbehaltSumme(b);
      const freigestellt = freistellungAm(betrieb, b.datum);
      zeilen.push({ p, kunde, beleg: b, art, betrag: belegBetraege(b).zahlbetrag, einbehalt, moeglich: bauabzugBetrag(b), freigestellt, gezahlt: teilzahlungsSumme(b), risiko: !freigestellt && !einbehalt && !(p.status === 'bezahlt' || b.bezahlt) });
    }
  }
  zeilen.sort((a, b) => String(b.beleg.datum).localeCompare(String(a.beleg.datum)));
  return { zeilen, einbehalt: cent(zeilen.reduce((n, z) => n + z.einbehalt, 0)), risiko: zeilen.filter((z) => z.risiko) };
}

/** Mail mit der Freistellungsbescheinigung an einen Kunden. */
export function freistellungMail(n, kunde = {}, betrieb = {}) {
  const firma = betrieb.firmenname || 'unser Betrieb';
  const dat = (d) => (d ? d.split('-').reverse().join('.') : '');
  return {
    an: kunde.email || '',
    betreff: `Freistellungsbescheinigung § 48b EStG – ${firma}`,
    text: `Sehr geehrte Damen und Herren,\n\nanbei erhalten Sie unsere Freistellungsbescheinigung nach § 48b EStG${n?.nummer ? ` (Nr. ${n.nummer}` : ''}${n?.aussteller ? `${n?.nummer ? ', ' : ' ('}${n.aussteller}` : ''}${n?.nummer || n?.aussteller ? ')' : ''}${n?.gueltigBis ? `, gültig bis ${dat(n.gueltigBis)}` : ''}. Ein Steuerabzug für Bauleistungen ist damit nicht vorzunehmen.\n\nMit freundlichen Grüßen\n${firma}`,
  };
}
