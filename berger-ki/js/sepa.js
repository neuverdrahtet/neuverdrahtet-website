// SEPA-Lastschrift (Basislastschrift CORE): Mandat am Kunden, Auswahl der
// einziehbaren Rechnungen, Lastschriftdatei pain.008.001.08 für das
// Online-Banking, Vorabinformation (Pre-Notification) auf der Rechnung.
// Reine Logik (tests/sepa.test.mjs). Keine Rechtsberatung.

import { ibanGueltig, ibanNormal } from './girocode.js';

export const MANDAT_ARTEN = { wiederkehrend: 'Wiederkehrende Zahlungen', einmalig: 'Einmalige Zahlung' };
export const VORLAUF_TAGE = 5; // Standard: Einzug frühestens in 5 Tagen (Bank braucht 1 Geschäftstag, plus Puffer)

const text = (v, n) => String(v ?? '').trim().slice(0, n);
const iso = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** Zeichen, die im SEPA-Datensatz erlaubt sind (Umlaute werden umschrieben). */
export function sepaText(s, max = 140) {
  return String(s ?? '')
    .replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/&/g, '+')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9/\-?:().,'+ ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
const sepaId = (s, max = 35) => sepaText(s, max).replace(/ /g, '');

/** Gläubiger-Identifikationsnummer prüfen (z. B. DE98ZZZ09999999999; Prüfziffer wie IBAN, Geschäftsbereich zählt nicht mit). */
export function glaeubigerIdGueltig(id) {
  const s = String(id || '').replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{3}[A-Z0-9]{1,28}$/.test(s)) return false;
  if (s.startsWith('DE') && s.length !== 18) return false;
  const umgestellt = `${s.slice(7)}${s.slice(0, 4)}`;
  const ziffern = umgestellt.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rest = 0;
  for (const z of ziffern) rest = (rest * 10 + Number(z)) % 97;
  return rest === 1;
}

/** Mandatsreferenz aus der Kundennummer (max. 35 Zeichen, eindeutig je Gläubiger). */
export function mandatsReferenz(kunde = {}, n = 1) {
  const basis = sepaId(kunde.kundennummer || kunde.id || 'KUNDE', 28).toUpperCase();
  return `${basis}-M${n}`;
}

/** Mandat prüfen und vervollständigen. */
export function mandat(e = {}, { kunde = {}, alt = {} } = {}) {
  const iban = ibanNormal(e.iban ?? alt.iban);
  if (!ibanGueltig(iban)) throw new Error('Die IBAN ist ungültig (Prüfziffer).');
  const kontoinhaber = text(e.kontoinhaber ?? alt.kontoinhaber, 70) || text([kunde.firma, [kunde.vorname, kunde.nachname].filter(Boolean).join(' ')].filter(Boolean).join(' '), 70);
  if (!kontoinhaber) throw new Error('Bitte den Kontoinhaber angeben.');
  const datum = iso(e.datum ?? alt.datum);
  if (!datum) throw new Error('Bitte das Datum der Unterschrift angeben.');
  const referenz = sepaId(e.referenz ?? alt.referenz, 35) || mandatsReferenz(kunde);
  const bic = String(e.bic ?? alt.bic ?? '').replace(/\s+/g, '').toUpperCase();
  if (bic && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bic)) throw new Error('Die BIC hat nicht das richtige Format (8 oder 11 Zeichen).');
  return {
    aktiv: e.aktiv === undefined ? (alt.aktiv ?? true) : !!e.aktiv && e.aktiv !== 'false',
    art: MANDAT_ARTEN[e.art] ? e.art : (alt.art || 'wiederkehrend'),
    iban, bic, kontoinhaber, referenz, datum,
    letzteNutzung: alt.letzteNutzung || '',
    widerrufenAm: e.aktiv === false || e.aktiv === 'false' ? (alt.widerrufenAm || iso(e.heute) || '') : '',
  };
}

/**
 * Ein Mandat verfällt, wenn es 36 Monate nicht genutzt wurde (SEPA-Regelwerk).
 * Liefert { ok, grund }.
 */
export function mandatNutzbar(m, heute) {
  if (!m || !m.aktiv) return { ok: false, grund: 'kein aktives Mandat' };
  if (m.gesperrt) return { ok: false, grund: `nach Rücklastschrift gesperrt${m.gesperrtAm ? ` seit ${m.gesperrtAm.split('-').reverse().join('.')}` : ''}` };
  const letzte = m.letzteNutzung || m.datum;
  const [j, mo, t] = letzte.split('-').map(Number);
  const verfall = new Date(Date.UTC(j, mo - 1 + 36, t)).toISOString().slice(0, 10);
  if (verfall < heute) return { ok: false, grund: `Mandat seit 36 Monaten nicht genutzt (verfallen am ${verfall.split('-').reverse().join('.')})` };
  if (m.art === 'einmalig' && m.letzteNutzung) return { ok: false, grund: 'Einmal-Mandat schon genutzt' };
  return { ok: true, grund: '' };
}

/** Frühestes Einzugsdatum: heute + Vorlauf, auf den nächsten Werktag (Mo–Fr). */
export function einzugsDatum(heute, vorlauf = VORLAUF_TAGE) {
  const d = new Date(`${heute}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + vorlauf);
  while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Offene Rechnungen/Abschläge (aus ausgangsrechnungen) mit nutzbarem Mandat des
 * Kunden, noch nicht eingereicht. Liefert { posten, ohneMandat }.
 */
export function lastschriftKandidaten(zeilen = [], kunden = [], heute) {
  const kById = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const posten = [];
  const hinweise = [];
  for (const z of zeilen) {
    if (!['rechnung', 'abschlag'].includes(z.typ) || !['offen', 'ueberfaellig'].includes(z.stand) || !(z.offen > 0)) continue;
    const k = kById[z.projekt.kundeId];
    if (!k?.sepa) continue;
    if (z.beleg.lastschrift?.eingereichtAm) continue;
    const n = mandatNutzbar(k.sepa, heute);
    if (!n.ok) { hinweise.push({ zeile: z, grund: n.grund }); continue; }
    posten.push({ zeile: z, kunde: k, mandat: k.sepa, betrag: rund(z.offen) });
  }
  return { posten, hinweise };
}

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const betragText = (n) => rund(n).toFixed(2);

/**
 * Lastschriftdatei pain.008.001.08 (SEPA-Basislastschrift).
 * posten: [{ betrag, mandat: { iban, bic, kontoinhaber, referenz, datum, art }, nummer, zweck, endToEnd }]
 */
export function painXml({ betrieb = {}, posten = [], einzugAm, msgId, jetzt = new Date() }) {
  const glaeubigerId = String(betrieb.glaeubigerId || '').replace(/\s+/g, '').toUpperCase();
  if (!glaeubigerIdGueltig(glaeubigerId)) throw new Error('Bitte in den Firmendaten eine gültige Gläubiger-Identifikationsnummer eintragen (von der Bundesbank).');
  const iban = ibanNormal(betrieb.iban);
  if (!ibanGueltig(iban)) throw new Error('Bitte in den Firmendaten eine gültige IBAN eintragen.');
  if (!iso(einzugAm)) throw new Error('Bitte das Einzugsdatum angeben.');
  if (!posten.length) throw new Error('Keine Rechnungen ausgewählt.');
  for (const p of posten) if (!(p.betrag > 0) || p.betrag > 999999999) throw new Error(`Ungültiger Betrag bei ${p.nummer}.`);
  const name = sepaText(betrieb.kontoinhaber || betrieb.firmenname || betrieb.inhaber, 70);
  if (!name) throw new Error('Bitte in den Firmendaten Firmenname oder Kontoinhaber eintragen.');
  const bic = String(betrieb.bic || '').replace(/\s+/g, '').toUpperCase();
  const msg = sepaId(msgId, 35);
  const summe = (l) => betragText(l.reduce((s, p) => s + rund(p.betrag), 0));
  const agent = (b) => (b ? `<FinInstnId><BICFI>${xml(b)}</BICFI></FinInstnId>` : '<FinInstnId><Othr><Id>NOTPROVIDED</Id></Othr></FinInstnId>');
  const gruppen = [['RCUR', posten.filter((p) => p.mandat.art !== 'einmalig')], ['OOFF', posten.filter((p) => p.mandat.art === 'einmalig')]].filter(([, l]) => l.length);
  const zeit = jetzt.toISOString().slice(0, 19);
  const pmtInf = gruppen.map(([seq, l], gi) => `
    <PmtInf>
      <PmtInfId>${xml(sepaId(`${msg}-${gi + 1}`, 35))}</PmtInfId>
      <PmtMtd>DD</PmtMtd>
      <BtchBookg>true</BtchBookg>
      <NbOfTxs>${l.length}</NbOfTxs>
      <CtrlSum>${summe(l)}</CtrlSum>
      <PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl><LclInstrm><Cd>CORE</Cd></LclInstrm><SeqTp>${seq}</SeqTp></PmtTpInf>
      <ReqdColltnDt>${einzugAm}</ReqdColltnDt>
      <Cdtr><Nm>${xml(name)}</Nm></Cdtr>
      <CdtrAcct><Id><IBAN>${xml(iban)}</IBAN></Id></CdtrAcct>
      <CdtrAgt>${agent(bic)}</CdtrAgt>
      <ChrgBr>SLEV</ChrgBr>
      <CdtrSchmeId><Id><PrvtId><Othr><Id>${xml(glaeubigerId)}</Id><SchmeNm><Prtry>SEPA</Prtry></SchmeNm></Othr></PrvtId></Id></CdtrSchmeId>${l.map((p) => `
      <DrctDbtTxInf>
        <PmtId><EndToEndId>${xml(sepaId(p.endToEnd || p.nummer, 35) || 'NOTPROVIDED')}</EndToEndId></PmtId>
        <InstdAmt Ccy="EUR">${betragText(p.betrag)}</InstdAmt>
        <DrctDbtTx><MndtRltdInf><MndtId>${xml(sepaId(p.mandat.referenz, 35))}</MndtId><DtOfSgntr>${p.mandat.datum}</DtOfSgntr></MndtRltdInf></DrctDbtTx>
        <DbtrAgt>${agent(p.mandat.bic)}</DbtrAgt>
        <Dbtr><Nm>${xml(sepaText(p.mandat.kontoinhaber, 70))}</Nm></Dbtr>
        <DbtrAcct><Id><IBAN>${xml(ibanNormal(p.mandat.iban))}</IBAN></Id></DbtrAcct>
        <RmtInf><Ustrd>${xml(sepaText(p.zweck || `Rechnung ${p.nummer}`, 140))}</Ustrd></RmtInf>
      </DrctDbtTxInf>`).join('')}
    </PmtInf>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.008.001.08" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <CstmrDrctDbtInitn>
    <GrpHdr>
      <MsgId>${xml(msg)}</MsgId>
      <CreDtTm>${zeit}</CreDtTm>
      <NbOfTxs>${posten.length}</NbOfTxs>
      <CtrlSum>${summe(posten)}</CtrlSum>
      <InitgPty><Nm>${xml(name)}</Nm></InitgPty>
    </GrpHdr>${pmtInf}
  </CstmrDrctDbtInitn>
</Document>
`;
}

export const ibanKurz = (iban) => { const s = ibanNormal(iban); return s ? `${s.slice(0, 4)} **** ${s.slice(-4)}` : ''; };

/** Vorabinformation (Pre-Notification) für die Rechnung. */
export function vorabInfo({ betrag, faelligAm, mandat: m, betrieb = {} }) {
  const euro = `${rund(betrag).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;
  const am = iso(faelligAm) ? faelligAm.split('-').reverse().join('.') : '';
  return `Den Betrag von ${euro} ziehen wir${am ? ` frühestens am ${am}` : ''} per SEPA-Lastschrift von Ihrem Konto ${ibanKurz(m.iban)} ein (Mandatsreferenz ${m.referenz}, Gläubiger-ID ${String(betrieb.glaeubigerId || '').toUpperCase()}). Bitte sorgen Sie für ausreichende Deckung; eine Überweisung ist nicht nötig.`;
}

/** Ob für diese Rechnung eingezogen wird (Kunde mit nutzbarem Mandat, Betrieb mit Gläubiger-ID). */
export function perLastschrift(kunde, betrieb, heute) {
  return !!(kunde?.sepa && glaeubigerIdGueltig(betrieb?.glaeubigerId) && mandatNutzbar(kunde.sepa, heute).ok);
}

/** Text für das unterschriebene Mandat (Formular zum Ausdrucken). */
export function mandatText({ betrieb = {}, kunde = {}, m }) {
  const firma = betrieb.firmenname || betrieb.inhaber || '';
  const wiederkehrend = m.art !== 'einmalig';
  return {
    betreff: `SEPA-Lastschriftmandat${wiederkehrend ? '' : ' (einmalige Zahlung)'}`,
    absaetze: [
      `Zahlungsempfänger: ${firma}, ${[betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')}`,
      `Gläubiger-Identifikationsnummer: ${String(betrieb.glaeubigerId || '').toUpperCase()}`,
      `Mandatsreferenz: ${m.referenz}`,
      `Ich ermächtige / Wir ermächtigen ${firma}, ${wiederkehrend ? 'Zahlungen' : 'eine Zahlung'} von meinem / unserem Konto mittels Lastschrift einzuziehen. Zugleich weise ich mein / weisen wir unser Kreditinstitut an, die von ${firma} auf mein / unser Konto gezogenen Lastschriften einzulösen.`,
      'Hinweis: Ich kann / Wir können innerhalb von acht Wochen, beginnend mit dem Belastungsdatum, die Erstattung des belasteten Betrages verlangen. Es gelten dabei die mit meinem / unserem Kreditinstitut vereinbarten Bedingungen.',
      `Kontoinhaber: ${m.kontoinhaber}`,
      `Anschrift: ${[kunde.strasse, [kunde.plz, kunde.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')}`,
      `IBAN: ${ibanNormal(m.iban).replace(/(.{4})(?=.)/g, '$1 ')}${m.bic ? `   BIC: ${m.bic}` : ''}`,
      '',
      '________________________________          ________________________________',
      'Ort, Datum                                                     Unterschrift Kontoinhaber',
    ],
  };
}
