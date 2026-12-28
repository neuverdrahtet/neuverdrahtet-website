// Kreditlimit je Kunde und Bauhandwerkersicherung (§ 650f BGB):
// offene Posten + noch nicht berechneter Auftragswert gegen das Limit,
// Musterschreiben „Sicherheit anfordern“ für Unternehmer-Kunden.

import { summen, offenePosten, steuerFuer } from './logik.js';

export const KL_HINWEIS = 'Bauhandwerkersicherung nach § 650f BGB: Der Unternehmer kann vom Besteller Sicherheit für die vereinbarte und noch nicht gezahlte Vergütung zuzüglich 10 % für Nebenforderungen verlangen (z. B. Bankbürgschaft), auch nach der Abnahme. Leistet der Besteller nicht innerhalb einer angemessenen Frist (meist 7–14 Tage), darf die Arbeit eingestellt oder der Vertrag gekündigt werden. Gilt nicht gegenüber Verbrauchern bei Verbraucherbau- oder Bauträgerverträgen und nicht gegenüber der öffentlichen Hand bzw. Sondervermögen. Die Kosten der Sicherheit (bis 2 % p. a.) trägt der Unternehmer. Keine Rechtsberatung.';
export const KL_WARN = 80;

const r2 = (n) => Math.round(n * 100) / 100;
const zahl = (v) => { const n = Number(String(v ?? '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const plus = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const LAUFEND = new Set(['angenommen']);

export function limitAusEingabe(d = {}) {
  const limit = zahl(d.limit);
  if (limit < 0) throw new Error('Das Kreditlimit kann nicht negativ sein.');
  return { limit: r2(limit), oeffentlich: !!d.oeffentlich && d.oeffentlich !== 'false', notiz: String(d.notiz || '').trim().slice(0, 300) };
}

/** Noch nicht berechneter Auftragswert (brutto) eines laufenden Projekts. */
export function offenerAuftragswert(p, betrieb = {}) {
  if (!p || p._geloescht || p.rechnung || !LAUFEND.has(p.status)) return 0;
  const pos = p.ergebnis?.positionen || [];
  if (!pos.length) return 0;
  const s = summen(pos, steuerFuer(betrieb, p));
  const ab = (p.abschlaege || []).filter((a) => !a.storno).reduce((n, a) => n + (Number(a.brutto) || 0), 0);
  return r2(Math.max(0, s.brutto - ab));
}

/** Engagement eines Kunden: offene Posten + offener Auftragswert gegen Limit. */
export function engagement(kunde, projekte = [], heute, betrieb = {}) {
  const eigene = projekte.filter((p) => !p._geloescht && p.kundeId === kunde?.id);
  const op = offenePosten(eigene, heute);
  const offen = r2(op.reduce((n, o) => n + Math.max(0, o.betrag || 0), 0));
  const ueberfaellig = r2(op.filter((o) => o.ueberfaellig > 0).reduce((n, o) => n + Math.max(0, o.betrag || 0), 0));
  const auftrag = r2(eigene.reduce((n, p) => n + offenerAuftragswert(p, betrieb), 0));
  const summe = r2(offen + auftrag);
  const limit = Number(kunde?.kredit?.limit) || 0;
  const quote = limit ? Math.round((summe / limit) * 100) : null;
  return { offen, ueberfaellig, auftrag, summe, limit, quote, stand: !limit ? 'ohne' : summe > limit ? 'ueber' : quote >= KL_WARN ? 'warn' : 'ok' };
}

/** Prüfung vor Auftragsannahme: neuer Auftragswert brutto dazu. */
export function pruefeNeuenAuftrag(kunde, projekte, betragBrutto, heute, betrieb = {}) {
  const e = engagement(kunde, projekte, heute, betrieb);
  if (!e.limit) return { ...e, neu: r2(e.summe + betragBrutto), ok: true };
  const neu = r2(e.summe + (Number(betragBrutto) || 0));
  return { ...e, neu, ok: neu <= e.limit, quoteNeu: Math.round((neu / e.limit) * 100) };
}

/** Darf § 650f verlangt werden? */
export function sicherheitMoeglich(kunde) {
  if (!kunde) return { ok: false, grund: 'Kein Kunde' };
  if (kunde.kredit?.oeffentlich) return { ok: false, grund: 'Öffentlicher Auftraggeber – § 650f gilt nicht' };
  if (!kunde.firma) return { ok: false, grund: 'Verbraucher – § 650f gilt bei Verbraucherbauverträgen nicht' };
  return { ok: true, grund: '' };
}

/** Höhe der Sicherheit: noch nicht gezahlte Vergütung des Projekts + 10 %. */
export function sicherheitHoehe(p, heute, betrieb = {}) {
  const op = offenePosten([p], heute).reduce((n, o) => n + Math.max(0, o.betrag || 0), 0);
  const basis = r2(op + offenerAuftragswert(p, betrieb));
  return { basis, neben: r2(basis * 0.1), summe: r2(basis * 1.1) };
}

/** Anforderung am Projekt vermerken (p.sicherheit650f). */
export function anforderungSetzen(p, { betrag, frist, heute }) {
  if (!ISO.test(String(frist || ''))) throw new Error('Bitte eine Frist setzen.');
  if (!(Number(betrag) > 0)) throw new Error('Kein offener Betrag – Sicherheit nicht nötig.');
  return { ...p, sicherheit650f: { angefordertAm: heute, frist, betrag: r2(Number(betrag)), erhaltenAm: '' } };
}

export function anforderungText(p, kunde, { betrieb = {}, heute, frist, betrag }) {
  const e = (n) => `${r2(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;
  const de = (d) => d.split('-').reverse().join('.');
  const f = frist || plus(heute, 10);
  return {
    betreff: `Bauhandwerkersicherung nach § 650f BGB – ${p.titel || 'Bauvorhaben'}`,
    text: `Sehr geehrte Damen und Herren,\n\nfür das Bauvorhaben „${p.titel || ''}“${p.ort ? ` in ${p.ort}` : ''} haben Sie uns mit Elektroarbeiten beauftragt. Gemäß § 650f BGB fordern wir Sie auf, uns für die vereinbarte und noch nicht gezahlte Vergütung einschließlich 10 % für Nebenforderungen eine Sicherheit in Höhe von\n\n${e(betrag)}\n\nbis spätestens ${de(f)} zu leisten, zum Beispiel durch eine unbefristete, selbstschuldnerische Bürgschaft einer deutschen Bank oder Sparkasse.\n\nWird die Sicherheit nicht fristgerecht geleistet, sind wir berechtigt, die Leistung zu verweigern oder den Vertrag zu kündigen (§ 650f Abs. 5 BGB). Die üblichen Kosten der Sicherheit bis zu 2 % im Jahr erstatten wir Ihnen.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || ''}\n${betrieb.firmenname || ''}`,
    an: kunde?.email || '',
  };
}

/** Übersicht aller Kunden mit Limit oder offener Anforderung. */
export function kreditUebersicht(kunden = [], projekte = [], heute, betrieb = {}) {
  const out = [];
  for (const k of kunden) {
    if (k._geloescht) continue;
    const e = engagement(k, projekte, heute, betrieb);
    const anf = projekte.filter((p) => !p._geloescht && p.kundeId === k.id && p.sicherheit650f && !p.sicherheit650f.erhaltenAm);
    if (e.limit || anf.length) out.push({ kunde: k, e, anforderungen: anf });
  }
  return out.sort((a, b) => (b.e.quote ?? -1) - (a.e.quote ?? -1));
}

export function kreditAufgaben(kunden, projekte, heute, betrieb = {}) {
  const out = [];
  for (const { kunde, e, anforderungen } of kreditUebersicht(kunden, projekte, heute, betrieb)) {
    if (e.stand === 'ueber') out.push({ kunde, art: 'ueber', text: `Kreditlimit überschritten: ${kunde.firma || kunde.nachname || ''} (${e.quote} %)` });
    else if (e.stand === 'warn') out.push({ kunde, art: 'warn', text: `Kreditlimit zu ${e.quote} % ausgeschöpft: ${kunde.firma || kunde.nachname || ''}` });
    for (const p of anforderungen) if (p.sicherheit650f.frist < heute) out.push({ kunde, p, art: 'frist', text: `Sicherheit § 650f nicht geleistet (Frist ${p.sicherheit650f.frist.split('-').reverse().join('.')}) – ${p.titel}` });
  }
  return out;
}
