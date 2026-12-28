// Anmeldung: Firebase Auth (E-Mail + Passwort). Im Demo-Modus ein fester
// lokaler Demo-Nutzer ohne Login.
import { CONFIG, DEMO_MODUS } from './config.js';
import { ZWEI_FAKTOR_FEHLER, totpHinweis, faktorInfo } from './zweifaktor.js';
// Statisch importiert (wie in Werkora): dynamisches import() lieferte in
// Safari auf iOS ein Modul ohne initializeApp.
import { initializeApp, getApps } from '../vendor/firebase/firebase-app.js';
import * as firebaseAuth from '../vendor/firebase/firebase-auth.js';
import { initializeFirestore, getFirestore, persistentLocalCache, persistentMultipleTabManager, terminate, clearIndexedDbPersistence } from '../vendor/firebase/firebase-firestore.js';

let firebaseApp = null;
let authMod = null;
let auth = null;

export function app() { return firebaseApp; }

async function init() {
  if (auth || DEMO_MODUS) return;
  authMod = firebaseAuth;
  // Eigener App-Name (CONFIG.firebaseAppName): eigene Anmeldung und eigener
  // Gerätespeicher, getrennt von einer anderen App auf derselben Domain mit
  // demselben Firebase-Projekt (z. B. Werkora unter /verwaltung/).
  const name = CONFIG.firebaseAppName || '';
  firebaseApp = name ? (getApps().find((a) => a.name === name) || initializeApp(CONFIG.firebase, name)) : (getApps()[0] || initializeApp(CONFIG.firebase));
  auth = authMod.getAuth(firebaseApp);
  auth.languageCode = 'de';
  // Offline-Modus: Daten zusätzlich im Gerätespeicher (IndexedDB), damit
  // die App auf der Baustelle ohne Netz weiterläuft. Geht das nicht (z. B.
  // privates Fenster), arbeitet Firestore wie bisher nur im Arbeitsspeicher.
  try {
    initializeFirestore(firebaseApp, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (err) { console.warn('Offline-Speicher nicht verfügbar:', err?.message || err); }
}

/** Liefert den angemeldeten Nutzer ({ uid, email }) oder null. */
export async function aktuellerNutzer() {
  if (DEMO_MODUS) {
    // Zum Testen mehrerer Konten im Demo-Modus: ?nutzer=buero
    const n = (new URLSearchParams(globalThis.location?.search || '').get('nutzer') || '').replace(/[^\w-]/g, '').slice(0, 20);
    return n ? { uid: n, email: `${n}@beispiel.de`, demo: true } : { uid: 'demo', email: 'demo@beispiel.de', demo: true };
  }
  await init();
  await auth.authStateReady();
  if (!auth.currentUser) await uebernimmAnmeldung();
  const u = auth.currentUser;
  return u ? { uid: u.uid, email: u.email, verifiziert: u.emailVerified } : null;
}

const FEHLER = {
  'auth/invalid-credential': 'E-Mail oder Passwort ist falsch.',
  'auth/wrong-password': 'E-Mail oder Passwort ist falsch.',
  'auth/user-not-found': 'E-Mail oder Passwort ist falsch.',
  'auth/email-already-in-use': 'Für diese E-Mail gibt es schon ein Konto - bitte anmelden.',
  'auth/weak-password': 'Das Passwort muss mindestens 8 Zeichen haben.',
  'auth/invalid-email': 'Ungültige E-Mail-Adresse.',
  'auth/too-many-requests': 'Zu viele Versuche. Bitte kurz warten.',
  'auth/network-request-failed': 'Keine Internetverbindung.',
  'auth/requires-recent-login': 'Bitte aus Sicherheitsgründen ab- und wieder anmelden und dann erneut versuchen.',
  ...ZWEI_FAKTOR_FEHLER,
};
function uebersetze(err) {
  return new Error(FEHLER[err.code] || err.message || 'Unbekannter Fehler');
}

const UEBERNOMMEN_KEY = 'kk-anmeldung-uebernommen';
/**
 * Einmalig nach der Umstellung auf CONFIG.firebaseAppName: eine bestehende
 * Anmeldung der Standard-App übernehmen, damit sich niemand neu anmelden
 * muss. Danach nie wieder (sonst wäre Abmelden wirkungslos).
 */
async function uebernimmAnmeldung() {
  if (!CONFIG.firebaseAppName || localStorage.getItem(UEBERNOMMEN_KEY)) return;
  localStorage.setItem(UEBERNOMMEN_KEY, new Date().toISOString());
  try {
    const standard = getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(CONFIG.firebase);
    const alt = authMod.getAuth(standard);
    await alt.authStateReady();
    if (alt.currentUser) await authMod.updateCurrentUser(auth, alt.currentUser);
  } catch (err) { console.warn('Anmeldung übernehmen:', err?.message || err); }
}

let mfaResolver = null;

export async function anmelden(email, passwort) {
  await init();
  mfaResolver = null;
  try { await authMod.signInWithEmailAndPassword(auth, email, passwort); } catch (e) {
    if (e.code !== 'auth/multi-factor-auth-required') throw uebersetze(e);
    // Zwei-Faktor-Anmeldung: Passwort stimmt, jetzt fehlt der Code
    const resolver = authMod.getMultiFactorResolver(auth, e);
    if (!totpHinweis(resolver.hints, authMod.TotpMultiFactorGenerator.FACTOR_ID)) {
      throw new Error('Für dieses Konto ist ein zweiter Faktor eingerichtet, die Crafturio nicht unterstützt (z. B. SMS). Bitte auf eine Authenticator-App umstellen.');
    }
    mfaResolver = resolver;
    const err = new Error('Bitte den 6-stelligen Code aus deiner Authenticator-App eingeben.');
    err.code = 'zweiter-faktor';
    throw err;
  }
}

/** Zweiter Schritt der Anmeldung: Code aus der Authenticator-App. */
export async function anmeldenMitCode(code) {
  await init();
  if (!mfaResolver) throw new Error('Die Anmeldung ist abgelaufen – bitte E-Mail und Passwort erneut eingeben.');
  const hinweis = totpHinweis(mfaResolver.hints, authMod.TotpMultiFactorGenerator.FACTOR_ID);
  const c = String(code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(c)) throw new Error('Der Code hat 6 Ziffern.');
  try {
    await mfaResolver.resolveSignIn(authMod.TotpMultiFactorGenerator.assertionForSignIn(hinweis.uid, c));
    mfaResolver = null;
  } catch (e) {
    if (e.code === 'auth/multi-factor-auth-required' || e.code === 'auth/missing-multi-factor-session' || e.code === 'auth/invalid-multi-factor-session') mfaResolver = null;
    throw uebersetze(e);
  }
}

let totpGeheimnis = null;
const user = () => {
  if (!auth?.currentUser) throw new Error('Nicht angemeldet.');
  return auth.currentUser;
};
/** Sicherheitsrelevante Aktion; verlangt Firebase ein frisches Login, Fehler mit code 'neu-anmelden'. */
async function frisch(aktion) {
  try { return await aktion(); } catch (e) {
    if (e.code === 'auth/requires-recent-login') { const err = new Error('Bitte zur Bestätigung dein Passwort eingeben.'); err.code = 'neu-anmelden'; throw err; }
    throw uebersetze(e);
  }
}

/** Zwei-Faktor-Anmeldung (TOTP, Authenticator-App) für das eigene Konto. */
export const zweiFaktor = {
  async status() {
    if (DEMO_MODUS) return { demo: true };
    await init();
    const u = user();
    const faktor = authMod.multiFactor(u).enrolledFactors.find((f) => f.factorId === authMod.TotpMultiFactorGenerator.FACTOR_ID);
    return { email: u.email || '', verifiziert: !!u.emailVerified, faktor: faktor ? faktorInfo(faktor) : null };
  },
  async sendeBestaetigung() { await init(); try { await authMod.sendEmailVerification(user()); } catch (e) { throw uebersetze(e); } },
  async aktualisiere() { await init(); await user().reload(); },
  async erneutAnmelden(passwort) {
    await init();
    const u = user();
    try { await authMod.reauthenticateWithCredential(u, authMod.EmailAuthProvider.credential(u.email, passwort)); } catch (e) { throw uebersetze(e); }
  },
  /** Neues Geheimnis: { schluessel, uri } für QR-Code bzw. Eingabe in der App. */
  async starte(aussteller) {
    await init();
    const u = user();
    totpGeheimnis = await frisch(async () => authMod.TotpMultiFactorGenerator.generateSecret(await authMod.multiFactor(u).getSession()));
    return { schluessel: totpGeheimnis.secretKey, uri: totpGeheimnis.generateQrCodeUrl(u.email || 'Konto', aussteller) };
  },
  async bestaetige(code, name = 'Authenticator-App') {
    await init();
    if (!totpGeheimnis) throw new Error('Bitte die Einrichtung neu starten.');
    const c = String(code || '').replace(/\s/g, '');
    if (!/^\d{6}$/.test(c)) throw new Error('Der Code hat 6 Ziffern.');
    await frisch(() => authMod.multiFactor(user()).enroll(authMod.TotpMultiFactorGenerator.assertionForEnrollment(totpGeheimnis, c), name));
    totpGeheimnis = null;
  },
  async deaktiviere(faktorUid) {
    await init();
    await frisch(() => authMod.multiFactor(user()).unenroll(faktorUid));
  },
};

export async function registrieren(email, passwort) {
  if ((passwort || '').length < 8) throw new Error('Das Passwort muss mindestens 8 Zeichen haben.');
  await init();
  try {
    const cred = await authMod.createUserWithEmailAndPassword(auth, email, passwort);
    authMod.sendEmailVerification(cred.user).catch(() => {});
  } catch (e) { throw uebersetze(e); }
}

export async function passwortVergessen(email) {
  await init();
  try { await authMod.sendPasswordResetEmail(auth, email); } catch (e) { throw uebersetze(e); }
}

export async function abmelden() {
  if (DEMO_MODUS) return;
  await init();
  await authMod.signOut(auth);
  // Firmendaten nicht auf dem Gerät lassen (geteilte Tablets, verlorene Handys)
  try {
    const db = getFirestore(firebaseApp);
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch (err) { console.warn('Gerätespeicher leeren:', err?.message || err); }
}

export async function kontoLoeschen() {
  if (DEMO_MODUS) return;
  await init();
  try { await authMod.deleteUser(auth.currentUser); } catch (e) { throw uebersetze(e); }
}

export async function idToken() {
  if (DEMO_MODUS) return '';
  await init();
  return auth.currentUser ? auth.currentUser.getIdToken() : '';
}

/** Wurde diese Sitzung mit dem zweiten Faktor angemeldet? (Grundlage der 2FA-Pflicht) */
export async function zweiterFaktorAktiv() {
  if (DEMO_MODUS) return false;
  await init();
  if (!auth.currentUser) return false;
  const r = await auth.currentUser.getIdTokenResult();
  return !!r?.signInSecondFactor;
}

/** Betrieb aus dem Anmelde-Token (Custom Claim "betrieb", vom Server gesetzt). */
export async function tokenBetrieb({ neu = false } = {}) {
  if (DEMO_MODUS) return null;
  await init();
  if (!auth.currentUser) return null;
  const r = await auth.currentUser.getIdTokenResult(neu);
  return typeof r?.claims?.betrieb === 'string' ? r.claims.betrieb : null;
}
