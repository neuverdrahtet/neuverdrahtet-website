// Dokumentenablage je Projekt und Kunde: Ordner, erlaubte Dateitypen,
// Ordner-Vorschlag aus dem Dateinamen und Freigabe für die Mitarbeiter auf
// der Baustelle. Reine Logik (tests/dokumente.test.mjs).

export const DOK_ORDNER = {
  plan: 'Pläne & Zeichnungen',
  datenblatt: 'Datenblätter & Anleitungen',
  vertrag: 'Auftrag & Verträge',
  netz: 'Netzbetreiber & Anmeldungen',
  abnahme: 'Abnahme & Prüfprotokolle',
  lieferant: 'Lieferscheine & Belege',
  schriftverkehr: 'Schriftverkehr',
  sonstiges: 'Sonstiges',
};

/** Erlaubte Dateien (Endung → MIME-Typ). Gleiche Liste in storage.rules. */
export const DOK_TYPEN = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', gif: 'image/gif',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  txt: 'text/plain', csv: 'text/csv',
  eml: 'message/rfc822', msg: 'application/vnd.ms-outlook',
  dwg: 'image/vnd.dwg', dxf: 'image/vnd.dxf',
  zip: 'application/zip',
};
const ERLAUBT = new Set(Object.values(DOK_TYPEN));

export const DOK_ACCEPT = Object.keys(DOK_TYPEN).map((e) => `.${e}`).join(',');

const endung = (name) => (String(name || '').toLowerCase().match(/\.([a-z0-9]{1,5})$/) || [])[1] || '';

/** MIME-Typ einer Datei oder null, wenn nicht erlaubt (Endung hat Vorrang vor unklarem Browser-Typ). */
export function dokumentTyp(name, browserTyp = '') {
  const t = String(browserTyp || '').toLowerCase();
  const nachEndung = DOK_TYPEN[endung(name)];
  if (nachEndung) return nachEndung;
  if (ERLAUBT.has(t)) return t;
  if (t.startsWith('image/')) return t;
  return null;
}

export const istBildTyp = (mime) => String(mime || '').startsWith('image/') && !/dwg|dxf/.test(mime);

export function dokSymbol(mime = '') {
  if (mime === 'application/pdf') return '📄';
  if (/word|opendocument\.text/.test(mime)) return '📝';
  if (/excel|sheet|csv/.test(mime)) return '📊';
  if (/dwg|dxf/.test(mime)) return '📐';
  if (/rfc822|outlook/.test(mime)) return '✉️';
  if (mime.startsWith('image/')) return '🖼';
  if (/zip/.test(mime)) return '🗜';
  return '📎';
}

const REGELN = [
  ['netz', /netzbetreiber|netzanschluss|anmeldung|inbetriebsetzung|fertigmeldung|marktstammdaten|mastr|einspeis|zählerantrag|zaehlerantrag|e-?mobil/],
  ['abnahme', /abnahme|protokoll|prüfbericht|pruefbericht|messung|vde|übergabe|uebergabe/],
  ['datenblatt', /datenblatt|anleitung|handbuch|montage|manual|bedienungs|zertifikat|konformität|konformitaet|datasheet/],
  ['plan', /plan|grundriss|schema|zeichnung|schaltplan|stromlauf|\.dwg$|\.dxf$/],
  ['lieferant', /lieferschein|rechnung|beleg|bestellung|auftragsbestätigung lieferant/],
  ['vertrag', /vertrag|auftrag|angebot|leistungsverzeichnis|lv\b|nachtrag/],
  ['schriftverkehr', /\.eml$|\.msg$|brief|schreiben|mail/],
];

/** Ordner aus dem Dateinamen raten. */
export function ordnerVorschlag(name) {
  const n = String(name || '').toLowerCase();
  for (const [ordner, re] of REGELN) if (re.test(n)) return ordner;
  return 'sonstiges';
}

export const ordnerVon = (e) => (DOK_ORDNER[e?.ordner] ? e.ordner : 'sonstiges');

/** Dokumente nach Ordnern gruppiert (nur nicht leere, in fester Reihenfolge). */
export function nachOrdnern(dokumente = [], { ordner = '' } = {}) {
  const gruppen = Object.keys(DOK_ORDNER).map((id) => ({ id, titel: DOK_ORDNER[id], eintraege: [] }));
  const nachId = Object.fromEntries(gruppen.map((g) => [g.id, g]));
  for (const d of dokumente) {
    const o = ordnerVon(d);
    if (!ordner || ordner === o) nachId[o].eintraege.push(d);
  }
  return gruppen.filter((g) => g.eintraege.length);
}

/** Änderung an einem Akte-Dokument (Name, Ordner, Freigabe). */
export function dokumentAendern(e, { name, ordner, fuerTeam } = {}, jetzt = new Date().toISOString()) {
  const neuName = name === undefined ? e.name : String(name || '').trim().slice(0, 120);
  if (!neuName) throw new Error('Bitte einen Namen angeben.');
  return {
    ...e,
    name: neuName,
    ordner: ordner === undefined ? ordnerVon(e) : (DOK_ORDNER[ordner] ? ordner : 'sonstiges'),
    fuerTeam: fuerTeam === undefined ? !!e.fuerTeam : !!fuerTeam,
    geaendertAm: jetzt,
  };
}

/** Für das Baustellenblatt: freigegebene Dokumente eines Projekts (ohne Notizen). */
export function teamDokumente(akte = [], projektId) {
  return akte
    .filter((e) => e.projektId === projektId && e.fuerTeam && e.url && !e._geloescht && e.art !== 'notiz')
    .sort((a, b) => ordnerVon(a).localeCompare(ordnerVon(b)) || String(a.name).localeCompare(String(b.name), 'de'))
    .slice(0, 60)
    .map((e) => ({ id: e.id, name: String(e.name || 'Dokument').slice(0, 120), url: e.url, mime: String(e.mime || '').slice(0, 100), ordner: ordnerVon(e) }));
}
