// Anmeldung: Firebase Auth (E-Mail + Passwort). Im Demo-Modus ein fester
// lokaler Demo-Nutzer ohne Login.
import { CONFIG, DEMO_MODUS } from './config.js';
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

export async function anmelden(email, passwort) {
  await init();
  try { await authMod.signInWithEmailAndPassword(auth, email, passwort); } catch (e) { throw uebersetze(e); }
}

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
