# Crafturio – Datenschutz (technische Umsetzung)

Stand: 28.12.2026 (Runde 37). **Kein Rechtstext, keine Rechtsberatung.** Diese
Datei beschreibt, was technisch umgesetzt ist. Die rechtliche Bewertung
(Rechtsgrundlagen, AV-Verträge, Texte gegenüber Kunden und Mitarbeitern) muss
fachlich geprüft werden. Grundlage für das Verarbeitungsverzeichnis:
`docs/dsgvo-verarbeitungsverzeichnis.md`.

## Mandantentrennung

- Jeder Betrieb hat eigene Daten unter `betriebe/{uid}` (kk) bzw.
  `bergerKi/{betrieb}` (Website). Firestore-Regeln erzwingen die Trennung
  serverseitig (Runde 25a). Tests: kk-Regeln 220/220, Website-Regeln 125/125.
- Plattform-Admins sehen **keine** Betriebsdaten (Regeltest
  „Plattform: Admin liest keine Betriebsdaten“).
- Öffentliche Links (Rechnung, Portal, Terminbuchung) nur mit langem,
  zufälligem Schlüssel; nur freigegebene Felder.

## Rollen

- Mitarbeiter sehen nur zugewiesene Baustellen, Termine und ihre eigenen Zeiten;
  freigegebene Wochen sind gesperrt. Kein KI-Zugriff für Mitarbeiter.
- Gesundheitsdaten (Krank-Zeiten, Krankmeldungen) liest das Büro nur mit dem
  Recht „Personalakte“; die Planung sieht nur „Abwesend“ (vom Server
  erzwungen, Website-Regeln R126). Ausnahme: Tätigkeit „Krank“ in
  Zeiteinträgen (Offene Punkte #62).
- Details: `CRAFTURIO-ROLLEN.md`.

## Löschen und Anonymisieren

| Funktion | Modul | Standard |
|---|---|---|
| Löschfristen-Übersicht (Kunden inaktiv, Anfragen, ehemalige Mitarbeiter) | `loeschfristen.js` | Kunden 3 Jahre inaktiv, Anfragen 12 Monate, Mitarbeiter 3 Jahre (einstellbar) |
| Aufbewahrung | `loeschfristen.js` | Rechnungen/Buchungsbelege 8 Jahre, Geschäftsbriefe/Angebote 6 Jahre (siehe RECHTSWERTE) |
| Anonymisieren statt löschen, wenn Belege aufbewahrt werden müssen | `kundeAnonymisieren`, `projektAnonymisieren`, `anfrageAnonymisieren` | Protokoll der letzten 200 Vorgänge |
| Auskunft je Kunde | Kundenakte | Export der gespeicherten Daten |
| DSGVO-Werkzeuge (Runde 23) | Einstellungen › Datenschutz | Verzeichnis, Dienstleister |

## KI

- Daten gehen nur bei ausdrücklicher Aktion an die KI (über den Worker,
  Anthropic). Das KI-Protokoll speichert Metadaten (Aktion, Quelle, Freigabe,
  Kosten), keine Inhalte (Runde 32).
- KI-Antworten werden als Daten behandelt, nie als Anweisung; Schätzungen
  sind gekennzeichnet.

## Google-Verbindung (Gmail, Kalender)

- Ohne Server-Einrichtung wie bisher: Google gibt der App je Klick eine
  Freigabe für eine Stunde, sie liegt nur im Browser.
- Dauerhaft verbunden: Die Dauer-Freigabe (refresh token) liegt beim Server
  in `bergerKiIntern/<betrieb>/google/<uid>`, AES-GCM-verschlüsselt mit
  `BERGER_KI_GOOGLE_TOKEN_SCHLUESSEL`, für keine App lesbar (Regeltest R89).
  Je Büro-Konto eine eigene Verbindung; Mitarbeiter-Konten bekommen keine.
- Angefragte Bereiche: nur `gmail.send`, `gmail.modify`, `calendar.events`.
- Trennen in der App widerruft die Freigabe bei Google und löscht sie beim
  Server. Abmelden löscht die Stunden-Freigabe vom Gerät.

## Sicherungen

- Verschlüsselte Betriebssicherung (AES-GCM 256), siehe `CRAFTURIO-BACKUP.md`.

## Tests mit Daten

- Alle Tests und Lasttests verwenden **synthetische** Daten
  (`tools/lasttest.mjs`, `tests-e2e/`); keine Produktivdaten.

## Offen (fachliche Prüfung)

| Punkt | Status |
|---|---|
| AV-Verträge/DPA mit Firebase (Google), Cloudflare, Anthropic, Stripe | im Repo **nicht belegt** – GELB (#32) |
| Rechtsgrundlagen und Texte (Datenschutzerklärung der App, Mitarbeiterinformation) | Anwalt – GELB |
| Serverseitige Löschung eines ganzen Betriebs (Plattform) | offen (#50) |
| Hash der Original-Fotos zur Beweissicherung | offen (#46) |
