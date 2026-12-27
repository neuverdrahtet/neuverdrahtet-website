// Kleinmaterial-Check: kalkuliertes Kleinmaterial (Positionen „Kleinmaterial,
// Befestigung …“) gegen den tatsächlichen Verbrauch (Einkäufe, Lager-Entnahmen,
// Positionen in Eingangsrechnungen – am Auftrag und betriebsweit ohne Auftrag)
// je Arbeitsstunde. Vorschlag für den richtigen Satz.
// Reine Logik (tests/runde21.test.mjs).
import { artVon, auftragsPositionen, positionsEk } from './logik.js';

export const KLEIN_MUSTER = /kleinmaterial|kleinteil|befestigung|montagematerial|verbrauchsmaterial|d[üu]bel|schraube|klemme|wago|verbindungsklemme|kabelbinder|isolierband|nagelschelle|schelle|gips|spachtel|schrumpfschlauch|aderendh[üu]lse|l[üu]sterklemme/i;
export const KLEIN_HINWEIS = 'Ist-Werte nur aus Einkäufen, Lager-Entnahmen und erkannten Rechnungspositionen. Kleinmaterial ohne Auftrag zählt betriebsweit je Arbeitsstunde.';

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const imZeitraum = (d, von, bis) => !!d && String(d).slice(0, 10) >= von && String(d).slice(0, 10) <= bis;

/** Kalkuliertes Kleinmaterial (EK) und Stunden eines Auftrags. */
export function kleinSoll(projekt, betrieb = {}) {
  let ek = 0; let stunden = 0; let materialEk = 0;
  for (const p of auftragsPositionen(projekt)) {
    const art = artVon(p);
    if (art === 'arbeit') { stunden += Number(p.menge) || 0; continue; }
    if (art !== 'material' || p.variante || p.ohneGb) continue;
    const e = positionsEk(p, betrieb).ek * (Number(p.menge) || 0);
    materialEk += e;
    if (KLEIN_MUSTER.test(`${p.bezeichnung || ''} ${p.beschreibung || ''}`)) ek += e;
  }
  return { ek: cent(ek), stunden: Math.round(stunden * 10) / 10, materialEk: cent(materialEk) };
}

/** Tatsächliches Kleinmaterial am Auftrag (EK netto). */
export function kleinIst(projekt, belege = []) {
  let ek = 0; const quellen = [];
  for (const e of projekt.einkaeufe || []) {
    if (e.art !== 'material' || !KLEIN_MUSTER.test(`${e.text || ''} ${e.bezeichnung || ''}`)) continue;
    ek += Number(e.betrag) || 0; quellen.push({ text: e.text || e.bezeichnung || 'Einkauf', betrag: cent(e.betrag), datum: e.datum || '' });
  }
  for (const b of belege) {
    if (b._geloescht || b.projektId !== projekt.id) continue;
    for (const p of b.positionen || []) {
      if (!KLEIN_MUSTER.test(p.bezeichnung || '')) continue;
      ek += Number(p.betrag) || 0; quellen.push({ text: `${b.lieferant || 'Rechnung'}: ${p.bezeichnung}`, betrag: cent(p.betrag), datum: b.datum || '' });
    }
  }
  return { ek: cent(ek), quellen };
}

/** Kleinmaterial ohne Auftrag (Belege, Kasse, Auslagen) im Zeitraum. */
export function kleinBetrieb({ belege = [], kasse = [], auslagen = [], von, bis }) {
  let ek = 0; const quellen = [];
  for (const b of belege) {
    if (b._geloescht || b.projektId || !imZeitraum(b.datum, von, bis)) continue;
    const pos = (b.positionen || []).filter((p) => KLEIN_MUSTER.test(p.bezeichnung || ''));
    if (pos.length) for (const p of pos) { ek += Number(p.betrag) || 0; quellen.push({ text: `${b.lieferant || 'Rechnung'}: ${p.bezeichnung}`, betrag: cent(p.betrag), datum: b.datum }); }
    else if (KLEIN_MUSTER.test(`${b.kommission || ''} ${b.notiz || ''}`)) { ek += Number(b.netto) || 0; quellen.push({ text: b.lieferant || 'Rechnung', betrag: cent(b.netto), datum: b.datum }); }
  }
  for (const k of kasse) {
    if (k._geloescht || k.projektId || k.stornoVon || k.art !== 'ausgabe' || !imZeitraum(k.datum, von, bis) || !KLEIN_MUSTER.test(k.text || '')) continue;
    const netto = (Number(k.betrag) || 0) / (1 + (Number(k.steuersatz ?? 19) || 0) / 100);
    ek += netto; quellen.push({ text: `Kasse: ${k.text}`, betrag: cent(netto), datum: k.datum });
  }
  for (const a of auslagen) {
    if (a.art !== 'material' || a.status === 'abgelehnt' || !imZeitraum(a.datum, von, bis)) continue;
    const netto = (Number(a.betrag) || 0) / (1 + (Number(a.steuersatz ?? 19) || 0) / 100);
    ek += netto; quellen.push({ text: `Auslage: ${a.text || 'Kleinmaterial'}`, betrag: cent(netto), datum: a.datum });
  }
  return { ek: cent(ek), quellen };
}

/**
 * Auswertung über abgerechnete Aufträge im Zeitraum (Rechnungsdatum).
 * zeiten: Zeiterfassung (dauerMinuten, projektId, datum) für die Ist-Stunden.
 */
export function kleinmaterialCheck({ projekte = [], belege = [], kasse = [], auslagen = [], zeiten = [], betrieb = {}, von, bis }) {
  const zeilen = [];
  const minutenJe = new Map();
  let minutenGesamt = 0;
  for (const z of zeiten) {
    if (z._geloescht || !z.projektId || !imZeitraum(z.datum, von, bis)) continue;
    const m = Number(z.dauerMinuten) || 0;
    minutenJe.set(z.projektId, (minutenJe.get(z.projektId) || 0) + m);
    minutenGesamt += m;
  }
  for (const p of projekte) {
    if (p._geloescht || !p.rechnung || !imZeitraum(p.rechnung.datum, von, bis)) continue;
    const soll = kleinSoll(p, betrieb);
    const ist = kleinIst(p, belege);
    const stundenIst = Math.round((minutenJe.get(p.id) || 0) / 6) / 10;
    zeilen.push({ p, soll, ist, stundenIst, differenz: cent(ist.ek - soll.ek) });
  }
  const s = (f) => cent(zeilen.reduce((n, z) => n + f(z), 0));
  const soll = { ek: s((z) => z.soll.ek), stunden: Math.round(zeilen.reduce((n, z) => n + z.soll.stunden, 0) * 10) / 10 };
  soll.jeStunde = soll.stunden ? cent(soll.ek / soll.stunden) : null;
  const betriebsweit = kleinBetrieb({ belege, kasse, auslagen, von, bis });
  const istProjekte = s((z) => z.ist.ek);
  const stundenIst = Math.round(minutenGesamt / 6) / 10;
  const ist = { projekte: istProjekte, betrieb: betriebsweit.ek, gesamt: cent(istProjekte + betriebsweit.ek), stunden: stundenIst };
  ist.jeStunde = stundenIst ? cent(ist.gesamt / stundenIst) : null;
  const hinweise = [];
  if (!zeilen.length) hinweise.push('Im Zeitraum keine abgerechneten Aufträge.');
  if (!ist.gesamt) hinweise.push('Kein Kleinmaterial gefunden: Belege dem Auftrag zuordnen, Lager-Entnahmen buchen oder Positionen eindeutig benennen (z. B. „Dübel“, „Wago“).');
  if (!stundenIst) hinweise.push('Keine Stunden in der Zeiterfassung – Ist je Stunde nicht berechenbar.');
  let vorschlag = null;
  if (ist.jeStunde !== null && ist.gesamt > 0) {
    const abw = soll.jeStunde ? Math.round((ist.jeStunde / soll.jeStunde - 1) * 1000) / 10 : null;
    vorschlag = { jeStunde: cent(Math.ceil(ist.jeStunde * 1.1 * 20) / 20), abweichungProzent: abw, text: soll.jeStunde === null || soll.jeStunde === 0 ? 'Kleinmaterial wird bisher nicht kalkuliert – je Arbeitsstunde einplanen.' : abw > 15 ? 'Ihr verbraucht mehr Kleinmaterial als kalkuliert – Satz erhöhen.' : abw < -25 ? 'Ihr kalkuliert deutlich mehr Kleinmaterial als verbraucht – Satz senken oder als Puffer bewusst behalten.' : 'Kalkulation passt ungefähr.' };
  }
  return { zeilen: zeilen.sort((a, b) => b.differenz - a.differenz), soll, ist, quellenBetrieb: betriebsweit.quellen, vorschlag, hinweise };
}
