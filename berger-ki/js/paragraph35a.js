// Lohnanteil nach § 35a EStG (Handwerkerleistungen): Arbeits-, Fahrt- und
// Maschinenkosten getrennt vom Material ausweisen; Jahresbescheinigung je Kunde.

import { positionsBetrag, nachlassVon, artVon, istNachlass } from './logik.js';

export const P35A_HINWEIS = 'Privatkunden können 20 % der Arbeitskosten (Lohn, Fahrt- und Maschinenkosten inkl. USt, ohne Material) von höchstens 6.000 € im Jahr, also bis zu 1.200 €, von der Steuer abziehen (§ 35a Abs. 3 EStG). Voraussetzung: Rechnung und unbare Zahlung (Überweisung, Karte – keine Barzahlung), Leistung im Haushalt bzw. auf dem Grundstück, kein Neubau, nicht für öffentlich geförderte Maßnahmen (z. B. KfW, BEG) und nicht bei Betriebsausgaben. Mieter und Wohnungseigentümer bekommen den Anteil über die Nebenkosten- bzw. Hausgeldabrechnung. Keine Steuerberatung.';
export const P35A_SATZ = 20;
export const P35A_MAX = 6000;

const r2 = (n) => Math.round(n * 100) / 100;
const FAHRT_MASCHINE = /anfahrt|fahrt|fahrzeug|maschin|ger(ä|ae)t|hubsteiger|hubarbeitsb|bohrhammer|kernbohr|entsorg|stunde|std\./i;

/** Begünstigte Position? (Arbeit, oder Sonstiges mit Fahrt/Maschine/Entsorgung; pos.lohnanteil überschreibt). */
export function istArbeitskosten(pos) {
  if (!pos || istNachlass(pos)) return false;
  if (pos.lohnanteil === false) return false;
  if (pos.lohnanteil === true) return true;
  const art = artVon(pos);
  if (art === 'arbeit') return true;
  if (art === 'sonstiges') return FAHRT_MASCHINE.test(`${pos.bezeichnung || ''} ${pos.einheit || ''}`);
  return false;
}

/** Arbeitsanteil eines Belegs: { netto, steuer, brutto, materialBrutto, anteil }. */
export function arbeitsanteil(beleg = {}) {
  const pos = beleg.positionen || [];
  const satz = beleg.kleinunternehmer ? 0 : (Number(beleg.steuersatz ?? 19) || 0);
  const gesamt = pos.reduce((n, p) => n + positionsBetrag(p), 0);
  let arbeit = pos.filter(istArbeitskosten).reduce((n, p) => n + positionsBetrag(p), 0);
  const nl = nachlassVon(pos);
  if (nl?.betrag && gesamt > 0) arbeit -= (nl.betrag * arbeit) / gesamt;
  const netto = r2(Math.max(0, arbeit));
  const steuer = r2((netto * satz) / 100);
  const gesamtNetto = r2(gesamt - (nl?.betrag || 0));
  const f = beleg.storno ? -1 : 1;
  return { netto: f * netto, steuer: f * steuer, brutto: f * r2(netto + steuer), materialBrutto: f * r2((gesamtNetto - netto) * (1 + satz / 100)), anteil: gesamtNetto > 0 ? Math.round((netto / gesamtNetto) * 1000) / 10 : 0 };
}

/** Soll der Hinweis auf die Rechnung? Privatkunde oder ausdrücklich am Kunden eingeschaltet. */
export function zeige35a(kunde, betrieb = {}, beleg = {}) {
  if (betrieb.p35aAus) return false;
  if (beleg.storno || beleg.gutschrift || beleg.steuerart === '13b') return false;
  if (kunde?.p35a === false) return false;
  return !kunde?.firma || kunde?.p35a === true;
}

export function hinweisText(beleg, { en = false } = {}) {
  const a = arbeitsanteil(beleg);
  if (!(a.brutto > 0)) return '';
  const e = (n) => `${r2(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;
  if (en) return '';
  return `Enthaltene Arbeits-, Fahrt- und Maschinenkosten nach § 35a EStG: ${e(a.brutto)} (netto ${e(a.netto)} zzgl. ${e(a.steuer)} USt). Steuerlich begünstigt nur bei unbarer Zahlung.`;
}

const istBar = (b) => b?.zahlart === 'bar' || b?.zahlung?.quelle === 'kasse' || b?.zahlung?.art === 'bar' || (b?.teilzahlungen || []).some((z) => z.art === 'bar' || z.quelle === 'kasse');

/** Jahresbescheinigung: im Jahr bezahlte Rechnungen eines Kunden. */
export function jahresbescheinigung(projekte = [], kunde, jahr) {
  const zeilen = [];
  for (const p of projekte) {
    if (p._geloescht || p.kundeId !== kunde?.id) continue;
    const belege = [...(p.abschlaege || []).filter((a) => a.bezahlt && !a.storno), ...(p.rechnung && p.status === 'bezahlt' ? [p.rechnung] : [])];
    for (const b of belege) {
      const datum = b.bezahltAm || b.zahlung?.datum || (b.teilzahlungen || []).at(-1)?.datum || '';
      if (!String(datum).startsWith(String(jahr))) continue;
      // Schlussrechnung: Abschläge sind schon gezählt → nur die Differenz der Arbeitskosten
      const a = arbeitsanteil(b);
      let brutto = a.brutto;
      if (b === p.rechnung && (b.abschlaege || []).length) {
        const vorher = (p.abschlaege || []).filter((x) => x.bezahlt && !x.storno).reduce((n, x) => n + arbeitsanteil(x).brutto, 0);
        brutto = r2(Math.max(0, brutto - vorher));
      }
      if (!(brutto > 0)) continue;
      zeilen.push({ projekt: p.titel || '', ort: [p.strasse || kunde.strasse, p.ort || kunde.ort].filter(Boolean).join(', '), nummer: b.nummer || '', datum: b.datum || '', bezahltAm: datum, brutto, bar: istBar(b) });
    }
  }
  const summe = r2(zeilen.filter((z) => !z.bar).reduce((n, z) => n + z.brutto, 0));
  return { jahr, kunde, zeilen: zeilen.sort((a, b) => a.bezahltAm.localeCompare(b.bezahltAm)), summe, abzug: r2(Math.min(summe, P35A_MAX) * P35A_SATZ / 100), bar: zeilen.filter((z) => z.bar).length };
}
