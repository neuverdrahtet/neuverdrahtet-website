// Reine Logik-Tests für die mobile KI-Kostenschätzung (verwaltung/js/schaetzungLogik.js)
// und die beiden neuen Worker-Aktionen schaetzung-fragen/-kalkulation
// (cloudflare-worker/worker.js, __test__-Export, Anthropic-Aufruf per fetch-Stub).
//
// Ausführen: node verwaltung/tests/schaetzung.test.mjs
import {
  neueSchaetzung, anzeigeTitel, bildPasstNoch, mitFragen, beantworte, alleFragenBeantwortet,
  mitErgebnis, summen, angebotsVorbelegung, relativesDatum, MAX_BILDER, MAX_BILDER_ZEICHEN,
} from '../js/schaetzungLogik.js';
import { __test__ as W } from '../../cloudflare-worker/worker.js';

let bestanden = 0, fehlgeschlagen = 0;
async function pruefe(name, fn) {
  try { await fn(); console.log('OK  ', name); bestanden++; }
  catch (err) { console.log('FAIL', name, '-', err.message); fehlgeschlagen++; }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion fehlgeschlagen'); }
let n = 0;
const fakeUid = () => `id-${++n}`;

const FRAGEN = {
  titel: 'Badsanierung komplett',
  fragen: [
    { frage: 'Wie groß ist das Bad?', optionen: ['bis 5 m²', '6-8 m²', 'über 8 m²'] },
    { frage: 'Wer stellt die Sanitärobjekte?', optionen: ['Wir', 'Kunde'] },
  ],
};

await pruefe('S1: neue Schätzung ist Entwurf, Text getrimmt, max. MAX_BILDER Bilder', () => {
  const s = neueSchaetzung({ id: 'a', beschreibung: '  Bad sanieren  ', bilder: ['1', '2', '3', '4', '5'] });
  assert(s.status === 'entwurf' && s.beschreibung === 'Bad sanieren');
  assert(s.bilder.length === MAX_BILDER);
});

await pruefe('S2: Anzeigetitel nutzt KI-Titel, sonst gekürzte Beschreibung', () => {
  assert(anzeigeTitel({ titel: 'X', beschreibung: 'Y' }) === 'X');
  const lang = anzeigeTitel({ titel: '', beschreibung: 'a'.repeat(100) });
  assert(lang.length <= 60 && lang.endsWith('…'), lang);
  assert(anzeigeTitel({ beschreibung: '' }) === 'Neue Schätzung');
});

await pruefe('S3: Bild-Platzbudget wird eingehalten', () => {
  assert(bildPasstNoch([], 'x'.repeat(1000)));
  assert(!bildPasstNoch(['x'.repeat(MAX_BILDER_ZEICHEN - 10)], 'x'.repeat(100)));
  assert(!bildPasstNoch(['a', 'b', 'c', 'd'], 'e'));
});

await pruefe('S4: Fragen -> beantworten/überspringen -> alle beantwortet', () => {
  let s = mitFragen(neueSchaetzung({ id: 'a', beschreibung: 'Bad' }), FRAGEN);
  assert(s.status === 'fragen' && s.titel === 'Badsanierung komplett' && s.antworten.length === 2);
  assert(!alleFragenBeantwortet(s));
  s = beantworte(s, ' 6-8 m² ');
  s = beantworte(s, '');
  assert(alleFragenBeantwortet(s));
  assert(s.antworten[0].antwort === '6-8 m²' && s.antworten[1].antwort === '');
  assert(beantworte(s, 'zu viel') === s, 'nach der letzten Frage darf nichts mehr passieren');
});

await pruefe('S5: Ergebnis wird übernommen, Summen korrekt gerundet', () => {
  const s = mitErgebnis(neueSchaetzung({ id: 'a', beschreibung: 'Bad' }), {
    betreff: 'Bad', einleitung: 'Hallo',
    positionen: [
      { bezeichnung: 'Fliesen', einheit: 'm²', menge: 6.5, einzelpreis: 49.99, steuersatz: 19 },
      { bezeichnung: 'Montage', einheit: 'Std.', menge: '10', einzelpreis: '75', steuersatz: 19 },
    ],
  }, fakeUid);
  assert(s.status === 'kalkuliert' && s.ergebnis.positionen.length === 2);
  assert(s.ergebnis.positionen[1].menge === 10, 'Strings werden zu Zahlen');
  const sum = summen(s.ergebnis.positionen);
  assert(sum.netto === 1074.94, `netto ${sum.netto}`);
  assert(sum.steuer === 204.24, `steuer ${sum.steuer}`);
  assert(sum.brutto === 1279.18, `brutto ${sum.brutto}`);
});

await pruefe('S6: Angebots-Vorbelegung enthält Kunde, Betreff, Notizen mit Antworten, neue Positions-IDs', () => {
  let s = mitFragen(neueSchaetzung({ id: 'a', beschreibung: 'Bad', ort: 'Essen' }), FRAGEN);
  s = beantworte(beantworte(s, '6-8 m²'), '');
  s = mitErgebnis(s, { betreff: 'Badsanierung', einleitung: 'Vielen Dank.', positionen: [{ bezeichnung: 'X', menge: 1, einzelpreis: 10, steuersatz: 19 }] }, fakeUid);
  s.kundeId = 'k1';
  const v = angebotsVorbelegung(s, fakeUid);
  assert(v.kundeId === 'k1' && v.betreff === 'Badsanierung');
  assert(v.notizen.includes('Vielen Dank.') && v.notizen.includes('Einsatzort: Essen'));
  assert(v.notizen.includes('Wie groß ist das Bad?: 6-8 m²'));
  assert(!v.notizen.includes('Sanitärobjekte'), 'übersprungene Fragen gehören nicht ins Angebot');
  assert(v.positionen[0].id !== s.ergebnis.positionen[0].id, 'Angebot bekommt eigene Positions-IDs');
});

await pruefe('S7: relatives Datum', () => {
  const jetzt = new Date(2026, 11, 13, 18, 0);
  assert(relativesDatum(new Date(2026, 11, 13, 8, 0).toISOString(), jetzt) === 'heute');
  assert(relativesDatum(new Date(2026, 11, 12, 23, 0).toISOString(), jetzt) === 'gestern');
  assert(relativesDatum(new Date(2026, 10, 1).toISOString(), jetzt) === '01.11.2026');
});

await pruefe('W1: Worker wandelt nur gültige Bild-Data-URLs in Bildblöcke (max. 4)', () => {
  const ok = 'data:image/jpeg;base64,AAAA';
  const blocks = W.schaetzungBilderZuContent([ok, 'data:text/html;base64,AAAA', 42, ok, ok, ok, ok]);
  assert(blocks.length === 4, `erwartet 4 (ungültige zählen nicht mit), erhalten ${blocks.length}`);
  assert(blocks[0].type === 'image' && blocks[0].source.media_type === 'image/jpeg');
  assert(W.schaetzungBilderZuContent(null).length === 0);
});

await pruefe('W2: Auftragstext enthält nur beantwortete Rückfragen', () => {
  const t = W.schaetzungAuftragstext({ beschreibung: 'Bad', antworten: [{ frage: 'Größe?', antwort: '6 m²' }, { frage: 'Material?', antwort: '' }] });
  assert(t.includes('Größe? → 6 m²') && !t.includes('Material?'));
});

await pruefe('W3: Rückfragen-Aufruf schickt Bilder + Schema und begrenzt die Antwort', async () => {
  let gesendet;
  const altFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    gesendet = JSON.parse(init.body);
    const fragen = Array.from({ length: 7 }, (_, i) => ({ frage: `F${i}`, optionen: ['a', 'b', 'c', 'd', 'e'] }));
    return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ titel: 'Bad', fragen }) }] }), { status: 200 });
  };
  try {
    const r = await W.callClaudeSchaetzungFragen({ apiKey: 'k', model: 'm', beschreibung: 'Bad', ort: 'Essen', bilder: ['data:image/png;base64,AA'] });
    assert(r.fragen.length === 5 && r.fragen[0].optionen.length === 4, 'max. 5 Fragen à 4 Optionen');
    assert(gesendet.messages[0].content[0].type === 'image');
    assert(gesendet.output_config.format.type === 'json_schema');
    assert(gesendet.system.includes('Essen'));
  } finally { globalThis.fetch = altFetch; }
});

await pruefe('W4: Kalkulation setzt nach pause_turn fort und liefert Positionen', async () => {
  let aufrufe = 0;
  const altFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    aufrufe++;
    const body = aufrufe === 1
      ? { stop_reason: 'pause_turn', content: [{ type: 'text', text: '...' }] }
      : { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ betreff: 'B', einleitung: 'E', positionen: [{ bezeichnung: 'X' }] }) }] };
    return new Response(JSON.stringify(body), { status: 200 });
  };
  try {
    const r = await W.callClaudeSchaetzungKalkulation({ apiKey: 'k', model: 'm', beschreibung: 'Bad', antworten: [], katalog: [{ bezeichnung: 'K', preis: 1 }] });
    assert(aufrufe === 2 && r.positionen.length === 1);
  } finally { globalThis.fetch = altFetch; }
});

console.log(`\n--- Ergebnis: ${bestanden} bestanden, ${fehlgeschlagen} fehlgeschlagen ---`);
process.exit(fehlgeschlagen ? 1 : 0);
