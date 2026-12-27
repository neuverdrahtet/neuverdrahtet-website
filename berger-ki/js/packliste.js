// Packliste je Auftrag: was vor dem Einsatz ins Fahrzeug muss – Material aus
// dem Auftrag, Grundausstattung und Mess-/Spezialgeräte je Auftragsart plus
// eigene Punkte des Büros. Die Monteure haken in der Mitarbeiter-App beim
// Laden ab (Meldung „check“ mit Präfix pl-), das Büro sieht, was fehlt.
// Daten im Projekt: p.packliste = { extra: [{id, text}], aus: [ids], stand: {id: {am, von}} }.
// Reine Logik (tests/runde19.test.mjs).
import { artVon, VARIANTEN } from './logik.js';
import { auftragsartVon } from './auftragsart.js';

export const PRAEFIX = 'pl-';
export const MAX_EXTRA = 40;

// Grundausstattung und Geräte je Auftragsart (Vorschlag, im Büro abwählbar)
const GRUND = [
  ['werkzeugkoffer', 'Werkzeugkoffer (VDE)'],
  ['spannungspruefer', 'Zweipoliger Spannungsprüfer'],
  ['leiter', 'Leiter'],
  ['psa', 'PSA (Schutzbrille, Handschuhe, Gehörschutz)'],
  ['absperr', 'Abdeckmaterial, Sauger, Staubschutz'],
];
const JE_ART = {
  zaehlerschrank: [['installationstester', 'Installationstester (Prüfprotokoll)'], ['drehfeld', 'Drehfeldmessgerät'], ['erdung', 'Erdungsmessgerät / Messzange'], ['plombe', 'Plombenzange, Zählertausch-Unterlagen'], ['schutz', 'Isolierende Abdeckungen, Gesichtsschutz (Arbeiten am Hausanschluss)']],
  wallbox: [['installationstester', 'Installationstester mit RCD Typ B / DC-6-mA-Prüfung'], ['ladeadapter', 'Ladepunkt-Prüfadapter'], ['kernbohr', 'Kernbohrgerät / Bohrhammer'], ['drehfeld', 'Drehfeldmessgerät']],
  pv: [['pv-tester', 'PV-Kennlinien- / Isolationsmessgerät'], ['dc-zange', 'DC-Stromzange'], ['mc4', 'MC4-Montagewerkzeug und Crimpzange'], ['absturz', 'Absturzsicherung / Dachhaken'], ['installationstester', 'Installationstester']],
  verteiler: [['installationstester', 'Installationstester (Prüfprotokoll)'], ['beschriftung', 'Beschriftungsgerät, Stromkreisliste'], ['aderendhuelsen', 'Aderendhülsen, Crimpzange']],
  bad: [['installationstester', 'Installationstester'], ['rcd', 'RCD-Prüfung (30 mA)'], ['schlitz', 'Mauernutfräse mit Absaugung']],
  sanierung: [['installationstester', 'Installationstester'], ['leitungssucher', 'Leitungssucher / Ortungsgerät'], ['schlitz', 'Mauernutfräse mit Absaugung'], ['erdung', 'Erdungsmessgerät']],
  smarthome: [['laptop', 'Laptop mit ETS / Programmiersoftware'], ['programmierkabel', 'USB-/IP-Programmierschnittstelle'], ['installationstester', 'Installationstester']],
  kundendienst: [['installationstester', 'Installationstester'], ['zange', 'Stromzange'], ['ersatz', 'Ersatzteil-Koffer (Sicherungen, RCD, Klemmen)'], ['leitungssucher', 'Leitungssucher / Ortungsgerät']],
  installation: [['installationstester', 'Installationstester (Prüfprotokoll)'], ['bohr', 'Bohrhammer, Dosensenker']],
};

const txt = (s, n = 160) => String(s ?? '').trim().slice(0, n);

/** Alle Punkte (berechnet + eigene) mit Stand; `aus` blendet Vorschläge aus. */
export function packliste(p, betrieb = {}) {
  const pl = p?.packliste || {};
  const aus = new Set(pl.aus || []);
  const stand = pl.stand || {};
  const art = auftragsartVon(p || {});
  const punkte = [];
  const add = (id, gruppe, text, extra = {}) => { if (!aus.has(id)) punkte.push({ id, gruppe, text, ...extra, erledigt: !!stand[id], am: stand[id]?.am || '', von: stand[id]?.von || '' }); };
  const abgehakt = p?.materialAbgehakt || {};
  for (const [i, pos] of (p?.angebot?.positionen || p?.ergebnis?.positionen || []).entries()) {
    if (artVon(pos) !== 'material' || VARIANTEN[pos.variante] || pos.metallzuschlagFuer || !(Number(pos.menge) > 0)) continue;
    const pid = pos.id || `i${i}`;
    add(`${PRAEFIX}m-${pid}`, 'material', txt(pos.bezeichnung), { menge: Number(pos.menge), einheit: txt(pos.einheit, 20), besorgt: !!abgehakt[pid] });
  }
  for (const [k, t] of GRUND) add(`${PRAEFIX}g-${k}`, 'werkzeug', t);
  const schon = new Set(GRUND.map(([k]) => k));
  for (const [k, t] of JE_ART[art] || JE_ART.installation) if (!schon.has(k)) { schon.add(k); add(`${PRAEFIX}g-${k}`, 'geraet', t); }
  for (const e of (pl.extra || []).slice(0, MAX_EXTRA)) add(e.id, 'extra', txt(e.text));
  const vorschlaege = [...GRUND, ...(JE_ART[art] || JE_ART.installation)].filter(([k], i, a) => a.findIndex(([x]) => x === k) === i).map(([k, t]) => ({ id: `${PRAEFIX}g-${k}`, text: t, aus: aus.has(`${PRAEFIX}g-${k}`) }));
  return { art, punkte, vorschlaege, erledigt: punkte.filter((x) => x.erledigt).length, gesamt: punkte.length, betriebName: betrieb.firmenname || '' };
}

/** Kurzform fürs Baustellen-Dokument (Mitarbeiter-App). */
export function packlisteFuerBaustelle(p, betrieb = {}) {
  try {
    if (!(p?.status === 'angenommen' || p?.angebot?.unterschrift) || p.rechnung) return [];
    return packliste(p, betrieb).punkte.map((x) => ({ id: x.id, gruppe: x.gruppe, text: x.menge ? `${String(x.menge).replace('.', ',')} ${x.einheit} ${x.text}` : x.text, erledigt: x.erledigt }));
  } catch { return []; }
}

/** Haken setzen/entfernen (aus Meldung oder im Büro). */
export function hakePackliste(p, punktId, an, { am = new Date().toISOString(), von = '' } = {}) {
  const pl = p.packliste || {};
  const stand = { ...(pl.stand || {}) };
  if (an) stand[punktId] = { am: String(am).slice(0, 16), von: txt(von, 80) }; else delete stand[punktId];
  return { ...p, packliste: { ...pl, stand } };
}

/** Eigener Punkt des Büros. */
export function packlisteExtra(p, text, { id }) {
  const t = txt(text);
  if (!t) throw new Error('Bitte einen Text eingeben.');
  const pl = p.packliste || {};
  if ((pl.extra || []).length >= MAX_EXTRA) throw new Error(`Höchstens ${MAX_EXTRA} eigene Punkte.`);
  return { ...p, packliste: { ...pl, extra: [...(pl.extra || []), { id: `${PRAEFIX}x-${id}`, text: t }] } };
}

/** Vorschlag ein-/ausblenden oder eigenen Punkt löschen. */
export function packlisteUmschalten(p, punktId) {
  const pl = p.packliste || {};
  if ((pl.extra || []).some((e) => e.id === punktId)) return { ...p, packliste: { ...pl, extra: pl.extra.filter((e) => e.id !== punktId) } };
  const aus = new Set(pl.aus || []);
  if (aus.has(punktId)) aus.delete(punktId); else aus.add(punktId);
  return { ...p, packliste: { ...pl, aus: [...aus] } };
}

/** Alle Haken zurücksetzen (nächster Einsatz). */
export const packlisteNeu = (p) => ({ ...p, packliste: { ...(p.packliste || {}), stand: {} } });
