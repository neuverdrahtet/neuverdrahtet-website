// Rechnungs-Check vor dem Versand: Pflichtangaben nach § 14 Abs. 4 UStG
// (Name/Anschrift beider Seiten, Steuernummer bzw. USt-IdNr., Datum,
// fortlaufende Nummer, Leistungszeitpunkt, Menge/Art, Entgelt, Steuer bzw.
// Hinweis auf die Befreiung), dazu § 13b- und 0 %-Hinweise, Positionen ohne
// Preis, Doppelnummern und nicht abgezogene Abschläge. Ergebnis als Ampel.
// Nur eine Hilfe – keine Steuerberatung. Reine Logik (tests/runde17.test.mjs).

import { alleRechnungsbelege, aktiveAbschlaege, belegBetraege, kundenName } from './logik.js';

export const CHECK_HINWEIS = 'Prüft die üblichen Pflichtangaben nach § 14 UStG anhand der Daten in der App – keine Steuerberatung. In Zweifelsfällen bitte mit dem Steuerbüro klären.';
export const KLEINBETRAG = 250; // § 33 UStDV: Kleinbetragsrechnung bis 250 € brutto

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const leer = (v) => !String(v ?? '').trim();
const PV_WORTE = /(pv|photovoltaik|solar|modul|wechselrichter|speicher|batterie|balkonkraftwerk)/i;

/**
 * Prüft eine Rechnung (Schluss-, Abschlags-, Gutschrift-/Stornobeleg).
 * Liefert { ampel: 'gruen'|'gelb'|'rot', punkte: [{ stufe: 'fehler'|'warn'|'ok', text }], fehler, warnungen }.
 */
export function rechnungsCheck(beleg, { projekt = {}, betrieb = {}, kunde = null, projekte = [] } = {}) {
  const punkte = [];
  const fehler = (text) => punkte.push({ stufe: 'fehler', text });
  const warn = (text) => punkte.push({ stufe: 'warn', text });
  const ok = (text) => punkte.push({ stufe: 'ok', text });
  const b = beleg || {};
  const betraege = belegBetraege(b);
  const klein = Math.abs(betraege.brutto) <= KLEINBETRAG;

  // Leistender Unternehmer
  if (leer(betrieb.firmenname) || leer(betrieb.strasse) || leer(betrieb.ort)) fehler('Eigener Firmenname und Anschrift fehlen (Einstellungen → Firmendaten).');
  else ok('Eigener Name und Anschrift');
  if (leer(betrieb.steuernummer) && leer(betrieb.ustId)) fehler('Steuernummer oder USt-IdNr. des Betriebs fehlt.');
  else ok(betrieb.ustId ? 'USt-IdNr. des Betriebs' : 'Steuernummer des Betriebs');

  // Empfänger
  if (!kunde) fehler('Kein Kunde am Projekt – Name und Anschrift des Empfängers fehlen.');
  else if (!klein && (leer(kunde.strasse) || leer(kunde.ort) || kundenName(kunde) === '(ohne Namen)')) fehler(`Anschrift des Kunden unvollständig (${kundenName(kunde)}).`);
  else ok('Name und Anschrift des Kunden');

  // Nummer und Datum
  if (leer(b.nummer)) fehler('Die Rechnung hat keine Nummer.');
  else {
    const selbst = (x) => x.beleg === b || (x.projekt?.id === projekt?.id && x.beleg?.datum === b.datum && !!x.beleg?.storno === !!b.storno && !!x.beleg?.abschlag === !!b.abschlag);
    const gleich = alleRechnungsbelege(projekte).filter((x) => x.beleg?.nummer === b.nummer && !selbst(x));
    if (gleich.length) fehler(`Die Nummer ${b.nummer} gibt es schon (${gleich.length}×) – Rechnungsnummern müssen einmalig sein.`);
    else ok(`Fortlaufende Nummer ${b.nummer}`);
  }
  if (!ISO.test(b.datum || '')) fehler('Rechnungsdatum fehlt.');

  // Leistungszeitpunkt (bei Anzahlungen: Zeitpunkt der Vereinnahmung, wenn noch nicht geleistet)
  if (!b.abschlag && !b.storno && !b.gutschrift) {
    if (!ISO.test(b.leistungVon || '') && !ISO.test(b.leistungBis || '')) fehler('Leistungsdatum bzw. Leistungszeitraum fehlt.');
    else if ((b.leistungBis || b.leistungVon) > b.datum) warn('Das Leistungsende liegt nach dem Rechnungsdatum – stimmt der Leistungszeitraum?');
    else ok('Leistungsdatum bzw. -zeitraum');
  }

  // Positionen
  const pos = (b.positionen || []).filter((x) => !x.titel && x.art !== 'titel');
  if (!pos.length && !b.abschlag) fehler('Die Rechnung hat keine Positionen.');
  const ohnePreis = pos.filter((x) => !(Math.abs(Number(x.einzelpreis) || 0) > 0) && !x.ohneGb);
  if (ohnePreis.length) warn(`${ohnePreis.length} Position${ohnePreis.length === 1 ? '' : 'en'} ohne Preis: ${ohnePreis.slice(0, 3).map((x) => `„${String(x.bezeichnung || '').slice(0, 40)}“`).join(', ')}${ohnePreis.length > 3 ? ' …' : ''}`);
  const ohneText = pos.filter((x) => leer(x.bezeichnung));
  if (ohneText.length) fehler(`${ohneText.length} Position${ohneText.length === 1 ? '' : 'en'} ohne Bezeichnung (Art der Leistung fehlt).`);
  if (pos.length && !ohnePreis.length && !ohneText.length) ok('Positionen mit Bezeichnung und Preis');
  if (!(Math.abs(betraege.brutto) > 0) && !b.abschlag) warn('Der Rechnungsbetrag ist 0 €.');

  // Steuer
  const art = b.steuerart || '';
  if (b.kleinunternehmer) ok('Kleinunternehmer: Hinweis auf § 19 UStG wird gedruckt');
  else if (art === '13b') {
    if (!kunde?.ustId && !kunde?.steuernummer) warn('§ 13b: USt-IdNr. bzw. Steuernummer des Leistungsempfängers fehlt in der Kundenakte.');
    else ok('§ 13b: Hinweis „Steuerschuldnerschaft des Leistungsempfängers“ und USt-IdNr. werden gedruckt');
    if (kunde && !kunde.firma) warn('§ 13b bei einer Privatperson? Steuerschuldnerschaft gilt nur für Bauleistende bzw. Unternehmer als Empfänger.');
  } else if (art === 'pv') {
    const passt = pos.some((x) => PV_WORTE.test(`${x.bezeichnung} ${x.beschreibung || ''}`));
    if (!passt) warn('0 % nach § 12 Abs. 3 UStG, aber keine Position nennt PV-Module, Wechselrichter oder Speicher – Steuersatz prüfen.');
    else ok('0 % nach § 12 Abs. 3 UStG: Hinweis wird gedruckt');
  } else if (!(Number(b.steuersatz) > 0)) warn('Kein Steuersatz und kein Befreiungsgrund – bitte Steuerart prüfen.');
  else ok(`Umsatzsteuer ${Number(b.steuersatz)} % ausgewiesen`);

  // Abschläge in der Schlussrechnung
  if (!b.abschlag && !b.storno && !b.gutschrift && projekt) {
    const drin = new Set((b.abschlaege || []).map((a) => a.nummer));
    const fehlend = aktiveAbschlaege(projekt).filter((a) => a.nummer && !drin.has(a.nummer));
    if (fehlend.length) fehler(`Abschlag ${fehlend.map((a) => a.nummer).join(', ')} ist nicht abgezogen – droht Doppelberechnung.`);
    else if (drin.size) ok(`${drin.size} Abschlag${drin.size === 1 ? '' : 'rechnungen'} abgezogen`);
  }

  // Zahlung
  if (!b.storno && !b.gutschrift) {
    if (!ISO.test(b.faelligAm || '')) warn('Kein Zahlungsziel hinterlegt.');
    if (leer(betrieb.iban)) warn('Keine Bankverbindung in den Firmendaten.');
  }

  const nF = punkte.filter((x) => x.stufe === 'fehler').length;
  const nW = punkte.filter((x) => x.stufe === 'warn').length;
  return { ampel: nF ? 'rot' : nW ? 'gelb' : 'gruen', punkte, fehler: nF, warnungen: nW, kleinbetrag: klein };
}

export const CHECK_TEXT = { gruen: 'Kann raus', gelb: 'Bitte prüfen', rot: 'Pflichtangaben fehlen' };
