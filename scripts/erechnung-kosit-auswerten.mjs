// Wertet die Berichte des KoSIT-Validators aus (Crafturio Runde 26d).
// Aufruf: node erechnung-kosit-auswerten.mjs <berichtsordner> <anzahl-dateien>
// Bricht mit Fehler ab, wenn eine Datei abgelehnt wurde oder ein Bericht fehlt.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ordner = process.argv[2] || 'kosit-berichte';
const erwartet = Number(process.argv[3] || 0);
const berichte = readdirSync(ordner).filter((f) => f.endsWith('-report.xml'));
let abgelehnt = 0;
for (const f of berichte.sort()) {
  const xml = readFileSync(join(ordner, f), 'utf8');
  const ok = /<(\w+:)?accept\b/.test(xml) && !/<(\w+:)?reject\b/.test(xml);
  console.log(`${ok ? 'ANGENOMMEN ' : 'ABGELEHNT  '} ${f.replace('-report.xml', '')}`);
  if (!ok) {
    abgelehnt++;
    // Fehlgeschlagene Regeln (Schematron: svrl:failed-assert, Schema: Meldungen)
    for (const m of xml.matchAll(/<(?:\w+:)?message[^>]*code="([^"]*)"[^>]*level="(error|warning)"[^>]*>([\s\S]*?)<\/(?:\w+:)?message>/g)) console.log(`    ${m[2]} ${m[1]}: ${m[3].replace(/\s+/g, ' ').trim().slice(0, 300)}`);
    for (const m of xml.matchAll(/<svrl:failed-assert[^>]*id="([^"]*)"[^>]*flag="(fatal|error|warning)"[\s\S]*?<svrl:text>([\s\S]*?)<\/svrl:text>/g)) console.log(`    ${m[2]} ${m[1]}: ${m[3].replace(/\s+/g, ' ').trim().slice(0, 300)}`);
  }
}
console.log(`\n${berichte.length} Berichte, ${abgelehnt} abgelehnt`);
if (erwartet && berichte.length !== erwartet) { console.error(`Erwartet ${erwartet} Berichte, gefunden ${berichte.length}.`); process.exit(1); }
process.exit(abgelehnt || !berichte.length ? 1 : 0);
