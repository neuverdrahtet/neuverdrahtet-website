/**
 * Navigation nach der 11er-Struktur und Module (Crafturio Runde 29a/29b).
 *
 * 1. Heute (eigener Eintrag oben) · 2. Kunden · 3. Vertrieb · 4. Aufträge ·
 * 5. Planung · 6. Service · 7. Material · 8. Finanzen · 9. Team ·
 * 10. Auswertung · 11. Einstellungen
 *
 * Die Einträge selbst bleiben, wo sie definiert sind (app.js, menue()); hier
 * werden sie nur neu zugeordnet. Kein Eintrag geht verloren: was keine
 * Zuordnung hat, landet über seine alte Gruppe in einem Bereich.
 */

export const BEREICHE_11 = [
  { id: 'kunden', icon: '👥', titel: 'Kunden' },
  { id: 'vertrieb', icon: '📨', titel: 'Vertrieb' },
  { id: 'auftraege', icon: '🛠', titel: 'Aufträge' },
  { id: 'planung', icon: '🗓', titel: 'Planung' },
  { id: 'service', icon: '🔧', titel: 'Service' },
  { id: 'material', icon: '📦', titel: 'Material' },
  { id: 'finanzen', icon: '💶', titel: 'Finanzen' },
  { id: 'team', icon: '👷', titel: 'Team' },
  { id: 'auswertung', icon: '📊', titel: 'Auswertung' },
  { id: 'einstellungen', icon: '⚙', titel: 'Einstellungen' },
];

/** Alte Gruppe (bis Runde 28) → Bereich, wenn die Route keine eigene Zuordnung hat. Auch für alte Links #/profil/<id>. */
export const ALTE_GRUPPE = { arbeit: 'auftraege', kunden: 'kunden', belege: 'finanzen', planung: 'planung', material: 'material', team: 'team', finanzen: 'finanzen', ablage: 'einstellungen', einstellungen: 'einstellungen' };

/** Routen mit eigener Zuordnung (alles andere über ALTE_GRUPPE). */
export const ROUTE_BEREICH = {
  // Vertrieb
  angebote: 'vertrieb', vorlagen: 'vertrieb', textbausteine: 'vertrieb', preisblatt: 'vertrieb', texte: 'vertrieb', gutscheine: 'vertrieb', abgelehnt: 'vertrieb',
  serienmail: 'vertrieb', empfehlungen: 'vertrieb', referenzen: 'vertrieb', zufriedenheit: 'vertrieb', rueckgewinnung: 'vertrieb',
  // Aufträge
  archiv: 'auftraege', protokollvorlagen: 'auftraege',
  // Planung
  plantafel: 'planung', tour: 'planung', umplanung: 'planung', fristen: 'planung', kapazitaet: 'planung', reservierung: 'planung',
  // Service
  kundendienst: 'service', partnerimport: 'service', vertraege: 'service', rahmenvertraege: 'service', reparaturen: 'service', dguv: 'service', notlicht: 'service',
  anlagen: 'service', leihgeraete: 'service', vermietung: 'service', gewaehrleistung: 'service', netzanmeldungen: 'service',
  // Material
  bausteinrechner: 'material',
  // Finanzen
  zahlungsmoral: 'finanzen', kreditlimit: 'finanzen', stundensatz: 'finanzen', gobd: 'finanzen', betriebsvertraege: 'finanzen',
  // Team
  notdienst: 'team', zuladung: 'team',
  // Auswertung
  wochenbericht: 'auswertung', kiassistent: 'auswertung', chefcockpit: 'auswertung', plattform: 'einstellungen', auswertung: 'auswertung', bwa: 'auswertung', jahresrueckblick: 'auswertung', produktiv: 'auswertung',
  fehlzeiten: 'auswertung', abcanalyse: 'auswertung', verbrauch: 'auswertung', vertragsrendite: 'auswertung', lieferantenbewertung: 'auswertung',
};

/** Hauptseite je Bereich steht oben (sonst bleibt die bisherige Reihenfolge). */
export const BEREICH_ERSTE = { kunden: 'kunden', vertrieb: 'angebote', auftraege: 'auftraege', planung: 'plantafel', service: 'kundendienst', material: 'artikel', finanzen: 'rechnungen', team: 'team', auswertung: 'auswertung', einstellungen: 'firma' };

/** Bereich einer Route (mit der alten Gruppe als Rückfall). */
export function bereichVon(route, alteGruppe) {
  return ROUTE_BEREICH[route] || ALTE_GRUPPE[alteGruppe] || 'einstellungen';
}

/**
 * Module, die sich im Onboarding und unter Einstellungen → Module ein- und
 * ausblenden lassen. Ausgeblendet heißt: nicht in Menü und Seitenleiste.
 * Die Seiten bleiben erreichbar (Suche, Links), Daten bleiben erhalten.
 */
export const MODULE = [
  { id: 'elektro', titel: 'Elektroplanung & Rechner', sub: 'Planung zum Projekt, PV, § 14a, Leitungsbedarf, Spannungsfall', routen: ['elektroplanung', 'pv', 'paragraf14a', 'leitungsbedarf', 'spannungsfall', 'netzanmeldungen', 'notlicht', 'vefk'] },
  { id: 'service', titel: 'Service & Wartung', sub: 'Kundendienst, Wartungsverträge, Anlagen, Prüfungen, Reparaturen, Leihgeräte', bereich: 'service' },
  { id: 'lager', titel: 'Lager & Einkauf', sub: 'Lager, Bestellungen, Großhandel, Inventur, Retouren, Pfand', bereich: 'material', ausser: ['artikel', 'bausteine'] },
  { id: 'team', titel: 'Team & Personal', sub: 'Mitarbeiter, Zeiten, Urlaub, Arbeitsschutz, Personalakte', bereich: 'team', ausser: ['team', 'mitarbeiter'] },
  { id: 'fuhrpark', titel: 'Fuhrpark', sub: 'Fahrtenbuch, Dienstwagen, Fahrzeugkosten, Tankkarten, Führerscheinkontrolle', routen: ['fahrtenbuch', 'dienstwagen', 'fahrzeugkosten', 'tankkarte', 'fuehrerschein', 'zuladung'] },
  { id: 'vertrieb', titel: 'Marketing & Kundenbindung', sub: 'Serien-Mail, Empfehlungen, Referenzen, Zufriedenheit, Rückgewinnung, Gutscheine', routen: ['serienmail', 'empfehlungen', 'referenzen', 'zufriedenheit', 'rueckgewinnung', 'gutscheine'] },
  { id: 'auswertung', titel: 'Auswertungen', sub: 'Wochenbericht, BWA, Jahresrückblick, ABC-Analyse, Fehlzeiten', bereich: 'auswertung', ausser: ['auswertung'] },
];

/** Routen eines Moduls (bei Bereichs-Modulen mit den Routen des Menüs). */
export function modulRouten(modul, alleEintraege) {
  if (modul.routen) return modul.routen;
  return alleEintraege.filter((e) => e.bereich === modul.bereich && !(modul.ausser || []).includes(e.route)).map((e) => e.route);
}

/** Vorschlag für die Module nach Gewerk und Betriebsgröße: Liste der auszublendenden Modul-IDs. */
export function moduleVorschlag({ gewerke = [], mitarbeiter = 0 } = {}) {
  const g = gewerke.map((x) => String(x).toLowerCase());
  const hat = (...w) => g.some((x) => w.some((y) => x.includes(y)));
  const aus = [];
  if (!hat('elektro', 'photovoltaik')) aus.push('elektro');
  if (!hat('elektro', 'sanitär', 'heizung', 'klima', 'photovoltaik', 'hausmeister', 'objekt', 'gebäudereinigung')) aus.push('service');
  if ((Number(mitarbeiter) || 0) < 1) aus.push('team', 'fuhrpark');
  return aus;
}

/**
 * Kompakt-Ansicht: der Kern für den Alltag eines kleinen Betriebs – Kunden,
 * Angebote, Aufträge, Planung, Zeiten, Rechnungen, Mahnungen, Belege und
 * Export. Alles andere steht nicht in Menü und Seitenleiste, bleibt aber
 * über die Suche (Strg K), Links und „Alle Funktionen“ erreichbar.
 * Einstellungen sind immer vollständig. Standard, solange betrieb.umfang
 * nicht 'voll' ist.
 */
export const KOMPAKT_ROUTEN = [
  'kunden', 'postfach',
  'angebote', 'vorlagen',
  'auftraege', 'kundendienst', 'vertraege', 'aufgaben',
  'plantafel',
  'artikel', 'bausteine', 'bestellungen',
  'rechnungen', 'mahnlauf', 'eingang', 'bank', 'datev',
  'team', 'mitarbeiter', 'wochenzettel', 'urlaubskalender',
  'auswertung',
];
export const istKompakt = (betrieb) => (betrieb?.umfang || 'kompakt') !== 'voll';

/**
 * Menü aus den bisherigen Gruppen in die 11er-Struktur bringen.
 * roh: [{ id, eintraege: [...] }] (falsche Einträge wie `false` werden übersprungen).
 * aus: ausgeblendete Modul-IDs. kompakt: nur KOMPAKT_ROUTEN (Einstellungen immer ganz).
 * Gibt [{ id, icon, titel, eintraege }] ohne leere Bereiche zurück.
 */
export function ordneMenue(roh, { aus = [], ausRouten = [], kompakt = false } = {}) {
  const alle = [];
  const gesehen = new Set();
  for (const g of roh || []) {
    for (const e of g.eintraege || []) {
      if (!e || gesehen.has(e.route)) continue;
      gesehen.add(e.route);
      alle.push({ ...e, bereich: bereichVon(e.route, g.id) });
    }
  }
  const versteckt = new Set(MODULE.filter((m) => aus.includes(m.id)).flatMap((m) => modulRouten(m, alle)));
  // Einzelne Funktionen ausblenden (betrieb.funktionenAus); Einstellungen bleiben immer
  alle.forEach((e) => { if (e.bereich !== 'einstellungen' && (ausRouten || []).includes(e.route)) versteckt.add(e.route); });
  if (kompakt) alle.forEach((e) => { if (e.bereich !== 'einstellungen' && !KOMPAKT_ROUTEN.includes(e.route)) versteckt.add(e.route); });
  const erst = (b) => (e) => (e.route === BEREICH_ERSTE[b.id] ? 0 : 1);
  return BEREICHE_11.map((b) => ({ ...b, eintraege: alle.filter((e) => e.bereich === b.id && !versteckt.has(e.route)).sort((x, y) => erst(b)(x) - erst(b)(y)) }))
    .filter((b) => b.eintraege.length || b.id === 'einstellungen');
}

// ---------------------------------------------------------------------------
// Eigene Seitenleiste je Person: Reihenfolge der Gruppen und Seiten, ganz ausblenden
// ---------------------------------------------------------------------------
const ROUTE_OK = /^[a-z0-9-]{1,40}$/;
const routenListe = (l, max = 200) => (Array.isArray(l) ? [...new Set(l.filter((r) => typeof r === 'string' && ROUTE_OK.test(r)))].slice(0, max) : []);

/** Gespeicherte Wahl bereinigen: { alle, an, aus, weg, gruppen, seiten } (alles optional). */
export function leisteBereinigen(w) {
  if (!w || typeof w !== 'object') return null;
  const seiten = {};
  if (w.seiten && typeof w.seiten === 'object') {
    for (const [g, l] of Object.entries(w.seiten).slice(0, 20)) if (ROUTE_OK.test(g)) { const r = routenListe(l, 80); if (r.length) seiten[g] = r; }
  }
  const aus = { an: routenListe(w.an), aus: routenListe(w.aus), weg: routenListe(w.weg), gruppen: routenListe(w.gruppen, 20), seiten };
  if (w.alle === true) aus.alle = true;
  return aus;
}

/** Reihenfolge nach Wahl: zuerst die gemerkten (falls vorhanden), dann der Rest in Originalfolge. */
function nachReihenfolge(liste, reihe, schluessel) {
  if (!reihe?.length) return liste;
  const pos = new Map(reihe.map((r, i) => [r, i]));
  return liste.map((x, i) => ({ x, i })).sort((a, b) => (pos.get(schluessel(a.x)) ?? 1000 + a.i) - (pos.get(schluessel(b.x)) ?? 1000 + b.i)).map((o) => o.x);
}

/**
 * Menügruppen nach der eigenen Wahl ordnen. weg: true blendet Seiten mit
 * wahl.weg ganz aus (Seitenleiste); Einstellungen bleiben immer.
 */
export function leisteOrdnen(gruppen, wahl, { weg = true } = {}) {
  const w = leisteBereinigen(wahl);
  if (!w) return gruppen;
  const wegSet = new Set(weg ? w.weg : []);
  return nachReihenfolge(gruppen, w.gruppen, (g) => g.id).map((g) => ({
    ...g,
    eintraege: nachReihenfolge(g.eintraege.filter((e) => g.id === 'einstellungen' || !wegSet.has(e.route)), w.seiten[g.id], (e) => e.route),
  })).filter((g) => g.eintraege.length || g.id === 'einstellungen');
}

/** Element in einer Liste um eins nach oben (-1) oder unten (+1) schieben. */
export function verschiebe(liste, wert, richtung) {
  const l = [...liste];
  const i = l.indexOf(wert);
  const j = i + richtung;
  if (i < 0 || j < 0 || j >= l.length) return l;
  [l[i], l[j]] = [l[j], l[i]];
  return l;
}
