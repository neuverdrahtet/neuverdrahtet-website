// Hinweis bzw. Neuladen, wenn der Service Worker einen neuen Stand aktiviert hat.
/**
 * Neue Version: Der Service Worker liefert die App vom Gerät. Ist ein neuer
 * Stand installiert (controllerchange), lädt die Seite neu – sofort, wenn sie
 * gerade erst geöffnet wurde oder im Hintergrund liegt, sonst nach Klick auf
 * den Hinweis (nichts geht verloren, was gerade eingetippt wird).
 */
export function neueVersionBeobachten(sw, { jetzt, neuLaden = () => location.reload(), doc = globalThis.document, frisch = 8000 } = {}) {
  let warSchon = !!sw.controller;
  let fertig = false;
  const laden = () => { if (!fertig) { fertig = true; neuLaden(); } };
  sw.addEventListener('controllerchange', () => {
    if (!warSchon) { warSchon = true; return; } // erste Installation: Seite ist schon aktuell
    if (jetzt() < frisch || doc?.hidden) { laden(); return; }
    doc?.addEventListener?.('visibilitychange', () => { if (doc.hidden) laden(); });
    if (!doc?.body || doc.getElementById('kk-neu')) return;
    const el = doc.createElement('div');
    el.id = 'kk-neu';
    el.className = 'neue-version';
    el.setAttribute('role', 'status');
    el.innerHTML = '<span>Neue Version bereit</span><button type="button" class="btn klein">Neu laden</button>';
    el.querySelector('button').addEventListener('click', laden);
    doc.body.appendChild(el);
  });
}
