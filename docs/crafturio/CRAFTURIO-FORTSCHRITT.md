# Crafturio – Arbeitsstand (zum Wiedereinstieg)

Diese Datei hält fest, wo die Arbeit steht. Nach einer Unterbrechung hier
weiterlesen.

## Repos und Zweige

- Generische App: `neuverdrahtet/ki-kalkulator` (`app/`, `tests/`)
- Website mit eingebetteter App, Regeln und Workern: `neuverdrahtet/neuverdrahtet-website` (`berger-ki/`)
- Arbeitszweig in beiden Repos: `claude/gracious-clarke-626y7k`
- Abgleich von `ki-kalkulator/app` nach `berger-ki/`: alle Dateien außer
  `index.html` und `js/config.js`.

## Prüfbefehle

| Was | Wo | Befehl |
|---|---|---|
| Unit-Tests App | ki-kalkulator | `npm test` |
| Unit-Tests Website und Worker | Website | `npm run test:unit` |
| Firestore-Regeln | Website | `npm run test:rules` (Emulator, Java vorhanden) |
| Storage-Regeln | Website | `npm run test:storage-rules` |
| Firestore-Regeln kk (`betriebe/`) | ki-kalkulator | `npm run test:regeln`; Firebase CLI fehlt dort, daher Regeldatei und Test in einen Ordner unter der Website kopieren und mit deren `node_modules/.bin/firebase emulators:exec` starten |
| Browser-Tests | ki-kalkulator | `npm run test:e2e` (alle, ca. 30–40 Min., allein laufen lassen) oder `bash tests-e2e/laufen.sh <datei>` |
| Lasttest | ki-kalkulator | `npm run test:last` |
| Start-Messung | ki-kalkulator | `npm run test:perf` (Server auf 127.0.0.1:8813) |

## Stand

| Schritt | Status | Notiz |
|---|---|---|
| Bestandsaufnahme | erledigt | `CRAFTURIO-AUDIT.md` |
| Roadmap | erledigt | `CRAFTURIO-ROADMAP.md` |
| 25a Mandantentrennung serverseitig | erledigt, Emulator-Tests grün | `CRAFTURIO-SICHERHEIT.md`, R104–R108 |
| 25b Storage je Betrieb | erledigt, Emulator- und Worker-Tests grün | S17/S18, M1–M6 |
| 25c Rollen und Rechte | erledigt (Personalakte und Krank-Zeiten/Krankmeldungen serverseitig, übrige Rechte in der App; EK und Export bewertet, zurückgestellt) | R109–R112, R126, `tests/krankgetrennt.test.mjs`, `CRAFTURIO-ROLLEN.md` |
| 25d 2FA-Pflicht, Sitzungen, Abmeldung, Zugriffsprotokoll | erledigt (2FA-Pflicht und Protokoll serverseitig, Abmeldung in der App) | R113–R116, Browser-Test Runde 25 |
| 25e Rate-Limits, KI-Kostenlimits, Exportschutz | erledigt (KI-Grenzen im Worker, Budget-Regel serverseitig; Exportschutz in der App) | G1–G7, B14, R117, Browser-Test Runde 25 |
| 26a Rechnungen serverseitig festschreiben | erledigt (Journal mit Prüfsumme, Sperre in den Datenbankregeln, Prüfansicht) | R118–R121, 14 kk-Regeltests, `festschreibung.test.mjs`, Browser-Test Runde 26 |
| 26b Belegjournal | erledigt (alle Belegereignisse, nur anlegen, Ansicht und CSV) | R122–R123, 7 kk-Regeltests, `journal.test.mjs`, Browser-Test Runde 26b |
| 26c Geldrundung prüfen | erledigt (Grenzfall- und Eigenschaftstests, ein Fehler in den offenen Posten behoben) | `geldrundung.test.mjs` |
| 26d E-Rechnung validieren | erledigt (KoSIT in CI: 22/22 angenommen; Prüfbericht in der App) | Workflow „E-Rechnung validieren (KoSIT)“, `erechnung-pruefen.test.mjs` |
| 27a Tägliche Sicherung | vorbereitet (täglich, Nachprüfung, Testablauf); Aktivierung **blockiert**: Google-Cloud-Zugang | `test_jarvis_backup.mjs` 10/10 |
| 27b Betriebsexport/-wiederherstellung | erledigt (verschlüsselt, Einzelwiederherstellung, Betriebsprüfungs-Export) | `sicherung.test.mjs`, `betriebspruefung.test.mjs`, E2E |
| 28a Rechtsregelwerk | erledigt (16 Regeln, Abgleich mit Modulen per Test, Seite Rechtsstand) | `rechtsregeln.test.mjs`, E2E |
| 28b DSGVO Drittanbieter/AV | erledigt (Register, AV-Stand je Dienst); Verträge selbst: Betreiber | `dienstleister.test.mjs`, E2E |
| 29a Onboarding mit Modulauswahl | erledigt (Unternehmensform, Mitarbeiterzahl, Einsatzgebiet, Module mit Vorschlag; Einstellungen › Module) | `navigation.test.mjs`, E2E `e2e-runde29` |
| 29b Navigation in 11 Bereichen | erledigt (alle 148 Einträge zugeordnet, keiner entfernt, alte Links umgeleitet) | `navigation.test.mjs`, E2E |
| 29c Mitarbeiter-App mit 5 Bereichen | erledigt (Heute, Zeit, Auftrag, Dokumentation, Mein Bereich; 8 Sprachen) | `sprache.test.mjs`, E2E |
| 30 Prüftechnik | erledigt für ortsveränderliche Geräte (CSV-Import Geräteliste/Messwerte, Etiketten mit QR, Kalibrierwarnung, Mängel → Reparaturangebot, Prüfkosten); herstellerspezifische Formate nicht verifiziert | `geraeteimport.test.mjs`, E2E `e2e-runde30` |
| 31 Wartung, Partnerimport, Vertragsabrechnung | erledigt: Vertragsregeln je Auftraggeber mit Abweichungsprüfung vor der Rechnung, Partnerimport aus E-Mail-Text/CSV (ohne KI) und Screenshot/PDF (KI, neuer Worker-Endpunkt /api/auftrag, Deploy nötig), Dublettenprüfung, Tourenvorschlag, Tagesgrenzen der Tourenplanung. Anlagenakte bestand schon (Runde 14/19), Fehlercodes/Ersatzteile/Betriebsstunden dort noch nicht als eigene Felder | `vertragsregeln.test.mjs`, `partnerimport.test.mjs`, `worker.test.mjs`, Website `test_berger_ki` B12c, E2E `e2e-runde31` |
| 32 Crafturio AI | teilweise: Preisherkunft je Position (6 Stufen, Schätzungen gekennzeichnet und bestätigbar), Angebots-Check-Warnung, Freigabepflicht-Liste (10 Aktionen), KI-Protokoll nur mit Metadaten (Regeln: nur anlegen), Schutz vor eingeschleusten Anweisungen in jedem Worker-Aufruf, Büro-Prüfliste ohne KI (12 Erkennungen). Nicht neu gebaut: KI-Posteingang, KI-Chefbericht, KI-Aufgabenverwaltung und KI-Tourenplanung als eigene KI-Funktionen – vorhandene Bausteine (Eingangsbelege, Wochenbericht, Aufgaben, Tourenplanung) bleiben ohne zusätzliche KI | `kiassistent.test.mjs`, `worker.test.mjs`, Website `test_berger_ki` B15, Regeltests R124 bzw. kk „KI-Protokoll“, E2E `e2e-runde32` |
| 33 Chef-Cockpit | teilweise: 26 Kennzahlen mit Rechenweg und Quelle, getrennt nach Umsatz/Zahlung/DB/Ergebnis/Liquidität/Auftragswert; Simulator mit 8 Fragen; 7 Verlustwarnungen je Auftrag; Fertigstellungsprognose. Kosten/Ergebnis nur aus dem, was in der App erfasst ist (keine Buchhaltung) | `chefcockpit.test.mjs` (5), E2E `e2e-runde33` (21) |
| 34 Kündigung & Beweissicherung | teilweise: Kündigungsakte (alle 26 Erfassungspunkte; Leistungen, Stunden, Nachträge, Abschläge, Fotos, Schriftverkehr aus dem Auftrag), Änderungshistorie (nie gekürzt, Sperre nach Abschluss), Chronologie, Leistungsstands-/Material-/Kostenübersicht, Übergabeprotokoll, Abrechnungsvorschlag in 3 Blöcken ohne rechtliche Einstufung, PDF und JSON-Export mit SHA-256; Behinderungstagebuch; Kundenbeistellung je Position. Vorhanden und nur verknüpft: digitale Auftragsbestätigung, Nachtragsfreigabe online, Teilabnahme (Abnahmeprotokoll), Subunternehmer. Nicht gebaut: Hash der Originalfotos beim Hochladen | `kuendigung.test.mjs` (6), E2E `e2e-runde34` (21) |
| 35 Plattformverwaltung | teilweise: Tarife zentral (Preise offen), Betriebs-Lebenszyklus, Kontingente, Tarifwechsel, Kostenkontrolle, Rechnungsentwürfe, Kündigung, kontrollierte Löschung (Frist + zweite Person), Tickets, dokumentierte Supportzugriffe, Systemstatus, Wartung, Versionen, Fehler, Wiederherstellungsplan; Regeln + Tests. Offen: echte Abrechnung (bewusst gesperrt), serverseitige Löschausführung, automatische Nutzungszählung, automatisches Fehler-Sammeln |
| 36 Codequalität & Performance | teilweise: 149 Seiten in 10 nachladbare Bereichsmodule, app.js −34 % Zeilen, Lazy Loading, Leerlauf-Vorladen, Router-Schutz gegen veraltete Seiten, Messwerte vorher/nachher. Offen: Seiten mit geteiltem Zustand, Projekt-/Kundenseiten, Pagination, Barrierefreiheits-Prüfung, Firestore-Abfragen mit limit |
| 37 Qualitätssicherung | erledigt soweit prüfbar: Testbestand verifiziert, 6 rote Browser-Tests behoben, Browser-Tests ins Repo, Kalender-Kantentests, Abläufe 1/3/6/20/21/25 neu, gleichzeitige Rechnungsnummern (Emulator, Fix mit Wiederholung), Lasttest bis 100 Mitarbeiter/10.000 Kunden/50.000 Rechnungen/100.000 Betriebsmittel, TESTBERICHT. Offen/GRAU: echte KI, Stripe, Lexware, Cloud-Backup, Herstellerexporte |
| alle weiteren | Runden 25–37 bearbeitet; Rest siehe OFFENE-PUNKTE | – |
