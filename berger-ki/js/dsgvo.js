// Datenschutz-Anfragen je Kunde (DSGVO Art. 15–21): Eingang, Monatsfrist,
// Verlängerung, Erledigung; Auskunft mit allen gespeicherten Daten als
// PDF-Inhalt und als maschinenlesbare Datei (Art. 15 Abs. 3, Art. 20);
// Löschprüfung mit den Aufbewahrungsfristen aus loeschfristen.js.
// Gespeichert am Kunden (kunde.dsgvo). Keine Rechtsberatung.
// Reine Logik (tests/runde23.test.mjs).

import { kundenFrist } from './loeschfristen.js';
import { plusMonate } from './anlagen.js';

export const DS_HINWEIS = 'Betroffenenrechte nach der DSGVO: Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung (Art. 18), Datenübertragbarkeit (Art. 20), Widerspruch (Art. 21, bei Werbung immer). Antwort ohne unangemessene Verzögerung, spätestens innerhalb eines Monats; Verlängerung um zwei Monate nur mit Begründung und Mitteilung innerhalb des ersten Monats (Art. 12 Abs. 3). Rechnungen und Buchungsbelege werden bis zum Ende der Aufbewahrungsfrist gesperrt statt gelöscht. Vor einer Auskunft die Identität prüfen. Keine Rechtsberatung.';
export const DS_ARTEN = {
  auskunft: 'Auskunft (Art. 15)',
  berichtigung: 'Berichtigung (Art. 16)',
  loeschung: 'Löschung (Art. 17)',
  einschraenkung: 'Einschränkung (Art. 18)',
  uebertragung: 'Datenübertragbarkeit (Art. 20)',
  widerspruch: 'Widerspruch (Art. 21)',
};
export const DS_WEGE = { mail: 'E-Mail', brief: 'Brief', telefon: 'Telefon', persoenlich: 'persönlich', portal: 'Kundenportal' };
export const DS_MAX = 50;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const iso = (v) => (ISO.test(String(v || '')) ? String(v) : '');
const txt = (v, n = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const tageZw = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const dat = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('.') : '');
const euro = (n) => `${(Math.round((Number(n) || 0) * 100) / 100).toFixed(2).replace('.', ',')} €`;

/** Neue Anfrage. */
export function dsAnfrage(d = {}, { id, heute }) {
  const art = DS_ARTEN[d.art] ? d.art : 'auskunft';
  const eingang = iso(d.eingang) || heute;
  if (eingang > heute) throw new Error('Der Eingang liegt in der Zukunft.');
  return { id: String(id || ''), art, eingang, frist: plusMonate(eingang, 1), weg: DS_WEGE[d.weg] ? d.weg : 'mail', identGeprueft: !!d.identGeprueft, notiz: txt(d.notiz), verlaengert: false, erledigtAm: '', erledigtVon: '', antwort: '' };
}

/** Frist um zwei Monate verlängern (nur innerhalb der ersten Frist, mit Begründung). */
export function dsVerlaengern(a, { grund, heute }) {
  if (a.erledigtAm) throw new Error('Die Anfrage ist schon erledigt.');
  if (a.verlaengert) throw new Error('Die Frist wurde schon verlängert.');
  if (heute > a.frist) throw new Error('Die Monatsfrist ist schon abgelaufen – eine Verlängerung muss vorher mitgeteilt werden.');
  if (txt(grund).length < 5) throw new Error('Bitte die Begründung angeben (wird der Person mitgeteilt).');
  return { ...a, verlaengert: true, verlaengertAm: heute, grund: txt(grund), frist: plusMonate(a.eingang, 3) };
}

/** Erledigt. */
export function dsErledigt(a, { am, von = '', antwort = '' }) {
  return { ...a, erledigtAm: iso(am), erledigtVon: txt(von, 80), antwort: txt(antwort, 500) };
}

/** Stand einer Anfrage: { tage, ueber, bald } */
export function dsFrist(a, heute) {
  if (a.erledigtAm) return { tage: 0, ueber: false, bald: false, erledigt: true };
  const tage = tageZw(heute, a.frist);
  return { tage, ueber: tage < 0, bald: tage >= 0 && tage <= 7, erledigt: false };
}

/** Anfrage am Kunden speichern (neu oder ersetzen). */
export function dsSpeichern(kunde, a) {
  const l = (kunde.dsgvo || []).filter((x) => x.id !== a.id);
  return { ...kunde, dsgvo: [...l, a].sort((x, y) => x.eingang.localeCompare(y.eingang)).slice(-DS_MAX) };
}

/** Offene Anfragen aller Kunden, dringendste zuerst. */
export function dsOffen(kunden = [], heute) {
  const l = [];
  for (const k of kunden) for (const a of k.dsgvo || []) if (!a.erledigtAm) l.push({ kunde: k, anfrage: a, stand: dsFrist(a, heute) });
  return l.sort((a, b) => a.stand.tage - b.stand.tage);
}

const kundeName = (k) => k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ') || 'Kunde';
const maskeIban = (i) => { const s = String(i || '').replace(/\s/g, ''); return s ? `${s.slice(0, 4)} •••• ${s.slice(-4)}` : ''; };
const STAMM = [['anrede', 'Anrede'], ['firma', 'Firma'], ['vorname', 'Vorname'], ['nachname', 'Nachname'], ['strasse', 'Straße'], ['plz', 'PLZ'], ['ort', 'Ort'], ['email', 'E-Mail'], ['telefon', 'Telefon'], ['mobil', 'Mobil'], ['ustId', 'USt-IdNr.'], ['kundennummer', 'Kundennummer']];

/**
 * Alle Daten zu einem Kunden für die Auskunft.
 * → { name, abschnitte: [{ titel, kopf, zeilen }], daten: {...} }
 */
export function auskunftDaten(kunde, { projekte = [], termine = [], anfragen = [], chat = [], betrieb = {} } = {}) {
  const eigene = projekte.filter((p) => p && !p._geloescht && p.kundeId === kunde.id);
  const ids = new Set(eigene.map((p) => p.id));
  const mail = String(kunde.email || '').trim().toLowerCase();
  const stamm = STAMM.filter(([k]) => kunde[k]).map(([k, t]) => [t, String(kunde[k])]);
  if (kunde.sepa?.iban) stamm.push(['SEPA-Mandat', `${maskeIban(kunde.sepa.iban)}${kunde.sepa.referenz ? ` · Mandat ${kunde.sepa.referenz}` : ''}${kunde.sepa.gesperrt ? ' · gesperrt' : ''}`]);
  if (kunde.erstelltAm) stamm.push(['Angelegt am', dat(kunde.erstelltAm)]);
  const belege = [];
  for (const p of eigene) {
    if (p.angebot?.nummer) belege.push([dat(p.angebot.datum), `Angebot ${p.angebot.nummer}`, p.titel || '']);
    for (const ab of p.abschlaege || []) if (ab?.nummer) belege.push([dat(ab.datum), `Abschlag ${ab.nummer}`, p.titel || '']);
    if (p.rechnung?.nummer) belege.push([dat(p.rechnung.datum), `Rechnung ${p.rechnung.nummer}${p.rechnung.bezahltAm ? ` · bezahlt ${dat(p.rechnung.bezahltAm)}` : ''}`, p.titel || '']);
  }
  const tLis = [];
  for (const p of eigene) for (const t of p.termine || []) tLis.push([dat(t.datum), t.titel || p.titel || 'Termin', t.zeit || '']);
  for (const t of termine) if (!t._geloescht && ids.has(t.kiProjektId || t.projektId)) tLis.push([dat(t.datum || t.start), t.titel || 'Termin', String(t.start || '').slice(11, 16)]);
  const fotos = eigene.reduce((n, p) => n + (p.bilder || []).length + (p.fotos || []).length, 0);
  const anf = anfragen.filter((a) => !a._geloescht && mail && String(a.email || '').trim().toLowerCase() === mail);
  const nachrichten = chat.filter((c) => ids.has(c.projektId));
  const anlagen = (kunde.anlagen || []).filter((a) => !a._geloescht);
  const empfaenger = ['Steuerberatung (Buchhaltung)'];
  if (betrieb.lexware || betrieb.lexoffice) empfaenger.push('Lexware Office (Buchhaltung)');
  if (betrieb.zahllink || betrieb.stripe) empfaenger.push('Zahlungsdienstleister (Online-Zahlung)');
  if (kunde.sepa?.iban) empfaenger.push('Hausbank (SEPA-Lastschrift)');
  empfaenger.push('IT-Dienstleister für Hosting und Datenspeicherung (Auftragsverarbeitung)');
  const abschnitte = [
    { titel: 'Stammdaten', kopf: ['Angabe', 'Wert'], zeilen: stamm },
    { titel: `Aufträge (${eigene.length})`, kopf: ['Datum', 'Auftrag', 'Ort / Status'], zeilen: eigene.map((p) => [dat(p.erstelltAm), p.titel || p.beschreibung?.slice(0, 60) || 'Auftrag', [p.ort, p.status].filter(Boolean).join(' · ')]) },
    { titel: `Belege (${belege.length})`, kopf: ['Datum', 'Beleg', 'Auftrag'], zeilen: belege },
    { titel: `Termine (${tLis.length})`, kopf: ['Datum', 'Termin', 'Uhrzeit'], zeilen: tLis },
    { titel: `Anlagen (${anlagen.length})`, kopf: ['Anlage', 'Standort', 'Hersteller / Modell'], zeilen: anlagen.map((a) => [a.bezeichnung || a.typ, a.standort || '', [a.hersteller, a.modell].filter(Boolean).join(' ')]) },
    { titel: 'Weitere Daten', kopf: ['Art', 'Umfang'], zeilen: [
      ['Fotos zu Aufträgen', String(fotos)],
      ['Nachrichten im Auftrags-Chat', String(nachrichten.length)],
      ['Anfragen über die Website', String(anf.length)],
      ['Notizen / Kontaktverlauf', String((kunde.kontakte || kunde.verlauf || []).length)],
    ] },
    { titel: 'Zwecke, Rechtsgrundlagen, Empfänger, Speicherdauer', kopf: ['Thema', 'Angabe'], zeilen: [
      ['Zwecke', 'Angebot, Auftrag, Abrechnung, Gewährleistung, Wartung der Anlagen'],
      ['Rechtsgrundlagen', 'Vertrag bzw. vorvertragliche Maßnahmen (Art. 6 Abs. 1 b DSGVO); gesetzliche Aufbewahrung (Art. 6 Abs. 1 c DSGVO, § 147 AO, § 257 HGB)'],
      ['Empfänger', empfaenger.join('; ')],
      ['Speicherdauer', 'Rechnungen und Buchungsbelege 8 Jahre, Geschäftsbriefe 6 Jahre ab Jahresende; übrige Daten bis zum Ende der Geschäftsbeziehung bzw. Gewährleistung'],
      ['Herkunft', 'Von Ihnen selbst (Anfrage, Auftrag, Gespräch)'],
      ['Ihre Rechte', 'Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit, Widerspruch, Beschwerde bei einer Datenschutz-Aufsichtsbehörde'],
    ] },
  ];
  const daten = {
    stand: new Date().toISOString(),
    verantwortlicher: { name: betrieb.firmenname || '', anschrift: [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '), email: betrieb.email || '' },
    stammdaten: Object.fromEntries(STAMM.filter(([k]) => kunde[k]).map(([k]) => [k, kunde[k]])),
    auftraege: eigene.map((p) => ({ titel: p.titel || '', beschreibung: p.beschreibung || '', ort: p.ort || '', status: p.status || '', angelegt: p.erstelltAm || '',
      angebot: p.angebot?.nummer ? { nummer: p.angebot.nummer, datum: p.angebot.datum } : null,
      rechnung: p.rechnung?.nummer ? { nummer: p.rechnung.nummer, datum: p.rechnung.datum, bezahltAm: p.rechnung.bezahltAm || '' } : null,
      termine: (p.termine || []).map((t) => ({ datum: t.datum, titel: t.titel || '' })) })),
    anlagen: anlagen.map((a) => ({ typ: a.typ, bezeichnung: a.bezeichnung || '', standort: a.standort || '', hersteller: a.hersteller || '', modell: a.modell || '', seriennummer: a.seriennummer || '' })),
    anfragen: anf.map((a) => ({ datum: a.erstelltAm || a.datum || '', nachricht: a.nachricht || a.text || '' })),
    nachrichten: nachrichten.map((c) => ({ am: c.am || '', von: c.name || '', text: c.text || '' })),
  };
  return { name: kundeName(kunde), abschnitte, daten };
}

/** Datei für die Datenübertragbarkeit (JSON, UTF-8). */
export const auskunftJson = (a) => JSON.stringify(a.daten, null, 2);

/**
 * Darf gelöscht werden? Nutzt die Aufbewahrungsfristen.
 * → { erlaubt, status, grund, aufbewahrenBis }
 */
export function loeschPruefung(kunde, projekte = [], heute) {
  const f = kundenFrist(kunde, projekte, { heute, kundenInaktivJahre: 0 });
  if (kunde.anonymisiert) return { erlaubt: false, status: 'erledigt', grund: 'bereits anonymisiert', aufbewahrenBis: f.aufbewahrenBis };
  if (f.offen) return { erlaubt: false, status: 'offen', grund: 'Offener Auftrag oder offene Rechnung – erst nach Abschluss löschen.', aufbewahrenBis: f.aufbewahrenBis };
  if (f.aufbewahrenBis && f.aufbewahrenBis >= heute) return { erlaubt: false, status: 'gesperrt', grund: `Aufbewahrungspflicht bis ${dat(f.aufbewahrenBis)}: Daten sperren (keine Werbung, nur Steuer/Buchhaltung), danach löschen.`, aufbewahrenBis: f.aufbewahrenBis };
  return { erlaubt: true, status: 'loeschbar', grund: 'Keine Aufbewahrungspflicht mehr – Kunde kann anonymisiert werden.', aufbewahrenBis: f.aufbewahrenBis };
}

/** Antwortschreiben (Text für Mail/Brief). */
export function dsAntwortText(a, kunde, { betrieb = {}, loesch = null } = {}) {
  const name = kundeName(kunde);
  const gruss = `\n\nMit freundlichen Grüßen\n${betrieb.inhaber || ''}\n${betrieb.firmenname || ''}`;
  const kopf = `Guten Tag ${name},\n\nvielen Dank für Ihre Anfrage vom ${dat(a.eingang)}.`;
  if (a.art === 'auskunft' || a.art === 'uebertragung') return `${kopf} Anbei erhalten Sie die Auskunft über alle bei uns zu Ihrer Person gespeicherten Daten${a.art === 'uebertragung' ? ' sowie eine maschinenlesbare Datei' : ''}. Bei Fragen melden Sie sich gern.${gruss}`;
  if (a.art === 'loeschung') return loesch?.erlaubt ? `${kopf} Wir haben Ihre Daten gelöscht bzw. anonymisiert.${gruss}` : `${kopf} Ihre Daten können wir derzeit nicht vollständig löschen: ${loesch?.grund || 'Es bestehen gesetzliche Aufbewahrungspflichten.'} Bis dahin sind die Daten gesperrt und werden nur noch dafür verwendet. Danach löschen wir sie.${gruss}`;
  if (a.art === 'widerspruch') return `${kopf} Wir verwenden Ihre Daten ab sofort nicht mehr für Werbung bzw. für den widersprochenen Zweck.${gruss}`;
  if (a.art === 'berichtigung') return `${kopf} Wir haben Ihre Daten berichtigt.${gruss}`;
  return `${kopf} Wir haben die Verarbeitung Ihrer Daten eingeschränkt.${gruss}`;
}

/** Summen für die Kachel (Belegbetrag nur informativ). */
export const dsBetragText = euro;
