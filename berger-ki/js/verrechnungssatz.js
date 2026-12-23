// Stundenverrechnungssatz: was eine produktive Monteurstunde kosten muss,
// damit Löhne, Lohnnebenkosten, Gemeinkosten, Wagnis und Gewinn gedeckt
// sind. Dazu ein Vorschlag für den Materialaufschlag.
// Reine Logik (tests/verrechnungssatz.test.mjs).

export const WOCHEN_JAHR = 52.18;

export const GEMEINKOSTEN = [
  ['miete', 'Miete, Lager, Nebenkosten'],
  ['fahrzeuge', 'Fahrzeuge (Leasing, Sprit, Steuer, Versicherung)'],
  ['versicherung', 'Versicherungen, Beiträge, Kammer'],
  ['buero', 'Büro, Telefon, Software, Steuerbüro'],
  ['werkzeug', 'Werkzeug, Messgeräte, Kleinmaterial'],
  ['werbung', 'Werbung, Website'],
  ['buerokraft', 'Bürokraft (Lohn inkl. Nebenkosten)'],
  ['unternehmerlohn', 'Unternehmerlohn (Inhaber)'],
  ['sonstiges', 'Sonstiges, Zinsen, Abschreibungen'],
];

export const STANDARD = {
  monteure: 2, lohn: 18, wochenstunden: 40, arbeitstage: 5, urlaub: 30, feiertage: 10, krank: 10,
  unproduktiv: 15, lohnnebenkosten: 28, inhaberStunden: 0,
  gemeinkosten: {}, wagnis: 3, gewinn: 7, materialgemeinkosten: 10,
};

const zahl = (v, d = 0) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : d;
  const s = String(v ?? '').trim().replace(/\s|€|%/g, '');
  if (!s) return d;
  // "6.000" = Tausenderpunkt, "12.5" = Dezimalpunkt
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /^-?\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s);
  return Number.isFinite(n) ? n : d;
};
const r2 = (n) => Math.round(n * 100) / 100;
const grenzen = { monteure: [0, 200], lohn: [0, 500], wochenstunden: [1, 80], arbeitstage: [1, 7], urlaub: [0, 100], feiertage: [0, 30], krank: [0, 200],
  unproduktiv: [0, 90], lohnnebenkosten: [0, 150], inhaberStunden: [0, 4000], wagnis: [0, 100], gewinn: [0, 200], materialgemeinkosten: [0, 200] };

/** Eingabe der Gemeinkosten und Inhaber-Stunden: pro Monat (× 12) oder pro Jahr. */
export const ZEITRAEUME = { monat: { titel: 'pro Monat', faktor: 12, kurz: 'Monat' }, jahr: { titel: 'pro Jahr', faktor: 1, kurz: 'Jahr' } };
export const zeitraumVon = (e) => (e?.zeitraum === 'monat' ? 'monat' : 'jahr');

/**
 * Formularwerte (gk_*, inhaberStunden) im gewählten Zeitraum → Jahreswerte.
 * Leere Felder bleiben leer; der Zeitraum wird mitgegeben.
 */
export function jahresWerte(d = {}) {
  const f = ZEITRAEUME[zeitraumVon(d)].faktor;
  const raus = { ...d, zeitraum: zeitraumVon(d) };
  if (f === 1) return raus;
  const mal = (v) => (v === '' || v == null ? v : r2(zahl(v, 0) * f));
  for (const [k] of GEMEINKOSTEN) if (`gk_${k}` in raus) raus[`gk_${k}`] = mal(raus[`gk_${k}`]);
  if ('inhaberStunden' in raus) raus.inhaberStunden = mal(raus.inhaberStunden);
  return raus;
}

/** Jahreswert für die Anzeige im gewählten Zeitraum. */
export const imZeitraum = (jahreswert, zeitraum) => (jahreswert === '' || jahreswert == null ? jahreswert : r2(Number(jahreswert) / ZEITRAEUME[zeitraum === 'monat' ? 'monat' : 'jahr'].faktor));

/** Eingaben prüfen und vervollständigen (Formular oder gespeicherter Stand). */
export function vsEingabe(e = {}) {
  const raus = {};
  for (const [k, [min, max]] of Object.entries(grenzen)) {
    const n = zahl(e[k], STANDARD[k]);
    if (n < min || n > max) throw new Error(`Ungültiger Wert: ${k} (${min}–${max}).`);
    raus[k] = n;
  }
  raus.monteure = Math.round(raus.monteure * 10) / 10;
  const gk = {};
  for (const [k] of GEMEINKOSTEN) {
    const n = zahl(e.gemeinkosten?.[k] ?? e[`gk_${k}`], 0);
    if (n < 0 || n > 10000000) throw new Error('Ungültiger Betrag bei den Gemeinkosten.');
    if (n) gk[k] = r2(n);
  }
  raus.gemeinkosten = gk;
  raus.zeitraum = zeitraumVon(e);
  return raus;
}

/**
 * Rechnung je Jahr:
 * - bezahlte Stunden je Monteur = Wochenstunden × 52,18
 * - Anwesenheit = (Arbeitstage im Jahr − Urlaub − Feiertage − Krankheit) × Stunden je Tag
 * - produktiv (verrechenbar) = Anwesenheit × (1 − unproduktiver Anteil)
 * - Lohnkosten = Stundenlohn × bezahlte Stunden × (1 + Lohnnebenkosten)
 * - Selbstkosten je Stunde = (Lohnkosten + Gemeinkosten) / produktive Stunden
 * - Verrechnungssatz = Selbstkosten × (1 + Wagnis) × (1 + Gewinn)
 */
export function verrechnungssatz(eingabe = {}) {
  const e = vsEingabe(eingabe);
  const stdTag = e.wochenstunden / e.arbeitstage;
  const bezahlt = e.wochenstunden * WOCHEN_JAHR;
  const tageJahr = e.arbeitstage * WOCHEN_JAHR;
  const anwesendTage = Math.max(0, tageJahr - e.urlaub - e.feiertage - e.krank);
  const anwesend = anwesendTage * stdTag;
  const produktivJe = anwesend * (1 - e.unproduktiv / 100);
  const lohnJe = e.lohn * bezahlt * (1 + e.lohnnebenkosten / 100);
  const lohnkosten = lohnJe * e.monteure;
  const gemeinkosten = Object.values(e.gemeinkosten).reduce((s, n) => s + n, 0);
  const produktiv = produktivJe * e.monteure + e.inhaberStunden;
  if (!(produktiv > 0)) {
    return { eingabe: e, ok: false, fehler: 'Keine produktiven Stunden – bitte Monteure oder Stunden des Inhabers eintragen.', lohnkosten: r2(lohnkosten), gemeinkosten: r2(gemeinkosten) };
  }
  const kosten = lohnkosten + gemeinkosten;
  const selbstkosten = kosten / produktiv;
  const mitWagnis = selbstkosten * (1 + e.wagnis / 100);
  const satz = mitWagnis * (1 + e.gewinn / 100);
  const materialaufschlag = ((1 + e.materialgemeinkosten / 100) * (1 + e.wagnis / 100) * (1 + e.gewinn / 100) - 1) * 100;
  return {
    eingabe: e, ok: true,
    bezahltJe: r2(bezahlt), anwesendJe: r2(anwesend), produktivJe: r2(produktivJe), produktivQuote: r2(bezahlt ? (produktivJe / bezahlt) * 100 : 0),
    produktiv: Math.round(produktiv), lohnJe: r2(lohnJe), lohnkosten: r2(lohnkosten), gemeinkosten: r2(gemeinkosten), kosten: r2(kosten),
    anteile: { lohn: r2(lohnkosten / produktiv), gemein: r2(gemeinkosten / produktiv), wagnis: r2(mitWagnis - selbstkosten), gewinn: r2(satz - mitWagnis) },
    selbstkosten: r2(selbstkosten), satz: r2(satz), satzGerundet: Math.ceil(satz * 2) / 2,
    materialaufschlag: Math.round(materialaufschlag * 10) / 10,
    umsatzZiel: r2(satz * produktiv),
  };
}

/** Vergleich mit dem Stundensatz, mit dem heute kalkuliert wird. */
export function satzVergleich(ergebnis, aktuell) {
  const a = zahl(aktuell, 0);
  if (!ergebnis?.ok || !(a > 0)) return null;
  const diff = r2(a - ergebnis.satz);
  return {
    aktuell: a, diff, deckt: a >= ergebnis.selbstkosten, reicht: diff >= 0,
    jahr: Math.round(diff * ergebnis.produktiv),
    text: diff >= 0
      ? `Dein Satz liegt ${diff.toFixed(2).replace('.', ',')} € über dem Zielwert.`
      : a >= ergebnis.selbstkosten
        ? `Dein Satz deckt die Kosten, aber es fehlen ${(-diff).toFixed(2).replace('.', ',')} € je Stunde für Wagnis und Gewinn.`
        : `Dein Satz deckt nicht einmal die Kosten: Es fehlen ${r2(ergebnis.selbstkosten - a).toFixed(2).replace('.', ',')} € je Stunde.`,
  };
}

/**
 * Vorschläge aus vorhandenen Daten: Monteure und Durchschnittslohn aus der
 * Mitarbeiterakte (Stundenlohn), Gemeinkosten aus Eingangsrechnungen ohne
 * Projekt der letzten 12 Monate (Art „Sonstiges“).
 */
export function vsVorschlag({ mitarbeiter = [], belege = [], heute }) {
  const aktiv = mitarbeiter.filter((m) => m && !m._geloescht && !m.ausgeschieden && !(m.austrittsdatum && m.austrittsdatum < heute));
  const mitLohn = aktiv.filter((m) => m.lohnart === 'stunde' && Number(m.lohn) > 0);
  const vor = `${Number(heute.slice(0, 4)) - 1}${heute.slice(4)}`;
  const gk = belege.filter((b) => b && !b._geloescht && b.art === 'sonstiges' && !b.projektId && b.datum > vor && b.datum <= heute);
  return {
    monteure: aktiv.length,
    lohn: mitLohn.length ? r2(mitLohn.reduce((s, m) => s + Number(m.lohn), 0) / mitLohn.length) : null,
    lohnAnzahl: mitLohn.length,
    gemeinkostenBelege: r2(gk.reduce((s, b) => s + (Number(b.netto) || 0), 0)),
    belegAnzahl: gk.length,
  };
}
