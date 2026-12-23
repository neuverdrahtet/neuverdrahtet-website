// Protokoll-Vorlagen für alle Gewerke (Inbetriebnahme, Untergrundprüfung,
// Abnahme, Aufmaß, Begehung, Übergabe, Qualitätskontrolle). Reine Logik ohne
// DOM: Vorlagen, Bewertung, Berechnungen, neues Protokoll.
//
// Grenzwerte sind übliche Richtwerte aus Merkblättern und Normen; maßgeblich
// sind Herstellerangaben und das Urteil der Fachkraft. Jede Vorlage besteht aus
// Abschnitten:
//   felder  – Eingabefelder (text, zahl mit Einheit/min/max, datum, auswahl, lang)
//   check   – Prüfpunkte mit i. O. / Mangel / entfällt
//   tabelle – Zeilen mit Spalten, optional berechnete Spalten und Summen

import { zahl } from './pruefung.js';

export const ZUSTAND = { ok: 'i. O.', mangel: 'Mangel', entfaellt: 'entfällt' };
const fmt = (n, stellen = 2) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: stellen }).format(n);
const r2 = (n) => Math.round(n * 100) / 100;

/** Treibhauspotenzial (GWP) gängiger Kältemittel nach F-Gase-Verordnung. */
export const KAELTEMITTEL = { R32: 675, R290: 3, R410A: 2088, R407C: 1774, R134a: 1430, R454B: 466, R513A: 631, R744: 1, R1234yf: 4, R1234ze: 7 };

/** CO₂-Äquivalent in Tonnen und Hinweis zur Dichtheitskontrolle. */
export function co2Aequivalent(kaeltemittel, fuellmengeKg, { hermetisch = false } = {}) {
  const gwp = KAELTEMITTEL[kaeltemittel];
  const kg = zahl(fuellmengeKg);
  if (!gwp || kg === null) return null;
  const t = (gwp * kg) / 1000;
  const schwelle = hermetisch ? 10 : 5;
  const pflicht = t >= schwelle;
  // Dichtheitskontrolle ohne Leckage-Erkennungssystem; mit System doppelt so lang
  const intervall = pflicht ? (t >= 500 ? 3 : t >= 50 ? 6 : 12) : null;
  return { t: Math.round(t * 1000) / 1000, gwp, pflicht, schwelle, intervall };
}

/** Hinweistext zur Dichtheitskontrolle nach F-Gase-Verordnung. */
export function dichtheitsHinweis(co2) {
  if (!co2) return '';
  return co2.pflicht
    ? `Ab ${co2.schwelle} t CO₂-Äq.: Dichtheitskontrolle nach F-Gase-Verordnung mindestens alle ${co2.intervall} Monate (mit Leckage-Erkennungssystem alle ${co2.intervall * 2} Monate)`
    : `Unter ${co2.schwelle} t CO₂-Äq.: keine Pflicht zur regelmäßigen Dichtheitskontrolle`;
}

/** Belegreife (CM-%) für Estriche: Richtwerte. */
export function cmGrenze(estrich, beheizt, { fliesen = false } = {}) {
  if (/^CA|Calcium|Anhydrit/i.test(estrich || '')) return beheizt ? 0.3 : 0.5;
  if (/^CT|Zement/i.test(estrich || '')) return beheizt && !fliesen ? 1.8 : 2.0;
  return null;
}

const ja = (v) => v === 'ja';
const ESTRICHE = ['Zementestrich (CT)', 'Calciumsulfatestrich (CA)', 'Calciumsulfat-Fließestrich (CAF)', 'Gussasphalt (AS)', 'Trockenestrich', 'Holz/Spanplatte', 'Bestandsbelag'];
const JN = ['', 'ja', 'nein'];

export const VORLAGEN = [
  // ------------------------------------------------------------------ SHK / Kälte
  {
    id: 'waermepumpe', gewerk: 'Heizung / Wärmepumpe', titel: 'Inbetriebnahmeprotokoll Wärmepumpe',
    reihe: 'waermepumpe', objekt: ['anlage.hersteller', 'anlage.typ'],
    wiederkehr: { monate: 12, vorlage: 'waermepumpe-wartung', label: 'Wartung Wärmepumpe' },
    unterschriften: [['firma', 'Fachbetrieb'], ['kunde', 'Betreiber / Auftraggeber']],
    abschnitte: [
      { k: 'anlage', titel: 'Anlage', typ: 'felder', felder: [
        { k: 'bauart', l: 'Bauart', typ: 'auswahl', optionen: ['Luft/Wasser (Monoblock)', 'Luft/Wasser (Split)', 'Sole/Wasser', 'Wasser/Wasser', 'Luft/Luft'] },
        { k: 'hersteller', l: 'Hersteller' }, { k: 'typ', l: 'Typ / Modell' }, { k: 'seriennr', l: 'Serien-Nr.' },
        { k: 'leistung', l: 'Heizleistung', typ: 'zahl', einheit: 'kW' },
        { k: 'kaeltemittel', l: 'Kältemittel', typ: 'auswahl', optionen: ['', ...Object.keys(KAELTEMITTEL)] },
        { k: 'fuellmenge', l: 'Füllmenge', typ: 'zahl', einheit: 'kg' },
        { k: 'hermetisch', l: 'Hermetisch geschlossen', typ: 'auswahl', optionen: JN },
        { k: 'speicher', l: 'Speicher (Puffer / Warmwasser)', einheit: 'l' },
      ] },
      { k: 'pruefung', titel: 'Prüfung vor Inbetriebnahme', typ: 'check', punkte: [
        ['aufstellung', 'Aufstellung nach Herstellerangabe (Abstände, Fundament, Schallschutz)'],
        ['kondensat', 'Kondensatablauf frostfrei geführt'],
        ['hydraulik', 'Hydraulik gespült, befüllt und entlüftet'],
        ['wasser', 'Füllwasser nach VDI 2035 (Härte, Leitfähigkeit) dokumentiert'],
        ['sicherheit', 'Sicherheitsventil, Ausdehnungsgefäß und Vordruck geprüft'],
        ['elektro', 'Elektroanschluss, Absicherung und Steuerleitungen'],
        ['evu', 'EVU-Sperre / Steuerbare Verbrauchseinrichtung angeschlossen'],
        ['daemmung', 'Leitungen gedämmt (außen UV-beständig)'],
        ['dichtheit', 'Kältekreis dicht (bei Split: Druckprobe und Vakuum)'],
      ] },
      { k: 'werte', titel: 'Messwerte bei Inbetriebnahme', typ: 'felder', felder: [
        { k: 'druck', l: 'Anlagendruck', typ: 'zahl', einheit: 'bar', min: 1, max: 3 },
        { k: 'vorlauf', l: 'Vorlauftemperatur', typ: 'zahl', einheit: '°C', max: 60 },
        { k: 'ruecklauf', l: 'Rücklauftemperatur', typ: 'zahl', einheit: '°C' },
        { k: 'volumenstrom', l: 'Volumenstrom', typ: 'zahl', einheit: 'l/h' },
        { k: 'aussen', l: 'Außentemperatur', typ: 'zahl', einheit: '°C' },
        { k: 'warmwasser', l: 'Warmwasser-Solltemperatur', typ: 'zahl', einheit: '°C' },
        { k: 'heizkurve', l: 'Heizkurve / Einstellung' },
      ] },
      { k: 'uebergabe', titel: 'Übergabe', typ: 'check', punkte: [
        ['einweisung', 'Betreiber eingewiesen (Bedienung, Störungen, Wartung)'],
        ['unterlagen', 'Unterlagen übergeben (Anleitung, Protokoll, Hydraulikschema)'],
        ['legionellen', 'Legionellenschutz / Warmwasserprogramm erklärt'],
      ] },
    ],
    berechne(w) {
      const werte = [];
      const meldungen = [];
      const vl = zahl(w['werte.vorlauf']);
      const rl = zahl(w['werte.ruecklauf']);
      if (vl !== null && rl !== null) {
        const sp = vl - rl;
        werte.push({ l: 'Spreizung', wert: `${fmt(sp, 1)} K` });
        if (sp < 3 || sp > 10) meldungen.push({ art: 'hinweis', text: `Spreizung ${fmt(sp, 1)} K ungewöhnlich (üblich 5–8 K) – Volumenstrom prüfen` });
      }
      const co2 = co2Aequivalent(w['anlage.kaeltemittel'], w['anlage.fuellmenge'], { hermetisch: ja(w['anlage.hermetisch']) });
      if (co2) {
        werte.push({ l: 'CO₂-Äquivalent', wert: `${fmt(co2.t, 3)} t (GWP ${co2.gwp})` });
        meldungen.push({ art: 'hinweis', text: dichtheitsHinweis(co2) });
      }
      return { werte, meldungen };
    },
  },
  {
    id: 'klima', gewerk: 'Klima / Kälte', titel: 'Inbetriebnahme- und Dichtheitsprotokoll Klimaanlage',
    reihe: 'klima', objekt: ['anlage.hersteller', 'anlage.aussen'],
    wiederkehr: { monate: 12, vorlage: 'klima-wartung', label: 'Wartung Klimaanlage' },
    unterschriften: [['firma', 'Sachkundige Person (Kat. I)'], ['kunde', 'Betreiber / Auftraggeber']],
    abschnitte: [
      { k: 'anlage', titel: 'Anlage', typ: 'felder', felder: [
        { k: 'art', l: 'Art', typ: 'auswahl', optionen: ['Split', 'Multi-Split', 'VRF/VRV', 'Monoblock', 'Kaltwassersatz'] },
        { k: 'hersteller', l: 'Hersteller' }, { k: 'aussen', l: 'Außengerät (Typ / Serien-Nr.)' }, { k: 'innen', l: 'Innengerät(e) (Typ / Raum)', typ: 'lang' },
        { k: 'leistung', l: 'Kälteleistung', typ: 'zahl', einheit: 'kW' },
        { k: 'kaeltemittel', l: 'Kältemittel', typ: 'auswahl', optionen: ['', ...Object.keys(KAELTEMITTEL)] },
        { k: 'fuellmenge', l: 'Füllmenge ab Werk', typ: 'zahl', einheit: 'kg' },
        { k: 'nachfuell', l: 'Nachgefüllt', typ: 'zahl', einheit: 'kg' },
        { k: 'leitung', l: 'Leitungslänge (einfach)', typ: 'zahl', einheit: 'm' },
        { k: 'zertifikat', l: 'Sachkunde-/Betriebszertifikat Nr.' },
      ] },
      { k: 'dicht', titel: 'Druckprobe und Evakuierung', typ: 'felder', felder: [
        { k: 'pruefdruck', l: 'Prüfdruck Stickstoff', typ: 'zahl', einheit: 'bar' },
        { k: 'haltezeit', l: 'Haltezeit', typ: 'zahl', einheit: 'min' },
        { k: 'druckabfall', l: 'Druckabfall', typ: 'zahl', einheit: 'bar', max: 0 },
        { k: 'vakuum', l: 'Endvakuum', typ: 'zahl', einheit: 'mbar' },
        { k: 'vakuumzeit', l: 'Evakuierzeit', typ: 'zahl', einheit: 'min' },
      ] },
      { k: 'pruefung', titel: 'Prüfung', typ: 'check', punkte: [
        ['montage', 'Geräte fest montiert, Abstände nach Herstellerangabe'],
        ['boerdel', 'Bördel-/Lötverbindungen fachgerecht, Lecksuche ohne Befund'],
        ['kondensat', 'Kondensatablauf mit Gefälle, Pumpe geprüft'],
        ['daemmung', 'Kältemittelleitungen gedämmt'],
        ['elektro', 'Elektroanschluss und Absicherung'],
        ['funktion', 'Funktion Kühlen / Heizen, Fernbedienung'],
        ['kennzeichnung', 'Kennzeichnung (Kältemittel, Füllmenge, CO₂-Äq.) angebracht'],
        ['einweisung', 'Betreiber eingewiesen, Wartungsintervall erklärt'],
      ] },
      { k: 'werte', titel: 'Messwerte', typ: 'felder', felder: [
        { k: 'ausblas', l: 'Ausblastemperatur Kühlen', typ: 'zahl', einheit: '°C' },
        { k: 'raum', l: 'Raumtemperatur', typ: 'zahl', einheit: '°C' },
        { k: 'nd', l: 'Niederdruck', typ: 'zahl', einheit: 'bar' },
        { k: 'hd', l: 'Hochdruck', typ: 'zahl', einheit: 'bar' },
        { k: 'ueberhitzung', l: 'Überhitzung', typ: 'zahl', einheit: 'K' },
        { k: 'unterkuehlung', l: 'Unterkühlung', typ: 'zahl', einheit: 'K' },
      ] },
    ],
    berechne(w) {
      const werte = [];
      const meldungen = [];
      const kg = (zahl(w['anlage.fuellmenge']) || 0) + (zahl(w['anlage.nachfuell']) || 0);
      const co2 = kg ? co2Aequivalent(w['anlage.kaeltemittel'], kg) : null;
      if (co2) {
        werte.push({ l: 'Gesamtfüllmenge', wert: `${fmt(kg, 3)} kg` }, { l: 'CO₂-Äquivalent', wert: `${fmt(co2.t, 3)} t (GWP ${co2.gwp})` });
        meldungen.push({ art: 'hinweis', text: dichtheitsHinweis(co2) });
      }
      const raum = zahl(w['werte.raum']);
      const aus = zahl(w['werte.ausblas']);
      if (raum !== null && aus !== null) werte.push({ l: 'Temperaturdifferenz', wert: `${fmt(raum - aus, 1)} K` });
      return { werte, meldungen };
    },
  },
  {
    id: 'erdung', gewerk: 'Elektro', titel: 'Dokumentation Erdungsanlage (DIN 18014)',
    reihe: 'erdung', objekt: ['anlage.art'],
    unterschriften: [['firma', 'Elektrofachkraft'], ['kunde', 'Bauherr / Bauleitung']],
    abschnitte: [
      { k: 'anlage', titel: 'Anlage', typ: 'felder', felder: [
        { k: 'art', l: 'Ausführung', typ: 'auswahl', optionen: ['Fundamenterder', 'Ringerder mit Funktionspotentialausgleichsleiter'] },
        { k: 'material', l: 'Werkstoff', typ: 'auswahl', optionen: ['Bandstahl verzinkt 30 × 3,5 mm', 'Rundstahl verzinkt Ø 10 mm', 'Edelstahl V4A Ø 10 mm', 'Edelstahl V4A 30 × 3,5 mm'] },
        { k: 'umfang', l: 'Gebäudeumfang', typ: 'zahl', einheit: 'm' },
        { k: 'maschen', l: 'Maschen (Anzahl, max. 20 × 20 m)' },
        { k: 'fahnen', l: 'Anschlussfahnen', typ: 'zahl' },
        { k: 'betoniert', l: 'Betoniert am', typ: 'datum' },
      ] },
      { k: 'pruefung', titel: 'Prüfung vor dem Betonieren', typ: 'check', punkte: [
        ['ring', 'Geschlossener Ring, Maschenweite höchstens 20 × 20 m'],
        ['beton', 'Erder allseitig mindestens 5 cm von Beton umschlossen bzw. Ringerder außerhalb der Dämmung/Abdichtung'],
        ['bewehrung', 'Verbindung mit der Bewehrung etwa alle 2 m'],
        ['verbinder', 'Verbindungen mit zugelassenen Klemmen bzw. Schweißverbindungen'],
        ['fahnen', 'Anschlussfahnen gekennzeichnet, ausreichend lang, Austritt gegen Korrosion geschützt'],
        ['ringverbindung', 'Ringerder und Funktionspotentialausgleichsleiter mindestens alle 20 m verbunden (falls vorhanden)'],
        ['fotos', 'Fotodokumentation aller Teile vor dem Betonieren'],
        ['pa', 'Anschluss an Haupterdungsschiene, Schutzpotentialausgleich'],
      ] },
      { k: 'durchgang', titel: 'Durchgangsmessung zwischen den Anschlussfahnen', typ: 'tabelle', spalten: [
        { k: 'von', l: 'Von' }, { k: 'bis', l: 'Bis' }, { k: 'ohm', l: 'Widerstand', typ: 'zahl', einheit: 'Ω' },
      ], vorgabe: [{ von: 'Haupterdungsschiene', bis: 'Fahne 1' }] },
      { k: 'werte', titel: 'Messungen', typ: 'felder', felder: [
        { k: 'ra', l: 'Erdungswiderstand (falls gemessen)', typ: 'zahl', einheit: 'Ω' },
        { k: 'geraet', l: 'Messgerät' },
      ] },
    ],
    berechne(w, tab) {
      const z = (tab.durchgang || []).map((x) => zahl(x.ohm)).filter((n) => n !== null);
      if (!z.length) return { werte: [], meldungen: [] };
      const max = Math.max(...z);
      const meldungen = max > 0.2 ? [{ art: 'mangel', text: `Durchgangswiderstand bis ${fmt(max, 3)} Ω – Richtwert höchstens 0,2 Ω` }] : [];
      return { werte: [{ l: 'Größter Durchgangswiderstand', wert: `${fmt(max, 3)} Ω (${z.length} Messungen)` }], meldungen };
    },
  },
  {
    id: 'altbau', gewerk: 'Elektro', titel: 'Begehungsbericht Elektroinstallation (Altbau)',
    reihe: 'altbau', objekt: ['kopf.baujahr'],
    unterschriften: [['firma', 'Elektrofachkraft'], ['kunde', 'Eigentümer / Auftraggeber']],
    abschnitte: [
      { k: 'kopf', titel: 'Objekt', typ: 'felder', felder: [
        { k: 'baujahr', l: 'Baujahr der Installation' }, { k: 'netz', l: 'Netzsystem', typ: 'auswahl', optionen: ['', 'TN-C', 'TN-C-S', 'TN-S', 'TT'] },
        { k: 'teilnehmer', l: 'Teilnehmer' },
      ] },
      { k: 'befunde', titel: 'Befunde', typ: 'tabelle', spalten: [
        { k: 'befund', l: 'Befund' }, { k: 'dringlichkeit', l: 'Dringlichkeit', typ: 'auswahl', optionen: ['Sofort', 'Bald', 'Empfohlen'] },
        { k: 'ort', l: 'Ort' }, { k: 'zustand', l: 'Bewertung', typ: 'zustand' }, { k: 'bemerkung', l: 'Bemerkung' },
      ] },
      { k: 'empfehlung', titel: 'Empfehlung', typ: 'felder', felder: [
        { k: 'text', l: 'Empfehlung an den Eigentümer', typ: 'lang' },
      ] },
    ],
    berechne(w, tab) {
      const z = (tab.befunde || []).filter((x) => x.befund);
      const sofort = z.filter((x) => x.dringlichkeit === 'Sofort').length;
      return { werte: z.length ? [{ l: 'Befunde', wert: `${z.length}${sofort ? `, davon ${sofort} sofort` : ''}` }] : [], meldungen: sofort ? [{ art: 'hinweis', text: `${sofort} Befund${sofort === 1 ? '' : 'e'} mit Gefahr – Abhilfe sofort empfohlen.` }] : [] };
    },
  },
  // ------------------------------------------------------------------ Bau / Ausbau
  {
    id: 'waermepumpe-wartung', gewerk: 'Heizung / Wärmepumpe', titel: 'Wartungsprotokoll Wärmepumpe',
    reihe: 'waermepumpe', objekt: ['anlage.hersteller', 'anlage.typ'],
    wiederkehr: { monate: 12, vorlage: 'waermepumpe-wartung', label: 'Wartung Wärmepumpe' },
    unterschriften: [['firma', 'Fachbetrieb'], ['kunde', 'Betreiber / Auftraggeber']],
    abschnitte: [
      { k: 'anlage', titel: 'Anlage', typ: 'felder', felder: [
        { k: 'bauart', l: 'Bauart', typ: 'auswahl', optionen: ['Luft/Wasser (Monoblock)', 'Luft/Wasser (Split)', 'Sole/Wasser', 'Wasser/Wasser', 'Luft/Luft'] },
        { k: 'hersteller', l: 'Hersteller' }, { k: 'typ', l: 'Typ / Modell' }, { k: 'seriennr', l: 'Serien-Nr.' },
        { k: 'kaeltemittel', l: 'Kältemittel', typ: 'auswahl', optionen: ['', ...Object.keys(KAELTEMITTEL)] },
        { k: 'fuellmenge', l: 'Füllmenge', typ: 'zahl', einheit: 'kg' },
        { k: 'hermetisch', l: 'Hermetisch geschlossen', typ: 'auswahl', optionen: JN },
      ] },
      { k: 'wartung', titel: 'Wartungsarbeiten', typ: 'check', punkte: [
        ['aussen', 'Außeneinheit / Verdampfer gereinigt, Lamellen frei'],
        ['kondensat', 'Kondensatablauf frei und frostfrei'],
        ['ventilator', 'Ventilator und Verdichter laufen ruhig'],
        ['elektro', 'Elektrische Anschlüsse und Klemmen geprüft'],
        ['mag', 'Ausdehnungsgefäß-Vordruck und Sicherheitsventil geprüft'],
        ['filter', 'Schmutzfänger / Filter gereinigt'],
        ['heizwasser', 'Heizwasser geprüft (pH-Wert, Leitfähigkeit)'],
        ['regelung', 'Regelung: Heizkurve, Zeitprogramme, Software geprüft'],
        ['fehler', 'Fehlerspeicher ausgelesen und bewertet'],
        ['warmwasser', 'Warmwasser: Legionellenschaltung / Schutzanode geprüft'],
        ['kaeltekreis', 'Kältekreis ohne Anzeichen von Undichtheit'],
      ] },
      { k: 'werte', titel: 'Messwerte', typ: 'felder', felder: [
        { k: 'druck', l: 'Anlagendruck', typ: 'zahl', einheit: 'bar', min: 1, max: 3 },
        { k: 'vordruck', l: 'Vordruck Ausdehnungsgefäß', typ: 'zahl', einheit: 'bar' },
        { k: 'vorlauf', l: 'Vorlauftemperatur', typ: 'zahl', einheit: '°C' },
        { k: 'ruecklauf', l: 'Rücklauftemperatur', typ: 'zahl', einheit: '°C' },
        { k: 'stunden', l: 'Betriebsstunden Verdichter', typ: 'zahl', einheit: 'h' },
        { k: 'starts', l: 'Verdichterstarts', typ: 'zahl' },
      ] },
      { k: 'empfehlung', titel: 'Empfehlung', typ: 'felder', felder: [
        { k: 'text', l: 'Empfohlene Maßnahmen / Ersatzteile', typ: 'lang' },
      ] },
    ],
    berechne(w) {
      const werte = [];
      const meldungen = [];
      const vl = zahl(w['werte.vorlauf']);
      const rl = zahl(w['werte.ruecklauf']);
      if (vl !== null && rl !== null) werte.push({ l: 'Spreizung', wert: `${fmt(vl - rl, 1)} K` });
      const h = zahl(w['werte.stunden']);
      const st = zahl(w['werte.starts']);
      if (h && st) {
        const proStunde = st / h;
        werte.push({ l: 'Starts je Betriebsstunde', wert: fmt(proStunde, 2) });
        if (proStunde > 3) meldungen.push({ art: 'hinweis', text: 'Viele Verdichterstarts (Takten) – Hydraulik, Pufferspeicher und Heizkurve prüfen' });
      }
      const co2 = co2Aequivalent(w['anlage.kaeltemittel'], w['anlage.fuellmenge'], { hermetisch: ja(w['anlage.hermetisch']) });
      if (co2) {
        werte.push({ l: 'CO₂-Äquivalent', wert: `${fmt(co2.t, 3)} t (GWP ${co2.gwp})` });
        meldungen.push({ art: 'hinweis', text: dichtheitsHinweis(co2) });
      }
      return { werte, meldungen };
    },
  },
  {
    id: 'klima-wartung', gewerk: 'Klima / Kälte', titel: 'Wartungs- und Dichtheitsprotokoll Klimaanlage',
    reihe: 'klima', objekt: ['anlage.hersteller', 'anlage.aussen'],
    wiederkehr: { monate: 12, vorlage: 'klima-wartung', label: 'Wartung Klimaanlage' },
    unterschriften: [['firma', 'Sachkundige Person (Kat. I)'], ['kunde', 'Betreiber / Auftraggeber']],
    abschnitte: [
      { k: 'anlage', titel: 'Anlage', typ: 'felder', felder: [
        { k: 'art', l: 'Art', typ: 'auswahl', optionen: ['Split', 'Multi-Split', 'VRF/VRV', 'Monoblock', 'Kaltwassersatz'] },
        { k: 'hersteller', l: 'Hersteller' }, { k: 'aussen', l: 'Außengerät (Typ / Serien-Nr.)' }, { k: 'innen', l: 'Innengerät(e) (Typ / Raum)', typ: 'lang' },
        { k: 'kaeltemittel', l: 'Kältemittel', typ: 'auswahl', optionen: ['', ...Object.keys(KAELTEMITTEL)] },
        { k: 'fuellmenge', l: 'Füllmenge ab Werk', typ: 'zahl', einheit: 'kg' },
        { k: 'nachfuell', l: 'Nachgefüllt (Inbetriebnahme)', typ: 'zahl', einheit: 'kg' },
        { k: 'les', l: 'Leckage-Erkennungssystem', typ: 'auswahl', optionen: JN },
        { k: 'zertifikat', l: 'Sachkunde-/Betriebszertifikat Nr.' },
      ] },
      { k: 'wartung', titel: 'Wartungsarbeiten', typ: 'check', punkte: [
        ['filter', 'Luftfilter Innengerät(e) gereinigt'],
        ['waermetauscher', 'Wärmetauscher innen gereinigt und desinfiziert'],
        ['kondensat', 'Kondensatwanne und -ablauf gereinigt, frei'],
        ['verfluessiger', 'Außengerät / Verflüssiger gereinigt'],
        ['ventilatoren', 'Ventilatoren und Lager geprüft'],
        ['daemmung', 'Dämmung der Kältemittelleitungen intakt'],
        ['elektro', 'Elektrische Anschlüsse geprüft'],
        ['funktion', 'Funktion Kühlen / Heizen, Fernbedienung'],
      ] },
      { k: 'dichtheit', titel: 'Dichtheitskontrolle', typ: 'check', punkte: [
        ['direkt', 'Direkte Messung (Lecksuchgerät / Schaum) ohne Befund'],
        ['verbindungen', 'Löt-, Bördel- und Ventilverbindungen geprüft'],
        ['les', 'Leckage-Erkennungssystem geprüft (falls vorhanden)'],
        ['kennzeichnung', 'Kennzeichnung vorhanden und lesbar'],
        ['logbuch', 'Eintrag in die Anlagenaufzeichnungen'],
      ] },
      { k: 'werte', titel: 'Messwerte', typ: 'felder', felder: [
        { k: 'ausblas', l: 'Ausblastemperatur Kühlen', typ: 'zahl', einheit: '°C' },
        { k: 'raum', l: 'Raumtemperatur', typ: 'zahl', einheit: '°C' },
        { k: 'nd', l: 'Niederdruck', typ: 'zahl', einheit: 'bar' },
        { k: 'hd', l: 'Hochdruck', typ: 'zahl', einheit: 'bar' },
        { k: 'nachgefuellt', l: 'Heute nachgefüllt', typ: 'zahl', einheit: 'kg', max: 0 },
      ] },
    ],
    berechne(w) {
      const werte = [];
      const meldungen = [];
      const kg = (zahl(w['anlage.fuellmenge']) || 0) + (zahl(w['anlage.nachfuell']) || 0);
      const co2 = kg ? co2Aequivalent(w['anlage.kaeltemittel'], kg) : null;
      if (co2) {
        werte.push({ l: 'CO₂-Äquivalent', wert: `${fmt(co2.t, 3)} t (GWP ${co2.gwp})` });
        const mitLes = ja(w['anlage.les']);
        meldungen.push({ art: 'hinweis', text: co2.pflicht ? `Nächste Dichtheitskontrolle spätestens in ${mitLes ? co2.intervall * 2 : co2.intervall} Monaten (F-Gase-Verordnung${mitLes ? ', mit Leckage-Erkennungssystem' : ''})` : dichtheitsHinweis(co2) });
      }
      const raum = zahl(w['werte.raum']);
      const aus = zahl(w['werte.ausblas']);
      if (raum !== null && aus !== null) werte.push({ l: 'Temperaturdifferenz', wert: `${fmt(raum - aus, 1)} K` });
      if ((zahl(w['werte.nachgefuellt']) || 0) > 0) meldungen.push({ art: 'hinweis', text: 'Kältemittel nachgefüllt: Undichtheit suchen, beheben und innerhalb eines Monats erneut kontrollieren' });
      return { werte, meldungen };
    },
  },
  {
    id: 'aufmass', gewerk: 'Alle Gewerke', titel: 'Raumaufmaß', ohneBewertung: true,
    unterschriften: [['firma', 'Auftragnehmer'], ['kunde', 'Auftraggeber']],
    abschnitte: [
      { k: 'kopf', titel: 'Allgemein', typ: 'felder', felder: [
        { k: 'gewerk', l: 'Gewerk / Leistung' }, { k: 'teilnehmer', l: 'Teilnehmer' },
      ] },
      { k: 'raeume', titel: 'Räume', typ: 'tabelle', spalten: [
        { k: 'raum', l: 'Raum' },
        { k: 'laenge', l: 'Länge', typ: 'zahl', einheit: 'm' },
        { k: 'breite', l: 'Breite', typ: 'zahl', einheit: 'm' },
        { k: 'hoehe', l: 'Höhe', typ: 'zahl', einheit: 'm' },
        { k: 'abzugWand', l: 'Abzug Wand (Türen/Fenster)', typ: 'zahl', einheit: 'm²' },
        { k: 'abzugBoden', l: 'Abzug Boden', typ: 'zahl', einheit: 'm²' },
      ], berechnet: [
        { k: 'boden', l: 'Boden/Decke', einheit: 'm²', formel: (z) => r2(Math.max(0, (zahl(z.laenge) || 0) * (zahl(z.breite) || 0) - (zahl(z.abzugBoden) || 0))), summe: true },
        { k: 'umfang', l: 'Umfang', einheit: 'm', formel: (z) => r2(2 * ((zahl(z.laenge) || 0) + (zahl(z.breite) || 0))), summe: true },
        { k: 'wand', l: 'Wand', einheit: 'm²', formel: (z) => r2(Math.max(0, 2 * ((zahl(z.laenge) || 0) + (zahl(z.breite) || 0)) * (zahl(z.hoehe) || 0) - (zahl(z.abzugWand) || 0))), summe: true },
      ] },
    ],
  },
  {
    id: 'abnahme', gewerk: 'Alle Gewerke', titel: 'Abnahmeprotokoll (ausführlich)',
    unterschriften: [['firma', 'Auftragnehmer'], ['kunde', 'Auftraggeber']],
    abschnitte: [
      { k: 'kopf', titel: 'Allgemein', typ: 'felder', felder: [
        { k: 'leistung', l: 'Abgenommene Leistung', typ: 'lang' },
        { k: 'vertrag', l: 'Vertrag / Auftrag vom' },
        { k: 'art', l: 'Art der Abnahme', typ: 'auswahl', optionen: ['Gesamtabnahme', 'Teilabnahme', 'Förmliche Abnahme (VOB/B § 12 Abs. 4)'] },
        { k: 'teilnehmer', l: 'Teilnehmer', typ: 'lang' },
      ] },
      { k: 'pruefung', titel: 'Begehung', typ: 'check', punkte: [
        ['vollstaendig', 'Leistung vollständig erbracht'],
        ['vertragsgemaess', 'Ausführung vertragsgemäß und nach anerkannten Regeln der Technik'],
        ['sauber', 'Baustelle geräumt und gereinigt'],
        ['unterlagen', 'Unterlagen übergeben (Pläne, Anleitungen, Nachweise)'],
        ['einweisung', 'Einweisung erfolgt'],
        ['schluessel', 'Schlüssel / Zugangsmittel übergeben'],
      ] },
      { k: 'maengel', titel: 'Mängel und Restarbeiten', typ: 'tabelle', spalten: [
        { k: 'text', l: 'Mangel / Restarbeit' }, { k: 'ort', l: 'Ort' }, { k: 'frist', l: 'Beseitigung bis', typ: 'datum' },
      ], mangelZeilen: true },
      { k: 'vorbehalte', titel: 'Vorbehalte und Fristen', typ: 'felder', felder: [
        { k: 'vertragsstrafe', l: 'Vorbehalt Vertragsstrafe', typ: 'auswahl', optionen: ['entfällt', 'vorbehalten', 'nicht vorbehalten'] },
        { k: 'gewaehrleistung', l: 'Gewährleistung bis', typ: 'datum' },
        { k: 'bemerkung', l: 'Weitere Vorbehalte / Bemerkungen', typ: 'lang' },
      ] },
    ],
  },
  {
    id: 'boden', gewerk: 'Bodenleger', titel: 'Untergrundprüfung Bodenbelag',
    unterschriften: [['firma', 'Bodenleger'], ['kunde', 'Auftraggeber / Bauleitung']],
    abschnitte: [
      { k: 'kopf', titel: 'Allgemein', typ: 'felder', felder: [
        { k: 'raeume', l: 'Räume / Bereich' },
        { k: 'belag', l: 'Vorgesehener Belag', typ: 'auswahl', optionen: ['Parkett', 'Laminat', 'Vinyl/Designbelag', 'Linoleum', 'Teppich', 'PVC', 'Kork'] },
        { k: 'estrich', l: 'Untergrund', typ: 'auswahl', optionen: ESTRICHE },
        { k: 'beheizt', l: 'Fußbodenheizung', typ: 'auswahl', optionen: JN },
        { k: 'aufheiz', l: 'Belegreifheizen protokolliert', typ: 'auswahl', optionen: JN },
      ] },
      { k: 'klima', titel: 'Raumklima und Feuchte', typ: 'felder', felder: [
        { k: 'cm', l: 'Restfeuchte (CM-Messung)', typ: 'zahl', einheit: 'CM-%' },
        { k: 'luft', l: 'Raumlufttemperatur', typ: 'zahl', einheit: '°C', min: 18 },
        { k: 'boden', l: 'Bodentemperatur', typ: 'zahl', einheit: '°C', min: 15 },
        { k: 'rf', l: 'Relative Luftfeuchte', typ: 'zahl', einheit: '%', max: 65 },
      ] },
      { k: 'pruefung', titel: 'Prüfung nach DIN 18365 / BEB', typ: 'check', punkte: [
        ['ebenheit', 'Ebenheit nach DIN 18202 (Richtlatte)'],
        ['festigkeit', 'Oberflächenfestigkeit (Gitterritzprobe)'],
        ['risse', 'Keine Risse / Risse verharzt'],
        ['sauber', 'Oberfläche sauber, frei von Trennmitteln'],
        ['randstreifen', 'Randdämmstreifen vorhanden'],
        ['fugen', 'Bewegungs- und Scheinfugen beachtet'],
        ['hoehe', 'Höhenlage zu angrenzenden Bauteilen passend'],
        ['messstellen', 'Messstellen bei Fußbodenheizung markiert'],
      ] },
      { k: 'ergebnis', titel: 'Ergebnis', typ: 'felder', felder: [
        { k: 'freigabe', l: 'Untergrund belegreif', typ: 'auswahl', optionen: ['', 'ja', 'nein – Bedenken angemeldet'] },
        { k: 'massnahmen', l: 'Erforderliche Vorarbeiten', typ: 'lang' },
      ] },
    ],
    berechne(w) {
      const meldungen = [];
      const werte = [];
      const g = cmGrenze(w['kopf.estrich'], ja(w['kopf.beheizt']));
      const cm = zahl(w['klima.cm']);
      if (g !== null) werte.push({ l: 'Belegreife bis', wert: `${fmt(g, 1)} CM-%` });
      if (g !== null && cm !== null && cm > g) meldungen.push({ art: 'mangel', text: `Restfeuchte ${fmt(cm)} CM-% über ${fmt(g, 1)} CM-% – nicht belegreif` });
      if (w['ergebnis.freigabe'] === 'nein – Bedenken angemeldet') meldungen.push({ art: 'mangel', text: 'Untergrund nicht belegreif – Bedenken angemeldet' });
      return { werte, meldungen };
    },
  },
  {
    id: 'fliesen', gewerk: 'Fliesenleger', titel: 'Untergrund- und Abdichtungsprotokoll Fliesen',
    unterschriften: [['firma', 'Fliesenleger'], ['kunde', 'Auftraggeber / Bauleitung']],
    abschnitte: [
      { k: 'kopf', titel: 'Allgemein', typ: 'felder', felder: [
        { k: 'raeume', l: 'Räume / Bereich' },
        { k: 'estrich', l: 'Untergrund', typ: 'auswahl', optionen: [...ESTRICHE, 'Gipskarton/Gipsfaser', 'Putz', 'Beton'] },
        { k: 'beheizt', l: 'Fußbodenheizung', typ: 'auswahl', optionen: JN },
        { k: 'wek', l: 'Wassereinwirkungsklasse (DIN 18534)', typ: 'auswahl', optionen: ['', 'W0-I (gering)', 'W1-I (mäßig)', 'W2-I (hoch)', 'W3-I (sehr hoch)'] },
        { k: 'abdichtung', l: 'Abdichtungsstoff (Produkt)' },
        { k: 'format', l: 'Fliesenformat / Material' },
      ] },
      { k: 'werte', titel: 'Messwerte', typ: 'felder', felder: [
        { k: 'cm', l: 'Restfeuchte (CM-Messung)', typ: 'zahl', einheit: 'CM-%' },
        { k: 'schicht', l: 'Trockenschichtdicke Abdichtung', typ: 'zahl', einheit: 'mm', min: 0.5 },
        { k: 'gefaelle', l: 'Gefälle zum Ablauf', typ: 'zahl', einheit: '%' },
        { k: 'temperatur', l: 'Untergrundtemperatur', typ: 'zahl', einheit: '°C', min: 5 },
      ] },
      { k: 'pruefung', titel: 'Prüfung', typ: 'check', punkte: [
        ['ebenheit', 'Ebenheit nach DIN 18202'],
        ['tragfaehig', 'Untergrund tragfähig, sauber, grundiert'],
        ['dichtband', 'Dichtbänder in Ecken und Anschlüssen eingebettet'],
        ['manschetten', 'Dichtmanschetten an Durchdringungen'],
        ['ablauf', 'Bodenablauf / Rinne mit Abdichtungsflansch eingebunden'],
        ['lagen', 'Abdichtung in zwei Lagen, deckend'],
        ['bewegung', 'Bewegungsfugen übernommen'],
        ['hohllagen', 'Klopfprobe ohne Hohllagen'],
        ['silikon', 'Anschlussfugen elastisch geschlossen (Wartungsfuge)'],
      ] },
    ],
    berechne(w) {
      const meldungen = [];
      const werte = [];
      const g = cmGrenze(w['kopf.estrich'], ja(w['kopf.beheizt']), { fliesen: true });
      const cm = zahl(w['werte.cm']);
      if (g !== null) werte.push({ l: 'Belegreife bis', wert: `${fmt(g, 1)} CM-%` });
      if (g !== null && cm !== null && cm > g) meldungen.push({ art: 'mangel', text: `Restfeuchte ${fmt(cm)} CM-% über ${fmt(g, 1)} CM-% – nicht belegreif` });
      const gef = zahl(w['werte.gefaelle']);
      if (gef !== null && gef > 0 && gef < 1) meldungen.push({ art: 'hinweis', text: `Gefälle ${fmt(gef, 1)} % – üblich sind mindestens 1 % (Dusche ≥ 1,5–2 %)` });
      return { werte, meldungen };
    },
  },
  {
    id: 'maler', gewerk: 'Maler', titel: 'Untergrundprüfung und Ausführung Maler',
    unterschriften: [['firma', 'Malerbetrieb'], ['kunde', 'Auftraggeber']],
    abschnitte: [
      { k: 'kopf', titel: 'Allgemein', typ: 'felder', felder: [
        { k: 'raeume', l: 'Räume / Flächen' },
        { k: 'untergrund', l: 'Untergrund', typ: 'auswahl', optionen: ['Putz', 'Gipskarton', 'Beton', 'Raufaser/Tapete', 'Altanstrich', 'Holz', 'Metall', 'Fassade'] },
        { k: 'qstufe', l: 'Qualitätsstufe Oberfläche', typ: 'auswahl', optionen: ['', 'Q1', 'Q2', 'Q3', 'Q4'] },
        { k: 'material', l: 'Material / Farbton' },
        { k: 'aufbau', l: 'Schichtaufbau (Grundierung, Zwischen-, Schlussanstrich)', typ: 'lang' },
      ] },
      { k: 'werte', titel: 'Bedingungen', typ: 'felder', felder: [
        { k: 'luft', l: 'Lufttemperatur', typ: 'zahl', einheit: '°C', min: 5 },
        { k: 'objekt', l: 'Untergrundtemperatur', typ: 'zahl', einheit: '°C', min: 5 },
        { k: 'rf', l: 'Relative Luftfeuchte', typ: 'zahl', einheit: '%', max: 80 },
        { k: 'feuchte', l: 'Untergrundfeuchte', typ: 'zahl', einheit: '%' },
      ] },
      { k: 'pruefung', titel: 'Untergrundprüfung (VOB/C DIN 18363)', typ: 'check', punkte: [
        ['tragfaehig', 'Tragfähig (Klebeband-/Gitterschnittprobe)'],
        ['kreide', 'Nicht kreidend (Wischprobe)'],
        ['saugfaehig', 'Saugfähigkeit gleichmäßig (Benetzungsprobe)'],
        ['trocken', 'Trocken, frei von Ausblühungen'],
        ['sauber', 'Sauber, fett- und staubfrei'],
        ['risse', 'Risse und Fehlstellen bearbeitet'],
        ['abdecken', 'Angrenzende Bauteile abgedeckt'],
      ] },
      { k: 'ausfuehrung', titel: 'Ausführung', typ: 'check', punkte: [
        ['deckend', 'Gleichmäßig deckend, ohne Ansätze'],
        ['kanten', 'Kanten und Anschlüsse sauber'],
        ['streiflicht', 'Prüfung im Streiflicht ohne Beanstandung'],
        ['reinigung', 'Räume gereinigt übergeben'],
      ] },
    ],
  },
  {
    id: 'trockenbau', gewerk: 'Trockenbau', titel: 'Prüfprotokoll Trockenbau',
    unterschriften: [['firma', 'Trockenbaubetrieb'], ['kunde', 'Auftraggeber / Bauleitung']],
    abschnitte: [
      { k: 'kopf', titel: 'Allgemein', typ: 'felder', felder: [
        { k: 'bauteil', l: 'Bauteil', typ: 'auswahl', optionen: ['Ständerwand', 'Vorsatzschale', 'Abgehängte Decke', 'Dachschräge', 'Installationswand', 'Trockenestrich'] },
        { k: 'raeume', l: 'Räume / Achsen' },
        { k: 'system', l: 'System (Hersteller / Systemnummer)' },
        { k: 'profil', l: 'Profile (z. B. CW 75)' },
        { k: 'beplankung', l: 'Beplankung (Plattentyp, Lagen)' },
        { k: 'brandschutz', l: 'Brandschutz', typ: 'auswahl', optionen: ['ohne', 'EI 30 / F30', 'EI 60 / F60', 'EI 90 / F90'] },
        { k: 'schall', l: 'Schallschutz (Rw)', typ: 'zahl', einheit: 'dB' },
        { k: 'qstufe', l: 'Verspachtelung', typ: 'auswahl', optionen: ['', 'Q1', 'Q2', 'Q3', 'Q4'] },
      ] },
      { k: 'werte', titel: 'Maße', typ: 'felder', felder: [
        { k: 'achse', l: 'Achsabstand Ständer', typ: 'zahl', einheit: 'cm', max: 62.5 },
        { k: 'schrauben', l: 'Schraubenabstand Decklage', typ: 'zahl', einheit: 'cm', max: 25 },
        { k: 'abhaenger', l: 'Abhängerabstand Decke', typ: 'zahl', einheit: 'cm' },
      ] },
      { k: 'pruefung', titel: 'Prüfung', typ: 'check', punkte: [
        ['anschluss', 'Anschlussdichtung an Boden, Decke und Wände'],
        ['daemmung', 'Dämmung vollflächig, ohne Fugen'],
        ['installation', 'Installationen vor dem Schließen abgenommen'],
        ['traeger', 'Tragständer / Traversen für Lasten (WC, Waschtisch, Hängeschränke)'],
        ['fugen', 'Plattenstöße versetzt, Fugen nach System'],
        ['bewegung', 'Bewegungsfugen übernommen'],
        ['revision', 'Revisionsöffnungen gesetzt'],
        ['ebenheit', 'Ebenheit nach DIN 18202'],
        ['kennzeichnung', 'Brandschutzwand gekennzeichnet / Nachweis vorhanden'],
      ] },
    ],
  },
  {
    id: 'bad', gewerk: 'Badsanierung', titel: 'Übergabeprotokoll Badsanierung',
    unterschriften: [['firma', 'Auftragnehmer'], ['kunde', 'Auftraggeber']],
    abschnitte: [
      { k: 'kopf', titel: 'Allgemein', typ: 'felder', felder: [
        { k: 'umfang', l: 'Leistungsumfang', typ: 'lang' },
        { k: 'gewerke', l: 'Beteiligte Gewerke' },
      ] },
      { k: 'druck', titel: 'Dichtheitsprüfung Trinkwasser (DIN EN 806-4 / ZVSHK-Merkblatt)', typ: 'felder', felder: [
        { k: 'medium', l: 'Prüfmedium', typ: 'auswahl', optionen: ['', 'Luft / Inertgas', 'Wasser'] },
        { k: 'pruefdruck', l: 'Prüfdruck', typ: 'zahl', einheit: 'bar' },
        { k: 'pruefzeit', l: 'Prüfzeit', typ: 'zahl', einheit: 'min' },
        { k: 'druckabfall', l: 'Druckabfall', typ: 'zahl', einheit: 'bar' },
        { k: 'zulaessig', l: 'Zulässiger Druckabfall', typ: 'zahl', einheit: 'bar' },
      ] },
      { k: 'pruefung', titel: 'Prüfung', typ: 'check', punkte: [
        ['abdichtung', 'Abdichtung nach DIN 18534 ausgeführt und dokumentiert'],
        ['abfluss', 'Abläufe frei, Gefälle, Geruchsverschlüsse gefüllt'],
        ['armaturen', 'Armaturen dicht, Temperaturbegrenzung eingestellt'],
        ['spuelung', 'WC-Spülung, Spülmenge eingestellt'],
        ['elektro', 'Elektro: Schutzbereiche beachtet, RCD vorhanden und geprüft'],
        ['lueftung', 'Lüftung / Ventilator funktioniert'],
        ['fugen', 'Silikonfugen geschlossen (Wartungsfugen)'],
        ['beschlaege', 'Duschabtrennung, Türen und Beschläge eingestellt'],
        ['sauber', 'Bad gereinigt, Schutzfolien entfernt'],
      ] },
      { k: 'uebergabe', titel: 'Übergabe', typ: 'check', punkte: [
        ['pflege', 'Pflege- und Wartungshinweise übergeben (Silikon, Armaturen, Abläufe)'],
        ['unterlagen', 'Anleitungen und Garantieunterlagen übergeben'],
        ['einweisung', 'Kunde eingewiesen'],
      ] },
    ],
    berechne(w) {
      const meldungen = [];
      const ab = zahl(w['druck.druckabfall']);
      const zu = zahl(w['druck.zulaessig']);
      if (ab !== null && zu !== null && ab > zu) meldungen.push({ art: 'mangel', text: `Druckabfall ${fmt(ab, 3)} bar über zulässigen ${fmt(zu, 3)} bar – Leitung undicht` });
      return { werte: [], meldungen };
    },
  },
  // ------------------------------------------------------------------ Gebäudedienste
  {
    id: 'hausmeister', gewerk: 'Hausmeister', titel: 'Kontrollgang Hausmeister',
    objekt: ['kopf.objekt'], wiederkehr: { monate: 1, label: 'Kontrollgang' },
    unterschriften: [['firma', 'Hausmeister'], ['kunde', 'Verwaltung / Eigentümer']],
    abschnitte: [
      { k: 'kopf', titel: 'Allgemein', typ: 'felder', felder: [
        { k: 'objekt', l: 'Objekt' }, { k: 'von', l: 'Beginn', typ: 'zeit' }, { k: 'bis', l: 'Ende', typ: 'zeit' },
      ] },
      { k: 'innen', titel: 'Innenbereich', typ: 'check', punkte: [
        ['treppenhaus', 'Treppenhaus und Flure (Sauberkeit, Stolperstellen)'],
        ['beleuchtung', 'Beleuchtung, Zeitschaltung, Bewegungsmelder'],
        ['notlicht', 'Sicherheits-/Notbeleuchtung'],
        ['tueren', 'Haus-, Keller- und Brandschutztüren (schließen selbständig)'],
        ['fluchtwege', 'Flucht- und Rettungswege frei'],
        ['feuerloescher', 'Feuerlöscher vorhanden, Prüfplakette gültig'],
        ['keller', 'Keller, Technikräume, Feuchtigkeit'],
        ['heizung', 'Heizung: Anlagendruck, Störmeldungen'],
        ['aufzug', 'Aufzug: Funktion, Notruf'],
      ] },
      { k: 'aussen', titel: 'Außenbereich', typ: 'check', punkte: [
        ['wege', 'Wege, Zufahrten, Parkplätze'],
        ['gruen', 'Grünanlagen, Bäume (Verkehrssicherheit)'],
        ['spielplatz', 'Spielplatz (Sichtkontrolle)'],
        ['muell', 'Müllplatz, Tonnen, Abholung'],
        ['dach', 'Dachrinnen, Fallrohre, Fassade (Sicht)'],
        ['winter', 'Winterdienst / Streumittel'],
      ] },
      { k: 'zaehler', titel: 'Zählerstände', typ: 'tabelle', spalten: [
        { k: 'art', l: 'Zähler', typ: 'auswahl', optionen: ['Strom', 'Gas', 'Wasser', 'Wärme', 'Allgemeinstrom'] }, { k: 'nr', l: 'Zähler-Nr.' }, { k: 'stand', l: 'Stand', typ: 'zahl' },
      ] },
      { k: 'maengel', titel: 'Festgestellte Mängel', typ: 'tabelle', spalten: [
        { k: 'text', l: 'Mangel' }, { k: 'ort', l: 'Ort' }, { k: 'prio', l: 'Dringlichkeit', typ: 'auswahl', optionen: ['normal', 'dringend', 'sofort'] }, { k: 'erledigt', l: 'Erledigt', typ: 'auswahl', optionen: ['', 'ja'] },
      ], mangelZeilen: true },
    ],
  },
  {
    id: 'objektbegehung', gewerk: 'Objektbetreuung', titel: 'Objektbegehung',
    objekt: ['kopf.objekt'], wiederkehr: { monate: 6, label: 'Objektbegehung' },
    unterschriften: [['firma', 'Objektbetreuer'], ['kunde', 'Eigentümer / Verwaltung']],
    abschnitte: [
      { k: 'kopf', titel: 'Allgemein', typ: 'felder', felder: [
        { k: 'objekt', l: 'Objekt' }, { k: 'anlass', l: 'Anlass', typ: 'auswahl', optionen: ['Regelbegehung', 'Jahresbegehung', 'Schadensaufnahme', 'Übernahme Objekt'] }, { k: 'teilnehmer', l: 'Teilnehmer' },
      ] },
      { k: 'pruefung', titel: 'Begehung', typ: 'check', punkte: [
        ['dach', 'Dach, Dachrinnen, Schornstein'],
        ['fassade', 'Fassade, Fenster, Balkone'],
        ['treppenhaus', 'Treppenhaus, Geländer, Handläufe'],
        ['technik', 'Haustechnik (Heizung, Wasser, Elektro, Lüftung)'],
        ['brandschutz', 'Brandschutz (Rauchmelder, Feuerlöscher, Türen, Fluchtwege)'],
        ['keller', 'Keller und Tiefgarage'],
        ['aussen', 'Außenanlagen, Beleuchtung, Verkehrssicherheit'],
        ['wartung', 'Wartungsverträge und Prüffristen aktuell'],
      ] },
      { k: 'maengel', titel: 'Feststellungen und Maßnahmen', typ: 'tabelle', spalten: [
        { k: 'text', l: 'Feststellung' }, { k: 'ort', l: 'Ort' }, { k: 'massnahme', l: 'Maßnahme' }, { k: 'zustaendig', l: 'Zuständig' }, { k: 'frist', l: 'Frist', typ: 'datum' },
      ], mangelZeilen: true },
    ],
  },
  {
    id: 'wohnungsuebergabe', gewerk: 'Objektbetreuung', titel: 'Wohnungsübergabeprotokoll',
    unterschriften: [['firma', 'Vermieter / Verwalter'], ['kunde', 'Mieter']],
    abschnitte: [
      { k: 'kopf', titel: 'Allgemein', typ: 'felder', felder: [
        { k: 'art', l: 'Übergabe', typ: 'auswahl', optionen: ['Einzug', 'Auszug', 'Vorabnahme'] },
        { k: 'wohnung', l: 'Wohnung (Lage, Nr.)' }, { k: 'mieter', l: 'Mieter' }, { k: 'neueAnschrift', l: 'Neue Anschrift (bei Auszug)' },
      ] },
      { k: 'raeume', titel: 'Räume', typ: 'tabelle', spalten: [
        { k: 'raum', l: 'Raum' }, { k: 'zustand', l: 'Zustand', typ: 'zustand' }, { k: 'bemerkung', l: 'Bemerkung (Wände, Boden, Fenster, Türen …)' },
      ], vorgabe: [{ raum: 'Flur' }, { raum: 'Wohnzimmer' }, { raum: 'Schlafzimmer' }, { raum: 'Küche' }, { raum: 'Bad' }, { raum: 'Balkon' }, { raum: 'Keller' }] },
      { k: 'zaehler', titel: 'Zählerstände', typ: 'tabelle', spalten: [
        { k: 'art', l: 'Zähler', typ: 'auswahl', optionen: ['Strom', 'Gas', 'Wasser kalt', 'Wasser warm', 'Heizkostenverteiler'] }, { k: 'nr', l: 'Zähler-Nr.' }, { k: 'stand', l: 'Stand', typ: 'zahl' },
      ] },
      { k: 'schluessel', titel: 'Schlüssel', typ: 'tabelle', spalten: [
        { k: 'art', l: 'Schlüssel', typ: 'auswahl', optionen: ['Haustür', 'Wohnungstür', 'Briefkasten', 'Keller', 'Garage', 'Sonstige'] }, { k: 'anzahl', l: 'Anzahl', typ: 'zahl' },
      ] },
      { k: 'vereinbarung', titel: 'Vereinbarungen', typ: 'felder', felder: [
        { k: 'text', l: 'Vereinbarungen (z. B. Schönheitsreparaturen, Fristen)', typ: 'lang' },
      ] },
    ],
  },
  {
    id: 'reinigung', gewerk: 'Gebäudereinigung', titel: 'Qualitätskontrolle Gebäudereinigung',
    objekt: ['kopf.objekt'], wiederkehr: { monate: 1, label: 'Qualitätskontrolle Reinigung' },
    unterschriften: [['firma', 'Objektleitung'], ['kunde', 'Auftraggeber']],
    abschnitte: [
      { k: 'kopf', titel: 'Allgemein', typ: 'felder', felder: [
        { k: 'objekt', l: 'Objekt' },
        { k: 'leistung', l: 'Leistung', typ: 'auswahl', optionen: ['Unterhaltsreinigung', 'Grundreinigung', 'Glasreinigung', 'Sonderreinigung', 'Treppenhausreinigung'] },
        { k: 'personal', l: 'Eingesetztes Personal' }, { k: 'von', l: 'Beginn', typ: 'zeit' }, { k: 'bis', l: 'Ende', typ: 'zeit' },
      ] },
      { k: 'bereiche', titel: 'Kontrolle der Bereiche', typ: 'tabelle', spalten: [
        { k: 'bereich', l: 'Bereich / Raum' }, { k: 'zustand', l: 'Ergebnis', typ: 'zustand' }, { k: 'bemerkung', l: 'Bemerkung' },
      ], vorgabe: [{ bereich: 'Eingang' }, { bereich: 'Büros' }, { bereich: 'Sanitär' }, { bereich: 'Küche / Teeküche' }, { bereich: 'Treppenhaus' }] },
      { k: 'material', titel: 'Verbrauchsmaterial', typ: 'check', punkte: [
        ['seife', 'Seife / Desinfektion aufgefüllt'], ['papier', 'Hand- und Toilettenpapier aufgefüllt'], ['muell', 'Abfallbehälter geleert, Beutel erneuert'],
      ] },
    ],
    berechne(w, tab) {
      const zeilen = (tab.bereiche || []).filter((z) => z.zustand === 'ok' || z.zustand === 'mangel');
      if (!zeilen.length) return { werte: [], meldungen: [] };
      const ok = zeilen.filter((z) => z.zustand === 'ok').length;
      return { werte: [{ l: 'Erfüllungsgrad', wert: `${Math.round((ok / zeilen.length) * 100)} % (${ok} von ${zeilen.length} Bereichen)` }], meldungen: [] };
    },
  },
];

// ---------------------------------------------------------------- eigene Vorlagen
// Eigene Vorlagen liegen im Betrieb (betrieb.eigeneProtokolle) und werden beim
// Laden hier registriert. Ein Protokoll aus einer eigenen Vorlage trägt eine
// Kopie der Vorlage (vorlageDef), damit spätere Änderungen alte Protokolle
// nicht verändern. Gelöschte Vorlagen bleiben lesbar, sind aber nicht mehr wählbar.
let EIGENE = [];

/** Registriert die eigenen Vorlagen des Betriebs. */
export function setzeEigeneVorlagen(liste) {
  EIGENE = (Array.isArray(liste) ? liste : []).filter((v) => v && v.id && Array.isArray(v.abschnitte)).map((v) => ({ ...v, eigen: true, gewerk: v.gewerk || 'Eigene Vorlagen' }));
}

/** Eigene Vorlagen (ohne gelöschte). */
export const eigeneVorlagen = () => EIGENE.filter((v) => !v.geloescht);

export const vorlage = (id) => VORLAGEN.find((v) => v.id === id) || EIGENE.find((v) => v.id === id) || null;

/** Vorlage eines Protokolls: eigene Kopie im Protokoll vor der Registry. */
export function vorlageVon(pr) {
  if (pr?.vorlageDef && Array.isArray(pr.vorlageDef.abschnitte)) return { ...pr.vorlageDef, eigen: true };
  return vorlage(pr?.vorlage);
}

const UMLAUTE = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
function schluesselAus(text, belegt) {
  const basis = String(text || '').toLowerCase().replace(/[äöüß]/g, (c) => UMLAUTE[c]).replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'feld';
  let k = basis;
  for (let i = 2; belegt.has(k); i++) k = `${basis}${i}`;
  belegt.add(k);
  return k;
}

const MARKER = { text: 'text', lang: 'lang', datum: 'datum', zeit: 'zeit', zahl: 'zahl', zustand: 'zustand' };
const ZAHL = String.raw`-?\d+(?:[.,]\d+)?`;

/**
 * Eine Zeile der Feldbeschreibung:
 *   „Bezeichnung“                 Textfeld
 *   „Bezeichnung (Einheit) 1-3“   Zahl mit Einheit, optional min-max, „min 1“ oder „max 0“
 *   „Bezeichnung: A / B / C“      Auswahl
 *   „Bezeichnung [datum]“         auch [zahl], [zeit], [lang] (mehrzeilig), [text], [zustand] (nur Tabelle)
 */
export function feldAusZeile(zeile) {
  let l = String(zeile || '').trim();
  if (!l) return null;
  const f = {};
  const marker = l.match(/\s*\[(\w+)\]\s*(.*)$/);
  if (marker && MARKER[marker[1].toLowerCase()]) {
    f.typ = MARKER[marker[1].toLowerCase()];
    const rest = marker[2];
    l = l.slice(0, marker.index).trim();
    if (f.typ === 'zahl') Object.assign(f, grenzen(rest));
  } else {
    const auswahl = l.match(/^([^:]+):\s*(.*\/.*)$/);
    const einheit = l.match(new RegExp(String.raw`^(.*)\s*\(([^\s,()]{1,8})\)\s*(.*)$`));
    if (einheit && !istEinheit(einheit[2])) einheit.length = 0;
    if (auswahl) {
      l = auswahl[1].trim();
      f.typ = 'auswahl';
      f.optionen = ['', ...auswahl[2].split('/').map((o) => o.trim()).filter(Boolean)];
    } else if (einheit?.length && (!einheit[3] || Object.keys(grenzen(einheit[3])).length)) {
      l = einheit[1].trim();
      f.typ = 'zahl';
      f.einheit = einheit[2];
      Object.assign(f, grenzen(einheit[3]));
    }
  }
  if (!l) return null;
  f.l = l.slice(0, 120);
  if (!f.typ || f.typ === 'text') delete f.typ;
  return f;
}

function grenzen(text) {
  const t = String(text || '').trim().replace(/,/g, '.');
  const n = (x) => Number(x);
  let m;
  if ((m = t.match(new RegExp(`^(${ZAHL.replace(/,/g, '')})\\s*(?:-|–|bis)\\s*(${ZAHL.replace(/,/g, '')})$`)))) return { min: n(m[1]), max: n(m[2]) };
  if ((m = t.match(new RegExp(`^(?:min|mind)\\.?\\s*(${ZAHL.replace(/,/g, '')})$`, 'i')))) return { min: n(m[1]) };
  if ((m = t.match(new RegExp(`^max\\.?\\s*(${ZAHL.replace(/,/g, '')})$`, 'i')))) return { max: n(m[1]) };
  return {};
}

/** Einheit: kurz (bis 5 Zeichen) oder mit Sonderzeichen (°C, l/h, m²); „(einfach)“ ist keine. */
const istEinheit = (e) => /^[^\s,()]{1,8}$/.test(e) && (e.length <= 5 || /[^A-Za-zÄÖÜäöüß]/.test(e));

const zahlText = (n) => String(n).replace('.', ',');

/** Feld als Zeile (Umkehrung von feldAusZeile). */
export function zeileAusFeld(f) {
  const range = f.min !== undefined && f.max !== undefined ? ` ${zahlText(f.min)}-${zahlText(f.max)}` : f.min !== undefined ? ` min ${zahlText(f.min)}` : f.max !== undefined ? ` max ${zahlText(f.max)}` : '';
  if (f.typ === 'zahl') return f.einheit && istEinheit(f.einheit) ? `${f.l} (${f.einheit})${range}` : `${f.l} [zahl]${range}`;
  if (f.typ === 'auswahl') return `${f.l}: ${(f.optionen || []).filter(Boolean).join(' / ')}`;
  if (f.typ && MARKER[f.typ]) return `${f.l} [${f.typ}]`;
  // Textfeld, das wie Zahl oder Auswahl aussähe, ausdrücklich markieren
  const roh = feldAusZeile(f.l);
  return roh && !roh.typ && roh.l === f.l ? f.l : `${f.l} [text]`;
}

const zeilen = (text) => String(text || '').split(/\r?\n/).map((z) => z.trim()).filter(Boolean);

/** Abschnittsarten im Editor. */
export const ABSCHNITT_ARTEN = [['check', 'Prüfpunkte'], ['felder', 'Eingabefelder'], ['tabelle', 'Tabelle'], ['maengel', 'Mängelliste']];

/**
 * Eigene Vorlage aus dem Editor-Modell. `alt` ist die bisherige Fassung:
 * Schlüssel gleich benannter Punkte und Felder bleiben erhalten.
 */
export function vorlageAusEditor(e, alt = null) {
  const titel = String(e.titel || '').trim();
  if (!titel) throw new Error('Bitte einen Namen für die Vorlage eingeben.');
  const abschnitteAlt = new Map((alt?.abschnitte || []).map((a) => [a.k, a]));
  const belegtA = new Set();
  const abschnitte = [];
  for (const ea of e.abschnitte || []) {
    const typ = ea.typ === 'maengel' ? 'tabelle' : ea.typ;
    if (!['check', 'felder', 'tabelle'].includes(typ)) continue;
    const at = String(ea.titel || '').trim() || (ea.typ === 'maengel' ? 'Mängel' : 'Abschnitt');
    const altA = ea.k && abschnitteAlt.get(ea.k)?.typ === typ ? abschnitteAlt.get(ea.k) : null;
    const k = ea.k && !belegtA.has(ea.k) && /^[a-z0-9]{1,24}$/.test(ea.k) ? (belegtA.add(ea.k), ea.k) : schluesselAus(at, belegtA);
    const belegt = new Set();
    const altKey = (l, liste) => {
      const t = liste.find((x) => x.l === l && !belegt.has(x.k));
      if (t) { belegt.add(t.k); return t.k; }
      return null;
    };
    if (ea.typ === 'maengel') {
      abschnitte.push({ k, titel: at, typ: 'tabelle', spalten: [
        { k: 'text', l: 'Mangel' }, { k: 'ort', l: 'Ort' }, { k: 'frist', l: 'Frist', typ: 'datum' }, { k: 'erledigt', l: 'Erledigt', typ: 'auswahl', optionen: ['', 'ja'] },
      ], mangelZeilen: true });
      continue;
    }
    if (typ === 'check') {
      const altP = (altA?.punkte || []).map(([pk, l]) => ({ k: pk, l }));
      const texte = zeilen(ea.text).map((t) => t.slice(0, 200));
      const punkte = texte.map((t) => [altKey(t, altP), t]);
      for (const p of punkte) if (!p[0]) p[0] = schluesselAus(p[1], belegt);
      if (punkte.length) abschnitte.push({ k, titel: at, typ, punkte });
      continue;
    }
    const liste = zeilen(ea.text).map(feldAusZeile).filter(Boolean).filter((f) => typ === 'tabelle' || f.typ !== 'zustand');
    const altF = typ === 'felder' ? altA?.felder || [] : altA?.spalten || [];
    for (const f of liste) f.k = altKey(f.l, altF);
    for (const f of liste) if (!f.k) f.k = schluesselAus(f.l, belegt);
    if (!liste.length) continue;
    const felder = liste.map(({ k: fk, ...rest }) => ({ k: fk, ...rest }));
    if (typ === 'felder') abschnitte.push({ k, titel: at, typ, felder });
    else {
      const erste = felder[0].k;
      const vorgabe = zeilen(ea.vorgabe).slice(0, 100).map((t) => ({ [erste]: t.slice(0, 200) }));
      abschnitte.push({ k, titel: at, typ, spalten: felder, ...(vorgabe.length ? { vorgabe } : {}) });
    }
  }
  if (!abschnitte.length) throw new Error('Die Vorlage braucht mindestens einen Abschnitt mit Inhalt.');
  const monate = Number(e.monate) || 0;
  const u1 = String(e.unterschrift1 || '').trim();
  const u2 = String(e.unterschrift2 || '').trim();
  return {
    id: alt?.id || e.id,
    titel: titel.slice(0, 120),
    gewerk: String(e.gewerk || '').trim().slice(0, 60) || 'Eigene Vorlagen',
    unterschriften: [['firma', (u1 || 'Auftragnehmer').slice(0, 60)], ['kunde', (u2 || 'Auftraggeber').slice(0, 60)]],
    ...(monate > 0 ? { wiederkehr: { monate, label: titel.slice(0, 120) } } : {}),
    abschnitte,
  };
}

/** Editor-Modell aus einer Vorlage (eigene bearbeiten oder mitgelieferte kopieren). */
export function editorAusVorlage(v, { kopie = false } = {}) {
  const u = new Map((v.unterschriften || []).map(([k, l]) => [k, l]));
  return {
    id: kopie ? '' : v.id,
    titel: kopie ? `${v.titel} (eigene)` : v.titel,
    gewerk: kopie ? v.gewerk : (v.gewerk === 'Eigene Vorlagen' ? '' : v.gewerk),
    unterschrift1: u.get('firma') ?? '',
    unterschrift2: u.get('kunde') ?? '',
    monate: v.wiederkehr?.monate || 0,
    abschnitte: v.abschnitte.map((a) => {
      if (a.typ === 'check') return { k: a.k, typ: 'check', titel: a.titel, text: a.punkte.map(([, t]) => t).join('\n') };
      if (a.typ === 'felder') return { k: a.k, typ: 'felder', titel: a.titel, text: a.felder.map(zeileAusFeld).join('\n') };
      if (a.mangelZeilen && a.spalten.some((s) => s.k === 'text')) return { k: a.k, typ: 'maengel', titel: a.titel, text: '' };
      const erste = a.spalten[0]?.k;
      return { k: a.k, typ: 'tabelle', titel: a.titel, text: a.spalten.map(zeileAusFeld).join('\n'), vorgabe: (a.vorgabe || []).map((z) => z[erste] || '').filter(Boolean).join('\n') };
    }),
  };
}


/** Vorlagen nach Gewerk gruppiert; passende Gewerke des Betriebs zuerst. */
export function vorlagenFuer(gewerke = []) {
  const passt = (v) => gewerke.some((g) => {
    const a = String(g).toLowerCase();
    const b = v.gewerk.toLowerCase();
    return b.includes(a.slice(0, 5)) || a.includes(b.split(/[ /]/)[0].slice(0, 5));
  });
  const gruppen = new Map();
  const eigene = eigeneVorlagen();
  if (eigene.length) gruppen.set('Eigene Vorlagen', [...eigene].sort((a, b) => a.titel.localeCompare(b.titel, 'de')));
  for (const v of [...VORLAGEN].sort((a, b) => (passt(b) ? 1 : 0) - (passt(a) ? 1 : 0))) {
    if (!gruppen.has(v.gewerk)) gruppen.set(v.gewerk, []);
    gruppen.get(v.gewerk).push(v);
  }
  return [...gruppen.entries()].map(([gewerk, liste]) => ({ gewerk, liste }));
}

/** Neues Protokoll; Tabellen mit Vorgabezeilen; mit `vorlageProtokoll` werden Kopfdaten übernommen. */
export function neuesProtokoll({ id, vorlageId, datum, uebernehmen = null, idFn }) {
  const v = vorlage(vorlageId);
  if (!v) throw new Error('Unbekannte Vorlage');
  const tabellen = {};
  for (const a of v.abschnitte) if (a.typ === 'tabelle') tabellen[a.k] = ((uebernehmen?.vorlage === vorlageId && uebernehmen.tabellen?.[a.k]) || a.vorgabe || []).slice(0, 100).map((z) => ({ ...z, id: idFn() }));
  const werte = {};
  const alt = uebernehmen && vorlageVon(uebernehmen);
  const passt = alt && (uebernehmen.vorlage === vorlageId || (v.reihe && alt.reihe === v.reihe));
  if (passt) {
    // Stammdaten übernehmen, keine Messwerte; bei eigenen Vorlagen nur Text und Auswahl
    const stamm = (a, f) => (v.eigen ? !f.typ || f.typ === 'auswahl' : !['werte', 'klima', 'druck', 'dicht', 'empfehlung'].includes(a.k));
    for (const a of v.abschnitte) if (a.typ === 'felder') for (const f of a.felder) if (stamm(a, f) && uebernehmen.werte?.[`${a.k}.${f.k}`]) werte[`${a.k}.${f.k}`] = uebernehmen.werte[`${a.k}.${f.k}`];
  }
  const wiederholung = passt && uebernehmen.wiederholung !== undefined ? Number(uebernehmen.wiederholung) || 0 : v.wiederkehr?.monate || 0;
  const pr = { id, vorlage: vorlageId, titel: v.titel, datum, werte, tabellen, bemerkung: '', abgeschlossen: false, unterschriften: {}, fotos: [], wiederholung };
  if (v.eigen) {
    const { eigen, geloescht, geaendert, ...def } = v;
    pr.vorlageDef = JSON.parse(JSON.stringify(def));
  }
  return pr;
}

/** Bewertung: Mängel und Hinweise aus Prüfpunkten, Grenzwerten, Tabellen und Berechnungen. */
export function bewerteProtokoll(pr) {
  const v = vorlageVon(pr);
  if (!v) return { maengel: [], hinweise: [], werte: [], summen: {}, ok: true, geprueft: 0, punkte: 0, bewertet: false };
  const w = pr.werte || {};
  const tab = pr.tabellen || {};
  const maengel = [];
  const hinweise = [];
  let geprueft = 0;
  let punkte = 0;
  const summen = {};
  for (const a of v.abschnitte) {
    if (a.typ === 'check') {
      for (const [k, t] of a.punkte) {
        punkte++;
        const z = w[`${a.k}.${k}`];
        if (z) geprueft++;
        if (z === 'mangel') maengel.push(`${a.titel}: ${t}`);
      }
    } else if (a.typ === 'felder') {
      for (const f of a.felder) {
        if (f.typ !== 'zahl') continue;
        const n = zahl(w[`${a.k}.${f.k}`]);
        if (n === null) continue;
        if (f.min !== undefined && n < f.min) maengel.push(`${f.l}: ${fmt(n)} ${f.einheit || ''} unter ${fmt(f.min)} ${f.einheit || ''}`.replace(/\s+/g, ' '));
        if (f.max !== undefined && n > f.max) maengel.push(`${f.l}: ${fmt(n)} ${f.einheit || ''} über ${fmt(f.max)} ${f.einheit || ''}`.replace(/\s+/g, ' '));
      }
    } else if (a.typ === 'tabelle') {
      const zeilen = tab[a.k] || [];
      for (const z of zeilen) {
        const name = z[a.spalten[0].k] || '';
        if (a.spalten.some((s) => s.typ === 'zustand' && z[s.k] === 'mangel')) maengel.push(`${a.titel}: ${name}${z.bemerkung ? ` – ${z.bemerkung}` : ''}`);
        if (a.mangelZeilen && z.text && z.erledigt !== 'ja') maengel.push(`${z.text}${z.ort ? ` (${z.ort})` : ''}${z.frist ? `, bis ${z.frist.split('-').reverse().join('.')}` : ''}`);
      }
      for (const b of a.berechnet || []) if (b.summe) summen[`${a.k}.${b.k}`] = r2(zeilen.reduce((s, z) => s + (b.formel(z) || 0), 0));
    }
  }
  const extra = v.berechne ? v.berechne(w, tab) : { werte: [], meldungen: [] };
  for (const m of extra.meldungen) (m.art === 'mangel' ? maengel : hinweise).push(m.text);
  return { maengel, hinweise, werte: extra.werte, summen, ok: maengel.length === 0, geprueft, punkte, bewertet: !v.ohneBewertung };
}

/**
 * Fotos eines Protokolls: Bezug ist '' (allgemein), 'w:<abschnitt>.<punkt>'
 * (Prüfpunkt oder Feld) oder 't:<tabelle>:<zeilenId>'.
 */
export function fotoBezugText(pr, bezug) {
  const v = vorlageVon(pr);
  if (!v || !bezug) return '';
  if (bezug.startsWith('w:')) {
    const [ak, pk] = bezug.slice(2).split('.');
    const a = v.abschnitte.find((x) => x.k === ak);
    if (!a) return '';
    const t = a.typ === 'check' ? a.punkte.find(([k]) => k === pk)?.[1] : a.felder?.find((f) => f.k === pk)?.l;
    return t ? `${a.titel}: ${t}` : a.titel;
  }
  if (bezug.startsWith('t:')) {
    const [, tk, zid] = bezug.split(':');
    const a = v.abschnitte.find((x) => x.k === tk);
    if (!a) return '';
    const zeilen = pr.tabellen?.[tk] || [];
    const i = zeilen.findIndex((z) => z.id === zid);
    if (i < 0) return a.titel;
    const name = String(zeilen[i][a.spalten[0].k] || zeilen[i].text || '').trim();
    return `${a.titel}: ${name || `Zeile ${i + 1}`}`;
  }
  return '';
}

/** Fotos in der Reihenfolge des Protokolls, fortlaufend nummeriert. */
export function fotosGeordnet(pr) {
  const v = vorlageVon(pr);
  const fotos = pr?.fotos || [];
  if (!v || !fotos.length) return [];
  const reihenfolge = new Map();
  let n = 0;
  for (const a of v.abschnitte) {
    if (a.typ === 'check') for (const [k] of a.punkte) reihenfolge.set(`w:${a.k}.${k}`, n++);
    else if (a.typ === 'felder') for (const f of a.felder) reihenfolge.set(`w:${a.k}.${f.k}`, n++);
    else {
      reihenfolge.set(`t:${a.k}`, n++);
      for (const z of pr.tabellen?.[a.k] || []) reihenfolge.set(`t:${a.k}:${z.id}`, n++);
    }
  }
  const rang = (b) => {
    if (!b) return n + 1;
    if (reihenfolge.has(b)) return reihenfolge.get(b);
    const tab = b.startsWith('t:') ? reihenfolge.get(b.split(':').slice(0, 2).join(':')) : undefined;
    return tab ?? n;
  };
  return fotos
    .map((f, i) => ({ f, i }))
    .sort((a, b) => rang(a.f.bezug) - rang(b.f.bezug) || a.i - b.i)
    .map(({ f }, i) => ({ ...f, nr: i + 1, bezugText: fotoBezugText(pr, f.bezug) }));
}

/** Monate für die Auswahl „Nächster Termin“. */
export const WIEDERHOLUNGEN = [[0, 'kein Folgetermin'], [1, 'monatlich'], [3, 'alle 3 Monate'], [6, 'alle 6 Monate'], [12, 'jährlich'], [24, 'alle 2 Jahre']];

function plusMonate(datum, monate) {
  const [j, mo, t] = String(datum || '').split('-').map(Number);
  if (!j || !mo || !t) return '';
  const ziel = new Date(Date.UTC(j, mo - 1 + Number(monate || 0), 1));
  const letzter = new Date(Date.UTC(ziel.getUTCFullYear(), ziel.getUTCMonth() + 1, 0)).getUTCDate();
  ziel.setUTCDate(Math.min(t, letzter));
  return ziel.toISOString().slice(0, 10);
}

/** Fälligkeit des Folgetermins (Wartung, Kontrollgang …) oder ''. */
export function naechsterProtokollTermin(pr) {
  const m = Number(pr?.wiederholung) || 0;
  return m > 0 ? plusMonate(pr.datum, m) : '';
}

/** Bezeichnung des Objekts / der Anlage aus den Stammdaten des Protokolls. */
export function protokollObjekt(pr) {
  const v = vorlageVon(pr);
  return (v?.objekt || []).map((k) => String(pr.werte?.[k] || '').trim()).filter(Boolean).join(' ');
}

/** Was als Nächstes ansteht: Bezeichnung und Vorlage des Folgeprotokolls. */
export function folgeVon(pr) {
  const v = vorlageVon(pr);
  if (!v) return null;
  const vid = v.wiederkehr?.vorlage || v.id;
  return { vorlage: vid, label: v.wiederkehr?.label || vorlage(vid)?.titel || v.titel };
}

/**
 * Fällige Folgetermine: je Kunde, Reihe (z. B. Wärmepumpe) und Objekt zählt
 * das neueste abgeschlossene Protokoll; ein offenes neueres zählt als begonnen.
 */
export function faelligeProtokolle(projekte, { heute, tage = 30 } = {}) {
  // geplant: Projekttermin mit folgeVon = Protokoll-ID (Wartung eingeplant)
  const g = new Date(`${heute}T12:00:00Z`);
  g.setUTCDate(g.getUTCDate() + tage);
  const bis = g.toISOString().slice(0, 10);
  const neueste = new Map();
  const begonnen = new Set();
  const schluessel = (p, pr) => {
    const v = vorlageVon(pr);
    return `${p.kundeId || p.id}|${v?.reihe || pr.vorlage}|${protokollObjekt(pr).toLowerCase()}`;
  };
  for (const p of projekte) {
    for (const pr of p.protokolle || []) {
      if (!vorlageVon(pr)) continue;
      const key = schluessel(p, pr);
      if (!pr.abgeschlossen) { begonnen.add(`${key}|${pr.datum}`); continue; }
      const alt = neueste.get(key);
      if (!alt || String(pr.datum) > String(alt.pr.datum)) neueste.set(key, { projekt: p, pr, key });
    }
  }
  const geplant = new Map();
  for (const p of projekte) for (const t of p.termine || []) if (t.folgeVon) geplant.set(t.folgeVon, { ...t, projektId: p.id });
  return [...neueste.values()]
    .map((x) => ({ ...x, naechste: naechsterProtokollTermin(x.pr), folge: folgeVon(x.pr), objekt: protokollObjekt(x.pr), geplant: geplant.get(x.pr.id) || null }))
    .filter((x) => x.naechste && x.naechste <= bis)
    .filter((x) => ![...begonnen].some((b) => b.startsWith(`${x.key}|`) && b.slice(x.key.length + 1) > String(x.pr.datum)))
    .map(({ key, ...x }) => ({ ...x, ueberfaellig: x.naechste < heute }))
    .sort((a, b) => a.naechste.localeCompare(b.naechste));
}

/** Vertragsintervall (vertraege.js) zu einem Folgetermin in Monaten. */
export function vertragsIntervall(monate) {
  return { 1: 'monatlich', 3: 'quartal', 6: 'halbjahr', 12: 'jaehrlich' }[Number(monate)] || 'jaehrlich';
}

/**
 * Mängel eines Protokolls einzeln, mit festem Schlüssel (für die Übernahme in
 * die Mängelliste des Projekts ohne Doppelte).
 */
export function protokollMaengel(pr) {
  const v = vorlageVon(pr);
  if (!v) return [];
  const w = pr.werte || {};
  const tab = pr.tabellen || {};
  const objekt = protokollObjekt(pr);
  const foto = (bezug) => (pr.fotos || []).find((f) => f.bezug === bezug)?.id || '';
  const liste = [];
  for (const a of v.abschnitte) {
    if (a.typ === 'check') {
      for (const [k, t] of a.punkte) if (w[`${a.k}.${k}`] === 'mangel') liste.push({ schluessel: `w:${a.k}.${k}`, text: `${t} – nicht in Ordnung`, ort: objekt || a.titel, frist: '', fotoId: foto(`w:${a.k}.${k}`) });
    } else if (a.typ === 'felder') {
      for (const f of a.felder) {
        if (f.typ !== 'zahl') continue;
        const n = zahl(w[`${a.k}.${f.k}`]);
        if (n === null) continue;
        const e = f.einheit ? ` ${f.einheit}` : '';
        if ((f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) {
          liste.push({ schluessel: `w:${a.k}.${f.k}`, text: `${f.l} ${fmt(n)}${e} (${f.min !== undefined && n < f.min ? `mind. ${fmt(f.min)}` : `max. ${fmt(f.max)}`}${e})`, ort: objekt || a.titel, frist: '', fotoId: foto(`w:${a.k}.${f.k}`) });
        }
      }
    } else if (a.typ === 'tabelle') {
      for (const z of tab[a.k] || []) {
        const bezug = `t:${a.k}:${z.id}`;
        const name = String(z[a.spalten[0].k] || '').trim();
        if (a.mangelZeilen) {
          if (String(z.text || '').trim() && z.erledigt !== 'ja') liste.push({ schluessel: bezug, text: String(z.text).trim(), ort: String(z.ort || '').trim() || objekt, frist: /^\d{4}-\d{2}-\d{2}$/.test(z.frist || '') ? z.frist : '', fotoId: foto(bezug) });
        } else if (a.spalten.some((s) => s.typ === 'zustand' && z[s.k] === 'mangel')) {
          liste.push({ schluessel: bezug, text: String(z.bemerkung || '').trim() || `${a.titel}: Mangel`, ort: [objekt, name].filter(Boolean).join(' · '), frist: '', fotoId: foto(bezug) });
        }
      }
    }
  }
  return liste;
}

/** Übernimmt Protokollmängel in projekt.maengel (Schema wie logik.mangel), ohne Doppelte. */
export function maengelUebernehmen(projekt, pr, { uidFn, frist = '', auswahl = null } = {}) {
  const vorhanden = new Set((projekt.maengel || []).map((m) => m.quelle).filter(Boolean));
  const neu = protokollMaengel(pr)
    .filter((m) => !vorhanden.has(`prot:${pr.id}:${m.schluessel}`))
    .filter((m) => !auswahl || auswahl.includes(m.schluessel))
    .map((m) => ({ id: uidFn(), text: m.text.slice(0, 300), ort: m.ort.slice(0, 120), frist: m.frist || frist || '', zustaendig: '', status: 'offen', erledigtAm: '', fotoId: m.fotoId || '', quelle: `prot:${pr.id}:${m.schluessel}` }));
  return { projekt: neu.length ? { ...projekt, maengel: [...(projekt.maengel || []), ...neu] } : projekt, neu };
}

/** Wie viele Protokollmängel noch nicht in der Mängelliste stehen. */
export function offeneUebernahme(projekt, pr) {
  const vorhanden = new Set((projekt.maengel || []).map((m) => m.quelle).filter(Boolean));
  return protokollMaengel(pr).filter((m) => !vorhanden.has(`prot:${pr.id}:${m.schluessel}`));
}
