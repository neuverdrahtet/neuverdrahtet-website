// Push-Benachrichtigungen aufs Handy (Web Push). Der Browser liefert ein Abo
// (Adresse beim Push-Dienst von Google/Apple/Mozilla + Schlüssel), das der
// KI-Server speichert; er verschickt verschlüsselte Nachrichten an alle
// passenden Geräte. Auf dem iPhone nur aus der installierten App
// (Home-Bildschirm, ab iOS 16.4).
import { DEMO_MODUS } from './config.js';
import { ki, kiServerBasis } from './ki.js';
import { esc, toast, sheet, schliesseSheet } from './ui.js';
import { t as tx } from './sprache.js';

const TEXTE = {
  meldung: ['Meldungen von der Baustelle', 'Mitarbeiter melden Material, Mängel, Fotos'],
  kunde: ['Kunde hat reagiert', 'Angebot angenommen/abgelehnt, Termin gebucht, online bezahlt'],
  anfrage: ['Neue Anfrage über die Website', 'Kontaktformular und Kostenrechner'],
  einplanung: ['Ich wurde eingeplant', 'Neuer oder geänderter Termin für mich'],
  chat: ['Chat-Nachrichten', 'Neue Nachricht zu einer Baustelle (Büro ↔ Team)'],
  aufgabe: ['Mir wurde eine Aufgabe zugewiesen', 'Jemand im Büro weist dir eine Aufgabe zu'],
  material: ['Material ist da', 'Mein angefordertes Material ist geliefert'],
  morgen: ['Guten Morgen', 'Jeden Morgen gegen 6 Uhr (Sommerzeit 7 Uhr): deine Termine und was ansteht'],
  budget: ['Stundenbudget', 'Ein Auftrag erreicht 80 % bzw. 100 % der kalkulierten Stunden'],
  woche: ['Wochenbericht', 'Montags früh: Umsatz, Angebote, offene Rechnungen, Stunden der Vorwoche'],
};

const istIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const istInstalliert = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** Leer, wenn Push hier geht - sonst der Grund in Klartext. */
export function pushHinweis() {
  if (DEMO_MODUS) return tx('Im Demo-Modus gibt es keine Benachrichtigungen.');
  if (!window.isSecureContext || !('serviceWorker' in navigator)) return tx('Benachrichtigungen gehen nur über https.');
  if (!('PushManager' in window) || !('Notification' in window)) {
    if (istIos() && !istInstalliert()) return tx('Auf dem iPhone/iPad: erst im Teilen-Menü „Zum Home-Bildschirm“ wählen und die App von dort öffnen (ab iOS 16.4).');
    return tx('Dieser Browser kann keine Benachrichtigungen empfangen.');
  }
  if (Notification.permission === 'denied') return tx('Benachrichtigungen sind für diese Seite blockiert. Bitte in den Browser- bzw. Handy-Einstellungen erlauben.');
  return '';
}

const b64 = (s) => {
  const t = String(s).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(t + '='.repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const gleich = (a, b) => a && b && a.byteLength === b.byteLength && new Uint8Array(a).every((x, i) => x === new Uint8Array(b)[i]);
const registrierung = () => navigator.serviceWorker.ready;
const geraet = () => {
  const ua = navigator.userAgent;
  const sys = /Android/.test(ua) ? 'Android' : istIos() ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Gerät';
  const br = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return [sys, br].filter(Boolean).join(' · ');
};

export async function pushStatus() {
  const sub = await (await registrierung()).pushManager.getSubscription();
  return { ...(await ki.push.status({ endpoint: sub?.endpoint || '' })), sub };
}

/** Einschalten bzw. Ereignisse ändern. */
export async function pushEinschalten(ereignisse) {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error(tx('Benachrichtigungen wurden nicht erlaubt.'));
  const { publicKey } = await ki.push.schluessel();
  const reg = await registrierung();
  let sub = await reg.pushManager.getSubscription();
  if (sub && !gleich(sub.options?.applicationServerKey, b64(publicKey))) { await sub.unsubscribe().catch(() => {}); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) });
  return ki.push.abo({ subscription: sub.toJSON(), ereignisse, geraet: geraet() });
}

export async function pushAusschalten() {
  const sub = await (await registrierung()).pushManager.getSubscription();
  if (!sub) return;
  await ki.push.abmelden({ endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

/**
 * Ereignis melden (Meldung ans Büro, Einplanung an Mitarbeiter, Chat). Läuft im
 * Hintergrund; ohne Netz oder Server passiert einfach nichts.
 */
export function pushMelde(art, { titel, text = '', url = '#/', mitarbeiterIds, projektId, empfaengerUid } = {}) {
  if (DEMO_MODUS || !navigator.onLine) return;
  ki.push.senden({ art, titel, text, url, mitarbeiterIds, projektId, empfaengerUid }).catch((err) => console.warn('Push:', err?.message || err));
}

/** Adresse, an die eine Kundenseite ihre Antwort meldet (wird im Link gespeichert). */
export async function pushMeldeUrl() {
  if (DEMO_MODUS) return '';
  try { const b = await kiServerBasis(); return b ? `${b}/api/push/kunde` : ''; } catch { return ''; }
}

/** Klick auf eine Benachrichtigung bei offener App: dorthin springen. */
let empfangAktiv = false;
export function pushEmpfang() {
  if (empfangAktiv || !('serviceWorker' in navigator)) return;
  empfangAktiv = true;
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.typ === 'kk-oeffne' && typeof e.data.url === 'string') {
      const ziel = new URL(e.data.url, location.href);
      if (ziel.origin === location.origin && ziel.hash.startsWith('#/')) location.hash = ziel.hash;
    }
  });
}

/** Einstellungen als Sheet: an/aus, welche Ereignisse, Test. */
export async function oeffnePushEinstellungen() {
  const hinweis = pushHinweis();
  if (hinweis) {
    sheet(`<h3>${esc(tx('Benachrichtigungen'))}</h3><p>${esc(hinweis)}</p><button type="button" class="btn sekundaer" data-zu>${esc(tx('Schließen'))}</button>`).querySelector('[data-zu]').addEventListener('click', schliesseSheet);
    return;
  }
  const s = sheet(`<h3>${esc(tx('Benachrichtigungen'))}</h3><p class="mute">${esc(tx('Lade …'))}</p>`);
  let st;
  try { st = await pushStatus(); } catch (err) {
    s.innerHTML = `<div class="sheet-griff"></div><h3>${esc(tx('Benachrichtigungen'))}</h3><p>${esc(tx(err.message))}</p>`;
    return;
  }
  s.innerHTML = `<div class="sheet-griff"></div>
    <h3>${esc(tx('Benachrichtigungen aufs Handy'))}</h3>
    <p class="mute klein">${esc(tx('Gilt für dieses Gerät ({geraet}). Auf jedem Handy/PC einzeln einschalten.', { geraet: geraet() }))}</p>
    <form id="push-form">
      ${st.moeglich.map((e) => `<label class="check"><input type="checkbox" name="e" value="${esc(e)}" ${st.ereignisse.includes(e) ? 'checked' : ''}> <span>${esc(tx(TEXTE[e]?.[0] || e))}<br><small class="mute">${esc(TEXTE[e]?.[1] ? tx(TEXTE[e][1]) : '')}</small></span></label>`).join('')}
      <div class="aktionen" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
        <button type="submit" class="btn">${esc(st.aktiv ? tx('Speichern') : tx('Einschalten'))}</button>
        ${st.aktiv ? `<button type="button" class="btn sekundaer" id="push-test">${esc(tx('Test senden'))}</button><button type="button" class="btn sekundaer" id="push-aus">${esc(tx('Ausschalten'))}</button>` : ''}
      </div>
    </form>
    ${istIos() ? `<p class="mute klein" style="margin-top:12px">${esc(tx('iPhone/iPad: funktioniert nur aus der App auf dem Home-Bildschirm.'))}</p>` : ''}`;
  s.querySelector('#push-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const wahl = [...s.querySelectorAll('input[name=e]:checked')].map((x) => x.value);
    try {
      if (!wahl.length) { await pushAusschalten(); toast(tx('Benachrichtigungen aus.'), 'ok'); }
      else { await pushEinschalten(wahl); toast(st.aktiv ? tx('Gespeichert.') : tx('Benachrichtigungen an.'), 'ok'); }
      schliesseSheet();
    } catch (err) { toast(tx(err.message), 'fehler'); }
  });
  s.querySelector('#push-test')?.addEventListener('click', async () => {
    try {
      const r = await ki.push.senden({ art: 'test', titel: '🔔 Test', text: tx('So kommen Benachrichtigungen an.'), url: '#/' });
      toast(r.gesendet ? tx('Test gesendet – kommt gleich an.') : tx('Kein Gerät erreicht. Bitte aus- und wieder einschalten.'), r.gesendet ? 'ok' : 'fehler');
    } catch (err) { toast(tx(err.message), 'fehler'); }
  });
  s.querySelector('#push-aus')?.addEventListener('click', async () => {
    await pushAusschalten();
    toast(tx('Benachrichtigungen aus.'), 'ok');
    schliesseSheet();
  });
}

/**
 * Guten-Morgen-Übersicht der nächsten Tage beim Server ablegen (der verschickt sie
 * morgens). Nur mit Push-Abo auf diesem Gerät, nur bei Änderungen, Fehler still.
 */
export async function morgenAbgleich(tage, heute) {
  try {
    if (DEMO_MODUS || !('serviceWorker' in navigator) || typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
    const sub = await (await registrierung()).pushManager.getSubscription();
    if (!sub) return false;
    const schluessel = `${heute}|${JSON.stringify(tage)}`;
    if (localStorage.getItem('kk-morgen') === schluessel) return false;
    await ki.push.morgen({ heute, tage });
    localStorage.setItem('kk-morgen', schluessel);
    return true;
  } catch (err) {
    console.warn('Guten-Morgen-Übersicht:', err?.message || err);
    return false;
  }
}

/**
 * Stundenwächter beim Server abgleichen (Büro): Soll/Ist je laufendem Auftrag,
 * damit gestempelte Zeiten der Mitarbeiter mitgezählt werden und bei 80 %/100 %
 * ein Push ans Büro geht. Unabhängig vom Abo dieses Geräts, nur bei Änderungen.
 */
export async function budgetAbgleich(auftraege) {
  try {
    if (DEMO_MODUS) return false;
    const schluessel = JSON.stringify(auftraege);
    if (localStorage.getItem('kk-budget') === schluessel) return false;
    await ki.push.budget({ auftraege });
    localStorage.setItem('kk-budget', schluessel);
    return true;
  } catch (err) {
    console.warn('Stundenbudget:', err?.message || err);
    return false;
  }
}

/** Mitarbeiter hat Zeit auf einen Auftrag gestempelt: dem Stundenwächter melden (still). */
export async function budgetZeitMelden(projektId, minuten) {
  try {
    if (DEMO_MODUS || !projektId || !(minuten > 0)) return false;
    await ki.push.budgetZeit({ projektId, minuten: Math.round(minuten) });
    return true;
  } catch (err) {
    console.warn('Stundenbudget:', err?.message || err);
    return false;
  }
}

/** Wochenbericht für Montag ablegen (nur mit Push-Abo auf diesem Gerät, nur bei Änderungen). */
export async function wocheAbgleich(bericht) {
  try {
    if (DEMO_MODUS || !('serviceWorker' in navigator) || typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
    const sub = await (await registrierung()).pushManager.getSubscription();
    if (!sub) return false;
    const schluessel = JSON.stringify(bericht);
    if (localStorage.getItem('kk-woche') === schluessel) return false;
    await ki.push.woche(bericht);
    localStorage.setItem('kk-woche', schluessel);
    return true;
  } catch (err) {
    console.warn('Wochenbericht:', err?.message || err);
    return false;
  }
}
