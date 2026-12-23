// Automatischer Mahnlauf: Welche offenen Rechnungen und Abschläge sind heute
// für die nächste Stufe (Zahlungserinnerung, 1. Mahnung, letzte Mahnung)
// dran? Reine Logik, in Node testbar. Teilzahlungen und Gutschriften sind über
// offenePosten() schon abgezogen.
import { offenePosten, MAHNSTUFEN, formatEuro, formatDatum, briefAnrede, anzeigeTitel } from './logik.js';

export const MAHNLAUF_MODI = {
  aus: 'Aus – ich mahne selbst',
  freigabe: 'Vorschlagen, ich gebe mit einem Klick frei',
  senden: 'Automatisch per E-Mail senden',
};

/** Tage bis zur jeweiligen Stufe: Stufe 1 ab Fälligkeit, danach ab der vorigen Mahnung (frühestens nach deren Frist). */
export const MAHNLAUF_STANDARD = { tage: [7, 14, 14], bisStufe: 3, minBetrag: 5 };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const plusTage = (iso, tage) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + tage); return d.toISOString().slice(0, 10); };

/** Einstellungen des Betriebs mit Standardwerten. */
export function mahnlaufEinstellungen(betrieb = {}) {
  const zahl = (v, std, min, max) => {
    const n = Math.round(Number(String(v ?? '').replace(',', '.')));
    return v !== '' && v != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : std;
  };
  const t = betrieb.mahnlaufTage || [];
  return {
    modus: MAHNLAUF_MODI[betrieb.mahnlauf] ? betrieb.mahnlauf : 'aus',
    tage: MAHNLAUF_STANDARD.tage.map((std, i) => zahl(t[i], std, 1, 90)),
    bisStufe: zahl(betrieb.mahnlaufBisStufe, MAHNLAUF_STANDARD.bisStufe, 1, 3),
    minBetrag: Math.max(0, Number(String(betrieb.mahnlaufMinBetrag ?? MAHNLAUF_STANDARD.minBetrag).replace(',', '.')) || 0),
    zinsen: !!betrieb.mahnlaufZinsen,
  };
}

/** Mahnsperre an Kunde oder Beleg (optional befristet mit bis = JJJJ-MM-TT). */
export function mahnsperre(obj, heute) {
  const s = obj?.mahnsperre;
  if (!s) return null;
  if (typeof s === 'object' && s.bis && s.bis < heute) return null;
  return typeof s === 'object' ? s : { grund: '' };
}

/**
 * Ob für einen offenen Posten (aus offenePosten) heute die nächste Stufe dran ist.
 * Liefert { ja, stufe, titel, ab, an } oder { ja: false, grund, ab? }.
 */
export function mahnlaufFaellig(o, { betrieb = {}, kunde = null, heute }) {
  const e = mahnlaufEinstellungen(betrieb);
  if (!o?.beleg?.faelligAm || !(o.ueberfaellig > 0)) return { ja: false, grund: 'nicht überfällig' };
  if (!(o.betrag > 0) || o.betrag < e.minBetrag) return { ja: false, grund: o.betrag > 0 ? `unter ${formatEuro(e.minBetrag)}` : 'nichts offen' };
  const sk = mahnsperre(kunde, heute);
  if (sk) return { ja: false, grund: `Mahnsperre beim Kunden${sk.grund ? `: ${sk.grund}` : ''}${sk.bis ? ` (bis ${formatDatum(sk.bis)})` : ''}` };
  const sb = mahnsperre(o.beleg, heute);
  if (sb) return { ja: false, grund: `Mahnsperre${sb.grund ? `: ${sb.grund}` : ''}${sb.bis ? ` (bis ${formatDatum(sb.bis)})` : ''}` };
  const letzte = (o.beleg.mahnungen || []).at(-1) || null;
  const stufe = (letzte?.stufe || 0) + 1;
  if (stufe > e.bisStufe) return { ja: false, grund: 'alle Mahnstufen versendet' };
  const ab = letzte
    ? [plusTage(letzte.datum, e.tage[stufe - 1]), letzte.frist ? plusTage(letzte.frist, 1) : ''].sort().at(-1)
    : plusTage(o.beleg.faelligAm, e.tage[0]);
  if (heute < ab) return { ja: false, grund: 'noch nicht fällig', ab, stufe };
  const an = String(kunde?.email || '').trim();
  return { ja: true, stufe, titel: MAHNSTUFEN.find((m) => m.stufe === stufe).titel, ab, an: EMAIL.test(an) ? an : '' };
}

/** Alle heute fälligen Mahnungen, älteste Fälligkeit zuerst. */
export function mahnlaufListe(projekte, kunden, { betrieb = {}, heute }) {
  const kundenById = Array.isArray(kunden) ? Object.fromEntries(kunden.map((k) => [k.id, k])) : (kunden || {});
  return offenePosten((projekte || []).filter((p) => !p._geloescht), heute)
    .map((o) => {
      const kunde = kundenById[o.projekt.kundeId] || null;
      return { posten: o, kunde, f: mahnlaufFaellig(o, { betrieb, kunde, heute }) };
    })
    .filter((x) => x.f.ja)
    .sort((a, b) => String(a.posten.beleg.faelligAm).localeCompare(String(b.posten.beleg.faelligAm)));
}

/** Gesperrte überfällige Posten (zur Anzeige im Mahnlauf). */
export function mahnlaufGesperrt(projekte, kunden, { betrieb = {}, heute }) {
  const kundenById = Array.isArray(kunden) ? Object.fromEntries(kunden.map((k) => [k.id, k])) : (kunden || {});
  return offenePosten((projekte || []).filter((p) => !p._geloescht), heute)
    .filter((o) => o.ueberfaellig > 0)
    .map((o) => ({ posten: o, kunde: kundenById[o.projekt.kundeId] || null }))
    .map((x) => ({ ...x, f: mahnlaufFaellig(x.posten, { betrieb, kunde: x.kunde, heute }) }))
    .filter((x) => /^Mahnsperre/.test(x.f.grund || ''));
}

const TEXTE = {
  1: 'sicher ist es Ihrer Aufmerksamkeit entgangen: Für unsere {belegart} {nummer} vom {datum} ({projekt}) konnten wir bis heute keinen Zahlungseingang feststellen. Offen sind noch {betrag}.\n\nWir bitten Sie, den Betrag bis zum {frist} zu überweisen. Sollte sich Ihre Zahlung mit diesem Schreiben überschnitten haben, betrachten Sie es bitte als gegenstandslos.',
  2: 'leider ist unsere {belegart} {nummer} vom {datum} ({projekt}) trotz Zahlungserinnerung noch nicht beglichen. Wir bitten Sie, den offenen Betrag von {gesamt} bis spätestens {frist} zu überweisen.\n\nDie Mahnung mit allen Einzelheiten finden Sie im Anhang.',
  3: 'trotz unserer bisherigen Schreiben ist unsere {belegart} {nummer} vom {datum} ({projekt}) noch immer offen. Wir fordern Sie letztmalig auf, den Betrag von {gesamt} bis zum {frist} zu überweisen.\n\nNach Ablauf der Frist werden wir die Forderung ohne weitere Ankündigung gerichtlich geltend machen oder an ein Inkassounternehmen abgeben; die Kosten gehen zu Ihren Lasten.',
};

/** Betreff und Text der Mail zur Mahnung. */
export function mahnlaufMail({ betrieb = {}, kunde = null, projekt, beleg, mahnung, art = 'rechnung', mitSignatur = false }) {
  const belegart = art === 'abschlag' ? 'Abschlagsrechnung' : 'Rechnung';
  const werte = {
    belegart, nummer: beleg.nummer, datum: formatDatum(beleg.datum),
    projekt: projekt?.ergebnis?.betreff || anzeigeTitel(projekt || {}),
    betrag: formatEuro(mahnung.hauptforderung), gesamt: formatEuro(mahnung.gesamt), frist: formatDatum(mahnung.frist),
  };
  const fuelle = (t) => t.replace(/\{(\w+)\}/g, (m, k) => (k in werte ? werte[k] : m));
  const gruss = mitSignatur ? 'Mit freundlichen Grüßen' : `Mit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname || ''}\n${betrieb.firmenname && betrieb.inhaber ? betrieb.firmenname : ''}`;
  return {
    betreff: `${mahnung.titel} zur ${belegart} ${beleg.nummer}${betrieb.firmenname ? ` – ${betrieb.firmenname}` : ''}`,
    text: `${briefAnrede(kunde)}\n\n${fuelle(TEXTE[mahnung.stufe] || TEXTE[2])}\n\n${gruss}`.replace(/\n{3,}/g, '\n\n').trim(),
  };
}

/** Kurzer Stand je Beleg für die Rechnungsansicht. */
export function mahnlaufStand(o, { betrieb = {}, kunde = null, heute }) {
  const e = mahnlaufEinstellungen(betrieb);
  if (e.modus === 'aus' || !(o?.ueberfaellig > 0) && !o?.beleg?.faelligAm) return '';
  const f = mahnlaufFaellig(o, { betrieb, kunde, heute });
  if (f.ja) return `Mahnlauf: ${f.titel} ist fällig`;
  if (f.ab && f.stufe) return `Mahnlauf: ${MAHNSTUFEN.find((m) => m.stufe === f.stufe).titel} ab ${formatDatum(f.ab)}`;
  if (/^Mahnsperre|alle Mahnstufen/.test(f.grund || '')) return `Mahnlauf: ${f.grund}`;
  return '';
}
