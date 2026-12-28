// Arbeitsschutz: Unterweisungen mit Bestätigung der Mitarbeiter (Unterschrift
// in der Mitarbeiter-App oder vor Ort), Nachweise/Schulungen mit Ablaufdatum
// und Gefährdungsbeurteilung je Baustelle. Reine Logik
// (tests/arbeitsschutz.test.mjs). Vorlagen sind Vorschläge – Inhalte an den
// eigenen Betrieb anpassen (keine Rechtsberatung).
import { plusMonateDatum } from './aufgaben.js';

export const UNTERWEISUNG_INTERVALL = 12; // Monate (DGUV Vorschrift 1 § 4: mindestens einmal jährlich)
export const NACHWEIS_VORLAUF_TAGE = 60;
export const QUITTUNG_ERINNERN_TAGE = 7;

export const UNTERWEISUNG_VORLAGEN = [
  { id: 'elektro', titel: 'Elektrische Gefährdungen und die fünf Sicherheitsregeln', inhalt:
`• Vor Arbeitsbeginn die fünf Sicherheitsregeln (DIN VDE 0105-100) in dieser Reihenfolge:
  1. Freischalten
  2. Gegen Wiedereinschalten sichern
  3. Spannungsfreiheit allpolig feststellen
  4. Erden und kurzschließen
  5. Benachbarte, unter Spannung stehende Teile abdecken oder abschranken
• Nach der Arbeit in umgekehrter Reihenfolge aufheben.
• Spannungsprüfer vor und nach dem Messen an einer bekannten Spannungsquelle prüfen.
• Arbeiten unter Spannung nur mit ausdrücklicher Anweisung, Ausbildung und Schutzausrüstung.
• Elektrotechnisch unterwiesene Personen arbeiten nur unter Leitung und Aufsicht einer Elektrofachkraft.
• Bei einem Stromunfall: Stromkreis unterbrechen, Notruf 112, Erste Hilfe, Arzt aufsuchen – auch wenn es einem gut geht.` },
  { id: 'leitern', titel: 'Leitern, Tritte und Arbeiten in der Höhe', inhalt:
`• Leitern vor jeder Benutzung auf Schäden prüfen, beschädigte Leitern sofort aussortieren.
• Anlegeleitern im Winkel von etwa 65–75° aufstellen, gegen Wegrutschen sichern, mindestens 1 m über die Austrittsstelle.
• Nicht von der obersten Sprosse/Stufe arbeiten, nicht seitlich hinauslehnen.
• Leitern nur für kurze Arbeiten mit geringer Gefährdung, sonst Gerüst oder Hubarbeitsbühne.
• Hubarbeitsbühnen nur nach Einweisung und mit Auffanggurt, wenn vorgeschrieben.
• Offene Schächte, Deckenöffnungen und Treppenaugen absichern oder melden.` },
  { id: 'psa', titel: 'Persönliche Schutzausrüstung (PSA)', inhalt:
`• Auf der Baustelle immer Sicherheitsschuhe, je nach Arbeit Helm, Schutzbrille, Gehörschutz, Handschuhe und Warnweste.
• Bei Arbeiten mit Lichtbogengefahr: Gesichtsschutz und Störlichtbogen-Schutzkleidung.
• Beim Bohren/Stemmen in Staub: Atemschutz (mindestens FFP2), Absaugung nutzen.
• PSA vor Gebrauch prüfen, Mängel melden – Ersatz gibt es im Betrieb.` },
  { id: 'werkzeug', titel: 'Elektrowerkzeuge, Leitungsroller, Prüffristen', inhalt:
`• Nur geprüfte Geräte verwenden (Prüfplakette), beschädigte Geräte und Leitungen sofort aus dem Verkehr ziehen und melden.
• Leitungsroller bei Last ganz abrollen, nur auf der Baustelle zugelassene Leitungen (z. B. H07RN-F).
• Auf Baustellen nur über Baustromverteiler bzw. Fehlerstrom-Schutzeinrichtung anschließen.
• Schutzvorrichtungen nicht entfernen, Trennscheiben und Bohrer passend zum Gerät.` },
  { id: 'baustelle', titel: 'Verhalten auf der Baustelle', inhalt:
`• Vor Beginn mit dem Verantwortlichen vor Ort absprechen: andere Gewerke, Gefahren, Zugänge.
• Ordnung halten, Stolperstellen vermeiden, Leitungen nicht quer über Wege.
• Nicht allein an gefährlichen Stellen arbeiten (z. B. unter Spannung, in engen Räumen).
• Bei Verdacht auf Asbest oder andere Schadstoffe (alte Platten, Kleber, Dämmung): Arbeit sofort einstellen und melden.
• Unfälle und Beinahe-Unfälle immer melden.` },
  { id: 'notfall', titel: 'Erste Hilfe, Notfall und Brandschutz', inhalt:
`• Notruf 112. Wo ist der Verbandkasten (Fahrzeug, Baustelle)? Wer ist Ersthelfer?
• Jede Verletzung ins Verbandbuch eintragen bzw. dem Büro melden.
• Feuerlöscher im Fahrzeug: Standort und Bedienung kennen.
• Bei Heißarbeiten (Löten, Trennen): brennbare Stoffe entfernen, Feuerlöscher bereit, nachher kontrollieren.` },
  { id: 'fahrzeug', titel: 'Firmenfahrzeuge und Ladungssicherung', inhalt:
`• Vor Fahrtantritt Sichtkontrolle (Reifen, Licht, Schäden), Mängel melden.
• Ladung sichern: Material und Leitern so befestigen, dass nichts verrutschen kann; Zuladung beachten.
• Kein Alkohol, kein Handy am Steuer. Führerscheinkontrolle im Büro regelmäßig vorzeigen.` },
];

export const QUALI_ARTEN = {
  ersthelfer: { titel: 'Ersthelfer-Ausbildung / Fortbildung', monate: 24 },
  vefk: { titel: 'Bestellung verantwortliche Elektrofachkraft (VEFK)', monate: 0 },
  efk: { titel: 'Bestellung Elektrofachkraft', monate: 0 },
  efk_ft: { titel: 'Elektrofachkraft für festgelegte Tätigkeiten', monate: 0 },
  eup: { titel: 'Elektrotechnisch unterwiesene Person (EuP)', monate: 0 },
  schalt: { titel: 'Schaltberechtigung', monate: 0 },
  aus: { titel: 'Arbeiten unter Spannung (AuS)', monate: 0 },
  buehne: { titel: 'Hubarbeitsbühne (Bedienerausweis)', monate: 0 },
  stapler: { titel: 'Flurförderzeug / Stapler', monate: 0 },
  brandschutz: { titel: 'Brandschutzhelfer', monate: 0 },
  sibe: { titel: 'Bestellung Sicherheitsbeauftragter', monate: 0 },
  vorsorge: { titel: 'Arbeitsmedizinische Vorsorge', monate: 0 },
  ju_erst: { titel: 'Erstuntersuchung Jugendarbeitsschutz (§ 32 JArbSchG)', monate: 0 },
  ju_nach: { titel: 'Nachuntersuchung Jugendarbeitsschutz (§ 33 JArbSchG)', monate: 0 },
  fuehrerschein: { titel: 'Führerscheinkontrolle', monate: 6 },
  sonstiges: { titel: 'Sonstiger Nachweis', monate: 0 },
};

/** Gefährdungen je Baustelle mit Standard-Schutzmaßnahmen. */
export const GEFAEHRDUNGEN = [
  { id: 'spannung', titel: 'Elektrische Spannung (Arbeiten an/nahe aktiven Teilen)', massnahmen: ['Fünf Sicherheitsregeln anwenden', 'Spannungsfreiheit vor Ort feststellen', 'Benachbarte aktive Teile abdecken', 'Schaltberechtigung geklärt'] },
  { id: 'absturz', titel: 'Absturz (Leiter, Gerüst, Dach, Öffnungen)', massnahmen: ['Geprüfte Leiter / Gerüst nutzen', 'Öffnungen absichern', 'Hubarbeitsbühne mit Gurt'] },
  { id: 'staub', titel: 'Staub beim Bohren, Stemmen, Schlitzen', massnahmen: ['Absaugung nutzen', 'Atemschutz FFP2', 'Asbest-Verdacht vorher klären'] },
  { id: 'laerm', titel: 'Lärm', massnahmen: ['Gehörschutz tragen'] },
  { id: 'heiss', titel: 'Brand (Löten, Trennen, Heißarbeiten)', massnahmen: ['Feuerlöscher bereit', 'Brennbares entfernen', 'Nachkontrolle'] },
  { id: 'enge', titel: 'Enge Räume, Schächte, Keller', massnahmen: ['Nicht allein arbeiten', 'Belüftung prüfen'] },
  { id: 'allein', titel: 'Alleinarbeit', massnahmen: ['Regelmäßig melden', 'Handy erreichbar'] },
  { id: 'verkehr', titel: 'Straßenverkehr / Fahrzeuge auf der Baustelle', massnahmen: ['Warnweste tragen', 'Arbeitsstelle absperren'] },
  { id: 'fremd', titel: 'Andere Gewerke vor Ort', massnahmen: ['Mit Bauleitung abstimmen', 'Arbeitsbereich kennzeichnen'] },
  { id: 'wetter', titel: 'Hitze, Kälte, Nässe (Arbeiten im Freien)', massnahmen: ['Pausen und Trinken', 'Wetterschutzkleidung'] },
];

const istDatum = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const tageZwischen = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const txt = (v, max) => String(v ?? '').trim().slice(0, max);
const de = (iso) => (istDatum(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

// ---------------------------------------------------------------------------
// Unterweisungen
// ---------------------------------------------------------------------------
export function unterweisung(e = {}, { alt = null, id, heute, jetzt = new Date() } = {}) {
  const titel = txt(e.titel, 160);
  const inhalt = txt(e.inhalt, 8000);
  if (!titel) throw new Error('Bitte ein Thema angeben.');
  if (!inhalt) throw new Error('Bitte den Inhalt der Unterweisung eintragen.');
  const datum = istDatum(e.datum) ? e.datum : heute;
  const intervall = Number(e.intervallMonate ?? UNTERWEISUNG_INTERVALL);
  const mitarbeiterIds = [...new Set((e.mitarbeiterIds || []).map(String).filter(Boolean))].slice(0, 200);
  if (!mitarbeiterIds.length) throw new Error('Bitte mindestens einen Mitarbeiter auswählen.');
  // Ändert sich der Inhalt, müssen alle neu bestätigen
  const version = alt ? (alt.inhalt !== inhalt || alt.titel !== titel ? (alt.version || 1) + 1 : (alt.version || 1)) : 1;
  return {
    ...(alt || {}),
    id: alt?.id || id,
    titel, inhalt, datum,
    intervallMonate: Number.isFinite(intervall) && intervall >= 0 && intervall <= 60 ? Math.round(intervall) : UNTERWEISUNG_INTERVALL,
    durchgefuehrtVon: txt(e.durchgefuehrtVon, 80),
    mitarbeiterIds,
    version,
    erstelltAm: alt?.erstelltAm || jetzt.toISOString(),
  };
}

export const quittungId = (bezugId, version, maId) => `${bezugId}_v${version}_${maId}`;

/** Bestätigung eines Mitarbeiters (Unterweisung oder Gefährdungsbeurteilung). */
export function quittung({ bezug = 'unterweisung', bezugId, version = 1, mitarbeiterId, uid, name, unterschrift = null, vorOrt = false }, jetzt = new Date()) {
  if (!bezugId || !mitarbeiterId) throw new Error('Bestätigung unvollständig.');
  return {
    id: quittungId(bezugId, version, mitarbeiterId),
    bezug, bezugId, version, mitarbeiterId, uid,
    name: txt(name, 80),
    am: jetzt.toISOString(),
    ...(unterschrift ? { unterschrift: { bild: unterschrift.bild, name: txt(unterschrift.name, 80), ort: txt(unterschrift.ort, 80) } } : {}),
    ...(vorOrt ? { vorOrt: true } : {}),
  };
}

const gueltigeQuittung = (q, bezugId, version, maId) => q.bezugId === bezugId && q.version === version && q.mitarbeiterId === maId && !q._geloescht;

/** Stand einer Unterweisung je Mitarbeiter. */
export function unterweisungStand(u, quittungen = [], heute) {
  const version = u.version || 1;
  const je = u.mitarbeiterIds.map((maId) => ({ mitarbeiterId: maId, quittung: quittungen.find((q) => gueltigeQuittung(q, u.id, version, maId)) || null }));
  const bestaetigt = je.filter((x) => x.quittung).length;
  const wiederholen = u.intervallMonate ? plusMonateDatum(u.datum, u.intervallMonate) : '';
  return { je, bestaetigt, gesamt: je.length, komplett: bestaetigt === je.length, wiederholen, faellig: !!(wiederholen && wiederholen <= heute) };
}

/** Offene Unterweisungen eines Mitarbeiters (für die Mitarbeiter-App). */
export function offeneUnterweisungen(unterweisungen = [], quittungen = [], maId) {
  return unterweisungen
    .filter((u) => !u._geloescht && (u.mitarbeiterIds || []).includes(maId) && !quittungen.some((q) => gueltigeQuittung(q, u.id, u.version || 1, maId)))
    .sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
}

/** Letzte bestätigte Unterweisung je Mitarbeiter (Datum der Quittung). */
export function letzteUnterweisung(maId, quittungen = []) {
  return quittungen.filter((q) => q.bezug === 'unterweisung' && q.mitarbeiterId === maId && !q._geloescht)
    .map((q) => q.am.slice(0, 10)).sort().pop() || '';
}

// ---------------------------------------------------------------------------
// Nachweise (in der Mitarbeiterakte: m.nachweise)
// ---------------------------------------------------------------------------
export function nachweis(e = {}, { alt = null, id } = {}) {
  const art = QUALI_ARTEN[e.art] ? e.art : 'sonstiges';
  const bezeichnung = txt(e.bezeichnung, 120) || (art !== 'sonstiges' ? QUALI_ARTEN[art].titel : '');
  if (!bezeichnung) throw new Error('Bitte eine Bezeichnung angeben.');
  const datum = istDatum(e.datum) ? e.datum : '';
  let gueltigBis = istDatum(e.gueltigBis) ? e.gueltigBis : '';
  if (!gueltigBis && datum && QUALI_ARTEN[art].monate && !e.ohneAblauf) gueltigBis = plusMonateDatum(datum, QUALI_ARTEN[art].monate);
  if (gueltigBis && datum && gueltigBis < datum) throw new Error('„Gültig bis“ liegt vor dem Datum.');
  return { id: alt?.id || id, art, bezeichnung, datum, gueltigBis, notiz: txt(e.notiz, 300) };
}

export function nachweisStand(n, heute) {
  if (!n.gueltigBis) return { status: 'unbefristet', rest: null };
  const rest = tageZwischen(heute, n.gueltigBis);
  return { status: rest < 0 ? 'abgelaufen' : rest <= NACHWEIS_VORLAUF_TAGE ? 'laeuft-ab' : 'gueltig', rest };
}

// ---------------------------------------------------------------------------
// Gefährdungsbeurteilung je Baustelle (p.gefaehrdung)
// ---------------------------------------------------------------------------
export function gefaehrdungAusEingabe(e = {}, { alt = null, heute } = {}) {
  const punkte = GEFAEHRDUNGEN.filter((g) => e[`g_${g.id}`]).map((g) => ({
    id: g.id,
    massnahmen: g.massnahmen.filter((_, i) => e[`m_${g.id}_${i}`]),
    notiz: txt(e[`n_${g.id}`], 300),
  }));
  const sonstiges = txt(e.sonstiges, 1000);
  if (!punkte.length && !sonstiges) throw new Error('Bitte mindestens eine Gefährdung auswählen oder beschreiben.');
  const neu = { datum: istDatum(e.datum) ? e.datum : heute, verantwortlich: txt(e.verantwortlich, 80), punkte, sonstiges };
  const inhalt = (x) => JSON.stringify([x.punkte, x.sonstiges]);
  const version = alt ? (inhalt(alt) !== inhalt(neu) ? (alt.version || 1) + 1 : (alt.version || 1)) : 1;
  return { ...neu, version };
}

/** Für das Baustellenblatt (Mitarbeiter-App): Texte statt IDs. */
export function gefaehrdungFuerTeam(gb) {
  if (!gb) return null;
  return {
    version: gb.version || 1,
    datum: gb.datum,
    verantwortlich: gb.verantwortlich || '',
    punkte: (gb.punkte || []).map((x) => ({ titel: GEFAEHRDUNGEN.find((g) => g.id === x.id)?.titel || x.id, massnahmen: x.massnahmen || [], notiz: x.notiz || '' })),
    sonstiges: gb.sonstiges || '',
  };
}

export function gefaehrdungStand(p, quittungen = []) {
  const gb = p.gefaehrdung;
  if (!gb) return null;
  const ids = p.mitarbeiterIds || [];
  const bestaetigt = ids.filter((maId) => quittungen.some((q) => gueltigeQuittung(q, p.id, gb.version || 1, maId)));
  return { bestaetigt, offen: ids.filter((x) => !bestaetigt.includes(x)), gesamt: ids.length };
}

// ---------------------------------------------------------------------------
// Erinnerungen für „Braucht dich“ und Übersicht
// ---------------------------------------------------------------------------
export function arbeitsschutzAufgaben({ unterweisungen = [], quittungen = [], mitarbeiter = [], heute }) {
  const out = [];
  const aktive = mitarbeiter.filter((m) => !m.ausgeschieden && !m._geloescht);
  const aktivIds = new Set(aktive.map((m) => m.id));
  const neueste = new Map();
  for (const u of unterweisungen.filter((x) => !x._geloescht)) {
    const st = unterweisungStand({ ...u, mitarbeiterIds: u.mitarbeiterIds.filter((x) => aktivIds.has(x)) }, quittungen, heute);
    const alter = tageZwischen(u.datum, heute);
    if (!st.komplett && alter >= QUITTUNG_ERINNERN_TAGE && alter <= 365) {
      out.push({ art: 'arbeitsschutz', titel: `Unterweisung „${u.titel}“: ${st.gesamt - st.bestaetigt} noch nicht bestätigt`, sub: `seit ${de(u.datum)}`, route: `#/arbeitsschutz/u/${encodeURIComponent(u.id)}` });
    }
    // nur die neueste Unterweisung je Thema zählt für die Wiederholung
    const k = u.titel.toLowerCase();
    if (!neueste.has(k) || neueste.get(k).datum < u.datum) neueste.set(k, u);
  }
  for (const u of neueste.values()) {
    if (!u.intervallMonate) continue;
    const wiederholen = plusMonateDatum(u.datum, u.intervallMonate);
    if (tageZwischen(heute, wiederholen) <= 30 && u.mitarbeiterIds.some((x) => aktivIds.has(x))) {
      out.push({ art: 'arbeitsschutz', titel: `Unterweisung „${u.titel}“ wiederholen`, sub: `${wiederholen < heute ? 'fällig seit' : 'fällig am'} ${de(wiederholen)}`, route: '#/arbeitsschutz' });
    }
  }
  for (const m of aktive) {
    for (const n of m.nachweise || []) {
      const st = nachweisStand(n, heute);
      if (st.status === 'abgelaufen' || st.status === 'laeuft-ab') {
        out.push({ art: 'arbeitsschutz', titel: `${m.name}: ${n.bezeichnung} ${st.status === 'abgelaufen' ? 'abgelaufen' : 'läuft ab'}`, sub: `gültig bis ${de(n.gueltigBis)}`, route: `#/mitarbeiter/${encodeURIComponent(m.id)}` });
      }
    }
  }
  return out;
}

/** Je Mitarbeiter: letzte Unterweisung, Nachweise mit Stand, Hinweis. */
export function arbeitsschutzUebersicht({ quittungen = [], mitarbeiter = [], heute }) {
  return mitarbeiter.filter((m) => !m.ausgeschieden && !m._geloescht)
    .map((m) => {
      const letzte = letzteUnterweisung(m.id, quittungen);
      const nachweise = (m.nachweise || []).map((n) => ({ ...n, stand: nachweisStand(n, heute) }));
      return {
        m, letzte, nachweise,
        ueberfaellig: !letzte || tageZwischen(letzte, heute) > 365,
        warnung: nachweise.some((n) => n.stand.status !== 'gueltig' && n.stand.status !== 'unbefristet'),
      };
    })
    .sort((a, b) => (b.ueberfaellig - a.ueberfaellig) || (b.warnung - a.warnung) || String(a.m.name).localeCompare(String(b.m.name), 'de'));
}
