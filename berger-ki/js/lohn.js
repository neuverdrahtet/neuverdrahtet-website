// Stunden für die Lohnabrechnung: Monatswerte je Mitarbeiter (gearbeitet,
// Stunden für steuerfreie Zuschläge nach § 3b EStG, Urlaub, Krank,
// Feiertage …) und Exporte fürs Lohnbüro (CSV, Stundenzettel, DATEV LODAS).
// Die Prozentsätze und die Abrechnung selbst macht das Lohnbüro - hier
// werden nur die Stunden je Art ermittelt.
import { feiertage, feiertagsSet, werktage, plusTageIso, wochenStart, freigabeId, zeitenSignatur, tageIn } from './team.js';

const lebt = (x) => x && !x._geloescht;
const minuten = (e) => Math.max(0, Math.round(Number(e.dauerMinuten) || 0));

/** Arten, die im Export als eigene Spalte bzw. Lohnart erscheinen. */
export const LOHN_ARTEN = [
  ['arbeit', 'Gearbeitete Stunden'],
  ['nacht', 'davon Nachtarbeit 20–6 Uhr'],
  ['nacht0', 'davon Nachtarbeit 0–4 Uhr'],
  ['sonntag', 'davon Sonntagsarbeit'],
  ['feiertag', 'davon Feiertagsarbeit'],
  ['mehr', 'Mehrstunden (Saldo über Soll)'],
  ['ausgezahlt', 'Überstunden ausgezahlt (Zeitkonto)'],
  ['urlaub', 'Urlaub'],
  ['krank', 'Krank (Entgeltfortzahlung)'],
  ['feiertagFrei', 'Feiertag (bezahlt frei)'],
  ['sonder', 'Sonderurlaub'],
  ['schule', 'Berufsschule'],
  ['unbezahlt', 'Unbezahlt frei'],
];
const ABW_ARTEN = ['urlaub', 'krank', 'feiertagFrei', 'sonder', 'schule', 'unbezahlt'];

/** Zeiteintrag mit Tätigkeit „Urlaub“, „Krank“ … zählt als Abwesenheit, nicht als Arbeit. */
export function abwesenheitAusTaetigkeit(t) {
  const s = String(t || '').trim().toLowerCase();
  if (/^urlaub/.test(s)) return 'urlaub';
  if (/^krank/.test(s)) return 'krank';
  if (/^feiertag/.test(s)) return 'feiertagFrei';
  if (/^(berufs)?schule/.test(s)) return 'schule';
  if (/^sonderurlaub/.test(s)) return 'sonder';
  if (/^unbezahlt/.test(s)) return 'unbezahlt';
  return '';
}

const uhrMin = (u) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(u || '').trim());
  return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const wochentag = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0 = Sonntag

/**
 * Minuten eines Eintrags, die in Zuschlagszeiten fallen (§ 3b EStG):
 * Nacht 20–6 Uhr, davon 0–4 Uhr, Sonntag 0–24 Uhr, gesetzlicher Feiertag
 * 0–24 Uhr sowie 24.12. und 31.12. ab 14 Uhr. Die Pause wird anteilig
 * abgezogen (ihre Lage ist nicht erfasst). Ohne Beginn/Ende: nichts.
 */
export function zuschlagsMinuten(e, istFeiertag = () => false) {
  const leer = { nacht: 0, nacht0: 0, sonntag: 0, feiertag: 0 };
  const a = uhrMin(e.startzeit);
  let b = uhrMin(e.endzeit);
  if (a === null || !/^\d{4}-\d{2}-\d{2}$/.test(e.datum || '')) return leer;
  if (b === null) b = a + minuten(e) + Math.max(0, Number(e.pauseMinuten) || 0);
  else if (b <= a) b += 1440;
  const brutto = Math.min(b - a, 24 * 60);
  if (brutto <= 0) return leer;
  const z = { ...leer };
  for (let t = a; t < a + brutto; t++) {
    const tag = plusTageIso(e.datum, Math.floor(t / 1440));
    const m = t % 1440;
    if (m >= 20 * 60 || m < 6 * 60) z.nacht++;
    if (m < 4 * 60) z.nacht0++;
    if (wochentag(tag) === 0) z.sonntag++;
    const mmdd = tag.slice(5);
    if (istFeiertag(tag) || ((mmdd === '12-24' || mmdd === '12-31') && m >= 14 * 60)) z.feiertag++;
  }
  const f = Math.min(1, minuten(e) / brutto);
  for (const k of Object.keys(z)) z[k] = Math.round(z[k] * f);
  return z;
}

export const monatsGrenzen = (monat) => {
  if (!/^\d{4}-\d{2}$/.test(String(monat || ''))) throw new Error('Bitte einen Monat wählen.');
  const [j, mo] = monat.split('-').map(Number);
  return { von: `${monat}-01`, bis: `${monat}-${String(new Date(Date.UTC(j, mo, 0)).getUTCDate()).padStart(2, '0')}` };
};

/**
 * Monatswerte aller Mitarbeiter. mitarbeiter: mit Akte (wochenstunden,
 * arbeitstage, abwesenheiten, eintritts-/austrittsdatum, personalnummer,
 * lohnart, lohn). Minuten-Werte; Abwesenheiten zusätzlich in Tagen.
 */
export function lohnMonat({ monat, eintraege = [], mitarbeiter = [], freigaben = [], land = 'NW', projekte = [] }) {
  const { von: mVon, bis: mBis } = monatsGrenzen(monat);
  const frei = feiertagsSet(mVon, mBis, land);
  const feiertagName = Object.fromEntries(feiertage(Number(monat.slice(0, 4)), land));
  const istFeiertag = (t) => frei.has(t) || !!feiertagName[t];
  const projektName = Object.fromEntries(projekte.map((p) => [p.id, p.titel]));
  const imMonat = eintraege.filter((e) => lebt(e) && !e.laeuft && e.mitarbeiterId && e.datum >= mVon && e.datum <= mBis);
  // Runde 37: Einträge je Mitarbeiter einmal gruppieren (Freigabe-Prüfung je Woche war quadratisch)
  const proMitarbeiter = new Map();
  for (const e of eintraege) if (lebt(e) && e.mitarbeiterId) (proMitarbeiter.get(e.mitarbeiterId) || proMitarbeiter.set(e.mitarbeiterId, []).get(e.mitarbeiterId)).push(e);
  const fg = Object.fromEntries(freigaben.map((f) => [f.id, f]));
  const byId = Object.fromEntries(mitarbeiter.filter(lebt).map((m) => [m.id, m]));
  const ids = new Set([
    ...mitarbeiter.filter((m) => lebt(m) && (!m.austrittsdatum || m.austrittsdatum >= mVon) && (!m.eintrittsdatum || m.eintrittsdatum <= mBis) && !(m.ausgeschieden && !m.austrittsdatum)).map((m) => m.id),
    ...imMonat.map((e) => e.mitarbeiterId),
  ]);

  const zeilen = [...ids].map((mid) => {
    const m = byId[mid] || { id: mid, name: 'Unbekannt' };
    const von = m.eintrittsdatum && m.eintrittsdatum > mVon ? m.eintrittsdatum : mVon;
    const bis = m.austrittsdatum && m.austrittsdatum < mBis ? m.austrittsdatum : mBis;
    const tpw = Number(m.arbeitstage) || 5;
    const ws = m.wochenstunden === '' || m.wochenstunden == null ? null : Number(m.wochenstunden);
    const proTag = ws === null || !Number.isFinite(ws) ? 0 : Math.round((ws * 60) / tpw);
    const liste = imMonat.filter((e) => e.mitarbeiterId === mid).sort((a, b) => `${a.datum}${a.startzeit || ''}`.localeCompare(`${b.datum}${b.startzeit || ''}`));
    const min = Object.fromEntries(LOHN_ARTEN.map(([k]) => [k, 0]));
    const tage = Object.fromEntries(ABW_ARTEN.map((k) => [k, 0]));
    const ausEintraegen = new Set();
    for (const e of liste) {
      const abw = abwesenheitAusTaetigkeit(e.taetigkeit);
      if (abw) {
        min[abw] += minuten(e);
        tage[abw] += 1;
        ausEintraegen.add(abw);
        continue;
      }
      min.arbeit += minuten(e);
      const z = zuschlagsMinuten(e, istFeiertag);
      for (const k of Object.keys(z)) min[k] += z[k];
    }
    // Abwesenheiten aus der Akte (nur Arbeitstage, ohne Feiertage); ist dieselbe Art schon als Zeit erfasst, gilt die Zeit
    const AKTE = { urlaub: 'urlaub', krank: 'krank', sonder: 'sonder', schule: 'schule', unbezahlt: 'unbezahlt' };
    let akteTage = 0;
    for (const a of m.abwesenheiten || []) {
      const art = AKTE[a.art];
      if (!art || a.bis < von || a.von > bis || ausEintraegen.has(art)) continue;
      const n = tageIn(a, von, bis, tpw, frei);
      tage[art] += n;
      min[art] += Math.round(n * proTag);
      akteTage += art === 'unbezahlt' ? 0 : n;
    }
    // Bezahlte Feiertage an Arbeitstagen (wenn nicht als Zeit erfasst)
    const feiertagsTage = [...frei].filter((d) => d >= von && d <= bis && werktage(d, d, tpw) === 1);
    if (!ausEintraegen.has('feiertagFrei')) {
      tage.feiertagFrei = feiertagsTage.length;
      min.feiertagFrei = feiertagsTage.length * proTag;
    }
    // Soll: Arbeitstage im Beschäftigungszeitraum ohne Feiertage und ohne unbezahlte Tage
    const sollTage = Math.max(0, werktage(von, bis, tpw, frei) - tage.unbezahlt);
    const soll = ws === null ? null : Math.round(sollTage * proTag);
    const bezahltFrei = min.urlaub + min.krank + min.sonder + min.schule;
    // Feiertage sind schon aus dem Soll herausgerechnet, zählen also nicht noch einmal mit
    const anrechenbar = min.arbeit + bezahltFrei;
    const saldo = soll === null ? null : anrechenbar - soll;
    min.mehr = saldo !== null && saldo > 0 ? saldo : 0;
    // im Zeitkonto als ausgezahlt gebuchte Überstunden dieses Monats
    min.ausgezahlt = (m.zeitBuchungen || []).filter((b) => b && b.art === 'auszahlung' && String(b.datum).startsWith(`${monat}-`)).reduce((s, b) => s - (Number(b.minuten) || 0), 0);
    // Wochen dieses Monats, die Einträge haben, aber nicht (mehr) freigegeben sind
    const wochen = [...new Set(liste.map((e) => wochenStart(e.datum)))];
    const nichtFrei = wochen.filter((w) => {
      const f = fg[freigabeId(mid, w)];
      const bis6 = plusTageIso(w, 6);
      const wl = (proMitarbeiter.get(mid) || []).filter((e) => e.datum >= w && e.datum <= bis6);
      return !f || f.signatur !== zeitenSignatur(wl);
    });
    return {
      mitarbeiterId: mid, name: m.name || 'Unbekannt', personalnummer: m.personalnummer || '', lohnart: m.lohnart || '', lohn: m.lohn ?? '',
      vertragsart: m.vertragsart || '', minuten: min, tage, soll, saldo, proTag, sollTage, akteTage,
      offeneWochen: nichtFrei.sort(), eintraege: liste.map((e) => ({ ...e, projekt: projektName[e.projektId] || '' })),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'de'));

  return { monat, von: mVon, bis: mBis, land, zeilen, feiertage: [...frei].filter((d) => d >= mVon && d <= mBis).map((d) => [d, feiertagName[d] || 'Feiertag']) };
}

// ---------------------------------------------------------------------------
// Exporte
// ---------------------------------------------------------------------------
const csvFeld = (v) => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (zeilen) => `\ufeff${zeilen.map((r) => r.map(csvFeld).join(';')).join('\r\n')}\r\n`;
export const std = (min) => (min === null || min === undefined ? '' : (Math.round((min / 60) * 100) / 100).toFixed(2).replace('.', ','));
const tg = (n) => (n ? String(n).replace('.', ',') : '0');
const dDE = (iso) => (iso ? iso.split('-').reverse().join('.') : '');
const LOHNART_NAME = { stunde: 'Stundenlohn', monat: 'Monatsgehalt' };

/** Monatsübersicht: eine Zeile je Mitarbeiter (Excel, Semikolon, Dezimalkomma). */
export function lohnUebersichtCsv(lm) {
  const kopf = ['Monat', 'Personal-Nr.', 'Name', 'Lohnart', 'Lohn brutto', 'Soll (Std.)', 'Gearbeitet (Std.)',
    'Nacht 20–6 (Std.)', 'Nacht 0–4 (Std.)', 'Sonntag (Std.)', 'Feiertag gearbeitet (Std.)',
    'Urlaub (Tage)', 'Urlaub (Std.)', 'Krank (Tage)', 'Krank (Std.)', 'Feiertag frei (Tage)', 'Feiertag frei (Std.)',
    'Sonderurlaub (Tage)', 'Sonderurlaub (Std.)', 'Berufsschule (Tage)', 'Berufsschule (Std.)', 'Unbezahlt (Tage)',
    'Saldo (Std.)', 'Mehrstunden (Std.)', 'Überstunden ausgezahlt (Std.)', 'Nicht freigegebene Wochen'];
  const zeilen = lm.zeilen.map((z) => [
    lm.monat, z.personalnummer, z.name, LOHNART_NAME[z.lohnart] || '', z.lohn === '' ? '' : String(z.lohn).replace('.', ','),
    std(z.soll), std(z.minuten.arbeit), std(z.minuten.nacht), std(z.minuten.nacht0), std(z.minuten.sonntag), std(z.minuten.feiertag),
    tg(z.tage.urlaub), std(z.minuten.urlaub), tg(z.tage.krank), std(z.minuten.krank), tg(z.tage.feiertagFrei), std(z.minuten.feiertagFrei),
    tg(z.tage.sonder), std(z.minuten.sonder), tg(z.tage.schule), std(z.minuten.schule), tg(z.tage.unbezahlt),
    std(z.saldo), std(z.minuten.mehr), std(z.minuten.ausgezahlt), z.offeneWochen.map(dDE).join(', '),
  ]);
  return csv([kopf, ...zeilen]);
}

/** Einzelnachweis: jeder Zeiteintrag des Monats (für Rückfragen und Aufbewahrung, z. B. § 17 MiLoG). */
export function lohnEinzelnachweisCsv(lm) {
  const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const kopf = ['Personal-Nr.', 'Name', 'Datum', 'Tag', 'Beginn', 'Ende', 'Pause (Min.)', 'Stunden', 'Art', 'Projekt', 'Tätigkeit', 'Notiz'];
  const zeilen = lm.zeilen.flatMap((z) => z.eintraege.map((e) => [
    z.personalnummer, z.name, dDE(e.datum), WT[wochentag(e.datum)], e.startzeit || '', e.endzeit || '', e.pauseMinuten ?? '', std(minuten(e)),
    LOHN_ARTEN.find(([k]) => k === abwesenheitAusTaetigkeit(e.taetigkeit))?.[1] || 'Arbeit', e.projekt || '', e.taetigkeit || '', e.beschreibung || '',
  ]));
  return csv([kopf, ...zeilen]);
}

/** Daten für den Stundenzettel-PDF (gleiches Format wie logik.stundenzettel). */
export function lohnStundenzettel(lm) {
  const zeilen = lm.zeilen.flatMap((z) => z.eintraege.map((e) => ({
    datum: e.datum, mitarbeiter: z.name, von: e.startzeit || '', bis: e.endzeit || '', pause: Number(e.pauseMinuten) || 0, minuten: minuten(e),
    projekt: e.projekt || '', ort: '', notiz: [e.taetigkeit, e.beschreibung].filter(Boolean).join(' · '),
  })));
  return {
    von: lm.von, bis: lm.bis, mitarbeiter: '', zeilen,
    jeMitarbeiter: lm.zeilen.filter((z) => z.eintraege.length).map((z) => {
      const m = z.eintraege.reduce((s, e) => s + minuten(e), 0);
      return { name: z.name, minuten: m, stunden: Math.round((m / 60) * 100) / 100 };
    }),
    stunden: Math.round((zeilen.reduce((s, z) => s + z.minuten, 0) / 60) * 100) / 100,
  };
}

/**
 * DATEV LODAS: ASCII-Datei mit Bewegungsdaten (Tabelle
 * u_lod_bwd_buchung_standard: Abrechnungszeitraum, Personalnummer, Lohnart,
 * Bearbeitungsschlüssel, Wert). Lohnart-Nummern und Bearbeitungsschlüssel
 * legt das Lohnbüro fest; Arten ohne Lohnart-Nummer werden weggelassen.
 * LODAS hängt importierte Bewegungsdaten an (ersetzt nichts): jede Datei
 * nur einmal einlesen.
 */
export function lodasDatei(lm, einst = {}) {
  const berater = String(einst.beraterNr || '').trim();
  const mandant = String(einst.mandantenNr || '').trim();
  if (!/^\d{4,7}$/.test(berater) || !/^\d{1,5}$/.test(mandant)) throw new Error('Für DATEV bitte Berater- und Mandantennummer eintragen (vom Steuerbüro).');
  const la = einst.lohnarten || {};
  const bs = String(einst.bearbeitungsschluessel || '1').trim() || '1';
  const fehlt = lm.zeilen.filter((z) => !z.personalnummer && LOHN_ARTEN.some(([k]) => la[k] && z.minuten[k]));
  if (fehlt.length) throw new Error(`Personalnummer fehlt bei: ${fehlt.map((z) => z.name).join(', ')} (Menü › Mitarbeiter › Akte).`);
  const datum = `01${lm.monat.slice(5, 7)}${lm.monat.slice(0, 4)}`; // DDMMJJJJ wie im Kopf angegeben
  const zeilen = [];
  for (const z of lm.zeilen) {
    for (const [k] of LOHN_ARTEN) {
      const nr = String(la[k] || '').trim();
      if (!/^\d{1,4}$/.test(nr) || !z.minuten[k]) continue;
      zeilen.push(`1;${datum};${z.personalnummer};${nr};${bs};${std(z.minuten[k])};`);
    }
  }
  if (!zeilen.length) throw new Error('Keine Werte für DATEV: bitte bei den Lohnarten Nummern eintragen.');
  return [
    '[Allgemein]', 'Ziel=LODAS', 'Version_SST=1.0', `BeraterNr=${berater}`, `MandantenNr=${mandant}`, 'Datumsangaben=DDMMJJJJ', '',
    '[Satzbeschreibung]', '1;u_lod_bwd_buchung_standard;abrechnung_zeitraum#bwd;pnr#bwd;la_eigene#bwd;bs_nr#bwd;bs_wert_butab#bwd;', '',
    '[Bewegungsdaten]', ...zeilen, '',
  ].join('\r\n');
}
