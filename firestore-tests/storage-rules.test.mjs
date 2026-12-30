// Echter Test gegen einen LAUFENDEN Firebase-Storage-Emulator für die
// P0-Sicherheitskorrektur vom 29.10.2026 (Master-Audit Bericht 03, Finding
// #8: "storage.rules: Zugriff nach Pfad-Präfix einschränken, wo möglich").
//
// Bewusst OHNE jede firestore.get()-Cross-Service-Prüfung (siehe
// ausführlicher Kommentar in storage.rules, warum das hier nicht verwendet
// wird - das Firebase Local Emulator Suite unterstützt Storage->Firestore-
// Cross-Service-Regeln nicht zuverlässig, empirisch nachgewiesen am
// 29.10.2026). Dieser Test deckt deshalb genau das ab, was storage.rules
// tatsächlich prüft: Login-Pflicht, erlaubte Pfad-Präfixe, Dateityp und
// Größe - keine Rollenprüfung.
//
// Ausführen: npm run test:storage-rules
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { ref, uploadBytes, getBytes, deleteObject, listAll } from 'firebase/storage';

const hierDir = path.dirname(fileURLToPath(import.meta.url));
const rules = fs.readFileSync(path.join(hierDir, '..', 'storage.rules'), 'utf8');

const storageEmulatorHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST || '127.0.0.1:9199';
const [host, portStr] = storageEmulatorHost.split(':');

const testEnv = await initializeTestEnvironment({
  projectId: 'storage-rules-test',
  storage: { host, port: Number(portStr), rules },
});

let bestanden = 0, fehlgeschlagen = 0;
async function pruefe(name, fn) {
  try { await fn(); console.log('OK  ', name); bestanden++; }
  catch (err) { console.log('FAIL', name, '-', err.message); fehlgeschlagen++; }
}

const nutzerCtx = testEnv.authenticatedContext('irgendein-uid');
const gastStorage = testEnv.unauthenticatedContext().storage();
const nutzerStorage = nutzerCtx.storage();

const bild = new Uint8Array([0xff, 0xd8, 0xff]); // reicht als Testinhalt, Rules prüfen nur contentType/size, nie den Byte-Inhalt
const grossesBild = new Uint8Array(16 * 1024 * 1024); // 16 MB > die 15-MB-Grenze für ausgaben/aufmasse/fotos/socialPosts

await pruefe('S1: nicht eingeloggt -> Lesen auf bekanntem Pfad wird abgelehnt', async () => {
  await assertFails(getBytes(ref(gastStorage, 'ausgaben/beleg1')));
});
await pruefe('S2: nicht eingeloggt -> Schreiben wird abgelehnt', async () => {
  await assertFails(uploadBytes(ref(gastStorage, 'ausgaben/beleg1'), bild, { contentType: 'application/pdf' }));
});

await pruefe('S3: eingeloggt -> PDF-Beleg unter ausgaben/ erlaubt', async () => {
  await assertSucceeds(uploadBytes(ref(nutzerStorage, 'ausgaben/beleg1'), bild, { contentType: 'application/pdf' }));
});
await pruefe('S4: eingeloggt -> Bild-Beleg unter ausgaben/ erlaubt', async () => {
  await assertSucceeds(uploadBytes(ref(nutzerStorage, 'ausgaben/beleg2'), bild, { contentType: 'image/jpeg' }));
});
await pruefe('S5: eingeloggt -> Text-Datei unter ausgaben/ ABGELEHNT (nur Bild/PDF erlaubt)', async () => {
  await assertFails(uploadBytes(ref(nutzerStorage, 'ausgaben/beleg3'), bild, { contentType: 'text/plain' }));
});
await pruefe('S6: eingeloggt -> überdimensionierte Datei (>15MB) unter ausgaben/ ABGELEHNT', async () => {
  await assertFails(uploadBytes(ref(nutzerStorage, 'ausgaben/beleg4'), grossesBild, { contentType: 'image/jpeg' }));
});

await pruefe('S7: eingeloggt -> Bild unter zeiterfassung/{id}/medien/{id} erlaubt', async () => {
  await assertSucceeds(uploadBytes(ref(nutzerStorage, 'zeiterfassung/e1/medien/m1'), bild, { contentType: 'image/png' }));
});
await pruefe('S8: eingeloggt -> PDF unter zeiterfassung/ ABGELEHNT (dort nur Bilder erlaubt)', async () => {
  await assertFails(uploadBytes(ref(nutzerStorage, 'zeiterfassung/e1/unterschrift'), bild, { contentType: 'application/pdf' }));
});

await pruefe('S9: eingeloggt -> PDF unter dokumente/{typ}/{id}/{docId} erlaubt (Arbeitsberichte etc.)', async () => {
  await assertSucceeds(uploadBytes(ref(nutzerStorage, 'dokumente/projekt/p1/d1'), bild, { contentType: 'application/pdf' }));
});

await pruefe('S10: eingeloggt -> unbekannter Pfad (kein Präfix passt) wird abgelehnt, weder Lesen noch Schreiben', async () => {
  await assertFails(uploadBytes(ref(nutzerStorage, 'irgendein-unbekannter-pfad/x'), bild, { contentType: 'image/jpeg' }));
  await assertFails(getBytes(ref(nutzerStorage, 'irgendein-unbekannter-pfad/x')));
});

await pruefe('S10b: Sicherungsordner firestore-backups/ ist für App-Konten weder lesbar noch beschreibbar', async () => {
  await assertFails(getBytes(ref(nutzerStorage, 'firestore-backups/2026-12-30/all_namespaces/all_kinds/output-0')));
  await assertFails(uploadBytes(ref(nutzerStorage, 'firestore-backups/2026-12-30/x'), bild, { contentType: 'image/jpeg' }));
  await assertFails(deleteObject(ref(nutzerStorage, 'firestore-backups/2026-12-30/x')));
  await assertFails(getBytes(ref(gastStorage, 'firestore-backups/2026-12-30/x')));
});

await pruefe('S11: eingeloggt -> Lesen eines bekannten, bereits hochgeladenen Pfads erlaubt', async () => {
  await assertSucceeds(getBytes(ref(nutzerStorage, 'ausgaben/beleg1')));
});

// Berger KI: nur im eigenen Ordner bergerKi/{uid}/
const fremdStorage = testEnv.authenticatedContext('anderer-uid').storage();
await pruefe('S12: Berger KI -> Foto im eigenen Ordner hochladen, lesen und löschen erlaubt', async () => {
  const r = ref(nutzerStorage, 'bergerKi/irgendein-uid/e1/foto.jpg');
  await assertSucceeds(uploadBytes(r, bild, { contentType: 'image/jpeg' }));
  await assertSucceeds(getBytes(r));
  await assertSucceeds(deleteObject(r));
});
await pruefe('S13: Berger KI -> PDF, Word, Excel, Mail und Text im eigenen Ordner erlaubt, HTML/Programme abgelehnt', async () => {
  await assertSucceeds(uploadBytes(ref(nutzerStorage, 'bergerKi/irgendein-uid/e2/plan.pdf'), bild, { contentType: 'application/pdf' }));
  await assertSucceeds(uploadBytes(ref(nutzerStorage, 'bergerKi/irgendein-uid/e4/vertrag.docx'), bild, { contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
  await assertSucceeds(uploadBytes(ref(nutzerStorage, 'bergerKi/irgendein-uid/e5/lv.xlsx'), bild, { contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  await assertSucceeds(uploadBytes(ref(nutzerStorage, 'bergerKi/irgendein-uid/e6/mail.eml'), bild, { contentType: 'message/rfc822' }));
  await assertSucceeds(uploadBytes(ref(nutzerStorage, 'bergerKi/irgendein-uid/e3/a.txt'), bild, { contentType: 'text/plain' }));
  await assertFails(uploadBytes(ref(nutzerStorage, 'bergerKi/irgendein-uid/e7/a.html'), bild, { contentType: 'text/html' }));
  await assertFails(uploadBytes(ref(nutzerStorage, 'bergerKi/irgendein-uid/e8/a.exe'), bild, { contentType: 'application/x-msdownload' }));
});
await pruefe('S14: Berger KI -> fremder Ordner: weder lesen, schreiben noch löschen', async () => {
  await assertFails(getBytes(ref(fremdStorage, 'bergerKi/irgendein-uid/e2/plan.pdf')));
  await assertFails(uploadBytes(ref(fremdStorage, 'bergerKi/irgendein-uid/e9/x.jpg'), bild, { contentType: 'image/jpeg' }));
  await assertFails(deleteObject(ref(fremdStorage, 'bergerKi/irgendein-uid/e2/plan.pdf')));
});
await pruefe('S15: Berger KI -> nicht eingeloggt abgelehnt', async () => {
  await assertFails(getBytes(ref(gastStorage, 'bergerKi/irgendein-uid/e2/plan.pdf')));
});

await pruefe('S16: Berger KI gemeinsamer Ordner -> eingeloggt hochladen, über genauen Pfad lesen und löschen; Auflisten verboten', async () => {
  const r = ref(fremdStorage, 'bergerKi/gemeinsam/e1/foto.jpg');
  await assertSucceeds(uploadBytes(ref(nutzerStorage, 'bergerKi/gemeinsam/e1/foto.jpg'), bild, { contentType: 'image/jpeg' }));
  await assertSucceeds(getBytes(r));
  await assertSucceeds(uploadBytes(ref(nutzerStorage, 'bergerKi/gemeinsam/e3/lv.xlsx'), bild, { contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  await assertFails(uploadBytes(ref(nutzerStorage, 'bergerKi/gemeinsam/e2/a.html'), bild, { contentType: 'text/html' }));
  await assertFails(listAll(ref(nutzerStorage, 'bergerKi/gemeinsam')));
  await assertFails(listAll(ref(nutzerStorage, 'bergerKi/gemeinsam/e1')));
  await assertFails(getBytes(ref(gastStorage, 'bergerKi/gemeinsam/e1/foto.jpg')));
  await assertSucceeds(deleteObject(r));
});

// Crafturio Runde 25b: Mandantentrennung über den Custom Claim "betrieb"
// (vom Server gesetzt). Synthetische Betriebe, keine Produktivdaten.
const B = 'b-testbetrieb02', C = 'b-testbetrieb03';
const bStorage = testEnv.authenticatedContext('b-konto', { betrieb: B }).storage();
const cStorage = testEnv.authenticatedContext('c-konto', { betrieb: C }).storage();
const altStorage = testEnv.authenticatedContext('alt-konto', { betrieb: 'gemeinsam' }).storage();
const unsinnStorage = testEnv.authenticatedContext('x-konto', { betrieb: 'b-' }).storage();
await pruefe('S17: Betrieb B -> eigener Betriebsordner erlaubt, gemeinsamer Ordner und Betrieb C gesperrt', async () => {
  const r = ref(bStorage, `bergerKi/${B}/e1/foto.jpg`);
  await assertSucceeds(uploadBytes(r, bild, { contentType: 'image/jpeg' }));
  await assertSucceeds(getBytes(r));
  await assertFails(listAll(ref(bStorage, `bergerKi/${B}`)), 'kein Auflisten');
  await assertFails(getBytes(ref(cStorage, `bergerKi/${B}/e1/foto.jpg`)), 'C liest B nicht');
  await assertFails(deleteObject(ref(cStorage, `bergerKi/${B}/e1/foto.jpg`)), 'C löscht B nicht');
  await assertFails(uploadBytes(ref(cStorage, `bergerKi/${B}/e2/x.jpg`), bild, { contentType: 'image/jpeg' }), 'C schreibt nicht in B');
  await assertFails(getBytes(ref(nutzerStorage, `bergerKi/${B}/e1/foto.jpg`)), 'Ursprungsbetrieb liest B nicht');
  await assertSucceeds(uploadBytes(ref(nutzerStorage, 'bergerKi/gemeinsam/e5/foto.jpg'), bild, { contentType: 'image/jpeg' }));
  await assertFails(getBytes(ref(bStorage, 'bergerKi/gemeinsam/e5/foto.jpg')), 'B liest den gemeinsamen Ordner nicht');
  await assertFails(uploadBytes(ref(bStorage, 'bergerKi/gemeinsam/e6/x.jpg'), bild, { contentType: 'image/jpeg' }), 'B schreibt nicht in gemeinsam');
  await assertFails(deleteObject(ref(bStorage, 'bergerKi/gemeinsam/e5/foto.jpg')), 'B löscht nicht in gemeinsam');
  await assertSucceeds(deleteObject(r));
});
await pruefe('S18: Konten ohne oder mit ungültigem Claim bleiben im Ursprungsbetrieb', async () => {
  await assertSucceeds(getBytes(ref(altStorage, 'bergerKi/gemeinsam/e5/foto.jpg')));
  await assertSucceeds(getBytes(ref(unsinnStorage, 'bergerKi/gemeinsam/e5/foto.jpg')));
  await assertFails(uploadBytes(ref(unsinnStorage, 'bergerKi/b-/e1/x.jpg'), bild, { contentType: 'image/jpeg' }));
  await assertFails(uploadBytes(ref(nutzerStorage, `bergerKi/${C}/e1/x.jpg`), bild, { contentType: 'image/jpeg' }), 'ohne Claim kein neuer Betrieb');
  await assertSucceeds(deleteObject(ref(nutzerStorage, 'bergerKi/gemeinsam/e5/foto.jpg')));
});

console.log(`\n--- Ergebnis: ${bestanden} bestanden, ${fehlgeschlagen} fehlgeschlagen ---`);
await testEnv.cleanup();
if (fehlgeschlagen > 0) process.exit(1);
