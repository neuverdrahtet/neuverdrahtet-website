# Berger KI Software – KI-Teil im neuverdrahtet-Worker

Die App liegt unter `berger-ki/` (Website-Root, erreichbar unter
https://neuverdrahtet.com/berger-ki/). Sie ist **nicht** Teil der
Werkora-Oberfläche, nutzt aber den vorhandenen Unterbau:

| Was | Woher |
| --- | --- |
| Login | Werkora-Konto (Firebase-Projekt `neuverdrahtet-verwaltung`) |
| Wer darf | nur Rolle `admin` oder `buero` (`users/{uid}.role`) – im Worker **und** in den Firestore-Regeln geprüft |
| Daten | eigene Sammlung `bergerKi/{uid}` (+ `projekte`, `kunden`, `preise`) |
| KI | dieser Worker (`neuverdrahtet-ki-angebote`), Route `/berger-ki/api/*`, Schlüssel `ANTHROPIC_API_KEY` |
| Worker-Adresse in der App | wird nach dem Login aus `einstellungen/global.aiWorkerUrl` gelesen (+ `/berger-ki`) |

Keine neuen Secrets nötig: genutzt werden `ANTHROPIC_API_KEY` und
`FIREBASE_SERVICE_ACCOUNT_JSON`, die der Worker schon hat. Optional:
Variable `BERGER_KI_MODEL_ID`, sonst gilt `MODEL_ID`.

Dateien:

- `worker.js`, `prompts.js` – Kopie aus dem Repo `neuverdrahtet/ki-kalkulator`
  (dort weiterentwickeln und hierher kopieren, Importpfad `./prompts.js`).
- `zugang.js` – Rollenprüfung.
- `tests/test_berger_ki.mjs` – läuft in `npm run test:unit` mit.

Eingebunden in `../worker.js` über `handleBergerKi()` ganz am Anfang von
`fetch()` (eigene CORS-Regeln mit `Authorization`-Header).
