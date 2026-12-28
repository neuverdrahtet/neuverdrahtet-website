# Crafturio – Änderungen

## Runde 25c – Rollen und Rechte

- 15 Rollenprofile über den drei Grundstufen, Rechte je Büro-Konto
  einstellbar (Benutzer & Rollen). Einladungen tragen Profil und Rechte.
- Personalakte serverseitig getrennt: `personal/{id}` nur mit Recht
  „Personalakte“. Diese Felder sind im Mitarbeiter-Dokument verboten.
  Altdaten zieht die App beim Öffnen durch ein berechtigtes Konto um.
- Menü und Seiten blenden sich nach Rechten aus. Ohne Recht erscheint
  „Keine Berechtigung“.
- Tests: R109–R112 (Emulator), `rollen.test.mjs` (5).

## Runde 25b – Dateiablage je Betrieb

- `storage.rules`: `bergerKi/b-…` nur für Konten dieses Betriebs,
  `bergerKi/gemeinsam` nie für Konten neuer Betriebe. Prüfung über den
  Custom Claim `betrieb`.
- Worker: Endpunkt `/api/konto/betrieb` setzt den Claim aus dem Konto.
  Push- und Zahlungsaufrufe nutzen den Bestand des Kontos statt immer
  `gemeinsam`.
- App: gleicht den Claim nach dem Login ab (nur Konten neuer Betriebe).
- Tests: S17, S18 (Storage-Emulator), M1–M6 (Worker). Storage-Test zählt
  jetzt alle 18 Fälle (die Ergebnis-Zeile stand vorher vor S12–S16).

## Runde 25a – Mandantentrennung serverseitig

- Firestore-Regeln: Jeder Zugriff auf Bestand, Konten, Einladungen, globale
  Einstellungen und öffentliche Links ist an den Betrieb des Kontos gebunden.
- App: Büro-Konten eines neuen Betriebs (`b-…`) arbeiten in dessen Bestand.
  Neue Links tragen `mandant`.
- Tests: R104–R108 (zwei synthetische Betriebe), R80 verschärft (Konten nur
  gefiltert auflisten).

## Arbeitsanleitungen je Gewerk

- 23 Vorlagen, Checkliste je Auftrag, Abhaken in der Mitarbeiter-App.
