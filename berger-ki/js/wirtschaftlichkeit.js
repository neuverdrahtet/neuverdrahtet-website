// Berger KI Software - Wirtschaftlichkeit für Wärmepumpe (gegen die alte
// Heizung), Wallbox (gegen Verbrenner oder öffentliches Laden), Klimaanlage
// (Betriebskosten, Heizen in der Übergangszeit) und ein Gesamtbild mit PV.
// Vereinfachtes Modell über 20 Jahre mit Preissteigerung, ohne Zinsen.
// Förderung wird eingegeben (Sätze ändern sich). Schätzung, keine Steuer-
// oder Förderberatung. Reine Logik (tests/wirtschaftlichkeit.test.mjs).

import { pvRechnung } from './pv.js';

const zahl = (v, d = 0) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : d;
};
const r0 = (n) => Math.round(n);
const r2 = (n) => Math.round(n * 100) / 100;
const grenz = (v, min, max, d) => Math.max(min, Math.min(max, zahl(v, d)));
export const JAHRE = 20;
/** CO₂ in kg je kWh Endenergie. */
export const CO2_FAKTOR = { gas: 0.201, oel: 0.266, strom: 0.38, benzin: 2.33 / 8.9, diesel: 2.65 / 9.8 };

/** Verlauf über 20 Jahre: ersparnis(j) je Jahr j = 1 … 20. */
export function verlauf(investition, ersparnis) {
  const jahre = [];
  let summe = -investition;
  let amortisation = investition <= 0 ? 0 : null;
  for (let j = 1; j <= JAHRE; j++) {
    const e = ersparnis(j);
    const vorher = summe;
    summe += e;
    if (amortisation === null && summe >= 0 && e > 0) amortisation = r2(j - 1 + -vorher / e);
    jahre.push({ jahr: j, ersparnis: r2(e), kumuliert: r2(summe) });
  }
  return { jahre, amortisation, summe: r2(summe), ersparnisJahr1: jahre[0].ersparnis };
}
const steig = (p, j) => (1 + p / 100) ** (j - 1);

// ------------------------------------------------------------ Wärmepumpe
export const WP_STANDARD = { waerme: 20000, jaz: 3.2, alt: 'gas', altPreis: 12, altNutzung: 0.85, altGrund: 150, altWartung: 250, altSteigerung: 3, co2Plus: 10, wpPreis: 27, wpGrund: 80, wpWartung: 200, wpSteigerung: 2, rabatt14a: 0, pvAnteil: 0, pvVerguetung: 7.9, investition: 0, foerderProzent: 30, foerderMax: 30000, ohnehin: 0 };

export function wpWirtEingabe(e = {}) {
  const s = { ...WP_STANDARD, ...Object.fromEntries(Object.entries(e).filter(([, v]) => String(v ?? '').trim() !== '')) };
  return {
    waerme: grenz(s.waerme, 0, 1e6, 20000), jaz: grenz(s.jaz, 1.5, 6, 3.2),
    alt: ['gas', 'oel'].includes(s.alt) ? s.alt : 'gas', altPreis: grenz(s.altPreis, 1, 100, 12), altNutzung: grenz(s.altNutzung, 0.5, 1.1, 0.85),
    altGrund: grenz(s.altGrund, 0, 5000, 150), altWartung: grenz(s.altWartung, 0, 5000, 250), altSteigerung: grenz(s.altSteigerung, -5, 15, 3), co2Plus: grenz(s.co2Plus, 0, 100, 10),
    wpPreis: grenz(s.wpPreis, 5, 100, 27), wpGrund: grenz(s.wpGrund, 0, 1000, 80), wpWartung: grenz(s.wpWartung, 0, 5000, 200), wpSteigerung: grenz(s.wpSteigerung, -5, 15, 2),
    rabatt14a: grenz(s.rabatt14a, 0, 1000, 0), pvAnteil: grenz(s.pvAnteil, 0, 80, 0), pvVerguetung: grenz(s.pvVerguetung, 0, 50, 7.9),
    investition: grenz(s.investition, 0, 1e6, 0), foerderProzent: grenz(s.foerderProzent, 0, 70, 30), foerderMax: grenz(s.foerderMax, 0, 1e6, 30000), ohnehin: grenz(s.ohnehin, 0, 1e6, 0),
  };
}

/** Wärmepumpe gegen alte Gas-/Ölheizung. Preise in ct/kWh (Öl: ct je kWh, 1 l ≈ 10 kWh). */
export function wpWirtschaftlichkeit(eingabe) {
  const e = wpWirtEingabe(eingabe);
  const endAlt = e.waerme / e.altNutzung;
  const stromWp = e.waerme / e.jaz;
  const co2t = (endAlt * CO2_FAKTOR[e.alt]) / 1000;
  const altKosten = (j) => (endAlt * e.altPreis) / 100 * steig(e.altSteigerung, j) + co2t * e.co2Plus * (j - 1) + (e.altGrund + e.altWartung) * steig(2, j);
  const netz = stromWp * (1 - e.pvAnteil / 100);
  const pv = stromWp * (e.pvAnteil / 100);
  const wpKosten = (j) => (netz * e.wpPreis) / 100 * steig(e.wpSteigerung, j) + (pv * e.pvVerguetung) / 100 + (e.wpGrund + e.wpWartung) * steig(2, j) - e.rabatt14a;
  const foerderung = r0((Math.min(e.investition, e.foerderMax) * e.foerderProzent) / 100);
  const netto = Math.max(0, e.investition - foerderung - e.ohnehin);
  const v = verlauf(netto, (j) => altKosten(j) - wpKosten(j));
  return {
    eingabe: e, endAlt: r0(endAlt), stromWp: r0(stromWp), altJahr1: r0(altKosten(1)), wpJahr1: r0(wpKosten(1)),
    foerderung, netto, co2Ersparnis: r0(endAlt * CO2_FAKTOR[e.alt] - netz * CO2_FAKTOR.strom), ...v,
  };
}

// ------------------------------------------------------------ Wallbox
export const WB_STANDARD = { km: 15000, verbrauch: 18, verluste: 10, anteilHeim: 80, heimPreis: 32, pvAnteil: 0, pvVerguetung: 7.9, oeffentlichPreis: 55, vergleich: 'verbrenner', kraftstoff: 'benzin', lJe100: 6.5, literPreis: 1.75, kraftstoffSteigerung: 3, stromSteigerung: 2, wartungDiff: 0, rabatt14a: 0, investition: 0, foerderung: 0 };

export function wbWirtEingabe(e = {}) {
  const s = { ...WB_STANDARD, ...Object.fromEntries(Object.entries(e).filter(([, v]) => String(v ?? '').trim() !== '')) };
  return {
    km: grenz(s.km, 0, 200000, 15000), verbrauch: grenz(s.verbrauch, 5, 60, 18), verluste: grenz(s.verluste, 0, 30, 10), anteilHeim: grenz(s.anteilHeim, 0, 100, 80),
    heimPreis: grenz(s.heimPreis, 5, 100, 32), pvAnteil: grenz(s.pvAnteil, 0, 90, 0), pvVerguetung: grenz(s.pvVerguetung, 0, 50, 7.9), oeffentlichPreis: grenz(s.oeffentlichPreis, 10, 150, 55),
    vergleich: s.vergleich === 'oeffentlich' ? 'oeffentlich' : 'verbrenner', kraftstoff: s.kraftstoff === 'diesel' ? 'diesel' : 'benzin',
    lJe100: grenz(s.lJe100, 2, 30, 6.5), literPreis: grenz(s.literPreis, 0.5, 5, 1.75), kraftstoffSteigerung: grenz(s.kraftstoffSteigerung, -5, 15, 3), stromSteigerung: grenz(s.stromSteigerung, -5, 15, 2),
    wartungDiff: grenz(s.wartungDiff, -5000, 5000, 0), rabatt14a: grenz(s.rabatt14a, 0, 1000, 0), investition: grenz(s.investition, 0, 1e6, 0), foerderung: grenz(s.foerderung, 0, 1e6, 0),
  };
}

/** Wallbox: Laden zu Hause gegen Verbrenner oder gegen nur öffentliches Laden. */
export function wbWirtschaftlichkeit(eingabe) {
  const e = wbWirtEingabe(eingabe);
  const kwhAuto = (e.km * e.verbrauch) / 100;
  const heim = (kwhAuto * e.anteilHeim) / 100 * (1 + e.verluste / 100);
  const oeff = (kwhAuto * (100 - e.anteilHeim)) / 100;
  const heimNetz = heim * (1 - e.pvAnteil / 100);
  const heimPv = heim - heimNetz;
  const mitWb = (j) => ((heimNetz * e.heimPreis) / 100 + (heimPv * e.pvVerguetung) / 100) * steig(e.stromSteigerung, j) + (oeff * e.oeffentlichPreis) / 100 * steig(e.stromSteigerung, j) - e.rabatt14a;
  const liter = (e.km * e.lJe100) / 100;
  const vergleich = e.vergleich === 'verbrenner'
    ? (j) => liter * e.literPreis * steig(e.kraftstoffSteigerung, j) + e.wartungDiff
    : (j) => (kwhAuto * e.oeffentlichPreis) / 100 * steig(e.stromSteigerung, j);
  const netto = Math.max(0, e.investition - e.foerderung);
  const v = verlauf(netto, (j) => vergleich(j) - mitWb(j));
  const kmKosten = (k) => r2((k / e.km) * 100);
  return {
    eingabe: e, kwhAuto: r0(kwhAuto), heim: r0(heim), heimPv: r0(heimPv), oeff: r0(oeff), liter: r0(liter),
    mitWbJahr1: r0(mitWb(1)), vergleichJahr1: r0(vergleich(1)), je100: { mitWb: kmKosten(mitWb(1)), vergleich: kmKosten(vergleich(1)) },
    netto, co2Ersparnis: e.vergleich === 'verbrenner' ? r0(liter * (e.kraftstoff === 'diesel' ? 2.65 : 2.33) - heimNetz * CO2_FAKTOR.strom - oeff * CO2_FAKTOR.strom) : 0, ...v,
  };
}

// ------------------------------------------------------------ Klimaanlage
export const KL_STANDARD = { kw: 3.5, kuehlStunden: 350, seer: 6, strompreis: 32, pvAnteil: 50, pvVerguetung: 7.9, heizWaerme: 0, scop: 4, heizAlt: 'gas', heizAltPreis: 12, heizAltNutzung: 0.85, wartung: 120, steigerung: 2, investition: 0 };

export function klWirtEingabe(e = {}) {
  const s = { ...KL_STANDARD, ...Object.fromEntries(Object.entries(e).filter(([, v]) => String(v ?? '').trim() !== '')) };
  return {
    kw: grenz(s.kw, 0, 200, 3.5), kuehlStunden: grenz(s.kuehlStunden, 0, 3000, 350), seer: grenz(s.seer, 2, 12, 6), strompreis: grenz(s.strompreis, 5, 100, 32),
    pvAnteil: grenz(s.pvAnteil, 0, 100, 50), pvVerguetung: grenz(s.pvVerguetung, 0, 50, 7.9), heizWaerme: grenz(s.heizWaerme, 0, 1e5, 0), scop: grenz(s.scop, 2, 7, 4),
    heizAlt: ['gas', 'oel', 'strom'].includes(s.heizAlt) ? s.heizAlt : 'gas', heizAltPreis: grenz(s.heizAltPreis, 1, 100, 12), heizAltNutzung: grenz(s.heizAltNutzung, 0.5, 1.1, 0.85),
    wartung: grenz(s.wartung, 0, 5000, 120), steigerung: grenz(s.steigerung, -5, 15, 2), investition: grenz(s.investition, 0, 1e6, 0),
  };
}

/** Klimaanlage: Kühlkosten, Heizen in der Übergangszeit gegen die bisherige Heizung. */
export function klWirtschaftlichkeit(eingabe) {
  const e = klWirtEingabe(eingabe);
  const kuehlStrom = (e.kw * e.kuehlStunden) / e.seer;
  const heizStrom = e.heizWaerme / e.scop;
  const strom = kuehlStrom + heizStrom;
  // Kühlen fällt meist mit PV-Ertrag zusammen, Heizen kaum
  const pvKwh = (kuehlStrom * e.pvAnteil) / 100;
  const stromKosten = (j) => ((strom - pvKwh) * e.strompreis / 100 + (pvKwh * e.pvVerguetung) / 100) * steig(e.steigerung, j);
  const kuehlKosten = (j) => ((kuehlStrom - pvKwh) * e.strompreis / 100 + (pvKwh * e.pvVerguetung) / 100) * steig(e.steigerung, j);
  const heizKostenKlima = (j) => (heizStrom * e.strompreis) / 100 * steig(e.steigerung, j);
  const heizAlt = (j) => (e.heizWaerme / e.heizAltNutzung) * e.heizAltPreis / 100 * steig(e.steigerung + 1, j);
  const betrieb = (j) => stromKosten(j) + e.wartung * steig(2, j);
  const ersparnisHeizen = (j) => heizAlt(j) - heizKostenKlima(j);
  // Ersparnis = gesparte Heizkosten − Kühlstrom − Wartung (Kühlen ist Komfort, keine Ersparnis)
  const v = verlauf(e.investition, (j) => ersparnisHeizen(j) - kuehlKosten(j) - e.wartung * steig(2, j));
  return {
    eingabe: e, kuehlStrom: r0(kuehlStrom), heizStrom: r0(heizStrom), pvKwh: r0(pvKwh),
    kuehlJahr1: r0(kuehlKosten(1)), betriebJahr1: r0(betrieb(1)), heizErsparnisJahr1: r0(ersparnisHeizen(1)),
    proMonatSommer: r0(kuehlKosten(1) / 4), rechnetSich: v.amortisation !== null, ...v,
  };
}

// ------------------------------------------------------------ Gesamtbild
/**
 * PV mit dem höheren Verbrauch neu rechnen (Wärmepumpe, Wallbox, Klima) und
 * die Einzelteile ohne eigenen PV-Anteil dazunehmen, damit nichts doppelt zählt.
 */
export function gesamtWirtschaftlichkeit({ pv = null, wp = null, wb = null, kl = null } = {}) {
  const teile = [];
  let mehrVerbrauch = 0;
  const wpR = wp ? wpWirtschaftlichkeit({ ...wp, pvAnteil: 0 }) : null;
  const wbR = wb ? wbWirtschaftlichkeit({ ...wb, pvAnteil: 0 }) : null;
  const klR = kl ? klWirtschaftlichkeit({ ...kl, pvAnteil: 0 }) : null;
  if (wpR) mehrVerbrauch += wpR.stromWp;
  if (wbR) mehrVerbrauch += wbR.heim;
  if (klR) mehrVerbrauch += klR.kuehlStrom + klR.heizStrom;
  let pvR = null;
  let pvOhne = null;
  if (pv) {
    try {
      pvOhne = pvRechnung(pv);
      pvR = pvRechnung({ ...pv, verbrauch: zahl(pv.verbrauch, 4000) + mehrVerbrauch });
    } catch { pvR = null; }
  }
  if (pvR) teile.push({ key: 'pv', name: 'PV-Anlage', investition: pvR.eingabe.investition, foerderung: 0, jahre: pvR.jahre.map((j) => j.ersparnis) });
  if (wpR) teile.push({ key: 'wp', name: 'Wärmepumpe', investition: wpR.netto, foerderung: wpR.foerderung, jahre: wpR.jahre.map((j) => j.ersparnis) });
  if (wbR) teile.push({ key: 'wb', name: 'Wallbox', investition: wbR.netto, foerderung: wbR.eingabe.foerderung, jahre: wbR.jahre.map((j) => j.ersparnis) });
  if (klR) teile.push({ key: 'kl', name: 'Klimaanlage', investition: klR.eingabe.investition, foerderung: 0, jahre: klR.jahre.map((j) => j.ersparnis) });
  const investition = teile.reduce((n, t) => n + t.investition, 0);
  const v = verlauf(investition, (j) => teile.reduce((n, t) => n + t.jahre[j - 1], 0));
  for (const t of teile) {
    const tv = verlauf(t.investition, (j) => t.jahre[j - 1]);
    Object.assign(t, { ersparnisJahr1: tv.ersparnisJahr1, amortisation: tv.amortisation, summe: tv.summe });
  }
  return {
    teile, investition: r0(investition), foerderung: r0(teile.reduce((n, t) => n + t.foerderung, 0)), mehrVerbrauch: r0(mehrVerbrauch),
    pv: pvR ? { eigenVorher: pvOhne.eigen, eigenNachher: pvR.eigen, quoteVorher: pvOhne.eigenverbrauchsquote, quoteNachher: pvR.eigenverbrauchsquote, autarkie: pvR.autarkie } : null,
    co2: r0((wpR?.co2Ersparnis || 0) + (wbR?.co2Ersparnis || 0) + (pvR?.co2 || 0)), ...v,
  };
}

/** Vorschläge aus den Planern und dem Angebot eines Projekts. */
export function wirtVorschlag(p = {}, { summeAus = () => 0 } = {}) {
  const pv = p.pvRechnung?.eingabe || null;
  const pvAnteil = pv ? 25 : 0;
  const wpE = p.waermepumpe?.eingabe;
  const strom = pv ? zahl(pv.strompreis, 35) : undefined;
  const verg = pv ? zahl(pv.verguetung, 7.9) : undefined;
  const wpWaerme = p.waermepumpe?.heizlast ? r0(zahl(p.waermepumpe.heizlast) * 2000 + zahl(wpE?.personen, 4) * 700) : undefined;
  const wp = p.waermepumpe ? { waerme: wpWaerme, jaz: wpE?.vorlauf === 'fbh' ? (wpE?.bauart === 'sole' ? 4.4 : 3.6) : wpE?.vorlauf === 'hk' ? (wpE?.bauart === 'sole' ? 3.4 : 2.8) : (wpE?.bauart === 'sole' ? 3.9 : 3.2), alt: wpE?.energietraeger === 'oel' ? 'oel' : 'gas', pvAnteil: pv ? 20 : 0, pvVerguetung: verg, investition: summeAus('wpAus') || undefined } : null;
  const hatWb = (p.leitungsbedarf?.eingabe?.wallboxen || []).length || (p.ergebnis?.positionen || []).some((x) => /wallbox|ladestation|ladepunkt/i.test(x.bezeichnung || ''));
  const wb = hatWb ? { heimPreis: strom, pvAnteil: pv ? 30 : 0, pvVerguetung: verg } : null;
  const kl = p.klima ? { kw: zahl(p.klima.kw, 3.5), strompreis: strom, pvAnteil: pv ? 50 : 0, pvVerguetung: verg, investition: summeAus('klAus') || undefined } : null;
  const sauber = (o) => (o ? Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) : null);
  return { pv, wp: sauber(wp), wb: sauber(wb), kl: sauber(kl), pvAnteil };
}
