// Unterschrift auf dem Bildschirm (Finger/Stift/Maus) als Sheet.
// Genutzt von der App und von der Kundenseite (Angebot per Link).
import { esc, toast, sheet, schliesseSheet, formularDaten } from './ui.js';
import { unterschrift } from './logik.js';

/** Unterschrift-Sheet. Liefert das Unterschrift-Objekt oder null (abgebrochen). */
export function unterschreibenLassen({ titel, text, name = '', ort = '', tx = (x) => x }) {
  return new Promise((resolve) => {
    const s = sheet(`
      <h3>${esc(titel)}</h3>
      <p style="margin-top:-4px">${esc(text)}</p>
      <div class="unterschrift-feld">
        <canvas aria-label="${esc(tx('Unterschriftsfeld'))}"></canvas>
        <span class="unterschrift-linie"></span>
        <span class="unterschrift-hinweis">${esc(tx('Hier mit dem Finger unterschreiben'))}</span>
        <button type="button" class="btn sekundaer klein-btn" data-leeren>${esc(tx('Löschen'))}</button>
      </div>
      <form id="uf">
        <div class="reihe">
          <label class="feld"><span>${esc(tx('Name (Druckbuchstaben)'))}</span><input name="name" value="${esc(name)}" autocomplete="off"></label>
          <label class="feld"><span>${esc(tx('Ort'))}</span><input name="ort" value="${esc(ort)}" autocomplete="off"></label>
        </div>
        <button class="btn block" type="submit">${esc(tx('Unterschrift übernehmen'))}</button>
      </form>`);
    const bg = s.closest('.sheet-bg');
    const canvas = s.querySelector('canvas');
    const hinweis = s.querySelector('.unterschrift-hinweis');
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const groesse = () => {
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111827';
    };
    groesse();
    let striche = [];
    let aktiv = null;
    const punkt = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zeichne = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const st of striche) {
        ctx.beginPath();
        st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        if (st.length === 1) ctx.lineTo(st[0][0] + 0.1, st[0][1] + 0.1);
        ctx.stroke();
      }
      hinweis.hidden = striche.length > 0;
    };
    canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); canvas.setPointerCapture(e.pointerId); aktiv = [punkt(e)]; striche.push(aktiv); zeichne(); });
    canvas.addEventListener('pointermove', (e) => {
      if (!aktiv) return;
      for (const ev of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) aktiv.push(punkt(ev));
      zeichne();
    });
    const ende = () => { aktiv = null; };
    canvas.addEventListener('pointerup', ende);
    canvas.addEventListener('pointercancel', ende);
    s.querySelector('[data-leeren]').addEventListener('click', () => { striche = []; zeichne(); });
    let fertig = false;
    const beende = (wert) => { if (fertig) return; fertig = true; beobachter.disconnect(); resolve(wert); };
    const beobachter = new MutationObserver(() => { if (!bg.isConnected) beende(null); });
    beobachter.observe(document.body, { childList: true });
    s.querySelector('#uf').addEventListener('submit', (e) => {
      e.preventDefault();
      const pkte = striche.flat();
      if (pkte.length < 8) { toast(tx('Bitte im Feld unterschreiben.')); return; }
      // Zuschneiden und auf max. 600 × 200 px als PNG
      const xs = pkte.map((q) => q[0]); const ys = pkte.map((q) => q[1]);
      const rand = 6;
      const x0 = Math.min(...xs) - rand; const y0 = Math.min(...ys) - rand;
      const w = Math.max(...xs) - x0 + rand; const h = Math.max(...ys) - y0 + rand;
      const aus = document.createElement('canvas');
      aus.width = 600; aus.height = 200;
      const f = Math.min(600 / w, 200 / h);
      const c2 = aus.getContext('2d');
      c2.lineWidth = Math.max(2, 2.4 * f * 0.8); c2.lineCap = 'round'; c2.lineJoin = 'round'; c2.strokeStyle = '#111827';
      const ox = (600 - w * f) / 2; const oy = (200 - h * f) / 2;
      for (const st of striche) {
        c2.beginPath();
        st.forEach(([x, y], i) => { const px = ox + (x - x0) * f; const py = oy + (y - y0) * f; if (i) c2.lineTo(px, py); else c2.moveTo(px, py); });
        if (st.length === 1) c2.lineTo(ox + (st[0][0] - x0) * f + 0.5, oy + (st[0][1] - y0) * f + 0.5);
        c2.stroke();
      }
      try {
        const u = unterschrift({ bild: aus.toDataURL('image/png'), ...formularDaten(e.target) });
        beende(u);
        schliesseSheet();
      } catch (err) { toast(tx(err.message), 'fehler'); }
    });
  });
}
