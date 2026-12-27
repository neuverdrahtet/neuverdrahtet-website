// Abstimmung mit anderen Gewerken je Baustelle: wer ist wann vor Ort, welche
// Vorleistung brauchen wir (oder liefern wir), bis wann. Überfällige
// Vorleistungen → Erinnerungsmail oder Behinderungsanzeige (VOB-Modul).
// Reine Logik (tests/runde21.test.mjs).

export const GEWERKE = ['Rohbau / Maurer', 'Trockenbau', 'Sanitär / Heizung', 'Klima / Lüftung', 'Estrich', 'Putz', 'Fliesen', 'Maler', 'Bodenleger', 'Tischler / Schreiner', 'Fenster / Türen', 'Dachdecker', 'Gerüstbau', 'Architekt / Bauleitung', 'Sonstiges'];
export const GEWERK_RICHTUNG = { brauche: 'wir brauchen', liefere: 'wir liefern' };
export const VORLEISTUNG_VORSCHLAEGE = {
  brauche: ['Schlitze und Durchbrüche fertig', 'Ständerwerk steht, eine Seite beplankt', 'Estrich fertig und begehbar', 'Wände geputzt', 'Fliesenspiegel festgelegt', 'Heizungsanlage montiert (Anschluss)', 'Maler fertig (Endmontage)', 'Gerüst steht'],
  liefere: ['Leerrohre und Dosen gesetzt', 'Kabel im Ständerwerk verlegt', 'Baustrom bereit', 'Anschluss Heizung/Wärmepumpe', 'Abdeckungen montiert (Maler kann kommen)', 'Durchbrüche angezeichnet'],
};
export const MAX_GEWERKE = 40;

const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const txt = (v, n) => String(v ?? '').trim().slice(0, n);
const tage = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);
const de = (iso) => (istDatum(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

export function gewerkAusEingabe(d = {}, { id, alt = null } = {}) {
  const gewerk = txt(d.gewerk, 60);
  if (!gewerk) throw new Error('Bitte das Gewerk angeben.');
  const von = istDatum(d.von) ? d.von : '';
  const bis = istDatum(d.bis) ? d.bis : '';
  if (von && bis && bis < von) throw new Error('„Bis“ liegt vor „von“.');
  return {
    ...(alt || {}), id: alt?.id || id, gewerk, firma: txt(d.firma, 120), ansprechpartner: txt(d.ansprechpartner, 80), telefon: txt(d.telefon, 40), email: txt(d.email, 120),
    von, bis, richtung: d.richtung === 'liefere' ? 'liefere' : 'brauche', vorleistung: txt(d.vorleistung, 200), faelligAm: istDatum(d.faelligAm) ? d.faelligAm : '',
    erledigtAm: istDatum(d.erledigtAm) ? d.erledigtAm : (d.erledigt === true || d.erledigt === 'on' ? (alt?.erledigtAm || d.heute || '') : ''), notiz: txt(d.notiz, 500),
  };
}

/** ohne | erledigt | ueberfaellig | bald (≤ 3 Tage) | offen */
export function gewerkStatus(g, heute) {
  if (!g.vorleistung) return 'ohne';
  if (g.erledigtAm) return 'erledigt';
  if (!g.faelligAm) return 'offen';
  const t = tage(heute, g.faelligAm);
  return t < 0 ? 'ueberfaellig' : t <= 3 ? 'bald' : 'offen';
}

export const vorOrt = (g, tag) => !!(g.von && g.von <= tag && tag <= (g.bis || g.von));

export function gewerkeSpeichern(p, g) {
  const alt = p.gewerke || [];
  if (!alt.some((x) => x.id === g.id) && alt.length >= MAX_GEWERKE) throw new Error(`Höchstens ${MAX_GEWERKE} Einträge je Auftrag.`);
  return { ...p, gewerke: alt.some((x) => x.id === g.id) ? alt.map((x) => (x.id === g.id ? g : x)) : [...alt, g] };
}
export const gewerkeLoeschen = (p, id) => ({ ...p, gewerke: (p.gewerke || []).filter((x) => x.id !== id) });
export function gewerkErledigt(p, id, heute) {
  return { ...p, gewerke: (p.gewerke || []).map((x) => (x.id === id ? { ...x, erledigtAm: x.erledigtAm ? '' : heute } : x)) };
}

/** Über alle laufenden Aufträge: überfällig, bald, heute/diese Woche vor Ort. */
export function gewerkeUebersicht(projekte = [], heute, { bisWoche } = {}) {
  const ende = bisWoche || new Date(Date.parse(`${heute}T00:00:00Z`) + 6 * 864e5).toISOString().slice(0, 10);
  const zeilen = [];
  for (const p of projekte) {
    if (p._geloescht || ['bezahlt', 'abgelehnt'].includes(p.status)) continue;
    for (const g of p.gewerke || []) zeilen.push({ p, g, status: gewerkStatus(g, heute), heute: vorOrt(g, heute), woche: !!(g.von && g.von <= ende && (g.bis || g.von) >= heute) });
  }
  const rang = { ueberfaellig: 0, bald: 1, offen: 2, ohne: 3, erledigt: 4 };
  zeilen.sort((a, b) => rang[a.status] - rang[b.status] || String(a.g.faelligAm || a.g.von || '9').localeCompare(String(b.g.faelligAm || b.g.von || '9')));
  return {
    zeilen,
    ueberfaellig: zeilen.filter((z) => z.status === 'ueberfaellig'),
    bald: zeilen.filter((z) => z.status === 'bald'),
    heute: zeilen.filter((z) => z.heute),
    woche: zeilen.filter((z) => z.woche),
  };
}

/** Erinnerung an das andere Gewerk (oder Info, dass unsere Vorleistung fertig ist). */
export function gewerkMail(g, p, { betrieb = {}, adresse = '' } = {}) {
  const firma = betrieb.firma || betrieb.name || '';
  const bau = `${p.titel || 'Bauvorhaben'}${adresse ? `, ${adresse}` : ''}`;
  const anrede = g.ansprechpartner ? `Hallo ${g.ansprechpartner},` : 'Guten Tag,';
  if (g.richtung === 'liefere') {
    return { an: g.email, betreff: `${bau}: ${g.vorleistung || 'Elektro'} ${g.erledigtAm ? 'fertig' : `bis ${de(g.faelligAm)}`}`,
      text: `${anrede}\n\n${g.erledigtAm ? `unsere Leistung „${g.vorleistung}“ am Bauvorhaben ${bau} ist seit ${de(g.erledigtAm)} fertig – Sie können loslegen.` : `zur Abstimmung: unsere Leistung „${g.vorleistung}“ am Bauvorhaben ${bau} ist für ${de(g.faelligAm) || 'den vereinbarten Termin'} geplant.`}\n\nViele Grüße\n${firma}` };
  }
  return { an: g.email, betreff: `${bau}: ${g.vorleistung || 'Vorleistung'}${g.faelligAm ? ` (vereinbart bis ${de(g.faelligAm)})` : ''}`,
    text: `${anrede}\n\nfür unsere Elektroarbeiten am Bauvorhaben ${bau} brauchen wir die Vorleistung „${g.vorleistung}“${g.faelligAm ? `, vereinbart bis ${de(g.faelligAm)}` : ''}. Bitte geben Sie uns kurz Bescheid, wann sie fertig ist, damit wir unsere Monteure einplanen können.\n\nViele Grüße\n${firma}` };
}

/** Vorgabe für die Behinderungsanzeige (VOB-Schreiben). */
export function behinderungVorgabe(g, heute) {
  return {
    seit: g.faelligAm && g.faelligAm < heute ? g.faelligAm : heute,
    ursache: `Vorleistung „${g.vorleistung}“ des Gewerks ${g.gewerk}${g.firma ? ` (${g.firma})` : ''} ist nicht fertig${g.faelligAm ? ` – vereinbart bis ${de(g.faelligAm)}` : ''}.`,
    betroffen: 'Elektroinstallation in den betroffenen Bereichen',
  };
}
