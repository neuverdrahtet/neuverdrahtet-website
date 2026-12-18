// Bewertungsanfrage: nach bezahlter Rechnung den Kunden um eine Bewertung
// (z. B. Google) bitten. Reine Funktionen, ohne DOM.

/** Bis zu so vielen Tagen nach der Zahlung erscheint der Hinweis auf der Startseite. */
export const BEWERTUNG_TAGE = 60;

export const BEWERTUNG_STANDARD = `{anrede}

vielen Dank für Ihren Auftrag „{projekt}“ und Ihr Vertrauen in {firma}.

Wenn Sie mit unserer Arbeit zufrieden waren, freuen wir uns sehr über eine kurze Bewertung – das dauert nur eine Minute und hilft uns als Handwerksbetrieb enorm:
{link}

Falls etwas nicht gepasst hat, melden Sie sich bitte direkt bei uns – wir kümmern uns darum.

Mit freundlichen Grüßen
{inhaber}
{firma}`;

/** Nur https-Links; leer, wenn ungültig. */
export function bewertungLink(url) {
  const s = String(url || '').trim();
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u.href : '';
  } catch { return ''; }
}

const anrede = (k) => (k?.anrede === 'Herr' && k.nachname ? `Guten Tag Herr ${k.nachname},`
  : k?.anrede === 'Frau' && k.nachname ? `Guten Tag Frau ${k.nachname},`
    : k?.vorname && !k.firma ? `Guten Tag ${[k.vorname, k.nachname].filter(Boolean).join(' ')},` : 'Guten Tag,');

/** Betreff und Text der Anfrage aus der Vorlage (betrieb.bewertungText) mit Platzhaltern. */
export function bewertungNachricht(betrieb = {}, kunde = {}, projekt = {}) {
  const link = bewertungLink(betrieb.bewertungLink);
  const firma = betrieb.firmenname || '';
  const werte = {
    anrede: anrede(kunde),
    link,
    firma,
    inhaber: betrieb.inhaber || firma,
    projekt: projekt.titel || projekt.angebot?.betreff || projekt.ergebnis?.betreff || 'Ihr Auftrag',
  };
  const vorlage = String(betrieb.bewertungText || '').trim() || BEWERTUNG_STANDARD;
  let text = vorlage.replace(/\{(anrede|link|firma|inhaber|projekt)\}/g, (_, k) => werte[k]);
  if (link && !text.includes(link)) text += `\n\n${link}`;
  return { betreff: `Wie zufrieden waren Sie mit ${firma || 'uns'}?`, text: text.replace(/\n{3,}/g, '\n\n').trim() };
}

/** Datum der Zahlung (bzw. der Rechnung, falls kein Zahlungsdatum erfasst ist). */
function bezahltSeit(p) {
  if (p.rechnung?.bezahltAm) return p.rechnung.bezahltAm;
  if (p.status === 'bezahlt') return p.rechnung?.datum || String(p.geaendertAm || '').slice(0, 10);
  return '';
}

const tage = (von, bis) => Math.round((Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${von}T00:00:00Z`)) / 86400000);

/**
 * Projekte, bei denen eine Bewertungsanfrage ansteht: Rechnung bezahlt (bis
 * BEWERTUNG_TAGE her), noch nicht angefragt, Link hinterlegt.
 */
export function bewertungFaellig(projekte, { heute, link }) {
  if (!bewertungLink(link)) return [];
  return (projekte || []).filter((p) => !p._geloescht && p.rechnung && !p.bewertung).map((p) => {
    const seit = bezahltSeit(p);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(seit)) return null;
    const t = tage(seit, heute);
    return t >= 0 && t <= BEWERTUNG_TAGE ? { projekt: p, seit, tage: t } : null;
  }).filter(Boolean).sort((a, b) => a.seit.localeCompare(b.seit));
}

/** Telefonnummer für wa.me (nur Ziffern, deutsche Vorwahl ergänzt); leer, wenn keine Mobilnummer erkennbar. */
export function whatsappNummer(tel) {
  let s = String(tel || '').replace(/[^\d+]/g, '');
  if (s.startsWith('+')) s = s.slice(1);
  else if (s.startsWith('00')) s = s.slice(2);
  else if (s.startsWith('0')) s = `49${s.slice(1)}`;
  return /^\d{9,15}$/.test(s) ? s : '';
}
