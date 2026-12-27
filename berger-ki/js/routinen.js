// Büro-Routinen: wiederkehrende Checklisten für Monats-, Quartals- und
// Jahresabschluss. Einige Punkte prüft die App selbst (auto), der Rest wird
// abgehakt – mit Datum und Name. Ablage in den Firmendaten (betrieb.routinen,
// keine neue Sammlung). Fällige Routinen erscheinen auf der Startseite.
// Keine Steuerberatung. Reine Logik (tests/runde17.test.mjs).

export const ROUTINEN_HINWEIS = 'Fristen sind die üblichen Regeltermine (z. B. USt-Voranmeldung zum 10. des Folgemonats ohne Dauerfristverlängerung) – maßgeblich sind die Absprachen mit dem Steuerbüro. Keine Steuerberatung.';

export const ROUTINEN = {
  monat: {
    titel: 'Monatsabschluss', icon: '📅', fristTag: 10,
    punkte: [
      { id: 'abrechnen', titel: 'Fertige Aufträge abgerechnet', hinweis: 'Abgeschlossene Aufträge ohne Rechnung', auto: 'abrechnen', route: 'auftraege' },
      { id: 'belege', titel: 'Eingangsbelege vollständig erfasst', hinweis: 'Rechnungen, Tankbelege, Quittungen – alles in der App', route: 'eingang' },
      { id: 'rechnungspruefung', titel: 'Eingangsrechnungen gegen Bestellung geprüft', auto: 'rechnungspruefung', route: 'rechnungspruefung' },
      { id: 'bank', titel: 'Bank abgeglichen', hinweis: 'Kontoauszug laden, Zahlungen zuordnen', route: 'bank' },
      { id: 'kasse', titel: 'Kasse gezählt und Kassenbuch abgeschlossen', route: 'kasse' },
      { id: 'mahnen', titel: 'Überfällige Rechnungen gemahnt', auto: 'mahnen', route: 'rechnungen' },
      { id: 'lohn', titel: 'Stunden und Abwesenheiten an die Lohnabrechnung', hinweis: 'Wochenzettel unterschrieben, Lohnexport', route: 'mitarbeiter' },
      { id: 'ust', titel: 'Unterlagen für die USt-Voranmeldung ans Steuerbüro', hinweis: 'Regeltermin: 10. des Folgemonats', route: 'ust' },
    ],
  },
  quartal: {
    titel: 'Quartalsabschluss', icon: '🗓', fristTag: 15,
    punkte: [
      { id: 'liquiditaet', titel: 'Liquidität und offene Posten durchgesehen', route: 'liquiditaet' },
      { id: 'preise', titel: 'Preise und Stundensätze geprüft', hinweis: 'Preis-Check, Kupferzuschlag, Großhändler-Konditionen', route: 'preise' },
      { id: 'fristen', titel: 'Fristen geprüft: Fahrzeuge, Geräteprüfung, Firmennachweise', route: 'firmennachweise' },
      { id: 'vorauszahlung', titel: 'Steuervorauszahlungen (ESt/GewSt) eingeplant', hinweis: 'Regeltermine 10.3., 10.6., 10.9., 10.12. bzw. 15.2., 15.5., 15.8., 15.11.' },
      { id: 'lieferanten', titel: 'Lieferanten bewertet, Konditionen verhandelt', route: 'lieferantenbewertung' },
    ],
  },
  jahr: {
    titel: 'Jahresabschluss', icon: '🎆', fristTag: 0, fristMonat: 2,
    punkte: [
      { id: 'inventur', titel: 'Inventur zum 31.12. gemacht', route: 'inventur' },
      { id: 'urlaub', titel: 'Resturlaub übertragen', route: 'urlaubskalender' },
      { id: 'uebergabe', titel: 'Jahresübergabe ans Steuerbüro', hinweis: 'Belege, Kasse, offene Posten, Inventur', route: 'jahresuebergabe' },
      { id: 'bg', titel: 'Lohnnachweis an die Berufsgenossenschaft', hinweis: 'Regeltermin 16.02.' },
      { id: 'unterweisung', titel: 'Jährliche Unterweisungen geplant', route: 'arbeitsschutz' },
      { id: 'aufbewahrung', titel: 'Aufbewahrungsfristen: Altes aussortieren', hinweis: 'Rechnungen/Buchungsbelege 8 Jahre, Bücher 10 Jahre, Geschäftsbriefe 6 Jahre' },
      { id: 'ziele', titel: 'Jahresziel und Stundensatz fürs neue Jahr festgelegt', route: 'stundensatz' },
    ],
  },
};

const pad = (n) => String(n).padStart(2, '0');

/** Abzuschließende Periode einer Routine am Tag heute (immer die zuletzt beendete). */
export function letztePeriode(art, heute) {
  const j = Number(heute.slice(0, 4));
  const m = Number(heute.slice(5, 7));
  if (art === 'monat') { const mm = m === 1 ? 12 : m - 1; const jj = m === 1 ? j - 1 : j; return { schluessel: `${jj}-${pad(mm)}`, ab: `${j}-${pad(m)}-01`, frist: `${j}-${pad(m)}-${pad(ROUTINEN.monat.fristTag)}`, text: `${['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][mm - 1]} ${jj}` }; }
  if (art === 'quartal') {
    const q = Math.floor((m - 1) / 3); // aktuelles Quartal 0..3 → letztes beendetes
    const lq = q === 0 ? 4 : q;
    const jj = q === 0 ? j - 1 : j;
    const abM = q * 3 + 1;
    return { schluessel: `${jj}-Q${lq}`, ab: `${j}-${pad(abM)}-01`, frist: `${j}-${pad(abM)}-${pad(ROUTINEN.quartal.fristTag)}`, text: `${lq}. Quartal ${jj}` };
  }
  return { schluessel: `${j - 1}`, ab: `${j}-01-01`, frist: `${j}-${pad(ROUTINEN.jahr.fristMonat + 1)}-01`, text: `Jahr ${j - 1}` };
}

/** Stand einer Routine: Punkte mit erledigt/auto, Fortschritt. ctx: { [autoKey]: true|false } */
export function routinenStand(art, betriebRoutinen = {}, heute, ctx = {}) {
  const def = ROUTINEN[art];
  const per = letztePeriode(art, heute);
  const st = betriebRoutinen?.[`${art}:${per.schluessel}`] || {};
  const punkte = def.punkte.map((p) => {
    const hand = st.punkte?.[p.id] || null;
    const auto = p.auto && typeof ctx[p.auto] === 'boolean' ? ctx[p.auto] : null;
    return { ...p, erledigt: !!hand || auto === true, hand, auto };
  });
  const fertig = punkte.filter((p) => p.erledigt).length;
  return { art, titel: def.titel, icon: def.icon, ...per, punkte, fertig, gesamt: punkte.length, erledigtAm: st.erledigtAm || '', erledigtVon: st.erledigtVon || '', abgeschlossen: !!st.erledigtAm, ueberfaellig: !st.erledigtAm && heute > per.frist };
}

/** Alle Routinen, die abzuschließen sind (nicht abgeschlossen). */
export function faelligeRoutinen(betriebRoutinen = {}, heute, ctx = {}) {
  return Object.keys(ROUTINEN).map((art) => routinenStand(art, betriebRoutinen, heute, ctx)).filter((r) => !r.abgeschlossen);
}

/** Punkt abhaken/zurücknehmen → neue betrieb.routinen (alte Perioden gekürzt auf 40). */
export function punktSetzen(betriebRoutinen = {}, art, schluessel, punktId, an, { am, von = '' } = {}) {
  if (!ROUTINEN[art]?.punkte.some((p) => p.id === punktId)) throw new Error('Unbekannter Punkt.');
  const k = `${art}:${schluessel}`;
  const alt = betriebRoutinen?.[k] || {};
  const punkte = { ...(alt.punkte || {}) };
  if (an) punkte[punktId] = { am: String(am || '').slice(0, 30), von: String(von || '').slice(0, 80) };
  else delete punkte[punktId];
  return kuerzen({ ...(betriebRoutinen || {}), [k]: { ...alt, punkte } });
}

/** Routine abschließen (alle Punkte erledigt, sonst Fehler, außer trotzdem). */
export function routineAbschliessen(betriebRoutinen = {}, stand, { am, von = '', trotzdem = false } = {}) {
  if (stand.fertig < stand.gesamt && !trotzdem) throw new Error(`Noch ${stand.gesamt - stand.fertig} Punkt${stand.gesamt - stand.fertig === 1 ? '' : 'e'} offen.`);
  const k = `${stand.art}:${stand.schluessel}`;
  const alt = betriebRoutinen?.[k] || {};
  const punkte = { ...(alt.punkte || {}) };
  for (const p of stand.punkte) if (p.auto === true && !punkte[p.id]) punkte[p.id] = { am: String(am || '').slice(0, 30), von: 'automatisch' };
  return kuerzen({ ...(betriebRoutinen || {}), [k]: { ...alt, punkte, erledigtAm: String(am || '').slice(0, 30), erledigtVon: String(von || '').slice(0, 80) } });
}

function kuerzen(r) {
  const keys = Object.keys(r);
  if (keys.length <= 40) return r;
  const behalten = keys.sort((a, b) => a.split(':')[1].localeCompare(b.split(':')[1])).slice(-40);
  return Object.fromEntries(behalten.map((k) => [k, r[k]]));
}

/** Verlauf: abgeschlossene Routinen, neueste zuerst. */
export function routinenVerlauf(betriebRoutinen = {}) {
  return Object.entries(betriebRoutinen || {}).filter(([, v]) => v?.erledigtAm).map(([k, v]) => {
    const [art, schluessel] = k.split(':');
    return { art, schluessel, titel: ROUTINEN[art]?.titel || art, erledigtAm: v.erledigtAm, erledigtVon: v.erledigtVon || '', punkte: Object.keys(v.punkte || {}).length };
  }).sort((a, b) => b.erledigtAm.localeCompare(a.erledigtAm));
}
