# Crafturio – Architektur und Performance (Stand Runde 36)

## Aufbau

Crafturio ist eine Vanilla-JS-PWA ohne Build-Schritt (ES-Module direkt im
Browser). Kein Framework-Wechsel – die Struktur wird schrittweise verbessert.

| Schicht | Dateien | Verantwortung |
|---|---|---|
| Einstieg & Kern | `js/app.js` | Anmeldung, Routing, Navigation, Start-/Projekt-/Kundenseiten, gemeinsame Helfer (`kopf`, `view`, `meinName`, `ladeProjekt` …) |
| Seiten je Bereich | `js/views/<bereich>.js` | Seiten eines Menübereichs (arbeit, kunden, belege, planung, material, team, finanzen, ablage, einstellungen, weitere) – werden **erst beim ersten Aufruf** geladen |
| Fachlogik | `js/*.js` (z. B. `logik.js`, `kuendigung.js`, `saas.js`, `chefcockpit.js`) | reine Funktionen ohne DOM, in Node testbar (`tests/*.test.mjs`) |
| Daten | `js/store.js`, `js/auth.js` | Firestore/Storage bzw. Demo-localStorage, Konten, Rollen |
| Oberfläche | `js/ui.js`, `js/pdf.js`, `css/app.css` | Sheets, Toasts, PDF-Erzeugung, Stil |
| Offline | `sw.js` | Service Worker, Cache-Version `kk-vNNN`, alle Module vorab |
| Server | `worker/` (generisch) bzw. `cloudflare-worker/berger-ki/` (Website) | KI-Aufrufe, Push, Zahlungslinks |
| Regeln | `firestore.rules` + Emulator-Tests | Mandantentrennung, Rollen, Plattformverwaltung |

### Wie ein Bereichsmodul angebunden ist

In `app.js` bleibt je Seite ein Platzhalter:

```js
async function renderBwa(...a) { return (await import('./views/finanzen.js')).renderBwa(...a); }
```

Nach der ersten fertigen Seite werden alle Bereichsmodule im Leerlauf
(`requestIdleCallback`) vorgeladen, damit spätere Seitenwechsel nicht auf das Netz warten.
Der Router verhindert außerdem, dass eine ältere, langsamere Seite eine neuere überschreibt.

Das Bereichsmodul importiert die gemeinsamen Helfer aus `../app.js` (ES-Module
liefern Live-Bindings, auch für `let`-Zustand wie `betrieb`). Verschoben wurden
nur Seiten, die keinen Zustand von app.js verändern und deren Helfer nur im
selben Bereich genutzt werden – geprüft vom Werkzeug `tools/auslagern.mjs`
(kk-Repo). 31 Seiten mit gemeinsam genutztem Zustand (z. B. Inventar-Filter,
Ansicht-veraltet-Kennung) bleiben vorerst in app.js.

## Messwerte (Demo, lokaler Server, ohne Service Worker, Median aus 5 Läufen)

Gemessen mit `tools/perf-baseline.cjs` (kk-Repo) am 28.12.2026.

| Messgröße | vorher | nachher | Änderung |
|---|---|---|---|
| app.js Zeilen | 31.885 | 21.171 | −34 % |
| app.js Größe | 2.712 KB | 1.640 KB | −40 % |
| JS-Dateien bis zur ersten Seite | 278 | 250 | −28 Dateien |
| JS geladen bis zur ersten Seite | 6.197 KB | 4.900 KB | −21 % |
| Startseite steht nach | 556 ms | 465 ms | −16 % |
| DOMContentLoaded | 504 ms | 416 ms | −17 % |
| JS nach Leerlauf (inkl. Vorladen der Bereiche) | 6.197 KB | 6.120 KB | gleich – Bereiche werden nach der ersten Seite im Leerlauf geladen |

Hinweise zur Einordnung: Lokal ohne Netzlatenz fällt der Zeitgewinn klein aus; auf dem Handy über Mobilfunk (Parsen + Laden) ist
der Gewinn größer. Erster Messversuch war durch den Puffer der Browser-
Zeitmessung (250 Einträge) gedeckelt – die Zahlen oben sind mit vergrößertem
Puffer erhoben.

## Messwerte Handy (Runde Bedienung, 30.12.2026)

Gemessen mit `tools/perf-handy.cjs` (kk-Repo): Pixel-ähnliches Gerät,
4-fach gedrosselte CPU, Demo-Daten, Zeit bis die Seite steht, in ms, Median.

| Seite | vorher | nachher |
|---|---|---|
| Start (Heute) | 1.125 | 990 |
| Projekte | 100 | 94 |
| Auftrag | 168 | 171 |
| Kunden | 74 | 77 |
| Kassenbuch | 47 | 49 |
| Eingangsrechnungen | 31 | 30 |
| zurück zu Heute | 83 | 85 |
| JS-Dateien bis Start | 249 | 249 |

Einordnung: Seitenwechsel lagen schon vorher unter 200 ms; die Unterschiede
dort liegen im Messrauschen (± 10–20 %). Beim Start fällt die Sprachdatei
der Mitarbeiter-App weg (lädt nur noch bei anderer Sprache); dafür kommt
`schnellzugriff.js` hinzu, die Dateizahl bleibt daher gleich. Den größten
Anteil hat weiterhin `app.js` (≈ 1,6 MB); ein weiteres Aufteilen ist als
offener Punkt geführt (kein Komplettumbau in dieser Runde). Vorschaubilder
wirken bei echten Fotos (mehrere MB je Bild); in den Demo-Daten gibt es
kaum Fotos, die Messung zeigt das daher nicht.

## Service Worker: Speicher zuerst (nach Runde 37)

Vorher holte der Service Worker bei jedem Start alle App-Dateien aus dem Netz
(„Netz zuerst“) und nutzte den Speicher nur offline. Jetzt liefert er die
vorab gespeicherten Dateien des aktuellen Stands sofort vom Gerät.

| Messung (Demo, Service Worker aktiv, 100 ms Verzögerung je Anfrage, Median aus 5) | vorher | nachher |
|---|---|---|
| Startseite steht nach (zweiter Start) | 4.739 ms | 297 ms |

Gemessen mit einem lokalen Server, der jede Anfrage um 100 ms verzögert
(HTTP/1.1, Revalidierung per ETag wie GitHub Pages nach Ablauf des Caches).
Über HTTP/2 im echten Netz ist der Vorher-Wert kleiner, der Nachher-Wert
hängt nicht mehr vom Netz ab. Firestore-Daten kommen weiter aus dem Netz
bzw. dem Offline-Speicher von Firestore.

Regeln für neue Versionen:

- `sw.js` trägt `CACHE` (kk-vN) und `INHALT` (Prüfsumme aller vorab
  gespeicherten Dateien). `node tools/sw-stand.mjs` setzt beides,
  `tests/sw-stand.test.mjs` schlägt fehl, wenn eine Datei geändert wurde,
  ohne den Stand zu setzen.
- **Website-Kopie**: `berger-ki/index.html` und `js/config.js` werden nicht
  aus kk übernommen. Wer nur diese Dateien ändert, muss `CACHE` in
  `berger-ki/sw.js` von Hand erhöhen, sonst bekommen Nutzer die Änderung
  nicht.
- Ist ein neuer Stand aktiv, lädt die Seite neu (`js/neueversion.js`):
  sofort in den ersten 8 Sekunden oder wenn die App im Hintergrund liegt,
  sonst nach Klick auf „Neu laden“. Geprüft im Browser: neuer Stand kommt
  an, genau ein Neuladen, keine Fehler.

## Live-Zwischenspeicher für Listen

`store.list(samm)` las bei jedem Aufruf die ganze Sammlung vom Server
(`getDocs`, nach 6 s Gerätespeicher). `js/livecache.js` hält jede einmal
gelesene Sammlung per `onSnapshot` aktuell; weitere Aufrufe kommen erst aus
dem Speicher, wenn der Server den Stand bestätigt hat (nicht aus altem
Gerätespeicher). Nach eigenem `put`/`remove`/Transaktion läuft die nächste
Abfrage einmal über den Server. Fehler der Live-Verbindung (z. B. fehlende
Rechte) → weiter wie bisher. Gleichzeitige erste Abfragen teilen sich eine
Server-Anfrage.

| Messung (Emulator, 150 ms, 4 Mbit/s, `tools/messung-live` im kk-Repo) | vorher | nachher |
|---|---|---|
| Startseite, wiederholt | 4.019–4.115 ms | 6–13 ms |
| Aufträge, wiederholt | 3.731–3.841 ms | 3 ms |
| Kunden | 2.999–3.008 ms | 2–3 ms |
| Erster Aufruf Startseite | 4.971 ms | 4.779 ms |

Geprüft gegen den Emulator: eigene Änderung sofort in der Liste, Änderung
eines zweiten Geräts kommt an. Unit-Tests `tests/livecache.test.mjs`.

### Schneller erster Start

Die erste Abfrage einer Liste je Sitzung kommt aus dem Stand vom letzten
Mal (Firestore-Gerätespeicher), der Server-Stand wird im Hintergrund geholt.
Weicht er ab, meldet `livecache.js` die geänderten IDs
(`beiVeraltetemStart` in `store.js`), die App baut die Seite neu auf – nie
mitten in einer Eingabe (sonst Hinweis „Neue Änderungen“). Nur für Listen,
die dieses Konto schon einmal vom Server bekommen hat (Merker je Konto und
Bestand in `localStorage`; „keine Rechte“ löscht ihn). Abmelden leert den
Gerätespeicher (`auth.js`). Nach eigenem Schreiben nie aus dem alten Stand.
Automatische Schreibvorgänge beim Start (Vertragsrechnungen, Wartungen)
laufen über Transaktionen und lesen dort immer den Server-Stand.

| Messung (Emulator, wie oben, `start.cjs`) | vorher | nachher |
|---|---|---|
| Erster Aufruf Startseite nach Neustart der App | 4.707–4.798 ms | 272–299 ms |

Offline gegen den Emulator (`offline.cjs`, 7/7): ohne Netz gespeichert ohne
Warten, sofort lokal sichtbar und als ausstehend markiert, Server hat es noch
nicht; nach Netzrückkehr beim Server; App neu geöffnet ohne Server: Änderung
noch da, später nachgereicht.

### Weitere Bausteine (Runde 30.12.)

- Startseite: ungelesene Mails eine Minute gemerkt (`anfragenMerk`), nach
  Änderungen im Postfach neu.
- Einstellungen → App-Stand: Version (Service Worker) und Ladezeiten der
  letzten Seiten (`ladezeiten.js`, nur im Speicher des Geräts).
- `pruefsumme.js`: SHA-256 jeder hochgeladenen Datei, im Akte-Eintrag
  (`sha256`); „Echtheit prüfen“ lädt die Datei und vergleicht. Technischer
  Nachweis, keine qualifizierte Signatur und kein Zeitstempel nach eIDAS.
- `krankzeit.js`: „Krank“ in der Zeiterfassung wird mit getrennter
  Personalakte zum Krank-Tag in der Akte (Lohnexport rechnet ihn wie bisher
  als Krankheit); bestehende Zeiteinträge bleiben unverändert.

## Bereits vorhanden (nicht neu gebaut)

- Bildkomprimierung beim Hochladen (`bildAlsDataUrl`/`bildAlsBlob`, Größenlimit)
- Service-Worker-Update mit Cache-Version und Hinweis „Neue Version“
- Offline-Warteschlange für Fotos, Firestore-Offline-Cache
- KI-Kosten: Kontingent/Budget je Betrieb (Runde 25e), KI-Protokoll (Runde 32)
- Protokollierung: Zugriffsprotokoll, Belegjournal, KI-Protokoll

## Offene Schritte (nicht in Runde 36 erledigt)

- Restliche Seiten mit gemeinsamem Zustand auslagern (Zustand in ein eigenes
  Modul `state.js` mit Setter-Funktionen verschieben)
- Projekt- und Kundenseiten (Kern, größter Teil von app.js) weiter zerlegen
- Pagination für sehr große Listen (Kunden, Rechnungen) – siehe Lasttests Runde 37
- Barrierefreiheits-Prüfung mit Werkzeug (axe) und Korrekturen
- Firestore-Lesekosten: Abfragen mit `where`/`limit` statt vollständiger Listen

## Transaktionen bei Konflikten (Runde 37)

`store.transaktion` (Firestore `runTransaction`) wird über `mitWiederholung`
(`js/wiederholen.js`) bis zu 4-mal mit kurzer, zufällig gestreuter Pause
wiederholt, wenn Firestore mit `aborted`, `failed-precondition`, `unavailable`
oder `permission-denied` antwortet. `permission-denied` gehört dazu, weil bei
gleichzeitiger Nummernvergabe die zweite Transaktion die schon angelegte
Festschreibung derselben Nummer überschreiben würde – das verbieten die Regeln.
Beim neuen Versuch liest sie den aktuellen Zähler und nimmt die nächste Nummer.
Ein echter Rechtefehler schlägt nach den Versuchen weiter fehl (rund eine
Sekunde später als vorher). Die Demo (localStorage) arbeitet synchron und
braucht keine Wiederholung. Test: `tests-regeln/regeln.test.mjs`
(12 parallele Rechnungen) und `tests/wiederholen.test.mjs`.
