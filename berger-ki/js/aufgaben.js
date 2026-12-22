// Aufgaben und Wiedervorlagen: kurze To-dos mit Fälligkeit, Zuständigem und
// Bezug zu Kunde oder Projekt; wiederkehrende Aufgaben legen beim Erledigen
// die nächste an. Reine Logik (tests/aufgaben.test.mjs).

export const WIEDERHOLUNG = { '': 'einmalig', woche: 'wöchentlich', monat: 'monatlich', quartal: 'vierteljährlich', jahr: 'jährlich' };
export const MAX_AUFGABEN_TEXT = 140;

const txt = (v, n) => String(v ?? '').trim().slice(0, n);
const istDatum = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const istZeit = (z) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(z || ''));

/** Datum + n Tage (ISO, UTC-sicher). */
export function plusTage(datum, n) {
  const d = new Date(`${datum}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Datum + n Monate, am Monatsende begrenzt (31.01. + 1 → 28./29.02.). */
export function plusMonateDatum(datum, n) {
  const [j, m, t] = datum.split('-').map(Number);
  const ziel = new Date(Date.UTC(j, m - 1 + n, 1));
  const letzter = new Date(Date.UTC(ziel.getUTCFullYear(), ziel.getUTCMonth() + 1, 0)).getUTCDate();
  ziel.setUTCDate(Math.min(t, letzter));
  return ziel.toISOString().slice(0, 10);
}

/** Schnellwahl für die Fälligkeit. */
export function schnellDatum(art, heute) {
  const wt = new Date(`${heute}T12:00:00Z`).getUTCDay(); // 0 = So
  if (art === 'heute') return heute;
  if (art === 'morgen') return plusTage(heute, wt === 6 ? 2 : 1);
  if (art === 'woche') return plusTage(heute, ((8 - wt) % 7) || 7); // nächster Montag
  if (art === 'monat') return plusMonateDatum(heute, 1);
  return '';
}

/** Aufgabe aus Formulardaten; alt = bestehende Aufgabe (bearbeiten). */
export function aufgabeAusEingabe(d, { id, von = '', jetzt = new Date().toISOString(), alt = null } = {}) {
  const titel = txt(d.titel, MAX_AUFGABEN_TEXT);
  if (titel.length < 2) throw new Error('Bitte kurz schreiben, was zu tun ist.');
  if (d.faellig && !istDatum(d.faellig)) throw new Error('Fälligkeit bitte als Datum.');
  if (d.uhrzeit && !istZeit(d.uhrzeit)) throw new Error('Uhrzeit bitte als hh:mm.');
  const wh = Object.hasOwn(WIEDERHOLUNG, d.wiederholung || '') ? d.wiederholung || '' : '';
  if (wh && !d.faellig) throw new Error('Für wiederkehrende Aufgaben bitte ein Datum angeben.');
  return {
    ...(alt || {}),
    id: alt?.id || String(id),
    titel,
    notiz: txt(d.notiz, 2000),
    faellig: d.faellig || '',
    uhrzeit: d.faellig && d.uhrzeit ? d.uhrzeit : '',
    wichtig: !!d.wichtig,
    wiederholung: wh,
    zustaendigUid: txt(d.zustaendigUid, 128),
    zustaendigName: d.zustaendigUid ? txt(d.zustaendigName, 80) : '',
    kundeId: txt(d.kundeId, 128),
    projektId: txt(d.projektId, 128),
    erledigtAm: alt?.erledigtAm || '',
    erledigtVon: alt?.erledigtVon || '',
    erstelltAm: alt?.erstelltAm || jetzt,
    erstelltVon: alt?.erstelltVon || von,
  };
}

/** Nächstes Datum einer wiederkehrenden Aufgabe – nie in der Vergangenheit. */
export function naechstesDatum(a, heute) {
  if (!a.wiederholung || !a.faellig) return '';
  const schritt = (d) => (a.wiederholung === 'woche' ? plusTage(d, 7) : plusMonateDatum(d, { monat: 1, quartal: 3, jahr: 12 }[a.wiederholung]));
  let d = schritt(a.faellig);
  for (let i = 0; d < heute && i < 600; i++) d = schritt(d);
  return d;
}

/** Erledigen: { erledigt, folge } – folge ist die nächste Aufgabe einer Serie. */
export function aufgabeErledigen(a, { heute, von = '', jetzt = new Date().toISOString(), neueId }) {
  const erledigt = { ...a, erledigtAm: jetzt, erledigtVon: von };
  const datum = naechstesDatum(a, heute);
  const folge = datum ? { ...a, id: String(neueId()), faellig: datum, erledigtAm: '', erledigtVon: '', erstelltAm: jetzt, vorgaenger: a.id } : null;
  if (folge) erledigt.folgeId = folge.id;
  return { erledigt, folge };
}

export const aufgabeWiederOeffnen = (a) => ({ ...a, erledigtAm: '', erledigtVon: '' });

/** ueberfaellig | heute | bald (≤ 7 Tage) | spaeter | offen (ohne Datum) | erledigt */
export function aufgabeFrist(a, heute) {
  if (a.erledigtAm) return 'erledigt';
  if (!a.faellig) return 'offen';
  if (a.faellig < heute) return 'ueberfaellig';
  if (a.faellig === heute) return 'heute';
  return a.faellig <= plusTage(heute, 7) ? 'bald' : 'spaeter';
}

export const FRIST_GRUPPEN = [
  ['ueberfaellig', 'Überfällig'], ['heute', 'Heute'], ['bald', 'Nächste 7 Tage'], ['spaeter', 'Später'], ['offen', 'Ohne Datum'], ['erledigt', 'Erledigt'],
];

/**
 * Gefiltert und gruppiert. filter: { wer: 'alle'|'meine'|'offen' (niemand
 * zuständig), uid, kundeId, projektId, mitErledigten, suche }.
 */
export function aufgabenGruppen(aufgaben = [], heute, f = {}) {
  const s = String(f.suche || '').toLowerCase().trim();
  const liste = aufgaben.filter((a) => !a._geloescht)
    .filter((a) => f.mitErledigten || !a.erledigtAm)
    .filter((a) => (f.wer === 'meine' ? a.zustaendigUid === f.uid || (!a.zustaendigUid && a.erstelltVon && a.erstelltVon === f.name) : f.wer === 'offen' ? !a.zustaendigUid : true))
    .filter((a) => (!f.kundeId || a.kundeId === f.kundeId) && (!f.projektId || a.projektId === f.projektId))
    .filter((a) => !s || `${a.titel} ${a.notiz} ${a.zustaendigName}`.toLowerCase().includes(s));
  const sortKey = (a) => `${a.faellig || '9999'}${a.uhrzeit || '99:99'}${a.wichtig ? 0 : 1}${a.erstelltAm || ''}`;
  return FRIST_GRUPPEN.map(([id, titel]) => ({
    id, titel,
    aufgaben: liste.filter((a) => aufgabeFrist(a, heute) === id)
      .sort((a, b) => (id === 'erledigt' ? String(b.erledigtAm).localeCompare(String(a.erledigtAm)) : (b.wichtig - a.wichtig) * (id === 'offen' ? 1 : 0) || sortKey(a).localeCompare(sortKey(b)))),
  })).filter((g) => g.aufgaben.length);
}

/** Zahlen für Startseite/Menü: fällig (überfällig + heute) für mich. */
export function aufgabenZaehler(aufgaben = [], heute, { uid = '', name = '' } = {}) {
  const offen = aufgaben.filter((a) => !a._geloescht && !a.erledigtAm);
  const meine = offen.filter((a) => !a.zustaendigUid || a.zustaendigUid === uid || (!uid && a.zustaendigName === name));
  const faellig = meine.filter((a) => a.faellig && a.faellig <= heute);
  return { offen: offen.length, meine: meine.length, faellig: faellig.length, ueberfaellig: faellig.filter((a) => a.faellig < heute).length };
}

/** Fälligkeit als kurzer Text: „heute 14:00“, „morgen“, „Mo 05.01.“, „vor 3 Tagen“. */
export function fristText(a, heute) {
  if (!a.faellig) return '';
  const zeit = a.uhrzeit ? ` ${a.uhrzeit}` : '';
  if (a.faellig === heute) return `heute${zeit}`;
  if (a.faellig === plusTage(heute, 1)) return `morgen${zeit}`;
  if (a.faellig === plusTage(heute, -1)) return `gestern${zeit}`;
  const tage = Math.round((new Date(`${a.faellig}T12:00:00Z`) - new Date(`${heute}T12:00:00Z`)) / 864e5);
  if (tage < 0) return `seit ${-tage} Tagen`;
  const [j, m, t] = a.faellig.split('-');
  const wt = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(`${a.faellig}T12:00:00Z`).getUTCDay()];
  return `${wt} ${t}.${m}.${j === heute.slice(0, 4) ? '' : j.slice(2)}${zeit}`;
}
