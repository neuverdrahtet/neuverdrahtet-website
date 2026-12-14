// Anmeldung: Firebase Auth (E-Mail + Passwort). Im Demo-Modus ein fester
// lokaler Demo-Nutzer ohne Login.
import { CONFIG, DEMO_MODUS } from './config.js';
// Statisch importiert (wie in Werkora): dynamisches import() lieferte in
// Safari auf iOS ein Modul ohne initializeApp.
import { initializeApp, getApps } from '../vendor/firebase/firebase-app.js';
import * as firebaseAuth from '../vendor/firebase/firebase-auth.js';

let firebaseApp = null;
let authMod = null;
let auth = null;

export function app() { return firebaseApp; }

async function init() {
  if (auth || DEMO_MODUS) return;
  authMod = firebaseAuth;
  firebaseApp = getApps()[0] || initializeApp(CONFIG.firebase);
  auth = authMod.getAuth(firebaseApp);
  auth.languageCode = 'de';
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
