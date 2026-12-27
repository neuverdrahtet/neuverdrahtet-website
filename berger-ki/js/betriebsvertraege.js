// Betriebsverträge & Versicherungen: Beitrag, Laufzeit, Kündigungsfrist,
// Erinnerung vor der Frist, Fixkosten-Übersicht, Übergabe an die
// Liquiditätsvorschau. Gespeichert in betrieb.betriebsvertraege.

export const BV_ARTEN = [
  ['versicherung', 'Versicherung', '🛡'],
  ['leasing', 'Leasing / Finanzierung', '🚐'],
  ['software', 'Software / Abo', '💻'],
  ['telefon', 'Telefon / Internet', '📞'],
  ['miete', 'Miete / Pacht', '🏠'],
  ['energie', 'Strom / Gas / Wasser', '⚡'],
  ['wartung', 'Wartung / Service', '🔧'],
  ['mitglied', 'Mitgliedschaft / Beitrag', '🤝'],
  ['sonstiges', 'Sonstiges', '📄'],
];
export const BV_NAME = Object.fromEntries(BV_ARTEN.map(([k, t]) => [k, t]));
export const BV_ICON = Object.fromEntries(BV_ARTEN.map(([k, , i]) => [k, i]));
export const BV_INTERVALLE = { monatlich: 1, quartal: 3, halbjahr: 6, jaehrlich: 12 };
export const BV_INTERVALL_NAME = { monatlich: 'monatlich', quartal: 'vierteljährlich', halbjahr: 'halbjährlich', jaehrlich: 'jährlich' };
export const BV_HINWEIS = 'Die App rechnet nur mit den eingetragenen Angaben – Laufzeit und Kündigungsfrist bitte im Vertrag prüfen. Keine Rechtsberatung.';
// Welche Versicherung passt zu welchem Schaden (Runde 12: Schadensmeldung)?
const SCHADEN_SUCHE = { kunde: /haftpflicht/i, fahrzeug: /kfz|kasko|fahrzeug|flotte|auto/i, werkzeug: /elektronik|inventar|werkzeug|geräte|maschinen|sach|inhalt/i };

const text = (v, n = 200) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const rund = (n) => Math.round(n * 100) / 100;
const zahl = (v) => (v === undefined || v === null || v === '' ? NaN : Number(String(v).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')));

export function plusMonate(s, n) {
  const [j, m, t] = s.split('-').map(Number);
  const ziel = new Date(Date.UTC(j, m - 1 + n, 1, 12));
  const letzter = new Date(Date.UTC(ziel.getUTCFullYear(), ziel.getUTCMonth() + 1, 0, 12)).getUTCDate();
  return `${ziel.getUTCFullYear()}-${String(ziel.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(t, letzter)).padStart(2, '0')}`;
}

/** Vertrag prüfen. */
export function bvAusEingabe(d = {}, { id } = {}) {
  const art = BV_NAME[d.art] ? d.art : 'sonstiges';
  const anbieter = text(d.anbieter, 80);
  const bezeichnung = text(d.bezeichnung, 100);
  if (!anbieter && !bezeichnung) throw new Error('Bitte Anbieter oder Bezeichnung angeben.');
  const beitrag = zahl(d.beitrag);
  if (!(beitrag >= 0) || beitrag > 1e6) throw new Error('Bitte den Beitrag als Betrag angeben.');
  const intervall = BV_INTERVALLE[d.intervall] ? d.intervall : 'monatlich';
  for (const [k, t] of [['naechsteZahlung', 'nächste Zahlung'], ['laufzeitBis', 'Laufzeit bis'], ['beginn', 'Beginn'], ['gekuendigtAm', 'Gekündigt am']]) {
    if (d[k] && !istDatum(d[k])) throw new Error(`Das Datum „${t}“ ist ungültig.`);
  }
  const frist = d.kuendigungsfrist === '' || d.kuendigungsfrist === undefined ? 3 : Number(d.kuendigungsfrist);
  const verl = d.verlaengerung === '' || d.verlaengerung === undefined ? 12 : Number(d.verlaengerung);
  if (!Number.isInteger(frist) || frist < 0 || frist > 36) throw new Error('Kündigungsfrist bitte in Monaten (0–36).');
  if (!Number.isInteger(verl) || verl < 0 || verl > 120) throw new Error('Verlängerung bitte in Monaten (0 = endet automatisch).');
  return {
    id: String(d.id || id), art, anbieter, bezeichnung, vertragsnummer: text(d.vertragsnummer, 60), beitrag: rund(beitrag), intervall,
    naechsteZahlung: d.naechsteZahlung || '', beginn: d.beginn || '', laufzeitBis: d.laufzeitBis || '', kuendigungsfrist: frist, verlaengerung: verl,
    gekuendigtAm: d.gekuendigtAm || '', ansprechpartner: text(d.ansprechpartner, 120), notiz: text(d.notiz, 500), inLiquiditaet: d.inLiquiditaet !== false && d.inLiquiditaet !== '' && d.inLiquiditaet !== 'nein',
  };
}

export const bvTitel = (v) => [v.bezeichnung, v.anbieter].filter(Boolean).join(' – ') || BV_NAME[v.art];

/** Aktuelles Laufzeitende (verlängert sich automatisch, solange nicht gekündigt). */
export function aktuellesEnde(v, heute) {
  if (!istDatum(v.laufzeitBis)) return '';
  let ende = v.laufzeitBis;
  if (v.gekuendigtAm || !v.verlaengerung) return ende;
  for (let i = 0; i < 200 && ende < heute; i++) ende = plusMonate(ende, v.verlaengerung);
  return ende;
}

/** Letzter Tag, an dem die Kündigung beim Anbieter sein muss. */
export function kuendigenBis(v, heute) {
  const ende = aktuellesEnde(v, heute);
  return ende ? plusMonate(ende, -(v.kuendigungsfrist || 0)) : '';
}

/** Verträge, deren Kündigungsfrist in den nächsten tageVorher Tagen endet. */
export function bvFristen(liste = [], heute, { tageVorher = 60 } = {}) {
  const grenze = new Date(`${heute}T12:00:00Z`); grenze.setUTCDate(grenze.getUTCDate() + tageVorher);
  const g = grenze.toISOString().slice(0, 10);
  return liste.filter((v) => !v.gekuendigtAm && istDatum(v.laufzeitBis))
    .map((v) => ({ v, ende: aktuellesEnde(v, heute), bis: kuendigenBis(v, heute) }))
    .filter((x) => x.bis && x.bis >= heute && x.bis <= g)
    .map((x) => ({ ...x, tage: Math.round((Date.parse(`${x.bis}T12:00:00Z`) - Date.parse(`${heute}T12:00:00Z`)) / 864e5) }))
    .sort((a, b) => a.bis.localeCompare(b.bis));
}

/** Gekündigte Verträge, die bald enden (zum Abmelden/Ersatz suchen). */
export function bvEndend(liste = [], heute, { tage = 30 } = {}) {
  const g = new Date(`${heute}T12:00:00Z`); g.setUTCDate(g.getUTCDate() + tage);
  return liste.filter((v) => v.gekuendigtAm && istDatum(v.laufzeitBis) && v.laufzeitBis >= heute && v.laufzeitBis <= g.toISOString().slice(0, 10));
}

export const jahresBeitrag = (v) => rund((v.beitrag || 0) * (12 / (BV_INTERVALLE[v.intervall] || 1)));

/** Fixkosten-Übersicht (laufende Verträge): je Art und gesamt. */
export function bvUebersicht(liste = [], heute) {
  const laufend = liste.filter((v) => !(v.gekuendigtAm && v.laufzeitBis && v.laufzeitBis < heute));
  const jeArt = {};
  for (const v of laufend) jeArt[v.art] = rund((jeArt[v.art] || 0) + jahresBeitrag(v));
  const jahr = rund(laufend.reduce((n, v) => n + jahresBeitrag(v), 0));
  return { anzahl: laufend.length, jahr, monat: rund(jahr / 12), jeArt: Object.entries(jeArt).map(([art, betrag]) => ({ art, betrag })).sort((a, b) => b.betrag - a.betrag) };
}

/** Feste Auszahlungen für die Liquiditätsvorschau (Form wie festePosition). */
export function bvFesteKosten(liste = [], heute = '') {
  return liste.filter((v) => v.inLiquiditaet && v.beitrag > 0 && istDatum(v.naechsteZahlung))
    .map((v) => ({ id: `bv-${v.id}`, text: bvTitel(v).slice(0, 80), betrag: v.beitrag, richtung: 'aus', intervall: v.intervall, ab: v.naechsteZahlung, bis: v.gekuendigtAm ? (aktuellesEnde(v, heute || v.naechsteZahlung) || '') : '' }));
}

/** Passende Versicherung zu einer Schadenart (kunde/fahrzeug/werkzeug). */
export function versicherungFuerSchaden(liste = [], schadenArt, heute = '') {
  const re = SCHADEN_SUCHE[schadenArt] || SCHADEN_SUCHE.kunde;
  const vers = liste.filter((v) => v.art === 'versicherung' && !(v.gekuendigtAm && v.laufzeitBis && heute && v.laufzeitBis < heute));
  return vers.find((v) => re.test(`${v.bezeichnung} ${v.anbieter}`)) || null;
}

/** Kündigungsschreiben (Text-Absätze für briefPdf). */
export function kuendigungText(v, { heute, betrieb = {} } = {}) {
  const ende = aktuellesEnde(v, heute);
  return {
    betreff: `Kündigung ${bvTitel(v)}${v.vertragsnummer ? `, Vertragsnummer ${v.vertragsnummer}` : ''}`,
    absaetze: [
      `hiermit kündigen wir den oben genannten Vertrag fristgerecht zum ${ende ? `${ende.slice(8, 10)}.${ende.slice(5, 7)}.${ende.slice(0, 4)}` : 'nächstmöglichen Termin'}, hilfsweise zum nächstmöglichen Termin.`,
      'Bitte bestätigen Sie uns den Eingang der Kündigung und das Vertragsende schriftlich.',
      'Einer Verlängerung oder Umstellung des Vertrags stimmen wir nicht zu.',
    ],
    gruss: ['Mit freundlichen Grüßen', betrieb.inhaber || betrieb.firmenname || ''],
  };
}
