// Chat-Fenster (Sheet) für Büro und Mitarbeiter-Zugang: Verlauf je Projekt,
// Text und Foto (optional markiert) senden, neue Nachrichten live bzw. alle
// 15 Sekunden. Logik in chat.js.
import { store, dateien, uid } from './store.js';
import { esc, toast, sheet, bildAlsBlob, oeffneDatei, bestaetigen } from './ui.js';
import { markiereFoto } from './markieren.js';
import { online } from './offline.js';
import { pushMelde } from './push.js';
import { chatNachricht, chatVerlauf, chatPush, chatTag, chatUhrzeit, setzeGelesen, CHAT_MAX, CHAT_SAMMLUNG } from './chat.js';

let offenesProjekt = null;
/** Welches Projekt gerade im Chat offen ist (für Zähler, die sonst springen). */
export const chatOffenFuer = () => offenesProjekt;

/**
 * ich: { uid, name, rolle: 'buero'|'mitarbeiter', mitarbeiterId }
 * team(): aktuelle mitarbeiterIds der Baustelle
 * laden(): alle Nachrichten (werden nach projektId gefiltert)
 * beobachte(fn): optional, Live-Änderungen; sonst alle 15 s neu laden
 * nachSchliessen(): wenn das Fenster zu ist (z. B. Zähler auffrischen)
 */
export async function oeffneChat({ projektId, titel, ich, team, laden, beobachte = null, kannLoeschen = false, nachSenden = null, nachSchliessen = null }) {
  const s = sheet(`
    <h3 style="margin-bottom:4px">💬 ${esc(titel || 'Chat')}</h3>
    <p class="mute klein" id="chat-hinweis" style="margin:0 0 8px">${ich.rolle === 'buero' ? 'Chat mit den Mitarbeitern dieser Baustelle' : 'Chat mit dem Büro'}</p>
    <div class="chat-liste" id="chat-liste" aria-live="polite"><p class="mute">Lade …</p></div>
    <form class="chat-eingabe" id="chat-form">
      <label class="btn sekundaer chat-foto" title="Foto anhängen" aria-label="Foto anhängen">📷<input type="file" accept="image/*" id="chat-foto" hidden></label>
      <textarea name="text" rows="1" maxlength="${CHAT_MAX}" placeholder="Nachricht …" aria-label="Nachricht"></textarea>
      <button class="btn" type="submit" aria-label="Senden">➤</button>
    </form>`);
  s.classList.add('chat-sheet');
  offenesProjekt = projektId;
  const liste = s.querySelector('#chat-liste');
  const form = s.querySelector('#chat-form');
  const feld = form.querySelector('textarea');
  let nachrichten = [];
  let teamIds = [];
  let sendet = false;
  let neuGeoeffnet = false;

  const zeichne = () => {
    const verlauf = chatVerlauf(nachrichten, projektId);
    const unten = liste.scrollHeight - liste.scrollTop - liste.clientHeight < 80;
    if (!verlauf.length) {
      liste.innerHTML = `<p class="mute chat-leer">Noch keine Nachrichten. ${ich.rolle === 'buero' ? 'Schreib dem Team auf der Baustelle.' : 'Schreib dem Büro, z. B. wenn Material fehlt.'}</p>`;
    } else {
      let tag = '';
      liste.innerHTML = verlauf.map((n) => {
        const t = chatTag(n.am);
        const kopf = t !== tag ? `<div class="chat-tag">${esc(t)}</div>` : '';
        tag = t;
        const eigen = n.uid === ich.uid;
        return `${kopf}<div class="chat-msg ${eigen ? 'eigen' : ''} ${n.rolle === 'buero' ? 'buero' : ''}" data-id="${esc(n.id)}">
          ${eigen ? '' : `<div class="chat-name">${esc(n.name)}${n.rolle === 'buero' ? ' · Büro' : ''}</div>`}
          ${n.foto?.url ? `<button type="button" class="chat-bild" data-bild="${esc(n.id)}" aria-label="Foto öffnen"><img src="${esc(n.foto.url)}" alt="Foto" loading="lazy"></button>` : ''}
          ${n.text ? `<div class="chat-text">${esc(n.text)}</div>` : ''}
          <div class="chat-zeit">${esc(chatUhrzeit(n.am))}${n._ausstehend ? ' · 📴 wird gesendet' : ''}${kannLoeschen ? ` <button type="button" class="chat-weg" data-weg="${esc(n.id)}" aria-label="Nachricht löschen" title="Löschen">🗑</button>` : ''}</div>
        </div>`;
      }).join('');
    }
    if (unten || !liste.dataset.gezeichnet) liste.scrollTop = liste.scrollHeight;
    liste.dataset.gezeichnet = '1';
    const letzte = verlauf[verlauf.length - 1];
    if (letzte) setzeGelesen(projektId, letzte.am);
  };

  const neuLaden = async () => {
    try {
      const [n, t] = await Promise.all([laden(), team()]);
      const ausstehend = nachrichten.filter((x) => x._ausstehend && !n.some((y) => y.id === x.id));
      nachrichten = [...n, ...ausstehend];
      teamIds = t || [];
      if (ich.rolle === 'buero') {
        s.querySelector('#chat-hinweis').textContent = teamIds.length
          ? `Chat mit ${teamIds.length === 1 ? 'dem Mitarbeiter' : `den ${teamIds.length} Mitarbeitern`} dieser Baustelle`
          : 'Noch kein Mitarbeiter zugeteilt – Nachrichten sehen nur Kollegen im Büro. Mitarbeiter unter „Team“ im Projekt zuteilen.';
      }
      zeichne();
    } catch (err) {
      if (!nachrichten.length) liste.innerHTML = `<p class="mute">${esc(err.message || 'Chat konnte nicht geladen werden.')}</p>`;
    }
  };

  // Schließen erkennen: Sheet nicht mehr im Dokument
  let stopp = null;
  let zaehler = 0;
  const takt = setInterval(() => {
    if (!s.isConnected) { clearInterval(takt); stopp?.(); if (offenesProjekt === projektId) offenesProjekt = null; if (!neuGeoeffnet) nachSchliessen?.(); return; }
    zaehler += 1;
    if (!stopp && zaehler % 15 === 0 && !sendet) neuLaden();
  }, 1000);
  if (beobachte) stopp = beobachte(() => { if (s.isConnected) neuLaden(); });
  await neuLaden();

  const senden = async ({ text = '', foto = null } = {}) => {
    const n = chatNachricht({ id: uid(), projektId, uid: ich.uid, name: ich.name, rolle: ich.rolle, mitarbeiterId: ich.mitarbeiterId, mitarbeiterIds: teamIds, text, foto });
    nachrichten = [...nachrichten, { ...n, _ausstehend: !online() }];
    zeichne();
    liste.scrollTop = liste.scrollHeight;
    await store.put(CHAT_SAMMLUNG, n);
    nachrichten = nachrichten.map((x) => (x.id === n.id ? n : x));
    zeichne();
    pushMelde('chat', chatPush(n, titel));
    nachSenden?.(n);
  };

  feld.addEventListener('input', () => { feld.style.height = 'auto'; feld.style.height = `${Math.min(feld.scrollHeight, 140)}px`; });
  feld.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = feld.value.trim();
    if (!text || sendet) return;
    sendet = true;
    try {
      await senden({ text });
      feld.value = '';
      feld.style.height = 'auto';
    } catch (err) {
      nachrichten = nachrichten.filter((x) => !(x._ausstehend && x.text === text));
      zeichne();
      toast(err.message || 'Nachricht nicht gesendet', 'fehler');
    } finally { sendet = false; }
  });

  s.querySelector('#chat-foto').addEventListener('change', async (e) => {
    const datei = e.target.files?.[0];
    e.target.value = '';
    if (!datei || sendet) return;
    if (!online() && !dateien.inline) { toast('Fotos lassen sich nur mit Netz senden.', 'fehler'); return; }
    const groesse = dateien.inline ? { maxSeite: 1024, qualitaet: 0.6 } : { maxSeite: 2000, qualitaet: 0.82 };
    const markiert = await markiereFoto(datei, { titel: 'Foto markieren (optional)', ohne: 'Ohne Markierung', fertig: 'Weiter', ...groesse }).catch(() => 'ohne');
    if (!markiert) return;
    sendet = true;
    try {
      const blob = await bildAlsBlob(markiert === 'ohne' ? datei : markiert.blob, groesse);
      toast('Foto wird hochgeladen …');
      const name = `Chat ${new Date().toISOString().slice(0, 16).replace('T', ' ')}.jpg`;
      const { pfad, url } = await dateien.hochladen(uid(), name, blob, 'image/jpeg');
      await senden({ text: feld.value.trim(), foto: { url, pfad, name } });
      feld.value = '';
    } catch (err) { toast(err.message || 'Foto nicht gesendet', 'fehler'); } finally { sendet = false; }
  });

  liste.addEventListener('click', async (e) => {
    const bild = e.target.closest('[data-bild]');
    if (bild) { const n = nachrichten.find((x) => x.id === bild.dataset.bild); if (n?.foto?.url) oeffneDatei(n.foto.url); return; }
    const weg = e.target.closest('[data-weg]');
    if (weg && kannLoeschen) {
      const n = nachrichten.find((x) => x.id === weg.dataset.weg);
      if (!n) return;
      // Rückfrage ersetzt das Sheet; danach den Chat neu öffnen
      const ok = await bestaetigen('Diese Nachricht für alle löschen?', { ja: 'Löschen' });
      if (ok) {
        try {
          await store.remove(CHAT_SAMMLUNG, n.id);
          if (n.foto?.pfad) await dateien.loeschen(n.foto.pfad).catch(() => {});
          toast('Nachricht gelöscht', 'ok');
        } catch (err) { toast(err.message, 'fehler'); }
      }
      neuGeoeffnet = true;
      oeffneChat({ projektId, titel, ich, team, laden, beobachte, kannLoeschen, nachSenden, nachSchliessen });
    }
  });
}
