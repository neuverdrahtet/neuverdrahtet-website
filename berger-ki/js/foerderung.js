// Förderhinweise im Angebot: erkennt Leistungen, für die es oft
// Förderprogramme gibt (Wallbox, PV, Speicher, Wärmepumpe, Barrierefreiheit,
// Einbruchschutz, Gebäudeautomation), und schlägt einen allgemeinen
// Hinweistext fürs Angebot vor. Bewusst ohne Programmnamen und Beträge,
// weil sich Programme und Mittel ständig ändern – keine Förderberatung.

export const FOERDER_THEMEN = [
  { id: 'wallbox', titel: 'Ladestation / Wallbox', muster: /wallbox|ladestation|ladepunkt|ladebox|e-?auto/i, tipp: 'Land, Kommune oder Netzbetreiber fördern Ladepunkte zeitweise.' },
  { id: 'pv', titel: 'Photovoltaik', muster: /photovoltaik|pv-?anlage|solarmodul|solaranlage|wechselrichter|balkonkraftwerk/i, tipp: 'Kommunale Programme und zinsgünstige Kredite sind möglich.' },
  { id: 'speicher', titel: 'Stromspeicher', muster: /stromspeicher|batteriespeicher|heimspeicher|pv-?speicher/i, tipp: 'Speicher werden in einigen Ländern und Kommunen gefördert.' },
  { id: 'waermepumpe', titel: 'Wärmepumpe (Elektroanschluss)', muster: /w(ä|ae)rmepumpe/i, tipp: 'Bei der Heizungsförderung können auch die Elektroarbeiten förderfähig sein.' },
  { id: 'barriere', titel: 'Barrierearm / altersgerecht', muster: /barrierefrei|barrierearm|altersgerecht|treppenlift|notruf|t(ü|ue)r(ö|oe)ffner|bewegungsmelder/i, tipp: 'Altersgerechtes Umbauen wird zeitweise mit Zuschüssen oder Krediten gefördert.' },
  { id: 'einbruch', titel: 'Einbruchschutz', muster: /einbruch|alarmanlage|video(ü|ue)berwach|t(ü|ue)rsprech|kamera/i, tipp: 'Einbruchschutz war und ist Teil verschiedener Förderprogramme.' },
  { id: 'automation', titel: 'Gebäudeautomation / Smart Home', muster: /smart.?home|knx|geb(ä|ae)udeautomation|heizungssteuerung|einzelraumregelung/i, tipp: 'Gebäudeautomation kann bei energetischen Maßnahmen förderfähig sein.' },
];
export const FOERDER_HINWEIS = 'Allgemeiner Hinweis, keine Förderberatung. Programme, Mittel und Bedingungen ändern sich häufig – bitte vor der Beauftragung beim Fördergeber prüfen (z. B. Bund, Land, Kommune, Netzbetreiber). Viele Programme verlangen den Antrag vor der Auftragsvergabe.';

/** Treffer je Thema mit den passenden Positionen. */
export function foerderHinweise(positionen = [], { titel = '', beschreibung = '' } = {}) {
  const out = [];
  for (const t of FOERDER_THEMEN) {
    const treffer = (positionen || []).filter((p) => t.muster.test(`${p.bezeichnung || ''} ${p.beschreibung || ''}`)).map((p) => p.bezeichnung).filter(Boolean);
    if (treffer.length || t.muster.test(`${titel} ${beschreibung}`)) out.push({ id: t.id, titel: t.titel, tipp: t.tipp, treffer: [...new Set(treffer)].slice(0, 5) });
  }
  return out;
}

/** Text fürs Angebot (Kundensicht). */
export function foerderText(hinweise = []) {
  if (!hinweise.length) return '';
  const liste = hinweise.map((h) => h.titel).join(', ');
  return `Hinweis zu Fördermitteln: Für ${hinweise.length === 1 ? 'diese Leistung' : 'einige Leistungen'} (${liste}) gibt es möglicherweise Förderprogramme. Bitte prüfen Sie das vor der Auftragserteilung – viele Programme setzen voraus, dass der Antrag vorher gestellt wird. Wir beraten nicht zu Fördermitteln und übernehmen keine Gewähr für eine Förderung.`;
}
