// Stundenbudget je Auftrag: kalkulierte Arbeitsstunden (Auftrag + beauftragte
// Nachträge) gegen gearbeitete Stunden (Stundennachweis im Projekt und
// Team-Zeiten der Zeiterfassung, laufende Stempelzeit mitgezählt).
import { gruppiereNachArt, auftragsPositionen, dauerMinuten } from './logik.js';
import { laufMinuten } from './team.js';

export const BUDGET_STUFEN = [80, 100];

const rund = (n) => Math.round(n * 100) / 100;

/** Kalkulierte Arbeitsstunden eines Auftrags. */
export function sollStunden(projekt) {
  return gruppiereNachArt(auftragsPositionen(projekt || {})).find((g) => g.id === 'arbeit')?.stunden || 0;
}

/**
 * Gearbeitete Minuten: Team-Zeiten des Projekts plus Stundennachweis-Einträge,
 * die nicht schon aus der Zeiterfassung übernommen wurden (id "zt-<zeit>").
 */
export function istMinuten(projekt, teamZeiten = [], jetzt = new Date()) {
  const team = teamZeiten.filter((z) => z && !z._geloescht && z.projektId === projekt.id);
  const teamIds = new Set(team.map((z) => `zt-${z.id}`));
  let min = 0;
  for (const z of team) min += z.laeuft ? laufMinuten(z, jetzt) : Number(z.dauerMinuten) || 0;
  for (const z of projekt.zeiten || []) if (!teamIds.has(z.id)) min += dauerMinuten(z);
  return Math.round(min);
}

/** Stufe zu einem Anteil in Prozent: '' (unter 80), 'warnung' (ab 80), 'ueber' (ab 100). */
export function budgetStufe(prozent) {
  if (!(prozent >= BUDGET_STUFEN[0])) return '';
  return prozent >= BUDGET_STUFEN[1] ? 'ueber' : 'warnung';
}

/** Budget eines Auftrags oder null, wenn nichts kalkuliert ist. */
export function stundenBudget(projekt, teamZeiten = [], jetzt = new Date()) {
  const soll = sollStunden(projekt);
  if (!(soll > 0)) return null;
  const minuten = istMinuten(projekt, teamZeiten, jetzt);
  const ist = rund(minuten / 60);
  const prozent = Math.round((ist / soll) * 100);
  return { projektId: projekt.id, soll, ist, minuten, prozent, rest: rund(soll - ist), stufe: budgetStufe(prozent) };
}

/** Beauftragte, noch nicht abgerechnete Aufträge (mit kalkulierten Stunden). */
export function laufendeAuftraege(projekte = []) {
  return projekte.filter((p) => p && !p._geloescht && !p.archiviert && p.status === 'angenommen' && !p.rechnung);
}

/** Alle laufenden Aufträge mit Budget, kritischste zuerst. */
export function stundenBudgets({ projekte = [], zeiten = [], jetzt = new Date() } = {}) {
  return laufendeAuftraege(projekte)
    .map((p) => ({ projekt: p, ...stundenBudget(p, zeiten, jetzt) }))
    .filter((b) => b.soll > 0)
    .sort((a, b) => b.prozent - a.prozent);
}

/** Kurztext für Liste und Push: "34 von 40 Std. (85 %)" bzw. "+6 Std. über Plan". */
export function budgetText(b) {
  const z = (n) => String(rund(n)).replace('.', ',');
  if (b.stufe === 'ueber') return `${z(b.ist)} von ${z(b.soll)} Std. – ${z(b.ist - b.soll)} Std. über Plan (${b.prozent} %)`;
  return `${z(b.ist)} von ${z(b.soll)} Std. verbraucht (${b.prozent} %) · noch ${z(b.rest)} Std.`;
}

/** Was der Worker zum Mitzählen braucht (ohne Kunden- oder Preisdaten). */
export function budgetWaechter(budgets, titelVon = (p) => p.titel || 'Auftrag') {
  return budgets.slice(0, 200).map((b) => ({ id: b.projekt.id, titel: String(titelVon(b.projekt) || 'Auftrag').slice(0, 80), sollMinuten: Math.round(b.soll * 60), istMinuten: b.minuten }));
}
