// Kleine Karte ohne Fremdbibliothek: Kartenkacheln von OpenStreetMap
// (Web-Mercator, 256-px-Kacheln), Einsätze als Marker. Rechnen ohne DOM ist in
// Node testbar (tests/karte.test.mjs); zeichneKarte() baut die Ansicht.
// Kachelnutzung: https://operations.osmfoundation.org/policies/tiles/ –
// sichtbare Namensnennung, keine Massenabrufe (nur sichtbare Kacheln).
export const KACHEL = 256;
export const DEUTSCHLAND = { lat: 51.16, lng: 10.45, z: 5 };
const MIN_Z = 3;
const MAX_Z = 17;

export function lngX(lng, z) { return ((Number(lng) + 180) / 360) * KACHEL * 2 ** z; }
export function latY(lat, z) {
  const r = (Math.max(-85, Math.min(85, Number(lat))) * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * KACHEL * 2 ** z;
}
export function xLng(x, z) { return (x / (KACHEL * 2 ** z)) * 360 - 180; }
export function yLat(y, z) {
  const n = Math.PI - (2 * Math.PI * y) / (KACHEL * 2 ** z);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

/** Zoomstufe und Mitte so, dass alle Punkte mit Rand hineinpassen. */
export function passendeAnsicht(punkte, breite, hoehe, { rand = 48, max = 15, leer = DEUTSCHLAND } = {}) {
  const ok = (punkte || []).filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng));
  if (!ok.length) return { lat: leer.lat, lng: leer.lng, z: leer.z };
  if (ok.length === 1) return { lat: ok[0].lat, lng: ok[0].lng, z: Math.min(max, 13) };
  for (let z = max; z >= MIN_Z; z -= 1) {
    const xs = ok.map((p) => lngX(p.lng, z));
    const ys = ok.map((p) => latY(p.lat, z));
    if (Math.max(...xs) - Math.min(...xs) <= breite - 2 * rand && Math.max(...ys) - Math.min(...ys) <= hoehe - 2 * rand) {
      const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
      const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
      return { lat: yLat(cy, z), lng: xLng(cx, z), z };
    }
  }
  return { lat: ok[0].lat, lng: ok[0].lng, z: MIN_Z };
}

/** Sichtbare Kacheln für eine Ansicht (Position in px relativ zur linken oberen Ecke). */
export function sichtbareKacheln({ lat, lng, z }, breite, hoehe, { scharf = false } = {}) {
  // scharf: Kacheln der nächsten Zoomstufe in halber Größe (für hochauflösende bzw. vergrößerte Anzeige)
  const tz = scharf && z < 19 ? z + 1 : z;
  const groesse = KACHEL / 2 ** (tz - z);
  const cx = lngX(lng, z);
  const cy = latY(lat, z);
  const links = cx - breite / 2;
  const oben = cy - hoehe / 2;
  const n = 2 ** tz;
  const liste = [];
  for (let ty = Math.floor(oben / groesse); ty <= Math.floor((oben + hoehe) / groesse); ty += 1) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(links / groesse); tx <= Math.floor((links + breite) / groesse); tx += 1) {
      const x = ((tx % n) + n) % n;
      liste.push({ z: tz, x, y: ty, groesse, left: Math.round(tx * groesse - links), top: Math.round(ty * groesse - oben), url: `https://tile.openstreetmap.org/${tz}/${x}/${ty}.png` });
    }
  }
  return liste;
}

/** Pixelposition eines Punkts in der Ansicht. */
export function punktPosition(p, { lat, lng, z }, breite, hoehe) {
  return { left: Math.round(lngX(p.lng, z) - lngX(lng, z) + breite / 2), top: Math.round(latY(p.lat, z) - latY(lat, z) + hoehe / 2) };
}

/** Ansicht um dx/dy Pixel verschieben. */
export function verschiebe({ lat, lng, z }, dx, dy) {
  return { lat: yLat(latY(lat, z) - dy, z), lng: xLng(lngX(lng, z) - dx, z), z };
}

export const zoome = (a, d) => ({ ...a, z: Math.max(MIN_Z, Math.min(MAX_Z, a.z + d)) });

const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * Karte in `el` zeichnen. punkte: [{ lat, lng, titel, sub, farbe, nr, href }].
 * Gibt eine Funktion zurück, mit der sich die Punkte neu setzen lassen.
 */
export function zeichneKarte(el, { punkte = [], hoehe = 360, leer = DEUTSCHLAND, onPunkt = null } = {}) {
  let liste = punkte;
  el.classList.add('karte-flaeche');
  el.style.height = `${hoehe}px`;
  let ansicht = null;
  let gewaehlt = -1;
  const groesse = () => ({ b: Math.max(200, el.clientWidth || 600), h: hoehe });
  // Vergrößerung der Seite (CSS zoom auf großen Bildschirmen): Mauswege in Kartenpixel umrechnen
  const faktor = () => { const w = el.getBoundingClientRect().width; return w && el.offsetWidth ? w / el.offsetWidth : 1; };
  const zeichne = () => {
    const { b, h } = groesse();
    if (!ansicht) ansicht = passendeAnsicht(liste, b, h, { leer });
    const kacheln = sichtbareKacheln(ansicht, b, h, { scharf: (window.devicePixelRatio || 1) * faktor() >= 1.5 });
    const marker = liste.map((p, i) => ({ p, i, pos: Number.isFinite(p.lat) ? punktPosition(p, ansicht, b, h) : null })).filter((m) => m.pos && m.pos.left > -20 && m.pos.left < b + 20 && m.pos.top > -20 && m.pos.top < h + 20);
    const info = gewaehlt >= 0 ? liste[gewaehlt] : null;
    el.innerHTML = `<div class="kf-ebene">${kacheln.map((k) => `<img class="kf-kachel" src="${k.url}" alt="" draggable="false" loading="lazy" style="left:${k.left}px;top:${k.top}px;width:${k.groesse}px;height:${k.groesse}px">`).join('')}</div>
      ${marker.map((m) => `<button type="button" class="kf-marker ${m.i === gewaehlt ? 'an' : ''}" data-i="${m.i}" style="left:${m.pos.left}px;top:${m.pos.top}px;--f:${escH(m.p.farbe || 'var(--akzent)')}" aria-label="${escH(m.p.titel)}"><span>${escH(m.p.nr ?? '')}</span></button>`).join('')}
      ${info ? `<div class="kf-info"><b>${escH(info.titel)}</b>${info.sub ? `<span>${escH(info.sub)}</span>` : ''}${info.href ? `<a href="${escH(info.href)}">Öffnen ›</a>` : ''}</div>` : ''}
      <div class="kf-zoom"><button type="button" data-z="1" aria-label="Vergrößern">+</button><button type="button" data-z="-1" aria-label="Verkleinern">−</button><button type="button" data-z="0" aria-label="Alle Einsätze zeigen" title="Alle zeigen">⤢</button></div>
      <div class="kf-quelle">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>-Mitwirkende</div>`;
  };
  // Verschieben mit Maus oder Finger
  let zug = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) return;
    zug = { x: e.clientX, y: e.clientY, a: ansicht, bewegt: false, f: faktor() };
    el.setPointerCapture?.(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!zug) return;
    const dx = (e.clientX - zug.x) / zug.f;
    const dy = (e.clientY - zug.y) / zug.f;
    if (!zug.bewegt && Math.abs(dx) + Math.abs(dy) < 4) return;
    zug.bewegt = true;
    const ebene = el.querySelector('.kf-ebene');
    if (ebene) ebene.style.transform = `translate(${dx}px, ${dy}px)`;
    el.querySelectorAll('.kf-marker').forEach((m) => { m.style.transform = `translate(calc(-50% + ${dx}px), calc(-100% + ${dy}px))`; });
  });
  const loslassen = (e) => {
    if (!zug) return;
    if (zug.bewegt) { ansicht = verschiebe(zug.a, (e.clientX - zug.x) / zug.f, (e.clientY - zug.y) / zug.f); zeichne(); }
    zug = null;
  };
  el.addEventListener('pointerup', loslassen);
  el.addEventListener('pointercancel', () => { zug = null; zeichne(); });
  el.addEventListener('dblclick', (e) => {
    if (e.target.closest('button, a')) return;
    const r = el.getBoundingClientRect();
    const { b, h } = groesse();
    const f = faktor();
    ansicht = zoome(verschiebe(ansicht, b / 2 - (e.clientX - r.left) / f, h / 2 - (e.clientY - r.top) / f), 1);
    zeichne();
  });
  el.addEventListener('click', (e) => {
    const z = e.target.closest('[data-z]');
    if (z) {
      const d = Number(z.dataset.z);
      ansicht = d === 0 ? null : zoome(ansicht, d);
      zeichne();
      return;
    }
    const m = e.target.closest('[data-i]');
    if (m) {
      gewaehlt = gewaehlt === Number(m.dataset.i) ? -1 : Number(m.dataset.i);
      onPunkt?.(gewaehlt >= 0 ? liste[gewaehlt] : null);
      zeichne();
    }
  });
  let breiteVorher = 0;
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (el.clientWidth !== breiteVorher) { breiteVorher = el.clientWidth; zeichne(); } }) : null;
  ro?.observe(el);
  zeichne();
  return {
    setze(neu) { liste = neu; ansicht = null; gewaehlt = -1; zeichne(); },
    waehle(i) { gewaehlt = i; const p = liste[i]; if (p && Number.isFinite(p.lat)) ansicht = { lat: p.lat, lng: p.lng, z: Math.max(ansicht?.z || 12, 13) }; zeichne(); },
  };
}
