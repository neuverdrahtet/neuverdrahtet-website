// Regiebericht (Stundenlohnarbeiten): Wer hat wie lange was gemacht, welches
// Material wurde verbaut – vor Ort vom Kunden unterschrieben. Unterschriebene
// Berichte werden als Positionen in die Kalkulation übernommen und so mit
// abgerechnet. Reine Logik ohne DOM, in Node testbar.
import { formatDatum, formatMenge } from './logik.js';

export const REGIE_MAX_ZEILEN = 40;
const text = (t, max) => String(t ?? '').trim().slice(0, max);
export const regieSchluessel = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

/** "1,5", "1.5", "1:30", "90 min" → Stunden (auf 2 Nachkommastellen). null = ungültig. */
export function stundenWert(eingabe) {
  const s = String(eingabe ?? '').trim().toLowerCase().replace(/\s*(std\.?|h)$/, '');
  if (!s) return null;
  let h;
  const hm = /^(\d{1,2}):([0-5]\d)$/.exec(s);
  const min = /^(\d{1,4})\s*min\.?$/.exec(s);
  if (hm) h = Number(hm[1]) + Number(hm[2]) / 60;
  else if (min) h = Number(min[1]) / 60;
  else if (/^\d+([.,]\d+)?$/.test(s)) h = Number(s.replace(',', '.'));
  else return null;
  return Math.round(h * 100) / 100;
}

function mengeWert(eingabe) {
  const s = String(eingabe ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Math.round(Number(s) * 1000) / 1000;
}

/**
 * Prüft und baut einen Regiebericht. lohn: [{ name, stunden }],
 * material: [{ text, menge, einheit }], unterschrift aus logik.unterschrift().
 */
export function regiebericht(d, { id, quelle = 'buero', erstelltVon = '', jetzt = new Date().toISOString(), alt = null } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.datum || '')) throw new Error('Bitte ein Datum wählen.');
  const lohn = [];
  for (const z of d.lohn || []) {
    const name = text(z.name, 80);
    if (!name && (z.stunden === '' || z.stunden == null)) continue;
    const h = typeof z.stunden === 'number' ? z.stunden : stundenWert(z.stunden);
    if (h == null || !(h > 0) || h > 24) throw new Error('Stunden bitte als Zahl zwischen 0 und 24 (z. B. 1,5 oder 1:30).');
    lohn.push({ name: name || 'Mitarbeiter', stunden: h });
  }
  const material = [];
  for (const z of d.material || []) {
    const t = text(z.text, 200);
    if (!t && (z.menge === '' || z.menge == null)) continue;
    if (!t) throw new Error('Beim Material fehlt die Bezeichnung.');
    const m = typeof z.menge === 'number' ? z.menge : mengeWert(z.menge);
    if (m == null || !(m > 0)) throw new Error('Menge bitte als Zahl.');
    material.push({ text: t, menge: m, einheit: text(z.einheit, 20) || 'Stk.' });
  }
  if (lohn.length + material.length > REGIE_MAX_ZEILEN) throw new Error('Zu viele Zeilen – höchstens 40 je Bericht.');
  if (!lohn.length && !material.length) throw new Error('Bitte Stunden oder Material eintragen.');
  const arbeiten = text(d.arbeiten, 2000);
  if (!arbeiten) throw new Error('Bitte kurz beschreiben, was gemacht wurde.');
  const u = d.unterschrift && /^data:image\/png;base64,/.test(d.unterschrift.bild || '') ? {
    bild: d.unterschrift.bild, name: text(d.unterschrift.name, 80), ort: text(d.unterschrift.ort, 80),
    zeitpunkt: text(d.unterschrift.zeitpunkt, 40), datum: text(d.unterschrift.datum, 10),
  } : null;
  return {
    id: String(alt?.id || id),
    datum: d.datum,
    arbeiten,
    lohn,
    material,
    unterschrift: u,
    quelle: alt?.quelle || quelle,
    erstelltVon: alt?.erstelltVon || text(erstelltVon, 80),
    erstelltAm: alt?.erstelltAm || jetzt,
    geaendertAm: jetzt,
    abgerechnet: alt?.abgerechnet || null,
  };
}

export const regieStunden = (r) => Math.round((r.lohn || []).reduce((s, z) => s + (Number(z.stunden) || 0), 0) * 100) / 100;
export const regieStatus = (r) => (r.abgerechnet ? 'abgerechnet' : r.unterschrift ? 'unterschrieben' : 'offen');
export const REGIE_STATUS_TEXT = { offen: 'nicht unterschrieben', unterschrieben: 'unterschrieben', abgerechnet: 'abgerechnet' };

/** Kurzzeile für Listen: „3,5 Std. · 4 Material“. */
export function regieKurz(r) {
  const h = regieStunden(r);
  const m = (r.material || []).length;
  return [h ? `${formatMenge(h)} Std.` : '', m ? `${m} Material` : ''].filter(Boolean).join(' · ');
}

/**
 * Positionen für die Kalkulation aus unterschriebenen, noch nicht
 * abgerechneten Berichten: je Bericht eine Lohnzeile, Material zusammengefasst
 * (gleiche Bezeichnung + Einheit). Preis aus „Eigene Preise“, sonst 0 mit Hinweis.
 */
export function regiePositionen(berichte, { stundensatz = 0, preise = [], neueId }) {
  const preisNach = new Map(preise.filter((p) => !p._geloescht && p.bezeichnung).map((p) => [regieSchluessel(p.bezeichnung), p]));
  const pos = [];
  for (const r of [...berichte].sort((a, b) => a.datum.localeCompare(b.datum))) {
    const h = regieStunden(r);
    if (!h) continue;
    const wer = (r.lohn || []).map((z) => `${z.name} ${formatMenge(z.stunden)} Std.`).join(', ');
    pos.push({
      id: neueId(), art: 'arbeit', gewerk: '', bezeichnung: `Arbeitsleistung lt. Regiebericht vom ${formatDatum(r.datum)}`,
      beschreibung: `${r.arbeiten}${wer ? ` (${wer})` : ''}`.slice(0, 1000), einheit: 'Std.', menge: h, einzelpreis: Number(stundensatz) || 0,
      quelle: 'Regiebericht', annahme: '', eigenerPreis: false, regieIds: [r.id],
    });
  }
  const mat = new Map();
  for (const r of berichte) {
    for (const z of r.material || []) {
      const k = `${regieSchluessel(z.text)}|${regieSchluessel(z.einheit)}`;
      const e = mat.get(k) || { text: z.text, einheit: z.einheit, menge: 0, tage: new Set(), ids: new Set() };
      e.menge = Math.round((e.menge + z.menge) * 1000) / 1000;
      e.tage.add(r.datum);
      e.ids.add(r.id);
      mat.set(k, e);
    }
  }
  for (const e of mat.values()) {
    const p = preisNach.get(regieSchluessel(e.text));
    const tage = [...e.tage].sort().map(formatDatum).join(', ');
    pos.push({
      id: neueId(), art: 'material', gewerk: '', bezeichnung: e.text,
      beschreibung: `lt. Regiebericht vom ${tage}`, einheit: e.einheit || p?.einheit || 'Stk.', menge: e.menge,
      einzelpreis: Number(p?.preis) || 0, quelle: 'Regiebericht', annahme: p ? '' : 'Preis bitte eintragen', eigenerPreis: !!p,
      regieIds: [...e.ids],
    });
  }
  return pos;
}

/** Übernimmt die gewählten Berichte als Positionen ins Projekt und markiert sie. */
export function regieAbrechnen(projekt, ids, { stundensatz, preise = [], neueId, jetzt = new Date().toISOString() }) {
  if (projekt.rechnung) throw new Error('Die Schlussrechnung ist schon gestellt – für weitere Regiearbeiten bitte ein neues Projekt anlegen oder die Rechnung stornieren.');
  const wahl = new Set(ids);
  const berichte = (projekt.regieberichte || []).filter((r) => wahl.has(r.id) && !r.abgerechnet);
  if (!berichte.length) throw new Error('Bitte mindestens einen offenen Bericht wählen.');
  const ohne = berichte.filter((r) => !r.unterschrift);
  if (ohne.length) throw new Error(`Der Bericht vom ${formatDatum(ohne[0].datum)} ist noch nicht unterschrieben.`);
  const neu = regiePositionen(berichte, { stundensatz, preise, neueId });
  const ergebnis = projekt.ergebnis || { betreff: projekt.titel || 'Regiearbeiten', einleitung: '', positionen: [] };
  const vermerk = { am: jetzt.slice(0, 10), positionen: neu.map((p) => p.id) };
  return {
    projekt: {
      ...projekt,
      status: projekt.status === 'entwurf' || !projekt.status ? 'kalkuliert' : projekt.status,
      ergebnis: { ...ergebnis, positionen: [...(ergebnis.positionen || []), ...neu] },
      regieberichte: (projekt.regieberichte || []).map((r) => (wahl.has(r.id) && !r.abgerechnet ? { ...r, abgerechnet: vermerk } : r)),
    },
    positionen: neu,
    ohnePreis: neu.filter((p) => !p.einzelpreis).length,
  };
}

/**
 * Abrechnung zurücknehmen (nur ohne Rechnung): Berichte, die zusammen
 * übernommen wurden, gehen gemeinsam zurück; ihre Positionen werden entfernt.
 */
export function regieAbrechnungZurueck(projekt, id) {
  if (projekt.rechnung) throw new Error('Die Rechnung ist schon gestellt.');
  const r = (projekt.regieberichte || []).find((x) => x.id === id);
  if (!r?.abgerechnet) return projekt;
  const kern = new Set(r.abgerechnet.positionen || []);
  const gruppe = new Set(projekt.regieberichte.filter((x) => x.abgerechnet && (x.id === id || (x.abgerechnet.positionen || []).some((p) => kern.has(p)))).map((x) => x.id));
  const weg = new Set(projekt.regieberichte.filter((x) => gruppe.has(x.id)).flatMap((x) => x.abgerechnet.positionen || []));
  return {
    ...projekt,
    ergebnis: projekt.ergebnis ? { ...projekt.ergebnis, positionen: (projekt.ergebnis.positionen || []).filter((p) => !weg.has(p.id)) } : projekt.ergebnis,
    regieberichte: projekt.regieberichte.map((x) => (gruppe.has(x.id) ? { ...x, abgerechnet: null } : x)),
  };
}
