// Alle Fristen als Kalenderdatei (.ics): Prüfungen, Wartungen, Fuhrpark,
// Nachweise, Garantie-Registrierungen, Zahlungsziele, Kündigungsfristen und
// ablaufende Angebote – zum Import in Handy-, Outlook- oder Google-Kalender,
// mit Erinnerung x Tage vorher. Reine Logik (tests/runde19.test.mjs).
import { offenePosten, kundenName, anzeigeTitel } from './logik.js';
import { fnTitel } from './firmennachweise.js';
import { kuendigenBis, bvTitel } from './betriebsvertraege.js';
import { anlageName } from './anlagen.js';

export const FRIST_ARTEN = {
  pruefung: 'Prüfungen & Wartungen',
  fuhrpark: 'Fahrzeuge, Werkzeug & Inventar',
  nachweis: 'Firmennachweise',
  vertrag: 'Kündigungsfristen (Versicherung, Leasing …)',
  anlage: 'Garantie & Herstellerregistrierung',
  zahlung: 'Zahlungsziele (Kunden und Lieferanten)',
  angebot: 'Angebote laufen ab',
};
export const FRIST_STANDARD = { arten: Object.keys(FRIST_ARTEN), erinnerung: 7, monate: 12 };

const iso = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

/** Fristen aus Quellen, die die Startseite nicht kennt (zusätzlich zu startFristen). */
export function weitereFristen({ projekte = [], kunden = [], belege = [], firmennachweise = [], betriebsvertraege = [], heute, bis } = {}) {
  const liste = [];
  const imFenster = (d) => iso(d) && d >= heute && d <= bis;
  const kundeVon = new Map(kunden.map((k) => [k.id, k]));
  for (const n of firmennachweise) if (!n._geloescht && imFenster(n.gueltigBis)) liste.push({ art: 'nachweis', datum: n.gueltigBis, titel: `${fnTitel(n)} läuft ab`, sub: n.aussteller || '', schluessel: `fn|${n.id}` });
  for (const v of betriebsvertraege) {
    if (v.gekuendigtAm || !iso(v.laufzeitBis)) continue;
    let k = '';
    try { k = kuendigenBis(v, heute); } catch { k = ''; }
    if (imFenster(k)) liste.push({ art: 'vertrag', datum: k, titel: `Letzter Kündigungstag: ${bvTitel(v)}`, sub: v.vertragsnummer ? `Vertrag ${v.vertragsnummer}` : '', schluessel: `bv|${v.id}` });
  }
  for (const k of kunden) {
    if (k._geloescht) continue;
    for (const a of k.anlagen || []) {
      if (a.aktiv === false) continue;
      if (!a.registriertAm && imFenster(a.registrierBis)) liste.push({ art: 'anlage', datum: a.registrierBis, titel: `${anlageName(a)} beim Hersteller registrieren`, sub: kundenName(k), schluessel: `reg|${a.id}` });
      if (imFenster(a.garantieBis)) liste.push({ art: 'anlage', datum: a.garantieBis, titel: `Garantie endet: ${anlageName(a)}`, sub: kundenName(k), schluessel: `gar|${a.id}` });
    }
  }
  const lebend = projekte.filter((p) => p && !p._geloescht);
  for (const o of offenePosten(lebend, heute)) {
    if (!(o.betrag > 0) || !imFenster(o.beleg.faelligAm)) continue;
    liste.push({ art: 'zahlung', datum: o.beleg.faelligAm, titel: `Zahlung fällig: ${o.beleg.nummer || 'Rechnung'}`, sub: kundenName(kundeVon.get(o.projekt.kundeId)) || anzeigeTitel(o.projekt), schluessel: `op|${o.projekt.id}|${o.beleg.nummer}` });
  }
  for (const b of belege) {
    if (b._geloescht || b.status === 'bezahlt' || !imFenster(b.faelligAm)) continue;
    liste.push({ art: 'zahlung', datum: b.faelligAm, titel: `Eingangsrechnung bezahlen: ${b.lieferant || ''}`.trim(), sub: b.rechnungsnummer ? `Nr. ${b.rechnungsnummer}` : '', schluessel: `er|${b.id}` });
  }
  for (const p of lebend) {
    const g = p.angebot?.gueltigBis;
    if (!p.angebot || p.rechnung || ['angenommen', 'abgelehnt', 'berechnet', 'bezahlt'].includes(p.status) || p.angebot.unterschrift || !imFenster(g)) continue;
    liste.push({ art: 'angebot', datum: g, titel: `Angebot ${p.angebot.nummer || ''} läuft ab – nachfassen`.replace('  ', ' '), sub: kundenName(kundeVon.get(p.kundeId)) || anzeigeTitel(p), schluessel: `an|${p.id}` });
  }
  return liste;
}

/** Zusammenführen, auf Fenster und Arten filtern, doppelte entfernen, sortieren. */
export function fristenListe(eintraege = [], { heute, bis, arten = FRIST_STANDARD.arten } = {}) {
  const gesehen = new Set();
  return eintraege.filter((f) => f && iso(f.datum) && f.datum >= heute && f.datum <= bis && arten.includes(f.art || 'pruefung'))
    .filter((f) => { const k = f.schluessel || `${f.datum}|${f.titel}|${f.sub || ''}`; if (gesehen.has(k)) return false; gesehen.add(k); return true; })
    .sort((a, b) => a.datum.localeCompare(b.datum) || String(a.titel).localeCompare(String(b.titel), 'de'));
}

const icsText = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function falten(zeile) {
  const teile = [];
  let rest = zeile;
  while (new TextEncoder().encode(rest).length > 74) {
    let n = 74;
    while (new TextEncoder().encode(rest.slice(0, n)).length > 74) n -= 1;
    teile.push(rest.slice(0, n));
    rest = ` ${rest.slice(n)}`;
  }
  teile.push(rest);
  return teile.join('\r\n');
}
const plusTag = (d) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
/** Kurzer, stabiler Schlüssel für die UID (gleiche Frist = gleiche UID beim erneuten Import). */
function hash(s) {
  let h = 2166136261;
  for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}

/** Kalenderdatei: ganztägige Termine mit Erinnerung `erinnerung` Tage vorher (0 = am Tag, 9 Uhr). */
export function fristenIcs(liste = [], { firma = '', erinnerung = FRIST_STANDARD.erinnerung, jetzt = new Date() } = {}) {
  const stempel = jetzt.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const d = (x) => x.replace(/-/g, '');
  const alarm = Number(erinnerung) > 0 ? `-P${Math.round(Number(erinnerung))}D` : 'PT9H';
  const ev = liste.flatMap((f) => [
    'BEGIN:VEVENT', `UID:frist-${hash(f.schluessel || `${f.datum}|${f.titel}|${f.sub || ''}`)}-${d(f.datum)}@berger-ki`, `DTSTAMP:${stempel}`,
    `DTSTART;VALUE=DATE:${d(f.datum)}`, `DTEND;VALUE=DATE:${d(plusTag(f.datum))}`,
    `SUMMARY:${icsText(`⏰ ${f.titel}`)}`,
    ...(f.sub ? [`DESCRIPTION:${icsText(`${f.sub}\n${FRIST_ARTEN[f.art] || ''}`)}`] : [`DESCRIPTION:${icsText(FRIST_ARTEN[f.art] || '')}`]),
    `CATEGORIES:${icsText(FRIST_ARTEN[f.art] || 'Frist')}`, 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(f.titel)}`, `TRIGGER:${alarm}`, 'END:VALARM',
    'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${icsText(firma || 'Berger KI')}//Fristen//DE`, 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${icsText(`Fristen ${firma}`.trim())}`, ...ev, 'END:VCALENDAR']
    .map(falten).join('\r\n') + '\r\n';
}
