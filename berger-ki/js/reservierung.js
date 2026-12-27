// Gerätereservierung: teure Geräte (Installationstester, Kernbohrgerät,
// Hebebühne, Wärmebildkamera) tageweise reservieren. Auf Werkzeug-Einträgen im
// Inventar: w.reservierbar, w.reservierungen. Mitarbeiter reservieren über die
// App (Meldung art 'notiz', daten.reservierung), das Büro übernimmt.
import { pruefungAbgelaufen } from './werkzeugausgabe.js';

export const RES_PRAEFIX = '📅 Reservierung:';
const text = (v, n = 200) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const fmt = (s) => (istDatum(s) ? `${s.slice(8, 10)}.${s.slice(5, 7)}.` : '');
const plusTage = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export const istReservierbar = (w) => !!w?.reservierbar && w.art === 'werkzeug' && !w._geloescht;

/** Eingabe prüfen (Büro oder Mitarbeiter). */
export function reservierungAusEingabe(d = {}, { heute } = {}) {
  const von = istDatum(d.von) ? d.von : '';
  const bis = istDatum(d.bis) ? d.bis : von;
  if (!von) throw new Error('Ab wann brauchst du das Gerät?');
  if (bis < von) throw new Error('Das Ende kann nicht vor dem Beginn liegen.');
  if (heute && bis < heute) throw new Error('Der Zeitraum liegt in der Vergangenheit.');
  if (heute && von > plusTage(heute, 365)) throw new Error('Bitte höchstens ein Jahr im Voraus reservieren.');
  const tage = Math.round((Date.parse(`${bis}T12:00:00Z`) - Date.parse(`${von}T12:00:00Z`)) / 864e5) + 1;
  if (tage > 30) throw new Error('Bitte höchstens 30 Tage am Stück reservieren.');
  return { geraetId: text(d.geraetId, 128), von, bis, notiz: text(d.notiz, 200), projektId: text(d.projektId, 128), projektName: text(d.projektName, 120) };
}

const ueberlappt = (a, b) => a.von <= b.bis && b.von <= a.bis;

/** Konflikte: andere Reservierungen, Verleih an Kunden, abgelaufene Prüfung. */
export function konflikte(w, r, { ohneId = '' } = {}) {
  const k = [];
  for (const x of w.reservierungen || []) if (x.id !== ohneId && !x.storniert && ueberlappt(x, r)) k.push({ art: 'reserviert', text: `${x.mitarbeiterName || 'Büro'} ${fmt(x.von)}–${fmt(x.bis)}`, r: x });
  if (w.ausleihe && ueberlappt({ von: w.ausleihe.von, bis: w.ausleihe.bis }, r)) k.push({ art: 'verliehen', text: `an ${w.ausleihe.kundeName} verliehen bis ${fmt(w.ausleihe.bis)}` });
  if (pruefungAbgelaufen(w, r.von)) k.push({ art: 'pruefung', text: 'Prüfung abgelaufen' });
  return k;
}

/** Reservierung eintragen – bei Konflikt Fehler mit Grund. */
export function reservieren(w, r, { id, mitarbeiterId = '', mitarbeiterName = '', wer = '', quelle = 'buero', am = '' } = {}) {
  if (!istReservierbar(w)) throw new Error('Das Gerät ist nicht zum Reservieren freigegeben.');
  const k = konflikte(w, r);
  if (k.length) throw new Error(`${w.name}: ${k.map((x) => x.text).join(', ')}`);
  const neu = { id: String(id), von: r.von, bis: r.bis, mitarbeiterId: text(mitarbeiterId, 128), mitarbeiterName: text(mitarbeiterName, 80), projektId: r.projektId || '', projektName: r.projektName || '', notiz: r.notiz || '', quelle, wer: text(wer, 80), am };
  return { ...w, reservierungen: [...(w.reservierungen || []), neu].sort((a, b) => a.von.localeCompare(b.von)) };
}

export function stornieren(w, id) {
  if (!(w.reservierungen || []).some((x) => x.id === id)) throw new Error('Reservierung nicht gefunden.');
  return { ...w, reservierungen: w.reservierungen.filter((x) => x.id !== id) };
}

/** Alte Reservierungen (Ende > 60 Tage her) entfernen. */
export function aufraeumen(w, heute) {
  const grenze = plusTage(heute, -60);
  const liste = (w.reservierungen || []).filter((x) => x.bis >= grenze);
  return liste.length === (w.reservierungen || []).length ? w : { ...w, reservierungen: liste };
}

/** Reservierungen an einem Tag: [{ w, r }]. */
export function reservierungenAm(inventar = [], tag) {
  return inventar.filter(istReservierbar).flatMap((w) => (w.reservierungen || []).filter((r) => r.von <= tag && tag <= r.bis).map((r) => ({ w, r })));
}

/** Je Mitarbeiter und Tag: { 'maId|tag': ['Gerät', …] } (Plantafel/Wochenplan). */
export function reservierungsRaster(inventar = [], tage = []) {
  const out = {};
  for (const tag of tage) for (const { w, r } of reservierungenAm(inventar, tag)) {
    if (!r.mitarbeiterId) continue;
    const k = `${r.mitarbeiterId}|${tag}`;
    (out[k] ||= []).push(w.name);
  }
  return out;
}

/** Belegung eines Geräts in den nächsten n Tagen (für die Übersicht). */
export function belegung(w, heute, tage = 14) {
  const liste = [];
  for (let i = 0; i < tage; i++) {
    const tag = plusTage(heute, i);
    const r = (w.reservierungen || []).find((x) => x.von <= tag && tag <= x.bis);
    const v = w.ausleihe && w.ausleihe.von <= tag && tag <= w.ausleihe.bis;
    liste.push({ tag, r: r || null, verliehen: !!v });
  }
  return liste;
}

/** Für die Mitarbeiter-App: reservierbare Geräte mit belegten Zeiträumen (ohne Namen anderer) und eigene Reservierungen. */
export function reservierungSpiegel(inventar = [], mitarbeiterId, { heute }) {
  const geraete = inventar.filter(istReservierbar).slice(0, 60).map((w) => ({
    id: w.id, name: text(w.name, 80),
    belegt: [...(w.reservierungen || []).filter((r) => r.bis >= heute).map((r) => ({ von: r.von, bis: r.bis, ich: r.mitarbeiterId === mitarbeiterId })),
      ...(w.ausleihe && w.ausleihe.bis >= heute ? [{ von: w.ausleihe.von, bis: w.ausleihe.bis, ich: false }] : [])].slice(0, 20),
    gesperrt: pruefungAbgelaufen(w, heute),
  }));
  const meine = inventar.filter(istReservierbar).flatMap((w) => (w.reservierungen || []).filter((r) => r.mitarbeiterId === mitarbeiterId && r.bis >= heute).map((r) => ({ id: r.id, geraet: text(w.name, 80), von: r.von, bis: r.bis })))
    .sort((a, b) => a.von.localeCompare(b.von)).slice(0, 20);
  return { reservierbar: geraete, reservierungen: meine };
}

export const reservierungText = (name, r) => `${RES_PRAEFIX} ${name} ${fmt(r.von)}${r.bis !== r.von ? `–${fmt(r.bis)}` : ''}`;

/** Meldung aus der App übernehmen: { w (neu) } oder { fehler }. */
export function reservierungUebernehmen(inventar = [], m) {
  const r = m?.daten?.reservierung;
  const w = r && inventar.find((x) => x.id === r.geraetId);
  if (!w) return { fehler: 'Gerät nicht gefunden.' };
  if ((w.reservierungen || []).some((x) => x.id === m.id)) return { fehler: '', w: null };
  try {
    return { w: reservieren(w, r, { id: m.id, mitarbeiterId: m.mitarbeiterId, mitarbeiterName: m.name || '', quelle: 'team', am: String(m.am).slice(0, 10) }), fehler: '' };
  } catch (err) { return { fehler: err.message, w: null, geraet: w }; }
}
