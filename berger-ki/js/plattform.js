// Plattform "Web": eigene Web-App (Firebase-Hosting o. ä.) mit Hash-Routing.
// Die Claude-Variante (claude/plattform.js) hat dieselbe Schnittstelle.
import { datei } from './ui.js';
import { neueVersionBeobachten } from './neueversion.js';

let beiRoute = () => {};
let diktatObjekt;

export const plattform = {
  name: 'web',
  kannTeilen: !!navigator.canShare,
  kannMail: true,

  pfad: () => location.hash || '#/',
  geheZu(hash) {
    if (location.hash === hash) beiRoute(); else location.hash = hash;
  },
  /** Aktuelle Adresse ersetzen; mit ohneRoute nur die Adresse ändern. */
  ersetze(hash, { ohneRoute = false } = {}) {
    if (ohneRoute) history.replaceState(null, '', hash); else location.replace(hash);
  },
  beiWechsel(cb) {
    beiRoute = cb;
    window.addEventListener('hashchange', cb);
  },

  start() {
    if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
    neueVersionBeobachten(navigator.serviceWorker, { jetzt: () => performance.now() });
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  },

  async speichere(blob, dateiname) {
    datei(blob, dateiname);
  },

  async teile(file, text) {
    if (!navigator.canShare?.({ files: [file] })) return false;
    try {
      await navigator.share({ files: [file], title: file.name, text });
      return true;
    } catch (err) {
      if (err.name === 'AbortError') return false;
      throw err;
    }
  },

  /** Spracheingabe: null oder { starte({zwischen, fertig, ende, lang}), stoppe() }. */
  async diktat() {
    if (diktatObjekt !== undefined) return diktatObjekt;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { diktatObjekt = null; return null; }
    let rec = null;
    diktatObjekt = {
      starte({ zwischen, fertig, ende, lang = 'de-DE' }) {
        rec = new SR();
        rec.lang = lang;
        rec.continuous = true;
        rec.interimResults = true;
        let fehler = null;
        rec.addEventListener('result', (e) => {
          let f = '';
          let z = '';
          for (let i = e.resultIndex; i < e.results.length; i++) {
            if (e.results[i].isFinal) f += e.results[i][0].transcript; else z += e.results[i][0].transcript;
          }
          if (f.trim()) fertig(f.trim());
          zwischen(z.trim());
        });
        rec.addEventListener('error', (e) => { if (!['aborted', 'no-speech'].includes(e.error)) fehler = e.error; });
        rec.addEventListener('end', () => { rec = null; ende(fehler); });
        rec.start();
      },
      stoppe() { rec?.stop(); },
    };
    return diktatObjekt;
  },
};
