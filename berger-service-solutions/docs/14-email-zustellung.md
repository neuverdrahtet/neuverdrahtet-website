# 14 – E-Mail-Zustellung absichern (SPF, DKIM, DMARC) bei IONOS

Ziel: Buchungsbestätigungen an Kunden und Ihre Antworten landen im Posteingang statt
im Spam. Dafür prüfen die großen Anbieter (Gmail, GMX, web.de, Outlook) drei Einträge
im DNS Ihrer Domain `berger-servicesolution.de`.

| Eintrag | Wozu | Wer richtet ihn ein |
|---|---|---|
| **SPF** | sagt, welche Server im Namen Ihrer Domain senden dürfen | bei IONOS-Postfach meist automatisch |
| **DKIM** | digitale Signatur jeder E-Mail | bei IONOS meist automatisch, prüfen |
| **DMARC** | sagt Empfängern, was bei Fehlern passieren soll, und schickt Berichte | **muss in der Regel selbst angelegt werden** |

Das Website-Skript (`api/anfrage.php`) versendet über den IONOS-Webserver mit
Absender **info@berger-servicesolution.de** (auch als Envelope-Absender `-f`). Damit
gelten für die Website-Mails dieselben Einträge wie für Ihr Postfach.

## Schritt 1 – Ist-Zustand testen (5 Minuten)

1. Eine Testanfrage über die Website abschicken und als Kunden-E-Mail eine
   **Gmail-Adresse** angeben (eigene oder private).
2. In Gmail die Bestätigung öffnen → Drei-Punkte-Menü → **„Original anzeigen“**.
3. Oben stehen drei Zeilen:
   - `SPF: PASS` ✔
   - `DKIM: PASS` ✔
   - `DMARC: PASS` ✔
4. Steht überall **PASS**, ist nichts weiter zu tun. Steht irgendwo `FAIL`, `NEUTRAL`
   oder fehlt eine Zeile, weiter mit Schritt 2.

Alternative ohne Gmail: auf **mail-tester.com** die angezeigte Adresse kopieren, eine
Testanfrage mit dieser Adresse als Kunden-E-Mail abschicken und das Ergebnis ansehen.

## Schritt 2 – DNS-Einträge bei IONOS ansehen

1. Bei IONOS anmelden → **Menü → Domains & SSL**.
2. Bei `berger-servicesolution.de` auf das Zahnrad bzw. **„DNS“** klicken.
3. Nachsehen, ob vorhanden:
   - ein **TXT**-Eintrag für `@` mit `v=spf1 …` (SPF),
   - ein oder mehrere Einträge mit `_domainkey` im Namen (DKIM),
   - ein **TXT**-Eintrag für `_dmarc` (DMARC).

SPF und DKIM **nicht selbst verändern**, solange das IONOS-Postfach genutzt wird – IONOS
pflegt diese Einträge. Fehlen sie, im IONOS-Kundencenter unter E-Mail nach der
Einrichtung fragen oder den IONOS-Support kontaktieren.

## Schritt 3 – DMARC anlegen (falls nicht vorhanden)

1. In der DNS-Ansicht **„Eintrag hinzufügen“** → Typ **TXT**.
2. **Hostname:** `_dmarc`
3. **Wert:**
   ```
   v=DMARC1; p=none; rua=mailto:info@berger-servicesolution.de
   ```
4. Speichern. Die Änderung ist nach wenigen Minuten bis Stunden aktiv.

`p=none` heißt: nur beobachten, nichts blockieren. Sie erhalten täglich kleine Berichte
(XML-Anhänge) an info@ – die können Sie ignorieren oder in einen eigenen Ordner filtern.
Nach 4–8 Wochen ohne Auffälligkeiten kann der Wert auf `p=quarantine` erhöht werden.

## Schritt 4 – erneut testen

Schritt 1 wiederholen. Ziel: SPF, DKIM und DMARC jeweils **PASS**.

## Hinweise

- Nur **eine** SPF-Zeile pro Domain. Wenn später ein weiterer Dienst E-Mails im Namen der
  Domain versendet (z. B. Newsletter, Werkora), muss dessen Server in die bestehende
  SPF-Zeile aufgenommen werden – nicht als zweite Zeile.
- Die Website versendet nur zwei Arten von E-Mails: Anfrage ans Büro und eine kurze
  Eingangsbestätigung an den Kunden (feste Texte, keine Werbung).
