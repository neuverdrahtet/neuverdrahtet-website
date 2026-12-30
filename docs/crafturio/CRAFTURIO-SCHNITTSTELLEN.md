# Crafturio – Schnittstellen

Stand: 28.12.2026 (Runde 37). Nur tatsächlich vorhandene Schnittstellen und
dokumentierte Dateiformate. Keine erfundenen API-Anbindungen.
„Getestet“ heißt: automatischer Test im Repo mit Testdaten; „live geprüft“ heißt:
gegen das echte System. Live-Prüfungen sind aus dieser Umgebung nicht möglich
(GRAU), wenn nicht anders angegeben.

## Server (Cloudflare Worker, Website-Repo `cloudflare-worker/berger-ki/`)

Alle Endpunkte mit Firebase-ID-Token (außer wo vermerkt). Rolle und Betrieb
werden serverseitig geprüft; Mitarbeiter haben keinen KI-Zugriff.

| Endpunkt | Zweck | Tests |
|---|---|---|
| `GET /api/kontingent` | KI-Kontingent | Worker-Tests 24/24 |
| `POST /api/fragen`, `/kalkulation`, `/bericht`, `/antwort` | KI: Rückfragen, Kalkulation, Bericht | Worker-Tests; KI-Ausfall in `e2e-r37-robust.cjs` |
| `POST /api/beleg`, `/auftrag`, `/aufmass`, `/preisliste`, `/gliederung`, `/spalten`, `/uebersetzen` | KI-Auslesen (Eingangsrechnung, Partnerauftrag aus Screenshot/PDF, Aufmaß, Preisliste, Gliederung, CSV-Spalten, Übersetzung) | Worker-Tests mit simulierter KI; echte Erkennungsqualität GRAU |
| `POST /api/abo/*`, `/api/stripe/webhook` | Stripe-Abo (Webhook mit Signatur) | Worker-Tests; **keine echten Abos aktiv** |
| `POST /api/zahlung/*` | Bezahllinks je Rechnung (Stripe Connect des Betriebs) | Worker-Tests; live GRAU |
| `POST /api/google/verbinden`, `/token`, `/status`, `/trennen` | Dauerhafte Google-Verbindung (Gmail, Kalender) je Büro-Konto: Code-Tausch, Stunden-Token erneuern, Widerruf. Dauer-Token bleibt beim Server (`berger-ki/google.js`) | Worker-Test B15, Regeltest R89, Unit `googledauer.test.mjs`; mit echtem Google-Konto GRAU |
| `POST /api/ids/rueckweg` | IDS-Connect Rückweg vom Großhändler-Shop | Unit-Tests `ids` |

Daten von außen (Dateien, KI-Antworten, Shop-Rückweg) werden als **Daten**
behandelt und vor dem Speichern geprüft.

## Lexware Office

- Über den eigenen Lexware-Worker (`cloudflare-worker-lexoffice/`), Adresse und
  App-Secret in `einstellungen/global`; nur aktiv, wenn `config.js` es einschaltet.
- Nur **Entwürfe** (Kontakte, Belege); kein Festschreiben aus Crafturio.
- Der Worker lässt nur die Form durch, die Crafturio erzeugt (kein freier Durchgriff).
- Lexware-Abgleich (Finanzen → Lexware-Abgleich): liest die Belegliste
  (`GET /voucherlist`, Ausgangs- und Eingangsbelege), Zahlungen
  (`GET /payments/{id}`) und Buchungskategorien (`GET /posting-categories`).
  Zeigt: in Lexware bezahlt (Übernahme mit Zahlungsdatum aus Lexware),
  fehlt in Lexware, Betrag weicht ab, Storno abweichend, nur in Lexware.
  Links auf den Beleg in Lexware über den dokumentierten Permalink
  (`app.lexware.de/permalink/vouchers/view/{id}`).
- Eingangsrechnungen → Lexware: Einkaufsbeleg (`POST /vouchers`, Typ
  `purchaseinvoice`, Sammelkontakt, netto) mit Buchungskategorie (Vorschlag je
  Kostenart, § 13b → „Bauleistungen §13b“ ohne Steuer) und Beleg-Datei
  (`POST /vouchers/{id}/files`, bis 5 MB). Einzeln aus der Eingangsrechnung
  oder gesammelt im Abgleich. Bestehende Lexware-Belege werden nie geändert.
- Feldnamen der Belegliste und der Kategorien am 30.12.2026 lesend gegen die
  echte Lexware-Schnittstelle geprüft (nur Feldnamen, keine Daten
  übernommen). Das Anlegen eines Einkaufsbelegs und die Zahlungsabfrage sind
  nur mit Test-Doubles geprüft – den ersten echten Beleg bitte in Lexware
  kontrollieren (besonders § 13b).
- Tests: `tests/anbindung.test.mjs` (Demo protokolliert nur),
  `tests/lexabgleich.test.mjs`, E2E `e2e-lexware.cjs`, Worker-Tests
  `test_berger_ki_aktionen.mjs` 11/11. Live: GRAU.

## Dateiformate (Import/Export)

| Format | Richtung | Modul | Tests |
|---|---|---|---|
| DATEV Buchungsstapel (EXTF 700, Kategorie 21, Version 13, Windows-1252) | Export | `datev.js` | Unit, E2E runde24/25; Lasttest 26.215 Buchungen in 119 ms. Import beim Steuerbüro nicht geprüft (GELB) |
| XRechnung (UBL/CII) und ZUGFeRD | Export und Empfang | `erechnung*.js` | Unit, E2E `e2e-erechnung.cjs`; KoSIT-Validierung in der CI (Check „kosit“); ZUGFeRD-PDF mit Mustang/veraPDF (Check „zugferd-pdf“, PDF/A-3b + XML) |
| GAEB DA XML 3.x (X81/X83/X86 → X84) | Import/Export | `gaeb.js` | Unit |
| Datanorm 4 und CSV-Kataloge | Import | `datanorm.js` | Unit |
| IDS-Connect (WKS/WKE/ADL) | Austausch mit Großhändler-Shop | `ids.js` | Unit; live GRAU |
| CAMT.052/053/054, Bank-CSV | Import Kontoauszug | `bank.js` | Unit |
| SEPA-Lastschrift pain.008.001.08 | Export | `sepa.js` | Unit |
| Kunden-/Artikel-CSV | Import | `import.js` | E2E `e2e-csv.cjs` |
| Prüfgeräte-CSV (Geräteliste, Messwerte; generisch über Spaltennamen) | Import, max. 2.000 Zeilen je Datei | `geraeteimport.js` | E2E runde30 (264 Geräte). Originalexporte der Hersteller **nicht** geprüft (#34, GELB) |
| Partnerauftrag aus E-Mail-Text/CSV | Import | `partnerimport.js` | Unit, E2E runde31 |
| Lohn: CSV, PDF, LODAS | Export | `lohn.js` | Unit |
| Fristen als ICS | Export | – | Unit runde19 |

## Website → App

- Anfrageformular der Website legt Anfragen im Betrieb an (Quelle „website“);
  Ablauf bis zur Zahlung in `tests-e2e/e2e-r37-ablauf.cjs`.
- Push (Web Push, VAPID) über den Worker.

## Nicht vorhanden (bewusst)

- Direkte Anbindung an Serviceplattformen oder Hersteller-Clouds (#38): erst mit
  dokumentierter und vertraglich zulässiger Schnittstelle.
- Excel (.xlsx) im Partnerimport (#40).
