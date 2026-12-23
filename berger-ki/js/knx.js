// Berger KI Software - Smart-Home-/KNX-Planer: Kanäle je Raum (Licht
// schalten/dimmen, Rollladen, Heizung, schaltbare Steckdosen, Taster,
// Präsenzmelder) aus dem Leitungsbedarf, daraus Aktoren mit Reserve,
// Spannungsversorgung, Linien, Busstrom, Platz im Verteiler (TE),
// Busleitung, Gruppenadressen (dreistufig) für die Inbetriebnahme und
// Stückliste. Richtwerte; maßgeblich sind Herstellerdaten und die ETS-
// Projektierung. Reine Logik (tests/notstrom-knx.test.mjs).

const zahl = (v, d = 0) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : d;
};
const anz = (v, d = 0) => Math.max(0, Math.min(99, Math.round(zahl(v, d))));

/** Aktoren: Kanäle, Teilungseinheiten, Busstrom mA (Richtwerte). */
export const AKTOREN = {
  schalt: { name: 'Schaltaktor 8-fach 16 A', kanaele: 8, te: 4, ma: 10 },
  dimm: { name: 'Dimmaktor 4-fach universal (LED)', kanaele: 4, te: 8, ma: 10 },
  jal: { name: 'Jalousieaktor 8-fach 230 V', kanaele: 8, te: 8, ma: 10 },
  heiz: { name: 'Heizungsaktor 12-fach für Stellantriebe 230 V', kanaele: 12, te: 4, ma: 10 },
};
export const GERAETE = {
  sv: { name: 'KNX-Spannungsversorgung 640 mA mit Drossel', te: 4, ma: 640 },
  ip: { name: 'KNX-IP-Router/Schnittstelle', te: 2, ma: 10 },
  lk: { name: 'KNX-Linienkoppler', te: 2, ma: 10 },
  taster: { name: 'KNX-Tastsensor 4-fach mit Temperaturfühler', ma: 10 },
  praesenz: { name: 'KNX-Präsenzmelder Decke', ma: 10 },
  stell: { name: 'Stellantrieb 230 V stromlos geschlossen' },
  wetter: { name: 'KNX-Wetterstation (Wind, Regen, Helligkeit)', ma: 10 },
  visu: { name: 'Visualisierung/Smart-Home-Server für KNX' },
  bus: { name: 'Busleitung J-Y(St)Y 2x2x0,8 mm² KNX' },
};
const TN_JE_LINIE = 64; // Teilnehmer je Linie (ohne Linienverstärker)
const DIMMEN = /wohn|ess|schlaf/i;
const KEINE_HEIZUNG = /flur|diele|abstell|garage|carport|keller|technik|hwr|hauswirt|außen|terrasse|balkon/i;

/** Räume aus dem Leitungsbedarf als Vorschlag. */
export function knxRaeumeAusLb(lb = {}) {
  return (lb.raeume || []).slice(0, 60).map((r) => {
    const licht = Number(r.licht) || 0;
    const dimm = DIMMEN.test(r.name || '') && licht ? 1 : 0;
    return {
      id: String(r.id), name: String(r.name || 'Raum').slice(0, 40),
      licht: Math.max(0, licht - dimm), dimm, rollladen: Number(r.rollladen) || 0,
      heizung: KEINE_HEIZUNG.test(r.name || '') ? 0 : 1, steckdosen: 0,
      taster: (Number(r.schalter) || 0) > 1 || Number(r.wechsel) > 0 ? 2 : licht || r.rollladen ? 1 : 0,
      praesenz: /flur|diele|wc|abstell|treppe/i.test(r.name || '') ? 1 : 0,
      meter: Math.round(8 + ((Number(r.laenge) || 0) + (Number(r.breite) || 0)) * 1.5),
    };
  }).filter((r) => r.licht + r.dimm + r.rollladen + r.heizung + r.steckdosen + r.taster + r.praesenz > 0);
}

export function knxEingabe(e = {}) {
  return {
    raeume: (Array.isArray(e.raeume) ? e.raeume : []).slice(0, 60).map((r, i) => ({
      id: String(r.id || `r${i}`), name: String(r.name || `Raum ${i + 1}`).slice(0, 40),
      licht: anz(r.licht), dimm: anz(r.dimm), rollladen: anz(r.rollladen), heizung: anz(r.heizung), steckdosen: anz(r.steckdosen),
      taster: anz(r.taster), praesenz: anz(r.praesenz), meter: Math.max(0, Math.min(500, zahl(r.meter, 12))),
      stellantriebe: anz(r.stellantriebe, Math.max(1, anz(r.heizung))),
    })),
    reserve: Math.max(0, Math.min(100, zahl(e.reserve, 20))),
    wetter: e.wetter === undefined ? null : !!e.wetter,
    visu: !!e.visu,
    zentral: e.zentral === undefined ? true : !!e.zentral,
  };
}

export function knx(eingabe) {
  const e = knxEingabe(eingabe);
  const sum = (f) => e.raeume.reduce((s, r) => s + r[f], 0);
  const kanaele = { schalt: sum('licht') + sum('steckdosen'), dimm: sum('dimm'), jal: sum('rollladen'), heiz: e.raeume.reduce((s, r) => s + (r.heizung ? r.stellantriebe : 0), 0) };
  const aktoren = Object.entries(AKTOREN).map(([k, a]) => {
    const n = kanaele[k];
    const stk = n ? Math.ceil((n * (1 + e.reserve / 100)) / a.kanaele) : 0;
    return { key: k, ...a, benoetigt: n, stk, frei: stk * a.kanaele - n };
  }).filter((a) => a.stk);
  const taster = sum('taster');
  const praesenz = sum('praesenz');
  const wetter = e.wetter === null ? kanaele.jal > 0 : e.wetter;
  const sensoren = taster + praesenz + (wetter ? 1 : 0);
  const teilnehmer = aktoren.reduce((s, a) => s + a.stk, 0) + sensoren + 1; // + IP-Router
  const linien = Math.max(1, Math.ceil(teilnehmer / TN_JE_LINIE));
  const busstrom = aktoren.reduce((s, a) => s + a.stk * a.ma, 0) + taster * GERAETE.taster.ma + praesenz * GERAETE.praesenz.ma + (wetter ? GERAETE.wetter.ma : 0) + GERAETE.ip.ma;
  const sv = Math.max(linien, Math.ceil(busstrom / (GERAETE.sv.ma * 0.8)));
  const te = aktoren.reduce((s, a) => s + a.stk * a.te, 0) + sv * GERAETE.sv.te + GERAETE.ip.te + (linien > 1 ? linien * GERAETE.lk.te : 0);
  const busMeter = Math.ceil((e.raeume.reduce((s, r) => s + r.meter, 0) + (wetter ? 20 : 0) + 10) * 1.1);
  const hinweise = [];
  if (linien > 1) hinweise.push(`${teilnehmer} Teilnehmer: ${linien} Linien mit Linienkopplern (höchstens ${TN_JE_LINIE} Teilnehmer je Linie ohne Verstärker).`);
  if (sv > linien) hinweise.push(`Busstrom ca. ${busstrom} mA: ${sv} Spannungsversorgungen (Auslastung höchstens 80 %).`);
  hinweise.push(`Platz im Verteiler ca. ${te} TE nur für KNX – Teilungseinheiten je nach Hersteller prüfen, Reserve einplanen.`);
  hinweise.push('Busleitung getrennt von 230-V-Leitungen verlegen oder Abstand einhalten (DIN VDE 0100-520), Linienlänge höchstens 1000 m, Gerät zu Spannungsversorgung höchstens 350 m.');
  if (kanaele.heiz) hinweise.push('Stellantriebe: Anzahl je Heizkreis am Heizkreisverteiler prüfen (je Raum oft mehrere Kreise).');
  if (wetter) hinweise.push('Wetterstation: Windalarm für Jalousien und Markisen in die Programmierung aufnehmen.');
  const material = [];
  const add = (bezeichnung, menge, einheit = 'Stk.') => { if (menge > 0) material.push({ art: 'material', bezeichnung, einheit, menge }); };
  add(GERAETE.sv.name, sv);
  add(GERAETE.ip.name, 1);
  if (linien > 1) add(GERAETE.lk.name, linien);
  for (const a of aktoren) add(a.name, a.stk);
  add(GERAETE.taster.name, taster);
  add(GERAETE.praesenz.name, praesenz);
  add(GERAETE.stell.name, kanaele.heiz);
  if (wetter) add(GERAETE.wetter.name, 1);
  if (e.visu) add(GERAETE.visu.name, 1);
  add(GERAETE.bus.name, busMeter, 'm');
  add('Busanschlussklemme rot/schwarz', taster + praesenz + 10);
  const geraete = aktoren.reduce((s, a) => s + a.stk, 0) + sensoren + sv + 1 + (linien > 1 ? linien : 0);
  material.push({ art: 'arbeit', bezeichnung: 'KNX-Geräte montieren und anschließen, Busleitung verlegen', einheit: 'Std.', menge: Math.round((geraete * 0.5 + busMeter / 40) * 2) / 2 });
  material.push({ art: 'arbeit', bezeichnung: 'ETS-Programmierung, Inbetriebnahme, Dokumentation und Einweisung', einheit: 'Std.', menge: Math.round((4 + (kanaele.schalt + kanaele.dimm + kanaele.jal + kanaele.heiz) * 0.25 + sensoren * 0.3 + (e.visu ? 6 : 0)) * 2) / 2 });
  return { eingabe: e, kanaele, aktoren, taster, praesenz, wetter, teilnehmer, linien, busstrom, sv, te, busMeter, material, hinweise, gruppen: gruppenadressen(e) };
}

/** Gruppenadressen dreistufig: Hauptgruppe = Funktion, Mittelgruppe = Raum, Untergruppe = Objekt. */
export function gruppenadressen(e) {
  const liste = [];
  const HG = [[0, 'Zentral'], [1, 'Licht'], [2, 'Jalousie'], [3, 'Heizung'], [4, 'Steckdosen']];
  const ga = (h, m, u, raum, name, dpt) => liste.push({ adresse: `${h}/${m}/${u}`, haupt: HG.find((x) => x[0] === h)[1], raum, name, dpt });
  if (e.zentral) {
    ga(0, 0, 1, 'Zentral', 'Alles Licht aus', '1.001');
    ga(0, 0, 2, 'Zentral', 'Alle Jalousien auf/ab', '1.008');
    ga(0, 0, 3, 'Zentral', 'Windalarm', '1.005');
    ga(0, 0, 4, 'Zentral', 'Abwesend (Heizung Eco)', '1.001');
  }
  const je = Math.max(1, Math.ceil(e.raeume.length / 8)); // bis 8 Räume: eigene Mittelgruppe, sonst mehrere Räume je Mittelgruppe
  const zaehler = {};
  const naechste = (h, m) => { const k = `${h}/${m}`; zaehler[k] = (zaehler[k] || 0) + 1; return zaehler[k]; };
  e.raeume.forEach((r, i) => {
    const m = Math.floor(i / je);
    const g = (h, name, dpt) => ga(h, m, naechste(h, m), r.name, name, dpt);
    for (let k = 1; k <= r.licht; k++) { g(1, `Licht ${k} schalten`, '1.001'); g(1, `Licht ${k} Status`, '1.001'); }
    for (let k = 1; k <= r.dimm; k++) { g(1, `Dimmer ${k} schalten`, '1.001'); g(1, `Dimmer ${k} dimmen`, '3.007'); g(1, `Dimmer ${k} Wert`, '5.001'); g(1, `Dimmer ${k} Status Wert`, '5.001'); }
    for (let k = 1; k <= r.rollladen; k++) { g(2, `Rollladen ${k} auf/ab`, '1.008'); g(2, `Rollladen ${k} stopp`, '1.007'); g(2, `Rollladen ${k} Position`, '5.001'); }
    if (r.heizung) { g(3, 'Ist-Temperatur', '9.001'); g(3, 'Soll-Temperatur', '9.001'); g(3, 'Stellwert', '5.001'); g(3, 'Betriebsart', '20.102'); }
    for (let k = 1; k <= r.steckdosen; k++) { g(4, `Steckdose ${k} schalten`, '1.001'); g(4, `Steckdose ${k} Status`, '1.001'); }
  });
  return liste;
}

/** CSV der Gruppenadressen (Semikolon, UTF-8). */
export function gruppenCsv(liste) {
  const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
  return ['Adresse;Hauptgruppe;Raum;Name;DPT', ...liste.map((g) => [g.adresse, g.haupt, g.raum, `${g.raum} ${g.name}`, `DPST-${g.dpt.replace('.', '-').replace(/-0*(\d)/, '-$1')}`].map(q).join(';'))].join('\r\n');
}

export function mitKnxPositionen(positionen = [], r, { preise = {}, stundensatz = 0, id = (i) => `knx${i}` } = {}) {
  const neu = r.material.map((x, i) => ({ id: id(i), ...x, beschreibung: 'KNX-Gebäudesystem', einzelpreis: x.art === 'arbeit' ? Number(stundensatz) || 0 : Number(preise[x.bezeichnung]) || 0, quelle: 'KNX-Planer', knxAus: true }));
  const rest = positionen.filter((p) => !p.knxAus);
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...neu] : [...rest.slice(0, nl), ...neu, ...rest.slice(nl)];
}
