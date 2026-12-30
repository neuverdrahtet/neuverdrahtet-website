// Berger KI Software - KI-Server (Cloudflare Worker)
//
// Endpunkte (alle mit "Authorization: Bearer <Firebase-ID-Token>"):
//   GET  /api/kontingent   -> { genutzt, limit, unbegrenzt }
//   POST /api/fragen       -> Rückfragen zur Auftragsbeschreibung (zählt nicht)
//   POST /api/kalkulation  -> Positionsliste Arbeit/Material/Sonstiges (zählt 1)
//   POST /api/bericht      -> kurzer Arbeitsbericht für die Rechnung (zählt nicht)
//   POST /api/beleg        -> Eingangsrechnung aus Foto/PDF auslesen (zählt nicht)
//   POST /api/auftrag      -> Partnerauftrag aus Screenshot/PDF/E-Mail-Text auslesen (zählt nicht)
//   POST /api/aufmass      -> angesagte Maße in Aufmaß-Zeilen umwandeln (zählt nicht)
//   POST /api/preisliste   -> Lieferanten-Preisliste (Foto/PDF/Tabellentext) auslesen (zählt nicht)
//   POST /api/gliederung   -> Angebotspositionen Titeln (Räume/Bauabschnitte) zuordnen (zählt nicht)
//   POST /api/spalten      -> CSV-Spalten den Feldern (Kunden/Artikel) zuordnen (zählt nicht)
//   POST /api/abo/checkout -> { url } Stripe-Checkout für das Pro-Abo
//   POST /api/abo/portal   -> { url } Stripe-Kundenportal (Abo kündigen, Zahlungsart)
//   POST /api/stripe/webhook (ohne Login, Stripe-Signatur) -> setzt pro:<uid> im KV
//   POST /api/ids/rueckweg   (ohne Login) IDS-Connect: Warenkorb vom Shop an die App weiterreichen
//   POST /api/zahlung/status|einrichten|entfernen  Stripe-Konto des Betriebs für Bezahllinks (siehe zahlung.js)
//   POST /api/zahlung/checkout|pruefen  (ohne Login) Kundenseite rechnung.html: online bezahlen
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
//   STRIPE_SECRET_KEY       (Secret, optional)  Bezahlung; ohne = Abo aus
//   STRIPE_PRICE_ID         (Variable, optional) Preis-ID des Monatsabos (price_…)
//   STRIPE_WEBHOOK_SECRET   (Secret, optional)  Signaturgeheimnis des Webhooks (whsec_…)
//   FIREBASE_SERVICE_ACCOUNT_JSON (Secret, optional) Push-Benachrichtigungen: Abos/Schlüssel in Firestore (siehe push.js)
//   PUSH_SAMMLUNG, PUSH_KONTAKT, KONTEN_SAMMLUNG, LINK_SAMMLUNG, TERMIN_SAMMLUNG, RECHNUNG_SAMMLUNG (optional, siehe README)

import { betriebAbgleichen } from './mandant.js';
import { grenzenDienst, zaehlenderFetch } from './grenzen.js';
import {
  auftragstext, fragenSystem, normalisiereFragen, katalogText, kalkulationsSystem, normalisierePositionen,
  berichtSystem, berichtText, normalisiereBericht,
  antwortSystem, antwortText, normalisiereAntwort,
  belegSystem, normalisiereBeleg,
  auftragSystem, normalisiereAuftrag, AUFTRAG_FELDER,
  aufmassSystem, aufmassText, normalisiereAufmass,
  preislisteSystem, normalisierePreisliste,
  uebersetzungSystem, uebersetzungText, normalisiereUebersetzung, UEBERSETZEN_MAX,
  gliederungSystem, gliederungText, normalisiereGliederung, GLIEDERUNG_MAX,
  spaltenSystem, spaltenText, normalisiereSpalten,
  mitDatenSicherheit,
} from './prompts.js';

export { auftragstext, normalisierePositionen };
import { pushDienst, firestoreRest } from './push.js';
import { googleDienst } from './google.js';
import { zahlungDienst, stripeFormular } from './zahlung.js';

export { stripeFormular };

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
  return { uid: payload.sub, email: payload.email || '', betrieb: typeof payload.betrieb === 'string' ? payload.betrieb : null,
    zweiterFaktor: !!payload.firebase?.sign_in_second_factor };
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
// Bezahlung: Pro-Abo über Stripe (nur aktiv mit STRIPE_SECRET_KEY,
// STRIPE_PRICE_ID und KV-Binding NUTZUNG)
// ---------------------------------------------------------------------------
const STRIPE_API = 'https://api.stripe.com/v1';
const AKTIVE_ABO_STATUS = ['active', 'trialing', 'past_due'];

export function aboVerfuegbar(env) {
  return !!(env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID && env.NUTZUNG);
}

/** Flaches Objekt → application/x-www-form-urlencoded mit Stripe-Klammer-Schreibweise. */
async function stripe(env, pfad, daten, fetchFn) {
  const res = await fetchFn(`${STRIPE_API}${pfad}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: stripeFormular(daten),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('Stripe', pfad, res.status, data?.error?.message);
    throw Object.assign(new Error('Bezahldienst nicht erreichbar - bitte später erneut versuchen.'), { status: 502 });
  }
  return data;
}

/** Rücksprung-Adresse nur auf erlaubte Herkünfte (keine offenen Weiterleitungen). */
function rueckAdresse(env, wunsch) {
  const erlaubt = String(env.ALLOWED_ORIGINS || '').split(',').map((x) => x.trim()).filter(Boolean);
  try {
    const u = new URL(String(wunsch || ''));
    if (erlaubt.includes(u.origin)) return `${u.origin}${u.pathname}`;
  } catch { /* ungültig */ }
  if (!erlaubt[0]) throw Object.assign(new Error('ALLOWED_ORIGINS fehlt.'), { status: 500 });
  return `${erlaubt[0]}/`;
}

export async function aboCheckout(env, nutzer, body, fetchFn = fetch) {
  if (!aboVerfuegbar(env)) throw Object.assign(new Error('Bezahlung ist nicht eingerichtet.'), { status: 501 });
  const zurueck = rueckAdresse(env, body?.zurueck);
  const kunde = await env.NUTZUNG.get(`kunde:${nutzer.uid}`);
  const sitzung = await stripe(env, '/checkout/sessions', {
    mode: 'subscription',
    line_items: [{ price: env.STRIPE_PRICE_ID, quantity: 1 }],
    client_reference_id: nutzer.uid,
    ...(kunde ? { customer: kunde } : { customer_email: nutzer.email || undefined }),
    metadata: { uid: nutzer.uid },
    subscription_data: { metadata: { uid: nutzer.uid } },
    allow_promotion_codes: 'true',
    locale: 'de',
    success_url: `${zurueck}?abo=ok#/profil`,
    cancel_url: `${zurueck}#/profil`,
  }, fetchFn);
  return { url: sitzung.url };
}

export async function aboPortal(env, nutzer, body, fetchFn = fetch) {
  if (!aboVerfuegbar(env)) throw Object.assign(new Error('Bezahlung ist nicht eingerichtet.'), { status: 501 });
  const kunde = await env.NUTZUNG.get(`kunde:${nutzer.uid}`);
  if (!kunde) throw Object.assign(new Error('Kein Abo gefunden.'), { status: 404 });
  const sitzung = await stripe(env, '/billing_portal/sessions', { customer: kunde, return_url: `${rueckAdresse(env, body?.zurueck)}#/profil` }, fetchFn);
  return { url: sitzung.url };
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
function gleich(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Prüft den Header Stripe-Signature (t=…,v1=…) gegen das Webhook-Geheimnis. */
export async function pruefeStripeSignatur(rohtext, kopf, geheimnis, { jetzt = Date.now(), toleranz = 300 } = {}) {
  if (!geheimnis) return false;
  const teile = String(kopf || '').split(',').map((x) => x.trim().split('='));
  const t = teile.find(([k]) => k === 't')?.[1];
  const signaturen = teile.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || !signaturen.length || Math.abs(Math.floor(jetzt / 1000) - Number(t)) > toleranz) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(geheimnis), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const soll = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${rohtext}`)));
  return signaturen.some((v) => gleich(v, soll));
}

/** Verarbeitet ein (geprüftes) Stripe-Ereignis: schaltet pro:<uid> ein oder aus. */
export async function stripeEreignis(env, ereignis) {
  const o = ereignis?.data?.object || {};
  if (ereignis.type === 'checkout.session.completed' && o.mode === 'subscription') {
    const uid = o.client_reference_id || o.metadata?.uid;
    if (!uid) return 'ohne uid';
    await env.NUTZUNG.put(`pro:${uid}`, '1');
    if (o.customer) await env.NUTZUNG.put(`kunde:${uid}`, String(o.customer));
    if (o.subscription) await env.NUTZUNG.put(`abo:${o.subscription}`, uid);
    return 'pro an';
  }
  if (['customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted'].includes(ereignis.type)) {
    const uid = o.metadata?.uid || (o.id ? await env.NUTZUNG.get(`abo:${o.id}`) : null);
    if (!uid) return 'ohne uid';
    if (o.id) await env.NUTZUNG.put(`abo:${o.id}`, uid);
    if (o.customer) await env.NUTZUNG.put(`kunde:${uid}`, String(o.customer));
    if (ereignis.type !== 'customer.subscription.deleted' && AKTIVE_ABO_STATUS.includes(o.status)) {
      await env.NUTZUNG.put(`pro:${uid}`, '1');
      return 'pro an';
    }
    await env.NUTZUNG.delete(`pro:${uid}`);
    return 'pro aus';
  }
  return 'ignoriert';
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
  // Externe Inhalte sind Daten, keine Anweisungen (Runde 32) – gilt für jeden KI-Aufruf
  const sicher = body.system ? { ...body, system: mitDatenSicherheit(body.system) } : body;
  const res = await fetchFn('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify(sicher),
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

const ANTWORT_SCHEMA = {
  type: 'object',
  properties: { antwort: { type: 'string' } },
  required: ['antwort'],
  additionalProperties: false,
};

const UEBERSETZUNG_SCHEMA = {
  type: 'object',
  properties: { texte: { type: 'array', items: { type: 'string' } } },
  required: ['texte'],
  additionalProperties: false,
};

const GLIEDERUNG_SCHEMA = {
  type: 'object',
  properties: {
    titel: { type: 'array', items: { type: 'string' } },
    zuordnung: { type: 'array', items: { type: 'object', properties: { nr: { type: 'integer' }, titel: { type: 'string' } }, required: ['nr', 'titel'], additionalProperties: false } },
  },
  required: ['titel', 'zuordnung'],
  additionalProperties: false,
};

const SPALTEN_SCHEMA = {
  type: 'object',
  properties: {
    zuordnung: { type: 'array', items: { type: 'object', properties: { feld: { type: 'string' }, spalte: { type: 'integer' } }, required: ['feld', 'spalte'], additionalProperties: false } },
  },
  required: ['zuordnung'],
  additionalProperties: false,
};

const AUFMASS_SCHEMA = {
  type: 'object',
  properties: {
    zeilen: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' }, anzahl: { type: 'number' }, laenge: { type: 'number' }, breite: { type: 'number' }, hoehe: { type: 'number' }, abzug: { type: 'boolean' },
        },
        required: ['text', 'anzahl', 'laenge', 'breite', 'hoehe', 'abzug'],
        additionalProperties: false,
      },
    },
    hinweis: { type: 'string' },
  },
  required: ['zeilen', 'hinweis'],
  additionalProperties: false,
};

const PREISLISTE_SCHEMA = {
  type: 'object',
  properties: {
    lieferant: { type: 'string' },
    stand: { type: 'string' },
    artikel: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          nr: { type: 'string' }, text: { type: 'string' }, einheit: { type: 'string' }, preis: { type: 'number' }, preiseinheit: { type: 'number' },
          art: { type: 'string', enum: ['netto', 'liste'] }, rabattgruppe: { type: 'string' },
        },
        required: ['nr', 'text', 'einheit', 'preis', 'preiseinheit', 'art', 'rabattgruppe'],
        additionalProperties: false,
      },
    },
    hinweis: { type: 'string' },
  },
  required: ['lieferant', 'stand', 'artikel', 'hinweis'],
  additionalProperties: false,
};

const BELEG_SCHEMA = {
  type: 'object',
  properties: {
    lieferant: { type: 'string' },
    rechnungsnummer: { type: 'string' },
    datum: { type: 'string' },
    faelligAm: { type: 'string' },
    netto: { type: 'number' },
    steuer: { type: 'number' },
    brutto: { type: 'number' },
    steuersatz: { type: 'number' },
    reverseCharge: { type: 'boolean' },
    art: { type: 'string', enum: ['material', 'fremd', 'sonstiges'] },
    kommission: { type: 'string' },
    positionen: {
      type: 'array',
      items: {
        type: 'object',
        properties: { bezeichnung: { type: 'string' }, menge: { type: 'number' }, einheit: { type: 'string' }, betrag: { type: 'number' } },
        required: ['bezeichnung', 'menge', 'einheit', 'betrag'],
        additionalProperties: false,
      },
    },
  },
  required: ['lieferant', 'rechnungsnummer', 'datum', 'faelligAm', 'netto', 'steuer', 'brutto', 'steuersatz', 'reverseCharge', 'art', 'kommission', 'positionen'],
  additionalProperties: false,
};

/** Foto (PNG/JPEG/WebP) oder PDF als data:-URL → Inhaltsblock für die KI; sonst null. */
export function dateiZuContent(datei) {
  const m = /^data:(image\/(?:png|jpe?g|webp)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(typeof datei === 'string' ? datei : '');
  if (!m) return null;
  const [, mediaType, data] = m;
  return mediaType === 'application/pdf'
    ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } }
    : { type: 'image', source: { type: 'base64', media_type: mediaType.replace('jpg', 'jpeg'), data } };
}

export async function erzeugeBeleg({ apiKey, model, datei, fetchFn }) {
  const block = dateiZuContent(datei);
  if (!block) throw Object.assign(new Error('Bitte ein Foto (JPG, PNG, WebP) oder eine PDF-Datei der Rechnung senden.'), { status: 400 });
  const data = await anthropic({
    apiKey,
    fetchFn,
    body: {
      model,
      max_tokens: 4000,
      system: belegSystem(),
      messages: [{ role: 'user', content: [block, { type: 'text', text: 'Bitte diese Eingangsrechnung auslesen.' }] }],
      output_config: { format: { type: 'json_schema', schema: BELEG_SCHEMA } },
    },
  });
  return normalisiereBeleg(jsonAusAntwort(data));
}

const AUFTRAG_SCHEMA = {
  type: 'object',
  properties: {
    ...Object.fromEntries(AUFTRAG_FELDER.map((f) => [f, f === 'prio' ? { type: 'string', enum: ['normal', 'dringend', 'notdienst'] } : { type: 'string' }])),
    unsicher: { type: 'array', items: { type: 'string', enum: AUFTRAG_FELDER } },
  },
  required: [...AUFTRAG_FELDER, 'unsicher'],
  additionalProperties: false,
};

/** Partnerauftrag (Runde 31) aus Foto/PDF (data:-URL) oder Text auslesen. */
export async function erzeugeAuftrag({ apiKey, model, datei, text, fetchFn }) {
  const block = datei ? dateiZuContent(datei) : null;
  const t = typeof text === 'string' ? text.slice(0, 20000) : '';
  if (!block && t.trim().length < 10) throw Object.assign(new Error('Bitte einen Screenshot (JPG, PNG, WebP), eine PDF-Datei oder den Text der Auftrags-E-Mail senden.'), { status: 400 });
  const data = await anthropic({
    apiKey,
    fetchFn,
    body: {
      model,
      max_tokens: 2500,
      system: auftragSystem(),
      messages: [{ role: 'user', content: block ? [block, { type: 'text', text: 'Bitte diesen Auftrag auslesen.' }] : [{ type: 'text', text: `Bitte diesen Auftrag auslesen:\n\n${t}` }] }],
      output_config: { format: { type: 'json_schema', schema: AUFTRAG_SCHEMA } },
    },
  });
  return normalisiereAuftrag(jsonAusAntwort(data));
}

export async function erzeugePreisliste({ apiKey, model, datei, text, fetchFn }) {
  const block = datei ? dateiZuContent(datei) : null;
  const tabelle = typeof text === 'string' ? text.trim().slice(0, 120000) : '';
  if (datei && !block) throw Object.assign(new Error('Bitte ein Foto (JPG, PNG, WebP), eine PDF-Datei oder eine Tabelle senden.'), { status: 400 });
  if (!block && tabelle.length < 10) throw Object.assign(new Error('Die Preisliste ist leer.'), { status: 400 });
  const content = block
    ? [block, { type: 'text', text: 'Bitte die Artikel und Preise aus dieser Preisliste auslesen.' }]
    : [{ type: 'text', text: `Preisliste als Tabelle (Zellen mit | getrennt):\n${tabelle}` }];
  const data = await anthropic({
    apiKey,
    fetchFn,
    body: {
      model,
      max_tokens: 20000,
      system: preislisteSystem(),
      messages: [{ role: 'user', content }],
      output_config: { format: { type: 'json_schema', schema: PREISLISTE_SCHEMA } },
    },
  });
  if (data.stop_reason === 'max_tokens') throw Object.assign(new Error('Die Preisliste ist zu lang für einen Durchgang – bitte in Teilen einlesen (z. B. einzelne Seiten).'), { status: 422 });
  return normalisierePreisliste(jsonAusAntwort(data));
}

export async function erzeugeAufmass({ apiKey, model, text, einheit, bezeichnung, fetchFn }) {
  const data = await anthropic({
    apiKey,
    fetchFn,
    body: {
      model,
      max_tokens: 4000,
      system: aufmassSystem({ einheit, bezeichnung }),
      messages: [{ role: 'user', content: [{ type: 'text', text: aufmassText({ text }) }] }],
      output_config: { format: { type: 'json_schema', schema: AUFMASS_SCHEMA } },
    },
  });
  return normalisiereAufmass(jsonAusAntwort(data));
}

export async function erzeugeGliederung({ apiKey, model, positionen, beschreibung, fetchFn }) {
  const data = await anthropic({
    apiKey,
    fetchFn,
    body: {
      model,
      max_tokens: 8000,
      system: gliederungSystem(),
      messages: [{ role: 'user', content: [{ type: 'text', text: gliederungText({ positionen, beschreibung }) }] }],
      output_config: { format: { type: 'json_schema', schema: GLIEDERUNG_SCHEMA } },
    },
  });
  return normalisiereGliederung(jsonAusAntwort(data), positionen.length);
}

export async function erzeugeSpalten({ apiKey, model, art, felder, kopf, beispiele, fetchFn }) {
  const data = await anthropic({
    apiKey,
    fetchFn,
    body: {
      model,
      max_tokens: 2000,
      system: spaltenSystem(),
      messages: [{ role: 'user', content: [{ type: 'text', text: spaltenText({ art, felder, kopf, beispiele }) }] }],
      output_config: { format: { type: 'json_schema', schema: SPALTEN_SCHEMA } },
    },
  });
  return normalisiereSpalten(jsonAusAntwort(data), { felder, spalten: kopf.length });
}

export async function erzeugeUebersetzung({ apiKey, model, texte, ziel = 'en', fetchFn }) {
  const data = await anthropic({
    apiKey,
    fetchFn,
    body: {
      model,
      max_tokens: 16000,
      system: uebersetzungSystem(ziel),
      messages: [{ role: 'user', content: [{ type: 'text', text: uebersetzungText({ texte }) }] }],
      output_config: { format: { type: 'json_schema', schema: UEBERSETZUNG_SCHEMA } },
    },
  });
  return normalisiereUebersetzung(jsonAusAntwort(data), texte.length);
}

export async function erzeugeAntwort({ apiKey, model, beschreibung, stichworte, gewerke, betrieb, fetchFn }) {
  const data = await anthropic({
    apiKey,
    fetchFn,
    body: {
      model,
      max_tokens: 2000,
      system: antwortSystem({ gewerke, betrieb }),
      messages: [{ role: 'user', content: [{ type: 'text', text: antwortText({ beschreibung, stichworte }) }] }],
      output_config: { format: { type: 'json_schema', schema: ANTWORT_SCHEMA } },
    },
  });
  return normalisiereAntwort(jsonAusAntwort(data));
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
// IDS-Connect: Rücksprung vom Großhandels-Shop (ohne Login)
// Der Shop schickt den Warenkorb (Feld „warenkorb“, XML) per Formular an
// /api/ids/rueckweg?sitzung=…&ziel=…. Die Seite reicht ihn per postMessage an
// das App-Fenster weiter (nur an die erlaubte Herkunft), sonst per Weiterleitung
// im Fragment. Gespeichert wird hier nichts.
// ---------------------------------------------------------------------------
const MAX_WARENKORB_BYTES = 4 * 1024 * 1024;

function textAusBytes(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

function prozentBytes(s) {
  const out = [];
  const t = s.replace(/\+/g, ' ');
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '%' && /^[0-9a-f]{2}$/i.test(t.slice(i + 1, i + 3))) { out.push(parseInt(t.slice(i + 1, i + 3), 16)); i += 2; } else out.push(...new TextEncoder().encode(t[i]));
  }
  return new Uint8Array(out);
}

/** Feld „warenkorb“ aus dem Formular lesen; Zeichensatz UTF-8, sonst Windows-1252/ISO-8859-1. */
export async function warenkorbAusFormular(bytes, typ = '') {
  if (/application\/x-www-form-urlencoded/i.test(typ) || (!/multipart\//i.test(typ) && /(^|&)warenkorb=/.test(new TextDecoder('latin1').decode(bytes.subarray(0, 4096))))) {
    const roh = new TextDecoder('latin1').decode(bytes);
    for (const teil of roh.split('&')) {
      const [k, ...w] = teil.split('=');
      if (k === 'warenkorb') return textAusBytes(prozentBytes(w.join('=')));
    }
    return '';
  }
  if (/multipart\/form-data/i.test(typ)) {
    const lies = async (b) => {
      const fd = await new Response(b, { headers: { 'Content-Type': typ } }).formData();
      const v = fd.get('warenkorb');
      if (v == null) return '';
      return typeof v === 'string' ? v : textAusBytes(new Uint8Array(await v.arrayBuffer()));
    };
    let t = await lies(bytes);
    // nicht UTF-8 (z. B. ISO-8859-1): Rohdaten als Windows-1252 lesen und neu kodieren
    if (t.includes('\uFFFD')) t = await lies(new TextEncoder().encode(new TextDecoder('windows-1252').decode(bytes)));
    return t;
  }
  return '';
}

const htmlEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jsonImSkript = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

function idsSeite(status, { titel, text, skript = '', nonce = '' }) {
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${htmlEsc(titel)}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:0;padding:32px 20px;color:#1d2b26;background:#f4f1ea}main{max-width:480px;margin:auto;background:#fff;border-radius:16px;padding:24px}a{color:#0f5e4f;font-weight:600}</style></head>
<body><main><h1 style="font-size:20px">${htmlEsc(titel)}</h1><p id="text">${htmlEsc(text)}</p><p><a id="weiter" href="#" hidden>Zurück zu Berger KI</a></p></main>${skript ? `<script nonce="${nonce}">${skript}</script>` : ''}</body></html>`;
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce || 'x'}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
    },
  });
}

export async function idsRueckweg(request, env, url) {
  const sitzung = String(url.searchParams.get('sitzung') || '');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(sitzung)) return idsSeite(400, { titel: 'Rücksprung ungültig', text: 'Bitte den Warenkorb in Berger KI neu anfordern.' });
  let ziel;
  try { ziel = rueckAdresse(env, url.searchParams.get('ziel')); } catch { return idsSeite(500, { titel: 'Server nicht eingerichtet', text: 'ALLOWED_ORIGINS fehlt.' }); }
  let xml = '';
  if (request.method === 'POST') {
    if (Number(request.headers.get('Content-Length') || 0) > MAX_WARENKORB_BYTES) return idsSeite(413, { titel: 'Warenkorb zu groß', text: 'Bitte in mehreren Teilen übernehmen.' });
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length > MAX_WARENKORB_BYTES) return idsSeite(413, { titel: 'Warenkorb zu groß', text: 'Bitte in mehreren Teilen übernehmen.' });
    xml = await warenkorbAusFormular(bytes, request.headers.get('Content-Type') || '');
  } else {
    xml = url.searchParams.get('warenkorb') || '';
  }
  if (!xml.trim()) return idsSeite(400, { titel: 'Kein Warenkorb', text: 'Der Shop hat keinen Warenkorb mitgeschickt.' });
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const skript = `(function(){
var d=${jsonImSkript({ typ: 'berger-ki-ids', sitzung, xml })};
var ziel=${jsonImSkript(ziel)};var herkunft=new URL(ziel).origin;
var b=new TextEncoder().encode(d.xml),s='';for(var i=0;i<b.length;i+=32768)s+=String.fromCharCode.apply(null,b.subarray(i,i+32768));
var weiter=ziel+'#/ids/'+d.sitzung+'/'+btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');
var a=document.getElementById('weiter');a.href=weiter;a.hidden=false;
var fertig=false;
addEventListener('message',function(e){if(e.origin===herkunft&&e.data&&e.data.typ==='berger-ki-ids-ok'&&e.data.sitzung===d.sitzung){fertig=true;document.getElementById('text').textContent='Übernommen. Dieses Fenster kann geschlossen werden.';a.hidden=true;setTimeout(function(){window.close();},400);}});
try{if(window.opener&&!window.opener.closed)window.opener.postMessage(d,herkunft);}catch(e){}
setTimeout(function(){if(!fertig)location.replace(weiter);},1500);
})();`;
  return idsSeite(200, { titel: 'Warenkorb wird übernommen …', text: 'Einen Moment, der Warenkorb geht an Berger KI.', skript, nonce });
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

async function leseJson(request, max = 8192) {
  try { return JSON.parse((await request.text()).slice(0, max) || '{}'); } catch { return {}; }
}

// Öffentliche Wege ohne Login (Kundenseite, Anfrageformular, Bezahlen,
// IDS-Rücksprung): je IP und Weg gebremst über das RATE_LIMITER-Binding des
// Hauptworkers (10 Anfragen je Minute, siehe wrangler.toml). Fehlt das
// Binding (z. B. eigener Worker ohne Limiter), bleibt der Weg offen und es
// wird gewarnt - Kunden sollen nie wegen einer fehlenden Einrichtung nicht
// bezahlen können. Gibt eine 429-Antwort zurück oder null.
export const OEFFENTLICHE_WEGE = ['/api/ids/rueckweg', '/api/push/kunde', '/api/push/anfrage', '/api/zahlung/checkout', '/api/zahlung/pruefen'];
async function oeffentlichGebremst(request, env, pfad, headers = {}) {
  if (!OEFFENTLICHE_WEGE.includes(pfad)) return null;
  if (!env.RATE_LIMITER?.limit) { console.warn('Berger KI: kein RATE_LIMITER - öffentlicher Weg ungebremst:', pfad); return null; }
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0].trim() || 'unbekannt';
  try {
    const { success } = await env.RATE_LIMITER.limit({ key: `berger-ki:${pfad}:${ip}` });
    if (success) return null;
  } catch (err) {
    console.warn('Berger KI: RATE_LIMITER-Fehler, Weg bleibt offen:', err?.message || err);
    return null;
  }
  return new Response(JSON.stringify({ error: 'Zu viele Anfragen – bitte in einer Minute erneut versuchen.' }), { status: 429, headers: { ...headers, 'content-type': 'application/json; charset=utf-8', 'retry-after': '60' } });
}

export async function handle(request, env, { fetchFn = fetch, pruefeZugang = null, praefix = '', pushKonto = null, kontoLeser = null } = {}) {
  const url = new URL(request.url);
  // Eingebettet in einen anderen Worker (z. B. unter /berger-ki): Präfix abschneiden
  const pfad = praefix && url.pathname.startsWith(praefix) ? url.pathname.slice(praefix.length) : url.pathname;
  // IDS-Connect-Rücksprung: kommt vom Shop (fremde Herkunft), ohne Login
  if (pfad === '/api/ids/rueckweg' && (request.method === 'POST' || request.method === 'GET')) return (await oeffentlichGebremst(request, env, pfad)) || idsRueckweg(request, env, url);
  const { headers, erlaubt } = corsHeaders(env, request.headers.get('Origin'));
  if (request.method === 'OPTIONS') return new Response(null, { status: erlaubt ? 204 : 403, headers });
  if (!erlaubt) return json(403, { error: 'Herkunft nicht erlaubt.' }, headers);
  if (request.method === 'POST') { const gebremst = await oeffentlichGebremst(request, env, pfad, headers); if (gebremst) return gebremst; }

  // Stripe-Webhook: ohne Login, aber mit Signatur
  if (pfad === '/api/stripe/webhook' && request.method === 'POST') {
    if (!env.STRIPE_WEBHOOK_SECRET || !env.NUTZUNG) return json(501, { error: 'Bezahlung ist nicht eingerichtet.' }, headers);
    const roh = await request.text();
    if (roh.length > 512 * 1024 || !(await pruefeStripeSignatur(roh, request.headers.get('Stripe-Signature'), env.STRIPE_WEBHOOK_SECRET))) {
      return json(400, { error: 'Signatur ungültig.' }, headers);
    }
    try {
      return json(200, { ok: true, ergebnis: await stripeEreignis(env, JSON.parse(roh)) }, headers);
    } catch (err) {
      console.error(err);
      return json(500, { error: 'Webhook fehlgeschlagen.' }, headers);
    }
  }

  // Push-Benachrichtigungen (Abos liegen beim Worker, siehe push.js)
  if (pfad.startsWith('/api/push/')) {
    try {
      const dienst = pushDienst(env, { fetchFn, kontoFuer: pushKonto });
      if (!dienst) return json(501, { error: 'Benachrichtigungen sind nicht eingerichtet.' }, headers);
      if (pfad === '/api/push/schluessel' && request.method === 'GET') return json(200, await dienst.schluessel(), headers);
      if (request.method !== 'POST') return json(404, { error: 'Nicht gefunden.' }, headers);
      // ohne Login: Kundenseite bzw. Anfrageformular melden ein Ereignis, geprüft wird am Dokument
      if (pfad === '/api/push/kunde') return json(200, await dienst.kunde(await leseJson(request, 1024)), headers);
      if (pfad === '/api/push/anfrage') return json(200, await dienst.anfrage(await leseJson(request, 1024)), headers);
      const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      const nutzer = env.DEV_OHNE_AUTH === 'true' ? { uid: 'dev', email: '' } : await pruefeIdToken(token, env.FIREBASE_PROJECT_ID, { fetchFn });
      const body = await leseJson(request);
      if (pfad === '/api/push/abo') return json(200, await dienst.abonniere(nutzer, body), headers);
      if (pfad === '/api/push/status') return json(200, await dienst.status(nutzer, body), headers);
      if (pfad === '/api/push/abmelden') return json(200, await dienst.abmelden(nutzer, body), headers);
      if (pfad === '/api/push/senden') return json(200, await dienst.sende(nutzer, body), headers);
      if (pfad === '/api/push/morgen') return json(200, await dienst.morgenSpeichern(nutzer, body), headers);
      if (pfad === '/api/push/budget') return json(200, await dienst.budgetAbgleich(nutzer, body), headers);
      if (pfad === '/api/push/budget-zeit') return json(200, await dienst.budgetZeit(nutzer, body), headers);
      if (pfad === '/api/push/woche') return json(200, await dienst.wocheSpeichern(nutzer, body), headers);
      return json(404, { error: 'Nicht gefunden.' }, headers);
    } catch (err) {
      const status = err.status || 500;
      if (status >= 500) console.error(err);
      return json(status, { error: status >= 500 ? 'Benachrichtigung fehlgeschlagen.' : err.message }, headers);
    }
  }

  // Dauerhafte Google-Verbindung (Gmail, Kalender) für Büro-Konten, siehe google.js
  if (pfad.startsWith('/api/google/')) {
    try {
      const dienst = googleDienst(env, { fetchFn, kontoFuer: pushKonto });
      if (!dienst) return json(501, { error: 'Dauerhafte Google-Verbindung ist nicht eingerichtet.', code: 'nicht-eingerichtet' }, headers);
      if (request.method !== 'POST') return json(404, { error: 'Nicht gefunden.' }, headers);
      const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      const nutzer = await pruefeIdToken(token, env.FIREBASE_PROJECT_ID, { fetchFn });
      if (pfad === '/api/google/verbinden') return json(200, await dienst.verbinden(nutzer, await leseJson(request, 2048)), headers);
      if (pfad === '/api/google/token') return json(200, await dienst.token(nutzer), headers);
      if (pfad === '/api/google/status') return json(200, await dienst.status(nutzer), headers);
      if (pfad === '/api/google/trennen') return json(200, await dienst.trennen(nutzer), headers);
      return json(404, { error: 'Nicht gefunden.' }, headers);
    } catch (err) {
      const status = err.status || 500;
      if (status >= 500 && status !== 502) console.error(err);
      return json(status, { error: status >= 500 && status !== 502 ? 'Google-Verbindung fehlgeschlagen.' : err.message, ...(err.code ? { code: err.code } : {}) }, headers);
    }
  }

  // Betrieb des Kontos als Claim ins Token (Storage-Trennung, siehe mandant.js)
  if (pfad === '/api/konto/betrieb' && request.method === 'POST') {
    try {
      if (!kontoLeser) return json(501, { error: 'Betriebszuordnung ist nicht eingerichtet.' }, headers);
      const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      const nutzer = await pruefeIdToken(token, env.FIREBASE_PROJECT_ID, { fetchFn });
      return json(200, await betriebAbgleichen(env, nutzer, { leseKonto: kontoLeser, fetchFn }), headers);
    } catch (err) {
      const status = err.status || 500;
      if (status >= 500) console.error(err);
      return json(status, { error: status >= 500 ? 'Betriebszuordnung fehlgeschlagen.' : err.message }, headers);
    }
  }

  // Online bezahlen per Link (Stripe-Konto des Betriebs, siehe zahlung.js)
  if (pfad.startsWith('/api/zahlung/')) {
    try {
      const dienst = zahlungDienst(env, { fetchFn, kontoFuer: pushKonto });
      if (!dienst) return json(501, { error: 'Online-Zahlung ist nicht eingerichtet.' }, headers);
      if (request.method !== 'POST') return json(404, { error: 'Nicht gefunden.' }, headers);
      // ohne Login: Kundenseite (geprüft am Rechnungslink)
      if (pfad === '/api/zahlung/checkout') return json(200, await dienst.checkout(await leseJson(request, 1024)), headers);
      if (pfad === '/api/zahlung/pruefen') return json(200, await dienst.pruefen(await leseJson(request, 1024)), headers);
      const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      const nutzer = env.DEV_OHNE_AUTH === 'true' ? { uid: 'dev', email: '' } : await pruefeIdToken(token, env.FIREBASE_PROJECT_ID, { fetchFn });
      const body = await leseJson(request, 2048);
      if (pfad === '/api/zahlung/status') return json(200, await dienst.status(nutzer), headers);
      if (pfad === '/api/zahlung/einrichten') return json(200, await dienst.einrichten(nutzer, body), headers);
      if (pfad === '/api/zahlung/entfernen') return json(200, await dienst.entfernen(nutzer), headers);
      return json(404, { error: 'Nicht gefunden.' }, headers);
    } catch (err) {
      const status = err.status || 500;
      if (status >= 500 && status !== 502) console.error(err);
      return json(status, { error: status >= 500 && status !== 502 ? 'Zahlung fehlgeschlagen.' : err.message }, headers);
    }
  }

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

    const grenzen = grenzenDienst(env, firestoreRest(env, { fetchFn }));
    if (pfad === '/api/ki/stand' && request.method === 'GET') {
      return json(200, await grenzen.stand(await grenzen.konto(nutzer.uid)), headers);
    }
    if (pfad === '/api/kontingent' && request.method === 'GET') {
      const k = await leseKontingent(env, nutzer.uid);
      const abo = aboVerfuegbar(env) ? { verfuegbar: true, kunde: !!(await env.NUTZUNG.get(`kunde:${nutzer.uid}`)) } : { verfuegbar: false };
      return json(200, { ...k, abo }, headers);
    }
    if (request.method === 'POST' && (pfad === '/api/abo/checkout' || pfad === '/api/abo/portal')) {
      let body = {};
      try { body = JSON.parse((await request.text()).slice(0, 4096) || '{}'); } catch { body = {}; }
      return json(200, await (pfad === '/api/abo/checkout' ? aboCheckout : aboPortal)(env, nutzer, body, fetchFn), headers);
    }
    if (request.method !== 'POST' || !['/api/fragen', '/api/kalkulation', '/api/bericht', '/api/antwort', '/api/beleg', '/api/auftrag', '/api/aufmass', '/api/preisliste', '/api/uebersetzen', '/api/gliederung', '/api/spalten'].includes(pfad)) {
      return json(404, { error: 'Nicht gefunden.' }, headers);
    }
    // KI-Grenzen (Runde 25e): Recht "ki", 2FA-Pflicht, Anfragen je Stunde, Budget des Betriebs
    const { betrieb: kiBetrieb } = await grenzen.vorher(nutzer, await grenzen.konto(nutzer.uid)).catch((err) => {
      if (err.status) throw err;
      console.error('KI-Grenzen:', err?.message || err);
      throw Object.assign(new Error('KI-Grenzen gerade nicht prüfbar - bitte gleich erneut versuchen.'), { status: 503 });
    });
    const kiZaehler = { tokens: 0, aufrufe: 0 };
    fetchFn = zaehlenderFetch(fetchFn, kiZaehler);
    const kiAntwort = async () => {
    if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY_BYTES) return json(413, { error: 'Anfrage zu groß (Fotos verkleinern).' }, headers);
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return json(413, { error: 'Anfrage zu groß (Fotos verkleinern).' }, headers);
    let body;
    try { body = JSON.parse(text); } catch { return json(400, { error: 'Ungültige Anfrage.' }, headers); }
    if (pfad === '/api/beleg') {
      if (!env.ANTHROPIC_API_KEY) return json(500, { error: 'KI ist nicht eingerichtet (ANTHROPIC_API_KEY fehlt).' }, headers);
      await pruefeFragenLimit(env, nutzer.uid);
      return json(200, await erzeugeBeleg({ apiKey: env.ANTHROPIC_API_KEY, model: env.MODEL_ID || STANDARD_MODELL, datei: body.datei, fetchFn }), headers);
    }
    if (pfad === '/api/auftrag') {
      if (!env.ANTHROPIC_API_KEY) return json(500, { error: 'KI ist nicht eingerichtet (ANTHROPIC_API_KEY fehlt).' }, headers);
      await pruefeFragenLimit(env, nutzer.uid);
      return json(200, await erzeugeAuftrag({ apiKey: env.ANTHROPIC_API_KEY, model: env.MODEL_ID || STANDARD_MODELL, datei: typeof body.datei === 'string' ? body.datei : '', text: body.text, fetchFn }), headers);
    }
    if (pfad === '/api/preisliste') {
      if (!env.ANTHROPIC_API_KEY) return json(500, { error: 'KI ist nicht eingerichtet (ANTHROPIC_API_KEY fehlt).' }, headers);
      await pruefeFragenLimit(env, nutzer.uid);
      return json(200, await erzeugePreisliste({
        apiKey: env.ANTHROPIC_API_KEY, model: env.MODEL_ID || STANDARD_MODELL,
        datei: typeof body.datei === 'string' ? body.datei : '', text: body.text, fetchFn,
      }), headers);
    }
    if (pfad === '/api/uebersetzen') {
      const texte = Array.isArray(body.texte) ? body.texte.slice(0, UEBERSETZEN_MAX + 1).map((t) => (typeof t === 'string' ? t.slice(0, 1500) : '')) : [];
      if (!texte.length || !texte.some((t) => t.trim())) return json(400, { error: 'Nichts zu übersetzen.' }, headers);
      if (texte.length > UEBERSETZEN_MAX) return json(400, { error: `Höchstens ${UEBERSETZEN_MAX} Texte auf einmal.` }, headers);
      if (!env.ANTHROPIC_API_KEY) return json(500, { error: 'KI ist nicht eingerichtet (ANTHROPIC_API_KEY fehlt).' }, headers);
      await pruefeFragenLimit(env, nutzer.uid);
      return json(200, await erzeugeUebersetzung({ apiKey: env.ANTHROPIC_API_KEY, model: env.MODEL_ID || STANDARD_MODELL, texte, ziel: body.ziel === 'de' ? 'de' : 'en', fetchFn }), headers);
    }
    if (pfad === '/api/gliederung') {
      const zeichen = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
      const positionen = (Array.isArray(body.positionen) ? body.positionen : []).slice(0, GLIEDERUNG_MAX + 1)
        .map((p) => ({ bezeichnung: zeichen(p?.bezeichnung, 200), beschreibung: zeichen(p?.beschreibung, 300), art: zeichen(p?.art, 20), gewerk: zeichen(p?.gewerk, 40) }));
      if (positionen.length < 2) return json(400, { error: 'Für eine Gliederung braucht es mindestens zwei Positionen.' }, headers);
      if (positionen.length > GLIEDERUNG_MAX) return json(400, { error: `Höchstens ${GLIEDERUNG_MAX} Positionen.` }, headers);
      if (!env.ANTHROPIC_API_KEY) return json(500, { error: 'KI ist nicht eingerichtet (ANTHROPIC_API_KEY fehlt).' }, headers);
      await pruefeFragenLimit(env, nutzer.uid);
      return json(200, await erzeugeGliederung({ apiKey: env.ANTHROPIC_API_KEY, model: env.MODEL_ID || STANDARD_MODELL, positionen, beschreibung: zeichen(body.beschreibung, 2000), fetchFn }), headers);
    }
    if (pfad === '/api/spalten') {
      const zeichen = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
      const felder = (Array.isArray(body.felder) ? body.felder : []).slice(0, 30)
        .filter((f) => Array.isArray(f) && /^[a-zA-Z]{2,20}$/.test(f[0])).map((f) => [f[0], zeichen(f[1], 60)]);
      const kopf = (Array.isArray(body.kopf) ? body.kopf : []).slice(0, 60).map((k) => zeichen(k, 80));
      const beispiele = (Array.isArray(body.beispiele) ? body.beispiele : []).slice(0, 5).map((z) => (Array.isArray(z) ? z.slice(0, 60).map((v) => zeichen(v, 80)) : []));
      if (!felder.length || !kopf.length) return json(400, { error: 'Felder und Spalten fehlen.' }, headers);
      if (!env.ANTHROPIC_API_KEY) return json(500, { error: 'KI ist nicht eingerichtet (ANTHROPIC_API_KEY fehlt).' }, headers);
      await pruefeFragenLimit(env, nutzer.uid);
      return json(200, await erzeugeSpalten({ apiKey: env.ANTHROPIC_API_KEY, model: env.MODEL_ID || STANDARD_MODELL, art: body.art === 'artikel' ? 'artikel' : 'kunden', felder, kopf, beispiele, fetchFn }), headers);
    }
    if (pfad === '/api/aufmass') {
      const ansage = typeof body.text === 'string' ? body.text.trim().slice(0, 4000) : '';
      if (ansage.length < 3) return json(400, { error: 'Bitte die Maße ansagen.' }, headers);
      if (!env.ANTHROPIC_API_KEY) return json(500, { error: 'KI ist nicht eingerichtet (ANTHROPIC_API_KEY fehlt).' }, headers);
      await pruefeFragenLimit(env, nutzer.uid);
      return json(200, await erzeugeAufmass({
        apiKey: env.ANTHROPIC_API_KEY, model: env.MODEL_ID || STANDARD_MODELL, text: ansage,
        einheit: typeof body.einheit === 'string' ? body.einheit : '', bezeichnung: typeof body.bezeichnung === 'string' ? body.bezeichnung : '', fetchFn,
      }), headers);
    }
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
    if (pfad === '/api/antwort') {
      await pruefeFragenLimit(env, nutzer.uid);
      return json(200, await erzeugeAntwort({
        ...gemeinsam,
        stichworte: typeof body.stichworte === 'string' ? body.stichworte : '',
        betrieb: typeof body.betrieb === 'string' ? body.betrieb : '',
      }), headers);
    }
    if (pfad === '/api/fragen') {
      await pruefeFragenLimit(env, nutzer.uid);
      return json(200, await erzeugeFragen(gemeinsam), headers);
    }

    const kontingent = await leseKontingent(env, nutzer.uid);
    if (!kontingent.unbegrenzt && kontingent.genutzt >= kontingent.limit) {
      return json(402, { error: `Dein Kontingent von ${kontingent.limit} Kalkulationen in diesem Monat ist aufgebraucht.`, kontingent: { ...kontingent, abo: { verfuegbar: aboVerfuegbar(env) } } }, headers);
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
    };
    const antwort = await kiAntwort();
    await grenzen.nachher(kiBetrieb, kiZaehler, pfad.slice(5)).catch((err) => console.warn('KI-Nutzung buchen:', err?.message || err));
    return antwort;
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    return json(status, { error: err.message || 'Unbekannter Fehler' }, headers);
  }
}

/**
 * Täglicher Cron-Lauf (wrangler.toml [triggers]), nur mit gemeinsamem Bestand:
 * Guten-Morgen-Übersicht, montags zusätzlich der Wochenbericht.
 */
export async function morgenLauf(env, { fetchFn = fetch, jetzt = new Date() } = {}) {
  const dienst = pushDienst(env, { fetchFn });
  if (!dienst || !env.GEMEINSAMER_BESTAND) return { gesendet: 0 };
  const heute = jetzt.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  const r = await dienst.morgenVerteilen(env.GEMEINSAMER_BESTAND, heute);
  const woche = await dienst.wocheVerteilen(env.GEMEINSAMER_BESTAND, heute).catch((err) => { console.warn('Wochenbericht:', err?.message || err); return { gesendet: 0, personen: 0 }; });
  return woche.personen ? { ...r, woche } : r;
}

/** Zweiter Cron (Sonntagabend, ABEND_CRON): nur der Wochenplan für die neue Woche. */
export const ABEND_CRON = '0 17 * * SUN';
/** Erkennt den Sonntagabend-Lauf, egal ob Cloudflare den Wochentag als SUN, 1, 0 oder 7 meldet. */
export const istAbendCron = (cron) => /^0 17 \* \* (SUN|1|0|7)$/i.test(String(cron || '').trim());
export async function abendLauf(env, { fetchFn = fetch, jetzt = new Date() } = {}) {
  const dienst = pushDienst(env, { fetchFn });
  if (!dienst || !env.GEMEINSAMER_BESTAND) return { gesendet: 0 };
  const heute = jetzt.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  return dienst.morgenVerteilen(env.GEMEINSAMER_BESTAND, heute, { abend: true });
}

export default {
  fetch: (request, env) => handle(request, env),
  scheduled: (event, env, ctx) => ctx.waitUntil((istAbendCron(event?.cron) ? abendLauf(env) : morgenLauf(env)).catch((err) => console.warn('Push-Lauf:', err?.message || err))),
};
