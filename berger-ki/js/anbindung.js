// Anbindung an Werkora (gleiche Firebase-Datenbank, Sammlungen kunden und
// angebote) und an Lexware Office (über den Lexware-Worker, dessen Adresse
// und App-Secret in einstellungen/global stehen). Beides ist nur aktiv, wenn
// config.js es einschaltet (CONFIG.werkora / CONFIG.lexware).
//
// Im Demo-Modus lässt sich beides mit ?anbindung=demo simulieren (für Tests):
// Werkora liegt dann in localStorage, Lexware-Aufrufe werden nur protokolliert.
import { CONFIG, DEMO_MODUS } from './config.js';
import { getFirestore, doc, getDoc, getDocs, setDoc, collection, getDocFromCache, getDocsFromCache, onSnapshot } from '../vendor/firebase/firebase-firestore.js';
import { liveSammlungen } from './livecache.js';
import { leseMitFrist } from './offline.js';
import { app } from './auth.js';
import { verbindung } from './verbindungen.js';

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

let werkoraBeenden = () => {};
/** Live-Verbindungen zu Werkora schließen (Abmelden). */
export function werkoraLiveBeenden() { werkoraBeenden(); }

function firestoreWerkora() {
  const db = () => getFirestore(app());
  const sauber = (o) => JSON.parse(JSON.stringify(o));
  const daten = (d) => ({ ...d.data(), id: d.id });
  // Live-Zwischenspeicher (livecache.js): wiederholte Abfragen (Startseite) ohne Server-Anfrage
  const live = liveSammlungen({
    beobachten: (s, weiter, fehler) => onSnapshot(collection(db(), s), { includeMetadataChanges: true }, weiter, fehler),
    lesen: (s) => { const q = collection(db(), s); return leseMitFrist(() => getDocs(q), () => getDocsFromCache(q)); },
    umwandeln: (snap) => snap.docs.map(daten),
    docVon: (snap, id) => { const d = snap.docs.find((x) => x.id === id); return d ? daten(d) : null; },
  });
  werkoraBeenden = () => live.beenden();
  return {
    async liste(s) { return live.list(s); },
    async lies(s, id) { const r = doc(db(), s, id); const d = await leseMitFrist(() => getDoc(r), () => getDocFromCache(r)); return d.exists() ? { ...d.data(), id: d.id } : null; },
    // Werkora-Regeln verlangen bei kunden/angebote eine echte Wer-Zuordnung
    // (geaendertVon = eigenes Konto, erstelltVon unverändert).
    async schreibe(s, obj, uid) {
      const alt = await this.lies(s, obj.id);
      live.geschrieben(s);
      try { await setDoc(doc(db(), s, obj.id), sauber({ ...obj, geaendertVon: uid, geaendertAm: new Date().toISOString(), erstelltVon: alt?.erstelltVon || uid })); } finally { live.geschrieben(s); }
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
  if (verbindung('lexwareUrl') && verbindung('lexwareSecret')) return { url: verbindung('lexwareUrl'), secret: verbindung('lexwareSecret') };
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

// Demo-Bestand für die Datenübernahme (kk-demo-lexware-daten überschreibt ihn in Tests).
function demoLexwareDaten() {
  try { const d = JSON.parse(localStorage.getItem('kk-demo-lexware-daten') || 'null'); if (d) return d; } catch { /* Standard */ }
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const pos = (name, unitName, quantity, netAmount, type = 'custom') => ({ type, name, unitName, quantity, unitPrice: { currency: 'EUR', netAmount, taxRatePercentage: 19 } });
  return {
    contacts: [
      { id: id(1), roles: { customer: { number: 10001 } }, company: { name: 'Demo Hausverwaltung GmbH', contactPersons: [{ salutation: 'Frau', firstName: 'Petra', lastName: 'Lex', primary: true }] }, addresses: { billing: [{ street: 'Ruhrallee 5', zip: '45138', city: 'Essen' }] }, emailAddresses: { business: ['verwaltung@example.org'] } },
      { id: id(2), roles: { customer: { number: 10002 } }, person: { salutation: 'Herr', firstName: 'Tim', lastName: 'Beispiel' }, addresses: { billing: [{ street: 'Am Park 2', zip: '45128', city: 'Essen' }] } },
    ],
    articles: [
      { id: id(11), type: 'PRODUCT', title: 'Schuko-Steckdose UP', unitName: 'Stk.', price: { netPrice: 14.9, taxRate: 19 } },
      { id: id(12), type: 'SERVICE', title: 'Elektriker-Stunde', unitName: 'Std.', price: { netPrice: 62, taxRate: 19 } },
    ],
    quotation: [
      { id: id(21), voucherNumber: 'AG0001', voucherDate: '2026-10-01T00:00:00.000+02:00', voucherStatus: 'open', expirationDate: '2026-10-31T00:00:00.000+01:00', address: { contactId: id(1), name: 'Demo Hausverwaltung GmbH' }, title: 'Treppenhausbeleuchtung LED', taxConditions: { taxType: 'net' }, lineItems: [pos('LED-Leuchte Treppenhaus', 'Stk.', 6, 89), pos('Montage', 'Std.', 5, 62, 'service')] },
    ],
    invoice: [
      { id: id(31), voucherNumber: 'RE0001', voucherDate: '2026-09-15T00:00:00.000+02:00', voucherStatus: 'paid', address: { contactId: id(2), name: 'Tim Beispiel' }, title: 'Unterverteilung Keller', taxConditions: { taxType: 'net' }, paymentConditions: { paymentTermDuration: 14 }, lineItems: [pos('Unterverteilung 2-reihig', 'Stk.', 1, 240), pos('Montage', 'Std.', 4, 62, 'service')] },
      { id: id(32), voucherNumber: 'RE0002', voucherDate: '2026-11-20T00:00:00.000+01:00', voucherStatus: 'open', address: { contactId: id(1), name: 'Demo Hausverwaltung GmbH' }, title: 'Reparatur Klingelanlage', taxConditions: { taxType: 'net' }, paymentConditions: { paymentTermDuration: 14 }, lineItems: [pos('Klingeltaster', 'Stk.', 2, 35), pos('Fehlersuche', 'Std.', 2, 62, 'service')] },
      { id: id(33), voucherNumber: 'RE0003', voucherDate: '2026-11-21T00:00:00.000+01:00', voucherStatus: 'voided', address: { contactId: id(2), name: 'Tim Beispiel' }, taxConditions: { taxType: 'net' }, lineItems: [pos('Storniert', 'Stk.', 1, 10)] },
    ],
  };
}

async function demoLexware(action, params) {
  if (['contacts-all', 'articles', 'voucherlist', 'voucher-details'].includes(action)) {
    const d = demoLexwareDaten();
    if (action === 'contacts-all') return { contacts: d.contacts };
    if (action === 'articles') return { artikel: d.articles };
    if (action === 'voucherlist') return { vouchers: d[params.voucherType].map((b) => ({ id: b.id, voucherNumber: b.voucherNumber, voucherStatus: b.voucherStatus, voucherDate: b.voucherDate, contactName: b.address?.name })) };
    return { belege: d[params.voucherType].filter((b) => params.ids.includes(b.id)), fehler: [] };
  }
  const log = JSON.parse(localStorage.getItem('kk-demo-lexware') || '[]');
  if (action === 'posting-categories') {
    return { kategorien: [['97704fd4-0e83-4c5b-a09c-1b4289644d10', 'Materialeinkauf', 'Material/Waren'], ['efa82f43-fd85-11e1-a21f-0800200c9a66', 'Fremdleistungen', 'Fremdleistungen'], ['3ce7ec19-4828-4469-ac31-754a495cdbf1', 'Bauleistungen §13b', 'Fremdleistungen'], ['efa82f47-fd85-11e1-a21f-0800200c9a66', 'Fahrzeugkosten', 'Fahrzeug'], ['d5249d10-fd90-11e1-a21f-0800200c9a66', 'Werkzeuge und Kleingeräte', 'Sonstige Ausgaben'], ['16d04a21-fd91-11e1-a21f-0800200c9a66', 'Bürobedarf', 'Sonstige Ausgaben'], ['16d04a28-fd91-11e1-a21f-0800200c9a66', 'Sonstige Ausgaben', 'Sonstige Ausgaben']]
      .map(([id, name, groupName]) => ({ id, name, groupName, type: 'outgo', splitAllowed: true })) };
  }
  if (action === 'abgleich-liste' || action === 'payments') {
    // Demo: was Crafturio gebucht hat, steht in Lexware; Status je Beleg über kk-demo-lexware-status überschreibbar
    let status = {};
    try { status = JSON.parse(localStorage.getItem('kk-demo-lexware-status') || '{}'); } catch { /* leer */ }
    const heute = new Date().toISOString().slice(0, 10);
    if (action === 'payments') return { zahlungen: params.ids.map((id) => ({ id, paymentItems: [{ postingDate: `${status[id]?.bezahltAm || heute}T00:00:00.000+01:00` }] })), fehler: [] };
    const art = params.art === 'einkauf' ? 'purchase-voucher-create' : 'sales-voucher-create';
    return { belege: log.map((l, i) => ({ l, id: `demo-beleg-${i + 1}` })).filter(({ l }) => l.action === art).map(({ l, id }) => ({
      id, voucherType: l.voucher.type, voucherNumber: l.voucher.voucherNumber, voucherDate: l.voucher.voucherDate, totalAmount: l.voucher.totalGrossAmount, openAmount: l.voucher.totalGrossAmount, voucherStatus: 'open', ...(status[id] || {}),
    })) };
  }
  log.push({ action, ...params });
  localStorage.setItem('kk-demo-lexware', JSON.stringify(log));
  if (action === 'contacts') return { contacts: log.filter((l) => l.action === 'contact-create').map((l, i) => ({ id: `demo-kontakt-${i + 1}`, ...l.contact })) };
  if (action === 'contact-create') return { id: `demo-kontakt-${log.filter((l) => l.action === 'contact-create').length}` };
  if (action === 'quotation-draft') return { id: `demo-angebot-${log.length}` };
  if (action === 'sales-voucher-create' || action === 'purchase-voucher-create') return { voucherId: `demo-beleg-${log.length}`, dateiFehler: '' };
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
  // Datenübernahme – nur lesend
  alleKunden: async () => (await lexwareAufruf('contacts-all')).contacts || [],
  alleArtikel: async () => (await lexwareAufruf('articles')).artikel || [],
  belegliste: async (voucherType) => (await lexwareAufruf('voucherlist', { voucherType })).vouchers || [],
  belegdetails: async (voucherType, ids) => lexwareAufruf('voucher-details', { voucherType, ids }),
  kategorien: async () => (await lexwareAufruf('posting-categories')).kategorien || [],
  abgleichListe: async (art) => (await lexwareAufruf('abgleich-liste', { art })).belege || [],
  zahlungen: async (ids) => lexwareAufruf('payments', { ids }),
  /** Eingangsrechnung als Einkaufsbeleg; datei = { blob, name } (Original-Beleg aus der Ablage) */
  async bucheEingang(voucher, datei) {
    const zuGross = datei?.blob && datei.blob.size > 5 * 1024 * 1024;
    const extra = datei?.blob && !zuGross ? { fileBase64: await blobBase64(datei.blob), fileMime: datei.blob.type || 'application/pdf', fileName: datei.name || 'beleg.pdf' } : {};
    const r = await lexwareAufruf('purchase-voucher-create', { voucher, ...extra });
    return zuGross ? { ...r, dateiFehler: 'Datei größer als 5 MB – bitte in Lexware von Hand anhängen.' } : r;
  },
  async bucheRechnung(voucher, pdf) {
    const extra = pdf ? { fileBase64: await blobBase64(pdf.blob), fileMime: 'application/pdf', fileName: pdf.dateiname } : {};
    return lexwareAufruf('sales-voucher-create', { voucher, ...extra });
  },
};
