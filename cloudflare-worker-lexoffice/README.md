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
4. In Werkora unter **Einstellungen → lexoffice-Verbindung** die Worker-URL
   und dasselbe `APP_SECRET` eintragen, dann "Verbindung testen" klicken.

## Bekannte Einschränkungen

- Erstellt ausschließlich Rechnungs**entwürfe** (`finalize=false`) - das
  Finalisieren/Versenden bleibt bewusst ein manueller Schritt in lexoffice
  selbst, genau wie vor diesem Worker.
- Preise für Artikel-Positionen kommen immer aus dem lexoffice-Artikelstamm,
  nicht aus Werkora - werden deshalb beim Anlegen des Entwurfs nicht
  mitgeschickt.
