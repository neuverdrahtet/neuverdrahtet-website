// Browser-Test mit echtem Versand: Startseite → „Wunschtermin anfragen“ bzw.
// „Projekt anfragen“ → Formular → PHP-Skript api/anfrage.php → E-Mail.
// Läuft am Desktop und auf einem Handy (Pixel 7) mit Testdaten und prüft, dass
// Name, Einsatzadresse und gewählte Leistung vollständig in der Büro-E-Mail und
// in der lead.json ankommen. Übersprungen ohne php.
// Ausführen: node berger-service-solutions/tests/browser/anfrage-versand-e2e.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readdirSync, readFileSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { bauen } from '../../src/build.mjs';

let ok = 0, fail = 0;
async function test(name, fn) {
  try { await fn(); ok++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e.message.split('\n')[0]}`); }
}
if (spawnSync('php', ['-v']).status !== 0) {
  console.log('php nicht installiert – Test übersprungen.');
  console.log('\n--- Ergebnis: 0 bestanden, 0 fehlgeschlagen ---');
  process.exit(0);
}

const { chromium, devices } = createRequire(import.meta.url)('playwright');
bauen();
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public');
const tmp = mkdtempSync(path.join(tmpdir(), 'bss-versand-'));
const POST = path.join(tmp, 'post');
spawnSync('mkdir', ['-p', POST]);
const sendmail = path.join(tmp, 'sendmail.sh');
writeFileSync(sendmail, `#!/bin/sh\ncat > "${POST}/mail-$(date +%s%N).eml"\n`);
chmodSync(sendmail, 0o755);
const einstellungen = path.join(tmp, 'einstellungen.php');
writeFileSync(einstellungen, readFileSync(path.join(PUBLIC, 'api', 'einstellungen.php'), 'utf8')
  .replace(/'empfaenger' => [^,\n]+/, "'empfaenger' => 'buero@example.org'")
  .replace(/'absender' => [^,\n]+/, "'absender' => 'website@example.org'")
  .replace("'ratenLimit' => 5", "'ratenLimit' => 50")
  .replace('return [', `return [\n  'datenVerzeichnis' => '${path.join(tmp, 'daten')}',`));
const port = await new Promise((r) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const server = spawn('php', ['-d', `sendmail_path=${sendmail}`, '-S', `127.0.0.1:${port}`, '-t', PUBLIC], { env: { ...process.env, BSS_EINSTELLUNGEN: einstellungen }, stdio: 'ignore' });
const B = `http://127.0.0.1:${port}`;
for (let i = 0; i < 50; i++) { try { await (await fetch(B)).arrayBuffer(); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }

const browser = await chromium.launch();
const GERAETE = { Desktop: { viewport: { width: 1366, height: 900 } }, Handy: devices['Pixel 7'] };

function bueroMail() {
  const mails = readdirSync(POST).map((f) => readFileSync(path.join(POST, f), 'utf8'));
  const m = mails.find((x) => /^To: buero@example\.org/m.test(x));
  assert.ok(m, `keine Büro-E-Mail (${mails.length} Mails)`);
  const teile = m.split(/--=_bss_[^\s-]+/);
  const dekodiere = (t) => Buffer.from(t.split(/\r?\n\r?\n/).slice(1).join('').replace(/\s|--/g, ''), 'base64').toString('utf8');
  const text = dekodiere(teile.find((t) => /text\/plain/.test(t)));
  const lead = JSON.parse(dekodiere(teile.find((t) => /filename="lead-/.test(t))));
  const betreff = (m.match(/^Subject: (.*)$/m) || [])[1] || '';
  return { text, lead, betreff };
}

async function durchlauf(geraet, einstieg, { bereich, leistung, leistungName, direkt, zusatz, person, adresse }) {
  for (const f of readdirSync(POST)) rmSync(path.join(POST, f));
  const ctx = await browser.newContext(GERAETE[geraet]);
  const page = await ctx.newPage();
  const jsFehler = [];
  page.on('pageerror', (e) => jsFehler.push(e.message));
  await page.goto(`${B}/index.html`);
  const knopf = page.locator('.held-banner .knopf-gruppe a', { hasText: einstieg });
  assert.ok(await knopf.isVisible(), `Knopf „${einstieg}“ nicht sichtbar`);
  await Promise.all([page.waitForURL(/buchen\.html/), knopf.click()]);
  const start = Date.now();

  // Schritt 1: nur drei Hauptbereiche, keine Entrümpelung/Umzüge als eigene Leistung
  const bereiche = await page.$$eval('#f-bereich option', (o) => o.map((x) => x.value).filter(Boolean));
  assert.deepEqual(bereiche, ['elektro', 'handwerk', 'objekt']);
  await page.selectOption('#f-bereich', bereich);
  const leistungen = await page.$$eval('#f-leistung option', (o) => o.map((x) => x.textContent).join('|'));
  assert.doesNotMatch(leistungen, /Entrümpelung|Haushaltsauflösung|Umzug|Transport/);
  await page.selectOption('#f-leistung', leistung);
  if (zusatz) await page.check('#f-zusatz-raeumung');
  await page.click('[data-weiter]');

  // Schritt 2: Einsatzadresse
  await page.fill('#f-strasse', adresse.strasse);
  await page.fill('#f-hausnummer', adresse.hausnummer);
  await page.fill('#f-plz', adresse.plz);
  await page.fill('#f-ort', adresse.ort);
  await page.click('[data-weiter]');

  // Schritt 3: Details und Termin
  await page.fill('#f-beschreibung', `TESTANFRAGE ${geraet}: bitte ignorieren – automatischer Test des Formulars.`);
  if (direkt) { if (await page.isVisible('#f-geraete')) await page.fill('#f-geraete', '25'); await page.locator('input[name="slot"]').first().check(); }
  await page.click('[data-weiter]');

  // Schritt 4: Kontakt
  await page.fill('#f-vorname', person.vorname);
  await page.fill('#f-nachname', person.nachname);
  await page.fill('#f-telefon', '0201 1234567');
  await page.fill('#f-email', 'test.kunde@example.org');
  await page.click('[data-weiter]');

  // Schritt 5: Prüfen und absenden
  const zusammenfassung = await page.textContent('[data-zusammenfassung]');
  for (const w of [person.vorname, person.nachname, adresse.strasse, adresse.hausnummer, adresse.plz, adresse.ort, leistungName]) assert.ok(zusammenfassung.includes(w), `Zusammenfassung ohne „${w}“`);
  // Wie ein Nutzer zur Checkbox scrollen (weiches Scrollen der Seite stört sonst die Klicksimulation)
  await page.$eval('input[name="datenschutz"]', (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.check('input[name="datenschutz"]');
  await page.waitForTimeout(Math.max(0, 3500 - (Date.now() - start))); // Spam-Schutz: Mindest-Ausfüllzeit
  await page.click('[data-absenden]');
  await page.waitForSelector('.bestaetigung', { timeout: 15000 });
  const nummer = await page.textContent('.bestaetigung .vorgang');
  assert.match(nummer, /^W-\d{8}-[0-9A-F]{6}$/, `Vorgangsnummer ${nummer}`);
  assert.deepEqual(jsFehler, []);
  await ctx.close();

  // Büro-E-Mail und lead.json
  const { text, lead, betreff } = bueroMail();
  assert.ok(text.includes(`${person.vorname} ${person.nachname}`), 'Name fehlt in E-Mail');
  assert.ok(text.includes(`${adresse.strasse} ${adresse.hausnummer}, ${adresse.plz} ${adresse.ort}`), 'Einsatzadresse fehlt in E-Mail');
  assert.ok(text.includes(leistungName), 'Leistung fehlt in E-Mail');
  assert.ok(text.includes(nummer) && betreff.length > 0, 'Vorgangsnummer/Betreff');
  assert.equal(lead.kunde.vorname, person.vorname); assert.equal(lead.kunde.nachname, person.nachname);
  assert.deepEqual([lead.einsatzort.strasse, lead.einsatzort.hausnummer, lead.einsatzort.plz, lead.einsatzort.ort], [adresse.strasse, adresse.hausnummer, adresse.plz, adresse.ort]);
  assert.equal(lead.leistung.slug, leistung); assert.equal(lead.leistung.name, leistungName);
  assert.equal(lead.vorgangsart, direkt ? 'buchung' : 'anfrage');
  if (zusatz) { assert.match(text, /Zusatz: Räumung \/ Entrümpelung/); assert.deepEqual(lead.details.zusatzleistungen, ['raeumung-entruempelung']); }
  else assert.deepEqual(lead.details.zusatzleistungen, []);
}

const DIREKT = { bereich: 'elektro', leistung: 'dguv-v3-pruefung', leistungName: 'DGUV-V3-Prüfung', direkt: true };
const PROJEKT = { bereich: 'handwerk', leistung: 'wohnungssanierung', leistungName: 'Wohnungssanierung', direkt: false, zusatz: true };

try {
  for (const geraet of Object.keys(GERAETE)) {
    await test(`${geraet}: „Wunschtermin anfragen“ → DGUV-V3-Prüfung, Name/Adresse/Leistung kommen an`, () => durchlauf(geraet, 'Wunschtermin anfragen', {
      ...DIREKT, person: { vorname: 'Testa', nachname: `Kundin-${geraet}` }, adresse: { strasse: 'Musterstraße', hausnummer: '12a', plz: '45127', ort: 'Essen' } }));
    await test(`${geraet}: „Projekt anfragen“ → Wohnungssanierung + Räumung, Name/Adresse/Leistung kommen an`, () => durchlauf(geraet, 'Projekt anfragen', {
      ...PROJEKT, person: { vorname: 'Max', nachname: `Testmann-${geraet}` }, adresse: { strasse: 'Teststraße', hausnummer: '7', plz: '45879', ort: 'Gelsenkirchen' } }));
  }

  await test('Entrümpelung nur als Zusatz: Link von der Entrümpelungsseite zeigt Hinweis und merkt Räumung vor', async () => {
    const page = await browser.newPage();
    await page.goto(`${B}/buchen.html?leistung=entruempelung`);
    assert.ok(await page.isVisible('[data-raeumung-hinweis]'));
    assert.equal(await page.inputValue('#f-leistung'), '');
    await page.selectOption('#f-bereich', 'objekt');
    await page.selectOption('#f-leistung', 'wohnungsuebergabe-mieterwechsel');
    assert.ok(await page.isChecked('#f-zusatz-raeumung'));
    assert.ok(await page.isHidden('[data-raeumung-hinweis]'));
    await page.selectOption('#f-leistung', 'hausmeisterservice');
    assert.ok(await page.isHidden('[data-zusatz-raeumung]'));
    await page.close();
  });

  await test('Server lehnt Räumung als eigene Leistung ab und ignoriert Zusatz bei unpassender Leistung', async () => {
    const lead = (slug, zusatz) => ({
      schemaVersion: 'bss-lead/1', idempotenzSchluessel: `t-${Math.random()}`, quelle: { kanal: 'website' }, vorgangsart: 'anfrage',
      leistung: { slug }, einsatzort: { strasse: 'Teststraße', hausnummer: '1', plz: '45127', ort: 'Essen', einsatzgebiet: { status: 'im-gebiet', zone: 'A' } },
      kunde: { typ: 'privat', vorname: 'Test', nachname: 'Server', telefon: '+492011234567', email: 't@example.org', bevorzugterKontaktweg: 'telefon' },
      details: { beschreibung: 'Automatischer Test, bitte ignorieren.', zusatzleistungen: zusatz }, termin: { art: 'wunsch', datum: null, zeitfenster: 'egal' },
      einwilligungen: { datenschutz: { erteilt: true }, whatsapp: { erteilt: false } }, dubletten: {}, spamSchutz: { honeypot: '', ausfuellzeitMs: 30000 },
    });
    const senden = async (l) => { const fd = new FormData(); fd.append('lead', new Blob([JSON.stringify(l)], { type: 'application/json' })); const r = await fetch(`${B}/api/anfrage.php`, { method: 'POST', body: fd, headers: { Origin: B } }); return { s: r.status, j: await r.json() }; };
    for (const slug of ['entruempelung', 'haushaltsaufloesung']) { const r = await senden(lead(slug, [])); assert.equal(r.s, 400, slug); assert.ok(r.j.fehler.leistung); }
    for (const f of readdirSync(POST)) rmSync(path.join(POST, f));
    const r = await senden(lead('hausmeisterservice', ['raeumung-entruempelung'])); assert.equal(r.s, 200);
    assert.deepEqual(bueroMail().lead.details.zusatzleistungen, []);
  });
} finally {
  await browser.close();
  server.kill();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(`\n--- Ergebnis: ${ok} bestanden, ${fail} fehlgeschlagen ---`);
process.exitCode = fail ? 1 : 0;
