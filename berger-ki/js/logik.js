// Berger KI Software - reine Geschäftslogik ohne DOM/Datenbank - in Node testbar (tests/logik.test.mjs).

import { schlusstextFuerBeleg } from './texte.js';
export const STATUS = {
  entwurf: 'Entwurf',
  fragen: 'Rückfragen offen',
  kalkuliert: 'Kostenschätzung',
  versendet: 'Angebot versendet',
  angenommen: 'Auftrag erhalten',
  berechnet: 'Rechnung gestellt',
  bezahlt: 'Bezahlt',
  abgelehnt: 'Abgelehnt',
};

export const BEREICHE = [
  {
    id: 'bau',
    titel: 'Bau',
    gewerke: ['Rohbau / Maurer', 'Beton- und Stahlbetonbau', 'Zimmerer', 'Dachdecker', 'Gerüstbau', 'Abbruch / Rückbau',
      'Tiefbau / Erdarbeiten', 'Pflaster- und Wegebau', 'Fassade / Wärmedämmung', 'Estrich', 'Putz / Stuck'],
  },
  {
    id: 'handwerk',
    titel: 'Handwerk',
    gewerke: ['Elektro', 'Sanitär', 'Heizung', 'Klima / Lüftung', 'Photovoltaik', 'Fliesen', 'Maler / Lackierer',
      'Trockenbau', 'Bodenleger', 'Tischler / Schreiner', 'Fenster / Türen', 'Metallbau / Schlosser', 'Glaser',
      'Rollladen / Sonnenschutz', 'Renovierung allgemein'],
  },
  {
    id: 'dienstleistung',
    titel: 'Dienstleistung',
    gewerke: ['Gebäudereinigung', 'Bauendreinigung', 'Hausmeisterservice', 'Garten- und Landschaftspflege', 'Winterdienst',
      'Umzug / Transport', 'Entrümpelung / Haushaltsauflösung', 'Montageservice', 'Schädlingsbekämpfung', 'Objektbetreuung'],
  },
];

export const GEWERKE = BEREICHE.flatMap((b) => b.gewerke);

export const POSITIONS_ARTEN = [
  { id: 'arbeit', titel: 'Arbeitsleistung', kurz: 'Arbeitsaufwand' },
  { id: 'material', titel: 'Material', kurz: 'Material' },
  { id: 'sonstiges', titel: 'Geräte, Entsorgung, Anfahrt & Sonstiges', kurz: 'Sonstiges' },
];

// Firestore-Dokumente dürfen max. 1 MiB groß sein - die Fotos liegen
// verkleinert direkt im Projekt-Dokument, deshalb mit Puffer begrenzt.
export const MAX_BILDER = 4;
export const MAX_BILDER_ZEICHEN = 600 * 1024;
// Logo auf dem Angebot: Höhe 12-34 mm (darunter beginnt der Anschriftbereich)
export const LOGO_MIN = 12;
export const LOGO_MAX = 34;
export function logoHoehe(betrieb) {
  const g = Number(betrieb?.logoGroesse);
  return Number.isFinite(g) && g > 0 ? Math.min(LOGO_MAX, Math.max(LOGO_MIN, g)) : 22;
}

// Ein Foto einzeln (Datenbank-Dokumente der Claude-Variante: max. 256 KiB).
export const MAX_BILD_ZEICHEN = 200 * 1024;

export const STANDARD_BETRIEB = {
  firmenname: '',
  bundesland: 'NW',
  inhaber: '',
  strasse: '',
  plz: '',
  ort: '',
  telefon: '',
  email: '',
  website: '',
  ustId: '',
  steuernummer: '',
  kontoinhaber: '',
  bank: '',
  iban: '',
  bic: '',
  logoDataUrl: '',
  logoGroesse: 22, // Höhe auf dem Angebot in mm
  logoPosition: 'mitte', // links | mitte | rechts
  gewerke: [],
  stundensatz: 65,
  materialaufschlag: 15,
  steuersatz: 19,
  kleinunternehmer: false,
  angebotPrefix: 'AN-',
  angebotZaehler: 0,
  angebotGueltigTage: 30,
  angebotSchlusstext: 'Wir freuen uns auf Ihren Auftrag. Bei Fragen sind wir gerne für Sie da.',
  rechnungPrefix: 'RE-',
  rechnungZaehler: 0,
  kundePrefix: 'KD-',
  kundeZaehler: 0,
  // Nummernformat für Angebote, Rechnungen und Kunden (siehe NUMMERN_FORMATE)
  nummernFormat: 'datum',
  zahlungszielTage: 14,
  rechnungSchlusstext: 'Vielen Dank für Ihren Auftrag und das entgegengebrachte Vertrauen.',
  // Mahnwesen
  mahngebuehr: 2.5,
  mahnFristTage: 7,
  basiszins: 1.27,
  eingerichtet: false,
};

/** Ob die Pflichtangaben für ein Angebot vorhanden sind (sonst: Einrichtung). */
export function betriebVollstaendig(b) {
  return !!(b && b.firmenname && b.strasse && b.plz && b.ort && Number(b.stundensatz) > 0);
}

export function neuesProjekt({ id, beschreibung = '', ort = '', bilder = [], jetzt = new Date().toISOString() }) {
  return {
    id,
    titel: '',
    beschreibung: beschreibung.trim(),
    ort: ort.trim(),
    kundeId: '',
    bilder: bilder.slice(0, MAX_BILDER),
    fragen: [],
    antworten: [],
    frageIndex: 0,
    status: 'entwurf',
    ergebnis: null,
    angebot: null,
    erstelltAm: jetzt,
    geaendertAm: jetzt,
  };
}

export function anzeigeTitel(p) {
  if (p?.titel) return p.titel;
  const text = (p?.beschreibung || '').replace(/\s+/g, ' ').trim();
  if (!text) return 'Neues Projekt';
  return text.length > 60 ? `${text.slice(0, 57).trimEnd()} …` : text;
}

export function bildPasstNoch(bilder, neuesBild) {
  if ((bilder || []).length >= MAX_BILDER) return false;
  const summe = (bilder || []).reduce((n, b) => n + b.length, 0);
  return summe + (neuesBild || '').length <= MAX_BILDER_ZEICHEN;
}

export function mitFragen(p, { titel, fragen }) {
  const liste = (fragen || []).filter((f) => f && f.frage);
  return {
    ...p,
    titel: p.titel || titel || '',
    fragen: liste,
    antworten: liste.map((f) => ({ frage: f.frage, antwort: '' })),
    frageIndex: 0,
    status: liste.length ? 'fragen' : p.status,
  };
}

export function beantworte(p, antwort) {
  const i = p.frageIndex;
  if (i >= p.fragen.length) return p;
  const antworten = p.antworten.slice();
  antworten[i] = { frage: p.fragen[i].frage, antwort: (antwort || '').trim() };
  return { ...p, antworten, frageIndex: i + 1 };
}

export function alleFragenBeantwortet(p) {
  return p.frageIndex >= (p.fragen || []).length;
}

export function artVon(pos) {
  if (['arbeit', 'material', 'sonstiges', 'nachlass'].includes(pos?.art)) return pos.art;
  return /^std/i.test(pos?.einheit || '') ? 'arbeit' : 'material';
}

export function mitErgebnis(p, ergebnis, uidFn) {
  return {
    ...p,
    titel: p.titel || ergebnis.betreff || '',
    status: 'kalkuliert',
    ergebnis: {
      betreff: ergebnis.betreff || '',
      einleitung: ergebnis.einleitung || '',
      positionen: (ergebnis.positionen || []).map((pos) => ({
        id: uidFn(),
        art: artVon(pos),
        gewerk: pos.gewerk || '',
        bezeichnung: pos.bezeichnung || '',
        beschreibung: pos.beschreibung || '',
        einheit: pos.einheit || '',
        menge: Number(pos.menge) || 0,
        einzelpreis: Number(pos.einzelpreis) || 0,
        quelle: pos.quelle || '',
        annahme: pos.annahme || '',
        eigenerPreis: !!pos.imKatalog,
      })),
    },
  };
}

/** Kaufmännisch auf Cent runden (x*100 erst glätten, sonst rundet 1249,725 wegen Gleitkomma ab). */
export function rundeCent(x) {
  // kaufmännisch: ,5 immer vom Nullpunkt weg (auch negativ), damit ein
  // Storno exakt die Gegenbeträge der Originalrechnung ergibt
  const c = Number((x * 100).toFixed(6));
  return (Math.sign(c) * Math.round(Math.abs(c))) / 100 || 0;
}

// ---------------------------------------------------------------------------
// Rabatt je Position (pos.rabatt in %) und Nachlass aufs Ganze: eine eigene
// Zeile { art: 'nachlass', bezeichnung, nachlassProzent | nachlassBetrag },
// die summen() von der Zwischensumme abzieht. Sie steht nicht in den
// Abschnitten (gruppiere), sondern als eigene Zeile über der Summe.
// ---------------------------------------------------------------------------
const zahlWert = (v) => Number(String(v ?? '').replace(',', '.'));
/** Rabatt einer Position in Prozent (0–100). */
export function rabattVon(pos) {
  const r = zahlWert(pos?.rabatt);
  return Number.isFinite(r) && r > 0 ? Math.min(100, r) : 0;
}
export const istNachlass = (pos) => pos?.art === 'nachlass';
/** Betrag ohne Rabatt (Menge × Einzelpreis). */
export const bruttoPositionsBetrag = (pos) => rundeCent((Number(pos.menge) || 0) * (Number(pos.einzelpreis) || 0));
/** Einzelpreis nach Rabatt (für Anzeige und E-Rechnung). */
export const nettoEinzelpreis = (pos) => Math.round((Number(pos.einzelpreis) || 0) * (1 - rabattVon(pos) / 100) * 10000) / 10000;
const rabattiert = (pos) => rundeCent((Number(pos.menge) || 0) * (Number(pos.einzelpreis) || 0) * (1 - rabattVon(pos) / 100));

export function positionsBetrag(pos) {
  if (istNachlass(pos)) return 0; // Nachlass zieht summen() ab
  if (pos.ohneGb || VARIANTEN[pos.variante]) return 0; // Bedarfs-/Alternativposition: nicht in der Summe
  return rabattiert(pos);
}

/**
 * Nachlass aufs Ganze: { pos, basis (Zwischensumme), prozent, betrag (positiv), text }
 * oder null. Ein fester Betrag ist höchstens so groß wie die Zwischensumme.
 */
export function nachlassVon(positionen) {
  const pos = (positionen || []).find(istNachlass);
  if (!pos) return null;
  const basis = rundeCent((positionen || []).reduce((n, x) => n + positionsBetrag(x), 0));
  const p = zahlWert(pos.nachlassProzent);
  const prozent = Number.isFinite(p) && p > 0 ? Math.min(100, p) : 0;
  const fest = zahlWert(pos.nachlassBetrag);
  // Storno (negative Mengen): Nachlass mit umgekehrtem Vorzeichen
  const vz = basis < 0 ? -1 : 1;
  const betrag = prozent ? rundeCent(basis * prozent / 100) : vz * Math.min(Math.abs(basis), Number.isFinite(fest) && fest > 0 ? rundeCent(fest) : 0);
  if (!betrag) return null;
  const text = String(pos.bezeichnung || '').trim() || 'Nachlass';
  return { pos, basis, prozent, betrag, text, label: prozent ? `${text} ${formatMenge(prozent)} %` : text };
}

/** Nachlass-Zeile setzen (prozent oder betrag) bzw. mit null entfernen. */
export function mitNachlass(positionen, nachlass, { id = 'nachlass' } = {}) {
  const ohne = (positionen || []).filter((x) => !istNachlass(x));
  if (!nachlass) return ohne;
  const prozent = zahlWert(nachlass.prozent);
  const betrag = zahlWert(nachlass.betrag);
  const zeile = { id: nachlass.id || id, art: 'nachlass', bezeichnung: String(nachlass.text || 'Nachlass').trim().slice(0, 120) || 'Nachlass', menge: 1, einheit: 'psch.', einzelpreis: 0 };
  if (nachlass.art === 'prozent') {
    if (!(prozent > 0 && prozent <= 100)) throw new Error('Nachlass: bitte zwischen 0 und 100 % eingeben.');
    zeile.nachlassProzent = Math.round(prozent * 100) / 100;
  } else {
    if (!(betrag > 0)) throw new Error('Nachlass: bitte einen Betrag über 0 € eingeben.');
    zeile.nachlassBetrag = rundeCent(betrag);
  }
  return [...ohne, zeile];
}

// ---------------------------------------------------------------------------
// Bedarfs- und Alternativpositionen: stehen mit Preis im Angebot, zählen aber
// nicht zur Angebotssumme. Der Kunde (oder das Büro bei der Auftragsannahme)
// wählt, welche davon beauftragt werden.
// ---------------------------------------------------------------------------
export const VARIANTEN = { bedarf: 'Bedarfsposition', alternativ: 'Alternativposition' };

/** Betrag einer Bedarfs-/Alternativposition, falls sie gewählt wird. */
export function variantenBetrag(pos) {
  return rabattiert(pos);
}

/** Eigene Bedarfs-/Alternativpositionen (nicht die aus einem GAEB-LV). */
export function variantenPositionen(positionen = []) {
  return (positionen || []).filter((pos) => VARIANTEN[pos.variante]);
}

/** Bezugsposition einer Alternative (nur eine normale Position zählt). */
export function alternativBezug(positionen, pos) {
  if (pos?.variante !== 'alternativ' || !pos.alternativZu) return null;
  return (positionen || []).find((x) => x.id === pos.alternativZu && !VARIANTEN[x.variante] && !x.ohneGb) || null;
}

/**
 * Positionen nach der Wahl des Kunden: gewählte Bedarfspositionen werden
 * normale Positionen, eine gewählte Alternative ersetzt ihre Bezugsposition
 * (an deren Stelle), nicht gewählte fallen weg. GAEB-Positionen bleiben.
 */
export function mitVariantenWahl(positionen, wahl = []) {
  const liste = positionen || [];
  const gewaehlt = new Set((wahl || []).filter((id) => liste.some((x) => x.id === id && VARIANTEN[x.variante])));
  const ersetzt = new Map();
  for (const pos of liste) {
    if (!gewaehlt.has(pos.id)) continue;
    const bezug = alternativBezug(liste, pos);
    if (!bezug) continue;
    if (ersetzt.has(bezug.id)) throw new Error(`Bitte zu „${bezug.bezeichnung}“ nur eine Alternative wählen.`);
    ersetzt.set(bezug.id, pos);
  }
  const normal = (pos) => {
    const { variante, alternativZu, ...rest } = pos;
    return rest;
  };
  const neu = [];
  for (const pos of liste) {
    if (ersetzt.has(pos.id)) { neu.push(normal(ersetzt.get(pos.id))); continue; }
    if (!VARIANTEN[pos.variante]) { neu.push(pos); continue; }
    if (gewaehlt.has(pos.id) && !alternativBezug(liste, pos)) neu.push(normal(pos));
  }
  return neu;
}

/** Summen eines Angebots, wenn der Kunde diese Positionen wählt. */
export function summenMitWahl(positionen, wahl, steuer) {
  return summen(mitVariantenWahl(positionen, wahl), steuer);
}

/** Kurztext für eine Bedarfs-/Alternativposition ("Alternative zu …"). */
export function variantenText(positionen, pos, { nummer = null } = {}) {
  if (pos.variante === 'bedarf') return 'Bedarfsposition – nur bei Bedarf, nicht in der Summe';
  if (pos.variante !== 'alternativ') return '';
  const bezug = alternativBezug(positionen, pos);
  if (!bezug) return 'Alternativposition – nicht in der Summe';
  const nr = nummer ? nummer(bezug) : '';
  return `Alternative zu ${nr ? `Pos. ${nr} ` : ''}„${bezug.bezeichnung}“ – nicht in der Summe`;
}

/** Summen eines Angebots. Kleinunternehmer (§ 19 UStG): keine MwSt. */
/** Steuerarten je Projekt; '' = Regelsteuersatz aus den Firmendaten. */
export const STEUERARTEN = [
  ['', 'Regelsteuersatz'],
  ['ermaessigt', '7 % ermäßigt'],
  ['pv', '0 % Photovoltaik (§ 12 Abs. 3 UStG)'],
  ['13b', 'Steuerschuldnerschaft des Leistungsempfängers (§ 13b UStG)'],
];

/** Pflicht-/Erklärtext zur Steuerart auf Angebot und Rechnung. */
export function steuerHinweis(steuerart) {
  if (steuerart === 'pv') return 'Nullsteuersatz gemäß § 12 Abs. 3 UStG für die Lieferung und Installation einer Photovoltaikanlage einschließlich Stromspeicher.';
  if (steuerart === '13b') return 'Steuerschuldnerschaft des Leistungsempfängers gemäß § 13b UStG: Die Umsatzsteuer schuldet der Leistungsempfänger.';
  return '';
}

/**
 * Steuer eines Projekts: Steuersatz, Kleinunternehmer und Steuerart. Für
 * Kleinunternehmer (§ 19 UStG) gilt die Steuerart nicht.
 */
export function steuerFuer(betrieb = {}, projekt = null) {
  const klein = !!betrieb.kleinunternehmer;
  const art = klein ? '' : (STEUERARTEN.some(([k]) => k === projekt?.steuerart) ? projekt.steuerart : '');
  const steuersatz = klein || art === 'pv' || art === '13b' ? 0 : art === 'ermaessigt' ? 7 : Number(betrieb.steuersatz) || 0;
  return { steuersatz, kleinunternehmer: klein, steuerart: art };
}

/** Steuer eines Belegs (Rechnung, Abschlag, Storno) mit Steuerart. */
export const belegSteuer = (b = {}) => ({ steuersatz: Number(b.steuersatz) || 0, kleinunternehmer: !!b.kleinunternehmer, steuerart: b.steuerart || '' });

export function summen(positionen, { steuersatz = 19, kleinunternehmer = false } = {}) {
  const nl = nachlassVon(positionen);
  const netto = rundeCent((positionen || []).reduce((n, pos) => n + positionsBetrag(pos), 0) - (nl?.betrag || 0));
  const steuer = kleinunternehmer ? 0 : rundeCent(netto * ((Number(steuersatz) || 0) / 100));
  return { netto, steuer, brutto: rundeCent(netto + steuer) };
}

export function gruppiereNachArt(positionen) {
  return POSITIONS_ARTEN.map((a) => {
    const liste = (positionen || []).map((pos, index) => ({ pos, index })).filter(({ pos }) => artVon(pos) === a.id);
    return {
      ...a,
      positionen: liste,
      netto: rundeCent(liste.reduce((n, { pos }) => n + positionsBetrag(pos), 0)),
      stunden: a.id === 'arbeit' ? Math.round(liste.reduce((n, { pos }) => n + (Number(pos.menge) || 0), 0) * 100) / 100 : 0,
    };
  }).filter((g) => g.positionen.length);
}

/** Eigene Gliederung: mindestens eine Position hat einen Titel (pos.abschnitt). */
export const OHNE_ABSCHNITT = 'Weitere Leistungen';
export const abschnittVon = (pos) => String(pos?.abschnitt || '').trim();
export function hatGliederung(positionen) {
  return (positionen || []).some((pos) => abschnittVon(pos));
}

/**
 * Positionen in Abschnitte gruppieren: mit eigener Gliederung nach Titel
 * (Reihenfolge des ersten Vorkommens, Positionen ohne Titel zuletzt), sonst
 * wie bisher nach Art (Arbeit, Material, Sonstiges). Gleiche Form wie
 * gruppiereNachArt; Titel-Gruppen haben id 't:<Titel>' und gliederung: true.
 */
export function gruppiere(positionen) {
  if (!hatGliederung(positionen)) return gruppiereNachArt(positionen);
  const gruppen = new Map();
  (positionen || []).forEach((pos, index) => {
    if (istNachlass(pos)) return;
    const t = abschnittVon(pos) || OHNE_ABSCHNITT;
    if (!gruppen.has(t)) gruppen.set(t, []);
    gruppen.get(t).push({ pos, index });
  });
  const titel = [...gruppen.keys()].filter((t) => t !== OHNE_ABSCHNITT);
  if (gruppen.has(OHNE_ABSCHNITT)) titel.push(OHNE_ABSCHNITT);
  return titel.map((t) => {
    const liste = gruppen.get(t);
    return {
      id: `t:${t}`, titel: t, kurz: t, gliederung: true,
      positionen: liste,
      netto: rundeCent(liste.reduce((n, { pos }) => n + positionsBetrag(pos), 0)),
      stunden: Math.round(liste.filter(({ pos }) => artVon(pos) === 'arbeit').reduce((n, { pos }) => n + (Number(pos.menge) || 0), 0) * 100) / 100,
    };
  });
}

function isoDatum(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Nummernformate für Angebote, Rechnungen und Kunden. */
export const NUMMERN_FORMATE = [
  ['datum', 'Datum + fortlaufende Nummer', 'RE-20261215-0001'],
  ['tag', 'Datum + Nummer je Tag', 'RE-20261215-01'],
  ['jahr', 'Jahr + fortlaufende Nummer', 'RE-2026-0001'],
];

/**
 * Vergibt die nächste Nummer eines Nummernkreises (angebot, rechnung, kunde):
 *   datum: Präfix + JJJJMMTT + Zähler, der durchgehend weiterläuft (Standard)
 *   tag:   Präfix + JJJJMMTT + Zähler, der jeden Tag bei 1 beginnt
 *   jahr:  Präfix + JJJJ + Zähler, der jedes Jahr bei 1 beginnt
 * Durch das Datum in der Nummer kann ein Wechsel des Formats keine Nummer
 * doppelt vergeben.
 */
export function naechsteNummer(betrieb, kreis, praefix, jetzt = new Date()) {
  const format = NUMMERN_FORMATE.some(([k]) => k === betrieb.nummernFormat) ? betrieb.nummernFormat : 'datum';
  const jahr = jetzt.getFullYear();
  const tag = isoDatum(jetzt);
  const alt = Number(betrieb[`${kreis}Zaehler`]) || 0;
  const zaehler = format === 'jahr' ? (betrieb[`${kreis}Jahr`] === jahr ? alt + 1 : 1)
    : format === 'tag' ? (betrieb[`${kreis}Tag`] === tag ? alt + 1 : 1)
      : alt + 1;
  const datum = tag.replace(/-/g, '');
  const nummer = format === 'jahr' ? `${praefix}${jahr}-${String(zaehler).padStart(4, '0')}`
    : format === 'tag' ? `${praefix}${datum}-${String(zaehler).padStart(2, '0')}`
      : `${praefix}${datum}-${String(zaehler).padStart(4, '0')}`;
  return { nummer, betriebUpdate: { [`${kreis}Jahr`]: jahr, [`${kreis}Tag`]: tag, [`${kreis}Zaehler`]: zaehler } };
}

/** Nächste Angebotsnummer, z. B. AN-20261215-0007. */
export function naechsteAngebotsnummer(betrieb, jetzt = new Date()) {
  return naechsteNummer(betrieb, 'angebot', betrieb.angebotPrefix ?? 'AN-', jetzt);
}

/** Nächste Kundennummer, z. B. KD-20261215-0003. */
export function naechsteKundennummer(betrieb, jetzt = new Date()) {
  return naechsteNummer(betrieb, 'kunde', betrieb.kundePrefix ?? 'KD-', jetzt);
}

/** Legt die Angebotsdaten (Nummer, Datum, Gültigkeit) für ein Projekt an. */
export function erstelleAngebot(projekt, betrieb, jetzt = new Date()) {
  const { nummer, betriebUpdate } = naechsteAngebotsnummer(betrieb, jetzt);
  const gueltig = new Date(jetzt);
  gueltig.setDate(gueltig.getDate() + (Number(betrieb.angebotGueltigTage) || 30));
  return {
    projekt: { ...projekt, angebot: { nummer, datum: isoDatum(jetzt), gueltigBis: isoDatum(gueltig) } },
    betriebUpdate,
  };
}

/**
 * Nächste Rechnungsnummer (z. B. RE-20261215-0003), lückenlos fortlaufend -
 * unabhängig von den Angebotsnummern. Auch Stornos bekommen eine.
 */
export function naechsteRechnungsnummer(betrieb, jetzt = new Date()) {
  return naechsteNummer(betrieb, 'rechnung', betrieb.rechnungPrefix ?? 'RE-', jetzt);
}

/**
 * Stellt die Rechnung zum Projekt aus. Positionen und Steuerdaten werden
 * festgeschrieben: spätere Änderungen an der Kalkulation ändern die
 * ausgestellte Rechnung nicht mehr.
 */
/**
 * Skonto-Bedingung prüfen: { prozent, tage } oder null (0 % = kein Skonto).
 * Die Skontofrist darf nicht länger als das Zahlungsziel sein.
 */
export function skontoBedingung({ prozent, tage } = {}, zahlungszielTage = Infinity) {
  const p = zahlWert(prozent);
  if (!(p > 0)) return null;
  if (p > 20) throw new Error('Skonto: höchstens 20 %.');
  const t = Math.round(zahlWert(tage));
  if (!(t >= 1)) throw new Error('Skonto: bitte die Frist in Tagen angeben.');
  if (t > zahlungszielTage) throw new Error('Die Skontofrist darf nicht länger als das Zahlungsziel sein.');
  return { prozent: Math.round(p * 100) / 100, tage: t };
}

/** Skonto eines Belegs: { prozent, tage, bis, basis, abzug, zahlbetrag } oder null. */
export function skontoVon(beleg = {}) {
  const sk = beleg.skonto;
  if (!sk || !(Number(sk.prozent) > 0) || beleg.storno) return null;
  const basis = belegBetraege(beleg).zahlbetrag;
  if (!(basis > 0)) return null;
  const abzug = rundeCent(basis * Number(sk.prozent) / 100);
  return { prozent: Number(sk.prozent), tage: Number(sk.tage) || 0, bis: sk.bis || plusTage(beleg.datum, Number(sk.tage) || 0), basis, abzug, zahlbetrag: rundeCent(basis - abzug) };
}

/** Skontosatz als Text: „Bei Zahlung bis 10.01.2027 abzüglich 2 % Skonto: 980,00 €“. */
export function skontoText(beleg) {
  const sk = skontoVon(beleg);
  if (!sk) return '';
  return `Bei Zahlung bis ${formatDatum(sk.bis)} abzüglich ${formatMenge(sk.prozent)} % Skonto (${formatEuro(sk.abzug)}): ${formatEuro(sk.zahlbetrag)}.`;
}

/**
 * Hat der Kunde bei dieser Zahlung Skonto gezogen? Ja, wenn innerhalb der
 * Frist bezahlt und der Betrag zwischen „offen minus Skonto“ (± 5 Cent) und
 * knapp unter „offen“ liegt. Liefert { grund, abzug } oder null.
 */
export function skontoErkannt(beleg, offen, zahlung = {}) {
  const sk = skontoVon(beleg);
  if (!sk) return null;
  const betrag = rundeCent(zahlWert(zahlung.betrag));
  const o = rundeCent(Number(offen) || 0);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(zahlung.datum || '') || zahlung.datum > sk.bis) return null;
  const minimum = rundeCent(o * (1 - sk.prozent / 100)) - 0.05;
  if (!(betrag >= minimum && betrag < o - 0.004)) return null;
  return { grund: `Skonto ${formatMenge(sk.prozent)} %`, abzug: rundeCent(o - betrag) };
}

export function erstelleRechnung(projekt, betrieb, { leistungVon, leistungBis, zahlungszielTage, bericht = '', stundenUebernehmen = false, skontoProzent, skontoTage } = {}, jetzt = new Date()) {
  const zeiten = projekt.zeiten || [];
  const uebernehmen = (stundenUebernehmen === true || stundenUebernehmen === 'on') && zeitStunden(zeiten) > 0;
  // Beauftragte Nachträge werden mit abgerechnet
  let haupt = (uebernehmen ? stundenAusZeiterfassung(projekt.ergebnis?.positionen || [], zeiten, betrieb) : projekt.ergebnis?.positionen || []).filter((pos) => !VARIANTEN[pos.variante]);
  const nachtraege = nachtragsPositionen(projekt).filter((pos) => !VARIANTEN[pos.variante] && !istNachlass(pos));
  // Prozent-Nachlass gilt fürs Angebot: mit Nachträgen als fester Betrag
  const nlAngebot = nachtraege.length ? nachlassVon(haupt) : null;
  if (nlAngebot?.prozent) haupt = haupt.map((pos) => (istNachlass(pos) ? { ...pos, bezeichnung: `${nlAngebot.label} auf das Angebot`.slice(0, 120), nachlassProzent: undefined, nachlassBetrag: nlAngebot.betrag } : pos));
  const positionen = [...haupt, ...nachtraege];
  if (!positionen.length) throw new Error('Ohne Positionen kann keine Rechnung erstellt werden.');
  if (projekt.rechnung) throw new Error('Dieses Projekt hat schon eine Rechnung.');
  const abschlaege = aktiveAbschlaege(projekt).map((a) => ({ nummer: a.nummer, datum: a.datum, ...belegBetraege(a) }));
  const { nummer, betriebUpdate } = naechsteRechnungsnummer(betrieb, jetzt);
  const tage = Number.isFinite(Number(zahlungszielTage)) && Number(zahlungszielTage) >= 0 ? Math.round(Number(zahlungszielTage)) : (Number(betrieb.zahlungszielTage) || 14);
  const faellig = new Date(jetzt);
  faellig.setDate(faellig.getDate() + tage);
  const heute = isoDatum(jetzt);
  const skonto = skontoBedingung({ prozent: skontoProzent ?? betrieb.skontoProzent, tage: skontoTage ?? betrieb.skontoTage }, tage);
  const von = leistungVon || leistungBis || heute;
  const bis = leistungBis || von;
  return {
    projekt: {
      ...projekt,
      status: 'berechnet',
      rechnung: {
        nummer,
        datum: heute,
        leistungVon: von <= bis ? von : bis,
        leistungBis: von <= bis ? bis : von,
        zahlungszielTage: tage,
        faelligAm: isoDatum(faellig),
        bericht: String(bericht || '').trim(),
        betreff: projekt.ergebnis?.betreff || '',
        positionen: JSON.parse(JSON.stringify(positionen)),
        ...steuerFuer(betrieb, projekt),
        stundenAusZeiterfassung: uebernehmen,
        zeiten: JSON.parse(JSON.stringify(zeiten)),
        // Schlussrechnung: bereits gestellte Abschlagsrechnungen werden abgezogen (§ 14 Abs. 5 UStG)
        abschlaege: abschlaege.map(({ nummer: n, datum, netto, steuer, brutto }) => ({ nummer: n, datum, netto, steuer, brutto })),
        zeitBestaetigung: uebernehmen && zeitBestaetigungGueltig(projekt) ? projekt.zeitBestaetigung : null,
        ...(skonto ? { skonto: { ...skonto, bis: plusTage(heute, skonto.tage) } } : {}),
        mahnungen: [],
      },
    },
    betriebUpdate,
  };
}

/**
 * Storniert die aktuelle Rechnung eines Projekts mit einer Stornorechnung
 * (eigene Nummer aus dem Rechnungskreis, Bezug auf die Originalrechnung,
 * Beträge negativ). Original und Storno bleiben unverändert im Archiv des
 * Projekts erhalten; danach kann eine neue Rechnung erstellt werden.
 */
export function storniereRechnung(projekt, betrieb, { grund = '' } = {}, jetzt = new Date()) {
  const re = projekt.rechnung;
  if (!re) throw new Error('Dieses Projekt hat keine Rechnung, die storniert werden kann.');
  const { nummer, betriebUpdate } = naechsteRechnungsnummer(betrieb, jetzt);
  const storno = {
    storno: true,
    nummer,
    datum: isoDatum(jetzt),
    grund: String(grund || '').trim(),
    bezug: { nummer: re.nummer, datum: re.datum },
    leistungVon: re.leistungVon,
    leistungBis: re.leistungBis,
    betreff: re.betreff,
    positionen: JSON.parse(JSON.stringify(re.positionen || [])),
    steuersatz: re.steuersatz,
    kleinunternehmer: !!re.kleinunternehmer,
    steuerart: re.steuerart || '',
    abschlaege: JSON.parse(JSON.stringify(re.abschlaege || [])),
  };
  return {
    projekt: {
      ...projekt,
      status: 'angenommen',
      rechnung: null,
      archiv: [...(projekt.archiv || []), { rechnung: re, storno }],
    },
    betriebUpdate,
  };
}

// ---------------------------------------------------------------------------
// Gutschrift (Rechnungskorrektur): Teilbetrag einer Rechnung oder eines
// Abschlags gutschreiben, z. B. Kulanz oder Minderleistung. Technisch ein
// Beleg wie die Stornorechnung (negativ, eigene Rechnungsnummer, Bezug), nur
// mit eigenen Positionen statt der vollständigen Rechnung.
// ---------------------------------------------------------------------------
/** Rechnungen/Abschläge eines Projekts, zu denen eine Gutschrift möglich ist. */
export function gutschriftBezuege(projekt) {
  const liste = [];
  for (const a of projekt.abschlaege || []) if (!a.storno && a.nummer) liste.push(a);
  if (projekt.rechnung?.nummer) liste.push(projekt.rechnung);
  return liste.map((b) => {
    const brutto = belegBetraege(b).zahlbetrag;
    const schon = gutschriftSumme(projekt, b.nummer);
    return { beleg: b, nummer: b.nummer, datum: b.datum, zahlbetrag: brutto, gutgeschrieben: schon, rest: rundeCent(brutto - schon) };
  });
}

/** Summe (Zahlbetrag, positiv) der Gutschriften zu einer Belegnummer. */
export function gutschriftSumme(projekt, nummer) {
  return rundeCent((projekt.gutschriften || []).filter((g) => g.bezug?.nummer === nummer).reduce((n, g) => n - belegBetraege(g).zahlbetrag, 0));
}

export function erstelleGutschrift(projekt, betrieb, { bezugNummer, grund = '', positionen = [] } = {}, jetzt = new Date()) {
  const bezug = gutschriftBezuege(projekt).find((b) => b.nummer === bezugNummer);
  if (!bezug) throw new Error('Bitte die Rechnung wählen, zu der die Gutschrift gehört.');
  const pos = (positionen || []).map((x, i) => ({
    id: `g${i + 1}`, art: 'sonstiges', bezeichnung: String(x.bezeichnung || '').trim().slice(0, 300), einheit: 'psch', menge: 1,
    einzelpreis: rundeCent(Number(String(x.betrag ?? x.einzelpreis ?? '').replace(',', '.'))),
  })).filter((x) => x.bezeichnung || x.einzelpreis);
  if (!pos.length) throw new Error('Bitte mindestens eine Position mit Betrag angeben.');
  if (pos.some((x) => !x.bezeichnung)) throw new Error('Bitte jede Position beschreiben.');
  if (pos.some((x) => !(x.einzelpreis > 0))) throw new Error('Beträge bitte positiv und netto angeben – die Gutschrift zieht sie ab.');
  const b = bezug.beleg;
  const g = {
    storno: true,
    gutschrift: true,
    nummer: '',
    datum: isoDatum(jetzt),
    grund: String(grund || '').trim().slice(0, 300),
    bezug: { nummer: b.nummer, datum: b.datum },
    betreff: b.betreff || '',
    positionen: pos,
    steuersatz: b.steuersatz,
    kleinunternehmer: !!b.kleinunternehmer,
    steuerart: b.steuerart || '',
  };
  const betrag = -belegBetraege(g).zahlbetrag;
  if (betrag > bezug.rest + 0.005) throw new Error(`Die Gutschrift (${betrag.toFixed(2).replace('.', ',')} €) ist höher als der Rest der Rechnung (${bezug.rest.toFixed(2).replace('.', ',')} €). Für die ganze Rechnung bitte stornieren.`);
  const { nummer, betriebUpdate } = naechsteRechnungsnummer(betrieb, jetzt);
  g.nummer = nummer;
  return { projekt: { ...projekt, gutschriften: [...(projekt.gutschriften || []), g] }, betriebUpdate, gutschrift: g };
}

// ---------------------------------------------------------------------------
// Lieferschein: gelieferte Positionen mit Mengen, ohne Preise
// ---------------------------------------------------------------------------
export function erstelleLieferschein(projekt, betrieb, { positionen = [], notiz = '', lieferdatum = '' } = {}, jetzt = new Date()) {
  const pos = (positionen || []).map((x) => ({
    bezeichnung: String(x.bezeichnung || '').trim().slice(0, 300),
    menge: Number(String(x.menge ?? '').replace(',', '.')),
    einheit: String(x.einheit || '').trim().slice(0, 20),
  })).filter((x) => x.bezeichnung && x.menge);
  if (!pos.length) throw new Error('Bitte mindestens eine Position mit Menge wählen.');
  if (pos.some((x) => !Number.isFinite(x.menge) || x.menge < 0)) throw new Error('Mengen bitte als positive Zahl angeben.');
  const { nummer, betriebUpdate } = naechsteNummer(betrieb, 'lieferschein', betrieb.lieferscheinPrefix ?? 'LS-', jetzt);
  const ls = {
    nummer,
    datum: isoDatum(jetzt),
    lieferdatum: /^\d{4}-\d{2}-\d{2}$/.test(String(lieferdatum)) ? lieferdatum : isoDatum(jetzt),
    positionen: pos,
    notiz: String(notiz || '').trim().slice(0, 1000),
  };
  return { projekt: { ...projekt, lieferscheine: [...(projekt.lieferscheine || []), ls] }, betriebUpdate, lieferschein: ls };
}

// ---------------------------------------------------------------------------
// Zeiterfassung je Projekt
// ---------------------------------------------------------------------------
const UHRZEIT = /^([01]?\d|2[0-3]):([0-5]\d)$/;

function minutenVon(uhrzeit) {
  const m = UHRZEIT.exec(String(uhrzeit || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Netto-Minuten eines Eintrags (von/bis "HH:MM", über Mitternacht erlaubt). */
export function dauerMinuten({ von, bis, pause = 0 }) {
  const a = minutenVon(von);
  const b = minutenVon(bis);
  if (a === null || b === null) return 0;
  const brutto = b >= a ? b - a : b + 1440 - a;
  return Math.max(0, brutto - Math.max(0, Math.round(Number(pause) || 0)));
}

export function zeitStunden(zeiten) {
  return Math.round(((zeiten || []).reduce((n, z) => n + dauerMinuten(z), 0) / 60) * 100) / 100;
}

/** Prüft und normalisiert einen Zeiteintrag aus dem Formular. */
export function zeiteintrag({ id, datum, von, bis, pause, mitarbeiter, notiz }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(datum || ''))) throw new Error('Bitte ein Datum angeben.');
  if (minutenVon(von) === null || minutenVon(bis) === null) throw new Error('Bitte Beginn und Ende als Uhrzeit angeben (z. B. 07:30).');
  const eintrag = { id, datum, von: String(von).trim().padStart(5, '0'), bis: String(bis).trim().padStart(5, '0'), pause: Math.max(0, Math.round(Number(pause) || 0)), mitarbeiter: String(mitarbeiter || '').trim(), notiz: String(notiz || '').trim() };
  if (dauerMinuten(eintrag) <= 0) throw new Error('Die Arbeitszeit ist 0 Minuten - bitte Zeiten oder Pause prüfen.');
  if (dauerMinuten({ ...eintrag, pause: 0 }) > 16 * 60) throw new Error('Mehr als 16 Stunden am Stück - bitte Zeiten prüfen.');
  return eintrag;
}

const uhrzeitVon = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Startet die Stoppuhr eines Projekts (ein laufender Timer je Projekt). */
export function starteTimer(projekt, mitarbeiter, jetzt = new Date()) {
  if (projekt.laeuft) throw new Error('Für dieses Projekt läuft schon eine Zeitmessung.');
  return { ...projekt, laeuft: { start: jetzt.toISOString(), mitarbeiter: String(mitarbeiter || '').trim() } };
}

/**
 * Stoppt die Stoppuhr und legt daraus einen Eintrag an. Läuft sie über
 * Mitternacht, endet der Eintrag am Starttag (Ende = Stoppzeit).
 */
export function stoppeTimer(projekt, { id, notiz = '', pause = 0 } = {}, jetzt = new Date()) {
  const l = projekt.laeuft;
  if (!l) throw new Error('Es läuft keine Zeitmessung.');
  const start = new Date(l.start);
  const minuten = Math.round((jetzt - start) / 60000);
  const rest = { ...projekt, laeuft: null };
  if (minuten < 1) return { projekt: rest, eintrag: null };
  if (minuten > 16 * 60) throw new Error('Die Zeitmessung läuft seit über 16 Stunden – bitte die Zeit von Hand nachtragen und die Messung verwerfen.');
  const eintrag = { id, datum: isoDatum(start), von: uhrzeitVon(start), bis: uhrzeitVon(jetzt), pause: Math.max(0, Math.round(Number(pause) || 0)), mitarbeiter: l.mitarbeiter || '', notiz: String(notiz || '').trim() };
  if (dauerMinuten(eintrag) <= 0) return { projekt: rest, eintrag: null };
  return { projekt: { ...rest, zeiten: [...(projekt.zeiten || []), eintrag] }, eintrag };
}

/**
 * Für die Rechnung: alle Arbeitspositionen durch eine Position mit den
 * tatsächlich erfassten Stunden ersetzen. Stundensatz: einheitlicher Satz
 * der Arbeitspositionen, sonst der Stundensatz des Betriebs.
 */
export function stundenAusZeiterfassung(positionen, zeiten, betrieb) {
  const ist = zeitStunden(zeiten);
  if (!ist) return positionen;
  const arbeit = positionen.filter((p) => artVon(p) === 'arbeit');
  const saetze = [...new Set(arbeit.map((p) => Number(p.einzelpreis) || 0))];
  const satz = saetze.length === 1 && saetze[0] > 0 ? saetze[0] : Number(betrieb.stundensatz) || 0;
  const taetigkeiten = arbeit.map((p) => p.bezeichnung).filter(Boolean).join(', ');
  const zeile = {
    id: 'zeiterfassung', art: 'arbeit', gewerk: arbeit[0]?.gewerk || '',
    bezeichnung: 'Arbeitsleistung lt. Stundennachweis',
    beschreibung: taetigkeiten.slice(0, 400),
    einheit: 'Std.', menge: ist, einzelpreis: satz,
    quelle: 'Zeiterfassung', annahme: '', imKatalog: false,
  };
  // erste Arbeitsposition wird zur Zeiterfassungs-Zeile, die übrigen entfallen
  const ergebnis = [];
  let gesetzt = false;
  for (const p of positionen) {
    if (artVon(p) !== 'arbeit') ergebnis.push(p);
    else if (!gesetzt) { ergebnis.push(zeile); gesetzt = true; }
  }
  return gesetzt ? ergebnis : [zeile, ...ergebnis];
}

export function heuteIso(jetzt = new Date()) {
  return isoDatum(jetzt);
}

export function formatEuro(n) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0);
}

export function formatDatum(iso) {
  if (!iso) return '';
  const [j, m, t] = iso.slice(0, 10).split('-');
  return `${t}.${m}.${j}`;
}

export function formatMenge(n) {
  return new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(Number(n) || 0);
}

export function relativesDatum(iso, jetzt = new Date()) {
  if (!iso) return '';
  const d = new Date(iso);
  const tag = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((tag(jetzt) - tag(d)) / 86400000);
  if (diff === 0) return 'heute';
  if (diff === 1) return 'gestern';
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Kundenname für Anzeige und Anschrift. */
export function kundenName(k) {
  if (!k) return '';
  return k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ') || '(ohne Namen)';
}

export function kundenAnschrift(k) {
  if (!k) return [];
  const zeilen = [];
  if (k.firma) zeilen.push(k.firma);
  const person = [k.anrede, k.vorname, k.nachname].filter(Boolean).join(' ');
  if (person) zeilen.push(k.firma ? `z. Hd. ${person}` : person);
  if (k.strasse) zeilen.push(k.strasse);
  if (k.plz || k.ort) zeilen.push([k.plz, k.ort].filter(Boolean).join(' '));
  return zeilen;
}

/** Persönliche Anrede für das Anschreiben. */
export function briefAnrede(k) {
  if (k?.anrede === 'Herr' && k.nachname) return `Sehr geehrter Herr ${k.nachname},`;
  if (k?.anrede === 'Frau' && k.nachname) return `Sehr geehrte Frau ${k.nachname},`;
  return 'Sehr geehrte Damen und Herren,';
}

// ---------------------------------------------------------------------------
// Akte: Fotos, Dokumente und Notizen zu Kunden und Projekten
// ---------------------------------------------------------------------------
export const AKTE_ARTEN = { foto: 'Foto', dokument: 'Dokument', notiz: 'Notiz' };

/** Neuen Akte-Eintrag anlegen (Datei-Angaben oder Notiztext). */
export function akteEintrag({ id, art, kundeId = '', projektId = '', mitarbeiterId = '', name = '', mime = '', groesse = 0, pfad = '', url = '', text = '', vorschau = '', mini = '', ordner = '', fuerTeam = false, jetzt = new Date().toISOString() }) {
  if (!AKTE_ARTEN[art]) throw new Error('Unbekannte Art.');
  if (art === 'notiz' && !String(text).trim()) throw new Error('Bitte einen Text eingeben.');
  if (art !== 'notiz' && !url) throw new Error('Datei fehlt.');
  if (!kundeId && !projektId && !mitarbeiterId) throw new Error('Kein Kunde, Projekt oder Mitarbeiter angegeben.');
  return {
    id, art, kundeId: kundeId || '', projektId: projektId || '',
    ...(mitarbeiterId ? { mitarbeiterId } : {}),
    name: String(name).slice(0, 120), mime, groesse: Number(groesse) || 0, pfad, url,
    text: String(text).trim(), erstelltAm: jetzt,
    // kleines JPEG für PDFs (Cloud-Dateien sind dort nicht direkt ladbar)
    ...(vorschau && String(vorschau).startsWith('data:image/') ? { vorschau } : {}),
    // Mini-Vorschau (ca. 200 px) für Listen und Raster – lädt viel schneller als das Foto
    ...(mini && String(mini).startsWith('data:image/') && String(mini).length <= 60000 ? { mini } : {}),
    // Dokumentenablage: Ordner und Freigabe für die Baustelle
    ...(ordner ? { ordner: String(ordner).slice(0, 20) } : {}),
    ...(fuerTeam ? { fuerTeam: true } : {}),
  };
}

const neuesteZuerst = (a, b) => String(b.erstelltAm || '').localeCompare(String(a.erstelltAm || ''));

/** Ablage eines Mitarbeiters (Arbeitsvertrag, Zeugnisse, Nachweise). */
export function akteFuerMitarbeiter(eintraege, mitarbeiterId) {
  return (eintraege || []).filter((e) => e.mitarbeiterId === mitarbeiterId).sort(neuesteZuerst);
}

export function akteFuerProjekt(eintraege, projektId) {
  return (eintraege || []).filter((e) => e.projektId === projektId).sort(neuesteZuerst);
}

/** Alles zum Kunden: direkt beim Kunden abgelegt oder in einem seiner
 *  Projekte (maßgeblich ist der aktuelle Kunde des Projekts). */
export function akteFuerKunde(eintraege, kundeId, projekte = []) {
  const ids = new Set(projekte.filter((p) => p.kundeId === kundeId).map((p) => p.id));
  return (eintraege || []).filter((e) => (e.projektId ? ids.has(e.projektId) : e.kundeId === kundeId)).sort(neuesteZuerst);
}

/** Projekte, Belege und Umsatz eines Kunden für die Kundenakte. */
export function kundenUebersicht(kundeId, projekte, betrieb = {}, heute = isoDatum(new Date())) {
  const eigene = (projekte || []).filter((p) => p.kundeId === kundeId)
    .sort((a, b) => String(b.erstelltAm || '').localeCompare(String(a.erstelltAm || '')));
  const { belege, umsatz } = projektBelege(eigene, betrieb, heute);
  const offen = rundeCent(offenePosten(eigene, heute).reduce((n, o) => n + o.betrag, 0));
  return { projekte: eigene, belege, umsatz, offen };
}

/**
 * Alle Belege der Projekte (Angebote, Rechnungen, Abschläge, Stornos,
 * Gutschriften, Abnahmen), neueste zuerst; umsatz = Summe der gültigen Rechnungen.
 */
export function projektBelege(projekte, betrieb = {}, heute = isoDatum(new Date())) {
  const belege = [];
  let umsatz = 0;
  for (const p of projekte || []) {
    if (p.angebot) {
      belege.push({ projekt: p, typ: 'angebot', beleg: p.angebot, nummer: p.angebot.nummer, datum: p.angebot.datum, betrag: summen(p.ergebnis?.positionen, steuerFuer(betrieb, p)).brutto, unterschrieben: !!p.angebot.unterschrift });
    }
    for (const a of p.abschlaege || []) {
      const b = belegBetraege(a);
      belege.push({ projekt: p, typ: 'abschlag', beleg: a, nummer: a.nummer, datum: a.datum, betrag: b.zahlbetrag, storniert: !!a.storno, bezahlt: !!a.bezahlt });
      if (a.storno) belege.push({ projekt: p, typ: 'storno', beleg: a.storno, nummer: a.storno.nummer, datum: a.storno.datum, betrag: -b.zahlbetrag });
    }
    for (const a of p.archiv || []) {
      const betrag = belegBetraege(a.rechnung).zahlbetrag;
      belege.push({ projekt: p, typ: 'rechnung', beleg: a.rechnung, nummer: a.rechnung.nummer, datum: a.rechnung.datum, betrag, storniert: true });
      belege.push({ projekt: p, typ: 'storno', beleg: a.storno, nummer: a.storno.nummer, datum: a.storno.datum, betrag: -betrag });
    }
    for (const g of p.gutschriften || []) belege.push({ projekt: p, typ: 'gutschrift', beleg: g, nummer: g.nummer, datum: g.datum, betrag: belegBetraege(g).zahlbetrag });
    if (p.rechnung) {
      const b = belegBetraege(p.rechnung);
      belege.push({ projekt: p, typ: 'rechnung', beleg: p.rechnung, nummer: p.rechnung.nummer, datum: p.rechnung.datum, betrag: b.zahlbetrag, bezahlt: p.status === 'bezahlt' });
      umsatz = rundeCent(umsatz + b.gesamt);
    } else {
      umsatz = rundeCent(umsatz + aktiveAbschlaege(p).reduce((n, a) => n + belegBetraege(a).gesamt, 0));
    }
    if (p.abnahme) belege.push({ projekt: p, typ: 'abnahme', beleg: p.abnahme, nummer: 'Abnahmeprotokoll', datum: p.abnahme.datum, betrag: null });
  }
  for (const b of belege) {
    if (['rechnung', 'abschlag'].includes(b.typ) && !b.storniert && !b.bezahlt && b.beleg.faelligAm < heute) b.ueberfaellig = true;
  }
  belege.sort((a, b) => String(b.datum || '').localeCompare(String(a.datum || '')) || String(b.nummer).localeCompare(String(a.nummer)));
  return { belege, umsatz };
}

// ---------------------------------------------------------------------------
// Beträge eines Belegs (Rechnung, Abschlag, Storno, Schlussrechnung)
// ---------------------------------------------------------------------------
/**
 * netto/steuer/brutto der Positionen, gesamt (brutto bzw. netto bei
 * Kleinunternehmern), abgezogene Abschläge und der Zahlbetrag. Bei
 * Stornobelegen sind alle Werte negativ.
 */
export function belegBetraege(beleg = {}) {
  const f = beleg.storno ? -1 : 1;
  const steuer = { steuersatz: beleg.steuersatz, kleinunternehmer: !!beleg.kleinunternehmer };
  const s = summen(beleg.positionen || [], steuer);
  const ab = (beleg.abschlaege || []).reduce((n, a) => ({
    netto: rundeCent(n.netto + (Number(a.netto) || 0)),
    steuer: rundeCent(n.steuer + (Number(a.steuer) || 0)),
    brutto: rundeCent(n.brutto + (Number(a.brutto) || 0)),
  }), { netto: 0, steuer: 0, brutto: 0 });
  const gesamt = steuer.kleinunternehmer ? s.netto : s.brutto;
  const abzug = steuer.kleinunternehmer ? ab.netto : ab.brutto;
  return {
    netto: rundeCent(f * s.netto),
    steuer: rundeCent(f * s.steuer),
    brutto: rundeCent(f * s.brutto),
    gesamt: rundeCent(f * gesamt),
    abzuege: { netto: rundeCent(f * ab.netto), steuer: rundeCent(f * ab.steuer), brutto: rundeCent(f * ab.brutto), gesamt: rundeCent(f * abzug) },
    zahlbetrag: rundeCent(f * (gesamt - abzug)),
  };
}

// ---------------------------------------------------------------------------
// Abschlagsrechnungen
// ---------------------------------------------------------------------------
/** Abschläge, die weder storniert noch abgerechnet sind. */
export function aktiveAbschlaege(projekt) {
  return (projekt.abschlaege || []).filter((a) => !a.storno);
}

/**
 * Stellt eine Abschlagsrechnung (Nummer aus dem Rechnungskreis). Betrag
 * netto entweder als Prozent der Auftragssumme oder fest.
 */
export function erstelleAbschlag(projekt, betrieb, { prozent, betrag, text = '', zahlungszielTage, rateId = '' } = {}, jetzt = new Date()) {
  if (projekt.rechnung) throw new Error('Es gibt schon eine Schlussrechnung – Abschläge sind nicht mehr möglich.');
  const auftrag = summen(auftragsPositionen(projekt), betrieb).netto;
  let netto = Number(String(betrag ?? '').replace(',', '.'));
  const pz = Number(String(prozent ?? '').replace(',', '.'));
  if (!(netto > 0)) {
    if (!(pz > 0) || pz > 100) throw new Error('Bitte einen Prozentsatz (1–100) oder einen Betrag eingeben.');
    if (!(auftrag > 0)) throw new Error('Ohne Auftragssumme lässt sich kein prozentualer Abschlag berechnen.');
  }
  if (rateId && aktiveAbschlaege(projekt).some((a) => a.rateId === rateId)) throw new Error('Für diese Rate gibt es schon eine Abschlagsrechnung.');
  if (!(netto > 0)) {
    netto = auftrag * pz / 100;
  }
  netto = rundeCent(netto);
  const bisher = aktiveAbschlaege(projekt).reduce((n, a) => n + belegBetraege(a).netto, 0);
  if (auftrag > 0 && bisher + netto > auftrag + 0.005) {
    throw new Error(`Die Abschläge (${formatEuro(rundeCent(bisher + netto))} netto) wären höher als die Auftragssumme (${formatEuro(auftrag)} netto).`);
  }
  const lfd = (projekt.abschlaege || []).length + 1;
  const { nummer, betriebUpdate } = naechsteRechnungsnummer(betrieb, jetzt);
  const tage = Number.isFinite(Number(zahlungszielTage)) && String(zahlungszielTage) !== '' && Number(zahlungszielTage) >= 0 ? Math.round(Number(zahlungszielTage)) : (Number(betrieb.zahlungszielTage) || 14);
  const faellig = new Date(jetzt);
  faellig.setDate(faellig.getDate() + tage);
  const angebot = projekt.angebot ? ` gemäß Angebot ${projekt.angebot.nummer} vom ${formatDatum(projekt.angebot.datum)}` : '';
  const anteil = auftrag > 0 ? ` (${formatMenge(Math.round((netto / auftrag) * 1000) / 10)} % der Auftragssumme von ${formatEuro(auftrag)} netto)` : '';
  const abschlag = {
    abschlag: true,
    lfd,
    nummer,
    datum: isoDatum(jetzt),
    zahlungszielTage: tage,
    faelligAm: isoDatum(faellig),
    betreff: projekt.ergebnis?.betreff || '',
    text: String(text || '').trim(),
    auftragNetto: auftrag,
    positionen: [{ art: 'sonstiges', bezeichnung: `${lfd}. Abschlagszahlung${angebot}`, beschreibung: [String(text || '').trim(), anteil.trim()].filter(Boolean).join(' – '), menge: 1, einheit: 'pauschal', einzelpreis: netto }],
    ...steuerFuer(betrieb, projekt),
    bezahlt: false,
    mahnungen: [],
    ...(rateId ? { rateId } : {}),
  };
  return { projekt: { ...projekt, abschlaege: [...(projekt.abschlaege || []), abschlag] }, betriebUpdate, abschlag };
}

/** Storniert eine Abschlagsrechnung (nur solange keine Schlussrechnung sie abzieht). */
export function storniereAbschlag(projekt, betrieb, index, { grund = '' } = {}, jetzt = new Date()) {
  const a = (projekt.abschlaege || [])[index];
  if (!a || a.storno) throw new Error('Diese Abschlagsrechnung kann nicht storniert werden.');
  if (projekt.rechnung?.abschlaege?.some((x) => x.nummer === a.nummer)) throw new Error('Die Schlussrechnung zieht diesen Abschlag ab. Bitte zuerst die Schlussrechnung stornieren.');
  const { nummer, betriebUpdate } = naechsteRechnungsnummer(betrieb, jetzt);
  const storno = {
    storno: true, abschlag: true, nummer, datum: isoDatum(jetzt), grund: String(grund || '').trim(),
    bezug: { nummer: a.nummer, datum: a.datum }, betreff: a.betreff,
    positionen: JSON.parse(JSON.stringify(a.positionen)), steuersatz: a.steuersatz, kleinunternehmer: !!a.kleinunternehmer, steuerart: a.steuerart || '',
  };
  const abschlaege = projekt.abschlaege.slice();
  abschlaege[index] = { ...a, storno };
  return { projekt: { ...projekt, abschlaege }, betriebUpdate, storno };
}

// ---------------------------------------------------------------------------
// Offene Posten und Mahnwesen
// ---------------------------------------------------------------------------
export const MAHNSTUFEN = [
  { stufe: 1, titel: 'Zahlungserinnerung' },
  { stufe: 2, titel: '1. Mahnung' },
  { stufe: 3, titel: 'Letzte Mahnung' },
];

const tageZwischen = (vonIso, bisIso) => Math.round((new Date(`${bisIso}T12:00:00`) - new Date(`${vonIso}T12:00:00`)) / 86400000);
const plusTage = (iso, tage) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + tage); return isoDatum(d); };

/** Summe der bisherigen (Teil-)Zahlungen auf einen Beleg. */
export function teilzahlungsSumme(beleg) {
  return rundeCent((beleg?.teilzahlungen || []).reduce((n, z) => n + (Number(z.betrag) || 0), 0));
}

/**
 * Zahlungseingang auf einen Beleg buchen. offen = Restbetrag vor dieser
 * Zahlung (aus offenePosten). Weniger als offen: Teilzahlung, der Rest bleibt
 * offen - außer mit ausbuchen { grund } (Skonto, Rundung, Kulanz): dann gilt
 * der Beleg als bezahlt und die Differenz steht im Beleg.
 * Liefert { beleg, voll, rest, ueberzahlt }. Ob eine Rechnung bezahlt ist,
 * steht zusätzlich im Projektstatus - das setzt der Aufrufer bei voll.
 */
export function zahlungBuchen(beleg, offen, zahlung, { ausbuchen = null } = {}) {
  const betrag = rundeCent(Number(String(zahlung?.betrag ?? '').replace(',', '.')));
  if (!(betrag > 0)) throw new Error('Bitte einen Betrag über 0 € eingeben.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(zahlung?.datum || '')) throw new Error('Bitte das Datum der Zahlung angeben.');
  const vorher = rundeCent(Number(offen) || 0);
  const rest = rundeCent(vorher - betrag);
  const eintrag = { ...zahlung, betrag, id: zahlung.id || `z${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` };
  const bisher = beleg.teilzahlungen || [];
  const differenz = rest > 0.004 && ausbuchen ? { betrag: rest, grund: String(ausbuchen.grund || '').trim().slice(0, 120) || 'Differenz ausgebucht', datum: zahlung.datum } : null;
  const voll = rest <= 0.004 || !!differenz;
  if (!voll) return { beleg: { ...beleg, teilzahlungen: [...bisher, eintrag] }, voll: false, rest, ueberzahlt: 0 };
  // Voll bezahlt: einzelne Zahlung wie bisher nur in "zahlung"; nach Teilzahlungen alle in der Liste
  const neu = { ...beleg, bezahlt: true, bezahltAm: zahlung.datum, zahlung: eintrag, ...(bisher.length ? { teilzahlungen: [...bisher, eintrag] } : {}), ...(differenz ? { differenz } : {}) };
  return { beleg: neu, voll: true, rest: 0, ueberzahlt: rest < -0.004 ? rundeCent(-rest) : 0 };
}

/** Alle unbezahlten Rechnungen und Abschläge aus den Projekten. */
export function offenePosten(projekte, heute = isoDatum(new Date())) {
  const liste = [];
  for (const p of projekte || []) {
    (p.abschlaege || []).forEach((a, index) => {
      if (a.storno || a.bezahlt) return;
      liste.push({ projekt: p, beleg: a, art: 'abschlag', index });
    });
    if (p.rechnung && p.status !== 'bezahlt') liste.push({ projekt: p, beleg: p.rechnung, art: 'rechnung', index: -1 });
  }
  return liste.map((o) => {
    const ueberfaellig = o.beleg.faelligAm && o.beleg.faelligAm < heute ? tageZwischen(o.beleg.faelligAm, heute) : 0;
    const letzte = (o.beleg.mahnungen || []).at(-1) || null;
    // Gutschriften zu dieser Rechnung mindern den offenen Betrag
    const gutschrift = gutschriftSumme(o.projekt, o.beleg.nummer);
    // Teilzahlungen mindern den offenen Betrag
    const gezahlt = teilzahlungsSumme(o.beleg);
    return { ...o, betrag: rundeCent(belegBetraege(o.beleg).zahlbetrag - gutschrift - gezahlt), gutschrift, gezahlt, ueberfaellig, letzteMahnung: letzte, mahnstufe: letzte?.stufe || 0 };
  // Nichts mehr offen (auch: Schlussrechnung, die die Abschläge schon ganz decken – bis auf
  // Cent-Rundung der einzeln gerechneten Abschlagssteuer, Runde 26c)
  }).filter((o) => o.betrag > 0.004).sort((a, b) => b.ueberfaellig - a.ueberfaellig);
}

/** Zinssatz p. a. nach § 288 BGB: Basiszins + 5 (Verbraucher) bzw. + 9 Prozentpunkte (Unternehmen). */
export function verzugszinssatz(betrieb, kunde) {
  const basis = Number(String(betrieb?.basiszins ?? 0).replace(',', '.')) || 0;
  return rundeCent(basis + (kunde?.firma ? 9 : 5));
}

/** Vorschlag Mahngebühr: Unternehmen einmalig 40 € Pauschale (§ 288 Abs. 5 BGB), sonst die eigene Gebühr ab der 1. Mahnung. */
export function vorschlagMahngebuehr(stufe, { betrieb = {}, kunde = null, beleg = {} } = {}) {
  if (stufe <= 1) return 0;
  if (kunde?.firma) return (beleg.mahnungen || []).some((m) => m.gebuehr >= 40) ? 0 : 40;
  return rundeCent(Number(String(betrieb.mahngebuehr ?? 2.5).replace(',', '.')) || 0);
}

/**
 * Neue Mahnung zu einer Rechnung/einem Abschlag. Verzug beginnt am Tag nach
 * der ersten Mahnung (bzw. Zahlungserinnerung) - Zinsen deshalb erst ab der
 * zweiten Stufe, taggenau auf die Hauptforderung.
 */
export function erstelleMahnung(beleg, { betrieb = {}, kunde = null, stufe, gebuehr, zinsen = false, fristTage, gutschrift = 0 } = {}, jetzt = new Date()) {
  const heute = isoDatum(jetzt);
  const bisher = beleg.mahnungen || [];
  const st = Number(stufe) || Math.min(3, (bisher.at(-1)?.stufe || 0) + 1);
  const info = MAHNSTUFEN.find((m) => m.stufe === st);
  if (!info) throw new Error('Unbekannte Mahnstufe.');
  // Gutschriften zu diesem Beleg mindern die Forderung
  const bereitsGezahlt = teilzahlungsSumme(beleg);
  const hauptforderung = rundeCent(belegBetraege(beleg).zahlbetrag - (Number(gutschrift) || 0) - bereitsGezahlt);
  if (!(hauptforderung > 0)) throw new Error('Für diesen Beleg ist nichts offen.');
  const geb = rundeCent(Number(String(gebuehr ?? vorschlagMahngebuehr(st, { betrieb, kunde, beleg })).replace(',', '.')) || 0);
  if (geb < 0) throw new Error('Die Gebühr darf nicht negativ sein.');
  const frist = Math.max(1, Math.round(Number(fristTage) || Number(betrieb.mahnFristTage) || 7));
  const zinsAb = bisher.length ? plusTage(bisher[0].datum, 1) : '';
  const zinsTage = zinsen && zinsAb && zinsAb <= heute ? tageZwischen(zinsAb, heute) + 1 : 0;
  const satz = verzugszinssatz(betrieb, kunde);
  const zinsBetrag = zinsTage ? rundeCent(hauptforderung * satz / 100 * zinsTage / 365) : 0;
  const gebuehrenBisher = rundeCent(bisher.reduce((n, m) => n + (Number(m.gebuehr) || 0), 0));
  return {
    stufe: st,
    titel: info.titel,
    datum: heute,
    frist: plusTage(heute, frist),
    hauptforderung,
    ...(bereitsGezahlt > 0 ? { bereitsGezahlt } : {}),
    gebuehr: geb,
    gebuehrenBisher,
    zinsen: zinsBetrag,
    zinsAb: zinsTage ? zinsAb : '',
    zinsTage,
    zinssatz: zinsTage ? satz : 0,
    gesamt: rundeCent(hauptforderung + gebuehrenBisher + geb + zinsBetrag),
  };
}

// ---------------------------------------------------------------------------
// Unterschriften
// ---------------------------------------------------------------------------
export function unterschrift({ bild, name, ort = '' }, jetzt = new Date()) {
  if (!/^data:image\/png;base64,/.test(bild || '')) throw new Error('Bitte unterschreiben.');
  if (!String(name || '').trim()) throw new Error('Bitte den Namen in Druckbuchstaben eingeben.');
  return { bild, name: String(name).trim(), ort: String(ort || '').trim(), zeitpunkt: jetzt.toISOString(), datum: isoDatum(jetzt) };
}

/** Kennung der erfassten Zeiten: ändert sie sich, gilt die Bestätigung nicht mehr. */
export function zeitenKennung(zeiten = []) {
  const z = [...zeiten].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return `${z.length}:${z.reduce((n, e) => n + dauerMinuten(e), 0)}:${z.map((e) => `${e.datum}${e.von}${e.bis}${e.pause || 0}`).join('|')}`;
}

export function zeitBestaetigungGueltig(projekt) {
  return !!projekt.zeitBestaetigung && projekt.zeitBestaetigung.kennung === zeitenKennung(projekt.zeiten || []);
}

// ---------------------------------------------------------------------------
// Vorlagen: häufige Aufträge ohne KI-Kalkulation wiederverwenden
// ---------------------------------------------------------------------------
export function vorlageAusProjekt(projekt, { id, name, jetzt = new Date().toISOString() }) {
  const positionen = projekt.ergebnis?.positionen || [];
  if (!positionen.length) throw new Error('Das Projekt hat noch keine Positionen.');
  const titel = String(name || '').trim() || anzeigeTitel(projekt);
  return {
    id,
    name: titel.slice(0, 80),
    beschreibung: projekt.beschreibung || '',
    betreff: projekt.ergebnis?.betreff || titel,
    einleitung: projekt.ergebnis?.einleitung || '',
    positionen: JSON.parse(JSON.stringify(positionen)).map(({ annahme, quelle, ...pos }) => ({ ...pos, quelle: 'Vorlage' })),
    erstelltAm: jetzt,
  };
}

/** Neues, fertig kalkuliertes Projekt aus einer Vorlage. */
export function projektAusVorlage(vorlage, { id, kundeId = '', ort = '', jetzt = new Date().toISOString() }) {
  const p = neuesProjekt({ id, beschreibung: vorlage.beschreibung || vorlage.name, ort, jetzt });
  return {
    ...p,
    titel: vorlage.name,
    kundeId,
    status: 'kalkuliert',
    ergebnis: {
      betreff: vorlage.betreff || vorlage.name,
      einleitung: vorlage.einleitung || '',
      positionen: JSON.parse(JSON.stringify(vorlage.positionen || [])).map((pos, i) => ({ ...pos, id: `${id}-${i}` })),
    },
    ausVorlage: vorlage.id,
  };
}

// ---------------------------------------------------------------------------
// Materialliste (Einkauf beim Großhändler)
// ---------------------------------------------------------------------------
export function materialListe(projekt) {
  return (projekt.ergebnis?.positionen || [])
    .map((pos, index) => ({ pos, index }))
    .filter(({ pos }) => artVon(pos) === 'material' && !VARIANTEN[pos.variante])
    .map(({ pos, index }) => ({ schluessel: pos.id || `i${index}`, menge: Number(pos.menge) || 0, einheit: pos.einheit || '', bezeichnung: pos.bezeichnung || '', beschreibung: pos.beschreibung || '', ...(pos.beistellung ? { beistellung: true } : {}) }));
}

export function materialText(projekt, { nurOffen = false } = {}) {
  const abgehakt = projekt.materialAbgehakt || {};
  const zeilen = materialListe(projekt).filter((m) => !nurOffen || !abgehakt[m.schluessel])
    .map((m) => `- ${formatMenge(m.menge)} ${m.einheit} ${m.bezeichnung}`.replace(/\s+/g, ' ').trim());
  return [`Materialliste: ${projekt.ergebnis?.betreff || anzeigeTitel(projekt)}`, projekt.ort ? `Baustelle: ${projekt.ort}` : '', '', ...zeilen].filter((z, i) => z !== '' || i === 2).join('\n');
}

// ---------------------------------------------------------------------------
// Termine je Projekt + Kalender-Datei (iCalendar)
// ---------------------------------------------------------------------------
export function termin({ id, datum, von = '', bis = '', titel = '', notiz = '' }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum || '')) throw new Error('Bitte ein Datum wählen.');
  const uhr = /^([01]?\d|2[0-3]):[0-5]\d$/;
  if (von && !uhr.test(von)) throw new Error('Beginn bitte als Uhrzeit.');
  if (bis && !uhr.test(bis)) throw new Error('Ende bitte als Uhrzeit.');
  if (von && bis && bis <= von) throw new Error('Das Ende muss nach dem Beginn liegen.');
  return { id, datum, von: von || '', bis: von ? bis || '' : '', titel: String(titel || '').trim() || 'Termin', notiz: String(notiz || '').trim() };
}

/** Kommende Termine aller Projekte (ab heute), sortiert. */
export function naechsteTermine(projekte, { heute = isoDatum(new Date()), tage = 14 } = {}) {
  const ende = plusTage(heute, tage);
  return (projekte || []).flatMap((p) => (p.termine || []).map((t) => ({ ...t, projekt: p })))
    .filter((t) => t.datum >= heute && t.datum <= ende)
    .sort((a, b) => `${a.datum}${a.von || '00:00'}`.localeCompare(`${b.datum}${b.von || '00:00'}`));
}

const icsText = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function icsFalten(zeile) {
  const teile = [];
  let rest = zeile;
  while (rest.length > 74) { teile.push(rest.slice(0, 74)); rest = ` ${rest.slice(74)}`; }
  teile.push(rest);
  return teile.join('\r\n');
}

/** iCalendar-Datei (RFC 5545) für Termine; Zeiten als lokale Zeit Europe/Berlin. */
// Zeitzone für Geräte, die Europe/Berlin nicht selbst kennen (RFC 5545 verlangt sie bei TZID)
const VTIMEZONE_BERLIN = [
  'BEGIN:VTIMEZONE', 'TZID:Europe/Berlin',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE',
];

export function kalenderIcs(termine, { projekt = null, firma = '', jetzt = new Date() } = {}) {
  const stempel = jetzt.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const d = (iso) => iso.replace(/-/g, '');
  const ereignisse = termine.map((t) => {
    const p = t.projekt || projekt || {};
    const ort = p.ort || '';
    const beschreibung = [anzeigeTitel(p), t.notiz].filter(Boolean).join('\n');
    const zeit = t.von
      ? [`DTSTART;TZID=Europe/Berlin:${d(t.datum)}T${t.von.replace(':', '').padStart(4, '0')}00`,
         `DTEND;TZID=Europe/Berlin:${d(t.datum)}T${(t.bis || plusStunde(t.von)).replace(':', '').padStart(4, '0')}00`]
      : [`DTSTART;VALUE=DATE:${d(t.datum)}`, `DTEND;VALUE=DATE:${d(plusTage(t.datum, 1))}`];
    return ['BEGIN:VEVENT', `UID:${t.id}@berger-ki`, `DTSTAMP:${stempel}`, ...zeit,
      `SUMMARY:${icsText(`${t.titel}${p.id ? ` – ${anzeigeTitel(p)}` : ''}`)}`,
      ...(ort ? [`LOCATION:${icsText(ort)}`] : []),
      ...(beschreibung ? [`DESCRIPTION:${icsText(beschreibung)}`] : []),
      'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${icsText(firma || 'Crafturio')}//Termine//DE`, 'CALSCALE:GREGORIAN', ...VTIMEZONE_BERLIN, ...ereignisse.flat(), 'END:VCALENDAR']
    .map(icsFalten).join('\r\n') + '\r\n';
}

function plusStunde(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return `${String(Math.min(23, h + 1)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Auswertung
// ---------------------------------------------------------------------------
/** Alle gestellten Rechnungsbelege (inkl. Abschläge und Stornos) mit Betrag. */
export function alleRechnungsbelege(projekte) {
  const liste = [];
  for (const p of projekte || []) {
    const add = (beleg, art) => { const b = belegBetraege(beleg); liste.push({ projekt: p, beleg, art, datum: beleg.datum, netto: rundeCent(b.netto - b.abzuege.netto), gesamt: b.zahlbetrag }); };
    for (const a of p.abschlaege || []) { add(a, 'abschlag'); if (a.storno) add(a.storno, 'storno'); }
    for (const a of p.archiv || []) { add(a.rechnung, 'rechnung'); add(a.storno, 'storno'); }
    for (const g of p.gutschriften || []) add(g, 'storno');
    if (p.rechnung) add(p.rechnung, 'rechnung');
  }
  return liste;
}

export function auswertung(projekte, { jahr = new Date().getFullYear(), heute = isoDatum(new Date()) } = {}) {
  const belege = alleRechnungsbelege(projekte).filter((b) => String(b.datum).startsWith(`${jahr}-`));
  const monate = Array.from({ length: 12 }, (_, i) => ({ monat: i + 1, netto: 0, gesamt: 0 }));
  for (const b of belege) {
    const m = monate[Number(b.datum.slice(5, 7)) - 1];
    m.netto = rundeCent(m.netto + b.netto);
    m.gesamt = rundeCent(m.gesamt + b.gesamt);
  }
  const umsatzNetto = rundeCent(monate.reduce((n, m) => n + m.netto, 0));
  const posten = offenePosten(projekte, heute);
  const angebote = (projekte || []).filter((p) => p.angebot && String(p.angebot.datum).startsWith(`${jahr}-`));
  const angenommen = angebote.filter((p) => p.angebot.unterschrift || ['angenommen', 'berechnet', 'bezahlt'].includes(p.status) || p.rechnung || (p.abschlaege || []).length);
  const abgelehnt = angebote.filter((p) => p.status === 'abgelehnt');
  // Kalkulation vs. Ist: Projekte mit erfasster Zeit und kalkulierten Stunden
  const genauigkeit = (projekte || []).map((p) => {
    const soll = gruppiereNachArt(p.ergebnis?.positionen || []).find((g) => g.id === 'arbeit')?.stunden || 0;
    const ist = zeitStunden(p.zeiten || []);
    return soll > 0 && ist > 0 ? { projekt: p, soll, ist, abweichung: Math.round(((ist - soll) / soll) * 1000) / 10 } : null;
  }).filter(Boolean);
  const kunden = new Map();
  for (const b of belege) {
    const id = b.projekt.kundeId || '';
    if (!id) continue;
    kunden.set(id, rundeCent((kunden.get(id) || 0) + b.netto));
  }
  return {
    jahr,
    monate,
    umsatzNetto,
    offen: rundeCent(posten.reduce((n, o) => n + o.betrag, 0)),
    ueberfaellig: rundeCent(posten.filter((o) => o.ueberfaellig > 0).reduce((n, o) => n + o.betrag, 0)),
    angebote: angebote.length,
    angenommen: angenommen.length,
    abgelehnt: abgelehnt.length,
    quote: angebote.length ? Math.round((angenommen.length / angebote.length) * 100) : null,
    angebotsvolumen: rundeCent(angebote.reduce((n, p) => n + summen(p.angebot.positionen || p.ergebnis?.positionen || []).netto, 0)),
    genauigkeit,
    mittlereAbweichung: genauigkeit.length ? Math.round((genauigkeit.reduce((n, g) => n + g.abweichung, 0) / genauigkeit.length) * 10) / 10 : null,
    topKunden: [...kunden.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([kundeId, netto]) => ({ kundeId, netto })),
  };
}

// ---------------------------------------------------------------------------
// Aufmaß: Mengen aus Maßen (Anzahl × Länge × Breite × Höhe, Abzüge negativ)
// ---------------------------------------------------------------------------
function aufmassZahl(wert, feld) {
  const t = String(wert ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${feld}: bitte eine Zahl ≥ 0 eingeben.`);
  return n;
}

/** Prüft und normalisiert eine Aufmaßzeile. Leere Maße zählen als 1 (nicht genutzt). */
export function aufmassZeile({ id, text, anzahl, laenge, breite, hoehe, abzug } = {}) {
  const z = {
    id: String(id || ''),
    text: String(text || '').trim(),
    anzahl: aufmassZahl(anzahl, 'Anzahl') ?? 1,
    laenge: aufmassZahl(laenge, 'Länge'),
    breite: aufmassZahl(breite, 'Breite'),
    hoehe: aufmassZahl(hoehe, 'Höhe'),
    abzug: abzug === true || abzug === 'on' || abzug === 'true',
  };
  return z;
}

/** Ergebnis einer Zeile (negativ bei Abzug), auf 3 Nachkommastellen. */
export function aufmassWert(z) {
  const faktoren = [z.anzahl ?? 1, z.laenge, z.breite, z.hoehe].filter((x) => x !== null && x !== undefined);
  const w = faktoren.reduce((n, x) => n * Number(x), 1);
  return Math.round((z.abzug ? -w : w) * 1000) / 1000;
}

/** Summe aller Zeilen, auf 2 Nachkommastellen, nie negativ. */
export function aufmassMenge(zeilen) {
  const s = (zeilen || []).reduce((n, z) => n + aufmassWert(z), 0);
  return Math.max(0, Math.round(s * 100) / 100);
}

/** Lesbarer Rechenweg, z. B. "2 × 3,5 × 2,6". */
export function aufmassFormel(z) {
  const f = (n) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 3 }).format(n);
  const teile = [z.anzahl ?? 1, z.laenge, z.breite, z.hoehe].filter((x) => x !== null && x !== undefined);
  const ohneEins = teile.length > 1 && teile[0] === 1 ? teile.slice(1) : teile;
  return `${z.abzug ? 'abzgl. ' : ''}${ohneEins.map(f).join(' × ')}`;
}

/** Übernimmt das Aufmaß in die Kalkulation: Menge der Position = Summe. Leere Liste entfernt das Aufmaß. */
export function mitAufmass(projekt, index, zeilen) {
  const positionen = (projekt.ergebnis?.positionen || []).slice();
  const pos = positionen[index];
  if (!pos) throw new Error('Position nicht gefunden.');
  const sauber = (zeilen || []).map((z) => aufmassZeile(z));
  if (!sauber.length) {
    const { aufmass, ...rest } = pos;
    positionen[index] = rest;
  } else {
    positionen[index] = { ...pos, menge: aufmassMenge(sauber), aufmass: sauber };
  }
  return { ...projekt, ergebnis: { ...projekt.ergebnis, positionen } };
}

/** Positionen mit Aufmaß für das Aufmaßblatt (aus Rechnung, sonst Kalkulation). */
export function aufmassPositionen(projekt) {
  const quelle = projekt.rechnung?.positionen || projekt.ergebnis?.positionen || [];
  return quelle.map((pos, i) => ({ pos, nr: i + 1 })).filter(({ pos }) => pos.aufmass?.length);
}

// ---------------------------------------------------------------------------
// Angebot per Link: Kunde sieht, lädt und unterschreibt ohne Anmeldung
// ---------------------------------------------------------------------------
export const LINK_TAGE = 30;

// Nur was auch auf dem Angebots-PDF steht (keine KI-Annahmen, Fotos, Zeiten).
const LINK_BETRIEB = ['firmenname', 'inhaber', 'strasse', 'plz', 'ort', 'telefon', 'email', 'website', 'steuernummer', 'ustId',
  'iban', 'bic', 'bank', 'kontoinhaber', 'kleinunternehmer', 'steuersatz', 'logoDataUrl', 'logoPosition', 'logoGroesse',
  'angebotSchlusstext', 'widerrufText', 'agbText'];
const LINK_KUNDE = ['firma', 'anrede', 'vorname', 'nachname', 'strasse', 'plz', 'ort', 'kundennummer'];
const LINK_POSITION = ['id', 'art', 'gewerk', 'bezeichnung', 'beschreibung', 'einheit', 'menge', 'einzelpreis', 'aufmass', 'variante', 'alternativZu', 'abschnitt', 'rabatt', 'nachlassProzent', 'nachlassBetrag'];

const nimm = (obj, felder) => Object.fromEntries(felder.filter((f) => obj?.[f] !== undefined && obj?.[f] !== null && obj?.[f] !== '').map((f) => [f, obj[f]]));

/** Kennung der Positionen: ändert sie sich, zeigt der Link einen alten Stand. */
export function positionenKennung(positionen = []) {
  const t = JSON.stringify(positionen.map((p) => nimm(p, LINK_POSITION)));
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return `${positionen.length}:${(h >>> 0).toString(36)}`;
}

/** Inhalt des öffentlichen Link-Dokuments (ohne token/uid, die setzt der Speicher). */
export function linkInhalt(projekt, betrieb, kunde, { detailgrad = 'einzelpreise', jetzt = new Date(), tage = LINK_TAGE } = {}) {
  if (!projekt.angebot?.nummer) throw new Error('Bitte zuerst das Angebot erstellen.');
  if (projekt.angebot.unterschrift) throw new Error('Das Angebot ist bereits unterschrieben.');
  const positionen = (projekt.ergebnis?.positionen || []).map((p) => nimm(p, LINK_POSITION));
  if (!positionen.length) throw new Error('Das Angebot hat keine Positionen.');
  return {
    projektId: projekt.id,
    status: 'offen',
    detailgrad: detailgrad === 'abschnitte' ? 'abschnitte' : 'einzelpreise',
    ablaufAm: new Date(jetzt.getTime() + tage * 86400000).toISOString(),
    betrieb: nimm(betrieb, LINK_BETRIEB),
    kunde: nimm(kunde, LINK_KUNDE),
    projekt: {
      titel: projekt.titel || '',
      ort: projekt.ort || '',
      ergebnis: { betreff: projekt.ergebnis?.betreff || '', positionen },
      angebot: nimm(projekt.angebot, ['nummer', 'datum', 'gueltigBis']),
      ...(linkPakete(projekt, positionen).length ? { pakete: linkPakete(projekt, positionen) } : {}),
      ...((projekt.zahlungsplan || []).length ? { zahlungsplan: projekt.zahlungsplan.map((r) => ({ text: String(r.text || ''), prozent: Number(r.prozent) || 0 })) } : {}),
    },
  };
}

/** Gut/Besser/Best-Pakete fürs Online-Angebot (nur, wenn sie zu den Positionen passen). */
function linkPakete(projekt, positionen) {
  const ids = new Set(variantenPositionen(positionen).map((x) => x.id));
  const pk = Array.isArray(projekt.pakete) ? projekt.pakete : [];
  if (pk.length < 2 || pk.some((x) => (x.wahl || []).some((id) => !ids.has(id)))) return [];
  return pk.filter((x) => ['gut', 'besser', 'best'].includes(x.id)).map((x) => ({ id: x.id, name: String(x.name || '').slice(0, 30), text: String(x.text || '').slice(0, 200), wahl: (x.wahl || []).map(String) }));
}

/** Name des Pakets aus der Wahl ('paket:<id>'), sonst ''. */
export function paketName(projekt, wahl = []) {
  const id = (wahl || []).find((x) => typeof x === 'string' && x.startsWith('paket:'))?.slice(6);
  return id ? (projekt?.pakete || []).find((x) => x.id === id)?.name || '' : '';
}

/** Text, den der Kunde mit seiner Unterschrift bestätigt (wahl = gewählte Bedarfs-/Alternativpositionen). */
export function auftragsText(projekt, betrieb, wahl = []) {
  const a = projekt.angebot;
  const positionen = a.positionen || projekt.ergebnis?.positionen || [];
  const sum = summenMitWahl(positionen, wahl, steuerFuer(betrieb, projekt));
  const gewaehlt = variantenPositionen(positionen).filter((pos) => (wahl || []).includes(pos.id));
  const paket = paketName(projekt, wahl);
  const zusatz = paket ? ` im Paket „${paket}“` : gewaehlt.length ? ` einschließlich ${gewaehlt.length === 1 ? 'der gewählten Position' : `der ${gewaehlt.length} gewählten Positionen`} ${gewaehlt.map((pos) => `„${pos.bezeichnung}“`).join(', ')}` : '';
  return `Hiermit erteile ich den Auftrag gemäß Angebot ${a.nummer} vom ${formatDatum(a.datum)}${zusatz} über ${formatEuro(betrieb.kleinunternehmer ? sum.netto : sum.brutto)}${betrieb.kleinunternehmer ? '' : ' (brutto)'}.`;
}

/** Auftrag mit Wahl übernehmen: Angebot merkt sich die Wahl, das Projekt rechnet mit den beauftragten Positionen. */
export function variantenWahlUebernehmen(projekt, wahl = []) {
  const ids = variantenPositionen(projekt.ergebnis?.positionen || []).map((pos) => pos.id).filter((id) => (wahl || []).includes(id));
  if (!variantenPositionen(projekt.ergebnis?.positionen || []).length) return projekt;
  return {
    ...projekt,
    ergebnis: { ...projekt.ergebnis, positionen: mitVariantenWahl(projekt.ergebnis.positionen, ids) },
    ...(projekt.angebot ? { angebot: { ...projekt.angebot, positionen: projekt.angebot.positionen || projekt.ergebnis.positionen, wahl: ids } } : {}),
  };
}

/** Übernimmt die Antwort des Kunden aus dem Link ins Projekt; null, wenn nichts zu tun ist. */
export function linkAntwortUebernehmen(projekt, link) {
  const l = projekt.angebotLink;
  if (!l || !link || l.status !== 'offen' || !['angenommen', 'abgelehnt'].includes(link.status)) return null;
  const spaet = ['berechnet', 'bezahlt'].includes(projekt.status);
  const angebotLink = { ...l, status: link.status, antwortAm: link.antwortAm || link.antwort?.zeitpunkt || '' };
  if (link.status === 'abgelehnt') {
    return { ...projekt, status: spaet ? projekt.status : 'abgelehnt', angebotLink: { ...angebotLink, grund: link.antwort?.grund || '', name: link.antwort?.name || '' } };
  }
  if (projekt.angebot?.unterschrift) return { ...projekt, angebotLink };
  const u = link.antwort || {};
  const angeboten = link.projekt?.ergebnis?.positionen || projekt.ergebnis?.positionen || [];
  const wahl = Array.isArray(u.wahl) ? u.wahl.filter((id) => typeof id === 'string') : [];
  const neu = {
    ...projekt,
    status: spaet ? projekt.status : 'angenommen',
    angebot: {
      ...projekt.angebot,
      unterschrift: { bild: u.bild, name: u.name, ort: u.ort || '', zeitpunkt: u.zeitpunkt, datum: u.datum, online: true },
      positionen: angeboten,
    },
    angebotLink,
  };
  if (spaet || !variantenPositionen(angeboten).length) return neu;
  const paket = paketName(link.projekt || projekt, wahl) || paketName(projekt, wahl);
  try {
    const ergebnis = variantenWahlUebernehmen(neu, wahl);
    return { ...ergebnis, angebot: { ...ergebnis.angebot, positionen: angeboten, ...(paket ? { paket } : {}) } };
  } catch {
    // Ungültige Wahl (z. B. zwei Alternativen zu einer Position): das Büro entscheidet
    return { ...neu, angebot: { ...neu.angebot, wahl } };
  }
}

// ---------------------------------------------------------------------------
// Anbindung Werkora und Lexware (siehe anbindung.js)
// ---------------------------------------------------------------------------
const kuerze = (s, n) => String(s || '').trim().slice(0, n);

/** Werkora-Kunde (Sammlung kunden) aus einem Berger-KI-Kunden. */
export function werkoraKunde(k, alt = {}) {
  const person = [k.vorname, k.nachname].filter(Boolean).join(' ');
  return {
    ...alt,
    firma: k.firma || person || kundenName(k),
    ansprechpartner: k.firma ? [k.anrede, person].filter(Boolean).join(' ') : (alt.ansprechpartner || ''),
    strasse: k.strasse || '', plz: k.plz || '', ort: k.ort || '',
    telefon: k.telefon || '', email: k.email || '',
    ustId: k.ustId || alt.ustId || '',
    istPrivatperson: !k.firma,
    status: alt.status || 'kunde',
    notizen: alt.notizen ?? '',
    kundennummer: alt.kundennummer ?? '',
    quelle: alt.quelle || 'berger-ki',
  };
}

/** Berger-KI-Kunde aus einem Werkora-Kunden. */
export function kundeAusWerkora(w, { id, jetzt = new Date().toISOString() } = {}) {
  let firma = '', vorname = '', nachname = '', anrede = '';
  if (w.istPrivatperson) {
    const teile = String(w.firma || '').trim().split(/\s+/).filter(Boolean);
    if (['Herr', 'Frau'].includes(teile[0])) anrede = teile.shift();
    nachname = teile.pop() || '';
    vorname = teile.join(' ');
  } else {
    firma = w.firma || '';
    const teile = String(w.ansprechpartner || '').trim().split(/\s+/).filter(Boolean);
    if (['Herr', 'Frau'].includes(teile[0])) anrede = teile.shift();
    nachname = teile.pop() || '';
    vorname = teile.join(' ');
  }
  return {
    id, firma, anrede, vorname, nachname,
    strasse: w.strasse || '', plz: w.plz || '', ort: w.ort || '',
    telefon: w.telefon || '', email: w.email || '', ustId: w.ustId || '',
    werkoraId: w.id, erstelltAm: jetzt,
  };
}

function werkoraStatus(p) {
  if (p.angebot?.unterschrift || ['angenommen', 'berechnet', 'bezahlt'].includes(p.status)) return 'angenommen';
  if (p.status === 'abgelehnt') return 'abgelehnt';
  if (p.status === 'versendet' || p.angebotLink) return 'versendet';
  return 'entwurf';
}

/** Werkora-Angebot (Sammlung angebote) aus dem Angebot eines Projekts. */
export function werkoraAngebot(p, betrieb, { id, kundeId, alt = {}, jetzt = new Date().toISOString() }) {
  if (!p.angebot) throw new Error('Bitte zuerst das Angebot erstellen.');
  const satz = steuerFuer(betrieb, p).steuersatz;
  const positionen = [];
  for (const g of gruppiereNachArt(p.ergebnis?.positionen || [])) {
    positionen.push({ id: `${id}-g${positionen.length}`, typ: 'ueberschrift', bezeichnung: g.titel });
    for (const { pos } of g.positionen) {
      if (VARIANTEN[pos.variante]) continue; // Werkora kennt keine Bedarfs-/Alternativpositionen
      positionen.push({
        id: `${id}-${pos.id || positionen.length}`, bezeichnung: pos.bezeichnung || '', beschreibung: pos.beschreibung || '',
        einheit: pos.einheit || '', menge: Number(pos.menge) || 0, einzelpreis: Number(pos.einzelpreis) || 0, steuersatz: satz,
      });
    }
  }
  const s = summen(p.ergebnis?.positionen || [], steuerFuer(betrieb, p));
  const u = p.angebot.unterschrift;
  return {
    ...alt,
    id, nummer: p.angebot.nummer, kundeId, projektId: alt.projektId || '',
    datum: p.angebot.datum, gueltigBis: p.angebot.gueltigBis,
    status: werkoraStatus(p), betreff: p.ergebnis?.betreff || anzeigeTitel(p),
    notizen: alt.notizen ?? '', positionen,
    steuerart: betrieb.kleinunternehmer ? 'kleinunternehmer' : 'regel',
    unterschriftKunde: u?.bild || alt.unterschriftKunde || '',
    ablehnungsgrund: alt.ablehnungsgrund || '', ablehnungsgrundText: p.angebotLink?.grund || alt.ablehnungsgrundText || '',
    annahmeGrund: alt.annahmeGrund || '', annahmeGrundText: alt.annahmeGrundText || '',
    netto: s.netto, steuer: s.steuer, brutto: s.brutto,
    createdAt: alt.createdAt || jetzt,
    quelle: 'berger-ki', bergerKiProjektId: p.id,
  };
}

/** Lexware-Kontakt (nur Rolle Kunde) aus einem Berger-KI-Kunden. */
export function lexwareKontakt(k) {
  const kontakt = { roles: { customer: {} } };
  if (k.firma) {
    kontakt.company = { name: kuerze(k.firma, 255) };
    if (k.ustId) kontakt.company.vatRegistrationId = kuerze(k.ustId, 30);
    if (k.nachname) kontakt.company.contactPersons = [{ salutation: k.anrede || '', firstName: kuerze(k.vorname, 50), lastName: kuerze(k.nachname, 50), primary: true }];
  } else {
    kontakt.person = { salutation: k.anrede || '', firstName: kuerze(k.vorname, 50), lastName: kuerze(k.nachname || kundenName(k), 50) };
  }
  if (k.strasse || k.plz || k.ort) kontakt.addresses = { billing: [{ street: kuerze(k.strasse, 100), zip: kuerze(k.plz, 10), city: kuerze(k.ort, 100), countryCode: 'DE' }] };
  if (k.email) kontakt.emailAddresses = { business: [k.email] };
  if (k.telefon) kontakt.phoneNumbers = { business: [k.telefon] };
  return kontakt;
}

/** Name, unter dem der Kunde in Lexware gesucht wird. */
export function lexwareSuchname(k) {
  return k.firma || k.nachname || kundenName(k);
}

/** Passt ein Lexware-Kontakt aus der Suche zum Kunden? */
export function lexwareKontaktPasst(c, k) {
  const gleich = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  if (!c?.roles?.customer) return false;
  if (k.firma) return gleich(c.company?.name, k.firma);
  return gleich(c.person?.lastName, k.nachname) && (!k.vorname || gleich(c.person?.firstName, k.vorname));
}

const lexZeit = (datum) => `${datum}T12:00:00.000+01:00`;

/** Lexware-Angebot (Entwurf) aus dem Angebot eines Projekts. */
export function lexwareAngebot(p, betrieb, contactId) {
  if (!p.angebot) throw new Error('Bitte zuerst das Angebot erstellen.');
  const st = steuerFuer(betrieb, p);
  const satz = st.steuersatz;
  const alle = (p.ergebnis?.positionen || []).filter((pos) => Number(pos.menge) > 0 && !istNachlass(pos));
  const nl = nachlassVon(p.ergebnis?.positionen || []);
  const item = (pos) => ({
    type: 'custom',
    name: kuerze(pos.bezeichnung || 'Position', 255),
    ...(pos.beschreibung ? { description: kuerze(pos.beschreibung, 2000) } : {}),
    quantity: Math.round(Number(pos.menge) * 10000) / 10000,
    unitName: kuerze(pos.einheit || 'Stk.', 20),
    unitPrice: { currency: 'EUR', netAmount: Math.round(Number(pos.einzelpreis) * 10000) / 10000, taxRatePercentage: satz },
    ...(rabattVon(pos) ? { discountPercentage: rabattVon(pos) } : {}),
  });
  // Alternativen hängen als Unterposition an ihrer Bezugsposition, Bedarfspositionen sind "optional"
  const unter = (pos) => alle.filter((x) => alternativBezug(alle, x)?.id === pos.id).map((x) => ({ ...item(x), alternative: true }));
  const zeile = (pos) => {
    const subItems = VARIANTEN[pos.variante] ? [] : unter(pos);
    return { ...item(pos), ...(VARIANTEN[pos.variante] ? { optional: true } : {}), ...(subItems.length ? { subItems } : {}) };
  };
  const haupt = alle.filter((pos) => !alternativBezug(alle, pos));
  // Eigene Gliederung: je Titel eine Textzeile, darunter die Positionen
  const lineItems = hatGliederung(haupt)
    ? gruppiere(haupt).flatMap((g) => [{ type: 'text', name: kuerze(g.titel, 255), description: `Zwischensumme netto ${formatEuro(g.netto)}` }, ...g.positionen.map(({ pos }) => zeile(pos))])
    : haupt.map(zeile);
  if (!lineItems.some((x) => x.type !== 'text')) throw new Error('Das Angebot hat keine Positionen.');
  if (lineItems.reduce((n, x) => n + 1 + (x.subItems?.length || 0), 0) > 300) throw new Error('Lexware erlaubt höchstens 300 Positionen.');
  const q = {
    voucherDate: lexZeit(p.angebot.datum),
    expirationDate: lexZeit(p.angebot.gueltigBis || p.angebot.datum),
    address: { contactId },
    lineItems,
    totalPrice: { currency: 'EUR', ...(nl ? (nl.prozent ? { totalDiscountPercentage: nl.prozent } : { totalDiscountAbsolute: nl.betrag }) : {}) },
    taxConditions: { taxType: LEXWARE_STEUERART[st.kleinunternehmer ? 'klein' : st.steuerart] || 'net' },
    title: 'Angebot',
    introduction: kuerze([p.ergebnis?.betreff, p.ergebnis?.einleitung].filter(Boolean).join('\n\n'), 2000),
    remark: kuerze([`Unsere Angebotsnummer: ${p.angebot.nummer}`,
      (p.zahlungsplan || []).length ? `Zahlungsplan:\n${p.zahlungsplan.map((r, i) => `${i + 1}. ${formatMenge(r.prozent)} % ${r.text}`).join('\n')}` : '',
      schlusstextFuerBeleg(betrieb, 'angebot', p.angebot)].filter(Boolean).join('\n\n'), 2000),
  };
  if (betrieb.kleinunternehmer) q.taxConditions.taxTypeNote = 'Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.';
  else if (steuerHinweis(st.steuerart)) q.taxConditions.taxTypeNote = steuerHinweis(st.steuerart);
  return q;
}

// Lexware-Steuerart (taxConditions.taxType) je Steuerart
const LEXWARE_STEUERART = { klein: 'vatfree', pv: 'photovoltaicEquipment', '13b': 'constructionService13b' };

// Lexware-Buchungskategorien (feste IDs, für alle Lexware-Konten gleich)
export const LEXWARE_KATEGORIE = {
  einnahmen: '8f8664a1-fd86-11e1-a21f-0800200c9a66',
  kleinunternehmer: 'f5c7fee8-f184-4e7a-ab04-8f7e7ad6c207',
};

/**
 * Lexware-Beleg (Buchhaltung) für eine in Berger KI ausgestellte Rechnung,
 * Abschlags- oder Stornorechnung - mit der Berger-KI-Nummer, damit es
 * keinen zweiten Nummernkreis gibt. Bei der Schlussrechnung werden die schon
 * gebuchten Abschläge abgezogen (die sind eigene Belege).
 */
export function lexwareBeleg(beleg, contactId) {
  const b = belegBetraege(beleg);
  const f = beleg.storno ? -1 : 1;
  const netto = rundeCent(f * (b.netto - b.abzuege.netto));
  const steuer = rundeCent(f * (b.steuer - b.abzuege.steuer));
  if (!(netto > 0)) throw new Error('Nach Abzug der Abschläge bleibt kein Betrag – nichts zu buchen.');
  const satz = beleg.kleinunternehmer ? 0 : Number(beleg.steuersatz) || 0;
  return {
    type: beleg.storno ? 'salescreditnote' : 'salesinvoice',
    voucherNumber: beleg.nummer,
    voucherDate: beleg.datum,
    ...(beleg.faelligAm ? { dueDate: beleg.faelligAm } : {}),
    ...(beleg.leistungBis ? { shippingDate: beleg.leistungBis } : {}),
    taxType: 'net',
    contactId,
    totalGrossAmount: rundeCent(netto + steuer),
    totalTaxAmount: steuer,
    voucherItems: [{ amount: netto, taxAmount: steuer, taxRatePercent: satz, categoryId: beleg.kleinunternehmer ? LEXWARE_KATEGORIE.kleinunternehmer : LEXWARE_KATEGORIE.einnahmen }],
    remark: kuerze([`Crafturio: ${beleg.gutschrift ? `Gutschrift zu ${beleg.bezug?.nummer || ''}${beleg.grund ? ` (${beleg.grund})` : ''}` : beleg.storno ? `Storno zu ${beleg.bezug?.nummer || ''}` : beleg.betreff || beleg.text || ''}`, steuerHinweis(beleg.steuerart)].filter(Boolean).join(' – '), 1000),
  };
}

/** Setzt Felder an einem Rechnungsbeleg (auch Abschlag oder Storno), gefunden über die Nummer. */
export function mitBelegFeldern(p, nummer, felder) {
  const setze = (b) => (b && b.nummer === nummer ? { ...b, ...felder } : b);
  return {
    ...p,
    rechnung: setze(p.rechnung),
    abschlaege: (p.abschlaege || []).map((a) => ({ ...setze(a), ...(a.storno ? { storno: setze(a.storno) } : {}) })),
    archiv: (p.archiv || []).map((e) => ({ ...e, rechnung: setze(e.rechnung), storno: setze(e.storno) })),
    ...(p.gutschriften ? { gutschriften: p.gutschriften.map(setze) } : {}),
  };
}

// ---------------------------------------------------------------------------
// Nachträge: Zusatzleistungen zu einem laufenden Auftrag. Jeder Nachtrag ist
// ein kleines eigenes Angebot (Nummer = Angebotsnummer + "-N1"). Vom Kunden
// beauftragte Nachträge fließen in Abschläge und Schlussrechnung ein.
// ---------------------------------------------------------------------------
export const NACHTRAG_STATUS = { offen: 'Offen', angenommen: 'Beauftragt', abgelehnt: 'Abgelehnt' };

function nachtragsPosition(pos = {}) {
  const zahl = (w) => Number(String(w ?? '').replace(/\s/g, '').replace(',', '.'));
  const bezeichnung = String(pos.bezeichnung || '').trim();
  const menge = zahl(pos.menge);
  const einzelpreis = zahl(pos.einzelpreis);
  if (!bezeichnung) throw new Error('Bitte eine Bezeichnung eingeben.');
  if (!Number.isFinite(menge) || menge <= 0) throw new Error('Bitte eine Menge größer 0 eingeben.');
  if (!Number.isFinite(einzelpreis) || einzelpreis < 0) throw new Error('Bitte einen Einzelpreis ≥ 0 eingeben.');
  const art = POSITIONS_ARTEN.some((a) => a.id === pos.art) ? pos.art : 'sonstiges';
  return {
    art,
    bezeichnung,
    beschreibung: String(pos.beschreibung || '').trim(),
    menge: Math.round(menge * 1000) / 1000,
    einheit: String(pos.einheit || '').trim() || (art === 'arbeit' ? 'Std.' : 'Stk.'),
    einzelpreis: rundeCent(einzelpreis),
  };
}

/** Legt einen neuen Nachtrag an (nur bei vorhandenem Angebot, solange keine Schlussrechnung gestellt ist). */
export function neuerNachtrag(projekt, { id, titel = '', grund = '', positionen = [] } = {}, jetzt = new Date()) {
  if (!projekt.angebot) throw new Error('Nachträge gibt es erst, wenn ein Angebot erstellt wurde.');
  if (projekt.rechnung) throw new Error('Die Schlussrechnung ist schon gestellt – bitte zuerst stornieren.');
  const liste = projekt.nachtraege || [];
  const lfd = liste.length + 1;
  const n = {
    id: String(id || `n${lfd}`),
    lfd,
    nummer: `${projekt.angebot.nummer}-N${lfd}`,
    datum: isoDatum(jetzt),
    titel: String(titel || '').trim() || `Nachtrag ${lfd}`,
    grund: String(grund || '').trim(),
    positionen: positionen.map(nachtragsPosition),
    status: 'offen',
    unterschrift: null,
  };
  return { ...projekt, nachtraege: [...liste, n] };
}

/** Ändert einen Nachtrag (nur solange er offen ist). aendern(n) liefert den neuen Nachtrag. */
export function aendereNachtrag(projekt, nachtragId, aendern) {
  const liste = projekt.nachtraege || [];
  const i = liste.findIndex((n) => n.id === nachtragId);
  if (i < 0) throw new Error('Nachtrag nicht gefunden.');
  if (liste[i].status !== 'offen') throw new Error('Ein beauftragter oder abgelehnter Nachtrag kann nicht mehr geändert werden.');
  const neu = aendern(liste[i]);
  const nachtraege = liste.slice();
  nachtraege[i] = { ...neu, positionen: (neu.positionen || []).map(nachtragsPosition) };
  return { ...projekt, nachtraege };
}

/** Kunde beauftragt den Nachtrag (mit Unterschrift) oder lehnt ihn ab. */
export function entscheideNachtrag(projekt, nachtragId, { angenommen, unterschrift: u = null } = {}, jetzt = new Date()) {
  if (projekt.rechnung) throw new Error('Die Schlussrechnung ist schon gestellt – bitte zuerst stornieren.');
  const liste = projekt.nachtraege || [];
  const i = liste.findIndex((n) => n.id === nachtragId);
  if (i < 0) throw new Error('Nachtrag nicht gefunden.');
  if (angenommen && !(liste[i].positionen || []).length) throw new Error('Der Nachtrag hat noch keine Positionen.');
  const nachtraege = liste.slice();
  nachtraege[i] = { ...liste[i], status: angenommen ? 'angenommen' : 'abgelehnt', entschiedenAm: isoDatum(jetzt), unterschrift: angenommen ? u : null };
  return { ...projekt, nachtraege };
}

/** Beauftragte Nachträge. */
export function beauftragteNachtraege(projekt) {
  return (projekt.nachtraege || []).filter((n) => n.status === 'angenommen');
}

/** Positionen der beauftragten Nachträge, gekennzeichnet mit der Nachtragsnummer. */
export function nachtragsPositionen(projekt) {
  return beauftragteNachtraege(projekt).flatMap((n) => (n.positionen || []).map((pos) => ({
    ...pos, bezeichnung: `Nachtrag ${n.lfd}: ${pos.bezeichnung}`, nachtrag: n.nummer,
  })));
}

/** Alles, was beauftragt ist: Hauptauftrag + beauftragte Nachträge. */
export function auftragsPositionen(projekt) {
  return [...(projekt.ergebnis?.positionen || []), ...nachtragsPositionen(projekt)];
}

// ---------------------------------------------------------------------------
// Einbehalte: Der Kunde behält einen Teil der Rechnung als Sicherheit ein
// (Sicherheitseinbehalt bis zur Abnahme/Mängelbeseitigung, Gewährleistungs-
// einbehalt bis zum Ende der Gewährleistung). Die Rechnung gilt als bezahlt,
// der Einbehalt bleibt bis zur Freigabe offen.
// ---------------------------------------------------------------------------
export const EINBEHALT_ARTEN = {
  sicherheit: { titel: 'Sicherheitseinbehalt', monate: 3 },
  gewaehrleistung: { titel: 'Gewährleistungseinbehalt', monate: 60 },
};

/** Prüft die Angaben zu einem Einbehalt. Betrag fest oder in Prozent vom Zahlbetrag. */
export function einbehalt({ art = 'gewaehrleistung', prozent, betrag, freigabeAm, notiz = '' } = {}, zahlbetrag, heute = isoDatum(new Date())) {
  const typ = EINBEHALT_ARTEN[art] ? art : 'gewaehrleistung';
  let wert = Number(String(betrag ?? '').replace(',', '.'));
  const pz = Number(String(prozent ?? '').replace(',', '.'));
  let anteil = null;
  if (!(wert > 0)) {
    if (!(pz > 0) || pz >= 100) throw new Error('Bitte den einbehaltenen Betrag oder Prozentsatz (unter 100) eingeben.');
    wert = (Number(zahlbetrag) || 0) * pz / 100;
    anteil = pz;
  }
  wert = rundeCent(wert);
  if (!(wert > 0)) throw new Error('Der Einbehalt muss größer als 0 sein.');
  if (wert >= (Number(zahlbetrag) || 0)) throw new Error('Der Einbehalt muss kleiner als der Rechnungsbetrag sein.');
  let frei = String(freigabeAm || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(frei)) {
    const d = new Date(`${heute}T12:00:00`);
    d.setMonth(d.getMonth() + EINBEHALT_ARTEN[typ].monate);
    frei = isoDatum(d);
  }
  return { art: typ, titel: EINBEHALT_ARTEN[typ].titel, betrag: wert, prozent: anteil, freigabeAm: frei, notiz: String(notiz || '').trim(), erhalten: false, erhaltenAm: '' };
}

/** Alle noch nicht ausgezahlten Einbehalte, fällige zuerst. */
export function offeneEinbehalte(projekte, heute = isoDatum(new Date())) {
  return (projekte || [])
    .filter((p) => p.rechnung?.einbehalt && !p.rechnung.einbehalt.erhalten)
    .map((p) => ({ projekt: p, einbehalt: p.rechnung.einbehalt, faellig: p.rechnung.einbehalt.freigabeAm <= heute }))
    .sort((a, b) => a.einbehalt.freigabeAm.localeCompare(b.einbehalt.freigabeAm));
}

// ---------------------------------------------------------------------------
// Startseite: Kennzahlen und „Braucht dich“-Liste
// ---------------------------------------------------------------------------
export const NACHFASSEN_TAGE = 7;
const BEAUFTRAGT = ['angenommen', 'berechnet', 'bezahlt'];

export function startUebersicht(projekte, { heute = isoDatum(new Date()) } = {}) {
  const liste = projekte || [];
  const posten = offenePosten(liste, heute);
  const einbehalte = offeneEinbehalte(liste, heute);
  const netto = (pos) => summen(pos).netto;
  const auftraege = liste.filter((p) => p.status === 'angenommen' && !p.rechnung);
  const angeboteOffen = liste.filter((p) => p.status === 'versendet' && p.angebot);
  const entschieden = liste.filter((p) => p.angebot && (BEAUFTRAGT.includes(p.status) || p.status === 'abgelehnt'));
  const kennzahlen = {
    offen: rundeCent(posten.reduce((n, o) => n + o.betrag, 0)),
    offenAnzahl: posten.length,
    ueberfaellig: rundeCent(posten.filter((o) => o.ueberfaellig > 0).reduce((n, o) => n + o.betrag, 0)),
    auftragsbestand: rundeCent(auftraege.reduce((n, p) => n + netto(auftragsPositionen(p)), 0)),
    auftraege: auftraege.length,
    angeboteOffen: rundeCent(angeboteOffen.reduce((n, p) => n + netto(p.angebot.positionen || p.ergebnis?.positionen || []), 0)),
    angeboteOffenAnzahl: angeboteOffen.length,
    quote: entschieden.length ? Math.round((entschieden.filter((p) => p.status !== 'abgelehnt').length / entschieden.length) * 100) : null,
    einbehalte: rundeCent(einbehalte.reduce((n, e) => n + e.einbehalt.betrag, 0)),
  };

  const aufgaben = [];
  const add = (a) => aufgaben.push(a);
  for (const o of posten.filter((x) => x.ueberfaellig > 0)) {
    add({ art: 'mahnen', prio: 1, projekt: o.projekt, betrag: o.betrag, titel: `${o.art === 'abschlag' ? 'Abschlag' : 'Rechnung'} ${o.beleg.nummer} überfällig`, sub: `seit ${o.ueberfaellig} Tag${o.ueberfaellig === 1 ? '' : 'en'}${o.letzteMahnung ? ` · ${o.letzteMahnung.titel} vom ${formatDatum(o.letzteMahnung.datum)}` : ''}` });
  }
  for (const p of liste) {
    for (const t of p.termine || []) {
      if (t.datum === heute) add({ art: 'termin', prio: 2, projekt: p, titel: `Heute: ${t.titel}${t.von ? ` um ${t.von}` : ''}`, sub: p.ort || '' });
    }
    if (p.status === 'versendet' && p.angebot) {
      const seit = p.nachgefasstAm && p.nachgefasstAm > p.angebot.datum ? p.nachgefasstAm : p.angebot.datum;
      const tage = tageZwischen(seit, heute);
      if (tage >= NACHFASSEN_TAGE) {
        const abgelaufen = p.angebot.gueltigBis && p.angebot.gueltigBis < heute;
        add({ art: 'nachfassen', prio: 3, projekt: p, titel: 'Angebot nachfassen', sub: `${p.angebot.nummer} · ${p.nachgefasstAm ? `zuletzt nachgefasst vor ${tage} Tagen` : `seit ${tage} Tagen ohne Antwort`}${abgelaufen ? ' · Gültigkeit abgelaufen' : ''}` });
      }
    }
    for (const n of p.nachtraege || []) {
      if (n.status === 'offen' && (n.positionen || []).length && tageZwischen(n.datum, heute) >= 3) {
        add({ art: 'nachtrag', prio: 4, projekt: p, titel: `${n.titel} noch nicht beauftragt`, sub: `${n.nummer} vom ${formatDatum(n.datum)}` });
      }
    }
    const ueberfaelligeMaengel = (p.maengel || []).filter((m) => m.status !== 'erledigt' && m.frist && m.frist < heute);
    if (ueberfaelligeMaengel.length) {
      add({ art: 'mangel', prio: 3, projekt: p, titel: `${ueberfaelligeMaengel.length} ${ueberfaelligeMaengel.length === 1 ? 'Mangel' : 'Mängel'} über der Frist`, sub: ueberfaelligeMaengel[0].text.slice(0, 60) });
    } else {
      // bald fällig (nächste 7 Tage, heute eingeschlossen)
      const bis = plusTage(heute, 7);
      const bald = (p.maengel || []).filter((m) => m.status !== 'erledigt' && m.frist && m.frist >= heute && m.frist <= bis)
        .sort((a, b) => a.frist.localeCompare(b.frist));
      if (bald.length) add({ art: 'mangel', prio: 4, projekt: p, titel: `${bald.length} ${bald.length === 1 ? 'Mangel' : 'Mängel'} bis ${formatDatum(bald[0].frist)} beseitigen`, sub: bald[0].text.slice(0, 60) });
    }
    if (p.status === 'angenommen' && !p.rechnung && p.abnahme) {
      add({ art: 'rechnung', prio: 4, projekt: p, titel: 'Abgenommen – Rechnung stellen', sub: `Abnahme vom ${formatDatum(p.abnahme.datum)}` });
    }
    if (['entwurf', 'fragen'].includes(p.status) && p.erstelltAm && tageZwischen(p.erstelltAm.slice(0, 10), heute) >= 2) {
      add({ art: 'kalkulieren', prio: 6, projekt: p, titel: 'Kalkulation abschließen', sub: p.fragen?.length ? 'Rückfragen offen' : 'noch nicht kalkuliert' });
    }
  }
  for (const e of einbehalte.filter((x) => x.faellig)) {
    add({ art: 'einbehalt', prio: 5, projekt: e.projekt, betrag: e.einbehalt.betrag, titel: `${e.einbehalt.titel} zurückfordern`, sub: `freigegeben seit ${formatDatum(e.einbehalt.freigabeAm)} · Rechnung ${e.projekt.rechnung.nummer}` });
  }
  aufgaben.sort((a, b) => a.prio - b.prio);
  return { kennzahlen, aufgaben, einbehalte };
}

// ---------------------------------------------------------------------------
// Projekt-Board (Spalten nach Status)
// ---------------------------------------------------------------------------
export const BOARD_SPALTEN = [
  { id: 'anfrage', titel: 'Anfrage', status: ['entwurf', 'fragen', 'kalkuliert'] },
  { id: 'angebot', titel: 'Angebot raus', status: ['versendet'] },
  { id: 'auftrag', titel: 'Auftrag', status: ['angenommen'] },
  { id: 'rechnung', titel: 'Abgerechnet', status: ['berechnet'] },
  { id: 'bezahlt', titel: 'Bezahlt', status: ['bezahlt'] },
  { id: 'abgelehnt', titel: 'Abgelehnt', status: ['abgelehnt'] },
];

export function boardSpalte(p) {
  return (BOARD_SPALTEN.find((s) => s.status.includes(p.status)) || BOARD_SPALTEN[0]).id;
}

/**
 * Neuer Status, wenn eine Karte in eine Spalte gezogen wird. Wirft einen
 * Fehler mit Erklärung, wenn der Schritt so nicht geht (z. B. Rechnung
 * muss über den Rechnungsdialog gestellt werden).
 */
export function statusFuerSpalte(p, spalte) {
  if (boardSpalte(p) === spalte) return p.status;
  if (spalte === 'anfrage') {
    if (p.rechnung) throw new Error('Das Projekt hat schon eine Rechnung.');
    if (!p.ergebnis) return p.status;
    return 'kalkuliert';
  }
  if (spalte === 'angebot' || spalte === 'auftrag' || spalte === 'abgelehnt') {
    if (p.rechnung) throw new Error('Das Projekt hat schon eine Rechnung – bitte zuerst stornieren.');
    if (!p.angebot) throw new Error('Bitte zuerst ein Angebot erstellen.');
    return { angebot: 'versendet', auftrag: 'angenommen', abgelehnt: 'abgelehnt' }[spalte];
  }
  if (spalte === 'rechnung') {
    if (!p.rechnung) throw new Error('Die Rechnung bitte im Projekt erstellen.');
    return 'berechnet';
  }
  if (spalte === 'bezahlt') {
    if (!p.rechnung) throw new Error('Ohne Rechnung kann nichts bezahlt sein.');
    return 'bezahlt';
  }
  throw new Error('Unbekannte Spalte.');
}

// ---------------------------------------------------------------------------
// Suche über Projekte und Kunden
// ---------------------------------------------------------------------------
const normal = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');

// Eigene Datenfelder (betrieb.felder) sind mit durchsuchbar.
const eigeneFeldwerte = (o) => Object.values(o?.felder || {}).filter((v) => typeof v === 'string' || typeof v === 'number').map((v) => [String(v), 2]);

export function suche(text, { projekte = [], kunden = [] } = {}) {
  const woerter = normal(text).split(/\s+/).filter(Boolean);
  if (!woerter.length) return { projekte: [], kunden: [] };
  const kundenById = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const bewerte = (felder) => {
    let punkte = 0;
    for (const w of woerter) {
      let best = 0;
      for (const [wert, gewicht] of felder) {
        const t = normal(wert);
        if (!t) continue;
        if (t === w) best = Math.max(best, gewicht * 3);
        else if (t.startsWith(w) || t.includes(` ${w}`)) best = Math.max(best, gewicht * 2);
        else if (t.includes(w)) best = Math.max(best, gewicht);
      }
      if (!best) return 0;
      punkte += best;
    }
    return punkte;
  };
  const kundeFelder = (k) => [[kundenName(k), 5], [k.firma, 4], [k.nachname, 4], [k.vorname, 3], [k.ort, 2], [k.strasse, 2], [k.email, 2], [k.telefon, 2], [k.kundennummer, 5], [k.notizen, 1], ...eigeneFeldwerte(k)];
  const pr = projekte.map((p) => {
    const k = kundenById[p.kundeId];
    const nummern = [p.angebot?.nummer, p.rechnung?.nummer, ...(p.abschlaege || []).map((a) => a.nummer), ...(p.nachtraege || []).map((n) => n.nummer), ...(p.archiv || []).map((a) => a.rechnung?.nummer)];
    const felder = [[anzeigeTitel(p), 5], [p.beschreibung, 1], [p.ort, 2], ...nummern.map((n) => [n, 5]),
      ...(p.ergebnis?.positionen || []).map((x) => [x.bezeichnung, 1]), ...eigeneFeldwerte(p), ...(k ? kundeFelder(k).map(([w, g]) => [w, Math.min(g, 3)]) : [])];
    return { projekt: p, punkte: bewerte(felder) };
  }).filter((x) => x.punkte > 0).sort((a, b) => b.punkte - a.punkte || (b.projekt.geaendertAm || '').localeCompare(a.projekt.geaendertAm || ''));
  const kr = kunden.map((k) => ({ kunde: k, punkte: bewerte(kundeFelder(k)) })).filter((x) => x.punkte > 0).sort((a, b) => b.punkte - a.punkte);
  return { projekte: pr.map((x) => x.projekt), kunden: kr.map((x) => x.kunde) };
}

// ---------------------------------------------------------------------------
// Bautagebuch: ein Eintrag je Tag und Baustelle (Wetter, Anwesende,
// ausgeführte Arbeiten, Besonderheiten / Behinderungen).
// ---------------------------------------------------------------------------
export const WETTER = ['sonnig', 'heiter', 'bewölkt', 'Regen', 'Schnee', 'Frost', 'Sturm'];

export function tagebuchEintrag({ id, datum, wetter = '', temperatur = '', anwesend = '', arbeiten = '', besonderheiten = '' } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(datum || ''))) throw new Error('Bitte ein Datum angeben.');
  const text = String(arbeiten || '').trim();
  if (!text) throw new Error('Bitte eintragen, was gemacht wurde.');
  const t = String(temperatur ?? '').trim().replace(',', '.').replace(/\s*°?\s*c?$/i, '');
  if (t && !Number.isFinite(Number(t))) throw new Error('Temperatur bitte als Zahl (z. B. 8).');
  return {
    id: String(id || ''),
    datum,
    wetter: WETTER.includes(wetter) ? wetter : '',
    temperatur: t ? Math.round(Number(t)) : null,
    anwesend: String(anwesend || '').trim(),
    arbeiten: text,
    besonderheiten: String(besonderheiten || '').trim(),
  };
}

/** Speichert einen Eintrag (neu oder ersetzt den mit gleicher id), sortiert nach Datum. */
export function mitTagebuch(projekt, eintrag) {
  const liste = (projekt.tagebuch || []).filter((e) => e.id !== eintrag.id);
  return { ...projekt, tagebuch: [...liste, eintrag].sort((a, b) => a.datum.localeCompare(b.datum)) };
}

/** Vorschlag für „Anwesend“ aus der Zeiterfassung des Tages (Name + Stunden). */
export function anwesendAusZeiten(projekt, datum) {
  const proPerson = new Map();
  for (const z of (projekt.zeiten || []).filter((x) => x.datum === datum)) {
    const name = z.mitarbeiter || 'ohne Namen';
    proPerson.set(name, (proPerson.get(name) || 0) + dauerMinuten(z));
  }
  return [...proPerson.entries()].map(([name, min]) => `${name} (${formatMenge(Math.round((min / 60) * 100) / 100)} Std.)`).join(', ');
}

/** Notizen der Zeiterfassung eines Tages als Stichworte für die KI. */
export function stichworteAusZeiten(projekt, datum) {
  return (projekt.zeiten || []).filter((z) => z.datum === datum && z.notiz).map((z) => z.notiz).join('; ');
}

// ---------------------------------------------------------------------------
// Mängelliste
// ---------------------------------------------------------------------------
export function mangel({ id, text, ort = '', frist = '', zustaendig = '' } = {}) {
  const t = String(text || '').trim();
  if (!t) throw new Error('Bitte den Mangel beschreiben.');
  if (frist && !/^\d{4}-\d{2}-\d{2}$/.test(frist)) throw new Error('Frist bitte als Datum.');
  return { id: String(id || ''), text: t, ort: String(ort || '').trim(), frist: frist || '', zustaendig: String(zustaendig || '').trim(), status: 'offen', erledigtAm: '', fotoId: '' };
}

/** Übernimmt die Mängel aus dem Abnahmeprotokoll (eine Zeile = ein Mangel), ohne Doppelte. */
export function maengelAusAbnahme(projekt, uidFn) {
  const a = projekt.abnahme;
  if (!a?.maengel) return projekt;
  const vorhanden = new Set((projekt.maengel || []).map((m) => m.text.toLowerCase()));
  const neu = String(a.maengel).split(/\r?\n/).map((z) => z.replace(/^\s*[-•*\d.)]+\s*/, '').trim()).filter(Boolean)
    .filter((t) => !vorhanden.has(t.toLowerCase()))
    .map((t) => ({ ...mangel({ id: uidFn(), text: t, frist: a.frist || '' }), quelle: 'abnahme' }));
  return neu.length ? { ...projekt, maengel: [...(projekt.maengel || []), ...neu] } : projekt;
}

export function offeneMaengel(projekt) {
  return (projekt.maengel || []).filter((m) => m.status !== 'erledigt');
}

// ---------------------------------------------------------------------------
// Baustellenende-Checkliste
// ---------------------------------------------------------------------------
export const CHECKLISTE_STANDARD = [
  { id: 'sauber', text: 'Arbeitsbereich besenrein / gereinigt' },
  { id: 'abfall', text: 'Abfall und Verpackung mitgenommen bzw. entsorgt' },
  { id: 'werkzeug', text: 'Werkzeug, Leitern und Restmaterial eingesammelt' },
  { id: 'pruefung', text: 'Funktion geprüft / Mess- und Prüfprotokoll erstellt' },
  { id: 'fotos', text: 'Fotos vom fertigen Zustand gemacht' },
  { id: 'einweisung', text: 'Kunde eingewiesen, Unterlagen übergeben' },
  { id: 'zeiten', text: 'Arbeitszeiten und Material vollständig erfasst' },
  { id: 'abnahme', text: 'Abnahme mit dem Kunden gemacht' },
];

/** Punkte der Checkliste: Standard (oder eigene Liste des Betriebs) + projekteigene Punkte. */
export function checklistePunkte(projekt, betrieb = {}) {
  const basis = Array.isArray(betrieb.checkliste) && betrieb.checkliste.length
    ? betrieb.checkliste.map((text, i) => ({ id: `b${i}`, text }))
    : CHECKLISTE_STANDARD;
  const extra = (projekt.checkliste?.extra || []).map((e) => ({ id: e.id, text: e.text, extra: true }));
  const erledigt = projekt.checkliste?.erledigt || {};
  return [...basis, ...extra].map((p) => ({ ...p, erledigt: !!erledigt[p.id] || (p.id === 'abnahme' && !!projekt.abnahme), am: erledigt[p.id] || '' }));
}

export function hakeCheckliste(projekt, punktId, an, jetzt = new Date()) {
  const cl = projekt.checkliste || {};
  const erledigt = { ...(cl.erledigt || {}) };
  if (an) erledigt[punktId] = isoDatum(jetzt); else delete erledigt[punktId];
  return { ...projekt, checkliste: { ...cl, erledigt } };
}

export function checklisteZusatz(projekt, { id, text }) {
  const t = String(text || '').trim();
  if (!t) throw new Error('Bitte einen Text eingeben.');
  const cl = projekt.checkliste || {};
  return { ...projekt, checkliste: { ...cl, extra: [...(cl.extra || []), { id: String(id), text: t }] } };
}

export function checklisteStand(projekt, betrieb = {}) {
  const punkte = checklistePunkte(projekt, betrieb);
  return { erledigt: punkte.filter((p) => p.erledigt).length, gesamt: punkte.length };
}

// ---------------------------------------------------------------------------
// Stundenzettel-Export (alle Projekte, Zeitraum, optional ein Mitarbeiter)
// ---------------------------------------------------------------------------
export function stundenzettel(projekte, { von, bis, mitarbeiter = '' } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(von || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(bis || ''))) throw new Error('Bitte einen Zeitraum wählen.');
  if (bis < von) throw new Error('Das Ende des Zeitraums liegt vor dem Anfang.');
  const wer = String(mitarbeiter || '').trim();
  const zeilen = (projekte || []).flatMap((p) => (p.zeiten || []).map((z) => ({ ...z, projekt: p })))
    .filter((z) => z.datum >= von && z.datum <= bis && (!wer || (z.mitarbeiter || '') === wer))
    .map((z) => ({ datum: z.datum, mitarbeiter: z.mitarbeiter || '', von: z.von, bis: z.bis, pause: Number(z.pause) || 0, minuten: dauerMinuten(z), projekt: anzeigeTitel(z.projekt), projektId: z.projekt.id, ort: z.projekt.ort || '', notiz: z.notiz || '' }))
    .sort((a, b) => `${a.mitarbeiter}|${a.datum}|${a.von}`.localeCompare(`${b.mitarbeiter}|${b.datum}|${b.von}`));
  const summen = new Map();
  for (const z of zeilen) summen.set(z.mitarbeiter, (summen.get(z.mitarbeiter) || 0) + z.minuten);
  return {
    von, bis, mitarbeiter: wer, zeilen,
    jeMitarbeiter: [...summen.entries()].map(([name, min]) => ({ name, minuten: min, stunden: Math.round((min / 60) * 100) / 100 })),
    stunden: Math.round((zeilen.reduce((n, z) => n + z.minuten, 0) / 60) * 100) / 100,
  };
}

/** Alle Namen aus der Zeiterfassung (für die Auswahl). */
export function mitarbeiterNamen(projekte) {
  return [...new Set((projekte || []).flatMap((p) => (p.zeiten || []).map((z) => z.mitarbeiter || '')).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
}

const csvFeld = (v) => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** CSV für Excel/Lohnbüro (Semikolon, deutsches Dezimalkomma, mit BOM). */
export function stundenzettelCsv(sz) {
  const kopf = ['Datum', 'Mitarbeiter', 'Beginn', 'Ende', 'Pause (Min.)', 'Stunden', 'Projekt', 'Ort', 'Notiz'];
  const zeilen = sz.zeilen.map((z) => [formatDatum(z.datum), z.mitarbeiter, z.von, z.bis, z.pause, String(Math.round((z.minuten / 60) * 100) / 100).replace('.', ','), z.projekt, z.ort, z.notiz]);
  const summe = sz.jeMitarbeiter.map((m) => ['', `Summe ${m.name || 'ohne Namen'}`, '', '', '', String(m.stunden).replace('.', ','), '', '', '']);
  return `﻿${[kopf, ...zeilen, [], ...summe].map((r) => r.map(csvFeld).join(';')).join('\r\n')}\r\n`;
}

// ---------------------------------------------------------------------------
// Gemeinsamer Datenbestand: Nummernzähler
// ---------------------------------------------------------------------------
const ZAEHLER = ['angebot', 'rechnung', 'kunde', 'lieferschein'].map((k) => [`${k}Jahr`, `${k}Zaehler`, `${k}Tag`]);

/** Nur die Nummernzähler aus (frisch gelesenen) Firmendaten. */
export function zaehlerAus(b = {}) {
  const z = {};
  for (const felder of ZAEHLER) for (const f of felder) if (b[f] !== undefined) z[f] = b[f];
  return z;
}

/**
 * Zähler zweier Bestände zusammenführen: je Kreis der spätere Jahrgang,
 * im selben Jahr der höhere Stand - damit keine Nummer doppelt vergeben wird.
 */
export function zaehlerZusammen(a = {}, b = {}) {
  const z = {};
  for (const [j, n, t] of ZAEHLER) {
    const ja = Number(a[j]) || 0;
    const jb = Number(b[j]) || 0;
    if (!ja && !jb) continue;
    // Stand: Jahr, dann Tag (Format „je Tag“); gleicher Stand = höherer Zähler
    const sa = `${String(ja).padStart(4, '0')}|${a[t] || ''}`;
    const sb = `${String(jb).padStart(4, '0')}|${b[t] || ''}`;
    const quelle = sa >= sb ? a : b;
    z[j] = Number(quelle[j]) || 0;
    if (quelle[t]) z[t] = quelle[t];
    z[n] = sa === sb ? Math.max(Number(a[n]) || 0, Number(b[n]) || 0) : Number(quelle[n]) || 0;
  }
  return z;
}

/**
 * Verhindert, dass eine ältere Fassung eines Projekts die Änderung eines
 * anderen Kontos überschreibt: true, wenn gespeichert neuer ist als die
 * Fassung, auf der `neu` beruht, und von jemand anderem stammt.
 */
export function aenderungskonflikt(gespeichert, basis, ich) {
  if (!gespeichert || !basis) return false;
  if (!gespeichert.geaendertVon || gespeichert.geaendertVon === ich) return false;
  return (gespeichert.geaendertAm || '') > (basis.geaendertAm || '');
}

// ---------------------------------------------------------------------------
// Nachkalkulation: was bleibt an einem Projekt hängen (EK/VK, Stunden, Einkäufe)
// ---------------------------------------------------------------------------
export const EINKAUF_ARTEN = [['material', 'Material'], ['fremd', 'Fremdleistung / Subunternehmer'], ['sonstiges', 'Sonstiges (Geräte, Entsorgung, Fahrt …)']];

/** Prüft und normalisiert einen Einkauf (Kosten) zu einem Projekt. */
export function einkaufEintrag({ id, datum, art, lieferant, text, betrag } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(datum || ''))) throw new Error('Bitte ein Datum angeben.');
  const n = Number(String(betrag ?? '').replace(',', '.'));
  if (!(n > 0) || n > 10000000) throw new Error('Bitte den Betrag netto angeben.');
  return {
    id: String(id || ''),
    datum,
    art: EINKAUF_ARTEN.some(([k]) => k === art) ? art : 'material',
    lieferant: String(lieferant || '').trim().slice(0, 120),
    text: String(text || '').trim().slice(0, 300),
    betrag: rundeCent(n),
  };
}

/**
 * EK je Einheit einer Position: eingetragener/aus dem Großhandel übernommener EK,
 * sonst bei Material zurückgerechnet aus VK und Materialaufschlag (geschätzt).
 */
export function positionsEk(pos, { materialaufschlag = 0 } = {}) {
  const ek = Number(pos?.ek);
  if (ek > 0) return { ek, geschaetzt: false };
  if (artVon(pos) !== 'material') return { ek: 0, geschaetzt: false };
  const vk = Number(pos?.einzelpreis) || 0;
  return { ek: Math.round((vk / (1 + (Number(materialaufschlag) || 0) / 100)) * 100) / 100, geschaetzt: vk > 0 };
}

/**
 * Soll (Kalkulation) und Ist eines Projekts:
 *  Erlös  soll = Kalkulation netto, ist = berechnet (Rechnungen netto, ohne Stornos), sonst wie soll
 *  Lohn   Stunden × interne Kosten je Stunde (betrieb.stundenKosten)
 *  Material/Sonstiges  soll = EK der Positionen, ist = erfasste Einkäufe (sonst wie soll)
 */
export function nachkalkulation(p, betrieb = {}) {
  const positionen = p?.ergebnis?.positionen || [];
  const gruppen = gruppiereNachArt(positionen);
  const g = (id) => gruppen.find((x) => x.id === id);
  const kostenStunde = Number(betrieb.stundenKosten) || 0;
  let materialEk = 0;
  let sonstEk = 0;
  let ekGeschaetzt = false;
  let ekFehlt = 0;
  for (const pos of positionen) {
    const art = artVon(pos);
    if (art === 'arbeit') continue;
    const { ek, geschaetzt } = positionsEk(pos, betrieb);
    const menge = Number(pos.menge) || 0;
    if (art === 'material') { materialEk += ek * menge; ekGeschaetzt ||= geschaetzt; } else { sonstEk += ek * menge; if (!(ek > 0) && positionsBetrag(pos) > 0) ekFehlt++; }
  }
  const stundenSoll = g('arbeit')?.stunden || 0;
  const erloesSoll = summen(positionen).netto;
  const soll = {
    erloes: erloesSoll,
    stunden: stundenSoll,
    lohn: rundeCent(stundenSoll * kostenStunde),
    material: rundeCent(materialEk),
    sonstiges: rundeCent(sonstEk),
    vk: { arbeit: g('arbeit')?.netto || 0, material: g('material')?.netto || 0, sonstiges: g('sonstiges')?.netto || 0 },
  };
  const einkaeufe = p?.einkaeufe || [];
  const summeArt = (...arten) => rundeCent(einkaeufe.filter((e) => arten.includes(e.art)).reduce((n, e) => n + (Number(e.betrag) || 0), 0));
  const belege = alleRechnungsbelege([p]);
  const stundenIst = zeitStunden(p?.zeiten || []);
  const hatMaterial = einkaeufe.some((e) => e.art === 'material');
  const hatSonst = einkaeufe.some((e) => e.art !== 'material');
  const ist = {
    erloes: belege.length ? rundeCent(belege.reduce((n, b) => n + b.netto, 0)) : erloesSoll,
    stunden: stundenIst || stundenSoll,
    lohn: rundeCent((stundenIst || stundenSoll) * kostenStunde),
    material: hatMaterial ? summeArt('material') : soll.material,
    sonstiges: hatSonst ? summeArt('fremd', 'sonstiges') : soll.sonstiges,
  };
  const ergebnis = (x) => {
    const kosten = rundeCent(x.lohn + x.material + x.sonstiges);
    const gewinn = rundeCent(x.erloes - kosten);
    return { ...x, kosten, ergebnis: gewinn, marge: x.erloes > 0 ? Math.round((gewinn / x.erloes) * 1000) / 10 : null };
  };
  return {
    soll: ergebnis(soll),
    ist: ergebnis(ist),
    // was beim Ist noch auf der Kalkulation beruht
    geschaetzt: { erloes: !belege.length, stunden: !stundenIst, material: !hatMaterial, sonstiges: !hatSonst, ekAusAufschlag: ekGeschaetzt, ekFehlt },
    kostenStunde,
    berechnet: belege.length > 0,
  };
}

/** Ergebnis aller im Jahr berechneten Projekte (nach Datum der letzten Rechnung). */
export function projektErgebnisse(projekte, betrieb = {}, { jahr = new Date().getFullYear() } = {}) {
  const liste = [];
  for (const p of projekte || []) {
    if (p._geloescht) continue;
    const belege = alleRechnungsbelege([p]);
    if (!belege.length) continue;
    const letzte = belege.map((b) => String(b.datum || '')).sort().pop();
    if (!letzte.startsWith(`${jahr}-`)) continue;
    const n = nachkalkulation(p, betrieb);
    if (!(n.ist.erloes > 0)) continue;
    liste.push({ projekt: p, ...n.ist, geschaetzt: n.geschaetzt });
  }
  liste.sort((a, b) => (a.marge ?? 0) - (b.marge ?? 0));
  const s = (k) => rundeCent(liste.reduce((n, x) => n + x[k], 0));
  const erloes = s('erloes');
  const ergebnis = s('ergebnis');
  return { liste, erloes, kosten: s('kosten'), lohn: s('lohn'), material: s('material'), sonstiges: s('sonstiges'), ergebnis, marge: erloes > 0 ? Math.round((ergebnis / erloes) * 1000) / 10 : null };
}
