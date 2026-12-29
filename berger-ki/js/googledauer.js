// Dauerhafte Google-Verbindung (Gmail + Kalender) über den Server
// (worker: berger-ki/google.js). Einmal „Dauerhaft verbinden“ – danach holt
// die App beim Start und vor Ablauf selbst ein frisches Stunden-Token, ohne
// Google-Fenster. Das Dauer-Token bleibt beim Server; hier liegen nur das
// Stunden-Token (wie bisher in localStorage) und ein Merker „verbunden“.
// Ohne Einrichtung am Server (501) bleibt alles wie bisher (Fenster je Stunde).

export const DAUER_KEY = 'kk-google-dauer';
export const MAIL_KEY = 'kk-google-token';
export const KALENDER_KEY = 'kk-google-kalender';
// Kalender in der App abgeschaltet (Freigabe bei Google bleibt für Gmail)
export const KALENDER_AUS_KEY = 'kk-google-kalender-aus';
export const BEREICHE = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/calendar.events',
];
// so lange vor Ablauf wird erneuert
const VORLAUF = 10 * 60 * 1000;

/** Beim Abmelden: Stunden-Tokens und Merker vom Gerät (Server-Verbindung bleibt). */
export function googleLokalVergessen(ls = globalThis.localStorage) {
  [DAUER_KEY, MAIL_KEY, KALENDER_KEY].forEach((k) => ls?.removeItem(k));
}

/**
 * api: { token(), verbinden(code), status(), trennen() } (ki.google)
 * ls: localStorage, jetzt: () => ms
 */
export function googleDauer({ api, ls = globalThis.localStorage, jetzt = () => Date.now() } = {}) {
  let laeuft = null;
  const an = () => ls?.getItem(DAUER_KEY) === '1';

  function speichern(r) {
    const ablauf = jetzt() + (Number(r.gueltigSek) || 3600) * 1000 - 30000;
    const scope = String(r.scope || '');
    ls.setItem(MAIL_KEY, JSON.stringify({ token: r.token, scope, ablauf }));
    if (scope.includes('calendar') && ls.getItem(KALENDER_AUS_KEY) !== '1') ls.setItem(KALENDER_KEY, JSON.stringify({ token: r.token, ablauf }));
    ls.setItem(DAUER_KEY, '1');
  }
  function ablauf() {
    try { return Number(JSON.parse(ls.getItem(MAIL_KEY) || 'null')?.ablauf) || 0; } catch { return 0; }
  }

  const dienst = {
    an,
    /** Stunden-Token läuft bald ab (oder fehlt)? */
    faellig: () => an() && ablauf() - jetzt() < VORLAUF,
    /**
     * Frisches Token vom Server. true = verbunden; false = keine Verbindung
     * (mehr) – dann ist der Merker weg und es gilt wieder das Google-Fenster.
     * Netzfehler: Merker bleibt, Ergebnis false.
     */
    erneuern() {
      if (!an()) return Promise.resolve(false);
      laeuft ||= (async () => {
        try {
          const r = await api.token();
          if (r?.verbunden && r.token) { speichern(r); return true; }
          ls.removeItem(DAUER_KEY);
          return false;
        } catch (e) {
          if (e?.status === 501 || e?.status === 403) ls.removeItem(DAUER_KEY);
          return false;
        } finally { laeuft = null; }
      })();
      return laeuft;
    },
    /** Nur erneuern, wenn nötig; true = gültiges Token vorhanden. */
    async sicher() {
      if (!an()) return false;
      if (!dienst.faellig()) return true;
      return dienst.erneuern();
    },
    /**
     * Neues Gerät/Browser: Hat der Server schon eine Verbindung für dieses
     * Konto, wird sie ohne Klick übernommen. true = jetzt verbunden.
     */
    async uebernehmen() {
      if (an()) return dienst.sicher();
      try {
        const s = await api.status();
        if (!s?.verbunden) return false;
        ls.setItem(DAUER_KEY, '1');
        return dienst.erneuern();
      } catch { return false; }
    },
    /** Code aus dem Google-Fenster an den Server geben. */
    async verbinden(code) {
      const r = await api.verbinden(code);
      if (!r?.token) throw new Error('Google hat keine Freigabe geschickt.');
      speichern(r);
      return r;
    },
    async trennen() {
      ls.removeItem(DAUER_KEY);
      ls.removeItem(MAIL_KEY);
      ls.removeItem(KALENDER_KEY);
      await api.trennen().catch(() => {});
    },
    /**
     * Beim Start: sofort erneuern, danach alle paar Minuten und beim Zurückkehren
     * in die App prüfen. Gibt eine Funktion zum Beenden zurück.
     */
    starten({ setInterval: si = globalThis.setInterval, clearInterval: ci = globalThis.clearInterval, doc = globalThis.document, takt = 5 * 60 * 1000 } = {}) {
      dienst.uebernehmen();
      const t = si(() => { dienst.sicher(); }, takt);
      const sichtbar = () => { if (!doc?.hidden) dienst.sicher(); };
      doc?.addEventListener?.('visibilitychange', sichtbar);
      return () => { ci(t); doc?.removeEventListener?.('visibilitychange', sichtbar); };
    },
  };
  return dienst;
}
