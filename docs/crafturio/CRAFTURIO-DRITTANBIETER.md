# Crafturio – Drittanbieter und Auftragsverarbeitung

Stand: 28.12.2026 (Runde 28b). Quelle im Code: `berger-ki/js/dienstleister.js`.
In der App steht die Liste unter Datenschutz → „Dienstleister und
Auftragsverarbeitung“.

Diese Übersicht beschreibt, welche externen Dienste Crafturio technisch
nutzt. Sie stellt **nicht** fest, ob Verträge bestehen oder ob eine
Übermittlung zulässig ist. Keine Rechtsberatung.

| Dienst | Zweck | Daten | Wann | Rolle | Region |
|---|---|---|---|---|---|
| Google Firebase (Auth, Firestore, Storage) | Anmeldung, Datenbank, Dateien | alle Daten in Crafturio | immer | Auftragsverarbeiter | EU-Region laut Projekt, Konzern USA |
| Cloudflare Workers | KI, Push, Kundenlinks, Online-Zahlung | Anfrageinhalt, IP | bei diesen Funktionen | Auftragsverarbeiter | weltweit, Konzern USA |
| Anthropic Claude | KI-Funktionen | Text/Bild der KI-Anfrage | nur bei KI-Nutzung (nicht für Mitarbeiter) | Auftragsverarbeiter | USA |
| Stripe | Bezahlseite | Rechnungsnr., Betrag, Name/E-Mail; Kartendaten direkt bei Stripe | nur wenn eingerichtet | eigenständig Verantwortlicher | EU/USA |
| Push-Dienste der Browser | Benachrichtigungen | verschlüsselte Nachricht, Geräte-Kennung | nur mit Erlaubnis | eigenständig | je Browser |
| Lexware Office | Übergabe an Buchhaltung (Entwürfe) | Rechnungsdaten mit Kunde | nur wenn verbunden | Auftragsverarbeiter | Deutschland |
| Google Gmail-API | Versand aus dem eigenen Postfach | E-Mail mit Anhang | nur wenn verbunden | Auftragsverarbeiter | EU/USA |
| OpenStreetMap | Karte, Adresssuche | Adresse/Kartenausschnitt, IP | Karte, Touren | eigenständig | UK/EU |
| Google/Apple Karten, WhatsApp, PayPal | Links | keine Übertragung durch Crafturio | nur beim Antippen | nur Link | — |

## Was der Betrieb tun muss (nicht automatisierbar)

1. Für jeden genutzten Auftragsverarbeiter den AV-Vertrag abschließen bzw. die
   Bedingungen des Anbieters annehmen. Danach Datum und Ablageort in der App
   festhalten.
2. Für die Übermittlung in die USA prüfen, ob der Anbieter unter dem EU-US Data
   Privacy Framework zertifiziert ist oder Standardvertragsklauseln anbietet.
3. Die Dienste in das eigene Verzeichnis von Verarbeitungstätigkeiten
   (Art. 30 DSGVO) und in die Datenschutzerklärung aufnehmen.

## Für den Betreiber (neuverdrahtet)

Der Stand der AV-Verträge für das Firebase-Projekt `neuverdrahtet-verwaltung`,
Cloudflare und Anthropic ist im Repo nicht belegt. → `CRAFTURIO-OFFENE-PUNKTE.md` Nr. 32.
