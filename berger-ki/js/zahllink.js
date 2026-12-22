// Online bezahlen per Link: Inhalt des öffentlichen Rechnungslinks
// (rechnungLinks/{token}) und Übernahme einer Online-Zahlung in die
// Rechnung. Reine Funktionen, ohne DOM - in Node testbar.
import { ibanGueltig, ibanNormal, zweckFuerRechnung } from './girocode.js';

export const ZAHLLINK_TAGE = 90;
const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;
const kurz = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/**
 * PayPal.me-Name aus Eingabe: "meinbetrieb", "paypal.me/meinbetrieb" oder
 * "https://www.paypal.com/paypalme/meinbetrieb". '' wenn ungültig.
 */
export function paypalMeName(eingabe) {
  const s = String(eingabe || '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '');
  const m = /^(?:paypal\.me\/|paypal\.com\/paypalme\/)?([A-Za-z0-9]{1,20})\/?(?:[\d.,]+(?:EUR)?\/?)?$/i.exec(s);
  return m ? m[1] : '';
}

/** PayPal.me-Adresse mit Betrag (Kunde muss nur noch bestätigen). */
export function paypalUrl(name, betrag) {
  const n = paypalMeName(name);
  if (!n) return '';
  const b = rund(betrag);
  return `https://www.paypal.com/paypalme/${encodeURIComponent(n)}${b > 0 ? `/${b.toFixed(2)}EUR` : ''}`;
}

/** Welche Bezahlwege für diesen Betrieb möglich sind. */
export function zahlwege(betrieb = {}, { stripeAktiv = false } = {}) {
  return {
    ueberweisung: ibanGueltig(betrieb.iban),
    paypal: betrieb.zahlPaypal !== false ? paypalMeName(betrieb.paypalMe) : '',
    karte: !!stripeAktiv && betrieb.zahlKarte !== false,
  };
}

/**
 * Inhalt des Rechnungslinks. beleg = Rechnung oder Abschlag, betrag = offener
 * Betrag (nach Gutschriften). Wirft, wenn nichts zu zahlen ist oder es keinen
 * Bezahlweg gibt.
 */
export function rechnungLinkInhalt({ projekt, beleg, betrag, kunde = null, betrieb = {}, stripeAktiv = false, seite = '', heute = new Date().toISOString().slice(0, 10), tage = ZAHLLINK_TAGE }) {
  const offen = rund(betrag);
  if (!(offen >= 0.5)) throw new Error('Es ist nichts mehr offen (mindestens 0,50 €).');
  if (beleg.storno || beleg.gutschrift) throw new Error('Für Storno und Gutschrift gibt es keinen Bezahllink.');
  const wege = zahlwege(betrieb, { stripeAktiv });
  if (!wege.ueberweisung && !wege.paypal && !wege.karte) throw new Error('Kein Bezahlweg eingerichtet: IBAN, PayPal.me oder Stripe unter Einstellungen › Online bezahlen eintragen.');
  const ablauf = new Date(`${heute}T23:59:00`);
  ablauf.setDate(ablauf.getDate() + tage);
  const titel = beleg.abschlag ? 'Abschlagsrechnung' : (beleg.abschlaege || []).length ? 'Schlussrechnung' : 'Rechnung';
  const kundeName = kunde ? kurz(kunde.firma || [kunde.vorname, kunde.nachname].filter(Boolean).join(' ') || kunde.name, 100) : '';
  return {
    art: 'rechnung',
    projektId: projekt?.id || '',
    beleg: { titel, nummer: kurz(beleg.nummer, 40), datum: beleg.datum || '', faelligAm: beleg.faelligAm || '', betrag: offen, abschlag: !!beleg.abschlag },
    projekt: { titel: kurz(projekt?.titel || beleg.betreff, 120) },
    kunde: { name: kundeName },
    betrieb: {
      firmenname: kurz(betrieb.firmenname, 100), strasse: kurz(betrieb.strasse, 100), plz: kurz(betrieb.plz, 10), ort: kurz(betrieb.ort, 60),
      telefon: kurz(betrieb.telefon, 40), email: kurz(betrieb.email, 120),
      logoDataUrl: String(betrieb.logoDataUrl || '').length < 400000 ? betrieb.logoDataUrl || '' : '',
    },
    ueberweisung: wege.ueberweisung ? {
      empfaenger: kurz(betrieb.kontoinhaber || betrieb.firmenname, 70),
      iban: ibanNormal(betrieb.iban), bic: kurz(betrieb.bic, 11).replace(/\s+/g, '').toUpperCase(), bank: kurz(betrieb.bank, 60),
      zweck: zweckFuerRechnung({ nummer: beleg.nummer, kundennummer: kunde?.kundennummer || '' }),
    } : null,
    zahlarten: { ueberweisung: wege.ueberweisung, paypal: wege.paypal, karte: wege.karte },
    seite: String(seite || ''),
    status: 'offen',
    ablaufAm: ablauf.toISOString(),
  };
}

/** IBAN in Vierergruppen zum Abschreiben. */
export const ibanLesbar = (iban) => ibanNormal(iban).replace(/(.{4})/g, '$1 ').trim();

/** Bezahllink in eine E-Mail einfügen: vor der Grußformel, sonst ans Ende. */
export function mitBezahllink(text, url) {
  if (!url || String(text).includes(url)) return text;
  const satz = `Sie können bequem online bezahlen:\n${url}`;
  const m = /\n\n(Mit freundlichen Grüßen|Freundliche Grüße|Viele Grüße|Beste Grüße|Herzliche Grüße)/.exec(text);
  return m ? `${text.slice(0, m.index)}\n\n${satz}${text.slice(m.index)}` : `${String(text).replace(/\s+$/, '')}\n\n${satz}`;
}

/**
 * Zahlung aus einem bezahlten Rechnungslink für die Rechnung aufbereiten.
 * null, wenn (noch) nichts zu übernehmen ist.
 */
export function onlineZahlung(link) {
  if (!link || link.status !== 'bezahlt' || !link.zahlung) return null;
  const z = link.zahlung;
  return {
    datum: /^\d{4}-\d{2}-\d{2}$/.test(z.am || '') ? z.am : String(z.gemeldetAm || '').slice(0, 10),
    betrag: rund(z.betrag),
    name: `Online-Zahlung (${z.art || 'Stripe'})`,
    zweck: `${link.beleg?.titel || 'Rechnung'} ${link.beleg?.nummer || ''}`.trim(),
    umsatzId: `online-${String(z.zahlungsId || z.sitzung || link.token || '').slice(0, 60)}`,
    quelle: 'online',
    anbieter: z.anbieter || 'stripe',
  };
}

/** Anzahlung aus einem Angebotslink als Zahlung (wie onlineZahlung) oder null. */
export function onlineAnzahlung(link) {
  const a = link?.anzahlung;
  if (!a || a.status !== 'bezahlt' || !a.zahlung) return null;
  const z = a.zahlung;
  const nummer = link.projekt?.angebot?.nummer || '';
  return {
    datum: /^\d{4}-\d{2}-\d{2}$/.test(z.am || '') ? z.am : String(z.gemeldetAm || '').slice(0, 10),
    betrag: rund(z.betrag),
    name: `Online-Zahlung (${z.art || 'Stripe'})`,
    zweck: `Anzahlung zu Angebot ${nummer}`.trim(),
    umsatzId: `online-${String(z.zahlungsId || z.sitzung || link.token || '').slice(0, 60)}`,
    quelle: 'online',
    anbieter: z.anbieter || 'stripe',
  };
}
