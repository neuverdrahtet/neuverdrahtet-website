// Netzbetreiber- und Register-Anmeldung je Projekt (Wallbox, PV, Speicher,
// Wärmepumpe, Hausanschluss, Steckersolar): Checkliste mit Schritten, Frist
// fürs Marktstammdatenregister, Erinnerungen und ein Datenblatt zum Kopieren
// ins Portal des Netzbetreibers. Reine Logik (tests/netzanmeldung.test.mjs).
// Vereinfachte Übersicht – maßgeblich sind die TAB und Vorgaben des
// jeweiligen Netzbetreibers.
import { plusMonateDatum } from './aufgaben.js';

export const NETZ_TYPEN = {
  wallbox: { titel: 'Wallbox / Ladepunkt', icon: '🔌', erkennen: /wallbox|ladestation|ladepunkt|ladesäule|ladesaeule|e-?auto|elektroauto/i },
  pv: { titel: 'PV-Anlage', icon: '☀️', erkennen: /photovoltaik|\bpv\b|pv-anlage|solaranlage|wechselrichter|solarmodul/i },
  speicher: { titel: 'Batteriespeicher', icon: '🔋', erkennen: /batteriespeicher|stromspeicher|heimspeicher|pv-speicher|speichersystem|\bspeicher\b/i },
  waermepumpe: { titel: 'Wärmepumpe', icon: '♨️', erkennen: /wärmepumpe|waermepumpe/i },
  hausanschluss: { titel: 'Hausanschluss / Zählerplatz', icon: '🏠', erkennen: /hausanschluss|zählerplatz|zaehlerplatz|zählerschrank|zaehlerschrank|baustrom|leistungserhöhung/i },
  steckersolar: { titel: 'Steckersolar (Balkonkraftwerk)', icon: '🪟', erkennen: /balkonkraftwerk|steckersolar|stecker-solar/i },
};

/**
 * Schritte je Typ. wann: vor | nach (Inbetriebnahme). frist: Monate nach
 * Inbetriebnahme. nurUeber: nur ab dieser Leistung (kW). antwort: auf
 * Rückmeldung des Netzbetreibers warten (Erinnerung zum Nachhaken).
 */
export const NETZ_SCHRITTE = {
  wallbox: [
    { id: 'anmeldung', titel: 'Beim Netzbetreiber anmelden (vor Inbetriebnahme)', wann: 'vor', hinweis: 'Ladeeinrichtungen sind vor Inbetriebnahme mitzuteilen (§ 19 NAV).' },
    { id: 'zustimmung', titel: 'Zustimmung des Netzbetreibers liegt vor', wann: 'vor', nurUeber: 12, antwort: true, hinweis: 'Über 12 kVA nur nach vorheriger Zustimmung (§ 19 NAV).' },
    { id: 'steuerbar', titel: 'Steuerbare Verbrauchseinrichtung geklärt (§ 14a EnWG)', wann: 'vor', nurUeber: 4.2, hinweis: 'Über 4,2 kW: Steuerung durch den Netzbetreiber, reduziertes Netzentgelt; Steuerbox/Zählerplatz vorbereiten.' },
    { id: 'fertig', titel: 'Inbetriebsetzung gemeldet', wann: 'nach' },
  ],
  pv: [
    { id: 'anmeldung', titel: 'Netzanschlussbegehren beim Netzbetreiber gestellt', wann: 'vor' },
    { id: 'zusage', titel: 'Zusage / Netzverträglichkeit liegt vor', wann: 'vor', antwort: true },
    { id: 'fertig', titel: 'Inbetriebsetzung gemeldet (Protokoll an den Netzbetreiber)', wann: 'nach' },
    { id: 'zaehler', titel: 'Zweirichtungszähler gesetzt', wann: 'nach', antwort: true },
    { id: 'mastr', titel: 'Im Marktstammdatenregister eingetragen', wann: 'nach', frist: 1, hinweis: 'Pflicht des Anlagenbetreibers, spätestens einen Monat nach Inbetriebnahme (MaStRV).' },
    { id: 'mastrNb', titel: 'MaStR-Nummer an den Netzbetreiber gemeldet', wann: 'nach' },
  ],
  speicher: [
    { id: 'anmeldung', titel: 'Beim Netzbetreiber angemeldet', wann: 'vor' },
    { id: 'zusage', titel: 'Zusage des Netzbetreibers liegt vor', wann: 'vor', antwort: true },
    { id: 'steuerbar', titel: 'Steuerbare Verbrauchseinrichtung geklärt (§ 14a EnWG)', wann: 'vor', nurUeber: 4.2 },
    { id: 'fertig', titel: 'Inbetriebsetzung gemeldet', wann: 'nach' },
    { id: 'mastr', titel: 'Im Marktstammdatenregister eingetragen', wann: 'nach', frist: 1, hinweis: 'Speicher sind registrierungspflichtig, spätestens einen Monat nach Inbetriebnahme.' },
  ],
  waermepumpe: [
    { id: 'anmeldung', titel: 'Beim Netzbetreiber angemeldet', wann: 'vor' },
    { id: 'zustimmung', titel: 'Zustimmung des Netzbetreibers liegt vor', wann: 'vor', antwort: true },
    { id: 'steuerbar', titel: 'Steuerbare Verbrauchseinrichtung geklärt (§ 14a EnWG)', wann: 'vor', nurUeber: 4.2 },
    { id: 'fertig', titel: 'Inbetriebsetzung gemeldet', wann: 'nach' },
  ],
  hausanschluss: [
    { id: 'antrag', titel: 'Antrag auf Netzanschluss / Änderung gestellt', wann: 'vor' },
    { id: 'zusage', titel: 'Zusage / Angebot des Netzbetreibers liegt vor', wann: 'vor', antwort: true },
    { id: 'fertig', titel: 'Fertigmeldung / Inbetriebsetzungsauftrag gestellt', wann: 'nach' },
    { id: 'zaehler', titel: 'Zähler gesetzt', wann: 'nach', antwort: true },
  ],
  steckersolar: [
    { id: 'mastr', titel: 'Im Marktstammdatenregister eingetragen (vereinfacht)', wann: 'nach', frist: 1, hinweis: 'Eine Anmeldung beim Netzbetreiber ist nicht mehr nötig, nur die vereinfachte Registrierung im MaStR.' },
  ],
};

export const NACHHAKEN_TAGE = 14;
export const VORLAUF_TAGE = 14;

const istDatum = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const tageZwischen = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const zahl = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : ''; };
const de = (iso) => (istDatum(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

/** Welche Anlagen stecken im Projekt? (Text, Titel, Angebotspositionen) */
export function erkenneAnlagen(p) {
  const text = [p?.titel, p?.beschreibung, ...((p?.angebot?.positionen || p?.ergebnis?.positionen || []).map((x) => `${x.bezeichnung || ''} ${x.beschreibung || ''}`))].join(' ');
  const typen = Object.entries(NETZ_TYPEN).filter(([, t]) => t.erkennen.test(text)).map(([k]) => k);
  // Steckersolar ist keine „PV-Anlage“ im Sinne der Anmeldung
  return typen.includes('steckersolar') ? typen.filter((t) => t !== 'pv') : typen;
}

/** Leistung (kW) aus dem Text raten, z. B. „Wallbox 11 kW“. */
export function leistungAusText(text) {
  const m = String(text || '').match(/(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:kWp|kW|kVA)\b/i);
  return m ? zahl(m[1]) : '';
}

export function neueNetzanmeldung({ id, typ, p = null, netzbetreiber = '' }) {
  if (!NETZ_TYPEN[typ]) throw new Error('Unbekannte Anlagenart.');
  const positionen = (p?.angebot?.positionen || p?.ergebnis?.positionen || []).map((x) => x.bezeichnung || '').join(' ');
  return { id, typ, leistungKw: leistungAusText(`${positionen} ${p?.titel || ''} ${p?.beschreibung || ''}`), netzbetreiber, vorgangsnr: '', zaehlernr: '', mastrNr: '', geraet: '', inbetriebnahme: '', schritte: {}, notiz: '' };
}

export function netzanmeldungAendern(alt, e = {}) {
  return {
    ...alt,
    leistungKw: e.leistungKw === undefined ? alt.leistungKw : zahl(e.leistungKw),
    netzbetreiber: e.netzbetreiber === undefined ? alt.netzbetreiber : String(e.netzbetreiber).trim().slice(0, 120),
    vorgangsnr: e.vorgangsnr === undefined ? alt.vorgangsnr : String(e.vorgangsnr).trim().slice(0, 80),
    zaehlernr: e.zaehlernr === undefined ? alt.zaehlernr : String(e.zaehlernr).trim().slice(0, 60),
    mastrNr: e.mastrNr === undefined ? alt.mastrNr : String(e.mastrNr).trim().toUpperCase().slice(0, 40),
    geraet: e.geraet === undefined ? alt.geraet : String(e.geraet).trim().slice(0, 160),
    inbetriebnahme: e.inbetriebnahme === undefined ? alt.inbetriebnahme : (istDatum(e.inbetriebnahme) ? e.inbetriebnahme : ''),
    notiz: e.notiz === undefined ? alt.notiz : String(e.notiz).trim().slice(0, 1000),
  };
}

/** Schritt abhaken/zurücknehmen. */
export function schrittSetzen(n, schrittId, erledigt, heute) {
  const schritte = { ...(n.schritte || {}) };
  if (erledigt) schritte[schrittId] = { erledigtAm: schritte[schrittId]?.erledigtAm || heute };
  else delete schritte[schrittId];
  return { ...n, schritte };
}

/** Schritte mit Stand: offen/erledigt, Fälligkeit (MaStR), ausgelassen (unter Leistungsgrenze). */
export function netzStand(n, heute) {
  const leistung = Number(n.leistungKw) || 0;
  const schritte = (NETZ_SCHRITTE[n.typ] || []).map((s, i, alle) => {
    const relevant = !s.nurUeber || !leistung || leistung > s.nurUeber;
    const erledigtAm = n.schritte?.[s.id]?.erledigtAm || '';
    const faellig = s.frist && istDatum(n.inbetriebnahme) ? plusMonateDatum(n.inbetriebnahme, s.frist) : '';
    // auf Antwort warten: der Schritt davor ist erledigt, dieser nicht
    const vorher = alle.slice(0, i).reverse().find((x) => !x.nurUeber || !leistung || leistung > x.nurUeber);
    const wartetSeit = s.antwort && !erledigtAm && vorher ? (n.schritte?.[vorher.id]?.erledigtAm || '') : '';
    return {
      ...s, relevant, erledigtAm, faellig,
      ueberfaellig: !!(faellig && !erledigtAm && faellig < heute),
      wartetSeit,
      nachhaken: !!(wartetSeit && tageZwischen(wartetSeit, heute) >= NACHHAKEN_TAGE),
    };
  });
  const relevante = schritte.filter((s) => s.relevant);
  const fertig = relevante.filter((s) => s.erledigtAm).length;
  return { schritte, fertig, gesamt: relevante.length, komplett: fertig === relevante.length, naechster: relevante.find((s) => !s.erledigtAm) || null };
}

/** Erinnerungen für „Braucht dich“. */
export function netzAufgaben(projekte = [], heute) {
  const out = [];
  for (const p of projekte) {
    if (p._geloescht) continue;
    const montage = (p.termine || []).map((t) => t.datum).filter((d) => istDatum(d) && d >= heute).sort()[0] || '';
    for (const n of p.netzanmeldungen || []) {
      const st = netzStand(n, heute);
      if (st.komplett) continue;
      const name = NETZ_TYPEN[n.typ]?.titel || 'Anlage';
      const mastr = st.schritte.find((s) => s.relevant && s.faellig && !s.erledigtAm && tageZwischen(heute, s.faellig) <= 7);
      if (mastr) { out.push({ art: 'netz', projekt: p, titel: `${name}: Marktstammdatenregister ${mastr.ueberfaellig ? 'überfällig' : 'fällig'}`, sub: `bis ${de(mastr.faellig)} · Inbetriebnahme ${de(n.inbetriebnahme)}` }); continue; }
      const warten = st.schritte.find((s) => s.relevant && s.nachhaken);
      if (warten) { out.push({ art: 'netz', projekt: p, titel: `${name}: beim Netzbetreiber nachhaken`, sub: `${warten.titel.replace(/ liegt vor$/, '')} fehlt seit ${tageZwischen(warten.wartetSeit, heute)} Tagen${n.netzbetreiber ? ` · ${n.netzbetreiber}` : ''}` }); continue; }
      const vorOffen = st.schritte.find((s) => s.relevant && s.wann === 'vor' && !s.erledigtAm);
      if (vorOffen && montage && tageZwischen(heute, montage) <= VORLAUF_TAGE) out.push({ art: 'netz', projekt: p, titel: `${name}: Anmeldung vor der Montage klären`, sub: `Montage am ${de(montage)} · offen: ${vorOffen.titel}` });
    }
  }
  return out;
}

/** Übersicht aller offenen Anmeldungen. */
export function netzUebersicht(projekte = [], heute, { alle = false } = {}) {
  const zeilen = [];
  for (const p of projekte) {
    if (p._geloescht) continue;
    for (const n of p.netzanmeldungen || []) {
      const st = netzStand(n, heute);
      if (!alle && st.komplett) continue;
      zeilen.push({ projekt: p, anmeldung: n, stand: st, dringend: st.schritte.some((s) => s.relevant && (s.ueberfaellig || s.nachhaken)) });
    }
  }
  return zeilen.sort((a, b) => (b.dringend - a.dringend) || (a.stand.komplett - b.stand.komplett) || String(a.projekt.titel).localeCompare(String(b.projekt.titel), 'de'));
}

/** Datenblatt als Text zum Kopieren ins Portal des Netzbetreibers. */
export function netzDatenblatt(n, { p = {}, kunde = null, betrieb = {} } = {}) {
  const k = kunde || {};
  const name = [k.firma, [k.vorname, k.nachname].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const adresse = p.ort || [k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const zeilen = [
    ['Anlage', NETZ_TYPEN[n.typ]?.titel],
    ['Leistung', n.leistungKw !== '' && n.leistungKw != null ? `${String(n.leistungKw).replace('.', ',')} kW` : ''],
    ['Gerät / Hersteller', n.geraet],
    ['Anlagenbetreiber', name],
    ['Anlagenanschrift', adresse],
    ['Telefon', k.telefon || k.mobil],
    ['E-Mail', k.email],
    ['Zählernummer', n.zaehlernr],
    ['Netzbetreiber', n.netzbetreiber],
    ['Vorgangsnummer', n.vorgangsnr],
    ['Inbetriebnahme', de(n.inbetriebnahme)],
    ['MaStR-Nummer', n.mastrNr],
    ['Installateur', [betrieb.firmenname, betrieb.inhaber].filter(Boolean).join(', ')],
    ['Installateur-Anschrift', [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
    ['Installateur-Telefon', betrieb.telefon],
    ['Eintrag Installateurverzeichnis', betrieb.installateurNr],
  ];
  return zeilen.filter(([, v]) => v).map(([l, v]) => `${l}: ${v}`).join('\n');
}

