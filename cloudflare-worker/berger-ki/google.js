// Dauerhafte Google-Verbindung (Gmail senden/Postfach, Kalender) für Büro-Konten.
//
// Ohne Server gibt Google der App nur eine Freigabe für eine Stunde; danach
// müsste man jedes Mal neu auf „Mit Google verbinden“ klicken. Hier tauscht der
// Server den einmaligen Freigabe-Code (Google Identity Services, Code-Modell,
// redirect_uri "postmessage") gegen ein Dauer-Token (refresh_token) und gibt der
// App bei Bedarf frische Stunden-Tokens. Das Dauer-Token verlässt den Server nie.
//
// Ablage (Sammlung = env.PUSH_SAMMLUNG, ohne Regel in firestore.rules, also
// für alle Apps gesperrt): <Intern>/<bestand>/google/<uid>
//   { refresh (verschlüsselt mit GOOGLE_TOKEN_SCHLUESSEL, sonst Klartext wie
//     beim Stripe-Schlüssel), verschluesselt, scope, email, verbundenAm }
// Je Nutzer eine eigene Verbindung (sein Google-Konto), nur Rolle admin/buero –
// Mitarbeiter-Konten bekommen keinen Zugriff auf Gmail oder Kalender.
//
// env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (Worker-Secret), optional
// GOOGLE_TOKEN_SCHLUESSEL (Worker-Secret, 32 Byte base64), PUSH_SAMMLUNG,
// KONTEN_SAMMLUNG, GEMEINSAMER_BESTAND, GOOGLE_OAUTH_BASIS (nur Tests).
import { firestoreRest } from './push.js';

const fehler = (status, m, code) => Object.assign(new Error(m), { status, ...(code ? { code } : {}) });
// Nur diese Bereiche darf eine Verbindung tragen (wie in der App angefragt)
export const ERLAUBTE_BEREICHE = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/calendar.events',
  'openid', 'email', 'https://www.googleapis.com/auth/userinfo.email',
];
const CODE = /^[\w./~+-]{10,512}$/;

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function schluessel(env) {
  const roh = String(env.GOOGLE_TOKEN_SCHLUESSEL || '').trim();
  if (!roh) return null;
  let bytes;
  try { bytes = unb64(roh); } catch { bytes = null; }
  if (!bytes || bytes.length !== 32) throw fehler(500, 'GOOGLE_TOKEN_SCHLUESSEL muss 32 Byte (base64) lang sein.');
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function verschluessele(env, text) {
  const k = await schluessel(env);
  if (!k) return { refresh: text, verschluesselt: false };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(text));
  return { refresh: `${b64(iv)}.${b64(ct)}`, verschluesselt: true };
}
export async function entschluessele(env, doc) {
  if (!doc?.verschluesselt) return doc?.refresh || '';
  const k = await schluessel(env);
  if (!k) throw fehler(500, 'GOOGLE_TOKEN_SCHLUESSEL fehlt – gespeicherte Google-Verbindung kann nicht gelesen werden.');
  const [iv, ct] = String(doc.refresh).split('.');
  const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, k, unb64(ct));
  return new TextDecoder().decode(klar);
}

/** Bereiche einer Antwort auf die erlaubten beschränken (Leerzeichen-getrennt). */
export const bereiche = (scope) => String(scope || '').split(/\s+/).filter((s) => ERLAUBTE_BEREICHE.includes(s)).join(' ');

export function googleDienst(env, { fetchFn = fetch, kontoFuer = null, jetzt = () => Date.now() } = {}) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return null;
  const db = firestoreRest(env, { fetchFn });
  if (!db) return null;
  const INTERN = env.PUSH_SAMMLUNG || 'pushIntern';
  const KONTEN = env.KONTEN_SAMMLUNG || 'teamKonten';
  const GEMEINSAM = env.GEMEINSAMER_BESTAND || '';
  const OAUTH = env.GOOGLE_OAUTH_BASIS || 'https://oauth2.googleapis.com';

  const konto = kontoFuer || (async (uid) => {
    const k = await db.get(`${KONTEN}/${uid}`);
    if (k?.betrieb) return { bestand: k.betrieb, rolle: k.rolle || 'mitarbeiter' };
    return GEMEINSAM ? null : { bestand: uid, rolle: 'admin' };
  });
  async function buero(nutzer) {
    const k = await konto(nutzer.uid);
    if (!k?.bestand || !['admin', 'buero'].includes(k.rolle)) throw fehler(403, 'Die Google-Verbindung gibt es nur für Inhaber und Büro.');
    return k;
  }
  const ablage = (bestand, uid) => `${INTERN}/${bestand}/google/${uid}`;

  async function tokenAnfrage(felder) {
    const r = await fetchFn(`${OAUTH}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, ...felder }).toString(),
    });
    const d = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, d };
  }
  const antwort = (d) => ({ verbunden: true, token: d.access_token, gueltigSek: Math.max(60, Math.min(3600, Number(d.expires_in) || 3600)), scope: bereiche(d.scope) });

  return {
    /** Einmaliger Code aus dem Google-Fenster -> Dauer-Verbindung speichern, erstes Token zurück. */
    async verbinden(nutzer, body) {
      const k = await buero(nutzer);
      const code = String(body?.code || '');
      if (!CODE.test(code)) throw fehler(400, 'Ungültige Antwort von Google.');
      const { ok, d } = await tokenAnfrage({ code, grant_type: 'authorization_code', redirect_uri: 'postmessage' });
      if (!ok || !d.access_token) throw fehler(400, `Google hat die Freigabe abgelehnt${d.error ? ` (${String(d.error).slice(0, 60)})` : ''}.`);
      if (!d.refresh_token) {
        throw fehler(409, 'Google hat keine Dauer-Freigabe geschickt. Bitte unter myaccount.google.com → Sicherheit → Drittanbieter-Zugriff den Zugriff für Crafturio entfernen und erneut dauerhaft verbinden.', 'kein-refresh');
      }
      const scope = bereiche(d.scope);
      await db.setze(ablage(k.bestand, nutzer.uid), {
        ...(await verschluessele(env, d.refresh_token)),
        scope, email: String(nutzer.email || '').slice(0, 200), verbundenAm: new Date(jetzt()).toISOString(),
      });
      return antwort(d);
    },
    /** Frisches Stunden-Token aus der gespeicherten Verbindung (kein Fenster nötig). */
    async token(nutzer) {
      const k = await buero(nutzer);
      const doc = await db.get(ablage(k.bestand, nutzer.uid));
      if (!doc?.refresh) return { verbunden: false };
      const { ok, d } = await tokenAnfrage({ refresh_token: await entschluessele(env, doc), grant_type: 'refresh_token' });
      if (!ok || !d.access_token) {
        // Freigabe bei Google widerrufen oder abgelaufen: Verbindung entfernen
        if (d.error === 'invalid_grant') { await db.loesche(ablage(k.bestand, nutzer.uid)); return { verbunden: false, abgelaufen: true }; }
        throw fehler(502, 'Google antwortet gerade nicht – bitte gleich noch einmal versuchen.');
      }
      return antwort({ ...d, scope: d.scope || doc.scope });
    },
    async status(nutzer) {
      const k = await buero(nutzer);
      const doc = await db.get(ablage(k.bestand, nutzer.uid));
      // clientId: die App muss für das Code-Fenster dieselbe Client-ID nutzen wie der Server
      return doc?.refresh ? { verbunden: true, clientId: env.GOOGLE_CLIENT_ID, scope: doc.scope || '', verbundenAm: doc.verbundenAm || '' } : { verbunden: false, clientId: env.GOOGLE_CLIENT_ID };
    },
    /** Verbindung lösen: bei Google widerrufen und hier löschen. */
    async trennen(nutzer) {
      const k = await buero(nutzer);
      const pfad = ablage(k.bestand, nutzer.uid);
      const doc = await db.get(pfad);
      if (doc?.refresh) {
        try {
          await fetchFn(`${OAUTH}/revoke`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: await entschluessele(env, doc) }).toString() });
        } catch { /* Löschen hier geht trotzdem */ }
      }
      await db.loesche(pfad);
      return { verbunden: false };
    },
  };
}
