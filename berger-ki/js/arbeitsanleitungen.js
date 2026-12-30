// Arbeitsanleitungen je Gewerk: Schritt für Schritt, was auf der Baustelle zu
// tun ist – vom Einrichten bis zur Übergabe. Je Auftrag wird eine oder mehrere
// Anleitungen zugewiesen (Vorschlag aus Auftragsart, Titel und Leistungen),
// die Monteure haken sie in der Mitarbeiter-App ab (Meldung „check“ mit
// Präfix an-), das Büro sieht den Stand. Vorlagen sind im Büro anpassbar
// (betrieb.anleitungen = [{ schluessel, name, icon, text }] – Liste, damit
// Löschen beim Zusammenführen in Firestore wirkt).
// Daten im Projekt: p.anleitung = { vorlagen: [schluessel], stand: {id: {am, von}}, extra: [{id, text}] }.
// Schritt mit „⚠ “ = Sicherheitspunkt, mit „📷 “ = Foto machen.
// Richtwerte und Hinweise ohne Gewähr – an Betrieb und Baustelle anpassen.
// Reine Logik (tests/arbeitsanleitungen.test.mjs).
import { auftragsartVon } from './auftragsart.js';

export const PRAEFIX = 'an-';
export const MAX_EXTRA = 40;
export const MAX_VORLAGEN = 4;

const BAUSTELLE_START = ['Termin, Zugang und Ansprechpartner beim Kunden bestätigen', 'Auftrag, Leistungen und Pläne lesen, Fragen vorher mit dem Büro klären',
  '📷 Vorher-Fotos aller Arbeitsbereiche', 'Zufahrt, Parken, Lagerfläche und Strom/Wasser vor Ort klären', 'Laufwege und Böden mit Vlies/Folie abdecken, Möbel schützen'];
const BAUSTELLE_ENDE = ['Arbeitsbereich besenrein reinigen, Abdeckungen entfernen', 'Reste, Verpackung und Abfall getrennt mitnehmen bzw. entsorgen',
  '📷 Nachher-Fotos aller Arbeitsbereiche', 'Kunde einweisen, offene Punkte als Mangel oder Zusatzarbeit melden', 'Abnahme mit Unterschrift in der App', 'Stunden und verbrauchtes Material im Tagesabschluss melden'];

// [titel, [schritte]] je Phase
export const ANLEITUNGEN = {
  'elektro-installation': { name: 'Elektroinstallation (Neubau / Sanierung)', icon: '⚡', gewerk: 'Elektro', phasen: [
    ['Baustelle einrichten', [...BAUSTELLE_START, 'Baustromverteiler mit RCD aufstellen bzw. vorhandenen Anschluss prüfen', 'Material und Werkzeug abgleichen (Packliste)', 'Absaugung, Staubschutzwand und Mauernutfräse bereitstellen']],
    ['Anzeichnen', ['Installationsplan bzw. Raumbuch mit dem Kunden durchgehen', 'Höhen festlegen: Schalter ca. 1,05 m, Steckdosen ca. 0,30 m, über Arbeitsplatte ca. 1,15 m (OKFF beachten)',
      'Schalter, Steckdosen, Auslässe und Dosen anzeichnen', 'Leitungswege in Installationszonen nach DIN 18015-3 anzeichnen (waagerecht 15–45 cm unter Decke/über Boden, senkrecht 10–30 cm neben Türen/Ecken)',
      'Standort Verteiler, Datendosen, Rauchwarnmelder, Außenanschlüsse anzeichnen', '📷 Angezeichnete Wände fotografieren', 'Kunde gibt die Anzeichnung frei (Notiz in der App)']],
    ['Schlitze und Dosen', ['⚠ Vorhandene Leitungen und Rohre orten (Leitungssucher), Altbestand spannungsfrei schalten', '⚠ PSA: Schutzbrille, Gehörschutz, Staubmaske (P2/P3), Absaugung Klasse M',
      'Schlitze fräsen bzw. stemmen – Tiefe in tragenden Wänden nach Statik begrenzen (DIN EN 1996), keine waagerechten Schlitze ohne Freigabe', 'Dosen bohren (Dosensenker), Tiefe für Gerätedosen bzw. tiefe Dosen beachten',
      'Hohlwand: Hohlwanddosen setzen, Kabel durch Ständerwerk führen', 'Decken-/Wanddurchbrüche bohren, Brandschutz-Abschottung notieren', 'Bauschutt sofort aufsaugen']],
    ['Leitungen verlegen', ['Leitungen nach Plan verlegen (Querschnitt und Absicherung nach Stromkreisliste)', 'Leerrohre für Daten, Rollladen, später nachrüstbare Leitungen', 'Leitungen an jeder Dose beschriften',
      'Dosen eingipsen, Schlitze verschließen (für Putzer bündig)', 'Fundament-/Potentialausgleich anschließen bzw. prüfen', '📷 Fotos der Leitungsführung vor dem Verputzen (Doku für den Kunden)']],
    ['Verteiler', ['Verteiler setzen, Hutschienen und Klemmen bestücken', 'RCD, LS, Überspannungsschutz nach Plan', 'Leitungen einführen, abisolieren, Aderendhülsen, auflegen', 'Stromkreisliste und Beschriftung']],
    ['Feininstallation', ['Schalter, Steckdosen und Abdeckrahmen montieren', 'Leuchtenauslässe mit Klemmen und Abdeckung versehen bzw. Leuchten montieren', 'Rauchwarnmelder setzen', 'Funktion jedes Stromkreises prüfen']],
    ['Prüfen und übergeben', ['⚠ Erstprüfung nach DIN VDE 0100-600: Sichtprüfung, Durchgängigkeit Schutzleiter, Isolationswiderstand, RCD-Auslösung, Schleifenimpedanz', 'Messwerte im Prüfprotokoll erfassen', ...BAUSTELLE_ENDE]],
  ] },
  'elektro-zaehlerschrank': { name: 'Zählerschrank / Hausanschluss', icon: '🔌', gewerk: 'Elektro', phasen: [
    ['Vorbereitung', [...BAUSTELLE_START.slice(0, 3), 'Netzbetreiber-Anmeldung und Termin für Zählersetzung/Plombe klären', 'TAB des Netzbetreibers und Platzbedarf prüfen', 'Kunde über Stromausfall informieren']],
    ['Demontage', ['⚠ 5 Sicherheitsregeln: freischalten, gegen Wiedereinschalten sichern, Spannungsfreiheit feststellen, erden und kurzschließen, benachbarte Teile abdecken',
      '⚠ Plombe nur nach Freigabe des Netzbetreibers öffnen', '📷 Altanlage und Zählerstand fotografieren', 'Alte Anlage demontieren, Leitungen kennzeichnen']],
    ['Montage', ['Zählerschrank setzen und befestigen', 'Hauptleitung, Haupterdungsschiene und Potentialausgleich anschließen', 'SLS, Überspannungsschutz Typ 1/2, RCD und LS nach Plan', 'Abgehende Stromkreise auflegen und beschriften']],
    ['Prüfen und übergeben', ['⚠ Erstprüfung nach DIN VDE 0100-600, Drehfeld prüfen', 'Fertigmeldung an den Netzbetreiber', '📷 Fertige Anlage mit Beschriftung fotografieren', ...BAUSTELLE_ENDE]],
  ] },
  'elektro-wallbox': { name: 'Wallbox / Ladestation', icon: '🚗', gewerk: 'Elektro', phasen: [
    ['Vorbereitung', [...BAUSTELLE_START.slice(0, 3), 'Anmeldung beim Netzbetreiber (ab 11 kW anmelden, über 11 kW Genehmigung) erledigt?', 'Leistungsreserve des Hausanschlusses prüfen', 'Leitungsweg und Montageort mit dem Kunden festlegen']],
    ['Installation', ['⚠ Zuleitung freischalten und sichern', 'Leitung verlegen, Durchbrüche abdichten', 'Eigener Stromkreis mit LS und RCD Typ A + DC-Fehlerstromerkennung bzw. RCD Typ B', 'Wallbox montieren und anschließen']],
    ['Inbetriebnahme', ['Wallbox konfigurieren (Leistung, App, Lastmanagement, ggf. § 14a-Steuerung)', '⚠ Prüfung nach DIN VDE 0100-600 inkl. RCD-Prüfung', 'Probeladung', '📷 Typenschild und Montage fotografieren', ...BAUSTELLE_ENDE]],
  ] },
  'elektro-pv': { name: 'PV-Anlage / Speicher', icon: '☀️', gewerk: 'Elektro', phasen: [
    ['Vorbereitung', [...BAUSTELLE_START.slice(0, 3), 'Netzanmeldung und Marktstammdatenregister vorbereitet', '⚠ Gerüst bzw. Absturzsicherung steht', 'Modulbelegung und Strings nach Plan prüfen']],
    ['Dach', ['Dachhaken und Schienen montieren, Eindeckung wieder schließen', 'Module montieren und verkabeln (Steckverbinder gleichen Herstellers)', 'DC-Leitungen geschützt ins Gebäude führen', '📷 Fotos der Unterkonstruktion und Stringverlegung']],
    ['Technik', ['Wechselrichter und Speicher montieren', 'DC- und AC-Anschluss, Überspannungsschutz, Potentialausgleich', 'Zählerplatz vorbereiten bzw. Zweirichtungszähler beantragen']],
    ['Inbetriebnahme', ['⚠ DC-Prüfung: Leerlaufspannung, Kurzschlussstrom, Isolationswiderstand je String', '⚠ AC-Prüfung nach DIN VDE 0100-600', 'Wechselrichter einrichten (Ländereinstellung, Einspeisebegrenzung, Monitoring)', 'Inbetriebnahmeprotokoll und Unterlagen für den Kunden', ...BAUSTELLE_ENDE]],
  ] },
  'elektro-unterverteilung': { name: 'Unterverteilung', icon: '🗄', gewerk: 'Elektro', phasen: [
    ['Vorbereitung', [...BAUSTELLE_START.slice(0, 3), 'Stromkreise und Belegung aufnehmen']],
    ['Umbau', ['⚠ 5 Sicherheitsregeln anwenden', '📷 Alte Verteilung fotografieren, Leitungen kennzeichnen', 'Neue Verteilung setzen, Zuleitung und Stromkreise auflegen', 'RCD/LS bzw. RCBO nach Plan, Beschriftung und Stromkreisliste']],
    ['Prüfen und übergeben', ['⚠ Prüfung nach DIN VDE 0100-600', ...BAUSTELLE_ENDE]],
  ] },
  'elektro-smarthome': { name: 'Smart Home / KNX', icon: '🏠', gewerk: 'Elektro', phasen: [
    ['Vorbereitung', [...BAUSTELLE_START.slice(0, 3), 'Funktionsliste mit dem Kunden abstimmen (Räume, Szenen, Taster)', 'Busleitung und Topologie planen']],
    ['Installation', ['Busleitung getrennt bzw. mit Abstand zu 230-V-Leitungen verlegen', 'Aktoren, Spannungsversorgung, Schnittstelle in der Verteilung', 'Taster, Sensoren und Präsenzmelder montieren']],
    ['Programmierung', ['Geräte adressieren und parametrieren', 'Szenen, Zeitschaltungen und App einrichten', 'Funktionstest Raum für Raum', 'Projektdatei sichern und dem Kunden übergeben', ...BAUSTELLE_ENDE]],
  ] },
  'elektro-kundendienst': { name: 'Kundendienst / Störung', icon: '🚨', gewerk: 'Elektro', phasen: [
    ['Vor Ort', ['Kunde befragen: Was geht nicht, seit wann, was wurde geändert?', '📷 Fehlerbild und Verteiler fotografieren', '⚠ Vor jeder Arbeit: 5 Sicherheitsregeln']],
    ['Fehlersuche', ['Ausgelöste Schutzorgane prüfen (RCD/LS)', 'Stromkreise einzeln zuschalten, Isolationsmessung', 'Fehler eingrenzen und dokumentieren', 'Kunden über Ursache und Kosten informieren, Zusatzarbeit melden falls nötig']],
    ['Abschluss', ['Fehler beheben, Funktion und Schutzmaßnahme prüfen', 'Regiebericht mit Unterschrift', 'Verbrauchtes Material melden']],
  ] },
  'pruefung-anlage': { name: 'Wiederholungsprüfung Anlage (VDE 0105-100) / Sicherheitscheck', icon: '🔍', gewerk: 'Elektro', phasen: [
    ['Vorbereitung', ['Termin, Zugang zu allen Räumen und Verteilern abstimmen', 'Unterlagen und letztes Prüfprotokoll bereitlegen', 'Abschaltzeiten mit dem Kunden absprechen (EDV, Kühlung, Heizung)']],
    ['Besichtigen', ['Verteiler: Beschriftung, Berührungsschutz, Schäden, Erwärmung', 'Leitungen, Steckdosen, Schalter auf Schäden', 'Potentialausgleich und Erdung', '📷 Mängel fotografieren']],
    ['Messen und erproben', ['⚠ Schutzleiterdurchgängigkeit', '⚠ Isolationswiderstand', '⚠ Schleifenimpedanz / Abschaltbedingung', '⚠ RCD-Auslösezeit und -strom', 'Funktion von RCD-Prüftaste und Schutzeinrichtungen']],
    ['Abschluss', ['Prüfprotokoll mit Messwerten erstellen', 'Mängel mit Dringlichkeit festhalten, Angebot zur Behebung anstoßen', 'Prüfplakette und nächster Termin', 'Wartung im System einplanen']],
  ] },
  'pruefung-geraete': { name: 'Geräteprüfung DGUV V3 (VDE 0701/0702)', icon: '🏷', gewerk: 'Elektro', phasen: [
    ['Vorbereitung', ['Geräteliste und letzte Prüfung abrufen', 'Prüfgerät kalibriert, Prüfplaketten und Etiketten dabei', 'Ansprechpartner und Räume abstimmen']],
    ['Prüfen je Gerät', ['Gerät erfassen (Inventarnummer, Typ, Standort)', 'Sichtprüfung: Gehäuse, Leitung, Stecker, Knickschutz', '⚠ Schutzleiterwiderstand (Schutzklasse I)', '⚠ Isolationswiderstand bzw. Ableitstrom', 'Funktionsprüfung', 'Plakette mit nächstem Termin aufkleben']],
    ['Abschluss', ['Defekte Geräte kennzeichnen und dem Kunden melden (nicht weiter benutzen)', 'Prüfprotokolle erstellen und übergeben', 'Nächste Prüfung einplanen']],
  ] },
  'wartung-rauchmelder': { name: 'Rauchwarnmelder-Wartung (DIN 14676)', icon: '🔥', gewerk: 'Elektro', phasen: [
    ['Je Melder', ['Melder vorhanden, richtiger Ort, nicht abgedeckt oder überstrichen', 'Raucheindringöffnungen frei, Umgebung 50 cm frei', 'Funktionsprüfung mit Prüftaste bzw. Prüfgas', 'Batterie bzw. Ablaufdatum prüfen, Melder älter als 10 Jahre tauschen']],
    ['Abschluss', ['Wartungsprotokoll je Wohnung', 'Nutzer informieren, fehlende Zugänge notieren', 'Nächste Wartung in 12 Monaten einplanen']],
  ] },
  'wartung-allgemein': { name: 'Wartung allgemein', icon: '🔧', gewerk: '', phasen: [
    ['Vorbereitung', ['Wartungsvertrag und Checkliste des Herstellers bereitlegen', 'Ersatz- und Verschleißteile dabei', 'Termin und Zugang bestätigen']],
    ['Wartung', ['📷 Zustand vor der Wartung fotografieren', 'Sichtprüfung, Reinigung, Verschleißteile prüfen bzw. tauschen', 'Funktionsprüfung und Messwerte erfassen', 'Mängel mit Dringlichkeit festhalten']],
    ['Abschluss', ['Wartungsbericht mit Unterschrift', 'Nächsten Termin einplanen', 'Verbrauchtes Material melden']],
  ] },
  abbruch: { name: 'Abbruch / Rückbau', icon: '🔨', gewerk: 'Abbruch / Rückbau', phasen: [
    ['Vorbereitung', [...BAUSTELLE_START, '⚠ Schadstoffe klären: bei Baujahr vor 1993 Asbest, KMF, PAK prüfen lassen – bei Verdacht Arbeit stoppen', '⚠ Strom, Wasser und Gas absperren bzw. sichern lassen', 'Tragende Bauteile klären – nichts ohne Freigabe entfernen', 'Container bzw. Big Bags bestellen, Stellplatz klären']],
    ['Schutz', ['Staubschutzwände und Zugang abschotten', 'Bleibende Bauteile, Fenster und Böden schützen', '⚠ PSA: Helm, Schutzbrille, Handschuhe, Gehörschutz, Staubmaske', 'Absaugung bzw. Wasser gegen Staub']],
    ['Rückbau', ['Einbauten und Ausstattung demontieren (Wiederverwertbares getrennt)', 'Beläge entfernen (Fliesen, Böden, Tapeten)', 'Wände bzw. Decken nach Freigabe zurückbauen', 'Abfälle sortenrein trennen (Holz, Metall, mineralisch, Gemisch)']],
    ['Abschluss', ['Untergrund für das Folgegewerk vorbereiten', 'Entsorgungsnachweise sammeln', ...BAUSTELLE_ENDE]],
  ] },
  bodenleger: { name: 'Bodenbelag verlegen', icon: '🪵', gewerk: 'Bodenleger', phasen: [
    ['Vorbereitung', [...BAUSTELLE_START, 'Material 24–48 h im Raum akklimatisieren lassen', 'Raumklima prüfen (ca. 18–22 °C, Luftfeuchte 40–65 %)']],
    ['Untergrund', ['Alten Belag entfernen, Leisten abnehmen', '⚠ CM-Messung Restfeuchte Estrich (Grenzwerte je Belag beachten), Ergebnis notieren', 'Ebenheit prüfen (DIN 18202), Risse und Fugen schließen', 'Grundieren, spachteln bzw. ausgleichen', 'Türen kürzen falls nötig']],
    ['Verlegen', ['Verlegerichtung und Startreihe festlegen (Lichteinfall)', 'Dämmunterlage bzw. Dampfbremse verlegen', 'Belag verlegen bzw. verkleben, Fugenversatz einhalten', 'Randabstand/Dehnfuge 8–10 mm zu Wänden und Durchgängen', 'Übergangs- und Abschlussprofile setzen']],
    ['Abschluss', ['Sockelleisten montieren', 'Oberfläche reinigen bzw. erstpflegen, Pflegeanleitung übergeben', ...BAUSTELLE_ENDE]],
  ] },
  fliesen: { name: 'Fliesen legen', icon: '🧱', gewerk: 'Fliesen', phasen: [
    ['Vorbereitung', [...BAUSTELLE_START, 'Fliesen, Fugenfarbe und Verlegemuster mit dem Kunden bestätigen', 'Chargen prüfen und Fliesen auf Schäden kontrollieren']],
    ['Untergrund', ['Untergrund prüfen: tragfähig, eben, trocken (CM-Messung bei Estrich)', 'Grundieren bzw. ausgleichen', 'Abdichtung in Nassbereichen nach DIN 18534 mit Dichtband in Ecken und Manschetten an Durchdringungen', '📷 Abdichtung vor dem Fliesen fotografieren']],
    ['Verlegen', ['Fliesenspiegel planen: Mitte, Schnittkanten, Höhen von Armaturen und Steckdosen', 'Fliesen im Dünnbett verlegen (Kontaktfläche, ggf. Floating-Buttering)', 'Gefälle zum Ablauf einhalten', 'Schnitte, Bohrungen für Armaturen und Dosen', 'Bewegungsfugen offen lassen']],
    ['Verfugen', ['Fugen nach Trocknung verfugen und abwaschen', 'Silikonfugen in Ecken und Anschlüssen', 'Schleier entfernen', ...BAUSTELLE_ENDE]],
  ] },
  badsanierung: { name: 'Badsanierung komplett', icon: '🛁', gewerk: 'Sanitär', phasen: [
    ['Planung und Vorbereitung', [...BAUSTELLE_START, 'Planung mit dem Kunden: Sanitärobjekte, Fliesen, Höhen, Steckdosen und Licht', 'Nachbarn bzw. Hausverwaltung informieren, Wasser-Absperrung klären', 'Ersatz-WC für den Kunden klären']],
    ['Rückbau', ['⚠ Wasser absperren, Strom im Bad abschalten', 'Sanitärobjekte, Fliesen und Vorwand zurückbauen', 'Schutt entsorgen, Untergrund prüfen']],
    ['Rohinstallation', ['Wasser- und Abwasserleitungen neu verlegen (Gefälle Abwasser)', 'Vorwandelemente und Unterputzkörper setzen', 'Elektro: Leitungen, Dosen, Potentialausgleich (Schutzbereiche DIN VDE 0100-701)', '⚠ Druckprobe der Wasserleitungen, Protokoll', '📷 Leitungen vor dem Verschließen fotografieren']],
    ['Trockenbau und Abdichtung', ['Vorwand beplanken (imprägnierte Platten)', 'Abdichtung nach DIN 18534 mit Dichtbändern', 'Duschfläche mit Gefälle bzw. bodengleiche Duschrinne']],
    ['Fliesen und Endmontage', ['Fliesen legen und verfugen', 'Sanitärobjekte, Armaturen und Accessoires montieren', 'Elektro-Feininstallation, Spiegel und Licht', 'Silikonfugen', 'Dichtheit und Funktion aller Anschlüsse prüfen']],
    ['Übergabe', [...BAUSTELLE_ENDE, 'Pflegehinweise und Garantieunterlagen übergeben']],
  ] },
  maler: { name: 'Malerarbeiten', icon: '🎨', gewerk: 'Maler / Lackierer', phasen: [
    ['Vorbereitung', [...BAUSTELLE_START, 'Farbtöne und Glanzgrad mit dem Kunden festlegen', 'Möbel in die Raummitte, mit Folie abdecken']],
    ['Abkleben und Untergrund', ['Böden, Fenster, Türen und Steckdosen abdecken bzw. abkleben', '⚠ Steckdosen- und Schalterabdeckungen nur nach Freigabe abnehmen', 'Alte Tapeten bzw. lose Farbe entfernen', 'Untergrund prüfen (Wischprobe, Kratzprobe, Saugfähigkeit)', 'Risse und Löcher spachteln, schleifen', 'Grundieren (Tiefgrund bzw. Sperrgrund bei Flecken)']],
    ['Beschichten', ['Ggf. tapezieren (Vlies/Raufaser), Stöße sauber', 'Decke zuerst, dann Wände', 'Erster Anstrich, Trocknungszeit einhalten', 'Zweiter Anstrich, Kanten sauber schneiden', 'Lackierarbeiten an Türen, Zargen, Heizkörpern']],
    ['Abschluss', ['Abklebebänder ziehen, solange die Farbe frisch ist', 'Nachbessern bei Streiflicht', 'Möbel zurückstellen', ...BAUSTELLE_ENDE]],
  ] },
  trockenbau: { name: 'Trockenbau', icon: '🧰', gewerk: 'Trockenbau', phasen: [
    ['Vorbereitung', [...BAUSTELLE_START, 'Wand- bzw. Deckenlage, Türöffnungen, Höhen und Anforderungen (Schall, Brand, Feuchte) klären']],
    ['Unterkonstruktion', ['Lage anzeichnen (Laser), Anschlussprofile mit Dichtband setzen', 'UW-/CW-Profile bzw. Deckenabhänger montieren, Achsabstand 62,5 cm bzw. nach System', 'Türzargen bzw. Aussteifungsprofile', 'Elektro- und Sanitärleitungen vor dem Beplanken abstimmen', '📷 Ständerwerk mit Leitungen fotografieren']],
    ['Beplanken und Dämmen', ['Erste Seite beplanken (Stöße versetzt, Schrauben nach System)', 'Dämmung einbringen', 'Zweite Seite beplanken, Steckdosen ausschneiden (Hohlwanddosen)', 'In Feuchträumen imprägnierte Platten']],
    ['Spachteln', ['Fugen mit Bewehrungsstreifen spachteln', 'Schraubköpfe spachteln, Kanten mit Kantenschutz', 'Oberfläche in der vereinbarten Qualitätsstufe Q1–Q4 schleifen', ...BAUSTELLE_ENDE]],
  ] },
  fenster: { name: 'Fenster / Türen einbauen', icon: '🪟', gewerk: 'Fenster / Türen', phasen: [
    ['Vorbereitung', [...BAUSTELLE_START, 'Lieferung prüfen: Maße, Öffnungsrichtung, Verglasung, Schäden', 'Öffnungsmaße am Bau nachmessen']],
    ['Ausbau', ['Altes Element ausbauen, Laibung säubern', 'Laibung bzw. Anschlussfläche ausbessern', 'Alte Fensterbänke ggf. entfernen']],
    ['Einbau', ['Element ausrichten (lot- und waagerecht, Diagonalen)', 'Befestigen nach Herstellervorgabe (Schrauben bzw. Anker, Abstände)', 'Anschluss nach RAL-Einbau: innen luftdicht, Mitte dämmend, außen schlagregendicht', 'Fensterbänke innen und außen montieren', 'Bei Türen: Zarge setzen, Schwelle, Türblatt einhängen']],
    ['Abschluss', ['Beschläge einstellen, Öffnen/Schließen und Dichtungen prüfen', 'Laibungen verputzen bzw. Abdeckleisten', 'Schutzfolien entfernen, Bedienung und Pflege erklären', ...BAUSTELLE_ENDE]],
  ] },
  entruempelung: { name: 'Entrümpelung / Haushaltsauflösung', icon: '📦', gewerk: 'Entrümpelung / Haushaltsauflösung', phasen: [
    ['Vorbereitung', ['Besichtigung: Umfang, Etage, Aufzug, Parkmöglichkeit, Halteverbot', 'Mit dem Kunden klären: was bleibt, was wird verwertet, Wertgegenstände und Dokumente', 'Container bzw. Fahrzeuge und Helfer einplanen', '📷 Vorher-Fotos']],
    ['Räumen', ['⚠ Schwere Lasten zu zweit, Tragegurte, Handschuhe und Sicherheitsschuhe', 'Raum für Raum räumen, Fundsachen (Bargeld, Dokumente, Schmuck) dem Kunden übergeben', 'Sortieren: Wertstoffe, Elektroschrott, Sperrmüll, Sondermüll (Farben, Chemikalien, Batterien)', 'Möbel demontieren, Treppenhaus schützen']],
    ['Abschluss', ['Entsorgung bzw. Abgabe an Verwertung, Nachweise sammeln', 'Räume besenrein bzw. nach Vereinbarung reinigen', '📷 Nachher-Fotos', 'Übergabe mit Unterschrift, Schlüssel zurückgeben']],
  ] },
  garten: { name: 'Gartenpflege', icon: '🌳', gewerk: 'Garten- und Landschaftspflege', phasen: [
    ['Vorbereitung', ['Leistungen und Flächen mit dem Kunden abstimmen', '⚠ Geräte prüfen (Messer, Schutzhauben), PSA: Gehörschutz, Schutzbrille, Handschuhe', '⚠ Gehölzschnitt: Schonzeit 1. März – 30. September beachten (§ 39 BNatSchG), nur Form- und Pflegeschnitt', '📷 Vorher-Fotos']],
    ['Arbeiten', ['Rasen mähen, Kanten schneiden', 'Hecken und Sträucher schneiden', 'Beete jäten, Laub entfernen', 'Wege und Flächen reinigen', 'Bewässerung bzw. Düngung nach Vereinbarung']],
    ['Abschluss', ['Grünschnitt laden und entsorgen', 'Geräte reinigen', '📷 Nachher-Fotos', 'Stunden und Entsorgung melden']],
  ] },
  hausmeister: { name: 'Hausmeisterservice', icon: '🏢', gewerk: 'Hausmeisterservice', phasen: [
    ['Rundgang', ['Außenbereich: Zugänge, Beleuchtung, Mülltonnenplatz, Briefkästen', 'Treppenhaus und Flure: Licht, Türen, Schließanlage, Fluchtwege frei', 'Keller und Technik: Heizung (Druck, Störung), Wasser, Zählerräume', 'Dach, Rinnen und Fallrohre (Sichtkontrolle)', '📷 Schäden fotografieren']],
    ['Kleinreparaturen', ['Leuchtmittel tauschen', 'Türen und Schlösser einstellen', 'Kleinschäden beheben bzw. Schadensmeldung an die Verwaltung']],
    ['Abschluss', ['Mülltonnen bereitstellen bzw. zurückstellen', 'Rundgangprotokoll mit Datum', 'Offene Punkte an Büro bzw. Verwaltung melden']],
  ] },
  reinigung: { name: 'Gebäudereinigung', icon: '🧽', gewerk: 'Gebäudereinigung', phasen: [
    ['Vorbereitung', ['Leistungsverzeichnis bzw. Reinigungsplan des Objekts lesen', 'Reinigungsmittel nach Plan (Farbsystem für Tücher), Sicherheitsdatenblätter beachten', '⚠ Nie Reiniger mischen, Handschuhe und ggf. Schutzbrille', 'Warnschilder „Rutschgefahr“ dabei']],
    ['Reinigen', ['Von oben nach unten, von sauber nach schmutzig', 'Oberflächen, Türen und Griffe', 'Sanitär: WC, Waschbecken, Armaturen, Spiegel, Verbrauchsmaterial auffüllen', 'Küche bzw. Teeküche', 'Böden saugen und wischen', 'Müll leeren und trennen', 'Glas und Fenster nach Plan']],
    ['Abschluss', ['Sichtkontrolle, Mängel und Schäden melden', 'Geräte und Tücher reinigen', 'Leistungsnachweis abzeichnen lassen']],
  ] },
  allgemein: { name: 'Allgemeine Baustelle', icon: '📋', gewerk: '', phasen: [
    ['Start', BAUSTELLE_START], ['Arbeiten', ['Arbeiten laut Auftrag ausführen', 'Abweichungen und Zusatzarbeiten sofort melden', 'Bautagebuch täglich']], ['Abschluss', BAUSTELLE_ENDE],
  ] },
};

const ELEKTRO_JE_ART = { installation: 'elektro-installation', zaehlerschrank: 'elektro-zaehlerschrank', wallbox: 'elektro-wallbox', pv: 'elektro-pv', verteiler: 'elektro-unterverteilung', smarthome: 'elektro-smarthome', kundendienst: 'elektro-kundendienst', sanierung: 'elektro-installation' };

// Erkennung aus Titel, Beschreibung und Leistungen (Reihenfolge = Vorrang)
const MUSTER = [
  ['pruefung-geraete', /(dguv|ortsveränderlich|geräteprüfung|vde\s*070[12])/i],
  ['pruefung-anlage', /(wiederholungsprüfung|anlagenprüfung|sicherheitscheck|vde\s*0105|elektroprüfung)/i],
  ['wartung-rauchmelder', /(rauchwarnmelder|rauchmelder).{0,30}(wartung|prüfung)|(wartung|prüfung).{0,30}rauch(warn)?melder|din\s*14676/i],
  ['badsanierung', /(badsanier|badumbau|badrenovier|bad\s+(komplett|neu|sanieren)|neues bad|badezimmer)/i],
  ['abbruch', /(abbruch|rückbau|entkern|abriss|demontage der alten)/i],
  ['fliesen', /(fliese|feinsteinzeug|mosaik)/i],
  ['bodenleger', /(bodenbelag|laminat|vinyl|parkett|teppich|designboden|klickboden|pvc-boden|\bboden verlegen)/i],
  ['maler', /(maler|streichen|anstrich|tapezier|tapete|lackier|spachteln)/i],
  ['trockenbau', /(trockenbau|rigips|gipskarton|ständerwerk|abhangdecke|abgehängte decke|vorwand|trennwand)/i],
  ['fenster', /(fenster|haustür|innentür|zarge|türelement|türen einbauen|tür einbauen|dachfenster)/i],
  ['entruempelung', /(entrümpel|haushaltsauflösung|räumung|wohnungsauflösung)/i],
  ['garten', /(garten|rasen|hecke|baumschnitt|grünpflege|grünschnitt|laub)/i],
  ['hausmeister', /(hausmeister|objektbetreuung|objektkontrolle)/i],
  ['reinigung', /(reinigung|unterhaltsreinigung|glasreinigung|grundreinigung|putzen)/i],
];
const ELEKTRO_TEXT = /(elektr|steckdose|schalter|leitung|verteiler|sicherung|zähler|wallbox|photovoltaik|\bpv\b|knx|smart[-\s]?home|beleuchtung|leuchte|rcd|fi-schalter|kabel)/i;

const txt = (s, n = 200) => String(s ?? '').trim().slice(0, n);
const hash = (s) => { let h = 5381; for (const c of String(s)) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
const projektText = (p) => [p?.titel, p?.beschreibung, ...((p?.angebot?.positionen || p?.ergebnis?.positionen || []).slice(0, 60).map((x) => `${x.bezeichnung || ''} ${x.beschreibung || ''}`))]
  .filter(Boolean).join(' \n ');

/** Vorlage als bearbeitbarer Text: „# Phase“ und darunter ein Schritt je Zeile. */
export function anleitungAlsText(v) {
  return (v?.phasen || []).map(([t, s]) => [`# ${t}`, ...s].join('\n')).join('\n\n');
}

/** Text aus dem Editor in Phasen zerlegen. */
export function anleitungAusText(text) {
  const phasen = [];
  for (const zeile of String(text || '').split(/\r?\n/)) {
    const z = zeile.trim().replace(/^[-*•]\s*/, '');
    if (!z) continue;
    if (z.startsWith('#')) { phasen.push([txt(z.replace(/^#+\s*/, ''), 80) || 'Abschnitt', []]); continue; }
    if (!phasen.length) phasen.push(['Arbeiten', []]);
    if (phasen.at(-1)[1].length < 60) phasen.at(-1)[1].push(txt(z, 240));
  }
  const ok = phasen.filter(([, s]) => s.length);
  if (!ok.length) throw new Error('Bitte mindestens einen Schritt eintragen.');
  if (ok.length > 20) throw new Error('Höchstens 20 Abschnitte.');
  return ok;
}

/** Alle Vorlagen: Standard, vom Betrieb angepasste und eigene. */
export function anleitungVorlagen(betrieb = {}) {
  const eigen = Array.isArray(betrieb?.anleitungen) ? betrieb.anleitungen : [];
  const aus = new Set(betrieb?.anleitungenAus || []);
  const out = {};
  for (const [k, v] of Object.entries(ANLEITUNGEN)) if (!aus.has(k)) out[k] = { ...v, schluessel: k, standard: true, angepasst: false };
  for (const v of eigen) {
    const k = String(v?.schluessel || '');
    if (!/^[\w-]{1,40}$/.test(k)) continue;
    let phasen; try { phasen = anleitungAusText(v.text); } catch { continue; }
    const basis = ANLEITUNGEN[k];
    out[k] = { name: txt(v.name, 80) || basis?.name || 'Eigene Anleitung', icon: txt(v.icon, 4) || basis?.icon || '📋', gewerk: basis?.gewerk || '', phasen, schluessel: k, standard: !!basis, angepasst: true };
  }
  return out;
}

/** Vorschlag für einen Auftrag (Schlüssel, höchstens MAX_VORLAGEN). */
export function anleitungVorschlag(p, betrieb = {}) {
  const vorlagen = anleitungVorlagen(betrieb);
  const t = projektText(p);
  const treffer = [];
  const add = (k) => { if (vorlagen[k] && !treffer.includes(k) && treffer.length < MAX_VORLAGEN) treffer.push(k); };
  if (p?.art === 'wartung') add(/rauch/i.test(t) ? 'wartung-rauchmelder' : /dguv|gerät/i.test(t) ? 'pruefung-geraete' : /prüf|sicherheitscheck/i.test(t) ? 'pruefung-anlage' : 'wartung-allgemein');
  for (const [k, re] of MUSTER) if (re.test(t) && !(k === 'fliesen' && treffer.includes('badsanierung'))) add(k);
  const gewerke = betrieb?.gewerke || [];
  const elektro = gewerke.includes('Elektro') || !gewerke.length;
  // Bad und Prüfungen enthalten die Elektro-Schritte schon
  const schonElektro = treffer.some((k) => k === 'badsanierung' || k.startsWith('pruefung-') || k.startsWith('wartung-'));
  if (elektro && !schonElektro && (p?.art === 'kundendienst' || ELEKTRO_TEXT.test(t))) add(ELEKTRO_JE_ART[auftragsartVon(p)] || 'elektro-installation');
  if (!treffer.length) {
    const g = Object.values(vorlagen).find((v) => v.gewerk && gewerke.includes(v.gewerk));
    add(g ? g.schluessel : 'allgemein');
  }
  return treffer;
}

/** Zugewiesene Vorlagen (eingetragen oder Vorschlag). */
export function anleitungSchluessel(p, betrieb = {}) {
  const v = anleitungVorlagen(betrieb);
  if (Array.isArray(p?.anleitung?.vorlagen)) return p.anleitung.vorlagen.filter((k) => v[k]);
  return anleitungVorschlag(p, betrieb);
}

/** Alle Punkte des Auftrags mit Stand, gegliedert nach Vorlage und Abschnitt. */
export function anleitung(p, betrieb = {}) {
  const vorlagen = anleitungVorlagen(betrieb);
  const stand = p?.anleitung?.stand || {};
  const teile = [];
  for (const k of anleitungSchluessel(p, betrieb)) {
    const v = vorlagen[k];
    const gesehen = new Set();
    const phasen = v.phasen.map(([titel, schritte]) => ({ titel, punkte: schritte.map((s) => {
      let id = `${PRAEFIX}${k}-${hash(s)}`;
      while (gesehen.has(id)) id += 'x';
      gesehen.add(id);
      const warn = s.startsWith('⚠');
      const foto = s.startsWith('📷');
      return { id, text: s.replace(/^(⚠|📷)\s*/u, ''), warn, foto, erledigt: !!stand[id], am: stand[id]?.am || '', von: stand[id]?.von || '' };
    }) }));
    teile.push({ schluessel: k, name: v.name, icon: v.icon, phasen });
  }
  const extra = (p?.anleitung?.extra || []).map((e) => ({ id: e.id, text: e.text, warn: false, foto: false, erledigt: !!stand[e.id], am: stand[e.id]?.am || '', von: stand[e.id]?.von || '' }));
  if (extra.length) teile.push({ schluessel: 'extra', name: 'Zusätzlich für diesen Auftrag', icon: '➕', phasen: [{ titel: 'Eigene Punkte', punkte: extra }] });
  const alle = teile.flatMap((t) => t.phasen.flatMap((ph) => ph.punkte));
  const erledigt = alle.filter((x) => x.erledigt).length;
  return { teile, gesamt: alle.length, erledigt, prozent: alle.length ? Math.round((erledigt / alle.length) * 100) : 0, naechster: alle.find((x) => !x.erledigt) || null, eingetragen: Array.isArray(p?.anleitung?.vorlagen) };
}

/** Vorlagen eines Auftrags festlegen (Haken bleiben erhalten). */
export function anleitungSetzen(p, schluessel, betrieb = {}) {
  const v = anleitungVorlagen(betrieb);
  const liste = [...new Set((schluessel || []).map(String))].filter((k) => v[k]);
  if (liste.length > MAX_VORLAGEN) throw new Error(`Höchstens ${MAX_VORLAGEN} Anleitungen je Auftrag.`);
  return { ...p, anleitung: { ...(p.anleitung || {}), vorlagen: liste } };
}

/** Haken setzen/entfernen (aus Meldung oder im Büro). */
export function hakeAnleitung(p, punktId, an, { am = new Date().toISOString(), von = '' } = {}) {
  if (!String(punktId).startsWith(PRAEFIX)) return p;
  const a = p.anleitung || {};
  const stand = { ...(a.stand || {}) };
  if (an) stand[punktId] = { am: String(am).slice(0, 16), von: txt(von, 80) }; else delete stand[punktId];
  return { ...p, anleitung: { ...a, stand } };
}

/** Eigener Schritt nur für diesen Auftrag. */
export function anleitungExtra(p, text, { id }) {
  const t = txt(text, 240);
  if (!t) throw new Error('Bitte einen Text eingeben.');
  const a = p.anleitung || {};
  if ((a.extra || []).length >= MAX_EXTRA) throw new Error(`Höchstens ${MAX_EXTRA} eigene Punkte.`);
  return { ...p, anleitung: { ...a, extra: [...(a.extra || []), { id: `${PRAEFIX}x-${id}`, text: t }] } };
}

export function anleitungExtraWeg(p, punktId) {
  const a = p.anleitung || {};
  const stand = { ...(a.stand || {}) }; delete stand[punktId];
  return { ...p, anleitung: { ...a, extra: (a.extra || []).filter((e) => e.id !== punktId), stand } };
}

/**
 * Vor der Abnahme: offene Sicherheitspunkte (⚠) und Foto-Punkte (📷).
 * teile: anleitung(p).teile oder das Baustellen-Dokument (gleiches Format).
 * sperre: Betrieb hat „Abnahme erst nach allen Sicherheitspunkten“ eingeschaltet.
 */
export function offenVorAbnahme(teile = [], { istAn = (pt) => !!pt.erledigt, sperre = false } = {}) {
  const alle = (teile || []).flatMap((t) => (t.phasen || []).flatMap((ph) => ph.punkte || []));
  const sicherheit = alle.filter((pt) => pt.warn && !istAn(pt)).map((pt) => pt.text);
  const fotos = alle.filter((pt) => pt.foto && !istAn(pt)).map((pt) => pt.text);
  return { sicherheit, fotos, gesperrt: !!sperre && sicherheit.length > 0, hinweis: sicherheit.length + fotos.length > 0 };
}

/**
 * Nachweis als Tabelle (PDF): je Schritt Abschnitt, Text, Stand, wann, wer.
 * Ohne Emoji (PDF-Schrift), Sicherheits- und Fotopunkte als Kennzeichen.
 */
export function anleitungNachweisZeilen(a) {
  const zeit = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}${iso.length > 10 ? ` ${iso.slice(11, 16)}` : ''}` : '');
  const zeilen = [];
  for (const t of a?.teile || []) {
    for (const ph of t.phasen) {
      for (const x of ph.punkte) {
        zeilen.push([`${t.name} – ${ph.titel}`, `${x.warn ? '[Sicherheit] ' : x.foto ? '[Foto] ' : ''}${x.text}`, x.erledigt ? 'erledigt' : 'offen', zeit(x.am), x.von || '']);
      }
    }
  }
  return zeilen;
}

/** Alle Haken zurücksetzen (z. B. nächster Wartungstermin). */
export const anleitungNeu = (p) => ({ ...p, anleitung: { ...(p.anleitung || {}), stand: {} } });

/** Kurzform fürs Baustellen-Dokument (Mitarbeiter-App): nur angenommene, nicht abgerechnete Aufträge. */
export function anleitungFuerBaustelle(p, betrieb = {}) {
  try {
    const aktiv = p?.status === 'angenommen' || p?.angebot?.unterschrift || p?.art === 'kundendienst' || p?.art === 'wartung';
    if (!aktiv || p.rechnung) return [];
    return anleitung(p, betrieb).teile.map((t) => ({ name: t.name, icon: t.icon, phasen: t.phasen.map((ph) => ({ titel: ph.titel, punkte: ph.punkte.map((x) => ({ id: x.id, text: x.text, warn: x.warn, foto: x.foto, erledigt: x.erledigt })) })) }));
  } catch { return []; }
}

/** Vorlage des Betriebs speichern (Änderung an Standard oder eigene). */
export function anleitungVorlageSpeichern(betrieb, schluessel, { name, icon, text }) {
  const k = String(schluessel || '');
  if (!/^[\w-]{1,40}$/.test(k)) throw new Error('Ungültiger Schlüssel.');
  anleitungAusText(text);
  if (!txt(name, 80) && !ANLEITUNGEN[k]) throw new Error('Bitte einen Namen eingeben.');
  const eigen = (Array.isArray(betrieb.anleitungen) ? betrieb.anleitungen : []).filter((v) => v?.schluessel !== k);
  if (eigen.length >= 60) throw new Error('Höchstens 60 eigene Anleitungen.');
  eigen.push({ schluessel: k, name: txt(name, 80), icon: txt(icon, 4), text: String(text).slice(0, 12000) });
  return { ...betrieb, anleitungen: eigen, anleitungenAus: (betrieb.anleitungenAus || []).filter((x) => x !== k) };
}

/** Änderung verwerfen (Standard) bzw. eigene Vorlage löschen; Standard ausblenden mit ausblenden=true. */
export function anleitungVorlageZuruecksetzen(betrieb, schluessel, { ausblenden = false } = {}) {
  const eigen = (Array.isArray(betrieb.anleitungen) ? betrieb.anleitungen : []).filter((v) => v?.schluessel !== schluessel);
  const aus = new Set(betrieb.anleitungenAus || []);
  if (ausblenden && ANLEITUNGEN[schluessel]) aus.add(schluessel); else aus.delete(schluessel);
  return { ...betrieb, anleitungen: eigen, anleitungenAus: [...aus] };
}
