// Geräteprüfung beim Kunden (ortsveränderliche Geräte, DGUV V3) aus der
// Mitarbeiter-App und Abrechnung nach Stückzahl. Offene Prüfungen eines
// Auftrags gehen mit der Baustelle an die App (ohne Büro-Notizen); der Monteur
// schickt Messwerte als Meldung (art 'notiz', daten.geraete). Das Urteil der
// prüfenden Elektrofachkraft bleibt maßgeblich.
// Reine Logik (tests/runde14.test.mjs).
import { bewerteGeraet, bewerteGeraetepruefung, neuesGeraet, SCHUTZKLASSEN } from './geraete.js';

export const GERAETE_FELDER = ['sicht', 'rpe', 'riso', 'ipe', 'ib', 'funktion', 'urteil', 'bemerkung', 'plakette'];
const STAMM = ['nr', 'bezeichnung', 'hersteller', 'typ', 'seriennr', 'standort', 'schutzklasse', 'laenge'];
const MAX_GERAETE = 400;

const text = (v, n = 120) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const messwert = (v) => {
  const s = String(v ?? '').trim().replace(',', '.');
  if (!s) return '';
  if (/^[<>]?\d+(\.\d+)?$/.test(s)) return s.replace('.', ',');
  return text(v, 12);
};

/** Für die Baustelle: offene Geräteprüfungen mit Stammdaten und schon erfassten Werten. */
export function geraeteFuerBaustelle(p) {
  return (p.geraetepruefungen || []).filter((gp) => !gp.abgeschlossen).slice(-3).map((gp) => ({
    id: gp.id, datum: gp.datum, bereich: text(gp.bereich, 120), art: gp.art,
    geraete: (gp.geraete || []).slice(0, MAX_GERAETE).map((g) => ({
      id: g.id, ...Object.fromEntries(STAMM.map((k) => [k, text(g[k], 80)])), intervall: Number(g.intervall) || 12,
      ...Object.fromEntries(GERAETE_FELDER.map((k) => [k, text(g[k], 200)])),
      status: bewerteGeraet(g).status,
    })),
  }));
}

/**
 * Eingabe des Monteurs prüfen. e = { gpId, geraete: [{ id?|neu, …Stammdaten, …Messwerte }] }
 * gp = die Prüfung aus der Baustelle (für erlaubte IDs).
 */
export function geraeteMeldung(e = {}, gp = null) {
  if ((gp && gp.id !== e.gpId) || !/^[\w-]{1,64}$/.test(String(e.gpId || ''))) throw new Error('Diese Geräteprüfung ist nicht mehr offen.');
  const bekannt = gp ? new Set((gp.geraete || []).map((g) => g.id)) : null;
  const geraete = [];
  for (const x of (e.geraete || []).slice(0, 100)) {
    const neu = !x.id || (bekannt && !bekannt.has(x.id));
    if (neu && !text(x.bezeichnung)) throw new Error('Bitte für jedes neue Gerät eine Bezeichnung angeben.');
    const werte = {
      sicht: ['ok', 'mangel'].includes(x.sicht) ? x.sicht : '',
      funktion: ['ok', 'mangel'].includes(x.funktion) ? x.funktion : '',
      urteil: ['ok', 'mangel', 'fehlt', ''].includes(x.urteil) ? x.urteil : '',
      rpe: messwert(x.rpe), riso: messwert(x.riso), ipe: messwert(x.ipe), ib: messwert(x.ib),
      bemerkung: text(x.bemerkung, 300), plakette: text(x.plakette, 30),
    };
    const stamm = neu ? {
      ...Object.fromEntries(STAMM.map((k) => [k, text(x[k], 80)])),
      schutzklasse: SCHUTZKLASSEN.includes(x.schutzklasse) ? x.schutzklasse : 'I',
    } : {};
    if (!neu && !Object.values(werte).some(Boolean)) continue;
    geraete.push({ ...(neu ? { neu: true } : { id: String(x.id).slice(0, 64) }), ...stamm, ...werte });
  }
  if (!geraete.length) throw new Error('Bitte mindestens ein Gerät prüfen.');
  return { gpId: String(e.gpId), geraete };
}

/** Meldung in die Prüfung des Projekts übernehmen (nur offene Prüfungen). */
export function geraeteAusMeldung(p, daten, { neueId, pruefer = '' } = {}) {
  const liste = p.geraetepruefungen || [];
  const i = liste.findIndex((gp) => gp.id === daten?.gpId);
  if (i < 0 || liste[i].abgeschlossen) return p;
  const gp = { ...liste[i], geraete: [...(liste[i].geraete || [])] };
  for (const x of daten.geraete || []) {
    const werte = Object.fromEntries(GERAETE_FELDER.filter((k) => k in x).map((k) => [k, x[k]]));
    if (x.neu || !x.id) {
      if (gp.geraete.length >= MAX_GERAETE) continue;
      gp.geraete.push({ ...neuesGeraet({ ...x, intervall: gp.geraete[0]?.intervall || 12 }, neueId), ...werte });
    } else {
      const j = gp.geraete.findIndex((g) => g.id === x.id);
      if (j >= 0) gp.geraete[j] = { ...gp.geraete[j], ...werte };
    }
  }
  if (!gp.pruefer && pruefer) gp.pruefer = pruefer;
  return { ...p, geraetepruefungen: liste.map((x, k) => (k === i ? gp : x)) };
}

/**
 * Rechnungspositionen nach Stückzahl: geprüfte Geräte (bestanden + nicht
 * bestanden), optional Pauschale je Einsatz und Prüfplaketten.
 */
export function geraetePositionen(gp, { preisJeGeraet, pauschale = 0, plakettePreis = 0, neueId = () => '' } = {}) {
  const z = bewerteGeraetepruefung(gp);
  const geprueft = z.ok + z.mangel;
  const preis = Number(String(preisJeGeraet ?? '').replace(',', '.'));
  if (!(preis > 0)) throw new Error('Bitte den Preis je Gerät angeben.');
  if (!geprueft) throw new Error('Noch kein Gerät geprüft.');
  const pos = [];
  const p = Number(String(pauschale ?? '').replace(',', '.')) || 0;
  if (p > 0) pos.push({ id: neueId(), bezeichnung: 'Anfahrt und Einrichten Prüfplatz', beschreibung: '', menge: 1, einheit: 'psch.', einzelpreis: p, art: 'sonstiges' });
  pos.push({
    id: neueId(), bezeichnung: 'Prüfung ortsveränderlicher elektrischer Geräte (DGUV V3, DIN EN 50699 / VDE 0702)',
    beschreibung: `${gp.bereich ? `${gp.bereich}: ` : ''}Sichtprüfung, Messung und Funktionsprüfung je Gerät inkl. Protokoll. ${z.ok} bestanden, ${z.mangel} nicht bestanden.`,
    menge: geprueft, einheit: 'Stk.', einzelpreis: preis, art: 'arbeit',
  });
  const pl = Number(String(plakettePreis ?? '').replace(',', '.')) || 0;
  if (pl > 0 && z.ok) pos.push({ id: neueId(), bezeichnung: 'Prüfplakette', beschreibung: '', menge: z.ok, einheit: 'Stk.', einzelpreis: pl, art: 'material' });
  return pos;
}

/** Geräteliste eines Kunden aus allen Prüfungen (neuester Stand je Gerät). */
export function geraeteDesKunden(projekte = [], kundeId) {
  const je = new Map();
  for (const p of projekte) {
    if (!kundeId || p.kundeId !== kundeId || p._geloescht) continue;
    for (const gp of p.geraetepruefungen || []) {
      for (const g of gp.geraete || []) {
        const key = (g.nr || `${g.bezeichnung}|${g.seriennr}`).toLowerCase();
        const alt = je.get(key);
        if (!alt || String(gp.datum) > String(alt.datum)) je.set(key, { geraet: g, datum: gp.datum, status: bewerteGeraet(g).status, projektId: p.id, gpId: gp.id, bereich: gp.bereich || '' });
      }
    }
  }
  return [...je.values()].sort((a, b) => String(a.geraet.nr).localeCompare(String(b.geraet.nr), 'de', { numeric: true }) || String(a.geraet.bezeichnung).localeCompare(String(b.geraet.bezeichnung), 'de'));
}

/** Text der Meldung für die Akte. */
export function geraeteText(d) {
  const neu = (d.geraete || []).filter((g) => g.neu).length;
  const mangel = (d.geraete || []).filter((g) => g.urteil === 'mangel' || g.sicht === 'mangel' || g.funktion === 'mangel').length;
  return `🔌 Geräteprüfung: ${(d.geraete || []).length} Geräte erfasst${neu ? `, ${neu} neu` : ''}${mangel ? `, ${mangel} mit Mangel` : ''}`;
}
