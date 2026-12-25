// Hausakte: alles zu einer Adresse – Aufträge, Anlagen, Prüfprotokolle,
// Fotos, Pläne und Dokumente –, auch wenn Eigentümer oder Mieter wechseln.
// Grundlage ist die Adresse der Kunden (Straße + PLZ); mehrere Kunden mit
// derselben Anschrift landen in derselben Hausakte. Reine Logik, ohne DOM.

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

/** Alle Adressen mit Kunden: [{ schluessel, adresse, kunden, projekte }] – mehrfach genutzte zuerst. */
export function hausakten(kunden = [], projekte = []) {
  const map = new Map();
  for (const k of kunden) {
    if (k._geloescht) continue;
    const s = adresseSchluessel(k);
    if (!s) continue;
    if (!map.has(s)) map.set(s, { schluessel: s, adresse: adresseText(k), kunden: [], projekte: 0, anlagen: 0 });
    const e = map.get(s);
    e.kunden.push(k);
    e.anlagen += (k.anlagen || []).length;
  }
  const kundeZu = new Map();
  for (const e of map.values()) for (const k of e.kunden) kundeZu.set(k.id, e);
  for (const p of projekte) { const e = kundeZu.get(p.kundeId); if (e && !p._geloescht) e.projekte += 1; }
  return [...map.values()].sort((a, b) => b.kunden.length - a.kunden.length || (b.projekte + b.anlagen) - (a.projekte + a.anlagen) || a.adresse.localeCompare(b.adresse));
}

/**
 * Inhalt einer Hausakte.
 * Rückgabe { schluessel, adresse, kunden, projekte, anlagen[{anlage,kunde}],
 *   protokolle[{id,art,titel,datum,abgeschlossen,projekt,naechste}], fotos[{url,projekt}],
 *   plaene[{plan,projekt}], dokumente[] } oder null, wenn kein Kunde dort wohnt.
 */
export function hausakte(schluessel, { kunden = [], projekte = [], akte = [] } = {}) {
  const hier = kunden.filter((k) => !k._geloescht && adresseSchluessel(k) === schluessel)
    // aktuelle Bewohner zuerst: wer zuletzt einen Auftrag hatte
    .map((k) => ({ k, zuletzt: projekte.filter((p) => p.kundeId === k.id).map((p) => p.erstelltAm || '').sort(neu)[0] || k.erstelltAm || '' }))
    .sort((a, b) => neu(a.zuletzt, b.zuletzt)).map((x) => x.k);
  if (!hier.length) return null;
  const kIds = new Set(hier.map((k) => k.id));
  const kundeVon = (id) => hier.find((k) => k.id === id) || null;
  const proj = projekte.filter((p) => !p._geloescht && kIds.has(p.kundeId)).sort((a, b) => neu(a.erstelltAm, b.erstelltAm));
  const pIds = new Set(proj.map((p) => p.id));
  const protokolle = [
    ...proj.flatMap((p) => (p.pruefungen || []).map((x) => ({ id: x.id, art: 'pruefung', titel: `Prüfprotokoll ${x.art === 'wiederholung' ? 'Wiederholungsprüfung' : 'Erstprüfung'}${x.anlage ? ` – ${x.anlage}` : ''}`, datum: x.datum || '', abgeschlossen: !!x.abgeschlossen, naechste: x.naechste || '', projekt: p }))),
    ...proj.flatMap((p) => (p.protokolle || []).map((x) => ({ id: x.id, art: 'protokoll', titel: x.titel || 'Protokoll', datum: x.datum || '', abgeschlossen: !!x.abgeschlossen, naechste: '', projekt: p }))),
  ].sort((a, b) => neu(a.datum, b.datum));
  const dokumente = akte.filter((e) => !e._geloescht && (e.projektId ? pIds.has(e.projektId) : kIds.has(e.kundeId)) && !e.mitarbeiterId)
    .sort((a, b) => neu(a.erstelltAm, b.erstelltAm));
  return {
    schluessel,
    adresse: adresseText(hier[0]),
    kunden: hier,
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
    kundeVon,
  };
}
