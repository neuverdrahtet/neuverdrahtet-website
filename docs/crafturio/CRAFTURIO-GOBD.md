# Crafturio – GoBD (Stand Runde 26b)

> Technischer Stand der Software, **keine Steuerberatung** und **keine
> Zertifizierung**. Ob das Verfahren insgesamt den GoBD genügt, bestätigt nur
> eine unabhängige Prüfung. Crafturio behauptet keine GoBD-Konformität.

## Was die Software erzwingt (serverseitig, in den Datenbankregeln)

| Punkt | Umsetzung | Test |
|---|---|---|
| Lückenlose, fortlaufende Rechnungsnummern | Zähler im Betriebsdokument, Vergabe in einer Transaktion (`mitNummer`) | Werkora-Nebenläufigkeitstest, Unit-Tests |
| Unveränderbarkeit (Festschreibung) | Journal `festschreibung/{nummer}` mit Inhalt und SHA-256. Nur anlegen. Kernfelder der Rechnung im Projekt gesperrt | R118–R121 |
| Korrektur nur per Storno oder Gutschrift | Regel: Rechnung ersetzen nur mit Archiv-Eintrag und festgeschriebener Stornorechnung | R120 |
| Keine Löschung von Belegen | Projekte mit Rechnung, Archiv, Abschlag oder Gutschrift nicht löschbar. Journal nie löschbar | R120, R121 |
| Kassenbuch unveränderbar | `kasse/{id}`: nur anlegen | bestehende Tests |
| Zeitpunkt und Urheber | Journal: `am` = Serverzeit, `uid` = angemeldetes Konto | R118 |
| Protokoll der Belegereignisse | Belegjournal `journal/{id}`: erstellt, angenommen, versendet, Teilzahlung, bezahlt, gemahnt, übergeben, Eingangsrechnung gelöscht. Nur anlegen, löschen erst nach 11 Jahren | R122, R123, R127 (Beleg und Journal in einem Schreibvorgang) |

## Was nur die App prüft (nicht erzwungen)

- Abgleich Beleg ↔ Journal mit Feldnamen (Seite „Festschreibung prüfen“).
- Inhalt älterer Abschläge und Gutschriften (Offene Punkte 21).
- Vollständigkeit der Einträge bei neu angelegten Projekten mit Archiv
  (Offene Punkte 22).

## Kernfelder

Gesperrt in den Regeln: `nummer, datum, leistungVon, leistungBis,
positionen, steuersatz, kleinunternehmer, steuerart, abschlaege, betreff`.

Im Journal zusätzlich enthalten: `storno` (Kennzeichen), `gutschrift`,
`bezug`, `grund`, `zahlungszielTage`, `faelligAm`, `skonto`.

Nicht festgeschrieben, weil sie sich bestimmungsgemäß ändern: Zahlung,
Teilzahlungen, Einbehalt, Versand, Mahnungen, Lexware-Verweis, Anhänge.

## Altbestand

Rechnungen von vor Runde 26a haben keinen Journal-Eintrag. Ihre Kernfelder
sperren die Regeln trotzdem schon. Den Eintrag legt das Büro einmal an:
GoBD → „Festschreibung prüfen“ → „… Belege nachträglich festschreiben“.
Der Eintrag bekommt den Vermerk `nachgetragen: true`. Er belegt den Stand
zum Zeitpunkt des Nachtragens, nicht den Stand beim Erstellen.

## Rundung (Runde 26c)

Kaufmännisch auf Cent (`rundeCent`), je Position einmal, die Steuer aus der
Nettosumme des Belegs. Geprüft in `geldrundung.test.mjs`. Grenzfall: Die
Steuer jedes Abschlags ist einzeln gerundet. Decken Abschläge das ganze
Netto, kann die Schlussrechnung −0,01 € ausweisen.

## E-Rechnung (Runde 26d)

Die XML-Daten (XRechnung UBL, ZUGFeRD CII) sind für 11 typische Fälle vom
KoSIT-Validator angenommen (CI). Der Prüfbericht in der App prüft je
Rechnung eine Teilmenge der Regeln und sagt das auch so.

Die fertigen ZUGFeRD-PDFs derselben 11 Fälle entstehen in der CI aus dem
App-Code (`scripts/zugferd-pdf-beispiele.mjs`, Chromium) und werden mit dem
Mustang-Validator geprüft, der veraPDF enthält: PDF/A-3b-Hülle und
eingebettetes XML. Ergebnis am 30.12.2026: 11 von 11 gültig (Mustang-CLI
2.27.0). Das ist eine technische Prüfung mit verbreiteten Werkzeugen,
keine Zertifizierung.

## Datensicherung und Datenzugriff (Runde 27)

- Die tägliche Gesamtsicherung (Firestore-Export) ist vorbereitet, aber noch
  aus. Die Aktivierung braucht den Zugang zu Google Cloud.
- Die Betriebssicherung je Betrieb ist mit Passwort verschlüsselt, einzelne
  Einträge lassen sich wiederherstellen.
- Für den Datenzugriff der Finanzverwaltung (Z3, Datenträgerüberlassung) gibt
  es einen Export mit Beschreibungsdatei nach GDPdU. Ob er für eine konkrete
  Prüfung genügt, klärt das Steuerbüro. Keine Steuerberatung.

## Noch offen (Roadmap)

- 27b Betriebsexport und -wiederherstellung.
