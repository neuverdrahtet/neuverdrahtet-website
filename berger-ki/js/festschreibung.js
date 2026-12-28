// Festschreibung von Rechnungsbelegen (Crafturio Runde 26a).
//
// Jeder Rechnungsbeleg (Rechnung, Schluss-, Abschlags-, Sammel-, Storno-
// rechnung, Gutschrift) bekommt beim Ausstellen – in derselben Transaktion
// wie die Nummer – einen Eintrag im Journal bergerKi/{betrieb}/festschreibung.
// Der Eintrag hält den Inhalt des Belegs (kanonisches JSON) und seine
// SHA-256-Prüfsumme. Die Datenbankregeln erlauben nur das Anlegen; ändern
// oder löschen kann ihn niemand, auch kein Admin.
//
// Zusätzlich verlangen die Regeln für jede neue Rechnungsnummer im Projekt
// einen Journal-Eintrag und sperren die Kernfelder der laufenden Rechnung.
// Mit dem Journal lässt sich jederzeit prüfen, ob der Beleg im Projekt noch
// dem ausgestellten Stand entspricht (abgleich()).

/** Felder, die den Inhalt eines Rechnungsbelegs ausmachen (nicht Versand, Zahlung, Mahnung). */
export const KERNFELDER = [
  'nummer', 'datum', 'leistungVon', 'leistungBis', 'betreff', 'positionen',
  'steuersatz', 'kleinunternehmer', 'steuerart', 'abschlaege',
  'storno', 'gutschrift', 'bezug', 'grund', 'zahlungszielTage', 'faelligAm', 'skonto',
];
/** Diese Kernfelder sperren die Regeln an der laufenden Rechnung (p.rechnung) hart. */
export const GESPERRT = ['nummer', 'datum', 'leistungVon', 'leistungBis', 'positionen', 'steuersatz', 'kleinunternehmer', 'steuerart', 'abschlaege', 'betreff'];

export const SAMMLUNG = 'festschreibung';

/** Dokument-ID zur Nummer (ein „/“ ist in Firestore-IDs nicht erlaubt). Gleiche Abbildung in firestore.rules. */
export const festId = (nummer) => String(nummer || '').replace(/\//g, '_');

/** JSON mit sortierten Schlüsseln, ohne undefined – gleiches Ergebnis für gleichen Inhalt. */
export function kanonisch(wert) {
  if (wert === undefined) return undefined;
  if (wert === null || typeof wert !== 'object') return JSON.stringify(wert);
  if (Array.isArray(wert)) return `[${wert.map((x) => kanonisch(x) ?? 'null').join(',')}]`;
  const teile = Object.keys(wert).sort().filter((k) => wert[k] !== undefined).map((k) => `${JSON.stringify(k)}:${kanonisch(wert[k])}`);
  return `{${teile.join(',')}}`;
}

/** Kernfelder eines Belegs (Einbehalt, Zahlungen, Versand, Mahnungen gehören nicht dazu). */
export function belegKern(beleg = {}) {
  const k = {};
  for (const f of KERNFELDER) if (beleg[f] !== undefined && beleg[f] !== null) k[f] = beleg[f];
  // Am Abschlag hängt nach dem Stornieren die Stornorechnung (eigener Beleg) – nur das Kennzeichen zählt
  if (k.storno !== undefined && typeof k.storno !== 'boolean') delete k.storno;
  if (beleg.abschlag === true) k.abschlag = true;
  return k;
}

export async function sha256(text) {
  const bytes = new TextEncoder().encode(String(text));
  const h = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const art = (b, quelle) => (b.gutschrift ? 'gutschrift' : b.storno ? 'storno' : quelle === 'abschlag' ? 'abschlag' : (b.abschlaege || []).length ? 'schlussrechnung' : 'rechnung');

/** Alle Rechnungsbelege eines Projekts mit Art: [{ beleg, art }]. */
export function belegeImProjekt(p) {
  if (!p) return [];
  const liste = [];
  if (p.rechnung?.nummer) liste.push({ beleg: p.rechnung, art: p.sammel ? 'sammelrechnung' : art(p.rechnung, 'rechnung') });
  for (const a of p.abschlaege || []) {
    if (a?.nummer) liste.push({ beleg: a, art: 'abschlag' });
    if (a?.storno?.nummer) liste.push({ beleg: a.storno, art: 'storno' });
  }
  for (const e of p.archiv || []) {
    if (e?.rechnung?.nummer) liste.push({ beleg: e.rechnung, art: art(e.rechnung, 'rechnung') });
    if (e?.storno?.nummer) liste.push({ beleg: e.storno, art: 'storno' });
  }
  for (const g of p.gutschriften || []) if (g?.nummer) liste.push({ beleg: g, art: 'gutschrift' });
  return liste;
}

/** Belege, die in nachher neu sind (Nummer kam in vorher nicht vor). */
export function neueBelege(vorher, nachher) {
  const alt = new Set(belegeImProjekt(vorher).map((x) => x.beleg.nummer));
  const gesehen = new Set();
  return belegeImProjekt(nachher).filter((x) => !alt.has(x.beleg.nummer) && !gesehen.has(x.beleg.nummer) && gesehen.add(x.beleg.nummer));
}

/** Journal-Eintrag zu einem Beleg (uid und am setzt der Speicher). */
export async function eintragFuer({ beleg, art: belegArt }, projekt, { nachgetragen = false } = {}) {
  const inhalt = kanonisch(belegKern(beleg));
  return {
    id: festId(beleg.nummer),
    nummer: String(beleg.nummer),
    art: belegArt,
    projektId: String(projekt?.id || ''),
    kundeId: String(projekt?.kundeId || ''),
    datum: String(beleg.datum || ''),
    inhalt,
    pruefsumme: await sha256(inhalt),
    nachgetragen: !!nachgetragen,
    version: 1,
  };
}

/**
 * Zu einer Liste geplanter Schreibvorgänge [[sammlung, obj]] die nötigen
 * Journal-Einträge: vorherVon(id) liefert den gelesenen Stand des Projekts
 * (oder null für neue Projekte).
 */
export async function festschreibungen(schreiben = [], vorherVon = () => null) {
  const eintraege = [];
  const schon = new Set();
  for (const [samm, obj] of schreiben) {
    if (samm !== 'projekte' || !obj) continue;
    for (const x of neueBelege(vorherVon(obj.id), obj)) {
      if (schon.has(x.beleg.nummer)) continue;
      schon.add(x.beleg.nummer);
      eintraege.push(await eintragFuer(x, obj));
    }
  }
  return eintraege;
}

/**
 * Beleg im Projekt gegen das Journal prüfen.
 * Ergebnis: { stand: 'ok' | 'abweichung' | 'fehlt', felder: [abweichende Kernfelder] }
 */
export async function abgleich(beleg, eintrag) {
  if (!eintrag) return { stand: 'fehlt', felder: [] };
  const inhalt = kanonisch(belegKern(beleg));
  if (inhalt === eintrag.inhalt && (await sha256(inhalt)) === eintrag.pruefsumme) return { stand: 'ok', felder: [] };
  let fest = {};
  try { fest = JSON.parse(eintrag.inhalt); } catch { fest = {}; }
  const jetzt = belegKern(beleg);
  const felder = [...new Set([...Object.keys(fest), ...Object.keys(jetzt)])].filter((k) => kanonisch(fest[k]) !== kanonisch(jetzt[k])).sort();
  return { stand: 'abweichung', felder: felder.length ? felder : ['pruefsumme'] };
}

/** Übersicht für alle Projekte: welche Belege fehlen im Journal, welche weichen ab. */
export async function journalPruefen(projekte = [], eintraege = []) {
  const je = new Map((eintraege || []).map((e) => [e.nummer, e]));
  const ergebnis = { ok: 0, fehlt: [], abweichung: [] };
  for (const p of projekte || []) {
    if (p?._geloescht) continue;
    for (const x of belegeImProjekt(p)) {
      const r = await abgleich(x.beleg, je.get(x.beleg.nummer));
      if (r.stand === 'ok') ergebnis.ok += 1;
      else ergebnis[r.stand].push({ projekt: p, beleg: x.beleg, art: x.art, felder: r.felder });
    }
  }
  return ergebnis;
}

export const ART_NAME = {
  rechnung: 'Rechnung', schlussrechnung: 'Schlussrechnung', sammelrechnung: 'Sammelrechnung',
  abschlag: 'Abschlagsrechnung', storno: 'Stornorechnung', gutschrift: 'Gutschrift',
};
