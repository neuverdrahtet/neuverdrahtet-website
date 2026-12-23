// Berger KI Software - Mengenabgleich: angebotene Mengen gegen die
// tatsächlich ausgeführten (Aufmaß, geänderte Mengen, Rechnung).
// Mehr-/Mindermengen je Position, zusätzliche und entfallene Positionen.
// Reine Logik (tests/mengenabgleich.test.mjs).
import { summen, rundeCent, positionsBetrag, istNachlass, artVon } from './logik.js';

/** Abweichung, ab der eine Menge hervorgehoben wird (VOB/B § 2 Abs. 3 nennt 10 %). */
export const MENGEN_SCHWELLE = 10;

const textSchluessel = (pos) => `${artVon(pos)}|${String(pos.bezeichnung || '').trim().toLowerCase()}`;
const klon = (x) => JSON.parse(JSON.stringify(x));
const normal = (l) => (l || []).filter((x) => !istNachlass(x));

/** Angebotener Stand: unterschriebenes/gewähltes Angebot, sonst die beim ersten Ändern gemerkte Basis. */
export function mengenBasis(p) {
  if (p?.angebot?.positionen?.length) return { positionen: p.angebot.positionen, quelle: p.angebot.unterschrift ? 'unterschrieben' : 'angebot' };
  if (p?.mengenBasis?.positionen?.length && (!p.mengenBasis.nummer || p.mengenBasis.nummer === p.angebot?.nummer)) return { positionen: p.mengenBasis.positionen, quelle: 'gemerkt', am: p.mengenBasis.am };
  return null;
}

/** Ausgeführter Stand: Rechnung, sonst die aktuelle Kalkulation. */
export const mengenAktuell = (p) => p?.rechnung?.positionen || p?.ergebnis?.positionen || [];

/**
 * Vor der ersten Mengenänderung nach dem Angebot den angebotenen Stand merken.
 * Positionen ohne ID bekommen eine, in Basis und Kalkulation gleich, damit
 * spätere Änderungen an Text oder Menge sicher zugeordnet werden.
 */
export function mitMengenBasis(p, { uidFn, jetzt = new Date().toISOString() } = {}) {
  if (!p?.angebot?.nummer || mengenBasis(p) || p.rechnung) return p;
  const positionen = (p.ergebnis?.positionen || []).map((x) => (x.id || !uidFn ? x : { ...x, id: uidFn() }));
  if (!positionen.length) return p;
  return { ...p, ergebnis: { ...p.ergebnis, positionen }, mengenBasis: { positionen: klon(positionen), am: jetzt, nummer: p.angebot.nummer } };
}

/**
 * Abgleich je Position. art: 'mehr' | 'minder' | 'gleich' | 'geaendert' (Preis/Rabatt) |
 * 'zusatz' (nicht im Angebot) | 'entfallen' (im Angebot, nicht mehr ausgeführt).
 */
export function mengenAbgleich(basis = [], aktuell = [], { schwelle = MENGEN_SCHWELLE, steuer = { steuersatz: 19 } } = {}) {
  const offen = normal(basis).map((pos, i) => ({ pos, i }));
  const nimm = (fn) => { const k = offen.findIndex(fn); return k < 0 ? null : offen.splice(k, 1)[0].pos; };
  const zeilen = [];
  for (const n of normal(aktuell)) {
    const a = (n.id && nimm(({ pos }) => pos.id === n.id)) || nimm(({ pos }) => textSchluessel(pos) === textSchluessel(n));
    const betragNeu = positionsBetrag(n);
    if (!a) { zeilen.push({ art: 'zusatz', pos: n, angeboten: 0, ausgefuehrt: Number(n.menge) || 0, diffMenge: Number(n.menge) || 0, prozent: null, betragAlt: 0, betragNeu, diff: rundeCent(betragNeu) }); continue; }
    const mA = Number(a.menge) || 0;
    const mN = Number(n.menge) || 0;
    const betragAlt = positionsBetrag(a);
    const diffMenge = Math.round((mN - mA) * 1000) / 1000;
    const prozent = mA ? Math.round(((mN - mA) / mA) * 1000) / 10 : null;
    const diff = rundeCent(betragNeu - betragAlt);
    const art = diffMenge > 0 ? 'mehr' : diffMenge < 0 ? 'minder' : Math.abs(diff) >= 0.005 ? 'geaendert' : 'gleich';
    zeilen.push({ art, pos: n, alt: a, angeboten: mA, ausgefuehrt: mN, diffMenge, prozent, betragAlt, betragNeu, diff, ueberSchwelle: prozent !== null && Math.abs(prozent) > schwelle, aufmass: !!n.aufmass?.length });
  }
  for (const { pos: a } of offen) {
    const betragAlt = positionsBetrag(a);
    zeilen.push({ art: 'entfallen', pos: a, alt: a, angeboten: Number(a.menge) || 0, ausgefuehrt: 0, diffMenge: -(Number(a.menge) || 0), prozent: -100, betragAlt, betragNeu: 0, diff: rundeCent(-betragAlt) });
  }
  const summe = (...arten) => rundeCent(zeilen.filter((z) => arten.includes(z.art)).reduce((s, z) => s + z.diff, 0));
  const sa = summen(basis, steuer);
  const sn = summen(aktuell, steuer);
  return {
    zeilen,
    mehr: summe('mehr'),
    minder: summe('minder'),
    zusatz: summe('zusatz'),
    entfallen: summe('entfallen'),
    geaendert: summe('geaendert'),
    netto: { angeboten: sa.netto, ausgefuehrt: sn.netto, diff: rundeCent(sn.netto - sa.netto) },
    brutto: { angeboten: sa.brutto, ausgefuehrt: sn.brutto, diff: rundeCent(sn.brutto - sa.brutto) },
    abweichungen: zeilen.filter((z) => z.art !== 'gleich').length,
    ueberSchwelle: zeilen.filter((z) => z.ueberSchwelle).length,
    schwelle,
  };
}

/** Abgleich eines Projekts (null, wenn kein angebotener Stand vorliegt). */
export function projektMengenAbgleich(p, opts = {}) {
  const b = mengenBasis(p);
  if (!b) return null;
  return { ...mengenAbgleich(b.positionen, mengenAktuell(p), opts), quelle: b.quelle, nachRechnung: !!p.rechnung?.positionen };
}
