// Inventar: Lagerartikel (Bestand, Zugang/Entnahme), Werkzeug/Geräte (wer hat
// was, Prüfung fällig) und Fahrzeuge (HU, Inspektion, Fahrer, km-Stand).
// Eine Sammlung „inventar“, Feld art. Reine Funktionen, ohne DOM.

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
    verlauf: alt.verlauf || [],
  };
}

const mitVerlauf = (x, eintrag) => ({ ...x, verlauf: [eintrag, ...(x.verlauf || [])].slice(0, MAX_VERLAUF) });

/**
 * Lagerbuchung: zugang (+), entnahme (−, nicht unter 0) oder inventur (Bestand
 * auf Zählung setzen). Liefert { artikel, buchung }.
 */
export function lagerBuchung(artikel, { art, menge, datum, projektId = '', projektName = '', notiz = '', wer = '', id = '' }) {
  if (artikel.art !== 'lager') throw new Error('Nur Lagerartikel haben einen Bestand.');
  if (!iso(datum)) throw new Error('Bitte ein Datum angeben.');
  const m = zahl(menge);
  if (!Number.isFinite(m) || m < 0 || (art !== 'inventur' && m === 0)) throw new Error('Bitte eine Menge angeben.');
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
  return { artikel: mitVerlauf({ ...artikel, bestand: rund(bestand) }, buchung), buchung };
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
    if (x.art === 'lager' && x.mindestbestand !== '' && x.mindestbestand != null && Number(x.bestand) <= Number(x.mindestbestand)) {
      out.push({ eintrag: x, art: 'nachbestellen', datum: heute, tage: 0, ueberfaellig: false, titel: `${x.name} nachbestellen` });
    }
    if (x.art === 'werkzeug') termin(x, 'pruefung', x.naechstePruefung, `Prüfung ${x.name}`);
    if (x.art === 'fahrzeug') {
      termin(x, 'hu', x.hu, `HU ${x.name}`);
      termin(x, 'inspektion', x.inspektion, `Inspektion ${x.name}`);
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
    lagerwert: cent(lager.reduce((n, x) => n + (Number(x.bestand) || 0) * (Number(x.ek) || 0), 0)),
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
