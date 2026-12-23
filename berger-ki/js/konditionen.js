// Berger KI Software - Konditionen je Kunde: Nachlass, Stundensatz,
// Zahlungsziel und Skonto. Gelten vor den Vorgaben des Betriebs.
// Reine Logik (tests/konditionen.test.mjs).
import { mitNachlass, istNachlass } from './logik.js';

const zahl = (v) => Number(String(v ?? '').trim().replace(',', '.'));
const leer = (v) => v === undefined || v === null || String(v).trim() === '';

/** Formular → Konditionen oder null (alles leer). Wirft bei ungültigen Werten. */
export function kundenKonditionen(e = {}) {
  const k = {};
  if (!leer(e.rabatt)) {
    const r = zahl(e.rabatt);
    if (!(r > 0 && r <= 50)) throw new Error('Kunden-Nachlass bitte zwischen 0,1 und 50 %.');
    k.rabatt = Math.round(r * 100) / 100;
    k.rabattText = String(e.rabattText || '').trim().slice(0, 80) || 'Stammkunden-Nachlass';
  }
  if (!leer(e.stundensatz)) {
    const s = zahl(e.stundensatz);
    if (!(s > 0 && s <= 1000)) throw new Error('Stundensatz bitte in Euro angeben.');
    k.stundensatz = Math.round(s * 100) / 100;
  }
  if (!leer(e.zahlungszielTage)) {
    const t = zahl(e.zahlungszielTage);
    if (!(t >= 0 && t <= 120) || !Number.isInteger(t)) throw new Error('Zahlungsziel bitte in ganzen Tagen (0–120).');
    k.zahlungszielTage = t;
  }
  if (!leer(e.skontoProzent)) {
    const p = zahl(e.skontoProzent);
    if (!(p > 0 && p <= 10)) throw new Error('Skonto bitte zwischen 0,1 und 10 %.');
    const t = leer(e.skontoTage) ? 7 : zahl(e.skontoTage);
    if (!(t >= 1 && t <= 60) || !Number.isInteger(t)) throw new Error('Skontofrist bitte in ganzen Tagen.');
    if (k.zahlungszielTage !== undefined && t > k.zahlungszielTage) throw new Error('Die Skontofrist darf nicht länger als das Zahlungsziel sein.');
    k.skontoProzent = Math.round(p * 100) / 100;
    k.skontoTage = t;
  }
  return Object.keys(k).length ? k : null;
}

/** Betriebsdaten mit den Konditionen des Kunden (für Rechnung, Abschlag, Kalkulation). */
export function betriebFuerKunde(betrieb = {}, kunde = null) {
  const k = kunde?.konditionen;
  if (!k) return betrieb;
  return {
    ...betrieb,
    ...(k.stundensatz ? { stundensatz: k.stundensatz } : {}),
    ...(k.zahlungszielTage !== undefined ? { zahlungszielTage: k.zahlungszielTage } : {}),
    ...(k.skontoProzent ? { skontoProzent: k.skontoProzent, skontoTage: k.skontoTage } : {}),
  };
}

const istStunde = (pos) => pos.art === 'arbeit' && /^(std|stunde|h)\b/i.test(String(pos.einheit || '').trim());

/**
 * Was sich beim Anwenden ändern würde: Arbeitsstunden zum Betriebs-Stundensatz
 * auf den Kunden-Stundensatz, Nachlass als Zeile (falls noch keiner da ist).
 */
export function konditionenVorschau(positionen = [], { kunde, betrieb = {} } = {}) {
  const k = kunde?.konditionen;
  if (!k) return { stunden: [], nachlass: null, anzahl: 0 };
  const satzBetrieb = Number(betrieb.stundensatz) || 0;
  const stunden = k.stundensatz && satzBetrieb && k.stundensatz !== satzBetrieb
    ? positionen.map((pos, index) => ({ pos, index })).filter(({ pos }) => istStunde(pos) && Math.abs(Number(pos.einzelpreis) - satzBetrieb) < 0.005)
      .map(({ pos, index }) => ({ index, bezeichnung: pos.bezeichnung, alt: Number(pos.einzelpreis), neu: k.stundensatz, menge: Number(pos.menge) || 0 }))
    : [];
  const nachlass = k.rabatt && !positionen.some(istNachlass) ? { prozent: k.rabatt, text: k.rabattText || 'Stammkunden-Nachlass' } : null;
  return { stunden, nachlass, anzahl: stunden.length + (nachlass ? 1 : 0) };
}

/** Konditionen auf die Positionen anwenden. */
export function konditionenAnwenden(positionen = [], { kunde, betrieb = {}, id = 'nachlass' } = {}) {
  const v = konditionenVorschau(positionen, { kunde, betrieb });
  const idx = new Map(v.stunden.map((s) => [s.index, s.neu]));
  let neu = positionen.map((pos, i) => (idx.has(i) ? { ...pos, einzelpreis: idx.get(i) } : pos));
  if (v.nachlass) neu = mitNachlass(neu, { art: 'prozent', prozent: v.nachlass.prozent, text: v.nachlass.text }, { id });
  return { positionen: neu, anzahl: v.anzahl };
}

/** Kurztext für Anzeige: „5 % Nachlass · 58 €/Std. · 30 Tage · 2 % Skonto 10 Tage“. */
export function konditionenText(k) {
  if (!k) return '';
  const de = (n) => String(n).replace('.', ',');
  return [
    k.rabatt && `${de(k.rabatt)} % Nachlass`,
    k.stundensatz && `${de(k.stundensatz.toFixed(2))} €/Std.`,
    k.zahlungszielTage !== undefined && (k.zahlungszielTage === 0 ? 'sofort zahlbar' : `${k.zahlungszielTage} Tage Zahlungsziel`),
    k.skontoProzent && `${de(k.skontoProzent)} % Skonto in ${k.skontoTage} Tagen`,
  ].filter(Boolean).join(' · ');
}
