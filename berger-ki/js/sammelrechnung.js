// Berger KI Software - Sammelrechnung: mehrere abgeschlossene Aufträge eines
// Kunden in einer Rechnung. Technisch ein eigenes Sammel-Projekt mit je einem
// Abschnitt pro Auftrag; die normale Rechnung (Nummer, Mahnlauf, Zahlungen,
// E-Rechnung, DATEV) läuft darüber. Die einzelnen Aufträge werden als
// „berechnet mit Sammelrechnung …“ markiert und bei einem Storno wieder frei.
// Reine Logik (tests/sammelrechnung.test.mjs).
import { VARIANTEN, istNachlass, nachlassVon, nachtragsPositionen, aktiveAbschlaege, summen, steuerFuer } from './logik.js';

const OFFEN = ['kalkuliert', 'versendet', 'angenommen'];

/** Positionen eines Auftrags für die Sammelrechnung (ohne Varianten, Nachlass als Minusbetrag). */
export function sammelPositionen(p) {
  const haupt = (p.ergebnis?.positionen || []).filter((pos) => !VARIANTEN[pos.variante] && !pos.ohneGb);
  const nachtraege = nachtragsPositionen(p).filter((pos) => !VARIANTEN[pos.variante] && !istNachlass(pos));
  const nl = nachlassVon(haupt);
  const titel = String(p.titel || p.ergebnis?.betreff || 'Auftrag').trim().slice(0, 100);
  const liste = [...haupt.filter((pos) => !istNachlass(pos)), ...nachtraege].map((pos) => {
    const { abschnitt, ...rest } = pos;
    return { ...JSON.parse(JSON.stringify(rest)), abschnitt: titel, ausProjekt: p.id };
  });
  if (nl?.betrag) liste.push({ id: `${p.id}-nl`, art: 'sonstiges', bezeichnung: `${nl.label || 'Nachlass'}`.slice(0, 120), menge: 1, einheit: 'psch.', einzelpreis: -nl.betrag, abschnitt: titel, ausProjekt: p.id });
  return liste;
}

/** Aufträge eines Kunden, die in eine Sammelrechnung können. */
export function sammelKandidaten(projekte = [], kundeId, betrieb = {}) {
  return projekte
    .filter((p) => p && !p._geloescht && p.kundeId === kundeId && !p.sammel && !p.sammelrechnung && !p.rechnung && !p.gaeb
      && OFFEN.includes(p.status || 'kalkuliert') && !aktiveAbschlaege(p).length && sammelPositionen(p).length)
    .map((p) => {
      const pos = sammelPositionen(p);
      const steuer = steuerFuer(betrieb, p);
      return { projekt: p, netto: summen(pos, steuer).netto, steuerart: steuer.steuerart, anzahl: pos.length };
    })
    .sort((a, b) => String(a.projekt.erstelltAm || '').localeCompare(String(b.projekt.erstelltAm || '')));
}

/** Leistungszeitraum aus Zeiten, Regieberichten und Termin der Aufträge. */
export function sammelZeitraum(projekte = [], heute = '') {
  const tage = projekte.flatMap((p) => [
    ...(p.zeiten || []).map((z) => z.datum),
    ...(p.regieberichte || []).map((r) => r.datum),
    p.termin?.datum,
  ]).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''))).sort();
  return { von: tage[0] || heute, bis: tage[tage.length - 1] || heute };
}

/**
 * Sammel-Projekt aus mehreren Aufträgen. Wirft, wenn sie nicht zusammenpassen
 * (anderer Kunde, schon berechnet, unterschiedliche Steuerart).
 */
export function sammelProjekt(projekte = [], { id, betrieb = {}, titel = '', jetzt = new Date() } = {}) {
  if (projekte.length < 2) throw new Error('Bitte mindestens zwei Aufträge auswählen.');
  const kundeId = projekte[0].kundeId;
  if (!kundeId || projekte.some((p) => p.kundeId !== kundeId)) throw new Error('Alle Aufträge müssen zum selben Kunden gehören.');
  if (projekte.some((p) => p.rechnung || p.sammelrechnung || p.sammel)) throw new Error('Ein Auftrag ist schon berechnet.');
  if (projekte.some((p) => aktiveAbschlaege(p).length)) throw new Error('Aufträge mit Abschlagsrechnungen bitte einzeln abrechnen.');
  const arten = [...new Set(projekte.map((p) => steuerFuer(betrieb, p).steuerart))];
  if (arten.length > 1) throw new Error('Die Aufträge haben unterschiedliche Steuerarten (z. B. 0 % PV oder § 13b) – bitte getrennt abrechnen.');
  const positionen = projekte.flatMap(sammelPositionen);
  if (!positionen.length) throw new Error('Die Aufträge haben keine Positionen.');
  const iso = jetzt.toISOString();
  const name = String(titel || '').trim().slice(0, 120) || `Sammelrechnung ${projekte.length} Aufträge`;
  return {
    id, kundeId, titel: name, status: 'angenommen', erstelltAm: iso,
    ...(arten[0] ? { steuerart: arten[0] } : {}),
    ort: projekte.find((p) => p.ort)?.ort || '',
    beschreibung: projekte.map((p) => `• ${p.titel || p.ergebnis?.betreff || 'Auftrag'}`).join('\n'),
    sammel: { projekte: projekte.map((p) => ({ id: p.id, titel: p.titel || p.ergebnis?.betreff || 'Auftrag', angebot: p.angebot?.nummer || '' })) },
    ergebnis: { betreff: name, einleitung: '', positionen },
  };
}

/** Auftrag nach dem Abrechnen markieren bzw. nach Storno wieder freigeben. */
export function alsSammelBerechnet(p, { projektId, nummer, datum }) {
  return { ...p, status: 'berechnet', sammelrechnung: { projektId, nummer, datum } };
}
export function sammelFreigeben(p) {
  const { sammelrechnung, ...rest } = p;
  if (!sammelrechnung) return p;
  return { ...rest, status: 'angenommen', sammelHistorie: [...(p.sammelHistorie || []), { ...sammelrechnung, storniert: true }] };
}
