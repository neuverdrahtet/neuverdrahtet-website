// Ausgangsrechnungen: alle Rechnungen, Abschläge, Gutschriften und Stornos
// über alle Projekte – mit Stand, Filter und Summen. Reine Logik
// (tests/rechnungsliste.test.mjs); die Belege kommen aus projektBelege().
import { projektBelege, offenePosten } from './logik.js';

export const RE_FILTER = { offen: 'Offen', ueberfaellig: 'Überfällig', bezahlt: 'Bezahlt', alle: 'Alle' };
const RECHNUNGSARTEN = ['rechnung', 'abschlag', 'gutschrift', 'storno'];
const rund = (n) => Math.round(n * 100) / 100;

/** offen | teilbezahlt | ueberfaellig | bezahlt | storniert | gutschrift | storno */
export function rechnungStand(b) {
  if (b.typ === 'gutschrift' || b.typ === 'storno') return b.typ;
  if (b.storniert) return 'storniert';
  if (b.bezahlt) return 'bezahlt';
  if (b.ueberfaellig) return 'ueberfaellig';
  return (b.beleg?.teilzahlungen || []).length ? 'teilbezahlt' : 'offen';
}

/**
 * { zeilen, summen, jahre }. filter: { stand: offen|ueberfaellig|bezahlt|alle,
 * jahr: '' oder 'JJJJ', suche }. Offener Betrag je Rechnung berücksichtigt
 * Abschläge und Gutschriften (wie offene Posten/Mahnwesen).
 */
export function ausgangsrechnungen(projekte = [], kunden = [], { betrieb = {}, heute, stand = 'offen', jahr = '', suche = '' } = {}) {
  const aktiv = projekte.filter((p) => !p._geloescht);
  const kName = Object.fromEntries(kunden.map((k) => [k.id, [k.firma, [k.vorname, k.nachname].filter(Boolean).join(' ')].filter(Boolean).join(' – ')]));
  const offenBetrag = new Map(offenePosten(aktiv, heute).map((o) => [`${o.projekt.id}|${o.beleg.nummer}`, o]));
  const alle = projektBelege(aktiv, betrieb, heute).belege
    .filter((b) => RECHNUNGSARTEN.includes(b.typ) && b.nummer)
    .map((b) => {
      const st = rechnungStand(b);
      const op = offenBetrag.get(`${b.projekt.id}|${b.nummer}`);
      return {
        ...b, stand: st, kunde: kName[b.projekt.kundeId] || '',
        offen: ['offen', 'teilbezahlt', 'ueberfaellig'].includes(st) ? (op ? op.betrag : b.betrag) : 0,
        faelligAm: b.beleg.faelligAm || '', bezahltAm: st === 'bezahlt' ? b.beleg.bezahltAm || '' : '',
        tageUeber: op?.ueberfaellig || 0, mahnstufe: op?.mahnstufe || 0,
      };
    });
  const jahre = [...new Set(alle.map((z) => String(z.datum || '').slice(0, 4)).filter(Boolean))].sort().reverse();
  const s = String(suche || '').toLowerCase().trim();
  const zeilen = alle
    .filter((z) => !jahr || String(z.datum || '').startsWith(jahr))
    .filter((z) => stand === 'alle' || (stand === 'offen' ? ['offen', 'teilbezahlt', 'ueberfaellig'].includes(z.stand) : z.stand === stand))
    .filter((z) => !s || `${z.nummer} ${z.kunde} ${z.projekt.titel || ''} ${z.projekt.ort || ''}`.toLowerCase().includes(s))
    .sort((a, b) => (stand === 'offen' || stand === 'ueberfaellig' ? b.tageUeber - a.tageUeber || String(a.faelligAm).localeCompare(String(b.faelligAm)) : 0)
      || String(b.datum || '').localeCompare(String(a.datum || '')) || String(b.nummer).localeCompare(String(a.nummer)));
  // Summen über alle Belege des Jahres (unabhängig vom Stand-Filter)
  const imJahr = alle.filter((z) => !jahr || String(z.datum || '').startsWith(jahr));
  const summe = (f) => rund(imJahr.filter(f).reduce((n, z) => n + (z.offen || 0), 0));
  const summen = {
    offen: summe((z) => ['offen', 'teilbezahlt', 'ueberfaellig'].includes(z.stand)),
    ueberfaellig: summe((z) => z.stand === 'ueberfaellig'),
    bezahlt: rund(imJahr.filter((z) => z.stand === 'bezahlt').reduce((n, z) => n + z.betrag, 0)),
    anzahl: { offen: imJahr.filter((z) => ['offen', 'teilbezahlt', 'ueberfaellig'].includes(z.stand)).length, ueberfaellig: imJahr.filter((z) => z.stand === 'ueberfaellig').length, bezahlt: imJahr.filter((z) => z.stand === 'bezahlt').length, alle: imJahr.length },
  };
  return { zeilen, summen, jahre };
}

/** CSV (Semikolon, deutsches Zahlenformat) für Steuerberater/Excel. */
export function rechnungenCsv(zeilen) {
  const zahl = (n) => (Number(n) || 0).toFixed(2).replace('.', ',');
  const feld = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const STAND = { offen: 'offen', teilbezahlt: 'teilbezahlt', ueberfaellig: 'überfällig', bezahlt: 'bezahlt', storniert: 'storniert', gutschrift: 'Gutschrift', storno: 'Storno' };
  const ART = { rechnung: 'Rechnung', abschlag: 'Abschlagsrechnung', gutschrift: 'Gutschrift', storno: 'Stornorechnung' };
  const kopf = ['Nummer', 'Art', 'Datum', 'Fällig', 'Kunde', 'Projekt', 'Betrag', 'Offen', 'Stand', 'Bezahlt am'];
  return [kopf.join(';'), ...zeilen.map((z) => [feld(z.nummer), ART[z.typ], z.datum || '', z.faelligAm, feld(z.kunde), feld(z.projekt.titel || ''), zahl(z.betrag), zahl(z.offen), STAND[z.stand], z.bezahltAm].join(';'))].join('\r\n');
}
