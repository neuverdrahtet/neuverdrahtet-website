// Startseite „Heute“, „Übersicht“ (Kennzahlen je Zeitraum) und Auftragsliste.
// Reine Logik ohne DOM – in Node testbar (tests/start.test.mjs).
import { alleRechnungsbelege, offenePosten, summen, auftragsPositionen, rundeCent } from './logik.js';
import { plusTageIso, kalenderwoche, isoTag, feiertage, ABWESENHEITEN } from './team.js';
import { tagesStunden } from './kapazitaet.js';

const lebt = (x) => x && !x._geloescht;
const tage = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 864e5);

/** Begrüßung nach Uhrzeit. */
export function begruessung(stunde) {
  return stunde < 11 ? 'Guten Morgen' : stunde < 18 ? 'Guten Tag' : 'Guten Abend';
}

/** Kopfzeile: „Mittwoch, 23. Dezember · KW 52“. */
export function datumsZeile(heute) {
  const d = new Date(`${heute}T12:00:00`);
  const text = d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  return `${text} · KW ${kalenderwoche(heute).kw}`;
}

/** Auftrag fertig, aber noch keine Rechnung (abgenommen oder alle Termine vorbei). */
export function fertigOhneRechnung(p, heute, { geplant = new Set() } = {}) {
  if (!lebt(p) || p.status !== 'angenommen' || p.rechnung) return false;
  if (p.abnahme) return true;
  // Noch ein Einsatz auf der Plantafel (heute oder später): nicht fertig
  if (geplant.has(p.id)) return false;
  const t = (p.termine || []).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.datum || ''));
  return t.length > 0 && t.every((x) => x.datum < heute);
}

/** Projekte mit einem Plantafel-Eintrag heute oder später (für „fertig“ und „eingeplant“). */
export function geplanteProjekte(eintraege = [], heute) {
  return new Set(eintraege.filter((e) => e.kiProjektId && e.bis >= heute).map((e) => e.kiProjektId));
}

/** Einsätze am Tag (Plantafel-Einträge), sortiert nach Uhrzeit, mit Namen und Farben des Teams. */
export function tagesEinsaetze({ eintraege = [], mitarbeiter = [], heute }) {
  const ma = Object.fromEntries(mitarbeiter.map((m) => [m.id, m]));
  return eintraege.filter((e) => e.von <= heute && e.bis >= heute)
    .sort((a, b) => `${a.zeit || '99'}${a.titel}`.localeCompare(`${b.zeit || '99'}${b.titel}`))
    .map((e) => ({
      ...e,
      team: e.mitarbeiterIds.map((id) => ma[id]).filter(Boolean).map((m) => ({ id: m.id, name: m.name || 'Unbekannt', farbe: m.farbe || '' })),
    }));
}

/** Ein Einsatz gilt als erledigt, wenn er so markiert ist oder heute schon Zeit darauf gebucht und beendet wurde. */
export function einsatzErledigt(e, zeitenHeute = []) {
  if (['erledigt', 'dokumentiert'].includes(e.status)) return true;
  return !!e.kiProjektId && zeitenHeute.some((z) => z.projektId === e.kiProjektId && !z.laeuft && z.endzeit);
}

/**
 * Die vier Zahlen für heute: abrechenbar (fertig, ohne Rechnung), Termine
 * erledigt/gesamt, eingeplante und erfasste Stunden.
 */
export function tagesZahlen({ projekte = [], einsaetze = [], zeiten = [], mitarbeiter = [], heute, jetzt = new Date(), laufMinuten = () => 0, geplant = new Set() }) {
  const fertig = projekte.filter((p) => fertigOhneRechnung(p, heute, { geplant }));
  const zeitenHeute = zeiten.filter((z) => lebt(z) && z.datum === heute);
  const ma = Object.fromEntries(mitarbeiter.map((m) => [m.id, m]));
  const eingeplant = new Set(einsaetze.flatMap((e) => e.mitarbeiterIds).filter((id) => ma[id] && !ma[id].ausgeschieden));
  const geplantMin = Math.round([...eingeplant].reduce((n, id) => n + tagesStunden(ma[id]) * 60, 0));
  const erfasstMin = zeitenHeute.reduce((n, z) => n + (z.laeuft ? laufMinuten(z, jetzt) : Number(z.dauerMinuten) || 0), 0);
  return {
    abrechenbar: rundeCent(fertig.reduce((n, p) => n + summen(auftragsPositionen(p)).netto, 0)),
    abrechenbarAnzahl: fertig.length,
    termine: einsaetze.length,
    erledigt: einsaetze.filter((e) => einsatzErledigt(e, zeitenHeute)).length,
    eingeplant: eingeplant.size,
    geplantMin,
    erfasstMin,
    laufen: zeitenHeute.filter((z) => z.laeuft).length,
  };
}

/** Stunden und Minuten: „7 Std. 30 Min.“ bzw. „0 Std.“. */
export function stdText(min) {
  const m = Math.max(0, Math.round(Number(min) || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} Std. ${r} Min.` : `${h} Std.`;
}

/** Projekte, an denen sich seit `ab` Tagen nichts getan hat (laufend, nicht archiviert). */
export function stilleProjekte(projekte = [], heute, ab = 30) {
  return projekte.filter((p) => lebt(p) && !p.archiviert && ['entwurf', 'fragen', 'kalkuliert', 'versendet', 'angenommen'].includes(p.status) && p.geaendertAm)
    .map((p) => ({ projekt: p, tage: tage(String(p.geaendertAm).slice(0, 10), heute) }))
    .filter((x) => x.tage >= ab)
    .sort((a, b) => b.tage - a.tage);
}

/** Altbau-Begehung: neue Befunde aus der Mitarbeiter-App (letzte 7 Tage) und Befunde ohne Sanierungsangebot. */
export function begehungsHinweise(projekte = [], heute) {
  const liste = [];
  const ab = plusTageIso(heute, -7);
  for (const p of projekte) {
    if (!lebt(p) || !p.altbau?.befunde) continue;
    const an = Object.values(p.altbau.befunde).filter((b) => b?.an);
    const neu = an.filter((b) => b.von && b.am >= ab);
    const imAngebot = (p.ergebnis?.positionen || []).some((x) => x.abAus);
    if (neu.length) liste.push({ art: 'befunde', projekt: p, anzahl: neu.length, von: [...new Set(neu.map((b) => b.von))].join(', ') });
    else if (an.length && !imAngebot && !p.rechnung) liste.push({ art: 'sanierung', projekt: p, anzahl: an.length });
  }
  return liste;
}

// ---------------------------------------------------------------------------
// Übersicht: Kennzahlen je Zeitraum
// ---------------------------------------------------------------------------
export const ZEITRAEUME = [
  ['monat', 'Monat'], ['quartal', 'Quartal'], ['jahr', 'Jahr'], ['vorjahr', 'Vorjahr'],
];

export function zeitraum(art, heute) {
  const j = Number(heute.slice(0, 4));
  const m = Number(heute.slice(5, 7));
  const p2 = (n) => String(n).padStart(2, '0');
  const letzter = (jahr, monat) => new Date(Date.UTC(jahr, monat, 0)).getUTCDate();
  if (art === 'monat') return { von: `${j}-${p2(m)}-01`, bis: `${j}-${p2(m)}-${letzter(j, m)}`, titel: new Date(`${heute}T12:00:00`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }) };
  if (art === 'quartal') {
    const q = Math.floor((m - 1) / 3);
    return { von: `${j}-${p2(q * 3 + 1)}-01`, bis: `${j}-${p2(q * 3 + 3)}-${letzter(j, q * 3 + 3)}`, titel: `${q + 1}. Quartal ${j}` };
  }
  if (art === 'vorjahr') return { von: `${j - 1}-01-01`, bis: `${j - 1}-12-31`, titel: String(j - 1) };
  return { von: `${j}-01-01`, bis: `${j}-12-31`, titel: String(j) };
}

const imZeitraum = (d, z) => !!d && String(d).slice(0, 10) >= z.von && String(d).slice(0, 10) <= z.bis;
const angenommen = (p) => !!(p.angebot?.unterschrift || ['angenommen', 'berechnet', 'bezahlt'].includes(p.status) || p.rechnung || (p.abschlaege || []).length);

/** Umsatz, Angebote, Annahmequote und neue Aufträge im Zeitraum; Stand-Werte (offen, Bestand) immer zum heutigen Tag. */
export function kennzahlenZeitraum(projekte = [], { von, bis, heute = isoTag() }) {
  const z = { von, bis };
  const liste = projekte.filter(lebt);
  const belege = alleRechnungsbelege(liste).filter((b) => imZeitraum(b.datum, z));
  const angebote = liste.filter((p) => p.angebot && imZeitraum(p.angebot.datum, z));
  const entschieden = angebote.filter((p) => angenommen(p) || p.status === 'abgelehnt');
  const posten = offenePosten(liste, heute);
  const auftraege = liste.filter((p) => p.status === 'angenommen' && !p.rechnung);
  const offen = liste.filter((p) => p.status === 'versendet' && p.angebot);
  const netto = (pos) => summen(pos || []).netto;
  return {
    umsatz: rundeCent(belege.reduce((n, b) => n + b.netto, 0)),
    rechnungen: belege.length,
    angebote: angebote.length,
    angebotsvolumen: rundeCent(angebote.reduce((n, p) => n + netto(p.angebot.positionen || p.ergebnis?.positionen), 0)),
    quote: entschieden.length ? Math.round((entschieden.filter(angenommen).length / entschieden.length) * 100) : null,
    gewonnen: rundeCent(angebote.filter(angenommen).reduce((n, p) => n + netto(p.angebot.positionen || p.ergebnis?.positionen), 0)),
    offen: rundeCent(posten.reduce((n, o) => n + o.betrag, 0)),
    offenAnzahl: posten.length,
    ueberfaellig: rundeCent(posten.filter((o) => o.ueberfaellig > 0).reduce((n, o) => n + o.betrag, 0)),
    auftragsbestand: rundeCent(auftraege.reduce((n, p) => n + netto(auftragsPositionen(p)), 0)),
    auftraege: auftraege.length,
    angeboteOffen: rundeCent(offen.reduce((n, p) => n + netto(p.angebot.positionen || p.ergebnis?.positionen), 0)),
    angeboteOffenAnzahl: offen.length,
  };
}

/** Umsatz je Monat im Zeitraum (für das kleine Balkendiagramm). */
export function umsatzMonate(projekte = [], { von, bis }) {
  const monate = [];
  for (let d = von.slice(0, 7); d <= bis.slice(0, 7);) {
    monate.push({ monat: d, netto: 0 });
    const [j, m] = d.split('-').map(Number);
    d = m === 12 ? `${j + 1}-01` : `${j}-${String(m + 1).padStart(2, '0')}`;
  }
  for (const b of alleRechnungsbelege(projekte.filter(lebt))) {
    const x = monate.find((mo) => String(b.datum).startsWith(mo.monat));
    if (x) x.netto = rundeCent(x.netto + b.netto);
  }
  return monate;
}

// ---------------------------------------------------------------------------
// Auftragsliste
// ---------------------------------------------------------------------------
export const AUFTRAG_FILTER = [
  ['alle', 'Alle Aufträge'],
  ['nicht-eingeplant', 'Nicht eingeplant'],
  ['eingeplant', 'Eingeplant'],
  ['in-arbeit', 'In Arbeit'],
  ['fertig', 'Fertig, nicht abgerechnet'],
  ['abgerechnet', 'Abgerechnet, offen'],
  ['bezahlt', 'Bezahlt'],
];
export const ANGEBOT_FILTER = [
  ['offen', 'Offen'],
  ['entwurf', 'Entwurf'],
  ['versendet', 'Versendet'],
  ['angenommen', 'Angenommen'],
  ['abgelehnt', 'Abgelehnt'],
];

/** Stand eines Auftrags aus Status, Terminen, Zeiten und Rechnung; null = kein Auftrag. */
export function auftragsStand(p, { heute, zeitenProjekte = new Set(), geplant = new Set() } = {}) {
  if (!lebt(p)) return null;
  if (p.status === 'bezahlt') return 'bezahlt';
  if (p.status === 'berechnet' || (p.rechnung && p.status !== 'abgelehnt')) return 'abgerechnet';
  if (p.status !== 'angenommen') return null;
  if (fertigOhneRechnung(p, heute, { geplant })) return 'fertig';
  const termine = (p.termine || []).filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t.datum || ''));
  if ((p.zeiten || []).length || zeitenProjekte.has(p.id) || termine.some((t) => t.datum <= heute)) return 'in-arbeit';
  if (geplant.has(p.id) || termine.some((t) => t.datum > heute)) return 'eingeplant';
  return 'nicht-eingeplant';
}

/** Stand eines Angebots; null = kein Angebot (noch keine Kalkulation). */
export function angebotsStand(p) {
  if (!lebt(p) || !p.ergebnis) return null;
  if (p.status === 'abgelehnt') return 'abgelehnt';
  if (angenommen(p)) return 'angenommen';
  if (p.status === 'versendet') return 'versendet';
  return 'entwurf';
}

/** Zeilen der Auftrags- bzw. Angebotsliste mit Filter, Zählern und Suche. */
export function auftragsListe(projekte = [], { art = 'auftrag', filter = '', heute, zeitenProjekte = new Set(), geplant = new Set(), einsaetze = [], suche = '', kundenName = () => '' } = {}) {
  const standVon = art === 'angebot' ? (p) => angebotsStand(p) : (p) => auftragsStand(p, { heute, zeitenProjekte, geplant });
  const alle = projekte.map((p) => ({ projekt: p, stand: standVon(p) })).filter((x) => x.stand);
  const zaehler = {};
  for (const x of alle) zaehler[x.stand] = (zaehler[x.stand] || 0) + 1;
  zaehler.alle = alle.filter((x) => x.stand !== 'bezahlt').length;
  zaehler.offen = alle.filter((x) => x.stand === 'entwurf' || x.stand === 'versendet').length;
  const f = filter || (art === 'angebot' ? 'offen' : 'alle');
  const passt = (x) => (f === 'alle' ? x.stand !== 'bezahlt' : f === 'offen' ? ['entwurf', 'versendet'].includes(x.stand) : x.stand === f);
  const q = String(suche || '').trim().toLowerCase();
  const zeilen = alle.filter(passt).filter((x) => !q || [x.projekt.titel, x.projekt.ort, x.projekt.angebot?.nummer, x.projekt.rechnung?.nummer, kundenName(x.projekt)].some((v) => String(v || '').toLowerCase().includes(q)))
    .map((x) => {
      const p = x.projekt;
      const ausTafel = einsaetze.filter((e) => e.kiProjektId === p.id && e.bis >= heute).map((e) => ({ datum: e.von < heute ? heute : e.von, von: e.zeit || '', titel: e.titel }));
      const naechster = [...(p.termine || []).filter((t) => t.datum >= heute), ...ausTafel].sort((a, b) => `${a.datum}${a.von || ''}`.localeCompare(`${b.datum}${b.von || ''}`))[0] || null;
      const pos = art === 'angebot' ? (p.angebot?.positionen || p.ergebnis?.positionen || []) : auftragsPositionen(p);
      return { ...x, netto: summen(pos).netto, termin: naechster, datum: (art === 'angebot' ? p.angebot?.datum : p.rechnung?.datum) || String(p.geaendertAm || '').slice(0, 10) };
    })
    .sort((a, b) => (a.termin?.datum || '9999').localeCompare(b.termin?.datum || '9999') || String(b.projekt.geaendertAm || '').localeCompare(String(a.projekt.geaendertAm || '')));
  return { zeilen, zaehler, filter: f, summe: rundeCent(zeilen.reduce((n, z) => n + z.netto, 0)) };
}

// ---------------------------------------------------------------------------
// Woche, Team heute, Eingang & Bestellungen, Fristen
// ---------------------------------------------------------------------------
const WT_KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const wochentag = (d) => new Date(`${d}T12:00:00Z`).getUTCDay();
const tageBis = (heute, d) => Math.round((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${heute}T12:00:00Z`)) / 86400000);
const istIso = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const aktivMa = (m) => m && !m.ausgeschieden && !m._geloescht;

/** Abwesenheiten (Urlaub, krank …) aus den Mitarbeiterakten an einem Tag, je Mitarbeiter-ID. */
export function abwesendAm(akten = [], datum) {
  const out = new Map();
  for (const a of akten || []) {
    if (!a || a._geloescht) continue;
    const x = (a.abwesenheiten || []).find((w) => w.von <= datum && (w.bis || w.von) >= datum);
    if (x) out.set(a.id, { art: x.art, label: (ABWESENHEITEN.find(([k]) => k === x.art) || [x.art, x.art])[1], bis: x.bis || x.von, halb: !!x.halb });
  }
  return out;
}

/** Nächste Tage ab heute mit Einsätzen, Team und Abwesenheiten je Tag. */
export function wochenStreifen({ eintraege = [], mitarbeiter = [], akten = [], heute, tage = 7, land = 'NW' }) {
  const ft = new Map();
  for (const j of new Set([heute.slice(0, 4), plusTageIso(heute, tage).slice(0, 4)])) for (const [d, n] of feiertage(Number(j), land || 'NW')) ft.set(d, n);
  const team = mitarbeiter.filter(aktivMa);
  return Array.from({ length: tage }, (_, i) => {
    const datum = plusTageIso(heute, i);
    const wt = wochentag(datum);
    const einsaetze = tagesEinsaetze({ eintraege, mitarbeiter, heute: datum });
    const leute = new Map();
    for (const e of einsaetze) for (const t of e.team) leute.set(t.id, t);
    const abw = abwesendAm(akten, datum);
    return {
      datum, tag: Number(datum.slice(8, 10)), wochentag: WT_KURZ[wt], heute: i === 0, wochenende: wt === 0 || wt === 6,
      feiertag: ft.get(datum) || '', einsaetze, anzahl: einsaetze.length, team: [...leute.values()],
      abwesend: team.filter((m) => abw.has(m.id)).length,
    };
  });
}

/** Erster Einsatz nach heute (für den Hinweis, wenn heute nichts ansteht). */
export function naechsterEinsatz(eintraege = [], heute) {
  return eintraege.filter((e) => e.von > heute).sort((a, b) => `${a.von}${a.zeit || '99'}`.localeCompare(`${b.von}${b.zeit || '99'}`))[0] || null;
}

/** Wer ist heute eingeplant, wer frei, wer abwesend. */
export function teamHeute({ mitarbeiter = [], akten = [], einsaetze = [], heute }) {
  const abw = abwesendAm(akten, heute);
  const eingeplantIds = new Set(einsaetze.flatMap((e) => e.mitarbeiterIds || []));
  const team = mitarbeiter.filter(aktivMa).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'de'));
  const abwesend = team.filter((m) => abw.has(m.id)).map((m) => ({ m, ...abw.get(m.id) }));
  return {
    abwesend,
    eingeplant: team.filter((m) => eingeplantIds.has(m.id) && !(abw.has(m.id) && !abw.get(m.id).halb)),
    frei: team.filter((m) => !eingeplantIds.has(m.id) && !abw.has(m.id)),
    arbeitstag: ![0, 6].includes(wochentag(heute)),
  };
}

/** Offene Eingangsrechnungen, die überfällig sind oder in den nächsten Tagen fällig werden. */
export function faelligeEingaenge(belege = [], heute, tage = 7) {
  return (belege || []).filter((b) => b && !b._geloescht && b.status !== 'bezahlt' && istIso(b.faelligAm) && tageBis(heute, b.faelligAm) <= tage)
    .map((b) => ({ b, tage: tageBis(heute, b.faelligAm), ueberfaellig: b.faelligAm < heute }))
    .sort((x, y) => x.b.faelligAm.localeCompare(y.b.faelligAm));
}

/**
 * Bestellungen, um die man sich kümmern muss: noch nicht abgeschickt (Entwurf),
 * Lieferung überfällig oder in den nächsten Tagen erwartet. Erwartet: Ausgabe von bestellUebersicht.
 */
export function bestellungenBald(uebersicht = [], heute, tage = 3) {
  return uebersicht.filter((x) => x.status === 'entwurf' || (x.offen && istIso(x.b.liefertermin) && tageBis(heute, x.b.liefertermin) <= tage))
    .map((x) => ({ ...x, grund: x.status === 'entwurf' ? 'entwurf' : x.verzug ? 'verzug' : 'kommt' }))
    .sort((a, b) => ({ verzug: 0, kommt: 1, entwurf: 2 })[a.grund] - ({ verzug: 0, kommt: 1, entwurf: 2 })[b.grund] || String(a.b.liefertermin || '9').localeCompare(String(b.b.liefertermin || '9')));
}

/** Fristen aus verschiedenen Quellen ({datum, titel, sub, href, icon, schluessel}) für die nächsten Tage. */
export function fristenVorschau(eintraege = [], heute, tage = 14) {
  const gesehen = new Set();
  return eintraege.filter((f) => f && istIso(f.datum) && tageBis(heute, f.datum) <= tage)
    .filter((f) => { const k = f.schluessel || `${f.datum}|${f.titel}|${f.sub || ''}`; if (gesehen.has(k)) return false; gesehen.add(k); return true; })
    .map((f) => ({ ...f, tage: tageBis(heute, f.datum), ueberfaellig: f.datum < heute }))
    .sort((a, b) => a.datum.localeCompare(b.datum) || String(a.titel).localeCompare(String(b.titel), 'de'));
}

/** „heute“, „morgen“, „in 3 Tagen“, „seit 2 Tagen“. */
export function tageText(t) {
  if (t === 0) return 'heute';
  if (t === 1) return 'morgen';
  if (t === -1) return 'seit gestern';
  return t < 0 ? `seit ${-t} Tagen` : `in ${t} Tagen`;
}

/**
 * Guten-Morgen-Übersicht je Tag (für den Push um 6 Uhr). einsaetze: [{ zeit, titel, ort }],
 * zusatz: kurze Hinweise („2 Rechnungen fällig“). Tage ohne alles entfallen.
 */
export function morgenNachricht({ datum, vorname = '', einsaetze = [], zusatz = [], url = '#/' }) {
  const hinweise = zusatz.filter(Boolean);
  if (!einsaetze.length && !hinweise.length) return null;
  const sortiert = [...einsaetze].sort((a, b) => `${a.zeit || '99'}${a.titel}`.localeCompare(`${b.zeit || '99'}${b.titel}`));
  const erster = sortiert[0];
  const teile = [];
  if (erster) {
    const anzahl = `${sortiert.length} ${sortiert.length === 1 ? 'Einsatz' : 'Einsätze'}`;
    const wo = [erster.titel, erster.ort].filter(Boolean).join(', ');
    teile.push(`${anzahl}${erster.zeit ? ` – los geht's ${erster.zeit} Uhr` : ''}${wo ? `: ${wo}` : ''}${sortiert.length > 1 ? ` (+${sortiert.length - 1})` : ''}`);
  } else teile.push('Heute nichts eingeplant');
  return { datum, titel: `☀️ Guten Morgen${vorname ? `, ${vorname}` : ''}`, text: [...teile, ...hinweise].join(' · ').slice(0, 240), url };
}

/** Büro: Übersicht der nächsten Tage aus Woche, Eingangsrechnungen und Fristen. */
export function morgenPlanBuero({ woche = [], belege = [], fristen = [], vorname = '', heute }) {
  const n = (k, eins, mehr) => `${k} ${k === 1 ? eins : mehr}`;
  return woche.map((d) => {
    const ersterTag = d.datum === heute;
    const zahlen = (belege || []).filter((b) => b && !b._geloescht && b.status !== 'bezahlt' && istIso(b.faelligAm) && (b.faelligAm === d.datum || (ersterTag && b.faelligAm < d.datum)));
    const fr = fristen.filter((f) => f.datum === d.datum || (ersterTag && f.datum < d.datum));
    const zusatz = [
      d.feiertag ? `Feiertag: ${d.feiertag}` : '',
      d.abwesend ? `${d.abwesend} abwesend` : '',
      zahlen.length ? `${n(zahlen.length, 'Rechnung', 'Rechnungen')} zu zahlen` : '',
      fr.length ? (fr.length === 1 ? `Frist: ${fr[0].titel}` : `${fr.length} Fristen`) : '',
    ];
    if ((d.wochenende || d.feiertag) && !d.anzahl) return null;
    return morgenNachricht({ datum: d.datum, vorname, einsaetze: d.einsaetze.map((e) => ({ zeit: e.zeit, titel: e.kunde || e.titel, ort: e.ort })), zusatz, url: '#/' });
  }).filter(Boolean);
}

/** Mitarbeiter: eigene Termine (Plantafel) und Baustellentermine der nächsten Tage. */
export function morgenPlanMitarbeiter({ termine = [], baustellen = [], vorname = '', heute, tage = 7 }) {
  const bMap = Object.fromEntries(baustellen.map((b) => [b.id, b]));
  const ort = (b) => (b ? b.ort || [b.kunde?.plz, b.kunde?.ort].filter(Boolean).join(' ') : '');
  return Array.from({ length: tage }, (_, i) => {
    const datum = plusTageIso(heute, i);
    const liste = [];
    const verknuepft = new Set();
    for (const t of termine) {
      if (t._geloescht || t.status === 'storniert') continue;
      const tag = String(t.start || '').slice(0, 10);
      const ende = t.ende && t.ende > tag ? t.ende : tag;
      if (!(tag <= datum && ende >= datum)) continue;
      const b = bMap[t.kiProjektId];
      liste.push({ zeit: tag === datum ? String(t.start).slice(11, 16) : '', titel: t.titel || b?.titel || 'Termin', ort: ort(b) || String(t.ort || '') });
      verknuepft.add(t.id);
    }
    for (const b of baustellen) {
      for (const t of b.termine || []) {
        if (t.datum !== datum || (t.tafelTerminId && verknuepft.has(t.tafelTerminId))) continue;
        liste.push({ zeit: t.von || '', titel: t.titel || b.titel, ort: ort(b) });
      }
    }
    return morgenNachricht({ datum, vorname, einsaetze: liste, url: '#/' });
  }).filter(Boolean);
}

/** Bereiche der Startseite „Heute“ (Spalte haupt = links/oben, seite = rechts/unten). */
export const START_BEREICHE = [
  { id: 'zahlen', name: 'Zahlen des Tages', spalte: 'oben' },
  { id: 'braucht', name: 'Braucht dich', spalte: 'haupt' },
  { id: 'baustelle', name: 'Heute auf der Baustelle (Karte, Team)', spalte: 'haupt' },
  { id: 'woche', name: 'Nächste 7 Tage', spalte: 'haupt' },
  { id: 'angebote', name: 'Offene Angebote', spalte: 'seite' },
  { id: 'rechnungen', name: 'Offene Rechnungen', spalte: 'seite' },
  { id: 'eingang', name: 'Eingang & Bestellungen', spalte: 'seite' },
  { id: 'fristen', name: 'Fristen', spalte: 'seite' },
  { id: 'termine', name: 'Termine', spalte: 'seite' },
];

/**
 * Gespeicherte Anpassung ({ reihenfolge: [ids], aus: [ids] }) auf die bekannten
 * Bereiche anwenden; Unbekanntes fällt weg, neue Bereiche kommen ans Ende ihrer Spalte.
 */
export function startLayout(gespeichert = {}) {
  const ids = START_BEREICHE.map((b) => b.id);
  const reihe = (Array.isArray(gespeichert?.reihenfolge) ? gespeichert.reihenfolge : []).filter((id, i, a) => ids.includes(id) && a.indexOf(id) === i);
  const aus = new Set((Array.isArray(gespeichert?.aus) ? gespeichert.aus : []).filter((id) => ids.includes(id)));
  const sortiert = [...reihe, ...ids.filter((id) => !reihe.includes(id))].map((id) => START_BEREICHE.find((b) => b.id === id));
  const alle = sortiert.map((b) => ({ ...b, an: !aus.has(b.id) }));
  return {
    alle,
    an: (id) => !aus.has(id),
    haupt: alle.filter((b) => b.spalte === 'haupt' && b.an).map((b) => b.id),
    seite: alle.filter((b) => b.spalte === 'seite' && b.an).map((b) => b.id),
    geaendert: reihe.length > 0 || aus.size > 0,
  };
}

/** Bereich innerhalb seiner Spalte um eins nach oben (-1) oder unten (+1) schieben. */
export function startVerschieben(reihenfolge, id, richtung) {
  const liste = [...reihenfolge];
  const b = START_BEREICHE.find((x) => x.id === id);
  if (!b) return liste;
  const gleicheSpalte = liste.filter((x) => START_BEREICHE.find((y) => y.id === x)?.spalte === b.spalte);
  const i = gleicheSpalte.indexOf(id);
  const j = i + richtung;
  if (i < 0 || j < 0 || j >= gleicheSpalte.length) return liste;
  const a = liste.indexOf(gleicheSpalte[i]);
  const c = liste.indexOf(gleicheSpalte[j]);
  [liste[a], liste[c]] = [liste[c], liste[a]];
  return liste;
}

/**
 * Jahresziel (Umsatz netto): Stand, Soll bis heute (gleichmäßig übers Jahr),
 * was noch fehlt und wie viel dafür je verbleibendem Monat nötig ist.
 */
export function jahresziel({ ziel = 0, umsatz = 0, heute }) {
  const z = Math.max(0, Number(ziel) || 0);
  if (!z || !istIso(heute)) return null;
  const j = Number(heute.slice(0, 4));
  const m = Number(heute.slice(5, 7));
  const tagImJahr = Math.round((Date.UTC(j, m - 1, Number(heute.slice(8, 10))) - Date.UTC(j, 0, 1)) / 864e5) + 1;
  const tageJahr = (j % 4 === 0 && j % 100 !== 0) || j % 400 === 0 ? 366 : 365;
  const u = Math.max(0, Number(umsatz) || 0);
  const soll = Math.round((z * tagImJahr) / tageJahr * 100) / 100;
  const fehlt = Math.max(0, Math.round((z - u) * 100) / 100);
  const restMonate = 12 - m + 1;
  return {
    ziel: z, umsatz: u, anteil: Math.min(1, u / z), prozent: Math.round((u / z) * 100), soll, sollAnteil: Math.min(1, soll / z),
    vorsprung: Math.round((u - soll) * 100) / 100, fehlt, restMonate, proMonat: fehlt ? Math.ceil(fehlt / restMonate) : 0, erreicht: u >= z, jahr: j,
  };
}
