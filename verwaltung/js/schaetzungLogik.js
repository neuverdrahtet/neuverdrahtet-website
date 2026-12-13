// Reine Logik der mobilen KI-Kostenschätzung (verwaltung/schaetzung/) - ohne
// DOM/IndexedDB, damit sie in Node getestet werden kann
// (verwaltung/tests/schaetzung.test.mjs).

export const SCHAETZUNG_STATUS = {
  entwurf: 'Entwurf',
  fragen: 'Rückfragen offen',
  kalkuliert: 'Kostenschätzung',
  angebot: 'Als Angebot übernommen',
};

// Firestore-Dokumente dürfen max. 1 MiB groß sein - die KI-Vorschaubilder
// liegen direkt im Schätzungs-Dokument, deshalb mit Puffer begrenzt.
export const MAX_BILDER = 4;
export const MAX_BILDER_ZEICHEN = 600 * 1024;

export const POSITIONS_ARTEN = [
  { id: 'arbeit', titel: 'Arbeitsleistung', kurz: 'Arbeitsaufwand' },
  { id: 'material', titel: 'Material', kurz: 'Material' },
  { id: 'sonstiges', titel: 'Entsorgung, Anfahrt & Sonstiges', kurz: 'Sonstiges' },
];

/** Art einer Position - ältere Schätzungen ohne "art": Stunden gelten als Arbeit. */
export function artVon(p) {
  if (['arbeit', 'material', 'sonstiges'].includes(p?.art)) return p.art;
  return /^std/i.test(p?.einheit || '') ? 'arbeit' : 'material';
}

/** Positionen in der Reihenfolge Arbeit, Material, Sonstiges, jeweils mit Zwischensumme (netto). */
export function gruppiereNachArt(positionen) {
  return POSITIONS_ARTEN.map((a) => {
    const liste = (positionen || []).map((p, index) => ({ p, index })).filter(({ p }) => artVon(p) === a.id);
    return {
      ...a,
      positionen: liste,
      netto: summen(liste.map(({ p }) => p)).netto,
      stunden: a.id === 'arbeit' ? Math.round(liste.reduce((n, { p }) => n + (Number(p.menge) || 0), 0) * 100) / 100 : 0,
    };
  }).filter((g) => g.positionen.length);
}

export function neueSchaetzung({ id, beschreibung = '', ort = '', bilder = [], jetzt = new Date().toISOString() }) {
  return {
    id,
    titel: '',
    beschreibung: beschreibung.trim(),
    ort: ort.trim(),
    kundeId: '',
    bilder: bilder.slice(0, MAX_BILDER),
    fragen: [],
    antworten: [],
    frageIndex: 0,
    status: 'entwurf',
    ergebnis: null,
    angebotUebernommenAm: '',
    erstelltAm: jetzt,
    geaendertAm: jetzt,
  };
}

/** Kurzer Anzeigetitel: KI-Titel, sonst Anfang der Beschreibung. */
export function anzeigeTitel(s) {
  if (s?.titel) return s.titel;
  const text = (s?.beschreibung || '').replace(/\s+/g, ' ').trim();
  if (!text) return 'Neue Schätzung';
  return text.length > 60 ? `${text.slice(0, 57).trimEnd()} …` : text;
}

/** Prüft, ob noch genug Platz für ein weiteres Bild (als Data-URL) im Dokument ist. */
export function bildPasstNoch(bilder, neuesBild) {
  if ((bilder || []).length >= MAX_BILDER) return false;
  const summe = (bilder || []).reduce((n, b) => n + b.length, 0);
  return summe + (neuesBild || '').length <= MAX_BILDER_ZEICHEN;
}

/** Übernimmt die KI-Rückfragen und setzt den Fragen-Fortschritt zurück. */
export function mitFragen(s, { titel, fragen }) {
  const liste = (fragen || []).filter((f) => f && f.frage);
  return {
    ...s,
    titel: s.titel || titel || '',
    fragen: liste,
    antworten: liste.map((f) => ({ frage: f.frage, antwort: '' })),
    frageIndex: 0,
    status: liste.length ? 'fragen' : s.status,
  };
}

/** Beantwortet die aktuelle Frage (leere Antwort = übersprungen) und rückt weiter. */
export function beantworte(s, antwort) {
  const i = s.frageIndex;
  if (i >= s.fragen.length) return s;
  const antworten = s.antworten.slice();
  antworten[i] = { frage: s.fragen[i].frage, antwort: (antwort || '').trim() };
  return { ...s, antworten, frageIndex: i + 1 };
}

export function alleFragenBeantwortet(s) {
  return s.frageIndex >= (s.fragen || []).length;
}

export function mitErgebnis(s, ergebnis, uidFn) {
  return {
    ...s,
    titel: s.titel || ergebnis.betreff || '',
    status: 'kalkuliert',
    ergebnis: {
      betreff: ergebnis.betreff || '',
      einleitung: ergebnis.einleitung || '',
      positionen: (ergebnis.positionen || []).map((p) => ({
        id: uidFn(),
        art: artVon(p),
        gewerk: p.gewerk || '',
        bezeichnung: p.bezeichnung || '',
        beschreibung: p.beschreibung || '',
        einheit: p.einheit || '',
        menge: Number(p.menge) || 0,
        einzelpreis: Number(p.einzelpreis) || 0,
        steuersatz: Number(p.steuersatz) || 0,
        quelle: p.quelle || '',
        annahme: p.annahme || '',
        imKatalog: !!p.imKatalog,
      })),
    },
  };
}

export function summen(positionen) {
  let netto = 0;
  let steuer = 0;
  for (const p of positionen || []) {
    const n = (Number(p.menge) || 0) * (Number(p.einzelpreis) || 0);
    netto += n;
    steuer += n * ((Number(p.steuersatz) || 0) / 100);
  }
  // Kaufmännisch runden: x * 100 erst auf 6 Stellen glätten, sonst wird z.B.
  // 1249,725 wegen Gleitkomma (124972,4999…) fälschlich abgerundet.
  const r = (x) => Math.round(Number((x * 100).toFixed(6))) / 100;
  // Brutto aus den bereits gerundeten Teilsummen, damit Netto + MwSt. in der
  // Anzeige immer exakt Brutto ergibt.
  return { netto: r(netto), steuer: r(steuer), brutto: r(r(netto) + r(steuer)) };
}

/**
 * Vorbelegung für das Angebots-Formular der Verwaltung (siehe
 * nimmDokumentVorbelegung in views/angebote.js) - Felder exakt wie dort.
 */
export function angebotsVorbelegung(s, uidFn) {
  const e = s.ergebnis || { positionen: [] };
  const antworten = (s.antworten || []).filter((a) => a.antwort);
  return {
    kundeId: s.kundeId || '',
    betreff: e.betreff || anzeigeTitel(s),
    notizen: [
      e.einleitung,
      s.ort ? `Einsatzort: ${s.ort}` : '',
      antworten.length ? `Grundlage der Schätzung:\n${antworten.map((a) => `- ${a.frage}: ${a.antwort}`).join('\n')}` : '',
    ].filter(Boolean).join('\n\n'),
    // Abschnitte mit Überschrift-Positionen (typ 'ueberschrift', siehe
    // positions.js/positionsGrouping.js) - so kann das Angebot auch als
    // "Abschnittssummen" (Arbeit/Material/Sonstiges je eine Zeile) gedruckt werden.
    positionen: gruppiereNachArt(e.positionen).flatMap((g) => [
      {
        id: uidFn(), typ: 'ueberschrift', bezeichnung: g.titel,
        beschreibung: g.id === 'arbeit' ? `Arbeitsaufwand gesamt ca. ${String(g.stunden).replace('.', ',')} Std.` : '',
      },
      ...g.positionen.map(({ p }) => ({
        id: uidFn(),
        bezeichnung: p.bezeichnung,
        beschreibung: p.beschreibung,
        einheit: p.einheit,
        menge: p.menge,
        einzelpreis: p.einzelpreis,
        steuersatz: p.steuersatz,
        imKatalog: p.imKatalog,
        quelle: p.quelle,
        annahme: p.annahme,
      })),
    ]),
  };
}

/** "heute", "gestern" oder Datum - wie in der Projektliste angezeigt. */
export function relativesDatum(iso, jetzt = new Date()) {
  if (!iso) return '';
  const d = new Date(iso);
  const tag = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((tag(jetzt) - tag(d)) / 86400000);
  if (diff === 0) return 'heute';
  if (diff === 1) return 'gestern';
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
