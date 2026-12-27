// Kontoauszug je Kunde: alle Rechnungen, Abschläge, Storno-/Gutschriften und
// Zahlungen mit laufendem Saldo, dazu Saldenbestätigung zum Stichtag
// (z. B. für Hausverwaltungen und Generalunternehmer). Beträge brutto bzw.
// Zahlbetrag. Reine Logik (tests/runde17.test.mjs).

import { alleRechnungsbelege, belegBetraege } from './logik.js';
import { bezahltAm } from './zahlungsmoral.js';

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const ART = { rechnung: 'Rechnung', abschlag: 'Abschlagsrechnung', storno: 'Storno/Gutschrift' };

/** Alle Buchungen eines Kunden (Soll = Forderung, Haben = Zahlung/Gutschrift), nach Datum. */
export function kundenBuchungen(projekte = []) {
  const liste = [];
  for (const x of alleRechnungsbelege((projekte || []).filter((p) => !p._geloescht))) {
    const b = x.beleg;
    if (!b || !ISO.test(b.datum || '')) continue;
    const betrag = cent(belegBetraege(b).zahlbetrag);
    const gutschrift = betrag < 0;
    const titel = `${b.gutschrift ? 'Gutschrift' : b.storno ? 'Stornorechnung' : ART[x.art]} ${b.nummer || ''}`.trim();
    liste.push({ datum: b.datum, art: gutschrift ? 'gutschrift' : x.art, titel, nummer: b.nummer || '', projektId: x.projekt.id, projekt: x.projekt.titel || '', soll: gutschrift ? 0 : betrag, haben: gutschrift ? -betrag : 0, faelligAm: b.faelligAm || '', bezug: b.bezug?.nummer || '' });
    // Zahlungen auf den Beleg
    if (gutschrift) continue;
    const zahlungen = (b.teilzahlungen || []).length ? b.teilzahlungen : b.zahlung ? [b.zahlung] : [];
    let gezahlt = 0;
    for (const z of zahlungen) {
      const d = ISO.test(z.datum || '') ? z.datum : b.bezahltAm || b.datum;
      gezahlt = cent(gezahlt + (Number(z.betrag) || 0));
      liste.push({ datum: d, art: 'zahlung', titel: `Zahlung ${b.nummer || ''}${z.quelle === 'online' ? ' (online)' : ''}`.trim(), nummer: b.nummer || '', projektId: x.projekt.id, projekt: x.projekt.titel || '', soll: 0, haben: cent(z.betrag) });
    }
    const bezahlt = x.art === 'abschlag' ? !!b.bezahlt : x.art === 'rechnung' && b === x.projekt.rechnung && x.projekt.status === 'bezahlt';
    if (b.differenz?.betrag > 0) {
      liste.push({ datum: b.differenz.datum || b.bezahltAm || b.datum, art: 'ausgebucht', titel: `${b.differenz.grund || 'Differenz ausgebucht'} ${b.nummer || ''}`.trim(), nummer: b.nummer || '', projektId: x.projekt.id, projekt: x.projekt.titel || '', soll: 0, haben: cent(b.differenz.betrag) });
      gezahlt = cent(gezahlt + b.differenz.betrag);
    }
    // Als bezahlt markiert, ohne erfasste Zahlung (oder Rest): Rest als Zahlung
    const gutschriften = cent((x.projekt.gutschriften || []).filter((g) => g.bezug?.nummer === b.nummer).reduce((n, g) => n - belegBetraege(g).zahlbetrag, 0));
    const rest = cent(betrag - gezahlt - gutschriften);
    if (bezahlt && rest > 0.004) {
      liste.push({ datum: bezahltAm(b, x.projekt) || b.datum, art: 'zahlung', titel: `Zahlung ${b.nummer || ''}`.trim(), nummer: b.nummer || '', projektId: x.projekt.id, projekt: x.projekt.titel || '', soll: 0, haben: rest });
    }
  }
  const rang = { rechnung: 0, abschlag: 0, gutschrift: 1, storno: 1, zahlung: 2, ausgebucht: 3 };
  return liste.sort((a, b) => a.datum.localeCompare(b.datum) || (rang[a.art] ?? 9) - (rang[b.art] ?? 9) || a.nummer.localeCompare(b.nummer));
}

/**
 * Kontoauszug im Zeitraum: { anfang (Saldo vor von), zeilen [{…, saldo}], summeSoll, summeHaben, ende }.
 * Saldo > 0 = Forderung an den Kunden.
 */
export function kontoauszug(projekte = [], { von = '', bis = '' } = {}) {
  const alle = kundenBuchungen(projekte);
  let anfang = 0;
  const zeilen = [];
  let saldo = 0;
  for (const z of alle) {
    if (bis && z.datum > bis) continue;
    if (von && z.datum < von) { anfang = cent(anfang + z.soll - z.haben); continue; }
    zeilen.push(z);
  }
  saldo = anfang;
  const mitSaldo = zeilen.map((z) => { saldo = cent(saldo + z.soll - z.haben); return { ...z, saldo }; });
  const summeSoll = cent(zeilen.reduce((n, z) => n + z.soll, 0));
  const summeHaben = cent(zeilen.reduce((n, z) => n + z.haben, 0));
  return { von, bis, anfang, zeilen: mitSaldo, summeSoll, summeHaben, ende: cent(anfang + summeSoll - summeHaben) };
}

/** Offene Belege zum Stichtag (für die Saldenbestätigung); Storno/Gutschrift mindern die Bezugsrechnung. */
export function offeneBelegeZum(projekte = [], stichtag) {
  const je = new Map();
  for (const z of kundenBuchungen(projekte)) {
    if (stichtag && z.datum > stichtag) continue;
    const k = z.bezug || z.nummer;
    if (!k) continue;
    const e = je.get(k) || { nummer: k, titel: '', datum: '', faelligAm: '', projekt: z.projekt, betrag: 0, offen: 0 };
    if ((z.art === 'rechnung' || z.art === 'abschlag') && !z.bezug) Object.assign(e, { titel: z.titel, datum: z.datum, faelligAm: z.faelligAm, betrag: z.soll });
    e.offen = cent(e.offen + z.soll - z.haben);
    je.set(k, e);
  }
  return [...je.values()].filter((e) => e.offen > 0.004 && e.datum).sort((a, b) => a.datum.localeCompare(b.datum));
}

/** Text der Saldenbestätigung. */
export function saldenbestaetigungText({ saldo, stichtag, kundeName = '', betriebName = '', datumDe = (s) => s, euro = (n) => `${n} €` }) {
  const s = cent(saldo);
  return [
    `Saldenbestätigung zum ${datumDe(stichtag)}`,
    `Nach unserer Buchhaltung ${s > 0.004 ? `besteht zum ${datumDe(stichtag)} eine Forderung von ${betriebName || 'uns'} gegenüber ${kundeName || 'Ihnen'} in Höhe von ${euro(s)}` : s < -0.004 ? `besteht zum ${datumDe(stichtag)} ein Guthaben zu Ihren Gunsten in Höhe von ${euro(-s)}` : `ist Ihr Konto zum ${datumDe(stichtag)} ausgeglichen (Saldo ${euro(0)})`}. Die einzelnen Belege finden Sie in der Aufstellung.`,
    'Bitte prüfen Sie den Saldo und bestätigen Sie ihn mit Unterschrift, oder teilen Sie uns Abweichungen mit den betroffenen Belegen mit.',
  ];
}
