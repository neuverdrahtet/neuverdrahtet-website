// Kunden werben Kunden: persönlicher Empfehlungscode je Kunde (im Portal und
// in der Bewertungsmail), Zuordnung neuer Kunden über den Code und eine
// Übersicht, wem eine Prämie zusteht. Gespeichert am Kunden
// (empfohlenVon, empfehlungPraemien) – keine neuen Sammlungen.

export const EMPFEHLUNG_STANDARD = { aktiv: false, praemie: 25, text: 'Sie waren zufrieden? Empfehlen Sie uns weiter! Nennen Sie Ihren Empfehlungscode – für jeden neuen Auftrag bedanken wir uns mit {praemie}.' };
export const PRAEMIE_ARTEN = [['gutschrift', 'Gutschrift auf der nächsten Rechnung'], ['gutschein', 'Gutschein'], ['ueberweisung', 'Überweisung']];
export const EMPFEHLUNG_HINWEIS = 'Prämien können steuerlich relevant sein – keine Steuerberatung.';
const ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const txt = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** Fester Code aus der Kunden-ID, z. B. „EMP-7K2QX9“. */
export function empfehlungsCode(kunde) {
  const s = String(kunde?.id || '');
  if (!s) return '';
  let h1 = 2166136261, h2 = 5381;
  for (const c of s) { h1 = Math.imul(h1 ^ c.charCodeAt(0), 16777619) >>> 0; h2 = (Math.imul(h2, 33) + c.charCodeAt(0)) >>> 0; }
  let n = BigInt(h1) * 4294967296n + BigInt(h2);
  let code = '';
  for (let i = 0; i < 6; i++) { code += ZEICHEN[Number(n % 32n)]; n /= 32n; }
  return `EMP-${code}`;
}

export const codeNormal = (s) => {
  const t = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return t ? `EMP-${t.replace(/^EMP/, '')}` : '';
};

export function kundeZuCode(code, kunden = []) {
  const c = codeNormal(code);
  if (!c || c.length < 10) return null;
  return kunden.find((k) => !k._geloescht && empfehlungsCode(k) === c) || null;
}

export function empfehlungEinstellungen(e = {}) {
  const roh = Number(String(e.praemie ?? '').replace(',', '.'));
  const pr = rund(roh);
  if (!Number.isFinite(roh) || !(pr >= 0) || pr > 1000) throw new Error('Prämie bitte als Betrag zwischen 0 und 1.000 €.');
  return { aktiv: !!e.aktiv, praemie: pr, text: txt(e.text, 400) || EMPFEHLUNG_STANDARD.text };
}

export function empfehlungText(einstellungen = EMPFEHLUNG_STANDARD, code = '') {
  const pr = `${rund(einstellungen.praemie).toFixed(2).replace('.', ',').replace(',00', '')} €`;
  const t = String(einstellungen.text || EMPFEHLUNG_STANDARD.text).replace('{praemie}', pr);
  return code ? `${t} Ihr Code: ${code}` : t;
}

const auftragErteilt = (p) => ['angenommen', 'berechnet', 'bezahlt', 'abgeschlossen'].includes(p.status) || !!p.rechnung || !!p.angebot?.unterschrift;

/**
 * Übersicht je Werber: geworbene Kunden, ob sie beauftragt haben, und wie viele
 * Prämien noch offen sind (eine je geworbenem Kunden mit Auftrag).
 */
export function empfehlungen(kunden = [], projekte = []) {
  const aktiv = kunden.filter((k) => !k._geloescht);
  const nachId = new Map(aktiv.map((k) => [k.id, k]));
  const out = new Map();
  const nachCode = new Map(aktiv.map((k) => [empfehlungsCode(k), k]));
  for (const k of aktiv) {
    const werber = nachId.get(k.empfohlenVon) || nachCode.get(codeNormal(k.empfohlenCode));
    if (!werber || werber.id === k.id) continue;
    const e = out.get(werber.id) || { werber, geworben: [] };
    const auftrag = projekte.some((p) => !p._geloescht && p.kundeId === k.id && auftragErteilt(p));
    const praemie = (werber.empfehlungPraemien || []).find((x) => x.geworbenId === k.id) || null;
    e.geworben.push({ kunde: k, auftrag, praemie });
    out.set(werber.id, e);
  }
  return [...out.values()].map((e) => ({ ...e, offen: e.geworben.filter((g) => g.auftrag && !g.praemie).length }))
    .sort((a, b) => b.offen - a.offen || b.geworben.length - a.geworben.length);
}

export function praemieVermerken(werber, geworbenId, { datum, betrag, art } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(datum || ''))) throw new Error('Bitte das Datum angeben.');
  if ((werber.empfehlungPraemien || []).some((x) => x.geworbenId === geworbenId)) throw new Error('Für diese Empfehlung ist die Prämie schon vermerkt.');
  const b = rund(Number(String(betrag ?? '').replace(',', '.')));
  if (!(b >= 0)) throw new Error('Bitte den Betrag angeben.');
  return { ...werber, empfehlungPraemien: [...(werber.empfehlungPraemien || []), { geworbenId, datum, betrag: b, art: PRAEMIE_ARTEN.some(([k]) => k === art) ? art : 'gutschrift' }] };
}
