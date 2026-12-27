// Zahlungsmoral je Kunde: wie schnell zahlt ein Kunde, wie oft musste
// gemahnt werden, was ist gerade überfällig? Ampel in der Kundenakte, Warnung
// beim neuen Angebot mit Vorschlag Anzahlung/Vorkasse, Liste der schlechtesten
// Zahler. Reine Logik (tests/runde16.test.mjs).

import { belegBetraege, teilzahlungsSumme, gutschriftSumme } from './logik.js';

export const MORAL_AMPEL = {
  gruen: { name: 'zahlt zuverlässig', icon: '🟢' },
  gelb: { name: 'zahlt oft spät', icon: '🟡' },
  rot: { name: 'schlechte Zahlungsmoral', icon: '🔴' },
  neu: { name: 'noch keine Erfahrung', icon: '⚪' },
};

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const tage = (von, bis) => Math.round((Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${von}T00:00:00Z`)) / 86400000);
const ok = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));

/** Alle gültigen Rechnungen (Abschläge + Schlussrechnung) eines Projekts. */
function rechnungenVon(p) {
  const liste = [];
  for (const a of p.abschlaege || []) if (!a.storno) liste.push({ beleg: a, projekt: p });
  if (p.rechnung) liste.push({ beleg: p.rechnung, projekt: p, schluss: true });
  return liste;
}

/** Zahlungsdatum eines Belegs ('' = offen). */
export function bezahltAm(beleg, projekt) {
  if (beleg.bezahltAm) return beleg.bezahltAm;
  if (beleg.zahlung?.datum) return beleg.zahlung.datum;
  if (beleg === projekt?.rechnung && projekt.status === 'bezahlt') return (beleg.teilzahlungen || []).at(-1)?.datum || '';
  return '';
}

/**
 * Zahlungsmoral eines Kunden aus seinen Projekten.
 * { anzahl, bezahlt, schnittTage, verspaetungTage, puenktlich (%), mahnungen,
 *   gemahnt (Rechnungen mit Mahnung), hoechsteStufe, offen, offenBetrag,
 *   ueberfaellig, ueberfaelligBetrag, maxUeberfaellig, ampel, gruende[] }
 */
export function zahlungsmoral(projekte = [], { heute } = {}) {
  const r = { anzahl: 0, bezahlt: 0, schnittTage: 0, verspaetungTage: 0, puenktlich: 0, mahnungen: 0, gemahnt: 0, hoechsteStufe: 0, offen: 0, offenBetrag: 0, ueberfaellig: 0, ueberfaelligBetrag: 0, maxUeberfaellig: 0, ampel: 'neu', gruende: [] };
  let summeTage = 0, summeVerspaetung = 0, puenktlich = 0;
  for (const p of projekte) {
    if (p._geloescht) continue;
    for (const { beleg } of rechnungenVon(p)) {
      if (!ok(beleg.datum)) continue;
      r.anzahl++;
      const m = (beleg.mahnungen || []).length;
      r.mahnungen += m;
      if (m) r.gemahnt++;
      r.hoechsteStufe = Math.max(r.hoechsteStufe, ...(beleg.mahnungen || []).map((x) => Number(x.stufe) || 0));
      const am = bezahltAm(beleg, p);
      if (am) {
        r.bezahlt++;
        summeTage += Math.max(0, tage(beleg.datum, am));
        const spaet = ok(beleg.faelligAm) ? Math.max(0, tage(beleg.faelligAm, am)) : 0;
        summeVerspaetung += spaet;
        if (spaet <= 3) puenktlich++;
        continue;
      }
      const betrag = cent(belegBetraege(beleg).zahlbetrag - gutschriftSumme(p, beleg.nummer) - teilzahlungsSumme(beleg));
      if (betrag <= 0) continue;
      r.offen++;
      r.offenBetrag = cent(r.offenBetrag + betrag);
      if (heute && ok(beleg.faelligAm) && beleg.faelligAm < heute) {
        const t = tage(beleg.faelligAm, heute);
        r.ueberfaellig++;
        r.ueberfaelligBetrag = cent(r.ueberfaelligBetrag + betrag);
        r.maxUeberfaellig = Math.max(r.maxUeberfaellig, t);
      }
    }
  }
  if (r.bezahlt) {
    r.schnittTage = Math.round(summeTage / r.bezahlt);
    r.verspaetungTage = Math.round(summeVerspaetung / r.bezahlt);
    r.puenktlich = Math.round((puenktlich / r.bezahlt) * 100);
  }
  // Ampel
  const g = r.gruende;
  if (r.maxUeberfaellig > 30) g.push(`seit ${r.maxUeberfaellig} Tagen überfällig`);
  if (r.hoechsteStufe >= 2) g.push(`${r.hoechsteStufe}. Mahnstufe erreicht`);
  if (r.bezahlt && r.verspaetungTage > 21) g.push(`zahlt im Schnitt ${r.verspaetungTage} Tage zu spät`);
  if (g.length) r.ampel = 'rot';
  else {
    if (r.ueberfaellig) g.push(`${r.ueberfaellig} Rechnung${r.ueberfaellig === 1 ? '' : 'en'} überfällig`);
    if (r.gemahnt) g.push(`${r.gemahnt}× gemahnt`);
    if (r.bezahlt && r.verspaetungTage > 7) g.push(`zahlt im Schnitt ${r.verspaetungTage} Tage zu spät`);
    if (g.length) r.ampel = 'gelb';
    else if (r.bezahlt) { r.ampel = 'gruen'; g.push(`zahlt im Schnitt nach ${r.schnittTage} Tagen`); }
  }
  return r;
}

/** Zahlungsmoral eines Kunden (Projekte über kundeId). */
export const kundenMoral = (kundeId, projekte = [], opt = {}) => zahlungsmoral((projekte || []).filter((p) => p.kundeId === kundeId), opt);

/** Liste aller Kunden mit Erfahrung, schlechteste zuerst. */
export function zahlungsmoralListe(kunden = [], projekte = [], { heute } = {}) {
  const nachKunde = new Map();
  for (const p of projekte || []) if (p.kundeId && !p._geloescht) (nachKunde.get(p.kundeId) || nachKunde.set(p.kundeId, []).get(p.kundeId)).push(p);
  const rang = { rot: 0, gelb: 1, gruen: 2, neu: 3 };
  return (kunden || []).filter((k) => !k._geloescht && nachKunde.has(k.id))
    .map((k) => ({ kunde: k, moral: zahlungsmoral(nachKunde.get(k.id), { heute }) }))
    .filter((x) => x.moral.anzahl)
    .sort((a, b) => rang[a.moral.ampel] - rang[b.moral.ampel] || b.moral.ueberfaelligBetrag - a.moral.ueberfaelligBetrag || b.moral.verspaetungTage - a.moral.verspaetungTage);
}

/** Vorschlag beim neuen Angebot: null (alles gut) oder { prozent, text }. */
export function anzahlungVorschlag(moral) {
  if (!moral || moral.ampel === 'gruen' || moral.ampel === 'neu') return null;
  if (moral.ampel === 'rot') return { prozent: 50, vorkasse: moral.ueberfaelligBetrag > 0, text: `Achtung: ${moral.gruende.join(', ')}. Vorschlag: ${moral.ueberfaelligBetrag > 0 ? 'erst nach Ausgleich der offenen Rechnungen arbeiten oder Vorkasse' : '50 % Anzahlung bei Auftrag'}.` };
  return { prozent: 30, vorkasse: false, text: `Hinweis: ${moral.gruende.join(', ')}. Vorschlag: 30 % Anzahlung bei Auftrag und kurzes Zahlungsziel.` };
}
