// Plantafel für die Übersicht: Wochenraster Mitarbeiter × Tage.
// Quellen: Plantafel-Termine (mit Werkora deren Sammlung termine, sonst
// Berger KIs eigene; start "JJJJ-MM-TTTHH:MM", ende = letzter Tag bei
// mehrtägigen Terminen) und Projekttermine aus Berger KI (projekt.termine,
// Mitarbeiter aus projekt.mitarbeiterIds).
// Reine Logik ohne DOM - in Node testbar (tests/plantafel.test.mjs).
import { plusTageIso, wochenStart } from './team.js';

export const OHNE = '_ohne';

const lebt = (x) => x && !x._geloescht;
const tagVon = (s) => String(s || '').slice(0, 10);
const zeitVon = (s) => (/T(\d{2}:\d{2})/.exec(String(s || '')) || [])[1] || '';

export function tageZwischen(a, b) {
  return Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 864e5);
}

/** Tage der Woche (Mo–Sa, Sonntag nur wenn dort etwas liegt oder gewünscht). */
export function wochenTage(woche, { sonntag = false } = {}) {
  const start = wochenStart(woche);
  return Array.from({ length: sonntag ? 7 : 6 }, (_, i) => plusTageIso(start, i));
}

/** Einheitliche Einträge aus beiden Quellen. */
export function plantafelEintraege({ termine = [], kiProjekte = [], kiKunden = [] } = {}) {
  const kunden = Object.fromEntries(kiKunden.map((k) => [k.id, k]));
  const kName = (k) => (k ? k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ') : '');
  const verknuepft = new Set();
  const projektZuWerkora = {};
  for (const p of kiProjekte) {
    for (const t of p.termine || []) {
      const ref = t.tafelTerminId || t.werkoraTerminId;
      if (ref) { verknuepft.add(ref); projektZuWerkora[ref] = p.id; }
    }
  }
  const liste = [];
  for (const t of termine) {
    if (!lebt(t) || t.status === 'storniert' || !/^\d{4}-\d{2}-\d{2}/.test(t.start || '')) continue;
    const von = tagVon(t.start);
    const bis = tagVon(t.ende) > von ? tagVon(t.ende) : von;
    liste.push({
      quelle: 'tafel', id: t.id, titel: t.titel || 'Termin', von, bis, zeit: zeitVon(t.start), ort: t.ort || '',
      mitarbeiterIds: (t.mitarbeiterIds || []).filter(Boolean), status: t.status || '', farbe: t.farbe || '',
      kiProjektId: projektZuWerkora[t.id] || t.kiProjektId || '', notizen: t.notizen || '', roh: t,
    });
  }
  for (const p of kiProjekte) {
    for (const t of p.termine || []) {
      const ref = t.tafelTerminId || t.werkoraTerminId;
      if (ref && verknuepft.has(ref) && termine.some((w) => w.id === ref && lebt(w) && w.status !== 'storniert')) continue;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(t.datum || '')) continue;
      liste.push({
        quelle: 'ki', id: `${p.id}:${t.id}`, terminId: t.id, titel: t.titel && t.titel !== 'Termin' ? t.titel : (p.titel || t.titel || 'Termin'),
        von: t.datum, bis: t.datum, zeit: t.von || '', ort: p.ort || '', mitarbeiterIds: (p.mitarbeiterIds || []).filter(Boolean),
        status: '', farbe: '', kiProjektId: p.id, kunde: kName(kunden[p.kundeId]), notizen: t.notiz || '',
      });
    }
  }
  return liste;
}

/**
 * Raster für eine Woche: Zeilen je Mitarbeiter (alle aktiven, auch ohne
 * Termin) plus "Ohne Zuteilung", Zellen je Tag mit den Einträgen.
 */
export function plantafelWoche({ woche, eintraege = [], mitarbeiter = [], sonntag = null } = {}) {
  const start = wochenStart(woche);
  const sonntagIso = plusTageIso(start, 6);
  const amSonntag = eintraege.some((e) => e.von <= sonntagIso && e.bis >= sonntagIso);
  const tage = wochenTage(start, { sonntag: sonntag ?? amSonntag });
  const erster = tage[0];
  const letzter = tage[tage.length - 1];
  const inWoche = eintraege.filter((e) => e.von <= letzter && e.bis >= erster)
    .sort((a, b) => `${a.von}${a.zeit || '99'}${a.titel}`.localeCompare(`${b.von}${b.zeit || '99'}${b.titel}`));
  const aktive = mitarbeiter.filter((m) => !m.ausgeschieden && !m._geloescht).sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'));
  const bekannt = new Set(aktive.map((m) => m.id));
  const zeilen = aktive.map((m) => ({ id: m.id, name: m.name, farbe: m.farbe || '' }));
  // Termine für Mitarbeiter, die nicht (mehr) in der Liste stehen, nicht verschlucken
  for (const e of inWoche) for (const id of e.mitarbeiterIds) if (!bekannt.has(id)) { bekannt.add(id); zeilen.push({ id, name: 'Unbekannt', farbe: '' }); }
  zeilen.push({ id: OHNE, name: 'Ohne Zuteilung', farbe: '' });
  const zelle = (zid, tag) => inWoche.filter((e) => e.von <= tag && e.bis >= tag
    && (zid === OHNE ? !e.mitarbeiterIds.some((id) => bekannt.has(id)) : e.mitarbeiterIds.includes(zid)));
  const raster = zeilen.map((z) => ({ ...z, zellen: tage.map((tag) => zelle(z.id, tag)) }));
  const auslastung = raster.map((z) => z.zellen.filter((c) => c.length).length);
  return {
    woche: start, tage,
    zeilen: raster.map((z, i) => ({ ...z, belegteTage: auslastung[i] })),
    anzahl: inWoche.length,
  };
}

/**
 * Plantafel-Termin verschieben: auf einen anderen Tag (Dauer bleibt) und/oder
 * von einem Mitarbeiter zu einem anderen (OHNE = Zuteilung entfernen).
 */
export function verschiebeTafelTermin(t, { nachTag, vonZeile = OHNE, nachZeile = OHNE, jetzt = new Date().toISOString() }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nachTag || '')) throw new Error('Ungültiger Tag.');
  const von = tagVon(t.start);
  const dauer = tagVon(t.ende) > von ? tageZwischen(von, tagVon(t.ende)) : 0;
  let ids = [...(t.mitarbeiterIds || [])];
  if (vonZeile !== nachZeile) {
    ids = ids.filter((id) => id !== vonZeile);
    if (nachZeile !== OHNE && !ids.includes(nachZeile)) ids.push(nachZeile);
  }
  return {
    ...t,
    start: `${nachTag}T${zeitVon(t.start) || '08:00'}`,
    ende: dauer ? plusTageIso(nachTag, dauer) : (t.ende && tagVon(t.ende) <= von ? '' : t.ende || ''),
    mitarbeiterIds: ids,
    aktualisiertAm: jetzt,
  };
}

/** Berger-KI-Projekttermin verschieben (Tag; Mitarbeiter hängen am Projekt). */
export function verschiebeKiTermin(projekt, terminId, { nachTag, vonZeile = OHNE, nachZeile = OHNE }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nachTag || '')) throw new Error('Ungültiger Tag.');
  let ids = [...(projekt.mitarbeiterIds || [])];
  if (vonZeile !== nachZeile) {
    ids = ids.filter((id) => id !== vonZeile);
    if (nachZeile !== OHNE && !ids.includes(nachZeile)) ids.push(nachZeile);
  }
  return {
    ...projekt,
    mitarbeiterIds: ids,
    termine: (projekt.termine || []).map((t) => (t.id === terminId ? { ...t, datum: nachTag } : t)),
  };
}

/** Früherer Name (Werkora-Termine haben dasselbe Format). */
export const verschiebeWerkoraTermin = verschiebeTafelTermin;

/** Entfernt einen gelöschten Mitarbeiter aus Terminen; liefert nur geänderte Termine. */
export function ohneMitarbeiter(termine, mitarbeiterId, jetzt = new Date().toISOString()) {
  return termine.filter((t) => (t.mitarbeiterIds || []).includes(mitarbeiterId))
    .map((t) => ({ ...t, mitarbeiterIds: t.mitarbeiterIds.filter((id) => id !== mitarbeiterId), aktualisiertAm: jetzt }));
}
