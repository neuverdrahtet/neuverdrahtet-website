// Kundenseite "Rechnung online bezahlen": Betrag, Bankverbindung mit
// QR-Code (GiroCode), PayPal.me und - wenn der Betrieb Stripe verbunden
// hat - Karte, Apple Pay, Google Pay, Klarna … Ohne Anmeldung; der Schlüssel
// steht im #-Teil der Adresse. "Bezahlt" setzt nur der KI-Server nach
// Rückfrage bei Stripe.
import { CONFIG, DEMO_MODUS } from './config.js';
import { rechnungLinks } from './links.js';
import { esc, toast } from './ui.js';
import { epcText, qrMatrix } from './girocode.js';
import { paypalUrl, ibanLesbar } from './zahllink.js';

const view = document.getElementById('view');
const MERK = 'kk-rechnung-token';
const params = new URLSearchParams(location.search);
// Rücksprung von Stripe: falls der #-Teil unterwegs verloren ging, den gemerkten Schlüssel nehmen
let token = decodeURIComponent(location.hash.replace(/^#/, ''));
if (!token && params.get('zahlung')) { try { token = sessionStorage.getItem(MERK) || ''; } catch { /* privat */ } }
const euro = (n) => (Number(n) || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const datum = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

function fusszeile(b = {}) {
  const rechtliches = [
    CONFIG.impressumUrl ? `<a href="${esc(CONFIG.impressumUrl)}" rel="noopener">Impressum</a>` : '',
    CONFIG.datenschutzUrl ? `<a href="${esc(CONFIG.datenschutzUrl)}" rel="noopener">Datenschutz</a>` : '',
  ].filter(Boolean).join(' · ');
  return `<p class="mute klein kunde-fuss">${esc([b.firmenname, b.strasse, [b.plz, b.ort].filter(Boolean).join(' ')].filter(Boolean).join(' · '))}${rechtliches ? `<br>${rechtliches}` : ''}</p>`;
}

function ungueltig() {
  document.title = 'Link nicht mehr gültig';
  view.innerHTML = `
    <div class="kunde-leer">
      <div class="kunde-symbol">🧾</div>
      <h1 class="h1">Dieser Link ist nicht mehr gültig</h1>
      <p class="mute">Der Link ist abgelaufen, wurde zurückgezogen oder ist unvollständig. Bitte wenden Sie sich an den Betrieb, der Ihnen die Rechnung geschickt hat.</p>
    </div>${fusszeile()}`;
}

/** QR-Code als SVG (dunkle Module als ein Pfad). */
function qrSvg(text) {
  const { groesse, dunkel } = qrMatrix(text);
  const rand = 4;
  let pfad = '';
  for (let r = 0; r < groesse; r++) for (let c = 0; c < groesse; c++) if (dunkel(r, c)) pfad += `M${c + rand} ${r + rand}h1v1h-1z`;
  const g = groesse + 2 * rand;
  return `<svg class="kunde-qr" viewBox="0 0 ${g} ${g}" role="img" aria-label="GiroCode zum Bezahlen" shape-rendering="crispEdges"><rect width="${g}" height="${g}" fill="#fff"/><path d="${pfad}" fill="#000"/></svg>`;
}

/** Adresse des KI-Servers nur als https (lokal: http://localhost zum Testen). */
function zahlUrl(link, pfad) {
  try {
    const u = new URL(`${link.zahlUrl}/${pfad}`);
    if (u.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(u.hostname)) return u.href;
  } catch { /* ungültig */ }
  return '';
}

async function post(url, body) {
  let r;
  try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('Keine Verbindung. Bitte Internet prüfen und erneut versuchen.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || `Fehler (${r.status})`), { status: r.status });
  return d;
}

const warte = (ms) => new Promise((r) => setTimeout(r, ms));

/** Nach dem Rücksprung von Stripe ein paar Mal nachsehen, bis "bezahlt" da ist. */
async function pruefeZahlung(link) {
  const url = zahlUrl(link, 'pruefen');
  if (!url) return 'offen';
  let st = 'offen';
  for (let i = 0; i < 6; i++) {
    try { st = (await post(url, { token })).status; } catch { st = 'offen'; }
    if (st === 'bezahlt' || st === 'wartet') return st;
    await warte(1500 + i * 1000);
  }
  return st;
}

async function zeige({ zurueck = params.get('zahlung') === 'ok' } = {}) {
  let link;
  try { link = await rechnungLinks.lies(token, { alsKunde: true }); } catch { link = null; }
  if (!link) { ungueltig(); return; }
  const b = link.betrieb || {};
  const bel = link.beleg || {};
  const z = link.zahlarten || {};
  document.title = `${bel.titel || 'Rechnung'} ${bel.nummer || ''} – ${b.firmenname || ''}`;
  const logo = /^data:image\/(png|jpe?g|webp|svg\+xml);base64,/.test(b.logoDataUrl || '') ? `<img class="kunde-logo" src="${b.logoDataUrl}" alt="${esc(b.firmenname)}">` : `<div class="kunde-firma">${esc(b.firmenname)}</div>`;
  const kopf = `
    <header class="kunde-kopf">${logo}</header>
    ${link.kunde?.name ? `<p class="mute" style="margin-bottom:2px">Für ${esc(link.kunde.name)}</p>` : ''}
    <h1 class="h1">${esc(bel.titel || 'Rechnung')} ${esc(bel.nummer || '')}</h1>
    ${link.projekt?.titel ? `<p class="text">${esc(link.projekt.titel)}</p>` : ''}
    <p class="mute klein">${bel.datum ? `vom ${esc(datum(bel.datum))}` : ''}${bel.faelligAm ? ` · fällig am ${esc(datum(bel.faelligAm))}` : ''}</p>`;
  const kontakt = b.telefon || b.email ? `<div class="chip-reihe" style="margin-top:18px">
      ${b.telefon ? `<a class="chip" href="tel:${esc(String(b.telefon).replace(/[^\d+]/g, ''))}">📞 ${esc(b.telefon)}</a>` : ''}
      ${b.email ? `<a class="chip" href="mailto:${esc(b.email)}?subject=${encodeURIComponent(`${bel.titel || 'Rechnung'} ${bel.nummer || ''}`)}">✉️ E-Mail</a>` : ''}
    </div>` : '';

  if (link.status === 'bezahlt') {
    const zg = link.zahlung || {};
    view.innerHTML = `${kopf}
      <div class="zahl-status ok"><span>✓ Bezahlt – vielen Dank!</span><b>${esc(euro(zg.betrag || bel.betrag))}</b></div>
      <p class="mute">Ihre Zahlung${zg.art ? ` per ${esc(zg.art)}` : ''}${zg.am ? ` vom ${esc(datum(zg.am))}` : ''} ist bei ${esc(b.firmenname || 'uns')} eingegangen. Eine Quittung schickt Ihnen der Zahlungsdienst per E-Mail.</p>
      ${kontakt}${fusszeile(b)}`;
    return;
  }
  if (zurueck && z.karte) {
    view.innerHTML = `${kopf}<div class="zahl-status"><span>Zahlung wird geprüft …</span><b>${esc(euro(bel.betrag))}</b></div><div class="laden"><div class="spinner"></div></div>${fusszeile(b)}`;
    const st = await pruefeZahlung(link);
    history.replaceState(null, '', `${location.pathname}#${token}`);
    if (st === 'bezahlt') { zeige({ zurueck: false }); return; }
    if (st === 'wartet') {
      view.innerHTML = `${kopf}
        <div class="zahl-status ok"><span>✓ Zahlung veranlasst</span><b>${esc(euro(bel.betrag))}</b></div>
        <p class="mute">Ihre Zahlung wird noch bearbeitet (z. B. bei Lastschrift einige Tage). Sie müssen nichts weiter tun.</p>${kontakt}${fusszeile(b)}`;
      return;
    }
    toast('Die Zahlung ist noch nicht bestätigt. Falls Sie bezahlt haben, aktualisiert sich die Seite in Kürze.');
  }

  const abgelaufen = !(String(link.ablaufAm) > new Date().toISOString());
  const pp = z.paypal ? paypalUrl(z.paypal, bel.betrag) : '';
  const u = link.ueberweisung;
  const epc = u ? epcText({ name: u.empfaenger, iban: u.iban, bic: u.bic, betrag: bel.betrag, zweck: u.zweck }) : null;
  const kopierZeile = (label, wert, id) => `<div class="kunde-bank-zeile"><span class="mute klein">${label}</span><b>${esc(wert)}</b>${id ? `<button type="button" class="btn sekundaer klein" data-kopie="${esc(id)}">Kopieren</button>` : ''}</div>`;
  view.innerHTML = `${kopf}
    <div class="zahl-status"><span>Zu zahlen</span><b class="kunde-betrag">${esc(euro(bel.betrag))}</b></div>
    ${abgelaufen ? '<p class="zahl-status warn"><span>Dieser Link ist abgelaufen – bitte überweisen Sie oder fragen Sie nach einem neuen Link.</span></p>' : ''}
    <div class="stack">
      ${z.karte && !abgelaufen ? `<button type="button" class="btn block" id="online">💳 Jetzt online bezahlen</button>
        <p class="mute klein" style="margin-top:-4px;text-align:center">Karte, Apple Pay, Google Pay und weitere – sicher über Stripe</p>` : ''}
      ${pp ? `<a class="btn ${z.karte ? 'sekundaer' : ''} block" id="paypal" href="${esc(pp)}" target="_blank" rel="noopener">Mit PayPal bezahlen</a>
        <p class="mute klein" style="margin-top:-4px;text-align:center">Bitte bei PayPal als Mitteilung „${esc(bel.nummer || '')}“ angeben.</p>` : ''}
    </div>
    ${u ? `<div class="label" style="margin-top:18px">Per Überweisung</div>
      <div class="karte kunde-bank">
        ${kopierZeile('Empfänger', u.empfaenger)}
        ${kopierZeile('IBAN', ibanLesbar(u.iban), u.iban)}
        ${u.bic ? kopierZeile('BIC', u.bic) : ''}${u.bank ? kopierZeile('Bank', u.bank) : ''}
        ${kopierZeile('Betrag', euro(bel.betrag))}
        ${kopierZeile('Verwendungszweck', u.zweck, u.zweck)}
        ${epc?.text ? `<div class="kunde-qr-box">${qrSvg(epc.text)}<p class="mute klein">GiroCode: mit der Banking-App scannen – alles ist dann ausgefüllt.</p></div>` : ''}
      </div>` : ''}
    ${kontakt}${fusszeile(b)}`;

  view.querySelectorAll('[data-kopie]').forEach((btn) => btn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(btn.dataset.kopie); toast('Kopiert', 'ok'); } catch { toast('Kopieren nicht möglich – bitte markieren und kopieren.'); }
  }));
  view.querySelector('#online')?.addEventListener('click', async (e) => {
    const knopf = e.currentTarget;
    if (DEMO_MODUS) { toast('Im Demo-Modus gibt es keine echte Zahlung.'); return; }
    const url = zahlUrl(link, 'checkout');
    if (!url) { toast('Online-Zahlung ist gerade nicht möglich. Bitte überweisen Sie.', 'fehler'); return; }
    knopf.disabled = true;
    knopf.textContent = 'Einen Moment …';
    try {
      const d = await post(url, { token });
      try { sessionStorage.setItem(MERK, token); } catch { /* privat */ }
      if (!/^https:\/\//.test(d.url || '') && !/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(d.url || '')) throw new Error('Ungültige Antwort.');
      location.href = d.url;
    } catch (err) {
      knopf.disabled = false;
      knopf.textContent = '💳 Jetzt online bezahlen';
      toast(err.message, 'fehler');
      if (err.status === 409) zeige({ zurueck: false });
    }
  });
}

window.addEventListener('hashchange', () => location.reload());
// Zurück aus dem Stripe-Fenster über die Zurück-Taste: Knopf wieder freigeben
window.addEventListener('pageshow', (e) => { if (e.persisted) zeige({ zurueck: false }); });
zeige();
