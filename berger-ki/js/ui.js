// Kleine UI-Helfer ohne Framework.

export function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function toast(text, art = 'info') {
  let host = document.getElementById('toasts');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toasts';
    host.className = 'toasts';
    host.setAttribute('aria-live', 'polite');
    document.body.appendChild(host);
  }
  // dieselbe Meldung nicht doppelt zeigen (z. B. Hinweis + abgefangener Fehler)
  if ([...host.children].some((c) => c.textContent === text)) return;
  while (host.children.length >= 2) host.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = `toast toast-${art}`;
  el.textContent = text;
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('sichtbar'));
  setTimeout(() => { el.classList.remove('sichtbar'); setTimeout(() => el.remove(), 250); }, art === 'fehler' ? 5000 : 3000);
}

/**
 * Meldung mit „Rückgängig“ (statt Rückfrage vorher). Nur für Dinge, die sich
 * vollständig wiederherstellen lassen – nie für Rechnungen, Kassenbuch o. Ä.
 * rueckgaengig: async () => {} stellt den alten Stand wieder her.
 */
export function toastRueckgaengig(text, rueckgaengig, { ms = 7000 } = {}) {
  let host = document.getElementById('toasts');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toasts';
    host.className = 'toasts';
    host.setAttribute('aria-live', 'polite');
    document.body.appendChild(host);
  }
  while (host.children.length >= 2) host.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = 'toast toast-ok toast-mit-knopf';
  const t = document.createElement('span');
  t.textContent = text;
  const k = document.createElement('button');
  k.type = 'button';
  k.className = 'toast-knopf';
  k.textContent = 'Rückgängig';
  el.append(t, k);
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('sichtbar'));
  const weg = () => { el.classList.remove('sichtbar'); setTimeout(() => el.remove(), 250); };
  const timer = setTimeout(weg, ms);
  k.addEventListener('click', async () => {
    clearTimeout(timer);
    k.disabled = true;
    try { await rueckgaengig(); weg(); toast('Wiederhergestellt', 'ok'); } catch (err) { weg(); toast(`Wiederherstellen fehlgeschlagen: ${err?.message || err}`, 'fehler'); }
  });
  return el;
}

/** Bottom-Sheet öffnen; liefert das Sheet-Element. */
export function sheet(html) {
  schliesseSheet();
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.id = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="sheet-griff"></div>${html}</div>`;
  bg.addEventListener('click', (e) => { if (e.target === bg) schliesseSheet(); });
  document.body.appendChild(bg);
  document.body.classList.add('sheet-offen');
  const erstes = bg.querySelector('input:not([type=hidden]), textarea, select');
  if (erstes && window.matchMedia('(pointer: fine)').matches) erstes.focus();
  return bg.querySelector('.sheet');
}

let nachSchliessen = null;
/** Wird aufgerufen, wenn ein offenes Sheet geschlossen wird (z. B. Ansicht auffrischen). */
export function beiSheetZu(fn) { nachSchliessen = fn; }

export function schliesseSheet() {
  const bg = document.getElementById('sheet-bg');
  if (!bg) return;
  bg.remove();
  document.body.classList.remove('sheet-offen');
  nachSchliessen?.();
}

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.body.classList.contains('mk-offen')) schliesseSheet(); });

/** Rückfrage als Sheet (window.confirm ist in eingebetteten Ansichten gesperrt). */
export function bestaetigen(text, { ja = 'Ja', nein = 'Abbrechen', gefahr = true } = {}) {
  return new Promise((resolve) => {
    const s = sheet(`
      <h3>Bitte bestätigen</h3>
      <p style="margin-top:-4px;white-space:pre-line">${esc(text)}</p>
      <div class="stack">
        <button type="button" class="btn ${gefahr ? 'gefahr' : ''} block" data-ja>${esc(ja)}</button>
        <button type="button" class="btn sekundaer block" data-nein>${esc(nein)}</button>
      </div>`);
    const bg = s.closest('.sheet-bg');
    let fertig = false;
    const ende = (wert) => {
      if (fertig) return;
      fertig = true;
      beobachter.disconnect();
      schliesseSheet();
      resolve(wert);
    };
    const beobachter = new MutationObserver(() => { if (!bg.isConnected) ende(false); });
    beobachter.observe(document.body, { childList: true });
    s.querySelector('[data-ja]').addEventListener('click', () => ende(true));
    s.querySelector('[data-nein]').addEventListener('click', () => ende(false));
  });
}

/** Bild verkleinern und als Data-URL (JPEG) liefern. */
export function bildAlsDataUrl(file, { maxSeite = 1024, qualitaet = 0.65, format = 'image/jpeg' } = {}) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxSeite / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext('2d');
      if (format === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL(format, qualitaet));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Bild konnte nicht gelesen werden.')); };
    img.src = url;
  });
}

/** Bild verkleinern und als JPEG-Blob liefern. */
/** Mini-Vorschau (ca. 200 px) als data-URL für Listen; leer, wenn es nicht klappt. */
export function miniBild(file) {
  return bildAlsDataUrl(file, { maxSeite: 200, qualitaet: 0.6 }).catch(() => '');
}

/** Vorschaubild für Listen: lädt erst, wenn es sichtbar wird; nimmt die Mini-Vorschau, wenn vorhanden. */
export function vorschauImg(e, alt = '') {
  const src = e?.mini || e?.url || '';
  return src ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">` : '';
}

export async function bildAlsBlob(file, optionen) {
  return dataUrlZuBlob(await bildAlsDataUrl(file, optionen));
}

export function dataUrlZuBlob(dataUrl) {
  const [kopf, daten] = dataUrl.split(',');
  const mime = (kopf.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
  const bin = atob(daten);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/** Datei in neuem Tab öffnen (Data-URLs als Blob, sonst blockt Safari). */
export function oeffneDatei(url) {
  const ziel = url.startsWith('data:') ? URL.createObjectURL(dataUrlZuBlob(url)) : url;
  const w = window.open(ziel, '_blank');
  if (!w) location.href = ziel;
}

/** Formularwerte als Objekt (Checkboxen als boolean). */
export function formularDaten(form) {
  const daten = {};
  form.querySelectorAll('input[name], textarea[name], select[name]').forEach((el) => {
    if (el.type === 'checkbox') daten[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) daten[el.name] = el.value; }
    else if (el.type === 'number') daten[el.name] = el.value === '' ? '' : Number(el.value.replace(',', '.'));
    else daten[el.name] = el.value.trim();
  });
  return daten;
}

export function datei(blob, dateiname) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = dateiname;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export const ICON = {
  zurueck: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  weiter: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  mehr: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
};
