// Google-Kalender: Projekttermine in einen Google-Kalender übertragen (einseitig,
// Berger KI ist führend) und belegte Zeiten aus dem Kalender für die
// Terminvorschläge lesen. Berechtigung: nur Kalendertermine
// (calendar.events). Eigene Termine sind am erweiterten Merkmal bergerKi=1
// erkennbar; nur diese werden geändert oder gelöscht.
// Im Demo-Modus (?anbindung=demo) liegt der Kalender in localStorage
// kk-demo-kalender.
import { DEMO_MODUS } from './config.js';
import { mail, dauer } from './mail.js';
import { KALENDER_AUS_KEY } from './googledauer.js';

const DEMO = DEMO_MODUS && new URLSearchParams(globalThis.location?.search || '').get('anbindung') === 'demo';
const SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const TOKEN = 'kk-google-kalender';
const API = 'https://www.googleapis.com/calendar/v3';
const ZONE = 'Europe/Berlin';

// ---------------------------------------------------------------------------
// Reine Funktionen
// ---------------------------------------------------------------------------
const hex = (s) => [...new TextEncoder().encode(String(s))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Feste Termin-ID für Google (base32hex: 0–9, a–v): gleiche ID = gleicher Termin. */
export const eventId = (projektId, terminId) => `bk${hex(`${projektId}:${terminId}`)}`.slice(0, 1000);

function fnv(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

const plusTag = (iso) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const plusStunde = (u) => { const [h, m] = u.split(':').map(Number); return `${String(Math.min(23, h + 1)).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };

/**
 * Google-Termin zu einem Projekttermin. kunde: Name/Telefon für die
 * Beschreibung, appUrl: Link zurück ins Projekt.
 */
export function terminZuEvent(p, t, { kunde = null, appUrl = '' } = {}) {
  const name = kunde ? ([kunde.firma, [kunde.vorname, kunde.nachname].filter(Boolean).join(' ')].filter(Boolean).join(' – ')) : '';
  const ort = [p.strasse, [p.plz, p.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || [kunde?.strasse, [kunde?.plz, kunde?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const beschreibung = [
    p.titel || p.angebot?.betreff || '',
    name ? `Kunde: ${name}` : '',
    kunde?.mobil || kunde?.telefon ? `Telefon: ${kunde.mobil || kunde.telefon}` : '',
    t.notiz || '',
    appUrl ? `Crafturio: ${appUrl}#/p/${encodeURIComponent(p.id)}` : '',
  ].filter(Boolean).join('\n');
  const zeit = t.von
    ? { start: { dateTime: `${t.datum}T${t.von}:00`, timeZone: ZONE }, end: { dateTime: `${t.datum}T${t.bis && t.bis > t.von ? t.bis : plusStunde(t.von)}:00`, timeZone: ZONE } }
    : { start: { date: t.datum }, end: { date: plusTag(t.datum) } };
  const body = {
    id: eventId(p.id, t.id),
    summary: `${t.titel || 'Termin'}${name ? ` – ${name}` : ''}`.slice(0, 250),
    location: ort.slice(0, 250),
    description: beschreibung.slice(0, 4000),
    ...zeit,
    status: 'confirmed',
  };
  return { ...body, extendedProperties: { private: { bergerKi: '1', projektId: String(p.id), hash: fnv(JSON.stringify(body)) } } };
}

/** Alle Projekttermine im Zeitfenster als Google-Termine. */
export function gewuenschteEvents(projekte, kunden, { von, bis, appUrl = '' }) {
  const kundeById = Object.fromEntries((kunden || []).map((k) => [k.id, k]));
  return (projekte || []).filter((p) => !p._geloescht).flatMap((p) => (p.termine || [])
    .filter((t) => t?.id && /^\d{4}-\d{2}-\d{2}$/.test(t.datum || '') && t.datum >= von && t.datum <= bis)
    .map((t) => terminZuEvent(p, t, { kunde: kundeById[p.kundeId], appUrl })));
}

/**
 * Was zu tun ist: neue und geänderte Termine schreiben, Termine von Berger KI,
 * die es im Projekt nicht mehr gibt, löschen. vorhanden: Google-Termine mit
 * bergerKi=1 im Zeitfenster.
 */
export function abgleichPlan(gewuenscht, vorhanden) {
  const da = new Map((vorhanden || []).filter((e) => e.status !== 'cancelled').map((e) => [e.id, e]));
  const soll = new Set(gewuenscht.map((e) => e.id));
  const schreiben = gewuenscht.filter((e) => da.get(e.id)?.extendedProperties?.private?.hash !== e.extendedProperties.private.hash);
  const loeschen = [...da.values()].filter((e) => e.extendedProperties?.private?.bergerKi === '1' && !soll.has(e.id)).map((e) => e.id);
  return { schreiben, loeschen, unveraendert: gewuenscht.length - schreiben.length };
}

const berlin = new Intl.DateTimeFormat('sv-SE', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
const ortszeit = (iso) => { const s = berlin.format(new Date(iso)); return { datum: s.slice(0, 10), uhr: s.slice(11, 16) }; };

/**
 * Belegte Zeiten aus Google-Terminen (ohne eigene von Berger KI, ohne
 * abgesagte und als „frei“ markierte) im Format der Projekttermine.
 */
export function belegtAusEvents(events) {
  const out = [];
  for (const e of events || []) {
    if (e.status === 'cancelled' || e.transparency === 'transparent' || e.extendedProperties?.private?.bergerKi === '1') continue;
    if (e.start?.date) {
      for (let d = e.start.date; d < (e.end?.date || plusTag(e.start.date)); d = plusTag(d)) out.push({ datum: d, von: '', bis: '' });
    } else if (e.start?.dateTime) {
      const a = ortszeit(e.start.dateTime);
      const b = ortszeit(e.end?.dateTime || e.start.dateTime);
      if (b.datum === a.datum) out.push({ datum: a.datum, von: a.uhr, bis: b.uhr > a.uhr ? b.uhr : '' });
      else {
        out.push({ datum: a.datum, von: a.uhr, bis: '23:59' });
        for (let d = plusTag(a.datum); d < b.datum; d = plusTag(d)) out.push({ datum: d, von: '', bis: '' });
        if (b.uhr > '00:00') out.push({ datum: b.datum, von: '00:00', bis: b.uhr });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Google-API (bzw. Demo im localStorage)
// ---------------------------------------------------------------------------
function token() {
  try {
    const e = JSON.parse(localStorage.getItem(TOKEN) || 'null');
    if (e?.token && e.ablauf > Date.now() + 60000) return e.token;
  } catch { /* kaputt = keiner */ }
  return null;
}

const demoAlle = () => JSON.parse(localStorage.getItem('kk-demo-kalender') || '{}');
const demoSchreib = (a) => localStorage.setItem('kk-demo-kalender', JSON.stringify(a));

async function api(pfad, { methode = 'GET', body } = {}) {
  // Dauerhafte Verbindung (googledauer.js): vor Ablauf still erneuern
  if (dauer.an() && (!token() || dauer.faellig())) await dauer.erneuern();
  const t = token();
  if (!t) throw Object.assign(new Error('Google-Kalender nicht verbunden.'), { code: 'kein-token' });
  const holen = (x) => fetch(`${API}${pfad}`, {
    method: methode,
    headers: { Authorization: `Bearer ${x}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let res = await holen(t);
  if (res.status === 401 && dauer.an()) { localStorage.removeItem(TOKEN); if (await dauer.erneuern() && token()) res = await holen(token()); }
  if (res.status === 401) { localStorage.removeItem(TOKEN); throw Object.assign(new Error('Google-Sitzung abgelaufen – bitte den Kalender erneut verbinden.'), { code: 'kein-token' }); }
  if (res.status === 403) throw Object.assign(new Error('Google erlaubt den Kalenderzugriff nicht. In der Google Cloud Console die „Google Calendar API“ aktivieren und den Bereich „calendar.events“ freigeben.'), { code: 'verboten', status: 403 });
  if (!res.ok) throw Object.assign(new Error(`Google Kalender antwortet mit ${res.status}: ${(await res.text().catch(() => '')).slice(0, 160)}`), { status: res.status });
  return res.status === 204 ? null : res.json();
}

const kal = (id) => `/calendars/${encodeURIComponent(id || 'primary')}`;
const zeitraum = (von, bis) => `timeMin=${encodeURIComponent(`${von}T00:00:00Z`)}&timeMax=${encodeURIComponent(`${plusTag(bis)}T00:00:00Z`)}`;

export const kalender = {
  demo: DEMO,
  /** Ob jetzt ohne Rückfrage gearbeitet werden kann. */
  bereit() { return DEMO || !!token(); },
  /** Client-ID vorhanden (Google-Anmeldung eingerichtet)? Vor dem Klick aufrufen. */
  async vorbereiten() { return DEMO || !!(await mail.googleClientId()); },
  /** Berechtigung für Kalendertermine holen (nur nach einem Klick). */
  async verbinden() {
    if (DEMO || token()) return true;
    localStorage.removeItem(KALENDER_AUS_KEY);
    if (dauer.an() && await dauer.erneuern() && token()) return true;
    const clientId = await mail.googleClientId();
    if (!clientId || !globalThis.google?.accounts?.oauth2) throw new Error('Google ist noch nicht eingerichtet: Unter Benutzer & Rollen → Verbindungen bzw. in Werkora die Google-Client-ID eintragen.');
    return new Promise((resolve, reject) => {
      const c = globalThis.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: SCOPE,
        callback: (r) => {
          if (r.error) { reject(new Error(r.error_description || r.error)); return; }
          if (!String(r.scope || '').includes('calendar')) { reject(new Error('Ohne Zugriff auf den Kalender geht es nicht – bitte bei Google den Haken für Kalender setzen.')); return; }
          localStorage.setItem(TOKEN, JSON.stringify({ token: r.access_token, ablauf: Date.now() + (Number(r.expires_in) || 3600) * 1000 - 30000 }));
          resolve(true);
        },
        error_callback: (e) => reject(new Error(e?.message || 'Google-Anmeldung abgebrochen.')),
      });
      c.requestAccessToken({ prompt: '' });
    });
  },
  trennen() {
    const t = token();
    localStorage.removeItem(TOKEN);
    // Dauerhafte Verbindung: nur den Kalender hier abschalten – ein Widerruf
    // bei Google würde auch Gmail trennen (gemeinsame Freigabe).
    if (dauer.an()) { localStorage.setItem(KALENDER_AUS_KEY, '1'); return; }
    if (t && globalThis.google?.accounts?.oauth2?.revoke) globalThis.google.accounts.oauth2.revoke(t, () => {});
  },

  /** Termine im Zeitfenster; nurEigene: nur die von Berger KI. */
  async termine({ kalenderId = 'primary', von, bis, nurEigene = false }) {
    if (DEMO) {
      return Object.values(demoAlle()).filter((e) => (!nurEigene || e.extendedProperties?.private?.bergerKi === '1')
        && (e.start?.date || e.start?.dateTime || '').slice(0, 10) <= bis && (e.end?.date || e.end?.dateTime || '').slice(0, 10) >= von);
    }
    const liste = [];
    let seite = '';
    do {
      const r = await api(`${kal(kalenderId)}/events?${zeitraum(von, bis)}&singleEvents=true&maxResults=2500${nurEigene ? '&privateExtendedProperty=bergerKi%3D1' : ''}${seite ? `&pageToken=${encodeURIComponent(seite)}` : ''}`);
      liste.push(...(r.items || []));
      seite = r.nextPageToken || '';
    } while (seite && liste.length < 10000);
    return liste;
  },

  /** Termin anlegen oder ändern (feste ID; abgesagte werden wiederbelebt). */
  async schreibe(kalenderId, ev) {
    if (DEMO) { const a = demoAlle(); a[ev.id] = ev; demoSchreib(a); return; }
    try {
      await api(`${kal(kalenderId)}/events/${ev.id}`, { methode: 'PUT', body: ev });
    } catch (err) {
      if (err.status !== 404) throw err;
      await api(`${kal(kalenderId)}/events`, { methode: 'POST', body: ev });
    }
  },

  async loesche(kalenderId, id) {
    if (DEMO) { const a = demoAlle(); delete a[id]; demoSchreib(a); return; }
    try { await api(`${kal(kalenderId)}/events/${id}`, { methode: 'DELETE' }); } catch (err) { if (![404, 410].includes(err.status)) throw err; }
  },

  /**
   * Abgleich: schreibt/löscht nur Termine von Berger KI. Liefert
   * { geschrieben, geloescht, unveraendert, fehler }.
   */
  async abgleichen({ kalenderId = 'primary', projekte, kunden, von, bis, appUrl = '' }) {
    const gewuenscht = gewuenschteEvents(projekte, kunden, { von, bis, appUrl });
    const vorhanden = await this.termine({ kalenderId, von, bis, nurEigene: true });
    const plan = abgleichPlan(gewuenscht, vorhanden);
    const fehler = [];
    let geschrieben = 0, geloescht = 0;
    for (const ev of plan.schreiben) {
      try { await this.schreibe(kalenderId, ev); geschrieben++; } catch (err) { if (err.code === 'kein-token' || err.code === 'verboten') throw err; fehler.push(`${ev.summary}: ${err.message}`); }
    }
    for (const id of plan.loeschen) {
      try { await this.loesche(kalenderId, id); geloescht++; } catch (err) { if (err.code === 'kein-token' || err.code === 'verboten') throw err; fehler.push(err.message); }
    }
    return { geschrieben, geloescht, unveraendert: plan.unveraendert, fehler };
  },

  /** Belegte Zeiten aus dem Kalender (für Terminvorschläge). */
  async belegt({ kalenderId = 'primary', von, bis }) {
    return belegtAusEvents(await this.termine({ kalenderId, von, bis }));
  },
};
