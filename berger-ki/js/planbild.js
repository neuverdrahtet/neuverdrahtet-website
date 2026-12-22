// Plan-Datei (PDF oder Bild) in ein JPEG umwandeln. pdf.js wird nur beim
// Hochladen eines PDF-Plans geladen (vendor/pdfjs, Apache-2.0).
import { zielGroesse } from './plaene.js';

let pdfjs = null;
async function ladePdfJs() {
  if (!pdfjs) {
    pdfjs = await import(new URL('../vendor/pdfjs/pdf.min.mjs', import.meta.url).href);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  }
  return pdfjs;
}

/** PDF öffnen: { anzahl, seite(nr, max) → { blob, breite, hoehe } }. */
export async function oeffnePdf(file) {
  const lib = await ladePdfJs();
  const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  return {
    anzahl: doc.numPages,
    async seite(nr, max = 2400, qualitaet = 0.82) {
      const page = await doc.getPage(nr);
      const v1 = page.getViewport({ scale: 1 });
      // PDF ist Vektorgrafik: auf die Zielgröße rendern (auch vergrößern)
      const vp = page.getViewport({ scale: max / Math.max(v1.width, v1.height) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const blob = await new Promise((ok) => { canvas.toBlob(ok, 'image/jpeg', qualitaet); });
      return { blob, breite: canvas.width, hoehe: canvas.height };
    },
    schliessen: () => doc.destroy(),
  };
}

/** Bild verkleinern (längste Seite max) → { blob, breite, hoehe }. */
export async function bildAlsPlan(file, max = 2400, qualitaet = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, fehler) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => fehler(new Error('Bild konnte nicht gelesen werden.')); i.src = url; });
    const { breite, hoehe } = zielGroesse(img.naturalWidth, img.naturalHeight, max);
    const canvas = document.createElement('canvas');
    canvas.width = breite;
    canvas.height = hoehe;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, breite, hoehe);
    ctx.drawImage(img, 0, 0, breite, hoehe);
    const blob = await new Promise((ok) => { canvas.toBlob(ok, 'image/jpeg', qualitaet); });
    return { blob, breite, hoehe };
  } finally { URL.revokeObjectURL(url); }
}
