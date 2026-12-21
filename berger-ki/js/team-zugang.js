// Ansicht für Mitarbeiter (Werkora-Rolle „mitarbeiter“/„techniker“ oder
// ohne Werkora ein per Einladungscode verbundenes Konto): nur die eigenen
// Baustellen, ohne Preise. Änderungen gehen als Meldung ans Büro (siehe
// baustelle.js), das sie ins Projekt übernimmt. Ohne Werkora dazu die
// eigenen Termine und die Zeiterfassung (Stempeluhr, Nachtragen).
import { store, dateien, uid } from './store.js';
import { esc, toast, sheet, schliesseSheet, formularDaten, bildAlsBlob, bestaetigen } from './ui.js';
import { formatDatum, formatMenge, heuteIso, WETTER } from './logik.js';
import { meldung, MELDUNG_ARTEN, meldungPush } from './baustelle.js';
import { markiereFoto } from './markieren.js';
import { online, istAusstehend, istNetzFehler } from './offline.js';
import { pushMelde, oeffnePushEinstellungen } from './push.js';
import { ungelesen, ungelesenJeProjekt, gelesenAlle, gelesenBis, CHAT_SAMMLUNG } from './chat.js';
import { oeffneChat } from './chat-ansicht.js';
import { FAHRT_ARTEN, FAHRT_ART_NAME, fahrt, fahrtenVon, naechsterKmStand, fahrtVorschlaege } from './fahrtenbuch.js';
import {
  stempelStart, stempelStopp, laufMinuten, mindestPause, zeitDatensatz, nettoMinuten, stundenText,
  wochenStart, plusTageIso, kalenderwoche, freigabeId, zeitkonto,
} from './team.js';

const kopfzeile = (name) => `<div class="topbar team-kopf"><span class="mute klein">👷 ${esc(name || 'Mitarbeiter')}</span><span><button type="button" class="btn klein sekundaer" data-push-einstellungen aria-label="Benachrichtigungen" title="Benachrichtigungen">🔔</button> <button type="button" class="btn klein sekundaer" id="abmelden">Abmelden</button></span></div>`;

function naechsterTermin(b, heute = heuteIso()) {
  return (b.termine || []).filter((t) => t.datum >= heute).sort((x, y) => `${x.datum}${x.von}`.localeCompare(`${y.datum}${y.von}`))[0] || null;
}

const terminText = (t) => `${formatDatum(t.datum)}${t.von ? `, ${t.von}${t.bis ? `–${t.bis}` : ''} Uhr` : ''}${t.titel && t.titel !== 'Termin' ? ` · ${t.titel}` : ''}`;

export async function renderTeamZugang({ view, teile, nutzer, rolle, gemeinsam, eigen = false, abmelden, fotoQueue = null }) {
  const maId = rolle?.mitarbeiterId;
  const name = rolle?.name || nutzer.email;
  if (!view.dataset.pushGebunden) {
    view.dataset.pushGebunden = '1';
    view.addEventListener('click', (e) => { if (e.target.closest('[data-push-einstellungen]')) oeffnePushEinstellungen(); });
  }
  if (!gemeinsam || !maId) {
    view.innerHTML = `${kopfzeile(name)}
      <div class="leer"><div class="leer-icon">👷</div>
      <p>${!maId ? 'Dein Konto ist in Werkora noch keinem Mitarbeiter zugeordnet. Bitte im Büro melden.' : 'Der Mitarbeiter-Zugang ist für diesen Betrieb nicht eingerichtet (gemeinsamer Datenbestand fehlt).'}</p></div>`;
    view.querySelector('#abmelden').addEventListener('click', abmelden);
    return;
  }
  const ctx = { view, nutzer, maId, name, eigen, abmelden, fotoQueue };
  if (teile[0] === 'b' && teile[1]) return renderBaustelle({ ...ctx, id: teile[1], chatAuf: teile[2] === 'chat' });
  if (eigen && teile[0] === 'zeiten') return renderZeiten({ ...ctx, wocheRoh: teile[1] });
  if (teile[0] === 'fahrten') return renderFahrten(ctx);
  return renderListe(ctx);
}

const reiter = (aktiv) => `<nav class="reiter" aria-label="Bereiche"><a href="#/" class="${aktiv === 'liste' ? 'aktiv' : ''}">🏗 Baustellen</a><a href="#/zeiten" class="${aktiv === 'zeiten' ? 'aktiv' : ''}">⏱ Meine Zeiten</a></nav>`;

// ---------------------------------------------------------------------------
// Zeiterfassung (nur ohne Werkora; mit Werkora erfassen Mitarbeiter dort)
// ---------------------------------------------------------------------------
async function meineZeiten(maId) {
  const [zeiten, freigaben] = await Promise.all([
    store.abfrage('zeiten', 'mitarbeiterId', '==', maId).catch(() => []),
    store.abfrage('freigaben', 'mitarbeiterId', '==', maId).catch(() => []),
  ]);
  return { zeiten: zeiten.filter((z) => !z._geloescht), freigaben };
}
const gesperrt = (z, freigaben, maId) => freigaben.some((f) => f.id === freigabeId(maId, z.woche || wochenStart(z.datum)));
const baustellenFuer = (maId) => store.abfrage('baustellen', 'mitarbeiterIds', 'array-contains', maId).catch(() => []);
// Chat: alle Nachrichten der Baustellen, denen man zugeteilt ist (Regeln lassen nur diese zu)
const meineChats = (maId) => store.abfrage(CHAT_SAMMLUNG, 'mitarbeiterIds', 'array-contains', maId).catch(() => []);

function stempelKarte(laufend, baustellen, { hier = '' } = {}) {
  if (laufend) {
    const b = baustellen.find((x) => x.id === laufend.projektId);
    return `<div class="karte stempel-karte laeuft">
      <div class="stempel-info"><span class="stempel-punkt"></span><span><b>Arbeitszeit läuft</b><span class="mute klein">seit ${esc(laufend.startzeit)} Uhr${b ? ` · ${esc(b.titel)}` : laufend.taetigkeit ? ` · ${esc(laufend.taetigkeit)}` : ''}</span></span><b class="stempel-uhr" id="stempel-uhr">${esc(stundenText(laufMinuten(laufend)))}</b></div>
      <button type="button" class="btn gefahr block" id="stempel-stopp">■ Arbeit beenden</button></div>`;
  }
  return `<div class="karte stempel-karte">
    <button type="button" class="btn block" id="stempel-start" data-hier="${esc(hier)}">▶ Arbeit beginnen${hier ? ' (hier)' : ''}</button>
    <a href="#/zeiten" class="mute klein stempel-link">Zeit nachtragen oder Woche ansehen ›</a></div>`;
}

let stempelTakt = null;
function bindeStempel({ view, nutzer, maId, laufend, baustellen, zeiten, neu }) {
  clearInterval(stempelTakt);
  const uhr = view.querySelector('#stempel-uhr');
  if (laufend && uhr) stempelTakt = setInterval(() => { if (!uhr.isConnected) { clearInterval(stempelTakt); return; } uhr.textContent = stundenText(laufMinuten(laufend)); }, 30000);
  view.querySelector('#stempel-start')?.addEventListener('click', (e) => {
    const hier = e.currentTarget.dataset.hier;
    const heute = heuteIso();
    const vorschlag = hier || (baustellen.length === 1 ? baustellen[0].id : baustellen.find((b) => (b.termine || []).some((t) => t.datum === heute))?.id || '');
    const s = sheet(`<h3>Arbeit beginnen</h3>
      <form id="sf">
        <label class="feld"><span>Wo arbeitest du?</span><select name="projektId"><option value="">Werkstatt / Büro / Sonstiges</option>
          ${baustellen.map((b) => `<option value="${esc(b.id)}" ${b.id === vorschlag ? 'selected' : ''}>${esc(b.titel)}</option>`).join('')}</select></label>
        <label class="feld"><span>Tätigkeit (optional)</span><input name="taetigkeit" list="st-t" autocomplete="off" placeholder="z. B. Montage, Fahrt"></label>
        <datalist id="st-t">${['Montage', 'Fahrt', 'Material holen', 'Werkstatt', 'Kundendienst'].map((t) => `<option value="${t}">`).join('')}</datalist>
        <button class="btn block" type="submit">▶ Jetzt beginnen</button>
      </form>`);
    s.querySelector('#sf').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const d = formularDaten(ev.target);
        await store.put('zeiten', stempelStart({ id: uid(), mitarbeiterId: maId, projektId: d.projektId, taetigkeit: d.taetigkeit, uid: nutzer.uid, laufend: zeiten }));
        toast('Arbeitszeit läuft', 'ok');
        neu();
      } catch (err) { toast(err.message, 'fehler'); }
    });
  });
  view.querySelector('#stempel-stopp')?.addEventListener('click', () => {
    const lauf = laufMinuten(laufend);
    const s = sheet(`<h3>Arbeit beenden</h3>
      <p class="mute" style="margin-top:-8px">Seit ${esc(laufend.startzeit)} Uhr: ${esc(stundenText(lauf))}</p>
      <form id="sf">
        <label class="feld"><span>Pause (Minuten)</span><input name="pauseMinuten" inputmode="numeric" value="${mindestPause(lauf)}"></label>
        <p class="mute klein" style="margin-top:-6px">Gesetzlich: über 6 Std. mindestens 30 min, über 9 Std. 45 min.</p>
        <label class="feld"><span>Was hast du gemacht? (optional)</span><textarea name="beschreibung" rows="2">${esc(laufend.beschreibung || '')}</textarea></label>
        <button class="btn gefahr block" type="submit">■ Beenden</button>
      </form>`);
    s.querySelector('#sf').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const d = formularDaten(ev.target);
        const fertig = stempelStopp(laufend, { pauseMinuten: d.pauseMinuten, beschreibung: d.beschreibung });
        if (fertig) { await store.put('zeiten', fertig); toast(`Gespeichert: ${stundenText(fertig.dauerMinuten)}`, 'ok'); } else { await store.remove('zeiten', laufend.id); toast('Unter einer Minute – nicht gespeichert'); }
        neu();
      } catch (err) { toast(err.message, 'fehler'); }
    });
  });
}

function zeitFormular({ z, baustellen, tag }) {
  return `<form id="zf">
    <label class="feld"><span>Datum</span><input type="date" name="datum" value="${esc(z?.datum || tag)}" max="${esc(heuteIso())}" required></label>
    <div class="reihe">
      <label class="feld"><span>Beginn</span><input type="time" name="startzeit" value="${esc(z?.startzeit || '07:00')}" required></label>
      <label class="feld"><span>Ende</span><input type="time" name="endzeit" value="${esc(z?.endzeit || '16:00')}" required></label>
      <label class="feld"><span>Pause (min)</span><input name="pauseMinuten" inputmode="numeric" value="${esc(z?.pauseMinuten ?? 30)}"></label>
    </div>
    <p class="mute klein" id="zf-netto"></p>
    <label class="feld"><span>Wo?</span><select name="projektId"><option value="">Werkstatt / Büro / Sonstiges</option>
      ${baustellen.map((b) => `<option value="${esc(b.id)}" ${z?.projektId === b.id ? 'selected' : ''}>${esc(b.titel)}</option>`).join('')}
      ${z?.projektId && !baustellen.some((b) => b.id === z.projektId) ? `<option value="${esc(z.projektId)}" selected>(frühere Baustelle)</option>` : ''}</select></label>
    <label class="feld"><span>Tätigkeit</span><input name="taetigkeit" value="${esc(z?.taetigkeit || '')}" autocomplete="off"></label>
    <label class="feld"><span>Notiz</span><textarea name="beschreibung" rows="2">${esc(z?.beschreibung || '')}</textarea></label>
    <button class="btn block" type="submit">Speichern</button>
    ${z ? '<button type="button" class="btn gefahr block" id="zf-weg" style="margin-top:10px">Löschen</button>' : ''}
  </form>`;
}

async function renderZeiten({ view, nutzer, maId, name, abmelden, wocheRoh }) {
  const woche = /^\d{4}-\d{2}-\d{2}$/.test(wocheRoh || '') ? wochenStart(wocheRoh) : wochenStart(heuteIso());
  view.innerHTML = `${kopfzeile(name)}${reiter('zeiten')}<p class="mute">Lade …</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const [{ zeiten, freigaben }, baustellen] = await Promise.all([meineZeiten(maId), baustellenFuer(maId)]);
  const laufend = zeiten.find((z) => z.laeuft);
  const bis = plusTageIso(woche, 6);
  const inWoche = zeiten.filter((z) => z.datum >= woche && z.datum <= bis).sort((a, b) => `${a.datum}${a.startzeit}`.localeCompare(`${b.datum}${b.startzeit}`));
  const ist = inWoche.reduce((n, z) => n + (Number(z.dauerMinuten) || 0), 0);
  const fw = freigaben.find((f) => f.id === freigabeId(maId, woche));
  const konto = zeitkonto(freigaben, maId);
  const { kw, jahr } = kalenderwoche(woche);
  const bName = Object.fromEntries(baustellen.map((b) => [b.id, b.titel]));
  const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const tage = [...new Set(inWoche.map((z) => z.datum))];
  view.innerHTML = `${kopfzeile(name)}${reiter('zeiten')}
    ${stempelKarte(laufend, baustellen)}
    <div class="woche-nav">
      <a class="rund" href="#/zeiten/${plusTageIso(woche, -7)}" aria-label="Vorige Woche">‹</a>
      <div><strong>KW ${kw}/${jahr}</strong><span class="mute">${esc(formatDatum(woche))} – ${esc(formatDatum(bis))}</span></div>
      <a class="rund" href="#/zeiten/${plusTageIso(woche, 7)}" aria-label="Nächste Woche">›</a>
    </div>
    <div class="zk-summen karte" style="padding:12px 14px">
      <span>Woche <b>${esc(stundenText(ist))}</b></span>
      ${fw ? `<span>Soll <b>${esc(stundenText(fw.soll))}</b></span><span class="marke ok">vom Büro freigegeben</span>` : '<span class="marke warn">noch nicht freigegeben</span>'}
      ${konto.wochen ? `<span>Zeitkonto <b class="${konto.saldo < 0 ? 'rot' : ''}">${esc(stundenText(konto.saldo, { vorzeichen: true }))}</b></span>` : ''}
    </div>
    ${tage.length ? tage.map((tag) => {
      const liste = inWoche.filter((z) => z.datum === tag);
      return `<div class="label"><span>${WT[new Date(`${tag}T12:00:00`).getDay()]} ${esc(formatDatum(tag))}</span><span>${esc(stundenText(liste.reduce((n, z) => n + (Number(z.dauerMinuten) || 0), 0)))}</span></div>
        <div class="karte">${liste.map((z) => `<button type="button" class="zeile" data-z="${esc(z.id)}" ${z.laeuft ? 'disabled' : ''}>
          <span class="zeile-main"><span class="zeile-titel">${z.laeuft ? `ab ${esc(z.startzeit)} – läuft` : `${esc(z.startzeit)}–${esc(z.endzeit)}`}${z.pauseMinuten ? ` <small class="mute">(${esc(z.pauseMinuten)} min Pause)</small>` : ''}</span>
          <span class="zeile-sub">${esc([bName[z.projektId] || (z.projektId ? 'Baustelle' : ''), z.taetigkeit, z.beschreibung].filter(Boolean).join(' · ') || '–')}${istAusstehend(z) ? ' · 📴 noch nicht übertragen' : ''}</span></span>
          <span class="betrag">${z.laeuft ? '…' : esc(stundenText(Number(z.dauerMinuten) || 0))}</span></button>`).join('')}</div>`;
    }).join('') : '<div class="leer"><p>Keine Zeiten in dieser Woche.</p></div>'}
    ${fw ? '<p class="mute klein">Diese Woche ist freigegeben. Änderungen bitte im Büro melden.</p>' : '<button type="button" class="btn sekundaer block" id="nachtragen" style="margin-top:14px">＋ Zeit nachtragen</button>'}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const neu = () => { schliesseSheet(); return renderZeiten({ view, nutzer, maId, name, abmelden, wocheRoh: woche }); };
  bindeStempel({ view, nutzer, maId, laufend, baustellen, zeiten, neu });
  const bearbeite = (z) => {
    if (z && gesperrt(z, freigaben, maId)) { toast('Diese Woche ist schon freigegeben – Änderungen bitte im Büro melden.'); return; }
    const tag = heuteIso() >= woche && heuteIso() <= bis ? heuteIso() : woche;
    const s = sheet(`<h3>${z ? 'Zeit ändern' : 'Zeit nachtragen'}</h3>${zeitFormular({ z, baustellen, tag })}`);
    const f = s.querySelector('#zf');
    const netto = () => { const d = formularDaten(f); const m = nettoMinuten(d.startzeit, d.endzeit, d.pauseMinuten); s.querySelector('#zf-netto').textContent = m ? `Arbeitszeit: ${stundenText(m)}` : ''; };
    f.addEventListener('input', netto);
    netto();
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const d = { ...formularDaten(f), mitarbeiterId: maId };
        if (d.datum > heuteIso()) throw new Error('Zeiten in der Zukunft gehen nicht.');
        const neuZ = zeitDatensatz(d, { id: uid(), alt: z || {}, quelle: 'mitarbeiter', uid: nutzer.uid });
        if (gesperrt(neuZ, freigaben, maId)) throw new Error('Diese Woche ist schon freigegeben – bitte im Büro melden.');
        await store.put('zeiten', neuZ);
        toast('Gespeichert', 'ok');
        neu();
      } catch (err) { toast(err.message, 'fehler'); }
    });
    s.querySelector('#zf-weg')?.addEventListener('click', async () => {
      if (!(await bestaetigen('Diesen Eintrag löschen?', { ja: 'Löschen' }))) return;
      try { await store.remove('zeiten', z.id); toast('Gelöscht', 'ok'); neu(); } catch (err) { toast(err.message, 'fehler'); }
    });
  };
  view.querySelector('#nachtragen')?.addEventListener('click', () => bearbeite(null));
  view.querySelectorAll('[data-z]').forEach((b) => b.addEventListener('click', () => bearbeite(inWoche.find((z) => z.id === b.dataset.z))));
}

// ---------------------------------------------------------------------------
// Baustellen
// ---------------------------------------------------------------------------
const terminZeit = (t) => {
  const [d, u] = String(t.start || '').split('T');
  return { datum: d, uhr: u || '' };
};

async function renderListe({ view, nutzer, maId, name, eigen, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${eigen ? reiter('liste') : ''}<h1 class="h1">Meine Baustellen</h1><p class="mute">Lade …</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const [baustellen, zeitDaten, termine, chats, fahrzeuge] = await Promise.all([
    store.abfrage('baustellen', 'mitarbeiterIds', 'array-contains', maId),
    eigen ? meineZeiten(maId) : null,
    eigen ? store.abfrage('termine', 'mitarbeiterIds', 'array-contains', maId).catch(() => []) : [],
    meineChats(maId),
    meineFahrzeuge(maId),
  ]);
  const chatNeu = Object.fromEntries(ungelesenJeProjekt(chats, gelesenAlle(), nutzer.uid).map((e) => [e.projektId, e.anzahl]));
  const liste = baustellen
    .map((b) => ({ b, t: naechsterTermin(b) }))
    .sort((x, y) => (x.t ? `${x.t.datum}${x.t.von}` : '9').localeCompare(y.t ? `${y.t.datum}${y.t.von}` : '9') || x.b.titel.localeCompare(y.b.titel));
  const laufend = zeitDaten?.zeiten.find((z) => z.laeuft);
  const bis = plusTageIso(heute, 13);
  const kommend = termine.filter((t) => !t._geloescht && t.status !== 'storniert')
    .filter((t) => { const { datum } = terminZeit(t); const ende = t.ende || datum; return ende >= heute && datum <= bis; })
    .sort((a, b) => String(a.start).localeCompare(String(b.start))).slice(0, 10);
  const bTitel = Object.fromEntries(baustellen.map((b) => [b.id, b.titel]));
  view.innerHTML = `${kopfzeile(name)}${eigen ? reiter('liste') : ''}
    ${eigen ? stempelKarte(laufend, baustellen) : ''}
    ${fahrtenKarte(fahrzeuge)}
    ${eigen ? `<h2 class="h2">Meine Termine <small>nächste 2 Wochen</small></h2>
      ${kommend.length ? `<div class="karte">${kommend.map((t) => {
        const { datum, uhr } = terminZeit(t);
        const b = t.kiProjektId && bTitel[t.kiProjektId] ? t.kiProjektId : '';
        return `<${b ? `a href="#/b/${encodeURIComponent(b)}"` : 'div'} class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(formatDatum(datum))}${uhr ? `, ${esc(uhr)} Uhr` : ''}${t.ende && t.ende > datum ? ` – ${esc(formatDatum(t.ende))}` : ''}</span>
          <span class="zeile-sub">${esc([t.titel, t.ort].filter(Boolean).join(' · '))}</span></span>${b ? '<span class="pfeil">›</span>' : ''}</${b ? 'a' : 'div'}>`;
      }).join('')}</div>` : '<p class="mute">Keine Termine in den nächsten zwei Wochen.</p>'}` : ''}
    <h1 class="h1" ${eigen ? 'style="font-size:1.25rem;margin-top:22px"' : ''}>Meine Baustellen</h1>
    ${liste.length ? `<div class="karte">${liste.map(({ b, t }) => `
      <a class="zeile" href="#/b/${encodeURIComponent(b.id)}" data-baustelle="${esc(b.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(b.titel)}${chatNeu[b.id] ? ` <span class="chip klein neu">💬 ${chatNeu[b.id]} neu</span>` : ''}</span>
        <span class="zeile-sub">${esc([b.ort, t ? `📅 ${terminText(t)}` : ''].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></a>`).join('')}</div>`
      : '<div class="leer"><div class="leer-icon">🏗️</div><p>Dir ist gerade keine Baustelle zugeteilt.</p></div>'}
    <p class="mute klein">Du siehst nur die Baustellen, denen dich das Büro zugeteilt hat – ohne Preise und Rechnungen.</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  if (eigen) bindeStempel({ view, nutzer, maId, laufend, baustellen, zeiten: zeitDaten.zeiten, neu: () => { schliesseSheet(); return renderListe({ view, nutzer, maId, name, eigen, abmelden }); } });
}

async function renderBaustelle({ view, id, nutzer, maId, name, eigen, abmelden, fotoQueue, chatAuf = false }) {
  let b;
  try { b = await store.get('baustellen', id); } catch { b = null; }
  if (!b || !(b.mitarbeiterIds || []).includes(maId)) {
    view.innerHTML = `${kopfzeile(name)}<div class="leer"><p>Diese Baustelle ist dir nicht (mehr) zugeteilt.</p><a class="btn" href="#/">Meine Baustellen</a></div>`;
    view.querySelector('#abmelden').addEventListener('click', abmelden);
    return;
  }
  const offen = (await store.abfrage('meldungen', 'mitarbeiterId', '==', maId).catch(() => [])).filter((m) => m.projektId === id)
    .sort((x, y) => String(y.am).localeCompare(String(x.am)));
  // Fotos, die auf Netz warten (noch nicht hochgeladen)
  const fotosWartend = fotoQueue ? (await fotoQueue.meine().catch(() => [])).filter((e) => e.meldung?.projektId === id) : [];
  // Haken, die noch beim Büro liegen, schon anzeigen
  const checkOffen = {};
  for (const m of [...offen].reverse()) if (m.art === 'check') checkOffen[m.daten.punktId] = m.daten.an;
  const erledigtGemeldet = new Set(offen.filter((m) => m.art === 'mangelErledigt').map((m) => m.daten.mangelId));
  const k = b.kunde;
  const adresse = b.ort || [k?.strasse, [k?.plz, k?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const termine = (b.termine || []).filter((t) => t.datum >= heuteIso()).sort((x, y) => `${x.datum}${x.von}`.localeCompare(`${y.datum}${y.von}`));
  const maengelOffen = (b.maengel || []).filter((m) => m.status !== 'erledigt');

  view.innerHTML = `${kopfzeile(name)}
    <a href="#/" class="mute klein">‹ Meine Baustellen</a>
    <h1 class="h1 h1-detail">${esc(b.titel)}</h1>
    ${adresse ? `<p class="text">📍 <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}" target="_blank" rel="noopener">${esc(adresse)}</a></p>` : ''}
    ${k ? `<div class="chip-reihe">${k.telefon ? `<a class="chip" href="tel:${esc(String(k.telefon).replace(/[^\d+]/g, ''))}">📞 ${esc(k.ansprechpartner || k.name)}</a>` : `<span class="chip grau">👤 ${esc(k.name)}</span>`}</div>` : ''}
    ${b.beschreibung ? `<p class="text">${esc(b.beschreibung)}</p>` : ''}

    ${eigen ? '<div id="stempel-box"></div>' : ''}
    <div class="stack" style="margin:14px 0">
      <label class="btn block">📷 Foto aufnehmen<input type="file" accept="image/*" capture="environment" id="foto" hidden></label>
      <div class="reihe">
        <button type="button" class="btn sekundaer" id="tagebuch">📓 Tagebuch</button>
        <button type="button" class="btn sekundaer" id="mangel">⚠ Mangel</button>
        <button type="button" class="btn sekundaer" id="notiz">✎ Notiz</button>
      </div>
      <button type="button" class="btn sekundaer block" id="chat">💬 Chat mit dem Büro</button>
    </div>

    ${offen.length || fotosWartend.length ? `<h2 class="h2">Gemeldet <small>${offen.length + fotosWartend.length}</small></h2>
      <div class="karte">${fotosWartend.map((e) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">📴 Foto</span><span class="zeile-sub">${esc(e.name)} · auf dem Gerät, wird hochgeladen, sobald Netz da ist</span></span></div>`).join('')}${offen.map((m) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${istAusstehend(m) ? '📴 ' : ''}${esc(MELDUNG_ARTEN[m.art])}</span><span class="zeile-sub">${esc(meldungKurz(m, b))} · ${istAusstehend(m) ? 'noch nicht übertragen (kein Netz)' : 'wartet auf Übernahme im Büro'}</span></span></div>`).join('')}</div>` : ''}

    ${ablaufHtml(b, maId)}

    <h2 class="h2">Termine</h2>
    ${termine.length ? `<div class="karte">${termine.map((t) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(terminText(t))}</span>${t.notiz ? `<span class="zeile-sub">${esc(t.notiz)}</span>` : ''}</span></div>`).join('')}</div>` : '<p class="mute">Keine kommenden Termine.</p>'}

    ${(b.leistungen || []).length ? `<h2 class="h2">Leistungen</h2><div class="karte">${b.leistungen.map((l) => `<div class="pos"><span class="pos-kopf"><span>${esc(l.bezeichnung)}</span><span>${esc(formatMenge(l.menge))} ${esc(l.einheit)}</span></span>${l.beschreibung ? `<span class="pos-sub">${esc(l.beschreibung)}</span>` : ''}</div>`).join('')}</div>` : ''}

    <h2 class="h2">Checkliste</h2>
    <div class="karte" id="checkliste">${(b.checkliste || []).map((c) => {
      const an = c.id in checkOffen ? checkOffen[c.id] : c.erledigt;
      return `<label class="check zeile"><input type="checkbox" data-check="${esc(c.id)}" ${an ? 'checked' : ''}> <span>${esc(c.text)}</span></label>`;
    }).join('')}</div>

    <h2 class="h2">Mängel <small>${maengelOffen.length || ''}</small></h2>
    ${maengelOffen.length ? `<div class="karte">${maengelOffen.map((m) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(m.text)}</span><span class="zeile-sub">${esc([m.ort, m.frist ? `bis ${formatDatum(m.frist)}` : ''].filter(Boolean).join(' · '))}</span></span>
      ${erledigtGemeldet.has(m.id) ? '<span class="mute klein">✓ gemeldet</span>' : `<button type="button" class="btn klein sekundaer" data-erledigt="${esc(m.id)}">Erledigt</button>`}</div>`).join('')}</div>` : '<p class="mute">Keine offenen Mängel.</p>'}

    <h2 class="h2">Bautagebuch</h2>
    ${(b.tagebuch || []).length ? `<div class="karte">${[...b.tagebuch].reverse().slice(0, 10).map((e) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(formatDatum(e.datum))}</span><span class="zeile-sub">${esc(e.arbeiten)}${e.besonderheiten ? ` · ${esc(e.besonderheiten)}` : ''}</span></span></div>`).join('')}</div>` : '<p class="mute">Noch keine Einträge.</p>'}`;

  const melde = async (art, daten, erfolg) => {
    const m = meldung({ id: uid(), projektId: id, mitarbeiterId: maId, uid: nutzer.uid, name, art, daten });
    await store.put('meldungen', m);
    if (art !== 'check') pushMelde('meldung', meldungPush(m, { titel: b.titel, text: meldungKurz(m, b) }));
    toast(online() ? (erfolg || 'Ans Büro gemeldet') : `${erfolg || 'Gespeichert'} – wird gesendet, sobald wieder Netz da ist`, 'ok');
  };
  const neu = () => { schliesseSheet(); return renderBaustelle({ view, id, nutzer, maId, name, eigen, abmelden, fotoQueue }); };
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  // Chat mit dem Büro: Team kommt aus dem Baustellenblatt (so prüfen es auch die Regeln)
  const chatKnopf = view.querySelector('#chat');
  const chatOeffnen = () => oeffneChat({
    nachSchliessen: () => { chatKnopf.textContent = '💬 Chat mit dem Büro'; chatKnopf.classList.remove('neu-hinweis'); },
    projektId: id,
    titel: b.titel,
    ich: { uid: nutzer.uid, name, rolle: 'mitarbeiter', mitarbeiterId: maId },
    team: async () => ((await store.get('baustellen', id).catch(() => null)) || b).mitarbeiterIds || [],
    laden: async () => (await meineChats(maId)).filter((n) => n.projektId === id),
  });
  chatKnopf.addEventListener('click', () => {
    chatKnopf.textContent = '💬 Chat mit dem Büro';
    chatKnopf.classList.remove('neu-hinweis');
    chatOeffnen();
  });
  meineChats(maId).then((alle) => {
    const anzahl = ungelesen(alle.filter((n) => n.projektId === id), gelesenBis(id), nutzer.uid);
    if (anzahl && chatKnopf.isConnected) { chatKnopf.textContent = `💬 Chat mit dem Büro · ${anzahl} neu`; chatKnopf.classList.add('neu-hinweis'); }
  });
  if (chatAuf) setTimeout(chatOeffnen, 0);
  if (eigen) {
    meineZeiten(maId).then(async ({ zeiten }) => {
      const box = view.querySelector('#stempel-box');
      if (!box) return;
      const laufend = zeiten.find((z) => z.laeuft);
      const baustellen = await baustellenFuer(maId);
      box.innerHTML = stempelKarte(laufend, baustellen, { hier: id });
      bindeStempel({ view, nutzer, maId, laufend, baustellen, zeiten, neu });
    }).catch(() => {});
  }
  view.querySelectorAll('[data-check]').forEach((el) => el.addEventListener('change', async () => {
    try { await melde('check', { punktId: el.dataset.check, an: el.checked }, el.checked ? 'Abgehakt' : 'Haken entfernt'); } catch (err) { el.checked = !el.checked; toast(err.message, 'fehler'); }
  }));
  view.querySelectorAll('[data-erledigt]').forEach((el) => el.addEventListener('click', async () => {
    try { await melde('mangelErledigt', { mangelId: el.dataset.erledigt }, 'Als erledigt gemeldet'); neu(); } catch (err) { toast(err.message, 'fehler'); }
  }));
  const formular = (titel, felder, art, umwandeln) => {
    const s = sheet(`<h3>${titel}</h3><form id="mf">${felder}<button class="btn block" type="submit">Ans Büro senden</button></form>`);
    s.querySelector('#mf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await melde(art, umwandeln(formularDaten(e.target))); neu(); } catch (err) { toast(err.message, 'fehler'); }
    });
  };
  view.querySelector('#tagebuch').addEventListener('click', () => formular('Bautagebuch', `
    <label class="feld"><span>Datum</span><input type="date" name="datum" value="${heuteIso()}" required></label>
    <label class="feld"><span>Was wurde gemacht?</span><textarea name="arbeiten" rows="4" required></textarea></label>
    <label class="feld"><span>Besonderheiten (optional)</span><textarea name="besonderheiten" rows="2"></textarea></label>
    <div class="reihe"><label class="feld"><span>Wetter</span><select name="wetter"><option value=""></option>${WETTER.map((w) => `<option>${esc(w)}</option>`).join('')}</select></label>
    <label class="feld"><span>Temperatur °C</span><input name="temperatur" inputmode="numeric"></label></div>`, 'tagebuch', (d) => d));
  view.querySelector('#mangel').addEventListener('click', () => formular('Mangel melden', `
    <label class="feld"><span>Was ist nicht in Ordnung?</span><textarea name="text" rows="3" required></textarea></label>
    <label class="feld"><span>Wo? (optional)</span><input name="ort" placeholder="z. B. Flur EG"></label>`, 'mangel', (d) => d));
  view.querySelector('#notiz').addEventListener('click', () => formular('Notiz ans Büro', `
    <label class="feld"><span>Notiz</span><textarea name="text" rows="4" required placeholder="z. B. Material fehlt, Kunde wünscht zusätzlich …"></textarea></label>`, 'notiz', (d) => d));
  view.querySelector('#foto').addEventListener('change', async (e) => {
    const datei = e.target.files?.[0];
    e.target.value = '';
    if (!datei) return;
    // Optional markieren (Pfeil, Kreis, Text …), bevor es ans Büro geht
    const groesse = dateien.inline ? { maxSeite: 1024, qualitaet: 0.6 } : { maxSeite: 2000, qualitaet: 0.82 };
    const markiert = await markiereFoto(datei, { titel: 'Foto markieren (optional)', ohne: 'Ohne Markierung senden', fertig: 'Senden', ...groesse }).catch(() => 'ohne');
    if (!markiert) return;
    const f = markiert === 'ohne' ? datei : markiert.blob;
    let vormerken = null;
    try {
      const blob = await bildAlsBlob(f, dateien.inline ? { maxSeite: 1024, qualitaet: 0.6 } : { maxSeite: 2000, qualitaet: 0.82 });
      const dateiId = uid();
      const dateiname = `Baustelle ${new Date().toISOString().slice(0, 16).replace('T', ' ')}.jpg`;
      // Ohne Netz: Foto auf dem Gerät ablegen und später hochladen
      vormerken = fotoQueue && !dateien.inline ? async () => {
        const vorlage = { id: uid(), projektId: id, mitarbeiterId: maId, uid: nutzer.uid, name, art: 'foto', daten: { name: dateiname, mime: 'image/jpeg', groesse: blob.size }, am: new Date().toISOString() };
        await fotoQueue.vormerken({ dateiId, name: dateiname, blob, mime: 'image/jpeg', meldung: vorlage });
        toast('Kein Netz – das Foto ist auf dem Gerät gespeichert und wird hochgeladen, sobald wieder Netz da ist.', 'ok');
        neu();
      } : null;
      if (vormerken && !online()) { await vormerken(); return; }
      toast('Foto wird hochgeladen …');
      const { pfad, url } = await dateien.hochladen(dateiId, dateiname, blob, 'image/jpeg');
      await melde('foto', { url, pfad, name: dateiname, mime: 'image/jpeg', groesse: blob.size }, 'Foto ans Büro geschickt');
      neu();
    } catch (err) {
      if (vormerken && istNetzFehler(err)) { try { await vormerken(); return; } catch (e2) { err = e2; } }
      toast(err.message || 'Foto fehlgeschlagen', 'fehler');
    } finally { e.target.value = ''; }
  });
}

/** Bauzeitenplan des Büros: was läuft, was kommt (eigene Vorgänge mit 👷). */
function ablaufHtml(b, maId, heute = heuteIso()) {
  const liste = (b.ablauf || []).filter((v) => !v.erledigt && v.bis >= heute);
  if (!liste.length) return '';
  const kurz = (iso) => formatDatum(iso).slice(0, 6);
  return `<h2 class="h2">Bauablauf <small>${liste.length}</small></h2>
    <div class="karte">${liste.slice(0, 12).map((v) => {
      const laeuft = v.von <= heute;
      const ich = (v.mitarbeiterIds || []).includes(maId);
      return `<div class="zeile ablauf-zeile ${laeuft ? 'laeuft' : ''}"><span class="zeile-main"><span class="zeile-titel">${ich ? '👷 ' : ''}${esc(v.name)}</span>
        <span class="zeile-sub">${esc([v.von === v.bis ? kurz(v.von) : `${kurz(v.von)} – ${kurz(v.bis)}`, v.gewerk, laeuft ? 'läuft gerade' : ''].filter(Boolean).join(' · '))}</span></span></div>`;
    }).join('')}</div>`;
}

function meldungKurz(m, b) {
  const d = m.daten || {};
  if (m.art === 'tagebuch') return `${formatDatum(d.datum)}: ${d.arbeiten}`;
  if (m.art === 'mangel' || m.art === 'notiz') return d.text;
  if (m.art === 'mangelErledigt') return (b.maengel || []).find((x) => x.id === d.mangelId)?.text || 'Mangel';
  if (m.art === 'check') return `${(b.checkliste || []).find((c) => c.id === d.punktId)?.text || d.punktId}: ${d.an ? 'erledigt' : 'offen'}`;
  if (m.art === 'foto') return d.name;
  return '';
}

// ---------------------------------------------------------------------------
// Fahrtenbuch: Fahrer tragen ihre Fahrten selbst ein (nur neu anlegen;
// Korrekturen und Storno macht das Büro mit Protokoll).
// ---------------------------------------------------------------------------
const meineFahrzeuge = (maId) => store.abfrage('inventar', 'fahrerId', '==', maId)
  .then((l) => l.filter((x) => x.art === 'fahrzeug' && !x._geloescht && !x.ausgemustert).sort((a, b) => a.name.localeCompare(b.name, 'de')))
  .catch(() => []);

// Eigene letzte Fahrt oder Stand am Fahrzeug (das Büro zieht ihn aus allen Fahrten nach)
const kmStandFuer = (meine, fz) => Math.max(Number(naechsterKmStand(meine, fz)) || 0, Number(fz.km) || 0) || '';

function fahrtenKarte(fahrzeuge) {
  if (!fahrzeuge.length) return '';
  return `<a class="karte zeile fahrten-karte" href="#/fahrten" style="margin-bottom:14px"><span class="aufgabe-icon" aria-hidden="true">🚗</span>
    <span class="zeile-main"><span class="zeile-titel">Fahrtenbuch</span><span class="zeile-sub">${esc(fahrzeuge.map((f) => f.name).join(', '))} · Fahrt eintragen</span></span><span class="pfeil">›</span></a>`;
}

async function renderFahrten({ view, nutzer, maId, name, eigen, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}<p class="mute">Lade …</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const [fahrzeuge, meine, baustellen, zeitDaten, termine] = await Promise.all([
    meineFahrzeuge(maId),
    store.abfrage('fahrten', 'mitarbeiterId', '==', maId).then((l) => l.filter((f) => !f._geloescht)).catch(() => []),
    baustellenFuer(maId),
    eigen ? meineZeiten(maId) : null,
    eigen ? store.abfrage('termine', 'mitarbeiterIds', 'array-contains', maId).catch(() => []) : [],
  ]);
  const neu = () => renderFahrten({ view, nutzer, maId, name, eigen, abmelden });
  // Baustellen als „Projekte“ für die Vorschläge (Kunde steht im Blatt)
  const projekte = baustellen.map((b) => ({ id: b.id, titel: b.titel, ort: b.ort, kundeId: b.kunde ? `b:${b.id}` : '', termine: b.termine || [] }));
  const kunden = baustellen.filter((b) => b.kunde).map((b) => ({ id: `b:${b.id}`, firma: b.kunde.name }));
  const termineTafel = termine.map((t) => ({ ...t, datum: String(t.start || t.datum || '').slice(0, 10), uhrzeit: String(t.start || '').slice(11, 16) || t.uhrzeit || '' }));
  const vorschlaege = (fz) => fahrtVorschlaege({ datum: heute, projekte, kunden, zeiten: zeitDaten?.zeiten || [], termine: termineTafel, fahrten: meine, fahrerId: maId, fahrzeugId: fz.id });
  const liste = [...meine].sort((a, b) => `${b.datum}${b.abfahrt}${b.kmStart}`.localeCompare(`${a.datum}${a.abfahrt}${a.kmStart}`)).slice(0, 40);
  view.innerHTML = `${kopfzeile(name)}
    <a href="#/" class="mute klein">‹ Zurück</a>
    <h1 class="h1">Fahrtenbuch</h1>
    ${fahrzeuge.length ? fahrzeuge.map((fz) => {
      const vs = vorschlaege(fz);
      return `<div class="karte" style="padding:14px;margin-bottom:12px">
        <b>🚐 ${esc(fz.name)}</b>${fz.modell ? ` <span class="mute">${esc(fz.modell)}</span>` : ''}<br>
        <span class="mute klein">Stand ${esc(Number(kmStandFuer(meine, fz) || 0).toLocaleString('de-DE'))} km</span>
        ${vs.length ? `<div class="chips-wrap" style="margin-top:10px">${vs.map((v, i) => `<button type="button" class="chip" data-vorschlag="${esc(fz.id)}:${i}">📍 ${esc(v.uhrzeit ? `${v.uhrzeit} ` : '')}${esc(v.ziel || v.zweck)}</button>`).join('')}</div>` : ''}
        <button type="button" class="btn block" data-fahrt-neu="${esc(fz.id)}" style="margin-top:10px">＋ Fahrt eintragen</button></div>`;
    }).join('') : '<div class="leer"><div class="leer-icon">🚗</div><p>Dir ist kein Fahrzeug zugeteilt. Das Büro trägt dich unter „Fahrzeuge“ als Fahrer ein.</p></div>'}
    ${liste.length ? `<h2 class="h2">Meine Fahrten</h2><div class="karte">${liste.map((f) => `<div class="zeile ${f.storniert ? 'storniert' : ''}"><span class="zeile-main">
      <span class="zeile-titel">${esc(formatDatum(f.datum))}${f.abfahrt ? ` ${esc(f.abfahrt)}` : ''} · ${esc(f.art === 'geschaeftlich' ? f.ziel : FAHRT_ART_NAME[f.art])}${istAusstehend(f) ? ' <span class="marke grau">wird gesendet</span>' : ''}</span>
      <span class="zeile-sub">${esc([f.fahrzeugName, f.art === 'geschaeftlich' ? f.zweck : '', `${f.kmStart.toLocaleString('de-DE')} → ${f.kmEnde.toLocaleString('de-DE')}`].filter(Boolean).join(' · '))}</span></span>
      <span class="betrag">${esc(f.km.toLocaleString('de-DE'))} km</span>${f.storniert ? '<span class="marke grau">storniert</span>' : ''}</div>`).join('')}</div>
      <p class="mute klein">Vertippt? Korrekturen macht das Büro – das Fahrtenbuch muss Änderungen nachvollziehbar halten.</p>` : ''}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const oeffne = (fz, vorlage = {}) => fahrtFormular({ fz, meine, baustellen, maId, name, nutzer, vorlage, fertig: neu });
  view.querySelectorAll('[data-fahrt-neu]').forEach((b) => b.addEventListener('click', () => oeffne(fahrzeuge.find((x) => x.id === b.dataset.fahrtNeu))));
  view.querySelectorAll('[data-vorschlag]').forEach((b) => b.addEventListener('click', () => {
    const [fid, i] = b.dataset.vorschlag.split(':');
    const fz = fahrzeuge.find((x) => x.id === fid);
    const v = vorschlaege(fz)[Number(i)];
    if (fz && v) oeffne(fz, { ziel: v.ziel, zweck: v.zweck, partner: v.partner, projektId: v.projektId, abfahrt: v.uhrzeit });
  }));
}

function fahrtFormular({ fz, meine, baustellen, maId, name, nutzer, vorlage = {}, fertig }) {
  const heute = heuteIso();
  const letzte = fahrtenVon(meine, fz.id).pop();
  const start = letzte && letzte.datum === heute ? letzte.ziel : '';
  const s = sheet(`
    <h3>Fahrt eintragen <small class="mute">${esc(fz.name)}</small></h3>
    <form id="tff">
      <div class="segment" role="radiogroup" aria-label="Art der Fahrt">${FAHRT_ARTEN.map(([k, l, i]) => `<label><input type="radio" name="art" value="${k}" ${k === 'geschaeftlich' ? 'checked' : ''}><span>${i} ${esc(l)}</span></label>`).join('')}</div>
      <div class="reihe">
        <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(heute)}" max="${esc(heute)}" required></label>
        <label class="feld"><span>Abfahrt</span><input name="abfahrt" type="time" value="${esc(vorlage.abfahrt || '')}"></label>
        <label class="feld"><span>Ankunft</span><input name="ankunft" type="time"></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>km-Stand Beginn</span><input name="kmStart" inputmode="numeric" value="${esc(kmStandFuer(meine, fz))}" required></label>
        <label class="feld"><span>km-Stand Ende</span><input name="kmEnde" inputmode="numeric"></label>
        <label class="feld"><span>oder gefahren</span><input name="strecke" inputmode="numeric" placeholder="km"></label>
      </div>
      <div data-nur="geschaeftlich">
        ${baustellen.length ? `<label class="feld"><span>Baustelle (optional)</span><select name="projektId"><option value="">–</option>${baustellen.map((b) => `<option value="${esc(b.id)}" ${b.id === vorlage.projektId ? 'selected' : ''}>${esc(b.titel)}</option>`).join('')}</select></label>` : ''}
        <label class="feld"><span>Start</span><input name="start" value="${esc(start)}" placeholder="z. B. Betrieb"></label>
        <label class="feld"><span>Ziel (Ort, Adresse)</span><input name="ziel" value="${esc(vorlage.ziel || '')}"></label>
        <label class="feld"><span>Zweck</span><input name="zweck" value="${esc(vorlage.zweck || '')}" placeholder="z. B. Montage, Material holen"></label>
        <label class="feld"><span>Geschäftspartner</span><input name="partner" value="${esc(vorlage.partner || '')}" placeholder="Kunde, Großhandel …"></label>
      </div>
      <button class="btn block" type="submit">Fahrt speichern</button>
    </form>`);
  const form = s.querySelector('#tff');
  const zeigeArt = () => { form.querySelector('[data-nur]').hidden = form.querySelector('[name="art"]:checked').value !== 'geschaeftlich'; };
  form.querySelectorAll('[name="art"]').forEach((r) => r.addEventListener('change', zeigeArt));
  form.projektId?.addEventListener('change', () => {
    const b = baustellen.find((x) => x.id === form.projektId.value);
    if (!b) return;
    if (!form.ziel.value) form.ziel.value = b.ort || '';
    if (!form.partner.value && b.kunde) form.partner.value = b.kunde.name;
    if (!form.zweck.value) form.zweck.value = `Baustelle: ${b.titel}`;
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const e = formularDaten(form);
      if (e.datum > heute) throw new Error('Fahrten in der Zukunft können nicht eingetragen werden.');
      if (e.art !== 'geschaeftlich') Object.assign(e, { projektId: '', zweck: '', partner: '', start: '', ziel: '' });
      const f = fahrt({ ...e, fahrzeugId: fz.id, fahrzeugName: fz.name, fahrerId: maId, fahrerName: name, umweg: '' }, { id: uid(), uid: nutzer.uid, quelle: 'mitarbeiter', mitarbeiterId: maId });
      const geschrieben = store.put('fahrten', f);
      if (online()) await geschrieben;
      else geschrieben.catch((err) => toast(`Fahrt nicht gespeichert: ${err.message}`, 'fehler'));
      schliesseSheet();
      toast(`Fahrt gespeichert · ${f.km.toLocaleString('de-DE')} km${online() ? '' : ' (wird gesendet, sobald Netz da ist)'}`, 'ok');
      fertig();
    } catch (err) { toast(istNetzFehler(err) ? 'Kein Netz – bitte gleich noch einmal.' : err.message, 'fehler'); }
  });
}
