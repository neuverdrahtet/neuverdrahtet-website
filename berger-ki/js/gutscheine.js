// Wertgutscheine: Code, PDF, Einlösung auf Rechnungen, Restwert.
// Gespeichert in den Betriebseinstellungen (betrieb.gutscheine).
// Ein Wertgutschein ist umsatzsteuerlich in der Regel ein Mehrzweckgutschein:
// Umsatzsteuer erst bei der Einlösung (auf der Rechnung) – keine Steuerberatung.

export const GUTSCHEIN_HINWEIS = 'Wertgutscheine sind meist Mehrzweckgutscheine: Beim Verkauf keine Umsatzsteuer, die Rechnung bei Einlösung enthält sie wie gewohnt; der Gutschein zählt dort als Zahlung. Ohne Befristung gilt die gesetzliche Verjährung (3 Jahre zum Jahresende). Bitte mit dem Steuerbüro abstimmen – keine Steuerberatung.';
export const GUTSCHEIN_ANLASS = ['Weihnachten', 'Geburtstag', 'Einweihung', 'Dankeschön', 'Gewinnspiel', 'Sonstiges'];
const ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const text = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const isoOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const rund = (n) => Math.round(n * 100) / 100;

/** Zufälliger, gut lesbarer Code GS-XXXX-XXXX (ohne I/O/0/1). */
export function gutscheinCode(zufall = Math.random) {
  let s = '';
  for (let i = 0; i < 8; i += 1) s += ZEICHEN[Math.floor(zufall() * ZEICHEN.length) % ZEICHEN.length];
  return `GS-${s.slice(0, 4)}-${s.slice(4)}`;
}
export const codeNormal = (c) => {
  const s = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const k = s.startsWith('GS') ? s.slice(2) : s;
  return k.length === 8 ? `GS-${k.slice(0, 4)}-${k.slice(4)}` : '';
};

/** Gültig bis: ohne Angabe Ende des dritten Jahres nach dem Kauf. */
export const standardGueltigBis = (datum) => `${Number(String(datum).slice(0, 4)) + 3}-12-31`;

export function neuerGutschein(e, { id, code, heute, wer = '' }) {
  const wert = rund(Number(String(e.wert ?? '').replace(',', '.')));
  if (!(wert > 0) || wert > 10000) throw new Error('Bitte einen Wert zwischen 1 € und 10.000 € angeben.');
  const datum = isoOk(e.datum) ? e.datum : heute;
  if (datum > heute) throw new Error('Das Verkaufsdatum liegt in der Zukunft.');
  const gueltigBis = isoOk(e.gueltigBis) ? e.gueltigBis : standardGueltigBis(datum);
  if (gueltigBis < datum) throw new Error('„Gültig bis“ liegt vor dem Verkaufsdatum.');
  return {
    id: String(id), code: codeNormal(code) || code, wert, datum, gueltigBis,
    kaeufer: text(e.kaeufer, 120), fuer: text(e.fuer, 120), anlass: text(e.anlass, 40), text: text(e.text, 300),
    bezahlt: e.bezahlt === 'bar' || e.bezahlt === 'ueberweisung' || e.bezahlt === 'geschenkt' ? e.bezahlt : 'bar',
    einloesungen: [], storniert: '', von: text(wer, 80),
  };
}

export const eingeloest = (g) => rund((g?.einloesungen || []).reduce((n, x) => n + (Number(x.betrag) || 0), 0));
export const restwert = (g) => (g?.storniert ? 0 : Math.max(0, rund((Number(g?.wert) || 0) - eingeloest(g))));

export function gutscheinStatus(g, heute) {
  if (g.storniert) return 'storniert';
  if (restwert(g) <= 0) return 'eingeloest';
  if (g.gueltigBis && g.gueltigBis < heute) return 'abgelaufen';
  return eingeloest(g) > 0 ? 'teilweise' : 'offen';
}
export const GUTSCHEIN_STATUS_NAME = { offen: 'offen', teilweise: 'teilweise eingelöst', eingeloest: 'eingelöst', abgelaufen: 'abgelaufen', storniert: 'storniert' };

/** Gutschein zu einem Code finden und Einlösbarkeit prüfen. */
export function gutscheinPruefen(liste, code, heute) {
  const c = codeNormal(code);
  if (!c) throw new Error('Bitte den Code so eingeben wie auf dem Gutschein (GS-XXXX-XXXX).');
  const g = (liste || []).find((x) => x.code === c);
  if (!g) throw new Error('Diesen Gutschein gibt es nicht.');
  const st = gutscheinStatus(g, heute);
  if (st === 'storniert') throw new Error('Dieser Gutschein ist storniert.');
  if (st === 'eingeloest') throw new Error('Dieser Gutschein ist schon vollständig eingelöst.');
  if (st === 'abgelaufen') throw new Error(`Dieser Gutschein ist seit dem ${g.gueltigBis.split('-').reverse().join('.')} abgelaufen.`);
  return g;
}

/** Einlösung: Betrag = min(Restwert, offen). Liefert { liste, betrag, gutschein }. */
export function gutscheinEinloesen(liste, code, { offen, datum, beleg = '', projektId = '' }, heute) {
  const g = gutscheinPruefen(liste, code, heute);
  const betrag = rund(Math.min(restwert(g), Number(offen) || 0));
  if (!(betrag > 0)) throw new Error('Auf diesem Beleg ist nichts mehr offen.');
  const neu = { ...g, einloesungen: [...(g.einloesungen || []), { datum: isoOk(datum) ? datum : heute, betrag, beleg: text(beleg, 40), projektId: text(projektId, 64) }] };
  return { liste: liste.map((x) => (x.id === g.id ? neu : x)), betrag, gutschein: neu };
}

export function gutscheinStornieren(liste, id, { heute, grund = '' }) {
  const g = (liste || []).find((x) => x.id === id);
  if (!g) throw new Error('Gutschein nicht gefunden.');
  if (eingeloest(g) > 0) throw new Error('Ein schon (teilweise) eingelöster Gutschein kann nicht storniert werden.');
  return liste.map((x) => (x.id === id ? { ...x, storniert: heute, stornoGrund: text(grund, 200) } : x));
}

/** Übersicht: Summe offener Restwerte (Verbindlichkeit), Anzahl je Status. */
export function gutscheinUebersicht(liste = [], heute) {
  const zaehler = { offen: 0, teilweise: 0, eingeloest: 0, abgelaufen: 0, storniert: 0 };
  let offenSumme = 0;
  for (const g of liste) {
    const st = gutscheinStatus(g, heute);
    zaehler[st] += 1;
    if (st === 'offen' || st === 'teilweise') offenSumme += restwert(g);
  }
  return { zaehler, offenSumme: rund(offenSumme) };
}

/** Kassenbuchung beim Barverkauf: Einnahme ohne Umsatzsteuer (Mehrzweckgutschein). */
export function gutscheinKasse(g) {
  return { art: 'einnahme', datum: g.datum, betrag: g.wert, steuersatz: 0, text: `Verkauf Wertgutschein ${g.code} (USt bei Einlösung)`.slice(0, 200), belegNr: g.code };
}
