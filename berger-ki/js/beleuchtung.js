// Berger KI Software - Beleuchtungsplanung (Lux-Rechner) nach dem
// Wirkungsgradverfahren: n = E · A / (Φ · η · WF). η aus dem Raumindex k,
// Sollwerte je Raumart (Richtwerte in Anlehnung an DIN EN 12464-1 / ASR A3.4).
// Reine Logik (tests/beleuchtung.test.mjs).
import { raumArt, RAUMARTEN } from './raumplanung.js';

/** Sollwert Beleuchtungsstärke in lx je Raumart (Wohnbereich: Empfehlung). */
export const LUX = { wohnen: 200, essen: 200, kueche: 300, schlafen: 150, kind: 300, arbeiten: 500, bad: 200, wc: 100, flur: 100, hwr: 200, keller: 100, garage: 75, aussen: 50 };
export const NUTZEBENE = { arbeiten: 0.75, kueche: 0.85, kind: 0.75, essen: 0.75 };

/** Raumwirkungsgrad × Leuchtenbetriebswirkungsgrad für LED-Direktleuchten, helle Reflexion. */
const ETA = [[0.6, 0.42], [0.8, 0.5], [1, 0.56], [1.25, 0.62], [1.5, 0.66], [2, 0.72], [2.5, 0.76], [3, 0.8], [4, 0.85], [5, 0.88]];
export function eta(k) {
  if (k <= ETA[0][0]) return ETA[0][1];
  for (let i = 1; i < ETA.length; i++) {
    const [k1, e1] = ETA[i - 1];
    const [k2, e2] = ETA[i];
    if (k <= k2) return Math.round((e1 + ((e2 - e1) * (k - k1)) / (k2 - k1)) * 1000) / 1000;
  }
  return ETA[ETA.length - 1][1];
}

/** Raster mit n Leuchten, Seitenverhältnis möglichst wie der Raum. */
export function raster(n, a, b) {
  if (n <= 0) return { reihen: 0, spalten: 0, abstandA: 0, abstandB: 0 };
  let best = null;
  for (let r = 1; r <= n; r++) {
    const s = Math.ceil(n / r);
    const fehl = Math.abs(Math.log((a / s) / (b / r))) + (r * s - n) * 0.4;
    if (!best || fehl < best.fehl) best = { reihen: r, spalten: s, fehl };
  }
  const { reihen, spalten } = best;
  return { reihen, spalten, anzahl: reihen * spalten, abstandA: Math.round((a / spalten) * 100) / 100, abstandB: Math.round((b / reihen) * 100) / 100, randA: Math.round((a / spalten / 2) * 100) / 100, randB: Math.round((b / reihen / 2) * 100) / 100 };
}

export const LEUCHTE_STANDARD = { name: 'LED-Downlight', lumen: 1000, watt: 9 };

/**
 * Ein Raum: { name, laenge, breite, hoehe, lux?, lumen, watt, wf } →
 * { e, a, k, eta, n (gerundet, Raster), erreicht, wattGesamt, wProM2 }.
 */
export function beleuchtungRaum({ name = '', laenge, breite, hoehe = 2.5, lux, lumen = LEUCHTE_STANDARD.lumen, watt = LEUCHTE_STANDARD.watt, wf = 0.8, nutzebene } = {}) {
  const a = Number(laenge) || 0;
  const b = Number(breite) || 0;
  if (!(a > 0 && b > 0)) return { name, fehlt: 'Länge und Breite fehlen' };
  const art = raumArt(name);
  const e = Number(lux) || LUX[art];
  const ne = nutzebene ?? NUTZEBENE[art] ?? 0;
  const hn = Math.max(0.5, (Number(hoehe) || 2.5) - ne);
  const k = Math.round(((a * b) / (hn * (a + b))) * 100) / 100;
  const h = eta(k);
  const flaeche = a * b;
  const roh = (e * flaeche) / (lumen * h * wf);
  const r = raster(Math.max(1, Math.ceil(roh - 0.05)), Math.max(a, b), Math.min(a, b));
  const erreicht = Math.round((r.anzahl * lumen * h * wf) / flaeche);
  return {
    name, art, artName: RAUMARTEN[art].name, laenge: a, breite: b, flaeche: Math.round(flaeche * 10) / 10, e, k, eta: h, wf,
    roh: Math.round(roh * 10) / 10, n: r.anzahl, raster: r, erreicht, lumen, watt,
    wattGesamt: Math.round(r.anzahl * watt * 10) / 10, wProM2: Math.round(((r.anzahl * watt) / flaeche) * 10) / 10,
  };
}

/** Alle Räume aus dem Leitungsbedarf mit eigenen Vorgaben je Raum (st.raeume[id]). */
export function beleuchtungsplan(lbEingabe = {}, st = {}) {
  const leuchte = { ...LEUCHTE_STANDARD, ...(st.leuchte || {}) };
  const hoehe = Number(String(lbEingabe.raumhoehe ?? 2.5).replace(',', '.')) || 2.5;
  const raeume = (lbEingabe.raeume || []).map((x) => {
    const v = (st.raeume || {})[x.id] || {};
    const z = (s) => Number(String(s ?? '').replace(',', '.')) || 0;
    return { id: x.id, ...beleuchtungRaum({ name: x.name, laenge: z(x.laenge), breite: z(x.breite), hoehe: z(x.hoehe) || hoehe, lux: z(v.lux) || undefined, lumen: z(v.lumen) || leuchte.lumen, watt: z(v.watt) || leuchte.watt, wf: z(st.wf) || 0.8 }), lichtIst: z(x.licht), aus: !!v.aus };
  });
  const aktiv = raeume.filter((r) => !r.fehlt && !r.aus);
  return { leuchte, raeume, summe: aktiv.reduce((n, r) => n + r.n, 0), watt: Math.round(aktiv.reduce((n, r) => n + r.wattGesamt, 0) * 10) / 10 };
}

/** Lichtauslässe im Leitungsbedarf auf die geplanten Leuchten setzen. */
export function beleuchtungInLb(lbEingabe, plan) {
  const neu = structuredClone(lbEingabe);
  let n = 0;
  for (const r of plan.raeume) {
    if (r.fehlt || r.aus) continue;
    const x = (neu.raeume || []).find((y) => y.id === r.id);
    if (x && Number(x.licht) !== r.n) { x.licht = r.n; n += 1; }
  }
  return { eingabe: neu, geaendert: n };
}

export function mitBlPositionen(positionen = [], plan, { preis = 0, id = (i) => `bl${i}` } = {}) {
  const rest = positionen.filter((p) => !p.blAus);
  if (!plan.summe) return rest;
  const l = plan.leuchte;
  const neu = [{ id: id(0), art: 'material', bezeichnung: `${l.name} ${l.lumen} lm, ${String(l.watt).replace('.', ',')} W`, beschreibung: plan.raeume.filter((r) => !r.fehlt && !r.aus).map((r) => `${r.name} ${r.n}`).join(', '), einheit: 'Stk.', menge: plan.summe, einzelpreis: Number(preis) || 0, blAus: true }];
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...neu] : [...rest.slice(0, nl), ...neu, ...rest.slice(nl)];
}
