// Jahresrückblick für den Chef: Umsatz, Kosten, Ergebnis, Deckungsbeitrag,
// Stunden und Produktivität, Gewinnquote, beste Kunden, Auftragsarten und
// Anfragequellen – jeweils mit Vorjahr – plus 3–5 automatisch erkannte
// Auffälligkeiten. Baut auf bwa, Deckungsbeitrag, Quellen, Gewinnquote und
// Produktivität auf. Reine Logik (tests/runde19.test.mjs).
import { bwa } from './bwa.js';
import { deckungsbeitragAuswertung } from './deckungsbeitrag.js';
import { quellenAuswertung } from './quellen.js';
import { gewinnAuswertung } from './verluste.js';
import { produktivAuswertung } from './produktiv.js';

export const JR_HINWEIS = 'Rückblick aus den Daten der Berger KI Software (netto, nach Rechnungsdatum). Ohne Abschreibungen, Rückstellungen und Privatentnahmen – maßgeblich ist der Jahresabschluss des Steuerbüros. Keine Steuerberatung.';

const eur = (n) => `${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const veraendert = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null);
const pz = (x) => (x === null || x === undefined ? '–' : `${x >= 0 ? '+' : ''}${String(x).replace('.', ',')} %`);
const zahl = (x) => String(x).replace('.', ',');

function teilJahr(heute, jahr) {
  return Number(heute.slice(0, 4)) === jahr ? heute.slice(5) : '12-31';
}

/** Kennzahlen eines Jahres; bei laufendem Jahr wird das Vorjahr bis zum gleichen Tag verglichen. */
function jahresWerte(ctx, jahr, bisTag) {
  const { projekte, belege, kasse, fix, zeiten, mitarbeiter, anfragen, betrieb, kundeName } = ctx;
  const b = bwa({ projekte, belege, kasse, fix, jahr, heute: `${jahr}-${bisTag}` });
  const bis = Number(bisTag.slice(0, 2));
  const monate = b.monate.slice(0, bis);
  const umsatz = monate.reduce((n, m) => n + m.umsatz, 0);
  const kosten = monate.reduce((n, m) => n + m.kostenSumme, 0);
  const db = deckungsbeitragAuswertung(projekte, betrieb, { jahr, kundeName });
  const q = quellenAuswertung({ projekte, anfragen, jahr });
  const g = gewinnAuswertung(projekte, { jahr });
  const pr = produktivAuswertung({ zeiten, mitarbeiter, von: `${jahr}-01-01`, bis: `${jahr}-${bisTag}` });
  return {
    jahr, umsatz: Math.round(umsatz * 100) / 100, kosten: Math.round(kosten * 100) / 100, ergebnis: Math.round((umsatz - kosten) * 100) / 100,
    db, quellen: q, gewinn: g, produktiv: pr, stunden: Math.round((pr.betrieb.gesamt / 60) * 10) / 10,
  };
}

/**
 * Jahresrückblick. ctx: { projekte, belege, kasse, fix, zeiten, mitarbeiter, anfragen, betrieb, kundeName(id) }.
 */
export function jahresrueckblick(ctx, { jahr, heute }) {
  const c = { projekte: [], belege: [], kasse: [], fix: [], zeiten: [], mitarbeiter: [], anfragen: [], betrieb: {}, kundeName: (id) => id, ...ctx };
  const bisTag = teilJahr(heute, jahr);
  const akt = jahresWerte(c, jahr, bisTag);
  const vor = jahresWerte(c, jahr - 1, bisTag);
  const laufend = bisTag !== '12-31';
  const v = {
    umsatz: veraendert(akt.umsatz, vor.umsatz), ergebnis: veraendert(akt.ergebnis, vor.ergebnis), kosten: veraendert(akt.kosten, vor.kosten),
    db: veraendert(akt.db.gesamt.db, vor.db.gesamt.db), stunden: veraendert(akt.stunden, vor.stunden),
  };
  // Auffälligkeiten: größte Veränderungen nach Art, Marge, Quote, Quellen, Kunden
  const auff = [];
  const vorArt = new Map(vor.db.arten.map((a) => [a.id, a]));
  for (const a of akt.db.arten) {
    const alt = vorArt.get(a.id);
    if (alt && alt.erloes >= 1000 && a.erloes >= 1000) {
      const d = veraendert(a.erloes, alt.erloes);
      if (Math.abs(d) >= 25) auff.push({ gewicht: Math.abs(d) * Math.log10(a.erloes + alt.erloes), text: `${a.titel}: Umsatz ${pz(d)} (${eur(a.erloes)} statt ${eur(alt.erloes)})`, gut: d > 0 });
      if (a.quote !== null && alt.quote !== null && Math.abs(a.quote - alt.quote) >= 8) auff.push({ gewicht: Math.abs(a.quote - alt.quote) * 3, text: `${a.titel}: Marge ${a.quote > alt.quote ? 'gestiegen' : 'gesunken'} auf ${zahl(a.quote)} % (Vorjahr ${zahl(alt.quote)} %)`, gut: a.quote > alt.quote });
    } else if (!alt && a.erloes >= 3000) auff.push({ gewicht: 40, text: `Neu: ${a.titel} mit ${eur(a.erloes)} Umsatz`, gut: true });
  }
  const gq = akt.gewinn.gesamt?.quote ?? null;
  const gqv = vor.gewinn.gesamt?.quote ?? null;
  if (gq !== null && gqv !== null && Math.abs(gq - gqv) >= 8) auff.push({ gewicht: Math.abs(gq - gqv) * 3, text: `Gewinnquote der Angebote ${gq > gqv ? 'gestiegen' : 'gesunken'}: ${gq} % (Vorjahr ${gqv} %)`, gut: gq > gqv });
  const pq = akt.produktiv.betrieb.quote;
  const pqv = vor.produktiv.betrieb.quote;
  if (pq !== null && pqv !== null && Math.abs(pq - pqv) >= 5) auff.push({ gewicht: Math.abs(pq - pqv) * 4, text: `Produktive Stunden ${pq > pqv ? 'gestiegen' : 'gesunken'}: ${pq} % (Vorjahr ${pqv} %)`, gut: pq > pqv });
  const topQ = akt.quellen.liste.find((r) => r.umsatz > 0 && r.id !== 'unbekannt');
  if (topQ) auff.push({ gewicht: 20, text: `Stärkste Anfragequelle: ${topQ.titel} (${topQ.auftraege} Aufträge, ${eur(topQ.umsatz)})`, gut: true });
  const k1 = akt.db.kunden[0];
  if (k1 && akt.db.gesamt.erloes > 0 && k1.erloes / akt.db.gesamt.erloes >= 0.25) auff.push({ gewicht: 45, text: `Abhängigkeit: ${k1.titel} bringt ${Math.round((k1.erloes / akt.db.gesamt.erloes) * 100)} % des Umsatzes`, gut: false });
  const rot = akt.db.auftraege.filter((x) => x.ampel === 'rot').length;
  if (rot >= 2) auff.push({ gewicht: 30 + rot, text: `${rot} Aufträge mit schwacher Marge (rot) – Nachkalkulation ansehen`, gut: false });
  if (v.umsatz !== null && Math.abs(v.umsatz) >= 10) auff.push({ gewicht: Math.abs(v.umsatz) * 2, text: `Umsatz gesamt ${pz(v.umsatz)} zum Vorjahr${laufend ? ' (gleicher Zeitraum)' : ''}`, gut: v.umsatz > 0 });
  const auffaelligkeiten = auff.sort((a, b) => b.gewicht - a.gewicht).slice(0, 5).map(({ text, gut }) => ({ text, gut }));
  const zeitraum = laufend ? `01.01.–${bisTag.split('-').reverse().join('.')}.` : 'Gesamtjahr';
  const abschnitte = [
    { titel: `Das Jahr in Zahlen (${zeitraum})`, kopf: ['', String(jahr), String(jahr - 1), 'Veränderung'], zeilen: [
      ['Umsatz netto', eur(akt.umsatz), eur(vor.umsatz), pz(v.umsatz)],
      ['Kosten (Eingangsrechnungen, Kasse, Fixkosten)', eur(akt.kosten), eur(vor.kosten), pz(v.kosten)],
      ['Ergebnis vor Steuern', eur(akt.ergebnis), eur(vor.ergebnis), pz(v.ergebnis)],
      ['Deckungsbeitrag abgerechneter Aufträge', `${eur(akt.db.gesamt.db)}${akt.db.gesamt.quote !== null ? ` (${zahl(akt.db.gesamt.quote)} %)` : ''}`, `${eur(vor.db.gesamt.db)}${vor.db.gesamt.quote !== null ? ` (${zahl(vor.db.gesamt.quote)} %)` : ''}`, pz(v.db)],
      ['Abgerechnete Aufträge', String(akt.db.gesamt.anzahl), String(vor.db.gesamt.anzahl), pz(veraendert(akt.db.gesamt.anzahl, vor.db.gesamt.anzahl))],
      ['Erfasste Stunden', zahl(akt.stunden), zahl(vor.stunden), pz(v.stunden)],
      ['davon produktiv', akt.produktiv.betrieb.quote === null ? '–' : `${akt.produktiv.betrieb.quote} %`, vor.produktiv.betrieb.quote === null ? '–' : `${vor.produktiv.betrieb.quote} %`, ''],
      ['Gewinnquote Angebote', gq === null ? '–' : `${gq} %`, gqv === null ? '–' : `${gqv} %`, ''],
      ['Anfragen', String(akt.quellen.summe.anfragen), String(vor.quellen.summe.anfragen), pz(veraendert(akt.quellen.summe.anfragen, vor.quellen.summe.anfragen))],
    ] },
    { titel: 'Auffälligkeiten', kopf: ['', 'Was auffällt'], zeilen: auffaelligkeiten.map((a) => [a.gut ? '▲' : '▼', a.text]) },
    { titel: 'Beste Kunden (Deckungsbeitrag)', kopf: ['Kunde', 'Aufträge', 'Umsatz', 'DB', 'Marge'], zeilen: akt.db.kunden.slice(0, 10).map((k) => [k.titel, String(k.anzahl), eur(k.erloes), eur(k.db), k.quote === null ? '–' : `${zahl(k.quote)} %`]) },
    { titel: 'Auftragsarten', kopf: ['Art', 'Aufträge', 'Umsatz', 'Vorjahr', 'Marge'], zeilen: akt.db.arten.map((a) => [a.titel, String(a.anzahl), eur(a.erloes), eur(vorArt.get(a.id)?.erloes || 0), a.quote === null ? '–' : `${zahl(a.quote)} %`]) },
    { titel: 'Anfragequellen', kopf: ['Quelle', 'Anfragen', 'Aufträge', 'Quote', 'Umsatz'], zeilen: akt.quellen.liste.filter((r) => r.anfragen || r.umsatz).map((r) => [r.titel, String(r.anfragen), String(r.auftraege), r.quote === null ? '–' : `${r.quote} %`, eur(r.umsatz)]) },
    { titel: 'Team', kopf: ['Mitarbeiter', 'Stunden', 'produktiv'], zeilen: akt.produktiv.personen.map((m) => [m.name, zahl(Math.round((m.gesamt / 60) * 10) / 10), m.quote === null ? '–' : `${m.quote} %`]) },
  ];
  return { jahr, laufend, zeitraum, akt, vor, veraenderung: v, auffaelligkeiten, abschnitte };
}
