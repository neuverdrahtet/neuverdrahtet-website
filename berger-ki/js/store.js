// Datenzugriff: Firestore (betriebe/{uid} + Unter-Collections) oder im
// Demo-Modus localStorage. Beide mit derselben Schnittstelle.
import { CONFIG, DEMO_MODUS } from './config.js';

export const SAMMLUNGEN = ['projekte', 'kunden', 'preise'];

let impl = null;

// ---------------------------------------------------------------------------
// Demo: localStorage
// ---------------------------------------------------------------------------
function demoStore(uid) {
  const key = (name) => `kk-demo:${uid}:${name}`;
  const lies = (name) => { try { return JSON.parse(localStorage.getItem(key(name)) || 'null'); } catch { return null; } };
  const schreib = (name, wert) => localStorage.setItem(key(name), JSON.stringify(wert));
  return {
    async getBetrieb() { return lies('betrieb'); },
    async setBetrieb(daten) { schreib('betrieb', { ...(lies('betrieb') || {}), ...daten }); },
    async list(samm) { return Object.values(lies(samm) || {}); },
    async get(samm, id) { return (lies(samm) || {})[id] || null; },
    async put(samm, obj) {
      const alle = lies(samm) || {};
      alle[obj.id] = obj;
      try { schreib(samm, alle); } catch { throw new Error('Speicher dieses Browsers ist voll (Demo-Modus).'); }
      return obj;
    },
    async remove(samm, id) { const alle = lies(samm) || {}; delete alle[id]; schreib(samm, alle); },
    async loescheAlles() { ['betrieb', ...SAMMLUNGEN].forEach((n) => localStorage.removeItem(key(n))); },
  };
}

// ---------------------------------------------------------------------------
// Firestore
// ---------------------------------------------------------------------------
async function firestoreStore(uid) {
  const { getFirestore, doc, getDoc, setDoc, getDocs, collection, deleteDoc, writeBatch } = await import('../vendor/firebase/firebase-firestore.js');
  const { app } = await import('./auth.js');
  const db = getFirestore(app());
  const betriebRef = doc(db, CONFIG.firestoreSammlung || 'betriebe', uid);
  // Firestore kennt kein undefined - vor dem Speichern entfernen.
  const sauber = (o) => JSON.parse(JSON.stringify(o));
  return {
    async getBetrieb() { const s = await getDoc(betriebRef); return s.exists() ? s.data() : null; },
    async setBetrieb(daten) { await setDoc(betriebRef, sauber(daten), { merge: true }); },
    async list(samm) { const s = await getDocs(collection(betriebRef, samm)); return s.docs.map((d) => d.data()); },
    async get(samm, id) { const s = await getDoc(doc(betriebRef, samm, id)); return s.exists() ? s.data() : null; },
    async put(samm, obj) { await setDoc(doc(betriebRef, samm, obj.id), sauber(obj)); return obj; },
    async remove(samm, id) { await deleteDoc(doc(betriebRef, samm, id)); },
    async loescheAlles() {
      for (const samm of SAMMLUNGEN) {
        const s = await getDocs(collection(betriebRef, samm));
        for (let i = 0; i < s.docs.length; i += 400) {
          const batch = writeBatch(db);
          s.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }
      await deleteDoc(betriebRef);
    },
  };
}

export async function initStore(uid) {
  impl = DEMO_MODUS ? demoStore(uid) : await firestoreStore(uid);
}

export const store = {
  getBetrieb: () => impl.getBetrieb(),
  setBetrieb: (d) => impl.setBetrieb(d),
  list: (s) => impl.list(s),
  get: (s, id) => impl.get(s, id),
  put: (s, o) => impl.put(s, o),
  remove: (s, id) => impl.remove(s, id),
  loescheAlles: () => impl.loescheAlles(),
};

export function uid() {
  return (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/-/g, '').slice(0, 20);
}

export { CONFIG };
