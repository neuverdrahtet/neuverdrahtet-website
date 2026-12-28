// Mandantentrennung Runde 25b: Betrieb als Custom Claim (berger-ki/mandant.js).
// Läuft offline: Google-Token und Identity-Toolkit werden gemockt.
// Ausführen: node cloudflare-worker/berger-ki/tests/test_mandant.mjs
import assert from 'node:assert/strict';
import { betriebVon, betriebAbgleichen } from '../mandant.js';

let bestanden = 0, fehlgeschlagen = 0;
async function pruefe(name, fn) {
  try { await fn(); console.log('OK  ', name); bestanden++; } catch (e) { console.log('FAIL', name, '-', e.message); fehlgeschlagen++; }
}

const env = { FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({ project_id: 'demo-test', client_email: 'sa@test', private_key: 'x' }) };
const B = 'b-testbetrieb02';
const aufrufe = [];
const fetchFn = async (url, init) => { aufrufe.push({ url, body: JSON.parse(init.body) }); return { ok: true, status: 200, json: async () => ({}) }; };
const tokenFn = async (_sa, _f, scope) => { assert.equal(scope, 'https://www.googleapis.com/auth/identitytoolkit'); return 'tok'; };
const konten = { 'u-b': { betrieb: B }, 'u-alt': { betrieb: 'u-alt' }, 'u-g': { betrieb: 'gemeinsam' } };
const leseKonto = async (uid) => konten[uid] || null;
const abgleich = (nutzer) => betriebAbgleichen(env, nutzer, { leseKonto, fetchFn, tokenFn });

await pruefe('M1: betriebVon normalisiert wie firestore.rules', async () => {
  assert.equal(betriebVon(B), B);
  for (const x of ['gemeinsam', 'b-', 'b-kurz', '', null, undefined, 'uid123', 'B-testbetrieb02', `${B}/x`, 5]) assert.equal(betriebVon(x), 'gemeinsam', String(x));
});
await pruefe('M2: Konto eines neuen Betriebs ohne Claim -> Claim wird gesetzt', async () => {
  aufrufe.length = 0;
  assert.deepEqual(await abgleich({ uid: 'u-b', betrieb: null }), { betrieb: B, geaendert: true });
  assert.equal(aufrufe.length, 1);
  assert.match(aufrufe[0].url, /identitytoolkit\.googleapis\.com\/v1\/projects\/demo-test\/accounts:update$/);
  assert.deepEqual(aufrufe[0].body, { localId: 'u-b', customAttributes: JSON.stringify({ betrieb: B }) });
});
await pruefe('M3: Claim stimmt -> kein Aufruf', async () => {
  aufrufe.length = 0;
  assert.deepEqual(await abgleich({ uid: 'u-b', betrieb: B }), { betrieb: B, geaendert: false });
  assert.deepEqual(await abgleich({ uid: 'u-g', betrieb: null }), { betrieb: 'gemeinsam', geaendert: false });
  assert.deepEqual(await abgleich({ uid: 'u-alt', betrieb: null }), { betrieb: 'gemeinsam', geaendert: false });
  assert.equal(aufrufe.length, 0);
});
await pruefe('M4: Konto zurück im Ursprungsbetrieb bzw. gelöscht -> alter b-Claim wird entfernt', async () => {
  aufrufe.length = 0;
  assert.deepEqual(await abgleich({ uid: 'u-g', betrieb: B }), { betrieb: 'gemeinsam', geaendert: true });
  assert.deepEqual(await abgleich({ uid: 'weg', betrieb: B }), { betrieb: 'gemeinsam', geaendert: true });
  assert.equal(aufrufe[0].body.customAttributes, '{}');
});
await pruefe('M5: Quelle ist das Konto, nie die Angabe des Geräts', async () => {
  aufrufe.length = 0;
  assert.deepEqual(await abgleich({ uid: 'u-g', betrieb: 'b-fremderbetrieb9' }), { betrieb: 'gemeinsam', geaendert: true });
  assert.equal(aufrufe[0].body.customAttributes, '{}');
});
await pruefe('M6: ohne Login bzw. ohne Dienstkonto -> Fehler, kein Aufruf', async () => {
  await assert.rejects(abgleich({}), (e) => e.status === 401);
  await assert.rejects(betriebAbgleichen({}, { uid: 'u-b' }, { leseKonto, fetchFn, tokenFn }), (e) => e.status === 501);
  const fehlt = async () => ({ ok: false, status: 403 });
  await assert.rejects(betriebAbgleichen(env, { uid: 'u-b' }, { leseKonto, fetchFn: fehlt, tokenFn }), (e) => e.status === 502);
});

console.log(`\n--- Ergebnis: ${bestanden} bestanden, ${fehlgeschlagen} fehlgeschlagen ---`);
if (fehlgeschlagen) process.exit(1);
