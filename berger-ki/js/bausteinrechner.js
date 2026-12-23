// Bausteinrechner: Preis einer Leistung (z. B. „Steckdose setzen“) aus
// Arbeitszeit, Rüstzeit, Fahrt, Material und Zuschlägen – als
// Zuschlagskalkulation wie im Stundensatz-Rechner:
//   Selbstkosten = Lohn (Kostensatz × Stunden) + Fahrt + Material (EK + MGK) + Sonstiges
//   Wagnis = Selbstkosten × Wagnis-%
//   Gewinn = (Selbstkosten + Wagnis) × Gewinn-%
//   Netto  = Selbstkosten + Wagnis + Gewinn
// Rüstzeit, Fahrt und Entsorgung fallen je Auftrag an und werden auf die
// Menge verteilt. Reine Logik (tests/bausteinrechner.test.mjs).

const zahl = (v, d = 0) => {
  if (v === '' || v === null || v === undefined) return d;
  if (typeof v === 'number') return Number.isFinite(v) ? v : d;
  const s = String(v).trim().replace(/\s/g, '');
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  return Number.isFinite(n) ? n : d;
};
const r2 = (n) => Math.round(n * 100) / 100;
const r4 = (n) => Math.round(n * 10000) / 10000;
const txt = (v, n) => String(v ?? '').trim().slice(0, n);

export const BR_STANDARD = {
  menge: 1, minuten: 20, ruestMinuten: 0, erschwernis: 0,
  fahrtMinuten: 0, personen: 1, km: 0, kmSatz: 0.5,
  kleinmaterial: 0, entsorgung: 0,
  kostensatz: 50, mgk: 15, wagnis: 3, gewinn: 10,
};

const GRENZEN = {
  menge: [0.0001, 100000], minuten: [0, 100000], ruestMinuten: [0, 10000], erschwernis: [0, 300],
  fahrtMinuten: [0, 2000], personen: [1, 50], km: [0, 5000], kmSatz: [0, 10],
  kleinmaterial: [0, 100000], entsorgung: [0, 1000000],
  kostensatz: [0, 1000], mgk: [0, 200], wagnis: [0, 100], gewinn: [0, 200],
};

const NAMEN = {
  menge: 'Menge', minuten: 'Arbeitszeit', ruestMinuten: 'Rüstzeit', erschwernis: 'Erschwernis',
  fahrtMinuten: 'Fahrtzeit', personen: 'Personen', km: 'Kilometer', kmSatz: 'Kosten je km',
  kleinmaterial: 'Kleinmaterial', entsorgung: 'Entsorgung',
  kostensatz: 'Kostensatz Lohn', mgk: 'Materialgemeinkosten', wagnis: 'Wagnis', gewinn: 'Gewinn',
};

/** Eingaben prüfen (Formular oder gespeicherter Stand). */
export function brEingabe(e = {}) {
  const raus = {};
  for (const [k, [min, max]] of Object.entries(GRENZEN)) {
    const n = zahl(e[k], BR_STANDARD[k]);
    if (n < min || n > max) throw new Error(`${NAMEN[k]}: bitte einen Wert zwischen ${String(min).replace('.', ',')} und ${String(max).replace('.', ',')} eingeben.`);
    raus[k] = n;
  }
  raus.personen = Math.round(raus.personen);
  // Lohngruppe aus dem Stundensatz-Rechner (Kostensatz kommt von dort)
  if (e.lohngruppe) raus.lohngruppe = txt(e.lohngruppe, 30);
  raus.material = (Array.isArray(e.material) ? e.material : [])
    .map((m) => ({ bezeichnung: txt(m.bezeichnung, 200), menge: zahl(m.menge, 1), einheit: txt(m.einheit, 12) || 'Stk.', ek: zahl(m.ek, 0) }))
    .filter((m) => m.bezeichnung || m.ek > 0)
    .slice(0, 50);
  for (const m of raus.material) {
    if (!m.bezeichnung) throw new Error('Bitte jedes Material benennen.');
    if (!(m.menge > 0)) throw new Error(`„${m.bezeichnung}“: Menge muss größer als 0 sein.`);
    if (m.ek < 0 || m.ek > 1000000) throw new Error(`„${m.bezeichnung}“: ungültiger Einkaufspreis.`);
  }
  return raus;
}

/**
 * Kostensatz je Lohnstunde (ohne Wagnis und Gewinn): aus dem Ergebnis des
 * Stundensatz-Rechners, sonst aus dem Stundensatz zurückgerechnet.
 */
export function kostensatzVorschlag({ selbstkosten, stundensatz, wagnis = BR_STANDARD.wagnis, gewinn = BR_STANDARD.gewinn } = {}) {
  if (Number(selbstkosten) > 0) return { satz: r2(Number(selbstkosten)), quelle: 'rechner' };
  if (Number(stundensatz) > 0) return { satz: r2(Number(stundensatz) / (1 + wagnis / 100) / (1 + gewinn / 100)), quelle: 'stundensatz' };
  return { satz: BR_STANDARD.kostensatz, quelle: 'standard' };
}

/** Die Rechnung. steuersatz (z. B. 19) nur für den Bruttopreis. */
export function bausteinRechnung(eingabe = {}, { steuersatz = 19, stundensatz = 0 } = {}) {
  const e = brEingabe(eingabe);
  const n = e.menge;
  const faktorErschwernis = 1 + e.erschwernis / 100;
  const stdMontage = (e.minuten * n * faktorErschwernis) / 60;
  const stdRuest = e.ruestMinuten / 60;
  const stdFahrt = (e.fahrtMinuten * e.personen) / 60;
  const stunden = stdMontage + stdRuest + stdFahrt;

  const lohn = (stdMontage + stdRuest) * e.kostensatz;
  const fahrtZeit = stdFahrt * e.kostensatz;
  const fahrtKm = e.km * e.kmSatz;
  const materialEk = e.material.reduce((s, m) => s + m.menge * m.ek, 0) * n + e.kleinmaterial * n;
  const mgk = materialEk * (e.mgk / 100);
  const material = materialEk + mgk;
  const sonstiges = e.entsorgung;
  const selbstkosten = lohn + fahrtZeit + fahrtKm + material + sonstiges;
  const wagnis = selbstkosten * (e.wagnis / 100);
  const gewinn = (selbstkosten + wagnis) * (e.gewinn / 100);
  const netto = selbstkosten + wagnis + gewinn;
  const zuschlag = (1 + e.wagnis / 100) * (1 + e.gewinn / 100);
  // Was je Arbeitsstunde übrig bleibt, wenn man Material-EK, km und Entsorgung abzieht
  const erloesJeStunde = stunden > 0 ? (netto - materialEk - fahrtKm - sonstiges) / stunden : 0;

  return {
    eingabe: e,
    menge: n,
    stunden: { montage: r4(stdMontage), ruest: r4(stdRuest), fahrt: r4(stdFahrt), gesamt: r4(stunden), jeEinheit: r4(stunden / n) },
    lohn: r2(lohn), fahrtZeit: r2(fahrtZeit), fahrtKm: r2(fahrtKm), fahrt: r2(fahrtZeit + fahrtKm),
    materialEk: r2(materialEk), mgk: r2(mgk), material: r2(material), sonstiges: r2(sonstiges),
    selbstkosten: r2(selbstkosten), wagnis: r2(wagnis), gewinn: r2(gewinn),
    netto: r2(netto), jeEinheit: r2(netto / n),
    brutto: r2(netto * (1 + (Number(steuersatz) || 0) / 100)), bruttoJeEinheit: r2((netto / n) * (1 + (Number(steuersatz) || 0) / 100)),
    // Anteile am Nettopreis (inkl. Zuschläge) für den Balken
    anteile: { arbeit: r2((lohn + fahrtZeit) * zuschlag), material: r2(material * zuschlag), fahrt: r2(fahrtKm * zuschlag), sonstiges: r2(sonstiges * zuschlag) },
    zuschlag,
    verkaufssatz: r2(e.kostensatz * zuschlag),
    erloesJeStunde: r2(erloesJeStunde),
    unterStundensatz: Number(stundensatz) > 0 && stunden > 0 && erloesJeStunde < Number(stundensatz) - 0.005,
  };
}

/**
 * Daraus einen Leistungsbaustein machen (Bestandteile je Einheit, Preise fest
 * inkl. Zuschläge). Rüstzeit, Fahrt und Entsorgung anteilig je Einheit.
 */
export function bausteinAusRechnung(r, { titel, einheit = 'Stk.', gruppe = '' } = {}) {
  const e = r.eingabe;
  const n = r.menge;
  const z = r.zuschlag;
  const satz = r2(e.kostensatz * z);
  const vk = (ek) => r2(ek * (1 + e.mgk / 100) * z);
  const teile = e.material.map((m) => ({ art: 'material', bezeichnung: m.bezeichnung, menge: m.menge, einheit: m.einheit, preis: vk(m.ek) }));
  if (e.kleinmaterial > 0) teile.push({ art: 'material', bezeichnung: 'Kleinmaterial, Befestigung', menge: 1, einheit: 'psch.', preis: vk(e.kleinmaterial) });
  const stdArbeit = (r.stunden.montage + r.stunden.ruest) / n;
  if (stdArbeit > 0) teile.push({ art: 'arbeit', bezeichnung: r.stunden.ruest > 0 ? 'Montage inkl. Rüstzeit' : 'Montage', menge: r4(stdArbeit), einheit: 'Std.', preis: satz, eigenerSatz: true });
  if (r.stunden.fahrt > 0) teile.push({ art: 'arbeit', bezeichnung: n > 1 ? 'Fahrtzeit (anteilig)' : 'Fahrtzeit', menge: r4(r.stunden.fahrt / n), einheit: 'Std.', preis: satz, eigenerSatz: true });
  if (r.fahrtKm > 0) teile.push({ art: 'sonstiges', bezeichnung: n > 1 ? 'Fahrtkosten (anteilig)' : 'Fahrtkosten', menge: 1, einheit: 'psch.', preis: r2((r.fahrtKm * z) / n) });
  if (r.sonstiges > 0) teile.push({ art: 'sonstiges', bezeichnung: n > 1 ? 'Entsorgung (anteilig)' : 'Entsorgung', menge: 1, einheit: 'psch.', preis: r2((r.sonstiges * z) / n) });
  if (!teile.length) throw new Error('Nichts zu übernehmen – bitte Arbeitszeit oder Material eintragen.');
  return { titel: txt(titel, 120), einheit: txt(einheit, 12) || 'Stk.', gruppe: txt(gruppe, 60), teile };
}

// ---------------------------------------------------------------------------
// Bausteine sammelweise neu kalkulieren: alle mit dem Rechner erstellten
// Bausteine (b.kalkulation) mit den aktuellen Zuschlägen und – wo eine
// Artikelnummer hinterlegt ist – den aktuellen Einkaufspreisen.
// ---------------------------------------------------------------------------
export const BR_ZUSCHLAEGE = { kostensatz: 'Kostensatz Lohn', kmSatz: 'Kosten je km', mgk: 'Materialgemeinkosten', wagnis: 'Wagnis', gewinn: 'Gewinn' };

/**
 * Neue Kalkulation eines Bausteins. vorgaben = { kostensatz, kmSatz, mgk, wagnis, gewinn }
 * (fehlende bleiben wie im Baustein), artikel(m) → { ek } | null für Material mit
 * Artikelnummer, preisVon(b) → aktueller Preis je Einheit (bausteinPreis).
 * Liefert null für Bausteine ohne Rechner-Kalkulation.
 */
export function bausteinNeuKalkulation(b, { vorgaben = {}, artikel = null, ekAktualisieren = true, preisVon = null, steuersatz = 19, kostensatzFuer = null } = {}) {
  if (!b?.kalkulation) return null;
  const k = b.kalkulation;
  const zuschlagAenderungen = [];
  const neu = { ...k };
  // Bausteine mit Lohngruppe nehmen den aktuellen Kostensatz ihrer Gruppe
  const gruppe = k.lohngruppe && kostensatzFuer ? kostensatzFuer(k.lohngruppe) : null;
  for (const f of Object.keys(BR_ZUSCHLAEGE)) {
    const wert = f === 'kostensatz' && gruppe ? gruppe.kostensatz : (vorgaben[f] === undefined || vorgaben[f] === null || vorgaben[f] === '' ? null : zahl(vorgaben[f], k[f]));
    if (wert === null) continue;
    if (zahl(k[f], BR_STANDARD[f]) !== wert) zuschlagAenderungen.push({ feld: f, name: f === 'kostensatz' && gruppe ? `Kostensatz ${gruppe.name}` : BR_ZUSCHLAEGE[f], alt: zahl(k[f], BR_STANDARD[f]), neu: wert });
    neu[f] = wert;
  }
  const lohngruppeFehlt = !!k.lohngruppe && !!kostensatzFuer && !gruppe;
  const ekAenderungen = [];
  neu.material = (k.material || []).map((m) => {
    if (!ekAktualisieren || !m.artikelNr || !artikel) return { ...m };
    const a = artikel(m);
    if (!a || !(a.ek > 0)) return { ...m };
    const ek = r4(a.ek);
    if (Math.abs(ek - zahl(m.ek, 0)) >= 0.005) ekAenderungen.push({ bezeichnung: m.bezeichnung, alt: zahl(m.ek, 0), neu: ek });
    return { ...m, ek };
  });
  try {
    const r = bausteinRechnung(neu, { steuersatz });
    const e = bausteinAusRechnung(r, { titel: b.titel, einheit: b.einheit, gruppe: b.gruppe });
    const alt = preisVon ? preisVon(b) : null;
    const neuPreis = preisVon ? preisVon({ ...b, teile: e.teile }) : r.jeEinheit;
    const altPreis = alt ?? null;
    return {
      id: b.id, titel: b.titel, einheit: b.einheit || 'Stk.',
      alt: altPreis, neu: neuPreis,
      diff: altPreis == null ? null : r2(neuPreis - altPreis),
      prozent: altPreis > 0 ? r2(((neuPreis - altPreis) / altPreis) * 100) : null,
      eingabe: { ...r.eingabe, material: r.eingabe.material.map((m, i) => ({ ...m, ...(neu.material[i]?.artikelNr ? { artikelNr: neu.material[i].artikelNr, lieferant: neu.material[i].lieferant || '', ...(neu.material[i].lieferantId ? { lieferantId: neu.material[i].lieferantId } : {}) } : {}) })) },
      teile: e.teile,
      zuschlagAenderungen, ekAenderungen,
      ...(gruppe ? { lohngruppe: gruppe.name } : {}),
      ...(lohngruppeFehlt ? { hinweis: 'Lohngruppe nicht mehr im Stundensatz-Rechner – mit dem Kostensatz oben gerechnet' } : {}),
      geaendert: Math.abs((neuPreis ?? 0) - (altPreis ?? 0)) >= 0.005 || zuschlagAenderungen.length > 0 || ekAenderungen.length > 0,
    };
  } catch (err) {
    return { id: b.id, titel: b.titel, einheit: b.einheit || 'Stk.', fehler: err.message };
  }
}

/** Alle Bausteine mit Rechner-Kalkulation, größte Preisänderung zuerst. */
export function bausteineNeuKalkulieren(liste = [], opts = {}) {
  return liste.filter((b) => b && !b._geloescht && b.kalkulation)
    .map((b) => bausteinNeuKalkulation(b, opts))
    .filter(Boolean)
    .sort((a, b) => Math.abs(b.diff || 0) - Math.abs(a.diff || 0) || String(a.titel).localeCompare(String(b.titel), 'de'));
}
