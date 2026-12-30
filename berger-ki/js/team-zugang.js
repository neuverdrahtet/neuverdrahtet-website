// Ansicht für Mitarbeiter (Werkora-Rolle „mitarbeiter“/„techniker“ oder
// ohne Werkora ein per Einladungscode verbundenes Konto): nur die eigenen
// Baustellen, ohne Preise. Änderungen gehen als Meldung ans Büro (siehe
// baustelle.js), das sie ins Projekt übernimmt. Ohne Werkora dazu die
// eigenen Termine und die Zeiterfassung (Stempeluhr, Nachtragen).
import { holeStandort, naechsteBaustelle, ORT_FEHLT_TEXT } from './ortung.js';
import { store, dateien, uid } from './store.js';
import { offenVorAbnahme } from './arbeitsanleitungen.js';
import { esc, toast, sheet, schliesseSheet, formularDaten, bildAlsBlob, bestaetigen, oeffneDatei } from './ui.js';
import { DOK_ORDNER, dokSymbol } from './dokumente.js';
import { offeneUnterweisungen, quittung, quittungId } from './arbeitsschutz.js';
import { unterschreibenLassen } from './unterschrift.js';
import { formatDatum, formatMenge, heuteIso, WETTER } from './logik.js';
import { meldung, MELDUNG_ARTEN, meldungPush, stempelQrLesen } from './baustelle.js';
import { qrMatrix } from './girocode.js';
import { AB_BAUTEILE, AB_KLASSEN, AB_SYSTEME } from './abschottung.js';
import { starteScanner, kameraMoeglich } from './scan.js';
import { markiereFoto } from './markieren.js';
import { online, istAusstehend, istNetzFehler } from './offline.js';
import { pushMelde, oeffnePushEinstellungen, morgenAbgleich, budgetZeitMelden } from './push.js';
import { morgenPlanMitarbeiter } from './start.js';
import { befehlAus, befehlBeschreibung, BEISPIELE, naechsterTermin as naechsterTerminAlle } from './sprachbefehl.js';
import { materialText, restText, ANFORDERUNG_STATUS as MA_STATUS } from './materialanforderung.js';
import { plattform } from './plattform.js';
import { ungelesen, ungelesenJeProjekt, gelesenAlle, gelesenBis, CHAT_SAMMLUNG } from './chat.js';
import { oeffneChat } from './chat-ansicht.js';
import { FAHRT_ARTEN, FAHRT_ART_NAME, fahrt, fahrtenVon, naechsterKmStand, fahrtVorschlaege } from './fahrtenbuch.js';
import { urlaubsantrag, zieheZurueck, kontoAusSpiegel, urlaubstageIm, zeitraumText } from './urlaub.js';
import { stoppsHeute, mapsLinks, fahrt as fahrtSchaetzen } from './tour.js';
import { ankunftUm, unterwegsText, telefonRoh } from './kundeninfo.js';
import { whatsappNummer } from './bewertung.js';
import { regieFormular } from './regie-ansicht.js';
import { zusatzText, ABNAHME_PUNKTE, abnahmeBestaetigung } from './zusatzabnahme.js';
import { planWochenStart, wochenplan, markiereAenderungen, planStand, mitSonntagsplan } from './wochenplan.js';
import { regieStunden } from './regie.js';
import { krankmeldung, istKrankmeldung, krankHinweis } from './krankmeldung.js';
import { messStromkreis, messBewertung, MAX_STROMKREISE } from './messwerte.js';
import { offeneUebergabe } from './uebergabe.js';
import { fortschrittMeldung } from './leistungsstand.js';
import { werkzeugIdAusCode, pruefungAbgelaufen } from './werkzeugausgabe.js';
import { SCHUTZ } from './pruefung.js';
import { ABFAHRT_PUNKTE, ABFAHRT_HINWEIS, abfahrtKontrolle, abfahrtHeute } from './abfahrt.js';
import { BERICHT_HINWEIS, BERICHT_STATUS, montag, wocheText, berichtEntwurf, offeneWochen } from './berichtsheft.js';
import { AUSLAGE_ARTEN, AUSLAGE_ICON, AUSLAGE_HINWEIS, auslageAusEingabe } from './auslagen.js';
import { NOTDIENST_HINWEIS, tauschWunsch } from './notdienst.js';
import { SICHERHEITSREGELN, GEFAHREN, SICHERHEIT_HINWEIS, sicherheitsCheck } from './sicherheit.js';
import { PSA_ARTEN, PSA_NAME } from './psa.js';
import { SCHADEN_ARTEN, SCHADEN_ICON, SCHADEN_HINWEIS, PERSON_HINWEIS, schadenAusEingabe } from './schaden.js';
import { IDEE_KATEGORIEN, IDEE_ICON } from './ideen.js';
import { ENTSORGUNG_ARTEN, ENTSORGUNG_EINHEITEN, ENTSORGUNG_HINWEIS, entsorgungAusEingabe } from './entsorgung.js';
import { zugangZeilen } from './zugangshinweise.js';
import { inventurMeldung } from './inventur.js';
import { GERAETE_FELDER } from './geraetevorort.js';
import { SCHUTZKLASSEN, bewerteGeraet } from './geraete.js';
import { SCHULUNG_STATUS } from './weiterbildung.js';
import { wochenDaten, bestaetigbar, wochenzettelMeldung } from './wochenzettel.js';
import { LEITFAEDEN, FEHLERSUCHE_HINWEIS, EFK_HINWEIS, leitfaden, gehe, fehlersucheText } from './fehlersuche.js';
import { t as tx, SPRACHEN, sprache, setzeSprache, ladeSprache, speichereSprache, gespeicherteSprache, wochentag, zahl, gebiet } from './sprache.js';
import { nichtAngetroffenMeldung } from './nichtangetroffen.js';
import {
  stempelStart, stempelStopp, laufMinuten, mindestPause, zeitDatensatz, nettoMinuten, stundenText,
  wochenStart, plusTageIso, kalenderwoche, freigabeId, zeitkonto,
} from './team.js';

const kopfzeile = (name) => `<div class="topbar team-kopf"><span class="mute klein">👷 ${esc(name || tx('Mitarbeiter'))}</span><span><button type="button" class="btn klein sekundaer" data-sprache-wahl aria-label="${esc(tx('Sprache'))}" title="${esc(tx('Sprache'))}">🌐 ${esc(sprache().toUpperCase())}</button> <button type="button" class="btn klein sekundaer" data-push-einstellungen aria-label="${esc(tx('Benachrichtigungen'))}" title="${esc(tx('Benachrichtigungen'))}">🔔</button> <button type="button" class="btn klein sekundaer" id="abmelden">${esc(tx('Abmelden'))}</button></span></div>`;
// Stunden mit übersetzter Einheit
const std = (min, o) => stundenText(min, o).replace(' Std.', ` ${tx('Std.')}`);
const fehlerText = (err, ersatz = '') => tx(err?.message || ersatz);

/** Sprache wählen (gilt für dieses Gerät). */
function spracheWaehlen(neu) {
  const s = sheet(`<h3>🌐 ${esc(tx('Sprache'))}</h3>
    <p class="mute klein" style="margin-top:-8px">${esc(tx('Gilt für dieses Gerät. Texte vom Büro (Baustelle, Chat) bleiben, wie sie geschrieben wurden.'))}</p>
    <div class="karte">${SPRACHEN.map(([c, n]) => `<button type="button" class="zeile" data-sprache="${c}" lang="${c}"><span class="zeile-main"><span class="zeile-titel">${esc(n)}</span></span>${c === sprache() ? '<span class="marke ok">✓</span>' : ''}</button>`).join('')}</div>`);
  s.querySelectorAll('[data-sprache]').forEach((b) => b.addEventListener('click', () => {
    speichereSprache(b.dataset.sprache);
    schliesseSheet();
    neu();
  }));
}

function naechsterTermin(b, heute = heuteIso()) {
  return (b.termine || []).filter((t) => t.datum >= heute).sort((x, y) => `${x.datum}${x.von}`.localeCompare(`${y.datum}${y.von}`))[0] || null;
}

const terminText = (t) => `${formatDatum(t.datum)}${t.von ? `, ${tx('{zeit} Uhr', { zeit: `${t.von}${t.bis ? `–${t.bis}` : ''}` })}` : ''}${t.titel && t.titel !== 'Termin' ? ` · ${t.titel}` : ''}`;

export async function renderTeamZugang({ view, teile, nutzer, rolle, gemeinsam, eigen = false, abmelden, fotoQueue = null }) {
  const maId = rolle?.mitarbeiterId;
  const name = rolle?.name || nutzer.email;
  await ladeSprache(gespeicherteSprache());
  if (!view.dataset.pushGebunden) {
    view.dataset.pushGebunden = '1';
    view.addEventListener('click', (e) => {
      if (e.target.closest('[data-push-einstellungen]')) oeffnePushEinstellungen();
      if (e.target.closest('[data-sprache-wahl]')) spracheWaehlen(() => renderTeamZugang({ view, teile: location.hash.replace(/^#\/?/, '').split('/'), nutzer, rolle, gemeinsam, eigen, abmelden, fotoQueue }));
    });
  }
  if (!gemeinsam || !maId) {
    view.innerHTML = `${kopfzeile(name)}
      <div class="leer"><div class="leer-icon">👷</div>
      <p>${esc(!maId ? tx('Dein Konto ist in Werkora noch keinem Mitarbeiter zugeordnet. Bitte im Büro melden.') : tx('Der Mitarbeiter-Zugang ist für diesen Betrieb nicht eingerichtet (gemeinsamer Datenbestand fehlt).'))}</p></div>`;
    view.querySelector('#abmelden').addEventListener('click', abmelden);
    return;
  }
  const ctx = { view, nutzer, maId, name, eigen, abmelden, fotoQueue };
  if (teile[0] === 'b' && teile[1]) return renderBaustelle({ ...ctx, id: teile[1], chatAuf: teile[2] === 'chat' });
  if (eigen && teile[0] === 'stempel' && teile[1]) return renderStempelQr({ ...ctx, id: decodeURIComponent(teile[1]), qr: decodeURIComponent(teile[2] || '') });
  if (eigen && teile[0] === 'zeiten') return renderZeiten({ ...ctx, wocheRoh: teile[1] });
  if (eigen && teile[0] === 'urlaub') return renderUrlaub(ctx);
  if (eigen && teile[0] === 'auftrag') return renderAuftragMa(ctx);
  if (eigen && teile[0] === 'doku') return renderDokuMa(ctx);
  if (eigen && teile[0] === 'mein') return renderMeinMa(ctx);
  if (eigen && teile[0] === 'werkzeug') return renderWerkzeug(ctx);
  if (eigen && teile[0] === 'abfahrt') return renderAbfahrt(ctx);
  if (eigen && teile[0] === 'berichtsheft') return renderBerichtsheft({ ...ctx, wocheRoh: teile[1] });
  if (eigen && teile[0] === 'auslage') return renderAuslage(ctx);
  if (eigen && teile[0] === 'bereitschaft') return renderBereitschaft(ctx);
  if (eigen && teile[0] === 'schluessel') return renderSchluesselMa(ctx);
  if (eigen && teile[0] === 'psa') return renderPsaMa(ctx);
  if (eigen && teile[0] === 'schaden') return renderSchadenMa(ctx);
  if (eigen && teile[0] === 'nichtda') return renderNichtDaMa({ ...ctx, projektId: teile[1] ? decodeURIComponent(teile[1]) : '' });
  if (eigen && teile[0] === 'fuehrerschein') return renderFuehrerscheinMa(ctx);
  if (eigen && teile[0] === 'abschottung') return renderAbschottungMa(ctx);
  if (eigen && teile[0] === 'notlicht') return renderNotlichtMa(ctx);
  if (eigen && teile[0] === 'ausweis') return renderAusweisMa(ctx);
  if (eigen && teile[0] === 'einarbeitung') return renderEinarbeitungMa(ctx);
  if (eigen && teile[0] === 'idee') return renderIdeeMa(ctx);
  if (eigen && teile[0] === 'entsorgung') return renderEntsorgungMa(ctx);
  if (eigen && teile[0] === 'gespraech') return renderGespraechMa(ctx);
  if (eigen && teile[0] === 'reservieren') return renderReservierenMa(ctx);
  if (eigen && teile[0] === 'inventur') return renderInventurMa(ctx);
  if (eigen && teile[0] === 'schulungen') return renderSchulungenMa(ctx);
  if (eigen && teile[0] === 'geraete' && teile[1]) return renderGeraeteMa({ ...ctx, projektId: decodeURIComponent(teile[1]), gpId: teile[2] ? decodeURIComponent(teile[2]) : '' });
  if (teile[0] === 'fehlersuche') return renderFehlersuche(ctx);
  if (teile[0] === 'fahrten') return renderFahrten(ctx);
  if (teile[0] === 'woche') return renderWoche({ ...ctx, startRoh: teile[1] });
  if (teile[0] === 'unterweisung' && teile[1]) return renderUnterweisungMa({ ...ctx, id: decodeURIComponent(teile[1]) });
  return renderListe(ctx);
}

// Mitarbeiter-App: höchstens fünf Hauptbereiche (Crafturio Runde 29c). Unterseiten ohne eigenen Bereich zeigen alle fünf ohne Markierung.
const MA_BEREICH = { liste: 'heute', zeiten: 'zeit', woche: 'auftrag', auftrag: 'auftrag', doku: 'doku', urlaub: 'mein', mein: 'mein' };
const reiter = (aktiv) => {
  const b = MA_BEREICH[aktiv] || '';
  const a = (href, id, icon, text) => `<a href="${href}" data-ma-bereich="${id}" class="${b === id ? 'aktiv' : ''}"><span aria-hidden="true">${icon}</span> ${esc(tx(text))}</a>`;
  const haupt = `<nav class="reiter reiter-ma" aria-label="${esc(tx('Bereiche'))}">${a('#/', 'heute', '☀︎', 'Heute')}${a('#/zeiten', 'zeit', '⏱', 'Zeit')}${a('#/auftrag', 'auftrag', '🏗', 'Auftrag')}${a('#/doku', 'doku', '📝', 'Dokumentation')}${a('#/mein', 'mein', '👤', 'Mein Bereich')}</nav>`;
  const unter = b === 'auftrag'
    ? `<nav class="reiter reiter-unter" aria-label="${esc(tx('Auftrag'))}"><a href="#/auftrag" class="${aktiv === 'auftrag' ? 'aktiv' : ''}">🏗 ${esc(tx('Meine Baustellen'))}</a><a href="#/woche" class="${aktiv === 'woche' ? 'aktiv' : ''}">📅 ${esc(tx('Wochenplan'))}</a></nav>`
    : '';
  return haupt + unter;
};

/** Bereich „Auftrag“: zugeteilte Baustellen (Fotos, Mängel, Tagebuch, Abnahme gehen in der Baustelle). */
async function renderAuftragMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('auftrag')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const [baustellen, chats] = await Promise.all([store.abfrage('baustellen', 'mitarbeiterIds', 'array-contains', maId), meineChats(maId)]);
  const chatNeu = Object.fromEntries(ungelesenJeProjekt(chats, gelesenAlle(), nutzer.uid).map((e) => [e.projektId, e.anzahl]));
  const liste = baustellen.map((b) => ({ b, t: naechsterTermin(b) }))
    .sort((x, y) => (x.t ? `${x.t.datum}${x.t.von}` : '9').localeCompare(y.t ? `${y.t.datum}${y.t.von}` : '9') || x.b.titel.localeCompare(y.b.titel));
  view.innerHTML = `${kopfzeile(name)}${reiter('auftrag')}
    <h1 class="h1">${esc(tx('Meine Baustellen'))}</h1>
    ${liste.length ? `<div class="karte" id="ma-auftraege">${liste.map(({ b, t }) => `
      <a class="zeile" href="#/b/${encodeURIComponent(b.id)}" data-baustelle="${esc(b.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(b.titel)}${chatNeu[b.id] ? ` <span class="chip klein neu">💬 ${esc(tx('{n} neu', { n: chatNeu[b.id] }))}</span>` : ''}</span>
        <span class="zeile-sub">${esc([b.ort, t ? `📅 ${terminText(t)}` : ''].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></a>`).join('')}</div>`
      : `<div class="leer"><div class="leer-icon">🏗️</div><p>${esc(tx('Dir ist gerade keine Baustelle zugeteilt.'))}</p></div>`}
    <p class="mute klein">${esc(tx('Du siehst nur die Baustellen, denen dich das Büro zugeteilt hat – ohne Preise und Rechnungen.'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
}

/** Bereich „Dokumentation“: alles, was auf der Baustelle festgehalten oder gemeldet wird. */
async function renderDokuMa({ view, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('doku')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const [fahrzeuge, staende] = await Promise.all([meineFahrzeuge(maId), store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).catch(() => [])]);
  const stand = staende[0] || {};
  const k = (href, id, icon, text, extra = '') => `<a class="btn sekundaer block" href="${href}" id="${id}" style="margin-bottom:8px;text-align:left">${icon} ${esc(tx(text))}${extra}</a>`;
  view.innerHTML = `${kopfzeile(name)}${reiter('doku')}
    <h1 class="h1">📝 ${esc(tx('Dokumentation'))}</h1>
    <div class="ma-hub" id="ma-doku">
      ${k('#/auftrag', 'md-baustellen', '🏗', 'Meine Baustellen')}
      ${fahrzeuge.length ? k('#/abfahrt', 'md-abfahrt', '🚐', 'Abfahrtskontrolle') : ''}
      ${k('#/fahrten', 'md-fahrten', '🚗', 'Fahrtenbuch')}
      ${k('#/schaden', 'md-schaden', '💥', 'Schaden melden')}
      ${k('#/abschottung', 'md-abschottung', '🧯', 'Abschottung')}
      ${k('#/notlicht', 'md-notlicht', '🔦', 'Notlicht-Prüfung')}
      ${k('#/fehlersuche', 'md-fehlersuche', '🔎', 'Fehlersuche')}
      ${k('#/entsorgung', 'md-entsorgung', '♻️', 'Schrott')}
      ${stand.inventur ? k('#/inventur', 'md-inventur', '📋', 'Inventur', ` <span class="marke warn">${esc(formatDatum(stand.inventur.stichtag))}</span>`) : ''}
    </div>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
}

/** Bereich „Mein Bereich“: Urlaub, Werkzeug, Ausrüstung, Nachweise, Einstellungen des Geräts. */
async function renderMeinMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('mein')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const [fahrzeuge, staende] = await Promise.all([meineFahrzeuge(maId), store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).catch(() => [])]);
  const stand = staende[0] || {};
  const k = (href, id, icon, text, extra = '') => `<a class="btn sekundaer block" href="${href}" id="${id}" style="margin-bottom:8px;text-align:left">${icon} ${esc(tx(text))}${extra}</a>`;
  view.innerHTML = `${kopfzeile(name)}${reiter('mein')}
    <h1 class="h1">👤 ${esc(tx('Mein Bereich'))}</h1>
    <div class="ma-hub" id="ma-mein">
      <button type="button" class="btn sekundaer block" id="mm-krank" style="margin-bottom:8px;text-align:left">🤒 ${esc(tx('Krank melden'))}</button>
      ${k('#/urlaub', 'mm-urlaub', '🌴', 'Urlaub')}
      ${k('#/werkzeug', 'mm-werkzeug', '🧰', 'Mein Werkzeug')}
      ${k('#/psa', 'mm-psa', '🦺', 'PSA')}
      ${k('#/auslage', 'mm-auslage', '🧾', 'Auslage')}
      ${k('#/schulungen', 'mm-schulungen', '🎓', 'Schulungen')}
      ${fahrzeuge.length || stand.fuehrerschein ? k('#/fuehrerschein', 'mm-fuehrerschein', '🪪', 'Führerschein') : ''}
      ${stand.ausweis ? k('#/ausweis', 'mm-ausweis', '🆔', 'Firmenausweis') : ''}
      ${Object.keys(stand.schluessel || {}).length ? `<a class="btn sekundaer block" href="#/schluessel" id="mm-schluessel" style="margin-bottom:8px;text-align:left">🔑 ${esc(tx('Bei mir: {n} Schlüssel', { n: Object.keys(stand.schluessel).length }))}</a>` : ''}
      ${stand.azubi ? k('#/berichtsheft', 'mm-berichtsheft', '📒', 'Berichtsheft') : ''}
      ${stand.einarbeitung ? k('#/einarbeitung', 'mm-einarbeitung', '🧭', 'Einarbeitung') : ''}
      ${stand.notdienst?.wochen?.length ? k('#/bereitschaft', 'mm-bereitschaft', '🚨', 'Bereitschaft') : ''}
      ${(stand.reservierbar || []).length ? k('#/reservieren', 'mm-reservieren', '📅', 'Gerät reservieren') : ''}
      ${stand.gespraech || (stand.ziele || []).length ? k('#/gespraech', 'mm-gespraech', '🎯', 'Meine Ziele') : ''}
      ${k('#/idee', 'mm-idee', '💡', 'Idee')}
      <button type="button" class="btn sekundaer block" data-sprache-wahl style="margin-bottom:8px;text-align:left">🌐 ${esc(tx('Sprache'))}</button>
      <button type="button" class="btn sekundaer block" data-push-einstellungen style="margin-bottom:8px;text-align:left">🔔 ${esc(tx('Benachrichtigungen'))}</button>
    </div>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelector('#mm-krank').addEventListener('click', () => krankSheet({ maId, name, nutzer, fertig: () => renderMeinMa({ view, nutzer, maId, name, abmelden }) }));
}

// ---------------------------------------------------------------------------
// Zeiterfassung (nur ohne Werkora; mit Werkora erfassen Mitarbeiter dort)
// ---------------------------------------------------------------------------
async function meineZeiten(maId) {
  const [zeiten, freigaben, staende] = await Promise.all([
    store.abfrage('zeiten', 'mitarbeiterId', '==', maId).catch(() => []),
    store.abfrage('freigaben', 'mitarbeiterId', '==', maId).catch(() => []),
    store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).catch(() => []),
  ]);
  // Buchungen im Zeitkonto (Anfangssaldo, ausgezahlte Überstunden) kommen mit dem Urlaubsstand vom Büro
  return { zeiten: zeiten.filter((z) => !z._geloescht), freigaben, buchungen: staende[0]?.zeitBuchungen || [] };
}
const gesperrt = (z, freigaben, maId) => freigaben.some((f) => f.id === freigabeId(maId, z.woche || wochenStart(z.datum)));
const baustellenFuer = (maId) => store.abfrage('baustellen', 'mitarbeiterIds', 'array-contains', maId).catch(() => []);
// Chat: alle Nachrichten der Baustellen, denen man zugeteilt ist (Regeln lassen nur diese zu)
const meineChats = (maId) => store.abfrage(CHAT_SAMMLUNG, 'mitarbeiterIds', 'array-contains', maId).catch(() => []);

function stempelKarte(laufend, baustellen, { hier = '' } = {}) {
  if (laufend) {
    const b = baustellen.find((x) => x.id === laufend.projektId);
    return `<div class="karte stempel-karte laeuft">
      <div class="stempel-info"><span class="stempel-punkt"></span><span><b>${esc(tx('Arbeitszeit läuft'))}</b><span class="mute klein">${esc(tx('seit {zeit} Uhr', { zeit: laufend.startzeit }))}${b ? ` · ${esc(b.titel)}` : laufend.taetigkeit ? ` · ${esc(laufend.taetigkeit)}` : ''}</span></span><b class="stempel-uhr" id="stempel-uhr">${esc(std(laufMinuten(laufend)))}</b></div>
      <button type="button" class="btn gefahr block" id="stempel-stopp">■ ${esc(tx('Arbeit beenden'))}</button>
      <button type="button" class="btn sekundaer block" data-sprachbefehl data-hier="${esc(hier)}" style="margin-top:8px">🎙️ ${esc(tx('Sprachbefehl'))}</button>
      ${kameraMoeglich() ? `<button type="button" class="btn sekundaer block" data-qr-scan style="margin-top:8px">📷 ${esc(tx('QR an der Baustelle scannen'))}</button>` : ''}</div>`;
  }
  return `<div class="karte stempel-karte">
    <button type="button" class="btn block" id="stempel-start" data-hier="${esc(hier)}">▶ ${esc(tx('Arbeit beginnen'))}${hier ? ` (${esc(tx('hier'))})` : ''}</button>
    <button type="button" class="btn sekundaer block" data-sprachbefehl data-hier="${esc(hier)}" style="margin-top:8px">🎙️ ${esc(tx('Sprachbefehl'))}</button>
    ${kameraMoeglich() ? `<button type="button" class="btn sekundaer block" data-qr-scan style="margin-top:8px">📷 ${esc(tx('QR an der Baustelle scannen'))}</button>` : ''}
    <a href="#/zeiten" class="mute klein stempel-link">${esc(tx('Zeit nachtragen oder Woche ansehen'))} ›</a></div>`;
}

let stempelTakt = null;
const ORTUNG_HINWEIS = 'Beim Stempeln wird einmalig dein Standort gespeichert, damit das Büro sieht, an welcher Baustelle du warst. Dazwischen wird nichts aufgezeichnet.';
function bindeStempel({ view, nutzer, maId, name = '', laufend, baustellen, zeiten, neu }) {
  clearInterval(stempelTakt);
  view.querySelector('[data-sprachbefehl]')?.addEventListener('click', (e) => sprachbefehlSheet({ nutzer, maId, name, laufend, baustellen, zeiten, hier: e.currentTarget.dataset.hier || '', neu }));
  const ortung = baustellen.some((b) => b.ortung);
  const uhr = view.querySelector('#stempel-uhr');
  if (laufend && uhr) stempelTakt = setInterval(() => { if (!uhr.isConnected) { clearInterval(stempelTakt); return; } uhr.textContent = std(laufMinuten(laufend)); }, 30000);
  view.querySelector('[data-qr-scan]')?.addEventListener('click', () => qrScanSheet());
  view.querySelector('#stempel-start')?.addEventListener('click', (e) => {
    const hier = e.currentTarget.dataset.hier;
    const heute = heuteIso();
    const vorschlag = hier || (baustellen.length === 1 ? baustellen[0].id : baustellen.find((b) => (b.termine || []).some((t) => t.datum === heute))?.id || '');
    const s = sheet(`<h3>${esc(tx('Arbeit beginnen'))}</h3>
      <form id="sf">
        <label class="feld"><span>${esc(tx('Wo arbeitest du?'))}</span><select name="projektId"><option value="">${esc(tx('Werkstatt / Büro / Sonstiges'))}</option>
          ${baustellen.map((b) => `<option value="${esc(b.id)}" ${b.id === vorschlag ? 'selected' : ''}>${esc(b.titel)}</option>`).join('')}</select></label>
        <label class="feld"><span>${esc(tx('Tätigkeit (optional)'))}</span><input name="taetigkeit" list="st-t" autocomplete="off" placeholder="${esc(tx('z. B. Montage, Fahrt'))}"></label>
        <datalist id="st-t">${['Montage', 'Fahrt', 'Material holen', 'Werkstatt', 'Kundendienst'].map((t) => `<option value="${esc(tx(t))}">`).join('')}</datalist>
        ${ortung ? `<p class="mute klein ortung-hinweis">📍 ${esc(tx(ORTUNG_HINWEIS))}</p><p class="klein" id="st-ort">${esc(tx('Standort wird ermittelt …'))}</p>` : ''}
        <button class="btn block" type="submit">▶ ${esc(tx('Jetzt beginnen'))}</button>
      </form>`);
    // Ortung: Standort gleich holen und die Baustelle in der Nähe vorschlagen
    let gewaehlt = false;
    s.querySelector('[name="projektId"]').addEventListener('change', () => { gewaehlt = true; });
    const standort = ortung ? holeStandort() : Promise.resolve(null);
    if (ortung) {
      standort.then((ort) => {
        const zeile = s.querySelector('#st-ort');
        if (!zeile?.isConnected) return;
        const nah = !ort?.fehlt ? naechsteBaustelle(ort, baustellen) : null;
        if (nah && !gewaehlt && !hier) s.querySelector('[name="projektId"]').value = nah.baustelle.id;
        zeile.textContent = ort?.fehlt ? `${tx(ORT_FEHLT_TEXT[ort.fehlt] || 'Standort nicht verfügbar')} – ${tx('Ohne Standort – trotzdem stempeln ist möglich.')}` : nah ? `📍 ${tx('Du bist an: {titel}', { titel: nah.baustelle.titel })}` : `📍 ${tx('Standort erfasst')}`;
      });
    }
    s.querySelector('#sf').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const knopf = ev.target.querySelector('button[type="submit"]');
      knopf.disabled = true;
      try {
        const d = formularDaten(ev.target);
        const ort = await standort;
        await store.put('zeiten', stempelStart({ id: uid(), mitarbeiterId: maId, projektId: d.projektId, taetigkeit: d.taetigkeit, uid: nutzer.uid, laufend: zeiten, ort }));
        toast(tx('Arbeitszeit läuft'), 'ok');
        neu();
      } catch (err) { knopf.disabled = false; toast(fehlerText(err), 'fehler'); }
    });
  });
  view.querySelector('#stempel-stopp')?.addEventListener('click', () => {
    const lauf = laufMinuten(laufend);
    const s = sheet(`<h3>${esc(tx('Arbeit beenden'))}</h3>
      <p class="mute" style="margin-top:-8px">${esc(tx('Seit {zeit} Uhr: {dauer}', { zeit: laufend.startzeit, dauer: std(lauf) }))}</p>
      <form id="sf">
        <label class="feld"><span>${esc(tx('Pause (Minuten)'))}</span><input name="pauseMinuten" inputmode="numeric" value="${mindestPause(lauf)}"></label>
        <p class="mute klein" style="margin-top:-6px">${esc(tx('Gesetzlich: über 6 Std. mindestens 30 min, über 9 Std. 45 min.'))}</p>
        <label class="feld"><span>${esc(tx('Was hast du gemacht? (optional)'))}</span><textarea name="beschreibung" rows="2">${esc(laufend.beschreibung || '')}</textarea></label>
        ${ortung ? `<p class="mute klein ortung-hinweis">📍 ${esc(tx(ORTUNG_HINWEIS))}</p>` : ''}
        <button class="btn gefahr block" type="submit">■ ${esc(tx('Beenden'))}</button>
      </form>`);
    const standort = ortung ? holeStandort() : Promise.resolve(null);
    s.querySelector('#sf').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const knopf = ev.target.querySelector('button[type="submit"]');
      knopf.disabled = true;
      try {
        const d = formularDaten(ev.target);
        const ort = await standort;
        const fertig = stempelStopp(laufend, { pauseMinuten: d.pauseMinuten, beschreibung: d.beschreibung, ort });
        if (fertig) { await store.put('zeiten', fertig); budgetZeitMelden(fertig.projektId, fertig.dauerMinuten); toast(tx('Gespeichert: {dauer}', { dauer: std(fertig.dauerMinuten) }), 'ok'); } else { await store.remove('zeiten', laufend.id); toast(tx('Unter einer Minute – nicht gespeichert')); }
        await neu();
        if (fertig) tagesabschluss({ maId, projektId: fertig.projektId, baustellen });
      } catch (err) { knopf.disabled = false; toast(fehlerText(err), 'fehler'); }
    });
  });
}

/**
 * Tagesabschluss nach „Zeit beenden“: Tagebuch, Fotos, Material, Mängel – je ein Tipp.
 * Jeder Punkt öffnet das passende Formular auf der Baustelle; „Heute nicht mehr“ merkt es sich je Tag.
 */
const abschlussSchluessel = (maId) => `kk-tagesabschluss:${maId}:${heuteIso()}`;
async function tagesabschluss({ maId, projektId, baustellen }) {
  if (!projektId) return;
  try { if (localStorage.getItem(abschlussSchluessel(maId))) return; } catch { /* privat */ }
  const b = (await store.get('baustellen', projektId).catch(() => null)) || baustellen.find((x) => x.id === projektId);
  if (!b) return;
  const heute = heuteIso();
  const meine = (await store.abfrage('meldungen', 'mitarbeiterId', '==', maId).catch(() => [])).filter((m) => m.projektId === projektId);
  const heuteGemeldet = (art) => meine.some((m) => m.art === art && String(m.am || '').slice(0, 10) === heute);
  const tagebuch = heuteGemeldet('tagebuch') || (b.tagebuch || []).some((e) => e.datum === heute);
  const fotoHeute = heuteGemeldet('foto');
  const pf = b.pflichtfotos?.punkte || [];
  const pfGemeldet = new Set(meine.filter((m) => m.art === 'foto' && m.daten?.pflicht).map((m) => m.daten.pflicht));
  const pfFehlen = pf.filter((x) => !x.erledigt && !pfGemeldet.has(x.id)).length;
  const punkt = (aktion, icon, titel, sub, erledigt) => `<button type="button" class="zeile" data-abschluss="${aktion}"><span class="aufgabe-icon" aria-hidden="true">${erledigt ? '✅' : icon}</span><span class="zeile-main"><span class="zeile-titel">${esc(titel)}</span>${sub ? `<span class="zeile-sub">${esc(sub)}</span>` : ''}</span><span class="pfeil">›</span></button>`;
  const s = sheet(`<h3>🌙 ${esc(tx('Tagesabschluss'))}</h3>
    <p class="mute klein" style="margin-top:-8px">${esc(b.titel)} · ${esc(tx('Noch etwas fürs Büro?'))}</p>
    <div class="karte">
      ${punkt('tagebuch', '📓', tx('Bautagebuch'), tagebuch ? tx('Heute schon eingetragen') : tx('Was wurde heute gemacht?'), tagebuch)}
      ${punkt('foto', '📷', tx('Fotos'), pfFehlen ? (pfFehlen === 1 ? tx('1 Pflichtfoto fehlt') : tx('{n} Pflichtfotos fehlen', { n: pfFehlen })) : fotoHeute ? tx('Heute schon Fotos geschickt') : '', !pfFehlen && fotoHeute)}
      ${punkt('material', '📦', tx('Material fehlt'), tx('Für morgen anfordern'))}
      ${punkt('rest', '↩️', tx('Material übrig'), tx('Restmaterial melden'))}
      ${punkt('zusatz', '➕', tx('Zusatzarbeit melden'), tx('Kunde wünscht mehr?'))}
      ${punkt('mangel', '⚠', tx('Mangel melden'), '')}
    </div>
    <div class="reihe" style="margin-top:12px"><button type="button" class="btn" id="ta-fertig">✓ ${esc(tx('Alles erledigt'))}</button><button type="button" class="btn sekundaer" id="ta-spaeter">${esc(tx('Heute nicht mehr fragen'))}</button></div>`);
  const merke = () => { try { localStorage.setItem(abschlussSchluessel(maId), '1'); } catch { /* privat */ } };
  s.querySelector('#ta-fertig').addEventListener('click', () => { merke(); schliesseSheet(); });
  s.querySelector('#ta-spaeter').addEventListener('click', () => { merke(); schliesseSheet(); });
  s.querySelectorAll('[data-abschluss]').forEach((el) => el.addEventListener('click', () => {
    schliesseSheet();
    sessionStorage.setItem('kk-aktion', `${b.id}|${el.dataset.abschluss}`);
    const ziel = `#/b/${encodeURIComponent(b.id)}`;
    if (location.hash === ziel) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = ziel;
  }));
}

/**
 * Sprachbefehl: ansagen (oder tippen), Vorschau prüfen, ausführen.
 * Zeit starten/beenden, Notiz, Mangel, Material – ohne KI, auf Deutsch.
 */
/** „Morgen 08:00 · Bad Müller · Ringstr. 5, Essen“ in der App-Sprache. */
function sbTerminText({ baustelle: b, termin: t }) {
  const heute = heuteIso();
  const morgen = new Date(Date.now() + 86400000);
  const m = `${morgen.getFullYear()}-${String(morgen.getMonth() + 1).padStart(2, '0')}-${String(morgen.getDate()).padStart(2, '0')}`;
  const tag = t.datum === heute ? tx('Heute') : t.datum === m ? tx('Morgen') : `${wochentag(t.datum)} ${formatDatum(t.datum)}`;
  const k = b.kunde;
  const adresse = b.ort || [k?.strasse, [k?.plz, k?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return [`${tag}${t.von ? ` ${t.von}` : ''}`, b.titel, adresse].filter(Boolean).join(' · ');
}

/** Vorschau des erkannten Befehls in der App-Sprache (feste Teile übersetzt, Inhalt wie gesagt). */
function sbBeschreibung(b) {
  if (sprache() === 'de') return befehlBeschreibung(b);
  const zahlText = (n) => String(n).replace('.', ',');
  if (b.art === 'start') return b.titel ? `${tx('Zeit starten')}: ${b.titel}` : b.taetigkeit ? `${tx('Zeit starten')}: ${tx(b.taetigkeit)}` : `${tx('Zeit starten')} (${tx('ohne Baustelle')})`;
  if (b.art === 'stopp') return b.pause !== null ? `${tx('Zeit beenden')}, ${b.pause} ${tx('Minuten Pause')}` : `${tx('Zeit beenden')} (${tx('gesetzliche Mindestpause')})`;
  if (b.art === 'zusatz') return `${tx('Zusatzarbeit melden')}: ${b.text}`;
  if (b.art === 'notiz') return `${tx('Notiz ans Büro')}: ${b.text}`;
  if (b.art === 'mangel') return `${tx('Mangel melden')}: ${b.text}`;
  if (b.art === 'tagebuch') return `${tx('Bautagebuch')}: ${b.text}`;
  if (b.art === 'material') return `${tx('Material anfordern')}: ${zahlText(b.menge)} ${b.einheit} ${b.artikel}`;
  if (b.art === 'rest') return `${tx('Restmaterial melden')}: ${zahlText(b.menge)} ${b.einheit} ${b.artikel}`;
  if (b.art === 'foto') return tx('Foto aufnehmen');
  if (b.art === 'termin') return tx('Nächster Termin');
  return tx(befehlBeschreibung(b));
}

/** Text vorlesen (Sprachausgabe des Geräts), sonst nur anzeigen. */
function vorlesen(text) {
  try {
    if (!('speechSynthesis' in window)) { toast(text); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/ · /g, '. '));
    u.lang = gebiet();
    speechSynthesis.speak(u);
  } catch { toast(text); }
}

function sprachbefehlSheet({ nutzer, maId, name, laufend, baustellen, zeiten, hier, neu }) {
  const beispiele = BEISPIELE[sprache()] || BEISPIELE.de;
  const s = sheet(`<h3>🎙️ ${esc(tx('Sprachbefehl'))}</h3>
    <p class="mute klein" style="margin-top:-8px">${esc(tx(sprache() === 'de' ? 'Auf Deutsch ansagen, z. B.:' : 'In deiner Sprache oder auf Deutsch ansagen, z. B.:'))} ${beispiele.map((b) => `„${esc(b)}“`).join(' · ')}</p>
    <button type="button" class="btn block sb-mic" id="sb-mic" hidden>🎙️ ${esc(tx('Jetzt sprechen'))}</button>
    <label class="feld"><span>${esc(tx('Erkannt (zum Korrigieren antippen)'))}</span><textarea id="sb-text" rows="2" placeholder="${esc(beispiele[0])}"></textarea></label>
    <p class="sb-vorschau" id="sb-vorschau" aria-live="polite"></p>
    <button type="button" class="btn block" id="sb-ok" disabled>${esc(tx('Ausführen'))}</button>`);
  const feld = s.querySelector('#sb-text');
  const vorschau = s.querySelector('#sb-vorschau');
  const ok = s.querySelector('#sb-ok');
  const mic = s.querySelector('#sb-mic');
  let befehl = { art: 'unbekannt' };
  let termin = null;
  const ziel = () => (befehl.projektId || hier || laufend?.projektId || '');
  const zeige = () => {
    befehl = befehlAus(feld.value, { baustellen, sprache: sprache() });
    const braucht = ['notiz', 'mangel', 'material', 'rest', 'zusatz', 'tagebuch', 'foto'].includes(befehl.art);
    const b = baustellen.find((x) => x.id === ziel());
    let warn = '';
    if (befehl.art === 'stopp' && !laufend) warn = tx('Es läuft keine Zeit.');
    if (befehl.art === 'start' && laufend && laufend.projektId === (befehl.projektId || '')) warn = tx('Deine Zeit läuft schon – erst stoppen.');
    if (braucht && !b) warn = tx('Für welche Baustelle? Bitte auf der Baustelle öffnen oder die Zeit dort starten.');
    vorschau.className = `sb-vorschau ${befehl.art === 'unbekannt' || warn ? 'warn' : 'ok'}`;
    if (befehl.art === 'termin') {
      termin = naechsterTerminAlle(baustellen);
      if (!termin) warn = tx('Keine Termine geplant.');
    }
    ok.textContent = befehl.art === 'termin' ? `🔊 ${tx('Vorlesen')}` : befehl.art === 'foto' ? `📷 ${tx('Foto aufnehmen')}` : tx('Ausführen');
    vorschau.textContent = !feld.value.trim() ? '' : befehl.art === 'unbekannt' ? tx('Nicht verstanden – bitte anders sagen oder tippen.')
      : befehl.art === 'termin' && termin ? sbTerminText(termin)
      : `${sbBeschreibung(befehl)}${braucht && b ? ` · ${b.titel}` : ''}${befehl.art === 'start' && laufend && !warn ? ` (${tx('vorherige Zeit wird beendet')})` : ''}${warn ? ` – ${warn}` : ''}`;
    ok.disabled = !feld.value.trim() || befehl.art === 'unbekannt' || !!warn;
  };
  feld.addEventListener('input', zeige);
  plattform.diktat().then((d) => {
    if (!d || !mic.isConnected) return;
    mic.hidden = false;
    let aktiv = false;
    mic.addEventListener('click', () => {
      if (aktiv) { d.stoppe(); return; }
      aktiv = true;
      mic.classList.add('aktiv');
      mic.textContent = `■ ${tx('Stopp')}`;
      feld.value = '';
      d.starte({
        zwischen: (z) => { if (z) { feld.value = z; zeige(); } },
        fertig: (f) => { feld.value = f; zeige(); d.stoppe(); },
        lang: gebiet(),
        ende: (fehler) => {
          aktiv = false;
          mic.classList.remove('aktiv');
          mic.textContent = `🎙️ ${tx('Jetzt sprechen')}`;
          if (fehler) toast(`${tx('Spracheingabe')}: ${fehler}`, 'fehler');
        },
      });
    });
    mic.click();
  }).catch(() => {});
  ok.addEventListener('click', async () => {
    if (befehl.art === 'termin') { vorlesen(sbTerminText(termin)); return; }
    if (befehl.art === 'foto') {
      // Kamera der Baustelle öffnen (Tipp gilt als Bedienung, darum direkt hier)
      const b = baustellen.find((x) => x.id === ziel());
      schliesseSheet();
      const eingabe = document.getElementById('foto');
      if (eingabe && hier === b.id) eingabe.click();
      else { sessionStorage.setItem('kk-foto-auf', b.id); location.hash = `#/b/${encodeURIComponent(b.id)}`; }
      return;
    }
    ok.disabled = true;
    try {
      if (befehl.art === 'start') {
        if (laufend) {
          const fertig = stempelStopp(laufend, { pauseMinuten: mindestPause(laufMinuten(laufend)) });
          if (fertig) { await store.put('zeiten', fertig); budgetZeitMelden(fertig.projektId, fertig.dauerMinuten); } else await store.remove('zeiten', laufend.id);
        }
        await store.put('zeiten', stempelStart({ id: uid(), mitarbeiterId: maId, projektId: befehl.projektId || '', taetigkeit: befehl.taetigkeit ? tx(befehl.taetigkeit) : '', uid: nutzer.uid, laufend: zeiten.filter((z) => z.laeuft && z.id !== laufend?.id) }));
        toast(`✓ ${tx('Arbeitszeit läuft')}${befehl.titel ? ` · ${befehl.titel}` : ''}`, 'ok');
      } else if (befehl.art === 'stopp') {
        const fertig = stempelStopp(laufend, { pauseMinuten: befehl.pause ?? mindestPause(laufMinuten(laufend)) });
        if (fertig) { await store.put('zeiten', fertig); budgetZeitMelden(fertig.projektId, fertig.dauerMinuten); toast(tx('Gespeichert: {dauer}', { dauer: std(fertig.dauerMinuten) }), 'ok'); } else { await store.remove('zeiten', laufend.id); toast(tx('Unter einer Minute – nicht gespeichert')); }
        await neu();
        if (fertig) tagesabschluss({ maId, projektId: fertig.projektId, baustellen });
        return;
      } else {
        const b = baustellen.find((x) => x.id === ziel());
        const art = befehl.art === 'mangel' ? 'mangel' : befehl.art === 'tagebuch' ? 'tagebuch' : 'notiz';
        const text = befehl.art === 'material' ? materialText(befehl) : befehl.art === 'rest' ? restText(befehl) : befehl.art === 'zusatz' ? zusatzText(befehl.text) : befehl.text;
        const daten = art === 'tagebuch' ? { datum: heuteIso(), arbeiten: text, sprache: befehl.sprache } : { text, sprache: befehl.sprache };
        const m = meldung({ id: uid(), projektId: b.id, mitarbeiterId: maId, uid: nutzer.uid, name, art, daten });
        await store.put('meldungen', m);
        pushMelde('meldung', meldungPush(m, { titel: b.titel, text: meldungKurz(m, b) }));
        toast(online() ? tx('Ans Büro gemeldet') : tx('{text} – wird gesendet, sobald wieder Netz da ist', { text: tx('Gespeichert') }), 'ok');
      }
      neu();
    } catch (err) { ok.disabled = false; toast(fehlerText(err), 'fehler'); }
  });
}

function zeitFormular({ z, baustellen, tag }) {
  return `<form id="zf">
    <label class="feld"><span>${esc(tx('Datum'))}</span><input type="date" name="datum" value="${esc(z?.datum || tag)}" max="${esc(heuteIso())}" required></label>
    <div class="reihe">
      <label class="feld"><span>${esc(tx('Beginn'))}</span><input type="time" name="startzeit" value="${esc(z?.startzeit || '07:00')}" required></label>
      <label class="feld"><span>${esc(tx('Ende'))}</span><input type="time" name="endzeit" value="${esc(z?.endzeit || '16:00')}" required></label>
      <label class="feld"><span>${esc(tx('Pause (min)'))}</span><input name="pauseMinuten" inputmode="numeric" value="${esc(z?.pauseMinuten ?? 30)}"></label>
    </div>
    <p class="mute klein" id="zf-netto"></p>
    <label class="feld"><span>${esc(tx('Wo?'))}</span><select name="projektId"><option value="">${esc(tx('Werkstatt / Büro / Sonstiges'))}</option>
      ${baustellen.map((b) => `<option value="${esc(b.id)}" ${z?.projektId === b.id ? 'selected' : ''}>${esc(b.titel)}</option>`).join('')}
      ${z?.projektId && !baustellen.some((b) => b.id === z.projektId) ? `<option value="${esc(z.projektId)}" selected>(${esc(tx('frühere Baustelle'))})</option>` : ''}</select></label>
    <label class="feld"><span>${esc(tx('Tätigkeit'))}</span><input name="taetigkeit" value="${esc(z?.taetigkeit || '')}" autocomplete="off"></label>
    <label class="feld"><span>${esc(tx('Notiz'))}</span><textarea name="beschreibung" rows="2">${esc(z?.beschreibung || '')}</textarea></label>
    <button class="btn block" type="submit">${esc(tx('Speichern'))}</button>
    ${z ? `<button type="button" class="btn gefahr block" id="zf-weg" style="margin-top:10px">${esc(tx('Löschen'))}</button>` : ''}
  </form>`;
}

async function renderZeiten({ view, nutzer, maId, name, abmelden, wocheRoh }) {
  const woche = /^\d{4}-\d{2}-\d{2}$/.test(wocheRoh || '') ? wochenStart(wocheRoh) : wochenStart(heuteIso());
  view.innerHTML = `${kopfzeile(name)}${reiter('zeiten')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const [{ zeiten, freigaben, buchungen }, baustellen, stand] = await Promise.all([meineZeiten(maId), baustellenFuer(maId), meinStand(maId)]);
  const laufend = zeiten.find((z) => z.laeuft);
  const bis = plusTageIso(woche, 6);
  const inWoche = zeiten.filter((z) => z.datum >= woche && z.datum <= bis).sort((a, b) => `${a.datum}${a.startzeit}`.localeCompare(`${b.datum}${b.startzeit}`));
  const ist = inWoche.reduce((n, z) => n + (Number(z.dauerMinuten) || 0), 0);
  const fw = freigaben.find((f) => f.id === freigabeId(maId, woche));
  const konto = zeitkonto(freigaben, maId, { buchungen });
  const { kw, jahr } = kalenderwoche(woche);
  const bName = Object.fromEntries(baustellen.map((b) => [b.id, b.titel]));
  const tage = [...new Set(inWoche.map((z) => z.datum))];
  const wd = wochenDaten(zeiten, maId, woche);
  const wzV = stand.wochenzettel?.[woche] || null;
  const wzStatus = wzV ? (wzV.hash === wd.hash ? 'bestaetigt' : 'geaendert') : '';
  const wzKarte = !wd.anzahl ? '' : wzStatus === 'bestaetigt'
    ? `<p class="hinweis-band ok klein" id="wz-stand">✍️ ${esc(tx('Wochenzettel bestätigt am {datum}', { datum: formatDatum(String(wzV.am).slice(0, 10)) }))}</p>`
    : bestaetigbar(woche, heuteIso())
      ? `${wzStatus === 'geaendert' ? `<p class="hinweis-band klein">${esc(tx('Nach deiner Bestätigung wurden Zeiten geändert – bitte neu bestätigen.'))}</p>` : ''}<button type="button" class="btn block" id="wz-bestaetigen" style="margin:10px 0">✍️ ${esc(tx('Woche bestätigen'))} (${esc(std(wd.minuten))})</button>`
      : '';
  view.innerHTML = `${kopfzeile(name)}${reiter('zeiten')}
    ${stempelKarte(laufend, baustellen)}
    <div class="woche-nav">
      <a class="rund" href="#/zeiten/${plusTageIso(woche, -7)}" aria-label="${esc(tx('Vorige Woche'))}">‹</a>
      <div><strong>${esc(tx('KW'))} ${kw}/${jahr}</strong><span class="mute">${esc(formatDatum(woche))} – ${esc(formatDatum(bis))}</span></div>
      <a class="rund" href="#/zeiten/${plusTageIso(woche, 7)}" aria-label="${esc(tx('Nächste Woche'))}">›</a>
    </div>
    <div class="zk-summen karte" style="padding:12px 14px">
      <span>${esc(tx('Woche'))} <b>${esc(std(ist))}</b></span>
      ${fw ? `<span>${esc(tx('Soll'))} <b>${esc(std(fw.soll))}</b></span><span class="marke ok">${esc(tx('vom Büro freigegeben'))}</span>` : `<span class="marke warn">${esc(tx('noch nicht freigegeben'))}</span>`}
      ${konto.wochen || konto.gebucht ? `<span>${esc(tx('Zeitkonto'))} <b class="${konto.saldo < 0 ? 'rot' : ''}">${esc(std(konto.saldo, { vorzeichen: true }))}</b></span>` : ''}
    </div>
    ${tage.length ? tage.map((tag) => {
      const liste = inWoche.filter((z) => z.datum === tag);
      return `<div class="label"><span>${esc(wochentag(tag))} ${esc(formatDatum(tag))}</span><span>${esc(std(liste.reduce((n, z) => n + (Number(z.dauerMinuten) || 0), 0)))}</span></div>
        <div class="karte">${liste.map((z) => `<button type="button" class="zeile" data-z="${esc(z.id)}" ${z.laeuft ? 'disabled' : ''}>
          <span class="zeile-main"><span class="zeile-titel">${z.laeuft ? esc(tx('ab {zeit} – läuft', { zeit: z.startzeit })) : `${esc(z.startzeit)}–${esc(z.endzeit)}`}${z.pauseMinuten ? ` <small class="mute">(${esc(tx('{min} min Pause', { min: z.pauseMinuten }))})</small>` : ''}</span>
          <span class="zeile-sub">${esc([bName[z.projektId] || (z.projektId ? tx('Baustelle') : ''), z.taetigkeit, z.beschreibung].filter(Boolean).join(' · ') || '–')}${istAusstehend(z) ? ` · 📴 ${esc(tx('noch nicht übertragen'))}` : ''}</span></span>
          <span class="betrag">${z.laeuft ? '…' : esc(std(Number(z.dauerMinuten) || 0))}</span></button>`).join('')}</div>`;
    }).join('') : `<div class="leer"><p>${esc(tx('Keine Zeiten in dieser Woche.'))}</p></div>`}
    ${wzKarte}
    ${fw ? `<p class="mute klein">${esc(tx('Diese Woche ist freigegeben. Änderungen bitte im Büro melden.'))}</p>` : `<button type="button" class="btn sekundaer block" id="nachtragen" style="margin-top:14px">＋ ${esc(tx('Zeit nachtragen'))}</button>`}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const neu = () => { schliesseSheet(); return renderZeiten({ view, nutzer, maId, name, abmelden, wocheRoh: woche }); };
  bindeStempel({ view, nutzer, maId, name, laufend, baustellen, zeiten, neu });
  const bearbeite = (z) => {
    if (z && gesperrt(z, freigaben, maId)) { toast(tx('Diese Woche ist schon freigegeben – Änderungen bitte im Büro melden.')); return; }
    const tag = heuteIso() >= woche && heuteIso() <= bis ? heuteIso() : woche;
    const s = sheet(`<h3>${esc(z ? tx('Zeit ändern') : tx('Zeit nachtragen'))}</h3>${zeitFormular({ z, baustellen, tag })}`);
    const f = s.querySelector('#zf');
    const netto = () => { const d = formularDaten(f); const m = nettoMinuten(d.startzeit, d.endzeit, d.pauseMinuten); s.querySelector('#zf-netto').textContent = m ? tx('Arbeitszeit: {dauer}', { dauer: std(m) }) : ''; };
    f.addEventListener('input', netto);
    netto();
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const d = { ...formularDaten(f), mitarbeiterId: maId };
        if (d.datum > heuteIso()) throw new Error(tx('Zeiten in der Zukunft gehen nicht.'));
        const neuZ = zeitDatensatz(d, { id: uid(), alt: z || {}, quelle: 'mitarbeiter', uid: nutzer.uid });
        if (gesperrt(neuZ, freigaben, maId)) throw new Error(tx('Diese Woche ist schon freigegeben – bitte im Büro melden.'));
        await store.put('zeiten', neuZ);
        toast(tx('Gespeichert'), 'ok');
        neu();
      } catch (err) { toast(fehlerText(err), 'fehler'); }
    });
    s.querySelector('#zf-weg')?.addEventListener('click', async () => {
      if (!(await bestaetigen(tx('Diesen Eintrag löschen?'), { ja: tx('Löschen'), nein: tx('Abbrechen') }))) return;
      try { await store.remove('zeiten', z.id); toast(tx('Gelöscht'), 'ok'); neu(); } catch (err) { toast(fehlerText(err), 'fehler'); }
    });
  };
  view.querySelector('#nachtragen')?.addEventListener('click', () => bearbeite(null));
  view.querySelector('#wz-bestaetigen')?.addEventListener('click', async () => {
    if (!baustellen.length) { toast(tx('Zum Senden brauchst du eine zugeteilte Baustelle.'), 'fehler'); return; }
    const text = `${tx('Ich bestätige meine Arbeitszeiten der KW {kw}/{jahr}: {dauer}.', { kw: wd.kw, jahr: wd.jahr, dauer: std(wd.minuten) })}\n${wd.tage.map((t) => `${wochentag(t.datum)} ${formatDatum(t.datum)}: ${std(t.minuten)}`).join('\n')}`;
    const u = await unterschreibenLassen({ titel: tx('Wochenzettel bestätigen'), text, name, tx });
    if (!u) return;
    try {
      await sendeNotiz({ baustellen, maId, nutzer, name, daten: wochenzettelMeldung(wd, { unterschrift: u, name }) });
      toast(tx('Wochenzettel ans Büro geschickt'), 'ok');
      neu();
    } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
  view.querySelectorAll('[data-z]').forEach((b) => b.addEventListener('click', () => bearbeite(inWoche.find((z) => z.id === b.dataset.z))));
}

// ---------------------------------------------------------------------------
// Baustellen
// ---------------------------------------------------------------------------
const terminZeit = (t) => {
  const [d, u] = String(t.start || '').split('T');
  return { datum: d, uhr: u || '' };
};

// ---------------------------------------------------------------------------
// Wochenplan: Mo–So mit Zeiten und Adressen, Änderungen seit „Gesehen“ markiert
// ---------------------------------------------------------------------------
const planSchluessel = (maId) => `kk-wochenplan:${maId}`;
function gesehenLesen(maId) { try { return JSON.parse(localStorage.getItem(planSchluessel(maId)) || 'null'); } catch { return null; } }
function gesehenMerken(maId, stand) { try { localStorage.setItem(planSchluessel(maId), JSON.stringify(stand)); } catch { /* privat */ } }

async function renderWoche({ view, nutzer, maId, name, eigen, abmelden, startRoh }) {
  view.innerHTML = `${kopfzeile(name)}${eigen ? reiter('woche') : ''}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const start = /^\d{4}-\d{2}-\d{2}$/.test(startRoh || '') ? planWochenStart(plusTageIso(startRoh, 1)) : planWochenStart(heute);
  const [baustellen, termine] = await Promise.all([
    store.abfrage('baustellen', 'mitarbeiterIds', 'array-contains', maId).catch(() => []),
    eigen ? store.abfrage('termine', 'mitarbeiterIds', 'array-contains', maId).catch(() => []) : [],
  ]);
  const roh = wochenplan({ termine, baustellen, start });
  // „Geändert“ gilt für die laufende und die nächste Woche gegenüber dem zuletzt bestätigten Stand
  const gesehenAlle = gesehenLesen(maId);
  const gesehen = gesehenAlle ? Object.fromEntries(Object.entries(gesehenAlle).filter(([, a]) => a.slice(0, 10) >= start && a.slice(0, 10) <= plusTageIso(start, 6))) : null;
  // Erster Blick auf diese Woche: nichts markieren, Stand merken
  const ersterBlick = !gesehenAlle || !Object.keys(gesehen).length;
  const { plan, entfallen, geaendert } = markiereAenderungen(roh, ersterBlick ? null : gesehen);
  if (ersterBlick) gesehenMerken(maId, { ...(gesehenAlle || {}), ...planStand(roh) });
  const anzahl = plan.reduce((n, d) => n + d.eintraege.length, 0);
  const maps = (ort) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ort)}`;
  const marke = (m) => (m === 'neu' ? `<span class="marke ok">${esc(tx('neu'))}</span>` : m === 'geaendert' ? `<span class="marke warn">${esc(tx('geändert'))}</span>` : '');
  view.innerHTML = `${kopfzeile(name)}${eigen ? reiter('woche') : '<a href="#/" class="mute klein">‹ ' + esc(tx('Meine Baustellen')) + '</a>'}
    <div class="topbar"><h1 class="h1" style="margin:0">${esc(tx('Wochenplan'))}</h1>
      <span><a class="rund" href="#/woche/${plusTageIso(start, -7)}" aria-label="${esc(tx('Vorige Woche'))}">‹</a>
      <a class="rund" href="#/woche/${plusTageIso(start, 7)}" aria-label="${esc(tx('Nächste Woche'))}">›</a></span></div>
    <p class="mute" style="margin-top:-6px">${esc(tx('KW {kw}: {von} – {bis}', { kw: kalenderwoche(start).kw, von: formatDatum(start), bis: formatDatum(plusTageIso(start, 6)) }))} · ${esc(anzahl === 1 ? tx('1 Einsatz') : tx('{n} Einsätze', { n: anzahl }))}</p>
    ${geaendert ? `<div class="hinweis-band warn" id="wp-geaendert">✏️ ${esc(geaendert === 1 ? tx('1 Änderung seit deinem letzten Blick') : tx('{n} Änderungen seit deinem letzten Blick', { n: geaendert }))} <button type="button" class="btn klein sekundaer" id="wp-gesehen">✓ ${esc(tx('Gesehen'))}</button></div>` : ''}
    <div id="wochenplan">${plan.map((d) => `
      <div class="label${d.datum === heute ? ' wp-heute' : ''}"><span>${esc(wochentag(d.datum))} ${esc(formatDatum(d.datum))}</span>${d.datum === heute ? `<span>${esc(tx('heute'))}</span>` : ''}</div>
      ${d.eintraege.length ? `<div class="karte">${d.eintraege.map((e) => `<div class="zeile wp-eintrag${e.marke ? ` wp-${e.marke}` : ''}">
        <span class="zeile-main"><span class="zeile-titel">${e.zeit ? `<b>${esc(e.zeit)}${e.bis ? `–${esc(e.bis)}` : ''}</b> ` : ''}${esc(e.titel)} ${marke(e.marke)}</span>
        ${e.ort ? `<span class="zeile-sub"><a href="${esc(maps(e.ort))}" target="_blank" rel="noopener">📍 ${esc(e.ort)}</a></span>` : ''}</span>
        ${e.projektId ? `<a class="pfeil" href="#/b/${encodeURIComponent(e.projektId)}" aria-label="${esc(tx('Baustelle öffnen'))}">›</a>` : ''}</div>`).join('')}</div>`
        : `<p class="mute klein" style="margin:2px 4px 10px">${esc(tx('frei'))}</p>`}`).join('')}</div>
    ${entfallen.length ? `<h2 class="h2">${esc(tx('Entfallen'))}</h2><div class="karte" id="wp-entfallen">${entfallen.map((e) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel"><s>${esc(formatDatum(e.datum))}${e.zeit ? ` ${esc(e.zeit)}` : ''} ${esc(e.titel)}</s></span>${e.ort ? `<span class="zeile-sub">${esc(e.ort)}</span>` : ''}</span><span class="marke rot">${esc(tx('entfällt'))}</span></div>`).join('')}</div>` : ''}
    <p class="mute klein" style="margin-top:14px">${esc(tx('Sonntags kommt der Plan für die neue Woche als Benachrichtigung (🔔 „Guten Morgen“ einschalten).'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelector('#wp-gesehen')?.addEventListener('click', () => {
    // Bestätigten Stand übernehmen (andere Wochen bleiben, wie sie waren)
    const alt = gesehenLesen(maId) || {};
    const ohneWoche = Object.fromEntries(Object.entries(alt).filter(([, a]) => !(a.slice(0, 10) >= start && a.slice(0, 10) <= plusTageIso(start, 6))));
    gesehenMerken(maId, { ...ohneWoche, ...planStand(roh) });
    renderWoche({ view, nutzer, maId, name, eigen, abmelden, startRoh });
  });
}

async function renderListe({ view, nutzer, maId, name, eigen, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${eigen ? reiter('liste') : ''}<h1 class="h1">${esc(tx('Meine Baustellen'))}</h1><p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const [baustellen, zeitDaten, termine, chats, fahrzeuge, uwOffen, staende] = await Promise.all([
    store.abfrage('baustellen', 'mitarbeiterIds', 'array-contains', maId),
    eigen ? meineZeiten(maId) : null,
    eigen ? store.abfrage('termine', 'mitarbeiterIds', 'array-contains', maId).catch(() => []) : [],
    meineChats(maId),
    meineFahrzeuge(maId),
    meineOffenenUnterweisungen(maId),
    eigen ? store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).catch(() => []) : [],
  ]);
  const stand = staende[0] || {};
  const abfahrtOffen = eigen && fahrzeuge.length && !fahrzeuge.some((f) => abfahrtHeute(f, heute) || abfahrtGesendet(f.id, heute));
  const bhOffen = stand.azubi ? offeneWochen({ azubi: { aktiv: true, beginn: stand.azubi.beginn }, berichtsheft: Object.entries(stand.berichte || {}).map(([woche, x]) => ({ woche, ...x })) }, heute).filter((w) => !berichtGesendet(w)).length : 0;
  const chatNeu = Object.fromEntries(ungelesenJeProjekt(chats, gelesenAlle(), nutzer.uid).map((e) => [e.projektId, e.anzahl]));
  const liste = baustellen
    .map((b) => ({ b, t: naechsterTermin(b) }))
    .sort((x, y) => (x.t ? `${x.t.datum}${x.t.von}` : '9').localeCompare(y.t ? `${y.t.datum}${y.t.von}` : '9') || x.b.titel.localeCompare(y.b.titel));
  const laufend = zeitDaten?.zeiten.find((z) => z.laeuft);
  const bis = plusTageIso(heute, 13);
  const wzMontag = bestaetigbar(wochenStart(heute), heute) ? wochenStart(heute) : plusTageIso(wochenStart(heute), -7);
  const wzWoche = eigen && zeitDaten ? wochenDaten(zeitDaten.zeiten, maId, wzMontag) : null;
  const wzOffen = wzWoche?.anzahl && stand.wochenzettel?.[wzMontag]?.hash !== wzWoche.hash;
  const buInfo = stand.betriebsurlaub && stand.betriebsurlaub.bis >= heute ? stand.betriebsurlaub : null;
  const kommend = termine.filter((t) => !t._geloescht && t.status !== 'storniert')
    .filter((t) => { const { datum } = terminZeit(t); const ende = t.ende || datum; return ende >= heute && datum <= bis; })
    .sort((a, b) => String(a.start).localeCompare(String(b.start))).slice(0, 10);
  const bTitel = Object.fromEntries(baustellen.map((b) => [b.id, b.titel]));
  const stopps = stoppsHeute({ termine, baustellen, heute });
  if (eigen) {
    const vorname = String(name || '').trim().split(/\s+/)[0] || '';
    // Sonntags kommt statt „Guten Morgen“ der Wochenplan für die neue Woche
    morgenAbgleich(mitSonntagsplan(morgenPlanMitarbeiter({ termine, baustellen, vorname, heute }), { termine, baustellen, heute, vorname }), heute);
  }
  const tourLinks = mapsLinks('', stopps.map((s) => s.adresse));
  view.innerHTML = `${kopfzeile(name)}${eigen ? reiter('liste') : ''}
    ${uwOffen.length ? `<div class="karte uw-offen"><p style="margin:0 0 6px"><b>🦺 ${esc(tx('Unterweisungen'))}</b> <span class="marke warn">${esc(tx('{n} offen', { n: uwOffen.length }))}</span></p>${uwOffen.map((u) => `<a class="zeile" href="#/unterweisung/${encodeURIComponent(u.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(u.titel)}</span><span class="zeile-sub">${esc(formatDatum(u.datum))} · ${esc(tx('Bitte lesen und unterschreiben'))}</span></span><span class="pfeil">›</span></a>`).join('')}</div>` : ''}
    ${eigen ? stempelKarte(laufend, baustellen) : ''}
    ${wzOffen ? `<a class="hinweis-band" id="wz-hinweis" href="#/zeiten/${wzMontag}" style="display:block">✍️ ${esc(tx('Wochenzettel KW {kw} bitte bestätigen', { kw: wzWoche.kw }))} ›</a>` : ''}
    ${buInfo ? `<p class="hinweis-band klein" id="bu-hinweis">🏖 ${esc(tx('Betriebsurlaub: {von} – {bis}', { von: formatDatum(buInfo.von), bis: formatDatum(buInfo.bis) }))}${buInfo.titel && buInfo.titel !== 'Betriebsurlaub' ? ` (${esc(buInfo.titel)})` : ''}</p>` : ''}
    ${eigen ? `<div class="reihe ma-schnell" style="margin:0 0 10px"><button type="button" class="btn sekundaer" id="krank-melden">🤒 ${esc(tx('Krank melden'))}</button><a class="btn sekundaer" href="#/werkzeug">🧰 ${esc(tx('Mein Werkzeug'))}</a>${fahrzeuge.length ? `<a class="btn ${abfahrtOffen ? '' : 'sekundaer'}" href="#/abfahrt" id="abfahrt-knopf">🚐 ${esc(tx('Abfahrtskontrolle'))}${abfahrtOffen ? ` <span class="marke warn">${esc(tx('heute offen'))}</span>` : ' ✓'}</a>` : ''}${stand.azubi ? `<a class="btn sekundaer" href="#/berichtsheft">📒 ${esc(tx('Berichtsheft'))}${bhOffen ? ` <span class="marke warn">${bhOffen}</span>` : ''}</a>` : ''}<a class="btn sekundaer" href="#/auslage" id="auslage-knopf">🧾 ${esc(tx('Auslage'))}</a>${fahrzeuge.length || stand.fuehrerschein ? `<a class="btn ${stand.fuehrerschein?.faellig ? '' : 'sekundaer'}" href="#/fuehrerschein" id="fs-knopf">🪪 ${esc(tx('Führerschein'))}${stand.fuehrerschein?.faellig ? ' <span class="marke warn">!</span>' : ''}</a>` : ''}${stand.ausweis ? `<a class="btn ${stand.ausweis.gesperrt ? 'warn' : 'sekundaer'}" href="#/ausweis" id="aw-knopf">🆔 ${esc(tx('Firmenausweis'))}</a>` : ''}<a class="btn sekundaer" href="#/abschottung" id="ab-knopf">🧯 ${esc(tx('Abschottung'))}</a><a class="btn sekundaer" href="#/notlicht" id="nl-knopf">🔦 ${esc(tx('Notlicht-Prüfung'))}</a><a class="btn sekundaer" href="#/fehlersuche" id="fehlersuche-knopf">🔎 ${esc(tx('Fehlersuche'))}</a>${Object.keys(stand.schluessel || {}).length ? `<a class="btn sekundaer" href="#/schluessel" id="schluessel-knopf">🔑 ${esc(tx('Bei mir: {n} Schlüssel', { n: Object.keys(stand.schluessel).length }))}</a>` : ''}<a class="btn sekundaer" href="#/psa" id="psa-knopf">🦺 ${esc(tx('PSA'))}</a><a class="btn sekundaer" href="#/schaden" id="schaden-knopf">💥 ${esc(tx('Schaden melden'))}</a><a class="btn sekundaer" href="#/idee" id="idee-knopf">💡 ${esc(tx('Idee'))}</a><a class="btn sekundaer" href="#/entsorgung" id="entsorgung-knopf">♻️ ${esc(tx('Schrott'))}</a>${(stand.reservierbar || []).length ? `<a class="btn sekundaer" href="#/reservieren" id="reservieren-knopf">📅 ${esc(tx('Gerät reservieren'))}</a>` : ''}${stand.gespraech ? `<a class="btn ${stand.gespraech.vorbereitet ? 'sekundaer' : ''}" href="#/gespraech" id="gespraech-knopf">🗣 ${esc(tx('Gespräch {datum}', { datum: formatDatum(stand.gespraech.datum) }))}</a>` : (stand.ziele || []).length ? `<a class="btn sekundaer" href="#/gespraech" id="gespraech-knopf">🎯 ${esc(tx('Meine Ziele'))}</a>` : ''}${stand.inventur ? `<a class="btn" href="#/inventur" id="inventur-knopf">📋 ${esc(tx('Inventur'))} <span class="marke warn">${esc(formatDatum(stand.inventur.stichtag))}</span></a>` : ''}<a class="btn sekundaer" href="#/schulungen" id="schulungen-knopf">🎓 ${esc(tx('Schulungen'))}${(stand.schulungen || []).some((x) => ['geplant', 'angemeldet'].includes(x.status)) ? ` <span class="marke">${(stand.schulungen || []).filter((x) => ['geplant', 'angemeldet'].includes(x.status)).length}</span>` : ''}</a>${stand.einarbeitung ? `<a class="btn" href="#/einarbeitung" id="einarbeitung-knopf">🧭 ${esc(tx('Einarbeitung'))} <span class="marke warn">${stand.einarbeitung.punkte.filter((p) => !p.erledigt && !p.gemeldet).length}</span></a>` : ''}${stand.notdienst?.wochen?.length ? `<a class="btn ${stand.notdienst.wochen[0] <= heuteIso() ? '' : 'sekundaer'}" href="#/bereitschaft" id="bereitschaft-knopf">🚨 ${esc(tx('Bereitschaft'))}${stand.notdienst.wochen[0] <= heuteIso() ? ` <span class="marke warn">${esc(tx('diese Woche'))}</span>` : ''}</a>` : ''}</div>` : ''}
    ${tourLinks.map((l, i) => `<a class="btn sekundaer block tour-heute" href="${esc(l)}" target="_blank" rel="noopener" style="margin-bottom:10px">🧭 ${esc(tx('Heutige Route in Google Maps'))} ${stopps.length > 1 || tourLinks.length > 1 ? `<small>(${[stopps.length > 1 ? esc(tx('{n} Stopps', { n: stopps.length })) : '', tourLinks.length > 1 ? `${i + 1}/${tourLinks.length}` : ''].filter(Boolean).join(' · ')})</small>` : ''}</a>`).join('')}
    ${fahrtenKarte(fahrzeuge)}
    ${eigen ? `<h2 class="h2">${esc(tx('Meine Termine'))} <small>${esc(tx('nächste 2 Wochen'))}</small></h2>
      ${kommend.length ? `<div class="karte">${kommend.map((t) => {
        const { datum, uhr } = terminZeit(t);
        const b = t.kiProjektId && bTitel[t.kiProjektId] ? t.kiProjektId : '';
        return `<${b ? `a href="#/b/${encodeURIComponent(b)}"` : 'div'} class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(formatDatum(datum))}${uhr ? `, ${esc(tx('{zeit} Uhr', { zeit: uhr }))}` : ''}${t.ende && t.ende > datum ? ` – ${esc(formatDatum(t.ende))}` : ''}</span>
          <span class="zeile-sub">${esc([t.titel, t.ort].filter(Boolean).join(' · '))}</span></span>${b ? '<span class="pfeil">›</span>' : ''}</${b ? 'a' : 'div'}>`;
      }).join('')}</div>` : `<p class="mute">${esc(tx('Keine Termine in den nächsten zwei Wochen.'))}</p>`}` : ''}
    ${eigen ? '' : `<a class="btn sekundaer block" href="#/woche" style="margin-bottom:10px">📅 ${esc(tx('Wochenplan'))}</a>`}
    <h1 class="h1" ${eigen ? 'style="font-size:1.25rem;margin-top:22px"' : ''}>${esc(tx('Meine Baustellen'))}</h1>
    ${liste.length ? `<div class="karte">${liste.map(({ b, t }) => `
      <a class="zeile" href="#/b/${encodeURIComponent(b.id)}" data-baustelle="${esc(b.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(b.titel)}${chatNeu[b.id] ? ` <span class="chip klein neu">💬 ${esc(tx('{n} neu', { n: chatNeu[b.id] }))}</span>` : ''}</span>
        <span class="zeile-sub">${esc([b.ort, t ? `📅 ${terminText(t)}` : ''].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></a>`).join('')}</div>`
      : `<div class="leer"><div class="leer-icon">🏗️</div><p>${esc(tx('Dir ist gerade keine Baustelle zugeteilt.'))}</p></div>`}
    <p class="mute klein">${esc(tx('Du siehst nur die Baustellen, denen dich das Büro zugeteilt hat – ohne Preise und Rechnungen.'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  if (eigen) bindeStempel({ view, nutzer, maId, name, laufend, baustellen, zeiten: zeitDaten.zeiten, neu: () => { schliesseSheet(); return renderListe({ view, nutzer, maId, name, eigen, abmelden }); } });
  view.querySelector('#krank-melden')?.addEventListener('click', () => krankSheet({ maId, name, nutzer, fertig: () => renderListe({ view, nutzer, maId, name, eigen, abmelden }) }));
}

async function meineOffenenUnterweisungen(maId) {
  try {
    const [uw, q] = await Promise.all([
      store.abfrage('unterweisungen', 'mitarbeiterIds', 'array-contains', maId),
      store.abfrage('quittungen', 'mitarbeiterId', '==', maId),
    ]);
    return offeneUnterweisungen(uw, q, maId);
  } catch { return []; }
}

async function renderUnterweisungMa({ view, id, nutzer, maId, name, abmelden }) {
  let u = null;
  let erledigt = null;
  try {
    const [uw, q] = await Promise.all([
      store.abfrage('unterweisungen', 'mitarbeiterIds', 'array-contains', maId),
      store.abfrage('quittungen', 'mitarbeiterId', '==', maId).catch(() => []),
    ]);
    u = uw.find((x) => x.id === id && !x._geloescht) || null;
    if (u) erledigt = q.find((x) => x.id === quittungId(u.id, u.version || 1, maId)) || null;
  } catch { u = null; }
  if (!u) {
    view.innerHTML = `${kopfzeile(name)}<div class="leer"><p>${esc(tx('Diese Unterweisung gibt es nicht (mehr).'))}</p><a class="btn" href="#/">${esc(tx('Meine Baustellen'))}</a></div>`;
    view.querySelector('#abmelden').addEventListener('click', abmelden);
    return;
  }
  view.innerHTML = `${kopfzeile(name)}
    <a href="#/" class="mute klein">‹ ${esc(tx('Zurück'))}</a>
    <h1 class="h1">🦺 ${esc(u.titel)}</h1>
    <p class="mute" style="margin-top:-6px">${esc([formatDatum(u.datum), u.durchgefuehrtVon].filter(Boolean).join(' · '))}</p>
    <div class="karte" style="padding:12px 14px"><p class="text" style="white-space:pre-wrap;margin:0">${esc(u.inhalt)}</p></div>
    ${erledigt ? `<p class="hinweis-band ok" style="margin-top:12px">✓ ${esc(tx('Bestätigt am {datum}', { datum: formatDatum(erledigt.am.slice(0, 10)) }))}</p>`
      : `<button type="button" class="btn block" id="uw-ok" style="margin-top:14px">✍ ${esc(tx('Gelesen und verstanden – unterschreiben'))}</button>
      <p class="mute klein">${esc(tx('Fragen? Bitte vor dem Unterschreiben im Büro oder beim Vorarbeiter klären.'))}</p>`}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelector('#uw-ok')?.addEventListener('click', async () => {
    const sig = await unterschreibenLassen({ titel: u.titel, text: tx('Ich habe die Unterweisung gelesen und verstanden.'), name, tx });
    if (!sig) return;
    try {
      await store.put('quittungen', quittung({ bezugId: u.id, version: u.version || 1, mitarbeiterId: maId, uid: nutzer.uid, name, unterschrift: sig }));
      toast(tx('Unterschrift gespeichert'), 'ok');
      location.hash = '#/';
    } catch (err) { toast(istNetzFehler(err) ? tx('Kein Netz – bitte gleich noch einmal.') : fehlerText(err), 'fehler'); }
  });
}

// Stand einer Zusatzmeldung für das Team
const ZUSATZ_STAND = { offen: 'beim Büro', angeboten: 'beim Kunden', beauftragt: 'beauftragt', abgelehnt: 'abgelehnt', verworfen: 'nicht nötig' };

/** Abnahme mit dem Kunden: Checkliste, offene Mängel, Unterschrift (der Kunde liest Deutsch). */
function abnahmeSheet(b, { maengelOffen = [], melde, neu, checkOffen = {} }) {
  const s = sheet(`<h3>✅ ${esc(tx('Abnahme mit dem Kunden'))}</h3>
    <p class="mute" style="margin-top:-8px">${esc(tx('Gemeinsam ansehen, abhaken, offene Punkte notieren – dann unterschreibt der Kunde.'))}</p>
    <form id="abf">
      <label class="feld"><span>${esc(tx('Datum'))}</span><input type="date" name="datum" value="${heuteIso()}" required></label>
      <div class="karte">${ABNAHME_PUNKTE.map((x) => `<label class="check zeile"><input type="checkbox" name="pk" value="${esc(x.id)}" checked> <span>${esc(tx(x.text))}</span></label>`).join('')}</div>
      <label class="feld" style="margin-top:10px"><span>${esc(tx('Offene Mängel / Restarbeiten (leer = keine)'))}</span><textarea name="maengel" rows="4">${esc(maengelOffen.map((m) => [m.text, m.ort].filter(Boolean).join(' – ')).join('\n'))}</textarea></label>
      <label class="feld"><span>${esc(tx('Bemerkung (optional)'))}</span><input name="bemerkung" maxlength="1000"></label>
      <button class="btn block" type="submit">✍ ${esc(tx('Weiter zur Unterschrift des Kunden'))}</button>
    </form>`);
  s.querySelector('#abf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    // Arbeitsanleitung: offene Sicherheitspunkte vor der Abnahme (Betrieb kann sperren)
    const offen = offenVorAbnahme(b.anleitung || [], { istAn: (pt) => (pt.id in checkOffen ? checkOffen[pt.id] : pt.erledigt), sperre: b.anleitungSperre });
    if (offen.gesperrt) { toast(`${tx('Abnahme erst, wenn alle Sicherheitspunkte der Arbeitsanleitung erledigt sind.')} ${offen.sicherheit.slice(0, 3).join(' · ')}`, 'fehler'); return; }
    if (offen.hinweis && !(await bestaetigen(`${tx('Noch offen in der Arbeitsanleitung:')}\n${[...offen.sicherheit.map((x) => `⚠ ${x}`), ...offen.fotos.map((x) => `📷 ${x}`)].slice(0, 8).join('\n')}`, { ja: tx('Trotzdem weiter'), nein: tx('Abbrechen'), gefahr: false }))) return;
    const d = { datum: f.datum.value, punkte: [...f.querySelectorAll('[name="pk"]:checked')].map((x) => x.value), maengel: f.maengel.value.trim(), bemerkung: f.bemerkung.value.trim() };
    const u = await unterschreibenLassen({ titel: 'Abnahme bestätigen', text: abnahmeBestaetigung({ titel: b.titel, maengel: d.maengel }), name: b.kunde?.ansprechpartner || b.kunde?.name || '', ort: b.kunde?.ort || '' });
    if (!u) return;
    try { await melde('notiz', { abnahme: { ...d, unterschrift: u } }, tx('Abnahme ans Büro geschickt')); neu(); } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
}

async function renderBaustelle({ view, id, nutzer, maId, name, eigen, abmelden, fotoQueue, chatAuf = false }) {
  let b;
  try { b = await store.get('baustellen', id); } catch { b = null; }
  if (!b || !(b.mitarbeiterIds || []).includes(maId)) {
    view.innerHTML = `${kopfzeile(name)}<div class="leer"><p>${esc(tx('Diese Baustelle ist dir nicht (mehr) zugeteilt.'))}</p><a class="btn" href="#/">${esc(tx('Meine Baustellen'))}</a></div>`;
    view.querySelector('#abmelden').addEventListener('click', abmelden);
    return;
  }
  const gbOk = b.gefaehrdung ? await store.get('quittungen', quittungId(id, b.gefaehrdung.version || 1, maId)).catch(() => null) : null;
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
  const pfUnterwegs = new Set([...offen, ...fotosWartend.map((e) => e.meldung)].filter((m) => m?.art === 'foto' && m.daten?.pflicht).map((m) => m.daten.pflicht));
  const pflicht = (b.pflichtfotos?.punkte || []).map((x) => ({ ...x, status: x.erledigt ? 'erledigt' : pfUnterwegs.has(x.id) ? 'gemeldet' : '' }));
  // Abnahme: schon im Büro übernommen oder gerade gemeldet?
  const abnahmeGemeldet = offen.find((m) => m.art === 'notiz' && m.daten?.abnahme);
  let sicherHeute = false;
  try { sicherHeute = !!localStorage.getItem(sicherSchluessel(id, heuteIso())); } catch { /* privat */ }
  const abnahmeStand = b.abnahme ? tx('Abgenommen am {datum} ({name})', { datum: formatDatum(b.abnahme.datum), name: b.abnahme.name })
    : abnahmeGemeldet ? tx('Abnahme ans Büro gemeldet ({name})', { name: abnahmeGemeldet.daten.abnahme.unterschrift?.name || '' }) : '';
  const zusaetze = [...(b.zusaetze || [])].reverse();
  // Schichtübergabe: neueste Übergabe eines Kollegen, bis ich „Gelesen“ getippt habe
  const gelesenGemeldet = new Set(offen.filter((m) => m.daten?.uebergabeGelesen).map((m) => m.daten.uebergabeGelesen));
  const ueOffen = offeneUebergabe(b, maId);
  const ue = (b.uebergaben || [])[0];
  const ueHtml = ue ? `<div class="karte ue-karte ${ueOffen && !gelesenGemeldet.has(ue.id) ? 'ue-neu' : ''}" id="uebergabe-karte">
      <p style="margin:0 0 6px"><b>🤝 ${esc(tx('Übergabe von {name}', { name: ue.von || tx('Kollege') }))}</b> <span class="mute klein">${esc(formatDatum(String(ue.am).slice(0, 10)))}</span></p>
      ${ue.stand ? `<p class="text" style="white-space:pre-wrap;margin:0 0 6px"><b>${esc(tx('Stand'))}:</b> ${esc(ue.stand)}</p>` : ''}
      ${ue.offen.length ? `<p style="margin:0"><b>${esc(tx('Offen'))}:</b></p><ul style="margin:2px 0 6px">${ue.offen.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${ue.wo ? `<p class="text" style="margin:0 0 6px"><b>${esc(tx('Wo liegt was'))}:</b> ${esc(ue.wo)}</p>` : ''}
      ${ue.fotos.length ? `<div class="ue-fotos">${ue.fotos.map((f, i) => `<button type="button" class="ue-foto" data-ue-foto="${i}"><img src="${esc(f.url)}" alt="${esc(tx('Foto {n}', { n: i + 1 }))}" loading="lazy"></button>`).join('')}</div>` : ''}
      ${ueOffen && !gelesenGemeldet.has(ue.id) ? `<button type="button" class="btn block" id="ue-gelesen">✓ ${esc(tx('Gelesen'))}</button>`
        : ueOffen ? `<p class="mute klein">✓ ${esc(tx('Als gelesen gemeldet'))}</p>` : ue.mitarbeiterId === maId ? `<p class="mute klein">${esc(ue.gelesen.length ? tx('Gelesen von {n} Kollegen', { n: ue.gelesen.length }) : tx('Noch von niemandem gelesen'))}</p>` : ''}
    </div>` : '';

  view.innerHTML = `${kopfzeile(name)}
    <a href="#/" class="mute klein">‹ ${esc(tx('Meine Baustellen'))}</a>
    <h1 class="h1 h1-detail">${esc(b.titel)}</h1>
    ${adresse ? `<p class="text">📍 <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}" target="_blank" rel="noopener">${esc(adresse)}</a></p>` : ''}
    ${k ? `<div class="chip-reihe">${k.telefon ? `<a class="chip" href="tel:${esc(String(k.telefon).replace(/[^\d+]/g, ''))}">📞 ${esc(k.ansprechpartner || k.name)}</a>` : `<span class="chip grau">👤 ${esc(k.name)}</span>`}</div>` : ''}
    ${zugangKarte(b)}
    ${eigen && (b.geraete || []).length ? `<div class="karte" id="geraete-karte" style="padding:10px 12px;margin-bottom:10px">${b.geraete.map((g) => `<a class="zeile" href="#/geraete/${encodeURIComponent(b.id)}/${encodeURIComponent(g.id)}"><span class="aufgabe-icon" aria-hidden="true">🔌</span><span class="zeile-main"><span class="zeile-titel">${esc(tx('Geräteprüfung'))}${g.bereich ? ` · ${esc(g.bereich)}` : ''}</span><span class="zeile-sub">${esc(tx('{n} Geräte · {offen} offen', { n: g.geraete.length, offen: g.geraete.filter((x) => x.status === 'offen').length }))}</span></span><span class="pfeil">›</span></a>`).join('')}</div>` : ''}
    ${b.beschreibung ? `<p class="text">${esc(b.beschreibung)}</p>` : ''}
    ${ueHtml}

    ${eigen ? '<div id="stempel-box"></div>' : ''}
    <div class="stack" style="margin:14px 0">
      ${eigen ? `<button type="button" class="btn ${sicherHeute ? 'sekundaer' : ''} block" id="sicherheit">🦺 ${esc(tx('Sicherheitscheck vor Arbeitsbeginn'))}${sicherHeute ? ' ✓' : ''}</button>` : ''}
      <label class="btn block">📷 ${esc(tx('Foto aufnehmen'))}<input type="file" accept="image/*" capture="environment" id="foto" hidden></label>
      <div class="reihe">
        <button type="button" class="btn sekundaer" id="tagebuch">📓 ${esc(tx('Tagebuch'))}</button>
        <button type="button" class="btn sekundaer" id="mangel">⚠ ${esc(tx('Mangel'))}</button>
        <button type="button" class="btn sekundaer" id="notiz">✎ ${esc(tx('Notiz'))}</button>
      </div>
      <div class="reihe">
        <button type="button" class="btn sekundaer" id="material-fehlt">📦 ${esc(tx('Material fehlt'))}</button>
        <button type="button" class="btn sekundaer" id="material-rest">↩️ ${esc(tx('Material übrig'))}</button>
      </div>
      <button type="button" class="btn sekundaer block" id="zusatz">➕ ${esc(tx('Zusatzarbeit melden'))}</button>
      ${eigen ? `<a class="btn sekundaer block" id="nicht-da" href="#/nichtda/${encodeURIComponent(b.id)}">🚪 ${esc(tx('Kunde nicht angetroffen'))}</a>` : ''}
      <button type="button" class="btn sekundaer block" id="fortschritt">📐 ${esc(tx('Fortschritt melden'))}</button>
      <div class="reihe">
        <button type="button" class="btn sekundaer" id="messwerte">📏 ${esc(tx('Messwerte'))}</button>
        <button type="button" class="btn sekundaer" id="uebergabe">🤝 ${esc(tx('Übergabe'))}</button>
      </div>
      ${abnahmeStand ? `<p class="hinweis-band ok" id="abnahme-stand">✅ ${esc(abnahmeStand)}</p>` : `<button type="button" class="btn sekundaer block" id="abnahme">✅ ${esc(tx('Abnahme mit dem Kunden'))}</button>`}
      ${k && (k.mobil || k.telefon) ? `<button type="button" class="btn sekundaer block" id="unterwegs">🚐 ${esc(tx('Ich bin unterwegs'))}</button>` : ''}
      <button type="button" class="btn sekundaer block" id="regie">✍ ${esc(tx('Regiebericht mit Unterschrift'))}</button>
      <button type="button" class="btn sekundaer block" id="fehlersuche">🔎 ${esc(tx('Fehlersuche-Leitfaden'))}</button>
      <button type="button" class="btn sekundaer block" id="chat">💬 ${esc(tx('Chat mit dem Büro'))}</button>
    </div>

    ${pflicht.length ? `<h2 class="h2" id="pflichtfotos">📷 ${esc(tx('Pflichtfotos'))} <small>${pflicht.filter((x) => x.status).length}/${pflicht.length}</small></h2>
      <div class="karte">${pflicht.map((x) => (x.status ? `<div class="zeile"><span class="aufgabe-icon" aria-hidden="true">${x.status === 'erledigt' ? '✅' : '📤'}</span><span class="zeile-main"><span class="zeile-titel">${esc(x.titel)}</span><span class="zeile-sub">${esc(x.status === 'erledigt' ? tx('erledigt') : tx('wartet auf Übernahme im Büro'))}</span></span></div>`
        : `<button type="button" class="zeile" data-pflicht="${esc(x.id)}"><span class="aufgabe-icon" aria-hidden="true">⬜</span><span class="zeile-main"><span class="zeile-titel">${esc(x.titel)}</span><span class="zeile-sub">${esc(tx('Antippen und fotografieren'))}</span></span><span class="pfeil">📷</span></button>`)).join('')}</div>` : ''}

    ${offen.length || fotosWartend.length ? `<h2 class="h2">${esc(tx('Gemeldet'))} <small>${offen.length + fotosWartend.length}</small></h2>
      <div class="karte">${fotosWartend.map((e) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">📴 ${esc(tx('Foto'))}</span><span class="zeile-sub">${esc(e.name)} · ${esc(tx('auf dem Gerät, wird hochgeladen, sobald Netz da ist'))}</span></span></div>`).join('')}${offen.map((m) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${istAusstehend(m) ? '📴 ' : ''}${esc(tx(MELDUNG_ARTEN[m.art]))}</span><span class="zeile-sub">${esc(meldungKurz(m, b))} · ${esc(istAusstehend(m) ? tx('noch nicht übertragen (kein Netz)') : tx('wartet auf Übernahme im Büro'))}</span></span></div>`).join('')}</div>` : ''}

    ${ablaufHtml(b, maId)}

    <h2 class="h2">${esc(tx('Termine'))}</h2>
    ${termine.length ? `<div class="karte">${termine.map((t) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(terminText(t))}</span>${t.notiz ? `<span class="zeile-sub">${esc(t.notiz)}</span>` : ''}</span></div>`).join('')}</div>` : `<p class="mute">${esc(tx('Keine kommenden Termine.'))}</p>`}

    ${b.gefaehrdung ? `<h2 class="h2">🦺 ${esc(tx('Gefährdungen & Schutzmaßnahmen'))}</h2><div class="karte gb-team">
      ${b.gefaehrdung.punkte.map((x) => `<div class="gb-team-punkt"><b>⚠ ${esc(tx(x.titel))}</b>${x.massnahmen.length ? `<ul>${x.massnahmen.map((mt) => `<li>${esc(tx(mt))}</li>`).join('')}</ul>` : ''}${x.notiz ? `<p class="klein">${esc(x.notiz)}</p>` : ''}</div>`).join('')}
      ${b.gefaehrdung.sonstiges ? `<p class="text" style="white-space:pre-wrap">${esc(b.gefaehrdung.sonstiges)}</p>` : ''}
      ${b.gefaehrdung.verantwortlich ? `<p class="mute klein">${esc(tx('Verantwortlich'))}: ${esc(b.gefaehrdung.verantwortlich)}</p>` : ''}
      ${gbOk ? `<p class="hinweis-band ok">✓ ${esc(tx('Bestätigt am {datum}', { datum: formatDatum(gbOk.am.slice(0, 10)) }))}</p>` : `<button type="button" class="btn block" id="gb-ok">✓ ${esc(tx('Gelesen – bestätigen'))}</button>`}
    </div>` : ''}
    ${(b.dokumente || []).length ? `<h2 class="h2">${esc(tx('Unterlagen'))} <small>${b.dokumente.length}</small></h2><div class="karte">${b.dokumente.map((d, i) => `<button type="button" class="zeile" data-unterlage="${i}"><span class="zeile-main"><span class="zeile-titel">${dokSymbol(d.mime)} ${esc(d.name)}</span><span class="zeile-sub">${esc(tx(DOK_ORDNER[d.ordner] || DOK_ORDNER.sonstiges))}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : ''}
    ${(b.gefahrstoffe || []).length ? `<h2 class="h2">⚠️ ${esc(tx('Gefahrstoffe'))} <small>${b.gefahrstoffe.length}</small></h2><div class="karte" id="gs-liste">${b.gefahrstoffe.map((g, i) => `<button type="button" class="zeile" data-gs="${i}"><span class="zeile-main"><span class="zeile-titel">${esc(g.name)}${g.signal === 'gefahr' ? ` <span class="marke rot klein">${esc(tx('Gefahr'))}</span>` : g.signal === 'achtung' ? ` <span class="marke warn klein">${esc(tx('Achtung'))}</span>` : ''}</span><span class="zeile-sub">${esc(tx('Betriebsanweisung lesen'))} · ${esc(g.bei)}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : ''}
    ${(b.leistungen || []).length ? `<h2 class="h2">${esc(tx('Leistungen'))}</h2><div class="karte">${b.leistungen.map((l) => `<div class="pos"${gsZuLeistung(b, l) >= 0 ? ` data-gs="${gsZuLeistung(b, l)}" role="button" tabindex="0"` : ''}><span class="pos-kopf"><span>${gsZuLeistung(b, l) >= 0 ? '⚠️ ' : ''}${esc(l.bezeichnung)}</span><span>${esc(formatMenge(l.menge))} ${esc(l.einheit)}</span></span>${l.beschreibung ? `<span class="pos-sub">${esc(l.beschreibung)}</span>` : ''}</div>`).join('')}</div>` : ''}

    ${(b.anleitung || []).length ? (() => {
      const istAn = (pt) => (pt.id in checkOffen ? checkOffen[pt.id] : pt.erledigt);
      const alle = b.anleitung.flatMap((t) => t.phasen.flatMap((ph) => ph.punkte));
      const naechste = b.anleitung.flatMap((t) => t.phasen).find((ph) => ph.punkte.some((pt) => !istAn(pt)));
      return `<h2 class="h2">📋 ${esc(tx('Arbeitsanleitung'))} <small id="an-stand">${esc(tx('{erledigt} von {gesamt} erledigt', { erledigt: alle.filter(istAn).length, gesamt: alle.length }))}</small></h2>
      <div class="balken an-balken"><div style="width:${alle.length ? Math.round((alle.filter(istAn).length / alle.length) * 100) : 0}%"></div></div>
      ${b.anleitung.map((t) => `${b.anleitung.length > 1 ? `<p class="label" style="margin:12px 2px 4px">${esc(t.icon || '')} ${esc(t.name)}</p>` : ''}${t.phasen.map((ph) => {
        const fertig = ph.punkte.filter(istAn).length;
        return `<details class="karte rb-raum an-phase"${ph === naechste ? ' open' : ''}><summary class="zeile"><span class="zeile-main"><span class="zeile-titel">${fertig === ph.punkte.length ? '✅ ' : ''}${esc(ph.titel)}</span></span><b>${fertig}/${ph.punkte.length}</b></summary>
        ${ph.punkte.map((pt) => `<label class="check zeile${pt.warn ? ' an-warn' : ''}"><input type="checkbox" data-check="${esc(pt.id)}" ${istAn(pt) ? 'checked' : ''}> <span>${pt.warn ? '⚠️ ' : pt.foto ? '📷 ' : ''}${esc(pt.text)}</span></label>`).join('')}</details>`;
      }).join('')}`).join('')}
      <p class="mute klein">${esc(tx('Schritt für Schritt abhaken. Fotos über „Foto“ melden, Abweichungen als Mangel oder Zusatzarbeit.'))}</p>`;
    })() : ''}

    ${(b.packliste || []).length ? (() => {
      const istAn = (pt) => (pt.id in checkOffen ? checkOffen[pt.id] : pt.erledigt);
      const GR = { material: '📦 Material', werkzeug: '🧰 Werkzeug', geraet: '📏 Messgeräte', extra: '➕ Sonstiges' };
      return `<details class="karte rb-raum" id="packliste"${b.packliste.every(istAn) ? '' : ' open'}><summary class="zeile"><span class="zeile-main"><span class="zeile-titel">🧰 ${esc(tx('Packliste'))}</span><span class="zeile-sub">${esc(tx('Beim Laden abhaken – das Büro sieht, was fehlt.'))}</span></span><b>${b.packliste.filter(istAn).length}/${b.packliste.length}</b></summary>
        ${Object.entries(GR).map(([g, t]) => { const l = b.packliste.filter((pt) => pt.gruppe === g); return l.length ? `<p class="label" style="margin:8px 12px 2px">${esc(t)}</p>${l.map((pt) => `<label class="check zeile"><input type="checkbox" data-check="${esc(pt.id)}" ${istAn(pt) ? 'checked' : ''}> <span>${esc(pt.text)}</span></label>`).join('')}` : ''; }).join('')}</details>`;
    })() : ''}

    <h2 class="h2">${esc(tx('Checkliste'))}</h2>
    <div class="karte" id="checkliste">${(b.checkliste || []).map((c) => {
      const an = c.id in checkOffen ? checkOffen[c.id] : c.erledigt;
      return `<label class="check zeile"><input type="checkbox" data-check="${esc(c.id)}" ${an ? 'checked' : ''}> <span>${esc(c.text)}</span></label>`;
    }).join('')}</div>

    ${(b.raumbuch || []).length ? (() => {
      const alle = b.raumbuch.flatMap((r) => r.punkte);
      const istAn = (pt) => (pt.id in checkOffen ? checkOffen[pt.id] : pt.erledigt);
      return `<h2 class="h2">${esc(tx('Raumbuch'))} <small>${esc(tx('{erledigt} von {gesamt} erledigt', { erledigt: alle.filter(istAn).length, gesamt: alle.length }))}</small></h2>
      ${b.raumbuch.map((r) => `<details class="karte rb-raum"${r.punkte.every(istAn) ? '' : ' open'}><summary class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(r.name)}</span><span class="zeile-sub">${esc([r.geschoss, r.verteiler].filter(Boolean).join(' · '))}</span></span><b>${r.punkte.filter(istAn).length}/${r.punkte.length}</b></summary>
        ${r.punkte.map((pt) => `<label class="check zeile"><input type="checkbox" data-check="${esc(pt.id)}" ${istAn(pt) ? 'checked' : ''}> <span>${esc(pt.text)}${pt.details ? `<br><small class="mute">${esc(pt.details)}</small>` : ''}</span></label>`).join('')}</details>`).join('')}`;
    })() : ''}

    ${(b.altbau || []).length ? (() => {
      const alle = b.altbau.flatMap((r) => r.punkte);
      const istAn = (pt) => (pt.id in checkOffen ? checkOffen[pt.id] : pt.erledigt);
      return `<h2 class="h2">${esc(tx('Altbau-Begehung'))} <small>${esc(tx('{anzahl} Befunde', { anzahl: alle.filter(istAn).length }))}</small></h2>
      <p class="mute klein">${esc(tx('Zutreffendes anhaken. Fotos und Hinweise über „Foto“ und „Notiz“ melden.'))}</p>
      ${b.altbau.map((r) => `<details class="karte rb-raum"><summary class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(r.name)}</span></span><b>${r.punkte.filter(istAn).length || ''}</b></summary>
        ${r.punkte.map((pt) => `<label class="check zeile"><input type="checkbox" data-check="${esc(pt.id)}" ${istAn(pt) ? 'checked' : ''}> <span>${esc(pt.text)}</span></label>`).join('')}</details>`).join('')}`;
    })() : ''}

    <h2 class="h2">${esc(tx('Mängel'))} <small>${maengelOffen.length || ''}</small></h2>
    ${maengelOffen.length ? `<div class="karte">${maengelOffen.map((m) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(m.text)}</span><span class="zeile-sub">${esc([m.ort, m.frist ? tx('bis {datum}', { datum: formatDatum(m.frist) }) : ''].filter(Boolean).join(' · '))}</span></span>
      ${erledigtGemeldet.has(m.id) ? `<span class="mute klein">✓ ${esc(tx('gemeldet'))}</span>` : `<button type="button" class="btn klein sekundaer" data-erledigt="${esc(m.id)}">${esc(tx('Erledigt'))}</button>`}</div>`).join('')}</div>` : `<p class="mute">${esc(tx('Keine offenen Mängel.'))}</p>`}

    ${zusaetze.length ? `<h2 class="h2">➕ ${esc(tx('Zusatzarbeiten'))}</h2>
      <div class="karte" id="zusatz-liste">${zusaetze.slice(0, 15).map((z) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(z.text)}</span><span class="zeile-sub">${esc([z.von, z.am ? formatDatum(z.am.slice(0, 10)) : ''].filter(Boolean).join(' · '))}</span></span>
        <span class="marke ${z.stand === 'beauftragt' ? 'ok' : z.stand === 'abgelehnt' || z.stand === 'verworfen' ? 'grau' : 'warn'}">${esc(tx(ZUSATZ_STAND[z.stand] || z.stand))}</span></div>`).join('')}</div>
      <p class="mute klein">${esc(tx('Erst loslegen, wenn „beauftragt“ dasteht.'))}</p>` : ''}

    ${(b.material || []).length ? `<h2 class="h2">📦 ${esc(tx('Material angefordert'))}</h2>
      <div class="karte">${[...b.material].reverse().slice(0, 15).map((a) => `<div class="zeile ma-team"><span class="zeile-main"><span class="zeile-titel">${esc(`${String(a.menge).replace('.', ',')} ${a.einheit} ${a.artikel}`)}</span><span class="zeile-sub">${esc([a.von, a.am ? formatDatum(a.am.slice(0, 10)) : ''].filter(Boolean).join(' · '))}</span></span>
        <span class="marke ${a.status === 'geliefert' ? 'ok' : a.status === 'erledigt' ? 'grau' : a.status === 'bestellt' ? '' : 'warn'}">${esc(tx(MA_STATUS[a.status] || a.status))}</span></div>`).join('')}</div>` : ''}

    <h2 class="h2">${esc(tx('Bautagebuch'))}</h2>
    ${(b.tagebuch || []).length ? `<div class="karte">${[...b.tagebuch].reverse().slice(0, 10).map((e) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(formatDatum(e.datum))}</span><span class="zeile-sub">${esc(e.arbeiten)}${e.besonderheiten ? ` · ${esc(e.besonderheiten)}` : ''}</span></span></div>`).join('')}</div>` : `<p class="mute">${esc(tx('Noch keine Einträge.'))}</p>`}`;

  const melde = async (art, daten, erfolg) => {
    const m = meldung({ id: uid(), projektId: id, mitarbeiterId: maId, uid: nutzer.uid, name, art, daten });
    await store.put('meldungen', m);
    if (art !== 'check') pushMelde('meldung', meldungPush(m, { titel: b.titel, text: meldungKurz(m, b) }));
    toast(online() ? (erfolg || tx('Ans Büro gemeldet')) : tx('{text} – wird gesendet, sobald wieder Netz da ist', { text: erfolg || tx('Gespeichert') }), 'ok');
  };
  const neu = () => { schliesseSheet(); return renderBaustelle({ view, id, nutzer, maId, name, eigen, abmelden, fotoQueue }); };
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelector('#unterwegs')?.addEventListener('click', () => unterwegsSheet(b, name));
  view.querySelectorAll('[data-gs]').forEach((el) => el.addEventListener('click', () => gefahrstoffSheet(b.gefahrstoffe[Number(el.dataset.gs)])));
  // Chat mit dem Büro: Team kommt aus dem Baustellenblatt (so prüfen es auch die Regeln)
  const chatKnopf = view.querySelector('#chat');
  const chatOeffnen = () => oeffneChat({
    nachSchliessen: () => { chatKnopf.textContent = `💬 ${tx('Chat mit dem Büro')}`; chatKnopf.classList.remove('neu-hinweis'); },
    projektId: id,
    titel: b.titel,
    ich: { uid: nutzer.uid, name, rolle: 'mitarbeiter', mitarbeiterId: maId },
    team: async () => ((await store.get('baustellen', id).catch(() => null)) || b).mitarbeiterIds || [],
    laden: async () => (await meineChats(maId)).filter((n) => n.projektId === id),
  });
  chatKnopf.addEventListener('click', () => {
    chatKnopf.textContent = `💬 ${tx('Chat mit dem Büro')}`;
    chatKnopf.classList.remove('neu-hinweis');
    chatOeffnen();
  });
  meineChats(maId).then((alle) => {
    const anzahl = ungelesen(alle.filter((n) => n.projektId === id), gelesenBis(id), nutzer.uid);
    if (anzahl && chatKnopf.isConnected) { chatKnopf.textContent = `💬 ${tx('Chat mit dem Büro')} · ${tx('{n} neu', { n: anzahl })}`; chatKnopf.classList.add('neu-hinweis'); }
  });
  if (chatAuf) setTimeout(chatOeffnen, 0);
  if (eigen) {
    meineZeiten(maId).then(async ({ zeiten }) => {
      const box = view.querySelector('#stempel-box');
      if (!box) return;
      const laufend = zeiten.find((z) => z.laeuft);
      const baustellen = await baustellenFuer(maId);
      box.innerHTML = stempelKarte(laufend, baustellen, { hier: id });
      bindeStempel({ view, nutzer, maId, name, laufend, baustellen, zeiten, neu });
    }).catch(() => {});
  }
  view.querySelector('#gb-ok')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      await store.put('quittungen', quittung({ bezug: 'gefaehrdung', bezugId: id, version: b.gefaehrdung.version || 1, mitarbeiterId: maId, uid: nutzer.uid, name }));
      toast(tx('Bestätigt'), 'ok');
      renderBaustelle({ view, id, nutzer, maId, name, eigen, abmelden, fotoQueue });
    } catch (err) { e.target.disabled = false; toast(istNetzFehler(err) ? tx('Kein Netz – bitte gleich noch einmal.') : fehlerText(err), 'fehler'); }
  });
  view.querySelectorAll('[data-unterlage]').forEach((el) => el.addEventListener('click', () => {
    const d = (b.dokumente || [])[Number(el.dataset.unterlage)];
    if (d?.url) oeffneDatei(d.url);
  }));
  view.querySelectorAll('[data-check]').forEach((el) => el.addEventListener('change', async () => {
    try { await melde('check', { punktId: el.dataset.check, an: el.checked }, el.checked ? tx('Abgehakt') : tx('Haken entfernt')); } catch (err) { el.checked = !el.checked; toast(fehlerText(err), 'fehler'); }
  }));
  view.querySelectorAll('[data-erledigt]').forEach((el) => el.addEventListener('click', async () => {
    try { await melde('mangelErledigt', { mangelId: el.dataset.erledigt }, tx('Als erledigt gemeldet')); neu(); } catch (err) { toast(fehlerText(err), 'fehler'); }
  }));
  const formular = (titel, felder, art, umwandeln) => {
    const s = sheet(`<h3>${esc(titel)}</h3><form id="mf">${felder}<button class="btn block" type="submit">${esc(tx('Ans Büro senden'))}</button></form>`);
    s.querySelector('#mf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await melde(art, umwandeln(formularDaten(e.target))); neu(); } catch (err) { toast(fehlerText(err), 'fehler'); }
    });
  };
  view.querySelector('#tagebuch').addEventListener('click', () => formular(tx('Bautagebuch'), `
    <label class="feld"><span>${esc(tx('Datum'))}</span><input type="date" name="datum" value="${heuteIso()}" required></label>
    <label class="feld"><span>${esc(tx('Was wurde gemacht?'))}</span><textarea name="arbeiten" rows="4" required></textarea></label>
    <label class="feld"><span>${esc(tx('Besonderheiten (optional)'))}</span><textarea name="besonderheiten" rows="2"></textarea></label>
    <div class="reihe"><label class="feld"><span>${esc(tx('Wetter'))}</span><select name="wetter"><option value=""></option>${WETTER.map((w) => `<option value="${esc(w)}">${esc(tx(w))}</option>`).join('')}</select></label>
    <label class="feld"><span>${esc(tx('Temperatur °C'))}</span><input name="temperatur" inputmode="numeric"></label></div>`, 'tagebuch', (d) => d));
  view.querySelector('#mangel').addEventListener('click', () => formular(tx('Mangel melden'), `
    <label class="feld"><span>${esc(tx('Was ist nicht in Ordnung?'))}</span><textarea name="text" rows="3" required></textarea></label>
    <label class="feld"><span>${esc(tx('Wo? (optional)'))}</span><input name="ort" placeholder="${esc(tx('z. B. Flur EG'))}"></label>`, 'mangel', (d) => d));
  view.querySelector('#regie').addEventListener('click', async () => {
    const daten = await regieFormular({
      tx, namen: [name], material: (b.leistungen || []).map((l) => l.bezeichnung).filter(Boolean),
      kundeName: b.kunde?.ansprechpartner || b.kunde?.name || '', ort: b.kunde?.ort || '',
    });
    if (!daten) return;
    try { await melde('regie', daten, tx('Regiebericht ans Büro geschickt')); neu(); } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
  view.querySelector('#sicherheit')?.addEventListener('click', () => sicherheitSheet({ melde, neu, id }));
  view.querySelector('#fehlersuche').addEventListener('click', async () => {
    const text = await fehlersucheDialog();
    if (!text) return;
    const daten = await regieFormular({
      tx, namen: [name], material: (b.leistungen || []).map((l) => l.bezeichnung).filter(Boolean), vorgabe: { arbeiten: text },
      kundeName: b.kunde?.ansprechpartner || b.kunde?.name || '', ort: b.kunde?.ort || '',
    });
    if (!daten) return;
    try { await melde('regie', daten, tx('Regiebericht ans Büro geschickt')); neu(); } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
  view.querySelector('#notiz').addEventListener('click', () => formular(tx('Notiz ans Büro'), `
    <label class="feld"><span>${esc(tx('Notiz'))}</span><textarea name="text" rows="4" required placeholder="${esc(tx('z. B. Material fehlt, Kunde wünscht zusätzlich …'))}"></textarea></label>`, 'notiz', (d) => d));
  const mengenFelder = (ph) => `<div class="reihe"><label class="feld"><span>${esc(tx('Menge'))}</span><input name="menge" inputmode="decimal" required></label>
    <label class="feld"><span>${esc(tx('Einheit'))}</span><input name="einheit" value="Stk" list="ma-einh" required></label></div>
    <datalist id="ma-einh">${['Stk', 'm', 'Rolle', 'Pck', 'Ring'].map((x) => `<option value="${x}">`).join('')}</datalist>
    <label class="feld"><span>${esc(tx('Was?'))}</span><input name="artikel" required placeholder="${esc(ph)}"></label>`;
  const mengeDaten = (d, fn) => {
    const menge = Number(String(d.menge).replace(',', '.'));
    if (!(menge > 0)) throw new Error('Bitte eine Menge angeben.');
    return { text: fn({ menge, einheit: String(d.einheit || 'Stk').trim(), artikel: String(d.artikel || '').trim() }) };
  };
  view.querySelector('#fortschritt').addEventListener('click', () => formular(tx('Fortschritt melden'), `
    <label class="feld"><span>${esc(tx('Wie weit ist die Baustelle? (%)'))}</span><input name="prozent" type="number" min="1" max="100" inputmode="numeric" required></label>
    <label class="feld"><span>${esc(tx('Was ist fertig? (optional)'))}</span><input name="text" maxlength="300"></label>`, 'notiz', (d) => fortschrittMeldung(d, { projektName: b.titel })));
  view.querySelector('#zusatz').addEventListener('click', () => formular(tx('Zusatzarbeit melden'), `
    <label class="feld"><span>${esc(tx('Was soll zusätzlich gemacht werden?'))}</span><textarea name="text" rows="3" required placeholder="${esc(tx('z. B. 2 Steckdosen Küche'))}"></textarea></label>
    <p class="mute klein">${esc(tx('Das Büro macht daraus einen Nachtrag für den Kunden. Ein Foto dazu hilft – danach einfach „Foto aufnehmen“.'))}</p>`, 'notiz', (d) => ({ text: zusatzText(d.text), ...(sprache() !== 'de' ? { sprache: sprache() } : {}) })));
  view.querySelector('#abnahme')?.addEventListener('click', () => abnahmeSheet(b, { maengelOffen, melde, neu, checkOffen }));
  view.querySelector('#messwerte').addEventListener('click', () => messwerteSheet({ melde, neu }));
  view.querySelector('#uebergabe').addEventListener('click', () => uebergabeSheet({ melde, neu }));
  view.querySelector('#ue-gelesen')?.addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    try { await melde('notiz', { uebergabeGelesen: ue.id }, tx('Als gelesen gemeldet')); neu(); } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
  view.querySelectorAll('[data-ue-foto]').forEach((el) => el.addEventListener('click', () => oeffneDatei(ue.fotos[Number(el.dataset.ueFoto)].url)));
  view.querySelector('#material-fehlt').addEventListener('click', () => formular(tx('Material anfordern'), mengenFelder('NYM-J 3x1,5'), 'notiz', (d) => mengeDaten(d, materialText)));
  view.querySelector('#material-rest').addEventListener('click', () => formular(tx('Restmaterial melden'), `${mengenFelder('NYM-J 3x1,5')}<p class="mute klein">${esc(tx('Das Büro bucht es zurück ins Lager oder Fahrzeug.'))}</p>`, 'notiz', (d) => mengeDaten(d, restText)));
  // Pflichtfoto: Punkt merken, dann Kamera öffnen (der Tipp ist die Bedienung)
  let pflichtWahl = '';
  view.querySelectorAll('[data-pflicht]').forEach((el) => el.addEventListener('click', () => { pflichtWahl = el.dataset.pflicht; view.querySelector('#foto').click(); }));
  // Aus dem Tagesabschluss: passendes Formular öffnen
  const aktion = sessionStorage.getItem('kk-aktion');
  if (aktion?.startsWith(`${id}|`)) {
    sessionStorage.removeItem('kk-aktion');
    const was = aktion.slice(id.length + 1);
    const knopf = { tagebuch: '#tagebuch', mangel: '#mangel', material: '#material-fehlt', rest: '#material-rest', zusatz: '#zusatz' }[was];
    if (knopf) setTimeout(() => view.querySelector(knopf)?.click(), 0);
    if (was === 'foto') {
      const ziel = view.querySelector('#pflichtfotos') || view.querySelector('#foto')?.closest('label');
      ziel?.scrollIntoView({ block: 'center' });
      view.querySelector('#foto')?.closest('label')?.classList.add('puls');
    }
  }
  // Sprachbefehl „Foto“ von einer anderen Seite: Knopf hervorheben (die Kamera öffnet nur ein Tipp)
  if (sessionStorage.getItem('kk-foto-auf') === id) {
    sessionStorage.removeItem('kk-foto-auf');
    const knopf = view.querySelector('#foto')?.closest('label');
    if (knopf) { knopf.classList.add('puls'); knopf.scrollIntoView({ block: 'center' }); toast(tx('Tippe auf „Foto aufnehmen“')); }
  }
  view.querySelector('#foto').addEventListener('change', async (e) => {
    const datei = e.target.files?.[0];
    e.target.value = '';
    const pflichtId = pflichtWahl;
    pflichtWahl = '';
    if (!datei) return;
    // Optional markieren (Pfeil, Kreis, Text …), bevor es ans Büro geht
    const groesse = dateien.inline ? { maxSeite: 1024, qualitaet: 0.6 } : { maxSeite: 2000, qualitaet: 0.82 };
    const markiert = await markiereFoto(datei, { titel: tx('Foto markieren (optional)'), ohne: tx('Ohne Markierung senden'), fertig: tx('Senden'), ...groesse }).catch(() => 'ohne');
    if (!markiert) return;
    const f = markiert === 'ohne' ? datei : markiert.blob;
    let vormerken = null;
    try {
      const blob = await bildAlsBlob(f, dateien.inline ? { maxSeite: 1024, qualitaet: 0.6 } : { maxSeite: 2000, qualitaet: 0.82 });
      const dateiId = uid();
      const dateiname = `Baustelle ${new Date().toISOString().slice(0, 16).replace('T', ' ')}.jpg`;
      // Ohne Netz: Foto auf dem Gerät ablegen und später hochladen
      vormerken = fotoQueue && !dateien.inline ? async () => {
        const vorlage = { id: uid(), projektId: id, mitarbeiterId: maId, uid: nutzer.uid, name, art: 'foto', daten: { name: dateiname, mime: 'image/jpeg', groesse: blob.size, ...(pflichtId ? { pflicht: pflichtId } : {}) }, am: new Date().toISOString() };
        await fotoQueue.vormerken({ dateiId, name: dateiname, blob, mime: 'image/jpeg', meldung: vorlage });
        toast(tx('Kein Netz – das Foto ist auf dem Gerät gespeichert und wird hochgeladen, sobald wieder Netz da ist.'), 'ok');
        neu();
      } : null;
      if (vormerken && !online()) { await vormerken(); return; }
      toast(tx('Foto wird hochgeladen …'));
      const { pfad, url } = await dateien.hochladen(dateiId, dateiname, blob, 'image/jpeg');
      await melde('foto', { url, pfad, name: dateiname, mime: 'image/jpeg', groesse: blob.size, ...(pflichtId ? { pflicht: pflichtId } : {}) }, tx('Foto ans Büro geschickt'));
      neu();
    } catch (err) {
      if (vormerken && istNetzFehler(err)) { try { await vormerken(); return; } catch (e2) { err = e2; } }
      toast(fehlerText(err, 'Foto fehlgeschlagen'), 'fehler');
    } finally { e.target.value = ''; }
  });
}

/** Bauzeitenplan des Büros: was läuft, was kommt (eigene Vorgänge mit 👷). */
/** Kamera öffnen und einen Stempel-QR-Code lesen; springt dann auf #/stempel/… */
function qrScanSheet() {
  const s = sheet(`<h3>📷 ${esc(tx('QR an der Baustelle scannen'))}</h3>
    <div class="scan-bild"><video id="qr-video" playsinline muted></video><div class="scan-rahmen"></div></div>
    <p class="mute klein" id="qr-info">${esc(tx('Kamera auf den Aushang an der Baustelle richten.'))}</p>`);
  starteScanner(s.querySelector('#qr-video'), (code) => {
    const z = stempelQrLesen(code);
    if (!z) { s.querySelector('#qr-info').textContent = tx('Das ist kein QR-Code zum Stempeln.'); return; }
    schliesseSheet();
    location.hash = `#/stempel/${encodeURIComponent(z.projektId)}/${encodeURIComponent(z.qr)}`;
  }).catch((err) => { s.querySelector('#qr-info').textContent = fehlerText(err, 'Kamera nicht verfügbar'); });
}

/**
 * QR-Aushang gescannt: Arbeit auf dieser Baustelle beginnen bzw. beenden.
 * Läuft die Zeit auf einer anderen Baustelle, erst nachfragen.
 */
async function renderStempelQr({ view, nutzer, maId, name, eigen, abmelden, fotoQueue, id, qr }) {
  const weiter = () => { history.replaceState(null, '', `#/b/${encodeURIComponent(id)}`); return renderBaustelle({ view, nutzer, maId, name, eigen, abmelden, fotoQueue, id }); };
  const meldeSeite = (symbol, titel, text) => {
    view.innerHTML = `${kopfzeile(name)}<div class="leer"><div class="leer-icon">${symbol}</div><h1 class="h1">${esc(titel)}</h1>${text ? `<p class="mute">${esc(text)}</p>` : ''}<a class="btn" href="#/">${esc(tx('Meine Baustellen'))}</a></div>`;
    view.querySelector('#abmelden')?.addEventListener('click', abmelden);
  };
  let b;
  try { b = await store.get('baustellen', id); } catch { b = null; }
  if (!b || !(b.mitarbeiterIds || []).includes(maId)) { meldeSeite('🚫', tx('Diese Baustelle ist dir nicht (mehr) zugeteilt.'), ''); return; }
  if (!b.qr || b.qr !== qr) { meldeSeite('⚠', tx('Dieser QR-Code gilt nicht mehr'), tx('Bitte im Büro einen neuen Aushang anfordern oder über die App stempeln.')); return; }
  const { zeiten } = await meineZeiten(maId);
  const laufend = zeiten.find((z) => z.laeuft);
  const ort = b.ortung ? await holeStandort() : null;
  if (laufend && laufend.projektId === id) {
    const lauf = laufMinuten(laufend);
    const s = sheet(`<h3>■ ${esc(tx('Arbeit beenden'))}</h3>
      <p class="mute" style="margin-top:-8px">${esc(b.titel)} · ${esc(tx('Seit {zeit} Uhr: {dauer}', { zeit: laufend.startzeit, dauer: std(lauf) }))}</p>
      <form id="sf">
        <label class="feld"><span>${esc(tx('Pause (Minuten)'))}</span><input name="pauseMinuten" inputmode="numeric" value="${mindestPause(lauf)}"></label>
        <button class="btn gefahr block" type="submit">■ ${esc(tx('Beenden'))}</button>
      </form>`);
    s.querySelector('#sf').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const fertig = stempelStopp(laufend, { pauseMinuten: formularDaten(ev.target).pauseMinuten, ort });
        if (fertig) { await store.put('zeiten', fertig); budgetZeitMelden(fertig.projektId, fertig.dauerMinuten); toast(tx('Gespeichert: {dauer}', { dauer: std(fertig.dauerMinuten) }), 'ok'); } else await store.remove('zeiten', laufend.id);
        schliesseSheet();
        weiter();
      } catch (err) { toast(fehlerText(err), 'fehler'); }
    });
    await weiter();
    return;
  }
  if (laufend) {
    const andere = (await baustellenFuer(maId)).find((x) => x.id === laufend.projektId);
    const ok = await bestaetigen(tx('Deine Zeit läuft noch seit {zeit} Uhr auf „{titel}“. Dort beenden und hier beginnen?', { zeit: laufend.startzeit, titel: andere?.titel || tx('Werkstatt / Büro / Sonstiges') }), { ja: tx('Wechseln'), nein: tx('Abbrechen'), gefahr: false });
    if (!ok) { await weiter(); return; }
    const fertig = stempelStopp(laufend, { pauseMinuten: mindestPause(laufMinuten(laufend)), ort });
    if (fertig) { await store.put('zeiten', fertig); budgetZeitMelden(fertig.projektId, fertig.dauerMinuten); } else await store.remove('zeiten', laufend.id);
    zeiten.splice(zeiten.indexOf(laufend), 1);
  }
  try {
    await store.put('zeiten', stempelStart({ id: uid(), mitarbeiterId: maId, projektId: id, taetigkeit: '', uid: nutzer.uid, laufend: zeiten.filter((z) => z.laeuft), ort }));
    toast(`✓ ${tx('Arbeitszeit läuft')} · ${b.titel}`, 'ok');
  } catch (err) { toast(fehlerText(err), 'fehler'); }
  await weiter();
}

/** „Ich bin unterwegs“: Nachricht an den Kunden mit voraussichtlicher Ankunft (WhatsApp/SMS vom eigenen Handy). */
async function unterwegsSheet(b, name) {
  const k = b.kunde || {};
  const nummer = k.mobil || k.telefon;
  const wa = whatsappNummer(nummer);
  let minuten = 20;
  let geschaetzt = null;
  const s = sheet(`<h3>🚐 ${esc(tx('Ich bin unterwegs'))}</h3>
    <p class="mute klein" style="margin-top:-8px">${esc(tx('Nachricht an den Kunden mit voraussichtlicher Ankunft. Gesendet wird von deinem Handy.'))}</p>
    <div class="label"><span>${esc(tx('Ankunft in'))}</span><span id="uw-schaetz" class="mute klein">${esc(tx('Standort wird ermittelt …'))}</span></div>
    <div class="chip-reihe" id="uw-min">${[10, 20, 30, 45, 60].map((m) => `<button type="button" class="chip" data-min="${m}">${m} min</button>`).join('')}</div>
    <label class="feld" style="margin-top:10px"><span>${esc(tx('Nachricht'))}</span><textarea id="uw-text" rows="5"></textarea></label>
    <div style="display:grid;gap:8px">
      ${wa ? `<button type="button" class="btn block" id="uw-wa">💬 WhatsApp</button>` : ''}
      <a class="btn ${wa ? 'sekundaer' : ''} block" id="uw-sms" href="#">📱 SMS</a>
    </div>`);
  const textFeld = s.querySelector('#uw-text');
  const setze = (m) => {
    minuten = m;
    textFeld.value = unterwegsText({ ansprechpartner: k.ansprechpartner, kundeName: k.name, monteur: name, firma: b.firma, ankunft: ankunftUm(new Date(), m) });
    s.querySelectorAll('[data-min]').forEach((c) => c.classList.toggle('aktiv', Number(c.dataset.min) === m));
  };
  setze(minuten);
  s.querySelectorAll('[data-min]').forEach((c) => c.addEventListener('click', () => setze(Number(c.dataset.min))));
  s.querySelector('#uw-sms').addEventListener('click', (e) => { e.currentTarget.href = `sms:${telefonRoh(nummer)}?&body=${encodeURIComponent(textFeld.value)}`; });
  s.querySelector('#uw-wa')?.addEventListener('click', () => window.open(`https://wa.me/${wa}?text=${encodeURIComponent(textFeld.value)}`, '_blank', 'noopener'));
  if (b.geo) {
    const ort = await holeStandort({ timeout: 8000 });
    const f = ort && !ort.fehlt ? fahrtSchaetzen(ort, b.geo) : null;
    const el = s.querySelector('#uw-schaetz');
    if (!el?.isConnected) return;
    if (f) {
      geschaetzt = Math.max(5, Math.round(f.minuten / 5) * 5);
      el.textContent = tx('ca. {min} min ({km} km)', { min: geschaetzt, km: String(f.km).replace('.', ',') });
      if (!s.querySelector(`[data-min="${geschaetzt}"]`)) {
        const c = Object.assign(document.createElement('button'), { type: 'button', className: 'chip', textContent: `${geschaetzt} min` });
        c.dataset.min = geschaetzt;
        c.addEventListener('click', () => setze(geschaetzt));
        s.querySelector('#uw-min').prepend(c);
      }
      setze(geschaetzt);
    } else el.textContent = '';
  } else s.querySelector('#uw-schaetz').textContent = '';
}

function ablaufHtml(b, maId, heute = heuteIso()) {
  const liste = (b.ablauf || []).filter((v) => !v.erledigt && v.bis >= heute);
  if (!liste.length) return '';
  const kurz = (iso) => formatDatum(iso).slice(0, 6);
  return `<h2 class="h2">${esc(tx('Bauablauf'))} <small>${liste.length}</small></h2>
    <div class="karte">${liste.slice(0, 12).map((v) => {
      const laeuft = v.von <= heute;
      const ich = (v.mitarbeiterIds || []).includes(maId);
      return `<div class="zeile ablauf-zeile ${laeuft ? 'laeuft' : ''}"><span class="zeile-main"><span class="zeile-titel">${ich ? '👷 ' : ''}${esc(v.name)}</span>
        <span class="zeile-sub">${esc([v.von === v.bis ? kurz(v.von) : `${kurz(v.von)} – ${kurz(v.bis)}`, v.gewerk, laeuft ? tx('läuft gerade') : ''].filter(Boolean).join(' · '))}</span></span></div>`;
    }).join('')}</div>`;
}

function meldungKurz(m, b) {
  const d = m.daten || {};
  if (m.art === 'tagebuch') return `${formatDatum(d.datum)}: ${d.arbeiten}`;
  if (m.art === 'mangel' || m.art === 'notiz') return d.text;
  if (m.art === 'mangelErledigt') return (b.maengel || []).find((x) => x.id === d.mangelId)?.text || tx('Mangel');
  if (m.art === 'check') return `${(b.checkliste || []).find((c) => c.id === d.punktId)?.text || [...(b.raumbuch || []), ...(b.altbau || [])].flatMap((r) => r.punkte.map((pt) => ({ ...pt, text: `${r.name}: ${pt.text}` }))).find((pt) => pt.id === d.punktId)?.text || ((b.packliste || []).find((pt) => pt.id === d.punktId) ? `🧰 ${b.packliste.find((pt) => pt.id === d.punktId).text}` : '') || ((b.anleitung || []).flatMap((t) => t.phasen.flatMap((ph) => ph.punkte)).find((pt) => pt.id === d.punktId) ? `📋 ${(b.anleitung || []).flatMap((t) => t.phasen.flatMap((ph) => ph.punkte)).find((pt) => pt.id === d.punktId).text}` : '') || d.punktId}: ${d.an ? tx('erledigt') : tx('offen')}`;
  if (m.art === 'foto') return d.name;
  if (m.art === 'regie') return `${formatDatum(d.datum)}: ${zahl(regieStunden(d))} ${tx('Std.')}${(d.material || []).length ? ` · ${tx('{n} Material', { n: d.material.length })}` : ''} ✍`;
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
    <span class="zeile-main"><span class="zeile-titel">${esc(tx('Fahrtenbuch'))}</span><span class="zeile-sub">${esc(fahrzeuge.map((f) => f.name).join(', '))} · ${esc(tx('Fahrt eintragen'))}</span></span><span class="pfeil">›</span></a>`;
}

// ---------------------------------------------------------------------------
// Urlaub: Resturlaub sehen, beantragen, offene Anträge zurückziehen
// ---------------------------------------------------------------------------
const tageTxt = (n) => tx(Math.abs(n) === 1 ? '{n} Tag' : '{n} Tage', { n: zahl(Math.round(n * 10) / 10) });
const ANTRAG_MARKE = { offen: ['grau', 'Offen'], genehmigt: ['ok', 'Genehmigt'], abgelehnt: ['rot', 'Abgelehnt'], zurueckgezogen: ['grau', 'Zurückgezogen'] };
const zeitraum = (a) => `${zeitraumText(a, formatDatum)}${a.halb ? ` (${tx('halber Tag')})` : ''}`;

async function renderUrlaub({ view, nutzer, maId, name, eigen, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('urlaub')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const jahr = Number(heute.slice(0, 4));
  const [staende, antraege] = await Promise.all([
    store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).catch(() => []),
    store.abfrage('urlaubsantraege', 'mitarbeiterId', '==', maId).then((l) => l.filter((a) => !a._geloescht)).catch(() => []),
  ]);
  const stand = staende[0] || null;
  const neu = () => renderUrlaub({ view, nutzer, maId, name, eigen, abmelden });
  const nurUrlaub = antraege.filter((a) => !istKrankmeldung(a));
  // nächstes Jahr zeigen, sobald es dafür etwas gibt (oder ab Oktober)
  const jahre = [jahr];
  const naechstes = String(jahr + 1);
  if (heute.slice(5, 7) >= '10' || stand?.uebertrag?.[naechstes] !== undefined || [...antraege, ...(stand?.urlaub || [])].some((a) => a.bis >= `${naechstes}-01-01` && a.status !== 'zurueckgezogen' && a.status !== 'abgelehnt')) jahre.push(jahr + 1);
  const karte = (j) => {
    const k = kontoAusSpiegel(stand, j, { heute, antraege: nurUrlaub });
    const teile = [
      [tx('Anspruch'), k.anspruch], [tx('Übertrag aus {jahr}', { jahr: j - 1 }), k.uebertrag], [tx('genommen'), k.genommen],
      [tx('geplant'), k.geplant], [tx('beantragt'), k.beantragt],
    ].filter(([, n], i) => i === 0 || n);
    return `<div class="kachel"><b class="${k.frei < 0 ? 'rot' : ''}">${esc(tageTxt(k.frei))}</b><span class="kachel-sub">${esc(tx('noch frei {jahr}', { jahr: j }))}</span>
      <span class="kachel-sub">${teile.map(([l, n]) => `${esc(l)}: ${esc(zahl(n))}`).join(' · ')}</span></div>`;
  };
  const liste = [...antraege].sort((a, b) => b.von.localeCompare(a.von)).slice(0, 30);
  const ausAntrag = new Set(antraege.map((a) => a.id));
  const vomBuero = (stand?.urlaub || []).filter((u) => u.bis >= heute && !ausAntrag.has(u.id));
  view.innerHTML = `${kopfzeile(name)}${reiter('urlaub')}
    <h1 class="h1">🌴 ${esc(tx('Mein Urlaub'))}</h1>
    ${stand ? `<div class="kacheln">${jahre.map(karte).join('')}</div>` : `<p class="hinweis-band">${esc(tx('Das Büro hat deinen Urlaubsanspruch noch nicht eingetragen. Beantragen kannst du trotzdem.'))}</p>`}
    <div class="reihe" style="margin-top:12px"><button type="button" class="btn" id="urlaub-neu">＋ ${esc(tx('Urlaub beantragen'))}</button><button type="button" class="btn sekundaer" id="krank-neu">🤒 ${esc(tx('Krank melden'))}</button></div>
    ${liste.length ? `<h2 class="h2">${esc(tx('Meine Anträge'))}</h2><div class="karte">${liste.map((a) => {
      const krank = istKrankmeldung(a);
      const [farbe, text] = krank ? (a.status === 'genehmigt' ? ['ok', 'Zur Kenntnis genommen'] : ['warn', 'Gemeldet']) : ANTRAG_MARKE[a.status] || ANTRAG_MARKE.offen;
      return `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${krank ? `🤒 ${esc(tx('Krank'))}: ` : ''}${esc(zeitraum(a))}</span>
        <span class="zeile-sub">${esc([krank ? '' : tageTxt(a.tage), krank ? krankHinweis(a) : a.notiz, a.antwort ? `${tx('Büro')}: ${a.antwort}` : ''].filter(Boolean).join(' · '))}${istAusstehend(a) ? ` · ${esc(tx('wird gesendet'))}` : ''}</span></span>
        <span class="marke ${farbe}">${esc(tx(text))}</span>${a.status === 'offen' && !krank && !istAusstehend(a) ? `<button type="button" class="btn klein sekundaer" data-zurueck="${esc(a.id)}">${esc(tx('Zurückziehen'))}</button>` : ''}</div>`;
    }).join('')}</div>` : ''}
    ${vomBuero.length ? `<h2 class="h2">${esc(tx('Vom Büro eingetragen'))}</h2><div class="karte">${vomBuero.map((u) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(zeitraum(u))}</span></span><span class="marke ok">${esc(tx('Genehmigt'))}</span></div>`).join('')}</div>` : ''}
    <p class="mute klein">${esc(tx('Gezählt werden nur Arbeitstage, Wochenenden und Feiertage nicht. Krankheit trägt weiter das Büro ein.'))} ${esc(tx('Krankmeldungen zählen nicht als Urlaub.'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelector('#urlaub-neu').addEventListener('click', () => urlaubFormular({ stand, antraege: nurUrlaub, maId, name, nutzer, fertig: neu }));
  view.querySelector('#krank-neu').addEventListener('click', () => krankSheet({ maId, name, nutzer, stand, antraege, fertig: neu }));
  view.querySelectorAll('[data-zurueck]').forEach((b) => b.addEventListener('click', async () => {
    const a = antraege.find((x) => x.id === b.dataset.zurueck);
    if (!a || !(await bestaetigen(tx('Antrag für {zeitraum} zurückziehen?', { zeitraum: zeitraum(a) }), { ja: tx('Zurückziehen'), nein: tx('Abbrechen') }))) return;
    try {
      await store.put('urlaubsantraege', zieheZurueck(a));
      toast(tx('Antrag zurückgezogen'), 'ok');
    } catch (err) { toast(istNetzFehler(err) ? tx('Kein Netz – bitte gleich noch einmal.') : fehlerText(err), 'fehler'); }
    neu();
  }));
}

function urlaubFormular({ stand, antraege, maId, name, nutzer, fertig }) {
  const heute = heuteIso();
  const s = sheet(`<h3>🌴 ${esc(tx('Urlaub beantragen'))}</h3>
    <form id="uf">
      <div class="reihe">
        <label class="feld"><span>${esc(tx('Von'))}</span><input name="von" type="date" min="${heute}" required></label>
        <label class="feld"><span>${esc(tx('Bis'))}</span><input name="bis" type="date" min="${heute}"></label>
      </div>
      <label class="check"><input type="checkbox" name="halb"> <span>${esc(tx('Halber Tag (nur bei einem Tag)'))}</span></label>
      <label class="feld"><span>${esc(tx('Bemerkung (optional)'))}</span><input name="notiz" maxlength="300" placeholder="${esc(tx('z. B. Familienfeier'))}"></label>
      <p class="mute" id="uf-tage" aria-live="polite"></p>
      <button class="btn block" type="submit">${esc(tx('Antrag senden'))}</button>
    </form>`);
  const form = s.querySelector('#uf');
  const zeige = () => {
    const von = form.von.value;
    const bis = form.bis.value || von;
    if (form.bis.value && form.bis.value < von) form.bis.value = von;
    const n = von ? urlaubstageIm({ von, bis: bis < von ? von : bis, halb: form.halb.checked && von === bis }, { tageProWoche: stand?.arbeitstage, land: stand?.land }) : 0;
    s.querySelector('#uf-tage').textContent = von ? tx('= {tage} Arbeitstage', { tage: zahl(n) }) : '';
  };
  form.addEventListener('input', zeige);
  form.von.addEventListener('change', () => { if (!form.bis.value || form.bis.value < form.von.value) form.bis.value = form.von.value; zeige(); });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const d = formularDaten(form);
      const a = urlaubsantrag({ ...d, halb: form.halb.checked }, { id: uid(), mitarbeiterId: maId, uid: nutzer.uid, name, stand, bisher: antraege, heute });
      const geschrieben = store.put('urlaubsantraege', a);
      if (online()) await geschrieben;
      else geschrieben.catch((err) => toast(fehlerText(err), 'fehler'));
      pushMelde('meldung', { titel: '🌴 Urlaubsantrag', text: `${name}: ${zeitraumText(a, formatDatum)}${a.halb ? ' (halber Tag)' : ''} · ${String(a.tage).replace('.', ',')} ${a.tage === 1 ? 'Tag' : 'Tage'}`, url: `#/mitarbeiter/${encodeURIComponent(maId)}` });
      schliesseSheet();
      toast(`${tx('Urlaubsantrag gesendet')}${online() ? '' : ` (${tx('wird gesendet, sobald Netz da ist')})`}`, 'ok');
      fertig();
    } catch (err) { toast(istNetzFehler(err) ? tx('Kein Netz – bitte gleich noch einmal.') : fehlerText(err), 'fehler'); }
  });
}

/** Krankmeldung: ein Tipp, Zeitraum optional, keine Diagnose, keine AU (eAU). */
async function krankSheet({ maId, name, nutzer, stand = null, antraege = null, fertig }) {
  const heute = heuteIso();
  const s = sheet(`<h3>🤒 ${esc(tx('Krank melden'))}</h3>
    <form id="kf">
      <div class="reihe">
        <label class="feld"><span>${esc(tx('Ab'))}</span><input name="von" type="date" value="${heute}" min="${plusTageIso(heute, -3)}" max="${plusTageIso(heute, 1)}" required></label>
        <label class="feld"><span>${esc(tx('Voraussichtlich bis'))}</span><input name="bis" type="date" value="${heute}" min="${plusTageIso(heute, -3)}"></label>
      </div>
      <label class="feld"><span>${esc(tx('Hinweis ans Büro (optional)'))}</span><input name="hinweis" maxlength="200" placeholder="${esc(tx('z. B. Arzttermin morgen, melde mich dann'))}"></label>
      <p class="mute klein">${esc(tx('Bitte keine Diagnose angeben. Ein Foto der AU ist nicht nötig: Das Büro ruft die Arbeitsunfähigkeit (eAU) bei deiner Krankenkasse ab. Geh bei Bedarf zum Arzt.'))}</p>
      <button class="btn block" type="submit">${esc(tx('Krankmeldung senden'))}</button>
    </form>`);
  const form = s.querySelector('#kf');
  form.von.addEventListener('change', () => { if (!form.bis.value || form.bis.value < form.von.value) form.bis.value = form.von.value; });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const knopf = form.querySelector('button[type=submit]');
    knopf.disabled = true;
    try {
      const st = stand ?? (await store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).catch(() => []))[0] ?? null;
      const bisher = antraege ?? (await store.abfrage('urlaubsantraege', 'mitarbeiterId', '==', maId).catch(() => [])).filter((a) => !a._geloescht);
      const k = krankmeldung(formularDaten(form), { id: uid(), mitarbeiterId: maId, uid: nutzer.uid, name, stand: st, bisher, heute });
      const geschrieben = store.put('urlaubsantraege', k);
      if (online()) await geschrieben;
      else geschrieben.catch((err) => toast(fehlerText(err), 'fehler'));
      pushMelde('meldung', { titel: `🤒 ${name}: Krankmeldung`, text: `${zeitraumText(k, formatDatum)}`, url: '#/team' });
      schliesseSheet();
      toast(`${tx('Krankmeldung gesendet – gute Besserung!')}${online() ? '' : ` (${tx('wird gesendet, sobald Netz da ist')})`}`, 'ok');
      fertig?.();
    } catch (err) {
      knopf.disabled = false;
      toast(istNetzFehler(err) ? tx('Kein Netz – bitte gleich noch einmal.') : fehlerText(err), 'fehler');
    }
  });
}

/** Messwerte je Stromkreis erfassen (offline möglich, geht als Meldung ans Büro). */
function messwerteSheet({ melde, neu }) {
  const zeile = (i, d = {}) => `<fieldset class="karte mw-sk" data-sk="${i}">
    <div class="reihe"><label class="feld mw-nr"><span>${esc(tx('Nr.'))}</span><input name="nr" value="${esc(d.nr || `F${i + 1}`)}" maxlength="12"></label>
      <label class="feld"><span>${esc(tx('Stromkreis'))}</span><input name="bezeichnung" maxlength="80" placeholder="${esc(tx('z. B. Küche Steckdosen'))}" value="${esc(d.bezeichnung || '')}"></label></div>
    <div class="reihe"><label class="feld"><span>${esc(tx('Schutzorgan'))}</span><select name="schutz">${SCHUTZ.map((x) => `<option ${x === (d.schutz || 'B') ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label class="feld"><span>In (A)</span><input name="in" inputmode="decimal" value="${esc(d.in || '16')}"></label>
      <label class="feld"><span>RCD IΔn (mA)</span><input name="rcd" inputmode="decimal" value="${esc(d.rcd ?? '30')}" placeholder="${esc(tx('leer = ohne'))}"></label></div>
    <div class="reihe"><label class="feld"><span>Riso (MΩ)</span><input name="riso" inputmode="decimal"></label>
      <label class="feld"><span>Zs (Ω)</span><input name="zs" inputmode="decimal"></label></div>
    <div class="reihe"><label class="feld"><span>${esc(tx('RCD Zeit'))} (ms)</span><input name="ta" inputmode="decimal"></label>
      <label class="feld"><span>${esc(tx('RCD Strom'))} (mA)</span><input name="ia" inputmode="decimal"></label></div>
    <p class="mw-bewertung klein" aria-live="polite"></p>
  </fieldset>`;
  const s = sheet(`<h3>📏 ${esc(tx('Messwerte'))}</h3>
    <form id="mwf"><div id="mw-liste">${zeile(0)}</div>
      <button type="button" class="btn sekundaer block" id="mw-plus">＋ ${esc(tx('Stromkreis'))}</button>
      <label class="feld" style="margin-top:10px"><span>${esc(tx('Messgerät (optional)'))}</span><input name="geraet" maxlength="80"></label>
      <p class="mute klein">${esc(tx('Rot = über dem üblichen Grenzwert. Das Büro übernimmt die Werte ins Prüfprotokoll; das Urteil trifft die prüfende Elektrofachkraft.'))}</p>
      <button class="btn block" type="submit">${esc(tx('Ans Büro senden'))}</button></form>`);
  const liste = s.querySelector('#mw-liste');
  const lies = (fs) => Object.fromEntries([...fs.querySelectorAll('input,select')].map((el) => [el.name, el.value]));
  const bewerte = (fs) => {
    const sk = messStromkreis(lies(fs));
    const b = ['riso', 'zs', 'ta', 'ia'].some((k) => sk[k] !== '') ? messBewertung(sk) : null;
    const el = fs.querySelector('.mw-bewertung');
    fs.classList.toggle('mw-mangel', b?.status === 'mangel');
    el.className = `mw-bewertung klein ${b?.status === 'mangel' ? 'rot' : 'ok'}`;
    el.textContent = !b ? '' : b.status === 'mangel' ? `⚠ ${b.maengel.join(' · ')}` : `✓ ${tx('im Grenzwert')}${b.hinweise.length ? ` · ${b.hinweise.join(' · ')}` : ''}`;
  };
  liste.addEventListener('input', (e) => { const fs = e.target.closest('.mw-sk'); if (fs) bewerte(fs); });
  s.querySelector('#mw-plus').addEventListener('click', () => {
    const n = liste.querySelectorAll('.mw-sk').length;
    if (n >= MAX_STROMKREISE) return;
    const vorher = lies(liste.lastElementChild);
    liste.insertAdjacentHTML('beforeend', zeile(n, { schutz: vorher.schutz, in: vorher.in, rcd: vorher.rcd }));
    liste.lastElementChild.querySelector('[name=bezeichnung]').focus();
  });
  s.querySelector('#mwf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const stromkreise = [...liste.querySelectorAll('.mw-sk')].map(lies);
      await melde('notiz', { messung: { stromkreise, geraet: e.target.geraet.value, datum: heuteIso() } }, tx('Messwerte ans Büro geschickt'));
      neu();
    } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
}

/** Schichtübergabe: Stand, offene Punkte, wo liegt was, bis zu 3 Fotos. */
function uebergabeSheet({ melde, neu }) {
  const s = sheet(`<h3>🤝 ${esc(tx('Übergabe an den nächsten Kollegen'))}</h3>
    <form id="uef">
      <label class="feld"><span>${esc(tx('Stand'))}</span><textarea name="stand" rows="3" placeholder="${esc(tx('z. B. Bad fertig verdrahtet, Küche halb'))}"></textarea></label>
      <label class="feld"><span>${esc(tx('Offene Punkte (eine Zeile je Punkt)'))}</span><textarea name="offen" rows="3"></textarea></label>
      <label class="feld"><span>${esc(tx('Wo liegt was?'))}</span><input name="wo" maxlength="600" placeholder="${esc(tx('z. B. Schlüssel beim Nachbarn, Material im Keller'))}"></label>
      <label class="feld"><span>${esc(tx('Fotos (optional, bis zu 3)'))}</span><input type="file" name="fotos" accept="image/*" multiple></label>
      <button class="btn block" type="submit">${esc(tx('Übergabe senden'))}</button>
    </form>`);
  s.querySelector('#uef').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const knopf = f.querySelector('button[type=submit]');
    knopf.disabled = true;
    try {
      const fotos = [];
      const dateienListe = [...(f.fotos.files || [])].slice(0, 3);
      if (dateienListe.length && !online()) toast(tx('Ohne Netz gehen die Fotos nicht mit – die Übergabe wird ohne Fotos gesendet.'));
      else {
        for (const d of dateienListe) {
          const blob = await bildAlsBlob(d, dateien.inline ? { maxSeite: 900, qualitaet: 0.55 } : { maxSeite: 1600, qualitaet: 0.8 });
          const dateiId = uid();
          const { pfad, url } = await dateien.hochladen(dateiId, `Übergabe ${heuteIso()}.jpg`, blob, 'image/jpeg');
          fotos.push({ url, pfad });
        }
      }
      const offen = String(f.offen.value || '').split('\n');
      await melde('notiz', { uebergabe: { stand: f.stand.value, offen, wo: f.wo.value, fotos }, ...(sprache() !== 'de' ? { sprache: sprache() } : {}) }, tx('Übergabe gesendet'));
      neu();
    } catch (err) { knopf.disabled = false; toast(fehlerText(err), 'fehler'); }
  });
}

/** Mein Werkzeug: was ist bei mir (Prüffrist), Gerät per Scan nehmen oder zurückgeben. */
async function renderWerkzeug({ view, nutzer, maId, name, eigen, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const [staende, baustellen, meldungen] = await Promise.all([
    store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).catch(() => []),
    baustellenFuer(maId),
    store.abfrage('meldungen', 'mitarbeiterId', '==', maId).catch(() => []),
  ]);
  const stand = staende[0] || {};
  const beiMir = stand.werkzeug || [];
  const gesperrt = new Set(stand.gesperrt || []);
  const unterwegs = meldungen.filter((m) => m.daten?.werkzeug).sort((a, b) => String(b.am).localeCompare(String(a.am))).slice(0, 10);
  const neu = () => renderWerkzeug({ view, nutzer, maId, name, eigen, abmelden });
  const fristText = (w) => (!w.pruefung ? '' : w.pruefung < heute ? `⚠ ${tx('Prüfung abgelaufen am {datum}', { datum: formatDatum(w.pruefung) })}` : tx('Prüfung bis {datum}', { datum: formatDatum(w.pruefung) }));
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🧰 ${esc(tx('Mein Werkzeug'))}</h1>
    ${baustellen.length ? `<button type="button" class="btn block" id="wz-scan">📷 ${esc(tx('Gerät scannen'))}</button>` : `<p class="hinweis-band">${esc(tx('Zum Scannen brauchst du eine zugeteilte Baustelle.'))}</p>`}
    <h2 class="h2">${esc(tx('Bei dir'))} <small>${beiMir.length || ''}</small></h2>
    ${beiMir.length ? `<div class="karte">${beiMir.map((w) => `<div class="zeile ${w.pruefung && w.pruefung < heute ? 'wz-abgelaufen' : ''}"><span class="zeile-main"><span class="zeile-titel">${esc(w.name)}${w.nr ? ` <small class="mute">${esc(w.nr)}</small>` : ''}</span>
      <span class="zeile-sub ${w.pruefung && w.pruefung < heute ? 'rot' : ''}">${esc([w.seit ? tx('seit {datum}', { datum: formatDatum(w.seit) }) : '', fristText(w)].filter(Boolean).join(' · '))}</span></span>
      ${baustellen.length ? `<button type="button" class="btn klein sekundaer" data-zurueck="${esc(w.id)}">${esc(tx('Zurückgeben'))}</button>` : ''}</div>`).join('')}</div>`
      : `<p class="mute">${esc(tx('Laut Büro hast du gerade kein Gerät.'))}</p>`}
    ${unterwegs.length ? `<h2 class="h2">${esc(tx('Gemeldet'))}</h2><div class="karte">${unterwegs.map((m) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(m.daten.text)}</span><span class="zeile-sub">${esc(formatDatum(String(m.am).slice(0, 10)))}${istAusstehend(m) ? ` · ${esc(tx('wird gesendet'))}` : ''}</span></span></div>`).join('')}</div>` : ''}
    <p class="mute klein">${esc(tx('Das Büro bucht deine Meldung ins Lager. Geräte mit abgelaufener Prüffrist sind gesperrt – bitte nicht benutzen und ins Büro bringen.'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const projektFuer = () => {
    const mitTermin = baustellen.map((b) => ({ b, t: naechsterTermin(b, heute) })).filter((x) => x.t).sort((x, y) => `${x.t.datum}${x.t.von}`.localeCompare(`${y.t.datum}${y.t.von}`));
    return (mitTermin[0]?.b || baustellen[0]).id;
  };
  const sende = async (id, aktion, wzName = '') => {
    const m = meldung({ id: uid(), projektId: projektFuer(), mitarbeiterId: maId, uid: nutzer.uid, name, art: 'notiz', daten: { werkzeug: { id, aktion, name: wzName } } });
    await store.put('meldungen', m);
    pushMelde('meldung', meldungPush(m, { text: m.daten.text }));
    toast(online() ? tx('Ans Büro gemeldet') : tx('{text} – wird gesendet, sobald wieder Netz da ist', { text: tx('Gespeichert') }), 'ok');
  };
  view.querySelectorAll('[data-zurueck]').forEach((b) => b.addEventListener('click', async () => {
    const w = beiMir.find((x) => x.id === b.dataset.zurueck);
    try { await sende(w.id, 'zurueck', w.name); neu(); } catch (err) { toast(fehlerText(err), 'fehler'); }
  }));
  view.querySelector('#wz-scan')?.addEventListener('click', () => {
    const s = sheet(`<h3>📷 ${esc(tx('Gerät scannen'))}</h3>
      ${kameraMoeglich() ? '<div class="scan-bild"><video id="wz-video" playsinline muted></video><div class="scan-rahmen"></div></div>' : ''}
      <p class="mute klein" id="wz-info">${esc(tx('Kamera auf das Etikett am Gerät richten.'))}</p>
      <form id="wz-hand" class="reihe"><label class="feld"><span>${esc(tx('Code von Hand'))}</span><input name="code" placeholder="BKI:inv:…"></label><button class="btn sekundaer" type="submit">OK</button></form>
      <div id="wz-wahl"></div>`);
    const gefunden = (roh) => {
      const id = werkzeugIdAusCode(roh);
      const info = s.querySelector('#wz-info');
      if (!id) { info.textContent = tx('Das ist kein Etikett der App.'); return; }
      const bei = beiMir.find((x) => x.id === id);
      if (gesperrt.has(id) || (bei && pruefungAbgelaufen({ naechstePruefung: bei.pruefung }, heute))) {
        info.innerHTML = `<b class="rot">⛔ ${esc(tx('Prüffrist abgelaufen – gesperrt. Bitte nicht benutzen und ins Büro bringen.'))}</b>`;
        if (!bei) return;
      }
      s.querySelector('#wz-wahl').innerHTML = `<p><b>${esc(bei ? bei.name : tx('Gerät erkannt'))}</b></p><div class="reihe">
        ${bei ? '' : `<button type="button" class="btn" data-aktion="nehmen">🧰 ${esc(tx('Nehme ich mit'))}</button>`}
        <button type="button" class="btn ${bei ? '' : 'sekundaer'}" data-aktion="zurueck">↩️ ${esc(tx('Gebe ich zurück'))}</button></div>`;
      s.querySelectorAll('[data-aktion]').forEach((b) => b.addEventListener('click', async () => {
        try { await sende(id, b.dataset.aktion, bei?.name || ''); schliesseSheet(); neu(); } catch (err) { toast(fehlerText(err), 'fehler'); }
      }));
    };
    s.querySelector('#wz-hand').addEventListener('submit', (e) => { e.preventDefault(); gefunden(e.target.code.value); });
    const video = s.querySelector('#wz-video');
    if (video) starteScanner(video, gefunden).catch((err) => { s.querySelector('#wz-info').textContent = fehlerText(err, 'Kamera nicht verfügbar'); });
  });
}

// ---------------------------------------------------------------------------
// Abfahrtskontrolle: Sichtprüfung vor der ersten Fahrt, Mangel mit Foto ans Büro
// ---------------------------------------------------------------------------
const abfahrtSchluessel = (fzId, tag) => `kk-abfahrt-${fzId}-${tag}`;
const abfahrtGesendet = (fzId, tag) => { try { return !!localStorage.getItem(abfahrtSchluessel(fzId, tag)); } catch { return false; } };

async function renderAbfahrt({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const [fahrzeuge, baustellen] = await Promise.all([meineFahrzeuge(maId), baustellenFuer(maId)]);
  const fertig = () => { location.hash = '#/'; };
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🚐 ${esc(tx('Abfahrtskontrolle'))}</h1>
    ${!fahrzeuge.length ? `<p class="mute">${esc(tx('Dir ist kein Fahrzeug zugeteilt.'))}</p>` : !baustellen.length ? `<p class="hinweis-band">${esc(tx('Zum Senden brauchst du eine zugeteilte Baustelle.'))}</p>` : `
    <p class="mute klein" style="margin-top:-6px">${esc(tx('Vor der ersten Fahrt kurz prüfen. Ein Mangel geht mit Foto ans Büro.'))}</p>
    <form id="abf">
      ${fahrzeuge.length > 1 ? `<label class="feld"><span>${esc(tx('Fahrzeug'))}</span><select name="fahrzeugId">${fahrzeuge.map((f) => `<option value="${esc(f.id)}">${esc(f.name)}${abfahrtHeute(f, heute) || abfahrtGesendet(f.id, heute) ? ' ✓' : ''}</option>`).join('')}</select></label>` : `<input type="hidden" name="fahrzeugId" value="${esc(fahrzeuge[0].id)}"><p><b>${esc(fahrzeuge[0].name)}</b></p>`}
      <button type="button" class="btn sekundaer block" id="ab-alles" style="margin-bottom:10px">✓ ${esc(tx('Alles in Ordnung'))}</button>
      <div class="karte ab-punkte">${ABFAHRT_PUNKTE.map(([id, titel]) => `<div class="zeile ab-punkt"><span class="zeile-main"><span class="zeile-titel">${esc(tx(titel))}</span></span>
        <span class="chips-wrap"><label class="chip-radio"><input type="radio" name="p_${id}" value="ok"><span>✓ ${esc(tx('OK'))}</span></label><label class="chip-radio ab-mangel"><input type="radio" name="p_${id}" value="mangel"><span>⚠ ${esc(tx('Mangel'))}</span></label></span></div>`).join('')}</div>
      <div id="ab-mangel" hidden>
        <label class="feld"><span>${esc(tx('Was ist kaputt?'))}</span><textarea name="notiz" rows="2" maxlength="500"></textarea></label>
        <label class="feld"><span>${esc(tx('Fotos (optional, bis zu 3)'))}</span><input type="file" name="fotos" accept="image/*" capture="environment" multiple></label>
      </div>
      <label class="feld"><span>${esc(tx('Kilometerstand (optional)'))}</span><input name="km" inputmode="numeric"></label>
      <button class="btn block" type="submit">${esc(tx('Kontrolle senden'))}</button>
    </form>`}
    <p class="mute klein">${esc(tx(ABFAHRT_HINWEIS))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const form = view.querySelector('#abf');
  if (!form) return;
  const mangelSichtbar = () => { view.querySelector('#ab-mangel').hidden = !form.querySelector('input[value="mangel"]:checked'); };
  form.addEventListener('change', mangelSichtbar);
  view.querySelector('#ab-alles').addEventListener('click', () => { form.querySelectorAll('input[value="ok"]').forEach((r) => { r.checked = true; }); mangelSichtbar(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const knopf = form.querySelector('button[type=submit]');
    const fz = fahrzeuge.find((f) => f.id === form.fahrzeugId.value) || fahrzeuge[0];
    const punkte = Object.fromEntries(ABFAHRT_PUNKTE.map(([id]) => [id, form.querySelector(`[name="p_${id}"]:checked`)?.value || '']));
    const eingabe = { fahrzeugId: fz.id, fahrzeugName: fz.name, datum: heute, km: form.km.value, punkte, notiz: form.notiz.value };
    try {
      abfahrtKontrolle(eingabe, { heute });
      knopf.disabled = true;
      const fotos = [];
      const liste = [...(form.fotos.files || [])].slice(0, 3);
      if (liste.length && Object.values(punkte).includes('mangel')) {
        if (!online()) toast(tx('Ohne Netz gehen die Fotos nicht mit – die Meldung wird ohne Fotos gesendet.'));
        else for (const d of liste) {
          const blob = await bildAlsBlob(d, dateien.inline ? { maxSeite: 900, qualitaet: 0.55 } : { maxSeite: 1600, qualitaet: 0.8 });
          const { pfad, url } = await dateien.hochladen(uid(), `Mangel ${fz.name} ${heute}.jpg`, blob, 'image/jpeg');
          fotos.push({ url, pfad });
        }
      }
      const projektId = (baustellen.map((b) => ({ b, t: naechsterTermin(b, heute) })).filter((x) => x.t).sort((x, y) => `${x.t.datum}${x.t.von}`.localeCompare(`${y.t.datum}${y.t.von}`))[0]?.b || baustellen[0]).id;
      const m = meldung({ id: uid(), projektId, mitarbeiterId: maId, uid: nutzer.uid, name, art: 'notiz', daten: { abfahrt: { ...eingabe, fotos } } });
      await store.put('meldungen', m);
      pushMelde('meldung', meldungPush(m, { text: m.daten.text }));
      try { localStorage.setItem(abfahrtSchluessel(fz.id, heute), '1'); } catch { /* privat */ }
      toast(online() ? tx('Ans Büro gemeldet') : tx('{text} – wird gesendet, sobald wieder Netz da ist', { text: tx('Gespeichert') }), 'ok');
      fertig();
    } catch (err) { knopf.disabled = false; toast(fehlerText(err), 'fehler'); }
  });
}

// ---------------------------------------------------------------------------
// Berichtsheft für Azubis: Wochenbericht aus den Zeiten vorausgefüllt
// ---------------------------------------------------------------------------
const berichtSchluessel = (woche) => `kk-bericht-${woche}`;
const berichtGesendet = (woche) => { try { return !!localStorage.getItem(berichtSchluessel(woche)); } catch { return false; } };

async function renderBerichtsheft({ view, nutzer, maId, name, abmelden, wocheRoh }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const [staende, zeitDaten, baustellen] = await Promise.all([
    store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).catch(() => []),
    meineZeiten(maId),
    baustellenFuer(maId),
  ]);
  const stand = staende[0] || {};
  if (!stand.azubi) {
    view.innerHTML = `${kopfzeile(name)}${reiter('')}<h1 class="h1">📒 ${esc(tx('Berichtsheft'))}</h1><p class="mute">${esc(tx('Das Berichtsheft gibt es für Azubis – das Büro richtet es in deiner Akte ein.'))}</p>`;
    view.querySelector('#abmelden').addEventListener('click', abmelden);
    return;
  }
  const berichte = stand.berichte || {};
  const offen = offeneWochen({ azubi: { aktiv: true, beginn: stand.azubi.beginn }, berichtsheft: Object.entries(berichte).map(([woche, x]) => ({ woche, ...x })) }, heute);
  const woche = /^\d{4}-\d{2}-\d{2}$/.test(wocheRoh || '') ? montag(wocheRoh) : offen.find((w) => !berichtGesendet(w)) || plusTageIso(montag(heute), -7);
  const titel = Object.fromEntries(baustellen.map((b) => [b.id, b.titel]));
  const entwurf = berichtEntwurf({ woche, zeiten: zeitDaten?.zeiten || [], titel });
  const x = berichte[woche];
  const status = x?.status || (berichtGesendet(woche) ? 'gesendet' : '');
  const fertigText = { eingereicht: tx('eingereicht'), abgezeichnet: tx('abgezeichnet'), zurueck: tx('zurück an Azubi'), gesendet: tx('gesendet') };
  const liste = [...new Set([...offen, ...Object.keys(berichte)])].sort().reverse().slice(0, 10);
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">📒 ${esc(tx('Berichtsheft'))}</h1>
    <p class="mute klein" style="margin-top:-6px">${esc([stand.azubi.beruf, tx('seit {datum}', { datum: formatDatum(stand.azubi.beginn) })].filter(Boolean).join(' · '))}</p>
    <div class="chip-reihe" style="margin-bottom:12px">${liste.map((w) => `<a class="chip ${w === woche ? 'aktiv' : ''}" href="#/berichtsheft/${w}">${esc(wocheText(w).split(' (')[0])}${berichte[w]?.status === 'abgezeichnet' ? ' ✓' : berichte[w]?.status === 'zurueck' ? ' ↩' : offen.includes(w) && !berichtGesendet(w) ? ' •' : ''}</a>`).join('')}</div>
    <h2 class="h2">${esc(wocheText(woche))} ${status ? `<span class="marke ${status === 'abgezeichnet' ? 'ok' : 'warn'}">${esc(fertigText[status] || BERICHT_STATUS[status] || status)}</span>` : ''}</h2>
    ${x?.status === 'zurueck' && x.grund ? `<p class="hinweis-band">↩ ${esc(tx('Büro'))}: ${esc(x.grund)}</p>` : ''}
    ${x?.status === 'abgezeichnet' ? `<p class="mute">${esc(tx('Diese Woche ist abgezeichnet.'))}</p>` : !baustellen.length ? `<p class="hinweis-band">${esc(tx('Zum Senden brauchst du eine zugeteilte Baustelle.'))}</p>` : `
    <form id="bhf">
      <label class="feld"><span>${esc(tx('Betriebliche Tätigkeiten'))}</span><textarea name="betrieb" rows="6" maxlength="3000">${esc(entwurf.betrieb)}</textarea></label>
      <label class="feld"><span>${esc(tx('Unterweisungen, betrieblicher Unterricht'))}</span><textarea name="unterweisung" rows="2" maxlength="1500"></textarea></label>
      <label class="feld"><span>${esc(tx('Berufsschule (Themen)'))}</span><textarea name="schule" rows="3" maxlength="2000"></textarea></label>
      <label class="feld"><span>${esc(tx('Stunden'))}</span><input name="stunden" inputmode="decimal" value="${esc(entwurf.stunden ? String(entwurf.stunden).replace('.', ',') : '')}"></label>
      <button class="btn block" type="submit">${esc(tx('Einreichen'))}</button>
    </form>`}
    <p class="mute klein">${esc(tx('Vorausgefüllt aus deinen erfassten Zeiten – bitte ergänzen, was du gemacht und gelernt hast.'))} ${esc(tx(BERICHT_HINWEIS))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelector('#bhf')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const knopf = f.querySelector('button[type=submit]');
    try {
      knopf.disabled = true;
      const m = meldung({ id: uid(), projektId: baustellen[0].id, mitarbeiterId: maId, uid: nutzer.uid, name, art: 'notiz', daten: { berichtsheft: { woche, betrieb: f.betrieb.value, unterweisung: f.unterweisung.value, schule: f.schule.value, stunden: f.stunden.value } } });
      await store.put('meldungen', m);
      pushMelde('meldung', meldungPush(m, { text: m.daten.text }));
      try { localStorage.setItem(berichtSchluessel(woche), '1'); } catch { /* privat */ }
      toast(tx('Berichtsheft eingereicht'), 'ok');
      renderBerichtsheft({ view, nutzer, maId, name, abmelden, wocheRoh: woche });
    } catch (err) { knopf.disabled = false; toast(fehlerText(err), 'fehler'); }
  });
}

async function renderFahrten({ view, nutzer, maId, name, eigen, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}<p class="mute">${esc(tx('Lade …'))}</p>`;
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
    <a href="#/" class="mute klein">‹ ${esc(tx('Zurück'))}</a>
    <h1 class="h1">${esc(tx('Fahrtenbuch'))}</h1>
    ${fahrzeuge.length ? fahrzeuge.map((fz) => {
      const vs = vorschlaege(fz);
      return `<div class="karte" style="padding:14px;margin-bottom:12px">
        <b>🚐 ${esc(fz.name)}</b>${fz.modell ? ` <span class="mute">${esc(fz.modell)}</span>` : ''}<br>
        <span class="mute klein">${esc(tx('Stand {km} km', { km: zahl(kmStandFuer(meine, fz)) }))}</span>
        ${vs.length ? `<div class="chips-wrap" style="margin-top:10px">${vs.map((v, i) => `<button type="button" class="chip" data-vorschlag="${esc(fz.id)}:${i}">📍 ${esc(v.uhrzeit ? `${v.uhrzeit} ` : '')}${esc(v.ziel || v.zweck)}</button>`).join('')}</div>` : ''}
        <button type="button" class="btn block" data-fahrt-neu="${esc(fz.id)}" style="margin-top:10px">＋ ${esc(tx('Fahrt eintragen'))}</button>
        ${(fz.material || []).length ? `<details style="margin-top:10px"><summary class="klein" style="cursor:pointer">📦 ${esc(tx('Material im Fahrzeug'))} (${fz.material.length})${fz.material.some((m) => m.soll && m.menge < m.soll) ? ` · <span class="rot">${esc(tx('auffüllen'))}</span>` : ''}</summary>
          ${fz.material.map((m) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}</span>${m.soll ? `<span class="zeile-sub">${esc(tx('Soll'))} ${esc(String(m.soll).replace('.', ','))} ${esc(m.einheit)}</span>` : ''}</span><span class="betrag ${m.soll && m.menge < m.soll ? 'rot' : ''}">${esc(String(m.menge).replace('.', ','))} ${esc(m.einheit)}</span></div>`).join('')}</details>` : ''}</div>`;
    }).join('') : `<div class="leer"><div class="leer-icon">🚗</div><p>${esc(tx('Dir ist kein Fahrzeug zugeteilt. Das Büro trägt dich unter „Fahrzeuge“ als Fahrer ein.'))}</p></div>`}
    ${liste.length ? `<h2 class="h2">${esc(tx('Meine Fahrten'))}</h2><div class="karte">${liste.map((f) => `<div class="zeile ${f.storniert ? 'storniert' : ''}"><span class="zeile-main">
      <span class="zeile-titel">${esc(formatDatum(f.datum))}${f.abfahrt ? ` ${esc(f.abfahrt)}` : ''} · ${esc(f.art === 'geschaeftlich' ? f.ziel : tx(FAHRT_ART_NAME[f.art]))}${istAusstehend(f) ? ` <span class="marke grau">${esc(tx('wird gesendet'))}</span>` : ''}</span>
      <span class="zeile-sub">${esc([f.fahrzeugName, f.art === 'geschaeftlich' ? f.zweck : '', `${zahl(f.kmStart)} → ${zahl(f.kmEnde)}`].filter(Boolean).join(' · '))}</span></span>
      <span class="betrag">${esc(zahl(f.km))} km</span>${f.storniert ? `<span class="marke grau">${esc(tx('storniert'))}</span>` : ''}</div>`).join('')}</div>
      <p class="mute klein">${esc(tx('Vertippt? Korrekturen macht das Büro – das Fahrtenbuch muss Änderungen nachvollziehbar halten.'))}</p>` : ''}`;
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
    <h3>${esc(tx('Fahrt eintragen'))} <small class="mute">${esc(fz.name)}</small></h3>
    <form id="tff">
      <div class="segment" role="radiogroup" aria-label="${esc(tx('Art der Fahrt'))}">${FAHRT_ARTEN.map(([k, l, i]) => `<label><input type="radio" name="art" value="${k}" ${k === 'geschaeftlich' ? 'checked' : ''}><span>${i} ${esc(tx(l))}</span></label>`).join('')}</div>
      <div class="reihe">
        <label class="feld"><span>${esc(tx('Datum'))}</span><input name="datum" type="date" value="${esc(heute)}" max="${esc(heute)}" required></label>
        <label class="feld"><span>${esc(tx('Abfahrt'))}</span><input name="abfahrt" type="time" value="${esc(vorlage.abfahrt || '')}"></label>
        <label class="feld"><span>${esc(tx('Ankunft'))}</span><input name="ankunft" type="time"></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>${esc(tx('km-Stand Beginn'))}</span><input name="kmStart" inputmode="numeric" value="${esc(kmStandFuer(meine, fz))}" required></label>
        <label class="feld"><span>${esc(tx('km-Stand Ende'))}</span><input name="kmEnde" inputmode="numeric"></label>
        <label class="feld"><span>${esc(tx('oder gefahren'))}</span><input name="strecke" inputmode="numeric" placeholder="km"></label>
      </div>
      <div data-nur="geschaeftlich">
        ${baustellen.length ? `<label class="feld"><span>${esc(tx('Baustelle (optional)'))}</span><select name="projektId"><option value="">–</option>${baustellen.map((b) => `<option value="${esc(b.id)}" ${b.id === vorlage.projektId ? 'selected' : ''}>${esc(b.titel)}</option>`).join('')}</select></label>` : ''}
        <label class="feld"><span>${esc(tx('Start'))}</span><input name="start" value="${esc(start)}" placeholder="${esc(tx('z. B. Betrieb'))}"></label>
        <label class="feld"><span>${esc(tx('Ziel (Ort, Adresse)'))}</span><input name="ziel" value="${esc(vorlage.ziel || '')}"></label>
        <label class="feld"><span>${esc(tx('Zweck'))}</span><input name="zweck" value="${esc(vorlage.zweck || '')}" placeholder="${esc(tx('z. B. Montage, Material holen'))}"></label>
        <label class="feld"><span>${esc(tx('Geschäftspartner'))}</span><input name="partner" value="${esc(vorlage.partner || '')}" placeholder="${esc(tx('Kunde, Großhandel …'))}"></label>
      </div>
      <button class="btn block" type="submit">${esc(tx('Fahrt speichern'))}</button>
    </form>`);
  const form = s.querySelector('#tff');
  const zeigeArt = () => { form.querySelector('[data-nur]').hidden = form.querySelector('[name="art"]:checked').value !== 'geschaeftlich'; };
  form.querySelectorAll('[name="art"]').forEach((r) => r.addEventListener('change', zeigeArt));
  form.projektId?.addEventListener('change', () => {
    const b = baustellen.find((x) => x.id === form.projektId.value);
    if (!b) return;
    if (!form.ziel.value) form.ziel.value = b.ort || '';
    if (!form.partner.value && b.kunde) form.partner.value = b.kunde.name;
    if (!form.zweck.value) form.zweck.value = `${tx('Baustelle')}: ${b.titel}`;
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const e = formularDaten(form);
      if (e.datum > heute) throw new Error(tx('Fahrten in der Zukunft können nicht eingetragen werden.'));
      if (e.art !== 'geschaeftlich') Object.assign(e, { projektId: '', zweck: '', partner: '', start: '', ziel: '' });
      const f = fahrt({ ...e, fahrzeugId: fz.id, fahrzeugName: fz.name, fahrerId: maId, fahrerName: name, umweg: '' }, { id: uid(), uid: nutzer.uid, quelle: 'mitarbeiter', mitarbeiterId: maId });
      const geschrieben = store.put('fahrten', f);
      if (online()) await geschrieben;
      else geschrieben.catch((err) => toast(tx('Fahrt nicht gespeichert: {fehler}', { fehler: fehlerText(err) }), 'fehler'));
      schliesseSheet();
      toast(`${tx('Fahrt gespeichert · {km} km', { km: zahl(f.km) })}${online() ? '' : ` (${tx('wird gesendet, sobald Netz da ist')})`}`, 'ok');
      fertig();
    } catch (err) { toast(istNetzFehler(err) ? tx('Kein Netz – bitte gleich noch einmal.') : fehlerText(err), 'fehler'); }
  });
}

// ---------------------------------------------------------------------------
// Runde 11: Auslagen, Bereitschaft, Sicherheitscheck, Fehlersuche
// ---------------------------------------------------------------------------
const sicherSchluessel = (projektId, tag) => `kk-sicher:${projektId}:${tag}`;

/** Projekt für Meldungen ohne festen Auftrag: nächster Termin, sonst erste Baustelle. */
function meldeProjektId(baustellen, heute) {
  return (baustellen.map((b) => ({ b, t: naechsterTermin(b, heute) })).filter((x) => x.t).sort((x, y) => `${x.t.datum}${x.t.von}`.localeCompare(`${y.t.datum}${y.t.von}`))[0]?.b || baustellen[0])?.id || '';
}

const AUSLAGE_STATUS_TEXT = { offen: 'wird geprüft', erstattet: 'erstattet', abgelehnt: 'abgelehnt' };

async function renderAuslage({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const [baustellen, staende] = await Promise.all([baustellenFuer(maId), store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).catch(() => [])]);
  const meine = Object.entries(staende[0]?.auslagen || {}).map(([aid, x]) => ({ id: aid, ...x })).sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  const vorschlag = meldeProjektId(baustellen, heute);
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🧾 ${esc(tx('Auslage einreichen'))}</h1>
    <p class="mute klein" style="margin-top:-6px">${esc(tx('Tanken, Parken oder Kleinmaterial selbst bezahlt? Beleg fotografieren, Betrag eintragen – das Büro erstattet.'))}</p>
    ${!baustellen.length ? `<p class="hinweis-band">${esc(tx('Zum Senden brauchst du eine zugeteilte Baustelle.'))}</p>` : `<form id="al-f" class="stack">
      <div class="chips-wrap">${AUSLAGE_ARTEN.map(([k, t], i) => `<label class="chip-radio"><input type="radio" name="art" value="${k}" ${i === 0 ? 'checked' : ''}><span>${AUSLAGE_ICON[k]} ${esc(tx(t))}</span></label>`).join('')}</div>
      <div class="reihe"><label class="feld"><span>${esc(tx('Betrag in € (brutto)'))}</span><input name="betrag" inputmode="decimal" required placeholder="0,00"></label>
        <label class="feld"><span>${esc(tx('MwSt.'))}</span><select name="steuersatz"><option value="19">19 %</option><option value="7">7 %</option><option value="0">0 %</option></select></label></div>
      <label class="feld"><span>${esc(tx('Wofür?'))}</span><input name="text" required maxlength="200" placeholder="${esc(tx('z. B. Diesel, Parkhaus, Dübel'))}"></label>
      <label class="feld"><span>${esc(tx('Datum'))}</span><input type="date" name="datum" value="${esc(heute)}" max="${esc(heute)}" required></label>
      <label class="feld"><span>${esc(tx('Auftrag'))}</span><select name="projektId">${baustellen.map((b) => `<option value="${esc(b.id)}" ${b.id === vorschlag ? 'selected' : ''}>${esc(b.titel)}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" name="fuerAuftrag" checked> ${esc(tx('Kosten gehören zu diesem Auftrag'))}</label>
      <label class="feld"><span>${esc(tx('Fotos vom Beleg (bis zu 3)'))}</span><input type="file" name="fotos" accept="image/*" capture="environment" multiple></label>
      <button class="btn block" type="submit">${esc(tx('Ans Büro senden'))}</button>
    </form>`}
    ${meine.length ? `<h2 class="h2">${esc(tx('Meine Auslagen'))}</h2><div class="karte" id="al-liste">${meine.map((a) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${AUSLAGE_ICON[a.art] || '🧾'} ${esc(Number(a.betrag || 0).toFixed(2).replace('.', ','))} € <span class="marke ${a.status === 'erstattet' ? 'ok' : a.status === 'abgelehnt' ? 'grau' : ''}">${esc(tx(AUSLAGE_STATUS_TEXT[a.status] || a.status))}</span></span>
      <span class="zeile-sub">${esc(formatDatum(a.datum))} · ${esc(a.text)}${a.grund ? ` · ${esc(a.grund)}` : ''}</span></span></div>`).join('')}</div>` : ''}
    <p class="mute klein">${esc(tx(AUSLAGE_HINWEIS))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const form = view.querySelector('#al-f');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const knopf = form.querySelector('button[type=submit]');
    const d = formularDaten(form);
    try {
      const eingabe = { art: d.art, betrag: d.betrag, steuersatz: d.steuersatz, text: d.text, datum: d.datum, projektId: d.fuerAuftrag ? d.projektId : '' };
      auslageAusEingabe(eingabe, { heute });
      knopf.disabled = true;
      const fotos = [];
      const liste = [...(form.fotos.files || [])].slice(0, 3);
      if (liste.length) {
        if (!online()) toast(tx('Ohne Netz gehen die Fotos nicht mit – die Meldung wird ohne Fotos gesendet.'));
        else for (const f of liste) {
          const blob = await bildAlsBlob(f, dateien.inline ? { maxSeite: 900, qualitaet: 0.55 } : { maxSeite: 1600, qualitaet: 0.8 });
          const { pfad, url } = await dateien.hochladen(uid(), `Beleg ${name} ${d.datum}.jpg`, blob, 'image/jpeg');
          fotos.push({ url, pfad });
        }
      }
      const m = meldung({ id: uid(), projektId: d.projektId, mitarbeiterId: maId, uid: nutzer.uid, name, art: 'notiz', daten: { auslage: { ...eingabe, fotos } } });
      await store.put('meldungen', m);
      pushMelde('meldung', meldungPush(m, { text: m.daten.text }));
      toast(online() ? tx('Ans Büro gemeldet') : tx('{text} – wird gesendet, sobald wieder Netz da ist', { text: tx('Gespeichert') }), 'ok');
      location.hash = '#/';
    } catch (err) { knopf.disabled = false; toast(fehlerText(err), 'fehler'); }
  });
}

async function renderBereitschaft({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const [baustellen, staende] = await Promise.all([baustellenFuer(maId), store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).catch(() => [])]);
  const nd = staende[0]?.notdienst || { wochen: [] };
  const bis = (w) => { const d = new Date(`${w}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 6); return d.toISOString().slice(0, 10); };
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🚨 ${esc(tx('Meine Bereitschaft'))}</h1>
    ${nd.wochen.length ? `<div class="karte" id="nd-wochen">${nd.wochen.map((w) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(formatDatum(w))} – ${esc(formatDatum(bis(w)))}${w <= heute ? ` <span class="marke warn">${esc(tx('diese Woche'))}</span>` : ''}</span>
      <span class="zeile-sub">${esc(tx('außerhalb {von}–{bis} Uhr und am Wochenende', { von: nd.von || '', bis: nd.bis || '' }))}</span></span></div>`).join('')}</div>` : `<p class="mute">${esc(tx('Du bist in den nächsten Wochen nicht eingeteilt.'))}</p>`}
    ${nd.wochen.length && baustellen.length ? `<h2 class="h2">${esc(tx('Tauschen'))}</h2><form id="nd-f" class="stack">
      <label class="feld"><span>${esc(tx('Welche Woche?'))}</span><select name="woche">${nd.wochen.map((w) => `<option value="${esc(w)}">${esc(formatDatum(w))}</option>`).join('')}</select></label>
      <label class="feld"><span>${esc(tx('Grund / mit wem?'))}</span><input name="grund" required maxlength="300" placeholder="${esc(tx('z. B. Familienfeier, tausche mit Ben'))}"></label>
      <button class="btn block" type="submit">${esc(tx('Tauschwunsch senden'))}</button></form>` : ''}
    <p class="mute klein">${esc(tx(NOTDIENST_HINWEIS))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelector('#nd-f')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    try {
      const t = tauschWunsch(d);
      const m = meldung({ id: uid(), projektId: meldeProjektId(baustellen, heute), mitarbeiterId: maId, uid: nutzer.uid, name, art: 'notiz', daten: { notdienstTausch: t } });
      await store.put('meldungen', m);
      pushMelde('meldung', meldungPush(m, { text: m.daten.text }));
      toast(tx('Ans Büro gemeldet'), 'ok');
      location.hash = '#/';
    } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
}

function sicherheitSheet({ melde, neu, id }) {
  const s = sheet(`<h3>🦺 ${esc(tx('Sicherheitscheck vor Arbeitsbeginn'))}</h3>
    <form id="sc-f">
      <div class="label">${esc(tx('Die 5 Sicherheitsregeln'))}</div>
      <button type="button" class="btn sekundaer block" id="sc-alle" style="margin-bottom:8px">✓ ${esc(tx('Alle erfüllt'))}</button>
      <div class="karte sc-regeln">${SICHERHEITSREGELN.map(([k, t], i) => `<div class="zeile sc-regel"><span class="zeile-main"><span class="zeile-titel">${i + 1}. ${esc(tx(t))}</span></span>
        <span class="chips-wrap"><label class="chip-radio"><input type="radio" name="r_${k}" value="ja"><span>✓</span></label><label class="chip-radio"><input type="radio" name="r_${k}" value="entfaellt"><span>${esc(tx('entfällt'))}</span></label></span></div>`).join('')}</div>
      <div class="label" style="margin-top:12px">${esc(tx('Gefahren vor Ort'))}</div>
      <div class="chips-wrap">${GEFAHREN.map(([k, t]) => `<label class="chip-radio"><input type="checkbox" name="g_${k}"><span>${esc(tx(t))}</span></label>`).join('')}</div>
      <label class="feld" id="sc-mass" hidden><span>${esc(tx('Schutzmaßnahmen'))}</span><textarea name="massnahmen" rows="2" maxlength="500" placeholder="${esc(tx('z. B. Gerüst geprüft, Bereich abgesperrt, Absprache mit Trockenbauer'))}"></textarea></label>
      <button class="btn block" type="submit">${esc(tx('Check speichern'))}</button>
      <details class="sc-stopp"><summary>⛔ ${esc(tx('Ich habe Bedenken – Arbeit nicht beginnen'))}</summary>
        <label class="feld"><span>${esc(tx('Was passt nicht?'))}</span><textarea name="notiz" rows="2" maxlength="500"></textarea></label>
        <button type="button" class="btn gefahr block" id="sc-stopp">${esc(tx('Büro sofort informieren'))}</button>
      </details>
    </form>
    <p class="mute klein">${esc(tx(SICHERHEIT_HINWEIS))}</p>`);
  const f = s.querySelector('#sc-f');
  const massSichtbar = () => { s.querySelector('#sc-mass').hidden = !f.querySelector('input[name^="g_"]:checked'); };
  f.addEventListener('change', massSichtbar);
  s.querySelector('#sc-alle').addEventListener('click', () => { f.querySelectorAll('input[value="ja"]').forEach((r) => { r.checked = true; }); });
  const lies = (stopp) => {
    const d = formularDaten(f);
    return { regeln: Object.fromEntries(SICHERHEITSREGELN.map(([k]) => [k, d[`r_${k}`] || ''])), gefahren: GEFAHREN.map(([k]) => k).filter((k) => d[`g_${k}`]), massnahmen: d.massnahmen, notiz: d.notiz, stopp };
  };
  const senden = async (stopp) => {
    try {
      const eingabe = lies(stopp);
      sicherheitsCheck(eingabe);
      await melde('notiz', { sicherheit: eingabe }, stopp ? tx('Büro ist informiert') : tx('Sicherheitscheck gespeichert'));
      if (!stopp) { try { localStorage.setItem(sicherSchluessel(id, heuteIso()), '1'); } catch { /* privat */ } }
      neu();
    } catch (err) { toast(fehlerText(err), 'fehler'); }
  };
  f.addEventListener('submit', (e) => { e.preventDefault(); senden(false); });
  s.querySelector('#sc-stopp').addEventListener('click', () => senden(true));
}

/** Fehlersuche Schritt für Schritt; liefert den Text fürs Protokoll (oder null). */
function fehlersucheDialog() {
  return new Promise((resolve) => {
    // Abbrechen (Sheet schließen) lässt das Versprechen offen – wie beim Regieformular
    const ende = (wert) => resolve(wert);
    const zeige = (l, pfad) => {
      if (!l) {
        sheet(`<h3>🔎 ${esc(tx('Fehlersuche'))}</h3>
          <p class="mute klein">${esc(tx(FEHLERSUCHE_HINWEIS))}</p>
          <div class="karte" id="fs-liste">${LEITFAEDEN.map((x) => `<button type="button" class="zeile" data-fs="${esc(x.id)}"><span class="aufgabe-icon" aria-hidden="true">${x.icon}</span><span class="zeile-main"><span class="zeile-titel">${esc(tx(x.titel))}</span></span><span class="pfeil">›</span></button>`).join('')}</div>`);
        document.querySelectorAll('[data-fs]').forEach((b) => b.addEventListener('click', () => zeige(leitfaden(b.dataset.fs), [])));
        return;
      }
      const { schritte, knoten } = gehe(l, pfad);
      const verlauf = schritte.map((x) => `<li>${esc(tx(x.frage))} <b>${esc(x.antwort === 'ja' ? tx('Ja') : tx('Nein'))}</b></li>`).join('');
      sheet(`<h3>${l.icon} ${esc(tx(l.titel))}</h3>
        ${verlauf ? `<ol class="fs-verlauf klein">${verlauf}</ol>` : `<p class="hinweis-band warn klein">⚠ ${esc(tx('Vor Arbeiten an der Anlage: 5 Sicherheitsregeln!'))}</p>`}
        ${knoten.ergebnis ? `<div class="karte fs-ergebnis" style="padding:12px 14px"><b>${esc(tx('Ergebnis'))}</b><p>${esc(tx(knoten.ergebnis))}</p>${knoten.efk ? `<p class="marke warn">⚡ ${esc(tx(EFK_HINWEIS))}</p>` : ''}</div>
          <button type="button" class="btn block" id="fs-uebernehmen" style="margin-top:12px">✍ ${esc(tx('In den Regiebericht übernehmen'))}</button>`
        : `<p class="fs-frage">${esc(tx(knoten.frage))}</p><div class="reihe"><button type="button" class="btn" id="fs-ja">${esc(tx('Ja'))}</button><button type="button" class="btn sekundaer" id="fs-nein">${esc(tx('Nein'))}</button></div>`}
        <div class="reihe" style="margin-top:10px">${pfad.length ? `<button type="button" class="link-btn" id="fs-zurueck">‹ ${esc(tx('Zurück'))}</button>` : ''}<button type="button" class="link-btn" id="fs-neu">${esc(tx('Anderer Fehler'))}</button></div>`);
      document.querySelector('#fs-ja')?.addEventListener('click', () => zeige(l, [...pfad, 'ja']));
      document.querySelector('#fs-nein')?.addEventListener('click', () => zeige(l, [...pfad, 'nein']));
      document.querySelector('#fs-zurueck')?.addEventListener('click', () => zeige(l, pfad.slice(0, -1)));
      document.querySelector('#fs-neu').addEventListener('click', () => zeige(null, []));
      document.querySelector('#fs-uebernehmen')?.addEventListener('click', () => { const t = fehlersucheText(l, pfad, tx); ende(t); schliesseSheet(); });
    };
    zeige(null, []);
  });
}

async function renderFehlersuche({ view, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🔎 ${esc(tx('Fehlersuche-Leitfaden'))}</h1>
    <p class="mute">${esc(tx('Schritt für Schritt bei häufigen Störungen – funktioniert auch ohne Netz.'))}</p>
    <div class="karte">${LEITFAEDEN.map((x) => `<button type="button" class="zeile" data-fs-start="${esc(x.id)}"><span class="aufgabe-icon" aria-hidden="true">${x.icon}</span><span class="zeile-main"><span class="zeile-titel">${esc(tx(x.titel))}</span></span><span class="pfeil">›</span></button>`).join('')}</div>
    <div id="fs-text"></div>
    <p class="mute klein">${esc(tx(FEHLERSUCHE_HINWEIS))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelectorAll('[data-fs-start]').forEach((b) => b.addEventListener('click', async () => {
    const text = await fehlersucheDialog();
    if (!text) return;
    view.querySelector('#fs-text').innerHTML = `<h2 class="h2">${esc(tx('Ergebnis'))}</h2><pre class="fs-protokoll">${esc(text)}</pre><p class="mute klein">${esc(tx('Für den Regiebericht die Baustelle öffnen und dort „Fehlersuche-Leitfaden“ wählen.'))}</p>`;
  }));
}

// ---------------------------------------------------------------------------
// Runde 12: Schlüssel, Zugangshinweise, PSA, Schaden, Einarbeitung, Ideen
// ---------------------------------------------------------------------------
const meinStand = (maId) => store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).then((l) => l[0] || {}).catch(() => ({}));

async function sendeNotiz({ baustellen, maId, nutzer, name, daten, projektId = '' }) {
  const m = meldung({ id: uid(), projektId: projektId || meldeProjektId(baustellen, heuteIso()), mitarbeiterId: maId, uid: nutzer.uid, name, art: 'notiz', daten });
  await store.put('meldungen', m);
  pushMelde('meldung', meldungPush(m, { text: m.daten.text }));
  return m;
}

const ohneBaustelle = () => `<p class="hinweis-band">${esc(tx('Zum Senden brauchst du eine zugeteilte Baustelle.'))}</p>`;

/** Baustelle: Zugangshinweise und Schlüssel ganz oben. */
function zugangKarte(b) {
  const zeilen = zugangZeilen(b.zugang, tx);
  const sl = b.schluessel || [];
  if (!zeilen.length && !sl.length) return '';
  const warn = (b.zugang?.marken || []).some((k) => ['hund', 'allergie'].includes(k));
  return `<div class="karte zugang-karte ${warn ? 'zugang-warn' : ''}" id="zugang-karte"><p style="margin:0 0 6px"><b>🚪 ${esc(tx('Zugang'))}</b></p>
    ${zeilen.map(([t, v]) => `<p class="text" style="margin:0 0 4px">${v ? `<b>${esc(t)}:</b> ${esc(v)}` : `• ${esc(t)}`}</p>`).join('')}
    ${sl.map((s) => `<p class="text" style="margin:0 0 4px">🔑 ${esc(s.nr)} · ${esc(s.bezeichnung)} – <i>${esc(tx(s.wo))}</i></p>`).join('')}</div>`;
}

async function renderSchluesselMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const [baustellen, stand] = await Promise.all([baustellenFuer(maId), meinStand(maId)]);
  const liste = Object.entries(stand.schluessel || {}).map(([id, s]) => ({ id, ...s }));
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🔑 ${esc(tx('Bei mir: {n} Schlüssel', { n: liste.length }))}</h1>
    <p class="mute klein" style="margin-top:-6px">${esc(tx('Schlüssel nie mit Adresse beschriften und nicht im Fahrzeug liegen lassen. Rückgabe hier melden – das Büro bestätigt.'))}</p>
    ${liste.length ? `<div class="karte" id="sl-ma">${liste.map((s) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(s.nr)} · ${esc(s.bezeichnung)}${s.gemeldet ? ` <span class="marke grau">${esc(tx('Rückgabe gemeldet'))}</span>` : ''}</span>
      <span class="zeile-sub">${esc(s.kunde)} · ${esc(tx('seit {datum}', { datum: formatDatum(s.seit) }))}${s.rueckgabeBis ? ` · ${esc(tx('zurück bis {datum}', { datum: formatDatum(s.rueckgabeBis) }))}` : ''}</span></span>
      ${!s.gemeldet && baustellen.length ? `<button type="button" class="btn klein sekundaer" data-sl-rueck="${esc(s.id)}">${esc(tx('Zurückgeben'))}</button>` : ''}</div>`).join('')}</div>` : `<p class="mute">${esc(tx('Du hast keine Schlüssel.'))}</p>`}
    ${liste.length && !baustellen.length ? ohneBaustelle() : ''}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelectorAll('[data-sl-rueck]').forEach((b) => b.addEventListener('click', () => {
    const s = liste.find((x) => x.id === b.dataset.slRueck);
    const sh = sheet(`<h3>🔑 ${esc(s.nr)} ${esc(tx('zurückgeben'))}</h3><form id="slr-f" class="stack">
      <div class="chips-wrap">${[['buero', 'Ins Büro gebracht'], ['kunde', 'Dem Kunden gegeben'], ['verloren', 'Verloren']].map(([k, t], i) => `<label class="chip-radio"><input type="radio" name="wohin" value="${k}" ${i === 0 ? 'checked' : ''}><span>${esc(tx(t))}</span></label>`).join('')}</div>
      <label class="feld"><span>${esc(tx('Notiz (optional)'))}</span><input name="notiz" maxlength="200"></label>
      <button class="btn block" type="submit">${esc(tx('Ans Büro senden'))}</button></form>`);
    sh.querySelector('#slr-f').addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = formularDaten(e.target);
      try {
        await sendeNotiz({ baustellen, maId, nutzer, name, daten: { schluesselRueckgabe: { id: s.id, wohin: d.wohin, notiz: d.notiz }, schluesselNr: s.nr } });
        schliesseSheet();
        toast(tx('Ans Büro gemeldet'), 'ok');
        location.hash = '#/';
      } catch (err) { toast(fehlerText(err), 'fehler'); }
    });
  }));
}

async function renderPsaMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const [baustellen, stand] = await Promise.all([baustellenFuer(maId), meinStand(maId)]);
  const psa = stand.psa || { teile: [], groessen: {}, wuensche: [] };
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🦺 ${esc(tx('Meine PSA & Kleidung'))}</h1>
    ${psa.teile.length ? `<div class="karte" id="psa-ma">${psa.teile.map((x) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(tx(PSA_NAME[x.art] || x.art))}${x.groesse ? ` · ${esc(x.groesse)}` : ''}</span>
      <span class="zeile-sub">${esc(tx('seit {datum}', { datum: formatDatum(x.datum) }))}${x.faellig ? ` · ${esc(tx(x.typ === 'pruefung' ? 'Prüfung' : 'Austausch'))} <span class="marke ${x.faellig < heute ? 'rot' : ''}">${esc(formatDatum(x.faellig))}</span>` : ''}</span></span></div>`).join('')}</div>` : `<p class="mute">${esc(tx('Noch nichts erfasst.'))}</p>`}
    ${psa.wuensche.length ? `<p class="mute klein">${esc(tx('Gewünscht: {liste}', { liste: psa.wuensche.map((w) => tx(PSA_NAME[w.art] || w.art)).join(', ') }))}</p>` : ''}
    <h2 class="h2">${esc(tx('Ersatz anfordern'))}</h2>
    ${baustellen.length ? `<form id="psaw-f" class="stack">
      <label class="feld"><span>${esc(tx('Was brauchst du?'))}</span><select name="art">${PSA_ARTEN.map(([k, n, gf]) => `<option value="${k}" data-g="${esc(psa.groessen?.[gf] || '')}">${esc(tx(n))}</option>`).join('')}</select></label>
      <label class="feld"><span>${esc(tx('Größe'))}</span><input name="groesse" maxlength="12"></label>
      <label class="feld"><span>${esc(tx('Grund'))}</span><input name="grund" required maxlength="300" placeholder="${esc(tx('z. B. kaputt, zu klein, verloren'))}"></label>
      <button class="btn block" type="submit">${esc(tx('Ans Büro senden'))}</button></form>` : ohneBaustelle()}
    <p class="mute klein">${esc(tx('Beschädigte Schutzausrüstung nicht weiter benutzen – sofort melden.'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const f = view.querySelector('#psaw-f');
  if (!f) return;
  const gr = () => { f.groesse.value = f.art.selectedOptions[0].dataset.g || ''; };
  f.art.addEventListener('change', gr);
  gr();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await sendeNotiz({ baustellen, maId, nutzer, name, daten: { psaWunsch: formularDaten(f) } });
      toast(tx('Ans Büro gemeldet'), 'ok');
      location.hash = '#/';
    } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
}

async function renderSchadenMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const [baustellen, fahrzeuge] = await Promise.all([baustellenFuer(maId), meineFahrzeuge(maId)]);
  const vorschlag = meldeProjektId(baustellen, heute);
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">💥 ${esc(tx('Schaden melden'))}</h1>
    <p class="hinweis-band">${esc(tx(PERSON_HINWEIS))}</p>
    ${baustellen.length ? `<form id="sd-f" class="stack">
      <div class="chips-wrap">${SCHADEN_ARTEN.map(([k, t], i) => `<label class="chip-radio"><input type="radio" name="art" value="${k}" ${i === 0 ? 'checked' : ''}><span>${SCHADEN_ICON[k]} ${esc(tx(t))}</span></label>`).join('')}</div>
      <label class="feld"><span>${esc(tx('Was ist beschädigt?'))}</span><input name="was" required maxlength="200" placeholder="${esc(tx('z. B. Parkett im Flur, Stoßstange hinten'))}"></label>
      <label class="feld"><span>${esc(tx('Wie ist es passiert?'))}</span><textarea name="hergang" required rows="4" maxlength="1500"></textarea></label>
      <div class="reihe"><label class="feld"><span>${esc(tx('Datum'))}</span><input type="date" name="datum" value="${esc(heute)}" max="${esc(heute)}"></label><label class="feld"><span>${esc(tx('Uhrzeit'))}</span><input type="time" name="uhrzeit"></label></div>
      <label class="feld"><span>${esc(tx('Auftrag'))}</span><select name="projektId">${baustellen.map((b) => `<option value="${esc(b.id)}" ${b.id === vorschlag ? 'selected' : ''}>${esc(b.titel)}</option>`).join('')}</select></label>
      ${fahrzeuge.length ? `<label class="feld sd-fahrzeug"><span>${esc(tx('Fahrzeug'))}</span><select name="fahrzeugId"><option value="">–</option>${fahrzeuge.map((x) => `<option value="${esc(x.id)}">${esc(x.name || x.kennzeichen || '')}</option>`).join('')}</select></label>` : ''}
      <label class="feld"><span>${esc(tx('Andere Beteiligte (Name, Kennzeichen, Versicherung)'))}</span><input name="gegner" maxlength="300"></label>
      <label class="feld"><span>${esc(tx('Zeugen'))}</span><input name="zeugen" maxlength="300"></label>
      <label class="check"><input type="checkbox" name="kundeInformiert"> ${esc(tx('Kunde ist informiert'))}</label>
      <label class="check"><input type="checkbox" name="personen"> ${esc(tx('Personen waren beteiligt'))}</label>
      <label class="feld"><span>${esc(tx('Fotos (bis zu 4)'))}</span><input type="file" name="fotos" accept="image/*" capture="environment" multiple></label>
      <button class="btn block" type="submit">${esc(tx('Ans Büro senden'))}</button>
    </form>` : ohneBaustelle()}
    <p class="mute klein">${esc(tx(SCHADEN_HINWEIS))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const form = view.querySelector('#sd-f');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const knopf = form.querySelector('button[type=submit]');
    const d = formularDaten(form);
    try {
      const fz = fahrzeuge.find((x) => x.id === d.fahrzeugId);
      const eingabe = { art: d.art, was: d.was, hergang: d.hergang, datum: d.datum, uhrzeit: d.uhrzeit, fahrzeugId: fz?.id || '', fahrzeugName: fz ? (fz.name || fz.kennzeichen || '') : '', gegner: d.gegner, zeugen: d.zeugen, kundeInformiert: !!d.kundeInformiert, personen: !!d.personen };
      schadenAusEingabe(eingabe, { heute });
      knopf.disabled = true;
      const fotos = [];
      const liste = [...(form.fotos.files || [])].slice(0, 4);
      if (liste.length) {
        if (!online()) toast(tx('Ohne Netz gehen die Fotos nicht mit – die Meldung wird ohne Fotos gesendet.'));
        else for (const f of liste) {
          const blob = await bildAlsBlob(f, dateien.inline ? { maxSeite: 900, qualitaet: 0.55 } : { maxSeite: 1600, qualitaet: 0.8 });
          const { pfad, url } = await dateien.hochladen(uid(), `Schaden ${name} ${d.datum}.jpg`, blob, 'image/jpeg');
          fotos.push({ url, pfad });
        }
      }
      await sendeNotiz({ baustellen, maId, nutzer, name, projektId: d.projektId, daten: { schaden: { ...eingabe, fotos } } });
      toast(online() ? tx('Ans Büro gemeldet') : tx('{text} – wird gesendet, sobald wieder Netz da ist', { text: tx('Gespeichert') }), 'ok');
      location.hash = '#/';
    } catch (err) { knopf.disabled = false; toast(fehlerText(err), 'fehler'); }
  });
}

/** Kunde nicht angetroffen: Uhrzeit, Wartezeit, was versucht wurde, Foto (z. B. Klingel, Zettel an der Tür). */
async function renderNichtDaMa({ view, nutzer, maId, name, abmelden, projektId = '' }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const baustellen = await baustellenFuer(maId);
  const vorschlag = baustellen.some((b) => b.id === projektId) ? projektId : meldeProjektId(baustellen, heute);
  const jetzt = new Date();
  const uhr = `${String(jetzt.getHours()).padStart(2, '0')}:${String(jetzt.getMinutes()).padStart(2, '0')}`;
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    ${projektId ? `<a href="#/b/${encodeURIComponent(projektId)}" class="mute klein">‹ ${esc(tx('Zurück'))}</a>` : ''}
    <h1 class="h1">🚪 ${esc(tx('Kunde nicht angetroffen'))}</h1>
    ${baustellen.length ? `<form id="na-f" class="stack">
      <label class="feld"><span>${esc(tx('Auftrag'))}</span><select name="projektId">${baustellen.map((b) => `<option value="${esc(b.id)}" ${b.id === vorschlag ? 'selected' : ''}>${esc(b.titel)}</option>`).join('')}</select></label>
      <div class="reihe"><label class="feld"><span>${esc(tx('Datum'))}</span><input type="date" name="datum" value="${esc(heute)}" max="${esc(heute)}"></label><label class="feld"><span>${esc(tx('Uhrzeit'))}</span><input type="time" name="uhrzeit" value="${esc(uhr)}" required></label></div>
      <label class="feld"><span>${esc(tx('Gewartet (Minuten)'))}</span><input type="number" name="wartezeit" min="0" max="240" step="5" value="15" inputmode="numeric"></label>
      <label class="check"><input type="checkbox" name="geklingelt" checked> ${esc(tx('Geklingelt'))}</label>
      <label class="check"><input type="checkbox" name="angerufen"> ${esc(tx('Angerufen'))}</label>
      <label class="check"><input type="checkbox" name="zettel"> ${esc(tx('Nachricht hinterlassen'))}</label>
      <label class="feld"><span>${esc(tx('Notiz'))}</span><input name="notiz" maxlength="400"></label>
      <label class="feld"><span>${esc(tx('Foto (z. B. Klingel, Hausnummer)'))}</span><input type="file" name="fotos" accept="image/*" capture="environment" multiple></label>
      <button class="btn block" type="submit">${esc(tx('Ans Büro senden'))}</button>
    </form>` : ohneBaustelle()}
    <p class="mute klein">${esc(tx('Das Büro entscheidet, ob eine Anfahrt berechnet oder ein neuer Termin vereinbart wird.'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const form = view.querySelector('#na-f');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const knopf = form.querySelector('button[type=submit]');
    const d = formularDaten(form);
    try {
      const eingabe = { datum: d.datum, uhrzeit: d.uhrzeit, wartezeit: d.wartezeit, geklingelt: !!d.geklingelt, angerufen: !!d.angerufen, zettel: !!d.zettel, notiz: d.notiz };
      nichtAngetroffenMeldung(eingabe);
      knopf.disabled = true;
      const fotos = [];
      const liste = [...(form.fotos.files || [])].slice(0, 3);
      if (liste.length) {
        if (!online()) toast(tx('Ohne Netz gehen die Fotos nicht mit – die Meldung wird ohne Fotos gesendet.'));
        else for (const f of liste) {
          const blob = await bildAlsBlob(f, dateien.inline ? { maxSeite: 900, qualitaet: 0.55 } : { maxSeite: 1600, qualitaet: 0.8 });
          const { pfad, url } = await dateien.hochladen(uid(), `Nicht angetroffen ${name} ${d.datum}.jpg`, blob, 'image/jpeg');
          fotos.push({ url, pfad });
        }
      }
      await sendeNotiz({ baustellen, maId, nutzer, name, projektId: d.projektId, daten: { nichtAngetroffen: { ...eingabe, fotos } } });
      toast(online() ? tx('Ans Büro gemeldet') : tx('{text} – wird gesendet, sobald wieder Netz da ist', { text: tx('Gespeichert') }), 'ok');
      location.hash = d.projektId ? `#/b/${encodeURIComponent(d.projektId)}` : '#/';
    } catch (err) { knopf.disabled = false; toast(fehlerText(err), 'fehler'); }
  });
}

async function renderFuehrerscheinMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const [baustellen, staende] = await Promise.all([baustellenFuer(maId), store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).catch(() => [])]);
  const fs = staende[0]?.fuehrerschein || null;
  const projektId = meldeProjektId(baustellen, heute);
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🪪 ${esc(tx('Führerscheinkontrolle'))}</h1>
    ${fs?.naechste ? `<p class="${fs.faellig ? 'hinweis-band warn' : 'mute'}">${esc(tx('Nächste Kontrolle: {datum}', { datum: formatDatum(fs.naechste) }))}</p>` : ''}
    ${fs?.eingereicht ? `<p class="hinweis-band">${esc(tx('Eingereicht – wird geprüft'))}</p>` : ''}
    ${projektId ? `<form id="fs-f" class="stack">
      <label class="feld"><span>📷 ${esc(tx('Vorderseite fotografieren'))}</span><input type="file" name="vorne" accept="image/*" capture="environment" required></label>
      <label class="feld"><span>📷 ${esc(tx('Rückseite fotografieren'))}</span><input type="file" name="hinten" accept="image/*" capture="environment"></label>
      <label class="feld"><span>${esc(tx('Klassen (z. B. B, BE)'))}</span><input name="klassen" maxlength="60" autocomplete="off"></label>
      <label class="feld"><span>${esc(tx('Gültig bis (falls auf der Karte)'))}</span><input type="date" name="ablauf"></label>
      <button class="btn block" type="submit">${esc(tx('Zur Kontrolle senden'))}</button>
    </form>` : `<p class="mute">${esc(tx('Dir ist gerade keine Baustelle zugeteilt.'))}</p>`}
    <p class="mute klein">${esc(tx('Das Büro prüft die Fotos, trägt die Kontrolle ein und löscht die Fotos danach.'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const form = view.querySelector('#fs-f');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const knopf = form.querySelector('button[type=submit]');
    const d = formularDaten(form);
    try {
      if (!online()) throw new Error(tx('Für die Fotos ist Internet nötig – bitte später senden.'));
      const dateienListe = [form.vorne.files?.[0], form.hinten.files?.[0]].filter(Boolean);
      if (!dateienListe.length) throw new Error(tx('Bitte den Führerschein fotografieren.'));
      knopf.disabled = true;
      const fotos = [];
      for (const [i, f] of dateienListe.entries()) {
        const blob = await bildAlsBlob(f, dateien.inline ? { maxSeite: 900, qualitaet: 0.55 } : { maxSeite: 1600, qualitaet: 0.8 });
        const { pfad, url } = await dateien.hochladen(uid(), `Fuehrerschein ${name} ${heute} ${i ? 'hinten' : 'vorne'}.jpg`, blob, 'image/jpeg');
        fotos.push({ url, pfad });
      }
      const m = meldung({ id: uid(), projektId, mitarbeiterId: maId, uid: nutzer.uid, name, art: 'notiz', daten: { fuehrerschein: { fotos, klassen: d.klassen, ablauf: d.ablauf } } });
      await store.put('meldungen', m);
      pushMelde('meldung', meldungPush(m, { text: m.daten.text }));
      toast(tx('Ans Büro gemeldet'), 'ok');
      location.hash = '#/';
    } catch (err) { knopf.disabled = false; toast(fehlerText(err), 'fehler'); }
  });
}

async function renderAbschottungMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const baustellen = await baustellenFuer(maId);
  const vorwahl = meldeProjektId(baustellen, heute);
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🧯 ${esc(tx('Brandschutz-Abschottung'))}</h1>
    ${baustellen.length ? `<form id="ab-f" class="stack">
      <label class="feld"><span>${esc(tx('Baustelle'))}</span><select name="projektId">${baustellen.map((b) => `<option value="${esc(b.id)}" ${b.id === vorwahl ? 'selected' : ''}>${esc(b.titel || b.name || '')}</option>`).join('')}</select></label>
      <label class="feld"><span>${esc(tx('Ort (Geschoss, Raum, Achse)'))}</span><input name="ort" required maxlength="120" autocomplete="off"></label>
      <div class="reihe"><label class="feld"><span>${esc(tx('Bauteil'))}</span><select name="bauteil">${Object.entries(AB_BAUTEILE).map(([k, t]) => `<option value="${k}">${esc(tx(t))}</option>`).join('')}</select></label>
        <label class="feld"><span>${esc(tx('Feuerwiderstand'))}</span><select name="klasse">${AB_KLASSEN.map((k) => `<option ${k === 'EI 90' ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>
      <label class="feld"><span>${esc(tx('System'))}</span><input name="system" required list="ab-sys" maxlength="120" autocomplete="off"><datalist id="ab-sys">${AB_SYSTEME.map((x) => `<option value="${esc(x)}">`).join('')}</datalist></label>
      <div class="reihe"><label class="feld"><span>${esc(tx('Hersteller'))}</span><input name="hersteller" maxlength="80"></label><label class="feld"><span>${esc(tx('Zulassung (abZ/aBG/ETA)'))}</span><input name="zulassung" maxlength="60"></label></div>
      <label class="feld"><span>${esc(tx('Kennzeichnungsschild-Nr.'))}</span><input name="schildNr" maxlength="40"></label>
      <label class="feld"><span>${esc(tx('Leitungen'))}</span><input name="leitungen" maxlength="200"></label>
      <label class="feld"><span>📷 ${esc(tx('Foto der Abschottung'))}</span><input type="file" name="foto" accept="image/*" capture="environment" required></label>
      <button class="btn block" type="submit">${esc(tx('Senden'))}</button>
    </form>` : `<p class="mute">${esc(tx('Dir ist gerade keine Baustelle zugeteilt.'))}</p>`}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const form = view.querySelector('#ab-f');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const knopf = form.querySelector('button[type=submit]');
    const d = formularDaten(form);
    try {
      if (!online()) throw new Error(tx('Für die Fotos ist Internet nötig – bitte später senden.'));
      const f = form.foto.files?.[0];
      if (!f) throw new Error(tx('Bitte die Abschottung fotografieren.'));
      knopf.disabled = true;
      const blob = await bildAlsBlob(f, dateien.inline ? { maxSeite: 900, qualitaet: 0.55 } : { maxSeite: 1600, qualitaet: 0.8 });
      const { pfad, url } = await dateien.hochladen(d.projektId, `Abschottung ${heute} ${uid().slice(0, 6)}.jpg`, blob, 'image/jpeg');
      const { projektId, foto, ...rest } = d;
      const m = meldung({ id: uid(), projektId, mitarbeiterId: maId, uid: nutzer.uid, name, art: 'notiz', daten: { abschottung: { ...rest, datum: heute, fotos: [{ url, pfad }] } } });
      await store.put('meldungen', m);
      pushMelde('meldung', meldungPush(m, { text: m.daten.text }));
      toast(tx('Ans Büro gemeldet'), 'ok');
      location.hash = '#/';
    } catch (err) { knopf.disabled = false; toast(fehlerText(err), 'fehler'); }
  });
}

/** Runde 23: Prüfung der Sicherheitsbeleuchtung beim Kunden melden (landet im Prüfbuch). */
async function renderNotlichtMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const baustellen = await baustellenFuer(maId);
  const vorwahl = meldeProjektId(baustellen, heute);
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🔦 ${esc(tx('Notlicht-Prüfung'))}</h1>
    ${baustellen.length ? `<form id="nl-f" class="stack">
      <label class="feld"><span>${esc(tx('Baustelle'))}</span><select name="projektId">${baustellen.map((b) => `<option value="${esc(b.id)}" ${b.id === vorwahl ? 'selected' : ''}>${esc(b.titel || b.name || '')}</option>`).join('')}</select></label>
      <label class="feld"><span>${esc(tx('Prüfung'))}</span><select name="art"><option value="monat">${esc(tx('Funktionsprüfung (monatlich)'))}</option><option value="jahr">${esc(tx('Betriebsdauer (jährlich)'))}</option></select></label>
      <label class="feld"><span>${esc(tx('Defekte Leuchten (Nr.)'))}</span><input name="defekte" maxlength="200" inputmode="numeric" autocomplete="off" placeholder="3, 7"></label>
      <label class="feld"><span>${esc(tx('Gemessene Betriebsdauer (Minuten)'))}</span><input name="dauerMin" inputmode="numeric" maxlength="5"></label>
      <label class="feld"><span>${esc(tx('Bemerkung'))}</span><input name="bemerkung" maxlength="300"></label>
      <button class="btn block" type="submit">${esc(tx('Senden'))}</button>
    </form>` : `<p class="mute">${esc(tx('Dir ist gerade keine Baustelle zugeteilt.'))}</p>`}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const form = view.querySelector('#nl-f');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { projektId, ...rest } = formularDaten(form);
    try {
      if (rest.art === 'jahr' && !String(rest.dauerMin || '').trim()) throw new Error(tx('Bitte die gemessene Betriebsdauer eintragen.'));
      const m = meldung({ id: uid(), projektId, mitarbeiterId: maId, uid: nutzer.uid, name, art: 'notiz', daten: { notlicht: rest } });
      await store.put('meldungen', m);
      pushMelde('meldung', meldungPush(m, { text: m.daten.text }));
      toast(tx('Ans Büro gemeldet'), 'ok');
      location.hash = '#/';
    } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
}

function qrSvgMa(text) {
  const { groesse, dunkel } = qrMatrix(text);
  const rand = 4;
  let pfad = '';
  for (let r = 0; r < groesse; r++) for (let c = 0; c < groesse; c++) if (dunkel(r, c)) pfad += `M${c + rand} ${r + rand}h1v1h-1z`;
  const g = groesse + 2 * rand;
  return `<svg viewBox="0 0 ${g} ${g}" role="img" aria-label="QR" shape-rendering="crispEdges" style="width:100%;height:auto"><rect width="${g}" height="${g}" fill="#fff"/><path d="${pfad}" fill="#000"/></svg>`;
}

async function renderAusweisMa({ view, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const staende = await store.abfrage('urlaubskonten', 'mitarbeiterId', '==', maId).catch(() => []);
  const a = staende[0]?.ausweis || null;
  const abgelaufen = a && !a.gesperrt && a.gueltigBis < heute;
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🆔 ${esc(tx('Firmenausweis'))}</h1>
    ${a ? `<div class="karte" id="aw-karte" style="padding:16px;text-align:center;${a.gesperrt || abgelaufen ? 'opacity:.55;' : ''}">
      <b style="font-size:1.15em">${esc(a.firma)}</b>
      ${a.fotoUrl ? `<div style="margin:12px auto"><img src="${esc(a.fotoUrl)}" alt="" style="width:140px;height:175px;object-fit:cover;border-radius:8px"></div>` : ''}
      <div style="font-size:1.3em;font-weight:700">${esc(a.name)}</div>
      ${a.funktion ? `<div class="mute">${esc(a.funktion)}</div>` : ''}
      <div class="mute klein" style="margin-top:6px">${esc(a.nr)}</div>
      <div style="margin:8px 0;font-weight:600" id="aw-gueltig">${a.gesperrt ? `⛔ ${esc(tx('Ausweis gesperrt – bitte im Büro melden.'))}` : abgelaufen ? `⛔ ${esc(tx('Abgelaufen – bitte im Büro melden.'))}` : `✓ ${esc(tx('Gültig bis {datum}', { datum: formatDatum(a.gueltigBis) }))}`}</div>
      <div style="max-width:220px;margin:0 auto">${qrSvgMa(a.qr || '')}</div>
      ${a.telefon ? `<div class="mute klein" style="margin-top:6px">☎ ${esc(a.telefon)}</div>` : ''}
    </div>
    <p class="mute klein">${esc(tx('Gilt nur zusammen mit Personalausweis oder Pass.'))}</p>` : `<p class="mute">${esc(tx('Noch kein Firmenausweis – das Büro stellt ihn aus.'))}</p>`}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
}

async function renderEinarbeitungMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const [baustellen, stand] = await Promise.all([baustellenFuer(maId), meinStand(maId)]);
  const e = stand.einarbeitung;
  const punkte = e?.punkte || [];
  const fertig = punkte.filter((p) => p.erledigt).length;
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🧭 ${esc(tx('Meine Einarbeitung'))}</h1>
    ${e ? `<p class="mute klein" style="margin-top:-6px">${esc(tx('{fertig} von {gesamt} erledigt', { fertig, gesamt: punkte.length }))}${e.pate ? ` · ${esc(tx('Dein Pate: {name}', { name: e.pate }))}` : ''}</p>
      <div class="fortschritt"><span style="width:${punkte.length ? Math.round((fertig / punkte.length) * 100) : 0}%"></span></div>
      <div class="karte" id="ea-ma">${punkte.map((p) => `<div class="zeile"><span class="aufgabe-icon" aria-hidden="true">${p.erledigt ? '✅' : p.gemeldet ? '📤' : '⬜'}</span><span class="zeile-main"><span class="zeile-titel">${esc(tx(p.text))}</span><span class="zeile-sub">${esc(tx(p.gruppe))}</span></span>
        ${!p.erledigt && !p.gemeldet && baustellen.length ? `<button type="button" class="btn klein sekundaer" data-ea-ma="${esc(p.id)}">✓ ${esc(tx('Erledigt'))}</button>` : ''}</div>`).join('')}</div>
      ${!baustellen.length ? ohneBaustelle() : ''}` : `<p class="mute">${esc(tx('Keine Einarbeitung angelegt.'))}</p>`}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelectorAll('[data-ea-ma]').forEach((b) => b.addEventListener('click', async () => {
    const p = punkte.find((x) => x.id === b.dataset.eaMa);
    b.disabled = true;
    try {
      await sendeNotiz({ baustellen, maId, nutzer, name, daten: { einarbeitung: { punktId: p.id }, punktText: p.text } });
      toast(tx('Ans Büro gemeldet'), 'ok');
      b.replaceWith(Object.assign(document.createElement('span'), { className: 'marke grau', textContent: tx('gemeldet') }));
    } catch (err) { b.disabled = false; toast(fehlerText(err), 'fehler'); }
  }));
}

const IDEE_STATUS_TEXT = { neu: 'eingereicht', geprueft: 'wird geprüft', umgesetzt: 'umgesetzt', abgelehnt: 'nicht umgesetzt' };

async function renderIdeeMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const [baustellen, stand] = await Promise.all([baustellenFuer(maId), meinStand(maId)]);
  const meine = Object.entries(stand.ideen || {}).map(([id, x]) => ({ id, ...x })).sort((a, b) => String(b.am).localeCompare(String(a.am)));
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">💡 ${esc(tx('Idee einreichen'))}</h1>
    <p class="mute klein" style="margin-top:-6px">${esc(tx('Was könnten wir besser machen? Jede Idee wird gelesen und beantwortet.'))}</p>
    ${baustellen.length ? `<form id="idee-f" class="stack">
      <label class="feld"><span>${esc(tx('Bereich'))}</span><select name="kategorie">${IDEE_KATEGORIEN.map(([k, t]) => `<option value="${k}">${IDEE_ICON[k]} ${esc(tx(t))}</option>`).join('')}</select></label>
      <label class="feld"><span>${esc(tx('Titel'))}</span><input name="titel" required maxlength="100"></label>
      <label class="feld"><span>${esc(tx('Deine Idee'))}</span><textarea name="text" required rows="4" maxlength="1500"></textarea></label>
      <button class="btn block" type="submit">${esc(tx('Ans Büro senden'))}</button></form>` : ohneBaustelle()}
    ${meine.length ? `<h2 class="h2">${esc(tx('Meine Ideen'))}</h2><div class="karte" id="ideen-ma">${meine.map((i) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${IDEE_ICON[i.kategorie] || '💡'} ${esc(i.titel)} <span class="marke ${i.status === 'umgesetzt' ? 'ok' : i.status === 'abgelehnt' ? 'grau' : ''}">${esc(tx(IDEE_STATUS_TEXT[i.status] || i.status))}</span></span>
      <span class="zeile-sub">${esc(formatDatum(i.am))}${i.antwort ? ` · ${esc(i.antwort)}` : ''}${i.praemie ? ` · ${esc(tx('Prämie {betrag} €', { betrag: Number(i.praemie).toFixed(2).replace('.', ',') }))}` : ''}</span></span></div>`).join('')}</div>` : ''}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelector('#idee-f')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await sendeNotiz({ baustellen, maId, nutzer, name, daten: { idee: formularDaten(e.target) } });
      toast(tx('Danke! Ans Büro gemeldet'), 'ok');
      location.hash = '#/';
    } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
}

// --- Runde 13: Entsorgung, Gesprächsvorbereitung, Gerätereservierung ----------
async function renderEntsorgungMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const baustellen = await baustellenFuer(maId);
  const vorschlag = meldeProjektId(baustellen, heute);
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">♻️ ${esc(tx('Schrott / Entsorgung'))}</h1>
    <p class="mute klein" style="margin-top:-6px">${esc(tx('Was hast du abgegeben? Foto vom Wiege- oder Übernahmeschein nicht vergessen.'))}</p>
    ${baustellen.length ? `<form id="ent-ma" class="stack">
      <label class="feld"><span>${esc(tx('Auftrag'))}</span><select name="projektId">${baustellen.map((b) => `<option value="${esc(b.id)}" ${b.id === vorschlag ? 'selected' : ''}>${esc(b.titel)}</option>`).join('')}</select></label>
      <div class="chips-wrap">${ENTSORGUNG_ARTEN.map(([k, t, i], n) => `<label class="chip-radio"><input type="radio" name="art" value="${k}" ${n === 0 ? 'checked' : ''}><span>${i} ${esc(tx(t))}</span></label>`).join('')}</div>
      <div class="reihe"><label class="feld"><span>${esc(tx('Menge'))}</span><input name="menge" inputmode="decimal" required></label>
        <label class="feld"><span>${esc(tx('Einheit'))}</span><select name="einheit">${ENTSORGUNG_EINHEITEN.map((e) => `<option>${e}</option>`).join('')}</select></label></div>
      <div class="reihe"><label class="feld"><span>${esc(tx('Kosten (€)'))}</span><input name="kosten" inputmode="decimal"></label>
        <label class="feld"><span>${esc(tx('Erlös (€)'))}</span><input name="erloes" inputmode="decimal"></label></div>
      <div class="reihe"><label class="feld"><span>${esc(tx('Wo abgegeben?'))}</span><input name="entsorger" maxlength="80"></label>
        <label class="feld"><span>${esc(tx('Schein-Nr.'))}</span><input name="nachweisNr" maxlength="60"></label></div>
      <label class="feld"><span>${esc(tx('Datum'))}</span><input type="date" name="datum" value="${esc(heute)}" max="${esc(heute)}"></label>
      <label class="feld"><span>${esc(tx('Fotos (bis zu 3)'))}</span><input type="file" name="fotos" accept="image/*" capture="environment" multiple></label>
      <button class="btn block" type="submit">${esc(tx('Ans Büro senden'))}</button></form>` : ohneBaustelle()}
    <p class="mute klein">${esc(tx(ENTSORGUNG_HINWEIS))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const form = view.querySelector('#ent-ma');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const knopf = form.querySelector('button[type=submit]');
    const d = formularDaten(form);
    try {
      const eingabe = { art: d.art, menge: d.menge, einheit: d.einheit, kosten: d.kosten, erloes: d.erloes, entsorger: d.entsorger, nachweisNr: d.nachweisNr, datum: d.datum };
      entsorgungAusEingabe(eingabe, { heute });
      knopf.disabled = true;
      const fotos = [];
      const liste = [...(form.fotos.files || [])].slice(0, 3);
      if (liste.length) {
        if (!online()) toast(tx('Ohne Netz gehen die Fotos nicht mit – die Meldung wird ohne Fotos gesendet.'));
        else for (const f of liste) {
          const blob = await bildAlsBlob(f, dateien.inline ? { maxSeite: 900, qualitaet: 0.55 } : { maxSeite: 1600, qualitaet: 0.8 });
          const { pfad, url } = await dateien.hochladen(uid(), `Entsorgung ${name} ${d.datum}.jpg`, blob, 'image/jpeg');
          fotos.push({ url, pfad });
        }
      }
      await sendeNotiz({ baustellen, maId, nutzer, name, projektId: d.projektId, daten: { entsorgung: { ...eingabe, fotos } } });
      toast(tx('Ans Büro gemeldet'), 'ok');
      location.hash = '#/';
    } catch (err) { knopf.disabled = false; toast(fehlerText(err), 'fehler'); }
  });
}

async function renderGespraechMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const [baustellen, stand] = await Promise.all([baustellenFuer(maId), meinStand(maId)]);
  const g = stand.gespraech;
  const ziele = stand.ziele || [];
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🗣 ${esc(tx('Mitarbeitergespräch'))}</h1>
    ${g ? `<p class="mute" style="margin-top:-6px">${esc(tx(GESPRAECH_ART_TEXT[g.art] || 'Gespräch'))} · ${esc(formatDatum(g.datum))}${g.uhrzeit ? ` ${esc(g.uhrzeit)}` : ''}${g.ort ? ` · ${esc(g.ort)}` : ''}</p>
      ${g.vorbereitet ? `<p class="hinweis-band">✓ ${esc(tx('Deine Vorbereitung ist beim Büro.'))}</p>` : ''}
      ${baustellen.length ? `<p class="mute klein">${esc(tx('Bereite dich vor: Was dir wichtig ist, kannst du hier vorab notieren. Alles ist freiwillig.'))}</p>
      <form id="gs-ma" class="stack">${(g.fragen || []).map((f) => `<label class="feld"><span>${esc(tx(f.t))}</span><textarea name="a_${esc(f.k)}" rows="2" maxlength="800"></textarea></label>`).join('')}
        <button class="btn block" type="submit">${esc(tx(g.vorbereitet ? 'Erneut senden' : 'Ans Büro senden'))}</button></form>
      <p class="mute klein">${esc(tx('Bitte keine Angaben zu Krankheiten oder Gesundheit.'))}</p>` : ohneBaustelle()}`
    : `<p class="mute">${esc(tx('Zurzeit ist kein Gespräch geplant.'))}</p>`}
    ${ziele.length ? `<h2 class="h2">${esc(tx('Meine Ziele'))}</h2><div class="karte" id="ziele-ma">${ziele.map((z) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${z.erreicht ? '✅' : '🎯'} ${esc(z.text)}</span>${z.bis ? `<span class="zeile-sub">${esc(tx('bis {datum}', { datum: formatDatum(z.bis) }))}</span>` : ''}</span></div>`).join('')}</div>` : ''}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelector('#gs-ma')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    const antworten = Object.fromEntries(Object.entries(d).filter(([k, v]) => k.startsWith('a_') && String(v).trim()).map(([k, v]) => [k.slice(2), v]));
    try {
      await sendeNotiz({ baustellen, maId, nutzer, name, daten: { gespraech: { gespraechId: g.id, antworten }, gespraechArt: g.art } });
      toast(tx('Ans Büro gemeldet'), 'ok');
      location.hash = '#/';
    } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
}
const GESPRAECH_ART_TEXT = { jahr: 'Jahresgespräch', probezeit: 'Probezeitgespräch', feedback: 'Feedbackgespräch' };

async function renderReservierenMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const heute = heuteIso();
  const [baustellen, stand] = await Promise.all([baustellenFuer(maId), meinStand(maId)]);
  const geraete = stand.reservierbar || [];
  const meine = stand.reservierungen || [];
  const belegtText = (w) => (w.belegt || []).map((b) => `${formatDatum(b.von)}${b.bis !== b.von ? `–${formatDatum(b.bis)}` : ''}${b.ich ? ` (${tx('ich')})` : ''}`).join(', ');
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">📅 ${esc(tx('Gerät reservieren'))}</h1>
    ${meine.length ? `<h2 class="h2">${esc(tx('Meine Reservierungen'))}</h2><div class="karte" id="res-meine">${meine.map((r) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(r.geraet)}</span><span class="zeile-sub">${esc(formatDatum(r.von))}${r.bis !== r.von ? ` – ${esc(formatDatum(r.bis))}` : ''}</span></span></div>`).join('')}</div>` : ''}
    ${geraete.length ? `<div class="karte" id="res-geraete">${geraete.map((w) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(w.name)}${w.gesperrt ? ` <span class="marke warn">${esc(tx('Prüfung abgelaufen'))}</span>` : ''}</span><span class="zeile-sub">${w.belegt?.length ? `${esc(tx('belegt'))}: ${esc(belegtText(w))}` : esc(tx('frei'))}</span></span></div>`).join('')}</div>
      ${baustellen.length ? `<form id="res-ma" class="stack" style="margin-top:12px">
        <label class="feld"><span>${esc(tx('Gerät'))}</span><select name="geraetId">${geraete.filter((w) => !w.gesperrt).map((w) => `<option value="${esc(w.id)}">${esc(w.name)}</option>`).join('')}</select></label>
        <div class="reihe"><label class="feld"><span>${esc(tx('Von'))}</span><input type="date" name="von" value="${esc(heute)}" min="${esc(heute)}" required></label><label class="feld"><span>${esc(tx('Bis'))}</span><input type="date" name="bis" value="${esc(heute)}" min="${esc(heute)}"></label></div>
        <label class="feld"><span>${esc(tx('Auftrag'))}</span><select name="projektId">${baustellen.map((b) => `<option value="${esc(b.id)}">${esc(b.titel)}</option>`).join('')}</select></label>
        <button class="btn block" type="submit">${esc(tx('Reservieren'))}</button>
        <p class="mute klein">${esc(tx('Das Büro bestätigt – bei Doppelbelegung bekommst du Bescheid.'))}</p></form>` : ohneBaustelle()}`
    : `<p class="mute">${esc(tx('Keine Geräte zum Reservieren freigegeben.'))}</p>`}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelector('#res-ma')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    const w = geraete.find((x) => x.id === d.geraetId);
    const b = baustellen.find((x) => x.id === d.projektId);
    try {
      const ueberschneidung = (w?.belegt || []).find((x) => x.von <= (d.bis || d.von) && d.von <= x.bis);
      if (ueberschneidung) throw new Error(tx('Das Gerät ist in diesem Zeitraum schon belegt.'));
      await sendeNotiz({ baustellen, maId, nutzer, name, projektId: d.projektId, daten: { reservierung: { geraetId: d.geraetId, von: d.von, bis: d.bis || d.von, projektId: d.projektId, projektName: b?.titel || '' }, geraetName: w?.name || '' } });
      toast(tx('Ans Büro gemeldet'), 'ok');
      location.hash = '#/';
    } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
}

// --- Runde 14: Inventur zählen, Geräte prüfen, Schulungen ---------------------
async function renderInventurMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const [baustellen, stand] = await Promise.all([baustellenFuer(maId), meinStand(maId)]);
  const inv = stand.inventur;
  const entwurfKey = (fz) => `kk-inventur:${inv?.id}:${fz}`;
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">📋 ${esc(tx('Inventur'))}</h1>
    ${inv ? `<p class="mute" style="margin-top:-12px">${esc(tx('Stichtag {datum} – bitte zählen, was wirklich im Fahrzeug ist.', { datum: formatDatum(inv.stichtag) }))}</p>
      ${inv.fahrzeuge.map((fz) => {
        let entwurf = {};
        try { entwurf = JSON.parse(localStorage.getItem(entwurfKey(fz.id)) || '{}'); } catch { entwurf = {}; }
        return `<h2 class="h2">🚐 ${esc(fz.name)}</h2>
        <form class="karte inv-ma" data-fz="${esc(fz.id)}" style="padding:4px 0">
          ${fz.artikel.length ? fz.artikel.map((a) => `<div class="zeile io-zeile"><span class="zeile-main"><span class="zeile-titel">${esc(a.name)}</span>${a.ist !== undefined ? `<span class="zeile-sub">${esc(tx('Büro hat: {n}', { n: formatMenge(a.ist) }))}</span>` : ''}</span><input class="eingabe io-menge" name="${esc(a.id)}" inputmode="decimal" value="${esc(entwurf[a.id] ?? '')}" placeholder="${esc(a.einheit)}" aria-label="${esc(a.name)}"></div>`).join('') : `<p class="mute" style="padding:8px 12px">${esc(tx('Kein Material im Fahrzeug erfasst.'))}</p>`}
          ${fz.artikel.length ? (baustellen.length ? `<div style="padding:8px 12px"><button class="btn block" type="submit">${esc(tx('Zählung senden'))}</button></div>` : ohneBaustelle()) : ''}
        </form>`;
      }).join('')}
      <p class="mute klein">${esc(tx('Leer lassen, was du nicht gezählt hast. Deine Eingaben bleiben gespeichert, bis du sendest.'))}</p>`
    : `<p class="mute">${esc(tx('Gerade keine Inventur für dein Fahrzeug.'))}</p>`}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelectorAll('.inv-ma').forEach((form) => {
    form.addEventListener('input', () => { try { localStorage.setItem(entwurfKey(form.dataset.fz), JSON.stringify(formularDaten(form))); } catch { /* voll */ } });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fz = inv.fahrzeuge.find((x) => x.id === form.dataset.fz);
      try {
        const daten = inventurMeldung({ inventurId: inv.id, fahrzeugId: fz.id, zaehlung: formularDaten(form) }, inv);
        await sendeNotiz({ baustellen, maId, nutzer, name, daten: { inventur: daten } });
        try { localStorage.removeItem(entwurfKey(fz.id)); } catch { /* egal */ }
        toast(tx('Ans Büro gemeldet'), 'ok');
        location.hash = '#/';
      } catch (err) { toast(fehlerText(err), 'fehler'); }
    });
  });
}

async function renderGeraeteMa({ view, nutzer, maId, name, abmelden, projektId, gpId }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const baustellen = await baustellenFuer(maId);
  const b = baustellen.find((x) => x.id === projektId);
  const gp = (b?.geraete || []).find((x) => x.id === gpId) || (b?.geraete || [])[0];
  if (!b || !gp) { view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Diese Geräteprüfung ist nicht mehr offen.'))}</p>`; view.querySelector('#abmelden').addEventListener('click', abmelden); return; }
  const key = `kk-geraete:${gp.id}`;
  let entwurf = {};
  try { entwurf = JSON.parse(localStorage.getItem(key) || '{}'); } catch { entwurf = {}; }
  const speichereEntwurf = () => { try { localStorage.setItem(key, JSON.stringify(entwurf)); } catch { /* voll */ } };
  const MARKE = { ok: `✓ ${tx('bestanden')}`, mangel: `⚠ ${tx('nicht bestanden')}`, offen: tx('offen'), fehlt: tx('nicht auffindbar') };
  const zeichne = () => {
    const alle = [...gp.geraete.map((g) => ({ ...g, ...(entwurf[g.id] || {}) })), ...Object.entries(entwurf).filter(([k]) => k.startsWith('neu-')).map(([id, g]) => ({ id, ...g, neu: true }))];
    const geaendert = Object.keys(entwurf).length;
    view.innerHTML = `${kopfzeile(name)}${reiter('')}
      <a class="link-btn" href="#/b/${encodeURIComponent(b.id)}">‹ ${esc(b.titel)}</a>
      <h1 class="h1">🔌 ${esc(tx('Geräteprüfung'))}</h1>
      <p class="mute" style="margin-top:-12px">${esc([gp.bereich, formatDatum(gp.datum)].filter(Boolean).join(' · '))}</p>
      <div class="karte" id="gm-liste">${alle.map((g) => { const st = bewerteGeraet(g).status; return `<button type="button" class="zeile" data-g="${esc(g.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(g.nr ? `${g.nr} · ` : '')}${esc(g.bezeichnung || tx('Gerät'))}${entwurf[g.id] ? ' ✎' : ''}</span><span class="zeile-sub">${esc([g.standort, g.typ, g.plakette ? `${tx('Plakette')} ${g.plakette}` : ''].filter(Boolean).join(' · '))}</span></span><span class="marke ${st === 'ok' ? 'ok' : st === 'mangel' ? 'rot' : 'grau'}">${esc(MARKE[st] || st)}</span></button>`; }).join('')}</div>
      <div class="stack" style="margin-top:10px">
        <button type="button" class="btn sekundaer block" id="gm-neu">＋ ${esc(tx('Gerät hinzufügen'))}</button>
        <button type="button" class="btn block" id="gm-senden" ${geaendert ? '' : 'disabled'}>${esc(tx('{n} Geräte ans Büro senden', { n: geaendert }))}</button>
      </div>
      <p class="mute klein">${esc(tx('Messwerte werden erst gespeichert, wenn du sendest – bis dahin bleiben sie auf dem Handy.'))}</p>`;
    view.querySelector('#abmelden').addEventListener('click', abmelden);
    view.querySelectorAll('[data-g]').forEach((x) => x.addEventListener('click', () => geraetForm(alle.find((g) => g.id === x.dataset.g))));
    view.querySelector('#gm-neu').addEventListener('click', () => geraetForm({ id: `neu-${uid()}`, neu: true, schutzklasse: 'I' }));
    view.querySelector('#gm-senden').addEventListener('click', async () => {
      try {
        const geraete = Object.entries(entwurf).map(([id, g]) => (id.startsWith('neu-') ? { ...g } : { id, ...g }));
        await sendeNotiz({ baustellen, maId, nutzer, name, projektId: b.id, daten: { geraete: { gpId: gp.id, geraete } } });
        entwurf = {};
        try { localStorage.removeItem(key); } catch { /* egal */ }
        toast(tx('Ans Büro gemeldet'), 'ok');
        location.hash = `#/b/${encodeURIComponent(b.id)}`;
      } catch (err) { toast(fehlerText(err), 'fehler'); }
    });
  };
  const geraetForm = (g) => {
    const okM = (n) => `<select name="${n}"><option value="">–</option><option value="ok" ${g[n] === 'ok' ? 'selected' : ''}>${esc(tx('i. O.'))}</option><option value="mangel" ${g[n] === 'mangel' ? 'selected' : ''}>${esc(tx('Mangel'))}</option></select>`;
    const mess = (n, label, einheit) => `<label class="feld"><span>${label} <small>(${einheit})</small></span><input name="${n}" inputmode="decimal" value="${esc(g[n] || '')}"></label>`;
    const sh = sheet(`<h3>${esc(g.bezeichnung || tx('Neues Gerät'))}</h3>
      <form id="gm-f" class="stack">
        ${g.neu ? `<div class="reihe"><label class="feld"><span>${esc(tx('Inv.-Nr.'))}</span><input name="nr" value="${esc(g.nr || '')}"></label><label class="feld"><span>${esc(tx('Bezeichnung'))}</span><input name="bezeichnung" required value="${esc(g.bezeichnung || '')}"></label></div>
          <div class="reihe"><label class="feld"><span>${esc(tx('Standort'))}</span><input name="standort" value="${esc(g.standort || '')}"></label><label class="feld"><span>${esc(tx('Schutzklasse'))}</span><select name="schutzklasse">${SCHUTZKLASSEN.map((k) => `<option ${g.schutzklasse === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label></div>
          <div class="reihe"><label class="feld"><span>${esc(tx('Hersteller'))}</span><input name="hersteller" value="${esc(g.hersteller || '')}"></label><label class="feld"><span>${esc(tx('Serien-Nr.'))}</span><input name="seriennr" value="${esc(g.seriennr || '')}"></label></div>` : `<p class="mute" style="margin-top:-8px">${esc([g.nr, g.standort, g.schutzklasse ? `SK ${g.schutzklasse}` : ''].filter(Boolean).join(' · '))}</p>`}
        <div class="reihe"><label class="feld"><span>${esc(tx('Sichtprüfung'))}</span>${okM('sicht')}</label><label class="feld"><span>${esc(tx('Funktionsprüfung'))}</span>${okM('funktion')}</label></div>
        <div class="reihe vier">${mess('rpe', 'R<sub>PE</sub>', 'Ω')}${mess('riso', 'R<sub>iso</sub>', 'MΩ')}${mess('ipe', 'I<sub>PE</sub>', 'mA')}${mess('ib', 'I<sub>B</sub>', 'mA')}</div>
        <div class="reihe"><label class="feld"><span>${esc(tx('Urteil'))}</span><select name="urteil"><option value="">${esc(tx('automatisch'))}</option><option value="ok" ${g.urteil === 'ok' ? 'selected' : ''}>${esc(tx('bestanden'))}</option><option value="mangel" ${g.urteil === 'mangel' ? 'selected' : ''}>${esc(tx('nicht bestanden'))}</option><option value="fehlt" ${g.urteil === 'fehlt' ? 'selected' : ''}>${esc(tx('nicht auffindbar'))}</option></select></label><label class="feld"><span>${esc(tx('Prüfplakette Nr.'))}</span><input name="plakette" maxlength="30" value="${esc(g.plakette || '')}"></label></div>
        <label class="feld"><span>${esc(tx('Bemerkung'))}</span><input name="bemerkung" maxlength="300" value="${esc(g.bemerkung || '')}"></label>
        <button class="btn block" type="submit">${esc(tx('Übernehmen'))}</button>
        ${entwurf[g.id] ? `<button type="button" class="btn sekundaer block" id="gm-zurueck">${esc(tx('Eingabe verwerfen'))}</button>` : ''}
      </form>`);
    sh.querySelector('#gm-f').addEventListener('submit', (e) => {
      e.preventDefault();
      const d = formularDaten(e.target);
      const werte = Object.fromEntries(Object.entries(d).filter(([k]) => GERAETE_FELDER.includes(k) || g.neu));
      entwurf[g.id] = g.neu ? { ...werte } : werte;
      speichereEntwurf();
      schliesseSheet();
      zeichne();
    });
    sh.querySelector('#gm-zurueck')?.addEventListener('click', () => { delete entwurf[g.id]; speichereEntwurf(); schliesseSheet(); zeichne(); });
  };
  zeichne();
}

async function renderSchulungenMa({ view, nutzer, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}${reiter('')}<p class="mute">${esc(tx('Lade …'))}</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const [baustellen, stand] = await Promise.all([baustellenFuer(maId), meinStand(maId)]);
  const liste = stand.schulungen || [];
  view.innerHTML = `${kopfzeile(name)}${reiter('')}
    <h1 class="h1">🎓 ${esc(tx('Schulungen'))}</h1>
    ${liste.length ? `<div class="karte" id="sch-ma">${liste.map((s) => `<div class="zeile"><span class="aufgabe-icon" aria-hidden="true">${SCHULUNG_STATUS[s.status]?.icon || '🎓'}</span><span class="zeile-main"><span class="zeile-titel">${esc(s.titel)}</span><span class="zeile-sub">${esc([s.anbieter, s.ort, s.von ? `${formatDatum(s.von)}${s.bis && s.bis !== s.von ? `–${formatDatum(s.bis)}` : ''}` : '', tx(SCHULUNG_STATUS[s.status]?.name || '')].filter(Boolean).join(' · '))}</span></span></div>`).join('')}</div>` : `<p class="mute">${esc(tx('Noch keine Schulungen geplant.'))}</p>`}
    <h2 class="h2">💭 ${esc(tx('Schulung wünschen'))}</h2>
    ${baustellen.length ? `<form id="sch-wunsch" class="stack">
      <label class="feld"><span>${esc(tx('Welche Schulung?'))}</span><input name="titel" required maxlength="120" placeholder="${esc(tx('z. B. Wallbox, KNX, PV'))}"></label>
      <div class="reihe"><label class="feld"><span>${esc(tx('Anbieter (falls bekannt)'))}</span><input name="anbieter" maxlength="120"></label><label class="feld"><span>${esc(tx('Wann passt es?'))}</span><input name="zeitraum" maxlength="60"></label></div>
      <label class="feld"><span>${esc(tx('Warum?'))}</span><textarea name="grund" rows="2" maxlength="500"></textarea></label>
      <button class="btn block" type="submit">${esc(tx('Wunsch senden'))}</button>
    </form>` : ohneBaustelle()}`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelector('#sch-wunsch')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await sendeNotiz({ baustellen, maId, nutzer, name, daten: { schulungWunsch: formularDaten(e.target) } });
      toast(tx('Ans Büro gemeldet'), 'ok');
      location.hash = '#/';
    } catch (err) { toast(fehlerText(err), 'fehler'); }
  });
}

/** Gefahrstoff zu einer Leistung (Index in b.gefahrstoffe oder -1). */
function gsZuLeistung(b, l) {
  const t = `${l.bezeichnung || ''} ${l.beschreibung || ''}`.trim().slice(0, 80);
  return (b.gefahrstoffe || []).findIndex((g) => g.bei && (t.startsWith(g.bei) || g.bei.startsWith(String(l.bezeichnung || '').slice(0, 80))));
}

/** Betriebsanweisung eines Gefahrstoffs in der Mitarbeiter-App (Texte vom Büro, nicht übersetzt). */
function gefahrstoffSheet(g) {
  if (!g) return;
  sheet(`<h3>⚠️ ${esc(g.name)}</h3>
    <p class="mute" style="margin-top:-8px">${esc(tx('Betriebsanweisung'))}${g.signal ? ` · ${esc(tx(g.signal === 'gefahr' ? 'Gefahr' : 'Achtung'))}` : ''}</p>
    ${(g.anweisung || []).map((a) => `<h4 style="margin:12px 0 4px">${esc(tx(a.titel))}</h4><p class="text" style="margin:0;white-space:pre-wrap">${esc(a.text)}</p>`).join('')}
    <p class="mute klein" style="margin-top:14px">${esc(tx('Fragen? Bitte vor der Arbeit im Büro oder beim Vorarbeiter klären.'))}</p>
    <button type="button" class="btn block" id="gs-zu">${esc(tx('Verstanden'))}</button>`).querySelector('#gs-zu').addEventListener('click', schliesseSheet);
}
