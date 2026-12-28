# Crafturio – Sicherheit und Mandantentrennung

Stand: Runde 25a. Geprüft mit dem Firestore-Emulator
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

## Bekannte Grenzen (offen)

- **Storage** (`storage.rules`): `bergerKi/gemeinsam/…` ist für jedes
  angemeldete Konto les- und schreibbar. Neue Betriebe dürfen dort erst
  arbeiten, wenn Runde 25b umgesetzt ist.
- **Worker-Läufe** `morgenLauf`/`abendLauf` lesen nur `GEMEINSAMER_BESTAND`.
  Push an Konten neuer Betriebe kommt erst mit einer Betriebsliste.
- **KI-Kontingent** zählt je Konto, nicht je Betrieb (Runde 25c/32).
- **Anlegen neuer Betriebe** geht nur mit Admin-Rechten über die Konsole
  (Runde 35). Bis dahin gibt es praktisch nur den Ursprungsbetrieb.
- 2FA-Pflicht, Sitzungen, Geräte, automatische Abmeldung, Zugriffsprotokoll:
  Runde 25d.
