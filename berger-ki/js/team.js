// Berger KI Software - Team-Funktionen über die Werkora-Daten (Plantafel-
// Warteschlange, Zeiten freigeben mit Zeitkonto, Wartungen zu berechnen).
// Reine Logik ohne DOM/Datenbank - in Node testbar (tests/team.test.mjs).
//
// Werkora-Daten werden hier nur gelesen. Geschrieben werden ausschließlich
// neue Termine (Sammlung termine, wie die Plantafel sie anlegt); Freigaben
// liegen in Berger KIs eigener Sammlung "freigaben", damit Werkoras
// Zeiteinträge unverändert bleiben.

/** Werkora-Projektstatus, bei denen der Auftrag erteilt, aber noch nicht erledigt ist. */
export const WERKORA_AUFTRAG_STATUS = ['auftragsbestaetigung', 'abschlagsrechnung', 'materialbestellung', 'umsetzungsbeginn', 'in-arbeit'];
/** Werkora-Projektstatus "Arbeit erledigt" (für Wartungen ohne Rechnung). */
export const WERKORA_ERLEDIGT_STATUS = ['projekt-erledigt', 'kundenrechnung'];
export const WERKORA_STATUS_NAME = {
  auftragsbestaetigung: 'Auftragsbestätigung', abschlagsrechnung: 'Abschlagsrechnung', materialbestellung: 'Materialbestellung',
  umsetzungsbeginn: 'Umsetzungsbeginn', 'in-arbeit': 'In Arbeit', 'projekt-erledigt': 'Projekt erledigt', kundenrechnung: 'Kundenrechnung',
  abgeschlossen: 'Abgeschlossen',
};

const lebt = (x) => x && !x._geloescht;

export function isoTag(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function datumAus(iso) {
  const [j, m, t] = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(j, m - 1, t, 12);
}

export function plusTageIso(iso, n) {
  const d = datumAus(iso);
  d.setDate(d.getDate() + n);
  return isoTag(d);
}

/** Montag der Woche, in der `iso` liegt. */
export function wochenStart(iso) {
  const d = datumAus(iso);
  const tag = (d.getDay() + 6) % 7; // Mo = 0
  d.setDate(d.getDate() - tag);
  return isoTag(d);
}

/** ISO-Kalenderwoche (für Anzeige "KW 12/2026"). */
export function kalenderwoche(iso) {
  const d = datumAus(wochenStart(iso));
  d.setDate(d.getDate() + 3); // Donnerstag bestimmt das Jahr
  const jahr = d.getFullYear();
  const erster = new Date(jahr, 0, 4, 12);
  const kw = 1 + Math.round(((d - erster) / 864e5 - 3 + ((erster.getDay() + 6) % 7)) / 7);
  return { kw, jahr };
}

// ---------------------------------------------------------------------------
// Plantafel-Warteschlange
// ---------------------------------------------------------------------------

/**
 * Aufträge, die angenommen sind, aber ab heute keinen Termin haben:
 * Werkora-Projekte im Auftragsstatus ohne kommenden Termin in "termine"
 * und Berger-KI-Projekte "Auftrag erhalten" ohne kommenden Termin.
 */
export function warteschlange({ werkoraProjekte = [], termine = [], kiProjekte = [], werkoraKunden = [], kiKunden = [], heute = isoTag() } = {}) {
  const kommend = new Set(termine.filter((t) => lebt(t) && t.status !== 'storniert' && t.projektId && String(t.start || '').slice(0, 10) >= heute)
    .map((t) => t.projektId));
  const wk = Object.fromEntries(werkoraKunden.map((k) => [k.id, k]));
  const kk = Object.fromEntries(kiKunden.map((k) => [k.id, k]));
  const kName = (k) => (k ? k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ') || k.name || '' : '');
  const liste = [];
  for (const p of werkoraProjekte) {
    if (!lebt(p) || !WERKORA_AUFTRAG_STATUS.includes(p.status) || kommend.has(p.id)) continue;
    liste.push({
      quelle: 'werkora', id: p.id, titel: p.titel || 'Projekt', kunde: kName(wk[p.kundeId]), kundeId: p.kundeId || '',
      ort: p.adresse || p.ort || '', status: WERKORA_STATUS_NAME[p.status] || p.status, seit: String(p.aktualisiertAm || p.erstelltAm || '').slice(0, 10),
    });
  }
  for (const p of kiProjekte) {
    if (p.status !== 'angenommen' || p.werkora?.wartungId || (p.termine || []).some((t) => t.datum >= heute)) continue;
    liste.push({
      quelle: 'ki', id: p.id, titel: p.titel || p.ergebnis?.betreff || String(p.beschreibung || '').slice(0, 60) || 'Projekt',
      kunde: kName(kk[p.kundeId]), kundeId: p.kundeId || '', ort: p.ort || '', status: 'Auftrag erhalten',
      seit: String(p.angenommenAm || p.geaendertAm || p.erstelltAm || '').slice(0, 10),
    });
  }
  return liste.sort((a, b) => (a.seit || '9').localeCompare(b.seit || '9'));
}

/** Neuer Werkora-Termin in der Form, die die Plantafel selbst anlegt. */
export function werkoraTermin({ id, titel, datum, uhrzeit = '', bisDatum = '', ort = '', kundeId = '', projektId = '', mitarbeiterIds = [], notizen = '', jetzt = new Date().toISOString() }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum || '')) throw new Error('Bitte ein Datum wählen.');
  if (uhrzeit && !/^([01]\d|2[0-3]):[0-5]\d$/.test(uhrzeit)) throw new Error('Uhrzeit bitte als HH:MM.');
  return {
    id, titel: String(titel || '').trim() || 'Termin', typ: 'termin', start: `${datum}T${uhrzeit || '08:00'}`,
    ende: bisDatum && bisDatum > datum ? bisDatum : '', ort: String(ort || '').trim(), kundeId, projektId,
    mitarbeiterIds: [...new Set(mitarbeiterIds.filter(Boolean))], teamIds: [], geraeteIds: [], flottenIds: [],
    notizen: String(notizen || '').trim(), farbe: '', status: 'geplant', erstelltAm: jetzt, aktualisiertAm: jetzt,
  };
}

/** Plantafel-Termin in Berger KIs eigenen Daten (gleiches Format, dazu die Projekt-ID). */
export function tafelTermin({ kiProjektId = '', ...rest }) {
  return { ...werkoraTermin(rest), kiProjektId };
}

export const MA_FARBEN = ['#2e86de', '#e67e22', '#27ae60', '#8e44ad', '#c0392b', '#16a085', '#d35400', '#2c3e50', '#f1c40f', '#7f8c8d'];

/** Eigener Mitarbeiter-Datensatz (ohne Werkora). */
export function mitarbeiterDatensatz(d, { id, alt = {}, jetzt = new Date().toISOString() } = {}) {
  const name = String(d.name || '').trim();
  if (!name) throw new Error('Bitte einen Namen eingeben.');
  const email = String(d.email || '').trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Die E-Mail-Adresse sieht nicht richtig aus.');
  const stunden = d.wochenstunden === '' || d.wochenstunden == null ? '' : Number(String(d.wochenstunden).replace(',', '.'));
  if (stunden !== '' && !(stunden >= 0 && stunden <= 80)) throw new Error('Wochenstunden zwischen 0 und 80.');
  const datum = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(x || '') ? x : '');
  return {
    ...alt, id: alt.id || id, name, funktion: String(d.funktion || '').trim(), telefon: String(d.telefon || '').trim(), email,
    farbe: /^#[0-9a-f]{6}$/i.test(d.farbe || '') ? d.farbe : alt.farbe || MA_FARBEN[0],
    wochenstunden: stunden, eintrittsdatum: datum(d.eintrittsdatum), austrittsdatum: datum(d.austrittsdatum),
    erstelltAm: alt.erstelltAm || jetzt, aktualisiertAm: jetzt,
  };
}

/** Nächste noch nicht vergebene Farbe. */
export function freieFarbe(mitarbeiter) {
  const belegt = new Set(mitarbeiter.map((m) => m.farbe));
  return MA_FARBEN.find((f) => !belegt.has(f)) || MA_FARBEN[mitarbeiter.length % MA_FARBEN.length];
}

// ---------------------------------------------------------------------------
// Eigene Zeiterfassung (ohne Werkora): Sammlung "zeiten", gleiche Felder wie
// Werkoras Zeiterfassung (mitarbeiterId, datum, startzeit, dauerMinuten,
// projektId), damit Wochenübersicht, Freigabe und Zeitkonto beides lesen.
// ---------------------------------------------------------------------------

const ZEIT_QUELLEN = ['buero', 'stempel', 'mitarbeiter'];

const uhrMin = (u) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(u || '').trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return Number(m[1]) * 60 + Number(m[2]);
};
const uhr = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const uhrVon = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Netto-Minuten zwischen Beginn und Ende (über Mitternacht möglich) abzüglich Pause. */
export function nettoMinuten(startzeit, endzeit, pauseMinuten = 0) {
  const a = uhrMin(startzeit);
  const b = uhrMin(endzeit);
  if (a === null || b === null) return 0;
  return Math.max(0, (b >= a ? b - a : b + 1440 - a) - Math.max(0, Math.round(Number(pauseMinuten) || 0)));
}

/** Gesetzliche Mindestpause (ArbZG § 4): über 6 Std. 30 min, über 9 Std. 45 min. */
export function mindestPause(bruttoMinuten) {
  return bruttoMinuten > 9 * 60 ? 45 : bruttoMinuten > 6 * 60 ? 30 : 0;
}

/**
 * Zeiteintrag prüfen und vollständig machen (Büro, Mitarbeiter oder
 * Stempeluhr). Beginn und Ende sind Pflicht, Dauer wird berechnet.
 */
export function zeitDatensatz(d, { id, alt = {}, quelle = 'buero', uid = '', jetzt = new Date().toISOString() } = {}) {
  const mitarbeiterId = String(d.mitarbeiterId ?? alt.mitarbeiterId ?? '').trim();
  if (!mitarbeiterId) throw new Error('Bitte einen Mitarbeiter wählen.');
  const datum = String(d.datum ?? alt.datum ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) throw new Error('Bitte ein Datum angeben.');
  const startzeit = String(d.startzeit ?? '').trim();
  const endzeit = String(d.endzeit ?? '').trim();
  if (uhrMin(startzeit) === null || uhrMin(endzeit) === null) throw new Error('Bitte Beginn und Ende als Uhrzeit angeben (z. B. 07:30).');
  const pauseMinuten = Math.max(0, Math.round(Number(String(d.pauseMinuten ?? 0).replace(',', '.')) || 0));
  const brutto = nettoMinuten(startzeit, endzeit, 0);
  if (brutto > 16 * 60) throw new Error('Mehr als 16 Stunden am Stück – bitte Zeiten prüfen.');
  const dauerMinuten = brutto - pauseMinuten;
  if (dauerMinuten <= 0) throw new Error('Die Arbeitszeit ist 0 Minuten – bitte Zeiten oder Pause prüfen.');
  const q = ZEIT_QUELLEN.includes(alt.quelle) ? alt.quelle : ZEIT_QUELLEN.includes(quelle) ? quelle : 'buero';
  return {
    id: alt.id || id, mitarbeiterId, datum, woche: wochenStart(datum),
    startzeit: uhr(uhrMin(startzeit)), endzeit: uhr(uhrMin(endzeit)), pauseMinuten, dauerMinuten,
    projektId: String(d.projektId ?? alt.projektId ?? '').trim(),
    taetigkeit: String(d.taetigkeit ?? alt.taetigkeit ?? '').trim().slice(0, 200),
    beschreibung: String(d.beschreibung ?? alt.beschreibung ?? '').trim().slice(0, 1000),
    quelle: q, laeuft: false, startAm: alt.startAm || '', uid: alt.uid || uid,
    erstelltAm: alt.erstelltAm || jetzt, aktualisiertAm: jetzt,
    // beim Stempeln gespeicherter Standort bleibt beim Korrigieren erhalten
    ...(alt.ortStart ? { ortStart: alt.ortStart } : {}), ...(alt.ortEnde ? { ortEnde: alt.ortEnde } : {}),
  };
}

/** Stempeluhr: Kommen. Höchstens eine laufende Zeit je Mitarbeiter. */
export function stempelStart({ id, mitarbeiterId, projektId = '', taetigkeit = '', uid = '', laufend = [], ort = null, jetzt = new Date() }) {
  if (!mitarbeiterId) throw new Error('Kein Mitarbeiter.');
  if (laufend.some((z) => z.laeuft && z.mitarbeiterId === mitarbeiterId && !z._geloescht)) throw new Error('Deine Zeit läuft schon – erst stoppen.');
  const datum = isoTag(jetzt);
  return {
    id, mitarbeiterId, datum, woche: wochenStart(datum), startzeit: uhrVon(jetzt), endzeit: '', pauseMinuten: 0, dauerMinuten: 0,
    projektId: String(projektId || ''), taetigkeit: String(taetigkeit || '').trim().slice(0, 200), beschreibung: '',
    quelle: 'stempel', laeuft: true, startAm: jetzt.toISOString(), uid, erstelltAm: jetzt.toISOString(), aktualisiertAm: jetzt.toISOString(),
    ...(ort ? { ortStart: ort } : {}),
  };
}

/** Bisher gelaufene Minuten einer laufenden Zeit. */
export function laufMinuten(z, jetzt = new Date()) {
  return z?.laeuft && z.startAm ? Math.max(0, Math.floor((jetzt - new Date(z.startAm)) / 60000)) : 0;
}

/**
 * Stempeluhr: Gehen. Pause ohne Angabe = gesetzliche Mindestpause. Unter
 * einer Minute: null (Eintrag verwerfen). Über 16 Std.: Fehler, bitte von
 * Hand korrigieren.
 */
export function stempelStopp(z, { pauseMinuten, beschreibung, ort = null, jetzt = new Date() } = {}) {
  if (!z?.laeuft) throw new Error('Es läuft keine Zeit.');
  const brutto = laufMinuten(z, jetzt);
  if (brutto < 1) return null;
  if (brutto > 16 * 60) throw new Error('Die Zeit läuft seit über 16 Stunden – bitte Ende von Hand eintragen.');
  const pause = pauseMinuten === undefined || pauseMinuten === '' || pauseMinuten === null
    ? mindestPause(brutto) : Math.max(0, Math.round(Number(pauseMinuten) || 0));
  const dauerMinuten = Math.max(0, brutto - pause);
  if (dauerMinuten < 1) return null;
  return {
    ...z, endzeit: uhrVon(jetzt), pauseMinuten: pause, dauerMinuten, laeuft: false,
    beschreibung: beschreibung === undefined ? z.beschreibung : String(beschreibung || '').trim().slice(0, 1000),
    aktualisiertAm: jetzt.toISOString(),
    ...(ort ? { ortEnde: ort } : {}),
  };
}

/**
 * Zeiten eines Berger-KI-Projekts, die noch nicht im Stundennachweis
 * (projekt.zeiten) stehen, als Einträge dafür ({ datum, von, bis, pause,
 * mitarbeiter, notiz }). Die ID verweist auf den Zeiteintrag (keine Dopplung).
 */
export function zeitenFuerStundennachweis(projekt, zeiten, mitarbeiter = []) {
  const vorhanden = new Set((projekt.zeiten || []).map((z) => z.id));
  const name = Object.fromEntries(mitarbeiter.map((m) => [m.id, m.name]));
  return zeiten
    .filter((z) => lebt(z) && !z.laeuft && z.projektId === projekt.id && z.startzeit && z.endzeit && !vorhanden.has(`zt-${z.id}`))
    .sort((a, b) => `${a.datum}${a.startzeit}`.localeCompare(`${b.datum}${b.startzeit}`))
    .map((z) => ({
      id: `zt-${z.id}`, datum: z.datum, von: z.startzeit, bis: z.endzeit, pause: Number(z.pauseMinuten) || 0,
      mitarbeiter: name[z.mitarbeiterId] || '', notiz: [z.taetigkeit, z.beschreibung].filter(Boolean).join(' · '),
    }));
}

// Einladung für den Mitarbeiter-Login ohne Werkora (siehe firestore.rules:
// einladungen/{code}, teamKonten/{uid}). Ohne 0/O/1/I/L, gut abzutippen.
const CODE_ZEICHEN = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const EINLADUNG_TAGE = 14;

/** Zufälliger Einladungscode (12 Zeichen, ca. 59 Bit), Anzeige in 4er-Gruppen. */
export function einladungsCode(zufall = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  const bytes = zufall(24);
  let code = '';
  for (const b of bytes) {
    if (b >= 248) continue; // 248 = 8 * 31: gleichverteilt
    code += CODE_ZEICHEN[b % CODE_ZEICHEN.length];
    if (code.length === 12) return code;
  }
  return code.length === 12 ? code : einladungsCode(zufall);
}

/** Eingabe normalisieren: Leerzeichen, Bindestriche, Kleinbuchstaben egal. */
export function normalisiereCode(eingabe) {
  return String(eingabe || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export const codeAnzeige = (code) => String(code || '').replace(/(.{4})(?=.)/g, '$1-');

// ---------------------------------------------------------------------------
// Zeiten freigeben + Zeitkonto
// ---------------------------------------------------------------------------

const minuten = (e) => Math.max(0, Math.round(Number(e.dauerMinuten) || 0));

export function freigabeId(mitarbeiterId, woche) {
  return `${woche}_${mitarbeiterId}`.replace(/[^\w-]/g, '_');
}

/** Prüfsumme über die Einträge einer Woche: ändert sich, sobald jemand nachträgt oder korrigiert. */
export function zeitenSignatur(eintraege) {
  return eintraege.map((e) => `${e.id}:${minuten(e)}:${e.datum}:${e.projektId || ''}`).sort().join('|');
}

/**
 * Wochenübersicht je Mitarbeiter: Einträge Mo-So, Ist, Soll (Wochenstunden,
 * abzüglich Feiertage des Bundeslands und Abwesenheiten aus der Akte),
 * Stand der Freigabe (offen / freigegeben / geaendert = nach Freigabe geändert).
 */
export function wochenZeiten({ eintraege = [], mitarbeiter = [], freigaben = [], woche, standardWochenstunden = 40, land = '' }) {
  const bis = plusTageIso(woche, 6);
  const frei = feiertagsSet(woche, bis, land);
  const inWoche = eintraege.filter((e) => lebt(e) && e.mitarbeiterId && e.datum >= woche && e.datum <= bis);
  const fg = Object.fromEntries(freigaben.map((f) => [f.id, f]));
  const ids = new Set([...mitarbeiter.filter((m) => !m.ausgeschieden && !m._geloescht).map((m) => m.id), ...inWoche.map((e) => e.mitarbeiterId)]);
  const mById = Object.fromEntries(mitarbeiter.map((m) => [m.id, m]));
  return [...ids].map((mid) => {
    const m = mById[mid] || {};
    const liste = inWoche.filter((e) => e.mitarbeiterId === mid).sort((a, b) => `${a.datum}${a.startzeit || ''}`.localeCompare(`${b.datum}${b.startzeit || ''}`));
    const ist = liste.reduce((s, e) => s + minuten(e), 0);
    const wochenstunden = Number(m.wochenstunden);
    const sollVoll = (Number.isFinite(wochenstunden) && m.wochenstunden !== '' && m.wochenstunden != null ? wochenstunden : standardWochenstunden) * 60;
    // Ausfalltage: Feiertage und Abwesenheiten an Arbeitstagen (ohne Doppelzählung)
    const tpw = Number(m.arbeitstage) || 5;
    const tageWoche = werktage(woche, bis, tpw);
    const sollTage = werktage(woche, bis, tpw, frei)
      - (m.abwesenheiten || []).filter((a) => a.bis >= woche && a.von <= bis).reduce((n, a) => n + tageIn(a, woche, bis, tpw, frei), 0);
    const soll = Math.round(tageWoche ? (sollVoll * Math.max(0, sollTage)) / tageWoche : sollVoll);
    const f = fg[freigabeId(mid, woche)];
    const stand = !f ? 'offen' : f.signatur === zeitenSignatur(liste) ? 'freigegeben' : 'geaendert';
    const tage = Array.from({ length: 7 }, (_, i) => {
      const tag = plusTageIso(woche, i);
      return { tag, minuten: liste.filter((e) => e.datum === tag).reduce((s, e) => s + minuten(e), 0) };
    });
    return { mitarbeiterId: mid, name: m.name || 'Unbekannt', farbe: m.farbe || '', eintraege: liste, tage, ist, soll, saldo: ist - soll, stand, freigabe: f || null, _aktiv: sollVoll > 0 };
  }).filter((z) => z.eintraege.length || z.freigabe || z._aktiv)
    .map(({ _aktiv, ...z }) => z)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/** Freigabe-Datensatz (Berger-KI-Sammlung "freigaben"). */
export function freigabe(zeile, { woche, uid = '', jetzt = new Date().toISOString() }) {
  return {
    id: freigabeId(zeile.mitarbeiterId, woche), mitarbeiterId: zeile.mitarbeiterId, name: zeile.name, woche,
    ist: zeile.ist, soll: zeile.soll, saldo: zeile.ist - zeile.soll, eintragIds: zeile.eintraege.map((e) => e.id),
    signatur: zeitenSignatur(zeile.eintraege), freigegebenAm: jetzt, freigegebenVon: uid,
  };
}

/** Zeitkonto: Summe (Ist - Soll) aller freigegebenen Wochen bis einschließlich `bisWoche` plus Buchungen. */
export function zeitkonto(freigaben, mitarbeiterId, { bisWoche = '9999-12-31', buchungen = [] } = {}) {
  const eigene = freigaben.filter((f) => f.mitarbeiterId === mitarbeiterId && f.woche <= bisWoche);
  // Buchungen (Anfangssaldo, ausgezahlte Überstunden, Korrekturen) bis zum Ende der Woche
  const bisTag = bisWoche >= '9999' ? bisWoche : plusTageIso(bisWoche, 6);
  const gebucht = (buchungen || []).filter((b) => b && b.datum <= bisTag).reduce((s, b) => s + (Number(b.minuten) || 0), 0);
  const wochen = eigene.reduce((s, f) => s + (Number(f.ist) - Number(f.soll) || 0), 0);
  return { saldo: wochen + gebucht, wochen: eigene.length, ausWochen: wochen, gebucht };
}

/** Minuten als "+3:15 Std." / "−0:30 Std." bzw. "38:00 Std." */
export function stundenText(min, { vorzeichen = false } = {}) {
  const neg = min < 0;
  const a = Math.abs(Math.round(min));
  const t = `${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')} Std.`;
  return vorzeichen ? `${neg ? '−' : '+'}${t}` : `${neg ? '−' : ''}${t}`;
}

// ---------------------------------------------------------------------------
// Wartungen zu berechnen
// ---------------------------------------------------------------------------

/**
 * Wartungen (Werkora-Projekte im Bereich "wartung"), die gemacht, aber nicht
 * abgerechnet sind: Status "erledigt" ohne (nicht stornierte) Rechnung, oder
 * ein Termin mit Status "dokumentiert" (= durchgeführt, noch nicht abgerechnet).
 * Bereits in Berger KI übernommene Wartungen (kiProjekte[].werkora.wartungId)
 * fallen heraus.
 */
export function wartungenZuBerechnen({ werkoraProjekte = [], rechnungen = [], termine = [], zeiten = [], werkoraKunden = [], kiProjekte = [] } = {}) {
  const mitRechnung = new Set(rechnungen.filter((r) => lebt(r) && r.projektId && r.status !== 'storniert').map((r) => r.projektId));
  const uebernommen = new Set(kiProjekte.map((p) => p.werkora?.wartungId).filter(Boolean));
  const wk = Object.fromEntries(werkoraKunden.map((k) => [k.id, k]));
  return werkoraProjekte.filter((p) => lebt(p) && p.bereich === 'wartung' && !uebernommen.has(p.id)).map((p) => {
    const dokumentiert = termine.filter((t) => lebt(t) && t.projektId === p.id && t.status === 'dokumentiert');
    const offeneZeiten = zeiten.filter((z) => lebt(z) && z.projektId === p.id && !z.abgerechnet);
    const erledigt = WERKORA_ERLEDIGT_STATUS.includes(p.status) && !mitRechnung.has(p.id);
    if (!erledigt && !dokumentiert.length) return null;
    const k = wk[p.kundeId];
    return {
      id: p.id, titel: p.titel || 'Wartung', kategorie: p.kategorie || '', kundeId: p.kundeId || '',
      kunde: k ? k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ') || k.name || '' : '',
      grund: dokumentiert.length ? `${dokumentiert.length === 1 ? 'Termin' : `${dokumentiert.length} Termine`} dokumentiert, nicht abgerechnet` : `Status „${WERKORA_STATUS_NAME[p.status] || p.status}“, keine Rechnung`,
      termine: dokumentiert, zeiten: offeneZeiten, minuten: offeneZeiten.reduce((s, z) => s + minuten(z), 0),
      datum: dokumentiert.map((t) => String(t.start || '').slice(0, 10)).sort().pop() || String(p.aktualisiertAm || p.erstelltAm || '').slice(0, 10),
    };
  }).filter(Boolean).sort((a, b) => (a.datum || '').localeCompare(b.datum || ''));
}

const KATEGORIE_TEXT = {
  'wartung-echeck': 'E-Check', 'wartung-dguv-v3': 'Prüfung nach DGUV Vorschrift 3', 'wartung-uvv': 'UVV-Prüfung',
  'wartung-blitzschutz': 'Blitzschutzprüfung', 'wartung-vertrag': 'Wartung laut Wartungsvertrag', 'wartung-sonstiges': 'Wartung',
};

/** Positionen für ein Berger-KI-Projekt aus einer Wartung (Arbeitszeit aus Werkora, sonst 1 Pauschale). */
export function wartungPositionen(w, { stundensatz = 0, id = 'w' } = {}) {
  const art = KATEGORIE_TEXT[w.kategorie] || 'Wartung';
  const tage = [...new Set([...w.termine.map((t) => String(t.start || '').slice(0, 10)), ...w.zeiten.map((z) => z.datum)].filter(Boolean))].sort();
  const wann = tage.length ? ` am ${tage.map((t) => t.split('-').reverse().join('.')).join(', ')}` : '';
  const pos = [];
  if (w.minuten > 0) {
    pos.push({ id: `${id}-0`, art: 'arbeit', bezeichnung: `${art}: ${w.titel}`, beschreibung: `Durchgeführt${wann}.`, menge: Math.round((w.minuten / 60) * 100) / 100, einheit: 'Std.', einzelpreis: Number(stundensatz) || 0, quelle: 'Werkora' });
  } else {
    pos.push({ id: `${id}-0`, art: 'sonstiges', bezeichnung: `${art}: ${w.titel}`, beschreibung: `Durchgeführt${wann}. Preis bitte eintragen.`, menge: 1, einheit: 'pauschal', einzelpreis: 0, quelle: 'Werkora' });
  }
  return pos;
}

// ---------------------------------------------------------------------------
// Mitarbeiterakte: Vertrag, Personaldaten, Abwesenheiten, Stunden je Monat
// ---------------------------------------------------------------------------
export const VERTRAGSARTEN = [['unbefristet', 'Unbefristet'], ['befristet', 'Befristet'], ['minijob', 'Minijob'], ['ausbildung', 'Ausbildung'], ['werkstudent', 'Werkstudent'], ['aushilfe', 'Aushilfe']];
export const LOHNARTEN = [['stunde', 'Stundenlohn'], ['monat', 'Monatsgehalt']];
export const ABWESENHEITEN = [['urlaub', 'Urlaub'], ['krank', 'Krank'], ['sonder', 'Sonderurlaub'], ['schule', 'Berufsschule'], ['unbezahlt', 'Unbezahlt frei'], ['abwesend', 'Abwesend']];

const AKTE_TEXT = ['personalnummer', 'strasse', 'plz', 'ort', 'notfallName', 'notfallTelefon', 'fuehrerschein', 'qualifikationen', 'kuendigungsfrist',
  'steuerId', 'steuerklasse', 'svNummer', 'krankenkasse', 'iban', 'notizen'];
const AKTE_DATUM = ['geburtsdatum', 'eintrittsdatum', 'befristetBis', 'probezeitBis', 'austrittsdatum'];

/** Vertrags- und Personaldaten eines Mitarbeiters (ergänzt mitarbeiterDatensatz). */
export function mitarbeiterAkte(d, { alt = {}, jetzt = new Date().toISOString() } = {}) {
  const neu = { ...alt };
  for (const k of AKTE_TEXT) if (k in d) neu[k] = String(d[k] ?? '').trim().slice(0, k === 'notizen' || k === 'qualifikationen' ? 2000 : 120);
  for (const k of AKTE_DATUM) if (k in d) neu[k] = /^\d{4}-\d{2}-\d{2}$/.test(d[k] || '') ? d[k] : '';
  if ('vertragsart' in d) neu.vertragsart = VERTRAGSARTEN.some(([k]) => k === d.vertragsart) ? d.vertragsart : '';
  if ('lohnart' in d) neu.lohnart = LOHNARTEN.some(([k]) => k === d.lohnart) ? d.lohnart : '';
  const zahlFeld = (k, max) => {
    if (!(k in d)) return;
    const roh = String(d[k] ?? '').trim().replace(',', '.');
    if (roh === '') { neu[k] = ''; return; }
    const n = Number(roh);
    if (!(n >= 0 && n <= max)) throw new Error(`Ungültiger Wert bei ${k === 'lohn' ? 'Lohn' : k === 'urlaubstage' ? 'Urlaubstage' : k === 'arbeitstage' ? 'Arbeitstage pro Woche' : 'Wochenstunden'}.`);
    neu[k] = n;
  };
  zahlFeld('wochenstunden', 80);
  zahlFeld('arbeitstage', 7);
  zahlFeld('urlaubstage', 60);
  zahlFeld('lohn', 100000);
  if (neu.iban) neu.iban = neu.iban.replace(/\s+/g, '').toUpperCase();
  if (neu.befristetBis && neu.eintrittsdatum && neu.befristetBis < neu.eintrittsdatum) throw new Error('„Befristet bis“ liegt vor dem Eintritt.');
  neu.aktualisiertAm = jetzt;
  return neu;
}

// ---------------------------------------------------------------------------
// Gesetzliche Feiertage je Bundesland (bundesweit + landesweit; nur in
// einzelnen Gemeinden geltende wie Mariä Himmelfahrt in Bayern fehlen)
// ---------------------------------------------------------------------------
export const BUNDESLAENDER = [['BW', 'Baden-Württemberg'], ['BY', 'Bayern'], ['BE', 'Berlin'], ['BB', 'Brandenburg'], ['HB', 'Bremen'], ['HH', 'Hamburg'], ['HE', 'Hessen'], ['MV', 'Mecklenburg-Vorpommern'], ['NI', 'Niedersachsen'], ['NW', 'Nordrhein-Westfalen'], ['RP', 'Rheinland-Pfalz'], ['SL', 'Saarland'], ['SN', 'Sachsen'], ['ST', 'Sachsen-Anhalt'], ['SH', 'Schleswig-Holstein'], ['TH', 'Thüringen']];

/** Ostersonntag (gregorianisch, Gauß/Spencer) als ISO-Datum. */
export function ostersonntag(jahr) {
  const a = jahr % 19; const b = Math.floor(jahr / 100); const c = jahr % 100;
  const d = Math.floor(b / 4); const e = b % 4; const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3); const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4); const k = c % 4; const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const monat = Math.floor((h + l - 7 * m + 114) / 31); const tag = ((h + l - 7 * m + 114) % 31) + 1;
  return `${jahr}-${String(monat).padStart(2, '0')}-${String(tag).padStart(2, '0')}`;
}

/** Feiertage eines Jahres: [[iso, name], …] sortiert. */
export function feiertage(jahr, land = 'NW') {
  const o = ostersonntag(jahr);
  const f = (mmdd, name) => [`${jahr}-${mmdd}`, name];
  const liste = [
    f('01-01', 'Neujahr'), [plusTageIso(o, -2), 'Karfreitag'], [plusTageIso(o, 1), 'Ostermontag'], f('05-01', 'Tag der Arbeit'),
    [plusTageIso(o, 39), 'Christi Himmelfahrt'], [plusTageIso(o, 50), 'Pfingstmontag'], f('10-03', 'Tag der Deutschen Einheit'),
    f('12-25', '1. Weihnachtstag'), f('12-26', '2. Weihnachtstag'),
  ];
  const hat = (...l) => l.includes(land);
  if (hat('BW', 'BY', 'ST')) liste.push(f('01-06', 'Heilige Drei Könige'));
  if (hat('BE') || (hat('MV') && jahr >= 2023)) liste.push(f('03-08', 'Internationaler Frauentag'));
  if (hat('BW', 'BY', 'HE', 'NW', 'RP', 'SL')) liste.push([plusTageIso(o, 60), 'Fronleichnam']);
  if (hat('SL')) liste.push(f('08-15', 'Mariä Himmelfahrt'));
  if (hat('TH') && jahr >= 2019) liste.push(f('09-20', 'Weltkindertag'));
  if (hat('BB', 'MV', 'SN', 'ST', 'TH') || (hat('HB', 'HH', 'NI', 'SH') && jahr >= 2018)) liste.push(f('10-31', 'Reformationstag'));
  if (hat('BW', 'BY', 'NW', 'RP', 'SL')) liste.push(f('11-01', 'Allerheiligen'));
  if (hat('SN')) {
    // Buß- und Bettag: Mittwoch vor dem 23. November
    let t = `${jahr}-11-22`;
    while (new Date(`${t}T12:00:00Z`).getUTCDay() !== 3) t = plusTageIso(t, -1);
    liste.push([t, 'Buß- und Bettag']);
  }
  return liste.sort((x, y) => x[0].localeCompare(y[0]));
}

/** Feiertage zwischen zwei Daten als Set (für werktage). */
export function feiertagsSet(von, bis, land = 'NW') {
  const set = new Set();
  if (!von || !bis || !land) return set;
  for (let j = Number(von.slice(0, 4)); j <= Number(bis.slice(0, 4)); j++) for (const [d] of feiertage(j, land)) set.add(d);
  return set;
}

/**
 * Werktage Mo–Fr (bzw. die ersten `tageProWoche` Wochentage) zwischen zwei
 * Daten einschließlich, ohne die Tage in `frei` (Feiertage).
 */
export function werktage(von, bis, tageProWoche = 5, frei = null) {
  if (!von || !bis || bis < von) return 0;
  const n = Math.min(7, Math.max(1, Math.round(Number(tageProWoche) || 5)));
  let tage = 0;
  for (let t = von; t <= bis; t = plusTageIso(t, 1)) {
    const wt = (new Date(`${t}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = Montag
    if (wt < n && !frei?.has(t)) tage++;
  }
  return tage;
}

/** Abwesenheit (Urlaub, Krank …) als Datensatz im Mitarbeiter (Liste abwesenheiten). */
export function abwesenheit(d, { id }) {
  const art = ABWESENHEITEN.some(([k]) => k === d.art) ? d.art : '';
  if (!art) throw new Error('Bitte die Art wählen.');
  const iso = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(x || '') ? x : '');
  const von = iso(d.von);
  const bis = iso(d.bis) || von;
  if (!von) throw new Error('Bitte das Datum eingeben.');
  if (bis < von) throw new Error('„Bis“ liegt vor „von“.');
  const halb = !!d.halb && von === bis;
  return { id, art, von, bis, halb, notiz: String(d.notiz || '').trim().slice(0, 200) };
}

/** Arbeitstage einer Abwesenheit im Zeitraum (halbe Tage als 0,5). */
export const tageIn = (a, von, bis, tageProWoche, frei = null) => {
  const v = a.von > von ? a.von : von;
  const b = a.bis < bis ? a.bis : bis;
  const n = werktage(v, b, tageProWoche, frei);
  return a.halb && n ? 0.5 : n;
};

/** Urlaubskonto eines Jahres: Anspruch (anteilig bei Ein-/Austritt), Übertrag aus dem Vorjahr, genommen, geplant, Rest. */
export function urlaubskonto(m, jahr, { heute = isoTag(), land = '' } = {}) {
  const anspruchJahr = Number(m.urlaubstage) || 0;
  const start = `${jahr}-01-01`;
  const ende = `${jahr}-12-31`;
  // anteilig: je voller Monat der Beschäftigung 1/12 (vereinfacht, § 5 BUrlG)
  const ab = m.eintrittsdatum && m.eintrittsdatum > start ? m.eintrittsdatum : start;
  const bis = m.austrittsdatum && m.austrittsdatum < ende ? m.austrittsdatum : ende;
  // volle Beschäftigungsmonate (je Monat 1/12 des Jahresurlaubs)
  let monate = 0;
  for (let i = 1; i <= 12; i++) {
    const mStart = `${jahr}-${String(i).padStart(2, '0')}-01`;
    const mEnde = `${jahr}-${String(i).padStart(2, '0')}-${String(new Date(Date.UTC(jahr, i, 0)).getUTCDate()).padStart(2, '0')}`;
    if (ab <= mStart && bis >= mEnde) monate++;
  }
  const anspruch = monate === 12 ? anspruchJahr : Math.round((anspruchJahr * monate) / 12 * 2) / 2;
  const tpw = Number(m.arbeitstage) || 5;
  const frei = feiertagsSet(start, ende, land);
  const urlaub = (m.abwesenheiten || []).filter((a) => a.art === 'urlaub' && a.bis >= start && a.von <= ende);
  const genommen = urlaub.filter((a) => a.von <= heute).reduce((s, a) => s + tageIn(a, start, a.bis < heute ? a.bis : heute, tpw, frei), 0);
  const gesamt = urlaub.reduce((s, a) => s + tageIn(a, start, ende, tpw, frei), 0);
  // Resturlaub aus dem Vorjahr (vom Büro übertragen, siehe urlaub.js)
  const uebertrag = Number(m.urlaubUebertrag?.[String(jahr)]) || 0;
  // Korrekturen: Zusatzurlaub Schwerbehinderung (+), Kürzung Elternzeit (−) – siehe Runde 24
  const korrektur = urlaubKorrektur(m, jahr);
  return { anspruch: anspruch + korrektur, uebertrag, ...(korrektur ? { korrektur } : {}), genommen, geplant: gesamt - genommen, rest: anspruch + korrektur + uebertrag - gesamt };
}

/** Summe der Urlaubskorrekturen eines Jahres (m.urlaubKorrektur[jahr] = { sb: 5, ez: -7.5 } oder Zahl). */
export function urlaubKorrektur(m, jahr) {
  const k = m?.urlaubKorrektur?.[String(jahr)];
  if (k == null) return 0;
  const werte = typeof k === 'object' ? Object.values(k) : [k];
  return Math.round(werte.reduce((n, v) => n + (Number(v) || 0), 0) * 2) / 2;
}

/**
 * Stunden je Monat: Ist aus den Zeiteinträgen, Soll aus Wochenstunden und
 * Arbeitstagen (bis heute, ab Eintritt, bis Austritt), Abwesenheiten
 * (Urlaub, Krank …) zählen als erfüllt. Feiertage sind nicht berücksichtigt.
 */
export function monatsStunden(m, zeiten = [], { monat, heute = isoTag(), land = '' } = {}) {
  const von0 = `${monat}-01`;
  const [j, mo] = monat.split('-').map(Number);
  const ende = `${monat}-${String(new Date(Date.UTC(j, mo, 0)).getUTCDate()).padStart(2, '0')}`;
  const von = m.eintrittsdatum && m.eintrittsdatum > von0 ? m.eintrittsdatum : von0;
  let bis = ende < heute ? ende : heute;
  if (m.austrittsdatum && m.austrittsdatum < bis) bis = m.austrittsdatum;
  const tpw = Number(m.arbeitstage) || 5;
  const frei = feiertagsSet(von0, ende, land);
  const feiertageImMonat = [...frei].filter((d) => d >= von && d <= bis && werktage(d, d, tpw) === 1).length;
  const ws = m.wochenstunden === '' || m.wochenstunden == null ? null : Number(m.wochenstunden);
  const proTag = ws === null || !Number.isFinite(ws) ? 0 : (ws * 60) / tpw;
  const abw = {};
  for (const a of m.abwesenheiten || []) {
    if (a.bis < von || a.von > bis) continue;
    abw[a.art] = (abw[a.art] || 0) + tageIn(a, von, bis, tpw, frei);
  }
  const abwTage = Object.entries(abw).filter(([k]) => k !== 'unbezahlt').reduce((s, [, n]) => s + n, 0);
  const sollTage = Math.max(0, werktage(von, bis, tpw, frei) - abwTage - (abw.unbezahlt || 0));
  const ist = zeiten.filter((z) => lebt(z) && z.mitarbeiterId === m.id && z.datum >= von0 && z.datum <= ende).reduce((s, z) => s + minuten(z), 0);
  const soll = Math.round(sollTage * proTag);
  return { monat, ist, soll, saldo: ist - soll, abwesenheit: abw, mitSoll: ws !== null, feiertage: feiertageImMonat };
}
