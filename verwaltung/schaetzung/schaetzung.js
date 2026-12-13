// Mobile KI-Kostenschätzung: Auftrag beschreiben (Text/Diktat, Fotos,
// Standort) -> KI stellt gezielte Rückfragen -> KI kalkuliert eine
// Positionsliste -> mit einem Tipp als Angebot in die Verwaltung übernehmen.
//
// Bewusst eine eigenständige, schlanke Seite (wie techniker/ und portal/),
// nutzt aber denselben Login (auth.js), dieselbe Datenbank (db.js) und
// denselben KI-Worker (ai.js) wie die Verwaltung. Die eigentliche Logik
// (Statuswechsel, Summen, Angebots-Vorbelegung) liegt testbar in
// ../js/schaetzungLogik.js.
import { openDB, getAll, get, put, remove, getSettings, hasRouteAccess } from '../js/db.js';
import { initLock, lockNow } from '../js/auth.js';
import { uid, escapeHtml, formatCurrency, toast, compressImage, farbeAusText } from '../js/utils.js';
import { searchAddress } from '../js/geocode.js';
import { getSpeechRecognitionCtor } from '../js/voicenote.js';
import { generateSchaetzungFragen, generateSchaetzungKalkulation } from '../js/ai.js';
import {
  SCHAETZUNG_STATUS, MAX_BILDER, neueSchaetzung, anzeigeTitel, bildPasstNoch, mitFragen, beantworte,
  alleFragenBeantwortet, mitErgebnis, summen, angebotsVorbelegung, relativesDatum,
  POSITIONS_ARTEN, artVon, gruppiereNachArt,
} from '../js/schaetzungLogik.js';

const STORE = 'kiSchaetzungen';
// Gleiche Palette wie die Privatkunden-Schnellanlage in views/angebote.js.
const KUNDEN_FARBEN = ['#6b7280', '#2b7fd6', '#1f8a4c', '#f0a020', '#8e44ad', '#c0392b', '#14b8a6', '#e91e8c'];
const ONBOARDING_KEY = 'nv-schaetzung-onboarding-aus';
const ENTWURF_KEY = 'nv-schaetzung-entwurf';
// Gleicher Schlüssel wie openDokumentMitVorbelegung() in ../js/utils.js -
// sessionStorage gilt pro Tab, die Vorbelegung überlebt also den Wechsel
// von /verwaltung/schaetzung/ nach /verwaltung/#/angebote.
const DOKUMENT_PREFILL_KEY = 'nv-dokument-prefill';

const appEl = document.getElementById('sz-app');
const viewEl = document.getElementById('sz-view');
let session = null;
// Verhindert doppelte KI-Aufrufe, wenn dieselbe Ansicht während eines
// laufenden Aufrufs erneut gerendert wird (z.B. Zurück/Vor im Browser).
const laufendeKi = new Set();

const ICON_ZURUECK = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';
const ICON_WEITER = '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

// ---------------------------------------------------------------------------
// Start + Routing
// ---------------------------------------------------------------------------
async function boot() {
  await openDB();
  session = await initLock();
  if (!hasRouteAccess(session.role, 'ki-schaetzung')) {
    window.location.replace('../');
    return;
  }
  appEl.hidden = false;
  window.addEventListener('hashchange', route);
  route();
}

function route() {
  const hash = window.location.hash.replace(/^#/, '') || '/';
  const teile = hash.split('/').filter(Boolean);
  let tab = 'projekte';
  let render;
  if (teile[0] === 'neu') {
    tab = 'neu';
    render = renderNeu;
  } else if (teile[0] === 'profil') {
    tab = 'profil';
    render = renderProfil;
  } else if (teile[0] === 's' && teile[1]) {
    tab = '';
    render = teile[2] === 'fragen' ? () => renderFragen(teile[1]) : () => renderDetail(teile[1]);
  } else {
    render = renderProjekte;
  }
  document.querySelectorAll('.sz-tab').forEach((a) => a.classList.toggle('sz-aktiv', a.dataset.tab === tab));
  appEl.classList.toggle('sz-ohne-tabs', !tab);
  schliesseSheet();
  window.scrollTo(0, 0);
  Promise.resolve(render()).catch((err) => {
    console.error(err);
    viewEl.innerHTML = `<div class="sz-leer"><p>Fehler: ${escapeHtml(err.message || String(err))}</p><a class="sz-btn" href="#/">Zur Übersicht</a></div>`;
  });
}

function geheZu(hash) {
  if (window.location.hash === hash) route();
  else window.location.hash = hash;
}

async function ladeSchaetzung(id) {
  const s = await get(STORE, id);
  if (!s || s._geloescht) throw new Error('Diese Schätzung gibt es nicht (mehr).');
  return s;
}

async function speichere(s) {
  const neu = { ...s, geaendertAm: new Date().toISOString() };
  await put(STORE, neu);
  return neu;
}

// ---------------------------------------------------------------------------
// Projekte (Startseite)
// ---------------------------------------------------------------------------
async function renderProjekte() {
  const [alle, settings, katalog] = await Promise.all([getAll(STORE), getSettings(), getAll('katalog')]);
  const liste = alle.sort((a, b) => (b.geaendertAm || '').localeCompare(a.geaendertAm || ''));

  const schritte = [
    { titel: 'Erstelle deine erste Kostenschätzung', sub: 'Auftrag beschreiben und die KI kalkulieren lassen', erledigt: liste.some((s) => s.ergebnis), href: '#/neu' },
    { titel: 'KI-Zugang einrichten', sub: 'Worker-Adresse in den Einstellungen hinterlegen', erledigt: !!settings.aiWorkerUrl, href: '../#/einstellungen' },
    { titel: 'Firmendaten und Logo hinterlegen', sub: 'Erscheinen auf deinen Angeboten', erledigt: !!(settings.firmenname && settings.logoDataUrl), href: '../#/einstellungen' },
    { titel: 'Eigene Preise im Katalog pflegen', sub: 'Die KI nutzt deine Katalogpreise zuerst', erledigt: katalog.length > 0, href: '../#/katalog' },
  ];
  const erledigt = schritte.filter((s) => s.erledigt).length;
  const zeigeOnboarding = erledigt < schritte.length && localStorage.getItem(ONBOARDING_KEY) !== '1';

  viewEl.innerHTML = `
    <h1 class="sz-h1">Projekte</h1>
    ${zeigeOnboarding ? `
      <div class="sz-label"><span>Erste Schritte</span><span>${erledigt}/${schritte.length} <button type="button" class="sz-round" id="sz-onb-zu" style="width:34px;height:34px;margin-left:10px;font-size:14px" aria-label="Ausblenden">✕</button></span></div>
      <div class="sz-card" style="margin-bottom:26px">
        ${schritte.map((s) => `
          <a class="sz-row ${s.erledigt ? 'sz-erledigt' : ''}" href="${s.href}">
            <span class="sz-check ${s.erledigt ? 'sz-done' : ''}">${s.erledigt ? '✓' : ''}</span>
            <span class="sz-row-main">
              <span class="sz-row-title">${escapeHtml(s.titel)}</span>
              ${s.erledigt ? '' : `<span class="sz-row-sub" style="display:block">${escapeHtml(s.sub)}</span>`}
            </span>
            ${s.erledigt ? '' : '<span class="sz-chevron">›</span>'}
          </a>`).join('')}
      </div>` : ''}
    ${liste.length === 0 ? `
      <div class="sz-leer">
        <p>Noch keine Schätzungen.<br>Beschreibe deinen ersten Auftrag, die KI rechnet ihn durch.</p>
        <a class="sz-btn" href="#/neu">+ Neue Schätzung</a>
      </div>` : liste.map((s) => {
      const brutto = s.ergebnis ? summen(s.ergebnis.positionen).brutto : null;
      return `
        <a class="sz-projekt" href="#/s/${encodeURIComponent(s.id)}">
          <span class="sz-thumb" style="${s.bilder?.[0] ? `background-image:url('${escapeHtml(s.bilder[0])}')` : ''}">${s.bilder?.[0] ? '' : '📝'}</span>
          <span class="sz-row-main">
            <span class="sz-row-title" style="display:block">${escapeHtml(anzeigeTitel(s))}</span>
            <span class="sz-row-sub" style="display:block">${escapeHtml(SCHAETZUNG_STATUS[s.status] || s.status)} · ${escapeHtml(relativesDatum(s.geaendertAm))}${brutto !== null ? ` · <b>${escapeHtml(formatCurrency(brutto))}</b>` : ''}</span>
          </span>
          <span class="sz-chevron">›</span>
        </a>`;
    }).join('')}
  `;
  viewEl.querySelector('#sz-onb-zu')?.addEventListener('click', (e) => {
    e.preventDefault();
    localStorage.setItem(ONBOARDING_KEY, '1');
    renderProjekte();
  });
}

// ---------------------------------------------------------------------------
// Neue Schätzung erfassen
// ---------------------------------------------------------------------------
function ladeEntwurf() {
  try { return JSON.parse(sessionStorage.getItem(ENTWURF_KEY) || 'null') || { beschreibung: '', ort: '', bilder: [] }; } catch { return { beschreibung: '', ort: '', bilder: [] }; }
}
function sichereEntwurf(e) {
  try { sessionStorage.setItem(ENTWURF_KEY, JSON.stringify(e)); } catch { /* z.B. Speicher voll - Entwurf nur im Speicher */ }
}

async function bildZuDataUrl(file) {
  // Zwei Stufen: zuerst gute Qualität, falls das Dokument dafür zu voll
  // würde, kleiner/stärker komprimiert (siehe MAX_BILDER_ZEICHEN).
  const stufen = [{ maxWidth: 1024, quality: 0.65 }, { maxWidth: 720, quality: 0.5 }];
  const ergebnisse = [];
  for (const stufe of stufen) {
    const blob = await compressImage(file, stufe);
    ergebnisse.push(await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error('Bild konnte nicht gelesen werden.'));
      r.readAsDataURL(blob);
    }));
  }
  return ergebnisse;
}

async function renderNeu() {
  const entwurf = ladeEntwurf();
  viewEl.innerHTML = `
    <div class="sz-topbar" style="margin-top:12px">
      <h1 class="sz-h1" style="margin:0">Neue Schätzung</h1>
      <button type="button" class="sz-round sz-primary" id="sz-los" aria-label="Weiter">${ICON_WEITER}</button>
    </div>
    <textarea id="sz-text" class="sz-editor" style="margin-top:26px" placeholder="Beschreibe den Auftrag – z. B. Bad ca. 6 m² komplett sanieren: alte Fliesen runter, Wanne raus, bodengleiche Dusche, Hänge-WC, Waschtisch mit Unterschrank, neue Elektrik für Spiegelschrank.">${escapeHtml(entwurf.beschreibung)}</textarea>
    <div id="sz-bilder" class="sz-vorschau"></div>
    <div class="sz-aktionen">
      <div id="sz-ort-host"></div>
      <div class="sz-chips">
      <label class="sz-chip" style="cursor:pointer">＋ Fotos hinzufügen<input type="file" id="sz-foto" accept="image/*" multiple hidden></label>
      <button type="button" class="sz-chip" id="sz-ort-btn">📍 <span id="sz-ort-label">${escapeHtml(entwurf.ort || 'Standort')}</span></button>
      ${getSpeechRecognitionCtor() ? '<button type="button" class="sz-chip sz-grau" id="sz-mic" aria-label="Diktieren">🎙️</button>' : ''}
      </div>
    </div>
  `;
  const text = viewEl.querySelector('#sz-text');
  const bilderHost = viewEl.querySelector('#sz-bilder');
  const update = () => sichereEntwurf(entwurf);
  text.addEventListener('input', () => { entwurf.beschreibung = text.value; update(); });
  if (!entwurf.beschreibung) setTimeout(() => text.focus(), 50);

  function zeichneBilder() {
    bilderHost.innerHTML = entwurf.bilder.map((b, i) => `
      <div class="sz-vorschau-bild" style="background-image:url('${escapeHtml(b)}')"><button type="button" data-i="${i}" aria-label="Foto entfernen">✕</button></div>`).join('');
    bilderHost.querySelectorAll('button').forEach((btn) => btn.addEventListener('click', () => {
      entwurf.bilder.splice(Number(btn.dataset.i), 1);
      update();
      zeichneBilder();
    }));
  }
  zeichneBilder();

  viewEl.querySelector('#sz-foto').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    for (const file of files) {
      if (entwurf.bilder.length >= MAX_BILDER) {
        toast(`Maximal ${MAX_BILDER} Fotos pro Schätzung.`, 'info');
        break;
      }
      try {
        const varianten = await bildZuDataUrl(file);
        const passend = varianten.find((v) => bildPasstNoch(entwurf.bilder, v));
        if (!passend) {
          toast('Kein Platz mehr für ein weiteres Foto.', 'info');
          break;
        }
        entwurf.bilder.push(passend);
      } catch (err) {
        toast(err.message, 'danger');
      }
    }
    update();
    zeichneBilder();
  });

  viewEl.querySelector('#sz-ort-btn').addEventListener('click', () => {
    const host = viewEl.querySelector('#sz-ort-host');
    if (host.innerHTML) { host.innerHTML = ''; return; }
    host.innerHTML = `
      <input class="sz-ort-feld" id="sz-ort" placeholder="Adresse des Einsatzorts" value="${escapeHtml(entwurf.ort)}" autocomplete="street-address">
      <ul class="sz-vorschlaege" id="sz-ort-vorschlaege" hidden></ul>`;
    const feld = host.querySelector('#sz-ort');
    const vorschlaege = host.querySelector('#sz-ort-vorschlaege');
    const setzeOrt = (wert) => {
      entwurf.ort = wert;
      update();
      viewEl.querySelector('#sz-ort-label').textContent = wert || 'Standort';
    };
    let timer = null;
    feld.addEventListener('input', () => {
      setzeOrt(feld.value.trim());
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          const treffer = await searchAddress(feld.value);
          vorschlaege.innerHTML = treffer.map((t) => `<li>${escapeHtml(t.label || t.display_name || '')}</li>`).join('');
          vorschlaege.hidden = treffer.length === 0;
          vorschlaege.querySelectorAll('li').forEach((li) => li.addEventListener('click', () => {
            feld.value = li.textContent;
            setzeOrt(li.textContent);
            vorschlaege.hidden = true;
          }));
        } catch { vorschlaege.hidden = true; }
      }, 500);
    });
    feld.focus();
  });

  const mic = viewEl.querySelector('#sz-mic');
  if (mic) {
    const Ctor = getSpeechRecognitionCtor();
    let rec = null;
    let basis = '';
    mic.addEventListener('click', () => {
      if (rec) { rec.stop(); return; }
      rec = new Ctor();
      rec.lang = 'de-DE';
      rec.continuous = true;
      rec.interimResults = true;
      basis = text.value.replace(/\s+$/, '');
      rec.addEventListener('result', (e) => {
        let fertig = '';
        let zwischen = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) fertig += e.results[i][0].transcript;
          else zwischen += e.results[i][0].transcript;
        }
        if (fertig) basis = `${basis ? `${basis} ` : ''}${fertig.trim()}`;
        text.value = `${basis}${zwischen ? ` ${zwischen}` : ''}`;
        entwurf.beschreibung = basis;
        update();
      });
      rec.addEventListener('end', () => { rec = null; mic.classList.remove('sz-aktiv'); mic.textContent = '🎙️'; });
      rec.addEventListener('error', (e) => { if (e.error !== 'aborted' && e.error !== 'no-speech') toast(`Diktat: ${e.error}`, 'danger'); });
      rec.start();
      mic.classList.add('sz-aktiv');
      mic.textContent = '■ Stopp';
    });
  }

  viewEl.querySelector('#sz-los').addEventListener('click', async () => {
    const beschreibung = text.value.trim();
    if (beschreibung.length < 10) {
      toast('Bitte beschreibe den Auftrag etwas genauer.', 'info');
      text.focus();
      return;
    }
    const s = neueSchaetzung({ id: uid(), beschreibung, ort: entwurf.ort, bilder: entwurf.bilder });
    await speichere(s);
    sessionStorage.removeItem(ENTWURF_KEY);
    geheZu(`#/s/${s.id}/fragen`);
  });
}

// ---------------------------------------------------------------------------
// Rückfragen + Kalkulation
// ---------------------------------------------------------------------------
function zeigeLaden(titel, text) {
  viewEl.innerHTML = `
    <div class="sz-laden">
      <div class="sz-spinner"></div>
      <h2 class="sz-h2" style="justify-content:center">${escapeHtml(titel)}</h2>
      <p>${escapeHtml(text)}</p>
    </div>`;
}

async function renderFragen(id) {
  let s = await ladeSchaetzung(id);

  if (s.status === 'entwurf' && s.fragen.length === 0) {
    if (laufendeKi.has(id)) { zeigeLaden('Die KI liest deinen Auftrag …', 'Gleich kommen ein paar kurze Rückfragen.'); return; }
    laufendeKi.add(id);
    zeigeLaden('Die KI liest deinen Auftrag …', 'Gleich kommen ein paar kurze Rückfragen.');
    try {
      const antwort = await generateSchaetzungFragen({ beschreibung: s.beschreibung, ort: s.ort, bilder: s.bilder });
      s = await speichere(mitFragen(await ladeSchaetzung(id), antwort));
    } catch (err) {
      laufendeKi.delete(id);
      viewEl.innerHTML = `
        <div class="sz-topbar"><a class="sz-round" href="#/s/${encodeURIComponent(id)}" aria-label="Zurück">${ICON_ZURUECK}</a></div>
        <div class="sz-leer">
          <p>Die Rückfragen konnten nicht erstellt werden:<br>${escapeHtml(err.message)}</p>
          <div class="sz-stack">
            <button type="button" class="sz-btn" id="sz-nochmal">Erneut versuchen</button>
            <button type="button" class="sz-btn sz-sekundaer" id="sz-ohne">Ohne Rückfragen kalkulieren</button>
          </div>
        </div>`;
      viewEl.querySelector('#sz-nochmal').addEventListener('click', () => renderFragen(id));
      viewEl.querySelector('#sz-ohne').addEventListener('click', async () => {
        await speichere({ ...(await ladeSchaetzung(id)), status: 'fragen' });
        kalkuliere(id);
      });
      return;
    }
    laufendeKi.delete(id);
    if (window.location.hash !== `#/s/${id}/fragen`) return;
  }

  if (alleFragenBeantwortet(s)) {
    kalkuliere(id);
    return;
  }

  const i = s.frageIndex;
  const frage = s.fragen[i];
  const fortschritt = Math.max(6, Math.round((i / s.fragen.length) * 100));
  viewEl.innerHTML = `
    <div class="sz-topbar"><button type="button" class="sz-round" id="sz-zurueck" aria-label="Zurück">${ICON_ZURUECK}</button></div>
    <h1 class="sz-h1">Ein paar Fragen</h1>
    <div class="sz-progress"><div style="width:${fortschritt}%"></div></div>
    <div class="sz-label" style="margin-left:0">Frage ${i + 1} von ${s.fragen.length}</div>
    <p class="sz-frage">${escapeHtml(frage.frage)}</p>
    ${frage.optionen.map((o) => `<button type="button" class="sz-option" data-antwort="${escapeHtml(o)}">${escapeHtml(o)}</button>`).join('')}
    <form class="sz-option-frei" id="sz-frei">
      <input name="frei" placeholder="Andere Antwort" autocomplete="off" enterkeyhint="send">
      <button type="submit" class="sz-round sz-primary" style="width:46px;height:46px" aria-label="Antwort übernehmen">${ICON_WEITER}</button>
    </form>
    <div class="sz-fuss"><button type="button" class="sz-btn sz-sekundaer" id="sz-skip">Überspringen →</button></div>
  `;
  const weiter = async (antwort) => {
    viewEl.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    await speichere(beantworte(await ladeSchaetzung(id), antwort));
    renderFragen(id);
  };
  viewEl.querySelectorAll('.sz-option').forEach((btn) => btn.addEventListener('click', () => {
    btn.classList.add('sz-gewaehlt');
    weiter(btn.dataset.antwort);
  }));
  viewEl.querySelector('#sz-frei').addEventListener('submit', (e) => {
    e.preventDefault();
    const wert = e.target.frei.value.trim();
    if (wert) weiter(wert);
  });
  viewEl.querySelector('#sz-skip').addEventListener('click', () => weiter(''));
  viewEl.querySelector('#sz-zurueck').addEventListener('click', async () => {
    if (i === 0) { geheZu(`#/s/${id}`); return; }
    await speichere({ ...(await ladeSchaetzung(id)), frageIndex: i - 1 });
    renderFragen(id);
  });
}

async function kalkuliere(id) {
  zeigeLaden('Die KI kalkuliert …', 'Sie schätzt den Arbeitsaufwand je Arbeitsschritt und recherchiert aktuelle Materialpreise. Das dauert meist 1–2 Minuten, die App kann dabei offen bleiben.');
  if (laufendeKi.has(id)) return;
  laufendeKi.add(id);
  try {
    const s = await ladeSchaetzung(id);
    const katalog = await getAll('katalog').catch(() => []);
    const ergebnis = await generateSchaetzungKalkulation({
      beschreibung: s.beschreibung, antworten: s.antworten, ort: s.ort, bilder: s.bilder, katalog,
    });
    await speichere(mitErgebnis(await ladeSchaetzung(id), ergebnis, uid));
    toast('Kostenschätzung fertig', 'success');
    geheZu(`#/s/${id}`);
  } catch (err) {
    toast(err.message, 'danger');
    if (window.location.hash.startsWith(`#/s/${id}`)) {
      viewEl.innerHTML = `
        <div class="sz-topbar"><a class="sz-round" href="#/s/${encodeURIComponent(id)}" aria-label="Zurück">${ICON_ZURUECK}</a></div>
        <div class="sz-leer"><p>Die Kalkulation ist fehlgeschlagen:<br>${escapeHtml(err.message)}</p>
        <button type="button" class="sz-btn" id="sz-nochmal">Erneut versuchen</button></div>`;
      viewEl.querySelector('#sz-nochmal').addEventListener('click', () => kalkuliere(id));
    }
  } finally {
    laufendeKi.delete(id);
  }
}

// ---------------------------------------------------------------------------
// Detailansicht
// ---------------------------------------------------------------------------
async function renderDetail(id) {
  const s = await ladeSchaetzung(id);
  const kunden = await getAll('kunden').catch(() => []);
  const kunde = kunden.find((k) => k.id === s.kundeId);
  const pos = s.ergebnis?.positionen || [];
  const sum = summen(pos);

  viewEl.innerHTML = `
    <div class="sz-topbar">
      <a class="sz-round" href="#/" aria-label="Zurück">${ICON_ZURUECK}</a>
      <button type="button" class="sz-round" id="sz-menu" aria-label="Mehr">•••</button>
    </div>
    <h1 class="sz-h1 sz-h1-detail">${escapeHtml(anzeigeTitel(s))}</h1>

    <h2 class="sz-h2">Beschreibung</h2>
    <p class="sz-text sz-gekuerzt" id="sz-beschreibung">${escapeHtml(s.beschreibung)}</p>

    ${s.bilder?.length ? `
      <h2 class="sz-h2">Fotos <small>${s.bilder.length}</small></h2>
      <div class="sz-fotos">${s.bilder.map((b, i) => `<span class="sz-thumb" data-i="${i}" style="background-image:url('${escapeHtml(b)}')"></span>`).join('')}</div>` : ''}

    ${s.ort ? `<h2 class="sz-h2">Standort</h2><div class="sz-ort"><span>📍</span><span>${escapeHtml(s.ort)}</span></div>` : ''}

    <h2 class="sz-h2">Kunde</h2>
    <button type="button" class="sz-chip ${kunde ? '' : 'sz-grau'}" id="sz-kunde">👤 ${escapeHtml(kunde ? kunde.firma : 'Kunde auswählen')}</button>

    ${s.ergebnis ? `
      ${gruppiereNachArt(pos).map((g) => `
        <h2 class="sz-h2">${escapeHtml(g.kurz)} <small>${g.id === 'arbeit' ? `${escapeHtml(String(g.stunden).replace('.', ','))} Std. · ` : ''}${escapeHtml(formatCurrency(g.netto))}</small></h2>
        <div class="sz-card">
          ${g.positionen.map(({ p, index }) => `
            <div class="sz-pos" data-i="${index}">
              <div class="sz-pos-kopf"><span>${escapeHtml(p.bezeichnung)}</span><span>${escapeHtml(formatCurrency(p.menge * p.einzelpreis))}</span></div>
              <div class="sz-pos-sub">${escapeHtml(String(p.menge).replace('.', ','))} ${escapeHtml(p.einheit)} × ${escapeHtml(formatCurrency(p.einzelpreis))}${p.gewerk ? ` · ${escapeHtml(p.gewerk)}` : ''}${p.quelle && g.id !== 'arbeit' ? ` · ${escapeHtml(p.quelle)}` : ''}</div>
              ${p.beschreibung ? `<div class="sz-pos-sub">${escapeHtml(p.beschreibung)}</div>` : ''}
              ${p.annahme ? `<div class="sz-pos-annahme">${g.id === 'arbeit' ? 'Herleitung' : 'Annahme'}: ${escapeHtml(p.annahme)}</div>` : ''}
            </div>`).join('')}
        </div>`).join('') || '<p class="sz-mute">Keine Positionen.</p>'}
      <button type="button" class="sz-btn sz-sekundaer sz-block" id="sz-pos-neu" style="margin-top:14px">＋ Position hinzufügen</button>
      <div style="margin-top:16px">
        ${gruppiereNachArt(pos).map((g) => `<div class="sz-summe"><span>${escapeHtml(g.kurz)}</span><span>${escapeHtml(formatCurrency(g.netto))}</span></div>`).join('')}
        <div class="sz-summe" style="border-top:1px solid var(--sz-line);margin-top:6px;padding-top:12px"><span>Netto</span><span>${escapeHtml(formatCurrency(sum.netto))}</span></div>
        <div class="sz-summe"><span>MwSt.</span><span>${escapeHtml(formatCurrency(sum.steuer))}</span></div>
        <div class="sz-summe sz-gesamt"><span>Gesamt (brutto)</span><span>${escapeHtml(formatCurrency(sum.brutto))}</span></div>
      </div>
      <p class="sz-mute" style="font-size:13px;margin-top:10px">KI-Schätzung – Preise vor dem Versand prüfen. Tippe auf eine Position, um sie zu ändern.</p>
      <div class="sz-stack">
        <button type="button" class="sz-btn sz-block" id="sz-angebot">${s.angebotUebernommenAm ? 'Erneut als Angebot übernehmen' : 'Als Angebot übernehmen'} →</button>
        <button type="button" class="sz-btn sz-sekundaer sz-block" id="sz-neu-kalk">Neu kalkulieren</button>
      </div>` : `
      <div class="sz-hinweis">
        <h3>Kostenschätzung abschließen</h3>
        <p>${s.fragen.length ? `Noch ${s.fragen.length - s.frageIndex} Rückfrage(n) offen. Mach dort weiter, wo du aufgehört hast.` : 'Die KI stellt dir noch ein paar kurze Fragen und kalkuliert dann.'}</p>
        <a class="sz-btn sz-block" href="#/s/${encodeURIComponent(id)}/fragen">Weiter →</a>
      </div>`}
  `;

  const beschr = viewEl.querySelector('#sz-beschreibung');
  beschr.addEventListener('click', () => beschr.classList.toggle('sz-gekuerzt'));
  viewEl.querySelectorAll('.sz-fotos .sz-thumb').forEach((t) => t.addEventListener('click', () => {
    oeffneSheet(`<img src="${escapeHtml(s.bilder[Number(t.dataset.i)])}" alt="" style="width:100%;border-radius:16px">`);
  }));
  viewEl.querySelector('#sz-kunde').addEventListener('click', () => waehleKunde(s, kunden));
  viewEl.querySelector('#sz-menu').addEventListener('click', () => zeigeMenue(s));
  viewEl.querySelectorAll('.sz-pos').forEach((el) => el.addEventListener('click', () => bearbeitePosition(s, Number(el.dataset.i))));
  viewEl.querySelector('#sz-pos-neu')?.addEventListener('click', () => bearbeitePosition(s, -1));
  viewEl.querySelector('#sz-neu-kalk')?.addEventListener('click', () => {
    if (!window.confirm('Die aktuelle Kalkulation (inkl. deiner Änderungen) wird ersetzt. Fortfahren?')) return;
    geheZu(`#/s/${id}/fragen`);
    kalkuliere(id);
  });
  viewEl.querySelector('#sz-angebot')?.addEventListener('click', async () => {
    if (!s.kundeId) {
      toast('Bitte zuerst einen Kunden auswählen.', 'info');
      waehleKunde(s, kunden, { danachAngebot: true });
      return;
    }
    uebernehmeAlsAngebot(s);
  });
}

async function uebernehmeAlsAngebot(s) {
  sessionStorage.setItem(DOKUMENT_PREFILL_KEY, JSON.stringify(angebotsVorbelegung(s, uid)));
  await speichere({ ...s, status: 'angebot', angebotUebernommenAm: new Date().toISOString() });
  window.location.href = '../#/angebote';
}

function zeigeMenue(s) {
  const sheet = oeffneSheet(`
    <h3>${escapeHtml(anzeigeTitel(s))}</h3>
    <div class="sz-stack" style="margin-top:0">
      <button type="button" class="sz-btn sz-sekundaer sz-block" data-a="bearbeiten">Beschreibung bearbeiten</button>
      ${s.fragen.length ? '<button type="button" class="sz-btn sz-sekundaer sz-block" data-a="fragen">Rückfragen neu beantworten</button>' : ''}
      <button type="button" class="sz-btn sz-gefahr sz-block" data-a="loeschen">Schätzung löschen</button>
    </div>`);
  sheet.querySelector('[data-a="bearbeiten"]').addEventListener('click', () => {
    const s2 = oeffneSheet(`
      <h3>Beschreibung bearbeiten</h3>
      <label class="sz-feld"><span>Titel</span><input name="titel" value="${escapeHtml(s.titel)}"></label>
      <label class="sz-feld"><span>Beschreibung</span><textarea name="beschreibung" rows="8">${escapeHtml(s.beschreibung)}</textarea></label>
      <label class="sz-feld"><span>Standort</span><input name="ort" value="${escapeHtml(s.ort)}"></label>
      <button type="button" class="sz-btn sz-block" id="sz-ok">Speichern</button>`);
    s2.querySelector('#sz-ok').addEventListener('click', async () => {
      await speichere({
        ...s,
        titel: s2.querySelector('[name="titel"]').value.trim(),
        beschreibung: s2.querySelector('[name="beschreibung"]').value.trim() || s.beschreibung,
        ort: s2.querySelector('[name="ort"]').value.trim(),
      });
      route();
    });
  });
  sheet.querySelector('[data-a="fragen"]')?.addEventListener('click', async () => {
    await speichere({ ...s, frageIndex: 0 });
    geheZu(`#/s/${s.id}/fragen`);
  });
  sheet.querySelector('[data-a="loeschen"]').addEventListener('click', async () => {
    if (!window.confirm('Diese Schätzung wirklich löschen?')) return;
    await remove(STORE, s.id);
    toast('Schätzung gelöscht', 'success');
    geheZu('#/');
  });
}

function bearbeitePosition(s, index) {
  const p = index >= 0
    ? { ...s.ergebnis.positionen[index], art: artVon(s.ergebnis.positionen[index]) }
    : { art: 'material', gewerk: '', bezeichnung: '', beschreibung: '', einheit: 'Stk.', menge: 1, einzelpreis: 0, steuersatz: s.ergebnis.positionen[0]?.steuersatz ?? 19, quelle: 'Manuell', annahme: '', imKatalog: false };
  const sheet = oeffneSheet(`
    <h3>${index >= 0 ? 'Position bearbeiten' : 'Neue Position'}</h3>
    <label class="sz-feld"><span>Art</span><select name="art" class="sz-ort-feld" style="margin:0">${POSITIONS_ARTEN.map((a) => `<option value="${a.id}" ${a.id === p.art ? 'selected' : ''}>${escapeHtml(a.kurz)}</option>`).join('')}</select></label>
    <label class="sz-feld"><span>Bezeichnung</span><input name="bezeichnung" value="${escapeHtml(p.bezeichnung)}"></label>
    <label class="sz-feld"><span>Beschreibung</span><textarea name="beschreibung" rows="3">${escapeHtml(p.beschreibung)}</textarea></label>
    <div class="sz-feld-reihe">
      <label class="sz-feld"><span>Menge</span><input name="menge" type="number" inputmode="decimal" step="any" value="${escapeHtml(String(p.menge))}"></label>
      <label class="sz-feld"><span>Einheit</span><input name="einheit" value="${escapeHtml(p.einheit)}"></label>
    </div>
    <div class="sz-feld-reihe">
      <label class="sz-feld"><span>Einzelpreis netto (€)</span><input name="einzelpreis" type="number" inputmode="decimal" step="any" value="${escapeHtml(String(p.einzelpreis))}"></label>
      <label class="sz-feld"><span>MwSt. (%)</span><input name="steuersatz" type="number" inputmode="decimal" step="any" value="${escapeHtml(String(p.steuersatz))}"></label>
    </div>
    <div class="sz-stack" style="margin-top:6px">
      <button type="button" class="sz-btn sz-block" id="sz-ok">Speichern</button>
      ${index >= 0 ? '<button type="button" class="sz-btn sz-gefahr sz-block" id="sz-del">Position löschen</button>' : ''}
    </div>`);
  const wert = (n) => sheet.querySelector(`[name="${n}"]`).value;
  // Neue Arbeitsposition: Einheit Std. und Stundensatz aus den Einstellungen vorbelegen.
  sheet.querySelector('[name="art"]').addEventListener('change', async (e) => {
    if (e.target.value !== 'arbeit' || index >= 0) return;
    const settings = await getSettings();
    sheet.querySelector('[name="einheit"]').value = 'Std.';
    if (settings.stundensatz) sheet.querySelector('[name="einzelpreis"]').value = settings.stundensatz;
  });
  sheet.querySelector('#sz-ok').addEventListener('click', async () => {
    const bezeichnung = wert('bezeichnung').trim();
    if (!bezeichnung) { toast('Bitte eine Bezeichnung eingeben.', 'info'); return; }
    const neu = {
      ...p, id: p.id || uid(), art: wert('art'), bezeichnung, beschreibung: wert('beschreibung').trim(), einheit: wert('einheit').trim(),
      menge: Number(wert('menge').replace(',', '.')) || 0,
      einzelpreis: Number(wert('einzelpreis').replace(',', '.')) || 0,
      steuersatz: Number(wert('steuersatz').replace(',', '.')) || 0,
    };
    const positionen = s.ergebnis.positionen.slice();
    if (index >= 0) positionen[index] = neu; else positionen.push(neu);
    await speichere({ ...s, ergebnis: { ...s.ergebnis, positionen } });
    route();
  });
  sheet.querySelector('#sz-del')?.addEventListener('click', async () => {
    const positionen = s.ergebnis.positionen.filter((_, i) => i !== index);
    await speichere({ ...s, ergebnis: { ...s.ergebnis, positionen } });
    route();
  });
}

function waehleKunde(s, kunden, { danachAngebot = false } = {}) {
  const sortiert = kunden.filter((k) => !k._geloescht).sort((a, b) => (a.firma || '').localeCompare(b.firma || '', 'de'));
  const sheet = oeffneSheet(`
    <h3>Kunde auswählen</h3>
    <input class="sz-ort-feld" id="sz-suche" placeholder="Name suchen" style="margin:0 0 10px">
    <button type="button" class="sz-btn sz-sekundaer sz-block" id="sz-kunde-neu">＋ Neuen Kunden anlegen</button>
    <div class="sz-card" style="margin-top:12px" id="sz-kunden-liste"></div>`);
  const listeEl = sheet.querySelector('#sz-kunden-liste');
  const zeichne = (q) => {
    const treffer = sortiert.filter((k) => `${k.firma} ${k.ansprechpartner || ''} ${k.ort || ''}`.toLowerCase().includes(q.toLowerCase())).slice(0, 50);
    listeEl.innerHTML = treffer.map((k) => `
      <button type="button" class="sz-row" data-id="${escapeHtml(k.id)}">
        <span class="sz-row-main"><span class="sz-row-title" style="display:block">${escapeHtml(k.firma || '(ohne Namen)')}</span>
        <span class="sz-row-sub" style="display:block">${escapeHtml([k.strasse, k.ort].filter(Boolean).join(', '))}</span></span>
        ${k.id === s.kundeId ? '<span class="sz-check sz-done">✓</span>' : ''}
      </button>`).join('') || '<p class="sz-mute" style="padding:12px 0">Keine Treffer.</p>';
    listeEl.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', async () => {
      const neu = await speichere({ ...s, kundeId: b.dataset.id });
      if (danachAngebot) uebernehmeAlsAngebot(neu); else route();
    }));
  };
  zeichne('');
  sheet.querySelector('#sz-suche').addEventListener('input', (e) => zeichne(e.target.value));
  sheet.querySelector('#sz-kunde-neu').addEventListener('click', () => {
    const s2 = oeffneSheet(`
      <h3>Neuer Kunde</h3>
      <label class="sz-feld"><span>Name / Firma *</span><input name="name" autocomplete="name"></label>
      <label class="sz-feld"><span>Straße</span><input name="strasse" autocomplete="address-line1"></label>
      <div class="sz-feld-reihe">
        <label class="sz-feld"><span>PLZ</span><input name="plz" inputmode="numeric" autocomplete="postal-code"></label>
        <label class="sz-feld"><span>Ort</span><input name="ort" autocomplete="address-level2"></label>
      </div>
      <label class="sz-feld"><span>Telefon</span><input name="telefon" type="tel" autocomplete="tel"></label>
      <label class="sz-feld"><span>E-Mail</span><input name="email" type="email" autocomplete="email"></label>
      <button type="button" class="sz-btn sz-block" id="sz-ok">Kunde anlegen</button>`);
    const w = (n) => s2.querySelector(`[name="${n}"]`).value.trim();
    s2.querySelector('#sz-ok').addEventListener('click', async () => {
      const name = w('name');
      if (!name) { toast('Bitte einen Namen eingeben.', 'info'); return; }
      // Gleiche Felder wie die Privatkunden-Schnellanlage in views/angebote.js.
      const kunde = {
        id: uid(), firma: name, ansprechpartner: '', strasse: w('strasse'), plz: w('plz'), ort: w('ort'),
        telefon: w('telefon'), email: w('email'), notizen: 'Angelegt über die KI-Schätzung', kundennummer: '',
        istPrivatperson: true, farbe: farbeAusText(name, KUNDEN_FARBEN), status: 'kunde',
      };
      try {
        await put('kunden', kunde);
      } catch (err) {
        toast(err.message, 'danger');
        return;
      }
      const neu = await speichere({ ...s, kundeId: kunde.id });
      if (danachAngebot) uebernehmeAlsAngebot(neu); else route();
    });
  });
}

// ---------------------------------------------------------------------------
// Profil
// ---------------------------------------------------------------------------
async function renderProfil() {
  const [alle, settings] = await Promise.all([getAll(STORE), getSettings()]);
  const name = session?.name || settings.firmenname || 'Mein Konto';
  const initialen = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((t) => t[0].toUpperCase()).join('');
  const kalkuliert = alle.filter((s) => s.ergebnis);
  const volumen = kalkuliert.reduce((n, s) => n + summen(s.ergebnis.positionen).brutto, 0);

  viewEl.innerHTML = `
    <h1 class="sz-h1">Profil</h1>
    <div class="sz-profil-kopf">
      <div class="sz-avatar">${escapeHtml(initialen || '?')}</div>
      <div><strong>${escapeHtml(name)}</strong><span class="sz-mute">${escapeHtml(settings.firmenname || '')}</span></div>
    </div>
    <div class="sz-label">Schätzungen</div>
    <div class="sz-statistik">
      <div><b>${alle.length}</b><span>gesamt</span></div>
      <div><b>${kalkuliert.length}</b><span>kalkuliert</span></div>
      <div><b>${escapeHtml(formatCurrency(volumen).replace(/,\d\d/, ''))}</b><span>Volumen brutto</span></div>
    </div>
    <div class="sz-label">Business</div>
    <div class="sz-card" style="margin-bottom:26px">
      ${[
    ['Firmendaten', 'Logo, Firma und Rechtsangaben auf deinen Dokumenten', '../#/einstellungen'],
    ['Kunden', 'Personen, denen du Angebote sendest', '../#/kunden'],
    ['Katalog & Preise', 'Deine Preise haben bei der Kalkulation Vorrang', '../#/katalog'],
    ['Angebote', 'Übernommene Schätzungen weiterbearbeiten und versenden', '../#/angebote'],
  ].map(([t, sub, href]) => `
        <a class="sz-row" href="${href}"><span class="sz-row-main"><span class="sz-row-title" style="display:block">${t}</span><span class="sz-row-sub" style="display:block">${sub}</span></span><span class="sz-chevron">›</span></a>`).join('')}
    </div>
    <div class="sz-label">Konto</div>
    <div class="sz-card">
      <a class="sz-row" href="../"><span class="sz-row-main"><span class="sz-row-title">Zur Verwaltung</span></span><span class="sz-chevron">›</span></a>
      <button type="button" class="sz-row" id="sz-logout"><span class="sz-row-main"><span class="sz-row-title" style="color:var(--sz-danger)">Abmelden</span></span></button>
    </div>
    ${settings.aiWorkerUrl ? '' : '<p class="sz-mute" style="margin-top:18px">⚠️ Die KI ist noch nicht eingerichtet: in der Verwaltung unter Einstellungen → KI-Angebotserstellung die Worker-Adresse eintragen.</p>'}
  `;
  viewEl.querySelector('#sz-logout').addEventListener('click', () => lockNow());
}

// ---------------------------------------------------------------------------
// Bottom-Sheet
// ---------------------------------------------------------------------------
function oeffneSheet(html) {
  schliesseSheet();
  const bg = document.createElement('div');
  bg.className = 'sz-sheet-bg';
  bg.id = 'sz-sheet-bg';
  bg.innerHTML = `<div class="sz-sheet" role="dialog" aria-modal="true">${html}</div>`;
  bg.addEventListener('click', (e) => { if (e.target === bg) schliesseSheet(); });
  document.body.appendChild(bg);
  return bg.querySelector('.sz-sheet');
}

function schliesseSheet() {
  document.getElementById('sz-sheet-bg')?.remove();
}

document.addEventListener('keydown', (e) => { if (e.key === 'Escape') schliesseSheet(); });

boot();
