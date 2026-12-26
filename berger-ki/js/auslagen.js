// Auslagen der Mitarbeiter: Tankbeleg, Parkticket, Kleinmaterial aus dem
// Baumarkt. Der Mitarbeiter schickt Betrag, Foto und Auftrag als Meldung ans
// Büro; dort wird erstattet (bar aus der Kasse, Überweisung oder mit dem Lohn)
// oder abgelehnt. Erstattete Auslagen mit Auftrag zählen als Kosten in der
// Nachkalkulation. Keine neuen Sammlungen: Liste in der Mitarbeiterakte,
// Status für die App im Urlaubskonto-Spiegel.

export const AUSLAGE_ARTEN = [['tanken', 'Tanken'], ['parken', 'Parken / Maut'], ['material', 'Kleinmaterial'], ['werkzeug', 'Werkzeug'], ['sonstiges', 'Sonstiges']];
export const AUSLAGE_ICON = { tanken: '⛽', parken: '🅿️', material: '📦', werkzeug: '🔧', sonstiges: '🧾' };
export const AUSLAGE_STATUS = { offen: 'offen', erstattet: 'erstattet', abgelehnt: 'abgelehnt' };
export const ERSTATTUNG_WEGE = [['bar', 'Bar aus der Kasse'], ['ueberweisung', 'Überweisung'], ['lohn', 'Mit dem Lohn']];
export const AUSLAGE_HINWEIS = 'Den Originalbeleg bitte im Büro abgeben – das Foto ersetzt ihn nicht immer. Keine Steuerberatung.';
export const AUSLAGE_PRAEFIX = '🧾 Auslage:';
const MAX_BETRAG = 2000;

const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;
const txt = (v, n = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const istDatum = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const zahl = (v) => {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').trim().replace(/\s|€/g, '');
  if (!s) return NaN;
  return Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
};
const euro = (n) => `${rund(n).toFixed(2).replace('.', ',')} €`;
const artName = (a) => (AUSLAGE_ARTEN.find(([k]) => k === a) || [, 'Auslage'])[1];

/** Eingabe aus der App prüfen. */
export function auslageAusEingabe(e = {}, { heute } = {}) {
  const betrag = rund(zahl(e.betrag));
  if (!(betrag > 0)) throw new Error('Bitte den Betrag angeben (brutto, wie auf dem Beleg).');
  if (betrag > MAX_BETRAG) throw new Error('Größere Beträge bitte direkt mit dem Büro klären.');
  const datum = istDatum(e.datum) ? e.datum : heute;
  if (!istDatum(datum)) throw new Error('Bitte das Datum angeben.');
  if (heute && datum > heute) throw new Error('Das Datum liegt in der Zukunft.');
  const text = txt(e.text, 200);
  if (text.length < 3) throw new Error('Bitte kurz angeben, wofür.');
  const steuersatz = [19, 7, 0].includes(Number(e.steuersatz)) ? Number(e.steuersatz) : 19;
  return {
    art: AUSLAGE_ARTEN.some(([k]) => k === e.art) ? e.art : 'sonstiges',
    betrag, steuersatz, datum, text,
    projektId: txt(e.projektId, 64),
    fotos: (Array.isArray(e.fotos) ? e.fotos : []).filter((f) => f && typeof f.url === 'string' && f.url).slice(0, 3).map((f) => ({ url: String(f.url).slice(0, 2000), pfad: txt(f.pfad, 300) })),
  };
}

export const auslageText = (a) => `${AUSLAGE_PRAEFIX} ${euro(a.betrag)} ${artName(a.art)} – ${a.text}`;
export const auslageNetto = (a) => rund(a.betrag / (1 + (Number(a.steuersatz) || 0) / 100));

/** Meldung in die Mitarbeiterakte übernehmen (null: schon da oder ungültig). */
export function auslageUebernehmen(m, meldung) {
  if (!m || !meldung?.daten?.auslage) return null;
  if ((m.auslagen || []).some((x) => x.id === meldung.id)) return null;
  let a;
  try { a = auslageAusEingabe(meldung.daten.auslage, { heute: String(meldung.am || '').slice(0, 10) || undefined }); } catch { return null; }
  const neu = { id: String(meldung.id), ...a, status: 'offen', eingereichtAm: meldung.am || '', von: txt(meldung.name, 80), grund: '' };
  return { ...m, auslagen: [...(m.auslagen || []), neu].slice(-200) };
}

const aendere = (m, id, fn) => {
  const a = (m.auslagen || []).find((x) => x.id === id);
  if (!a) throw new Error('Auslage nicht gefunden.');
  if (a.status !== 'offen') throw new Error('Diese Auslage ist schon bearbeitet.');
  return { ...m, auslagen: m.auslagen.map((x) => (x.id === id ? fn(x) : x)) };
};

export function auslageErstatten(m, id, { weg, datum, wer = '' } = {}) {
  if (!ERSTATTUNG_WEGE.some(([k]) => k === weg)) throw new Error('Wie wird erstattet?');
  if (!istDatum(datum)) throw new Error('Bitte das Datum angeben.');
  return aendere(m, id, (x) => ({ ...x, status: 'erstattet', weg, erstattetAm: datum, erstattetVon: txt(wer, 80) }));
}

export function auslageAblehnen(m, id, grund) {
  const g = txt(grund, 200);
  if (g.length < 3) throw new Error('Bitte kurz den Grund angeben.');
  return aendere(m, id, (x) => ({ ...x, status: 'abgelehnt', grund: g }));
}

export const offeneAuslagen = (m) => (m?.auslagen || []).filter((x) => x.status === 'offen');
export const auslagenSumme = (liste) => rund((liste || []).reduce((s, x) => s + (Number(x.betrag) || 0), 0));
/** Erstattet „mit dem Lohn“, aber noch nicht in einer Lohnabrechnung vermerkt. */
export const auslagenFuerLohn = (m) => (m?.auslagen || []).filter((x) => x.status === 'erstattet' && x.weg === 'lohn' && !x.lohnVermerkt);

/** Kosten-Eintrag fürs Projekt (Nachkalkulation, netto). */
export function auslageEinkauf(a, { name = '' } = {}) {
  return { id: `auslage-${a.id}`, datum: a.datum, art: a.art === 'material' ? 'material' : 'sonstiges', lieferant: `Auslage ${txt(name || a.von, 80)}`.trim(), text: a.text, betrag: auslageNetto(a), ausAuslage: a.id };
}

/** Eingabe für eine Kassenbuchung (Ausgabe, brutto). */
export function auslageKasse(a, { name = '', heute } = {}) {
  return { art: 'ausgabe', datum: heute || a.datum, betrag: a.betrag, steuersatz: a.steuersatz, text: `Auslagenerstattung ${txt(name || a.von, 60)}: ${artName(a.art)} – ${a.text}`.slice(0, 200), projektId: a.projektId || '' };
}

/** Stand für die Mitarbeiter-App (Urlaubskonto-Spiegel). */
export function auslagenSpiegel(m) {
  const l = (m?.auslagen || []).slice(-30);
  if (!l.length) return {};
  return { auslagen: Object.fromEntries(l.map((x) => [x.id, { status: x.status, grund: x.grund || '', betrag: x.betrag, datum: x.datum, text: x.text, art: x.art, weg: x.weg || '' }])) };
}
