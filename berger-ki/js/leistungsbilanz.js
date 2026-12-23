// Berger KI Software - Leistungsbilanz Hausanschluss: Gleichzeitigkeit der
// Wohnungen (Richtwerte in Anlehnung an DIN 18015-1) plus große Verbraucher
// (Wallbox, Wärmepumpe, Durchlauferhitzer, Sauna, Klima …) mit eigenem
// Gleichzeitigkeitsfaktor; reicht die Hausanschlusssicherung, Einspeisung PV.
// Reine Logik (tests/leistungsbilanz.test.mjs).

const zahl = (v, d = 0) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : d;
};

/**
 * Bemessungsleistung in kW für n Wohnungen (Richtwerte nach dem Diagramm der
 * DIN 18015-1): ohne elektrische Warmwasserbereitung für Bad/Dusche und mit
 * Durchlauferhitzer. Zwischenwerte linear.
 */
const KURVE_OHNE = [[1, 14.5], [2, 23], [3, 29], [4, 34], [5, 38], [6, 42], [8, 48], [10, 53], [15, 64], [20, 73], [30, 89], [40, 102], [50, 114], [100, 165]];
const KURVE_DLE = [[1, 34], [2, 44], [3, 51], [4, 57], [5, 62], [6, 66], [8, 74], [10, 81], [15, 96], [20, 108], [30, 130], [40, 148], [50, 165], [100, 240]];

export function wohnungsLeistung(n, mitDle = false) {
  const k = mitDle ? KURVE_DLE : KURVE_OHNE;
  if (!(n > 0)) return 0;
  if (n >= k[k.length - 1][0]) return Math.round(k[k.length - 1][1] * (n / k[k.length - 1][0]) * 10) / 10;
  for (let i = 1; i < k.length; i++) {
    const [n1, p1] = k[i - 1];
    const [n2, p2] = k[i];
    if (n <= n2) return Math.round((p1 + ((p2 - p1) * (n - n1)) / (n2 - n1)) * 10) / 10;
  }
  return k[0][1];
}

export const VERBRAUCHER = {
  wallbox: { name: 'Wallbox', kw: 11, g: 1, steuerbar: true },
  waermepumpe: { name: 'Wärmepumpe (mit Heizstab)', kw: 9, g: 1, steuerbar: true },
  klima: { name: 'Klimaanlage', kw: 3.5, g: 1, steuerbar: true },
  speicher: { name: 'Batteriespeicher (Netzladung)', kw: 5, g: 0, steuerbar: true },
  sauna: { name: 'Sauna', kw: 9, g: 1, steuerbar: false },
  pool: { name: 'Pool/Whirlpool', kw: 3, g: 0.5, steuerbar: false },
  sonstiges: { name: 'Sonstiges', kw: 0, g: 1, steuerbar: false },
};
export const HAK_SICHERUNGEN = [35, 50, 63, 80, 100, 125, 160];

export function lbilEingabe(e = {}) {
  const we = Math.max(1, Math.min(100, Math.round(zahl(e.wohnungen, 1))));
  return {
    wohnungen: we,
    dle: !!e.dle,
    hak: HAK_SICHERUNGEN.includes(Number(e.hak)) ? Number(e.hak) : 63,
    cosPhi: Math.max(0.8, Math.min(1, zahl(e.cosPhi, 0.95))),
    lastmanagement: !!e.lastmanagement,
    lmGrenze: Math.max(0, zahl(e.lmGrenze, 0)), // kW für alle Wallboxen zusammen
    pvKwp: Math.max(0, zahl(e.pvKwp, 0)),
    wrKva: Math.max(0, zahl(e.wrKva, 0)),
    verbraucher: (Array.isArray(e.verbraucher) ? e.verbraucher : []).slice(0, 40).map((v) => {
      const typ = VERBRAUCHER[v.typ] ? v.typ : 'sonstiges';
      return {
        id: String(v.id || ''), typ, name: String(v.name || VERBRAUCHER[typ].name).slice(0, 60),
        anzahl: Math.max(0, Math.min(50, Math.round(zahl(v.anzahl, 1)))),
        kw: Math.max(0, Math.min(500, zahl(v.kw, VERBRAUCHER[typ].kw))),
        g: Math.max(0, Math.min(1, zahl(v.g, VERBRAUCHER[typ].g))),
        phasen: Number(v.phasen) === 1 ? 1 : 3,
      };
    }),
  };
}

/** Gleichzeitigkeit mehrerer Wallboxen ohne Lastmanagement (Richtwert). */
export function wallboxG(n) {
  if (n <= 2) return 1;
  if (n <= 5) return 0.9;
  if (n <= 10) return 0.75;
  return 0.6;
}

const strom = (kw, cos) => (kw * 1000) / (Math.sqrt(3) * 400 * cos);

export function leistungsbilanz(eingabe) {
  const e = lbilEingabe(eingabe);
  const zeilen = [];
  const grund = wohnungsLeistung(e.wohnungen, e.dle);
  zeilen.push({ name: `${e.wohnungen} Wohnung${e.wohnungen > 1 ? 'en' : ''}${e.dle ? ' mit Durchlauferhitzer' : ''}`, installiert: null, g: null, kw: grund, hinweis: 'Richtwert DIN 18015-1' });
  const hinweise = [];
  const wbAnz = e.verbraucher.filter((v) => v.typ === 'wallbox').reduce((n, v) => n + v.anzahl, 0);
  const wbSumme = e.verbraucher.filter((v) => v.typ === 'wallbox').reduce((n, v) => n + v.anzahl * v.kw, 0);
  let wbKw = 0;
  for (const v of e.verbraucher) {
    if (!v.anzahl || !v.kw) continue;
    const inst = v.anzahl * v.kw;
    let g = v.g;
    if (v.typ === 'wallbox') g = Math.min(g, wallboxG(wbAnz));
    let kw = inst * g;
    if (v.typ === 'wallbox') wbKw += kw;
    zeilen.push({ id: v.id, typ: v.typ, name: `${v.anzahl > 1 ? `${v.anzahl} × ` : ''}${v.name}`, installiert: Math.round(inst * 10) / 10, g: Math.round(g * 100) / 100, kw: Math.round(kw * 10) / 10 });
    if (v.phasen === 1 && v.kw > 4.6) hinweise.push(`${v.name}: einphasig über 4,6 kVA – Schieflast, beim Netzbetreiber nur in Ausnahmen zulässig (VDE-AR-N 4100).`);
  }
  if (e.lastmanagement && wbAnz && e.lmGrenze > 0 && e.lmGrenze < wbKw) {
    const z = zeilen.filter((x) => x.typ === 'wallbox');
    const faktor = e.lmGrenze / wbKw;
    for (const x of z) x.kw = Math.round(x.kw * faktor * 10) / 10;
    zeilen.push({ name: `Lastmanagement Wallboxen auf ${String(e.lmGrenze).replace('.', ',')} kW begrenzt`, installiert: null, g: null, kw: 0, hinweis: '' });
    wbKw = e.lmGrenze;
  }
  const summe = Math.round(zeilen.reduce((n, x) => n + x.kw, 0) * 10) / 10;
  const i = Math.round(strom(summe, e.cosPhi) * 10) / 10;
  const auslastung = Math.round((i / e.hak) * 100);
  const empfehlung = HAK_SICHERUNGEN.find((h) => h >= i * 1.0) || null;
  const pvEinspeisung = e.wrKva || e.pvKwp;
  const iPv = Math.round(strom(pvEinspeisung, 1) * 10) / 10;
  const steuerbar = e.verbraucher.filter((v) => VERBRAUCHER[v.typ].steuerbar && v.typ !== 'speicher' && v.kw > 4.2);
  if (auslastung > 100) hinweise.push(`Gleichzeitige Leistung ${String(i).replace('.', ',')} A übersteigt die Hausanschlusssicherung ${e.hak} A – Leistungserhöhung beim Netzbetreiber beantragen${wbAnz && !e.lastmanagement ? ' oder Lastmanagement für die Wallboxen vorsehen' : ''}.`);
  else if (auslastung > 85) hinweise.push('Auslastung über 85 % – Reserve gering, Lastmanagement oder Leistungserhöhung prüfen.');
  if (steuerbar.length) hinweise.push(`Steuerbare Verbrauchseinrichtungen über 4,2 kW (${steuerbar.map((v) => v.name).join(', ')}): Anmeldung nach § 14a EnWG beim Netzbetreiber, Steuerung über Steuerbox/Smart-Meter-Gateway.`);
  if (wbAnz) hinweise.push(`Wallboxen beim Netzbetreiber anmelden; über 12 kVA je Ladepunkt (${String(Math.round(wbSumme * 10) / 10).replace('.', ',')} kW gesamt) vorher Zustimmung einholen.`);
  if (e.dle) hinweise.push('Durchlauferhitzer über 12 kVA brauchen die Zustimmung des Netzbetreibers.');
  if (pvEinspeisung && iPv > e.hak) hinweise.push(`Einspeisung ${String(iPv).replace('.', ',')} A über der Hausanschlusssicherung – Netzverträglichkeitsprüfung beim Netzbetreiber.`);
  if (pvEinspeisung > 30) hinweise.push('PV über 30 kVA: Netz- und Anlagenschutz (NA-Schutz) als zentraler Schutz nach VDE-AR-N 4105.');
  return { eingabe: e, zeilen, summe, strom: i, auslastung, empfehlung, pvEinspeisung, iPv, hinweise };
}

/** Vorschlag aus Leitungsbedarf und PV-Rechner. */
export function lbilVorschlag({ leitungsbedarf, pvRechnung, waermepumpe, klima } = {}) {
  const lb = leitungsbedarf?.eingabe || {};
  const verbraucher = [];
  for (const w of lb.wallboxen || []) verbraucher.push({ id: `wb:${w.id}`, typ: 'wallbox', name: w.name || 'Wallbox', anzahl: 1, kw: Number(w.leistung) === 22 ? 22 : 11, g: 1, phasen: 3 });
  if (zahl(waermepumpe?.pElektrisch) > 0) verbraucher.push({ id: 'wp', typ: 'waermepumpe', name: `Wärmepumpe ${waermepumpe.nenn || ''} kW (mit Heizstab)`.replace('  ', ' '), anzahl: 1, kw: zahl(waermepumpe.pElektrisch), g: 1, phasen: 3 });
  if (zahl(klima?.pElektrisch) > 0) verbraucher.push({ id: 'klima', typ: 'klima', name: 'Klimaanlage', anzahl: 1, kw: zahl(klima.pElektrisch), g: 1, phasen: zahl(klima.pElektrisch) > 4.6 ? 3 : 1 });
  const pv = pvRechnung?.eingabe || {};
  if (zahl(pv.speicher) > 0) verbraucher.push({ id: 'speicher', typ: 'speicher', name: 'Batteriespeicher (Netzladung)', anzahl: 1, kw: Math.min(10, Math.round(zahl(pv.speicher) / 2 * 10) / 10), g: 0, phasen: 3 });
  return { wohnungen: 1, dle: false, hak: 63, verbraucher, pvKwp: zahl(pv.kwp) || '', wrKva: '' };
}
