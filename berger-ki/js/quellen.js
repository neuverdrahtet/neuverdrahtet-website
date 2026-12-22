// Anfragequellen: Woher kommt eine Anfrage (Website, Google, Empfehlung,
// Stammkunde, Bauträger …) und was wird daraus – Anfragen, Angebote,
// Aufträge, Auftragsquote und Umsatz je Quelle. Reine Logik
// (tests/quellen.test.mjs).

import { alleRechnungsbelege, summen } from './logik.js';

export const HERKUNFT = {
  website: { titel: 'Website', icon: '🌐' },
  google: { titel: 'Google (Suche / Maps)', icon: '🔎' },
  empfehlung: { titel: 'Empfehlung', icon: '🤝' },
  stammkunde: { titel: 'Stammkunde', icon: '⭐' },
  bautraeger: { titel: 'Bauträger / Architekt', icon: '🏗' },
  portal: { titel: 'Vermittlungsportal', icon: '🧩' },
  social: { titel: 'Social Media', icon: '📱' },
  werbung: { titel: 'Fahrzeug, Bauschild, Flyer', icon: '🚐' },
  sonstiges: { titel: 'Sonstiges', icon: '•' },
};
export const UNBEKANNT = 'unbekannt';
export const herkunftTitel = (id) => (id === UNBEKANNT ? 'Nicht angegeben' : HERKUNFT[id]?.titel || 'Nicht angegeben');

const istAuftrag = (p) => !!(p.angebot && (p.angebot.unterschrift || ['angenommen', 'berechnet', 'bezahlt'].includes(p.status) || p.rechnung || (p.abschlaege || []).length));
const datumVon = (p) => String(p.erstelltAm || p.angebot?.datum || p.geaendertAm || '').slice(0, 10);
const rund = (n) => Math.round(n * 100) / 100;

/** Gespeicherte Herkunft des Projekts prüfen (Formular → Feldwerte). */
export function herkunftDaten(e = {}) {
  const herkunft = HERKUNFT[e.herkunft] ? e.herkunft : '';
  return { herkunft, empfohlenVon: herkunft === 'empfehlung' ? String(e.empfohlenVon || '').trim().slice(0, 120) : '' };
}

/**
 * Herkunft eines Projekts: eingetragen, sonst Stammkunde (der Kunde hatte
 * vorher schon ein Projekt), sonst die Herkunft der ersten Anfrage des Kunden.
 */
export function herkunftVon(p, projekte = []) {
  if (HERKUNFT[p?.herkunft]) return p.herkunft;
  if (!p?.kundeId) return UNBEKANNT;
  const frueher = projekte.filter((x) => x.id !== p.id && x.kundeId === p.kundeId && !x._geloescht && datumVon(x) && datumVon(x) < datumVon(p))
    .sort((a, b) => datumVon(a).localeCompare(datumVon(b)));
  return frueher.length ? 'stammkunde' : UNBEKANNT;
}

/** Vorschlag beim Anlegen: Kunde mit früheren Projekten → Stammkunde. */
export function herkunftVorschlag({ kundeId, projekte = [] }) {
  return kundeId && projekte.some((x) => x.kundeId === kundeId && !x._geloescht) ? 'stammkunde' : '';
}

/**
 * Auswertung je Quelle für ein Jahr. Anfragen = Projekte, die im Jahr
 * angelegt wurden, plus Website-Anfragen, die ohne Projekt erledigt wurden.
 * Umsatz = Rechnungen (netto) des Jahres der Projekte dieser Quelle.
 */
export function quellenAuswertung({ projekte = [], anfragen = [], jahr }) {
  const aktiv = projekte.filter((p) => !p._geloescht);
  const zeilen = new Map();
  const z = (id) => {
    if (!zeilen.has(id)) zeilen.set(id, { id, titel: herkunftTitel(id), anfragen: 0, angebote: 0, auftraege: 0, abgelehnt: 0, umsatz: 0, auftragsvolumen: 0, empfehler: new Map() });
    return zeilen.get(id);
  };
  const quelleVon = new Map(aktiv.map((p) => [p.id, herkunftVon(p, aktiv)]));
  for (const p of aktiv) {
    if (!datumVon(p).startsWith(`${jahr}-`)) continue;
    const r = z(quelleVon.get(p.id));
    r.anfragen += 1;
    if (p.angebot) r.angebote += 1;
    if (istAuftrag(p)) {
      r.auftraege += 1;
      r.auftragsvolumen = rund(r.auftragsvolumen + summen(p.angebot.positionen || p.ergebnis?.positionen || []).netto);
    }
    if (p.status === 'abgelehnt') r.abgelehnt += 1;
    if (p.empfohlenVon) r.empfehler.set(p.empfohlenVon, (r.empfehler.get(p.empfohlenVon) || 0) + 1);
  }
  for (const a of anfragen) {
    if (a._geloescht || a.status !== 'erledigt' || a.kundeId) continue;
    if (!String(a.eingegangenAm || '').startsWith(`${jahr}-`)) continue;
    z('website').anfragen += 1;
  }
  for (const b of alleRechnungsbelege(aktiv).filter((x) => String(x.datum).startsWith(`${jahr}-`))) {
    const r = z(quelleVon.get(b.projekt.id) || UNBEKANNT);
    r.umsatz = rund(r.umsatz + b.netto);
  }
  const liste = [...zeilen.values()].map((r) => ({
    ...r,
    quote: r.anfragen ? Math.round((r.auftraege / r.anfragen) * 100) : null,
    schnitt: r.auftraege ? rund(r.auftragsvolumen / r.auftraege) : null,
    empfehler: [...r.empfehler.entries()].sort((a, b) => b[1] - a[1]).map(([name, anzahl]) => ({ name, anzahl })),
  })).sort((a, b) => (a.id === UNBEKANNT) - (b.id === UNBEKANNT) || b.umsatz - a.umsatz || b.anfragen - a.anfragen);
  const summe = liste.reduce((s, r) => ({ anfragen: s.anfragen + r.anfragen, auftraege: s.auftraege + r.auftraege, umsatz: rund(s.umsatz + r.umsatz) }), { anfragen: 0, auftraege: 0, umsatz: 0 });
  const ohne = liste.find((r) => r.id === UNBEKANNT)?.anfragen || 0;
  return { jahr, liste, summe, ohneAngabe: ohne };
}
