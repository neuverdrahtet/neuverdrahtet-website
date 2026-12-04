import { getSettings } from './db.js';

// lexoffice (Lexware Office): läuft NICHT mehr als direkter Browser-Aufruf
// gegen die lexoffice/Lexware-API - die lehnt Anfragen aus dem Browser
// grundsätzlich ab (CORS, kein "Access-Control-Allow-Origin"-Header), ein
// direkter fetch() schlägt deshalb immer mit "Failed to fetch" fehl, egal
// wie Host/API-Key aussehen (gefunden Dezember 2026, nachdem die reine
// Host-Umstellung von api.lexoffice.io auf api.lexware.io das eigentliche
// Problem nicht behoben hatte). Stattdessen läuft alles über den eigenen
// Cloudflare Worker cloudflare-worker-lexoffice/ (gleiches Muster wie
// qonto.js/cloudflare-worker-qonto-sync/) - der hält den lexoffice-API-Key
// server-seitig und ist damit auch gleich sicherer (vorher lag der Key in
// den Browser-Einstellungen, auslesbar über die Entwicklertools).
async function workerFetch(action, params = {}) {
  const settings = await getSettings();
  if (!settings.lexofficeWorkerUrl) {
    throw new Error('Bitte zuerst in den Einstellungen die lexoffice-Worker-URL und das App-Secret hinterlegen.');
  }
  const res = await fetch(settings.lexofficeWorkerUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-App-Secret': settings.lexofficeAppSecret || '',
    },
    body: JSON.stringify({ action, ...params }),
  });
  let data;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new Error(data?.error || `Fehler (${res.status})`);
  }
  return data;
}

/** Wandelt einen Blob in eine Base64-Zeichenkette um (für den JSON-Transport zum Worker - der macht daraus den eigentlichen multipart/form-data-Upload an lexoffice). */
async function blobToBase64(blob) {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  return btoa(binary);
}

export async function isConfigured() {
  const settings = await getSettings();
  return !!(settings.lexofficeWorkerUrl && settings.lexofficeAppSecret);
}

/** Leichter Testaufruf für den "Verbindung testen"-Button in den Einstellungen. */
export async function testConnection() {
  return workerFetch('profile');
}

/** Lädt alle Artikel (Material/Leistungen mit Preisen) aus lexoffice. */
export async function fetchArtikel() {
  const data = await workerFetch('articles');
  return data.artikel || [];
}

/** Sucht Kontakte in lexoffice per Name (für den Kunden-Abgleich beim Rechnungsentwurf). */
export async function searchContacts(name) {
  const data = await workerFetch('contacts', { name });
  return data.contacts || [];
}

/**
 * Erstellt einen Rechnungsentwurf (nicht finalisiert/versendet) in lexoffice.
 * lineItems: [{ type: 'material', id: lexofficeArtikelId, quantity, unitName }]
 *   oder [{ type: 'text', name, description }] für reine Hinweiszeilen.
 * Preise werden NICHT mitgeschickt - bei type "material" zieht lexoffice den
 * Preis automatisch aus dem eigenen Artikelstamm.
 */
export async function createInvoiceDraft({ contactId, lineItems, remark }) {
  return workerFetch('invoice-draft', { contactId, lineItems, remark });
}

/**
 * Legt einen Beleg (Blob, max. 5 MB - lexoffice-Limit für Beleg-Dateien) als
 * Einkaufs-Beleg ("purchaseinvoice"-Voucher, ohne Kontakt-Verknüpfung) in
 * lexoffice an - Gegenstück zur manuellen Belegerfassung in lexoffice
 * selbst, hier automatisch ausgelöst (siehe ausgaben.js). Gibt die
 * lexoffice-Voucher-ID zurück (wird in Werkora an der Ausgabe gespeichert,
 * um eine doppelte Übertragung desselben Belegs zu verhindern).
 */
export async function createExpenseVoucher({ blob, mime, totalGrossAmount, totalTaxAmount, taxRatePercent, voucherDate, remark }) {
  const fileBase64 = await blobToBase64(blob);
  const data = await workerFetch('voucher-create', {
    fileBase64, fileMime: mime, totalGrossAmount, totalTaxAmount, taxRatePercent, voucherDate, remark,
  });
  return data.voucherId;
}
