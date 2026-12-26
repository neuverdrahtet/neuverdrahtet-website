// Kundenportal: der Kunde sieht über einen Link (portal.html#<token>) alle
// seine Aufträge mit Angeboten, Rechnungen (mit Bezahllink), Terminen und
// PDFs und kann dem Betrieb eine Nachricht schreiben. Ohne Anmeldung; den
// Stand schreibt nur der Betrieb (siehe firestore.rules).
import { CONFIG } from './config.js';
import { portale } from './links.js';
import { esc, toast } from './ui.js';
import { portalNachricht } from './portal.js';
import { terminwunschText, slotsNachTag } from './terminbuchung.js';

const view = document.getElementById('view');
const token = decodeURIComponent(location.hash.replace(/^#/, ''));
const euro = (n) => (Number(n) || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const datum = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');
const WOCHENTAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const tag = (iso) => `${WOCHENTAGE[new Date(`${iso}T12:00:00`).getDay()]}, ${datum(iso)}`;
/** Nur Links auf Seiten neben dem Portal (Angebot, Rechnung, Termin) über https bzw. lokal. */
const sicher = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(u.hostname) ? u.href : '';
  } catch { return ''; }
};
const ZUSTAND = { offen: ['offen', 'warn'], bezahlt: ['bezahlt', 'ok'], storniert: ['storniert', 'grau'], storno: ['', ''], gutschrift: ['', ''] };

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
      <div class="kunde-symbol">🔒</div>
      <h1 class="h1">Dieser Link ist nicht mehr gültig</h1>
      <p class="mute">Der Link ist abgelaufen, wurde zurückgezogen oder ist unvollständig. Bitte wenden Sie sich an den Betrieb, der Ihnen den Link geschickt hat.</p>
    </div>${fusszeile()}`;
}

function belegZeile(b) {
  const [text, farbe] = ZUSTAND[b.zustand] || ['', ''];
  const marke = b.ueberfaellig ? '<span class="marke rot">überfällig</span>' : text ? `<span class="marke ${farbe}">${text}</span>` : '';
  const zahl = sicher(b.zahlUrl);
  return `<div class="zeile portal-beleg">
    <span class="zeile-main">
      <span class="zeile-titel">${esc(b.titel)} ${esc(b.nummer)}</span>
      <span class="zeile-sub">${esc(datum(b.datum))}${b.zustand === 'offen' && b.faelligAm ? ` · fällig am ${esc(datum(b.faelligAm))}` : ''}</span>
      <span class="chip-reihe portal-aktionen">
        ${b.datei ? `<button type="button" class="chip" data-datei="${esc(b.datei)}">📄 PDF</button>` : ''}
        ${zahl ? `<a class="chip portal-zahlen" href="${esc(zahl)}" target="_blank" rel="noopener">💳 Bezahlen</a>` : ''}
      </span>
    </span>
    <span class="beleg-rechts"><span>${esc(euro(b.betrag))}</span>${marke}</span>
  </div>`;
}

function projektKarte(p) {
  const a = p.angebot;
  const angebotUrl = a ? sicher(a.url) : '';
  const terminUrl = sicher(p.terminUrl);
  return `<section class="portal-projekt">
    <h2 class="h2">${esc(p.titel)}</h2>
    <p class="mute klein" style="margin-top:-6px">${esc([p.status, p.ort].filter(Boolean).join(' · '))}</p>
    <div class="karte">
      ${a ? `<div class="zeile portal-beleg">
        <span class="zeile-main">
          <span class="zeile-titel">Angebot ${esc(a.nummer)}</span>
          <span class="zeile-sub">${esc(datum(a.datum))}${!a.angenommen && a.gueltigBis ? ` · gültig bis ${esc(datum(a.gueltigBis))}` : ''}</span>
          <span class="chip-reihe portal-aktionen">
            ${a.datei ? `<button type="button" class="chip" data-datei="${esc(a.datei)}">📄 PDF</button>` : ''}
            ${angebotUrl && !a.angenommen ? `<a class="chip portal-zahlen" href="${esc(angebotUrl)}" target="_blank" rel="noopener">✍ Ansehen und annehmen</a>` : ''}
          </span>
        </span>
        <span class="beleg-rechts"><span>${esc(euro(a.betrag))}</span>${a.angenommen ? '<span class="marke ok">angenommen</span>' : ''}</span>
      </div>` : ''}
      ${p.belege.map(belegZeile).join('')}
      ${p.fotobericht ? `<div class="zeile portal-beleg"><span class="aufgabe-icon" aria-hidden="true">📸</span><span class="zeile-main"><span class="zeile-titel">Vorher/Nachher-Fotobericht</span>
        <span class="zeile-sub">${esc(datum(p.fotobericht.datum))}${p.fotobericht.anzahl ? ` · ${p.fotobericht.anzahl} Fotos` : ''}</span>
        ${p.fotobericht.datei ? `<span class="chip-reihe portal-aktionen"><button type="button" class="chip" data-datei="${esc(p.fotobericht.datei)}">📄 PDF</button></span>` : ''}</span></div>` : ''}
      ${p.termine.map((t) => `<div class="zeile"><span class="aufgabe-icon" aria-hidden="true">📅</span><span class="zeile-main"><span class="zeile-titel">${esc(t.titel)}</span><span class="zeile-sub">${esc(tag(t.datum))}${t.von ? `, ${esc(t.von)}${t.bis ? `–${esc(t.bis)}` : ''} Uhr` : ''}</span></span></div>`).join('')}
      ${terminUrl ? `<a class="zeile" href="${esc(terminUrl)}" target="_blank" rel="noopener"><span class="aufgabe-icon" aria-hidden="true">🗓</span><span class="zeile-main"><span class="zeile-titel">Termin auswählen</span><span class="zeile-sub">Wir haben Ihnen Terminvorschläge geschickt</span></span><span class="pfeil">›</span></a>` : ''}
    </div>
  </section>`;
}

async function zeigePdf(id, knopf) {
  knopf.disabled = true;
  // Fenster sofort öffnen (sonst blockiert der Browser es nach dem Laden)
  const fenster = window.open('', '_blank');
  try {
    const d = await portale.dateiLies(token, id);
    if (!d?.inhalt || !/^data:application\/pdf;base64,/.test(d.inhalt)) throw new Error('Das Dokument ist gerade nicht verfügbar.');
    const bytes = Uint8Array.from(atob(d.inhalt.split(',')[1]), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    if (fenster) fenster.location.href = url;
    else { const a = document.createElement('a'); a.href = url; a.download = d.name || `${id}.pdf`; a.click(); }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (err) {
    fenster?.close();
    toast(err.message, 'fehler');
  } finally { knopf.disabled = false; }
}

/** Kundendienst-Termin online buchen (freie Fenster vom Betrieb). */
function buchungHtml(pt) {
  const slots = pt.buchung?.slots || [];
  if (!slots.length) return '';
  let i = 0;
  const gruppen = slotsNachTag(slots).map((g) => `<optgroup label="${esc(tag(g.datum))}">${g.slots.map((x) => `<option value="${i++}">${esc(tag(x.datum))}, ${esc(x.von)}–${esc(x.bis)} Uhr</option>`).join('')}</optgroup>`).join('');
  return `<h2 class="h2" style="margin-top:28px">📅 Kundendienst-Termin buchen</h2>
    <form id="buchung" class="karte" style="padding:12px 14px">
      ${pt.buchung.hinweis ? `<p class="mute klein" style="margin-top:0">${esc(pt.buchung.hinweis)}</p>` : ''}
      <label class="feld"><span>Wunschtermin</span><select name="slot" required>${gruppen}</select></label>
      <label class="feld"><span>Was ist das Problem?</span><textarea name="anliegen" rows="3" required minlength="3" maxlength="1500" placeholder="z. B. Sicherung fliegt raus, Steckdose ohne Strom, Wallbox prüfen"></textarea></label>
      <div class="reihe"><label class="feld"><span>Ihr Name</span><input name="name" required maxlength="100" autocomplete="name" value="${esc(pt.kunde?.name || '')}"></label>
      <label class="feld"><span>Telefon für Rückfragen</span><input name="telefon" required maxlength="40" type="tel" autocomplete="tel"></label></div>
      <button type="submit" class="btn block">Termin anfragen</button>
      <p class="mute klein" style="margin-bottom:0">Der Termin ist verbindlich, sobald wir ihn bestätigt haben.</p>
    </form>`;
}

async function zeige() {
  let pt;
  try { pt = await portale.lies(token, { alsKunde: true }); } catch { pt = null; }
  if (!pt) { ungueltig(); return; }
  const b = pt.betrieb || {};
  const projekte = pt.projekte || [];
  document.title = `Kundenportal – ${b.firmenname || ''}`;
  const logo = /^data:image\/(png|jpe?g|webp|svg\+xml);base64,/.test(b.logoDataUrl || '') ? `<img class="kunde-logo" src="${b.logoDataUrl}" alt="${esc(b.firmenname)}">` : `<div class="kunde-firma">${esc(b.firmenname)}</div>`;
  const termine = projekte.flatMap((p) => p.termine.map((t) => ({ ...t, projekt: p.titel }))).sort((x, y) => `${x.datum}${x.von}`.localeCompare(`${y.datum}${y.von}`));
  view.innerHTML = `
    <header class="kunde-kopf">${logo}</header>
    <p class="mute" style="margin-bottom:2px">Kundenportal${pt.kunde?.kundennummer ? ` · Kunden-Nr. ${esc(pt.kunde.kundennummer)}` : ''}</p>
    <h1 class="h1">${esc(pt.kunde?.name ? `Hallo ${pt.kunde.name}` : 'Ihre Aufträge')}</h1>
    <p class="mute klein">Stand: ${esc(datum(String(pt.aktualisiertAm || '').slice(0, 10)))}</p>
    ${pt.offen > 0 ? `<div class="zahl-status warn"><span>Offen</span><b class="kunde-betrag">${esc(euro(pt.offen))}</b></div>` : ''}
    ${termine.length ? `<div class="label" style="margin-top:14px">Nächster Termin</div>
      <div class="karte"><div class="zeile"><span class="aufgabe-icon" aria-hidden="true">📅</span><span class="zeile-main"><span class="zeile-titel">${esc(tag(termine[0].datum))}${termine[0].von ? `, ${esc(termine[0].von)} Uhr` : ''}</span><span class="zeile-sub">${esc([termine[0].titel, termine[0].projekt].filter(Boolean).join(' · '))}</span></span></div></div>` : ''}
    ${projekte.length ? projekte.map(projektKarte).join('') : '<p class="mute" style="margin-top:18px">Zurzeit liegen keine Angebote oder Rechnungen vor.</p>'}

    ${buchungHtml(pt)}
    ${pt.empfehlung?.code ? `<div class="karte kunde-empfehlung" style="padding:12px 14px;margin-top:20px"><b>🤝 Empfehlen Sie uns weiter</b><p class="klein">${esc(pt.empfehlung.text)}</p><p>Ihr Empfehlungscode: <b class="emp-code">${esc(pt.empfehlung.code)}</b></p></div>` : ''}

    <h2 class="h2" style="margin-top:28px">Nachricht an ${esc(b.firmenname || 'uns')}</h2>
    <form id="nachricht" class="karte" style="padding:12px 14px">
      <label class="feld"><span>Ihr Name</span><input name="name" required maxlength="100" autocomplete="name" value="${esc(pt.kunde?.name || '')}"></label>
      <label class="feld"><span>Telefon für Rückruf (freiwillig)</span><input name="telefon" maxlength="40" type="tel" autocomplete="tel"></label>
      ${projekte.length > 1 ? `<label class="feld"><span>Zu welchem Auftrag?</span><select name="projektId"><option value="">Allgemein</option>${projekte.map((p) => `<option value="${esc(p.id)}">${esc(p.titel)}</option>`).join('')}</select></label>` : ''}
      <label class="feld"><span>Nachricht</span><textarea name="text" rows="4" required minlength="3" maxlength="2000" placeholder="z. B. Frage zur Rechnung, Terminwunsch, Rückruf"></textarea></label>
      <button type="submit" class="btn block">Nachricht senden</button>
    </form>
    ${b.telefon || b.email ? `<div class="chip-reihe" style="margin-top:14px">
      ${b.telefon ? `<a class="chip" href="tel:${esc(String(b.telefon).replace(/[^\d+]/g, ''))}">📞 ${esc(b.telefon)}</a>` : ''}
      ${b.email ? `<a class="chip" href="mailto:${esc(b.email)}">✉️ E-Mail</a>` : ''}
    </div>` : ''}
    ${fusszeile(b)}`;

  view.querySelectorAll('[data-datei]').forEach((k) => k.addEventListener('click', () => zeigePdf(k.dataset.datei, k)));
  view.querySelector('#buchung')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const knopf = f.querySelector('[type="submit"]');
    try {
      const slot = pt.buchung.slots[Number(f.slot.value)];
      if (!slot) throw new Error('Bitte ein Zeitfenster wählen.');
      if (!String(f.telefon.value || '').trim()) throw new Error('Bitte eine Telefonnummer für Rückfragen angeben.');
      const text = terminwunschText({ ...slot, anliegen: f.anliegen.value });
      const n = portalNachricht({ name: f.name.value, telefon: f.telefon.value, text });
      knopf.disabled = true;
      knopf.textContent = 'Wird gesendet …';
      await portale.sendeNachricht(token, n, { meldeUrl: pt.meldeUrl });
      f.innerHTML = `<p style="margin:4px 0">✓ Danke! Ihr Terminwunsch für ${esc(tag(slot.datum))}, ${esc(slot.von)}–${esc(slot.bis)} Uhr ist angekommen. ${esc(b.firmenname || 'Wir')} bestätigt ihn kurz per Telefon oder E-Mail.</p>`;
    } catch (err) {
      knopf.disabled = false;
      knopf.textContent = 'Termin anfragen';
      toast(err.message, 'fehler');
    }
  });
  view.querySelector('#nachricht').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const knopf = f.querySelector('[type="submit"]');
    try {
      const n = portalNachricht({ name: f.name.value, telefon: f.telefon.value, text: f.text.value, projektId: f.projektId?.value || '' });
      knopf.disabled = true;
      knopf.textContent = 'Wird gesendet …';
      await portale.sendeNachricht(token, n, { meldeUrl: pt.meldeUrl });
      f.innerHTML = `<p style="margin:4px 0">✓ Danke, Ihre Nachricht ist angekommen. ${esc(b.firmenname || 'Wir')} meldet sich bei Ihnen.</p>`;
    } catch (err) {
      knopf.disabled = false;
      knopf.textContent = 'Nachricht senden';
      toast(err.message, 'fehler');
    }
  });
}

window.addEventListener('hashchange', () => location.reload());
zeige();
