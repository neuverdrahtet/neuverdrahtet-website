// Angebot per Link (<linkSammlung>/{token}) und Terminvorschläge per Link
// (<terminSammlung>/{token}): öffentliche Dokumente. Wer den
// Schlüssel kennt (32 Zufallszeichen, nur im #-Teil der Adresse), darf das
// Angebot bis zum Ablauf lesen und genau einmal annehmen oder ablehnen
// (siehe firestore.rules). Im Demo-Modus im localStorage dieses Browsers.
import { CONFIG, DEMO_MODUS } from './config.js';
import { initializeApp, getApps } from '../vendor/firebase/firebase-app.js';
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp } from '../vendor/firebase/firebase-firestore.js';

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
      const daten = { ...sauber(inhalt), token, uid };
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
