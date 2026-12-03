/**
 * neuverdrahtet Werkora – lexoffice-Anbindung (Cloudflare Worker)
 *
 * Reiner Vermittler zur lexoffice/Lexware-Office-API: hält den lexoffice-
 * API-Key server-seitig (NIEMALS im Browser) und leitet Anfragen weiter.
 * Nötig geworden, weil lexoffice/Lexware direkte Browser-Aufrufe (CORS)
 * grundsätzlich ablehnt - ein direkter fetch() aus der Werkora-App heraus
 * (wie es die alte Version von verwaltung/js/lexoffice.js versucht hatte)
 * schlägt deshalb IMMER mit "Failed to fetch" fehl, unabhängig vom API-Key
 * oder der genauen URL (siehe Browser-Konsole: "has been blocked by CORS
 * policy: ... No 'Access-Control-Allow-Origin' header is present").
 *
 * Deckt genau die vier Aufrufe ab, die Werkora bisher direkt gemacht hat:
 * Verbindung testen (Profil abrufen), Artikel laden, Kontakt suchen,
 * Rechnungsentwurf anlegen. Schreibt dabei NIE eine fertige/versendete
 * Rechnung, nur einen Entwurf (finalize=false) - identisch zum bisherigen
 * Verhalten.
 *
 * Benötigte Secrets/Variablen (Cloudflare Dashboard -> Worker -> Settings -> Variables):
 *   LEXOFFICE_API_KEY   (Secret, erforderlich) – persönlicher API-Key,
 *                        erzeugt unter https://app.lexware.de/addons/public-api.
 *   APP_SECRET          (Secret, erforderlich) – frei wählbares Passwort,
 *                        das auch in Werkora (Einstellungen) hinterlegt wird.
 *   ALLOWED_ORIGINS      (Variable, optional) – Komma-getrennte Liste
 *                        erlaubter Herkünfte, Standard:
 *                        https://neuverdrahtet.com,https://www.neuverdrahtet.com
 *
 * Deployment: siehe README.md in diesem Ordner.
 */

const API_BASE = 'https://api.lexware.io/v1';

const DEFAULT_ALLOWED_ORIGINS = [
  'https://neuverdrahtet.com',
  'https://www.neuverdrahtet.com',
];

function getAllowedOrigins(env) {
  if (env.ALLOWED_ORIGINS) {
    return env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
  }
  return DEFAULT_ALLOWED_ORIGINS;
}

function corsHeaders(origin, env) {
  const allowed = getAllowedOrigins(env);
  const allowOrigin = allowed.includes(origin) ? origin : allowed[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-App-Secret',
    'Vary': 'Origin',
  };
}

function zeitkonstanterVergleich(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let unterschied = 0;
  for (let i = 0; i < a.length; i++) unterschied |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return unterschied === 0;
}

async function lexofficeFetch(env, path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${env.LEXOFFICE_API_KEY}`,
      Accept: 'application/json',
    },
  });
  if (res.status === 401) {
    throw new Error('lexoffice-API-Key ungültig oder abgelaufen. Bitte unter app.lexware.de/addons/public-api einen neuen erzeugen und in Werkora/im Worker-Secret hinterlegen.');
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`lexoffice-API-Fehler (${res.status}): ${text.slice(0, 300)}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

/** Lädt alle Artikel (Material/Leistungen mit Preisen), paginiert. */
async function fetchAlleArtikel(env) {
  const all = [];
  let page = 0;
  for (;;) {
    const data = await lexofficeFetch(env, `/articles?page=${page}&size=100`);
    all.push(...(data.content || []));
    if (data.last !== false || !data.content?.length) break;
    page += 1;
  }
  return all;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405, headers });
    }
    if (!getAllowedOrigins(env).includes(origin)) {
      return new Response(JSON.stringify({ error: 'Origin nicht erlaubt.' }), {
        status: 403, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    if (!env.APP_SECRET || !zeitkonstanterVergleich(request.headers.get('X-App-Secret') || '', env.APP_SECRET)) {
      return new Response(JSON.stringify({ error: 'Nicht autorisiert.' }), {
        status: 401, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    if (!env.LEXOFFICE_API_KEY) {
      return new Response(JSON.stringify({ error: 'Worker ist nicht korrekt eingerichtet (LEXOFFICE_API_KEY fehlt).' }), {
        status: 500, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Ungültiger Request-Body.' }), {
        status: 400, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    try {
      if (body.action === 'profile') {
        const profile = await lexofficeFetch(env, '/profile');
        return new Response(JSON.stringify(profile), { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
      }

      if (body.action === 'articles') {
        const artikel = await fetchAlleArtikel(env);
        return new Response(JSON.stringify({ artikel }), { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
      }

      if (body.action === 'contacts') {
        if (!body.name || typeof body.name !== 'string') {
          return new Response(JSON.stringify({ error: 'Feld "name" fehlt.' }), { status: 400, headers: { ...headers, 'Content-Type': 'application/json' } });
        }
        const params = new URLSearchParams({ name: body.name });
        const data = await lexofficeFetch(env, `/contacts?${params}`);
        return new Response(JSON.stringify({ contacts: data.content || [] }), { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
      }

      if (body.action === 'invoice-draft') {
        if (!body.contactId || !Array.isArray(body.lineItems) || body.lineItems.length === 0) {
          return new Response(JSON.stringify({ error: 'Felder "contactId"/"lineItems" fehlen.' }), { status: 400, headers: { ...headers, 'Content-Type': 'application/json' } });
        }
        const entwurf = await lexofficeFetch(env, '/invoices?finalize=false', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            archived: false,
            voucherDate: new Date().toISOString(),
            address: { contactId: body.contactId },
            lineItems: body.lineItems,
            totalPrice: { currency: 'EUR' },
            taxConditions: { taxType: 'net' },
            remark: body.remark || '',
          }),
        });
        return new Response(JSON.stringify(entwurf), { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
      }

      return new Response(JSON.stringify({ error: `Unbekannte Aktion "${body.action}".` }), {
        status: 400, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message || 'Unbekannter Fehler' }), {
        status: 500, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
  },
};
