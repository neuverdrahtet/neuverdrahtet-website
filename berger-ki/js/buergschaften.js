// Bürgschaften & Sicherheiten je Auftrag: Vertragserfüllungs-, Gewährleistungs-
// und Abschlagszahlungsbürgschaften sowie Sicherheitseinbehalte. Avalrahmen der
// Bank (belegt/frei), Avalprovision, ab wann eine Bürgschaft zurückgefordert
// werden kann, und ein Rückforderungsschreiben. Gespeichert am Projekt
// (p.sicherheiten) und im Betrieb (betrieb.avalrahmen). Reine Logik
// (tests/runde20.test.mjs). Keine Rechtsberatung.
import { gewaehrStand } from './gewaehrleistung.js';

export const SICH_ARTEN = {
  vertragserfuellung: { titel: 'Vertragserfüllungsbürgschaft', buergschaft: true },
  gewaehrleistung: { titel: 'Gewährleistungsbürgschaft', buergschaft: true },
  abschlag: { titel: 'Abschlagszahlungs-/Vorauszahlungsbürgschaft', buergschaft: true },
  einbehalt: { titel: 'Sicherheitseinbehalt (vom Kunden einbehalten)', buergschaft: false },
};
export const SICH_HINWEIS = 'Ob und wann eine Sicherheit zurückgegeben werden muss, regelt der Vertrag (z. B. VOB/B § 17). Die Vorschläge der App ersetzen keine Rechtsberatung.';
export const MAX_SICHERHEITEN = 30;

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const iso = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '');
const txt = (s, n = 120) => String(s ?? '').trim().slice(0, n);
const zahl = (v) => Number(String(v ?? '').replace(/\./g, (m, i, s) => (s.includes(',') ? '' : m)).replace(',', '.'));
const tage = (von, bis) => Math.round((Date.parse(`${bis}T12:00:00Z`) - Date.parse(`${von}T12:00:00Z`)) / 864e5);

/** Formular → Sicherheit. */
export function sicherheitAusEingabe(d = {}, { id, alt = {} } = {}) {
  const art = SICH_ARTEN[d.art] ? d.art : alt.art || 'vertragserfuellung';
  const betrag = zahl(d.betrag);
  if (!(betrag > 0 && betrag <= 1e8)) throw new Error('Bitte den Betrag der Sicherheit angeben.');
  const provision = d.provision === '' || d.provision == null ? 0 : zahl(d.provision);
  if (!(provision >= 0 && provision <= 10)) throw new Error('Avalprovision zwischen 0 und 10 % im Jahr.');
  const ausgestelltAm = iso(d.ausgestelltAm) || alt.ausgestelltAm || '';
  const zurueckAm = iso(d.zurueckAm);
  if (zurueckAm && ausgestelltAm && zurueckAm < ausgestelltAm) throw new Error('Rückgabe liegt vor der Ausstellung.');
  return {
    ...alt, id: alt.id || id, art, betrag: cent(betrag), bank: txt(d.bank, 80), nummer: txt(d.nummer, 60),
    ausgestelltAm, rueckgabeAb: iso(d.rueckgabeAb), provision: Math.round(provision * 100) / 100,
    zurueckAm, angefordertAm: iso(d.angefordertAm) || alt.angefordertAm || '', notiz: txt(d.notiz, 300),
  };
}

/** Ab wann kann die Sicherheit zurückgefordert werden? Eintrag von Hand vor Vorschlag. */
export function rueckgabeAb(s, p = {}, betrieb = {}, heute = '') {
  if (s.rueckgabeAb) return { datum: s.rueckgabeAb, grund: 'laut Vertrag (eingetragen)' };
  const abnahme = iso(p.abnahme?.datum);
  if (s.art === 'vertragserfuellung') return abnahme ? { datum: abnahme, grund: 'nach Abnahme (ohne offene Mängel)' } : { datum: '', grund: 'nach Abnahme – Abnahme fehlt noch' };
  if (s.art === 'abschlag') return p.rechnung ? { datum: iso(p.rechnung.datum) || heute, grund: 'Leistung abgerechnet' } : { datum: '', grund: 'nach Erbringung der Leistung' };
  const g = gewaehrStand(p, heute || '2000-01-01', betrieb);
  return g.ende ? { datum: g.ende, grund: `Ende der Gewährleistung (${g.monate} Monate ab ${g.beginn.split('-').reverse().join('.')})` } : { datum: '', grund: 'Ende der Gewährleistung – Abnahme fehlt noch' };
}

/** Avalprovision vom Ausstellungstag bis Rückgabe bzw. heute (Zinstage/365). */
export function avalProvision(s, heute) {
  if (!s.provision || !s.ausgestelltAm || !SICH_ARTEN[s.art].buergschaft) return 0;
  const bis = s.zurueckAm || heute;
  const t = Math.max(0, tage(s.ausgestelltAm, bis));
  return cent((s.betrag * s.provision) / 100 * (t / 365));
}

/** Übersicht über alle Aufträge. */
export function sicherheitenUebersicht(projekte = [], { heute, betrieb = {}, kundeName = () => '' } = {}) {
  const zeilen = [];
  for (const p of projekte) {
    if (!p || p._geloescht) continue;
    for (const s of p.sicherheiten || []) {
      const r = rueckgabeAb(s, p, betrieb, heute);
      const status = s.zurueckAm ? 'zurueck' : r.datum && r.datum <= heute ? 'faellig' : 'laufend';
      zeilen.push({ p, s, kunde: kundeName(p.kundeId), rueckgabe: r, status, provision: avalProvision(s, heute), jahrProvision: s.provision && SICH_ARTEN[s.art].buergschaft ? cent((s.betrag * s.provision) / 100) : 0 });
    }
  }
  const rang = { faellig: 0, laufend: 1, zurueck: 2 };
  zeilen.sort((a, b) => rang[a.status] - rang[b.status] || String(a.rueckgabe.datum || '9').localeCompare(String(b.rueckgabe.datum || '9')));
  const offen = zeilen.filter((z) => z.status !== 'zurueck');
  const belegt = cent(offen.filter((z) => SICH_ARTEN[z.s.art].buergschaft).reduce((n, z) => n + z.s.betrag, 0));
  const rahmen = Number(betrieb.avalrahmen?.betrag) || 0;
  return {
    zeilen, belegt, rahmen, frei: rahmen ? cent(rahmen - belegt) : null, auslastung: rahmen ? Math.round((belegt / rahmen) * 100) : null,
    faellig: zeilen.filter((z) => z.status === 'faellig'),
    einbehalt: cent(offen.filter((z) => z.s.art === 'einbehalt').reduce((n, z) => n + z.s.betrag, 0)),
    provisionJahr: cent(offen.reduce((n, z) => n + z.jahrProvision, 0)),
  };
}

export function sicherheitSpeichern(p, s) {
  const liste = (p.sicherheiten || []).filter((x) => x.id !== s.id);
  if (liste.length >= MAX_SICHERHEITEN) throw new Error(`Höchstens ${MAX_SICHERHEITEN} Sicherheiten je Auftrag.`);
  return { ...p, sicherheiten: [...liste, s] };
}
export const sicherheitLoeschen = (p, id) => ({ ...p, sicherheiten: (p.sicherheiten || []).filter((x) => x.id !== id) });

/** Absätze für das Rückforderungsschreiben (PDF über berichtPdf). */
export function rueckforderungText(s, p, { betrieb = {}, heute, frist = 14 } = {}) {
  const r = rueckgabeAb(s, p, betrieb, heute);
  const d = (x) => (x ? x.split('-').reverse().join('.') : '');
  const fristDatum = new Date(Date.parse(`${heute}T12:00:00Z`) + frist * 864e5).toISOString().slice(0, 10);
  const was = `die ${SICH_ARTEN[s.art].titel}${s.nummer ? ` Nr. ${s.nummer}` : ''}${s.bank ? ` der ${s.bank}` : ''} über ${eur(s.betrag)}`;
  return {
    betreff: `${s.art === 'einbehalt' ? 'Auszahlung des Sicherheitseinbehalts' : 'Rückgabe der Bürgschaft'} – ${p.titel || p.ergebnis?.betreff || 'Bauvorhaben'}`,
    absaetze: [
      'Sehr geehrte Damen und Herren,',
      s.art === 'einbehalt'
        ? `für das Bauvorhaben „${p.titel || p.ergebnis?.betreff || ''}“${p.rechnung?.nummer ? ` (Rechnung ${p.rechnung.nummer})` : ''} haben Sie einen Sicherheitseinbehalt über ${eur(s.betrag)} einbehalten.`
        : `für das Bauvorhaben „${p.titel || p.ergebnis?.betreff || ''}“${p.rechnung?.nummer ? ` (Rechnung ${p.rechnung.nummer})` : ''} haben wir Ihnen ${was} gestellt.`,
      r.datum && r.datum <= heute ? `Der Sicherungszweck ist mit dem ${d(r.datum)} entfallen (${r.grund}).` : 'Der Sicherungszweck ist entfallen.',
      s.art === 'einbehalt' ? `Wir bitten Sie, den Betrag bis zum ${d(fristDatum)} auf unser Konto${betrieb.iban ? ` ${betrieb.iban}` : ''} zu überweisen.` : `Wir bitten Sie, die Bürgschaftsurkunde im Original bis zum ${d(fristDatum)} an uns zurückzugeben.`,
      'Mit freundlichen Grüßen',
      betrieb.inhaber || betrieb.firmenname || '',
    ].filter(Boolean),
  };
}
const eur = (n) => `${cent(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
