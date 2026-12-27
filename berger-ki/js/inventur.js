// Inventur zum Stichtag: Zähllisten für Hauptlager und Fahrzeuge, Zählung im
// Büro oder durch die Monteure (Meldung art 'notiz', daten.inventur),
// Differenzen ausbuchen (lagerBuchung art 'inventur') und Inventurliste mit
// Bewertung zum Einkaufspreis. Gespeichert im Betrieb (betrieb.inventuren).
// Reine Logik (tests/runde14.test.mjs).
import { lagerBuchung } from './inventar.js';

export const INVENTUR_HINWEIS = 'Bewertung zum hinterlegten Einkaufspreis (netto). Hilfe für die Bestandsaufnahme – wie bewertet wird, stimmst du mit deinem Steuerberater ab. Keine Steuerberatung.';
export const MAX_INVENTUREN = 12;

const rund = (n, s = 3) => Math.round((Number(n) || 0) * 10 ** s) / 10 ** s;
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const text = (v, n = 120) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const zahl = (v) => {
  if (v === undefined || v === null || v === '') return NaN;
  const n = Number(String(v).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};
export const zaehlKey = (artikelId, ort) => `${artikelId}|${ort}`;

const lagerArtikel = (inventar) => (inventar || []).filter((x) => x.art === 'lager' && !x._geloescht && !x.ausgemustert);

/** Neue Inventur: Stichtag und Orte ('lager' und/oder Fahrzeug-IDs). */
export function neueInventur({ id, stichtag, orte = [], fahrzeuge = [], wer = '', jetzt = new Date().toISOString() } = {}) {
  if (!istDatum(stichtag)) throw new Error('Bitte den Stichtag angeben.');
  const namen = Object.fromEntries((fahrzeuge || []).map((f) => [f.id, f.name || f.kennzeichen || 'Fahrzeug']));
  const liste = [...new Set(orte)].filter((o) => o === 'lager' || namen[o]).map((o) => ({ id: o, name: o === 'lager' ? 'Hauptlager' : text(namen[o], 80) }));
  if (!liste.length) throw new Error('Bitte mindestens einen Ort wählen.');
  return { id: String(id || ''), stichtag, orte: liste, status: 'offen', zaehlung: {}, erstelltAm: jetzt, erstelltVon: text(wer, 80) };
}

/** Soll-Bestand (laut App) eines Artikels an einem Ort. */
export const sollAm = (a, ort) => rund(ort === 'lager' ? Number(a.bestand) || 0 : Number(a.fahrzeugBestand?.[ort]) || 0);

/** Zählliste eines Orts: im Lager alle Lagerartikel, im Fahrzeug die mit Bestand oder Soll dort. */
export function zaehlListe(inventar, inv, ort) {
  const z = inv?.zaehlung || {};
  return lagerArtikel(inventar)
    .filter((a) => ort === 'lager' || Number(a.fahrzeugBestand?.[ort]) > 0 || Number(a.fahrzeugSoll?.[ort]) > 0 || z[zaehlKey(a.id, ort)])
    .map((a) => {
      const c = z[zaehlKey(a.id, ort)];
      return {
        artikelId: a.id, name: text(a.name, 120), nr: text(a.artikelnummer, 40), lagerort: text(a.lagerort, 60), einheit: a.einheit || 'Stk.',
        soll: sollAm(a, ort), ist: c ? c.ist : '', gezaehlt: !!c, wer: c?.wer || '', ek: cent(a.ek),
      };
    })
    .sort((a, b) => (a.lagerort || '').localeCompare(b.lagerort || '', 'de') || a.name.localeCompare(b.name, 'de'));
}

/** Eine Zählung eintragen (leer = Zählung entfernen). */
export function zaehlen(inv, { artikelId, ort, menge, wer = '', am = new Date().toISOString() }) {
  if (inv.status !== 'offen') throw new Error('Diese Inventur ist schon abgeschlossen.');
  if (!inv.orte.some((o) => o.id === ort)) throw new Error('Dieser Ort gehört nicht zur Inventur.');
  const zaehlung = { ...(inv.zaehlung || {}) };
  const k = zaehlKey(artikelId, ort);
  if (menge === '' || menge === null || menge === undefined) delete zaehlung[k];
  else {
    const n = zahl(menge);
    if (!Number.isFinite(n) || n < 0 || n > 1e7) throw new Error('Bitte die gezählte Menge als Zahl angeben.');
    zaehlung[k] = { ist: rund(n), wer: text(wer, 80), am };
  }
  return { ...inv, zaehlung };
}

/** Stand der Inventur: je Ort gezählt/gesamt, Differenzen mit Wert. */
export function inventurStand(inventar, inv) {
  const orte = (inv.orte || []).map((o) => {
    const liste = zaehlListe(inventar, inv, o.id);
    return { ...o, gesamt: liste.length, gezaehlt: liste.filter((x) => x.gezaehlt).length, liste };
  });
  const differenzen = orte.flatMap((o) => o.liste.filter((x) => x.gezaehlt && Math.abs(x.ist - x.soll) > 1e-9)
    .map((x) => ({ ...x, ort: o.id, ortName: o.name, diff: rund(x.ist - x.soll), wertDiff: cent((x.ist - x.soll) * x.ek) })));
  const gesamt = orte.reduce((n, o) => n + o.gesamt, 0);
  const gezaehlt = orte.reduce((n, o) => n + o.gezaehlt, 0);
  return { orte, gesamt, gezaehlt, offen: gesamt - gezaehlt, differenzen, wertDiff: cent(differenzen.reduce((n, d) => n + d.wertDiff, 0)) };
}

/**
 * Abschluss: Differenzen als Inventurbuchung ins Lager, Inventurliste als
 * Schnappschuss (gezählt, sonst Bestand laut App „nicht gezählt“).
 * → { artikel: geänderte Lagerartikel, inv: abgeschlossene Inventur }
 */
export function inventurAbschliessen(inventar, inv, { wer = '', idFn = () => '', jetzt = new Date().toISOString() } = {}) {
  if (inv.status !== 'offen') throw new Error('Diese Inventur ist schon abgeschlossen.');
  const stand = inventurStand(inventar, inv);
  if (!stand.gezaehlt) throw new Error('Noch nichts gezählt.');
  const nachId = new Map(lagerArtikel(inventar).map((a) => [a.id, a]));
  const geaendert = new Map();
  for (const d of stand.differenzen) {
    const a = geaendert.get(d.artikelId) || nachId.get(d.artikelId);
    if (!a) continue;
    const { artikel } = lagerBuchung(a, { art: 'inventur', menge: d.ist, datum: inv.stichtag, ort: d.ort, ortName: d.ortName, wer, id: idFn(), notiz: `Inventur ${inv.stichtag}` });
    geaendert.set(a.id, artikel);
  }
  const zeilen = stand.orte.flatMap((o) => o.liste.map((x) => {
    const menge = x.gezaehlt ? x.ist : x.soll;
    return { ort: o.name, nr: x.nr, name: x.name, einheit: x.einheit, menge, ek: x.ek, wert: cent(menge * x.ek), gezaehlt: x.gezaehlt, diff: x.gezaehlt ? rund(x.ist - x.soll) : 0 };
  })).filter((z) => z.menge > 0 || z.gezaehlt);
  const ergebnis = {
    zeilen, anzahl: zeilen.length, ungezaehlt: stand.offen,
    summe: cent(zeilen.reduce((n, z) => n + z.wert, 0)), wertDiff: stand.wertDiff, differenzen: stand.differenzen.length,
  };
  return { artikel: [...geaendert.values()], inv: { ...inv, status: 'abgeschlossen', abgeschlossenAm: jetzt, abgeschlossenVon: text(wer, 80), ergebnis } };
}

/** Inventurliste als CSV (Semikolon, deutsche Zahlen). */
export function inventurCsv(inv) {
  const q = (v) => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const z = (n, s = 2) => (Number(n) || 0).toFixed(s).replace('.', ',');
  const zeilen = (inv.ergebnis?.zeilen || []).map((x) => [x.ort, x.nr, x.name, z(x.menge, 3).replace(/,?0+$/, ''), x.einheit, z(x.ek), z(x.wert), x.gezaehlt ? 'gezählt' : 'nicht gezählt (Bestand laut App)', x.diff ? z(x.diff, 3).replace(/,?0+$/, '') : '']);
  const kopf = ['Ort', 'Artikel-Nr.', 'Bezeichnung', 'Menge', 'Einheit', 'EK netto', 'Wert netto', 'Erfassung', 'Differenz'];
  return [[`Inventur zum ${inv.stichtag}`], kopf, ...zeilen, [], ['', '', 'Summe', '', '', '', z(inv.ergebnis?.summe)]].map((r) => r.map(q).join(';')).join('\r\n');
}

/** Letzte abgeschlossene Inventur zu einem Geschäftsjahr (Stichtag 1.12. bis 15.1. des Folgejahres). */
export function inventurZumJahr(inventuren = [], jahr) {
  const von = `${jahr}-12-01`;
  const bis = `${Number(jahr) + 1}-01-15`;
  return (inventuren || []).filter((i) => i.status === 'abgeschlossen' && i.stichtag >= von && i.stichtag <= bis)
    .sort((a, b) => b.stichtag.localeCompare(a.stichtag))[0] || null;
}

/**
 * Spiegel für die Mitarbeiter-App: offene Inventur mit den Fahrzeugen des
 * Mitarbeiters (Fahrer) und deren Artikeln – ohne Soll (blind zählen).
 */
export function inventurSpiegel(inventuren = [], inventar = [], maId) {
  const inv = (inventuren || []).find((i) => i.status === 'offen');
  if (!inv || !maId) return {};
  const meine = (inventar || []).filter((f) => f.art === 'fahrzeug' && !f._geloescht && f.fahrerId === maId && inv.orte.some((o) => o.id === f.id));
  if (!meine.length) return {};
  const fahrzeuge = meine.map((f) => ({
    id: f.id, name: text(f.name || f.kennzeichen || 'Fahrzeug', 80),
    artikel: zaehlListe(inventar, inv, f.id).slice(0, 300).map((x) => ({ id: x.artikelId, name: x.name, einheit: x.einheit, ...(x.gezaehlt ? { ist: x.ist } : {}) })),
  }));
  return { inventur: { id: inv.id, stichtag: inv.stichtag, fahrzeuge } };
}

/** Zählung aus der Mitarbeiter-App prüfen (daten.inventur). */
export function inventurMeldung(e = {}, spiegel = null) {
  const fz = spiegel ? spiegel.fahrzeuge?.find((f) => f.id === e.fahrzeugId) : { id: text(e.fahrzeugId, 64), name: text(e.fahrzeugName, 80), artikel: null };
  if ((spiegel && spiegel.id !== e.inventurId) || !fz?.id || !text(e.inventurId, 64)) throw new Error('Diese Inventur ist nicht mehr offen.');
  const erlaubt = fz.artikel ? new Set(fz.artikel.map((a) => a.id)) : null;
  const zaehlung = {};
  for (const [id, v] of Object.entries(e.zaehlung || {})) {
    if ((erlaubt && !erlaubt.has(id)) || !/^[\w-]{1,64}$/.test(id) || v === '' || v === null || v === undefined) continue;
    const n = zahl(v);
    if (!Number.isFinite(n) || n < 0 || n > 1e7) throw new Error('Bitte die Mengen als Zahl angeben.');
    zaehlung[id] = rund(n);
  }
  if (!Object.keys(zaehlung).length) throw new Error('Bitte mindestens eine Menge eintragen.');
  return { inventurId: text(e.inventurId, 64), fahrzeugId: fz.id, fahrzeugName: fz.name, zaehlung };
}

/** Zählung einer Meldung in die Inventur übernehmen (Büro). */
export function inventurAusMeldung(inv, daten, { wer = '', am = new Date().toISOString() } = {}) {
  if (!inv || inv.id !== daten?.inventurId || inv.status !== 'offen') return inv;
  let neu = inv;
  for (const [artikelId, menge] of Object.entries(daten.zaehlung || {})) {
    try { neu = zaehlen(neu, { artikelId, ort: daten.fahrzeugId, menge, wer, am }); } catch { /* Ort nicht mehr Teil der Inventur */ }
  }
  return neu;
}

/** Text der Meldung für die Akte. */
export const inventurText = (d) => `📦 Inventur ${d.fahrzeugName || 'Fahrzeug'}: ${Object.keys(d.zaehlung || {}).length} Artikel gezählt`;
