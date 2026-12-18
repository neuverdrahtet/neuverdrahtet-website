// Online-Terminbuchung: freie Zeitfenster vorschlagen, als Link an den
// Kunden schicken, gewählten Termin ins Projekt übernehmen. Reine Funktionen.
import { feiertagsSet } from './team.js';

export const TERMIN_ARTEN = ['Besichtigung', 'Aufmaß', 'Montage', 'Wartung', 'Reparatur', 'Abnahme'];
export const TERMIN_LINK_TAGE = 14; // Gültigkeit des Links
export const MAX_SLOTS = 12;

const uhrMin = (u) => { const m = String(u || '').match(/^(\d{1,2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const minUhr = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const plusTage = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const wochentag = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0 = So

/** Belegte Zeiten je Tag aus Terminen: { datum: [[von, bis] in Minuten] }; ganztägig = ganzer Tag. */
export function belegung(termine = []) {
  const b = {};
  for (const t of termine) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t?.datum || '')) continue;
    const von = uhrMin(t.von);
    const bis = uhrMin(t.bis);
    const iv = von == null ? [0, 24 * 60] : [von, bis != null && bis > von ? bis : von + 60];
    (b[t.datum] ||= []).push(iv);
  }
  return b;
}

/**
 * Freie Zeitfenster ab morgen: Arbeitstage (Mo–Fr, ohne Feiertage), innerhalb
 * der Arbeitszeit, im Raster, ohne Überschneidung mit belegten Zeiten (plus
 * Puffer). Höchstens zwei Vorschläge je Tag (vormittags/nachmittags bevorzugt).
 */
export function freieSlots(termine, { heute, tage = 14, dauer = 60, von = '08:00', bis = '16:00', raster = 60, puffer = 30, land = 'NW', max = 8, jeTag = 2, samstag = false } = {}) {
  const start = uhrMin(von) ?? 480;
  const ende = uhrMin(bis) ?? 960;
  const d = Math.max(15, Number(dauer) || 60);
  const belegt = belegung(termine);
  const frei = feiertagsSet(plusTage(heute, 1), plusTage(heute, tage), land);
  const slots = [];
  for (let i = 1; i <= tage && slots.length < max; i++) {
    const datum = plusTage(heute, i);
    const wt = wochentag(datum);
    if (wt === 0 || (wt === 6 && !samstag) || frei.has(datum)) continue;
    const tag = belegt[datum] || [];
    const moeglich = [];
    for (let m = start; m + d <= ende; m += raster) {
      if (!tag.some(([a, b]) => m < b + puffer && m + d > a - puffer)) moeglich.push(m);
    }
    if (!moeglich.length) continue;
    // ein früher und ein später Vorschlag, damit der Kunde Auswahl hat
    const spaet = moeglich.filter((m) => m >= moeglich[0] + d).at(-1);
    const wahl = jeTag >= 2 && spaet != null ? [moeglich[0], spaet] : [moeglich[0]];
    for (const m of wahl.slice(0, jeTag)) if (slots.length < max) slots.push({ datum, von: minUhr(m), bis: minUhr(m + d) });
  }
  return slots;
}

/** Prüft und normalisiert Zeitfenster (Datum, von, bis; keine Doppelten; nicht in der Vergangenheit). */
export function slotsPruefen(slots, heute) {
  const gesehen = new Set();
  const ok = [];
  for (const s of slots || []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s?.datum || '') || s.datum <= heute) continue;
    const v = uhrMin(s.von);
    if (v == null) continue;
    const b = uhrMin(s.bis);
    const slot = { datum: s.datum, von: minUhr(v), bis: b != null && b > v ? minUhr(b) : minUhr(v + 60) };
    const k = `${slot.datum} ${slot.von}`;
    if (gesehen.has(k)) continue;
    gesehen.add(k);
    ok.push(slot);
  }
  ok.sort((a, b) => `${a.datum}${a.von}`.localeCompare(`${b.datum}${b.von}`));
  if (!ok.length) throw new Error('Bitte mindestens einen Termin in der Zukunft auswählen.');
  if (ok.length > MAX_SLOTS) throw new Error(`Höchstens ${MAX_SLOTS} Terminvorschläge.`);
  return ok;
}

/** Inhalt des öffentlichen Link-Dokuments (nur, was der Kunde sehen soll). */
export function terminLinkInhalt({ projekt, kunde = {}, betrieb = {}, slots, art, notiz = '', heute, jetzt = new Date() }) {
  const ablauf = new Date(jetzt);
  ablauf.setDate(ablauf.getDate() + TERMIN_LINK_TAGE);
  return {
    status: 'offen',
    ablaufAm: ablauf.toISOString(),
    art: String(art || 'Termin').slice(0, 60),
    notiz: String(notiz || '').slice(0, 500),
    slots: slotsPruefen(slots, heute),
    projekt: { titel: String(projekt.titel || projekt.angebot?.betreff || '').slice(0, 120), ort: [projekt.strasse, projekt.ort].filter(Boolean).join(', ').slice(0, 160) },
    kunde: { name: [kunde.vorname, kunde.nachname].filter(Boolean).join(' ') || kunde.firma || '', telefon: kunde.mobil || kunde.telefon || '' },
    betrieb: {
      firmenname: betrieb.firmenname || '', telefon: betrieb.telefon || '', email: betrieb.email || '',
      strasse: betrieb.strasse || '', plz: betrieb.plz || '', ort: betrieb.ort || '',
      logoDataUrl: String(betrieb.logoDataUrl || '').length < 160000 ? betrieb.logoDataUrl || '' : '',
    },
  };
}

/** Alle Zeitfenster offener Terminlinks (gelten als reserviert). */
export function reservierteSlots(projekte, heute) {
  return (projekte || []).flatMap((p) => (p.terminLink?.status === 'offen' && (p.terminLink.ablaufAm || '') >= heute ? p.terminLink.slots || [] : []));
}

/**
 * Antwort aus dem Link ins Projekt übernehmen. Gibt das geänderte Projekt
 * zurück oder null, wenn sich nichts geändert hat.
 */
export function terminAntwortUebernehmen(p, link, { id }) {
  if (!p.terminLink || p.terminLink.status !== 'offen' || !link || link.status === 'offen') return null;
  const antwort = link.antwort || {};
  const tl = { ...p.terminLink, status: link.status, antwortAm: link.antwortAm || '', antwort: { name: antwort.name || '', telefon: antwort.telefon || '', notiz: antwort.notiz || '' } };
  if (link.status !== 'gebucht') return { ...p, terminLink: tl };
  const slot = (link.slots || p.terminLink.slots || [])[antwort.wahl];
  if (!slot) return { ...p, terminLink: { ...tl, status: 'abgelehnt' } };
  const notiz = ['Online gebucht', antwort.name, antwort.telefon, antwort.notiz].filter(Boolean).join(' · ').slice(0, 300);
  const t = { id, datum: slot.datum, von: slot.von, bis: slot.bis, titel: p.terminLink.art || 'Termin', notiz, online: true };
  return { ...p, terminLink: { ...tl, gewaehlt: slot, terminId: id }, termine: [...(p.termine || []), t] };
}

/** Termin als .ics für den Kunden (ein Ereignis, lokale Zeit Europe/Berlin). */
export function terminIcs({ slot, titel, ort = '', firma = '' }) {
  const z = (d, u) => `${d.replace(/-/g, '')}T${u.replace(':', '')}00`;
  const t = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/[;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Berger KI//Termin//DE', 'BEGIN:VEVENT',
    `UID:${z(slot.datum, slot.von)}-${Math.random().toString(36).slice(2)}@berger-ki`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;TZID=Europe/Berlin:${z(slot.datum, slot.von)}`, `DTEND;TZID=Europe/Berlin:${z(slot.datum, slot.bis)}`,
    `SUMMARY:${t(`${titel}${firma ? ` – ${firma}` : ''}`)}`, ort ? `LOCATION:${t(ort)}` : '', 'END:VEVENT', 'END:VCALENDAR']
    .filter(Boolean).join('\r\n');
}
