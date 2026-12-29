# Crafturio – Rollen und Rechte

Stand: Runde 25c. Quelle im Code: `app/js/rollen.js` (Profile, Rechte),
`firestore.rules` (`bkRecht`, `personalFelder`, `rechteListe`).

## Grundstufen (vom Server erzwungen)

| Stufe | Darf |
|---|---|
| Admin | alles im eigenen Betrieb, inkl. Benutzer, Rollen und Verbindungen |
| Büro | Betriebsdaten im eigenen Betrieb, eingeschränkt durch seine Rechte |
| Mitarbeiter | nur zugeteilte Baustellen (ohne Preise), eigene Meldungen, Chat, Urlaub; keine KI |

## Rechte

| Recht | Inhalt | Vom Server erzwungen |
|---|---|---|
| Personalakte | Steuer-ID, Steuerklasse, Krankenkasse, SV-Nr., IBAN, Lohn, Lohnart, Geburtsdatum, Adresse, Notfallkontakt, Notizen, Schwerbehinderung, Mutterschutz, Eltern-/Pflegezeiten, Gespräche, Zeugnisse, Entgeltfortzahlung, Krank-Zeiten | **ja** (`personal/{id}`) |
| Personalakte (Krankmeldungen) | Krankmeldungen aus der Mitarbeiter-App | **ja** (`krankmeldungen/{id}`, Runde 25c) |
| Rechnungen und Zahlungen | Rechnungen, Mahnungen, Kasse, Bank | nein – Menü und Seiten |
| Angebote und Kalkulation | Stundensatz, Bausteine, Vorlagen, Preisblatt | nein |
| Einkaufspreise | Bestellungen, Großhandel, Lieferanten, Bonus | nein |
| Kunden | Kundenakte, Portal | nein (noch keine Seite gesperrt) |
| Planung | Plantafel, Termine, Touren | nein (noch keine Seite gesperrt) |
| Lager und Geräte | Inventar | nein |
| Auswertungen | Kennzahlen, BWA, Liquidität, Deckungsbeitrag | nein |
| Export | DATEV, Jahresübergabe, GoBD-Verfahrensdoku | nein |
| Einstellungen | Firmendaten, Felder, Texte, Import | nein |
| Benutzer | Mitarbeiter einladen | nein |
| KI-Funktionen | KI-Kalkulation, Belege lesen | nein |

„Nein“ heißt: Ein Konto ohne das Recht sieht Menüpunkt und Seite nicht.
Technisch kann ein Büro-Konto die Daten aber weiter lesen.

**Einkaufspreise (bewertet, nicht umgesetzt):** EK steht in Artikeln,
Preislisten, Bausteinen und in jeder Angebots- und Rechnungsposition (für
Deckungsbeitrag und Nachkalkulation). Eine echte Sperre hieße, alle diese
Dokumente zu teilen, auch festgeschriebene Rechnungen – das widerspricht
„keine bestehenden Rechnungen verändern“ und wäre ein Umbau der Kalkulation.
Deshalb bleibt es bei der Sperre in der App.

**Export (bewertet, nicht umgesetzt):** Ein Export über den Server schützt
nichts, solange dasselbe Konto die Daten lesen darf – es könnte sie auch
selbst zusammenstellen. Ein Export-Recht auf dem Server ergibt erst Sinn,
wenn die zugrunde liegenden Daten getrennt sind. Protokolliert wird jeder
Export im Zugriffsprotokoll (Art „export“).

## Die 15 Rollenprofile

| Profil | Stufe | Rechte |
|---|---|---|
| Inhaber / Geschäftsführung | Admin | alle |
| Betriebsleitung | Admin | alle |
| Büro / Verwaltung | Büro | alle außer Personalakte und Einstellungen |
| Buchhaltung | Büro | Rechnungen, Einkauf, Kunden, Auswertungen, Export |
| Personal / Lohn | Büro | Personalakte, Planung, Export, Benutzer |
| Disposition | Büro | Kunden, Planung, Lager, Benutzer |
| Projektleitung | Büro | Kalkulation, Kunden, Planung, Lager, Auswertungen, KI |
| Bauleitung / Meister | Büro | Kalkulation, Kunden, Planung, Lager, KI |
| Kalkulation / Vertrieb | Büro | Kalkulation, Einkauf, Kunden, KI |
| Einkauf / Lager | Büro | Einkauf, Lager |
| Kundendienst-Leitung | Büro | Rechnungen, Kunden, Planung, Lager |
| Assistenz / Empfang | Büro | Kunden, Planung |
| Monteur / Geselle | Mitarbeiter | – |
| Auszubildende | Mitarbeiter | – |
| Helfer / Aushilfe | Mitarbeiter | – |

Der Admin passt die Rechte je Büro-Konto einzeln an (Benutzer & Rollen ›
Rechte). Ein Konto kann seine eigenen Rechte nie ändern.

## Bestehende Konten

Konten ohne Rechteliste (alle von vor 25c, Werkora-Konten) behalten alle
Rechte ihrer Grundstufe. Es ändert sich nichts, bis ein Admin ein Profil wählt.

## Personalakte – Umzug der Altdaten

Bisher standen die Felder im Mitarbeiter-Dokument, das jedes Büro-Konto
liest. Ab 25c:

1. Die Regeln verbieten diese Felder im Mitarbeiter-Dokument.
2. Öffnet ein Konto mit dem Recht „Personalakte“ (jeder Admin) die
   Mitarbeiter, zieht die App die Felder um: erst `personal/{id}` schreiben,
   dann das Mitarbeiter-Dokument ohne sie. Schlägt ein Schritt fehl, bleibt
   alles wie es war.
3. Bis dahin sieht ein Büro-Konto die Altdaten noch. Speichern kann es eine
   solche Akte erst nach dem Umzug (klare Meldung in der App).

Abwesenheiten bleiben im Mitarbeiter-Dokument, denn die Plantafel braucht
sie. Seit dem Nachtrag zu 25c gilt für die Art „krank“ (Gesundheitsdatum):

- Der vollständige Eintrag (Art, Zeitraum, Notiz) steht nur in der
  Personalakte (Feld `krankzeiten`).
- Im Mitarbeiter-Dokument steht ein neutraler Eintrag „Abwesend“ mit
  gleicher ID und gleichem Zeitraum, ohne Grund und ohne Notiz. Plantafel,
  Umplanung, Urlaubskalender und Arbeitszeitkonto rechnen damit wie vorher.
- Ein Konto mit dem Recht „Personalakte“ sieht beim Öffnen wieder „Krank“
  (die App fügt beides zusammen). Ein Konto ohne das Recht sieht „Abwesend“
  und kann selbst nur „Abwesend“ eintragen.
- Löscht jemand den neutralen Eintrag, ist auch die Krank-Zeit weg; beim
  nächsten Speichern durch ein berechtigtes Konto verschwindet sie auch aus
  der Personalakte.
- Krankmeldungen aus der Mitarbeiter-App liegen in `krankmeldungen/{id}`
  statt in `urlaubsantraege`. Der Mitarbeiter legt die Meldung an und sieht
  seine eigenen; das Büro nur mit dem Recht „Personalakte“.
- Altdaten: Ein berechtigtes Konto zieht beim Öffnen der Mitarbeiter bzw.
  der Anträge um (erst neu schreiben, dann alt entfernen; schlägt ein
  Schritt fehl, bleibt der alte Stand). Bis dahin sehen Büro-Konten alte
  Einträge noch.

Grenzen: Zeiteinträge mit der Tätigkeit „Krank“ (Freitext in der
Zeiterfassung) und Lohn-/Stundenexporte mit Krank-Stunden sind nicht
getrennt; die Lohnauswertung braucht ohnehin das Recht „Personalakte“ in der
App, der Server erzwingt das für Zeiteinträge aber nicht.
