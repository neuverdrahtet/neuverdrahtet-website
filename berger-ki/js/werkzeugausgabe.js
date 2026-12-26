// Werkzeugausgabe per Scan: Monteure scannen das Etikett (BKI:inv:<id>) in der
// Mitarbeiter-App und melden „nehme ich“ / „gebe ich zurück“. Das Büro bucht
// die Meldung ins Inventar (werkzeugUmsetzen). Geräte mit abgelaufener
// Prüffrist sind gesperrt. Reine Logik (tests/runde9.test.mjs).

import { CODE_PREFIX } from './scan.js';
import { werkzeugUmsetzen } from './inventar.js';

export const WERKZEUG_PRAEFIX = '🧰 Werkzeug';
export const AKTIONEN = { nehmen: 'genommen', zurueck: 'zurückgegeben' };

/** Inventar-ID aus einem gescannten Code (nur Etiketten der App) oder ''. */
export function werkzeugIdAusCode(roh) {
  const c = String(roh || '').trim();
  const m = c.startsWith(CODE_PREFIX) ? c.slice(CODE_PREFIX.length) : '';
  return /^[\w-]{1,64}$/.test(m) ? m : '';
}

/** Prüffrist abgelaufen? (ohne Datum: nein) */
export const pruefungAbgelaufen = (w, heute) => !!w?.naechstePruefung && w.naechstePruefung < heute;

/** Daten der Meldung (notiz) prüfen. */
export function werkzeugMeldung(d = {}) {
  const id = String(d.id || '');
  if (!/^[\w-]{1,64}$/.test(id)) throw new Error('Dieser Code gehört zu keinem Gerät der App.');
  if (!AKTIONEN[d.aktion]) throw new Error('Unbekannte Aktion.');
  return { id, aktion: d.aktion, name: String(d.name || '').slice(0, 80) };
}

export const werkzeugText = (w) => `${WERKZEUG_PRAEFIX}: ${w.name || 'Gerät'} ${AKTIONEN[w.aktion]}`;

/**
 * Meldung im Büro anwenden. Liefert { werkzeug (neu) | null, fehler }.
 * „nehmen“ ist gesperrt, wenn die Prüffrist abgelaufen ist.
 */
export function werkzeugBuchen(w, meld, { heute, mitarbeiterName = '' }) {
  if (!w || w._geloescht || w.art !== 'werkzeug') return { werkzeug: null, fehler: 'Gerät nicht gefunden' };
  const a = meld.daten.werkzeug;
  if (a.aktion === 'nehmen') {
    if (pruefungAbgelaufen(w, heute)) return { werkzeug: null, fehler: `Prüffrist abgelaufen (${w.naechstePruefung}) – gesperrt` };
    if (w.standort?.typ === 'mitarbeiter' && w.standort.id === meld.mitarbeiterId) return { werkzeug: null, fehler: '' };
    return { werkzeug: werkzeugUmsetzen(w, { typ: 'mitarbeiter', id: meld.mitarbeiterId, name: mitarbeiterName || meld.name || '' }, { datum: String(meld.am).slice(0, 10), wer: `${meld.name || ''} (Scan)` }), fehler: '' };
  }
  if (w.standort?.typ !== 'mitarbeiter' || w.standort.id !== meld.mitarbeiterId) return { werkzeug: null, fehler: '' };
  return { werkzeug: werkzeugUmsetzen(w, { typ: 'lager' }, { datum: String(meld.am).slice(0, 10), wer: `${meld.name || ''} (Scan)` }), fehler: '' };
}

/** Was die Mitarbeiter-App lesen darf (im Urlaubsspiegel): Geräte bei mir, gesperrte IDs. */
export function werkzeugSpiegel(inventar = [], mitarbeiterId, { heute }) {
  const werkzeuge = inventar.filter((x) => !x._geloescht && x.art === 'werkzeug');
  return {
    werkzeug: werkzeuge.filter((w) => w.standort?.typ === 'mitarbeiter' && w.standort.id === mitarbeiterId)
      .map((w) => ({ id: w.id, name: String(w.name || '').slice(0, 80), nr: String(w.inventarnummer || '').slice(0, 30), seit: w.standort.seit || '', pruefung: w.naechstePruefung || '' }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de')),
    gesperrt: werkzeuge.filter((w) => pruefungAbgelaufen(w, heute)).map((w) => w.id).slice(0, 300),
  };
}

/**
 * Rückgabe-Erinnerung: Mitarbeiter mit Geräten, die bald austreten oder in
 * Urlaub gehen (innerhalb von tage Tagen). Liefert [{ m, werkzeuge, grund, datum }].
 */
export function rueckgabeFaellig(inventar = [], mitarbeiter = [], { heute, tage = 7 } = {}) {
  const bis = new Date(`${heute}T12:00:00Z`);
  bis.setUTCDate(bis.getUTCDate() + tage);
  const grenze = bis.toISOString().slice(0, 10);
  const out = [];
  for (const m of mitarbeiter) {
    if (m._geloescht) continue;
    const werkzeuge = inventar.filter((w) => !w._geloescht && w.art === 'werkzeug' && w.standort?.typ === 'mitarbeiter' && w.standort.id === m.id);
    if (!werkzeuge.length) continue;
    const austritt = m.austrittsdatum && m.austrittsdatum <= grenze ? m.austrittsdatum : '';
    const urlaub = (m.abwesenheiten || []).filter((a) => a.art === 'urlaub' && a.von >= heute && a.von <= grenze && (Date.parse(a.bis) - Date.parse(a.von)) / 864e5 >= 4)
      .sort((a, b) => a.von.localeCompare(b.von))[0];
    if (austritt) out.push({ m, werkzeuge, grund: 'austritt', datum: austritt });
    else if (urlaub) out.push({ m, werkzeuge, grund: 'urlaub', datum: urlaub.von });
  }
  return out.sort((a, b) => a.datum.localeCompare(b.datum));
}
