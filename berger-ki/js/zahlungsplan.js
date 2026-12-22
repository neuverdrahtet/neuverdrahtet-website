// Zahlungsplan im Angebot: Raten in Prozent der Auftragssumme (z. B. 30 %
// bei Auftrag, 60 % nach Rohinstallation, 10 % mit der Schlussrechnung).
// Jede Rate außer der letzten wird als Abschlagsrechnung gestellt, die
// letzte ist der Rest mit der Schlussrechnung. Reine Logik, in Node testbar.
import { summen, steuerFuer, auftragsPositionen, aktiveAbschlaege, belegBetraege, rundeCent, formatEuro, formatMenge, variantenPositionen } from './logik.js';

export const ZAHLUNGSPLAN_VORLAGEN = [
  { name: '30 / 60 / 10', raten: [[30, 'bei Auftragserteilung'], [60, 'nach Fertigstellung der Rohinstallation'], [10, 'nach Abnahme (Schlussrechnung)']] },
  { name: '50 / 50', raten: [[50, 'bei Auftragserteilung'], [50, 'nach Abnahme (Schlussrechnung)']] },
  { name: '40 / 40 / 20', raten: [[40, 'bei Auftragserteilung'], [40, 'nach Materiallieferung'], [20, 'nach Abnahme (Schlussrechnung)']] },
  { name: '30 / 30 / 30 / 10', raten: [[30, 'bei Auftragserteilung'], [30, 'nach Rohinstallation'], [30, 'nach Fertiginstallation'], [10, 'nach Abnahme (Schlussrechnung)']] },
];

const MAX_RATEN = 8;

/**
 * Prüft und vereinheitlicht einen Zahlungsplan. raten: [{ id?, text, prozent }].
 * Wirft eine verständliche Fehlermeldung, wenn etwas nicht passt.
 */
export function zahlungsplan(raten, { neueId = () => Math.random().toString(36).slice(2, 10) } = {}) {
  const liste = (raten || []).filter((r) => r && (String(r.text || '').trim() || String(r.prozent ?? '').trim()));
  if (liste.length < 2) throw new Error('Ein Zahlungsplan braucht mindestens zwei Raten.');
  if (liste.length > MAX_RATEN) throw new Error(`Höchstens ${MAX_RATEN} Raten.`);
  const plan = liste.map((r) => {
    const text = String(r.text || '').trim().slice(0, 120);
    const prozent = Math.round(Number(String(r.prozent ?? '').replace(',', '.')) * 100) / 100;
    if (!text) throw new Error('Bitte bei jeder Rate angeben, wann sie fällig ist.');
    if (!(prozent > 0) || prozent > 100) throw new Error('Jede Rate braucht einen Prozentsatz zwischen 0 und 100.');
    return { id: String(r.id || '') || neueId(), text, prozent };
  });
  const summe = Math.round(plan.reduce((n, r) => n + r.prozent, 0) * 100) / 100;
  if (Math.abs(summe - 100) > 0.001) throw new Error(`Die Raten ergeben ${formatMenge(summe)} % – zusammen müssen es 100 % sein.`);
  return plan;
}

/** Plan aus einer Vorlage. */
export function planAusVorlage(vorlage, { neueId } = {}) {
  return zahlungsplan(vorlage.raten.map(([prozent, text]) => ({ prozent, text })), { neueId });
}

/** Beträge je Rate (netto/brutto) aus einer Auftragssumme; die letzte Rate nimmt den Rundungsrest. */
export function ratenBetraege(plan, { netto, steuer, steuersatz, kleinunternehmer = false }) {
  // Ohne Steuersatz aus netto/steuer ableiten, damit die Raten zu den Summen passen
  const satz = steuersatz != null ? Number(steuersatz) || 0 : (netto > 0 && steuer > 0 ? steuer / netto * 100 : 0);
  let restNetto = rundeCent(netto);
  return (plan || []).map((r, i, alle) => {
    const n = i === alle.length - 1 ? restNetto : rundeCent(netto * r.prozent / 100);
    restNetto = rundeCent(restNetto - n);
    const steuer = kleinunternehmer ? 0 : rundeCent(n * satz / 100);
    return { ...r, netto: n, brutto: rundeCent(n + steuer), schluss: i === alle.length - 1 };
  });
}

/** Auftragssumme des Projekts (mit Nachträgen) für den Plan. */
export function planSumme(projekt, betrieb) {
  const st = steuerFuer(betrieb, projekt);
  return { ...summen(auftragsPositionen(projekt), st), steuersatz: st.steuersatz, kleinunternehmer: st.kleinunternehmer };
}

/**
 * Stand je Rate: offen, abgerechnet (mit Abschlag), bezahlt oder – für die
 * letzte Rate – Schlussrechnung.
 */
export function ratenStand(projekt, betrieb) {
  const plan = projekt.zahlungsplan || [];
  const s = planSumme(projekt, betrieb);
  const abschlaege = aktiveAbschlaege(projekt);
  return ratenBetraege(plan, s).map((r) => {
    const a = abschlaege.find((x) => x.rateId === r.id) || null;
    let status = 'offen';
    if (r.schluss) status = projekt.rechnung ? (projekt.status === 'bezahlt' ? 'bezahlt' : 'schluss') : 'offen';
    else if (a) status = a.bezahlt ? 'bezahlt' : 'abgerechnet';
    return { ...r, abschlag: a, status, betrag: a ? belegBetraege(a).zahlbetrag : (s.kleinunternehmer ? r.netto : r.brutto) };
  });
}

/** Nächste Rate, die als Abschlag gestellt werden kann (nicht die letzte). */
export function naechsteRate(projekt, betrieb) {
  if (projekt.rechnung) return null;
  return ratenStand(projekt, betrieb).find((r) => !r.schluss && r.status === 'offen') || null;
}

/** Ob der Plan noch geändert werden darf (keine Rate abgerechnet, keine Schlussrechnung). */
export function planAenderbar(projekt) {
  if (projekt.rechnung) return false;
  const ids = new Set((projekt.zahlungsplan || []).map((r) => r.id));
  return !aktiveAbschlaege(projekt).some((a) => ids.has(a.rateId));
}

/** Zeilen für Angebot/PDF/Link: „30 % bei Auftragserteilung – 1.190,00 €“. */
export function planZeilen(plan, summe) {
  return ratenBetraege(plan, summe).map((r, i) => ({
    nr: i + 1, prozent: r.prozent, text: r.text, betrag: summe.kleinunternehmer ? r.netto : r.brutto,
    zeile: `${i + 1}. ${formatMenge(r.prozent)} % ${r.text}`,
  }));
}

/** Zahlungsplan als kurzer Text (z. B. für die Bemerkung in Lexware). */
export function planText(plan, summe) {
  if (!(plan || []).length) return '';
  return `Zahlungsplan:\n${planZeilen(plan, summe).map((z) => `${z.zeile}: ${formatEuro(z.betrag)}`).join('\n')}`;
}

/**
 * Anzahlung für den Angebotslink: die erste Rate des Zahlungsplans, die der
 * Kunde nach der Online-Annahme gleich bezahlen kann. null, wenn nicht
 * möglich (abgeschaltet, kein Stripe, kein Plan mit mind. 2 Raten, Bedarfs-/
 * Alternativpositionen - dann steht die Summe erst mit der Wahl fest).
 */
export function anzahlungFuerLink(projekt, betrieb, { stripeAktiv = false, seite = '' } = {}) {
  if (!stripeAktiv || betrieb?.anzahlungOnline === false || projekt.rechnung) return null;
  if (variantenPositionen(projekt.ergebnis?.positionen || []).length) return null;
  const erste = ratenStand(projekt, betrieb)[0];
  if (!erste || erste.schluss || erste.status !== 'offen' || !(erste.betrag >= 0.5)) return null;
  return { status: 'offen', rateId: erste.id, text: String(erste.text || '').slice(0, 200), prozent: erste.prozent, betrag: rundeCent(erste.betrag), seite };
}

/**
 * Online bezahlte Anzahlung ins Projekt übernehmen: Was ist zu tun?
 * { art: 'neu', rate } Abschlag für die Rate erstellen und als bezahlt buchen
 * { art: 'vorhanden', abschlag } schon gestellten Abschlag als bezahlt buchen
 * { art: 'pruefen', grund } nicht automatisch (Betrag passt nicht, schon bezahlt …)
 */
export function anzahlungUebernehmen(projekt, betrieb, { rateId, betrag }) {
  if (projekt.rechnung) return { art: 'pruefen', grund: 'Es gibt schon eine Schlussrechnung.' };
  const r = ratenStand(projekt, betrieb).find((x) => x.id === rateId);
  if (!r) return { art: 'pruefen', grund: 'Die Rate steht nicht mehr im Zahlungsplan.' };
  const gleich = (x) => Math.abs(rundeCent(x) - rundeCent(betrag)) < 0.005;
  if (r.status === 'offen') return gleich(r.betrag) ? { art: 'neu', rate: r } : { art: 'pruefen', grund: `Die Rate beträgt inzwischen ${formatEuro(r.betrag)}.` };
  if (r.status === 'abgerechnet' && r.abschlag && gleich(r.betrag)) return { art: 'vorhanden', abschlag: r.abschlag };
  return { art: 'pruefen', grund: r.status === 'bezahlt' ? 'Die Rate war schon als bezahlt gebucht – bitte prüfen, ob doppelt gezahlt wurde.' : 'Die Abschlagsrechnung zur Rate hat einen anderen Betrag.' };
}
