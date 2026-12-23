// Berger KI Software - Verteiler- und Zählerschrankplaner: aus dem
// Leitungsbedarf (leitungsbedarf.js) die Stromkreise ableiten, je Standort
// (Zählerschrank-Verteilerfeld, Unterverteiler) FI-Gruppen, Leitungsschutz-
// schalter, Außenleiter und Reihen mit Teilungseinheiten (TE) planen und
// Zeichnungen (Ansicht, Übersichtsschaltplan) als einfache Formen liefern,
// die die App als SVG und pdf.js direkt zeichnen.
// Planungshilfe – ersetzt keine Planung nach DIN VDE 0100, VDE-AR-N 4100
// und den TAB des Netzbetreibers. Reine Logik (tests/verteilerplaner.test.mjs).
import { leitungsbedarf, lbEingabe, mindestQuerschnitt } from './leitungsbedarf.js';

export const OPTIONEN = {
  maxJeFi: 6, // Stromkreise je FI
  minFi: 2, // mindestens zwei FI je Verteiler (Verfügbarkeit)
  fiLs: false, // FI/LS-Schalter je Stromkreis statt FI-Gruppen
  fiTyp: 'A',
  wallboxDc: true, // Wallbox mit integrierter DC-Fehlerstromerkennung → FI Typ A, sonst Typ B
  spd: true, // Überspannungsschutz
  teReihe: 12,
  reserve: 20, // % freie TE
  zaehler: 1, // Zählerplätze
  wallboxZaehler: false, // eigener Zählerplatz für die Wallbox (§ 14a EnWG, Modul 2)
  rfz: true, // Raum für Zusatzanwendungen
  lichtIn: 16,
};

const TE = { ls1: 1, ls3: 3, fi: 4, fils1: 2, fils3: 4, spd12: 4, spd2: 4, hs: 3 };
const GERAETE_NAMEN = [
  [/küche/i, ['Geschirrspüler', 'Backofen', 'Kühlschrank', 'Mikrowelle']],
  [/hauswirt|wasch|hwr/i, ['Waschmaschine', 'Trockner', 'Gefrierschrank']],
  [/bad/i, ['Handtuchheizkörper', 'Lüfter']],
  [/keller/i, ['Heizung', 'Gefrierschrank']],
  [/garage|carport/i, ['Garagentor', 'Werkbank']],
];
const kurz = (s, n) => (String(s).length > n ? `${String(s).slice(0, n - 1)}…` : String(s));
const q = (x) => String(x).replace('.', ',');

export function planOptionen(o = {}) {
  const z = (v, d, min, max) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && v !== '' && v !== null && v !== undefined ? Math.min(max, Math.max(min, n)) : d; };
  return {
    maxJeFi: Math.round(z(o.maxJeFi, OPTIONEN.maxJeFi, 2, 12)),
    minFi: Math.round(z(o.minFi, OPTIONEN.minFi, 1, 4)),
    fiLs: !!o.fiLs,
    fiTyp: ['A', 'F', 'B'].includes(o.fiTyp) ? o.fiTyp : 'A',
    wallboxDc: o.wallboxDc === undefined ? OPTIONEN.wallboxDc : !!o.wallboxDc,
    spd: o.spd === undefined ? OPTIONEN.spd : !!o.spd,
    teReihe: [12, 14, 18, 24].includes(Number(o.teReihe)) ? Number(o.teReihe) : 12,
    reserve: z(o.reserve, OPTIONEN.reserve, 0, 100),
    zaehler: Math.round(z(o.zaehler, OPTIONEN.zaehler, 1, 6)),
    wallboxZaehler: !!o.wallboxZaehler,
    rfz: o.rfz === undefined ? OPTIONEN.rfz : !!o.rfz,
    lichtIn: Number(o.lichtIn) === 10 ? 10 : Number(o.lichtIn) === 16 ? 16 : null, // null = aus dem Leitungsbedarf
  };
}

/** Stromkreise aus dem Leitungsbedarf; `ort` ist '' (Zählerschrank) oder die Verteiler-ID. */
export function stromkreiseAus(eingabe, { namen = {}, lichtIn = null } = {}) {
  const e = lbEingabe(eingabe);
  const lb = leitungsbedarf(e);
  const kreise = [];
  const add = (k) => kreise.push({ ...k, bezeichnung: String(namen[k.id] || k.bezeichnung).slice(0, 40) });
  const sQ = e.steckdosenQ === '2.5' ? '2,5' : '1,5';
  for (const x of e.raeume) {
    const ort = x.verteilerId || '';
    const kL = x.licht || x.schalter || x.rollladen;
    if (kL) add({ id: `${x.id}:licht`, ort, raum: x.name, art: 'licht', bezeichnung: `${x.name} Licht${x.rollladen ? '/Rollläden' : ''}`, pole: 1, in: lichtIn || e.lichtIn, leitung: `NYM-J 3x${q(x.lichtQ || '1.5')}`, fi: true });
    const kS = x.steckdosen ? Math.ceil(x.steckdosen / e.maxSteckdosen) : 0;
    for (let i = 1; i <= kS; i++) add({ id: `${x.id}:sd${i}`, ort, raum: x.name, art: 'steckdosen', bezeichnung: `${x.name} Steckdosen${kS > 1 ? ` ${i}` : ''}`, pole: 1, in: 16, leitung: `NYM-J 3x${x.sdQ ? q(x.sdQ) : sQ}`, fi: true });
    for (let i = 1; i <= x.herd; i++) add({ id: `${x.id}:herd${i}`, ort, raum: x.name, art: 'herd', bezeichnung: `${x.name} Herd${x.herd > 1 ? ` ${i}` : ''}`, pole: 3, in: 16, leitung: 'NYM-J 5x2,5', fi: true });
    const nm = (GERAETE_NAMEN.find(([re]) => re.test(x.name)) || [null, []])[1];
    for (let i = 1; i <= x.geraete; i++) add({ id: `${x.id}:g${i}`, ort, raum: x.name, art: 'geraet', bezeichnung: `${x.name} ${nm[i - 1] || `Gerät ${i}`}`, pole: 1, in: 16, leitung: 'NYM-J 3x2,5', fi: true });
  }
  for (const w of e.wallboxen) {
    const s = lb.strecken.find((x) => x.name.endsWith(`→ ${w.name} (${w.leistung} kW)`));
    add({ id: `wb:${w.id}`, ort: w.von || '', raum: w.name, art: 'wallbox', bezeichnung: `${w.name} Wallbox ${w.leistung} kW`, pole: 3, in: w.leistung === 22 ? 32 : 16, leitung: s?.key || 'NYM-J 5x2,5', fi: true, eigenerFi: true });
  }
  for (const v of e.verteiler) {
    const s = lb.strecken.find((x) => x.name === `Zählerschrank → ${v.name}`);
    add({ id: `uv:${v.id}`, ort: '', raum: v.name, art: 'uv', bezeichnung: `Zuleitung ${v.name}`, pole: 3, in: v.absicherung, leitung: s?.key || `NYM-J 5x${q(mindestQuerschnitt(v.absicherung))}`, fi: false });
  }
  return { kreise, eingabe: e, lb };
}

/** FI-Gruppen: Licht und Steckdosen eines Raums möglichst auf verschiedene FI, gleichmäßig verteilt. */
export function fiGruppen(kreise, { maxJeFi = 6, minFi = 2 } = {}) {
  const normal = kreise.filter((k) => k.fi && !k.eigenerFi);
  if (!normal.length) return [];
  const anzahl = Math.max(normal.length >= 2 ? Math.min(minFi, normal.length) : 1, Math.ceil(normal.length / maxJeFi));
  const gruppen = Array.from({ length: anzahl }, () => []);
  const rang = { licht: 0, steckdosen: 1, herd: 2, geraet: 3 };
  const sortiert = [...normal].sort((a, b) => (rang[a.art] ?? 9) - (rang[b.art] ?? 9));
  for (const k of sortiert) {
    let best = 0;
    let bestWert = Infinity;
    gruppen.forEach((g, i) => {
      const gleicherRaum = g.some((x) => x.raum === k.raum && x.art !== k.art) ? 5 : 0;
      const wert = g.length + gleicherRaum + (g.length >= maxJeFi ? 100 : 0);
      if (wert < bestWert) { bestWert = wert; best = i; }
    });
    gruppen[best].push(k);
  }
  // innerhalb der Gruppe in der Reihenfolge der Eingabe
  const pos = new Map(kreise.map((k, i) => [k.id, i]));
  return gruppen.filter((g) => g.length).map((g) => g.sort((a, b) => pos.get(a.id) - pos.get(b.id)));
}

/**
 * Plan je Standort: Geräte mit Kennzeichen, Außenleiter, Reihen.
 * Rückgabe { orte:[{id,name,art:'zs'|'uv', zuleitung, geraete:[], reihen:[[slot]], teBelegt, teGesamt, kreise:[]}], zaehlerschrank, material, hinweise }
 */
export function verteilerPlan(eingabe, optionen = {}, { namen = {} } = {}) {
  const o = planOptionen(optionen);
  const { kreise, eingabe: e, lb } = stromkreiseAus(eingabe, { namen, lichtIn: o.lichtIn });
  if (!kreise.length) throw new Error('Im Leitungsbedarf sind noch keine Stromkreise (Räume, Wallbox, Unterverteiler) eingetragen.');
  const hinweise = [];
  const orte = [{ id: '', name: 'Zählerschrank', art: 'zs' }, ...e.verteiler.map((v) => ({ id: v.id, name: v.name, art: 'uv', absicherung: v.absicherung }))];
  const plan = orte.map((ort) => {
    const hier = kreise.filter((k) => k.ort === ort.id);
    const geraete = [];
    let nrLs = 0;
    let nrQ = 0;
    let phase = 0;
    const ls = (k, fiKennz, fiTyp = '') => {
      nrLs += 1;
      const p = k.pole === 3 ? 'L1-L3' : `L${(phase++ % 3) + 1}`;
      return { typ: o.fiLs && k.fi && !k.eigenerFi ? (k.pole === 3 ? 'fils3' : 'fils1') : k.pole === 3 ? 'ls3' : 'ls1', kennz: `-F${nrLs}`, nr: nrLs, kreis: k, phase: p, text: `${k.art === 'uv' ? 'C' : 'B'}${k.in}`, fi: fiKennz, fiTyp };
    };
    if (ort.art === 'uv') { geraete.push({ typ: 'hs', kennz: '-Q0', text: `${Math.max(63, ort.absicherung)} A`, gruppe: 'kopf' }); }
    if (o.spd) {
      const strecke = lb.strecken.find((s) => s.name === `Zählerschrank → ${ort.name}`);
      if (ort.art === 'zs') geraete.push({ typ: 'spd12', kennz: '-F0', text: 'Typ 1+2', gruppe: 'kopf' });
      else if (!strecke || strecke.meter > 10) geraete.push({ typ: 'spd2', kennz: '-F0', text: 'Typ 2', gruppe: 'kopf' });
    }
    const fiNamen = [];
    if (o.fiLs) {
      for (const k of hier.filter((x) => x.fi && !x.eigenerFi)) geraete.push({ ...ls(k, '', o.fiTyp), gruppe: 'fils' });
    } else {
      fiGruppen(hier, o).forEach((g, i) => {
        nrQ += 1;
        const kennz = `-Q${nrQ}`;
        fiNamen.push(kennz);
        geraete.push({ typ: 'fi', kennz, text: `40 A 30 mA Typ ${o.fiTyp}`, gruppe: `fi${i}`, fiTyp: o.fiTyp, kopfDerGruppe: true });
        for (const k of g) geraete.push({ ...ls(k, kennz, o.fiTyp), gruppe: `fi${i}` });
      });
    }
    hier.filter((k) => k.eigenerFi).forEach((k, i) => {
      nrQ += 1;
      const kennz = `-Q${nrQ}`;
      const typ = o.wallboxDc ? 'A' : 'B';
      geraete.push({ typ: 'fi', kennz, text: `40 A 30 mA Typ ${typ}`, gruppe: `wb${i}`, fiTyp: typ, kopfDerGruppe: true });
      geraete.push({ ...ls(k, kennz, typ), gruppe: `wb${i}` });
    });
    for (const k of hier.filter((x) => !x.fi)) geraete.push({ ...ls(k, ''), gruppe: 'ohne' });
    for (const g of geraete) g.te = TE[g.typ];
    const reihen = reihenPlan(geraete, o);
    const teBelegt = geraete.reduce((n, g) => n + g.te, 0);
    return {
      ...ort, geraete, reihen, teBelegt, teGesamt: reihen.length * o.teReihe,
      kreise: geraete.filter((g) => g.kreis).map((g) => ({ nr: g.nr, kennz: g.kennz, bezeichnung: g.kreis.bezeichnung, id: g.kreis.id, schutz: g.text, pole: g.kreis.pole, phase: g.phase, fi: g.fi || (g.typ.startsWith('fils') ? 'FI/LS' : ''), fiTyp: g.fiTyp || '', leitung: g.kreis.leitung, art: g.kreis.art })),
      zuleitung: ort.art === 'zs' ? (lb.strecken.find((s) => s.name.startsWith('Hausanschluss'))?.key || 'Hauptleitung') : (lb.strecken.find((s) => s.name === `Zählerschrank → ${ort.name}`)?.key || kreise.find((k) => k.id === `uv:${ort.id}`)?.leitung || ''),
    };
  }).filter((x) => x.art === 'zs' || x.geraete.length);

  const zs = plan.find((x) => x.art === 'zs');
  const wb = e.wallboxen.length;
  const zaehler = o.zaehler + (o.wallboxZaehler && wb ? 1 : 0);
  const felder = [...Array.from({ length: zaehler }, (_, i) => ({ art: 'zaehler', titel: zaehler > 1 ? (o.wallboxZaehler && wb && i === zaehler - 1 ? 'Zählerplatz Wallbox' : `Zählerplatz ${i + 1}`) : 'Zählerplatz' })),
    { art: 'verteiler', titel: 'Verteilerfeld', reihen: zs.reihen.length }, ...(o.rfz ? [{ art: 'rfz', titel: 'Raum für Zusatzanwendungen' }] : [])];
  const zaehlerschrank = { felder, zaehler, haupt: e.zaehlerschrank.hakAbsicherung, text: `Zählerschrank ${felder.length}-feldrig: ${zaehler} Zählerplatz${zaehler > 1 ? 'plätze' : ''}, Verteilerfeld ${zs.reihen.length}-reihig${o.rfz ? ', Raum für Zusatzanwendungen' : ''}` };
  if (wb) hinweise.push('Wallbox: eigener FI je Ladepunkt (DIN VDE 0100-722); bei > 4,2 kW steuerbare Verbrauchseinrichtung nach § 14a EnWG – Steuerbox im Raum für Zusatzanwendungen vorsehen, beim Netzbetreiber anmelden.');
  if (o.spd) hinweise.push('Überspannungsschutz nach DIN VDE 0100-443/-534: Typ 1+2 im Zählerschrank (Hauptstromversorgung nach TAB), Typ 2 in Unterverteilern mit mehr als 10 m Leitungslänge.');
  if (plan.some((x) => x.geraete.some((g) => g.typ === 'fi') && x.geraete.filter((g) => g.typ === 'fi').length < 2 && x.kreise.length > 1)) hinweise.push('Nur ein FI in einem Verteiler: für bessere Verfügbarkeit auf zwei FI verteilen.');
  for (const x of plan) {
    const drei = x.kreise.filter((k) => k.phase !== 'L1-L3');
    const last = ['L1', 'L2', 'L3'].map((p) => drei.filter((k) => k.phase === p).length);
    x.aussenleiter = last;
  }
  return { optionen: o, orte: plan, zaehlerschrank, material: materialListe(plan, zaehlerschrank, o), hinweise };
}

/** Geräte auf Reihen verteilen: Gruppen möglichst nicht trennen; Reserve am Ende. */
export function reihenPlan(geraete, o) {
  const reihen = [[]];
  let frei = o.teReihe;
  const gruppen = [];
  for (const g of geraete) {
    const letzte = gruppen.at(-1);
    if (letzte && letzte.name === g.gruppe && g.gruppe !== 'fils' && g.gruppe !== 'ohne') letzte.geraete.push(g);
    else gruppen.push({ name: g.gruppe, geraete: [g] });
  }
  for (const gr of gruppen) {
    const breite = gr.geraete.reduce((n, g) => n + g.te, 0);
    if (breite > frei && breite <= o.teReihe && frei < o.teReihe) { reihen.push([]); frei = o.teReihe; }
    for (const g of gr.geraete) {
      if (g.te > frei) { reihen.push([]); frei = o.teReihe; }
      reihen.at(-1).push(g);
      frei -= g.te;
    }
  }
  const belegt = geraete.reduce((n, g) => n + g.te, 0);
  const noetig = Math.max(reihen.length, Math.ceil((belegt * (1 + o.reserve / 100)) / o.teReihe));
  while (reihen.length < noetig) reihen.push([]);
  return reihen.map((r) => {
    const rest = o.teReihe - r.reduce((n, g) => n + g.te, 0);
    return rest > 0 ? [...r, { typ: 'frei', te: rest }] : r;
  });
}

const ARTIKEL = {
  ls1: (g) => `Leitungsschutzschalter ${g.text} 1-polig`,
  ls3: (g) => `Leitungsschutzschalter ${g.text} 3-polig`,
  fils1: (g) => `FI/LS-Schalter ${g.text} 30 mA Typ ${g.fiTyp || 'A'} 1+N`,
  fils3: (g) => `FI/LS-Schalter ${g.text} 30 mA Typ ${g.fiTyp || 'A'} 3+N`,
  fi: (g) => `FI-Schutzschalter 40 A 30 mA Typ ${g.fiTyp} 4-polig`,
  spd12: () => 'Überspannungsschutz Typ 1+2 (Kombiableiter) 3+NPE',
  spd2: () => 'Überspannungsschutz Typ 2 3+NPE',
  hs: (g) => `Hauptschalter ${g.text} 3-polig`,
};

/** Stückliste: Geräte, SLS je Zählerplatz, Zählerschrank, Kleinverteiler, Phasenschienen. */
export function materialListe(plan, zaehlerschrank, o) {
  const m = new Map();
  const add = (bez, n = 1, einheit = 'Stk.') => m.set(bez, { bezeichnung: bez, einheit, menge: (m.get(bez)?.menge || 0) + n });
  add(zaehlerschrank.text);
  add(`SLS-Schalter E ${zaehlerschrank.haupt} A 3-polig`, zaehlerschrank.zaehler);
  for (const ort of plan) {
    if (ort.art === 'uv') add(`Kleinverteiler ${ort.reihen.length}-reihig ${o.teReihe} TE je Reihe`);
    for (const g of ort.geraete) add(ARTIKEL[g.typ]({ ...g, fiTyp: g.fiTyp || o.fiTyp }));
    add('Phasenschiene 3-polig', ort.reihen.filter((r) => r.some((g) => g.typ !== 'frei')).length);
    add('N- und PE-Klemmen (Satz)', 1);
  }
  return [...m.values()];
}

// ---------------------------------------------------------------------------
// Zeichnungen als Formen: {t:'rect'|'line'|'text', …}; Einheit = Pixel/Punkt
// ---------------------------------------------------------------------------
const FARBE = { fi: '#dbeafe', fils1: '#dbeafe', fils3: '#dbeafe', spd12: '#fde68a', spd2: '#fde68a', hs: '#fecaca', ls1: '#ffffff', ls3: '#ffffff', frei: '#f3f4f6' };
const B = 18; // Breite einer TE

/** Ansicht einer Reihe von Geräten ab (x, y). */
function reiheFormen(reihe, x, y, f) {
  let cx = x;
  f.push({ t: 'rect', x: x - 4, y: y + 22, w: reihe.reduce((n, g) => n + g.te, 0) * B + 8, h: 8, fill: '#9ca3af', stroke: 'none' }); // Hutschiene
  for (const g of reihe) {
    const w = g.te * B;
    if (g.typ === 'frei') {
      f.push({ t: 'rect', x: cx + 1, y: y + 4, w: w - 2, h: 44, fill: FARBE.frei, stroke: '#d1d5db', dash: true, r: 2 });
      if (w >= 36) f.push({ t: 'text', x: cx + w / 2, y: y + 30, s: 6.5, text: 'Reserve', anchor: 'middle', color: '#9ca3af' });
    } else {
      f.push({ t: 'rect', x: cx + 0.5, y, w: w - 1, h: 52, fill: FARBE[g.typ], stroke: '#374151', r: 2 });
      f.push({ t: 'rect', x: cx + w / 2 - 3, y: y + 20, w: 6, h: 11, fill: g.typ === 'hs' ? '#dc2626' : '#1f2937', stroke: 'none', r: 1 }); // Schaltknebel
      f.push({ t: 'text', x: cx + w / 2, y: y + 9, s: 6, text: g.kennz, anchor: 'middle', bold: true });
      f.push({ t: 'text', x: cx + w / 2, y: y + 46, s: g.te === 1 ? 5.5 : 6, text: g.typ === 'fi' ? `FI ${g.fiTyp}` : g.typ === 'hs' ? 'HS' : g.typ.startsWith('spd') ? 'SPD' : g.text, anchor: 'middle' });
      // Beschriftungsstreifen
      const label = g.kreis ? g.kreis.bezeichnung : g.typ === 'fi' ? `FI ${g.text.replace('40 A ', '')}` : g.typ === 'hs' ? 'Hauptschalter' : g.typ.startsWith('spd') ? `Überspannung ${g.text}` : '';
      if (label) f.push({ t: 'text', x: cx + w / 2 + 2, y: y + 58, s: 5.5, text: kurz(label, 22), rot: -90, anchor: 'end', color: '#374151' });
    }
    cx += w;
  }
}

/** Ansicht eines Unterverteilers oder des Verteilerfelds. */
export function verteilerAnsicht(ort, o) {
  const f = [];
  const breite = o.teReihe * B;
  const zeile = 128;
  const W = breite + 40;
  const H = 34 + ort.reihen.length * zeile + 10;
  f.push({ t: 'rect', x: 2, y: 2, w: W - 4, h: H - 4, fill: '#f9fafb', stroke: '#6b7280', r: 6 });
  f.push({ t: 'text', x: 14, y: 20, s: 10, text: `${ort.name}${ort.art === 'zs' ? ' – Verteilerfeld' : ''}`, bold: true });
  f.push({ t: 'text', x: W - 14, y: 20, s: 7, text: `${ort.teBelegt} von ${ort.teGesamt} TE belegt`, anchor: 'end', color: '#6b7280' });
  ort.reihen.forEach((r, i) => reiheFormen(r, 20, 34 + i * zeile, f));
  return { w: W, h: H, formen: f };
}

/** Zählerschrank nach VDE-AR-N 4100 (vereinfacht): Felder nebeneinander. */
export function zaehlerschrankAnsicht(zs, ort, o) {
  const f = [];
  const fw = o.teReihe * B + 30;
  const zeile = 128;
  const vh = 30 + Math.max(ort.reihen.length, 3) * zeile;
  const H = vh + 70;
  const W = zs.felder.length * fw + 16;
  f.push({ t: 'rect', x: 2, y: 2, w: W - 4, h: H - 4, fill: '#f3f4f6', stroke: '#374151', r: 6 });
  f.push({ t: 'text', x: 12, y: 18, s: 10, text: zs.text, bold: true });
  zs.felder.forEach((fe, i) => {
    const x = 8 + i * fw;
    const y = 28;
    f.push({ t: 'rect', x, y, w: fw - 6, h: H - 36, fill: '#ffffff', stroke: '#9ca3af', r: 4 });
    f.push({ t: 'text', x: x + (fw - 6) / 2, y: y + 13, s: 8, text: fe.titel, anchor: 'middle', bold: true });
    if (fe.art === 'zaehler') {
      const h = H - 36;
      f.push({ t: 'rect', x: x + 8, y: y + 22, w: fw - 22, h: h * 0.18, fill: '#f9fafb', stroke: '#d1d5db', dash: true, r: 3 });
      f.push({ t: 'text', x: x + 14, y: y + 34, s: 6.5, text: 'Oberer Anschlussraum', color: '#6b7280' });
      f.push({ t: 'rect', x: x + (fw - 6) / 2 - 2 * B, y: y + 40, w: 4 * B, h: 34, fill: '#fecaca', stroke: '#374151', r: 2 });
      f.push({ t: 'text', x: x + (fw - 6) / 2, y: y + 60, s: 7, text: `SLS E ${zs.haupt} A`, anchor: 'middle', bold: true });
      const my = y + 30 + h * 0.2;
      f.push({ t: 'rect', x: x + 8, y: my, w: fw - 22, h: h * 0.45, fill: '#f9fafb', stroke: '#d1d5db', r: 3 });
      f.push({ t: 'rect', x: x + (fw - 6) / 2 - 38, y: my + h * 0.08, w: 76, h: h * 0.27, fill: '#e5e7eb', stroke: '#374151', r: 4 });
      f.push({ t: 'text', x: x + (fw - 6) / 2, y: my + h * 0.2, s: 9, text: 'eHZ', anchor: 'middle', bold: true });
      f.push({ t: 'text', x: x + (fw - 6) / 2, y: my + h * 0.2 + 12, s: 6.5, text: 'Zähler', anchor: 'middle', color: '#6b7280' });
      f.push({ t: 'rect', x: x + 8, y: my + h * 0.47, w: fw - 22, h: h * 0.22, fill: '#f9fafb', stroke: '#d1d5db', dash: true, r: 3 });
      f.push({ t: 'text', x: x + 14, y: my + h * 0.47 + 12, s: 6.5, text: 'Unterer Anschlussraum (APZ)', color: '#6b7280' });
    } else if (fe.art === 'verteiler') {
      ort.reihen.forEach((r, j) => reiheFormen(r, x + 12, y + 26 + j * zeile, f));
      f.push({ t: 'text', x: x + (fw - 6) / 2, y: H - 14, s: 6.5, text: `${ort.teBelegt} von ${ort.teGesamt} TE belegt`, anchor: 'middle', color: '#6b7280' });
    } else {
      f.push({ t: 'text', x: x + (fw - 6) / 2, y: y + 60, s: 7, text: 'Smart-Meter-Gateway,', anchor: 'middle', color: '#6b7280' });
      f.push({ t: 'text', x: x + (fw - 6) / 2, y: y + 72, s: 7, text: 'Steuerbox § 14a EnWG,', anchor: 'middle', color: '#6b7280' });
      f.push({ t: 'text', x: x + (fw - 6) / 2, y: y + 84, s: 7, text: 'Router, Netzteil', anchor: 'middle', color: '#6b7280' });
    }
  });
  return { w: W, h: H, formen: f };
}

/** Übersichtsschaltplan (einpolig) eines Standorts. */
export function schaltplan(ort, o) {
  const f = [];
  const sp = 30; // Abstand der Abgänge
  const links = 70;
  const abg = ort.geraete.filter((g) => g.kreis);
  const W = Math.max(360, links + abg.length * sp + 40);
  const H = 430;
  const busY = 96;
  const fiY = 118;
  const subY = 176;
  const lsY = 192;
  const lsH = 30;
  const box = (x, y, w, h, fill = '#fff') => f.push({ t: 'rect', x, y, w, h, fill, stroke: '#111827', r: 1.5 });
  const linie = (x1, y1, x2, y2, w = 1) => f.push({ t: 'line', x1, y1, x2, y2, w });
  const txt = (x, y, text, s = 7, extra = {}) => f.push({ t: 'text', x, y, s, text, ...extra });
  txt(10, 16, `Übersichtsschaltplan ${ort.name}`, 10, { bold: true });
  txt(10, 30, `Einspeisung: ${ort.zuleitung}${ort.art === 'uv' ? ' vom Zählerschrank' : ' vom Hausanschluss über Zähler und SLS'}`, 7, { color: '#4b5563' });
  // Einspeisung, Hauptschalter
  linie(30, 36, 30, busY, 1.6);
  const hs = ort.geraete.find((g) => g.typ === 'hs');
  if (hs) { box(18, 48, 24, 24, '#fecaca'); txt(46, 58, `${hs.kennz} Hauptschalter`, 6.5); txt(46, 67, hs.text, 6.5); }
  else { box(18, 48, 24, 24, '#e5e7eb'); txt(46, 58, 'Zähler + SLS', 6.5); txt(46, 67, '(Zählerplatz)', 6.5); }
  linie(30, busY, W - 20, busY, 2);
  txt(W - 20, busY - 4, 'L1 L2 L3 N PE', 6, { anchor: 'end', color: '#6b7280' });
  // Überspannungsschutz links
  const spd = ort.geraete.find((g) => g.typ.startsWith('spd'));
  if (spd) {
    linie(50, busY, 50, busY + 22);
    box(40, busY + 22, 20, 24, '#fde68a');
    txt(50, busY + 37, 'SPD', 5.5, { anchor: 'middle', bold: true });
    linie(50, busY + 46, 50, busY + 62);
    linie(44, busY + 62, 56, busY + 62);
    linie(46, busY + 65, 54, busY + 65);
    txt(50, busY + 76, spd.kennz, 6, { anchor: 'middle' });
    txt(50, busY + 85, spd.text, 5.5, { anchor: 'middle' });
  }
  // Abgänge gruppiert
  let i = 0;
  const gruppen = [];
  for (const g of ort.geraete.filter((x) => x.kreis || x.typ === 'fi')) {
    if (g.typ === 'fi') gruppen.push({ fi: g, ls: [] });
    else if (g.fi) gruppen.at(-1).ls.push(g);
    else gruppen.push({ fi: null, ls: [g] });
  }
  for (const gr of gruppen) {
    const x0 = links + i * sp + sp / 2;
    const x1 = links + (i + gr.ls.length - 1) * sp + sp / 2;
    if (gr.fi) {
      const xm = (x0 + x1) / 2;
      linie(xm, busY, xm, fiY);
      box(xm - 13, fiY, 26, 34, '#dbeafe');
      txt(xm, fiY + 12, 'Δ', 9, { anchor: 'middle', bold: true });
      txt(xm, fiY + 22, `${gr.fi.fiTyp} 30mA`, 5, { anchor: 'middle' });
      txt(xm, fiY + 30, '40 A', 5, { anchor: 'middle' });
      txt(xm + 15, fiY + 10, gr.fi.kennz, 6, { bold: true });
      linie(xm, fiY + 34, xm, subY);
      linie(Math.min(x0, xm), subY, Math.max(x1, xm), subY, 1.4);
    }
    gr.ls.forEach((g, j) => {
      const x = links + (i + j) * sp + sp / 2;
      linie(x, gr.fi ? subY : busY, x, lsY);
      box(x - 9, lsY, 18, lsH, g.typ.startsWith('fils') ? '#dbeafe' : '#fff');
      linie(x - 6, lsY + lsH - 6, x + 6, lsY + 6); // Schaltzeichen vereinfacht
      txt(x, lsY - 3, g.kennz, 5.5, { anchor: 'middle', bold: true });
      txt(x, lsY + lsH + 9, g.text, 6, { anchor: 'middle' });
      txt(x, lsY + lsH + 18, g.phase, 5.5, { anchor: 'middle', color: '#6b7280' });
      linie(x, lsY + lsH, x, lsY + lsH + 2);
      linie(x, lsY + lsH + 22, x, lsY + lsH + 34);
      txt(x + 2.5, lsY + lsH + 38, g.kreis.leitung, 5.5, { rot: -90, anchor: 'end', color: '#4b5563' });
      txt(x + 2.5, lsY + lsH + 98, kurz(g.kreis.bezeichnung, 26), 6, { rot: -90, anchor: 'end' });
    });
    i += gr.ls.length;
  }
  txt(10, H - 8, 'Vereinfachte einpolige Darstellung. Planungshilfe – Ausführung nach DIN VDE 0100, VDE-AR-N 4100 und TAB des Netzbetreibers.', 6, { color: '#6b7280' });
  return { w: W, h: H, formen: f };
}

const escXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Formen → SVG-Text (für die App). */
export function alsSvg({ w, h, formen }, { titel = '', massstab = 1 } = {}) {
  const teile = formen.map((x) => {
    if (x.t === 'rect') return `<rect x="${x.x}" y="${x.y}" width="${x.w}" height="${x.h}" rx="${x.r || 0}" fill="${x.fill || 'none'}" stroke="${x.stroke || '#000'}" stroke-width="0.8"${x.dash ? ' stroke-dasharray="3 2"' : ''}/>`;
    if (x.t === 'line') return `<line x1="${x.x1}" y1="${x.y1}" x2="${x.x2}" y2="${x.y2}" stroke="#111827" stroke-width="${x.w || 1}"/>`;
    const rot = x.rot ? ` transform="rotate(${x.rot} ${x.x} ${x.y})"` : '';
    return `<text x="${x.x}" y="${x.y}" font-size="${x.s}" text-anchor="${x.anchor || 'start'}"${x.bold ? ' font-weight="700"' : ''} fill="${x.color || '#111827'}"${rot}>${escXml(x.text)}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${Math.round(w * massstab)}" height="${Math.round(h * massstab)}" font-family="Helvetica, Arial, sans-serif" role="img" aria-label="${escXml(titel)}">${teile.join('')}</svg>`;
}

/** Stromkreise eines Standorts im Format des Prüfprotokolls (pruefung.js). */
export function alsPruefStromkreise(ort) {
  return ort.kreise.map((k) => {
    const m = String(k.leitung).match(/^(\S+)\s+(\d+)x([\d,]+)/);
    return {
      nr: String(k.nr), bezeichnung: k.bezeichnung, leitung: m ? m[1] : 'NYM-J', adern: m ? m[2] : '3', querschnitt: m ? m[3] : '1,5',
      schutz: k.art === 'uv' ? 'C' : 'B', in: String(String(k.schutz).replace(/^[BC]/, '')), rcd: k.fi ? '30' : '', rcdTyp: k.fi ? (k.fiTyp || 'A') : '',
    };
  });
}

const norm = (s) => String(s || '').toLowerCase().replace(/[\s-]+/g, '').replace(/,/g, '.');

/** Preis je Stück: zuletzt verwendete Preise (betrieb.verteilerPreise), sonst eigene Preisliste mit gleicher Bezeichnung. */
export function artikelPreis(bez, { gespeichert = {}, preise = [] } = {}) {
  if (Number(gespeichert[bez]) > 0) return Number(gespeichert[bez]);
  const k = norm(bez);
  const t = preise.find((p) => Number(p.preis) > 0 && norm(p.bezeichnung) === k);
  return t ? Number(t.preis) : 0;
}

/** Angebotspositionen aus der Stückliste (frühere ersetzen, vor einem Nachlass). */
export function mitVpPositionen(positionen = [], material = [], { preise = {}, id = (i) => `vp${i}` } = {}) {
  const neu = material.map((x, i) => ({ id: id(i), art: 'material', bezeichnung: x.bezeichnung, beschreibung: 'Verteilerplanung', einheit: x.einheit, menge: x.menge, einzelpreis: Number(preise[x.bezeichnung]) || 0, quelle: 'Verteilerplaner', vpAus: true }));
  const rest = positionen.filter((p) => !p.vpAus);
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...neu] : [...rest.slice(0, nl), ...neu, ...rest.slice(nl)];
}
