// E-Mail-Versand über Gmail (Google-Konto des Betriebs). Nutzt die
// Google-Verbindung von Werkora mit, wenn sie im selben Browser besteht
// (gleiche Adresse, Token in localStorage); sonst einmal „Mit Google
// verbinden“ (Popup) mit der Client-ID aus den Werkora-Einstellungen bzw.
// CONFIG.googleClientId. Im Demo-Modus mit ?anbindung=demo wird nur
// protokolliert (localStorage kk-demo-mail).
import { CONFIG, DEMO_MODUS } from './config.js';
import { werkora } from './anbindung.js';
import { mimeNachricht, base64url } from './versand.js';
import { verbindung } from './verbindungen.js';
import { ki } from './ki.js';
import { googleDauer, BEREICHE } from './googledauer.js';

// Dauerhafte Verbindung über den Server (googledauer.js); ohne Einrichtung
// am Server bleibt es beim Google-Fenster je Stunde.
export const dauer = googleDauer({ api: ki.google });

const DEMO = DEMO_MODUS && new URLSearchParams(globalThis.location?.search || '').get('anbindung') === 'demo';
const SCOPE = 'https://www.googleapis.com/auth/gmail.send';
// Postfach: lesen, als gelesen markieren (gmail.modify enthält Lesen)
const SCOPE_POSTFACH = 'https://www.googleapis.com/auth/gmail.modify';
const EIGEN = 'kk-google-token';
const API = 'https://gmail.googleapis.com/gmail/v1/users/me';

const kannLesen = (scope = '') => /gmail\.(modify|readonly)|mail\.google\.com/.test(scope);
const kannSenden = (scope = '') => /gmail\.(send|modify|compose)|mail\.google\.com/.test(scope);

/** Gültiges Token; mit lesen nur eines, das auch das Postfach lesen darf. */
function gespeicherterToken({ lesen = false } = {}) {
  const ls = globalThis.localStorage;
  if (!ls) return null;
  // Werkora-Verbindung (falls vorhanden und mit passender Berechtigung)
  const w = ls.getItem('nv-google-token');
  const wScope = ls.getItem('nv-google-token-scope') || '';
  if (w && Number(ls.getItem('nv-google-token-exp') || 0) > Date.now() + 60000 && (lesen ? kannLesen(wScope) : kannSenden(wScope))) return w;
  try {
    const e = JSON.parse(ls.getItem(EIGEN) || 'null');
    // ältere Einträge ohne scope stammen vom reinen Versand
    if (e?.token && e.ablauf > Date.now() + 60000 && (!lesen || kannLesen(e.scope))) return e.token;
  } catch { /* kaputt = keiner */ }
  return null;
}

// Demo (?anbindung=demo): Postfach aus localStorage kk-demo-postfach (Gmail-Format)
const demoPost = () => JSON.parse(localStorage.getItem('kk-demo-postfach') || '[]');
const demoPostSchreiben = (l) => localStorage.setItem('kk-demo-postfach', JSON.stringify(l));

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
  get verfuegbar() { return DEMO || !!gespeicherterToken() || !!clientId || !!verbindung('googleClientId') || !!CONFIG.googleClientId || werkora.verfuegbar; },
  /** Ob jetzt ohne Rückfrage gesendet werden kann. */
  bereit() { return DEMO || !!gespeicherterToken(); },
  /** Vorbereiten (vor einem Klick aufrufen, damit das Popup nicht blockiert wird). */
  async vorbereiten() {
    if (DEMO || gespeicherterToken()) return true;
    if (!clientId) clientId = verbindung('googleClientId') || CONFIG.googleClientId || (werkora.verfuegbar ? (await werkora.einstellungen())?.googleClientId : '') || '';
    if (!clientId) return false;
    await ladeGis();
    return true;
  },
  /** Client-ID für die Google-Anmeldung (lädt GIS); '' wenn keine eingerichtet ist. */
  async googleClientId() {
    if (DEMO) return 'demo';
    if (!clientId) clientId = verbindung('googleClientId') || CONFIG.googleClientId || (werkora.verfuegbar ? (await werkora.einstellungen())?.googleClientId : '') || '';
    if (clientId) await ladeGis();
    return clientId;
  },
  /** Fragt das Google-Konto nach der Sendeberechtigung (nur nach einem Klick). */
  async verbinden({ lesen = false } = {}) {
    if (DEMO || gespeicherterToken({ lesen })) return true;
    if (dauer.an() && await dauer.erneuern() && gespeicherterToken({ lesen })) return true;
    return mail.verbindenFenster({ lesen });
  },
  /** Google-Fenster für eine Stunden-Freigabe (nur nach einem Klick). */
  verbindenFenster({ lesen = false } = {}) {
    if (!clientId || !globalThis.google?.accounts?.oauth2) return Promise.reject(new Error('Google ist noch nicht eingerichtet: In Werkora unter Einstellungen die Google-Client-ID eintragen.'));
    return new Promise((resolve, reject) => {
      const c = globalThis.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: lesen ? `${SCOPE} ${SCOPE_POSTFACH}` : SCOPE,
        callback: (r) => {
          if (r.error) { reject(new Error(r.error_description || r.error)); return; }
          if (lesen && !kannLesen(r.scope || '')) { reject(new Error('Ohne Zugriff auf das Postfach geht es nicht – bitte bei Google den Haken für Gmail setzen.')); return; }
          localStorage.setItem(EIGEN, JSON.stringify({ token: r.access_token, scope: r.scope || SCOPE, ablauf: Date.now() + (Number(r.expires_in) || 3600) * 1000 - 30000 }));
          resolve(true);
        },
        error_callback: (e) => reject(new Error(e?.message || 'Google-Anmeldung abgebrochen.')),
      });
      c.requestAccessToken({ prompt: '' });
    });
  },
  /**
   * Dauerhaft verbinden: Google-Fenster (Code-Modell) mit der Client-ID des
   * Servers; der Server behält die Dauer-Freigabe. clientId vorher mit
   * dauerStatus() holen und GIS laden (Klick darf nicht warten).
   */
  dauerhaftVerbinden(clientId) {
    if (!clientId || !globalThis.google?.accounts?.oauth2?.initCodeClient) return Promise.reject(new Error('Google-Anmeldung ist noch nicht geladen – bitte kurz warten und erneut tippen.'));
    return new Promise((resolve, reject) => {
      const c = globalThis.google.accounts.oauth2.initCodeClient({
        client_id: clientId,
        scope: BEREICHE.join(' '),
        ux_mode: 'popup',
        callback: (r) => {
          if (r.error) { reject(new Error(r.error_description || r.error)); return; }
          dauer.verbinden(r.code).then(resolve, reject);
        },
        error_callback: (e) => reject(new Error(e?.message || 'Google-Anmeldung abgebrochen.')),
      });
      c.requestCode();
    });
  },
  /** Stand der Dauer-Verbindung beim Server; null = am Server nicht eingerichtet. */
  async dauerStatus() {
    if (DEMO) return null;
    try {
      const s = await ki.google.status();
      if (s?.clientId) await ladeGis().catch(() => {});
      if (!s?.verbunden) localStorage.removeItem('kk-google-dauer');
      return s;
    } catch { return null; }
  },
  /** Sendet eine E-Mail mit Anhängen [{ name, mime, blob }]. Liefert die Gmail-ID. */
  async sende({ an, betreff, text, html = '', anhaenge = [], antwortAn = '', threadId = '', antwortAuf = '' }) {
    const teile = await Promise.all(anhaenge.map(async (a) => ({ name: a.name, mime: a.mime, bytes: new Uint8Array(await a.blob.arrayBuffer()) })));
    const roh = mimeNachricht({ an, betreff, text, html, anhaenge: teile, antwortAn, antwortAuf });
    if (DEMO) {
      const log = JSON.parse(localStorage.getItem('kk-demo-mail') || '[]');
      log.push({ an, betreff, text, ...(html ? { html } : {}), anhaenge: teile.map((t) => `${t.name} (${t.bytes.length} B)`), groesse: roh.length, ...(threadId ? { threadId, antwortAuf } : {}) });
      localStorage.setItem('kk-demo-mail', JSON.stringify(log));
      return `demo-${log.length}`;
    }
    await dauer.sicher();
    const senden = (token) => fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw: base64url(roh), ...(threadId ? { threadId } : {}) }),
    });
    const token = gespeicherterToken();
    if (!token) throw Object.assign(new Error('Google-Verbindung fehlt – bitte „Mit Google verbinden“.'), { code: 'kein-token' });
    let res = await senden(token);
    if (res.status === 401 && dauer.an()) { localStorage.removeItem(EIGEN); if (await dauer.erneuern() && gespeicherterToken()) res = await senden(gespeicherterToken()); }
    if (res.status === 401) { localStorage.removeItem(EIGEN); throw Object.assign(new Error('Google-Sitzung abgelaufen – bitte erneut verbinden.'), { code: 'kein-token' }); }
    if (!res.ok) throw new Error(`E-Mail konnte nicht gesendet werden (${res.status}): ${(await res.text().catch(() => '')).slice(0, 160)}`);
    return (await res.json()).id;
  },

  // --- Postfach -----------------------------------------------------------
  /** Ob das Postfach ohne Rückfrage gelesen werden kann. */
  postfachBereit() { return DEMO || !!gespeicherterToken({ lesen: true }); },

  async api(pfad, { methode = 'GET', body } = {}) {
    await dauer.sicher();
    const token = gespeicherterToken({ lesen: true });
    if (!token) throw Object.assign(new Error('Postfach nicht verbunden – bitte „Mit Google verbinden“.'), { code: 'kein-token' });
    const holen = (t) => fetch(`${API}${pfad}`, {
      method: methode,
      headers: { Authorization: `Bearer ${t}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    let res = await holen(token);
    if (res.status === 401 && dauer.an()) { localStorage.removeItem(EIGEN); if (await dauer.erneuern() && gespeicherterToken({ lesen: true })) res = await holen(gespeicherterToken({ lesen: true })); }
    if (res.status === 401) { localStorage.removeItem(EIGEN); throw Object.assign(new Error('Google-Sitzung abgelaufen – bitte erneut verbinden.'), { code: 'kein-token' }); }
    if (res.status === 403) throw Object.assign(new Error('Google erlaubt den Zugriff auf das Postfach nicht. In der Google Cloud Console muss die Gmail-API aktiviert und der Bereich „gmail.modify“ freigegeben sein.'), { code: 'verboten' });
    if (!res.ok) throw new Error(`Gmail antwortet mit ${res.status}: ${(await res.text().catch(() => '')).slice(0, 160)}`);
    return res.status === 204 ? null : res.json();
  },

  /** Nachrichten (Metadaten) zu einer Gmail-Suche; { nachrichten, weiter }. */
  async liste({ q = 'in:inbox', weiter = '', max = 25 } = {}) {
    if (DEMO) {
      const alle = demoPost().filter((n) => demoPasst(n, q)).sort((a, b) => Number(b.internalDate) - Number(a.internalDate));
      const ab = Number(weiter) || 0;
      return { nachrichten: alle.slice(ab, ab + max), weiter: ab + max < alle.length ? String(ab + max) : '' };
    }
    const r = await this.api(`/messages?maxResults=${max}&q=${encodeURIComponent(q)}${weiter ? `&pageToken=${encodeURIComponent(weiter)}` : ''}`);
    const ids = (r.messages || []).map((m) => m.id);
    const kopf = ['From', 'To', 'Subject', 'Date'].map((h) => `&metadataHeaders=${h}`).join('');
    const nachrichten = [];
    // höchstens 5 gleichzeitig (Gmail-Kontingent)
    for (let i = 0; i < ids.length; i += 5) {
      nachrichten.push(...await Promise.all(ids.slice(i, i + 5).map((id) => this.api(`/messages/${id}?format=metadata${kopf}`))));
    }
    return { nachrichten, weiter: r.nextPageToken || '' };
  },

  /** Ganze Nachricht (format=full). */
  async nachricht(id) {
    if (DEMO) { const n = demoPost().find((x) => x.id === id); if (!n) throw new Error('Nachricht nicht gefunden.'); return n; }
    return this.api(`/messages/${encodeURIComponent(id)}?format=full`);
  },

  /** Anhang als base64url-Daten. */
  async anhang(id, anhangId) {
    if (DEMO) return '';
    return (await this.api(`/messages/${encodeURIComponent(id)}/attachments/${encodeURIComponent(anhangId)}`)).data || '';
  },

  /**
   * Signatur des Gmail-Absenders (HTML) aus den Gmail-Einstellungen; '' wenn keine.
   * null, wenn sie nicht gelesen werden kann (Postfach nicht verbunden o. Ä.). 6 Stunden zwischengespeichert.
   */
  async gmailSignatur({ neu = false } = {}) {
    if (DEMO) return localStorage.getItem('kk-demo-signatur');
    const MERK = 'kk-gmail-signatur';
    let alt = null;
    try { alt = JSON.parse(localStorage.getItem(MERK) || 'null'); } catch { alt = null; }
    if (!neu && alt && Date.now() - alt.zeit < 6 * 3600e3) return alt.html;
    if (!gespeicherterToken({ lesen: true })) return alt ? alt.html : null;
    try {
      const r = await this.api('/settings/sendAs');
      const liste = r.sendAs || [];
      const eintrag = liste.find((x) => x.isDefault) || liste.find((x) => x.isPrimary) || liste[0];
      const html = String(eintrag?.signature || '');
      localStorage.setItem(MERK, JSON.stringify({ html, zeit: Date.now() }));
      return html;
    } catch {
      return alt ? alt.html : null;
    }
  },

  /** Anzahl ungelesener Nachrichten im Posteingang. */
  async ungelesen() {
    if (DEMO) return demoPost().filter((n) => (n.labelIds || []).includes('INBOX') && (n.labelIds || []).includes('UNREAD')).length;
    return Number((await this.api('/labels/INBOX')).messagesUnread) || 0;
  },

  async alsGelesen(id) {
    if (DEMO) { demoPostSchreiben(demoPost().map((n) => (n.id === id ? { ...n, labelIds: (n.labelIds || []).filter((l) => l !== 'UNREAD') } : n))); return; }
    await this.api(`/messages/${encodeURIComponent(id)}/modify`, { methode: 'POST', body: { removeLabelIds: ['UNREAD'] } });
  },

  async archivieren(id) {
    if (DEMO) { demoPostSchreiben(demoPost().map((n) => (n.id === id ? { ...n, labelIds: (n.labelIds || []).filter((l) => l !== 'INBOX') } : n))); return; }
    await this.api(`/messages/${encodeURIComponent(id)}/modify`, { methode: 'POST', body: { removeLabelIds: ['INBOX'] } });
  },
};

/** Grobe Nachbildung der Gmail-Suche für den Demo-Modus. */
function demoPasst(n, q) {
  // Demo: Klammer-Gruppen, Ausschlüsse und Zeitraum der Gmail-Suche nicht nachbilden
  q = String(q).replace(/\([^)]*\)/g, ' ').replace(/(^|\s)-\S+/g, ' ').replace(/newer_than:\S+/g, ' ');
  const l = n.labelIds || [];
  const kopf = (name) => ((n.payload?.headers || []).find((h) => h.name.toLowerCase() === name)?.value || '').toLowerCase();
  // {from:a to:a} OR {…}: irgendeine Adresse in Von/An
  if (q.includes('{')) return [...q.toLowerCase().matchAll(/(?:from|to):([^\s}]+)/g)].some(([, a]) => kopf('from').includes(a) || kopf('to').includes(a));
  for (const t of q.toLowerCase().split(/\s+/).filter(Boolean)) {
    if (t === 'in:inbox' && !l.includes('INBOX')) return false;
    else if (t === 'in:sent' && !l.includes('SENT')) return false;
    else if (t === 'is:unread' && !l.includes('UNREAD')) return false;
    else if (t === 'has:attachment' && !JSON.stringify(n.payload || {}).includes('"filename":"') ) return false;
    else if (/^(from|to):/.test(t) && !kopf(t.slice(0, t.indexOf(':'))).includes(t.slice(t.indexOf(':') + 1))) return false;
    else if (t.startsWith('category:')) continue;
    else if (!/^(in|is|has|from|to):/.test(t) && !`${kopf('subject')} ${kopf('from')} ${n.snippet || ''}`.toLowerCase().includes(t)) return false;
  }
  return true;
}
