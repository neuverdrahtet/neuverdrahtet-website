// Aufrufe an den KI-Server (worker/).
import { CONFIG } from './config.js';
import { idToken, app } from './auth.js';
import { getFirestore, doc, getDoc } from '../vendor/firebase/firebase-firestore.js';
import { verbindung } from './verbindungen.js';

let apiUrl = CONFIG.kiApiUrl;

/** Worker-Adresse ggf. aus Firestore lesen (CONFIG.kiApiUrlAusFirestore). */
async function basisUrl() {
  if (verbindung('kiApiUrl')) return verbindung('kiApiUrl');
  if (apiUrl) return apiUrl;
  const quelle = CONFIG.kiApiUrlAusFirestore;
  if (!quelle) return '';
  const snap = await getDoc(doc(getFirestore(app()), ...quelle.pfad.split('/'))).catch(() => null);
  const wert = snap?.exists() ? String(snap.data()[quelle.feld] || '').trim().replace(/\/$/, '') : '';
  if (wert) apiUrl = wert + (quelle.anhang || '');
  return apiUrl;
}

// KI-Protokoll (Runde 32): die App meldet hier jeden Aufruf; was protokolliert
// wird (nur Metadaten), entscheidet kiassistent.js. Fehler im Protokoll
// stören den Aufruf nie.
let protokollFn = null;
export function setzeKiProtokoll(fn) { protokollFn = typeof fn === 'function' ? fn : null; }
function melde(x) { try { protokollFn?.(x); } catch { /* egal */ } }

async function anfrage(pfad, opts = {}) {
  const start = Date.now();
  try {
    const ergebnis = await anfrageRoh(pfad, opts);
    if (opts.method === 'POST') melde({ pfad, body: opts.body || {}, ergebnis, dauerMs: Date.now() - start });
    return ergebnis;
  } catch (fehler) {
    // Nicht gesendet (z. B. kein KI-Server eingerichtet): nichts zu protokollieren
    if (opts.method === 'POST' && !fehler.lokal) melde({ pfad, body: opts.body || {}, fehler, dauerMs: Date.now() - start });
    throw fehler;
  }
}

async function anfrageRoh(pfad, { method = 'GET', body } = {}) {
  const basis = await basisUrl();
  if (!basis) throw Object.assign(new Error('KI-Server ist nicht eingerichtet (Worker-Adresse fehlt).'), { lokal: true });
  const token = await idToken();
  let res;
  try {
    res = await fetch(basis.replace(/\/$/, '') + pfad, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Keine Verbindung zum KI-Server. Bitte Internetverbindung prüfen.');
  }
  let data = null;
  try { data = await res.json(); } catch { /* leer */ }
  if (!res.ok) {
    const err = new Error(data?.error || `Fehler (${res.status})`);
    err.status = res.status;
    err.kontingent = data?.kontingent;
    throw err;
  }
  return data;
}

/** Adresse des KI-Servers (für Rücksprünge, z. B. IDS-Connect). */
export const kiServerBasis = () => basisUrl().then((b) => String(b || '').replace(/\/$/, ''));

export const ki = {
  kontingent: () => anfrage('/api/kontingent'),
  /** KI-Verbrauch und Budget des Betriebs (Runde 25e) */
  stand: () => anfrage('/api/ki/stand'),
  /** Betrieb des Kontos ins Anmelde-Token übernehmen (Dateiablage je Betrieb) */
  betriebAbgleichen: () => anfrage('/api/konto/betrieb', { method: 'POST', body: {} }),
  /** Push-Benachrichtigungen (siehe push.js) */
  push: {
    schluessel: () => anfrage('/api/push/schluessel'),
    status: (body) => anfrage('/api/push/status', { method: 'POST', body }),
    abo: (body) => anfrage('/api/push/abo', { method: 'POST', body }),
    abmelden: (body) => anfrage('/api/push/abmelden', { method: 'POST', body }),
    senden: (body) => anfrage('/api/push/senden', { method: 'POST', body }),
    morgen: (body) => anfrage('/api/push/morgen', { method: 'POST', body }),
    budget: (body) => anfrage('/api/push/budget', { method: 'POST', body }),
    budgetZeit: (body) => anfrage('/api/push/budget-zeit', { method: 'POST', body }),
    woche: (body) => anfrage('/api/push/woche', { method: 'POST', body }),
  },
  /** Online bezahlen: Stripe-Konto des Betriebs (Schlüssel bleibt beim Server, siehe worker/zahlung.js) */
  zahlung: {
    status: () => anfrage('/api/zahlung/status', { method: 'POST', body: {} }),
    einrichten: (schluessel) => anfrage('/api/zahlung/einrichten', { method: 'POST', body: { schluessel } }),
    entfernen: () => anfrage('/api/zahlung/entfernen', { method: 'POST', body: {} }),
    pruefen: (token, art = '') => anfrage('/api/zahlung/pruefen', { method: 'POST', body: art ? { token, art } : { token } }),
  },
  /** Dauerhafte Google-Verbindung (Dauer-Freigabe bleibt beim Server, siehe worker/google.js) */
  google: {
    status: () => anfrage('/api/google/status', { method: 'POST', body: {} }),
    verbinden: (code) => anfrage('/api/google/verbinden', { method: 'POST', body: { code } }),
    token: () => anfrage('/api/google/token', { method: 'POST', body: {} }),
    trennen: () => anfrage('/api/google/trennen', { method: 'POST', body: {} }),
  },
  /** Pro-Abo: Stripe-Checkout bzw. Kundenportal öffnen (nur wenn der Server es anbietet). */
  aboCheckout: () => anfrage('/api/abo/checkout', { method: 'POST', body: { zurueck: location.origin + location.pathname } }),
  aboPortal: () => anfrage('/api/abo/portal', { method: 'POST', body: { zurueck: location.origin + location.pathname } }),
  bericht: ({ beschreibung, positionen, stichworte, gewerke }) => anfrage('/api/bericht', {
    method: 'POST',
    body: { beschreibung, stichworte, gewerke, positionen: (positionen || []).map((p) => ({ bezeichnung: p.bezeichnung, menge: p.menge, einheit: p.einheit })) },
  }),
  /** Antwortvorschlag auf eine Kunden-E-Mail (zählt nicht zum Kontingent). */
  antwort: ({ beschreibung, stichworte, gewerke, betrieb }) => anfrage('/api/antwort', { method: 'POST', body: { beschreibung, stichworte, gewerke, betrieb } }),
  /** Eingangsrechnung (Foto als JPEG/PNG/WebP oder PDF, jeweils als data:-URL) auslesen; zählt nicht zum Kontingent. */
  beleg: ({ datei }) => anfrage('/api/beleg', { method: 'POST', body: { datei } }),
  /** Partnerauftrag (Screenshot/PDF als data:-URL oder E-Mail-Text) auslesen; zählt nicht zum Kontingent. */
  auftrag: ({ datei, text }) => anfrage('/api/auftrag', { method: 'POST', body: datei ? { datei } : { text } }),
  /** Angesagte Maße in Aufmaß-Zeilen umwandeln (zählt nicht zum Kontingent). */
  aufmass: ({ text, einheit, bezeichnung }) => anfrage('/api/aufmass', { method: 'POST', body: { text, einheit, bezeichnung } }),
  /** Belegtexte ins Englische übersetzen (Liste rein, gleich lange Liste raus; zählt nicht zum Kontingent). */
  uebersetzen: ({ texte, ziel }) => anfrage('/api/uebersetzen', { method: 'POST', body: ziel ? { texte, ziel } : { texte } }),
  gliederung: ({ positionen, beschreibung }) => anfrage('/api/gliederung', { method: 'POST', body: { positionen, beschreibung } }),
  spalten: ({ art, felder, kopf, beispiele }) => anfrage('/api/spalten', { method: 'POST', body: { art, felder, kopf, beispiele } }),
  /** Lieferanten-Preisliste auslesen: { datei } (Foto/PDF als data:-URL) oder { text } (Tabelle); zählt nicht zum Kontingent. */
  preisliste: ({ datei, text }) => anfrage('/api/preisliste', { method: 'POST', body: datei ? { datei } : { text } }),
  fragen: ({ beschreibung, ort, bilder, gewerke }) => anfrage('/api/fragen', { method: 'POST', body: { beschreibung, ort, bilder, gewerke } }),
  kalkulation: ({ beschreibung, antworten, ort, bilder, betrieb, preise }) => anfrage('/api/kalkulation', {
    method: 'POST',
    body: {
      beschreibung, antworten, ort, bilder,
      gewerke: betrieb.gewerke,
      stundensatz: Number(betrieb.stundensatz) || 0,
      materialaufschlag: Number(betrieb.materialaufschlag) || 0,
      kleinunternehmer: !!betrieb.kleinunternehmer,
      katalog: (preise || []).map((p) => ({ bezeichnung: p.bezeichnung, einheit: p.einheit, preis: p.preis })),
    },
  }),
};
