// Preisanfrage an mehrere Großhändler: Material eines Angebots als Anfrage
// per Mail an 2–3 Lieferanten, Antwortpreise je Position erfassen, Vergleich
// mit bestem Preis je Position und je Lieferant, günstigste Preise ins Angebot
// übernehmen. Gespeichert am Projekt (p.preisanfragen). Reine Logik
// (tests/runde16.test.mjs).

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const zahl = (v) => {
  if (typeof v === 'number') return v;
  const t = String(v ?? '').trim().replace(/\s|€/g, '');
  if (!t) return NaN;
  return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
};
const menge = (n) => String(Math.round((Number(n) || 0) * 1000) / 1000).replace('.', ',');
const datumDe = (d) => (d ? String(d).split('-').reverse().join('.') : '');
export const posKey = (pos, i) => String(pos.id || `i${i}`);

/** Materialpositionen eines Angebots, die angefragt werden können. */
export function anfragePositionen(positionen = []) {
  return positionen.map((p, i) => ({ p, key: posKey(p, i) }))
    .filter(({ p }) => (p.art || 'material') === 'material' && !p.variante && Number(p.menge) > 0 && String(p.bezeichnung || '').trim())
    .map(({ p, key }) => ({ posId: key, artikelnummer: String(p.artikelnummer || '').slice(0, 40), bezeichnung: String(p.bezeichnung || '').slice(0, 200), menge: Number(p.menge), einheit: p.einheit || 'Stk.', ek: Number(p.ek) > 0 ? cent(p.ek) : null }));
}

/** Neue Preisanfrage. lieferanten: [{ id, name, email }] (2–5), posIds: Set oder Array (leer = alle). */
export function preisanfrageNeu({ id, positionen = [], lieferanten = [], posIds = null, datum, frist = '', notiz = '' }) {
  const wahl = posIds ? new Set(posIds) : null;
  const pos = anfragePositionen(positionen).filter((x) => !wahl || !wahl.size || wahl.has(x.posId));
  if (!pos.length) throw new Error('Keine Materialpositionen zum Anfragen.');
  const lief = (lieferanten || []).filter((l) => l && l.id && l.name);
  if (lief.length < 2) throw new Error('Bitte mindestens zwei Lieferanten wählen.');
  if (lief.length > 5) throw new Error('Höchstens fünf Lieferanten auf einmal.');
  return {
    id, datum, frist, notiz: String(notiz || '').slice(0, 300), status: 'offen',
    positionen: pos,
    lieferanten: lief.map((l) => ({ id: l.id, name: String(l.name).slice(0, 120), email: String(l.email || '').slice(0, 120), gesendetAm: '', antwortAm: '', preise: {}, notiz: '' })),
  };
}

/** Anfrage-Mail an einen Lieferanten. */
export function preisanfrageMail(a, lieferantId, { betrieb = {}, projektName = '', kommission = '' } = {}) {
  const l = a.lieferanten.find((x) => x.id === lieferantId);
  const zeilen = a.positionen.map((p, i) => `${String(i + 1).padStart(2, '0')}. ${menge(p.menge)} ${p.einheit}  ${p.artikelnummer ? `Art.-Nr. ${p.artikelnummer}  ` : ''}${p.bezeichnung}`);
  return {
    an: l?.email || '',
    betreff: `Preisanfrage${kommission ? ` ${kommission}` : ''}${betrieb.firmenname ? ` – ${betrieb.firmenname}` : ''}`,
    text: [
      'Guten Tag,', '',
      'bitte senden Sie uns Ihr bestes Angebot (Nettopreis je Einheit, Lieferzeit) für folgendes Material:', '',
      ...zeilen, '',
      projektName ? `Bauvorhaben: ${projektName}` : '',
      kommission ? `Kommission: ${kommission}` : '',
      a.frist ? `Bitte antworten Sie bis zum ${datumDe(a.frist)}.` : '',
      a.notiz ? `Hinweis: ${a.notiz}` : '', '',
      'Gleichwertige Alternativen sind willkommen – bitte als solche kennzeichnen.', '',
      'Mit freundlichen Grüßen',
      betrieb.inhaber || betrieb.firmenname || '', betrieb.inhaber && betrieb.firmenname ? betrieb.firmenname : '', betrieb.telefon || '',
    ].filter((z, i, arr) => z !== '' || (i > 0 && arr[i - 1] !== '')).join('\n').trim(),
  };
}

/** Als gesendet vermerken. */
export function alsGesendet(a, lieferantId, datum) {
  return { ...a, lieferanten: a.lieferanten.map((l) => (l.id === lieferantId ? { ...l, gesendetAm: datum } : l)) };
}

/** Antwortpreise eines Lieferanten erfassen: preise { posId: '12,50' }. Leere Felder = nicht angeboten. */
export function antwortErfassen(a, lieferantId, preise = {}, { datum, notiz = '' } = {}) {
  const sauber = {};
  for (const p of a.positionen) {
    const v = zahl(preise[p.posId]);
    if (Number.isNaN(v) || String(preise[p.posId] ?? '').trim() === '') continue;
    if (v < 0 || v > 1e6) throw new Error(`Preis für „${p.bezeichnung}“ bitte als Zahl angeben.`);
    sauber[p.posId] = cent(v);
  }
  const lieferanten = a.lieferanten.map((l) => (l.id === lieferantId ? { ...l, preise: sauber, antwortAm: Object.keys(sauber).length ? datum : '', notiz: String(notiz || '').slice(0, 300) } : l));
  const alle = lieferanten.every((l) => l.antwortAm);
  return { ...a, lieferanten, status: a.status === 'uebernommen' ? a.status : alle ? 'vollstaendig' : lieferanten.some((l) => l.antwortAm) ? 'teilweise' : 'offen' };
}

/**
 * Vergleich: { zeilen: [{ pos, preise: { liefId: preis }, bester: { id, preis } | null, ersparnis }],
 *   lieferanten: [{ id, name, summe, vollstaendig, fehlt }], bestMix, bestEinzeln: { id, summe } | null, bisher, ersparnis }
 */
export function preisanfrageVergleich(a) {
  const zeilen = a.positionen.map((pos) => {
    const preise = {};
    for (const l of a.lieferanten) if (l.preise?.[pos.posId] != null) preise[l.id] = l.preise[pos.posId];
    const best = Object.entries(preise).sort((x, y) => x[1] - y[1])[0];
    const bester = best ? { id: best[0], preis: best[1] } : null;
    const ersparnis = bester && pos.ek ? cent((pos.ek - bester.preis) * pos.menge) : 0;
    return { pos, preise, bester, ersparnis };
  });
  const lieferanten = a.lieferanten.map((l) => {
    let summe = 0, fehlt = 0;
    for (const z of zeilen) { if (z.preise[l.id] != null) summe += z.preise[l.id] * z.pos.menge; else fehlt++; }
    return { id: l.id, name: l.name, summe: cent(summe), vollstaendig: !!l.antwortAm && fehlt === 0, fehlt, geantwortet: !!l.antwortAm };
  });
  const bestMix = cent(zeilen.reduce((s, z) => s + (z.bester ? z.bester.preis * z.pos.menge : 0), 0));
  const komplett = lieferanten.filter((l) => l.vollstaendig).sort((x, y) => x.summe - y.summe);
  const bisher = cent(zeilen.reduce((s, z) => s + (z.pos.ek && z.bester ? z.pos.ek * z.pos.menge : 0), 0));
  return {
    zeilen, lieferanten, bestMix,
    bestEinzeln: komplett[0] ? { id: komplett[0].id, summe: komplett[0].summe } : null,
    bisher,
    ersparnis: cent(zeilen.reduce((s, z) => s + z.ersparnis, 0)),
    mitPreis: zeilen.filter((z) => z.bester).length,
  };
}

/**
 * Preise in die Angebotspositionen übernehmen.
 * wahl: 'mix' (je Position der günstigste) oder eine Lieferanten-ID (alles von einem).
 * mitAufschlag: Verkaufspreis mit dem bisherigen Aufschlag (VK/EK) mitziehen.
 * → { positionen, geaendert }
 */
export function preiseUebernehmen(positionen = [], a, { wahl = 'mix', mitAufschlag = false } = {}) {
  const v = preisanfrageVergleich(a);
  const nachKey = new Map(v.zeilen.map((z) => [z.pos.posId, z]));
  const name = Object.fromEntries(a.lieferanten.map((l) => [l.id, l.name]));
  let geaendert = 0;
  const neu = positionen.map((p, i) => {
    const z = nachKey.get(posKey(p, i));
    if (!z) return p;
    const treffer = wahl === 'mix' ? z.bester : z.preise[wahl] != null ? { id: wahl, preis: z.preise[wahl] } : null;
    if (!treffer) return p;
    const altEk = Number(p.ek) || 0;
    const aufschlag = altEk > 0 && Number(p.einzelpreis) > 0 ? Number(p.einzelpreis) / altEk : 0;
    geaendert++;
    return {
      ...p, ek: treffer.preis, lieferantId: treffer.id, lieferant: name[treffer.id] || p.lieferant || '',
      ...(mitAufschlag && aufschlag ? { einzelpreis: cent(treffer.preis * aufschlag) } : {}),
    };
  });
  return { positionen: neu, geaendert };
}

export const ANFRAGE_STATUS = { offen: 'angefragt', teilweise: 'teilweise beantwortet', vollstaendig: 'alle Antworten da', uebernommen: 'übernommen' };
