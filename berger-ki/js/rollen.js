// Rollen und Rechte (Crafturio Runde 25c).
//
// Die Datenbankregeln kennen drei Grundstufen (admin, buero, mitarbeiter).
// Darüber liegen Rollenprofile mit einer Liste von Rechten, die der Admin je
// Konto anpassen kann (bergerKiKonten/{uid}.profil und .rechte).
//
// Serverseitig geprüft (firestore.rules, bkRecht): "personal" (Personalakte).
// Alle anderen Rechte steuern derzeit nur, was die App anzeigt – das ist in
// RECHTE[].server vermerkt und in CRAFTURIO-ROLLEN.md dokumentiert.

/** Alle Rechte. server: true = von den Datenbankregeln erzwungen. */
export const RECHTE = [
  { k: 'personal', name: 'Personalakte', text: 'Steuer-ID, SV-Nummer, Bankverbindung, Lohn, Adresse, Gesundheits- und Familiendaten, Gespräche, Zeugnisse', server: true },
  { k: 'rechnungen', name: 'Rechnungen und Zahlungen', text: 'Rechnungen schreiben, Mahnungen, Zahlungseingänge, Kasse' },
  { k: 'kalkulation', name: 'Angebote und Kalkulation', text: 'Angebote, Preise, Bausteine, Stundensätze' },
  { k: 'einkauf', name: 'Einkaufspreise', text: 'Einkaufspreise, Lieferanten, Bestellungen, Großhändler' },
  { k: 'kunden', name: 'Kunden', text: 'Kundenakte, Kontakte, Kundenportal' },
  { k: 'planung', name: 'Planung', text: 'Plantafel, Termine, Touren, Wochenplan' },
  { k: 'lager', name: 'Lager und Geräte', text: 'Lager, Inventar, Fahrzeuge, Werkzeug' },
  { k: 'auswertungen', name: 'Auswertungen', text: 'Kennzahlen, Deckungsbeitrag, BWA, Liquidität' },
  { k: 'export', name: 'Export', text: 'DATEV-, Lohn- und Datenexport, Datensicherung' },
  { k: 'einstellungen', name: 'Einstellungen', text: 'Firmendaten, Briefpapier, Verbindungen' },
  { k: 'benutzer', name: 'Benutzer', text: 'Mitarbeiter einladen und App-Zugänge verwalten' },
  { k: 'ki', name: 'KI-Funktionen', text: 'KI-Kalkulation, Belege lesen, Texte' },
];
export const RECHTE_SCHLUESSEL = RECHTE.map((r) => r.k);

const alle = RECHTE_SCHLUESSEL;
const ohne = (...weg) => alle.filter((k) => !weg.includes(k));

/**
 * 15 Rollenprofile. stufe = Grundstufe in den Datenbankregeln.
 * Mitarbeiter-Profile arbeiten in der Mitarbeiter-App; Rechte spielen dort
 * keine Rolle (sie sehen nur ihre Baustellen, ohne Preise, ohne KI).
 */
export const PROFILE = [
  { k: 'inhaber', name: 'Inhaber / Geschäftsführung', stufe: 'admin', rechte: alle },
  { k: 'betriebsleitung', name: 'Betriebsleitung', stufe: 'admin', rechte: alle },
  { k: 'buero', name: 'Büro / Verwaltung', stufe: 'buero', rechte: ohne('personal', 'einstellungen') },
  { k: 'buchhaltung', name: 'Buchhaltung', stufe: 'buero', rechte: ['rechnungen', 'einkauf', 'kunden', 'auswertungen', 'export'] },
  { k: 'personal', name: 'Personal / Lohn', stufe: 'buero', rechte: ['personal', 'planung', 'export', 'benutzer'] },
  { k: 'disposition', name: 'Disposition', stufe: 'buero', rechte: ['planung', 'kunden', 'lager', 'benutzer'] },
  { k: 'projektleitung', name: 'Projektleitung', stufe: 'buero', rechte: ['kalkulation', 'kunden', 'planung', 'lager', 'auswertungen', 'ki'] },
  { k: 'bauleitung', name: 'Bauleitung / Meister', stufe: 'buero', rechte: ['kalkulation', 'kunden', 'planung', 'lager', 'ki'] },
  { k: 'kalkulation', name: 'Kalkulation / Vertrieb', stufe: 'buero', rechte: ['kalkulation', 'einkauf', 'kunden', 'ki'] },
  { k: 'einkauf', name: 'Einkauf / Lager', stufe: 'buero', rechte: ['einkauf', 'lager'] },
  { k: 'kundendienst', name: 'Kundendienst-Leitung', stufe: 'buero', rechte: ['kunden', 'planung', 'lager', 'rechnungen'] },
  { k: 'assistenz', name: 'Assistenz / Empfang', stufe: 'buero', rechte: ['kunden', 'planung'] },
  { k: 'monteur', name: 'Monteur / Geselle', stufe: 'mitarbeiter', rechte: [] },
  { k: 'azubi', name: 'Auszubildende', stufe: 'mitarbeiter', rechte: [] },
  { k: 'helfer', name: 'Helfer / Aushilfe', stufe: 'mitarbeiter', rechte: [] },
];

export const profil = (k) => PROFILE.find((p) => p.k === k) || null;
export const profileFuerStufe = (stufe) => PROFILE.filter((p) => p.stufe === stufe);

/** Name, der in Listen angezeigt wird: Profil, sonst die Grundstufe. */
export function profilName(konto, stufenNamen = {}) {
  return profil(konto?.profil)?.name || stufenNamen[konto?.rolle] || konto?.rolle || '';
}

/**
 * Ob ein Konto ein Recht hat – wie bkRecht() in firestore.rules: Admins
 * immer, Konten ohne Rechteliste (alle von vor 25c) ebenfalls.
 * Ohne Kontenverwaltung (Einzelnutzer, Demo) gibt es keine Einschränkung.
 */
export function hatRecht(konto, recht) {
  if (!konto) return true;
  if (konto.rolle === 'admin') return true;
  if (konto.rolle === 'mitarbeiter') return false;
  if (!Array.isArray(konto.rechte)) return true;
  return konto.rechte.includes(recht);
}

/** Saubere Rechteliste (nur bekannte, ohne Doppelte, feste Reihenfolge). */
export const rechteSauber = (liste) => RECHTE_SCHLUESSEL.filter((k) => (liste || []).includes(k));

/** Änderung für ein Konto, wenn der Admin ein Profil wählt. */
export function profilAnwenden(k) {
  const p = profil(k);
  if (!p) throw new Error('Unbekanntes Rollenprofil.');
  return { rolle: p.stufe, profil: p.k, rechte: p.stufe === 'buero' ? rechteSauber(p.rechte) : [] };
}

/**
 * Personalakte (serverseitig getrennt): diese Felder liegen in
 * <bestand>/personal/{id}, nicht im Mitarbeiter-Dokument. Muss mit
 * personalFelder() in firestore.rules übereinstimmen.
 */
export const PERSONAL_FELDER = ['steuerId', 'steuerklasse', 'krankenkasse', 'svNummer', 'iban', 'lohn', 'lohnart', 'geburtsdatum', 'strasse', 'plz', 'ort', 'notfallName', 'notfallTelefon', 'notizen', 'schwerbehinderung', 'mutterschutz', 'familienzeiten', 'gespraeche', 'zeugnisse', 'efz', 'krankzeiten'];

/**
 * Gesundheitsdaten in Abwesenheiten (Runde 25c): Krank-Zeiträume stehen
 * vollständig nur in der Personalakte (Feld krankzeiten). Im
 * Mitarbeiter-Dokument, das die Planung braucht, bleibt nur ein neutraler
 * Eintrag „abwesend“ mit gleicher ID und gleichem Zeitraum – ohne Grund und Notiz.
 */
export const GESUNDHEIT_ARTEN = ['krank'];
export const NEUTRAL_ART = 'abwesend';
const neutral = (a) => ({ id: a.id, art: NEUTRAL_ART, von: a.von, bis: a.bis, ...(a.halb ? { halb: true } : {}) });

/**
 * Teilt einen Mitarbeiter-Datensatz in öffentlichen Teil und Personalakte.
 * krankLeer: Krank-Zeiten auch dann in die Personalakte schreiben, wenn es
 * keine (mehr) gibt – für Konten, die die Personalakte lesen dürfen, damit
 * gelöschte Einträge auch dort verschwinden.
 */
export function personalTeilen(obj, { krankLeer = false } = {}) {
  const oeffentlich = {};
  const personal = { id: obj.id };
  for (const [k, v] of Object.entries(obj || {})) {
    if (PERSONAL_FELDER.includes(k)) { if (v !== undefined) personal[k] = v; } else oeffentlich[k] = v;
  }
  if (Array.isArray(obj?.abwesenheiten)) {
    const krank = obj.abwesenheiten.filter((a) => a && GESUNDHEIT_ARTEN.includes(a.art));
    if (krank.length || krankLeer) personal.krankzeiten = krank;
    if (krank.length) oeffentlich.abwesenheiten = obj.abwesenheiten.map((a) => (a && GESUNDHEIT_ARTEN.includes(a.art) ? neutral(a) : a));
  }
  const echt = Object.keys(personal).filter((k) => k !== 'id' && !(k === 'krankzeiten' && !personal.krankzeiten.length));
  return { oeffentlich, personal, hatPersonal: echt.length > 0, mitKrank: 'krankzeiten' in personal };
}

/** Fügt die Personalakte wieder an (Personalakte hat Vorrang vor Altbestand). */
export function personalZusammen(m, p) {
  if (!p) return m;
  const { id: _id, aktualisiertAm: _a, krankzeiten, ...felder } = p;
  const erg = { ...m, ...felder };
  // Neutrale Einträge durch die vollständigen Krank-Zeiten ersetzen. Der neutrale
  // Eintrag ist der Anker: wurde er gelöscht, bleibt auch die Krank-Zeit weg.
  if (Array.isArray(krankzeiten) && krankzeiten.length && Array.isArray(m.abwesenheiten)) {
    const nachId = new Map(krankzeiten.filter((a) => a?.id).map((a) => [a.id, a]));
    erg.abwesenheiten = m.abwesenheiten.map((a) => (a?.art === NEUTRAL_ART && nachId.has(a.id) ? nachId.get(a.id) : a));
  }
  return erg;
}
