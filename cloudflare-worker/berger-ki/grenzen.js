// KI-Grenzen (Crafturio Runde 25e): wer die KI nutzen darf, wie oft und wie
// viel je Betrieb und Monat. Alles serverseitig im Worker; die App zeigt den
// Stand nur an.
//
// - Recht "ki": Konten mit Rechteliste ohne "ki" bekommen 403 (Admins immer erlaubt,
//   Konten ohne Rechteliste wie bisher alles).
// - 2FA-Pflicht: Konten mit mfaPflicht nur mit Anmeldung über den zweiten Faktor.
// - Anfragen je Konto und Stunde (Firestore-Zähler, atomar): KI_ANFRAGEN_PRO_STUNDE.
// - Token-Budget je Betrieb und Monat: kleinster Wert aus der Grenze des Betriebs
//   (bergerKi/{betrieb}.kiGrenze.tokenProMonat, setzt nur ein Admin) und der
//   Plattformgrenze KI_TOKEN_GRENZE_BETRIEB. Ohne beide: unbegrenzt.
// Zähler liegen in der für Apps gesperrten Sammlung (PUSH_SAMMLUNG).
import { betriebVon } from './mandant.js';

export const STANDARD_ANFRAGEN_PRO_STUNDE = 60;
const fehler = (status, text, extra = {}) => Object.assign(new Error(text), { status, ...extra });
const positiv = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);

/** Recht "ki" und 2FA-Pflicht prüfen (wirft 403). konto = bergerKiKonten/{uid} oder null. */
export function kiZugangPruefen(konto, nutzer) {
  if (!konto) return;
  if (konto.mfaPflicht === true && !nutzer?.zweiterFaktor) {
    throw fehler(403, 'Für dein Konto ist die Zwei-Faktor-Anmeldung Pflicht – bitte mit dem Code aus der Authenticator-App anmelden.', { code: 'zweifaktor' });
  }
  if (konto.rolle !== 'admin' && Array.isArray(konto.rechte) && !konto.rechte.includes('ki')) {
    throw fehler(403, 'Deinem Konto fehlt das Recht „KI-Funktionen“. Ein Admin kann es unter Benutzer & Rollen freigeben.', { code: 'recht' });
  }
}

export const monatVon = (jetzt = new Date()) => jetzt.toISOString().slice(0, 7);
export const stundeVon = (jetzt = new Date()) => jetzt.toISOString().slice(0, 13);

/** Wirksame Grenze: kleinster gesetzter Wert; null = unbegrenzt. */
export function tokenGrenze(betriebDoc, env = {}) {
  const werte = [positiv(betriebDoc?.kiGrenze?.tokenProMonat), positiv(env.KI_TOKEN_GRENZE_BETRIEB)].filter(Boolean);
  return werte.length ? Math.min(...werte) : null;
}

/** Verbrauchte Tokens aus einer Anthropic-Antwort (usage). */
export function tokensAus(data) {
  const u = data?.usage || {};
  return ['input_tokens', 'output_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens']
    .reduce((s, k) => s + (Number.isFinite(Number(u[k])) ? Number(u[k]) : 0), 0);
}

/** fetch, das die Tokens aller Antworten von api.anthropic.com mitzählt. */
export function zaehlenderFetch(fetchFn, zaehler) {
  return async (url, init) => {
    const res = await fetchFn(url, init);
    if (String(url).startsWith('https://api.anthropic.com/') && res.ok && typeof res.clone === 'function') {
      try { zaehler.tokens += tokensAus(await res.clone().json()); zaehler.aufrufe += 1; } catch { /* Antwort ohne JSON: nichts zählen */ }
    }
    return res;
  };
}

/**
 * Grenzen-Dienst. fs: { get(pfad), erhoehe(pfad, felder, setzen) } (siehe push.js firestoreRest).
 * Ohne fs (kein Dienstkonto): nur die Prüfung von Recht und 2FA, keine Zähler.
 */
export function grenzenDienst(env, fs, { jetzt = () => new Date() } = {}) {
  const intern = env.PUSH_SAMMLUNG || 'bergerKiIntern';
  const daten = env.FIRESTORE_SAMMLUNG || 'bergerKi';
  const konten = env.KONTEN_SAMMLUNG || 'bergerKiKonten';
  const proStunde = positiv(env.KI_ANFRAGEN_PRO_STUNDE) || STANDARD_ANFRAGEN_PRO_STUNDE;
  const nutzungPfad = (betrieb, monat) => `${intern}/kiNutzung-${betrieb}-${monat}`;
  return {
    verfuegbar: !!fs,
    async konto(uid) { return fs && uid ? fs.get(`${konten}/${uid}`) : null; },
    /** Stand für die App: { betrieb, monat, tokens, anfragen, grenze, grenzeBetrieb, grenzePlattform, proStunde } */
    async stand(konto) {
      const betrieb = betriebVon(konto?.betrieb);
      const monat = monatVon(jetzt());
      if (!fs) return { betrieb, monat, tokens: 0, anfragen: 0, grenze: null, grenzeBetrieb: null, grenzePlattform: positiv(env.KI_TOKEN_GRENZE_BETRIEB), proStunde, verfuegbar: false };
      const [n, b] = await Promise.all([fs.get(nutzungPfad(betrieb, monat)), fs.get(`${daten}/${betrieb}`)]);
      return { betrieb, monat, tokens: Number(n?.tokens) || 0, anfragen: Number(n?.anfragen) || 0, grenze: tokenGrenze(b, env),
        grenzeBetrieb: positiv(b?.kiGrenze?.tokenProMonat), grenzePlattform: positiv(env.KI_TOKEN_GRENZE_BETRIEB), proStunde, verfuegbar: true };
    },
    /** Vor dem KI-Aufruf: Recht, 2FA, Anfragen je Stunde, Budget. Gibt den Betrieb zurück. */
    async vorher(nutzer, konto) {
      kiZugangPruefen(konto, nutzer);
      const betrieb = betriebVon(konto?.betrieb);
      if (!fs) return { betrieb };
      const stunde = stundeVon(jetzt());
      const { n } = await fs.erhoehe(`${intern}/kiRate-${nutzer.uid}-${stunde}`, { n: 1 }, { uid: nutzer.uid, stunde });
      if (n > proStunde) throw fehler(429, `Zu viele KI-Anfragen – höchstens ${proStunde} pro Stunde. Bitte später erneut versuchen.`, { code: 'rate' });
      const s = await this.stand(konto);
      if (s.grenze !== null && s.tokens >= s.grenze) {
        throw fehler(402, `Das KI-Budget deines Betriebs für ${s.monat} ist aufgebraucht (${s.tokens.toLocaleString('de-DE')} von ${s.grenze.toLocaleString('de-DE')} Tokens). Ein Admin kann es unter Sicherheit anheben.`, { code: 'budget' });
      }
      return { betrieb };
    },
    /** Nach dem KI-Aufruf: verbrauchte Tokens dem Betrieb anrechnen. */
    async nachher(betrieb, zaehler, art = '') {
      if (!fs || !zaehler?.aufrufe) return;
      const monat = monatVon(jetzt());
      const felder = { tokens: zaehler.tokens, anfragen: 1 };
      if (/^[a-z]{2,20}$/.test(art)) felder[`je.${art}`] = zaehler.tokens;
      await fs.erhoehe(nutzungPfad(betrieb, monat), felder, { betrieb, monat });
    },
  };
}
