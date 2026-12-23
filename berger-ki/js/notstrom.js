// Berger KI Software - Notstrom und Ersatzstrom mit PV-Speicher: welche
// Stromkreise weiterlaufen, Spitzenleistung gegen Wechselrichter, Verbrauch
// und Überbrückungszeit aus dem Speicher (mit PV-Nachladung), Ausführung
// als Notstromsteckdose, Teil-Ersatzstromnetz oder ganzes Haus mit
// Umschalteinrichtung. Richtwerte; maßgeblich sind VDE-AR-N 4105,
// DIN VDE 0100-551 und die Herstellerangaben. Reine Logik (tests/notstrom-knx.test.mjs).

const zahl = (v, d = 0) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : d;
};
const r1 = (n) => Math.round(n * 10) / 10;

export const ARTEN = {
  steckdose: { name: 'Notstromsteckdose am Wechselrichter', kurz: 'Notstromsteckdose' },
  teil: { name: 'Ersatzstrom für ausgewählte Stromkreise', kurz: 'Teil-Ersatzstrom' },
  voll: { name: 'Ersatzstrom für das ganze Haus', kurz: 'Ganzes Haus' },
};

/** Übliche Verbraucher: Leistung W, Anlauf-Faktor, Betriebsstunden je Tag. */
export const VERBRAUCHER = [
  { id: 'kuehl', name: 'Kühlschrank', w: 120, anlauf: 4, h: 8, an: true },
  { id: 'gefrier', name: 'Gefriertruhe', w: 150, anlauf: 4, h: 10, an: true },
  { id: 'heizung', name: 'Heizung (Brenner, Steuerung, Umwälzpumpe)', w: 150, anlauf: 2, h: 16, an: true },
  { id: 'licht', name: 'Licht (einige Räume)', w: 150, anlauf: 1, h: 6, an: true },
  { id: 'router', name: 'Router, Telefon, Alarmanlage', w: 30, anlauf: 1, h: 24, an: true },
  { id: 'hebe', name: 'Hebeanlage/Pumpe', w: 600, anlauf: 3, h: 0.5, an: false },
  { id: 'tor', name: 'Garagentor, Rollläden', w: 400, anlauf: 2, h: 0.2, an: false },
  { id: 'kochen', name: 'Kochfeld (eine Platte)', w: 1800, anlauf: 1, h: 1, an: false },
  { id: 'wp', name: 'Wärmepumpe', w: 3000, anlauf: 1.5, h: 10, an: false },
  { id: 'tv', name: 'TV, Laptop', w: 150, anlauf: 1, h: 4, an: false },
];

export function nsEingabe(e = {}) {
  const liste = Array.isArray(e.verbraucher) && e.verbraucher.length ? e.verbraucher : VERBRAUCHER;
  return {
    art: ARTEN[e.art] ? e.art : 'teil',
    speicher: Math.max(0, Math.min(200, zahl(e.speicher, 10))), // kWh brutto
    reserve: Math.max(0, Math.min(80, zahl(e.reserve, 10))), // % Entladetiefe-Reserve
    wrLeistung: Math.max(0, Math.min(100, zahl(e.wrLeistung, 5))), // kW Ersatzstromleistung
    phasen: Number(e.phasen) === 1 ? 1 : 3,
    kwp: Math.max(0, Math.min(200, zahl(e.kwp))),
    winter: e.winter === undefined ? true : !!e.winter,
    zuleitung: Math.max(1, Math.min(100, zahl(e.zuleitung, 5))),
    kreise: Math.max(1, Math.min(24, Math.round(zahl(e.kreise, 4)))), // Stromkreise im Ersatzstromverteiler
    verbraucher: liste.slice(0, 30).map((v, i) => ({
      id: String(v.id || `v${i}`), name: String(v.name || 'Verbraucher').slice(0, 60),
      w: Math.max(0, Math.min(30000, zahl(v.w))), anlauf: Math.max(1, Math.min(8, zahl(v.anlauf, 1))),
      h: Math.max(0, Math.min(24, zahl(v.h))), an: !!v.an,
    })),
  };
}

export function notstrom(eingabe) {
  const e = nsEingabe(eingabe);
  const an = e.verbraucher.filter((v) => v.an);
  const dauer = an.reduce((s, v) => s + v.w, 0);
  // Spitze: alle laufend + größter Anlaufstrom
  const anlaufMax = an.reduce((m, v) => Math.max(m, v.w * (v.anlauf - 1)), 0);
  const spitze = dauer + anlaufMax;
  const tag = r1(an.reduce((s, v) => s + (v.w * v.h) / 1000, 0)); // kWh/Tag
  const nutzbar = r1(e.speicher * (1 - e.reserve / 100) * 0.95); // Wechselrichter-Verluste
  const pvTag = r1(e.kwp * (e.winter ? 0.6 : 3.5)); // kWh/Tag Richtwert Winter / Sommer
  const stunden = tag > 0 ? r1((nutzbar / tag) * 24) : null;
  const netto = r1(tag - pvTag);
  const dauerhaft = e.art !== 'steckdose' && e.kwp > 0 && netto <= 0;
  const hinweise = [];
  const ok = { dauer: dauer <= e.wrLeistung * 1000, spitze: spitze <= e.wrLeistung * 1000 * 1.5 };
  if (!ok.dauer) hinweise.push(`Gleichzeitige Leistung ${r1(dauer / 1000)} kW ist größer als die Ersatzstromleistung des Wechselrichters (${e.wrLeistung} kW): Verbraucher reduzieren oder größeren Wechselrichter wählen.`);
  else if (!ok.spitze) hinweise.push(`Anlaufspitze ca. ${r1(spitze / 1000)} kW – Überlastfähigkeit des Wechselrichters im Datenblatt prüfen.`);
  if (e.art === 'steckdose') hinweise.push('Notstromsteckdose: nur die dort eingesteckten Geräte laufen; Heizung, Licht und feste Verbraucher bleiben aus. Meist nur einphasig und ohne automatische Umschaltung.');
  if (e.art !== 'steckdose' && e.phasen === 1) hinweise.push('Einphasiger Ersatzstrom: dreiphasige Verbraucher (Herd, Wärmepumpe, Durchlauferhitzer) laufen nicht; im Ersatzstromverteiler nur einphasige Kreise.');
  if (e.art === 'voll') hinweise.push('Ganzes Haus: Herd, Durchlauferhitzer und Wärmepumpe im Ersatzstrombetrieb sperren oder über Lastabwurf steuern, sonst schaltet der Wechselrichter ab.');
  if (an.some((v) => v.id === 'heizung')) hinweise.push('Heizung: Ohne Strom fällt auch die Gas-/Ölheizung aus – deshalb gehört sie in den Ersatzstromkreis.');
  hinweise.push('Ersatzstrombetrieb nach VDE-AR-N 4105: allpolige Trennung vom Netz (Netz-/Ersatzstromumschaltung mit Verriegelung), N-PE-Verbindung im Ersatznetz für die Wirksamkeit der Fehlerstromschutzschalter (DIN VDE 0100-551), Anmeldung beim Netzbetreiber.');
  const material = [];
  const add = (bezeichnung, menge, einheit = 'Stk.') => { if (menge > 0) material.push({ art: 'material', bezeichnung, einheit, menge }); };
  if (e.art === 'steckdose') {
    add('Notstromsteckdose Schuko, gekennzeichnet (orange/„Notstrom“)', 1);
    add('Leitung NYM-J 3x2,5 mm²', Math.ceil(e.zuleitung * 1.1), 'm');
    add('Leitungsschutzschalter B16 1-polig', 1);
    add('Fehlerstromschutzschalter 40 A 30 mA Typ A 2-polig', 1);
  } else {
    const p3 = e.phasen === 3;
    add(e.art === 'voll' ? `Netz-/Ersatzstrom-Umschalteinrichtung automatisch ${p3 ? '3-polig + N' : '1-polig + N'} 63 A` : `Netz-/Ersatzstrom-Umschalteinrichtung automatisch ${p3 ? '3-polig + N' : '1-polig + N'} 40 A`, 1);
    if (e.art === 'teil') {
      add(`Ersatzstrom-Unterverteiler ${e.kreise <= 12 ? 1 : 2}-reihig`, 1);
      add('Fehlerstromschutzschalter 40 A 30 mA Typ A 4-polig', Math.max(1, Math.ceil(e.kreise / 6)));
      add('Leitungsschutzschalter B16 1-polig', e.kreise);
      add('Umverdrahtung der Ersatzstromkreise: Leitung NYM-J 3x1,5/2,5 mm²', e.kreise * 3, 'm');
    }
    add(`Leitung NYM-J ${p3 ? '5' : '3'}x${e.art === 'voll' ? 16 : 6} mm² Wechselrichter – Umschaltung – Verteiler`, Math.ceil(e.zuleitung * 2 * 1.1), 'm');
    add('Schild „Ersatzstromanlage – Netztrennung“ am Zählerschrank', 1);
    if (e.art === 'voll') add('Lastabwurf-Relais/Schütz für Herd, Durchlauferhitzer, Wärmepumpe', 1);
  }
  const std = e.art === 'steckdose' ? 2 : e.art === 'teil' ? 4 + e.kreise * 0.5 : 6;
  material.push({ art: 'arbeit', bezeichnung: `${ARTEN[e.art].kurz} einrichten, umklemmen, Umschaltung prüfen (Netzausfall simulieren), Einweisung`, einheit: 'Std.', menge: std });
  return { eingabe: e, an, dauer, spitze, tag, nutzbar, pvTag, stunden, netto, dauerhaft, ok, material, hinweise };
}

export function mitNsPositionen(positionen = [], r, { preise = {}, stundensatz = 0, id = (i) => `ns${i}` } = {}) {
  const neu = r.material.map((x, i) => ({ id: id(i), ...x, beschreibung: ARTEN[r.eingabe.art].name, einzelpreis: x.art === 'arbeit' ? Number(stundensatz) || 0 : Number(preise[x.bezeichnung]) || 0, quelle: 'Notstromplaner', nsAus: true }));
  const rest = positionen.filter((p) => !p.nsAus);
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...neu] : [...rest.slice(0, nl), ...neu, ...rest.slice(nl)];
}

/** Vorschlag aus der PV-Rechnung (Speicher, kWp). */
export function nsVorschlag(p = {}) {
  const pv = p.pvRechnung?.eingabe || {};
  return { speicher: Number(pv.speicher) || 10, kwp: Number(pv.kwp) || 0, wrLeistung: Math.min(10, Math.max(3, Math.round((Number(pv.kwp) || 5) * 0.8))) };
}
