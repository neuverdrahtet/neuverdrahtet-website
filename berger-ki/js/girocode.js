// QR-Code zum Bezahlen (GiroCode / EPC-QR, EPC069-12 Version 002): Kunde
// scannt ihn mit der Banking-App, Empfänger, IBAN, Betrag und
// Verwendungszweck sind dann ausgefüllt. Reine Logik, in Node testbar.
import qrcode from '../vendor/qrcode-generator.mjs';

const MAX_BYTES = 331;

const utf8 = (s) => new TextEncoder().encode(s);
const sauber = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Auf höchstens n Zeichen kürzen. */
const kuerze = (s, n) => [...sauber(s)].slice(0, n).join('');

export const ibanNormal = (iban) => String(iban || '').replace(/\s+/g, '').toUpperCase();

/** Prüfziffer der IBAN (ISO 13616, Modulo 97). */
export function ibanGueltig(iban) {
  const i = ibanNormal(iban);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(i)) return false;
  if (i.startsWith('DE') && i.length !== 22) return false;
  const umgestellt = `${i.slice(4)}${i.slice(0, 4)}`.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rest = 0;
  for (const z of umgestellt) rest = (rest * 10 + Number(z)) % 97;
  return rest === 1;
}

/**
 * Inhalt des EPC-QR-Codes. Liefert { text } oder { fehler }.
 * zweck: Verwendungszweck (unstrukturiert, max. 140 Zeichen).
 */
export function epcText({ name, iban, bic = '', betrag, zweck = '' }) {
  const i = ibanNormal(iban);
  if (!ibanGueltig(i)) return { fehler: 'IBAN fehlt oder ist ungültig.' };
  const n = kuerze(name, 70);
  if (!n) return { fehler: 'Kontoinhaber bzw. Firmenname fehlt.' };
  const b = Math.round(Number(betrag) * 100) / 100;
  if (!(b >= 0.01 && b <= 999999999.99)) return { fehler: 'Betrag muss zwischen 0,01 € und 999.999.999,99 € liegen.' };
  const bc = String(bic || '').replace(/\s+/g, '').toUpperCase();
  const bicOk = /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bc) ? bc : '';
  let z = kuerze(zweck, 140);
  // Leere Zeilen am Ende dürfen entfallen
  const zeilen = () => ['BCD', '002', '1', 'SCT', bicOk, n, i, `EUR${b.toFixed(2)}`, '', '', z].join('\n').replace(/\n+$/, '');
  while (utf8(zeilen()).length > MAX_BYTES && z) z = [...z].slice(0, -1).join('');
  return { text: zeilen() };
}

/**
 * QR-Matrix (Fehlerkorrektur M, wie im EPC-Standard vorgeschrieben).
 * { groesse, dunkel(zeile, spalte) }
 */
export function qrMatrix(text) {
  const qr = qrcode(0, 'M');
  // UTF-8-Bytes als Zeichen 0-255 übergeben (die Bibliothek nimmt je Zeichen ein Byte)
  qr.addData(String.fromCharCode(...utf8(text)), 'Byte');
  qr.make();
  const groesse = qr.getModuleCount();
  return { groesse, dunkel: (r, c) => qr.isDark(r, c) };
}

/** Verwendungszweck für eine Rechnung oder Mahnung. */
export function zweckFuerRechnung({ nummer, kundennummer = '' }) {
  return [nummer ? `Rechnung ${nummer}` : '', kundennummer ? `Kd-Nr. ${kundennummer}` : ''].filter(Boolean).join(' ');
}

/**
 * GiroCode für eine Rechnung: null, wenn ausgeschaltet oder nicht möglich
 * (Gutschrift, Storno, nichts zu zahlen, keine gültige IBAN).
 */
export function girocodeFuerBeleg({ betrieb = {}, betrag, nummer, kundennummer = '' }) {
  if (betrieb.girocode === false) return null;
  const r = epcText({ name: betrieb.kontoinhaber || betrieb.firmenname, iban: betrieb.iban, bic: betrieb.bic, betrag, zweck: zweckFuerRechnung({ nummer, kundennummer }) });
  return r.text || null;
}
