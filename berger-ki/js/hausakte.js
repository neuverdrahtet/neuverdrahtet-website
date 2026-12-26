// Hausakte: alles zu einer Adresse – Aufträge, Anlagen, Prüfprotokolle,
// Fotos, Pläne und Dokumente –, auch wenn Eigentümer oder Mieter wechseln.
// Grundlage ist die Baustellenadresse des Auftrags, sonst die Adresse des
// Kunden (Straße mit Hausnummer + PLZ). Reine Logik, ohne DOM.

const UMLAUT = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };

/** Straße vereinheitlichen: „Ringstraße 5a“, „Ringstr. 5 A“ und „ringstrasse 5a“ ergeben dasselbe. */
export function strasseNorm(strasse) {
  return String(strasse || '').toLowerCase().normalize('NFC')
    .replace(/[äöüß]/g, (c) => UMLAUT[c])
    .replace(/\b(str|strasse)\b\.?/g, 'str').replace(/strasse\b|str\./g, 'str')
    .replace(/(\d+)\s*-\s*(\d+)/g, '$1-$2')
    .replace(/[^a-z0-9-]+/g, '');
}

/** Schlüssel einer Adresse (für die URL), leer wenn Straße oder PLZ fehlt. */
export function adresseSchluessel({ strasse, plz } = {}) {
  const s = strasseNorm(strasse);
  const p = String(plz || '').replace(/\D/g, '').slice(0, 5);
  return s && p.length === 5 && /\d/.test(s) ? `${p}-${s}` : '';
}

const istFoto = (e) => e.art === 'foto' || /^image\//.test(e.mime || '');
const adresseText = (k) => [k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
const neu = (a, b) => String(b || '').localeCompare(String(a || ''));

/** Freitext „Ringstraße 5, 44787 Bochum“ → { strasse, plz, ort } oder null (ohne Hausnummer oder PLZ). */
export function adresseAusText(text) {
  const m = String(text || '').trim().match(/^(.+?\d+\s*[a-zA-Z]?(?:\s*[-/]\s*\d+\s*[a-zA-Z]?)?)\s*,?\s+(\d{5})(?:\s+(.+))?$/);
  if (!m) return null;
  const a = { strasse: m[1].trim().replace(/,$/, ''), plz: m[2], ort: (m[3] || '').trim() };
  return adresseSchluessel(a) ? a : null;
}

/** Adresse eines Auftrags: eigene Baustellenadresse (Feld „Adresse der Baustelle“), sonst die des Kunden. */
export function projektAdresse(p, kunde) {
  return adresseAusText(p?.ort) || (kunde && adresseSchluessel(kunde) ? kunde : null);
}
export const projektSchluessel = (p, kunde) => adresseSchluessel(projektAdresse(p, kunde) || {});

/** Alle Häuser: [{ schluessel, adresse, kunden (Bewohner), projekte, anlagen }] – mehrfach genutzte zuerst. */
export function hausakten(kunden = [], projekte = []) {
  const map = new Map();
  const eintrag = (s, adr) => {
    if (!map.has(s)) map.set(s, { schluessel: s, adresse: adresseText(adr), kunden: [], auftraggeber: [], projekte: 0, anlagen: 0 });
    return map.get(s);
  };
  const lebende = kunden.filter((k) => !k._geloescht);
  for (const k of lebende) {
    const s = adresseSchluessel(k);
    if (!s) continue;
    const e = eintrag(s, k);
    e.kunden.push(k);
    e.anlagen += (k.anlagen || []).length;
  }
  const kunde = new Map(lebende.map((k) => [k.id, k]));
  for (const p of projekte) {
    if (p._geloescht) continue;
    const k = kunde.get(p.kundeId);
    const adr = projektAdresse(p, k);
    if (!adr) continue;
    const e = eintrag(adresseSchluessel(adr), adr);
    e.projekte += 1;
    if (k && !e.kunden.includes(k) && !e.auftraggeber.includes(k)) e.auftraggeber.push(k);
  }
  return [...map.values()].sort((a, b) => b.kunden.length - a.kunden.length || (b.projekte + b.anlagen) - (a.projekte + a.anlagen) || a.adresse.localeCompare(b.adresse));
}

/**
 * Inhalt einer Hausakte.
 * Rückgabe { schluessel, adresse, kunden (Bewohner), auftraggeber (z. B. Hausverwaltung), projekte,
 *   anlagen[{anlage,kunde}], protokolle[{id,art,titel,datum,abgeschlossen,projekt,naechste}],
 *   fotos[{url,projekt}], plaene[{plan,projekt}], dokumente[], akte[], ablageKunde }
 * oder null, wenn zu dieser Adresse weder Kunde noch Auftrag gehört.
 */
export function hausakte(schluessel, { kunden = [], projekte = [], akte = [] } = {}) {
  const lebende = kunden.filter((k) => !k._geloescht);
  const kundeNach = new Map(lebende.map((k) => [k.id, k]));
  const proj = projekte.filter((p) => !p._geloescht && projektSchluessel(p, kundeNach.get(p.kundeId)) === schluessel)
    .sort((a, b) => neu(a.erstelltAm, b.erstelltAm));
  const hier = lebende.filter((k) => adresseSchluessel(k) === schluessel)
    // aktuelle Bewohner zuerst: wer zuletzt einen Auftrag an diesem Haus hatte
    .map((k) => ({ k, zuletzt: proj.filter((p) => p.kundeId === k.id).map((p) => p.erstelltAm || '')[0] || k.erstelltAm || '' }))
    .sort((a, b) => neu(a.zuletzt, b.zuletzt)).map((x) => x.k);
  if (!hier.length && !proj.length) return null;
  const kIds = new Set(hier.map((k) => k.id));
  const auftraggeber = [...new Set(proj.map((p) => p.kundeId))].filter((id) => id && !kIds.has(id)).map((id) => kundeNach.get(id)).filter(Boolean);
  const pIds = new Set(proj.map((p) => p.id));
  const protokolle = [
    ...proj.flatMap((p) => (p.pruefungen || []).map((x) => ({ id: x.id, art: 'pruefung', titel: `Prüfprotokoll ${x.art === 'wiederholung' ? 'Wiederholungsprüfung' : 'Erstprüfung'}${x.anlage ? ` – ${x.anlage}` : ''}`, datum: x.datum || '', abgeschlossen: !!x.abgeschlossen, naechste: x.naechste || '', projekt: p }))),
    ...proj.flatMap((p) => (p.protokolle || []).map((x) => ({ id: x.id, art: 'protokoll', titel: x.titel || 'Protokoll', datum: x.datum || '', abgeschlossen: !!x.abgeschlossen, naechste: '', projekt: p }))),
  ].sort((a, b) => neu(a.datum, b.datum));
  // Ablage: Einträge der Aufträge hier und direkt bei den Bewohnern (nicht die ganze Akte einer Hausverwaltung)
  const dokumente = akte.filter((e) => !e._geloescht && !e.mitarbeiterId && (e.projektId ? pIds.has(e.projektId) : kIds.has(e.kundeId)))
    .sort((a, b) => neu(a.erstelltAm, b.erstelltAm));
  const adr = hier[0] || projektAdresse(proj[0], kundeNach.get(proj[0].kundeId));
  return {
    schluessel,
    adresse: adresseText(adr),
    kunden: hier,
    auftraggeber,
    projekte: proj,
    anlagen: hier.flatMap((k) => (k.anlagen || []).map((anlage) => ({ anlage, kunde: k }))),
    protokolle,
    fotos: [
      ...proj.flatMap((p) => (p.bilder || []).map((url) => ({ url, projekt: p }))),
      ...dokumente.filter((e) => istFoto(e) && e.url).map((e) => ({ url: e.url, projekt: proj.find((p) => p.id === e.projektId) || null, akte: e })),
    ],
    plaene: proj.flatMap((p) => (p.plaene || []).map((plan) => ({ plan, projekt: p }))),
    dokumente: dokumente.filter((e) => !istFoto(e) && e.art !== 'notiz'),
    akte: dokumente,
    // neue Fotos/Dokumente: beim aktuellen Bewohner, sonst beim jüngsten Auftrag
    ablage: hier[0] ? { kundeId: hier[0].id } : { projektId: proj[0].id, kundeId: proj[0].kundeId || '' },
    kundeVon: (id) => kundeNach.get(id) || null,
  };
}
