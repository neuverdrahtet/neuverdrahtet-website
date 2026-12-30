/**
 * neuverdrahtet Werkora – lexoffice-Anbindung (Cloudflare Worker)
 *
 * Reiner Vermittler zur lexoffice/Lexware-Office-API: hält den lexoffice-
 * API-Key server-seitig (NIEMALS im Browser) und leitet Anfragen weiter.
 * Nötig geworden, weil lexoffice/Lexware direkte Browser-Aufrufe (CORS)
 * grundsätzlich ablehnt - ein direkter fetch() aus der Werkora-App heraus
 * (wie es die alte Version von verwaltung/js/lexoffice.js versucht hatte)
 * schlägt deshalb IMMER mit "Failed to fetch" fehl, unabhängig vom API-Key
 * oder der genauen URL (siehe Browser-Konsole: "has been blocked by CORS
 * policy: ... No 'Access-Control-Allow-Origin' header is present").
 *
 * Berger KI Software (/berger-ki/) nutzt denselben Worker mit demselben
 * APP_SECRET (gelesen aus einstellungen/global) für: Kontakt anlegen,
 * Angebotsentwurf anlegen (nie finalisiert) und eine dort ausgestellte
 * Rechnung als Ausgangsbeleg (salesinvoice, eigene Nummer, PDF angehängt)
 * buchen - siehe pruefeKontakt/pruefeAngebot/pruefeVerkaufsbeleg.
 *
 * Deckt die vom Browser ausgelösten Aufrufe ab: Verbindung testen (Profil
 * abrufen), Artikel laden, Kontakt suchen, Rechnungsentwurf anlegen,
 * Beleg als Einkaufs-Voucher anlegen (POST-Aktionen, siehe fetch()-Export
 * unten). Schreibt dabei NIE eine fertige/versendete Rechnung, nur einen
 * Entwurf (finalize=false) - identisch zum bisherigen Verhalten.
 *
 * ZUSÄTZLICH (Dezember 2026, auf Dannys Wunsch "beides automatisieren"):
 * ein Cron-Job (scheduled()-Handler ganz unten), der alle 15 Minuten
 * selbstständig - OHNE offenen Browser-Tab - zwei Dinge erledigt:
 *  1. Bezahlt-Status-Rücksync: prüft alle Werkora-Rechnungen mit
 *     lexofficeId und offenem Status, ob lexoffice sie inzwischen als
 *     bezahlt führt, und markiert sie dann auch in Werkora als bezahlt
 *     (inkl. Buchungssatz). Rechnungen selbst bleiben bewusst NUR in
 *     Werkora anlegbar (GoBD-Nummernkreis) - siehe Dannys Entscheidung
 *     vom 4.12.2026 gegen volle Zwei-Wege-Rechnungssynchronisierung.
 *  2. Beleg-Pull: holt neue Einkaufs-Belege, die Danny DIREKT in lexoffice
 *     (nicht über Werkora) erfasst hat, automatisch als neue Ausgabe nach
 *     Werkora (inkl. Beleg-Datei, hochgeladen nach Firebase Storage).
 *     Bereits aus Werkora stammende Belege (lexofficeVoucherId bereits
 *     bekannt) werden dabei übersprungen - keine Dopplung in beide
 *     Richtungen.
 * Dafür braucht dieser Worker zusätzlich direkten Firestore-Schreibzugriff
 * (FIREBASE_SERVICE_ACCOUNT_JSON-Secret, gleiches Muster wie die anderen
 * Werkora-Worker, z.B. cloudflare-worker-ki-buerokraft/worker.js) - ohne
 * offenen Browser kann sonst niemand die Werkora-Datenbank aktualisieren.
 *
 * WICHTIGER VORBEHALT: Die genauen Felder der lexoffice-Vouchers-/
 * Voucherlist-API (siehe unten) konnten beim Bauen nicht gegen die
 * offizielle Dokumentation geprüft werden (von der Entwicklungsumgebung aus
 * nicht erreichbar) - sie stammen aus mehreren unabhängigen Open-Source-
 * Bibliotheken, die diese API seit Jahren nutzen. Bitte beide Richtungen
 * (Beleg-Push UND -Pull) zuerst mit je einem echten Beleg testen, bevor du
 * dich blind darauf verlässt. Schlägt der Cron-Lauf fehl, legt er
 * automatisch eine Aufgabe in Werkora an (siehe meldeCronFehler) - taucht
 * nichts davon auf, läuft es.
 *
 * Benötigte Secrets/Variablen (Cloudflare Dashboard -> Worker -> Settings -> Variables):
 *   LEXOFFICE_API_KEY            (Secret, erforderlich) – persönlicher API-Key,
 *                        erzeugt unter https://app.lexware.de/addons/public-api.
 *   APP_SECRET                   (Secret, erforderlich) – frei wählbares Passwort,
 *                        das auch in Werkora (Einstellungen) hinterlegt wird.
 *   FIREBASE_SERVICE_ACCOUNT_JSON (Secret, erforderlich für den Cron-Abgleich -
 *                        ohne dieses Secret läuft der Browser-Teil weiter normal,
 *                        der Cron überspringt sich dann nur selbst) - wie bei
 *                        den anderen Werkora-Workern (kompletter Inhalt einer
 *                        Firebase-Service-Account-JSON-Datei).
 *   FIREBASE_STORAGE_BUCKET      (Variable, optional) - Standard:
 *                        "<project_id>.firebasestorage.app".
 *   ALLOWED_ORIGINS      (Variable, optional) – Komma-getrennte Liste
 *                        erlaubter Herkünfte, Standard:
 *                        https://neuverdrahtet.com,https://www.neuverdrahtet.com
 *
 * Deployment: siehe README.md in diesem Ordner.
 */

const API_BASE = 'https://api.lexware.io/v1';

const DEFAULT_ALLOWED_ORIGINS = [
  'https://neuverdrahtet.com',
  'https://www.neuverdrahtet.com',
];

function getAllowedOrigins(env) {
  if (env.ALLOWED_ORIGINS) {
    return env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
  }
  return DEFAULT_ALLOWED_ORIGINS;
}

function corsHeaders(origin, env) {
  const allowed = getAllowedOrigins(env);
  const allowOrigin = allowed.includes(origin) ? origin : allowed[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-App-Secret',
    'Vary': 'Origin',
  };
}

function zeitkonstanterVergleich(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let unterschied = 0;
  for (let i = 0; i < a.length; i++) unterschied |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return unterschied === 0;
}

async function lexofficeFetch(env, path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${env.LEXOFFICE_API_KEY}`,
      Accept: 'application/json',
    },
  });
  if (res.status === 401) {
    throw new Error('lexoffice-API-Key ungültig oder abgelaufen. Bitte unter app.lexware.de/addons/public-api einen neuen erzeugen und in Werkora/im Worker-Secret hinterlegen.');
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`lexoffice-API-Fehler (${res.status}): ${text.slice(0, 300)}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

/** Lädt alle Artikel (Material/Leistungen mit Preisen), paginiert. */
async function fetchAlleArtikel(env) {
  const all = [];
  let page = 0;
  for (;;) {
    const data = await lexofficeFetch(env, `/articles?page=${page}&size=100`);
    all.push(...(data.content || []));
    if (data.last !== false || !data.content?.length) break;
    page += 1;
  }
  return all;
}


// --- Datenübernahme nach Berger KI (nur lesen) ---
// Lexware erlaubt etwa 2 Anfragen pro Sekunde; zwischen Seiten und Belegen
// wird deshalb kurz gewartet. Je Aufruf höchstens 10 Belege, damit ein
// Worker-Aufruf weit unter dem Subrequest-Limit bleibt.
const IMPORT_PAUSE_MS = 550;
const pause = (env) => new Promise((r) => setTimeout(r, Number(env.LEX_PAUSE_MS ?? IMPORT_PAUSE_MS)));
const LEX_ID = /^[0-9a-f-]{36}$/i;

/** Alle Kontakte mit Kundenrolle, paginiert (je Seite 250). */
async function fetchAlleKunden(env, { maxSeiten = 40 } = {}) {
  const all = [];
  for (let page = 0; page < maxSeiten; page++) {
    if (page) await pause(env);
    const data = await lexofficeFetch(env, `/contacts?customer=true&page=${page}&size=250`);
    all.push(...(data.content || []));
    if (data.last !== false || !data.content?.length) break;
  }
  return all;
}

/** Belegliste (Angebote oder Rechnungen) aller Status, paginiert. */
async function fetchBelegliste(env, voucherType, { maxSeiten = 40 } = {}) {
  const all = [];
  for (let page = 0; page < maxSeiten; page++) {
    if (page) await pause(env);
    const data = await lexofficeFetch(env, `/voucherlist?voucherType=${voucherType}&voucherStatus=any&page=${page}&size=250`);
    all.push(...(data.content || []));
    if (data.last !== false || !data.content?.length) break;
  }
  return all;
}

// --- Beleg-Upload (Files-API) + Einkaufs-Beleg anlegen (Vouchers-API) ---
// Zwei getrennte Aufrufe, wie von lexoffice vorgegeben: erst die Datei
// hochladen (liefert eine fileId), dann den Voucher mit dieser fileId
// anlegen. "type: voucher" ist laut allen geprüften Quellen der einzig
// gültige Wert für POST /v1/files.

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function uploadVoucherFile(env, { bytes, mime, fileName }) {
  const form = new FormData();
  form.append('type', 'voucher');
  form.append('file', new Blob([bytes], { type: mime || 'application/octet-stream' }), fileName || 'beleg');
  const res = await fetch(`${API_BASE}/files`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.LEXOFFICE_API_KEY}`, Accept: 'application/json' },
    body: form,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`lexoffice-Datei-Upload-Fehler (${res.status}): ${text.slice(0, 300)}`);
  }
  const data = await res.json();
  return data.id;
}

/** Legt den Beleg als "purchaseinvoice"-Voucher an (Einkaufsbeleg, ohne Kontakt-Verknüpfung - useCollectiveContact). */
async function createPurchaseVoucher(env, { fileId, totalGrossAmount, totalTaxAmount, taxRatePercent, voucherDate, remark }) {
  const brutto = Math.round((Number(totalGrossAmount) || 0) * 100) / 100;
  const steuer = Math.round((Number(totalTaxAmount) || 0) * 100) / 100;
  const datumIso = voucherDateToIso(voucherDate);
  const voucher = await lexofficeFetch(env, '/vouchers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'purchaseinvoice',
      voucherDate: datumIso,
      totalGrossAmount: brutto,
      totalTaxAmount: steuer,
      taxType: 'gross',
      useCollectiveContact: true,
      remark: remark || '',
      files: fileId ? [fileId] : [],
      voucherItems: [{ amount: brutto, taxAmount: steuer, taxRatePercent: Number(taxRatePercent) || 0 }],
      version: 0,
    }),
  });
  return voucher?.id;
}

// --- Prüfungen für die Berger-KI-Aktionen: nur die Form, die Berger KI
// erzeugt, wird durchgelassen (kein freier Durchgriff auf die API). ---

const ZEITPUNKT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}(Z|[+-]\d{2}:\d{2})$/;
const DATUM = /^\d{4}-\d{2}-\d{2}$/;

function pruefeKontakt(c) {
  if (!c || typeof c !== 'object') return 'Feld "contact" fehlt.';
  if (!c.roles || !('customer' in c.roles) || 'vendor' in c.roles) return 'Kontakt muss genau die Rolle Kunde haben.';
  if (!c.person?.lastName && !c.company?.name) return 'Kontakt braucht einen Nachnamen oder Firmennamen.';
  return '';
}

function pruefeAngebot(q) {
  if (!q || typeof q !== 'object') return 'Feld "quotation" fehlt.';
  if (!q.address?.contactId && !q.address?.name) return 'Empfänger fehlt.';
  if (!ZEITPUNKT.test(q.voucherDate || '') || !ZEITPUNKT.test(q.expirationDate || '')) return 'Angebotsdatum/Gültigkeit fehlt oder hat das falsche Format.';
  if (!Array.isArray(q.lineItems) || !q.lineItems.length || q.lineItems.length > 300) return 'Positionen fehlen (1 bis 300).';
  if (q.lineItems.some((l) => !['custom', 'text'].includes(l?.type) || !l.name)) return 'Ungültige Position.';
  if (!['net', 'vatfree'].includes(q.taxConditions?.taxType)) return 'Ungültige Steuerart.';
  return '';
}

function pruefeVerkaufsbeleg(v) {
  if (!v || typeof v !== 'object') return 'Feld "voucher" fehlt.';
  if (!['salesinvoice', 'salescreditnote'].includes(v.type)) return 'Nur Ausgangsrechnungen und -gutschriften erlaubt.';
  if (v.taxType !== 'net') return 'Ungültige Steuerart.';
  if (!v.voucherNumber || !DATUM.test(v.voucherDate || '')) return 'Belegnummer oder -datum fehlt.';
  if (!v.contactId && v.useCollectiveContact !== true) return 'Kontakt fehlt.';
  if (!Array.isArray(v.voucherItems) || !v.voucherItems.length) return 'Belegpositionen fehlen.';
  if (v.voucherItems.some((i) => !i.categoryId || !(Number(i.amount) > 0))) return 'Ungültige Belegposition.';
  if (!(Number(v.totalGrossAmount) > 0)) return 'Betrag fehlt.';
  return '';
}

/** Einkaufsbeleg aus Crafturio (Eingangsrechnung): nur purchaseinvoice/-creditnote, jede Position mit Kategorie. */
function pruefeEinkaufsbeleg(v) {
  if (!v || typeof v !== 'object') return 'Feld "voucher" fehlt.';
  if (!['purchaseinvoice', 'purchasecreditnote'].includes(v.type)) return 'Nur Eingangsrechnungen und -gutschriften erlaubt.';
  if (!['net', 'gross'].includes(v.taxType)) return 'Ungültige Steuerart.';
  if (!v.voucherNumber || typeof v.voucherNumber !== 'string' || v.voucherNumber.length > 60 || !DATUM.test(v.voucherDate || '')) return 'Belegnummer oder -datum fehlt.';
  if (v.dueDate !== undefined && !DATUM.test(v.dueDate)) return 'Ungültiges Fälligkeitsdatum.';
  if (!v.contactId && v.useCollectiveContact !== true) return 'Kontakt fehlt.';
  if (!Array.isArray(v.voucherItems) || !v.voucherItems.length || v.voucherItems.length > 10) return 'Belegpositionen fehlen (1 bis 10).';
  if (v.voucherItems.some((i) => !LEX_ID.test(i?.categoryId || '') || !(Number(i.amount) > 0) || ![0, 7, 19].includes(Number(i.taxRatePercent)))) return 'Ungültige Belegposition.';
  if (!(Number(v.totalGrossAmount) > 0) || Number(v.totalGrossAmount) > 10000000) return 'Betrag fehlt.';
  return '';
}

/** Belegliste für den Abgleich in Crafturio: nur die Felder, die der Abgleich braucht. */
async function abgleichListe(env, art) {
  const typ = art === 'einkauf' ? 'purchaseinvoice,purchasecreditnote' : 'salesinvoice,salescreditnote,invoice,creditnote';
  const liste = await fetchBelegliste(env, typ);
  return liste.map((v) => ({
    id: v.id, voucherType: v.voucherType, voucherNumber: v.voucherNumber || '', voucherStatus: v.voucherStatus,
    voucherDate: v.voucherDate || '', dueDate: v.dueDate || '', totalAmount: v.totalAmount, openAmount: v.openAmount,
    contactName: v.contactName || '', archived: !!v.archived,
  }));
}

/** Hängt eine Datei (Rechnungs-PDF) an einen bestehenden Beleg (POST /vouchers/{id}/files). */
async function uploadDateiZuBeleg(env, voucherId, { bytes, mime, fileName }) {
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: mime }), fileName);
  const res = await fetch(`${API_BASE}/vouchers/${encodeURIComponent(voucherId)}/files`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.LEXOFFICE_API_KEY}`, Accept: 'application/json' },
    body: form,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`PDF-Anhang fehlgeschlagen (${res.status}): ${text.slice(0, 200)}`);
  }
}

/** "YYYY-MM-DD" (Werkora-Format) -> volles ISO-Datum mit Zeitzonen-Offset (von lexoffice laut allen geprüften Quellen vorausgesetzt). */
function voucherDateToIso(datum) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(datum || '') ? new Date(`${datum}T12:00:00Z`) : new Date();
  return d.toISOString();
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405, headers });
    }
    if (!getAllowedOrigins(env).includes(origin)) {
      return new Response(JSON.stringify({ error: 'Origin nicht erlaubt.' }), {
        status: 403, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    if (!env.APP_SECRET || !zeitkonstanterVergleich(request.headers.get('X-App-Secret') || '', env.APP_SECRET)) {
      return new Response(JSON.stringify({ error: 'Nicht autorisiert.' }), {
        status: 401, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    if (!env.LEXOFFICE_API_KEY) {
      return new Response(JSON.stringify({ error: 'Worker ist nicht korrekt eingerichtet (LEXOFFICE_API_KEY fehlt).' }), {
        status: 500, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Ungültiger Request-Body.' }), {
        status: 400, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    try {
      if (body.action === 'profile') {
        const profile = await lexofficeFetch(env, '/profile');
        return new Response(JSON.stringify(profile), { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
      }

      if (body.action === 'articles') {
        const artikel = await fetchAlleArtikel(env);
        return new Response(JSON.stringify({ artikel }), { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
      }

      if (body.action === 'contacts-all') {
        const contacts = await fetchAlleKunden(env);
        return new Response(JSON.stringify({ contacts }), { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
      }

      if (body.action === 'voucherlist') {
        if (!['quotation', 'invoice'].includes(body.voucherType)) {
          return new Response(JSON.stringify({ error: 'voucherType muss quotation oder invoice sein.' }), { status: 400, headers: { ...headers, 'Content-Type': 'application/json' } });
        }
        const vouchers = await fetchBelegliste(env, body.voucherType);
        return new Response(JSON.stringify({ vouchers }), { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
      }

      if (body.action === 'voucher-details') {
        const pfad = { quotation: 'quotations', invoice: 'invoices' }[body.voucherType];
        const ids = Array.isArray(body.ids) ? body.ids : [];
        if (!pfad || !ids.length || ids.length > 10 || !ids.every((id) => typeof id === 'string' && LEX_ID.test(id))) {
          return new Response(JSON.stringify({ error: 'voucherType (quotation/invoice) und 1–10 gültige ids nötig.' }), { status: 400, headers: { ...headers, 'Content-Type': 'application/json' } });
        }
        const belege = [];
        const fehler = [];
        for (const [i, id] of ids.entries()) {
          if (i) await pause(env);
          try { belege.push(await lexofficeFetch(env, `/${pfad}/${id}`)); } catch (e) { fehler.push({ id, error: e.message }); }
        }
        return new Response(JSON.stringify({ belege, fehler }), { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
      }

      if (body.action === 'contacts') {
        if (!body.name || typeof body.name !== 'string') {
          return new Response(JSON.stringify({ error: 'Feld "name" fehlt.' }), { status: 400, headers: { ...headers, 'Content-Type': 'application/json' } });
        }
        const params = new URLSearchParams({ name: body.name });
        const data = await lexofficeFetch(env, `/contacts?${params}`);
        return new Response(JSON.stringify({ contacts: data.content || [] }), { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
      }

      if (body.action === 'invoice-draft') {
        if (!body.contactId || !Array.isArray(body.lineItems) || body.lineItems.length === 0) {
          return new Response(JSON.stringify({ error: 'Felder "contactId"/"lineItems" fehlen.' }), { status: 400, headers: { ...headers, 'Content-Type': 'application/json' } });
        }
        const entwurf = await lexofficeFetch(env, '/invoices?finalize=false', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            archived: false,
            voucherDate: new Date().toISOString(),
            address: { contactId: body.contactId },
            lineItems: body.lineItems,
            totalPrice: { currency: 'EUR' },
            taxConditions: { taxType: 'net' },
            remark: body.remark || '',
          }),
        });
        return new Response(JSON.stringify(entwurf), { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
      }

      if (body.action === 'voucher-create') {
        if (!body.fileBase64 || !body.totalGrossAmount) {
          return new Response(JSON.stringify({ error: 'Felder "fileBase64"/"totalGrossAmount" fehlen.' }), { status: 400, headers: { ...headers, 'Content-Type': 'application/json' } });
        }
        const bytes = base64ToBytes(body.fileBase64);
        const fileId = await uploadVoucherFile(env, { bytes, mime: body.fileMime, fileName: 'beleg' });
        const voucherId = await createPurchaseVoucher(env, {
          fileId,
          totalGrossAmount: body.totalGrossAmount,
          totalTaxAmount: body.totalTaxAmount,
          taxRatePercent: body.taxRatePercent,
          voucherDate: body.voucherDate,
          remark: body.remark,
        });
        return new Response(JSON.stringify({ voucherId }), { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
      }

      // --- Berger KI Software (berger-ki/js/anbindung.js) ---
      const json = (daten, status = 200) => new Response(JSON.stringify(daten), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

      if (body.action === 'contact-create') {
        const fehler = pruefeKontakt(body.contact);
        if (fehler) return json({ error: fehler }, 400);
        const neu = await lexofficeFetch(env, '/contacts', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body.contact, version: 0 }),
        });
        return json({ id: neu?.id });
      }

      if (body.action === 'quotation-draft') {
        const fehler = pruefeAngebot(body.quotation);
        if (fehler) return json({ error: fehler }, 400);
        // Immer nur ein Entwurf (finalize fehlt = false): Nummer und
        // Versand bleiben in Lexware in Dannys Hand.
        const neu = await lexofficeFetch(env, '/quotations', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body.quotation),
        });
        return json({ id: neu?.id });
      }

      if (body.action === 'sales-voucher-create') {
        const fehler = pruefeVerkaufsbeleg(body.voucher);
        if (fehler) return json({ error: fehler }, 400);
        const beleg = await lexofficeFetch(env, '/vouchers', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body.voucher, version: 0 }),
        });
        let dateiFehler = '';
        if (beleg?.id && body.fileBase64) {
          try {
            await uploadDateiZuBeleg(env, beleg.id, { bytes: base64ToBytes(body.fileBase64), mime: body.fileMime || 'application/pdf', fileName: body.fileName || 'rechnung.pdf' });
          } catch (err) {
            dateiFehler = err.message || 'PDF konnte nicht angehängt werden.';
          }
        }
        return json({ voucherId: beleg?.id, dateiFehler });
      }

      if (body.action === 'posting-categories') {
        const liste = await lexofficeFetch(env, '/posting-categories');
        const kategorien = (Array.isArray(liste) ? liste : []).filter((k) => k.type === 'outgo' || k.type === 'income')
          .map((k) => ({ id: k.id, name: k.name, groupName: k.groupName || '', type: k.type, splitAllowed: !!k.splitAllowed }));
        return json({ kategorien });
      }

      if (body.action === 'abgleich-liste') {
        if (!['verkauf', 'einkauf'].includes(body.art)) return json({ error: 'art muss verkauf oder einkauf sein.' }, 400);
        return json({ belege: await abgleichListe(env, body.art) });
      }

      if (body.action === 'payments') {
        const ids = Array.isArray(body.ids) ? body.ids : [];
        if (!ids.length || ids.length > 10 || !ids.every((id) => typeof id === 'string' && LEX_ID.test(id))) return json({ error: '1–10 gültige ids nötig.' }, 400);
        const zahlungen = [];
        const fehler = [];
        for (const [i, id] of ids.entries()) {
          if (i) await pause(env);
          try {
            const z = await lexofficeFetch(env, `/payments/${id}`);
            zahlungen.push({ id, paymentStatus: z?.paymentStatus || '', openAmount: z?.openAmount, paidDate: z?.paidDate || '', paymentItems: (z?.paymentItems || []).map((p) => ({ paymentItemType: p.paymentItemType, postingDate: p.postingDate, amount: p.amount })) });
          } catch (e) { fehler.push({ id, error: e.message }); }
        }
        return json({ zahlungen, fehler });
      }

      if (body.action === 'purchase-voucher-create') {
        const fehler = pruefeEinkaufsbeleg(body.voucher);
        if (fehler) return json({ error: fehler }, 400);
        const beleg = await lexofficeFetch(env, '/vouchers', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body.voucher, version: 0 }),
        });
        let dateiFehler = '';
        if (beleg?.id && body.fileBase64) {
          try {
            await uploadDateiZuBeleg(env, beleg.id, { bytes: base64ToBytes(body.fileBase64), mime: body.fileMime || 'application/pdf', fileName: body.fileName || 'beleg.pdf' });
          } catch (err) {
            dateiFehler = err.message || 'Datei konnte nicht angehängt werden.';
          }
        }
        return json({ voucherId: beleg?.id, dateiFehler });
      }

      return new Response(JSON.stringify({ error: `Unbekannte Aktion "${body.action}".` }), {
        status: 400, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message || 'Unbekannter Fehler' }), {
        status: 500, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
  },

  /**
   * Alle 15 Minuten (siehe wrangler.toml [triggers]): Bezahlt-Status-Rücksync
   * + Beleg-Pull, siehe Kopf-Kommentar. Läuft komplett unabhängig vom
   * Browser-Teil oben - OHNE FIREBASE_SERVICE_ACCOUNT_JSON-Secret übersprungen
   * (der reine Browser-Vermittler funktioniert dann trotzdem weiter normal).
   */
  async scheduled(event, env) {
    if (!env.FIREBASE_SERVICE_ACCOUNT_JSON || !env.LEXOFFICE_API_KEY) return;
    const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
    const accessToken = await getGoogleAccessToken(serviceAccount, 'https://www.googleapis.com/auth/datastore');
    const projectId = serviceAccount.project_id;
    const ctx = { accessToken, projectId };
    const fehler = [];

    try {
      await syncBezahltStatus(env, ctx);
    } catch (err) {
      fehler.push(`Bezahlt-Status-Rücksync: ${err.message || err}`);
    }

    try {
      await syncBelegPull(env, ctx, serviceAccount);
    } catch (err) {
      fehler.push(`Beleg-Pull: ${err.message || err}`);
    }

    if (fehler.length) {
      await meldeCronFehler(ctx, fehler);
    }
  },
};

// --- Bezahlt-Status-Rücksync (lexoffice -> Werkora, nur Status, siehe Kopf-Kommentar) ---

const RECHNUNG_OFFEN_STATUS = ['offen', 'teilbezahlt'];
const LEXOFFICE_BEZAHLT_STATUS = ['paid', 'paidoff'];

async function syncBezahltStatus(env, ctx) {
  const rechnungen = await firestoreList({ ...ctx, collection: 'rechnungen' });
  const kandidaten = rechnungen.filter((r) => r.lexofficeId && RECHNUNG_OFFEN_STATUS.includes(r.status));
  if (!kandidaten.length) return;
  const settingsDoc = await firestoreGet({ ...ctx, collection: 'einstellungen', id: 'global' });
  const konten = await firestoreList({ ...ctx, collection: 'konten' });
  for (const r of kandidaten) {
    let lexRechnung;
    try {
      lexRechnung = await lexofficeFetch(env, `/invoices/${r.lexofficeId}`);
    } catch {
      continue; // einzelner Abruf-Fehler soll nicht die übrigen Rechnungen blockieren
    }
    if (!LEXOFFICE_BEZAHLT_STATUS.includes(lexRechnung?.voucherStatus)) continue;
    const heute = new Date().toISOString().slice(0, 10);
    const aktualisiert = await firestoreUpdate({ ...ctx, collection: 'rechnungen', id: r.id, data: { status: 'bezahlt', bezahltAm: heute } });
    if (aktualisiert) {
      try {
        await syncBuchungFuerRechnung(ctx, { ...r, status: 'bezahlt', bezahltAm: heute }, konten, settingsDoc || {});
      } catch { /* Verbuchung ist ein Komfort-Feature, darf den Status-Sync nicht abbrechen */ }
    }
  }
}

// 1:1-Teilmenge aus cloudflare-worker-ki-buerokraft/worker.js (erzeugeBuchungenFuerRechnung/
// ersetzeAutomatischeBuchungen) - nur der Bezahlt-Fall wird hier gebraucht, da dieser Worker
// Rechnungen nie selbst anlegt/storniert.
function findKonto(konten, id, nummer) {
  return konten.find((k) => k.id === id) || (nummer ? konten.find((k) => k.nummer === nummer) : null) || null;
}

function effektiverSteuersatz(netto, steuer) {
  if (!netto) return 19;
  const satz = Math.round((steuer / netto) * 100);
  return satz === 7 ? 7 : 19;
}

function erzeugeBuchungenFuerRechnung(r, { konten, settings }) {
  const geldKontoId = r.zahlungsart === 'bar' ? settings.kontoKasseId : settings.kontoBankId;
  const geldKonto = findKonto(konten, geldKontoId, r.zahlungsart === 'bar' ? '1000' : '1200');
  if (!geldKonto) return [];
  const datum = r.bezahltAm || r.datum;
  const belegtext = `Rechnung ${r.nummer}`;
  const quelle = { typ: 'rechnung', id: r.id };
  const buchungen = [];
  const steuerfrei = r.steuerart && r.steuerart !== 'regel';
  const satz = effektiverSteuersatz(r.netto, r.steuer);
  const erloesKonto = steuerfrei
    ? findKonto(konten, 'konto-8125', '8125')
    : findKonto(konten, satz === 7 ? 'konto-8300' : 'konto-8400', satz === 7 ? '8300' : '8400');
  if (erloesKonto && r.netto) {
    buchungen.push({ id: crypto.randomUUID(), datum, text: belegtext, sollKontoId: geldKonto.id, habenKontoId: erloesKonto.id, betrag: Math.round(r.netto * 100) / 100, quelle, manuell: false, createdAt: new Date().toISOString() });
  }
  if (r.steuer) {
    const ustKonto = findKonto(konten, satz === 7 ? 'konto-1771' : 'konto-1776', satz === 7 ? '1771' : '1776');
    if (ustKonto) {
      buchungen.push({ id: crypto.randomUUID(), datum, text: `${belegtext} (USt.)`, sollKontoId: geldKonto.id, habenKontoId: ustKonto.id, betrag: Math.round(r.steuer * 100) / 100, quelle, manuell: false, createdAt: new Date().toISOString() });
    }
  }
  return buchungen;
}

async function syncBuchungFuerRechnung(ctx, rechnung, konten, settingsDoc) {
  const neueBuchungen = erzeugeBuchungenFuerRechnung(rechnung, { konten, settings: settingsDoc || {} });
  const alle = await firestoreList({ ...ctx, collection: 'buchungen' });
  const bestehende = alle.filter((b) => !b.manuell && b.quelle?.typ === 'rechnung' && b.quelle?.id === rechnung.id);
  for (const b of bestehende) await firestoreDelete({ ...ctx, collection: 'buchungen', id: b.id });
  for (const b of neueBuchungen) await firestoreCreate({ ...ctx, collection: 'buchungen', id: b.id, data: b });
}

// --- Beleg-Pull (lexoffice -> Werkora, siehe Kopf-Kommentar) ---

const AUSGABEN_KATEGORIEN_STANDARD = 'Sonstiges';

async function syncBelegPull(env, ctx, serviceAccount) {
  let liste;
  try {
    liste = await lexofficeFetch(env, '/voucherlist?voucherType=purchaseinvoice&page=0&size=50');
  } catch (err) {
    throw new Error(`Belegliste konnte nicht geladen werden: ${err.message || err}`);
  }
  const vouchers = liste?.content || [];
  if (!vouchers.length) return;

  const ausgaben = await firestoreList({ ...ctx, collection: 'ausgaben' });
  const bekannteVoucherIds = new Set(ausgaben.map((a) => a.lexofficeVoucherId).filter(Boolean));
  const neueVouchers = vouchers.filter((v) => v.id && !bekannteVoucherIds.has(v.id));
  if (!neueVouchers.length) return;

  const bucket = env.FIREBASE_STORAGE_BUCKET || `${serviceAccount.project_id}.firebasestorage.app`;

  for (const v of neueVouchers) {
    try {
      const vollerVoucher = await lexofficeFetch(env, `/vouchers/${v.id}`);
      const fileId = (vollerVoucher?.files || [])[0];
      const ausgabeId = crypto.randomUUID();
      let beleg = null;
      if (fileId) {
        const fileRes = await fetch(`${API_BASE}/files/${fileId}`, { headers: { Authorization: `Bearer ${env.LEXOFFICE_API_KEY}` } });
        if (fileRes.ok) {
          const bytes = new Uint8Array(await fileRes.arrayBuffer());
          const mime = fileRes.headers.get('Content-Type') || 'application/octet-stream';
          const hochgeladen = await storageUploadFileWithToken({ serviceAccount, bucket, path: `ausgaben/${ausgabeId}`, contentType: mime, bytes });
          beleg = { url: hochgeladen.url, path: hochgeladen.path, mime, size: bytes.length };
        }
      }
      const voucherItem = (vollerVoucher?.voucherItems || [])[0] || {};
      const brutto = Number(vollerVoucher?.totalGrossAmount ?? v.totalAmount) || 0;
      const steuer = Number(vollerVoucher?.totalTaxAmount) || 0;
      const steuersatz = Number(voucherItem.taxRatePercent) || 19;
      const ausgabe = {
        id: ausgabeId, datum: (v.voucherDate || '').slice(0, 10) || new Date().toISOString().slice(0, 10),
        kategorie: AUSGABEN_KATEGORIEN_STANDARD,
        beschreibung: `Automatisch aus lexoffice übernommen${v.voucherNumber ? ` (Beleg ${v.voucherNumber})` : ''} - bitte Kategorie/Lieferant prüfen.`,
        lieferant: v.contactName || '', betragNetto: Math.round((brutto - steuer) * 100) / 100, steuersatz, betragBrutto: brutto,
        bezahltMit: 'überweisung', beleg, projektId: '', kundeId: '', kalkKategorie: '', bezahlstatus: '', faelligAm: '', bezahltAm: '',
        istInvestition: false, lexofficeVoucherId: v.id,
      };
      await firestoreCreate({ ...ctx, collection: 'ausgaben', id: ausgabeId, data: ausgabe });
      bekannteVoucherIds.add(v.id);
    } catch {
      // Ein einzelner fehlerhafter Beleg soll den Abgleich der übrigen nicht abbrechen -
      // bleibt einfach unbekannt und wird beim nächsten Cron-Lauf erneut versucht.
    }
  }
}

/** Legt (wie ki-buerokraft's Gesundheitscheck) eine Aufgabe in Werkora an, damit Danny einen kaputten Cron-Abgleich bemerkt - höchstens eine pro Kalendertag, kein Spam. */
async function meldeCronFehler(ctx, fehlerListe) {
  const heute = new Date().toISOString().slice(0, 10);
  const healthId = `lexoffice-sync-fehler-${heute}`;
  try {
    const bereitsGemeldet = await firestoreGet({ ...ctx, collection: 'aufgaben', id: healthId });
    if (bereitsGemeldet) return;
    await firestoreCreate({
      ...ctx, collection: 'aufgaben', id: healthId,
      data: {
        id: healthId, titel: '⚠️ lexoffice-Abgleich fehlgeschlagen', prioritaet: 'mittel', status: 'offen',
        beschreibung: `Der automatische lexoffice-Abgleich (Bezahlt-Status/Belege) ist heute fehlgeschlagen:\n${fehlerListe.join('\n')}`,
        faelligAm: heute, kundeId: '', projektId: '', zugewiesenAn: '', createdAt: new Date().toISOString(), erledigtAm: '',
      },
    });
  } catch { /* Fehlermeldung ist selbst ein Komfort-Feature */ }
}

// --- Google-Service-Account-JWT-Flow + Firestore/Storage-REST-Helfer
// (1:1 aus cloudflare-worker-ki-buerokraft/worker.js bzw. cloudflare-worker/worker.js) ---

function base64UrlEncode(data) {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemPrivateKeyToBinary(pem) {
  const base64 = pem.replace('-----BEGIN PRIVATE KEY-----', '').replace('-----END PRIVATE KEY-----', '').replace(/\s+/g, '');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function getGoogleAccessToken(serviceAccount, scope) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims = { iss: serviceAccount.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 };
  const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(claims))}`;
  const cryptoKey = await crypto.subtle.importKey('pkcs8', pemPrivateKeyToBinary(serviceAccount.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, new TextEncoder().encode(signingInput));
  const jwt = `${signingInput}.${base64UrlEncode(signature)}`;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
  });
  if (!res.ok) throw new Error(`Google-OAuth-Fehler (${res.status}): ${(await res.text().catch(() => '')).slice(0, 300)}`);
  return (await res.json()).access_token;
}

function toFirestoreValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFirestoreValue) } };
  if (typeof v === 'object') return { mapValue: { fields: toFirestoreFields(v) } };
  return { stringValue: String(v) };
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    fields[k] = toFirestoreValue(val);
  }
  return fields;
}

function fromFirestoreValue(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFirestoreValue);
  if ('mapValue' in v) return fromFirestoreFields(v.mapValue.fields || {});
  if ('timestampValue' in v) return v.timestampValue;
  return null;
}

function fromFirestoreFields(fields) {
  const obj = {};
  for (const [k, v] of Object.entries(fields || {})) obj[k] = fromFirestoreValue(v);
  return obj;
}

function docToPlain(doc) {
  const id = (doc.name || '').split('/').pop();
  return { id, ...fromFirestoreFields(doc.fields) };
}

function firestoreBaseUrl(projectId, collection) {
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collection}`;
}

async function firestoreList({ accessToken, projectId, collection, pageSize = 300 }) {
  const url = `${firestoreBaseUrl(projectId, collection)}?pageSize=${pageSize}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error(`Firestore-Fehler (${res.status}) beim Auflisten von ${collection}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
  const data = await res.json();
  return (data.documents || []).map(docToPlain);
}

async function firestoreGet({ accessToken, projectId, collection, id }) {
  const url = `${firestoreBaseUrl(projectId, collection)}/${id}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore-Fehler (${res.status}) bei ${collection}/${id}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
  return docToPlain(await res.json());
}

async function firestoreCreate({ accessToken, projectId, collection, id, data }) {
  const url = `${firestoreBaseUrl(projectId, collection)}/${id}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ fields: toFirestoreFields(data) }),
  });
  if (!res.ok) throw new Error(`Firestore-Fehler (${res.status}) beim Anlegen von ${collection}/${id}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
  return docToPlain(await res.json());
}

async function firestoreUpdate({ accessToken, projectId, collection, id, data }) {
  const maskParams = Object.keys(data).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const url = `${firestoreBaseUrl(projectId, collection)}/${id}?${maskParams}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ fields: toFirestoreFields(data) }),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore-Fehler (${res.status}) beim Aktualisieren von ${collection}/${id}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
  return docToPlain(await res.json());
}

async function firestoreDelete({ accessToken, projectId, collection, id }) {
  const url = `${firestoreBaseUrl(projectId, collection)}/${id}`;
  const res = await fetch(url, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok && res.status !== 404) throw new Error(`Firestore-Fehler (${res.status}) beim Löschen von ${collection}/${id}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
}

/**
 * Lädt Rohbytes per Service-Account über die Google-Cloud-Storage-JSON-API
 * hoch (nicht die Firebase-SDK) und setzt anschließend die Firebase-eigene
 * "firebaseStorageDownloadTokens"-Metadata - nur damit funktioniert die
 * normale firebasestorage.googleapis.com-Download-URL, die die Verwaltung
 * (blobstore.js getDownloadURL) überall sonst nutzt.
 */
async function storageUploadFileWithToken({ serviceAccount, bucket, path, contentType, bytes }) {
  const accessToken = await getGoogleAccessToken(serviceAccount, 'https://www.googleapis.com/auth/devstorage.read_write');
  const uploadUrl = `https://storage.googleapis.com/upload/storage/v1/b/${bucket}/o?uploadType=media&name=${encodeURIComponent(path)}`;
  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': contentType },
    body: bytes,
  });
  if (!uploadRes.ok) throw new Error(`Storage-Upload-Fehler (${uploadRes.status}): ${(await uploadRes.text().catch(() => '')).slice(0, 300)}`);

  const downloadToken = crypto.randomUUID();
  const patchUrl = `https://storage.googleapis.com/storage/v1/b/${bucket}/o/${encodeURIComponent(path)}`;
  const patchRes = await fetch(patchUrl, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ metadata: { firebaseStorageDownloadTokens: downloadToken } }),
  });
  if (!patchRes.ok) throw new Error(`Storage-Metadata-Fehler (${patchRes.status}): ${(await patchRes.text().catch(() => '')).slice(0, 300)}`);

  return { url: `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media&token=${downloadToken}`, path };
}
