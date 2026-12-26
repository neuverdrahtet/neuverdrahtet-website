// Retouren an den Großhändler: Rückgabe mit erwarteter Gutschrift verfolgen.
// Gespeichert in der Sammlung „bestellungen“ mit retoure: true (keine neue
// Sammlung). Nach 14 Tagen ohne Gutschrift erinnert die Startseite.

export const RETOURE_GRUENDE = [['falsch', 'Falsch geliefert'], ['defekt', 'Defekt'], ['zuviel', 'Zu viel bestellt / Rest'], ['lagerhueter', 'Lagerhüter'], ['sonstiges', 'Sonstiges']];
export const RETOURE_FRIST = 14;

const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;
const txt = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const istDatum = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const zahl = (v) => { if (typeof v === 'number') return v; const s = String(v ?? '').trim().replace(/\s|€/g, ''); return Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); };
const plusTage = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const norm = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/\b(gmbh|co|kg|ag|e\.?k\.?|ohg|und|&)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

export const istRetoure = (b) => !!b?.retoure;
export const ohneRetouren = (liste = []) => liste.filter((b) => !b?.retoure);
export const nurRetouren = (liste = []) => liste.filter((b) => b?.retoure && !b._geloescht);

export function neueRetoure({ id, lieferant, positionen = [], grund = 'sonstiges', datum, bestellungId = '', projektId = '', notiz = '', artikelId = '' } = {}) {
  const l = txt(lieferant, 120);
  if (!l) throw new Error('An welchen Lieferanten geht die Retoure?');
  if (!istDatum(datum)) throw new Error('Bitte das Datum angeben.');
  const pos = [];
  for (const p of positionen) {
    const t = txt(p.text, 200);
    if (!t) continue;
    const menge = zahl(p.menge);
    const betrag = rund(zahl(p.betrag));
    if (!(menge > 0)) throw new Error(`Menge für „${t}“ fehlt.`);
    if (!(betrag >= 0)) throw new Error(`Betrag für „${t}“ bitte als Zahl.`);
    pos.push({ text: t, menge, einheit: txt(p.einheit, 20) || 'Stk.', betrag });
  }
  if (!pos.length) throw new Error('Bitte mindestens einen Artikel angeben.');
  return {
    id: String(id), retoure: true, lieferant: l, positionen: pos, betrag: rund(pos.reduce((s, p) => s + p.betrag, 0)),
    grund: RETOURE_GRUENDE.some(([k]) => k === grund) ? grund : 'sonstiges', datum, erwartetBis: plusTage(datum, RETOURE_FRIST),
    bestellungId: txt(bestellungId, 64), projektId: txt(projektId, 64), artikelId: txt(artikelId, 64), notiz: txt(notiz, 500), gutschrift: null, erstelltAm: new Date().toISOString(),
  };
}

export function retoureStatus(r, heute) {
  if (r.gutschrift) return 'gutgeschrieben';
  if (r.abgeschrieben) return 'abgeschrieben';
  return heute > r.erwartetBis ? 'ueberfaellig' : 'offen';
}
export const RETOURE_STATUS_NAME = { offen: 'Gutschrift erwartet', ueberfaellig: 'Gutschrift überfällig', gutgeschrieben: 'gutgeschrieben', abgeschrieben: 'ausgebucht' };

export function retoureGutschrift(r, { datum, betrag, belegId = '', nummer = '' } = {}) {
  if (!istDatum(datum)) throw new Error('Bitte das Datum der Gutschrift angeben.');
  const b = rund(zahl(betrag));
  if (!(b > 0)) throw new Error('Bitte den Betrag der Gutschrift angeben.');
  return { ...r, gutschrift: { datum, betrag: b, belegId: txt(belegId, 64), nummer: txt(nummer, 60), differenz: rund(b - r.betrag) } };
}

export function retoureAusbuchen(r, grund) {
  const g = txt(grund, 200);
  if (g.length < 3) throw new Error('Bitte kurz den Grund angeben.');
  return { ...r, abgeschrieben: { grund: g, am: new Date().toISOString().slice(0, 10) } };
}

/** Offene Retoure, zu der eine erfasste Eingangsrechnung/Gutschrift passt. */
export function retoureFuerBeleg(beleg, retouren = []) {
  if (!beleg?.lieferant) return null;
  const l = norm(beleg.lieferant);
  const istGutschrift = /gutschrift|retoure|r(ü|ue)cknahme|credit/i.test(`${beleg.rechnungsnummer || ''} ${beleg.notiz || ''} ${beleg.kommission || ''}`);
  const passend = retouren.filter((r) => !r.gutschrift && !r.abgeschrieben && !r._geloescht && l && (norm(r.lieferant).includes(l) || l.includes(norm(r.lieferant))));
  if (!passend.length) return null;
  const netto = Number(beleg.netto) || 0;
  const betragPasst = (r) => r.betrag > 0 && Math.abs(netto - r.betrag) <= Math.max(1, r.betrag * 0.05);
  return passend.find(betragPasst) || (istGutschrift ? passend.sort((a, b) => a.datum.localeCompare(b.datum))[0] : null);
}

export function retourenUebersicht(liste = [], heute) {
  const r = nurRetouren(liste);
  const offen = r.filter((x) => ['offen', 'ueberfaellig'].includes(retoureStatus(x, heute)));
  const ueber = offen.filter((x) => retoureStatus(x, heute) === 'ueberfaellig');
  return { offen: offen.length, ueberfaellig: ueber.length, summeOffen: rund(offen.reduce((s, x) => s + x.betrag, 0)), liste: ueber };
}
