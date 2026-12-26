// Kundenseite "Angebot per Link": ansehen, als PDF laden, online annehmen
// (mit Unterschrift) oder ablehnen. Ohne Anmeldung; der Schlüssel steht im
// #-Teil der Adresse und wird nie an einen Server geschickt.
import { CONFIG } from './config.js';
import { links } from './links.js';
import { esc, toast, sheet, schliesseSheet, formularDaten } from './ui.js';
import { unterschreibenLassen } from './unterschrift.js';
import {
  summen, gruppiere, positionsBetrag, formatEuro, formatMenge, formatDatum, kundenName, auftragsText, heuteIso,
  VARIANTEN, variantenBetrag, variantenText, summenMitWahl, rabattVon, nachlassVon, mitVariantenWahl,
} from './logik.js';
import { wahlHtml, wahlAusFormular } from './varianten-ansicht.js';
import { gueltigePakete, paketeMitSummen, paketWahl, paketAusWahl, PAKET_ICON } from './pakete.js';
import { planZeilen } from './zahlungsplan.js';
import { anhangSeiten } from './texte.js';
import { nachtragAuftragsText } from './zusatzabnahme.js';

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
      <div class="kunde-symbol">🔗</div>
      <h1 class="h1">Dieser Link ist nicht mehr gültig</h1>
      <p class="mute">Der Link ist abgelaufen, wurde zurückgezogen oder ist unvollständig. Bitte wenden Sie sich an den Betrieb, der Ihnen das Angebot geschickt hat.</p>
    </div>${fusszeile()}`;
}

const personName = (k) => [k?.vorname, k?.nachname].filter(Boolean).join(' ');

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

/** Nach dem Rücksprung von Stripe ein paar Mal nachsehen, bis die Anzahlung als bezahlt gemeldet ist. */
async function pruefeAnzahlung(link) {
  const url = zahlUrl(link, 'pruefen');
  if (!url) return 'offen';
  let st = 'offen';
  for (let i = 0; i < 6; i++) {
    try { st = (await post(url, { token, art: 'anzahlung' })).status; } catch { st = 'offen'; }
    if (st === 'bezahlt' || st === 'wartet') return st;
    await warte(1500 + i * 1000);
  }
  return st;
}

/** Anzahlung nach der Annahme (erste Rate des Zahlungsplans), wenn der Betrieb Online-Zahlung anbietet. */
function anzahlungHtml(link, { pruefung = '' } = {}) {
  const a = link.anzahlung;
  if (link.status !== 'angenommen' || !a || !zahlUrl(link, 'checkout')) return '';
  if (a.status === 'bezahlt' || pruefung === 'fertig') {
    return `<div class="zahl-status ok" style="margin-top:12px"><span>✓ Anzahlung bezahlt</span><b>${esc(formatEuro(a.zahlung?.betrag ?? a.betrag))}</b></div>
      <p class="mute klein">Vielen Dank! Die Rechnung über die Anzahlung erhalten Sie vom Betrieb.</p>`;
  }
  if (pruefung === 'wartet') return '<div class="zahl-status warn" style="margin-top:12px"><span>Zahlung in Bearbeitung</span><b>Wir melden uns, sobald sie eingegangen ist.</b></div>';
  return `<div class="karte" id="anzahlung" style="margin-top:14px;padding:14px">
      <p style="margin:0 0 6px"><b>Anzahlung ${esc(formatMenge(a.prozent))} % ${esc(a.text || '')}</b></p>
      <p class="h2" style="margin:0 0 10px">${esc(formatEuro(a.betrag))}</p>
      ${pruefung === 'offen' ? '<p class="mute klein">Die Zahlung ist noch nicht angekommen. Falls Sie bezahlt haben, schauen Sie bitte in ein paar Minuten noch einmal nach.</p>' : ''}
      <button type="button" class="btn block" id="anzahlen">💳 Anzahlung jetzt online bezahlen</button>
      <p class="mute klein" style="margin:8px 0 0">Sicher per Karte, Apple Pay, Google Pay u. a. (über Stripe). Sie können die Anzahlung auch später nach Erhalt der Rechnung überweisen.</p>
    </div>`;
}

async function zeige({ pruefung = '' } = {}) {
  let link;
  try { link = await links.lies(token, { alsKunde: true }); } catch { link = null; }
  if (!link) { ungueltig(); return; }
  const { betrieb: b, kunde: k, projekt: p, detailgrad } = link;
  const a = p.angebot;
  const pos = p.ergebnis.positionen;
  // Nachtrag zum Auftrag: gleiche Seite, eigene Wörter
  const nt = link.nachtrag || null;
  const W = nt ? 'Nachtrag' : 'Angebot';
  const sum = summen(pos, b);
  const fristAbgelaufen = a.gueltigBis && a.gueltigBis < heuteIso();
  const verbraucher = !k?.firma;
  // Ältere Links ohne Angabe: Widerruf für Privatkunden wie bisher, keine AGB
  const zeigeWiderruf = link.anhaenge ? !!link.anhaenge.widerruf : verbraucher;
  const zeigeAgb = !!link.anhaenge?.agb;
  document.title = `${W} ${a.nummer} – ${b.firmenname || ''}`;
  const logo = /^data:image\/(png|jpe?g|webp|svg\+xml);base64,/.test(b.logoDataUrl || '') ? `<img class="kunde-logo" src="${b.logoDataUrl}" alt="${esc(b.firmenname)}">` : `<div class="kunde-firma">${esc(b.firmenname)}</div>`;
  const nummern = new Map();
  gruppiere(pos).forEach((g, gi) => g.positionen.forEach(({ pos: ps }, i) => nummern.set(ps.id, `${gi + 1}.${i + 1}`)));
  const offen = link.status === 'offen' && !fristAbgelaufen;
  // Gut/Besser/Best: feste Auswahl statt einzelner Häkchen
  const pakete = nt ? [] : gueltigePakete(pos, p.pakete);
  const paketStart = pakete.find((x) => x.id === 'besser') || pakete[0];
  const wahlTeil = offen && !pakete.length ? wahlHtml(pos, []) : '';
  const gewaehlt = link.status === 'angenommen' && Array.isArray(link.antwort?.wahl) ? link.antwort.wahl : [];
  const gewaehltesPaket = paketAusWahl(gewaehlt, pakete);
  const brutto = (sm) => (b.kleinunternehmer ? sm.netto : sm.brutto);
  const paketTeil = offen && pakete.length ? `<div class="pk-wahl" role="radiogroup" aria-label="Paket wählen">${paketeMitSummen(pos, pakete, b).map((x) => `
      <label class="pk-karte ${x.id === paketStart.id ? 'gewaehlt' : ''}"><input type="radio" name="paket" value="${esc(x.id)}" ${x.id === paketStart.id ? 'checked' : ''}>
        <span class="pk-name">${PAKET_ICON[x.id] || ''} ${esc(x.name)}</span>
        ${x.summen ? `<b class="pk-preis">${esc(formatEuro(brutto(x.summen)))}</b>` : ''}
        ${x.text ? `<span class="pk-text">${esc(x.text)}</span>` : ''}
        ${x.wahl.length ? `<span class="pk-text mute">${x.wahl.map((id) => pos.find((y) => y.id === id)).filter(Boolean).map((y) => `+ ${esc(y.bezeichnung)}`).join('<br>')}</span>` : '<span class="pk-text mute">Angebot wie beschrieben</span>'}
      </label>`).join('')}</div>` : '';
  const plan = Array.isArray(p.zahlungsplan) ? p.zahlungsplan.filter((r) => r && Number(r.prozent) > 0) : [];
  const summenHtml = (wahl) => {
    let sw = sum;
    let nl = nachlassVon(pos);
    try { sw = summenMitWahl(pos, wahl, b); nl = nachlassVon(mitVariantenWahl(pos, wahl)); } catch { /* je Position nur eine Alternative */ }
    const nlHtml = nl ? `<div class="summe"><span>Zwischensumme netto</span><span>${esc(formatEuro(nl.basis))}</span></div>
      <div class="summe"><span>${esc(nl.label)}</span><span>−${esc(formatEuro(nl.betrag))}</span></div>` : '';
    const planHtml = plan.length ? `<div class="kunde-plan"><div class="summe trenn"><span><b>Zahlungsplan</b></span><span></span></div>
      ${planZeilen(plan, { ...sw, steuersatz: b.steuersatz ?? 19, kleinunternehmer: !!b.kleinunternehmer }).map((z) => `<div class="summe"><span>${esc(z.zeile)}</span><span>${esc(formatEuro(z.betrag))}</span></div>`).join('')}</div>` : '';
    return nlHtml + (b.kleinunternehmer
      ? `<div class="summe gesamt"><span>Gesamt</span><span>${esc(formatEuro(sw.netto))}</span></div>
         <p class="mute klein">Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.</p>`
      : `<div class="summe"><span>Netto</span><span>${esc(formatEuro(sw.netto))}</span></div>
         <div class="summe"><span>MwSt. ${esc(formatMenge(b.steuersatz ?? 19))} %</span><span>${esc(formatEuro(sw.steuer))}</span></div>
         <div class="summe gesamt"><span>Gesamt</span><span>${esc(formatEuro(sw.brutto))}</span></div>`) + planHtml;
  };
  const positionenHtml = detailgrad === 'abschnitte'
    ? gruppiere(pos).filter((g) => g.positionen.length).map((g) => `
        <div class="pos"><span class="pos-kopf"><span>${esc(g.kurz)}</span><span>${esc(formatEuro(g.netto))}</span></span></div>`).join('')
    : gruppiere(pos).filter((g) => g.positionen.length).map((g, gi) => `
        <div class="pos kunde-gruppe"><span class="pos-kopf"><span>${gi + 1}. ${esc(g.kurz)}</span><span>${esc(formatEuro(g.netto))}</span></span></div>
        ${g.positionen.map(({ pos: ps }, i) => `
        <div class="pos ${VARIANTEN[ps.variante] ? 'pos-variante' : ''}">
          <span class="pos-kopf"><span>${gi + 1}.${i + 1} ${esc(ps.bezeichnung)}</span><span>${VARIANTEN[ps.variante] ? `(${esc(formatEuro(variantenBetrag(ps)))})` : esc(formatEuro(positionsBetrag(ps)))}</span></span>
          ${VARIANTEN[ps.variante] ? `<span class="pos-variante-text">${esc(variantenText(pos, ps, { nummer: (x) => nummern.get(x.id) || '' }))}</span>` : ''}
          <span class="pos-sub">${esc(formatMenge(ps.menge))} ${esc(ps.einheit)} × ${esc(formatEuro(ps.einzelpreis))}${rabattVon(ps) ? ` − ${esc(formatMenge(rabattVon(ps)))} % Rabatt` : ''}</span>
          ${ps.beschreibung ? `<span class="pos-sub">${esc(ps.beschreibung)}</span>` : ''}
        </div>`).join('')}`).join('');
  const status = link.status === 'angenommen'
    ? `<div class="zahl-status ok"><span>✓ ${nt ? 'Nachtrag beauftragt' : 'Auftrag erteilt'}</span><b>${esc(link.antwort?.name || '')}, ${esc(formatDatum(link.antwort?.datum))}</b></div>
       <p class="mute">${nt ? `Vielen Dank! Die Leistungen werden zusätzlich zum Auftrag ${esc(nt.zuAngebot)} ausgeführt und mit der Schlussrechnung abgerechnet.` : `Vielen Dank für Ihren Auftrag! ${esc(b.firmenname || 'Wir')} meldet sich bei Ihnen zur Terminabstimmung.`}</p>
       ${anzahlungHtml(link, { pruefung })}`
    : link.status === 'abgelehnt'
      ? `<div class="zahl-status"><span>${W} abgelehnt</span><b>Danke für Ihre Rückmeldung</b></div>`
      : fristAbgelaufen
        ? `<div class="zahl-status warn"><span>Angebotsfrist abgelaufen</span><b>${esc(formatDatum(a.gueltigBis))}</b></div>
           <p class="mute">Bitte sprechen Sie uns kurz an – wir prüfen gern, ob das Angebot noch gilt.</p>`
        : `<div class="stack">
             <button type="button" class="btn block" id="annehmen">✍ ${nt ? 'Nachtrag beauftragen' : 'Angebot annehmen'}</button>
             <button type="button" class="btn sekundaer block" id="ablehnen">Ablehnen</button>
           </div>
           <p class="mute klein">${nt ? `Mit „Nachtrag beauftragen“ unterschreiben Sie auf dem Bildschirm und beauftragen diese Leistungen verbindlich zusätzlich zum Auftrag ${esc(nt.zuAngebot)}.` : 'Mit „Angebot annehmen“ unterschreiben Sie auf dem Bildschirm und erteilen den Auftrag verbindlich zu den Bedingungen dieses Angebots.'}</p>
           ${zeigeWiderruf && b.widerrufText ? `<details class="mehr-felder"><summary>Widerrufsbelehrung</summary><p class="text klein" style="white-space:pre-line">${esc(b.widerrufText)}</p></details>` : ''}
           ${zeigeAgb && b.agbText ? `<details class="mehr-felder"><summary>Allgemeine Geschäftsbedingungen</summary><p class="text klein" style="white-space:pre-line">${esc(b.agbText)}</p></details>` : ''}`;
  view.innerHTML = `
    <header class="kunde-kopf">${logo}</header>
    <p class="mute" style="margin-bottom:2px">${W} für ${esc(kundenName(k))}</p>
    <h1 class="h1">${W} ${esc(a.nummer)}</h1>
    ${nt ? `<p class="text">Zusätzliche Leistungen zu Ihrem Auftrag ${esc(nt.zuAngebot)}${nt.zuDatum ? ` vom ${esc(formatDatum(nt.zuDatum))}` : ''}.${nt.grund ? `<br><span class="mute">${esc(nt.grund)}</span>` : ''}</p>` : ''}
    <p class="mute" style="margin-top:-6px">vom ${esc(formatDatum(a.datum))}${a.gueltigBis ? ` · gültig bis ${esc(formatDatum(a.gueltigBis))}` : ''}</p>
    ${p.ergebnis.betreff ? `<h2 class="h2">${esc(p.ergebnis.betreff)}</h2>` : ''}
    ${p.ort ? `<p class="text">📍 ${esc(p.ort)}</p>` : ''}
    <div class="karte">${positionenHtml}</div>
    ${wahlTeil ? `<h2 class="h2">Ihre Auswahl</h2>
      <p class="mute klein" style="margin-top:-6px">Preise in Klammern sind Bedarfs- bzw. Alternativpositionen und noch nicht in der Summe. Kreuzen Sie an, was Sie zusätzlich oder stattdessen beauftragen möchten – die Summe rechnet sich mit.</p>
      <form id="wahl">${wahlTeil}</form>` : ''}
    ${paketTeil ? `<h2 class="h2">Wählen Sie Ihr Paket</h2>
      <p class="mute klein" style="margin-top:-6px">Die Summe rechnet sich mit. Mit „Angebot annehmen“ beauftragen Sie das gewählte Paket.</p>
      <form id="pakete">${paketTeil}</form>` : ''}
    ${gewaehltesPaket ? `<p class="mute klein">Gewähltes Paket: <b>${esc(gewaehltesPaket.name)}</b></p>` : ''}
    ${gewaehlt.length && !gewaehltesPaket ? `<p class="mute klein">Von Ihnen gewählt: ${gewaehlt.map((id) => pos.find((x) => x.id === id)).filter(Boolean).map((x) => esc(x.bezeichnung)).join(', ')}</p>` : ''}
    <div class="summen" id="summen">${summenHtml(gewaehlt.length || !paketTeil ? gewaehlt : paketWahl(paketStart))}</div>
    <button type="button" class="btn sekundaer block" id="pdf" style="margin:16px 0 22px">📄 ${W} als PDF</button>
    ${status}
    ${b.telefon || b.email ? `<div class="chip-reihe" style="margin-top:18px">
      ${b.telefon ? `<a class="chip" href="tel:${esc(String(b.telefon).replace(/[^\d+]/g, ''))}">📞 ${esc(b.telefon)}</a>` : ''}
      ${b.email ? `<a class="chip" href="mailto:${esc(b.email)}?subject=${encodeURIComponent(`${W} ${a.nummer}`)}">✉️ E-Mail</a>` : ''}
    </div>` : ''}
    ${fusszeile(b)}`;

  const aktuelleWahl = () => {
    const pf = view.querySelector('#pakete');
    if (pf) return paketWahl(pakete.find((x) => x.id === pf.querySelector('[name="paket"]:checked')?.value) || paketStart);
    return view.querySelector('#wahl') ? wahlAusFormular(view.querySelector('#wahl')) : [];
  };
  view.querySelector('#pakete')?.addEventListener('change', () => {
    view.querySelectorAll('.pk-karte').forEach((k) => k.classList.toggle('gewaehlt', k.querySelector('input').checked));
    view.querySelector('#summen').innerHTML = summenHtml(aktuelleWahl());
  });
  view.querySelector('#wahl')?.addEventListener('change', () => { view.querySelector('#summen').innerHTML = summenHtml(aktuelleWahl()); });

  view.querySelector('#pdf').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const { angebotPdf, nachtragPdf } = await import('./pdf.js');
      const fertig = (r) => {
        const url = URL.createObjectURL(r.blob);
        const el = Object.assign(document.createElement('a'), { href: url, download: r.dateiname });
        document.body.appendChild(el); el.click(); el.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      };
      if (nt) {
        const beleg = { id: nt.id, nummer: a.nummer, datum: a.datum, titel: nt.titel, grund: nt.grund, positionen: pos, status: link.status === 'angenommen' ? 'angenommen' : 'offen', unterschrift: link.status === 'angenommen' ? link.antwort : null };
        fertig(await nachtragPdf({ projekt: { ...p, angebot: { nummer: nt.zuAngebot, datum: nt.zuDatum } }, betrieb: b, kunde: k, beleg }));
        return;
      }
      const projekt = link.status === 'angenommen' ? { ...p, angebot: { ...a, unterschrift: link.antwort, positionen: pos, wahl: gewaehlt } } : p;
      const { blob, dateiname } = await angebotPdf({
        projekt, betrieb: b, kunde: k, detailgrad, schlusstext: b.angebotSchlusstext || '',
        anhaenge: anhangSeiten({ agb: zeigeAgb, widerruf: zeigeWiderruf }, { agb: { text: b.agbText }, widerruf: { text: b.widerrufText } }),
      });
      const url = URL.createObjectURL(blob);
      const el = Object.assign(document.createElement('a'), { href: url, download: dateiname });
      document.body.appendChild(el); el.click(); el.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) { toast(err.message || 'PDF konnte nicht erstellt werden.', 'fehler'); }
    finally { btn.disabled = false; }
  });

  view.querySelector('#annehmen')?.addEventListener('click', async () => {
    const wahl = aktuelleWahl();
    let text;
    try { text = nt ? nachtragAuftragsText(link, b) : auftragsText(p, b, wahl); } catch (err) { toast(err.message, 'fehler'); return; }
    const u = await unterschreibenLassen({ titel: nt ? 'Nachtrag beauftragen' : 'Auftrag erteilen', text, name: personName(k), ort: p.ort || k?.ort || '' });
    if (!u) return;
    try {
      await links.antworte(token, 'angenommen', wahl.length ? { ...u, wahl } : u, { meldeUrl: link.meldeUrl });
      toast('Vielen Dank – Ihr Auftrag ist eingegangen.', 'ok');
    } catch (err) { toast(err.message, 'fehler'); }
    zeige();
  });

  view.querySelector('#anzahlen')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Einen Moment …';
    try {
      const { url } = await post(zahlUrl(link, 'checkout'), { token, art: 'anzahlung' });
      location.href = url;
    } catch (err) {
      btn.disabled = false;
      btn.textContent = '💳 Anzahlung jetzt online bezahlen';
      toast(err.message, 'fehler');
      if (err.status === 409) zeige();
    }
  });

  // Zurück von Stripe: Zahlung nachsehen
  if (!pruefung && new URLSearchParams(location.search).get('zahlung') === 'ok' && link.anzahlung && link.anzahlung.status !== 'bezahlt') {
    history.replaceState(null, '', `${location.pathname}${location.hash}`);
    const box = view.querySelector('#anzahlung');
    if (box) box.innerHTML = '<p class="mute">Zahlung wird geprüft …</p>';
    const st = await pruefeAnzahlung(link);
    zeige({ pruefung: st === 'bezahlt' ? 'fertig' : st });
    return;
  }

  view.querySelector('#ablehnen')?.addEventListener('click', () => {
    const s = sheet(`
      <h3>${W} ablehnen</h3>
      <p class="mute" style="margin-top:-8px">Schade! Ein kurzer Hinweis hilft uns, besser zu werden (freiwillig).</p>
      <form id="af">
        <label class="feld"><span>Grund (optional)</span><textarea name="grund" rows="3" maxlength="1000" placeholder="z. B. zu teuer, Termin passt nicht, anderes Angebot gewählt"></textarea></label>
        <label class="feld"><span>Ihr Name (optional)</span><input name="name" maxlength="100" value="${esc(personName(k))}"></label>
        <button class="btn gefahr block" type="submit">${W} ablehnen</button>
      </form>`);
    s.querySelector('#af').addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = formularDaten(e.target);
      try {
        await links.antworte(token, 'abgelehnt', { grund: String(d.grund || '').trim().slice(0, 1000), name: String(d.name || '').trim().slice(0, 100) }, { meldeUrl: link.meldeUrl });
        schliesseSheet();
        toast('Danke für Ihre Rückmeldung.', 'ok');
      } catch (err) { toast(err.message, 'fehler'); }
      zeige();
    });
  });
}

window.addEventListener('hashchange', () => location.reload());
zeige();
