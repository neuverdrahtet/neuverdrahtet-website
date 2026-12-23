// Berger KI Software - Verträge mit wiederkehrender Rechnung (Wartungsverträge,
// Daueraufträge, Hausmeister-/Reinigungsverträge). Reine Logik ohne DOM/
// Datenbank - in Node testbar (tests/vertraege.test.mjs).
//
// Jede Vertragsrechnung wird ein eigenes Projekt mit normaler Rechnung
// (erstelleRechnung): gleiche lückenlose Nummer, PDF, XRechnung/ZUGFeRD,
// Zahlungseingang und Mahnwesen wie jede andere Rechnung.
// Perioden werden immer vom Vertragsbeginn aus gezählt (Periode k beginnt
// k*Intervall Monate nach dem Start), damit Monatsenden nicht "wandern".
import { erstelleRechnung, summen } from './logik.js';

export const INTERVALLE = {
  monatlich: { name: 'monatlich', monate: 1, proJahr: 12 },
  quartal: { name: 'vierteljährlich', monate: 3, proJahr: 4 },
  halbjahr: { name: 'halbjährlich', monate: 6, proJahr: 2 },
  jaehrlich: { name: 'jährlich', monate: 12, proJahr: 1 },
};
export const ABRECHNUNG = { voraus: 'im Voraus (zu Beginn des Zeitraums)', nachtraeglich: 'nachträglich (nach Ende des Zeitraums)' };
const MAX_NACHHOLEN = 24;
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

const isoOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const teile = (iso) => iso.split('-').map(Number);
const iso = (j, m, t) => `${j}-${String(m).padStart(2, '0')}-${String(t).padStart(2, '0')}`;
const datumDe = (s) => s.split('-').reverse().join('.');

/** Datum + n Monate; Tag wird auf das Monatsende begrenzt (31.01. + 1 → 28./29.02.). */
export function plusMonate(s, n) {
  const [j, m, t] = teile(s);
  const ziel = new Date(j, m - 1 + n, 1, 12);
  const letzter = new Date(ziel.getFullYear(), ziel.getMonth() + 1, 0, 12).getDate();
  return iso(ziel.getFullYear(), ziel.getMonth() + 1, Math.min(t, letzter));
}

export function plusTage(s, n) {
  const [j, m, t] = teile(s);
  const d = new Date(j, m - 1, t + n, 12);
  return iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** Prüft und normalisiert einen Vertrag (aus dem Formular). */
export function vertrag({ id, kundeId = '', titel = '', positionen = [], intervall = 'monatlich', start = '', ende = '', abrechnung = 'voraus', auto = false, aktiv = true, abgerechnet = 0, rechnungen = [], notiz = '', erstelltAm, einplanen = null, geplant = 0, wartungstermine = [], preisanpassung: anpassungEingabe = null, anpassungInformiert = {} }) {
  const name = String(titel || '').trim();
  if (!name) throw new Error('Bitte einen Namen für den Vertrag eingeben (z. B. „Wartungsvertrag Heizungsanlage“).');
  if (!kundeId) throw new Error('Bitte einen Kunden auswählen.');
  if (!INTERVALLE[intervall]) throw new Error('Bitte ein Intervall wählen.');
  if (!ABRECHNUNG[abrechnung]) throw new Error('Bitte die Abrechnungsart wählen.');
  if (!isoOk(start)) throw new Error('Bitte den Vertragsbeginn angeben.');
  if (ende && !isoOk(ende)) throw new Error('Das Vertragsende ist kein gültiges Datum.');
  if (ende && ende < start) throw new Error('Das Vertragsende liegt vor dem Beginn.');
  const pos = positionen.map((p) => ({
    bezeichnung: String(p.bezeichnung || '').trim(), beschreibung: String(p.beschreibung || '').trim(),
    menge: Number(String(p.menge ?? 1).replace(',', '.')), einheit: String(p.einheit || 'pauschal').trim() || 'pauschal',
    einzelpreis: Number(String(p.einzelpreis ?? 0).replace(',', '.')), art: ['arbeit', 'material', 'sonstiges'].includes(p.art) ? p.art : /^std/i.test(String(p.einheit || '').trim()) ? 'arbeit' : 'sonstiges',
  })).filter((p) => p.bezeichnung);
  if (!pos.length) throw new Error('Bitte mindestens eine Position mit Bezeichnung eingeben.');
  for (const p of pos) {
    if (!Number.isFinite(p.menge) || p.menge <= 0) throw new Error(`„${p.bezeichnung}“: Menge bitte als positive Zahl.`);
    if (!Number.isFinite(p.einzelpreis) || p.einzelpreis < 0) throw new Error(`„${p.bezeichnung}“: Preis bitte als Zahl.`);
  }
  return {
    id, kundeId, titel: name.slice(0, 120), positionen: pos, intervall, start, ende: ende || '', abrechnung,
    auto: auto === true || auto === 'on', aktiv: aktiv !== false, abgerechnet: Math.max(0, Math.round(Number(abgerechnet) || 0)),
    rechnungen, notiz: String(notiz || '').trim(), erstelltAm: erstelltAm || new Date().toISOString(),
    einplanen: einplanung(einplanen), geplant: Math.max(0, Math.round(Number(geplant) || 0)), wartungstermine: Array.isArray(wartungstermine) ? wartungstermine : [],
    preisanpassung: preisanpassung(anpassungEingabe, { start }),
    anpassungInformiert: anpassungInformiert && typeof anpassungInformiert === 'object' ? anpassungInformiert : {},
  };
}

// ---------------------------------------------------------------------------
// Wartungstermine automatisch einplanen
// ---------------------------------------------------------------------------
export const EINPLAN_STANDARD = { an: false, versatzTage: 0, vorlaufTage: 28, uhrzeit: '08:00', mitarbeiterIds: [], kundeInformieren: false };
const MAX_EINPLANEN = 6;

/** Prüft die Einplan-Einstellungen eines Vertrags. */
export function einplanung(e) {
  if (!e) return null;
  const zahl = (x, std) => (x === '' || x == null ? std : Number(String(x).replace(',', '.')));
  const versatz = zahl(e.versatzTage, 0);
  const vorlauf = zahl(e.vorlaufTage, 28);
  if (!Number.isInteger(versatz) || versatz < 0 || versatz > 365) throw new Error('Wartung einplanen: Tage nach Beginn des Zeitraums bitte zwischen 0 und 365.');
  if (!Number.isInteger(vorlauf) || vorlauf < 1 || vorlauf > 180) throw new Error('Wartung einplanen: Vorlauf bitte zwischen 1 und 180 Tagen.');
  const uhrzeit = String(e.uhrzeit || '08:00');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(uhrzeit)) throw new Error('Wartung einplanen: Uhrzeit bitte als HH:MM.');
  return {
    an: e.an === true || e.an === 'on', versatzTage: versatz, vorlaufTage: vorlauf, uhrzeit,
    mitarbeiterIds: [...new Set((e.mitarbeiterIds || []).filter(Boolean))].slice(0, 20),
    kundeInformieren: e.kundeInformieren === true || e.kundeInformieren === 'on',
  };
}

const wochentag = (s) => new Date(`${s}T12:00:00`).getDay();
/** Samstag/Sonntag auf den folgenden Montag schieben. */
export function werktag(s) {
  const w = wochentag(s);
  return w === 6 ? plusTage(s, 2) : w === 0 ? plusTage(s, 1) : s;
}

/** Wunschtermin der Wartung im Zeitraum k (nie nach dessen Ende). */
export function wartungsDatum(v, k) {
  const per = periode(v, k);
  const e = v.einplanen || EINPLAN_STANDARD;
  let d = werktag(plusTage(per.von, e.versatzTage || 0));
  if (d > per.bis) d = werktag(per.von);
  return { ...per, datum: d };
}

/**
 * Zeiträume, deren Wartungstermin jetzt angelegt werden soll: Wunschtermin
 * höchstens `vorlaufTage` entfernt. Liegt er schon in der Vergangenheit, wird
 * auf den nächsten Werktag ab morgen geplant; ganz vergangene Zeiträume werden
 * übersprungen (höchstens 6 auf einmal).
 */
export function faelligeWartungen(v, heute) {
  const e = v.einplanen;
  const liste = [];
  if (!v.aktiv || !e?.an) return liste;
  const grenze = plusTage(heute, e.vorlaufTage);
  for (let k = v.geplant || 0; liste.length < MAX_EINPLANEN; k += 1) {
    const w = wartungsDatum(v, k);
    if ((v.ende && w.von > v.ende) || w.datum > grenze) break;
    if (w.bis < heute) continue; // Zeitraum ganz vorbei: nicht nachträglich einplanen
    liste.push(w.datum > heute ? w : { ...w, datum: werktag(plusTage(heute, 1)), nachgeholt: true });
  }
  return liste;
}

/** Nächster noch nicht angelegter Wartungstermin (für die Anzeige). */
export function naechsteWartung(v) {
  if (!v.aktiv || !v.einplanen?.an) return null;
  const w = wartungsDatum(v, v.geplant || 0);
  return v.ende && w.von > v.ende ? null : w;
}

/** Daten für den Plantafel-Termin (werkoraTermin/tafelTermin). */
export function wartungsTerminDaten(v, w, { kunde = null } = {}) {
  const adr = kunde ? [kunde.strasse, [kunde.plz, kunde.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '';
  return {
    titel: `Wartung: ${v.titel}`.slice(0, 120), datum: w.datum, uhrzeit: v.einplanen?.uhrzeit || '08:00', ort: adr,
    mitarbeiterIds: v.einplanen?.mitarbeiterIds || [],
    notizen: [`Wartungsvertrag, Zeitraum ${periodenText(w)}`, ...v.positionen.map((p) => `- ${p.bezeichnung}`), v.notiz ? `Hinweis: ${v.notiz}` : ''].filter(Boolean).join('\n'),
  };
}

/** Vertrag nach dem Einplanen: Zähler weiter, Termin gemerkt (letzte 24). */
export function mitWartungstermin(v, w, terminId) {
  return {
    ...v, geplant: w.k + 1,
    wartungstermine: [...(v.wartungstermine || []), { k: w.k, terminId, datum: w.datum, von: w.von, bis: w.bis }].slice(-24),
  };
}

/** Text der Kunden-Mail zum geplanten Wartungstermin. */
export function wartungsMail({ v, w, kunde = {}, betrieb = {} }) {
  const anrede = kunde.nachname ? `Guten Tag ${[kunde.anrede, kunde.nachname].filter(Boolean).join(' ')}` : 'Guten Tag';
  return {
    betreff: `Wartungstermin am ${datumDe(w.datum)} – ${v.titel}`,
    text: `${anrede},\n\nfür Ihren Vertrag „${v.titel}“ haben wir die nächste Wartung für ${['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][wochentag(w.datum)]}. ${datumDe(w.datum)} ab ${v.einplanen?.uhrzeit || '08:00'} Uhr eingeplant.\n\nPasst Ihnen der Termin nicht, antworten Sie einfach auf diese E-Mail${betrieb.telefon ? ` oder rufen Sie uns an: ${betrieb.telefon}` : ''}.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname || ''}`.trim(),
  };
}

/** Zeitraum der Periode k (0 = erste). */
export function periode(v, k) {
  const m = INTERVALLE[v.intervall].monate;
  const von = plusMonate(v.start, k * m);
  const bis = plusTage(plusMonate(v.start, (k + 1) * m), -1);
  const ende = v.ende && v.ende < bis ? v.ende : bis;
  return { k, von, bis: ende, rechnungAm: v.abrechnung === 'nachtraeglich' ? plusTage(ende, 1) : von };
}

/** Nächste abzurechnende Periode, oder null, wenn der Vertrag beendet/pausiert ist. */
export function naechstePeriode(v) {
  if (!v.aktiv) return null;
  const p = periode(v, v.abgerechnet || 0);
  if (v.ende && p.von > v.ende) return null;
  return p;
}

/** Alle bis `heute` fälligen, noch nicht abgerechneten Perioden (höchstens 24 auf einmal). */
export function faelligePerioden(v, heute) {
  const liste = [];
  if (!v.aktiv) return liste;
  for (let k = v.abgerechnet || 0; liste.length < MAX_NACHHOLEN; k += 1) {
    const p = periode(v, k);
    if ((v.ende && p.von > v.ende) || p.rechnungAm > heute) break;
    liste.push(p);
  }
  return liste;
}

/** "Dezember 2026", "Okt.–Dez. 2026" oder "14.12.2026 – 13.12.2027". */
export function periodenText({ von, bis }) {
  const [j1, m1, t1] = teile(von);
  const [j2, m2, t2] = teile(bis);
  const monatsende = new Date(j2, m2, 0, 12).getDate() === t2;
  if (t1 === 1 && monatsende) {
    if (j1 === j2 && m1 === m2) return `${MONATE[m1 - 1]} ${j1}`;
    if (j1 === j2 && m1 === 1 && m2 === 12) return `Jahr ${j1}`;
    const kurz = (m) => (MONATE[m - 1].length > 4 ? `${MONATE[m - 1].slice(0, 3)}.` : MONATE[m - 1]);
    return j1 === j2 ? `${kurz(m1)}–${kurz(m2)} ${j1}` : `${kurz(m1)} ${j1} – ${kurz(m2)} ${j2}`;
  }
  return `${datumDe(von)} – ${datumDe(bis)}`;
}

// ---------------------------------------------------------------------------
// Preisanpassung: z. B. jährlich um 3 % ab 01.01.2027 (nur wenn vereinbart)
// ---------------------------------------------------------------------------
export const ANPASSUNG_ARTEN = { jaehrlich: 'jedes Jahr zum Stichtag', einmalig: 'einmalig ab dem Stichtag' };

/** Prüft die Eingabe; ohne Prozentsatz keine Anpassung (null). */
export function preisanpassung(e, { start = '' } = {}) {
  if (!e) return null;
  const roh = String(e.prozent ?? '').trim().replace(',', '.');
  if (!roh || Number(roh) === 0) return null;
  const prozent = Number(roh);
  if (!Number.isFinite(prozent) || prozent < -50 || prozent > 50) throw new Error('Preisanpassung bitte zwischen −50 und 50 % angeben.');
  if (!isoOk(e.ab)) throw new Error('Bitte angeben, ab wann die Preisanpassung gilt.');
  if (start && e.ab <= start) throw new Error('Die Preisanpassung muss nach dem Vertragsbeginn liegen.');
  return { prozent: Math.round(prozent * 100) / 100, ab: e.ab, art: e.art === 'einmalig' ? 'einmalig' : 'jaehrlich' };
}

/** Wie oft bis `datum` angepasst wurde (0 = Ausgangspreise). */
export function anpassungsStufen(v, datum) {
  const a = v?.preisanpassung;
  if (!a || !isoOk(datum) || datum < a.ab) return 0;
  if (a.art === 'einmalig') return 1;
  let n = 1;
  while (n < 100 && plusMonate(a.ab, 12 * n) <= datum) n += 1;
  return n;
}

/** Positionen mit den am `datum` gültigen Preisen (auf Cent gerundet). */
export function preiseAm(v, datum) {
  const stufen = anpassungsStufen(v, datum);
  if (!stufen) return v.positionen;
  const f = (1 + v.preisanpassung.prozent / 100) ** stufen;
  return v.positionen.map((p) => ({ ...p, einzelpreis: Math.round((Number(p.einzelpreis) || 0) * f * 100) / 100 }));
}

/** Text für die Rechnung, wenn angepasste Preise gelten. */
export function anpassungsText(v, datum) {
  const stufen = anpassungsStufen(v, datum);
  if (!stufen) return '';
  const a = v.preisanpassung;
  const pz = `${a.prozent > 0 ? '+' : ''}${String(a.prozent).replace('.', ',')} %`;
  const zuletzt = a.art === 'einmalig' ? a.ab : plusMonate(a.ab, 12 * (stufen - 1));
  return a.art === 'einmalig' || stufen === 1
    ? `Die Preise enthalten die vereinbarte Preisanpassung von ${pz} ab ${datumDe(zuletzt)}.`
    : `Die Preise enthalten die vereinbarte jährliche Preisanpassung von ${pz} (zuletzt ab ${datumDe(zuletzt)}).`;
}

/** Nächste Anpassung ab `heute` mit Netto vorher/nachher je Rechnung. */
export function naechsteAnpassung(v, betrieb, heute) {
  const a = v?.preisanpassung;
  if (!a || !v.aktiv) return null;
  let datum = a.ab;
  if (a.art === 'jaehrlich') { let n = 0; while (n < 100 && plusMonate(a.ab, 12 * n) < heute) n += 1; datum = plusMonate(a.ab, 12 * n); }
  if (datum < heute || (v.ende && datum > v.ende)) return null;
  const alt = summen(preiseAm(v, plusTage(datum, -1)), betrieb).netto;
  const neu = summen(preiseAm(v, datum), betrieb).netto;
  const tage = Math.round((new Date(`${datum}T12:00:00`) - new Date(`${heute}T12:00:00`)) / 86400000);
  return { datum, prozent: a.prozent, nettoAlt: alt, nettoNeu: neu, diff: Math.round((neu - alt) * 100) / 100, tage, informiert: v.anpassungInformiert?.[datum] || null };
}

/** E-Mail an den Kunden: Ankündigung der Preisanpassung. */
export function anpassungsMail({ v, kunde = {}, betrieb = {}, anpassung }) {
  const anrede = kunde.nachname ? `Guten Tag ${[kunde.anrede, kunde.nachname].filter(Boolean).join(' ')}` : 'Guten Tag';
  const eur = (n) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n);
  const pz = `${anpassung.prozent > 0 ? '+' : ''}${String(anpassung.prozent).replace('.', ',')} %`;
  return {
    betreff: `Preisanpassung ${v.titel} ab ${datumDe(anpassung.datum)}`,
    text: `${anrede},\n\nwie in unserem Vertrag „${v.titel}“ vereinbart, passen wir die Preise zum ${datumDe(anpassung.datum)} um ${pz} an.\n\n`
      + `Je Rechnung (${INTERVALLE[v.intervall].name}) bisher: ${eur(anpassung.nettoAlt)} netto\nab ${datumDe(anpassung.datum)}: ${eur(anpassung.nettoNeu)} netto\n\n`
      + `Alle übrigen Vereinbarungen bleiben unverändert. Bei Fragen melden Sie sich gern.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || ''}${betrieb.firmenname ? `\n${betrieb.firmenname}` : ''}`,
  };
}

/** Netto je Rechnung (Preise der nächsten Rechnung) und hochgerechnet aufs Jahr. */
export function vertragsWert(v, betrieb, { datum = null } = {}) {
  const tag = datum || naechstePeriode(v)?.von || null;
  const s = summen(tag ? preiseAm(v, tag) : v.positionen, betrieb);
  return { netto: s.netto, brutto: s.brutto, jahrNetto: Math.round(s.netto * INTERVALLE[v.intervall].proJahr * 100) / 100 };
}

/** Projekt für die Rechnung einer Periode. */
export function vertragsProjekt(v, per, { id, jetzt = new Date().toISOString() }) {
  const text = periodenText(per);
  return {
    id, titel: `${v.titel} – ${text}`, beschreibung: `${v.titel} (${INTERVALLE[v.intervall].name}), Leistungszeitraum ${text}`,
    ort: '', kundeId: v.kundeId, bilder: [], fragen: [], antworten: [], frageIndex: 0, status: 'angenommen',
    ergebnis: {
      betreff: `${v.titel} – Leistungszeitraum ${text}`, einleitung: anpassungsText(v, per.von),
      positionen: preiseAm(v, per.von).map((p, i) => ({ ...JSON.parse(JSON.stringify(p)), id: `${id}-${i}`, quelle: 'Vertrag' })),
    },
    angebot: null, vertragId: v.id, vertragPeriode: per.k, erstelltAm: jetzt, geaendertAm: jetzt,
  };
}

/**
 * Erstellt die Rechnungen aller fälligen Perioden eines Vertrags.
 * Rückgabe: { projekte, vertrag, betrieb } - betrieb mit fortgeschriebenem
 * Rechnungszähler, vertrag mit erhöhtem Zähler und Rechnungsliste.
 * Rechnungsdatum ist immer `jetzt` (Rechnungen werden nicht rückdatiert).
 */
export function vertragAbrechnen(v, betrieb, { heute, neueId, jetzt = new Date() }) {
  let b = { ...betrieb };
  let vv = { ...v, rechnungen: [...(v.rechnungen || [])] };
  const projekte = [];
  for (const per of faelligePerioden(v, heute)) {
    const p = vertragsProjekt(vv, per, { id: neueId(), jetzt: jetzt.toISOString() });
    const { projekt, betriebUpdate } = erstelleRechnung(p, b, { leistungVon: per.von, leistungBis: per.bis }, jetzt);
    b = { ...b, ...betriebUpdate };
    projekte.push(projekt);
    vv = { ...vv, abgerechnet: per.k + 1, rechnungen: [...vv.rechnungen, { projektId: projekt.id, nummer: projekt.rechnung.nummer, datum: projekt.rechnung.datum, von: per.von, bis: per.bis }] };
  }
  return { projekte, vertrag: vv, betrieb: b, betriebUpdate: { rechnungJahr: b.rechnungJahr, rechnungZaehler: b.rechnungZaehler } };
}

/** Übersicht über alle Verträge: fällige, nächste, Jahreswert. */
export function vertragsUebersicht(vertraege, betrieb, heute) {
  const aktive = vertraege.filter((v) => v.aktiv && naechstePeriode(v));
  const faellig = aktive.map((v) => ({ v, perioden: faelligePerioden(v, heute) })).filter((x) => x.perioden.length);
  return {
    aktiv: aktive.length,
    jahrNetto: Math.round(aktive.reduce((s, v) => s + vertragsWert(v, betrieb).jahrNetto, 0) * 100) / 100,
    faellig,
    anzahlFaellig: faellig.reduce((s, x) => s + x.perioden.length, 0),
  };
}
