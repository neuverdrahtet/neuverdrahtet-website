// Berger KI Software - Überspannungsschutz-Check nach DIN VDE 0100-443/-534:
// ob und wo Ableiter Typ 1, 2 oder 3 nötig sind (Zählerschrank,
// Unterverteiler, Endgeräte) und Zusatzschutz für PV (DC/AC), Wallbox,
// Sat-Antenne, Datennetz und Telefon. Stückliste und Kundenblatt.
// Richtwerte; maßgeblich sind die Normen, die TAB und die Herstellerangaben.
// Reine Logik (tests/erdung-schutz.test.mjs).

const zahl = (v, d = 0) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : d;
};

export const GEBAEUDE = {
  wohn: { name: 'Wohngebäude' },
  gewerbe: { name: 'Gewerbe/Büro' },
  oeffentlich: { name: 'Öffentlich, Versammlungsstätte, Krankenhaus' },
  landwirtschaft: { name: 'Landwirtschaft' },
};

export function uesEingabe(e = {}) {
  const b = (k, d = false) => (e[k] === undefined ? d : !!e[k]);
  return {
    gebaeude: GEBAEUDE[e.gebaeude] ? e.gebaeude : 'wohn',
    blitzschutz: b('blitzschutz'),
    freileitung: b('freileitung'),
    unterverteiler: (Array.isArray(e.unterverteiler) ? e.unterverteiler : []).slice(0, 20).map((u) => ({ name: String(u.name || 'Unterverteiler').slice(0, 40), meter: Math.max(0, zahl(u.meter)) })),
    pv: b('pv'), pvDcMeter: Math.max(0, zahl(e.pvDcMeter, 15)), pvTrennung: e.pvTrennung === undefined ? true : !!e.pvTrennung, pvWrMeter: Math.max(0, zahl(e.pvWrMeter, 5)),
    wallbox: b('wallbox'), wallboxAussen: b('wallboxAussen'), wallboxMeter: Math.max(0, zahl(e.wallboxMeter, 15)),
    sat: b('sat'), daten: b('daten'), telefon: b('telefon', true),
    endgeraete: Math.max(0, Math.min(50, Math.round(zahl(e.endgeraete, 0)))), // empfindliche Geräte weit vom Verteiler (Typ 3)
  };
}

export function ueberspannung(eingabe) {
  const e = uesEingabe(eingabe);
  const m = [];
  const push = (ort, typ, grund, artikel, menge = 1, status = 'pflicht') => m.push({ ort, typ, grund, artikel, menge, status });
  const typ1 = e.blitzschutz || e.freileitung;
  push('Zählerschrank (Hauptstromversorgung)', typ1 ? 'Typ 1+2' : 'Typ 1+2 / Typ 2',
    typ1 ? `${e.blitzschutz ? 'Äußerer Blitzschutz' : 'Einspeisung über Freileitung'}: Blitzstromableiter Typ 1 nötig, als Kombiableiter Typ 1+2.` : 'Schutz gegen Überspannungen aus dem Netz (DIN VDE 0100-443); im Zählerschrank üblich als Kombiableiter Typ 1+2 nach TAB im Raum für Zusatzanwendungen.',
    'Überspannungsschutz Typ 1+2 (Kombiableiter) 3+NPE');
  for (const u of e.unterverteiler) {
    if (u.meter > 10) push(u.name, 'Typ 2', `${String(u.meter).replace('.', ',')} m vom Zählerschrank – über 10 m ist ein eigener Ableiter Typ 2 nötig (DIN VDE 0100-534).`, 'Überspannungsschutz Typ 2 3+NPE');
  }
  if (e.pv) {
    const dcTyp = e.blitzschutz && !e.pvTrennung ? 'Typ 1 DC' : 'Typ 2 DC';
    if (e.pvDcMeter > 10 || (e.blitzschutz && !e.pvTrennung)) push('PV-Wechselrichter, DC-Seite', dcTyp, e.blitzschutz && !e.pvTrennung ? 'Trennungsabstand zum Blitzschutz nicht eingehalten: Blitzstromableiter Typ 1 auf der DC-Seite.' : `DC-Leitung ${String(e.pvDcMeter).replace('.', ',')} m (über 10 m): Ableiter Typ 2 DC am Wechselrichter, sofern nicht integriert (DIN VDE 0100-712).`, `Überspannungsschutz ${dcTyp} für PV je MPP-Tracker`, 1);
    else push('PV-Wechselrichter, DC-Seite', 'Typ 2 DC', 'DC-Leitung bis 10 m: Ableiter empfohlen, oft im Wechselrichter integriert – Datenblatt prüfen.', 'Überspannungsschutz Typ 2 DC für PV je MPP-Tracker', 1, 'empfohlen');
    if (e.pvWrMeter > 10) push('PV-Wechselrichter, AC-Seite', 'Typ 2', `Wechselrichter ${String(e.pvWrMeter).replace('.', ',')} m vom Verteiler: Ableiter Typ 2 auf der AC-Seite am Wechselrichter.`, 'Überspannungsschutz Typ 2 3+NPE');
  }
  if (e.wallbox && (e.wallboxAussen || e.wallboxMeter > 10)) push('Wallbox', 'Typ 2', `${e.wallboxAussen ? 'Wallbox im Außenbereich' : `Leitung ${String(e.wallboxMeter).replace('.', ',')} m`}: Ableiter Typ 2 vor der Wallbox (bzw. in der Unterverteilung davor).`, 'Überspannungsschutz Typ 2 3+NPE (Aufputzgehäuse)', 1, e.wallboxAussen ? 'pflicht' : 'empfohlen');
  if (e.sat) {
    push('Sat-Antenne', 'Erdung + Koax-Schutz', 'Antennenanlage erden bzw. in den Potentialausgleich einbeziehen (DIN EN 60728-11), Überspannungsschutz für die Koaxleitungen am Eintritt.', 'Potentialausgleichsschiene Antenne mit Überspannungsschutz für Koaxleitungen', 1);
    push('Sat-Antenne', 'Erdungsleiter', 'Erdungsleiter vom Mast zur Haupterdungsschiene.', 'Erdungsleiter H07V-K 16 mm² für Antennenmast', 15, 'pflicht');
  }
  if (e.daten) push('Datennetz (Patchfeld/Router)', 'Feinschutz Daten', 'Leitungen von außen (z. B. zu Kameras, Nebengebäuden) und der Router-Anschluss: Überspannungsschutz für Datenleitungen.', 'Überspannungsschutz für Datenleitung RJ45 (Cat. 6)', 1, 'empfohlen');
  if (e.telefon) push('Hausanschluss Telefon/DSL', 'Feinschutz TK', 'Telefon- bzw. DSL-Leitung am Eintritt schützen.', 'Überspannungsschutz für TK-Leitung (TAE/DSL)', 1, 'empfohlen');
  if (e.endgeraete) push('Empfindliche Endgeräte', 'Typ 3', 'Geräte mehr als 10 m vom nächsten Ableiter Typ 2 (z. B. TV, Computer, Heizungssteuerung): Geräteschutz Typ 3.', 'Überspannungsschutz Typ 3 (Steckdosenadapter oder Einbau)', e.endgeraete, 'empfohlen');
  const hinweise = [
    'Bei neuen Anlagen und wesentlichen Änderungen ist Überspannungsschutz nach DIN VDE 0100-443 in der Regel vorzusehen; verzichtet werden darf nur nach einer Risikobewertung.',
  ];
  if (e.gebaeude !== 'wohn') hinweise.push(`${GEBAEUDE[e.gebaeude].name}: Überspannungsschutz ist hier zwingend, weil Folgen für Menschen, öffentliche Einrichtungen oder Betriebe betroffen sind.`);
  if (e.blitzschutz) hinweise.push('Äußerer Blitzschutz: Ableiter Typ 1 vorzählerseitig nur nach Freigabe des Netzbetreibers (VDE-AR-N 4100); Blitzschutzpotentialausgleich aller eingeführten Leitungen.');
  hinweise.push('Anschlussleitungen der Ableiter so kurz wie möglich (Summe höchstens 0,5 m), Querschnitt nach Herstellerangabe; Vorsicherung nach Datenblatt.');
  const material = [];
  for (const x of m) {
    const f = material.find((y) => y.bezeichnung === x.artikel);
    if (f) f.menge += x.menge; else material.push({ art: 'material', bezeichnung: x.artikel, einheit: /Erdungsleiter/.test(x.artikel) ? 'm' : 'Stk.', menge: x.menge, status: x.status });
  }
  const std = Math.round((m.filter((x) => !/Erdungsleiter/.test(x.artikel)).reduce((n, x) => n + x.menge, 0) * 0.5 + 0.5) * 2) / 2;
  material.push({ art: 'arbeit', bezeichnung: 'Überspannungsschutz einbauen und anschließen, Potentialausgleich, Dokumentation', einheit: 'Std.', menge: std });
  return { eingabe: e, massnahmen: m, pflicht: m.filter((x) => x.status === 'pflicht').length, empfohlen: m.filter((x) => x.status === 'empfohlen').length, material, hinweise };
}

export function mitUesPositionen(positionen = [], r, { preise = {}, stundensatz = 0, mitEmpfohlen = true, id = (i) => `ue${i}` } = {}) {
  const neu = r.material.filter((x) => mitEmpfohlen || x.status !== 'empfohlen').map((x, i) => ({ id: id(i), art: x.art, bezeichnung: x.bezeichnung, einheit: x.einheit, menge: x.menge, beschreibung: 'Überspannungsschutz DIN VDE 0100-443/-534', einzelpreis: x.art === 'arbeit' ? Number(stundensatz) || 0 : Number(preise[x.bezeichnung]) || 0, quelle: 'Überspannungsschutz-Check', uesAus: true }));
  const rest = positionen.filter((p) => !p.uesAus);
  const nl = rest.findIndex((p) => p.art === 'nachlass');
  return nl < 0 ? [...rest, ...neu] : [...rest.slice(0, nl), ...neu, ...rest.slice(nl)];
}

/** Vorschlag aus Projekt: Unterverteiler aus dem Leitungsbedarf, PV, Wallbox, Datennetz. */
export function uesVorschlag(p = {}) {
  const lb = p.leitungsbedarf?.eingabe || {};
  return {
    unterverteiler: (lb.verteiler || []).map((v) => ({ name: v.name, meter: v.entfernung })),
    pv: !!p.pvRechnung,
    wallbox: (lb.wallboxen || []).length > 0,
    wallboxMeter: (lb.wallboxen || [])[0]?.entfernung || 15,
    daten: !!p.datennetz || (lb.raeume || []).some((r) => Number(r.daten) > 0),
  };
}
