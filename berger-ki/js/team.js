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
 * Wochenübersicht je Mitarbeiter: Einträge Mo-So, Ist, Soll (Wochenstunden),
 * Stand der Freigabe (offen / freigegeben / geaendert = nach Freigabe geändert).
 */
export function wochenZeiten({ eintraege = [], mitarbeiter = [], freigaben = [], woche, standardWochenstunden = 40 }) {
  const bis = plusTageIso(woche, 6);
  const inWoche = eintraege.filter((e) => lebt(e) && e.mitarbeiterId && e.datum >= woche && e.datum <= bis);
  const fg = Object.fromEntries(freigaben.map((f) => [f.id, f]));
  const ids = new Set([...mitarbeiter.filter((m) => !m.ausgeschieden && !m._geloescht).map((m) => m.id), ...inWoche.map((e) => e.mitarbeiterId)]);
  const mById = Object.fromEntries(mitarbeiter.map((m) => [m.id, m]));
  return [...ids].map((mid) => {
    const m = mById[mid] || {};
    const liste = inWoche.filter((e) => e.mitarbeiterId === mid).sort((a, b) => `${a.datum}${a.startzeit || ''}`.localeCompare(`${b.datum}${b.startzeit || ''}`));
    const ist = liste.reduce((s, e) => s + minuten(e), 0);
    const wochenstunden = Number(m.wochenstunden);
    const soll = Math.round((Number.isFinite(wochenstunden) && m.wochenstunden !== '' && m.wochenstunden != null ? wochenstunden : standardWochenstunden) * 60);
    const f = fg[freigabeId(mid, woche)];
    const stand = !f ? 'offen' : f.signatur === zeitenSignatur(liste) ? 'freigegeben' : 'geaendert';
    const tage = Array.from({ length: 7 }, (_, i) => {
      const tag = plusTageIso(woche, i);
      return { tag, minuten: liste.filter((e) => e.datum === tag).reduce((s, e) => s + minuten(e), 0) };
    });
    return { mitarbeiterId: mid, name: m.name || 'Unbekannt', farbe: m.farbe || '', eintraege: liste, tage, ist, soll, saldo: ist - soll, stand, freigabe: f || null };
  }).filter((z) => z.eintraege.length || z.freigabe || z.soll > 0)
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

/** Zeitkonto: Summe (Ist - Soll) aller freigegebenen Wochen bis einschließlich `bisWoche`. */
export function zeitkonto(freigaben, mitarbeiterId, { bisWoche = '9999-12-31' } = {}) {
  const eigene = freigaben.filter((f) => f.mitarbeiterId === mitarbeiterId && f.woche <= bisWoche);
  return { saldo: eigene.reduce((s, f) => s + (Number(f.ist) - Number(f.soll) || 0), 0), wochen: eigene.length };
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
