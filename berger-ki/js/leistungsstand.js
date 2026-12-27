// Abschlagsrechnung nach Leistungsstand: je Position (oder Titel) den
// erledigten Anteil in Prozent eintragen, die App rechnet den erbrachten Wert,
// zieht die bisherigen Abschläge ab und schlägt den Abschlag vor. Monteure
// melden den Fortschritt aus der App (daten.fortschritt einer Notiz).
// Gespeichert am Projekt (p.leistungsstand). Reine Logik (tests/runde16.test.mjs).

import { auftragsPositionen, positionsBetrag, summen, aktiveAbschlaege, belegBetraege } from './logik.js';

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const prozent = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n * 10) / 10)) : 0;
};
export const lsKey = (pos, i) => String(pos.id || `i${i}`);

/**
 * Leistungsstand eines Projekts.
 * stand: { key: prozent }. Nachlass wird anteilig berücksichtigt.
 * → { zeilen: [{ key, pos, betrag, prozent, wert }], auftrag, erbracht, prozent, bisher, abschlag }
 */
export function leistungsstand(projekt, betrieb = {}, stand = projekt.leistungsstand?.stand || {}) {
  const positionen = auftragsPositionen(projekt);
  const zeilen = positionen.map((pos, i) => ({ key: lsKey(pos, i), pos, betrag: cent(positionsBetrag(pos)) }))
    .filter((z) => z.betrag > 0)
    .map((z) => ({ ...z, prozent: prozent(stand[z.key]) }));
  const basis = cent(zeilen.reduce((s, z) => s + z.betrag, 0));
  const auftrag = summen(positionen, betrieb).netto;
  const faktor = basis > 0 ? auftrag / basis : 1;
  for (const z of zeilen) z.wert = cent(z.betrag * faktor * z.prozent / 100);
  const erbracht = cent(zeilen.reduce((s, z) => s + z.wert, 0));
  const bisher = cent(aktiveAbschlaege(projekt).reduce((s, a) => s + belegBetraege(a).netto, 0));
  return {
    zeilen, auftrag, erbracht, bisher,
    prozent: auftrag > 0 ? Math.round((erbracht / auftrag) * 1000) / 10 : 0,
    abschlag: cent(erbracht - bisher),
  };
}

/** Stand speichern (mit Verlauf, höchstens 20 Einträge). */
export function standSpeichern(projekt, stand, { datum, von = '' } = {}) {
  const sauber = {};
  for (const [k, v] of Object.entries(stand || {})) { const p = prozent(v); if (p > 0) sauber[k] = p; }
  const alt = projekt.leistungsstand || {};
  return { ...projekt, leistungsstand: { ...alt, stand: sauber, datum, von: String(von).slice(0, 80), verlauf: [...(alt.verlauf || []), { datum, von: String(von).slice(0, 80), stand: sauber }].slice(-20) } };
}

/** Alle Positionen auf denselben Prozentsatz setzen. */
export function alleAuf(projekt, p) {
  const st = {};
  auftragsPositionen(projekt).forEach((pos, i) => { if (positionsBetrag(pos) > 0) st[lsKey(pos, i)] = prozent(p); });
  return st;
}

/** Prüfen vor dem Abschlag: Fehlertext oder ''. */
export function abschlagPruefen(ls, projekt) {
  if (projekt.rechnung) return 'Es gibt schon eine Schlussrechnung.';
  if (!(ls.erbracht > 0)) return 'Bitte zuerst den Leistungsstand eintragen.';
  if (ls.abschlag < 1) return `Der erbrachte Wert (${ls.erbracht.toFixed(2).replace('.', ',')} € netto) ist schon durch die bisherigen Abschläge abgedeckt.`;
  return '';
}

/** Text für die Abschlagsrechnung. */
export function abschlagText(ls, datum) {
  const d = String(datum || '').split('-').reverse().join('.');
  return `nach Leistungsstand ${String(ls.prozent).replace('.', ',')} % zum ${d} (erbracht ${ls.erbracht.toFixed(2).replace('.', ',')} € netto, bisher abgerechnet ${ls.bisher.toFixed(2).replace('.', ',')} € netto)`;
}

/** Aufstellung für die Anlage (Tabellenzeilen). */
export function aufstellung(ls, { nummer = (i) => String(i + 1) } = {}) {
  const e = (n) => `${cent(n).toFixed(2).replace('.', ',')} €`;
  return ls.zeilen.map((z, i) => [nummer(i, z.pos), z.pos.bezeichnung || '', e(z.betrag), `${String(z.prozent).replace('.', ',')} %`, e(z.wert)]);
}

// --- Fortschritt aus der Mitarbeiter-App ---------------------------------------

/** Meldungsdaten der Mitarbeiter-App. */
export function fortschrittMeldung(e = {}, { projektName = '' } = {}) {
  const p = prozent(e.prozent);
  if (!(p > 0)) throw new Error('Bitte den Fortschritt in Prozent angeben.');
  const text = String(e.text || '').trim().slice(0, 300);
  return { text: `Fortschritt ${projektName ? `${projektName}: ` : ''}${String(p).replace('.', ',')} %${text ? ` – ${text}` : ''}`, fortschritt: { prozent: p, text } };
}

/** Meldung ans Projekt hängen (null: schon da). */
export function fortschrittUebernehmen(projekt, meld) {
  const f = meld?.daten?.fortschritt;
  if (!f || (projekt.fortschritte || []).some((x) => x.id === meld.id)) return null;
  const eintrag = { id: meld.id, prozent: prozent(f.prozent), text: String(f.text || '').slice(0, 300), von: String(meld.name || '').slice(0, 80), mitarbeiterId: meld.mitarbeiterId || '', am: meld.am || '' };
  return { ...projekt, fortschritte: [...(projekt.fortschritte || []), eintrag].slice(-30) };
}

/** Letzte Monteursmeldung (oder null). */
export const letzterFortschritt = (projekt) => (projekt.fortschritte || []).at(-1) || null;
