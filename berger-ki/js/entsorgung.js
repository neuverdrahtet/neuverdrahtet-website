// Entsorgung & Schrott je Auftrag: Mengen, Entsorgungskosten (Nachkalkulation),
// Schrotterlös (Kasse) und Nachweise (Fotos in der Akte). Mitarbeiter melden
// "Schrott abgegeben" aus der App (Meldung art 'notiz', daten.entsorgung).

export const ENTSORGUNG_ARTEN = [
  ['kupfer', 'Kupfer / Altkabel', '🟠'],
  ['metall', 'Mischschrott / Metall', '⚙️'],
  ['elektro', 'Elektroaltgeräte', '🔌'],
  ['leuchtmittel', 'Leuchtmittel / Leuchtstoffröhren', '💡'],
  ['batterien', 'Batterien / Akkus', '🔋'],
  ['bauschutt', 'Bauschutt / Baumischabfall', '🧱'],
  ['verpackung', 'Verpackung / Kartonage', '📦'],
  ['sonstiges', 'Sonstiges', '♻️'],
];
export const ENTSORGUNG_NAME = Object.fromEntries(ENTSORGUNG_ARTEN.map(([k, t]) => [k, t]));
export const ENTSORGUNG_ICON = Object.fromEntries(ENTSORGUNG_ARTEN.map(([k, , i]) => [k, i]));
export const ENTSORGUNG_EINHEITEN = ['kg', 't', 'm³', 'Stk.', 'Sack'];
export const ENTSORGUNG_PRAEFIX = '♻️ Entsorgung:';
export const ENTSORGUNG_HINWEIS = 'Elektroaltgeräte, Leuchtmittel und Batterien nur über zugelassene Entsorger oder Rücknahmestellen abgeben, Nachweise (Wiege-/Übernahmescheine) aufbewahren. Keine Rechtsberatung.';
export const SCHROTT_STEUER_HINWEIS = 'Beim Verkauf von Metallschrott an Unternehmer schuldet oft der Käufer die Umsatzsteuer (§ 13b UStG, Reverse Charge) – dann 0 % buchen. Keine Steuerberatung.';

const text = (v, n = 200) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const zahl = (v) => {
  if (v === undefined || v === null || v === '') return 0;
  const n = Number(String(v).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};
const rund = (n, s = 100) => Math.round(n * s) / s;
const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

/** Prüft eine Entsorgung (Büro oder Mitarbeiter). */
export function entsorgungAusEingabe(e = {}, { heute } = {}) {
  const art = ENTSORGUNG_NAME[e.art] ? e.art : 'sonstiges';
  const menge = zahl(e.menge);
  const kosten = zahl(e.kosten);
  const erloes = zahl(e.erloes);
  if (![menge, kosten, erloes].every(Number.isFinite) || menge < 0 || kosten < 0 || erloes < 0) throw new Error('Bitte Menge und Beträge als Zahl angeben.');
  if (!(menge > 0)) throw new Error('Bitte die Menge angeben.');
  if (menge > 100000 || kosten > 100000 || erloes > 100000) throw new Error('Der Wert ist unrealistisch hoch.');
  const einheit = ENTSORGUNG_EINHEITEN.includes(e.einheit) ? e.einheit : 'kg';
  const datum = istDatum(e.datum) && (!heute || e.datum <= heute) ? e.datum : heute;
  const fotos = (e.fotos || []).filter((f) => f?.url).slice(0, 3).map((f) => ({ url: String(f.url), pfad: String(f.pfad || '') }));
  return { art, menge: rund(menge, 1000), einheit, kosten: rund(kosten), erloes: rund(erloes), datum, entsorger: text(e.entsorger, 80), nachweisNr: text(e.nachweisNr, 60), notiz: text(e.notiz, 300), fotos };
}

export const entsorgungText = (x) => `${ENTSORGUNG_PRAEFIX} ${String(x.menge).replace('.', ',')} ${x.einheit} ${ENTSORGUNG_NAME[x.art]}${x.entsorger ? ` → ${x.entsorger}` : ''}`;

/** Eintrag fürs Projekt (aus Meldung oder Büro). */
export function entsorgungEintrag(x, { id, von = '', quelle = 'buero', am = '' } = {}) {
  return { id: String(id), ...x, von: text(von, 80), quelle, am: am || x.datum };
}

/** Meldung aus der Mitarbeiter-App ins Projekt übernehmen (doppelt = nichts). */
export function entsorgungUebernehmen(p, m) {
  const x = m?.daten?.entsorgung;
  if (!x || (p.entsorgung || []).some((e) => e.id === m.id)) return p;
  return { ...p, entsorgung: [...(p.entsorgung || []), entsorgungEintrag(x, { id: m.id, von: m.name || '', quelle: 'team', am: String(m.am).slice(0, 10) })].slice(-200) };
}

/** Kosten-Eintrag für die Nachkalkulation (id entsorgung-<id>). */
export function entsorgungEinkauf(x) {
  if (!(x.kosten > 0)) return null;
  return { id: `entsorgung-${x.id}`, datum: x.datum, art: 'sonstiges', lieferant: x.entsorger || 'Entsorgung', text: `Entsorgung ${ENTSORGUNG_NAME[x.art]} (${String(x.menge).replace('.', ',')} ${x.einheit})`, betrag: x.kosten };
}

/** Kassenbuchung für einen bar erhaltenen Schrotterlös. */
export function schrottKasse(x, { steuersatz = 0, projekt = '' } = {}) {
  if (!(x.erloes > 0)) throw new Error('Kein Erlös eingetragen.');
  return { art: 'einnahme', datum: x.datum, betrag: x.erloes, steuersatz: [0, 7, 19].includes(Number(steuersatz)) ? Number(steuersatz) : 0, text: `Schrotterlös ${ENTSORGUNG_NAME[x.art]} ${String(x.menge).replace('.', ',')} ${x.einheit}${projekt ? ` (${projekt})` : ''}`.slice(0, 200), belegNr: x.nachweisNr || '' };
}

/** Summen eines Projekts. */
export function projektEntsorgung(p) {
  const liste = p?.entsorgung || [];
  return { anzahl: liste.length, kosten: rund(liste.reduce((n, x) => n + (x.kosten || 0), 0)), erloes: rund(liste.reduce((n, x) => n + (x.erloes || 0), 0)), offeneErloese: liste.filter((x) => x.erloes > 0 && !x.kasseId && !x.erloesGebucht).length };
}

/** Jahresübersicht über alle Projekte (Mengen je Art und Einheit). */
export function entsorgungJahr(projekte = [], jahr) {
  const eintraege = projekte.filter((p) => !p._geloescht).flatMap((p) => (p.entsorgung || []).filter((x) => !jahr || String(x.datum).startsWith(String(jahr))).map((x) => ({ x, p })))
    .sort((a, b) => String(b.x.datum).localeCompare(String(a.x.datum)));
  const mengen = {};
  for (const { x } of eintraege) {
    const k = `${x.art}|${x.einheit}`;
    mengen[k] = rund((mengen[k] || 0) + x.menge, 1000);
  }
  return {
    eintraege,
    mengen: Object.entries(mengen).map(([k, menge]) => { const [art, einheit] = k.split('|'); return { art, einheit, menge }; }).sort((a, b) => a.art.localeCompare(b.art)),
    kosten: rund(eintraege.reduce((n, { x }) => n + (x.kosten || 0), 0)),
    erloes: rund(eintraege.reduce((n, { x }) => n + (x.erloes || 0), 0)),
    ohneNachweis: eintraege.filter(({ x }) => ['elektro', 'leuchtmittel', 'batterien'].includes(x.art) && !x.nachweisNr && !(x.fotos || []).length).length,
  };
}

/** CSV der Jahresübersicht (Semikolon, deutsches Zahlenformat). */
export function entsorgungCsv(eintraege = [], titelVon = () => '') {
  const z = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const n = (v) => String(v ?? 0).replace('.', ',');
  return ['Datum;Auftrag;Art;Menge;Einheit;Entsorger;Nachweis-Nr.;Kosten;Erlös', ...eintraege.map(({ x, p }) => [x.datum, z(titelVon(p)), z(ENTSORGUNG_NAME[x.art]), n(x.menge), x.einheit, z(x.entsorger), z(x.nachweisNr), n(x.kosten), n(x.erloes)].join(';'))].join('\n');
}
