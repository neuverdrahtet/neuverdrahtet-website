// Schwerbehinderung & Gleichstellung: Zusatzurlaub, Kündigungsschutz,
// Beschäftigungsquote, Anzeige bis 31.03., geschätzte Ausgleichsabgabe.
// Nur in der Mitarbeiterakte im Büro (m.schwerbehinderung).

export const SB_HINWEIS = 'Nach dem SGB IX (Stand 2026): Schwerbehinderte (GdB ab 50) haben 5 Arbeitstage Zusatzurlaub bei einer 5-Tage-Woche (anteilig bei weniger Tagen; im Jahr des Beginns 1/12 je vollem Monat); Gleichgestellte haben keinen Zusatzurlaub. Kündigung nur mit vorheriger Zustimmung des Integrations-/Inklusionsamts (nach 6 Monaten Beschäftigung), Schwerbehindertenvertretung beteiligen, falls vorhanden. Betriebe mit jahresdurchschnittlich mindestens 20 Arbeitsplätzen müssen 5 % mit schwerbehinderten Menschen besetzen (20–39: 1 Platz, 40–59: 2 Plätze) und bis zum 31.03. für das Vorjahr die Anzeige an die Agentur für Arbeit machen (IW-Elan) und die Ausgleichsabgabe ans Inklusionsamt zahlen. Ab 60 Arbeitsplätzen je Monat und unbesetztem Platz 155 € (Quote 3 bis unter 5 %), 275 € (2 bis unter 3 %), 405 € (unter 2 %), 815 € (0 %); für kleinere Betriebe gelten Sonderbeträge – bitte im aktuellen Merkblatt prüfen. Ein Verzeichnis der schwerbehinderten Beschäftigten muss jeder Betrieb führen. Keine Rechtsberatung.';

export const SB_ARTEN = {
  schwerbehindert: 'Schwerbehindert (GdB ab 50)',
  gleichgestellt: 'Gleichgestellt (GdB 30 oder 40)',
};
export const SB_STAFFEL = [
  { ab: 3, betrag: 155 }, { ab: 2, betrag: 275 }, { ab: 0.0001, betrag: 405 }, { ab: 0, betrag: 815 },
];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const iso = (v) => (ISO.test(String(v || '')) ? String(v) : '');
const tageZw = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const zahl = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const monatEnde = (j, m) => `${j}-${String(m).padStart(2, '0')}-${String(new Date(Date.UTC(j, m, 0)).getUTCDate()).padStart(2, '0')}`;
const monatStart = (j, m) => `${j}-${String(m).padStart(2, '0')}-01`;
const istAzubi = (m) => !!m?.azubi?.aktiv || m?.vertragsart === 'ausbildung';

export function sbAusEingabe(d = {}) {
  const art = SB_ARTEN[d.art] ? d.art : 'schwerbehindert';
  const gdb = Math.round(zahl(d.gdb));
  if (!(gdb >= 20 && gdb <= 100 && gdb % 10 === 0)) throw new Error('Grad der Behinderung: 20 bis 100 in Zehnerschritten.');
  if (art === 'schwerbehindert' && gdb < 50) throw new Error('Schwerbehindert heißt GdB ab 50 – sonst „Gleichgestellt“ wählen.');
  if (art === 'gleichgestellt' && (gdb < 30 || gdb > 40)) throw new Error('Gleichstellung gibt es bei GdB 30 oder 40.');
  const seit = iso(d.seit);
  if (!seit) throw new Error('Bitte eintragen, seit wann der Bescheid gilt.');
  return {
    art, gdb, seit,
    ausweisBis: iso(d.ausweisBis),
    unbefristet: !!d.unbefristet && d.unbefristet !== 'false',
    nachweisGesehen: iso(d.nachweisGesehen),
    notiz: String(d.notiz || '').trim().slice(0, 300),
  };
}

/** Gilt die Eigenschaft an einem Tag (ab Bescheid, bis Ausweisende). */
export function sbAktiv(m, tag) {
  const s = m?.schwerbehinderung;
  if (!s?.seit || s.seit > tag) return false;
  return s.unbefristet || !s.ausweisBis || s.ausweisBis >= tag;
}

/** Zusatzurlaub eines Jahres (Arbeitstage). */
export function zusatzurlaub(m, jahr) {
  const s = m?.schwerbehinderung;
  if (!s || s.art !== 'schwerbehindert') return 0;
  const tpw = zahl(m.arbeitstage) || 5;
  const voll = (5 * Math.min(tpw, 6)) / 5;
  const ende = `${jahr}-12-31`;
  if (s.seit > ende) return 0;
  const bis = !s.unbefristet && s.ausweisBis && s.ausweisBis < ende ? s.ausweisBis : ende;
  if (s.seit <= `${jahr}-01-01` && bis === ende) return voll;
  let monate = 0;
  for (let i = 1; i <= 12; i++) if (s.seit <= monatStart(jahr, i) && bis >= monatEnde(jahr, i)) monate++;
  const n = (voll * monate) / 12;
  return n % 1 >= 0.5 ? Math.ceil(n) : Math.floor(n);
}

/** Zählt der Mitarbeiter in einem Monat als Arbeitsplatz (ohne Azubis, ab 18 Std./Woche). */
function beschaeftigtIm(m, a, b) {
  if (m._geloescht) return false;
  if (m.eintrittsdatum && m.eintrittsdatum > b) return false;
  if (m.austrittsdatum && m.austrittsdatum < a) return false;
  return true;
}

/** Beschäftigungsquote eines Jahres. */
export function sbQuote(mitarbeiter = [], jahr) {
  const monate = [];
  for (let i = 1; i <= 12; i++) {
    const a = monatStart(jahr, i); const b = monatEnde(jahr, i);
    const aktiv = mitarbeiter.filter((m) => beschaeftigtIm(m, a, b));
    const ap = aktiv.filter((m) => !istAzubi(m) && !(zahl(m.wochenstunden) && zahl(m.wochenstunden) < 18)).length;
    const pflicht = ap < 20 ? 0 : ap < 40 ? 1 : ap < 60 ? 2 : (ap * 0.05) % 1 >= 0.5 ? Math.ceil(ap * 0.05) : Math.floor(ap * 0.05);
    const besetzt = aktiv.filter((m) => sbAktiv(m, b) && !(zahl(m.wochenstunden) && zahl(m.wochenstunden) < 18 && !istAzubi(m)))
      .reduce((n, m) => n + (istAzubi(m) ? 2 : 1), 0);
    monate.push({ monat: i, ap, pflicht, besetzt, unbesetzt: Math.max(0, pflicht - besetzt) });
  }
  const apSchnitt = Math.round((monate.reduce((n, x) => n + x.ap, 0) / 12) * 100) / 100;
  const besetztSchnitt = Math.round((monate.reduce((n, x) => n + x.besetzt, 0) / 12) * 100) / 100;
  const quote = apSchnitt ? Math.round((besetztSchnitt / apSchnitt) * 10000) / 100 : 0;
  const unbesetztMonate = monate.reduce((n, x) => n + x.unbesetzt, 0);
  const pflichtig = apSchnitt >= 20;
  let betrag = null;
  if (pflichtig && unbesetztMonate && apSchnitt >= 60) {
    const st = SB_STAFFEL.find((s) => (s.ab === 0 ? quote === 0 : quote >= s.ab)) || SB_STAFFEL[3];
    betrag = st.betrag * unbesetztMonate;
  }
  return { jahr, monate, apSchnitt, besetztSchnitt, quote, pflichtig, unbesetztMonate, betrag, klein: pflichtig && apSchnitt < 60 };
}

/** Kurzer Stand je Mitarbeiter. */
export function sbStand(m, heute) {
  const s = m?.schwerbehinderung;
  if (!s) return null;
  const aktiv = sbAktiv(m, heute);
  const ablauf = !s.unbefristet && s.ausweisBis ? tageZw(heute, s.ausweisBis) : null;
  const kschutz = !m.eintrittsdatum || tageZw(m.eintrittsdatum, heute) >= 183;
  return { ...s, aktiv, ablauf, kschutz, zusatz: zusatzurlaub(m, Number(heute.slice(0, 4))) };
}

/** Aufgaben für die Startseite. */
export function sbAufgaben(mitarbeiter = [], { heute, gemeldet = {} } = {}) {
  const out = [];
  const jahr = Number(heute.slice(0, 4));
  for (const m of mitarbeiter) {
    const st = sbStand(m, heute);
    if (st && st.ablauf !== null && st.ablauf <= 60 && st.ablauf >= -30) out.push({ m, art: 'ausweis', text: `Schwerbehindertenausweis von ${m.name} ${st.ablauf < 0 ? 'abgelaufen' : `läuft am ${st.ausweisBis.split('-').reverse().join('.')} ab`} – neuen Nachweis zeigen lassen` });
  }
  const md = heute.slice(5);
  if (md <= '03-31' && !gemeldet[jahr - 1]) {
    const q = sbQuote(mitarbeiter, jahr - 1);
    if (q.pflichtig) out.push({ art: 'anzeige', text: `Anzeige Schwerbehinderte ${jahr - 1} bis 31.03. (${q.apSchnitt} Arbeitsplätze im Schnitt, ${q.unbesetztMonate} unbesetzte Pflichtplatz-Monate)` });
  }
  return out;
}
