// Runde 33 – Chef-Cockpit: Kennzahlen mit Rechenweg, Unternehmenssimulator,
// Verlustwarnungen und Fertigstellungsprognose je Auftrag.
// Reine Logik ohne DOM – in Node testbar (tests/chefcockpit.test.mjs).
//
// Grundsatz: jede Zahl trägt ihren Rechenweg (formel) und ihre Datenquelle
// (quelle) mit. Umsatz, Zahlungseingang, Gewinn, Deckungsbeitrag, Liquidität
// und Auftragswert werden getrennt ausgewiesen (feld „art“). Planungswerte
// (Steuerreserve, Prognosen) sind als solche gekennzeichnet – keine
// Steuerberatung, keine BWA.

import { alleRechnungsbelege, offenePosten, summen, gruppiereNachArt, auftragsPositionen, nachkalkulation, rundeCent, belegBetraege, dauerMinuten } from './logik.js';
import { deckungsbeitrag } from './deckungsbeitrag.js';
import { fertigOhneRechnung } from './start.js';
import { stundenBudget, sollStunden, istMinuten } from './budget.js';

export const CC_HINWEIS = 'Überblick aus den Daten in der App – nachvollziehbar gerechnet, aber keine Buchhaltung, keine BWA und keine Steuerberatung. Planungswerte sind gekennzeichnet.';

const cent = rundeCent;
const lebt = (p) => p && !p._geloescht;
const imZeitraum = (d, von, bis) => !!d && String(d).slice(0, 10) >= von && String(d).slice(0, 10) <= bis;
const teile = (a, b) => (b ? a / b : null);
const proz = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const euro = (n) => (n === null || n === undefined ? '–' : `${(Math.round(n * 100) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`);
const zahl = (n, s = 1) => (n === null || n === undefined ? '–' : String(Math.round(n * 10 ** s) / 10 ** s).replace('.', ','));

/** Arten der Kennzahlen – damit Umsatz, Zahlung, Gewinn usw. nie vermischt werden. */
export const CC_ARTEN = {
  umsatz: 'Umsatz (gestellte Rechnungen)',
  zahlung: 'Zahlungseingang (Geld auf dem Konto)',
  db: 'Deckungsbeitrag (Erlös minus direkte Kosten)',
  gewinn: 'Ergebnis (Umsatz minus alle Kosten)',
  liquiditaet: 'Liquidität (Kontostand und Vorschau)',
  auftragswert: 'Auftragswert (beauftragt, noch nicht berechnet)',
  kosten: 'Kosten',
  zeit: 'Stunden und Sätze',
  forderung: 'Forderungen',
  plan: 'Planungswerte',
};

function kz(id, titel, wert, einheit, art, formel, quelle, extra = {}) {
  return { id, titel, wert: wert === null || wert === undefined || Number.isNaN(wert) ? null : Math.round(wert * 100) / 100, einheit, art, formel, quelle, ...extra };
}

/** Umsatz eines Projekts im Zeitraum nach Arbeit/Material/Sonstiges aufteilen (Anteile aus den Positionen). */
function umsatzAnteile(p, netto) {
  const g = gruppiereNachArt(auftragsPositionen(p));
  const n = (id) => g.find((x) => x.id === id)?.netto || 0;
  const summe = n('arbeit') + n('material') + n('sonstiges');
  if (!(summe > 0)) return { arbeit: 0, material: 0, sonstiges: netto };
  return { arbeit: netto * n('arbeit') / summe, material: netto * n('material') / summe, sonstiges: netto * n('sonstiges') / summe };
}

/** Zahlungseingänge (Teilzahlungen und Vollzahlungen) im Zeitraum. */
function zahlungen(projekte, von, bis) {
  let s = 0;
  for (const p of projekte) {
    const belege = [...(p.abschlaege || []), ...(p.rechnung ? [p.rechnung] : []), ...(p.archiv || []).map((a) => a.rechnung).filter(Boolean)];
    for (const b of belege) {
      if (b.storno) continue;
      const tz = b.teilzahlungen || [];
      if (tz.length) { for (const z of tz) if (imZeitraum(z.datum, von, bis)) s += Number(z.betrag) || 0; }
      else if (b.bezahlt && imZeitraum(b.bezahltAm || b.zahlung?.datum, von, bis)) s += Number(b.zahlung?.betrag) || belegBetraege(b).zahlbetrag;
    }
  }
  return cent(s);
}

/**
 * Kennzahlen im Zeitraum. Erwartet Vorberechnetes aus den vorhandenen Modulen:
 * bwa (bwa.js, Jahr), produktiv (produktiv.js, Zeitraum), liq (liquiditaetsFazit),
 * vs (verrechnungssatz.js aus der gespeicherten Kalkulationsgrundlage),
 * kapazitaet ({ offenStunden, stundenProWoche }), fahrzeuge ([{ kosten, km }]).
 */
export function kennzahlen({ projekte = [], betrieb = {}, von, bis, heute, bwa = null, produktiv = null, liq = null, vs = null, kapazitaet = null, fahrzeuge = [], mitarbeiterAnzahl = 0, monate = 1 } = {}) {
  const ps = projekte.filter(lebt);
  const liste = [];
  const quelleRe = 'Rechnungen und Abschläge mit Rechnungsdatum im Zeitraum (netto, Stornos abgezogen)';

  // Umsatz
  const belege = alleRechnungsbelege(ps).filter((b) => imZeitraum(b.datum, von, bis));
  const netto = cent(belege.reduce((n, b) => n + (b.art === 'storno' ? -Math.abs(b.netto) : b.netto), 0));
  let arbeit = 0, material = 0;
  const jeProjekt = new Map();
  for (const b of belege) {
    const v = b.art === 'storno' ? -Math.abs(b.netto) : b.netto;
    jeProjekt.set(b.projekt.id, { p: b.projekt, netto: (jeProjekt.get(b.projekt.id)?.netto || 0) + v });
  }
  for (const { p, netto: n } of jeProjekt.values()) { const a = umsatzAnteile(p, n); arbeit += a.arbeit; material += a.material; }
  liste.push(kz('umsatz', 'Nettoumsatz', netto, '€', 'umsatz', 'Summe der Nettobeträge aller Rechnungen und Abschläge im Zeitraum − Stornos/Gutschriften', quelleRe));
  liste.push(kz('umsatz_material', 'Materialumsatz', material, '€', 'umsatz', 'Umsatz je Auftrag × Anteil der Materialpositionen am Auftrag', 'Positionen der Aufträge (Art „Material“)'));
  liste.push(kz('umsatz_arbeit', 'Arbeitsumsatz', arbeit, '€', 'umsatz', 'Umsatz je Auftrag × Anteil der Arbeitspositionen am Auftrag', 'Positionen der Aufträge (Art „Arbeit“)'));

  // Zahlungseingang (getrennt vom Umsatz!)
  liste.push(kz('zahlung', 'Zahlungseingang', zahlungen(ps, von, bis), '€', 'zahlung', 'Summe der gebuchten Zahlungen (Teil- und Vollzahlungen) mit Zahldatum im Zeitraum, brutto', 'Zahlungen an Rechnungen und Abschlägen'));

  // Deckungsbeitrag der im Zeitraum abgerechneten Aufträge
  let db = 0, dbErloes = 0, nAuftraege = 0, dbGeschaetzt = false;
  for (const { p } of jeProjekt.values()) {
    if (!p.rechnung || !imZeitraum(p.rechnung.datum, von, bis)) continue;
    const d = deckungsbeitrag(p, betrieb);
    db += d.db; dbErloes += d.erloes; nAuftraege += 1;
    dbGeschaetzt ||= Object.values(d.geschaetzt || {}).some((x) => x === true);
  }
  liste.push(kz('db', 'Deckungsbeitrag', db, '€', 'db', 'Σ je abgerechnetem Auftrag: Erlös − Material-EK − Lohnkosten (Stunden × interne Kosten je Std.) − Fremdleistungen', 'Nachkalkulation der Aufträge mit Schlussrechnung im Zeitraum', { hinweis: dbGeschaetzt ? 'Teilweise aus der Kalkulation geschätzt (fehlende Einkäufe oder Zeiten).' : '' }));
  liste.push(kz('db_quote', 'Deckungsbeitragsquote', proz(db, dbErloes), '%', 'db', 'Deckungsbeitrag ÷ Erlös der abgerechneten Aufträge × 100', 'wie Deckungsbeitrag'));

  // Kosten und Ergebnis (BWA light, Jahr)
  if (bwa?.summe) {
    const k = bwa.summe.kosten || {};
    const fix = cent((k.miete || 0) + (k.versicherung || 0) + (k.buero || 0) + (k.werbung || 0) + (k.sonstiges || 0) + (k.fahrzeug || 0) + (k.werkzeug || 0) + (k.personal || 0));
    const variabel = cent((k.material || 0) + (k.fremd || 0));
    liste.push(kz('fixkosten', 'Fixkosten', fix, '€', 'kosten', 'Personal + Fahrzeuge + Miete + Versicherungen + Werkzeug + Büro + Werbung + Sonstiges (Jahr bis heute)', 'Eingangsbelege, Kasse und feste Kosten (Einnahmen & Ausgaben)'));
    liste.push(kz('variable', 'Variable Kosten', variabel, '€', 'kosten', 'Material/Wareneinkauf + Fremdleistungen (Jahr bis heute)', 'Eingangsbelege und Kasse'));
    liste.push(kz('personal', 'Personalkosten', k.personal || 0, '€', 'kosten', 'Kostenart „Personal“ (Jahr bis heute)', 'Eingangsbelege und feste Kosten'));
    liste.push(kz('fahrzeug', 'Fahrzeugkosten', k.fahrzeug || 0, '€', 'kosten', 'Kostenart „Fahrzeuge“ (Jahr bis heute)', 'Eingangsbelege, Tankkarten, feste Kosten'));
    liste.push(kz('ergebnis', 'Betriebsergebnis (Vorschau)', bwa.summe.ergebnis, '€', 'gewinn', 'Umsatz − alle erfassten Kosten (Jahr bis heute)', 'Einnahmen & Ausgaben (BWA light)', { hinweis: 'Vorläufig: nur was in der App erfasst ist; Abschreibungen, Abgrenzungen und private Anteile fehlen.' }));
    const pct = Number(betrieb.steuerreserveProzent ?? 30) || 0;
    liste.push(kz('steuerreserve', 'Steuerreserve (Planungswert)', Math.max(0, bwa.summe.ergebnis) * pct / 100, '€', 'plan', `max(0, Betriebsergebnis-Vorschau) × ${pct} % (Einstellung „Steuerreserve“)`, 'Planungswert – keine Steuerberatung', { hinweis: 'Grober Rücklagewert; die tatsächliche Steuer hängt von vielen Faktoren ab.' }));
    const fixMonat = fix / Math.max(1, monate);
    const dbq = teile(db, dbErloes);
    liste.push(kz('mindestumsatz', 'Monatlicher Mindestumsatz', dbq && dbq > 0 ? fixMonat / dbq : null, '€', 'plan', `Fixkosten je Monat (${euro(fixMonat)}) ÷ Deckungsbeitragsquote${dbq ? ` (${zahl(dbq * 100)} %)` : ''}`, 'Fixkosten und Deckungsbeitragsquote', { hinweis: dbq ? '' : 'Braucht abgerechnete Aufträge mit Deckungsbeitrag.' }));
  }

  // Fahrzeuge
  const fzKosten = fahrzeuge.reduce((s, f) => s + (Number(f.kosten) || 0), 0);
  const fzKm = fahrzeuge.reduce((s, f) => s + (Number(f.km) || 0), 0);
  liste.push(kz('kosten_km', 'Kosten pro Kilometer', fzKm > 0 ? fzKosten / fzKm : null, '€/km', 'kosten', 'Fahrzeugkosten im Zeitraum ÷ gefahrene km laut Fahrtenbuch', 'Fahrzeugkosten-Auswertung', { hinweis: fzKm > 0 ? '' : 'Braucht Fahrten im Fahrtenbuch.' }));

  // Je Auftrag / Mitarbeiter
  liste.push(kz('umsatz_auftrag', 'Umsatz pro Auftrag', nAuftraege ? dbErloes / nAuftraege : null, '€', 'umsatz', 'Erlös der abgerechneten Aufträge ÷ Anzahl', `${nAuftraege} Aufträge mit Schlussrechnung im Zeitraum`));
  liste.push(kz('db_auftrag', 'Deckungsbeitrag pro Auftrag', nAuftraege ? db / nAuftraege : null, '€', 'db', 'Deckungsbeitrag ÷ Anzahl abgerechneter Aufträge', 'wie Deckungsbeitrag'));
  liste.push(kz('db_mitarbeiter', 'Deckungsbeitrag pro Mitarbeiter', mitarbeiterAnzahl ? db / mitarbeiterAnzahl : null, '€', 'db', `Deckungsbeitrag ÷ ${mitarbeiterAnzahl || 'Anzahl'} aktive Mitarbeiter`, 'Mitarbeiterliste'));

  // Stunden
  let abrechenbar = 0;
  for (const b of belege) if (b.art !== 'storno') abrechenbar += (gruppiereNachArt(b.beleg.positionen || []).find((g) => g.id === 'arbeit')?.stunden || 0);
  liste.push(kz('std_abrechenbar', 'Abrechenbare Stunden', abrechenbar, 'Std.', 'zeit', 'Σ Stunden der Arbeitspositionen in den Rechnungen des Zeitraums', quelleRe));
  const prodStd = produktiv?.betrieb ? (produktiv.betrieb.auftrag || 0) / 60 : null;
  liste.push(kz('std_produktiv', 'Produktive Stunden', prodStd, 'Std.', 'zeit', 'Σ erfasste Arbeitszeit mit Auftrag (ohne Fahrt, Lager, Büro)', 'Zeiterfassung', { hinweis: produktiv?.betrieb?.quote != null ? `Produktivquote ${produktiv.betrieb.quote} %` : '' }));
  const effektiv = prodStd ? (netto - material) / prodStd : null;
  liste.push(kz('satz_effektiv', 'Effektiver Stundensatz', effektiv, '€/Std.', 'zeit', '(Nettoumsatz − Materialumsatz) ÷ produktive Stunden', 'Umsatz und Zeiterfassung'));
  liste.push(kz('satz_mindest', 'Mindeststundensatz', vs?.ok ? vs.selbstkosten : null, '€/Std.', 'zeit', 'Selbstkosten je produktiver Stunde = (Lohnkosten + Gemeinkosten) ÷ produktive Jahresstunden', 'Stundensatz-Rechner (gespeicherte Kalkulationsgrundlage)', { hinweis: vs?.ok ? `Kalkulierter Satz mit Wagnis und Gewinn: ${euro(vs.satz)}` : 'Bitte den Stundensatz-Rechner ausfüllen.' }));

  // Angebote und Bestand
  const angebote = ps.filter((p) => p.angebot?.datum && imZeitraum(p.angebot.datum, von, bis));
  const angenommen = angebote.filter((p) => ['angenommen', 'gestellt', 'bezahlt'].includes(p.status) || p.rechnung).length;
  const abgelehnt = angebote.filter((p) => p.status === 'abgelehnt').length;
  liste.push(kz('angebotsquote', 'Angebotsquote', proz(angenommen, angenommen + abgelehnt), '%', 'auftragswert', 'angenommene ÷ (angenommene + abgelehnte) Angebote mit Angebotsdatum im Zeitraum', `${angebote.length} Angebote, ${angenommen} angenommen, ${abgelehnt} abgelehnt, Rest offen`));
  const bestand = ps.filter((p) => p.status === 'angenommen' && !p.rechnung && !p.archiviert);
  const bestandWert = bestand.reduce((s, p) => s + summen(auftragsPositionen(p), betrieb).netto - (p.abschlaege || []).filter((a) => !a.storno).reduce((n, a) => n + belegBetraege(a).netto, 0), 0);
  liste.push(kz('auftragsbestand', 'Auftragsbestand', bestandWert, '€', 'auftragswert', 'Σ Nettowert beauftragter, noch nicht schlussgerechneter Aufträge − bereits berechnete Abschläge', `${bestand.length} laufende Aufträge`));

  // Forderungen
  const op = offenePosten(ps, heute);
  liste.push(kz('forderungen', 'Offene Forderungen', op.reduce((s, o) => s + o.betrag, 0), '€', 'forderung', 'Σ offener Rechnungs- und Abschlagsbeträge (brutto) − Teilzahlungen − Gutschriften', `${op.length} offene Belege`));
  const ue = op.filter((o) => o.ueberfaellig > 0);
  liste.push(kz('ueberfaellig', 'Überfällige Forderungen', ue.reduce((s, o) => s + o.betrag, 0), '€', 'forderung', 'davon mit Fälligkeit vor heute', `${ue.length} überfällige Belege`));
  const fertig = ps.filter((p) => fertigOhneRechnung(p, heute));
  const regieStd = ps.reduce((s, p) => s + (p.regieberichte || []).filter((r) => r.unterschrift && !r.abgerechnet).reduce((n, r) => n + (Number(r.stunden) || (r.positionen || []).filter((x) => x.art === 'arbeit').reduce((m, x) => m + (Number(x.menge) || 0), 0)), 0), 0);
  const nichtAbgerechnet = fertig.reduce((s, p) => s + summen(auftragsPositionen(p), betrieb).netto, 0) + regieStd * (Number(betrieb.stundensatz) || 0);
  liste.push(kz('nicht_abgerechnet', 'Nicht abgerechnete Leistungen', nichtAbgerechnet, '€', 'auftragswert', 'Nettowert fertiger Aufträge ohne Rechnung + unterschriebene, offene Regiestunden × Stundensatz', `${fertig.length} fertige Aufträge, ${zahl(regieStd)} Regiestunden`));

  // Liquidität und Auslastung
  if (liq) liste.push(kz('liquiditaet', 'Liquidität (tiefster Stand 13 Wochen)', liq.tiefster ?? liq.minimum ?? null, '€', 'liquiditaet', 'Kontostand + erwartete Eingänge − erwartete Ausgaben je Woche; angezeigt: der tiefste Stand', 'Liquiditätsvorschau', { hinweis: liq.text || '' }));
  if (kapazitaet) {
    const wochen = kapazitaet.stundenProWoche > 0 ? kapazitaet.offenStunden / kapazitaet.stundenProWoche : null;
    liste.push(kz('auslastung', 'Auslastungsprognose', wochen, 'Wochen', 'plan', `offene Auftragsstunden (${zahl(kapazitaet.offenStunden)}) ÷ verfügbare Stunden je Woche (${zahl(kapazitaet.stundenProWoche)})`, 'Auftragsbestand und Kapazität', { hinweis: wochen === null ? '' : wochen < 2 ? 'Weniger als zwei Wochen Arbeit im Bestand.' : '' }));
  }
  return liste;
}

// ---------------------------------------------------------------------------
// Unternehmenssimulator
// ---------------------------------------------------------------------------

export const SIM_FRAGEN = {
  mitarbeiter: 'Kann ich mir einen weiteren Mitarbeiter leisten?',
  stundensatz: 'Welchen Stundensatz benötige ich?',
  auftraege: 'Wie viele Aufträge benötige ich monatlich?',
  gehalt: 'Wie wirkt sich eine Gehaltserhöhung aus?',
  fahrzeug: 'Was kostet ein weiteres Fahrzeug?',
  klein_gross: 'Sind Kleinaufträge rentabler als Großprojekte?',
  auftraggeber: 'Welcher Auftraggeber ist am wirtschaftlichsten?',
  material: 'Wie verändert sich der Gewinn bei steigenden Materialkosten?',
};

const n = (x, d = 0) => { const v = Number(String(x ?? '').replace(',', '.')); return Number.isFinite(v) ? v : d; };

/**
 * Eine Simulationsfrage rechnen. Liefert { frage, ergebnis (Satz), zahlen: [[Bezeichnung, Wert]], formel, annahmen }.
 * Alle Annahmen stehen offen im Ergebnis; nichts wird gespeichert oder geändert.
 */
export function simuliere(art, e = {}, basis = {}) {
  const satz = n(e.stundensatz, basis.stundensatz || 0);
  const r = (ergebnis, zahlen, formel, annahmen = []) => ({ frage: SIM_FRAGEN[art], ergebnis, zahlen, formel, annahmen });
  switch (art) {
    case 'mitarbeiter': {
      const lohn = n(e.lohn, 18), std = n(e.wochenstunden, 40), lnk = n(e.lohnnebenkosten, 25), quote = n(e.produktiv, 75), ausl = n(e.auslastung, 80);
      const bezahlt = std * 52.18;
      const kosten = lohn * bezahlt * (1 + lnk / 100) + n(e.zusatzkosten, 0);
      const produktivStd = bezahlt * 0.83 * quote / 100; // ~17 % Urlaub, Feiertage, Krankheit
      const erloes = produktivStd * ausl / 100 * satz;
      const ueberschuss = erloes - kosten;
      const breakeven = produktivStd * satz > 0 ? kosten / (produktivStd * satz) * 100 : null;
      return r(ueberschuss >= 0 ? `Ja, bei ${zahl(ausl, 0)} % Auslastung bleiben rund ${euro(ueberschuss)} im Jahr (vor Material und Gemeinkosten-Anteil).` : `Bei ${zahl(ausl, 0)} % Auslastung fehlen rund ${euro(-ueberschuss)} im Jahr.`,
        [['Kosten je Jahr', euro(kosten)], ['Produktive Stunden je Jahr', zahl(produktivStd, 0)], ['Erlös je Jahr (Arbeit)', euro(erloes)], ['Nötige Auslastung (Break-even)', breakeven === null ? '–' : `${zahl(breakeven, 0)} %`]],
        'Kosten = Lohn × Wochenstunden × 52,18 × (1 + Lohnnebenkosten) + Zusatzkosten; Erlös = bezahlte Std. × 83 % × Produktivquote × Auslastung × Stundensatz',
        ['83 % der bezahlten Stunden sind Anwesenheit (Urlaub, Feiertage, Krankheit abgezogen)', `Stundensatz ${euro(satz)}`, 'Materialerlös und zusätzliche Gemeinkosten (Fahrzeug, Werkzeug) nicht berücksichtigt, außer als Zusatzkosten']);
    }
    case 'stundensatz': {
      const kosten = n(e.fixkosten, basis.fixkostenJahr || 0) + n(e.personalkosten, 0);
      const gewinn = n(e.zielgewinn, 0);
      const std = n(e.produktivStunden, basis.produktivStundenJahr || 0);
      const noetig = std > 0 ? (kosten + gewinn) / std : null;
      return r(noetig === null ? 'Bitte produktive Stunden je Jahr angeben.' : `Du brauchst mindestens ${euro(noetig)} je produktiver Stunde${satz ? ` – heute kalkulierst du mit ${euro(satz)}` : ''}.`,
        [['Kosten + Zielgewinn', euro(kosten + gewinn)], ['Produktive Stunden', zahl(std, 0)], ['Nötiger Stundensatz', euro(noetig)]],
        '(Fixkosten + Personalkosten + Zielgewinn) ÷ produktive Stunden je Jahr',
        ['Material wird mit eigenem Aufschlag berechnet und trägt hier nichts bei', 'Ausführlich mit Lohngruppen: Stundensatz-Rechner']);
    }
    case 'auftraege': {
      const mindest = n(e.mindestumsatz, basis.mindestumsatz || 0);
      const schnitt = n(e.umsatzJeAuftrag, basis.umsatzJeAuftrag || 0);
      const anzahl = schnitt > 0 ? Math.ceil(mindest / schnitt) : null;
      return r(anzahl === null ? 'Bitte den durchschnittlichen Umsatz je Auftrag angeben.' : `Rund ${anzahl} Aufträge im Monat (bei Ø ${euro(schnitt)} je Auftrag).`,
        [['Mindestumsatz je Monat', euro(mindest)], ['Ø Umsatz je Auftrag', euro(schnitt)], ['Aufträge je Monat', anzahl ?? '–']],
        'Monatlicher Mindestumsatz ÷ Ø Umsatz je Auftrag (aufgerundet)', ['Mindestumsatz = Fixkosten je Monat ÷ Deckungsbeitragsquote']);
    }
    case 'gehalt': {
      const lohnsumme = n(e.lohnsumme, basis.personalkostenJahr || 0);
      const pct = n(e.erhoehung, 3);
      const std = n(e.produktivStunden, basis.produktivStundenJahr || 0);
      const mehr = lohnsumme * pct / 100;
      return r(`${zahl(pct)} % mehr kosten rund ${euro(mehr)} im Jahr${std > 0 ? ` – das sind ${euro(mehr / std)} mehr je produktiver Stunde` : ''}.`,
        [['Mehrkosten je Jahr', euro(mehr)], ['Mehrkosten je Monat', euro(mehr / 12)], ['Nötige Erhöhung des Stundensatzes', std > 0 ? euro(mehr / std) : '–']],
        'Personalkosten je Jahr × Erhöhung; je Stunde: Mehrkosten ÷ produktive Stunden', ['Lohnnebenkosten steigen anteilig mit, wenn sie in der Lohnsumme enthalten sind']);
    }
    case 'fahrzeug': {
      const fix = n(e.leasing, 0) * 12 + n(e.versicherung, 0) + n(e.steuer, 0);
      const km = n(e.kmJahr, 20000), kmKosten = n(e.kmKosten, 0.25);
      const gesamt = fix + km * kmKosten;
      const dbq = n(e.dbQuote, basis.dbQuote ? basis.dbQuote * 100 : 0) / 100;
      return r(`Rund ${euro(gesamt)} im Jahr (${euro(gesamt / 12)} im Monat)${dbq > 0 ? `; dafür sind ${euro(gesamt / dbq)} zusätzlicher Umsatz nötig` : ''}.`,
        [['Feste Kosten je Jahr', euro(fix)], ['Laufende Kosten (km)', euro(km * kmKosten)], ['Gesamt je Jahr', euro(gesamt)], ['Nötiger Mehrumsatz', dbq > 0 ? euro(gesamt / dbq) : '–']],
        'Leasing × 12 + Versicherung + Steuer + km/Jahr × Kosten je km; Mehrumsatz = Kosten ÷ Deckungsbeitragsquote',
        [`Kosten je km ${zahl(kmKosten, 2)} € (Kraftstoff/Strom, Wartung, Reifen)`]);
    }
    case 'klein_gross': {
      const grenze = n(e.grenze, 1500);
      const gruppen = { klein: [], gross: [] };
      for (const p of (basis.projekte || []).filter((x) => lebt(x) && x.rechnung)) {
        const d = deckungsbeitrag(p, basis.betrieb || {});
        if (!(d.erloes > 0)) continue;
        const std = nachkalkulation(p, basis.betrieb || {}).ist.stunden || 0;
        gruppen[d.erloes < grenze ? 'klein' : 'gross'].push({ ...d, std });
      }
      const ausw = (l) => { const e2 = l.reduce((s, x) => s + x.erloes, 0); const d2 = l.reduce((s, x) => s + x.db, 0); const st = l.reduce((s, x) => s + x.std, 0); return { anzahl: l.length, quote: proz(d2, e2), jeStd: st > 0 ? d2 / st : null }; };
      const k = ausw(gruppen.klein), g = ausw(gruppen.gross);
      const besser = k.jeStd !== null && g.jeStd !== null ? (k.jeStd > g.jeStd ? 'Kleinaufträge' : 'Großprojekte') : null;
      return r(besser ? `${besser} bringen bei dir mehr Deckungsbeitrag je Stunde.` : 'Zu wenige abgerechnete Aufträge mit Zeiten für einen Vergleich.',
        [[`Klein (< ${euro(grenze)})`, `${k.anzahl} Aufträge · DB-Quote ${k.quote ?? '–'} % · ${euro(k.jeStd)} DB/Std.`], [`Groß (ab ${euro(grenze)})`, `${g.anzahl} Aufträge · DB-Quote ${g.quote ?? '–'} % · ${euro(g.jeStd)} DB/Std.`]],
        'Je Gruppe: Σ Deckungsbeitrag ÷ Σ Erlös bzw. ÷ Σ Ist-Stunden', ['Nur Aufträge mit Schlussrechnung', 'Fahrzeit zählt mit, soweit sie am Auftrag erfasst ist']);
    }
    case 'auftraggeber': {
      const jeKunde = new Map();
      for (const p of (basis.projekte || []).filter((x) => lebt(x) && x.rechnung && x.kundeId)) {
        const d = deckungsbeitrag(p, basis.betrieb || {});
        const std = nachkalkulation(p, basis.betrieb || {}).ist.stunden || 0;
        const x = jeKunde.get(p.kundeId) || { erloes: 0, db: 0, std: 0, anzahl: 0 };
        jeKunde.set(p.kundeId, { erloes: x.erloes + d.erloes, db: x.db + d.db, std: x.std + std, anzahl: x.anzahl + 1 });
      }
      const name = basis.kundeName || ((id) => id);
      const rang = [...jeKunde.entries()].map(([id, x]) => ({ id, ...x, jeStd: x.std > 0 ? x.db / x.std : null, quote: proz(x.db, x.erloes) }))
        .filter((x) => x.erloes > 0).sort((a, b) => (b.jeStd ?? -1e9) - (a.jeStd ?? -1e9) || b.db - a.db);
      return r(rang.length ? `Am wirtschaftlichsten: ${name(rang[0].id)} (${euro(rang[0].jeStd)} Deckungsbeitrag je Stunde).` : 'Noch keine abgerechneten Aufträge.',
        rang.slice(0, 8).map((x) => [name(x.id), `${x.anzahl} Aufträge · ${euro(x.db)} DB · ${x.quote ?? '–'} % · ${euro(x.jeStd)}/Std.`]),
        'Je Auftraggeber: Σ Deckungsbeitrag ÷ Σ Ist-Stunden (Rangfolge), dazu DB-Quote', ['Nur Aufträge mit Schlussrechnung']);
    }
    case 'material': {
      const einsatz = n(e.materialeinsatz, basis.materialJahr || 0);
      const pct = n(e.anstieg, 10);
      const weiter = n(e.weitergabe, 0);
      const mehr = einsatz * pct / 100;
      const verlust = mehr * (1 - weiter / 100);
      return r(`${zahl(pct)} % teureres Material kostet rund ${euro(mehr)} im Jahr; ${weiter ? `bei ${zahl(weiter, 0)} % Weitergabe an Kunden ` : 'ohne Weitergabe '}sinkt das Ergebnis um ${euro(verlust)}.`,
        [['Materialeinsatz je Jahr', euro(einsatz)], ['Mehrkosten', euro(mehr)], ['Weitergegeben', euro(mehr - verlust)], ['Ergebnis sinkt um', euro(verlust)]],
        'Materialeinsatz × Anstieg × (1 − Weitergabe)', ['Weitergabe z. B. über aktualisierte Preise, Preisgleitklausel oder Kupferzuschlag']);
    }
    default:
      throw new Error('Unbekannte Frage.');
  }
}

// ---------------------------------------------------------------------------
// Verlustwarnungen und Fertigstellungsprognose je Auftrag
// ---------------------------------------------------------------------------

export const VW_ARTEN = {
  stunden: 'Stundenbudget überschritten',
  material: 'Materialbudget überschritten',
  marge: 'Zielmarge unterschritten',
  zusatz: 'Ungeplante Zusatzleistungen',
  nachtrag: 'Nicht freigegebene Nachträge',
  fahrt: 'Übermäßige Fahrtzeiten',
  materialbuchung: 'Fehlende Materialbuchungen',
};

/**
 * Warnungen für einen laufenden Auftrag. teamZeiten: Zeiterfassung (alle Projekte).
 * Grenzwerte aus betrieb.verlustGrenzen { zielMarge, materialPlus, fahrtAnteil } oder Standard 15 / 10 / 20 %.
 */
export function verlustWarnungen(p, { teamZeiten = [], betrieb = {}, jetzt = new Date() } = {}) {
  const w = [];
  if (!lebt(p) || p.status !== 'angenommen' || p.kuendigung) return w;
  const g = { zielMarge: 15, materialPlus: 10, fahrtAnteil: 20, ...(betrieb.verlustGrenzen || {}) };
  const add = (art, text, formel) => w.push({ art, titel: VW_ARTEN[art], text, formel });
  const b = stundenBudget(p, teamZeiten, jetzt);
  if (b && b.prozent >= 100) add('stunden', `${zahl(b.ist)} von ${zahl(b.soll)} Std. verbraucht (${b.prozent} %).`, 'Ist-Stunden (Zeiterfassung + Stundennachweis) ÷ kalkulierte Stunden');
  const nk = nachkalkulation(p, betrieb);
  const einkaeufe = (p.einkaeufe || []).filter((e) => e.art === 'material');
  if (einkaeufe.length && nk.soll.material > 0 && nk.ist.material > nk.soll.material * (1 + g.materialPlus / 100)) {
    add('material', `Material-Einkauf ${euro(nk.ist.material)} statt kalkuliert ${euro(nk.soll.material)} (+${zahl(proz(nk.ist.material - nk.soll.material, nk.soll.material))} %).`, `Σ Material-Einkäufe am Auftrag > kalkulierter Material-EK × (1 + ${g.materialPlus} %)`);
  }
  // Marge mit Prognose (Hochrechnung der Stunden)
  const prog = fertigstellungsPrognose(p, { teamZeiten, betrieb, jetzt });
  if (prog && prog.margePrognose !== null && prog.margePrognose < g.zielMarge) {
    add('marge', `Voraussichtliche Marge ${zahl(prog.margePrognose)} % (Ziel ${g.zielMarge} %).`, 'Prognose: (Erlös − Lohn für hochgerechnete Stunden − Material − Fremd) ÷ Erlös');
  }
  const zus = (p.zusatzarbeiten || []).filter((z) => z.status === 'offen');
  if (zus.length) add('zusatz', `${zus.length} gemeldete Zusatzarbeit${zus.length === 1 ? '' : 'en'} ohne Nachtrag.`, 'Zusatzarbeiten aus der Mitarbeiter-App mit Status „offen“');
  const nt = (p.nachtraege || []).filter((x) => x.status === 'offen');
  if (nt.length) add('nachtrag', `${nt.length} Nachtrag${nt.length === 1 ? '' : 'e'} noch nicht vom Kunden beauftragt (${euro(nt.reduce((s, x) => s + summen(x.positionen || []).netto, 0))} netto).`, 'Nachträge mit Status „Offen“');
  // Fahrtanteil an den Zeiten dieses Auftrags
  const zeiten = teamZeiten.filter((z) => z && !z._geloescht && z.projektId === p.id);
  const fahrtMin = zeiten.filter((z) => /fahrt|anfahrt|unterwegs/i.test(`${z.taetigkeit || ''} ${z.beschreibung || ''}`)).reduce((s, z) => s + (Number(z.dauerMinuten) || 0), 0);
  const alleMin = zeiten.reduce((s, z) => s + (Number(z.dauerMinuten) || 0), 0);
  if (alleMin >= 120 && fahrtMin / alleMin * 100 > g.fahrtAnteil) add('fahrt', `Fahrt ${zahl(fahrtMin / 60)} von ${zahl(alleMin / 60)} Std. (${Math.round(fahrtMin / alleMin * 100)} %).`, `Fahrtzeiten am Auftrag ÷ alle Zeiten am Auftrag > ${g.fahrtAnteil} %`);
  // Fehlende Materialbuchungen: Material kalkuliert, Arbeit zur Hälfte erledigt, aber nichts gebucht
  const soll = sollStunden(p);
  const ist = istMinuten(p, teamZeiten, jetzt) / 60;
  const gebucht = einkaeufe.length || (p.materialEntnahmen || []).length || (p.materialAbgehakt && Object.keys(p.materialAbgehakt).length) || (p.reservierungen || []).some((r) => r.entnommen);
  if (nk.soll.material > 0 && soll > 0 && ist >= soll * 0.5 && !gebucht) add('materialbuchung', `${zahl(ist)} von ${zahl(soll)} Std. gearbeitet, aber noch kein Material am Auftrag gebucht (kalkuliert ${euro(nk.soll.material)} EK).`, 'Ist-Stunden ≥ 50 % der kalkulierten Stunden und keine Einkäufe/Entnahmen am Auftrag');
  return w;
}

/**
 * Fertigstellungsprognose: Fortschritt aus dem Leistungsstand (falls gepflegt),
 * sonst aus Ist-/Soll-Stunden; hochgerechnete Stunden, Enddatum aus dem
 * Arbeitstempo der letzten 14 Tage, Ergebnis mit hochgerechnetem Lohn.
 */
export function fertigstellungsPrognose(p, { teamZeiten = [], betrieb = {}, jetzt = new Date(), leistungsstandProzent = null } = {}) {
  const soll = sollStunden(p);
  if (!(soll > 0)) return null;
  const ist = istMinuten(p, teamZeiten, jetzt) / 60;
  const ls = leistungsstandProzent ?? (p.leistungsstand?.prozent ?? null);
  const fortschritt = ls !== null && ls > 0 ? Math.min(100, ls) : Math.min(100, ist / soll * 100);
  const quelle = ls !== null && ls > 0 ? 'Leistungsstand' : 'Stunden';
  const prognoseStd = quelle === 'Leistungsstand' && fortschritt > 0 ? ist / (fortschritt / 100) : Math.max(soll, ist);
  const rest = Math.max(0, prognoseStd - ist);
  // Tempo: Stunden der letzten 14 Tage an diesem Auftrag
  const heute = jetzt.toISOString().slice(0, 10);
  const grenze = new Date(jetzt.getTime() - 14 * 864e5).toISOString().slice(0, 10);
  const teamIds = new Set(teamZeiten.filter((z) => z && z.projektId === p.id).map((z) => `zt-${z.id}`));
  const jungMin = teamZeiten.filter((z) => z && !z._geloescht && z.projektId === p.id && String(z.datum || z.start || '').slice(0, 10) >= grenze).reduce((s, z) => s + (Number(z.dauerMinuten) || 0), 0)
    + (p.zeiten || []).filter((z) => String(z.datum || '').slice(0, 10) >= grenze && !teamIds.has(z.id)).reduce((s, z) => s + dauerMinuten(z), 0);
  const jeArbeitstag = jungMin / 60 / 10;
  const tage = jeArbeitstag > 0 ? Math.ceil(rest / jeArbeitstag) : null;
  let ende = null;
  if (tage !== null) {
    const d = new Date(`${heute}T12:00:00Z`);
    let t = tage;
    while (t > 0) { d.setUTCDate(d.getUTCDate() + 1); const wd = d.getUTCDay(); if (wd !== 0 && wd !== 6) t--; }
    ende = d.toISOString().slice(0, 10);
  }
  const nk = nachkalkulation(p, betrieb);
  const lohn = prognoseStd * (nk.kostenStunde || 0);
  const kosten = lohn + nk.ist.material + nk.ist.sonstiges;
  const erloes = nk.soll.erloes;
  return {
    soll: Math.round(soll * 10) / 10, ist: Math.round(ist * 10) / 10, fortschritt: Math.round(fortschritt), quelle,
    prognoseStd: Math.round(prognoseStd * 10) / 10, rest: Math.round(rest * 10) / 10, tempo: Math.round(jeArbeitstag * 10) / 10, ende,
    ergebnisPrognose: cent(erloes - kosten), margePrognose: erloes > 0 && nk.kostenStunde > 0 ? Math.round((erloes - kosten) / erloes * 1000) / 10 : null,
    formel: `${quelle === 'Leistungsstand' ? `Ist-Stunden ÷ Leistungsstand (${Math.round(fortschritt)} %)` : 'max(kalkulierte, Ist-Stunden)'} = ${zahl(prognoseStd)} Std.; Rest ÷ Ø Stunden je Arbeitstag der letzten 14 Tage (${zahl(jeArbeitstag)}) = Enddatum; Ergebnis = Erlös − hochgerechneter Lohn − Material − Fremd`,
  };
}
