# Crafturio – Offene Punkte

| Nr. | Punkt | Grund | Status |
|---|---|---|---|
| 1 | Storage je Betrieb | Runde 25b | erledigt (Regeln + Claim); Recht des Dienstkontos für Auth-Konten: **extern prüfen** |
| 2 | Morgen-/Abendlauf für mehrere Betriebe | Runde 35 (Betriebsliste) | offen |
| 3 | Anlegen neuer Betriebe (Plattform) | Runde 35, braucht Admin-SDK | offen |
| 4 | Rechnungen serverseitig festschreiben | Runde 26a | offen |
| 5 | Backup-Export einschalten | braucht GCS-Bucket und IAM im Google-Cloud-Projekt | **externe Prüfung / Freigabe** |
| 6 | KoSIT-Validator | braucht Validator-Download (Java) | offen |
| 7 | GoBD, Recht, Datenschutz | nur extern bestätigbar, keine Rechts- oder Steuerberatung | **externe Prüfung** |
| 8 | 10 Ausbaustufen Arbeitsanleitungen | zurückgestellt bis nach P0 | offen |
| 9 | Browser-E2E ins Repo und in CI | Runde 37a | offen |
| 10 | Einkaufspreise serverseitig sperren | EK steht in Artikeln, Preisen und Positionen; braucht getrennte Dokumente | offen |
| 11 | Export serverseitig sperren | Export läuft im Browser aus lesbaren Daten; braucht Export über den Worker | offen |
| 12 | Abwesenheitsart „krank“ für alle Büro-Konten sichtbar | Plantafel braucht die Abwesenheit, nicht den Grund | offen |
| 13 | Benutzer-Seite im Browser-Test | nur mit echten Konten erreichbar, nicht im Demo-Modus | offen |
| 14 | Auf allen Geräten abmelden (Tokens widerrufen) | braucht Firebase-Admin-Rechte für das Worker-Dienstkonto (wie Punkt Custom Claims) | offen, extern |
| 15 | 2FA-Pflicht auch für Dateien (Storage) | Storage-Regeln lesen kein Firestore; Lösung über Custom Claim `mfa` aus dem Worker | offen |
| 16 | Protokoll ist clientseitig geschrieben | Einträge sind unveränderlich, aber ein manipulierter Client kann Einträge weglassen; serverseitiges Protokoll braucht Worker/Cloud Functions | offen, bekannt |
| 17 | Automatische Abmeldung ist eine App-Funktion | Ein Firebase-Token bleibt bis zu 1 Std. gültig; serverseitig nicht erzwungen | bekannt |

