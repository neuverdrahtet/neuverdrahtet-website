// Doppelte Kunden finden und zusammenführen: Name, E-Mail, Telefon, Adresse
// normalisiert vergleichen; beim Zusammenführen Felder ergänzen, Listen
// vereinen und alle Verweise (kundeId) in den Sammlungen umhängen.
// Reine Logik (tests/runde21.test.mjs).

/** Sammlungen, in denen Dokumente per kundeId auf Kunden zeigen. */
export const DUB_SAMMLUNGEN = ['projekte', 'akte', 'vertraege', 'anfragen', 'aufgaben', 'termine', 'kasse', 'quittungen', 'belege', 'inventar', 'bestellungen', 'freigaben'];

const RECHTSFORM = /\b(gmbh|mbh|ug|ag|kg|ohg|gbr|ek|e k|inh|inhaber|co|und co|haftungsbeschraenkt|gmbh co kg)\b/g;
const umlaut = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');

export function normName(k = {}) {
  const roh = k.firma ? k.firma : [k.vorname, k.nachname].filter(Boolean).join(' ') || k.name || '';
  return umlaut(roh).replace(/&/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(RECHTSFORM, ' ').split(/\s+/).filter((w) => w.length > 1 && !['herr', 'frau', 'familie', 'fam', 'dr'].includes(w)).sort().join(' ');
}
export const normMail = (s) => String(s || '').trim().toLowerCase();
export function normTel(s) {
  let d = String(s || '').replace(/[^\d+]/g, '');
  d = d.replace(/^\+49|^0049/, '0').replace(/\D/g, '');
  return d.length >= 7 ? d.slice(-9) : '';
}
export function normAdresse(k = {}) {
  const str = umlaut(k.strasse).replace(/strasse|str\./g, 'str').replace(/[^a-z0-9]/g, '');
  return str && k.plz ? `${String(k.plz).trim()}|${str}` : '';
}

export function abstand(a, b) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 3) return 9;
  const v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = v[0]; v[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = v[j];
      v[j] = Math.min(v[j] + 1, v[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return v[b.length];
}

/** Paare möglicher Dubletten, wahrscheinlichste zuerst: [{ a, b, score, gruende }] */
export function dublettenFinden(kunden = [], { ignoriert = [] } = {}) {
  const aktiv = kunden.filter((k) => k && !k._geloescht);
  const info = aktiv.map((k) => ({ k, name: normName(k), mail: normMail(k.email), tel: normTel(k.telefon || k.mobil), tel2: normTel(k.mobil), adr: normAdresse(k), plz: String(k.plz || '').trim() }));
  const ign = new Set(ignoriert.map((x) => [x[0], x[1]].sort().join('|')));
  const index = new Map();
  const add = (key, i) => { if (!key) return; if (!index.has(key)) index.set(key, new Set()); index.get(key).add(i); };
  info.forEach((x, i) => {
    add(`m:${x.mail}`, i); add(`t:${x.tel}`, i); add(`t:${x.tel2}`, i); add(`a:${x.adr}`, i);
    if (x.name) add(`n:${x.name}`, i);
    if (x.plz && x.name) add(`p:${x.plz}|${x.name.split(' ')[0]}`, i);
    if (x.plz && x.name) add(`p:${x.plz}|${x.name.split(' ').at(-1)}`, i);
  });
  const paare = new Map();
  for (const set of index.values()) {
    const ids = [...set];
    if (ids.length < 2 || ids.length > 30) continue;
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) paare.set(`${Math.min(ids[i], ids[j])}|${Math.max(ids[i], ids[j])}`, [ids[i], ids[j]]);
  }
  const out = [];
  for (const [i, j] of paare.values()) {
    const a = info[i]; const b = info[j];
    if (ign.has([a.k.id, b.k.id].sort().join('|'))) continue;
    const gruende = [];
    let score = 0;
    if (a.mail && a.mail === b.mail) { score += 3; gruende.push('gleiche E-Mail'); }
    if ((a.tel && (a.tel === b.tel || a.tel === b.tel2)) || (a.tel2 && (a.tel2 === b.tel || a.tel2 === b.tel2))) { score += 3; gruende.push('gleiche Telefonnummer'); }
    if (a.adr && a.adr === b.adr) { score += 2; gruende.push('gleiche Adresse'); }
    if (a.name && a.name === b.name) { score += 2; gruende.push('gleicher Name'); } else if (a.name && b.name && abstand(a.name, b.name) <= 2) { score += 1; gruende.push('ähnlicher Name'); }
    if (score >= 3) out.push({ a: a.k, b: b.k, score, gruende });
  }
  return out.sort((x, y) => y.score - x.score || String(x.a.nachname || x.a.firma || '').localeCompare(String(y.a.nachname || y.a.firma || ''), 'de'));
}

const leer = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
const SYSTEM = new Set(['id', 'erstelltAm', 'geaendertAm', 'nummer', '_geloescht', 'zusammengefuehrt']);

/** Kunde „haupt“ übernimmt „dup“: leere Felder ergänzen, Listen vereinen, Notizen anhängen. */
export function kundenZusammenfuehren(haupt, dup, { jetzt = new Date().toISOString() } = {}) {
  if (!haupt || !dup || haupt.id === dup.id) throw new Error('Bitte zwei verschiedene Kunden wählen.');
  const neu = { ...haupt };
  const uebernommen = [];
  for (const [k, v] of Object.entries(dup)) {
    if (SYSTEM.has(k) || leer(v)) continue;
    const h = neu[k];
    if (leer(h)) { neu[k] = v; uebernommen.push(k); continue; }
    if (Array.isArray(h) && Array.isArray(v)) {
      const schluessel = (x) => (x && typeof x === 'object' ? (x.id ? `id:${x.id}` : JSON.stringify(x)) : String(x));
      const da = new Set(h.map(schluessel));
      const dazu = v.filter((x) => !da.has(schluessel(x)));
      if (dazu.length) { neu[k] = [...h, ...dazu]; uebernommen.push(k); }
      continue;
    }
    if ((k === 'notiz' || k === 'notizen') && typeof h === 'string' && typeof v === 'string' && !h.includes(v)) { neu[k] = `${h}\n${v}`.slice(0, 4000); uebernommen.push(k); }
  }
  if (dup.email && haupt.email && normMail(dup.email) !== normMail(haupt.email)) neu.email2 = neu.email2 || dup.email;
  if (dup.telefon && haupt.telefon && normTel(dup.telefon) !== normTel(haupt.telefon)) neu.telefon2 = neu.telefon2 || dup.telefon;
  neu.zusammengefuehrt = [...(haupt.zusammengefuehrt || []), { id: dup.id, nummer: dup.nummer || '', name: [dup.firma, dup.vorname, dup.nachname].filter(Boolean).join(' '), am: jetzt }].slice(-20);
  return { kunde: neu, uebernommen };
}

/** Verweis eines Dokuments umhängen; null wenn nichts zu ändern ist. */
export function verweisUmhaengen(doc, dupId, hauptId) {
  if (!doc || doc._geloescht) return null;
  let geaendert = false;
  const neu = { ...doc };
  if (doc.kundeId === dupId) { neu.kundeId = hauptId; geaendert = true; }
  if (Array.isArray(doc.kundeIds) && doc.kundeIds.includes(dupId)) { neu.kundeIds = [...new Set(doc.kundeIds.map((x) => (x === dupId ? hauptId : x)))]; geaendert = true; }
  if (doc.kunde && typeof doc.kunde === 'object' && doc.kunde.id === dupId) { neu.kunde = { ...doc.kunde, id: hauptId }; geaendert = true; }
  return geaendert ? neu : null;
}

/** Wie viele Verweise je Sammlung auf den Kunden zeigen (für die Vorschau). */
export function verweiseZaehlen(sammlungen = {}, kundeId) {
  const out = {};
  for (const [name, docs] of Object.entries(sammlungen)) {
    const n = (docs || []).filter((d) => verweisUmhaengen(d, kundeId, '_')).length;
    if (n) out[name] = n;
  }
  return out;
}
