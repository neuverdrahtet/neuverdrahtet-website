// Angebotsversionen: Ein versendetes Angebot wird nicht still überschrieben.
// "Neue Version" friert den bisherigen Stand ein (Positionen, Summen, Status
// des Kundenlinks) und vergibt dieselbe Nummer mit "-V2", "-V3" ... Reine
// Logik, in Node testbar.
import { summen, steuerFuer, rundeCent, positionsBetrag, istNachlass, nachlassVon, artVon } from './logik.js';

const isoDatum = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const kopie = (x) => JSON.parse(JSON.stringify(x ?? null));

/** Nummer ohne Versionszusatz (AN-…-V3 → AN-…). */
export const basisNummer = (a = {}) => a.basisNummer || String(a.nummer || '').replace(/-V\d+$/, '');

/** Laufende Version des Angebots (1, wenn es noch keine gab). */
export const versionVon = (a = {}) => Number(a.version) || 1;

/** Nummer einer Version: V1 behält die ursprüngliche Nummer. */
export const versionsNummer = (basis, version) => (version > 1 ? `${basis}-V${version}` : basis);

/** Ob aus dem Angebot eine neue Version werden darf (nicht nach Annahme oder Rechnung). */
export function kannNeueVersion(p = {}) {
  if (!p.angebot?.nummer) return { ja: false, grund: 'Noch kein Angebot erstellt.' };
  if (p.angebot.unterschrift || p.angebotLink?.status === 'angenommen') return { ja: false, grund: 'Das Angebot ist schon angenommen – Änderungen bitte als Nachtrag.' };
  if (p.rechnung || ['angenommen', 'berechnet', 'bezahlt'].includes(p.status)) return { ja: false, grund: 'Der Auftrag läuft schon – Änderungen bitte als Nachtrag.' };
  if (!(p.ergebnis?.positionen || []).length) return { ja: false, grund: 'Das Angebot hat keine Positionen.' };
  return { ja: true };
}

/** Eingefrorener Stand des aktuellen Angebots. */
export function versionsStand(p, betrieb = {}, jetzt = new Date()) {
  const a = p.angebot;
  const positionen = kopie(a.positionen || p.ergebnis?.positionen || []);
  const steuer = steuerFuer(betrieb, p);
  const s = summen(positionen, steuer);
  const l = p.angebotLink;
  return {
    nummer: a.nummer,
    version: versionVon(a),
    datum: a.datum,
    gueltigBis: a.gueltigBis || '',
    ...(a.versendetAm ? { versendetAm: a.versendetAm } : {}),
    betreff: p.ergebnis?.betreff || '',
    einleitung: p.ergebnis?.einleitung || '',
    positionen,
    steuerart: p.steuerart || '',
    netto: s.netto,
    brutto: s.brutto,
    ...(l?.status && l.status !== 'offen' ? { link: { status: l.status, ...(l.name ? { name: l.name } : {}), ...(l.grund ? { grund: l.grund } : {}), ...(l.antwortAm ? { antwortAm: l.antwortAm } : {}) } } : {}),
    ...(p.status === 'abgelehnt' ? { abgelehnt: true } : {}),
    archiviertAm: jetzt.toISOString(),
  };
}

/**
 * Neue Version: alter Stand wandert nach angebotVersionen, das Angebot bekommt
 * Nummer-V(n+1), heutiges Datum und neue Gültigkeit. Ein offener Kundenlink
 * bleibt am Projekt (der Aufrufer schreibt ihn mit der neuen Version neu),
 * ein beantworteter wird entfernt. Nachfassen beginnt neu, sobald die neue
 * Version versendet ist.
 */
export function neueAngebotsversion(p, betrieb = {}, { grund = '' } = {}, jetzt = new Date()) {
  const k = kannNeueVersion(p);
  if (!k.ja) throw new Error(k.grund);
  const alt = { ...versionsStand(p, betrieb, jetzt), ...(String(grund).trim() ? { grund: String(grund).trim().slice(0, 200) } : {}) };
  const basis = basisNummer(p.angebot);
  const version = Math.max(versionVon(p.angebot), ...(p.angebotVersionen || []).map((v) => Number(v.version) || 1)) + 1;
  const gueltig = new Date(jetzt);
  gueltig.setDate(gueltig.getDate() + (Number(betrieb.angebotGueltigTage) || 30));
  const { positionen: _fest, versendetAm: _v, unterschrift: _u, ...rest } = p.angebot;
  const linkOffen = p.angebotLink?.status === 'offen';
  return {
    ...p,
    status: ['versendet', 'abgelehnt'].includes(p.status) ? 'kalkuliert' : p.status,
    angebot: { ...rest, nummer: versionsNummer(basis, version), basisNummer: basis, version, datum: isoDatum(jetzt), gueltigBis: isoDatum(gueltig) },
    angebotVersionen: [...(p.angebotVersionen || []), alt].slice(-20),
    angebotLink: linkOffen ? p.angebotLink : null,
    nachfassenAus: p.nachfassenAus || false,
  };
}

/** Projekt so umbauen, dass PDF/Ansicht eine frühere Version zeigen. */
export function projektMitVersion(p, v) {
  return {
    ...p,
    steuerart: v.steuerart ?? p.steuerart,
    ergebnis: { ...(p.ergebnis || {}), betreff: v.betreff, einleitung: v.einleitung, positionen: v.positionen },
    angebot: { nummer: v.nummer, datum: v.datum, gueltigBis: v.gueltigBis, version: v.version },
  };
}

const schluessel = (pos) => pos.id || `${artVon(pos)}|${String(pos.bezeichnung || '').trim().toLowerCase()}`;

/**
 * Vergleich zweier Stände. Liefert { zeilen: [{ art: 'neu'|'entfernt'|'geaendert'|'gleich', alt, neu, aenderungen: [] }], netto: { alt, neu, diff }, brutto: {...} }.
 */
export function versionsVergleich(altPos = [], neuPos = [], steuer = { steuersatz: 19 }) {
  const normal = (l) => l.filter((x) => !istNachlass(x));
  const altMap = new Map(normal(altPos).map((x) => [schluessel(x), x]));
  const neuMap = new Map(normal(neuPos).map((x) => [schluessel(x), x]));
  const zeilen = [];
  for (const n of normal(neuPos)) {
    const a = altMap.get(schluessel(n));
    if (!a) { zeilen.push({ art: 'neu', alt: null, neu: n, aenderungen: [], betragAlt: 0, betragNeu: positionsBetrag(n) }); continue; }
    const aenderungen = [];
    if (String(a.bezeichnung || '') !== String(n.bezeichnung || '')) aenderungen.push('Text');
    if (Number(a.menge) !== Number(n.menge)) aenderungen.push('Menge');
    if (String(a.einheit || '') !== String(n.einheit || '')) aenderungen.push('Einheit');
    if (Number(a.einzelpreis) !== Number(n.einzelpreis)) aenderungen.push('Preis');
    if ((Number(a.rabatt) || 0) !== (Number(n.rabatt) || 0)) aenderungen.push('Rabatt');
    if ((a.variante || '') !== (n.variante || '')) aenderungen.push('Art');
    zeilen.push({ art: aenderungen.length ? 'geaendert' : 'gleich', alt: a, neu: n, aenderungen, betragAlt: positionsBetrag(a), betragNeu: positionsBetrag(n) });
  }
  for (const a of normal(altPos)) if (!neuMap.has(schluessel(a))) zeilen.push({ art: 'entfernt', alt: a, neu: null, aenderungen: [], betragAlt: positionsBetrag(a), betragNeu: 0 });
  const sa = summen(altPos, steuer);
  const sn = summen(neuPos, steuer);
  const nlA = nachlassVon(altPos);
  const nlN = nachlassVon(neuPos);
  return {
    zeilen,
    nachlass: (nlA?.betrag || 0) !== (nlN?.betrag || 0) ? { alt: nlA?.betrag || 0, neu: nlN?.betrag || 0, label: nlN?.label || nlA?.label || 'Nachlass' } : null,
    netto: { alt: sa.netto, neu: sn.netto, diff: rundeCent(sn.netto - sa.netto) },
    brutto: { alt: sa.brutto, neu: sn.brutto, diff: rundeCent(sn.brutto - sa.brutto) },
    anzahl: { neu: zeilen.filter((z) => z.art === 'neu').length, entfernt: zeilen.filter((z) => z.art === 'entfernt').length, geaendert: zeilen.filter((z) => z.art === 'geaendert').length },
  };
}
