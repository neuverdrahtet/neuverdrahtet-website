// Berger KI Software - Wärmepumpenplaner: Heizlast überschlägig (aus Fläche
// und Baustandard oder aus dem bisherigen Verbrauch), Warmwasser, Auslegung mit
// Bivalenzpunkt und Heizstab, Speicher, Jahresstrom, Elektroanschluss mit
// § 14a EnWG, Schallabstand und Stückliste fürs Angebot.
// Überschlägige Richtwerte; ersetzt keine raumweise Heizlastberechnung nach
// DIN EN 12831. Reine Logik (tests/waerme-klima.test.mjs).

import { waehleQuerschnitt, mindestQuerschnitt } from './leitungsbedarf.js';

const zahl = (v, d = 0) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : d;
};
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const de = (n) => String(n).replace('.', ',');

/** Spezifische Heizlast in W/m² bei Normaußentemperatur −12 °C (Richtwerte). */
export const BAUSTANDARDS = {
  unsaniert: { name: 'Altbau bis 1977, unsaniert', w: 130 },
  teilsaniert: { name: 'Altbau, teilsaniert (Fenster/Dach)', w: 95 },
  wsvo: { name: '1978–2001 (Wärmeschutzverordnung)', w: 75 },
  enev: { name: '2002–2015 (EnEV)', w: 50 },
  geg: { name: 'ab 2016 / GEG-Neubau', w: 35 },
  effizienz: { name: 'Effizienzhaus 40 / Passivhaus', w: 20 },
};
/** Normaußentemperatur grob nach erster Ziffer der PLZ (Richtwert). */
const NAT_PLZ = { 0: -14, 1: -14, 2: -12, 3: -12, 4: -10, 5: -10, 6: -12, 7: -12, 8: -16, 9: -14 };
export const NORMAUSSEN = [-8, -10, -12, -14, -16, -18];
export function normAussenAusPlz(plz) {
  const z = String(plz || '').trim()[0];
  return z !== undefined && NAT_PLZ[z] !== undefined ? NAT_PLZ[z] : -12;
}
export const VORLAUF = {
  fbh: { name: 'Fußbodenheizung (35 °C)', t: 35 },
  nt: { name: 'Niedertemperatur-Heizkörper (45 °C)', t: 45 },
  hk: { name: 'Heizkörper (55 °C)', t: 55 },
};
/** Jahresarbeitszahl (Richtwerte) je Bauart und Vorlauf. */
const JAZ = { luft: { fbh: 3.6, nt: 3.2, hk: 2.8 }, sole: { fbh: 4.4, nt: 3.9, hk: 3.4 } };
export const BAUARTEN = { luft: 'Luft/Wasser (Monoblock)', luftsplit: 'Luft/Wasser (Split)', sole: 'Sole/Wasser (Erdsonde)' };
/** Nenn-Heizleistungen gängiger Geräte (Luft: bei A2/W35). */
export const GROESSEN = [4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 20];
export const GEBIETE = {
  rein: { name: 'Reines Wohngebiet', nacht: 35 },
  allgemein: { name: 'Allgemeines Wohngebiet', nacht: 40 },
  misch: { name: 'Misch-/Dorfgebiet', nacht: 45 },
  gewerbe: { name: 'Gewerbegebiet', nacht: 50 },
};
export const AUFSTELLUNG = { frei: { name: 'frei auf dem Boden', di: 3 }, wand: { name: 'vor einer Wand', di: 6 }, ecke: { name: 'in einer Ecke', di: 9 } };
const HEIZGRENZE = 15; // °C
const VOLLSTUNDEN = 2000; // Vollbenutzungsstunden Heizen
const WW_KW_PERSON = 0.25;
const WW_KWH_PERSON = 700;
const SICHERUNGEN = [10, 13, 16, 20, 25, 32, 40, 50, 63];

/** Raumsolltemperatur nach Raumname (Bad 24 °C, sonst 20 °C). */
export const raumTemperatur = (name) => (/bad|dusch/i.test(String(name || '')) ? 24 : /flur|diele|treppe|abstell|hwr|keller|garage/i.test(String(name || '')) ? 15 : 20);

export function wpEingabe(e = {}) {
  return {
    methode: e.methode === 'verbrauch' ? 'verbrauch' : 'flaeche',
    flaeche: Math.max(0, zahl(e.flaeche)),
    baustandard: BAUSTANDARDS[e.baustandard] ? e.baustandard : 'wsvo',
    verbrauch: Math.max(0, zahl(e.verbrauch)),
    energietraeger: ['oel', 'gas', 'strom'].includes(e.energietraeger) ? e.energietraeger : 'gas',
    wwImVerbrauch: e.wwImVerbrauch !== false,
    normAussen: NORMAUSSEN.includes(Number(e.normAussen)) ? Number(e.normAussen) : -12,
    personen: Math.max(0, Math.min(20, Math.round(zahl(e.personen, 4)))),
    bauart: BAUARTEN[e.bauart] ? e.bauart : 'luft',
    vorlauf: VORLAUF[e.vorlauf] ? e.vorlauf : 'nt',
    sperrzeit: Math.max(0, Math.min(6, zahl(e.sperrzeit))),
    zuschlag: Math.max(0, Math.min(5, zahl(e.zuschlag))), // kW, z. B. Pool, Sonstiges
    leitungLaenge: Math.max(1, Math.min(150, zahl(e.leitungLaenge, 15))),
    zaehler: e.zaehler === 'eigen' ? 'eigen' : 'gemeinsam',
    lwa: Math.max(0, Math.min(90, zahl(e.lwa))),
    aufstellung: AUFSTELLUNG[e.aufstellung] ? e.aufstellung : 'wand',
    gebiet: GEBIETE[e.gebiet] ? e.gebiet : 'allgemein',
    abstand: Math.max(0, Math.min(200, zahl(e.abstand))),
    geraet: e.geraet === 'nein' ? 'nein' : 'ja', // Wärmepumpe selbst anbieten
  };
}

/** Heizlast-Gerade: benötigte Leistung bei Außentemperatur t. */
const lastBei = (hl, nat, t) => Math.max(0, (hl * (HEIZGRENZE - t)) / (HEIZGRENZE - nat));
/** Luft/Wasser-Leistung bei Außentemperatur t (Nennwert bei A2), ca. 2 %/K. */
const luftBei = (nenn, t) => Math.max(0, nenn * (1 + 0.02 * (t - 2)));

/** Bivalenzpunkt (°C), bei dem Heizlast und WP-Leistung gleich sind. */
export function bivalenzpunkt(nenn, hl, nat, bauart = 'luft') {
  if (bauart === 'sole') return nenn >= hl ? nat : Math.round((HEIZGRENZE - (nenn * (HEIZGRENZE - nat)) / hl) * 10) / 10;
  for (let t = HEIZGRENZE; t >= -25; t -= 0.1) if (luftBei(nenn, t) < lastBei(hl, nat, t)) return Math.round((t + 0.1) * 10) / 10;
  return -25;
}

/** Heizlast je Raum aus dem Leitungsbedarf (Fläche × spezifisch × Temperaturfaktor). */
export function raumHeizlast(raeume = [], spez, nat) {
  return raeume.map((r) => {
    const f = r2(zahl(r.laenge) * zahl(r.breite));
    const ti = raumTemperatur(r.name);
    const w = Math.round(f * spez * ((ti - nat) / (20 - nat)));
    return { id: r.id, name: r.name, flaeche: f, ti, w };
  }).filter((r) => r.flaeche > 0);
}

export function waermepumpe(eingabe, { raeume = [] } = {}) {
  const e = wpEingabe(eingabe);
  const hinweise = [];
  const tFaktor = (20 - e.normAussen) / 32;
  const wwKw = r2(e.personen * WW_KW_PERSON);
  const wwKwh = e.personen * WW_KWH_PERSON;
  let heizlast;
  let spez;
  let herleitung;
  const raumSumme = raeume.reduce((n, r) => n + r2(zahl(r.laenge) * zahl(r.breite)), 0);
  const flaeche = e.flaeche || r1(raumSumme);
  if (e.methode === 'verbrauch') {
    const kwh = e.energietraeger === 'oel' ? e.verbrauch * 10 : e.verbrauch;
    const nutz = e.energietraeger === 'strom' ? 1 : 0.85;
    const heizKwh = Math.max(0, kwh * nutz - (e.wwImVerbrauch ? wwKwh : 0));
    heizlast = r2(heizKwh / VOLLSTUNDEN);
    spez = flaeche ? Math.round((heizlast * 1000) / flaeche) : 0;
    herleitung = `${de(e.verbrauch)} ${e.energietraeger === 'oel' ? 'l Heizöl' : 'kWh'} × Nutzungsgrad ${de(nutz)}${e.wwImVerbrauch ? ` − Warmwasser ${wwKwh} kWh` : ''} ÷ ${VOLLSTUNDEN} h`;
    if (!e.verbrauch) hinweise.push('Bitte den Jahresverbrauch eintragen (Mittel aus drei Jahren).');
  } else {
    spez = Math.round(BAUSTANDARDS[e.baustandard].w * tFaktor);
    heizlast = r2((flaeche * spez) / 1000);
    herleitung = `${de(flaeche)} m² × ${spez} W/m² (${BAUSTANDARDS[e.baustandard].name}, ${e.normAussen} °C)`;
    if (!flaeche) hinweise.push('Bitte die beheizte Wohnfläche eintragen.');
  }
  const sperrFaktor = e.sperrzeit ? 24 / (24 - e.sperrzeit) : 1;
  const bedarf = r2((heizlast + wwKw + e.zuschlag) * sperrFaktor);
  // Gerät wählen: Sole deckt die Heizlast voll, Luft/Wasser monoenergetisch mit Bivalenzpunkt ≤ −5 °C
  const luft = e.bauart !== 'sole';
  let nenn = GROESSEN.find((g) => (luft ? bivalenzpunkt(g, bedarf, e.normAussen) <= Math.max(-5, e.normAussen) : g >= bedarf)) || GROESSEN[GROESSEN.length - 1];
  if (!bedarf) nenn = 0;
  const biv = nenn ? bivalenzpunkt(nenn, bedarf, e.normAussen, luft ? 'luft' : 'sole') : null;
  const beiNat = nenn ? r1(luft ? luftBei(nenn, e.normAussen) : nenn) : 0;
  const luecke = Math.max(0, bedarf - beiNat);
  const heizstab = luecke > 0 ? [3, 6, 9].find((s) => s >= luecke) || 9 : luft ? 6 : 0;
  const deckung = bedarf ? Math.min(100, Math.round((beiNat / bedarf) * 100)) : 0;
  // Jahresarbeit
  const jaz = JAZ[luft ? 'luft' : 'sole'][e.vorlauf];
  const waermeJahr = Math.round(heizlast * VOLLSTUNDEN + wwKwh);
  const stromJahr = Math.round(waermeJahr / jaz);
  // Speicher
  const wwSpeicher = [200, 300, 400, 500].find((l) => l >= Math.max(200, e.personen * 60)) || 500;
  const puffer = luft ? (e.vorlauf === 'fbh' ? Math.max(50, Math.round((nenn * 10) / 50) * 50) : Math.max(100, Math.round((nenn * 20) / 50) * 50)) : Math.max(50, Math.round((nenn * 10) / 50) * 50);
  // Elektro: Verdichter (max. Aufnahme ≈ Nennleistung ÷ 2,3) und Heizstab, je dreiphasig
  const pVerdichter = nenn ? r1(nenn / 2.3) : 0;
  const iVerdichter = r1((pVerdichter * 1000) / (Math.sqrt(3) * 400 * 0.95));
  const iStab = r1((heizstab * 1000) / (Math.sqrt(3) * 400));
  const sichV = SICHERUNGEN.find((s) => s >= iVerdichter * 1.25) || 63;
  const sichS = heizstab ? SICHERUNGEN.find((s) => s >= iStab) || 63 : 0;
  const qV = nenn ? waehleQuerschnitt(e.leitungLaenge, iVerdichter, { netz: '3', mindest: mindestQuerschnitt(sichV) }) : null;
  const qS = heizstab ? waehleQuerschnitt(e.leitungLaenge, iStab, { netz: '3', mindest: mindestQuerschnitt(sichS) }) : null;
  const pElektrisch = r1(pVerdichter + heizstab);
  if (pVerdichter > 4.2 || pElektrisch > 4.2) hinweise.push('Steuerbare Verbrauchseinrichtung über 4,2 kW: Anmeldung beim Netzbetreiber nach § 14a EnWG, Anschluss an Steuerbox bzw. Smart-Meter-Gateway, Wahl des Netzentgelt-Moduls (Stand beim Netzbetreiber prüfen).');
  if (e.zaehler === 'eigen') hinweise.push('Eigener Zähler für den Wärmepumpentarif: zusätzlicher Zählerplatz im Zählerschrank (ggf. Zweirichtungs-/Tarifzähler) und Anmeldung beim Netzbetreiber.');
  if (luft && biv !== null && biv > -2) hinweise.push(`Bivalenzpunkt ${de(biv)} °C – der Heizstab läuft oft mit; größeres Gerät oder bessere Dämmung prüfen.`);
  if (e.vorlauf === 'hk') hinweise.push('Vorlauf 55 °C: Jahresarbeitszahl deutlich schlechter – Heizkörper prüfen (einzelne tauschen oder größere).');
  if (e.sperrzeit) hinweise.push(`Sperrzeit ${de(e.sperrzeit)} h/Tag eingerechnet (Faktor ${de(r2(sperrFaktor))}).`);
  if (qV?.zuLang || qS?.zuLang) hinweise.push('Zuleitung sehr lang – Querschnitt und Spannungsfall gesondert prüfen.');
  // Schall (TA Lärm)
  let schall = null;
  if (e.lwa) {
    const di = AUFSTELLUNG[e.aufstellung].di;
    const grenze = GEBIETE[e.gebiet].nacht;
    const lp = (d) => Math.round((e.lwa + di - 20 * Math.log10(Math.max(d, 0.5)) - 11) * 10) / 10;
    const noetig = r1(10 ** ((e.lwa + di - 11 - grenze) / 20));
    schall = { lwa: e.lwa, di, grenze, gebiet: GEBIETE[e.gebiet].name, noetig, beiAbstand: e.abstand ? lp(e.abstand) : null, ok: e.abstand ? lp(e.abstand) <= grenze : null };
    hinweise.push(`Schall: nachts ${grenze} dB(A) am Nachbarfenster (${GEBIETE[e.gebiet].name}, TA Lärm) – rechnerisch ab ca. ${de(noetig)} m Abstand eingehalten${schall.ok === false ? `; bei ${de(e.abstand)} m ca. ${de(schall.beiAbstand)} dB(A) – zu laut` : ''}. Tonhaltigkeit und Landesleitfäden beachten; keine Rechtsberatung.`);
  }
  const raeumeHl = raumHeizlast(raeume, spez, e.normAussen);
  return {
    eingabe: e, flaeche, spez, heizlast, herleitung, wwKw, bedarf, sperrFaktor: r2(sperrFaktor),
    nenn, bauartName: BAUARTEN[e.bauart], biv, beiNat, heizstab, deckung,
    jaz, waermeJahr, stromJahr, wwSpeicher, puffer,
    elektro: { pVerdichter, iVerdichter, sichV, qV: qV?.querschnitt || 0, heizstab, iStab, sichS, qS: qS?.querschnitt || 0, pElektrisch, laenge: e.leitungLaenge },
    schall, raeume: raeumeHl, hinweise,
  };
}

/** Stückliste fürs Angebot. */
export function wpMaterial(w) {
  const e = w.eingabe;
  const m = [];
  if (!w.nenn) return m;
  if (e.geraet === 'ja') {
    m.push({ art: 'material', bezeichnung: `${w.bauartName}-Wärmepumpe ${w.nenn} kW${w.heizstab ? `, Heizstab ${w.heizstab} kW` : ''}`, einheit: 'Stk.', menge: 1 });
    m.push({ art: 'material', bezeichnung: `Warmwasserspeicher ${w.wwSpeicher} l für Wärmepumpe`, einheit: 'Stk.', menge: 1 });
    m.push({ art: 'material', bezeichnung: `Pufferspeicher ${w.puffer} l`, einheit: 'Stk.', menge: 1 });
    if (e.bauart !== 'sole') m.push({ art: 'material', bezeichnung: 'Fundament/Bodenkonsole mit Schwingungsdämpfern für Außengerät', einheit: 'Stk.', menge: 1 });
  }
  const L = Math.ceil(e.leitungLaenge * 1.1);
  m.push({ art: 'material', bezeichnung: `NYM-J 5×${de(w.elektro.qV)} mm² Zuleitung Verdichter`, einheit: 'm', menge: L });
  if (w.elektro.heizstab) m.push({ art: 'material', bezeichnung: `NYM-J 5×${de(w.elektro.qS)} mm² Zuleitung Heizstab`, einheit: 'm', menge: L });
  m.push({ art: 'material', bezeichnung: 'J-Y(St)Y 2×2×0,8 Steuerleitung (EVU/§ 14a, Fühler)', einheit: 'm', menge: L });
  m.push({ art: 'material', bezeichnung: `Leitungsschutzschalter 3-polig C${w.elektro.sichV} Verdichter`, einheit: 'Stk.', menge: 1 });
  if (w.elektro.heizstab) m.push({ art: 'material', bezeichnung: `Leitungsschutzschalter 3-polig B${w.elektro.sichS} Heizstab`, einheit: 'Stk.', menge: 1 });
  m.push({ art: 'material', bezeichnung: 'Fehlerstromschutzschalter 4-polig 40 A 30 mA (Typ nach Herstellerangabe)', einheit: 'Stk.', menge: 1 });
  m.push({ art: 'material', bezeichnung: 'Steuerbare Verbrauchseinrichtung: Koppelrelais/Anschluss Steuerbox (§ 14a)', einheit: 'Stk.', menge: 1 });
  if (e.zaehler === 'eigen') m.push({ art: 'material', bezeichnung: 'Zählerplatz für Wärmepumpenzähler (Erweiterung Zählerschrank)', einheit: 'Stk.', menge: 1 });
  m.push({ art: 'arbeit', bezeichnung: 'Elektroanschluss Wärmepumpe: Zuleitungen, Absicherung, Steuerleitungen, Anschluss Steuerbox, Prüfung', einheit: 'Std.', menge: Math.round((4 + e.leitungLaenge / 10 + (w.elektro.heizstab ? 1 : 0) + (e.zaehler === 'eigen' ? 2 : 0)) * 2) / 2 });
  return m;
}

/** Angebotspositionen (frühere ersetzen, vor einem Nachlass). */
export function mitWpPositionen(positionen = [], w, { preise = {}, stundensatz = 0, id = (i) => `wp${i}` } = {}) {
  const neu = wpMaterial(w).map((x, i) => ({ id: id(i), ...x, beschreibung: 'Wärmepumpenplanung', einzelpreis: x.art === 'arbeit' ? Number(stundensatz) || 0 : Number(preise[x.bezeichnung]) || 0, quelle: 'Wärmepumpenplaner', wpAus: true }));
  const rest = positionen.filter((p) => !p.wpAus);
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...neu] : [...rest.slice(0, nl), ...neu, ...rest.slice(nl)];
}

/** Verbraucher in die Leistungsbilanz-Eingabe setzen (ersetzt gleiche id). */
export function mitVerbraucher(lbilEingabe = {}, v) {
  const liste = (lbilEingabe.verbraucher || []).filter((x) => x.id !== v.id);
  return { wohnungen: 1, hak: 63, ...lbilEingabe, verbraucher: v.kw > 0 ? [...liste, v] : liste };
}

/** Werte für das Inbetriebnahmeprotokoll. */
export function wpProtokollWerte(w) {
  return { 'anlage.bauart': w.bauartName, 'anlage.leistung': String(w.nenn), 'anlage.speicher': `${w.puffer} / ${w.wwSpeicher}` };
}
