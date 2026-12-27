// Notfallordner: alles, was eine Vertretung braucht, wenn der Chef ausfällt –
// Vertretung und Vollmachten, Bank, Steuerbüro, Versicherungen und Verträge,
// wo Zugänge hinterlegt sind (ohne Passwörter), Firmennachweise, laufende
// Aufträge, offene Posten, Team und Lieferanten. Gespeichert in betrieb.notfall.
// Reine Logik (tests/runde18.test.mjs); das PDF baut app.js mit tabellePdf.
import { bvTitel, BV_NAME, aktuellesEnde } from './betriebsvertraege.js';
import { fnTitel, aktuelleNachweise, fnStatus } from './firmennachweise.js';

export const NF_HINWEIS = 'Keine Passwörter, PINs oder TANs eintragen – nur, wo sie hinterlegt sind (z. B. „Passwort-Manager, Notfallzugang bei Steuerbüro“). Vollmachten und Testament bitte rechtlich prüfen lassen; keine Rechtsberatung.';
export const NF_ABSCHNITTE = ['vertretung', 'bank', 'steuerbuero', 'zugaenge', 'hinweise'];
export const MAX_ZUGAENGE = 40;
const txt = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const lang = (v, n = 2000) => String(v ?? '').replace(/\r/g, '').trim().slice(0, n);

/** Wirkt wie ein Passwort/PIN/TAN? (Schutz gegen versehentliches Eintragen) */
export function siehtNachGeheimnisAus(s) {
  const t = String(s || '');
  if (/\b(passwort|password|kennwort|pin|tan|puk)\s*[:=]\s*\S{3,}/i.test(t)) return true;
  // lange Zeichenfolge mit Ziffern, Buchstaben und Sonderzeichen ohne Leerzeichen
  return t.split(/\s+/).some((w) => w.length >= 8 && /\d/.test(w) && /[a-z]/i.test(w) && /[^a-z0-9äöüß.\-/@]/i.test(w) && !/^https?:/i.test(w) && !/@.+\./.test(w));
}

/** Formular → betrieb.notfall. Wirft, wenn etwas nach Passwort aussieht. */
export function notfallAusEingabe(d = {}, { am = '', von = '' } = {}) {
  const zugaenge = (d.zugaenge || []).map((z) => ({ dienst: txt(z.dienst, 80), wer: txt(z.wer, 80), wo: txt(z.wo, 160) })).filter((z) => z.dienst).slice(0, MAX_ZUGAENGE);
  const nf = {
    vertretung: { name: txt(d.vertretungName, 80), telefon: txt(d.vertretungTelefon, 40), email: txt(d.vertretungEmail, 120), vollmacht: txt(d.vollmacht, 200) },
    vertretung2: { name: txt(d.vertretung2Name, 80), telefon: txt(d.vertretung2Telefon, 40) },
    bank: { institut: txt(d.bankInstitut, 80), berater: txt(d.bankBerater, 80), telefon: txt(d.bankTelefon, 40), hinweis: txt(d.bankHinweis, 200) },
    steuerbuero: { name: txt(d.stbName, 80), ansprechpartner: txt(d.stbAnsprechpartner, 80), telefon: txt(d.stbTelefon, 40), email: txt(d.stbEmail, 120) },
    zugaenge,
    unterlagen: txt(d.unterlagen, 300),
    hinweise: lang(d.hinweise, 2000),
    geprueftAm: txt(am, 10), geprueftVon: txt(von, 80),
  };
  const verdacht = [...zugaenge.flatMap((z) => [z.wer, z.wo]), nf.bank.hinweis, nf.unterlagen, nf.hinweise, nf.vertretung.vollmacht].find(siehtNachGeheimnisAus);
  if (verdacht) throw new Error('Das sieht nach einem Passwort oder einer PIN aus. Bitte nur eintragen, wo der Zugang hinterlegt ist.');
  return nf;
}

/** Was fehlt noch im Notfallordner? → [text] */
export function notfallLuecken(nf = {}, { vertraege = [], nachweise = [] } = {}) {
  const l = [];
  if (!nf.vertretung?.name) l.push('Vertretung (wer führt den Betrieb weiter?)');
  if (!nf.vertretung?.vollmacht) l.push('Wo liegt die Vollmacht (Bank, Behörden)?');
  if (!nf.bank?.institut) l.push('Bank und Ansprechpartner');
  if (!nf.steuerbuero?.name) l.push('Steuerbüro');
  if (!(nf.zugaenge || []).length) l.push('Wo Zugänge hinterlegt sind (Online-Banking, E-Mail, ELSTER, Großhändler …)');
  if (!vertraege.some((v) => v.art === 'versicherung')) l.push('Versicherungen (unter Betriebsverträge)');
  if (!nachweise.length) l.push('Firmennachweise (Handwerksrolle, Versicherungsnachweise …)');
  if (nf.geprueftAm && nf.geprueftAm < new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10)) l.push('Seit über einem Jahr nicht geprüft');
  return l;
}

/**
 * Abschnitte für das PDF: [{ titel, kopf, zeilen }].
 * Eingaben sind bereits geladene Listen; offenePosten: [{ name, nummer, betrag, faellig }].
 */
export function notfallAbschnitte({ betrieb = {}, vertraege = [], nachweise = [], auftraege = [], offenePosten = [], mitarbeiter = [], lieferanten = [], heute }) {
  const nf = betrieb.notfall || {};
  const e = (n) => `${(Math.round((Number(n) || 0) * 100) / 100).toFixed(2).replace('.', ',')} €`;
  const d = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('.') : '');
  const ab = [];
  ab.push({ titel: 'Vertretung und Ansprechpartner', kopf: ['Wer', 'Name', 'Kontakt', 'Hinweis'], zeilen: [
    ['Vertretung', nf.vertretung?.name || '–', [nf.vertretung?.telefon, nf.vertretung?.email].filter(Boolean).join(' · '), nf.vertretung?.vollmacht ? `Vollmacht: ${nf.vertretung.vollmacht}` : ''],
    ...(nf.vertretung2?.name ? [['2. Vertretung', nf.vertretung2.name, nf.vertretung2.telefon || '', '']] : []),
    ['Bank', nf.bank?.institut || '–', [nf.bank?.berater, nf.bank?.telefon].filter(Boolean).join(' · '), nf.bank?.hinweis || ''],
    ['Steuerbüro', nf.steuerbuero?.name || '–', [nf.steuerbuero?.ansprechpartner, nf.steuerbuero?.telefon, nf.steuerbuero?.email].filter(Boolean).join(' · '), ''],
    ['Betrieb', betrieb.firmenname || '', [betrieb.telefon, betrieb.email].filter(Boolean).join(' · '), [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
  ] });
  ab.push({ titel: 'Zugänge – wo hinterlegt (keine Passwörter)', kopf: ['Dienst', 'Wer hat Zugriff', 'Wo hinterlegt'], zeilen: (nf.zugaenge || []).map((z) => [z.dienst, z.wer || '', z.wo || '']) });
  const aktiv = vertraege.filter((v) => !v._geloescht && !(v.gekuendigtAm && aktuellesEnde(v, heute) && aktuellesEnde(v, heute) < heute));
  ab.push({ titel: 'Versicherungen', kopf: ['Versicherung', 'Vertragsnr.', 'Ansprechpartner', 'Beitrag'], zeilen: aktiv.filter((v) => v.art === 'versicherung').map((v) => [bvTitel(v), v.vertragsnummer || '', v.ansprechpartner || '', v.beitrag ? e(v.beitrag) : '']) });
  ab.push({ titel: 'Laufende Verträge', kopf: ['Art', 'Vertrag', 'Vertragsnr.', 'Läuft bis'], zeilen: aktiv.filter((v) => v.art !== 'versicherung').map((v) => [BV_NAME[v.art] || v.art, bvTitel(v), v.vertragsnummer || '', d(aktuellesEnde(v, heute)) || 'unbefristet']) });
  ab.push({ titel: 'Firmennachweise', kopf: ['Nachweis', 'Gültig bis', 'Stand'], zeilen: aktuelleNachweise(nachweise).map((n) => { const s = fnStatus(n, heute); return [fnTitel(n), d(n.gueltigBis) || '–', { ok: 'gültig', bald: 'läuft bald ab', abgelaufen: 'abgelaufen', unbefristet: 'unbefristet' }[s] || s]; }) });
  ab.push({ titel: 'Laufende Aufträge', kopf: ['Auftrag', 'Kunde', 'Summe netto', 'Hinweis'], zeilen: auftraege.map((a) => [a.titel, a.kunde || '', e(a.netto), a.hinweis || '']) });
  ab.push({ titel: 'Offene Rechnungen (Forderungen)', kopf: ['Kunde', 'Rechnung', 'Fällig', 'Offen'], zeilen: offenePosten.map((o) => [o.name, o.nummer || '', d(o.faellig), e(o.betrag)]) });
  ab.push({ titel: 'Team', kopf: ['Name', 'Rolle', 'Telefon'], zeilen: mitarbeiter.filter((m) => !m._geloescht && !m.austrittsdatum).map((m) => [m.name || [m.vorname, m.nachname].filter(Boolean).join(' '), m.rolle || m.position || '', m.telefon || '']) });
  ab.push({ titel: 'Lieferanten', kopf: ['Lieferant', 'Kundennr.', 'Kontakt'], zeilen: lieferanten.filter((l) => !l._geloescht).map((l) => [l.name || '', l.kundennummer || '', [l.ansprechpartner, l.telefon, l.email].filter(Boolean).join(' · ')]) });
  if (nf.unterlagen || nf.hinweise) ab.push({ titel: 'Unterlagen und Hinweise', kopf: ['Was', 'Text'], zeilen: [...(nf.unterlagen ? [['Wo liegen die Ordner/Originale', nf.unterlagen]] : []), ...(nf.hinweise ? [['Hinweise', nf.hinweise]] : [])] });
  return ab;
}
