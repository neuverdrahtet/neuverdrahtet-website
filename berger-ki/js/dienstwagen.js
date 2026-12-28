// Geldwerter Vorteil für Dienstwagen mit privater Nutzung (§ 8 Abs. 2 EStG):
// Listenpreismethode (1 % / 0,5 % / 0,25 %) plus Fahrten Wohnung – erste
// Tätigkeitsstätte (0,03 % je Entfernungskm im Monat oder 0,002 % je Fahrt),
// abzüglich Zuzahlung; alternativ Fahrtenbuch-Methode mit den tatsächlichen
// Kosten. Daten am Fahrzeug (inventar art 'fahrzeug', x.dienstwagen).
// Keine Steuerberatung. Reine Logik (tests/runde23.test.mjs).

import { fahrtenVon } from './fahrtenbuch.js';

export const DW_HINWEIS = 'Pauschale Ermittlung nach § 8 Abs. 2 und § 6 Abs. 1 Nr. 4 EStG (Stand 2025): monatlich 1 % des inländischen Bruttolistenpreises bei Erstzulassung inkl. Sonderausstattung, abgerundet auf volle 100 €. Reine Elektrofahrzeuge 0,25 % bis zur Preisgrenze (70.000 €, für ab dem 1.7.2025 angeschaffte Fahrzeuge 100.000 €), darüber 0,5 %; extern aufladbare Hybride mit mindestens 80 km elektrischer Reichweite oder höchstens 50 g CO₂/km 0,5 %. Fahrten Wohnung – erste Tätigkeitsstätte: 0,03 % je Entfernungskilometer im Monat, wahlweise 0,002 % je tatsächlicher Fahrt (höchstens 180 Fahrten im Jahr). Nutzungsentgelt des Mitarbeiters mindert den Vorteil. Alternativ Fahrtenbuch mit den tatsächlichen Kosten. Grenzen und Sätze bitte mit der Steuerberatung abstimmen. Keine Steuerberatung.';
export const DW_ANTRIEBE = {
  verbrenner: 'Benzin / Diesel / Hybrid ohne Begünstigung',
  elektro: 'Elektro (reines E-Fahrzeug)',
  hybrid: 'Plug-in-Hybrid (≥ 80 km elektrisch oder ≤ 50 g CO₂/km)',
};
export const DW_METHODEN = { pauschal: '1-%-Regel (Listenpreis)', fahrtenbuch: 'Fahrtenbuch (tatsächliche Kosten)' };
export const DW_WEG = { monat: '0,03 % je Entfernungs-km im Monat', einzel: '0,002 % je Fahrt (Einzelbewertung)', keiner: 'keine Fahrten zur Arbeit' };

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const iso = (v) => (ISO.test(String(v || '')) ? String(v) : '');
const zahl = (v) => { const s = String(v ?? '').trim().replace(/\s|€/g, ''); const n = Number(s.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s); return Number.isFinite(n) && n > 0 ? n : 0; };
const r2 = (n) => Math.round(n * 100) / 100;

/** Dienstwagen-Daten aus dem Formular. */
export function dwAusEingabe(d = {}, alt = {}) {
  const listenpreis = zahl(d.listenpreis);
  const methode = DW_METHODEN[d.methode] ? d.methode : 'pauschal';
  if (methode === 'pauschal' && !listenpreis) throw new Error('Bitte den Bruttolistenpreis eintragen (Zulassungs-/Kaufunterlagen, inkl. Sonderausstattung).');
  if (!d.mitarbeiterId) throw new Error('Bitte den Mitarbeiter wählen, der den Wagen privat nutzt.');
  return {
    ...alt,
    mitarbeiterId: String(d.mitarbeiterId), listenpreis, antrieb: DW_ANTRIEBE[d.antrieb] ? d.antrieb : 'verbrenner',
    anschaffung: iso(d.anschaffung), ab: iso(d.ab), bis: iso(d.bis), methode,
    weg: DW_WEG[d.weg] ? d.weg : 'monat', entfernungKm: Math.round(zahl(d.entfernungKm)),
    zuzahlung: r2(zahl(d.zuzahlung)), kostenJahr: r2(zahl(d.kostenJahr)),
  };
}

/** Satz der Listenpreismethode in % (Monat). */
export function dwSatz(dw) { // Anteil des Listenpreises: 1 | 0,5 | 0,25
  if (dw.antrieb === 'elektro') {
    const grenze = dw.anschaffung && dw.anschaffung >= '2025-07-01' ? 100000 : 70000;
    const beguenstigt = !dw.anschaffung || (dw.anschaffung >= '2019-01-01' && dw.anschaffung <= '2030-12-31');
    if (beguenstigt) return dw.listenpreis <= grenze ? 0.25 : 0.5;
  }
  if (dw.antrieb === 'hybrid' && (!dw.anschaffung || (dw.anschaffung >= '2019-01-01' && dw.anschaffung <= '2030-12-31'))) return 0.5;
  return 1;
}

/** Gilt der Dienstwagen im Monat (JJJJ-MM)? */
const imMonat = (dw, monat) => (!dw.ab || dw.ab.slice(0, 7) <= monat) && (!dw.bis || dw.bis.slice(0, 7) >= monat);

/**
 * Geldwerter Vorteil eines Monats.
 * fahrten: Fahrtenbuch (für Einzelbewertung bzw. Fahrtenbuch-Methode).
 * → { monat, methode, satz, basis, privat, weg, wegFahrten, zuzahlung, summe, zeilen }
 */
export function dwMonat(fz, { monat, fahrten = [] } = {}) {
  const dw = fz?.dienstwagen;
  if (!dw || !imMonat(dw, monat)) return null;
  const zeilen = [];
  const eigene = fahrtenVon(fahrten, fz.id).filter((f) => String(f.datum || '').startsWith(monat));
  if (dw.methode === 'fahrtenbuch') {
    const jahr = monat.slice(0, 4);
    const jahrF = fahrtenVon(fahrten, fz.id).filter((f) => String(f.datum || '').startsWith(jahr));
    const ges = jahrF.reduce((n, f) => n + (f.km || 0), 0);
    const priv = jahrF.filter((f) => f.art === 'privat' || f.art === 'arbeitsweg').reduce((n, f) => n + (f.km || 0), 0);
    const anteil = ges ? priv / ges : 0;
    const betrag = r2(((dw.kostenJahr || 0) / 12) * anteil);
    zeilen.push([`Privatanteil ${String(Math.round(anteil * 1000) / 10).replace('.', ',')} % lt. Fahrtenbuch ${jahr}`, betrag]);
    const zuz = Math.min(betrag, dw.zuzahlung || 0);
    if (zuz) zeilen.push(['Nutzungsentgelt des Mitarbeiters', -zuz]);
    return { monat, methode: 'fahrtenbuch', satz: null, basis: 0, privat: betrag, weg: 0, wegFahrten: 0, anteil, zuzahlung: zuz, summe: r2(betrag - zuz), zeilen };
  }
  const satz = dwSatz(dw);
  // Bemessungsgrundlage: Listenpreis (bei E/Hybrid anteilig) abgerundet auf volle 100 €
  const basis = Math.floor(((dw.listenpreis || 0) * satz) / 100) * 100;
  const privat = r2(basis * 0.01);
  zeilen.push([satz === 1 ? `1 % von ${basis.toLocaleString('de-DE')} € Listenpreis` : `1 % von ${basis.toLocaleString('de-DE')} € (${String(satz * 100).replace('.', ',')} % des Listenpreises)`, privat]);
  let weg = 0;
  let wegFahrten = 0;
  if (dw.weg === 'monat' && dw.entfernungKm) {
    weg = r2(basis * 0.0003 * dw.entfernungKm);
    zeilen.push([`Arbeitsweg 0,03 % × ${dw.entfernungKm} km`, weg]);
  } else if (dw.weg === 'einzel' && dw.entfernungKm) {
    wegFahrten = eigene.filter((f) => f.art === 'arbeitsweg').length;
    weg = r2(basis * 0.00002 * dw.entfernungKm * wegFahrten);
    zeilen.push([`Arbeitsweg 0,002 % × ${dw.entfernungKm} km × ${wegFahrten} Fahrten`, weg]);
  }
  const brutto = r2(privat + weg);
  const zuzahlung = Math.min(brutto, dw.zuzahlung || 0);
  if (zuzahlung) zeilen.push(['Nutzungsentgelt des Mitarbeiters', -zuzahlung]);
  return { monat, methode: 'pauschal', satz, basis, privat, weg, wegFahrten, zuzahlung, summe: r2(brutto - zuzahlung), zeilen };
}

/** Alle Dienstwagen eines Monats. → [{ fz, m, wert }] */
export function dwUebersicht(inventar = [], mitarbeiter = [], { monat, fahrten = [] } = {}) {
  const mm = Object.fromEntries(mitarbeiter.map((m) => [m.id, m]));
  return inventar.filter((x) => x.art === 'fahrzeug' && !x._geloescht && x.dienstwagen).map((fz) => ({ fz, m: mm[fz.dienstwagen.mitarbeiterId] || { id: fz.dienstwagen.mitarbeiterId, name: '?' }, wert: dwMonat(fz, { monat, fahrten }) }))
    .filter((x) => x.wert);
}

/** Einzelbewertung: Warnung bei mehr als 180 Fahrten im Jahr. */
export function dwEinzelFahrtenJahr(fz, fahrten = [], jahr) {
  return fahrtenVon(fahrten, fz.id).filter((f) => f.art === 'arbeitsweg' && String(f.datum || '').startsWith(String(jahr))).length;
}

/** CSV für das Lohnbüro. */
export function dwCsv(liste = [], monat) {
  const f = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const n = (v) => (Math.round((Number(v) || 0) * 100) / 100).toFixed(2).replace('.', ',');
  const kopf = ['Monat', 'Personalnummer', 'Mitarbeiter', 'Fahrzeug', 'Kennzeichen', 'Methode', 'Anteil Listenpreis', 'Bemessungsgrundlage', 'Privatnutzung', 'Arbeitsweg', 'Nutzungsentgelt', 'Geldwerter Vorteil'];
  const zeilen = liste.map(({ fz, m, wert }) => [monat, m.personalnummer || '', m.name || '', fz.name || '', fz.kennzeichen || '', DW_METHODEN[wert.methode], wert.satz === null ? '' : String(wert.satz).replace('.', ','), wert.basis ? n(wert.basis) : '', n(wert.privat), n(wert.weg), n(wert.zuzahlung), n(wert.summe)]);
  return `\ufeff${[kopf, ...zeilen].map((r) => r.map(f).join(';')).join('\r\n')}\r\n`;
}

/** Aufgaben: privat genutzte Fahrzeuge ohne Listenpreis, Einzelbewertung > 180 Fahrten. */
export function dwAufgaben(inventar = [], fahrten = [], { heute } = {}) {
  const l = [];
  for (const fz of inventar) {
    if (fz.art !== 'fahrzeug' || fz._geloescht || !fz.dienstwagen) continue;
    const dw = fz.dienstwagen;
    if (dw.bis && dw.bis < heute) continue;
    if (dw.methode === 'pauschal' && !dw.listenpreis) l.push({ fz, text: `Dienstwagen ${fz.name}: Listenpreis fehlt` });
    if (dw.weg === 'einzel' && dwEinzelFahrtenJahr(fz, fahrten, heute.slice(0, 4)) > 180) l.push({ fz, text: `Dienstwagen ${fz.name}: mehr als 180 Fahrten zur Arbeit – Einzelbewertung nicht mehr möglich` });
    if (dw.methode === 'fahrtenbuch' && !dw.kostenJahr) l.push({ fz, text: `Dienstwagen ${fz.name}: Jahreskosten für die Fahrtenbuch-Methode fehlen` });
  }
  return l;
}
