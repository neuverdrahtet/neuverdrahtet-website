// Preisalarm: Nach einem Preislisten-/Datanorm-Import mit höheren EK-Preisen
// zeigt die App offene und angenommene, noch nicht bestellte Angebote, deren
// Marge schrumpft. Reine Logik (tests/runde9.test.mjs).

export const ALARM_STATUS = ['kalkuliert', 'versendet', 'angenommen'];

const r2 = (n) => Math.round(n * 100) / 100;

/**
 * Projekte mit gestiegenem EK. ekNeu(pos) liefert den aktuellen EK je Einheit
 * (oder null, wenn unbekannt). bestellungen: Projekte mit Bestellung zählen
 * nicht mehr (Material ist eingekauft). schwelle: Mehrkosten ab … €.
 * Liefert [{ projekt, positionen: [{ bezeichnung, menge, ekAlt, ekNeu, mehr }], mehr, margeAlt, margeNeu, netto }].
 */
export function preisalarm(projekte = [], { ekNeu, bestellungen = [], schwelle = 5 } = {}) {
  const bestellt = new Set(bestellungen.filter((b) => !b._geloescht && b.status !== 'storniert' && b.projektId).map((b) => b.projektId));
  const out = [];
  for (const p of projekte) {
    if (p._geloescht || !ALARM_STATUS.includes(p.status) || bestellt.has(p.id)) continue;
    const pos = (p.ergebnis?.positionen || []).filter((x) => x.art === 'material' && Number(x.ek) > 0 && !x.alternativ && !x.bedarf);
    const liste = [];
    for (const x of pos) {
      const neu = ekNeu(x);
      if (!(neu > 0)) continue;
      const menge = Number(x.menge) || 0;
      const mehr = r2((neu - Number(x.ek)) * menge);
      if (mehr > 0.004) liste.push({ bezeichnung: x.bezeichnung, menge, ekAlt: Number(x.ek), ekNeu: neu, mehr, artikelnummer: x.artikelnummer || '' });
    }
    const mehr = r2(liste.reduce((s, x) => s + x.mehr, 0));
    if (!liste.length || mehr < schwelle) continue;
    const netto = r2(pos.reduce((s, x) => s + (Number(x.einzelpreis) || 0) * (Number(x.menge) || 0), 0));
    const ekSumme = r2(pos.reduce((s, x) => s + Number(x.ek) * (Number(x.menge) || 0), 0));
    out.push({
      projekt: p, positionen: liste.sort((a, b) => b.mehr - a.mehr), mehr,
      margeAlt: netto ? r2(((netto - ekSumme) / netto) * 100) : 0,
      margeNeu: netto ? r2(((netto - ekSumme - mehr) / netto) * 100) : 0,
      netto,
    });
  }
  return out.sort((a, b) => b.mehr - a.mehr);
}

/**
 * Neuer EK je Position: zuerst eigener Artikel (artikelId → preise.ek), dann
 * Großhandelskatalog über Artikelnummer (+ Lieferant).
 */
export function ekQuelle({ artikel = [], katalogEk = () => null } = {}) {
  const map = Object.fromEntries(artikel.filter((a) => !a._geloescht && Number(a.ek) > 0).map((a) => [a.id, Number(a.ek)]));
  return (pos) => {
    if (pos.artikelId && map[pos.artikelId]) return map[pos.artikelId];
    if (pos.artikelnummer) return katalogEk(pos) ?? null;
    return null;
  };
}

/** Kurztext für Startseite/Toast. */
export function alarmText(liste) {
  if (!liste.length) return '';
  const mehr = r2(liste.reduce((s, x) => s + x.mehr, 0));
  return `${liste.length} ${liste.length === 1 ? 'Angebot' : 'Angebote'} mit gestiegenem Einkauf (+${mehr.toFixed(2).replace('.', ',')} €)`;
}
