// Mitarbeitergespräche: Jahres-, Probezeit- und Feedbackgespräch mit Leitfaden,
// Vorbereitung durch den Mitarbeiter in der App, Protokoll mit Zielen und
// Unterschriften, Erinnerung ans nächste Gespräch. Gespeichert in m.gespraeche.
// Keine Gesundheitsdaten: Texte mit Diagnose-/Krankheitswörtern werden abgelehnt.

export const GESPRAECH_ARTEN = [['jahr', 'Jahresgespräch'], ['probezeit', 'Probezeitgespräch'], ['feedback', 'Feedbackgespräch']];
export const GESPRAECH_NAME = Object.fromEntries(GESPRAECH_ARTEN);
export const LEITFADEN = {
  jahr: [
    ['rueckblick', 'Wie war das letzte Jahr für dich?'],
    ['gut', 'Was lief besonders gut, worauf bist du stolz?'],
    ['schwierig', 'Was war schwierig oder hat dich gebremst?'],
    ['team', 'Wie läuft die Zusammenarbeit im Team und mit dem Büro?'],
    ['arbeitsmittel', 'Fehlt dir Werkzeug, Material oder Information?'],
    ['weiterbildung', 'Welche Weiterbildung oder neue Aufgaben wünschst du dir?'],
    ['ziele', 'Was möchtest du im nächsten Jahr erreichen?'],
  ],
  probezeit: [
    ['einstieg', 'Wie war dein Einstieg bei uns?'],
    ['erwartung', 'Entspricht die Arbeit deinen Erwartungen?'],
    ['hilfe', 'Wo brauchst du noch Unterstützung oder Einweisung?'],
    ['team', 'Wie kommst du mit Kollegen und Kunden zurecht?'],
    ['ziele', 'Was nimmst du dir für die nächsten Monate vor?'],
  ],
  feedback: [
    ['anlass', 'Worum soll es im Gespräch gehen?'],
    ['sicht', 'Wie siehst du die Situation?'],
    ['wunsch', 'Was wünschst du dir?'],
  ],
};
export const GESPRAECH_HINWEIS = 'Bitte keine Gesundheitsdaten, Diagnosen oder Angaben zu Krankheiten notieren – dafür gelten besondere Regeln. Protokoll nur für die Personalakte, keine Rechtsberatung.';
// Wörter, die auf Gesundheitsdaten hindeuten (Art. 9 DSGVO) – lieber ablehnen als speichern.
const GESUNDHEIT = /\b(diagnose\w*|krankheit\w*|erkrank\w*|therapie\w*|psych\w*|depressi\w*|burn-?out|schwanger\w*|medikament\w*|behinderung\w*|reha\b|arztbrief\w*|befund\w*|krankschreib\w*|au-bescheinigung)\b/i;

const text = (v, n = 600) => String(v ?? '').trim().slice(0, n);
const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const istZeit = (s) => /^\d{2}:\d{2}$/.test(s || '');
const plusMonate = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
const plusTage = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Wirft, wenn ein Text nach Gesundheitsdaten aussieht. */
export function ohneGesundheitsdaten(...texte) {
  if (texte.some((t) => GESUNDHEIT.test(String(t || '')))) throw new Error('Bitte keine Gesundheitsdaten (Krankheiten, Diagnosen, Therapien) ins Gespräch schreiben.');
}

export function gespraechPlanen(m, { id, art, datum, uhrzeit = '', ort = '' }, { heute } = {}) {
  if (!GESPRAECH_NAME[art]) throw new Error('Bitte die Art des Gesprächs wählen.');
  if (!istDatum(datum)) throw new Error('Bitte ein Datum angeben.');
  if (heute && datum < heute) throw new Error('Das Datum liegt in der Vergangenheit.');
  if ((m.gespraeche || []).some((g) => g.status === 'geplant' && g.art === art)) throw new Error(`Es ist schon ein ${GESPRAECH_NAME[art]} geplant.`);
  const g = { id: String(id), art, datum, uhrzeit: istZeit(uhrzeit) ? uhrzeit : '', ort: text(ort, 80), status: 'geplant', vorbereitung: null, protokoll: null };
  return { ...m, gespraeche: [...(m.gespraeche || []), g].slice(-40) };
}

export function gespraechVerschieben(m, id, { datum, uhrzeit = '' }) {
  if (!istDatum(datum)) throw new Error('Bitte ein Datum angeben.');
  return { ...m, gespraeche: (m.gespraeche || []).map((g) => (g.id === id && g.status === 'geplant' ? { ...g, datum, uhrzeit: istZeit(uhrzeit) ? uhrzeit : '' } : g)) };
}

export const gespraechAbsagen = (m, id) => ({ ...m, gespraeche: (m.gespraeche || []).filter((g) => !(g.id === id && g.status === 'geplant')) });

/** Vorbereitung aus der App prüfen. */
export function vorbereitungAusEingabe(e = {}) {
  const gespraechId = text(e.gespraechId, 64);
  if (!gespraechId) throw new Error('Welches Gespräch?');
  const antworten = {};
  for (const [k, v] of Object.entries(e.antworten || {})) if (/^[a-z]{2,20}$/.test(k) && text(v)) antworten[k] = text(v, 800);
  if (!Object.keys(antworten).length) throw new Error('Bitte mindestens eine Frage beantworten.');
  ohneGesundheitsdaten(...Object.values(antworten));
  return { gespraechId, antworten };
}

/** Vorbereitung (Meldung) ins Gespräch übernehmen. */
export function vorbereitungUebernehmen(m, meldung) {
  const v = meldung?.daten?.gespraech;
  const g = v && (m.gespraeche || []).find((x) => x.id === v.gespraechId);
  if (!g || g.status !== 'geplant' || g.vorbereitung?.id === meldung.id) return null;
  return { ...m, gespraeche: m.gespraeche.map((x) => (x.id === g.id ? { ...x, vorbereitung: { id: meldung.id, am: String(meldung.am).slice(0, 10), antworten: v.antworten } } : x)) };
}

/** Protokoll speichern; das Gespräch ist damit durchgeführt. */
export function protokollSpeichern(m, id, d = {}, { heute, wer = '' } = {}) {
  const g = (m.gespraeche || []).find((x) => x.id === id);
  if (!g) throw new Error('Gespräch nicht gefunden.');
  const notizen = text(d.notizen, 4000);
  const ziele = (Array.isArray(d.ziele) ? d.ziele : String(d.ziele || '').split('\n')).map((z) => (typeof z === 'string' ? { text: text(z, 200), bis: '' } : { text: text(z.text, 200), bis: istDatum(z.bis) ? z.bis : '' })).filter((z) => z.text).slice(0, 10);
  const weiterbildung = text(d.weiterbildung, 500);
  if (!notizen && !ziele.length) throw new Error('Bitte Notizen oder Ziele eintragen.');
  ohneGesundheitsdaten(notizen, weiterbildung, ...ziele.map((z) => z.text));
  const naechstes = istDatum(d.naechstes) ? d.naechstes : '';
  const protokoll = { notizen, ziele: ziele.map((z, i) => ({ id: `z${i + 1}`, ...z, erreicht: false })), weiterbildung, naechstes, am: istDatum(d.datum) ? d.datum : heute, von: text(wer, 80), unterschriftChef: null, unterschriftMa: null };
  return { ...m, gespraeche: m.gespraeche.map((x) => (x.id === id ? { ...x, status: 'durchgefuehrt', protokoll } : x)) };
}

export function protokollUnterschreiben(m, id, { chef = null, ma = null }) {
  return { ...m, gespraeche: (m.gespraeche || []).map((x) => (x.id === id && x.protokoll ? { ...x, protokoll: { ...x.protokoll, ...(chef ? { unterschriftChef: chef } : {}), ...(ma ? { unterschriftMa: ma } : {}) } } : x)) };
}

export function zielAbhaken(m, gid, zid, erreicht = true) {
  return { ...m, gespraeche: (m.gespraeche || []).map((g) => (g.id === gid && g.protokoll ? { ...g, protokoll: { ...g.protokoll, ziele: g.protokoll.ziele.map((z) => (z.id === zid ? { ...z, erreicht: !!erreicht } : z)) } } : g)) };
}

const letztes = (m, art) => (m.gespraeche || []).filter((g) => g.status === 'durchgefuehrt' && (!art || g.art === art)).sort((a, b) => String(b.protokoll?.am).localeCompare(String(a.protokoll?.am)))[0] || null;

/**
 * Fällige Gespräche: [{ m, art, grund, datum, geplant }] – geplant in 14 Tagen,
 * Jahresgespräch > 12 Monate her (oder nie, ab 6 Monaten Betriebszugehörigkeit),
 * Probezeitgespräch ~5 Monate nach Eintritt, vereinbartes nächstes Gespräch.
 */
export function gespraecheFaellig(mitarbeiter = [], heute) {
  const out = [];
  for (const m of mitarbeiter) {
    if (m._geloescht || (m.austrittsdatum && m.austrittsdatum < heute)) continue;
    const geplant = (m.gespraeche || []).filter((g) => g.status === 'geplant');
    for (const g of geplant) if (g.datum <= plusTage(heute, 14)) out.push({ m, art: g.art, grund: g.datum < heute ? 'überfällig (geplant)' : 'geplant', datum: g.datum, geplant: g });
    const hat = (art) => geplant.some((g) => g.art === art);
    const eintritt = istDatum(m.eintrittsdatum) ? m.eintrittsdatum : '';
    if (eintritt && !hat('probezeit') && !letztes(m, 'probezeit')) {
      const ziel = plusMonate(eintritt, 5);
      if (ziel <= plusTage(heute, 30) && plusMonate(eintritt, 6) >= heute) out.push({ m, art: 'probezeit', grund: 'Probezeit endet bald', datum: ziel, geplant: null });
    }
    if (!hat('jahr')) {
      const l = letztes(m, 'jahr');
      const vereinbart = letztes(m)?.protokoll?.naechstes || '';
      const faellig = vereinbart || (l ? plusMonate(l.protokoll.am, 12) : (eintritt ? plusMonate(eintritt, 12) : ''));
      if (faellig && faellig <= plusTage(heute, 30)) out.push({ m, art: 'jahr', grund: l ? 'Jahresgespräch fällig' : 'noch kein Jahresgespräch', datum: faellig, geplant: null });
    }
  }
  return out.sort((a, b) => a.datum.localeCompare(b.datum));
}

/** Offene Ziele aus dem letzten Protokoll. */
export function offeneZiele(m) {
  const l = letztes(m);
  return l ? l.protokoll.ziele.filter((z) => !z.erreicht).map((z) => ({ ...z, gespraechId: l.id })) : [];
}

/** Für die Mitarbeiter-App: nächstes geplantes Gespräch mit Fragen, vereinbarte Ziele. */
export function gespraechSpiegel(m, { heute }) {
  const g = (m?.gespraeche || []).filter((x) => x.status === 'geplant' && x.datum >= heute).sort((a, b) => a.datum.localeCompare(b.datum))[0];
  return {
    gespraech: g ? { id: g.id, art: g.art, datum: g.datum, uhrzeit: g.uhrzeit, ort: g.ort, vorbereitet: !!g.vorbereitung, fragen: (LEITFADEN[g.art] || []).map(([k, t]) => ({ k, t })) } : null,
    ziele: offeneZiele(m || {}).map((z) => ({ text: z.text, bis: z.bis })).slice(0, 10),
  };
}

export const gespraechText = (art) => `🗣 Vorbereitung ${GESPRAECH_NAME[art] || 'Gespräch'}`;
