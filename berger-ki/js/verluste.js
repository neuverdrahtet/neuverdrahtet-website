// Gewonnene und verlorene Angebote: Grund beim Ablehnen (Preis, Termin,
// anderer Betrieb …) und Auswertung der Gewinnquote nach Grund,
// Preisbereich, Auftragsart und Anfragequelle. Reine Logik
// (tests/verluste.test.mjs).

import { summen } from './logik.js';
import { auftragsartVon, auftragsartTitel } from './auftragsart.js';

export const VERLUST_GRUENDE = {
  preis: 'Zu teuer',
  mitbewerber: 'Anderer Betrieb beauftragt',
  termin: 'Termin passt nicht',
  verschoben: 'Verschoben / kein Bedarf mehr',
  umfang: 'Umfang passt nicht',
  keineAntwort: 'Keine Rückmeldung',
  sonstiges: 'Sonstiges',
};

export const PREISBEREICHE = [
  { id: 'b1', titel: 'bis 1.000 €', bis: 1000 },
  { id: 'b2', titel: '1.000–5.000 €', bis: 5000 },
  { id: 'b3', titel: '5.000–15.000 €', bis: 15000 },
  { id: 'b4', titel: 'über 15.000 €', bis: Infinity },
];

const txt = (v, n) => String(v ?? '').trim().slice(0, n);
const rund = (n) => Math.round(n * 100) / 100;

/** Grund aus einem freien Text (z. B. Online-Ablehnung des Kunden) schätzen. */
export function grundAusText(t) {
  const s = String(t || '').toLowerCase();
  if (!s.trim()) return '';
  if (/(teuer|preis|günstiger|budget|kosten|zu hoch)/.test(s)) return 'preis';
  if (/(anderen?|andere firma|anderes angebot|konkurrenz|mitbewerber|anderer betrieb|elektriker gefunden|schon vergeben)/.test(s)) return 'mitbewerber';
  if (/(termin|zeitlich|zu spät|wartezeit|dauert)/.test(s)) return 'termin';
  if (/(verschieb|später|nächstes jahr|kein bedarf|erledigt sich|nicht mehr nötig|abgesagt)/.test(s)) return 'verschoben';
  if (/(umfang|zu viel|weniger|nur teil)/.test(s)) return 'umfang';
  return 'sonstiges';
}

/** Ablehnungsgrund aus dem Formular prüfen. */
export function verlustDaten(e = {}, { jetzt = new Date().toISOString(), quelle = 'buero' } = {}) {
  const grund = VERLUST_GRUENDE[e.grund] ? e.grund : 'sonstiges';
  const preis = Number(String(e.preisMitbewerber ?? '').replace(/\./g, '').replace(',', '.'));
  return {
    grund,
    notiz: txt(e.notiz, 500),
    mitbewerber: grund === 'mitbewerber' || grund === 'preis' ? txt(e.mitbewerber, 80) : '',
    preisMitbewerber: (grund === 'mitbewerber' || grund === 'preis') && preis > 0 ? rund(preis) : null,
    am: jetzt,
    quelle,
  };
}

const istAuftrag = (p) => !!(p.angebot && (p.angebot.unterschrift || ['angenommen', 'berechnet', 'bezahlt'].includes(p.status) || p.rechnung || (p.abschlaege || []).length));
const netto = (p) => summen(p.angebot?.positionen || p.ergebnis?.positionen || []).netto;
export const grundVon = (p) => (p?.status === 'abgelehnt' ? (VERLUST_GRUENDE[p.verlust?.grund] ? p.verlust.grund : grundAusText(p.angebotLink?.grund) || 'unbekannt') : '');
export const grundTitel = (id) => VERLUST_GRUENDE[id] || 'Ohne Angabe';

/**
 * Auswertung für ein Jahr (Angebotsdatum). quelleVon(p) → { id, titel } optional.
 * Liefert Summen, Gründe, Quote je Preisbereich, Auftragsart und Quelle sowie
 * genannte Mitbewerber.
 */
export function gewinnAuswertung(projekte = [], { jahr, quelleVon = null } = {}) {
  const angebote = projekte.filter((p) => !p._geloescht && p.angebot && String(p.angebot.datum || '').startsWith(`${jahr}-`));
  const gruppe = () => ({ angebote: 0, gewonnen: 0, verloren: 0, offen: 0, volumen: 0, gewonnenVolumen: 0 });
  const zaehle = (g, p) => {
    const n = netto(p);
    g.angebote += 1; g.volumen = rund(g.volumen + n);
    if (istAuftrag(p)) { g.gewonnen += 1; g.gewonnenVolumen = rund(g.gewonnenVolumen + n); } else if (p.status === 'abgelehnt') g.verloren += 1; else g.offen += 1;
  };
  // Quote nur über entschiedene Angebote (gewonnen + verloren)
  const quote = (g) => (g.gewonnen + g.verloren ? Math.round((g.gewonnen / (g.gewonnen + g.verloren)) * 100) : null);
  const gesamt = gruppe();
  const gruende = new Map();
  const bereiche = new Map(PREISBEREICHE.map((b) => [b.id, { ...b, ...gruppe() }]));
  const arten = new Map();
  const quellen = new Map();
  const mitbewerber = new Map();
  for (const p of angebote) {
    zaehle(gesamt, p);
    const n = netto(p);
    zaehle(bereiche.get(PREISBEREICHE.find((b) => n <= b.bis).id), p);
    const art = auftragsartVon(p);
    if (!arten.has(art)) arten.set(art, { id: art, titel: auftragsartTitel(art), ...gruppe() });
    zaehle(arten.get(art), p);
    if (quelleVon) {
      const q = quelleVon(p);
      if (!quellen.has(q.id)) quellen.set(q.id, { id: q.id, titel: q.titel, ...gruppe() });
      zaehle(quellen.get(q.id), p);
    }
    if (p.status === 'abgelehnt' && !istAuftrag(p)) {
      const g = grundVon(p);
      if (!gruende.has(g)) gruende.set(g, { id: g, titel: grundTitel(g), anzahl: 0, volumen: 0, preisDiff: [] });
      const r = gruende.get(g);
      r.anzahl += 1; r.volumen = rund(r.volumen + n);
      if (p.verlust?.preisMitbewerber > 0 && n > 0) r.preisDiff.push((n - p.verlust.preisMitbewerber) / n);
      if (p.verlust?.mitbewerber) {
        const k = p.verlust.mitbewerber.toLowerCase();
        const m = mitbewerber.get(k) || { name: p.verlust.mitbewerber, anzahl: 0 };
        m.anzahl += 1; mitbewerber.set(k, m);
      }
    }
  }
  const mitQuote = (g) => ({ ...g, quote: quote(g) });
  return {
    jahr,
    gesamt: mitQuote(gesamt),
    gruende: [...gruende.values()].map((g) => ({
      id: g.id, titel: g.titel, anzahl: g.anzahl, volumen: g.volumen,
      // um wie viel % der Mitbewerber günstiger war (Schnitt der genannten Preise)
      preisAbstand: g.preisDiff.length ? Math.round((g.preisDiff.reduce((a, b) => a + b, 0) / g.preisDiff.length) * 100) : null,
    })).sort((a, b) => b.anzahl - a.anzahl || b.volumen - a.volumen),
    ohneGrund: gruende.get('unbekannt')?.anzahl || 0,
    preisbereiche: [...bereiche.values()].filter((b) => b.angebote).map(mitQuote),
    arten: [...arten.values()].map(mitQuote).sort((a, b) => b.angebote - a.angebote),
    quellen: [...quellen.values()].map(mitQuote).sort((a, b) => b.angebote - a.angebote),
    mitbewerber: [...mitbewerber.values()].sort((a, b) => b.anzahl - a.anzahl).slice(0, 10),
  };
}
