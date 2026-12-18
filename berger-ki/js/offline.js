// Offline-Modus: Auf der Baustelle gibt es oft kein Netz. Firestore hält
// dann alle Daten im Gerätespeicher (IndexedDB) und überträgt Änderungen,
// sobald wieder Netz da ist. Hier: Netzstatus, Zähler für noch nicht
// übertragene Änderungen, Fristen für Lesen/Schreiben und die
// Warteschlange für Fotos (der Datei-Speicher kann offline nicht hochladen).
// Ohne DOM-Abhängigkeit beim Import, in Node testbar.

/** Markiert Einträge, deren Änderung noch nicht beim Server ist (fällt beim Speichern weg). */
export const AUSSTEHEND = Symbol.for('kk-ausstehend');
export const istAusstehend = (o) => !!o?.[AUSSTEHEND];

export const OHNE_NETZ = 'Dafür braucht es eine Internetverbindung. Bitte später noch einmal versuchen.';

export function online() {
  return globalThis.navigator?.onLine !== false;
}

/**
 * Wartet höchstens ms auf ein Promise. { fertig: true, wert } oder
 * { fertig: false } bei Zeitablauf. Ein Fehler innerhalb der Frist wird
 * weitergereicht.
 */
export function mitFrist(promise, ms) {
  let t;
  const frist = new Promise((resolve) => { t = setTimeout(() => resolve({ fertig: false }), Math.max(0, ms)); });
  return Promise.race([promise.then((wert) => ({ fertig: true, wert })), frist]).finally(() => clearTimeout(t));
}

/** Zähler für ausstehende Schreibvorgänge und Fotos, mit Abonnenten. */
export function syncStatus() {
  let schreiben = 0;
  let fotos = 0;
  const hoerer = new Set();
  const melde = (ereignis = {}) => hoerer.forEach((fn) => { try { fn({ schreiben, fotos, online: online(), ...ereignis }); } catch { /* egal */ } });
  return {
    get schreiben() { return schreiben; },
    get fotos() { return fotos; },
    get offen() { return schreiben + fotos; },
    abo(fn) { hoerer.add(fn); return () => hoerer.delete(fn); },
    melde,
    setzeFotos(n) { if (n !== fotos) { fotos = n; melde(); } },
    /**
     * Verfolgt einen Schreibvorgang bis zur Bestätigung durch den Server.
     * Lehnt der Server später ab (z. B. Regeln), wird das gemeldet.
     */
    verfolge(promise, { beschreibung = '' } = {}) {
      schreiben += 1;
      melde();
      return promise.then(
        (w) => { schreiben -= 1; melde({ bestaetigt: true }); return w; },
        (err) => { schreiben -= 1; melde({ fehler: err, beschreibung }); throw err; },
      );
    },
  };
}

export const sync = syncStatus();

/**
 * Schreiben mit Frist: online wird kurz auf den Server gewartet (damit
 * Fehler wie fehlende Rechte sofort ankommen); offline oder bei schlechtem
 * Netz ist die Änderung schon lokal gespeichert und wird nachgereicht.
 */
export async function schreibeMitFrist(promise, { frist = 3000, status = sync } = {}) {
  const verfolgt = status.verfolge(promise);
  if (!online()) { verfolgt.catch(() => {}); return { fertig: false }; }
  const r = await mitFrist(verfolgt, frist);
  if (!r.fertig) verfolgt.catch(() => {});
  return r;
}

/**
 * Lesen: offline direkt aus dem Gerätespeicher; online vom Server, bei
 * schlechtem Netz nach der Frist aus dem Gerätespeicher.
 */
export async function leseMitFrist(server, cache, { frist = 6000 } = {}) {
  if (!online()) {
    try { return await cache(); } catch { return server(); }
  }
  const anfrage = server();
  const r = await mitFrist(anfrage, frist);
  if (r.fertig) return r.wert;
  try { return await cache(); } catch { return anfrage; }
}

// ---------------------------------------------------------------------------
// Foto-Warteschlange
// ---------------------------------------------------------------------------
/** IndexedDB-Speicher { alle, put, entferne } für die Warteschlange. */
export function idbSpeicher(dbName = 'kk-offline', storeName = 'fotos') {
  let dbp = null;
  const db = () => {
    dbp ||= new Promise((resolve, reject) => {
      const r = indexedDB.open(dbName, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(storeName, { keyPath: 'id' });
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return dbp;
  };
  const tx = async (modus, fn) => {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction(storeName, modus);
      const r = fn(t.objectStore(storeName));
      t.oncomplete = () => resolve(r?.result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('Speichern auf dem Gerät fehlgeschlagen.'));
    });
  };
  return {
    alle: () => tx('readonly', (s) => s.getAll()).then((x) => x || []),
    put: (e) => tx('readwrite', (s) => s.put(e)),
    entferne: (id) => tx('readwrite', (s) => s.delete(id)),
    leeren: () => tx('readwrite', (s) => s.clear()),
  };
}

/** Speicher im Arbeitsspeicher (Tests). */
export function speicherImRam() {
  const m = new Map();
  return {
    alle: async () => [...m.values()],
    put: async (e) => { m.set(e.id, e); },
    entferne: async (id) => { m.delete(id); },
    leeren: async () => m.clear(),
  };
}

/**
 * Warteschlange für Fotos: Foto + vorbereitete Meldung auf dem Gerät
 * ablegen; nachholen() lädt hoch und speichert die Meldung.
 * hochladen(dateiId, name, blob, mime) → { url, pfad }; speichern(meldung).
 */
export function fotoWarteschlange({ speicher, hochladen, speichern, status = sync, besitzer = () => '' }) {
  let laeuft = null;
  const meine = async () => (await speicher.alle()).filter((e) => e.besitzer === besitzer()).sort((a, b) => String(a.am).localeCompare(String(b.am)));
  const zaehle = async () => { const n = (await meine()).length; status.setzeFotos(n); return n; };
  return {
    meine,
    zaehle,
    async vormerken({ dateiId, name, blob, mime = 'image/jpeg', meldung }) {
      const e = { id: dateiId, besitzer: besitzer(), name, blob, mime, groesse: blob.size, meldung, am: new Date().toISOString() };
      await speicher.put(e);
      await zaehle();
      return e;
    },
    /** Lädt alle wartenden Fotos hoch. Liefert die Zahl der übertragenen. */
    nachholen() {
      if (laeuft) return laeuft;
      laeuft = (async () => {
        let n = 0;
        try {
          for (const e of await meine()) {
            if (!online()) break;
            let ziel;
            try { ziel = await hochladen(e.id, e.name, e.blob, e.mime); } catch (err) { console.warn('Foto nachladen:', err?.message || err); break; }
            const m = { ...e.meldung, daten: { ...e.meldung.daten, url: ziel.url, pfad: ziel.pfad } };
            await speichern(m);
            await speicher.entferne(e.id);
            n += 1;
          }
        } finally {
          laeuft = null;
          await zaehle().catch(() => {});
        }
        return n;
      })();
      return laeuft;
    },
    leeren: async () => { for (const e of await meine()) await speicher.entferne(e.id); await zaehle(); },
  };
}

/** Ob ein Fehler vom fehlenden Netz kommt (dann: später noch einmal). */
export function istNetzFehler(err) {
  const c = String(err?.code || '');
  return !online() || c === 'offline' || c === 'unavailable' || c.startsWith('storage/retry-limit') || c === 'storage/canceled'
    || /network|netz|offline|failed to fetch/i.test(String(err?.message || ''));
}
