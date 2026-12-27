// Inventar: Lagerartikel (Bestand, Zugang/Entnahme), Werkzeug/Geräte (wer hat
// was, Prüfung fällig) und Fahrzeuge (HU, Inspektion, UVV, Reifen, Leasing,
// Versicherung, Fahrer, km-Stand, Kosten).
// Eine Sammlung „inventar“, Feld art. Reine Funktionen, ohne DOM.
import { nachEntnahme } from './materialreservierung.js';

export const INVENTAR_ARTEN = [['lager', 'Lager', '📦'], ['werkzeug', 'Werkzeug & Geräte', '🛠'], ['fahrzeug', 'Fahrzeuge', '🚐']];
export const LAGER_EINHEITEN = ['Stk.', 'm', 'Rolle', 'Pck.', 'kg', 'l', 'Satz'];
export const HINWEIS_TAGE = 30; // so lange vorher erscheinen Fälligkeiten
const MAX_VERLAUF = 200;

const rund = (n, s = 3) => Math.round((Number(n) || 0) * 10 ** s) / 10 ** s;
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const zahl = (v) => {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').trim().replace(/\s|€/g, '');
  if (!s) return NaN;
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, '')); // 85.000
  return Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
};
const iso = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
const text = (v, n) => String(v ?? '').trim().slice(0, n);
const optZahl = (v, name, { min = 0, max = 1e9 } = {}) => {
  if (v === '' || v == null) return '';
  const n = zahl(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${name} bitte als Zahl angeben.`);
  return n;
};

/** Datum + n Monate (Monatsende beachtet). */
export function plusMonate(datum, n) {
  if (!iso(datum)) return '';
  const [j, m, t] = datum.split('-').map(Number);
  const ziel = new Date(Date.UTC(j, m - 1 + Number(n), 1));
  const letzter = new Date(Date.UTC(ziel.getUTCFullYear(), ziel.getUTCMonth() + 1, 0)).getUTCDate();
  ziel.setUTCDate(Math.min(t, letzter));
  return ziel.toISOString().slice(0, 10);
}

const tage = (von, bis) => Math.round((Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${von}T00:00:00Z`)) / 86400000);

/** Formular → gespeicherter Eintrag (alt bleibt erhalten: Verlauf, Bestand, Standort). */
export function inventarAusEingabe(e = {}, alt = {}) {
  const art = INVENTAR_ARTEN.some(([k]) => k === (alt.art || e.art)) ? (alt.art || e.art) : 'lager';
  const name = text(e.name, 120);
  if (!name) throw new Error(art === 'fahrzeug' ? 'Bitte das Kennzeichen oder einen Namen angeben.' : 'Bitte eine Bezeichnung angeben.');
  const basis = { ...alt, id: String(alt.id || e.id || ''), art, name, notiz: text(e.notiz, 1000) };
  if (art === 'lager') {
    const neu = !alt.art;
    const bestand = neu ? optZahl(e.bestand, 'Bestand') : alt.bestand;
    return {
      ...basis,
      artikelnummer: text(e.artikelnummer, 60),
      ean: text(e.ean, 40).replace(/\s+/g, ''),
      einheit: text(e.einheit, 12) || 'Stk.',
      lagerort: text(e.lagerort, 80),
      mindestbestand: optZahl(e.mindestbestand, 'Mindestbestand'),
      ek: optZahl(e.ek, 'Einkaufspreis'),
      lieferant: text(e.lieferant, 80),
      bestand: rund(bestand || 0),
      verlauf: alt.verlauf || (neu && bestand ? [{ datum: iso(e.datum) || '', art: 'zugang', menge: rund(bestand), notiz: 'Anfangsbestand' }] : []),
    };
  }
  if (art === 'werkzeug') {
    const intervall = optZahl(e.pruefIntervall, 'Prüfintervall', { min: 1, max: 120 });
    const letzte = iso(e.letztePruefung);
    return {
      ...basis,
      inventarnummer: text(e.inventarnummer, 40),
      seriennummer: text(e.seriennummer, 60),
      ean: text(e.ean, 40).replace(/\s+/g, ''),
      hersteller: text(e.hersteller, 80),
      kaufdatum: iso(e.kaufdatum),
      kaufpreis: optZahl(e.kaufpreis, 'Kaufpreis'),
      pruefIntervall: intervall,
      letztePruefung: letzte,
      naechstePruefung: iso(e.naechstePruefung) || (letzte && intervall ? plusMonate(letzte, intervall) : ''),
      standort: alt.standort || { typ: 'lager', name: 'Lager' },
      verlauf: alt.verlauf || [],
    };
  }
  return {
    ...basis,
    modell: text(e.modell, 80),
    fahrerId: text(e.fahrerId, 64),
    fahrerName: text(e.fahrerName, 80),
    km: optZahl(e.km, 'Kilometerstand', { max: 5e6 }),
    hu: iso(e.hu),
    inspektion: iso(e.inspektion),
    inspektionKm: optZahl(e.inspektionKm, 'Inspektion bei km', { max: 5e6 }),
    versicherung: text(e.versicherung, 80),
    // Fuhrpark-Fristen: jährliche Prüfung nach DGUV Vorschrift 70 (UVV),
    // Reifenwechsel, Ende Leasing/Finanzierung, Versicherung (Hauptfälligkeit)
    uvv: iso(e.uvv),
    reifen: iso(e.reifen),
    leasingEnde: iso(e.leasingEnde),
    leasingRate: optZahl(e.leasingRate, 'Leasingrate', { max: 1e6 }),
    versicherungBis: iso(e.versicherungBis),
    kosten: alt.kosten || [],
    verlauf: alt.verlauf || [],
  };
}

export const KOSTEN_ARTEN = [['tanken', 'Tanken / Laden'], ['werkstatt', 'Werkstatt, Reifen'], ['leasing', 'Leasing / Rate'], ['versicherung', 'Versicherung'], ['steuer', 'Kfz-Steuer'], ['pruefung', 'HU, UVV, Prüfungen'], ['sonstiges', 'Sonstiges (Wäsche, Parken, Maut)']];

/** Kosten am Fahrzeug buchen (netto). Liefert das Fahrzeug mit neuer Kostenliste. */
export function fahrzeugKosten(x, e = {}, { id = '' } = {}) {
  if (x.art !== 'fahrzeug') throw new Error('Kosten nur für Fahrzeuge.');
  const datum = iso(e.datum);
  if (!datum) throw new Error('Bitte ein Datum angeben.');
  const betrag = zahl(e.betrag);
  if (!Number.isFinite(betrag) || betrag <= 0 || betrag > 1e6) throw new Error('Bitte den Betrag (netto) angeben.');
  const k = {
    id: String(e.id || id), datum, art: KOSTEN_ARTEN.some(([a]) => a === e.art) ? e.art : 'sonstiges', betrag: cent(betrag),
    km: optZahl(e.km, 'Kilometerstand', { max: 5e6 }), liter: optZahl(e.liter, 'Liter / kWh', { max: 5000 }), notiz: text(e.notiz, 200),
  };
  const kosten = [...(x.kosten || []).filter((a) => a.id !== k.id), k].sort((a, b) => a.datum.localeCompare(b.datum)).slice(-500);
  const neu = { ...x, kosten };
  if (k.km !== '' && !(Number(x.km) >= k.km)) neu.km = k.km;
  return neu;
}

export function fahrzeugKostenLoeschen(x, kostenId) {
  return { ...x, kosten: (x.kosten || []).filter((k) => k.id !== kostenId) };
}

/**
 * Kostenübersicht eines Fahrzeugs im Zeitraum: Summe je Art, gesamt, je Monat
 * und je km (gefahrene km aus Fahrtenbuch oder km-Ständen der Kostenbelege).
 */
export function fahrzeugKostenUebersicht(x, { von, bis, kmGefahren = null } = {}) {
  const liste = (x.kosten || []).filter((k) => k.datum >= von && k.datum <= bis);
  const jeArt = Object.fromEntries(KOSTEN_ARTEN.map(([a]) => [a, 0]));
  for (const k of liste) jeArt[k.art] = cent((jeArt[k.art] || 0) + Number(k.betrag || 0));
  const gesamt = cent(liste.reduce((s, k) => s + Number(k.betrag || 0), 0));
  let km = kmGefahren;
  if (!(km > 0)) {
    const staende = liste.map((k) => Number(k.km)).filter((n) => n > 0);
    km = staende.length > 1 ? Math.max(...staende) - Math.min(...staende) : 0;
  }
  const monate = Math.max(1, Math.round(tage(von, bis) / 30.44));
  return { anzahl: liste.length, jeArt, gesamt, km, jeKm: km > 0 ? Math.round((gesamt / km) * 100) / 100 : null, jeMonat: cent(gesamt / monate) };
}

const mitVerlauf = (x, eintrag) => ({ ...x, verlauf: [eintrag, ...(x.verlauf || [])].slice(0, MAX_VERLAUF) });

/**
 * Lagerbuchung: zugang (+), entnahme (−, nicht unter 0) oder inventur (Bestand
 * auf Zählung setzen). Liefert { artikel, buchung }.
 */
export function lagerBuchung(artikel, { art, menge, datum, projektId = '', projektName = '', notiz = '', wer = '', id = '', ort = 'lager', ortName = '' }) {
  if (artikel.art !== 'lager') throw new Error('Nur Lagerartikel haben einen Bestand.');
  if (!iso(datum)) throw new Error('Bitte ein Datum angeben.');
  const m = zahl(menge);
  if (!Number.isFinite(m) || m < 0 || (art !== 'inventur' && m === 0)) throw new Error('Bitte eine Menge angeben.');
  // Buchung im Fahrzeug: Bestand des Fahrzeugs statt des Hauptlagers
  if (ort && ort !== 'lager') {
    const fb = { ...(artikel.fahrzeugBestand || {}) };
    const altF = Number(fb[ort]) || 0;
    let neuF;
    if (art === 'zugang') neuF = altF + m;
    else if (art === 'entnahme') {
      if (m > altF + 1e-9) throw new Error(`Nur ${String(rund(altF)).replace('.', ',')} ${artikel.einheit} im Fahrzeug.`);
      neuF = altF - m;
    } else if (art === 'inventur') neuF = m;
    else throw new Error('Unbekannte Buchung.');
    fb[ort] = rund(neuF);
    const buchung = {
      id: String(id || ''), datum, art, menge: rund(art === 'inventur' ? m - altF : m), bestand: rund(neuF), ort, ortName: text(ortName, 80),
      ...(projektId ? { projektId, projektName: text(projektName, 120) } : {}), notiz: text(notiz, 200), wer: text(wer, 80),
    };
    return { artikel: mitVerlauf({ ...artikel, fahrzeugBestand: fb }, buchung), buchung };
  }
  const alt = Number(artikel.bestand) || 0;
  let bestand;
  if (art === 'zugang') bestand = alt + m;
  else if (art === 'entnahme') {
    if (m > alt + 1e-9) throw new Error(`Nur ${String(rund(alt)).replace('.', ',')} ${artikel.einheit} im Lager.`);
    bestand = alt - m;
  } else if (art === 'inventur') bestand = m;
  else throw new Error('Unbekannte Buchung.');
  const buchung = {
    id: String(id || ''), datum, art, menge: rund(art === 'inventur' ? m - alt : m), bestand: rund(bestand),
    ...(projektId ? { projektId, projektName: text(projektName, 120) } : {}), notiz: text(notiz, 200), wer: text(wer, 80),
  };
  // Entnahme für einen Auftrag löst dessen Reservierung entsprechend auf
  const basis = art === 'entnahme' && projektId ? nachEntnahme(artikel, { projektId, menge: m }) : artikel;
  return { artikel: mitVerlauf({ ...basis, bestand: rund(bestand) }, buchung), buchung };
}

/** Bestand je Ort: Hauptlager, je Fahrzeug, gesamt. */
export function bestandOrte(artikel) {
  const fahrzeuge = Object.fromEntries(Object.entries(artikel.fahrzeugBestand || {}).filter(([, n]) => Number(n) > 0).map(([k, n]) => [k, rund(n)]));
  const lager = rund(Number(artikel.bestand) || 0);
  return { lager, fahrzeuge, gesamt: rund(lager + Object.values(fahrzeuge).reduce((s, n) => s + n, 0)) };
}

/**
 * Umbuchen zwischen Hauptlager und Fahrzeugen (von/nach: 'lager' oder
 * Fahrzeug-ID). Gesamtbestand bleibt gleich.
 */
export function umbuchen(artikel, { von, nach, menge, datum, wer = '', vonName = '', nachName = '', id = '' }) {
  if (artikel.art !== 'lager') throw new Error('Nur Lagerartikel lassen sich umbuchen.');
  if (!iso(datum)) throw new Error('Bitte ein Datum angeben.');
  if (!von || !nach || von === nach) throw new Error('Bitte zwei verschiedene Orte wählen.');
  const m = zahl(menge);
  if (!Number.isFinite(m) || m <= 0) throw new Error('Bitte eine Menge angeben.');
  const fb = { ...(artikel.fahrzeugBestand || {}) };
  let bestand = Number(artikel.bestand) || 0;
  const hat = von === 'lager' ? bestand : Number(fb[von]) || 0;
  if (m > hat + 1e-9) throw new Error(`Nur ${String(rund(hat)).replace('.', ',')} ${artikel.einheit} ${von === 'lager' ? 'im Lager' : `in ${vonName || 'diesem Fahrzeug'}`}.`);
  if (von === 'lager') bestand -= m; else fb[von] = rund(hat - m);
  if (nach === 'lager') bestand += m; else fb[nach] = rund((Number(fb[nach]) || 0) + m);
  const buchung = { id: String(id || ''), datum, art: 'umbuchung', menge: rund(m), von, nach, vonName: text(vonName, 80), nachName: text(nachName, 80), wer: text(wer, 80), notiz: '' };
  return { artikel: mitVerlauf({ ...artikel, bestand: rund(bestand), fahrzeugBestand: fb }, buchung), buchung };
}

/** Sollbestand eines Artikels im Fahrzeug setzen ('' = kein Soll). */
export function fahrzeugSollSetzen(artikel, fahrzeugId, soll) {
  const fs = { ...(artikel.fahrzeugSoll || {}) };
  const n = soll === '' || soll == null ? '' : zahl(soll);
  if (n === '' || n === 0) delete fs[fahrzeugId];
  else if (!Number.isFinite(n) || n < 0) throw new Error('Sollbestand bitte als Zahl angeben.');
  else fs[fahrzeugId] = rund(n);
  return { ...artikel, fahrzeugSoll: fs };
}

/** Was im Fahrzeug fehlt (Ist unter Soll), mit Bestand im Hauptlager. */
export function auffuellListe(inventar, fahrzeugId) {
  return (inventar || []).filter((x) => x.art === 'lager' && !x._geloescht && !x.ausgemustert && Number(x.fahrzeugSoll?.[fahrzeugId]) > 0)
    .map((x) => {
      const soll = Number(x.fahrzeugSoll[fahrzeugId]);
      const ist = Number(x.fahrzeugBestand?.[fahrzeugId]) || 0;
      return { artikel: x, soll, ist, fehlt: rund(Math.max(0, soll - ist)), imLager: rund(Number(x.bestand) || 0) };
    })
    .filter((z) => z.fehlt > 0)
    .sort((a, b) => a.artikel.name.localeCompare(b.artikel.name, 'de'));
}

/** Material im Fahrzeug (Ist und Soll) – für den Fahrzeug-Datensatz, den der Fahrer lesen darf. */
export function fahrzeugMaterial(inventar, fahrzeugId) {
  return (inventar || []).filter((x) => x.art === 'lager' && !x._geloescht && !x.ausgemustert
    && (Number(x.fahrzeugBestand?.[fahrzeugId]) > 0 || Number(x.fahrzeugSoll?.[fahrzeugId]) > 0))
    .map((x) => ({ id: x.id, name: text(x.name, 120), einheit: x.einheit || 'Stk.', menge: rund(Number(x.fahrzeugBestand?.[fahrzeugId]) || 0), soll: Number(x.fahrzeugSoll?.[fahrzeugId]) || 0 }))
    .sort((a, b) => a.name.localeCompare(b.name, 'de')).slice(0, 300);
}

/** Kosten einer Entnahme als Einkauf fürs Projekt (Nachkalkulation). */
export function entnahmeAlsEinkauf(artikel, buchung) {
  const ek = Number(artikel.ek) || 0;
  if (!(ek > 0) || buchung.art !== 'entnahme') return null;
  return {
    id: `lager-${buchung.id}`, datum: buchung.datum, art: 'material', lieferant: 'Lager',
    text: `${String(buchung.menge).replace('.', ',')} ${artikel.einheit} ${artikel.name}`.slice(0, 300), betrag: cent(buchung.menge * ek),
  };
}

/** Werkzeug ausgeben/zurücknehmen: an = { typ: 'mitarbeiter'|'projekt'|'lager', id, name }. */
export function werkzeugUmsetzen(w, an, { datum, wer = '' }) {
  if (w.art !== 'werkzeug') throw new Error('Nur Werkzeug kann ausgegeben werden.');
  if (!iso(datum)) throw new Error('Bitte ein Datum angeben.');
  const ziel = an?.typ === 'mitarbeiter' || an?.typ === 'projekt' ? { typ: an.typ, id: String(an.id || ''), name: text(an.name, 120), seit: datum } : { typ: 'lager', name: 'Lager', seit: datum };
  return mitVerlauf({ ...w, standort: ziel }, { datum, art: ziel.typ === 'lager' ? 'zurueck' : 'ausgabe', an: ziel.name, wer: text(wer, 80) });
}

/** Prüfung erledigt (Werkzeug) bzw. HU/Inspektion erledigt (Fahrzeug). */
export function pruefungErledigt(x, { datum, was = 'pruefung', naechste = '', km = '', notiz = '' }) {
  if (!iso(datum)) throw new Error('Bitte ein Datum angeben.');
  if (x.art === 'werkzeug') {
    const n = iso(naechste) || (x.pruefIntervall ? plusMonate(datum, x.pruefIntervall) : '');
    return mitVerlauf({ ...x, letztePruefung: datum, naechstePruefung: n }, { datum, art: 'pruefung', notiz: text(notiz, 200) });
  }
  if (x.art === 'fahrzeug') {
    const kmZahl = optZahl(km, 'Kilometerstand', { max: 5e6 });
    const neu = { ...x, ...(kmZahl !== '' ? { km: kmZahl } : {}) };
    if (was === 'hu') neu.hu = iso(naechste) || plusMonate(datum, 24);
    else if (was === 'uvv') neu.uvv = iso(naechste) || plusMonate(datum, 12);
    else if (was === 'reifen') neu.reifen = iso(naechste) || plusMonate(datum, 6);
    else neu.inspektion = iso(naechste) || plusMonate(datum, 12);
    return mitVerlauf(neu, { datum, art: was, ...(kmZahl !== '' ? { km: kmZahl } : {}), notiz: text(notiz, 200) });
  }
  throw new Error('Für Lagerartikel gibt es keine Prüfung.');
}

/**
 * Fälligkeiten für die Startseite: Nachbestellen (Bestand ≤ Mindestbestand),
 * Geräteprüfung, HU und Inspektion (innerhalb HINWEIS_TAGE oder überfällig).
 */
export function inventarFaellig(inventar, heute, { tageVorher = HINWEIS_TAGE } = {}) {
  const out = [];
  const termin = (x, art, datum, titel) => {
    if (!iso(datum)) return;
    const t = tage(heute, datum);
    if (t <= tageVorher) out.push({ eintrag: x, art, datum, tage: t, ueberfaellig: t < 0, titel });
  };
  for (const x of inventar || []) {
    if (x._geloescht || x.ausgemustert) continue;
    if (x.art === 'lager' && x.mindestbestand !== '' && x.mindestbestand != null && bestandOrte(x).gesamt <= Number(x.mindestbestand)) {
      out.push({ eintrag: x, art: 'nachbestellen', datum: heute, tage: 0, ueberfaellig: false, titel: `${x.name} nachbestellen` });
    }
    if (x.art === 'werkzeug') termin(x, 'pruefung', x.naechstePruefung, `Prüfung ${x.name}`);
    if (x.art === 'fahrzeug') {
      termin(x, 'hu', x.hu, `HU ${x.name}`);
      termin(x, 'inspektion', x.inspektion, `Inspektion ${x.name}`);
      termin(x, 'uvv', x.uvv, `UVV-Prüfung ${x.name}`);
      const fehlt = auffuellListe(inventar, x.id);
      if (fehlt.length) out.push({ eintrag: x, art: 'auffuellen', datum: heute, tage: 0, ueberfaellig: false, titel: `${x.name}: ${fehlt.length} Artikel auffüllen` });
      termin(x, 'reifen', x.reifen, `Reifenwechsel ${x.name}`);
      // Mängel aus der Abfahrtskontrolle der Monteure, bis das Büro sie erledigt
      for (const m of (x.abfahrtMaengel || []).filter((y) => !y.erledigtAm)) {
        out.push({ eintrag: x, art: 'abfahrtMangel', datum: iso(m.datum) || heute, tage: 0, ueberfaellig: true, titel: `Mangel ${x.name}: ${m.text}`.slice(0, 160), mangelId: m.id });
      }
      // Leasingende und Versicherung früher melden: Rückgabe bzw. Kündigung vorbereiten
      if (iso(x.leasingEnde) && tage(heute, x.leasingEnde) <= 90) out.push({ eintrag: x, art: 'leasing', datum: x.leasingEnde, tage: tage(heute, x.leasingEnde), ueberfaellig: tage(heute, x.leasingEnde) < 0, titel: `Leasingende ${x.name}` });
      if (iso(x.versicherungBis) && tage(heute, x.versicherungBis) <= 60) out.push({ eintrag: x, art: 'versicherung', datum: x.versicherungBis, tage: tage(heute, x.versicherungBis), ueberfaellig: tage(heute, x.versicherungBis) < 0, titel: `Versicherung ${x.name} läuft ab` });
      if (x.inspektionKm && x.km && Number(x.km) >= Number(x.inspektionKm) - 1000) {
        out.push({ eintrag: x, art: 'inspektion', datum: heute, tage: 0, ueberfaellig: Number(x.km) >= Number(x.inspektionKm), titel: `Inspektion ${x.name} (km)` });
      }
    }
  }
  return out.sort((a, b) => (b.ueberfaellig - a.ueberfaellig) || a.datum.localeCompare(b.datum));
}

/** Zahlen für die Kacheln. */
export function inventarUebersicht(inventar) {
  const aktiv = (inventar || []).filter((x) => !x._geloescht && !x.ausgemustert);
  const lager = aktiv.filter((x) => x.art === 'lager');
  return {
    lager: lager.length,
    lagerwert: cent(lager.reduce((n, x) => n + bestandOrte(x).gesamt * (Number(x.ek) || 0), 0)),
    werkzeug: aktiv.filter((x) => x.art === 'werkzeug').length,
    ausgegeben: aktiv.filter((x) => x.art === 'werkzeug' && x.standort?.typ && x.standort.typ !== 'lager').length,
    fahrzeuge: aktiv.filter((x) => x.art === 'fahrzeug').length,
  };
}

/** Suche über Name, Nummern, Lagerort, Standort, Fahrer. */
export function inventarSuche(liste, q) {
  const w = String(q || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!w.length) return liste;
  return liste.filter((x) => {
    const t = [x.name, x.artikelnummer, x.ean, x.inventarnummer, x.seriennummer, x.lagerort, x.hersteller, x.modell, x.fahrerName, x.standort?.name, x.lieferant].filter(Boolean).join(' ').toLowerCase();
    return w.every((s) => t.includes(s));
  });
}

const csvFeld = (v) => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const zahlDe = (n, s = 2) => (n === '' || n == null ? '' : rund(n, s).toFixed(s).replace('.', ','));

/** Lagerliste als CSV (Inventur, Steuerbüro). */
export function lagerCsv(inventar) {
  const kopf = ['Artikelnummer', 'Bezeichnung', 'Lagerort', 'Bestand', 'Einheit', 'Mindestbestand', 'EK netto', 'Wert netto', 'Lieferant'];
  const zeilen = (inventar || []).filter((x) => x.art === 'lager' && !x._geloescht).sort((a, b) => a.name.localeCompare(b.name, 'de'))
    .map((x) => [x.artikelnummer, x.name, x.lagerort, zahlDe(x.bestand, 3).replace(/,?0+$/, '') || '0', x.einheit, x.mindestbestand === '' ? '' : String(x.mindestbestand).replace('.', ','), zahlDe(x.ek), x.ek === '' ? '' : zahlDe((Number(x.bestand) || 0) * (Number(x.ek) || 0)), x.lieferant]);
  return `\ufeff${[kopf, ...zeilen].map((r) => r.map(csvFeld).join(';')).join('\r\n')}\r\n`;
}

/**
 * Rückgabe von der Baustelle (Zugang ins Lager oder Fahrzeug) als Gutschrift
 * in der Nachkalkulation: negativer Materialeinkauf zum EK.
 */
export function rueckgabeAlsGutschrift(artikel, buchung) {
  const ek = Number(artikel.ek) || 0;
  if (!(ek > 0) || buchung.art !== 'zugang') return null;
  return {
    id: `rueck-${buchung.id}`, datum: buchung.datum, art: 'material', lieferant: 'Lager (Rückgabe)',
    text: `↩️ Rückgabe ${String(buchung.menge).replace('.', ',')} ${artikel.einheit} ${artikel.name}`.slice(0, 300), betrag: -cent(buchung.menge * ek),
  };
}
