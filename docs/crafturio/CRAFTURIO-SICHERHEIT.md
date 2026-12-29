# Crafturio – Sicherheit und Mandantentrennung

Stand: Runde 25b. Geprüft mit dem Firestore-Emulator
(`npm run test:rules`, Tests R104–R108). Keine Zertifizierung, kein
externer Penetrationstest.

## Mandantenmodell

| Begriff | Bedeutung |
|---|---|
| Betrieb (Mandant) | Ein Handwerksbetrieb. Kennung im Feld `betrieb` von `bergerKiKonten/{uid}`. |
| Ursprungsbetrieb | `gemeinsam` – der Bestand, in dem heute alle Daten liegen. |
| Neuer Betrieb | Kennung der Form `b-` + 8–40 Zeichen (`A–Z a–z 0–9 _ -`). Wird vom Plattformbetreiber angelegt (Runde 35). |
| Normalisierung | Jede andere oder fehlende Betriebsangabe zählt als `gemeinsam`. Dadurch bleiben alle alten Konten, Einladungen und Links ohne Datenmigration erreichbar. |

Die Regel `betriebVon()` in `firestore.rules` und `eigenerBetrieb()` in
`app/js/store.js` setzen dieselbe Normalisierung um.

## Was serverseitig gilt (Firestore-Regeln)

| Bereich | Regel | Test |
|---|---|---|
| Bestand `bergerKi/{betrieb}/…` | Büro und Admin nur im eigenen Betrieb; persönlicher Bestand `bergerKi/{uid}` wie bisher | R104 |
| Mitarbeiter-Bereiche (Baustellen, Meldungen, Chat, Zeiten …) | nur im eigenen Betrieb **und** nur zugeteilte Baustellen | R105 |
| Konten `bergerKiKonten` | Lesen, Auflisten, Rollen ändern und Löschen nur im eigenen Betrieb. Auflisten nur mit Filter `betrieb == eigener Betrieb`. | R80, R106 |
| Einladungen `bergerKiEinladungen` | Anlegen, Auflisten und Löschen nur im eigenen Betrieb. Beim Einlösen wird der Betrieb aus der Einladung übernommen, nicht frei gewählt. | R81, R106 |
| Globale Einstellungen (`verbindungen` mit Lexware-Secret, `zugang`) | nur Ursprungsbetrieb | R107 |
| Öffentliche Links (Angebot, Rechnung, Termin, Umfrage, Portal) | Büro sieht, ändert und löscht nur Links des eigenen Betriebs (Feld `mandant`). Kunden sehen sie wie bisher über das geheime Token bis zum Ablauf. | R108 |
| Werkora-Übernahme | erzeugt nur Konten im Ursprungsbetrieb | R80 |

## Zwei-Faktor-Pflicht und Zugriffsprotokoll (Runde 25d)

| Maßnahme | Erzwungen | Nachweis |
|---|---|---|
| 2FA-Pflicht je Konto | Server: `bkMfaOk()` prüft `request.auth.token.firebase.sign_in_second_factor` | R113, R114 |
| Zugriffsprotokoll unveränderlich, Serverzeit, nur Admins lesen | Server | R115, R116 |
| Automatische Abmeldung nach Inaktivität | App (Token bleibt bis zu 1 Std. gültig) | Browser-Test, `sitzung.test.mjs` |
| Gerätespeicher leeren beim Abmelden | App (schon vorher) | – |

Grenzen: Siehe Offene Punkte 14–17.

## KI-Grenzen und Exportschutz (Runde 25e)

| Maßnahme | Erzwungen | Nachweis |
|---|---|---|
| KI nur mit Recht „KI-Funktionen“ (Admins immer, Konten ohne Rechteliste wie bisher) | Worker: `kiZugangPruefen` vor jedem KI-Aufruf | G1, B14 |
| KI bei 2FA-Pflicht nur mit zweitem Faktor | Worker (Claim `firebase.sign_in_second_factor` im ID-Token) | G2, B14 |
| Höchstens `KI_ANFRAGEN_PRO_STUNDE` KI-Anfragen je Konto und Stunde (Standard 60), atomarer Zähler | Worker, Firestore `bergerKiIntern/kiRate-…` | G5 |
| Token-Budget je Betrieb und Monat: kleinster Wert aus `bergerKi/{betrieb}.kiGrenze.tokenProMonat` und `KI_TOKEN_GRENZE_BETRIEB`; danach 402 | Worker; Budget ändern nur Admins (Regel) | G3, G6, R117 |
| Verbrauch je Betrieb, Monat und Funktion aus `usage` der Anthropic-Antwort | Worker, `bergerKiIntern/kiNutzung-{betrieb}-{JJJJ-MM}` | G4, G6, B14 |
| Grenzen nicht prüfbar (Firestore weg) → 503, KI wird nicht aufgerufen | Worker (fail-closed) | – |
| Massendaten-Export (Kunden, Rechnungen, Kasse, Lohn, Jahresunterlagen, Gesamtsicherung) nur mit Recht „Export“, jeder Export im Zugriffsprotokoll | App: zentral in `plattform.speichere` | `sitzung.test.mjs`, Browser-Test Runde 25 |

Unverändert bleiben das monatliche Kalkulations-Kontingent je Konto
(`/api/kontingent`) und die Fragen-Grenze je Konto (40 je Stunde). Beide
brauchen den KV-Speicher `NUTZUNG`. Den gibt der eingebettete Worker
(`bergerKiEnv`) nicht weiter, live greifen sie deshalb nicht. Die neuen
Grenzen laufen über Firestore und gelten auch dort.
Grenzen: Offene Punkte 11 (Export liest der Browser selbst), 18, 19.

## Belegjournal (Runde 26b)

| Maßnahme | Erzwungen | Nachweis |
|---|---|---|
| Einträge nur anlegen, mit eigenem Konto und Serverzeit; nur bekannte Ereignisse; keine Zusatzfelder; nie ändern | Regel `match /journal/{jid}` | R122 |
| Löschen erst nach Ablauf der Aufbewahrungsfrist (11 Jahre), nur Admin | Regel (`request.time > am + 4018 Tage`) | R122 |
| Eintrag in derselben Transaktion wie die Rechnung | Speicherschicht (`store.transaktion`) | R123, Browser-Test Runde 26b |
| Keine Kundendaten im Journal (Name, E-Mail) | App (`journal.js`) | `journal.test.mjs` |
| CSV-Export nur mit Recht für Rechnungsdaten, protokolliert | App (Exportschutz, Runde 25e) | `sitzung.js`-Muster |

## Festschreibung der Rechnungen (Runde 26a)

| Maßnahme | Erzwungen | Nachweis |
|---|---|---|
| Journal-Einträge nur anlegen, mit eigenem Konto und Serverzeit; nie ändern oder löschen | Regel `match /festschreibung/{nr}` | R118 |
| Neue Rechnungsnummer im Projekt (`rechnung`, neuer Abschlag, neue Gutschrift, Storno) nur mit Journal-Eintrag zu diesem Projekt in derselben Transaktion | Regel `rechnungOk()` mit `existsAfter`/`getAfter` | R119, R121 |
| Kernfelder der laufenden Rechnung gesperrt; ersetzen nur per Storno mit unveränderter Rechnung im Archiv | Regel `rechnungOk()` | R120 |
| Archiv, Abschläge, Gutschriften wachsen nur; Projekt mit Belegen nicht löschbar | Regeln | R120, R121 |
| Abweichung Beleg ↔ Journal sichtbar | App: Seite „Festschreibung prüfen“ | `festschreibung.test.mjs`, Browser-Test Runde 26 |

Grenzen: Siehe `CRAFTURIO-GOBD.md` und Offene Punkte 21–24.

## Rollen und Personalakte (Runde 25c)

Details in `CRAFTURIO-ROLLEN.md`. Serverseitig: `bkRecht('personal')` für
`bergerKi/{betrieb}/personal/{id}` (R109). Die Felder der Personalakte sind
im Mitarbeiter-Dokument verboten (R110). Rechte setzt nur ein Admin des
Betriebs, nie das Konto selbst (R111). Einladungen übernehmen Profil und
Rechte unverändert (R112).

## Dateiablage (Storage, Runde 25b)

Storage-Regeln können ohne Cross-Service-Zugriff kein Firestore-Konto
lesen (im Emulator nicht verlässlich prüfbar, siehe `storage.rules`).
Darum steht der Betrieb als **Custom Claim `betrieb`** im Anmelde-Token:

| Ordner | Zugriff | Test |
|---|---|---|
| `bergerKi/{uid}/…` | nur das Konto selbst (wie bisher) | S12–S15 |
| `bergerKi/gemeinsam/…` | Konten ohne bzw. ohne gültigen `b-`-Claim (wie bisher alle angemeldeten Konten, aber nie Konten neuer Betriebe) | S16, S18 |
| `bergerKi/b-…/…` | nur Konten mit genau diesem Claim | S17 |

- Den Claim setzt nur der Worker (`POST /berger-ki/api/konto/betrieb`,
  `cloudflare-worker/berger-ki/mandant.js`), Quelle ist immer
  `bergerKiKonten/{uid}.betrieb`. Tests M1–M6.
- Die App ruft das nach dem Login auf, wenn ein Konto eines neuen Betriebs
  noch keinen passenden Claim hat, und holt danach ein frisches Token.
- **Voraussetzung (extern):** Das Dienstkonto in
  `FIREBASE_SERVICE_ACCOUNT_JSON` braucht das Recht, Firebase-Auth-Konten zu
  ändern (z. B. Rolle „Firebase Authentication Admin“). Für den
  Ursprungsbetrieb wird der Endpunkt nie gebraucht.
- **Restrisiko:** Wird ein Konto von einem neuen Betrieb zurück in den
  Ursprungsbetrieb verschoben (oder umgekehrt), gilt das alte Token bis zu
  einer Stunde weiter. Beim Verschieben muss die Plattformverwaltung den
  Claim sofort neu setzen (Runde 35).

## Google-Verbindung und Service Worker (nach Runde 37)

- `berger-ki/google.js`: Code-Tausch nur mit Client-Secret am Server
  (`redirect_uri=postmessage`), Dauer-Token nie an die App, Rückgabe nur der
  erlaubten Bereiche, Rolle admin/büro, Ablage je Nutzer und Betrieb.
  Widerruf bei Google (`invalid_grant`) löscht die Verbindung.
- Service Worker liefert nur Dateien derselben Herkunft aus dem Speicher;
  fremde Adressen (Firebase, Google, Worker) gehen unverändert ins Netz.

## Bekannte Grenzen (offen)

- **Storage außerhalb von Crafturio** (`ausgaben/`, `fotos/`, `dokumente/` …,
  Werkora): weiterhin jedes angemeldete Konto. Werkora ist einbetrieblich.
- **Worker-Läufe** `morgenLauf`/`abendLauf` lesen nur `GEMEINSAMER_BESTAND`.
  Push an Konten neuer Betriebe kommt erst mit einer Betriebsliste.
  (Behoben in 25b: Push- und Zahlungsaufrufe eines Kontos nutzen jetzt den
  Bestand seines Betriebs statt immer `gemeinsam`.)
- **KI-Kontingent** (Kalkulationen) zählt je Konto. Seit 25e gibt es zusätzlich das Token-Budget je Betrieb.
- **Anlegen neuer Betriebe** geht nur mit Admin-Rechten über die Konsole
  (Runde 35). Bis dahin gibt es praktisch nur den Ursprungsbetrieb.
- 2FA-Pflicht, Sitzungen, Geräte, automatische Abmeldung, Zugriffsprotokoll:
  Runde 25d.
