// Angebots-Check vor dem Versand: Ampel mit Hinweisen zu Marge, Einkaufspreisen,
// Stundensatz, Anfahrt, Gültigkeit, Zahlungsplan/Anzahlung und Kabelmengen
// gegen den Leitungsbedarf nach Aufmaß. Reine Logik (tests/runde18.test.mjs).
import { artVon, positionsBetrag, summen, nachkalkulation, steuerFuer } from './logik.js';
import { leitungsbedarf } from './leitungsbedarf.js';
import { herkunftUebersicht } from './kiassistent.js';

export const ANGEBOT_STANDARD = { zielMarge: 25, mindestMarge: 10, anzahlungAb: 5000 };
export const ANGEBOT_CHECK_TEXT = { rot: 'Bitte vor dem Versand prüfen', gelb: 'Hinweise vor dem Versand', gruen: 'Angebot sieht vollständig aus' };

const zahl = (v) => Number(String(v ?? '').replace(',', '.'));
const fmt = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const euro = (n) => `${(Math.round(n * 100) / 100).toFixed(2).replace('.', ',')} €`;
const schluessel = (s) => String(s || '').toLowerCase().replace(/\s+/g, '').replace(/,/g, '.').replace(/×|\*/g, 'x');

/** Einstellungen des Betriebs (betrieb.angebotsCheck) mit Standardwerten. */
export function angebotsCheckEinstellungen(betrieb = {}) {
  const e = betrieb.angebotsCheck || {};
  const n = (k) => (Number.isFinite(zahl(e[k])) && e[k] !== '' && e[k] != null ? zahl(e[k]) : ANGEBOT_STANDARD[k]);
  return { zielMarge: n('zielMarge'), mindestMarge: n('mindestMarge'), anzahlungAb: n('anzahlungAb') };
}

/**
 * Kabelmengen im Angebot gegen den gespeicherten Leitungsbedarf des Projekts.
 * → [{ key, aufmass, angebot }] für Leitungen mit spürbarer Abweichung (unter 90 % oder über 140 %).
 */
export function kabelAbgleich(projekt) {
  const ein = projekt?.leitungsbedarf?.eingabe;
  if (!ein) return [];
  let r;
  try { r = leitungsbedarf(ein); } catch { return []; }
  const pos = (projekt.ergebnis?.positionen || []).filter((p) => artVon(p) === 'material' && /^m$|meter/i.test(String(p.einheit || '').trim()));
  const liste = [];
  for (const s of r.summen || []) {
    const k = schluessel(s.key);
    const angebot = pos.filter((p) => schluessel(p.bezeichnung).includes(k)).reduce((n, p) => n + (zahl(p.menge) || 0), 0);
    if (angebot < s.mitVerschnitt * 0.9 || angebot > s.mitVerschnitt * 1.4) liste.push({ key: s.key, aufmass: s.mitVerschnitt, angebot: Math.round(angebot * 10) / 10 });
  }
  return liste;
}

/**
 * Prüft ein Angebot (Projekt mit ergebnis.positionen und angebot).
 * → { ampel, punkte: [{ stufe: 'fehler'|'warn'|'ok', text }], fehler, warnungen, marge, netto, brutto }
 */
export function angebotsCheck(projekt = {}, { betrieb = {}, kunde = null, heute = new Date().toISOString().slice(0, 10) } = {}) {
  const e = angebotsCheckEinstellungen(betrieb);
  const punkte = [];
  const add = (stufe, text) => punkte.push({ stufe, text });
  const positionen = projekt.ergebnis?.positionen || [];
  const aktiv = positionen.filter((p) => positionsBetrag(p) > 0 || (!p.variante && !p.ohneGb && artVon(p) !== 'nachlass'));
  const st = steuerFuer(betrieb, projekt);
  const s = summen(positionen, st);

  if (!positionen.length) add('fehler', 'Das Angebot hat noch keine Positionen.');
  // Positionen ohne Text, Menge oder Preis
  const ohneText = aktiv.filter((p) => !String(p.bezeichnung || '').trim());
  if (ohneText.length) add('fehler', `${ohneText.length} Position${ohneText.length === 1 ? '' : 'en'} ohne Bezeichnung.`);
  const ohnePreis = aktiv.filter((p) => artVon(p) !== 'nachlass' && !(zahl(p.einzelpreis) > 0) && !p.variante);
  if (ohnePreis.length) add('warn', `${ohnePreis.length} Position${ohnePreis.length === 1 ? '' : 'en'} ohne Preis: ${ohnePreis.slice(0, 3).map((p) => `„${String(p.bezeichnung || '').slice(0, 40)}“`).join(', ')}.`);
  const ohneMenge = aktiv.filter((p) => artVon(p) !== 'nachlass' && !(zahl(p.menge) > 0));
  if (ohneMenge.length) add('warn', `${ohneMenge.length} Position${ohneMenge.length === 1 ? '' : 'en'} ohne Menge.`);

  // Kunde
  if (!kunde) add('fehler', 'Kein Kunde zugeordnet.');
  else if (!kunde.strasse || !kunde.ort) add('warn', 'Die Anschrift des Kunden ist unvollständig.');

  // Arbeit und Stundensatz
  const arbeit = aktiv.filter((p) => artVon(p) === 'arbeit');
  const kosten = Number(betrieb.stundenKosten) || 0;
  const satz = Number(betrieb.stundensatz) || 0;
  if (!arbeit.length && aktiv.some((p) => artVon(p) === 'material')) add('warn', 'Keine Arbeitszeit kalkuliert – nur Material im Angebot.');
  const unterKosten = kosten > 0 ? arbeit.filter((p) => zahl(p.einzelpreis) > 0 && zahl(p.einzelpreis) * (1 - (zahl(p.rabatt) || 0) / 100) < kosten) : [];
  if (unterKosten.length) add('fehler', `${unterKosten.length} Arbeitsposition${unterKosten.length === 1 ? '' : 'en'} unter deinen internen Kosten je Stunde (${euro(kosten)}).`);
  const unterSatz = satz > 0 ? arbeit.filter((p) => !unterKosten.includes(p) && zahl(p.einzelpreis) > 0 && zahl(p.einzelpreis) < satz * 0.9) : [];
  if (unterSatz.length) add('warn', `${unterSatz.length} Arbeitsposition${unterSatz.length === 1 ? '' : 'en'} mehr als 10 % unter deinem Stundensatz (${euro(satz)}).`);

  // Preisherkunft (Runde 32): ungeprüfte KI-Schätzungen vor dem Versand prüfen
  const herkunft = herkunftUebersicht(positionen);
  if (herkunft.schaetzungen.length) add('warn', `${herkunft.schaetzungen.length} Preis${herkunft.schaetzungen.length === 1 ? ' ist eine' : 'e sind'} KI-Schätzung${herkunft.schaetzungen.length === 1 ? '' : 'en'} (${euro(herkunft.schaetzSumme)} netto) – bitte prüfen oder durch Preise aus Preisliste/Großhandel ersetzen.`);

  // Einkaufspreise
  const material = aktiv.filter((p) => artVon(p) === 'material' && zahl(p.einzelpreis) > 0);
  const ohneEk = material.filter((p) => !(zahl(p.ek) > 0));
  if (ohneEk.length) {
    add('warn', `${ohneEk.length} von ${material.length} Materialposition${material.length === 1 ? '' : 'en'} ohne Einkaufspreis${Number(betrieb.materialaufschlag) > 0 ? ' – die Marge rechnet mit deinem Materialaufschlag zurück' : ' – die Marge ist dafür nicht prüfbar'}.`);
  }
  const unterEk = material.filter((p) => zahl(p.ek) > 0 && zahl(p.einzelpreis) * (1 - (zahl(p.rabatt) || 0) / 100) < zahl(p.ek));
  if (unterEk.length) add('fehler', `${unterEk.length} Materialposition${unterEk.length === 1 ? '' : 'en'} unter Einkaufspreis: ${unterEk.slice(0, 3).map((p) => `„${String(p.bezeichnung || '').slice(0, 40)}“`).join(', ')}.`);

  // Marge
  let marge = null;
  if (kosten > 0 && positionen.length) {
    const nk = nachkalkulation(projekt, betrieb);
    marge = nk.soll.marge;
    if (marge !== null) {
      if (marge < e.mindestMarge) add('fehler', `Marge nur ${fmt(marge)} % (Ergebnis ${euro(nk.soll.ergebnis)}) – unter deiner Mindestmarge von ${fmt(e.mindestMarge)} %.`);
      else if (marge < e.zielMarge) add('warn', `Marge ${fmt(marge)} % – unter deinem Ziel von ${fmt(e.zielMarge)} %.`);
      else add('ok', `Marge ${fmt(marge)} % (Ergebnis ${euro(nk.soll.ergebnis)}).`);
    }
  } else if (positionen.length) add('warn', 'Ohne „Interne Kosten je Arbeitsstunde“ (Firmendaten) lässt sich die Marge nicht prüfen.');

  // Anfahrt
  const hatAnfahrt = positionen.some((p) => p.kdZusatz === 'anfahrt' || /anfahrt|fahrtkosten|fahrt-?pauschale|kilometer/i.test(String(p.bezeichnung || '')));
  if (!hatAnfahrt && positionen.length) add('warn', 'Keine Anfahrt im Angebot.');
  else if (hatAnfahrt) add('ok', 'Anfahrt ist enthalten.');

  // Gültigkeit
  const a = projekt.angebot || {};
  if (!a.gueltigBis) add('warn', 'Kein „Gültig bis“-Datum.');
  else if (a.gueltigBis < heute) add('fehler', `Das Angebot ist seit ${a.gueltigBis.split('-').reverse().join('.')} nicht mehr gültig – Datum neu setzen.`);
  else add('ok', `Gültig bis ${a.gueltigBis.split('-').reverse().join('.')}.`);

  // Großes Angebot ohne Zahlungsplan/Anzahlung
  if (s.brutto >= e.anzahlungAb && !(projekt.zahlungsplan || []).length) {
    add('warn', `Angebotssumme ${euro(s.brutto)} brutto ohne Zahlungsplan oder Anzahlung – ab ${euro(e.anzahlungAb)} empfohlen.`);
  } else if ((projekt.zahlungsplan || []).length) add('ok', 'Zahlungsplan ist hinterlegt.');

  // Kabel gegen Aufmaß
  for (const k of kabelAbgleich(projekt)) {
    add('warn', k.angebot < k.aufmass
      ? `${k.key}: ${fmt(k.angebot)} m im Angebot, laut Leitungsbedarf ${fmt(k.aufmass)} m.`
      : `${k.key}: ${fmt(k.angebot)} m im Angebot – deutlich mehr als laut Leitungsbedarf (${fmt(k.aufmass)} m).`);
  }

  const fehler = punkte.filter((p) => p.stufe === 'fehler').length;
  const warnungen = punkte.filter((p) => p.stufe === 'warn').length;
  return { ampel: fehler ? 'rot' : warnungen ? 'gelb' : 'gruen', punkte, fehler, warnungen, marge, netto: s.netto, brutto: s.brutto };
}
