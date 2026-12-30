// Berger KI Software -> Lexware über diesen Worker: Kontakt anlegen,
// Angebotsentwurf (nie finalisiert), Ausgangsrechnung als Beleg mit PDF.
// Die Lexware-API wird hier durch ein fetch-Double ersetzt.
//
// Ausführen: node cloudflare-worker-lexoffice/tests/test_berger_ki_aktionen.mjs
import worker from '../worker.js';

const ORIGIN = 'https://neuverdrahtet.com';
const env = { APP_SECRET: 'geheim-123', LEXOFFICE_API_KEY: 'lex-key' };
const echtesFetch = globalThis.fetch;
let aufrufe = [];

globalThis.fetch = async (url, opts = {}) => {
  aufrufe.push({ url: String(url), method: opts.method || 'GET', body: opts.body, headers: opts.headers || {} });
  if (String(url).endsWith('/files')) return new Response('{}', { status: 202 });
  return new Response(JSON.stringify({ id: 'neu-id-1', version: 1 }), { status: 200, headers: { 'Content-Type': 'application/json' } });
};

function req(body, { secret = env.APP_SECRET } = {}) {
  return new Request('https://lex.test/', {
    method: 'POST',
    headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'X-App-Secret': secret },
    body: JSON.stringify(body),
  });
}

let bestanden = 0, fehlgeschlagen = 0;
async function pruefe(name, fn) {
  aufrufe = [];
  try { await fn(); console.log('OK  ', name); bestanden++; }
  catch (err) { console.log('FAIL', name, '-', err.message); fehlgeschlagen++; }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion fehlgeschlagen'); }

const angebot = {
  voucherDate: '2026-12-14T12:00:00.000Z', expirationDate: '2027-01-13T12:00:00.000Z',
  address: { contactId: 'k1' }, lineItems: [{ type: 'custom', name: 'Steckdose', quantity: 2, unitName: 'Stk', unitPrice: { currency: 'EUR', netAmount: 40, taxRatePercentage: 19 } }],
  totalPrice: { currency: 'EUR' }, taxConditions: { taxType: 'net' },
};
const beleg = {
  type: 'salesinvoice', voucherNumber: 'RE-2026-0001', voucherDate: '2026-12-14', taxType: 'net', contactId: 'k1',
  totalGrossAmount: 119, totalTaxAmount: 19, voucherItems: [{ amount: 100, taxAmount: 19, taxRatePercent: 19, categoryId: 'c1' }],
};

await pruefe('B1: falsches App-Secret -> 401, Lexware nicht aufgerufen', async () => {
  const res = await worker.fetch(req({ action: 'quotation-draft', quotation: angebot }, { secret: 'falsch-falsch' }), env);
  assert(res.status === 401, `Status ${res.status}`);
  assert(aufrufe.length === 0, 'Lexware wurde aufgerufen');
});

await pruefe('B2: Angebotsentwurf -> POST /quotations ohne finalize', async () => {
  const res = await worker.fetch(req({ action: 'quotation-draft', quotation: angebot }), env);
  assert(res.status === 200, `Status ${res.status}`);
  assert((await res.json()).id === 'neu-id-1');
  assert(aufrufe.length === 1 && aufrufe[0].method === 'POST', 'genau ein POST');
  assert(/\/v1\/quotations$/.test(aufrufe[0].url), `URL ${aufrufe[0].url}`);
});

await pruefe('B3: Angebot mit Katalogartikel oder ohne Datum wird abgelehnt', async () => {
  const r1 = await worker.fetch(req({ action: 'quotation-draft', quotation: { ...angebot, lineItems: [{ type: 'material', id: 'x', name: 'x' }] } }), env);
  const r2 = await worker.fetch(req({ action: 'quotation-draft', quotation: { ...angebot, voucherDate: '2026-12-14' } }), env);
  assert(r1.status === 400 && r2.status === 400, `${r1.status}/${r2.status}`);
  assert(aufrufe.length === 0, 'Lexware wurde aufgerufen');
});

await pruefe('B4: Kontakt nur als Kunde, nicht als Lieferant', async () => {
  const ok = await worker.fetch(req({ action: 'contact-create', contact: { roles: { customer: {} }, person: { lastName: 'Muster' } } }), env);
  assert(ok.status === 200, `Status ${ok.status}`);
  assert(JSON.parse(aufrufe[0].body).version === 0, 'version 0');
  const nein = await worker.fetch(req({ action: 'contact-create', contact: { roles: { customer: {}, vendor: {} }, person: { lastName: 'X' } } }), env);
  assert(nein.status === 400, `Status ${nein.status}`);
});

await pruefe('B5: Ausgangsbeleg mit PDF -> POST /vouchers und /vouchers/{id}/files', async () => {
  const res = await worker.fetch(req({ action: 'sales-voucher-create', voucher: beleg, fileBase64: btoa('%PDF-1.4'), fileName: 'RE.pdf' }), env);
  const d = await res.json();
  assert(res.status === 200 && d.voucherId === 'neu-id-1' && !d.dateiFehler, JSON.stringify(d));
  assert(aufrufe.length === 2, `Aufrufe ${aufrufe.length}`);
  assert(/\/v1\/vouchers$/.test(aufrufe[0].url) && /\/v1\/vouchers\/neu-id-1\/files$/.test(aufrufe[1].url), 'URLs');
});

await pruefe('B6: Einkaufsbeleg über die Berger-KI-Aktion ist nicht erlaubt', async () => {
  const res = await worker.fetch(req({ action: 'sales-voucher-create', voucher: { ...beleg, type: 'purchaseinvoice' } }), env);
  assert(res.status === 400, `Status ${res.status}`);
  assert(aufrufe.length === 0, 'Lexware wurde aufgerufen');
});

await pruefe('B7: Übernahme liest Kunden und Belegliste seitenweise, nur GET', async () => {
  const envSchnell = { ...env, LEX_PAUSE_MS: 0 };
  const vorher = globalThis.fetch;
  globalThis.fetch = async (url, opts = {}) => {
    aufrufe.push({ url: String(url), method: opts.method || 'GET' });
    const seite = Number(new URL(url).searchParams.get('page'));
    return new Response(JSON.stringify({ content: [{ id: `x${seite}` }], last: seite >= 1 }), { status: 200 });
  };
  try {
    const k = await (await worker.fetch(req({ action: 'contacts-all' }), envSchnell)).json();
    assert(k.contacts.length === 2, JSON.stringify(k));
    assert(/\/contacts\?customer=true&page=0&size=250$/.test(aufrufe[0].url), aufrufe[0].url);
    const v = await (await worker.fetch(req({ action: 'voucherlist', voucherType: 'invoice' }), envSchnell)).json();
    assert(v.vouchers.length === 2, JSON.stringify(v));
    assert(aufrufe.slice(2).every((a) => /voucherlist\?voucherType=invoice&voucherStatus=any/.test(a.url)), 'voucherlist-URL');
    assert(aufrufe.every((a) => a.method === 'GET'), 'nur lesende Aufrufe');
    const falsch = await worker.fetch(req({ action: 'voucherlist', voucherType: 'purchaseinvoice' }), envSchnell);
    assert(falsch.status === 400, `Status ${falsch.status}`);
  } finally { globalThis.fetch = vorher; }
});

await pruefe('B8: Belegdetails nur mit gültigen ids, höchstens 10', async () => {
  const envSchnell = { ...env, LEX_PAUSE_MS: 0 };
  const id = '11111111-2222-3333-4444-555555555555';
  const ok = await (await worker.fetch(req({ action: 'voucher-details', voucherType: 'quotation', ids: [id] }), envSchnell)).json();
  assert(ok.belege.length === 1 && /\/v1\/quotations\/11111111-/.test(aufrufe[0].url) && aufrufe[0].method === 'GET', JSON.stringify(ok));
  aufrufe = [];
  const r1 = await worker.fetch(req({ action: 'voucher-details', voucherType: 'invoice', ids: ['../profile'] }), envSchnell);
  const r2 = await worker.fetch(req({ action: 'voucher-details', voucherType: 'invoice', ids: Array(11).fill(id) }), envSchnell);
  assert(r1.status === 400 && r2.status === 400 && aufrufe.length === 0, `${r1.status}/${r2.status}`);
});

const KAT = '97704fd4-0e83-4c5b-a09c-1b4289644d10';
const einkauf = {
  type: 'purchaseinvoice', voucherNumber: 'GH-1', voucherDate: '2026-12-01', dueDate: '2026-12-15', taxType: 'net', useCollectiveContact: true,
  totalGrossAmount: 119, totalTaxAmount: 19, voucherItems: [{ amount: 100, taxAmount: 19, taxRatePercent: 19, categoryId: KAT }], remark: 'Crafturio: Großhandel',
};

await pruefe('B9: Eingangsrechnung -> POST /vouchers (purchaseinvoice) + Datei an den Beleg', async () => {
  const res = await worker.fetch(req({ action: 'purchase-voucher-create', voucher: einkauf, fileBase64: btoa('%PDF-1.4'), fileMime: 'application/pdf', fileName: 'gh-1.pdf' }), env);
  const d = await res.json();
  assert(res.status === 200 && d.voucherId === 'neu-id-1' && !d.dateiFehler, JSON.stringify(d));
  assert(aufrufe.length === 2 && /\/v1\/vouchers$/.test(aufrufe[0].url) && aufrufe[0].method === 'POST', aufrufe.map((a) => a.url).join());
  const gesendet = JSON.parse(aufrufe[0].body);
  assert(gesendet.type === 'purchaseinvoice' && gesendet.version === 0, aufrufe[0].body);
  assert(/\/v1\/vouchers\/neu-id-1\/files$/.test(aufrufe[1].url), aufrufe[1].url);
});

await pruefe('B10: Einkaufsbeleg: Ausgangsrechnung, fremde Kategorie-Form, Steuersatz oder fehlende Nummer -> 400', async () => {
  const falsch = [
    { ...einkauf, type: 'salesinvoice' },
    { ...einkauf, voucherItems: [{ ...einkauf.voucherItems[0], categoryId: '../x' }] },
    { ...einkauf, voucherItems: [{ ...einkauf.voucherItems[0], taxRatePercent: 16 }] },
    { ...einkauf, voucherNumber: '' },
    { ...einkauf, useCollectiveContact: false },
    { ...einkauf, dueDate: 'morgen' },
  ];
  for (const v of falsch) {
    const res = await worker.fetch(req({ action: 'purchase-voucher-create', voucher: v }), env);
    assert(res.status === 400, `Status ${res.status} für ${JSON.stringify(v).slice(0, 80)}`);
  }
  assert(aufrufe.length === 0, 'Lexware wurde aufgerufen');
});

await pruefe('B11: Abgleich-Liste, Zahlungen, Kategorien: nur lesend, schlanke Felder, ids geprüft', async () => {
  const vorher = globalThis.fetch;
  const envSchnell = { ...env, LEX_PAUSE_MS: 0 };
  globalThis.fetch = async (url, opts = {}) => {
    aufrufe.push({ url: String(url), method: opts.method || 'GET' });
    const u = String(url);
    if (u.includes('/voucherlist')) return new Response(JSON.stringify({ content: [{ id: 'v1', voucherType: 'salesinvoice', voucherNumber: 'RE-1', voucherStatus: 'paid', totalAmount: 119, openAmount: 0, contactName: 'X', geheim: 'nein' }], last: true }), { status: 200 });
    if (u.includes('/payments/')) return new Response(JSON.stringify({ paymentStatus: 'balanced', openAmount: 0, paymentItems: [{ paymentItemType: 'manualPayment', postingDate: '2026-12-09T00:00:00.000+01:00', amount: 119 }] }), { status: 200 });
    if (u.endsWith('/posting-categories')) return new Response(JSON.stringify([{ id: KAT, name: 'Materialeinkauf', type: 'outgo', groupName: 'Material/Waren', splitAllowed: true, contactRequired: false }, { id: 'x', name: 'Privat', type: 'private' }]), { status: 200 });
    return new Response('{}', { status: 404 });
  };
  try {
    const l = await (await worker.fetch(req({ action: 'abgleich-liste', art: 'verkauf' }), envSchnell)).json();
    assert(l.belege.length === 1 && l.belege[0].voucherNumber === 'RE-1' && !('geheim' in l.belege[0]), JSON.stringify(l));
    assert(/voucherType=salesinvoice,salescreditnote,invoice,creditnote&voucherStatus=any/.test(aufrufe[0].url), aufrufe[0].url);
    await worker.fetch(req({ action: 'abgleich-liste', art: 'einkauf' }), envSchnell);
    assert(/voucherType=purchaseinvoice,purchasecreditnote&/.test(aufrufe[1].url), aufrufe[1].url);
    const z = await (await worker.fetch(req({ action: 'payments', ids: ['11111111-2222-3333-4444-555555555555'] }), envSchnell)).json();
    assert(z.zahlungen[0].paymentItems[0].postingDate.startsWith('2026-12-09'), JSON.stringify(z));
    const k = await (await worker.fetch(req({ action: 'posting-categories' }), envSchnell)).json();
    assert(k.kategorien.length === 1 && k.kategorien[0].name === 'Materialeinkauf', JSON.stringify(k));
    assert(aufrufe.every((a) => a.method === 'GET'), 'nur lesende Aufrufe');
    const r1 = await worker.fetch(req({ action: 'payments', ids: ['../profile'] }), envSchnell);
    const r2 = await worker.fetch(req({ action: 'abgleich-liste', art: 'alles' }), envSchnell);
    assert(r1.status === 400 && r2.status === 400, `${r1.status}/${r2.status}`);
  } finally { globalThis.fetch = vorher; }
});

globalThis.fetch = echtesFetch;
console.log(`\n--- Ergebnis: ${bestanden} bestanden, ${fehlgeschlagen} fehlgeschlagen ---`);
if (fehlgeschlagen) process.exit(1);
