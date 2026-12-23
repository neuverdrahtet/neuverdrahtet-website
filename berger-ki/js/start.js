// Startseite „Heute“, „Übersicht“ (Kennzahlen je Zeitraum) und Auftragsliste.
// Reine Logik ohne DOM – in Node testbar (tests/start.test.mjs).
import { alleRechnungsbelege, offenePosten, summen, auftragsPositionen, rundeCent } from './logik.js';
import { plusTageIso, kalenderwoche, isoTag } from './team.js';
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
