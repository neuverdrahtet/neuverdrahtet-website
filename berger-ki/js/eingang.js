// Eingangsrechnungen (Lieferantenrechnungen): erfassen, Projekten zuordnen,
// offen/bezahlt, CSV für das Steuerbüro. Reine Funktionen, ohne DOM.

export const BELEG_ARTEN = [['material', 'Material'], ['fremd', 'Fremdleistung'], ['sonstiges', 'Sonstiges']];
export const BELEG_STEUERSAETZE = [19, 7, 0];

const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;
const zahl = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  const s = String(v ?? '').trim().replace(/\s|€/g, '');
  if (!s) return 0;
  if (s.includes(',')) return Number(s.replace(/\./g, '').replace(',', '.'));
  // "6.000" = Tausenderpunkt (sonst würden daraus 6 €), "12.5" = Dezimalpunkt
  return Number(/^-?\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s);
};
const iso = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
const text = (v, n) => String(v ?? '').trim().slice(0, n);
const norm = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Eingabe (Formular oder KI-Ergebnis) → gespeicherter Beleg. Fehlende Beträge werden
 * aus Steuersatz bzw. den anderen Beträgen ergänzt; netto und Datum sind Pflicht.
 */
export function belegAusEingabe(e = {}, alt = {}) {
  const datum = iso(e.datum);
  if (!datum) throw new Error('Bitte das Rechnungsdatum angeben.');
  const steuersatz = BELEG_STEUERSAETZE.includes(Number(e.steuersatz)) ? Number(e.steuersatz) : 19;
  let netto = zahl(e.netto), steuer = zahl(e.steuer), brutto = zahl(e.brutto);
  if ([netto, steuer, brutto].some((n) => Number.isNaN(n) || n < 0)) throw new Error('Beträge bitte als Zahl angeben, z. B. 119,00.');
  if (!netto && brutto) netto = steuer ? brutto - steuer : brutto / (1 + steuersatz / 100);
  if (!steuer && netto) steuer = brutto > netto ? brutto - netto : netto * steuersatz / 100;
  if (!brutto && netto) brutto = netto + steuer;
  netto = rund(netto); steuer = rund(steuer); brutto = rund(brutto);
  if (!(netto > 0) || netto > 10000000) throw new Error('Bitte den Nettobetrag angeben.');
  const status = e.status === 'bezahlt' ? 'bezahlt' : 'offen';
  return {
    ...alt,
    id: String(alt.id || e.id || ''),
    lieferant: text(e.lieferant, 120),
    rechnungsnummer: text(e.rechnungsnummer, 60),
    datum,
    faelligAm: iso(e.faelligAm),
    netto, steuer, brutto, steuersatz,
    reverseCharge: !!e.reverseCharge,
    art: BELEG_ARTEN.some(([k]) => k === e.art) ? e.art : 'material',
    projektId: text(e.projektId, 64),
    // Fremdleistung: Subunternehmer (subunternehmer.js) und ggf. die Vergabe im Projekt
    subId: e.art === 'fremd' ? text(e.subId, 64) : '',
    vergabeId: e.art === 'fremd' ? text(e.vergabeId, 64) : '',
    // Bauabzugsteuer (§ 48 EStG) einbehalten: Betrag, Auszahlung, Anmeldefrist
    ...(e.bauabzug && e.art === 'fremd' ? { bauabzug: { betrag: rund(e.bauabzug.betrag), auszahlung: rund(e.bauabzug.auszahlung), anmeldenBis: iso(e.bauabzug.anmeldenBis) } } : {}),
    kommission: text(e.kommission, 120),
    notiz: text(e.notiz, 500),
    status,
    bezahltAm: status === 'bezahlt' ? (iso(e.bezahltAm) || iso(alt.bezahltAm) || '') : '',
    positionen: Array.isArray(e.positionen) ? e.positionen.slice(0, e.quelle === 'erechnung' ? 100 : 30) : (alt.positionen || []),
    quelle: ['foto', 'pdf', 'postfach', 'hand', 'erechnung'].includes(e.quelle) ? e.quelle : (alt.quelle || 'hand'),
    // Zusatzangaben aus einer E-Rechnung (XRechnung/ZUGFeRD)
    // Herkunft aus dem Postfach (Gmail-Nachricht und Anhang), damit nichts doppelt übernommen wird
    ...(e.mail && typeof e.mail === 'object' && e.mail.id ? { mail: { id: text(e.mail.id, 64), anhang: text(e.mail.anhang || '', 120) } } : alt.mail ? { mail: alt.mail } : {}),
    ...(e.eRechnung ? { eRechnung: { format: text(e.eRechnung.format, 40), ustId: text(e.eRechnung.ustId, 30), iban: text(e.eRechnung.iban, 40), verwendungszweck: text(e.eRechnung.verwendungszweck, 140), zahlbetrag: rund(e.eRechnung.zahlbetrag) } } : alt.eRechnung ? { eRechnung: alt.eRechnung } : {}),
  };
}

/** Gleiche Rechnung schon erfasst? (Lieferant + Rechnungsnummer, sonst Lieferant + Datum + Betrag) */
export function belegDoppelt(beleg, belege) {
  const l = norm(beleg.lieferant);
  return (belege || []).find((b) => b.id !== beleg.id && !b._geloescht && norm(b.lieferant) === l && (
    (beleg.rechnungsnummer && norm(b.rechnungsnummer) === norm(beleg.rechnungsnummer))
    || (!beleg.rechnungsnummer && b.datum === beleg.datum && rund(b.brutto) === rund(beleg.brutto))
  )) || null;
}

/**
 * Projektvorschlag aus Kommission/Positionen: Projekttitel, Kundenname oder Angebots-/
 * Rechnungsnummer, die auf dem Beleg vorkommt. Nur offene, nicht gelöschte Projekte.
 */
export function projektVorschlag(beleg, projekte, kunden = []) {
  const quelle = norm([beleg.kommission, beleg.notiz, ...(beleg.positionen || []).map((p) => p.bezeichnung)].join(' '));
  if (!quelle) return null;
  const woerter = new Set(quelle.split(' '));
  const kundeById = Object.fromEntries((kunden || []).map((k) => [k.id, k]));
  let best = null;
  for (const p of projekte || []) {
    if (p._geloescht || ['bezahlt', 'abgelehnt', 'storniert'].includes(p.status)) continue;
    let punkte = 0;
    for (const nr of [p.angebot?.nummer, p.rechnung?.nummer, p.auftragsnummer]) if (nr && quelle.includes(norm(nr))) punkte += 10;
    const k = kundeById[p.kundeId];
    const namen = [k?.nachname, k?.firma, k?.name, p.kunde?.name].map(norm).filter((n) => n.length >= 3);
    if (namen.some((n) => quelle.includes(n))) punkte += 4;
    const titel = norm(p.titel || p.angebot?.betreff).split(' ').filter((w) => w.length >= 4);
    punkte += titel.filter((w) => woerter.has(w)).length;
    if (punkte >= 4 && (!best || punkte > best.punkte)) best = { projekt: p, punkte };
  }
  return best?.projekt || null;
}

/** Belege eines Projekts als Einkäufe für die Nachkalkulation (Beträge netto). */
export function belegeAlsEinkaeufe(belege, projektId) {
  return (belege || [])
    .filter((b) => !b._geloescht && projektId && b.projektId === projektId)
    .map((b) => ({ id: `beleg-${b.id}`, datum: b.datum, art: b.art, lieferant: b.lieferant, text: `Eingangsrechnung${b.rechnungsnummer ? ` ${b.rechnungsnummer}` : ''}`, betrag: rund(b.netto), ausBeleg: b.id }));
}

/** Projekt mit Einkäufen aus zugeordneten Eingangsrechnungen (für Nachkalkulation/Auswertung). */
export function mitBelegEinkaeufen(projekt, belege) {
  const extra = belegeAlsEinkaeufe(belege, projekt?.id);
  return extra.length ? { ...projekt, einkaeufe: [...(projekt.einkaeufe || []), ...extra] } : projekt;
}

/** Kennzahlen für die Übersicht. */
export function belegUebersicht(belege, heute) {
  const aktiv = (belege || []).filter((b) => !b._geloescht);
  const offen = aktiv.filter((b) => b.status !== 'bezahlt');
  const ueberfaellig = offen.filter((b) => b.faelligAm && b.faelligAm < heute);
  const monat = String(heute).slice(0, 7);
  return {
    anzahlOffen: offen.length,
    offenBrutto: rund(offen.reduce((n, b) => n + (Number(b.brutto) || 0), 0)),
    anzahlUeberfaellig: ueberfaellig.length,
    ueberfaelligBrutto: rund(ueberfaellig.reduce((n, b) => n + (Number(b.brutto) || 0), 0)),
    monatNetto: rund(aktiv.filter((b) => String(b.datum).startsWith(monat)).reduce((n, b) => n + (Number(b.netto) || 0), 0)),
    ohneProjekt: aktiv.filter((b) => !b.projektId).length,
  };
}

/** Sortierung: offene zuerst nach Fälligkeit, dann bezahlte nach Datum (neueste oben). */
export function sortiereBelege(belege) {
  return (belege || []).slice().sort((a, b) => {
    const ao = a.status !== 'bezahlt', bo = b.status !== 'bezahlt';
    if (ao !== bo) return ao ? -1 : 1;
    if (ao) return (a.faelligAm || a.datum || '9').localeCompare(b.faelligAm || b.datum || '9');
    return String(b.datum).localeCompare(String(a.datum));
  });
}

// Formeln in Tabellenprogrammen verhindern (Lieferantentexte kommen aus fremden Belegen)
const csvFeld = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const betrag = (n) => rund(n).toFixed(2).replace('.', ',');
const deDatum = (d) => (iso(d) ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : '');

/** CSV (Semikolon, deutsch) für Steuerbüro/Buchhaltung. */
export function belegeCsv(belege, projekte = []) {
  const titel = Object.fromEntries((projekte || []).map((p) => [p.id, p.titel || p.angebot?.betreff || '']));
  const kopf = ['Datum', 'Lieferant', 'Rechnungsnummer', 'Art', 'Netto', 'USt-Satz', 'USt', 'Brutto', '§13b', 'Fällig am', 'Status', 'Bezahlt am', 'Projekt', 'Notiz'];
  const art = Object.fromEntries(BELEG_ARTEN);
  const zeilen = (belege || []).filter((b) => !b._geloescht).slice().sort((a, b) => String(a.datum).localeCompare(String(b.datum))).map((b) => [
    deDatum(b.datum), b.lieferant, b.rechnungsnummer, art[b.art] || b.art, betrag(b.netto), `${b.steuersatz} %`, betrag(b.steuer), betrag(b.brutto),
    b.reverseCharge ? 'ja' : '', deDatum(b.faelligAm), b.status === 'bezahlt' ? 'bezahlt' : 'offen', deDatum(b.bezahltAm), titel[b.projektId] || '', b.notiz,
  ]);
  return `\ufeff${[kopf, ...zeilen].map((r) => r.map(csvFeld).join(';')).join('\r\n')}\r\n`;
}


// ---------------------------------------------------------------------------
// Rechnungen im Postfach (Gmail): Suche und Auswahl der noch nicht übernommenen
// ---------------------------------------------------------------------------
/** Gmail-Suche nach Mails mit Rechnungs-Anhang (PDF oder XML) der letzten Tage. */
export function postfachRechnungSuche(tage = 30) {
  return `has:attachment (filename:pdf OR filename:xml) newer_than:${Math.max(1, Math.min(365, Number(tage) || 30))}d -in:sent -in:chats (rechnung OR invoice OR beleg OR gutschrift OR "e-rechnung" OR xrechnung OR zugferd)`;
}

const RECHNUNG_NAME = /(rechnung|invoice|rg[-_ ]?\d|re[-_ ]?\d|beleg|gutschrift|xrechnung|zugferd|factur-x)/i;

/** Passende Anhänge einer Nachricht: PDF/XML, bevorzugt mit Rechnungs-Namen. */
export function rechnungsAnhaenge(anhaenge = []) {
  const passend = (anhaenge || []).filter((a) => a && (a.mime === 'application/pdf' || /xml/.test(a.mime || '') || /\.(pdf|xml)$/i.test(a.name || '')));
  const benannt = passend.filter((a) => RECHNUNG_NAME.test(a.name || ''));
  return benannt.length ? benannt : passend.slice(0, 1);
}

/** Vorschläge: Nachrichten mit Rechnungs-Anhang, die noch keine Eingangsrechnung sind. */
export function postfachVorschlaege(nachrichten = [], belege = [], { ignoriert = [] } = {}) {
  const schon = new Set((belege || []).filter((b) => b?.mail?.id).map((b) => `${b.mail.id}|${b.mail.anhang || ''}`));
  const schonMail = new Set((belege || []).filter((b) => b?.mail?.id).map((b) => b.mail.id));
  const weg = new Set(ignoriert || []);
  const aus = [];
  for (const n of nachrichten || []) {
    if (!n?.id || weg.has(n.id)) continue;
    for (const a of rechnungsAnhaenge(n.anhaenge)) {
      const key = `${n.id}|${a.anhangId || a.name || ''}`;
      if (schon.has(key) || (schonMail.has(n.id) && !a.anhangId)) continue;
      aus.push({ mailId: n.id, anhang: a, von: n.von || '', betreff: n.betreff || '', datum: n.datum || '' });
    }
  }
  return aus;
}
