// Führerscheinkontrolle für Fahrer von Firmenfahrzeugen: Kontrollen mit
// Intervall (Standard 6 Monate), Fotos aus der Mitarbeiter-App zur Prüfung,
// Fälligkeiten und Ablauf der Karte bzw. befristeter Klassen.
// Reine Logik (tests/runde21.test.mjs).

export const FS_KLASSEN = ['AM', 'A1', 'A2', 'A', 'B', 'BE', 'C1', 'C1E', 'C', 'CE', 'L', 'T'];
export const FS_STANDARD = { intervallMonate: 6, vorlaufTage: 14 };
export const FS_HINWEIS = 'Halter müssen sich regelmäßig vergewissern, dass Fahrer eine gültige Fahrerlaubnis haben. Das Intervall (oft 6 Monate) und ob eine Fotoprüfung reicht, mit der Versicherung klären. Fotos werden nach der Bestätigung aus der Akte entfernt. Keine Rechtsberatung.';

const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const txt = (v, n) => String(v ?? '').trim().slice(0, n);
const tage = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);

export function plusMonate(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const z = new Date(Date.UTC(y, m - 1 + n, 1));
  const letzter = new Date(Date.UTC(z.getUTCFullYear(), z.getUTCMonth() + 1, 0)).getUTCDate();
  z.setUTCDate(Math.min(d, letzter));
  return z.toISOString().slice(0, 10);
}

export const fsEinstellungen = (betrieb = {}) => ({ ...FS_STANDARD, ...(betrieb.fuehrerschein || {}) });

const klassenAus = (v) => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[\s,;]+/)).map((k) => String(k).trim().toUpperCase()).filter((k) => FS_KLASSEN.includes(k)))];

/** Muss die Person kontrolliert werden? Fahrer eines Fahrzeugs oder von Hand markiert. */
export function fsPflichtig(m, fahrzeuge = []) {
  if (m?.fuehrerschein?.pflicht === false) return false;
  return !!(m?.fuehrerschein?.pflicht || fahrzeuge.some((f) => f.fahrerId === m.id));
}

export function fsKontrolle(d = {}, { id, heute, von = '' } = {}) {
  const datum = istDatum(d.datum) ? d.datum : heute;
  if (!istDatum(datum)) throw new Error('Bitte das Datum der Kontrolle angeben.');
  if (datum > heute) throw new Error('Die Kontrolle kann nicht in der Zukunft liegen.');
  return {
    id, datum, art: d.art === 'foto' ? 'foto' : 'sicht', klassen: klassenAus(d.klassen), ablauf: istDatum(d.ablauf) ? d.ablauf : '',
    ergebnis: d.ergebnis === 'mangel' ? 'mangel' : 'ok', bemerkung: txt(d.bemerkung, 300), geprueftVon: txt(von, 80),
  };
}

/** Stand je Mitarbeiter: { letzte, naechste, status: ok|bald|faellig|nie|mangel, tage, ablauf, ablaufStatus, eingereicht } */
export function fsStand(m, { heute, einst = FS_STANDARD } = {}) {
  const k = (m?.fuehrerschein?.kontrollen || []).slice().sort((a, b) => a.datum.localeCompare(b.datum));
  const letzte = k.at(-1) || null;
  const naechste = letzte ? plusMonate(letzte.datum, Number(einst.intervallMonate) || 6) : '';
  const rest = naechste ? tage(heute, naechste) : null;
  const status = !letzte ? 'nie' : letzte.ergebnis === 'mangel' ? 'mangel' : rest < 0 ? 'faellig' : rest <= (Number(einst.vorlaufTage) || 14) ? 'bald' : 'ok';
  const ablauf = letzte?.ablauf || m?.fuehrerschein?.ablauf || '';
  const at = ablauf ? tage(heute, ablauf) : null;
  return {
    letzte, naechste, status, tage: rest, ablauf, ablaufStatus: ablauf ? (at < 0 ? 'abgelaufen' : at <= 60 ? 'bald' : 'ok') : '',
    klassen: letzte?.klassen?.length ? letzte.klassen : klassenAus(m?.fuehrerschein?.klassen), eingereicht: (m?.fuehrerschein?.eingereicht || []).length,
  };
}

/** Übersicht über alle Pflichtigen, Fälligste zuerst. */
export function fsUebersicht(mitarbeiter = [], fahrzeuge = [], { heute, einst = FS_STANDARD } = {}) {
  const rang = { mangel: 0, faellig: 1, nie: 2, bald: 3, ok: 4 };
  const zeilen = mitarbeiter.filter((m) => !m._geloescht && !(m.austrittsdatum && m.austrittsdatum < heute))
    .filter((m) => fsPflichtig(m, fahrzeuge) || (m.fuehrerschein?.kontrollen || []).length || (m.fuehrerschein?.eingereicht || []).length)
    .map((m) => ({ m, stand: fsStand(m, { heute, einst }), fahrzeuge: fahrzeuge.filter((f) => f.fahrerId === m.id).map((f) => f.kennzeichen || f.name) }))
    .sort((a, b) => (b.stand.eingereicht > 0) - (a.stand.eingereicht > 0) || rang[a.stand.status] - rang[b.stand.status] || String(a.stand.naechste).localeCompare(String(b.stand.naechste)));
  return {
    zeilen,
    faellig: zeilen.filter((z) => ['faellig', 'nie', 'mangel'].includes(z.stand.status) || z.stand.ablaufStatus === 'abgelaufen'),
    bald: zeilen.filter((z) => z.stand.status === 'bald' || z.stand.ablaufStatus === 'bald'),
    eingereicht: zeilen.filter((z) => z.stand.eingereicht > 0),
  };
}

/** Meldung aus der Mitarbeiter-App (Teil von daten der Notiz). */
export function fsMeldung(d = {}) {
  const fotos = (Array.isArray(d.fotos) ? d.fotos : []).slice(0, 2).filter((f) => f && /^(https?:|data:image\/)/.test(String(f.url || ''))).map((f) => ({ url: String(f.url).slice(0, 2_000_000), pfad: txt(f.pfad, 300) }));
  if (!fotos.length) throw new Error('Bitte den Führerschein fotografieren.');
  return { fotos, klassen: klassenAus(d.klassen), ablauf: istDatum(d.ablauf) ? d.ablauf : '' };
}

export const fsText = () => '🪪 Führerschein zur Kontrolle eingereicht';

/** Eingereichte Fotos in die Akte des Mitarbeiters (wartet auf Bestätigung). */
export function fsUebernehmen(m, meld) {
  if (!m || !meld?.daten?.fuehrerschein) return null;
  const alt = m.fuehrerschein?.eingereicht || [];
  if (alt.some((x) => x.id === meld.id)) return null;
  const f = meld.daten.fuehrerschein;
  return { ...m, fuehrerschein: { ...(m.fuehrerschein || {}), eingereicht: [...alt, { id: meld.id, am: meld.am || '', fotos: f.fotos || [], klassen: f.klassen || [], ablauf: f.ablauf || '' }].slice(-5) } };
}

/** Büro bestätigt (oder lehnt ab): Kontrolle eintragen, Fotos entfernen. */
export function fsBestaetigen(m, eingereichtId, { heute, von = '', ergebnis = 'ok', bemerkung = '', id } = {}) {
  const fs = m.fuehrerschein || {};
  const e = (fs.eingereicht || []).find((x) => x.id === eingereichtId);
  if (!e) throw new Error('Eingereichte Fotos nicht gefunden.');
  const k = fsKontrolle({ datum: heute, art: 'foto', klassen: e.klassen, ablauf: e.ablauf, ergebnis, bemerkung }, { id: id || `fk-${eingereichtId}`, heute, von });
  return { m: { ...m, fuehrerschein: { ...fs, eingereicht: (fs.eingereicht || []).filter((x) => x.id !== eingereichtId), kontrollen: [...(fs.kontrollen || []), k].slice(-40), ...(k.klassen.length ? { klassen: k.klassen } : {}), ...(k.ablauf ? { ablauf: k.ablauf } : {}) } }, kontrolle: k, fotos: e.fotos || [] };
}

export function fsKontrolleSpeichern(m, k) {
  const fs = m.fuehrerschein || {};
  return { ...m, fuehrerschein: { ...fs, kontrollen: [...(fs.kontrollen || []).filter((x) => x.id !== k.id), k].sort((a, b) => a.datum.localeCompare(b.datum)).slice(-40), ...(k.klassen.length ? { klassen: k.klassen } : {}), ...(k.ablauf ? { ablauf: k.ablauf } : {}) } };
}
