// KI-Grenzen Runde 25e (berger-ki/grenzen.js): Recht "ki", 2FA-Pflicht,
// Anfragen je Stunde, Token-Budget je Betrieb. Offline mit kleinem Speicher.
// Ausführen: node cloudflare-worker/berger-ki/tests/test_grenzen.mjs
import assert from 'node:assert/strict';
import { kiZugangPruefen, tokenGrenze, tokensAus, zaehlenderFetch, grenzenDienst, STANDARD_ANFRAGEN_PRO_STUNDE } from '../grenzen.js';

let bestanden = 0, fehlgeschlagen = 0;
async function pruefe(name, fn) {
  try { await fn(); console.log('OK  ', name); bestanden++; } catch (e) { console.log('FAIL', name, '-', e.message); fehlgeschlagen++; }
}
const B = 'b-testbetrieb02';
function speicher(start = {}) {
  const d = new Map(Object.entries(start));
  return {
    d,
    async get(p) { return d.has(p) ? { ...d.get(p) } : null; },
    async erhoehe(p, felder, setzen = {}) {
      const x = { ...(d.get(p) || {}), ...setzen };
      for (const [k, n] of Object.entries(felder)) x[k] = (Number(x[k]) || 0) + n;
      d.set(p, x);
      return Object.fromEntries(Object.keys(felder).map((k) => [k, x[k]]));
    },
  };
}
const jetzt = () => new Date('2026-12-28T10:15:00Z');
const env = { PUSH_SAMMLUNG: 'bergerKiIntern', FIRESTORE_SAMMLUNG: 'bergerKi', KONTEN_SAMMLUNG: 'bergerKiKonten' };

await pruefe('G1: Recht "ki": Admin immer, Altkonto ohne Liste ja, Büro ohne "ki" nein', async () => {
  kiZugangPruefen(null, { uid: 'x' });
  kiZugangPruefen({ rolle: 'admin', rechte: [] }, {});
  kiZugangPruefen({ rolle: 'buero' }, {});
  kiZugangPruefen({ rolle: 'buero', rechte: ['ki'] }, {});
  assert.throws(() => kiZugangPruefen({ rolle: 'buero', rechte: ['planung'] }, {}), (e) => e.status === 403 && e.code === 'recht');
});
await pruefe('G2: 2FA-Pflicht: ohne zweiten Faktor 403, mit zweitem Faktor erlaubt', async () => {
  assert.throws(() => kiZugangPruefen({ rolle: 'admin', mfaPflicht: true }, { zweiterFaktor: false }), (e) => e.status === 403 && e.code === 'zweifaktor');
  kiZugangPruefen({ rolle: 'admin', mfaPflicht: true }, { zweiterFaktor: true });
});
await pruefe('G3: wirksame Grenze = kleinster gesetzter Wert, sonst unbegrenzt', async () => {
  assert.equal(tokenGrenze(null, {}), null);
  assert.equal(tokenGrenze({ kiGrenze: { tokenProMonat: 500000 } }, {}), 500000);
  assert.equal(tokenGrenze({ kiGrenze: { tokenProMonat: 500000 } }, { KI_TOKEN_GRENZE_BETRIEB: '200000' }), 200000);
  assert.equal(tokenGrenze({ kiGrenze: { tokenProMonat: -5 } }, { KI_TOKEN_GRENZE_BETRIEB: 'abc' }), null);
  assert.equal(tokenGrenze({ kiGrenze: { tokenProMonat: 1.5 } }, {}), null);
});
await pruefe('G4: Tokens aus usage und zählendes fetch (nur api.anthropic.com)', async () => {
  assert.equal(tokensAus({ usage: { input_tokens: 1200, output_tokens: 300, cache_read_input_tokens: 50 } }), 1550);
  assert.equal(tokensAus({}), 0);
  const z = { tokens: 0, aufrufe: 0 };
  const f = zaehlenderFetch(async (url) => new Response(JSON.stringify(url.includes('anthropic') ? { usage: { input_tokens: 10, output_tokens: 5 } } : { usage: { input_tokens: 999 } })), z);
  await f('https://api.anthropic.com/v1/messages'); await f('https://www.googleapis.com/x');
  assert.deepEqual(z, { tokens: 15, aufrufe: 1 });
});
await pruefe('G5: Anfragen je Konto und Stunde: ab Grenze 429', async () => {
  const fs = speicher();
  const g = grenzenDienst({ ...env, KI_ANFRAGEN_PRO_STUNDE: '3' }, fs, { jetzt });
  const n = { uid: 'u1' }; const k = { rolle: 'buero', betrieb: 'gemeinsam' };
  for (let i = 0; i < 3; i++) await g.vorher(n, k);
  await assert.rejects(g.vorher(n, k), (e) => e.status === 429 && e.code === 'rate');
  await g.vorher({ uid: 'u2' }, k);
  assert.ok(fs.d.has('bergerKiIntern/kiRate-u1-2026-12-28T10'));
  assert.equal(grenzenDienst(env, fs).stand ? STANDARD_ANFRAGEN_PRO_STUNDE : 0, 60);
});
await pruefe('G6: Budget je Betrieb: buchen, Stand, ab Grenze 402; andere Betriebe unberührt', async () => {
  const fs = speicher({ [`bergerKi/${B}`]: { kiGrenze: { tokenProMonat: 1000 } } });
  const g = grenzenDienst(env, fs, { jetzt });
  const kB = { rolle: 'admin', betrieb: B };
  const { betrieb } = await g.vorher({ uid: 'a' }, kB);
  assert.equal(betrieb, B);
  await g.nachher(B, { tokens: 600, aufrufe: 1 }, 'kalkulation');
  await g.nachher(B, { tokens: 500, aufrufe: 2 }, 'beleg');
  const s = await g.stand(kB);
  assert.deepEqual([s.tokens, s.anfragen, s.grenze, s.monat], [1100, 2, 1000, '2026-12']);
  assert.equal(fs.d.get(`bergerKiIntern/kiNutzung-${B}-2026-12`)['je.kalkulation'], 600);
  await assert.rejects(g.vorher({ uid: 'a' }, kB), (e) => e.status === 402 && e.code === 'budget');
  await g.vorher({ uid: 'b' }, { rolle: 'admin', betrieb: 'gemeinsam' });
  await g.nachher(B, { tokens: 0, aufrufe: 0 });
  assert.equal((await g.stand(kB)).anfragen, 2, 'ohne KI-Aufruf nichts gebucht');
});
await pruefe('G7: Betrieb kommt aus dem Konto, unbekannte Angaben = Ursprungsbetrieb; ohne Speicher nur Rechteprüfung', async () => {
  const g = grenzenDienst(env, speicher(), { jetzt });
  assert.equal((await g.vorher({ uid: 'x' }, { rolle: 'buero', betrieb: '../fremd' })).betrieb, 'gemeinsam');
  const ohne = grenzenDienst(env, null);
  assert.equal(ohne.verfuegbar, false);
  assert.deepEqual(await ohne.vorher({ uid: 'x' }, null), { betrieb: 'gemeinsam' });
  assert.throws(() => kiZugangPruefen({ rolle: 'buero', rechte: [] }, {}));
  await assert.rejects(ohne.vorher({ uid: 'x' }, { rolle: 'buero', rechte: [] }), (e) => e.status === 403);
});

console.log(`\n--- Ergebnis: ${bestanden} bestanden, ${fehlgeschlagen} fehlgeschlagen ---`);
if (fehlgeschlagen) process.exit(1);
