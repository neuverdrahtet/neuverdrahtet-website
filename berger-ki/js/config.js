// neuverdrahtet: Login mit dem Werkora-Konto (Firebase neuverdrahtet-verwaltung),
// Daten in bergerKi/{uid}, KI über den neuverdrahtet-Worker (/berger-ki).
// Zentrale Konfiguration. Ohne firebase.projectId läuft die App im
// Demo-Modus: Daten nur in diesem Browser, kein Login (zum Ausprobieren/Testen).
export const CONFIG = {
  appName: 'Crafturio',
  firebase: {
    apiKey: 'AIzaSyDY9NDdfqbnaxIoNi1SxrCbsppbidd0Sto',
    authDomain: 'neuverdrahtet-verwaltung.firebaseapp.com',
    projectId: 'neuverdrahtet-verwaltung',
    appId: '1:1007747718563:web:fbf274c25ae8cf9ccf0e16',
    storageBucket: 'neuverdrahtet-verwaltung.firebasestorage.app',
  },
  // Eigene Firebase-App neben Werkora (/verwaltung/ auf derselben Domain):
  // getrennte Anmeldung und getrennter Offline-Speicher (Gerätespeicher).
  // Eine bestehende Anmeldung wird beim ersten Start einmalig übernommen.
  firebaseAppName: 'berger-ki',
  // Adresse des Workers (worker/), z.B. https://berger-ki-api.<konto>.workers.dev
  kiApiUrl: '',
  // Alternativ: Worker-Adresse nach dem Login aus einem Firestore-Dokument
  // lesen, z. B. { pfad: 'einstellungen/global', feld: 'aiWorkerUrl', anhang: '/berger-ki' }
  kiApiUrlAusFirestore: { pfad: 'einstellungen/global', feld: 'aiWorkerUrl', anhang: '/berger-ki' },
  // Firestore-Sammlung für die Betriebe (betriebe/{uid}/...)
  firestoreSammlung: 'bergerKi',
  // Alle Admin-/Büro-Konten arbeiten im selben Bestand (bergerKi/gemeinsam),
  // siehe firestore.rules; eigene Altdaten werden beim ersten Start übernommen.
  gemeinsamerBestand: 'gemeinsam',
  // Personalakte getrennt (personal/{id}, nur mit Recht "personal", siehe
  // firestore.rules bkRecht/personalFelder)
  personalGetrennt: true,
  // Öffentliche Angebots-Links (bergerKiLinks/{token}), siehe firestore.rules
  linkSammlung: 'bergerKiLinks',
  // Terminvorschläge per Link (bergerKiTermine/{token}), siehe firestore.rules
  terminSammlung: 'bergerKiTermine',
  // Rechnung online bezahlen per Link (siehe firestore.rules)
  rechnungSammlung: 'bergerKiRechnungen',
  // Kundenportal je Kunde (bergerKiPortale/{token}), siehe firestore.rules
  portalSammlung: 'bergerKiPortale',
  // Kundenzufriedenheit per Link (bergerKiUmfragen/{token}), siehe firestore.rules
  umfrageSammlung: 'bergerKiUmfragen',
  // false: keine Registrierung in der App (nur vorhandene Konten)
  // Werkora: Kunden übernehmen, Angebote übergeben (gleiche Datenbank)
  // team: 'bergerKi' = Mitarbeiter, Plantafel und Zeiten in Berger KI, Werkora nur für Login
  werkora: { aktiv: true, team: 'bergerKi' },
  // Benutzer und Rollen in Berger KI (Werkora-Konten werden beim ersten Login übernommen,
  // bis die Werkora-Anmeldung unter Benutzer & Rollen ausgeschaltet wird)
  eigeneKonten: { konten: 'bergerKiKonten', einladungen: 'bergerKiEinladungen', einstellungen: 'bergerKiEinstellungen' },
  // Lexware über den Werkora-Lexware-Worker (Adresse/App-Secret aus den Werkora-Einstellungen)
  lexware: { pfad: 'einstellungen/global', urlFeld: 'lexofficeWorkerUrl', secretFeld: 'lexofficeAppSecret' },
  registrierungOffen: false,
  // false: "Konto löschen" entfernt nur die Daten dieser App, nicht das Login
  kontoLoeschbar: false,
  loginHinweis: 'Mit deinem Konto anmelden. Neu im Team? Den Einladungslink vom Büro öffnen.',
  // Rechtliches (Links im Profil und auf dem Login-Bildschirm)
  impressumUrl: '/impressum.html',
  datenschutzUrl: '/datenschutz.html',
  supportEmail: '',
};

// Für lokale Tests: ?api=<url> überschreibt die Worker-Adresse (nur Demo-Modus).
const param = new URLSearchParams(globalThis.location?.search || '').get('api');
if (param && !CONFIG.firebase.projectId) CONFIG.kiApiUrl = param;

export const DEMO_MODUS = !CONFIG.firebase.projectId;
