// Mitarbeiter-Zugang: Werkora-Konten mit der Rolle „mitarbeiter“ (oder
// „techniker“) sehen nur ein Baustellenblatt der Projekte, denen sie
// zugeteilt sind – ohne Preise, Angebote und Rechnungen. Sie melden
// Tagebuch, Mängel, Checkliste, Fotos und Notizen; das Büro übernimmt die
// Meldungen ins Projekt. Reine Logik ohne DOM, in Node testbar.
import { gefahrstoffeFuerBaustelle } from './gefahrstoffe.js';
import { fsMeldung, fsText } from './fuehrerschein.js';
import { abschottungMeldung, abschottungText, abschottungUebernehmen } from './abschottung.js';
import { notlichtMeldung, NL_PRUEF } from './notlicht.js';
import { tagebuchEintrag, mitTagebuch, mangel, checklistePunkte, hakeCheckliste, akteEintrag, kundenName, anzeigeTitel } from './logik.js';
import { ablaufFuerBaustelle, freieTage } from './bauzeitenplan.js';
import { regiebericht } from './regie.js';
import { fortschrittUebernehmen, fortschrittMeldung } from './leistungsstand.js';
import { materialAusNotiz, materialText, anforderung, anforderungenFuerTeam, restAusNotiz, restText, restEintrag } from './materialanforderung.js';
import { pflichtfotosFuerBaustelle, mitPflichtfoto } from './pflichtfotos.js';
import { messung, messText, messEintrag } from './messwerte.js';
import { uebergabe, uebergabeText, uebergabeEintrag, alsGelesen, uebergabenFuerTeam, GELESEN_PRAEFIX } from './uebergabe.js';
import { werkzeugMeldung, werkzeugText } from './werkzeugausgabe.js';
import { abfahrtKontrolle, abfahrtText } from './abfahrt.js';
import { berichtAusEingabe, wocheText } from './berichtsheft.js';
import { auslageAusEingabe, auslageText } from './auslagen.js';
import { sicherheitsCheck, sicherheitText, sicherheitEintrag } from './sicherheit.js';
import { tauschWunsch, tauschText } from './notdienst.js';
import { schadenAusEingabe, schadenText, schadenEintrag } from './schaden.js';
import { rueckgabeMeldung, rueckgabeText, schluesselFuerBaustelle } from './schluessel.js';
import { psaWunsch, psaWunschText } from './psa.js';
import { einarbeitungMeldung } from './einarbeitung.js';
import { ideeAusEingabe, ideeText } from './ideen.js';
import { entsorgungAusEingabe, entsorgungText, entsorgungUebernehmen } from './entsorgung.js';
import { vorbereitungAusEingabe, gespraechText } from './gespraeche.js';
import { reservierungAusEingabe, reservierungText } from './reservierung.js';
import { zugangFuer } from './zugangshinweise.js';
import { inventurMeldung, inventurText } from './inventur.js';
import { geraeteMeldung, geraeteText, geraeteAusMeldung, geraeteFuerBaustelle } from './geraetevorort.js';
import { schulungWunsch, schulungWunschText } from './weiterbildung.js';
import { wochenzettelPruefen } from './wochenzettel.js';
import { zusatzAusNotiz, zusatzText, zusatzEintrag, zusaetzeFuerTeam, abnahmeMeldung, abnahmeAusMeldung, abnahmeUebernehmen, ABNAHME_PRAEFIX } from './zusatzabnahme.js';

export const MITARBEITER_ROLLEN = ['mitarbeiter', 'techniker'];
import { raumbuchFuerBaustelle, hakeRaumbuch, PRAEFIX as RB_PRAEFIX } from './raumbuch.js';
import { altbauFuerBaustelle, hakeAltbau, PRAEFIX as AB_PRAEFIX } from './altbau.js';
import { packlisteFuerBaustelle, hakePackliste, PRAEFIX as PL_PRAEFIX } from './packliste.js';
import { anleitungFuerBaustelle, hakeAnleitung, PRAEFIX as AN_PRAEFIX } from './arbeitsanleitungen.js';
import { nichtAngetroffenMeldung, nichtAngetroffenText, nichtAngetroffenUebernehmen } from './nichtangetroffen.js';
export const MELDUNG_ARTEN = {
  tagebuch: 'Bautagebuch',
  mangel: 'Mangel',
  mangelErledigt: 'Mangel erledigt',
  check: 'Checkliste',
  foto: 'Foto',
  notiz: 'Notiz',
  regie: 'Regiebericht',
};

const text = (t, max = 2000) => String(t ?? '').trim().slice(0, max);

/** Ob ein Konto nur den Mitarbeiter-Zugang bekommt. */
export function istMitarbeiterRolle(rolle) {
  return MITARBEITER_ROLLEN.includes(rolle?.role);
}

/**
 * Baustellenblatt für das Team: nur, was auf der Baustelle gebraucht wird.
 * Keine Preise, keine Beträge, keine Belege.
 */
export function baustelleAusProjekt(p, kunde = null, betrieb = {}, { jetzt = new Date().toISOString() } = {}) {
  const positionen = (p.angebot?.positionen || p.ergebnis?.positionen || []).map((x) => ({
    bezeichnung: text(x.bezeichnung, 200),
    beschreibung: text(x.beschreibung, 600),
    menge: Number(x.menge) || 0,
    einheit: text(x.einheit, 20),
  }));
  return {
    id: p.id,
    projektId: p.id,
    mitarbeiterIds: [...new Set((p.mitarbeiterIds || []).map(String).filter(Boolean))],
    titel: anzeigeTitel(p),
    beschreibung: text(p.beschreibung, 2000),
    firma: text(betrieb?.firmenname, 120),
    ort: text(p.ort || [kunde?.strasse, [kunde?.plz, kunde?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '), 200),
    kunde: kunde ? {
      name: kundenName(kunde),
      ansprechpartner: [kunde.vorname, kunde.nachname].filter(Boolean).join(' '),
      telefon: text(kunde.telefon || kunde.mobil, 40),
      mobil: text(kunde.mobil, 40),
      strasse: text(kunde.strasse, 120), plz: text(kunde.plz, 10), ort: text(kunde.ort, 80),
    } : null,
    termine: (p.termine || []).map((t) => ({ id: t.id, datum: t.datum, von: t.von || '', bis: t.bis || '', titel: t.titel || '', notiz: t.notiz || '' })),
    leistungen: positionen,
    checkliste: checklistePunkte(p, betrieb).map((c) => ({ id: c.id, text: c.text, erledigt: c.erledigt })),
    raumbuch: raumbuchFuerBaustelle(p),
    altbau: altbauFuerBaustelle(p),
    packliste: packlisteFuerBaustelle(p, betrieb),
    // Arbeitsanleitung je Gewerk: Schritt für Schritt zum Abhaken
    anleitung: anleitungFuerBaustelle(p, betrieb),
    anleitungSperre: !!betrieb?.anleitungAbnahmeSperre,
    tagebuch: (p.tagebuch || []).slice(-30).map((e) => ({ id: e.id, datum: e.datum, arbeiten: e.arbeiten, besonderheiten: e.besonderheiten || '', anwesend: e.anwesend || '' })),
    maengel: (p.maengel || []).map((m) => ({ id: m.id, text: m.text, ort: m.ort || '', frist: m.frist || '', status: m.status })),
    // Materialanforderungen mit Stand (offen, bestellt, geliefert, erledigt)
    material: anforderungenFuerTeam(p),
    // Pflichtfotos je Auftragsart (Checkliste, ein Foto hakt den Punkt ab)
    pflichtfotos: pflichtfotosFuerBaustelle(p, betrieb),
    // Zusatzarbeiten von der Baustelle mit Stand (offen, angeboten, beauftragt …)
    zusaetze: zusaetzeFuerTeam(p),
    // Abnahme schon gemacht? (dann kein zweites Mal in der App)
    abnahme: p.abnahme ? { datum: p.abnahme.datum, name: text(p.abnahme.unterschrift?.name, 100), maengel: !!p.abnahme.maengel } : null,
    // Schichtübergabe: die letzten Übergaben mit „gelesen von“
    uebergaben: uebergabenFuerTeam(p),
    // Bauzeitenplan: wer wann was macht (ohne Notizen des Büros)
    ablauf: p.bauzeitenplan?.start ? ablaufFuerBaustelle(p.bauzeitenplan, { frei: freieTage(p.bauzeitenplan.start, betrieb?.bundesland) }) : [],
    // Stempeln mit Ortung (Einstellung des Betriebs) und Lage der Baustelle
    ortung: !!betrieb?.stempelOrtung,
    // QR-Aushang zum Stempeln: nur Codes mit diesem Schlüssel gelten
    qr: /^[\w-]{16,64}$/.test(p.stempelQr || '') ? p.stempelQr : '',
    // Zugangshinweise (Hund, Klingel, Zählerschrank …) und wo die Kundenschlüssel liegen
    zugang: zugangFuer(kunde, p),
    schluessel: schluesselFuerBaustelle(kunde),
    // Offene Geräteprüfungen (ortsveränderliche Geräte) zum Erfassen vor Ort
    geraete: geraeteFuerBaustelle(p),
    // Gefahrstoffe laut Leistungen/Material mit Betriebsanweisung (Gefahrstoffverzeichnis im Büro)
    gefahrstoffe: gefahrstoffeFuerBaustelle(p, betrieb),
    geo: Number.isFinite(p.geo?.lat) && Number.isFinite(p.geo?.lng) ? { lat: p.geo.lat, lng: p.geo.lng } : null,
    aktualisiertAm: jetzt,
  };
}

/** Eine Meldung von der Baustelle (wird geprüft, damit nur Sinnvolles ankommt). */
// Sprache freier Texte (Sprachbefehl in der App-Sprache): das Büro übersetzt beim Übernehmen
const MELDUNG_SPRACHEN = ['en', 'pl', 'ro', 'tr', 'ru', 'uk', 'hr'];
const spracheVon = (daten) => (MELDUNG_SPRACHEN.includes(daten?.sprache) ? { sprache: daten.sprache } : {});

export function meldung({ id, projektId, mitarbeiterId, uid, name = '', art, daten = {}, jetzt = new Date().toISOString() }) {
  if (!MELDUNG_ARTEN[art]) throw new Error('Unbekannte Meldung.');
  if (!projektId || !mitarbeiterId || !uid) throw new Error('Meldung ohne Projekt oder Mitarbeiter.');
  let d;
  if (art === 'tagebuch') {
    const e = tagebuchEintrag({ id: id, datum: daten.datum, arbeiten: daten.arbeiten, besonderheiten: daten.besonderheiten, wetter: daten.wetter, temperatur: daten.temperatur });
    d = { datum: e.datum, arbeiten: e.arbeiten, besonderheiten: e.besonderheiten, wetter: e.wetter, temperatur: e.temperatur, ...spracheVon(daten) };
  } else if (art === 'mangel') {
    const m = mangel({ id, text: daten.text, ort: daten.ort });
    d = { text: m.text, ort: m.ort, ...spracheVon(daten) };
  } else if (art === 'mangelErledigt') {
    if (!daten.mangelId) throw new Error('Welcher Mangel?');
    d = { mangelId: String(daten.mangelId) };
  } else if (art === 'check') {
    if (!daten.punktId) throw new Error('Welcher Punkt?');
    d = { punktId: String(daten.punktId), an: !!daten.an };
  } else if (art === 'foto') {
    if (!daten.url) throw new Error('Foto fehlt.');
    d = { url: String(daten.url), pfad: String(daten.pfad || ''), name: text(daten.name, 120) || 'Foto', mime: text(daten.mime, 60), groesse: Number(daten.groesse) || 0, notiz: text(daten.notiz, 500), ...(/^pf-[\w-]{1,40}$/.test(daten.pflicht || '') ? { pflicht: daten.pflicht } : {}) };
  } else if (art === 'regie') {
    const r = regiebericht(daten, { id, quelle: 'team', erstelltVon: name });
    if (!r.unterschrift) throw new Error('Bitte den Kunden unterschreiben lassen.');
    d = { datum: r.datum, arbeiten: r.arbeiten, lohn: r.lohn, material: r.material, unterschrift: r.unterschrift };
  } else if (daten.messung) {
    const ms = messung(daten.messung);
    d = { text: messText(ms), messung: ms };
  } else if (daten.uebergabe) {
    const u = uebergabe(daten.uebergabe);
    d = { text: uebergabeText(u), uebergabe: u, ...spracheVon(daten) };
  } else if (daten.uebergabeGelesen) {
    d = { text: GELESEN_PRAEFIX, uebergabeGelesen: String(daten.uebergabeGelesen).slice(0, 64) };
  } else if (daten.werkzeug) {
    const w = werkzeugMeldung(daten.werkzeug);
    d = { text: werkzeugText(w), werkzeug: w };
  } else if (daten.abfahrt) {
    const k = abfahrtKontrolle(daten.abfahrt, { heute: jetzt.slice(0, 10) });
    d = { text: abfahrtText(k), abfahrt: k };
  } else if (daten.berichtsheft) {
    const b = berichtAusEingabe(daten.berichtsheft);
    d = { text: `📒 Berichtsheft ${wocheText(b.woche)}`, berichtsheft: b };
  } else if (daten.fuehrerschein) {
    const f = fsMeldung(daten.fuehrerschein);
    d = { text: fsText(), fuehrerschein: f };
  } else if (daten.auslage) {
    const a = auslageAusEingabe(daten.auslage, { heute: jetzt.slice(0, 10) });
    d = { text: auslageText(a), auslage: a };
  } else if (daten.sicherheit) {
    const c = sicherheitsCheck(daten.sicherheit, { jetzt });
    d = { text: sicherheitText(c), sicherheit: c };
  } else if (daten.notdienstTausch) {
    const t = tauschWunsch(daten.notdienstTausch);
    d = { text: tauschText(t), notdienstTausch: t };
  } else if (daten.schaden) {
    const sd = schadenAusEingabe(daten.schaden, { heute: jetzt.slice(0, 10) });
    d = { text: schadenText(sd), schaden: sd };
  } else if (daten.schluesselRueckgabe) {
    const r = rueckgabeMeldung(daten.schluesselRueckgabe);
    d = { text: rueckgabeText(r, { nr: String(daten.schluesselNr || '').slice(0, 20) }), schluesselRueckgabe: r };
  } else if (daten.psaWunsch) {
    const w = psaWunsch(daten.psaWunsch);
    d = { text: psaWunschText(w), psaWunsch: w };
  } else if (daten.einarbeitung) {
    const e = einarbeitungMeldung(daten.einarbeitung);
    d = { text: `🧭 Einarbeitung: ${String(daten.punktText || e.punktId).slice(0, 200)} erledigt`, einarbeitung: e };
  } else if (daten.idee) {
    const i = ideeAusEingabe(daten.idee);
    d = { text: ideeText(i), idee: i };
  } else if (daten.entsorgung) {
    const x = entsorgungAusEingabe(daten.entsorgung, { heute: jetzt.slice(0, 10) });
    d = { text: entsorgungText(x), entsorgung: x };
  } else if (daten.gespraech) {
    const v = vorbereitungAusEingabe(daten.gespraech);
    d = { text: gespraechText(String(daten.gespraechArt || '')), gespraech: v };
  } else if (daten.reservierung) {
    const r = reservierungAusEingabe(daten.reservierung, { heute: jetzt.slice(0, 10) });
    if (!r.geraetId) throw new Error('Welches Gerät?');
    d = { text: reservierungText(text(daten.geraetName, 80) || 'Gerät', r), reservierung: r };
  } else if (daten.abschottung) {
    // Brandschutz-Abschottung: Ort, System, Zulassung, Schild-Nr., Fotos – landet am Projekt
    const x = abschottungMeldung(daten.abschottung);
    d = { text: abschottungText(x), abschottung: x };
  } else if (daten.notlicht) {
    // Prüfung der Sicherheitsbeleuchtung beim Kunden – landet im Prüfbuch der Anlage
    const x = notlichtMeldung(daten.notlicht);
    d = { text: `🔦 Notlicht: ${NL_PRUEF[x.art].titel} – ${x.defekte.length ? `defekt: ${x.defekte.join(', ')}` : 'alle Leuchten in Ordnung'}${x.dauerMin !== null ? ` · Betriebsdauer ${x.dauerMin} Min.` : ''}`, notlicht: x };
  } else if (daten.nichtAngetroffen) {
    // Kunde nicht angetroffen: Uhrzeit, Wartezeit, Fotos – das Büro entscheidet über Ausfallrechnung oder neuen Termin
    const x = nichtAngetroffenMeldung(daten.nichtAngetroffen);
    d = { text: nichtAngetroffenText(x), nichtAngetroffen: x };
  } else if (daten.inventur) {
    const x = inventurMeldung(daten.inventur);
    d = { text: inventurText(x), inventur: x };
  } else if (daten.geraete) {
    const x = geraeteMeldung(daten.geraete);
    d = { text: geraeteText(x), geraete: x };
  } else if (daten.schulungWunsch) {
    const w = schulungWunsch(daten.schulungWunsch);
    d = { text: schulungWunschText(w), schulungWunsch: w };
  } else if (daten.wochenzettel) {
    const w = wochenzettelPruefen(daten.wochenzettel);
    d = { text: text(daten.text) || `Wochenzettel ab ${w.montag} bestätigt`, wochenzettel: w };
  } else if (daten.fortschritt) {
    // Leistungsstand von der Baustelle: Prozent und Kurztext geprüft
    const f = fortschrittMeldung(daten.fortschritt);
    d = { text: text(daten.text) || f.text, fortschritt: f.fortschritt };
  } else if (daten.abnahme || String(daten.text || '').startsWith(ABNAHME_PRAEFIX)) {
    // Abnahme mit Unterschrift: Text für die Akte plus geprüfte Daten
    d = abnahmeMeldung(daten.abnahme || {});
  } else {
    const t = text(daten.text);
    if (!t) throw new Error('Bitte einen Text eingeben.');
    d = { text: t, ...spracheVon(daten) };
  }
  return { id: String(id), projektId: String(projektId), mitarbeiterId: String(mitarbeiterId), uid: String(uid), name: text(name, 80), art, daten: d, am: jetzt };
}

/**
 * Übernimmt Meldungen ins Projekt. Liefert { projekt, akte: [neue Akte-Einträge], uebernommen, werkzeug }.
 * werkzeug: Scan-Meldungen (nehmen/zurück), die das Büro ins Inventar bucht.
 * extern: Abfahrtskontrollen und Berichtshefte (Fahrzeug bzw. Mitarbeiterakte).
 * Reihenfolge nach Zeitpunkt; doppelte Meldungen (gleiche ID) zählen einmal.
 */
export function meldungenAnwenden(projekt, meldungen, { neueId }) {
  let p = projekt;
  const akte = [];
  let uebernommen = 0;
  const werkzeug = [];
  const extern = [];
  const gesehen = new Set(p.meldungenUebernommen || []);
  for (const m of [...meldungen].sort((a, b) => String(a.am).localeCompare(String(b.am)))) {
    if (m.projektId !== p.id || gesehen.has(m.id)) continue;
    gesehen.add(m.id);
    const von = m.name ? ` (${m.name})` : '';
    try {
      if (m.art === 'tagebuch') {
        const e = tagebuchEintrag({ id: m.id, ...m.daten, anwesend: m.name || '' });
        p = mitTagebuch(p, e);
      } else if (m.art === 'mangel') {
        p = { ...p, maengel: [...(p.maengel || []), { ...mangel({ id: m.id, text: m.daten.text, ort: m.daten.ort }), quelle: 'team', gemeldetVon: m.name || '' }] };
      } else if (m.art === 'mangelErledigt') {
        p = { ...p, maengel: (p.maengel || []).map((x) => (x.id === m.daten.mangelId && x.status !== 'erledigt' ? { ...x, status: 'erledigt', erledigtAm: String(m.am).slice(0, 10) } : x)) };
      } else if (m.art === 'check') {
        const pid = String(m.daten.punktId);
        p = pid.startsWith(AN_PRAEFIX) ? hakeAnleitung(p, pid, m.daten.an, { am: new Date(m.am || Date.now()).toISOString(), von: m.name || '' }) : pid.startsWith(PL_PRAEFIX) ? hakePackliste(p, pid, m.daten.an, { am: new Date(m.am || Date.now()).toISOString(), von: m.name || '' }) : pid.startsWith(RB_PRAEFIX) ? hakeRaumbuch(p, pid, m.daten.an, new Date(m.am)) : pid.startsWith(AB_PRAEFIX) ? hakeAltbau(p, pid, m.daten.an, new Date(m.am), m.name || '') : hakeCheckliste(p, pid, m.daten.an, new Date(m.am));
      } else if (m.art === 'foto') {
        const e = akteEintrag({
          id: neueId(), art: 'foto', projektId: p.id, kundeId: p.kundeId || '', name: m.daten.notiz ? `${m.daten.name} – ${m.daten.notiz}` : `${m.daten.name}${von}`,
          mime: m.daten.mime, groesse: m.daten.groesse, pfad: m.daten.pfad, url: m.daten.url, jetzt: m.am,
        });
        akte.push(e);
        if (m.daten.pflicht) p = mitPflichtfoto(p, m.daten.pflicht, { akteId: e.id, url: m.daten.url, am: m.am, von: m.name || '' });
      } else if (m.art === 'regie') {
        if (!(p.regieberichte || []).some((r) => r.id === m.id)) {
          const r = regiebericht(m.daten, { id: m.id, quelle: 'team', erstelltVon: m.name || '', jetzt: m.am });
          p = { ...p, regieberichte: [...(p.regieberichte || []), r] };
        }
      } else if (m.art === 'notiz' && m.daten.messung) {
        // Messwerte: warten im Projekt aufs Übernehmen ins Prüfprotokoll
        if (!(p.messungen || []).some((x) => x.id === m.id)) p = { ...p, messungen: [...(p.messungen || []), messEintrag(m, m.daten.messung)] };
      } else if (m.art === 'notiz' && m.daten.uebergabe) {
        if (!(p.uebergaben || []).some((x) => x.id === m.id)) p = { ...p, uebergaben: [...(p.uebergaben || []), uebergabeEintrag(m, m.daten.uebergabe)] };
        akte.push(akteEintrag({ id: neueId(), art: 'notiz', projektId: p.id, kundeId: p.kundeId || '', text: `${m.daten.text}${von}`, jetzt: m.am }));
      } else if (m.art === 'notiz' && m.daten.uebergabeGelesen) {
        p = alsGelesen(p, m.daten.uebergabeGelesen, { mitarbeiterId: m.mitarbeiterId, name: m.name, am: m.am });
      } else if (m.art === 'notiz' && m.daten.fortschritt) {
        // Runde 16: Leistungsstand von der Baustelle – fürs Abschlag nach Leistungsstand
        p = fortschrittUebernehmen(p, m) || p;
        akte.push(akteEintrag({ id: neueId(), art: 'notiz', projektId: p.id, kundeId: p.kundeId || '', text: `${m.daten.text}${von}`, jetzt: m.am }));
      } else if (m.art === 'notiz' && m.daten.werkzeug) {
        werkzeug.push(m);
      } else if (m.art === 'notiz' && m.daten.sicherheit) {
        if (!(p.sicherheitschecks || []).some((x) => x.id === m.id)) p = { ...p, sicherheitschecks: [...(p.sicherheitschecks || []), sicherheitEintrag(m)].slice(-100) };
        akte.push(akteEintrag({ id: neueId(), art: 'notiz', projektId: p.id, kundeId: p.kundeId || '', text: `${m.daten.text}${von}`, jetzt: m.am }));
      } else if (m.art === 'notiz' && m.daten.schaden) {
        if (!(p.schaeden || []).some((x) => x.id === m.id)) p = { ...p, schaeden: [...(p.schaeden || []), schadenEintrag(m)].slice(-100) };
        akte.push(akteEintrag({ id: neueId(), art: 'notiz', projektId: p.id, kundeId: p.kundeId || '', text: `${m.daten.text}${von}\n${m.daten.schaden.hergang}`, jetzt: m.am }));
        (m.daten.schaden.fotos || []).forEach((f, i) => akte.push(akteEintrag({ id: neueId(), art: 'foto', projektId: p.id, kundeId: p.kundeId || '', name: `Schaden ${i + 1} – ${m.daten.schaden.was}`.slice(0, 120), mime: 'image/jpeg', pfad: f.pfad, url: f.url, jetzt: m.am })));
      } else if (m.art === 'notiz' && m.daten.entsorgung) {
        p = entsorgungUebernehmen(p, m);
        (m.daten.entsorgung.fotos || []).forEach((f, i) => akte.push(akteEintrag({ id: neueId(), art: 'foto', projektId: p.id, kundeId: p.kundeId || '', name: `Entsorgungsnachweis ${i + 1}${von}`.slice(0, 120), mime: 'image/jpeg', pfad: f.pfad, url: f.url, jetzt: m.am })));
      } else if (m.art === 'notiz' && m.daten.abschottung) {
        p = abschottungUebernehmen(p, m);
        akte.push(akteEintrag({ id: neueId(), art: 'notiz', projektId: p.id, kundeId: p.kundeId || '', text: `${m.daten.text}${von}`, jetzt: m.am }));
        (m.daten.abschottung.fotos || []).forEach((f, i) => akte.push(akteEintrag({ id: neueId(), art: 'foto', projektId: p.id, kundeId: p.kundeId || '', name: `Abschottung ${m.daten.abschottung.ort} ${i + 1}`.slice(0, 120), mime: 'image/jpeg', pfad: f.pfad, url: f.url, jetzt: m.am })));
      } else if (m.art === 'notiz' && m.daten.nichtAngetroffen) {
        p = nichtAngetroffenUebernehmen(p, m);
        akte.push(akteEintrag({ id: neueId(), art: 'notiz', projektId: p.id, kundeId: p.kundeId || '', text: `${m.daten.text}${von}`, jetzt: m.am }));
        (m.daten.nichtAngetroffen.fotos || []).forEach((f, i) => akte.push(akteEintrag({ id: neueId(), art: 'foto', projektId: p.id, kundeId: p.kundeId || '', name: `Nicht angetroffen ${i + 1}${von}`.slice(0, 120), mime: 'image/jpeg', pfad: f.pfad, url: f.url, jetzt: m.am })));
      } else if (m.art === 'notiz' && m.daten.geraete) {
        p = geraeteAusMeldung(p, m.daten.geraete, { neueId, pruefer: m.name || '' });
        akte.push(akteEintrag({ id: neueId(), art: 'notiz', projektId: p.id, kundeId: p.kundeId || '', text: `${m.daten.text}${von}`, jetzt: m.am }));
      } else if (m.art === 'notiz' && (m.daten.notlicht || m.daten.abfahrt || m.daten.berichtsheft || m.daten.fuehrerschein || m.daten.auslage || m.daten.notdienstTausch || m.daten.schluesselRueckgabe || m.daten.psaWunsch || m.daten.einarbeitung || m.daten.idee || m.daten.gespraech || m.daten.reservierung || m.daten.inventur || m.daten.schulungWunsch || m.daten.wochenzettel)) {
        // Abfahrtskontrolle (Fahrzeug) und Berichtsheft (Mitarbeiterakte) bucht das Büro außerhalb des Projekts
        extern.push(m);
      } else if (m.art === 'notiz' && materialAusNotiz(m.daten.text)) {
        // Materialanforderung: eigene Liste im Projekt statt Notiz
        if (!(p.materialanforderungen || []).some((x) => x.id === m.id)) p = { ...p, materialanforderungen: [...(p.materialanforderungen || []), anforderung(m, materialAusNotiz(m.daten.text))] };
      } else if (m.art === 'notiz' && zusatzAusNotiz(m.daten.text)) {
        // Zusatzarbeit: Liste im Projekt, das Büro macht einen Nachtrag daraus
        if (!(p.zusatzarbeiten || []).some((x) => x.id === m.id)) p = { ...p, zusatzarbeiten: [...(p.zusatzarbeiten || []), zusatzEintrag(m, zusatzAusNotiz(m.daten.text))] };
      } else if (m.art === 'notiz' && abnahmeAusMeldung(m)) {
        // Abnahme mit Kundenunterschrift; gibt es schon eine, bleibt es eine Notiz in der Akte
        const neu = abnahmeUebernehmen(p, m, abnahmeAusMeldung(m));
        if (neu) p = neu;
        else akte.push(akteEintrag({ id: neueId(), art: 'notiz', projektId: p.id, kundeId: p.kundeId || '', text: `${m.daten.text}${von} – zweite Abnahme, nicht übernommen`, jetzt: m.am }));
      } else if (m.art === 'notiz' && restAusNotiz(m.daten.text)) {
        // Restmaterial: Liste im Projekt, das Büro bucht zurück
        if (!(p.restmaterial || []).some((x) => x.id === m.id)) p = { ...p, restmaterial: [...(p.restmaterial || []), restEintrag(m, restAusNotiz(m.daten.text))] };
      } else if (m.art === 'notiz') {
        akte.push(akteEintrag({ id: neueId(), art: 'notiz', projektId: p.id, kundeId: p.kundeId || '', text: `${m.daten.text}${von}`, jetzt: m.am }));
      } else continue;
      uebernommen += 1;
    } catch (err) {
      console.warn('Meldung nicht übernommen:', m.id, err?.message);
    }
  }
  // Die letzten IDs merken, damit eine doppelt zugestellte Meldung nicht zweimal zählt.
  return { projekt: { ...p, meldungenUebernommen: [...gesehen].slice(-200) }, akte, uebernommen, werkzeug, extern };
}

// Texte für Push-Benachrichtigungen (siehe push.js)
/** Text einer Baustellen-Meldung fürs Büro. */
export function meldungPush(m, { titel = '', text = '' } = {}) {
  return {
    titel: `👷 ${m.name || 'Mitarbeiter'}: ${m.art === 'notiz' && m.daten?.abnahme ? 'Abnahme ✍' : m.art === 'notiz' && zusatzAusNotiz(m.daten?.text) ? 'Zusatzarbeit'
      : m.art === 'notiz' && m.daten?.messung ? 'Messwerte 📏' : m.art === 'notiz' && m.daten?.uebergabe ? 'Übergabe 🤝' : m.art === 'notiz' && m.daten?.werkzeug ? 'Werkzeug 🧰' : MELDUNG_ARTEN[m.art] || 'Meldung'}`,
    text: [titel, text].filter(Boolean).join(' · '),
    url: `#/p/${encodeURIComponent(m.projektId || '')}`,
  };
}

/** Einplanung: Text für die eingeplanten Mitarbeiter. */
export function einplanungPush({ datum, von = '', titel = '', ort = '' }) {
  const tag = datum ? new Date(`${datum}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }) : '';
  return { titel: `📅 Eingeplant: ${[tag, von ? `${von} Uhr` : ''].filter(Boolean).join(', ')}`, text: [titel, ort].filter(Boolean).join(' · '), url: '#/' };
}

/** Adresse im QR-Aushang: App-Seite mit #/stempel/<projekt>/<schlüssel>. */
export const stempelQrUrl = (basis, projektId, qr) => new URL(`#/stempel/${encodeURIComponent(projektId)}/${encodeURIComponent(qr)}`, basis).href;

/** Liest projektId und Schlüssel aus einem gescannten QR-Text (oder null). */
export function stempelQrLesen(text) {
  const m = String(text || '').match(/#\/stempel\/([\w-]{1,64})\/([\w-]{16,64})(?:$|[/?])/);
  return m ? { projektId: m[1], qr: m[2] } : null;
}

/** Freie Texte einer Meldung, die ins Deutsche übersetzt werden sollen: [[feld, text], …]. */
export function zuUebersetzen(m) {
  const d = m?.daten || {};
  if (!MELDUNG_SPRACHEN.includes(d.sprache) || d.uebersetzt) return [];
  if (m.art === 'notiz') {
    if (d.abnahme || d.messung || d.werkzeug || d.uebergabeGelesen) return [];
    if (d.uebergabe) return [['uebergabe', d.uebergabe.stand], ...d.uebergabe.offen.map((x, i) => [`offen${i}`, x]), ...(d.uebergabe.wo ? [['wo', d.uebergabe.wo]] : [])].filter(([, x]) => x);
    if (zusatzAusNotiz(d.text)) return [['zusatz', zusatzAusNotiz(d.text).text]];
    const mat = materialAusNotiz(d.text) || restAusNotiz(d.text);
    return mat ? [['artikel', mat.artikel]] : [['text', d.text]];
  }
  if (m.art === 'mangel') return [['text', d.text]];
  if (m.art === 'tagebuch') return [['arbeiten', d.arbeiten], ...(d.besonderheiten ? [['besonderheiten', d.besonderheiten]] : [])];
  return [];
}

/**
 * Meldung mit deutscher Übersetzung (werte parallel zu zuUebersetzen); das
 * Original bleibt dahinter lesbar. Ohne werte (keine KI) nur mit Sprachkennung.
 */
export function mitUebersetzung(m, werte = null) {
  const teile = zuUebersetzen(m);
  if (!teile.length) return m;
  const kennung = m.daten.sprache.toUpperCase();
  const d = { ...m.daten, uebersetzt: !!werte };
  teile.forEach(([feld, orig], i) => {
    const de = werte ? String(werte[i] || '').trim() : '';
    const neu = !werte ? `🌐 ${kennung}: ${orig}` : !de || de === orig ? orig : feld === 'text' && m.art === 'notiz' ? `${de}\n🌐 ${kennung}: ${orig}` : `${de} (🌐 ${kennung}: ${orig})`;
    if (feld === 'zusatz') d.text = zusatzText(neu);
    else if (feld === 'uebergabe') { d.uebergabe = { ...d.uebergabe, stand: neu }; d.text = uebergabeText(d.uebergabe); }
    else if (feld.startsWith('offen')) d.uebergabe = { ...d.uebergabe, offen: d.uebergabe.offen.map((x, j) => (`offen${j}` === feld ? neu : x)) };
    else if (feld === 'wo') d.uebergabe = { ...d.uebergabe, wo: neu };
    else if (feld === 'artikel') d.text = restAusNotiz(d.text) ? restText({ ...restAusNotiz(d.text), artikel: neu }) : materialText({ ...materialAusNotiz(d.text), artikel: neu });
    else d[feld] = neu;
  });
  return { ...m, daten: d };
}
