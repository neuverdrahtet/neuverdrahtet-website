/**
 * Datenexport für die Betriebsprüfung (Crafturio Runde 27b).
 * Erzeugt Tabellen (CSV, UTF-8, Semikolon, Dezimalkomma) und eine
 * Beschreibungsdatei index.xml nach dem GDPdU-Beschreibungsstandard, wie ihn
 * Prüfsoftware (z. B. IDEA) zum Einlesen erwartet. Das ersetzt keine
 * Prüfung durch das Steuerbüro – keine Steuerberatung.
 */
import { alleRechnungsbelege, belegBetraege, positionsBetrag, nachlassVon, istNachlass, rundeCent } from './logik.js';
import { KASSE_ARTEN } from './kassenbuch.js';
import { EREIGNISSE } from './journal.js';

const iso = (d) => /^\d{4}-\d{2}-\d{2}/.test(String(d || '')) ? String(d).slice(0, 10) : '';
const zelle = (v) => {
  const s = String(v ?? '').replace(/[\r\n]+/g, ' ');
  return /[";]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const zahl = (n) => (Math.round((Number(n) || 0) * 100) / 100).toFixed(2).replace('.', ',');
const datumDe = (d) => { const x = iso(d); return x ? `${x.slice(8, 10)}.${x.slice(5, 7)}.${x.slice(0, 4)}` : ''; };
const zeitIso = (z) => {
  if (!z) return '';
  if (typeof z === 'string') return z.slice(0, 19);
  if (typeof z.toDate === 'function') return z.toDate().toISOString().slice(0, 19);
  if (typeof z.seconds === 'number') return new Date(z.seconds * 1000).toISOString().slice(0, 19);
  return '';
};
const kundeName = (k) => (k ? [k.firma, [k.vorname, k.nachname].filter(Boolean).join(' ')].filter(Boolean).join(' ') : '');

/**
 * Tabellen-Beschreibungen: name, datei, beschreibung, spalten [{ name, typ: 'text'|'zahl'|'datum', text }].
 * Die Reihenfolge der Spalten entspricht der CSV.
 */
export const TABELLEN = {
  ausgang: { datei: 'rechnungsausgang.csv', name: 'Rechnungsausgang', beschreibung: 'Ausgangsrechnungen, Abschläge, Stornos und Gutschriften', spalten: [
    ['Belegnummer', 'text'], ['Belegart', 'text'], ['Belegdatum', 'datum'], ['Leistungsdatum', 'text'], ['Kundennummer', 'text'], ['Kunde', 'text'],
    ['Projekt', 'text'], ['Steuersatz', 'zahl'], ['Netto', 'zahl'], ['Umsatzsteuer', 'zahl'], ['Brutto', 'zahl'], ['Abzug_Abschlaege', 'zahl'], ['Zahlbetrag', 'zahl'],
    ['Steuerhinweis', 'text'], ['Bezug_Belegnummer', 'text'], ['Faellig_am', 'datum'], ['Bezahlt_am', 'datum'],
  ] },
  positionen: { datei: 'rechnungspositionen.csv', name: 'Rechnungspositionen', beschreibung: 'Positionen der Ausgangsrechnungen', spalten: [
    ['Belegnummer', 'text'], ['Position', 'zahl'], ['Bezeichnung', 'text'], ['Menge', 'zahl'], ['Einheit', 'text'], ['Einzelpreis_netto', 'zahl'], ['Gesamt_netto', 'zahl'],
  ] },
  eingang: { datei: 'rechnungseingang.csv', name: 'Rechnungseingang', beschreibung: 'Eingangsrechnungen', spalten: [
    ['Beleg_ID', 'text'], ['Rechnungsnummer', 'text'], ['Rechnungsdatum', 'datum'], ['Lieferant', 'text'], ['Kategorie', 'text'], ['Steuersatz', 'zahl'],
    ['Netto', 'zahl'], ['Vorsteuer', 'zahl'], ['Brutto', 'zahl'], ['Reverse_Charge_13b', 'text'], ['Bezahlt_am', 'datum'],
  ] },
  kasse: { datei: 'kassenbuch.csv', name: 'Kassenbuch', beschreibung: 'Einträge des Kassenbuchs', spalten: [
    ['Nr', 'zahl'], ['Datum', 'datum'], ['Art', 'text'], ['Text', 'text'], ['Belegnummer', 'text'], ['Steuersatz', 'zahl'], ['Betrag', 'zahl'], ['Storno_von_Nr', 'text'],
  ] },
  journal: { datei: 'belegjournal.csv', name: 'Belegjournal', beschreibung: 'Ereignisse je Beleg (nur anlegen, nicht änderbar)', spalten: [
    ['Zeitpunkt', 'text'], ['Ereignis', 'text'], ['Belegnummer', 'text'], ['Belegart', 'text'], ['Betrag', 'zahl'], ['Text', 'text'], ['Benutzer', 'text'],
  ] },
  festschreibung: { datei: 'festschreibung.csv', name: 'Festschreibung', beschreibung: 'Festgeschriebene Belege mit Prüfsumme (SHA-256)', spalten: [
    ['Belegnummer', 'text'], ['Belegart', 'text'], ['Belegdatum', 'datum'], ['Festgeschrieben_am', 'text'], ['SHA256', 'text'],
  ] },
};

function csv(tabelle, zeilen) {
  const kopf = TABELLEN[tabelle].spalten.map(([n]) => n).join(';');
  return `${kopf}\r\n${zeilen.map((z) => z.map(zelle).join(';')).join('\r\n')}${zeilen.length ? '\r\n' : ''}`;
}

/** Zeilen aller Tabellen für den Zeitraum [von, bis] (ISO-Daten, einschließlich). */
export function betriebspruefungDaten({ projekte = [], belege = [], kunden = [], kasse = [], journal = [], festschreibung = [], von, bis }) {
  const imZeitraum = (d) => { const x = iso(d); return !!x && x >= von && x <= bis; };
  const kundeById = Object.fromEntries((kunden || []).map((k) => [k.id, k]));
  const ausgang = [];
  const positionen = [];
  const gesehen = new Set();
  for (const r of alleRechnungsbelege((projekte || []).filter((p) => !p._geloescht))) {
    const b = r.beleg;
    if (!b?.nummer || !imZeitraum(b.datum) || gesehen.has(b.nummer)) continue;
    gesehen.add(b.nummer);
    const betr = belegBetraege(b);
    const k = kundeById[r.projekt.kundeId];
    const art = b.gutschrift ? 'Gutschrift' : b.storno ? 'Storno' : b.abschlag ? 'Abschlag' : b.schluss || (b.abschlaege || []).length ? 'Schlussrechnung' : 'Rechnung';
    const hinweis = b.kleinunternehmer ? 'Kleinunternehmer § 19 UStG' : b.reverseCharge || b.steuerart === '13b' ? '§ 13b UStG' : Number(b.steuersatz) === 0 ? '0 %' : '';
    const leistung = b.leistungVon || b.leistungBis ? `${datumDe(b.leistungVon)}–${datumDe(b.leistungBis)}` : datumDe(b.leistungsdatum);
    ausgang.push([b.nummer, art, datumDe(b.datum), leistung, k?.kundennummer || '', kundeName(k), r.projekt.titel || '',
      zahl(b.kleinunternehmer ? 0 : b.steuersatz), zahl(betr.netto), zahl(betr.steuer), zahl(betr.brutto), zahl(betr.abzuege.gesamt), zahl(betr.zahlbetrag),
      hinweis, b.bezug?.nummer || '', datumDe(b.faelligAm), datumDe(b.bezahltAm)]);
    const f = b.storno ? -1 : 1;
    let nr = 0;
    for (const pos of b.positionen || []) {
      if (!pos || pos.typ === 'ueberschrift') continue;
      // Gesamt wie in der Rechnung (Rabatt; Bedarfs-/Alternativpositionen 0), Nachlass als eigene Zeile
      const nl = istNachlass(pos) ? nachlassVon(b.positionen) : null;
      const gesamt = nl ? -nl.betrag : positionsBetrag(pos);
      positionen.push([b.nummer, String(++nr), pos.bezeichnung || (nl ? 'Nachlass' : ''), zahl(nl ? 0 : f * (Number(pos.menge) || 0)), pos.einheit || '', zahl(nl ? 0 : pos.einzelpreis), zahl(rundeCent(f * gesamt))]);
    }
  }
  const eingang = (belege || []).filter((b) => !b._geloescht && imZeitraum(b.datum)).map((b) => [
    b.id, b.rechnungsnummer || '', datumDe(b.datum), b.lieferant || '', b.art || '', zahl(b.steuersatz), zahl(b.netto), zahl(b.steuer), zahl(b.brutto),
    b.reverseCharge ? 'ja' : 'nein', datumDe(b.bezahltAm),
  ]);
  const kasseNr = Object.fromEntries((kasse || []).map((e) => [e.id, e.nr]));
  const kassenZeilen = (kasse || []).filter((e) => !e._geloescht && imZeitraum(e.datum)).sort((a, b) => (Number(a.nr) || 0) - (Number(b.nr) || 0)).map((e) => [
    String(e.nr ?? ''), datumDe(e.datum), KASSE_ARTEN[e.art]?.name || e.art || '', e.text || '', e.belegNr || '', zahl(e.steuersatz), zahl(e.betrag), e.stornoVon ? String(kasseNr[e.stornoVon] ?? e.stornoVon) : '',
  ]);
  const journalZeilen = (journal || []).filter((e) => imZeitraum(zeitIso(e.am))).sort((a, b) => zeitIso(a.am).localeCompare(zeitIso(b.am))).map((e) => [
    zeitIso(e.am), EREIGNISSE[e.ereignis] || e.ereignis || '', e.nummer || '', e.belegArt || '', zahl(e.betrag), e.text || '', e.name || '',
  ]);
  const festZeilen = (festschreibung || []).filter((e) => imZeitraum(e.datum || zeitIso(e.am))).map((e) => [
    e.nummer || e.id || '', e.art || '', datumDe(e.datum), zeitIso(e.am), e.pruefsumme || '',
  ]);
  return { ausgang, positionen, eingang, kasse: kassenZeilen, journal: journalZeilen, festschreibung: festZeilen };
}

const xmlEsc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** index.xml nach GDPdU-Beschreibungsstandard (DTD gdpdu-01-09-2004). */
export function indexXml({ betrieb = {}, von, bis, erstelltAm = new Date() }) {
  const spalte = ([name, typ]) => typ === 'zahl'
    ? `        <VariableColumn><Name>${xmlEsc(name)}</Name><Numeric><Accuracy>2</Accuracy></Numeric></VariableColumn>`
    : typ === 'datum'
      ? `        <VariableColumn><Name>${xmlEsc(name)}</Name><Date><Format>DD.MM.YYYY</Format></Date></VariableColumn>`
      : `        <VariableColumn><Name>${xmlEsc(name)}</Name><AlphaNumeric/></VariableColumn>`;
  const tabellen = Object.values(TABELLEN).map((t) => `    <Table>
      <URL>${xmlEsc(t.datei)}</URL>
      <Name>${xmlEsc(t.name)}</Name>
      <Description>${xmlEsc(t.beschreibung)}</Description>
      <Validity><Range><From>${datumDe(von)}</From><To>${datumDe(bis)}</To></Range></Validity>
      <UTF8/>
      <DecimalSymbol>,</DecimalSymbol>
      <DigitGroupingSymbol>.</DigitGroupingSymbol>
      <VariableLength>
        <ColumnDelimiter>;</ColumnDelimiter>
        <RecordDelimiter>&#13;&#10;</RecordDelimiter>
        <TextEncapsulator>"</TextEncapsulator>
${t.spalten.map(spalte).join('\n')}
      </VariableLength>
    </Table>`).join('\n');
  const ort = [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE DataSet SYSTEM "gdpdu-01-09-2004.dtd">
<DataSet>
  <Version>1.0</Version>
  <DataSupplier>
    <Name>${xmlEsc(betrieb.firmenname || 'Betrieb')}</Name>
    <Location>${xmlEsc(ort)}</Location>
    <Comment>Datenexport Crafturio, Zeitraum ${datumDe(von)} bis ${datumDe(bis)}, erstellt ${xmlEsc(erstelltAm.toISOString().slice(0, 19))}</Comment>
  </DataSupplier>
  <Media>
    <Name>CD1</Name>
${tabellen}
  </Media>
</DataSet>
`;
}

/** Dateien für zipStore: index.xml, alle CSV und eine Lies-mich-Datei. */
export function betriebspruefungDateien(eingaben) {
  const daten = betriebspruefungDaten(eingaben);
  const { betrieb = {}, von, bis, erstelltAm = new Date() } = eingaben;
  const zaehler = Object.entries(daten).map(([k, z]) => `${TABELLEN[k].datei}: ${z.length} Zeilen`).join('\n');
  const liesmich = `Datenexport für die Betriebsprüfung
Betrieb: ${betrieb.firmenname || ''}
Zeitraum: ${datumDe(von)} bis ${datumDe(bis)}
Erstellt: ${erstelltAm.toISOString().slice(0, 19)} mit Crafturio

Aufbau nach dem GDPdU-Beschreibungsstandard: index.xml beschreibt die Tabellen.
Zeichensatz UTF-8, Trennzeichen Semikolon, Dezimalkomma, Datum TT.MM.JJJJ.

${zaehler}

Hinweis: Dieser Export enthält die in Crafturio erfassten Daten. Belege als PDF,
Buchhaltung und Lohn liegen ggf. in anderen Systemen. Keine Steuerberatung –
bitte vor der Übergabe mit dem Steuerbüro abstimmen.
`;
  return [
    { name: 'index.xml', daten: indexXml({ betrieb, von, bis, erstelltAm }) },
    ...Object.entries(daten).map(([k, z]) => ({ name: TABELLEN[k].datei, daten: csv(k, z) })),
    { name: 'LIESMICH.txt', daten: liesmich },
  ];
}
