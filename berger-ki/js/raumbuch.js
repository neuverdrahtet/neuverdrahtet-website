// Berger KI Software - Raumbuch für die Baustelle: je Raum, was wohin kommt
// (Anzahl, übliche Montagehöhe, Stromkreis mit FI, Leitung) aus Leitungsbedarf
// und Verteilerplan; Punkte zum Abhaken im Büro und in der Mitarbeiter-App
// (Meldung „check“ mit Präfix rb:). Reine Logik (tests/raumbuch.test.mjs).
import { lbEingabe, GESCHOSSE } from './leitungsbedarf.js';
import { verteilerPlan } from './verteilerplaner.js';

export const PRAEFIX = 'rb:';
/** Übliche Höhen (Oberkante Fertigfußboden bis Dosenmitte), DIN 18015-3 Installationszonen. */
export const HOEHEN = { steckdose: 30, schalter: 105, arbeitsflaeche: 115, daten: 30, herd: 60, licht: 'Decke' };
const KUECHE = /küche/i;
const BAD = /bad|dusche|wc/i;

const n = (x) => Number(x) || 0;

/** Raumbuch aus dem gespeicherten Projekt (leitungsbedarf, verteilerplan, raumbuch). */
export function raumbuch(projekt = {}) {
  const roh = projekt.leitungsbedarf?.eingabe;
  if (!roh?.raeume?.length) return { raeume: [], gesamt: 0, erledigt: 0 };
  const e = lbEingabe(roh);
  let kreise = new Map();
  try {
    const plan = verteilerPlan(roh, projekt.verteilerplan?.optionen || {}, { namen: projekt.verteilerplan?.namen || {} });
    for (const o of plan.orte) for (const k of o.kreise) kreise.set(k.id, { ...k, ort: o.name });
  } catch { kreise = new Map(); }
  const sk = (id) => {
    const k = kreise.get(id);
    return k ? `${k.ort} ${k.kennz}${k.fi ? ` (FI ${k.fi})` : ''} · ${k.schutz}` : '';
  };
  const erledigt = projekt.raumbuch?.erledigt || {};
  const ortName = (id) => (id ? e.verteiler.find((v) => v.id === id)?.name || 'Verteiler' : 'Zählerschrank');
  const raeume = e.raeume.map((x) => {
    const punkte = [];
    const add = (key, text, { anzahl = 1, hoehe = '', stromkreis = '', leitung = '', hinweis = '' } = {}) => {
      if (!(anzahl > 0)) return;
      const id = `${PRAEFIX}${x.id}:${key}`;
      punkte.push({ id, text, anzahl, hoehe, stromkreis, leitung, hinweis, erledigt: !!erledigt[id], am: erledigt[id] || '' });
    };
    const kS = x.steckdosen ? Math.ceil(x.steckdosen / e.maxSteckdosen) : 0;
    const sdKreise = Array.from({ length: kS }, (_, i) => sk(`${x.id}:sd${i + 1}`)).filter(Boolean).join(' / ');
    const sdQ = String(x.sdQ || e.steckdosenQ).replace('.', ',');
    add('sd', 'Steckdosen', {
      anzahl: x.steckdosen, hoehe: KUECHE.test(x.name) ? `${HOEHEN.steckdose} cm, über Arbeitsplatte ${HOEHEN.arbeitsflaeche} cm` : `${HOEHEN.steckdose} cm`,
      stromkreis: sdKreise, leitung: `NYM-J 3x${sdQ}`, hinweis: BAD.test(x.name) ? 'Außerhalb Bereich 1 und 2 (DIN VDE 0100-701)' : '',
    });
    add('licht', 'Lichtauslässe', { anzahl: x.licht, hoehe: HOEHEN.licht, stromkreis: sk(`${x.id}:licht`), leitung: `NYM-J 3x${String(x.lichtQ || '1.5').replace('.', ',')}` });
    add('schalter', 'Schalter/Taster', { anzahl: Math.max(0, x.schalter - x.wechsel), hoehe: `${HOEHEN.schalter} cm`, stromkreis: sk(`${x.id}:licht`), leitung: 'NYM-J 3x1,5', hinweis: 'Neben der Tür, Griffseite' });
    add('wechsel', 'Wechsel-/Kreuzschalter', { anzahl: x.wechsel, hoehe: `${HOEHEN.schalter} cm`, stromkreis: sk(`${x.id}:licht`), leitung: 'NYM-J 5x1,5' });
    add('rollladen', 'Rollladen: Jalousietaster und Motoranschluss', { anzahl: x.rollladen, hoehe: `Taster ${HOEHEN.schalter} cm, Anschluss am Kasten`, stromkreis: sk(`${x.id}:licht`), leitung: 'NYM-J 5x1,5' });
    for (let i = 1; i <= x.herd; i++) add(`herd${i}`, 'Herdanschlussdose', { hoehe: `ca. ${HOEHEN.herd} cm, nach Küchenplan`, stromkreis: sk(`${x.id}:herd${i}`), leitung: 'NYM-J 5x2,5' });
    for (let i = 1; i <= x.geraete; i++) {
      const k = kreise.get(`${x.id}:g${i}`);
      const name = k ? k.bezeichnung.replace(new RegExp(`^${x.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*`), '') : `Gerät ${i}`;
      add(`g${i}`, `Gerätesteckdose ${name}`, { hoehe: KUECHE.test(x.name) ? 'nach Küchenplan' : `${HOEHEN.steckdose} cm`, stromkreis: sk(`${x.id}:g${i}`), leitung: 'NYM-J 3x2,5' });
    }
    add('daten', 'Datendosen', { anzahl: x.daten, hoehe: `${HOEHEN.daten} cm`, leitung: 'Cat. 7 Verlegekabel' });
    return {
      id: x.id, name: x.name, geschoss: (GESCHOSSE.find(([g]) => g === x.geschoss) || [0, ''])[1], verteiler: ortName(x.verteilerId),
      punkte, erledigt: punkte.filter((p) => p.erledigt).length,
    };
  }).filter((r) => r.punkte.length);
  const alle = raeume.flatMap((r) => r.punkte);
  return { raeume, gesamt: alle.length, erledigt: alle.filter((p) => p.erledigt).length };
}

/** Haken setzen oder entfernen. */
export function hakeRaumbuch(projekt, punktId, an, jetzt = new Date()) {
  const rb = projekt.raumbuch || {};
  const erledigt = { ...(rb.erledigt || {}) };
  if (an) erledigt[punktId] = jetzt.toISOString().slice(0, 10); else delete erledigt[punktId];
  return { ...projekt, raumbuch: { ...rb, erledigt } };
}

/** Kurzform für die Mitarbeiter-App (Baustellen-Dokument). */
export function raumbuchFuerBaustelle(projekt) {
  try {
    return raumbuch(projekt).raeume.map((r) => ({
      id: r.id, name: r.name, geschoss: r.geschoss, verteiler: r.verteiler,
      punkte: r.punkte.map((p) => ({ id: p.id, text: `${p.anzahl > 1 ? `${p.anzahl} × ` : ''}${p.text}`, details: [p.hoehe, p.stromkreis, p.leitung, p.hinweis].filter(Boolean).join(' · ').slice(0, 300), erledigt: p.erledigt })),
    }));
  } catch { return []; }
}
