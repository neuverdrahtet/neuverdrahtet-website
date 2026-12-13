# KI-Kostenschätzung (mobile App)

Adresse: `/verwaltung/schaetzung/` (in der Verwaltung: Seitenleiste → „📐 KI-Kostenschätzung“).
Auf dem iPhone in Safari öffnen → Teilen → „Zum Home-Bildschirm“, dann läuft sie wie eine App.

## Ablauf
1. **Neue Schätzung:** Auftrag tippen oder diktieren, bis zu 4 Fotos, Standort.
2. **Rückfragen:** Die KI stellt 3–5 Fragen mit Antwortvorschlägen (eigene Antwort oder Überspringen möglich).
3. **Kalkulation:** Die KI erstellt Positionen (Katalogpreise zuerst, sonst Internetrecherche) mit Netto/MwSt./Brutto.
   Positionen lassen sich antippen und ändern.
4. **Als Angebot übernehmen:** Kunde wählen oder neu anlegen → das normale Angebotsformular öffnet sich vorausgefüllt
   (Nummer, PDF, Versand wie gewohnt).

## Einmalig nach dem Merge
- **KI-Worker neu deployen** (`cloudflare-worker/`: `npx wrangler deploy`). Er hat zwei neue Aktionen:
  `schaetzung-fragen` und `schaetzung-kalkulation`. Kein neues Secret nötig.
- **Firestore-Regeln deployen** (`firebase deploy --only firestore:rules`). Neue Collection
  `kiSchaetzungen`, nur admin/büro.
- Die KI-Worker-Adresse muss wie bisher unter Einstellungen → KI-Angebotserstellung eingetragen sein.

## Technik
- Seite: `verwaltung/schaetzung/` (eigenständig wie `techniker/`, gleicher Login und dieselbe Datenbank).
- Logik: `verwaltung/js/schaetzungLogik.js`, Tests: `verwaltung/tests/schaetzung.test.mjs`.
- Fotos werden verkleinert direkt im Schätzungs-Dokument gespeichert (max. 4, zusammen ca. 600 KB, Firestore-Limit 1 MB).
