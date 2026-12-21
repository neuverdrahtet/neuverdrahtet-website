// Zwei-Faktor-Anmeldung (TOTP, Authenticator-App): Hilfen ohne Firebase,
// damit sie sich testen lassen. Die Aufrufe selbst stehen in auth.js.

/** Fehlermeldungen von Firebase rund um den zweiten Faktor. */
export const ZWEI_FAKTOR_FEHLER = {
  'auth/invalid-verification-code': 'Der Code ist falsch oder abgelaufen. Bitte den aktuellen Code aus der App eingeben.',
  'auth/code-expired': 'Der Code ist abgelaufen. Bitte den aktuellen Code aus der App eingeben.',
  'auth/totp-challenge-timeout': 'Die Anmeldung hat zu lange gedauert – bitte E-Mail und Passwort erneut eingeben.',
  'auth/missing-multi-factor-session': 'Die Anmeldung ist abgelaufen – bitte E-Mail und Passwort erneut eingeben.',
  'auth/invalid-multi-factor-session': 'Die Anmeldung ist abgelaufen – bitte E-Mail und Passwort erneut eingeben.',
  'auth/second-factor-already-in-use': 'Die Zwei-Faktor-Anmeldung ist für dieses Konto schon aktiv.',
  'auth/maximum-second-factor-count-exceeded': 'Es sind schon zu viele zweite Faktoren eingerichtet.',
  'auth/unverified-email': 'Bitte zuerst deine E-Mail-Adresse bestätigen.',
  'auth/operation-not-allowed': 'Die Zwei-Faktor-Anmeldung ist im Firebase-Projekt noch nicht eingeschaltet (Firebase-Konsole › Authentication › Sign-in method › Multi-factor authentication › TOTP).',
  'auth/admin-restricted-operation': 'Die Zwei-Faktor-Anmeldung ist im Firebase-Projekt noch nicht eingeschaltet (Firebase-Konsole › Authentication › Sign-in method › Multi-factor authentication › TOTP).',
};

/** Den TOTP-Faktor aus den Hinweisen der Anmeldung holen (oder null). */
export const totpHinweis = (hints, factorId = 'totp') => (hints || []).find((h) => h?.factorId === factorId) || null;

/** Angaben zu einem eingerichteten Faktor für die Anzeige. */
export const faktorInfo = (f) => ({ uid: String(f.uid || ''), name: String(f.displayName || 'Authenticator-App'), seit: String(f.enrollmentTime || '') });

/** Schlüssel zum Abtippen in 4er-Gruppen. */
export const schluesselGruppen = (s) => String(s || '').replace(/\s/g, '').replace(/(.{4})(?=.)/g, '$1 ');
