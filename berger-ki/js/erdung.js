// Berger KI Software - Erdung und Potentialausgleich nach DIN 18014:
// Fundamenterder oder Ringerder mit Funktionspotentialausgleichsleiter,
// Maschenweite höchstens 20 × 20 m, Anschlussfahnen, Verbindungen,
// Stückliste und Dokumentation (Fotos vor dem Betonieren, Durchgangsmessung).
// Richtwerte; maßgeblich sind DIN 18014 und die Planung. Reine Logik
// (tests/erdung-schutz.test.mjs).

const zahl = (v, d = 0) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : d;
};
const r1 = (n) => Math.round(n * 10) / 10;
const de = (n) => String(n).replace('.', ',');

export const BODENPLATTEN = {
  normal: { name: 'Bodenplatte ohne Dämmung darunter', ring: false },
  perimeter: { name: 'Perimeterdämmung unter der Bodenplatte', ring: true },
  wu: { name: 'WU-Beton („weiße Wanne“)', ring: true },
  schwarz: { name: 'Abdichtung außen („schwarze Wanne“)', ring: true },
};
export const MATERIALIEN = {
  band: { name: 'Bandstahl verzinkt 30 × 3,5 mm' },
  rund: { name: 'Rundstahl verzinkt Ø 10 mm' },
};
export const BLITZ_KLASSEN = { 0: { name: 'kein äußerer Blitzschutz', abstand: 0 }, 3: { name: 'Schutzklasse III/IV', abstand: 15 }, 2: { name: 'Schutzklasse II', abstand: 10 }, 1: { name: 'Schutzklasse I', abstand: 10 } };

export function erdungEingabe(e = {}) {
  return {
    laenge: Math.max(0, Math.min(500, zahl(e.laenge))),
    breite: Math.max(0, Math.min(500, zahl(e.breite))),
    umfang: Math.max(0, Math.min(2000, zahl(e.umfang))), // bei nicht rechteckigem Grundriss
    bodenplatte: BODENPLATTEN[e.bodenplatte] ? e.bodenplatte : 'normal',
    material: MATERIALIEN[e.material] ? e.material : 'band',
    blitz: BLITZ_KLASSEN[e.blitz] ? Number(e.blitz) : 0,
    fahnenExtra: Math.max(0, Math.min(50, Math.round(zahl(e.fahnenExtra, 1)))), // z. B. Heizung, PV-Gestell, Aufzug
    fahnenLaenge: Math.max(0.5, Math.min(5, zahl(e.fahnenLaenge, 1.5))),
  };
}

export function erdung(eingabe) {
  const e = erdungEingabe(eingabe);
  const hinweise = [];
  const umfang = e.umfang || r1(2 * (e.laenge + e.breite));
  if (!umfang) return { eingabe: e, umfang: 0, material: [], hinweise: ['Bitte Länge und Breite oder den Umfang des Gebäudes eintragen.'] };
  const L = e.laenge || umfang / 4;
  const B = e.breite || umfang / 4;
  // Querverbinder, damit keine Masche größer als 20 × 20 m wird
  const querL = Math.max(0, Math.ceil(L / 20) - 1); // Leiter quer zur Länge (je Länge B)
  const querB = Math.max(0, Math.ceil(B / 20) - 1);
  const maschen = (querL + 1) * (querB + 1);
  const innen = r1(querL * B + querB * L);
  const ring = BODENPLATTEN[e.bodenplatte].ring;
  const ableitungen = e.blitz ? Math.max(2, Math.ceil(umfang / BLITZ_KLASSEN[e.blitz].abstand)) : 0;
  const fahnen = 1 + ableitungen + e.fahnenExtra; // 1 = Haupterdungsschiene im Hausanschlussraum
  const fahnenMeter = r1(fahnen * e.fahnenLaenge);
  const material = [];
  const add = (bezeichnung, menge, einheit = 'Stk.') => { if (menge > 0) material.push({ art: 'material', bezeichnung, einheit, menge }); };
  let leiterMeter;
  if (ring) {
    const ringMeter = Math.ceil((umfang + 8) * 1.05); // ca. 1 m Abstand außen, Überlappung
    leiterMeter = Math.ceil((umfang + innen) * 1.05);
    add('Ringerder Edelstahl V4A (1.4571) Ø 10 mm', ringMeter, 'm');
    add(`Funktionspotentialausgleichsleiter ${MATERIALIEN[e.material].name}`, leiterMeter + Math.ceil(fahnenMeter), 'm');
    add('Verbindung Ringerder – Funktionspotentialausgleichsleiter (Erdeinführung, alle 20 m)', Math.max(2, Math.ceil(umfang / 20)));
    add('Anschlussteil/Fahne Edelstahl V4A für Erdeinführung, wasserdicht', Math.max(2, Math.ceil(umfang / 20)));
    add('Korrosionsschutzbinde für Verbindungen im Erdreich', Math.max(2, Math.ceil(umfang / 20)), 'm');
    hinweise.push(`${BODENPLATTEN[e.bodenplatte].name}: Ringerder außerhalb der Dämmung bzw. Abdichtung aus Edelstahl V4A, in der Bodenplatte ein Funktionspotentialausgleichsleiter; Verbindung beider mindestens alle 20 m.`);
  } else {
    leiterMeter = Math.ceil((umfang + innen) * 1.05);
    add(`Fundamenterder ${MATERIALIEN[e.material].name}`, leiterMeter + Math.ceil(fahnenMeter), 'm');
    hinweise.push('Fundamenterder als geschlossener Ring in der Bodenplatte bzw. im Fundament, allseitig mindestens 5 cm von Beton umschlossen.');
  }
  add('Verbindungsklemme zur Bewehrung (alle 2 m)', Math.ceil(leiterMeter / 2));
  add('Abstandhalter für Erder (alle 2 m)', ring ? 0 : Math.ceil(leiterMeter / 2));
  add('Kreuzverbinder für Querverbinder und Anschlussfahnen', querL * 2 + querB * 2 + fahnen);
  add('Anschlussfahne Edelstahl V4A mit Kennzeichnung (Erdungsfestpunkt)', fahnen);
  add('Haupterdungsschiene', 1);
  add('Erdungsleiter NYY/H07V-K 16 mm² zur Haupterdungsschiene', 3, 'm');
  add('Schutzpotentialausgleichsleiter H07V-K 6 mm² grün-gelb (Wasser, Gas, Heizung)', 15, 'm');
  add('Erdungsschelle für Rohre', 4);
  const std = Math.round(((leiterMeter + fahnenMeter) / 12 + fahnen * 0.3 + (ring ? umfang / 20 : 0) + 2) * 2) / 2;
  material.push({ art: 'arbeit', bezeichnung: 'Fundament-/Ringerder verlegen, mit Bewehrung verbinden, Anschlussfahnen setzen, Fotodokumentation und Durchgangsmessung', einheit: 'Std.', menge: std });
  material.push({ art: 'arbeit', bezeichnung: 'Schutzpotentialausgleich an der Haupterdungsschiene herstellen (Wasser, Gas, Heizung, Erder)', einheit: 'Std.', menge: 2 });
  if (L > 20 || B > 20) hinweise.push(`Maschenweite höchstens 20 × 20 m: ${querL + querB} Querverbinder (${de(innen)} m), ${maschen} Maschen.`);
  if (ableitungen) hinweise.push(`Äußerer Blitzschutz (${BLITZ_KLASSEN[e.blitz].name}): ${ableitungen} Anschlussfahnen für Ableitungen im Abstand von ca. ${BLITZ_KLASSEN[e.blitz].abstand} m.`);
  hinweise.push('Vor dem Betonieren: Fotos aller Teile mit Maßstab, Durchgangsmessung zwischen den Anschlussfahnen (Richtwert ≤ 0,2 Ω) und Dokumentation an den Bauherrn (DIN 18014). Errichtung durch eine Elektrofachkraft oder unter ihrer Aufsicht.');
  return { eingabe: e, umfang, L: r1(L), B: r1(B), ring, querL, querB, maschen, innen, ableitungen, fahnen, leiterMeter, material, hinweise };
}

export function mitErdungPositionen(positionen = [], r, { preise = {}, stundensatz = 0, id = (i) => `er${i}` } = {}) {
  const neu = r.material.map((x, i) => ({ id: id(i), ...x, beschreibung: 'Erdungsanlage DIN 18014', einzelpreis: x.art === 'arbeit' ? Number(stundensatz) || 0 : Number(preise[x.bezeichnung]) || 0, quelle: 'Erdungsplaner', erAus: true }));
  const rest = positionen.filter((p) => !p.erAus);
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...neu] : [...rest.slice(0, nl), ...neu, ...rest.slice(nl)];
}

/** Vorbelegung für das Protokoll „Dokumentation Erdungsanlage“. */
export function erdungProtokoll(r) {
  const fahnen = Array.from({ length: r.fahnen }, (_, i) => `Fahne ${i + 1}${i === 0 ? ' (Haupterdungsschiene)' : ''}`);
  return {
    vorlage: 'erdung',
    werte: { 'anlage.art': r.ring ? 'Ringerder mit Funktionspotentialausgleichsleiter' : 'Fundamenterder', 'anlage.material': r.ring ? 'Edelstahl V4A Ø 10 mm' : MATERIALIEN[r.eingabe.material].name, 'anlage.umfang': String(r.umfang).replace('.', ','), 'anlage.maschen': String(r.maschen), 'anlage.fahnen': String(r.fahnen) },
    tabellen: { durchgang: fahnen.slice(1).map((f) => ({ von: fahnen[0], bis: f })) },
  };
}
