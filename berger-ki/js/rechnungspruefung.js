// Rechnungsprüfung gegen Bestellung: Eingangsrechnung des Großhändlers mit
// Bestellung und Wareneingang vergleichen – Preisabweichungen, mehr berechnet
// als geliefert, nicht bestellte Positionen – und daraus eine Reklamation an
// den Lieferanten. Reine Logik (tests/runde15.test.mjs).

export const PRUEF_TOLERANZ = { prozent: 2, cent: 0.02 };
export const PRUEF_TAGE = 120; // so alte Bestellungen kommen für eine Rechnung in Frage
export const ZUSCHLAG = /\b(fracht|versand|porto|maut|kupfer|metall|cu-?zuschlag|zuschlag|verpackung|pfand|mindermenge|mindermengen|transport|lieferkosten|logistik|energie)/i;

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const rund3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const zahl = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  let s = String(v ?? '').trim().replace(/\s|€/g, '');
  if (!s) return NaN;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
  return Number(s.replace(',', '.'));
};
const norm = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const firma = (s) => norm(s).replace(/\b(gmbh|co|kg|ag|ohg|se|und|elektro|grosshandel|grosshandlung|handel)\b/g, ' ').replace(/\s+/g, ' ').trim();
const woerter = (s) => new Set(norm(s).split(' ').filter((w) => w.length >= 3 || /\d/.test(w)));
const tageZwischen = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const euro = (n) => `${cent(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;
const datumDe = (s) => String(s || '').split('-').reverse().join('.');

/** Lieferantenname der Rechnung passt zur Bestellung? */
export function gleicherLieferant(a, b) {
  const x = firma(a);
  const y = firma(b);
  if (x.length < 3 || y.length < 3) return false;
  return x === y || x.includes(y) || y.includes(x) || x.split(' ')[0] === y.split(' ')[0];
}

/** Text der Rechnung, in dem eine Bestellnummer stehen kann. */
const suchText = (beleg) => norm([beleg.kommission, beleg.notiz, beleg.rechnungsnummer, beleg.eRechnung?.verwendungszweck, ...(beleg.positionen || []).map((p) => p.bezeichnung)].join(' '));

/**
 * Bestellungen, zu denen die Rechnung gehören kann, die wahrscheinlichste zuerst.
 * Gleicher Lieferant ist Pflicht; Bestellnummer im Rechnungstext zählt am meisten.
 */
export function passendeBestellungen(beleg, bestellungen = []) {
  if (!beleg) return [];
  const text = ` ${suchText(beleg)} `;
  const datum = beleg.datum || '';
  return bestellungen
    .filter((b) => !b._geloescht && !['entwurf', 'storniert'].includes(b.status) && gleicherLieferant(beleg.lieferant, b.lieferant))
    .map((b) => {
      let punkte = 1;
      const nr = norm(b.nummer);
      if (nr && text.includes(` ${nr} `)) punkte += 10;
      if (b.kommission && norm(b.kommission).length >= 3 && text.includes(norm(b.kommission))) punkte += 3;
      const am = b.bestelltAm || b.erstelltAm?.slice(0, 10) || '';
      const tage = am && datum ? tageZwischen(am, datum) : 0;
      if (am && datum && (tage < -3 || tage > PRUEF_TAGE)) return null;
      if ((b.lieferungen || []).length) punkte += 1;
      if (b.pruefung?.belegId && b.pruefung.belegId !== beleg.id) punkte -= 2;
      // ähnliche Positionen
      const bw = new Set((b.positionen || []).flatMap((p) => [...woerter(`${p.artikelnummer} ${p.bezeichnung}`)]));
      const treffer = (beleg.positionen || []).filter((p) => [...woerter(p.bezeichnung)].some((w) => bw.has(w))).length;
      punkte += Math.min(3, treffer);
      return { bestellung: b, punkte, tage };
    })
    .filter(Boolean)
    .sort((a, b) => b.punkte - a.punkte || a.tage - b.tage);
}

/** Ähnlichkeit einer Rechnungszeile zu einer Bestellposition (0..1). */
export function zeilenAehnlichkeit(rz, bp) {
  const art = norm(bp.artikelnummer).replace(/\s/g, '');
  const rText = norm(rz.bezeichnung);
  if (art.length >= 4 && (rText.replace(/\s/g, '').includes(art) || norm(rz.artikelnummer).replace(/\s/g, '') === art)) return 1;
  const a = woerter(rz.bezeichnung);
  const b = woerter(bp.bezeichnung);
  if (!a.size || !b.size) return 0;
  let gemeinsam = 0;
  for (const w of a) if (b.has(w)) gemeinsam++;
  return gemeinsam / Math.min(a.size, b.size) * 0.6 + gemeinsam / new Set([...a, ...b]).size * 0.4;
}

/**
 * Rechnung gegen Bestellung prüfen.
 * Ergebnis: { zeilen, summe: { rechnung, erwartet, differenz, zuschlaege }, ok, nurSumme, offenBestellt }
 * zeilen[].art: ok | preis | menge | nichtGeliefert | nichtBestellt | zuschlag | ohnePreis
 */
export function rechnungPruefen(beleg, bestellung, { toleranz = PRUEF_TOLERANZ } = {}) {
  const bpos = (bestellung?.positionen || []).map((p) => ({ ...p }));
  const rpos = (beleg?.positionen || []).filter((p) => String(p.bezeichnung || '').trim() || Number(p.betrag));
  const ueber = (ist, soll) => ist > soll * (1 + toleranz.prozent / 100) + toleranz.cent;
  if (!rpos.length) {
    // ohne Positionen: nur die Summe gegen das Gelieferte
    const erwartet = cent(bpos.reduce((s, p) => s + (p.ek ?? 0) * (p.geliefert || 0), 0));
    const rechnung = cent(beleg?.netto);
    const differenz = cent(rechnung - erwartet);
    return { zeilen: [], summe: { rechnung, erwartet, differenz, zuschlaege: 0 }, ok: !ueber(rechnung, erwartet) || bpos.some((p) => p.ek == null), nurSumme: true, offenBestellt: [] };
  }
  // jede Bestellposition höchstens einmal zuordnen, beste Treffer zuerst
  const paare = [];
  rpos.forEach((r, ri) => bpos.forEach((b, bi) => { const s = zeilenAehnlichkeit(r, b); if (s >= 0.5) paare.push({ ri, bi, s }); }));
  paare.sort((a, b) => b.s - a.s);
  const zuRechnung = new Map();
  const vergeben = new Set();
  for (const p of paare) if (!zuRechnung.has(p.ri) && !vergeben.has(p.bi)) { zuRechnung.set(p.ri, p.bi); vergeben.add(p.bi); }
  const zeilen = rpos.map((r, ri) => {
    const betrag = cent(zahl(r.betrag) || 0);
    const mengeR = zahl(r.menge) > 0 ? rund3(zahl(r.menge)) : 1;
    const einzel = mengeR ? cent(betrag / mengeR) : betrag;
    const rechnung = { bezeichnung: String(r.bezeichnung || '').slice(0, 200), menge: mengeR, einheit: r.einheit || '', einzel, betrag };
    const bi = zuRechnung.get(ri);
    if (bi === undefined) {
      const zuschlag = ZUSCHLAG.test(rechnung.bezeichnung);
      return { art: zuschlag ? 'zuschlag' : 'nichtBestellt', rechnung, bestellung: null, differenz: zuschlag ? 0 : betrag, zuschlag: zuschlag ? betrag : 0 };
    }
    const b = bpos[bi];
    const bestellungZ = { id: b.id, artikelnummer: b.artikelnummer, bezeichnung: b.bezeichnung, menge: b.menge, geliefert: b.geliefert || 0, ek: b.ek ?? null, einheit: b.einheit };
    const arten = [];
    let differenz = 0;
    const geliefert = b.geliefert || 0;
    if (mengeR > geliefert + 1e-9) {
      arten.push(geliefert ? 'menge' : 'nichtGeliefert');
      differenz += (mengeR - geliefert) * einzel;
    }
    if (b.ek == null) arten.push('ohnePreis');
    else if (ueber(einzel, b.ek)) {
      arten.push('preis');
      differenz += (einzel - b.ek) * Math.min(mengeR, Math.max(geliefert, 0) || mengeR);
    }
    return { art: arten.find((a) => a !== 'ohnePreis') || (arten.includes('ohnePreis') ? 'ohnePreis' : 'ok'), arten, rechnung, bestellung: bestellungZ, differenz: cent(differenz), zuschlag: 0 };
  });
  const rechnungSumme = cent(zeilen.reduce((s, z) => s + z.rechnung.betrag, 0));
  const differenz = cent(zeilen.reduce((s, z) => s + z.differenz, 0));
  const zuschlaege = cent(zeilen.reduce((s, z) => s + z.zuschlag, 0));
  const offenBestellt = bpos.filter((b, i) => !vergeben.has(i) && (b.geliefert || 0) > 0).map((b) => ({ id: b.id, bezeichnung: b.bezeichnung, artikelnummer: b.artikelnummer, geliefert: b.geliefert }));
  return {
    zeilen,
    summe: { rechnung: rechnungSumme, erwartet: cent(rechnungSumme - differenz - zuschlaege), differenz, zuschlaege },
    ok: zeilen.every((z) => ['ok', 'zuschlag', 'ohnePreis'].includes(z.art)),
    nurSumme: false,
    offenBestellt,
  };
}

export const PRUEF_ART_TEXT = {
  ok: 'passt', preis: 'Preis höher als bestellt', menge: 'mehr berechnet als geliefert', nichtGeliefert: 'berechnet, aber nicht geliefert',
  nichtBestellt: 'nicht bestellt', zuschlag: 'Zuschlag/Fracht', ohnePreis: 'kein Bestellpreis',
};

/** Prüfergebnis kurz im Beleg merken. */
export function pruefungVermerken(beleg, pr, { bestellung, am, von = '' }) {
  return {
    ...beleg,
    pruefung: {
      bestellungId: String(bestellung?.id || ''), bestellNummer: String(bestellung?.nummer || '').slice(0, 40),
      am: String(am || '').slice(0, 30), von: String(von || '').slice(0, 80),
      ergebnis: pr.ok ? 'ok' : 'abweichung', differenz: cent(pr.summe.differenz), zuschlaege: cent(pr.summe.zuschlaege),
      abweichungen: pr.zeilen.filter((z) => !['ok', 'zuschlag', 'ohnePreis'].includes(z.art)).length,
      ...(beleg.pruefung?.reklamiertAm ? { reklamiertAm: beleg.pruefung.reklamiertAm } : {}),
      ...(beleg.pruefung?.erledigtAm ? { erledigtAm: beleg.pruefung.erledigtAm } : {}),
    },
  };
}

/** Reklamation per Mail an den Lieferanten. */
export function reklamationMail({ beleg, bestellung, pruefung: pr, lieferant = {}, betrieb = {} }) {
  const fehler = pr.zeilen.filter((z) => !['ok', 'zuschlag', 'ohnePreis'].includes(z.art));
  const zeilen = fehler.map((z) => {
    const r = z.rechnung;
    const b = z.bestellung;
    const teile = [];
    if (z.arten?.includes('preis')) teile.push(`berechnet ${euro(r.einzel)} je ${r.einheit || 'Stk.'}, bestellt zu ${euro(b.ek)}`);
    if (z.arten?.includes('menge')) teile.push(`berechnet ${String(r.menge).replace('.', ',')}, geliefert ${String(b.geliefert).replace('.', ',')}`);
    if (z.arten?.includes('nichtGeliefert')) teile.push(`berechnet ${String(r.menge).replace('.', ',')}, bisher nicht geliefert`);
    if (z.art === 'nichtBestellt') teile.push(`nicht bestellt (${euro(r.betrag)})`);
    return `- ${r.bezeichnung}: ${teile.join('; ')}`;
  });
  const absender = betrieb.inhaber || betrieb.firmenname || '';
  const text = [
    'Sehr geehrte Damen und Herren,',
    '',
    `bei Ihrer Rechnung ${beleg.rechnungsnummer || ''} vom ${datumDe(beleg.datum)}${bestellung?.nummer ? ` zu unserer Bestellung ${bestellung.nummer}` : ''} sind uns folgende Abweichungen aufgefallen:`,
    '',
    ...zeilen,
    '',
    `Zusammen sind das ${euro(pr.summe.differenz)} netto zu viel.`,
    'Bitte prüfen Sie die Rechnung und schicken Sie uns eine Gutschrift oder eine korrigierte Rechnung. Den strittigen Betrag zahlen wir bis zur Klärung nicht.',
    '',
    'Mit freundlichen Grüßen',
    absender,
    betrieb.firmenname && betrieb.firmenname !== absender ? betrieb.firmenname : '',
    betrieb.telefon || '',
  ].filter((z, i, l) => z !== '' || l[i - 1] !== '').join('\n').trim();
  return {
    an: String(lieferant.reklamationEmail || lieferant.bestellEmail || '').trim(),
    betreff: `Reklamation Rechnung ${beleg.rechnungsnummer || datumDe(beleg.datum)}${bestellung?.nummer ? ` / Bestellung ${bestellung.nummer}` : ''}`,
    text,
  };
}

/**
 * Eingangsrechnungen, die zu einer Bestellung passen, aber noch nicht geprüft
 * wurden (für die Startseite). Nur Material, offen, nicht älter als 60 Tage.
 */
export function ungepruefteRechnungen(belege = [], bestellungen = [], heute) {
  const grenze = heute ? new Date(Date.parse(`${heute}T12:00:00Z`) - 60 * 86400000).toISOString().slice(0, 10) : '0000';
  return belege
    .filter((b) => !b._geloescht && !b.pruefung && b.status !== 'bezahlt' && (b.art || 'material') === 'material' && String(b.datum || '') >= grenze)
    .map((b) => ({ beleg: b, treffer: passendeBestellungen(b, bestellungen)[0] || null }))
    .filter((x) => x.treffer && x.treffer.punkte >= 2);
}
