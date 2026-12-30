# Crafturio – Testbericht

Stand: 28.12.2026 (Runde 37). Alle Zahlen stammen aus Läufen in dieser
Entwicklungsumgebung (Linux-Container, Node 22, Chromium über Playwright).
Testdaten sind synthetisch; es wurden keine Produktivdaten verwendet.

## 1. Gesamtstand

| Testart | Ort | Befehl | Ergebnis |
|---|---|---|---|
| Unit-Tests App | kk-Repo | `npm test` | **914/914** (174 Testdateien) |
| Firestore-Regeln App (Emulator) | kk-Repo | `npm run test:regeln` | **220/220** |
| Browser-Tests (Playwright) | kk-Repo | `npm run test:e2e` | **95/95** (siehe Abschnitt 3) |
| Unit-Tests Website und Worker | Website | `npm run test:unit` | **663 bestanden**, 0 fehlgeschlagen, 1 Datei ohne auswertbares Ergebnis (`selfhost-server/tests/push.test.mjs`, unverändert seit vor Runde 25) |
| Firestore-Regeln Website (Emulator) | Website | `npm run test:rules` | **125/125** |
| KI-Worker | Website | `node cloudflare-worker/berger-ki/tests/test_berger_ki.mjs` | **23/23** |
| Syntaxprüfung aller JS-Dateien | kk-Repo | `node --check` je Datei | 304 Dateien, 0 Fehler |
| CI (GitHub Actions) Website | Website | bei Push/PR | „test / test“ und „kosit“ (XRechnung/ZUGFeRD-Validierung) grün beim letzten Merge (PR #415) |

Vergleich mit dem im Auftrag genannten Stand: 782 Unit-Tests → 914;
78 Browser-Tests (72 grün) → 95; 642 Website-Tests → 663.

## 2. Die sechs bekannten fehlschlagenden Browser-Tests

Alle sechs laufen wieder. Keine Prüfung wurde gelöscht, deaktiviert oder abgeschwächt.

| Test | Ursache | Behebung |
|---|---|---|
| runde8b, 9b, 12b, 13b | Zeitüberschreitung nach Seitenwechsel, weil Bereichsmodule (Runde 36) erst beim Klick geladen wurden; Wochenansicht zeigte die Startseite | Module der Startseite statisch geladen, übrige Bereiche nach der ersten Seite im Leerlauf vorgeladen (App-Änderung, nicht Test-Änderung) |
| runde14a | seit Runde 30 meldet die Geräteprüfung fehlende Kalibrierung; die Testdaten hatten kein Messgerät | Testdaten um Messgerät und Kalibrierdatum ergänzt; die geprüfte Aussage ist unverändert |
| festschreibung (Runde 26b) | Testerwartung an Festschreibung angepasst (dokumentiert in Runde 26b) | – |

## 3. Browser-Tests

Ablage: `tests-e2e/` im kk-Repo (vorher nur im Arbeitsverzeichnis), Liste in
`tests-e2e/liste.txt`, Läufer `tests-e2e/laufen.sh` (startet bei Bedarf einen
Server, Zeitlimit je Test, Fehlerprotokoll, Exit-Code).

| Lauf | Ergebnis |
|---|---|
| Kompletter Lauf aus dem Repo (92 Tests) | 70 grün beim ersten Durchgang; 22 aufeinanderfolgende Tests (runde8a–runde20) brachen ab, während parallel Emulator- und Lasttests liefen |
| Wiederholung der 22 Tests über `laufen.sh`, ohne parallele Last | **22/22 grün** |
| **Gesamt** | **95/95 grün** (92 aus dem Suite-Lauf inkl. Wiederholung, 3 neue einzeln) |
| Neu in Runde 37: `e2e-r37-ablauf.cjs`, `e2e-r37-robust.cjs`, `e2e-last.cjs` | 3/3 grün |

Hinweis: Die Browser-Tests sind zeitabhängig (feste Wartezeiten). Bei hoher
Last auf dem Rechner können sie abbrechen; sie sollten deshalb allein laufen.
Der Testläufer schreibt jetzt die letzten Ausgabezeilen ins Fehlerprotokoll,
damit solche Abbrüche erkennbar sind.

## 4. Feste Testzeitpunkte und Kalender

`tests/kalender-kanten.test.mjs` (11 Tests, grün):

- Ostersonntag für bekannte Jahre; Anzahl gesetzlicher Feiertage 2026 je
  Bundesland (BW 12, BY 12, BE 10, BB 10, HB 10, HH 10, HE 10, MV 11, NI 10,
  NW 11, RP 11, SL 12, SN 11, ST 11, SH 10, TH 11).
- Stichtage: Reformationstag NI ab 2018, Frauentag MV ab 2023, Buß- und Bettag
  SN (18.11.2026, 22.11.2028).
- Werktage je Land: November 2026 NW 21 / SN 20, Juni 2026 NW 21 / NI 22,
  Januar 2026 BY 20 / HH 21.
- Sonntage, Monatswechsel, Jahreswechsel (KW 53/2026), Schaltjahre (2000, 2028,
  2100), Sommer- und Winterzeit.
- Gleiches Ergebnis in 5 Zeitzonen (eigene Node-Prozesse mit `TZ`), heutiges
  Datum um Mitternacht in Berlin.

## 5. Abdeckung der 25 Abläufe

GRÜN = automatischer Test im Repo, grün. GELB = teilweise oder externe Prüfung
nötig. GRAU = mangels Zugang nicht prüfbar.

| # | Ablauf | Test | Status |
|---|---|---|---|
| 1 | Anfrage bis Zahlungseingang | `e2e-r37-ablauf.cjs` (Website-Anfrage → Angebot → Unterschrift → Rechnung → Zahlung, Journal, offene Posten) | GRÜN |
| 2 | Angebot mit mehreren Versionen | `e2e-versionen.cjs` | GRÜN |
| 3 | Digitale Angebotsannahme | `e2e-r37-ablauf.cjs` (Unterschrift auf dem Gerät) | GRÜN |
| 4 | Materialbestellung und Wareneingang | `e2e-material.cjs`, `e2e-runde5.cjs` | GRÜN |
| 5 | Mitarbeiterzuweisung | Plantafel-Tests (`e2e-planer5.cjs`, `e2e-planung*.cjs`) | GRÜN |
| 6 | Offline-Zeiterfassung | `e2e-r37-robust.cjs` (Mitarbeiter-App ohne Netz: Zeit starten und beenden) | GRÜN (Demo); Synchronisation mit Firestore nach Netzrückkehr: Unit `offline.test.mjs`, kein Browser-Test gegen echtes Firestore (GELB) |
| 7 | Fotodokumentation | `e2e-runde10a.cjs` | GRÜN |
| 8 | Digitale Abnahme | `e2e-runde8b.cjs` | GRÜN |
| 9 | Nachtrag mit Kundenfreigabe | `e2e-runde8a.cjs` | GRÜN |
| 10 | Abschlags- und Schlussrechnung | `e2e-anz.cjs` | GRÜN |
| 11 | Teilzahlung und Mahnung | `e2e-teil.cjs`, `e2e-mahnlauf.cjs` | GRÜN |
| 12 | Stornierung und Rechnungskorrektur | `e2e-runde26.cjs`, `tests/festschreibung.test.mjs` | GRÜN |
| 13 | Wartungsauftrag mit Folgeauftrag | `e2e-planung3.cjs`, `e2e-runde31.cjs` | GRÜN |
| 14 | DGUV-Prüfung mit 264 Betriebsmitteln | `e2e-runde30.cjs` (CSV-Import 264 Geräte, Messwerte, kein automatisches Urteil); Lasttest bis 100.000 | GRÜN; Originalexporte der Prüfgeräte-Hersteller GRAU |
| 15 | Partnerauftrag aus Screenshot | E-Mail-Text/CSV: `e2e-runde31.cjs`; Screenshot/PDF über KI: Worker-Test mit simulierter KI, Unit `partnerimport.test.mjs` | GELB – Erkennungsqualität der echten KI nicht geprüft |
| 16 | Gleichzeitige Rechnungserstellung | `tests-regeln/regeln.test.mjs`: 12 und 3 parallele Firestore-Transaktionen → eindeutige, lückenlose Nummern | GRÜN (Emulator) |
| 17 | Mandantentrennung | Regeltests kk 220, Website 125 | GRÜN |
| 18 | Benutzer- und Rollenwechsel | `e2e-runde25.cjs`, Regeltests | GRÜN |
| 19 | Datensicherung und Wiederherstellung | `e2e-runde27b.cjs`, `tests/sicherung.test.mjs` | GRÜN (App-Sicherung); Cloud-Export/PITR GRAU |
| 20 | Ausfall der KI-Schnittstelle | `e2e-r37-robust.cjs` (503: Fehlermeldung, Eingabe bleibt, keine halbe Rechnung, Rechnung ohne KI möglich) | GRÜN |
| 21 | Ausfall der Internetverbindung | `e2e-r37-robust.cjs` (Service Worker: Start, Kundenliste, nachgeladenes Bereichsmodul ohne Netz) | GRÜN |
| 22 | Kündigung eines Auftrags | `e2e-runde34.cjs` | GRÜN (ohne rechtliche Einstufung) |
| 23 | DATEV- und Lexware-Export | DATEV: `e2e-runde24.cjs`, Unit; Lexware: `tests/anbindung.test.mjs` (Demo protokolliert, nur Entwürfe), Worker-Tests | GRÜN (Format); Import beim Steuerbüro und echtes Lexware GRAU |
| 24 | Eingehende und ausgehende E-Rechnung | `e2e-erechnung.cjs`, `e2e-rabatt.cjs`, KoSIT in der CI | GRÜN; PDF/A-3b-Hülle nicht validiert (GELB) |
| 25 | Mehrfache Übermittlung derselben Aktion | `e2e-r37-ablauf.cjs` (Doppelklick auf „Zahlung buchen“ → genau eine Zahlung); Nummernvergabe in Transaktion | GRÜN |

## 6. Last- und Mengentests

Werkzeug: `npm run test:last` (`tools/lasttest.mjs`, synthetische, feste Daten).
Gemessen wird die Fachlogik in Node (ohne Oberfläche und Netz).

| Funktion | Datenmenge | Laufzeit | Speicher |
|---|---|---|---|
| Suche über Kunden und Aufträge | 10.000 Kunden / 50.000 Rechnungen | 291 ms | 8 MB |
| Kundendubletten | 10.000 Kunden | 144 ms | 21 MB |
| Offene Posten | 50.000 Rechnungen | 39 ms | 13 MB |
| Mahnlauf-Vorschlag | 50.000 Rechnungen | 68 ms | 10 MB |
| Zahlungsmoral je Kunde | 10.000 / 50.000 | 81 ms | 13 MB |
| Umsatz nach Monaten | 50.000 Rechnungen | 105 ms | 7 MB |
| DATEV-Buchungsstapel (1 Jahr, 26.215 Buchungen) | 50.000 Rechnungen | 119 ms | 20 MB |
| Geräteprüfung auswerten | 264 / 2.000 / 100.000 Betriebsmittel | 1 / 4 / 153 ms | 0 / 3 / 61 MB |
| ArbZG-Prüfung (1 Jahr) | 1 / 5 / 20 / 50 / 100 Mitarbeiter | 2 / 5 / 19 / 47 / 89 ms | ≤ 13 MB |
| Lohn-Monatsauswertung | 1 / 5 / 20 / 50 / 100 Mitarbeiter | 10 / 42 / 160 / 406 / 811 ms | ≤ 10 MB |
| Kapazität 8 Wochen | 1 / 5 / 20 / 50 / 100 Mitarbeiter | 1 / 2 / 5 / 11 / 21 ms | ≤ 16 MB |

Verbesserung durch den Lasttest: Die Lohn-Monatsauswertung prüfte die
Wochenfreigabe für jeden Mitarbeiter über alle Einträge (quadratisch). Jetzt
werden die Einträge einmal je Mitarbeiter gruppiert (`lohn.js`); Ergebnis
unverändert (9 Lohn-Tests grün).

Browser mit großer Demo (`e2e-last.cjs`, 10.000 Kunden und 3.000 Aufträge im
localStorage, rund 2 MB): Startseite ca. 1,0 s, Kundenliste ca. 0,75 s, Suche
ca. 50 ms, Auftragsliste 0,45–2,0 s.

### Leistungsgrenzen

| Grenze | Wert | Folge |
|---|---|---|
| Demo-Modus (localStorage, ca. 5 MB je Browser) | 50.000 Rechnungen ergeben über 20 MB JSON | große Bestände nur mit Firestore; Demo ist für Vorführung und Tests |
| Firestore-Listen | Listen werden vollständig geladen | bei großen Beständen Lesekosten und Startzeit; Abfragen mit `where`/`limit` und Seitenweise-Laden fehlen (OFFENE-PUNKTE #56) |
| Prüfgeräte-Import | 2.000 Zeilen je Datei | größere Bestände in mehreren Dateien |
| Lohn für 100 Mitarbeiter | ca. 0,8 s im Browser | spürbar, aber nutzbar |
| Auftragsliste mit 3.000 Aufträgen | bis 2 s | Seitenweise-Laden empfohlen (#56) |

## 7. Gleichzeitige Rechnungserstellung (Ergebnis und Änderung)

Beim Test mit 12 parallelen Transaktionen im Emulator kam zunächst **nur eine**
Rechnung durch; die übrigen 11 wurden mit `permission-denied` abgelehnt. Grund:
Alle lesen denselben Zählerstand, die erste schreibt die Festschreibung der
Nummer, die übrigen dürften sie überschreiben – das verbieten die Regeln. Es
entstand also keine doppelte Nummer, aber die Aktion schlug für den zweiten
Nutzer fehl.

Änderung: `store.transaktion` wiederholt die Transaktion bei solchen
Konflikten (neues Modul `wiederholen.js`, höchstens 4 Versuche mit kurzer
Pause). Danach: 12 parallele Rechnungen → 12 verschiedene, lückenlose
Nummern; 3 parallele mit den Standardwerten der App → 13, 14, 15. Ein echter
Rechtefehler wird nach den Versuchen weitergereicht (Unit-Test).

## 7a. Nutzertest (von Hand, mit echten Personen)

Ziel: sehen, wo Chef, Büro und Monteur hängen bleiben. Je Person 15–20 Min.,
nur zuschauen, nicht helfen; notieren, wo gezögert, falsch geklickt oder
nachgefragt wird, und die Zeit je Aufgabe.

Büro / Chef (Handy und PC):
1. Neuen Kunden anlegen und ein Angebot mit drei Positionen erstellen.
2. Das Angebot als Auftrag annehmen und einem Monteur für morgen einplanen.
3. Eine Lieferantenrechnung fotografieren und dem Auftrag zuordnen.
4. Unter Eingangsrechnungen eine Rechnung aus dem Postfach übernehmen.
5. Einen Kassenbon scannen und buchen.
6. Zwei oft genutzte Seiten als Favorit (Stern) markieren und wiederfinden.
7. Auf der Startseite unter „Braucht dich“ den obersten Punkt erledigen.
8. Eine Aufgabe löschen und mit „Rückgängig“ zurückholen.

Monteur (Mitarbeiter-App, Handy):
1. Einstempeln, den heutigen Auftrag öffnen, ein Foto machen.
2. Material aus dem Fahrzeug abbuchen.
3. Abnahme mit Unterschrift des Kunden machen.
4. Ausstempeln und Tagesabschluss.

Auswertung: je Aufgabe „ohne Hilfe geschafft ja/nein“, Zeit, Stolperstelle.
Ergebnisse bitte zurückmelden; daraus wird die nächste Runde abgeleitet.

## 8. Nicht prüfbar in dieser Umgebung (GRAU)

- Echte KI-Antworten (Anthropic), echte Stripe-Zahlungen, echtes Lexware Office,
  echter IDS-Connect-Shop.
- Firestore-Export/PITR-Wiederherstellung (Google-Cloud-Zugang fehlt).
- Import der DATEV-Datei beim Steuerbüro, Betriebsprüfungs-Export mit IDEA.
- Originalexporte der Prüfgeräte-Software.
- Mobile Geräte (iOS/Android) – geprüft wurde Chromium mit Handy-Bildschirmgröße.
