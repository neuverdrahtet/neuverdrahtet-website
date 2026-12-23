// Berger KI Software - Altbau-Begehung: Befunde vor Ort (Büro oder
// Mitarbeiter-App, Meldung „check“ mit Präfix ab:), Dringlichkeit,
// Sanierungsangebot aus Bausteinen und Bericht für den Kunden.
// Bewertungen sind Richtwerte aus der Sichtprüfung; eine Prüfung nach
// DIN VDE 0105-100 mit Messungen ersetzt das nicht. Reine Logik (tests/altbau.test.mjs).

export const PRAEFIX = 'ab:';
export const DRINGLICHKEIT = {
  sofort: { name: 'Sofort – Gefahr', farbe: [185, 28, 28], rang: 0 },
  bald: { name: 'Bald – erheblicher Mangel', farbe: [180, 83, 9], rang: 1 },
  empfohlen: { name: 'Empfohlen – Stand der Technik', farbe: [30, 64, 175], rang: 2 },
};
export const EINHEITEN = { pauschal: 'pauschal', kreis: 'je Stromkreis', raum: 'je Raum', stk: 'je Stück' };

const M = (bezeichnung, menge, einheit = 'Stk.') => ({ art: 'material', bezeichnung, menge, einheit });
const A = (bezeichnung, menge) => ({ art: 'arbeit', bezeichnung, menge, einheit: 'Std.' });

/** Befundkatalog: Bereich, Text, Dringlichkeit, Mengeneinheit, Baustein je Einheit, Begründung für den Kunden. */
export const BEFUNDE = [
  { id: 'zweileiter', bereich: 'Leitungen', text: 'Zweileiternetz ohne Schutzleiter (klassische Nullung)', dringlichkeit: 'sofort', einheit: 'kreis', menge: 4,
    grund: 'Bei einer Unterbrechung des PEN-Leiters können Gehäuse Spannung führen. Nullung ist für Neuanlagen seit 1973 nicht mehr zulässig.',
    baustein: [M('Leitung NYM-J 3x1,5 mm²', 15, 'm'), M('Leitung NYM-J 3x2,5 mm²', 10, 'm'), M('Unterputzdose', 4), A('Stromkreis neu verlegen inkl. Schlitzen und Verschließen', 4)] },
  { id: 'stoff', bereich: 'Leitungen', text: 'Stoff- oder gummiisolierte Leitungen, spröde Isolierung', dringlichkeit: 'sofort', einheit: 'raum', menge: 3,
    grund: 'Alte Isolierungen werden brüchig; Kurzschluss- und Brandgefahr.',
    baustein: [M('Leitung NYM-J 3x1,5 mm²', 25, 'm'), M('Leitung NYM-J 3x2,5 mm²', 15, 'm'), M('Unterputzdose', 6), A('Raum neu verdrahten inkl. Schlitzen und Verschließen', 6)] },
  { id: 'alu', bereich: 'Leitungen', text: 'Aluminiumleitungen in der Installation', dringlichkeit: 'bald', einheit: 'kreis', menge: 2,
    grund: 'Aluminium fließt unter Klemmen; lockere Verbindungen werden heiß.',
    baustein: [M('Leitung NYM-J 3x2,5 mm²', 20, 'm'), A('Aluminiumleitung ersetzen', 3)] },
  { id: 'klemmen', bereich: 'Leitungen', text: 'Offene Verbindungen, Lüsterklemmen ohne Dose, lose Abzweigdosen', dringlichkeit: 'bald', einheit: 'stk', menge: 5,
    grund: 'Ungeschützte Verbindungen können sich lösen und überhitzen.',
    baustein: [M('Abzweigdose mit Klemmen', 1), A('Verbindung in Dose fachgerecht herstellen', 0.5)] },
  { id: 'kein_fi', bereich: 'Schutz', text: 'Kein Fehlerstromschutzschalter (FI/RCD)', dringlichkeit: 'sofort', einheit: 'stk', menge: 2,
    grund: 'Der FI schützt Menschen bei Berührung. Pflicht für Steckdosen bis 32 A seit 2007, nachrüsten wird dringend empfohlen.',
    baustein: [M('Fehlerstromschutzschalter 40 A 30 mA Typ A 4-polig', 1), A('FI nachrüsten, Stromkreise aufteilen, Isolationsmessung', 2)] },
  { id: 'bad_fi', bereich: 'Schutz', text: 'Bad oder Außensteckdosen ohne Fehlerstromschutz', dringlichkeit: 'sofort', einheit: 'pauschal', menge: 1,
    grund: 'Feuchträume und außen sind besonders gefährlich; FI ist dort seit 1984 Pflicht.',
    baustein: [M('Fehlerstromschutzschalter 40 A 30 mA Typ A 2-polig', 1), A('FI für Bad/Außen nachrüsten', 1.5)] },
  { id: 'schmelz', bereich: 'Schutz', text: 'Schraubsicherungen statt Leitungsschutzschalter', dringlichkeit: 'empfohlen', einheit: 'kreis', menge: 8,
    grund: 'Sicherungen werden oft „zu groß“ eingeschraubt; Leitungsschutzschalter sind sicherer und bequemer.',
    baustein: [M('Leitungsschutzschalter B16 1-polig', 1), A('Stromkreis auf Leitungsschutzschalter umbauen', 0.3)] },
  { id: 'zaehler', bereich: 'Zählerschrank', text: 'Zählerschrank nicht nach TAB (kein Zählerplatz mit Sammelschiene, kein APZ, kein Hauptschalter)', dringlichkeit: 'bald', einheit: 'pauschal', menge: 1,
    grund: 'Für neue Verbraucher (Wallbox, Wärmepumpe, PV) verlangt der Netzbetreiber einen Zählerschrank nach aktueller TAB.',
    baustein: [M('Zählerschrank nach TAB mit APZ, 1 Zählerplatz, Verteilerfeld 3-reihig', 1), M('Hauptleitungsabzweigklemme / SLS 35 A', 1), A('Zählerschrank tauschen, umklemmen, Netzbetreiber-Anmeldung', 14)] },
  { id: 'verteiler', bereich: 'Zählerschrank', text: 'Verteiler voll, ohne Reserve, Wärme- oder Brandspuren', dringlichkeit: 'sofort', einheit: 'pauschal', menge: 1,
    grund: 'Brandspuren zeigen überlastete oder lose Klemmen – akute Brandgefahr.',
    baustein: [M('Kleinverteiler 3-reihig 36 TE', 1), M('Leitungsschutzschalter B16 1-polig', 10), A('Verteiler erneuern, Klemmen prüfen', 6)] },
  { id: 'pa', bereich: 'Erdung', text: 'Schutzpotentialausgleich fehlt (Wasser, Gas, Heizung nicht angeschlossen)', dringlichkeit: 'sofort', einheit: 'pauschal', menge: 1,
    grund: 'Ohne Potentialausgleich können leitfähige Rohre bei einem Fehler Spannung führen.',
    baustein: [M('Haupterdungsschiene', 1), M('Schutzpotentialausgleichsleiter H07V-K 6 mm² grün-gelb', 15, 'm'), M('Erdungsschelle für Rohre', 4), A('Schutzpotentialausgleich herstellen', 2)] },
  { id: 'erder', bereich: 'Erdung', text: 'Kein Erder vorhanden bzw. nicht nachweisbar', dringlichkeit: 'bald', einheit: 'pauschal', menge: 1,
    grund: 'Der Erder ist die Grundlage für Schutz- und Überspannungsmaßnahmen.',
    baustein: [M('Tiefenerder verzinkt 1,5 m (Satz 6 m)', 1), M('Erdungsleiter NYY/H07V-K 16 mm² zur Haupterdungsschiene', 10, 'm'), A('Tiefenerder setzen, anschließen, Erdungswiderstand messen', 4)] },
  { id: 'ues', bereich: 'Schutz', text: 'Kein Überspannungsschutz', dringlichkeit: 'empfohlen', einheit: 'pauschal', menge: 1,
    grund: 'Schützt Elektronik (Heizung, TV, Computer) vor Blitz- und Schaltüberspannungen.',
    baustein: [M('Überspannungsschutz Typ 1+2 (Kombiableiter) 3+NPE', 1), A('Überspannungsschutz einbauen', 1.5)] },
  { id: 'rwm', bereich: 'Sicherheit', text: 'Rauchwarnmelder fehlen in Schlaf-, Kinderzimmern oder Fluren', dringlichkeit: 'sofort', einheit: 'stk', menge: 4,
    grund: 'Rauchwarnmelder sind in allen Bundesländern Pflicht.',
    baustein: [M('Rauchwarnmelder 10 Jahre Batterie (Q-Label)', 1), A('Rauchwarnmelder montieren', 0.25)] },
  { id: 'bad', bereich: 'Bad', text: 'Steckdosen oder Schalter im Bad zu nah an Wanne/Dusche (Bereich 1/2)', dringlichkeit: 'sofort', einheit: 'stk', menge: 2,
    grund: 'In Bereich 1 und 2 sind Steckdosen und Schalter nicht zulässig (DIN VDE 0100-701).',
    baustein: [M('Leitung NYM-J 3x1,5 mm²', 6, 'm'), M('Unterputzdose', 1), A('Steckdose/Schalter versetzen', 1.5)] },
  { id: 'aussen', bereich: 'Außen', text: 'Außensteckdosen/Leuchten nicht spritzwassergeschützt', dringlichkeit: 'bald', einheit: 'stk', menge: 2,
    grund: 'Feuchtigkeit im Gehäuse führt zu Kurzschluss und Berührungsgefahr.',
    baustein: [M('Steckdose Aufputz IP44 mit Klappdeckel', 1), A('Außensteckdose tauschen', 0.5)] },
  { id: 'herd', bereich: 'Leitungen', text: 'Herd/Durchlauferhitzer an zu kleiner Leitung oder Absicherung', dringlichkeit: 'sofort', einheit: 'stk', menge: 1,
    grund: 'Zu kleine Leitungen werden heiß; Brandgefahr.',
    baustein: [M('Leitung NYM-J 5x2,5 mm²', 15, 'm'), M('Leitungsschutzschalter B16 3-polig', 1), A('Herdanschluss neu verlegen', 3)] },
  { id: 'defekt', bereich: 'Geräte', text: 'Beschädigte Schalter, Steckdosen oder Abdeckungen', dringlichkeit: 'bald', einheit: 'stk', menge: 6,
    grund: 'Offene Abdeckungen ermöglichen das Berühren spannungsführender Teile.',
    baustein: [M('Schalter/Steckdose mit Rahmen', 1), A('Schalter/Steckdose tauschen', 0.3)] },
  { id: 'wenig', bereich: 'Ausstattung', text: 'Zu wenige Steckdosen, Mehrfachstecker im Dauereinsatz', dringlichkeit: 'empfohlen', einheit: 'raum', menge: 3,
    grund: 'Mehrfachstecker überlasten oft die Leitung; Ausstattung nach DIN 18015-2.',
    baustein: [M('Steckdose 2-fach mit Rahmen', 2), M('Leitung NYM-J 3x2,5 mm²', 8, 'm'), M('Unterputzdose', 2), A('Zusätzliche Steckdosen setzen', 2)] },
  { id: 'hausanschluss', bereich: 'Zählerschrank', text: 'Hausanschluss zu klein für Wallbox, Wärmepumpe oder Durchlauferhitzer', dringlichkeit: 'empfohlen', einheit: 'pauschal', menge: 1,
    grund: 'Für neue große Verbraucher muss der Hausanschluss oft beim Netzbetreiber verstärkt werden.',
    baustein: [A('Leistungsbilanz erstellen, Netzanfrage stellen', 2)] },
  { id: 'doku', bereich: 'Dokumentation', text: 'Keine Stromkreisliste, keine Dokumentation, kein Prüfprotokoll', dringlichkeit: 'empfohlen', einheit: 'pauschal', menge: 1,
    grund: 'Ohne Dokumentation ist eine sichere Bedienung im Fehlerfall schwierig.',
    baustein: [A('Anlage prüfen (Sichtprüfung, Messungen), Stromkreisliste und Prüfprotokoll erstellen', 3)] },
];
const KATALOG = new Map(BEFUNDE.map((b) => [b.id, b]));

const zahl = (v, d) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : d; };

/** Gespeicherte Begehung normalisieren: { befunde: { id: { an, menge, dringlichkeit, notiz, ort } }, eigene: [...] }. */
export function abEingabe(a = {}) {
  const befunde = {};
  for (const [id, x] of Object.entries(a.befunde || {})) {
    const k = KATALOG.get(id);
    if (!k) continue;
    befunde[id] = { an: !!x.an, menge: Math.max(0, Math.min(500, zahl(x.menge, k.menge))), dringlichkeit: DRINGLICHKEIT[x.dringlichkeit] ? x.dringlichkeit : k.dringlichkeit, notiz: String(x.notiz || '').slice(0, 300), ort: String(x.ort || '').slice(0, 80), am: String(x.am || ''), von: String(x.von || '').slice(0, 60) };
  }
  const eigene = (Array.isArray(a.eigene) ? a.eigene : []).slice(0, 40).map((x, i) => ({
    id: String(x.id || `e${i}`), text: String(x.text || '').slice(0, 160), dringlichkeit: DRINGLICHKEIT[x.dringlichkeit] ? x.dringlichkeit : 'bald', notiz: String(x.notiz || '').slice(0, 300),
    std: Math.max(0, zahl(x.std, 1)),
  })).filter((x) => x.text);
  return { befunde, eigene, datum: String(a.datum || ''), baujahr: String(a.baujahr || '').slice(0, 10), netz: ['TN-C', 'TN-C-S', 'TN-S', 'TT', ''].includes(a.netz) ? a.netz : '' };
}

/** Auswertung: festgestellte Befunde nach Dringlichkeit, Bausteine, Summen. */
export function altbau(a = {}) {
  const e = abEingabe(a);
  const liste = [];
  for (const k of BEFUNDE) {
    const b = e.befunde[k.id];
    if (!b?.an) continue;
    liste.push({ id: k.id, bereich: k.bereich, text: k.text, grund: k.grund, dringlichkeit: b.dringlichkeit, einheit: k.einheit, menge: k.einheit === 'pauschal' ? 1 : b.menge, notiz: b.notiz, ort: b.ort, am: b.am, von: b.von,
      positionen: k.baustein.map((x) => ({ ...x, menge: Math.round(x.menge * (k.einheit === 'pauschal' ? 1 : b.menge) * 100) / 100 })) });
  }
  for (const x of e.eigene) liste.push({ id: x.id, bereich: 'Weitere', text: x.text, grund: '', dringlichkeit: x.dringlichkeit, einheit: 'pauschal', menge: 1, notiz: x.notiz, ort: '', eigen: true, positionen: x.std ? [A(x.text, x.std)] : [] });
  liste.sort((x, y) => DRINGLICHKEIT[x.dringlichkeit].rang - DRINGLICHKEIT[y.dringlichkeit].rang);
  const zaehl = Object.fromEntries(Object.keys(DRINGLICHKEIT).map((d) => [d, liste.filter((x) => x.dringlichkeit === d).length]));
  const std = Math.round(liste.flatMap((x) => x.positionen).filter((x) => x.art === 'arbeit').reduce((s, x) => s + x.menge, 0) * 10) / 10;
  return { eingabe: e, befunde: liste, zaehl, std, gesamt: liste.length };
}

/** Sanierungsangebot: je Dringlichkeit ein Abschnitt (Titel mit Zwischensumme), darin die Bausteine. */
export function mitAltbauPositionen(positionen = [], r, { preise = {}, stundensatz = 0, nur = Object.keys(DRINGLICHKEIT), id = (i) => `ab${i}` } = {}) {
  let i = 0;
  const neu = [];
  for (const d of Object.keys(DRINGLICHKEIT)) {
    if (!nur.includes(d)) continue;
    const bf = r.befunde.filter((x) => x.dringlichkeit === d && x.positionen.length);
    if (!bf.length) continue;
    for (const b of bf) {
      for (const x of b.positionen) {
        neu.push({ id: id(i++), art: x.art, bezeichnung: x.bezeichnung, einheit: x.einheit, menge: x.menge, beschreibung: `${b.text}${b.ort ? ` (${b.ort})` : ''}`, einzelpreis: x.art === 'arbeit' ? Number(stundensatz) || 0 : Number(preise[x.bezeichnung]) || 0, abschnitt: `Sanierung: ${DRINGLICHKEIT[d].name}`, quelle: 'Altbau-Begehung', abAus: true });
      }
    }
  }
  const rest = positionen.filter((p) => !p.abAus);
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...neu] : [...rest.slice(0, nl), ...neu, ...rest.slice(nl)];
}

/** Haken aus der Mitarbeiter-App („check“ mit ab:<befund>) übernehmen. */
export function hakeAltbau(projekt, punktId, an, jetzt = new Date(), von = '') {
  const id = String(punktId).slice(PRAEFIX.length);
  if (!KATALOG.has(id)) return projekt;
  const ab = projekt.altbau || {};
  const alt = ab.befunde?.[id] || {};
  return { ...projekt, altbau: { ...ab, befunde: { ...(ab.befunde || {}), [id]: { ...alt, an: !!an, am: jetzt.toISOString().slice(0, 10), von: von || alt.von || '' } } } };
}

/** Kurzform für die Mitarbeiter-App: alle Prüfpunkte, gruppiert nach Bereich. */
export function altbauFuerBaustelle(projekt) {
  if (!projekt?.altbau?.aktiv) return [];
  const e = abEingabe(projekt.altbau);
  const bereiche = [];
  for (const k of BEFUNDE) {
    let g = bereiche.find((x) => x.name === k.bereich);
    if (!g) { g = { id: k.bereich, name: k.bereich, punkte: [] }; bereiche.push(g); }
    g.punkte.push({ id: `${PRAEFIX}${k.id}`, text: k.text, erledigt: !!e.befunde[k.id]?.an });
  }
  return bereiche;
}

/** Vorbelegung für das Protokoll „Begehungsbericht“ (Fotos und Unterschrift im Protokoll). */
export function altbauProtokoll(r) {
  const D = { sofort: 'Sofort', bald: 'Bald', empfohlen: 'Empfohlen' };
  return {
    vorlage: 'altbau',
    werte: { 'kopf.baujahr': r.eingabe.baujahr, 'kopf.netz': r.eingabe.netz },
    tabellen: { befunde: r.befunde.map((b) => ({ befund: b.text, dringlichkeit: D[b.dringlichkeit], ort: b.ort, zustand: 'mangel', bemerkung: b.notiz })) },
  };
}
