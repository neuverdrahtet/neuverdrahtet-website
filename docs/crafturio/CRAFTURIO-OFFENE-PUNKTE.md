# Crafturio – Offene Punkte

| Nr. | Punkt | Grund | Status |
|---|---|---|---|
| 1 | Storage je Betrieb | Runde 25b | erledigt (Regeln + Claim); Recht des Dienstkontos für Auth-Konten: **extern prüfen** |
| 2 | Morgen-/Abendlauf für mehrere Betriebe | Runde 35 (Betriebsliste) | offen |
| 3 | Anlegen neuer Betriebe (Plattform) | Runde 35, braucht Admin-SDK | offen |
| 4 | Rechnungen serverseitig festschreiben | Runde 26a: Journal mit Prüfsumme, Sperre in den Regeln (R118–R121) | erledigt |
| 5 | Backup-Export einschalten | braucht GCS-Bucket und IAM im Google-Cloud-Projekt | **externe Prüfung / Freigabe** |
| 6 | KoSIT-Validator | braucht Validator-Download (Java) | offen |
| 7 | GoBD, Recht, Datenschutz | nur extern bestätigbar, keine Rechts- oder Steuerberatung | **externe Prüfung** |
| 8 | 10 Ausbaustufen Arbeitsanleitungen | zurückgestellt bis nach P0 | offen |
| 9 | Browser-E2E ins Repo und in CI | Runde 37: im Repo (`tests-e2e/`); CI-Job siehe #57 | erledigt (Repo) |
| 10 | Einkaufspreise serverseitig sperren | EK steht in Artikeln, Preisen, Bausteinen und Positionen (auch festgeschriebener Rechnungen); Trennung wäre ein Umbau der Kalkulation – bewertet in 25c, bewusst nicht umgesetzt, Sperre nur in der App | zurückgestellt |
| 11 | Export serverseitig sperren | Ein Server-Export schützt nichts, solange das Konto die Daten lesen darf; erst nach #10 sinnvoll. Exporte stehen im Zugriffsprotokoll | zurückgestellt |
| 12 | Abwesenheitsart „krank“ für alle Büro-Konten sichtbar | Krank-Zeiten in der Personalakte, im Mitarbeiter-Dokument neutral „Abwesend“; Krankmeldungen in eigener Sammlung (R126, `tests/krankgetrennt.test.mjs`). Rest: Tätigkeit „Krank“ in Zeiteinträgen (#62) | erledigt (Code), nicht deployt |

| 13 | Benutzer-Seite im Browser-Test | nur mit echten Konten erreichbar, nicht im Demo-Modus | offen |
| 14 | Auf allen Geräten abmelden (Tokens widerrufen) | braucht Firebase-Admin-Rechte für das Worker-Dienstkonto (wie Punkt Custom Claims) | offen, extern |
| 15 | 2FA-Pflicht auch für Dateien (Storage) | Storage-Regeln lesen kein Firestore; Lösung über Custom Claim `mfa` aus dem Worker | offen |
| 16 | Protokoll ist clientseitig geschrieben | Einträge sind unveränderlich, aber ein manipulierter Client kann Einträge weglassen; serverseitiges Protokoll braucht Worker/Cloud Functions | offen, bekannt |
| 17 | Automatische Abmeldung ist eine App-Funktion | Ein Firebase-Token bleibt bis zu 1 Std. gültig; serverseitig nicht erzwungen | bekannt |
| 18 | KI-Budget in Euro statt Tokens | Preise je Modell ändern sich; ohne gepflegte Preisliste wäre ein Euro-Betrag geraten. Budget daher in Tokens | bekannt |
| 19 | Rate-Limit je IP für Seiten ohne Login (Kundenseite, Anfrage, Zahlung) | Cloudflare-Rate-Limiter-Binding ist nur im Hauptworker (10/Min. für Upload/Siri); für die Berger-KI-Routen nicht eingerichtet | offen |
| 20 | Zähler-Dokumente aufräumen | `bergerKiIntern/kiRate-…` entsteht je Konto und Stunde; braucht eine TTL-Regel in der Firestore-Konsole oder einen Aufräumlauf | offen, extern |
| 21 | Inhalt älterer Abschläge und Gutschriften serverseitig | Die Regeln prüfen nur das jeweils neu angehängte Element und die Länge der Listen. Änderungen an früheren Einträgen zeigt die Prüfansicht als Abweichung, verhindert sie aber nicht (Regeln kennen keine Schleifen) | bekannt |
| 22 | Neues Projekt mit Archiv oder Abschlägen (Sicherung, Übernahme) | Beim Anlegen prüft die Regel nur `rechnung`. Die App legt die Einträge für alle Belege an, die Regel erzwingt das aber nicht | bekannt |
| 23 | Journal im Export und in der Sicherung | Seit 26b stehen Festschreibung und Belegjournal in der JSON-Sicherung, das Belegjournal zusätzlich als CSV. Seit 27b gibt es auf der GoBD-Seite einen Datenexport für die Betriebsprüfung (index.xml nach GDPdU plus CSV). Er ist nicht mit Prüfsoftware gegengeprüft | weitgehend erledigt (27b) |
| 24 | Bestehende Rechnungen im Live-Bestand | Sie haben noch keinen Journal-Eintrag. Ihre Kernfelder sind trotzdem schon gesperrt. Festschreiben unter GoBD → „Festschreibung prüfen“ → „nachträglich festschreiben“, einmal durch das Büro | offen, Bedienung |
| 25 | Belegjournal vor Runde 26b | Ereignisse vor dem Livegang von 26b sind nicht im Journal; nachtragen lässt sich nichts Verlässliches | bekannt |
| 26 | Belegjournal außerhalb einer Transaktion | Beim normalen Speichern eines Projekts entsteht der Eintrag direkt nach dem Speichern. Fällt die Verbindung genau dazwischen aus, fehlt er. Rechnung erstellen, Storno und Vertragsabrechnung laufen in einer Transaktion | bekannt |
| 27 | PDF/A-3b der ZUGFeRD-Datei | Die XML-Daten sind mit KoSIT validiert, die PDF/A-3b-Hülle nicht (veraPDF ist nicht eingebunden) | offen |
| 28 | Leistungsdatum der Abschlagsrechnung | KoSIT-Hinweis BR-DE-TMP-32 (Warnung, keine Ablehnung): Die Abschlagsrechnung hat keinen Leistungszeitraum. Bei Anzahlungen ist die Leistung meist noch nicht erbracht | bekannt |
| 29 | Tägliche Sicherung einschalten | Bucket eingetragen (`neuverdrahtet-verwaltung.firebasestorage.app`, Ordner `firestore-backups/`). IAM-Rolle laut Inhaber gesetzt, `BACKUP_EXPORT_AKTIV = "true"`. Offen: ersten Lauf (05:00 UTC, `jarvisJobs/firestore-backup-<datum>`) und Wiederherstellungstest prüfen, erster Wiederherstellungstest (Ablauf in `docs/backup-restore.md`) | **blockiert: Google-Cloud-Zugang** |
| 30 | Passwort der Betriebssicherung | Geht das Passwort verloren, ist die verschlüsselte Sicherung nicht lesbar – so gewollt. Die App weist beim Export darauf hin | bekannt |
| 31 | Betriebsprüfungs-Export gegenprüfen | Einmal mit IDEA oder durch das Steuerbüro einlesen lassen | offen |
| 32 | AV-Verträge des Betreibers | Für Firebase, Cloudflare und Anthropic ist im Repo nicht belegt, ob AV-Verträge bzw. DPA angenommen sind. In der App unter Datenschutz → Dienstleister festhalten | offen, Betreiber |
| 33 | Basiszinssatz ab 2026 | Die feste Tabelle endet mit 01.07.2025. Der Rechtsstand meldet ihn als fällig. Aktuelle Werte der Bundesbank in den Einstellungen nachtragen oder in `forderung.js` ergänzen (nicht aus dem Gedächtnis eingetragen) | offen |
| 34 | Prüfgeräte-Exporte mit Originaldateien testen | Je eine echte CSV-Exportdatei aus der Software der eingesetzten Prüfgeräte (z. B. Metrel, Gossen Metrawatt, Fluke, Benning) einlesen und die Spaltenerkennung bestätigen oder ergänzen. Keine Herstellerdatei im Repo | offen |
| 35 | Normbezeichnungen gegenprüfen | Bezeichnungen in der App: DIN VDE 0100-600 (Erstprüfung), DIN VDE 0105-100 (Wiederholungsprüfung Anlagen), DIN EN 50699 / VDE 0702 (Wiederholungsprüfung Geräte), DIN EN 50678 / VDE 0701 (nach Instandsetzung). Gegen die aktuell gültigen Ausgaben durch eine Elektrofachkraft prüfen lassen | offen |
| 36 | Prüfung elektrischer Anlagen: Messwertimport | Der CSV-Import gilt für ortsveränderliche Geräte. Für Anlagenprotokolle (Stromkreise) gibt es noch keinen Import | offen |
| 37 | Worker-Deploy für /api/auftrag | Partnerimport aus Screenshot/PDF und „Text mit KI auslesen“ brauchen den neuen Endpunkt im Cloudflare-Worker (berger-ki/worker.js, prompts.js). Ohne Deploy funktionieren Text- und CSV-Import ohne KI. **Deployt** mit dem Merge von PR #415 (Workflow „Deploy neuverdrahtet-ki-angebote“ erfolgreich, berger-ki ist Teil dieses Workers); im Live-Betrieb nicht geprüft | erledigt (Deploy) |
| 38 | Partner-Schnittstellen | Direkte Anbindung an Serviceplattformen/Hersteller erst, wenn eine dokumentierte und vertraglich zulässige Schnittstelle vorliegt | offen |
| 39 | Anlagenakte erweitern | Fehlercodes, Ersatzteile, Betriebsstunden, erforderliche Qualifikationen als eigene Felder je Anlage (bisher im Freitext bzw. am Auftrag) | offen |
| 40 | Excel (.xlsx) direkt | Partnerimport liest CSV; .xlsx bitte als CSV speichern | offen |
| 41 | Weitere KI-Funktionen (Runde 32) | KI-Posteingang, KI-Chefbericht, KI-Aufgaben, KI-Tourenplanung, KI-Folgeaufträge als eigene KI-Abläufe: erst nach Abnahme der Prüfliste und mit Protokoll/Freigabe wie in Runde 32 | offen |
| 42 | Deploy Regeln + Worker (Runde 32) | `kiprotokoll`-Regeln und Sicherheitshinweis im Worker. **Deployt** mit dem Merge von PR #415 (Workflows „Deploy Firebase Security Rules“ und „Deploy neuverdrahtet-ki-angebote“ erfolgreich) | erledigt (Deploy) |
| 43 | Historische Preise | Herkunft „vergleichbarer Auftrag“ wird erkannt (Feld `ausAuftrag`), aber noch nicht automatisch vorgeschlagen | offen |
| 44 | Cockpit: Kosten aus Buchhaltung | Fix-/Personalkosten stammen aus den in der App erfassten Belegen; ein DATEV-/Lexware-Import der Buchhaltung würde das Ergebnis vervollständigen | offen |
| 45 | Simulator: Annahmen | Anwesenheit 83 % der bezahlten Stunden ist eine Faustregel; besser aus Stundensatz-Rechner übernehmen | offen |
| 46 | Beweissicherung Fotos | SHA-256 der Originaldatei beim Hochladen speichern (heute nur Name/Liste im Export); Originale liegen im Storage | offen |
| 47 | Kündigungsakte: Anwalts-Freigabe | Texte zu § 648/§ 648a BGB und § 8 VOB/B sollten von einem Fachanwalt gegengelesen werden | offen |
| 48 | Beistellung in Bestellvorschlägen | erledigt: Bestellvorschlag aus der Materialliste lässt Beistellungen aus, Materialliste kennzeichnet sie | erledigt |
| 49 | Plattform: echte Abrechnung | Stripe-Abos/Rechnungsversand bewusst nicht aktiviert – braucht gesonderte Freigabe, Preise, AGB, Widerrufsbelehrung | offen (gesperrt) |
| 50 | Plattform: Löschung ausführen | Freigegebene Löschung wird vermerkt; das serverseitige Löschen aller Daten (Firestore + Storage) eines Betriebs fehlt noch (Cloud Function/Worker mit Admin-Rechten) | offen |
| 51 | Plattform: Nutzung zählen | Benutzer/KI-Aufrufe/Speicher je Betrieb werden noch nicht automatisch in `nutzung` geschrieben (Worker kennt KI-Zählung je Konto) | offen |
| 52 | Plattform: Fehler & Status automatisch | Fehlermeldungen der App und Systemstatus werden noch nicht automatisch gesammelt; heute von Hand | offen |
| 53 | Plattform-Admin einrichten | Regeln sind mit PR #415 deployt. Offen: Eintrag `plattformAdmins/<uid>` von Hand in der Firebase-Konsole anlegen (kann bewusst nur dort gesetzt werden) | offen (manuell) |
| 54 | Weitere Zerlegung app.js | 31 Seiten mit geteiltem Zustand und der Projekt-/Kundenkern bleiben in app.js; Zustand in eigenes Modul verlagern | offen |
| 55 | Barrierefreiheit | Systematische Prüfung (axe) und Korrekturen noch nicht erfolgt | offen |
| 56 | Firestore-Lesekosten | Seitenwechsel lesen seit dem Live-Zwischenspeicher nicht mehr neu; der erste Aufruf lädt Listen weiter vollständig; Abfragen mit where/limit und Pagination für große Bestände | offen |
| 57 | Browser-Tests in der CI | `tests-e2e/` läuft lokal (`npm run test:e2e`, ca. 30–40 Min.); ein CI-Job fehlt noch. Tests sind zeitabhängig und sollten allein laufen | offen |
| 58 | Parallele Rechnungsnummern auf der Website | Wiederholung bei Konflikten ist in beiden App-Kopien aktiv (`wiederholen.js`); der Emulator-Test dazu steht bisher nur im kk-Repo (`tests-regeln`), nicht in `firestore-tests/` der Website | offen |
| 59 | Offline-Synchronisation gegen echtes Firestore | Zeiterfassung ohne Netz ist in der Demo getestet; das Nachsenden nach Netzrückkehr gegen echtes Firestore nur per Unit-Test der Warteschlange | offen |
| 60 | Partnerauftrag per KI | Erkennungsqualität mit echten Screenshots/PDFs der Auftraggeber prüfen (Worker-Test nutzt simulierte KI) | offen (fachlich) |
| 61 | Service Worker nur unter https | Die App meldet den Service Worker nur unter https an (richtig für den Betrieb); der Offline-Test meldet ihn auf 127.0.0.1 selbst an | bekannt |
| 62 | Tätigkeit „Krank“ in Zeiteinträgen | Zeiteinträge (Sammlung zeiten) liest jedes Büro-Konto; die Tätigkeit „Krank“ verrät den Grund. Trennung bräuchte eigene Zeiten-Dokumente | offen |
| 63 | Krank-Trennung gegen echtes Firestore | Regeln im Emulator geprüft (R126), Speicherlogik per Unit-Test; ein Lauf der App gegen echtes Firestore mit zwei Konten (mit/ohne Personalakte) steht aus | offen (manuell) |
