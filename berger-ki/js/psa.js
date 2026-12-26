// PSA und Arbeitskleidung je Mitarbeiter: Größen, Ausgabe mit Unterschrift,
// Austausch- und Prüftermine, Ersatzwünsche aus der App, Bestellliste nach Größen.
// Intervalle sind Vorschläge – maßgeblich sind Herstellerangaben und die
// Gefährdungsbeurteilung des Betriebs.

// [schlüssel, name, größe (Feld in groessen), monate bis Austausch/Prüfung, 'tausch'|'pruefung']
export const PSA_ARTEN = [
  ['jacke', 'Arbeitsjacke', 'oberteil', 24, 'tausch'],
  ['hose', 'Arbeitshose', 'hose', 12, 'tausch'],
  ['shirt', 'T-Shirt/Polo', 'oberteil', 12, 'tausch'],
  ['schuhe', 'Sicherheitsschuhe S3', 'schuhe', 12, 'tausch'],
  ['helm', 'Schutzhelm (elektrisch isolierend)', 'kopf', 48, 'tausch'],
  ['handschuhe', 'Arbeitshandschuhe', 'haende', 3, 'tausch'],
  ['isohandschuhe', 'Isolierende Handschuhe (Klasse 0)', 'haende', 6, 'pruefung'],
  ['gesichtsschutz', 'Gesichtsschutz / Störlichtbogen', '', 0, 'tausch'],
  ['brille', 'Schutzbrille', '', 0, 'tausch'],
  ['gehoer', 'Gehörschutz', '', 0, 'tausch'],
  ['gurt', 'Auffanggurt', 'oberteil', 12, 'pruefung'],
  ['warnweste', 'Warnweste', 'oberteil', 0, 'tausch'],
];
export const PSA_NAME = Object.fromEntries(PSA_ARTEN.map(([k, n]) => [k, n]));
export const GROESSEN_FELDER = [['oberteil', 'Oberteil (S–4XL)'], ['hose', 'Hose (z. B. 50, 98, 26)'], ['schuhe', 'Schuhgröße'], ['haende', 'Handschuhgröße (7–11)'], ['kopf', 'Kopfumfang (cm)']];
export const PSA_HINWEIS = 'Austausch- und Prüffristen sind Vorschläge. Maßgeblich sind Herstellerangaben, DGUV-Regeln und die Gefährdungsbeurteilung – keine Rechtsberatung.';

const text = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const isoOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const plusMonate = (iso, m) => { const d = new Date(`${iso}T12:00:00Z`); const tag = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + m); const letzter = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(tag, letzter)); return d.toISOString().slice(0, 10); };
const plusTage = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Größen aus Formulardaten (g_<feld>). */
export function groessenAusFormular(d = {}) {
  const g = {};
  for (const [k] of GROESSEN_FELDER) { const v = text(d[`g_${k}`], 12); if (v) g[k] = v; }
  return g;
}

/** Ausgabe eines PSA-Teils. Ohne eigenes Datum gilt das Intervall der Art. */
export function psaAusgabe(e, { id, heute, wer = '', unterschrift = null }) {
  const art = PSA_ARTEN.find(([k]) => k === e.art);
  if (!art) throw new Error('Bitte die Art wählen.');
  const datum = isoOk(e.datum) ? e.datum : heute;
  if (datum > heute) throw new Error('Das Ausgabedatum liegt in der Zukunft.');
  const anzahl = Math.max(1, Math.min(20, Math.round(Number(e.anzahl) || 1)));
  const monate = e.monate === '' || e.monate == null ? art[3] : Math.max(0, Math.min(120, Math.round(Number(e.monate) || 0)));
  const faellig = isoOk(e.faellig) ? e.faellig : monate ? plusMonate(datum, monate) : '';
  return {
    id: String(id), art: art[0], groesse: text(e.groesse, 12), anzahl, datum, faellig, typ: art[4], notiz: text(e.notiz, 200), von: text(wer, 80),
    ...(unterschrift ? { unterschrift: { bild: unterschrift.bild, name: unterschrift.name, zeitpunkt: unterschrift.zeitpunkt } } : {}),
  };
}

/** Aktueller Stand: je Art nur die letzte Ausgabe zählt. */
export function psaAktuell(m) {
  const je = new Map();
  for (const x of [...(m?.psa || [])].filter((x) => !x.zurueck).sort((a, b) => String(a.datum).localeCompare(String(b.datum)))) je.set(x.art, x);
  return [...je.values()];
}

/** Fällige oder bald fällige Teile: [{ x, status: 'faellig'|'bald', tage }]. */
export function psaFaellig(m, { heute, vorlauf = 30 } = {}) {
  return psaAktuell(m).filter((x) => isoOk(x.faellig) && x.faellig <= plusTage(heute, vorlauf))
    .map((x) => ({ x, status: x.faellig < heute ? 'faellig' : 'bald', tage: Math.round((new Date(`${x.faellig}T12:00:00Z`) - new Date(`${heute}T12:00:00Z`)) / 864e5) }))
    .sort((a, b) => a.x.faellig.localeCompare(b.x.faellig));
}

/** Ersatzwunsch aus der Mitarbeiter-App prüfen. */
export function psaWunsch(e) {
  const art = PSA_ARTEN.find(([k]) => k === e?.art);
  if (!art) throw new Error('Was brauchst du?');
  const grund = text(e.grund, 300);
  if (grund.length < 3) throw new Error('Bitte kurz den Grund angeben (z. B. kaputt, zu klein).');
  return { art: art[0], groesse: text(e.groesse, 12), grund };
}
export const psaWunschText = (w) => `🦺 PSA-Ersatz: ${PSA_NAME[w.art]}${w.groesse ? ` (${w.groesse})` : ''} – ${w.grund}`;

/** Wunsch in die Mitarbeiterakte übernehmen (einmal je Meldung). */
export function psaWunschUebernehmen(m, meldung) {
  const w = meldung?.daten?.psaWunsch;
  if (!m || !w || (m.psaWuensche || []).some((x) => x.id === meldung.id)) return null;
  return { ...m, psaWuensche: [...(m.psaWuensche || []), { id: meldung.id, ...w, am: String(meldung.am).slice(0, 10), erledigt: false }].slice(-50) };
}

/** Bestellliste: offene Wünsche + fällige Tauschteile, nach Art und Größe gruppiert. */
export function psaBestellliste(mitarbeiter = [], { heute, vorlauf = 30 } = {}) {
  const gruppen = new Map();
  const add = (art, groesse, name, grund) => {
    const k = `${art}|${groesse || '–'}`;
    const g = gruppen.get(k) || { art, groesse: groesse || '', anzahl: 0, fuer: [] };
    g.anzahl += 1; g.fuer.push(`${name} (${grund})`);
    gruppen.set(k, g);
  };
  for (const m of mitarbeiter.filter((x) => !x.ausgeschieden)) {
    const g = m.groessen || {};
    for (const w of (m.psaWuensche || []).filter((x) => !x.erledigt)) add(w.art, w.groesse || g[(PSA_ARTEN.find(([k]) => k === w.art) || [])[2]], m.name, 'Wunsch');
    for (const f of psaFaellig(m, { heute, vorlauf }).filter((f) => f.x.typ === 'tausch')) {
      if ((m.psaWuensche || []).some((w) => !w.erledigt && w.art === f.x.art)) continue;
      add(f.x.art, f.x.groesse || g[(PSA_ARTEN.find(([k]) => k === f.x.art) || [])[2]], m.name, f.status === 'faellig' ? 'fällig' : 'bald fällig');
    }
  }
  return [...gruppen.values()].sort((a, b) => PSA_ARTEN.findIndex(([k]) => k === a.art) - PSA_ARTEN.findIndex(([k]) => k === b.art) || a.groesse.localeCompare(b.groesse));
}

/** Für die Mitarbeiter-App: aktuelle Teile, Größen, offene Wünsche. */
export function psaSpiegel(m) {
  return {
    psa: {
      teile: psaAktuell(m).map((x) => ({ art: x.art, groesse: x.groesse, datum: x.datum, faellig: x.faellig || '', typ: x.typ })),
      groessen: { ...(m?.groessen || {}) },
      wuensche: (m?.psaWuensche || []).filter((w) => !w.erledigt).map((w) => ({ art: w.art, am: w.am })),
    },
  };
}
