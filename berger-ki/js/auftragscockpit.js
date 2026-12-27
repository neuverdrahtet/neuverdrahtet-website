// Auftrags-Cockpit: Soll/Ist während der Ausführung mit Hochrechnung aufs
// Ergebnis bei Fertigstellung. Soll aus Auftrag + beauftragten Nachträgen,
// Ist aus Zeiten (Projekt + Zeiterfassung), Einkäufen, zugeordneten
// Eingangsrechnungen und noch nicht berechneten Bestellungen.
// Reine Logik (tests/runde18.test.mjs).
import { artVon, auftragsPositionen, summen, positionsEk } from './logik.js';
import { istMinuten } from './budget.js';
import { belegeAlsEinkaeufe } from './eingang.js';
import { leistungsstand } from './leistungsstand.js';
import { AMPEL } from './deckungsbeitrag.js';
import { kapazitaetWochen, auftragsBestand } from './kapazitaet.js';
import { kalenderwoche } from './team.js';
import { mietSumme } from './mietgeraete.js';

const werktageZwischen = (von, bis) => {
  let n = 0;
  for (let t = Date.parse(`${von}T12:00:00Z`); t <= Date.parse(`${bis}T12:00:00Z`); t += 864e5) { const d = new Date(t).getUTCDay(); if (d > 0 && d < 6) n++; }
  return n;
};
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const quote = (x, erloes) => (erloes > 0 ? Math.round((x / erloes) * 1000) / 10 : null);

/** Fortschritt in % aus Leistungsstand, sonst letzter Fortschrittsmeldung, sonst null. */
export function fortschrittVon(projekt, betrieb = {}) {
  if (projekt.leistungsstand?.stand && Object.keys(projekt.leistungsstand.stand).length) {
    const ls = leistungsstand(projekt, betrieb);
    if (ls.prozent > 0) return { prozent: ls.prozent, quelle: 'Leistungsstand', abschlag: ls.abschlag };
  }
  const f = (projekt.fortschritte || []).slice().sort((a, b) => String(a.am || '').localeCompare(String(b.am || ''))).pop();
  if (f && Number(f.prozent) > 0) return { prozent: Number(f.prozent), quelle: 'Meldung von der Baustelle', abschlag: 0 };
  return null;
}

/** Bestellwert offener Bestellungen des Projekts, für die noch keine geprüfte Eingangsrechnung vorliegt. */
export function bestellObligo(projektId, bestellungen = [], belege = []) {
  const verrechnet = new Set(belege.filter((b) => !b._geloescht && b.pruefung?.bestellungId).map((b) => b.pruefung.bestellungId));
  return cent(bestellungen
    .filter((b) => !b._geloescht && !b.retoure && b.projektId === projektId && ['bestellt', 'teil', 'geliefert'].includes(b.status) && !verrechnet.has(b.id))
    .reduce((s, b) => s + (b.positionen || []).reduce((n, p) => n + (Number(p.menge) || 0) * (Number(p.ek) || 0), 0), 0));
}

/**
 * Cockpit eines Auftrags.
 * → { soll, ist, prognose, fortschritt, stundenProzent, ampel, hinweise[] }
 */
export function auftragsCockpit(projekt, { betrieb = {}, zeiten = [], belege = [], bestellungen = [], jetzt = new Date() } = {}) {
  const kostenStunde = Number(betrieb.stundenKosten) || 0;
  const pos = auftragsPositionen(projekt);
  let materialSoll = 0;
  let fremdSoll = 0;
  let stundenSoll = 0;
  for (const p of pos) {
    const art = artVon(p);
    if (art === 'arbeit') { stundenSoll += Number(p.menge) || 0; continue; }
    if (art === 'nachlass' || p.variante || p.ohneGb) continue;
    const { ek } = positionsEk(p, betrieb);
    if (art === 'material') materialSoll += ek * (Number(p.menge) || 0); else fremdSoll += ek * (Number(p.menge) || 0);
  }
  const erloes = summen(pos).netto;
  const soll = { erloes, stunden: cent(stundenSoll), lohn: cent(stundenSoll * kostenStunde), material: cent(materialSoll), fremd: cent(fremdSoll) };
  soll.kosten = cent(soll.lohn + soll.material + soll.fremd);
  soll.ergebnis = cent(erloes - soll.kosten);
  soll.marge = quote(soll.ergebnis, erloes);

  const einkaeufe = [...(projekt.einkaeufe || []), ...belegeAlsEinkaeufe(belege, projekt.id)];
  const summe = (...arten) => cent(einkaeufe.filter((e) => arten.includes(e.art)).reduce((n, e) => n + (Number(e.betrag) || 0), 0));
  const obligo = bestellObligo(projekt.id, bestellungen, belege);
  const stundenIst = cent(istMinuten(projekt, zeiten, jetzt) / 60);
  // Mietgeräte vom Verleih: Kosten bis heute als Fremdkosten, bis Mietende in der Prognose
  const miete = mietSumme(projekt, new Date(jetzt).toISOString().slice(0, 10));
  const ist = { stunden: stundenIst, lohn: cent(stundenIst * kostenStunde), material: cent(summe('material') + obligo), fremd: cent(summe('fremd', 'sonstiges') + miete.ist), obligo, miete: miete.ist };
  ist.kosten = cent(ist.lohn + ist.material + ist.fremd);

  const fortschritt = fortschrittVon(projekt, betrieb);
  const f = fortschritt && fortschritt.prozent >= 10 ? Math.min(100, fortschritt.prozent) / 100 : null;
  // Lohn: hochgerechnet aus Fortschritt, sonst mindestens Soll; Material/Fremd: mindestens Soll (meist vorab gekauft)
  const lohnP = f ? cent(ist.lohn / f) : Math.max(ist.lohn, soll.lohn);
  const stundenP = f ? cent(ist.stunden / f) : Math.max(ist.stunden, soll.stunden);
  const prognose = { stunden: stundenP, lohn: lohnP, material: Math.max(ist.material, soll.material), fremd: Math.max(cent(ist.fremd - miete.ist + miete.gesamt), soll.fremd), erloes };
  prognose.kosten = cent(prognose.lohn + prognose.material + prognose.fremd);
  prognose.ergebnis = cent(erloes - prognose.kosten);
  prognose.marge = quote(prognose.ergebnis, erloes);
  prognose.abweichung = cent(prognose.ergebnis - soll.ergebnis);

  const stundenProzent = soll.stunden > 0 ? Math.round((ist.stunden / soll.stunden) * 100) : null;
  const hinweise = [];
  if (!kostenStunde) hinweise.push('„Interne Kosten je Arbeitsstunde“ fehlt in den Firmendaten – Lohnkosten sind nicht eingerechnet.');
  if (fortschritt && stundenProzent !== null && stundenProzent > fortschritt.prozent + 15) hinweise.push(`${stundenProzent} % der Stunden verbraucht bei ${Math.round(fortschritt.prozent)} % Fortschritt.`);
  else if (!fortschritt && stundenProzent !== null && stundenProzent >= 80) hinweise.push(`${stundenProzent} % der kalkulierten Stunden verbraucht – Fortschritt eintragen, um hochzurechnen.`);
  if (soll.material > 0 && ist.material > soll.material * 1.1) hinweise.push(`Material ${Math.round((ist.material / soll.material - 1) * 100)} % über Kalkulation.`);
  if (soll.fremd > 0 && ist.fremd > soll.fremd * 1.1) hinweise.push(`Fremdleistung ${Math.round((ist.fremd / soll.fremd - 1) * 100)} % über Kalkulation.`);
  if (fortschritt?.abschlag > 100) hinweise.push(`Laut Leistungsstand ist ein Abschlag von ${fortschritt.abschlag.toFixed(2).replace('.', ',')} € netto möglich.`);

  const m = prognose.marge;
  const ampel = m === null ? '' : m < AMPEL.rot || prognose.ergebnis < 0 ? 'rot' : m < AMPEL.gelb || prognose.abweichung < -Math.abs(soll.ergebnis) * 0.2 ? 'gelb' : 'gruen';
  return { soll, ist, prognose, fortschritt, stundenProzent, ampel, hinweise };
}

/** Alle laufenden Aufträge (angenommen, ohne Schlussrechnung) mit Cockpit, kritischste zuerst. */
export function cockpitUebersicht(projekte = [], opts = {}) {
  const rang = { rot: 0, gelb: 1, gruen: 2, '': 3 };
  return projekte
    .filter((p) => p && !p._geloescht && !p.archiviert && p.status === 'angenommen' && !p.rechnung && auftragsPositionen(p).length)
    .map((p) => ({ projekt: p, ...auftragsCockpit(p, opts) }))
    .sort((a, b) => rang[a.ampel] - rang[b.ampel] || a.prognose.abweichung - b.prognose.abweichung);
}

/**
 * Frühester Start eines neuen Auftrags mit `stunden` Arbeitsstunden: erst wird
 * der Auftragsbestand (beauftragt, noch nicht gearbeitet oder eingeplant) auf
 * die freie Kapazität verteilt, danach der neue Auftrag.
 * → { start: { von, kw, jahr } | null, ende: {...} | null, bestand, text }
 */
export function fruehesterStart({ stunden = 0, mitarbeiter = [], eintraege = [], projekte = [], teamZeiten = [], heute, land = 'NW', wochen = 26, vorlaufTage = 0, ohneProjektId = '' } = {}) {
  const wochenListe = kapazitaetWochen({ mitarbeiter, eintraege, start: heute, wochen, land });
  const bestand = auftragsBestand({ projekte: projekte.filter((p) => p.id !== ohneProjektId), teamZeiten, eintraege, heute, stundenProTag: 8, land }).offen;
  let rest = bestand;
  let start = null;
  let ende = null;
  let neu = Math.max(0, Number(stunden) || 0);
  const ab = vorlaufTage > 0 ? new Date(Date.parse(`${heute}T12:00:00Z`) + vorlaufTage * 864e5).toISOString().slice(0, 10) : heute;
  for (const w of wochenListe) {
    let frei = w.bis < ab ? 0 : w.summe.stunden.frei;
    // angebrochene Woche: nur die verbleibenden Werktage zählen
    if (frei > 0 && w.von < ab) frei *= werktageZwischen(ab, w.bis) / Math.max(1, werktageZwischen(w.von, w.bis));
    if (frei <= 0) continue;
    if (rest > 0) {
      const nimm = Math.min(rest, frei);
      rest -= nimm;
      frei -= nimm;
      if (frei <= 0.5) continue;
    }
    if (!start) start = { von: w.von < ab ? ab : w.von, ...kalenderwoche(w.von) };
    neu -= frei;
    if (neu <= 0) { ende = { bis: w.bis, ...kalenderwoche(w.von) }; break; }
  }
  const kwText = (x) => `KW ${x.kw}/${x.jahr}`;
  const text = !mitarbeiter.length ? '' : start ? `ab ${kwText(start)} möglich${ende && (ende.kw !== start.kw || ende.jahr !== start.jahr) ? ` (voraussichtlich fertig ${kwText(ende)})` : ''}` : '';
  return { start, ende, bestand: Math.round(bestand * 10) / 10, text };
}
