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
