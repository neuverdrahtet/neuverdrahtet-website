// Datenzugriff: Firestore (betriebe/{uid} + Unter-Collections) oder im
// Demo-Modus localStorage. Beide mit derselben Schnittstelle.
import { mitWiederholung } from './wiederholen.js';
import { CONFIG, DEMO_MODUS } from './config.js';
import {
  getFirestore, doc, getDoc, setDoc, getDocs, collection, deleteDoc, writeBatch, runTransaction, query, where, onSnapshot, Timestamp,
  getDocFromCache, getDocsFromCache, waitForPendingWrites, addDoc, serverTimestamp, orderBy, limit,
} from '../vendor/firebase/firebase-firestore.js';
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from '../vendor/firebase/firebase-storage.js';
import { app } from './auth.js';
import { personalTeilen, personalZusammen } from './rollen.js';
import { antragSpeicher } from './krankgetrennt.js';
import { liveSammlungen } from './livecache.js';
import { sha256Hex, pruefsummenSpeicher } from './pruefsumme.js';
const pruefsummen = pruefsummenSpeicher();
import { geraetKurz, PROTOKOLL_ARTEN } from './sitzung.js';
import { festschreibungen, SAMMLUNG as FEST } from './festschreibung.js';
import { belegEreignisse, eingangEreignisse, SAMMLUNG as JOURNAL } from './journal.js';

// Nur anlegen, Konto und Zeit setzt der Speicher (Regeln prüfen beides)
const MIT_SERVERZEIT = new Set([FEST, JOURNAL]);
/** Belegjournal-Einträge zu einem gespeicherten Projekt (Runde 26b). */
function journalEintraege(vorher, nachher, samm = 'projekte') {
  return (samm === 'belege' ? eingangEreignisse : belegEreignisse)(vorher, nachher).map((e) => ({ id: uid(), ...e, name: String(nachher?.geaendertVon || '').slice(0, 80) }));
}
import { schreibeMitFrist, leseMitFrist, online, mitFrist, AUSSTEHEND, OHNE_NETZ } from './offline.js';

// akte: Fotos, Dokumente und Notizen zu Kunden und Projekten (nur die
// Angaben; die Dateien selbst liegen im Datei-Speicher, siehe dateien).
export const SAMMLUNGEN = ['projekte', 'kunden', 'preise', 'akte', 'vorlagen', 'freigaben', 'vertraege', 'mitarbeiter', 'termine', 'zeiten', 'lieferanten', 'katalog', 'belege', 'anfragen', 'inventar', 'fahrten', 'urlaubsantraege', 'kasse', 'subunternehmer', 'bestellungen', 'aufgaben', 'unterweisungen', 'quittungen', 'bausteine'];
// Kassenbuch: Buchungen werden nie geändert oder gelöscht (GoBD); die
// Datenbankregeln erlauben nur das Anlegen.
export const UNVERAENDERBAR = ['kasse'];
// Mitarbeiter-Zugang (siehe baustelle.js): Baustellenblätter ohne Preise und
// Meldungen von der Baustelle. Werden nicht exportiert oder übernommen.
export const TEAM_SAMMLUNGEN = ['baustellen', 'meldungen', 'chat', 'urlaubskonten'];

let impl = null;
// Gemeinsamer Datenbestand: alle berechtigten Konten arbeiten in
// <sammlung>/<CONFIG.gemeinsamerBestand>; persoenlich = der frühere eigene
// Bestand <sammlung>/<uid> (nur zum einmaligen Übernehmen).
let persoenlich = null;
let bestandId = null;
let eigeneUid = null;
// Schneller Start: Seite wurde aus dem Stand vom letzten Mal gezeigt, Server hat Neueres
const veraltetHoerer = new Set();
export function beiVeraltetemStart(f) { veraltetHoerer.add(f); return () => veraltetHoerer.delete(f); }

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
      alle[obj.id] = MIT_SERVERZEIT.has(samm) ? { ...obj, uid: eigeneUid || 'demo', am: new Date().toISOString() } : obj;
      try { schreib(samm, alle); } catch { throw new Error('Speicher dieses Browsers ist voll (Demo-Modus).'); }
      return obj;
    },
    async remove(samm, id) { const alle = lies(samm) || {}; delete alle[id]; schreib(samm, alle); },
    /** Mehrere Dokumente zusammen schreiben (in der Demo nacheinander). */
    async putMehrere(liste) { for (const [samm, obj] of liste) await this.put(samm, obj); },
    /** Änderungen aus anderen Tabs (storage-Ereignis) melden. */
    beobachte(samm, fn) {
      const h = (e) => {
        if (e.key !== key(samm)) return;
        let alt = {}, neu = {};
        try { alt = JSON.parse(e.oldValue || '{}') || {}; neu = JSON.parse(e.newValue || '{}') || {}; } catch { return; }
        const aenderungen = [];
        for (const [id, o] of Object.entries(neu)) if (JSON.stringify(o) !== JSON.stringify(alt[id])) aenderungen.push({ typ: alt[id] ? 'modified' : 'added', daten: o });
        for (const [id, o] of Object.entries(alt)) if (!(id in neu)) aenderungen.push({ typ: 'removed', daten: o });
        if (aenderungen.length) fn(aenderungen);
      };
      globalThis.addEventListener?.('storage', h);
      return () => globalThis.removeEventListener?.('storage', h);
    },
    async abfrage(samm, feld, op, wert) {
      return Object.values(lies(samm) || {}).filter((o) => (op === 'array-contains' ? (o[feld] || []).includes(wert) : o[feld] === wert));
    },
    async transaktion(lesen, fn) {
      const docs = lesen.map(([samm, id]) => (lies(samm) || {})[id] || null);
      const { betrieb, schreiben = [], wert } = await fn(lies('betrieb') || {}, docs);
      // Journal nur anlegen, nie überschreiben (wie die Regeln)
      for (const [samm, obj] of schreiben) if (samm === FEST && (lies(FEST) || {})[obj.id]) throw new Error(`Beleg ${obj.nummer} ist schon festgeschrieben.`);
      if (betrieb) schreib('betrieb', { ...(lies('betrieb') || {}), ...betrieb });
      for (const [samm, obj] of schreiben) { const alle = lies(samm) || {}; alle[obj.id] = MIT_SERVERZEIT.has(samm) ? { ...obj, uid: eigeneUid || 'demo', am: new Date().toISOString() } : obj; schreib(samm, alle); }
      return wert;
    },
    async loescheAlles() { ['betrieb', ...SAMMLUNGEN, ...TEAM_SAMMLUNGEN, 'kiprotokoll'].forEach((n) => localStorage.removeItem(key(n))); },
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
      if (!online()) { const e = new Error('Kein Netz – Dateien lassen sich erst mit Internet hochladen.'); e.code = 'offline'; throw e; }
      const speicher = getStorage(app());
      // Bei Funkloch nicht 10 Minuten warten (Standard), sondern abbrechen und vormerken
      speicher.maxUploadRetryTime = 20000;
      const r = ref(speicher, pfad);
      await uploadBytes(r, blob, { contentType: mime || blob.type || 'application/octet-stream' });
      return { pfad, url: await getDownloadURL(r) };
    },
    async loeschen(pfad) {
      if (!pfad) return;
      await deleteObject(ref(getStorage(app()), pfad)).catch((e) => {
        if (e?.code === 'storage/object-not-found') return;
        // Datei aus dem früheren eigenen Ordner eines anderen Kontos: Eintrag trotzdem entfernen
        if (e?.code === 'storage/unauthorized') { console.warn('Datei nicht löschbar (fremder Ordner):', pfad); return; }
        throw e;
      });
    },
  };
  // Firestore kennt kein undefined - vor dem Speichern entfernen.
  const sauber = (o) => JSON.parse(JSON.stringify(o));
  // Offline: Lesen aus dem Gerätespeicher, Schreiben lokal und später
  // übertragen (siehe offline.js). Einträge mit noch nicht übertragener
  // Änderung tragen AUSSTEHEND.
  const daten = (d) => { const o = d.data(); if (o && d.metadata?.hasPendingWrites) Object.defineProperty(o, AUSSTEHEND, { value: true }); return o; };
  const einzeln = (r) => leseMitFrist(() => getDoc(r), () => getDocFromCache(r)).then((s) => (s.exists() ? daten(s) : null));
  const mehrere = (q) => leseMitFrist(() => getDocs(q), () => getDocsFromCache(q)).then((s) => s.docs.map(daten));
  // Live-Zwischenspeicher (livecache.js): Seitenwechsel lesen ohne Server-Anfrage
  // Schneller Start: nur Listen, die dieses Konto schon einmal vom Server
  // bekommen hat (Abmelden leert den Gerätespeicher ohnehin, auth.js).
  const schnellKey = `kk-schnellstart:${eigeneUid || ''}:${sammlung}/${uid}`;
  const schnell = (() => { try { return new Set(JSON.parse(localStorage.getItem(schnellKey) || '[]')); } catch { return new Set(); } })();
  const merkeSchnell = (samm, ja) => {
    if (schnell.has(samm) === ja) return;
    if (ja) schnell.add(samm); else schnell.delete(samm);
    try { localStorage.setItem(schnellKey, JSON.stringify([...schnell])); } catch { /* voll */ }
  };
  const live = liveSammlungen({
    beobachten: (samm, weiter, fehler) => onSnapshot(collection(betriebRef, samm), { includeMetadataChanges: true }, weiter, (e) => { if (e?.code === 'permission-denied') merkeSchnell(samm, false); fehler(e); }),
    lesen: (samm) => {
      const q = collection(betriebRef, samm);
      return leseMitFrist(() => getDocs(q), () => getDocsFromCache(q)).then((snap) => { if (!snap.metadata?.fromCache) merkeSchnell(samm, true); return snap; },
        (e) => { if (e?.code === 'permission-denied') merkeSchnell(samm, false); throw e; });
    },
    lesenCache: (samm) => (schnell.has(samm) ? getDocsFromCache(collection(betriebRef, samm)) : null),
    veraltet: (samm, ids) => { for (const f of veraltetHoerer) { try { f(samm, ids); } catch { /* egal */ } } },
    umwandeln: (snap) => snap.docs.map(daten),
    docVon: (snap, id) => { const d = snap.docs.find((x) => x.id === id); return d ? daten(d) : null; },
  });
  return {
    async getBetrieb() { return einzeln(betriebRef); },
    async setBetrieb(d) { await schreibeMitFrist(setDoc(betriebRef, sauber(d), { merge: true })); },
    async list(samm) { return live.list(samm); },
    async get(samm, id) { const z = live.get(samm, id); return z ? z.wert : einzeln(doc(betriebRef, samm, id)); },
    async put(samm, obj) { live.geschrieben(samm); try { await schreibeMitFrist(setDoc(doc(betriebRef, samm, obj.id), MIT_SERVERZEIT.has(samm) ? { ...sauber(obj), uid: eigeneUid, am: serverTimestamp() } : sauber(obj))); } finally { live.geschrieben(samm); } return obj; },
    async remove(samm, id) { live.geschrieben(samm); try { await schreibeMitFrist(deleteDoc(doc(betriebRef, samm, id))); } finally { live.geschrieben(samm); } },
    /**
     * Mehrere Dokumente in einem Schreibvorgang (alles oder nichts, auch
     * ohne Netz: Firestore sendet den Stapel später als Ganzes).
     */
    async putMehrere(liste) {
      const samms = [...new Set(liste.map(([samm]) => samm))];
      samms.forEach((x) => live.geschrieben(x));
      try {
        const batch = writeBatch(db);
        for (const [samm, obj] of liste) batch.set(doc(betriebRef, samm, obj.id), MIT_SERVERZEIT.has(samm) ? { ...sauber(obj), uid: eigeneUid, am: serverTimestamp() } : sauber(obj));
        await schreibeMitFrist(batch.commit());
      } finally { samms.forEach((x) => live.geschrieben(x)); }
    },
    beenden() { live.beenden(); },
    liveAktiv: () => live.aktiv(),
    /** Ob alle Änderungen beim Server sind (wartet höchstens ms). */
    async allesUebertragen(ms = 1500) { return (await mitFrist(waitForPendingWrites(db), ms)).fertig; },
    /**
     * Live: meldet Änderungen anderer Konten an einer Sammlung (eigene,
     * noch nicht bestätigte Schreibvorgänge und den Anfangsstand nicht).
     */
    beobachte(samm, fn) {
      let erst = true;
      return onSnapshot(collection(betriebRef, samm), (snap) => {
        if (erst) { erst = false; return; }
        const aenderungen = snap.docChanges().filter((c) => !c.doc.metadata.hasPendingWrites).map((c) => ({ typ: c.type, daten: c.doc.data() }));
        if (aenderungen.length) fn(aenderungen);
      }, (err) => console.warn(`Live-Aktualisierung ${samm}:`, err?.message || err));
    },
    /** Gefilterte Liste (nötig, wo die Regeln nur einen Teil freigeben, z. B. Mitarbeiter). */
    async abfrage(samm, feld, op, wert) {
      return mehrere(query(collection(betriebRef, samm), where(feld, op, wert)));
    },
    /**
     * Atomar: liest Firmendaten + die angegebenen Dokumente, fn berechnet
     * { betrieb: Änderung, schreiben: [[sammlung, obj]], wert } (fn muss ohne
     * Nebenwirkungen sein, Firestore wiederholt sie bei Konflikten).
     */
    async transaktion(lesen, fn) {
      // Transaktionen (fortlaufende Nummern) gehen nur mit Netz
      if (!online()) throw new Error(OHNE_NETZ);
      const beschrieben = new Set();
      const fertig = () => { for (const samm of beschrieben) live.geschrieben(samm); };
      return mitWiederholung(() => runTransaction(db, async (tx) => {
        const b = await tx.get(betriebRef);
        const docs = [];
        for (const [samm, id] of lesen) { const d = await tx.get(doc(betriebRef, samm, id)); docs.push(d.exists() ? d.data() : null); }
        const { betrieb, schreiben = [], wert } = await fn(b.exists() ? b.data() : {}, docs);
        if (betrieb) tx.set(betriebRef, sauber(betrieb), { merge: true });
        // Journal (Festschreibung): Konto und Zeit setzt der Server (Regel prüft beides)
        for (const [samm] of schreiben) { beschrieben.add(samm); live.geschrieben(samm); }
        for (const [samm, obj] of schreiben) tx.set(doc(betriebRef, samm, obj.id), MIT_SERVERZEIT.has(samm) ? { ...sauber(obj), uid: eigeneUid, am: serverTimestamp() } : sauber(obj));
        return wert;
      })).finally(fertig);
    },
    dateien,
    async loescheAlles() {
      const akte = await getDocs(collection(betriebRef, 'akte'));
      for (const d of akte.docs) await dateien.loeschen(d.data().pfad);
      const chat = await getDocs(collection(betriebRef, 'chat'));
      for (const d of chat.docs) await dateien.loeschen(d.data().foto?.pfad);
      for (const samm of [...SAMMLUNGEN, ...TEAM_SAMMLUNGEN, ...(CONFIG.personalGetrennt ? ['personal', 'krankmeldungen'] : [])]) {
        if (UNVERAENDERBAR.includes(samm)) continue; // Aufbewahrungspflicht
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

function gemeinsameId() {
  if (CONFIG.gemeinsamerBestand) return CONFIG.gemeinsamerBestand;
  // Zum Testen im Demo-Modus: ?gemeinsam=1
  if (DEMO_MODUS && new URLSearchParams(globalThis.location?.search || '').get('gemeinsam')) return 'gemeinsam';
  return null;
}

/**
 * bestand: fremder Bestand, in dem dieses Konto arbeitet (Mitarbeiter-Login
 * ohne Werkora, siehe teamKonten) - sonst der eigene bzw. gemeinsame.
 */
export async function initStore(uid, { bestand = null } = {}) {
  const mache = (id) => (DEMO_MODUS ? demoStore(id) : firestoreStore(id));
  // Live-Verbindungen des vorigen Bestands schließen
  impl?.beenden?.(); persoenlich?.beenden?.();
  eigeneUid = uid;
  if (bestand) {
    bestandId = bestand;
    impl = await mache(bestand);
    persoenlich = null;
    return;
  }
  bestandId = gemeinsameId();
  impl = await mache(bestandId || uid);
  persoenlich = bestandId && bestandId !== uid ? await mache(uid) : null;
}

/**
 * Mandanten (Runde 25a): Betriebe, die der Plattformbetreiber neu anlegt,
 * haben IDs der Form "b-…". Jede andere Betriebsangabe eines Kontos gehört
 * zum Ursprungsbestand (CONFIG.gemeinsamerBestand) – wie in firestore.rules.
 */
export const BETRIEB_MUSTER = /^b-[A-Za-z0-9_-]{8,40}$/;
export const eigenerBetrieb = (b) => (typeof b === 'string' && BETRIEB_MUSTER.test(b) ? b : null);

/** Live-Verbindungen schließen und Zwischenspeicher leeren (Abmelden). */
export function storeBeenden() { impl?.beenden?.(); persoenlich?.beenden?.(); }

/** Bestand, in dem dieses Konto gerade arbeitet (für Link-Dokumente). */
export function aktuellerBetrieb() { return bestandId || eigeneUid || ''; }

/** Ob mehrere Konten denselben Bestand nutzen. */
export function gemeinsam() { return !!bestandId; }

/** Eigene Daten aus der Zeit vor dem gemeinsamen Bestand, die noch nicht übernommen sind (sonst null). */
export async function persoenlicheDaten() {
  if (!persoenlich) return null;
  const b = await persoenlich.getBetrieb().catch(() => null);
  if (!b || b.uebernommenIn) return null;
  const [projekte, kunden] = await Promise.all([persoenlich.list('projekte'), persoenlich.list('kunden')]);
  return { betrieb: b, projekte: projekte.length, kunden: kunden.length };
}

/**
 * Kopiert die eigenen Daten in den gemeinsamen Bestand (vorhandene IDs
 * bleiben unberührt). Firmendaten: ist der gemeinsame Bestand noch nicht
 * eingerichtet, werden sie übernommen, sonst nur die Nummernzähler
 * angeglichen (zusammenfuehren). Der eigene Bestand bleibt als Sicherung
 * erhalten und wird als übernommen markiert.
 */
export async function uebernimmPersoenlicheDaten(zusammenfuehren) {
  if (!persoenlich) return 0;
  const quelle = await persoenlich.getBetrieb();
  if (!quelle || quelle.uebernommenIn) return 0;
  let anzahl = 0;
  for (const samm of SAMMLUNGEN) {
    const vorhanden = new Set((await impl.list(samm)).map((o) => o.id));
    for (const obj of await persoenlich.list(samm)) {
      if (!obj?.id || vorhanden.has(obj.id)) continue;
      // Projekte mit Rechnung über eine Transaktion: deren Belege kommen ins Festschreibungs-Journal des Ziels
      if (samm === 'projekte') await store.transaktion([[samm, obj.id]], () => ({ schreiben: [[samm, obj]] }));
      else await (samm === 'mitarbeiter' ? mitarbeiterStore.put(obj) : impl.put(samm, obj));
      anzahl += 1;
    }
  }
  const { uebernommenIn, uebernommenAm, ...firma } = quelle;
  await impl.transaktion([], (ziel) => ({ betrieb: ziel.eingerichtet ? zusammenfuehren(ziel, firma) : firma }));
  await persoenlich.setBetrieb({ uebernommenIn: bestandId, uebernommenAm: new Date().toISOString() });
  return anzahl;
}

// ---------------------------------------------------------------------------
// Personalakte getrennt (Runde 25c, CONFIG.personalGetrennt): sensible
// Felder eines Mitarbeiters liegen in <bestand>/personal/{id}. Die Regeln
// geben sie nur Konten mit dem Recht "personal". Für den Rest der App
// bleibt es ein Datensatz: lesen fügt zusammen, speichern teilt.
// Alte Mitarbeiter-Dokumente mit sensiblen Feldern werden beim Lesen durch
// ein berechtigtes Konto umgezogen (erst Personalakte schreiben, dann das
// Mitarbeiter-Dokument ohne diese Felder) – es geht nichts verloren.
// ---------------------------------------------------------------------------
const personalAn = () => !!CONFIG.personalGetrennt && !DEMO_MODUS;
const keinRecht = (e) => e?.code === 'permission-denied' || /permission|insufficient/i.test(String(e?.message || ''));
// Darf dieses Konto die Personalakte lesen? (zuletzt gesehen; null = unbekannt)
let personalLesbar = null;
async function personalListe() {
  try { const l = await impl.list('personal'); personalLesbar = true; return l; } catch (e) { if (keinRecht(e)) { personalLesbar = false; return null; } throw e; }
}
async function personalUmziehen(m, p) {
  const { oeffentlich, personal } = personalTeilen(m);
  const zusammen = { ...personal, ...(p || {}), id: m.id, aktualisiertAm: new Date().toISOString() };
  // Krank-Zeiten aus beiden Quellen behalten (gleiche ID: der Eintrag aus dem Mitarbeiter-Dokument)
  if (personal.krankzeiten?.length) {
    const neuIds = new Set(personal.krankzeiten.map((a) => a.id));
    zusammen.krankzeiten = [...(p?.krankzeiten || []).filter((a) => !neuIds.has(a.id)), ...personal.krankzeiten];
  }
  await impl.put('personal', zusammen);
  await impl.put('mitarbeiter', oeffentlich);
  return zusammen;
}
const mitarbeiterStore = {
  async list() {
    const liste = await impl.list('mitarbeiter');
    if (!personalAn()) return liste;
    const p = await personalListe();
    if (!p) return liste;
    const nachId = new Map(p.map((x) => [x.id, x]));
    const ergebnis = [];
    for (const m of liste) {
      let pers = nachId.get(m.id) || null;
      if (personalTeilen(m).hatPersonal) pers = await personalUmziehen(m, pers).catch((e) => { console.warn('Personalakte umziehen:', e?.message || e); return pers; });
      ergebnis.push(personalZusammen(m, pers));
    }
    return ergebnis;
  },
  async get(id) {
    const m = await impl.get('mitarbeiter', id);
    if (!m || !personalAn()) return m;
    let pers = null;
    try { pers = await impl.get('personal', id); personalLesbar = true; } catch (e) { if (keinRecht(e)) { personalLesbar = false; return m; } throw e; }
    if (personalTeilen(m).hatPersonal) pers = await personalUmziehen(m, pers).catch(() => pers);
    return personalZusammen(m, pers);
  },
  async put(obj) {
    if (!personalAn()) return impl.put('mitarbeiter', obj);
    // Wer die Personalakte lesen darf, schreibt die Krank-Zeiten immer mit (auch leer),
    // damit gelöschte Einträge auch dort verschwinden.
    const { oeffentlich, personal, hatPersonal, mitKrank } = personalTeilen(obj, { krankLeer: personalLesbar === true });
    if (hatPersonal || (mitKrank && personalLesbar === true)) {
      try { await impl.put('personal', { ...personal, aktualisiertAm: new Date().toISOString() }); } catch (e) {
        if (keinRecht(e)) throw new Error('Keine Berechtigung für die Personalakte. „Krank“ dürfen nur Konten mit diesem Recht eintragen – sonst bitte „Abwesend“ wählen. Enthält die Akte noch alte Personaldaten, muss ein Konto mit dem Recht „Personalakte“ (z. B. ein Admin) die Mitarbeiter einmal öffnen – dann werden sie geschützt abgelegt und das Speichern klappt.');
        throw e;
      }
    }
    await impl.put('mitarbeiter', oeffentlich);
    return obj;
  },
  async remove(id) {
    if (personalAn()) await impl.remove('personal', id).catch((e) => { if (!keinRecht(e)) throw e; });
    return impl.remove('mitarbeiter', id);
  },
};

// ---------------------------------------------------------------------------
// Krankmeldungen getrennt (Runde 25c, mit CONFIG.personalGetrennt): Meldungen
// aus der Mitarbeiter-App liegen in <bestand>/krankmeldungen, das Büro-Konten
// nur mit dem Recht "personal" lesen (Gesundheitsdaten). Für die App bleibt es
// die Sammlung "urlaubsantraege": lesen fügt beide zusammen, speichern sortiert.
// Alte Krankmeldungen in urlaubsantraege zieht ein berechtigtes Konto beim
// Lesen um (neu anlegen, dann alt löschen). Logik: krankgetrennt.js.
// ---------------------------------------------------------------------------
const aktuell = { list: (...a) => impl.list(...a), abfrage: (...a) => impl.abfrage(...a), put: (...a) => impl.put(...a), remove: (...a) => impl.remove(...a) };
const antragStore = antragSpeicher(aktuell, { keinRecht, personalLesbar: () => personalLesbar });
const antraegeGetrennt = (s) => s === 'urlaubsantraege' && personalAn();

export const store = {
  getBetrieb: () => impl.getBetrieb(),
  setBetrieb: (d) => impl.setBetrieb(d),
  list: (s) => (s === 'mitarbeiter' ? mitarbeiterStore.list() : antraegeGetrennt(s) ? antragStore.list() : impl.list(s)),
  get: (s, id) => (s === 'mitarbeiter' ? mitarbeiterStore.get(id) : impl.get(s, id)),
  put: async (s, o) => {
    if (s === 'akte') o = pruefsummen.ergaenze(o);
    if (s === 'mitarbeiter') return mitarbeiterStore.put(o);
    if (antraegeGetrennt(s)) return antragStore.put(o);
    if (s !== 'projekte' && s !== 'belege') return impl.put(s, o);
    // Belegjournal (Runde 26b): Ereignisse aus Vorher/Nachher ableiten und
    // zusammen mit dem Beleg in einem Schreibvorgang speichern - so kann
    // kein Eintrag fehlen, wenn die Verbindung genau dazwischen abbricht.
    const vorher = await impl.get(s, o.id).catch(() => null);
    const eintraege = journalEintraege(vorher, o, s);
    if (eintraege.length && impl.putMehrere) {
      try {
        await impl.putMehrere([[s, o], ...eintraege.map((e) => [JOURNAL, e])]);
        return o;
      } catch (err) {
        // Kein Recht aufs Journal (z. B. ältere Rollen): Beleg nicht verlieren
        if (!keinRecht(err)) throw err;
        console.warn('Belegjournal:', err?.message || err);
        return impl.put(s, o);
      }
    }
    const r = await impl.put(s, o);
    if (eintraege.length) await Promise.all(eintraege.map((e) => impl.put(JOURNAL, e))).catch((err) => console.warn('Belegjournal:', err?.message || err));
    return r;
  },
  remove: (s, id) => (s === 'mitarbeiter' ? mitarbeiterStore.remove(id) : antraegeGetrennt(s) ? antragStore.remove(id) : impl.remove(s, id)),
  abfrage: (s, feld, op, wert) => (antraegeGetrennt(s) ? antragStore.abfrage(feld, op, wert) : impl.abfrage(s, feld, op, wert)),
  /** Live-Änderungen; liefert eine Funktion zum Beenden. */
  beobachte: (s, fn) => (impl.beobachte ? impl.beobachte(s, fn) : () => {}),
  /**
   * Atomar lesen und schreiben. Bekommt ein Projekt dabei eine neue
   * Rechnungsnummer (Rechnung, Abschlag, Storno, Gutschrift …), kommt der
   * Eintrag ins Festschreibungs-Journal in dieselbe Transaktion (Runde 26a).
   */
  transaktion: (lesen, fn) => impl.transaktion(lesen, async (b, docs) => {
    const r = await fn(b, docs);
    if (!r?.schreiben?.length) return r;
    const vorher = new Map(lesen.map(([samm, id], i) => [`${samm}/${id}`, docs[i]]));
    const vorherVon = (id) => vorher.get(`projekte/${id}`) || null;
    const fest = await festschreibungen(r.schreiben, vorherVon);
    // Belegjournal in derselben Transaktion (Runde 26b)
    const ereignisse = r.schreiben.filter(([samm, obj]) => samm === 'projekte' && obj).flatMap(([, obj]) => journalEintraege(vorherVon(obj.id), obj));
    if (!fest.length && !ereignisse.length) return r;
    return { ...r, schreiben: [...r.schreiben, ...fest.map((e) => [FEST, e]), ...ereignisse.map((e) => [JOURNAL, e])] };
  }),
  /** Journal-Einträge nachtragen (Belege von vor Runde 26a); vorhandene bleiben unberührt. */
  async festschreibenNach(eintraege = []) {
    let n = 0;
    for (const e of eintraege) {
      await impl.transaktion([[FEST, e.id]], (_b, [da]) => (da ? { wert: 0 } : { schreiben: [[FEST, e]], wert: 1 })).then((x) => { n += x || 0; });
    }
    return n;
  },
  loescheAlles: () => impl.loescheAlles(),
  /** Sammlungen mit Live-Verbindung (Anzeige App-Stand). */
  liveAktiv: () => impl?.liveAktiv?.() || [],
  /** Ob alle Änderungen beim Server sind (Demo: immer). */
  allesUebertragen: (ms) => (impl?.allesUebertragen ? impl.allesUebertragen(ms) : Promise.resolve(true)),
};

// ---------------------------------------------------------------------------
// Mitarbeiter-Login ohne Werkora: Das Büro legt eine Einladung mit Code an
// (einladungen/{code}); der Mitarbeiter meldet sich mit eigenem Konto an und
// löst den Code ein. Dabei entsteht teamKonten/{uid} = { betrieb,
// mitarbeiterId, name }, über das die Regeln ihm seine Baustellen, Termine
// und Zeiten im Bestand des Betriebs freigeben (siehe firestore.rules).
// ---------------------------------------------------------------------------
// Mit CONFIG.eigeneKonten (z. B. neben Werkora im selben Firebase-Projekt)
// tragen Konten und Einladungen zusätzlich eine Rolle (admin, buero,
// mitarbeiter) - Berger KI verwaltet seine Benutzer dann selbst.
const EIGENE = CONFIG.eigeneKonten || null;
const KONTEN = EIGENE?.konten || 'teamKonten';
const EINLADUNGEN = EIGENE?.einladungen || 'einladungen';
const EINSTELLUNGEN = EIGENE?.einstellungen || null;
export const KONTO_ROLLEN = { admin: 'Admin', buero: 'Büro', mitarbeiter: 'Mitarbeiter' };

function demoGlobal(name) {
  const key = `kk-demo-global:${name}`;
  const lies = () => { try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { return {}; } };
  return { lies, schreib: (w) => localStorage.setItem(key, JSON.stringify(w)) };
}

const FEHLER_CODE = 'Diesen Code gibt es nicht (mehr). Bitte im Büro einen neuen holen.';

export const teamKonten = {
  verfuegbar: true,
  /** Bestand, für den Einladungen gelten (eigener bzw. gemeinsamer). */
  get betrieb() { return bestandId || eigeneUid; },

  /** Verknüpfung eines angemeldeten Kontos mit einem Betrieb (oder null). */
  async lies(uidKonto) {
    if (DEMO_MODUS) return demoGlobal(KONTEN).lies()[uidKonto] || null;
    const r = doc(getFirestore(app()), KONTEN, uidKonto);
    const s = await leseMitFrist(() => getDoc(r), () => getDocFromCache(r));
    return s.exists() ? s.data() : null;
  },

  async einladen({ code, mitarbeiterId = '', name, tage = 14, rolle = 'mitarbeiter', profil = '', rechte = null }) {
    const ablauf = new Date(Date.now() + tage * 86400000);
    const e = { code, betrieb: this.betrieb, mitarbeiterId, name: String(name || '').slice(0, 80), erstelltVon: eigeneUid, erstelltAm: new Date().toISOString(), eingeloestVon: null, ...(EIGENE ? { rolle, ...(profil ? { profil } : {}), ...(Array.isArray(rechte) ? { rechte } : {}) } : {}) };
    if (DEMO_MODUS) {
      const g = demoGlobal(EINLADUNGEN);
      g.schreib({ ...g.lies(), [code]: { ...e, ablaufAm: ablauf.toISOString() } });
    } else {
      await setDoc(doc(getFirestore(app()), EINLADUNGEN, code), { ...e, ablaufAm: Timestamp.fromDate(ablauf) });
    }
    return { ...e, ablaufAm: ablauf.toISOString() };
  },

  /** Offene und eingelöste Einladungen dieses Betriebs. */
  async einladungen() {
    const iso = (e) => ({ ...e, ablaufAm: e.ablaufAm?.toDate ? e.ablaufAm.toDate().toISOString() : e.ablaufAm });
    if (DEMO_MODUS) return Object.values(demoGlobal(EINLADUNGEN).lies()).filter((e) => e.betrieb === this.betrieb);
    const s = await getDocs(query(collection(getFirestore(app()), EINLADUNGEN), where('betrieb', '==', this.betrieb)));
    return s.docs.map((d) => iso(d.data()));
  },

  async entferneEinladung(code) {
    if (DEMO_MODUS) { const g = demoGlobal(EINLADUNGEN); const a = g.lies(); delete a[code]; g.schreib(a); return; }
    await deleteDoc(doc(getFirestore(app()), EINLADUNGEN, code));
  },

  /** Eigene Konten: 2FA-Pflicht eines Kontos setzen (Admin für andere, selbst nur mit zweitem Faktor). */
  async setzeMfaPflicht(uidKonto, wert) {
    const d = { mfaPflicht: !!wert, geaendertVon: eigeneUid, geaendertAm: new Date().toISOString() };
    if (DEMO_MODUS) { const g = demoGlobal(KONTEN); const a = g.lies(); a[uidKonto] = { ...a[uidKonto], ...d }; g.schreib(a); return; }
    await setDoc(doc(getFirestore(app()), KONTEN, uidKonto), d, { merge: true });
  },

  /** Mit diesem Betrieb verknüpfte Konten. */
  async konten() {
    if (DEMO_MODUS) return Object.values(demoGlobal(KONTEN).lies()).filter((k) => k.betrieb === this.betrieb);
    const s = await getDocs(query(collection(getFirestore(app()), KONTEN), where('betrieb', '==', this.betrieb)));
    return s.docs.map((d) => d.data());
  },

  async entferneKonto(uidKonto) {
    if (DEMO_MODUS) { const g = demoGlobal(KONTEN); const a = g.lies(); delete a[uidKonto]; g.schreib(a); return; }
    await deleteDoc(doc(getFirestore(app()), KONTEN, uidKonto));
  },

  /**
   * Eigene Konten: ein Werkora-Konto beim ersten Login als Berger-KI-Konto
   * übernehmen (gleiche Rolle; die Regeln prüfen das gegen Werkora).
   */
  async uebernimmWerkora(nutzer, { rolle, mitarbeiterId = '', name = '' }) {
    const k = { uid: nutzer.uid, email: String(nutzer.email || '').slice(0, 120), name: String(name || '').slice(0, 80), betrieb: CONFIG.gemeinsamerBestand || nutzer.uid,
      rolle, mitarbeiterId: rolle === 'mitarbeiter' ? String(mitarbeiterId || '') : '', quelle: 'werkora', seit: new Date().toISOString() };
    if (DEMO_MODUS) { const g = demoGlobal(KONTEN); g.schreib({ ...g.lies(), [nutzer.uid]: k }); return k; }
    await setDoc(doc(getFirestore(app()), KONTEN, nutzer.uid), k);
    return k;
  },

  /** Eigene Konten: Rolle/Name eines anderen Kontos ändern (nur Admin). */
  async aendereKonto(uidKonto, aenderung) {
    const erlaubt = Object.fromEntries(Object.entries(aenderung).filter(([k]) => ['rolle', 'name', 'profil', 'rechte'].includes(k)));
    const stempel = { ...erlaubt, geaendertVon: eigeneUid, geaendertAm: new Date().toISOString() };
    if (DEMO_MODUS) { const g = demoGlobal(KONTEN); const a = g.lies(); a[uidKonto] = { ...a[uidKonto], ...stempel }; g.schreib(a); return; }
    await setDoc(doc(getFirestore(app()), KONTEN, uidKonto), stempel, { merge: true });
  },

  /** Eigene Konten: Einstellungen (zugang, verbindungen); null, wenn nicht lesbar. */
  async einstellung(id) {
    if (!EINSTELLUNGEN) return null;
    if (DEMO_MODUS) return demoGlobal(EINSTELLUNGEN).lies()[id] || null;
    try { const s = await getDoc(doc(getFirestore(app()), EINSTELLUNGEN, id)); return s.exists() ? s.data() : null; } catch { return null; }
  },

  async setzeEinstellung(id, daten) {
    const d = { ...daten, geaendertVon: eigeneUid, geaendertAm: new Date().toISOString() };
    if (DEMO_MODUS) { const g = demoGlobal(EINSTELLUNGEN); g.schreib({ ...g.lies(), [id]: d }); return d; }
    await setDoc(doc(getFirestore(app()), EINSTELLUNGEN, id), d);
    return d;
  },

  /** Code einlösen: verknüpft das angemeldete Konto (einmalig je Code). */
  async einloesen(nutzer, code) {
    const jetzt = new Date().toISOString();
    const konto = (e) => ({ uid: nutzer.uid, email: String(nutzer.email || '').slice(0, 120), betrieb: e.betrieb, mitarbeiterId: e.mitarbeiterId || '', name: e.name || '', einladung: code, seit: jetzt,
      ...(EIGENE ? { rolle: e.rolle || 'mitarbeiter', quelle: 'einladung', ...(e.profil ? { profil: e.profil } : {}), ...(Array.isArray(e.rechte) ? { rechte: e.rechte } : {}) } : {}) });
    if (DEMO_MODUS) {
      const g = demoGlobal(EINLADUNGEN);
      const alle = g.lies();
      const e = alle[code];
      if (!e || (e.eingeloestVon && e.eingeloestVon !== nutzer.uid)) throw new Error(FEHLER_CODE);
      if (new Date(e.ablaufAm) < new Date()) throw new Error('Dieser Code ist abgelaufen. Bitte im Büro einen neuen holen.');
      const k = konto(e);
      g.schreib({ ...alle, [code]: { ...e, eingeloestVon: nutzer.uid, eingeloestAm: jetzt } });
      const kg = demoGlobal(KONTEN);
      kg.schreib({ ...kg.lies(), [nutzer.uid]: k });
      return k;
    }
    const db = getFirestore(app());
    const eRef = doc(db, EINLADUNGEN, code);
    let s;
    try { s = await getDoc(eRef); } catch { throw new Error(FEHLER_CODE); }
    if (!s.exists()) throw new Error(FEHLER_CODE);
    const e = s.data();
    if (e.eingeloestVon) throw new Error(e.eingeloestVon === nutzer.uid ? 'Diesen Code hast du schon eingelöst.' : FEHLER_CODE);
    if (e.ablaufAm?.toMillis?.() < Date.now()) throw new Error('Dieser Code ist abgelaufen. Bitte im Büro einen neuen holen.');
    const kRef = doc(db, KONTEN, nutzer.uid);
    // Eine frühere Verknüpfung (anderer Betrieb) zuerst lösen; mit eigenen
    // Konten gibt es nur einen Betrieb - wer schon ein Konto hat, behält es.
    const vorher = await getDoc(kRef);
    if (vorher.exists()) {
      if (EIGENE) throw new Error('Dein Konto ist schon freigeschaltet – der Code wird nicht gebraucht.');
      await deleteDoc(kRef);
    }
    const k = konto(e);
    const batch = writeBatch(db);
    batch.set(kRef, k);
    batch.update(eRef, { eingeloestVon: nutzer.uid, eingeloestAm: jetzt });
    await batch.commit();
    return k;
  },
};

/** Datei-Speicher für Fotos und Dokumente der Akte. */
export const dateien = {
  get inline() { return impl.dateien.inline; },
  get maxBytes() { return impl.dateien.maxBytes; },
  async hochladen(id, name, blob, mime) {
    // Prüfsumme der Originaldatei (Beweissicherung); Fehler beim Rechnen verhindern das Hochladen nicht
    const sha256 = await sha256Hex(blob).catch(() => '');
    const r = await impl.dateien.hochladen(id, name, blob, mime);
    if (sha256 && r?.pfad) pruefsummen.merke(r.pfad, sha256);
    return sha256 ? { ...r, sha256 } : r;
  },
  loeschen: (pfad) => impl.dateien.loeschen(pfad),
};

export function uid() {
  return (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/-/g, '').slice(0, 20);
}

export { CONFIG };

// ---------------------------------------------------------------------------
// Zugriffsprotokoll (Runde 25d): <sammlung>/<betrieb>/protokoll. Nur anhängen,
// Zeit setzt der Server. Schreibfehler blockieren nie die Arbeit.
// ---------------------------------------------------------------------------
const PROTOKOLL_DEMO = 'protokoll';
export const protokoll = {
  verfuegbar: !!CONFIG.eigeneKonten,
  schreibe(art, { ziel = '', name = '' } = {}) {
    if (!this.verfuegbar || !PROTOKOLL_ARTEN[art] || !eigeneUid) return Promise.resolve();
    const e = { uid: eigeneUid, name: String(name || '').slice(0, 80), art, geraet: geraetKurz(globalThis.navigator?.userAgent).slice(0, 80), ziel: String(ziel || '').slice(0, 160) };
    if (DEMO_MODUS) {
      const g = demoGlobal(PROTOKOLL_DEMO); const id = uid();
      g.schreib({ ...g.lies(), [id]: { id, ...e, am: new Date().toISOString() } });
      return Promise.resolve();
    }
    return addDoc(collection(getFirestore(app()), CONFIG.firestoreSammlung || 'betriebe', aktuellerBetrieb(), 'protokoll'), { ...e, am: serverTimestamp() })
      .then(() => {}).catch((err) => console.warn('Zugriffsprotokoll:', err?.message || err));
  },
  /** Neueste Einträge zuerst (nur Admins dürfen lesen). */
  async liste({ max = 300 } = {}) {
    if (DEMO_MODUS) return Object.values(demoGlobal(PROTOKOLL_DEMO).lies()).sort((a, b) => String(b.am).localeCompare(String(a.am))).slice(0, max);
    const q = query(collection(getFirestore(app()), CONFIG.firestoreSammlung || 'betriebe', aktuellerBetrieb(), 'protokoll'), orderBy('am', 'desc'), limit(max));
    const s = await getDocs(q);
    return s.docs.map((d) => { const x = d.data(); return { id: d.id, ...x, am: x.am?.toDate ? x.am.toDate().toISOString() : String(x.am || '') }; });
  },
};

// ---------------------------------------------------------------------------
// Runde 35 – Plattformverwaltung (Softwarebetreiber), getrennt von den Betrieben:
// Firestore plattform/daten/<sammlung>/<id>; Zugriff nur für Konten mit
// Eintrag in plattformAdmins/<uid> (wird in der Firebase-Konsole gesetzt).
// Betriebe dürfen nur ihren eigenen Registrierungseintrag anlegen und lesen.
// ---------------------------------------------------------------------------
export const PLATTFORM_SAMMLUNGEN = ['betriebe', 'einstellungen', 'tickets', 'supportzugriffe', 'wartung', 'versionen', 'fehler', 'rechnungen'];
const plattformDemo = (s) => demoGlobal(`plattform:${s}`);
export const plattformDaten = {
  async istAdmin() {
    if (DEMO_MODUS) return true;
    if (!eigeneUid) return false;
    const s = await getDoc(doc(getFirestore(app()), 'plattformAdmins', eigeneUid)).catch(() => null);
    return !!s?.exists();
  },
  async liste(samm) {
    if (!PLATTFORM_SAMMLUNGEN.includes(samm)) throw new Error('Unbekannte Sammlung.');
    if (DEMO_MODUS) return Object.values(plattformDemo(samm).lies());
    const s = await getDocs(collection(getFirestore(app()), 'plattform', 'daten', samm));
    return s.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  async lies(samm, id) {
    if (DEMO_MODUS) return plattformDemo(samm).lies()[id] || null;
    const s = await getDoc(doc(getFirestore(app()), 'plattform', 'daten', samm, id));
    return s.exists() ? { id: s.id, ...s.data() } : null;
  },
  async put(samm, eintrag) {
    if (!PLATTFORM_SAMMLUNGEN.includes(samm) || !eintrag?.id) throw new Error('Ungültiger Eintrag.');
    const sauber = JSON.parse(JSON.stringify(eintrag));
    if (DEMO_MODUS) { const g = plattformDemo(samm); g.schreib({ ...g.lies(), [eintrag.id]: sauber }); return sauber; }
    await setDoc(doc(getFirestore(app()), 'plattform', 'daten', samm, eintrag.id), sauber);
    return sauber;
  },
  /** Ein Betrieb meldet sich einmalig an (nur eigener Eintrag, nur Stammdaten). */
  async betriebMelden({ betriebId, firmenname, email, emailBestaetigt = false, jetzt = new Date().toISOString() }) {
    const e = { id: betriebId, firmenname: String(firmenname || '').slice(0, 120), email: String(email || '').slice(0, 120).toLowerCase(), tarif: 'solo', status: emailBestaetigt ? 'bestaetigt' : 'registriert', registriertAm: jetzt, zahlung: 'keine', verlauf: [{ am: jetzt, aktion: 'registriert' }] };
    if (DEMO_MODUS) { const g = plattformDemo('betriebe'); if (!g.lies()[betriebId]) g.schreib({ ...g.lies(), [betriebId]: e }); return e; }
    const r = doc(getFirestore(app()), 'plattform', 'daten', 'betriebe', betriebId);
    const s = await getDoc(r).catch(() => null);
    if (s?.exists()) return s.data();
    await setDoc(r, e);
    return e;
  },
};
