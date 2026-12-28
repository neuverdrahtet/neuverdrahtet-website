# Crafturio – Rechtswerte

Stand: 28.12.2026 (Runde 37). Diese Tabelle wird aus dem zentralen
Rechtsregelwerk `app/js/rechtsregeln.js` (`RECHTSREGELN`) erzeugt. Die Werte
selbst stehen nur in den Fachmodulen; `tests/rechtsregeln.test.mjs` prüft, dass
Regelwerk und Module übereinstimmen. In der App: Einstellungen › Rechtsstand
(mit Fälligkeit der nächsten Prüfung).

**Keine Rechts- oder Steuerberatung.** Die Übersicht ersetzt keine Prüfung im
Einzelfall. Werte, die nicht aus einer prüfbaren Quelle bestätigt werden konnten,
sind bewusst nicht eingetragen.

| Bereich | Regel | Wert in der App | Quelle | gilt ab | geprüft am | Änderung | Modul |
|---|---|---|---|---|---|---|---|
| Forderungen | Basiszinssatz | 1,27 % (ab 2025-07-01) | § 247 BGB, Bekanntgabe der Deutschen Bundesbank | 2025-07-01 | 2025-07-01 | halbjaehrlich | forderung.js (BASISZINS) |
| Forderungen | Verzugszins Verbraucher | Basiszins + 5 Prozentpunkte | § 288 Abs. 1 BGB | 2002-01-01 | 2026-12-28 | gesetz | logik.js (verzugszinssatz), forderung.js |
| Forderungen | Verzugszins Unternehmen | Basiszins + 9 Prozentpunkte | § 288 Abs. 2 BGB | 2014-07-29 | 2026-12-28 | gesetz | logik.js (verzugszinssatz), forderung.js |
| Forderungen | Verzugspauschale gegenüber Unternehmen | 40 € | § 288 Abs. 5 BGB | 2014-07-29 | 2026-12-28 | gesetz | logik.js (vorschlagMahngebuehr), forderung.js |
| Umsatzsteuer | Nullsteuersatz Photovoltaik | 0 % | § 12 Abs. 3 UStG | 2023-01-01 | 2026-12-28 | gesetz | logik.js (STEUERARTEN, steuerHinweis) |
| Umsatzsteuer | Steuerschuldnerschaft bei Bauleistungen | Leistungsempfänger schuldet die USt | § 13b Abs. 2 Nr. 4, Abs. 5 UStG | 2014-10-01 | 2026-12-28 | gesetz | logik.js (STEUERARTEN), erechnung.js |
| Umsatzsteuer | Kleinunternehmerregelung | Vorjahr ≤ 25.000 €, laufendes Jahr ≤ 100.000 € (netto) | § 19 UStG (Fassung ab 01.01.2025) | 2025-01-01 | 2026-12-28 | gesetz | Einstellungen (Häkchen), logik.js |
| Umsatzsteuer | E-Rechnung zwischen Unternehmen (B2B) | Empfang ab 2025 Pflicht; Ausstellung ab 2027 (Umsatz > 800.000 €) bzw. 2028 | § 14 UStG (Wachstumschancengesetz) | 2025-01-01 | 2026-12-28 | gesetz | erechnung.js, erechnung-lesen.js |
| Abschreibung | Geringwertige Wirtschaftsgüter | bis 800 € netto sofort | § 6 Abs. 2 EStG | 2018-01-01 | 2026-12-28 | gesetz | afa.js (GWG_GRENZE) |
| Abschreibung | Sammelposten | 250–1000 € über 5 Jahre | § 6 Abs. 2a EStG | 2018-01-01 | 2026-12-28 | gesetz | afa.js (SAMMEL_VON, SAMMEL_BIS) |
| Aufbewahrung | Aufbewahrung Rechnungen und Buchungsbelege | 8 Jahre | § 147 Abs. 3 AO, § 14b UStG (Viertes Bürokratieentlastungsgesetz) | 2025-01-01 | 2026-12-28 | gesetz | loeschfristen.js (AUFBEWAHRUNG) |
| Aufbewahrung | Aufbewahrung Geschäftsbriefe und Angebote | 6 Jahre | § 147 Abs. 3 AO, § 257 HGB | 1977-01-01 | 2026-12-28 | gesetz | loeschfristen.js (AUFBEWAHRUNG) |
| Reisekosten | Verpflegungspauschalen Inland | 14 € (> 8 Std.) / 28 € (24 Std.) | § 9 Abs. 4a EStG | 2020-01-01 | 2026-12-28 | jaehrlich | verpflegung.js (VP_STANDARD) |
| Kunden | Steuerermäßigung Handwerkerleistungen | 20 % der Arbeitskosten, höchstens 6.000 € Arbeitskosten im Jahr | § 35a Abs. 3 EStG | 2009-01-01 | 2026-12-28 | gesetz | paragraph35a.js (P35A_SATZ, P35A_MAX) |
| Steuern | Bauabzugsteuer | 15 % ohne Freistellungsbescheinigung | §§ 48 ff. EStG | 2002-01-01 | 2026-12-28 | gesetz | bauabzug.js (BA_SATZ) |
| Lohn | Dienstwagen Elektro (0,25-%-Regel) | Listenpreis bis 70.000 €, ab Anschaffung 01.07.2025 bis 100.000 € | § 6 Abs. 1 Nr. 4 EStG | 2025-07-01 | 2026-12-28 | gesetz | dienstwagen.js (dwSatz) |

## Offene Prüfungen

| Wert | Was fehlt | Status |
|---|---|---|
| Basiszinssatz ab 01.01.2026 | Die feste Tabelle endet mit dem Wert ab 01.07.2025 (1,27 %). Der Rechtsstand meldet ihn als **fällig**. Neue Werte der Bundesbank in den Einstellungen (Forderungsaufstellung) nachtragen oder in `forderung.js` ergänzen – nur mit Quelle | GELB (OFFENE-PUNKTE #33) |
| Normbezeichnungen der Prüftechnik | DIN VDE 0100-600, DIN VDE 0105-100, DIN EN 50699 / VDE 0702 gegenprüfen | GELB (#35) |
| Kündigungstexte § 648/§ 648a BGB, § 8 VOB/B | Gegenlesen durch Fachanwalt | GELB (#47) |

## Neue Rechtswerte einpflegen

1. Wert im Fachmodul ändern (z. B. `forderung.js` → `BASISZINS`).
2. Eintrag in `rechtsregeln.js` anpassen: `gueltigAb`, `geprueftAm`, `quelle`.
3. `npm test` (rechtsregeln.test.mjs muss grün sein), Eintrag im CHANGELOG.
4. Bestehende Rechnungen bleiben unverändert (Festschreibung); neue Werte gelten
   nur für neue Berechnungen.
