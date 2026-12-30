# Crafturio – Änderungen

## Eigene Seitenleiste je Person

- Seitenleiste → **⚙ Seitenleiste anpassen** (jetzt auch in der
  Kompakt-Ansicht): Gruppen und Seiten mit ↑ ↓ verschieben; je Seite
  „Immer sichtbar“, „Unter ‚Alle anzeigen‘“ oder „Ausblenden“.
- Gilt nur für das eigene Konto und auf allen Geräten (gespeichert unter
  `bergerKi/{betrieb}/leisten/{uid}`, Regeltest R129: nur das eigene
  Dokument, nur Büro-Konten, feste Felder). Auf dem Gerät gemerkt, damit die
  Leiste sofort steht.
- Die Menü-Seite (Handy) zeigt die Gruppen in derselben Reihenfolge; die
  Gruppenseiten zeigen weiter alle Seiten, auch ausgeblendete. Suche findet
  alles. Einstellungen lassen sich nicht ausblenden.
- „Funktionen ausblenden“ unter Module bleibt für den ganzen Betrieb.
- Mitarbeiter-App unverändert.

## Bedienung: schneller, weniger Klicks

- **Favoriten und „Zuletzt benutzt“**: Stern oben rechts auf jeder Menüseite;
  Favoriten stehen in der Seitenleiste und mit den zuletzt benutzten Seiten
  im Menü und in der leeren Suche (nur auf diesem Gerät gespeichert).
- **Funktionen ein-/ausblenden** je Betrieb: Einstellungen → Module →
  „Einzelne Funktionen ausblenden“. Daten bleiben erhalten, die Seite ist nur
  nicht mehr im Menü; Einstellungen bleiben immer sichtbar.
- **Rückgängig statt Rückfrage** beim Löschen von Aufgaben und Kontakten in
  der Akte (7 Sekunden). Rechnungen, Kassenbuch und andere festgeschriebene
  Daten bleiben wie bisher mit Rückfrage bzw. unveränderbar.
- **Vorschaubilder**: Neue Fotos bekommen ein kleines Vorschaubild (ca. 200 px);
  Listen (Projekte, Akte, Protokoll) laden dieses statt des Originals und erst
  beim Scrollen. Ältere Fotos ohne Vorschaubild zeigen weiter das Original.
- **Übersetzungen nur bei Bedarf**: Die Sprachdatei der Mitarbeiter-App wird
  nur geladen, wenn eine andere Sprache als Deutsch gewählt ist.
- **Lexware-Abgleich einmal am Tag**: Beim ersten Öffnen der Startseite am Tag
  liest die App den Abgleich (nur lesend) und zeigt unter „Braucht dich“, wie
  viele Zahlungen zu übernehmen sind, Rechnungen fehlen oder abweichen. Danach
  gilt der gemerkte Stand bis zum nächsten Tag. Übernommen wird nichts
  automatisch.
- **Rechnungen im Postfach**: Auf der Seite Eingangsrechnungen sucht die App im
  verbundenen Gmail (vorhandene Leseberechtigung) nach Mails der letzten
  45 Tage mit PDF- oder XML-Rechnung und zeigt die noch nicht erfassten.
  „Übernehmen“ liest E-Rechnungen direkt, sonst per KI, und öffnet das
  Formular zum Prüfen; die Eingangsrechnung merkt sich die Mail, damit sie
  nicht erneut angeboten wird. Ohne Klick wird nichts gebucht und keine KI
  aufgerufen. Einzelne Mails lassen sich ausblenden (nur auf diesem Gerät).
- **Büro-Arbeitsliste**: gibt es bereits als „Braucht dich“ auf der
  Startseite (Freigaben, Rechnungsprüfung, Skonto, Mahnlauf, Versand,
  Nachfassen, Aufgaben …); ergänzt um den Lexware-Hinweis.
- Messung vorher/nachher: siehe CRAFTURIO-ARCHITEKTUR.md, „Messwerte Handy“.

## Kassenbon scannen

- Kassenbuch → **📷 Kassenbon scannen** (auch im Formular „Ausgabe“/„Einnahme“):
  Foto oder PDF des Bons; bei Ausgaben trägt die KI Betrag (brutto), Datum,
  Steuersatz, Geschäft und Bon-Nummer ein – zum Prüfen vor dem Buchen.
  Liest die KI nichts, bleibt der Bon trotzdem an der Buchung.
- Der Bon wird mit der Buchung gespeichert (mit SHA-256), ist in der Liste
  markiert und im Detail zu öffnen; Buchung und Bon bleiben unveränderbar
  (Regeltest R128).
- Zuordnung: Die App schlägt die **Kostenart** vor (aus Geschäft und
  Positionen, z. B. Tankstelle → Fahrzeuge, Baumarkt → Material) und den
  **Auftrag** (Kommission/Auftragsnummer auf dem Bon, sonst der eine Auftrag mit
  Arbeitszeit bzw. Termin am Bon-Tag). Mit Auftrag zählt der Bon netto in
  dessen Nachkalkulation (im selben Schreibvorgang wie die Kassenbuchung);
  ein Storno nimmt ihn wieder heraus. Die Kostenart geht in BWA und EÜR.
- Service Worker `kk-v151`.

## Lexware-Abgleich und Einnahmen-Überschuss-Rechnung

- Finanzen → **Lexware-Abgleich**: Zahlungen aus Lexware übernehmen (mit
  Zahlungsdatum aus Lexware, Teilzahlungen), fehlende Rechnungen und
  Eingangsrechnungen, abweichende Beträge, Stornos, Belege nur in Lexware.
- Eingangsrechnungen als Einkaufsbeleg mit Buchungskategorie und Beleg-Datei
  an Lexware (einzeln oder gesammelt), § 13b mit eigener Kategorie.
- Lexware-Worker: neue lesende Aktionen (Belegliste für den Abgleich,
  Zahlungen, Kategorien) und Einkaufsbeleg; Tests 11/11.
- Finanzen → **Einnahmen-Überschuss-Rechnung**: Gewinn nach Zahlungsdatum aus
  Rechnungen, Abschlägen, Eingangsrechnungen, Kasse und AfA, mit USt-Zahlungen
  ans Finanzamt, Prüfhinweisen (Anlagegut?), CSV und PDF. Vorbereitung, keine
  Steuererklärung.
- Service Worker `kk-v149`.

## E-Rechnung geprüft, Belegjournal unteilbar, Bremse für öffentliche Wege

- ZUGFeRD-PDFs (11 Fälle) in der CI aus dem App-Code erzeugt und mit
  Mustang/veraPDF geprüft: 11 von 11 gültig (PDF/A-3b und XML).
- Beleg und Belegjournal werden beim Speichern in einem Schreibvorgang
  gespeichert (Regeltest R127).
- Öffentliche Wege (Bezahlen, Kundenseite, Anfrage, IDS) je IP gebremst
  (10 je Minute, Worker-Test B16).
- Service Worker `kk-v148`.

## Schneller Start, Krank-Tag, Foto-Prüfsumme, Barrierefreiheit, Arbeitsanleitung

- Schneller erster Start: Liste aus dem Stand vom letzten Mal, Server im
  Hintergrund, Seite wird bei Abweichung neu aufgebaut. Emulator: erster
  Aufruf „Heute“ nach Neustart 4,7 s → 0,3 s.
- Startseite holt ungelesene Mails höchstens einmal je Minute.
- Offline-Speichern gegen den Firestore-Emulator geprüft (7/7).
- „Krank“ in der Zeiterfassung → Krank-Tag in der Personalakte (mit
  getrennter Personalakte).
- Fotos und Dokumente: SHA-256 beim Hochladen, „Echtheit prüfen“.
- Barrierefreiheit: axe-Prüfung 0 Verstöße (hell/dunkel), neuer Browser-Test.
- Arbeitsanleitung: Hinweis/Sperre der Abnahme bei offenen
  Sicherheitspunkten, Nachweis als PDF.
- kk-Repo: Unit- und Browser-Tests in GitHub Actions. Service Worker `kk-v147`.

## App-Stand und Werkora-Listen im Zwischenspeicher

- Einstellungen → **App-Stand**: laufende Version (Service Worker) und
  Ladezeiten der letzten Seiten auf diesem Gerät (nur lokal, keine
  Übertragung). Damit lässt sich mit echten Daten prüfen, welche Seite
  langsam ist und ob das Gerät schon den neuen Stand hat.
- Werkora-Listen (`anbindung.js`, z. B. Termine/Zeiten, wenn Werkora das
  Team führt) laufen ebenfalls über den Live-Zwischenspeicher.
- Messung Startseite mit 300 Projekten, 500 Kunden, 2.000 Zeiten bei
  4-fach gedrosselter CPU (Demo): Aufbau 0,3–0,5 s – das Rechnen ist nicht
  der Engpass. Service Worker `kk-v142`.

## Schnelle Seitenwechsel (Live-Zwischenspeicher)

- Bisher lud jeder Seitenwechsel alle Listen der Seite neu vom Server (die
  Startseite 18 Sammlungen, Projekte mehrfach). Jetzt wird jede Sammlung
  einmal geladen und danach über eine Live-Verbindung aktuell gehalten
  (`js/livecache.js`); Seitenwechsel lesen aus dem Speicher.
- Messung (Firestore-Emulator, 150 ms Laufzeit, 4 Mbit/s, Testdaten mit
  150 Projekten): Seitenwechsel **3,0–4,1 s → 2–13 ms** (nach dem ersten
  Aufruf einer Seite). Erster Aufruf unverändert (ca. 4–5 s).
- Änderungen anderer Geräte kommen über die Live-Verbindung an; nach
  eigenem Speichern wird einmal neu vom Server gelesen. Abmelden schließt
  alle Live-Verbindungen. Service Worker `kk-v140`.

## Schneller Start und dauerhafte Google-Verbindung

- **Start vom Gerät statt aus dem Netz**: Der Service Worker liefert die
  rund 250 App-Dateien jetzt direkt aus dem Gerätespeicher (vorher bei jedem
  Start aus dem Netz). Messung mit 100 ms Verzögerung je Anfrage (wie
  Mobilfunk), Median aus 5 Starts: **4.739 ms → 297 ms**.
- **Neue Versionen**: Jede Änderung an den App-Dateien ändert den Stand in
  `sw.js` (`node tools/sw-stand.mjs`, geprüft von `tests/sw-stand.test.mjs`).
  Der Browser lädt den neuen Stand im Hintergrund; die App lädt einmal neu –
  sofort kurz nach dem Start oder im Hintergrund, sonst Hinweis „Neue
  Version bereit · Neu laden“ (nichts Eingetipptes geht verloren).
- **Google dauerhaft verbinden** (Einstellungen → E-Mail): einmal
  bestätigen, danach verbinden sich Gmail und Kalender beim Start selbst und
  bleiben verbunden (Erneuerung vor Ablauf, beim Zurückkehren in die App und
  vor jedem Senden). Funktioniert auch auf weiteren Geräten mit demselben
  Konto. Nur für Inhaber und Büro. Ohne Einrichtung am Server bleibt alles
  wie bisher (Google fragt stündlich).
- Service Worker `kk-v138`.

## Kompakt-Ansicht

- **Standard: nur das Wichtigste im Menü** – 22 Einträge statt über 140:
  Kunden, Postfach, Angebote, Vorlagen, Aufträge, Kundendienst, Wartung &
  Verträge, Aufgaben, Plantafel, Material & Leistungen, Bausteine,
  Bestellungen, Rechnungen, Mahnlauf, Eingangsrechnungen, Zahlungsabgleich,
  DATEV-Export, Team & Zeiten, Mitarbeiter, Wochenzettel, Urlaubskalender,
  Auswertung. Einstellungen bleiben vollständig.
- **Nichts entfernt**: Alle anderen Seiten bleiben über die Suche (Strg K),
  Links und „Braucht dich“ erreichbar; Daten bleiben unverändert.
- **Umschalten**: „➕ Alle Funktionen einblenden“ in der Seitenleiste oder
  Einstellungen → Module → Umfang. Gilt für den ganzen Betrieb
  (`betrieb.umfang`: `kompakt` / `voll`). Mitarbeiter-App unverändert.
- Service Worker `kk-v134`.
- „Braucht dich“ zeigt weiter alle Hinweise, auch gesetzliche Pflichten zu
  ausgeblendeten Seiten (ArbZG, Ersthelfer, Freistellungsbescheinigung).

## Runde 25c (Nachtrag) – Gesundheitsdaten getrennt

- **Krank-Zeiten nur in der Personalakte**: Abwesenheiten der Art „krank“
  stehen vollständig in `personal/{id}` (Feld `krankzeiten`). Im
  Mitarbeiter-Dokument bleibt ein neutraler Eintrag „Abwesend“ für Plantafel,
  Umplanung und Arbeitszeitkonto. Die Regeln verbieten `krankzeiten` im
  Mitarbeiter-Dokument.
- **Krankmeldungen in eigener Sammlung**: `krankmeldungen/{id}` statt
  `urlaubsantraege`. Mitarbeiter melden sich selbst und sehen ihre eigenen
  Meldungen; Büro-Konten nur mit dem Recht „Personalakte“ (R126, 20 Prüfungen).
- **Umzug der Altdaten** durch ein berechtigtes Konto beim Öffnen; erst neu
  schreiben, dann alt entfernen.
- **Neue Abwesenheitsart „Abwesend“** (Grund in der Personalakte), auch im
  Urlaubskalender (Kürzel A).
- **Bewertet, nicht umgesetzt**: serverseitige Sperre für Einkaufspreise
  (#10) und Export (#11) – Begründung in `CRAFTURIO-ROLLEN.md`.
- Nur wirksam mit `personalGetrennt` (Website); Demo und Basis-App unverändert.
- Service Worker `kk-v133`.

## Runde 37 – Qualitätssicherung

- **Testbestand verifiziert**: 914 Unit-Tests, 220 Regeltests (App), 95
  Browser-Tests, 663 Website-Tests, 125 Website-Regeltests, 23 Worker-Tests.
  Die sechs bekannten fehlschlagenden Browser-Tests laufen wieder (keine
  Prüfung abgeschwächt). Details: `CRAFTURIO-TESTBERICHT.md`.
- **Browser-Tests im Repo**: `tests-e2e/` mit Läufer `laufen.sh`
  (`npm run test:e2e`), Testdateien und README; vorher nur im Arbeitsverzeichnis.
- **Neue Abläufe**: Anfrage bis Zahlungseingang mit Journal und Doppelklick-Schutz;
  KI-Ausfall (Eingabe bleibt erhalten, Rechnung ohne KI); Internet-Ausfall (App
  und nachgeladene Bereiche aus dem Service-Worker-Cache); Zeiterfassung ohne Netz;
  10.000 Kunden und 3.000 Aufträge im Browser.
- **Kalendertests mit festen Zeitpunkten**: Feiertage aller 16 Bundesländer,
  Stichtage, Werktage, Sonntage, Monats- und Jahreswechsel, Schaltjahre,
  Sommer-/Winterzeit, 5 Zeitzonen.
- **Gleichzeitige Rechnungserstellung**: Zwei Geräte, die gleichzeitig eine
  Rechnung stellen, bekommen jetzt beide eine eigene, fortlaufende Nummer
  (vorher scheiterte die zweite mit einem Rechtefehler; doppelte Nummern gab es
  nie). Neues Modul `wiederholen.js`, Emulator-Test mit 12 parallelen Rechnungen.
- **Lasttest** `npm run test:last`: 10.000 Kunden, 50.000 Rechnungen, 100.000
  Betriebsmittel, 1–100 Mitarbeiter. Lohn-Monatsauswertung für 100 Mitarbeiter
  beschleunigt (Gruppierung statt quadratischer Suche).
- **Neue Dokumente**: TESTBERICHT, RECHTSWERTE (aus dem Rechtsregelwerk erzeugt),
  BACKUP, SCHNITTSTELLEN, DATENSCHUTZ.
- Service-Worker-Cache `kk-v132`.

## Runde 36 – Codequalität und Performance (erster Schritt)

- **app.js zerlegt**: 149 Seiten aus 10 Menübereichen (arbeit, kunden, belege,
  planung, material, team, finanzen, ablage, einstellungen, weitere) liegen
  jetzt in `js/views/<bereich>.js` und werden erst beim ersten Aufruf geladen;
  app.js schrumpft von 31.885 auf 21.171 Zeilen (−40 % Größe). Kein
  Framework-Wechsel, keine Funktion entfernt. Verschoben wurde nur, was ein
  Prüfwerkzeug als gefahrlos erkannt hat (kein geteilter Zustand).
- **Lazy Loading** von 21 Fachmodulen, die nur auf einzelnen Seiten gebraucht
  werden; Bereichsmodule werden nach der ersten Seite im Leerlauf vorgeladen.
- **Router**: eine ältere, langsamere Seite kann eine neuere nicht mehr
  überschreiben (vorher möglich bei schnellem Wechsel).
- **Messbar**: JavaScript bis zur ersten Seite 6.197 → 4.900 KB (−21 %),
  Startseite steht nach 556 → 465 ms (lokal, Median aus 5 Läufen). Details und
  Messverfahren: `CRAFTURIO-ARCHITEKTUR.md`.
- Service-Worker-Cache `kk-v131` mit den neuen Modulen (offline verfügbar).
- Werkzeuge (`tools/` im kk-Repo): Auslagern, Lazy Loading, Import-Aufräumen,
  Performance-Messung.

## Runde 35 – Plattformverwaltung (SaaS-Vorbereitung)

**Getrennte Plattformverwaltung** für den Softwarebetreiber (Menü
„Einstellungen › Plattformverwaltung“, nur sichtbar für Konten mit Eintrag
`plattformAdmins/<uid>`, der ausschließlich in der Firebase-Konsole gesetzt
wird). Daten liegen getrennt unter `plattform/daten/**`; Plattform-Admins sehen
**keine Betriebsdaten**.
- **Tarife zentral**: Crafturio Solo, Team, Business, Enterprise mit Preis
  Monat/Jahr, Benutzer-, KI- und Speichergrenzen, Testtagen und Funktionsliste.
  Preise sind **nicht festgelegt** (leer), bis der Betreiber sie einträgt;
  unsinnige Werte (Jahrespreis > 12 Monate, 0 Benutzer) werden abgewiesen.
- **Betriebe**: Registrierung (auch automatisch nach der Einrichtung eines
  neuen Betriebs, nur Stammdaten, Tarif Solo, Zahlung „keine“), E-Mail-
  Bestätigung → Testphase, Lizenz aktivieren, sperren (mit Grund), Tarifwechsel
  (Herabstufung nur, wenn Benutzer/KI/Speicher in die neuen Grenzen passen),
  Zahlungsstatus von Hand, Verlauf je Betrieb.
- **Kontingente** Benutzer, KI-Aufrufe/Monat, Speicher mit Warnung ab 80 %.
- **Kostenkontrolle**: Kosten je Betrieb aus Kostensätzen des Betreibers
  gegen den Tarifpreis.
- **Rechnungen an Softwarekunden nur als Entwurf**; Versand und Einzug erst
  nach gesonderter Freigabe. **Keine echten Abonnements, keine Zahlungen.**
- **Kündigung** zum Monatsende, **Datenexport** vermerken, **kontrollierte
  Löschung**: nur nach Vertragsende und Export, Frist 30 Tage, Freigabe durch
  eine zweite Person (die Ausführung der Löschung erfolgt serverseitig und ist
  noch nicht automatisiert).
- **Support-Tickets** mit Antworten und Status; **dokumentierte
  Supportzugriffe** nur mit Grund und Zustimmung des Betriebs (oder als
  begründeter Notfall), zeitlich begrenzt.
- **Systemstatus** je Komponente (von Hand gepflegt), **Wartungsmeldungen**,
  **Versionen**, **Fehlermeldungen** gruppiert, **Wiederherstellung**: Prüfung
  einer Datensicherung gegen den Betrieb mit Ablaufplan.
- Firestore-Regeln: `plattform/daten/**` nur für Plattform-Admins; ein Betrieb
  darf nur seinen eigenen Registrierungseintrag (Status registriert/bestätigt,
  Tarif Solo, Zahlung keine) anlegen und lesen. 16 Emulator-Tests (kk),
  R125 (Website).
- Nebenbei (#48): Positionen mit Kundenbeistellung werden nicht bestellt und in
  der Materialliste gekennzeichnet.

## Runde 34 – Gekündigte oder abgebrochene Aufträge, Beweissicherung

**Kündigungsakte** (im Auftrag unter „Schreiben an den Auftraggeber“ › „Auftrag
gekündigt / abgebrochen“, Recht „Rechnungen“):
- Erfasst Vertragsgrundlage, Vertragsdokument, Auftragsdatum, ursprünglichen
  Auftragswert, Kündigungsdatum, Zugang (Datum und Weg), kündigende Partei,
  dokumentierten Grund mit Beleg, Planungsleistungen, Baustellenzustand,
  gemeinsames Aufmaß, Schlüsselübergabe und Herausgabe von Unterlagen.
- Aus dem Auftrag übernommen: Leistungsstand je Position (ausgeführt / nicht
  ausgeführt), Arbeitsstunden, freigegebene und offene Nachträge, Abschläge,
  Fotos, Schriftverkehr, Dokumente.
- **Materialliste** mit Status bestellt / geliefert / eingebaut / zurückgegeben /
  Beistellung, rückgabefähig und Rücknahmegebühr – vorbelegt aus Bestellungen
  und Material-Einkäufen am Auftrag.
- **Abrechnungsvorschlag in drei getrennten Blöcken**: 1. dokumentierte Kosten,
  2. Vergütung für erbrachte Leistungen (vereinbarte Preise × Leistungsstand,
  abzüglich Abschläge), 3. rechtlich zu prüfen (nicht erbrachte Leistungen mit
  Hinweis auf § 648 / § 648a BGB bzw. § 8 VOB/B, nicht freigegebene Nachträge,
  geliefertes Material). **Keine Einstufung** einer Kündigung als wirksam oder
  unwirksam – Hinweis „keine Rechtsberatung“.
- **Chronologische Projektakte** aus Anfrage, Angebot, Auftragsbestätigung,
  Terminen, Arbeitszeiten, Nachträgen, Abschlägen, Bestellungen, Lieferungen,
  Schreiben, Behinderungen, Kündigung, Aufmaß und Übergabe.
- **Änderungshistorie**: jede Änderung mit Zeit, Person, Feld, alt → neu; die
  Historie wird nie gekürzt. Abgeschlossene Akten nehmen nur noch Notizen an.
- **Export**: PDF „Kündigungsakte“ (alle Übersichten, Fotoliste, Historie) und
  JSON-Paket für Steuerberater oder Rechtsanwalt mit SHA-256-Prüfsumme.
- Der Auftrag, seine Rechnungen und Abschläge bleiben unverändert; gekündigte
  Aufträge erscheinen nicht mehr in den Verlustwarnungen.

**Behinderungstagebuch** je Auftrag: Zeitraum, Ursache, Beschreibung, Folgen,
Ausfallstunden, Personen und Verknüpfung zur Behinderungsanzeige.

**Kundenbeistellung**: Materialpositionen lassen sich als „Material stellt der
Kunde“ kennzeichnen (Hinweis in der Positionszeile, Übernahme in die
Materialliste der Kündigungsakte).

Bereits vorhanden und nur verknüpft: digitale Auftragsbestätigung,
Nachtragsfreigabe per Link mit Online-Unterschrift, Teilabnahme
(Abnahmeprotokoll), Subunternehmerverwaltung.

- Tests: `kuendigung.test.mjs` (6), E2E `e2e-runde34` (21). SW-Cache kk-v129.

## Runde 33 – Chef-Cockpit, Unternehmenssimulator, Verlustwarnungen

**Chef-Cockpit** (Auswertung › Chef-Cockpit, Recht „Auswertungen“): 26 Kennzahlen
– Nettoumsatz, Material- und Arbeitsumsatz, Zahlungseingang, Deckungsbeitrag
(gesamt, Quote, je Auftrag, je Mitarbeiter), Fix-, variable, Personal- und
Fahrzeugkosten, Kosten je km, Betriebsergebnis (Vorschau), abrechenbare und
produktive Stunden, effektiver Stundensatz, Mindeststundensatz, Angebotsquote,
Auftragsbestand, offene und überfällige Forderungen, nicht abgerechnete
Leistungen, Liquidität (tiefster Stand der 13-Wochen-Vorschau), Steuerreserve
(Planungswert), monatlicher Mindestumsatz, Auslastungsprognose.
- Jede Zahl lässt sich aufklappen: **Rechenweg** und **Datenquelle**.
- Getrennte Blöcke: Umsatz (gestellte Rechnungen), Zahlungseingang (Geld auf dem
  Konto), Deckungsbeitrag, Ergebnis, Liquidität, Auftragswert, Forderungen,
  Planungswerte.
- Fehlen Daten, steht „–“ mit Hinweis, was fehlt – keine geschätzten Werte.
- Rechnet mit den vorhandenen Modulen (Einnahmen & Ausgaben, Liquiditätsvorschau,
  Produktive Stunden, Stundensatz-Rechner, Fahrzeugkosten, Nachkalkulation).

**Unternehmenssimulator** mit acht Fragen: weiterer Mitarbeiter, nötiger
Stundensatz, Aufträge je Monat, Gehaltserhöhung, weiteres Fahrzeug, Klein- vs.
Großaufträge (DB je Stunde aus abgerechneten Aufträgen), wirtschaftlichster
Auftraggeber, steigende Materialkosten. Vorbelegt mit eigenen Zahlen, jedes
Ergebnis mit Rechenweg und Annahmen; gespeichert wird nichts.

**Verlustwarnungen** je laufendem Auftrag (im Auftrag unter dem Stundenbudget und
gesammelt im Cockpit): Stundenbudget überschritten, Material-Einkauf über
Kalkulation, Zielmarge unterschritten (mit Prognose), offene Zusatzarbeiten,
nicht beauftragte Nachträge, hoher Fahrtanteil, fehlende Materialbuchungen.
Grenzwerte einstellbar (Standard 15 % Marge, +10 % Material, 20 % Fahrt).

**Fertigstellungsprognose**: Fortschritt aus dem Leistungsstand (falls
gepflegt), sonst aus den Stunden; hochgerechnete Gesamtstunden, Enddatum aus dem
Arbeitstempo der letzten 14 Tage, voraussichtliches Ergebnis und Marge.

- Tests: `chefcockpit.test.mjs` (5), E2E `e2e-runde33` (21). SW-Cache kk-v128.

## Runde 32 – Crafturio AI: Preisherkunft, Freigaben, Protokoll, Prüfliste

**Preisherkunft je Position**: Jede Position zeigt, woher der Preis kommt –
Eigene Preisliste, Lieferantenpreis (nur aus eingelesenem Katalog),
Leistungsbaustein, vergleichbarer Auftrag, manuell hinterlegt oder
**KI-Schätzung**. Was die KI liefert, bleibt eine Schätzung, auch wenn sie eine
Quelle nennt (z. B. „Richtwert Fachhandel“ oder eine Websuche). Über dem
Angebot steht die Übersicht mit der Summe der Schätzungen; „✓ Schätzpreise
geprüft“ markiert sie als vom Menschen geprüft (Preis bleibt gleich). Wer eine
Position bearbeitet und speichert, hat sie ebenfalls geprüft. Der
Angebots-Check warnt vor ungeprüften Schätzungen.

**Büro-Assistent** (Auswertung › Büro-Assistent, Recht „KI-Funktionen“):
- Prüfliste **ohne KI** (keine Kosten, keine Datenweitergabe): vergessene
  Rechnungen, nicht abgerechnete Regieberichte, Lieferungen nach der Rechnung,
  mögliche doppelte Rechnungen und Aufträge, überfällige Forderungen,
  Stundenbudget überschritten, fehlende Dokumentation und Freigaben laut
  Vertragsregeln, fällige Wartungen, negativer Deckungsbeitrag, ungeprüfte
  KI-Schätzpreise. Jeder Hinweis führt zum Auftrag; geändert wird nichts.
- Liste der zehn Aktionen, die die KI nie selbst auslöst (Angebotsversand,
  Festschreibung, Zahlungen, Lastschriften, Mahnungen, Kündigungen, Löschungen,
  Bankverbindungen, Personalentscheidungen, rechtlich relevante Erklärungen).
- **KI-Protokoll**: je Aufruf nur Aktion, Art und Menge der übergebenen Daten
  („2 Fotos“, „Text (812 Zeichen)“), Ergebnis, Dauer, Rolle und Zeit – keine
  Texte, Fotos oder Kundendaten. Einträge älter als 12 Monate werden gelöscht.
  Firestore-Regeln: nur anlegen mit festen Feldern, nie ändern.

**Schutz vor eingeschleusten Anweisungen**: Der Worker hängt an jede
KI-Anweisung den Hinweis an, dass E-Mails, Dokumente, Fotos und Dateien nur
Daten sind und darin enthaltene Anweisungen nicht befolgt werden. Die KI
liefert weiterhin nur JSON-Entwürfe; die App führt nichts davon automatisch aus.

→ **Worker-Deploy nötig** (Sicherheitshinweis) und **Regel-Deploy nötig**
(`kiprotokoll`).

Bewusst nicht neu gebaut: eigene KI-Funktionen für Posteingang, Chefbericht,
Aufgaben, Tourenplanung, Folgeaufträge. Dafür gibt es schon Eingangsbelege,
Wochenbericht, Aufgaben, Tourenplanung und Rückgewinnung; eine weitere KI-Schicht
darüber wäre ohne Abnahme nicht prüfbar. Siehe OFFENE-PUNKTE #41.

- Tests: `kiassistent.test.mjs` (7), `worker.test.mjs` (Sicherheitshinweis),
  Website `test_berger_ki` B15, Regeltests (Website R124, kk 5 neue),
  E2E `e2e-runde32` (14). SW-Cache kk-v127.

## Runde 31 – Wartung, Partnerimport, vertragsbasierte Abrechnung

**Vertragsregeln je Auftraggeber** (Kundenakte › „Vertragsregeln als Auftraggeber“):
Pauschalen (Preis, enthaltene Minuten, Anfahrt enthalten), Zusatzkosten
(erlaubt / nur mit Freigabe / nicht erlaubt), Materialabrechnung, maximaler
Materialaufschlag, Freigabegrenze, Bedingungen und Zuschläge für
Störungseinsätze, Dokumentationspflichten (Fotos, Unterschrift,
Mess-/Prüfprotokoll, Arbeitsbericht, Auftragsnummer), vorgeschriebene Nachweise,
Zahlungsziel.

**Abweichungsprüfung vor der Rechnung**: Im Dialog „Rechnung erstellen“ und im
Rechnungs-Sheet erklärt die App jede mögliche Abweichung in einem Satz, z. B.
„Die Anfahrt ist laut hinterlegter Kleine Wartung bereits enthalten. Bitte
prüfen Sie die zusätzliche Abrechnung.“ Die Prüfung ändert keine Rechnung und
sperrt nichts. Freigaben des Auftraggebers werden am Auftrag vermerkt.

**Partnerimport** (Service › „Partneraufträge importieren“):
1. E-Mail-Text einfügen oder CSV wählen (ohne KI) – Screenshot/PDF über die KI.
2. Erkannte Felder neben dem Original, unsichere Felder gelb markiert.
3. Dublettenprüfung: gleiche Auftragsnummer, bekannter Endkunde (Name,
   Adresse, Telefon, E-Mail).
4. Auftraggeber (zahlt) und Endkunde (vor Ort) getrennt; Vertragsregeln des
   Auftraggebers werden angezeigt.
5. Angelegt wird erst nach „Geprüft – Auftrag anlegen“ (Kundendienstauftrag).
6. Tourenvorschlag: Qualifikation, Termine am Tag, Entfernung, Tagesgrenzen.

**Tourenplanung**: maximale Kilometer und Termine je Tag einstellbar, mit
Warnung bei Überschreitung.

**Worker**: neuer Endpunkt `POST /api/auftrag` (nur Admin/Büro, zählt nicht
zum Kontingent, KI darf nichts erfinden, unsichere Felder werden gemeldet).
→ **Worker-Deploy nötig**, sonst funktioniert nur der Import ohne KI.

Nicht umgesetzt: direkte Partner-Schnittstellen (keine dokumentierte,
zulässige API vorhanden – keine erfundene Anbindung), Excel-Dateien direkt
(.xlsx; bitte als CSV speichern), Fehlercodes/Ersatzteile/Betriebsstunden als
eigene Felder der Anlagenakte.

- Tests: `vertragsregeln.test.mjs` (4), `partnerimport.test.mjs` (6),
  `worker.test.mjs` (+1), Website `test_berger_ki` B12c, E2E `e2e-runde31` (23).
- SW-Cache kk-v126.

## Runde 30 – Prüftechnik (Geräteprüfung)

Aufbauend auf der vorhandenen Geräteprüfung (DGUV V3, DIN EN 50699 / VDE 0702,
DIN EN 50678 / VDE 0701) mit Grenzwerten, Prüfplaketten, Protokoll-PDF,
Unterschrift und Abrechnung nach Stückzahl.

Ablauf für z. B. 264 Betriebsmittel:

1. **Prüfkosten kalkulieren** (Geräteprüfung › „Prüfkosten kalkulieren“):
   Minuten je Gerät × Stundensatz, Plaketten, Einrichten, Anfahrt → Angebot.
2. **Geräteliste importieren** (CSV): Inventar-Nr., Bezeichnung, Hersteller,
   Typ, Serien-Nr., Standort, Schutzklasse. Vorhandene Geräte werden nur
   ergänzt.
3. **Geräte-Etiketten mit QR** vor der Prüfung (Inventar-Nr. als QR, lesbar
   für Scanner am Prüfgerät).
4. **Messwerte importieren** (CSV aus der Prüfgeräte-Software): Zuordnung
   über Inventar- oder Serien-Nr., Einheiten werden umgerechnet (mΩ, kΩ, µA …).
   Unbekannte Geräte und unlesbare Werte werden gemeldet, **nichts wird
   geschätzt**. Der Import setzt **kein Urteil** und schließt nicht ab.
5. **Fachliche Prüfung und Abschluss** durch die Elektrofachkraft wie bisher
   (Unterschrift). Neu: Rückfrage, wenn die Kalibrierung des Messgeräts
   fehlt oder am Prüfdatum abgelaufen ist.
6. **Mängelliste → Reparaturangebot**: je Gerät mit Mangel eine Position mit
   Befund; Reparaturpreise bleiben offen, dazu die Prüfung nach
   Instandsetzung.
7. Rechnung nach Stückzahl und Wiederholungsprüfung (Fälligkeiten) wie bisher.

Herstellerimporte (Metrel, Gossen Metrawatt, Fluke, Benning, HT Instruments,
Beha-Amprobe): Es gibt **keine** direkte Anbindung und keine erfundene
Schnittstelle. Der Import ist ein generischer CSV-Import über Spaltennamen;
die Exportformate der Hersteller-Software sind nicht hinterlegt und nicht mit
Originaldateien getestet (siehe Offene Punkte).

- Tests: `geraeteimport.test.mjs` (6), E2E `e2e-runde30` (15 Prüfungen).
- SW-Cache kk-v125.

## Runde 29 – Onboarding, Navigation, Mitarbeiter-App

- **29a** Die Ersteinrichtung fragt zusätzlich nach Unternehmensform,
  Mitarbeiterzahl, Einsatzgebiet und den benötigten Modulen.
  - Sieben abschaltbare Module: Elektroplanung & Rechner, Service & Wartung,
    Lager & Einkauf, Team & Personal, Fuhrpark, Marketing & Kundenbindung,
    Auswertungen.
  - Vorschlag nach Gewerk und Größe (z. B. Maler ohne Mitarbeiter: ohne
    Elektro, Service, Team, Fuhrpark). Gespeichert in `betrieb.moduleAus`.
  - Ausgeblendete Module fehlen nur in Menü und Seitenleiste. Seiten bleiben
    über Suche und Links erreichbar, Daten bleiben erhalten. Wieder
    einschalten unter Einstellungen › Module.
- **29b** Navigation nach der vorgegebenen Struktur: Heute, Kunden,
  Vertrieb, Aufträge, Planung, Service, Material, Finanzen, Team,
  Auswertung, Einstellungen (`navigation.js`).
  - Alle bisherigen Einträge sind zugeordnet, keiner wurde entfernt; ein Test
    liest die Einträge aus `app.js` und prüft das.
  - Alte Links `#/profil/arbeit`, `#/profil/belege`, `#/profil/ablage` führen
    in den passenden neuen Bereich.
- **29c** Mitarbeiter-App mit fünf Hauptbereichen: Heute, Zeit, Auftrag,
  Dokumentation, Mein Bereich.
  - Große, gleich breite Flächen (mind. 48 px hoch), kein seitliches Scrollen
    auf dem Handy, in allen acht App-Sprachen.
  - Alle bisherigen Funktionen sind weiter da; Wochenplan als Unterreiter von
    „Auftrag“, Urlaub unter „Mein Bereich“.
- Tests: `navigation.test.mjs` (6), Übersetzungstest erweitert; E2E
  `e2e-runde29` (24 Prüfungen). Vier ältere E2E-Skripte auf die neuen
  Bereichsnamen umgestellt (gleiche Prüfungen, nur neue Fundstelle).
- SW-Cache kk-v124.

## Runde 28a/28b – Rechtsregelwerk und Dienstleister-Register

- **28a** `rechtsregeln.js` ist das zentrale Regelwerk.
  - Es enthält 16 gesetzliche Werte, die die App nutzt (Basiszins,
    Verzugszinsen, Verzugspauschale, PV 0 %, § 13b, § 19, E-Rechnung, GWG,
    Sammelposten, Aufbewahrung 8/6 Jahre, Verpflegung, § 35a,
    Bauabzugsteuer, Dienstwagen E-Auto).
  - Zu jedem Wert stehen Quelle, Gültigkeit, Prüfdatum und das Modul, das
    ihn nutzt.
  - Die Werte kommen aus den Fachmodulen, es gibt keine zweite Kopie. Ein Test
    prüft, dass Regelwerk und Module übereinstimmen.
  - Neue Seite „Rechtsstand“, verlinkt von der GoBD-Seite. Sie zeigt fällige
    Prüfungen; aktuell ist der **Basiszinssatz** fällig, weil die Tabelle mit
    01.07.2025 endet.
- **28b** `dienstleister.js` ist das Register der externen Dienste.
  - Erfasst sind Firebase, Cloudflare, Anthropic, Stripe, Push, Lexware,
    Gmail, OpenStreetMap und Links, jeweils mit Zweck, Daten, Bedingung,
    Rolle und Region.
  - Neue Seite „Dienstleister und Auftragsverarbeitung“ (unter Datenschutz):
    AV-Verträge mit Datum festhalten, offene werden angezeigt.
  - Doku dazu: `CRAFTURIO-DRITTANBIETER.md`.
- Tests:
  - `rechtsregeln.test.mjs` (4) und `dienstleister.test.mjs` (4);
  - E2E `e2e-runde28` (11 Prüfungen).
- SW-Cache kk-v123.

## Runde 27b – Betriebsexport und -wiederherstellung

- **Verschlüsselte Sicherung**:
  - „Alle Daten exportieren“ fragt jetzt nach einem Passwort (mindestens 10
    Zeichen, zweimal eingeben).
  - Verfahren: AES-256-GCM, Schlüssel per PBKDF2-SHA-256 mit 310 000 Runden,
    eigenes Salz und eigener IV je Sicherung (`sicherung-krypto.js`).
  - Das Passwort wird nirgends gespeichert. Eine veränderte Datei oder ein
    falsches Passwort wird abgewiesen.
  - Ohne Verschlüsselung speichern bleibt möglich, im bisherigen Format.
- **Einzelne Einträge wiederherstellen**:
  - „Daten aus Sicherung übernehmen“ erkennt verschlüsselte Dateien und
    fragt nach dem Passwort.
  - Danach lässt sich alles übernehmen oder eine Auswahl einzelner Einträge
    (mit Suche; Firmendaten nur auf Wunsch).
  - Nicht gewählte Einträge bleiben unverändert. Festgeschriebene Rechnungen
    werden wie bisher nicht überschrieben.
- **Datenexport für die Betriebsprüfung** (GoBD-Seite):
  - ZIP für einen Zeitraum mit `index.xml` nach dem GDPdU-Beschreibungsstandard.
  - Tabellen: Rechnungsausgang, Positionen, Eingang, Kasse, Belegjournal und
    Festschreibung, dazu eine LIESMICH-Datei (`betriebspruefung.js`).
  - Der Hinweis „Keine Steuerberatung“ steht dabei.
- Tests:
  - `sicherung.test.mjs` (5) und `betriebspruefung.test.mjs` (5);
  - E2E: verschlüsselt exportieren, falsches Passwort, einen Kunden einzeln
    wiederherstellen, ZIP für die Betriebsprüfung mit wohlgeformter index.xml.
- SW-Cache kk-v122.

## Runde 27a – Tägliche Sicherung (vorbereitet, Aktivierung extern)

- Der Worker exportiert jetzt täglich statt wöchentlich
  (`BACKUP_INTERVALL = "taeglich"`). Der Schalter `BACKUP_EXPORT_AKTIV` bleibt
  **aus**.
- Fehlerwarnung für den asynchronen Export bei Google:
  - Der Job speichert die Operation.
  - Der nächste Lauf fragt das Ergebnis ab (erfolgreich, fehlgeschlagen oder
    läuft).
  - Einen Fehlschlag meldet er als kritischen Fehler mit Aufgabe in der
    Verwaltung.
- Ablauf für einen Wiederherstellungstest in einem separaten Test-Projekt in
  `docs/backup-restore.md`.
- Tests `test_jarvis_backup.mjs` B6–B10 (10/10).
- **Blockiert (extern):**
  - GCS-Bucket anlegen;
  - IAM-Rolle `roles/datastore.importExportAdmin` vergeben;
  - Schalter einschalten;
  - ersten Wiederherstellungstest durchführen.
  Dafür braucht es Zugang zur Google-Cloud-Konsole.

## Runde 26d – E-Rechnung validieren

- Neuer CI-Ablauf „E-Rechnung validieren (KoSIT)“
  (`.github/workflows/erechnung-validierung.yml`):
  - Er lädt den offiziellen KoSIT-Validator und die aktuelle
    XRechnung-Konfiguration aus deren GitHub-Releases.
  - `scripts/erechnung-beispiele.mjs` erzeugt 11 Beispielrechnungen aus dem
    echten App-Code, jede als XRechnung (UBL) und als ZUGFeRD-Daten (CII):
    19 %, 7 %, Kleinunternehmer, § 13b, Photovoltaik 0 %, Rabatt und
    Nachlass, Skonto, Storno, Leitweg-ID, Abschlag, Schlussrechnung.
  - Der Lauf bricht ab, sobald eine Datei abgelehnt wird. Die Berichte
    bleiben 30 Tage als Artefakt.
  - Er läuft bei jeder Änderung an `erechnung.js`, `logik.js` und den
    Skripten.
- Erster Lauf (Validator 1.6.3, Konfiguration XRechnung 3.0.2 vom
  02.09.2026): **22 von 22 Dateien angenommen, 0 abgelehnt.** Ein Hinweis
  (keine Ablehnung): Die Abschlagsrechnung hat kein Leistungsdatum
  (BR-DE-TMP-32).
- App: neuer Button „E-Rechnung prüfen (Prüfbericht)“ im Beleg. Er prüft eine
  Teilmenge der Regeln (Pflichtangaben, Rechenregeln BR-CO-10/13/14/15/16,
  Steuerkategorien, IBAN, Skonto-Format) direkt im Gerät. Hinweis in der
  App: „Keine offizielle Validierung – die Rechnung gilt dadurch nicht als
  gültig.“
- Tests: `erechnung-pruefen.test.mjs` (alle Beispiele ohne Befund,
  manipulierte Summen, Steuer und IBAN werden erkannt). SW-Cache kk-v120.

## Runde 26c – Geldrundung prüfen

- Neue Testdatei `geldrundung.test.mjs` (11 Tests, mehrere tausend
  reproduzierbare Zufallsfälle, alles in Cent geprüft):
  - `rundeCent`: kaufmännisch, symmetrisch für negative Beträge, keine −0.
  - Summen mit Rabatt und Nachlass: Brutto = Netto + Steuer; die Steuer
    kommt aus der Nettosumme, nicht je Position.
  - Storno ergibt exakt die Gegenbeträge.
  - Abschläge + Schlussrechnung ergeben zusammen genau den Gesamtbetrag.
  - Skonto: Abzug + Zahlbetrag = Basis.
  - Teilzahlungen: Summe aller Zahlungen = offener Betrag, kein Cent-Rest.
- Behoben: Eine Schlussrechnung, die die Abschläge schon ganz decken
  (Rest 0 €), stand weiter in den offenen Posten und damit im Mahnlauf.
- Bekannter Grenzfall, jetzt getestet und dokumentiert: Die Steuer jedes
  Abschlags wird einzeln gerundet. Decken Abschläge 100 % des Nettos, kann
  die Schlussrechnung deshalb −0,01 € ausweisen (bereits gestellte
  Abschläge bleiben unverändert). Sie steht nicht in den offenen Posten.

## Runde 26b – Belegjournal

- Neues Belegjournal `bergerKi/{betrieb}/journal/{id}` (Modul `journal.js`).
  Es hält jedes Ereignis an einem Beleg fest, mit Serverzeit und Konto:
  - Angebote und alle Rechnungsbelege: erstellt, vom Kunden angenommen,
    versendet, Teilzahlung gebucht, als bezahlt gebucht, gemahnt, an die
    Buchhaltung (Lexware) übergeben.
  - Eingangsrechnungen: erfasst, bezahlt, gelöscht.
- Die Ereignisse leitet die Speicherschicht beim Speichern aus dem Vorher-
  und Nachher-Stand ab. Keine Stelle der App muss daran denken. In
  Transaktionen (Rechnung erstellen, Storno, Vertragsabrechnung) steht der
  Eintrag in derselben Transaktion.
- Datenbankregeln: Einträge nur anlegen, mit eigenem Konto und Serverzeit,
  nur bekannte Ereignisse, keine Zusatzfelder; nie ändern. Löschen darf ein
  Admin erst nach Ablauf der Aufbewahrungsfrist (11 Jahre).
- Keine Kundendaten im Journal: keine Namen aus Unterschriften, keine
  E-Mail-Adressen (das Journal ist nicht löschbar).
- Neue Seite „Belegjournal“ (über die GoBD-Seite): Suche, Filter nach
  Ereignis, CSV-Export (`Belegjournal_…csv`, zählt als Export von
  Rechnungsdaten und braucht das Recht dazu).
- Die JSON-Sicherung enthält jetzt auch Festschreibung und Belegjournal
  (nur zum Mitnehmen; beim Einspielen werden sie nicht übernommen).
- Tests: R122, R123, 7 kk-Regeltests, `journal.test.mjs` (10), Browser-Test
  Runde 26b; SW-Cache kk-v119.

## Runde 26a – Rechnungen festschreiben

- Neues Festschreibungs-Journal `bergerKi/{betrieb}/festschreibung/{nummer}`
  (Modul `festschreibung.js`):
  - Jeder Rechnungsbeleg bekommt beim Erstellen einen Eintrag, in derselben
    Transaktion wie die Nummer. Das gilt für Rechnung, Schluss-, Abschlags-,
    Sammel- und Stornorechnung sowie Gutschrift.
  - Inhalt: Kernfelder als kanonisches JSON, SHA-256-Prüfsumme, Konto,
    Serverzeit.
- Die Datenbankregeln erlauben im Journal nur das Anlegen, kein Ändern und
  kein Löschen, auch nicht für Admins. Für Projekte gilt:
  - Eine neue Rechnungsnummer braucht ihren Journal-Eintrag zu genau diesem
    Projekt.
  - Gesperrt sind Nummer, Datum, Leistungszeitraum, Positionen, Steuersatz,
    Steuerart, Kleinunternehmer-Kennzeichen, Abschläge und Betreff.
  - Zahlung, Versand und Mahnung bleiben frei.
  - Ersetzen geht nur per Storno: Die alte Rechnung kommt unverändert ins
    Archiv, die Stornorechnung wird festgeschrieben.
  - Archiv, Abschläge und Gutschriften wachsen nur.
  - Projekte mit Rechnungsbelegen lassen sich nicht löschen.
- Neue Seite „Festschreibung prüfen“ (über die GoBD-Seite):
  - Abgleich jedes Belegs mit dem Journal, Abweichungen mit Feldnamen.
  - Ältere Belege lassen sich nachträglich festschreiben (Vermerk
    „nachgetragen“, der Beleg selbst bleibt unverändert).
- Behoben: „Projekt kopieren“ hat Rechnung, Abschläge und Archiv mitkopiert.
  Dadurch gab es doppelte Rechnungsnummern. Die Kopie ist jetzt ohne
  Rechnungsbelege.
- Import aus Fremdprogrammen, Datenübernahme und das Einspielen einer
  Sicherung laufen jetzt über Transaktionen. Übernommene Rechnungen landen
  so im Journal. Eine festgeschriebene Rechnung überschreibt die Sicherung
  nicht, das Projekt wird dann übersprungen und gemeldet.
- Die Verfahrensdokumentation (GoBD) beschreibt das Journal.
- „Mit KI ins Englische übersetzen“ einer Rechnung legt die englischen Texte
  jetzt neben die festgeschriebenen Positionen (`uebersetzungEn`). Das PDF
  liest sie von dort, ältere Rechnungen mit Übersetzung an der Position
  funktionieren weiter.
- Gleiche Regeln auch in `ki-kalkulator/firestore.rules` (`betriebe/{uid}`).

## Runde 25e – KI-Grenzen und Exportschutz

- KI-Server (Worker) prüft vor jedem KI-Aufruf:
  - Recht „KI-Funktionen“;
  - 2FA-Pflicht;
  - höchstens 60 KI-Anfragen je Konto und Stunde (`KI_ANFRAGEN_PRO_STUNDE`);
  - Token-Budget des Betriebs für den Monat.
- Verbrauch je Betrieb und Monat (auch je Funktion) aus den Antworten der
  KI. Neuer Endpunkt `GET /api/ki/stand`.
- Budget setzt ein Admin unter Sicherheit → „KI-Verbrauch und Budget“
  (Regel: nur Admins ändern `kiGrenze`). Eine Plattformgrenze ist möglich
  über `KI_TOKEN_GRENZE_BETRIEB`.
- Exportschutz: Dateien mit Massendaten nur mit Recht „Export“, jeder
  solche Export steht im Zugriffsprotokoll. Betroffen sind Kunden,
  Rechnungen, Kasse, Lohn, Jahresunterlagen und die Gesamtsicherung. Gilt
  für alle Seiten, weil es zentral beim Speichern greift.
- Sicherheitsseite im Demo-Modus zeigt jetzt auch die Karten
  „Automatisch abmelden“ und „KI-Verbrauch“.
- Tests:
  - `test_grenzen.mjs` (G1–G7);
  - B14 im Worker-Test;
  - R117 (Emulator);
  - `sitzung.test.mjs` (+2);
  - Browser-Test Runde 25 (+8 Prüfungen).

## Runde 25d – Zwei-Faktor-Pflicht, Sitzungen, automatische Abmeldung, Zugriffsprotokoll

- 2FA-Pflicht je Konto (`mfaPflicht`), serverseitig erzwungen: ohne
  Anmeldung über den zweiten Faktor keine Betriebsdaten, nur das eigene
  Konto. Setzen: Admin für andere Konten; das eigene Konto nur in einer
  Sitzung mit zweitem Faktor. In der App führt eine Hinweisseite zur
  Einrichtung.
- Automatische Abmeldung nach Inaktivität (Einstellung je Betrieb:
  15 Min. bis 8 Std.), über alle Tabs. Nicht übertragene Änderungen
  verschieben die Abmeldung, nichts geht verloren.
- Zugriffsprotokoll `bergerKi/{betrieb}/protokoll`. Erfasst werden:
  Anmeldung, Abmeldung, automatische Abmeldung, DATEV-Export,
  Jahresübergabe, geöffnete Personalakte, Rollen-/Rechte- und
  2FA-Änderungen.
- Das Protokoll ist nur anhängbar und trägt die Serverzeit. Lesen dürfen
  nur Admins, löschen frühestens nach 400 Tagen.
- Ansicht „Zugriffsprotokoll“ mit letzter Anmeldung je Gerät und Filter.
- Tests: R113–R116 (Emulator), `sitzung.test.mjs` (4), Browser-Test
  Runde 25 (19 Prüfungen, auch für 25c).

## Runde 25c – Rollen und Rechte

- 15 Rollenprofile über den drei Grundstufen, Rechte je Büro-Konto
  einstellbar (Benutzer & Rollen). Einladungen tragen Profil und Rechte.
- Personalakte serverseitig getrennt: `personal/{id}` nur mit Recht
  „Personalakte“. Diese Felder sind im Mitarbeiter-Dokument verboten.
  Altdaten zieht die App beim Öffnen durch ein berechtigtes Konto um.
- Menü und Seiten blenden sich nach Rechten aus. Ohne Recht erscheint
  „Keine Berechtigung“.
- Tests: R109–R112 (Emulator), `rollen.test.mjs` (5).

## Runde 25b – Dateiablage je Betrieb

- `storage.rules`: `bergerKi/b-…` nur für Konten dieses Betriebs,
  `bergerKi/gemeinsam` nie für Konten neuer Betriebe. Prüfung über den
  Custom Claim `betrieb`.
- Worker: Endpunkt `/api/konto/betrieb` setzt den Claim aus dem Konto.
  Push- und Zahlungsaufrufe nutzen den Bestand des Kontos statt immer
  `gemeinsam`.
- App: gleicht den Claim nach dem Login ab (nur Konten neuer Betriebe).
- Tests: S17, S18 (Storage-Emulator), M1–M6 (Worker). Storage-Test zählt
  jetzt alle 18 Fälle (die Ergebnis-Zeile stand vorher vor S12–S16).

## Runde 25a – Mandantentrennung serverseitig

- Firestore-Regeln: Jeder Zugriff auf Bestand, Konten, Einladungen, globale
  Einstellungen und öffentliche Links ist an den Betrieb des Kontos gebunden.
- App: Büro-Konten eines neuen Betriebs (`b-…`) arbeiten in dessen Bestand.
  Neue Links tragen `mandant`.
- Tests: R104–R108 (zwei synthetische Betriebe), R80 verschärft (Konten nur
  gefiltert auflisten).

## Arbeitsanleitungen je Gewerk

- 23 Vorlagen, Checkliste je Auftrag, Abhaken in der Mitarbeiter-App.
