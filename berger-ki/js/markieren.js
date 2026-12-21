// Fotos markieren: Pfeile, Kreise, Rechtecke, Freihand, Text und Nummern auf
// Baustellenfotos. Die Formen liegen in Bildkoordinaten (Pixel des Fotos),
// damit sie sich später wieder bearbeiten lassen. Oben die reinen Funktionen
// (in Node testbar), unten der Editor (Vollbild, Finger oder Maus).

import { t as tx } from './sprache.js';

export const FARBEN = [['#e11d48', 'Rot'], ['#facc15', 'Gelb'], ['#16a34a', 'Grün'], ['#2563eb', 'Blau'], ['#ffffff', 'Weiß'], ['#111827', 'Schwarz']];
export const WERKZEUGE = [['pfeil', '➚', 'Pfeil'], ['kreis', '◯', 'Kreis'], ['rechteck', '▭', 'Rechteck'], ['stift', '✎', 'Stift'], ['text', 'T', 'Text'], ['nummer', '①', 'Nummer']];
const ARTEN = new Set(WERKZEUGE.map(([a]) => a));
const FARB_WERTE = new Set(FARBEN.map(([f]) => f));

/** Strichstärke passend zur Bildgröße (gut sichtbar, auch verkleinert im PDF). */
export const strichBreite = (breite, hoehe) => Math.max(3, Math.round(Math.max(breite, hoehe) / 160));

/** Die zwei Eckpunkte der Pfeilspitze am Ende (x2, y2). */
export function pfeilSpitze(x1, y1, x2, y2, laenge) {
  const w = Math.atan2(y2 - y1, x2 - x1);
  const a = Math.PI / 7;
  return [[x2 - laenge * Math.cos(w - a), y2 - laenge * Math.sin(w - a)], [x2 - laenge * Math.cos(w + a), y2 - laenge * Math.sin(w + a)]];
}

/** Nächste freie Nummer für das Nummern-Werkzeug. */
export const naechsteNummer = (formen) => (formen || []).reduce((n, f) => (f.art === 'nummer' ? Math.max(n, Number(f.n) || 0) : n), 0) + 1;

/** Ist die Form groß genug, um sie zu behalten (kein versehentlicher Tipp)? */
export function formGueltig(f, mindest = 6) {
  if (!f || !ARTEN.has(f.art)) return false;
  if (f.art === 'text') return !!String(f.text || '').trim();
  if (f.art === 'nummer') return Number(f.n) > 0;
  if (f.art === 'stift') return (f.punkte || []).length >= 2;
  return Math.hypot(f.x2 - f.x1, f.y2 - f.y1) >= mindest;
}

/** Gespeicherte Markierung prüfen (aus der Datenbank): nur bekannte Formen, Zahlen und Farben. */
export function bereinigeMarkierung(m) {
  if (!m || !(m.breite > 0) || !(m.hoehe > 0)) return null;
  const zahl = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v) * 10) / 10 : 0);
  const formen = (Array.isArray(m.formen) ? m.formen : []).slice(0, 300).map((f) => {
    const g = { art: f?.art, farbe: FARB_WERTE.has(f?.farbe) ? f.farbe : FARBEN[0][0], w: Math.max(1, Math.min(200, zahl(f?.w) || 4)) };
    if (g.art === 'stift') return { ...g, punkte: (Array.isArray(f.punkte) ? f.punkte : []).slice(0, 2000).map(([x, y]) => [zahl(x), zahl(y)]) };
    if (g.art === 'text') return { ...g, x: zahl(f.x), y: zahl(f.y), text: String(f.text || '').slice(0, 120) };
    if (g.art === 'nummer') return { ...g, x: zahl(f.x), y: zahl(f.y), n: Math.max(1, Math.min(99, Math.round(zahl(f.n)))) };
    return { ...g, x1: zahl(f.x1), y1: zahl(f.y1), x2: zahl(f.x2), y2: zahl(f.y2) };
  }).filter((f) => formGueltig(f, 0));
  return { breite: Math.round(m.breite), hoehe: Math.round(m.hoehe), formen };
}

/** Kontrastfarbe für Umrandung (Text, Nummern), damit es auf jedem Untergrund lesbar bleibt. */
const kontrast = (farbe) => (['#ffffff', '#facc15'].includes(farbe) ? '#111827' : '#ffffff');

/** Eine Form auf einen Canvas-2D-Kontext zeichnen (Bildkoordinaten). */
export function zeichneForm(ctx, f) {
  const w = f.w || 4;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = f.farbe;
  ctx.fillStyle = f.farbe;
  ctx.lineWidth = w;
  if (f.art === 'pfeil') {
    const [a, b] = pfeilSpitze(f.x1, f.y1, f.x2, f.y2, w * 5);
    ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo(f.x2, f.y2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f.x2, f.y2); ctx.lineTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.closePath(); ctx.fill();
  } else if (f.art === 'kreis') {
    ctx.beginPath();
    ctx.ellipse((f.x1 + f.x2) / 2, (f.y1 + f.y2) / 2, Math.abs(f.x2 - f.x1) / 2, Math.abs(f.y2 - f.y1) / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (f.art === 'rechteck') {
    ctx.strokeRect(Math.min(f.x1, f.x2), Math.min(f.y1, f.y2), Math.abs(f.x2 - f.x1), Math.abs(f.y2 - f.y1));
  } else if (f.art === 'stift') {
    ctx.beginPath();
    (f.punkte || []).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  } else if (f.art === 'text') {
    ctx.font = `bold ${w * 7}px sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = w * 1.4;
    ctx.strokeStyle = kontrast(f.farbe);
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  } else if (f.art === 'nummer') {
    const r = w * 4.5;
    ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = Math.max(2, w / 2); ctx.strokeStyle = kontrast(f.farbe); ctx.stroke();
    ctx.fillStyle = kontrast(f.farbe);
    ctx.font = `bold ${r * 1.2}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(f.n), f.x, f.y + r * 0.05);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Editor
// ---------------------------------------------------------------------------
const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Bild aus Blob/Datei oder Adresse laden (Adresse per fetch, damit der Canvas exportierbar bleibt). */
async function ladeBild(quelle) {
  let blob = quelle;
  if (typeof quelle === 'string') {
    let r;
    try { r = await fetch(quelle); } catch { throw new Error(tx('Das Foto lässt sich hier nicht laden (keine Verbindung oder vom Speicher nicht freigegeben).')); }
    if (!r.ok) throw new Error(`Das Foto lässt sich nicht laden (${r.status}).`);
    blob = await r.blob();
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/**
 * Editor öffnen. quelle: Blob/Datei oder Adresse. markierung: vorhandene
 * Formen (zum Weiterbearbeiten). ohne: Text für "ohne Markierung weiter"
 * (z. B. direkt nach der Aufnahme) - dann liefert der Knopf 'ohne'.
 * Ergebnis: { blob, markierung } | 'ohne' | null (abgebrochen).
 */
export async function markiereFoto(quelle, { titel = tx('Foto markieren'), markierung = null, ohne = '', fertig = tx('Fertig'), maxSeite = 2400, qualitaet = 0.85 } = {}) {
  const img = await ladeBild(quelle);
  const faktor = Math.min(1, maxSeite / Math.max(img.naturalWidth, img.naturalHeight));
  const breite = Math.round(img.naturalWidth * faktor);
  const hoehe = Math.round(img.naturalHeight * faktor);
  const alt = bereinigeMarkierung(markierung);
  // vorhandene Formen auf die (evtl. andere) Bildgröße umrechnen
  const s = alt ? breite / alt.breite : 1;
  let formen = (alt?.formen || []).map((f) => skaliere(f, s));
  const linie = strichBreite(breite, hoehe);
  let werkzeug = 'pfeil';
  let farbe = FARBEN[0][0];
  let aktuell = null;

  const el = document.createElement('div');
  el.className = 'mk-editor';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', titel);
  el.innerHTML = `
    <div class="mk-kopf">
      <button type="button" class="btn sekundaer klein" data-mk="abbrechen">${escHtml(tx('Abbrechen'))}</button>
      <b>${escHtml(titel)}</b>
      <button type="button" class="btn klein" data-mk="fertig">${escHtml(fertig)}</button>
    </div>
    <div class="mk-flaeche"><canvas width="${breite}" height="${hoehe}"></canvas></div>
    <div class="mk-leiste">
      <div class="mk-reihe">${WERKZEUGE.map(([a, z, n]) => `<button type="button" class="mk-wz${a === werkzeug ? ' aktiv' : ''}" data-wz="${a}" aria-label="${escHtml(tx(n))}" title="${escHtml(tx(n))}">${z}</button>`).join('')}</div>
      <div class="mk-reihe">${FARBEN.map(([f, n], i) => `<button type="button" class="mk-farbe${i ? '' : ' aktiv'}" data-farbe="${f}" style="background:${f}" aria-label="${escHtml(tx(n))}" title="${escHtml(tx(n))}"></button>`).join('')}
        <button type="button" class="mk-wz" data-mk="zurueck" aria-label="${escHtml(tx('Rückgängig'))}" title="${escHtml(tx('Rückgängig'))}">↶</button>
        <button type="button" class="mk-wz" data-mk="leeren" aria-label="${escHtml(tx('Alles entfernen'))}" title="${escHtml(tx('Alles entfernen'))}">🗑</button></div>
      ${ohne ? `<button type="button" class="btn sekundaer klein block" data-mk="ohne">${escHtml(ohne)}</button>` : ''}
    </div>`;
  document.body.appendChild(el);
  document.body.classList.add('mk-offen');
  const canvas = el.querySelector('canvas');
  const ctx = canvas.getContext('2d');

  const male = () => {
    ctx.clearRect(0, 0, breite, hoehe);
    ctx.drawImage(img, 0, 0, breite, hoehe);
    for (const f of formen) zeichneForm(ctx, f);
    if (aktuell) zeichneForm(ctx, aktuell);
    el.querySelector('[data-mk="zurueck"]').disabled = !formen.length;
    el.querySelector('[data-mk="leeren"]').disabled = !formen.length;
  };
  const punkt = (e) => {
    const r = canvas.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * breite), Math.round(((e.clientY - r.top) / r.height) * hoehe)];
  };

  const textEingabe = (x, y) => new Promise((ok) => {
    const box = document.createElement('form');
    box.className = 'mk-text';
    box.innerHTML = `<input name="t" maxlength="120" placeholder="${escHtml(tx('Text, z. B. Leitung defekt'))}" autocomplete="off"><button class="btn klein" type="submit">OK</button><button class="btn sekundaer klein" type="button">✕</button>`;
    el.appendChild(box);
    const input = box.querySelector('input');
    input.focus();
    const zu = (t) => { box.remove(); ok(t); };
    box.addEventListener('submit', (e) => { e.preventDefault(); zu(input.value.trim()); });
    box.querySelector('button[type="button"]').addEventListener('click', () => zu(''));
  }).then((t) => { if (t) { formen.push({ art: 'text', farbe, w: linie, x, y, text: t }); male(); } });

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const [x, y] = punkt(e);
    if (werkzeug === 'text') { textEingabe(x, y); return; }
    if (werkzeug === 'nummer') { formen.push({ art: 'nummer', farbe, w: linie, x, y, n: naechsteNummer(formen) }); male(); return; }
    canvas.setPointerCapture?.(e.pointerId);
    aktuell = werkzeug === 'stift' ? { art: 'stift', farbe, w: linie, punkte: [[x, y]] } : { art: werkzeug, farbe, w: linie, x1: x, y1: y, x2: x, y2: y };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!aktuell) return;
    const [x, y] = punkt(e);
    if (aktuell.art === 'stift') aktuell.punkte.push([x, y]);
    else Object.assign(aktuell, { x2: x, y2: y });
    male();
  });
  const ende = () => {
    if (!aktuell) return;
    if (formGueltig(aktuell, linie * 2)) formen.push(aktuell);
    aktuell = null;
    male();
  };
  canvas.addEventListener('pointerup', ende);
  canvas.addEventListener('pointercancel', () => { aktuell = null; male(); });

  el.querySelectorAll('[data-wz]').forEach((b) => b.addEventListener('click', () => {
    werkzeug = b.dataset.wz;
    el.querySelectorAll('[data-wz]').forEach((x) => x.classList.toggle('aktiv', x === b));
  }));
  el.querySelectorAll('[data-farbe]').forEach((b) => b.addEventListener('click', () => {
    farbe = b.dataset.farbe;
    el.querySelectorAll('[data-farbe]').forEach((x) => x.classList.toggle('aktiv', x === b));
  }));
  el.querySelector('[data-mk="zurueck"]').addEventListener('click', () => { formen.pop(); male(); });
  el.querySelector('[data-mk="leeren"]').addEventListener('click', () => { formen = []; male(); });
  male();

  return new Promise((ok) => {
    const schliesse = (wert) => { el.remove(); document.body.classList.remove('mk-offen'); document.removeEventListener('keydown', taste); ok(wert); };
    const taste = (e) => {
      if (e.key === 'Escape' && !el.querySelector('.mk-text')) schliesse(null);
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { formen.pop(); male(); }
    };
    document.addEventListener('keydown', taste);
    el.querySelector('[data-mk="abbrechen"]').addEventListener('click', () => schliesse(null));
    el.querySelector('[data-mk="ohne"]')?.addEventListener('click', () => schliesse('ohne'));
    el.querySelector('[data-mk="fertig"]').addEventListener('click', () => {
      aktuell = null;
      male();
      canvas.toBlob((blob) => {
        if (!blob) { schliesse(null); return; }
        schliesse({ blob, markierung: { breite, hoehe, formen } });
      }, 'image/jpeg', qualitaet);
    });
  });
}

/** Form mit Faktor s skalieren (andere Bildgröße beim Weiterbearbeiten). */
export function skaliere(f, s) {
  if (s === 1) return { ...f };
  const k = (v) => Math.round(v * s * 10) / 10;
  const g = { ...f, w: Math.max(1, k(f.w || 4)) };
  if (f.art === 'stift') g.punkte = f.punkte.map(([x, y]) => [k(x), k(y)]);
  else if (f.art === 'text' || f.art === 'nummer') Object.assign(g, { x: k(f.x), y: k(f.y) });
  else Object.assign(g, { x1: k(f.x1), y1: k(f.y1), x2: k(f.x2), y2: k(f.y2) });
  return g;
}
