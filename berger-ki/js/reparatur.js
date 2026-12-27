// Reparaturannahme (Werkstatt): Gerät des Kunden annehmen mit Fehler,
// Zubehör, Zustand, Kostengrenze und Unterschrift; Status angenommen → in
// Arbeit → fertig → abgeholt; Abholnachricht an den Kunden. Ein Reparatur-
// auftrag ist ein normales Projekt (art 'reparatur', p.reparatur) und wird wie
// jeder Auftrag abgerechnet. Reine Logik (tests/runde14.test.mjs).

export const REP_STATUS = {
  angenommen: { name: 'angenommen', icon: '📥' },
  arbeit: { name: 'in Arbeit', icon: '🛠' },
  rueckfrage: { name: 'Rückfrage beim Kunden', icon: '☎️' },
  fertig: { name: 'fertig – abholbereit', icon: '✅' },
  abgeholt: { name: 'abgeholt', icon: '👋' },
};
export const REP_REIHE = ['angenommen', 'arbeit', 'rueckfrage', 'fertig', 'abgeholt'];
export const REP_HINWEIS = 'Annahmebedingungen (Kostenvoranschlag, Lagergeld, Haftung) gehören in deine AGB bzw. auf den Annahmeschein – keine Rechtsberatung.';
export const REP_LAGER_TAGE = 14; // ab so vielen Tagen „fertig“ ohne Abholung erinnern

const text = (v, n = 200) => String(v ?? '').trim().replace(/[ \t]+/g, ' ').slice(0, n);
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const zahl = (v) => {
  if (v === undefined || v === null || v === '') return 0;
  const n = Number(String(v).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};
const tageZwischen = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
export const istReparatur = (p) => p?.art === 'reparatur' && !!p.reparatur;

/** Nächste Annahme-Nummer: R-2026-001 … */
export function naechsteRepNr(projekte = [], heute) {
  const jahr = String(heute).slice(0, 4);
  const max = projekte.filter(istReparatur).map((p) => /^R-(\d{4})-(\d+)$/.exec(p.reparatur.nr || '')).filter((m) => m && m[1] === jahr).reduce((n, m) => Math.max(n, Number(m[2])), 0);
  return `R-${jahr}-${String(max + 1).padStart(3, '0')}`;
}

/** Annahme prüfen und Reparatur-Projekt bauen. */
export function reparaturAnnahme(e = {}, { id, nr, kundeId, heute, jetzt = new Date().toISOString(), von = '' } = {}) {
  if (!kundeId) throw new Error('Bitte einen Kunden wählen oder anlegen.');
  const geraet = text(e.geraet, 120);
  const fehler = text(e.fehler, 1000);
  if (!geraet) throw new Error('Bitte das Gerät angeben (z. B. „Bohrhammer Hilti TE 30“).');
  if (fehler.length < 3) throw new Error('Bitte den Fehler beschreiben.');
  const kostengrenze = zahl(e.kostengrenze);
  if (Number.isNaN(kostengrenze) || kostengrenze < 0) throw new Error('Kostengrenze bitte als Zahl angeben, z. B. 150.');
  const fertigBis = /^\d{4}-\d{2}-\d{2}$/.test(e.fertigBis || '') ? e.fertigBis : '';
  return {
    id: String(id), kundeId, art: 'reparatur', status: 'angenommen',
    titel: `Reparatur ${geraet}`.slice(0, 120), beschreibung: fehler,
    reparatur: {
      nr: String(nr || ''), geraet, hersteller: text(e.hersteller, 80), seriennr: text(e.seriennr, 60),
      fehler, zubehoer: text(e.zubehoer, 300), zustand: text(e.zustand, 300),
      kostengrenze: cent(kostengrenze), kva: e.kva === true || e.kva === 'on' || e.kva === 'ja',
      fertigBis, status: 'angenommen', angenommenAm: heute, angenommenVon: text(von, 80),
      unterschrift: e.unterschrift || null, verlauf: [{ status: 'angenommen', am: jetzt, von: text(von, 80) }],
    },
    fragen: [], frageIndex: 0, antworten: [], termine: [], mitarbeiterIds: [],
    erstelltAm: jetzt, aktualisiertAm: jetzt,
  };
}

/** Status weitersetzen (mit Verlauf); „abgeholt“ optional mit Unterschrift. */
export function reparaturStatus(p, status, { jetzt = new Date().toISOString(), von = '', notiz = '', unterschrift = null } = {}) {
  if (!istReparatur(p)) throw new Error('Das ist kein Reparaturauftrag.');
  if (!REP_STATUS[status]) throw new Error('Unbekannter Status.');
  const r = p.reparatur;
  const tag = jetzt.slice(0, 10);
  return {
    ...p,
    reparatur: {
      ...r, status,
      ...(status === 'fertig' ? { fertigAm: tag } : {}),
      ...(status === 'abgeholt' ? { abgeholtAm: tag, ...(unterschrift ? { abholUnterschrift: unterschrift } : {}) } : {}),
      verlauf: [...(r.verlauf || []), { status, am: jetzt, von: text(von, 80), ...(notiz ? { notiz: text(notiz, 300) } : {}) }].slice(-40),
    },
  };
}

/** Kosten laut Positionen über der Kostengrenze? (Dann vorher beim Kunden nachfragen.) */
export function ueberKostengrenze(p, netto) {
  const g = p?.reparatur?.kostengrenze || 0;
  return g > 0 && netto > g;
}

/** Abholnachricht an den Kunden (für Mail oder SMS/WhatsApp). */
export function abholNachricht(p, { kunde = null, betrieb = {}, betrag = null } = {}) {
  const r = p.reparatur;
  const anrede = kunde?.nachname ? `Guten Tag ${[kunde.anrede, kunde.nachname].filter(Boolean).join(' ')}` : 'Guten Tag';
  const zeiten = betrieb.oeffnungszeiten ? `\nAbholung: ${betrieb.oeffnungszeiten}` : '';
  const adr = [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const kosten = betrag !== null && betrag > 0 ? ` Die Kosten betragen ${cent(betrag).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € (brutto).` : '';
  const text1 = `${anrede},\n\nIhr Gerät „${r.geraet}“ (Auftrag ${r.nr}) ist fertig und kann abgeholt werden.${kosten}${zeiten}${adr ? `\nAdresse: ${adr}` : ''}\n\nBitte bringen Sie den Annahmeschein mit.\n\nViele Grüße\n${betrieb.firmenname || betrieb.inhaber || ''}`;
  const kurz = `${betrieb.firmenname || 'Ihr Elektrobetrieb'}: Ihr Gerät „${r.geraet}“ (${r.nr}) ist fertig und kann abgeholt werden.${kosten}`;
  return { betreff: `Ihr Gerät ist abholbereit – ${r.nr}`, text: text1, kurz };
}

/** Übersicht der Werkstatt: offen nach Status, überfällige und lange liegende. */
export function reparaturUebersicht(projekte = [], heute) {
  const alle = projekte.filter((p) => !p._geloescht && istReparatur(p));
  const offen = alle.filter((p) => p.reparatur.status !== 'abgeholt');
  const je = Object.fromEntries(REP_REIHE.map((s) => [s, offen.filter((p) => p.reparatur.status === s)]));
  const ueberfaellig = offen.filter((p) => ['angenommen', 'arbeit', 'rueckfrage'].includes(p.reparatur.status) && p.reparatur.fertigBis && p.reparatur.fertigBis < heute);
  const liegen = offen.filter((p) => p.reparatur.status === 'fertig' && p.reparatur.fertigAm && tageZwischen(p.reparatur.fertigAm, heute) >= REP_LAGER_TAGE);
  return { alle, offen, je, ueberfaellig, liegen, abgeholt: alle.filter((p) => p.reparatur.status === 'abgeholt') };
}
