// Ladezeiten der letzten Seitenwechsel (nur im Speicher dieses Geräts, keine
// Übertragung). Angezeigt unter Einstellungen → App-Stand, damit sich
// langsame Seiten mit echten Daten und echtem Netz erkennen lassen.

export function ladezeitenSpeicher({ max = 12, jetzt = () => Date.now() } = {}) {
  const liste = [];
  return {
    merke(seite, ms) {
      liste.unshift({ seite: seite || 'heute', ms: Math.max(0, Math.round(ms)), am: jetzt() });
      liste.length = Math.min(liste.length, max);
    },
    liste: () => liste.slice(),
  };
}

/** "0,4 s" bzw. "850 ms" */
export function dauerText(ms) {
  return ms >= 1000 ? `${String(Math.round(ms / 100) / 10).replace('.', ',')} s` : `${Math.round(ms)} ms`;
}

/** Version vom Service Worker erfragen ({ cache, inhalt } oder null nach Frist). */
export function swVersion(sw = globalThis.navigator?.serviceWorker, frist = 1500) {
  return new Promise((resolve) => {
    const ctrl = sw?.controller;
    if (!ctrl) { resolve(null); return; }
    const t = setTimeout(() => { sw.removeEventListener('message', h); resolve(null); }, frist);
    function h(e) {
      if (e.data?.typ !== 'kk-version') return;
      clearTimeout(t); sw.removeEventListener('message', h); resolve({ cache: e.data.cache, inhalt: e.data.inhalt });
    }
    sw.addEventListener('message', h);
    ctrl.postMessage({ typ: 'kk-version' });
  });
}
