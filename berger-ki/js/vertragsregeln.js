// Vertragsregeln je Auftraggeber (Runde 31): Wartungspauschalen mit enthaltener
// Arbeitszeit und Anfahrt, erlaubte Zusatzkosten und Materialabrechnung,
// Freigabegrenzen, Bedingungen für Störungseinsätze, Dokumentationspflichten
// und Zahlungsziel. Vor der Rechnung prüft `abweichungen` den Beleg gegen die
// hinterlegten Regeln und erklärt jede mögliche Abweichung in einem Satz.
// Die Prüfung ist ein Hinweis – sie ändert keine Rechnung und sperrt nichts.
// Reine Logik (tests/vertragsregeln.test.mjs).

export const VR_HINWEIS = 'Prüft die Rechnung gegen die beim Auftraggeber hinterlegten Vertragsregeln. Maßgeblich ist der Vertrag selbst – die App kennt nur, was hier eingetragen ist.';

export const MATERIAL = { erlaubt: 'Material wird abgerechnet', freigabe: 'nur mit Freigabe des Auftraggebers', nein: 'nicht abrechenbar (in Pauschale enthalten)' };
export const DOKU = {
  fotos: 'Fotos vorher/nachher',
  unterschrift: 'Unterschrift vor Ort (Abnahme oder Regiebericht)',
  messprotokoll: 'Mess- bzw. Prüfprotokoll',
  arbeitsbericht: 'Arbeitsbericht / Regiebericht',
  auftragsnummer: 'Auftragsnummer des Auftraggebers auf der Rechnung',
};

const zahl = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const s = String(v ?? '').trim().replace(/\s|€/g, '');
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  return Number.isFinite(n) ? n : 0;
};
const cent = (n) => Math.round(n * 100) / 100;
const txt = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const euro = (n) => `${cent(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

/** Formular → gespeicherte Regeln. Pauschalen als Text: „Bezeichnung; Preis; Minuten; Anfahrt ja/nein“ je Zeile. */
export function regelnAusEingabe(d = {}) {
  const pauschalen = String(d.pauschalen || '').split(/\r?\n/).map((z) => z.split(';').map((x) => x.trim())).filter((z) => z[0])
    .slice(0, 30).map(([bezeichnung, preis, minuten, anfahrt], i) => {
      const p = zahl(preis);
      if (!(p >= 0)) throw new Error(`Pauschale „${bezeichnung}“: Preis fehlt.`);
      return { id: `vp${i + 1}`, bezeichnung: txt(bezeichnung, 120), preis: cent(p), minuten: Math.max(0, Math.round(zahl(minuten))), anfahrt: /^(ja|j|x|1|true|inkl)/i.test(anfahrt || '') };
    });
  const freigabeAb = d.freigabeAb === '' || d.freigabeAb == null ? null : zahl(d.freigabeAb);
  const ziel = d.zahlungszielTage === '' || d.zahlungszielTage == null ? null : Math.round(zahl(d.zahlungszielTage));
  if (ziel != null && (ziel < 0 || ziel > 120)) throw new Error('Zahlungsziel bitte zwischen 0 und 120 Tagen.');
  const doku = Object.keys(DOKU).filter((k) => d[`doku_${k}`] === true || d[`doku_${k}`] === 'on' || (Array.isArray(d.doku) && d.doku.includes(k)));
  return {
    aktiv: true,
    name: txt(d.name, 120),
    pauschalen,
    zusatzkosten: d.zusatzkosten === 'nein' ? 'nein' : d.zusatzkosten === 'freigabe' ? 'freigabe' : 'erlaubt',
    material: MATERIAL[d.material] ? d.material : 'erlaubt',
    materialAufschlagMax: d.materialAufschlagMax === '' || d.materialAufschlagMax == null ? null : zahl(d.materialAufschlagMax),
    freigabeAb: freigabeAb != null && freigabeAb > 0 ? cent(freigabeAb) : null,
    stoerung: txt(d.stoerung, 500),
    stoerungZuschlag: d.stoerungZuschlag !== 'nein',
    doku,
    nachweise: txt(d.nachweise, 500),
    zahlungszielTage: ziel,
    hinweis: txt(d.hinweis, 1000),
  };
}

/** Regeln → Formularwerte (Pauschalen wieder als Text). */
export function regelnFuerFormular(r = {}) {
  return {
    ...r,
    pauschalen: (r.pauschalen || []).map((p) => `${p.bezeichnung}; ${String(p.preis).replace('.', ',')}; ${p.minuten || 0}; ${p.anfahrt ? 'ja' : 'nein'}`).join('\n'),
  };
}

const ANFAHRT = /(anfahrt|fahrtkosten|fahrt\s*pauschale|wegezeit|kilometer|km-?pauschale)/i;
const STOERUNG = /(notdienst|störung|stoerung|nacht|wochenend|sonn|feiertag|express|eil)zuschlag|zuschlag\s+(notdienst|nacht|wochenende|sonntag|feiertag)/i;
const STUNDE = /^(std|stunde|stunden|h|std\.)$/i;
const POS = (b) => (b.positionen || []).filter((x) => !x.titel && x.art !== 'titel' && !x.ohneGb && x.variante !== 'alternativ' && x.variante !== 'bedarf');
const betrag = (x) => cent(zahl(x.menge) * zahl(x.einzelpreis));

/** Findet die Pauschale, auf die eine Position passt (gleiche Bezeichnung, Groß/Klein egal). */
export function passendePauschale(regeln, pos) {
  const t = String(pos?.bezeichnung || '').toLowerCase();
  return (regeln?.pauschalen || []).find((p) => p.bezeichnung && t.includes(p.bezeichnung.toLowerCase())) || null;
}

/**
 * Prüft einen Rechnungsentwurf gegen die Vertragsregeln des Auftraggebers.
 * projekt liefert die Nachweise (Fotos, Abnahme, Regieberichte, Prüfungen, Freigabe).
 * Ergebnis: [{ stufe: 'warn'|'info', text, regel }] – leer, wenn alles passt.
 */
export function abweichungen(beleg = {}, { regeln = null, projekt = {} } = {}) {
  if (!regeln || regeln.aktiv === false) return [];
  const aus = [];
  const warn = (regel, text) => aus.push({ stufe: 'warn', regel, text });
  const pos = POS(beleg);
  const pauschalPos = pos.map((x) => ({ x, p: passendePauschale(regeln, x) })).filter((y) => y.p);
  const mitPauschale = pauschalPos.length > 0;
  const andere = pos.filter((x) => !passendePauschale(regeln, x));

  // Pauschalpreis wie vereinbart?
  for (const { x, p } of pauschalPos) {
    if (Math.abs(zahl(x.einzelpreis) - p.preis) > 0.005) warn('pauschale', `„${p.bezeichnung}“ ist mit ${euro(p.preis)} vereinbart, auf der Rechnung stehen ${euro(zahl(x.einzelpreis))}. Bitte den Preis prüfen.`);
  }
  // Anfahrt enthalten?
  const anfahrtInkl = pauschalPos.some(({ p }) => p.anfahrt);
  const anfahrten = andere.filter((x) => ANFAHRT.test(`${x.bezeichnung} ${x.beschreibung || ''}`));
  if (anfahrtInkl && anfahrten.length) {
    warn('anfahrt', `Die Anfahrt ist laut hinterlegter ${pauschalPos.find(({ p }) => p.anfahrt).p.bezeichnung} bereits enthalten. Bitte prüfen Sie die zusätzliche Abrechnung (${anfahrten.map((x) => `„${txt(x.bezeichnung, 40)}“`).join(', ')}).`);
  }
  // Arbeitszeit enthalten?
  const minutenInkl = pauschalPos.reduce((s, { x, p }) => s + p.minuten * Math.max(1, zahl(x.menge)), 0);
  const stunden = andere.filter((x) => x.art === 'arbeit' || STUNDE.test(String(x.einheit || '').trim()));
  const stdSumme = stunden.reduce((s, x) => s + (STUNDE.test(String(x.einheit || '').trim()) ? zahl(x.menge) : 0), 0);
  if (minutenInkl > 0 && stunden.length) {
    warn('arbeitszeit', stdSumme * 60 <= minutenInkl
      ? `Die Pauschale enthält ${minutenInkl} Minuten Arbeitszeit. Die zusätzlich berechneten ${String(cent(stdSumme)).replace('.', ',')} Std. liegen darin – bitte prüfen, ob sie gesondert abgerechnet werden dürfen.`
      : `Die Pauschale enthält bereits ${minutenInkl} Minuten Arbeitszeit. Bitte nur die Zeit darüber hinaus berechnen (berechnet: ${String(cent(stdSumme)).replace('.', ',')} Std.).`);
  }
  // Zusatzkosten
  const zusatz = andere.filter((x) => !anfahrten.includes(x) && !stunden.includes(x) && x.art !== 'material');
  if (mitPauschale && regeln.zusatzkosten === 'nein' && (zusatz.length || stunden.length)) warn('zusatzkosten', `Laut Vertrag sind neben der Pauschale keine Zusatzkosten abrechenbar. Auf der Rechnung stehen ${zusatz.length + stunden.length} weitere Position(en).`);
  if (mitPauschale && regeln.zusatzkosten === 'freigabe' && (zusatz.length || stunden.length) && !projekt?.auftraggeberFreigabe) warn('zusatzkosten', 'Zusatzkosten neben der Pauschale brauchen laut Vertrag eine Freigabe des Auftraggebers – am Auftrag ist keine Freigabe vermerkt.');
  // Material
  const material = andere.filter((x) => x.art === 'material');
  if (material.length && regeln.material === 'nein') warn('material', `Material ist laut Vertrag nicht gesondert abrechenbar. Auf der Rechnung stehen ${material.length} Materialposition(en).`);
  if (material.length && regeln.material === 'freigabe' && !projekt?.auftraggeberFreigabe) warn('material', 'Material darf laut Vertrag nur mit Freigabe des Auftraggebers berechnet werden – am Auftrag ist keine Freigabe vermerkt.');
  if (material.length && regeln.materialAufschlagMax != null) {
    const zuHoch = material.filter((x) => Number(x.ek) > 0 && (zahl(x.einzelpreis) / Number(x.ek) - 1) * 100 > regeln.materialAufschlagMax + 0.05);
    if (zuHoch.length) warn('material', `Bei ${zuHoch.length} Materialposition(en) liegt der Aufschlag über den vereinbarten ${String(regeln.materialAufschlagMax).replace('.', ',')} %.`);
  }
  // Störungszuschläge
  const zuschlaege = andere.filter((x) => STOERUNG.test(`${x.bezeichnung} ${x.beschreibung || ''}`));
  if (zuschlaege.length && regeln.stoerungZuschlag === false) warn('stoerung', `Zuschläge für Störungseinsätze sind laut Vertrag nicht vereinbart (${zuschlaege.map((x) => `„${txt(x.bezeichnung, 40)}“`).join(', ')}).${regeln.stoerung ? ` Vereinbart: ${regeln.stoerung}` : ''}`);
  // Freigabegrenze
  const netto = cent(pos.reduce((s, x) => s + betrag(x), 0));
  if (regeln.freigabeAb && netto > regeln.freigabeAb && !projekt?.auftraggeberFreigabe) warn('freigabe', `Der Rechnungsbetrag (${euro(netto)} netto) liegt über der Freigabegrenze von ${euro(regeln.freigabeAb)}. Laut Vertrag ist vorher eine Freigabe des Auftraggebers nötig.`);
  // Zahlungsziel
  if (regeln.zahlungszielTage != null && /^\d{4}-\d{2}-\d{2}$/.test(beleg.datum || '') && /^\d{4}-\d{2}-\d{2}$/.test(beleg.faelligAm || '')) {
    const tage = Math.round((Date.parse(beleg.faelligAm) - Date.parse(beleg.datum)) / 86400000);
    if (tage !== regeln.zahlungszielTage) warn('zahlungsziel', `Vereinbart sind ${regeln.zahlungszielTage} Tage Zahlungsziel, die Rechnung nennt ${tage} Tage.`);
  }
  // Dokumentation
  const d = new Set(regeln.doku || []);
  const p = projekt || {};
  if (d.has('fotos') && !((p.bilder || []).length || (p.fotos || []).length || (p.meldungen || []).some((m) => m.art === 'foto'))) warn('doku', 'Laut Vertrag sind Fotos vorgeschrieben – am Auftrag sind keine Fotos hinterlegt.');
  if (d.has('unterschrift') && !(p.abnahme?.unterschrift || (p.regieberichte || []).some((r) => r.unterschrift))) warn('doku', 'Laut Vertrag ist eine Unterschrift vor Ort vorgeschrieben – es gibt weder eine unterschriebene Abnahme noch einen unterschriebenen Regiebericht.');
  if (d.has('messprotokoll') && !((p.pruefungen || []).length || (p.geraetepruefungen || []).length)) warn('doku', 'Laut Vertrag ist ein Mess- bzw. Prüfprotokoll vorgeschrieben – am Auftrag ist keines vorhanden.');
  if (d.has('arbeitsbericht') && !(p.regieberichte || []).length) warn('doku', 'Laut Vertrag ist ein Arbeitsbericht vorgeschrieben – am Auftrag ist kein Regiebericht vorhanden.');
  if (d.has('auftragsnummer') && !txt(beleg.bestellnummer || p.partner?.auftragsnummer || p.rahmen?.abrufNr || p.bestellnummer)) warn('doku', 'Laut Vertrag gehört die Auftragsnummer des Auftraggebers auf die Rechnung – sie fehlt.');
  return aus;
}

/** Kurzbeschreibung der Regeln für die Kundenakte. */
export function regelnKurz(r) {
  if (!r || r.aktiv === false) return '';
  const teile = [];
  if ((r.pauschalen || []).length) teile.push(`${r.pauschalen.length} Pauschale${r.pauschalen.length === 1 ? '' : 'n'}`);
  if (r.material !== 'erlaubt') teile.push(`Material ${r.material === 'nein' ? 'nicht abrechenbar' : 'mit Freigabe'}`);
  if (r.freigabeAb) teile.push(`Freigabe ab ${euro(r.freigabeAb)}`);
  if (r.zahlungszielTage != null) teile.push(`${r.zahlungszielTage} Tage Ziel`);
  if ((r.doku || []).length) teile.push(`${r.doku.length} Nachweis${r.doku.length === 1 ? '' : 'e'}`);
  return teile.join(' · ') || 'hinterlegt';
}
