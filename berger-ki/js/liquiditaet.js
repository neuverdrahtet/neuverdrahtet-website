// Liquiditätsvorschau: Kontostand heute plus erwartete Ein- und Auszahlungen
// je Woche (offene Rechnungen und Abschläge, Einbehalte, offene
// Eingangsrechnungen, kommende Vertragsrechnungen, feste Kosten).
// Reine Logik ohne DOM/Datenbank (tests/liquiditaet.test.mjs).
import { offenePosten, offeneEinbehalte, summen, rundeCent, auftragsPositionen, steuerFuer, belegBetraege } from './logik.js';
import { periode, vertragsWert } from './vertraege.js';
import { wochenStart, plusTageIso, kalenderwoche } from './team.js';

export const FIX_INTERVALLE = {
  monatlich: { name: 'monatlich', monate: 1 },
  quartal: { name: 'vierteljährlich', monate: 3 },
  halbjahr: { name: 'halbjährlich', monate: 6 },
  jaehrlich: { name: 'jährlich', monate: 12 },
  einmalig: { name: 'einmalig', monate: 0 },
};
export const LIQ_WOCHEN = 13;
const isoOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
// "1.234,56" / "1234,56" / "1.234" / 12.5 → Zahl
const zahl = (x) => {
  if (typeof x === 'number') return x;
  const t = String(x ?? '').trim().replace(/\s|€/g, '');
  if (t.includes(',')) return Number(t.replace(/\./g, '').replace(',', '.'));
  return Number(/^-?\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t);
};

function plusMonate(s, n) {
  const [j, m, t] = s.split('-').map(Number);
  const ziel = new Date(j, m - 1 + n, 1, 12);
  const letzter = new Date(ziel.getFullYear(), ziel.getMonth() + 1, 0, 12).getDate();
  return `${ziel.getFullYear()}-${String(ziel.getMonth() + 1).padStart(2, '0')}-${String(Math.min(t, letzter)).padStart(2, '0')}`;
}

/** Feste Ein-/Auszahlung (Miete, Löhne, Leasing, Versicherung, USt-Vorauszahlung …) prüfen. */
export function festePosition(d, { id } = {}) {
  const text = String(d.text || '').trim().slice(0, 80);
  if (!text) throw new Error('Bitte eine Bezeichnung eingeben (z. B. Miete Werkstatt).');
  const betrag = rundeCent(zahl(d.betrag));
  if (!(betrag > 0)) throw new Error('Bitte einen Betrag größer 0 eingeben.');
  if (!FIX_INTERVALLE[d.intervall]) throw new Error('Bitte ein Intervall wählen.');
  if (!isoOk(d.ab)) throw new Error('Bitte das Datum der nächsten Zahlung angeben.');
  if (d.bis && !isoOk(d.bis)) throw new Error('Das Enddatum ist ungültig.');
  return { id: d.id || id, text, betrag, richtung: d.richtung === 'ein' ? 'ein' : 'aus', intervall: d.intervall, ab: d.ab, bis: d.bis || '' };
}

/** Zahltermine einer festen Position im Zeitraum [von, bis]. */
export function festeTermine(f, von, bis) {
  const liste = [];
  const m = FIX_INTERVALLE[f.intervall]?.monate;
  if (m === undefined) return liste;
  for (let k = 0; k < 400; k += 1) {
    const d = m ? plusMonate(f.ab, k * m) : f.ab;
    if (d > bis || (f.bis && d > f.bis)) break;
    if (d >= von) liste.push(d);
    if (!m) break;
  }
  return liste;
}

/**
 * Durchschnittliche Zahlungsverspätung (Tage nach Fälligkeit) der in den
 * letzten 12 Monaten bezahlten Rechnungen/Abschläge – null bei weniger als 3.
 */
export function zahlungsVerzug(projekte, heute) {
  const seit = plusMonate(heute, -12);
  const tage = [];
  const t = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 864e5);
  for (const p of projekte || []) {
    for (const a of p.abschlaege || []) if (a.bezahlt && isoOk(a.bezahltAm) && isoOk(a.faelligAm) && a.bezahltAm >= seit) tage.push(t(a.faelligAm, a.bezahltAm));
    const r = p.rechnung;
    if (r && p.status === 'bezahlt' && isoOk(r.bezahltAm) && isoOk(r.faelligAm) && r.bezahltAm >= seit) tage.push(t(r.faelligAm, r.bezahltAm));
  }
  if (tage.length < 3) return null;
  return Math.max(0, Math.round(tage.reduce((s, x) => s + x, 0) / tage.length));
}

/**
 * Alle erwarteten Zahlungen bis `bis`: [{ datum, betrag (+ ein / − aus), art, text, ueberfaellig }].
 * Überfälliges wird auf heute gelegt. Dazu Beträge ohne Termin (ohneDatum).
 */
export function liquiditaetsPosten({ projekte = [], belege = [], vertraege = [], kunden = [], betrieb = {}, heute, bis, verzug = 0, fest = [] }) {
  const posten = [];
  const kundeName = Object.fromEntries(kunden.map((k) => [k.id, k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ')]));
  const lebend = projekte.filter((p) => !p._geloescht);
  const tag = (d) => (d && d > heute ? d : heute);
  const ziel = Number(betrieb.zahlungszielTage) || 14;
  for (const o of offenePosten(lebend, heute)) {
    if (!(o.betrag > 0)) continue;
    const faellig = o.beleg.faelligAm || plusTageIso(o.beleg.datum || heute, ziel);
    const erwartet = plusTageIso(faellig, verzug);
    posten.push({ datum: tag(erwartet), betrag: o.betrag, art: o.art === 'abschlag' ? 'Abschlag' : 'Rechnung', text: [o.beleg.nummer, kundeName[o.projekt.kundeId] || o.projekt.titel].filter(Boolean).join(' · '), ueberfaellig: faellig < heute, projektId: o.projekt.id });
  }
  for (const e of offeneEinbehalte(lebend, heute)) {
    const b = Number(e.einbehalt.betrag) || 0;
    if (b > 0) posten.push({ datum: tag(e.einbehalt.freigabeAm), betrag: rundeCent(b), art: 'Einbehalt', text: [e.projekt.rechnung?.nummer, kundeName[e.projekt.kundeId]].filter(Boolean).join(' · '), ueberfaellig: e.faellig, projektId: e.projekt.id });
  }
  for (const b of belege) {
    if (b._geloescht || b.status === 'bezahlt' || !(Number(b.brutto) > 0)) continue;
    const faellig = b.faelligAm || plusTageIso(b.datum || heute, 14);
    posten.push({ datum: tag(faellig), betrag: -rundeCent(b.brutto), art: 'Eingangsrechnung', text: [b.lieferant, b.rechnungsnummer].filter(Boolean).join(' · '), ueberfaellig: faellig < heute });
  }
  // Vertragsrechnungen: fällige und kommende Zeiträume, bezahlt nach Zahlungsziel (+ Verzug)
  for (const v of vertraege) {
    if (!v.aktiv) continue;
    const brutto = vertragsWert(v, betrieb).brutto;
    if (!(brutto > 0)) continue;
    for (let k = v.abgerechnet || 0, n = 0; n < 60; k += 1, n += 1) {
      const per = periode(v, k);
      if (v.ende && per.von > v.ende) break;
      const rechnung = per.rechnungAm < heute ? heute : per.rechnungAm;
      const datum = plusTageIso(rechnung, ziel + verzug);
      if (datum > bis) break;
      posten.push({ datum, betrag: brutto, art: 'Vertrag', text: `${v.titel}${kundeName[v.kundeId] ? ` · ${kundeName[v.kundeId]}` : ''}`, ueberfaellig: false });
    }
  }
  for (const f of fest) {
    for (const d of festeTermine(f, heute, bis)) posten.push({ datum: d, betrag: f.richtung === 'ein' ? f.betrag : -f.betrag, art: f.richtung === 'ein' ? 'Feste Einnahme' : 'Feste Ausgabe', text: f.text, ueberfaellig: false });
  }
  // Beauftragt, aber noch nicht abgerechnet: Termin unbekannt
  let ohneDatum = 0;
  for (const p of lebend) {
    if (p.status !== 'angenommen' || p.rechnung) continue;
    const st = steuerFuer(betrieb, p);
    const s = summen(auftragsPositionen(p), st);
    const schonAbschlag = (p.abschlaege || []).filter((a) => !a.storno).reduce((n, a) => n + (belegBetraege(a).zahlbetrag || 0), 0);
    const offen = rundeCent((st.kleinunternehmer ? s.netto : s.brutto) - schonAbschlag);
    if (offen > 0) ohneDatum = rundeCent(ohneDatum + offen);
  }
  posten.sort((a, b) => a.datum.localeCompare(b.datum) || b.betrag - a.betrag);
  return { posten: posten.filter((x) => x.datum <= bis), ohneDatum };
}

/** Wochen ab der aktuellen: Anfang, Ein, Aus, Ende und die Posten der Woche. */
export function liquiditaetsWochen(posten, { heute, anfang = 0, wochen = LIQ_WOCHEN }) {
  let stand = rundeCent(anfang);
  const start = wochenStart(heute);
  return Array.from({ length: wochen }, (_, i) => {
    const von = plusTageIso(start, i * 7);
    const bis = plusTageIso(von, 6);
    const liste = posten.filter((p) => p.datum >= von && p.datum <= bis);
    const ein = rundeCent(liste.filter((p) => p.betrag > 0).reduce((s, p) => s + p.betrag, 0));
    const aus = rundeCent(-liste.filter((p) => p.betrag < 0).reduce((s, p) => s + p.betrag, 0));
    const vorher = stand;
    stand = rundeCent(stand + ein - aus);
    return { von, bis, kw: kalenderwoche(von).kw, anfang: vorher, ein, aus, ende: stand, posten: liste };
  });
}

/** Kurzfazit: tiefster Stand, erste Woche unter 0 bzw. unter dem Puffer. */
export function liquiditaetsFazit(wochen, { puffer = 0 } = {}) {
  if (!wochen.length) return { tiefst: null, minus: null, knapp: null };
  const tiefst = wochen.reduce((m, w) => (w.ende < m.ende ? w : m), wochen[0]);
  return { tiefst, minus: wochen.find((w) => w.ende < 0) || null, knapp: puffer > 0 ? wochen.find((w) => w.ende < puffer) || null : null };
}
