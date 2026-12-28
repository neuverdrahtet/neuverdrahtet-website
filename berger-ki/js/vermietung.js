// Eigene Geräte vermieten – Ergänzung zu den Leihgeräten (leihgeraete.js):
// Staffelpreis (Wochenmiete), Reinigungspauschale, Rückgabeprüfung mit
// Sperre bei Mängeln, Mietrechnung als eigener Auftrag (alle offenen
// Mieten eines Kunden) und Erlös/Auslastung je Gerät.
// Reine Logik (tests/runde22.test.mjs). Keine Rechtsberatung.

import { leihTage } from './leihgeraete.js';

export const RUECKGABE_PUNKTE = [
  ['vollstaendig', 'Vollständig (Zubehör, Kabel, Schläuche)'],
  ['sauber', 'Sauber zurückgegeben'],
  ['funktion', 'Funktion geprüft'],
  ['sicht', 'Sichtprüfung ohne Befund (Gehäuse, Leitung, Stecker)'],
];
export const VM_HINWEIS = 'Nach einer Rückgabe mit Mangel das Gerät erst wieder vermieten, wenn es instand gesetzt und – bei elektrischen Geräten – geprüft ist (DGUV V3). Keine Rechtsberatung.';
const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;
const zahl = (v) => (v === undefined || v === null || v === '' ? 0 : Number(String(v).replace(/\s|€/g, '').replace(',', '.')));
const fmt = (s) => (s ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : '');
const txt = (s, n = 300) => String(s ?? '').trim().replace(/\s+/g, ' ').slice(0, n);

/** Staffelpreise am Leihgerät: Wochenmiete und Reinigungspauschale. */
export function verleihStaffel(w, { wochenpreis, reinigung } = {}) {
  const wp = zahl(wochenpreis);
  const r = zahl(reinigung);
  if (!Number.isFinite(wp) || !Number.isFinite(r) || wp < 0 || r < 0 || wp > 50000 || r > 10000) throw new Error('Bitte Wochenmiete und Reinigung als Betrag angeben.');
  if (wp && w.verleih?.tagespreis && wp >= w.verleih.tagespreis * 7) throw new Error('Die Wochenmiete sollte unter 7 Tagesmieten liegen.');
  return { ...w, verleih: { ...(w.verleih || {}), wochenpreis: rund(wp), reinigung: rund(r) } };
}

/** Günstigste Miete: Tage × Tagesmiete oder Wochen × Wochenmiete + Resttage (höchstens eine Woche). */
export function mietPreis(tage, { tagespreis = 0, wochenpreis = 0 } = {}) {
  const t = Math.max(0, Math.round(tage));
  const nurTage = rund(t * tagespreis);
  if (!(wochenpreis > 0) || t < 2) return { betrag: nurTage, wochen: 0, resttage: t, text: `${t} ${t === 1 ? 'Tag' : 'Tage'} × ${String(tagespreis.toFixed(2)).replace('.', ',')} €` };
  const wochen = Math.floor(t / 7);
  const rest = t - wochen * 7;
  const staffel = rund(wochen * wochenpreis + Math.min(rest * tagespreis, wochenpreis));
  const mitStaffel = staffel < nurTage;
  if (!mitStaffel) return { betrag: nurTage, wochen: 0, resttage: t, text: `${t} Tage × ${String(tagespreis.toFixed(2)).replace('.', ',')} €` };
  const extraWoche = rest * tagespreis > wochenpreis;
  return { betrag: staffel, wochen: wochen + (extraWoche ? 1 : 0), resttage: extraWoche ? 0 : rest, text: `${wochen + (extraWoche ? 1 : 0)} Woche${wochen + (extraWoche ? 1 : 0) === 1 ? '' : 'n'}${!extraWoche && rest ? ` + ${rest} ${rest === 1 ? 'Tag' : 'Tage'}` : ''} (Wochenmiete)` };
}

/** Rückgabeprüfung auswerten. */
export function rueckgabePruefung(d = {}, { datum, wer = '' } = {}) {
  const punkte = Object.fromEntries(RUECKGABE_PUNKTE.map(([k]) => [k, !!d[k]]));
  const maengel = txt(d.maengel, 300);
  const offen = RUECKGABE_PUNKTE.filter(([k]) => !punkte[k]).map(([, t]) => t);
  const sperren = !punkte.sicht || !punkte.funktion || !!d.schaden;
  return { datum, wer: txt(wer, 80), punkte, maengel, offen, ok: !offen.length && !maengel && !d.schaden, reinigung: !punkte.sauber, sperren, schadenBetrag: rund(Math.max(0, zahl(d.schadenBetrag))) };
}

/**
 * Nach zurueckgeben(): letzten Eintrag um Prüfung und Staffelpreis ergänzen,
 * Gerät bei Mangel sperren.
 */
export function rueckgabeAbschliessen(w, pruefung) {
  const liste = w.ausleihen || [];
  const e = liste.at(-1);
  if (!e) return w;
  const preis = mietPreis(e.tage, { tagespreis: e.tagespreis, wochenpreis: w.verleih?.wochenpreis || 0 });
  const neu = { ...e, betrag: preis.betrag, preisText: preis.text, pruefung, schaden: e.schaden || !!pruefung.maengel || pruefung.sperren && !pruefung.punkte.sicht, reinigung: pruefung.reinigung && w.verleih?.reinigung > 0 ? w.verleih.reinigung : 0, schadenBetrag: pruefung.schadenBetrag };
  return {
    ...w,
    ausleihen: [...liste.slice(0, -1), neu],
    ...(pruefung.sperren ? { mietSperre: { datum: pruefung.datum, grund: pruefung.maengel || pruefung.offen.join(', ') || 'Mangel bei Rückgabe' } } : {}),
  };
}

export const mietGesperrt = (w) => !!w?.mietSperre;
export const mietSperreAufheben = (w) => { const { mietSperre, ...rest } = w; return rest; };

/** Positionen für eine Miete (Miete, Reinigung, Schaden). */
export function mietPositionen(w, e, { neueId = () => '' } = {}) {
  const preis = e.preisText ? { text: e.preisText } : mietPreis(e.tage, { tagespreis: e.tagespreis });
  const pos = [];
  const staffel = /Woche/.test(preis.text);
  pos.push(staffel
    ? { id: neueId(), art: 'sonstiges', bezeichnung: `Miete ${w.name}`.slice(0, 120), beschreibung: `${fmt(e.von)} – ${fmt(e.zurueck)}, ${e.tage} Tage: ${preis.text}`, menge: 1, einheit: 'psch.', einzelpreis: rund(e.betrag) }
    : { id: neueId(), art: 'sonstiges', bezeichnung: `Miete ${w.name}`.slice(0, 120), beschreibung: `${fmt(e.von)} – ${fmt(e.zurueck)}, ${e.tage} ${e.tage === 1 ? 'Tag' : 'Tage'}`, menge: e.tage, einheit: 'Tag', einzelpreis: rund(e.tagespreis) });
  if (e.reinigung > 0) pos.push({ id: neueId(), art: 'sonstiges', bezeichnung: `Reinigung ${w.name}`.slice(0, 120), beschreibung: 'Gerät verschmutzt zurückgegeben', menge: 1, einheit: 'psch.', einzelpreis: rund(e.reinigung) });
  if (e.schadenBetrag > 0) pos.push({ id: neueId(), art: 'sonstiges', bezeichnung: `Instandsetzung ${w.name}`.slice(0, 120), beschreibung: txt(e.pruefung?.maengel || e.zustandZurueck || 'Schaden bei Rückgabe', 200), menge: 1, einheit: 'psch.', einzelpreis: rund(e.schadenBetrag) });
  return pos;
}

/** Offene (nicht abgerechnete) Mieten je Kunde. */
export function mietOffenJeKunde(inventar = []) {
  const m = new Map();
  for (const w of inventar) {
    if (w._geloescht) continue;
    for (const e of w.ausleihen || []) {
      if (e.abgerechnet || !(e.betrag > 0)) continue;
      if (!m.has(e.kundeId)) m.set(e.kundeId, { kundeId: e.kundeId, kundeName: e.kundeName, eintraege: [], summe: 0 });
      const g = m.get(e.kundeId);
      g.eintraege.push({ w, e });
      g.summe = rund(g.summe + e.betrag + (e.reinigung || 0) + (e.schadenBetrag || 0));
    }
  }
  return [...m.values()].sort((a, b) => b.summe - a.summe);
}

/** Alle Positionen einer Mietrechnung für einen Kunden. */
export function mietRechnungPositionen(gruppe, { neueId = () => '' } = {}) {
  return gruppe.eintraege.flatMap(({ w, e }) => mietPositionen(w, e, { neueId }));
}

/** Erlös und Auslastung je Gerät in einem Jahr. */
export function geraetErloes(inventar = [], { jahr, heute } = {}) {
  const j = String(jahr);
  const jahrTage = Math.round((Date.parse(`${Number(j) + 1}-01-01T00:00:00Z`) - Date.parse(`${j}-01-01T00:00:00Z`)) / 864e5);
  const bisTag = heute && heute.startsWith(j) ? leihTage(`${j}-01-01`, heute) : jahrTage;
  return inventar.filter((w) => !w._geloescht && w.art === 'werkzeug' && (w.verleih || (w.ausleihen || []).length)).map((w) => {
    let tage = 0; let erloes = 0; let gesamt = 0;
    const eintraege = [...(w.ausleihen || []), ...(w.ausleihe ? [{ ...w.ausleihe, zurueck: heute, laufend: true }] : [])];
    for (const e of eintraege) {
      const bis = e.zurueck || heute;
      if (!e.laufend) gesamt += (e.betrag || 0) + (e.reinigung || 0) + (e.schadenBetrag || 0);
      const von = e.von > `${j}-01-01` ? e.von : `${j}-01-01`;
      const ende = bis < `${j}-12-31` ? bis : `${j}-12-31`;
      if (!bis || ende < von) continue;
      tage += leihTage(von, ende);
      if (!e.laufend && String(e.zurueck).startsWith(j)) erloes += (e.betrag || 0) + (e.reinigung || 0) + (e.schadenBetrag || 0);
    }
    const kauf = Number(w.kaufpreis) || 0;
    return { w, tage, erloes: rund(erloes), gesamt: rund(gesamt), auslastung: bisTag ? Math.round((tage / bisTag) * 100) : 0, amortisiert: kauf > 0 ? Math.round((gesamt / kauf) * 100) : null };
  }).sort((a, b) => b.erloes - a.erloes);
}
