// Push-Benachrichtigungen (Web Push nach RFC 8030/8291/8292) ohne fremde
// Bibliotheken: VAPID-Signatur (ES256) und Verschlüsselung (aes128gcm) mit
// WebCrypto. Abos und Schlüssel liegen in Firestore in einer Sammlung, die
// nur der Worker (Service-Account) lesen darf - die App sieht sie nie.
//
// Ablage (Sammlung = env.PUSH_SAMMLUNG, Standard "pushIntern"):
//   <Sammlung>/_schluessel                 VAPID-Schlüsselpaar (einmalig erzeugt)
//   <Sammlung>/<bestand>/abos/<id>          ein Gerät (Endpunkt + Schlüssel, Rolle, Ereignisse)
//   <Sammlung>/<bestand>/gemeldet/<key>     schon gemeldete Kunden-Ereignisse (nur einmal)
//   <Sammlung>/<bestand>/budget/<projekt>   Stundenwächter je Auftrag (Soll/Ist in Minuten, Titel)
//   <Sammlung>/<bestand>/woche/<uid>        Wochenbericht, den die App für Montag ablegt

const enc = new TextEncoder();

export const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function ausB64url(s) {
  const t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
const verbinde = (...teile) => {
  const n = teile.reduce((s, t) => s + t.length, 0);
  const out = new Uint8Array(n);
  let o = 0;
  for (const t of teile) { out.set(t, o); o += t.length; }
  return out;
};

export const EREIGNISSE = {
  meldung: 'Meldungen von der Baustelle',
  kunde: 'Kunde nimmt Angebot an, bucht Termin, bezahlt online oder schreibt im Kundenportal',
  anfrage: 'Neue Anfrage über die Website',
  einplanung: 'Ich wurde für einen Termin eingeplant',
  chat: 'Chat-Nachrichten zu Baustellen',
  aufgabe: 'Mir wurde eine Aufgabe zugewiesen',
  morgen: 'Guten Morgen: kurze Übersicht über den Tag',
  budget: 'Auftrag erreicht 80 % bzw. 100 % der kalkulierten Stunden',
  woche: 'Wochenbericht am Montag: Umsatz, Angebote, offene Rechnungen, Stunden',
  material: 'Mein angefordertes Material ist da',
};
export const BUERO_EREIGNISSE = ['meldung', 'kunde', 'anfrage', 'aufgabe', 'budget', 'woche'];
export const MITARBEITER_EREIGNISSE = ['einplanung', 'chat', 'morgen', 'material'];
const MORGEN_TAGE = 7;
const istTag = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const istBuero = (rolle) => ['admin', 'buero'].includes(rolle);
// Stand der Abos: Abos von vor dem Chat (ohne stand) bekommen Chat-Nachrichten
// mit, Abos von vor den Aufgaben (stand < 3) zugewiesene Aufgaben – bis jemand
// die Auswahl auf dem Gerät neu speichert; ebenso „Material ist da“ (stand < 4).
const ABO_STAND = 4;
const will = (a, ereignis) => (a.ereignisse || []).includes(ereignis)
  || (ereignis === 'chat' && !a.stand) || (ereignis === 'aufgabe' && (Number(a.stand) || 0) < 3)
  || (ereignis === 'material' && (Number(a.stand) || 0) < 4);

// ---------------------------------------------------------------------------
// VAPID und Verschlüsselung
// ---------------------------------------------------------------------------
/** Neues VAPID-Schlüsselpaar: { publicKey (base64url, 65 Byte roh), privateJwk } */
export async function neueVapidSchluessel() {
  const paar = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const roh = await crypto.subtle.exportKey('raw', paar.publicKey);
  const jwk = await crypto.subtle.exportKey('jwk', paar.privateKey);
  return { publicKey: b64url(roh), privateJwk: { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d } };
}

/** Authorization-Kopf (vapid t=…, k=…) für einen Push-Dienst. */
export async function vapidKopf(endpunkt, { publicKey, privateJwk }, kontakt, jetzt = Date.now()) {
  const aud = new URL(endpunkt).origin;
  const kopf = b64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const inhalt = b64url(enc.encode(JSON.stringify({ aud, exp: Math.floor(jetzt / 1000) + 12 * 3600, sub: kontakt })));
  const schluessel = await crypto.subtle.importKey('jwk', { ...privateJwk, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, schluessel, enc.encode(`${kopf}.${inhalt}`));
  return `vapid t=${kopf}.${inhalt}.${b64url(sig)}, k=${publicKey}`;
}

async function hkdf(salt, ikm, info, laenge) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, laenge * 8));
}

/**
 * Nachricht für ein Abo verschlüsseln (RFC 8291, aes128gcm, ein Datensatz).
 * p256dh/auth: base64url aus der Subscription des Browsers.
 */
export async function verschluessele(text, { p256dh, auth }, { salt = crypto.getRandomValues(new Uint8Array(16)), eigenePaar = null } = {}) {
  const uaPublic = ausB64url(p256dh);
  const authSecret = ausB64url(auth);
  const paar = eigenePaar || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', paar.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, paar.privateKey, 256));
  const ikm = await hkdf(authSecret, ecdh, verbinde(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const klar = verbinde(enc.encode(text), new Uint8Array([2]));
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const geheim = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, klar));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return verbinde(salt, rs, new Uint8Array([asPublic.length]), asPublic, geheim);
}

/** Erlaubte Push-Dienste (keine beliebigen Adressen: sonst könnte man den Worker irgendwohin schicken). */
export function endpunktErlaubt(endpunkt, zusatz = '') {
  let u;
  try { u = new URL(endpunkt); } catch { return false; }
  const extra = String(zusatz || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (extra.includes(u.host)) return true;
  if (u.protocol !== 'https:') return false;
  const h = u.hostname;
  return h === 'fcm.googleapis.com' || h === 'web.push.apple.com' || h.endsWith('.push.apple.com')
    || h === 'updates.push.services.mozilla.com' || h.endsWith('.push.services.mozilla.com') || h.endsWith('.notify.windows.com');
}

/** Eine Nachricht an ein Abo schicken. Liefert { ok, status, weg } (weg: Abo gibt es nicht mehr). */
export async function sendePush(abo, nachricht, { vapid, kontakt, fetchFn = fetch, ttl = 86400 }) {
  const body = await verschluessele(JSON.stringify(nachricht), abo);
  const res = await fetchFn(abo.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidKopf(abo.endpoint, vapid, kontakt),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(ttl),
      Urgency: 'high',
    },
    body,
  });
  return { ok: res.ok, status: res.status, weg: res.status === 404 || res.status === 410 };
}

// ---------------------------------------------------------------------------
// Firestore per REST mit Service-Account (oder Emulator)
// ---------------------------------------------------------------------------
function zuFs(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(zuFs) } };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, zuFs(x)])) } };
  return { stringValue: String(v) };
}
function ausFs(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(ausFs);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, ausFs(x)]));
  return null;
}
const dokAus = (d) => Object.fromEntries(Object.entries(d.fields || {}).map(([k, x]) => [k, ausFs(x)]));

const tokenCache = new Map();
const DATASTORE = 'https://www.googleapis.com/auth/datastore';
/** OAuth-Zugriffstoken des Dienstkontos für einen Bereich (scope), mit Cache. */
export async function googleToken(sa, fetchFn, scope = DATASTORE) {
  const gemerkt = tokenCache.get(scope);
  if (gemerkt && gemerkt.email === sa.client_email && gemerkt.ablauf > Date.now() + 60000) return gemerkt.token;
  const jetzt = Math.floor(Date.now() / 1000);
  const kopf = b64url(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const inhalt = b64url(enc.encode(JSON.stringify({ iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: jetzt, exp: jetzt + 3600 })));
  const pem = String(sa.private_key || '').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(`${kopf}.${inhalt}`));
  const res = await fetchFn('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${kopf}.${inhalt}.${b64url(sig)}` }),
  });
  if (!res.ok) throw new Error(`Google-Anmeldung fehlgeschlagen (${res.status})`);
  const d = await res.json();
  tokenCache.set(scope, { email: sa.client_email, token: d.access_token, ablauf: Date.now() + (Number(d.expires_in) || 3600) * 1000 });
  return d.access_token;
}

/**
 * Kleiner Firestore-Zugriff: get, setze (mit nurNeu = nur anlegen, wenn es
 * das Dokument noch nicht gibt), loesche, liste. Pfade wie "a/b/c/d".
 * Mit env.FIRESTORE_EMULATOR_HOST gegen den Emulator (Tests).
 */
export function firestoreRest(env, { fetchFn = fetch } = {}) {
  let sa = null;
  try { sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON || 'null'); } catch { sa = null; }
  const emu = env.FIRESTORE_EMULATOR_HOST || '';
  const projekt = sa?.project_id || env.FIREBASE_PROJECT_ID;
  if (!emu && !sa?.private_key) return null;
  const basis = `${emu ? `http://${emu}` : 'https://firestore.googleapis.com'}/v1/projects/${projekt}/databases/(default)/documents`;
  const kopf = async () => ({ Authorization: `Bearer ${emu ? 'owner' : await googleToken(sa, fetchFn)}`, 'Content-Type': 'application/json' });
  const pfad = (p) => p.split('/').map(encodeURIComponent).join('/');
  return {
    async get(p) {
      const r = await fetchFn(`${basis}/${pfad(p)}`, { headers: await kopf() });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`Firestore ${r.status}`);
      return dokAus(await r.json());
    },
    async setze(p, daten, { nurNeu = false } = {}) {
      const q = nurNeu ? '?currentDocument.exists=false' : '';
      const r = await fetchFn(`${basis}/${pfad(p)}${q}`, { method: 'PATCH', headers: await kopf(), body: JSON.stringify({ fields: zuFs(daten).mapValue.fields }) });
      if (nurNeu && (r.status === 409 || r.status === 400 || r.status === 412)) return false;
      if (!r.ok) throw new Error(`Firestore ${r.status}`);
      return true;
    },
    /** Nur die genannten Felder ändern (updateMask), das Dokument muss es geben. */
    async aendere(p, felder) {
      const maske = Object.keys(felder).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
      const r = await fetchFn(`${basis}/${pfad(p)}?${maske}&currentDocument.exists=true`, { method: 'PATCH', headers: await kopf(), body: JSON.stringify({ fields: zuFs(felder).mapValue.fields }) });
      if (r.status === 404 || r.status === 400 || r.status === 412) return false;
      if (!r.ok) throw new Error(`Firestore ${r.status}`);
      return true;
    },
    /**
     * Zähler atomar erhöhen (legt das Dokument an, wenn es fehlt).
     * felder: { name: zahl }. Gibt die neuen Werte zurück: { name: neu }.
     */
    async erhoehe(p, felder, setzen = {}) {
      const name = `projects/${projekt}/databases/(default)/documents/${p}`;
      const writes = [];
      if (Object.keys(setzen).length) writes.push({ update: { name, fields: zuFs(setzen).mapValue.fields }, updateMask: { fieldPaths: Object.keys(setzen) } });
      writes.push({ transform: { document: name, fieldTransforms: Object.entries(felder).map(([fieldPath, n]) => ({ fieldPath, increment: { integerValue: String(Math.round(n)) } })) } });
      const r = await fetchFn(`${basis}:commit`, { method: 'POST', headers: await kopf(), body: JSON.stringify({ writes }) });
      if (!r.ok) throw new Error(`Firestore ${r.status}`);
      const d = await r.json();
      const ergebnis = d.writeResults?.[writes.length - 1]?.transformResults || [];
      return Object.fromEntries(Object.keys(felder).map((k, i) => [k, Number(ergebnis[i]?.integerValue ?? ergebnis[i]?.doubleValue ?? 0)]));
    },
    async loesche(p) {
      const r = await fetchFn(`${basis}/${pfad(p)}`, { method: 'DELETE', headers: await kopf() });
      if (!r.ok && r.status !== 404) throw new Error(`Firestore ${r.status}`);
    },
    async liste(p) {
      const alle = [];
      let seite = '';
      do {
        const r = await fetchFn(`${basis}/${pfad(p)}?pageSize=300${seite ? `&pageToken=${encodeURIComponent(seite)}` : ''}`, { headers: await kopf() });
        if (r.status === 404) return alle;
        if (!r.ok) throw new Error(`Firestore ${r.status}`);
        const d = await r.json();
        for (const x of d.documents || []) alle.push(dokAus(x));
        seite = d.nextPageToken || '';
      } while (seite && alle.length < 3000);
      return alle;
    },
  };
}

// ---------------------------------------------------------------------------
// Push-Dienst: Abos verwalten, an Empfänger schicken
// ---------------------------------------------------------------------------
async function aboId(endpunkt) {
  return b64url(await crypto.subtle.digest('SHA-256', enc.encode(endpunkt))).slice(0, 32);
}
const kurz = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/**
 * env: PUSH_SAMMLUNG, FIRESTORE_SAMMLUNG, KONTEN_SAMMLUNG, GEMEINSAMER_BESTAND,
 * LINK_SAMMLUNG, TERMIN_SAMMLUNG, PORTAL_SAMMLUNG, ALLOWED_ORIGINS, PUSH_KONTAKT.
 * kontoFuer(uid) -> { bestand, rolle, mitarbeiterId } | null (wer darf in welchen Bestand).
 */
export function pushDienst(env, { fetchFn = fetch, kontoFuer = null, jetzt = () => Date.now() } = {}) {
  const db = firestoreRest(env, { fetchFn });
  if (!db) return null;
  const INTERN = env.PUSH_SAMMLUNG || 'pushIntern';
  const KONTEN = env.KONTEN_SAMMLUNG || 'teamKonten';
  const SAMMLUNG = env.FIRESTORE_SAMMLUNG || 'betriebe';
  const GEMEINSAM = env.GEMEINSAMER_BESTAND || '';
  const kontakt = env.PUSH_KONTAKT || String(env.ALLOWED_ORIGINS || '').split(',')[0]?.trim() || 'mailto:push@example.com';

  // Standard: Konto aus <KONTEN>/{uid}; ohne Konto der eigene Bestand (nur ohne gemeinsamen Bestand)
  const konto = kontoFuer || (async (uid) => {
    const k = await db.get(`${KONTEN}/${uid}`);
    if (k?.betrieb) return { bestand: k.betrieb, rolle: k.rolle || 'mitarbeiter', mitarbeiterId: k.mitarbeiterId || '' };
    return GEMEINSAM ? null : { bestand: uid, rolle: 'admin', mitarbeiterId: '' };
  });

  let vapidCache = null;
  async function vapid() {
    if (vapidCache) return vapidCache;
    let s = await db.get(`${INTERN}/_schluessel`);
    if (!s?.publicKey) {
      const neu = await neueVapidSchluessel();
      await db.setze(`${INTERN}/_schluessel`, { publicKey: neu.publicKey, privateJwk: JSON.stringify(neu.privateJwk), erstelltAm: new Date(jetzt()).toISOString() }, { nurNeu: true });
      s = await db.get(`${INTERN}/_schluessel`);
    }
    vapidCache = { publicKey: s.publicKey, privateJwk: JSON.parse(s.privateJwk) };
    return vapidCache;
  }

  async function mitglied(uid) {
    const k = await konto(uid);
    if (!k?.bestand || !['admin', 'buero', 'mitarbeiter', 'techniker'].includes(k.rolle)) {
      const e = new Error('Kein Zugriff auf Benachrichtigungen.');
      e.status = 403;
      throw e;
    }
    return { ...k, rolle: k.rolle === 'techniker' ? 'mitarbeiter' : k.rolle };
  }

  /** An alle passenden Abos eines Bestands schicken; tote Abos werden entfernt. */
  async function verteile(bestand, filter, nachricht) {
    const abos = (await db.liste(`${INTERN}/${bestand}/abos`)).filter(filter).slice(0, 50);
    const v = await vapid();
    let gesendet = 0;
    await Promise.all(abos.map(async (a) => {
      try {
        const r = await sendePush(a, nachricht, { vapid: v, kontakt, fetchFn });
        if (r.ok) gesendet += 1;
        else if (r.weg) await db.loesche(`${INTERN}/${bestand}/abos/${a.id}`);
      } catch (err) { console.warn('Push:', err?.message || err); }
    }));
    return { gesendet, empfaenger: abos.length };
  }

  const nachrichtAus = ({ titel, text, url = '#/', tag = '' }) => ({ titel: kurz(titel, 80), text: kurz(text, 240), url: /^#\/[\w\-/%.]*$/.test(url) ? url : '#/', tag: kurz(tag, 60) });
  const frisch = (iso, minuten = 30) => { const t = Date.parse(iso || ''); return Number.isFinite(t) && t <= jetzt() + 60000 && t > jetzt() - minuten * 60000; };

  /** Nachricht aus dem Kundenportal (<PORTAL_SAMMLUNG>/{token}/nachrichten/{id}): frisch, nur einmal. */
  async function portalNachricht(token, id) {
    if (!/^[\w-]{6,64}$/.test(id)) return { gesendet: 0 };
    const sammlung = env.PORTAL_SAMMLUNG || 'kundenPortale';
    const [portal, n] = await Promise.all([db.get(`${sammlung}/${token}`), db.get(`${sammlung}/${token}/nachrichten/${id}`)]);
    if (!portal || !n || !frisch(n.am)) return { gesendet: 0 };
    const k = await konto(portal.uid).catch(() => null);
    if (!k?.bestand || !(await einmal(k.bestand, `portal-${id}`))) return { gesendet: 0 };
    const text = [kurz(n.name, 60), kurz(n.text, 120)].filter(Boolean).join(': ');
    const ziel = portal.kundeId ? `#/k/${encodeURIComponent(portal.kundeId)}` : '#/';
    return verteile(k.bestand, (a) => istBuero(a.rolle) && (a.ereignisse || []).includes('kunde'), nachrichtAus({ titel: '💬 Nachricht aus dem Kundenportal', text, url: ziel, tag: `portal-${id.slice(0, 8)}` }));
  }
  /**
   * Chat-Nachricht zu einer Baustelle: an das Büro und an das Team der
   * Baustelle (Team aus dem Baustellenblatt, nicht vom Absender). Mitarbeiter
   * dürfen nur in Baustellen schreiben, denen sie zugeteilt sind. Das Ziel
   * der Benachrichtigung setzt der Server.
   */
  async function chat(nutzer, k, body, n) {
    const pid = String(body?.projektId || '');
    if (!/^[\w-]{1,64}$/.test(pid)) throw Object.assign(new Error('Projekt fehlt.'), { status: 400 });
    const b = await db.get(`${SAMMLUNG}/${k.bestand}/baustellen/${pid}`);
    const team = new Set((Array.isArray(b?.mitarbeiterIds) ? b.mitarbeiterIds : []).map(String));
    if (!istBuero(k.rolle) && !(k.mitarbeiterId && team.has(String(k.mitarbeiterId)))) throw Object.assign(new Error('Nicht für diese Baustelle.'), { status: 403 });
    const p = encodeURIComponent(pid);
    const tag = `chat-${pid.slice(0, 40)}`;
    const [buero, mitarbeiter] = await Promise.all([
      verteile(k.bestand, (a) => istBuero(a.rolle) && a.uid !== nutzer.uid && will(a, 'chat'), { ...n, url: `#/chat/${p}`, tag }),
      team.size ? verteile(k.bestand, (a) => !istBuero(a.rolle) && a.mitarbeiterId && team.has(a.mitarbeiterId) && a.uid !== nutzer.uid && will(a, 'chat'), { ...n, url: `#/b/${p}/chat`, tag }) : { gesendet: 0, empfaenger: 0 },
    ]);
    return { gesendet: buero.gesendet + mitarbeiter.gesendet, empfaenger: buero.empfaenger + mitarbeiter.empfaenger };
  }

  /** Ereignis nur einmal melden (Dokument anlegen, das es noch nicht gibt). */
  const einmal = (bestand, key) => db.setze(`${INTERN}/${bestand}/gemeldet/${key}`, { am: new Date(jetzt()).toISOString() }, { nurNeu: true });

  /** Stundenwächter: höchste erreichte Stufe einmal ans Büro melden (80 % / 100 %). */
  async function budgetPruefen(bestand, w, { ausser = '' } = {}) {
    const soll = Number(w.sollMinuten) || 0;
    if (!(soll > 0)) return { gesendet: 0 };
    const prozent = Math.round(((Number(w.istMinuten) || 0) / soll) * 100);
    const stufe = prozent >= 100 ? 100 : prozent >= 80 ? 80 : 0;
    if (!stufe) return { gesendet: 0 };
    const id = String(w.id).slice(0, 80);
    const neu = await einmal(bestand, `budget-${id}-${stufe}`);
    if (stufe === 100) await einmal(bestand, `budget-${id}-80`).catch(() => false);
    if (!neu) return { gesendet: 0 };
    const std = (m) => String(Math.round((m / 60) * 10) / 10).replace('.', ',');
    const n = stufe === 100
      ? { titel: `⏱ Stunden überschritten: ${kurz(w.titel, 50)}`, text: `${std(w.istMinuten)} von ${std(soll)} kalkulierten Std. (${prozent} %) – Nachtrag oder Nachkalkulation prüfen.` }
      : { titel: `⏱ 80 % der Stunden: ${kurz(w.titel, 50)}`, text: `${std(w.istMinuten)} von ${std(soll)} kalkulierten Std. verbraucht (${prozent} %).` };
    return verteile(bestand, (a) => istBuero(a.rolle) && a.uid !== ausser && (a.ereignisse || []).includes('budget'), nachrichtAus({ ...n, url: `#/p/${encodeURIComponent(id)}`, tag: `budget-${id.slice(0, 40)}` }));
  }

  return {
    async schluessel() { return { publicKey: (await vapid()).publicKey, ereignisse: EREIGNISSE }; },

    async abonniere(nutzer, body) {
      const k = await mitglied(nutzer.uid);
      const s = body?.subscription || {};
      const endpoint = String(s.endpoint || '');
      if (!endpunktErlaubt(endpoint, env.PUSH_TEST_HOSTS) || !s.keys?.p256dh || !s.keys?.auth) throw Object.assign(new Error('Ungültiges Push-Abo.'), { status: 400 });
      const erlaubt = istBuero(k.rolle) ? [...BUERO_EREIGNISSE, ...MITARBEITER_EREIGNISSE] : MITARBEITER_EREIGNISSE;
      const ereignisse = (Array.isArray(body.ereignisse) ? body.ereignisse : erlaubt).filter((e) => erlaubt.includes(e));
      const id = await aboId(endpoint);
      await db.setze(`${INTERN}/${k.bestand}/abos/${id}`, {
        id, uid: nutzer.uid, rolle: k.rolle, mitarbeiterId: k.mitarbeiterId || '', endpoint,
        p256dh: kurz(s.keys.p256dh, 200), auth: kurz(s.keys.auth, 100), ereignisse, geraet: kurz(body.geraet, 80), seit: new Date(jetzt()).toISOString(), stand: ABO_STAND,
      });
      return { ok: true, ereignisse, moeglich: erlaubt };
    },

    async status(nutzer, body) {
      const k = await mitglied(nutzer.uid);
      const id = await aboId(String(body?.endpoint || ''));
      const a = await db.get(`${INTERN}/${k.bestand}/abos/${id}`);
      const moeglich = istBuero(k.rolle) ? [...BUERO_EREIGNISSE, ...MITARBEITER_EREIGNISSE] : MITARBEITER_EREIGNISSE;
      const eigen = a?.uid === nutzer.uid;
      const ereignisse = eigen ? moeglich.filter((e) => will(a, e)) : moeglich;
      return { aktiv: !!a && eigen, ereignisse, moeglich };
    },

    async abmelden(nutzer, body) {
      const k = await mitglied(nutzer.uid);
      const id = await aboId(String(body?.endpoint || ''));
      const a = await db.get(`${INTERN}/${k.bestand}/abos/${id}`);
      if (a && a.uid === nutzer.uid) await db.loesche(`${INTERN}/${k.bestand}/abos/${id}`);
      return { ok: true };
    },

    /** Von der App ausgelöst: test (eigene Geräte), meldung (ans Büro), einplanung und material (an Mitarbeiter), chat (Büro + Team der Baustelle), aufgabe (an eine Person im Büro). */
    async sende(nutzer, body) {
      const k = await mitglied(nutzer.uid);
      const n = nachrichtAus(body || {});
      if (!n.titel) throw Object.assign(new Error('Titel fehlt.'), { status: 400 });
      if (body.art === 'test') return verteile(k.bestand, (a) => a.uid === nutzer.uid, n);
      if (body.art === 'meldung') return verteile(k.bestand, (a) => istBuero(a.rolle) && a.uid !== nutzer.uid && (a.ereignisse || []).includes('meldung'), n);
      if (body.art === 'einplanung') {
        if (!istBuero(k.rolle)) throw Object.assign(new Error('Nur das Büro plant ein.'), { status: 403 });
        const ids = new Set((Array.isArray(body.mitarbeiterIds) ? body.mitarbeiterIds : []).map(String).slice(0, 30));
        return verteile(k.bestand, (a) => a.mitarbeiterId && ids.has(a.mitarbeiterId) && a.uid !== nutzer.uid && (a.ereignisse || []).includes('einplanung'), n);
      }
      if (body.art === 'material') {
        // Wareneingang zu einer Materialanforderung: an die Monteure der Baustelle
        if (!istBuero(k.rolle)) throw Object.assign(new Error('Nur das Büro meldet Wareneingänge.'), { status: 403 });
        const ids = new Set((Array.isArray(body.mitarbeiterIds) ? body.mitarbeiterIds : []).map(String).slice(0, 30));
        return verteile(k.bestand, (a) => a.mitarbeiterId && ids.has(a.mitarbeiterId) && a.uid !== nutzer.uid && will(a, 'material'), n);
      }
      if (body.art === 'chat') return chat(nutzer, k, body, n);
      if (body.art === 'aufgabe') {
        // Büro weist einer anderen Person im Büro eine Aufgabe zu: nur an deren Geräte
        if (!istBuero(k.rolle)) throw Object.assign(new Error('Nur das Büro weist Aufgaben zu.'), { status: 403 });
        const an = String(body.empfaengerUid || '').slice(0, 128);
        if (!an || an === nutzer.uid) return { gesendet: 0, empfaenger: 0 };
        return verteile(k.bestand, (a) => a.uid === an && istBuero(a.rolle) && will(a, 'aufgabe'), { ...n, url: '#/aufgaben' });
      }
      throw Object.assign(new Error('Unbekannte Benachrichtigung.'), { status: 400 });
    },

    /**
     * Kundenseite meldet: Angebot beantwortet oder Termin gebucht. Ohne Login;
     * geprüft wird am Dokument selbst (frisch beantwortet, nur einmal).
     */
    async kunde(body) {
      const token = String(body?.token || '');
      if (!/^[\w-]{32,64}$/.test(token)) return { gesendet: 0 };
      if (body?.art === 'portal') return portalNachricht(token, String(body?.id || ''));
      const art = body?.art === 'termin' ? 'termin' : 'angebot';
      const sammlung = art === 'termin' ? env.TERMIN_SAMMLUNG || 'terminLinks' : env.LINK_SAMMLUNG || 'angebotLinks';
      const l = await db.get(`${sammlung}/${token}`);
      const fertig = art === 'termin' ? ['gebucht', 'abgelehnt'] : ['angenommen', 'abgelehnt'];
      if (!l || !fertig.includes(l.status) || !frisch(l.antwortAm)) return { gesendet: 0 };
      const k = await konto(l.uid).catch(() => null);
      if (!k?.bestand || !(await einmal(k.bestand, `${art}-${token}`))) return { gesendet: 0 };
      const name = kurz(l.antwort?.name || [l.kunde?.vorname, l.kunde?.nachname].filter(Boolean).join(' ') || l.kunde?.firma || l.kunde?.name, 60);
      let n;
      if (art === 'angebot') {
        const nr = l.projekt?.angebot?.nummer || '';
        n = l.status === 'angenommen'
          ? { titel: `✅ Angebot ${nr} angenommen`, text: [name, l.projekt?.titel].filter(Boolean).join(' · ') }
          : { titel: `Angebot ${nr} abgelehnt`, text: [name, l.antwort?.grund].filter(Boolean).join(' · ') };
        n.url = l.projektId ? `#/p/${encodeURIComponent(l.projektId)}` : '#/';
      } else {
        const s = l.status === 'gebucht' ? (l.slots || [])[Number(l.antwort?.wahl)] : null;
        const wann = s ? `${s.datum?.split('-').reverse().join('.')}${s.von ? `, ${s.von} Uhr` : ''}` : '';
        n = s ? { titel: `📅 Termin gebucht: ${wann}`, text: [name, l.projekt?.titel].filter(Boolean).join(' · ') }
          : { titel: 'Kein Terminvorschlag passt', text: [name, l.antwort?.notiz].filter(Boolean).join(' · ') };
        n.url = l.projektId ? `#/p/${encodeURIComponent(l.projektId)}` : '#/';
      }
      return verteile(k.bestand, (a) => istBuero(a.rolle) && (a.ereignisse || []).includes('kunde'), nachrichtAus({ ...n, tag: `${art}-${token.slice(0, 8)}` }));
    },

    /** Vom Server selbst (z. B. Online-Zahlung eingegangen): ans Büro, Ereignis "kunde". */
    async anBuero(bestand, n) {
      if (!bestand) return { gesendet: 0 };
      return verteile(bestand, (a) => istBuero(a.rolle) && (a.ereignisse || []).includes('kunde'), nachrichtAus(n));
    },

    /**
     * Guten-Morgen-Übersicht: Die App legt die Zusammenfassung der nächsten Tage ab
     * (sie kennt Termine, Fristen und Aufgaben); der tägliche Cron-Lauf verschickt
     * den Eintrag des Tages an die Geräte dieser Person (Ereignis "morgen").
     */
    async morgenSpeichern(nutzer, body) {
      const k = await mitglied(nutzer.uid);
      const heute = istTag(body?.heute) ? body.heute : new Date(jetzt()).toISOString().slice(0, 10);
      const tage = (Array.isArray(body?.tage) ? body.tage : [])
        .filter((t) => istTag(t?.datum) && t.datum >= heute && kurz(t.titel, 80))
        .slice(0, MORGEN_TAGE + 1)
        .map((t) => ({ datum: t.datum, ...(t.abend === true ? { abend: true } : {}), ...nachrichtAus({ titel: t.titel, text: t.text, url: t.url, tag: t.abend === true ? 'woche' : 'morgen' }) }));
      const pfad = `${INTERN}/${k.bestand}/morgen/${nutzer.uid}`;
      if (!tage.length) { await db.loesche(pfad); return { ok: true, tage: 0 }; }
      await db.setze(pfad, { uid: nutzer.uid, tage, aktualisiert: new Date(jetzt()).toISOString() });
      return { ok: true, tage: tage.length };
    },

    /**
     * Vom Cron-Lauf: Übersicht des Tages an jede Person schicken (nur einmal je Tag).
     * abend: der zweite Lauf am Sonntagabend schickt nur Einträge mit abend: true
     * (Wochenplan), der Morgenlauf nur die übrigen.
     */
    async morgenVerteilen(bestand, heute, { abend = false } = {}) {
      if (!bestand || !istTag(heute)) return { gesendet: 0, personen: 0 };
      const eintraege = await db.liste(`${INTERN}/${bestand}/morgen`);
      let gesendet = 0;
      let personen = 0;
      for (const e of eintraege.slice(0, 100)) {
        const uid = String(e.uid || e.id || '');
        const t = (e.tage || []).find((x) => x?.datum === heute && !!x.abend === !!abend);
        if (!uid || !t) {
          // nichts mehr für heute oder später: aufräumen
          if (!(e.tage || []).some((x) => x?.datum >= heute)) await db.loesche(`${INTERN}/${bestand}/morgen/${e.id || uid}`).catch(() => {});
          continue;
        }
        if (!(await einmal(bestand, `${abend ? 'abend' : 'morgen'}-${uid.slice(0, 40)}-${heute}`))) continue;
        const r = await verteile(bestand, (a) => a.uid === uid && (a.ereignisse || []).includes('morgen'), nachrichtAus({ ...t, tag: abend ? 'woche' : 'morgen' }));
        gesendet += r.gesendet;
        if (r.empfaenger) personen += 1;
      }
      return { gesendet, personen };
    },

    /**
     * Stundenwächter abgleichen (nur Büro): Die App kennt Kalkulation und alle
     * Zeiten und legt je laufendem Auftrag Soll/Ist ab; erreicht ein Auftrag 80 %
     * oder 100 %, geht einmal ein Push ans Büro (nicht an das abgleichende Gerät).
     */
    async budgetAbgleich(nutzer, body) {
      const k = await mitglied(nutzer.uid);
      if (!istBuero(k.rolle)) throw Object.assign(new Error('Nur das Büro.'), { status: 403 });
      const liste = (Array.isArray(body?.auftraege) ? body.auftraege : []).slice(0, 200)
        .map((w) => ({ id: kurz(w?.id, 80), titel: kurz(w?.titel, 80) || 'Auftrag', sollMinuten: Math.max(0, Math.round(Number(w?.sollMinuten) || 0)), istMinuten: Math.max(0, Math.round(Number(w?.istMinuten) || 0)) }))
        .filter((w) => /^[\w-]{1,80}$/.test(w.id) && w.sollMinuten > 0);
      const basis = `${INTERN}/${k.bestand}/budget`;
      const alt = await db.liste(basis);
      const ids = new Set(liste.map((w) => w.id));
      await Promise.all(alt.filter((a) => !ids.has(a.id)).map((a) => db.loesche(`${basis}/${a.id}`).catch(() => {})));
      let gesendet = 0;
      for (const w of liste) {
        await db.setze(`${basis}/${w.id}`, { ...w, aktualisiert: new Date(jetzt()).toISOString() });
        gesendet += (await budgetPruefen(k.bestand, w, { ausser: nutzer.uid })).gesendet || 0;
      }
      return { ok: true, auftraege: liste.length, gesendet };
    },

    /** Mitarbeiter hat Zeit auf einen Auftrag gestempelt: mitzählen und ggf. melden. */
    async budgetZeit(nutzer, body) {
      const k = await mitglied(nutzer.uid);
      const id = kurz(body?.projektId, 80);
      const minuten = Math.min(16 * 60, Math.max(0, Math.round(Number(body?.minuten) || 0)));
      if (!/^[\w-]{1,80}$/.test(id) || !minuten) return { gesendet: 0 };
      const pfad = `${INTERN}/${k.bestand}/budget/${id}`;
      const w = await db.get(pfad);
      if (!w) return { gesendet: 0 };
      const ist = (Number(w.istMinuten) || 0) + minuten;
      await db.aendere(pfad, { istMinuten: ist, aktualisiert: new Date(jetzt()).toISOString() });
      return budgetPruefen(k.bestand, { ...w, id, istMinuten: ist });
    },

    /** Wochenbericht ablegen (nur Büro): der Cron-Lauf schickt ihn montags. */
    async wocheSpeichern(nutzer, body) {
      const k = await mitglied(nutzer.uid);
      if (!istBuero(k.rolle)) throw Object.assign(new Error('Nur das Büro.'), { status: 403 });
      const montag = istTag(body?.montag) ? body.montag : '';
      const pfad = `${INTERN}/${k.bestand}/woche/${nutzer.uid}`;
      if (!montag || !kurz(body?.titel, 80)) { await db.loesche(pfad); return { ok: true }; }
      await db.setze(pfad, { uid: nutzer.uid, montag, ...nachrichtAus({ titel: body.titel, text: body.text, url: '#/wochenbericht', tag: 'woche' }), aktualisiert: new Date(jetzt()).toISOString() });
      return { ok: true };
    },

    /** Vom Cron-Lauf am Montag: Wochenbericht an die Geräte dieser Person (einmal je Woche). */
    async wocheVerteilen(bestand, heute) {
      if (!bestand || !istTag(heute) || new Date(`${heute}T12:00:00Z`).getUTCDay() !== 1) return { gesendet: 0, personen: 0 };
      const eintraege = await db.liste(`${INTERN}/${bestand}/woche`);
      let gesendet = 0;
      let personen = 0;
      for (const e of eintraege.slice(0, 50)) {
        const uid = String(e.uid || e.id || '');
        if (!uid || e.montag !== heute) continue;
        if (!(await einmal(bestand, `woche-${uid.slice(0, 40)}-${heute}`))) continue;
        const r = await verteile(bestand, (a) => a.uid === uid && istBuero(a.rolle) && (a.ereignisse || []).includes('woche'), nachrichtAus({ titel: e.titel, text: e.text, url: '#/wochenbericht', tag: 'woche' }));
        gesendet += r.gesendet;
        if (r.empfaenger) personen += 1;
      }
      return { gesendet, personen };
    },

    /** Formular-Worker meldet eine neue Website-Anfrage (geprüft am Dokument, nur einmal). */
    async anfrage(body) {
      const id = String(body?.id || '');
      const bestand = GEMEINSAM;
      if (!bestand || !/^[\w-]{6,64}$/.test(id)) return { gesendet: 0 };
      const a = await db.get(`${SAMMLUNG}/${bestand}/anfragen/${id}`);
      if (!a || !frisch(a.eingegangenAm) || !(await einmal(bestand, `anfrage-${id}`))) return { gesendet: 0 };
      const n = nachrichtAus({ titel: '📨 Neue Anfrage', text: [a.name, a.leistung || a.quelle, [a.plz, a.ort].filter(Boolean).join(' ')].filter(Boolean).join(' · '), url: '#/', tag: `anfrage-${id.slice(0, 8)}` });
      return verteile(bestand, (x) => istBuero(x.rolle) && (x.ereignisse || []).includes('anfrage'), n);
    },
  };
}
