// Leihgeräte an Kunden: Bautrockner, Notstromaggregat, Heizlüfter, Baustromverteiler …
// Auf Werkzeug-Einträgen im Inventar: w.verleih (Preis/Kaution), w.ausleihe
// (laufend), w.ausleihen (Verlauf). Miete als Nachtrag-Position in die Rechnung.
import { pruefungAbgelaufen } from './werkzeugausgabe.js';

export const LEIH_HINWEIS = 'Vor der Ausgabe Sichtprüfung; elektrische Geräte nur mit gültiger Prüfung (DGUV V3) verleihen. Haftung, Kaution und Rückgabe im Leihschein regeln – keine Rechtsberatung.';
export const KAUTION_HINWEIS = 'Die Kaution ist keine Einnahme: bei Rückgabe auszahlen oder mit der Rechnung verrechnen. Keine Steuerberatung.';
const text = (v, n = 200) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const rund = (n) => Math.round(n * 100) / 100;
const zahl = (v) => (v === undefined || v === null || v === '' ? 0 : Number(String(v).replace(/\s|€/g, '').replace(',', '.')));
const fmt = (s) => (istDatum(s) ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : '');

/** Gerät als Leihgerät anbieten bzw. Preise ändern. */
export function verleihEinstellen(w, { aktiv = true, tagespreis, kaution } = {}) {
  if (w?.art !== 'werkzeug') throw new Error('Nur Geräte aus „Werkzeug & Geräte“ können verliehen werden.');
  const t = zahl(tagespreis);
  const k = zahl(kaution);
  if (!Number.isFinite(t) || !Number.isFinite(k) || t < 0 || k < 0 || t > 10000 || k > 100000) throw new Error('Bitte Tagespreis und Kaution als Betrag angeben.');
  if (aktiv && !(t > 0)) throw new Error('Bitte einen Tagespreis angeben.');
  return { ...w, verleih: { aktiv: !!aktiv, tagespreis: rund(t), kaution: rund(k) } };
}

export const istLeihgeraet = (w) => !!w?.verleih?.aktiv && !w._geloescht && w.art === 'werkzeug';
export const verliehen = (w) => !!w?.ausleihe;

/** Tage einschließlich Ausgabe- und Rückgabetag (mindestens 1). */
export function leihTage(von, bis) {
  if (!istDatum(von) || !istDatum(bis)) return 0;
  const d = Math.round((Date.parse(`${bis}T12:00:00Z`) - Date.parse(`${von}T12:00:00Z`)) / 864e5) + 1;
  return Math.max(1, d);
}

/** Leihschein-Text für die Unterschrift des Kunden. */
export function leihscheinText(w, a, betrieb = {}) {
  return `Ich habe das Gerät „${w.name}“${w.inventarnummer ? ` (Nr. ${w.inventarnummer})` : ''} von ${betrieb.firmenname || 'dem Betrieb'} am ${fmt(a.von)} in ordnungsgemäßem Zustand erhalten${a.zustand ? ` (${a.zustand})` : ''}. Miete ${String(a.tagespreis.toFixed(2)).replace('.', ',')} € pro Tag${a.kaution ? `, Kaution ${String(a.kaution.toFixed(2)).replace('.', ',')} €` : ''}. Rückgabe geplant am ${fmt(a.bis)}. Schäden und Verlust während der Leihe gehen zu meinen Lasten; das Gerät nur bestimmungsgemäß verwenden.`;
}

/** Gerät an einen Kunden verleihen. */
export function verleihen(w, d = {}, { id, heute, wer = '', unterschrift = null } = {}) {
  if (!istLeihgeraet(w)) throw new Error('Das Gerät ist nicht als Leihgerät freigegeben.');
  if (verliehen(w)) throw new Error(`Das Gerät ist schon an ${w.ausleihe.kundeName} verliehen.`);
  if (w.standort?.typ && w.standort.typ !== 'lager') throw new Error(`Das Gerät ist gerade bei ${w.standort.name || 'jemand anderem'} – erst zurück ins Lager buchen.`);
  if (pruefungAbgelaufen(w, heute)) throw new Error('Die Prüfung des Geräts ist abgelaufen – so nicht verleihen.');
  const kundeId = text(d.kundeId, 128);
  const kundeName = text(d.kundeName, 120);
  if (!kundeId || !kundeName) throw new Error('An welchen Kunden geht das Gerät?');
  const von = istDatum(d.von) ? d.von : heute;
  const bis = istDatum(d.bis) ? d.bis : von;
  if (bis < von) throw new Error('Die Rückgabe kann nicht vor der Ausgabe liegen.');
  const tagespreis = d.tagespreis === undefined || d.tagespreis === '' ? w.verleih.tagespreis : rund(zahl(d.tagespreis));
  const kaution = d.kaution === undefined || d.kaution === '' ? w.verleih.kaution : rund(zahl(d.kaution));
  if (!Number.isFinite(tagespreis) || !Number.isFinite(kaution) || tagespreis < 0 || kaution < 0) throw new Error('Bitte Tagespreis und Kaution als Betrag angeben.');
  const a = {
    id: String(id), kundeId, kundeName, projektId: text(d.projektId, 128), projektName: text(d.projektName, 120), von, bis, tagespreis, kaution,
    kautionBar: !!d.kautionBar && kaution > 0, zustand: text(d.zustand, 300), wer: text(wer, 80), unterschrift,
  };
  return {
    ...w,
    ausleihe: a,
    standort: { typ: 'kunde', id: kundeId, name: kundeName, seit: von },
    verlauf: [...(w.verlauf || []), { datum: von, art: 'verleih', an: kundeName, wer: text(wer, 80) }].slice(-200),
  };
}

/** Rückgabe: Tage und Miete berechnen, Gerät zurück ins Lager. */
export function zurueckgeben(w, { datum, zustand = '', schaden = false, wer = '' } = {}) {
  if (!verliehen(w)) throw new Error('Das Gerät ist nicht verliehen.');
  const a = w.ausleihe;
  if (!istDatum(datum)) throw new Error('Bitte das Rückgabedatum angeben.');
  if (datum < a.von) throw new Error('Die Rückgabe kann nicht vor der Ausgabe liegen.');
  const tage = leihTage(a.von, datum);
  const eintrag = { ...a, zurueck: datum, tage, betrag: rund(tage * a.tagespreis), zustandZurueck: text(zustand, 300), schaden: !!schaden, zurueckVon: text(wer, 80), abgerechnet: false };
  const { ausleihe, ...rest } = w;
  return {
    ...rest,
    ausleihen: [...(w.ausleihen || []), eintrag].slice(-100),
    standort: { typ: 'lager', name: 'Lager', seit: datum },
    verlauf: [...(w.verlauf || []), { datum, art: 'zurueck', an: 'Lager', wer: text(wer, 80), notiz: schaden ? 'mit Schaden' : '' }].slice(-200),
  };
}

/** Laufende Miete bis heute (für die Anzeige). */
export const laufendeMiete = (a, heute) => (a ? rund(leihTage(a.von, heute) * a.tagespreis) : 0);

/** Überzogene Ausleihen: geplante Rückgabe vor heute. */
export function leihUeberfaellig(inventar = [], heute) {
  return inventar.filter((w) => verliehen(w) && !w._geloescht && w.ausleihe.bis < heute)
    .map((w) => ({ w, a: w.ausleihe, tage: leihTage(w.ausleihe.bis, heute) - 1 }))
    .sort((x, y) => x.a.bis.localeCompare(y.a.bis));
}

/** Nicht abgerechnete Rückgaben. */
export function leihOffen(inventar = []) {
  return inventar.filter((w) => !w._geloescht).flatMap((w) => (w.ausleihen || []).filter((e) => !e.abgerechnet && e.betrag > 0).map((e) => ({ w, e })));
}

/** Position für den Nachtrag (Miete). */
export function leihPosition(w, e) {
  return { art: 'sonstiges', bezeichnung: `Miete ${w.name}`.slice(0, 120), beschreibung: `${fmt(e.von)} – ${fmt(e.zurueck)}, ${e.tage} ${e.tage === 1 ? 'Tag' : 'Tage'}`, menge: e.tage, einheit: 'Tag', einzelpreis: e.tagespreis };
}

/** Ausleihe als abgerechnet markieren. */
export function alsAbgerechnet(w, eintragId, { wie = 'nachtrag', heute } = {}) {
  return { ...w, ausleihen: (w.ausleihen || []).map((e) => (e.id === eintragId ? { ...e, abgerechnet: true, abgerechnetAm: heute, abgerechnetWie: wie } : e)) };
}

/** Kassenbuchung der Kaution (Annahme bzw. Rückzahlung, 0 % USt). */
export function kautionKasse(w, a, { zurueck = false, datum } = {}) {
  if (!(a?.kaution > 0)) throw new Error('Keine Kaution.');
  return { art: zurueck ? 'ausgabe' : 'einnahme', datum, betrag: a.kaution, steuersatz: 0, text: `Kaution ${zurueck ? 'zurück' : 'erhalten'}: ${w.name} – ${a.kundeName}`.slice(0, 200), belegNr: '' };
}

/** Übersicht: verfügbare, verliehene, überfällige Leihgeräte. */
export function leihUebersicht(inventar = [], heute) {
  const geraete = inventar.filter(istLeihgeraet);
  return {
    geraete,
    frei: geraete.filter((w) => !verliehen(w) && (!w.standort?.typ || w.standort.typ === 'lager')),
    verliehen: geraete.filter(verliehen),
    ueberfaellig: leihUeberfaellig(geraete, heute),
    umsatzJahr: rund(geraete.flatMap((w) => w.ausleihen || []).filter((e) => String(e.zurueck).startsWith(heute.slice(0, 4))).reduce((n, e) => n + e.betrag, 0)),
  };
}
