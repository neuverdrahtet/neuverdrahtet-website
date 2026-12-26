// Qualifikations-Check auf der Plantafel: braucht ein Einsatz eine
// Qualifikation (Elektrofachkraft, Hubarbeitsbühne, Stapler, AuS …), prüft die
// App die Nachweise aus dem Arbeitsschutz und warnt bei fehlendem oder
// abgelaufenem Nachweis. Hilfe für die Planung, keine Rechtsberatung.
import { QUALI_ARTEN } from './arbeitsschutz.js';

export const QUALI_BEDARF = ['efk', 'eup', 'schalt', 'aus', 'buehne', 'stapler', 'ersthelfer', 'brandschutz', 'fuehrerschein'];
export const QUALI_HINWEIS = 'Prüft nur die im Arbeitsschutz hinterlegten Nachweise. Hilfe für die Planung, keine Rechtsberatung.';
export const qualiTitel = (art) => QUALI_ARTEN[art]?.titel || art;

/** Benötigte Qualifikationen eines Projekts (nur bekannte Arten). */
export const benoetigt = (p) => [...new Set((p?.qualifikationen || []).filter((a) => QUALI_BEDARF.includes(a)))];

/** 'ok' | 'fehlt' | 'abgelaufen' – gilt ein Nachweis am Tag des Einsatzes? */
export function qualiStand(m, art, datum) {
  const passend = (m?.nachweise || []).filter((n) => n.art === art);
  if (!passend.length) return 'fehlt';
  return passend.some((n) => !n.gueltigBis || n.gueltigBis >= datum) ? 'ok' : 'abgelaufen';
}

/** Fehlende Qualifikationen eines Mitarbeiters für ein Projekt an einem Tag. */
export function qualiLuecken(m, p, datum) {
  return benoetigt(p).map((art) => ({ art, titel: qualiTitel(art), status: qualiStand(m, art, datum) })).filter((x) => x.status !== 'ok');
}

/**
 * Konflikte im Plantafel-Raster: { 'maId|tag': [{ art, titel, status, projektId }] }.
 * mitarbeiter mit nachweise, projekte nach ID (Map oder Objekt).
 */
export function qualiKonflikte(raster, mitarbeiter = [], projekte = {}) {
  const ma = Object.fromEntries(mitarbeiter.map((m) => [m.id, m]));
  const pVon = (id) => (projekte instanceof Map ? projekte.get(id) : projekte[id]);
  const out = {};
  for (const z of raster?.zeilen || []) {
    const m = ma[z.id];
    if (!m) continue;
    (z.zellen || []).forEach((zelle, i) => {
      const tag = raster.tage[i];
      const luecken = [];
      for (const e of zelle) {
        const p = e.kiProjektId ? pVon(e.kiProjektId) : null;
        if (!p) continue;
        for (const l of qualiLuecken(m, p, tag)) if (!luecken.some((x) => x.art === l.art)) luecken.push({ ...l, projektId: p.id });
      }
      if (luecken.length) out[`${z.id}|${tag}`] = luecken;
    });
  }
  return out;
}

/** Kurztext für die Plantafel-Marke. */
export function qualiMarke(luecken) {
  if (!luecken?.length) return '';
  const l = luecken[0];
  return `🎓 ${l.status === 'abgelaufen' ? 'abgelaufen' : 'fehlt'}: ${l.titel}${luecken.length > 1 ? ` +${luecken.length - 1}` : ''}`;
}

/**
 * Warnungen für die Startseite: kommende Einsätze (Termine mit mitarbeiterIds im Projekt)
 * in den nächsten tage Tagen. Liefert [{ projekt, mitarbeiter, datum, luecken }].
 */
export function qualiWarnungen({ projekte = [], mitarbeiter = [], heute, tage = 14 }) {
  const bis = new Date(`${heute}T12:00:00Z`);
  bis.setUTCDate(bis.getUTCDate() + tage);
  const ende = bis.toISOString().slice(0, 10);
  const ma = Object.fromEntries(mitarbeiter.map((m) => [m.id, m]));
  const out = [];
  for (const p of projekte) {
    if (p._geloescht || !benoetigt(p).length || ['abgelehnt', 'bezahlt'].includes(p.status)) continue;
    const termine = (p.termine || []).filter((t) => t.datum >= heute && t.datum <= ende).sort((a, b) => a.datum.localeCompare(b.datum));
    if (!termine.length) continue;
    for (const id of p.mitarbeiterIds || []) {
      const m = ma[id];
      if (!m) continue;
      const luecken = qualiLuecken(m, p, termine[0].datum);
      if (luecken.length) out.push({ projekt: p, mitarbeiter: m, datum: termine[0].datum, luecken });
    }
  }
  return out.sort((a, b) => a.datum.localeCompare(b.datum));
}
