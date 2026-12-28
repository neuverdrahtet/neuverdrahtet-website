// Bestellungen im Elektrobetrieb: verantwortliche Elektrofachkraft (VEFK),
// Elektrofachkraft, EFK für festgelegte Tätigkeiten, elektrotechnisch
// unterwiesene Person (EuP) – als Nachweis in der Akte mit Bestellungsurkunde
// (Bereich, Aufgaben, Unterschriften). Dazu der Trupp-Check: Wer als EuP
// oder Azubi eingeplant ist, braucht eine Elektrofachkraft im selben Einsatz.
// Keine Rechtsberatung. Reine Logik (tests/runde23.test.mjs).

export const BE_HINWEIS = 'Nach DIN VDE 1000-10 und DGUV Vorschrift 3 (Stand 2025): Trägt die Unternehmerin bzw. der Unternehmer die Fachverantwortung nicht selbst, wird eine verantwortliche Elektrofachkraft schriftlich bestellt. Elektrotechnisch unterwiesene Personen und Auszubildende arbeiten nur unter Leitung und Aufsicht einer Elektrofachkraft. Die Bestellung regelt Bereich, Aufgaben und Befugnisse und wird von beiden Seiten unterschrieben. Keine Rechtsberatung.';

export const BE_ARTEN = {
  vefk: {
    titel: 'Verantwortliche Elektrofachkraft (VEFK)',
    aufgaben: ['Fachverantwortung für die elektrotechnischen Arbeiten im Bereich', 'Auswahl, Unterweisung und Überwachung der eingesetzten Personen', 'Festlegen der Arbeitsverfahren und Sicherheitsmaßnahmen', 'Prüfung von Anlagen und Betriebsmitteln veranlassen (DGUV V3)', 'Weisungsfreiheit in elektrotechnischen Fachfragen'],
  },
  efk: {
    titel: 'Elektrofachkraft',
    aufgaben: ['Errichten, Ändern und Instandhalten elektrischer Anlagen im Bereich', 'Prüfungen nach DIN VDE 0100-600 / 0105-100', 'Leitung und Aufsicht über unterwiesene Personen und Auszubildende'],
  },
  efk_ft: {
    titel: 'Elektrofachkraft für festgelegte Tätigkeiten',
    aufgaben: ['Nur die unten festgelegten, gleichartigen Tätigkeiten (z. B. Anschluss von Geräten, Leuchtentausch, Messen)', 'Arbeiten nur im freigeschalteten Zustand'],
  },
  eup: {
    titel: 'Elektrotechnisch unterwiesene Person (EuP)',
    aufgaben: ['Unterstützende Arbeiten nach Anweisung und unter Aufsicht einer Elektrofachkraft', 'Keine eigenverantwortlichen Arbeiten an elektrischen Anlagen'],
  },
};
const FACHKRAFT = ['vefk', 'efk'];
const UNTER_AUFSICHT = ['eup', 'efk_ft'];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const txt = (v, n = 300) => String(v ?? '').replace(/[ \t]+/g, ' ').trim().slice(0, n);

/** Bestellung als Nachweis (art = vefk/efk/efk_ft/eup). */
export function bestellungAusEingabe(d = {}, { id, heute, von = '' }) {
  const art = BE_ARTEN[d.art] ? d.art : '';
  if (!art) throw new Error('Bitte die Art der Bestellung wählen.');
  const datum = ISO.test(d.datum || '') ? d.datum : heute;
  const bereich = txt(d.bereich, 200);
  if (!bereich) throw new Error('Bitte den Bereich angeben (z. B. „Elektroinstallation, Kundendienst, alle Baustellen“).');
  const taetigkeiten = txt(d.taetigkeiten, 800);
  if (art === 'efk_ft' && !taetigkeiten) throw new Error('Bitte die festgelegten Tätigkeiten aufzählen.');
  return {
    id: String(id || ''), art, bezeichnung: BE_ARTEN[art].titel, datum, gueltigBis: ISO.test(d.gueltigBis || '') ? d.gueltigBis : '',
    bestellung: { bereich, taetigkeiten, befugnisse: txt(d.befugnisse, 500), bestelltVon: txt(von, 80), unterschriftBetrieb: null, unterschriftMa: null },
  };
}

/** Unterschrift ergänzen (wer: 'betrieb' | 'ma'). */
export function bestellungUnterschrift(n, wer, unterschrift) {
  const k = wer === 'ma' ? 'unterschriftMa' : 'unterschriftBetrieb';
  return { ...n, bestellung: { ...n.bestellung, [k]: unterschrift } };
}
export const bestellungVollstaendig = (n) => !!(n?.bestellung?.unterschriftBetrieb && n.bestellung.unterschriftMa);

/** Inhalt der Bestellungsurkunde für berichtPdf. */
export function bestellungUrkunde(n, m, { betrieb = {} } = {}) {
  const a = BE_ARTEN[n.art] || { titel: n.bezeichnung, aufgaben: [] };
  const dat = (d) => (d ? d.split('-').reverse().join('.') : '');
  const b = n.bestellung || {};
  return {
    abschnitte: [
      { titel: 'Bestellung', kopf: ['Angabe', 'Wert'], zeilen: [
        ['Unternehmen', [betrieb.firmenname, [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(' · ')],
        ['Bestellt wird', m.name || ''],
        ['als', a.titel],
        ['Bereich', b.bereich || ''],
        ['Gültig ab', dat(n.datum)],
        ['Gültig bis', n.gueltigBis ? dat(n.gueltigBis) : 'bis auf Widerruf'],
      ] },
      { titel: 'Aufgaben und Pflichten', kopf: ['Nr.', 'Aufgabe'], zeilen: a.aufgaben.map((x, i) => [String(i + 1), x]) },
      ...(b.taetigkeiten ? [{ titel: 'Festgelegte Tätigkeiten', kopf: ['Tätigkeit'], zeilen: b.taetigkeiten.split(/\r?\n|;/).map((x) => x.trim()).filter(Boolean).map((x) => [x]) }] : []),
      ...(b.befugnisse ? [{ titel: 'Befugnisse', kopf: ['Befugnis'], zeilen: [[b.befugnisse]] }] : []),
      { titel: 'Unterschriften', kopf: ['Wer', 'Name', 'Datum'], zeilen: [
        ['Unternehmen', b.unterschriftBetrieb?.name || '________________', b.unterschriftBetrieb ? dat(String(b.unterschriftBetrieb.am || '').slice(0, 10)) : ''],
        ['Bestellte Person', b.unterschriftMa?.name || '________________', b.unterschriftMa ? dat(String(b.unterschriftMa.am || '').slice(0, 10)) : ''],
      ] },
    ],
    texte: ['Die bestellte Person bestätigt mit ihrer Unterschrift, dass sie die Bestellung annimmt und über Aufgaben und Pflichten unterrichtet wurde.'],
  };
}

const gilt = (n, tag) => (!n.datum || n.datum <= tag) && (!n.gueltigBis || n.gueltigBis >= tag);
/** Höchste gültige Rolle am Tag: 'vefk' | 'efk' | 'efk_ft' | 'eup' | 'azubi' | ''. */
export function elektroRolle(m, tag) {
  const arten = new Set((m?.nachweise || []).filter((n) => gilt(n, tag)).map((n) => n.art));
  for (const a of ['vefk', 'efk', 'efk_ft', 'eup']) if (arten.has(a)) return a;
  if (m?.azubi?.aktiv) return 'azubi';
  return '';
}
export const istFachkraft = (m, tag) => FACHKRAFT.includes(elektroRolle(m, tag));

/** Ist der Check aktiv? (mindestens eine Bestellung als EFK/VEFK eingetragen) */
export const truppCheckAktiv = (mitarbeiter = []) => mitarbeiter.some((m) => (m.nachweise || []).some((n) => FACHKRAFT.includes(n.art)));

/**
 * Einsätze an einem Tag, in denen EuP/Azubis/EFK-FT ohne Elektrofachkraft
 * eingeplant sind. eintraege aus plantafelEintraege.
 * → [{ projektId, titel, ids, namen, unterAufsicht }]
 */
export function truppOhneFachkraft(eintraege = [], mitarbeiter = [], datum) {
  if (!truppCheckAktiv(mitarbeiter)) return [];
  const mm = new Map(mitarbeiter.map((m) => [m.id, m]));
  const gruppen = new Map();
  for (const e of eintraege) {
    if (!(e.von <= datum && (e.bis || e.von) >= datum)) continue;
    const ids = (e.mitarbeiterIds || []).filter((id) => mm.has(id));
    if (!ids.length) continue;
    const key = e.kiProjektId || e.titel || e.id;
    if (!gruppen.has(key)) gruppen.set(key, { projektId: e.kiProjektId || '', titel: e.titel || '', ids: new Set() });
    ids.forEach((id) => gruppen.get(key).ids.add(id));
  }
  const out = [];
  for (const g of gruppen.values()) {
    const ids = [...g.ids];
    const rollen = ids.map((id) => [id, elektroRolle(mm.get(id), datum)]);
    if (rollen.some(([, r]) => FACHKRAFT.includes(r))) continue;
    const ua = rollen.filter(([, r]) => r === 'azubi' || UNTER_AUFSICHT.includes(r) || r === '');
    if (!ua.length) continue;
    out.push({ projektId: g.projektId, titel: g.titel, ids, namen: ids.map((id) => mm.get(id).name || id), unterAufsicht: ua.map(([id, r]) => ({ id, name: mm.get(id).name || id, rolle: r })) });
  }
  return out;
}

/** Plantafel-Hinweise { 'maId|tag': text } für die Woche. */
export function truppPlanKonflikte(eintraege = [], mitarbeiter = [], tage = []) {
  const out = {};
  for (const t of tage) for (const g of truppOhneFachkraft(eintraege, mitarbeiter, t)) for (const u of g.unterAufsicht) out[`${u.id}|${t}`] = '⚡ ohne Elektrofachkraft';
  return out;
}

/** Stand im Betrieb: Wer ist bestellt, fehlen Unterschriften, gibt es eine VEFK? */
export function bestellungStand(mitarbeiter = [], { betrieb = {}, heute } = {}) {
  const liste = [];
  for (const m of mitarbeiter) for (const n of m.nachweise || []) if (BE_ARTEN[n.art]) liste.push({ m, n, gilt: gilt(n, heute), vollstaendig: bestellungVollstaendig(n) || !n.bestellung });
  const vefk = liste.filter((x) => x.n.art === 'vefk' && x.gilt);
  const inhaberVefk = !!betrieb.vefkInhaber;
  return { liste: liste.sort((a, b) => String(a.m.name).localeCompare(String(b.m.name))), vefk, inhaberVefk, vefkFehlt: !vefk.length && !inhaberVefk, ohneUnterschrift: liste.filter((x) => x.gilt && !x.vollstaendig) };
}
