// Chat zwischen Baustelle und Büro: Nachrichten und Fotos je Projekt.
// Reine Logik ohne Oberfläche (Prüfen, Sortieren, Ungelesen zählen), damit
// sie sich ohne Browser testen lässt. Ablage in der Sammlung "chat" des
// Bestands: { id, projektId, uid, name, rolle, mitarbeiterId, mitarbeiterIds,
// text, foto?, am }. mitarbeiterIds = Team der Baustelle beim Senden; nur
// diese Mitarbeiter dürfen die Nachricht lesen (siehe firestore.rules).

export const CHAT_MAX = 2000;
export const CHAT_SAMMLUNG = 'chat';
const GELESEN_KEY = 'kk-chat-gelesen';

const kurz = (s, n) => String(s ?? '').replace(/\r\n?/g, '\n').trim().slice(0, n);

/**
 * Baut eine gültige Chat-Nachricht oder wirft einen Fehler mit deutschem Text.
 * rolle: 'buero' | 'mitarbeiter'. Ein Mitarbeiter muss im Team der Baustelle sein.
 */
export function chatNachricht({ id, projektId, uid, name, rolle, mitarbeiterId = '', mitarbeiterIds = [], text = '', foto = null, am = new Date().toISOString() }) {
  const t = kurz(text, CHAT_MAX + 1);
  if (t.length > CHAT_MAX) throw new Error(`Nachricht zu lang (höchstens ${CHAT_MAX} Zeichen).`);
  if (!t && !foto?.url) throw new Error('Bitte etwas schreiben oder ein Foto anhängen.');
  if (!id || !projektId || !uid) throw new Error('Nachricht unvollständig.');
  if (!['buero', 'mitarbeiter'].includes(rolle)) throw new Error('Unbekannte Rolle.');
  const team = [...new Set((mitarbeiterIds || []).map(String).filter(Boolean))].slice(0, 50);
  if (rolle === 'mitarbeiter' && (!mitarbeiterId || !team.includes(String(mitarbeiterId)))) throw new Error('Du bist dieser Baustelle nicht zugeteilt.');
  const n = {
    id: String(id), projektId: String(projektId), uid: String(uid), name: kurz(name, 80) || (rolle === 'buero' ? 'Büro' : 'Mitarbeiter'),
    rolle, mitarbeiterId: rolle === 'mitarbeiter' ? String(mitarbeiterId) : '', mitarbeiterIds: team, text: t, am: String(am).slice(0, 40),
  };
  if (foto?.url) n.foto = { url: String(foto.url), pfad: String(foto.pfad || ''), name: kurz(foto.name, 120) || 'Foto.jpg' };
  return n;
}

/** Nachrichten eines Projekts, älteste zuerst. */
export function chatVerlauf(nachrichten, projektId) {
  return (nachrichten || []).filter((n) => n && n.projektId === projektId && !n._geloescht)
    .sort((a, b) => String(a.am).localeCompare(String(b.am)) || String(a.id).localeCompare(String(b.id)));
}

/** Anzahl der Nachrichten anderer, die neuer sind als "gelesen bis". */
export function ungelesen(nachrichten, gelesenBis, eigeneUid) {
  return (nachrichten || []).filter((n) => n && n.uid !== eigeneUid && String(n.am) > String(gelesenBis || '')).length;
}

/**
 * Für das Büro: je Projekt die ungelesenen Nachrichten der Baustelle.
 * Liefert [{ projektId, anzahl, letzte }] – neueste zuerst.
 */
export function ungelesenJeProjekt(nachrichten, gelesen, eigeneUid) {
  const je = new Map();
  for (const n of nachrichten || []) {
    if (!n || n._geloescht || n.uid === eigeneUid || String(n.am) <= String(gelesen?.[n.projektId] || '')) continue;
    const e = je.get(n.projektId) || { projektId: n.projektId, anzahl: 0, letzte: null };
    e.anzahl += 1;
    if (!e.letzte || String(n.am) > String(e.letzte.am)) e.letzte = n;
    je.set(n.projektId, e);
  }
  return [...je.values()].sort((a, b) => String(b.letzte.am).localeCompare(String(a.letzte.am)));
}

/** Kurzer Text für Vorschau und Push ("📷 Foto" bei reinem Bild). */
export function chatVorschau(n, max = 120) {
  const t = String(n?.text || '').replace(/\s+/g, ' ').trim();
  if (t) return (n.foto ? '📷 ' : '') + (t.length > max ? `${t.slice(0, max - 1)}…` : t);
  return n?.foto ? '📷 Foto' : '';
}

/** Daten für die Push-Benachrichtigung (der Server setzt das Ziel selbst). */
export function chatPush(n, projektTitel = '') {
  return { titel: `💬 ${n.name}${projektTitel ? ` · ${projektTitel}` : ''}`.slice(0, 80), text: chatVorschau(n, 200), projektId: n.projektId };
}

/** Datum über einer Gruppe von Nachrichten (Heute, Gestern oder TT.MM.JJJJ). */
export function chatTag(am, heute = new Date()) {
  const d = new Date(am);
  if (Number.isNaN(d.getTime())) return '';
  const tag = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const gestern = new Date(heute); gestern.setDate(heute.getDate() - 1);
  if (tag(d) === tag(heute)) return 'Heute';
  if (tag(d) === tag(gestern)) return 'Gestern';
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

export const chatUhrzeit = (am) => { const d = new Date(am); return Number.isNaN(d.getTime()) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** Muss das Team der alten Nachrichten nachgezogen werden? (neues Teammitglied soll den Verlauf sehen) */
export function teamVeraltet(n, team) {
  const a = [...(n.mitarbeiterIds || [])].map(String).sort().join(',');
  const b = [...new Set((team || []).map(String).filter(Boolean))].sort().join(',');
  return a !== b;
}

// ---------------------------------------------------------------------------
// "Gelesen bis" je Projekt auf diesem Gerät
// ---------------------------------------------------------------------------
function speicher() { try { return globalThis.localStorage || null; } catch { return null; } }
export function gelesenAlle() {
  try { return JSON.parse(speicher()?.getItem(GELESEN_KEY) || '{}') || {}; } catch { return {}; }
}
export function gelesenBis(projektId) { return gelesenAlle()[projektId] || ''; }
export function setzeGelesen(projektId, am) {
  const alle = gelesenAlle();
  if (String(am || '') <= String(alle[projektId] || '')) return;
  alle[projektId] = String(am);
  // Nicht endlos wachsen lassen: die 300 zuletzt gelesenen Projekte behalten
  const eintraege = Object.entries(alle).sort((a, b) => String(b[1]).localeCompare(String(a[1]))).slice(0, 300);
  try { speicher()?.setItem(GELESEN_KEY, JSON.stringify(Object.fromEntries(eintraege))); } catch { /* voll */ }
}
