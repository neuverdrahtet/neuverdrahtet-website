// Berger KI Software - Textbausteine: gespeicherte Langtexte (in den
// Firmendaten), die mit einem Tipp in Positionen oder den Text vor den
// Positionen eingefügt werden. Platzhalter: {kunde} {ort} {firma} {datum}.
// Reine Logik (tests/textbausteine.test.mjs).

export const BAUSTEIN_ORTE = { position: 'Positionen', anschreiben: 'Text vor den Positionen', beide: 'überall' };
export const PLATZHALTER = ['{kunde}', '{ort}', '{firma}', '{datum}'];

export function textbaustein(e = {}, alt = {}) {
  const titel = String(e.titel || '').trim().slice(0, 80);
  const text = String(e.text || '').replace(/\r\n/g, '\n').trim().slice(0, 4000);
  if (!titel) throw new Error('Bitte einen Titel für den Textbaustein eingeben.');
  if (!text) throw new Error('Bitte den Text eingeben.');
  return { id: alt.id || e.id, titel, text, ort: BAUSTEIN_ORTE[e.ort] ? e.ort : 'beide' };
}

export function mitTextbaustein(liste = [], tb) {
  const neu = liste.some((x) => x.id === tb.id) ? liste.map((x) => (x.id === tb.id ? tb : x)) : [...liste, tb];
  return neu.sort((a, b) => a.titel.localeCompare(b.titel, 'de'));
}
export const ohneTextbaustein = (liste = [], id) => liste.filter((x) => x.id !== id);

/** Bausteine für einen Einsatzort ('position' | 'anschreiben'), gefiltert nach Suchtext. */
export function bausteineFuer(liste = [], ort, suche = '') {
  const q = String(suche || '').trim().toLowerCase();
  return liste.filter((x) => (x.ort === 'beide' || x.ort === ort) && (!q || `${x.titel} ${x.text}`.toLowerCase().includes(q)));
}

/** Platzhalter ersetzen; unbekannte Werte werden leer. */
export function mitPlatzhaltern(text, { kunde = '', ort = '', firma = '', datum = '' } = {}) {
  return String(text || '').replace(/\{(kunde|ort|firma|datum)\}/g, (_, k) => ({ kunde, ort, firma, datum })[k] || '').replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+([.,;:!?])/g, '$1');
}

/** Baustein an vorhandenen Text anhängen (Absatz dazwischen), ohne ihn doppelt einzufügen. */
export function textEinfuegen(vorhanden, baustein) {
  const a = String(vorhanden || '').trimEnd();
  const b = String(baustein || '').trim();
  if (!b) return a;
  if (a.includes(b)) return a;
  return a ? `${a}\n\n${b}` : b;
}
