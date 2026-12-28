// Belegjournal (Crafturio Runde 26b): unveränderliches Protokoll aller
// Belegereignisse – erstellt, angenommen, versendet, Teilzahlung, bezahlt,
// gemahnt, an Lexware übergeben. Liegt in bergerKi/{betrieb}/journal; die
// Datenbankregeln erlauben nur das Anlegen. Die Ereignisse werden zentral
// beim Speichern eines Projekts aus dem Vorher-/Nachher-Stand abgeleitet,
// damit keine Stelle der App vergessen wird. Keine Kundendaten im Text.
import { belegeImProjekt, ART_NAME } from './festschreibung.js';

export const SAMMLUNG = 'journal';

export const EREIGNISSE = {
  erstellt: 'erstellt',
  angenommen: 'vom Kunden angenommen',
  versendet: 'versendet',
  teilzahlung: 'Teilzahlung gebucht',
  bezahlt: 'als bezahlt gebucht',
  mahnung: 'gemahnt',
  export: 'an Buchhaltung übergeben',
  geloescht: 'gelöscht',
};

const zahl = (x) => (Number.isFinite(Number(x)) ? Math.round(Number(x) * 100) / 100 : null);
const text = (t) => String(t ?? '').slice(0, 200);

/** Alle Belege eines Projekts mit Art, Angebot eingeschlossen: Map nummer → { beleg, art }. */
function belegeMitAngebot(p) {
  const m = new Map();
  if (p?.angebot?.nummer) m.set(p.angebot.nummer, { beleg: p.angebot, art: 'angebot' });
  for (const x of belegeImProjekt(p)) if (!m.has(x.beleg.nummer)) m.set(x.beleg.nummer, x);
  return m;
}

/**
 * Ereignisse zwischen zwei Ständen eines Projekts (vorher null = neues Projekt).
 * Ergebnis: [{ ereignis, nummer, belegArt, projektId, kundeId, betrag, text }]
 */
export function belegEreignisse(vorher, nachher) {
  if (!nachher) return [];
  const alt = belegeMitAngebot(vorher);
  const liste = [];
  const basis = { projektId: String(nachher.id || ''), kundeId: String(nachher.kundeId || '') };
  const neu = (ereignis, nummer, belegArt, betrag = null, t = '') => liste.push({ ereignis, nummer: String(nummer), belegArt, ...basis, betrag: zahl(betrag), text: text(t) });
  for (const [nummer, { beleg: b, art }] of belegeMitAngebot(nachher)) {
    const a = alt.get(nummer)?.beleg;
    if (!a) {
      neu('erstellt', nummer, art, null, [ART_NAME[art] || (art === 'angebot' ? 'Angebot' : art), b.grund ? `Grund: ${b.grund}` : '', b.bezug?.nummer ? `zu ${b.bezug.nummer}` : ''].filter(Boolean).join(' · '));
      if (b.importiert) liste[liste.length - 1].text = text(`${liste[liste.length - 1].text} · übernommen aus Import`);
    }
    // Keine Kundendaten (Name, E-Mail) im Journal: es ist nicht löschbar
    if (art === 'angebot' && b.unterschrift && !a?.unterschrift) neu('angenommen', nummer, art, null, b.unterschrift.online ? 'online unterschrieben' : 'unterschrieben');
    if (b.versendetAm && b.versendetAm !== a?.versendetAm) neu('versendet', nummer, art, null, b.versendetAn ? 'per E-Mail' : '');
    const tz = Array.isArray(b.teilzahlungen) ? b.teilzahlungen : [];
    const tzAlt = Array.isArray(a?.teilzahlungen) ? a.teilzahlungen.length : 0;
    const bezahlt = (x) => !!(x && (x.bezahlt || x.bezahltAm));
    // Die Schlusszahlung steht auch in der Liste – sie erscheint als "bezahlt"
    const schluss = bezahlt(b) && !bezahlt(a) && b.zahlung?.id ? b.zahlung.id : null;
    for (const t of tz.slice(tzAlt)) if (!schluss || t?.id !== schluss) neu('teilzahlung', nummer, art, t?.betrag, t?.datum ? `am ${t.datum}` : '');
    if (art !== 'angebot' && bezahlt(b) && !bezahlt(a)) neu('bezahlt', nummer, art, b.zahlung?.betrag, b.bezahltAm ? `am ${b.bezahltAm}` : '');
    const mh = Array.isArray(b.mahnungen) ? b.mahnungen : [];
    const mhAlt = Array.isArray(a?.mahnungen) ? a.mahnungen.length : 0;
    for (const m of mh.slice(mhAlt)) neu('mahnung', nummer, art, null, [m?.stufe ? `Stufe ${m.stufe}` : '', m?.mahnlauf ? 'Mahnlauf' : ''].filter(Boolean).join(' · '));
    if (b.lexwareId && b.lexwareId !== a?.lexwareId) neu('export', nummer, art, null, 'Lexware');
  }
  // Projektstatus "bezahlt" der Hauptrechnung (Status statt Feld)
  if (nachher.rechnung?.nummer && nachher.status === 'bezahlt' && vorher?.status !== 'bezahlt' && !liste.some((e) => e.ereignis === 'bezahlt' && e.nummer === nachher.rechnung.nummer)
    && !(vorher?.rechnung?.bezahltAm || vorher?.rechnung?.bezahlt)) {
    neu('bezahlt', nachher.rechnung.nummer, 'rechnung', nachher.rechnung.zahlung?.betrag, nachher.rechnung.bezahltAm ? `am ${nachher.rechnung.bezahltAm}` : '');
  }
  return liste;
}

/**
 * Ereignisse an einer Eingangsrechnung (Sammlung belege): erfasst, bezahlt, gelöscht.
 * Eingangsrechnungen dürfen gelöscht werden – das Journal hält fest, dass es sie gab.
 */
export function eingangEreignisse(vorher, nachher) {
  if (!nachher) return [];
  const nummer = String(nachher.rechnungsnummer || vorher?.rechnungsnummer || `ohne Nr. ${String(nachher.id || '').slice(0, 8)}`).slice(0, 60);
  const basis = { nummer, belegArt: 'eingang', projektId: String(nachher.projektId || ''), kundeId: '' };
  const lief = String(nachher.lieferant || '').slice(0, 80);
  const liste = [];
  if (!vorher && !nachher._geloescht) liste.push({ ereignis: 'erstellt', ...basis, betrag: zahl(nachher.brutto), text: text([lief, nachher.quelle === 'erechnung' ? 'E-Rechnung' : ''].filter(Boolean).join(' · ')) });
  if (nachher.status === 'bezahlt' && vorher?.status !== 'bezahlt' && !nachher._geloescht) liste.push({ ereignis: 'bezahlt', ...basis, betrag: zahl(nachher.zahlung?.betrag ?? nachher.brutto), text: text([lief, nachher.bezahltAm ? `am ${nachher.bezahltAm}` : ''].filter(Boolean).join(' · ')) });
  if (nachher._geloescht && !vorher?._geloescht) liste.push({ ereignis: 'geloescht', ...basis, betrag: zahl(nachher.brutto), text: text(lief) });
  return liste;
}

/** Zeile für die Anzeige. */
export function journalZeile(e) {
  const art = e.belegArt === 'angebot' ? 'Angebot' : e.belegArt === 'eingang' ? 'Eingangsrechnung' : (ART_NAME[e.belegArt] || e.belegArt);
  return `${art} ${e.nummer} ${EREIGNISSE[e.ereignis] || e.ereignis}`;
}

/** CSV des Journals (Semikolon, für Steuerberater/Betriebsprüfung). */
export function journalCsv(eintraege = []) {
  const zelle = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const zeit = (am) => (am && typeof am.toDate === 'function' ? am.toDate().toISOString() : String(am || ''));
  const kopf = ['Zeit', 'Ereignis', 'Belegart', 'Nummer', 'Betrag', 'Projekt', 'Kunde', 'Text', 'Konto', 'Name'];
  const zeilen = [...eintraege].sort((a, b) => zeit(a.am).localeCompare(zeit(b.am)))
    .map((e) => [zeit(e.am), EREIGNISSE[e.ereignis] || e.ereignis, e.belegArt, e.nummer, e.betrag == null ? '' : String(e.betrag).replace('.', ','), e.projektId, e.kundeId, e.text, e.uid, e.name].map(zelle).join(';'));
  return [kopf.join(';'), ...zeilen].join('\r\n');
}
