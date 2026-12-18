// Website-Anfragen für Berger KI: Kontaktformular-Felder landen in der
// Werkora-Beschreibung und als eigener Datensatz (bergerKi/gemeinsam/anfragen).
//
// Ausführen: node cloudflare-worker-kostenschaetzer/tests/test_berger_ki_anfrage.mjs
import { buildKontaktBeschreibung, anfrageFuerBergerKi, meldeAnfragePush } from '../worker.js';

let bestanden = 0, fehlgeschlagen = 0;
async function pruefe(name, fn) {
  try { await fn(); console.log('OK  ', name); bestanden++; }
  catch (err) { console.log('FAIL', name, '-', err.message); fehlgeschlagen++; }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion fehlgeschlagen'); }

const kontakt = {
  formTyp: 'kontakt', name: 'Erika Muster', email: 'erika@example.org', telefon: '0201 123', service: 'Wallbox',
  nachricht: 'Bitte Angebot für eine 11-kW-Wallbox.', firma: '', strasse: 'Hauptstr. 1', plz: '45127', ort: 'Essen',
  terminDatum: '2027-01-12', terminZeitfenster: 'Vormittags (8–12 Uhr)', anzahlBetriebsmittel: '', anlagenart: '',
};

await pruefe('A1: Beschreibung enthält Adresse und Wunschtermin, leere Felder fehlen', async () => {
  const t = buildKontaktBeschreibung(kontakt);
  assert(t.includes('Adresse: Hauptstr. 1, 45127 Essen'), t);
  assert(t.includes('Wunschtermin: 12.01.2027, Vormittags (8–12 Uhr)'), t);
  assert(!t.includes('Firma:'), 'leere Firma nicht drin');
  assert(!t.includes('Anlagenart'), 'leere Anlagenart nicht drin');
  assert(t.includes('Nachricht:\nBitte Angebot'), t);
});

await pruefe('A2: alter Formularstand ohne Zusatzfelder bleibt lesbar', async () => {
  const t = buildKontaktBeschreibung({ service: 'Wartung', nachricht: 'Hallo' });
  assert(t.split('\n').length === 6, t);
  assert(!t.includes('Adresse'), t);
});

await pruefe('A3: Kontaktformular -> Berger-KI-Anfrage mit allen Feldern', async () => {
  const a = anfrageFuerBergerKi({ id: 'x1', quelle: 'kontakt', payload: kontakt, beschreibung: 'B', werkoraKundeId: 'k', werkoraProjektId: 'p', jetzt: new Date('2026-12-18T10:00:00Z') });
  assert(a.id === 'x1' && a.status === 'neu' && a.quelle === 'kontakt');
  assert(a.name === 'Erika Muster' && a.email === 'erika@example.org' && a.telefon === '0201 123');
  assert(a.strasse === 'Hauptstr. 1' && a.plz === '45127' && a.ort === 'Essen');
  assert(a.leistung === 'Wallbox' && a.terminDatum === '2027-01-12');
  assert(a.nachricht.startsWith('Bitte Angebot'));
  assert(a.eingegangenAm === '2026-12-18T10:00:00.000Z');
  assert(a.werkoraKundeId === 'k' && a.werkoraProjektId === 'p');
});

await pruefe('A4: Kostenrechner -> Name aus Vor-/Nachname, Ort aus kontakt bzw. antworten', async () => {
  const e = anfrageFuerBergerKi({ id: 'x2', quelle: 'elektro-komplett', payload: {}, kontakt: { vorname: 'Max', nachname: 'Muster', email: 'm@example.org', plz: '45128', ort: 'Essen' }, beschreibung: 'Zusammenfassung' });
  assert(e.name === 'Max Muster' && e.plz === '45128' && e.leistung === 'Elektro-Kostenrechner' && e.beschreibung === 'Zusammenfassung' && e.nachricht === '');
  const w = anfrageFuerBergerKi({ id: 'x3', quelle: 'wallbox', payload: { antworten: { plz: '45130', ort: 'Essen' } }, kontakt: { vorname: 'A', nachname: 'B' } });
  assert(w.plz === '45130' && w.leistung === 'Wallbox');
});

await pruefe('A5: überlange und ungültige Eingaben werden gekürzt bzw. verworfen', async () => {
  const a = anfrageFuerBergerKi({ id: 'x4', quelle: 'kontakt', payload: { name: 'N'.repeat(500), nachricht: 'x'.repeat(20000), terminDatum: '12.01.2027', plz: '1234567890123' } });
  assert(a.name.length === 120 && a.nachricht.length === 5000 && a.terminDatum === '' && a.plz.length === 10);
});

await pruefe('A6: Push "Neue Anfrage" geht über die Service-Bindung, Fehler bleiben folgenlos', async () => {
  const aufrufe = [];
  const env = { KI_ANGEBOTE: { fetch: async (url, init) => { aufrufe.push({ url, init }); return new Response('{"gesendet":1}'); } } };
  assert(await meldeAnfragePush(env, 'abc123') === true);
  assert(aufrufe[0].url === 'https://ki-angebote.internal/berger-ki/api/push/anfrage' && JSON.parse(aufrufe[0].init.body).id === 'abc123');
  assert(await meldeAnfragePush({}, 'abc123') === false, 'ohne Bindung nichts');
  assert(await meldeAnfragePush({ KI_ANGEBOTE: { fetch: async () => { throw new Error('weg'); } } }, 'x') === false, 'Fehler wird geschluckt');
});

console.log(`\n--- Ergebnis: ${bestanden} bestanden, ${fehlgeschlagen} fehlgeschlagen ---`);
if (fehlgeschlagen) process.exit(1);
