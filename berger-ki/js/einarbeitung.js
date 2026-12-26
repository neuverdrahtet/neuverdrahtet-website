// Einarbeitung neuer Mitarbeiter: Checkliste mit Pate und Fortschritt.
// Der Mitarbeiter sieht seine Punkte in der App und meldet Erledigtes; das Büro hakt ab.

// [id, gruppe, text, wer: 'buero'|'ma'|'pate']
export const EINARBEITUNG_VORLAGE = [
  ['unterlagen', 'Vor dem ersten Tag', 'Arbeitsvertrag unterschrieben, Personalbogen, Steuer-ID, SV-Nummer, Bankverbindung', 'buero'],
  ['nachweise', 'Vor dem ersten Tag', 'Gesellenbrief/Qualifikationen und Führerschein (Kopie) in der Akte', 'buero'],
  ['app', 'Erster Tag', 'App-Zugang eingerichtet und Anmeldung getestet', 'buero'],
  ['rundgang', 'Erster Tag', 'Rundgang: Lager, Werkstatt, Erste-Hilfe-Kasten, Feuerlöscher, Sammelplatz', 'pate'],
  ['psa', 'Erster Tag', 'PSA und Arbeitskleidung ausgegeben (Größen erfasst)', 'buero'],
  ['unterweisung', 'Erste Woche', 'Erstunterweisung: 5 Sicherheitsregeln, Leitern, Elektrowerkzeuge, Erste Hilfe', 'buero'],
  ['werkzeug', 'Erste Woche', 'Werkzeug und Messgeräte ausgegeben', 'pate'],
  ['fahrzeug', 'Erste Woche', 'Einweisung Firmenfahrzeug (Ladungssicherung, Abfahrtskontrolle)', 'pate'],
  ['ablaeufe', 'Erste Woche', 'Abläufe in der App: Stempeln, Fotos, Tagebuch, Regiebericht, Material', 'pate'],
  ['datenschutz', 'Erste Woche', 'Merkblatt Datenschutz und Verschwiegenheit gelesen', 'ma'],
  ['messen', 'Erster Monat', 'Prüfen und Messen nach Betriebsstandard (Protokolle) gezeigt', 'pate'],
  ['kunde', 'Erster Monat', 'Verhalten beim Kunden: Schuhe, Schlüssel, Schaden melden, nichts zusagen', 'pate'],
  ['gespraech', 'Erster Monat', 'Feedbackgespräch nach 4 Wochen', 'buero'],
  ['probezeit', 'Probezeit', 'Gespräch vor Ende der Probezeit', 'buero'],
];
export const EINARBEITUNG_WER = { buero: 'Büro', ma: 'Mitarbeiter', pate: 'Pate' };
export const EINARBEITUNG_HINWEIS = 'Die Liste ist ein Vorschlag und kann je Mitarbeiter angepasst werden. Erstunterweisung und arbeitsmedizinische Vorsorge richten sich nach der Gefährdungsbeurteilung – keine Rechtsberatung.';

const text = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const isoOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');

/** Neue Einarbeitung aus der Vorlage (plus eigene Punkte, eine Zeile je Punkt). */
export function einarbeitungStarten({ start, pateId = '', pateName = '', eigene = '' }, { heute }) {
  const s = isoOk(start) ? start : heute;
  const punkte = EINARBEITUNG_VORLAGE.map(([id, gruppe, t, wer]) => ({ id, gruppe, text: t, wer, erledigt: false, am: '', von: '' }));
  String(eigene || '').split('\n').map((x) => text(x, 200)).filter(Boolean).slice(0, 20).forEach((t, i) => punkte.push({ id: `eigen${i + 1}`, gruppe: 'Eigene Punkte', text: t, wer: 'buero', erledigt: false, am: '', von: '' }));
  return { start: s, pateId: text(pateId, 64), pateName: text(pateName, 80), punkte, abgeschlossen: '' };
}

/** Punkt abhaken (oder zurücksetzen). */
export function punktSetzen(e, punktId, an, { heute, wer = '' }) {
  if (!e) throw new Error('Keine Einarbeitung angelegt.');
  if (!e.punkte.some((p) => p.id === punktId)) throw new Error('Punkt nicht gefunden.');
  const punkte = e.punkte.map((p) => (p.id === punktId ? { ...p, erledigt: !!an, am: an ? heute : '', von: an ? text(wer, 80) : '', gemeldet: an ? p.gemeldet || '' : '' } : p));
  return { ...e, punkte, abgeschlossen: punkte.every((p) => p.erledigt) ? e.abgeschlossen || heute : '' };
}

export function fortschritt(e) {
  const n = e?.punkte?.length || 0;
  const fertig = (e?.punkte || []).filter((p) => p.erledigt).length;
  return { fertig, gesamt: n, prozent: n ? Math.round((fertig / n) * 100) : 0 };
}

/** Meldung aus der App: „erledigt“ für einen Punkt. */
export function einarbeitungMeldung(e) {
  const punktId = text(e?.punktId, 40);
  if (!punktId) throw new Error('Welcher Punkt?');
  return { punktId };
}

/** Meldung übernehmen: Punkt als vom Mitarbeiter gemeldet markieren (Büro bestätigt). */
export function einarbeitungUebernehmen(m, meldung) {
  const id = meldung?.daten?.einarbeitung?.punktId;
  const e = m?.einarbeitung;
  if (!e || !id) return null;
  const p = e.punkte.find((x) => x.id === id);
  if (!p || p.erledigt || p.gemeldet) return null;
  // Punkte, die der Mitarbeiter selbst erledigt (z. B. Merkblatt gelesen), gelten sofort als erledigt
  if (p.wer === 'ma') return { ...m, einarbeitung: punktSetzen(e, id, true, { heute: String(meldung.am).slice(0, 10), wer: meldung.name || '' }) };
  return { ...m, einarbeitung: { ...e, punkte: e.punkte.map((x) => (x.id === id ? { ...x, gemeldet: String(meldung.am).slice(0, 10) } : x)) } };
}

/** Offene Einarbeitungen (für die Startseite): [{ m, f, gemeldet }]. */
export function offeneEinarbeitungen(mitarbeiter = []) {
  return mitarbeiter.filter((m) => !m.ausgeschieden && m.einarbeitung && !m.einarbeitung.abgeschlossen)
    .map((m) => ({ m, f: fortschritt(m.einarbeitung), gemeldet: m.einarbeitung.punkte.filter((p) => p.gemeldet && !p.erledigt).length }));
}

/** Für die Mitarbeiter-App. */
export function einarbeitungSpiegel(m) {
  const e = m?.einarbeitung;
  if (!e || e.abgeschlossen) return {};
  return { einarbeitung: { start: e.start, pate: e.pateName || '', punkte: e.punkte.map((p) => ({ id: p.id, gruppe: p.gruppe, text: p.text, wer: p.wer, erledigt: !!p.erledigt, gemeldet: !!p.gemeldet })) } };
}
