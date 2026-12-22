// Subunternehmer (Nachunternehmer): Stammdaten, Freistellungsbescheinigung
// nach § 48b EStG mit Ablaufwarnung, weitere Nachweise, Vergaben je Projekt
// und Hinweis auf die Bauabzugsteuer (§ 48 EStG) beim Bezahlen.
// Reine Logik (tests/subunternehmer.test.mjs).

const iso = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
const text = (v, n) => String(v ?? '').trim().slice(0, n);
const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;
const zahl = (v) => {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').trim().replace(/\s|€/g, '');
  if (!s) return 0;
  if (s.includes(',')) return Number(s.replace(/\./g, '').replace(',', '.'));
  // "6.000" / "12.500" = Tausenderpunkte, "12.5" = Dezimalpunkt
  return Number(/^-?\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s);
};
const tageBis = (von, bis) => Math.round((new Date(`${bis}T12:00:00Z`) - new Date(`${von}T12:00:00Z`)) / 864e5);

export const BAUABZUG_SATZ = 15; // % der Gegenleistung (brutto)
export const BAUABZUG_BAGATELLE = 5000; // € je Kalenderjahr und Leistendem (§ 48 Abs. 2 Satz 1 Nr. 2 EStG)
export const WARNEN_TAGE = 30;
export const NACHWEIS_ARTEN = [
  ['haftpflicht', 'Betriebshaftpflicht'],
  ['sozialkasse', 'Unbedenklichkeit Krankenkasse / SOKA-BAU'],
  ['bg', 'Unbedenklichkeit Berufsgenossenschaft'],
  ['gewerbe', 'Gewerbe- / Handwerksrolle'],
  ['sonstiges', 'Sonstiger Nachweis'],
];
export const VERGABE_STATUS = { vergeben: 'Vergeben', laufend: 'In Arbeit', erledigt: 'Erledigt' };

const datei = (d) => (d?.url ? { url: d.url, pfad: d.pfad || '', name: text(d.name, 80), mime: text(d.mime, 60) } : null);

/** Formular → gespeicherter Subunternehmer. */
export function subDatensatz(d = {}, { id, alt = {}, jetzt = new Date().toISOString() } = {}) {
  const name = text(d.name, 120);
  if (!name) throw new Error('Bitte den Firmennamen eingeben.');
  const email = text(d.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Die E-Mail-Adresse sieht nicht richtig aus.');
  const fs = d.freistellung || {};
  const gueltigBis = iso(fs.gueltigBis);
  const gueltigAb = iso(fs.gueltigAb);
  if (gueltigAb && gueltigBis && gueltigBis < gueltigAb) throw new Error('Die Freistellung endet vor ihrem Beginn.');
  const nachweise = (Array.isArray(d.nachweise) ? d.nachweise : []).slice(0, 20).map((n) => ({
    id: text(n.id, 40), art: NACHWEIS_ARTEN.some(([k]) => k === n.art) ? n.art : 'sonstiges', bezeichnung: text(n.bezeichnung, 80),
    gueltigBis: iso(n.gueltigBis), datei: datei(n.datei),
  }));
  return {
    ...alt,
    id: alt.id || id,
    name,
    gewerk: text(d.gewerk, 80),
    ansprechpartner: text(d.ansprechpartner, 80),
    telefon: text(d.telefon, 40),
    email,
    strasse: text(d.strasse, 120), plz: text(d.plz, 10), ort: text(d.ort, 80),
    steuernummer: text(d.steuernummer, 40), ustId: text(d.ustId, 20),
    iban: text(d.iban, 40).replace(/\s+/g, '').toUpperCase(),
    stundensatz: d.stundensatz === '' || d.stundensatz == null ? '' : rund(zahl(d.stundensatz)),
    freistellung: {
      nummer: text(fs.nummer, 40), finanzamt: text(fs.finanzamt, 80), gueltigAb, gueltigBis,
      // Bescheinigung nur für einen Auftrag (§ 48b Abs. 3 Nr. 2 EStG)
      nurAuftrag: text(fs.nurAuftrag, 120),
      datei: datei(fs.datei),
    },
    nachweise,
    notiz: text(d.notiz, 1000),
    erstelltAm: alt.erstelltAm || jetzt,
    aktualisiertAm: jetzt,
  };
}

/** Status eines Nachweises mit Ablaufdatum. */
export function gueltigkeit(gueltigBis, heute, { stichtag = heute, gueltigAb = '' } = {}) {
  if (!gueltigBis) return { status: 'fehlt', tage: null };
  if (gueltigAb && stichtag < gueltigAb) return { status: 'nochNicht', tage: tageBis(heute, gueltigAb) };
  if (gueltigBis < stichtag) return { status: 'abgelaufen', tage: tageBis(heute, gueltigBis) };
  const tage = tageBis(heute, gueltigBis);
  return { status: tage <= WARNEN_TAGE ? 'laeuftAb' : 'gueltig', tage };
}

/** Freistellungsbescheinigung am Stichtag (z. B. Zahltag). */
export function freistellungStatus(sub, heute, stichtag = heute) {
  const fs = sub?.freistellung || {};
  return { ...gueltigkeit(fs.gueltigBis, heute, { stichtag, gueltigAb: fs.gueltigAb }), nurAuftrag: fs.nurAuftrag || '' };
}

/** Alle Warnungen eines Subunternehmers (Freistellung + Nachweise). */
export function subWarnungen(sub, heute) {
  const w = [];
  const f = freistellungStatus(sub, heute);
  if (f.status === 'fehlt') w.push({ art: 'freistellung', stufe: 'rot', text: 'Keine Freistellungsbescheinigung (§ 48b EStG)' });
  else if (f.status === 'abgelaufen') w.push({ art: 'freistellung', stufe: 'rot', text: `Freistellung abgelaufen seit ${-f.tage} Tag${f.tage === -1 ? '' : 'en'}` });
  else if (f.status === 'laeuftAb') w.push({ art: 'freistellung', stufe: 'gelb', text: f.tage === 0 ? 'Freistellung läuft heute ab' : `Freistellung läuft in ${f.tage} Tag${f.tage === 1 ? '' : 'en'} ab` });
  else if (f.status === 'nochNicht') w.push({ art: 'freistellung', stufe: 'gelb', text: `Freistellung gilt erst in ${f.tage} Tagen` });
  for (const n of sub?.nachweise || []) {
    const g = gueltigkeit(n.gueltigBis, heute);
    const name = n.bezeichnung || NACHWEIS_ARTEN.find(([k]) => k === n.art)?.[1] || 'Nachweis';
    if (g.status === 'abgelaufen') w.push({ art: 'nachweis', stufe: 'rot', text: `${name} abgelaufen` });
    else if (g.status === 'laeuftAb') w.push({ art: 'nachweis', stufe: 'gelb', text: `${name} läuft in ${g.tage} Tag${g.tage === 1 ? '' : 'en'} ab` });
  }
  return w;
}

/** Brutto, das an den Subunternehmer im Kalenderjahr gezahlt wurde/wird (Eingangsrechnungen). */
export function jahresSumme(subId, belege, jahr, { ohneId = '' } = {}) {
  return rund((belege || []).filter((b) => !b._geloescht && b.subId === subId && b.id !== ohneId
    && String(b.bezahltAm || b.datum || '').slice(0, 4) === String(jahr)).reduce((s, b) => s + (Number(b.brutto) || 0), 0));
}

/**
 * Bauabzugsteuer-Prüfung für eine Zahlung an einen Subunternehmer:
 * ohne gültige Freistellung am Zahltag und über der Bagatellgrenze
 * (5.000 € im Jahr) sind 15 % des Bruttobetrags einzubehalten und ans
 * Finanzamt des Subunternehmers abzuführen (Anmeldung bis zum 10. des Folgemonats).
 */
export function bauabzug(sub, { beleg, belege = [], zahltag }) {
  const brutto = rund(beleg?.brutto);
  const f = freistellungStatus(sub, zahltag, zahltag);
  const freigestellt = (f.status === 'gueltig' || f.status === 'laeuftAb')
    && (!f.nurAuftrag || !beleg?.projektId || f.nurAuftrag === beleg.projektId);
  const jahr = String(zahltag).slice(0, 4);
  const imJahr = rund(jahresSumme(sub?.id, belege, jahr, { ohneId: beleg?.id }) + brutto);
  if (freigestellt) return { pflicht: false, grund: 'freistellung', betrag: 0, auszahlung: brutto, imJahr };
  if (imJahr <= BAUABZUG_BAGATELLE) return { pflicht: false, grund: 'bagatelle', betrag: 0, auszahlung: brutto, imJahr };
  const betrag = rund((brutto * BAUABZUG_SATZ) / 100);
  return { pflicht: true, grund: f.status, betrag, auszahlung: rund(brutto - betrag), imJahr, anmeldenBis: anmeldefrist(zahltag) };
}

/** 10. des Folgemonats nach der Zahlung. */
export function anmeldefrist(zahltag) {
  const [j, m] = zahltag.split('-').map(Number);
  const d = new Date(Date.UTC(j, m, 10));
  return d.toISOString().slice(0, 10);
}

/** Vergabe (Auftrag an Subunternehmer) im Projekt prüfen. */
export function vergabe(d = {}, { id, alt = {} } = {}) {
  const subId = text(d.subId, 64);
  if (!subId) throw new Error('Bitte einen Subunternehmer wählen.');
  const leistung = text(d.leistung, 200);
  if (!leistung) throw new Error('Bitte die vergebene Leistung beschreiben.');
  const betrag = rund(zahl(d.betrag));
  if (!(betrag >= 0) || Number.isNaN(betrag)) throw new Error('Bitte den vereinbarten Betrag (netto) als Zahl angeben.');
  const von = iso(d.von);
  const bis = iso(d.bis);
  if (von && bis && bis < von) throw new Error('„Bis“ liegt vor „von“.');
  return {
    ...alt, id: alt.id || id, subId, leistung, betrag, von, bis,
    status: VERGABE_STATUS[d.status] ? d.status : 'vergeben',
    notiz: text(d.notiz, 500), datum: iso(d.datum) || alt.datum || '',
  };
}

/** Vergaben eines Projekts mit abgerechnetem Stand aus den Eingangsrechnungen. */
export function vergabenStand(projekt, belege = []) {
  const zuProjekt = (belege || []).filter((b) => !b._geloescht && b.projektId === projekt.id && b.subId);
  return (projekt.vergaben || []).map((v) => {
    const re = zuProjekt.filter((b) => b.subId === v.subId && (!b.vergabeId || b.vergabeId === v.id));
    const abgerechnet = rund(re.reduce((s, b) => s + (Number(b.netto) || 0), 0));
    return { ...v, abgerechnet, rest: rund(v.betrag - abgerechnet), ueber: abgerechnet > v.betrag && v.betrag > 0, rechnungen: re };
  });
}

/** Übersicht je Subunternehmer: Projekte, vergeben, abgerechnet, offen (Eingangsrechnungen). */
export function subUebersicht(sub, { projekte = [], belege = [], heute }) {
  const vergaben = projekte.filter((p) => !p._geloescht).flatMap((p) => (p.vergaben || []).filter((v) => v.subId === sub.id).map((v) => ({ ...v, projekt: p })));
  const re = belege.filter((b) => !b._geloescht && b.subId === sub.id);
  const jahr = heute.slice(0, 4);
  return {
    vergaben,
    vergeben: rund(vergaben.reduce((s, v) => s + (v.betrag || 0), 0)),
    abgerechnet: rund(re.reduce((s, b) => s + (Number(b.netto) || 0), 0)),
    offen: rund(re.filter((b) => b.status !== 'bezahlt').reduce((s, b) => s + (Number(b.brutto) || 0), 0)),
    bruttoJahr: jahresSumme(sub.id, belege, jahr),
    warnungen: subWarnungen(sub, heute),
  };
}
