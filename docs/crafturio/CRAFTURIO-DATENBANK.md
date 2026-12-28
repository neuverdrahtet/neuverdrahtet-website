# Crafturio – Datenbank (Firestore)

Projekt `neuverdrahtet-verwaltung`, gemeinsam mit Werkora. Werte für die
Website in `berger-ki/js/config.js`.

| Pfad | Inhalt | Mandantenfeld |
|---|---|---|
| `bergerKi/{betrieb}` | Firmendaten, Einstellungen, Zähler | Dokument-ID |
| `bergerKi/{betrieb}/{sammlung}/{id}` | Projekte, Kunden, Artikel, Baustellen, Meldungen … (27 freigegebene Namen) | Pfad |
| `bergerKi/{uid}/…` | persönlicher Bestand (Mitarbeiterdaten des Kontos) | Pfad |
| `bergerKiKonten/{uid}` | Konto: Rolle, Betrieb, mitarbeiterId | `betrieb` |
| `bergerKiEinladungen/{code}` | Einladung mit Rolle und Ablauf | `betrieb` |
| `bergerKiEinstellungen/{id}` | `zugang`, `verbindungen` (global, Ursprungsbetrieb) | – |
| `bergerKiLinks`, `bergerKiRechnungen`, `bergerKiTermine`, `bergerKiUmfragen`, `bergerKiPortale` | öffentliche Links per Token | `mandant` (neu ab 25a, fehlt = `gemeinsam`) |

`betrieb` in den Link-Dokumenten ist die Firmenanschrift für die
Kundenseite. Deshalb heißt das Mandantenfeld dort `mandant`.
