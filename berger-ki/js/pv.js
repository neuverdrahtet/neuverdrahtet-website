// Berger KI Software - PV- und Speicher-Rechner: grobe Schätzung von Ertrag,
// Eigenverbrauch, Autarkie, Ersparnis und Amortisation für das Angebot.
// Vereinfachtes Modell (keine Simulation, kein Lastprofil) - Ergebnis ist eine
// unverbindliche Schätzung. Reine Logik (tests/pv.test.mjs).

const zahl = (v) => Number(String(v ?? '').trim().replace(',', '.'));
const r2 = (n) => Math.round(n * 100) / 100;

/** Ausrichtungsfaktor bezogen auf Süd 30–35°. */
export const AUSRICHTUNGEN = {
  sued: { name: 'Süd', faktor: 1 },
  so_sw: { name: 'Südost / Südwest', faktor: 0.95 },
  ost_west: { name: 'Ost-West', faktor: 0.85 },
  ost: { name: 'Ost oder West', faktor: 0.82 },
  nord: { name: 'Nord (flach)', faktor: 0.65 },
};

/** Abschlag für die Neigung (0° flach … 90° Fassade). */
export function neigungsFaktor(grad) {
  const g = Math.max(0, Math.min(90, grad));
  if (g <= 15) return 0.9 + (g / 15) * 0.07;
  if (g <= 45) return 0.97 + 0.03 * (1 - Math.abs(g - 32) / 15);
  return Math.max(0.7, 1 - (g - 45) * 0.0067);
}

const STANDARD = { spezErtrag: 950, verbrauch: 4000, speicher: 0, strompreis: 35, verguetung: 7.9, preissteigerung: 2, betriebskosten: 1, neigung: 30, ausrichtung: 'sued', jahre: 20 };

/** Eingabe prüfen. Strompreis und Vergütung in ct/kWh. */
export function pvEingabe(e = {}) {
  const w = (k, min, max, text) => {
    const roh = e[k];
    const v = roh === undefined || String(roh).trim() === '' ? STANDARD[k] : zahl(roh);
    if (v === undefined || !(v >= min && v <= max)) throw new Error(text);
    return v;
  };
  const kwp = zahl(e.kwp);
  if (!(kwp > 0 && kwp <= 1000)) throw new Error('Bitte die Anlagengröße in kWp angeben.');
  const investition = zahl(e.investition);
  if (!(investition > 0)) throw new Error('Bitte die Investition (brutto) angeben.');
  return {
    kwp, investition,
    ausrichtung: AUSRICHTUNGEN[e.ausrichtung] ? e.ausrichtung : 'sued',
    neigung: w('neigung', 0, 90, 'Neigung bitte zwischen 0 und 90°.'),
    spezErtrag: w('spezErtrag', 500, 1400, 'Spezifischer Ertrag bitte zwischen 500 und 1400 kWh/kWp.'),
    verbrauch: w('verbrauch', 500, 1000000, 'Bitte den Jahresverbrauch in kWh angeben.'),
    speicher: w('speicher', 0, 1000, 'Speicher bitte in kWh (0 = ohne).'),
    strompreis: w('strompreis', 5, 100, 'Strompreis bitte in ct/kWh.'),
    verguetung: w('verguetung', 0, 50, 'Einspeisevergütung bitte in ct/kWh.'),
    preissteigerung: w('preissteigerung', -5, 15, 'Strompreissteigerung bitte zwischen -5 und 15 %.'),
    betriebskosten: w('betriebskosten', 0, 5, 'Betriebskosten bitte zwischen 0 und 5 % der Investition.'),
    jahre: 20,
  };
}

/**
 * Autarkie (Anteil des Verbrauchs aus PV): ohne Speicher je nach Verhältnis
 * Ertrag/Verbrauch etwa 20–35 %, mit Speicher steigend bis höchstens 85 %.
 */
export function autarkie(ertrag, verbrauch, speicherKwh) {
  const v = ertrag / verbrauch;
  const ohne = Math.min(0.35, 0.3 * v ** 0.35);
  const max = Math.min(0.85, 0.35 + 0.45 * (1 - Math.exp(-v)));
  const s = (speicherKwh / verbrauch) * 1000; // kWh Speicher je 1000 kWh Verbrauch
  return ohne + (Math.max(ohne, max) - ohne) * (1 - Math.exp(-1.2 * s));
}

/** Schätzung über 20 Jahre (0,5 % Degradation je Jahr). */
export function pvRechnung(eingabe) {
  const e = pvEingabe(eingabe);
  const ertrag = Math.round(e.kwp * e.spezErtrag * AUSRICHTUNGEN[e.ausrichtung].faktor * neigungsFaktor(e.neigung));
  const a = autarkie(ertrag, e.verbrauch, e.speicher);
  const eigen = Math.round(Math.min(a * e.verbrauch, ertrag * 0.95));
  const einspeisung = Math.max(0, ertrag - eigen);
  const jahre = [];
  let summe = -e.investition;
  let amortisation = null;
  for (let j = 1; j <= e.jahre; j++) {
    const d = (1 - 0.005) ** (j - 1);
    const preis = (e.strompreis / 100) * (1 + e.preissteigerung / 100) ** (j - 1);
    const ersparnis = eigen * d * preis + einspeisung * d * (e.verguetung / 100) - e.investition * (e.betriebskosten / 100);
    const vorher = summe;
    summe += ersparnis;
    if (amortisation === null && summe >= 0) amortisation = r2(j - 1 + (-vorher / ersparnis));
    jahre.push({ jahr: j, ersparnis: r2(ersparnis), kumuliert: r2(summe) });
  }
  return {
    eingabe: e, ertrag, eigen, einspeisung,
    eigenverbrauchsquote: Math.round((eigen / ertrag) * 100),
    autarkie: Math.round((eigen / e.verbrauch) * 100),
    ersparnisJahr1: jahre[0].ersparnis,
    amortisation, gewinn20: r2(summe), jahre,
    co2: Math.round(ertrag * 0.38), // kg CO2/a, grober Wert für den Strommix
  };
}
