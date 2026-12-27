// Auftragsart eines Projekts (Zählerschrank, Wallbox, PV …): eingetragen
// oder aus Titel, Beschreibung und Positionen erkannt. Grundlage für
// Pflichtfotos und die Auswertung gewonnener/verlorener Angebote.
// Reine Logik (tests/auftragsart.test.mjs).

export const AUFTRAGSARTEN = {
  zaehlerschrank: { titel: 'Zählerschrank / Hausanschluss', icon: '🔌' },
  wallbox: { titel: 'Wallbox / Ladestation', icon: '🚗' },
  pv: { titel: 'PV / Speicher', icon: '☀️' },
  verteiler: { titel: 'Unterverteilung', icon: '🗄' },
  bad: { titel: 'Bad / Feuchtraum', icon: '🛁' },
  sanierung: { titel: 'Altbau / Sanierung', icon: '🏚' },
  smarthome: { titel: 'Smart Home / KNX', icon: '🏠' },
  kundendienst: { titel: 'Kundendienst / Störung', icon: '🚨' },
  reparatur: { titel: 'Reparatur (Werkstatt)', icon: '🛠' },
  installation: { titel: 'Elektroinstallation', icon: '⚡' },
};

// Reihenfolge = Vorrang (z. B. „Zählerschrank für Wallbox“ zählt als Zählerschrank)
const MUSTER = [
  ['pv', /\b(pv|photovoltaik|solar\w*|stromspeicher|batteriespeicher|wechselrichter|balkonkraftwerk)/i],
  ['zaehlerschrank', /(zähler(schrank|platz|kasten|anlage)|hausanschluss|zählerwechsel|tab[-\s]?konform)/i],
  ['wallbox', /(wallbox|ladestation|ladepunkt|ladesäule|e-?auto|elektroauto)/i],
  ['smarthome', /(smart[-\s]?home|knx|loxone|homematic|gebäudeautomation)/i],
  ['verteiler', /(unterverteil|verteiler|sicherungskasten|stromkreisverteil)/i],
  ['bad', /\b(bad|badezimmer|dusche|feuchtraum|wc)\b/i],
  ['sanierung', /(altbau|sanierung|kernsanier|modernisier|erneuerung der elektro)/i],
];

const text = (p) => [p?.titel, p?.beschreibung, ...((p?.angebot?.positionen || p?.ergebnis?.positionen || []).slice(0, 40).map((x) => x.bezeichnung))]
  .filter(Boolean).join(' \n ');

/** Erkannte Art (ohne Eintrag im Projekt). */
export function auftragsartErkennen(p) {
  if (p?.art === 'kundendienst') return 'kundendienst';
  if (p?.art === 'reparatur') return 'reparatur';
  const t = text(p);
  for (const [id, re] of MUSTER) if (re.test(t)) return id;
  return 'installation';
}

/** Art des Projekts: eingetragen, sonst erkannt. */
export function auftragsartVon(p) {
  return AUFTRAGSARTEN[p?.auftragsart] ? p.auftragsart : auftragsartErkennen(p);
}

export const auftragsartTitel = (id) => AUFTRAGSARTEN[id]?.titel || AUFTRAGSARTEN.installation.titel;
