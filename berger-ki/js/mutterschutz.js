// Mutterschutz (MuSchG): Schutzfristen, Pflichten des Arbeitgebers,
// verbotene Tätigkeiten im Elektrohandwerk, Prüfung der Zeiten
// (Nacht, Sonntag, Mehrarbeit) und Sperre in der Plantafel über die
// Abwesenheiten der Akte (art 'mutterschutz' / 'beschaeftigungsverbot').
// Gesundheitsdaten: nur in der Mitarbeiterakte im Büro, kein Spiegel in die
// Mitarbeiter-App. Keine Rechtsberatung. Reine Logik (tests/runde23.test.mjs).

export const MS_HINWEIS = 'Nach dem Mutterschutzgesetz (Stand 2025): Schutzfrist 6 Wochen vor dem errechneten Termin und 8 Wochen nach der Entbindung (12 Wochen bei Früh- oder Mehrlingsgeburt und bei Behinderung des Kindes, auf Antrag); bei vorzeitiger Entbindung verlängert sich die Frist danach um die nicht genommenen Tage. Aufsichtsbehörde unverzüglich benachrichtigen, Gefährdungsbeurteilung konkretisieren, keine Arbeit 20–6 Uhr und an Sonn-/Feiertagen ohne Genehmigung bzw. Einverständnis, höchstens 8,5 Std. am Tag und 90 Std. in der Doppelwoche. Mutterschutzlohn und Zuschuss zum Mutterschaftsgeld werden über die U2-Umlage erstattet. Keine Rechtsberatung.';

export const MS_VERBOTE = [
  { id: 'spannung', titel: 'Arbeiten unter Spannung und in der Nähe aktiver Teile' },
  { id: 'absturz', titel: 'Leitern, Gerüste, Dächer, Hubarbeitsbühnen (Absturzgefahr)' },
  { id: 'heben', titel: 'Heben/Tragen über 5 kg regelmäßig bzw. 10 kg gelegentlich' },
  { id: 'staub', titel: 'Staub, Asbest-Verdacht, Gefahrstoffe (Kleber, Lösemittel, Lötdämpfe)' },
  { id: 'laerm', titel: 'Lärm und Vibrationen (Bohrhammer, Stemmen, Schlitzen)' },
  { id: 'zwang', titel: 'Zwangshaltungen (Bücken, Hocken, über Kopf), ab dem 5. Monat mehr als 4 Std. Stehen' },
  { id: 'allein', titel: 'Alleinarbeit' },
  { id: 'takt', titel: 'Akkord- oder getaktete Arbeit' },
  { id: 'nacht', titel: 'Arbeit zwischen 20 und 6 Uhr' },
  { id: 'sonntag', titel: 'Sonn- und Feiertagsarbeit' },
  { id: 'mehrarbeit', titel: 'Mehr als 8,5 Std. am Tag bzw. 90 Std. in der Doppelwoche' },
];
export const MS_PFLICHTEN = [
  { id: 'behoerde', titel: 'Aufsichtsbehörde benachrichtigt (§ 27 MuSchG)' },
  { id: 'gb', titel: 'Gefährdungsbeurteilung konkretisiert, Schutzmaßnahmen festgelegt (§ 10)' },
  { id: 'gespraech', titel: 'Gespräch über Anpassung der Arbeitsbedingungen angeboten (§ 10 Abs. 2)' },
  { id: 'plan', titel: 'Einsatzplanung angepasst (keine verbotenen Tätigkeiten)' },
  { id: 'lohn', titel: 'Lohnbüro informiert (Mutterschutzlohn, Zuschuss, U2-Erstattung)' },
];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const iso = (v) => (ISO.test(String(v || '')) ? String(v) : '');
const plus = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const tageZw = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const uhr = (u) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(u || '').trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

/** Eingabe aus dem Formular → m.mutterschutz. */
export function msAusEingabe(d = {}, alt = {}) {
  const et = iso(d.et);
  if (!et) throw new Error('Bitte den errechneten Entbindungstermin eintragen.');
  const pflichten = { ...(alt.pflichten || {}) };
  for (const p of MS_PFLICHTEN) {
    if (`p_${p.id}` in d || d.formular) pflichten[p.id] = d[`p_${p.id}`] ? (pflichten[p.id] || iso(d.heute) || et) : '';
  }
  return {
    gemeldetAm: iso(d.gemeldetAm) || alt.gemeldetAm || '',
    et,
    entbindung: iso(d.entbindung),
    verlaengert: !!d.verlaengert,
    stillendBis: iso(d.stillendBis),
    verbotAb: iso(d.verbotAb),
    verbote: MS_VERBOTE.filter((v) => d[`v_${v.id}`] || (!d.formular && (alt.verbote || []).includes(v.id))).map((v) => v.id),
    pflichten,
    notiz: String(d.notiz || '').trim().slice(0, 500),
  };
}

/**
 * Schutzfrist: von = 6 Wochen vor ET (oder früher geborener Tag),
 * bis = 8/12 Wochen nach der Entbindung (ohne Entbindung: nach ET),
 * bei vorzeitiger Entbindung + nicht genommene Tage vor der Geburt.
 */
export function schutzfrist(ms = {}) {
  if (!iso(ms.et)) return null;
  const vorher = plus(ms.et, -42);
  const geb = iso(ms.entbindung) || ms.et;
  const nach = ms.verlaengert ? 84 : 56;
  const nichtGenommen = iso(ms.entbindung) && ms.entbindung < ms.et ? Math.min(42, tageZw(ms.entbindung < vorher ? vorher : ms.entbindung, ms.et)) : 0;
  return { von: geb < vorher ? geb : vorher, bis: plus(geb, nach + nichtGenommen), nachTage: nach + nichtGenommen };
}

/** Stand am Tag: 'schwanger' | 'verbot' | 'schutzfrist' | 'stillend' | 'beendet'. */
export function msStatus(m, heute) {
  const ms = m?.mutterschutz;
  if (!ms?.et) return null;
  const f = schutzfrist(ms);
  let phase = 'schwanger';
  if (heute >= f.von && heute <= f.bis) phase = 'schutzfrist';
  else if (heute > f.bis) phase = ms.stillendBis && heute <= ms.stillendBis ? 'stillend' : 'beendet';
  else if (ms.verbotAb && heute >= ms.verbotAb) phase = 'verbot';
  const offen = MS_PFLICHTEN.filter((p) => !ms.pflichten?.[p.id]);
  return { phase, frist: f, offen, verbote: MS_VERBOTE.filter((v) => (ms.verbote || []).includes(v.id)), tageBisFrist: tageZw(heute, f.von) };
}
export const MS_PHASE = { schwanger: 'schwanger', verbot: 'Beschäftigungsverbot', schutzfrist: 'in der Schutzfrist', stillend: 'stillend', beendet: 'Mutterschutz beendet' };

/** Abwesenheiten der Akte mit Schutzfrist und Beschäftigungsverbot (ersetzt eigene Einträge). */
export function msAbwesenheiten(abwesenheiten = [], ms) {
  const rest = (abwesenheiten || []).filter((a) => !['ms-frist', 'ms-verbot'].includes(a.id));
  if (!ms?.et) return rest;
  const f = schutzfrist(ms);
  const neu = [{ id: 'ms-frist', art: 'mutterschutz', von: f.von, bis: f.bis, halb: false, notiz: 'Mutterschutz (Schutzfrist)' }];
  if (ms.verbotAb && ms.verbotAb < f.von) neu.push({ id: 'ms-verbot', art: 'beschaeftigungsverbot', von: ms.verbotAb, bis: plus(f.von, -1), halb: false, notiz: 'Beschäftigungsverbot' });
  return [...rest, ...neu];
}

/** Zeiten in der Schwangerschaft/Stillzeit: Nacht, Sonntag, Mehrarbeit. */
export function msZeitenPruefung(zeiten = [], m) {
  const ms = m?.mutterschutz;
  if (!ms?.et) return [];
  const f = schutzfrist(ms);
  const von = ms.gemeldetAm || plus(ms.et, -280);
  const bis = ms.stillendBis && ms.stillendBis > f.bis ? ms.stillendBis : f.bis;
  const tage = new Map();
  for (const e of zeiten) {
    if (!e || e._geloescht || e.mitarbeiterId !== m.id || !iso(e.datum) || e.datum < von || e.datum > bis) continue;
    if (/^(urlaub|krank|feiertag|schule|berufsschule|sonderurlaub|unbezahlt)/i.test(String(e.taetigkeit || '').trim())) continue;
    const a = uhr(e.startzeit);
    let b = uhr(e.endzeit);
    const t = tage.get(e.datum) || { min: 0, nacht: false };
    let min = Number(e.dauerMinuten);
    if (!Number.isFinite(min) && a !== null && b !== null) { if (b <= a) b += 1440; min = b - a - (Number(e.pauseMinuten) || 0); }
    t.min += Math.max(0, min || 0);
    if ((a !== null && a < 360) || (b !== null && (b > 1200 || (a !== null && b < a)))) t.nacht = true;
    tage.set(e.datum, t);
  }
  const out = [];
  for (const [datum, t] of [...tage].sort((x, y) => x[0].localeCompare(y[0]))) {
    if (t.nacht) out.push({ datum, art: 'nacht', text: 'Arbeit zwischen 20 und 6 Uhr' });
    if (new Date(`${datum}T12:00:00Z`).getUTCDay() === 0) out.push({ datum, art: 'sonntag', text: 'Arbeit am Sonntag' });
    if (t.min > 510) out.push({ datum, art: 'mehrarbeit', text: `Mehr als 8,5 Std. (${Math.floor(t.min / 60)}:${String(t.min % 60).padStart(2, '0')})` });
    if (f.von <= datum && datum <= f.bis) out.push({ datum, art: 'frist', text: 'Arbeit in der Schutzfrist' });
  }
  return out;
}

/** Aufgaben für die Startseite (ohne Gesundheitsdetails im Text). */
export function msAufgaben(mitarbeiter = [], heute) {
  const l = [];
  for (const m of mitarbeiter) {
    const s = msStatus(m, heute);
    if (!s || s.phase === 'beendet') continue;
    if (s.offen.length && s.phase !== 'stillend') l.push({ m, art: 'pflichten', text: `Mutterschutz: ${s.offen.length} Pflicht${s.offen.length === 1 ? '' : 'en'} offen – ${m.name}` });
    if (s.phase === 'schwanger' && s.tageBisFrist >= 0 && s.tageBisFrist <= 14) l.push({ m, art: 'frist', text: `Mutterschutz beginnt am ${s.frist.von.split('-').reverse().join('.')} – ${m.name}` });
  }
  return l;
}
