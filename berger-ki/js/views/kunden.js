// Seiten des Bereichs „kunden“ – aus app.js ausgelagert (Runde 36), wird beim ersten Aufruf nachgeladen.
import { ABC_TEXT, abcAnalyse, abcCsv } from '../abcanalyse.js';
import { ANLAGEN_TYPEN, anlageAusEingabe, anlagenUebersicht, mitAnlage } from '../anlagen.js';
import { DUB_SAMMLUNGEN, dublettenFinden, kundenZusammenfuehren, verweisUmhaengen, verweiseZaehlen } from '../dubletten.js';
import { EMPFEHLUNG_HINWEIS, PRAEMIE_ARTEN, empfehlungEinstellungen, empfehlungen, empfehlungsCode, praemieVermerken } from '../empfehlung.js';
import { FREIGABE_UMFANG, REFERENZ_HINWEIS, freigabeAktiv, referenzDatum, referenzKandidaten, referenzListe, referenzOrt } from '../referenzen.js';
import { KL_HINWEIS, kreditUebersicht } from '../kreditlimit.js';
import { MAX_EMPFAENGER, PAUSE_MS, PLATZHALTER, SERIEN_ARTEN, pruefeSerie, empfaenger as serienEmpfaenger, serienMail, serienProtokoll, unbekanntePlatzhalter } from '../serienmail.js';
import { MORAL_AMPEL, zahlungsmoralListe } from '../zahlungsmoral.js';
import { NL_DAUER, NL_HINWEIS, NL_PRUEF, NL_SYSTEME, leuchtenAusText, leuchtenText, notlichtAusEingabe, notlichtBehoben, notlichtPdf, notlichtPruefung, notlichtStand, notlichtUebersicht } from '../notlicht.js';
import { RG_HINWEIS, kundenRueckgewinnung, rueckgewinnMail, rueckgewinnVermerk } from '../rueckgewinnung.js';
import { SCHLUESSEL_HINWEIS, schluesselUebersicht } from '../schluessel.js';
import { UMFRAGE_KRITERIEN, umfrageAbTagen, umfrageAuswertung } from '../zufriedenheit.js';
import { adresse, antwortBetreff, base64urlBytes, kopfWert, kundeZuEmail, listenEintrag, nachrichtAnhaenge, nachrichtText, postfachSuche, zitat } from '../postfach.js';
import { anforderungen } from '../materialanforderung.js';
import { anhangSeiten, anhangVorschlag, schlusstextFuerBeleg } from '../texte.js';
import { anzeigeTitel, formatDatum, formatEuro, formatMenge, heuteIso, kundenName, relativesDatum, suche } from '../logik.js';
import { bestaetigen, datei, esc, formularDaten, oeffneDatei, schliesseSheet, sheet, toast } from '../ui.js';
import { faelligImHaus, hausakte, hausakten, sanierungImHaus } from '../hausakte.js';
import { istXmlDatei } from '../erechnung-lesen.js';
import { ki } from '../ki.js';
import { kontaktEintrag } from '../kontaktverlauf.js';
import { mail } from '../mail.js';
import { plattform } from '../plattform.js';
import { store, uid } from '../store.js';
import { aktuelleRechtstexte, anlageSheet, anlageZeile, anlagenQrSheet, belegMitKi, betrieb, bindeSchluesselZeilen, dateiGroesse, dateiName, empfehlungEinst, fotoAlsDataUrl, geheZu, kopf, kundeAusFormular, kundenFormular, ladeDateienHoch, limitSheet, meinName, mitarbeiterModus, nurBuero, pdfSheet, postfachZaehler, projektAusEmail, r23Datum, r23Pdf, r23Wahl, route, sanierungOptionen, schluesselTage, schluesselZeile, sendeMail, signaturAktiv, speichereBetrieb, speichereKunde, sterneText, synchronisiereUmfragen, tafel, umfrageSheet, vertragSheet, view, zahl1, zeitQuelle } from '../app.js';

const POSTFACH_FILTER = [['eingang', 'Posteingang'], ['ungelesen', 'Ungelesen'], ['kunden', 'Von Kunden'], ['anhang', 'Mit Anhang'], ['gesendet', 'Gesendet']];

const postfachStand = { filter: 'eingang', suche: '' };

export async function renderPostfach() {
  const teile = plattform.pfad().replace(/^#\/?/, '').split('/');
  if (teile[1] === 'n' && teile[2]) return renderPostfachNachricht(decodeURIComponent(teile[2]));
  const kundeFilter = teile[1] === 'kunde' && teile[2] ? await store.get('kunden', decodeURIComponent(teile[2])) : null;
  view.innerHTML = `${kopf({ zurueck: kundeFilter ? `#/k/${encodeURIComponent(kundeFilter.id)}` : '#/profil' })}
    <h1 class="h1">${kundeFilter ? `E-Mails · ${esc(kundenName(kundeFilter))}` : 'Postfach'}</h1>
    <div id="pf"><p class="mute">Lade …</p></div>`;
  const el = view.querySelector('#pf');
  if (!mail.postfachBereit()) {
    const geht = await mail.vorbereiten().catch(() => false);
    el.innerHTML = `<div class="karte" style="padding:16px">
        <p><b>Gmail-Postfach verbinden</b></p>
        <p class="mute">Crafturio liest dein Gmail-Postfach direkt bei Google – die E-Mails werden nicht gespeichert, nur angezeigt. Du kannst Anfragen beantworten, Absender als Kunden anlegen, Anhänge in die Kundenakte legen und aus einer E-Mail ein neues Projekt machen.</p>
        ${geht ? '<button type="button" class="btn block" id="pf-verbinden">Mit Google verbinden</button>' : '<p class="hinweis-band">Google ist noch nicht eingerichtet: Es fehlt die Google-Client-ID (Werkora › Einstellungen bzw. config.js).</p>'}
      </div>`;
    el.querySelector('#pf-verbinden')?.addEventListener('click', async () => {
      try { await mail.verbinden({ lesen: true }); route(); } catch (err) { toast(err.message, 'fehler'); }
    });
    return;
  }
  const kunden = (await store.list('kunden')).filter((k) => !k._geloescht);
  let weiter = '';
  let eintraege = [];
  const q = () => (kundeFilter
    ? `{from:${kundeFilter.email} to:${kundeFilter.email}}${kundeFilter.rechnungEmail && kundeFilter.rechnungEmail !== kundeFilter.email ? ` OR {from:${kundeFilter.rechnungEmail} to:${kundeFilter.rechnungEmail}}` : ''}`
    : postfachSuche(postfachStand.filter === 'kunden' ? 'eingang' : postfachStand.filter, postfachStand.suche));
  const zeile = (e) => `<a class="zeile pf-zeile ${e.ungelesen ? 'ungelesen' : ''}" href="#/postfach/n/${encodeURIComponent(e.id)}">
      <span class="zeile-main">
        <span class="zeile-titel">${esc(e.gesendet ? `An: ${e.kunde ? kundenName(e.kunde) : e.an}` : e.vonName)}${e.kunde && !e.gesendet ? ' <span class="marke">Kunde</span>' : ''}</span>
        <span class="pf-betreff">${esc(e.betreff)}</span>
        <span class="zeile-sub">${esc(e.snippet.slice(0, 110))}</span>
      </span>
      <span class="pf-datum mute klein">${esc(relativesDatum(e.datum))}</span></a>`;
  const zeichne = () => {
    const sichtbar = postfachStand.filter === 'kunden' && !kundeFilter ? eintraege.filter((e) => e.kunde) : eintraege;
    el.innerHTML = `
      ${kundeFilter ? '' : `<div class="chips pf-filter">${POSTFACH_FILTER.map(([k, l]) => `<button type="button" class="chip ${postfachStand.filter === k ? 'aktiv' : 'grau'}" data-pf-filter="${k}">${l}</button>`).join('')}</div>
      <form id="pf-suche" class="pf-suchzeile"><input class="eingabe" name="s" type="search" placeholder="Suchen (Name, Betreff, Text …)" value="${esc(postfachStand.suche)}" aria-label="Postfach durchsuchen"></form>`}
      ${sichtbar.length ? `<div class="karte">${sichtbar.map(zeile).join('')}</div>` : '<div class="leer"><p>Keine E-Mails gefunden.</p></div>'}
      ${weiter ? '<button type="button" class="btn sekundaer block" id="pf-mehr" style="margin-top:12px">Ältere laden</button>' : ''}
      <p class="mute klein" style="margin-top:12px">Direkt aus Gmail, nichts wird in Crafturio gespeichert. <a href="https://mail.google.com" target="_blank" rel="noopener">Gmail öffnen</a></p>`;
    el.querySelectorAll('[data-pf-filter]').forEach((b) => b.addEventListener('click', () => { postfachStand.filter = b.dataset.pfFilter; lade(true); }));
    el.querySelector('#pf-suche')?.addEventListener('submit', (e) => { e.preventDefault(); postfachStand.suche = e.target.s.value; lade(true); });
    el.querySelector('#pf-mehr')?.addEventListener('click', () => lade(false));
  };
  const lade = async (neu) => {
    try {
      if (neu) { weiter = ''; eintraege = []; el.querySelector('.karte, .leer')?.classList.add('beschaeftigt'); }
      const r = await mail.liste({ q: q(), weiter });
      eintraege = [...eintraege, ...r.nachrichten.map((n) => listenEintrag(n, kunden))];
      weiter = r.weiter;
      zeichne();
    } catch (err) {
      el.innerHTML = `<div class="leer"><p>${esc(err.message)}</p>${err.code === 'kein-token' ? '<button type="button" class="btn" id="pf-neu">Erneut verbinden</button>' : ''}</div>`;
      el.querySelector('#pf-neu')?.addEventListener('click', async () => { try { await mail.vorbereiten(); await mail.verbinden({ lesen: true }); route(); } catch (e) { toast(e.message, 'fehler'); } });
    }
  };
  await lade(true);
}

async function renderPostfachNachricht(id) {
  view.innerHTML = `${kopf({ zurueck: '#/postfach' })}<p class="mute">Lade …</p>`;
  if (!mail.postfachBereit()) { geheZu('#/postfach'); return; }
  const [n, kunden] = await Promise.all([mail.nachricht(id), store.list('kunden')]);
  const e = listenEintrag(n, kunden.filter((k) => !k._geloescht));
  const text = nachrichtText(n);
  const anhaenge = nachrichtAnhaenge(n);
  const gegenueber = e.gesendet ? adresse(kopfWert(n, 'To')) : adresse(kopfWert(n, 'From'));
  const kunde = kundeZuEmail(kunden, gegenueber.email);
  const nachrichtId = kopfWert(n, 'Message-ID') || kopfWert(n, 'Message-Id');
  if (e.ungelesen) mail.alsGelesen(id).then(() => postfachZaehler({ neu: true })).catch(() => {});
  const datum = e.datum ? new Date(e.datum).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  view.innerHTML = `${kopf({ zurueck: '#/postfach' })}
    <h1 class="h1 h1-detail pf-titel">${esc(e.betreff)}</h1>
    <div class="karte pf-kopf">
      <div class="zeile"><span class="zeile-main"><span class="zeile-sub">${e.gesendet ? 'An' : 'Von'}</span><span class="zeile-titel">${esc(gegenueber.name || gegenueber.email)}</span><span class="zeile-sub">${esc(gegenueber.email)} · ${esc(datum)}</span></span></div>
      ${kunde ? `<a class="zeile" href="#/k/${encodeURIComponent(kunde.id)}"><span class="zeile-main"><span class="zeile-sub">Kunde</span><span class="zeile-titel">👤 ${esc(kundenName(kunde))}${kunde.kundennummer ? ` · ${esc(kunde.kundennummer)}` : ''}</span></span><span class="pfeil">›</span></a>` : ''}
    </div>
    <div class="aktionen pf-aktionen">
      <button type="button" class="btn" id="pf-antworten">↩ Antworten</button>
      <button type="button" class="btn sekundaer" id="pf-projekt">＋ Projekt aus E-Mail</button>
      ${kunde ? '' : '<button type="button" class="btn sekundaer" id="pf-kunde">👤 Als Kunde anlegen</button>'}
      ${(n.labelIds || []).includes('INBOX') ? '<button type="button" class="btn sekundaer" id="pf-archiv">Archivieren</button>' : ''}
    </div>
    <div class="karte pf-text">${esc(text) || '<span class="mute">(kein Text)</span>'}</div>
    ${anhaenge.length ? `<h2 class="h2">Anhänge <small>${anhaenge.length}</small></h2>
      <div class="karte">${anhaenge.map((a, i) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">📎 ${esc(a.name)}</span><span class="zeile-sub">${esc(a.mime)}${a.groesse ? ` · ${Math.max(1, Math.round(a.groesse / 1024))} KB` : ''}</span></span>
        <span class="pf-anhang-knoepfe"><button type="button" class="btn sekundaer klein" data-anhang-zeigen="${i}">Öffnen</button>${kunde && (/^image\//.test(a.mime) || a.mime === 'application/pdf') ? `<button type="button" class="btn sekundaer klein" data-anhang-akte="${i}">In Kundenakte</button>` : ''}${/^image\/(jpeg|png|webp)$/.test(a.mime) || a.mime === 'application/pdf' || istXmlDatei({ name: a.name, type: a.mime }) ? `<button type="button" class="btn sekundaer klein" data-anhang-beleg="${i}">🧾 Eingangsrechnung</button>` : ''}</span></div>`).join('')}</div>` : ''}`;

  const anhangBlob = async (a) => new Blob([base64urlBytes(a.daten || await mail.anhang(id, a.anhangId))], { type: a.mime });
  view.querySelectorAll('[data-anhang-zeigen]').forEach((b) => b.addEventListener('click', async () => {
    const a = anhaenge[Number(b.dataset.anhangZeigen)];
    try { const url = URL.createObjectURL(await anhangBlob(a)); oeffneDatei(url); } catch (err) { toast(err.message, 'fehler'); }
  }));
  view.querySelectorAll('[data-anhang-akte]').forEach((b) => b.addEventListener('click', async () => {
    const a = anhaenge[Number(b.dataset.anhangAkte)];
    try {
      const blob = await anhangBlob(a);
      const name = new File([blob], a.name, { type: a.mime });
      if (await ladeDateienHoch([name], { kundeId: kunde.id })) { toast(`${a.name} liegt in der Kundenakte`, 'ok'); b.disabled = true; }
    } catch (err) { toast(err.message, 'fehler'); }
  }));
  view.querySelectorAll('[data-anhang-beleg]').forEach((b) => b.addEventListener('click', async () => {
    const a = anhaenge[Number(b.dataset.anhangBeleg)];
    try {
      const datei = new File([await anhangBlob(a)], a.name, { type: a.mime });
      await belegMitKi(datei, { quelle: 'postfach', lieferant: String(adresse(kopfWert(n, 'From')).name || '').slice(0, 120) });
    } catch (err) { toast(err.message, 'fehler'); }
  }));
  view.querySelector('#pf-archiv')?.addEventListener('click', async () => {
    try { await mail.archivieren(id); postfachZaehler({ neu: true }); toast('Archiviert', 'ok'); geheZu('#/postfach'); } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelector('#pf-projekt').addEventListener('click', async (ev) => {
    ev.currentTarget.disabled = true;
    await projektAusEmail(n, kunde);
  });
  view.querySelector('#pf-kunde')?.addEventListener('click', () => {
    const [vorname, ...rest] = (gegenueber.name || '').split(/\s+/).filter(Boolean);
    const s = sheet(`<h3>Neuer Kunde</h3>${kundenFormular({ vorname: rest.length ? vorname : '', nachname: rest.length ? rest.join(' ') : (vorname || ''), email: gegenueber.email })}`);
    s.querySelector('#kf').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const k = await speichereKunde(kundeAusFormular(ev.target));
        toast(`${kundenName(k)} angelegt${k.kundennummer ? ` (${k.kundennummer})` : ''}`, 'ok');
        route();
      } catch (err) { toast(err.message, 'fehler'); }
    });
  });
  view.querySelector('#pf-antworten').addEventListener('click', async () => {
    await mail.vorbereiten().catch(() => {});
    const anrede = kunde ? (kunde.anrede && kunde.nachname ? `Guten Tag ${kunde.anrede} ${kunde.nachname},` : `Hallo ${kunde.vorname || kundenName(kunde)},`) : 'Guten Tag,';
    const gruss = signaturAktiv() ? 'Mit freundlichen Grüßen' : `Mit freundlichen Grüßen\n${betrieb.inhaber || ''}\n${betrieb.firmenname || ''}`.trim();
    const wahl = kunde ? await anhangAuswahl(kunde) : [];
    const eigene = [];
    const s = sheet(`<h3>Antworten an ${esc(gegenueber.name || gegenueber.email)}</h3>
      <form id="pf-af">
        <label class="feld"><span>Betreff</span><input name="betreff" value="${esc(antwortBetreff(e.betreff))}" required></label>
        <div class="feld"><span>Mit KI vorformulieren</span>
          <div class="pf-ki"><input class="eingabe" name="kiStichworte" placeholder="Stichworte (optional), z. B. Termin Di ab 8 Uhr" aria-label="Stichworte für die KI"><button type="button" class="btn sekundaer" id="pf-ki">✨ Vorschlag</button></div></div>
        <label class="feld"><span>Nachricht</span><textarea name="text" rows="10" required>${esc(`${anrede}\n\n\n\n${gruss}`)}</textarea></label>
        <div class="feld"><span>Anhänge</span>
          <div class="pf-anhang-wahl" id="pf-anh">${wahl.map((w, i) => `<label class="check"><input type="checkbox" data-wahl="${i}"> <span>${esc(w.titel)}${w.sub ? ` <small class="mute">${esc(w.sub)}</small>` : ''}</span></label>`).join('')}</div>
          <label class="btn sekundaer klein">📎 Datei vom Gerät<input type="file" id="pf-datei" multiple hidden></label></div>
        <label class="check"><input type="checkbox" name="zitat" checked> <span>Ursprüngliche Nachricht anhängen</span></label>
        <button class="btn block" type="submit">Senden</button>
      </form>`);
    const ta = s.querySelector('textarea');
    ta.focus(); ta.setSelectionRange(anrede.length + 2, anrede.length + 2);
    s.querySelector('#pf-datei').addEventListener('change', (ev) => {
      const liste = s.querySelector('#pf-anh');
      for (const f of ev.target.files) {
        eigene.push(f);
        liste.insertAdjacentHTML('beforeend', `<label class="check"><input type="checkbox" data-eigen="${eigene.length - 1}" checked> <span>📎 ${esc(f.name)} <small class="mute">${esc(dateiGroesse(f.size))}</small></span></label>`);
      }
      ev.target.value = '';
    });
    s.querySelector('#pf-ki').addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const vorher = btn.textContent;
      btn.disabled = true; btn.textContent = 'KI schreibt …';
      try {
        const r = await ki.antwort({
          beschreibung: `Von: ${gegenueber.name || ''} <${gegenueber.email}>\nBetreff: ${e.betreff}\n\n${text}`.slice(0, 8000),
          stichworte: s.querySelector('[name="kiStichworte"]').value,
          gewerke: betrieb.gewerke, betrieb: betrieb.firmenname || '',
        });
        ta.value = `${r.antwort}\n\n${gruss}`;
        toast('Vorschlag eingesetzt – bitte prüfen und anpassen', 'ok');
      } catch (err) { toast(err.message, 'fehler'); } finally { btn.disabled = false; btn.textContent = vorher; }
    });
    s.querySelector('#pf-af').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const f = ev.target;
      const knopf = f.querySelector('button[type="submit"]');
      knopf.disabled = true;
      try {
        const anhaenge = [];
        for (const box of f.querySelectorAll('[data-wahl]:checked')) anhaenge.push(await wahl[Number(box.dataset.wahl)].holen());
        for (const box of f.querySelectorAll('[data-eigen]:checked')) { const d = eigene[Number(box.dataset.eigen)]; anhaenge.push({ name: d.name, mime: d.type || 'application/octet-stream', blob: d }); }
        const summe = anhaenge.reduce((n, x) => n + x.blob.size, 0);
        if (summe > MAX_MAIL_ANHANG) throw new Error(`Anhänge zusammen ${dateiGroesse(summe)} – höchstens ${dateiGroesse(MAX_MAIL_ANHANG)} möglich.`);
        if (!mail.bereit()) await mail.verbinden();
        await sendeMail({
          an: gegenueber.email, betreff: f.betreff.value.trim(),
          text: f.text.value, zitat: f.zitat.checked ? zitat(text, gegenueber.name || gegenueber.email, e.datum) : '',
          antwortAn: betrieb.email || '', threadId: e.threadId, antwortAuf: nachrichtId, anhaenge,
        });
        toast(anhaenge.length ? `Antwort mit ${anhaenge.length} ${anhaenge.length === 1 ? 'Anhang' : 'Anhängen'} gesendet` : 'Antwort gesendet', 'ok');
        schliesseSheet();
      } catch (err) { knopf.disabled = false; toast(err.message, 'fehler'); }
    });
  });
}

const MAX_MAIL_ANHANG = 15 * 1024 * 1024;

async function anhangAuswahl(kunde) {
  const [projekte, akte] = await Promise.all([store.list('projekte'), store.list('akte').catch(() => [])]);
  const wahl = [];
  const alleEigenen = projekte.filter((p) => p.kundeId === kunde.id && !p._geloescht);
  const projektIds = new Set(alleEigenen.map((p) => p.id));
  const eigene = alleEigenen
    .sort((a, b) => String(b.aktualisiertAm || b.erstelltAm || '').localeCompare(String(a.aktualisiertAm || a.erstelltAm || '')))
    .slice(0, 8);
  for (const p of eigene) {
    if (p.angebot?.nummer && p.ergebnis?.positionen?.length) {
      wahl.push({ titel: `📄 Angebot ${p.angebot.nummer}`, sub: anzeigeTitel(p), holen: async () => belegAlsAnhang(p, 'angebot', kunde) });
    }
    if (p.rechnung?.nummer) {
      wahl.push({ titel: `📄 Rechnung ${p.rechnung.nummer}`, sub: anzeigeTitel(p), holen: async () => belegAlsAnhang(p, 'rechnung', kunde) });
    }
  }
  akte.filter((x) => (x.kundeId === kunde.id || projektIds.has(x.projektId)) && !x._geloescht && x.url && (x.art === 'dokument' || x.art === 'foto'))
    .sort((a, b) => String(b.erstelltAm || '').localeCompare(String(a.erstelltAm || '')))
    .slice(0, 12)
    .forEach((x) => wahl.push({
      titel: `${x.art === 'foto' ? '🖼' : '📎'} ${x.name || (x.art === 'foto' ? 'Foto' : 'Dokument')}`,
      sub: `${formatDatum(String(x.erstelltAm || '').slice(0, 10))} · Kundenakte`,
      holen: async () => {
        const res = await fetch(x.url).catch(() => null);
        if (!res?.ok) throw new Error(`${x.name || 'Datei'} konnte nicht geladen werden.`);
        return { name: x.name || (x.art === 'foto' ? 'foto.jpg' : 'dokument.pdf'), mime: x.mime || res.headers.get('Content-Type') || 'application/octet-stream', blob: await res.blob() };
      },
    }));
  return wahl;
}

async function belegAlsAnhang(p, art, kunde) {
  const beleg = art === 'rechnung' ? p.rechnung : p.angebot;
  const typ = art === 'rechnung' && beleg.storno ? 'storno' : art;
  const anhaenge = anhangSeiten(anhangVorschlag({ betrieb, kunde, typ, beleg }), await aktuelleRechtstexte());
  const modul = await import('../pdf.js');
  const args = { projekt: p, betrieb, kunde, detailgrad: beleg.detailgrad || 'einzelpreise', schlusstext: schlusstextFuerBeleg(betrieb, art, beleg), anhaenge };
  const pdf = art === 'rechnung' ? await modul.rechnungPdf({ ...args, beleg }) : await modul.angebotPdf(args);
  return { name: pdf.dateiname, mime: 'application/pdf', blob: pdf.blob };
}

let zfZeitraum = '12';

export async function renderZufriedenheit() {
  const [projekte, kunden, zeiten, termine, mitarbeiter] = await Promise.all([
    store.list('projekte'), store.list('kunden'), zeitQuelle.liste().catch(() => []), tafel.termine().catch(() => []), tafel.mitarbeiter().catch(() => []),
  ]);
  const heute = heuteIso();
  const von = zfZeitraum === 'alle' ? '' : (() => { const d = new Date(`${heute}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - Number(zfZeitraum)); return d.toISOString().slice(0, 10); })();
  // Termine der Berger-KI-Projekte zählen für "wer war vor Ort" mit
  const alleTermine = [...termine, ...projekte.flatMap((p) => (p.termine || []).map((t) => ({ ...t, projektId: p.id })))];
  const aw = umfrageAuswertung(projekte, { zeiten, termine: alleTermine, mitarbeiter, von });
  const kundenById = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const g = aw.gesamt;
  const balken = (wert) => `<span class="zf-balken"><i style="width:${wert ? Math.round((wert / 5) * 100) : 0}%"></i></span>`;
  const monatName = (m) => { const [j, mo] = m.split('-'); return `${['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'][Number(mo) - 1]} ${j}`; };
  const tabelle = (zeilen, erste) => `<div class="karte tabelle-karte" style="margin-bottom:12px"><table class="ma-stunden">
    <thead><tr><th>${erste}</th><th>Antworten</th><th>Ø</th>${['Pünktl.', 'Sauber', 'Qualität', 'Preis'].map((l) => `<th>${l}</th>`).join('')}<th>Kritik</th></tr></thead>
    <tbody>${zeilen.map((z) => `<tr><td>${esc(z.titel)}</td><td>${z.anzahl}</td><td><b>${esc(zahl1(z.schnitt))}</b></td>${UMFRAGE_KRITERIEN.map(([k]) => `<td>${esc(zahl1(z.kriterien[k]))}</td>`).join('')}<td>${z.kritik || ''}</td></tr>`).join('')}</tbody></table></div>`;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Kundenzufriedenheit</h1>
    <p class="mute">Antworten aus den Umfragen nach dem Auftrag. Die Umfrage schlägt die Übersicht ${umfrageAbTagen(betrieb)} Tage nach der Zahlung vor${betrieb.umfrageAktiv === false ? ' – <b>zurzeit in den Firmendaten ausgeschaltet</b>' : ''}.</p>
    <div class="segment" role="radiogroup" aria-label="Zeitraum" style="grid-template-columns:repeat(3,1fr)">
      ${[['3', '3 Monate'], ['12', '12 Monate'], ['alle', 'Alle']].map(([k, l]) => `<label><input type="radio" name="zf-zeit" value="${k}" ${zfZeitraum === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}
    </div>
    <div class="kacheln" style="margin-bottom:12px">
      <div class="kachel"><span class="kachel-titel">Durchschnitt</span><b>${esc(zahl1(g.schnitt))} ★</b><span class="kachel-sub">${g.anzahl} Antwort${g.anzahl === 1 ? '' : 'en'}</span></div>
      <div class="kachel"><span class="kachel-titel">Rücklauf</span><b>${aw.ruecklauf === null ? '–' : `${aw.ruecklauf} %`}</b><span class="kachel-sub">${aw.offen} offen</span></div>
      <div class="kachel ${g.kritik ? 'warn' : ''}"><span class="kachel-titel">Kritik</span><b>${g.kritik}</b><span class="kachel-sub">Ø unter 4 oder 1–2 Sterne</span></div>
    </div>
    ${g.anzahl ? `
    <div class="label"><span>Je Kriterium</span></div>
    <div class="karte" style="padding:12px 14px"><div class="zf-krit">${UMFRAGE_KRITERIEN.map(([k, l]) => `<span>${esc(l)}</span>${balken(g.kriterien[k])}<b>${esc(zahl1(g.kriterien[k]))}</b>`).join('')}</div></div>
    <div class="label"><span>Je Monat</span></div>
    ${tabelle(aw.monate.map((m) => ({ ...m, titel: monatName(m.monat) })), 'Monat')}
    <div class="label"><span>Je Monteur</span></div>
    ${aw.monteure.length ? tabelle(aw.monteure.map((m) => ({ ...m, titel: m.name })), 'Monteur') : '<p class="mute klein">Noch keine Zuordnung: Monteure ergeben sich aus den erfassten Zeiten bzw. den Terminen am Projekt.</p>'}
    <div class="label"><span>Letzte Antworten</span></div>
    <div class="karte">${aw.letzte.map((x) => `
      <button type="button" class="zeile" data-zf-projekt="${esc(x.projekt.id)}"><span class="zeile-main">
        <span class="zeile-titel">${x.kritik ? '💬 ' : ''}${esc(kundenName(kundenById[x.projekt.kundeId]) || anzeigeTitel(x.projekt))} · <span class="zf-sterne">${sterneText(x.schnitt)}</span> ${esc(zahl1(x.schnitt))}</span>
        <span class="zeile-sub">${esc(formatDatum(x.datum))} · ${esc(anzeigeTitel(x.projekt))}${x.antwort.text ? ` · „${esc(x.antwort.text.slice(0, 90))}${x.antwort.text.length > 90 ? '…' : ''}“` : ''}</span>
      </span><span class="pfeil">›</span></button>`).join('')}</div>`
    : '<div class="leer"><p>Noch keine Antworten in diesem Zeitraum.</p><p class="mute">Nach bezahlter Rechnung erscheint auf der Übersicht „Zufriedenheit abfragen“. Du kannst die Umfrage auch im Projekt unter der Rechnung senden.</p></div>'}`;
  view.querySelectorAll('[name="zf-zeit"]').forEach((r) => r.addEventListener('change', () => { zfZeitraum = r.value; renderZufriedenheit(); }));
  view.querySelectorAll('[data-zf-projekt]').forEach((b) => b.addEventListener('click', () => {
    const p = projekte.find((x) => x.id === b.dataset.zfProjekt);
    if (p) umfrageSheet(p);
  }));
  synchronisiereUmfragen(projekte);
}

export async function renderAnlagen() {
  const kunden = (await store.list('kunden')).filter((k) => !k._geloescht);
  const st = renderAnlagen.stand ||= { nurFaellig: false, typ: '', suche: '' };
  const liste = anlagenUebersicht(kunden, heuteIso(), st);
  const gesamt = kunden.reduce((n, k) => n + (k.anlagen || []).length, 0);
  const faellig = anlagenUebersicht(kunden, heuteIso(), { nurFaellig: true }).length;
  view.innerHTML = `<h1 class="h1">Anlagen</h1>
    <p class="mute">Alle erfassten Anlagen deiner Kunden mit Prüf- und Wartungsfristen. Neue Anlagen legst du in der Kundenakte an.</p>
    ${gesamt ? '<button type="button" class="btn sekundaer" id="anl-qr" style="margin-bottom:10px">🏷 QR-Aufkleber für Anlagen</button>' : ''}
    <div class="chips-wrap">
      <button type="button" class="chip ${st.nurFaellig ? 'grau' : ''}" data-af="0">Alle ${gesamt}</button>
      <button type="button" class="chip ${st.nurFaellig ? '' : 'grau'}" data-af="1">Fällig (30 Tage) ${faellig}</button>
    </div>
    <div class="reihe">
      <label class="feld"><span>Art</span><select id="anl-typ"><option value="">alle</option>${Object.entries(ANLAGEN_TYPEN).map(([k, t]) => `<option value="${k}" ${st.typ === k ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
      <label class="feld"><span>Suche</span><input id="anl-suche" type="search" value="${esc(st.suche)}" placeholder="Kunde, Hersteller, Seriennr."></label>
    </div>
    ${liste.length ? `<div class="karte" id="anl-liste">${liste.map((x) => anlageZeile(x.anlage, x.kunde)).join('')}</div>` : `<p class="mute">${gesamt ? 'Keine Anlage passt zum Filter.' : 'Noch keine Anlagen erfasst. Öffne einen Kunden und tippe auf „＋ Anlage erfassen“.'}</p>`}`;
  view.querySelectorAll('[data-af]').forEach((b) => b.addEventListener('click', () => { st.nurFaellig = b.dataset.af === '1'; route(); }));
  view.querySelector('#anl-typ').addEventListener('change', (e) => { st.typ = e.target.value; route(); });
  const suche = view.querySelector('#anl-suche');
  let t = null;
  suche.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { st.suche = suche.value; route(); setTimeout(() => { const s2 = view.querySelector('#anl-suche'); s2?.focus(); s2?.setSelectionRange(s2.value.length, s2.value.length); }, 0); }, 350); });
  view.querySelectorAll('[data-anlage]').forEach((b) => b.addEventListener('click', () => anlageSheet(b.dataset.kunde, b.dataset.anlage)));
  view.querySelector('#anl-qr')?.addEventListener('click', () => anlagenQrSheet(kunden));
}

let serienStand = { filter: { art: 'info', typ: 'alle', kunden: 'alle' }, betreff: '', text: '{anrede}\n\n' };

let serienLaeuft = null;

export async function renderSerienmail() {
  const [kunden, projekte] = await Promise.all([store.list('kunden'), store.list('projekte')]);
  const st = serienStand;
  const f = st.filter;
  const r = serienEmpfaenger({ kunden, projekte, filter: f });
  const gruende = r.ausgeschlossen.reduce((m, x) => ({ ...m, [x.grund]: (m[x.grund] || 0) + 1 }), {});
  const verlauf = betrieb.serienmails || [];
  const gewerke = betrieb.gewerke || [];
  view.innerHTML = `${kopf({ zurueck: '#/kunden' })}
    <h1 class="h1">Serien-Mail</h1>
    <p class="mute">Eine E-Mail an viele Kunden – jede einzeln, mit persönlicher Anrede, über dein Gmail. Am Ende steht immer ein Abmelde-Hinweis; wer „Abmelden“ antwortet, bekommt in der Kundenakte „keine Werbe-Mails“.</p>
    <form id="smf" class="stack">
      <div class="label">1. Art</div>
      ${Object.entries(SERIEN_ARTEN).map(([k, a]) => `<label class="karte sm-art"><input type="radio" name="art" value="${k}" ${f.art === k ? 'checked' : ''}> <b>${esc(a.name)}</b><span class="mute klein">${esc(a.sub)}</span></label>`).join('')}
      ${f.art === 'werbung' ? '<p class="hinweis-band klein">Werbung per E-Mail nur mit ausdrücklicher Einwilligung – oder an Bestandskunden, die ihre E-Mail beim Auftrag angegeben haben, auf das Widerspruchsrecht hingewiesen wurden und nicht widersprochen haben (§ 7 Abs. 3 UWG; nur für ähnliche eigene Leistungen). Den Status pflegst du in der Kundenakte.</p>' : ''}
      <div class="label">2. Empfänger</div>
      <div class="reihe">
        <label class="feld"><span>Kunden</span><select name="typ"><option value="alle" ${f.typ === 'alle' ? 'selected' : ''}>Privat und Firmen</option><option value="privat" ${f.typ === 'privat' ? 'selected' : ''}>nur Privat</option><option value="firma" ${f.typ === 'firma' ? 'selected' : ''}>nur Firmen</option></select></label>
        <label class="feld"><span>Aufträge</span><select name="kunden"><option value="alle" ${f.kunden === 'alle' ? 'selected' : ''}>alle</option><option value="auftrag" ${f.kunden === 'auftrag' ? 'selected' : ''}>mit Auftrag</option><option value="ohneAuftrag" ${f.kunden === 'ohneAuftrag' ? 'selected' : ''}>ohne Auftrag</option></select></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>PLZ beginnt mit</span><input name="plz" value="${esc((f.plz || []).join ? (f.plz || []).join(', ') : f.plz || '')}" placeholder="z. B. 451, 452"></label>
        <label class="feld"><span>Ort enthält</span><input name="ort" value="${esc(f.ort || '')}"></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>Projekt seit</span><input type="date" name="seit" value="${esc(f.seit || '')}"></label>
        <label class="feld"><span>Gewerk im Projekt</span><input name="gewerk" list="sm-gewerke" value="${esc(f.gewerk || '')}"><datalist id="sm-gewerke">${gewerke.map((g) => `<option value="${esc(g)}">`).join('')}</datalist></label>
      </div>
      <details class="karte" id="sm-empf"><summary class="zeile" style="cursor:pointer"><span class="zeile-main"><span class="zeile-titel"><b id="sm-anzahl">${r.liste.length}</b> Empfänger${r.liste.length > MAX_EMPFAENGER ? ` <span class="marke rot">max. ${MAX_EMPFAENGER}</span>` : ''}</span>
        <span class="zeile-sub">${r.ausgeschlossen.length ? `${r.ausgeschlossen.length} ausgeschlossen: ${esc(Object.entries(gruende).map(([g, n]) => `${n}× ${g}`).join(', '))}` : 'niemand ausgeschlossen'}</span></span><span class="chev">›</span></summary>
        ${r.liste.slice(0, 300).map((x) => `<div class="zeile klein"><span class="zeile-main">${esc(kundenName(x.kunde))}</span><span class="mute">${esc(x.email)}</span></div>`).join('')}
        ${r.ausgeschlossen.length ? `<div class="label" style="padding:8px 12px 0">Ausgeschlossen</div>${r.ausgeschlossen.slice(0, 300).map((x) => `<a class="zeile klein" href="#/k/${encodeURIComponent(x.kunde.id)}"><span class="zeile-main">${esc(kundenName(x.kunde))}</span><span class="mute">${esc(x.grund)}</span></a>`).join('')}` : ''}
      </details>
      <div class="label">3. Nachricht</div>
      <label class="feld"><span>Betreff</span><input name="betreff" value="${esc(st.betreff)}" maxlength="150" required placeholder="z. B. Betriebsurlaub vom 22.12. bis 02.01."></label>
      <label class="feld"><span>Text</span><textarea name="text" rows="9" required>${esc(st.text)}</textarea></label>
      <div class="chips-wrap" id="sm-platzhalter">${Object.entries(PLATZHALTER).map(([k, t]) => `<button type="button" class="chip grau" data-ph="${k}" title="${esc(t)}">{${k}}</button>`).join('')}</div>
      <div id="sm-pruefung"></div>
      <div class="karte" style="padding:12px"><div class="mute klein">Vorschau${r.liste[0] ? ` für ${esc(kundenName(r.liste[0].kunde))}` : ''}</div><b id="sm-vb"></b><pre id="sm-vt" class="sm-vorschau"></pre></div>
      <button type="button" class="btn sekundaer block" id="sm-test" ${betrieb.email ? '' : 'disabled'}>Testmail an mich (${esc(betrieb.email || 'E-Mail in Firmendaten fehlt')})</button>
      <button type="submit" class="btn block" id="sm-senden">An ${r.liste.length} Empfänger senden</button>
    </form>
    <div id="sm-fortschritt"></div>
    ${verlauf.length ? `<div class="label" style="margin-top:18px">Gesendet</div><div class="karte">${verlauf.map((v) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(v.betreff)}</span><span class="zeile-sub">${esc(formatDatum(v.datum))} · ${esc(SERIEN_ARTEN[v.art]?.name || '')} · ${v.gesendet} gesendet${v.fehler ? ` · ${v.fehler} Fehler` : ''}${v.abgebrochen ? ' · abgebrochen' : ''}</span></span></div>`).join('')}</div>` : ''}`;
  const form = view.querySelector('#smf');
  const leseFilter = () => { const d = formularDaten(form); return { art: d.art, typ: d.typ, kunden: d.kunden, plz: d.plz, ort: d.ort, seit: d.seit, gewerk: d.gewerk }; };
  const merke = () => { serienStand = { ...serienStand, betreff: form.betreff.value, text: form.text.value }; };
  // Filter ändern → neu zeichnen (Text bleibt erhalten)
  for (const n of ['art', 'typ', 'kunden', 'plz', 'ort', 'seit', 'gewerk']) {
    form.querySelectorAll(`[name="${n}"]`).forEach((el) => el.addEventListener('change', () => { merke(); serienStand.filter = leseFilter(); route({ scroll: window.scrollY }); }));
  }
  const mitSig = signaturAktiv();
  const vorschau = () => {
    merke();
    const fehl = unbekanntePlatzhalter(form.betreff.value, form.text.value);
    view.querySelector('#sm-pruefung').innerHTML = fehl.length ? `<p class="hinweis-band warn klein">Unbekannte Platzhalter: ${esc(fehl.map((x) => `{${x}}`).join(', '))}</p>` : '';
    if (!r.liste[0]) { view.querySelector('#sm-vb').textContent = ''; view.querySelector('#sm-vt').textContent = 'Keine Empfänger.'; return; }
    const m = serienMail({ betreff: form.betreff.value, text: form.text.value, empf: r.liste[0], betrieb, mitSignatur: mitSig });
    view.querySelector('#sm-vb').textContent = m.betreff;
    view.querySelector('#sm-vt').textContent = m.text;
  };
  form.betreff.addEventListener('input', vorschau);
  form.text.addEventListener('input', vorschau);
  vorschau();
  view.querySelectorAll('[data-ph]').forEach((b) => b.addEventListener('click', () => {
    const t = form.text;
    const pos = t.selectionStart ?? t.value.length;
    t.value = `${t.value.slice(0, pos)}{${b.dataset.ph}}${t.value.slice(t.selectionEnd ?? pos)}`;
    t.focus();
    t.selectionStart = t.selectionEnd = pos + b.dataset.ph.length + 2;
    vorschau();
  }));
  const verbinde = async () => {
    if (mail.bereit()) return;
    await mail.vorbereiten();
    await mail.verbinden();
  };
  view.querySelector('#sm-test').addEventListener('click', async () => {
    try {
      pruefeSerie({ betreff: form.betreff.value, text: form.text.value, liste: r.liste.length ? r.liste : [{}] });
      await verbinde();
      const beispiel = r.liste[0] || { kunde: { vorname: 'Max', nachname: 'Mustermann', anrede: 'Herr' }, email: betrieb.email, letztesProjekt: null };
      const m = serienMail({ betreff: form.betreff.value, text: form.text.value, empf: beispiel, betrieb, mitSignatur: mitSig });
      await sendeMail({ an: betrieb.email, betreff: `[Test] ${m.betreff}`, text: m.text, antwortAn: betrieb.email || '' });
      toast(`Testmail an ${betrieb.email} gesendet`, 'ok');
    } catch (err) { toast(err.message, 'fehler'); }
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (serienLaeuft) return;
    try {
      pruefeSerie({ betreff: form.betreff.value, text: form.text.value, liste: r.liste });
      if (!(await bestaetigen(`„${form.betreff.value}“ jetzt an ${r.liste.length} Kunden senden? Jede Mail geht einzeln über dein Gmail (etwa ${Math.ceil((r.liste.length * PAUSE_MS) / 60000)} Min.).`, { ja: 'Senden', gefahr: false }))) return;
      await verbinde();
    } catch (err) { toast(err.message, 'fehler'); return; }
    const betreff = form.betreff.value;
    const text = form.text.value;
    const liste = r.liste.slice();
    const box = view.querySelector('#sm-fortschritt');
    serienLaeuft = { abbrechen: false };
    form.querySelectorAll('button, input, textarea, select').forEach((el) => { el.disabled = true; });
    let gesendet = 0;
    const fehler = [];
    const zeige = () => {
      box.innerHTML = `<div class="karte" style="padding:12px;margin-top:12px"><b>${gesendet + fehler.length} von ${liste.length}</b> · ${gesendet} gesendet${fehler.length ? `, ${fehler.length} Fehler` : ''}
        <div class="sm-balken"><span style="width:${Math.round(((gesendet + fehler.length) / liste.length) * 100)}%"></span></div>
        ${serienLaeuft ? '<button type="button" class="btn sekundaer block" id="sm-stopp">Abbrechen</button>' : ''}
        ${fehler.length ? `<details><summary class="mute klein">Fehler</summary>${fehler.map((x) => `<div class="klein">${esc(x.email)}: ${esc(x.fehler)}</div>`).join('')}</details>` : ''}</div>`;
      box.querySelector('#sm-stopp')?.addEventListener('click', () => { if (serienLaeuft) serienLaeuft.abbrechen = true; });
    };
    zeige();
    for (const empf of liste) {
      if (serienLaeuft.abbrechen) break;
      try {
        const m = serienMail({ betreff, text, empf, betrieb, mitSignatur: mitSig });
        await sendeMail({ an: m.an, betreff: m.betreff, text: m.text, antwortAn: betrieb.email || '' });
        gesendet += 1;
      } catch (err) {
        fehler.push({ email: empf.email, fehler: err.message });
        if (err.code === 'kein-token') break; // Google-Sitzung weg: nicht weiter versuchen
      }
      zeige();
      await new Promise((ok) => { setTimeout(ok, PAUSE_MS); });
    }
    const abgebrochen = serienLaeuft.abbrechen || gesendet + fehler.length < liste.length;
    serienLaeuft = null;
    await speichereBetrieb({ serienmails: serienProtokoll(betrieb.serienmails, { id: uid(), datum: heuteIso(), betreff, art: st.filter.art || 'info', gesendet, fehler: fehler.length, abgebrochen, empfaenger: liste.length }) });
    zeige();
    toast(`${gesendet} Mail${gesendet === 1 ? '' : 's'} gesendet${fehler.length ? `, ${fehler.length} Fehler` : ''}${abgebrochen ? ' (abgebrochen)' : ''}`, fehler.length || abgebrochen ? 'fehler' : 'ok');
    form.querySelectorAll('button, input, textarea, select').forEach((el) => { el.disabled = false; });
  });
}

let haSuche = '';

export async function renderHausakten() {
  const [kunden, projekte] = await Promise.all([store.list('kunden'), store.list('projekte')]);
  const alle = hausakten(kunden, projekte);
  const zeichne = () => {
    const q = haSuche.trim().toLowerCase();
    const liste = q ? alle.filter((h) => `${h.adresse} ${[...h.kunden, ...h.auftraggeber].map(kundenName).join(' ')}`.toLowerCase().includes(q)) : alle;
    view.querySelector('#ha-liste').innerHTML = liste.length ? liste.slice(0, 300).map((h) => `
      <a class="zeile" href="#/hausakte/${encodeURIComponent(h.schluessel)}"><span class="aufgabe-icon" aria-hidden="true">🏠</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(h.adresse)}</span><span class="zeile-sub">${esc([h.kunden.map(kundenName).join(', '), h.auftraggeber.length ? `Auftraggeber: ${h.auftraggeber.map(kundenName).join(', ')}` : ''].filter(Boolean).join(' · '))}</span></span>
        <span class="ha-zahlen mute klein">${h.kunden.length > 1 ? `<span class="marke">👥 ${h.kunden.length}</span> ` : ''}${h.projekte ? `${h.projekte} Auftr.` : ''}${h.anlagen ? ` · ${h.anlagen} Anl.` : ''}</span><span class="pfeil">›</span></a>`).join('')
      : `<p class="mute" style="padding:12px">${alle.length ? 'Keine Adresse gefunden.' : 'Noch keine Kunden mit Straße, Hausnummer und PLZ.'}</p>`;
  };
  const heute = heuteIso();
  const typName = (t) => (ANLAGEN_TYPEN[t] || ANLAGEN_TYPEN.sonstiges).name;
  const faellig = alle.slice(0, 2000).map((x) => {
    const h = hausakte(x.schluessel, { kunden, projekte, akte: [] });
    return h ? { h, punkte: faelligImHaus(h, { heute, typName }), san: sanierungImHaus(h, sanierungOptionen(heute, typName)) } : null;
  }).filter(Boolean);
  const sanierung = faellig.filter((x) => x.san.length).sort((a, b) => b.san.filter((y) => y.dringlichkeit === 'sofort').length - a.san.filter((y) => y.dringlichkeit === 'sofort').length || b.san.length - a.san.length);
  faellig.splice(0, faellig.length, ...faellig.filter((x) => x.punkte.length).sort((a, b) => a.punkte[0].naechste.localeCompare(b.punkte[0].naechste)));
  view.innerHTML = `${kopf({ zurueck: '#/kunden' })}<h1 class="h1">Hausakten</h1>
    <p class="mute" style="margin-top:-6px">Alles zu einem Haus an einem Ort – Aufträge, Anlagen, Prüfprotokolle, Fotos, Pläne und Dokumente. Bleibt erhalten, wenn Eigentümer oder Mieter wechseln.</p>
    ${faellig.length ? `<h2 class="h2">🔔 Prüfungen anbieten <small>${faellig.length}</small></h2>
      <div class="karte" id="ha-faellig" style="margin-bottom:14px">${faellig.slice(0, 30).map(({ h, punkte }) => `<a class="zeile" href="#/hausakte/${encodeURIComponent(h.schluessel)}"><span class="aufgabe-icon" aria-hidden="true">🔌</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(h.adresse)}</span><span class="zeile-sub">${esc(punkte.map((x) => x.titel).join(', '))}</span></span>
        <span class="marke ${punkte[0].ueberfaellig ? 'rot' : 'warn'}">${esc(formatDatum(punkte[0].naechste))}</span><span class="pfeil">›</span></a>`).join('')}</div>` : ''}
    ${sanierung.length ? `<h2 class="h2">🛠 Sanierungsbedarf <small>${sanierung.length}</small></h2>
      <div class="karte" id="ha-sanierung" style="margin-bottom:14px">${sanierung.slice(0, 30).map(({ h, san }) => `<a class="zeile" href="#/hausakte/${encodeURIComponent(h.schluessel)}"><span class="aufgabe-icon" aria-hidden="true">🛠</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(h.adresse)}</span><span class="zeile-sub">${esc(san.slice(0, 3).map((x) => x.titel).join(', '))}${san.length > 3 ? ' …' : ''}</span></span>
        <span class="marke ${san.some((x) => x.dringlichkeit === 'sofort') ? 'rot' : 'warn'}">${san.length}</span><span class="pfeil">›</span></a>`).join('')}</div>` : ''}
    <input class="suchfeld" id="ha-suche" type="search" placeholder="Straße, Ort oder Name …" value="${esc(haSuche)}" style="margin-bottom:10px">
    <div class="karte" id="ha-liste"></div>
    <p class="mute klein" style="margin-top:8px">Zu einem Haus gehören die Kunden mit dieser Anschrift und alle Aufträge, deren „Adresse der Baustelle“ dort liegt (leer = Adresse des Kunden). „Str.“ und „Straße“ gelten als gleich.</p>`;
  zeichne();
  view.querySelector('#ha-suche').addEventListener('input', (e) => { haSuche = e.target.value; zeichne(); });
}

export async function renderEmpfehlungen() {
  const e = empfehlungEinst();
  const [kunden, projekte] = await Promise.all([store.list('kunden'), store.list('projekte')]);
  const liste = empfehlungen(kunden, projekte);
  view.innerHTML = `${kopf({ zurueck: '#/kunden' })}
    <h1 class="h1">🤝 Kunden werben Kunden</h1>
    <p class="mute">Jeder Kunde hat einen eigenen Empfehlungscode. Er steht im Kundenportal und in der Bewertungsanfrage. Nennt ein neuer Kunde den Code (Anfrageformular oder beim Anlegen), wird er dem Werber zugeordnet. Hat der neue Kunde beauftragt, ist die Prämie fällig.</p>
    <form id="emp-f" class="stack">
      <label class="check"><input type="checkbox" name="aktiv" ${e.aktiv ? 'checked' : ''}> Empfehlungscodes nutzen (Portal und Bewertungsmail)</label>
      <label class="feld"><span>Prämie je geworbenem Auftrag (€)</span><input name="praemie" inputmode="decimal" value="${esc(String(e.praemie).replace('.', ','))}"></label>
      <label class="feld"><span>Text für den Kunden ({praemie} wird ersetzt)</span><textarea name="text" rows="3">${esc(e.text)}</textarea></label>
      <button class="btn block" type="submit">Speichern</button>
    </form>
    <h2 class="h2">Empfehlungen <small>${liste.reduce((s, x) => s + x.geworben.length, 0)}</small></h2>
    ${liste.length ? `<div class="karte" id="emp-liste">${liste.map((x) => `<div class="emp-werber">
      <div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(kundenName(x.werber))} <span class="mute klein">${esc(empfehlungsCode(x.werber))}</span>${x.offen ? ` <span class="marke warn">${x.offen} Prämie${x.offen === 1 ? '' : 'n'} offen</span>` : ''}</span></span></div>
      ${x.geworben.map((g) => `<div class="zeile emp-geworben"><span class="zeile-main"><span class="zeile-titel">→ ${esc(kundenName(g.kunde))}</span><span class="zeile-sub">${g.auftrag ? '✅ hat beauftragt' : 'noch kein Auftrag'}${g.praemie ? ` · Prämie ${esc(formatEuro(g.praemie.betrag))} am ${esc(formatDatum(g.praemie.datum))}` : ''}</span></span>
        ${g.auftrag && !g.praemie ? `<button type="button" class="btn klein" data-praemie="${esc(x.werber.id)}|${esc(g.kunde.id)}">Prämie vermerken</button>` : ''}</div>`).join('')}
    </div>`).join('')}</div>` : '<div class="leer"><div class="leer-icon">🤝</div><p>Noch keine Empfehlungen zugeordnet.</p></div>'}
    <p class="mute klein" style="margin-top:12px">${esc(EMPFEHLUNG_HINWEIS)}</p>`;
  view.querySelector('#emp-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try { await speichereBetrieb({ empfehlung: empfehlungEinstellungen({ ...d, aktiv: !!d.aktiv }) }); toast('Gespeichert', 'ok'); route({ scroll: window.scrollY }); } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelectorAll('[data-praemie]').forEach((b) => b.addEventListener('click', () => {
    const [wid, gid] = b.dataset.praemie.split('|');
    const werber = kunden.find((k) => k.id === wid);
    const s = sheet(`<h3>Prämie für ${esc(kundenName(werber))}</h3>
      <form id="pr-f" class="stack">
        <label class="feld"><span>Betrag (€)</span><input name="betrag" inputmode="decimal" value="${esc(String(e.praemie).replace('.', ','))}" required></label>
        <label class="feld"><span>Wie?</span><select name="art">${PRAEMIE_ARTEN.map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></label>
        <label class="feld"><span>Datum</span><input type="date" name="datum" value="${esc(heuteIso())}" required></label>
        <button class="btn block" type="submit">Vermerken</button>
      </form>`);
    s.querySelector('#pr-f').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const frisch = (await store.get('kunden', wid)) || werber;
        await speichereKunde(praemieVermerken(frisch, gid, formularDaten(ev.target)));
        schliesseSheet();
        toast('Prämie vermerkt', 'ok');
        route({ scroll: window.scrollY });
      } catch (err) { toast(err.message, 'fehler'); }
    });
  }));
}

export async function renderSchluessel() {
  const kunden = await store.list('kunden').catch(() => []);
  const heute = heuteIso();
  const liste = schluesselUebersicht(kunden, { heute, tageMax: schluesselTage() });
  const draussen = liste.filter((x) => x.s.ort === 'ma');
  const imBuero = liste.filter((x) => x.s.ort === 'buero');
  const rest = liste.filter((x) => x.s.ort === 'kunde' || x.s.ort === 'verloren');
  const z = (x) => schluesselZeile(x.s, x.kunde, { heute });
  view.innerHTML = `${kopf({ zurueck: '#/kunden' })}
    <h1 class="h1">🔑 Schlüssel</h1>
    <p class="mute">Kundenschlüssel und Transponder mit Nummer: wer hat welchen Schlüssel seit wann? Ausgabe mit Unterschrift des Mitarbeiters, Rückgabe ins Büro oder an den Kunden. Neue Schlüssel legst du in der Kundenakte an.</p>
    ${draussen.length ? `<h2 class="h2">Bei Mitarbeitern <small>${draussen.length}${draussen.some((x) => x.ueberfaellig) ? ` · ${draussen.filter((x) => x.ueberfaellig).length} überfällig` : ''}</small></h2><div class="karte" id="sl-draussen">${draussen.map(z).join('')}</div>` : ''}
    ${imBuero.length ? `<h2 class="h2">Im Büro <small>${imBuero.length}</small></h2><div class="karte" id="sl-buero">${imBuero.map(z).join('')}</div>` : ''}
    ${!liste.length ? '<div class="leer"><div class="leer-icon">🔑</div><p>Noch keine Schlüssel erfasst. In der Kundenakte unter „Schlüssel“ anlegen.</p></div>' : ''}
    ${rest.length ? `<details class="mehr-felder"><summary>Zurückgegeben / verloren (${rest.length})</summary><div class="karte">${rest.map(z).join('')}</div></details>` : ''}
    <form id="sl-einst" class="reihe" style="margin-top:14px;align-items:flex-end"><label class="feld"><span>Erinnern, wenn ein Schlüssel länger draußen ist als (Tage)</span><input name="tage" inputmode="numeric" value="${esc(String(schluesselTage()))}"></label><button class="btn sekundaer" type="submit">Speichern</button></form>
    <p class="mute klein">${esc(SCHLUESSEL_HINWEIS)}</p>`;
  bindeSchluesselZeilen(kunden);
  view.querySelector('#sl-einst').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const t = Math.round(Number(formularDaten(ev.target).tage));
    if (!(t >= 1 && t <= 365)) { toast('Bitte 1 bis 365 Tage angeben.', 'fehler'); return; }
    await speichereBetrieb({ schluesselTage: t });
    toast('Gespeichert', 'ok');
    route({ scroll: window.scrollY });
  });
}

export async function renderReferenzen() {
  const umfang = renderReferenzen.umfang || '';
  const [projekte, kunden, akte] = await Promise.all([store.list('projekte'), store.list('kunden').catch(() => []), store.list('akte').catch(() => [])]);
  const { liste, gesperrt } = referenzListe(projekte, kunden, { umfang });
  const fotoAnzahl = {};
  for (const a of akte) if (a.art === 'foto' && a.projektId && !a._geloescht) fotoAnzahl[a.projektId] = (fotoAnzahl[a.projektId] || 0) + 1;
  const kandidaten = referenzKandidaten(projekte, kunden, fotoAnzahl).slice(0, 10);
  const fotoUrl = Object.fromEntries(akte.filter((a) => a.art === 'foto').map((a) => [a.id, a.url]));
  const mitFreigabe = kunden.filter(freigabeAktiv).length;
  view.innerHTML = `${kopf({ zurueck: '#/kunden' })}
    <h1 class="h1">🖼 Referenzen</h1>
    <p class="mute">Fotos abgeschlossener Aufträge als Referenz – nur mit unterschriebener Einwilligung des Kunden (in der Kundenakte). Als PDF fürs Angebot oder für Gespräche.</p>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">Referenzen</span><b>${liste.length}</b></div><div class="kachel"><span class="kachel-titel">Kunden mit Freigabe</span><b>${mitFreigabe}</b></div></div>
    ${gesperrt.length ? `<p class="hinweis-band">⚠ Freigabe widerrufen: ${gesperrt.map((x) => esc(anzeigeTitel(x.p))).join(', ')} – Referenz entfernen und Fotos löschen!</p>` : ''}
    <div class="chips-wrap"><button type="button" class="chip ${umfang ? 'grau' : ''}" data-ref-u="">Alle</button>${FREIGABE_UMFANG.map(([k, t]) => `<button type="button" class="chip ${umfang === k ? '' : 'grau'}" data-ref-u="${k}">${esc(t.replace(/^In |^Auf /, ''))}</button>`).join('')}</div>
    ${liste.length ? `<div class="ref-liste" id="ref-liste">${liste.map(({ p, kunde, ref }) => `<a class="ref-karte" href="#/p/${encodeURIComponent(p.id)}">${fotoUrl[ref.fotos.find((f) => f.phase === 'nachher')?.id || ref.fotos[0]?.id] ? `<img src="${esc(fotoUrl[ref.fotos.find((f) => f.phase === 'nachher')?.id || ref.fotos[0]?.id])}" alt="" loading="lazy">` : ''}<b>${esc(ref.titel)}</b><span class="mute klein">${esc(referenzOrt(kunde, { kundenName }))} · ${esc(referenzDatum(p))}</span></a>`).join('')}</div>
      <button type="button" class="btn block" id="ref-pdf" style="margin-top:12px">📄 Referenzliste als PDF</button>` : '<div class="leer"><div class="leer-icon">🖼</div><p>Noch keine Referenzen.</p></div>'}
    ${kandidaten.length ? `<h2 class="h2">Vorschläge</h2><p class="mute klein">Abgenommene Aufträge mit Fotos, Kunde hat zugestimmt:</p><div class="karte">${kandidaten.map((p) => `<a class="zeile" href="#/p/${encodeURIComponent(p.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(p))}</span><span class="zeile-sub">${fotoAnzahl[p.id]} Fotos · Abnahme ${esc(formatDatum(p.abnahme?.datum))}</span></span><span class="pfeil">›</span></a>`).join('')}</div>` : ''}
    <p class="mute klein">${esc(REFERENZ_HINWEIS)}</p>`;
  view.querySelectorAll('[data-ref-u]').forEach((b) => b.addEventListener('click', () => { renderReferenzen.umfang = b.dataset.refU; route(); }));
  view.querySelector('#ref-pdf')?.addEventListener('click', () => {
    pdfSheet({
      titel: 'Referenzliste', untertitel: `${liste.length} Referenzen`, kunde: null,
      erzeuge: async () => {
        const eintraege = [];
        for (const { p, kunde, ref } of liste.slice(0, 20)) {
          const bilder = [];
          for (const f of ref.fotos.slice(0, 2)) { const b = fotoUrl[f.id] ? await fotoAlsDataUrl(fotoUrl[f.id], 800) : null; if (b) bilder.push({ bild: b, phase: f.phase }); }
          eintraege.push({ titel: ref.titel, ort: referenzOrt(kunde, { kundenName }), datum: referenzDatum(p), text: ref.text, leistungen: ref.leistungen, fotos: bilder });
        }
        return (await import('../pdf.js')).referenzenPdf({ betrieb, eintraege });
      },
    });
  });
}

export async function renderRueckgewinnung() {
  const heute = heuteIso();
  const st = renderRueckgewinnung.stand ||= { monate: 24, minUmsatz: 0 };
  const [kunden, projekte] = await Promise.all([store.list('kunden').catch(() => []), store.list('projekte').catch(() => [])]);
  const liste = kundenRueckgewinnung({ kunden, projekte, heute, monate: st.monate, minUmsatz: st.minUmsatz });
  const aktiv = liste.filter((x) => !x.pausiertBis);
  const pausiert = liste.filter((x) => x.pausiertBis);
  const zeile = (x) => `<button type="button" class="zeile" data-kunde="${esc(x.kunde.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(x.name)}</span><span class="zeile-sub">${esc([`letzter Auftrag ${formatDatum(x.letzterAuftrag)}`, `Umsatz ${formatEuro(x.umsatz)}`, x.anlaesse[0]?.typ !== 'allgemein' ? x.anlaesse[0]?.text : '', x.pausiertBis ? `angeschrieben, Pause bis ${formatDatum(x.pausiertBis)}` : ''].filter(Boolean).join(' · '))}</span></span><span class="marke ${x.werbung.mail ? 'ok' : ''}" title="${esc(x.werbung.grund)}">${x.werbung.mail ? '✉️' : '📞'}</span></button>`;
  view.innerHTML = `${kopf({ zurueck: '#/kunden' })}
    <h1 class="h1">📞 Kunden zurückgewinnen</h1>
    <p class="mute">Kunden ohne Auftrag seit längerer Zeit – sortiert nach früherem Umsatz und dem Alter ihrer Anlagen (Rauchmelder, Zählerschrank, PV …). Für jeden gibt es einen Anlass mit Mailvorschlag; der Kontakt wird in der Kundenakte vermerkt.</p>
    <div class="reihe"><label class="feld"><span>Ohne Auftrag seit</span><select id="rg-monate">${[12, 18, 24, 36, 60].map((n) => `<option value="${n}" ${n === st.monate ? 'selected' : ''}>${n} Monaten</option>`).join('')}</select></label>
      <label class="feld"><span>Umsatz mindestens</span><select id="rg-umsatz">${[0, 500, 2000, 5000, 10000].map((n) => `<option value="${n}" ${n === st.minUmsatz ? 'selected' : ''}>${n ? formatEuro(n) : 'egal'}</option>`).join('')}</select></label></div>
    ${aktiv.length ? `<h2 class="h2">Anschreiben oder anrufen <small>${aktiv.length}</small></h2><div class="karte" id="rg-liste">${aktiv.slice(0, 100).map(zeile).join('')}</div>` : '<p class="hinweis-band ok">Keine Kunden in dieser Auswahl.</p>'}
    ${pausiert.length ? `<details style="margin-top:10px"><summary class="mute">Kürzlich kontaktiert (${pausiert.length})</summary><div class="karte">${pausiert.map(zeile).join('')}</div></details>` : ''}
    <p class="mute klein">✉️ = Werbe-Mail erlaubt, 📞 = ohne Einwilligung lieber anrufen oder Brief. ${esc(RG_HINWEIS)}</p>`;
  view.querySelector('#rg-monate').addEventListener('change', (ev) => { st.monate = Number(ev.target.value); route(); });
  view.querySelector('#rg-umsatz').addEventListener('change', (ev) => { st.minUmsatz = Number(ev.target.value); route(); });
  view.querySelectorAll('[data-kunde]').forEach((b) => b.addEventListener('click', () => rueckgewinnSheet(liste.find((x) => x.kunde.id === b.dataset.kunde))));
}

function rueckgewinnSheet(x) {
  if (!x) return;
  let anlass = x.anlaesse[0];
  const s = sheet(`<h3>📞 ${esc(x.name)}</h3>
    <p class="mute" style="margin-top:-8px">Letzter Auftrag ${esc(formatDatum(x.letzterAuftrag))} (vor ${x.monateSeit} Monaten) · Umsatz ${esc(formatEuro(x.umsatz))}${x.kunde.telefon ? ` · <a href="tel:${esc(x.kunde.telefon)}">${esc(x.kunde.telefon)}</a>` : ''}</p>
    <div class="label">Anlass</div>
    <div class="karte">${x.anlaesse.map((a, i) => `<label class="zeile check-zeile"><input type="radio" name="rg-anlass" value="${i}" ${i === 0 ? 'checked' : ''}><span class="zeile-main">${esc(a.text)}</span></label>`).join('')}</div>
    <p class="${x.werbung.mail ? 'mute klein' : 'hinweis-band klein'}">${x.werbung.mail ? `✉️ Werbe-Mail erlaubt: ${esc(x.werbung.grund)}` : `📞 Keine Werbe-Mail: ${esc(x.werbung.grund)}. Lieber anrufen oder einen Brief schicken.`}</p>
    <label class="feld"><span>Betreff</span><input id="rg-betreff"></label>
    <label class="feld"><span>Text</span><textarea id="rg-text" rows="10"></textarea></label>
    <div class="stack">
      ${x.werbung.mail ? '<button type="button" class="btn block" id="rg-mail">✉️ Mail öffnen und vermerken</button>' : ''}
      <button type="button" class="btn sekundaer block" id="rg-anruf">📞 Angerufen – vermerken</button>
      <button type="button" class="btn sekundaer block" id="rg-brief">✉️ Brief geschickt – vermerken</button>
      <button type="button" class="btn sekundaer block" id="rg-kein">🚫 Kein Interesse – nicht mehr vorschlagen</button>
      <a class="btn sekundaer block" href="#/k/${esc(x.kunde.id)}">Kundenakte öffnen</a>
    </div>`);
  const fuelle = () => { const m = rueckgewinnMail({ kunde: x.kunde, anlass, betrieb }); s.querySelector('#rg-betreff').value = m.betreff; s.querySelector('#rg-text').value = m.text; };
  s.querySelectorAll('[name="rg-anlass"]').forEach((r) => r.addEventListener('change', () => { anlass = x.anlaesse[Number(r.value)]; fuelle(); }));
  fuelle();
  const vermerke = async (art, kontaktArt, text) => {
    const aktuell = (await store.get('kunden', x.kunde.id)) || x.kunde;
    await store.put('kunden', rueckgewinnVermerk(aktuell, { am: new Date().toISOString(), art, anlass: anlass?.typ || '' }));
    if (kontaktArt) await store.put('akte', kontaktEintrag({ id: uid(), kundeId: x.kunde.id, art: kontaktArt, text, von: meinName() }));
  };
  s.querySelector('#rg-mail')?.addEventListener('click', async () => {
    const betreff = s.querySelector('#rg-betreff').value;
    const text = s.querySelector('#rg-text').value;
    location.href = `mailto:${encodeURIComponent(x.kunde.email || '')}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text)}`;
    try { await vermerke('mail', 'mail', `Rückgewinnung per Mail: ${betreff}`); toast('Vermerkt – bitte im Mailprogramm senden', 'ok'); setTimeout(() => { schliesseSheet(); route({ scroll: window.scrollY }); }, 300); } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#rg-anruf').addEventListener('click', async () => {
    const notiz = window.prompt('Ergebnis des Anrufs (kurz):', anlass?.text || '');
    if (notiz === null) return;
    try { await vermerke('anruf', 'anruf-raus', `Rückgewinnung: ${notiz || anlass?.text || 'angerufen'}`); schliesseSheet(); toast('Vermerkt', 'ok'); route({ scroll: window.scrollY }); } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#rg-brief').addEventListener('click', async () => {
    try { await vermerke('brief', 'mail', `Rückgewinnung per Brief: ${s.querySelector('#rg-betreff').value}`); schliesseSheet(); toast('Vermerkt', 'ok'); route({ scroll: window.scrollY }); } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#rg-kein').addEventListener('click', async () => {
    try { await vermerke('kein', 'sonstiges', 'Rückgewinnung: kein Interesse – nicht mehr vorschlagen'); schliesseSheet(); toast('Wird nicht mehr vorgeschlagen', 'ok'); route({ scroll: window.scrollY }); } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderZahlungsmoral() {
  const heute = heuteIso();
  const [kunden, projekte] = await Promise.all([store.list('kunden'), store.list('projekte')]);
  const liste = zahlungsmoralListe(kunden, projekte, { heute });
  const st = renderZahlungsmoral.stand ||= { filter: 'schlecht' };
  const zeigen = st.filter === 'schlecht' ? liste.filter((x) => x.moral.ampel !== 'gruen') : liste;
  const z = { rot: liste.filter((x) => x.moral.ampel === 'rot').length, gelb: liste.filter((x) => x.moral.ampel === 'gelb').length, gruen: liste.filter((x) => x.moral.ampel === 'gruen').length };
  view.innerHTML = `${kopf({ zurueck: '#/kunden' })}
    <h1 class="h1">💳 Zahlungsmoral</h1>
    <p class="mute">Wie schnell zahlen deine Kunden? Aus allen Rechnungen und Abschlägen: Zahlungsdauer, Verspätung, Mahnungen und was gerade überfällig ist. Bei schlechter Zahlungsmoral schlägt die App beim nächsten Angebot eine Anzahlung oder Vorkasse vor.</p>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">🔴 Schlecht</span><b class="${z.rot ? 'rot' : ''}">${z.rot}</b></div><div class="kachel"><span class="kachel-titel">🟡 Oft spät</span><b>${z.gelb}</b></div><div class="kachel"><span class="kachel-titel">🟢 Zuverlässig</span><b class="gruen">${z.gruen}</b></div></div>
    <div class="segment" role="radiogroup" aria-label="Filter" style="margin-top:10px">${[['schlecht', 'Rot & gelb'], ['alle', 'Alle']].map(([k, t]) => `<label><input type="radio" name="zm-filter" value="${k}" ${st.filter === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
    ${zeigen.length ? `<div class="karte" id="zm-liste" style="margin-top:10px">${zeigen.map(({ kunde, moral }) => `<a class="zeile" href="#/k/${encodeURIComponent(kunde.id)}" data-zm="${esc(kunde.id)}"><span class="aufgabe-icon" aria-hidden="true">${MORAL_AMPEL[moral.ampel].icon}</span><span class="zeile-main"><span class="zeile-titel">${esc(kundenName(kunde))}</span><span class="zeile-sub">${esc([`${moral.anzahl} Rechnung${moral.anzahl === 1 ? '' : 'en'}`, moral.bezahlt ? `Ø ${moral.schnittTage} Tage` : '', moral.verspaetungTage ? `Ø ${moral.verspaetungTage} Tage zu spät` : '', moral.gemahnt ? `${moral.gemahnt}× gemahnt` : ''].filter(Boolean).join(' · '))}</span></span>${moral.ueberfaelligBetrag ? `<span class="betrag rot">${esc(formatEuro(moral.ueberfaelligBetrag))}</span>` : '<span class="pfeil">›</span>'}</a>`).join('')}</div>` : `<p class="hinweis-band ok" style="margin-top:10px">✓ ${liste.length ? 'Alle Kunden zahlen zuverlässig.' : 'Noch keine Rechnungen – die Auswertung füllt sich mit der Zeit.'}</p>`}`;
  view.querySelectorAll('[name="zm-filter"]').forEach((r) => r.addEventListener('change', () => { st.filter = r.value; route(); }));
}

export async function renderAbcanalyse() {
  const st = renderAbcanalyse.stand ||= { monate: 12, sortierung: 'umsatz', filter: '' };
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
  const a = abcAnalyse(projekte, { kunden, heute: heuteIso(), monate: st.monate, betrieb, sortierung: st.sortierung });
  const liste = st.filter ? a.kunden.filter((x) => x.klasse === st.filter) : a.kunden;
  const anteil = (k) => { const u = a.kunden.filter((x) => x.klasse === k).reduce((n, x) => n + x.umsatz, 0); return a.gesamt ? Math.round((u / a.gesamt) * 100) : 0; };
  view.innerHTML = `${kopf({ zurueck: '#/profil/kunden' })}
    <h1 class="h1">🔠 Kunden-ABC-Analyse</h1>
    <p class="mute">A-Kunden bringen zusammen die ersten 80 % des Umsatzes, B-Kunden die nächsten 15 %, C-Kunden den Rest. Netto, nach Rechnungsdatum.</p>
    <div class="segment" role="radiogroup" aria-label="Zeitraum"><label><input type="radio" name="abc-m" value="12" ${st.monate === 12 ? 'checked' : ''}><span>12 Monate</span></label><label><input type="radio" name="abc-m" value="36" ${st.monate === 36 ? 'checked' : ''}><span>36 Monate</span></label></div>
    <div class="segment" role="radiogroup" aria-label="Sortierung" style="margin-top:6px"><label><input type="radio" name="abc-s" value="umsatz" ${st.sortierung === 'umsatz' ? 'checked' : ''}><span>nach Umsatz</span></label><label><input type="radio" name="abc-s" value="db" ${st.sortierung === 'db' ? 'checked' : ''}><span>nach Deckungsbeitrag</span></label></div>
    <div class="kacheln" style="margin-top:10px">${['A', 'B', 'C'].map((k) => `<button type="button" class="kachel abc-kachel ${st.filter === k ? 'aktiv' : ''}" data-abc-filter="${k}"><span class="kachel-titel">${ABC_TEXT[k]}</span><b><span class="abc-marke abc-${k}">${k}</span> ${a.anzahl[k]}</b><small class="mute">${anteil(k)} % vom Umsatz</small></button>`).join('')}</div>
    <p class="mute klein">Umsatz gesamt ${esc(formatEuro(a.gesamt))} · Deckungsbeitrag ${esc(formatEuro(a.gesamtDb))}${st.filter ? ` · gefiltert: ${ABC_TEXT[st.filter]} <button type="button" class="link-btn" id="abc-alle">alle zeigen</button>` : ''}</p>
    ${liste.length ? `<div class="karte" id="abc-liste">${liste.map((x) => `<a class="zeile" href="#/k/${encodeURIComponent(x.kundeId)}">
      <span class="abc-marke abc-${x.klasse}">${x.klasse}</span>
      <span class="zeile-main"><span class="zeile-titel">${esc(x.name)}</span><span class="zeile-sub">${x.auftraege} Auftr${x.auftraege === 1 ? 'ag' : 'äge'} · DB ${esc(formatEuro(x.db))}${x.dbQuote !== null ? ` (${esc(formatMenge(x.dbQuote))} %)` : ''}${x.trend !== null ? ` · <span class="${x.trend >= 0 ? 'gruen' : 'rot'}">${x.trend >= 0 ? '▲' : '▼'} ${esc(formatMenge(Math.abs(x.trend)))} %</span>` : ''} · letzte Rechnung ${esc(formatDatum(x.letzte))}</span></span>
      <span class="zeile-wert">${esc(formatEuro(x.umsatz))}<small class="mute">${esc(formatMenge(x.anteil))} %</small></span></a>`).join('')}</div>` : '<p class="leer">Keine Kunden mit Umsatz im Zeitraum.</p>'}
    <div class="reihe" style="margin-top:10px"><button type="button" class="btn sekundaer" id="abc-csv">CSV</button>${mail.verfuegbar ? '<a class="btn sekundaer" href="#/serienmail">Serien-Mail</a>' : ''}<a class="btn sekundaer" href="#/rueckgewinnung">Rückgewinnung</a></div>
    <p class="mute klein">Tipp: A-Kunden bei Terminen und Rückrufen bevorzugen, B-Kunden mit Angeboten (Wartung, Sicherheitscheck) ausbauen, bei C-Kunden auf Mindestauftrag und Anfahrt achten.</p>`;
  view.querySelectorAll('[name="abc-m"]').forEach((r) => r.addEventListener('change', () => { st.monate = Number(r.value); route(); }));
  view.querySelectorAll('[name="abc-s"]').forEach((r) => r.addEventListener('change', () => { st.sortierung = r.value; route(); }));
  view.querySelectorAll('[data-abc-filter]').forEach((b) => b.addEventListener('click', () => { st.filter = st.filter === b.dataset.abcFilter ? '' : b.dataset.abcFilter; route(); }));
  view.querySelector('#abc-alle')?.addEventListener('click', () => { st.filter = ''; route(); });
  view.querySelector('#abc-csv').addEventListener('click', () => plattform.speichere(new Blob([abcCsv({ ...a, kunden: liste })], { type: 'text/csv;charset=utf-8' }), `ABC-Analyse_${st.monate}M_${heuteIso()}.csv`));
}

export async function renderDubletten() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const kunden = (await store.list('kunden')).filter((k) => !k._geloescht);
  const paare = dublettenFinden(kunden, { ignoriert: betrieb.dublettenIgnoriert || [] });
  const adr = (k) => [k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const karte = (k) => `<span class="zeile-main"><span class="zeile-titel">${esc(kundenName(k))}${k.nummer ? ` <span class="mute klein">${esc(k.nummer)}</span>` : ''}</span><span class="zeile-sub">${esc([adr(k), k.email, k.telefon].filter(Boolean).join(' · ') || '–')}</span></span>`;
  view.innerHTML = `${kopf({ zurueck: '#/kunden' })}
    <h1 class="h1">👥 Doppelte Kunden</h1>
    <p class="mute">Vergleicht Name, E-Mail, Telefon und Adresse (Schreibweisen wie „Str.“/„Straße“, „+49“/„0“ und Rechtsformen werden angeglichen). Beim Zusammenführen ziehen Aufträge, Rechnungen, Anlagen, Akte, Verträge, Termine und Aufgaben zum verbleibenden Kunden um.</p>
    <p id="dub-anzahl"><b>${paare.length}</b> mögliche Dublette${paare.length === 1 ? '' : 'n'} bei ${kunden.length} Kunden</p>
    <div id="dub-liste">${paare.map((x, i) => `<div class="karte" style="margin-top:10px;padding:6px 10px" data-dub="${i}">
      <div class="zeile">${karte(x.a)}</div><div class="zeile">${karte(x.b)}</div>
      <p class="mute klein" style="margin:4px 0">${esc(x.gruende.join(' · '))}</p>
      <div class="reihe"><button type="button" class="btn klein" data-dub-merge="${i}">Zusammenführen</button><button type="button" class="btn sekundaer klein" data-dub-ign="${i}">Keine Dublette</button></div></div>`).join('') || '<p class="mute">Keine Dubletten gefunden. 🎉</p>'}</div>`;
  view.querySelectorAll('[data-dub-ign]').forEach((b) => b.addEventListener('click', async () => {
    const x = paare[Number(b.dataset.dubIgn)];
    await speichereBetrieb({ dublettenIgnoriert: [...(betrieb.dublettenIgnoriert || []), [x.a.id, x.b.id]].slice(-500) });
    toast('Gemerkt', 'ok'); route({ scroll: window.scrollY });
  }));
  view.querySelectorAll('[data-dub-merge]').forEach((b) => b.addEventListener('click', () => dublettenSheet(paare[Number(b.dataset.dubMerge)])));
}

async function dublettenSheet(paar) {
  const sammlungen = {};
  for (const n of DUB_SAMMLUNGEN) sammlungen[n] = await store.list(n).catch(() => []);
  const zaehle = (id) => verweiseZaehlen(sammlungen, id);
  const text = (z) => Object.entries(z).map(([n, c]) => `${c} ${n}`).join(', ') || 'keine Verweise';
  const s = sheet(`<h3>Kunden zusammenführen</h3>
    <p class="mute" style="margin-top:-6px">Welcher Kunde bleibt? Leere Felder werden aus dem anderen ergänzt, Listen (Anlagen, Ansprechpartner …) vereint.</p>
    <form id="dubf" class="stack">${[paar.a, paar.b].map((k, i) => `<label class="check"><input type="radio" name="haupt" value="${esc(k.id)}" ${i === 0 ? 'checked' : ''}> <span><b>${esc(kundenName(k))}</b>${k.nummer ? ` (${esc(k.nummer)})` : ''}<br><span class="mute klein">${esc(text(zaehle(k.id)))}</span></span></label>`).join('')}
      <button class="btn block" type="submit">Zusammenführen</button></form>
    <p class="mute klein">Der andere Kunde wird danach gelöscht; seine Nummer steht im Feld „zusammengeführt“ des verbleibenden Kunden.</p>`);
  s.querySelector('#dubf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const hauptId = formularDaten(ev.target).haupt;
    const haupt = hauptId === paar.a.id ? paar.a : paar.b;
    const dup = hauptId === paar.a.id ? paar.b : paar.a;
    if (!(await bestaetigen(`„${kundenName(dup)}“ in „${kundenName(haupt)}“ übernehmen und danach löschen?`, { ja: 'Zusammenführen' }))) return;
    try {
      const { kunde } = kundenZusammenfuehren(await store.get('kunden', haupt.id) || haupt, await store.get('kunden', dup.id) || dup);
      await store.put('kunden', { ...kunde, geaendertAm: new Date().toISOString() });
      let n = 0;
      for (const [name, docs] of Object.entries(sammlungen)) {
        for (const d of docs) {
          const neu = verweisUmhaengen(d, dup.id, haupt.id);
          if (!neu) continue;
          if (name === 'termine' && !tafel.eigen) continue;
          await store.put(name, neu); n++;
        }
      }
      await store.remove('kunden', dup.id);
      toast(`Zusammengeführt – ${n} Verweis${n === 1 ? '' : 'e'} umgehängt`, 'ok');
      schliesseSheet(); route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderVerbrauch() {
  // Lazy Loading (Runde 36)
  const { VB_HINWEIS, verbrauchCsvLesen, verbrauchAnalyse, verbrauchVorschlaege, analyseSpeichern } = await import('../verbrauch.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const st = renderVerbrauch.stand ||= { kundeId: '', analyse: null, datei: '' };
  const kunden = (await store.list('kunden')).filter((k) => !k._geloescht).sort((a, b) => kundenName(a).localeCompare(kundenName(b), 'de'));
  const kunde = kunden.find((k) => k.id === st.kundeId) || null;
  const a = st.analyse || (kunde?.verbrauchsanalysen || []).at(-1) || null;
  const v = a ? verbrauchVorschlaege(a, { gewerbe: !!kunde?.firma }) : [];
  const zahlD = (n, s = '') => (n === null || n === undefined ? '–' : `${formatMenge(n)}${s}`);
  const max = a?.profil ? Math.max(...a.profil, 0.001) : 1;
  view.innerHTML = `${kopf({ zurueck: '#/kunden' })}
    <h1 class="h1">📈 Verbrauchsanalyse</h1>
    <p class="mute">Lastgang (15-Minuten- oder Stundenwerte), Tageswerte oder Zählerstände als CSV vom Netzbetreiber, Messstellenbetreiber oder Smart Meter einlesen. Gespeichert werden nur die Kennzahlen am Kunden, nicht die Messwerte.</p>
    <label class="feld"><span>Kunde (optional)</span><select id="vb-kunde"><option value="">– ohne Kunde –</option>${kunden.map((k) => `<option value="${esc(k.id)}" ${k.id === st.kundeId ? 'selected' : ''}>${esc(kundenName(k))}</option>`).join('')}</select></label>
    <label class="btn block" style="margin-top:6px">📄 CSV einlesen<input type="file" id="vb-datei" accept=".csv,text/csv,text/plain" hidden></label>
    <div id="vb-ergebnis">${a ? `
      <p class="mute klein" style="margin-top:10px">${esc(formatDatum(a.von))} – ${esc(formatDatum(a.bis))} · ${esc(formatMenge(a.tage))} Tage${a.datei ? ` · ${esc(a.datei)}` : ''}</p>
      <div class="kacheln">
        <div class="kachel"><span class="kachel-titel">im Jahr (hochgerechnet) · ≈ ${esc(formatEuro(a.kostenJahr))}</span><b id="vb-jahr">${esc(zahlD(Math.round(a.jahr)))} kWh</b></div>
        <div class="kachel"><span class="kachel-titel">Grundlast nachts</span><b id="vb-grundlast">${esc(zahlD(a.grundlastW))} W</b></div>
        <div class="kachel"><span class="kachel-titel">Spitze${a.spitzeAm ? ` ${esc(a.spitzeAm.slice(8, 10))}.${esc(a.spitzeAm.slice(5, 7))}. ${esc(a.spitzeAm.slice(11))}` : ''}</span><b id="vb-spitze">${esc(zahlD(a.spitzeKw))} kW</b></div>
      </div>
      ${a.profil ? `<h2 class="h2">Tagesprofil <small>Ø kW je Stunde</small></h2><div class="vb-profil" id="vb-profil" style="display:flex;align-items:flex-end;gap:2px;height:90px">${a.profil.map((x, h) => `<span title="${h}:00 – ${esc(formatMenge(x))} kW" style="flex:1;background:var(--akzent, #2563eb);opacity:${h >= 8 && h < 18 ? 0.9 : 0.5};height:${Math.max(2, Math.round(x / max * 88))}px;border-radius:2px 2px 0 0"></span>`).join('')}</div><p class="mute klein">0 Uhr … 23 Uhr · Tag (8–18 Uhr) ${a.tagAnteil !== null ? `${Math.round(a.tagAnteil * 100)} %` : '–'} · Abend (17–23 Uhr) ${a.abendAnteil !== null ? `${Math.round(a.abendAnteil * 100)} %` : '–'}</p>` : ''}
      ${a.monate?.length > 1 ? `<p class="mute klein">Monate: ${a.monate.map((m) => `${esc(m.monat.slice(5))}/${esc(m.monat.slice(2, 4))} ${esc(formatMenge(m.kwh))}`).join(' · ')} kWh</p>` : ''}
      <h2 class="h2">Vorschläge fürs Angebot</h2>
      <div class="karte" id="vb-vorschlaege">${v.map((x) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(x.titel)}</span><span class="zeile-sub">${esc(x.text)}</span></span></div>`).join('')}</div>
      <div class="reihe" style="margin-top:10px"><button type="button" class="btn sekundaer" id="vb-pdf" style="flex:1">📄 Auswertung als PDF</button><a class="btn sekundaer" href="#/pv" style="flex:1">☀️ PV-Rechner</a></div>` : ''}</div>
    <p class="mute klein">${esc(VB_HINWEIS)} Strompreis für die Kosten: ${esc(formatMenge((Number(betrieb.strompreisKunde) || 0.35) * 100))} ct/kWh.</p>`;
  view.querySelector('#vb-kunde').addEventListener('change', (ev) => { st.kundeId = ev.target.value; st.analyse = null; route(); });
  view.querySelector('#vb-datei').addEventListener('change', async (ev) => {
    const f = ev.target.files?.[0];
    if (!f) return;
    try {
      const r = verbrauchCsvLesen(await f.text());
      const an = { ...verbrauchAnalyse(r, { preis: Number(betrieb.strompreisKunde) || 0.35 }), datei: f.name };
      st.analyse = an;
      if (kunde) await store.put('kunden', analyseSpeichern(await store.get('kunden', kunde.id), an, { id: uid(), datei: f.name, heute: heuteIso() }));
      toast(`${r.werte.length} Messwerte gelesen${r.fehler ? `, ${r.fehler} Zeilen übersprungen` : ''}${kunde ? ' – am Kunden gespeichert' : ''}`, 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelector('#vb-pdf')?.addEventListener('click', () => {
    const abschnitte = [
      { titel: 'Kennzahlen', kopf: ['Kennzahl', 'Wert'], zeilen: [['Zeitraum', `${formatDatum(a.von)} – ${formatDatum(a.bis)} (${formatMenge(a.tage)} Tage)`], ['Verbrauch im Zeitraum', `${formatMenge(a.summe)} kWh`], ['Hochgerechnet aufs Jahr', `${formatMenge(Math.round(a.jahr))} kWh ≈ ${formatEuro(a.kostenJahr)}`], ['Grundlast', a.grundlastW === null ? '–' : `${formatMenge(a.grundlastW)} W`], ['Leistungsspitze', a.spitzeKw === null ? '–' : `${formatMenge(a.spitzeKw)} kW`], ['Anteil 8–18 Uhr', a.tagAnteil === null ? '–' : `${Math.round(a.tagAnteil * 100)} %`], ['Anteil 17–23 Uhr', a.abendAnteil === null ? '–' : `${Math.round(a.abendAnteil * 100)} %`]] },
      { titel: 'Vorschläge', kopf: ['Thema', 'Hinweis'], zeilen: v.map((x) => [x.titel, x.text]) },
      ...(a.profil ? [{ titel: 'Tagesprofil (Ø kW)', kopf: ['Stunde', 'kW', 'Stunde', 'kW'], zeilen: Array.from({ length: 12 }, (_, i) => [`${i}:00`, formatMenge(a.profil[i]), `${i + 12}:00`, formatMenge(a.profil[i + 12])]) }] : []),
    ];
    pdfSheet({ titel: 'Verbrauchsanalyse', untertitel: kunde ? kundenName(kunde) : '', kunde,
      erzeuge: async () => (await import('../pdf.js')).berichtPdf({ betrieb, titel: 'Verbrauchsanalyse', untertitel: `${kunde ? `${kundenName(kunde)} · ` : ''}${formatDatum(a.von)} – ${formatDatum(a.bis)}`, abschnitte, hinweis: VB_HINWEIS, dateiname: `Verbrauchsanalyse_${dateiName(kunde ? kundenName(kunde) : 'Kunde')}.pdf` }) });
  });
}

export async function renderNotlicht() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const kunden = (await store.list('kunden').catch(() => [])).filter((k) => !k._geloescht && !k.anonymisiert);
  const ue = notlichtUebersicht(kunden, heute);
  const fz = (x) => (x.nie ? 'noch nie' : x.ueber ? `🔴 seit ${r23Datum(x.faellig)}` : x.tage <= 14 ? `🟠 ${r23Datum(x.faellig)}` : r23Datum(x.faellig));
  view.innerHTML = `${kopf({ zurueck: '#/anlagen' })}
    <h1 class="h1">🔦 Prüfbuch Sicherheitsbeleuchtung</h1>
    <p class="mute">Notlicht- und Rettungszeichenleuchten beim Kunden: Leuchtenliste, monatliche Funktionsprüfung, jährliche Prüfung der Betriebsdauer, Batterietausch. Monteure tragen Prüfungen in der Mitarbeiter-App ein.</p>
    <div class="karte" id="nl-liste">${ue.length ? ue.map(({ kunde, anlage: a, stand: st }) => `<button type="button" class="zeile" data-nl="${esc(kunde.id)}|${esc(a.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(kundenName(kunde))} · ${esc(a.bezeichnung || 'Sicherheitsbeleuchtung')}</span><span class="zeile-sub">${(a.notlicht.leuchten || []).length} Leuchten · monatlich: ${fz(st.monat)} · jährlich: ${fz(st.jahr)}${st.batterie.tauschAm ? ` · Batterie ${st.batterie.ueber ? '🔴' : st.batterie.bald ? '🟠' : ''} ${r23Datum(st.batterie.tauschAm)}` : ''}${st.offeneMaengel.length ? ` · ${st.offeneMaengel.length} offene Mängel` : ''}</span></span><span class="marke ${st.monat.ueber || st.jahr.ueber || st.offeneMaengel.length ? 'rot' : 'ok'}">${st.monat.ueber || st.jahr.ueber ? 'fällig' : st.offeneMaengel.length ? 'Mangel' : 'ok'}</span></button>`).join('') : '<p class="leer">Noch kein Prüfbuch angelegt.</p>'}</div>
    <h2 class="h2">Neues Prüfbuch</h2>
    <form id="nl-neu" class="stack karte" style="padding:12px">
      <label class="feld"><span>Kunde</span><select name="kundeId" required><option value="">Kunde wählen …</option>${kunden.map((k) => `<option value="${esc(k.id)}">${esc(kundenName(k))}</option>`).join('')}</select></label>
      <label class="feld"><span>Bezeichnung</span><input name="bezeichnung" maxlength="80" value="Sicherheitsbeleuchtung"></label>
      <button class="btn block" type="submit">Anlegen</button>
    </form>
    <p class="mute klein">${esc(NL_HINWEIS)}</p>`;
  view.querySelectorAll('[data-nl]').forEach((b) => b.addEventListener('click', () => { const [k, a] = b.dataset.nl.split('|'); notlichtSheet(k, a); }));
  view.querySelector('#nl-neu').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      const k = await store.get('kunden', d.kundeId);
      if (!k) throw new Error('Bitte einen Kunden wählen.');
      const vorhanden = (k.anlagen || []).find((a) => a.typ === 'beleuchtung' && !a.notlicht && !a._geloescht);
      const a = { ...(vorhanden || anlageAusEingabe({ typ: 'beleuchtung', bezeichnung: d.bezeichnung || 'Sicherheitsbeleuchtung', intervall: 12 }, { id: uid() })), notlicht: notlichtAusEingabe({}) };
      await store.put('kunden', mitAnlage(k, a));
      notlichtSheet(k.id, a.id);
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

async function notlichtSheet(kundeId, anlageId) {
  const k = await store.get('kunden', kundeId);
  const a = (k?.anlagen || []).find((x) => x.id === anlageId);
  if (!a) return;
  const heute = heuteIso();
  const nl = a.notlicht || notlichtAusEingabe({});
  const st = notlichtStand({ ...a, notlicht: nl }, heute);
  const speichern = async (neuA) => { const frisch = await store.get('kunden', kundeId); await store.put('kunden', mitAnlage(frisch, neuA)); };
  const s = sheet(`<h3>🔦 ${esc(a.bezeichnung || 'Sicherheitsbeleuchtung')} · ${esc(kundenName(k))}</h3>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">Monatlich fällig</span><b id="nl-monat">${st.monat.nie ? 'jetzt' : r23Datum(st.monat.faellig)}</b></div><div class="kachel"><span class="kachel-titel">Jährlich fällig</span><b id="nl-jahr">${st.jahr.nie ? 'jetzt' : r23Datum(st.jahr.faellig)}</b></div><div class="kachel"><span class="kachel-titel">Batterietausch</span><b>${r23Datum(st.batterie.tauschAm)}</b></div></div>
    ${st.offeneMaengel.length ? `<div class="karte" id="nl-maengel">${st.offeneMaengel.map((p) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">⚠ ${esc(formatDatum(p.datum))} · ${p.defekte.length ? `Leuchte ${esc(p.defekte.join(', '))}` : ''}${p.zuKurz ? ` Betriebsdauer ${p.dauerMin} statt ${p.sollMin} Min.` : ''}</span><span class="zeile-sub">${esc(p.bemerkung || '')}</span></span><button type="button" class="chip" data-nl-behoben="${esc(p.id)}">behoben</button></div>`).join('')}</div>` : ''}
    <h4 style="margin:12px 0 4px">Prüfung eintragen</h4>
    <form id="nl-pf" class="stack">
      <div class="reihe"><label class="feld"><span>Art</span><select name="art">${r23Wahl(NL_PRUEF, st.jahr.ueber || st.jahr.nie ? 'jahr' : 'monat')}</select></label><label class="feld"><span>Datum</span><input type="date" name="datum" value="${heute}" required></label></div>
      <div class="reihe"><label class="feld"><span>Defekte Leuchten (Nr.)</span><input name="defekte" placeholder="z. B. 3, 7"></label><label class="feld"><span>Betriebsdauer (Min., jährlich)</span><input name="dauerMin" inputmode="numeric" placeholder="Soll ${nl.dauerH * 60}"></label></div>
      <label class="feld"><span>Bemerkung</span><input name="bemerkung" maxlength="300"></label>
      <button class="btn block" type="submit">Prüfung speichern</button>
    </form>
    <h4 style="margin:14px 0 4px">Anlage</h4>
    <form id="nl-af" class="stack">
      <div class="reihe"><label class="feld"><span>System</span><select name="system">${r23Wahl(NL_SYSTEME, nl.system)}</select></label><label class="feld"><span>Nennbetriebsdauer</span><select name="dauerH">${NL_DAUER.map((h) => `<option value="${h}" ${h === nl.dauerH ? 'selected' : ''}>${h} Std.</option>`).join('')}</select></label></div>
      <div class="reihe"><label class="feld"><span>Batterie eingebaut</span><input type="date" name="batterieEinbau" value="${esc(nl.batterieEinbau || '')}"></label><label class="feld"><span>Lebensdauer (Jahre)</span><input name="batterieJahre" inputmode="numeric" value="${esc(nl.batterieJahre || 4)}"></label></div>
      <label class="feld"><span>Standort Zentrale / Unterverteilung</span><input name="standortZentrale" maxlength="80" value="${esc(nl.standortZentrale || '')}"></label>
      <label class="feld"><span>Leuchten – je Zeile „Nr; Ort; Art“ (Art: rettung, sicherheit, antipanik, arbeitsplatz)</span><textarea name="leuchten" rows="6" id="nl-leuchten">${esc(leuchtenText(nl.leuchten || []))}</textarea></label>
      <button class="btn sekundaer block" type="submit">Anlage speichern</button>
    </form>
    <div class="reihe" style="margin-top:12px;flex-wrap:wrap"><button type="button" class="btn sekundaer" id="nl-pdf" style="flex:1">📄 Prüfbuch (PDF)</button><button type="button" class="btn sekundaer" id="nl-vertrag" style="flex:1">🔁 Wartungsvertrag anbieten</button></div>
    <p class="mute klein">${esc(NL_HINWEIS)}</p>`);
  s.querySelector('#nl-pf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await speichern(notlichtPruefung({ ...a, notlicht: nl }, { ...formularDaten(ev.target), id: uid(), von: meinName() })); toast('Prüfung eingetragen', 'ok'); notlichtSheet(kundeId, anlageId); } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#nl-af').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      const neu = notlichtAusEingabe(d, nl);
      neu.leuchten = leuchtenAusText(d.leuchten, { idVon: (i) => nl.leuchten?.[i]?.id || uid() });
      await speichern({ ...a, notlicht: neu });
      toast(`Gespeichert · ${neu.leuchten.length} Leuchten`, 'ok'); notlichtSheet(kundeId, anlageId);
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelectorAll('[data-nl-behoben]').forEach((b) => b.addEventListener('click', async () => { await speichern(notlichtBehoben({ ...a, notlicht: nl }, b.dataset.nlBehoben, { datum: heute, von: meinName() })); notlichtSheet(kundeId, anlageId); }));
  s.querySelector('#nl-pdf').addEventListener('click', () => r23Pdf(`Prüfbuch Sicherheitsbeleuchtung`, `${kundenName(k)} · Stand ${formatDatum(heute)}`, notlichtPdf(k, { ...a, notlicht: nl }, { heute }), NL_HINWEIS));
  s.querySelector('#nl-vertrag').addEventListener('click', async () => {
    schliesseSheet();
    await vertragSheet(null, await store.list('kunden'), { kundeId, vorgabe: { titel: `Wartung Sicherheitsbeleuchtung ${a.bezeichnung || ''}`.trim().slice(0, 100), positionen: [{ bezeichnung: `Prüfung Sicherheitsbeleuchtung nach DIN EN 50172: 12 Funktionsprüfungen und 1 Prüfung der Nennbetriebsdauer, ${(nl.leuchten || []).length} Leuchten, Prüfbuch`, menge: 1, einheit: 'psch.' }] } });
  });
}

export async function renderKreditlimit() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const [kunden, projekte] = await Promise.all([store.list('kunden'), store.list('projekte')]);
  const ue = kreditUebersicht(kunden, projekte, heute, betrieb);
  const firmen = kunden.filter((k) => !k._geloescht && k.firma && !k.kredit?.limit).sort((a, b) => kundenName(a).localeCompare(kundenName(b), 'de'));
  view.innerHTML = `${kopf({ zurueck: '#/zahlungsmoral' })}
    <h1 class="h1">🛡 Kreditlimit & § 650f</h1>
    <p class="mute">Höchstbetrag je Firmenkunde für offene Rechnungen plus laufende Aufträge. Die App warnt, bevor ein Auftrag das Limit sprengt, und hilft, eine Bauhandwerkersicherung anzufordern. Zahlungsverhalten siehst du unter Zahlungsmoral, erhaltene Bürgschaften unter Bürgschaften.</p>
    <div class="karte" id="kl-uebersicht">${ue.length ? ue.map(({ kunde: k, e, anforderungen }) => `<a class="zeile" href="#/k/${encodeURIComponent(k.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(kundenName(k))}</span><span class="zeile-sub">${e.limit ? `Limit ${esc(formatEuro(e.limit))} · offen ${esc(formatEuro(e.offen))}${e.ueberfaellig ? ` (überfällig ${esc(formatEuro(e.ueberfaellig))})` : ''} · Aufträge ${esc(formatEuro(e.auftrag))}` : 'ohne Limit'}${anforderungen.length ? ` · § 650f angefordert: ${anforderungen.map((p) => `${esc(p.titel || '')} bis ${r23Datum(p.sicherheit650f.frist)}`).join(', ')}` : ''}</span></span>${e.limit ? `<span class="marke ${e.stand === 'ueber' ? 'rot' : e.stand === 'warn' ? 'warn' : 'ok'}">${e.quote} %</span>` : ''}</a>`).join('') : '<p class="leer">Noch kein Kreditlimit gesetzt.</p>'}</div>
    ${firmen.length ? `<div class="reihe" style="margin-top:12px"><label class="feld" style="flex:1"><span>Limit setzen für</span><select id="kl-wahl"><option value="">Firmenkunde wählen …</option>${firmen.map((k) => `<option value="${esc(k.id)}">${esc(kundenName(k))}</option>`).join('')}</select></label></div>` : ''}
    <p class="mute klein">${esc(KL_HINWEIS)}</p>`;
  view.querySelector('#kl-wahl')?.addEventListener('change', async (ev) => { if (ev.target.value) limitSheet(await store.get('kunden', ev.target.value)); });
}
