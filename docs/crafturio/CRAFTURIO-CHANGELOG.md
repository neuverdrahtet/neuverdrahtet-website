# Crafturio – Änderungen

## Runde 25a – Mandantentrennung serverseitig

- Firestore-Regeln: Jeder Zugriff auf Bestand, Konten, Einladungen, globale
  Einstellungen und öffentliche Links ist an den Betrieb des Kontos gebunden.
- App: Büro-Konten eines neuen Betriebs (`b-…`) arbeiten in dessen Bestand.
  Neue Links tragen `mandant`.
- Tests: R104–R108 (zwei synthetische Betriebe), R80 verschärft (Konten nur
  gefiltert auflisten).

## Arbeitsanleitungen je Gewerk

- 23 Vorlagen, Checkliste je Auftrag, Abhaken in der Mitarbeiter-App.
