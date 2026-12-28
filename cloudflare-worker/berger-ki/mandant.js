// Mandantentrennung (Crafturio Runde 25b): Der Betrieb eines Kontos steht
// in bergerKiKonten/{uid}.betrieb. Damit auch Firebase Storage ihn prüfen
// kann (storage.rules ohne Cross-Service-Zugriff), überträgt dieser Dienst
// ihn als Custom Claim "betrieb" ins Anmelde-Token. Quelle ist immer das
// Konto-Dokument, nie eine Angabe des anfragenden Geräts.
import { googleToken } from './push.js';

export const BETRIEB_MUSTER = /^b-[A-Za-z0-9_-]{8,40}$/;
/** Wie betriebVon() in firestore.rules: jede andere Angabe = Ursprungsbetrieb. */
export const betriebVon = (b) => (typeof b === 'string' && BETRIEB_MUSTER.test(b) ? b : 'gemeinsam');

const IDENTITY = 'https://www.googleapis.com/auth/identitytoolkit';

/**
 * Gleicht den Claim mit dem Konto ab.
 * nutzer: { uid, betrieb } aus dem geprüften ID-Token.
 * leseKonto(uid) -> Konto-Dokument | null.
 * Ergebnis: { betrieb, geaendert } – bei geaendert muss die App das Token neu holen.
 */
export async function betriebAbgleichen(env, nutzer, { leseKonto, fetchFn = fetch, tokenFn = googleToken } = {}) {
  if (!nutzer?.uid) throw Object.assign(new Error('Nicht angemeldet.'), { status: 401 });
  const konto = await leseKonto(nutzer.uid);
  const soll = betriebVon(konto?.betrieb);
  const ist = betriebVon(nutzer.betrieb);
  // Ursprungsbetrieb braucht keinen Claim; ein veralteter b-Claim wird entfernt.
  const brauchtAenderung = soll !== ist || (soll === 'gemeinsam' && nutzer.betrieb != null && nutzer.betrieb !== '');
  if (!brauchtAenderung) return { betrieb: soll, geaendert: false };
  let sa = null;
  try { sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON || 'null'); } catch { sa = null; }
  if (!sa?.private_key) throw Object.assign(new Error('Betriebszuordnung ist nicht eingerichtet.'), { status: 501 });
  const projekt = sa.project_id || env.FIREBASE_PROJECT_ID;
  const zugang = await tokenFn(sa, fetchFn, IDENTITY);
  const res = await fetchFn(`https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(projekt)}/accounts:update`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${zugang}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ localId: nutzer.uid, customAttributes: JSON.stringify(soll === 'gemeinsam' ? {} : { betrieb: soll }) }),
  });
  if (!res.ok) throw Object.assign(new Error(`Betriebszuordnung fehlgeschlagen (${res.status}).`), { status: 502 });
  return { betrieb: soll, geaendert: true };
}
