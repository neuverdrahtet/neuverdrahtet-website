// Prüfbuch Sicherheitsbeleuchtung beim Kunden: Anlage vom Typ „Beleuchtung /
// Notlicht“ mit a.notlicht (System, Nennbetriebsdauer, Leuchtenliste,
// Prüfungen, Batterie). Funktionsprüfung monatlich, Dauerprüfung jährlich.
// Monteure melden Prüfungen aus der Mitarbeiter-App (Meldung „notiz“ mit
// daten.notlicht), das Büro übernimmt sie ins Prüfbuch.
// Keine Rechtsberatung. Reine Logik (tests/runde23.test.mjs).

import { plusMonate } from './anlagen.js';

export const NL_HINWEIS = 'Prüfungen nach DIN EN 50172 / DIN VDE V 0108-100-1 (Stand 2025): Funktionsprüfung monatlich (Umschalten auf Batterie, alle Leuchten an), Prüfung der Nennbetriebsdauer jährlich, Ergebnisse ins Prüfbuch. Bauordnungsrecht und Prüfverordnungen der Länder (z. B. Sachverständigenprüfung in Sonderbauten) können weitere Prüfungen verlangen. Keine Rechtsberatung.';
export const NL_SYSTEME = { einzel: 'Einzelbatterie', gruppe: 'Gruppenbatterie (LPS)', zentral: 'Zentralbatterie (CPS)' };
export const NL_LEUCHTEN = { rettung: 'Rettungszeichenleuchte', sicherheit: 'Sicherheitsleuchte Fluchtweg', antipanik: 'Antipanikbeleuchtung', arbeitsplatz: 'Arbeitsplatz mit besonderer Gefährdung' };
export const NL_PRUEF = { monat: { titel: 'Funktionsprüfung (monatlich)', monate: 1 }, jahr: { titel: 'Prüfung Nennbetriebsdauer (jährlich)', monate: 12 } };
export const NL_DAUER = [1, 3, 8];
export const NL_MAX_LEUCHTEN = 300;
export const NL_MAX_PRUEF = 400;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const iso = (v) => (ISO.test(String(v || '')) ? String(v) : '');
const txt = (v, n = 80) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const tageZw = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

export const istNotlicht = (a) => !!a && !a._geloescht && !!a.notlicht;

/** Notlicht-Daten aus dem Formular (behält Leuchten und Prüfungen). */
export function notlichtAusEingabe(d = {}, alt = {}) {
  const dauer = Number(d.dauerH);
  return {
    ...alt,
    system: NL_SYSTEME[d.system] ? d.system : 'einzel',
    dauerH: NL_DAUER.includes(dauer) ? dauer : 1,
    batterieEinbau: iso(d.batterieEinbau),
    batterieJahre: Math.max(1, Math.min(15, Math.round(Number(d.batterieJahre) || 4))),
    standortZentrale: txt(d.standortZentrale),
    leuchten: alt.leuchten || [],
    pruefungen: alt.pruefungen || [],
  };
}

/** Leuchten aus Text: je Zeile „Nr; Ort; Art“ (Art optional: rettung/sicherheit/antipanik/arbeitsplatz). */
export function leuchtenAusText(text, { idVon = (i) => `l${i}` } = {}) {
  const art = (s) => { const k = String(s || '').toLowerCase(); return Object.keys(NL_LEUCHTEN).find((x) => k.startsWith(x.slice(0, 4))) || 'sicherheit'; };
  return String(text || '').split(/\r?\n/).map((z) => z.trim()).filter(Boolean).slice(0, NL_MAX_LEUCHTEN).map((z, i) => {
    const [nr, ort = '', a = ''] = z.split(/\s*[;|\t]\s*/);
    return { id: idVon(i), nr: txt(nr, 20) || String(i + 1), ort: txt(ort), art: art(a) };
  });
}
export const leuchtenText = (l = []) => l.map((x) => `${x.nr}; ${x.ort}; ${x.art}`).join('\n');

/**
 * Prüfung ins Prüfbuch. art 'monat' | 'jahr'; defekte: Leuchten-Nr. (Array oder Text);
 * bei der Jahresprüfung: dauerMin (gemessene Betriebsdauer).
 */
export function notlichtPruefung(a, { id, art, datum, defekte = [], dauerMin = '', bemerkung = '', von = '', quelle = 'buero' }) {
  if (!istNotlicht(a)) throw new Error('Diese Anlage hat kein Notlicht-Prüfbuch.');
  if (!NL_PRUEF[art]) throw new Error('Bitte die Art der Prüfung wählen.');
  const d = iso(datum);
  if (!d) throw new Error('Bitte das Prüfdatum eintragen.');
  const liste = (Array.isArray(defekte) ? defekte : String(defekte || '').split(/[,;\s]+/)).map((x) => txt(x, 20)).filter(Boolean).slice(0, 100);
  const soll = (a.notlicht.dauerH || 1) * 60;
  const dauer = art === 'jahr' && String(dauerMin).trim() !== '' ? Math.max(0, Math.round(Number(String(dauerMin).replace(',', '.')) || 0)) : null;
  if (art === 'jahr' && dauer === null) throw new Error('Bitte die gemessene Betriebsdauer in Minuten eintragen.');
  const zuKurz = dauer !== null && dauer < soll;
  const p = { id: String(id || ''), art, datum: d, defekte: liste, dauerMin: dauer, sollMin: art === 'jahr' ? soll : null, ergebnis: liste.length || zuKurz ? 'maengel' : 'ok', zuKurz, bemerkung: txt(bemerkung, 300), von: txt(von), quelle };
  return { ...a, notlicht: { ...a.notlicht, pruefungen: [...(a.notlicht.pruefungen || []), p].sort((x, y) => x.datum.localeCompare(y.datum)).slice(-NL_MAX_PRUEF) } };
}

/** Mängel behoben (Leuchte getauscht …): als Eintrag zur Prüfung. */
export function notlichtBehoben(a, pid, { datum, von = '' }) {
  const n = a.notlicht;
  return { ...a, notlicht: { ...n, pruefungen: n.pruefungen.map((p) => (p.id === pid ? { ...p, behobenAm: iso(datum), behobenVon: txt(von) } : p)) } };
}

/** Fälligkeiten: { monat: { letzte, faellig, tage, ueber }, jahr: {…}, batterie: { tauschAm, bald, ueber }, offeneMaengel } */
export function notlichtStand(a, heute) {
  const n = a?.notlicht || {};
  const out = {};
  for (const [art, def] of Object.entries(NL_PRUEF)) {
    const letzte = (n.pruefungen || []).filter((p) => p.art === art || (art === 'monat' && p.art === 'jahr')).at(-1) || null;
    const faellig = letzte ? plusMonate(letzte.datum, def.monate) : heute;
    out[art] = { letzte, faellig, tage: tageZw(heute, faellig), ueber: !letzte || faellig < heute, nie: !letzte };
  }
  const tauschAm = n.batterieEinbau ? plusMonate(n.batterieEinbau, (n.batterieJahre || 4) * 12) : '';
  out.batterie = { tauschAm, bald: !!tauschAm && tageZw(heute, tauschAm) <= 90, ueber: !!tauschAm && tauschAm < heute };
  out.offeneMaengel = (n.pruefungen || []).filter((p) => p.ergebnis === 'maengel' && !p.behobenAm);
  return out;
}

/** Alle Notlicht-Anlagen aller Kunden mit Stand, fällige zuerst. */
export function notlichtUebersicht(kunden = [], heute) {
  const l = [];
  for (const k of kunden) {
    if (k._geloescht) continue;
    for (const a of k.anlagen || []) if (istNotlicht(a)) l.push({ kunde: k, anlage: a, stand: notlichtStand(a, heute) });
  }
  const rang = (x) => Math.min(x.stand.monat.tage, x.stand.jahr.tage);
  return l.sort((a, b) => rang(a) - rang(b));
}

/** Prüfung aus der Mitarbeiter-App (Meldung) bereinigen. */
export function notlichtMeldung(d = {}) {
  const art = NL_PRUEF[d.art] ? d.art : 'monat';
  return {
    art,
    defekte: String(d.defekte || '').split(/[,;\s]+/).map((x) => txt(x, 20)).filter(Boolean).slice(0, 100),
    dauerMin: art === 'jahr' && String(d.dauerMin ?? '').trim() !== '' ? Math.max(0, Math.min(1500, Math.round(Number(String(d.dauerMin).replace(',', '.')) || 0))) : null,
    bemerkung: txt(d.bemerkung, 300),
    anlageId: txt(d.anlageId, 40),
  };
}

/** Meldung ins Prüfbuch des Kunden übernehmen. Liefert den geänderten Kunden. */
export function notlichtUebernehmen(kunde, daten, { id, datum, von = '' }) {
  const anlagen = (kunde?.anlagen || []).filter(istNotlicht);
  const a = anlagen.find((x) => x.id === daten.anlageId) || (anlagen.length === 1 ? anlagen[0] : null);
  if (!a) throw new Error(anlagen.length ? 'Mehrere Notlicht-Anlagen – bitte im Prüfbuch selbst eintragen.' : 'Beim Kunden ist keine Notlicht-Anlage angelegt.');
  const dauerMin = daten.art === 'jahr' ? (daten.dauerMin ?? '') : '';
  const neu = notlichtPruefung(a, { id, art: daten.art, datum, defekte: daten.defekte, dauerMin: dauerMin === null ? '' : dauerMin, bemerkung: daten.bemerkung, von, quelle: 'app' });
  return { ...kunde, anlagen: kunde.anlagen.map((x) => (x.id === a.id ? neu : x)) };
}

/** Prüfbuch als PDF-Inhalt für berichtPdf. */
export function notlichtPdf(kunde, a, { heute } = {}) {
  const n = a.notlicht;
  const st = notlichtStand(a, heute);
  const dat = (d) => (d ? d.split('-').reverse().join('.') : '–');
  return {
    abschnitte: [
      { titel: 'Anlage', kopf: ['Angabe', 'Wert'], zeilen: [
        ['Betreiber', [kunde.firma || [kunde.vorname, kunde.nachname].filter(Boolean).join(' '), [kunde.strasse, [kunde.plz, kunde.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(' · ')],
        ['Anlage', [a.bezeichnung, a.standort].filter(Boolean).join(' · ') || 'Sicherheitsbeleuchtung'],
        ['System', `${NL_SYSTEME[n.system] || ''}${n.standortZentrale ? ` · ${n.standortZentrale}` : ''}`],
        ['Nennbetriebsdauer', `${n.dauerH} Std.`],
        ['Batterie', n.batterieEinbau ? `eingebaut ${dat(n.batterieEinbau)}, Tausch geplant ${dat(st.batterie.tauschAm)}` : '–'],
        ['Nächste Funktionsprüfung', dat(st.monat.faellig)],
        ['Nächste Dauerprüfung', dat(st.jahr.faellig)],
      ] },
      { titel: `Leuchten (${(n.leuchten || []).length})`, kopf: ['Nr.', 'Ort', 'Art'], zeilen: (n.leuchten || []).map((l) => [l.nr, l.ort, NL_LEUCHTEN[l.art] || l.art]) },
      { titel: 'Prüfungen', kopf: ['Datum', 'Prüfung', 'Ergebnis', 'Prüfer'], zeilen: (n.pruefungen || []).slice().reverse().map((p) => [dat(p.datum), NL_PRUEF[p.art]?.titel || p.art,
        [p.ergebnis === 'ok' ? 'in Ordnung' : 'Mängel', p.dauerMin !== null && p.dauerMin !== undefined ? `Dauer ${p.dauerMin} von ${p.sollMin} Min.` : '', p.defekte?.length ? `defekt: ${p.defekte.join(', ')}` : '', p.behobenAm ? `behoben ${dat(p.behobenAm)}` : '', p.bemerkung].filter(Boolean).join(' · '), p.von || '']) },
    ],
    texte: ['Prüfbuch der Sicherheitsbeleuchtung. Bitte bei der Anlage aufbewahren und bei Begehungen vorlegen.'],
  };
}

/** Aufgaben für die Startseite: überfällige Prüfungen und offene Mängel. */
export function notlichtAufgaben(kunden = [], heute) {
  return notlichtUebersicht(kunden, heute).filter((x) => x.stand.monat.ueber || x.stand.jahr.ueber || x.stand.offeneMaengel.length || x.stand.batterie.ueber);
}
