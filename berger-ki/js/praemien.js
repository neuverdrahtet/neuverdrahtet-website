// Prämienmodell für Monteure: feste Regeln des Betriebs (betrieb.praemien),
// Monatsauswertung je Mitarbeiter für das Lohnbüro.
//  - Zusatzarbeit verkauft: % vom Netto des beauftragten Nachtrags an den,
//    der die Zusatzarbeit von der Baustelle gemeldet hat
//  - gute Kundenbewertung: fester Betrag je Monteur am Projekt
//  - unter Stundenbudget: Betrag je eingesparter Stunde, nach Stundenanteil verteilt
// Reine Logik (tests/runde18.test.mjs).
import { summen } from './logik.js';
import { sollStunden } from './budget.js';
import { projektMonteure, umfrageSchnitt } from './zufriedenheit.js';

export const PRAEMIEN_STANDARD = { aktiv: false, nachtragProzent: 3, bewertungEuro: 15, bewertungMin: 4.5, budgetEuroJeStunde: 10, deckel: 0 };
export const PRAEMIEN_ARTEN = { nachtrag: 'Zusatzarbeit verkauft', bewertung: 'Gute Kundenbewertung', budget: 'Unter Stundenbudget' };
export const PRAEMIEN_HINWEIS = 'Prämien sind in der Regel lohnsteuer- und sozialversicherungspflichtiger Arbeitslohn – bitte mit dem Lohnbüro abstimmen. Keine Steuer- oder Rechtsberatung.';

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const zahl = (v, std) => { const n = Number(String(v ?? '').replace(',', '.')); return v === '' || v == null || !Number.isFinite(n) ? std : n; };

/** Regeln aus den Firmendaten mit Standardwerten. */
export function praemienRegeln(betrieb = {}) {
  const r = betrieb.praemien || {};
  const s = PRAEMIEN_STANDARD;
  return {
    aktiv: !!r.aktiv,
    nachtragProzent: Math.max(0, Math.min(50, zahl(r.nachtragProzent, s.nachtragProzent))),
    bewertungEuro: Math.max(0, Math.min(1000, zahl(r.bewertungEuro, s.bewertungEuro))),
    bewertungMin: Math.max(1, Math.min(5, zahl(r.bewertungMin, s.bewertungMin))),
    budgetEuroJeStunde: Math.max(0, Math.min(200, zahl(r.budgetEuroJeStunde, s.budgetEuroJeStunde))),
    deckel: Math.max(0, zahl(r.deckel, s.deckel)),
  };
}

/** Prämienregeln aus einem Formular prüfen. */
export function praemienAusEingabe(d = {}) {
  const r = praemienRegeln({ praemien: { ...d, aktiv: d.aktiv === true || d.aktiv === 'on' || d.aktiv === 'true' } });
  return r;
}

/**
 * Prämien eines Monats (JJJJ-MM).
 * zeiten: Team-Zeiten (mitarbeiterId, projektId, dauerMinuten), termine: Plantafel-Termine (für projektMonteure)
 * → { monat, mitarbeiter: [{ id, name, posten: [{ art, text, betrag, projektId }], summe, gedeckelt }], summe }
 */
export function praemienMonat({ projekte = [], zeiten = [], termine = [], mitarbeiter = [], regeln, monat }) {
  const r = regeln || PRAEMIEN_STANDARD;
  const name = (id) => { const m = mitarbeiter.find((x) => x.id === id); return m?.name || [m?.vorname, m?.nachname].filter(Boolean).join(' ') || 'Unbekannt'; };
  const je = new Map();
  const add = (id, posten) => {
    if (!id || !(posten.betrag > 0)) return;
    if (!je.has(id)) je.set(id, []);
    je.get(id).push({ ...posten, betrag: cent(posten.betrag) });
  };
  const titel = (p) => p.titel || p.ergebnis?.betreff || 'Auftrag';
  for (const p of projekte) {
    if (!p || p._geloescht) continue;
    // Zusatzarbeiten → beauftragter Nachtrag
    if (r.nachtragProzent > 0) {
      for (const z of p.zusatzarbeiten || []) {
        if (z.status !== 'nachtrag' || !z.nachtragId || !z.mitarbeiterId) continue;
        const n = (p.nachtraege || []).find((x) => x.id === z.nachtragId);
        if (!n || n.status !== 'angenommen' || String(n.entschiedenAm || '').slice(0, 7) !== monat) continue;
        const netto = summen(n.positionen || []).netto;
        add(z.mitarbeiterId, { art: 'nachtrag', projektId: p.id, betrag: netto * r.nachtragProzent / 100, text: `${titel(p)}: Nachtrag ${n.nummer || n.lfd || ''} (${netto.toFixed(2).replace('.', ',')} € netto × ${String(r.nachtragProzent).replace('.', ',')} %)`.replace(/\s+\(/, ' (') });
      }
    }
    // Kundenbewertung
    if (r.bewertungEuro > 0 && p.umfrage?.status === 'beantwortet' && String(p.umfrage.antwortAm || '').slice(0, 7) === monat) {
      const schnitt = p.umfrage.schnitt ?? umfrageSchnitt(p.umfrage.antwort);
      if (schnitt !== null && schnitt >= r.bewertungMin) {
        for (const id of projektMonteure(p.id, { zeiten, termine })) add(id, { art: 'bewertung', projektId: p.id, betrag: r.bewertungEuro, text: `${titel(p)}: Kundenbewertung ${String(schnitt).replace('.', ',')} ★` });
      }
    }
    // Stundenbudget bei Schlussrechnung im Monat
    if (r.budgetEuroJeStunde > 0 && p.rechnung && !p.rechnung.storno && String(p.rechnung.datum || '').slice(0, 7) === monat) {
      const soll = sollStunden(p);
      const team = zeiten.filter((z) => z && !z._geloescht && z.projektId === p.id && z.mitarbeiterId);
      const minuten = team.reduce((s, z) => s + (Number(z.dauerMinuten) || 0), 0);
      const ist = minuten / 60;
      const gespart = soll - ist;
      if (soll > 0 && minuten > 0 && gespart >= 0.5) {
        const topf = gespart * r.budgetEuroJeStunde;
        const anteil = new Map();
        for (const z of team) anteil.set(z.mitarbeiterId, (anteil.get(z.mitarbeiterId) || 0) + (Number(z.dauerMinuten) || 0));
        for (const [id, min] of anteil) add(id, { art: 'budget', projektId: p.id, betrag: topf * min / minuten, text: `${titel(p)}: ${String(Math.round(gespart * 10) / 10).replace('.', ',')} Std. unter Budget (Anteil ${Math.round((min / minuten) * 100)} %)` });
      }
    }
  }
  const liste = [...je].map(([id, posten]) => {
    const roh = cent(posten.reduce((s, x) => s + x.betrag, 0));
    const summe = r.deckel > 0 ? Math.min(roh, r.deckel) : roh;
    return { id, name: name(id), posten, summe: cent(summe), gedeckelt: r.deckel > 0 && roh > r.deckel ? cent(roh - r.deckel) : 0 };
  }).sort((a, b) => b.summe - a.summe || a.name.localeCompare(b.name, 'de'));
  return { monat, mitarbeiter: liste, summe: cent(liste.reduce((s, m) => s + m.summe, 0)) };
}

/** CSV für das Lohnbüro (Semikolon, deutsches Dezimalkomma). */
export function praemienCsv(auswertung) {
  const z = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const e = (n) => cent(n).toFixed(2).replace('.', ',');
  const zeilen = [['Monat', 'Mitarbeiter', 'Art', 'Beschreibung', 'Betrag'].map(z).join(';')];
  for (const m of auswertung.mitarbeiter) {
    for (const p of m.posten) zeilen.push([auswertung.monat, m.name, PRAEMIEN_ARTEN[p.art], p.text, e(p.betrag)].map((v, i) => (i === 4 ? v : z(v))).join(';'));
    if (m.gedeckelt) zeilen.push([auswertung.monat, m.name, 'Deckel', 'Über dem Monatsdeckel', e(-m.gedeckelt)].map((v, i) => (i === 4 ? v : z(v))).join(';'));
    zeilen.push([auswertung.monat, m.name, 'Summe', '', e(m.summe)].map((v, i) => (i === 4 ? v : z(v))).join(';'));
  }
  return `\uFEFF${zeilen.join('\r\n')}\r\n`;
}
