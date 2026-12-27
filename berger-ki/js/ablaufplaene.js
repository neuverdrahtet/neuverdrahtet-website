// Ablaufpläne je Gewerk: typische Arbeitsschritte jedes Gewerks mit Dauer
// (Arbeitstage), Reihenfolge und Hinweisen, dazu Gesamtabläufe (Neubau,
// Kernsanierung, Dachausbau, Bad, Küche) mit allen Gewerken. Grundlage für
// den Bauzeitenplan: als Vorlage beginnen oder an einen vorhandenen Plan
// anhängen. Das eigene Gewerk wird als „eigene Leistung“ markiert.
// Richtwerte für ein Einfamilienhaus – bitte an die Baustelle anpassen.
// Reine Logik (tests/runde17.test.mjs).

import { vorgang } from './bauzeitenplan.js';

// Schritt: [Name, Dauer (AT), Vorgänger (Index im selben Ablauf), Hinweis]
export const GEWERK_ABLAEUFE = {
  abbruch: { name: 'Abbruch / Entkernung', icon: '🔨', schritte: [
    ['Schadstoffe prüfen (Asbest, KMF, PAK)', 2, [], 'Vor dem Abbruch: Gutachten bei Baujahr vor 1993'],
    ['Strom/Wasser/Gas abklemmen bzw. sichern', 1, [0], 'Baustrom vom Elektriker stellen lassen'],
    ['Rückbau Einbauten und Beläge', 4, [1]],
    ['Schutt entsorgen, Container', 1, [2], 'Entsorgungsnachweise aufbewahren'],
  ] },
  erdarbeiten: { name: 'Erdarbeiten', icon: '🚜', schritte: [
    ['Baugrube ausheben', 3, []],
    ['Fundamenterder / Ringerder verlegen', 1, [0], 'DIN 18014 – Elektriker vor dem Betonieren'],
    ['Grundleitungen und Hausanschlüsse (Leerrohre)', 2, [0]],
    ['Verfüllen und verdichten', 2, [1, 2]],
  ] },
  rohbau: { name: 'Rohbau / Maurer', icon: '🧱', schritte: [
    ['Bodenplatte bzw. Fundamente', 5, [], 'Fundamenterder vorher abnehmen lassen'],
    ['Mauerwerk Erdgeschoss', 8, [0]],
    ['Decke über EG', 3, [1], 'Leerrohre/Deckendosen vor dem Betonieren einlegen'],
    ['Mauerwerk Obergeschoss', 7, [2]],
    ['Ringanker, Giebel, Schornstein', 3, [3]],
  ] },
  zimmerer: { name: 'Zimmerer / Dachstuhl', icon: '🪵', schritte: [
    ['Abbund und Dachstuhl richten', 3, []],
    ['Unterspannbahn, Lattung', 2, [0]],
    ['Dachfenster einbauen', 1, [1]],
  ] },
  dach: { name: 'Dachdecker', icon: '🏠', schritte: [
    ['Eindeckung', 5, [], 'Durchführungen für PV, Antenne, Lüftung vorher festlegen'],
    ['Klempnerarbeiten: Rinnen, Fallrohre, Anschlüsse', 2, [0]],
    ['Dachdämmung / Zwischensparren', 3, [0]],
    ['Blitzschutz-Fangeinrichtung (falls geplant)', 1, [0], 'Mit Elektriker abstimmen'],
  ] },
  fenster: { name: 'Fenster und Außentüren', icon: '🪟', schritte: [
    ['Aufmaß nach Rohbau', 1, []],
    ['Fertigung / Lieferzeit', 20, [0], 'Lieferzeit früh einplanen'],
    ['Fenster und Haustür einbauen', 3, [1]],
    ['Rollläden / Raffstores montieren', 2, [2], 'Elektroanschluss der Antriebe vorher verlegen'],
  ] },
  elektro: { name: 'Elektro', icon: '⚡', schritte: [
    ['Baustrom und Fundamenterder', 1, [], 'Messprotokoll Erder'],
    ['Rohinstallation: Dosen, Leerrohre, Leitungen', 8, [0], 'Vor Putz: Abnahme mit dem Kunden (Steckdosen/Schalter-Positionen)'],
    ['Zählerschrank und Unterverteilung setzen', 2, [1], 'TAB des Netzbetreibers beachten'],
    ['Datennetz, SAT, Klingel verlegen', 2, [1]],
    ['Feininstallation: Schalter, Steckdosen, Leuchten', 4, [1, 3], 'Nach Maler'],
    ['Prüfung und Messung (DIN VDE 0100-600)', 1, [4, 2], 'Prüfprotokoll erstellen'],
    ['Inbetriebsetzung beim Netzbetreiber, Zählersetzung', 5, [5]],
    ['Übergabe mit Dokumentation', 1, [6]],
  ] },
  sanitaer: { name: 'Sanitär', icon: '🚿', schritte: [
    ['Grundleitungen / Abwasser', 2, []],
    ['Rohinstallation Trink- und Abwasser', 5, [0]],
    ['Druckprobe und Protokoll', 1, [1], 'Vor dem Verschließen der Schlitze'],
    ['Vorwandinstallation', 2, [2]],
    ['Endmontage Objekte (WC, Waschtisch, Dusche)', 3, [3], 'Nach Fliesen'],
    ['Inbetriebnahme, Spülung, Einweisung', 1, [4]],
  ] },
  heizung: { name: 'Heizung', icon: '🔥', schritte: [
    ['Heizlastberechnung und Auslegung', 2, []],
    ['Rohinstallation Heizungsleitungen', 4, [0]],
    ['Fußbodenheizung verlegen (vor Estrich)', 3, [1], 'Druckprobe vor dem Estrich'],
    ['Wärmeerzeuger setzen (z. B. Wärmepumpe)', 3, [1], 'Elektroanschluss und Netzanmeldung WP'],
    ['Hydraulischer Abgleich und Inbetriebnahme', 2, [2, 3]],
    ['Belegreifheizen für den Estrich', 10, [4], 'Protokoll an Bodenleger'],
  ] },
  lueftung: { name: 'Lüftung', icon: '🌬', schritte: [
    ['Lüftungskonzept (DIN 1946-6)', 1, []],
    ['Lüftungskanäle verlegen', 4, [0]],
    ['Lüftungsgerät montieren', 1, [1], 'Stromanschluss vorsehen'],
    ['Einregulierung und Protokoll', 1, [2]],
  ] },
  trockenbau: { name: 'Trockenbau', icon: '📐', schritte: [
    ['Ständerwerk stellen', 3, [], 'Elektro- und Sanitär-Rohinstallation in den Wänden abwarten'],
    ['Dämmung und Dampfbremse', 2, [0]],
    ['Beplanken', 3, [1]],
    ['Spachteln (Q2/Q3)', 3, [2]],
  ] },
  putz: { name: 'Innenputz', icon: '🧽', schritte: [
    ['Untergrund vorbereiten, Eckschienen', 1, [], 'Erst wenn Elektro-/Sanitär-Rohinstallation abgenommen ist'],
    ['Innenputz auftragen', 6, [0]],
    ['Trocknen und Lüften', 10, [1], 'Trocknungszeit ca. 1 Tag je mm Putz'],
  ] },
  estrich: { name: 'Estrich', icon: '⬛', schritte: [
    ['Randdämmstreifen, Trittschalldämmung', 1, []],
    ['Estrich einbringen', 2, [0], 'Fußbodenheizung und Leerrohre müssen liegen'],
    ['Trocknung / Belegreife (CM-Messung)', 20, [1], 'Zementestrich: ca. 1 Woche je cm'],
  ] },
  fliesen: { name: 'Fliesen', icon: '🔲', schritte: [
    ['Abdichtung Nassbereiche', 2, [], 'DIN 18534'],
    ['Wandfliesen', 4, [0]],
    ['Bodenfliesen', 3, [1]],
    ['Verfugen, Silikon', 1, [2]],
  ] },
  maler: { name: 'Maler', icon: '🖌', schritte: [
    ['Abdecken und Untergrund vorbereiten', 1, []],
    ['Grundieren, Tapezieren', 3, [0]],
    ['Anstrich', 3, [1]],
  ] },
  boden: { name: 'Bodenbelag', icon: '🪵', schritte: [
    ['Untergrund prüfen, CM-Messung', 1, []],
    ['Belag verlegen (Parkett, Vinyl, Teppich)', 4, [0]],
    ['Sockelleisten', 1, [1]],
  ] },
  tischler: { name: 'Tischler / Innentüren', icon: '🚪', schritte: [
    ['Aufmaß Türen und Einbauten', 1, []],
    ['Fertigung / Lieferzeit', 15, [0]],
    ['Innentüren und Zargen einbauen', 2, [1], 'Nach Bodenbelag'],
    ['Einbaumöbel, Treppe', 3, [1]],
  ] },
  kueche: { name: 'Küche', icon: '🍳', schritte: [
    ['Küchenplanung mit Anschlussplan', 2, [], 'Herd 400 V, Spülmaschine, Kühlschrank, Dunstabzug an Elektro geben'],
    ['Lieferzeit', 25, [0]],
    ['Küchenmontage', 2, [1]],
    ['Elektro- und Wasseranschluss der Geräte', 1, [2]],
  ] },
  fassade: { name: 'Fassade / WDVS', icon: '🏢', schritte: [
    ['Gerüst stellen', 1, []],
    ['Dämmplatten kleben und dübeln', 6, [0], 'Außenleuchten, Kameras, Wallbox-Leitungen vorher durchführen'],
    ['Armierung und Oberputz', 5, [1]],
    ['Gerüst abbauen', 1, [2]],
  ] },
  aussen: { name: 'Außenanlagen', icon: '🌳', schritte: [
    ['Leitungen für Außenbeleuchtung, Wallbox, Garten', 2, [], 'Erdkabel NYY bzw. im Schutzrohr, Trassenband'],
    ['Wege und Pflaster', 5, [0]],
    ['Zaun, Garten, Rasen', 4, [1]],
  ] },
  geruest: { name: 'Gerüstbau', icon: '🏗', schritte: [
    ['Gerüst stellen und freigeben', 1, []],
    ['Gerüst abbauen', 1, [0]],
  ] },
  netzbetreiber: { name: 'Netzbetreiber / Versorger', icon: '🔌', schritte: [
    ['Netzanschluss beantragen', 15, [], 'Früh stellen – Bearbeitungszeit beachten'],
    ['Hausanschluss herstellen', 3, [0]],
    ['Zählersetzung', 5, [1], 'Fertigmeldung durch den Elektro-Installateur'],
  ] },
};

// Gesamtabläufe: [Gewerk-Schlüssel, Name, Dauer, Vorgänger (Index), Hinweis]
export const GESAMT_ABLAEUFE = {
  'gesamt-neubau': { name: 'Neubau Einfamilienhaus – alle Gewerke', icon: '🏡', schritte: [
    ['erdarbeiten', 'Erdarbeiten mit Fundamenterder', 5, []],
    ['rohbau', 'Rohbau', 26, [0]],
    ['zimmerer', 'Dachstuhl', 5, [1]],
    ['dach', 'Dacheindeckung', 7, [2]],
    ['fenster', 'Fenster und Außentüren', 3, [3], 'Lieferzeit vorher bestellen'],
    ['elektro', 'Elektro-Rohinstallation', 8, [3]],
    ['sanitaer', 'Sanitär-Rohinstallation mit Druckprobe', 6, [3]],
    ['heizung', 'Heizungsleitungen', 4, [3]],
    ['lueftung', 'Lüftungskanäle', 4, [3]],
    ['putz', 'Innenputz mit Trocknung', 15, [4, 5, 6, 7, 8]],
    ['heizung', 'Fußbodenheizung verlegen', 3, [9]],
    ['estrich', 'Estrich mit Trocknung', 23, [10]],
    ['fassade', 'Fassade / WDVS', 12, [4]],
    ['fliesen', 'Fliesen', 9, [11]],
    ['maler', 'Maler', 6, [11]],
    ['elektro', 'Elektro-Feininstallation und Prüfung', 5, [14]],
    ['sanitaer', 'Sanitär-Endmontage', 3, [13]],
    ['heizung', 'Wärmepumpe in Betrieb, Abgleich', 3, [11]],
    ['boden', 'Bodenbelag', 5, [14]],
    ['tischler', 'Innentüren', 2, [18]],
    ['kueche', 'Küchenmontage und Anschluss', 3, [18]],
    ['netzbetreiber', 'Zählersetzung Netzbetreiber', 5, [15]],
    ['aussen', 'Außenanlagen', 10, [12]],
    ['elektro', 'Abnahme und Übergabe', 1, [16, 17, 19, 20, 21]],
  ] },
  'gesamt-kernsanierung': { name: 'Kernsanierung Altbau – alle Gewerke', icon: '🏚️', schritte: [
    ['abbruch', 'Entkernung und Schadstoffe', 8, []],
    ['elektro', 'Baustrom, Altanlage stilllegen', 1, [0]],
    ['rohbau', 'Durchbrüche, Mauerwerk ausbessern', 5, [0]],
    ['fenster', 'Neue Fenster', 3, [2]],
    ['elektro', 'Elektro-Rohinstallation, neue Verteilung', 10, [1, 2]],
    ['sanitaer', 'Sanitär-Rohinstallation mit Druckprobe', 6, [2]],
    ['heizung', 'Heizungsleitungen / Heizkörper vorbereiten', 4, [2]],
    ['trockenbau', 'Trockenbau, Vorwände', 8, [4, 5]],
    ['putz', 'Putz und Schlitze schließen', 12, [4, 5, 6]],
    ['estrich', 'Estrich bzw. Trockenestrich', 15, [8]],
    ['fliesen', 'Fliesen Bad/Küche', 8, [9, 7]],
    ['maler', 'Maler', 6, [9, 7]],
    ['elektro', 'Elektro-Feininstallation, Prüfung', 4, [11]],
    ['sanitaer', 'Sanitär-Endmontage', 3, [10]],
    ['heizung', 'Heizung in Betrieb', 2, [11]],
    ['boden', 'Bodenbelag', 5, [11]],
    ['tischler', 'Türen', 2, [15]],
    ['elektro', 'Abnahme und Übergabe', 1, [12, 13, 14, 16]],
  ] },
  'gesamt-dachausbau': { name: 'Dachgeschossausbau', icon: '🔺', schritte: [
    ['zimmerer', 'Dachfenster, Gauben', 4, []],
    ['dach', 'Dämmung Zwischensparren', 3, [0]],
    ['elektro', 'Elektro-Rohinstallation', 4, [1]],
    ['heizung', 'Heizkörper / Leitungen', 2, [1]],
    ['trockenbau', 'Trockenbau, Dampfbremse, Beplankung', 8, [2, 3]],
    ['estrich', 'Trockenestrich', 2, [4]],
    ['maler', 'Maler', 4, [5]],
    ['elektro', 'Feininstallation und Prüfung', 2, [6]],
    ['boden', 'Bodenbelag', 3, [6]],
    ['tischler', 'Treppe / Türen', 2, [8]],
  ] },
  'gesamt-bad': { name: 'Badsanierung – alle Gewerke', icon: '🛁', schritte: [
    ['abbruch', 'Rückbau Bad', 3, []],
    ['sanitaer', 'Sanitär-Rohinstallation, Druckprobe', 4, [0]],
    ['elektro', 'Elektro-Rohinstallation (Schutzbereiche, RCD)', 2, [0], 'DIN VDE 0100-701'],
    ['trockenbau', 'Vorwände und Trockenbau', 3, [1, 2]],
    ['estrich', 'Estrich und Gefälle', 5, [3]],
    ['fliesen', 'Abdichtung und Fliesen', 7, [4]],
    ['sanitaer', 'Sanitär-Endmontage', 2, [5]],
    ['elektro', 'Elektro-Feininstallation und Prüfung', 1, [5]],
    ['maler', 'Decke streichen', 1, [5]],
    ['sanitaer', 'Abnahme mit dem Kunden', 1, [6, 7, 8]],
  ] },
  'gesamt-kueche': { name: 'Küchenumbau', icon: '🍳', schritte: [
    ['kueche', 'Planung und Bestellung Küche', 2, []],
    ['abbruch', 'Alte Küche ausbauen', 1, [0]],
    ['elektro', 'Elektro: Herd 400 V, Geräteanschlüsse, Beleuchtung', 2, [1]],
    ['sanitaer', 'Wasser und Abwasser verlegen', 1, [1]],
    ['fliesen', 'Fliesenspiegel / Boden', 3, [2, 3]],
    ['maler', 'Maler', 2, [4]],
    ['kueche', 'Küchenmontage (nach Lieferzeit)', 2, [5, 0]],
    ['elektro', 'Geräte anschließen, Prüfung', 1, [6]],
  ] },
};

/** Liste aller Ablaufpläne für die Auswahl. */
export function ablaufListe() {
  return [
    ...Object.entries(GESAMT_ABLAEUFE).map(([k, v]) => ({ schluessel: k, name: v.name, icon: v.icon, art: 'gesamt', anzahl: v.schritte.length, gewerke: [...new Set(v.schritte.map((s) => GEWERK_ABLAEUFE[s[0]]?.name || s[0]))] })),
    ...Object.entries(GEWERK_ABLAEUFE).map(([k, v]) => ({ schluessel: `g:${k}`, name: v.name, icon: v.icon, art: 'gewerk', anzahl: v.schritte.length, gewerke: [v.name], dauer: dauerKette(v.schritte) })),
  ];
}

/** Dauer der längsten Kette eines Gewerk-Ablaufs (Arbeitstage). */
export function dauerKette(schritte) {
  const ende = [];
  schritte.forEach((s, i) => { ende[i] = s[1] + Math.max(0, ...s[2].map((k) => ende[k] || 0)); });
  return Math.max(0, ...ende);
}

/** Gewerk-Namen für das Feld „Eigenes Gewerk“. */
export const GEWERK_NAMEN = Object.values(GEWERK_ABLAEUFE).map((g) => g.name);

/**
 * Vorgänge aus einem Ablaufplan. schluessel: 'gesamt-…' oder 'g:<gewerk>'.
 * eigenesGewerk: Name des eigenen Gewerks (diese Vorgänge = eigene Leistung).
 * nach: IDs, an die der Ablauf angehängt wird (erste Schritte beginnen danach).
 */
export function ablaufVorgaenge(schluessel, neueId, { eigenesGewerk = 'Elektro', nach = [] } = {}) {
  const eigen = (name) => String(name).toLowerCase() === String(eigenesGewerk || '').toLowerCase();
  if (String(schluessel).startsWith('g:')) {
    const g = GEWERK_ABLAEUFE[schluessel.slice(2)];
    if (!g) return [];
    const ids = g.schritte.map(() => neueId());
    return g.schritte.map(([name, dauer, vor, notiz], i) => vorgang({ id: ids[i], name, gewerk: g.name, eigen: eigen(g.name), dauer, nach: vor.length ? vor.map((k) => ids[k]) : nach, notiz: notiz || '' }));
  }
  const v = GESAMT_ABLAEUFE[schluessel];
  if (!v) return [];
  const ids = v.schritte.map(() => neueId());
  return v.schritte.map(([gk, name, dauer, vor, notiz], i) => {
    const gewerk = GEWERK_ABLAEUFE[gk]?.name || gk;
    const tipp = notiz || (GEWERK_ABLAEUFE[gk]?.schritte.map((s) => s[3]).filter(Boolean)[0] || '');
    return vorgang({ id: ids[i], name, gewerk, eigen: eigen(gewerk), dauer, nach: vor.length ? vor.map((k) => ids[k]) : nach, notiz: tipp });
  });
}

/** Passender Ablauf zur Auftragsart (Vorschlag). */
export const ABLAUF_VORSCHLAG = { bad: 'gesamt-bad', sanierung: 'gesamt-kernsanierung', installation: 'gesamt-neubau', pv: 'g:elektro', zaehlerschrank: 'g:netzbetreiber', wallbox: 'g:elektro', smarthome: 'g:elektro', verteiler: 'g:elektro' };

/** Ablauf je Gewerk als Text (z. B. für die Mail an ein Fremdgewerk). */
export function ablaufText(gewerkSchluessel) {
  const g = GEWERK_ABLAEUFE[gewerkSchluessel];
  if (!g) return '';
  return [`Ablauf ${g.name}:`, ...g.schritte.map(([name, dauer, , notiz], i) => `${i + 1}. ${name} (ca. ${dauer} AT)${notiz ? ` – ${notiz}` : ''}`)].join('\n');
}
