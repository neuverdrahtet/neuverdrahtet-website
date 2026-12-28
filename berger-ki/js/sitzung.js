// Sitzungen, automatische Abmeldung und Zugriffsprotokoll (Crafturio Runde 25d).
// Reine Logik ohne DOM und Firebase, damit sie getestet werden kann.

/** Arten im Zugriffsprotokoll – gleiche Liste wie in firestore.rules. */
export const PROTOKOLL_ARTEN = {
  anmeldung: 'Anmeldung',
  abmeldung: 'Abmeldung',
  'auto-abmeldung': 'Automatisch abgemeldet',
  export: 'Export',
  personalakte: 'Personalakte geöffnet',
  rechte: 'Rolle / Rechte geändert',
  zweifaktor: 'Zwei-Faktor-Anmeldung',
};

/** Auswahl für die automatische Abmeldung (Minuten, 0 = aus). */
export const ABMELDEN_STUFEN = [0, 15, 30, 60, 120, 240, 480];
export const abmeldenText = (m) => (!m ? 'nie' : m < 60 ? `nach ${m} Minuten` : `nach ${m / 60} Stunde${m === 60 ? '' : 'n'}`);

/** Gültige Minutenzahl (sonst 0 = aus). */
export function abmeldenMinuten(wert) {
  const n = Number(wert);
  return ABMELDEN_STUFEN.includes(n) ? n : 0;
}

/** Ist die automatische Abmeldung fällig? (Zeiten in ms) */
export function abmeldenFaellig(letzteAktivitaet, jetzt, minuten) {
  const m = abmeldenMinuten(minuten);
  if (!m || !Number.isFinite(letzteAktivitaet)) return false;
  return jetzt - letzteAktivitaet >= m * 60000;
}

/** Kurze Gerätebeschreibung aus dem User-Agent, ohne Versionsnummern (Datensparsamkeit). */
export function geraetKurz(ua = '') {
  const s = String(ua);
  const browser = /Edg\//.test(s) ? 'Edge' : /OPR\/|Opera/.test(s) ? 'Opera' : /Firefox\//.test(s) ? 'Firefox'
    : /SamsungBrowser/.test(s) ? 'Samsung Internet' : /Chrome\//.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : 'Browser';
  const system = /iPhone|iPod/.test(s) ? 'iPhone' : /iPad/.test(s) ? 'iPad' : /Android/.test(s) ? 'Android'
    : /Windows/.test(s) ? 'Windows' : /Mac OS X|Macintosh/.test(s) ? 'Mac' : /CrOS/.test(s) ? 'ChromeOS' : /Linux/.test(s) ? 'Linux' : 'unbekannt';
  return `${browser} · ${system}`;
}

/**
 * Letzte Anmeldung je Konto und Gerät aus dem Protokoll (neueste zuerst).
 * eintraege: [{ uid, name, art, am (ISO), geraet }]
 */
export function letzteSitzungen(eintraege) {
  const je = new Map();
  for (const e of [...(eintraege || [])].sort((a, b) => String(b.am).localeCompare(String(a.am)))) {
    if (e.art !== 'anmeldung') continue;
    const k = `${e.uid}|${e.geraet || ''}`;
    if (!je.has(k)) je.set(k, { uid: e.uid, name: e.name || '', geraet: e.geraet || '', am: e.am });
  }
  return [...je.values()];
}

/** Filter fürs Protokoll: Art und/oder Konto. */
export function protokollFilter(eintraege, { art = '', uid = '' } = {}) {
  return (eintraege || []).filter((e) => (!art || e.art === art) && (!uid || e.uid === uid));
}
