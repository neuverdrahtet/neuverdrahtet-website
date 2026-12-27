// Kabeltrommeln, Paletten und Gitterboxen mit Pfand je Großhändler: wo sie
// gerade sind (Lager, Fahrzeug, Baustelle), seit wann, wie viel Pfand
// gebunden ist, Erinnerung an die Rückgabe und Abgleich mit der Gutschrift.
// Daten am Lieferanten: l.pfand = [{ id, art, nummer, betrag, erhaltenAm,
// ort, projektId, projektName, zurueckAm, gutschriftAm, gutschriftBetrag }].
// Reine Logik (tests/runde19.test.mjs).
export const PFAND_ARTEN = {
  trommel: { titel: 'Kabeltrommel', icon: '🧵', betrag: 0 },
  palette: { titel: 'Palette', icon: '🪵', betrag: 0 },
  gitterbox: { titel: 'Gitterbox', icon: '🧺', betrag: 0 },
  sonstiges: { titel: 'Sonstiges', icon: '📦', betrag: 0 },
};
export const PFAND_ORTE = { lager: 'Lager', fahrzeug: 'Fahrzeug', baustelle: 'Baustelle' };
export const PFAND_ERINNERN_TAGE = 60;
export const MAX_PFAND = 300;

const datum = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? s : '');
const txt = (s, n = 80) => String(s ?? '').trim().slice(0, n);
const rund = (n) => Math.round(n * 100) / 100;
const tage = (von, bis) => Math.round((Date.parse(`${bis}T12:00:00Z`) - Date.parse(`${von}T12:00:00Z`)) / 864e5);

/** Formular → Pfand-Eintrag (wirft bei Fehlern). */
export function pfandAusEingabe(d = {}, { id, alt = {}, heute } = {}) {
  const art = PFAND_ARTEN[d.art] ? d.art : 'trommel';
  const betrag = Number(String(d.betrag ?? '').replace(',', '.'));
  if (!(betrag >= 0 && betrag <= 5000)) throw new Error('Pfandbetrag zwischen 0 und 5.000 €.');
  const erhaltenAm = datum(d.erhaltenAm) || alt.erhaltenAm || heute;
  const zurueckAm = datum(d.zurueckAm);
  if (zurueckAm && zurueckAm < erhaltenAm) throw new Error('Rückgabe liegt vor dem Erhalt.');
  const gutschriftAm = datum(d.gutschriftAm);
  const gb = d.gutschriftBetrag === '' || d.gutschriftBetrag == null ? null : Number(String(d.gutschriftBetrag).replace(',', '.'));
  if (gb !== null && !(gb >= 0)) throw new Error('Gutschrift bitte als Betrag.');
  return {
    ...alt, id: alt.id || id, art, nummer: txt(d.nummer, 40), betrag: rund(betrag), erhaltenAm,
    ort: PFAND_ORTE[d.ort] ? d.ort : 'lager', projektId: txt(d.projektId, 60), projektName: txt(d.projektName, 120), notiz: txt(d.notiz, 200),
    zurueckAm, gutschriftAm, gutschriftBetrag: gb === null ? null : rund(gb),
  };
}

/** Status eines Eintrags: unterwegs | zurueck (Gutschrift fehlt) | erledigt. */
export function pfandStatus(e, heute, { erinnern = PFAND_ERINNERN_TAGE } = {}) {
  if (e.zurueckAm && (e.gutschriftAm || e.gutschriftBetrag !== null && e.gutschriftBetrag !== undefined)) {
    const differenz = e.gutschriftBetrag === null || e.gutschriftBetrag === undefined ? 0 : rund(e.betrag - e.gutschriftBetrag);
    return { status: 'erledigt', differenz };
  }
  if (e.zurueckAm) return { status: 'zurueck', seit: tage(e.zurueckAm, heute), gutschriftFehlt: tage(e.zurueckAm, heute) > 30 };
  const t = tage(e.erhaltenAm, heute);
  return { status: 'unterwegs', seit: t, erinnern: t >= erinnern };
}

/** Übersicht über alle Lieferanten. */
export function pfandUebersicht(lieferanten = [], heute, opt = {}) {
  const zeilen = [];
  for (const l of lieferanten) {
    if (l._geloescht) continue;
    for (const e of l.pfand || []) zeilen.push({ l, e, ...pfandStatus(e, heute, opt) });
  }
  const rang = { unterwegs: 0, zurueck: 1, erledigt: 2 };
  zeilen.sort((a, b) => rang[a.status] - rang[b.status] || (b.seit || 0) - (a.seit || 0));
  const gebunden = rund(zeilen.filter((z) => z.status !== 'erledigt').reduce((n, z) => n + z.e.betrag, 0));
  const jeLieferant = new Map();
  for (const z of zeilen.filter((x) => x.status !== 'erledigt')) {
    const k = jeLieferant.get(z.l.id) || { lieferant: z.l, betrag: 0, anzahl: 0 };
    k.betrag = rund(k.betrag + z.e.betrag); k.anzahl += 1; jeLieferant.set(z.l.id, k);
  }
  return {
    zeilen, gebunden,
    jeLieferant: [...jeLieferant.values()].sort((a, b) => b.betrag - a.betrag),
    zurueckgeben: zeilen.filter((z) => z.status === 'unterwegs' && z.erinnern),
    gutschriftFehlt: zeilen.filter((z) => z.status === 'zurueck' && z.gutschriftFehlt),
    differenzen: zeilen.filter((z) => z.status === 'erledigt' && z.differenz > 0),
  };
}

/** Eintrag in der Liste des Lieferanten ersetzen oder anfügen. */
export function pfandSpeichern(l, e) {
  const liste = (l.pfand || []).filter((x) => x.id !== e.id);
  if (liste.length >= MAX_PFAND) throw new Error(`Höchstens ${MAX_PFAND} Einträge je Großhändler – erledigte bitte löschen.`);
  return { ...l, pfand: [...liste, e] };
}
export const pfandLoeschen = (l, id) => ({ ...l, pfand: (l.pfand || []).filter((x) => x.id !== id) });

/** Mehrere als zurückgegeben buchen (Rückgabeschein). */
export function pfandZurueck(l, ids, { am }) {
  const s = new Set(ids);
  return { ...l, pfand: (l.pfand || []).map((x) => (s.has(x.id) && !x.zurueckAm ? { ...x, zurueckAm: am, ort: 'lager' } : x)) };
}
