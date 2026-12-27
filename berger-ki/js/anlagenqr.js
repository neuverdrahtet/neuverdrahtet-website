// QR-Aufkleber an Anlagen (Verteiler, Wallbox, PV, Speicher …): Der Code öffnet
// beim Kunden eine vorausgefüllte Störungsmeldung/Wartungsanfrage – per Mail
// (Standard), Telefon oder eine eigene Formular-Adresse. In der App erkennt der
// Scanner den Code und öffnet Kunde und Anlage. Reine Logik (tests/runde18.test.mjs).
import { anlageName, ANLAGEN_TYPEN } from './anlagen.js';

export const QR_ZIELE = { mail: 'E-Mail an den Betrieb', telefon: 'Anruf beim Betrieb', url: 'Eigene Formular-Adresse' };
export const QR_TYPEN_STANDARD = ['verteilung', 'wallbox', 'pv', 'speicher'];
const PRAEFIX = 'BKI-A';

/** Kurzcode für eine Anlage: BKI-A:<kundeId>:<anlageId> */
export function anlagenCode(kundeId, anlageId) {
  return `${PRAEFIX}:${String(kundeId || '').trim()}:${String(anlageId || '').trim()}`;
}

/** Code aus einem gescannten Text lesen (auch aus Mail-Betreff oder URL). → { kundeId, anlageId } | null */
export function anlagenCodeLesen(text) {
  const t = (() => { try { return decodeURIComponent(String(text || '')); } catch { return String(text || ''); } })();
  const m = t.match(/BKI-A:([A-Za-z0-9_-]{1,80}):([A-Za-z0-9_-]{1,80})/);
  return m ? { kundeId: m[1], anlageId: m[2] } : null;
}

const kundeName = (k = {}) => k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ') || '';

/** Einstellungen (betrieb.anlagenQr) mit Standardwerten. */
export function qrEinstellungen(betrieb = {}) {
  const e = betrieb.anlagenQr || {};
  const ziel = QR_ZIELE[e.ziel] ? e.ziel : 'mail';
  return { ziel, url: String(e.url || '').trim(), text: String(e.text || 'Störung oder Wartung? Code scannen.').slice(0, 60) };
}

/**
 * Inhalt des QR-Codes für eine Anlage.
 * mail: mailto: mit Betreff und vorausgefülltem Text; telefon: tel:; url: eigene Adresse mit Parametern.
 */
export function anlagenQrInhalt({ betrieb = {}, kunde = {}, anlage = {} }) {
  const e = qrEinstellungen(betrieb);
  const code = anlagenCode(kunde.id, anlage.id);
  const name = anlageName(anlage);
  if (e.ziel === 'telefon' && betrieb.telefon) return `tel:${String(betrieb.telefon).replace(/[^\d+]/g, '')}`;
  if (e.ziel === 'url' && /^https:\/\//i.test(e.url)) {
    const u = new URL(e.url);
    u.searchParams.set('anlage', code);
    u.searchParams.set('betreff', `Störung/Wartung: ${name}`);
    return u.toString();
  }
  if (!betrieb.email) return code;
  const betreff = `Störung/Wartung: ${name} (${code})`;
  // kurz halten: je kürzer der Inhalt, desto gröber und besser lesbar der QR-Code auf dem Aufkleber
  const text = [
    `Anlage: ${name}${anlage.standort ? ` (${anlage.standort})` : ''}`,
    `Kunde: ${kundeName(kunde)}${kunde.ort ? `, ${kunde.ort}` : ''}`,
    '[ ] Störung  [ ] Wartung  [ ] Frage',
    'Was ist passiert?', '', 'Rückrufnummer:',
  ].join('\n');
  return `mailto:${betrieb.email}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text)}`;
}

/**
 * Etiketten für einen Etikettenbogen: [{ code, inhalt, titel, zeile2, zeile3 }].
 * typen: welche Anlagentypen (Standard: Verteiler, Wallbox, PV, Speicher; leer = alle).
 */
export function anlagenEtiketten({ betrieb = {}, kunden = [], typen = QR_TYPEN_STANDARD, nurIds = null } = {}) {
  const e = qrEinstellungen(betrieb);
  const liste = [];
  for (const k of kunden) {
    if (!k || k._geloescht || k.anonymisiert) continue;
    for (const a of k.anlagen || []) {
      if (a.stillgelegt) continue;
      if (nurIds ? !nurIds.includes(a.id) : typen.length && !typen.includes(a.typ)) continue;
      liste.push({
        code: anlagenCode(k.id, a.id),
        inhalt: anlagenQrInhalt({ betrieb, kunde: k, anlage: a }),
        titel: `${ANLAGEN_TYPEN[a.typ]?.icon || ''} ${anlageName(a)}`.trim(),
        zeile2: e.text,
        zeile3: [betrieb.firmenname, betrieb.telefon].filter(Boolean).join(' · '),
        kunde: kundeName(k),
      });
    }
  }
  return liste;
}
