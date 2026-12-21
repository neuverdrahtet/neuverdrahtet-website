// Fahrtenbuch je Fahrzeug: jede Fahrt mit Datum, Kilometerstand bei Beginn
// und Ende, Ziel, Zweck und Geschäftspartner (bei Privatfahrten und dem Weg
// zur Arbeit reichen die Kilometer). Fahrten werden nicht gelöscht, sondern
// storniert; spätere Änderungen werden mit altem Wert, Zeit und Person
// protokolliert. Die Prüfung zeigt Lücken und Überschneidungen im
// Kilometerstand, fehlende Angaben und spät erfasste Fahrten.
// Sammlung „fahrten“. Reine Funktionen, ohne DOM.
import { kundenName, anzeigeTitel } from './logik.js';

export const FAHRT_ARTEN = [['geschaeftlich', 'Geschäftlich', '💼'], ['privat', 'Privat', '🏠'], ['arbeitsweg', 'Wohnung – Betrieb', '🔁']];
export const FAHRT_ART_NAME = Object.fromEntries(FAHRT_ARTEN.map(([k, l]) => [k, l]));
export const ZEITNAH_TAGE = 7; // später erfasste Fahrten werden markiert
export const MAX_KM_FAHRT = 2000;
const MAX_AENDERUNGEN = 50;

// Felder, die das Protokoll bei Änderungen festhält
const PROTOKOLL_FELDER = ['datum', 'abfahrt', 'ankunft', 'kmStart', 'kmEnde', 'art', 'start', 'ziel', 'zweck', 'partner', 'umweg', 'fahrerName', 'projektId'];
export const FELD_NAME = {
  datum: 'Datum', abfahrt: 'Abfahrt', ankunft: 'Ankunft', kmStart: 'km Beginn', kmEnde: 'km Ende', art: 'Art', start: 'Start',
  ziel: 'Ziel', zweck: 'Zweck', partner: 'Geschäftspartner', umweg: 'Umweg', fahrerName: 'Fahrer', projektId: 'Projekt',
};

const text = (v, n) => String(v ?? '').trim().slice(0, n);
const iso = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
const uhr = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ? String(v) : '');
const tage = (von, bis) => Math.round((Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${von}T00:00:00Z`)) / 86400000);

/** Zeitstempel (ISO, UTC) in deutscher Ortszeit: „21.12.2026“ bzw. „21.12.2026, 07:47“. */
export function zeitpunkt(ts, { uhr = false } = {}) {
  const d = new Date(ts);
  if (!ts || Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric', ...(uhr ? { hour: '2-digit', minute: '2-digit' } : {}) });
}

/** Kilometer aus Eingabe („85.000“, „85000“, „85 000“) als ganze Zahl. */
export function kmZahl(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : NaN;
  const s = String(v ?? '').trim().replace(/[\s.]|km/gi, '').replace(',', '.');
  if (!s) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n) : NaN;
}

/**
 * Formular → Fahrt. Entweder kmEnde oder gefahrene km (strecke) angeben.
 * Geschäftliche Fahrten brauchen Ziel und Zweck.
 */
export function fahrt(e = {}, { id = '', alt = {}, jetzt = new Date().toISOString(), uid = '', quelle = 'buero', mitarbeiterId = '' } = {}) {
  const fahrzeugId = text(e.fahrzeugId ?? alt.fahrzeugId, 64);
  if (!fahrzeugId) throw new Error('Bitte ein Fahrzeug wählen.');
  const datum = iso(e.datum);
  if (!datum) throw new Error('Bitte das Datum der Fahrt angeben.');
  const art = FAHRT_ARTEN.some(([k]) => k === e.art) ? e.art : 'geschaeftlich';
  const kmStart = kmZahl(e.kmStart);
  if (!Number.isFinite(kmStart) || kmStart < 0 || kmStart > 5e6) throw new Error('Bitte den Kilometerstand bei Beginn angeben.');
  let kmEnde = kmZahl(e.kmEnde);
  const strecke = kmZahl(e.strecke);
  if (!Number.isFinite(kmEnde) && Number.isFinite(strecke)) kmEnde = kmStart + strecke;
  if (!Number.isFinite(kmEnde)) throw new Error('Bitte den Kilometerstand am Ende oder die gefahrenen km angeben.');
  if (kmEnde <= kmStart) throw new Error('Der Kilometerstand am Ende muss größer sein als bei Beginn.');
  if (kmEnde - kmStart > MAX_KM_FAHRT) throw new Error(`Mehr als ${MAX_KM_FAHRT.toLocaleString('de-DE')} km in einer Fahrt? Bitte die Kilometerstände prüfen.`);
  const abfahrt = uhr(e.abfahrt);
  const ankunft = uhr(e.ankunft);
  const ziel = text(e.ziel, 200);
  const zweck = text(e.zweck, 300);
  if (art === 'geschaeftlich' && !ziel) throw new Error('Bei geschäftlichen Fahrten bitte das Ziel (Ort, Adresse) angeben.');
  if (art === 'geschaeftlich' && !zweck) throw new Error('Bei geschäftlichen Fahrten bitte den Zweck angeben.');
  const neu = {
    id: String(alt.id || id || ''),
    fahrzeugId,
    fahrzeugName: text(e.fahrzeugName ?? alt.fahrzeugName, 120),
    datum, abfahrt, ankunft, kmStart, kmEnde, km: kmEnde - kmStart, art,
    start: text(e.start, 200),
    ziel,
    zweck,
    partner: text(e.partner, 200),
    umweg: text(e.umweg, 300),
    projektId: text(e.projektId, 64),
    fahrerId: text(e.fahrerId, 64),
    fahrerName: text(e.fahrerName, 80),
    quelle: alt.quelle || (quelle === 'mitarbeiter' ? 'mitarbeiter' : 'buero'),
    uid: alt.uid || text(uid, 128),
    erstelltAm: alt.erstelltAm || jetzt,
  };
  if (neu.quelle === 'mitarbeiter') neu.mitarbeiterId = text(alt.mitarbeiterId || mitarbeiterId, 64);
  if (alt.aenderungen) neu.aenderungen = alt.aenderungen;
  if (alt.storniert) Object.assign(neu, { storniert: alt.storniert, stornoGrund: alt.stornoGrund, stornoAm: alt.stornoAm, stornoVon: alt.stornoVon });
  if (alt.uebernommenAm) neu.uebernommenAm = alt.uebernommenAm;
  return neu;
}

/**
 * Änderung einer gespeicherten Fahrt: neue Werte übernehmen, alte Werte der
 * geänderten Felder protokollieren. Ohne Änderung bleibt alles, wie es war.
 */
export function aendereFahrt(alt, eingabe, { von = '', jetzt = new Date().toISOString(), grund = '' } = {}) {
  if (alt.storniert) throw new Error('Diese Fahrt ist storniert und kann nicht mehr geändert werden.');
  const neu = fahrt({ ...eingabe, fahrzeugId: alt.fahrzeugId, fahrzeugName: alt.fahrzeugName }, { alt });
  const vorher = {};
  for (const f of PROTOKOLL_FELDER) if (String(alt[f] ?? '') !== String(neu[f] ?? '')) vorher[f] = alt[f] ?? '';
  if (!Object.keys(vorher).length) return { fahrt: alt, geaendert: false };
  const eintrag = { am: jetzt, von: text(von, 80), vorher, ...(grund ? { grund: text(grund, 200) } : {}) };
  return { fahrt: { ...neu, aenderungen: [eintrag, ...(alt.aenderungen || [])].slice(0, MAX_AENDERUNGEN) }, geaendert: true };
}

/** Storno statt Löschen: die Fahrt bleibt sichtbar, zählt aber nicht mehr. */
export function storniereFahrt(f, { grund = '', von = '', jetzt = new Date().toISOString() } = {}) {
  if (f.storniert) return f;
  const g = text(grund, 200);
  if (!g) throw new Error('Bitte einen Grund für das Stornieren angeben.');
  return { ...f, storniert: true, stornoGrund: g, stornoAm: jetzt, stornoVon: text(von, 80) };
}

// Innerhalb eines Tages entscheidet der Tachostand (Uhrzeiten sind freiwillig)
const reihenfolge = (a, b) => a.datum.localeCompare(b.datum) || a.kmStart - b.kmStart || (a.abfahrt || '').localeCompare(b.abfahrt || '') || (a.erstelltAm || '').localeCompare(b.erstelltAm || '');

/** Gültige Fahrten eines Fahrzeugs in zeitlicher Reihenfolge. */
export function fahrtenVon(fahrten, fahrzeugId, { mitStorno = false } = {}) {
  return (fahrten || []).filter((f) => f && !f._geloescht && f.fahrzeugId === fahrzeugId && (mitStorno || !f.storniert)).sort(reihenfolge);
}

/**
 * Kilometerstand für die nächste Fahrt: Ende der letzten gültigen Fahrt
 * (lückenlos weiter); ohne Fahrten der Stand am Fahrzeug.
 */
export function naechsterKmStand(fahrten, fahrzeug) {
  const letzte = fahrtenVon(fahrten, fahrzeug?.id).pop();
  if (letzte) return letzte.kmEnde;
  return Number(fahrzeug?.km) || '';
}

/**
 * Prüfung eines Fahrzeugs: Lücken (km-Stand springt nach oben) und
 * Überschneidungen (Fahrt beginnt vor dem Ende der vorigen), fehlende Angaben
 * bei geschäftlichen Fahrten, Fahrten in der Zukunft, spät erfasste Fahrten.
 */
export function pruefeFahrten(fahrten, fahrzeugId, { heute = new Date().toISOString().slice(0, 10), zeitnahTage = ZEITNAH_TAGE } = {}) {
  const liste = fahrtenVon(fahrten, fahrzeugId);
  const hinweise = [];
  liste.forEach((f, i) => {
    const vor = liste[i - 1];
    if (vor && f.kmStart > vor.kmEnde) hinweise.push({ art: 'luecke', fahrt: f, vorher: vor, km: f.kmStart - vor.kmEnde, text: `${(f.kmStart - vor.kmEnde).toLocaleString('de-DE')} km fehlen zwischen ${vor.kmEnde.toLocaleString('de-DE')} und ${f.kmStart.toLocaleString('de-DE')}` });
    if (vor && f.kmStart < vor.kmEnde) hinweise.push({ art: 'ueberschneidung', fahrt: f, vorher: vor, km: vor.kmEnde - f.kmStart, text: `Beginnt bei ${f.kmStart.toLocaleString('de-DE')} km, die Fahrt davor endet erst bei ${vor.kmEnde.toLocaleString('de-DE')} km` });
    if (f.art === 'geschaeftlich' && !f.partner && !f.projektId) hinweise.push({ art: 'partner', fahrt: f, text: 'Geschäftspartner fehlt (Kunde, Lieferant oder Behörde)' });
    if (f.datum > heute) hinweise.push({ art: 'zukunft', fahrt: f, text: 'Datum liegt in der Zukunft' });
    const erfasst = String(f.erstelltAm || '').slice(0, 10);
    if (iso(erfasst) && tage(f.datum, erfasst) > zeitnahTage) hinweise.push({ art: 'spaet', fahrt: f, tage: tage(f.datum, erfasst), text: `Erst ${tage(f.datum, erfasst)} Tage nach der Fahrt erfasst` });
  });
  return hinweise;
}

export const HINWEIS_SCHWER = { luecke: true, ueberschneidung: true, zukunft: true, partner: false, spaet: false };

/** Summen für ein Jahr (oder einen Zeitraum): je Art, je Monat und je Projekt. */
export function fahrtenSummen(fahrten, fahrzeugId, { von = '0000-01-01', bis = '9999-12-31' } = {}) {
  const liste = fahrtenVon(fahrten, fahrzeugId).filter((f) => f.datum >= von && f.datum <= bis);
  const s = { anzahl: liste.length, gesamt: 0, geschaeftlich: 0, privat: 0, arbeitsweg: 0, monate: Array.from({ length: 12 }, () => ({ geschaeftlich: 0, privat: 0, arbeitsweg: 0 })), projekte: {} };
  for (const f of liste) {
    s.gesamt += f.km;
    s[f.art] += f.km;
    s.monate[Number(f.datum.slice(5, 7)) - 1][f.art] += f.km;
    if (f.art === 'geschaeftlich' && f.projektId) {
      const p = s.projekte[f.projektId] || (s.projekte[f.projektId] = { km: 0, fahrten: 0 });
      p.km += f.km;
      p.fahrten += 1;
    }
  }
  s.anteilGeschaeftlich = s.gesamt ? Math.round((s.geschaeftlich / s.gesamt) * 1000) / 10 : 0;
  s.kmVon = liste.length ? liste[0].kmStart : '';
  s.kmBis = liste.length ? liste[liste.length - 1].kmEnde : '';
  return s;
}

/** Jahre, in denen ein Fahrzeug Fahrten hat (neueste zuerst), mindestens das aktuelle. */
export function fahrtenJahre(fahrten, fahrzeugId, heute = new Date().toISOString().slice(0, 10)) {
  return [...new Set([heute.slice(0, 4), ...fahrtenVon(fahrten, fahrzeugId, { mitStorno: true }).map((f) => f.datum.slice(0, 4))])].sort().reverse();
}

/**
 * Vorschläge für geschäftliche Fahrten an einem Tag: Projekttermine und
 * gestempelte Zeiten auf Projekten (für den Fahrer), die noch keine Fahrt
 * haben. Reihenfolge nach Uhrzeit, Ziel = Baustellenadresse.
 */
export function fahrtVorschlaege({ datum, projekte = [], kunden = [], zeiten = [], termine = [], fahrten = [], fahrerId = '', fahrzeugId = '' }) {
  const kunde = (id) => kunden.find((k) => k.id === id);
  const kundeName = (k) => (k ? kundenName(k) : '');
  const adresse = (p, k) => p.ort || [k?.strasse, [k?.plz, k?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const amTag = fahrten.filter((f) => !f.storniert && !f._geloescht && f.datum === datum && (!fahrzeugId || f.fahrzeugId === fahrzeugId));
  const schon = new Set(amTag.map((f) => f.projektId).filter(Boolean));
  const schonZiel = new Set(amTag.map((f) => String(f.ziel || '').toLowerCase()).filter(Boolean));
  const out = new Map();
  const add = (p, uhrzeit, zweck) => {
    if (!p || schon.has(p.id)) return;
    const k = kunde(p.kundeId);
    const ziel = adresse(p, k);
    const alt = out.get(p.id);
    if (alt && (alt.uhrzeit || '99') <= (uhrzeit || '99')) return;
    out.set(p.id, { projektId: p.id, uhrzeit: uhrzeit || '', ziel, partner: kundeName(k), zweck: zweck || `Baustelle: ${anzeigeTitel(p)}` });
  };
  for (const p of projekte) {
    if (p._geloescht) continue;
    for (const t of p.termine || []) if (t.datum === datum) add(p, t.von || '', `${t.titel || 'Termin'}: ${anzeigeTitel(p)}`);
  }
  // Plantafel-Termine (mit Projekt oder nur mit Ort), für den Fahrer
  for (const t of termine) {
    if (t._geloescht || String(t.datum || t.start || '').slice(0, 10) !== datum) continue;
    if (fahrerId && !(t.mitarbeiterIds || []).map(String).includes(String(fahrerId))) continue;
    const p = t.kiProjektId && projekte.find((x) => x.id === t.kiProjektId);
    if (p && !p._geloescht) { add(p, t.uhrzeit || '', t.titel ? `${t.titel}: ${anzeigeTitel(p)}` : ''); continue; }
    const ziel = String(t.ort || '').trim();
    if (!ziel || schonZiel.has(ziel.toLowerCase()) || out.has(`ort:${ziel}`)) continue;
    out.set(`ort:${ziel}`, { projektId: '', uhrzeit: t.uhrzeit || '', ziel, partner: '', zweck: t.titel || 'Termin' });
  }
  for (const z of zeiten) {
    if (z._geloescht || z.datum !== datum || !z.projektId || (fahrerId && z.mitarbeiterId !== fahrerId)) continue;
    const p = projekte.find((x) => x.id === z.projektId);
    if (p && !p._geloescht) add(p, z.startzeit || '', z.taetigkeit ? `${z.taetigkeit}: ${anzeigeTitel(p)}` : '');
  }
  return [...out.values()].sort((a, b) => (a.uhrzeit || '99').localeCompare(b.uhrzeit || '99'));
}

const csvFeld = (v) => {
  const s = String(v ?? '');
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV fürs Steuerbüro (Semikolon, deutsches Datum), inkl. stornierter Fahrten und Änderungen. */
export function fahrtenCsv(fahrten, fahrzeugId, { von = '0000-01-01', bis = '9999-12-31', projektName = () => '' } = {}) {
  const d = (x) => (x ? `${x.slice(8, 10)}.${x.slice(5, 7)}.${x.slice(0, 4)}` : '');
  const kopf = ['Datum', 'Abfahrt', 'Ankunft', 'km Beginn', 'km Ende', 'km', 'Art', 'Start', 'Ziel', 'Zweck', 'Geschäftspartner', 'Projekt', 'Umweg', 'Fahrer', 'Erfasst am', 'Änderungen', 'Storniert'];
  const zeilen = fahrtenVon(fahrten, fahrzeugId, { mitStorno: true }).filter((f) => f.datum >= von && f.datum <= bis).map((f) => [
    d(f.datum), f.abfahrt, f.ankunft, f.kmStart, f.kmEnde, f.km, FAHRT_ART_NAME[f.art] || f.art, f.start, f.ziel, f.zweck, f.partner, f.projektId ? projektName(f.projektId) : '', f.umweg, f.fahrerName,
    zeitpunkt(f.erstelltAm),
    (f.aenderungen || []).map((a) => `${zeitpunkt(a.am, { uhr: true })} ${a.von}: ${Object.entries(a.vorher).map(([k, v]) => `${FELD_NAME[k] || k} vorher ${v === '' ? '(leer)' : v}`).join(', ')}`).join(' | '),
    f.storniert ? `ja (${f.stornoGrund})` : '',
  ]);
  return `\ufeff${[kopf, ...zeilen].map((z) => z.map(csvFeld).join(';')).join('\r\n')}\r\n`;
}
