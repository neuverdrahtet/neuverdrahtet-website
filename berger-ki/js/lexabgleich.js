// Lexware-Abgleich: Rechnungsbelege in Crafturio gegen die Ausgangsbelege in
// Lexware Office (voucherlist, salesinvoice/invoice). Lexware ist die
// Buchhaltung, Crafturio der Ort, an dem Rechnungen entstehen. Der Abgleich
// zeigt, was fehlt oder abweicht, und schlägt Zahlungen zur Übernahme vor.
// Rein rechnend, ohne DOM und ohne Netz (testbar).
import { offenePosten, alleRechnungsbelege, rundeCent } from './logik.js';

export const LEX_BEZAHLT = ['paid', 'paidoff'];
export const LEX_OFFEN = ['open', 'overdue'];
export const LEX_STATUS_TEXT = { open: 'offen', overdue: 'überfällig', paid: 'bezahlt', paidoff: 'ausgeglichen', voided: 'storniert', draft: 'Entwurf', transferred: 'abgetreten', sepadebit: 'Lastschrift', accepted: 'angenommen', rejected: 'abgelehnt', unchecked: 'ungeprüft' };

const cent = (x) => Math.round((Number(x) || 0) * 100);
const nr = (x) => String(x || '').trim().toLowerCase();

/** Permanenter Lexware-Link zu einem Beleg (laut Lexware-Dokumentation). */
export const lexwareLink = (id) => `https://app.lexware.de/permalink/vouchers/view/${encodeURIComponent(id)}`;

/**
 * Abgleich. projekte: Crafturio-Projekte; lexListe: Einträge der Lexware-
 * Belegliste ({ id, voucherNumber, voucherStatus, totalAmount, openAmount, voucherDate }).
 * Ergebnis-Gruppen (je Eintrag { nummer, art, projekt, beleg, lex, ... }):
 *  - fehlt: in Crafturio, nicht in Lexware
 *  - zahlung: in Lexware (teil)bezahlt, in Crafturio noch offen -> betrag übernehmen
 *  - nurCrafturioBezahlt: in Crafturio bezahlt, in Lexware offen
 *  - betrag: Gesamtbetrag weicht ab
 *  - storniertLexware: in Lexware storniert, in Crafturio nicht
 *  - storniertCrafturio: in Crafturio storniert, in Lexware noch offen
 *  - nurLexware: in Lexware, in Crafturio unbekannt
 *  - stimmt: Anzahl der Belege ohne Abweichung
 */
export function abgleich(projekte, lexListe = [], { heute } = {}) {
  const lexNachId = new Map(lexListe.map((v) => [v.id, v]));
  const lexNachNr = new Map(lexListe.filter((v) => v.voucherNumber).map((v) => [nr(v.voucherNumber), v]));
  const offen = new Map(offenePosten(projekte, heute).map((o) => [o.beleg.nummer, o]));
  const gesehen = new Set();
  let ersterTag = '';
  const g = { fehlt: [], zahlung: [], nurCrafturioBezahlt: [], betrag: [], storniertLexware: [], storniertCrafturio: [], nurLexware: [], stimmt: 0 };
  const storniert = (p, nummer) => (p.archiv || []).some((e) => e?.rechnung?.nummer === nummer && e.storno) || (p.abschlaege || []).some((a) => a?.nummer === nummer && a.storno);
  for (const b of alleRechnungsbelege(projekte)) {
    const nummer = b.beleg?.nummer;
    if (!nummer) continue;
    const lex = (b.beleg.lexwareId && lexNachId.get(b.beleg.lexwareId)) || lexNachNr.get(nr(nummer)) || null;
    if (b.art === 'storno') { if (lex) gesehen.add(lex.id); continue; } // Stornos gleichen sich über die Originalrechnung aus
    if (!ersterTag || b.datum < ersterTag) ersterTag = b.datum;
    const basis = { nummer, art: b.art, projekt: b.projekt, beleg: b.beleg, gesamt: b.gesamt, lex };
    if (!lex) { g.fehlt.push(basis); continue; }
    gesehen.add(lex.id);
    let abweichung = false;
    const crStorno = storniert(b.projekt, nummer);
    if (lex.voucherStatus === 'voided') { if (!crStorno) g.storniertLexware.push(basis); else g.stimmt++; continue; }
    if (crStorno) {
      if (LEX_OFFEN.includes(lex.voucherStatus) && (Number(lex.openAmount) || 0) > 0.004) g.storniertCrafturio.push({ ...basis, offenLexware: rundeCent(lex.openAmount) });
      else g.stimmt++;
      continue;
    }
    if (cent(lex.totalAmount) !== cent(b.gesamt)) { g.betrag.push({ ...basis, differenz: rundeCent((Number(lex.totalAmount) || 0) - b.gesamt) }); abweichung = true; }
    const posten = offen.get(nummer);
    const lexGezahlt = rundeCent((Number(lex.totalAmount) || 0) - (Number(lex.openAmount) || 0));
    if (posten) {
      // In Crafturio offen: was Lexware mehr als gebucht kennt, ist neu
      const crGezahlt = rundeCent(b.gesamt - posten.betrag);
      const neu = rundeCent(Math.min(lexGezahlt - crGezahlt, posten.betrag));
      if (neu > 0.004) { g.zahlung.push({ ...basis, betrag: neu, offen: posten.betrag, voll: neu >= posten.betrag - 0.004 }); abweichung = true; }
    } else if (LEX_OFFEN.includes(lex.voucherStatus) && (Number(lex.openAmount) || 0) > 0.004) {
      g.nurCrafturioBezahlt.push({ ...basis, offenLexware: rundeCent(lex.openAmount) });
      abweichung = true;
    }
    if (!abweichung) g.stimmt++;
  }
  // Nur Lexware-Belege ab der ersten Crafturio-Rechnung: ältere stammen aus der Zeit davor
  g.nurLexware = lexListe.filter((v) => !gesehen.has(v.id) && !['voided', 'draft'].includes(v.voucherStatus) && !/creditnote/.test(v.voucherType || '')
    && ersterTag && String(v.voucherDate || '').slice(0, 10) >= ersterTag)
    .map((lex) => ({ nummer: lex.voucherNumber || '', lex }));
  return g;
}

/** Zahlungsdatum aus Lexware (payments: paymentItems[].postingDate), sonst null. */
export function zahlDatum(zahlung) {
  const daten = (zahlung?.paymentItems || []).map((p) => String(p.postingDate || '').slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  return daten.at(-1) || (/^\d{4}-\d{2}-\d{2}/.test(zahlung?.paidDate || '') ? zahlung.paidDate.slice(0, 10) : null);
}

/** Kurzfassung für Startseite/Hinweise. */
export function abgleichZahlen(g) {
  return { fehlt: g.fehlt.length, zahlung: g.zahlung.length, offenLexware: g.nurCrafturioBezahlt.length, betrag: g.betrag.length, storniert: g.storniertLexware.length + g.storniertCrafturio.length, nurLexware: g.nurLexware.length, stimmt: g.stimmt };
}

// ---------------------------------------------------------------------------
// Eingangsrechnungen -> Lexware (Einkaufsbeleg mit Buchungskategorie)
// ---------------------------------------------------------------------------

/** Vorschlag je Kostenart (bwa.js): Name der Lexware-Buchungskategorie, ersatzweise ihre Gruppe. */
export const KATEGORIE_VORSCHLAG = {
  material: ['Materialeinkauf', 'Material/Waren'],
  fremd: ['Fremdleistungen', 'Fremdleistungen'],
  fremd13b: ['Bauleistungen §13b', 'Fremdleistungen'],
  personal: ['Personal', 'Personal'],
  fahrzeug: ['Fahrzeugkosten', 'Fahrzeug'],
  miete: ['Miete/Pacht', 'Raumkosten'],
  versicherung: ['Versicherungen', 'Versicherungen (betrieblich)'],
  werkzeug: ['Werkzeuge und Kleingeräte', 'Sonstige Ausgaben'],
  buero: ['Bürobedarf', 'Sonstige Ausgaben'],
  werbung: ['Werbung', 'Werbung'],
  sonstiges: ['Sonstige Ausgaben', 'Sonstige Ausgaben'],
};

/** Passende Ausgaben-Kategorie (id) aus der Lexware-Liste für eine Eingangsrechnung. */
export function kategorieVorschlag(beleg, kategorien = [], kostenart = 'sonstiges') {
  const ausgaben = kategorien.filter((k) => k.type === 'outgo');
  if (beleg?.lexwareKategorie && ausgaben.some((k) => k.id === beleg.lexwareKategorie)) return beleg.lexwareKategorie;
  const schluessel = kostenart === 'fremd' && beleg?.reverseCharge ? 'fremd13b' : kostenart;
  const [name, gruppe] = KATEGORIE_VORSCHLAG[schluessel] || KATEGORIE_VORSCHLAG.sonstiges;
  return (ausgaben.find((k) => k.name === name) || ausgaben.find((k) => k.groupName === gruppe) || ausgaben.find((k) => k.name === 'Sonstige Ausgaben'))?.id || '';
}

/**
 * Lexware-Einkaufsbeleg (purchaseinvoice) für eine Eingangsrechnung, netto
 * gebucht, Lieferant über den Sammelkontakt (Name im Vermerk). § 13b: ohne
 * ausgewiesene Steuer (die Steuer schuldet der Betrieb, Lexware rechnet sie
 * über die §13b-Kategorie).
 */
export function lexwareEinkaufsbeleg(beleg, categoryId) {
  if (!categoryId) throw new Error('Bitte eine Buchungskategorie wählen.');
  if (!beleg?.datum) throw new Error('Rechnungsdatum fehlt.');
  const netto = rundeCent(beleg.netto);
  if (!(netto > 0)) throw new Error('Nettobetrag fehlt.');
  const rc = !!beleg.reverseCharge;
  const satz = rc ? 0 : [0, 7, 19].includes(Number(beleg.steuersatz)) ? Number(beleg.steuersatz) : 19;
  const steuer = rc ? 0 : rundeCent(beleg.steuer);
  const nummer = String(beleg.rechnungsnummer || '').trim().slice(0, 60) || `ohne Nr. ${beleg.datum}`;
  return {
    type: 'purchaseinvoice',
    voucherNumber: nummer,
    voucherDate: beleg.datum,
    ...(/^\d{4}-\d{2}-\d{2}$/.test(beleg.faelligAm || '') ? { dueDate: beleg.faelligAm } : {}),
    taxType: 'net',
    useCollectiveContact: true,
    totalGrossAmount: rundeCent(netto + steuer),
    totalTaxAmount: steuer,
    voucherItems: [{ amount: netto, taxAmount: steuer, taxRatePercent: satz, categoryId }],
    remark: [`Crafturio: ${beleg.lieferant || 'Lieferant'}`, beleg.kommission ? `Kommission ${beleg.kommission}` : '', rc ? 'Steuerschuldnerschaft des Leistungsempfängers (§ 13b UStG)' : ''].filter(Boolean).join(' – ').slice(0, 1000),
  };
}

/**
 * Abgleich der Eingangsrechnungen mit den Lexware-Einkaufsbelegen:
 *  - fehlt: in Crafturio, noch nicht in Lexware
 *  - bezahlt: in Lexware bezahlt, in Crafturio offen -> als bezahlt übernehmen
 *  - stimmt: Anzahl ohne Abweichung
 */
export function abgleichEingang(belege = [], lexListe = []) {
  const lexNachId = new Map(lexListe.map((v) => [v.id, v]));
  const g = { fehlt: [], bezahlt: [], stimmt: 0 };
  for (const b of belege) {
    if (!b || b._geloescht) continue;
    const lex = b.lexwareId ? lexNachId.get(b.lexwareId) : null;
    if (!b.lexwareId) { g.fehlt.push({ beleg: b }); continue; }
    if (!lex) continue; // in Lexware gelöscht oder (noch) nicht in der Liste
    if (b.status !== 'bezahlt' && LEX_BEZAHLT.includes(lex.voucherStatus)) g.bezahlt.push({ beleg: b, lex });
    else g.stimmt++;
  }
  return g;
}

// ---------------------------------------------------------------------------
// Täglicher Abgleich (nur lesen): höchstens einmal am Tag je Gerät, Ergebnis
// als Kurzfassung für „Braucht dich“. Übernommen wird weiter nur auf Klick.
// ---------------------------------------------------------------------------
export const LEX_TAEGLICH_KEY = 'kk-lex-taeglich';

/** Kurzfassung eines Abgleichs (Zahlen je Thema). */
export function lexKurz(ausgang, eingang) {
  const n = (l) => (Array.isArray(l) ? l.length : 0);
  return {
    zahlungen: n(ausgang?.zahlung) + n(eingang?.bezahlt),
    fehlt: n(ausgang?.fehlt) + n(eingang?.fehlt),
    abweichungen: n(ausgang?.betrag) + n(ausgang?.nurCrafturioBezahlt) + n(ausgang?.storniertLexware) + n(ausgang?.storniertCrafturio),
  };
}

/** Ist heute schon abgeglichen? (gemerkt: { tag, kurz, am }) */
export function lexHeuteFaellig(gemerkt, heute) {
  return !gemerkt || typeof gemerkt !== 'object' || gemerkt.tag !== heute;
}

/** Text für „Braucht dich“ oder null, wenn nichts zu tun ist. */
export function lexHinweis(kurz) {
  if (!kurz) return null;
  const teile = [];
  if (kurz.zahlungen) teile.push(`${kurz.zahlungen} ${kurz.zahlungen === 1 ? 'Zahlung' : 'Zahlungen'} zu übernehmen`);
  if (kurz.fehlt) teile.push(`${kurz.fehlt} ${kurz.fehlt === 1 ? 'Beleg fehlt' : 'Belege fehlen'} in Lexware`);
  if (kurz.abweichungen) teile.push(`${kurz.abweichungen} ${kurz.abweichungen === 1 ? 'Abweichung' : 'Abweichungen'}`);
  return teile.length ? { titel: kurz.zahlungen ? 'In Lexware bezahlt – Zahlungen übernehmen' : 'Lexware-Abgleich prüfen', sub: teile.join(' · '), warn: !!kurz.zahlungen } : null;
}
