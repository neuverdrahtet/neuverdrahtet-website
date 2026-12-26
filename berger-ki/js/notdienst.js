// Notdienst-Bereitschaft: Wochenplan (wer hat Bereitschaft), Tauschwunsch aus
// der App, Push an den Bereitschaftsdienst bei einem Kundendienstauftrag
// außerhalb der Arbeitszeit und Vorschlag für den Notdienstzuschlag.
// Plan liegt in den Betriebseinstellungen (betrieb.notdienst).
import { feiertagsSet } from './team.js';

export const NOTDIENST_STANDARD = { aktiv: false, von: '07:00', bis: '17:00', tage: [1, 2, 3, 4, 5], zuschlagNacht: 50, zuschlagWochenende: 50, zuschlagFeiertag: 100, plan: {} };
export const ZUSCHLAG_NAME = { nacht: 'Nacht / außerhalb der Arbeitszeit', wochenende: 'Wochenende', feiertag: 'Feiertag' };
export const NOTDIENST_HINWEIS = 'Bereitschaft und Zuschläge bitte im Arbeitsvertrag bzw. Tarifvertrag regeln – keine Rechtsberatung.';

const istDatum = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const uhr = (v, alt) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ? v : alt);
const prozent = (v, alt) => { if (v === '' || v == null) return alt; const n = Math.round(Number(String(v).replace(',', '.'))); return Number.isFinite(n) && n >= 0 && n <= 300 ? n : alt; };
const plusTage = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const wochentag = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();

export function wocheVon(datum) {
  const w = (wochentag(datum) + 6) % 7;
  return plusTage(datum, -w);
}

export function notdienstEinstellungen(e = {}) {
  const s = NOTDIENST_STANDARD;
  const von = uhr(e.von, s.von);
  const bis = uhr(e.bis, s.bis);
  if (bis <= von) throw new Error('„Bis“ muss nach „Von“ liegen.');
  const tage = [...new Set((Array.isArray(e.tage) ? e.tage : s.tage).map(Number).filter((n) => n >= 0 && n <= 6))].sort();
  const plan = {};
  for (const [w, id] of Object.entries(e.plan || {})) if (istDatum(w) && id) plan[wocheVon(w)] = String(id).slice(0, 64);
  return { aktiv: !!e.aktiv, von, bis, tage, zuschlagNacht: prozent(e.zuschlagNacht, s.zuschlagNacht), zuschlagWochenende: prozent(e.zuschlagWochenende, s.zuschlagWochenende), zuschlagFeiertag: prozent(e.zuschlagFeiertag, s.zuschlagFeiertag), plan };
}

/** Mitarbeiter-ID mit Bereitschaft an einem Tag ('' = keiner eingetragen). */
export const bereitschaft = (plan, datum) => (istDatum(datum) ? (plan || {})[wocheVon(datum)] || '' : '');

/** Plan reihum füllen (leere Wochen), ab start für n Wochen. */
export function planReihum(plan = {}, mitarbeiterIds = [], { start, wochen = 8 } = {}) {
  const ids = mitarbeiterIds.filter(Boolean);
  if (!ids.length) throw new Error('Keine Mitarbeiter für die Bereitschaft.');
  const neu = { ...plan };
  let w = wocheVon(start);
  // Weiter bei dem, der zuletzt dran war
  const vorher = neu[plusTage(w, -7)];
  let i = Math.max(0, ids.indexOf(vorher) + 1);
  for (let k = 0; k < wochen; k++, w = plusTage(w, 7)) {
    if (!neu[w]) { neu[w] = ids[i % ids.length]; i++; } else i = ids.indexOf(neu[w]) + 1;
  }
  return neu;
}

/** Kommende Bereitschaftswochen eines Mitarbeiters. */
export function meineDienste(plan, maId, heute, n = 8) {
  const ab = wocheVon(heute);
  return Object.entries(plan || {}).filter(([w, id]) => id === maId && w >= ab).map(([w]) => w).sort().slice(0, n);
}

/**
 * Liegt ein Zeitpunkt außerhalb der Arbeitszeit? null oder 'feiertag' |
 * 'wochenende' | 'nacht'. jetzt: ISO-Zeitstempel, Uhrzeit in Europe/Berlin.
 */
export function ausserhalb(jetzt, e = NOTDIENST_STANDARD, { land = 'NW' } = {}) {
  const d = new Date(jetzt);
  if (Number.isNaN(d.getTime())) return null;
  const teile = Object.fromEntries(new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]));
  const datum = `${teile.year}-${teile.month}-${teile.day}`;
  const zeit = `${teile.hour}:${teile.minute}`;
  if (land && feiertagsSet(datum, datum, land).has(datum)) return 'feiertag';
  const tage = e.tage || NOTDIENST_STANDARD.tage;
  if (!tage.includes(wochentag(datum))) return 'wochenende';
  if (zeit < (e.von || '07:00') || zeit >= (e.bis || '17:00')) return 'nacht';
  return null;
}

export function zuschlagProzent(art, e = NOTDIENST_STANDARD) {
  return { nacht: e.zuschlagNacht, wochenende: e.zuschlagWochenende, feiertag: e.zuschlagFeiertag }[art] ?? 0;
}

/** Vorschlag Zuschlagsposition (Stunden × Stundensatz × Prozent). */
export function zuschlagPosition({ art, stunden, stundensatz, einstellungen = NOTDIENST_STANDARD, id }) {
  const pz = zuschlagProzent(art, einstellungen);
  const h = Math.round((Number(stunden) || 0) * 100) / 100;
  if (!pz || !(h > 0)) return null;
  return {
    id, art: 'arbeit', gewerk: '', bezeichnung: `Notdienstzuschlag ${ZUSCHLAG_NAME[art] || ''} (${pz} %)`.replace('  ', ' '),
    beschreibung: `Zuschlag auf die Arbeitszeit im Notdienst`, einheit: 'Std.', menge: h,
    einzelpreis: Math.round((Number(stundensatz) || 0) * pz) / 100, quelle: 'Notdienst', annahme: '', eigenerPreis: true, notdienst: art,
  };
}

/** Tauschwunsch aus der App prüfen. */
export function tauschWunsch(e = {}) {
  if (!istDatum(e.woche)) throw new Error('Welche Woche?');
  const grund = String(e.grund ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (grund.length < 3) throw new Error('Bitte kurz den Grund angeben.');
  return { woche: wocheVon(e.woche), grund };
}
export const tauschText = (t) => `🔁 Bereitschaft tauschen: Woche ab ${t.woche.split('-').reverse().join('.')} – ${t.grund}`;

/** Stand für die Mitarbeiter-App: eigene Bereitschaftswochen (Urlaubskonto-Spiegel). */
export function notdienstSpiegel(e, maId, heute) {
  if (!e?.aktiv || !maId || !istDatum(heute)) return {};
  const wochen = meineDienste(e.plan, maId, heute, 8);
  return wochen.length ? { notdienst: { wochen, von: e.von, bis: e.bis } } : {};
}

/** Tauschwunsch in der Mitarbeiterakte ablegen (null: schon da oder ungültig). */
export function tauschUebernehmen(m, meldung) {
  if (!m || !meldung?.daten?.notdienstTausch) return null;
  if ((m.notdienstTausch || []).some((x) => x.id === meldung.id)) return null;
  let t;
  try { t = tauschWunsch(meldung.daten.notdienstTausch); } catch { return null; }
  return { ...m, notdienstTausch: [...(m.notdienstTausch || []), { id: String(meldung.id), ...t, am: meldung.am || '', erledigt: false }].slice(-50) };
}
