// CSV-Import von Kunden und Artikeln/Leistungen (z. B. Export aus einer
// anderen Handwerkersoftware, Excel oder dem Mailprogramm). Spalten werden
// über Namen (auch abweichende Schreibweisen, Englisch) und – wenn der Name
// nichts hergibt – über den Inhalt erkannt (E-Mail, PLZ, Telefon, Preis).
// Vorschau mit Dublettenprüfung; Kundennummern bleiben erhalten.
// Reine Logik (tests/csvimport.test.mjs).
import { csvZeilen, preisZahl } from './datanorm.js';

const text = (s, n = 500) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const norm = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');
const vergleich = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

// [Feld, Bezeichnung, Namensmuster (auf norm()-Text), Inhaltsprüfung]
export const KUNDEN_FELDER = [
  ['kundennummer', 'Kundennummer', /^(kunden?(nr|nummer|no|id)|kdnr|kdnummer|debitor(ennummer|nr)?|customer(no|number|id)?|kontonummer|nr|nummer|id)$/],
  ['anrede', 'Anrede', /^(anrede|salutation|titel|title|geschlecht)$/],
  ['firma', 'Firma', /^(firma|firmenname|firmierung|unternehmen|company|companyname|organisation|organization|betrieb)$/],
  ['vorname', 'Vorname', /(vorname|firstname|givenname)/],
  ['nachname', 'Nachname', /(nachname|lastname|familienname|surname|zuname)/],
  ['name', 'Name (komplett)', /^(name|kunde|kundenname|vollername|fullname|ansprechpartner|kontakt)$/],
  ['strasse', 'Straße (mit Nr.)', /^(?!.*(mail|web|url|lieferadr))(.*strasse|str|street|adresse|anschrift|address|strassehausnummer)$/],
  ['hausnummer', 'Hausnummer', /^(hausnummer|hausnr|nr\.?|housenumber)$/],
  ['plz', 'PLZ', /(plz|postleitzahl|zip|postal|postcode)/, (v) => /^\d{5}$/.test(v)],
  ['ort', 'Ort', /^(ort|stadt|city|wohnort|town|gemeinde)$/],
  ['telefon', 'Telefon', /^(?!.*(mobil|handy|mobile|cell|fax))(tel.*|phone.*|festnetz.*|rufnummer.*)$/, (v) => /^[+(]?\d[\d\s/()-]{5,}$/.test(v) && !/^0?1[5-7]/.test(v.replace(/\D/g, '').replace(/^49/, '0'))],
  ['mobil', 'Mobil', /(mobil|handy|cell)/, (v) => /^(\+49|0049|0)\s?1[5-7]\d/.test(v.replace(/[\s/()-]/g, ''))],
  ['email', 'E-Mail', /(email|mail)/, (v) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)],
  ['ustId', 'USt-IdNr.', /^(ustid.*|vat.*|umsatzsteuer.*|steuernummer)$/, (v) => /^[A-Z]{2}\d{8,12}$/.test(v.replace(/\s/g, ''))],
  ['notiz', 'Notiz', /^(notiz.*|bemerkung.*|hinweis.*|kommentar.*|notes?|info)$/],
];

export const ARTIKEL_FELDER = [
  ['artikelnummer', 'Artikelnummer', /(artikel(nr|nummer)|artnr|artikelno|sku|itemno|productno|nummer|^nr$|^id$)/],
  ['bezeichnung', 'Bezeichnung', /^(bezeichnung|artikel|artikelname|artikelbezeichnung|leistung|leistungsname|name|titel|title|kurztext|produkt|product|description1)$/],
  ['beschreibung', 'Beschreibung', /(beschreibung|langtext|details|description)/],
  ['einheit', 'Einheit', /^(einheit|me|mengeneinheit|unit|vkeinheit)$/, (v) => /^(stk|st|stück|m|lfm|m2|m²|std|h|pauschal|psch|kg|l|set|paar)\.?$/i.test(v)],
  ['preis', 'VK netto (€)', /(vk|verkauf|preisnetto|nettopreis|^preis$|price|einzelpreis|listenpreis)/, (v) => preisZahl(v) !== null && /\d/.test(v)],
  ['ek', 'EK netto (€)', /^(ek|eknetto|ekpreis|einkauf.*|purchase.*|cost.*)$/],
  ['art', 'Art (Material/Leistung)', /^(art|typ|type|kategorie|artikelart)$/],
  ['gewerk', 'Gewerk', /(gewerk|warengruppe|gruppe|category)/],
];

export const CSV_ARTEN = { kunden: { titel: 'Kunden', felder: KUNDEN_FELDER }, artikel: { titel: 'Artikel & Leistungen', felder: ARTIKEL_FELDER } };

/** CSV-Text → { kopf, zeilen } (Trenner ; , oder Tab, Anführungszeichen). */
export function leseTabelle(t) {
  const alle = csvZeilen(String(t || '').replace(/^\uFEFF/, ''));
  if (alle.length < 2) throw new Error('Die Datei braucht eine Kopfzeile und mindestens eine Datenzeile.');
  const [kopf, ...zeilen] = alle;
  return { kopf: kopf.map((k) => text(k, 80)), zeilen: zeilen.slice(0, 5000) };
}

/**
 * Spalten den Feldern zuordnen: { feld: spaltenIndex }. Zuerst über den
 * Spaltennamen, dann für noch freie Felder über den Inhalt (mind. 60 % der
 * gefüllten Werte passen).
 */
export function spaltenZuordnen(kopf = [], zeilen = [], art = 'kunden') {
  const felder = CSV_ARTEN[art].felder;
  const zuordnung = {};
  const belegt = new Set();
  // Spezifische Felder zuerst (Name-Muster), damit z. B. "Kundennummer" nicht als "Nummer" bei Artikeln landet
  for (const [feld, , muster] of felder) {
    const i = kopf.findIndex((k, idx) => !belegt.has(idx) && muster.test(norm(k)));
    if (i >= 0) { zuordnung[feld] = i; belegt.add(i); }
  }
  const probe = zeilen.slice(0, 50);
  for (const [feld, , , pruef] of felder) {
    if (feld in zuordnung || !pruef) continue;
    let best = -1;
    let quote = 0.6;
    kopf.forEach((_, idx) => {
      if (belegt.has(idx)) return;
      const werte = probe.map((z) => String(z[idx] ?? '').trim()).filter(Boolean);
      if (werte.length < 1) return;
      const q = werte.filter((v) => pruef(v)).length / werte.length;
      if (q >= quote) { quote = q; best = idx; }
    });
    if (best >= 0) { zuordnung[feld] = best; belegt.add(best); }
  }
  return zuordnung;
}

const wertAus = (z, zuordnung, feld) => (feld in zuordnung && zuordnung[feld] !== '' && zuordnung[feld] != null ? text(z[Number(zuordnung[feld])]) : '');

function anredeAus(s) {
  const t = vergleich(s);
  if (/^(herr|hr\.?|mr\.?|m|männlich|maennlich)$/.test(t)) return 'Herr';
  if (/^(frau|fr\.?|mrs\.?|ms\.?|w|weiblich)$/.test(t)) return 'Frau';
  return '';
}

/** Kunde aus einer Zeile (ohne id). */
export function kundeAusZeile(z, zuordnung) {
  const w = (f) => wertAus(z, zuordnung, f);
  let vorname = w('vorname');
  let nachname = w('nachname');
  if (!vorname && !nachname && w('name')) {
    const name = w('name');
    if (name.includes(',')) [nachname, vorname] = name.split(',').map((x) => x.trim());
    else { const teile = name.split(' '); nachname = teile.pop(); vorname = teile.join(' '); }
  }
  const strasse = [w('strasse'), w('hausnummer')].filter(Boolean).join(' ');
  let plz = w('plz');
  let ort = w('ort');
  // "45127 Essen" in einer Spalte
  if (!ort && /^\d{5}\s+\S/.test(plz)) { ort = plz.slice(6).trim(); plz = plz.slice(0, 5); }
  if (!plz && /^\d{5}\s+\S/.test(ort)) { plz = ort.slice(0, 5); ort = ort.slice(6).trim(); }
  const k = {
    kundennummer: text(w('kundennummer'), 40),
    anrede: anredeAus(w('anrede')),
    firma: text(w('firma'), 200),
    vorname: text(vorname, 100), nachname: text(nachname, 100),
    strasse: text(strasse, 200), plz: text(plz, 10), ort: text(ort, 100),
    telefon: text(w('telefon'), 60), mobil: text(w('mobil'), 60),
    email: text(w('email'), 200).toLowerCase(),
    ustId: text(w('ustId'), 30).replace(/\s/g, ''),
    notiz: text(w('notiz'), 1000),
  };
  return Object.fromEntries(Object.entries(k).filter(([, v]) => v));
}

const kName = (k) => vergleich(k.firma || [k.vorname, k.nachname].filter(Boolean).join(' '));
const adresse = (k) => `${norm(k.strasse)}|${norm(k.plz)}`;

/** Gleicher Kunde? Gleiche E-Mail, oder gleicher Name und gleiche Adresse (bzw. Name + PLZ, wenn eine Straße fehlt). */
export function kundeGleich(a, b) {
  if (a.email && b.email && vergleich(a.email) === vergleich(b.email)) return 'gleiche E-Mail';
  if (kName(a) && kName(a) === kName(b)) {
    if (a.strasse && b.strasse) return adresse(a) === adresse(b) ? 'gleicher Name und Adresse' : '';
    if (a.plz && b.plz && norm(a.plz) === norm(b.plz)) return 'gleicher Name und PLZ';
  }
  return '';
}

/**
 * Vorschau: je Zeile { zeile, kunde, fehler, dublette, grund, nummerBelegt }.
 * dublette = vorhandener Kunde oder 'datei' (doppelt in der Datei).
 */
export function kundenVorschau(zeilen = [], zuordnung = {}, vorhandene = []) {
  const neu = [];
  return zeilen.map((z, i) => {
    const kunde = kundeAusZeile(z, zuordnung);
    const fehler = !(kunde.firma || kunde.nachname || kunde.vorname) ? 'Kein Name/Firma' : '';
    let dublette = null;
    let grund = '';
    if (!fehler) {
      for (const k of vorhandene) { grund = kundeGleich(kunde, k); if (grund) { dublette = k; break; } }
      if (!dublette) for (const k of neu) { grund = kundeGleich(kunde, k); if (grund) { dublette = 'datei'; grund = `doppelt in der Datei (${grund})`; break; } }
    }
    const nummerBelegt = !!kunde.kundennummer && !dublette && [...vorhandene, ...neu].some((k) => vergleich(k.kundennummer) === vergleich(kunde.kundennummer));
    if (!fehler && !dublette) neu.push(kunde);
    return { zeile: i + 2, kunde, fehler, dublette, grund, nummerBelegt };
  });
}

/** Leere Felder des vorhandenen Kunden aus der CSV ergänzen (nichts überschreiben). */
export function kundeErgaenzen(alt, neu) {
  const ergaenzt = { ...alt };
  let geaendert = false;
  for (const [f, v] of Object.entries(neu)) {
    if (f === 'kundennummer' && alt.kundennummer) continue;
    if (v && !String(alt[f] ?? '').trim()) { ergaenzt[f] = v; geaendert = true; }
  }
  return geaendert ? ergaenzt : null;
}

/** Artikel/Leistung aus einer Zeile als eigener Preis (ohne id). */
export function artikelAusZeile(z, zuordnung) {
  const w = (f) => wertAus(z, zuordnung, f);
  const artText = norm(w('art'));
  const einheit = text(w('einheit'), 20);
  const leistung = /(leistung|arbeit|lohn|service|dienst|montage|stunde)/.test(artText) || (!artText && /^(std|h|stunde)/i.test(einheit));
  const preis = preisZahl(w('preis'));
  const ek = preisZahl(w('ek'));
  const a = {
    bezeichnung: text(w('bezeichnung') || w('beschreibung'), 200),
    beschreibung: w('bezeichnung') ? text(w('beschreibung'), 1000) : '',
    einheit: einheit || (leistung ? 'Std.' : 'Stk.'),
    preis: preis === null ? null : Math.round(preis * 100) / 100,
    ...(ek > 0 ? { ek: Math.round(ek * 100) / 100 } : {}),
    art: leistung ? 'arbeit' : 'material',
    artikelnummer: text(w('artikelnummer'), 60),
    gewerk: text(w('gewerk'), 60),
  };
  return Object.fromEntries(Object.entries(a).filter(([, v]) => v !== '' && v !== null));
}

/** Gleicher Artikel? Gleiche Artikelnummer, sonst gleiche Bezeichnung und Einheit. */
export function artikelGleich(a, b) {
  if (a.artikelnummer && b.artikelnummer) return vergleich(a.artikelnummer) === vergleich(b.artikelnummer) ? 'gleiche Artikelnummer' : '';
  return vergleich(a.bezeichnung) === vergleich(b.bezeichnung) && vergleich(a.einheit) === vergleich(b.einheit) ? 'gleiche Bezeichnung und Einheit' : '';
}

export function artikelVorschau(zeilen = [], zuordnung = {}, vorhandene = []) {
  const neu = [];
  return zeilen.map((z, i) => {
    const artikel = artikelAusZeile(z, zuordnung);
    const fehler = !artikel.bezeichnung ? 'Keine Bezeichnung' : !(artikel.preis >= 0) ? 'Kein Preis' : '';
    let dublette = null;
    let grund = '';
    if (!fehler) {
      for (const p of vorhandene) { grund = artikelGleich(artikel, p); if (grund) { dublette = p; break; } }
      if (!dublette) for (const p of neu) { grund = artikelGleich(artikel, p); if (grund) { dublette = 'datei'; grund = `doppelt in der Datei (${grund})`; break; } }
    }
    if (!fehler && !dublette) neu.push(artikel);
    return { zeile: i + 2, artikel, fehler, dublette, grund };
  });
}

/**
 * Daten für die KI-Spaltenzuordnung. Bei Kunden gehen keine echten Werte
 * raus, nur ihre Form ("E-Mail-Adresse", "5-stellige Zahl" …) – Artikel
 * dürfen als Beispiel mit.
 */
export function spaltenAnfrage(art, kopf = [], zeilen = []) {
  const form = (v) => {
    const t = String(v ?? '').trim();
    if (!t) return '';
    if (/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(t)) return '(E-Mail-Adresse)';
    if (/^(herr|frau|hr\.?|fr\.?|firma|divers|mr\.?|mrs\.?|ms\.?)$/i.test(t)) return t;
    if (/^\d{5}$/.test(t)) return '(5-stellige Zahl)';
    if (/^\d{5}\s+\S/.test(t)) return '(PLZ und Ort)';
    if (/^(\+49|0049|0)\s?1[5-7]\d/.test(t.replace(/[\s/()-]/g, ''))) return '(Mobilnummer)';
    if (/^[+(]?\d[\d\s/()-]{5,}$/.test(t)) return '(Telefonnummer)';
    if (/^[A-Z]{2}\d{8,12}$/.test(t.replace(/\s/g, ''))) return '(USt-IdNr.)';
    if (/^-?\d+([.,]\d+)?$/.test(t)) return `(Zahl, ${t.replace(/\D/g, '').length} Ziffern)`;
    if (/\d/.test(t) && /[a-zäöüß]/i.test(t) && /\d+\s*[a-z]?$/i.test(t)) return '(Text mit Hausnummer)';
    if (t.includes(',')) return `(Text mit Komma, ${t.split(/\s+/).length} Wörter)`;
    const woerter = t.split(/\s+/).length;
    return `(Text, ${woerter} ${woerter === 1 ? 'Wort' : 'Wörter'})`;
  };
  const beispiele = zeilen.slice(0, art === 'kunden' ? 3 : 5).map((z) => kopf.map((_, i) => (art === 'kunden' ? form(z[i]) : String(z[i] ?? '').trim().slice(0, 80))));
  return { art, felder: CSV_ARTEN[art].felder.map(([k, t]) => [k, t]), kopf, beispiele };
}

/** KI-Zuordnung ergänzt die Regel-Zuordnung: nur freie Felder und freie Spalten. */
export function zuordnungZusammen(regel = {}, ki = {}) {
  const neu = { ...regel };
  const belegt = new Set(Object.values(regel));
  let dazu = 0;
  for (const [feld, i] of Object.entries(ki || {})) {
    if (feld in neu || belegt.has(i)) continue;
    neu[feld] = i;
    belegt.add(i);
    dazu++;
  }
  return { zuordnung: neu, dazu };
}

/** Vorlage-CSV zum Herunterladen. */
export function csvVorlage(art) {
  return art === 'kunden'
    ? 'Kundennummer;Anrede;Firma;Vorname;Nachname;Straße;PLZ;Ort;Telefon;Mobil;E-Mail;Notiz\n10001;Frau;;Erika;Muster;Musterweg 1;45127;Essen;0201 123456;0170 1234567;erika@example.org;\n'
    : 'Artikelnummer;Bezeichnung;Beschreibung;Einheit;VK netto;EK netto;Art\nSD-01;Schuko-Steckdose;unterputz, reinweiß;Stk.;12,50;4,20;Material\nL-STD;Elektriker-Stunde;;Std.;65,00;;Leistung\n';
}
