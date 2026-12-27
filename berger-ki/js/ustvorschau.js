// Umsatzsteuer-Vorschau: Zahllast je Monat oder Quartal aus Ausgangs-
// rechnungen, Eingangsrechnungen und Kasse, getrennt nach 19 %, 7 %, 0 % (PV)
// und § 13b, mit Warnungen bei unstimmigen Belegen. Nur zur Orientierung –
// keine Steuerberatung. Reine Logik (tests/runde15.test.mjs).

import { alleRechnungsbelege, belegBetraege } from './logik.js';

export const UST_HINWEIS = 'Vorschau zur Orientierung aus den Belegen in der App – keine Steuerberatung und keine Umsatzsteuer-Voranmeldung. Maßgeblich sind Buchhaltung und Steuerbüro.';
export const UST_ZEITRAUM = { monat: 'Monat', quartal: 'Quartal' };
export const VERSTEUERUNG = { soll: 'Soll-Versteuerung (nach Rechnungsdatum)', ist: 'Ist-Versteuerung (nach Zahlungseingang)' };

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const letzterTag = (j, m) => new Date(Date.UTC(j, m, 0)).getUTCDate();
const pad = (n) => String(n).padStart(2, '0');

/** Zeiträume eines Jahres. */
export function ustZeitraeume(jahr, art = 'monat') {
  const j = Number(jahr);
  if (art === 'quartal') {
    return [1, 2, 3, 4].map((q) => ({ key: `${j}-Q${q}`, name: `${q}. Quartal ${j}`, von: `${j}-${pad(q * 3 - 2)}-01`, bis: `${j}-${pad(q * 3)}-${letzterTag(j, q * 3)}` }));
  }
  return MONATE.map((n, i) => ({ key: `${j}-${pad(i + 1)}`, name: `${n} ${j}`, von: `${j}-${pad(i + 1)}-01`, bis: `${j}-${pad(i + 1)}-${letzterTag(j, i + 1)}` }));
}

/** Zeitraum, in dem ein Datum liegt. */
export function zeitraumVon(datum, art = 'monat') {
  return ustZeitraeume(Number(String(datum).slice(0, 4)), art).find((z) => datum >= z.von && datum <= z.bis);
}

const leer = () => ({ netto: 0, steuer: 0 });
const add = (o, netto, steuer = 0) => { o.netto = cent(o.netto + netto); o.steuer = cent(o.steuer + steuer); };

/** Steuerschlüssel eines Ausgangsbelegs. */
export function ausgangSchluessel(beleg) {
  if (beleg.kleinunternehmer) return 'klein';
  if (beleg.steuerart === '13b') return 'r13b';
  if (beleg.steuerart === 'pv') return 'u0';
  const s = Number(beleg.steuersatz) || 0;
  return s === 7 ? 'u7' : s === 0 ? 'u0' : 'u19';
}

/** Zahlungen eines Ausgangsbelegs im Zeitraum als Anteil (für die Ist-Versteuerung). */
function istAnteil(r, von, bis) {
  const b = r.beleg || {};
  const gesamt = Math.abs(Number(r.gesamt) || 0);
  if (!gesamt) return 0;
  if (r.art === 'storno') return r.datum >= von && r.datum <= bis ? 1 : 0;
  let summe = 0;
  for (const t of b.teilzahlungen || []) if (t.datum >= von && t.datum <= bis) summe += Number(t.betrag) || 0;
  const teil = (b.teilzahlungen || []).reduce((s, t) => s + (Number(t.betrag) || 0), 0);
  if (b.bezahltAm && b.bezahltAm >= von && b.bezahltAm <= bis) summe += Math.max(0, gesamt - teil);
  return Math.min(1, summe / gesamt);
}

/**
 * Vorschau für einen Zeitraum.
 * Ergebnis: { umsatz: { u19, u7, u0, r13b, klein }, vorsteuer: { v19, v7, v0 }, rc13b,
 *   ust, vorsteuerSumme, zahllast, hinweise, anzahl }
 */
export function ustVorschau({ projekte = [], belege = [], kasse = [], betrieb = {}, von, bis, versteuerung = 'soll' } = {}) {
  const umsatz = { u19: leer(), u7: leer(), u0: leer(), r13b: leer(), klein: leer() };
  const vorsteuer = { v19: leer(), v7: leer(), v0: leer() };
  const rc13b = leer();
  const hinweise = [];
  const anzahl = { ausgang: 0, eingang: 0, kasse: 0 };
  const imZeitraum = (d) => d && d >= von && d <= bis;
  const klein = !!betrieb.kleinunternehmer;

  for (const r of alleRechnungsbelege((projekte || []).filter((p) => !p._geloescht))) {
    if (!r.beleg?.nummer) continue;
    const anteil = versteuerung === 'ist' ? istAnteil(r, von, bis) : (imZeitraum(r.datum) ? 1 : 0);
    if (!anteil) continue;
    const bb = belegBetraege(r.beleg);
    const netto = cent((bb.netto - bb.abzuege.netto) * anteil);
    const steuer = cent((bb.steuer - bb.abzuege.steuer) * anteil);
    const key = ausgangSchluessel(r.beleg);
    add(umsatz[key], netto, key === 'u19' || key === 'u7' ? steuer : 0);
    anzahl.ausgang++;
    const satz = Number(r.beleg.steuersatz) || 0;
    if (!['klein', 'r13b', 'u0'].includes(key) && ![7, 19].includes(satz)) hinweise.push({ art: 'ausgang', text: `Rechnung ${r.beleg.nummer}: ungewöhnlicher Steuersatz ${satz} %.` });
    if (key === 'u0' && r.beleg.steuerart !== 'pv' && !klein) hinweise.push({ art: 'ausgang', text: `Rechnung ${r.beleg.nummer}: 0 % ohne PV-Kennzeichen – Steuersatz prüfen.` });
  }

  for (const b of belege || []) {
    if (b._geloescht || !imZeitraum(b.datum)) continue;
    const f = b.art === 'gutschrift' || b.gutschrift ? -1 : 1;
    const netto = cent(f * (Number(b.netto) || 0));
    const steuer = cent(f * (Number(b.steuer) || 0));
    const satz = Number(b.steuersatz);
    anzahl.eingang++;
    const name = `${b.lieferant || 'Eingangsrechnung'}${b.rechnungsnummer ? ` ${b.rechnungsnummer}` : ''}`;
    if (b.reverseCharge) {
      const s = satz === 7 ? 7 : 19;
      add(rc13b, netto, cent(netto * s / 100));
      if (steuer) hinweise.push({ art: 'eingang', belegId: b.id, text: `${name}: § 13b, aber mit Umsatzsteuer – bitte prüfen.` });
      continue;
    }
    if (![0, 7, 19].includes(satz)) { hinweise.push({ art: 'eingang', belegId: b.id, text: `${name}: kein gültiger Steuersatz.` }); continue; }
    add(vorsteuer[`v${satz}`], netto, steuer);
    const soll = cent(netto * satz / 100);
    if (Math.abs(soll - steuer) > Math.max(1, Math.abs(soll) * 0.02)) hinweise.push({ art: 'eingang', belegId: b.id, text: `${name}: Steuer ${steuer.toFixed(2).replace('.', ',')} € passt nicht zu ${satz} % von ${netto.toFixed(2).replace('.', ',')} €.` });
    if (satz === 0 && netto > 250) hinweise.push({ art: 'eingang', belegId: b.id, text: `${name}: ohne Vorsteuer – richtig (z. B. Ausland, Kleinunternehmer)?` });
  }

  const storniert = new Set((kasse || []).filter((e) => e.stornoVon).map((e) => e.stornoVon));
  for (const e of kasse || []) {
    if (!imZeitraum(e.datum) || !['einnahme', 'ausgabe'].includes(e.art) || e.stornoVon || storniert.has(e.id)) continue;
    const satz = Number(e.steuersatz) || 0;
    const brutto = Math.abs(Number(e.betrag) || 0);
    const netto = cent(brutto / (1 + satz / 100));
    const steuer = cent(brutto - netto);
    anzahl.kasse++;
    if (e.art === 'einnahme') {
      if (klein) add(umsatz.klein, brutto);
      else add(umsatz[satz === 7 ? 'u7' : satz === 19 ? 'u19' : 'u0'], netto, steuer);
      if (!satz && !klein) hinweise.push({ art: 'kasse', text: `Kasse Nr. ${e.nr}: Einnahme ohne Umsatzsteuer – prüfen.` });
    } else add(vorsteuer[`v${[0, 7, 19].includes(satz) ? satz : 0}`], netto, steuer);
  }

  const rcSteuer = klein ? rc13b.steuer : rc13b.steuer;
  const ust = klein ? rcSteuer : cent(umsatz.u19.steuer + umsatz.u7.steuer + rcSteuer);
  const vorsteuerSumme = klein ? 0 : cent(vorsteuer.v19.steuer + vorsteuer.v7.steuer + vorsteuer.v0.steuer + rcSteuer);
  if (klein) hinweise.unshift({ art: 'info', text: 'Kleinunternehmer: keine Umsatzsteuer auf eigene Rechnungen. Für § 13b-Leistungen schuldest du die Steuer trotzdem.' });
  return { umsatz, vorsteuer, rc13b, ust, vorsteuerSumme, zahllast: cent(ust - vorsteuerSumme), hinweise, anzahl, von, bis, versteuerung, kleinunternehmer: klein };
}

/** Übersicht über alle Zeiträume eines Jahres. */
export function ustJahr({ jahr, art = 'monat', ...rest }) {
  return ustZeitraeume(jahr, art).map((z) => ({ ...z, v: ustVorschau({ ...rest, von: z.von, bis: z.bis }) }));
}

/** Zeilen für Tabelle/PDF/CSV mit Kennzahl als Orientierung. */
export function ustZeilen(v) {
  const z = [
    ['Umsätze 19 %', 'Kz 81', v.umsatz.u19.netto, v.umsatz.u19.steuer],
    ['Umsätze 7 %', 'Kz 86', v.umsatz.u7.netto, v.umsatz.u7.steuer],
    ['Umsätze 0 % (PV, § 12 Abs. 3 UStG)', 'Kz 87', v.umsatz.u0.netto, 0],
    ['Umsätze § 13b (Kunde schuldet die Steuer)', 'Kz 60', v.umsatz.r13b.netto, 0],
    ['Bauleistungen § 13b erhalten', 'Kz 84/85', v.rc13b.netto, v.rc13b.steuer],
    ['Vorsteuer aus Rechnungen und Kasse', 'Kz 66', cent(v.vorsteuer.v19.netto + v.vorsteuer.v7.netto + v.vorsteuer.v0.netto), cent(v.vorsteuer.v19.steuer + v.vorsteuer.v7.steuer + v.vorsteuer.v0.steuer)],
    ['Vorsteuer § 13b', 'Kz 67', v.rc13b.netto, v.rc13b.steuer],
  ];
  if (v.kleinunternehmer) z.unshift(['Umsätze als Kleinunternehmer', '–', v.umsatz.klein.netto, 0]);
  return z.filter((r) => r[2] || r[3]);
}

const zahlDe = (n) => cent(n).toFixed(2).replace('.', ',');

/** CSV einer Jahresübersicht (Semikolon, mit BOM). */
export function ustCsv(jahr) {
  const kopf = ['Zeitraum', 'Umsatz 19 % netto', 'USt 19 %', 'Umsatz 7 % netto', 'USt 7 %', 'Umsatz 0 % PV', 'Umsatz 13b', 'Eingang 13b netto', 'USt 13b', 'Vorsteuer', 'Zahllast'];
  const zeilen = jahr.map(({ name, v }) => [name, v.umsatz.u19.netto, v.umsatz.u19.steuer, v.umsatz.u7.netto, v.umsatz.u7.steuer, v.umsatz.u0.netto, v.umsatz.r13b.netto, v.rc13b.netto, v.rc13b.steuer, v.vorsteuerSumme, v.zahllast]);
  return `\ufeff${[kopf, ...zeilen].map((r) => r.map((x) => (typeof x === 'number' ? zahlDe(x) : `"${String(x).replace(/"/g, '""')}"`)).join(';')).join('\r\n')}\r\n`;
}
