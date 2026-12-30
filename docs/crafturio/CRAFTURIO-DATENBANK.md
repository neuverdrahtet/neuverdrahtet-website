# Crafturio – Datenbank (Firestore)

Projekt `neuverdrahtet-verwaltung`, gemeinsam mit Werkora. Werte für die
Website in `berger-ki/js/config.js`.

| Pfad | Inhalt | Mandantenfeld |
|---|---|---|
| `bergerKi/{betrieb}` | Firmendaten, Einstellungen, Zähler | Dokument-ID |
| `bergerKi/{betrieb}/{sammlung}/{id}` | Projekte, Kunden, Artikel, Baustellen, Meldungen … (27 freigegebene Namen) | Pfad |
| `bergerKi/{betrieb}/leisten/{uid}` | eigene Seitenleiste des Kontos (Reihenfolge, ausgeblendete Seiten); nur das eigene Dokument, nur Büro (R129) | Pfad + uid |
| `bergerKi/{uid}/…` | persönlicher Bestand (Mitarbeiterdaten des Kontos) | Pfad |
| `bergerKiKonten/{uid}` | Konto: Rolle, Betrieb, mitarbeiterId | `betrieb` |
| `bergerKiEinladungen/{code}` | Einladung mit Rolle und Ablauf | `betrieb` |
| `bergerKiEinstellungen/{id}` | `zugang`, `verbindungen` (global, Ursprungsbetrieb) | – |
| `bergerKiLinks`, `bergerKiRechnungen`, `bergerKiTermine`, `bergerKiUmfragen`, `bergerKiPortale` | öffentliche Links per Token | `mandant` (neu ab 25a, fehlt = `gemeinsam`) |

`betrieb` in den Link-Dokumenten ist die Firmenanschrift für die
Kundenseite. Deshalb heißt das Mandantenfeld dort `mandant`.

## Runde 26b

| Pfad | Inhalt | Regeln |
|---|---|---|
| `bergerKi/{betrieb}/journal/{id}` | `id, ereignis (erstellt, angenommen, versendet, teilzahlung, bezahlt, mahnung, export, geloescht), nummer, belegArt, projektId, kundeId, betrag, text (≤ 200), name, uid, am (Serverzeit)` | lesen wie Bestand; nur anlegen (eigenes Konto, Serverzeit, bekannte Ereignisse, keine Zusatzfelder); nie ändern; löschen nur Admin nach 11 Jahren |

## Runde 26a

| Pfad | Inhalt | Regeln |
|---|---|---|
| `bergerKi/{betrieb}/festschreibung/{nummer}` (ID: Nummer, `/` → `_`) | `id, nummer, art, projektId, kundeId, datum, inhalt (kanonisches JSON der Kernfelder), pruefsumme (SHA-256 hex), nachgetragen, version, uid, am (Serverzeit)` | lesen wie Bestand; nur anlegen (eigenes Konto, Serverzeit); nie ändern/löschen |
| `bergerKi/{betrieb}/projekte/{id}` | unverändert; neu: Regel `rechnungOk()` | neue Rechnungsnummer nur mit Journal; Kernfelder gesperrt; Archiv/Abschläge/Gutschriften wachsen nur; löschen nur ohne Belege |

## Runde 25c/25d

| Pfad | Inhalt | Regeln |
|---|---|---|
| `bergerKi/{betrieb}/personal/{mitarbeiterId}` | Felder der Personalakte (`personalFelder()`) | nur Recht `personal` |
| `bergerKi/{betrieb}/protokoll/{auto}` | `uid, name, art, am (Serverzeit), geraet, ziel` | anhängen; lesen Admin; löschen nach 400 Tagen |
| `bergerKi/{betrieb}.kiGrenze` | `tokenProMonat` (Zahl oder null) | ändern nur Admins |
| `bergerKiIntern/kiNutzung-{betrieb}-{JJJJ-MM}` | `betrieb, monat, tokens, anfragen, je.<funktion>` | nur Worker (Dienstkonto) |
| `bergerKiIntern/kiRate-{uid}-{JJJJ-MM-TTThh}` | `uid, stunde, n` | nur Worker (Dienstkonto) |
| `bergerKiKonten/{uid}.profil, .rechte` | Rollenprofil, Rechteliste | nur Admin des Betriebs |
| `bergerKiKonten/{uid}.mfaPflicht` | 2FA-Pflicht | Admin für andere; selbst nur mit zweitem Faktor |
| `bergerKi/{betrieb}.sicherheit.abmeldenNachMinuten` | automatische Abmeldung | wie Betriebsdaten |

