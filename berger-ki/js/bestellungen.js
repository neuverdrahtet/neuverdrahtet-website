// Bestellungen beim Großhandel und Wareneingang (auch Teillieferungen).
// Sammlung „bestellungen“. Reine Logik (tests/bestellungen.test.mjs).

export const BESTELL_STATUS = {
  entwurf: 'Entwurf',
  bestellt: 'bestellt',
  teil: 'teilweise geliefert',
  geliefert: 'geliefert',
  storniert: 'storniert',
};
export const MAX_POSITIONEN = 300;

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const txt = (v, n = 120) => String(v ?? '').trim().slice(0, n);
const rund = (n) => Math.round(n * 1000) / 1000;
const cent = (n) => Math.round(n * 100) / 100;
/** Zahl lesen: „1,5“, „1.000“ (Tausender), „2.5“ */
export function zahl(v) {
  if (typeof v === 'number') return v;
  let s = String(v ?? '').trim().replace(/\s/g, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
  return Number(s.replace(',', '.'));
}

/** Position bereinigen. */
export function bestellPosition(d = {}, { id } = {}) {
  const menge = rund(zahl(d.menge));
  if (!(menge > 0)) throw new Error('Bitte eine Menge größer 0 angeben.');
  const bezeichnung = txt(d.bezeichnung, 200);
  const artikelnummer = txt(d.artikelnummer, 60);
  if (!bezeichnung && !artikelnummer) throw new Error('Bitte Bezeichnung oder Artikelnummer angeben.');
  const ek = d.ek === '' || d.ek === undefined || d.ek === null ? null : cent(zahl(d.ek));
  if (ek !== null && !(ek >= 0)) throw new Error('Einkaufspreis ungültig.');
  return {
    id: String(d.id || id || ''), artikelnummer, bezeichnung, einheit: txt(d.einheit, 12) || 'Stk.', menge,
    geliefert: rund(Math.max(0, zahl(d.geliefert) || 0)), ek,
    posId: txt(d.posId, 60), lagerId: txt(d.lagerId, 60),
    // Materialauszug: aus welchen Projektpositionen die Menge stammt
    ...(Array.isArray(d.quellen) && d.quellen.length ? { quellen: d.quellen.slice(0, 50).map((q) => ({ projektId: txt(q.projektId, 60), posId: txt(q.posId, 60) })) } : {}),
  };
}

/** Neue Bestellung (Entwurf). */
export function neueBestellung({ id, nummer = '', lieferant = '', lieferantId = '', projektId = '', kommission = '', liefertermin = '', notiz = '', positionen = [], quelle = '', jetzt = new Date().toISOString(), uidFn = null }) {
  const l = txt(lieferant, 80);
  if (!l) throw new Error('Bitte den Lieferanten angeben.');
  if (liefertermin && !DATUM.test(liefertermin)) throw new Error('Liefertermin bitte als Datum.');
  if (positionen.length > MAX_POSITIONEN) throw new Error(`Höchstens ${MAX_POSITIONEN} Positionen.`);
  return {
    id: String(id), nummer: txt(nummer, 30), status: 'entwurf', lieferant: l, lieferantId: txt(lieferantId, 60), projektId: txt(projektId, 60),
    kommission: txt(kommission, 120), liefertermin: liefertermin || '', notiz: txt(notiz, 1000), quelle: txt(quelle, 30),
    positionen: positionen.map((p, i) => bestellPosition(p, { id: uidFn ? uidFn() : `p${i + 1}` })), lieferungen: [],
    erstelltAm: jetzt, bestelltAm: '',
  };
}

/** Nächste Nummer B-JJJJ-001 aus den vorhandenen Bestellungen. */
export function naechsteBestellNummer(bestellungen = [], heute) {
  const jahr = heute.slice(0, 4);
  const max = bestellungen.reduce((m, b) => {
    const t = String(b.nummer || '').match(new RegExp(`^B-${jahr}-(\\d+)$`));
    return t ? Math.max(m, Number(t[1])) : m;
  }, 0);
  return `B-${jahr}-${String(max + 1).padStart(3, '0')}`;
}

/** Positionen aus der Materialliste eines Projekts für einen Lieferanten. */
export function positionenAusMaterial(material = [], { lieferantId = '', nurIds = null } = {}) {
  return material
    .filter((p) => (p.art || 'material') === 'material' && !p.variante)
    .filter((p) => !nurIds || nurIds.has(p.id))
    .filter((p) => (lieferantId ? p.lieferantId === lieferantId : !p.lieferantId))
    .filter((p) => Number(p.menge) > 0)
    .map((p) => ({ artikelnummer: p.artikelnummer || '', bezeichnung: p.bezeichnung || '', einheit: p.einheit || 'Stk.', menge: Number(p.menge), ek: Number(p.ek) > 0 ? Number(p.ek) : null, posId: p.id || '' }));
}

/**
 * Lagerartikel unter Mindestbestand → Positionen (auf Mindestbestand × 2 auffüllen),
 * gruppiert nach Lieferant. Artikel mit offener Bestellung (Entwurf, bestellt,
 * teilweise geliefert) fehlen, damit nichts doppelt bestellt wird.
 */
export function nachbestellVorschlag(inventar = [], { bestellungen = [] } = {}) {
  const unterwegs = new Set();
  for (const b of bestellungen) {
    if (b._geloescht || !['entwurf', 'bestellt', 'teil'].includes(bestellStatus(b))) continue;
    for (const p of b.positionen || []) if (p.lagerId && offeneMenge(p) > 0) unterwegs.add(p.lagerId);
  }
  const gruppen = new Map();
  for (const a of inventar) {
    if (a.art !== 'lager' || a._geloescht || a.ausgemustert || unterwegs.has(a.id)) continue;
    const min = Number(a.mindestbestand);
    if (!(min > 0) || (Number(a.bestand) || 0) > min) continue;
    const menge = rund(Math.max(min * 2 - (Number(a.bestand) || 0), 1));
    const key = String(a.lieferant || '').trim() || 'Ohne Lieferant';
    if (!gruppen.has(key)) gruppen.set(key, { lieferant: key, positionen: [] });
    gruppen.get(key).positionen.push({ artikelnummer: a.artikelnummer || '', bezeichnung: a.name, einheit: a.einheit || 'Stk.', menge, ek: Number(a.ek) > 0 ? Number(a.ek) : null, lagerId: a.id });
  }
  return [...gruppen.values()].sort((a, b) => a.lieferant.localeCompare(b.lieferant, 'de'));
}

export function offeneMenge(pos) {
  return rund(Math.max(0, pos.menge - (pos.geliefert || 0)));
}

/** Status aus Lieferungen (außer Entwurf/storniert). */
export function bestellStatus(b) {
  if (b.status === 'entwurf' || b.status === 'storniert') return b.status;
  const pos = b.positionen || [];
  const alle = pos.length && pos.every((p) => offeneMenge(p) === 0);
  const etwas = pos.some((p) => (p.geliefert || 0) > 0);
  return alle ? 'geliefert' : etwas ? 'teil' : 'bestellt';
}

export function bestellSumme(b) {
  const pos = b.positionen || [];
  const mitPreis = pos.filter((p) => p.ek !== null && p.ek !== undefined);
  return { netto: cent(mitPreis.reduce((s, p) => s + p.ek * p.menge, 0)), vollstaendig: mitPreis.length === pos.length && pos.length > 0 };
}

/** Als bestellt markieren. */
export function alsBestellt(b, { datum, nummer = '' }) {
  if (b.status !== 'entwurf') throw new Error('Die Bestellung ist schon bestellt.');
  if (!(b.positionen || []).length) throw new Error('Die Bestellung hat keine Positionen.');
  if (!DATUM.test(datum || '')) throw new Error('Datum fehlt.');
  return { ...b, status: 'bestellt', bestelltAm: datum, nummer: b.nummer || nummer };
}

export function stornieren(b) {
  if ((b.lieferungen || []).length) throw new Error('Es wurde schon Ware geliefert – Storno nicht möglich. Rest bitte als „erledigt“ abschließen.');
  return { ...b, status: 'storniert' };
}

/** Rest nicht mehr erwartet: Mengen auf das Gelieferte kürzen. */
export function restAbschliessen(b) {
  if (!['bestellt', 'teil'].includes(bestellStatus(b))) throw new Error('Nur offene Bestellungen lassen sich abschließen.');
  const neu = { ...b, positionen: b.positionen.map((p) => ({ ...p, menge: p.geliefert || 0, ...(offeneMenge(p) > 0 ? { gekuerzt: rund(p.menge - (p.geliefert || 0)) } : {}) })).filter((p) => p.menge > 0) };
  neu.status = neu.positionen.length ? bestellStatus(neu) : 'storniert';
  return neu;
}

/**
 * Wareneingang buchen. mengen: { posId: Menge }. Liefert { bestellung, zugaenge }
 * zugaenge: [{ lagerId, menge, pos }] für die Lagerbuchung; fertigePosIds:
 * Projekt-Positionen, die jetzt komplett da sind (Materialliste abhaken).
 */
export function wareneingang(b, { id, datum, lieferschein = '', mengen = {}, von = '' }) {
  if (!['bestellt', 'teil'].includes(bestellStatus(b))) throw new Error(b.status === 'entwurf' ? 'Erst bestellen, dann Wareneingang buchen.' : 'Diese Bestellung ist abgeschlossen.');
  if (!DATUM.test(datum || '')) throw new Error('Bitte das Lieferdatum angeben.');
  const zeilen = [];
  const positionen = b.positionen.map((p) => {
    const m = rund(zahl(mengen[p.id] ?? 0) || 0);
    if (m < 0) throw new Error('Negative Mengen sind nicht möglich.');
    if (!m) return p;
    zeilen.push({ posId: p.id, menge: m, ueber: m > offeneMenge(p) + 1e-9 });
    return { ...p, geliefert: rund((p.geliefert || 0) + m) };
  });
  if (!zeilen.length) throw new Error('Bitte mindestens eine gelieferte Menge eintragen.');
  const lieferung = { id: String(id), datum, lieferschein: txt(lieferschein, 60), zeilen: zeilen.map(({ posId, menge }) => ({ posId, menge })), von: txt(von, 60) };
  const neu = { ...b, positionen, lieferungen: [...(b.lieferungen || []), lieferung] };
  neu.status = bestellStatus(neu);
  const zugaenge = zeilen.map((z) => ({ ...z, pos: positionen.find((p) => p.id === z.posId) })).filter((z) => z.pos.lagerId).map((z) => ({ lagerId: z.pos.lagerId, menge: z.menge, pos: z.pos }));
  const fertigePosIds = positionen.filter((p) => p.posId && offeneMenge(p) === 0 && zeilen.some((z) => z.posId === p.id)).map((p) => p.posId);
  return { bestellung: neu, zugaenge, fertigePosIds, ueberlieferung: zeilen.filter((z) => z.ueber).map((z) => z.posId) };
}

/** Liste mit Status und Verzug; offene zuerst. */
export function bestellUebersicht(bestellungen = [], heute, { nurOffen = false } = {}) {
  const rang = { entwurf: 0, bestellt: 1, teil: 1, geliefert: 2, storniert: 3 };
  return bestellungen.filter((b) => !b._geloescht)
    .map((b) => {
      const status = bestellStatus(b);
      const offen = ['bestellt', 'teil'].includes(status);
      return { b, status, offen, verzug: offen && b.liefertermin && b.liefertermin < heute };
    })
    .filter((x) => !nurOffen || x.offen || x.status === 'entwurf')
    .sort((x, y) => rang[x.status] - rang[y.status] || (y.verzug - x.verzug) || String(y.b.bestelltAm || y.b.erstelltAm).localeCompare(String(x.b.bestelltAm || x.b.erstelltAm)));
}

const menge = (n) => String(rund(n)).replace('.', ',');

/** Text für E-Mail an den Lieferanten. */
export function bestellMail(b, { betrieb = {}, projektName = '' } = {}) {
  const zeilen = b.positionen.map((p) => `${menge(p.menge)} ${p.einheit}  ${p.artikelnummer ? `Art.-Nr. ${p.artikelnummer}  ` : ''}${p.bezeichnung}`.replace(/\s{3,}/g, '  ').trim());
  return {
    betreff: `Bestellung ${b.nummer}${betrieb.firmenname ? ` – ${betrieb.firmenname}` : ''}`,
    text: [
      'Guten Tag,', '', 'hiermit bestellen wir:', '', ...zeilen, '',
      b.kommission ? `Kommission: ${b.kommission}` : '', projektName ? `Projekt: ${projektName}` : '',
      b.liefertermin ? `Gewünschter Liefertermin: ${b.liefertermin.split('-').reverse().join('.')}` : '',
      b.notiz ? `Hinweis: ${b.notiz}` : '', '',
      'Bitte bestätigen Sie die Bestellung kurz mit Liefertermin.', '', 'Mit freundlichen Grüßen',
      betrieb.inhaber || betrieb.firmenname || '', betrieb.inhaber && betrieb.firmenname ? betrieb.firmenname : '', betrieb.telefon || '',
    ].filter((z, i, a) => z !== '' || (a[i - 1] !== '' && i > 0)).join('\n').trim(),
  };
}
