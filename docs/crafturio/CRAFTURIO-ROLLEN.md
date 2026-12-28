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
| Personalakte | Steuer-ID, Steuerklasse, Krankenkasse, SV-Nr., IBAN, Lohn, Lohnart, Geburtsdatum, Adresse, Notfallkontakt, Notizen, Schwerbehinderung, Mutterschutz, Eltern-/Pflegezeiten, Gespräche, Zeugnisse, Entgeltfortzahlung | **ja** (`personal/{id}`) |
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
Technisch kann ein Büro-Konto die Daten aber weiter lesen. Echte Sperren
für Einkaufspreise und Export brauchen getrennte Dokumente bzw. einen
serverseitigen Export (offen, siehe `CRAFTURIO-OFFENE-PUNKTE.md`).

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
sie. Darin kann die Art „krank“ stehen – offen, siehe Offene Punkte.
