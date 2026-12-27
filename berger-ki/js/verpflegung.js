// Verpflegungspauschalen bei Auswärtstätigkeit: aus den Baustellenzeiten die
// Tage mit mehr als 8 Stunden Abwesenheit, Pauschale für 8 Std. bzw. ganzen
// Tag (mit Übernachtung), Kürzung bei gestellten Mahlzeiten, Monatsliste für
// den Lohnexport. Eingaben je Tag am Mitarbeiter (m.verpflegung). Reine Logik
// (tests/runde20.test.mjs). Keine Steuerberatung.

export const VP_STANDARD = { satz8: 14, satz24: 28, kuerzungFruehstueck: 20, kuerzungMahlzeit: 40, mindestStunden: 8, wegMinuten: 0 };
export const VP_HINWEIS = 'Pauschalen und Kürzungen nach den Werten in den Einstellungen (Stand 2026: 14 € / 28 €, Kürzung 20 % / 40 % des Tagessatzes). Abwesenheit aus den gebuchten Zeiten plus Wegezeit geschätzt; nach drei Monaten an derselben Tätigkeitsstätte entfällt die Pauschale. Keine Steuerberatung – bitte mit dem Steuerbüro abstimmen.';
export const VP_MAX_TAGE = 400;
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const min = (s) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(s || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const plusTage = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export function vpEinstellungen(betrieb = {}) {
  const e = betrieb.verpflegung || {};
  const z = (v, d, max) => (Number(v) >= 0 && Number(v) <= max ? Number(v) : d);
  return {
    satz8: z(e.satz8, VP_STANDARD.satz8, 100), satz24: z(e.satz24, VP_STANDARD.satz24, 200),
    kuerzungFruehstueck: z(e.kuerzungFruehstueck, VP_STANDARD.kuerzungFruehstueck, 100), kuerzungMahlzeit: z(e.kuerzungMahlzeit, VP_STANDARD.kuerzungMahlzeit, 100),
    mindestStunden: z(e.mindestStunden, VP_STANDARD.mindestStunden, 24), wegMinuten: z(e.wegMinuten, VP_STANDARD.wegMinuten, 240), aktiv: !!e.aktiv,
  };
}

/** Abwesenheit je Tag eines Mitarbeiters aus seinen Zeiten (erste bis letzte Buchung, nur Tage mit Auftragszeit). */
export function abwesenheitTage(zeiten = [], mitarbeiterId, { von, bis } = {}) {
  const tage = {};
  for (const z of zeiten) {
    if (!z || z._geloescht || z.storniert || z.laeuft || z.mitarbeiterId !== mitarbeiterId || z.datum < von || z.datum > bis) continue;
    const a = min(z.startzeit);
    let e = min(z.endzeit);
    if (a === null || e === null) continue;
    if (e < a) e += 24 * 60;
    const t = tage[z.datum] || (tage[z.datum] = { datum: z.datum, a, e, projekte: new Set(), minuten: 0 });
    t.a = Math.min(t.a, a);
    t.e = Math.max(t.e, e);
    t.minuten += Number(z.dauerMinuten) || 0;
    if (String(z.projektId || '').trim()) t.projekte.add(z.projektId);
  }
  return Object.values(tage).filter((t) => t.projekte.size).sort((x, y) => x.datum.localeCompare(y.datum));
}

/**
 * Monatsliste eines Mitarbeiters.
 * eingaben: { 'YYYY-MM-DD': { f, m, a (Mahlzeit gestellt), u (Übernachtung auswärts in der Nacht danach), aus (nicht auswärts), plus (Stunden ergänzt) } }
 * → { tage: [{ datum, stunden, art: '8h'|'an'|'ab'|'24h'|'', satz, kuerzung, betrag, projekte }], summe, anzahl }
 */
export function verpflegungMonat({ zeiten = [], mitarbeiterId, monat, eingaben = {}, einst = VP_STANDARD, dreiMonate = {} } = {}) {
  const von = `${monat}-01`;
  const bis = `${monat}-31`;
  const abw = Object.fromEntries(abwesenheitTage(zeiten, mitarbeiterId, { von, bis }).map((t) => [t.datum, t]));
  const nachtAus = (d) => !!eingaben[d]?.u;
  const datumsliste = new Set(Object.keys(abw));
  for (const d of Object.keys(eingaben)) if (eingaben[d]?.u) { datumsliste.add(d); datumsliste.add(plusTage(d, 1)); }
  for (const d of [...datumsliste]) if (!d.startsWith(monat)) datumsliste.delete(d);
  const tage = [];
  for (const datum of [...datumsliste].sort()) {
    const ein = eingaben[datum] || {};
    const t = abw[datum];
    const stunden = t ? Math.round(((t.e - t.a + 2 * einst.wegMinuten) / 60 + (Number(ein.plus) || 0)) * 10) / 10 : 0;
    const vorher = nachtAus(plusTage(datum, -1));
    const nachher = nachtAus(datum);
    let art = '';
    let satz = 0;
    if (ein.aus) art = '';
    else if (vorher && nachher) { art = '24h'; satz = einst.satz24; } else if (vorher || nachher) { art = vorher ? 'ab' : 'an'; satz = einst.satz8; } else if (stunden > einst.mindestStunden) { art = '8h'; satz = einst.satz8; }
    const projekte = t ? [...t.projekte] : [];
    if (satz && projekte.length === 1 && dreiMonate[projekte[0]] && datum > dreiMonate[projekte[0]]) { art = ''; satz = 0; }
    const kuerzung = satz ? cent(Math.min(satz, (ein.f ? einst.satz24 * einst.kuerzungFruehstueck / 100 : 0) + (ein.m ? einst.satz24 * einst.kuerzungMahlzeit / 100 : 0) + (ein.a ? einst.satz24 * einst.kuerzungMahlzeit / 100 : 0))) : 0;
    tage.push({ datum, stunden, art, satz, kuerzung, betrag: cent(satz - kuerzung), projekte, f: !!ein.f, m: !!ein.m, a: !!ein.a, u: !!ein.u, aus: !!ein.aus, dreiMonate: !!(projekte.length === 1 && dreiMonate[projekte[0]] && datum > dreiMonate[projekte[0]]) });
  }
  const mit = tage.filter((t) => t.betrag > 0);
  return { tage, summe: cent(mit.reduce((n, t) => n + t.betrag, 0)), anzahl: mit.length, kuerzungen: cent(tage.reduce((n, t) => n + t.kuerzung, 0)) };
}

/** Ab wann gilt die Dreimonatsfrist je Projekt (erster Tag + 3 Monate)? Aus allen Zeiten des Mitarbeiters. */
export function dreiMonatsGrenze(zeiten = [], mitarbeiterId) {
  const erster = {};
  for (const z of zeiten) {
    if (!z || z._geloescht || z.mitarbeiterId !== mitarbeiterId || !z.projektId || !z.datum) continue;
    if (!erster[z.projektId] || z.datum < erster[z.projektId]) erster[z.projektId] = z.datum;
  }
  return Object.fromEntries(Object.entries(erster).map(([p, d]) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() + 3); return [p, x.toISOString().slice(0, 10)]; }));
}

/** Eingabe für einen Tag am Mitarbeiter speichern (älteste fallen raus). */
export function vpEingabeSetzen(m, datum, werte = {}) {
  const alt = { ...(m.verpflegung || {}) };
  const w = { f: !!werte.f, m: !!werte.m, a: !!werte.a, u: !!werte.u, aus: !!werte.aus, plus: Math.max(0, Math.min(16, Number(werte.plus) || 0)) };
  if (!w.f && !w.m && !w.a && !w.u && !w.aus && !w.plus) delete alt[datum]; else alt[datum] = w;
  const schluessel = Object.keys(alt).sort().slice(-VP_MAX_TAGE);
  return { ...m, verpflegung: Object.fromEntries(schluessel.map((k) => [k, alt[k]])) };
}

/** CSV für den Lohnexport (alle Mitarbeiter eines Monats). */
export function verpflegungCsv(listen = []) {
  const z = [['Personalnummer', 'Name', 'Monat', 'Tage', 'Pauschalen', 'Kürzungen', 'Betrag steuerfrei'].join(';')];
  for (const l of listen) z.push([l.personalnummer || '', `"${String(l.name).replace(/"/g, '""')}"`, l.monat, l.anzahl, String(cent(l.summe + l.kuerzungen).toFixed(2)).replace('.', ','), String(l.kuerzungen.toFixed(2)).replace('.', ','), String(l.summe.toFixed(2)).replace('.', ',')].join(';'));
  return `${z.join('\r\n')}\r\n`;
}
