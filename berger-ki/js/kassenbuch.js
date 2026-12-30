// Kassenbuch für die Barkasse: fortlaufend nummerierte, unveränderbare
// Buchungen (Korrektur nur per Storno-Buchung), Kassenbestand nie negativ,
// Kassensturz mit Zählprotokoll (schließt die Tage davor ab), Monats-
// übersicht und CSV. Reine Logik ohne DOM/Datenbank (tests/kassenbuch.test.mjs).
//
// Richtung: +1 = Geld kommt in die Kasse, -1 = Geld geht hinaus.

export const KASSE_ARTEN = {
  einnahme: { name: 'Einnahme', richtung: 1, steuer: true, icon: '➕' },
  ausgabe: { name: 'Ausgabe', richtung: -1, steuer: true, icon: '➖' },
  einlage: { name: 'Privateinlage', richtung: 1, steuer: false, icon: '👛' },
  entnahme: { name: 'Privatentnahme', richtung: -1, steuer: false, icon: '👛' },
  vonBank: { name: 'Abhebung von der Bank', richtung: 1, steuer: false, icon: '🏦' },
  zurBank: { name: 'Einzahlung auf die Bank', richtung: -1, steuer: false, icon: '🏦' },
  anfang: { name: 'Anfangsbestand', richtung: 1, steuer: false, icon: '🟢' },
  differenz: { name: 'Kassendifferenz', richtung: 1, steuer: false, icon: '⚖️' },
  zaehlung: { name: 'Kassensturz', richtung: 0, steuer: false, icon: '🧮' },
};
export const KASSE_STEUERSAETZE = [19, 7, 0];
// gleiche Schlüssel wie KOSTENARTEN in bwa.js (BWA und EÜR lesen e.kostenart)
export const KASSE_KOSTENARTEN = ['material', 'fremd', 'personal', 'fahrzeug', 'miete', 'versicherung', 'werkzeug', 'buero', 'werbung', 'sonstiges'];
// Scheine und Münzen für das Zählprotokoll (in Euro)
export const STUECKELUNG = [500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01];

const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;
const isoOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
// "1.234,56" / "1234,56" / "1.234" / 12.5 → Zahl
const zahl = (x) => {
  if (typeof x === 'number') return x;
  const t = String(x ?? '').trim().replace(/\s|€/g, '');
  if (t.includes(',')) return Number(t.replace(/\./g, '').replace(',', '.'));
  return Number(/^-?\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t);
};
const datumDe = (s) => String(s || '').split('-').reverse().join('.');
const euro = (n) => `${rund(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;

/** Wirkung einer Buchung auf den Bestand (Storno kehrt um, Zählung 0). */
export function wirkung(e) {
  const art = KASSE_ARTEN[e.art];
  if (!art) return 0;
  const r = e.art === 'differenz' ? (e.betrag < 0 ? -1 : 1) : art.richtung;
  return rund(Math.abs(e.betrag) * r * (e.stornoVon ? -1 : 1));
}

const sortiert = (eintraege) => [...(eintraege || [])].filter((e) => e && KASSE_ARTEN[e.art])
  .sort((a, b) => a.datum.localeCompare(b.datum) || (a.nr || 0) - (b.nr || 0));

/** Buchungen in Reihenfolge (Datum, Nummer) mit laufendem Bestand. */
export function kassenVerlauf(eintraege) {
  let saldo = 0;
  return sortiert(eintraege).map((e) => { saldo = rund(saldo + wirkung(e)); return { ...e, wirkung: wirkung(e), saldo }; });
}

export function kassenBestand(eintraege, bis = null) {
  return rund(sortiert(eintraege).filter((e) => !bis || e.datum <= bis).reduce((s, e) => s + wirkung(e), 0));
}

/** Letzter Kassensturz: Tage vor diesem Datum sind abgeschlossen (am Tag selbst darf weiter gebucht werden). */
export function abgeschlossenBis(eintraege) {
  return sortiert(eintraege).filter((e) => e.art === 'zaehlung' && !e.stornoVon).map((e) => e.datum).pop() || '';
}

/** Tage, an denen der Bestand negativ wäre (darf in einer Barkasse nie vorkommen). */
export function negativeTage(eintraege) {
  const tage = new Map();
  for (const z of kassenVerlauf(eintraege)) tage.set(z.datum, z.saldo);
  return [...tage].filter(([, s]) => s < 0).map(([datum, saldo]) => ({ datum, saldo }));
}

/** IDs bereits stornierter Buchungen. */
export function stornierteIds(eintraege) {
  return new Set((eintraege || []).filter((e) => e.stornoVon).map((e) => e.stornoVon));
}

/**
 * Prüft eine neue Buchung aus dem Formular und liefert den Datensatz.
 * Regeln: Datum nicht in der Zukunft und nach dem letzten Kassensturz,
 * Betrag > 0, Anfangsbestand nur als erste Buchung, Bestand nie negativ.
 */
export function kassenBuchung(d, { id, nr, eintraege = [], heute, jetzt = new Date().toISOString(), von = '', kleinunternehmer = false }) {
  const art = KASSE_ARTEN[d.art];
  if (!art || d.art === 'zaehlung') throw new Error('Bitte die Art der Buchung wählen.');
  if (!isoOk(d.datum)) throw new Error('Bitte ein Datum angeben.');
  if (d.datum > heute) throw new Error('Kassenbuchungen nicht im Voraus – das Datum liegt in der Zukunft.');
  const bis = abgeschlossenBis(eintraege);
  if (bis && d.datum < bis) throw new Error(`Die Kasse ist bis vor dem ${datumDe(bis)} abgeschlossen (Kassensturz). Bitte ein späteres Datum wählen.`);
  const betrag = rund(zahl(d.betrag));
  if (d.art === 'differenz' ? !betrag : !(betrag > 0)) throw new Error('Bitte einen Betrag größer 0 angeben.');
  if (Math.abs(betrag) > 1e7) throw new Error('Der Betrag ist zu groß.');
  const text = String(d.text || '').trim().slice(0, 200);
  if (!text && d.art !== 'anfang') throw new Error('Bitte angeben, wofür (Buchungstext).');
  if (d.art === 'anfang' && (eintraege || []).some((e) => !e.stornoVon && !stornierteIds(eintraege).has(e.id))) throw new Error('Den Anfangsbestand bitte als erste Buchung erfassen.');
  let steuersatz = 0;
  if (art.steuer) {
    steuersatz = kleinunternehmer ? 0 : Number(d.steuersatz ?? 19);
    if (!KASSE_STEUERSAETZE.includes(steuersatz)) throw new Error('Steuersatz bitte 19 %, 7 % oder 0 %.');
  }
  const e = {
    id, nr, datum: d.datum, art: d.art, betrag, steuersatz, text: text || 'Anfangsbestand',
    belegNr: String(d.belegNr || '').trim().slice(0, 40), projektId: String(d.projektId || ''), erfasstAm: jetzt, erfasstVon: String(von || '').slice(0, 80),
  };
  if (d.art === 'ausgabe' && KASSE_KOSTENARTEN.includes(d.kostenart)) e.kostenart = d.kostenart;
  const bon = kassenbonDatei(d.beleg);
  if (bon) e.beleg = bon;
  pruefeBestand([...eintraege, e]);
  return e;
}

function pruefeBestand(eintraege) {
  const neg = negativeTage(eintraege);
  if (neg.length) throw new Error(`Der Kassenbestand wäre am ${datumDe(neg[0].datum)} negativ (${euro(neg[0].saldo)}). Eine Barkasse kann nicht unter 0 fallen – fehlt eine Einnahme oder Einlage?`);
}

/** Storno einer Buchung: neue Buchung mit Verweis, das Original bleibt erhalten. */
export function stornoBuchung(original, { id, nr, eintraege = [], heute, jetzt = new Date().toISOString(), von = '', grund = '' }) {
  if (!original || original.stornoVon) throw new Error('Diese Buchung kann nicht storniert werden.');
  if (stornierteIds(eintraege).has(original.id)) throw new Error(`Buchung Nr. ${original.nr} ist schon storniert.`);
  if (original.art === 'zaehlung') throw new Error('Einen Kassensturz bitte nicht stornieren – einfach neu zählen.');
  const g = String(grund || '').trim();
  if (!g) throw new Error('Bitte den Grund für das Storno angeben.');
  const bis = abgeschlossenBis(eintraege);
  const datum = heute;
  if (bis && datum < bis) throw new Error('Die Kasse ist abgeschlossen.');
  const e = {
    id, nr, datum, art: original.art, betrag: original.betrag, steuersatz: original.steuersatz || 0,
    text: `Storno Nr. ${original.nr}: ${g}`.slice(0, 200), belegNr: original.belegNr || '', projektId: original.projektId || '',
    stornoVon: original.id, erfasstAm: jetzt, erfasstVon: String(von || '').slice(0, 80),
  };
  pruefeBestand([...eintraege, e]);
  return e;
}

/** Summe eines Zählprotokolls { '50': 2, '0.5': 3 } in Euro. */
export function zaehlSumme(stueck = {}) {
  return rund(STUECKELUNG.reduce((s, w) => s + w * Math.max(0, Math.floor(Number(stueck[String(w)]) || 0)), 0));
}

/**
 * Kassensturz: Ist (gezählt) gegen Soll (Buchbestand). Liefert die Zählung
 * und – bei Abweichung – die Differenzbuchung (vor der Zählung gebucht).
 */
export function kassensturz({ stueck = {}, datum, heute, eintraege = [], ids, nr, jetzt = new Date().toISOString(), von = '' }) {
  if (!isoOk(datum) || datum > heute) throw new Error('Bitte ein Datum bis heute angeben.');
  const bis = abgeschlossenBis(eintraege);
  if (bis && datum < bis) throw new Error(`Es gibt schon einen Kassensturz vom ${datumDe(bis)}.`);
  if (sortiert(eintraege).some((e) => e.datum > datum)) throw new Error('Nach diesem Datum gibt es schon Buchungen – bitte mit dem heutigen Datum zählen.');
  const ist = zaehlSumme(stueck);
  const soll = kassenBestand(eintraege, datum);
  const diff = rund(ist - soll);
  const neu = [];
  let n = nr;
  if (diff) {
    neu.push({ id: ids[0], nr: n++, datum, art: 'differenz', betrag: diff, steuersatz: 0, text: `Kassendifferenz lt. Zählung (${diff > 0 ? 'Überschuss' : 'Fehlbetrag'})`, belegNr: '', projektId: '', erfasstAm: jetzt, erfasstVon: String(von || '').slice(0, 80) });
  }
  const zaehlung = Object.fromEntries(STUECKELUNG.map((w) => [String(w), Math.max(0, Math.floor(Number(stueck[String(w)]) || 0))]).filter(([, c]) => c > 0));
  neu.push({ id: ids[1], nr: n++, datum, art: 'zaehlung', betrag: ist, steuersatz: 0, text: `Kassensturz: gezählt ${euro(ist)}, Buchbestand ${euro(soll)}`, belegNr: '', projektId: '', zaehlung, soll, ist, differenz: diff, erfasstAm: jetzt, erfasstVon: String(von || '').slice(0, 80) });
  return { buchungen: neu, ist, soll, differenz: diff };
}

/** Summen eines Zeitraums: Einnahmen/Ausgaben (brutto, je Steuersatz netto/USt), Bestand am Anfang/Ende. */
export function kassenMonat(eintraege, von, bis) {
  const liste = kassenVerlauf(eintraege).filter((e) => e.datum >= von && e.datum <= bis);
  const s = { anfang: kassenBestand(eintraege.filter((e) => e.datum < von)), ende: kassenBestand(eintraege, bis), ein: 0, aus: 0, saetze: {} };
  for (const e of liste) {
    if (e.wirkung > 0) s.ein = rund(s.ein + e.wirkung); else s.aus = rund(s.aus - e.wirkung);
    if (KASSE_ARTEN[e.art].steuer) {
      const k = `${e.art}-${e.steuersatz}`;
      const brutto = Math.abs(e.betrag) * (e.stornoVon ? -1 : 1); // Storno zieht ab
      const netto = rund(brutto / (1 + (e.steuersatz || 0) / 100));
      const x = s.saetze[k] || (s.saetze[k] = { art: e.art, steuersatz: e.steuersatz, brutto: 0, netto: 0, steuer: 0 });
      x.brutto = rund(x.brutto + brutto); x.netto = rund(x.netto + netto); x.steuer = rund(x.brutto - x.netto);
    }
  }
  return { ...s, liste };
}

const csvFeld = (v) => (/[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const zahlCsv = (n) => rund(n).toFixed(2).replace('.', ',');

/** Kassenbuch als CSV (Semikolon, deutsche Zahlen). */
export function kassenCsv(eintraege, { von = '0000-00-00', bis = '9999-99-99' } = {}) {
  const kopf = ['Nr', 'Datum', 'Art', 'Buchungstext', 'Beleg', 'Einnahme', 'Ausgabe', 'Steuersatz', 'Bestand', 'Storno von Nr', 'Erfasst am', 'Erfasst von'];
  const nrById = Object.fromEntries((eintraege || []).map((e) => [e.id, e.nr]));
  const zeilen = kassenVerlauf(eintraege).filter((e) => e.datum >= von && e.datum <= bis).map((e) => [
    e.nr, datumDe(e.datum), KASSE_ARTEN[e.art].name, e.text, e.belegNr || '', e.wirkung > 0 ? zahlCsv(e.wirkung) : '', e.wirkung < 0 ? zahlCsv(-e.wirkung) : '',
    KASSE_ARTEN[e.art].steuer ? `${e.steuersatz} %` : '', zahlCsv(e.saldo), e.stornoVon ? nrById[e.stornoVon] ?? '' : '', String(e.erfasstAm || '').slice(0, 19).replace('T', ' '), e.erfasstVon || '',
  ]);
  return `\ufeff${[kopf, ...zeilen].map((z) => z.map(csvFeld).join(';')).join('\r\n')}\r\n`;
}

/** Foto/PDF des Kassenbons an der Buchung: nur Ablage-Angaben, gekürzt. */
export function kassenbonDatei(b) {
  if (!b || typeof b !== 'object' || typeof b.url !== 'string' || !b.url) return null;
  const t = (v, n) => String(v ?? '').slice(0, n);
  const r = { url: t(b.url, 2000), pfad: t(b.pfad, 300), name: t(b.name, 120), mime: t(b.mime, 60) };
  if (/^[0-9a-f]{64}$/.test(String(b.sha256 || ''))) r.sha256 = b.sha256;
  return r;
}

/** Was die KI vom Kassenbon gelesen hat → Formularwerte fürs Kassenbuch (Bruttobetrag, Satz, Datum ≤ heute). */
export function kassenbonVorschlag(erkannt, { heute } = {}) {
  if (!erkannt || typeof erkannt !== 'object') return {};
  const n = (v) => {
    if (typeof v === 'number') return v;
    const t = String(v ?? '').trim();
    return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
  };
  const brutto = [n(erkannt.brutto), n(erkannt.netto) + n(erkannt.steuer || 0)].find((x) => Number.isFinite(x) && x > 0);
  const r = {};
  if (brutto) r.betrag = brutto.toFixed(2).replace('.', ',');
  const satz = n(erkannt.steuersatz);
  if (Number.isFinite(satz)) r.steuersatz = String(KASSE_STEUERSAETZE.reduce((a, b) => (Math.abs(b - satz) < Math.abs(a - satz) ? b : a)));
  if (isoOk(erkannt.datum) && (!heute || erkannt.datum <= heute)) r.datum = erkannt.datum;
  const text = String(erkannt.lieferant || '').trim();
  if (text) r.text = text.slice(0, 200);
  const nr = String(erkannt.rechnungsnummer || '').trim();
  if (nr) r.belegNr = nr.slice(0, 40);
  return r;
}

// Geschäft/Positionen → Kostenart. Nur Vorschlag; feste Wörter, keine KI.
const KOSTENART_WOERTER = [
  ['fahrzeug', /\b(tankstelle|tanken|aral|shell|esso|totalenergies|avia|agip|orlen|raiffeisen.?tank|diesel|super ?e?(5|10)|benzin|adblue|waschanlage|autow[aä]sche|parkhaus|parken|parkticket|parkschein|maut|kfz|werkstatt|reifen|atu|pitstop)\b/],
  ['werkzeug', /\b(werkzeug|bohrer|s[aä]geblatt|akku|hilti|makita|bosch ?professional|festool|metabo|wera|knipex|wiha)\b/],
  ['buero', /\b(b[uü]ro(bedarf)?|papier|drucker|toner|tinte|porto|briefmarke|deutsche post|dhl|hermes|staples|mcpaper|software|telefon)\b/],
  ['material', /\b(baumarkt|obi|hornbach|bauhaus|hagebau|toom|globus|hellweg|bauking|w[uü]rth|elektro|kabel|leitung|d[uü]bel|schraube|kleinmaterial|material|sonepar|rexel|zajadacz|hagemeyer|fega|g[uü]delhofer|conrad|reichelt)\b/],
  ['werbung', /\b(werbung|flyer|druckerei|visitenkarte|anzeige)\b/],
];

/** Kostenart-Vorschlag aus dem gelesenen Bon (Geschäft, Positionen, KI-Art). */
export function kassenbonKostenart(erkannt) {
  if (!erkannt || typeof erkannt !== 'object') return '';
  const text = [erkannt.lieferant, ...(Array.isArray(erkannt.positionen) ? erkannt.positionen.map((p) => p?.bezeichnung) : [])]
    .filter(Boolean).join(' ').toLowerCase();
  for (const [art, re] of KOSTENART_WOERTER) if (re.test(text)) return art;
  if (erkannt.art === 'material') return 'material';
  if (erkannt.art === 'fremd') return 'fremd';
  return '';
}

/**
 * Auftrag zum Bon vorschlagen: erst Kommission/Auftragsnummer auf dem Bon (vorschlagNachText),
 * sonst der eine Auftrag, an dem am Bon-Tag gearbeitet wurde oder der eingeplant war.
 * → { projektId, grund } | null
 */
export function kassenbonAuftrag({ datum, projekte = [], zeiten = [], termine = [], ausText = null } = {}) {
  const offen = new Set((projekte || []).filter((p) => p && !p._geloescht && !['abgelehnt', 'storniert'].includes(p.status)).map((p) => p.id));
  if (ausText && offen.has(ausText.id)) return { projektId: ausText.id, grund: 'laut Bon' };
  if (!isoOk(datum)) return null;
  const tag = new Set();
  for (const z of zeiten || []) if (z && !z._geloescht && z.datum === datum && offen.has(z.projektId)) tag.add(z.projektId);
  if (tag.size === 1) return { projektId: [...tag][0], grund: 'Arbeitszeit an dem Tag' };
  if (tag.size > 1) return null;
  for (const t of termine || []) if (t && t.status !== 'storniert' && String(t.start || '').slice(0, 10) === datum && offen.has(t.projektId)) tag.add(t.projektId);
  if (tag.size === 1) return { projektId: [...tag][0], grund: 'Termin an dem Tag' };
  return null;
}

/** Kassenausgabe mit Auftrag → Einkauf für die Nachkalkulation (netto, wie bei Auslagen). */
export function kassenEinkauf(e, { kleinunternehmer = false } = {}) {
  if (!e || e.art !== 'ausgabe' || !e.projektId) return null;
  const brutto = Math.abs(Number(e.betrag) || 0);
  const betrag = kleinunternehmer ? rund(brutto) : rund(brutto / (1 + (Number(e.steuersatz) || 0) / 100));
  return { id: `kasse-${e.id}`, datum: e.datum, art: e.kostenart === 'material' ? 'material' : 'sonstiges', lieferant: String(e.text || 'Kasse').slice(0, 120), text: `Kasse Nr. ${e.nr}${e.belegNr ? ` · ${e.belegNr}` : ''}`, betrag, ausKasse: e.id };
}
