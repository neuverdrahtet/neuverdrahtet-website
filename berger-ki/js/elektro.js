// Berger KI Software - Elektro-Rechner: Spannungsfall/Querschnitt und
// Metallzuschlag (Kupfer) für Kabel und Leitungen.
// Richtwerte zur eigenen Kalkulation; ersetzen keine Bemessung nach DIN VDE.
// Reine Logik (tests/elektro.test.mjs).

export const QUERSCHNITTE = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];
/** Leitfähigkeit κ in m/(Ω·mm²) bei 20 °C. */
export const LEITER = { cu: { name: 'Kupfer', kappa: 56 }, al: { name: 'Aluminium', kappa: 35 } };
export const NETZE = { '1': { name: 'Wechselstrom 230 V', spannung: 230, faktor: 2 }, '3': { name: 'Drehstrom 400 V', spannung: 400, faktor: Math.sqrt(3) } };
/** Üblicher Richtwert: 3 % vom Zähler bis zum Verbraucher (DIN 18015-1). */
export const SPANNUNGSFALL_GRENZE = 3;

const zahl = (v) => (typeof v === 'number' ? v : Number(String(v ?? '').trim().replace(/\s/g, '').replace(',', '.')));
const r = (n, s = 2) => Math.round(n * 10 ** s) / 10 ** s;

/** Eingabe prüfen: Länge (einfach, m), Strom (A) oder Leistung (W), Netz, Leiter, cos φ, Grenze. */
export function sfEingabe(e = {}) {
  const netz = NETZE[String(e.netz || '1')] ? String(e.netz || '1') : '1';
  const leiter = LEITER[e.leiter] ? e.leiter : 'cu';
  const laenge = zahl(e.laenge);
  if (!(laenge > 0) || laenge > 5000) throw new Error('Bitte die Leitungslänge (einfache Strecke) in Metern angeben.');
  const cosphi = e.cosphi === undefined || e.cosphi === '' ? 1 : zahl(e.cosphi);
  if (!(cosphi > 0) || cosphi > 1) throw new Error('cos φ bitte zwischen 0,1 und 1.');
  const grenze = e.grenze === undefined || e.grenze === '' ? SPANNUNGSFALL_GRENZE : zahl(e.grenze);
  if (!(grenze > 0) || grenze > 20) throw new Error('Grenze bitte zwischen 0,1 und 20 %.');
  let strom = e.strom === undefined || e.strom === '' ? NaN : zahl(e.strom);
  const leistung = e.leistung === undefined || e.leistung === '' ? NaN : zahl(e.leistung);
  const { spannung } = NETZE[netz];
  if (!(strom > 0) && leistung > 0) strom = netz === '3' ? leistung / (Math.sqrt(3) * spannung * cosphi) : leistung / (spannung * cosphi);
  if (!(strom > 0) || strom > 2000) throw new Error('Bitte den Strom (A) oder die Leistung (W) angeben.');
  const querschnitt = e.querschnitt === undefined || e.querschnitt === '' ? null : zahl(e.querschnitt);
  if (querschnitt !== null && !(querschnitt > 0)) throw new Error('Querschnitt bitte in mm² angeben.');
  return { netz, leiter, laenge, cosphi, grenze, strom: r(strom, 2), querschnitt };
}

/** Spannungsfall in V und % für einen Querschnitt. */
export function spannungsfall({ netz = '1', leiter = 'cu', laenge, strom, cosphi = 1, querschnitt }) {
  const { faktor, spannung } = NETZE[netz];
  const du = (faktor * laenge * strom * cosphi) / (LEITER[leiter].kappa * querschnitt);
  return { volt: r(du, 2), prozent: r((du / spannung) * 100, 2) };
}

/**
 * Rechnung: Spannungsfall beim gewählten Querschnitt und kleinster Querschnitt
 * aus der Normreihe, der die Grenze einhält. Strombelastbarkeit und Absicherung
 * sind gesondert zu prüfen.
 */
export function sfRechnung(eingabe) {
  const e = sfEingabe(eingabe);
  const tabelle = QUERSCHNITTE.map((q) => ({ querschnitt: q, ...spannungsfall({ ...e, querschnitt: q }) }));
  const vorschlag = tabelle.find((x) => x.prozent <= e.grenze) || null;
  const gewaehlt = e.querschnitt ? { querschnitt: e.querschnitt, ...spannungsfall(e), ok: spannungsfall(e).prozent <= e.grenze } : null;
  // Größte Länge, die beim gewählten (sonst vorgeschlagenen) Querschnitt die Grenze einhält
  const q = gewaehlt?.querschnitt || vorschlag?.querschnitt;
  const maxLaenge = q ? Math.floor((e.grenze / 100) * NETZE[e.netz].spannung * LEITER[e.leiter].kappa * q / (NETZE[e.netz].faktor * e.strom * e.cosphi)) : null;
  return { eingabe: e, gewaehlt, vorschlag, tabelle: tabelle.slice(0, Math.min(tabelle.length, Math.max(4, tabelle.indexOf(vorschlag) + 3))), maxLaenge };
}

// ---------------------------------------------------------------------------
// Metallzuschlag (Kupfer)
// ---------------------------------------------------------------------------
/** Kupfer je mm² und km: 8,9 kg (Dichte). Herstellerangaben („Kupferzahl“) gehen vor. */
export const CU_KG_JE_MM2_KM = 8.9;
export const KUPFER_BASIS = 150; // €/100 kg, in vielen Kabelpreislisten enthalten

const KABEL = /(\d{1,2})\s*[x×*G]\s*(\d{1,3}(?:[.,]\d{1,2})?)(?!\d)/i;
const KABELWORT = /\b(NYM|NYY|NHXH|NHXMH|N2XH|N2XY|NYCWY|N2XCH|H0[57][A-Z0-9-]*|J-?Y\(?ST\)?Y|YSLY|JZ|OZ|ÖLFLEX|OELFLEX|LIYY|LIYCY|KABEL|LEITUNG|MANTELLEITUNG|ERDKABEL)/i;

/** Adern × Querschnitt aus der Bezeichnung (z. B. „NYM-J 3x1,5“) oder null. */
export function kabelAus(bezeichnung) {
  const t = String(bezeichnung || '');
  if (!KABELWORT.test(t)) return null;
  const m = t.match(KABEL);
  if (!m) return null;
  const adern = Number(m[1]);
  const querschnitt = Number(m[2].replace(',', '.'));
  if (!(adern >= 1 && adern <= 61) || !QUERSCHNITTE.concat([0.5, 0.75, 1]).includes(querschnitt)) return null;
  return { adern, querschnitt, kupferzahl: r(adern * querschnitt * CU_KG_JE_MM2_KM, 1) };
}

const istMeter = (einheit) => /^(m|lfm|meter|lfd\.?\s*m)\.?$/i.test(String(einheit || '').trim());

/** Kabelpositionen (Einheit Meter) eines Projekts mit Kupferzahl. */
export function kabelPositionen(positionen = []) {
  return positionen.map((pos, index) => ({ pos, index, kabel: !pos.metallzuschlagFuer && istMeter(pos.einheit) ? kabelAus(pos.bezeichnung) : null }))
    .filter((x) => x.kabel && Number(x.pos.menge) > 0);
}

/** Zuschlag in € je Meter: kg/m × (Notiz − Basis) / 100, nie negativ. */
export function zuschlagJeMeter({ kupferzahl, notiz, basis = KUPFER_BASIS, bezugskosten = 0 }) {
  const kg = zahl(kupferzahl) / 1000;
  const n = zahl(notiz);
  const b = zahl(basis);
  if (!(kg > 0) || !(n > 0) || !(b >= 0)) return 0;
  const proM = (kg * Math.max(0, n - b)) / 100 * (1 + (zahl(bezugskosten) || 0) / 100);
  return r(proM, 4);
}

/**
 * Metallzuschlag-Positionen neu setzen: alte Zuschlagszeilen weg, je Kabel eine
 * Zeile direkt dahinter (Menge = Meter). `kupferzahlen` überschreibt je Positions-ID.
 */
export function mitMetallzuschlag(positionen, { notiz, basis = KUPFER_BASIS, bezugskosten = 0, kupferzahlen = {}, auswahl = null, uidFn = null, datum = '' }) {
  const n = zahl(notiz);
  if (!(n > 0) || n > 5000) throw new Error('Bitte die Kupfernotiz (DEL) in €/100 kg angeben.');
  const ohne = positionen.filter((p) => !p.metallzuschlagFuer);
  const raus = [];
  let anzahl = 0;
  let summe = 0;
  for (const pos of ohne) {
    raus.push(pos);
    const kabel = istMeter(pos.einheit) ? kabelAus(pos.bezeichnung) : null;
    if (!kabel || !(Number(pos.menge) > 0) || !pos.id || (auswahl && !auswahl.has(pos.id))) continue;
    const kupferzahl = zahl(kupferzahlen[pos.id] ?? pos.kupferzahl ?? kabel.kupferzahl);
    const proM = zuschlagJeMeter({ kupferzahl, notiz: n, basis, bezugskosten });
    if (!(proM > 0)) continue;
    const meter = Number(pos.menge);
    const einzelpreis = r(proM * meter, 2);
    if (!(einzelpreis > 0)) continue;
    const de = (x, st = 2) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: st }).format(x);
    raus.push({
      id: uidFn ? uidFn() : `${pos.id}-mz`, art: 'material', bezeichnung: `Metallzuschlag ${pos.bezeichnung}`.slice(0, 300),
      beschreibung: `${de(meter, 1)} m × ${de(proM, 4)} €/m · Kupfer ${de(kupferzahl, 1)} kg/km, Notiz ${de(n)} €/100 kg, Basis ${de(zahl(basis))} €/100 kg${datum ? `, Stand ${datum}` : ''}`,
      menge: 1, einheit: 'pauschal', einzelpreis, metallzuschlagFuer: pos.id, quelle: 'Metallzuschlag',
      ...(pos.abschnitt ? { abschnitt: pos.abschnitt } : {}),
    });
    anzahl += 1;
    summe += einzelpreis;
  }
  return { positionen: raus, anzahl, summe: r(summe, 2), entfernt: positionen.length - ohne.length };
}
