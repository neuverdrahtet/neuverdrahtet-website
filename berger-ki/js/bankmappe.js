// Bankmappe fürs Kreditgespräch: die Zahlen, nach denen Bank, Leasinggeber
// oder Lieferant fragen – Umsatz der letzten 12 Monate (mit Vorjahr),
// Monatsumsätze, Auftragsbestand, offene Angebote, offene Forderungen und
// Verbindlichkeiten, wiederkehrende Umsätze aus Verträgen, Kundenkonzentration
// und Liquiditätsvorschau. Alles aus vorhandenen Daten, netto, nach
// Rechnungsdatum. Reine Logik (tests/runde19.test.mjs).
import { alleRechnungsbelege, auftragsPositionen, summen, offenePosten, rundeCent, kundenName, belegBetraege } from './logik.js';
import { vertragsUebersicht } from './vertraege.js';

export const BANK_HINWEIS = 'Zusammenstellung aus den Daten der Berger KI Software, netto und ohne Gewähr. Sie ersetzt keine BWA, Summen- und Saldenliste oder den Jahresabschluss deines Steuerbüros – keine Steuerberatung.';

const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const eur = (n) => `${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const prozent = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null);
const pz = (x) => (x === null ? '–' : `${x >= 0 ? '+' : ''}${String(x).replace('.', ',')} %`);

/** Erster Tag des Monats n Monate vor `heute` (n = 0 → aktueller Monat). */
function monatsAnfang(heute, n) {
  const [j, m] = heute.split('-').map(Number);
  const d = new Date(Date.UTC(j, m - 1 - n, 1));
  return d.toISOString().slice(0, 10);
}

const offeneAngebote = (p) => p.angebot && !p.rechnung && ['entwurf', 'gesendet', 'angebot', 'versendet'].includes(p.status || 'entwurf') && p.status !== 'abgelehnt';

/**
 * Kennzahlen und Tabellen für die Bankmappe.
 * liquiditaet: optional { anfang, tiefst: {ende, kw}, ende } aus der Liquiditätsvorschau.
 */
export function bankmappe({ projekte = [], belege = [], vertraege = [], kunden = [], betrieb = {}, heute, liquiditaet = null } = {}) {
  const lebend = projekte.filter((p) => p && !p._geloescht);
  const kundeVon = new Map(kunden.map((k) => [k.id, k]));
  // 12 volle Monate bis Ende Vormonat + laufender Monat getrennt
  const von12 = monatsAnfang(heute, 12);
  const bis12 = monatsAnfang(heute, 0); // exklusiv
  const von24 = monatsAnfang(heute, 24);
  const rb = alleRechnungsbelege(lebend).filter((x) => x.datum);
  const imZeitraum = (von, bis) => rb.filter((x) => x.datum >= von && x.datum < bis);
  const summe = (l) => rundeCent(l.reduce((n, x) => n + x.netto, 0));
  const letzte12 = imZeitraum(von12, bis12);
  const umsatz12 = summe(letzte12);
  const umsatzVor12 = summe(imZeitraum(von24, von12));
  const monate = [];
  for (let n = 12; n >= 1; n -= 1) {
    const von = monatsAnfang(heute, n);
    const bis = monatsAnfang(heute, n - 1);
    const vj = [monatsAnfang(heute, n + 12), monatsAnfang(heute, n + 11)];
    monate.push({ monat: `${MONATE[Number(von.slice(5, 7)) - 1]} ${von.slice(0, 4)}`, von, umsatz: summe(imZeitraum(von, bis)), vorjahr: summe(imZeitraum(vj[0], vj[1])) });
  }
  // Kundenkonzentration (Banken fragen nach Abhängigkeit von Großkunden)
  const jeKunde = new Map();
  for (const x of letzte12) jeKunde.set(x.projekt.kundeId || '', rundeCent((jeKunde.get(x.projekt.kundeId || '') || 0) + x.netto));
  const top = [...jeKunde.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([id, v]) => ({ name: kundenName(kundeVon.get(id)) || 'ohne Kunde', umsatz: v, anteil: umsatz12 > 0 ? Math.round((v / umsatz12) * 1000) / 10 : 0 }));
  const top3Anteil = Math.round(top.slice(0, 3).reduce((n, k) => n + k.anteil, 0) * 10) / 10;
  // Auftragsbestand und Angebote
  const st = { steuersatz: betrieb.steuersatz ?? 19, kleinunternehmer: !!betrieb.kleinunternehmer };
  const auftraege = lebend.filter((p) => (p.status === 'angenommen' || p.angebot?.unterschrift) && !p.rechnung && !p.sammelrechnung)
    .map((p) => ({ p, netto: summen(auftragsPositionen(p), st).netto - rundeCent((p.abschlaege || []).filter((a) => !a.storno).reduce((n, a) => n + belegBetraege(a).netto, 0)) }))
    .filter((x) => x.netto > 0);
  const auftragsbestand = rundeCent(auftraege.reduce((n, x) => n + x.netto, 0));
  const angebote = lebend.filter(offeneAngebote).map((p) => summen(p.ergebnis?.positionen || [], st).netto);
  const angeboteSumme = rundeCent(angebote.reduce((n, x) => n + x, 0));
  // Forderungen und Verbindlichkeiten
  const op = offenePosten(lebend, heute).filter((o) => o.betrag > 0);
  const forderungen = rundeCent(op.reduce((n, o) => n + o.betrag, 0));
  const ueberfaellig30 = rundeCent(op.filter((o) => o.ueberfaellig > 30).reduce((n, o) => n + o.betrag, 0));
  const offeneBelege = belege.filter((b) => !b._geloescht && b.status !== 'bezahlt' && Number(b.brutto) > 0);
  const verbindlichkeiten = rundeCent(offeneBelege.reduce((n, b) => n + Number(b.brutto), 0));
  const vu = vertragsUebersicht(vertraege.filter((v) => !v._geloescht), betrieb, heute);
  const kennzahlen = {
    umsatz12, umsatzVor12, veraenderung: prozent(umsatz12, umsatzVor12), schnittMonat: rundeCent(umsatz12 / 12),
    auftragsbestand, auftraege: auftraege.length, reichweiteMonate: umsatz12 > 0 ? Math.round((auftragsbestand / (umsatz12 / 12)) * 10) / 10 : null,
    angeboteSumme, angebote: angebote.length,
    forderungen, ueberfaellig30, verbindlichkeiten, vertraegeJahr: vu.jahrNetto, vertraege: vu.aktiv, top3Anteil,
  };
  const zeitraum = `${monate[0].monat} – ${monate[11].monat}`;
  const abschnitte = [
    { titel: 'Kennzahlen auf einen Blick', kopf: ['Kennzahl', 'Wert', 'Erläuterung'], zeilen: [
      ['Umsatz netto, letzte 12 Monate', eur(umsatz12), `${zeitraum}; Vorjahreszeitraum ${eur(umsatzVor12)} (${pz(kennzahlen.veraenderung)})`],
      ['Ø Umsatz je Monat', eur(kennzahlen.schnittMonat), 'letzte 12 Monate'],
      ['Auftragsbestand', eur(auftragsbestand), `${auftraege.length} beauftragte Aufträge ohne Schlussrechnung${kennzahlen.reichweiteMonate !== null ? `, reicht rechnerisch ${String(kennzahlen.reichweiteMonate).replace('.', ',')} Monate` : ''}`],
      ['Offene Angebote', eur(angeboteSumme), `${angebote.length} Angebote noch nicht entschieden`],
      ['Offene Forderungen (brutto)', eur(forderungen), `${op.length} Rechnungen/Abschläge, davon über 30 Tage überfällig ${eur(ueberfaellig30)}`],
      ['Offene Verbindlichkeiten (brutto)', eur(verbindlichkeiten), `${offeneBelege.length} Eingangsrechnungen`],
      ['Wiederkehrende Umsätze', eur(vu.jahrNetto), `${vu.aktiv} laufende Wartungs-/Serviceverträge je Jahr`],
      ['Anteil der 3 größten Kunden', `${String(top3Anteil).replace('.', ',')} %`, 'am Umsatz der letzten 12 Monate'],
      ...(liquiditaet ? [['Liquidität (Vorschau)', eur(liquiditaet.anfang), `tiefster Stand in den nächsten Wochen ${eur(liquiditaet.tiefst?.ende)}${liquiditaet.tiefst?.kw ? ` (KW ${liquiditaet.tiefst.kw})` : ''}`]] : []),
    ] },
    { titel: 'Umsatz je Monat (netto)', kopf: ['Monat', 'Umsatz', 'Vorjahr', 'Veränderung'], zeilen: [
      ...monate.map((m) => [m.monat, eur(m.umsatz), eur(m.vorjahr), pz(prozent(m.umsatz, m.vorjahr))]),
      ['Summe', eur(umsatz12), eur(umsatzVor12), pz(kennzahlen.veraenderung)],
    ] },
    { titel: 'Größte Kunden (letzte 12 Monate)', kopf: ['Kunde', 'Umsatz netto', 'Anteil'], zeilen: top.map((k) => [k.name, eur(k.umsatz), `${String(k.anteil).replace('.', ',')} %`]) },
    { titel: 'Auftragsbestand', kopf: ['Auftrag', 'Kunde', 'offen netto'], zeilen: auftraege.sort((a, b) => b.netto - a.netto).slice(0, 15).map((x) => [x.p.titel || x.p.ergebnis?.betreff || 'Auftrag', kundenName(kundeVon.get(x.p.kundeId)) || '', eur(x.netto)]) },
    { titel: 'Offene Forderungen', kopf: ['Beleg', 'Kunde', 'fällig', 'offen'], zeilen: op.sort((a, b) => b.betrag - a.betrag).slice(0, 15).map((o) => [o.beleg.nummer || '', kundenName(kundeVon.get(o.projekt.kundeId)) || '', o.beleg.faelligAm ? o.beleg.faelligAm.split('-').reverse().join('.') : '', `${eur(o.betrag)}${o.ueberfaellig ? ` (${o.ueberfaellig} T. überfällig)` : ''}`]) },
  ];
  return { kennzahlen, monate, top, abschnitte, zeitraum };
}
