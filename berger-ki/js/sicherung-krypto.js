// Verschlüsselte Betriebssicherung (Crafturio Runde 27b): AES-256-GCM mit
// einem Schlüssel aus dem Passwort (PBKDF2-SHA-256, 310 000 Runden, Salz
// je Sicherung). Das Passwort verlässt das Gerät nie und wird nirgends
// gespeichert – ohne Passwort ist die Sicherung nicht lesbar.
export const VERSCHLUESSELT = 'crafturio-sicherung-verschluesselt';
const RUNDEN = 310000;
export const MIN_PASSWORT = 10;

const b64 = (bytes) => { let s = ''; const u = new Uint8Array(bytes); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const ausB64 = (t) => Uint8Array.from(atob(String(t || '')), (c) => c.charCodeAt(0));

async function schluessel(passwort, salz, runden) {
  const roh = await crypto.subtle.importKey('raw', new TextEncoder().encode(passwort), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: runden }, roh, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export const istVerschluesselt = (d) => !!d && typeof d === 'object' && d.format === VERSCHLUESSELT;

/** Prüft ein neues Passwort; Fehlermeldung oder ''. */
export function passwortProblem(passwort, wiederholung) {
  const p = String(passwort || '');
  if (p.length < MIN_PASSWORT) return `Das Passwort braucht mindestens ${MIN_PASSWORT} Zeichen.`;
  if (wiederholung !== undefined && p !== String(wiederholung)) return 'Die beiden Passwörter stimmen nicht überein.';
  return '';
}

/** Objekt → verschlüsselte Hülle (JSON-fähig). Metadaten bleiben lesbar, der Inhalt nicht. */
export async function verschluesseln(daten, passwort, { runden = RUNDEN } = {}) {
  const problem = passwortProblem(passwort);
  if (problem) throw new Error(problem);
  const salz = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await schluessel(passwort, salz, runden);
  const klar = new TextEncoder().encode(JSON.stringify(daten));
  const geheim = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, klar);
  return {
    format: VERSCHLUESSELT, version: 1,
    erstelltAm: daten?.exportiertAm || new Date().toISOString(),
    app: daten?.app || '',
    kdf: { name: 'PBKDF2', hash: 'SHA-256', runden, salz: b64(salz) },
    verfahren: 'AES-256-GCM', iv: b64(iv),
    inhalt: b64(geheim),
  };
}

/** Verschlüsselte Hülle → ursprüngliches Objekt. Falsches Passwort oder veränderte Datei: Fehler. */
export async function entschluesseln(huelle, passwort) {
  if (!istVerschluesselt(huelle)) throw new Error('Das ist keine verschlüsselte Sicherung.');
  if (huelle.version !== 1 || huelle.kdf?.name !== 'PBKDF2' || huelle.verfahren !== 'AES-256-GCM') throw new Error('Diese verschlüsselte Sicherung stammt aus einer neueren Version.');
  const runden = Number(huelle.kdf.runden);
  if (!(runden >= 100000 && runden <= 5000000)) throw new Error('Sicherung beschädigt (Schlüsselableitung).');
  const k = await schluessel(String(passwort || ''), ausB64(huelle.kdf.salz), runden);
  let klar;
  try { klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ausB64(huelle.iv) }, k, ausB64(huelle.inhalt)); } catch { throw new Error('Falsches Passwort oder die Datei wurde verändert.'); }
  return JSON.parse(new TextDecoder().decode(klar));
}
