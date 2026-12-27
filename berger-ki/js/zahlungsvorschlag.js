// Zahlungsvorschlag für Eingangsrechnungen: was muss diese Woche raus, wo
// läuft Skonto ab, was bringt sofortiges Zahlen – und eine SEPA-Überweisungs-
// datei (pain.001) für das Online-Banking. Reine Logik (tests/runde15.test.mjs).

import { ibanGueltig, ibanNormal } from './girocode.js';
import { sepaText } from './sepa.js';

export const VORAUS_TAGE = 7;
export const ZIEL_TAGE_STANDARD = 30;
export const ZAHL_GRUPPEN = {
  ueberfaellig: 'Überfällig',
  skonto: 'Skonto läuft ab',
  woche: 'Diese Woche fällig',
  spaeter: 'Später',
};

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const iso = (v) => (DATUM.test(String(v || '')) ? String(v) : '');
const plusTage = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const tageBis = (heute, d) => Math.round((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${heute}T12:00:00Z`)) / 86400000);
const zahl = (v) => {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').trim().replace(/\s|€|%/g, '');
  if (!s) return NaN;
  return Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
};
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\b(gmbh|co|kg|ag|ohg|se|und|&)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/** Zahlungsbedingungen eines Lieferanten aus dem Formular. */
export function zahlungAusEingabe(d = {}) {
  const iban = ibanNormal(d.iban);
  if (iban && !ibanGueltig(iban)) throw new Error('Die IBAN ist ungültig – bitte prüfen.');
  const leerOder = (v, min, max, text) => {
    if (v === '' || v === undefined || v === null) return null;
    const n = zahl(v);
    if (!Number.isFinite(n) || n < min || n > max) throw new Error(text);
    return n;
  };
  const skontoProzent = leerOder(d.skontoProzent, 0, 10, 'Skonto bitte zwischen 0 und 10 %.');
  const skontoTage = leerOder(d.skontoTage, 0, 90, 'Skontofrist bitte in Tagen (0 bis 90).');
  const zielTage = leerOder(d.zielTage, 0, 180, 'Zahlungsziel bitte in Tagen (0 bis 180).');
  return {
    iban, bic: String(d.bic || '').replace(/\s+/g, '').toUpperCase().slice(0, 11),
    skontoProzent: skontoProzent === null ? null : Math.round(skontoProzent * 100) / 100,
    skontoTage: skontoTage === null ? null : Math.round(skontoTage),
    zielTage: zielTage === null ? null : Math.round(zielTage),
  };
}

/** Lieferant zur Rechnung (über den Namen). */
export function lieferantZuBeleg(beleg, lieferanten = []) {
  const n = norm(beleg?.lieferant);
  if (n.length < 3) return null;
  return lieferanten.find((l) => !l._geloescht && [l.name, ...(l.bonusNamen || [])].map(norm).filter((x) => x.length >= 3).some((x) => x === n || n.includes(x) || x.includes(n))) || null;
}

/** Skonto der Rechnung: eigener Eintrag an der Rechnung, sonst aus den Bedingungen des Lieferanten. */
export function skontoVonBeleg(beleg, lieferant = null) {
  if (beleg?.skonto && beleg.skonto.prozent > 0 && iso(beleg.skonto.bis)) return { prozent: Number(beleg.skonto.prozent), bis: beleg.skonto.bis, quelle: 'rechnung' };
  const z = lieferant?.zahlung;
  if (z?.skontoProzent > 0 && Number.isFinite(z.skontoTage) && iso(beleg?.datum)) return { prozent: z.skontoProzent, bis: plusTage(beleg.datum, z.skontoTage), quelle: 'lieferant' };
  return null;
}

/** Betrag, der zu zahlen ist (Bauabzug: nur die Auszahlung; E-Rechnung: Zahlbetrag). */
export function zuZahlen(beleg) {
  if (beleg?.bauabzug?.auszahlung > 0) return cent(beleg.bauabzug.auszahlung);
  if (beleg?.eRechnung?.zahlbetrag > 0) return cent(beleg.eRechnung.zahlbetrag);
  return cent(beleg?.brutto);
}

/**
 * Vorschlag über alle offenen Eingangsrechnungen.
 * zeilen: { beleg, lieferant, betrag, skonto, zahlbetrag, ersparnis, zahlenBis, tage, gruppe, iban, bic, empfaenger, zweck }
 */
export function zahlungsvorschlag({ belege = [], lieferanten = [], heute, vorausTage = VORAUS_TAGE } = {}) {
  const grenze = plusTage(heute, vorausTage);
  const zeilen = belege
    .filter((b) => !b._geloescht && b.status !== 'bezahlt' && zuZahlen(b) > 0)
    .map((b) => {
      const l = lieferantZuBeleg(b, lieferanten);
      const betrag = zuZahlen(b);
      const sk = skontoVonBeleg(b, l);
      const skontoAktiv = !!(sk && sk.bis >= heute);
      const ersparnis = skontoAktiv ? cent(betrag * sk.prozent / 100) : 0;
      const ziel = iso(b.faelligAm) || (iso(b.datum) ? plusTage(b.datum, l?.zahlung?.zielTage ?? ZIEL_TAGE_STANDARD) : heute);
      const zahlenBis = skontoAktiv ? sk.bis : ziel;
      const gruppe = !skontoAktiv && ziel < heute ? 'ueberfaellig' : skontoAktiv && sk.bis <= grenze ? 'skonto' : zahlenBis <= grenze ? 'woche' : 'spaeter';
      const iban = ibanNormal(b.eRechnung?.iban || l?.zahlung?.iban || '');
      return {
        beleg: b, lieferant: l, betrag,
        skonto: sk ? { ...sk, aktiv: skontoAktiv } : null,
        ersparnis, zahlbetrag: cent(betrag - ersparnis),
        faelligAm: ziel, zahlenBis, tage: tageBis(heute, zahlenBis), gruppe,
        iban: ibanGueltig(iban) ? iban : '', bic: l?.zahlung?.bic || '',
        empfaenger: b.lieferant || l?.name || '',
        zweck: [b.rechnungsnummer ? `Rechnung ${b.rechnungsnummer}` : `Rechnung vom ${b.datum.split('-').reverse().join('.')}`, l?.kundennummer ? `Kd-Nr ${l.kundennummer}` : ''].filter(Boolean).join(' '),
      };
    })
    .sort((a, b) => Object.keys(ZAHL_GRUPPEN).indexOf(a.gruppe) - Object.keys(ZAHL_GRUPPEN).indexOf(b.gruppe) || a.zahlenBis.localeCompare(b.zahlenBis));
  const summe = (f, feld = 'zahlbetrag') => cent(zeilen.filter(f).reduce((s, z) => s + z[feld], 0));
  return {
    zeilen,
    summen: {
      jetzt: summe((z) => z.gruppe !== 'spaeter'),
      ersparnis: summe((z) => z.gruppe !== 'spaeter', 'ersparnis'),
      ersparnisMoeglich: summe(() => true, 'ersparnis'),
      ueberfaellig: summe((z) => z.gruppe === 'ueberfaellig'),
      alle: summe(() => true),
      anzahlJetzt: zeilen.filter((z) => z.gruppe !== 'spaeter').length,
    },
  };
}

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sepaId = (s, max = 35) => sepaText(s, max).replace(/ /g, '');

/**
 * Überweisungsdatei pain.001.001.09 (SEPA Credit Transfer).
 * posten: [{ betrag, iban, bic, empfaenger, zweck, endToEnd }]
 */
export function ueberweisungXml({ betrieb = {}, posten = [], ausfuehrungAm, msgId, jetzt = new Date() }) {
  const iban = ibanNormal(betrieb.iban);
  if (!ibanGueltig(iban)) throw new Error('Bitte in den Firmendaten eine gültige IBAN eintragen.');
  const name = sepaText(betrieb.kontoinhaber || betrieb.firmenname || betrieb.inhaber, 70);
  if (!name) throw new Error('Bitte in den Firmendaten Firmenname oder Kontoinhaber eintragen.');
  if (!iso(ausfuehrungAm)) throw new Error('Bitte das Ausführungsdatum angeben.');
  if (!posten.length) throw new Error('Keine Rechnungen ausgewählt.');
  for (const p of posten) {
    if (!(p.betrag > 0) || p.betrag > 999999999) throw new Error(`Ungültiger Betrag bei ${p.empfaenger}.`);
    if (!ibanGueltig(p.iban)) throw new Error(`Für ${p.empfaenger || 'einen Lieferanten'} fehlt eine gültige IBAN.`);
    if (!sepaText(p.empfaenger, 70)) throw new Error('Empfängername fehlt.');
  }
  const bic = String(betrieb.bic || '').replace(/\s+/g, '').toUpperCase();
  const msg = sepaId(msgId, 35);
  const summe = cent(posten.reduce((s, p) => s + cent(p.betrag), 0)).toFixed(2);
  const agent = (b) => (b ? `<FinInstnId><BICFI>${xml(b)}</BICFI></FinInstnId>` : '<FinInstnId><Othr><Id>NOTPROVIDED</Id></Othr></FinInstnId>');
  return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.09" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <CstmrCdtTrfInitn>
    <GrpHdr>
      <MsgId>${xml(msg)}</MsgId>
      <CreDtTm>${jetzt.toISOString().slice(0, 19)}</CreDtTm>
      <NbOfTxs>${posten.length}</NbOfTxs>
      <CtrlSum>${summe}</CtrlSum>
      <InitgPty><Nm>${xml(name)}</Nm></InitgPty>
    </GrpHdr>
    <PmtInf>
      <PmtInfId>${xml(sepaId(`${msg}-1`, 35))}</PmtInfId>
      <PmtMtd>TRF</PmtMtd>
      <BtchBookg>true</BtchBookg>
      <NbOfTxs>${posten.length}</NbOfTxs>
      <CtrlSum>${summe}</CtrlSum>
      <PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl></PmtTpInf>
      <ReqdExctnDt><Dt>${ausfuehrungAm}</Dt></ReqdExctnDt>
      <Dbtr><Nm>${xml(name)}</Nm></Dbtr>
      <DbtrAcct><Id><IBAN>${xml(iban)}</IBAN></Id></DbtrAcct>
      <DbtrAgt>${agent(bic)}</DbtrAgt>
      <ChrgBr>SLEV</ChrgBr>${posten.map((p) => `
      <CdtTrfTxInf>
        <PmtId><EndToEndId>${xml(sepaId(p.endToEnd, 35) || 'NOTPROVIDED')}</EndToEndId></PmtId>
        <Amt><InstdAmt Ccy="EUR">${cent(p.betrag).toFixed(2)}</InstdAmt></Amt>
        ${p.bic ? `<CdtrAgt>${agent(String(p.bic).toUpperCase())}</CdtrAgt>` : ''}
        <Cdtr><Nm>${xml(sepaText(p.empfaenger, 70))}</Nm></Cdtr>
        <CdtrAcct><Id><IBAN>${xml(ibanNormal(p.iban))}</IBAN></Id></CdtrAcct>
        <RmtInf><Ustrd>${xml(sepaText(p.zweck, 140))}</Ustrd></RmtInf>
      </CdtTrfTxInf>`).join('')}
    </PmtInf>
  </CstmrCdtTrfInitn>
</Document>
`;
}

/** Rechnung als bezahlt markieren (mit gezogenem Skonto). */
export function alsBezahlt(beleg, { datum, skonto = 0 }) {
  if (!iso(datum)) throw new Error('Bitte das Zahldatum angeben.');
  return { ...beleg, status: 'bezahlt', bezahltAm: datum, ...(skonto > 0 ? { skontoGezogen: cent(skonto) } : {}) };
}

/** Skonto direkt an einer Rechnung eintragen (oder entfernen). */
export function skontoSetzen(beleg, { prozent, bis }) {
  const p = zahl(prozent);
  if (prozent === '' || prozent === undefined || p === 0) { const { skonto, ...rest } = beleg; return rest; }
  if (!(p > 0 && p <= 10)) throw new Error('Skonto bitte zwischen 0 und 10 %.');
  if (!iso(bis)) throw new Error('Bitte angeben, bis wann Skonto gilt.');
  return { ...beleg, skonto: { prozent: Math.round(p * 100) / 100, bis } };
}
