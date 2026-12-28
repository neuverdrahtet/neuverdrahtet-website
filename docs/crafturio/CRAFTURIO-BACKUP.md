# Crafturio – Datensicherung und Wiederherstellung

Stand: 28.12.2026 (Runde 37). Ergänzt `docs/backup-restore.md` (serverseitige
Sicherung der Website/Verwaltung).

## Ebenen

| Ebene | Was | Wer löst aus | Status |
|---|---|---|---|
| Firestore Point-in-Time-Recovery | 7 Tage Rückblick je Projekt (Google) | Firebase-Konsole | für das Verwaltungsprojekt laut `docs/backup-restore.md` aktiv; für das Crafturio-Projekt **nicht belegt** – GRAU |
| Nativer Firestore-Export nach Cloud Storage | wöchentlich, Worker-Cron (`runFirestoreBackup()`) | automatisch, nach Einrichtung | **blockiert: Google-Cloud-Zugang** (OFFENE-PUNKTE #29) – GRAU |
| Betriebssicherung in der App | alle Daten des Betriebs als Datei, wahlweise **verschlüsselt** (AES-GCM 256, Schlüssel aus Passwort per PBKDF2-SHA-256 mit 310.000 Runden, eigenes Salz und IV je Datei) | Inhaber, Einstellungen › Daten & Umzug | GRÜN (Runde 27b) |
| Einzelwiederherstellung | einzelne Kunden, Aufträge usw. aus einer Sicherung auswählen und zurückspielen | Inhaber | GRÜN (Runde 27b) |
| Festschreibung und Journal | festgeschriebene Rechnungen mit Prüfsumme, Belegjournal; schützen vor nachträglicher Änderung, sind aber **keine** Sicherung | automatisch | GRÜN (Runde 26b) |

## Ablauf Wiederherstellung (App-Sicherung)

1. Einstellungen › Daten & Umzug › Sicherung einlesen, Passwort eingeben.
2. Die App prüft Format, Prüfsumme und Passwort (falsches Passwort oder veränderte
   Datei werden abgewiesen).
3. Auswahl: alles oder einzelne Einträge. Nach einer Bestätigung werden
   Einträge mit gleicher ID überschrieben, alles andere bleibt. Nummernkreise
   laufen weiter, nie rückwärts.
4. Projekte mit festgeschriebener Rechnung werden übersprungen und gemeldet
   (die Regeln verbieten das Überschreiben serverseitig).

Geht das Passwort verloren, ist die verschlüsselte Sicherung nicht lesbar – so
gewollt (OFFENE-PUNKTE #30).

## Tests

| Prüfung | Ergebnis 28.12.2026 |
|---|---|
| `tests/sicherung.test.mjs` (Verschlüsseln, falsches Passwort, Salz/IV, Passwortregeln, Auswahl) | grün (Teil von 914/914) |
| `tests-e2e/e2e-runde27b.cjs` (Sicherung erstellen, Datei ohne Klartext, Einzelwiederherstellung) | grün |
| Wiederherstellung aus Firestore-Export / PITR | **nicht geprüft** – kein Zugang zur Google-Cloud-Konsole (GRAU) |

## Offen

- Erster echter Wiederherstellungstest aus einem Cloud-Export (braucht Bucket,
  IAM-Rolle, `BACKUP_EXPORT_AKTIV = "true"`).
- PITR für das Crafturio-Firebase-Projekt in der Konsole prüfen und hier eintragen.
