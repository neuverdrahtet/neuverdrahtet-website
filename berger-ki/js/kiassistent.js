// Runde 32 – Büro-Assistent: Preisherkunft je Position, Freigabepflicht,
// datensparsames KI-Protokoll und Büro-Prüfliste (Auffälligkeiten).
// Reine Logik ohne DOM – in Node testbar (tests/kiassistent.test.mjs).
//
// Grundsätze:
// - Die KI erstellt nur Entwürfe und Vorschläge. Nichts davon wird ohne Klick
//   eines berechtigten Menschen verbindlich (siehe FREIGABE_AKTIONEN).
// - Jeder Preis hat eine erkennbare Herkunft; KI-Werte sind „KI-Schätzung“,
//   auch wenn die KI eine Quelle nennt. Als Lieferantenpreis gilt nur ein
//   Preis aus einem eingelesenen Katalog/einer Preisliste des Lieferanten.
// - Das Protokoll speichert keine Inhalte (keine Texte, Fotos, Kundendaten),
//   nur Art der Aktion, Art und Menge der übergebenen Daten, Ergebnis und Zeit.
// - Die Prüfliste rechnet ohne KI (keine Kosten, keine Datenweitergabe).

import { offenePosten, alleRechnungsbelege } from './logik.js';
import { fertigOhneRechnung } from './start.js';
import { stundenBudgets, budgetText } from './budget.js';
import { deckungsbeitrag } from './deckungsbeitrag.js';
import { abweichungen } from './vertragsregeln.js';
import { wartungsDatum } from './vertraege.js';

const lebt = (x) => x && !x._geloescht;
const tageZwischen = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 864e5);
const euro = (n) => `${(Math.round((Number(n) || 0) * 100) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;

// ---------------------------------------------------------------------------
// Preisherkunft
// ---------------------------------------------------------------------------

/** Die sechs Herkunftsstufen in der Reihenfolge des Auftrags (1 = am verlässlichsten). */
export const PREIS_HERKUNFT = {
  preisliste: { nr: 1, label: 'Eigene Preisliste', kurz: 'Preisliste', zeichen: '📋' },
  lieferant: { nr: 2, label: 'Lieferantenpreis', kurz: 'Lieferant', zeichen: '🏬' },
  baustein: { nr: 3, label: 'Leistungsbaustein', kurz: 'Baustein', zeichen: '🧱' },
  historisch: { nr: 4, label: 'Vergleichbarer Auftrag', kurz: 'früherer Auftrag', zeichen: '🗂' },
  manuell: { nr: 5, label: 'Manuell hinterlegt', kurz: 'manuell', zeichen: '✍️' },
  schaetzung: { nr: 6, label: 'KI-Schätzung', kurz: 'KI-Schätzung', zeichen: '⚠️' },
};

/**
 * Herkunft des Preises einer Position.
 * Liefert { art, nr, label, kurz, zeichen, schaetzung, hinweis }.
 * hinweis: was die KI selbst als Quelle angegeben hat (nur zur Info, ungeprüft).
 */
export function preisHerkunft(pos = {}) {
  const mit = (art, hinweis = '') => ({ art, ...PREIS_HERKUNFT[art], schaetzung: art === 'schaetzung', hinweis });
  const quelle = String(pos.quelle || '').trim();
  if (pos.preisHerkunft && PREIS_HERKUNFT[pos.preisHerkunft]) return mit(pos.preisHerkunft);
  if (pos.katalogAuto || (pos.artikelnummer && pos.lieferant)) return mit('lieferant', pos.katalogText || pos.lieferant || '');
  if (pos.baustein?.id) return mit('baustein');
  if (pos.ausAuftrag || pos.historisch) return mit('historisch');
  if (pos.preisGeprueft) return mit('manuell', quelle && !/^Eigene|^Eigener/.test(quelle) ? `KI-Vorschlag „${quelle}“ geprüft` : '');
  if (pos.imKatalog || /^Eigene Preisliste|^Eigener Stundensatz/i.test(quelle)) return mit('preisliste', quelle);
  // Alles andere, was die KI mit Quelle geliefert hat (Recherche, Richtwert, Schätzung)
  if (quelle || pos.kiPreis !== undefined) return mit('schaetzung', quelle);
  return mit('manuell');
}

/** Zählt die Herkunft über alle Positionen (Titel/Alternativen/Bedarf ohne Betrag zählen nicht mit). */
export function herkunftUebersicht(positionen = []) {
  const zaehl = Object.fromEntries(Object.keys(PREIS_HERKUNFT).map((k) => [k, 0]));
  let schaetzSumme = 0;
  const schaetzungen = [];
  for (const p of positionen || []) {
    if (!p || p.titel === true || p.art === 'titel' || p.variante === 'alternativ' || p.variante === 'bedarf') continue;
    if (!(Number(p.einzelpreis) > 0)) continue;
    const h = preisHerkunft(p);
    zaehl[h.art] += 1;
    if (h.schaetzung) {
      schaetzSumme += (Number(p.menge) || 0) * (Number(p.einzelpreis) || 0);
      schaetzungen.push(p);
    }
  }
  const gesamt = Object.values(zaehl).reduce((a, b) => a + b, 0);
  return { zaehl, gesamt, schaetzungen, schaetzSumme: Math.round(schaetzSumme * 100) / 100 };
}

/** Kurzer Satz für die Positionsliste und den Angebots-Check. */
export function herkunftText(u) {
  if (!u?.gesamt) return '';
  const teile = Object.entries(u.zaehl).filter(([, n]) => n > 0).map(([k, n]) => `${n} × ${PREIS_HERKUNFT[k].label}`);
  return `Preisherkunft: ${teile.join(' · ')}${u.schaetzungen.length ? ` – ${u.schaetzungen.length} KI-Schätzung${u.schaetzungen.length === 1 ? '' : 'en'} über ${euro(u.schaetzSumme)} netto bitte vor dem Versand prüfen.` : '.'}`;
}

/** Schätzungen als vom Menschen geprüft markieren (Preis bleibt unverändert). */
export function schaetzungenBestaetigen(positionen = [], ids = null) {
  return (positionen || []).map((p) => {
    if (ids && !ids.includes(p.id)) return p;
    return preisHerkunft(p).schaetzung ? { ...p, preisGeprueft: true } : p;
  });
}

// ---------------------------------------------------------------------------
// Freigabesystem
// ---------------------------------------------------------------------------

/**
 * Aktionen, die nie von der KI ausgelöst werden, sondern immer die ausdrückliche
 * Bestätigung eines berechtigten Menschen brauchen. „wo“ beschreibt, wie die App
 * das heute sicherstellt.
 */
export const FREIGABE_AKTIONEN = [
  { id: 'angebotsversand', text: 'Verbindlicher Angebotsversand', wo: 'Versand nur über „Senden“ bzw. „PDF teilen“ durch den Nutzer' },
  { id: 'festschreibung', text: 'Rechnungsfestschreibung', wo: 'Rechnungsnummer und Festschreibung nur über „Rechnung erstellen“' },
  { id: 'zahlung', text: 'Zahlungsanweisungen', wo: 'Zahlungsvorschlag ist nur eine Liste; überwiesen wird in der Bank' },
  { id: 'lastschrift', text: 'Lastschriften', wo: 'SEPA-Datei nur auf Klick, Einreichung bei der Bank' },
  { id: 'mahnung', text: 'Mahnungen mit rechtlichen Konsequenzen', wo: 'Mahnlauf schlägt vor, jede Mahnung wird bestätigt' },
  { id: 'kuendigung', text: 'Vertragskündigungen', wo: 'nur von Hand im Vertrag' },
  { id: 'loeschung', text: 'Datenlöschung', wo: 'Löschen immer mit Rückfrage; Rechnungen sind festgeschrieben' },
  { id: 'bank', text: 'Änderungen von Bankverbindungen', wo: 'nur in den Einstellungen durch Inhaber/Büro' },
  { id: 'personal', text: 'Personalentscheidungen', wo: 'nur in der Mitarbeiterakte durch Inhaber/Büro' },
  { id: 'erklaerung', text: 'Rechtlich relevante Erklärungen', wo: 'VOB-Schreiben, Bedenkenanzeigen u. Ä. sind Entwürfe zum Prüfen' },
];

/** Darf die KI das allein? Nur Entwürfe und Vorschläge. */
export function kiDarfAllein(aktion) {
  return !FREIGABE_AKTIONEN.some((a) => a.id === aktion);
}

// ---------------------------------------------------------------------------
// KI-Protokoll (nur Metadaten)
// ---------------------------------------------------------------------------

/** KI-Endpunkte mit verständlichem Namen. Nur diese werden protokolliert. */
export const KI_AKTIONEN = {
  '/api/fragen': 'Rückfragen zur Anfrage',
  '/api/kalkulation': 'Angebot kalkulieren',
  '/api/bericht': 'Arbeitsbericht formulieren',
  '/api/antwort': 'Antwortentwurf',
  '/api/beleg': 'Eingangsbeleg lesen',
  '/api/auftrag': 'Partnerauftrag lesen',
  '/api/aufmass': 'Aufmaß aus Sprache',
  '/api/uebersetzen': 'Übersetzung',
  '/api/gliederung': 'Angebot gliedern',
  '/api/spalten': 'Spalten zuordnen (Import)',
  '/api/preisliste': 'Preisliste lesen',
};

/** Aus dem Anfrage-Inhalt nur Art und Menge der Daten ableiten – nie die Inhalte selbst. */
export function datenQuellen(body = {}) {
  const q = [];
  const n = (x) => (Array.isArray(x) ? x.length : 0);
  if (body.beschreibung) q.push('Beschreibung');
  if (n(body.antworten)) q.push(`${n(body.antworten)} Antworten`);
  if (n(body.bilder)) q.push(`${n(body.bilder)} Foto${n(body.bilder) === 1 ? '' : 's'}`);
  if (body.datei) q.push(/^data:application\/pdf/.test(String(body.datei.dataUrl || body.datei)) || body.datei.quelle === 'pdf' ? 'PDF' : 'Datei/Foto');
  if (body.text) q.push(`Text (${String(body.text).length} Zeichen)`);
  if (n(body.texte)) q.push(`${n(body.texte)} Texte`);
  if (n(body.positionen)) q.push(`${n(body.positionen)} Positionen`);
  if (n(body.preise)) q.push(`Preisliste (${n(body.preise)} Einträge)`);
  if (body.betrieb) q.push('Betriebsangaben');
  if (n(body.beispiele)) q.push(`${n(body.beispiele)} Beispielzeilen`);
  if (body.stichworte) q.push('Stichworte');
  return q;
}

/** Ein Protokolleintrag. Kein Inhalt, keine Kundendaten. */
export function protokollEintrag({ id, pfad, body = {}, ergebnis = null, fehler = null, dauerMs = 0, nutzer = {}, jetzt = new Date().toISOString() }) {
  const k = ergebnis?.kontingent || fehler?.kontingent || null;
  const anzahl = Array.isArray(ergebnis?.positionen) ? ergebnis.positionen.length : Array.isArray(ergebnis?.auftraege) ? ergebnis.auftraege.length : Array.isArray(ergebnis?.fragen) ? ergebnis.fragen.length : null;
  return {
    id,
    am: jetzt,
    aktion: KI_AKTIONEN[pfad] || pfad,
    pfad,
    quellen: datenQuellen(body),
    erfolg: !fehler,
    ...(fehler ? { fehler: fehler.status ? `HTTP ${fehler.status}` : 'Verbindung' } : {}),
    ...(anzahl !== null ? { ergebnis: `${anzahl} Einträge` } : {}),
    ...(k && typeof k === 'object' ? { kontingent: { genutzt: k.genutzt ?? k.verbraucht ?? null, frei: k.frei ?? k.rest ?? null } } : {}),
    dauerMs: Math.max(0, Math.round(dauerMs)),
    ...(nutzer.rolle ? { rolle: nutzer.rolle } : {}),
    ...(nutzer.name ? { von: String(nutzer.name).slice(0, 60) } : {}),
    entwurf: true,
  };
}

/** Einträge, die nach der Aufbewahrung (Standard 12 Monate) gelöscht werden. */
export function protokollAbgelaufen(eintraege = [], heute, monate = 12) {
  const g = new Date(`${heute}T00:00:00Z`);
  g.setUTCMonth(g.getUTCMonth() - monate);
  const grenze = g.toISOString().slice(0, 10);
  return (eintraege || []).filter((e) => String(e.am || '').slice(0, 10) < grenze);
}

/** Monatsübersicht: Aufrufe je Aktion, Fehler. */
export function protokollAuswertung(eintraege = [], monat) {
  const im = (eintraege || []).filter((e) => !monat || String(e.am || '').startsWith(monat));
  const jeAktion = {};
  for (const e of im) jeAktion[e.aktion] = (jeAktion[e.aktion] || 0) + 1;
  return { anzahl: im.length, fehler: im.filter((e) => !e.erfolg).length, jeAktion };
}

// ---------------------------------------------------------------------------
// Büro-Prüfliste (ohne KI)
// ---------------------------------------------------------------------------

export const PRUEF_ARTEN = {
  rechnung_vergessen: 'Vergessene Rechnung',
  regie_offen: 'Nicht abgerechnete Arbeitsstunden',
  material_offen: 'Nicht abgerechnetes Material',
  rechnung_doppelt: 'Mögliche doppelte Rechnung',
  auftrag_doppelt: 'Möglicher doppelter Auftrag',
  ueberfaellig: 'Überfällige Forderung',
  kosten: 'Kostenüberschreitung',
  doku: 'Fehlende Dokumentation',
  freigabe: 'Fehlende Freigabe',
  wartung: 'Fällige Wartung',
  unwirtschaftlich: 'Wirtschaftlich ungünstiger Auftrag',
  schaetzung: 'Ungeprüfte KI-Schätzpreise',
};

const normTitel = (t) => String(t || '').toLowerCase().replace(/^[a-z0-9-]+:\s*/i, '').replace(/[^a-zäöüß0-9]+/g, ' ').trim();

/**
 * Prüft den Bestand auf Auffälligkeiten. Ändert nichts.
 * Liefert [{ art, titel, text, projektId?, kundeId?, stufe: 'warn'|'info' }], wichtigste zuerst.
 */
export function bueroPruefung({ projekte = [], kunden = [], zeiten = [], vertraege = [], bestellungen = [], betrieb = {}, heute, geplant = new Set(), jetzt = new Date(`${heute}T12:00:00Z`), titel = (p) => p.titel || 'Auftrag' } = {}) {
  const liste = [];
  const ps = (projekte || []).filter(lebt);
  const kundeVon = new Map((kunden || []).filter(lebt).map((k) => [k.id, k]));
  const add = (art, p, text, stufe = 'warn', extra = {}) => liste.push({ art, titel: PRUEF_ARTEN[art], text, stufe, ...(p ? { projektId: p.id, kundeId: p.kundeId || '' } : {}), ...extra });

  // Vergessene Rechnungen: fertig (Abnahme oder alle Termine vorbei), aber keine Rechnung
  for (const p of ps) if (fertigOhneRechnung(p, heute, { geplant })) add('rechnung_vergessen', p, `„${titel(p)}“ ist fertig, aber noch nicht abgerechnet.`);

  // Unterschriebene Regieberichte, nicht abgerechnet
  for (const p of ps) {
    const offen = (p.regieberichte || []).filter((r) => r.unterschrift && !r.abgerechnet);
    if (offen.length) add('regie_offen', p, `${offen.length} unterschriebene${offen.length === 1 ? 'r' : ''} Regiebericht${offen.length === 1 ? '' : 'e'} bei „${titel(p)}“ noch nicht abgerechnet.`);
  }

  // Material, das nach der Rechnung noch für den Auftrag geliefert wurde (Wareneingang)
  const projektVon = new Map(ps.map((p) => [p.id, p]));
  for (const b of (bestellungen || []).filter((x) => lebt(x) && x.projektId && x.status !== 'storniert')) {
    const p = projektVon.get(b.projektId);
    const r = p?.rechnung;
    if (!r?.datum) continue;
    const spaet = (b.lieferungen || []).filter((l) => String(l.datum || '') > r.datum);
    if (spaet.length) add('material_offen', p, `Lieferung zu Bestellung ${b.nummer || ''} kam am ${spaet[0].datum.split('-').reverse().join('.')}, nach der Rechnung ${r.nummer || ''} – ist das Material abgerechnet?`);
  }

  // Doppelte Rechnungen: gleicher Kunde, gleicher Betrag, höchstens 14 Tage auseinander
  const belege = alleRechnungsbelege(ps).filter((b) => b.art === 'rechnung' || b.art === 'abschlag');
  const gesehen = new Set();
  for (let i = 0; i < belege.length; i++) {
    for (let j = i + 1; j < belege.length; j++) {
      const a = belege[i], b = belege[j];
      if (a.projekt.kundeId !== b.projekt.kundeId || !a.projekt.kundeId) continue;
      if (Math.abs(a.gesamt - b.gesamt) > 0.004 || !(a.gesamt > 0)) continue;
      if (!a.datum || !b.datum || Math.abs(tageZwischen(a.datum, b.datum)) > 14) continue;
      if (a.beleg.storno || b.beleg.storno) continue;
      const key = [a.beleg.nummer, b.beleg.nummer].sort().join('|');
      if (gesehen.has(key)) continue;
      gesehen.add(key);
      add('rechnung_doppelt', b.projekt, `${a.beleg.nummer || 'Rechnung'} und ${b.beleg.nummer || 'Rechnung'}: gleicher Kunde, gleicher Betrag (${euro(a.gesamt)}), ${Math.abs(tageZwischen(a.datum, b.datum))} Tage auseinander.`);
    }
  }

  // Doppelte Aufträge: gleicher Kunde, gleicher Titel, beide offen
  const offen = ps.filter((p) => !p.rechnung && !p.archiviert && p.status !== 'abgelehnt');
  const nachKey = new Map();
  for (const p of offen) {
    const key = `${p.kundeId || ''}|${normTitel(p.titel)}|${p.partner?.auftragsnummer || ''}`;
    if (!p.kundeId || !normTitel(p.titel)) continue;
    if (nachKey.has(key)) add('auftrag_doppelt', p, `„${titel(p)}“ gibt es für diesen Kunden zweimal offen.`, 'info', { zweitId: nachKey.get(key).id });
    else nachKey.set(key, p);
  }

  // Überfällige Forderungen
  for (const o of offenePosten(ps, heute).filter((x) => x.ueberfaellig > 0)) {
    add('ueberfaellig', o.projekt, `${o.beleg.nummer || 'Rechnung'} seit ${o.ueberfaellig} Tag${o.ueberfaellig === 1 ? '' : 'en'} überfällig, offen ${euro(o.betrag)}${o.mahnstufe ? ` (Mahnstufe ${o.mahnstufe})` : ''}.`);
  }

  // Kostenüberschreitung (Stundenbudget)
  for (const b of stundenBudgets({ projekte: ps, zeiten, jetzt }).filter((x) => x.stufe === 'ueber')) {
    add('kosten', b.projekt, `„${titel(b.projekt)}“: ${budgetText(b)}.`);
  }

  // Fehlende Doku und Freigaben laut Vertragsregeln des Auftraggebers (vor der Rechnung)
  for (const p of ps.filter((x) => !x.rechnung && x.status === 'angenommen')) {
    const regeln = kundeVon.get(p.kundeId)?.vertragsregeln;
    if (!regeln) continue;
    const beleg = { positionen: p.ergebnis?.positionen || [] };
    for (const a of abweichungen(beleg, { regeln, projekt: p })) {
      if (a.regel === 'doku') add('doku', p, `„${titel(p)}“: ${a.text}`);
      if (a.regel === 'freigabe' || (a.regel === 'material' && /Freigabe/.test(a.text))) add('freigabe', p, `„${titel(p)}“: ${a.text}`);
    }
  }

  // Fällige Wartungen aus Wartungsverträgen (nächster noch nicht angelegter Termin in 30 Tagen)
  // (nur Verträge mit Wartungsplanung, die nicht automatisch einplanen)
  for (const v of (vertraege || []).filter((x) => lebt(x) && x.aktiv && x.einplanen && !x.einplanen.an)) {
    let w = null;
    try {
      for (let k = v.geplant || 0, n = 0; n < 60; k++, n++) { w = wartungsDatum(v, k); if (w.bis >= heute) break; }
    } catch { w = null; }
    if (w && v.ende && w.von > v.ende) w = null;
    if (w?.datum && w.datum <= plusTage(heute, 30)) {
      const d = w.datum.split('-').reverse().join('.');
      add('wartung', null, `${v.titel || 'Wartungsvertrag'}: Wartung ${w.datum < heute ? `seit ${d} fällig` : `am ${d} fällig`}, noch nicht eingeplant.`, 'info', { vertragId: v.id, kundeId: v.kundeId || '' });
    }
  }

  // Wirtschaftlich ungünstig: berechnete Nachkalkulation mit negativem Deckungsbeitrag
  for (const p of ps.filter((x) => x.rechnung && !x.archiviert)) {
    let d = null;
    try { d = deckungsbeitrag(p, betrieb); } catch { d = null; }
    if (d?.berechnet && d.erloes > 0 && d.db < 0) add('unwirtschaftlich', p, `„${titel(p)}“: Deckungsbeitrag ${euro(d.db)} bei ${euro(d.erloes)} Erlös.`, 'info');
  }

  // Angebote mit ungeprüften KI-Schätzungen, die noch nicht versendet sind
  for (const p of ps.filter((x) => !x.angebot && !x.rechnung && x.ergebnis?.positionen?.length)) {
    const u = herkunftUebersicht(p.ergebnis.positionen);
    if (u.schaetzungen.length) add('schaetzung', p, `„${titel(p)}“: ${u.schaetzungen.length} Preis${u.schaetzungen.length === 1 ? '' : 'e'} sind KI-Schätzungen (${euro(u.schaetzSumme)} netto).`, 'info');
  }

  const rang = Object.keys(PRUEF_ARTEN);
  return liste.sort((a, b) => (a.stufe === b.stufe ? rang.indexOf(a.art) - rang.indexOf(b.art) : a.stufe === 'warn' ? -1 : 1));
}

function plusTage(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
