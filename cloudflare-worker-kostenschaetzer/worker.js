/**
 * neuverdrahtet Wallbox-Kostenschätzer + Kontaktformular – Lead-Erstellung (Cloudflare Worker)
 *
 * Nimmt zwei Arten von Anfragen entgegen und legt daraus jeweils automatisch
 * einen Kunden (Status "Lead") + ein Projekt in der Werkora-Lead-Pipeline an:
 *   1. Eine abgeschlossene Anfrage aus dem öffentlichen Wallbox-Kostenschätzer
 *      (wallbox-kostenschaetzer.html) - Standardfall, kein "formTyp"-Feld.
 *   2. Das allgemeine Kontaktformular auf index.html (assets/script.js,
 *      .ajax-form-Handler) - erkennbar am Feld "formTyp":"kontakt". Läuft
 *      parallel zur bestehenden Formspree-E-Mail-Zustellung, nicht als
 *      Ersatz dafür (falls der Worker/Firebase mal nicht erreichbar ist,
 *      kommt die Anfrage trotzdem per E-Mail an).
 * Läuft bewusst als eigener, dedizierter Worker getrennt
 * vom internen Admin-Worker (cloudflare-worker/) - dieser Endpunkt ist
 * absichtlich öffentlich ohne Secret erreichbar (die Anfrage kommt direkt
 * von unauthentifizierten Website-Besuchern), während der Admin-Worker
 * hinter X-App-Secret für die interne Verwaltungs-Software gedacht ist.
 *
 * Schreibt Firestore-Dokumente direkt per REST-API mit einem Firebase-
 * Service-Account (Admin-Zugriff, umgeht die normalen Sicherheitsregeln -
 * das ist beabsichtigt und das einzige bestehende Muster für privilegierte
 * Server-Schreibzugriffe in diesem Projekt, siehe cloudflare-worker/worker.js
 * push-send-Aktion).
 *
 * Benötigte Secrets/Variablen (Cloudflare Dashboard -> Worker -> Settings -> Variables):
 *   FIREBASE_SERVICE_ACCOUNT_JSON (Secret, erforderlich) – kompletter Inhalt
 *                        einer Firebase-Service-Account-JSON-Datei (Firebase-
 *                        Konsole -> Projekteinstellungen -> Dienstkonten ->
 *                        Neuen privaten Schlüssel generieren), als
 *                        einzeiliger String. Dasselbe Firebase-Projekt wie
 *                        die Verwaltungs-Software.
 *   ALLOWED_ORIGINS      (Variable, optional) – Komma-getrennte Liste
 *                        erlaubter Herkünfte, Standard:
 *                        https://neuverdrahtet.com,https://www.neuverdrahtet.com
 * Zusätzlich (best effort) landet jede Anfrage als Website-Anfrage in Berger KI
 * (bergerKi/gemeinsam/anfragen/{id}, siehe berger-ki/ "Website-Anfragen"):
 * Schlägt das fehl, bleibt der Werkora-Lead trotzdem bestehen.
 *
 *   TWILIO_ACCOUNT_SID,  (Secrets, optional, alle vier zusammen) – für eine
 *   TWILIO_AUTH_TOKEN,     zusätzliche WhatsApp-Benachrichtigung an den
 *   TWILIO_WHATSAPP_FROM,  Geschäftsinhaber bei jedem neuen Lead, über Twilio.
 *   TWILIO_WHATSAPP_TO      FROM/TO im Twilio-Format "whatsapp:+49...".
 *                        Fehlt eines der vier, wird die Benachrichtigung
 *                        einfach übersprungen (kein Fehler) - die Lead-
 *                        Anlage selbst hängt nicht daran.
 *
 * RATE_LIMITER (Rate-Limiting-Binding, siehe wrangler.toml [[ratelimits]]) -
 * begrenzt Anfragen pro IP, damit ein Skript (das die Timing-/Honeypot-
 * Anti-Spam-Heuristik unten umgeht) nicht unbegrenzt CRM-Leads anlegen und
 * dabei bei jedem Lead eine WhatsApp-Benachrichtigung an den Inhaber
 * auslösen kann. Wird von Cloudflare beim ersten Deploy automatisch
 * angelegt, erfordert keine manuelle Einrichtung im Dashboard.
 *
 * Deployment: siehe README.md in diesem Ordner.
 */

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
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}

function jsonResponse(data, status, headers) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
}

// Schützt vor einem Skript, das die Timing-/Honeypot-Anti-Spam-Heuristik
// unten umgeht und unbegrenzt Leads anlegt (+ WhatsApp-Benachrichtigungen
// an den Inhaber auslöst). env.RATE_LIMITER kann fehlen (Binding noch nicht
// P0-Sicherheitskorrektur: fehlt das RATE_LIMITER-Binding oder schlägt der
// Aufruf fehl, wird FAIL-CLOSED gesperrt statt ungebremst durchgelassen -
// 1:1 dasselbe Muster wie pruefeRateLimit() in cloudflare-worker/worker.js.
async function pruefeRateLimit(env, ip) {
  if (!env.RATE_LIMITER) {
    console.warn('pruefeRateLimit: RATE_LIMITER-Binding fehlt - Worker wird FAIL-CLOSED gesperrt (siehe P0-Sicherheitskorrektur).');
    return { erlaubt: false, grund: 'rate_limiter_fehlt' };
  }
  try {
    const { success } = await env.RATE_LIMITER.limit({ key: ip });
    return success ? { erlaubt: true } : { erlaubt: false, grund: 'limit_ueberschritten' };
  } catch (err) {
    console.warn('pruefeRateLimit: RATE_LIMITER-Aufruf fehlgeschlagen - Worker wird FAIL-CLOSED gesperrt:', err.message);
    return { erlaubt: false, grund: 'rate_limiter_fehler' };
  }
}

// --- Google-Service-Account-JWT-Flow (1:1 aus cloudflare-worker/worker.js
// übernommen, nur der OAuth-Scope unten ändert sich von FCM auf Firestore). ---

function base64UrlEncode(data) {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemPrivateKeyToBinary(pem) {
  const base64 = pem
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace(/\s+/g, '');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

/** Signiert ein Google-OAuth2-Service-Account-JWT und tauscht es gegen einen Access-Token. */
async function getGoogleAccessToken(serviceAccount, scope) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims = {
    iss: serviceAccount.client_email,
    scope,
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  };
  const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(claims))}`;

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemPrivateKeyToBinary(serviceAccount.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, new TextEncoder().encode(signingInput));
  const jwt = `${signingInput}.${base64UrlEncode(signature)}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Google-OAuth-Fehler (${res.status}): ${text.slice(0, 300)}`);
  }
  const data = await res.json();
  return data.access_token;
}

// --- Firestore REST API: einfacher Wert-Encoder + Dokument-Schreiber ---
// (db.js in der Verwaltungs-Software nutzt das Firestore-Web-SDK, hier im
// Worker gibt es keinen SDK-Zugriff - daher der eigene, minimale Encoder.)

function toFirestoreValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFirestoreValue) } };
  if (typeof v === 'object') return { mapValue: { fields: toFirestoreFields(v) } };
  return { stringValue: String(v) };
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    fields[k] = toFirestoreValue(val);
  }
  return fields;
}

/** Überschreibt ein Firestore-Dokument vollständig (PATCH ohne updateMask = set()-Semantik). */
async function firestoreWriteDoc({ accessToken, projectId, collection, id, data }) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collection}/${id}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ fields: toFirestoreFields(data) }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firestore-Fehler (${res.status}) bei ${collection}/${id}: ${text.slice(0, 300)}`);
  }
  return res.json();
}

function firestoreValueToJs(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(firestoreValueToJs);
  if ('mapValue' in v) return firestoreFieldsToObject(v.mapValue.fields || {});
  return null;
}

function firestoreFieldsToObject(fields) {
  const obj = {};
  for (const [k, v] of Object.entries(fields || {})) obj[k] = firestoreValueToJs(v);
  return obj;
}

async function firestoreGetDoc({ accessToken, projectId, collection, id }) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collection}/${id}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firestore-Fehler (${res.status}) bei ${collection}/${id}: ${text.slice(0, 300)}`);
  }
  const data = await res.json();
  return firestoreFieldsToObject(data.fields || {});
}

/**
 * Aktualisiert NUR die angegebenen Felder eines Dokuments (updateMask) -
 * anders als firestoreWriteDoc KEIN Überschreiben des gesamten Dokuments.
 * Wichtig für einstellungen/global, das sämtliche übrigen Firmeneinstellungen
 * (Firmenname, Logo, weitere Nummernkreise, ...) in einem einzigen Dokument
 * hält - ein volles Überschreiben würde die alle löschen.
 */
async function firestorePatchFields({ accessToken, projectId, collection, id, fields }) {
  const maskParams = Object.keys(fields).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collection}/${id}?${maskParams}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ fields: toFirestoreFields(fields) }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firestore-Fehler (${res.status}) bei ${collection}/${id}: ${text.slice(0, 300)}`);
  }
  return res.json();
}

/** 1:1 dieselbe Logik wie nextDailyNummer() in verwaltung/js/utils.js - Tageszähler, der bei neuem Datum auf 1 zurückspringt. */
function nextDailyNummer(prefix, state) {
  const now = new Date();
  const yyyy = String(now.getFullYear());
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const heute = `${yyyy}-${mm}-${dd}`;
  const zaehler = state.datum === heute ? (Number(state.zaehler) || 0) + 1 : 1;
  const nummer = `${prefix || ''}${yyyy}${dd}${mm}${String(zaehler).padStart(2, '0')}`;
  return { nummer, datum: heute, zaehler };
}

/**
 * Vergibt eine neue Kundennummer nach demselben Schema wie die Verwaltungs-
 * Software (kunden.js) - liest/aktualisiert denselben Zähler in den globalen
 * Einstellungen, damit keine Dopplungen zwischen App und Website-Leads
 * entstehen. Best-Effort: bei zeitgleich eintreffenden Leads ist ein seltener
 * doppelter Zählerschritt möglich (keine echte Transaktion) - für die geringe
 * Lead-Frequenz unkritisch. Schlägt die Vergabe fehl, wird der Kunde trotzdem
 * angelegt, nur ohne Nummer (Nummer lässt sich jederzeit nachtragen) - ein
 * einzelner Lead darf daran nicht komplett scheitern.
 */
async function vergebeKundennummer({ accessToken, projectId }) {
  try {
    const settings = (await firestoreGetDoc({ accessToken, projectId, collection: 'einstellungen', id: 'global' })) || {};
    const { nummer, datum, zaehler } = nextDailyNummer('', { datum: settings.kundeNummerDatum, zaehler: settings.kundeNummerZaehler });
    await firestorePatchFields({ accessToken, projectId, collection: 'einstellungen', id: 'global', fields: { kundeNummerDatum: datum, kundeNummerZaehler: zaehler } });
    return nummer;
  } catch (err) {
    console.error('Kundennummer-Vergabe fehlgeschlagen, Kunde wird ohne Nummer angelegt:', err);
    return '';
  }
}

// --- Kunden-Farbe (1:1 Logik aus verwaltung/js/utils.js farbeAusText() +
// die KUNDEN_FARBEN-Palette aus kunden.js/leadpipeline.js übernommen). ---

const KUNDEN_FARBEN = ['#6b7280', '#2b7fd6', '#1f8a4c', '#f0a020', '#8e44ad', '#c0392b', '#14b8a6', '#e91e8c'];

function farbeAusText(text, palette) {
  let hash = 0;
  const str = text || '';
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
}

// --- Wallbox-Anfrage: lesbare Zusammenfassung + grobe Lead-Klassifizierung ---

const LABELS = {
  nutzung: { privat: 'Privat', gewerblich: 'Gewerblich' },
  stellplatz: { garage: 'Garage', carport: 'Carport', aussen: 'Außenstellplatz', tiefgarage: 'Tiefgarage', mfh: 'Mehrfamilienhaus' },
  erdarbeiten: { ja: 'Ja', nein: 'Nein', unbekannt: 'Weiß nicht' },
  leistung: { '11kw': '11 kW', '22kw': '22 kW', offen: 'Noch offen' },
  zaehlerschrankAlter: { neu: 'Unter 10 Jahre', mittel: '10–30 Jahre', alt: 'Über 30 Jahre', unbekannt: 'Weiß nicht' },
  freierPlatz: { ja: 'Ja', nein: 'Nein', unbekannt: 'Weiß nicht' },
  objektart: { efh: 'Einfamilienhaus', dhh: 'Doppelhaushälfte', rh: 'Reihenhaus', mfh: 'Mehrfamilienhaus', gewerbe: 'Gewerbeobjekt' },
  zeitraum: { sofort: 'Sofort', '4wochen': 'Innerhalb 4 Wochen', '3monate': 'Innerhalb 3 Monate', offen: 'Noch offen' },
};

function fmtEUR(n) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n || 0);
}

/** Grobe Lead-Qualitäts-Einstufung (A-D) nach Dringlichkeit + Klarheit der Angaben. */
function klassifiziereLead(payload) {
  const zeitraum = payload.antworten?.zeitraum;
  const dringend = zeitraum === 'sofort' || zeitraum === '4wochen';
  const klar = payload.kostenspanne?.ampel === 'gruen';
  if (dringend && klar) return 'A';
  if (dringend || klar) return 'B';
  if (zeitraum === '3monate') return 'C';
  return 'D';
}

function buildBeschreibung(payload) {
  const a = payload.antworten || {};
  const ks = payload.kostenspanne || {};
  const leadKlasse = klassifiziereLead(payload);
  const zeilen = [
    `[Lead ${leadKlasse}] Wallbox-Anfrage über den Online-Kostenschätzer (${new Date().toLocaleDateString('de-DE')})`,
    '',
    `Kostenspanne: ${fmtEUR(ks.von)} – ${fmtEUR(ks.bis)} (${ks.ampel === 'gruen' ? 'gute Datenlage' : 'einige Angaben noch unklar'})`,
    '',
    `Nutzung: ${LABELS.nutzung[a.nutzung] || a.nutzung || '–'}`,
    `Anzahl Ladepunkte: ${a.anzahlLadepunkte ?? '–'}`,
    `Stellplatz: ${LABELS.stellplatz[a.stellplatz] || a.stellplatz || '–'}`,
    `Entfernung zum Zählerschrank: ${a.entfernungUnbekannt ? 'unbekannt' : (a.entfernungM != null ? a.entfernungM + ' m' : '–')}`,
    `Erdarbeiten nötig: ${LABELS.erdarbeiten[a.erdarbeiten] || a.erdarbeiten || '–'}`,
    `Ladeleistung: ${LABELS.leistung[a.leistung] || a.leistung || '–'}`,
    `Lastmanagement gewünscht: ${a.lastmanagement ? 'Ja' : 'Nein'}`,
    `PV-Überschussladen gewünscht: ${a.pvUeberschuss ? 'Ja' : 'Nein'}`,
    `Zählerschrank-Alter: ${LABELS.zaehlerschrankAlter[a.zaehlerschrankAlter] || a.zaehlerschrankAlter || '–'}`,
    `Freier Platz im Zählerschrank: ${LABELS.freierPlatz[a.freierPlatz] || a.freierPlatz || '–'}`,
    `Photovoltaik vorhanden: ${a.photovoltaikVorhanden ? 'Ja' : 'Nein'}`,
    `Objektart: ${LABELS.objektart[a.objektart] || a.objektart || '–'}`,
    `Gewünschter Zeitraum: ${LABELS.zeitraum[a.zeitraum] || a.zeitraum || '–'}`,
    `PLZ/Ort: ${[a.plz, a.ort].filter(Boolean).join(' ') || '–'}`,
  ];
  // Zusatzfelder aus dem eigenständigen Wallbox-Kostenschätzer
  // (wallbox-kostenschaetzer.html) - im älteren, schmaleren Fragebogen
  // (falls dieser noch irgendwo verlinkt ist) einfach nicht vorhanden und
  // werden dann übersprungen.
  if (a.leitungVorhanden) zeilen.push(`Leitung vom Zählerschrank vorhanden: ${LABELS.erdarbeiten[a.leitungVorhanden] || a.leitungVorhanden}`);
  if (a.erdungssystem && a.erdungssystem !== 'unbekannt') zeilen.push(`Erdungssystem: ${a.erdungssystem}`);
  if (Array.isArray(a.wallboxAnforderungen) && a.wallboxAnforderungen.length) zeilen.push(`Weitere Anforderungen: ${a.wallboxAnforderungen.join(', ')}`);
  if (a.wallboxWunschmodell) zeilen.push(`Wunschmodell: ${a.wallboxWunschmodell}`);
  if (payload.kontakt?.nachricht) zeilen.push('', `Nachricht: ${payload.kontakt.nachricht}`);
  return zeilen.join('\n');
}

// --- Elektro-Kostenrechner (elektro-kostenrechner.html, modul: "elektro-komplett") ---
// Anders als der einzelne Wallbox-Fragebogen deckt dieser Konfigurator viele
// Themen gleichzeitig ab - statt für jedes einzelne Antwortfeld ein eigenes
// Label zu pflegen (wie bei LABELS/buildBeschreibung oben für Wallbox), nutzt
// dieser Zweig die vom Frontend mitgesendete "positionen"-Liste (Label +
// Kostenspanne je Baustein, siehe assets/elektro-konfigurator.js
// berechnePositionen()) - die ist ohnehin für die Anzeige im Browser gedacht
// und eignet sich 1:1 auch für die lesbare Zusammenfassung hier.
function klassifiziereElektroKomplettLead(payload) {
  const a = payload.antworten || {};
  const grossprojekt = (payload.kostenspanne?.bis || 0) >= 15000;
  const klar = a.projektart === 'neubau' && (a.pvGewuenscht !== 'ja' || a.dachzugang === 'gut');
  if (grossprojekt && klar) return 'A';
  if (grossprojekt || klar) return 'B';
  return 'C';
}

const PROJEKTART_LABEL = { neubau: 'Neubau', kernsanierung: 'Kernsanierung', teilsanierung: 'Teilsanierung', anbau: 'Anbau & Aufstockung', einzelne: 'Einzelne Bereiche' };
const GEBAEUDEART_LABEL = { efh: 'Einfamilienhaus', dhh: 'Doppelhaushälfte', rh: 'Reihenhaus', mfh: 'Mehrfamilienhaus', wohnung: 'Wohnung', gewerbe: 'Gewerbeeinheit' };

/** Zählt erfasste Räume (feste Typen + eigene, siehe assets/elektro-konfigurator.js state.rooms/customRooms) für die Lead-Zusammenfassung. */
function zaehleRaeume(a) {
  const feste = Object.values(a.rooms || {}).reduce((s, r) => s + (r.count || 0), 0);
  const eigene = (a.customRooms || []).reduce((s, r) => s + (r.count || 0), 0);
  return feste + eigene;
}

function buildElektroKomplettBeschreibung(payload) {
  const a = payload.antworten || {};
  const ks = payload.kostenspanne || {};
  const positionen = Array.isArray(payload.positionen) ? payload.positionen : [];
  const leadKlasse = klassifiziereElektroKomplettLead(payload);
  const zeilen = [
    `[Lead ${leadKlasse}] Elektro-Kostenrechner-Anfrage (${new Date().toLocaleDateString('de-DE')})`,
    '',
    `Geschätzte Gesamtinvestition: ${fmtEUR(ks.von)} – ${fmtEUR(ks.bis)}`,
    '',
    'Positionen:',
    ...positionen.map((p) => `- ${p.label}: ${fmtEUR(p.von)} – ${fmtEUR(p.bis)}`),
    '',
    `Projektart: ${PROJEKTART_LABEL[a.projektart] || a.projektart || '–'}`,
    `Gebäudeart: ${GEBAEUDEART_LABEL[a.gebaeudeart] || a.gebaeudeart || '–'}`,
    `Wohnfläche: ${a.wohnflaeche ?? '–'} m² · ${(a.geschosseListe || []).length || '–'} Vollgeschoss(e) · ${zaehleRaeume(a)} Räume erfasst`,
    `Keller: ${a.keller ?? '–'} · Garage/Carport: ${a.garage ?? '–'}`,
    `PLZ/Ort: ${[payload.kontakt?.plz, payload.kontakt?.ort].filter(Boolean).join(' ') || '–'}`,
  ];
  if (a.wallbox && a.wallbox !== 'keine') {
    const anf = Array.isArray(a.wallboxAnforderungen) ? a.wallboxAnforderungen.join(', ') : '';
    zeilen.push(
      '',
      'Wallbox-Details:',
      `- Stellplatz: ${a.stellplatz || '–'} · Entfernung Zählerschrank: ${a.wallboxEntfernungM ?? '–'} m · Ladeleistung: ${a.wallboxLeistung || '–'}`,
      `- Tiefbauarbeiten nötig: ${a.wallboxErdarbeiten || '–'} · Leitung vorhanden: ${a.wallboxLeitungVorhanden || '–'} · Erdungssystem: ${a.erdungssystem || '–'}`,
      `- Zusatzanforderungen: ${anf || 'keine'}`,
    );
    if (a.wallboxWunschmodell) zeilen.push(`- Wunschmodell: ${a.wallboxWunschmodell}`);
  }
  if (payload.kontakt?.nachricht) zeilen.push('', `Nachricht: ${payload.kontakt.nachricht}`);
  return zeilen.join('\n');
}

// --- Allgemeines Kontaktformular (index.html) ---

// Erkennt Werbespam im freien Nachrichtenfeld (z.B. die verbreitete "wir
// entfernen Ihre negativen Google-Bewertungen"-Masche) - bewusst nur bei
// MEHREREN starken Signalen zusammen (>= 2 Treffer), damit eine echte
// Kundenanfrage, die zufällig eines der Wörter enthält (z.B. "ich habe eine
// schlechte Bewertung gelesen"), nicht fälschlich verworfen wird. Kein
// Einzelwort-Abgleich, sondern typische Formulierungen/Muster dieser
// Betrugsmasche.
const SPAM_SIGNALE = [
  /negative[nr]?\s+(google-?)?bewertungen/i,
  /1-?stern-?bewertungen/i,
  /bewertungen\s+(entfernen|löschen)/i,
  /seo-?services?/i,
  /google\s*ads\s*management/i,
  /facebook-?bewertungen/i,
  /wa\.me\//i,
  /100\s*%\s*garantie/i,
];
function istWerbespam(nachricht) {
  const text = (nachricht || '').toLowerCase();
  return SPAM_SIGNALE.filter((regex) => regex.test(text)).length >= 2;
}

const kurz = (v, n) => String(v ?? '').trim().slice(0, n);

function kontaktAdresse(payload) {
  return [kurz(payload.strasse, 120), [kurz(payload.plz, 10), kurz(payload.ort, 80)].filter(Boolean).join(' ')].filter(Boolean).join(', ');
}

function kontaktTermin(payload) {
  const datum = /^\d{4}-\d{2}-\d{2}$/.test(String(payload.terminDatum || '')) ? payload.terminDatum.split('-').reverse().join('.') : '';
  return [datum, kurz(payload.terminZeitfenster, 60)].filter(Boolean).join(', ');
}

function buildKontaktBeschreibung(payload) {
  const zeilen = [
    `Anfrage über das Kontaktformular auf der Website (${new Date().toLocaleDateString('de-DE')})`,
    '',
    `Leistung: ${payload.service || '–'}`,
    payload.firma ? `Firma: ${kurz(payload.firma, 120)}` : null,
    kontaktAdresse(payload) ? `Adresse: ${kontaktAdresse(payload)}` : null,
    kontaktTermin(payload) ? `Wunschtermin: ${kontaktTermin(payload)}` : null,
    payload.anzahlBetriebsmittel ? `Anzahl Betriebsmittel/Anlagen: ${kurz(payload.anzahlBetriebsmittel, 20)}` : null,
    payload.anlagenart ? `Anlagenart: ${kurz(payload.anlagenart, 120)}` : null,
    '',
    'Nachricht:',
    payload.nachricht || '–',
  ];
  // Optionale Zeilen ohne Wert (null) fallen weg, Leerzeilen bleiben als Absatz
  return zeilen.filter((z) => z !== null).join('\n');
}

/**
 * Datensatz für Berger KI (bergerKi/gemeinsam/anfragen/{id}): eine Website-
 * Anfrage, die das Büro dort als Kunde + Projekt übernimmt oder verwirft.
 * Alle Texte gekürzt, weil das Formular öffentlich ist.
 */
function anfrageFuerBergerKi({ id, quelle, payload = {}, kontakt = {}, beschreibung = '', werkoraKundeId = '', werkoraProjektId = '', jetzt = new Date() }) {
  const istKontakt = quelle === 'kontakt';
  return {
    id,
    quelle,
    status: 'neu',
    name: kurz(istKontakt ? payload.name : `${kontakt.vorname || ''} ${kontakt.nachname || ''}`, 120),
    firma: kurz(istKontakt ? payload.firma : kontakt.firma, 120),
    email: kurz(istKontakt ? payload.email : kontakt.email, 160),
    telefon: kurz(istKontakt ? payload.telefon : kontakt.telefon, 60),
    strasse: kurz(istKontakt ? payload.strasse : (kontakt.strasse || payload.antworten?.strasse), 120),
    plz: kurz(istKontakt ? payload.plz : (kontakt.plz || payload.antworten?.plz), 10),
    ort: kurz(istKontakt ? payload.ort : (kontakt.ort || payload.antworten?.ort), 80),
    leistung: kurz(istKontakt ? payload.service : (quelle === 'wallbox' ? 'Wallbox' : 'Elektro-Kostenrechner'), 80),
    terminDatum: istKontakt && /^\d{4}-\d{2}-\d{2}$/.test(String(payload.terminDatum || '')) ? payload.terminDatum : '',
    terminZeitfenster: istKontakt ? kurz(payload.terminZeitfenster, 60) : '',
    nachricht: kurz(istKontakt ? payload.nachricht : '', 5000),
    beschreibung: kurz(beschreibung, 8000),
    eingegangenAm: jetzt.toISOString(),
    werkoraKundeId,
    werkoraProjektId,
  };
}

/**
 * Sendet eine Best-Effort-WhatsApp-Benachrichtigung an den Geschäftsinhaber
 * über Twilio, sobald ein neuer Lead angelegt wurde. Rein informativ - ohne
 * gesetzte Twilio-Secrets passiert einfach nichts (kein Fehler), und ein
 * fehlgeschlagener Versand lässt die eigentliche Lead-Anlage unangetastet
 * (dieselbe additive Best-Effort-Philosophie wie sendeWerkoraLead in
 * assets/script.js für die Formspree/Werkora-Parallelität).
 */
async function sendeLeadBenachrichtigung(env, text) {
  const fehlendeSecrets = ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_WHATSAPP_FROM', 'TWILIO_WHATSAPP_TO'].filter((k) => !env[k]);
  if (fehlendeSecrets.length) {
    console.error(`WhatsApp-Benachrichtigung übersprungen - fehlende Secrets: ${fehlendeSecrets.join(', ')}`);
    return;
  }
  try {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`)}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ From: env.TWILIO_WHATSAPP_FROM, To: env.TWILIO_WHATSAPP_TO, Body: text }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error(`Twilio-WhatsApp-Benachrichtigung fehlgeschlagen (${res.status}): ${errText.slice(0, 300)}`);
    } else {
      console.log('WhatsApp-Benachrichtigung erfolgreich an Twilio übergeben.');
    }
  } catch (err) {
    console.error('Twilio-WhatsApp-Benachrichtigung: Netzwerkfehler', err);
  }
}

/**
 * Berger KI: Push-Benachrichtigung "Neue Anfrage" ans Büro auslösen. Läuft
 * über die Service-Bindung KI_ANGEBOTE (wrangler.toml), weil sich zwei Worker
 * nicht direkt über workers.dev aufrufen dürfen (Cloudflare-Fehler 1042).
 * Der KI-Worker prüft selbst, dass die Anfrage frisch in der Datenbank steht,
 * und meldet jede nur einmal. Best-Effort: ohne Bindung passiert nichts.
 */
async function meldeAnfragePush(env, id, { timeoutMs = 5000 } = {}) {
  if (typeof env.KI_ANGEBOTE?.fetch !== 'function') return false;
  try {
    const res = await env.KI_ANGEBOTE.fetch('https://ki-angebote.internal/berger-ki/api/push/anfrage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) console.error(`Berger-KI-Push für Anfrage fehlgeschlagen (${res.status}).`);
    return res.ok;
  } catch (err) {
    console.error('Berger-KI-Push für Anfrage: Netzwerkfehler', err?.message || err);
    return false;
  }
}

/**
 * Schreibt Kunde + Projekt für einen Lead nach Firestore (gemeinsam für beide
 * Formular-Arten). "kunde" wird ohne "farbe" übergeben - die wird hier aus
 * der frisch vergebenen kundeId berechnet (wie im ursprünglichen
 * Wallbox-Pfad).
 */
async function legeLeadAn({ env, kunde, projekt, anfrage = null }) {
  const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const accessToken = await getGoogleAccessToken(serviceAccount, 'https://www.googleapis.com/auth/datastore');
  const kundeId = crypto.randomUUID();
  const projektId = crypto.randomUUID();
  const kundennummer = await vergebeKundennummer({ accessToken, projectId: serviceAccount.project_id });
  await firestoreWriteDoc({ accessToken, projectId: serviceAccount.project_id, collection: 'kunden', id: kundeId, data: { ...kunde, kundennummer, farbe: farbeAusText(kundeId, KUNDEN_FARBEN), createdAt: new Date().toISOString() } });
  await firestoreWriteDoc({ accessToken, projectId: serviceAccount.project_id, collection: 'projekte', id: projektId, data: { ...projekt, kundeId } });
  if (anfrage) {
    const id = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
    try {
      await firestoreWriteDoc({ accessToken, projectId: serviceAccount.project_id, collection: 'bergerKi/gemeinsam/anfragen', id, data: anfrageFuerBergerKi({ ...anfrage, id, werkoraKundeId: kundeId, werkoraProjektId: projektId }) });
      await meldeAnfragePush(env, id);
    } catch (err) {
      console.error('Berger-KI-Anfrage nicht gespeichert (Werkora-Lead ist angelegt):', err.message);
    }
  }
  await sendeLeadBenachrichtigung(env, [
    `📩 Neuer Lead: ${kunde.firma}`,
    projekt.titel,
    kunde.telefon ? `Tel: ${kunde.telefon}` : '',
    kunde.email ? `E-Mail: ${kunde.email}` : '',
  ].filter(Boolean).join('\n'));
}

// Zusätzliche benannte Exporte rein für lokale Unit-Tests (reine Funktionen,
// ohne Netzwerkzugriff) - der Cloudflare-Worker-Laufzeit stört das nicht,
// die Plattform ruft ausschließlich den default-Export auf.
export { toFirestoreValue, toFirestoreFields, buildBeschreibung, klassifiziereLead, farbeAusText, buildElektroKomplettBeschreibung, klassifiziereElektroKomplettLead, istWerbespam, buildKontaktBeschreibung, anfrageFuerBergerKi, meldeAnfragePush };

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin, env);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers });
    if (!getAllowedOrigins(env).includes(origin)) {
      return jsonResponse({ error: 'Origin nicht erlaubt.' }, 403, headers);
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const rateLimit = await pruefeRateLimit(env, ip);
    if (!rateLimit.erlaubt) {
      const istKonfigurationsproblem = rateLimit.grund !== 'limit_ueberschritten';
      return jsonResponse({
        error: istKonfigurationsproblem
          ? 'Dienst vorübergehend nicht erreichbar (Rate-Limiter nicht eingerichtet).'
          : 'Zu viele Anfragen. Bitte kurz warten und erneut versuchen.',
      }, istKonfigurationsproblem ? 503 : 429, headers);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Ungültiger Request-Body.' }, 400, headers);
    }

    // Anti-Spam: verdächtig schnell abgesendet (ein Mensch braucht für den
    // 7-Schritte-Assistenten bzw. das Kontaktformular realistisch mehrere
    // Sekunden). Bot nicht warnen, dass er erkannt wurde - einfach "ok" ohne
    // wirklich etwas anzulegen.
    //
    // Das Honeypot-Feld (body.website) fließt bewusst NICHT mehr allein in
    // diese Entscheidung ein: Browser-Autofill befüllt es bei echten Nutzern
    // gelegentlich fälschlich (beobachtet mit Chrome, das das Feld anhand
    // des - für Menschen unsichtbaren - Labels "Firma" erkennt und trotz
    // autocomplete="off" aus dem gespeicherten Profil ausfüllt). Ein allein
    // darauf gestütztes Verwerfen hätte damit echte Leads stillschweigend
    // verschluckt. Nur in Kombination mit einer zu schnellen Absendezeit
    // gilt ein befülltes Honeypot-Feld als zusätzliches Bot-Indiz.
    const ladezeitMs = typeof body.ladezeitMs === 'number' ? body.ladezeitMs : 0;
    const zuSchnell = ladezeitMs < 3000;
    if (zuSchnell || (body.website && ladezeitMs < 10000)) {
      return jsonResponse({ ok: true }, 200, headers);
    }

    if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      return jsonResponse({ error: 'Worker ist nicht korrekt eingerichtet (FIREBASE_SERVICE_ACCOUNT_JSON fehlt).' }, 500, headers);
    }

    if (body.formTyp === 'kontakt') {
      if (!body.name || !body.email) {
        return jsonResponse({ error: 'Bitte Name und E-Mail angeben.' }, 400, headers);
      }
      // Wie bei der Bot-Erkennung oben: stillschweigend verwerfen, ohne dem
      // Absender zu zeigen, dass er erkannt wurde - legt keinen Kunden/Lead an.
      if (istWerbespam(body.nachricht)) {
        return jsonResponse({ ok: true }, 200, headers);
      }
      try {
        await legeLeadAn({
          env,
          kunde: {
            firma: body.name,
            ansprechpartner: '',
            telefon: body.telefon || '',
            email: body.email,
            plz: kurz(body.plz, 10),
            ort: kurz(body.ort, 80),
            status: 'lead',
            // Dieselbe Beschreibung wie im Projekt auch hier im Kunden-Notizfeld,
            // damit Leistung + Nachricht direkt in der Lead-Pipeline (Kunden-Ansicht)
            // sichtbar sind, statt nur im separaten Projekte-Board.
            notizen: buildKontaktBeschreibung(body),
          },
          projekt: {
            titel: `Kontaktanfrage${body.service ? ': ' + body.service : ''} (Website)`,
            status: 'neue-anfrage',
            bereich: 'auftrag',
            kategorieId: 'auftrag-elektroinstallation',
            gewerk: 'elektro',
            beschreibung: buildKontaktBeschreibung(body),
            mitarbeiterIds: [],
            farbe: '',
            markeId: '',
            createdAt: new Date().toISOString(),
          },
          anfrage: { quelle: 'kontakt', payload: body, beschreibung: buildKontaktBeschreibung(body) },
        });
        return jsonResponse({ ok: true }, 200, headers);
      } catch (err) {
        return jsonResponse({ error: err.message || 'Unbekannter Fehler' }, 500, headers);
      }
    }

    const kontakt = body.kontakt || {};
    if (!kontakt.vorname || !kontakt.nachname || !kontakt.email) {
      return jsonResponse({ error: 'Bitte Vorname, Nachname und E-Mail angeben.' }, 400, headers);
    }
    if (!body.datenschutzEinwilligung) {
      return jsonResponse({ error: 'Einwilligung zur Datenverarbeitung erforderlich.' }, 400, headers);
    }

    // Zwei Module teilen sich diesen Zweig: der ältere, schmale
    // Wallbox-Fragebogen (kein "modul"-Feld, Altbestand) und der neue, breite
    // Elektro-Kostenrechner (modul: "elektro-komplett", deckt Beleuchtung,
    // Energie/PV/Speicher/Wärmepumpe/Klima, Wallbox und Netzwerk/Sicherheit/
    // Außen in einem Assistenten ab, siehe elektro-kostenrechner.html).
    const istElektroKomplett = body.modul === 'elektro-komplett';
    const beschreibung = istElektroKomplett ? buildElektroKomplettBeschreibung(body) : buildBeschreibung(body);
    const titel = istElektroKomplett ? 'Elektro-Kostenrechner-Anfrage (Website)' : 'Wallbox-Anfrage (Website)';

    try {
      const vollerName = `${kontakt.vorname} ${kontakt.nachname}`.trim();
      // PLZ/Ort liegen je nach Formular an unterschiedlichen Stellen im
      // Payload (Wallbox-Fragebogen: antworten.plz/ort, Elektro-Kostenrechner:
      // kontakt.plz/ort) - bisher wurden beide nur als Freitext in der
      // Beschreibung mitgeschickt, nie als eigene Kunden-Felder.
      const plz = istElektroKomplett ? (kontakt.plz || '') : (body.antworten?.plz || '');
      const ort = istElektroKomplett ? (kontakt.ort || '') : (body.antworten?.ort || '');
      await legeLeadAn({
        env,
        kunde: {
          firma: vollerName,
          ansprechpartner: '',
          telefon: kontakt.telefon || '',
          email: kontakt.email,
          plz, ort,
          status: 'lead',
          // s. Kommentar im "kontakt"-Zweig oben - dieselbe Beschreibung wie im
          // Projekt auch hier im Kunden-Notizfeld für die Lead-Pipeline-Ansicht.
          notizen: beschreibung,
        },
        projekt: {
          titel,
          status: 'neue-anfrage',
          bereich: 'auftrag',
          kategorieId: 'auftrag-elektroinstallation',
          gewerk: 'elektro',
          beschreibung,
          mitarbeiterIds: [],
          farbe: '',
          markeId: '',
          createdAt: new Date().toISOString(),
        },
        anfrage: { quelle: istElektroKomplett ? 'elektro-komplett' : 'wallbox', payload: body, kontakt, beschreibung },
      });
      return jsonResponse({ ok: true }, 200, headers);
    } catch (err) {
      return jsonResponse({ error: err.message || 'Unbekannter Fehler' }, 500, headers);
    }
  },
};
