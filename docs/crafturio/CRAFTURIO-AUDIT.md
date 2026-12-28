# Crafturio – Bestandsaufnahme (Audit)

Stand: 28.12.2026, Ausgangslage Runde 24 plus Arbeitsanleitungen.
Grundlage: Quelltext in diesem Repo (`berger-ki/`, `firestore.rules`,
`storage.rules`, `cloudflare-worker/`, `firestore-tests/`,
`.github/workflows/`) und im Repo `ki-kalkulator` (`app/`, `tests/`). Die
Angaben stammen aus dem Code und aus tatsächlich ausgeführten Tests, nicht
aus früheren Zusammenfassungen.

Statuskennzeichnung:

| Status | Bedeutung |
|---|---|
| **GRÜN** | vollständig vorhanden und durch Tests abgedeckt |
| **GELB** | vorhanden, aber unvollständig – oder externe/fachliche Prüfung nötig |
| **ROT** | fehlerhaft, kritische Lücke oder noch nicht vorhanden |
| **GRAU** | hier nicht prüfbar (fehlender Zugang, Schnittstelle oder Testumgebung) |

---

## 1. Architektur im Ist-Zustand

| Baustein | Ist-Zustand | Fundstelle |
|---|---|---|
| Frontend | Vanilla-JS-PWA mit ES-Modulen, kein Build-Schritt. 272 Module, die Hauptdatei `app.js` hat 30 251 Zeilen. | `berger-ki/js/` (Kopie von `ki-kalkulator/app/js/`) |
| Zwei Code-Kopien | Die generische App liegt in `ki-kalkulator/app`. Die eingebettete Kopie liegt unter `berger-ki/` und wird per Abgleich übernommen. Nur `index.html` und `js/config.js` weichen ab. | – |
| Datenbank | Firebase Firestore im Projekt `neuverdrahtet-verwaltung`, **gemeinsam mit der zweiten Software Werkora** (`verwaltung/`) | `berger-ki/js/config.js` |
| Datenpfade | `bergerKi/{bestand}` (Firmendaten) mit 27 Unter-Sammlungen. Im Betrieb gilt `bestand = 'gemeinsam'`, die alten Bestände `bergerKi/{uid}` bleiben lesbar. | `store.js`, `firestore.rules` Z. 717 ff. |
| Konten | `bergerKiKonten/{uid}` mit `rolle` (admin, buero, mitarbeiter) und `betrieb`. Werkora-Rollen gelten zusätzlich, solange `werkoraLogin` an ist. | `firestore.rules` Z. 626 ff. |
| Öffentliche Links | `bergerKiLinks`, `bergerKiRechnungen`, `bergerKiPortale`, `bergerKiTermine`, `bergerKiUmfragen` mit nicht erratbarem Token (mind. 32 Zeichen) und Ablaufdatum | `links.js`, `firestore.rules` Z. 954 ff. |
| Dateien | Firebase Storage unter `bergerKi/{uid}/…` bzw. `bergerKi/gemeinsam/…` | `storage.rules` Z. 52 ff. |
| KI | Cloudflare Worker `neuverdrahtet-ki-angebote`, Pfad `/berger-ki`. Rollenprüfung über `bergerKiKonten`. Monatskontingent über KV `NUTZUNG`. | `cloudflare-worker/berger-ki/` |
| Push | Web-Push per VAPID im Worker, Service-Account für Firestore-REST | `cloudflare-worker/berger-ki/push.js` |
| Zahlung | Stripe Checkout im Worker. „Bezahlt“ setzt nur der Worker nach Prüfung bei Stripe. | `cloudflare-worker/berger-ki/zahlung.js` |
| Offline | Firestore-Offline-Cache (IndexedDB), Zähler für noch nicht übertragene Änderungen, Foto-Warteschlange | `offline.js` |
| Deployment | GitHub Pages (App) und GitHub Actions je Worker sowie für die Firestore-Regeln | `.github/workflows/` |

## 2. Tatsächlicher Teststand (heute ausgeführt)

| Suite | Ergebnis | Befehl |
|---|---|---|
| Unit-Tests `ki-kalkulator` | 787 bestanden, 0 fehlgeschlagen | `npm test` |
| Unit-Tests Website und Worker | 642 bestanden, 0 fehlgeschlagen, 1 Datei ohne auswertbares Ergebnis (`selfhost-server/tests/push.test.mjs`) | `npm run test:unit` |
| Firestore-Regeln (Emulator) | 103 bestanden, 0 fehlgeschlagen | `npm run test:rules` |
| Browser-Tests (Playwright gegen Demo-Server) | siehe `CRAFTURIO-TESTBERICHT.md` | Skripte im Arbeitsbereich, noch **nicht im Repo** → ROT |

Befund: Die Browser-Tests lagen bisher nur im temporären Arbeitsbereich der
Entwicklungssitzung und **nicht im Repository**. Sie sind damit weder
reproduzierbar noch in CI. → Aufgabe in Runde 37.

---

## 3. Bestandsaufnahme nach Bereichen

### 3.1 Sicherheit und Mandantenfähigkeit (Runde 25)

| Anforderung | Status | Befund |
|---|---|---|
| Getrennter Datenbestand je Betrieb | **ROT** | Alle Admin- und Büro-Konten im Firebase-Projekt arbeiten im **einen** Bestand `bergerKi/gemeinsam`. Die Regel `bergerKiZugriff()` erlaubt `uid == 'gemeinsam'` jedem Büro-Konto. Ein zweiter Betrieb im selben Projekt sähe alle Daten. Das Feld `betrieb` steht zwar in Konto und Einladung, wird aber nicht geprüft. Für Werkora gibt es den dokumentierten Weg „eigenes Firebase-Projekt je Firma“ (`docs/mehrere-unternehmen-einrichten.md`), für Crafturio nicht. |
| Konten nur im eigenen Betrieb lesbar | **ROT** | `bergerKiKonten`: `allow list: if bkBuero()` ohne Betriebsfilter. Die App filtert zwar per `where('betrieb')`, die Regel erzwingt es aber nicht. |
| Einladungen | **GELB** | Ablaufdatum (höchstens 31 Tage) und einmaliges Einlösen sind serverseitig erzwungen und getestet. Das Feld `betrieb` der Einladung ist frei wählbar und ungeprüft. |
| Öffentliche Links | **GELB** | Token mit mind. 32 Zeichen, Ablauf und eingeschränkte Antwortfelder sind serverseitig geprüft. Jedes Büro-Konto (betriebsübergreifend) darf aber jeden Link lesen und löschen. |
| Einstellungen `bergerKiEinstellungen/verbindungen` | **ROT** (bei mehreren Betrieben) | Ein einziges globales Dokument mit KI-URL und **Lexware-Secret**. Jeder Admin könnte es überschreiben. |
| Storage `bergerKi/gemeinsam/…` | **ROT** | `get, delete, create` für **jedes angemeldete Konto** (auch Kunde, Mitarbeiter, Werkora-Konten), sofern der Pfad bekannt ist. Schutz nur über nicht erratbare IDs. |
| Mitarbeiter sehen nur zugeteilte Baustellen ohne Preise | **GRÜN** | `baustellen`: `mitarbeiterIds`-Prüfung, Baustellenblatt ohne Preise. Meldungen nur mit festen Feldern. Getestet (Regeln, Unit, E2E). |
| Rollenmodell | **GELB** | Serverseitig gibt es 3 Rollen (admin, buero, mitarbeiter), dazu Werkora-Rollen. Die geforderten 15 Rollen mit konfigurierbaren Rechten fehlen. Vier-Augen-Freigabe (Runde 14) und Preisausblendung für Mitarbeiter sind vorhanden. |
| Zwei-Faktor-Anmeldung | **GELB** | TOTP über Firebase vorhanden (Task 24, `docs/mfa-setup.md`). Für privilegierte Konten **nicht erzwungen**. |
| Sitzungs- und Geräteübersicht, Sitzungsentzug | **ROT** | Nicht vorhanden |
| Automatische Abmeldung | **ROT** | Nicht vorhanden |
| Zugriffsprotokoll | **GELB** | `geaendertVon`/`geaendertAm` werden clientseitig gesetzt, für Crafturio-Sammlungen aber **nicht serverseitig erzwungen**. Werkora erzwingt es per Regel. |
| Rate-Limits | **GELB** | Der Worker hat `RATE_LIMITER` (10 Anfragen je 60 s). Öffentliche Link-Antworten sind nur über die Statuslogik begrenzt (einmal antworten). |
| KI-Kostenlimit | **GELB** | Monatskontingent (`KOSTENLOS_PRO_MONAT`) je Konto, kein Euro-Limit je Betrieb |
| Mitarbeiter ohne KI | **GRÜN** | Der Worker prüft die Rolle admin oder buero (`zugang.js`), die Mitarbeiter-App hat keine KI-Aufrufe. |

### 3.2 GoBD, Rechnungen, Buchhaltung (Runde 26)

| Anforderung | Status | Befund |
|---|---|---|
| Transaktionssichere Rechnungsnummern | **GRÜN** | `mitNummer()` vergibt Zähler und speichert das Projekt in **einer Firestore-Transaktion** (`app.js` ab Z. 3568). Werkora hat zusätzlich einen Emulator-Nebenläufigkeitstest. |
| Nummernkreis je Betrieb | **GELB** | Der Zähler liegt im Betriebsdokument und ist damit je Bestand getrennt. Das trägt aber nur, wenn die Mandantentrennung (3.1) umgesetzt ist. |
| Unveränderbarkeit festgeschriebener Rechnungen | **GRÜN** (seit 26a) | Früher: Sperre nur in der Oberfläche. Seit Runde 26a sperren die Datenbankregeln die Kernfelder der Rechnung im Projekt. Eine neue Rechnungsnummer braucht einen Eintrag im Festschreibungs-Journal, das sich nur anlegen lässt. Ersetzen geht nur per Storno. Grenzen: `CRAFTURIO-GOBD.md`. |
| Storno und Korrektur | **GELB** | Stornorechnungen und Gutschrift sind vorhanden (55 Stellen in `app.js`), Änderungsgrund und vollständige Historie fehlen. |
| Belegjournal | **GRÜN** (seit 26b) | Journal aller Rechnungsbelege mit SHA-256-Prüfsumme (26a) und Belegjournal aller Ereignisse an Angeboten, Rechnungen und Eingangsrechnungen (26b). Beides nur anlegen, serverseitig erzwungen (R118, R122). Kassenbuch: nur anlegen. |
| Geldbeträge | **GRÜN** (seit 26c, geprüft) | Gleitkommazahlen mit `rundeCent()` (kaufmännisch, Glättung vor dem Runden) an jeder Position und Summe. Seit 26c systematisch geprüft: Grenzfälle und Eigenschaften über tausende Fälle in Cent (`geldrundung.test.mjs`). Eine Umstellung auf Cent-Ganzzahlen ist nicht nötig, solange diese Tests grün sind. |
| Verfahrensdokumentation | **GELB** | Generator nach BMF-Schreiben vom 28.11.2019 (`gobd.js`). Betriebsangaben trägt der Betrieb ein. Keine Konformitätsbehauptung. |
| XRechnung 3.0 (UBL), ZUGFeRD/Factur-X, PDF/A-3b | **GRÜN** für XML (seit 26d), PDF/A-3b GELB | Die CI validiert 11 Beispielrechnungen aus dem App-Code mit dem offiziellen KoSIT-Validator, je als XRechnung (UBL) und als ZUGFeRD-XML (CII, EN 16931): 22/22 angenommen. Geprüft sind die Beispielfälle, nicht jede einzelne Rechnung im Betrieb. Die PDF/A-3b-Hülle der ZUGFeRD-Datei ist nicht mit veraPDF geprüft. |
| E-Rechnung empfangen | **GRÜN** | UBL, CII und ZUGFeRD lesen (`erechnung-lesen.js`), getestet |
| DATEV- und Lexware-Export | **GELB** | Vorhanden (`datev.js`, Lexware-Entwürfe). Realistische Testbuchungen für Storno, Skonto und Abschlag fehlen. Gegenprüfung in DATEV oder Lexware ist hier nicht möglich (GRAU). |

### 3.3 Datensicherung und Offline (Runde 27)

| Anforderung | Status | Befund |
|---|---|---|
| Automatische tägliche Sicherung | **GELB** | Seit 27a ist der verwaltete Firestore-Export täglich eingestellt und meldet auch Fehlschläge des asynchronen Exports. Er ist aber weiter **aus** (`BACKUP_EXPORT_AKTIV = "false"`, Bucket als Platzhalter), weil Bucket und IAM extern eingerichtet werden müssen. PITR ist laut Doku aktiv (7 Tage). Ein Wiederherstellungstest ist beschrieben, aber noch nicht durchgeführt. |
| Betriebssicherung je Betrieb | **GRÜN** (seit 27b) | Verschlüsselter Export (AES-256-GCM, PBKDF2) und Wiederherstellung einzelner Einträge in der App, mit Unit-Tests und E2E. Die Sicherung startet der Betrieb selbst; es gibt keinen Zeitplan. |
| Datenexport Betriebsprüfung | **GELB** (seit 27b) | Ein ZIP mit index.xml (GDPdU-Beschreibungsstandard) und 6 Tabellen ist vorhanden und getestet. Nicht mit Prüfsoftware (IDEA) gegengeprüft. Daten aus anderen Systemen (Buchhaltung, Lohn) sind nicht enthalten. |
| Betriebsbezogene Wiederherstellung | **ROT** | Nur manueller JSON-Export und -Import in der App (Einstellungen → „Alle Daten exportieren“) |
| Offline-Status, Anzahl offener Änderungen | **GRÜN** | `offline.js`, `syncStatus()`, getestet |
| Foto-Warteschlange offline | **GRÜN** | IndexedDB-Warteschlange, getestet |
| Konflikte und Doppelbuchungen | **GELB** | Meldungen tragen IDs und werden nur einmal übernommen (`meldungenAnwenden`). Eine allgemeine Konfliktbehandlung (letzter Schreiber gewinnt) fehlt. |

### 3.4 Recht, Datenschutz, Personal (Runde 28)

| Anforderung | Status | Befund |
|---|---|---|
| Rechtswerte (Mindestlohn, Pauschalen, Ausgleichsabgabe …) | **GELB** | Über viele Module verteilt als Konstanten im Code, **ohne zentrales, versioniertes Regelwerk** mit Quelle und Prüfdatum. Jede Regel braucht eine externe Prüfung. |
| DSGVO-Verzeichnis, Auskunft, Löschfristen | **GELB** | Vorhanden: Datenschutz-Anfragen (Runde 23), Löschfristen (Runde 18), `docs/dsgvo-verarbeitungsverzeichnis.md` (Werkora). Ein AV-/Drittanbieter-Register für Crafturio fehlt. |

### 3.5 Oberfläche (Runde 29) · Prüftechnik (30) · Wartung (31) · KI (32) · Cockpit (33) · Kündigung (34) · SaaS (35)

| Bereich | Status | Befund |
|---|---|---|
| Onboarding | **GELB** | Startseiten-Checkliste und Gewerkeauswahl vorhanden, kein geführter Assistent mit Modulauswahl |
| Navigation und Startseite | **GELB** | 8 Gruppen, anpassbar (Runde 24). Die geforderte 11er-Struktur ist noch nicht abgebildet. |
| Mitarbeiter-App mit 5 Bereichen | **GELB** | Mehrsprachig und offline-fähig, aber mehr als 5 Einstiege |
| Prüftechnik, Anlagen, DGUV V3 | **GELB** | Anlagen, Geräteprüfung, Messwerte und Prüfungen sind vorhanden. Herstellerimporte fehlen. Die Formate von Metrel, Gossen u. a. müssen geprüft werden (GRAU, keine Beispieldateien). |
| Wartung und Kundendienst | **GELB** | Wartungsverträge, automatische Einplanung, Kundendienst, Touren. KI-Partnerimport und Vertragsregeln je Auftraggeber fehlen. |
| KI-Freigabesystem | **GELB** | Die KI erstellt Entwürfe, Versand und Festschreiben macht der Mensch. Kein zentrales KI-Aktionsprotokoll für Crafturio. |
| Chef-Cockpit, Deckungsbeitrag | **GELB** | Deckungsbeitrag, BWA-light, Liquidität und Stundensatzrechner sind vorhanden. Kein Unternehmenssimulator. |
| Auftragskündigung | **ROT** | Kein eigener Prozess. VOB-Schreiben, Nachträge und Behinderung sind vorhanden. |
| Plattformverwaltung, Tarife | **ROT** | Nicht vorhanden. Es gibt das Kontingent im Worker und ein Stripe-Abo (inaktiv). |

### 3.6 Codequalität (Runde 36)

| Anforderung | Status | Befund |
|---|---|---|
| Modularisierung | **GELB** | 271 Fachmodule ohne DOM, getestet. Die Oberfläche steckt fast vollständig in `app.js` (30 251 Zeilen). |
| Doppelte Code-Kopien | **GELB** | Der Abgleich `ki-kalkulator` → `berger-ki/` läuft von Hand. Kein Prüfschritt in CI. |

---

## 4. Kritische Befunde (P0), nach Dringlichkeit

1. **Mandantentrennung fehlt serverseitig** (3.1): der feste Bestand `gemeinsam`, Konten- und Linklisten ohne Betriebsprüfung, das globale Verbindungsdokument. → Runde 25a
2. ~~**Rechnungen nicht serverseitig festgeschrieben** (3.2). → Runde 26a~~ erledigt in 26a
3. **Storage `bergerKi/gemeinsam` für alle angemeldeten Konten offen** (3.1). → Runde 25b
4. **Automatische Sicherung aus** (3.3). Benötigt einen GCS-Bucket und IAM-Rechte (externe Einrichtung). → Runde 27
5. ~~**Browser-Tests nicht im Repo** (2.). → Runde 37~~ erledigt in 37 (`tests-e2e/`)

Die priorisierte Gesamtliste steht in `CRAFTURIO-ROADMAP.md`, der Arbeitsstand in
`CRAFTURIO-FORTSCHRITT.md`.

## Nachtrag Runde 28 (28.12.2026)

| Bereich | Status | Begründung |
|---|---|---|
| Zentrales Rechtsregelwerk | **GRÜN** | `rechtsregeln.js` mit Quelle, Gültigkeit und Prüfdatum; ein Test stellt sicher, dass es mit den Modulen übereinstimmt. Die Werte selbst sind nicht unabhängig juristisch geprüft. |
| Basiszinssatz aktuell | **GELB** | Die Tabelle endet mit 01.07.2025. Neue Werte lassen sich in den Einstellungen nachtragen; der Rechtsstand meldet die Prüfung als fällig. |
| Drittanbieter-/AV-Register | **GRÜN** (Register) / **GRAU** (Verträge) | Das Register ist in App und Doku. Ob die Verträge abgeschlossen sind, ist nicht belegt. |

## Nachtrag Runde 37 (28.12.2026)

| Bereich | Status | Begründung |
|---|---|---|
| Testbestand | **GRÜN** | 914 Unit, 220 Regeln (App), 663 Website, 125 Regeln (Website), 23 Worker; 95 Browser-Tests im Repo. Zahlen und Läufe in `CRAFTURIO-TESTBERICHT.md`. |
| Browser-Tests reproduzierbar | **GRÜN** (lokal) / **GELB** (CI) | `tests-e2e/` mit Läufer und Testdateien im Repo; ein CI-Job fehlt (OFFENE-PUNKTE #57). |
| Gleichzeitige Rechnungsnummern | **GRÜN** | Emulator-Test mit 12 parallelen Transaktionen; vorher scheiterte die zweite Rechnung (keine Doppelnummer), jetzt Wiederholung. |
| Kalender, Zeitzonen, Feiertage | **GRÜN** | Feste Testzeitpunkte für alle 16 Länder, Schaltjahre, Sommer-/Winterzeit, 5 Zeitzonen. |
| Last und Mengen | **GRÜN** (Logik) / **GELB** (Firestore) | Logik bis 100 Mitarbeiter, 10.000 Kunden, 50.000 Rechnungen, 100.000 Betriebsmittel gemessen. Firestore lädt Listen vollständig (#56). |
| Echte Fremdsysteme (KI, Stripe, Lexware, Cloud-Backup) | **GRAU** | Aus der Entwicklungsumgebung nicht erreichbar. |
| Doppelte Code-Kopien | **GELB** (unverändert) | Abgleich kk → Website weiter von Hand. |
