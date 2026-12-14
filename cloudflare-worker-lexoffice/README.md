# neuverdrahtet-lexoffice (Cloudflare Worker)

Vermittelt zwischen Werkora und der lexoffice/Lexware-Office-API. Nötig,
weil lexoffice direkte Aufrufe aus dem Browser heraus (CORS) ablehnt - ein
direkter `fetch()` aus der App schlägt deshalb immer mit "Failed to fetch"
fehl, egal wie der API-Key oder die URL aussieht. Dieser Worker läuft
server-seitig (kein CORS-Problem dort) und hält den API-Key dabei auch
gleich sicher vor dem Browser versteckt - vorher lag er direkt in den
Werkora-Einstellungen und wäre über die Entwicklertools auslesbar gewesen.

Deckt genau das ab, was Werkora bisher nutzt: Verbindung testen, Artikel
laden (für den Material-/Leistungs-Abgleich), Kontakt suchen, Rechnungs-
**entwurf** anlegen (nie eine fertige/versendete Rechnung).

## Einmaliges Setup

1. **lexoffice-API-Key erzeugen**: unter
   [app.lexware.de/addons/public-api](https://app.lexware.de/addons/public-api)
   einloggen und einen persönlichen API-Key erzeugen (einmalig angezeigt -
   sofort kopieren/notieren).
2. **Deployen**:
   ```bash
   cd cloudflare-worker-lexoffice
   npx wrangler deploy
   ```
   (oder per Dashboard: neuen Worker anlegen, Inhalt von `worker.js` einfügen).
3. **Secrets setzen** (Cloudflare Dashboard → Worker → Einstellungen →
   Variablen und Geheimnisse):
   - `LEXOFFICE_API_KEY` (Secret, erforderlich)
   - `APP_SECRET` (Secret, erforderlich) - ein frei erfundenes, langes Passwort
   - `FIREBASE_SERVICE_ACCOUNT_JSON` (Secret, erforderlich für den
     automatischen Abgleich unten - ohne dieses Secret funktioniert der
     Browser-Teil trotzdem normal) - kompletter Inhalt einer
     Firebase-Service-Account-JSON-Datei (Firebase-Konsole → Projekteinstellungen
     → Dienstkonten → Neuen privaten Schlüssel generieren). Gleiches Vorgehen
     wie bei den anderen Werkora-Workern, z.B.
     `cloudflare-worker-ki-buerokraft/README.md`.
4. In Werkora unter **Einstellungen → lexoffice-Verbindung** die Worker-URL
   und dasselbe `APP_SECRET` eintragen, dann "Verbindung testen" klicken.

## Automatischer Abgleich (alle 15 Minuten)

Mit gesetztem `FIREBASE_SERVICE_ACCOUNT_JSON` läuft zusätzlich ein Cron-Job
(siehe `scheduled()` in `worker.js`), der zwei Dinge selbstständig erledigt -
ganz ohne offenen Browser-Tab:

1. **Bezahlt-Status-Rücksync**: prüft offene Werkora-Rechnungen, die schon an
   lexoffice übertragen wurden, und markiert sie in Werkora als bezahlt,
   sobald lexoffice das meldet (inkl. Buchungssatz). Rechnungen selbst
   entstehen weiterhin ausschließlich in Werkora - keine
   Rechnungs-Rücksynchronisierung, um die gesetzeskonforme, lückenlose
   Nummerierung nicht zu gefährden.
2. **Beleg-Pull**: Belege, die Danny direkt in lexoffice (statt in Werkora)
   erfasst, werden automatisch als neue Ausgabe nach Werkora übernommen
   (inkl. Beleg-Datei). Bereits aus Werkora stammende Belege werden dabei
   erkannt und nicht doppelt angelegt.

Schlägt ein Lauf fehl, legt der Worker automatisch eine Aufgabe in Werkora
an ("⚠️ lexoffice-Abgleich fehlgeschlagen") - taucht keine solche Aufgabe
auf, läuft der Abgleich.

**Wichtiger Hinweis**: Die genauen Felder der lexoffice-Belege-API
(Vouchers/Voucherlist) konnten beim Bauen nicht gegen die offizielle
Dokumentation geprüft werden (von der Entwicklungsumgebung aus nicht
erreichbar) - sie stammen aus mehreren unabhängigen, seit Jahren genutzten
Open-Source-Bibliotheken. Bitte beide Richtungen (ein Beleg in Werkora
anlegen UND ein Beleg direkt in lexoffice anlegen) einmal mit einem echten
Testbeleg ausprobieren, bevor du dich für die Buchhaltung blind darauf
verlässt.

## Bekannte Einschränkungen

- Erstellt ausschließlich Rechnungs**entwürfe** (`finalize=false`) - das
  Finalisieren/Versenden bleibt bewusst ein manueller Schritt in lexoffice
  selbst, genau wie vor diesem Worker.
- Preise für Artikel-Positionen kommen immer aus dem lexoffice-Artikelstamm,
  nicht aus Werkora - werden deshalb beim Anlegen des Entwurfs nicht
  mitgeschickt.
- Automatischer Beleg-Push (Werkora → lexoffice) funktioniert nur für
  Belege bis 5 MB (lexoffice-Limit für Beleg-Dateien) - größere Dateien
  werden stillschweigend übersprungen (kein Fehler, kein Abbruch des
  Speicherns in Werkora).
- Neu aus lexoffice gezogene Belege landen immer in der Kategorie
  "Sonstiges" ohne Projekt-/Kundenzuordnung - lexoffice kennt Werkoras
  Kategorien/Projekte nicht. Bitte nach dem Import kurz in Werkora prüfen.

## Berger KI Software (/berger-ki/)

Berger KI nutzt denselben Worker mit derselben Worker-URL und demselben
`APP_SECRET` (liest beides aus den Werkora-Einstellungen, keine eigene
Einrichtung nötig). Zusätzliche Aktionen, jeweils streng geprüft (siehe
`pruefeKontakt`/`pruefeAngebot`/`pruefeVerkaufsbeleg` in `worker.js`):

- `contact-create`: Kunde anlegen (nur Rolle Kunde), wenn er in Lexware noch fehlt.
- `quotation-draft`: Angebot als **Entwurf** anlegen (nie finalisiert, nur eigene Positionen).
- `sales-voucher-create`: Eine in Berger KI ausgestellte Rechnung (auch Abschlag
  oder Storno) als Ausgangsbeleg mit ihrer eigenen Nummer buchen und das PDF
  anhängen - Lexware vergibt dabei keine zweite Rechnungsnummer.

Tests: `node cloudflare-worker-lexoffice/tests/test_berger_ki_aktionen.mjs`
