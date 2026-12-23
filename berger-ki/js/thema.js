// Darstellung: hell, dunkel oder automatisch wie das Gerät (pro Gerät gespeichert).
export const THEMEN = { auto: 'Automatisch', hell: 'Hell', dunkel: 'Dunkel' };
const SCHLUESSEL = 'kk-thema';
const systemDunkel = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

export function themaLesen() {
  try { const v = localStorage.getItem(SCHLUESSEL); return v in THEMEN ? v : 'auto'; } catch { return 'auto'; }
}

/** Ergebnis für eine Wahl: ist es dunkel? */
export const istDunkel = (wahl, system) => wahl === 'dunkel' || (wahl === 'auto' && !!system);

export function themaAnwenden(wahl = themaLesen()) {
  const html = document.documentElement;
  if (wahl === 'auto') html.removeAttribute('data-thema'); else html.dataset.thema = wahl;
  const dunkel = istDunkel(wahl, systemDunkel());
  html.classList.toggle('dunkel', dunkel);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dunkel ? '#121615' : '#f4f1ea');
  return dunkel;
}

export function themaSetzen(wahl) {
  const w = wahl in THEMEN ? wahl : 'auto';
  try { if (w === 'auto') localStorage.removeItem(SCHLUESSEL); else localStorage.setItem(SCHLUESSEL, w); } catch { /* privat */ }
  return themaAnwenden(w);
}

/** Einmal beim Start: anwenden und dem System folgen, solange „Automatisch“ gilt. */
export function themaStart() {
  themaAnwenden();
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (themaLesen() === 'auto') themaAnwenden('auto'); }); } catch { /* alt */ }
}
