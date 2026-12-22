// Kapazitätsübersicht: je Woche und Mitarbeiter verfügbare Arbeitstage
// (Arbeitstage laut Akte, ohne Feiertage und Abwesenheiten) gegen die in der
// Plantafel verplanten Tage – dazu der Auftragsbestand (beauftragte Stunden,
// die noch nicht gearbeitet oder eingeplant sind).
// Reine Logik (tests/kapazitaet.test.mjs).
import { plusTageIso, wochenStart, kalenderwoche, werktage, feiertagsSet } from './team.js';
import { gruppiereNachArt, auftragsPositionen, zeitStunden } from './logik.js';

const rund = (n, s = 10) => Math.round(n * s) / s;

/** Stunden pro Arbeitstag laut Akte (Standard 40 Std./5 Tage). */
export function tagesStunden(m = {}, standard = 40) {
  const ws = m.wochenstunden === '' || m.wochenstunden == null ? standard : Number(m.wochenstunden);
  const tpw = Number(m.arbeitstage) || 5;
  return Number.isFinite(ws) ? ws / tpw : standard / 5;
}

/** Anteil eines Tages, an dem der Mitarbeiter abwesend ist (0, 0,5 oder 1) und die Art. */
function abwesendAm(m, tag) {
  const a = (m.abwesenheiten || []).find((x) => x.von <= tag && x.bis >= tag);
  return a ? { anteil: a.halb ? 0.5 : 1, art: a.art } : { anteil: 0, art: '' };
}

/**
 * Wochen × Mitarbeiter.
 * eintraege: Plantafel-Einträge (plantafelEintraege: von, bis, mitarbeiterIds, kiProjektId)
 */
export function kapazitaetWochen({ mitarbeiter = [], eintraege = [], start, wochen = 8, land = 'NW', standardWochenstunden = 40 }) {
  const ab = wochenStart(start);
  const ende = plusTageIso(ab, wochen * 7 - 1);
  const frei = feiertagsSet(ab, ende, land);
  const aktive = mitarbeiter.filter((m) => !m.ausgeschieden && !m._geloescht && !(m.austrittsdatum && m.austrittsdatum < ab))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'));
  const bekannt = new Set(aktive.map((m) => m.id));
  const liste = [];
  for (let w = 0; w < wochen; w += 1) {
    const von = plusTageIso(ab, w * 7);
    const bis = plusTageIso(von, 6);
    const inWoche = eintraege.filter((e) => e.von <= bis && e.bis >= von);
    const zeilen = aktive.map((m) => {
      const tpw = Number(m.arbeitstage) || 5;
      const std = tagesStunden(m, standardWochenstunden);
      let verfuegbar = 0;
      let geplant = 0;
      let abwesend = 0;
      let konflikte = 0;
      let mehrarbeit = 0;
      const tage = [];
      for (let i = 0; i < 7; i += 1) {
        const tag = plusTageIso(von, i);
        const beschaeftigt = !(m.eintrittsdatum && tag < m.eintrittsdatum) && !(m.austrittsdatum && tag > m.austrittsdatum);
        const arbeitstag = beschaeftigt && werktage(tag, tag, tpw) === 1;
        const feiertag = arbeitstag && frei.has(tag);
        const abw = arbeitstag && !feiertag ? abwesendAm(m, tag) : { anteil: 0, art: '' };
        const kann = arbeitstag && !feiertag ? 1 - abw.anteil : 0;
        const verplant = inWoche.some((e) => e.von <= tag && e.bis >= tag && e.mitarbeiterIds.includes(m.id));
        verfuegbar += kann;
        abwesend += abw.anteil;
        if (verplant) {
          if (kann > 0) geplant += Math.min(1, kann);
          else if (abw.anteil > 0) konflikte += 1;
          else mehrarbeit += 1;
        }
        tage.push({ tag, arbeitstag, feiertag, abwesend: abw.art, verplant, frei: verplant ? 0 : kann });
      }
      return {
        id: m.id, name: m.name || 'Unbekannt', farbe: m.farbe || '', stundenProTag: std,
        verfuegbar, geplant, frei: rund(Math.max(0, verfuegbar - geplant)), abwesend, konflikte, mehrarbeit,
        stunden: { verfuegbar: rund(verfuegbar * std), geplant: rund(geplant * std), frei: rund(Math.max(0, verfuegbar - geplant) * std) },
        auslastung: verfuegbar > 0 ? Math.round((geplant / verfuegbar) * 100) : null,
        tage,
      };
    });
    // Termine ohne (bekannten) Mitarbeiter: Personentage, die noch jemand übernehmen muss
    let ohneZuteilung = 0;
    for (const e of inWoche) {
      if (e.mitarbeiterIds.some((id) => bekannt.has(id))) continue;
      const a = e.von > von ? e.von : von;
      const b = e.bis < bis ? e.bis : bis;
      ohneZuteilung += werktage(a, b, 5, frei);
    }
    const summe = (k) => rund(zeilen.reduce((s, z) => s + z[k], 0));
    const sStd = (k) => rund(zeilen.reduce((s, z) => s + z.stunden[k], 0));
    const verf = summe('verfuegbar');
    liste.push({
      von, bis, kw: kalenderwoche(von).kw, zeilen, ohneZuteilung,
      summe: { verfuegbar: verf, geplant: summe('geplant'), frei: summe('frei'), stunden: { verfuegbar: sStd('verfuegbar'), geplant: sStd('geplant'), frei: sStd('frei') }, auslastung: verf > 0 ? Math.round((summe('geplant') / verf) * 100) : null },
    });
  }
  return liste;
}

/**
 * Auftragsbestand: beauftragte, noch nicht abgerechnete Projekte mit
 * kalkulierten Arbeitsstunden, schon gearbeiteten Stunden (Projekt-Zeiten und
 * Team-Zeiten) und ab heute eingeplanten Stunden (Plantafel).
 */
export function auftragsBestand({ projekte = [], teamZeiten = [], eintraege = [], heute, stundenProTag = 8, stundenVon = {}, land = 'NW' }) {
  const liste = [];
  for (const p of projekte) {
    if (p._geloescht || p.status !== 'angenommen' || p.rechnung) continue;
    const soll = gruppiereNachArt(auftragsPositionen(p)).find((g) => g.id === 'arbeit')?.stunden || 0;
    const team = teamZeiten.filter((z) => !z._geloescht && z.projektId === p.id).reduce((s, z) => s + (Number(z.dauerMinuten) || 0), 0) / 60;
    const ist = rund(zeitStunden(p.zeiten || []) + team);
    let geplantStd = 0;
    for (const e of eintraege) {
      if (e.kiProjektId !== p.id || e.bis < heute) continue;
      const a = e.von > heute ? e.von : heute;
      const tage = werktage(a, e.bis, 5, feiertagsSet(a, e.bis, land));
      // je eingeteiltem Mitarbeiter seine Stunden pro Tag, ohne Zuteilung der Durchschnitt
      const proTag = e.mitarbeiterIds.length ? e.mitarbeiterIds.reduce((s, id) => s + (stundenVon[id] ?? stundenProTag), 0) : stundenProTag;
      geplantStd += tage * proTag;
    }
    const geplant = rund(geplantStd);
    const offen = rund(Math.max(0, soll - ist - geplant));
    liste.push({ projekt: p, soll, ist, geplant, offen });
  }
  liste.sort((a, b) => b.offen - a.offen);
  const summe = (k) => rund(liste.reduce((s, x) => s + x[k], 0));
  return { liste, soll: summe('soll'), ist: summe('ist'), geplant: summe('geplant'), offen: summe('offen') };
}

/** Ab welcher Woche reicht die freie Kapazität für die offenen Stunden? */
export function reichweite(wochen, offenStunden) {
  if (!(offenStunden > 0)) return { woche: null, wochen: 0 };
  let rest = offenStunden;
  for (let i = 0; i < wochen.length; i += 1) {
    rest -= wochen[i].summe.stunden.frei;
    if (rest <= 0) return { woche: wochen[i], wochen: i + 1 };
  }
  return { woche: null, wochen: null, fehlen: rund(rest) };
}
