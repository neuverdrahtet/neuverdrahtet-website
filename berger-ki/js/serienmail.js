// Serien-Mails an Kunden: Empfänger filtern, Platzhalter füllen, Werbe-
// einwilligung beachten (§ 7 UWG), einzeln und gedrosselt senden.
// Reine Logik (tests/serienmail.test.mjs).
import { briefAnrede } from './logik.js';

export const SERIEN_ARTEN = {
  info: { name: 'Service-Info', sub: 'Keine Werbung: z. B. Betriebsurlaub, neue Adresse oder Telefonnummer, geänderte Öffnungszeiten' },
  werbung: { name: 'Werbung / Angebot', sub: 'Aktionen, neue Leistungen, Angebote – nur mit Einwilligung oder an Bestandskunden' },
};
export const WERBUNG_STATUS = {
  '': 'nicht erfasst',
  einwilligung: 'Einwilligung liegt vor',
  bestandskunde: 'Bestandskunde, auf Widerspruchsrecht hingewiesen (§ 7 Abs. 3 UWG)',
  widerspruch: 'keine Werbe-Mails (Widerspruch)',
};
export const PLATZHALTER = {
  anrede: 'Briefanrede (Sehr geehrte Frau …)',
  vorname: 'Vorname',
  nachname: 'Nachname',
  name: 'Name oder Firma',
  firma: 'Firma des Kunden',
  ort: 'Ort',
  kundennummer: 'Kundennummer',
  letztesProjekt: 'letztes Projekt',
  betrieb: 'dein Firmenname',
  absender: 'Inhaber/in',
  telefon: 'deine Telefonnummer',
};
export const MAX_EMPFAENGER = 200;
export const PAUSE_MS = 1500;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AUFTRAG = ['angenommen', 'berechnet', 'bezahlt'];
const kundeName = (k) => k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ');

/** Filter aus dem Formular bereinigen. */
export function serienFilter(f = {}) {
  const liste = (v) => String(v || '').split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
  return {
    art: SERIEN_ARTEN[f.art] ? f.art : 'info',
    typ: ['alle', 'privat', 'firma'].includes(f.typ) ? f.typ : 'alle',
    plz: liste(f.plz).slice(0, 30),
    ort: String(f.ort || '').trim().toLowerCase(),
    kunden: ['alle', 'auftrag', 'ohneAuftrag'].includes(f.kunden) ? f.kunden : 'alle',
    seit: /^\d{4}-\d{2}-\d{2}$/.test(f.seit || '') ? f.seit : '',
    gewerk: String(f.gewerk || '').trim().toLowerCase(),
  };
}

/**
 * Empfänger nach Filter: { liste: [{ kunde, letztesProjekt }], ausgeschlossen: [{ kunde, grund }] }.
 * Werbung nur mit Einwilligung oder als Bestandskunde mit Auftrag; Widerspruch nie.
 */
export function empfaenger({ kunden = [], projekte = [], filter = {} }) {
  const f = serienFilter(filter);
  const proKunde = {};
  for (const p of projekte) {
    if (p._geloescht || !p.kundeId) continue;
    (proKunde[p.kundeId] ||= []).push(p);
  }
  const liste = [];
  const ausgeschlossen = [];
  const gesehen = new Set();
  for (const k of kunden) {
    if (k._geloescht) continue;
    const ps = (proKunde[k.id] || []).sort((a, b) => String(b.aktualisiertAm || b.erstelltAm || '').localeCompare(String(a.aktualisiertAm || a.erstelltAm || '')));
    const auftraege = ps.filter((p) => AUFTRAG.includes(p.status));
    // Filter (wer nicht passt, taucht gar nicht auf)
    if (f.typ === 'privat' && k.firma) continue;
    if (f.typ === 'firma' && !k.firma) continue;
    if (f.plz.length && !f.plz.some((x) => String(k.plz || '').startsWith(x))) continue;
    if (f.ort && !String(k.ort || '').toLowerCase().includes(f.ort)) continue;
    if (f.kunden === 'auftrag' && !auftraege.length) continue;
    if (f.kunden === 'ohneAuftrag' && auftraege.length) continue;
    if (f.seit && !ps.some((p) => String(p.aktualisiertAm || p.erstelltAm || '').slice(0, 10) >= f.seit)) continue;
    if (f.gewerk && !ps.some((p) => (p.ergebnis?.positionen || []).some((pos) => String(pos.gewerk || '').toLowerCase().includes(f.gewerk)))) continue;
    // Ausschlüsse (mit Grund anzeigen)
    const email = String(k.email || '').trim().toLowerCase();
    let grund = '';
    if (!EMAIL.test(email)) grund = 'keine E-Mail-Adresse';
    else if (k.werbung === 'widerspruch') grund = 'hat widersprochen';
    else if (f.art === 'werbung' && k.werbung !== 'einwilligung' && !(k.werbung === 'bestandskunde' && auftraege.length)) {
      grund = k.werbung === 'bestandskunde' ? 'Bestandskunde ohne Auftrag' : 'keine Werbe-Einwilligung';
    } else if (gesehen.has(email)) grund = 'E-Mail doppelt';
    if (grund) { ausgeschlossen.push({ kunde: k, grund }); continue; }
    gesehen.add(email);
    liste.push({ kunde: k, email, letztesProjekt: ps[0] || null });
  }
  const sortName = (a, b) => kundeName(a.kunde).localeCompare(kundeName(b.kunde), 'de');
  return { liste: liste.sort(sortName), ausgeschlossen: ausgeschlossen.sort(sortName) };
}

/** Platzhalter, die es nicht gibt (Tippfehler). */
export function unbekanntePlatzhalter(...texte) {
  const fehl = new Set();
  for (const t of texte) for (const [, k] of String(t || '').matchAll(/\{(\w+)\}/g)) if (!(k in PLATZHALTER)) fehl.add(k);
  return [...fehl];
}

/** Abmelde-Hinweis am Ende jeder Serien-Mail. */
export function abmeldeHinweis(betrieb = {}) {
  return `—\nSie möchten keine solchen E-Mails mehr von ${betrieb.firmenname || 'uns'} erhalten? Antworten Sie einfach mit „Abmelden“ – wir tragen Sie sofort aus.`;
}

/** Betreff und Text für einen Empfänger. */
export function serienMail({ betreff, text, empf, betrieb = {}, mitSignatur = false }) {
  const k = empf.kunde;
  const werte = {
    anrede: briefAnrede(k),
    vorname: k.vorname || '',
    nachname: k.nachname || '',
    name: kundeName(k),
    firma: k.firma || '',
    ort: k.ort || '',
    kundennummer: k.kundennummer || '',
    letztesProjekt: empf.letztesProjekt ? (empf.letztesProjekt.titel || empf.letztesProjekt.ergebnis?.betreff || '') : '',
    betrieb: betrieb.firmenname || '',
    absender: betrieb.inhaber || betrieb.firmenname || '',
    telefon: betrieb.telefon || '',
  };
  const fuelle = (t) => String(t || '').replace(/\{(\w+)\}/g, (m, key) => (key in werte ? werte[key] : m));
  const gruss = mitSignatur ? '' : `\n\nMit freundlichen Grüßen\n${werte.absender}${werte.betrieb && werte.betrieb !== werte.absender ? `\n${werte.betrieb}` : ''}`;
  const rumpf = fuelle(text).replace(/\n{3,}/g, '\n\n').trim();
  return {
    an: empf.email,
    betreff: fuelle(betreff).replace(/\s+/g, ' ').trim(),
    text: `${rumpf}${/mit freundlichen grüßen|viele grüße|beste grüße/i.test(rumpf) ? '' : gruss}\n\n${abmeldeHinweis(betrieb)}`,
  };
}

/** Prüft Betreff/Text vor dem Versand. */
export function pruefeSerie({ betreff, text, liste }) {
  if (!String(betreff || '').trim()) throw new Error('Bitte einen Betreff eingeben.');
  if (String(text || '').trim().length < 10) throw new Error('Bitte einen Text eingeben.');
  const fehl = unbekanntePlatzhalter(betreff, text);
  if (fehl.length) throw new Error(`Unbekannte Platzhalter: ${fehl.map((x) => `{${x}}`).join(', ')}`);
  if (!liste.length) throw new Error('Keine Empfänger – Filter oder Einwilligungen prüfen.');
  if (liste.length > MAX_EMPFAENGER) throw new Error(`Höchstens ${MAX_EMPFAENGER} Empfänger je Serie (Gmail-Tageslimit). Bitte den Filter enger fassen.`);
}

/** Eintrag für den Verlauf (betrieb.serienmails, die letzten 20). */
export function serienProtokoll(alt = [], eintrag) {
  return [eintrag, ...(alt || [])].slice(0, 20);
}
