// Fehlersuche-Leitfaden für Monteure (offline, ohne KI): Prüfwege für häufige
// Störungen als Ja/Nein-Baum mit Hinweisen, wann die Elektrofachkraft
// entscheiden muss. Das Ergebnis geht als Text in den Regiebericht.

export const FEHLERSUCHE_HINWEIS = 'Hilfe zur Orientierung, ersetzt keine Fachkunde. Arbeiten an elektrischen Anlagen nur durch Elektrofachkräfte bzw. unter deren Leitung und nach den 5 Sicherheitsregeln.';
export const EFK_HINWEIS = 'Entscheidung durch die Elektrofachkraft';

export const LEITFAEDEN = [
  {
    id: 'fi', icon: '⚡', titel: 'FI-Schalter löst aus', start: 'n1',
    knoten: {
      n1: { frage: 'Löst der FI sofort beim Einschalten aus?', ja: 'n2', nein: 'n4' },
      n2: { frage: 'Alle Sicherungen hinter dem FI ausschalten, dann den FI einschalten. Hält er?', ja: 'n3', nein: 'e1' },
      n3: { frage: 'Sicherungen einzeln einschalten. Beim auslösenden Stromkreis alle Geräte abstecken. Hält der FI jetzt?', ja: 'e2', nein: 'e3' },
      n4: { frage: 'Löst er nur zeitweise aus, z. B. bei Regen, nachts oder mit einem bestimmten Gerät?', ja: 'e4', nein: 'e5' },
      e1: { ergebnis: 'Fehler im FI selbst oder vor den Sicherungen (N-Schiene, Verdrahtung im Verteiler). FI prüfen, vertauschte oder gemeinsame N-Leiter suchen.', efk: true },
      e2: { ergebnis: 'Fehler in einem Gerät: Geräte einzeln wieder anschließen, bis der FI auslöst. Das Gerät nicht weiter benutzen und den Kunden informieren.' },
      e3: { ergebnis: 'Fehler in der Installation dieses Stromkreises: Isolationswiderstand messen, Abzweigdosen, Außensteckdosen und Feuchträume prüfen.', efk: true },
      e4: { ergebnis: 'Feuchtigkeit oder Ableitströme mehrerer Geräte: Isolation und Ableitstrom messen, ggf. Stromkreise auf mehrere FI aufteilen.', efk: true },
      e5: { ergebnis: 'Ursache unklar: Isolation und Ableitstrom je Stromkreis messen und den Kunden nach dem Zeitpunkt der Auslösungen fragen.', efk: true },
    },
  },
  {
    id: 'ls', icon: '🔌', titel: 'Sicherung löst aus', start: 'n1',
    knoten: {
      n1: { frage: 'Löst die Sicherung sofort beim Einschalten aus?', ja: 'n2', nein: 'n3' },
      n2: { frage: 'Alle Geräte des Stromkreises abgesteckt bzw. ausgeschaltet. Löst sie immer noch sofort aus?', ja: 'e1', nein: 'e2' },
      n3: { frage: 'Löst sie nach einiger Zeit aus, wenn viele Geräte laufen?', ja: 'e3', nein: 'e4' },
      e1: { ergebnis: 'Kurzschluss in der Installation: spannungsfrei schalten, Stromkreis an den Dosen abschnittsweise auftrennen, Isolationswiderstand messen.', efk: true },
      e2: { ergebnis: 'Kurzschluss im Gerät oder in der Geräteleitung: Geräte einzeln prüfen, defektes Gerät aussortieren.' },
      e3: { ergebnis: 'Überlast: Strom messen, Geräte auf andere Stromkreise verteilen. Querschnitt und Sicherung prüfen – nicht einfach größer absichern.', efk: true },
      e4: { ergebnis: 'Schlechter Kontakt oder alte Sicherung: Klemmen auf Erwärmung prüfen, Sicherung tauschen, Schleifenimpedanz messen.', efk: true },
    },
  },
  {
    id: 'steckdose', icon: '🔋', titel: 'Steckdose ohne Strom', start: 'n1',
    knoten: {
      n1: { frage: 'Sind die zugehörige Sicherung und der FI eingeschaltet?', ja: 'n2', nein: 'e1' },
      n2: { frage: 'Funktionieren andere Steckdosen im selben Raum?', ja: 'n3', nein: 'e2' },
      n3: { frage: 'Liegt an der Steckdose Spannung zwischen L und N an?', ja: 'e3', nein: 'e4' },
      e1: { ergebnis: 'Einschalten. Löst sie wieder aus, den Leitfaden „Sicherung löst aus“ bzw. „FI-Schalter löst aus“ nutzen.' },
      e2: { ergebnis: 'Der ganze Stromkreis ist ohne Spannung: Zuleitung, Klemmen im Verteiler und erste Abzweigdose prüfen.', efk: true },
      e3: { ergebnis: 'Spannung ist da: Gerät und Stecker prüfen. Fehlt die Spannung zwischen L und PE, ist der Schutzleiter unterbrochen – Steckdose sperren!', efk: true },
      e4: { ergebnis: 'Unterbrechung vor der Steckdose: Durchverdrahtung an der vorherigen Steckdose bzw. Abzweigdose prüfen (lose Klemme).', efk: true },
    },
  },
  {
    id: 'licht', icon: '💡', titel: 'Licht flackert', start: 'n1',
    knoten: {
      n1: { frage: 'Flackert nur eine Leuchte?', ja: 'n2', nein: 'n3' },
      n2: { frage: 'Flackert sie auch mit einem anderen, passenden Leuchtmittel?', ja: 'e1', nein: 'e2' },
      n3: { frage: 'Flackern viele Leuchten gleichzeitig, z. B. wenn große Geräte anlaufen?', ja: 'e3', nein: 'e4' },
      e1: { ergebnis: 'Leuchte, Treiber, Dimmer (Mindestlast, für LED geeignet?) oder Schalterkontakt prüfen.' },
      e2: { ergebnis: 'Leuchtmittel defekt oder nicht dimmbar – tauschen.' },
      e3: { ergebnis: 'Spannungseinbrüche: Spannung unter Last messen, N-Klemmen im Verteiler und am Hausanschluss prüfen. Verdacht auf unterbrochenen N-Leiter: sofort handeln!', efk: true },
      e4: { ergebnis: 'Lose Verbindung im Stromkreis: Klemmen in Schaltern und Dosen auf Wärme prüfen, Schleifenimpedanz messen.', efk: true },
    },
  },
];

export const leitfaden = (id) => LEITFAEDEN.find((l) => l.id === id) || null;

/** Weg durch den Baum: pfad = ['ja','nein',…] → besuchte Knoten und aktueller Knoten. */
export function gehe(l, pfad = []) {
  let id = l.start;
  const schritte = [];
  for (const a of pfad) {
    const k = l.knoten[id];
    if (!k || k.ergebnis || (a !== 'ja' && a !== 'nein')) break;
    schritte.push({ id, frage: k.frage, antwort: a });
    id = k[a];
  }
  return { schritte, id, knoten: l.knoten[id] };
}

/** Text für den Regiebericht (übersetzbar über tx). */
export function fehlersucheText(l, pfad, tx = (s) => s) {
  const { schritte, knoten } = gehe(l, pfad);
  const zeilen = [`${tx('Fehlersuche')}: ${tx(l.titel)}`];
  for (const s of schritte) zeilen.push(`- ${tx(s.frage)} ${s.antwort === 'ja' ? tx('Ja') : tx('Nein')}`);
  if (knoten?.ergebnis) zeilen.push(`${tx('Ergebnis')}: ${tx(knoten.ergebnis)}${knoten.efk ? ` (${tx(EFK_HINWEIS)})` : ''}`);
  return zeilen.join('\n');
}

/** Prüft die Bäume (für Tests): jeder Verweis zeigt auf einen Knoten, jeder Knoten ist erreichbar. */
export function pruefeLeitfaeden(liste = LEITFAEDEN) {
  const fehler = [];
  for (const l of liste) {
    const erreicht = new Set();
    const lauf = (id) => {
      if (erreicht.has(id)) return;
      const k = l.knoten[id];
      if (!k) { fehler.push(`${l.id}: ${id} fehlt`); return; }
      erreicht.add(id);
      if (!k.ergebnis) { if (!k.frage) fehler.push(`${l.id}: ${id} ohne Frage`); lauf(k.ja); lauf(k.nein); }
    };
    lauf(l.start);
    for (const id of Object.keys(l.knoten)) if (!erreicht.has(id)) fehler.push(`${l.id}: ${id} nicht erreichbar`);
  }
  return fehler;
}
