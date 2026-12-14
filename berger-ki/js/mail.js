// E-Mail-Versand über Gmail (Google-Konto des Betriebs). Nutzt die
// Google-Verbindung von Werkora mit, wenn sie im selben Browser besteht
// (gleiche Adresse, Token in localStorage); sonst einmal „Mit Google
// verbinden“ (Popup) mit der Client-ID aus den Werkora-Einstellungen bzw.
// CONFIG.googleClientId. Im Demo-Modus mit ?anbindung=demo wird nur
// protokolliert (localStorage kk-demo-mail).
import { CONFIG, DEMO_MODUS } from './config.js';
import { werkora } from './anbindung.js';
import { mimeNachricht, base64url } from './versand.js';

const DEMO = DEMO_MODUS && new URLSearchParams(globalThis.location?.search || '').get('anbindung') === 'demo';
const SCOPE = 'https://www.googleapis.com/auth/gmail.send';
const EIGEN = 'kk-google-token';

function gespeicherterToken() {
  const ls = globalThis.localStorage;
  if (!ls) return null;
  // Werkora-Verbindung (falls vorhanden und mit Sendeberechtigung)
  const w = ls.getItem('nv-google-token');
  if (w && Number(ls.getItem('nv-google-token-exp') || 0) > Date.now() + 60000 && (ls.getItem('nv-google-token-scope') || '').includes('gmail.send')) return w;
  try {
    const e = JSON.parse(ls.getItem(EIGEN) || 'null');
    if (e?.token && e.ablauf > Date.now() + 60000) return e.token;
  } catch { /* kaputt = keiner */ }
  return null;
}

let clientId = null;
let gisLaden = null;
function ladeGis() {
  if (globalThis.google?.accounts?.oauth2) return Promise.resolve();
  gisLaden ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = resolve;
    s.onerror = () => { gisLaden = null; reject(new Error('Google-Anmeldung konnte nicht geladen werden.')); };
    document.head.appendChild(s);
  });
  return gisLaden;
}

export const mail = {
  /** Ob Versand grundsätzlich möglich ist (Demo, Token oder Client-ID). */
  get verfuegbar() { return DEMO || !!gespeicherterToken() || !!clientId || !!CONFIG.googleClientId || werkora.verfuegbar; },
  /** Ob jetzt ohne Rückfrage gesendet werden kann. */
  bereit() { return DEMO || !!gespeicherterToken(); },
  /** Vorbereiten (vor einem Klick aufrufen, damit das Popup nicht blockiert wird). */
  async vorbereiten() {
    if (DEMO || gespeicherterToken()) return true;
    if (!clientId) clientId = CONFIG.googleClientId || (werkora.verfuegbar ? (await werkora.einstellungen())?.googleClientId : '') || '';
    if (!clientId) return false;
    await ladeGis();
    return true;
  },
  /** Fragt das Google-Konto nach der Sendeberechtigung (nur nach einem Klick). */
  verbinden() {
    if (DEMO || gespeicherterToken()) return Promise.resolve(true);
    if (!clientId || !globalThis.google?.accounts?.oauth2) return Promise.reject(new Error('Google ist noch nicht eingerichtet: In Werkora unter Einstellungen die Google-Client-ID eintragen.'));
    return new Promise((resolve, reject) => {
      const c = globalThis.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: SCOPE,
        callback: (r) => {
          if (r.error) { reject(new Error(r.error_description || r.error)); return; }
          localStorage.setItem(EIGEN, JSON.stringify({ token: r.access_token, ablauf: Date.now() + (Number(r.expires_in) || 3600) * 1000 - 30000 }));
          resolve(true);
        },
        error_callback: (e) => reject(new Error(e?.message || 'Google-Anmeldung abgebrochen.')),
      });
      c.requestAccessToken({ prompt: '' });
    });
  },
  /** Sendet eine E-Mail mit Anhängen [{ name, mime, blob }]. Liefert die Gmail-ID. */
  async sende({ an, betreff, text, anhaenge = [], antwortAn = '' }) {
    const teile = await Promise.all(anhaenge.map(async (a) => ({ name: a.name, mime: a.mime, bytes: new Uint8Array(await a.blob.arrayBuffer()) })));
    const roh = mimeNachricht({ an, betreff, text, anhaenge: teile, antwortAn });
    if (DEMO) {
      const log = JSON.parse(localStorage.getItem('kk-demo-mail') || '[]');
      log.push({ an, betreff, text, anhaenge: teile.map((t) => `${t.name} (${t.bytes.length} B)`), groesse: roh.length });
      localStorage.setItem('kk-demo-mail', JSON.stringify(log));
      return `demo-${log.length}`;
    }
    const token = gespeicherterToken();
    if (!token) throw Object.assign(new Error('Google-Verbindung fehlt – bitte „Mit Google verbinden“.'), { code: 'kein-token' });
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw: base64url(roh) }),
    });
    if (res.status === 401) { localStorage.removeItem(EIGEN); throw Object.assign(new Error('Google-Sitzung abgelaufen – bitte erneut verbinden.'), { code: 'kein-token' }); }
    if (!res.ok) throw new Error(`E-Mail konnte nicht gesendet werden (${res.status}): ${(await res.text().catch(() => '')).slice(0, 160)}`);
    return (await res.json()).id;
  },
};
