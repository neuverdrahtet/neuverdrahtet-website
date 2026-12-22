// Kundendienst- und Störungsaufträge: schnell aufnehmen (ohne Angebot), Termin
// und Mitarbeiter, Einsatzbericht = Regiebericht mit Unterschrift, Abrechnung
// mit Anfahrt und Notdienstzuschlag. Ein Auftrag ist ein Projekt mit art
// „kundendienst“. Reine Logik (tests/kundendienst.test.mjs).
import { artVon } from './logik.js';

export const KD_PRIO = {
  normal: { name: 'normal', marke: 'grau' },
  dringend: { name: 'dringend', marke: 'warn' },
  notdienst: { name: 'Notdienst', marke: 'rot' },
};
export const KD_STATUS = {
  neu: 'neu – noch kein Termin',
  geplant: 'Termin geplant',
  bericht: 'Einsatz dokumentiert',
  unterschrieben: 'unterschrieben – abrechnen',
  berechnet: 'Rechnung gestellt',
  bezahlt: 'bezahlt',
  erledigt: 'erledigt',
};
export const KD_STANDARD = { anfahrt: 0, notdienstProzent: 50, dringendProzent: 0 };

const txt = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const zahl = (v) => { const n = Number(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const cent = (n) => Math.round(n * 100) / 100;

/** Einstellungen bereinigen (betrieb.kundendienst). */
export function kdEinstellungen(e = {}) {
  const p = (v, d, max) => { const n = zahl(v); return n >= 0 && n <= max ? cent(n) : d; };
  return {
    anfahrt: p(e.anfahrt, KD_STANDARD.anfahrt, 10000),
    notdienstProzent: p(e.notdienstProzent, KD_STANDARD.notdienstProzent, 300),
    dringendProzent: p(e.dringendProzent, KD_STANDARD.dringendProzent, 300),
  };
}

/** Kurztitel aus der Meldung. */
export function kdTitel(meldung) {
  const erste = txt(meldung, 400).split(/[\n.!?]/)[0].trim();
  return `Störung: ${erste.length > 50 ? `${erste.slice(0, 48).trim()} …` : erste || 'Kundendienst'}`;
}

/** Neuer Auftrag als Projekt. */
export function kundendienstAuftrag({ id, kundeId = '', meldung, prio = 'normal', ort = '', ansprechpartner = '', telefon = '', termin = null, mitarbeiterIds = [], jetzt = new Date().toISOString() }) {
  const m = txt(meldung, 2000);
  if (m.length < 3) throw new Error('Bitte kurz beschreiben, was nicht funktioniert.');
  if (!kundeId) throw new Error('Bitte einen Kunden wählen oder anlegen.');
  const pr = KD_PRIO[prio] ? prio : 'normal';
  return {
    id: String(id), kundeId, art: 'kundendienst', titel: kdTitel(m), beschreibung: m, ort: txt(ort, 200), status: 'angenommen',
    kd: { meldung: m, prio: pr, gemeldetAm: jetzt, ansprechpartner: txt(ansprechpartner, 80), telefon: txt(telefon, 40), erledigtAm: '' },
    fragen: [], frageIndex: 0, antworten: [],
    termine: termin ? [termin] : [], mitarbeiterIds: [...new Set(mitarbeiterIds.filter(Boolean))],
    erstelltAm: jetzt, aktualisiertAm: jetzt,
  };
}

export const istKundendienst = (p) => p?.art === 'kundendienst';

/** Status eines Auftrags. */
export function kdStatus(p, heute) {
  if (p.rechnung) return p.rechnung.bezahlt || p.status === 'bezahlt' ? 'bezahlt' : 'berechnet';
  if (p.kd?.erledigtAm) return 'erledigt';
  const berichte = p.regieberichte || [];
  if (berichte.some((r) => r.unterschrift && !r.abgerechnet)) return 'unterschrieben';
  if (berichte.length) return 'bericht';
  if ((p.termine || []).some((t) => t.datum >= heute)) return 'geplant';
  return (p.termine || []).length ? 'geplant' : 'neu';
}

/** Nächster Termin (ab heute) oder letzter vergangener. */
export function kdTermin(p, heute) {
  const t = [...(p.termine || [])].sort((a, b) => `${a.datum}${a.von}`.localeCompare(`${b.datum}${b.von}`));
  return t.find((x) => x.datum >= heute) || t.at(-1) || null;
}

/** Offene zuerst nach Priorität, dann nach Termin/Meldung. */
export function kdUebersicht(projekte = [], heute, { nurOffen = true } = {}) {
  const prioRang = { notdienst: 0, dringend: 1, normal: 2 };
  const fertig = ['berechnet', 'bezahlt', 'erledigt'];
  return projekte.filter((p) => istKundendienst(p) && !p._geloescht)
    .map((p) => ({ p, status: kdStatus(p, heute), termin: kdTermin(p, heute) }))
    .filter((x) => !nurOffen || !fertig.includes(x.status))
    .sort((a, b) => (fertig.includes(a.status) - fertig.includes(b.status))
      || (nurOffen ? prioRang[a.p.kd.prio] - prioRang[b.p.kd.prio] : 0)
      || (nurOffen ? String(a.termin?.datum || '9').localeCompare(String(b.termin?.datum || '9')) : 0)
      // offene: wer zuerst gemeldet hat, kommt zuerst dran; sonst neueste oben
      || (nurOffen ? String(a.p.kd.gemeldetAm).localeCompare(String(b.p.kd.gemeldetAm)) : String(b.p.kd.gemeldetAm).localeCompare(String(a.p.kd.gemeldetAm))));
}

/**
 * Zusatzpositionen bei der Abrechnung: Anfahrtspauschale (einmal je Auftrag)
 * und Zuschlag für Notdienst/dringend in % auf die Arbeitsstunden.
 * positionen: alle Positionen des Projekts nach regieAbrechnen.
 */
export function kdZusatzPositionen(projekt, { einstellungen = {}, neueId }) {
  const e = kdEinstellungen(einstellungen);
  const vorhanden = new Set((projekt.ergebnis?.positionen || []).map((p) => p.kdZusatz).filter(Boolean));
  const neu = [];
  if (e.anfahrt > 0 && !vorhanden.has('anfahrt')) {
    neu.push({ id: neueId(), art: 'sonstiges', kdZusatz: 'anfahrt', bezeichnung: 'Anfahrtspauschale', beschreibung: '', menge: 1, einheit: 'psch.', einzelpreis: e.anfahrt });
  }
  const prozent = projekt.kd?.prio === 'notdienst' ? e.notdienstProzent : projekt.kd?.prio === 'dringend' ? e.dringendProzent : 0;
  const arbeit = (projekt.ergebnis?.positionen || []).filter((p) => artVon(p) === 'arbeit' && !p.kdZusatz && !p.variante);
  const lohn = cent(arbeit.reduce((s, p) => s + (Number(p.menge) || 0) * (Number(p.einzelpreis) || 0), 0));
  const zuschlag = cent(lohn * prozent / 100);
  if (zuschlag > 0) {
    const name = projekt.kd.prio === 'notdienst' ? 'Notdienstzuschlag' : 'Zuschlag dringender Einsatz';
    const alt = (projekt.ergebnis?.positionen || []).find((p) => p.kdZusatz === 'zuschlag');
    const pos = { id: alt?.id || neueId(), art: 'sonstiges', kdZusatz: 'zuschlag', bezeichnung: `${name} ${String(prozent).replace('.', ',')} %`, beschreibung: `auf Arbeitslohn ${lohn.toFixed(2).replace('.', ',')} € netto`, menge: 1, einheit: 'psch.', einzelpreis: zuschlag };
    neu.push(pos);
  }
  return neu;
}

/** Zusatzpositionen ins Projekt übernehmen (Zuschlag wird neu berechnet). */
export function mitKdZusatz(projekt, opts) {
  const zusatz = kdZusatzPositionen(projekt, opts);
  const ids = new Set(zusatz.map((p) => p.id));
  const ohneAlt = (projekt.ergebnis?.positionen || []).filter((p) => !(p.kdZusatz === 'zuschlag' && !ids.has(p.id)) && !ids.has(p.id));
  return { ...projekt, ergebnis: { ...(projekt.ergebnis || { betreff: projekt.titel, einleitung: '' }), positionen: [...ohneAlt, ...zusatz] } };
}
