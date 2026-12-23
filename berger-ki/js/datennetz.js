// Berger KI Software - Datennetz-Planer aus den Datendosen des Leitungsbedarfs:
// Ports je Dose, Patchfelder, Switch, Netzwerkschrank in Höheneinheiten,
// Patchkabel, Portplan (Dose ↔ Patchfeld-Port) und Stückliste.
// Reine Logik (tests/datennetz.test.mjs).
import { GESCHOSSE } from './leitungsbedarf.js';

export const DN_STANDARD = { portsJeDose: 2, reserve: 20, ap: 1, apJeGeschoss: true, extraPorts: 2, patchfeldPorts: 24, schrankTiefe: 400 };
const SWITCHE = [8, 16, 24, 48];
const SCHRAENKE = [6, 9, 12, 15, 20];
const GKURZ = { '-1': 'KG', 0: 'EG', 1: 'OG', 2: 'DG', 3: '3.OG' };

export function dnOptionen(o = {}) {
  const z = (v, d, min, max) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && String(v ?? '').trim() !== '' ? Math.min(max, Math.max(min, Math.round(n))) : d; };
  return {
    portsJeDose: Number(o.portsJeDose) === 1 ? 1 : 2,
    reserve: z(o.reserve, DN_STANDARD.reserve, 0, 100),
    ap: z(o.ap, DN_STANDARD.ap, 0, 20),
    apJeGeschoss: o.apJeGeschoss === undefined ? DN_STANDARD.apJeGeschoss : !!o.apJeGeschoss,
    extraPorts: z(o.extraPorts, DN_STANDARD.extraPorts, 0, 20), // Router, Smart-Home-Zentrale, Sat …
    patchfeldPorts: Number(o.patchfeldPorts) === 12 ? 12 : 24,
    poe: o.poe === undefined ? true : !!o.poe,
  };
}

/** Plan aus der Leitungsbedarf-Eingabe; namen: { dosenId: 'Bezeichnung' }. */
export function datennetz(lb = {}, optionen = {}, { namen = {} } = {}) {
  const o = dnOptionen(optionen);
  const dosen = [];
  const geschosse = new Set();
  for (const x of lb.raeume || []) {
    const n = Math.max(0, Math.round(Number(x.daten) || 0));
    const g = Number(x.geschoss) || 0;
    if (n) geschosse.add(g);
    for (let i = 1; i <= n; i++) dosen.push({ id: `${x.id}:${i}`, raum: x.name, geschoss: g, nr: i, anzahl: n });
  }
  // WLAN-Access-Points an der Decke (je Geschoss mit Räumen oder feste Anzahl)
  const geschosseAlle = [...new Set((lb.raeume || []).map((x) => Number(x.geschoss) || 0))].sort((a, b) => a - b);
  const apListe = o.apJeGeschoss ? geschosseAlle.slice(0, 6).map((g) => ({ geschoss: g })) : Array.from({ length: o.ap }, () => ({ geschoss: geschosseAlle[0] ?? 0 }));
  const ports = [];
  let pf = 1;
  let port = 1;
  const naechster = () => {
    const p = { feld: pf, port };
    port += 1;
    if (port > o.patchfeldPorts) { pf += 1; port = 1; }
    return p;
  };
  const sortiert = [...dosen].sort((a, b) => a.geschoss - b.geschoss || String(a.raum).localeCompare(String(b.raum), 'de') || a.nr - b.nr);
  for (const d of sortiert) {
    const basis = `${GKURZ[d.geschoss] ?? `G${d.geschoss}`}-${String(d.raum).replace(/\s+/g, ' ').trim()}${d.anzahl > 1 ? `-${d.nr}` : ''}`;
    for (let a = 0; a < o.portsJeDose; a++) {
      const pp = naechster();
      const buchstabe = o.portsJeDose > 1 ? String.fromCharCode(65 + a) : '';
      ports.push({ dose: d.id, bezeichnung: String(namen[`${d.id}:${buchstabe || 'A'}`] || `${basis}${buchstabe && d.anzahl === 1 ? '-' : ''}${buchstabe}`).slice(0, 40), raum: d.raum, geschoss: (GESCHOSSE.find(([g]) => g === d.geschoss) || [0, ''])[1], feld: pp.feld, port: pp.port, art: 'dose', key: `${d.id}:${buchstabe || 'A'}` });
    }
  }
  apListe.forEach((ap, i) => {
    const pp = naechster();
    const key = `ap:${i + 1}`;
    ports.push({ dose: key, bezeichnung: String(namen[key] || `WLAN-AP ${GKURZ[ap.geschoss] ?? ap.geschoss}${apListe.length > geschosseAlle.length ? ` ${i + 1}` : ''}`).slice(0, 40), raum: 'Decke', geschoss: (GESCHOSSE.find(([g]) => g === ap.geschoss) || [0, ''])[1], feld: pp.feld, port: pp.port, art: 'ap', key });
  });
  const belegt = ports.length;
  const felder = belegt ? Math.ceil(belegt / o.patchfeldPorts) : 0;
  const switchPorts = belegt + o.extraPorts;
  const mitReserve = Math.ceil(switchPorts * (1 + o.reserve / 100));
  const sw = SWITCHE.find((s) => s >= mitReserve) || 48 * Math.ceil(mitReserve / 48);
  const switchAnzahl = sw > 48 ? Math.ceil(sw / 48) : 1;
  // Höheneinheiten: Patchfelder + Kabelführung je Feld, Switch(e), Fachboden Router (2), Steckdosenleiste (1), 20 % Reserve
  const he = felder * 2 + switchAnzahl + 2 + 1;
  const heReserve = Math.ceil(he * 1.2);
  const schrank = SCHRAENKE.find((s) => s >= heReserve) || 20;
  const material = [];
  const add = (bezeichnung, menge) => { if (menge > 0) material.push({ bezeichnung, einheit: 'Stk.', menge }); };
  add(`Wandverteiler 19" ${schrank} HE, Tiefe ${DN_STANDARD.schrankTiefe} mm`, belegt ? 1 : 0);
  add(`Patchfeld 19" 1 HE, ${o.patchfeldPorts} Ports Cat. 6A, geschirmt`, felder);
  add('Kabelführungspanel 19" 1 HE', felder);
  add(`Switch ${sw > 48 ? 48 : sw} Ports Gigabit${o.poe ? ', PoE+' : ''}, 19"`, belegt ? switchAnzahl : 0);
  add('Fachboden 19" für Router/Modem', belegt ? 1 : 0);
  add('Steckdosenleiste 19" 1 HE, 8-fach', belegt ? 1 : 0);
  add(`Datendose Cat. 6A ${o.portsJeDose === 2 ? '2-fach' : '1-fach'}, UP`, dosen.length);
  add('WLAN-Access-Point Decke, PoE', apListe.length);
  add('Aufputzdose für Access-Point', apListe.length);
  add('Patchkabel Cat. 6A 0,5 m', switchPorts);
  add('Patchkabel Cat. 6A 3 m (Endgeräte)', Math.ceil(dosen.length * o.portsJeDose * 0.5));
  const hinweise = [];
  if (!dosen.length) hinweise.push('Im Leitungsbedarf sind noch keine Datendosen eingetragen.');
  if (o.poe && apListe.length) hinweise.push('Access-Points über PoE: Switch mit ausreichendem PoE-Budget wählen.');
  hinweise.push('Verlegekabel Cat. 7 bis zur Dose, Permanent Link höchstens 90 m; Abnahmemessung nach DIN EN 50173/50346.');
  return { optionen: o, dosen: dosen.length, ports, belegt, felder, switchPorts, mitReserve, switchGroesse: sw > 48 ? 48 : sw, switchAnzahl, he, schrank, ap: apListe.length, geschosse: geschosse.size, material, hinweise };
}

export function mitDnPositionen(positionen = [], plan, { preise = {}, id = (i) => `dn${i}` } = {}) {
  const rest = positionen.filter((p) => !p.dnAus);
  const neu = plan.material.map((x, i) => ({ id: id(i), art: 'material', bezeichnung: x.bezeichnung, beschreibung: 'Datennetz', einheit: x.einheit, menge: x.menge, einzelpreis: Number(preise[x.bezeichnung]) || 0, dnAus: true }));
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...neu] : [...rest.slice(0, nl), ...neu, ...rest.slice(nl)];
}
