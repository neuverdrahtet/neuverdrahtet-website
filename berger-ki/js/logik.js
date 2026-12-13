// Berger KI Software - reine Geschäftslogik ohne DOM/Datenbank - in Node testbar (tests/logik.test.mjs).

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
  zahlungszielTage: 14,
  rechnungSchlusstext: 'Vielen Dank für Ihren Auftrag und das entgegengebrachte Vertrauen.',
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
  if (['arbeit', 'material', 'sonstiges'].includes(pos?.art)) return pos.art;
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
  return Math.round(Number((x * 100).toFixed(6))) / 100;
}

export function positionsBetrag(pos) {
  return rundeCent((Number(pos.menge) || 0) * (Number(pos.einzelpreis) || 0));
}

/** Summen eines Angebots. Kleinunternehmer (§ 19 UStG): keine MwSt. */
export function summen(positionen, { steuersatz = 19, kleinunternehmer = false } = {}) {
  const netto = rundeCent((positionen || []).reduce((n, pos) => n + positionsBetrag(pos), 0));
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

function isoDatum(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Vergibt die nächste Angebotsnummer (Präfix + Jahr + laufende Nummer,
 * z.B. AN-2026-0007). Der Zähler beginnt jedes Jahr neu.
 */
export function naechsteAngebotsnummer(betrieb, jetzt = new Date()) {
  const jahr = jetzt.getFullYear();
  const zaehler = betrieb.angebotJahr === jahr ? (Number(betrieb.angebotZaehler) || 0) + 1 : 1;
  return {
    nummer: `${betrieb.angebotPrefix || ''}${jahr}-${String(zaehler).padStart(4, '0')}`,
    betriebUpdate: { angebotJahr: jahr, angebotZaehler: zaehler },
  };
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
 * Vergibt die nächste Rechnungsnummer (z. B. RE-2026-0003), lückenlos
 * fortlaufend je Jahr - unabhängig von den Angebotsnummern.
 */
export function naechsteRechnungsnummer(betrieb, jetzt = new Date()) {
  const jahr = jetzt.getFullYear();
  const zaehler = betrieb.rechnungJahr === jahr ? (Number(betrieb.rechnungZaehler) || 0) + 1 : 1;
  return {
    nummer: `${betrieb.rechnungPrefix ?? 'RE-'}${jahr}-${String(zaehler).padStart(4, '0')}`,
    betriebUpdate: { rechnungJahr: jahr, rechnungZaehler: zaehler },
  };
}

/**
 * Stellt die Rechnung zum Projekt aus. Positionen und Steuerdaten werden
 * festgeschrieben: spätere Änderungen an der Kalkulation ändern die
 * ausgestellte Rechnung nicht mehr.
 */
export function erstelleRechnung(projekt, betrieb, { leistungVon, leistungBis, zahlungszielTage, bericht = '' } = {}, jetzt = new Date()) {
  const positionen = projekt.ergebnis?.positionen || [];
  if (!positionen.length) throw new Error('Ohne Positionen kann keine Rechnung erstellt werden.');
  const { nummer, betriebUpdate } = naechsteRechnungsnummer(betrieb, jetzt);
  const tage = Number.isFinite(Number(zahlungszielTage)) && Number(zahlungszielTage) >= 0 ? Math.round(Number(zahlungszielTage)) : (Number(betrieb.zahlungszielTage) || 14);
  const faellig = new Date(jetzt);
  faellig.setDate(faellig.getDate() + tage);
  const heute = isoDatum(jetzt);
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
        steuersatz: Number(betrieb.steuersatz) || 0,
        kleinunternehmer: !!betrieb.kleinunternehmer,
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
