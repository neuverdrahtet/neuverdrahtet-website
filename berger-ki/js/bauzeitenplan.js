// Bauzeitenplan je Projekt: Vorgänge (eigene Leistungen und Fremdgewerke)
// mit Dauer in Arbeitstagen und Abhängigkeiten ("beginnt nach"). Daraus
// werden Beginn und Ende berechnet (Wochenenden und Feiertage frei), dazu
// der kritische Pfad. Reine Logik ohne Oberfläche, damit sie testbar ist.
//
// Ablage im Projekt: p.bauzeitenplan = { start, vorgaenge: [...], stand }
//   Vorgang: { id, name, gewerk, eigen, dauer, nach: [ids], puffer, fest,
//              mitarbeiterIds, erledigt, notiz, tafelTerminId }

import { feiertagsSet } from './team.js';

export const MAX_VORGAENGE = 80;
export const MAX_DAUER = 250;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const tag = (iso) => new Date(`${iso}T12:00:00Z`);
export const plusTage = (iso, n) => { const d = tag(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const wochentag = (iso) => (tag(iso).getUTCDay() + 6) % 7; // 0 = Montag
export const istArbeitstag = (iso, frei = null) => wochentag(iso) < 5 && !frei?.has(iso);

/** Erster Arbeitstag ab iso (iso selbst, wenn es einer ist). */
export function naechsterArbeitstag(iso, frei = null) {
  let t = iso;
  for (let i = 0; i < 400 && !istArbeitstag(t, frei); i++) t = plusTage(t, 1);
  return t;
}

/** Ende eines Vorgangs, der am Arbeitstag `start` beginnt und `dauer` Arbeitstage dauert. */
export function endeNachArbeitstagen(start, dauer, frei = null) {
  let t = naechsterArbeitstag(start, frei);
  for (let n = 1; n < dauer; n++) t = naechsterArbeitstag(plusTage(t, 1), frei);
  return t;
}

/** n Arbeitstage nach iso (n = 0: nächster Arbeitstag ab iso). */
export function plusArbeitstage(iso, n, frei = null) {
  let t = naechsterArbeitstag(iso, frei);
  for (let i = 0; i < n; i++) t = naechsterArbeitstag(plusTage(t, 1), frei);
  return t;
}

/** Arbeitstage zwischen a und b (a einschließlich, b ausschließlich; negativ, wenn b vor a). */
export function arbeitstageZwischen(a, b, frei = null) {
  if (a === b) return 0;
  const vor = a < b;
  let n = 0;
  for (let t = vor ? a : b; t < (vor ? b : a); t = plusTage(t, 1)) if (istArbeitstag(t, frei)) n++;
  return vor ? n : -n;
}

/** Feiertage des Bundeslands vom Plan-Start an für zwei Jahre (Set für frei). */
export function freieTage(start, land = 'NW') {
  if (!ISO.test(start || '')) return new Set();
  return feiertagsSet(start, `${Number(start.slice(0, 4)) + 2}-12-31`, land || 'NW');
}

const kurz = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const ganz = (x, min, max, std) => { const n = Math.round(Number(x)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : std; };

/** Vorgang aus Eingaben, bereinigt. */
export function vorgang(d = {}, { id } = {}) {
  const name = kurz(d.name, 120);
  if (!name) throw new Error('Bitte einen Namen für den Vorgang eingeben.');
  return {
    id: String(d.id || id || ''),
    name,
    gewerk: kurz(d.gewerk, 60),
    eigen: d.eigen !== false && d.eigen !== 'false',
    dauer: ganz(d.dauer, 1, MAX_DAUER, 1),
    nach: [...new Set((Array.isArray(d.nach) ? d.nach : []).map(String).filter(Boolean))],
    puffer: ganz(d.puffer, 0, 60, 0),
    fest: ISO.test(d.fest || '') ? d.fest : '',
    mitarbeiterIds: [...new Set((Array.isArray(d.mitarbeiterIds) ? d.mitarbeiterIds : []).map(String).filter(Boolean))],
    erledigt: !!d.erledigt && d.erledigt !== 'false',
    notiz: kurz(d.notiz, 300),
    ...(d.tafelTerminId ? { tafelTerminId: String(d.tafelTerminId) } : {}),
  };
}

/** Leerer Plan bzw. bereinigter Plan (unbekannte Vorgänger fallen weg, nicht auf sich selbst). */
export function bauzeitenplan(plan = {}, { start } = {}) {
  const liste = (plan.vorgaenge || []).slice(0, MAX_VORGAENGE).map((v) => vorgang(v));
  const ids = new Set(liste.map((v) => v.id));
  return {
    start: ISO.test(plan.start || '') ? plan.start : start,
    vorgaenge: liste.map((v) => ({ ...v, nach: v.nach.filter((x) => x !== v.id && ids.has(x)) })),
    stand: plan.stand || '',
  };
}

/** Kreis in den Abhängigkeiten? Liefert die Namen im Kreis oder null. */
export function findeKreis(vorgaenge) {
  const nach = new Map(vorgaenge.map((v) => [v.id, v.nach || []]));
  const zustand = new Map();
  const pfad = [];
  const besuche = (id) => {
    if (zustand.get(id) === 2) return null;
    if (zustand.get(id) === 1) return pfad.slice(pfad.indexOf(id));
    zustand.set(id, 1);
    pfad.push(id);
    for (const v of nach.get(id) || []) {
      if (!nach.has(v)) continue;
      const k = besuche(v);
      if (k) return k;
    }
    pfad.pop();
    zustand.set(id, 2);
    return null;
  };
  for (const v of vorgaenge) {
    const k = besuche(v.id);
    if (k) { const name = new Map(vorgaenge.map((x) => [x.id, x.name])); return k.map((id) => name.get(id)); }
  }
  return null;
}

/**
 * Beginn (von) und Ende (bis) aller Vorgänge, kritischer Pfad und Gesamtdauer.
 * Ein Vorgang beginnt am Plan-Start, frühestens am festen Datum und nach dem
 * Ende aller Vorgänger plus Puffer (Arbeitstage).
 * Liefert { vorgaenge: [{ ...v, von, bis, kritisch, spielraum }], start, ende, arbeitstage }.
 */
export function berechne(plan, { frei = null } = {}) {
  const liste = plan.vorgaenge || [];
  const kreis = findeKreis(liste);
  if (kreis) throw new Error(`Die Abhängigkeiten drehen sich im Kreis: ${kreis.join(' → ')}.`);
  const start = naechsterArbeitstag(plan.start, frei);
  const nachId = new Map(liste.map((v) => [v.id, v]));
  const ergebnis = new Map();
  const rechne = (v) => {
    if (ergebnis.has(v.id)) return ergebnis.get(v.id);
    let von = start;
    if (v.fest && v.fest > von) von = naechsterArbeitstag(v.fest, frei);
    for (const id of v.nach) {
      const vor = rechne(nachId.get(id));
      const ab = plusArbeitstage(plusTage(vor.bis, 1), v.puffer, frei);
      if (ab > von) von = ab;
    }
    const r = { ...v, von, bis: endeNachArbeitstagen(von, v.dauer, frei) };
    ergebnis.set(v.id, r);
    return r;
  };
  liste.forEach(rechne);
  const alle = liste.map((v) => ergebnis.get(v.id));
  const ende = alle.reduce((m, v) => (v.bis > m ? v.bis : m), start);

  // Rückwärts: spätestes Ende ohne das Projektende zu verschieben
  const nachfolger = new Map(liste.map((v) => [v.id, []]));
  for (const v of liste) for (const id of v.nach) nachfolger.get(id).push(v);
  const spaetEnde = new Map();
  const spaet = (v) => {
    if (spaetEnde.has(v.id)) return spaetEnde.get(v.id);
    let s = ende;
    for (const n of nachfolger.get(v.id)) {
      // spätester Beginn des Nachfolgers, davor sein Puffer und ein Tag
      const spaetVorher = rueckwaerts(spaet(n), n.dauer - 1 + n.puffer + 1, frei);
      if (spaetVorher < s) s = spaetVorher;
    }
    spaetEnde.set(v.id, s);
    return s;
  };
  const mitPfad = alle.map((v) => {
    const spielraum = Math.max(0, arbeitstageZwischen(v.bis, spaet(v), frei));
    return { ...v, spielraum, kritisch: spielraum === 0 };
  });
  return { vorgaenge: mitPfad, start, ende, arbeitstage: arbeitstageZwischen(start, plusTage(ende, 1), frei) };
}

/** n Arbeitstage vor iso (iso muss Arbeitstag sein). */
export function rueckwaerts(iso, n, frei = null) {
  let t = iso;
  for (let i = 0; i < n; i++) {
    t = plusTage(t, -1);
    for (let k = 0; k < 400 && !istArbeitstag(t, frei); k++) t = plusTage(t, -1);
  }
  return t;
}

/** Wochen (Montag) und Tage für die Zeitachse eines berechneten Plans. */
export function zeitachse(start, ende) {
  const montag = plusTage(start, -wochentag(start));
  const sonntag = plusTage(ende, 6 - wochentag(ende));
  const tage = [];
  for (let t = montag; t <= sonntag && tage.length < 7 * 60; t = plusTage(t, 1)) tage.push(t);
  const wochen = [];
  for (let i = 0; i < tage.length; i += 7) wochen.push(tage[i]);
  return { tage, wochen, von: montag, bis: tage[tage.length - 1] };
}

/** Kalenderwoche nach ISO 8601. */
export function kw(iso) {
  const d = tag(iso);
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const jan4 = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d - jan4) / 86400000 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
}

/** Vorgang verschieben: fester Beginn um n Arbeitstage (negativ = früher). */
export function verschiebe(plan, id, n, { frei = null } = {}) {
  const b = berechne(plan, { frei });
  const v = b.vorgaenge.find((x) => x.id === id);
  if (!v) return plan;
  const ziel = n >= 0 ? plusArbeitstage(v.von, n, frei) : rueckwaerts(v.von, -n, frei);
  return { ...plan, vorgaenge: plan.vorgaenge.map((x) => (x.id === id ? { ...x, fest: ziel <= b.start ? '' : ziel } : x)) };
}

/** Was steht heute an (für Baustellenblatt und Übersicht). */
export function heuteImPlan(berechnet, heute) {
  return berechnet.vorgaenge.filter((v) => !v.erledigt && v.von <= heute && v.bis >= heute);
}

/** Stand in Prozent (nach Arbeitstagen der erledigten Vorgänge). */
export function fortschritt(plan) {
  const summe = (plan.vorgaenge || []).reduce((s, v) => s + v.dauer, 0);
  if (!summe) return 0;
  return Math.round((100 * (plan.vorgaenge || []).filter((v) => v.erledigt).reduce((s, v) => s + v.dauer, 0)) / summe);
}

/** Kurzfassung fürs Baustellenblatt (ohne Mitarbeiter-Zuordnung anderer, ohne Notizen ans Büro). */
export function ablaufFuerBaustelle(plan, { frei = null } = {}) {
  if (!plan?.vorgaenge?.length || !plan.start) return [];
  try {
    return berechne(plan, { frei }).vorgaenge.map((v) => ({ id: v.id, name: v.name, gewerk: v.gewerk, eigen: v.eigen, von: v.von, bis: v.bis, erledigt: v.erledigt, mitarbeiterIds: v.mitarbeiterIds }))
      .sort((a, b) => a.von.localeCompare(b.von) || a.bis.localeCompare(b.bis));
  } catch { return []; }
}

// ---------------------------------------------------------------------------
// Vorlagen (Dauer in Arbeitstagen; nach = Index des Vorgängers)
// ---------------------------------------------------------------------------
export const VORLAGEN = {
  'elektro-neubau': {
    name: 'Elektro Neubau (Einfamilienhaus)',
    vorgaenge: [
      ['Baustrom und Erdung (Fundamenterder)', 'Elektro', true, 1, []],
      ['Rohinstallation: Dosen, Leerrohre, Leitungen', 'Elektro', true, 8, [0]],
      ['Putz und Estrich', 'Putz/Estrich', false, 15, [1]],
      ['Zählerschrank und Unterverteilung setzen', 'Elektro', true, 2, [1]],
      ['Maler', 'Maler', false, 5, [2]],
      ['Feininstallation: Schalter, Steckdosen, Leuchten', 'Elektro', true, 4, [4]],
      ['Prüfung und Messung (VDE 0100-600)', 'Elektro', true, 1, [5, 3]],
      ['Zählersetzung Netzbetreiber', 'Netzbetreiber', false, 5, [6]],
      ['Abnahme mit dem Kunden', 'Elektro', true, 1, [7]],
    ],
  },
  'elektro-sanierung': {
    name: 'Elektro Sanierung (Altbau)',
    vorgaenge: [
      ['Bestandsaufnahme und Abschalten', 'Elektro', true, 1, []],
      ['Rückbau alte Installation', 'Elektro', true, 2, [0]],
      ['Schlitze stemmen und Dosen setzen', 'Elektro', true, 3, [1]],
      ['Leitungen verlegen', 'Elektro', true, 4, [2]],
      ['Neue Unterverteilung', 'Elektro', true, 2, [1]],
      ['Schlitze verputzen', 'Putz', false, 3, [3]],
      ['Maler', 'Maler', false, 4, [5]],
      ['Feininstallation', 'Elektro', true, 3, [6, 4]],
      ['Prüfung, Messung und Abnahme', 'Elektro', true, 1, [7]],
    ],
  },
  bad: {
    name: 'Badsanierung mit anderen Gewerken',
    vorgaenge: [
      ['Rückbau Bad', 'Abbruch', false, 3, []],
      ['Sanitär-Rohinstallation', 'Sanitär', false, 3, [0]],
      ['Elektro-Rohinstallation', 'Elektro', true, 2, [0]],
      ['Trockenbau und Vorwände', 'Trockenbau', false, 3, [1, 2]],
      ['Estrich und Abdichtung', 'Estrich', false, 5, [3]],
      ['Fliesen', 'Fliesen', false, 6, [4]],
      ['Sanitär-Endmontage', 'Sanitär', false, 2, [5]],
      ['Elektro-Feininstallation und Prüfung', 'Elektro', true, 1, [5]],
      ['Abnahme', 'Elektro', true, 1, [6, 7]],
    ],
  },
  pv: {
    name: 'PV-Anlage mit Speicher',
    vorgaenge: [
      ['Netzanmeldung beim Netzbetreiber', 'Elektro', true, 10, []],
      ['Gerüst stellen', 'Gerüstbau', false, 1, []],
      ['Unterkonstruktion und Module', 'Elektro', true, 2, [1]],
      ['Wechselrichter, Speicher, Zählerschrank', 'Elektro', true, 2, [2]],
      ['Inbetriebnahme und Messprotokoll', 'Elektro', true, 1, [3, 0]],
      ['Gerüst abbauen', 'Gerüstbau', false, 1, [4]],
      ['Zählerwechsel Netzbetreiber', 'Netzbetreiber', false, 5, [4]],
    ],
  },
};

/** Vorgänge aus einer Vorlage mit neuen IDs. */
export function ausVorlage(schluessel, neueId) {
  const v = VORLAGEN[schluessel];
  if (!v) return [];
  const ids = v.vorgaenge.map(() => neueId());
  return v.vorgaenge.map(([name, gewerk, eigen, dauer, nach], i) => vorgang({ id: ids[i], name, gewerk, eigen, dauer, nach: nach.map((k) => ids[k]) }));
}

/** Plantafel-Daten eines eigenen Vorgangs (für tafelTermin/werkoraTermin). */
export function tafelDaten(v, { titel = '', ort = '' } = {}) {
  return {
    titel: `${v.name}${titel ? ` · ${titel}` : ''}`.slice(0, 120),
    datum: v.von,
    bisDatum: v.bis > v.von ? v.bis : '',
    uhrzeit: '07:30',
    ort,
    mitarbeiterIds: v.mitarbeiterIds || [],
    notizen: ['Aus dem Bauzeitenplan', v.notiz].filter(Boolean).join('\n'),
  };
}
