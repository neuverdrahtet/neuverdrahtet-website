// Barcode-/QR-Scan im Lager: Artikel und Werkzeug per Handykamera, Hand-
// scanner (tippt wie eine Tastatur) oder Eingabe finden. Eigene Etiketten
// tragen einen QR-Code „BKI:inv:<id>“. Kamera: BarcodeDetector des Browsers
// (Android/Chrome: EAN, Code 128, QR …), sonst jsQR (nur QR, z. B. iPhone).
// Reine Logik oben (tests/scan.test.mjs), Browser-Teil unten.

export const CODE_PREFIX = 'BKI:inv:';
export const SCAN_FORMATE = ['qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'data_matrix', 'itf'];

export const inventarCode = (x) => `${CODE_PREFIX}${x.id}`;

export function normCode(roh) {
  const s = String(roh ?? '').replace(/[\u0000-\u001f]/g, '').trim();
  return /^[\d\s-]+$/.test(s) ? s.replace(/[\s-]/g, '') : s;
}

/** GTIN/EAN (8, 12, 13, 14 Stellen) mit gültiger Prüfziffer? */
export function istGtin(code) {
  const c = normCode(code);
  if (!/^(\d{8}|\d{12,14})$/.test(c)) return false;
  const ziffern = c.split('').map(Number);
  const pruef = ziffern.pop();
  const summe = ziffern.reverse().reduce((s, z, i) => s + z * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (summe % 10)) % 10 === pruef;
}

const gleich = (a, b) => !!a && !!b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
// EAN-13 mit führender 0 = UPC-A: beide Schreibweisen gelten
const gtinGleich = (a, b) => !!a && !!b && /^\d+$/.test(a) && /^\d+$/.test(b) && a.replace(/^0+/, '') === b.replace(/^0+/, '');

/** Eintrag zum Code: eigenes Etikett, EAN, Artikel-/Inventar-/Seriennummer. */
export function findeNachCode(inventar = [], roh) {
  const code = normCode(roh);
  if (!code) return null;
  const aktiv = inventar.filter((x) => !x._geloescht);
  if (code.startsWith(CODE_PREFIX)) return aktiv.find((x) => x.id === code.slice(CODE_PREFIX.length)) || null;
  return aktiv.find((x) => gleich(x.ean, code) || gtinGleich(normCode(x.ean), code))
    || aktiv.find((x) => gleich(x.artikelnummer, code) || gleich(x.inventarnummer, code) || gleich(x.seriennummer, code))
    || null;
}

/** Etiketten-Daten (für die Druckseite). */
export function etiketten(inventar = [], { art = '', ids = null } = {}) {
  return inventar
    .filter((x) => !x._geloescht && !x.ausgemustert && x.art !== 'fahrzeug' && (!art || x.art === art) && (!ids || ids.includes(x.id)))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'))
    .map((x) => ({ id: x.id, code: inventarCode(x), name: x.name, zeile2: [x.artikelnummer || x.inventarnummer, x.lagerort].filter(Boolean).join(' · ') }));
}

// ---------------------------------------------------------------------------
// Browser: Kamera-Scanner
// ---------------------------------------------------------------------------
let jsQrLaden = null;
function ladeJsQr() {
  if (globalThis.jsQR) return Promise.resolve(globalThis.jsQR);
  jsQrLaden ||= new Promise((ok, fehler) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/jsQR.js', import.meta.url).href;
    s.onload = () => ok(globalThis.jsQR);
    s.onerror = () => { jsQrLaden = null; fehler(new Error('QR-Leser konnte nicht geladen werden.')); };
    document.head.appendChild(s);
  });
  return jsQrLaden;
}

export const kameraMoeglich = () => !!globalThis.navigator?.mediaDevices?.getUserMedia;

/**
 * Startet die Kamera im <video> und meldet jeden erkannten Code einmal an onCode.
 * Liefert { stop, art: 'barcode' | 'qr' }.
 */
export async function starteScanner(video, onCode) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
  video.srcObject = stream;
  video.setAttribute('playsinline', '');
  video.muted = true;
  await video.play().catch(() => {});
  let aktiv = true;
  let letzter = '';
  let detector = null;
  if ('BarcodeDetector' in globalThis) {
    try {
      const unterstuetzt = await globalThis.BarcodeDetector.getSupportedFormats();
      const formate = SCAN_FORMATE.filter((f) => unterstuetzt.includes(f));
      if (formate.length) detector = new globalThis.BarcodeDetector({ formats: formate });
    } catch { detector = null; }
  }
  const jsQR = detector ? null : await ladeJsQr();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const melde = (wert) => {
    const c = normCode(wert);
    if (c && c !== letzter) { letzter = c; onCode(c); }
  };
  const stop = () => { aktiv = false; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  const runde = async () => {
    if (!aktiv) return;
    if (!video.isConnected) { stop(); return; } // Fenster geschlossen: Kamera aus
    try {
      if (video.readyState >= 2) {
        if (detector) {
          const treffer = await detector.detect(video);
          if (treffer[0]?.rawValue) melde(treffer[0].rawValue);
        } else {
          const b = Math.min(800, video.videoWidth);
          const h = Math.round((video.videoHeight / video.videoWidth) * b) || 0;
          if (b && h) {
            canvas.width = b; canvas.height = h;
            ctx.drawImage(video, 0, 0, b, h);
            const bild = ctx.getImageData(0, 0, b, h);
            const qr = jsQR(bild.data, b, h, { inversionAttempts: 'dontInvert' });
            if (qr?.data) melde(qr.data);
          }
        }
      }
    } catch { /* nächster Versuch */ }
    if (aktiv) setTimeout(runde, 250);
  };
  setTimeout(runde, 0); // erst nach der Rückgabe scannen (Aufrufer hat dann stop())
  return {
    art: detector ? 'barcode' : 'qr',
    stop,
    weiter() { letzter = ''; },
  };
}
