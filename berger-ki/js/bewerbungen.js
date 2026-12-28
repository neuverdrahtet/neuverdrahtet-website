// Bewerbungen: Stellen, Eingang, Status, Vorstellungstermin, Probearbeit,
// Vorlagen für Eingangsbestätigung und Absage, Löschfrist 6 Monate nach Absage.
// Gespeichert als ein Dokument in der Büro-Akte (akte/bewerbungen).

export const BW_DOK_ID = 'bewerbungen';
export const BW_HINWEIS = 'Bewerberdaten nur für das Verfahren nutzen und nach einer Absage spätestens nach 6 Monaten löschen (Art. 17 DSGVO, Frist wegen möglicher AGG-Ansprüche von 2 Monaten plus Klagefrist). Bei Aufbewahrung im Talent-Pool vorher schriftlich einwilligen lassen. Absagen ohne Begründung formulieren (AGG). Keine Rechtsberatung.';

export const BW_STATUS = {
  eingang: 'Eingegangen',
  pruefung: 'In Prüfung',
  gespraech: 'Vorstellungsgespräch',
  probe: 'Probearbeit',
  zusage: 'Zusage',
  absage: 'Absage',
  zurueck: 'Zurückgezogen',
};
export const BW_OFFEN = ['eingang', 'pruefung', 'gespraech', 'probe'];
export const BW_LOESCHFRIST_MONATE = 6;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const iso = (v) => (ISO.test(String(v || '')) ? String(v) : '');
const plusMonate = (d, n) => { const [j, m, t] = d.split('-').map(Number); const x = new Date(Date.UTC(j, m - 1 + n, 1)); const l = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate(); x.setUTCDate(Math.min(t, l)); return x.toISOString().slice(0, 10); };
const tageZw = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const txt = (v, n) => String(v || '').trim().slice(0, n);
const terminText = (t) => `${t.slice(0, 10).split('-').reverse().join('.')}${t.length > 10 ? ` um ${t.slice(11, 16)} Uhr` : ''}`;
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function stelleAusEingabe(d = {}, { id } = {}) {
  const titel = txt(d.titel, 80);
  if (!titel) throw new Error('Bitte die Stelle benennen (z. B. Elektroniker/in EGT).');
  return { id: id || d.id || `st${Date.now().toString(36)}`, titel, art: ['vollzeit', 'teilzeit', 'ausbildung', 'minijob'].includes(d.art) ? d.art : 'vollzeit', offen: d.offen !== false && d.offen !== 'false', ab: iso(d.ab) };
}

export function bewerbungAusEingabe(d = {}, { id, heute } = {}) {
  const name = txt(d.name, 80);
  if (!name) throw new Error('Bitte den Namen eintragen.');
  const email = txt(d.email, 120);
  if (email && !MAIL.test(email)) throw new Error('Die E-Mail-Adresse sieht nicht richtig aus.');
  const status = BW_STATUS[d.status] ? d.status : 'eingang';
  return {
    id: id || d.id || `bw${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    name, email, telefon: txt(d.telefon, 40),
    stelleId: txt(d.stelleId, 40),
    eingang: iso(d.eingang) || heute || '',
    quelle: txt(d.quelle, 60),
    status,
    termin: txt(d.termin, 16),
    probeVon: iso(d.probeVon), probeBis: iso(d.probeBis),
    gehalt: txt(d.gehalt, 40),
    eintritt: iso(d.eintritt),
    talentpool: !!d.talentpool && d.talentpool !== 'false',
    notiz: txt(d.notiz, 1000),
  };
}

/** Status setzen mit Datum (absageAm für die Löschfrist). */
export function bwStatusSetzen(b, status, heute) {
  const neu = { ...b, status: BW_STATUS[status] ? status : b.status };
  if (status === 'absage' || status === 'zurueck') neu.absageAm = b.absageAm || heute;
  else delete neu.absageAm;
  if (status === 'zusage') neu.zusageAm = b.zusageAm || heute;
  return neu;
}

/** Löschdatum: 6 Monate nach Absage (nicht bei Talent-Pool mit Einwilligung). */
export function bwLoeschAm(b) {
  if (!b.absageAm || b.talentpool) return '';
  return plusMonate(b.absageAm, BW_LOESCHFRIST_MONATE);
}

export function bwListe(dok = {}, { heute, stelleId = '', status = '' } = {}) {
  return (dok.bewerbungen || []).filter((b) => (!stelleId || b.stelleId === stelleId) && (!status || (status === 'offen' ? BW_OFFEN.includes(b.status) : b.status === status)))
    .map((b) => ({ ...b, tage: b.eingang && heute ? tageZw(b.eingang, heute) : 0, loeschAm: bwLoeschAm(b), loeschFaellig: !!bwLoeschAm(b) && bwLoeschAm(b) <= heute }))
    .sort((a, b) => (BW_OFFEN.includes(b.status) - BW_OFFEN.includes(a.status)) || String(b.eingang).localeCompare(String(a.eingang)));
}

/** Upsert einer Bewerbung bzw. Stelle in das Sammeldokument. */
export function bwSetzen(dok = {}, b, feld = 'bewerbungen') {
  const l = (dok[feld] || []).filter((x) => x.id !== b.id);
  return { ...dok, id: BW_DOK_ID, art: 'bewerbungen', [feld]: [...l, b] };
}
export function bwEntfernen(dok = {}, id) {
  return { ...dok, bewerbungen: (dok.bewerbungen || []).filter((x) => x.id !== id) };
}

/** Fällige Löschungen entfernen → { dok, geloescht: [namen] }. */
export function bwLoeschen(dok = {}, heute) {
  const weg = (dok.bewerbungen || []).filter((b) => bwLoeschAm(b) && bwLoeschAm(b) <= heute);
  return { dok: { ...dok, bewerbungen: (dok.bewerbungen || []).filter((b) => !weg.includes(b)), geloeschtZaehler: (dok.geloeschtZaehler || 0) + weg.length }, geloescht: weg.map((b) => b.name) };
}

export function bwVorlage(art, b, { betrieb = {}, stelle = null } = {}) {
  const st = stelle?.titel || 'die ausgeschriebene Stelle';
  const gruss = `\n\nViele Grüße\n${betrieb.inhaber || ''}\n${betrieb.firmenname || ''}${betrieb.telefon ? `\nTel. ${betrieb.telefon}` : ''}`;
  const an = `Hallo ${b.name},`;
  if (art === 'eingang') return { betreff: `Ihre Bewerbung als ${st}`, text: `${an}\n\nvielen Dank für Ihre Bewerbung als ${st}. Wir haben Ihre Unterlagen erhalten, sehen sie uns in Ruhe an und melden uns innerhalb von zwei Wochen bei Ihnen.${gruss}` };
  if (art === 'einladung') return { betreff: `Einladung zum Kennenlernen – ${st}`, text: `${an}\n\nIhre Bewerbung hat uns gefallen. Wir möchten Sie gern kennenlernen${b.termin ? ` am ${terminText(b.termin)}` : ''}${betrieb.strasse ? ` bei uns in der ${betrieb.strasse}, ${[betrieb.plz, betrieb.ort].filter(Boolean).join(' ')}` : ''}. Bitte geben Sie uns kurz Bescheid, ob der Termin passt.${gruss}` };
  if (art === 'zusage') return { betreff: `Zusage – ${st}`, text: `${an}\n\nwir freuen uns, Ihnen die Stelle als ${st} anbieten zu können${b.eintritt ? ` – Beginn am ${b.eintritt.split('-').reverse().join('.')}` : ''}. Den Arbeitsvertrag schicken wir Ihnen in den nächsten Tagen zu.${gruss}` };
  return { betreff: `Ihre Bewerbung als ${st}`, text: `${an}\n\nvielen Dank für Ihr Interesse an unserem Betrieb und die Zeit, die Sie sich genommen haben. Wir haben uns für eine andere Bewerbung entschieden. Ihre Unterlagen löschen wir spätestens in sechs Monaten.\n\nWir wünschen Ihnen für Ihren weiteren Weg alles Gute.${gruss}` };
}

/** Bewerbung → Felder für die neue Mitarbeiterakte. */
export function bwZuMitarbeiter(b, stelle) {
  const art = stelle?.art === 'ausbildung' ? 'ausbildung' : stelle?.art === 'minijob' ? 'minijob' : stelle?.art === 'teilzeit' ? 'teilzeit' : 'unbefristet';
  return { name: b.name, email: b.email, telefon: b.telefon, eintrittsdatum: b.eintritt || '', vertragsart: art, position: stelle?.titel || '' };
}

export function bwAufgaben(dok = {}, heute) {
  const l = bwListe(dok, { heute });
  const out = [];
  const lange = l.filter((b) => b.status === 'eingang' && b.tage >= 7);
  if (lange.length) out.push({ art: 'antwort', text: `${lange.length} Bewerbung${lange.length === 1 ? '' : 'en'} seit über einer Woche ohne Antwort` });
  const del = l.filter((b) => b.loeschFaellig);
  if (del.length) out.push({ art: 'loeschen', text: `${del.length} abgesagte Bewerbung${del.length === 1 ? '' : 'en'} löschen (6 Monate vorbei)` });
  const termine = l.filter((b) => b.status === 'gespraech' && b.termin && b.termin.slice(0, 10) === heute);
  for (const b of termine) out.push({ art: 'termin', text: `Vorstellungsgespräch heute ${b.termin.slice(11, 16)} – ${b.name}` });
  return out;
}
