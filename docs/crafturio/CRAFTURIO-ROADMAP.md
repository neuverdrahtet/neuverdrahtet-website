# Crafturio – priorisierte Roadmap

Reihenfolge nach Risiko für Daten, Geld und Recht. Jeder Schritt ist ein
eigener, überprüfbarer Pull Request mit Tests. Status siehe
`CRAFTURIO-FORTSCHRITT.md`.

## P0 – Sicherheit, Daten, Geld

| Nr. | Schritt | Inhalt | Abhängigkeit |
|---|---|---|---|
| 25a | Mandantentrennung serverseitig | Betrieb aus `bergerKiKonten/{uid}.betrieb`. Zugriff auf `bergerKi/{betrieb}` nur für Konten dieses Betriebs. Konten, Einladungen und Links nur im eigenen Betrieb. Globale Einstellungen nur für den Ursprungsbetrieb. App wählt den Bestand aus dem Konto. Emulator-Tests Betrieb A gegen B. | – |
| 25b | Storage je Betrieb | `bergerKi/{betrieb}/…` nur für Konten des Betriebs (Cross-Service-Regel `firestore.get`). Emulator-Test. | 25a |
| 25c | Rollen und Rechte | 15 Rollenprofile über den 3 Grundstufen der Regeln. Rechtematrix je Betrieb. Serverseitig: Personalakte, Einkaufspreise und Export. | 25a |
| 25d | Konto-Sicherheit | 2FA-Pflicht für admin und buero, automatische Abmeldung, Geräte- und Sitzungsübersicht | – |
| 26a | Rechnungen festschreiben | Serverseitige Sperre von `p.rechnung` nach Versand. Storno nur als neuer Beleg. Änderungsgrund. | 25a |
| 26b | Belegjournal | Unveränderliches Journal (`journal`, nur anlegen) für alle Belegereignisse | 26a |
| 26c | Geldrundung prüfen | Grenzfalltests (Rabatt, Skonto, Abschlag, Schluss, Teilzahlung) | – |
| 26d | E-Rechnung validieren | KoSIT-Validator in CI. Bericht in der App, nie „gültig“ ohne Validierung. | externer Download in CI |
| 27a | Tägliche Sicherung aktivieren | GCS-Bucket, IAM, `BACKUP_EXPORT_AKTIV`. Fehlerwarnung. Wiederherstellungstest. | **Zugang Google Cloud (extern)** |
| 27b | Betriebsexport und -wiederherstellung | Verschlüsselter Export je Betrieb, Wiederherstellung einzelner Dokumente | 25a |
| 37a | Browser-Tests ins Repo und in CI | erledigt: Playwright-Skripte in `tests-e2e/` mit Läufer, feste Testzeitpunkte in den Kalendertests. Offen: CI-Job (OFFENE-PUNKTE #57) | – |

## P1 – Recht, Bedienung, Fachlichkeit

| Nr. | Schritt |
|---|---|
| 28a | Zentrales Rechtsregelwerk (`rechtsregeln.js`) mit Quelle, Gültigkeit und Prüfdatum. Vorhandene Konstanten dorthin verlegen. Werte ohne bestätigte Quelle als „externe Prüfung“ kennzeichnen. |
| 28b | DSGVO: Drittanbieter- und AV-Register für Crafturio (Firebase, Cloudflare, Anthropic, Stripe, Lexware) |
| 29a | Geführtes Onboarding mit Modulauswahl |
| 29b | Navigation nach der 11er-Struktur (bestehende Einträge zuordnen, nichts entfernen) |
| 29c | Mitarbeiter-App mit 5 Hauptbereichen |
| 30 | Prüftechnik: Sammelprüfung (z. B. 264 Betriebsmittel), Prüfetiketten, CSV-Import aus dokumentierten Herstellerexporten |
| 31 | Vertragsregeln je Auftraggeber mit Abweichungsprüfung vor der Rechnung, Partnerimport |
| 32 | KI-Aktionsprotokoll, Preisherkunft je Position |
| 33 | Unternehmenssimulator, Verlustwarnungen |
| 34 | Prozess „Auftrag gekündigt/abgebrochen“ mit Beweissicherung |

## P2 – Plattform und Codequalität

| Nr. | Schritt |
|---|---|
| 35 | Plattformverwaltung, Tarife zentral konfiguriert, keine echten Abos ohne Freigabe |
| 36 | `app.js` schrittweise in Ansichtsmodule zerlegen, Lazy Loading, Messwerte vorher und nachher |
| 37b | erledigt: Lasttests mit synthetischen Daten (10 000 Kunden, 50 000 Rechnungen, 100 000 Betriebsmittel, 1–100 Mitarbeiter), siehe TESTBERICHT |

## Zurückgestellt

Die zehn Erweiterungen der Arbeitsanleitungen (Abnahme-Sperre,
Foto-Pflicht, Messwerte am Schritt, Leistungsstand, Dauer lernen,
PDF-Nachweis, Übersetzung, Sprachbefehl, Material → Packliste,
Cockpit-Hinweis) sind beauftragt. Sie folgen nach den P0-Schritten, siehe
`CRAFTURIO-OFFENE-PUNKTE.md`.
