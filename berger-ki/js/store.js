// Datenzugriff: Firestore (betriebe/{uid} + Unter-Collections) oder im
// Demo-Modus localStorage. Beide mit derselben Schnittstelle.
import { CONFIG, DEMO_MODUS } from './config.js';
import { getFirestore, doc, getDoc, setDoc, getDocs, collection, deleteDoc, writeBatch } from '../vendor/firebase/firebase-firestore.js';
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from '../vendor/firebase/firebase-storage.js';
import { app } from './auth.js';

// akte: Fotos, Dokumente und Notizen zu Kunden und Projekten (nur die
// Angaben; die Dateien selbst liegen im Datei-Speicher, siehe dateien).
export const SAMMLUNGEN = ['projekte', 'kunden', 'preise', 'akte', 'vorlagen', 'freigaben', 'vertraege'];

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
    // Dateien liegen im Demo-Modus direkt im Eintrag (Data-URL).
    dateien: inlineDateien(400 * 1024),
  };
}

/** Datei-Speicher ohne Cloud: die Datei steht als Data-URL im Eintrag. */
export function inlineDateien(maxBytes) {
  return {
    inline: true,
    maxBytes,
    async hochladen(_id, _name, blob) {
      if (blob.size > maxBytes) throw new Error(`Datei zu groß (max. ${Math.round(maxBytes / 1024)} KB in dieser Version).`);
      const url = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
        r.readAsDataURL(blob);
      });
      return { pfad: '', url };
    },
    async loeschen() {},
  };
}

// ---------------------------------------------------------------------------
// Firestore
// ---------------------------------------------------------------------------
async function firestoreStore(uid) {
  const db = getFirestore(app());
  const sammlung = CONFIG.firestoreSammlung || 'betriebe';
  const betriebRef = doc(db, sammlung, uid);
  // Dateien im Firebase Storage unter <sammlung>/<uid>/<eintrag>/<name>
  const dateien = {
    inline: false,
    maxBytes: 25 * 1024 * 1024,
    async hochladen(id, name, blob, mime) {
      if (blob.size > this.maxBytes) throw new Error('Datei zu groß (max. 25 MB).');
      const sauberName = String(name || 'datei').replace(/[^\w.\-äöüÄÖÜß]+/g, '_').slice(-80) || 'datei';
      const pfad = `${sammlung}/${uid}/${id}/${sauberName}`;
      const r = ref(getStorage(app()), pfad);
      await uploadBytes(r, blob, { contentType: mime || blob.type || 'application/octet-stream' });
      return { pfad, url: await getDownloadURL(r) };
    },
    async loeschen(pfad) {
      if (!pfad) return;
      await deleteObject(ref(getStorage(app()), pfad)).catch((e) => { if (e?.code !== 'storage/object-not-found') throw e; });
    },
  };
  // Firestore kennt kein undefined - vor dem Speichern entfernen.
  const sauber = (o) => JSON.parse(JSON.stringify(o));
  return {
    async getBetrieb() { const s = await getDoc(betriebRef); return s.exists() ? s.data() : null; },
    async setBetrieb(daten) { await setDoc(betriebRef, sauber(daten), { merge: true }); },
    async list(samm) { const s = await getDocs(collection(betriebRef, samm)); return s.docs.map((d) => d.data()); },
    async get(samm, id) { const s = await getDoc(doc(betriebRef, samm, id)); return s.exists() ? s.data() : null; },
    async put(samm, obj) { await setDoc(doc(betriebRef, samm, obj.id), sauber(obj)); return obj; },
    async remove(samm, id) { await deleteDoc(doc(betriebRef, samm, id)); },
    dateien,
    async loescheAlles() {
      const akte = await getDocs(collection(betriebRef, 'akte'));
      for (const d of akte.docs) await dateien.loeschen(d.data().pfad);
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

/** Datei-Speicher für Fotos und Dokumente der Akte. */
export const dateien = {
  get inline() { return impl.dateien.inline; },
  get maxBytes() { return impl.dateien.maxBytes; },
  hochladen: (id, name, blob, mime) => impl.dateien.hochladen(id, name, blob, mime),
  loeschen: (pfad) => impl.dateien.loeschen(pfad),
};

export function uid() {
  return (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/-/g, '').slice(0, 20);
}

export { CONFIG };
