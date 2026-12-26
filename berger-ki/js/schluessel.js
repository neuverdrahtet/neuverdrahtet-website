// Schlüsselverwaltung: Kundenschlüssel und Transponder mit Nummer.
// Am Schlüssel steht nur die Nummer – Name und Adresse kennt nur die App.
// Gespeichert am Kunden (kunde.schluessel), Ausgabe/Rückgabe mit Verlauf.

export const SCHLUESSEL_ARTEN = [['schluessel', 'Schlüssel'], ['transponder', 'Transponder/Chip'], ['karte', 'Zugangskarte'], ['code', 'Code/Schlüsseltresor']];
export const SCHLUESSEL_ICON = { schluessel: '🔑', transponder: '🏷', karte: '💳', code: '🔢' };
export const SCHLUESSEL_STANDARD_TAGE = 7;
export const SCHLUESSEL_HINWEIS = 'Am Schlüssel nur die Nummer anbringen – nie Name oder Adresse. Verlust sofort dem Kunden melden; ob die Betriebshaftpflicht Schlüsselverlust abdeckt, steht im Vertrag (keine Rechtsberatung).';
// Ort: buero (im Schlüsselkasten), ma (bei einem Mitarbeiter), kunde (zurück beim Kunden), verloren
export const SCHLUESSEL_ORT = { buero: 'im Büro', ma: 'beim Mitarbeiter', kunde: 'zurück beim Kunden', verloren: 'verloren' };

const text = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const isoOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const tage = (von, bis) => Math.round((new Date(`${bis}T12:00:00Z`) - new Date(`${von}T12:00:00Z`)) / 864e5);

/** Nächste freie Schlüsselnummer (S-001, S-002 …) über alle Kunden. */
export function naechsteSchluesselNr(kunden = []) {
  let max = 0;
  for (const k of kunden) for (const s of k.schluessel || []) { const n = Number(String(s.nr).replace(/\D/g, '')); if (n > max) max = n; }
  return `S-${String(max + 1).padStart(3, '0')}`;
}

/** Neuer Schlüssel beim Kunden (liegt danach im Büro). */
export function neuerSchluessel(e, { id, nr, heute, wer = '' }) {
  const art = SCHLUESSEL_ARTEN.some(([k]) => k === e.art) ? e.art : 'schluessel';
  const bezeichnung = text(e.bezeichnung, 120);
  if (!bezeichnung) throw new Error('Bitte angeben, wofür der Schlüssel ist (z. B. Haustür, Keller, Zählerraum).');
  const anzahl = Math.max(1, Math.min(20, Math.round(Number(e.anzahl) || 1)));
  const rueckgabeBis = isoOk(e.rueckgabeBis) ? e.rueckgabeBis : '';
  return { id: String(id), nr: text(nr, 20), art, bezeichnung, anzahl, ort: 'buero', maId: '', maName: '', seit: heute, rueckgabeBis, notiz: text(e.notiz, 300), verlauf: [{ art: 'eingang', am: heute, wer: text(wer, 80) }] };
}

function aendern(kunde, id, fn) {
  const liste = kunde.schluessel || [];
  const s = liste.find((x) => x.id === id);
  if (!s) throw new Error('Schlüssel nicht gefunden.');
  return { ...kunde, schluessel: liste.map((x) => (x.id === id ? fn(x) : x)) };
}

/** Ausgabe an einen Mitarbeiter (mit Unterschrift des Mitarbeiters). */
export function schluesselAusgeben(kunde, id, { maId, maName, heute, wer = '', unterschrift = null }) {
  if (!maId) throw new Error('An wen geht der Schlüssel?');
  return aendern(kunde, id, (s) => {
    if (s.ort === 'verloren') throw new Error('Dieser Schlüssel ist als verloren markiert.');
    if (s.ort === 'kunde') throw new Error('Der Schlüssel ist schon zurück beim Kunden.');
    const eintrag = { art: 'ausgabe', am: heute, wer: text(wer, 80), an: text(maName, 80), maId: String(maId), ...(unterschrift ? { unterschrift: { bild: unterschrift.bild, name: unterschrift.name, zeitpunkt: unterschrift.zeitpunkt } } : {}) };
    return { ...s, ort: 'ma', maId: String(maId), maName: text(maName, 80), seit: heute, rueckgabeGemeldet: null, verlauf: [...(s.verlauf || []), eintrag].slice(-50) };
  });
}

/** Rückgabe ins Büro, an den Kunden oder Verlust. */
export function schluesselZurueck(kunde, id, { wohin = 'buero', heute, wer = '', notiz = '' }) {
  if (!['buero', 'kunde', 'verloren'].includes(wohin)) throw new Error('Wohin geht der Schlüssel?');
  return aendern(kunde, id, (s) => ({
    ...s, ort: wohin, maId: '', maName: '', seit: heute, rueckgabeGemeldet: null,
    verlauf: [...(s.verlauf || []), { art: wohin === 'verloren' ? 'verlust' : wohin === 'kunde' ? 'kunde' : 'rueckgabe', am: heute, wer: text(wer, 80), von: s.maName || '', notiz: text(notiz, 200) }].slice(-50),
  }));
}

/** Mitarbeiter meldet aus der App: „abgegeben im Büro“ bzw. „dem Kunden zurückgegeben“ – das Büro bestätigt. */
export function rueckgabeMeldung(e) {
  const id = text(e?.id, 64);
  if (!id) throw new Error('Welcher Schlüssel?');
  const wohin = e.wohin === 'kunde' ? 'kunde' : e.wohin === 'verloren' ? 'verloren' : 'buero';
  return { id, wohin, notiz: text(e.notiz, 200) };
}

export const rueckgabeText = (r, s = null) => `🔑 Schlüssel ${s?.nr || ''} ${r.wohin === 'kunde' ? 'dem Kunden zurückgegeben' : r.wohin === 'verloren' ? 'VERLOREN' : 'im Büro abgegeben'}${r.notiz ? ` – ${r.notiz}` : ''}`.replace(/\s+/g, ' ');

/** Rückgabemeldung am Schlüssel vermerken (Büro bestätigt danach). */
export function rueckgabeVermerken(kunde, meldung) {
  const r = meldung?.daten?.schluesselRueckgabe;
  if (!r) return null;
  const s = (kunde.schluessel || []).find((x) => x.id === r.id);
  if (!s || s.ort !== 'ma' || s.maId !== meldung.mitarbeiterId) return null;
  return aendern(kunde, r.id, (x) => ({ ...x, rueckgabeGemeldet: { wohin: r.wohin, notiz: r.notiz, am: String(meldung.am).slice(0, 10), von: text(meldung.name, 80) } }));
}

/** Alle Schlüssel über alle Kunden: [{ s, kunde, draussenTage, ueberfaellig }]. */
export function schluesselUebersicht(kunden = [], { heute, tageMax = SCHLUESSEL_STANDARD_TAGE } = {}) {
  const liste = [];
  for (const k of kunden) for (const s of k.schluessel || []) {
    const draussenTage = s.ort === 'ma' && isoOk(s.seit) ? tage(s.seit, heute) : 0;
    const ueberfaellig = s.ort === 'ma' && (s.rueckgabeBis ? s.rueckgabeBis < heute : draussenTage > tageMax);
    liste.push({ s, kunde: k, draussenTage, ueberfaellig });
  }
  const rang = { ma: 0, buero: 1, verloren: 2, kunde: 3 };
  return liste.sort((a, b) => Number(b.ueberfaellig) - Number(a.ueberfaellig) || (rang[a.s.ort] ?? 9) - (rang[b.s.ort] ?? 9) || String(a.s.nr).localeCompare(String(b.s.nr)));
}

/** Für die Mitarbeiter-App: Schlüssel bei diesem Mitarbeiter (nur Nummer, Bezeichnung, Kundenname). */
export function schluesselSpiegel(kunden = [], maId, kundeName = (k) => k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ')) {
  const out = {};
  for (const k of kunden) for (const s of k.schluessel || []) {
    if (s.ort === 'ma' && s.maId === maId) out[s.id] = { nr: s.nr, art: s.art, bezeichnung: s.bezeichnung, kunde: text(kundeName(k), 80), seit: s.seit, rueckgabeBis: s.rueckgabeBis || '', gemeldet: s.rueckgabeGemeldet?.wohin || '' };
  }
  return { schluessel: out };
}

/** Kurzer Stand für das Baustellenblatt: wo liegen die Schlüssel des Kunden? */
export function schluesselFuerBaustelle(kunde) {
  return (kunde?.schluessel || []).filter((s) => s.ort === 'buero' || s.ort === 'ma').map((s) => ({ nr: s.nr, bezeichnung: s.bezeichnung, wo: s.ort === 'ma' ? s.maName : 'Büro' }));
}
