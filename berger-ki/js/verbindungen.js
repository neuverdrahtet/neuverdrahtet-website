// Verbindungen eines Betriebs mit eigenen Konten (CONFIG.eigeneKonten):
// KI-Worker, Lexware-Worker (Adresse + App-Secret) und Google-Client-ID
// liegen dann in Berger KI selbst (<einstellungen>/verbindungen) statt in
// den Werkora-Einstellungen. Leere Werte fallen auf die alten Quellen zurück.
let werte = {};

export const VERBINDUNG_FELDER = [
  ['kiApiUrl', 'KI-Server (Worker-Adresse)', 'https://…workers.dev/berger-ki'],
  ['lexwareUrl', 'Lexware-Worker (Adresse)', 'https://…workers.dev'],
  ['lexwareSecret', 'Lexware App-Secret', ''],
  ['googleClientId', 'Google-Client-ID (Postfach)', '…apps.googleusercontent.com'],
];

export function setzeVerbindungen(v) { werte = { ...(v || {}) }; }
export function verbindung(feld) { return String(werte[feld] || '').trim(); }

/** Verbindungen aus den Werkora-Einstellungen (einstellungen/global). */
export function verbindungenAusWerkora(e, { kiAnhang = '' } = {}) {
  if (!e) return {};
  const url = (x) => String(x || '').trim().replace(/\/$/, '');
  const v = {
    kiApiUrl: url(e.aiWorkerUrl) ? url(e.aiWorkerUrl) + kiAnhang : '',
    lexwareUrl: url(e.lexofficeWorkerUrl),
    lexwareSecret: String(e.lexofficeAppSecret || '').trim(),
    googleClientId: String(e.googleClientId || '').trim(),
  };
  return Object.fromEntries(Object.entries(v).filter(([, w]) => w));
}

/** Prüft Eingaben aus dem Formular; leeres Secret = altes behalten. */
export function verbindungenAusFormular(d, alt = {}) {
  const v = {};
  for (const [feld] of VERBINDUNG_FELDER) {
    const w = String(d[feld] ?? '').trim();
    if (feld === 'lexwareSecret' && !w) { if (alt.lexwareSecret) v.lexwareSecret = alt.lexwareSecret; continue; }
    if (['kiApiUrl', 'lexwareUrl'].includes(feld) && w && !/^https:\/\/[^\s]+$/.test(w)) throw new Error(`Die Adresse muss mit https:// beginnen (${feld === 'kiApiUrl' ? 'KI-Server' : 'Lexware'}).`);
    if (w.length > 300) throw new Error('Eintrag zu lang.');
    if (w) v[feld] = feld.endsWith('Url') ? w.replace(/\/$/, '') : w;
  }
  return v;
}
