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

/**
 * Exportschutz (Runde 25e): Dateien mit Massendaten (Kunden, Rechnungen,
 * Lohn, Buchhaltung, Gesamtsicherung) brauchen das Recht "export" und werden
 * im Zugriffsprotokoll vermerkt. Einzelbelege (PDF eines Angebots, eine
 * Bestellung an den Lieferanten, Vorlagen) sind keine Datenexporte.
 * Ergebnis: null (kein Datenexport) oder { name, rechtNoetig }.
 */
const EXPORT_MUSTER = [
  [/^berger-ki-export-/i, 'Gesamtsicherung'],
  [/^Kunden_/, 'Kundenliste'],
  [/^(Ausgangsrechnungen|Eingangsrechnungen|Einnahmen_Ausgaben|USt-Vorschau|Belegjournal|Festschreibung)_/, 'Rechnungsdaten'],
  [/^(Kassenbuch|Ueberweisungen)_/, 'Zahlungsdaten'],
  [/^(Lohn_|LODAS_|Stundenzettel_|Fehlzeiten_|Praemien_|Verpflegung_|Dienstwagen-)/, 'Lohn- und Personaldaten'],
  [/^(Jahresunterlagen_|Anlagenverzeichnis-)/, 'Jahresunterlagen'],
  [/^(Deckungsbeitraege|Projektergebnisse)_/, 'Auswertung'],
];
export function exportArt(dateiname = '') {
  const n = String(dateiname || '');
  // DSGVO-Auskunft an einen Kunden: Pflicht des Betriebs, nur protokollieren
  if (/^Datenauskunft-/.test(n)) return { name: 'Datenauskunft (DSGVO)', rechtNoetig: false };
  const t = EXPORT_MUSTER.find(([re]) => re.test(n));
  return t ? { name: t[1], rechtNoetig: true } : null;
}

/** Anzeige des KI-Verbrauchs: { text, prozent (0–100 oder null), warnung, gesperrt }. */
export function kiStandText(s) {
  const de = (x) => Number(x || 0).toLocaleString('de-DE');
  if (!s || s.verfuegbar === false) return { text: 'Verbrauch wird auf diesem Server nicht gezählt.', prozent: null, warnung: false, gesperrt: false };
  const basis = `${de(s.tokens)} Tokens bei ${de(s.anfragen)} KI-Anfragen im ${String(s.monat || '').split('-').reverse().join('.')}`;
  if (!s.grenze) return { text: `${basis} – ohne Budget-Grenze.`, prozent: null, warnung: false, gesperrt: false };
  const prozent = Math.min(100, Math.round((Number(s.tokens) / s.grenze) * 100));
  return { text: `${basis} – ${prozent} % von ${de(s.grenze)} Tokens.`, prozent, warnung: prozent >= 80, gesperrt: Number(s.tokens) >= s.grenze };
}
