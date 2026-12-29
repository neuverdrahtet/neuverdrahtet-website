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

- `worker.js`, `prompts.js`, `push.js`, `zahlung.js` – Kopie aus dem Repo `neuverdrahtet/ki-kalkulator`
  (dort weiterentwickeln und hierher kopieren, Importpfad `./prompts.js`).
- `zugang.js` – Rollenprüfung.
- `tests/test_berger_ki.mjs` – läuft in `npm run test:unit` mit.

Eingebunden in `../worker.js` über `handleBergerKi()` ganz am Anfang von
`fetch()` (eigene CORS-Regeln mit `Authorization`-Header).

## Push-Benachrichtigungen

Route `/berger-ki/api/push/*` (siehe README im Repo `ki-kalkulator`). Der Worker
speichert Abos und das VAPID-Schlüsselpaar (wird beim ersten Aufruf erzeugt)
selbst per `FIREBASE_SERVICE_ACCOUNT_JSON` unter `bergerKiIntern/…`. Für diese
Sammlung gibt es bewusst keine Regel in `firestore.rules`, Apps kommen also
nicht heran. Rolle und Mitarbeiter liefert `pushKonto()` in `../worker.js`
(wie die Rollenprüfung: `bergerKiKonten`, sonst Werkora `users`). Mitarbeiter
und Techniker dürfen Push nutzen, die KI weiterhin nicht.

„Guten Morgen“: Die App legt die Übersicht der nächsten Tage unter
`bergerKiIntern/gemeinsam/morgen/{uid}` ab (`/berger-ki/api/push/morgen`). Der
bestehende tägliche Cron-Trigger dieses Workers (05:00 UTC, siehe `scheduled()`
in `../worker.js`) ruft `runBergerKiMorgen()` auf und verschickt den Tag an die
Geräte, die „Guten Morgen“ eingeschaltet haben – kein zusätzlicher Trigger.

„Stundenbudget“: Das Büro legt Soll- und Ist-Stunden der laufenden Aufträge unter
`bergerKiIntern/gemeinsam/budget/{projekt}` ab (`/berger-ki/api/push/budget`),
die Mitarbeiter-App meldet beim Stoppen der Stempeluhr die Minuten
(`/berger-ki/api/push/budget-zeit`). Bei 80 % und 100 % geht je Stufe einmal eine
Nachricht an Admin und Büro.

„Wochenbericht“: Das Büro legt die Kurzfassung der Vorwoche unter
`bergerKiIntern/gemeinsam/woche/{uid}` ab (`/berger-ki/api/push/woche`). Derselbe
Cron-Lauf verschickt sie montags, einmal je Person.

„Neue Anfrage“: Der Formular-Worker `neuverdrahtet-kostenschaetzer` ruft nach dem
Speichern der Anfrage `/berger-ki/api/push/anfrage` über die Service-Bindung
`KI_ANGEBOTE` auf (siehe dessen `wrangler.toml`).

## Online bezahlen per Link

Route `/berger-ki/api/zahlung/*` (siehe README im Repo `ki-kalkulator`). Der
Stripe-Schlüssel des Betriebs wird in der App unter Firmendaten › Online
bezahlen eingetragen und vom Worker unter `bergerKiIntern/gemeinsam/zahlung/stripe`
gespeichert (für Apps gesperrt, nur Admin/Büro dürfen ihn setzen). Rechnungslinks
liegen in `bergerKiRechnungen/{token}`; „bezahlt“ schreibt nur der Worker nach
Rückfrage bei Stripe. Kein neues Secret und kein Stripe-Webhook nötig.

## Dauerhafte Google-Verbindung

`google.js`, Endpunkte `POST /api/google/verbinden|token|status|trennen`
(Firebase-ID-Token, nur Rolle admin/büro). Tauscht den einmaligen Code aus
dem Google-Fenster gegen eine Dauer-Freigabe, legt sie verschlüsselt in
`bergerKiIntern/<betrieb>/google/<uid>` ab und gibt der App frische
Stunden-Tokens. Einrichtung: `BERGER_KI_GOOGLE_CLIENT_ID` (Variable),
`BERGER_KI_GOOGLE_CLIENT_SECRET` und `BERGER_KI_GOOGLE_TOKEN_SCHLUESSEL`
(Secrets) – Schritte in `docs/crafturio/CRAFTURIO-GOOGLE-DAUERHAFT.md`.
Ohne Einrichtung antworten die Endpunkte 501 und die App bleibt beim
stündlichen Google-Fenster.

## Kundenportal

Portale liegen in `bergerKiPortale/{token}` (PDFs unter `dateien/`, Nachrichten
des Kunden unter `nachrichten/`). Schreibt der Kunde eine Nachricht, meldet die
Portalseite das an `/berger-ki/api/push/kunde` (`art: 'portal'`); der Worker
prüft am Dokument, ob sie frisch ist, und schickt den Push nur einmal ans Büro.

## Chat zwischen Baustelle und Büro

Nachrichten liegen in `bergerKi/gemeinsam/chat/{id}` (Regeln: Büro alles,
Mitarbeiter lesen nur Nachrichten ihrer Baustellen und schreiben nur als sie
selbst mit dem Team aus dem Baustellenblatt). Den Push schickt die App über
`/berger-ki/api/push/senden` (`art: 'chat'`, `projektId`). Der Worker liest das
Team aus `bergerKi/gemeinsam/baustellen/{projektId}`, prüft, dass ein
Mitarbeiter dazugehört, und schickt an Büro und Team (ohne Absender).
