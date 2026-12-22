// Automatischer Rechnungsversand und Lexware-Buchung: reine Logik (Vorlagen,
// Regeln, E-Mail im MIME-Format). In Node testbar.
import { belegBetraege, formatEuro, formatDatum, briefAnrede } from './logik.js';

export const AUTO_MAIL = {
  aus: 'Nicht automatisch senden',
  vertraege: 'Nur Vertragsrechnungen',
  alle: 'Alle Rechnungen und Abschlagsrechnungen',
};

export const MAIL_TEXT_STANDARD = `{anrede}

anbei erhalten Sie unsere {belegart} {nummer} über {betrag}. Bitte überweisen Sie den Betrag bis zum {faellig}.

Bei Fragen sind wir gerne für Sie da.

Mit freundlichen Grüßen
{absender}
{firma}`;

const NAMEN = { rechnung: 'Rechnung', schluss: 'Schlussrechnung', abschlag: 'Abschlagsrechnung', storno: 'Stornorechnung' };

export function belegArt(beleg) {
  if (beleg?.storno) return 'storno';
  if (beleg?.abschlag) return 'abschlag';
  if ((beleg?.abschlaege || []).length) return 'schluss';
  return 'rechnung';
}

/** Ob eine neu erstellte Rechnung automatisch per E-Mail rausgehen soll. */
export function sollMailen(betrieb = {}, { beleg, projekt, kunde } = {}) {
  const modus = betrieb.autoMail || 'aus';
  if (modus === 'aus' || !beleg || beleg.storno) return { ja: false, grund: 'aus' };
  if (modus === 'vertraege' && !projekt?.vertragId) return { ja: false, grund: 'kein Vertrag' };
  const an = String(kunde?.rechnungEmail || kunde?.email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(an)) return { ja: false, grund: 'keine E-Mail-Adresse beim Kunden' };
  if (beleg.versendetAm) return { ja: false, grund: 'schon versendet' };
  return { ja: true, an };
}

/** Ob eine neue Rechnung (auch Storno) automatisch in Lexware gebucht werden soll. */
export function sollBuchen(betrieb = {}, { beleg } = {}) {
  return !!(betrieb.autoLexware && beleg && !beleg.lexwareId);
}

/** Betreff und Text der E-Mail aus der Vorlage. */
export function rechnungsMail({ betrieb = {}, kunde = null, beleg, projekt = null, mitSignatur = false }) {
  const art = NAMEN[belegArt(beleg)];
  const b = belegBetraege(beleg);
  const werte = {
    anrede: briefAnrede(kunde),
    belegart: art,
    nummer: beleg.nummer,
    betrag: formatEuro(b.zahlbetrag),
    faellig: formatDatum(beleg.faelligAm || beleg.datum),
    projekt: projekt?.titel || beleg.betreff || '',
    absender: betrieb.inhaber || betrieb.firmenname || '',
    firma: betrieb.firmenname || '',
  };
  const fuelle = (t) => String(t).replace(/\{(\w+)\}/g, (m, k) => (k in werte ? werte[k] : m));
  // Mit Signatur stehen Name und Firma schon darunter: im Standardtext nicht doppelt
  let vorlage = String(betrieb.mailText || '').trim() || (mitSignatur ? MAIL_TEXT_STANDARD.replace(/\n\{absender\}\n\{firma\}$/, '') : MAIL_TEXT_STANDARD);
  // Schon online bezahlt (Anzahlung bei der Auftragserteilung): keine Zahlungsaufforderung
  if (beleg.bezahlt && beleg.zahlung?.quelle === 'online') {
    werte.bezahltAm = formatDatum(beleg.zahlung.datum || beleg.bezahltAm);
    vorlage = vorlage.replace('Bitte überweisen Sie den Betrag bis zum {faellig}.', 'Den Betrag haben Sie am {bezahltAm} bereits online bezahlt – vielen Dank!');
  }
  return {
    betreff: fuelle(String(betrieb.mailBetreff || '').trim() || `${art} {nummer}${werte.projekt ? ': {projekt}' : ''} – {firma}`),
    text: fuelle(vorlage),
  };
}

// ---------------------------------------------------------------------------
// E-Mail im MIME-Format (für die Gmail-API: raw, base64url)
// ---------------------------------------------------------------------------
const b64 = (bytes) => {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const utf8 = (t) => new TextEncoder().encode(t);
const kopfWort = (t) => (/^[\x20-\x7e]*$/.test(t) ? t : `=?UTF-8?B?${b64(utf8(t))}?=`);
const zeilen76 = (s) => s.replace(/(.{76})/g, '$1\r\n');

/**
 * Baut die Nachricht. anhaenge: [{ name, mime, bytes: Uint8Array }].
 * Liefert die Bytes der fertigen Nachricht.
 */
export function mimeNachricht({ an, betreff, text, html = '', anhaenge = [], von = '', antwortAn = '', antwortAuf = '', grenze = `bk${Date.now().toString(36)}` }) {
  if (/[\r\n]/.test(`${an}${betreff}${von}${antwortAn}${antwortAuf}`)) throw new Error('Ungültige Zeichen im E-Mail-Kopf.');
  const kopf = [
    von ? `From: ${von}` : '',
    `To: ${an}`,
    antwortAn ? `Reply-To: ${antwortAn}` : '',
    antwortAuf ? `In-Reply-To: ${antwortAuf}` : '',
    antwortAuf ? `References: ${antwortAuf}` : '',
    `Subject: ${kopfWort(betreff)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${grenze}"`,
  ].filter(Boolean).join('\r\n');
  const textTeil = `Content-Type: text/plain; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n${zeilen76(b64(utf8(String(text).replace(/\r?\n/g, '\r\n'))))}\r\n`;
  // Mit HTML (Signatur mit Logo): Text und HTML als Alternativen, Mailprogramm wählt
  const inhalt = html
    ? `Content-Type: multipart/alternative; boundary="${grenze}a"\r\n\r\n--${grenze}a\r\n${textTeil}--${grenze}a\r\nContent-Type: text/html; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n${zeilen76(b64(utf8(String(html))))}\r\n--${grenze}a--\r\n`
    : textTeil;
  const teile = [
    `--${grenze}\r\n${inhalt}`,
    ...anhaenge.map((a) => {
      const name = String(a.name || 'anhang').replace(/["\r\n]/g, '');
      return `--${grenze}\r\nContent-Type: ${a.mime || 'application/octet-stream'}; name="${kopfWort(name)}"\r\nContent-Disposition: attachment; filename="${kopfWort(name)}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${zeilen76(b64(a.bytes))}\r\n`;
    }),
    `--${grenze}--`,
  ];
  return utf8(`${kopf}\r\n\r\n${teile.join('')}`);
}

/** base64url ohne Auffüllung (Gmail „raw“). */
export function base64url(bytes) {
  return b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// ---------------------------------------------------------------------------
// E-Mail-Signatur
// ---------------------------------------------------------------------------
export const SIGNATUR_QUELLEN = {
  gmail: 'Gmail-Signatur übernehmen (sonst aus Firmendaten)',
  firma: 'Aus den Firmendaten',
  eigen: 'Eigener Text',
  keine: 'Keine Signatur',
};

const escHtml = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Klartext als HTML (Zeilenumbrüche bleiben, Links werden klickbar). */
export function textAlsHtml(text) {
  return escHtml(String(text || '')).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`).replace(/\r?\n/g, '<br>');
}

/** Signatur aus den Firmendaten: { text, html } oder null, wenn nichts eingetragen ist. */
export function signaturAusBetrieb(b = {}) {
  const ort = [b.plz, b.ort].filter(Boolean).join(' ');
  const zeilen = [
    b.inhaber, b.firmenname,
    [b.strasse, ort].filter(Boolean).join(', '),
    b.telefon ? `Tel.: ${b.telefon}` : '',
    b.email ? `E-Mail: ${b.email}` : '',
    b.website || '',
  ].map((z) => String(z || '').trim()).filter(Boolean);
  if (!zeilen.length) return null;
  const text = zeilen.join('\n');
  return { text, html: textAlsHtml(text) };
}

/** Eigener Signaturtext. */
export function signaturAusText(t) {
  const text = String(t || '').trim();
  return text ? { text, html: textAlsHtml(text) } : null;
}

/** Mailtext mit Signatur (wie Gmail: „-- “ darüber) und ggf. Zitat darunter: { text, html }. */
export function mitSignatur({ text, signatur = null, zitat = '' }) {
  const t = String(text || '').replace(/\s+$/, '');
  if (!signatur) return { text: t + zitat, html: '' };
  return {
    text: `${t}\n\n-- \n${signatur.text}${zitat}`,
    html: `<div dir="ltr">${textAlsHtml(t)}<br><br><div class="gmail_signature">-- <br>${signatur.html}</div>${zitat ? `<br>${textAlsHtml(zitat.replace(/^\n+/, ''))}` : ''}</div>`,
  };
}
