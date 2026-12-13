// Berger KI Software - KI-Server (Cloudflare Worker)
//
// Endpunkte (alle mit "Authorization: Bearer <Firebase-ID-Token>"):
//   GET  /api/kontingent   -> { genutzt, limit, unbegrenzt }
//   POST /api/fragen       -> Rückfragen zur Auftragsbeschreibung (zählt nicht)
//   POST /api/kalkulation  -> Positionsliste Arbeit/Material/Sonstiges (zählt 1)
//   POST /api/bericht      -> kurzer Arbeitsbericht für die Rechnung (zählt nicht)
//
// Umgebung (wrangler.toml / Secrets):
//   ANTHROPIC_API_KEY       (Secret)  Anthropic-Schlüssel
//   FIREBASE_PROJECT_ID     (Variable) Firebase-Projekt, dessen Logins gelten
//   ALLOWED_ORIGINS         (Variable) kommagetrennt, z.B. https://app.example.de
//   MODEL_ID                (Variable, optional) Standard: claude-opus-4-8
//   KOSTENLOS_PRO_MONAT     (Variable, optional) Standard: 3 Kalkulationen
//   PRO_UIDS                (Variable, optional) kommagetrennte UIDs ohne Limit
//   NUTZUNG                 (KV-Binding) Zähler; ohne Binding kein Limit
//   DEV_OHNE_AUTH           (Variable) NUR lokal "true": Login-Prüfung aus

import {
  auftragstext, fragenSystem, normalisiereFragen, katalogText, kalkulationsSystem, normalisierePositionen,
  berichtSystem, berichtText, normalisiereBericht,
} from './prompts.js';

export { auftragstext, normalisierePositionen };

const STANDARD_MODELL = 'claude-opus-4-8';
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_BILDER = 4;
const MAX_FRAGEN_PRO_STUNDE = 40;
const FIREBASE_JWK_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

// ---------------------------------------------------------------------------
// Firebase-ID-Token prüfen (RS256, Google-Schlüssel)
// ---------------------------------------------------------------------------
function base64UrlZuBytes(b64url) {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function base64UrlZuText(b64url) {
  return new TextDecoder().decode(base64UrlZuBytes(b64url));
}

let jwkCache = { keys: null, bis: 0 };
async function holeFirebaseJwks(fetchFn = fetch) {
  if (jwkCache.keys && jwkCache.bis > Date.now()) return jwkCache.keys;
  const res = await fetchFn(FIREBASE_JWK_URL);
  if (!res.ok) throw new Error('Signierschlüssel konnten nicht geladen werden.');
  const data = await res.json();
  jwkCache = { keys: data.keys || [], bis: Date.now() + 60 * 60 * 1000 };
  return jwkCache.keys;
}

export async function pruefeIdToken(idToken, projectId, { fetchFn = fetch, jetzt = Date.now() } = {}) {
  const fehler = (m) => Object.assign(new Error(m), { status: 401 });
  if (!projectId) throw Object.assign(new Error('FIREBASE_PROJECT_ID fehlt.'), { status: 500 });
  const teile = (idToken || '').split('.');
  if (teile.length !== 3) throw fehler('Nicht angemeldet.');
  const [h, p, s] = teile;
  let header, payload;
  try {
    header = JSON.parse(base64UrlZuText(h));
    payload = JSON.parse(base64UrlZuText(p));
  } catch {
    throw fehler('Token unlesbar.');
  }
  if (header.alg !== 'RS256') throw fehler('Unerwarteter Algorithmus.');
  const jwk = (await holeFirebaseJwks(fetchFn)).find((k) => k.kid === header.kid);
  if (!jwk) throw fehler('Signierschlüssel unbekannt - bitte erneut versuchen.');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, base64UrlZuBytes(s), new TextEncoder().encode(`${h}.${p}`));
  if (!ok) throw fehler('Signatur ungültig.');
  const now = Math.floor(jetzt / 1000);
  if (payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}`) throw fehler('Token gehört zu einem anderen Projekt.');
  if (!payload.sub) throw fehler('Token ohne Benutzer.');
  if (typeof payload.exp !== 'number' || payload.exp + 60 < now) throw fehler('Sitzung abgelaufen - bitte neu laden.');
  if (typeof payload.iat !== 'number' || payload.iat - 60 > now) throw fehler('Token noch nicht gültig.');
  return { uid: payload.sub, email: payload.email || '' };
}

// ---------------------------------------------------------------------------
// Kontingent (KV)
// ---------------------------------------------------------------------------
function monatsSchluessel(uid, jetzt = new Date()) {
  return `k:${uid}:${jetzt.getUTCFullYear()}-${String(jetzt.getUTCMonth() + 1).padStart(2, '0')}`;
}

export async function leseKontingent(env, uid, jetzt = new Date()) {
  const limit = Number(env.KOSTENLOS_PRO_MONAT) || 3;
  const proListe = String(env.PRO_UIDS || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (!env.NUTZUNG) return { genutzt: 0, limit, unbegrenzt: true };
  const unbegrenzt = proListe.includes(uid) || (await env.NUTZUNG.get(`pro:${uid}`)) === '1';
  const genutzt = Number(await env.NUTZUNG.get(monatsSchluessel(uid, jetzt))) || 0;
  return { genutzt, limit, unbegrenzt };
}

async function zaehleKalkulation(env, uid, jetzt = new Date()) {
  if (!env.NUTZUNG) return;
  const key = monatsSchluessel(uid, jetzt);
  const bisher = Number(await env.NUTZUNG.get(key)) || 0;
  await env.NUTZUNG.put(key, String(bisher + 1), { expirationTtl: 60 * 60 * 24 * 62 });
}

async function pruefeFragenLimit(env, uid, jetzt = new Date()) {
  if (!env.NUTZUNG) return;
  const key = `f:${uid}:${jetzt.toISOString().slice(0, 13)}`;
  const bisher = Number(await env.NUTZUNG.get(key)) || 0;
  if (bisher >= MAX_FRAGEN_PRO_STUNDE) throw Object.assign(new Error('Zu viele Anfragen - bitte später erneut versuchen.'), { status: 429 });
  await env.NUTZUNG.put(key, String(bisher + 1), { expirationTtl: 60 * 60 * 2 });
}

// ---------------------------------------------------------------------------
// KI-Aufrufe
// ---------------------------------------------------------------------------
const FRAGEN_SCHEMA = {
  type: 'object',
  properties: {
    titel: { type: 'string' },
    fragen: {
      type: 'array',
      items: {
        type: 'object',
        properties: { frage: { type: 'string' }, optionen: { type: 'array', items: { type: 'string' } } },
        required: ['frage', 'optionen'],
        additionalProperties: false,
      },
    },
  },
  required: ['titel', 'fragen'],
  additionalProperties: false,
};

const KALKULATION_SCHEMA = {
  type: 'object',
  properties: {
    betreff: { type: 'string' },
    einleitung: { type: 'string' },
    positionen: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          art: { type: 'string', enum: ['arbeit', 'material', 'sonstiges'] },
          gewerk: { type: 'string' },
          bezeichnung: { type: 'string' },
          beschreibung: { type: 'string' },
          einheit: { type: 'string' },
          menge: { type: 'number' },
          einzelpreis: { type: 'number' },
          imKatalog: { type: 'boolean' },
          quelle: { type: 'string' },
          annahme: { type: 'string' },
        },
        required: ['art', 'gewerk', 'bezeichnung', 'beschreibung', 'einheit', 'menge', 'einzelpreis', 'imKatalog', 'quelle', 'annahme'],
        additionalProperties: false,
      },
    },
  },
  required: ['betreff', 'einleitung', 'positionen'],
  additionalProperties: false,
};

export function bilderZuContent(bilder) {
  return (Array.isArray(bilder) ? bilder : [])
    .map((url) => /^data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/=]+)$/.exec(typeof url === 'string' ? url : ''))
    .filter(Boolean)
    .slice(0, MAX_BILDER)
    .map(([, mediaType, data]) => ({ type: 'image', source: { type: 'base64', media_type: mediaType.replace('jpg', 'jpeg'), data } }));
}

function jsonAusAntwort(data) {
  const textBlock = (data.content || []).filter((b) => b.type === 'text').pop();
  if (!textBlock) throw new Error('Keine Antwort der KI erhalten.');
  try {
    return JSON.parse(textBlock.text);
  } catch {
    const m = /\{[\s\S]*\}/.exec(textBlock.text);
    if (m) return JSON.parse(m[0]);
    throw new Error('Antwort der KI war unlesbar.');
  }
}

async function anthropic({ apiKey, body, fetchFn = fetch }) {
  const res = await fetchFn('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    console.error('Anthropic-Fehler', res.status, text.slice(0, 500));
    throw new Error(res.status === 429 || res.status === 529 ? 'Die KI ist gerade ausgelastet - bitte gleich erneut versuchen.' : `KI-Fehler (${res.status}).`);
  }
  const data = await res.json();
  if (data.stop_reason === 'refusal') throw new Error('Die Anfrage wurde von der KI abgelehnt.');
  return data;
}

export async function erzeugeFragen({ apiKey, model, beschreibung, ort, bilder, gewerke, fetchFn }) {
  const system = fragenSystem({ gewerke, ort });
  const data = await anthropic({
    apiKey,
    fetchFn,
    body: {
      model,
      max_tokens: 2048,
      system,
      messages: [{ role: 'user', content: [...bilderZuContent(bilder), { type: 'text', text: `Auftragsbeschreibung:\n${beschreibung}` }] }],
      output_config: { format: { type: 'json_schema', schema: FRAGEN_SCHEMA } },
    },
  });
  return normalisiereFragen(jsonAusAntwort(data));
}

const BERICHT_SCHEMA = {
  type: 'object',
  properties: { bericht: { type: 'string' } },
  required: ['bericht'],
  additionalProperties: false,
};

export async function erzeugeBericht({ apiKey, model, beschreibung, positionen, stichworte, gewerke, fetchFn }) {
  const data = await anthropic({
    apiKey,
    fetchFn,
    body: {
      model,
      max_tokens: 1500,
      system: berichtSystem({ gewerke }),
      messages: [{ role: 'user', content: [{ type: 'text', text: berichtText({ beschreibung, positionen, stichworte }) }] }],
      output_config: { format: { type: 'json_schema', schema: BERICHT_SCHEMA } },
    },
  });
  return normalisiereBericht(jsonAusAntwort(data));
}

export async function erzeugeKalkulation({ apiKey, model, beschreibung, antworten, ort, bilder, katalog, stundensatz, gewerke, kleinunternehmer, materialaufschlag, fetchFn }) {
  const katalog_ = katalogText(katalog);
  const content = [
    ...bilderZuContent(bilder),
    { type: 'text', text: [auftragstext({ beschreibung, antworten }), katalog_ ? `\nPreisliste des Betriebs:\n${katalog_}` : ''].filter(Boolean).join('\n') },
  ];
  let messages = [{ role: 'user', content }];
  let data;
  for (let versuch = 0; versuch < 4; versuch++) {
    data = await anthropic({
      apiKey,
      fetchFn,
      body: {
        model,
        max_tokens: 16000,
        system: kalkulationsSystem({ ort, stundensatz, gewerke, kleinunternehmer, materialaufschlag }),
        messages,
        tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 20, allowed_callers: ['direct'] }],
        output_config: { format: { type: 'json_schema', schema: KALKULATION_SCHEMA } },
      },
    });
    if (data.stop_reason !== 'pause_turn') break;
    messages = [{ role: 'user', content }, { role: 'assistant', content: data.content }];
  }
  const r = jsonAusAntwort(data);
  return { ...r, positionen: normalisierePositionen(r.positionen, stundensatz) };
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------
function corsHeaders(env, origin) {
  const erlaubt = String(env.ALLOWED_ORIGINS || '').split(',').map((x) => x.trim()).filter(Boolean);
  const h = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (origin && erlaubt.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
  return { headers: h, erlaubt: !origin || erlaubt.includes(origin) };
}

function json(status, data, headers) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
}

export async function handle(request, env, { fetchFn = fetch, pruefeZugang = null, praefix = '' } = {}) {
  const url = new URL(request.url);
  // Eingebettet in einen anderen Worker (z. B. unter /berger-ki): Präfix abschneiden
  const pfad = praefix && url.pathname.startsWith(praefix) ? url.pathname.slice(praefix.length) : url.pathname;
  const { headers, erlaubt } = corsHeaders(env, request.headers.get('Origin'));
  if (request.method === 'OPTIONS') return new Response(null, { status: erlaubt ? 204 : 403, headers });
  if (!erlaubt) return json(403, { error: 'Herkunft nicht erlaubt.' }, headers);

  try {
    let nutzer;
    if (env.DEV_OHNE_AUTH === 'true') {
      nutzer = { uid: 'dev', email: '' };
    } else {
      const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      nutzer = await pruefeIdToken(token, env.FIREBASE_PROJECT_ID, { fetchFn });
    }
    // Optional: zusätzliche Zugangsprüfung des einbettenden Workers (z. B. Rolle)
    if (pruefeZugang) await pruefeZugang(nutzer);

    if (pfad === '/api/kontingent' && request.method === 'GET') {
      return json(200, await leseKontingent(env, nutzer.uid), headers);
    }
    if (request.method !== 'POST' || !['/api/fragen', '/api/kalkulation', '/api/bericht'].includes(pfad)) {
      return json(404, { error: 'Nicht gefunden.' }, headers);
    }
    if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY_BYTES) return json(413, { error: 'Anfrage zu groß (Fotos verkleinern).' }, headers);
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return json(413, { error: 'Anfrage zu groß (Fotos verkleinern).' }, headers);
    let body;
    try { body = JSON.parse(text); } catch { return json(400, { error: 'Ungültige Anfrage.' }, headers); }
    const beschreibung = typeof body.beschreibung === 'string' ? body.beschreibung.trim().slice(0, 8000) : '';
    if (beschreibung.length < 5) return json(400, { error: 'Bitte den Auftrag beschreiben.' }, headers);
    if (!env.ANTHROPIC_API_KEY) return json(500, { error: 'KI ist nicht eingerichtet (ANTHROPIC_API_KEY fehlt).' }, headers);

    const gemeinsam = {
      apiKey: env.ANTHROPIC_API_KEY,
      model: env.MODEL_ID || STANDARD_MODELL,
      beschreibung,
      ort: typeof body.ort === 'string' ? body.ort.slice(0, 200) : '',
      bilder: body.bilder,
      gewerke: body.gewerke,
      fetchFn,
    };

    if (pfad === '/api/bericht') {
      await pruefeFragenLimit(env, nutzer.uid);
      return json(200, await erzeugeBericht({
        ...gemeinsam,
        positionen: Array.isArray(body.positionen) ? body.positionen : [],
        stichworte: typeof body.stichworte === 'string' ? body.stichworte : '',
      }), headers);
    }
    if (pfad === '/api/fragen') {
      await pruefeFragenLimit(env, nutzer.uid);
      return json(200, await erzeugeFragen(gemeinsam), headers);
    }

    const kontingent = await leseKontingent(env, nutzer.uid);
    if (!kontingent.unbegrenzt && kontingent.genutzt >= kontingent.limit) {
      return json(402, { error: `Dein Kontingent von ${kontingent.limit} Kalkulationen in diesem Monat ist aufgebraucht.`, kontingent }, headers);
    }
    const ergebnis = await erzeugeKalkulation({
      ...gemeinsam,
      antworten: body.antworten,
      katalog: body.katalog,
      stundensatz: Number(body.stundensatz) || 0,
      kleinunternehmer: !!body.kleinunternehmer,
      materialaufschlag: body.materialaufschlag,
    });
    await zaehleKalkulation(env, nutzer.uid);
    return json(200, { ...ergebnis, kontingent: { ...kontingent, genutzt: kontingent.genutzt + 1 } }, headers);
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    return json(status, { error: err.message || 'Unbekannter Fehler' }, headers);
  }
}

export default {
  fetch: (request, env) => handle(request, env),
};
