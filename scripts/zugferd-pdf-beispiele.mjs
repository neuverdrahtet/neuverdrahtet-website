// ZUGFeRD-PDFs (PDF/A-3b mit eingebettetem CII-XML) aus dem echten App-Code
// erzeugen - dieselben Beispielrechnungen wie für den KoSIT-Validator. Die CI
// prüft sie danach mit dem Mustang-Validator (veraPDF für PDF/A-3b + XML).
// Reine Testdaten, keine Produktivdaten.
//
// Aufruf: node scripts/zugferd-pdf-beispiele.mjs <zielordner>
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { beispielRechnungen } from './erechnung-beispiele.mjs';

const ziel = process.argv[2] || 'zugferd-beispiele';
const wurzel = fileURLToPath(new URL('../berger-ki/', import.meta.url));
const typen = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.icc': 'application/vnd.iccprofile', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };

// Kleiner Datei-Server nur für berger-ki/ (Module brauchen http statt file://)
const server = createServer((req, res) => {
  const pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pfad === '/leer.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><meta charset="utf-8"><title>ZUGFeRD</title>'); return; }
  const datei = normalize(join(wurzel, pfad));
  if (!datei.startsWith(wurzel) || !existsSync(datei)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': typen[extname(datei)] || 'application/octet-stream' });
  res.end(readFileSync(datei));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/leer.html`;

// Lokal ggf. vorhandenen Chromium nutzen (PW_CHROMIUM), in der CI den von Playwright
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
let fehler = 0;
try {
  const seite = await browser.newPage();
  seite.on('pageerror', (e) => { fehler++; console.error('Seitenfehler:', e.message); });
  await seite.goto(url);
  mkdirSync(ziel, { recursive: true });
  for (const { name, daten } of beispielRechnungen()) {
    const b64 = await seite.evaluate(async (d) => {
      const { zugferdPdf } = await import('./js/pdf.js');
      const projekt = { id: 'p1', titel: 'Beispiel', ergebnis: { positionen: d.beleg.positionen || [] } };
      const { blob } = await zugferdPdf({ projekt, betrieb: d.betrieb, kunde: d.kunde, beleg: d.beleg });
      const b = new Uint8Array(await blob.arrayBuffer());
      let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      return btoa(s);
    }, daten);
    writeFileSync(join(ziel, `${name}.pdf`), Buffer.from(b64, 'base64'));
    console.log(`${name}.pdf`);
  }
} finally {
  await browser.close();
  server.close();
}
if (fehler) process.exit(1);
