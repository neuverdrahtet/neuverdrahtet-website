// DATEV-Export: Buchungsstapel im DATEV-Format (EXTF, Version 700,
// Formatkategorie 21, Formatversion 13) für Ausgangs- und Eingangsrechnungen.
// Reine Funktionen, ohne DOM. Die Datei wird in Windows-1252 kodiert, wie es
// DATEV Rechnungswesen beim Import erwartet.

import { alleRechnungsbelege } from './logik.js';
import { KASSE_ARTEN } from './kassenbuch.js';

export const KONTENRAHMEN = ['SKR03', 'SKR04'];

/** Bezeichnung und Vorgabe je Konto (Sachkontenlänge 4). */
export const KONTEN = [
  ['debitor', 'Debitor (Sammelkonto bzw. erste Nummer)', '10000', '10000'],
  ['kreditor', 'Kreditor (Sammelkonto Lieferanten)', '70000', '70000'],
  ['erloes19', 'Erlöse 19 % USt', '8400', '4400'],
  ['erloes7', 'Erlöse 7 % USt', '8300', '4300'],
  ['erloesPv', 'Erlöse 0 % USt (Photovoltaik, § 12 Abs. 3 UStG)', '8290', '4290'],
  ['erloes13b', 'Erlöse § 13b UStG (Leistungsempfänger schuldet USt)', '8337', '4337'],
  ['erloesKlein', 'Erlöse Kleinunternehmer (§ 19 UStG)', '8195', '4185'],
  ['material', 'Wareneingang / Material (ohne Steuerautomatik)', '3200', '5200'],
  ['fremd', 'Fremdleistungen (ohne Steuerautomatik)', '3100', '5900'],
  ['sonstiges', 'Sonstiger Betriebsbedarf (ohne Steuerautomatik)', '4980', '6850'],
  ['bau13b', 'Bauleistungen § 13b (19 % VSt und 19 % USt, Automatik)', '3120', '5920'],
  ['kasse', 'Kasse', '1000', '1600'],
  ['geldtransit', 'Geldtransit (Kasse ↔ Bank)', '1360', '1460'],
  ['privatEinlage', 'Privateinlagen', '1890', '2180'],
  ['privatEntnahme', 'Privatentnahmen', '1800', '2100'],
];

/** BU-Schlüssel (Steuerschlüssel) für Vorsteuer auf Konten ohne Automatik. */
export const BU_VORSTEUER = { 19: '9', 7: '8' };

export const SPALTEN = [
  'Umsatz (ohne Soll/Haben-Kz)', 'Soll/Haben-Kennzeichen', 'WKZ Umsatz', 'Kurs', 'Basis-Umsatz', 'WKZ Basis-Umsatz', 'Konto',
  'Gegenkonto (ohne BU-Schlüssel)', 'BU-Schlüssel', 'Belegdatum', 'Belegfeld 1', 'Belegfeld 2', 'Skonto', 'Buchungstext',
  'Postensperre', 'Diverse Adressnummer', 'Geschäftspartnerbank', 'Sachverhalt', 'Zinssperre', 'Beleglink',
  ...Array.from({ length: 8 }, (_, i) => [`Beleginfo - Art ${i + 1}`, `Beleginfo - Inhalt ${i + 1}`]).flat(),
  'KOST1 - Kostenstelle', 'KOST2 - Kostenstelle', 'Kost-Menge', 'EU-Land u. UStID (Bestimmung)', 'EU-Steuersatz (Bestimmung)',
  'Abw. Versteuerungsart', 'Sachverhalt L+L', 'Funktionsergänzung L+L', 'BU 49 Hauptfunktionstyp', 'BU 49 Hauptfunktionsnummer',
  'BU 49 Funktionsergänzung',
  ...Array.from({ length: 20 }, (_, i) => [`Zusatzinformation - Art ${i + 1}`, `Zusatzinformation- Inhalt ${i + 1}`]).flat(),
  'Stück', 'Gewicht', 'Zahlweise', 'Forderungsart', 'Veranlagungsjahr', 'Zugeordnete Fälligkeit', 'Skontotyp', 'Auftragsnummer',
  'Buchungstyp', 'USt-Schlüssel (Anzahlungen)', 'EU-Land (Anzahlungen)', 'Sachverhalt L+L (Anzahlungen)', 'EU-Steuersatz (Anzahlungen)',
  'Erlöskonto (Anzahlungen)', 'Herkunft-Kz', 'Buchungs GUID', 'KOST-Datum', 'SEPA-Mandatsreferenz', 'Skontosperre',
  'Gesellschaftername', 'Beteiligtennummer', 'Identifikationsnummer', 'Zeichnernummer', 'Postensperre bis',
  'Bezeichnung SoBil-Sachverhalt', 'Kennzeichen SoBil-Buchung', 'Festschreibung', 'Leistungsdatum', 'Datum Zuord. Steuerperiode',
  'Fälligkeit', 'Generalumkehr (GU)', 'Steuersatz', 'Land', 'Abrechnungsreferenz', 'BVV-Position', 'EU-Land u. UStID (Ursprung)',
  'EU-Steuersatz (Ursprung)', 'Abw. Skontokonto',
];
const S = Object.fromEntries(SPALTEN.map((n, i) => [n, i]));

const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;
const iso = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');

/** Einstellungen mit Vorgaben (aus betrieb.datev). */
export function datevEinstellungen(betrieb = {}) {
  const d = betrieb.datev || {};
  const skr = KONTENRAHMEN.includes(d.skr) ? d.skr : 'SKR03';
  const sp = skr === 'SKR04' ? 3 : 2;
  const konten = Object.fromEntries(KONTEN.map((k) => [k[0], String(d.konten?.[k[0]] || k[sp])]));
  return {
    berater: String(d.berater || '').replace(/\D/g, ''),
    mandant: String(d.mandant || '').replace(/\D/g, ''),
    skr,
    debitoren: d.debitoren === 'einzeln' ? 'einzeln' : 'sammel',
    konten,
  };
}

/** Fehlende oder ungültige Angaben für den Export (leer = alles gut). */
export function datevPruefen(e) {
  const fehler = [];
  if (!/^\d{4,7}$/.test(e.berater) || Number(e.berater) < 1001) fehler.push('Beraternummer (4–7 Ziffern, vom Steuerbüro)');
  if (!/^\d{1,5}$/.test(e.mandant) || Number(e.mandant) < 1) fehler.push('Mandantennummer (1–5 Ziffern, vom Steuerbüro)');
  for (const [k, name] of KONTEN) {
    const v = e.konten[k];
    const personen = k === 'debitor' || k === 'kreditor';
    if (!(personen ? /^\d{5}$/ : /^\d{4}$/).test(v)) fehler.push(`${name}: ${personen ? '5' : '4'}-stellige Kontonummer`);
  }
  return fehler;
}

/** Zeitraum 'JJJJ', 'JJJJ-Qn' oder 'JJJJ-MM' → { von, bis, name }. */
export function zeitraum(wert) {
  const m = String(wert || '').match(/^(\d{4})(?:-(Q[1-4]|\d{2}))?$/);
  if (!m) throw new Error('Bitte einen Zeitraum wählen.');
  const j = Number(m[1]);
  let v = 1, b = 12, name = String(j);
  if (m[2]?.startsWith('Q')) { const q = Number(m[2][1]); v = q * 3 - 2; b = q * 3; name = `${q}. Quartal ${j}`; }
  else if (m[2]) { v = b = Number(m[2]); if (v < 1 || v > 12) throw new Error('Ungültiger Monat.'); name = `${String(v).padStart(2, '0')}/${j}`; }
  const ende = new Date(Date.UTC(j, b, 0)).getUTCDate();
  return { von: `${j}-${String(v).padStart(2, '0')}-01`, bis: `${j}-${String(b).padStart(2, '0')}-${ende}`, name, jahr: j };
}

/** Belegnummer für Belegfeld 1: max. 36 Zeichen aus a–z, 0–9, $ & % * + - / . */
export const belegfeld = (s) => String(s || '').replace(/[^A-Za-z0-9$&%*+\-/.]/g, '').slice(0, 36);
const text60 = (s) => String(s || '').replace(/[\r\n;"]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

/** Erlöskonto für einen Ausgangsbeleg. */
export function erloesKonto(beleg, konten) {
  if (beleg.kleinunternehmer) return konten.erloesKlein;
  if (beleg.steuerart === '13b') return konten.erloes13b;
  if (beleg.steuerart === 'pv') return konten.erloesPv;
  const satz = Number(beleg.steuersatz) || 0;
  if (satz === 7) return konten.erloes7;
  if (satz === 0) return konten.erloesPv;
  return konten.erloes19;
}

/**
 * Debitorennummern je Kunde für „einzeln“: vorhandene k.datevKonto bleiben,
 * Kunden ohne Nummer bekommen die nächste freie ab dem Debitor-Startkonto.
 * Gibt { nummern: {kundeId: konto}, neu: [{kunde, konto}] } zurück.
 */
export function debitorNummern(kunden, kundenIds, start) {
  const nummern = {};
  const belegt = new Set();
  for (const k of kunden || []) if (/^\d{5}$/.test(String(k.datevKonto || ''))) { nummern[k.id] = String(k.datevKonto); belegt.add(String(k.datevKonto)); }
  let n = Number(start) || 10000;
  const neu = [];
  const sortiert = (kunden || []).filter((k) => kundenIds.has(k.id) && !nummern[k.id])
    .sort((a, b) => String(a.kundennummer || a.erstelltAm || '').localeCompare(String(b.kundennummer || b.erstelltAm || '')));
  for (const k of sortiert) {
    while (belegt.has(String(n))) n++;
    if (n > 69999) throw new Error('Keine freie Debitorennummer mehr (bis 69999).');
    nummern[k.id] = String(n); belegt.add(String(n)); neu.push({ kunde: k, konto: String(n) });
  }
  return { nummern, neu };
}

/**
 * Buchungen für den Zeitraum. Ausgang: Debitor an Erlöskonto (Automatik),
 * Storno/Gutschrift im Haben. Eingang: Aufwand an Kreditor, Vorsteuer per
 * BU-Schlüssel, § 13b über das Automatikkonto.
 */
export function datevBuchungen({ projekte = [], belege = [], kunden = [], betrieb = {}, von, bis, ausgang = true, eingang = true, debitorKonten = {}, kasse = [], mitKasse = false }) {
  const e = datevEinstellungen(betrieb);
  const k = e.konten;
  const kundeById = Object.fromEntries((kunden || []).map((x) => [x.id, x]));
  const name = (x) => (x ? [x.firma, [x.vorname, x.nachname].filter(Boolean).join(' ')].filter(Boolean).join(' ') : '');
  const imZeitraum = (d) => iso(d) && d >= von && d <= bis;
  const buchungen = [];
  const hinweise = [];
  if (ausgang) {
    for (const r of alleRechnungsbelege((projekte || []).filter((p) => !p._geloescht))) {
      if (!r.beleg?.nummer || !imZeitraum(r.datum)) continue;
      const betrag = rund(r.gesamt);
      if (!betrag) continue;
      const kunde = kundeById[r.projekt.kundeId];
      const debitor = e.debitoren === 'einzeln' && kunde ? (debitorKonten[kunde.id] || k.debitor) : k.debitor;
      const art = r.beleg.gutschrift ? 'Gutschrift' : r.beleg.storno ? 'Storno' : r.beleg.abschlag ? 'Abschlag' : 'Rechnung';
      buchungen.push({
        richtung: 'ausgang', art, betrag: Math.abs(betrag), sh: betrag > 0 ? 'S' : 'H', konto: debitor, gegenkonto: erloesKonto(r.beleg, k), bu: '',
        datum: r.datum, belegfeld1: belegfeld(r.beleg.nummer), belegfeld2: belegfeld(r.beleg.bezug?.nummer || ''),
        text: text60(`${art} ${name(kunde) || r.projekt.titel || ''}`), faellig: iso(r.beleg.faelligAm), kundeId: kunde?.id || '',
      });
    }
  }
  if (eingang) {
    for (const b of belege || []) {
      if (b._geloescht || !imZeitraum(b.datum)) continue;
      const betrag = rund(b.brutto);
      if (!(betrag > 0)) continue;
      let gegenkonto = k[b.art] || k.material, bu = '';
      if (b.reverseCharge) gegenkonto = k.bau13b;
      else bu = BU_VORSTEUER[Number(b.steuersatz)] || '';
      if (b.reverseCharge && Number(b.steuer) > 0) hinweise.push(`${b.lieferant || 'Eingangsrechnung'} ${b.rechnungsnummer || ''}: § 13b, aber mit Umsatzsteuer – bitte prüfen.`);
      buchungen.push({
        richtung: 'eingang', art: 'Eingangsrechnung', betrag: b.reverseCharge ? rund(b.netto) : betrag, sh: 'H', konto: k.kreditor, gegenkonto, bu,
        datum: b.datum, belegfeld1: belegfeld(b.rechnungsnummer || b.id), belegfeld2: '',
        text: text60(`${b.lieferant || 'Lieferant'}${b.kommission ? ` ${b.kommission}` : ''}`), faellig: iso(b.faelligAm),
      });
    }
  }
  if (mitKasse) {
    // Barkasse: Kasse an Erlöse bzw. Aufwand an Kasse; Storno mit umgekehrtem Kennzeichen
    let anfang = false;
    for (const e of kasse || []) {
      if (!imZeitraum(e.datum) || !KASSE_ARTEN[e.art] || e.art === 'zaehlung') continue;
      if (e.art === 'anfang') { anfang = true; continue; }
      const betrag = rund(Math.abs(e.betrag));
      if (!betrag) continue;
      let rein = KASSE_ARTEN[e.art].richtung > 0;
      let gegenkonto, bu = '';
      if (e.art === 'einnahme') {
        gegenkonto = Number(e.steuersatz) === 7 ? k.erloes7 : Number(e.steuersatz) === 19 ? k.erloes19 : k.erloesKlein;
        if (!Number(e.steuersatz) && !betrieb.kleinunternehmer) hinweise.push(`Kasse Nr. ${e.nr}: Einnahme ohne USt – Erlöskonto bitte prüfen.`);
      } else if (e.art === 'ausgabe') { gegenkonto = k.sonstiges; bu = BU_VORSTEUER[Number(e.steuersatz)] || ''; }
      else if (e.art === 'einlage') gegenkonto = k.privatEinlage;
      else if (e.art === 'entnahme') gegenkonto = k.privatEntnahme;
      else if (e.art === 'vonBank' || e.art === 'zurBank') gegenkonto = k.geldtransit;
      else { gegenkonto = k.sonstiges; rein = e.betrag > 0; hinweise.push(`Kasse Nr. ${e.nr}: Kassendifferenz – Konto ggf. anpassen.`); }
      if (e.stornoVon) rein = !rein;
      buchungen.push({
        richtung: 'kasse', art: KASSE_ARTEN[e.art].name, betrag, sh: rein ? 'S' : 'H', konto: k.kasse, gegenkonto, bu,
        datum: e.datum, belegfeld1: belegfeld(e.belegNr || `K${e.nr}`), belegfeld2: belegfeld(`K${e.nr}`), text: text60(e.text), faellig: '',
      });
    }
    if (anfang) hinweise.push('Der Anfangsbestand der Kasse wird nicht exportiert (Eröffnungsbuchung macht das Steuerbüro).');
  }
  buchungen.sort((a, b) => a.datum.localeCompare(b.datum) || a.belegfeld1.localeCompare(b.belegfeld1));
  return { buchungen, hinweise };
}

/** Summen für die Vorschau. */
export function datevUebersicht(buchungen) {
  const s = { ausgang: 0, eingang: 0, anzahlAusgang: 0, anzahlEingang: 0, kasse: 0, anzahlKasse: 0 };
  for (const b of buchungen) {
    if (b.richtung === 'kasse') { s.anzahlKasse++; s.kasse = rund(s.kasse + (b.sh === 'S' ? b.betrag : -b.betrag)); } else if (b.richtung === 'ausgang') { s.anzahlAusgang++; s.ausgang = rund(s.ausgang + (b.sh === 'S' ? b.betrag : -b.betrag)); }
    else { s.anzahlEingang++; s.eingang = rund(s.eingang + b.betrag); }
  }
  return s;
}

const feld = (v) => (typeof v === 'number' ? String(v) : `"${String(v ?? '').replace(/"/g, '""')}"`);
const zahlFeld = (n) => rund(n).toFixed(2).replace('.', ',');
const ttmm = (d) => `${d.slice(8, 10)}${d.slice(5, 7)}`;
const ttmmjjjj = (d) => (d ? `${d.slice(8, 10)}${d.slice(5, 7)}${d.slice(0, 4)}` : '');
const ymd = (d) => d.replace(/-/g, '');

/** Buchungsstapel als Text (CRLF, Semikolon). Kodierung: siehe cp1252(). */
export function datevStapel(buchungen, { betrieb = {}, von, bis, bezeichnung = '', jetzt = new Date() }) {
  const e = datevEinstellungen(betrieb);
  const p2 = (n, l = 2) => String(n).padStart(l, '0');
  const erzeugt = `${jetzt.getFullYear()}${p2(jetzt.getMonth() + 1)}${p2(jetzt.getDate())}${p2(jetzt.getHours())}${p2(jetzt.getMinutes())}${p2(jetzt.getSeconds())}${p2(jetzt.getMilliseconds(), 3)}`;
  const vorlauf = [
    feld('EXTF'), 700, 21, feld('Buchungsstapel'), 13, erzeugt, '', feld('RE'), feld(''), feld(''),
    Number(e.berater), Number(e.mandant), Number(`${von.slice(0, 4)}0101`), 4, Number(ymd(von)), Number(ymd(bis)),
    feld(text60(bezeichnung || `Berger KI ${von} bis ${bis}`).slice(0, 30)), feld(''), 1, 0, 0, feld('EUR'), '', feld(''), '', '',
    feld(e.skr === 'SKR04' ? '04' : '03'), '', '', feld(''), feld(''),
  ].join(';');
  const zeilen = buchungen.map((b) => {
    const r = new Array(SPALTEN.length).fill('');
    r[S['Umsatz (ohne Soll/Haben-Kz)']] = zahlFeld(b.betrag);
    r[S['Soll/Haben-Kennzeichen']] = feld(b.sh);
    r[S['WKZ Umsatz']] = feld('EUR');
    r[S.Konto] = b.konto;
    r[S['Gegenkonto (ohne BU-Schlüssel)']] = b.gegenkonto;
    r[S['BU-Schlüssel']] = feld(b.bu);
    r[S.Belegdatum] = ttmm(b.datum);
    r[S['Belegfeld 1']] = feld(b.belegfeld1);
    r[S['Belegfeld 2']] = feld(b.belegfeld2);
    r[S.Buchungstext] = feld(b.text);
    r[S.Festschreibung] = 0;
    r[S['Fälligkeit']] = ttmmjjjj(b.faellig);
    return r.join(';');
  });
  return [vorlauf, SPALTEN.map(feld).join(';'), ...zeilen].join('\r\n') + '\r\n';
}

const CP1252 = { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f };

/** Text → Bytes in Windows-1252; nicht darstellbare Zeichen werden „?“. */
export function cp1252(text) {
  const out = new Uint8Array(text.length);
  let i = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0);
    out[i++] = CP1252[ch] ?? (c < 0x80 || (c >= 0xa0 && c <= 0xff) ? c : 0x3f);
  }
  return out.slice(0, i);
}

export const datevDateiname = (von, bis) => `EXTF_Buchungsstapel_${ymd(von)}_${ymd(bis)}.csv`;
