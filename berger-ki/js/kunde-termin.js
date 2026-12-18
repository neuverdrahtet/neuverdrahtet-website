// Kundenseite "Termin wählen": der Betrieb schlägt Termine vor, der Kunde
// bucht einen davon oder meldet, dass keiner passt. Ohne Anmeldung; der
// Schlüssel steht im #-Teil der Adresse und wird nie an einen Server geschickt.
import { CONFIG } from './config.js';
import { terminLinks } from './links.js';
import { esc, toast, formularDaten } from './ui.js';
import { terminIcs } from './terminwahl.js';

const view = document.getElementById('view');
const token = decodeURIComponent(location.hash.replace(/^#/, ''));
const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const langDatum = (iso) => { const d = new Date(`${iso}T12:00:00Z`); return `${TAGE[d.getUTCDay()]}, ${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`; };
const zeit = (s) => `${s.von}${s.bis ? `–${s.bis}` : ''} Uhr`;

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
      <div class="kunde-symbol">📅</div>
      <h1 class="h1">Dieser Link ist nicht mehr gültig</h1>
      <p class="mute">Der Link ist abgelaufen, wurde zurückgezogen oder ist unvollständig. Bitte wenden Sie sich an den Betrieb, der Ihnen die Terminvorschläge geschickt hat.</p>
    </div>${fusszeile()}`;
}

function kalenderLaden(link, slot) {
  const ics = terminIcs({ slot, titel: link.art || 'Termin', ort: link.projekt?.ort || '', firma: link.betrieb?.firmenname || '' });
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `Termin_${slot.datum}.ics` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function zeige() {
  let link;
  try { link = await terminLinks.lies(token, { alsKunde: true }); } catch { link = null; }
  if (!link) { ungueltig(); return; }
  const b = link.betrieb || {};
  const slots = link.slots || [];
  const heute = new Date().toISOString().slice(0, 10);
  const kommende = slots.map((s, i) => ({ ...s, i })).filter((s) => s.datum > heute);
  document.title = `${link.art || 'Termin'} – ${b.firmenname || ''}`;
  const logo = /^data:image\/(png|jpe?g|webp|svg\+xml);base64,/.test(b.logoDataUrl || '') ? `<img class="kunde-logo" src="${b.logoDataUrl}" alt="${esc(b.firmenname)}">` : `<div class="kunde-firma">${esc(b.firmenname)}</div>`;
  const gewaehlt = link.status === 'gebucht' ? slots[link.antwort?.wahl] : null;
  let inhalt;
  if (gewaehlt) {
    inhalt = `<div class="zahl-status ok"><span>✓ Termin gebucht</span><b>${esc(langDatum(gewaehlt.datum))}, ${esc(zeit(gewaehlt))}</b></div>
      <p class="mute">Vielen Dank! ${esc(b.firmenname || 'Wir')} hat Ihren Termin erhalten. Falls etwas dazwischenkommt, rufen Sie bitte kurz an.</p>
      <button type="button" class="btn sekundaer block" id="ics">📅 In meinen Kalender eintragen</button>`;
  } else if (link.status === 'abgelehnt') {
    inhalt = `<div class="zahl-status"><span>Kein Termin gewählt</span><b>Danke für Ihre Rückmeldung</b></div>
      <p class="mute">${esc(b.firmenname || 'Wir')} meldet sich mit neuen Vorschlägen bei Ihnen.</p>`;
  } else if (!kommende.length) {
    inhalt = '<div class="zahl-status warn"><span>Die vorgeschlagenen Termine sind vorbei</span><b>Bitte rufen Sie uns kurz an</b></div>';
  } else {
    inhalt = `<form id="tw">
      <div class="label"><span>Bitte wählen Sie einen Termin</span></div>
      <div class="slot-liste">${kommende.map((s, n) => `
        <label class="slot"><input type="radio" name="wahl" value="${s.i}" required>
          <span><b>${esc(langDatum(s.datum))}</b><span class="mute">${esc(zeit(s))}</span></span></label>`).join('')}</div>
      <label class="feld" style="margin-top:14px"><span>Ihr Name</span><input name="name" maxlength="100" required value="${esc(link.kunde?.name || '')}" autocomplete="name"></label>
      <label class="feld"><span>Telefon für Rückfragen</span><input name="telefon" type="tel" maxlength="40" value="${esc(link.kunde?.telefon || '')}" autocomplete="tel"></label>
      <label class="feld"><span>Hinweis (optional)</span><textarea name="notiz" rows="2" maxlength="1000" placeholder="z. B. bitte vorher anrufen, Zugang über den Hof"></textarea></label>
      <button class="btn block" type="submit">✓ Termin verbindlich buchen</button>
      <button class="btn sekundaer block" type="button" id="keiner" style="margin-top:8px">Keiner passt</button>
    </form>`;
  }
  view.innerHTML = `
    <header class="kunde-kopf">${logo}</header>
    ${link.kunde?.name ? `<p class="mute" style="margin-bottom:2px">Für ${esc(link.kunde.name)}</p>` : ''}
    <h1 class="h1">${esc(link.art || 'Termin')} – Termin wählen</h1>
    ${link.projekt?.titel ? `<p class="text">${esc(link.projekt.titel)}</p>` : ''}
    ${link.projekt?.ort ? `<p class="text">📍 ${esc(link.projekt.ort)}</p>` : ''}
    ${link.notiz ? `<p class="text" style="white-space:pre-line">${esc(link.notiz)}</p>` : ''}
    ${inhalt}
    ${b.telefon || b.email ? `<div class="chip-reihe" style="margin-top:18px">
      ${b.telefon ? `<a class="chip" href="tel:${esc(String(b.telefon).replace(/[^\d+]/g, ''))}">📞 ${esc(b.telefon)}</a>` : ''}
      ${b.email ? `<a class="chip" href="mailto:${esc(b.email)}?subject=${encodeURIComponent(link.art || 'Termin')}">✉️ E-Mail</a>` : ''}
    </div>` : ''}
    ${fusszeile(b)}`;

  view.querySelector('#ics')?.addEventListener('click', () => kalenderLaden(link, gewaehlt));
  const form = view.querySelector('#tw');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(form);
    const knopf = form.querySelector('[type="submit"]');
    knopf.disabled = true;
    try {
      await terminLinks.antworte(token, 'gebucht', { wahl: Number(d.wahl), name: String(d.name || '').trim().slice(0, 100), telefon: String(d.telefon || '').trim().slice(0, 40), notiz: String(d.notiz || '').trim().slice(0, 1000) }, { meldeUrl: link.meldeUrl });
      toast('Vielen Dank – Ihr Termin ist gebucht.', 'ok');
    } catch (err) { knopf.disabled = false; toast(err.message, 'fehler'); return; }
    zeige();
  });
  view.querySelector('#keiner')?.addEventListener('click', async () => {
    const d = formularDaten(form);
    const notiz = String(d.notiz || '').trim();
    if (!notiz && !confirm('Keiner der Termine passt? Tipp: Schreiben Sie unter „Hinweis“, wann es Ihnen passt.')) return;
    try {
      await terminLinks.antworte(token, 'abgelehnt', { name: String(d.name || '').trim().slice(0, 100), telefon: String(d.telefon || '').trim().slice(0, 40), notiz: notiz.slice(0, 1000) }, { meldeUrl: link.meldeUrl });
      toast('Danke für Ihre Rückmeldung.', 'ok');
    } catch (err) { toast(err.message, 'fehler'); return; }
    zeige();
  });
}

window.addEventListener('hashchange', () => location.reload());
zeige();
