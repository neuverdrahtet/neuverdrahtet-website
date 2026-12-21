// Angebote automatisch nachfassen: Wer auf ein Angebot nicht reagiert, bekommt
// nach einigen Tagen eine freundliche Erinnerung per E-Mail (Gmail des
// Betriebs). Reine Logik, in Node testbar.
import { summen, steuerFuer, formatEuro, formatDatum, briefAnrede, anzeigeTitel } from './logik.js';

export const NACHFASS_MODI = {
  aus: 'Nur mich erinnern („Braucht dich“)',
  senden: 'Kunden automatisch per E-Mail erinnern',
};

export const NACHFASS_STANDARD = { tage: 7, max: 2 };

export const NACHFASS_TEXT_STANDARD = `{anrede}

vor einiger Zeit haben wir Ihnen unser Angebot {nummer} vom {datum} über {betrag} geschickt. Wir wollten kurz nachfragen, ob es bei Ihnen angekommen ist und ob noch Fragen offen sind.
{link}
Gerne besprechen wir alles auch telefonisch mit Ihnen{telefon}.

Mit freundlichen Grüßen
{absender}
{firma}`;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const tageZwischen = (von, bis) => Math.round((Date.parse(`${bis}T12:00:00Z`) - Date.parse(`${von}T12:00:00Z`)) / 86400000);

/** Einstellungen des Betriebs mit Standardwerten (Tage 1–60, höchstens 1–5 Erinnerungen). */
export function nachfassEinstellungen(betrieb = {}) {
  const zahl = (v, std, min, max) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && v !== '' && v != null ? Math.min(max, Math.max(min, n)) : std;
  };
  return {
    modus: NACHFASS_MODI[betrieb.nachfassAuto] ? betrieb.nachfassAuto : 'aus',
    tage: zahl(betrieb.nachfassTage, NACHFASS_STANDARD.tage, 1, 60),
    max: zahl(betrieb.nachfassMax, NACHFASS_STANDARD.max, 1, 5),
    betreff: String(betrieb.nachfassBetreff || '').trim(),
    text: String(betrieb.nachfassText || '').trim(),
  };
}

/** Bisherige automatische und manuelle Erinnerungen eines Angebots. */
export function nachfassungen(p) {
  return (p?.nachfassungen || []).filter((n) => n && n.am);
}

/**
 * Ob für ein Angebot heute eine automatische Erinnerung fällig ist.
 * Liefert { ja, an, stufe } oder { ja: false, grund }.
 */
export function nachfassFaellig(p, { betrieb = {}, kunde = null, heute }) {
  const e = nachfassEinstellungen(betrieb);
  if (e.modus !== 'senden') return { ja: false, grund: 'aus' };
  if (!p?.angebot || p.status !== 'versendet') return { ja: false, grund: 'kein offenes Angebot' };
  if (p.angebot.unterschrift || ['angenommen', 'abgelehnt'].includes(p.angebotLink?.status)) return { ja: false, grund: 'beantwortet' };
  if (p.nachfassenAus) return { ja: false, grund: 'für dieses Angebot aus' };
  if (p.angebot.gueltigBis && p.angebot.gueltigBis < heute) return { ja: false, grund: 'Angebot abgelaufen' };
  const bisher = nachfassungen(p).filter((n) => n.nummer === p.angebot.nummer);
  if (bisher.length >= e.max) return { ja: false, grund: 'genug erinnert' };
  const an = String(kunde?.email || '').trim();
  if (!EMAIL.test(an)) return { ja: false, grund: 'keine E-Mail-Adresse beim Kunden' };
  // Gezählt ab dem Versand bzw. der letzten Erinnerung (auch manuell nachgefasst)
  const daten = [p.angebot.versendetAm, p.angebot.datum, p.nachgefasstAm, ...bisher.map((n) => n.am)]
    .filter(Boolean).map((d) => String(d).slice(0, 10));
  const seit = daten.sort().at(-1);
  if (tageZwischen(seit, heute) < e.tage) return { ja: false, grund: 'noch nicht fällig' };
  return { ja: true, an, stufe: bisher.length + 1 };
}

/** Betreff und Text der Erinnerung aus der Vorlage. link = Adresse des Angebotslinks (falls vorhanden). */
export function nachfassMail({ betrieb = {}, kunde = null, projekt, link = '', mitSignatur = false }) {
  const e = nachfassEinstellungen(betrieb);
  const a = projekt.angebot;
  const sum = summen(a.positionen || projekt.ergebnis?.positionen || [], steuerFuer(betrieb, projekt));
  const werte = {
    anrede: briefAnrede(kunde),
    nummer: a.nummer,
    datum: formatDatum(a.datum),
    gueltig: a.gueltigBis ? formatDatum(a.gueltigBis) : '',
    betrag: formatEuro(betrieb.kleinunternehmer ? sum.netto : sum.brutto),
    projekt: projekt.ergebnis?.betreff || anzeigeTitel(projekt),
    link: link ? `\nHier können Sie das Angebot jederzeit ansehen und direkt online annehmen:\n${link}\n` : '',
    telefon: betrieb.telefon ? ` unter ${betrieb.telefon}` : '',
    absender: betrieb.inhaber || betrieb.firmenname || '',
    firma: betrieb.firmenname || '',
  };
  const fuelle = (t) => String(t).replace(/\{(\w+)\}/g, (m, k) => (k in werte ? werte[k] : m));
  const vorlage = e.text || (mitSignatur ? NACHFASS_TEXT_STANDARD.replace(/\n\{absender\}\n\{firma\}$/, '') : NACHFASS_TEXT_STANDARD);
  return {
    betreff: fuelle(e.betreff || 'Unser Angebot {nummer}: {projekt}'),
    text: fuelle(vorlage).replace(/\n{3,}/g, '\n\n').trim(),
  };
}

/** Vermerkt eine gesendete Erinnerung am Projekt. */
export function mitNachfassung(p, { am, an, stufe, auto = true }) {
  const tag = String(am).slice(0, 10);
  return {
    ...p,
    nachgefasstAm: tag,
    nachfassungen: [...nachfassungen(p), { am, an, stufe, nummer: p.angebot?.nummer || '', auto }].slice(-20),
  };
}

/** Kurztext für die Projektkarte, z. B. „1 von 2 Erinnerungen gesendet, zuletzt am …“. */
export function nachfassStand(p, betrieb = {}) {
  const e = nachfassEinstellungen(betrieb);
  const bisher = nachfassungen(p).filter((n) => n.nummer === p.angebot?.nummer && n.auto);
  if (p.nachfassenAus) return 'Automatisches Nachfassen für dieses Angebot aus';
  if (e.modus !== 'senden') return '';
  if (!bisher.length) return `Automatische Erinnerung nach ${e.tage} Tag${e.tage === 1 ? '' : 'en'} ohne Antwort`;
  return `${bisher.length} von ${e.max} Erinnerung${e.max === 1 ? '' : 'en'} automatisch gesendet, zuletzt am ${formatDatum(bisher.at(-1).am.slice(0, 10))}`;
}
