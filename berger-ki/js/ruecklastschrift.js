// Rücklastschriften: Die Bank bucht einen Einzug zurück. Die Zahlung wird
// storniert (negative Teilzahlung), der Beleg ist wieder offen, die
// Bankgebühr wird festgehalten und kann mit der nächsten Mahnung
// weiterberechnet werden. Das SEPA-Mandat des Kunden wird gesperrt.
// Reine Logik (tests/runde22.test.mjs). Keine Rechtsberatung.

export const RL_GRUENDE = {
  MD06: 'Widerspruch des Kunden (Rückgabe binnen 8 Wochen)',
  AM04: 'Konto nicht gedeckt',
  AC04: 'Konto erloschen',
  AC01: 'IBAN falsch',
  MD01: 'Kein gültiges Mandat',
  MS03: 'Sonstiger Grund',
};
export const RL_HINWEIS = 'Bankgebühren einer Rücklastschrift darf man nur weiterberechnen, wenn der Kunde sie zu vertreten hat (z. B. fehlende Deckung). Bei Widerspruch gegen eine berechtigte Lastschrift bleibt die Forderung bestehen. Keine Rechtsberatung.';
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const iso = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '');

/** Wurde der Beleg (ganz oder teilweise) bezahlt? Liefert den gezahlten Betrag. */
export function gezahltAuf(beleg) {
  const tz = (beleg?.teilzahlungen || []).reduce((n, z) => n + (Number(z.betrag) || 0), 0);
  if ((beleg?.teilzahlungen || []).length) return cent(tz);
  return beleg?.zahlung ? cent(beleg.zahlung.betrag ?? beleg.zahlungBetrag ?? 0) : 0;
}

/**
 * Rücklastschrift auf einen Beleg buchen. betragBeleg = Zahlbetrag des Belegs
 * (falls die Zahlung keinen Betrag trägt). Liefert den neuen Beleg.
 */
export function ruecklastschriftBuchen(beleg, { datum, betrag, gebuehr = 0, grund = 'MS03', id } = {}, { betragBeleg = 0 } = {}) {
  if (!iso(datum)) throw new Error('Bitte das Datum der Rückbuchung angeben.');
  const bisher = (beleg.teilzahlungen || []).length ? beleg.teilzahlungen : beleg.zahlung ? [{ ...beleg.zahlung, betrag: cent(beleg.zahlung.betrag || betragBeleg), datum: beleg.zahlung.datum || beleg.bezahltAm || datum }] : [];
  const gezahlt = cent(bisher.reduce((n, z) => n + (Number(z.betrag) || 0), 0));
  if (!(gezahlt > 0)) throw new Error('Auf diesen Beleg ist keine Zahlung gebucht.');
  const b = betrag === undefined || betrag === '' ? gezahlt : cent(String(betrag).replace(',', '.'));
  if (!(b > 0) || b > gezahlt + 0.004) throw new Error(`Der Betrag muss zwischen 0 und ${gezahlt.toFixed(2).replace('.', ',')} € liegen.`);
  const g = Math.max(0, cent(String(gebuehr ?? 0).replace(',', '.')));
  const rl = { id: id || `rl${Date.now().toString(36)}`, datum, betrag: b, gebuehr: g, grund: RL_GRUENDE[grund] ? grund : 'MS03', weiterberechnet: false };
  const { zahlung, bezahlt, bezahltAm, differenz, lastschrift, ...rest } = beleg;
  if (lastschrift) rl.lastschrift = lastschrift;
  return {
    ...rest,
    teilzahlungen: [...bisher, { id: `${rl.id}-z`, datum, betrag: -b, art: 'ruecklastschrift', name: 'Rücklastschrift', notiz: `Rücklastschrift: ${RL_GRUENDE[rl.grund]}` }],
    ruecklastschriften: [...(beleg.ruecklastschriften || []), rl],
  };
}

/** Noch nicht weiterberechnete Gebühren eines Belegs. */
export const offeneRlGebuehren = (beleg) => cent((beleg?.ruecklastschriften || []).filter((r) => !r.weiterberechnet).reduce((n, r) => n + (Number(r.gebuehr) || 0), 0));
export const rlGebuehrenErledigt = (beleg) => ({ ...beleg, ruecklastschriften: (beleg.ruecklastschriften || []).map((r) => ({ ...r, weiterberechnet: true })) });

/** SEPA-Mandat sperren (nach Rücklastschrift). */
export function mandatSperren(kunde, { datum, grund = '' } = {}) {
  if (!kunde?.sepa) return kunde;
  const n = (kunde.sepa.ruecklastschriften || 0) + 1;
  return { ...kunde, sepa: { ...kunde.sepa, gesperrt: true, gesperrtAm: datum, sperrGrund: String(grund).slice(0, 120) || 'Rücklastschrift', ruecklastschriften: n } };
}
export const mandatEntsperren = (kunde) => (kunde?.sepa ? { ...kunde, sepa: { ...kunde.sepa, gesperrt: false, gesperrtAm: '', sperrGrund: '' } } : kunde);

/** Alle Rücklastschriften (für Übersicht/Auswertung). */
export function ruecklastschriftenListe(projekte = []) {
  const l = [];
  for (const p of projekte) {
    if (!p || p._geloescht) continue;
    for (const b of [p.rechnung, ...(p.abschlaege || [])].filter(Boolean)) for (const r of b.ruecklastschriften || []) l.push({ p, beleg: b, r });
  }
  return l.sort((a, b) => String(b.r.datum).localeCompare(String(a.r.datum)));
}
