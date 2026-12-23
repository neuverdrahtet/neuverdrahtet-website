// Anlagen beim Kunden: Zählerschrank, Wallbox, PV, Wärmepumpe … mit Typdaten,
// Prüf-/Wartungsintervall und Verlauf. Gespeichert im Kunden (kunde.anlagen).
// Reine Logik (tests/anlagen.test.mjs).

export const ANLAGEN_TYPEN = {
  verteilung: { name: 'Zählerschrank / Verteilung', icon: '🔌' },
  wallbox: { name: 'Wallbox / Ladestation', icon: '🚗' },
  pv: { name: 'PV-Anlage', icon: '☀️' },
  speicher: { name: 'Batteriespeicher', icon: '🔋' },
  waermepumpe: { name: 'Wärmepumpe', icon: '♨️', intervall: 12 },
  klima: { name: 'Klimaanlage', icon: '❄️', intervall: 12 },
  rauchmelder: { name: 'Rauchwarnmelder', icon: '🚨', intervall: 12 },
  sprechanlage: { name: 'Sprech-/Klingelanlage', icon: '🔔' },
  netzwerk: { name: 'Netzwerk / Sat / Antenne', icon: '📡' },
  beleuchtung: { name: 'Beleuchtung / Notlicht', icon: '💡' },
  smarthome: { name: 'Smart Home / KNX', icon: '🏠' },
  sonstiges: { name: 'Sonstige Anlage', icon: '⚙️' },
};
export const EREIGNIS_ARTEN = {
  einbau: 'Einbau / Inbetriebnahme',
  pruefung: 'Prüfung',
  wartung: 'Wartung',
  reparatur: 'Reparatur',
  stoerung: 'Störung',
  austausch: 'Austausch',
  notiz: 'Notiz',
};
/** Ereignisse, die die nächste Prüfung/Wartung neu berechnen */
const SETZT_FRIST = ['einbau', 'pruefung', 'wartung'];
export const BALD_TAGE = 30;
export const MAX_ANLAGEN = 100;
export const MAX_EREIGNISSE = 200;

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const txt = (v, n = 120) => String(v ?? '').trim().slice(0, n);
const datum = (v) => (DATUM.test(String(v || '')) ? String(v) : '');

/** Datum + Monate (Monatsende beachten: 31.01. + 1 → 28./29.02.). */
export function plusMonate(iso, monate) {
  const [j, m, t] = iso.split('-').map(Number);
  const ziel = new Date(Date.UTC(j, m - 1 + monate, 1));
  const letzter = new Date(Date.UTC(ziel.getUTCFullYear(), ziel.getUTCMonth() + 1, 0)).getUTCDate();
  ziel.setUTCDate(Math.min(t, letzter));
  return ziel.toISOString().slice(0, 10);
}

/** Anlage aus Formulardaten (alt: bisherige Anlage, behält Verlauf). */
export function anlageAusEingabe(d = {}, { id, alt = {} } = {}) {
  const typ = ANLAGEN_TYPEN[d.typ] ? d.typ : 'sonstiges';
  const intervall = d.intervall === '' || d.intervall === undefined ? (alt.intervall ?? ANLAGEN_TYPEN[typ].intervall ?? 0) : Math.max(0, Math.min(120, Math.round(Number(d.intervall) || 0)));
  const a = {
    ...alt,
    id: String(alt.id || id || ''),
    typ,
    bezeichnung: txt(d.bezeichnung, 80),
    standort: txt(d.standort, 80),
    hersteller: txt(d.hersteller, 60),
    modell: txt(d.modell, 60),
    seriennummer: txt(d.seriennummer, 60),
    leistung: txt(d.leistung, 40),
    inbetrieb: datum(d.inbetrieb),
    garantieBis: datum(d.garantieBis),
    intervall,
    naechste: datum(d.naechste),
    vertragId: txt(d.vertragId, 60),
    notiz: txt(d.notiz, 1000),
    ereignisse: alt.ereignisse || [],
    aktiv: d.aktiv === undefined ? alt.aktiv !== false : !!d.aktiv,
  };
  if (!a.id) throw new Error('Anlage ohne ID.');
  if (a.garantieBis && a.inbetrieb && a.garantieBis < a.inbetrieb) throw new Error('Garantie endet vor der Inbetriebnahme.');
  // ohne festes Datum: aus Inbetriebnahme berechnen
  if (!a.naechste && a.intervall && !letztesFristEreignis(a) && a.inbetrieb) a.naechste = plusMonate(a.inbetrieb, a.intervall);
  return a;
}

export function anlageName(a) {
  return a.bezeichnung || [ANLAGEN_TYPEN[a.typ]?.name, a.hersteller, a.modell].filter(Boolean).join(' ') || 'Anlage';
}

function letztesFristEreignis(a) {
  return [...(a.ereignisse || [])].filter((e) => SETZT_FRIST.includes(e.art)).sort((x, y) => y.datum.localeCompare(x.datum))[0] || null;
}

/** Ereignis eintragen; Prüfung/Wartung/Einbau setzt die nächste Frist neu. */
export function ereignisEintragen(a, { id, datum: d, art, text = '', projektId = '', von = '', ergebnis = '' }) {
  if (!EREIGNIS_ARTEN[art]) throw new Error('Unbekannte Art.');
  if (!DATUM.test(String(d || ''))) throw new Error('Bitte ein Datum angeben.');
  if (art === 'notiz' && !txt(text)) throw new Error('Bitte einen Text eingeben.');
  if ((a.ereignisse || []).length >= MAX_EREIGNISSE) throw new Error(`Höchstens ${MAX_EREIGNISSE} Einträge je Anlage.`);
  const e = { id: String(id), datum: d, art, text: txt(text, 500), projektId: String(projektId || ''), von: txt(von, 60), ergebnis: ['ok', 'mangel', ''].includes(ergebnis) ? ergebnis : '' };
  const neu = { ...a, ereignisse: [...(a.ereignisse || []), e] };
  if (SETZT_FRIST.includes(art) && a.intervall) {
    const letztes = letztesFristEreignis(neu);
    if (letztes.id === e.id) neu.naechste = plusMonate(d, a.intervall);
  }
  if (art === 'einbau' && !a.inbetrieb) neu.inbetrieb = d;
  if (art === 'austausch' && a.intervall) neu.naechste = plusMonate(d, a.intervall);
  return neu;
}

export function ereignisEntfernen(a, eid) {
  return { ...a, ereignisse: (a.ereignisse || []).filter((e) => e.id !== eid) };
}

/** Verlauf neueste zuerst. */
export function anlageVerlauf(a) {
  return [...(a.ereignisse || [])].sort((x, y) => y.datum.localeCompare(x.datum) || 0);
}

/** Fälligkeit: { naechste, status: 'ueberfaellig' | 'bald' | 'ok' | '' , tage }. */
export function anlageFaellig(a, heute) {
  if (a.aktiv === false || !a.naechste) return { naechste: a.naechste || '', status: '', tage: null };
  const tage = Math.round((Date.parse(a.naechste) - Date.parse(heute)) / 86400000);
  return { naechste: a.naechste, tage, status: tage < 0 ? 'ueberfaellig' : tage <= BALD_TAGE ? 'bald' : 'ok' };
}

export function garantieStatus(a, heute) {
  if (!a.garantieBis) return '';
  return a.garantieBis < heute ? 'abgelaufen' : 'laeuft';
}

/** Alle Anlagen aller Kunden mit Fälligkeit, Fällige zuerst. */
export function anlagenUebersicht(kunden = [], heute, { nurFaellig = false, typ = '', suche = '' } = {}) {
  const q = String(suche || '').trim().toLowerCase();
  const liste = [];
  for (const k of kunden) {
    if (k._geloescht) continue;
    for (const a of k.anlagen || []) {
      if (typ && a.typ !== typ) continue;
      const f = anlageFaellig(a, heute);
      if (nurFaellig && !['ueberfaellig', 'bald'].includes(f.status)) continue;
      if (q && ![anlageName(a), a.hersteller, a.modell, a.seriennummer, a.standort, k.firma, k.vorname, k.nachname, k.ort].some((x) => String(x || '').toLowerCase().includes(q))) continue;
      liste.push({ kunde: k, anlage: a, ...f });
    }
  }
  const rang = { ueberfaellig: 0, bald: 1, ok: 2, '': 3 };
  return liste.sort((x, y) => rang[x.status] - rang[y.status] || String(x.naechste || '9').localeCompare(String(y.naechste || '9')) || anlageName(x.anlage).localeCompare(anlageName(y.anlage), 'de'));
}

/** Anlage im Kunden speichern (neu oder ersetzen). */
export function mitAnlage(kunde, anlage) {
  const alle = kunde.anlagen || [];
  const da = alle.some((a) => a.id === anlage.id);
  if (!da && alle.length >= MAX_ANLAGEN) throw new Error(`Höchstens ${MAX_ANLAGEN} Anlagen je Kunde.`);
  return { ...kunde, anlagen: da ? alle.map((a) => (a.id === anlage.id ? anlage : a)) : [...alle, anlage] };
}

export function ohneAnlage(kunde, aid) {
  return { ...kunde, anlagen: (kunde.anlagen || []).filter((a) => a.id !== aid) };
}
