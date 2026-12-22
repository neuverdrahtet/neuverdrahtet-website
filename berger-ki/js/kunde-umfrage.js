// Kundenseite "Wie zufrieden waren Sie?": vier Kriterien mit 1–5 Sternen und
// Freitext, genau einmal. Ohne Anmeldung; der Schlüssel steht im #-Teil der
// Adresse und wird nie an einen Server geschickt. Den Link zu den
// öffentlichen Bewertungen (z. B. Google) sehen danach alle Kunden gleich –
// unabhängig davon, wie sie bewertet haben.
import { CONFIG } from './config.js';
import { umfrageLinks } from './links.js';
import { esc, toast, formularDaten } from './ui.js';
import { UMFRAGE_KRITERIEN, umfrageAntwort, istKritik } from './zufriedenheit.js';

const view = document.getElementById('view');
const token = decodeURIComponent(location.hash.replace(/^#/, ''));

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
      <div class="kunde-symbol">⭐</div>
      <h1 class="h1">Dieser Link ist nicht mehr gültig</h1>
      <p class="mute">Der Link ist abgelaufen, wurde zurückgezogen oder ist unvollständig.</p>
    </div>${fusszeile()}`;
}

const googleOk = (u) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };

function sterneFeld(k, label) {
  return `<fieldset class="sterne-feld" data-k="${k}">
    <legend>${esc(label)}</legend>
    <div class="sterne" role="radiogroup" aria-label="${esc(label)}">
      ${[5, 4, 3, 2, 1].map((n) => `<label class="stern" title="${n} von 5"><input type="radio" name="${k}" value="${n}" required aria-label="${n} von 5 Sternen"><span aria-hidden="true">★</span></label>`).join('')}
    </div>
  </fieldset>`;
}

async function zeige() {
  let link;
  try { link = await umfrageLinks.lies(token, { alsKunde: true }); } catch { link = null; }
  if (!link) { ungueltig(); return; }
  const b = link.betrieb || {};
  document.title = `Ihre Meinung – ${b.firmenname || ''}`;
  const logo = /^data:image\/(png|jpe?g|webp|svg\+xml);base64,/.test(b.logoDataUrl || '') ? `<img class="kunde-logo" src="${b.logoDataUrl}" alt="${esc(b.firmenname)}">` : `<div class="kunde-firma">${esc(b.firmenname)}</div>`;
  const google = googleOk(link.googleLink) ? link.googleLink : '';
  let inhalt;
  if (link.status === 'beantwortet') {
    const kritik = link.antwort ? istKritik(link.antwort) : false;
    inhalt = `<div class="zahl-status ok"><span>✓ Vielen Dank für Ihre Rückmeldung</span></div>
      <p class="text">${kritik
    ? `Es tut uns leid, dass nicht alles gepasst hat. ${esc(b.firmenname || 'Wir')} schaut sich Ihre Rückmeldung an und meldet sich bei Ihnen.`
    : `Schön, dass Sie zufrieden waren – das freut das ganze Team von ${esc(b.firmenname || 'uns')}.`}</p>
      ${google ? `<p class="mute">Wenn Sie möchten, können Sie Ihre Erfahrung auch öffentlich teilen. Das hilft anderen Kunden bei der Wahl eines Handwerksbetriebs.</p>
      <a class="btn sekundaer block" id="google" href="${esc(google)}" target="_blank" rel="noopener">Öffentliche Bewertung schreiben</a>` : ''}`;
  } else {
    inhalt = `<form id="uf" class="umfrage">
      ${UMFRAGE_KRITERIEN.map(([k, l]) => sterneFeld(k, l)).join('')}
      <fieldset class="sterne-feld">
        <legend>Würden Sie uns weiterempfehlen?</legend>
        <div class="segment" role="radiogroup" aria-label="Weiterempfehlen"><label><input type="radio" name="empfehlen" value="ja"><span>Ja</span></label><label><input type="radio" name="empfehlen" value="nein"><span>Eher nicht</span></label></div>
      </fieldset>
      <label class="feld"><span>Was können wir besser machen? (optional)</span><textarea name="text" rows="4" maxlength="2000" placeholder="Lob, Kritik, Anregungen …"></textarea></label>
      <label class="feld"><span>Ihr Name (optional)</span><input name="name" maxlength="100" value="${esc(link.kunde?.name || '')}" autocomplete="name"></label>
      <button class="btn block" type="submit">Absenden</button>
      <p class="mute klein">Ihre Antwort geht nur an ${esc(b.firmenname || 'den Betrieb')} und wird nicht veröffentlicht.</p>
    </form>`;
  }
  view.innerHTML = `
    <header class="kunde-kopf">${logo}</header>
    <h1 class="h1">Wie zufrieden waren Sie?</h1>
    ${link.projekt?.titel ? `<p class="text">Auftrag: ${esc(link.projekt.titel)}</p>` : ''}
    ${inhalt}
    ${b.telefon || b.email ? `<div class="chip-reihe" style="margin-top:18px">
      ${b.telefon ? `<a class="chip" href="tel:${esc(String(b.telefon).replace(/[^\d+]/g, ''))}">📞 ${esc(b.telefon)}</a>` : ''}
      ${b.email ? `<a class="chip" href="mailto:${esc(b.email)}">✉️ E-Mail</a>` : ''}
    </div>` : ''}
    ${fusszeile(b)}`;

  const form = view.querySelector('#uf');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(form);
    const knopf = form.querySelector('[type="submit"]');
    let antwort;
    try {
      antwort = umfrageAntwort({ ...d, empfehlen: d.empfehlen === 'ja' ? true : d.empfehlen === 'nein' ? false : undefined });
    } catch (err) { toast(err.message, 'fehler'); return; }
    if (!antwort.name) delete antwort.name;
    knopf.disabled = true;
    try {
      await umfrageLinks.antworte(token, 'beantwortet', antwort, { meldeUrl: link.meldeUrl });
    } catch (err) { knopf.disabled = false; toast(err.message, 'fehler'); return; }
    zeige();
  });
}

window.addEventListener('hashchange', () => location.reload());
zeige();
