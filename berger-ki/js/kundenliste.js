// Kundenliste: Kennzahlen je Kunde, Filter mit Zählern, Sortierung, CSV.

import { offenePosten, belegBetraege } from './logik.js';

export const KL_FILTER = [
  ['alle', 'Alle'], ['privat', 'Privat'], ['firma', 'Firmen'], ['offen', 'Offene Posten'], ['laufend', 'Laufende Aufträge'], ['inaktiv', 'Seit 2 Jahren ohne Auftrag'],
];
export const KL_SORT = [['name', 'Name'], ['umsatz', 'Umsatz'], ['offen', 'Offen'], ['letzter', 'Letzter Auftrag']];

const r2 = (n) => Math.round(n * 100) / 100;
const minusJahre = (d, n) => `${Number(d.slice(0, 4)) - n}${d.slice(4)}`;

/** Kennzahlen je Kunde. name: Funktion für den Anzeigenamen. */
export function kundenZeilen(kunden = [], projekte = [], { heute, name = (k) => k.firma || `${k.vorname || ''} ${k.nachname || ''}`.trim() } = {}) {
  const proK = new Map();
  for (const p of projekte) {
    if (p._geloescht || !p.kundeId) continue;
    if (!proK.has(p.kundeId)) proK.set(p.kundeId, []);
    proK.get(p.kundeId).push(p);
  }
  return kunden.filter((k) => !k._geloescht).map((k) => {
    const ps = proK.get(k.id) || [];
    const op = offenePosten(ps, heute);
    const offen = r2(op.reduce((n, o) => n + Math.max(0, o.betrag || 0), 0));
    const umsatz = r2(ps.filter((p) => p.rechnung && !p.rechnung.storno).reduce((n, p) => n + (belegBetraege(p.rechnung).netto || 0), 0));
    const auftraege = ps.filter((p) => p.status === 'angenommen' || p.status === 'berechnet' || p.status === 'bezahlt').length;
    const laufend = ps.filter((p) => p.status === 'angenommen' && !p.rechnung).length;
    const letzter = ps.map((p) => String(p.rechnung?.datum || p.angebot?.datum || p.erstelltAm || '').slice(0, 10)).filter(Boolean).sort().at(-1) || '';
    const n = name(k);
    return {
      kunde: k, id: k.id, name: n, ort: [k.plz, k.ort].filter(Boolean).join(' '), strasse: k.strasse || '', telefon: k.telefon || '', email: k.email || '',
      firma: !!k.firma, auftraege, laufend, umsatz, offen, ueberfaellig: op.some((o) => o.ueberfaellig > 0), letzter,
      inaktiv: !!letzter && letzter < minusJahre(heute, 2), suchtext: [n, k.strasse, k.plz, k.ort, k.telefon, k.email, k.kundennummer].filter(Boolean).join(' ').toLowerCase(),
    };
  });
}

export function filterZaehler(zeilen) {
  return Object.fromEntries(KL_FILTER.map(([id]) => [id, zeilen.filter((z) => passt(z, id)).length]));
}
function passt(z, filter) {
  if (filter === 'privat') return !z.firma;
  if (filter === 'firma') return z.firma;
  if (filter === 'offen') return z.offen > 0;
  if (filter === 'laufend') return z.laufend > 0;
  if (filter === 'inaktiv') return z.inaktiv;
  return true;
}

export function kundenFiltern(zeilen, { q = '', filter = 'alle', sort = 'name' } = {}) {
  const teile = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  const l = zeilen.filter((z) => passt(z, filter) && teile.every((t) => z.suchtext.includes(t)));
  const cmp = {
    name: (a, b) => a.name.localeCompare(b.name, 'de'),
    umsatz: (a, b) => b.umsatz - a.umsatz || a.name.localeCompare(b.name, 'de'),
    offen: (a, b) => b.offen - a.offen || a.name.localeCompare(b.name, 'de'),
    letzter: (a, b) => String(b.letzter).localeCompare(String(a.letzter)) || a.name.localeCompare(b.name, 'de'),
  }[sort] || ((a, b) => a.name.localeCompare(b.name, 'de'));
  return l.sort(cmp);
}

export function kundenCsv(zeilen) {
  const f = (v) => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const de = (n) => r2(n).toFixed(2).replace('.', ',');
  const kopf = ['Kundennummer', 'Name', 'Art', 'Straße', 'PLZ Ort', 'Telefon', 'E-Mail', 'Aufträge', 'Umsatz netto', 'Offen', 'Letzter Auftrag'];
  const rows = zeilen.map((z) => [z.kunde.kundennummer || '', z.name, z.firma ? 'Firma' : 'Privat', z.strasse, z.ort, z.telefon, z.email, z.auftraege, de(z.umsatz), de(z.offen), z.letzter ? z.letzter.split('-').reverse().join('.') : '']);
  return `\ufeff${[kopf, ...rows].map((r) => r.map(f).join(';')).join('\r\n')}\r\n`;
}
