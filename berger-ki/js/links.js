// Angebot per Link (<linkSammlung>/{token}) und Terminvorschläge per Link
// (<terminSammlung>/{token}): öffentliche Dokumente. Wer den
// Schlüssel kennt (32 Zufallszeichen, nur im #-Teil der Adresse), darf das
// Angebot bis zum Ablauf lesen und genau einmal annehmen oder ablehnen
// (siehe firestore.rules). Im Demo-Modus im localStorage dieses Browsers.
import { CONFIG, DEMO_MODUS } from './config.js';

// Betrieb (Mandant), dem neue Links gehören – setzt die App nach dem Login
// (setzeLinkBetrieb). Die öffentlichen Seiten brauchen ihn nicht.
let linkBetrieb = '';
export function setzeLinkBetrieb(b) { linkBetrieb = String(b || ''); }
const aktuellerBetrieb = () => linkBetrieb;
import { initializeApp, getApps } from '../vendor/firebase/firebase-app.js';
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp, collection, addDoc, getDocs } from '../vendor/firebase/firebase-firestore.js';

const db = () => getFirestore(getApps()[0] || initializeApp(CONFIG.firebase));
const iso = (t) => (t?.toDate ? t.toDate().toISOString() : t || '');
const sauber = (o) => JSON.parse(JSON.stringify(o));

/**
 * Kundenseite meldet dem KI-Server "beantwortet" (Push ans Büro). Der Server
 * prüft am Link-Dokument selbst, ob die Antwort frisch ist - hier nur
 * Best-Effort ohne Rückmeldung an den Kunden.
 */
export function meldeAntwort(meldeUrl, art, token) {
  if (DEMO_MODUS || !meldeUrl) return;
  let u;
  try { u = new URL(meldeUrl); } catch { return; }
  if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) return;
  fetch(u.href, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ art, token }), keepalive: true }).catch(() => {});
}

/**
 * Öffentliche Links einer Sammlung; seite = Kundenseite neben der App.
 */
function linkSpeicher({ SAMMLUNG, DEMO_KEY, seite, art }) {
  const ref = (token) => doc(db(), SAMMLUNG, token);
  const demoAlle = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY) || '{}'); } catch { return {}; } };
  const demoSchreib = (alle) => localStorage.setItem(DEMO_KEY, JSON.stringify(alle));

  return {
    verfuegbar: true,

    /** 24 Zufallsbytes als base64url = 32 Zeichen. */
    neuerToken() {
      const b = crypto.getRandomValues(new Uint8Array(24));
      return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    },

    /** Adresse der Kundenseite (liegt neben der App). */
    url(token) { return new URL(`${seite}#${token}`, location.href).href; },

    async erstelle(token, uid, inhalt) {
      const daten = { ...sauber(inhalt), token, uid, ...(aktuellerBetrieb() ? { mandant: aktuellerBetrieb() } : {}) };
      if (DEMO_MODUS) { const alle = demoAlle(); alle[token] = { ...daten, erstelltAm: new Date().toISOString() }; demoSchreib(alle); return; }
      await setDoc(ref(token), { ...daten, ablaufAm: Timestamp.fromDate(new Date(inhalt.ablaufAm)), erstelltAm: serverTimestamp() });
    },

    /** Liefert das Link-Dokument oder null (unbekannt, abgelaufen, gelöscht). */
    async lies(token, { alsKunde = false } = {}) {
      if (!/^[\w-]{32,}$/.test(token || '')) return null;
      if (DEMO_MODUS) {
        const l = demoAlle()[token] || null;
        return l && alsKunde && l.ablaufAm < new Date().toISOString() ? null : l;
      }
      try {
        const s = await getDoc(ref(token));
        if (!s.exists()) return null;
        const d = s.data();
        return { ...d, ablaufAm: iso(d.ablaufAm), erstelltAm: iso(d.erstelltAm), antwortAm: iso(d.antwortAm) };
      } catch (err) {
        if (err?.code === 'permission-denied') return null;
        throw err;
      }
    },

    /**
     * Antwort des Kunden, z. B. status 'angenommen' (mit Unterschrift) oder 'abgelehnt'.
     * meldeUrl (aus dem Link): danach den Betrieb per Push benachrichtigen.
     */
    async antworte(token, status, antwort, { meldeUrl = '' } = {}) {
      await this.speichereAntwort(token, status, antwort);
      meldeAntwort(meldeUrl, art, token);
    },

    async speichereAntwort(token, status, antwort) {
      if (DEMO_MODUS) {
        const alle = demoAlle();
        const l = alle[token];
        if (!l || l.status !== 'offen' || l.ablaufAm < new Date().toISOString()) throw new Error('Dieser Link ist nicht mehr gültig.');
        alle[token] = { ...l, status, antwort: sauber(antwort), antwortAm: new Date().toISOString() };
        demoSchreib(alle);
        return;
      }
      try {
        await updateDoc(ref(token), { status, antwort: sauber(antwort), antwortAm: serverTimestamp() });
      } catch (err) {
        if (err?.code === 'permission-denied') throw new Error('Dieser Link ist nicht mehr gültig oder wurde bereits beantwortet.');
        throw err;
      }
    },

    async loesche(token) {
      if (DEMO_MODUS) { const alle = demoAlle(); delete alle[token]; demoSchreib(alle); return; }
      await deleteDoc(ref(token)).catch((e) => { if (e?.code !== 'not-found') throw e; });
    },
  };
}

export const links = linkSpeicher({ SAMMLUNG: CONFIG.linkSammlung || 'angebotLinks', DEMO_KEY: 'kk-demo-links', seite: 'angebot.html', art: 'angebot' });

/** Terminvorschläge per Link (Kunde wählt einen Termin), siehe firestore.rules. */
export const terminLinks = linkSpeicher({ SAMMLUNG: CONFIG.terminSammlung || 'terminLinks', DEMO_KEY: 'kk-demo-terminlinks', seite: 'termin.html', art: 'termin' });

/** Rechnung online ansehen und bezahlen (rechnungLinks/{token}); "bezahlt" setzt nur der KI-Server. */
export const rechnungLinks = linkSpeicher({ SAMMLUNG: CONFIG.rechnungSammlung || 'rechnungLinks', DEMO_KEY: 'kk-demo-rechnungslinks', seite: 'rechnung.html', art: 'rechnung' });

/** Kundenzufriedenheit per Link (umfrage.html#token), siehe firestore.rules. */
export const umfrageLinks = linkSpeicher({ SAMMLUNG: CONFIG.umfrageSammlung || 'umfrageLinks', DEMO_KEY: 'kk-demo-umfragen', seite: 'umfrage.html', art: 'umfrage' });

/**
 * Kundenportal (<portalSammlung>/{token}): Stand für den Kunden, PDFs unter
 * dateien/{id}, Nachrichten des Kunden unter nachrichten/{id}. Den Stand
 * schreibt nur der Betrieb; der Kunde liest und schreibt Nachrichten.
 */
function portalSpeicher({ SAMMLUNG, DEMO_KEY, seite }) {
  const ref = (token, ...rest) => doc(db(), SAMMLUNG, token, ...rest);
  const demoAlle = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY) || '{}'); } catch { return {}; } };
  const demoSchreib = (alle) => localStorage.setItem(DEMO_KEY, JSON.stringify(alle));
  const demoAendern = (token, f) => { const alle = demoAlle(); if (!alle[token]) throw new Error('Portal nicht gefunden.'); f(alle[token]); demoSchreib(alle); };
  const gueltig = (token) => /^[\w-]{32,}$/.test(token || '');

  return {
    neuerToken: links.neuerToken,
    url(token) { return new URL(`${seite}#${token}`, location.href).href; },

    /** Stand anlegen oder ersetzen (inhalt.ablaufAm als ISO-Datum). */
    async schreibe(token, uid, inhalt) {
      const daten = { ...sauber(inhalt), token, uid, status: 'aktiv', ...(aktuellerBetrieb() ? { mandant: aktuellerBetrieb() } : {}) };
      if (DEMO_MODUS) {
        const alle = demoAlle();
        alle[token] = { ...daten, dateien: alle[token]?.dateien || {}, nachrichten: alle[token]?.nachrichten || {}, aktualisiertAm: new Date().toISOString() };
        demoSchreib(alle);
        return;
      }
      await setDoc(ref(token), { ...daten, ablaufAm: Timestamp.fromDate(new Date(inhalt.ablaufAm)), aktualisiertAm: serverTimestamp() });
    },

    /** Stand oder null (unbekannt, abgelaufen, zurückgezogen). */
    async lies(token, { alsKunde = false } = {}) {
      if (!gueltig(token)) return null;
      if (DEMO_MODUS) {
        const p = demoAlle()[token];
        if (!p || (alsKunde && p.ablaufAm < new Date().toISOString())) return null;
        const { dateien, nachrichten, ...rest } = p;
        return rest;
      }
      try {
        const s = await getDoc(ref(token));
        if (!s.exists()) return null;
        const d = s.data();
        return { ...d, ablaufAm: iso(d.ablaufAm), aktualisiertAm: iso(d.aktualisiertAm) };
      } catch (err) {
        if (err?.code === 'permission-denied') return null;
        throw err;
      }
    },

    async dateiSchreiben(token, id, datei) {
      if (DEMO_MODUS) { demoAendern(token, (p) => { p.dateien[id] = sauber(datei); }); return; }
      await setDoc(ref(token, 'dateien', id), sauber(datei));
    },

    /** { name, inhalt (Data-URL) } oder null */
    async dateiLies(token, id) {
      if (!gueltig(token) || !/^[\w-]{1,120}$/.test(id || '')) return null;
      if (DEMO_MODUS) return demoAlle()[token]?.dateien?.[id] || null;
      try {
        const s = await getDoc(ref(token, 'dateien', id));
        return s.exists() ? s.data() : null;
      } catch (err) {
        if (err?.code === 'permission-denied') return null;
        throw err;
      }
    },

    async dateiLoeschen(token, id) {
      if (DEMO_MODUS) { demoAendern(token, (p) => { delete p.dateien[id]; }); return; }
      await deleteDoc(ref(token, 'dateien', id));
    },

    /** Kunde schreibt dem Betrieb; meldeUrl: Push ans Büro (Best-Effort). */
    async sendeNachricht(token, n, { meldeUrl = '' } = {}) {
      if (DEMO_MODUS) {
        const id = links.neuerToken().slice(0, 20);
        const alle = demoAlle();
        const p = alle[token];
        if (!p || p.ablaufAm < new Date().toISOString()) throw new Error('Dieses Kundenportal ist nicht mehr gültig.');
        p.nachrichten[id] = { ...sauber(n), am: new Date().toISOString(), status: 'neu' };
        demoSchreib(alle);
        return id;
      }
      let r;
      try {
        r = await addDoc(collection(db(), SAMMLUNG, token, 'nachrichten'), { ...sauber(n), am: serverTimestamp(), status: 'neu' });
      } catch (err) {
        if (err?.code === 'permission-denied') throw new Error('Dieses Kundenportal ist nicht mehr gültig.');
        throw err;
      }
      if (meldeUrl) {
        try {
          const u = new URL(meldeUrl);
          if (u.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(u.hostname)) {
            fetch(u.href, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ art: 'portal', token, id: r.id }), keepalive: true }).catch(() => {});
          }
        } catch { /* ungültige Adresse */ }
      }
      return r.id;
    },

    /** Nachrichten eines Portals (nur Betrieb), neueste zuerst. */
    async nachrichten(token) {
      if (DEMO_MODUS) return Object.entries(demoAlle()[token]?.nachrichten || {}).map(([id, n]) => ({ id, ...n })).sort((a, b) => String(b.am).localeCompare(String(a.am)));
      const s = await getDocs(collection(db(), SAMMLUNG, token, 'nachrichten'));
      return s.docs.map((d) => ({ id: d.id, ...d.data(), am: iso(d.data().am) })).sort((a, b) => String(b.am).localeCompare(String(a.am)));
    },

    async nachrichtStatus(token, id, status) {
      if (DEMO_MODUS) { demoAendern(token, (p) => { if (p.nachrichten[id]) p.nachrichten[id].status = status; }); return; }
      await updateDoc(ref(token, 'nachrichten', id), { status });
    },

    /** Portal mit Dateien und Nachrichten entfernen. */
    async loesche(token) {
      if (DEMO_MODUS) { const alle = demoAlle(); delete alle[token]; demoSchreib(alle); return; }
      for (const sub of ['dateien', 'nachrichten']) {
        const s = await getDocs(collection(db(), SAMMLUNG, token, sub)).catch(() => null);
        await Promise.all((s?.docs || []).map((d) => deleteDoc(d.ref)));
      }
      await deleteDoc(ref(token)).catch((e) => { if (e?.code !== 'not-found') throw e; });
    },
  };
}

export const portale = portalSpeicher({ SAMMLUNG: CONFIG.portalSammlung || 'kundenPortale', DEMO_KEY: 'kk-demo-portale', seite: 'portal.html' });
