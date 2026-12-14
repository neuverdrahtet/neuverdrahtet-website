// Anbindung an Werkora (gleiche Firebase-Datenbank, Sammlungen kunden und
// angebote) und an Lexware Office (über den Lexware-Worker, dessen Adresse
// und App-Secret in einstellungen/global stehen). Beides ist nur aktiv, wenn
// config.js es einschaltet (CONFIG.werkora / CONFIG.lexware).
//
// Im Demo-Modus lässt sich beides mit ?anbindung=demo simulieren (für Tests):
// Werkora liegt dann in localStorage, Lexware-Aufrufe werden nur protokolliert.
import { CONFIG, DEMO_MODUS } from './config.js';
import { getFirestore, doc, getDoc, getDocs, setDoc, collection } from '../vendor/firebase/firebase-firestore.js';
import { app } from './auth.js';

const DEMO = DEMO_MODUS && new URLSearchParams(globalThis.location?.search || '').get('anbindung') === 'demo';

function neueId() {
  return (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/-/g, '').slice(0, 20);
}

// ---------------------------------------------------------------------------
// Werkora
// ---------------------------------------------------------------------------
function demoWerkora() {
  const key = (s) => `kk-demo-werkora:${s}`;
  const lies = (s) => { try { return JSON.parse(localStorage.getItem(key(s)) || '{}'); } catch { return {}; } };
  return {
    async liste(s) { return Object.values(lies(s)); },
    async lies(s, id) { return lies(s)[id] || null; },
    async schreibe(s, obj, uid) {
      const alle = lies(s);
      const alt = alle[obj.id];
      alle[obj.id] = { ...obj, geaendertVon: uid, geaendertAm: new Date().toISOString(), erstelltVon: alt?.erstelltVon || uid };
      localStorage.setItem(key(s), JSON.stringify(alle));
    },
  };
}

function firestoreWerkora() {
  const db = () => getFirestore(app());
  const sauber = (o) => JSON.parse(JSON.stringify(o));
  return {
    async liste(s) { return (await getDocs(collection(db(), s))).docs.map((d) => ({ ...d.data(), id: d.id })); },
    async lies(s, id) { const d = await getDoc(doc(db(), s, id)); return d.exists() ? { ...d.data(), id: d.id } : null; },
    // Werkora-Regeln verlangen bei kunden/angebote eine echte Wer-Zuordnung
    // (geaendertVon = eigenes Konto, erstelltVon unverändert).
    async schreibe(s, obj, uid) {
      const alt = await this.lies(s, obj.id);
      await setDoc(doc(db(), s, obj.id), sauber({ ...obj, geaendertVon: uid, geaendertAm: new Date().toISOString(), erstelltVon: alt?.erstelltVon || uid }));
    },
  };
}

const werkoraImpl = DEMO ? demoWerkora() : (!DEMO_MODUS && CONFIG.werkora ? firestoreWerkora() : null);

export const werkora = {
  verfuegbar: !!werkoraImpl,
  neueId,
  /** Alle (nicht gelöschten) Werkora-Kunden. */
  async kunden() {
    return (await werkoraImpl.liste('kunden')).filter((k) => !k._geloescht);
  },
  /** Alle (nicht gelöschten) Einträge einer Werkora-Sammlung (projekte, termine, zeiterfassung, ...). */
  async liste(s) {
    return (await werkoraImpl.liste(s)).filter((x) => !x._geloescht);
  },
  /** Wie liste(), aber leer statt Fehler, wenn die Rolle die Sammlung nicht lesen darf (z. B. rechnungen). */
  async listeOderLeer(s) {
    try { return await this.liste(s); } catch (err) { console.warn(`Werkora ${s}:`, err?.message || err); return []; }
  },
  /**
   * Mitarbeiter: Name/Farbe aus mitarbeiterOeffentlich (für alle Rollen lesbar),
   * Wochenstunden aus mitarbeiter (nur Admin/Büro), soweit lesbar.
   */
  async mitarbeiter() {
    const [oeff, voll] = await Promise.all([this.listeOderLeer('mitarbeiterOeffentlich'), this.listeOderLeer('mitarbeiter')]);
    const vollById = Object.fromEntries(voll.map((m) => [m.id, m]));
    const ids = new Set([...oeff.map((m) => m.id), ...voll.map((m) => m.id)]);
    return [...ids].map((id) => {
      const o = oeff.find((m) => m.id === id) || {};
      const v = vollById[id] || {};
      return { id, name: o.name || v.name || '', farbe: o.farbe || v.farbe || '', wochenstunden: v.wochenstunden, ausgeschieden: !!(v.austrittsdatum && v.austrittsdatum < new Date().toISOString().slice(0, 10)) };
    }).filter((m) => m.name);
  },
  /**
   * Rolle des angemeldeten Kontos aus Werkora (users/{uid}: role, mitarbeiterId).
   * null, wenn nicht lesbar. Im Demo: ?rolle=mitarbeiter&ma=<id>.
   */
  async meineRolle(uid) {
    if (DEMO) {
      const q = new URLSearchParams(globalThis.location?.search || '');
      return q.get('rolle') ? { role: q.get('rolle'), mitarbeiterId: q.get('ma') || '', name: q.get('nutzer') || '' } : { role: 'admin', mitarbeiterId: '' };
    }
    try {
      const u = await werkoraImpl.lies('users', uid);
      return u ? { role: u.role || '', mitarbeiterId: u.mitarbeiterId || '', name: u.name || u.displayName || '' } : null;
    } catch (err) { console.warn('Werkora users:', err?.message || err); return null; }
  },
  /** Werkora-Einstellungen (einstellungen/global), z. B. agbText und widerrufText; null, wenn nicht lesbar. */
  async einstellungen() {
    try { return await werkoraImpl.lies('einstellungen', 'global'); } catch (err) { console.warn('Werkora einstellungen:', err?.message || err); return null; }
  },
  lies: (s, id) => werkoraImpl.lies(s, id),
  schreibe: (s, obj, uid) => werkoraImpl.schreibe(s, obj, uid),
};

// ---------------------------------------------------------------------------
// Lexware (über den Lexware-Worker)
// ---------------------------------------------------------------------------
let zugang = null;
async function lexwareZugang() {
  if (zugang) return zugang;
  const c = CONFIG.lexware;
  const [samm, id] = c.pfad.split('/');
  const d = await getDoc(doc(getFirestore(app()), samm, id));
  const daten = d.exists() ? d.data() : {};
  const url = daten[c.urlFeld], secret = daten[c.secretFeld];
  if (!url || !secret) throw new Error('Lexware ist noch nicht eingerichtet: In Werkora unter Einstellungen → lexoffice-Verbindung Worker-Adresse und App-Secret eintragen.');
  zugang = { url, secret };
  return zugang;
}

async function demoLexware(action, params) {
  const log = JSON.parse(localStorage.getItem('kk-demo-lexware') || '[]');
  log.push({ action, ...params });
  localStorage.setItem('kk-demo-lexware', JSON.stringify(log));
  if (action === 'contacts') return { contacts: log.filter((l) => l.action === 'contact-create').map((l, i) => ({ id: `demo-kontakt-${i + 1}`, ...l.contact })) };
  if (action === 'contact-create') return { id: `demo-kontakt-${log.filter((l) => l.action === 'contact-create').length}` };
  if (action === 'quotation-draft') return { id: `demo-angebot-${log.length}` };
  if (action === 'sales-voucher-create') return { voucherId: `demo-beleg-${log.length}`, dateiFehler: '' };
  return {};
}

async function lexwareAufruf(action, params = {}) {
  if (DEMO) return demoLexware(action, params);
  const { url, secret } = await lexwareZugang();
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-App-Secret': secret },
      body: JSON.stringify({ action, ...params }),
    });
  } catch {
    throw new Error('Lexware-Verbindung nicht erreichbar. Bitte Internetverbindung prüfen.');
  }
  const daten = await res.json().catch(() => null);
  if (!res.ok) throw new Error(daten?.error || `Lexware-Fehler (${res.status})`);
  return daten;
}

async function blobBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export const lexware = {
  verfuegbar: DEMO || (!DEMO_MODUS && !!CONFIG.lexware),
  sucheKontakte: async (name) => (await lexwareAufruf('contacts', { name })).contacts || [],
  legeKontaktAn: async (contact) => (await lexwareAufruf('contact-create', { contact })).id,
  angebotsentwurf: async (quotation) => (await lexwareAufruf('quotation-draft', { quotation })).id,
  async bucheRechnung(voucher, pdf) {
    const extra = pdf ? { fileBase64: await blobBase64(pdf.blob), fileMime: 'application/pdf', fileName: pdf.dateiname } : {};
    return lexwareAufruf('sales-voucher-create', { voucher, ...extra });
  },
};
