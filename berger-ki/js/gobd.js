// Berger KI Software - GoBD-Verfahrensdokumentation und eigene Datenfelder.
// Reine Logik ohne DOM/Datenbank - in Node testbar (tests/gobd.test.mjs).
//
// Die Verfahrensdokumentation folgt dem Aufbau der GoBD (BMF-Schreiben vom
// 28.11.2019, Rz. 151 ff.): allgemeine Beschreibung, Anwender-, technische
// System- und Betriebsdokumentation, dazu das interne Kontrollsystem. Sie
// beschreibt, wie Berger KI Belege erzeugt, nummeriert, festschreibt und
// aufbewahrt. Die betriebsspezifischen Angaben (Verantwortliche, Steuerbüro,
// Datensicherung) trägt der Betrieb selbst ein (betrieb.gobd).

export const GOBD_STANDARD = {
  verantwortlich: '',
  vertretung: '',
  steuerberater: '',
  buchhaltung: 'Lexware Office',
  speicher: 'Google Firebase (Cloud Firestore und Cloud Storage), Zugriff nur nach Anmeldung',
  datensicherung: 'Die Daten liegen redundant im Rechenzentrum des Anbieters. Zusätzlich wird monatlich ein vollständiger Export (Menü → Alle Daten exportieren) erstellt und getrennt aufbewahrt.',
  zugriff: 'Zugriff haben nur angemeldete Personen mit der Rolle Admin oder Büro. Jede Person nutzt ein eigenes Konto; Passwörter werden nicht weitergegeben.',
  aufbewahrungsort: '',
  kasse: 'Es wird keine Barkasse geführt; Zahlungen gehen per Überweisung ein.',
  scan: 'Papierbelege werden nicht ersetzend gescannt; die Originale werden aufbewahrt.',
};

export const GOBD_FELDER = [
  ['verantwortlich', 'Verantwortlich für die Dokumentation', 'z. B. Inhaber'],
  ['vertretung', 'Vertretung', ''],
  ['steuerberater', 'Steuerbüro', 'Name, Ort'],
  ['buchhaltung', 'Buchhaltungsprogramm', 'z. B. Lexware Office, DATEV'],
  ['speicher', 'Speicherort der Daten', ''],
  ['datensicherung', 'Datensicherung', ''],
  ['zugriff', 'Zugriffsrechte', ''],
  ['aufbewahrungsort', 'Aufbewahrung von Papierbelegen', 'z. B. Büro, Aktenschrank'],
  ['kasse', 'Bargeld / Kasse', ''],
  ['scan', 'Scannen von Papierbelegen', ''],
];

const datumDe = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('.');

/**
 * Abschnitte der Verfahrensdokumentation: [{ titel, absaetze: [text], tabelle?: [[links, rechts]] }].
 */
export function gobdAbschnitte(betrieb = {}, { appName = 'Crafturio', heute = new Date().toISOString().slice(0, 10), mitWerkora = false, mitLexware = false } = {}) {
  const a = { ...GOBD_STANDARD, ...(betrieb.gobd || {}) };
  const firma = betrieb.firmenname || 'Der Betrieb';
  const adresse = [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const re = betrieb.rechnungPrefix ?? 'RE-';
  const an = betrieb.angebotPrefix ?? 'AN-';
  const ku = !!betrieb.kleinunternehmer;
  return [
    {
      titel: '1. Allgemeine Beschreibung',
      absaetze: [
        `Diese Verfahrensdokumentation beschreibt, wie ${firma} mit der Software „${appName}“ Angebote, Auftragsbestätigungen, Nachträge, Rechnungen, Abschlags- und Stornorechnungen erstellt, nummeriert, versendet und aufbewahrt. Sie ergänzt die Dokumentation des Buchhaltungsprogramms (${a.buchhaltung || 'siehe Steuerbüro'}).`,
      ],
      tabelle: [
        ['Unternehmen', [firma, adresse].filter(Boolean).join(', ')],
        ['Inhaber/in', betrieb.inhaber || '—'],
        ['Steuernummer / USt-IdNr.', [betrieb.steuernummer, betrieb.ustId].filter(Boolean).join(' / ') || '—'],
        ['Umsatzsteuer', ku ? 'Kleinunternehmer nach § 19 UStG' : `Regelbesteuerung (${betrieb.steuersatz ?? 19} %)`],
        ['Verantwortlich', a.verantwortlich || betrieb.inhaber || '—'],
        ['Vertretung', a.vertretung || '—'],
        ['Steuerbüro', a.steuerberater || '—'],
        ['Buchhaltung', a.buchhaltung || '—'],
      ],
    },
    {
      titel: '2. Anwenderdokumentation (Ablauf)',
      absaetze: [
        `Anfrage und Kalkulation: Der Auftrag wird als Projekt angelegt. Die KI schlägt Positionen vor; jede Position wird vor dem Versand von einer berechtigten Person geprüft und kann geändert werden. Die KI erstellt keine Belege selbstständig.`,
        `Angebot: Mit dem ersten Angebots-PDF vergibt die Software die Angebotsnummer (${an}Jahr-laufende Nummer). Angebote können per Link versendet und vom Kunden digital angenommen werden; Annahme, Zeitpunkt und Unterschrift werden am Projekt gespeichert.`,
        `Auftrag und Nachträge: Auftragsbestätigungen und Nachträge erhalten eigene Nummern (Nachträge: Angebotsnummer-N laufende Nummer). Nur beauftragte Nachträge gehen in die Rechnung ein.`,
        `Rechnung: Die Rechnungsnummer (${re}Jahr-laufende Nummer) wird lückenlos und fortlaufend vergeben; der Zähler steht in den Firmendaten und wird nur beim Erstellen einer Rechnung, Abschlags- oder Stornorechnung erhöht. Mit dem Erstellen werden Positionen, Beträge, Steuersatz, Datum und Leistungszeitraum festgeschrieben. Spätere Änderungen an der Kalkulation ändern die Rechnung nicht.`,
        `Festschreibungs-Journal: Zu jedem Rechnungsbeleg (Rechnung, Schluss-, Abschlags-, Sammel- und Stornorechnung, Gutschrift) legt die Software beim Erstellen – in derselben Datenbank-Transaktion wie die Nummer – einen Eintrag mit dem Inhalt des Belegs und seiner SHA-256-Prüfsumme an. Die Datenbankregeln erlauben für diese Einträge nur das Anlegen, kein Ändern und kein Löschen. Die Ansicht „Festschreibung prüfen“ vergleicht jeden Beleg mit seinem Eintrag und zeigt Abweichungen.`,
        `Korrektur: Eine fehlerhafte Rechnung wird nicht geändert oder gelöscht, sondern durch eine Stornorechnung mit eigener Nummer und Bezug auf die Originalrechnung aufgehoben; danach kann eine neue Rechnung gestellt werden. Die stornierte Rechnung bleibt im Projekt-Archiv erhalten. Projekte mit Rechnungen lassen sich nicht löschen.`,
        `E-Rechnung: Rechnungen können zusätzlich als XRechnung (XML, CII) und als ZUGFeRD-PDF (PDF/A-3 mit eingebettetem XML, Profil EN 16931) erzeugt werden. Maßgeblich ist bei der E-Rechnung der strukturierte XML-Teil.`,
        `Zahlungseingang: Zahlungen werden mit Datum am Beleg vermerkt; Einbehalte (Sicherheits- und Gewährleistungseinbehalt) werden mit Fälligkeit gesondert ausgewiesen.`,
        mitLexware ? `Übergabe an die Buchhaltung: Rechnungen werden mit PDF als Buchungsbeleg an ${a.buchhaltung || 'Lexware Office'} übergeben. Die Buchung selbst erfolgt dort.` : `Übergabe an die Buchhaltung: Die Rechnungs-PDFs (und ggf. E-Rechnungen) werden an die Buchhaltung bzw. das Steuerbüro weitergegeben.`,
        mitWerkora ? 'Zeiterfassung: Arbeitszeiten werden in Werkora erfasst. Crafturio liest sie zur Wochenfreigabe und Abrechnung, verändert sie aber nicht; Freigaben werden mit Zeitpunkt, freigebender Person und einer Prüfsumme der Einträge gespeichert. Ändert sich ein Eintrag nach der Freigabe, wird die Woche als „geändert“ markiert.' : '',
      ].filter(Boolean),
    },
    {
      titel: '3. Technische Systemdokumentation',
      tabelle: [
        ['Software', `${appName} (Web-App, läuft im Browser und als installierte App)`],
        ['Datenhaltung', a.speicher || '—'],
        ['Belegformate', 'PDF (Angebot, Auftragsbestätigung, Nachtrag, Rechnung, Abschlag, Storno, Mahnung, Abnahme); XRechnung (CII-XML); ZUGFeRD (PDF/A-3b, EN 16931)'],
        ['Nummernkreise', `Angebote ${an}JJJJ-NNNN, Rechnungen ${re}JJJJ-NNNN (gemeinsam für Rechnung, Abschlag, Storno)`],
        ['Zeitstempel', 'Jeder Beleg speichert Erstellungsdatum; Annahmen, Abnahmen und Zahlungen mit Datum'],
        ['Schnittstellen', [mitWerkora ? 'Werkora (Kunden, Angebote, Termine, Zeiten)' : '', mitLexware ? `${a.buchhaltung || 'Lexware Office'} (Kontakte, Angebotsentwürfe, Buchungsbelege)` : '', 'Datenexport als JSON'].filter(Boolean).join('; ')],
      ],
      absaetze: [],
    },
    {
      titel: '4. Betriebsdokumentation',
      absaetze: [
        `Zugriffsrechte: ${a.zugriff}`,
        `Datensicherung: ${a.datensicherung}`,
        `Papierbelege: ${a.aufbewahrungsort ? `Aufbewahrung in ${a.aufbewahrungsort}. ` : ''}${a.scan}`,
        `Kasse: ${a.kasse}`,
        'Aufbewahrungsfristen (§ 147 AO, § 257 HGB, Stand 2025): Rechnungen und Buchungsbelege 8 Jahre; Angebote, Auftragsbestätigungen und andere Geschäftsbriefe 6 Jahre; diese Verfahrensdokumentation als Organisationsunterlage 10 Jahre. Die Frist beginnt mit Ablauf des Kalenderjahres, in dem der Beleg entstanden ist. Daten werden in dieser Zeit nicht gelöscht; „Alle Daten löschen“ ist nur nach Ablauf aller Fristen oder nach vollständigem Export zulässig.',
        'Datenzugriff der Finanzverwaltung: Alle Daten können vollständig und maschinell auswertbar als JSON exportiert werden; Belege liegen als PDF bzw. XML vor.',
      ],
    },
    {
      titel: '5. Internes Kontrollsystem',
      absaetze: [
        'Vier-Augen-Blick bei KI-Vorschlägen: Kalkulationen der KI werden vor dem Versand geprüft; Preise aus der eigenen Preisliste haben Vorrang.',
        'Lückenlose Nummern: Rechnungsnummern werden ausschließlich von der Software vergeben und können nicht frei eingegeben werden.',
        'Festschreibung: Rechnungen werden mit dem Erstellen festgeschrieben, Korrekturen nur per Storno.',
        'Offene Posten: Die Übersicht zeigt überfällige Rechnungen, fällige Einbehalte und offene Nachträge; Mahnungen werden mit Stufe und Datum gespeichert.',
        'Änderungen an dieser Dokumentation werden mit neuem Stand-Datum erneut erzeugt und die alte Fassung aufbewahrt.',
      ],
    },
    {
      titel: '6. Stand und Freigabe',
      tabelle: [
        ['Stand', datumDe(heute)],
        ['Erstellt mit', appName],
        ['Freigegeben von', a.verantwortlich || betrieb.inhaber || ''],
      ],
      absaetze: ['Ort, Datum, Unterschrift: ________________________________________________'],
    },
  ];
}

/** Ein Projekt mit (auch stornierter) Rechnung oder Abschlag darf wegen der Aufbewahrungspflicht nicht gelöscht werden. */
export function loeschbar(p) {
  // Aus Werkora/Lexware übernommene Rechnungen sind nur Kopien – das Original
  // bleibt dort aufbewahrt. Solche Projekte dürfen wieder entfernt werden.
  const nurKopie = p?.rechnung?.importiert && !(p.rechnung.storno);
  return !((p?.rechnung && !nurKopie) || (p?.abschlaege || []).length || (p?.archiv || []).length);
}

// ---------------------------------------------------------------------------
// Eigene Datenfelder (betrieb.felder)
// ---------------------------------------------------------------------------
export const FELD_TYPEN = { text: 'Text', zahl: 'Zahl', datum: 'Datum', janein: 'Ja/Nein', auswahl: 'Auswahl' };
export const FELD_FUER = { projekt: 'Projekte', kunde: 'Kunden' };

/** Prüft und normalisiert eine Felddefinition. */
export function feldDefinition({ id, label, typ = 'text', fuer = 'projekt', optionen = '' }) {
  const name = String(label || '').trim();
  if (!name) throw new Error('Bitte einen Namen für das Feld eingeben.');
  if (!FELD_TYPEN[typ]) throw new Error('Unbekannter Feldtyp.');
  if (!FELD_FUER[fuer]) throw new Error('Unbekannter Bereich.');
  const liste = (Array.isArray(optionen) ? optionen : String(optionen).split(/[\n,;]/)).map((o) => String(o).trim()).filter(Boolean);
  if (typ === 'auswahl' && liste.length < 2) throw new Error('Für eine Auswahl bitte mindestens zwei Möglichkeiten angeben (durch Komma getrennt).');
  return { id, label: name.slice(0, 60), typ, fuer, ...(typ === 'auswahl' ? { optionen: [...new Set(liste)].slice(0, 30) } : {}) };
}

export function felderFuer(betrieb, fuer) {
  return (betrieb?.felder || []).filter((f) => f.fuer === fuer);
}

/** Liest einen Eingabewert (aus dem Formular) für ein Feld. Leer = undefined. */
export function feldWert(feld, roh) {
  if (feld.typ === 'janein') return roh === true || roh === 'ja' || roh === 'on' ? true : roh === 'nein' ? false : undefined;
  const s = String(roh ?? '').trim();
  if (!s) return undefined;
  if (feld.typ === 'zahl') {
    const n = Number(s.replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(n)) throw new Error(`„${feld.label}“: bitte eine Zahl eingeben.`);
    return n;
  }
  if (feld.typ === 'datum' && !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`„${feld.label}“: bitte ein Datum wählen.`);
  if (feld.typ === 'auswahl' && !(feld.optionen || []).includes(s)) throw new Error(`„${feld.label}“: ungültige Auswahl.`);
  return s.slice(0, 500);
}

/** Setzt alle Werte eines Bereichs aus einem Objekt {feldId: roh}; unbekannte bleiben erhalten. */
export function mitFeldwerten(obj, felder, roh) {
  const werte = { ...(obj.felder || {}) };
  for (const f of felder) {
    const w = feldWert(f, roh[f.id]);
    if (w === undefined) delete werte[f.id]; else werte[f.id] = w;
  }
  return { ...obj, felder: werte };
}

export function feldAnzeige(feld, wert) {
  if (wert === undefined || wert === null || wert === '') return '';
  if (feld.typ === 'janein') return wert ? 'Ja' : 'Nein';
  if (feld.typ === 'zahl') return Number(wert).toLocaleString('de-DE', { maximumFractionDigits: 4 });
  if (feld.typ === 'datum') return datumDe(wert);
  return String(wert);
}

/** Texte aller gefüllten Felder (für die Suche). */
export function feldTexte(obj, felder) {
  return felder.map((f) => feldAnzeige(f, obj?.felder?.[f.id])).filter(Boolean);
}
