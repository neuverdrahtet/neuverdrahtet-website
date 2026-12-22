// Berger KI Software - App-Start, Routing und alle Ansichten.
import { CONFIG, DEMO_MODUS } from './config.js';
import { initStore, store, uid, dateien, gemeinsam, persoenlicheDaten, uebernimmPersoenlicheDaten, teamKonten, KONTO_ROLLEN } from './store.js';
import { VERBINDUNG_FELDER, setzeVerbindungen, verbindungenAusWerkora, verbindungenAusFormular } from './verbindungen.js';
import * as auth from './auth.js';
import { sprache, setzeSprache } from './sprache.js';
import { entscheideAntrag, urlaubInAkte, urlaubSpiegel, spiegelGleich, uebertragVorschlag, mitUebertrag, zeitraumText, ANTRAG_STATUS } from './urlaub.js';
import { sync, online, fotoWarteschlange, idbSpeicher } from './offline.js';
import { ibanGueltig, qrMatrix } from './girocode.js';
import { schluesselGruppen } from './zweifaktor.js';
import { ki, kiServerBasis } from './ki.js';
import { aufmassAusAnsage } from './aufmass-sprache.js';
import { xlsxText, textFuerKi, inEigenePreise, inKatalog } from './preisliste.js';
import {
  STATUS, BEREICHE, POSITIONS_ARTEN, STANDARD_BETRIEB, MAX_BILDER, betriebVollstaendig, neuesProjekt, anzeigeTitel,
  bildPasstNoch, mitFragen, beantworte, alleFragenBeantwortet, mitErgebnis, summen, gruppiereNachArt, artVon,
  erstelleAngebot, MAX_BILD_ZEICHEN, formatEuro, formatMenge, formatDatum, relativesDatum, kundenName, positionsBetrag,
  LOGO_MIN, LOGO_MAX, logoHoehe, erstelleRechnung, heuteIso, storniereRechnung, gutschriftBezuege, gutschriftSumme, erstelleGutschrift, erstelleLieferschein,
  dauerMinuten, zeitStunden, zeiteintrag, starteTimer, stoppeTimer,
  akteEintrag, akteFuerProjekt, akteFuerKunde, akteFuerMitarbeiter, kundenUebersicht,
  belegBetraege, aktiveAbschlaege, erstelleAbschlag, storniereAbschlag, offenePosten, MAHNSTUFEN, erstelleMahnung,
  vorschlagMahngebuehr, verzugszinssatz, unterschrift, zeitenKennung, zeitBestaetigungGueltig,
  vorlageAusProjekt, projektAusVorlage, linkInhalt, linkAntwortUebernehmen, positionenKennung, auftragsText, aufmassZeile, aufmassWert, aufmassMenge, aufmassFormel, mitAufmass, aufmassPositionen, materialListe, materialText, termin, naechsteTermine, kalenderIcs, auswertung,
  neuerNachtrag, aendereNachtrag, entscheideNachtrag, beauftragteNachtraege, auftragsPositionen, NACHTRAG_STATUS,
  WETTER, tagebuchEintrag, mitTagebuch, anwesendAusZeiten, stichworteAusZeiten, mangel, maengelAusAbnahme, offeneMaengel,
  checklistePunkte, hakeCheckliste, checklisteZusatz, checklisteStand, stundenzettel, stundenzettelCsv, mitarbeiterNamen,
  nachkalkulation, projektErgebnisse, positionsEk, einkaufEintrag, EINKAUF_ARTEN,
  einbehalt, EINBEHALT_ARTEN, startUebersicht, BOARD_SPALTEN, boardSpalte, statusFuerSpalte, suche,
  zaehlerAus, zaehlerZusammen, aenderungskonflikt, STEUERARTEN, steuerFuer, NUMMERN_FORMATE, naechsteAngebotsnummer, naechsteRechnungsnummer, naechsteKundennummer,
  VARIANTEN, variantenBetrag, variantenPositionen, variantenText, variantenWahlUebernehmen,
  werkoraKunde, kundeAusWerkora, werkoraAngebot, lexwareKontakt, lexwareSuchname, lexwareKontaktPasst, lexwareAngebot, lexwareBeleg, mitBelegFeldern, alleRechnungsbelege,
} from './logik.js';
import { unterschreibenLassen } from './unterschrift.js';
import { regiebericht, regieAbrechnen, regieAbrechnungZurueck, regieStatus, regieKurz, regieStunden, REGIE_STATUS_TEXT } from './regie.js';
import { regieFormular, regieZusammenfassung } from './regie-ansicht.js';
import { wahlHtml, wahlAusFormular } from './varianten-ansicht.js';
import { ZAHLUNGSPLAN_VORLAGEN, zahlungsplan, planAusVorlage, ratenStand, naechsteRate, planAenderbar, planSumme } from './zahlungsplan.js';
import { NACHFASS_MODI, NACHFASS_TEXT_STANDARD, nachfassEinstellungen, nachfassFaellig, nachfassMail, mitNachfassung, nachfassStand } from './nachfassen.js';
import { links, terminLinks, rechnungLinks, portale } from './links.js';
import { markiereFoto } from './markieren.js';
import { PORTAL_TAGE, portalInhalt, portalPdfs, pruefwert, dateiId } from './portal.js';
import { rechnungLinkInhalt, paypalMeName, mitBezahllink, onlineZahlung } from './zahllink.js';
import { kalender } from './kalender.js';
import { TERMIN_ARTEN, freieSlots, slotsPruefen, terminLinkInhalt, reservierteSlots, terminAntwortUebernehmen } from './terminwahl.js';
import { werkora, lexware } from './anbindung.js';
import { kundeAusLexware, lexwareKontaktName, vorhandenerKunde, preisAusWerkora, preisAusLexware, preisVorhanden, belegAusWerkora, belegAusLexware, projektAusBelegen, belegVorhanden, belegGruppen } from './import.js';
import { BELEG_ARTEN, BELEG_STEUERSAETZE, belegAusEingabe, belegDoppelt, projektVorschlag, belegeAlsEinkaeufe, mitBelegEinkaeufen, belegUebersicht, sortiereBelege, belegeCsv } from './eingang.js';
import { leseKontoauszug, zuordnen, abgleichUebersicht, leseCamtSaldo } from './bank.js';
import { SERIEN_ARTEN, WERBUNG_STATUS, PLATZHALTER, MAX_EMPFAENGER, PAUSE_MS, empfaenger as serienEmpfaenger, serienMail, pruefeSerie, serienProtokoll, unbekanntePlatzhalter } from './serienmail.js';
import { NACHWEIS_ARTEN, VERGABE_STATUS, BAUABZUG_SATZ, BAUABZUG_BAGATELLE, subDatensatz, freistellungStatus, subWarnungen, bauabzug, vergabe as vergabeDatensatz, vergabenStand, subUebersicht } from './subunternehmer.js';
import { kapazitaetWochen, auftragsBestand, reichweite } from './kapazitaet.js';
import { BRIEFPAPIER_MAX, FOLGE_MODI, briefpapierTyp, briefpapierEinstellung } from './briefpapier.js';
import { FIX_INTERVALLE, LIQ_WOCHEN, festePosition, zahlungsVerzug, liquiditaetsPosten, liquiditaetsWochen, liquiditaetsFazit } from './liquiditaet.js';
import { BEWERTUNG_STANDARD, bewertungLink, bewertungNachricht, bewertungFaellig, whatsappNummer } from './bewertung.js';
import { KONTEN, KONTENRAHMEN, datevEinstellungen, datevPruefen, zeitraum, datevBuchungen, datevUebersicht, datevStapel, debitorNummern, cp1252, datevDateiname } from './datev.js';
import { IDS_VERSIONEN, idsEinstellungen, idsBereit, idsFormular, idsHookUrl, warenkorbXml, leseWarenkorb, positionenAusWarenkorb, einkaufAusWarenkorb, lagerZuordnung, positionenFuerShop, textAusBase64url } from './ids.js';
import { gaebText, leseGaeb, gaebProjektInfo, gaebX84, gaebPruefen, gaebDateiname, phaseName, gaebKuerzen } from './gaeb.js';
import { INVENTAR_ARTEN, LAGER_EINHEITEN, inventarAusEingabe, lagerBuchung, entnahmeAlsEinkauf, werkzeugUmsetzen, pruefungErledigt, inventarFaellig, inventarUebersicht, inventarSuche, lagerCsv } from './inventar.js';
import { FAHRT_ARTEN, FAHRT_ART_NAME, FELD_NAME, zeitpunkt, HINWEIS_SCHWER, fahrt, aendereFahrt, storniereFahrt, fahrtenVon, naechsterKmStand, pruefeFahrten, fahrtenSummen, fahrtenJahre, fahrtVorschlaege, fahrtenCsv, kmZahl } from './fahrtenbuch.js';
import { ANFRAGE_QUELLEN, offeneAnfragen, kundeZuAnfrage, kundeAusAnfrage, anfrageTermin, beschreibungAusAnfrage } from './anfragen.js';
import { esc, toast, sheet, schliesseSheet, beiSheetZu, bestaetigen, bildAlsDataUrl, bildAlsBlob, dataUrlZuBlob, oeffneDatei, formularDaten, ICON } from './ui.js';
import { plattform } from './plattform.js';
import { tafelTermin, mitarbeiterDatensatz, freieFarbe, MA_FARBEN, warteschlange, werkoraTermin, wochenStart, kalenderwoche, wochenZeiten, freigabe, zeitkonto, stundenText, wartungenZuBerechnen, wartungPositionen, plusTageIso, zeitDatensatz, laufMinuten, zeitenFuerStundennachweis, einladungsCode, normalisiereCode, codeAnzeige, EINLADUNG_TAGE, nettoMinuten, BUNDESLAENDER, mitarbeiterAkte, abwesenheit, urlaubskonto, monatsStunden, VERTRAGSARTEN, LOHNARTEN, ABWESENHEITEN } from './team.js';
import { KASSE_ARTEN, STUECKELUNG, kassenBuchung, stornoBuchung, kassensturz, kassenVerlauf, kassenBestand, kassenMonat, kassenCsv, negativeTage, abgeschlossenBis, stornierteIds, zaehlSumme } from './kassenbuch.js';
import { INTERVALLE, ABRECHNUNG, vertrag, naechstePeriode, faelligePerioden, periodenText, vertragAbrechnen, vertragsWert, vertragsUebersicht, EINPLAN_STANDARD, faelligeWartungen, naechsteWartung, wartungsTerminDaten, mitWartungstermin, wartungsMail } from './vertraege.js';
import {
  SCHLUSS_FUER, KEIN_SCHLUSSTEXT, SCHLUSS_VORSCHLAEGE, AGB_STANDARD, WIDERRUF_STANDARD, schlusstexte, schlusstexteFuer, schlusstexteUpdate,
  schlusstextFuerBeleg, schlusstextIdFuerBeleg, rechtstexte, anhangVorschlag, anhangSeiten,
} from './texte.js';
import { tourStopps, optimiereReihenfolge, zeitplan, mapsLinks, adresseVon, minuten as tourMinuten } from './tour.js';
import { geocode, geoGemerkt, vergiss as geoVergiss } from './geo.js';
import { OHNE, plantafelEintraege, plantafelWoche, verschiebeTafelTermin, verschiebeKiTermin, tageZwischen, ohneMitarbeiter } from './plantafel.js';
import { AUTO_MAIL, MAIL_TEXT_STANDARD, sollMailen, sollBuchen, rechnungsMail, SIGNATUR_QUELLEN, signaturAusBetrieb, signaturAusText, mitSignatur } from './versand.js';
import { mail } from './mail.js';
import { listenEintrag, nachrichtText, nachrichtAnhaenge, adresse, kopfWert, kundeZuEmail, antwortBetreff, zitat, postfachSuche, base64urlBytes, htmlZuText } from './postfach.js';
import { lohnMonat, lohnUebersichtCsv, lohnEinzelnachweisCsv, lohnStundenzettel, lodasDatei, LOHN_ARTEN } from './lohn.js';
import { pushMelde, pushMeldeUrl, pushEmpfang, oeffnePushEinstellungen } from './push.js';
import { ungelesen, ungelesenJeProjekt, gelesenAlle, gelesenBis, chatVorschau, teamVeraltet, CHAT_SAMMLUNG } from './chat.js';
import { oeffneChat, chatOffenFuer } from './chat-ansicht.js';
import {
  bauzeitenplan, vorgang as bzVorgang, berechne as bzBerechne, zeitachse as bzZeitachse, kw as bzKw, verschiebe as bzVerschiebe, fortschritt as bzFortschritt,
  freieTage as bzFrei, naechsterArbeitstag, ausVorlage as bzAusVorlage, VORLAGEN as BZ_VORLAGEN, tafelDaten as bzTafelDaten, heuteImPlan as bzHeute,
} from './bauzeitenplan.js';
import { istMitarbeiterRolle, baustelleAusProjekt, meldungenAnwenden, meldung as baustelleMeldung, meldungPush, einplanungPush } from './baustelle.js';
import {
  leseDateien, katalogPakete, lieferantDatensatz, baueIndex, suche as katalogSuche, besterTreffer, positionAusArtikel, katalogAufKalkulation, einheit as dnEinheit, ohneKatalog, normalisiere as normalisiereSuche,
  einkaufspreis, verkaufspreis, ausZeile, bestellListe, bestellText, bestellCsv, dekodiere,
} from './datanorm.js';
import {
  ARTEN, NETZFORMEN, SCHUTZ, RCD_TYPEN, BESICHTIGUNG, ERPROBUNG, bewerteStromkreis, bewertePruefung, zsGrenze,
  neuePruefung, neuerStromkreis, naechsterTermin, fruehereProtokolle, faelligePruefungen,
} from './pruefung.js';
import {
  G_ARTEN, SCHUTZKLASSEN, URTEILE, INTERVALLE as G_INTERVALLE, grenzwerte, bewerteGeraet, bewerteGeraetepruefung, neuesGeraet, neueGeraetepruefung,
  naechsteInventarNr, fruehereGeraetepruefungen, faelligeGeraetepruefungen, geraeteCsv,
} from './geraete.js';
import { vorlage as protokollVorlage, vorlageVon, vorlagenFuer, setzeEigeneVorlagen, editorAusVorlage, vorlageAusEditor, ABSCHNITT_ARTEN, VORLAGEN as PROTOKOLL_VORLAGEN, eigeneVorlagen, neuesProtokoll, bewerteProtokoll, fotosGeordnet, fotoBezugText, WIEDERHOLUNGEN, naechsterProtokollTermin, faelligeProtokolle, vertragsIntervall, maengelUebernehmen, offeneUebernahme, protokollMaengel } from './protokolle.js';
import { UMZUG_SAMMLUNGEN, SICHERUNG_FORMAT, sicherungPruefen, betriebFuerUmzug, mitarbeiterFuerUmzug, sicherungText, werkoraTeamUebernahme } from './umzug.js';
import { GOBD_STANDARD, GOBD_FELDER, gobdAbschnitte, loeschbar, FELD_TYPEN, FELD_FUER, feldDefinition, felderFuer, mitFeldwerten, feldAnzeige } from './gobd.js';

const view = document.getElementById('view');
const tabbar = document.getElementById('tabbar');

/**
 * Mitarbeiter und Plantafel-Termine: mit Werkora aus Werkora (wie bisher),
 * sonst aus Berger KIs eigenen Sammlungen "mitarbeiter" und "termine"
 * (gleiches Format, damit ein späterer Wechsel nichts umbaut).
 */
/**
 * Team aus Werkora (Mitarbeiter, Plantafel, Zeiterfassung, Wartungen) – oder,
 * mit config.werkora.team = 'bergerKi', alles in Berger KI und Werkora nur
 * noch für Login, Rollen und Einstellungen.
 */
const werkoraTeam = () => werkora.verfuegbar && CONFIG.werkora?.team !== 'bergerKi';
const tafel = {
  get eigen() { return !werkoraTeam(); },
  get name() { return werkoraTeam() ? 'Werkora-Plantafel' : 'Plantafel'; },
  async mitarbeiter() {
    if (werkoraTeam()) return werkora.mitarbeiter();
    const heute = heuteIso();
    return (await store.list('mitarbeiter')).filter((m) => !m._geloescht)
      .map((m) => ({ ...m, ausgeschieden: !!(m.austrittsdatum && m.austrittsdatum < heute) }));
  },
  async termine() {
    return werkoraTeam() ? werkora.liste('termine') : (await store.list('termine')).filter((t) => !t._geloescht);
  },
  lies: (id) => (werkoraTeam() ? werkora.lies('termine', id) : store.get('termine', id)),
  schreibe: (t) => (werkoraTeam() ? werkora.schreibe('termine', t, nutzer.uid)
    : store.put('termine', { ...t, geaendertVon: meinName(), geaendertAm: new Date().toISOString() })),
  loesche: (id) => (werkoraTeam() ? Promise.reject(new Error('Werkora-Termine bitte in Werkora löschen.')) : store.remove('termine', id)),
  neueId: () => (werkoraTeam() ? werkora.neueId() : uid()),
};
const tafelRef = (t) => t?.tafelTerminId || t?.werkoraTerminId || '';
const ENTWURF_KEY = 'kk-entwurf';
const ONBOARDING_KEY = 'kk-onboarding-aus';

let nutzer = null;
let betrieb = null;
// Werkora-Rolle des Kontos; Mitarbeiter bekommen nur das Baustellen-Team-Modul
let rolle = null;
let mitarbeiterModus = false;
const laufendeKi = new Set();

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
const EINLADUNG_KEY = 'kk-einladung';
/** ?einladung=CODE aus der Adresse übernehmen (bis nach der Anmeldung merken). */
function merkeEinladung() {
  const q = new URLSearchParams(location.search);
  const code = normalisiereCode(q.get('einladung'));
  if (!code) return;
  sessionStorage.setItem(EINLADUNG_KEY, code);
  q.delete('einladung');
  history.replaceState(null, '', `${location.pathname}${q.toString() ? `?${q}` : ''}${location.hash}`);
}
let einladungFehler = '';

async function start() {
  merkeEinladung();
  document.title = CONFIG.appName;
  document.querySelectorAll('[data-app-name]').forEach((el) => { el.textContent = CONFIG.appName; });
  try {
    nutzer = await auth.aktuellerNutzer();
  } catch (err) {
    view.innerHTML = `<div class="leer"><p>Start fehlgeschlagen: ${esc(err.message)}</p></div>`;
    return;
  }
  if (nutzer) await ladeBetrieb();
  window.addEventListener('message', idsNachricht);
  plattform.beiWechsel(route);
  route();
  plattform.start();
}

let uebernahmeHinweis = null;

/**
 * Mitarbeiter-Login ohne Werkora: ist dieses Konto per Einladungscode mit
 * einem Betrieb verknüpft, arbeitet es als Mitarbeiter in dessen Bestand.
 * Ein gemerkter Code wird hier eingelöst.
 */
async function eigenesTeamKonto() {
  if (!teamKonten.verfuegbar) return null;
  let konto = await teamKonten.lies(nutzer.uid).catch(() => null);
  const code = sessionStorage.getItem(EINLADUNG_KEY);
  if (code) {
    sessionStorage.removeItem(EINLADUNG_KEY);
    try { konto = await teamKonten.einloesen(nutzer, code); toast(`Willkommen im Team, ${konto.name || 'schön dass du da bist'}!`, 'ok'); } catch (err) { einladungFehler = err.message; }
  }
  return konto ? { role: 'mitarbeiter', eigen: true, betrieb: konto.betrieb, mitarbeiterId: konto.mitarbeiterId, name: konto.name } : null;
}

/** Eigene Benutzer und Rollen in Berger KI (CONFIG.eigeneKonten). */
const eigeneKonten = () => !!CONFIG.eigeneKonten;
const istAdmin = () => !eigeneKonten() || rolle?.role === 'admin';

/** Mitarbeiter-Login per Einladung (ohne Werkora oder mit eigenen Konten; nicht in der Claude-Variante). */
const eigenerTeamLogin = () => (eigeneKonten() || !werkora.verfuegbar) && teamKonten.verfuegbar;

/**
 * Eigene Konten: Rolle aus dem Berger-KI-Konto. Fehlt es, wird ein
 * Einladungscode eingelöst oder - solange erlaubt - das Werkora-Konto mit
 * derselben Rolle übernommen. Ohne beides: { role: 'keiner' }.
 */
async function bergerKiKonto() {
  let konto = await teamKonten.lies(nutzer.uid).catch(() => null);
  const code = sessionStorage.getItem(EINLADUNG_KEY);
  if (code) {
    sessionStorage.removeItem(EINLADUNG_KEY);
    if (!konto) {
      try { konto = await teamKonten.einloesen(nutzer, code); toast(`Willkommen, ${konto.name || 'schön dass du da bist'}!`, 'ok'); } catch (err) { einladungFehler = err.message; }
    }
  }
  if (!konto && werkora.verfuegbar) {
    const w = await werkora.meineRolle(nutzer.uid).catch(() => null);
    const r = ['admin', 'buero'].includes(w?.role) ? w.role : (['mitarbeiter', 'techniker'].includes(w?.role) && w.mitarbeiterId ? 'mitarbeiter' : '');
    if (r) {
      try { konto = await teamKonten.uebernimmWerkora(nutzer, { rolle: r, mitarbeiterId: w.mitarbeiterId, name: w.name || nutzer.name || '' }); } catch (err) { console.warn('Werkora-Konto übernehmen:', err?.message || err); }
    }
  }
  if (!konto?.rolle) return { role: 'keiner' };
  return { role: konto.rolle, mitarbeiterId: konto.mitarbeiterId || '', name: konto.name || '', betrieb: konto.betrieb, eigen: konto.rolle === 'mitarbeiter', konto };
}

/** Eigene Konten: Verbindungen laden; beim ersten Admin-Login aus Werkora übernehmen. */
async function ladeVerbindungen() {
  let v = await teamKonten.einstellung('verbindungen');
  if (!v && rolle?.role === 'admin' && werkora.verfuegbar) {
    const aus = verbindungenAusWerkora(await werkora.einstellungen(), { kiAnhang: CONFIG.kiApiUrlAusFirestore?.anhang || '' });
    if (Object.keys(aus).length) {
      try { v = await teamKonten.setzeEinstellung('verbindungen', { ...aus, uebernommenAm: new Date().toISOString() }); } catch (err) { console.warn('Verbindungen übernehmen:', err?.message || err); v = aus; }
    }
  }
  setzeVerbindungen(v);
}

async function ladeBetrieb() {
  rolle = eigeneKonten() ? await bergerKiKonto() : werkora.verfuegbar ? await werkora.meineRolle(nutzer.uid) : await eigenesTeamKonto();
  if (rolle?.role === 'keiner') { betrieb = null; mitarbeiterModus = false; return; }
  mitarbeiterModus = istMitarbeiterRolle(rolle);
  await initStore(nutzer.uid, { bestand: rolle?.eigen ? rolle.betrieb : null });
  starteOffline();
  pushEmpfang();
  if (mitarbeiterModus) { betrieb = null; return; }
  if (eigeneKonten()) await ladeVerbindungen().catch((err) => console.warn('Verbindungen:', err?.message || err));
  // Gemeinsamer Bestand noch leer, aber eigene Daten vorhanden (erster Start
  // nach der Umstellung): automatisch übernehmen.
  if (gemeinsam()) {
    try {
      const eigene = await persoenlicheDaten();
      if (eigene && !(await store.getBetrieb())?.eingerichtet) {
        const n = await uebernimmPersoenlicheDaten(zaehlerZusammen);
        uebernahmeHinweis = `Deine bisherigen Daten (${eigene.projekte} Projekte, ${eigene.kunden} Kunden, ${n} Einträge insgesamt) sind jetzt im gemeinsamen Bestand.`;
      }
    } catch (err) { console.error('Übernahme in den gemeinsamen Bestand:', err); }
  }
  betrieb = { ...STANDARD_BETRIEB, ...(await store.getBetrieb() || {}) };
  setzeEigeneVorlagen(betrieb.eigeneProtokolle);
  if (!betrieb.email && nutzer.email) betrieb.email = nutzer.email;
  starteLive();
  // Rückkehr vom Stripe-Checkout
  if (new URLSearchParams(location.search).get('abo') === 'ok') {
    const q = new URLSearchParams(location.search);
    q.delete('abo');
    history.replaceState(null, '', `${location.pathname}${q.toString() ? `?${q}` : ''}${location.hash}`);
    setTimeout(() => toast('Danke! Pro wird freigeschaltet – das dauert höchstens eine Minute.', 'ok'), 300);
  }
}

async function speichereBetrieb(update) {
  betrieb = { ...betrieb, ...update };
  if (update.eigeneProtokolle) setzeEigeneVorlagen(update.eigeneProtokolle);
  await store.setBetrieb(update);
}

function route({ scroll = 0 } = {}) {
  ansichtVeraltet = false;
  schliesseSheet();
  document.getElementById('live-hinweis')?.remove();
  const teile = (plattform.pfad().replace(/^#\/?/, '') || '').split('/').filter(Boolean);
  if (!nutzer) {
    tabbar.hidden = true;
    document.body.classList.remove('angemeldet');
    return renderLogin();
  }
  if (rolle?.role === 'keiner') {
    tabbar.hidden = true;
    document.body.classList.add('ohne-tabs');
    document.body.classList.remove('angemeldet');
    return renderKeinZugang();
  }
  if (mitarbeiterModus) {
    tabbar.hidden = true;
    document.body.classList.add('ohne-tabs');
    document.body.classList.remove('angemeldet');
    document.body.dataset.seite = 'team-zugang';
    window.scrollTo(0, 0);
    return import('./team-zugang.js').then((m) => m.renderTeamZugang({
      view, teile, nutzer, rolle, gemeinsam: gemeinsam(), eigen: !!rolle?.eigen || !werkoraTeam(),
      fotoQueue, abmelden: async () => { if (!(await abmeldenSicher())) return; nutzer = null; rolle = null; mitarbeiterModus = false; geheZu('#/'); },
    })).catch((err) => { console.error(err); view.innerHTML = `<div class="leer"><p>${esc(err.message || String(err))}</p></div>`; });
  }
  // Büro arbeitet immer auf Deutsch (Mitarbeiter-Sprache gilt nur dort)
  if (sprache() !== 'de') setzeSprache('de');
  if (!betrieb.eingerichtet && teile[0] !== 'einrichten') {
    plattform.ersetze('#/einrichten');
    return;
  }
  const routen = {
    '': [renderProjekte, 'projekte'],
    neu: [renderNeu, 'neu'],
    profil: [renderProfil, 'profil'],
    firma: [renderFirma, ''],
    sicherheit: [renderSicherheit, ''],
    kunden: [renderKunden, 'kunden'],
    vorlagen: [renderVorlagen, ''],
    auswertung: [renderAuswertung, ''],
    preise: [renderPreise, ''],
    grosshandel: [renderGrosshandel, ''],
    einrichten: [renderEinrichten, ''],
    team: [renderTeam, ''],
    mitarbeiter: [renderMitarbeiter, ''],
    gobd: [renderGobd, ''],
    felder: [renderFelder, ''],
    texte: [renderTexte, ''],
    automatik: [renderAutomatik, ''],
    vertraege: [renderVertraege, ''],
    protokollvorlagen: [renderProtokollvorlagen, ''],
    postfach: [renderPostfach, ''],
    import: [renderImport, ''],
    benutzer: [renderBenutzer, ''],
    eingang: [renderEingang, ''],
    bank: [renderBank, ''],
    datev: [renderDatev, ''],
    kasse: [renderKasse, ''],
    liquiditaet: [renderLiquiditaet, ''],
    kalender: [renderKalender, ''],
    inventar: [renderInventar, ''],
    fahrtenbuch: [renderFahrtenbuch, ''],
    tour: [renderTour, ''],
    kapazitaet: [renderKapazitaet, ''],
    subunternehmer: [renderSubunternehmer, ''],
    serienmail: [renderSerienmail, ''],
    ids: [renderIdsRueckweg, ''],
  };
  let render;
  let tab = '';
  if (teile[0] === 'chat' && teile[1]) {
    // Aus einer Push-Benachrichtigung: Projekt öffnen, dann den Chat
    chatNachRoute = teile[1];
    plattform.ersetze(`#/p/${encodeURIComponent(teile[1])}`);
    return;
  }
  if (teile[0] === 'k' && teile[1]) {
    render = () => renderKunde(teile[1]);
  } else if (teile[0] === 'p' && teile[1]) {
    render = teile[2] === 'fragen' ? () => renderFragen(teile[1]) : teile[2] === 'bauzeiten' ? () => renderBauzeiten(teile[1]) : teile[2] === 'pruefung' && teile[3] ? () => renderPruefung(teile[1], teile[3]) : teile[2] === 'geraete' && teile[3] ? () => renderGeraetepruefung(teile[1], teile[3]) : teile[2] === 'protokoll' && teile[3] ? () => renderProtokoll(teile[1], teile[3]) : () => renderProjekt(teile[1]);
  } else {
    [render, tab] = routen[teile[0] || ''] || routen[''];
  }
  baueNavigation();
  postfachZaehler();
  tabbar.hidden = !tab;
  document.body.classList.toggle('ohne-tabs', !tab);
  // Breite Bildschirme: Navigation als Seitenleiste auf allen Seiten (außer Einrichtung)
  document.body.classList.toggle('angemeldet', teile[0] !== 'einrichten');
  document.body.dataset.seite = teile[0] === 'p' ? (teile[2] ? 'fragen' : 'projekt') : teile[0] === 'k' ? 'kunde' : (teile[0] || 'projekte');
  const aktivTab = tab || (teile[0] === 'k' ? 'kunden' : teile[0] === 'p' ? 'projekte' : teile[0] || '');
  tabbar.querySelectorAll('a').forEach((a) => a.classList.toggle('aktiv', a.dataset.tab === aktivTab));
  window.scrollTo(0, 0);
  Promise.resolve(render()).then(() => { if (scroll) window.scrollTo(0, scroll); }).catch((err) => {
    console.error(err);
    view.innerHTML = `<div class="leer"><p>${esc(err.message || String(err))}</p><a class="btn" href="#/">Zur Übersicht</a></div>`;
  });
}

// ---------------------------------------------------------------------------
// Postfach (Gmail): lesen, antworten, Kunden und Projekte zuordnen
// ---------------------------------------------------------------------------
const POSTFACH_FILTER = [['eingang', 'Posteingang'], ['ungelesen', 'Ungelesen'], ['kunden', 'Von Kunden'], ['anhang', 'Mit Anhang'], ['gesendet', 'Gesendet']];
const postfachStand = { filter: 'eingang', suche: '' };

async function renderPostfach() {
  const teile = plattform.pfad().replace(/^#\/?/, '').split('/');
  if (teile[1] === 'n' && teile[2]) return renderPostfachNachricht(decodeURIComponent(teile[2]));
  const kundeFilter = teile[1] === 'kunde' && teile[2] ? await store.get('kunden', decodeURIComponent(teile[2])) : null;
  view.innerHTML = `${kopf({ zurueck: kundeFilter ? `#/k/${encodeURIComponent(kundeFilter.id)}` : '#/profil' })}
    <h1 class="h1">${kundeFilter ? `E-Mails · ${esc(kundenName(kundeFilter))}` : 'Postfach'}</h1>
    <div id="pf"><p class="mute">Lade …</p></div>`;
  const el = view.querySelector('#pf');
  if (!mail.postfachBereit()) {
    const geht = await mail.vorbereiten().catch(() => false);
    el.innerHTML = `<div class="karte" style="padding:16px">
        <p><b>Gmail-Postfach verbinden</b></p>
        <p class="mute">Berger KI liest dein Gmail-Postfach direkt bei Google – die E-Mails werden nicht gespeichert, nur angezeigt. Du kannst Anfragen beantworten, Absender als Kunden anlegen, Anhänge in die Kundenakte legen und aus einer E-Mail ein neues Projekt machen.</p>
        ${geht ? '<button type="button" class="btn block" id="pf-verbinden">Mit Google verbinden</button>' : '<p class="hinweis-band">Google ist noch nicht eingerichtet: Es fehlt die Google-Client-ID (Werkora › Einstellungen bzw. config.js).</p>'}
      </div>`;
    el.querySelector('#pf-verbinden')?.addEventListener('click', async () => {
      try { await mail.verbinden({ lesen: true }); route(); } catch (err) { toast(err.message, 'fehler'); }
    });
    return;
  }
  const kunden = (await store.list('kunden')).filter((k) => !k._geloescht);
  let weiter = '';
  let eintraege = [];
  const q = () => (kundeFilter
    ? `{from:${kundeFilter.email} to:${kundeFilter.email}}${kundeFilter.rechnungEmail && kundeFilter.rechnungEmail !== kundeFilter.email ? ` OR {from:${kundeFilter.rechnungEmail} to:${kundeFilter.rechnungEmail}}` : ''}`
    : postfachSuche(postfachStand.filter === 'kunden' ? 'eingang' : postfachStand.filter, postfachStand.suche));
  const zeile = (e) => `<a class="zeile pf-zeile ${e.ungelesen ? 'ungelesen' : ''}" href="#/postfach/n/${encodeURIComponent(e.id)}">
      <span class="zeile-main">
        <span class="zeile-titel">${esc(e.gesendet ? `An: ${e.kunde ? kundenName(e.kunde) : e.an}` : e.vonName)}${e.kunde && !e.gesendet ? ' <span class="marke">Kunde</span>' : ''}</span>
        <span class="pf-betreff">${esc(e.betreff)}</span>
        <span class="zeile-sub">${esc(e.snippet.slice(0, 110))}</span>
      </span>
      <span class="pf-datum mute klein">${esc(relativesDatum(e.datum))}</span></a>`;
  const zeichne = () => {
    const sichtbar = postfachStand.filter === 'kunden' && !kundeFilter ? eintraege.filter((e) => e.kunde) : eintraege;
    el.innerHTML = `
      ${kundeFilter ? '' : `<div class="chips pf-filter">${POSTFACH_FILTER.map(([k, l]) => `<button type="button" class="chip ${postfachStand.filter === k ? 'aktiv' : 'grau'}" data-pf-filter="${k}">${l}</button>`).join('')}</div>
      <form id="pf-suche" class="pf-suchzeile"><input class="eingabe" name="s" type="search" placeholder="Suchen (Name, Betreff, Text …)" value="${esc(postfachStand.suche)}" aria-label="Postfach durchsuchen"></form>`}
      ${sichtbar.length ? `<div class="karte">${sichtbar.map(zeile).join('')}</div>` : '<div class="leer"><p>Keine E-Mails gefunden.</p></div>'}
      ${weiter ? '<button type="button" class="btn sekundaer block" id="pf-mehr" style="margin-top:12px">Ältere laden</button>' : ''}
      <p class="mute klein" style="margin-top:12px">Direkt aus Gmail, nichts wird in Berger KI gespeichert. <a href="https://mail.google.com" target="_blank" rel="noopener">Gmail öffnen</a></p>`;
    el.querySelectorAll('[data-pf-filter]').forEach((b) => b.addEventListener('click', () => { postfachStand.filter = b.dataset.pfFilter; lade(true); }));
    el.querySelector('#pf-suche')?.addEventListener('submit', (e) => { e.preventDefault(); postfachStand.suche = e.target.s.value; lade(true); });
    el.querySelector('#pf-mehr')?.addEventListener('click', () => lade(false));
  };
  const lade = async (neu) => {
    try {
      if (neu) { weiter = ''; eintraege = []; el.querySelector('.karte, .leer')?.classList.add('beschaeftigt'); }
      const r = await mail.liste({ q: q(), weiter });
      eintraege = [...eintraege, ...r.nachrichten.map((n) => listenEintrag(n, kunden))];
      weiter = r.weiter;
      zeichne();
    } catch (err) {
      el.innerHTML = `<div class="leer"><p>${esc(err.message)}</p>${err.code === 'kein-token' ? '<button type="button" class="btn" id="pf-neu">Erneut verbinden</button>' : ''}</div>`;
      el.querySelector('#pf-neu')?.addEventListener('click', async () => { try { await mail.vorbereiten(); await mail.verbinden({ lesen: true }); route(); } catch (e) { toast(e.message, 'fehler'); } });
    }
  };
  await lade(true);
}

async function renderPostfachNachricht(id) {
  view.innerHTML = `${kopf({ zurueck: '#/postfach' })}<p class="mute">Lade …</p>`;
  if (!mail.postfachBereit()) { geheZu('#/postfach'); return; }
  const [n, kunden] = await Promise.all([mail.nachricht(id), store.list('kunden')]);
  const e = listenEintrag(n, kunden.filter((k) => !k._geloescht));
  const text = nachrichtText(n);
  const anhaenge = nachrichtAnhaenge(n);
  const gegenueber = e.gesendet ? adresse(kopfWert(n, 'To')) : adresse(kopfWert(n, 'From'));
  const kunde = kundeZuEmail(kunden, gegenueber.email);
  const nachrichtId = kopfWert(n, 'Message-ID') || kopfWert(n, 'Message-Id');
  if (e.ungelesen) mail.alsGelesen(id).then(() => postfachZaehler({ neu: true })).catch(() => {});
  const datum = e.datum ? new Date(e.datum).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  view.innerHTML = `${kopf({ zurueck: '#/postfach' })}
    <h1 class="h1 h1-detail pf-titel">${esc(e.betreff)}</h1>
    <div class="karte pf-kopf">
      <div class="zeile"><span class="zeile-main"><span class="zeile-sub">${e.gesendet ? 'An' : 'Von'}</span><span class="zeile-titel">${esc(gegenueber.name || gegenueber.email)}</span><span class="zeile-sub">${esc(gegenueber.email)} · ${esc(datum)}</span></span></div>
      ${kunde ? `<a class="zeile" href="#/k/${encodeURIComponent(kunde.id)}"><span class="zeile-main"><span class="zeile-sub">Kunde</span><span class="zeile-titel">👤 ${esc(kundenName(kunde))}${kunde.kundennummer ? ` · ${esc(kunde.kundennummer)}` : ''}</span></span><span class="pfeil">›</span></a>` : ''}
    </div>
    <div class="aktionen pf-aktionen">
      <button type="button" class="btn" id="pf-antworten">↩ Antworten</button>
      <button type="button" class="btn sekundaer" id="pf-projekt">＋ Projekt aus E-Mail</button>
      ${kunde ? '' : '<button type="button" class="btn sekundaer" id="pf-kunde">👤 Als Kunde anlegen</button>'}
      ${(n.labelIds || []).includes('INBOX') ? '<button type="button" class="btn sekundaer" id="pf-archiv">Archivieren</button>' : ''}
    </div>
    <div class="karte pf-text">${esc(text) || '<span class="mute">(kein Text)</span>'}</div>
    ${anhaenge.length ? `<h2 class="h2">Anhänge <small>${anhaenge.length}</small></h2>
      <div class="karte">${anhaenge.map((a, i) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">📎 ${esc(a.name)}</span><span class="zeile-sub">${esc(a.mime)}${a.groesse ? ` · ${Math.max(1, Math.round(a.groesse / 1024))} KB` : ''}</span></span>
        <span class="pf-anhang-knoepfe"><button type="button" class="btn sekundaer klein" data-anhang-zeigen="${i}">Öffnen</button>${kunde && (/^image\//.test(a.mime) || a.mime === 'application/pdf') ? `<button type="button" class="btn sekundaer klein" data-anhang-akte="${i}">In Kundenakte</button>` : ''}${/^image\/(jpeg|png|webp)$/.test(a.mime) || a.mime === 'application/pdf' ? `<button type="button" class="btn sekundaer klein" data-anhang-beleg="${i}">🧾 Eingangsrechnung</button>` : ''}</span></div>`).join('')}</div>` : ''}`;

  const anhangBlob = async (a) => new Blob([base64urlBytes(a.daten || await mail.anhang(id, a.anhangId))], { type: a.mime });
  view.querySelectorAll('[data-anhang-zeigen]').forEach((b) => b.addEventListener('click', async () => {
    const a = anhaenge[Number(b.dataset.anhangZeigen)];
    try { const url = URL.createObjectURL(await anhangBlob(a)); oeffneDatei(url); } catch (err) { toast(err.message, 'fehler'); }
  }));
  view.querySelectorAll('[data-anhang-akte]').forEach((b) => b.addEventListener('click', async () => {
    const a = anhaenge[Number(b.dataset.anhangAkte)];
    try {
      const blob = await anhangBlob(a);
      const name = new File([blob], a.name, { type: a.mime });
      if (await ladeDateienHoch([name], { kundeId: kunde.id })) { toast(`${a.name} liegt in der Kundenakte`, 'ok'); b.disabled = true; }
    } catch (err) { toast(err.message, 'fehler'); }
  }));
  view.querySelectorAll('[data-anhang-beleg]').forEach((b) => b.addEventListener('click', async () => {
    const a = anhaenge[Number(b.dataset.anhangBeleg)];
    try {
      const datei = new File([await anhangBlob(a)], a.name, { type: a.mime });
      await belegMitKi(datei, { quelle: 'postfach', lieferant: String(adresse(kopfWert(n, 'From')).name || '').slice(0, 120) });
    } catch (err) { toast(err.message, 'fehler'); }
  }));
  view.querySelector('#pf-archiv')?.addEventListener('click', async () => {
    try { await mail.archivieren(id); postfachZaehler({ neu: true }); toast('Archiviert', 'ok'); geheZu('#/postfach'); } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelector('#pf-projekt').addEventListener('click', async (ev) => {
    ev.currentTarget.disabled = true;
    await projektAusEmail(n, kunde);
  });
  view.querySelector('#pf-kunde')?.addEventListener('click', () => {
    const [vorname, ...rest] = (gegenueber.name || '').split(/\s+/).filter(Boolean);
    const s = sheet(`<h3>Neuer Kunde</h3>${kundenFormular({ vorname: rest.length ? vorname : '', nachname: rest.length ? rest.join(' ') : (vorname || ''), email: gegenueber.email })}`);
    s.querySelector('#kf').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const k = await speichereKunde(kundeAusFormular(ev.target));
        toast(`${kundenName(k)} angelegt${k.kundennummer ? ` (${k.kundennummer})` : ''}`, 'ok');
        route();
      } catch (err) { toast(err.message, 'fehler'); }
    });
  });
  view.querySelector('#pf-antworten').addEventListener('click', async () => {
    await mail.vorbereiten().catch(() => {});
    const anrede = kunde ? (kunde.anrede && kunde.nachname ? `Guten Tag ${kunde.anrede} ${kunde.nachname},` : `Hallo ${kunde.vorname || kundenName(kunde)},`) : 'Guten Tag,';
    const gruss = signaturAktiv() ? 'Mit freundlichen Grüßen' : `Mit freundlichen Grüßen\n${betrieb.inhaber || ''}\n${betrieb.firmenname || ''}`.trim();
    const wahl = kunde ? await anhangAuswahl(kunde) : [];
    const eigene = [];
    const s = sheet(`<h3>Antworten an ${esc(gegenueber.name || gegenueber.email)}</h3>
      <form id="pf-af">
        <label class="feld"><span>Betreff</span><input name="betreff" value="${esc(antwortBetreff(e.betreff))}" required></label>
        <div class="feld"><span>Mit KI vorformulieren</span>
          <div class="pf-ki"><input class="eingabe" name="kiStichworte" placeholder="Stichworte (optional), z. B. Termin Di ab 8 Uhr" aria-label="Stichworte für die KI"><button type="button" class="btn sekundaer" id="pf-ki">✨ Vorschlag</button></div></div>
        <label class="feld"><span>Nachricht</span><textarea name="text" rows="10" required>${esc(`${anrede}\n\n\n\n${gruss}`)}</textarea></label>
        <div class="feld"><span>Anhänge</span>
          <div class="pf-anhang-wahl" id="pf-anh">${wahl.map((w, i) => `<label class="check"><input type="checkbox" data-wahl="${i}"> <span>${esc(w.titel)}${w.sub ? ` <small class="mute">${esc(w.sub)}</small>` : ''}</span></label>`).join('')}</div>
          <label class="btn sekundaer klein">📎 Datei vom Gerät<input type="file" id="pf-datei" multiple hidden></label></div>
        <label class="check"><input type="checkbox" name="zitat" checked> <span>Ursprüngliche Nachricht anhängen</span></label>
        <button class="btn block" type="submit">Senden</button>
      </form>`);
    const ta = s.querySelector('textarea');
    ta.focus(); ta.setSelectionRange(anrede.length + 2, anrede.length + 2);
    s.querySelector('#pf-datei').addEventListener('change', (ev) => {
      const liste = s.querySelector('#pf-anh');
      for (const f of ev.target.files) {
        eigene.push(f);
        liste.insertAdjacentHTML('beforeend', `<label class="check"><input type="checkbox" data-eigen="${eigene.length - 1}" checked> <span>📎 ${esc(f.name)} <small class="mute">${esc(dateiGroesse(f.size))}</small></span></label>`);
      }
      ev.target.value = '';
    });
    s.querySelector('#pf-ki').addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const vorher = btn.textContent;
      btn.disabled = true; btn.textContent = 'KI schreibt …';
      try {
        const r = await ki.antwort({
          beschreibung: `Von: ${gegenueber.name || ''} <${gegenueber.email}>\nBetreff: ${e.betreff}\n\n${text}`.slice(0, 8000),
          stichworte: s.querySelector('[name="kiStichworte"]').value,
          gewerke: betrieb.gewerke, betrieb: betrieb.firmenname || '',
        });
        ta.value = `${r.antwort}\n\n${gruss}`;
        toast('Vorschlag eingesetzt – bitte prüfen und anpassen', 'ok');
      } catch (err) { toast(err.message, 'fehler'); } finally { btn.disabled = false; btn.textContent = vorher; }
    });
    s.querySelector('#pf-af').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const f = ev.target;
      const knopf = f.querySelector('button[type="submit"]');
      knopf.disabled = true;
      try {
        const anhaenge = [];
        for (const box of f.querySelectorAll('[data-wahl]:checked')) anhaenge.push(await wahl[Number(box.dataset.wahl)].holen());
        for (const box of f.querySelectorAll('[data-eigen]:checked')) { const d = eigene[Number(box.dataset.eigen)]; anhaenge.push({ name: d.name, mime: d.type || 'application/octet-stream', blob: d }); }
        const summe = anhaenge.reduce((n, x) => n + x.blob.size, 0);
        if (summe > MAX_MAIL_ANHANG) throw new Error(`Anhänge zusammen ${dateiGroesse(summe)} – höchstens ${dateiGroesse(MAX_MAIL_ANHANG)} möglich.`);
        if (!mail.bereit()) await mail.verbinden();
        await sendeMail({
          an: gegenueber.email, betreff: f.betreff.value.trim(),
          text: f.text.value, zitat: f.zitat.checked ? zitat(text, gegenueber.name || gegenueber.email, e.datum) : '',
          antwortAn: betrieb.email || '', threadId: e.threadId, antwortAuf: nachrichtId, anhaenge,
        });
        toast(anhaenge.length ? `Antwort mit ${anhaenge.length} ${anhaenge.length === 1 ? 'Anhang' : 'Anhängen'} gesendet` : 'Antwort gesendet', 'ok');
        schliesseSheet();
      } catch (err) { knopf.disabled = false; toast(err.message, 'fehler'); }
    });
  });
}

/** Neues Projekt aus einer E-Mail: Betreff und Text als Auftrag, Kunde gesetzt, Fotos (verkleinert) gleich mit. */
async function projektAusEmail(n, kunde) {
  const e = listenEintrag(n, kunde ? [kunde] : []);
  const text = nachrichtText(n);
  const beschreibung = `${e.betreff}\n\n${text}`.slice(0, 4000);
  const bilder = [];
  let zuViel = 0;
  for (const a of nachrichtAnhaenge(n).filter((x) => /^image\/(jpeg|png|webp|heic|heif|gif)$/i.test(x.mime))) {
    if (bilder.length >= MAX_BILDER) { zuViel++; continue; }
    try {
      const blob = new Blob([base64urlBytes(a.daten || await mail.anhang(n.id, a.anhangId))], { type: a.mime });
      const datei = new File([blob], a.name, { type: a.mime });
      const gross = await bildAlsDataUrl(datei, { maxSeite: 1024, qualitaet: 0.65 });
      const bild = bildPasstNoch(bilder, gross) && gross.length <= MAX_BILD_ZEICHEN ? gross : await bildAlsDataUrl(datei, { maxSeite: 720, qualitaet: 0.5 });
      if (bildPasstNoch(bilder, bild) && bild.length <= MAX_BILD_ZEICHEN) bilder.push(bild); else zuViel++;
    } catch { zuViel++; }
  }
  if ((n.labelIds || []).includes('UNREAD')) mail.alsGelesen(n.id).then(() => postfachZaehler({ neu: true })).catch(() => {});
  sichereEntwurf({ beschreibung, ort: kunde?.ort || '', bilder, ...(kunde ? { kundeId: kunde.id } : {}) });
  const fotos = bilder.length ? ` mit ${bilder.length} ${bilder.length === 1 ? 'Foto' : 'Fotos'}` : '';
  toast(`${kunde ? `Neues Projekt für ${kundenName(kunde)}` : 'Neues Projekt – Kunde danach im Projekt wählen'}${fotos}${zuViel ? ` (${zuViel} Foto${zuViel === 1 ? '' : 's'} passte${zuViel === 1 ? '' : 'n'} nicht mehr)` : ''}`);
  geheZu('#/neu');
}

/** Übersicht: neue Anfragen aus dem Formular auf der Website (Sammlung „anfragen“). */
async function zeichneWebAnfragen(box, kunden) {
  if (!box) return;
  const liste = offeneAnfragen(await store.list('anfragen').catch(() => []));
  if (!box.isConnected) return;
  if (!liste.length) { box.innerHTML = ''; return; }
  box.innerHTML = `
    <div class="label"><span>🌐 Anfragen von der Website</span><span>${liste.length}</span></div>
    <div class="karte" style="margin-bottom:22px">
      ${liste.slice(0, 6).map((a) => {
        const k = kundeZuAnfrage(a, kunden);
        return `<div class="zeile aufgabe aufgabe-anfrage">
          <button type="button" class="zeile-link" data-web-anfrage="${esc(a.id)}" style="background:none;border:0;padding:0;text-align:left;font:inherit;color:inherit">
            <span class="aufgabe-icon" aria-hidden="true">🌐</span>
            <span class="zeile-main"><span class="zeile-titel">${esc(a.name || a.email || 'Anfrage')}${k ? ' <span class="marke">Kunde</span>' : ''}</span>
            <span class="zeile-sub">${esc([a.leistung, a.ort, relativesDatum(a.eingegangenAm)].filter(Boolean).join(' · '))}</span></span>
          </button>
          <button type="button" class="btn sekundaer klein-btn" data-web-projekt="${esc(a.id)}" title="Kunde und Projekt aus dieser Anfrage anlegen">＋ Projekt</button>
          <button type="button" class="rund klein-rund" data-web-erledigt="${esc(a.id)}" aria-label="Erledigt" title="Erledigt (ohne Projekt)">✓</button>
        </div>`;
      }).join('')}
      ${liste.length > 6 ? `<p class="mute klein" style="padding:8px 14px">… und ${liste.length - 6} weitere</p>` : ''}
    </div>`;
  const finde = (id) => liste.find((a) => a.id === id);
  box.querySelectorAll('[data-web-anfrage]').forEach((b) => b.addEventListener('click', () => webAnfrageSheet(finde(b.dataset.webAnfrage), kunden)));
  box.querySelectorAll('[data-web-projekt]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try { await projektAusWebAnfrage(finde(b.dataset.webProjekt), kunden); } catch (err) { b.disabled = false; toast(err.message, 'fehler'); }
  }));
  box.querySelectorAll('[data-web-erledigt]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try { await webAnfrageErledigt(finde(b.dataset.webErledigt)); await zeichneWebAnfragen(box, kunden); } catch (err) { b.disabled = false; toast(err.message, 'fehler'); }
  }));
}

async function webAnfrageErledigt(a, extra = {}) {
  await store.put('anfragen', { ...a, status: extra.kundeId ? 'uebernommen' : 'erledigt', erledigtAm: new Date().toISOString(), erledigtVon: nutzer?.email || '', ...extra });
}

/** Kunde suchen bzw. anlegen, Anfrage als übernommen markieren, neue Kalkulation mit der Beschreibung öffnen. */
async function projektAusWebAnfrage(a, kunden) {
  let kunde = kundeZuAnfrage(a, kunden);
  if (!kunde) kunde = await speichereKunde(kundeAusAnfrage(a, { id: uid() }));
  await webAnfrageErledigt(a, { kundeId: kunde.id });
  schliesseSheet();
  sichereEntwurf({ beschreibung: beschreibungAusAnfrage(a), ort: [a.plz, a.ort].filter(Boolean).join(' ') || kunde.ort || '', bilder: [], kundeId: kunde.id });
  toast(`Neues Projekt für ${kundenName(kunde)} – Beschreibung aus der Website-Anfrage`, 'ok');
  geheZu('#/neu');
}

function webAnfrageSheet(a, kunden) {
  if (!a) return;
  const k = kundeZuAnfrage(a, kunden);
  const zeile = (titel, wert) => (wert ? `<div class="zeile" style="padding:8px 0"><span class="zeile-main"><span class="zeile-sub">${esc(titel)}</span><span class="zeile-titel" style="white-space:pre-wrap">${wert}</span></span></div>` : '');
  const adr = [a.strasse, [a.plz, a.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const tel = String(a.telefon || '').replace(/[^\d+]/g, '');
  const s = sheet(`
    <h3>${esc(a.name || 'Website-Anfrage')}</h3>
    <p class="mute" style="margin-top:-8px">${esc([ANFRAGE_QUELLEN[a.quelle] || 'Website', a.eingegangenAm ? `${formatDatum(String(a.eingegangenAm).slice(0, 10))}` : ''].filter(Boolean).join(' · '))}${k ? ` · schon Kunde: ${esc(kundenName(k))}` : ''}</p>
    <div class="karte" style="padding:4px 14px;margin-bottom:14px">
      ${zeile('Leistung', esc(a.leistung || ''))}
      ${zeile('Firma', esc(a.firma || ''))}
      ${zeile('E-Mail', a.email ? `<a href="mailto:${esc(a.email)}">${esc(a.email)}</a>` : '')}
      ${zeile('Telefon', tel ? `<a href="tel:${esc(tel)}">${esc(a.telefon)}</a>` : '')}
      ${zeile('Adresse', esc(adr))}
      ${zeile('Wunschtermin', esc(anfrageTermin(a)))}
      ${zeile(a.quelle === 'kontakt' ? 'Nachricht' : 'Angaben', esc(a.quelle === 'kontakt' ? (a.nachricht || a.beschreibung || '') : (a.beschreibung || a.nachricht || '')))}
    </div>
    <button type="button" class="btn block" id="wa-projekt">＋ ${k ? 'Projekt' : 'Kunde und Projekt'} anlegen</button>
    <button type="button" class="btn sekundaer block" id="wa-erledigt" style="margin-top:10px">✓ Erledigt (ohne Projekt)</button>`);
  s.querySelector('#wa-projekt').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    try { await projektAusWebAnfrage(a, kunden); } catch (err) { e.currentTarget.disabled = false; toast(err.message, 'fehler'); }
  });
  s.querySelector('#wa-erledigt').addEventListener('click', async () => {
    try { await webAnfrageErledigt(a); schliesseSheet(); route(); } catch (err) { toast(err.message, 'fehler'); }
  });
}

/** Übersicht: ungelesene E-Mails im Posteingang als „Neue Anfragen“ (nur wenn das Postfach verbunden ist). */
async function zeichneAnfragen(box, kunden) {
  if (!box || !mail.verfuegbar || !mail.postfachBereit()) return;
  let r;
  try { r = await mail.liste({ q: 'in:inbox is:unread category:primary', max: 6 }); } catch { return; }
  if (!box.isConnected) return;
  const liste = r.nachrichten.map((n) => ({ n, e: listenEintrag(n, kunden) }));
  if (!liste.length) { box.innerHTML = ''; return; }
  box.innerHTML = `
    <div class="label"><span>📥 Neue Anfragen</span><span>${liste.length}${r.weiter ? '+' : ''}</span></div>
    <div class="karte" style="margin-bottom:22px">
      ${liste.slice(0, 5).map(({ e }) => `
        <div class="zeile aufgabe aufgabe-anfrage">
          <a class="zeile-link" href="#/postfach/n/${encodeURIComponent(e.id)}">
            <span class="aufgabe-icon" aria-hidden="true">✉️</span>
            <span class="zeile-main"><span class="zeile-titel">${esc(e.kunde ? kundenName(e.kunde) : e.vonName)}${e.kunde ? ' <span class="marke">Kunde</span>' : ''}</span>
            <span class="zeile-sub">${esc(e.betreff)} · ${esc(relativesDatum(e.datum))}</span></span>
          </a>
          <button type="button" class="btn sekundaer klein-btn" data-anfrage-projekt="${esc(e.id)}" title="Projekt aus dieser Anfrage anlegen">＋ Projekt</button>
          <button type="button" class="rund klein-rund" data-anfrage-gelesen="${esc(e.id)}" aria-label="Als gelesen markieren" title="Als gelesen markieren">✓</button>
        </div>`).join('')}
      <a class="zeile" href="#/postfach"><span class="zeile-main"><span class="zeile-sub">Alle im Postfach ansehen</span></span><span class="pfeil">›</span></a>
    </div>`;
  box.querySelectorAll('[data-anfrage-projekt]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      const n = await mail.nachricht(b.dataset.anfrageProjekt);
      const von = adresse(kopfWert(n, 'From'));
      await projektAusEmail(n, kundeZuEmail(kunden, von.email));
    } catch (err) { b.disabled = false; toast(err.message, 'fehler'); }
  }));
  box.querySelectorAll('[data-anfrage-gelesen]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try { await mail.alsGelesen(b.dataset.anfrageGelesen); postfachZaehler({ neu: true }); await zeichneAnfragen(box, kunden); } catch (err) { b.disabled = false; toast(err.message, 'fehler'); }
  }));
}

// ---------------------------------------------------------------------------
// E-Mail-Signatur: Gmail-Signatur übernehmen, sonst aus Firmendaten / eigener Text
// ---------------------------------------------------------------------------
const signaturAktiv = () => (betrieb.mailSignatur || 'gmail') !== 'keine';

/** Signatur für ausgehende Mails: { text, html, quelle } oder null. */
async function mailSignatur() {
  const quelle = SIGNATUR_QUELLEN[betrieb.mailSignatur] ? betrieb.mailSignatur : 'gmail';
  if (quelle === 'keine') return null;
  if (quelle === 'gmail') {
    const html = await mail.gmailSignatur().catch(() => null);
    if (html && html.trim()) return { html, text: htmlZuText(html).trim(), quelle: 'gmail' };
  }
  if (quelle === 'eigen') {
    const s = signaturAusText(betrieb.mailSignaturText);
    if (s) return { ...s, quelle: 'eigen' };
  }
  const s = signaturAusBetrieb(betrieb);
  return s ? { ...s, quelle: 'firma' } : null;
}

/** Wie mail.sende, hängt aber die Signatur an (und das Zitat darunter). */
async function sendeMail({ text, zitat: z = '', ...rest }) {
  const signatur = await mailSignatur().catch(() => null);
  const t = mitSignatur({ text, signatur, zitat: z });
  return mail.sende({ ...rest, text: t.text, html: t.html });
}

/** Höchstgröße aller Anhänge einer Antwort (Gmail erlaubt 25 MB inkl. Kodierung). */
const MAX_MAIL_ANHANG = 15 * 1024 * 1024;

/** Was man einer Antwort an den Kunden anhängen kann: Angebote/Rechnungen seiner Projekte und Dateien aus der Kundenakte. */
async function anhangAuswahl(kunde) {
  const [projekte, akte] = await Promise.all([store.list('projekte'), store.list('akte').catch(() => [])]);
  const wahl = [];
  const alleEigenen = projekte.filter((p) => p.kundeId === kunde.id && !p._geloescht);
  const projektIds = new Set(alleEigenen.map((p) => p.id));
  const eigene = alleEigenen
    .sort((a, b) => String(b.aktualisiertAm || b.erstelltAm || '').localeCompare(String(a.aktualisiertAm || a.erstelltAm || '')))
    .slice(0, 8);
  for (const p of eigene) {
    if (p.angebot?.nummer && p.ergebnis?.positionen?.length) {
      wahl.push({ titel: `📄 Angebot ${p.angebot.nummer}`, sub: anzeigeTitel(p), holen: async () => belegAlsAnhang(p, 'angebot', kunde) });
    }
    if (p.rechnung?.nummer) {
      wahl.push({ titel: `📄 Rechnung ${p.rechnung.nummer}`, sub: anzeigeTitel(p), holen: async () => belegAlsAnhang(p, 'rechnung', kunde) });
    }
  }
  akte.filter((x) => (x.kundeId === kunde.id || projektIds.has(x.projektId)) && !x._geloescht && x.url && (x.art === 'dokument' || x.art === 'foto'))
    .sort((a, b) => String(b.erstelltAm || '').localeCompare(String(a.erstelltAm || '')))
    .slice(0, 12)
    .forEach((x) => wahl.push({
      titel: `${x.art === 'foto' ? '🖼' : '📎'} ${x.name || (x.art === 'foto' ? 'Foto' : 'Dokument')}`,
      sub: `${formatDatum(String(x.erstelltAm || '').slice(0, 10))} · Kundenakte`,
      holen: async () => {
        const res = await fetch(x.url).catch(() => null);
        if (!res?.ok) throw new Error(`${x.name || 'Datei'} konnte nicht geladen werden.`);
        return { name: x.name || (x.art === 'foto' ? 'foto.jpg' : 'dokument.pdf'), mime: x.mime || res.headers.get('Content-Type') || 'application/octet-stream', blob: await res.blob() };
      },
    }));
  return wahl;
}

/** Angebots- bzw. Rechnungs-PDF wie beim normalen Versand (Schlusstext und Anhänge wie am Beleg bzw. voreingestellt). */
async function belegAlsAnhang(p, art, kunde) {
  const beleg = art === 'rechnung' ? p.rechnung : p.angebot;
  const typ = art === 'rechnung' && beleg.storno ? 'storno' : art;
  const anhaenge = anhangSeiten(anhangVorschlag({ betrieb, kunde, typ, beleg }), await aktuelleRechtstexte());
  const modul = await import('./pdf.js');
  const args = { projekt: p, betrieb, kunde, detailgrad: beleg.detailgrad || 'einzelpreise', schlusstext: schlusstextFuerBeleg(betrieb, art, beleg), anhaenge };
  const pdf = art === 'rechnung' ? await modul.rechnungPdf({ ...args, beleg }) : await modul.angebotPdf(args);
  return { name: pdf.dateiname, mime: 'application/pdf', blob: pdf.blob };
}

// ---------------------------------------------------------------------------
// Menü: eine Liste für Menü-Seite, Seitenleiste (PC) und Wegweiser
// ---------------------------------------------------------------------------
function menue() {
  return [
    { titel: 'Kunden & Anfragen', eintraege: [
      mail.verfuegbar && { route: 'postfach', icon: '📥', titel: 'Postfach', sub: 'Gmail: Anfragen lesen, beantworten, Kunden und Projekten zuordnen' },
      { route: 'kunden', icon: '👤', titel: 'Kunden', sub: 'Kundenakte mit Projekten, Belegen, Fotos und Dokumenten' },
      mail.verfuegbar && { route: 'serienmail', icon: '📣', titel: 'Serien-Mail', sub: 'Info oder Angebot an ausgewählte Kunden – mit Platzhaltern und Werbe-Einwilligung' },
    ] },
    { titel: 'Angebote & Kalkulation', eintraege: [
      { route: 'vorlagen', icon: '★', titel: 'Vorlagen', sub: 'Häufige Aufträge in Sekunden als Angebot' },
      { route: 'preise', icon: '€', titel: 'Eigene Preise', sub: 'Haben bei der Kalkulation Vorrang' },
      { route: 'grosshandel', icon: '🏬', titel: 'Großhandel (Datanorm, IDS)', sub: 'Artikel und Einkaufspreise, Bestellung im Shop per IDS-Connect' },
      { route: 'texte', icon: '📝', titel: 'Schlusstexte, AGB & Widerruf', sub: 'Texte zur Auswahl und Anlagen für Angebote und Rechnungen' },
    ] },
    { titel: 'Aufträge & Baustelle', eintraege: [
      { route: 'vertraege', icon: '📑', titel: 'Verträge', sub: 'Wartungsverträge und Daueraufträge mit wiederkehrender Rechnung' },
      { route: 'subunternehmer', icon: '🤝', titel: 'Subunternehmer', sub: 'Nachunternehmer mit Freistellungsbescheinigung, Nachweisen, Vergaben und Kosten' },
      { route: 'protokollvorlagen', icon: '📋', titel: 'Protokollvorlagen', sub: 'Eigene Protokolle mit Prüfpunkten, Feldern und Tabellen' },
    ] },
    { titel: 'Team & Zeiten', eintraege: [
      { route: 'team', icon: '👷', titel: 'Team', sub: werkora.verfuegbar ? 'Aufträge einplanen, Zeiten freigeben, Wartungen abrechnen' : 'Aufträge einplanen, Zeiten freigeben' },
      { route: 'kapazitaet', icon: '📊', titel: 'Kapazität', sub: 'Wer hat wann noch Luft? Verfügbare und verplante Tage je Woche, Auftragsbestand' },
      { route: 'tour', icon: '🧭', titel: 'Tourenplanung', sub: 'Tagesroute je Mitarbeiter: beste Reihenfolge, Fahrzeiten, Navigation' },
      { route: 'mitarbeiter', icon: '🧑‍🔧', titel: 'Mitarbeiter', sub: werkoraTeam() ? 'Kommen aus Werkora, Akte in Berger KI' : 'Anlegen, Vertrag, Urlaub, Stunden, Dokumente' },
    ] },
    { titel: 'Material & Fahrzeuge', eintraege: [
      { route: 'inventar', icon: '📦', titel: 'Lager, Werkzeug & Fahrzeuge', kurz: 'Lager & Fahrzeuge', sub: 'Bestand, Entnahmen fürs Projekt, wer hat welches Gerät, Prüfungen, HU' },
      { route: 'fahrtenbuch', icon: '🚗', titel: 'Fahrtenbuch', sub: 'Fahrten je Fahrzeug fürs Finanzamt: km, Ziel, Zweck, Prüfung auf Lücken, PDF' },
    ] },
    { titel: 'Finanzen & Buchhaltung', eintraege: [
      { route: 'eingang', icon: '🧾', titel: 'Eingangsrechnungen', sub: 'Lieferantenrechnungen per Foto oder PDF mit KI erfassen, Projekten zuordnen' },
      { route: 'kasse', icon: '💶', titel: 'Kassenbuch', sub: 'Barkasse: Einnahmen und Ausgaben, Kassensturz, Monats-PDF und DATEV' },
      { route: 'bank', icon: '🏦', titel: 'Zahlungsabgleich', sub: 'Kontoauszug laden, Zahlungen Rechnungen zuordnen und als bezahlt buchen' },
      { route: 'liquiditaet', icon: '📈', titel: 'Liquiditätsvorschau', kurz: 'Liquidität', sub: 'Kontostand der nächsten Wochen aus offenen Rechnungen, Eingangsrechnungen, Verträgen und festen Kosten' },
      { route: 'auswertung', icon: '📊', titel: 'Auswertung', sub: 'Umsatz, offene Posten, Angebotsquote, Kalkulation vs. Ist' },
      { route: 'automatik', icon: '✉️', titel: 'Automatik: Versand & Buchhaltung', kurz: 'Automatik', sub: `Rechnungen automatisch per E-Mail senden${lexware.verfuegbar ? ' und in Lexware buchen' : ''}, Angebote nachfassen` },
      { route: 'datev', icon: '📤', titel: 'DATEV-Export', sub: 'Ausgangs- und Eingangsrechnungen als Buchungsstapel fürs Steuerbüro' },
      { route: 'gobd', icon: '📘', titel: 'GoBD-Verfahrensdokumentation', kurz: 'GoBD-Dokumentation', sub: 'Für Finanzamt und Steuerbüro als PDF' },
    ] },
    { titel: 'Einstellungen', eintraege: [
      { route: 'firma', icon: '⌂', titel: 'Firmendaten & Kalkulation', kurz: 'Firmendaten', sub: 'Logo, Adresse, Bank, Stundensatz, MwSt.' },
      { route: 'sicherheit', icon: '🔐', titel: 'Sicherheit', sub: 'Zwei-Faktor-Anmeldung mit Authenticator-App' },
      eigeneKonten() && rolle?.role === 'admin' && { route: 'benutzer', icon: '🔑', titel: 'Benutzer & Rollen', kurz: 'Benutzer', sub: 'Wer Berger KI nutzen darf, Einladungen, Verbindungen' },
      { route: 'kalender', icon: '🗓', titel: 'Google Kalender', sub: 'Projekttermine automatisch in deinen Google-Kalender' },
      { route: 'felder', icon: '🧩', titel: 'Eigene Datenfelder', kurz: 'Datenfelder', sub: 'Zusätzliche Angaben bei Projekten und Kunden' },
      (werkora.verfuegbar || lexware.verfuegbar) && { route: 'import', icon: '⇄', titel: 'Daten übernehmen', sub: 'Kunden, Artikel, Angebote und Rechnungen aus Werkora oder Lexware' },
    ] },
  ].map((g) => ({ ...g, eintraege: g.eintraege.filter(Boolean) }));
}

function menuePunkt(route) {
  for (const g of menue()) {
    const e = g.eintraege.find((x) => x.route === route);
    if (e) return { gruppe: g.titel, ...e };
  }
  return null;
}

let navSignatur = '';
const ZAEHLER = '<span class="zaehler" data-pf-zaehler hidden></span>';

// Ungelesene E-Mails im Posteingang: höchstens einmal pro Minute bei Gmail nachfragen
const pfZaehler = { wert: null, zeit: 0, laeuft: null };
function postfachZaehler({ neu = false } = {}) {
  const zeige = () => document.querySelectorAll('[data-pf-zaehler]').forEach((el) => {
    el.hidden = !pfZaehler.wert;
    el.textContent = pfZaehler.wert > 99 ? '99+' : String(pfZaehler.wert || '');
    el.setAttribute('aria-label', `${pfZaehler.wert || 0} ungelesen`);
  });
  if (!mail.verfuegbar || !mail.postfachBereit()) return;
  zeige();
  if (pfZaehler.laeuft || (!neu && Date.now() - pfZaehler.zeit < 60000)) return;
  pfZaehler.laeuft = mail.ungelesen()
    .then((n) => { pfZaehler.wert = n; pfZaehler.zeit = Date.now(); zeige(); })
    .catch(() => { pfZaehler.zeit = Date.now(); })
    .finally(() => { pfZaehler.laeuft = null; });
}
// Menügruppen ein- und ausklappen (Menü-Seite und PC-Seitenleiste, je Gerät gemerkt)
const MENUE_ZU = 'kk-menue-zu';
function zugeklappt() {
  try { return new Set(JSON.parse(localStorage.getItem(MENUE_ZU) || '[]')); } catch { return new Set(); }
}
function klappeGruppe(titel) {
  const zu = zugeklappt();
  if (zu.has(titel)) zu.delete(titel); else zu.add(titel);
  try { localStorage.setItem(MENUE_ZU, JSON.stringify([...zu])); } catch { /* privat */ }
  zeigeGruppen();
}
/** Zustand auf alle Gruppen-Überschriften im Dokument übertragen. */
function zeigeGruppen() {
  const zu = zugeklappt();
  document.querySelectorAll('[data-gruppe]').forEach((k) => k.setAttribute('aria-expanded', String(!zu.has(k.dataset.gruppe))));
  document.querySelectorAll('[data-in-gruppe]').forEach((el) => el.classList.toggle('zu', zu.has(el.dataset.inGruppe)));
}
tabbar.addEventListener('click', (e) => {
  const k = e.target.closest('[data-gruppe]');
  if (k) { e.preventDefault(); klappeGruppe(k.dataset.gruppe); }
});

/** Tableiste (Handy: Übersicht, Kunden, ＋, Menü) bzw. Seitenleiste mit allen Bereichen (PC). */
function baueNavigation() {
  const gruppen = menue();
  const sig = JSON.stringify(gruppen.map((g) => g.eintraege.map((e) => e.route)));
  if (sig === navSignatur) return;
  navSignatur = sig;
  tabbar.innerHTML = `
    <a href="#/" data-tab="projekte"><span class="tab-icon">▦</span><span>Übersicht</span></a>
    <a href="#/kunden" data-tab="kunden"><span class="tab-icon">👤</span><span>Kunden</span></a>
    <a href="#/neu" data-tab="neu" class="tab-neu" aria-label="Neue Kalkulation"><span class="tab-plus">＋</span></a>
    ${gruppen.map((g) => ({ ...g, eintraege: g.eintraege.filter((e) => e.route !== 'kunden') })).filter((g) => g.eintraege.length).map((g) => `<button type="button" class="tab-gruppe nur-breit" data-gruppe="${esc(g.titel)}" aria-expanded="true">${esc(g.titel)}<span class="gruppe-pfeil" aria-hidden="true">▾</span></button>${g.eintraege.map((e) => `<a href="#/${e.route}" data-tab="${e.route}" data-in-gruppe="${esc(g.titel)}" class="nur-breit"><span class="tab-icon">${e.icon}</span><span>${esc(e.kurz || e.titel)}</span>${e.route === 'postfach' ? ZAEHLER : ''}</a>`).join('')}`).join('')}
    <a href="#/profil" data-tab="profil" class="tab-menue"><span class="tab-icon">☰</span><span>Menü</span>${menue().some((g) => g.eintraege.some((e) => e.route === 'postfach')) ? '<span class="zaehler nur-schmal" data-pf-zaehler hidden></span>' : ''}</a>`;
  zeigeGruppen();
}

function geheZu(hash) {
  plattform.geheZu(hash);
}

function kopf({ zurueck = '#/', rechts = '' } = {}) {
  // Wegweiser: Menü › Bereich, damit klar ist, wo die Seite liegt
  const punkt = zurueck === '#/profil' ? menuePunkt(plattform.pfad().replace(/^#\/?/, '').split('/')[0]) : null;
  const krume = punkt ? `<nav class="krume" aria-label="Pfad"><a href="#/profil">Menü</a><span aria-hidden="true">›</span><span>${esc(punkt.gruppe)}</span></nav>` : '';
  return `<div class="topbar"><a class="rund" href="${zurueck}" aria-label="Zurück">${ICON.zurueck}</a>${krume}${rechts}</div>`;
}

// ---------------------------------------------------------------------------
// Login / Registrierung
// ---------------------------------------------------------------------------
function renderLogin(modus = 'login') {
  const titel = { login: 'Anmelden', registrieren: 'Konto erstellen', vergessen: 'Passwort zurücksetzen' }[modus];
  view.innerHTML = `
    <div class="login">
      <div class="login-logo">B</div>
      <h1 class="h1" style="margin:12px 0 6px">${esc(CONFIG.appName)}</h1>
      <p class="mute" style="margin:0 0 28px">Für Bau, Handwerk und Dienstleistung: Auftrag beschreiben, Fotos machen – die KI kalkuliert Arbeitsaufwand und Material und erstellt dein Angebot.</p>
      <form id="login-form" class="karte" style="padding:20px">
        <h2 class="h2" style="margin-top:0">${titel}</h2>
        ${modus === 'login' && CONFIG.loginHinweis ? `<p class="mute klein" style="margin:-4px 0 14px">${esc(CONFIG.loginHinweis)}</p>` : ''}
        ${modus !== 'vergessen' && sessionStorage.getItem(EINLADUNG_KEY) ? '<p class="hinweis-band" id="einladung-hinweis">👷 Du wurdest ins Team eingeladen. Melde dich an – oder lege unten mit „Neu hier?“ ein eigenes Konto an. Danach bist du automatisch mit deinem Betrieb verbunden.</p>' : ''}
        <label class="feld"><span>E-Mail</span><input name="email" type="email" autocomplete="username" required></label>
        ${modus !== 'vergessen' ? `<label class="feld"><span>Passwort</span><input name="passwort" type="password" autocomplete="${modus === 'login' ? 'current-password' : 'new-password'}" minlength="${modus === 'login' ? 6 : 8}" required></label>` : ''}
        ${modus === 'registrieren' ? `<label class="check"><input type="checkbox" name="agb" required> <span>Ich akzeptiere die ${CONFIG.datenschutzUrl ? `<a href="${esc(CONFIG.datenschutzUrl)}" target="_blank" rel="noopener">Datenschutzerklärung</a>` : 'Datenschutzerklärung'}.</span></label>` : ''}
        <button class="btn block" type="submit">${titel}</button>
        <p class="fehler" id="login-fehler" hidden></p>
        <div class="login-links">
          ${modus === 'login' ? `${CONFIG.registrierungOffen === false && !sessionStorage.getItem(EINLADUNG_KEY) ? '' : `<a href="#" data-modus="registrieren">${sessionStorage.getItem(EINLADUNG_KEY) ? 'Neu hier? Konto anlegen' : 'Neu hier? Kostenlos registrieren'}</a>`}<a href="#" data-modus="vergessen">Passwort vergessen?</a>` : '<a href="#" data-modus="login">Zurück zur Anmeldung</a>'}
        </div>
      </form>
      <p class="mute klein" style="text-align:center;margin-top:20px">
        ${CONFIG.impressumUrl ? `<a href="${esc(CONFIG.impressumUrl)}" target="_blank" rel="noopener">Impressum</a>` : ''}
        ${CONFIG.datenschutzUrl ? ` · <a href="${esc(CONFIG.datenschutzUrl)}" target="_blank" rel="noopener">Datenschutz</a>` : ''}
      </p>
    </div>`;
  view.querySelectorAll('[data-modus]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); renderLogin(a.dataset.modus); }));
  const form = view.querySelector('#login-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { email, passwort } = formularDaten(form);
    const fehler = view.querySelector('#login-fehler');
    const btn = form.querySelector('button[type=submit]');
    fehler.hidden = true;
    btn.disabled = true;
    try {
      if (modus === 'vergessen') {
        await auth.passwortVergessen(email);
        toast('E-Mail zum Zurücksetzen wurde gesendet.', 'ok');
        renderLogin('login');
        return;
      }
      if (modus === 'registrieren') await auth.registrieren(email, passwort);
      else await auth.anmelden(email, passwort);
      nutzer = await auth.aktuellerNutzer();
      await ladeBetrieb();
      geheZu('#/');
    } catch (err) {
      if (err.code === 'zweiter-faktor') { zweiterFaktorSchritt(form); return; }
      fehler.textContent = err.message;
      fehler.hidden = false;
      btn.disabled = false;
    }
  });
}

/** Anmeldung, Schritt 2: Code aus der Authenticator-App. */
function zweiterFaktorSchritt(form) {
  form.outerHTML = `<form id="code-login" class="karte" style="padding:20px">
    <h2 class="h2" style="margin-top:0">🔐 Zwei-Faktor-Anmeldung</h2>
    <p class="mute">Öffne deine Authenticator-App und gib den aktuellen 6-stelligen Code für ${esc(CONFIG.appName)} ein.</p>
    <label class="feld"><span>Code</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" pattern="[0-9 ]{6,7}" required autofocus></label>
    <button class="btn block" type="submit">Anmelden</button>
    <p class="fehler" id="code-fehler" hidden></p>
    <div class="login-links"><a href="#" id="code-zurueck">Zurück zur Anmeldung</a></div>
    <p class="mute klein" style="margin-top:12px">Kein Zugriff auf die App (z. B. Handy verloren)? Ein Admin kann die Zwei-Faktor-Anmeldung in der Firebase-Konsole zurücksetzen.</p>
  </form>`;
  const f = view.querySelector('#code-login');
  f.code.focus();
  view.querySelector('#code-zurueck').addEventListener('click', (e) => { e.preventDefault(); renderLogin('login'); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = f.querySelector('button[type=submit]');
    const fehler = f.querySelector('#code-fehler');
    btn.disabled = true;
    fehler.hidden = true;
    try {
      await auth.anmeldenMitCode(f.code.value);
      nutzer = await auth.aktuellerNutzer();
      await ladeBetrieb();
      geheZu('#/');
      route();
    } catch (err) {
      fehler.textContent = err.message;
      fehler.hidden = false;
      btn.disabled = false;
      f.code.value = '';
      f.code.focus();
    }
  });
}

// ---------------------------------------------------------------------------
// Ersteinrichtung des Betriebs
// ---------------------------------------------------------------------------
function gewerkeChips(ausgewaehlt) {
  return BEREICHE.map((b) => `
    <div class="bereich-titel">${esc(b.titel)}</div>
    <div class="chips-wrap">${b.gewerke.map((g) => `
      <label class="chip-check"><input type="checkbox" name="gewerk" value="${esc(g)}" ${ausgewaehlt.includes(g) ? 'checked' : ''}><span>${esc(g)}</span></label>`).join('')}</div>`).join('');
}

function leseGewerke(form) {
  return Array.from(form.querySelectorAll('input[name="gewerk"]:checked')).map((i) => i.value);
}

function renderEinrichten() {
  const b = betrieb;
  view.innerHTML = `
    <h1 class="h1">Willkommen!</h1>
    ${eigenerTeamLogin() ? `<details class="karte einladung-karte" ${einladungFehler ? 'open' : ''}>
      <summary>👷 Du bist Mitarbeiter und hast einen Einladungscode?</summary>
      <p class="mute klein">Den Code bekommst du von deinem Chef (Menü › Mitarbeiter › App-Zugang). Danach siehst du deine Baustellen und erfasst deine Zeiten – einen eigenen Betrieb musst du dann nicht einrichten.</p>
      ${einladungFehler ? `<p class="fehler">${esc(einladungFehler)}</p>` : ''}
      <form id="code-form" class="reihe">
        <label class="feld"><span>Einladungscode</span><input name="code" placeholder="ABCD-EFGH-JKMN" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label>
        <button class="btn" type="submit" style="align-self:end">Einlösen</button>
      </form>
    </details>` : ''}
    <p class="mute" style="margin-top:-12px">Ein paar Angaben zu deinem Betrieb – sie stehen später auf deinen Angeboten und die KI kalkuliert damit.</p>
    <form id="form" class="stack">
      <div class="label">Betrieb</div>
      <label class="feld"><span>Firmenname *</span><input name="firmenname" value="${esc(b.firmenname)}" required></label>
      <label class="feld"><span>Inhaber/in</span><input name="inhaber" value="${esc(b.inhaber)}" autocomplete="name"></label>
      <label class="feld"><span>Straße und Hausnummer *</span><input name="strasse" value="${esc(b.strasse)}" required autocomplete="address-line1"></label>
      <div class="reihe">
        <label class="feld"><span>PLZ *</span><input name="plz" value="${esc(b.plz)}" required inputmode="numeric" autocomplete="postal-code"></label>
        <label class="feld"><span>Ort *</span><input name="ort" value="${esc(b.ort)}" required autocomplete="address-level2"></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>Telefon</span><input name="telefon" value="${esc(b.telefon)}" type="tel" autocomplete="tel"></label>
        <label class="feld"><span>E-Mail</span><input name="email" value="${esc(b.email)}" type="email"></label>
      </div>
      <div class="label">Was macht dein Betrieb? <span class="mute" style="text-transform:none;letter-spacing:0">(mehrere möglich)</span></div>
      ${gewerkeChips(b.gewerke || [])}
      <div class="label">Kalkulation</div>
      <div class="reihe">
        <label class="feld"><span>Stundensatz netto (€) *</span><input name="stundensatz" type="number" step="0.5" min="1" value="${esc(b.stundensatz)}" required inputmode="decimal"></label>
        <label class="feld"><span>Materialaufschlag (%)</span><input name="materialaufschlag" type="number" step="1" min="0" max="100" value="${esc(b.materialaufschlag)}" inputmode="numeric"></label>
      </div>
      <label class="check"><input type="checkbox" name="kleinunternehmer" ${b.kleinunternehmer ? 'checked' : ''}> <span>Kleinunternehmer (§ 19 UStG, keine MwSt. auf Angeboten)</span></label>
      <button class="btn block" type="submit">Los geht's →</button>
    </form>`;
  view.querySelector('#code-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = normalisiereCode(formularDaten(e.target).code);
    if (code.length !== 12) { einladungFehler = 'Der Code hat 12 Zeichen (Buchstaben und Ziffern).'; route(); return; }
    einladungFehler = '';
    sessionStorage.setItem(EINLADUNG_KEY, code);
    e.target.querySelector('button').disabled = true;
    await ladeBetrieb();
    geheZu('#/');
  });
  const form = view.querySelector('#form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const daten = formularDaten(form);
    delete daten.gewerk;
    await speichereBetrieb({ ...daten, gewerke: leseGewerke(form), eingerichtet: true });
    toast('Betrieb eingerichtet', 'ok');
    geheZu('#/');
  });
}

// ---------------------------------------------------------------------------
// Projekte
// ---------------------------------------------------------------------------
const ANSICHT_KEY = 'kk-projekt-ansicht';
let suchText = '';
let sucheFokussieren = false;
let eigeneDatenGeprueft = null;

async function renderProjekte() {
  const vertraege = await vertraegeBeimStart();
  if (vertraege.neu.length) toast(`${vertraege.neu.length} Vertragsrechnung${vertraege.neu.length === 1 ? '' : 'en'} automatisch erstellt: ${vertraege.neu.map((p) => p.rechnung.nummer).join(', ')}`, 'ok');
  const vHinweis = vertraege.hinweis;
  if (uebernahmeHinweis) { toast(uebernahmeHinweis, 'ok'); uebernahmeHinweis = null; }
  if (gemeinsam() && eigeneDatenGeprueft === null) eigeneDatenGeprueft = (await persoenlicheDaten().catch(() => null)) || false;
  const eigeneDaten = eigeneDatenGeprueft;
  const [projekte, preise, kunden, inventar] = await Promise.all([store.list('projekte'), store.list('preise'), store.list('kunden'), store.list('inventar').catch(() => [])]);
  projekte.sort((a, b) => (b.geaendertAm || '').localeCompare(a.geaendertAm || ''));
  const kundenById = Object.fromEntries(kunden.map((k) => [k.id, k]));

  const schritte = [
    { titel: 'Betrieb einrichten', erledigt: betriebVollstaendig(betrieb), href: '#/firma' },
    { titel: 'Erste Kalkulation erstellen', sub: 'Auftrag beschreiben und die KI rechnen lassen', erledigt: projekte.some((p) => p.ergebnis), href: '#/neu' },
    { titel: 'Logo und Bankverbindung hinterlegen', sub: 'Erscheinen auf deinen Angeboten', erledigt: !!(betrieb.logoDataUrl && betrieb.iban), href: '#/firma' },
    { titel: 'Eigene Preise anlegen', sub: 'Die KI nutzt deine Preise zuerst', erledigt: preise.length > 0, href: '#/preise' },
  ];
  const erledigt = schritte.filter((s) => s.erledigt).length;
  const zeigeOnboarding = erledigt < schritte.length && localStorage.getItem(ONBOARDING_KEY) !== '1';
  const { kennzahlen: kz, aufgaben } = startUebersicht(projekte, { heute: heuteIso() });
  for (const f of faelligePruefungen(projekte, { heute: heuteIso() })) {
    aufgaben.push({ art: 'pruefung', projekt: f.projekt, titel: `Wiederholungsprüfung ${f.ueberfaellig ? 'überfällig' : 'fällig'}`, sub: `${f.pr.anlage ? `${f.pr.anlage} · ` : ''}bis ${formatDatum(f.pr.naechste)}` });
  }
  for (const f of faelligeProtokolle(projekte, { heute: heuteIso() })) {
    if (f.geplant && f.geplant.datum >= heuteIso()) continue; // steht unter den Terminen
    aufgaben.push({ art: 'wartung', projekt: f.projekt, titel: `${f.folge.label} ${f.ueberfaellig ? 'überfällig' : 'fällig'}`, sub: `${f.objekt ? `${f.objekt} · ` : ''}${f.geplant ? `Termin war am ${formatDatum(f.geplant.datum)}` : `${f.ueberfaellig ? 'seit' : 'am'} ${formatDatum(f.naechste)}`}` });
  }
  for (const f of faelligeGeraetepruefungen(projekte, { heute: heuteIso() })) {
    aufgaben.push({ art: 'geraete', projekt: f.projekt, titel: `Geräteprüfung ${f.ueberfaellig ? 'überfällig' : 'fällig'}`, sub: `${f.gp.bereich ? `${f.gp.bereich} · ` : ''}ab ${formatDatum(f.naechste)}` });
  }
  for (const f of bewertungFaellig(projekte, { heute: heuteIso(), link: betrieb.bewertungLink })) {
    aufgaben.push({ art: 'bewertung', projekt: f.projekt, titel: 'Um Bewertung bitten', sub: `bezahlt ${f.tage ? `vor ${f.tage} Tag${f.tage === 1 ? '' : 'en'}` : 'heute'}` });
  }
  const ueberfaelligIds = new Set(aufgaben.filter((a) => a.art === 'mahnen').map((a) => a.projekt.id));
  const termineBald = naechsteTermine(projekte);
  const versandOffen = offeneVersaende(projekte);
  // Angebote, die automatisch nachgefasst werden: nicht zusätzlich als Aufgabe
  const nachfassListe = faelligeNachfassungen(projekte, kundenById);
  if (nachfassListe.length) {
    const ids = new Set(nachfassListe.map((x) => x.projekt.id));
    for (let i = aufgaben.length - 1; i >= 0; i--) if (aufgaben[i].art === 'nachfassen' && ids.has(aufgaben[i].projekt.id)) aufgaben.splice(i, 1);
    if (mail.bereit()) setTimeout(() => automatischNachfassen(), 0);
  }
  const nachfassOffen = mail.bereit() ? [] : nachfassListe;
  const kalOffen = kalEinst().auto && kalEinst().offen && !kalender.bereit();
  const invFaellig = inventarFaellig(inventar, heuteIso());
  if (kalEinst().auto && kalender.bereit() && Date.now() - (kalEinst().letzter?.zeit || 0) > 10 * 60000) planeKalenderAbgleich(500);
  const ansicht = localStorage.getItem(ANSICHT_KEY) === 'board' ? 'board' : 'liste';
  setTimeout(() => synchronisiereLinks(projekte), 0);
  setTimeout(() => synchronisiereTerminLinks(projekte), 0);
  setTimeout(() => synchronisiereZahlLinks(projekte), 0);
  setTimeout(() => synchronisierePortale(projekte, kunden), 0);
  setTimeout(() => zeichnePortalPost(view.querySelector('#portal-post'), kunden).catch((err) => console.warn('Portal-Nachrichten:', err.message)), 0);
  setTimeout(() => zeichneChatPost(view.querySelector('#chat-post'), projekte).catch((err) => console.warn('Chat:', err.message)), 0);
  setTimeout(() => { const box = view.querySelector('#plantafel'); if (box) zeichnePlantafel(box).catch((err) => { console.error(err); box.innerHTML = ''; }); }, 0);
  setTimeout(() => zeichneAnfragen(view.querySelector('#anfragen'), kunden.filter((k) => !k._geloescht)).catch((err) => console.warn('Anfragen:', err.message)), 0);
  setTimeout(() => zeichneWebAnfragen(view.querySelector('#web-anfragen'), kunden).catch((err) => console.warn('Website-Anfragen:', err.message)), 0);
  setTimeout(() => holeMeldungen().then((n) => { if (n && !plattform.pfad().replace(/^#\/?/, '') && !document.getElementById('sheet-bg')) route(); }), 0);
  const AUFGABE_ICON = { mahnen: '⚠', termin: '📅', nachfassen: '📞', nachtrag: '➕', rechnung: '🧾', einbehalt: '🔓', kalkulieren: '✎', mangel: '🔧', pruefung: '🔌', geraete: '🏷', wartung: '🔁', bewertung: '⭐' };
  const kachel = (titel, wert, sub, warn = false) => `<div class="kachel ${warn ? 'warn' : ''}"><span class="kachel-titel">${esc(titel)}</span><b>${esc(wert)}</b>${sub ? `<span class="kachel-sub">${esc(sub)}</span>` : ''}</div>`;

  view.innerHTML = `
    <h1 class="h1">Übersicht</h1>
    ${DEMO_MODUS ? '<p class="hinweis-band">Demo-Modus: Daten werden nur in diesem Browser gespeichert.</p>' : ''}
    ${eigeneDaten ? `<div class="hinweis-band uebernahme">Du hast noch eigene Daten aus der Zeit vor dem gemeinsamen Bestand (${eigeneDaten.projekte} Projekte, ${eigeneDaten.kunden} Kunden). Sie sind für die anderen nicht sichtbar. <button type="button" class="btn klein" id="uebernehmen">In den gemeinsamen Bestand übernehmen</button></div>` : ''}
    ${projekte.length ? `<div class="kacheln">
      ${kachel('Offene Forderungen', formatEuro(kz.offen), kz.ueberfaellig ? `davon ${formatEuro(kz.ueberfaellig)} überfällig` : `${kz.offenAnzahl} Rechnung${kz.offenAnzahl === 1 ? '' : 'en'}`, kz.ueberfaellig > 0)}
      ${kachel('Auftragsbestand', formatEuro(kz.auftragsbestand), `${kz.auftraege} Auftr${kz.auftraege === 1 ? 'ag' : 'äge'} · netto`)}
      ${kachel('Offene Angebote', formatEuro(kz.angeboteOffen), `${kz.angeboteOffenAnzahl} Angebot${kz.angeboteOffenAnzahl === 1 ? '' : 'e'} · netto`)}
      ${kz.einbehalte ? kachel('Einbehalte', formatEuro(kz.einbehalte), 'noch auszuzahlen') : kachel('Annahmequote', kz.quote === null ? '–' : `${kz.quote} %`, 'angenommene Angebote')}
    </div>` : ''}
    <div class="uebersicht-kopf">
    <div id="web-anfragen"></div>
    <div id="portal-post"></div>
    <div id="chat-post"></div>
    <div id="anfragen"></div>
    ${aufgaben.length || vHinweis || versandOffen.length || nachfassOffen.length || kalOffen || invFaellig.length ? `<div>
      <div class="label"><span>Braucht dich</span><span>${aufgaben.length + (vHinweis ? 1 : 0) + (versandOffen.length ? 1 : 0) + (nachfassOffen.length ? 1 : 0) + (kalOffen ? 1 : 0) + (invFaellig.length ? 1 : 0)}</span></div>
      <div class="karte" style="margin-bottom:22px">
        ${kalOffen ? '<div class="zeile aufgabe aufgabe-kalender"><button type="button" class="zeile-link" id="kalender-offen"><span class="aufgabe-icon" aria-hidden="true">🗓</span><span class="zeile-main"><span class="zeile-titel">Termine in den Google-Kalender übertragen</span><span class="zeile-sub">Termine wurden geändert · Google-Verbindung abgelaufen</span></span></button><span class="pfeil">›</span></div>' : ''}
        ${versandOffen.length ? `<div class="zeile aufgabe aufgabe-versand"><button type="button" class="zeile-link" id="versand-offen"><span class="aufgabe-icon" aria-hidden="true">✉️</span><span class="zeile-main"><span class="zeile-titel">${versandOffen.length} Rechnung${versandOffen.length === 1 ? '' : 'en'} per E-Mail senden</span><span class="zeile-sub">${esc(versandOffen.map((x) => x.beleg.nummer).slice(0, 4).join(', '))} · Google-Verbindung fehlte</span></span></button><span class="pfeil">›</span></div>` : ''}
        ${nachfassOffen.length ? `<div class="zeile aufgabe aufgabe-nachfassen"><button type="button" class="zeile-link" id="nachfass-offen"><span class="aufgabe-icon" aria-hidden="true">📨</span><span class="zeile-main"><span class="zeile-titel">${nachfassOffen.length} Angebot${nachfassOffen.length === 1 ? '' : 'e'} automatisch nachfassen</span><span class="zeile-sub">${esc(nachfassOffen.map((x) => x.projekt.angebot.nummer).slice(0, 4).join(', '))} · Erinnerung per E-Mail · Google-Verbindung fehlt</span></span></button><span class="pfeil">›</span></div>` : ''}
        ${invFaellig.length ? `<div class="zeile aufgabe aufgabe-inventar"><a class="zeile-link" href="#/inventar"><span class="aufgabe-icon" aria-hidden="true">📦</span><span class="zeile-main"><span class="zeile-titel">${invFaellig.length === 1 ? esc(invFaellig[0].titel) : `${invFaellig.length} Punkte bei Lager, Werkzeug & Fahrzeugen`}</span><span class="zeile-sub">${esc(invFaellig.slice(0, 3).map((f) => (f.art === 'nachbestellen' ? `${f.eintrag.name}: Bestand niedrig` : `${f.titel} ${f.ueberfaellig ? 'überfällig' : `am ${formatDatum(f.datum)}`}`)).join(' · '))}</span></span></a><span class="pfeil">›</span></div>` : ''}
        ${vHinweis ? `<div class="zeile aufgabe aufgabe-vertrag"><a class="zeile-link" href="#/vertraege"><span class="aufgabe-icon" aria-hidden="true">📑</span><span class="zeile-main"><span class="zeile-titel">${vHinweis.anzahlFaellig} Vertragsrechnung${vHinweis.anzahlFaellig === 1 ? '' : 'en'} fällig</span><span class="zeile-sub">${esc(vHinweis.faellig.map((x) => x.v.titel).slice(0, 3).join(', '))}</span></span></a><span class="pfeil">›</span></div>` : ''}
        ${aufgaben.slice(0, 8).map((a) => `
          <div class="zeile aufgabe aufgabe-${esc(a.art)}">
            <a class="zeile-link" href="#/p/${encodeURIComponent(a.projekt.id)}">
              <span class="aufgabe-icon" aria-hidden="true">${AUFGABE_ICON[a.art] || '•'}</span>
              <span class="zeile-main"><span class="zeile-titel">${esc(a.titel)}${a.betrag ? ` · ${esc(formatEuro(a.betrag))}` : ''}</span>
              <span class="zeile-sub">${esc(kundenName(kundenById[a.projekt.kundeId]) || anzeigeTitel(a.projekt))}${a.sub ? ` · ${esc(a.sub)}` : ''}</span></span>
            </a>
            ${a.art === 'nachfassen' ? `<button type="button" class="btn sekundaer klein-btn" data-nachgefasst="${esc(a.projekt.id)}" title="Heute nachgefasst">✓ Erledigt</button>`
    : a.art === 'bewertung' ? `<button type="button" class="btn sekundaer klein-btn" data-bewertung="${esc(a.projekt.id)}">⭐ Anfragen</button>` : '<span class="pfeil">›</span>'}
          </div>`).join('')}
        ${aufgaben.length > 8 ? `<p class="mute klein" style="margin:8px 12px">… und ${aufgaben.length - 8} weitere</p>` : ''}
      </div></div>` : ''}
    ${termineBald.length ? `<div>
      <div class="label"><span>📅 Nächste Termine</span><span><button type="button" class="rund klein-rund" id="alle-ics" aria-label="Alle in den Kalender">⤓</button></span></div>
      <div class="karte" style="margin-bottom:22px">${termineBald.slice(0, 6).map((t) => `
        <a class="zeile" href="#/p/${encodeURIComponent(t.projekt.id)}">
          <span class="termin-datum"><b>${esc(formatDatum(t.datum).slice(0, 2))}</b><span>${esc(MONAT_KURZ[Number(t.datum.slice(5, 7)) - 1])}</span></span>
          <span class="zeile-main"><span class="zeile-titel">${esc(t.titel)}${t.von ? ` · ${esc(t.von)}${t.bis ? `–${esc(t.bis)}` : ''}` : ''}</span><span class="zeile-sub">${esc(anzeigeTitel(t.projekt))}${t.projekt.ort ? ` · ${esc(t.projekt.ort)}` : ''}</span></span>
          <span class="pfeil">›</span>
        </a>`).join('')}</div></div>` : ''}
    ${zeigeOnboarding ? `<div>
      <div class="label"><span>Erste Schritte</span><span>${erledigt}/${schritte.length}<button type="button" class="rund klein-rund" id="onb-zu" aria-label="Ausblenden">✕</button></span></div>
      <div class="karte" style="margin-bottom:26px">
        ${schritte.map((s) => `
          <a class="zeile ${s.erledigt ? 'erledigt' : ''}" href="${s.href}">
            <span class="haken ${s.erledigt ? 'an' : ''}">${s.erledigt ? '✓' : ''}</span>
            <span class="zeile-main"><span class="zeile-titel">${esc(s.titel)}</span>${s.erledigt || !s.sub ? '' : `<span class="zeile-sub">${esc(s.sub)}</span>`}</span>
            ${s.erledigt ? '' : '<span class="pfeil">›</span>'}
          </a>`).join('')}
      </div></div>` : ''}
    </div>
    <section class="plantafel-bereich" id="plantafel" aria-label="Plantafel"></section>
    ${projekte.length === 0 ? `
      <div class="leer">
        <div class="leer-icon">📐</div>
        <p>Noch keine Projekte.<br>Beschreibe deinen ersten Auftrag – die KI kalkuliert ihn.</p>
        <a class="btn" href="#/neu">+ Neue Kalkulation</a>
      </div>` : `
      <div class="liste-kopf">
        <h2 class="h2">Projekte <small>${projekte.length}</small></h2>
        <label class="suche"><span aria-hidden="true">🔍</span><input id="suche" type="search" placeholder="Suchen: Kunde, Ort, Nummer, Position …" value="${esc(suchText)}" autocomplete="off" aria-label="Projekte und Kunden durchsuchen"><kbd class="nur-breit">Strg K</kbd></label>
        <div class="segment ansicht-wahl" role="radiogroup" aria-label="Ansicht">
          <label><input type="radio" name="ansicht" value="liste" ${ansicht === 'liste' ? 'checked' : ''}><span>☰ Liste</span></label>
          <label><input type="radio" name="ansicht" value="board" ${ansicht === 'board' ? 'checked' : ''}><span>▦ Board</span></label>
        </div>
      </div>
      <div id="projekt-bereich"></div>`}`;

  const projektKarte = (p) => {
    const sum = p.ergebnis ? summen(p.ergebnis.positionen, steuerFuer(betrieb, p)) : null;
    const kunde = kundenById[p.kundeId];
    return `
      <a class="projekt" href="#/p/${encodeURIComponent(p.id)}">
        <span class="thumb" style="${p.bilder?.[0] ? `background-image:url('${esc(p.bilder[0])}')` : ''}">${p.bilder?.[0] ? '' : '📝'}</span>
        <span class="zeile-main">
          <span class="zeile-titel ellipsis">${esc(anzeigeTitel(p))}</span>
          <span class="zeile-sub ellipsis">${ueberfaelligIds.has(p.id) ? '⚠ überfällig · ' : ''}${p.laeuft ? '⏱ läuft · ' : ''}${kunde ? `${esc(kundenName(kunde))} · ` : ''}${esc(STATUS[p.status] || p.status)} · ${esc(relativesDatum(p.geaendertAm))}</span>
          ${sum ? `<span class="betrag">${esc(formatEuro(betrieb.kleinunternehmer ? sum.netto : sum.brutto))}</span>` : ''}
        </span>
        <span class="pfeil">›</span>
      </a>`;
  };
  const boardKarte = (p) => {
    const sum = p.ergebnis ? summen(auftragsPositionen(p), steuerFuer(betrieb, p)) : null;
    const kunde = kundenById[p.kundeId];
    return `
      <a class="board-karte ${ueberfaelligIds.has(p.id) ? 'warn' : ''}" href="#/p/${encodeURIComponent(p.id)}" draggable="true" data-id="${esc(p.id)}">
        <span class="zeile-titel">${esc(anzeigeTitel(p))}</span>
        <span class="zeile-sub">${kunde ? esc(kundenName(kunde)) : 'ohne Kunde'}${p.ort ? ` · ${esc(p.ort)}` : ''}</span>
        <span class="board-fuss"><span>${ueberfaelligIds.has(p.id) ? '⚠ überfällig' : p.laeuft ? '⏱ läuft' : esc(STATUS[p.status] || p.status)}</span>${sum ? `<b>${esc(formatEuro(sum.netto))}</b>` : ''}</span>
      </a>`;
  };

  const bereich = view.querySelector('#projekt-bereich');
  const zeichne = () => {
    if (!bereich) return;
    const modus = view.querySelector('input[name="ansicht"]:checked')?.value || 'liste';
    const treffer = suchText.trim() ? suche(suchText, { projekte, kunden }) : null;
    const liste = treffer ? treffer.projekte : projekte;
    const kundenTreffer = treffer ? treffer.kunden.slice(0, 5) : [];
    const kundenHtml = kundenTreffer.length ? `
      <div class="label">Kunden</div>
      <div class="karte" style="margin-bottom:16px">${kundenTreffer.map((k) => `
        <a class="zeile" href="#/k/${encodeURIComponent(k.id)}"><span class="zeile-main"><span class="zeile-titel">👤 ${esc(kundenName(k))}</span><span class="zeile-sub">${esc([k.ort, k.telefon, k.email].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></a>`).join('')}
      </div>` : '';
    if (treffer && !liste.length && !kundenTreffer.length) {
      bereich.innerHTML = `<p class="mute" style="text-align:center;margin:24px 0">Nichts gefunden für „${esc(suchText.trim())}“.</p>`;
      return;
    }
    if (modus === 'board') {
      const spalten = BOARD_SPALTEN.filter((sp) => sp.id !== 'abgelehnt' || liste.some((p) => boardSpalte(p) === 'abgelehnt'));
      bereich.innerHTML = `${kundenHtml}
        <p class="mute klein nur-breit-block">Karten mit der Maus in eine andere Spalte ziehen, um den Stand zu ändern.</p>
        <div class="board">${spalten.map((sp) => {
          const karten = liste.filter((p) => boardSpalte(p) === sp.id);
          const netto = karten.reduce((n, p) => n + (p.ergebnis ? summen(auftragsPositionen(p), betrieb).netto : 0), 0);
          return `<section class="board-spalte" data-spalte="${sp.id}">
            <header><span>${esc(sp.titel)} <small>${karten.length}</small></span>${netto ? `<small>${esc(formatEuro(netto))}</small>` : ''}</header>
            <div class="board-karten">${karten.map(boardKarte).join('') || '<p class="board-leer">–</p>'}</div>
          </section>`;
        }).join('')}</div>`;
      bindeBoard(bereich, projekte);
    } else {
      bereich.innerHTML = `${kundenHtml}${treffer && kundenTreffer.length && liste.length ? '<div class="label">Projekte</div>' : ''}<div class="projekt-liste">${liste.map(projektKarte).join('')}</div>`;
    }
  };
  zeichne();
  const sucheFeld = view.querySelector('#suche');
  sucheFeld?.addEventListener('input', () => { suchText = sucheFeld.value; zeichne(); });
  sucheFeld?.addEventListener('keydown', (e) => { if (e.key === 'Escape') { suchText = ''; sucheFeld.value = ''; zeichne(); sucheFeld.blur(); } });
  if (sucheFokussieren && sucheFeld) { sucheFokussieren = false; sucheFeld.focus(); sucheFeld.select(); }
  view.querySelectorAll('input[name="ansicht"]').forEach((r) => r.addEventListener('change', () => { localStorage.setItem(ANSICHT_KEY, r.value); zeichne(); }));
  view.querySelectorAll('[data-nachgefasst]').forEach((b) => b.addEventListener('click', async () => {
    const p = projekte.find((x) => x.id === b.dataset.nachgefasst);
    if (!p) return;
    await speichereProjekt({ ...p, nachgefasstAm: heuteIso() });
    toast('Erledigt – in 7 Tagen erinnere ich dich wieder, falls noch keine Antwort da ist.', 'ok');
    renderProjekte();
  }));
  view.querySelectorAll('[data-bewertung]').forEach((b) => b.addEventListener('click', () => {
    const p = projekte.find((x) => x.id === b.dataset.bewertung);
    if (p) bewertungSheet(p);
  }));
  view.querySelector('#alle-ics')?.addEventListener('click', () => ladeKalender(termineBald, 'Termine.ics'));
  view.querySelector('#versand-offen')?.addEventListener('click', () => versandSheet());
  view.querySelector('#nachfass-offen')?.addEventListener('click', () => nachfassSheet());
  view.querySelector('#kalender-offen')?.addEventListener('click', async () => {
    try { await kalender.verbinden(); await kalenderAbgleich({ melden: true }); route(); } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelector('#uebernehmen')?.addEventListener('click', async (e) => {
    if (!(await bestaetigen(`Deine eigenen ${eigeneDaten.projekte} Projekte und ${eigeneDaten.kunden} Kunden in den gemeinsamen Bestand übernehmen? Danach sehen alle Admin- und Büro-Konten sie. Die Firmendaten des gemeinsamen Bestands bleiben, die Rechnungsnummern laufen mit der höheren Nummer weiter.`, { ja: 'Übernehmen', gefahr: false }))) return;
    e.target.disabled = true;
    try {
      const n = await uebernimmPersoenlicheDaten(zaehlerZusammen);
      await ladeBetrieb();
      eigeneDatenGeprueft = false;
      toast(`${n} Einträge übernommen`, 'ok');
      route();
    } catch (err) { e.target.disabled = false; toast(err.message, 'fehler'); }
  });
  view.querySelector('#onb-zu')?.addEventListener('click', (e) => {
    e.preventDefault();
    localStorage.setItem(ONBOARDING_KEY, '1');
    renderProjekte();
  });
}

/** Board: Karten per Ziehen (Maus) in eine andere Spalte verschieben. */
function bindeBoard(bereich, projekte) {
  let gezogen = null;
  bereich.querySelectorAll('.board-karte').forEach((k) => {
    k.addEventListener('dragstart', (e) => { gezogen = k.dataset.id; e.dataTransfer.setData('text/plain', gezogen); e.dataTransfer.effectAllowed = 'move'; k.classList.add('zieht'); });
    k.addEventListener('dragend', () => { k.classList.remove('zieht'); bereich.querySelectorAll('.board-spalte').forEach((sp) => sp.classList.remove('ziel')); });
  });
  bereich.querySelectorAll('.board-spalte').forEach((sp) => {
    sp.addEventListener('dragover', (e) => { e.preventDefault(); sp.classList.add('ziel'); });
    sp.addEventListener('dragleave', (e) => { if (!sp.contains(e.relatedTarget)) sp.classList.remove('ziel'); });
    sp.addEventListener('drop', async (e) => {
      e.preventDefault();
      sp.classList.remove('ziel');
      const p = projekte.find((x) => x.id === (e.dataTransfer.getData('text/plain') || gezogen));
      if (!p || boardSpalte(p) === sp.dataset.spalte) return;
      try {
        const status = statusFuerSpalte(p, sp.dataset.spalte);
        if (status === 'bezahlt') { bezahltDialog(p, { danach: () => route() }); return; }
        if (status === p.status) return;
        await speichereProjekt({ ...p, status });
        toast(`„${anzeigeTitel(p)}“: ${STATUS[status]}`, 'ok');
        renderProjekte();
      } catch (err) { toast(err.message, 'fehler'); }
    });
  });
}

// Strg+K (bzw. ⌘K) oder „/“: Suche öffnen – von jeder Seite aus
document.addEventListener('keydown', (e) => {
  if (!nutzer) return;
  const tippt = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
  const strgK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
  if (!strgK && !(e.key === '/' && !tippt)) return;
  e.preventDefault();
  const feld = view.querySelector('#suche');
  if (feld) { feld.focus(); feld.select(); return; }
  sucheFokussieren = true;
  if ((plattform.pfad().replace(/^#\/?/, '') || '') === '') route(); else geheZu('#/');
});

// ---------------------------------------------------------------------------
// Neues Projekt erfassen
// ---------------------------------------------------------------------------
function ladeEntwurf() {
  try { return JSON.parse(sessionStorage.getItem(ENTWURF_KEY) || 'null') || { beschreibung: '', ort: '', bilder: [] }; } catch { return { beschreibung: '', ort: '', bilder: [] }; }
}
function sichereEntwurf(e) {
  try { sessionStorage.setItem(ENTWURF_KEY, JSON.stringify(e)); } catch { /* Speicher voll - Entwurf bleibt im Speicher */ }
}

function renderNeu() {
  const entwurf = ladeEntwurf();
  view.innerHTML = `
    <div class="topbar" style="margin-top:8px">
      <h1 class="h1" style="margin:0">Neue Kalkulation</h1>
      <button type="button" class="rund primaer" id="los" aria-label="Weiter">${ICON.weiter}</button>
    </div>
    <textarea id="text" class="editor" placeholder="Beschreibe den Auftrag – z. B.&#10;• Bad ca. 6 m² komplett sanieren, Wanne raus, bodengleiche Dusche&#10;• Büro 250 m² zweimal pro Woche reinigen&#10;• Garage 6 × 3 m mauern inkl. Fundament&#10;• 3-Zimmer-Wohnung entrümpeln, 2. OG ohne Aufzug">${esc(entwurf.beschreibung)}</textarea>
    <div id="bilder" class="vorschau"></div>
    <div class="aktionen">
      <div id="ort-host"></div>
      <div class="chips">
        <label class="chip">＋ Fotos<input type="file" id="foto" accept="image/*" multiple hidden></label>
        <button type="button" class="chip" id="ort-btn">📍 <span id="ort-label" class="ellipsis">${esc(entwurf.ort || 'Standort')}</span></button>
        <button type="button" class="chip grau" id="mic" hidden>🎙️ Diktieren</button>
        <button type="button" class="chip" id="vorlage-btn">📋 Aus Vorlage</button>
        <label class="chip">📄 LV (GAEB)<input type="file" id="gaeb-datei" accept=".x81,.x83,.x84,.x86,.X81,.X83,.X84,.X86,.xml,application/xml,text/xml" hidden></label>
      </div>
    </div>`;
  const text = view.querySelector('#text');
  const bilderHost = view.querySelector('#bilder');
  view.querySelector('#vorlage-btn').addEventListener('click', () => waehleVorlage(entwurf));
  view.querySelector('#gaeb-datei').addEventListener('change', (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) gaebEinlesen(f, { ort: entwurf.ort }); });
  const sichern = () => sichereEntwurf(entwurf);
  text.addEventListener('input', () => { entwurf.beschreibung = text.value; sichern(); });
  if (!entwurf.beschreibung) setTimeout(() => text.focus(), 50);

  const zeichneBilder = () => {
    bilderHost.innerHTML = entwurf.bilder.map((b, i) => `<div class="vorschau-bild" style="background-image:url('${esc(b)}')"><button type="button" data-i="${i}" aria-label="Foto entfernen">✕</button></div>`).join('');
    bilderHost.querySelectorAll('button').forEach((btn) => btn.addEventListener('click', () => {
      entwurf.bilder.splice(Number(btn.dataset.i), 1);
      sichern();
      zeichneBilder();
    }));
  };
  zeichneBilder();

  view.querySelector('#foto').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    for (const file of files) {
      if (entwurf.bilder.length >= MAX_BILDER) { toast(`Maximal ${MAX_BILDER} Fotos pro Projekt.`); break; }
      try {
        const gross = await bildAlsDataUrl(file, { maxSeite: 1024, qualitaet: 0.65 });
        const klein = bildPasstNoch(entwurf.bilder, gross) && gross.length <= MAX_BILD_ZEICHEN ? gross : await bildAlsDataUrl(file, { maxSeite: 720, qualitaet: 0.5 });
        if (!bildPasstNoch(entwurf.bilder, klein) || klein.length > MAX_BILD_ZEICHEN) { toast('Kein Platz mehr für weitere Fotos.'); break; }
        entwurf.bilder.push(klein);
      } catch (err) { toast(err.message, 'fehler'); }
    }
    sichern();
    zeichneBilder();
  });

  view.querySelector('#ort-btn').addEventListener('click', () => {
    const host = view.querySelector('#ort-host');
    if (host.innerHTML) { host.innerHTML = ''; return; }
    host.innerHTML = `<input class="eingabe" id="ort" placeholder="Adresse des Einsatzorts" value="${esc(entwurf.ort)}" autocomplete="street-address">`;
    const feld = host.querySelector('#ort');
    feld.addEventListener('input', () => {
      entwurf.ort = feld.value.trim();
      sichern();
      view.querySelector('#ort-label').textContent = entwurf.ort || 'Standort';
    });
    feld.focus();
  });

  const mic = view.querySelector('#mic');
  plattform.diktat().then((d) => {
    if (!d || !mic.isConnected) return;
    mic.hidden = false;
    let aktiv = false;
    let basis = '';
    mic.addEventListener('click', () => {
      if (aktiv) { d.stoppe(); return; }
      basis = text.value.replace(/\s+$/, '');
      aktiv = true;
      mic.classList.add('aktiv');
      mic.textContent = '■ Stopp';
      d.starte({
        zwischen: (z) => { text.value = `${basis}${z ? ` ${z}` : ''}`; },
        fertig: (f) => {
          basis = `${basis ? `${basis} ` : ''}${f}`;
          text.value = basis;
          entwurf.beschreibung = basis;
          sichern();
        },
        ende: (fehler) => {
          aktiv = false;
          mic.classList.remove('aktiv');
          mic.textContent = '🎙️ Diktieren';
          text.value = basis;
          entwurf.beschreibung = basis;
          sichern();
          if (fehler) toast(`Diktat: ${fehler}`, 'fehler');
        },
      });
    });
  }).catch(() => {});

  view.querySelector('#los').addEventListener('click', async () => {
    const beschreibung = text.value.trim();
    if (beschreibung.length < 10) { toast('Bitte beschreibe den Auftrag etwas genauer.'); text.focus(); return; }
    const p = neuesProjekt({ id: uid(), beschreibung, ort: entwurf.ort, bilder: entwurf.bilder });
    if (entwurf.kundeId) p.kundeId = entwurf.kundeId;
    await speichereProjekt(p);
    sessionStorage.removeItem(ENTWURF_KEY);
    geheZu(`#/p/${p.id}/fragen`);
  });
}

async function ladeProjekt(id) {
  const p = await store.get('projekte', id);
  if (!p) throw new Error('Dieses Projekt gibt es nicht (mehr).');
  return p;
}

function meinName() {
  return nutzer?.name || nutzer?.anzeige || nutzer?.email || 'Unbekannt';
}

async function speichereProjekt(p) {
  if (gemeinsam() && p.geaendertAm) {
    const gespeichert = await store.get('projekte', p.id);
    if (aenderungskonflikt(gespeichert, p, meinName())) {
      const text = `${gespeichert.geaendertVon} hat dieses Projekt gerade geändert. Die Ansicht wurde neu geladen – bitte deine Änderung noch einmal machen.`;
      toast(text, 'fehler');
      route();
      throw Object.assign(new Error(text), { code: 'konflikt' });
    }
  }
  let neu = { ...p, geaendertAm: new Date().toISOString(), geaendertVon: meinName() };
  const kalVorher = kalEinst().auto ? kalenderMerkmale(await store.get('projekte', p.id).catch(() => null)) : null;
  await store.put('projekte', neu);
  ansichtVeraltet = true;
  neu = await veroeffentlicheBaustelle(neu);
  if (kalVorher !== null && kalVorher !== kalenderMerkmale(neu)) planeKalenderAbgleich();
  return neu;
}

// ---------------------------------------------------------------------------
// Mitarbeiter-Zugang (Büro-Seite): Baustellenblatt veröffentlichen, Meldungen übernehmen
// ---------------------------------------------------------------------------
// Mit Werkora: Werkora-Konten im gemeinsamen Bestand; ohne: Konten per Einladungscode
const teamZugangMoeglich = () => (werkora.verfuegbar ? gemeinsam() : eigenerTeamLogin());


/** Schreibt das Baustellenblatt (ohne Preise) für zugeteilte Mitarbeiter bzw. entfernt es. */
async function veroeffentlicheBaustelle(p) {
  if (!teamZugangMoeglich()) return p;
  const ids = p.mitarbeiterIds || [];
  try {
    if (ids.length) {
      const kunde = p.kundeId ? await store.get('kunden', p.kundeId) : null;
      await store.put('baustellen', baustelleAusProjekt(p, kunde, betrieb));
      if (!p.baustelleAktiv) { p = { ...p, baustelleAktiv: true }; await store.put('projekte', p); }
    } else if (p.baustelleAktiv) {
      await store.remove('baustellen', p.id);
      p = { ...p, baustelleAktiv: false };
      await store.put('projekte', p);
    }
    chatTeamNachziehen(p.id, ids).catch((err) => console.warn('Chat-Team:', err?.message || err));
  } catch (err) { console.error('Baustellenblatt:', err); toast('Baustellenblatt fürs Team konnte nicht aktualisiert werden.', 'fehler'); }
  return p;
}

let meldungenGeholt = 0;
/** Holt Meldungen von der Baustelle und trägt sie in die Projekte ein (höchstens alle 30 s). */
async function holeMeldungen({ sofort = false } = {}) {
  if (!teamZugangMoeglich() || (!sofort && Date.now() - meldungenGeholt < 30000)) return 0;
  meldungenGeholt = Date.now();
  let meldungen;
  try { meldungen = await store.list('meldungen'); } catch (err) { console.warn('Meldungen:', err?.message); return 0; }
  if (!meldungen.length) return 0;
  let gesamt = 0;
  const proProjekt = new Map();
  for (const m of meldungen) proProjekt.set(m.projektId, [...(proProjekt.get(m.projektId) || []), m]);
  for (const [projektId, liste] of proProjekt) {
    // Als Transaktion: holen zwei Büro-Geräte gleichzeitig ab, zählt jede Meldung nur einmal
    // (meldungenUebernommen im Projekt).
    let gespeichert = null;
    try {
      const n = await store.transaktion([['projekte', projektId]], (_b, [p]) => {
        if (!p) return { wert: 0 };
        const { projekt, akte, uebernommen } = meldungenAnwenden(p, liste, { neueId: uid });
        if (!uebernommen) return { wert: 0 };
        gespeichert = { ...projekt, geaendertAm: new Date().toISOString(), geaendertVon: meinName() };
        return { schreiben: [['projekte', gespeichert], ...akte.map((a) => ['akte', a])], wert: uebernommen };
      });
      gesamt += n;
      if (n && gespeichert) await veroeffentlicheBaustelle(gespeichert);
      for (const m of liste) await store.remove('meldungen', m.id).catch(() => {});
    } catch (err) { console.warn('Meldungen übernehmen:', err?.message || err); }
  }
  if (gesamt) ansichtVeraltet = true;
  if (gesamt) toast(`👷 ${gesamt} Meldung${gesamt === 1 ? '' : 'en'} von der Baustelle übernommen`, 'ok');
  return gesamt;
}

// ---------------------------------------------------------------------------
// Live: Änderungen von Kolleginnen und Kollegen sofort sehen (gemeinsamer Bestand)
// ---------------------------------------------------------------------------
let liveBeenden = [];
let liveTimer = null;
let liveGeaendert = new Set();

function starteLive() {
  stoppeLive();
  if (!nutzer || mitarbeiterModus || !(gemeinsam() || eigenerTeamLogin())) return;
  liveBeenden = ['projekte', 'kunden', 'vertraege', 'akte', 'termine', 'mitarbeiter', 'zeiten'].map((samm) => store.beobachte(samm, (aenderungen) => {
    const fremd = aenderungen.filter((a) => a.typ === 'removed' || !a.daten?.geaendertVon || a.daten.geaendertVon !== meinName());
    if (!fremd.length) return;
    for (const a of fremd) liveGeaendert.add(`${samm}:${a.daten?.id || ''}`);
    planeLiveAktualisierung();
  }));
  if (teamZugangMoeglich()) {
    liveBeenden.push(store.beobachte('meldungen', (aenderungen) => {
      if (!aenderungen.some((a) => a.typ === 'added')) return;
      holeMeldungen({ sofort: true }).then((n) => { if (n) { liveGeaendert.add('meldungen:'); planeLiveAktualisierung(); } });
    }));
    // Chat: Zähler im Projekt und Übersicht auffrischen (nicht, solange der Chat offen ist)
    liveBeenden.push(store.beobachte(CHAT_SAMMLUNG, (aenderungen) => {
      const neu = aenderungen.filter((a) => a.typ === 'added' && a.daten?.uid !== nutzer?.uid);
      if (!neu.length || neu.every((a) => a.daten?.projektId === chatOffenFuer())) return;
      liveGeaendert.add('chat:');
      planeLiveAktualisierung();
    }));
  }
}

function stoppeLive() {
  liveBeenden.forEach((f) => { try { f(); } catch { /* schon beendet */ } });
  liveBeenden = [];
}

/** Sammelt Änderungen kurz und erneuert dann die Ansicht – nie mitten in einer Eingabe. */
function planeLiveAktualisierung() {
  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => {
    const seite = (plattform.pfad().replace(/^#\/?/, '') || '').split('/').filter(Boolean);
    const sicher = ['', 'kunden', 'vertraege', 'auswertung', 'team'].includes(seite[0] || '') || (['p', 'k'].includes(seite[0]) && !seite[2]);
    const betrifft = seite[0] === 'p' ? [...liveGeaendert].some((k) => k === `projekte:${seite[1]}` || k.startsWith('akte:') || k === 'meldungen:' || k === 'chat:')
      : seite[0] === 'k' ? [...liveGeaendert].some((k) => k === `kunden:${seite[1]}` || k.startsWith('projekte:') || k.startsWith('akte:')) : true;
    const beschaeftigt = document.getElementById('sheet-bg') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if (!betrifft) { liveGeaendert.clear(); return; }
    if (sicher && !beschaeftigt) {
      liveGeaendert.clear();
      route({ scroll: window.scrollY });
      return;
    }
    zeigeLiveHinweis();
  }, 700);
}

function zeigeLiveHinweis() {
  if (document.getElementById('live-hinweis')) return;
  const el = document.createElement('button');
  el.type = 'button';
  el.id = 'live-hinweis';
  el.className = 'live-hinweis';
  el.textContent = '🔄 Neue Änderungen von Kollegen – tippen zum Aktualisieren';
  el.addEventListener('click', () => { el.remove(); liveGeaendert.clear(); route({ scroll: window.scrollY }); });
  document.body.appendChild(el);
}

function teamAbschnitt(p) {
  if (!teamZugangMoeglich() && !tafel.eigen) return '';
  return `<h2 class="h2">Team auf der Baustelle</h2>
    <div class="chip-reihe" id="team-baustelle"><button type="button" class="chip ${(p.mitarbeiterIds || []).length ? '' : 'grau'}" id="team-zuteilen">👷 ${(p.mitarbeiterIds || []).length ? `${p.mitarbeiterIds.length} zugeteilt …` : 'Mitarbeiter zuteilen'}</button>${teamZugangMoeglich() ? '<button type="button" class="chip" id="chat-oeffnen">💬 Chat mit der Baustelle</button>' : ''}</div>`;
}

// ---------------------------------------------------------------------------
// Chat Baustelle <-> Büro (Büro-Seite); Fenster in chat-ansicht.js
// ---------------------------------------------------------------------------
let chatNachRoute = null;

function oeffneBueroChat(p) {
  return oeffneChat({
    nachSchliessen: () => { const k = view.querySelector('#chat-oeffnen'); if (k) { k.textContent = '💬 Chat mit der Baustelle'; k.classList.remove('neu'); } },
    projektId: p.id,
    titel: anzeigeTitel(p),
    ich: { uid: nutzer.uid, name: meinName(), rolle: 'buero', mitarbeiterId: '' },
    team: async () => ((await store.get('baustellen', p.id).catch(() => null))?.mitarbeiterIds || []),
    laden: () => store.abfrage(CHAT_SAMMLUNG, 'projektId', '==', p.id),
    beobachte: (fn) => store.beobachte(CHAT_SAMMLUNG, fn),
    kannLoeschen: true,
  });
}

/** Zähler am Chat-Knopf im Projekt (ungelesene Nachrichten anderer). */
async function zeichneChatKnopf(p) {
  const knopf = view.querySelector('#chat-oeffnen');
  if (!knopf) return;
  knopf.addEventListener('click', () => oeffneBueroChat(p));
  const n = ungelesen(await store.abfrage(CHAT_SAMMLUNG, 'projektId', '==', p.id).catch(() => []), gelesenBis(p.id), nutzer.uid);
  if (knopf.isConnected && n) { knopf.textContent = `💬 Chat mit der Baustelle · ${n} neu`; knopf.classList.add('neu'); }
}

/**
 * Ändert sich das Team einer Baustelle, sehen neue Mitarbeiter den bisherigen
 * Verlauf, ausgeschiedene nicht mehr (Leserecht hängt an mitarbeiterIds).
 */
const chatTeamStand = new Map();
async function chatTeamNachziehen(projektId, team) {
  const schluessel = [...team].sort().join(',');
  if (chatTeamStand.get(projektId) === schluessel) return;
  const alle = await store.abfrage(CHAT_SAMMLUNG, 'projektId', '==', projektId);
  for (const n of alle.filter((x) => teamVeraltet(x, team))) await store.put(CHAT_SAMMLUNG, { ...n, mitarbeiterIds: [...new Set(team)] });
  chatTeamStand.set(projektId, schluessel);
}

/** Übersicht: neue Nachrichten von der Baustelle (letzte 30 Tage). */
async function zeichneChatPost(box, projekte) {
  if (!box || !teamZugangMoeglich()) return;
  const seit = new Date(Date.now() - 30 * 86400000).toISOString();
  const alle = (await store.list(CHAT_SAMMLUNG).catch(() => [])).filter((n) => String(n.am) >= seit);
  const je = ungelesenJeProjekt(alle, gelesenAlle(), nutzer.uid);
  if (!box.isConnected) return;
  if (!je.length) { box.innerHTML = ''; return; }
  const titel = (id) => { const p = projekte.find((x) => x.id === id); return p ? anzeigeTitel(p) : 'Projekt'; };
  const summe = je.reduce((s2, e) => s2 + e.anzahl, 0);
  box.innerHTML = `
    <div class="label"><span>💬 Neu im Baustellen-Chat</span><span>${summe}</span></div>
    <div class="karte" style="margin-bottom:22px">${je.slice(0, 6).map((e) => `
      <a class="zeile" href="#/chat/${encodeURIComponent(e.projektId)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(titel(e.projektId))} <span class="chip klein">${e.anzahl} neu</span></span>
        <span class="zeile-sub">${esc(e.letzte.name)}: ${esc(chatVorschau(e.letzte, 90))}</span></span><span class="pfeil">›</span></a>`).join('')}
      ${je.length > 6 ? `<p class="mute klein" style="padding:8px 14px">… und ${je.length - 6} weitere Projekte</p>` : ''}</div>`;
}

async function bindeTeamAbschnitt(p) {
  const box = view.querySelector('#team-baustelle');
  if (!box) return;
  let alle = [];
  try { alle = await tafel.mitarbeiter(); } catch { /* Namen optional */ }
  const name = (id) => alle.find((m) => m.id === id)?.name || 'Mitarbeiter';
  const ids = p.mitarbeiterIds || [];
  if (ids.length) box.querySelector('#team-zuteilen').textContent = `👷 ${ids.map(name).join(', ')}`;
  box.querySelector('#team-zuteilen').addEventListener('click', () => {
    const s = sheet(`<h3>Team auf der Baustelle</h3>
      <p class="mute" style="margin-top:-8px">${teamZugangMoeglich() ? 'Zugeteilte Mitarbeiter sehen in der App nur dieses Baustellenblatt: Adresse, Termine, Leistungen ohne Preise, Checkliste, Bautagebuch und Mängel. Sie können Einträge, Mängel und Fotos melden. Angebote, Preise und Rechnungen sehen sie nicht.' : 'Die Projekttermine erscheinen auf der Plantafel in den Zeilen der zugeteilten Mitarbeiter.'}</p>
      <form id="tzf">
        ${alle.filter((m) => !m.ausgeschieden || ids.includes(m.id)).map((m) => `<label class="check"><input type="checkbox" name="ma_${esc(m.id)}" ${ids.includes(m.id) ? 'checked' : ''}> <span><span class="ma-punkt" style="background:${esc(m.farbe || '#94a3b8')}"></span>${esc(m.name)}</span></label>`).join('') || (tafel.eigen ? '<p class="mute">Noch keine Mitarbeiter angelegt – unter <a href="#/mitarbeiter">Menü › Mitarbeiter</a>.</p>' : '<p class="mute">In Werkora sind noch keine Mitarbeiter angelegt.</p>')}
        ${teamZugangMoeglich() ? (werkora.verfuegbar ? '<p class="mute klein">Anmelden können sich Mitarbeiter mit ihrem Werkora-Konto (Rolle „Mitarbeiter“ oder „Techniker“, mit Mitarbeiter verknüpft) unter derselben Adresse wie Berger KI.</p>' : '<p class="mute klein">Für die App braucht der Mitarbeiter einen Zugang: Menü › Mitarbeiter › Name › App-Zugang.</p>') : ''}
        <button class="btn block" type="submit">Speichern</button>
      </form>`);
    s.querySelector('#tzf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const neu = Object.entries(formularDaten(e.target)).filter(([k, v]) => k.startsWith('ma_') && v).map(([k]) => k.slice(3));
      try {
        await speichereProjekt({ ...p, mitarbeiterIds: neu });
        const dazu = neu.filter((m) => !ids.includes(m));
        if (dazu.length && teamZugangMoeglich()) pushMelde('einplanung', { titel: `👷 Neue Baustelle: ${anzeigeTitel(p)}`, text: p.ort || '', url: '#/', mitarbeiterIds: dazu });
        toast(neu.length ? `Baustellenblatt für ${neu.length} Mitarbeiter freigegeben` : 'Kein Mitarbeiter mehr zugeteilt', 'ok');
        route();
      } catch (err) { if (err.code !== 'konflikt') toast(err.message, 'fehler'); }
    });
  });
}

/**
 * Vergibt eine Angebots-/Rechnungsnummer und speichert Zähler und Projekt in
 * einer Transaktion - auch wenn mehrere Konten gleichzeitig Rechnungen
 * schreiben, gibt es keine doppelte Nummer und keine Lücke.
 * erzeuge(betriebMitFrischenZaehlern, aktuellesProjekt) liefert { projekt, betriebUpdate, ... }.
 */
async function mitNummer(projekt, erzeuge) {
  const jetzt = new Date().toISOString();
  const wert = await store.transaktion([['projekte', projekt.id]], (frisch, [aktuell]) => {
    const e = erzeuge({ ...betrieb, ...zaehlerAus(frisch) }, aktuell || projekt);
    const neu = { ...e.projekt, geaendertAm: jetzt, geaendertVon: meinName() };
    return { betrieb: e.betriebUpdate, schreiben: [['projekte', neu]], wert: { ...e, projekt: neu } };
  });
  betrieb = { ...betrieb, ...wert.betriebUpdate };
  ansichtVeraltet = true;
  return wert;
}

// Wurde in einem Sheet gespeichert, zeigt die Ansicht dahinter noch den alten
// Stand - beim Schließen neu aufbauen, damit nichts mit alten Daten
// überschrieben wird.
let ansichtVeraltet = false;
beiSheetZu(() => {
  if (!ansichtVeraltet) return;
  ansichtVeraltet = false;
  const y = window.scrollY;
  route({ scroll: y });
});

// ---------------------------------------------------------------------------
// Rückfragen + Kalkulation
// ---------------------------------------------------------------------------
function zeigeLaden(titel, text) {
  view.innerHTML = `<div class="laden"><div class="spinner"></div><h2 class="h2" style="justify-content:center">${esc(titel)}</h2><p>${esc(text)}</p></div>`;
}

function zeigeFehler(id, text, aktionen) {
  view.innerHTML = `${kopf({ zurueck: `#/p/${encodeURIComponent(id)}` })}<div class="leer"><p>${esc(text)}</p><div class="stack">${aktionen.map((a, i) => `<button type="button" class="btn ${i ? 'sekundaer' : ''}" data-i="${i}">${esc(a.text)}</button>`).join('')}</div></div>`;
  view.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => aktionen[Number(b.dataset.i)].tun()));
}

async function renderFragen(id) {
  let p = await ladeProjekt(id);
  const ziel = `#/p/${id}/fragen`;

  if (p.status === 'entwurf' && p.fragen.length === 0) {
    zeigeLaden('Die KI liest deinen Auftrag …', 'Gleich kommen ein paar kurze Rückfragen.');
    if (laufendeKi.has(id)) return;
    laufendeKi.add(id);
    try {
      const antwort = await ki.fragen({ beschreibung: p.beschreibung, ort: p.ort, bilder: p.bilder, gewerke: betrieb.gewerke });
      p = await speichereProjekt(mitFragen(await ladeProjekt(id), antwort));
    } catch (err) {
      zeigeFehler(id, `Die Rückfragen konnten nicht erstellt werden: ${err.message}`, [
        { text: 'Erneut versuchen', tun: () => renderFragen(id) },
        { text: 'Ohne Rückfragen kalkulieren', tun: async () => { await speichereProjekt({ ...(await ladeProjekt(id)), status: 'fragen' }); kalkuliere(id); } },
      ]);
      return;
    } finally {
      laufendeKi.delete(id);
    }
    if (plattform.pfad() !== ziel) return;
  }

  if (alleFragenBeantwortet(p)) { kalkuliere(id); return; }

  const i = p.frageIndex;
  const frage = p.fragen[i];
  view.innerHTML = `
    <div class="topbar"><button type="button" class="rund" id="zurueck" aria-label="Zurück">${ICON.zurueck}</button></div>
    <h1 class="h1">Ein paar Fragen</h1>
    <div class="fortschritt"><div style="width:${Math.max(6, Math.round((i / p.fragen.length) * 100))}%"></div></div>
    <div class="label" style="margin-left:0">Frage ${i + 1} von ${p.fragen.length}</div>
    <p class="frage">${esc(frage.frage)}</p>
    ${frage.optionen.map((o) => `<button type="button" class="option" data-antwort="${esc(o)}">${esc(o)}</button>`).join('')}
    <form class="option-frei" id="frei">
      <input name="frei" placeholder="Andere Antwort" autocomplete="off" enterkeyhint="send" aria-label="Andere Antwort">
      <button type="submit" class="rund primaer klein-rund" aria-label="Antwort übernehmen">${ICON.weiter}</button>
    </form>
    <div class="fuss"><button type="button" class="btn sekundaer" id="skip">Überspringen →</button></div>`;
  const weiter = async (antwort) => {
    view.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    await speichereProjekt(beantworte(await ladeProjekt(id), antwort));
    renderFragen(id);
  };
  view.querySelectorAll('.option').forEach((btn) => btn.addEventListener('click', () => { btn.classList.add('gewaehlt'); weiter(btn.dataset.antwort); }));
  view.querySelector('#frei').addEventListener('submit', (e) => { e.preventDefault(); const w = e.target.frei.value.trim(); if (w) weiter(w); });
  view.querySelector('#skip').addEventListener('click', () => weiter(''));
  view.querySelector('#zurueck').addEventListener('click', async () => {
    if (i === 0) { geheZu(`#/p/${id}`); return; }
    await speichereProjekt({ ...(await ladeProjekt(id)), frageIndex: i - 1 });
    renderFragen(id);
  });
}

/** Knöpfe „Pro freischalten“ / „Abo verwalten“ (Stripe, über den KI-Server). */
function bindeAboKnoepfe(el) {
  el.querySelectorAll('#abo-checkout, #abo-portal').forEach((btn) => btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const { url } = await (btn.id === 'abo-checkout' ? ki.aboCheckout() : ki.aboPortal());
      if (!/^https:\/\//.test(url || '')) throw new Error('Bezahlseite nicht verfügbar.');
      location.href = url;
    } catch (err) { btn.disabled = false; toast(err.message, 'fehler'); }
  }));
}

async function kalkuliere(id) {
  zeigeLaden('Die KI kalkuliert …', 'Sie schätzt den Arbeitsaufwand je Arbeitsschritt und kalkuliert das Material. Das dauert meist 1–2 Minuten – die App kann so lange offen bleiben.');
  if (laufendeKi.has(id)) return;
  laufendeKi.add(id);
  try {
    const p = await ladeProjekt(id);
    const preise = await store.list('preise');
    const ergebnis = await ki.kalkulation({ beschreibung: p.beschreibung, antworten: p.antworten, ort: p.ort, bilder: p.bilder, betrieb, preise });
    const neu = mitErgebnis(await ladeProjekt(id), ergebnis, uid);
    let ausKatalog = 0;
    try {
      const { lieferanten, index } = await katalogDaten();
      if (lieferanten.length) {
        const r = katalogAufKalkulation(neu.ergebnis.positionen, index, { aufschlag: betrieb.materialaufschlag });
        neu.ergebnis.positionen = r.positionen;
        ausKatalog = r.anzahl;
      }
    } catch (err) { console.warn('Großhandelskatalog', err); }
    await speichereProjekt(neu);
    toast(ausKatalog ? `Kalkulation fertig · ${ausKatalog} Materialpreis${ausKatalog === 1 ? '' : 'e'} aus deinem Großhandel` : 'Kalkulation fertig', 'ok');
    geheZu(`#/p/${id}`);
  } catch (err) {
    if (!plattform.pfad().startsWith(`#/p/${id}`)) { toast(err.message, 'fehler'); return; }
    const abo = err.status === 402 && err.kontingent?.abo?.verfuegbar;
    zeigeFehler(id, err.status === 402 ? `${err.message} ${abo ? 'Mit Pro kalkulierst du unbegrenzt.' : 'Im nächsten Monat geht es weiter – oder melde dich für mehr Kalkulationen.'}` : `Die Kalkulation ist fehlgeschlagen: ${err.message}`,
      err.status === 402 ? [...(abo ? [{ text: 'Pro freischalten', tun: () => geheZu('#/profil') }] : []), { text: 'Zum Projekt', tun: () => geheZu(`#/p/${id}`) }] : [{ text: 'Erneut versuchen', tun: () => kalkuliere(id) }]);
  } finally {
    laufendeKi.delete(id);
  }
}

// ---------------------------------------------------------------------------
// Projekt-Detail mit Kalkulation und Angebot
// ---------------------------------------------------------------------------
async function renderProjekt(id) {
  const p = await ladeProjekt(id);
  const [kunden, akte, projektBelege, subs] = await Promise.all([store.list('kunden'), store.list('akte'), store.abfrage('belege', 'projektId', '==', id).catch(() => []), store.list('subunternehmer').catch(() => [])]);
  const mitFolge = (p.protokolle || []).some((x) => x.abgeschlossen && Number(x.wiederholung) > 0);
  const folgen = mitFolge ? faelligeProtokolle(await store.list('projekte'), { heute: heuteIso() }).filter((f) => f.projekt.id === p.id) : [];
  const kunde = kunden.find((k) => k.id === p.kundeId);
  const kiFotos = (p.bilder || []).map((url) => ({ url }));
  const pos = p.ergebnis?.positionen || [];
  const gruppen = gruppiereNachArt(pos);
  const steuerP = steuerFuer(betrieb, p);
  const steuerArt = steuerP.steuerart;
  const steuerFest = !!(p.rechnung && !p.rechnung.storno) || (p.abschlaege || []).some((a) => !a.storno);
  const sum = { ...summen(pos, steuerP), steuersatz: steuerP.steuersatz };
  setTimeout(() => synchronisiereLinks([p]), 0);
  setTimeout(() => synchronisiereTerminLinks([p]), 0);
  setTimeout(() => synchronisiereZahlLinks([p]), 0);
  setTimeout(() => synchronisierePortale([p]), 1500);
  setTimeout(() => holeMeldungen().then((n) => { if (n && plattform.pfad().includes(id) && !document.getElementById('sheet-bg')) route(); }), 0);

  view.innerHTML = `
    ${kopf({ rechts: `<button type="button" class="rund" id="menue" aria-label="Mehr">${ICON.mehr}</button>` })}
    <h1 class="h1 h1-detail">${esc(anzeigeTitel(p))}</h1>
    <span class="status status-${esc(p.status)}">${esc(STATUS[p.status] || p.status)}${p.angebot ? ` · ${esc(p.angebot.nummer)}` : ''}</span>
    ${gemeinsam() && p.geaendertVon ? `<p class="mute klein geaendert-von">Zuletzt geändert von ${esc(p.geaendertVon === meinName() ? 'dir' : p.geaendertVon)} · ${esc(relativesDatum(p.geaendertAm))}</p>` : ''}

    <div class="spalten"><div class="spalte-info">
    <h2 class="h2">Beschreibung</h2>
    <p class="text gekuerzt" id="beschreibung">${esc(p.beschreibung)}</p>

    ${akteAbschnitt(akteFuerProjekt(akte, id), { kiFotos })}
    ${p.ort ? `<h2 class="h2">Standort</h2><p class="text">📍 ${esc(p.ort)}</p>` : ''}

    <h2 class="h2">Kunde</h2>
    <div class="chip-reihe">
      <button type="button" class="chip ${kunde ? '' : 'grau'}" id="kunde">👤 ${esc(kunde ? kundenName(kunde) : 'Kunde auswählen')}</button>
      ${kunde ? `<a class="chip" href="#/k/${encodeURIComponent(kunde.id)}">🗂 Kundenakte</a>` : ''}
    </div>
    ${terminAbschnitt(p)}
    ${teamAbschnitt(p)}
    ${regieAbschnitt(p)}
    </div><div class="spalte-haupt">

    ${p.ergebnis ? `
      ${pos.some((x) => x.katalogAuto) ? `<div class="karte katalog-hinweis"><p>🏬 <b>${pos.filter((x) => x.katalogAuto).length} Materialpreis${pos.filter((x) => x.katalogAuto).length === 1 ? '' : 'e'}</b> hat die App aus deinem Großhandelskatalog eingesetzt (EK + ${esc(formatMenge(betrieb.materialaufschlag || 0))} %). Bitte kurz prüfen.</p><button type="button" class="btn sekundaer block" id="katalog-pruefen">Zuordnung prüfen</button></div>` : ''}
      ${pos.length ? '<p class="hinweis-bearbeiten">✎ Tippe auf eine Position, um Bezeichnung, Menge, Einheit oder Preis zu ändern oder sie zu löschen.</p>' : ''}
      ${p.gaeb ? gaebKarte(p) : ''}
      ${p.gaeb ? gaebPositionenHtml(pos) : gruppen.map((g) => `
        <h2 class="h2">${esc(g.kurz)} <small>${g.id === 'arbeit' ? `${esc(formatMenge(g.stunden))} Std. · ` : ''}${esc(formatEuro(g.netto))}</small></h2>
        <div class="karte">
          ${g.positionen.map(({ pos: ps, index }) => `
            <button type="button" class="pos ${VARIANTEN[ps.variante] ? 'pos-variante' : ''}" data-i="${index}">
              <span class="pos-kopf"><span>${esc(ps.bezeichnung)}</span><span>${VARIANTEN[ps.variante] ? `(${esc(formatEuro(variantenBetrag(ps)))})` : esc(formatEuro(positionsBetrag(ps)))} <span class="pos-stift" aria-hidden="true">✎</span></span></span>
              ${VARIANTEN[ps.variante] ? `<span class="pos-variante-text">${esc(variantenText(pos, ps))}</span>` : ''}
              <span class="pos-sub">${ps.aufmass?.length ? '📏 ' : ''}${esc(formatMenge(ps.menge))} ${esc(ps.einheit)} × ${esc(formatEuro(ps.einzelpreis))}${ps.gewerk ? ` · ${esc(ps.gewerk)}` : ''}${ps.quelle && g.id !== 'arbeit' ? ` · ${ps.katalogAuto ? '🏬 ' : ''}${esc(ps.quelle)}` : ''}</span>
              ${ps.beschreibung ? `<span class="pos-sub">${esc(ps.beschreibung)}</span>` : ''}
              ${ps.annahme ? `<span class="pos-annahme">${g.id === 'arbeit' ? 'Herleitung' : 'Annahme'}: ${esc(ps.annahme)}</span>` : ''}
            </button>`).join('')}
        </div>`).join('') || '<p class="mute">Keine Positionen.</p>'}
      <button type="button" class="btn sekundaer block" id="pos-neu" style="margin-top:14px">＋ Position hinzufügen</button>
      ${aufmassPositionen(p).length ? '<button type="button" class="btn sekundaer block" id="aufmass-pdf" style="margin-top:10px">📏 Aufmaßblatt (PDF)</button>' : ''}
      ${materialListe(p).length ? '<button type="button" class="btn sekundaer block" id="abgleich" style="margin-top:10px">🏬 Materialpreise mit Großhandel abgleichen</button>' : ''}
      ${materialListe(p).length ? `<button type="button" class="btn sekundaer block" id="material" style="margin-top:10px">🛒 Materialliste${Object.values(p.materialAbgehakt || {}).filter(Boolean).length ? ` · ${Object.values(p.materialAbgehakt).filter(Boolean).length}/${materialListe(p).length} besorgt` : ''}</button>` : ''}
      <div class="summen">
        ${gruppen.map((g) => `<div class="summe"><span>${esc(g.kurz)}</span><span>${esc(formatEuro(g.netto))}</span></div>`).join('')}
        ${variantenPositionen(pos).length ? `<div class="summe mute"><span>${variantenPositionen(pos).length} Bedarfs-/Alternativposition${variantenPositionen(pos).length === 1 ? '' : 'en'} (nicht enthalten, netto)</span><span>${esc(formatEuro(variantenPositionen(pos).reduce((n, x) => n + variantenBetrag(x), 0)))}</span></div>` : ''}
        ${betrieb.kleinunternehmer ? '' : `
          <div class="summe trenn"><span>Netto</span><span>${esc(formatEuro(sum.netto))}</span></div>
          <div class="summe"><span>${steuerArt === '13b' ? 'USt. schuldet Leistungsempfänger (§ 13b)' : `MwSt. ${esc(formatMenge(sum.steuersatz))} %`}</span><span>${esc(formatEuro(sum.steuer))}</span></div>`}
        <div class="summe gesamt"><span>Gesamt${betrieb.kleinunternehmer || steuerArt === '13b' ? ' (netto)' : ' (brutto)'}</span><span>${esc(formatEuro(betrieb.kleinunternehmer ? sum.netto : sum.brutto))}</span></div>
      </div>
      ${betrieb.kleinunternehmer ? '' : `<label class="feld" style="margin-top:10px"><span>Umsatzsteuer für dieses Projekt</span>
        <select id="steuerart" ${steuerFest ? 'disabled' : ''}>${STEUERARTEN.map(([k, l]) => `<option value="${k}" ${steuerArt === k ? 'selected' : ''}>${esc(k ? l : `${l} (${formatMenge(betrieb.steuersatz)} %)`)}</option>`).join('')}</select></label>
        ${steuerFest ? '<p class="mute klein" style="margin-top:-4px">Es gibt schon eine Rechnung – die Steuerart lässt sich nur nach einem Storno ändern.</p>' : ''}
        ${steuerArt === '13b' && !kunde?.ustId ? '<p class="mute klein" style="margin-top:-4px">Für § 13b bitte die USt-IdNr. des Kunden in der Kundenakte eintragen (nötig für die E-Rechnung).</p>' : ''}
        ${steuerArt === 'pv' ? '<p class="mute klein" style="margin-top:-4px">0 % gilt für PV-Anlagen auf oder bei Wohngebäuden (bis 30 kWp gilt das als erfüllt) samt Speicher und Installation.</p>' : ''}`}
      <p class="mute klein">KI-Kalkulation – bitte vor dem Versand prüfen. Tippe auf eine Position, um sie zu ändern.</p>
      ${zeitAbschnitt(p, gruppen)}
      ${nachkalkulationAbschnitt(p, projektBelege)}
      ${vergabenAbschnitt(p, subs, projektBelege)}
      ${baustelleAbschnitt(p)}
      ${pruefAbschnitt(p, folgen)}
      ${projektFelderAbschnitt(p)}
      <div class="stack" style="margin-top:18px">
        <button type="button" class="btn ${p.rechnung ? 'sekundaer' : ''} block" id="angebot">📄 ${p.angebot ? 'Angebot öffnen / senden' : 'Angebot erstellen'}${p.angebot?.unterschrift ? ' ✍' : ''}</button>
        ${p.angebot && !p.angebot.unterschrift ? '<button type="button" class="btn sekundaer block" id="auftrag-unterschrift">✍ Auftrag unterschreiben lassen</button>' : ''}
        ${p.angebot?.unterschrift ? `<p class="mute klein" style="margin:0">✍ Auftrag unterschrieben von ${esc(p.angebot.unterschrift.name)} am ${esc(formatDatum(p.angebot.unterschrift.datum))}${JSON.stringify(p.angebot.positionen || []) !== JSON.stringify(pos) ? ' · Achtung: Kalkulation danach geändert, das unterschriebene Angebot bleibt unverändert.' : ''}</p>` : ''}
        ${p.status === 'versendet' && p.angebot ? `
          <div class="karte nachfassen-karte">
            <p class="klein" style="margin:0 0 8px">📞 Angebot vom ${esc(formatDatum(p.angebot.datum))}${p.nachgefasstAm ? ` · zuletzt nachgefasst am ${esc(formatDatum(p.nachgefasstAm))}` : ' · noch keine Antwort'}</p>
            ${nachfassStand(p, betrieb) ? `<p class="mute klein" style="margin:-4px 0 8px">📨 ${esc(nachfassStand(p, betrieb))}${nachfassEinstellungen(betrieb).modus === 'senden' || p.nachfassenAus ? ` · <button type="button" class="link-knopf" id="nachfass-umschalten">${p.nachfassenAus ? 'wieder einschalten' : 'für dieses Angebot ausschalten'}</button>` : ''}</p>` : ''}
            <div class="reihe">
              ${kunde?.email || kunde?.telefon ? `<a class="btn sekundaer" id="nachfass-kontakt" href="${esc(nachfassLink(p, kunde))}">${kunde.email ? '✉ Nachfragen' : '📞 Anrufen'}</a>` : ''}
              <button type="button" class="btn sekundaer" id="nachgefasst">✓ Nachgefasst</button>
            </div>
          </div>` : ''}
        ${zahlungsplanAbschnitt(p)}
        ${abschlagAbschnitt(p)}
        ${nachtragAbschnitt(p)}
        ${p.angebot || p.rechnung || p.werkora?.wartungId || p.vertragId || (p.regieberichte || []).some((r) => r.abgerechnet) ? `<button type="button" class="btn ${p.rechnung || p.status === 'angenommen' ? '' : 'sekundaer'} block" id="rechnung">🧾 ${p.rechnung ? `${(p.rechnung.abschlaege || []).length ? 'Schlussrechnung' : 'Rechnung'} ${esc(p.rechnung.nummer)} öffnen / senden` : aktiveAbschlaege(p).length ? 'Schlussrechnung erstellen' : 'Rechnung erstellen'}</button>` : ''}
        ${p.rechnung && p.status !== 'bezahlt' && p.rechnung.faelligAm < heuteIso() ? `<button type="button" class="btn warn block" id="mahnen">⚠ Überfällig seit ${esc(formatDatum(p.rechnung.faelligAm))} – mahnen</button>` : ''}
        ${p.rechnung ? (p.status === 'bezahlt' ? einbehaltAnzeige(p) : `
          <button type="button" class="btn sekundaer block" id="bezahlt-dialog">✓ Als bezahlt markieren</button>`) : p.angebot ? `
          <div class="reihe">
            <button type="button" class="btn sekundaer" data-status="angenommen">✓ Auftrag erhalten</button>
            <button type="button" class="btn sekundaer" data-status="abgelehnt">Abgelehnt</button>
          </div>` : ''}
        ${(p.archiv || []).length ? `
          <div class="label">Stornierte Rechnungen</div>
          <div class="karte">${p.archiv.map((a, i) => `
            <div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(a.rechnung.nummer)} → Storno ${esc(a.storno.nummer)}</span><span class="zeile-sub">vom ${esc(formatDatum(a.storno.datum))}${a.storno.grund ? ` · ${esc(a.storno.grund)}` : ''}</span></span>
              <button type="button" class="btn sekundaer klein-btn" data-archiv="${i}" data-art="rechnung">Rechnung</button>
              <button type="button" class="btn sekundaer klein-btn" data-archiv="${i}" data-art="storno">Storno</button></div>`).join('')}
          </div>` : ''}
        ${(p.gutschriften || []).length ? `
          <div class="label">Gutschriften</div>
          <div class="karte">${p.gutschriften.map((g, i) => `
            <button type="button" class="zeile" data-gutschrift="${i}"><span class="zeile-main"><span class="zeile-titel">Gutschrift ${esc(g.nummer)} zu ${esc(g.bezug?.nummer || '')}</span><span class="zeile-sub">vom ${esc(formatDatum(g.datum))}${g.grund ? ` · ${esc(g.grund)}` : ''}</span></span><span class="betrag">${esc(formatEuro(belegBetraege(g).zahlbetrag))}</span></button>`).join('')}
          </div>` : ''}
        ${gutschriftBezuege(p).some((b) => b.rest > 0) ? '<button type="button" class="btn sekundaer block" id="gutschrift-neu">↩ Gutschrift erstellen (Kulanz, Minderung)</button>' : ''}
        ${(p.lieferscheine || []).length ? `
          <div class="label">Lieferscheine</div>
          <div class="karte">${p.lieferscheine.map((l, i) => `
            <button type="button" class="zeile" data-lieferschein="${i}"><span class="zeile-main"><span class="zeile-titel">Lieferschein ${esc(l.nummer)}</span><span class="zeile-sub">Lieferung am ${esc(formatDatum(l.lieferdatum || l.datum))} · ${l.positionen.length} Position${l.positionen.length === 1 ? '' : 'en'}</span></span><span class="pfeil">›</span></button>`).join('')}
          </div>` : ''}
        ${p.ergebnis?.positionen?.length && p.angebot ? '<button type="button" class="btn sekundaer block" id="lieferschein-neu">📦 Lieferschein erstellen</button>' : ''}
        ${p.rechnung ? (p.bewertung
          ? `<button type="button" class="btn sekundaer block" id="bewertung">⭐ ${p.bewertung.aus ? 'Keine Bewertungsanfrage' : `Bewertung angefragt am ${esc(formatDatum(p.bewertung.angefragtAm))}${p.bewertung.kanal ? ` (${esc(p.bewertung.kanal)})` : ''}`}</button>`
          : '<button type="button" class="btn sekundaer block" id="bewertung">⭐ Um Bewertung bitten</button>') : ''}
        ${p.rechnung ? `<p class="mute klein">Rechnung vom ${esc(formatDatum(p.rechnung.datum))}, fällig am ${esc(formatDatum(p.rechnung.faelligAm))}${(p.rechnung.abschlaege || []).length ? `, noch zu zahlen ${esc(formatEuro(belegBetraege(p.rechnung).zahlbetrag))}` : ''}. Die Positionen der Rechnung sind festgeschrieben – Änderungen oben ändern sie nicht mehr.</p>` : ''}
        ${p.angebot ? (p.abnahme
          ? `<button type="button" class="btn sekundaer block" id="abnahme">📋 Abnahmeprotokoll vom ${esc(formatDatum(p.abnahme.datum))} ✍</button>`
          : '<button type="button" class="btn sekundaer block" id="abnahme">✍ Abnahme mit Unterschrift</button>') : ''}
        <button type="button" class="btn sekundaer block" id="neu-kalk">Neu kalkulieren</button>
      </div>` : `
      <div class="hinweis">
        <h3>Kalkulation abschließen</h3>
        <p>${p.fragen.length ? `Noch ${p.fragen.length - p.frageIndex} Rückfrage(n) offen. Mach dort weiter, wo du aufgehört hast.` : 'Die KI stellt dir noch ein paar kurze Fragen und kalkuliert dann.'}</p>
        <a class="btn block" href="#/p/${encodeURIComponent(id)}/fragen">Weiter →</a>
      </div>`}
    </div></div>`;

  const beschr = view.querySelector('#beschreibung');
  beschr.addEventListener('click', () => beschr.classList.toggle('gekuerzt'));
  bindeAkte(akteFuerProjekt(akte, id), { projektId: id, kundeId: p.kundeId || '' }, kiFotos);
  bindeTermine(p);
  view.querySelector('#material')?.addEventListener('click', () => materialSheet(p));
  view.querySelector('#abgleich')?.addEventListener('click', () => abgleichSheet(p));
  view.querySelector('#katalog-pruefen')?.addEventListener('click', () => katalogPruefSheet(p));
  view.querySelector('#aufmass-pdf')?.addEventListener('click', async () => {
    const kunde = await store.get('kunden', p.kundeId);
    pdfSheet({
      titel: 'Aufmaßblatt',
      untertitel: `${aufmassPositionen(p).length} Position(en) mit Aufmaß${p.rechnung ? ' · Stand der Rechnung' : ''}`,
      kunde,
      erzeuge: async () => (await import('./pdf.js')).aufmassPdf({ projekt: p, betrieb, kunde }),
      mail: { betreff: `Aufmaß ${anzeigeTitel(p)}`, text: `Guten Tag,\n\nanbei erhalten Sie das Aufmaß zu ${p.rechnung?.nummer ? `Rechnung ${p.rechnung.nummer}` : anzeigeTitel(p)}.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}` },
    });
  });
  view.querySelector('#kunde').addEventListener('click', () => waehleKunde(p, kunden));
  view.querySelector('#menue').addEventListener('click', () => projektMenue(p));
  view.querySelectorAll('.pos').forEach((el) => el.addEventListener('click', () => bearbeitePosition(p, Number(el.dataset.i))));
  view.querySelector('#pos-neu')?.addEventListener('click', () => bearbeitePosition(p, -1));
  view.querySelector('#gaeb-x84')?.addEventListener('click', () => gaebExport(p));
  view.querySelector('#steuerart')?.addEventListener('change', async (e) => {
    try {
      await speichereProjekt({ ...p, steuerart: e.target.value });
      toast(e.target.value ? `Steuer: ${STEUERARTEN.find(([k]) => k === e.target.value)[1]}` : 'Regelsteuersatz', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { if (err.code !== 'konflikt') toast(err.message, 'fehler'); }
  });
  view.querySelector('#neu-kalk')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Die aktuelle Kalkulation (inkl. deiner Änderungen) wird ersetzt und zählt als neue Kalkulation. Fortfahren?', { ja: 'Neu kalkulieren', gefahr: false }))) return;
    plattform.ersetze(`#/p/${id}/fragen`, { ohneRoute: true });
    kalkuliere(id);
  });
  view.querySelector('#angebot')?.addEventListener('click', () => {
    if (!p.kundeId) { toast('Bitte zuerst einen Kunden auswählen.'); waehleKunde(p, kunden, { danach: (neu) => angebotDialog(neu) }); return; }
    angebotDialog(p);
  });
  bindeZeiterfassung(p, kunden);
  bindeNachkalkulation(p, projektBelege);
  bindeVergaben(p, subs);
  view.querySelector('#gutschrift-neu')?.addEventListener('click', () => gutschriftDialog(p));
  view.querySelectorAll('[data-gutschrift]').forEach((b) => b.addEventListener('click', () => dokumentSheet(p, 'storno', p.gutschriften[Number(b.dataset.gutschrift)])));
  view.querySelector('#lieferschein-neu')?.addEventListener('click', () => lieferscheinDialog(p));
  view.querySelector('#bewertung')?.addEventListener('click', () => bewertungSheet(p));
  view.querySelectorAll('[data-lieferschein]').forEach((b) => b.addEventListener('click', () => lieferscheinSheet(p, p.lieferscheine[Number(b.dataset.lieferschein)])));
  view.querySelectorAll('[data-archiv]').forEach((b) => b.addEventListener('click', () => {
    const a = p.archiv[Number(b.dataset.archiv)];
    dokumentSheet(p, b.dataset.art, b.dataset.art === 'storno' ? a.storno : a.rechnung);
  }));
  view.querySelector('#auftrag-unterschrift')?.addEventListener('click', () => auftragUnterschreiben(p));
  view.querySelector('#bezahlt-dialog')?.addEventListener('click', () => bezahltDialog(p));
  view.querySelector('#einbehalt-erhalten')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`${p.rechnung.einbehalt.titel} über ${formatEuro(p.rechnung.einbehalt.betrag)} als ausgezahlt markieren?`, { ja: 'Ja, erhalten', gefahr: false }))) return;
    await speichereProjekt({ ...p, rechnung: { ...p.rechnung, einbehalt: { ...p.rechnung.einbehalt, erhalten: true, erhaltenAm: heuteIso() } } });
    toast('Einbehalt erhalten', 'ok');
    route();
  });
  view.querySelector('#nachgefasst')?.addEventListener('click', async () => {
    await speichereProjekt({ ...p, nachgefasstAm: heuteIso() });
    toast('Notiert – ich erinnere dich in 7 Tagen wieder.', 'ok');
    route();
  });
  view.querySelector('#nachfass-kontakt')?.addEventListener('click', () => { speichereProjekt({ ...p, nachgefasstAm: heuteIso() }); });
  view.querySelector('#nachfass-umschalten')?.addEventListener('click', async () => {
    await speichereProjekt({ ...p, nachfassenAus: !p.nachfassenAus });
    toast(p.nachfassenAus ? 'Automatisches Nachfassen wieder an' : 'Für dieses Angebot wird nicht automatisch nachgefasst', 'ok');
    route({ scroll: window.scrollY });
  });
  view.querySelector('#nachtrag-neu')?.addEventListener('click', () => nachtragNeuDialog(p));
  view.querySelector('#tagebuch')?.addEventListener('click', () => tagebuchSheet(p));
  view.querySelector('#maengel')?.addEventListener('click', () => maengelSheet(p));
  view.querySelector('#checkliste')?.addEventListener('click', () => checklisteSheet(p));
  view.querySelector('#protokoll-neu')?.addEventListener('click', () => protokollNeuDialog(p));
  view.querySelectorAll('[data-folge]').forEach((b) => b.addEventListener('click', () => {
    const f = folgen.find((x) => x.pr.id === b.dataset.folge);
    if (f) folgeSheet(p, f);
  }));
  view.querySelector('#felder-bearbeiten')?.addEventListener('click', () => projektFelderDialog(p));
  bindeTeamAbschnitt(p);
  bindeRegie(p, kunde);
  zeichneChatKnopf(p).catch((err) => console.warn('Chat:', err?.message));
  if (chatNachRoute === p.id) { chatNachRoute = null; setTimeout(() => oeffneBueroChat(p), 0); }
  view.querySelectorAll('[data-nachtrag]').forEach((b) => b.addEventListener('click', () => nachtragSheet(p, b.dataset.nachtrag)));
  view.querySelector('#mahnen')?.addEventListener('click', async () => mahnDialog(p, p.rechnung, await store.get('kunden', p.kundeId)));
  view.querySelector('#abnahme')?.addEventListener('click', () => (p.abnahme ? abnahmeSheet(p) : abnahmeDialog(p)));
  view.querySelector('#plan-neu')?.addEventListener('click', () => zahlungsplanSheet(p));
  view.querySelector('#plan-aendern')?.addEventListener('click', () => zahlungsplanSheet(p));
  view.querySelector('#rate-abrechnen')?.addEventListener('click', (e) => rateAbrechnenDialog(p, e.currentTarget.dataset.rate));
  view.querySelector('#abschlag-neu')?.addEventListener('click', () => {
    if (!p.kundeId) { toast('Bitte zuerst einen Kunden auswählen.'); waehleKunde(p, kunden, { danach: (neu) => abschlagDialog(neu) }); return; }
    abschlagDialog(p);
  });
  view.querySelectorAll('[data-abschlag]').forEach((b) => b.addEventListener('click', () => dokumentSheet(p, 'abschlag', p.abschlaege[Number(b.dataset.abschlag)])));
  view.querySelector('#rechnung')?.addEventListener('click', () => {
    if (!p.kundeId) { toast('Bitte zuerst einen Kunden auswählen.'); waehleKunde(p, kunden, { danach: (neu) => rechnungDialog(neu) }); return; }
    rechnungDialog(p);
  });
  view.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', async () => {
    let neu = { ...p, status: b.dataset.status };
    if (b.dataset.status === 'angenommen' && variantenPositionen(p.ergebnis?.positionen).length) {
      const wahl = await variantenWahl(p, { titel: 'Auftrag erhalten', knopf: '✓ Auftrag übernehmen' });
      if (!wahl) return;
      neu = variantenWahlUebernehmen({ ...neu, angebot: { ...p.angebot, positionen: p.angebot.positionen || JSON.parse(JSON.stringify(p.ergebnis.positionen)) } }, wahl);
    }
    await speichereProjekt(neu);
    toast(b.dataset.status === 'angenommen' ? 'Glückwunsch zum Auftrag!' : b.dataset.status === 'bezahlt' ? 'Als bezahlt markiert' : 'Gespeichert', 'ok');
    route();
  }));
}

// ---------------------------------------------------------------------------
// Zeiterfassung im Projekt
// ---------------------------------------------------------------------------
const WOCHENTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const kurzDatum = (iso) => `${WOCHENTAG[new Date(`${iso}T12:00:00`).getDay()]} ${formatDatum(iso).slice(0, 6)}`;
const dauerText = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} Std.`;
let zeitUhr = null;

function zeitAbschnitt(p, gruppen) {
  const zeiten = [...(p.zeiten || [])].sort((a, b) => `${b.datum}${b.von}`.localeCompare(`${a.datum}${a.von}`));
  const ist = zeitStunden(zeiten);
  const soll = gruppen.find((g) => g.id === 'arbeit')?.stunden || 0;
  return `
    <h2 class="h2">Zeiterfassung <small>${soll ? `${esc(formatMenge(ist))} von ${esc(formatMenge(soll))} Std.` : `${esc(formatMenge(ist))} Std.`}</small></h2>
    <div class="karte zeit-karte">
      ${soll ? `
        <div class="balken ${ist > soll ? 'ueber' : ''}"><div style="width:${Math.min(100, Math.round((ist / soll) * 100))}%"></div></div>
        <p class="mute klein" style="margin:6px 0 12px">${ist > soll ? `${esc(formatMenge(Math.round((ist - soll) * 100) / 100))} Std. über der Kalkulation` : `noch ${esc(formatMenge(Math.round((soll - ist) * 100) / 100))} Std. bis zur kalkulierten Zeit`}</p>` : ''}
      ${p.laeuft
        ? `<button type="button" class="btn gefahr block" id="zeit-stopp">■ Stopp <span id="zeit-uhr"></span></button>
           <p class="mute klein" style="margin:6px 0 0;text-align:center">läuft seit ${esc(new Date(p.laeuft.start).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }))}${p.laeuft.mitarbeiter ? ` · ${esc(p.laeuft.mitarbeiter)}` : ''}</p>`
        : '<button type="button" class="btn block" id="zeit-start">▶ Zeit starten</button>'}
      <div class="reihe" style="margin-top:10px">
        <button type="button" class="btn sekundaer" id="zeit-neu">＋ Nachtragen</button>
        ${zeiten.length ? '<button type="button" class="btn sekundaer" id="zeit-pdf">Stundennachweis</button>' : ''}
      </div>
      <div id="zeit-stempel"></div>
      ${zeiten.length ? (zeitBestaetigungGueltig(p)
        ? `<p class="mute klein" style="margin:8px 0 0">✍ Zeiten bestätigt von ${esc(p.zeitBestaetigung.name)} am ${esc(formatDatum(p.zeitBestaetigung.datum))}</p>`
        : `<button type="button" class="btn sekundaer block" id="zeit-bestaetigen" style="margin-top:10px">✍ Stunden vom Kunden bestätigen lassen</button>
           ${p.zeitBestaetigung ? '<p class="mute klein" style="margin:6px 0 0">Die Zeiten wurden nach der letzten Bestätigung geändert.</p>' : ''}`) : ''}
      ${zeiten.map((z) => `
        <button type="button" class="zeile" data-zeit="${esc(z.id)}">
          <span class="zeile-main"><span class="zeile-titel">${esc(kurzDatum(z.datum))} · ${esc(z.von)}–${esc(z.bis)}</span>
          <span class="zeile-sub">${esc([z.mitarbeiter, z.notiz, z.pause ? `${z.pause} min Pause` : ''].filter(Boolean).join(' · ') || '–')}</span></span>
          <span class="betrag">${esc(dauerText(dauerMinuten(z)))}</span>
        </button>`).join('')}
    </div>`;
}

// ---------------------------------------------------------------------------
// Nachkalkulation: Erlös, Stunden, Material EK/VK, Einkäufe → Ergebnis je Projekt
// ---------------------------------------------------------------------------
const NK_ART = Object.fromEntries(EINKAUF_ARTEN);
const prozent = (x) => (x === null ? '–' : `${formatMenge(x)} %`);

function nachkalkulationAbschnitt(p, belege = []) {
  if (!p.ergebnis?.positionen?.length) return '';
  const n = nachkalkulation(mitBelegEinkaeufen(p, belege), betrieb);
  const g = n.geschaetzt;
  const zeile = (titel, soll, ist, { geschaetzt = false, klasse = '' } = {}) => `<tr class="${klasse}"><th scope="row">${titel}</th><td>${soll}</td><td>${ist}${geschaetzt ? ' <span class="nk-schaetz" title="noch aus der Kalkulation">≈</span>' : ''}</td></tr>`;
  const e = (x) => esc(formatEuro(x));
  const einkaeufe = [...(p.einkaeufe || []), ...belegeAlsEinkaeufe(belege, p.id)].sort((a, b) => b.datum.localeCompare(a.datum));
  const rohMaterial = Math.round((n.soll.vk.material - n.soll.material) * 100) / 100;
  const hinweise = [
    !n.kostenStunde ? `Trage unter <a href="#/firma">Firmendaten</a> deine internen <b>Kosten je Arbeitsstunde</b> ein (Lohn + Nebenkosten), sonst fehlen die Lohnkosten.` : '',
    g.ekAusAufschlag ? `Material ohne EK wurde aus dem VK und deinem Materialaufschlag (${esc(formatMenge(betrieb.materialaufschlag || 0))} %) zurückgerechnet – genauer wird es mit EK an der Position oder erfassten Einkäufen.` : '',
    g.ekFehlt ? `${g.ekFehlt} Position${g.ekFehlt === 1 ? '' : 'en'} unter „Sonstiges“ ohne EK (zählt als 0 € Kosten).` : '',
  ].filter(Boolean);
  return `
    <h2 class="h2">Nachkalkulation <small>was übrig bleibt</small></h2>
    <div class="karte nk-karte">
      <div class="nk-kopf">
        <div><span class="mute klein">Ergebnis ${n.berechnet ? 'Ist' : 'voraussichtlich'}</span><b class="${n.ist.ergebnis < 0 ? 'nk-minus' : ''}">${e(n.ist.ergebnis)}</b></div>
        <div><span class="mute klein">Marge</span><b class="${(n.ist.marge ?? 0) < 10 ? 'nk-minus' : ''}">${esc(prozent(n.ist.marge))}</b></div>
        <div><span class="mute klein">Kalkuliert</span><b>${e(n.soll.ergebnis)}</b></div>
      </div>
      <table class="nk-tabelle">
        <thead><tr><th></th><th>Kalkulation</th><th>Ist</th></tr></thead>
        <tbody>
          ${zeile('Erlös netto', e(n.soll.erloes), e(n.ist.erloes), { geschaetzt: g.erloes })}
          ${zeile('Stunden', `${esc(formatMenge(n.soll.stunden))} Std.`, `${esc(formatMenge(n.ist.stunden))} Std.`, { geschaetzt: g.stunden })}
          ${zeile(`Lohnkosten <small>${n.kostenStunde ? `${e(n.kostenStunde)}/Std.` : 'fehlt'}</small>`, e(n.soll.lohn), e(n.ist.lohn), { geschaetzt: g.stunden })}
          ${zeile('Material EK', e(n.soll.material), e(n.ist.material), { geschaetzt: g.material })}
          ${zeile('Fremd / Sonstiges', e(n.soll.sonstiges), e(n.ist.sonstiges), { geschaetzt: g.sonstiges })}
          ${zeile('Kosten gesamt', e(n.soll.kosten), e(n.ist.kosten), { klasse: 'nk-summe' })}
          ${zeile('Ergebnis', `${e(n.soll.ergebnis)} <small>${esc(prozent(n.soll.marge))}</small>`, `${e(n.ist.ergebnis)} <small>${esc(prozent(n.ist.marge))}</small>`, { klasse: 'nk-ergebnis' })}
        </tbody>
      </table>
      <p class="mute klein nk-roh">Material: VK ${e(n.soll.vk.material)} − EK ${e(n.soll.material)} = <b>${e(rohMaterial)}</b> Aufschlag · Arbeit: VK ${e(n.soll.vk.arbeit)}${n.kostenStunde ? ` − Lohn ${e(n.soll.lohn)} = <b>${e(Math.round((n.soll.vk.arbeit - n.soll.lohn) * 100) / 100)}</b>` : ''}</p>
      ${hinweise.map((h) => `<p class="hinweis-band klein">${h}</p>`).join('')}
      <p class="mute klein">≈ = noch aus der Kalkulation, bis Zeiten, Einkäufe bzw. die Rechnung erfasst sind.</p>
      <div class="label" style="margin-top:12px"><span>Einkäufe & Kosten</span><span>${einkaeufe.length ? e(einkaeufe.reduce((x, y) => x + y.betrag, 0)) : ''}</span></div>
      ${einkaeufe.map((x) => `
        <button type="button" class="zeile" ${x.ausBeleg ? `data-nk-beleg="${esc(x.ausBeleg)}"` : `data-einkauf="${esc(x.id)}"`}>
          <span class="zeile-main"><span class="zeile-titel">${x.ausBeleg ? '🧾 ' : ''}${esc(x.text || NK_ART[x.art])}</span>
          <span class="zeile-sub">${esc([formatDatum(x.datum), NK_ART[x.art], x.lieferant].filter(Boolean).join(' · '))}</span></span>
          <span class="betrag">${e(x.betrag)}</span>
        </button>`).join('')}
      <div class="reihe" style="margin-top:8px">
        <label class="btn sekundaer block" style="margin:0">📷 Rechnung mit KI<input type="file" id="nk-beleg-datei" hidden accept="image/*,application/pdf"></label>
        <button type="button" class="btn sekundaer block" id="einkauf-neu" style="margin:0">＋ Kosten von Hand</button>
      </div>
      <button type="button" class="btn sekundaer block" id="nk-lager" style="margin-top:8px">📦 Material aus dem Lager</button>
      <p class="mute klein" style="margin-top:6px">Lieferantenrechnung fotografieren oder als PDF wählen – die KI liest sie aus, sie landet unter <a href="#/eingang">Eingangsrechnungen</a> und zählt hier mit.</p>
    </div>`;
}

function bindeNachkalkulation(p, belege = []) {
  view.querySelectorAll('[data-nk-beleg]').forEach((b) => b.addEventListener('click', async () => {
    const beleg = belege.find((x) => x.id === b.dataset.nkBeleg);
    if (beleg) belegSheet(beleg, await belegKontext());
  }));
  view.querySelector('#nk-beleg-datei')?.addEventListener('change', (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (f) belegMitKi(f, { projektId: p.id });
  });
  const bearbeite = (x) => {
    const s = sheet(`
      <h3>${x ? 'Einkauf bearbeiten' : 'Einkauf / Kosten erfassen'}</h3>
      <p class="mute klein" style="margin-top:-8px">Was du für dieses Projekt wirklich eingekauft oder bezahlt hast – netto, ohne MwSt.</p>
      <form id="ekf">
        <div class="reihe">
          <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(x?.datum || heuteIso())}" required></label>
          <label class="feld"><span>Betrag netto (€)</span><input name="betrag" type="number" step="0.01" min="0.01" inputmode="decimal" value="${esc(x?.betrag ?? '')}" required></label>
        </div>
        <label class="feld"><span>Art</span><select name="art">${EINKAUF_ARTEN.map(([k, l]) => `<option value="${k}" ${(x?.art || 'material') === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        <label class="feld"><span>Lieferant (optional)</span><input name="lieferant" value="${esc(x?.lieferant || '')}" placeholder="z. B. Großhändler"></label>
        <label class="feld"><span>Was (optional)</span><input name="text" value="${esc(x?.text || '')}" placeholder="z. B. Kabel, Wallbox, Subunternehmer"></label>
        <button class="btn block" type="submit">Speichern</button>
        ${x ? '<button type="button" class="btn gefahr block" id="ek-del" style="margin-top:10px">Löschen</button>' : ''}
      </form>`);
    s.querySelector('#ekf').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const d = formularDaten(ev.target);
        const eintrag = einkaufEintrag({ ...d, betrag: String(d.betrag), id: x?.id || uid() });
        const aktuell = await store.get('projekte', p.id) || p;
        await speichereProjekt({ ...aktuell, einkaeufe: [...(aktuell.einkaeufe || []).filter((y) => y.id !== eintrag.id), eintrag] });
        schliesseSheet();
        route();
      } catch (err) { toast(err.message, 'fehler'); }
    });
    s.querySelector('#ek-del')?.addEventListener('click', async () => {
      if (!(await bestaetigen('Diesen Einkauf löschen?', { ja: 'Löschen' }))) return;
      const aktuell = await store.get('projekte', p.id) || p;
      await speichereProjekt({ ...aktuell, einkaeufe: (aktuell.einkaeufe || []).filter((y) => y.id !== x.id) });
      schliesseSheet();
      route();
    });
  };
  view.querySelector('#einkauf-neu')?.addEventListener('click', () => bearbeite(null));
  view.querySelector('#nk-lager')?.addEventListener('click', async () => {
    const lager = (await store.list('inventar').catch(() => [])).filter((x) => x.art === 'lager' && !x._geloescht && !x.ausgemustert);
    if (!lager.length) { toast('Noch keine Lagerartikel – lege sie unter „Lager, Werkzeug & Fahrzeuge“ an.'); return; }
    lagerBuchungSheet(null, 'entnahme', { lager, projekt: p });
  });
  view.querySelectorAll('[data-einkauf]').forEach((b) => b.addEventListener('click', () => bearbeite((p.einkaeufe || []).find((x) => x.id === b.dataset.einkauf))));
}

function mitarbeiterListe(p) {
  return [...new Set([betrieb.letzterMitarbeiter, betrieb.inhaber, ...(p.zeiten || []).map((z) => z.mitarbeiter)].filter(Boolean))];
}

/** Zeiten der Mitarbeiter (App/Stempeluhr/Büro) zu diesem Projekt in den Stundennachweis übernehmen. */
async function zeigeMitarbeiterZeiten(p) {
  const box = view.querySelector('#zeit-stempel');
  if (!box || !zeitQuelle.eigen) return;
  const [zeiten, ma] = await Promise.all([store.abfrage('zeiten', 'projektId', '==', p.id), tafel.mitarbeiter().catch(() => [])]);
  if (!box.isConnected) return;
  const neu = zeitenFuerStundennachweis(p, zeiten, ma);
  const laufend = zeiten.filter((z) => z.laeuft && !z._geloescht);
  const name = (id) => ma.find((m) => m.id === id)?.name || 'Mitarbeiter';
  box.innerHTML = `
    ${laufend.map((z) => `<p class="mute klein" style="margin:10px 0 0">⏱ ${esc(name(z.mitarbeiterId))} arbeitet gerade hier (seit ${esc(z.startzeit)} Uhr)</p>`).join('')}
    ${neu.length ? `<div class="hinweis-band" style="margin:10px 0 0">${neu.length} Zeit${neu.length === 1 ? '' : 'en'} aus der Zeiterfassung der Mitarbeiter (${esc(formatMenge(zeitStunden(neu)))} Std.) noch nicht im Stundennachweis.
      <button type="button" class="btn klein" id="zeit-uebernehmen" style="display:block;margin-top:8px">In den Stundennachweis übernehmen</button></div>` : ''}`;
  box.querySelector('#zeit-uebernehmen')?.addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    try {
      const aktuell = await store.get('projekte', p.id) || p;
      const dazu = zeitenFuerStundennachweis(aktuell, zeiten, ma);
      await speichereProjekt({ ...aktuell, zeiten: [...(aktuell.zeiten || []), ...dazu] });
      toast(`${dazu.length} Zeit${dazu.length === 1 ? '' : 'en'} übernommen`, 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { if (err.code !== 'konflikt') toast(err.message, 'fehler'); }
  });
}

function bindeZeiterfassung(p, kunden) {
  zeigeMitarbeiterZeiten(p).catch((err) => console.warn('Mitarbeiter-Zeiten:', err));
  clearInterval(zeitUhr);
  const uhr = view.querySelector('#zeit-uhr');
  if (p.laeuft && uhr) {
    const tick = () => {
      if (!document.body.contains(uhr)) { clearInterval(zeitUhr); return; }
      const min = Math.max(0, Math.floor((Date.now() - new Date(p.laeuft.start)) / 60000));
      uhr.textContent = `· ${dauerText(min)}`;
    };
    tick();
    zeitUhr = setInterval(tick, 20000);
  }
  const namen = () => `<datalist id="ma-liste">${mitarbeiterListe(p).map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`;
  view.querySelector('#zeit-start')?.addEventListener('click', () => {
    const s = sheet(`
      <h3>Zeit starten</h3>
      <form id="zf">
        <label class="feld"><span>Mitarbeiter</span><input name="mitarbeiter" list="ma-liste" value="${esc(mitarbeiterListe(p)[0] || '')}" autocomplete="off"></label>${namen()}
        <button class="btn block" type="submit">▶ Start</button>
      </form>`);
    s.querySelector('#zf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const { mitarbeiter } = formularDaten(e.target);
      try {
        await speichereProjekt(starteTimer(p, mitarbeiter));
        if (mitarbeiter) await speichereBetrieb({ letzterMitarbeiter: mitarbeiter });
        route();
      } catch (err) { toast(err.message, 'fehler'); }
    });
  });
  view.querySelector('#zeit-stopp')?.addEventListener('click', () => {
    const min = Math.floor((Date.now() - new Date(p.laeuft.start)) / 60000);
    const s = sheet(`
      <h3>Zeit stoppen</h3>
      <p class="mute" style="margin-top:-8px">${esc(dauerText(Math.max(0, min)))} seit ${esc(new Date(p.laeuft.start).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }))}${p.laeuft.mitarbeiter ? ` · ${esc(p.laeuft.mitarbeiter)}` : ''}</p>
      <form id="zf">
        <label class="feld"><span>Pause (Minuten)</span><input name="pause" type="number" min="0" step="5" inputmode="numeric" value="${min > 9 * 60 ? 45 : min > 6 * 60 ? 30 : 0}"></label>
        <label class="feld"><span>Tätigkeit (optional)</span><input name="notiz" placeholder="z. B. Fliesen Wand Dusche"></label>
        <button class="btn block" type="submit">Speichern</button>
        <button type="button" class="btn sekundaer block" id="verwerfen" style="margin-top:10px">Messung verwerfen</button>
      </form>`);
    s.querySelector('#zf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const { projekt: neu, eintrag } = stoppeTimer(p, { id: uid(), ...formularDaten(e.target) });
        await speichereProjekt(neu);
        toast(eintrag ? `${dauerText(dauerMinuten(eintrag))} erfasst` : 'Unter einer Minute – nichts erfasst', 'ok');
        route();
      } catch (err) { toast(err.message, 'fehler'); }
    });
    s.querySelector('#verwerfen').addEventListener('click', async () => {
      await speichereProjekt({ ...p, laeuft: null });
      route();
    });
  });
  const bearbeite = (z) => {
    const heute = heuteIso();
    const s = sheet(`
      <h3>${z ? 'Zeit bearbeiten' : 'Zeit nachtragen'}</h3>
      <form id="zf">
        <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(z?.datum || heute)}" required></label>
        <div class="reihe">
          <label class="feld"><span>Beginn</span><input name="von" type="time" value="${esc(z?.von || '07:30')}" required></label>
          <label class="feld"><span>Ende</span><input name="bis" type="time" value="${esc(z?.bis || '16:00')}" required></label>
        </div>
        <label class="feld"><span>Pause (Minuten)</span><input name="pause" type="number" min="0" step="5" inputmode="numeric" value="${esc(z ? z.pause : 30)}"></label>
        <label class="feld"><span>Mitarbeiter</span><input name="mitarbeiter" list="ma-liste" value="${esc(z?.mitarbeiter ?? (mitarbeiterListe(p)[0] || ''))}" autocomplete="off"></label>${namen()}
        <label class="feld"><span>Tätigkeit (optional)</span><input name="notiz" value="${esc(z?.notiz)}"></label>
        <button class="btn block" type="submit">Speichern</button>
        ${z ? '<button type="button" class="btn gefahr block" id="del" style="margin-top:10px">Eintrag löschen</button>' : ''}
      </form>`);
    s.querySelector('#zf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const eintrag = zeiteintrag({ ...formularDaten(e.target), id: z?.id || uid() });
        const zeiten = (p.zeiten || []).filter((x) => x.id !== eintrag.id);
        await speichereProjekt({ ...p, zeiten: [...zeiten, eintrag] });
        if (eintrag.mitarbeiter) await speichereBetrieb({ letzterMitarbeiter: eintrag.mitarbeiter });
        route();
      } catch (err) { toast(err.message, 'fehler'); }
    });
    s.querySelector('#del')?.addEventListener('click', async () => {
      if (!(await bestaetigen('Diesen Zeiteintrag löschen?', { ja: 'Löschen' }))) return;
      await speichereProjekt({ ...p, zeiten: (p.zeiten || []).filter((x) => x.id !== z.id) });
      route();
    });
  };
  view.querySelector('#zeit-neu')?.addEventListener('click', () => bearbeite(null));
  view.querySelector('#zeit-bestaetigen')?.addEventListener('click', async () => {
    const kunde = kunden.find((k) => k.id === p.kundeId);
    const zeiten = p.zeiten || [];
    const u = await unterschreibenLassen({
      titel: 'Arbeitszeiten bestätigen',
      text: `Ich bestätige die erfassten Arbeitszeiten: ${formatMenge(zeitStunden(zeiten))} Std. an ${new Set(zeiten.map((z) => z.datum)).size} Tag(en) für „${anzeigeTitel(p)}“.`,
      name: personName(kunde), ort: p.ort || kunde?.ort || '',
    });
    if (!u) return;
    await speichereProjekt({ ...p, zeitBestaetigung: { ...u, kennung: zeitenKennung(zeiten) } });
    toast('Arbeitszeiten bestätigt', 'ok');
    route();
  });
  view.querySelectorAll('[data-zeit]').forEach((b) => b.addEventListener('click', () => bearbeite((p.zeiten || []).find((z) => z.id === b.dataset.zeit))));
  view.querySelector('#zeit-pdf')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const { stundennachweisPdf } = await import('./pdf.js');
      const { blob, dateiname } = await stundennachweisPdf({ projekt: p, betrieb, kunde: kunden.find((k) => k.id === p.kundeId) });
      await plattform.speichere(blob, dateiname);
    } catch (err) { if (err.code !== 'declined') toast(err.message || 'PDF fehlgeschlagen', 'fehler'); }
    finally { btn.disabled = false; }
  });
}

async function angebotDialog(projekt) {
  if (!betriebVollstaendig(betrieb)) { toast('Bitte zuerst die Firmendaten vervollständigen.'); geheZu('#/firma'); return; }
  let p = projekt;
  if (!p.angebot) {
    p = (await mitNummer(p, (b, aktuell) => (aktuell.angebot ? { projekt: aktuell, betriebUpdate: null } : erstelleAngebot(aktuell, b)))).projekt;
  }
  dokumentSheet(p, 'angebot');
}

// Rechnung: erst Leistungszeitraum, Zahlungsziel und Arbeitsbericht abfragen,
// dann festschreiben und wie das Angebot senden/speichern.
async function rechnungDialog(projekt) {
  if (!betriebVollstaendig(betrieb)) { toast('Bitte zuerst die Firmendaten vervollständigen.'); geheZu('#/firma'); return; }
  if (projekt.rechnung) { dokumentSheet(projekt, 'rechnung'); return; }
  const heute = heuteIso();
  const zeiten = projekt.zeiten || [];
  const istStunden = zeitStunden(zeiten);
  const sollStunden = gruppiereNachArt(projekt.ergebnis?.positionen || []).find((g) => g.id === 'arbeit')?.stunden || 0;
  const tage = [...new Set(zeiten.map((z) => z.datum))].sort();
  const s = sheet(`
    <h3>${aktiveAbschlaege(projekt).length ? 'Schlussrechnung' : 'Rechnung'} erstellen</h3>
    <p class="mute" style="margin-top:-8px">Aus Angebot ${esc(projekt.angebot?.nummer || '')} · ${esc(formatEuro(summen(projekt.ergebnis?.positionen || [], steuerFuer(betrieb, projekt))[betrieb.kleinunternehmer ? 'netto' : 'brutto']))}</p>
    <form id="rf">
      <div class="reihe">
        <label class="feld"><span>Leistung von</span><input name="leistungVon" type="date" value="${esc(tage[0] || heute)}" required></label>
        <label class="feld"><span>bis</span><input name="leistungBis" type="date" value="${esc(tage[tage.length - 1] || heute)}"></label>
      </div>
      <label class="feld"><span>Zahlungsziel (Tage)</span><input name="zahlungszielTage" type="number" min="0" step="1" inputmode="numeric" value="${esc(betrieb.zahlungszielTage ?? 14)}"></label>
      ${aktiveAbschlaege(projekt).length ? `<p class="zahl-status"><span>Schlussrechnung: abgezogen werden ${aktiveAbschlaege(projekt).map((a) => esc(a.nummer)).join(', ')}</span><b>− ${esc(formatEuro(aktiveAbschlaege(projekt).reduce((n, a) => n + belegBetraege(a).gesamt, 0)))}</b></p>` : ''}
      ${istStunden ? `<label class="check"><input type="checkbox" name="stundenUebernehmen" checked> <span>Arbeitszeit aus der Zeiterfassung abrechnen: <b>${esc(formatMenge(istStunden))} Std.</b>${sollStunden ? ` (kalkuliert ${esc(formatMenge(sollStunden))} Std.)` : ''}</span></label>` : ''}
      <label class="feld"><span>Arbeitsbericht (steht auf der Rechnung, optional)</span><textarea name="bericht" rows="6" placeholder="Was wurde gemacht? Oder Stichworte eingeben und von der KI schreiben lassen."></textarea></label>
      <label class="feld"><span>Stichworte für die KI (optional)</span><input name="stichworte" placeholder="z. B. Mehraufwand Altputz, Kunde stellt Armaturen"></label>
      <button type="button" class="btn sekundaer block" id="ki-bericht">✨ Bericht mit KI schreiben</button>
      <p class="mute klein">Die Positionen werden mit der Rechnung festgeschrieben. Prüfe sie vorher – Mengen nach tatsächlichem Aufwand anpassen.</p>
      <button class="btn block" type="submit">Rechnung erstellen</button>
    </form>`);
  const form = s.querySelector('#rf');
  s.querySelector('#ki-bericht').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const vorher = btn.textContent;
    btn.textContent = 'KI schreibt …';
    try {
      const taetigkeiten = [...new Set(zeiten.map((z) => z.notiz).filter(Boolean))];
      const stichworte = [form.stichworte.value, istStunden ? `Erfasste Arbeitszeit: ${formatMenge(istStunden)} Std. an ${tage.length} Tag(en)` : '', taetigkeiten.length ? `Tätigkeiten laut Zeiterfassung: ${taetigkeiten.join('; ')}` : ''].filter(Boolean).join('\n');
      const r = await ki.bericht({ beschreibung: projekt.beschreibung, positionen: projekt.ergebnis?.positionen || [], stichworte, gewerke: betrieb.gewerke });
      form.bericht.value = r.bericht;
      toast('Bericht erstellt – bitte kurz prüfen.', 'ok');
    } catch (err) {
      toast(err.message || 'KI nicht erreichbar', 'fehler');
    } finally {
      btn.disabled = false;
      btn.textContent = vorher;
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(form);
    try {
      const { projekt: p } = await mitNummer(projekt, (b, aktuell) => erstelleRechnung(aktuell, b, d));
      toast(`Rechnung ${p.rechnung.nummer} erstellt`, 'ok');
      const nachher = await automatikNachRechnung(p, p.rechnung);
      dokumentSheet(nachher, 'rechnung', nachher.rechnung);
    } catch (err) {
      toast(err.message, 'fehler');
    }
  });
}

/** Gutschrift (Rechnungskorrektur) zu einer Rechnung oder einem Abschlag: Teilbeträge netto. */
function gutschriftDialog(p) {
  const bezuege = gutschriftBezuege(p).filter((b) => b.rest > 0);
  const zeile = () => `<div class="reihe gs-pos" style="align-items:end">
      <label class="feld" style="flex:2"><span>Wofür</span><input name="bez" placeholder="z. B. Kulanz verspätete Fertigstellung"></label>
      <label class="feld" style="flex:1"><span>Betrag netto (€)</span><input name="betrag" inputmode="decimal"></label>
    </div>`;
  const s = sheet(`
    <h3>Gutschrift erstellen</h3>
    <p class="mute" style="margin-top:-8px">Schreibt dem Kunden einen Teil einer Rechnung gut (Kulanz, Minderung, nicht ausgeführte Leistung). Sie bekommt eine eigene Rechnungsnummer und mindert den offenen Betrag. Für eine ganz falsche Rechnung bitte stattdessen stornieren.</p>
    <form id="gsf">
      <label class="feld"><span>Zu Rechnung</span><select name="bezugNummer">${bezuege.map((b) => `<option value="${esc(b.nummer)}">${esc(b.nummer)} vom ${esc(formatDatum(b.datum))} · ${esc(formatEuro(b.zahlbetrag))}${b.gutgeschrieben ? ` (schon ${esc(formatEuro(b.gutgeschrieben))} gutgeschrieben)` : ''}</option>`).join('')}</select></label>
      <div id="gs-posten">${zeile()}</div>
      <button type="button" class="btn sekundaer klein" id="gs-mehr" style="margin-bottom:12px">＋ Weitere Position</button>
      <label class="feld"><span>Grund (steht auf der Gutschrift, optional)</span><input name="grund" placeholder="z. B. Kulanz"></label>
      <p class="mute klein" id="gs-summe"></p>
      <button class="btn block" type="submit">Gutschrift erstellen</button>
    </form>`);
  const form = s.querySelector('#gsf');
  const posten = () => [...s.querySelectorAll('.gs-pos')].map((z) => ({ bezeichnung: z.querySelector('[name="bez"]').value, betrag: z.querySelector('[name="betrag"]').value }));
  const vorschau = () => {
    const b = bezuege.find((x) => x.nummer === form.bezugNummer.value);
    const netto = posten().reduce((n, x) => n + (Number(String(x.betrag).replace(',', '.')) || 0), 0);
    const satz = b?.beleg.kleinunternehmer ? 0 : Number(b?.beleg.steuersatz) || 0;
    s.querySelector('#gs-summe').textContent = netto > 0 ? `Gutschrift ${formatEuro(Math.round(netto * (1 + satz / 100) * 100) / 100)} brutto${satz ? ` (inkl. ${satz} % USt)` : ''} · danach offen bzw. bezahlt: ${formatEuro(Math.round((b.rest - netto * (1 + satz / 100)) * 100) / 100)}` : '';
  };
  form.addEventListener('input', vorschau);
  s.querySelector('#gs-mehr').addEventListener('click', () => s.querySelector('#gs-posten').insertAdjacentHTML('beforeend', zeile()));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const knopf = form.querySelector('[type="submit"]');
    knopf.disabled = true;
    try {
      const daten = { bezugNummer: form.bezugNummer.value, grund: form.grund.value, positionen: posten() };
      const { projekt: gespeichert, gutschrift } = await mitNummer(p, (b, aktuell) => erstelleGutschrift(aktuell, b, daten));
      toast(`Gutschrift ${gutschrift.nummer} erstellt`, 'ok');
      const nachher = await automatikNachRechnung(gespeichert, gutschrift);
      dokumentSheet(nachher, 'storno', findeBeleg(nachher, gutschrift.nummer) || gutschrift);
    } catch (err) {
      knopf.disabled = false;
      toast(err.message, 'fehler');
    }
  });
}

/** Lieferschein: Positionen (vorausgewählt Material) mit Mengen wählen. */
function lieferscheinDialog(p) {
  const pos = (p.rechnung?.positionen || p.angebot?.positionen || p.ergebnis?.positionen || []).filter((x) => x.art !== 'arbeit' || !p.ergebnis?.positionen?.some((y) => y.art === 'material'));
  const s = sheet(`
    <h3>Lieferschein erstellen</h3>
    <p class="mute" style="margin-top:-8px">Gelieferte Positionen mit Mengen, ohne Preise. Mengen bei Teillieferung anpassen.</p>
    <form id="lsf">
      <div class="karte" style="padding:4px 12px;margin-bottom:12px">${pos.map((x, i) => `
        <div class="zeile" style="gap:8px;padding:8px 0">
          <input type="checkbox" data-ls="${i}" ${x.art === 'material' || !pos.some((y) => y.art === 'material') ? 'checked' : ''} aria-label="Liefern">
          <span class="zeile-main" style="min-width:0"><span class="zeile-titel">${esc(x.bezeichnung)}</span></span>
          <input data-ls-menge="${i}" inputmode="decimal" value="${esc(formatMenge(x.menge))}" style="width:70px" aria-label="Menge">
          <span class="mute klein" style="width:40px">${esc(x.einheit || '')}</span>
        </div>`).join('')}</div>
      <label class="feld"><span>Lieferdatum</span><input name="lieferdatum" type="date" value="${esc(heuteIso())}"></label>
      <label class="feld"><span>Hinweis (optional)</span><input name="notiz" placeholder="z. B. Restlieferung folgt"></label>
      <button class="btn block" type="submit">Lieferschein erstellen</button>
    </form>`);
  s.querySelector('#lsf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const auswahl = pos.map((x, i) => (s.querySelector(`[data-ls="${i}"]`).checked ? { bezeichnung: x.bezeichnung, einheit: x.einheit, menge: s.querySelector(`[data-ls-menge="${i}"]`).value } : null)).filter(Boolean);
      const d = formularDaten(e.target);
      const { projekt: gespeichert, lieferschein } = await mitNummer(p, (b, aktuell) => erstelleLieferschein(aktuell, b, { positionen: auswahl, notiz: d.notiz, lieferdatum: d.lieferdatum }));
      toast(`Lieferschein ${lieferschein.nummer} erstellt`, 'ok');
      lieferscheinSheet(gespeichert, lieferschein);
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

// ---------------------------------------------------------------------------
// Bewertungsanfrage (z. B. Google) nach bezahlter Rechnung
// ---------------------------------------------------------------------------
async function bewertungSheet(p) {
  const kunde = (await store.get('kunden', p.kundeId)) || {};
  if (!bewertungLink(betrieb.bewertungLink)) {
    const s = sheet(`<h3>⭐ Um Bewertung bitten</h3>
      <p>Hinterlege zuerst den Link zu deinen Bewertungen, z. B. aus dem Google-Unternehmensprofil („Nach Rezensionen fragen“ → Link kopieren, beginnt mit https://g.page/r/…).</p>
      <a class="btn block" href="#/firma" id="bw-firma">Link in den Firmendaten eintragen</a>`);
    s.querySelector('#bw-firma').addEventListener('click', () => schliesseSheet());
    return;
  }
  const n = bewertungNachricht(betrieb, kunde, p);
  const wa = whatsappNummer(kunde.mobil || kunde.telefon);
  const kannSenden = !!kunde.email && mail.verfuegbar && mail.bereit();
  const s = sheet(`
    <h3>⭐ Um Bewertung bitten</h3>
    <p class="mute">${esc(kundenName(kunde) || 'Kunde')} · ${esc(anzeigeTitel(p))}${p.bewertung?.angefragtAm ? ` · zuletzt angefragt am ${esc(formatDatum(p.bewertung.angefragtAm))}` : ''}</p>
    <label class="feld"><span>Nachricht</span><textarea id="bw-text" rows="12">${esc(n.text)}</textarea></label>
    <div style="display:grid;gap:8px;margin-top:10px">
    ${kannSenden ? `<button type="button" class="btn block" data-bw="mail">✉️ Per E-Mail an ${esc(kunde.email)} senden</button>` : ''}
    ${kunde.email ? `<button type="button" class="btn ${kannSenden ? 'sekundaer' : ''} block" data-bw="mailto">E-Mail an ${esc(kunde.email)} vorbereiten</button>` : ''}
    ${wa ? `<button type="button" class="btn sekundaer block" data-bw="whatsapp">💬 Per WhatsApp an ${esc(kunde.mobil || kunde.telefon)}</button>` : ''}
    <button type="button" class="btn sekundaer block" data-bw="kopieren">${navigator.share ? 'Teilen …' : 'Text kopieren'}</button>
    ${!p.bewertung ? '<button type="button" class="btn sekundaer block" data-bw="aus">Bei diesem Auftrag nicht fragen</button>' : ''}
    </div>
    <p class="mute klein">Vorlage und Link änderst du in den Firmendaten unter „Bewertungen“. Keine Gegenleistung für Bewertungen anbieten – das verbieten Google und das Wettbewerbsrecht.</p>`);
  const merke = async (kanal) => {
    const frisch = (await store.get('projekte', p.id)) || p;
    await speichereProjekt({ ...frisch, bewertung: kanal === 'aus' ? { aus: true, am: heuteIso() } : { angefragtAm: heuteIso(), kanal } });
  };
  s.querySelectorAll('[data-bw]').forEach((btn) => btn.addEventListener('click', async () => {
    const art = btn.dataset.bw;
    const text = s.querySelector('#bw-text').value.trim();
    try {
      if (art === 'mail') {
        btn.disabled = true;
        await mail.sende({ an: kunde.email, betreff: n.betreff, text });
        await merke('E-Mail');
        toast(`Bewertungsanfrage an ${kunde.email} gesendet`, 'ok');
      } else if (art === 'mailto') {
        location.href = `mailto:${encodeURIComponent(kunde.email)}?subject=${encodeURIComponent(n.betreff)}&body=${encodeURIComponent(text)}`;
        await merke('E-Mail');
      } else if (art === 'whatsapp') {
        window.open(`https://wa.me/${wa}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
        await merke('WhatsApp');
      } else if (art === 'kopieren') {
        if (navigator.share) {
          try { await navigator.share({ title: n.betreff, text }); } catch (err) { if (err?.name === 'AbortError') return; throw err; }
        } else {
          await navigator.clipboard.writeText(text);
          toast('Text kopiert – z. B. in WhatsApp oder SMS einfügen', 'ok');
        }
        await merke('geteilt');
      } else if (art === 'aus') {
        await merke('aus');
        toast('Bei diesem Auftrag wird nicht mehr erinnert', 'ok');
      }
      schliesseSheet();
      route({ scroll: window.scrollY });
    } catch (err) {
      btn.disabled = false;
      toast(err.message || 'Senden fehlgeschlagen', 'fehler');
    }
  }));
}

async function lieferscheinSheet(p, ls) {
  const kunde = await store.get('kunden', p.kundeId);
  pdfSheet({
    titel: `Lieferschein ${ls.nummer}`,
    untertitel: `Lieferung am ${formatDatum(ls.lieferdatum || ls.datum)} · ${ls.positionen.length} Position${ls.positionen.length === 1 ? '' : 'en'}`,
    kunde,
    erzeuge: async () => (await import('./pdf.js')).lieferscheinPdf({ projekt: p, betrieb, kunde, lieferschein: ls }),
    mail: { betreff: `Lieferschein ${ls.nummer}`, text: `Guten Tag,

anbei erhalten Sie den Lieferschein ${ls.nummer} zu ${anzeigeTitel(p)}.

Mit freundlichen Grüßen
${betrieb.inhaber || betrieb.firmenname}` },
  });
}

function stornoDialog(p) {
  const s = sheet(`
    <h3>Rechnung ${esc(p.rechnung.nummer)} stornieren</h3>
    <p class="mute" style="margin-top:-8px">Es wird eine Stornorechnung mit eigener Nummer erstellt, die diese Rechnung vollständig aufhebt. Beide bleiben im Projekt gespeichert. Danach kannst du eine neue, korrigierte Rechnung erstellen.</p>
    <form id="sf">
      <label class="feld"><span>Grund (steht auf der Stornorechnung, optional)</span><input name="grund" placeholder="z. B. falscher Leistungszeitraum"></label>
      <button class="btn gefahr block" type="submit">Stornorechnung erstellen</button>
    </form>`);
  s.querySelector('#sf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const daten = formularDaten(e.target);
      const { projekt: gespeichert } = await mitNummer(p, (b, aktuell) => storniereRechnung(aktuell, b, daten));
      const storno = gespeichert.archiv[gespeichert.archiv.length - 1].storno;
      toast(`Stornorechnung ${storno.nummer} erstellt`, 'ok');
      const nachher = await automatikNachRechnung(gespeichert, storno);
      dokumentSheet(nachher, 'storno', findeBeleg(nachher, storno.nummer) || storno);
    } catch (err) {
      toast(err.message, 'fehler');
    }
  });
}

async function dokumentSheet(p, typ, beleg = null) {
  const istRechnung = typ === 'rechnung' || typ === 'storno' || typ === 'abschlag';
  let dok = beleg || (istRechnung ? p.rechnung : p.angebot);
  const istStorno = !!dok.storno;
  const textFuer = istStorno ? null : istRechnung ? 'rechnung' : 'angebot';
  const istAbschlag = !!dok.abschlag;
  const abschlagIndex = istAbschlag && !istStorno ? (p.abschlaege || []).findIndex((a) => a.nummer === dok.nummer) : -1;
  const aktuelleRechnung = istRechnung && !istStorno && (istAbschlag ? abschlagIndex >= 0 && !p.abschlaege[abschlagIndex].storno : p.rechnung && p.rechnung.nummer === dok.nummer);
  const name = dok.gutschrift ? 'Gutschrift' : istStorno ? 'Stornorechnung' : istAbschlag ? 'Abschlagsrechnung' : istRechnung ? ((dok.abschlaege || []).length ? 'Schlussrechnung' : 'Rechnung') : 'Angebot';
  const kunde = await store.get('kunden', p.kundeId);
  const bezahlt = aktuelleRechnung && (istAbschlag ? !!dok.bezahlt : p.status === 'bezahlt');
  const offen = aktuelleRechnung && !bezahlt;
  const ueberfaelligTage = offen && dok.faelligAm < heuteIso() ? Math.round((new Date(`${heuteIso()}T12:00:00`) - new Date(`${dok.faelligAm}T12:00:00`)) / 86400000) : 0;
  const s = sheet(`
    <h3>${name} ${esc(dok.nummer)}</h3>
    <p class="mute" style="margin-top:-8px">vom ${esc(formatDatum(dok.datum))}, ${istStorno ? `zu ${istAbschlag ? 'Abschlagsrechnung' : 'Rechnung'} ${esc(dok.bezug?.nummer)}` : istRechnung ? (aktuelleRechnung ? `fällig am ${esc(formatDatum(dok.faelligAm))}` : 'storniert') : `gültig bis ${esc(formatDatum(dok.gueltigBis))}`} · an ${esc(kundenName(kunde))}</p>
    ${istRechnung && !istStorno && aktuelleRechnung ? `
      <div class="zahl-status ${bezahlt ? 'ok' : ueberfaelligTage ? 'warn' : ''}">
        <span>${bezahlt ? '✓ Bezahlt' : ueberfaelligTage ? `⚠ Überfällig seit ${ueberfaelligTage} Tag${ueberfaelligTage === 1 ? '' : 'en'}` : 'Offen'}</span>
        <b>${esc(formatEuro(belegBetraege(dok).zahlbetrag - gutschriftSumme(p, dok.nummer)))}</b>
      </div>
      ${gutschriftSumme(p, dok.nummer) > 0 ? `<p class="mute klein" style="margin-top:-6px">Rechnung ${esc(formatEuro(belegBetraege(dok).zahlbetrag))} abzüglich Gutschriften ${esc(formatEuro(gutschriftSumme(p, dok.nummer)))}</p>` : ''}
      ${offen ? `<div class="reihe" style="margin-bottom:12px">
        <button type="button" class="btn sekundaer" id="bezahlt">✓ Bezahlt</button>
        <button type="button" class="btn ${ueberfaelligTage ? 'warn' : 'sekundaer'}" id="mahnen" ${ueberfaelligTage ? '' : 'disabled title="Erst nach Fälligkeit"'}>⚠ Mahnen</button>
      </div>${zahlLinkBlock(dok)}` : ''}
      ${bezahlt && dok.zahlung?.quelle === 'online' ? `<p class="mute klein" style="margin-top:-6px">💳 ${esc(dok.zahlung.name)} am ${esc(formatDatum(dok.zahlung.datum))}</p>` : ''}
      ${(dok.mahnungen || []).length ? `<div class="karte" style="margin-bottom:12px">${dok.mahnungen.map((m, i) => `
        <button type="button" class="zeile" data-mahnung="${i}"><span class="zeile-main"><span class="zeile-titel">${esc(m.titel)} vom ${esc(formatDatum(m.datum))}</span><span class="zeile-sub">${esc(formatEuro(m.gesamt))} · Frist ${esc(formatDatum(m.frist))}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : ''}` : ''}
    ${!istRechnung ? (dok.unterschrift
      ? `<p class="zahl-status ok"><span>✍ Auftrag unterschrieben</span><b>${esc(dok.unterschrift.name)}, ${esc(formatDatum(dok.unterschrift.datum))}</b></p>`
      : `<button type="button" class="btn sekundaer block" id="unterschreiben" style="margin-bottom:12px">✍ Auftrag jetzt unterschreiben lassen</button>${linkBlock(p)}`) : ''}
    ${!istRechnung && (dok.unterschrift || ['angenommen', 'berechnet', 'bezahlt'].includes(p.status)) ? '<button type="button" class="btn sekundaer block" id="ab-pdf" style="margin-bottom:12px">📄 Auftragsbestätigung (PDF)</button>' : ''}
    <div class="segment" role="radiogroup" aria-label="Detailgrad">
      <label><input type="radio" name="detail" value="einzelpreise" checked><span>Alle Positionen</span></label>
      <label><input type="radio" name="detail" value="abschnitte"><span>Nur Summen je Bereich</span></label>
    </div>
    ${textFuer ? texteBlock({ fuer: textFuer, typ: istRechnung ? 'rechnung' : 'angebot', beleg: dok, kunde }) : ''}
    <div class="stack">
      ${plattform.kannTeilen ? '<button type="button" class="btn block" data-a="teilen">Senden / Teilen …</button>' : ''}
      <button type="button" class="btn ${plattform.kannTeilen ? 'sekundaer' : ''} block" data-a="laden">PDF herunterladen</button>
      ${istRechnung && mail.verfuegbar && (kunde?.rechnungEmail || kunde?.email) ? `<button type="button" class="btn sekundaer block" id="gmail-senden">✉️ ${dok.versendetAm ? 'Erneut per' : 'Per'} E-Mail an ${esc(kunde.rechnungEmail || kunde.email)} senden</button>` : ''}
      ${dok.versendetAm ? `<p class="mute klein">✓ Per E-Mail gesendet am ${esc(formatDatum(dok.versendetAm.slice(0, 10)))} an ${esc(dok.versendetAn || '')}</p>` : ''}
      ${kunde?.email && plattform.kannMail ? `<button type="button" class="btn sekundaer block" data-a="mail">E-Mail an ${esc(kunde.email)} vorbereiten</button>` : ''}
    </div>
    <p class="mute klein">${plattform.kannMail ? 'Bei „E-Mail vorbereiten" wird das PDF heruntergeladen – bitte im Mailprogramm anhängen.' : 'Das PDF landet in deinen Downloads bzw. Dateien und kann von dort per WhatsApp oder E-Mail verschickt werden.'}</p>
    ${istRechnung ? `
      <div class="label">E-Rechnung</div>
      <div class="stack">
        ${plattform.kannTeilen ? '<button type="button" class="btn sekundaer block" data-z="teilen">ZUGFeRD-Rechnung (PDF mit Daten) senden …</button>' : ''}
        <button type="button" class="btn sekundaer block" data-z="laden">ZUGFeRD-Rechnung (PDF mit Daten) speichern</button>
        ${plattform.kannTeilen ? '<button type="button" class="btn sekundaer block" data-x="teilen">XRechnung (nur XML) senden …</button>' : ''}
        <button type="button" class="btn sekundaer block" data-x="laden">XRechnung (nur XML) speichern</button>
      </div>
      <p class="mute klein">Für Firmenkunden: ZUGFeRD ist ein normales PDF, in dem die Rechnungsdaten nach EN 16931 stecken – lesbar für Mensch und Buchhaltungssoftware. Öffentliche Auftraggeber verlangen meist die XRechnung (Leitweg-ID beim Kunden eintragen). Privatkunden bekommen einfach das PDF.</p>` : ''}
    ${istRechnung && !istStorno && dok.zeiten?.length ? '<button type="button" class="btn sekundaer block" id="stunden-pdf" style="margin-top:10px">Stundennachweis zur Rechnung (PDF)</button>' : ''}
    ${anbindungBlock(p, dok, istRechnung)}
    ${aktuelleRechnung ? `<button type="button" class="btn gefahr block" id="stornieren" style="margin-top:14px">${istAbschlag ? 'Abschlagsrechnung' : 'Rechnung'} stornieren …</button>` : ''}`);
  s.querySelector('#unterschreiben')?.addEventListener('click', () => auftragUnterschreiben(p, { danach: (neu) => dokumentSheet(neu, 'angebot') }));
  s.querySelector('#ab-pdf')?.addEventListener('click', () => auftragsbestaetigungSheet(p, kunde));
  bindeTexteBlock(s, textFuer, dok);
  // Gewählten Schlusstext und Anhänge am Beleg merken (Rechnung: Text wird fest)
  const merkeTexte = async (t) => {
    if (!t?.wahl) return;
    const gleicheAnhaenge = !!dok.anhaenge && dok.anhaenge.agb === t.wahl.anhaenge.agb && dok.anhaenge.widerruf === t.wahl.anhaenge.widerruf;
    if (!istRechnung) {
      if (gleicheAnhaenge && (p.angebot.schlusstextId || '') === t.wahl.schlusstextId) return;
      p = await speichereProjekt({ ...p, angebot: { ...p.angebot, schlusstextId: t.wahl.schlusstextId, anhaenge: t.wahl.anhaenge } });
      dok = p.angebot;
      return;
    }
    const fest = typeof dok.schlusstext === 'string';
    if (fest && gleicheAnhaenge) return;
    p = await speichereProjekt(mitBelegFeldern(p, dok.nummer, { ...(fest ? {} : { schlusstext: t.schlusstext || '' }), anhaenge: t.wahl.anhaenge }));
    dok = belegAus(p, dok.nummer) || dok;
    const box = s.querySelector('[data-texte]');
    box?.setAttribute('data-fest', '');
    const sel = box?.querySelector('select[name="schlusstext"]');
    if (sel) sel.disabled = true;
  };
  const texteVorbereiten = async () => {
    const t = await texteFuerPdf(s, textFuer, dok);
    await merkeTexte(t);
    return t;
  };
  if (!istRechnung) bindeLinkBlock(s, () => p, kunde, () => s.querySelector('input[name="detail"]:checked').value, texteVorbereiten);
  s.querySelector('#bezahlt')?.addEventListener('click', async () => {
    if (!istAbschlag) { bezahltDialog(p, { danach: (neu) => dokumentSheet(neu, typ, neu.rechnung) }); return; }
    const neu = istAbschlag
      ? await speichereProjekt(mitBeleg(p, dok, (b) => ({ ...b, bezahlt: true, bezahltAm: heuteIso() })))
      : await speichereProjekt({ ...p, status: 'bezahlt', rechnung: { ...p.rechnung, bezahltAm: heuteIso() } });
    toast('Als bezahlt markiert', 'ok');
    dokumentSheet(neu, typ, istAbschlag ? neu.abschlaege[abschlagIndex] : neu.rechnung);
  });
  s.querySelector('#mahnen')?.addEventListener('click', () => mahnDialog(p, dok, kunde));
  bindeZahlLinkBlock(s, () => p, () => dok, kunde, (neu) => dokumentSheet(neu, typ, belegAus(neu, dok.nummer) || dok));
  s.querySelectorAll('[data-mahnung]').forEach((b) => b.addEventListener('click', () => mahnungSheet(p, dok, dok.mahnungen[Number(b.dataset.mahnung)], kunde)));
  const pdf = async () => {
    const detailgrad = s.querySelector('input[name="detail"]:checked').value;
    const t = await texteVorbereiten();
    const modul = await import('./pdf.js');
    return (istRechnung ? modul.rechnungPdf : modul.angebotPdf)({ projekt: p, betrieb, kunde, detailgrad, beleg: istRechnung ? dok : null, schlusstext: t.schlusstext, anhaenge: t.anhaenge });
  };
  bindeAnbindung(s, () => p, () => dok, istRechnung ? (istStorno ? 'storno' : 'rechnung') : 'angebot', kunde, pdf);
  s.querySelector('#gmail-senden')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const an = kunde.rechnungEmail || kunde.email;
    if (dok.versendetAm && !(await bestaetigen(`${dok.nummer} wurde schon am ${formatDatum(dok.versendetAm.slice(0, 10))} gesendet. Nochmal an ${an} senden?`))) return;
    btn.disabled = true;
    try {
      await mail.verbinden();
      const datei = await pdf();
      p = await sendeRechnungPerMail(p, dok, kunde, an, datei);
      dok = belegAus(p, dok.nummer) || dok;
      toast(`${dok.nummer} an ${an} gesendet`, 'ok');
      dokumentSheet(p, typ, dok);
    } catch (err) { btn.disabled = false; toast(err.message || 'Senden fehlgeschlagen', 'fehler'); }
  });
  if (istRechnung) mail.vorbereiten().catch(() => {});
  s.querySelectorAll('[data-x]').forEach((btn) => btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const { xrechnungXml, xrechnungDateiname } = await import('./erechnung.js');
      const blob = new Blob([xrechnungXml({ beleg: dok, betrieb, kunde, projekt: p })], { type: 'application/xml' });
      const dateiname = xrechnungDateiname(dok);
      if (btn.dataset.x === 'teilen') await plattform.teile(new File([blob], dateiname, { type: 'application/xml' }), `E-Rechnung ${dok.nummer}`);
      else await plattform.speichere(blob, dateiname);
    } catch (err) {
      if (err.code !== 'declined') toast(err.message || 'E-Rechnung fehlgeschlagen', 'fehler');
    } finally {
      btn.disabled = false;
    }
  }));
  s.querySelectorAll('[data-z]').forEach((btn) => btn.addEventListener('click', async () => {
    btn.disabled = true;
    const text = btn.textContent;
    btn.textContent = 'Wird erstellt …';
    try {
      const { zugferdPdf } = await import('./pdf.js');
      const t = await texteVorbereiten();
      const { blob, dateiname } = await zugferdPdf({ projekt: p, betrieb, kunde, detailgrad: s.querySelector('input[name="detail"]:checked').value, beleg: dok, anhaenge: t.anhaenge });
      if (btn.dataset.z === 'teilen') await plattform.teile(new File([blob], dateiname, { type: 'application/pdf' }), `${name} ${dok.nummer}`);
      else await plattform.speichere(blob, dateiname);
    } catch (err) {
      if (err.code !== 'declined') toast(err.message || 'ZUGFeRD-Rechnung fehlgeschlagen', 'fehler');
    } finally { btn.disabled = false; btn.textContent = text; }
  }));
  s.querySelector('#stornieren')?.addEventListener('click', () => (istAbschlag ? abschlagStornoDialog(p, abschlagIndex) : stornoDialog(p)));
  s.querySelector('#stunden-pdf')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const { stundennachweisPdf } = await import('./pdf.js');
      const { blob, dateiname } = await stundennachweisPdf({ projekt: p, betrieb, kunde, beleg: dok });
      await plattform.speichere(blob, dateiname);
    } catch (err) { if (err.code !== 'declined') toast(err.message || 'PDF fehlgeschlagen', 'fehler'); }
    finally { btn.disabled = false; }
  });
  const alsVersendet = async () => {
    if (!istRechnung && ['kalkuliert', 'entwurf', 'fragen'].includes(p.status)) await speichereProjekt({ ...p, status: 'versendet', angebot: { ...p.angebot, versendetAm: heuteIso() } });
  };
  s.querySelectorAll('[data-a]').forEach((btn) => btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const { blob, dateiname } = await pdf();
      if (btn.dataset.a === 'teilen') {
        const file = new File([blob], dateiname, { type: 'application/pdf' });
        if (await plattform.teile(file, `${name} ${dok.nummer}`)) await alsVersendet();
      } else if (btn.dataset.a === 'mail') {
        await plattform.speichere(blob, dateiname);
        const betreff = `${name} ${dok.nummer}: ${(istRechnung ? dok.betreff : '') || p.ergebnis.betreff || anzeigeTitel(p)}`;
        const text = `Guten Tag,\n\nanbei erhalten Sie ${istRechnung ? `unsere ${name}` : 'unser Angebot'} ${dok.nummer}.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}\n${betrieb.firmenname}\n${betrieb.telefon || ''}`;
        location.href = `mailto:${encodeURIComponent(kunde.email)}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text)}`;
        await alsVersendet();
      } else {
        await plattform.speichere(blob, dateiname);
      }
    } catch (err) {
      if (err.code !== 'declined') toast(err.message || 'Speichern fehlgeschlagen', 'fehler');
    } finally {
      btn.disabled = false;
    }
  }));
  const zu = s.closest('.sheet-bg');
  zu.addEventListener('click', (e) => { if (e.target === zu) route(); });
}

// ---------------------------------------------------------------------------
// Anbindung an Werkora und Lexware
// ---------------------------------------------------------------------------
function anbindungBlock(p, dok, istRechnung) {
  const zeilen = [];
  if (!istRechnung && werkora.verfuegbar) {
    zeilen.push(p.werkora?.angebotId
      ? `<button type="button" class="btn sekundaer block" data-an="werkora">✓ In Werkora · aktualisieren</button>`
      : `<button type="button" class="btn sekundaer block" data-an="werkora">An Werkora übergeben</button>`);
  }
  if (!istRechnung && lexware.verfuegbar) {
    zeilen.push(p.lexware?.angebotId
      ? `<button type="button" class="btn sekundaer block" data-an="lex-angebot">✓ Entwurf in Lexware · erneut anlegen</button>`
      : `<button type="button" class="btn sekundaer block" data-an="lex-angebot">Als Angebotsentwurf an Lexware</button>`);
  }
  if (istRechnung && lexware.verfuegbar) {
    zeilen.push(dok.lexwareId
      ? `<p class="zahl-status ok"><span>✓ In Lexware gebucht</span><b>${esc(formatDatum(dok.lexwareAm || ''))}</b></p>`
      : `<button type="button" class="btn sekundaer block" data-an="lex-beleg">In Lexware buchen (mit PDF)</button>`);
  }
  if (!zeilen.length) return '';
  const hinweis = istRechnung
    ? 'Die Rechnung kommt mit ihrer Nummer und dem PDF als Beleg in die Lexware-Buchhaltung – Lexware vergibt keine zweite Nummer.'
    : 'Werkora: Kunde und Angebot erscheinen dort unter Kunden bzw. Angebote. Lexware: Das Angebot wird nur als Entwurf angelegt.';
  return `<div class="label">Übertragen</div><div class="stack">${zeilen.join('')}</div><p class="mute klein">${hinweis}</p>`;
}

// Kunde in Werkora finden (verknüpft oder gleicher Name) oder anlegen.
async function werkoraKundeFuer(kunde) {
  if (kunde.werkoraId && await werkora.lies('kunden', kunde.werkoraId)) return kunde.werkoraId;
  const name = kundenName(kunde).trim().toLowerCase();
  const vorhanden = (await werkora.kunden()).find((w) => String(w.firma || '').trim().toLowerCase() === name);
  const id = vorhanden?.id || werkora.neueId();
  if (!vorhanden) await werkora.schreibe('kunden', { id, ...werkoraKunde(kunde) }, nutzer.uid);
  await store.put('kunden', { ...kunde, werkoraId: id });
  return id;
}

// Kunde in Lexware finden (verknüpft oder gleicher Name) oder anlegen.
async function lexwareKontaktFuer(kunde) {
  if (kunde.lexwareId) return kunde.lexwareId;
  const name = lexwareSuchname(kunde);
  const treffer = name.length >= 3 ? (await lexware.sucheKontakte(name)).find((c) => lexwareKontaktPasst(c, kunde)) : null;
  const id = treffer?.id || await lexware.legeKontaktAn(lexwareKontakt(kunde));
  await store.put('kunden', { ...kunde, lexwareId: id });
  return id;
}

function bindeAnbindung(s, holeP, holeDok, art, kunde, pdf) {
  s.querySelectorAll('[data-an]').forEach((btn) => btn.addEventListener('click', async () => {
    if (!kunde) { toast('Bitte zuerst einen Kunden auswählen.', 'fehler'); return; }
    let p = holeP();
    const dok = holeDok();
    const was = btn.dataset.an;
    const text = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Wird übertragen …';
    try {
      const k = await store.get('kunden', kunde.id) || kunde;
      if (was === 'werkora') {
        const kundeId = await werkoraKundeFuer(k);
        const id = p.werkora?.angebotId || werkora.neueId();
        const alt = p.werkora?.angebotId ? await werkora.lies('angebote', id) : null;
        await werkora.schreibe('angebote', werkoraAngebot(p, betrieb, { id, kundeId, alt: alt || {} }), nutzer.uid);
        const neu = await speichereProjekt({ ...p, werkora: { angebotId: id, am: new Date().toISOString() } });
        toast(alt ? 'Angebot in Werkora aktualisiert' : 'Kunde und Angebot an Werkora übergeben', 'ok');
        dokumentSheet(neu, 'angebot');
      } else if (was === 'lex-angebot') {
        if (p.lexware?.angebotId && !(await bestaetigen('In Lexware gibt es schon einen Entwurf zu diesem Angebot. Noch einen anlegen?', { ja: 'Neuen Entwurf anlegen', gefahr: false }))) { dokumentSheet(p, 'angebot'); return; }
        const contactId = await lexwareKontaktFuer(k);
        const id = await lexware.angebotsentwurf(lexwareAngebot(p, betrieb, contactId));
        const neu = await speichereProjekt({ ...p, lexware: { angebotId: id, am: new Date().toISOString() } });
        toast('Angebotsentwurf in Lexware angelegt (Angebote → Entwürfe)', 'ok');
        dokumentSheet(neu, 'angebot');
      } else if (was === 'lex-beleg') {
        const contactId = await lexwareKontaktFuer(k);
        const voucher = lexwareBeleg(dok, contactId);
        const datei = await pdf().catch(() => null);
        p = holeP(); // pdf() kann Schlusstext/Anhänge am Beleg gespeichert haben
        const { voucherId, dateiFehler } = await lexware.bucheRechnung(voucher, datei);
        const neu = await speichereProjekt(mitBelegFeldern(p, dok.nummer, { lexwareId: voucherId, lexwareAm: heuteIso() }));
        toast(dateiFehler ? `In Lexware gebucht, aber ohne PDF: ${dateiFehler}` : 'Rechnung in Lexware gebucht', dateiFehler ? 'fehler' : 'ok');
        dokumentSheet(neu, art, belegAus(neu, dok.nummer) || alleRechnungsbelege([neu]).find((x) => x.beleg.nummer === dok.nummer)?.beleg);
      }
    } catch (err) {
      toast(err.message || 'Übertragung fehlgeschlagen', 'fehler');
      btn.disabled = false;
      btn.textContent = text;
    }
  }));
}

// ---------------------------------------------------------------------------
// Angebot per Link
// ---------------------------------------------------------------------------
function linkBlock(p) {
  if (!links.verfuegbar) return '';
  const l = p.angebotLink;
  const aktiv = l?.status === 'offen' && l.ablaufAm > new Date().toISOString();
  if (aktiv) {
    const veraltet = l.kennung && l.kennung !== positionenKennung(p.ergebnis?.positionen || []);
    return `
      <div class="link-block">
        <div class="zahl-status"><span>🔗 Online-Link aktiv · wartet auf Antwort</span><b>bis ${esc(formatDatum(l.ablaufAm.slice(0, 10)))}</b></div>
        ${veraltet ? '<p class="warn-text">⚠ Die Positionen wurden seit dem Link geändert – der Kunde sieht noch den alten Stand. „Neu erstellen“ erzeugt einen neuen Link.</p>' : ''}
        <div class="reihe">
          <button type="button" class="btn sekundaer" data-link="senden">Link senden</button>
          <button type="button" class="btn sekundaer" data-link="kopieren">Kopieren</button>
        </div>
        <div class="reihe">
          ${veraltet ? '<button type="button" class="btn sekundaer" data-link="neu">Neu erstellen</button>' : ''}
          <button type="button" class="btn sekundaer" data-link="weg">Link zurückziehen</button>
        </div>
      </div>`;
  }
  return `
    <div class="link-block">
      ${l?.status === 'abgelehnt' ? `<div class="zahl-status warn"><span>Online abgelehnt${l.name ? ` von ${esc(l.name)}` : ''}</span><b>${esc(formatDatum((l.antwortAm || '').slice(0, 10)))}</b></div>${l.grund ? `<p class="mute">„${esc(l.grund)}“</p>` : ''}` : ''}
      <button type="button" class="btn block" data-link="neu">🔗 Zum Online-Annehmen senden</button>
      <p class="mute klein">Der Kunde öffnet das Angebot ohne Anmeldung, lädt das PDF und unterschreibt auf dem Handy. Der Link gilt 30 Tage; die Antwort erscheint hier automatisch.</p>
    </div>`;
}

function linkNachricht(p, url) {
  return `Guten Tag,\n\nhier können Sie unser Angebot ${p.angebot.nummer} ansehen, als PDF speichern und direkt online annehmen:\n${url}\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}\n${betrieb.firmenname}${betrieb.telefon ? `\n${betrieb.telefon}` : ''}`;
}

async function sendeLink(p, art) {
  const url = links.url(p.angebotLink.token);
  const text = linkNachricht(p, url);
  try {
    if (art === 'senden' && navigator.share) {
      try { await navigator.share({ title: `Angebot ${p.angebot.nummer}`, text }); return; } catch (err) { if (err?.name === 'AbortError') return; }
    }
    await navigator.clipboard.writeText(art === 'kopieren' ? url : text);
    toast(art === 'kopieren' ? 'Link kopiert' : 'Nachricht mit Link kopiert – z. B. in WhatsApp oder eine E-Mail einfügen', 'ok');
  } catch (err) {
    if (err?.name !== 'AbortError') toast(`Kopieren nicht möglich. Link: ${url}`, 'fehler');
  }
}

function bindeLinkBlock(s, holeP, kunde, detailgrad, texteVorbereiten) {
  s.querySelectorAll('[data-link]').forEach((btn) => btn.addEventListener('click', async () => {
    const art = btn.dataset.link;
    btn.disabled = true;
    try {
      let p = holeP();
      if (art === 'neu') {
        if (!kunde) throw new Error('Bitte zuerst einen Kunden auswählen.');
        const t = await texteVorbereiten();
        p = holeP();
        if (p.angebotLink?.status === 'offen') await links.loesche(p.angebotLink.token);
        const token = links.neuerToken();
        // Kunde sieht denselben Schlusstext und dieselben Anhänge wie im PDF
        const texte = await aktuelleRechtstexte();
        const linkBetrieb = { ...betrieb, angebotSchlusstext: t.schlusstext ?? schlusstextFuerBeleg(betrieb, 'angebot', p.angebot), agbText: texte.agb.text, widerrufText: texte.widerruf.text };
        const inhalt = { ...linkInhalt(p, linkBetrieb, kunde, { detailgrad: detailgrad() }), anhaenge: t.wahl?.anhaenge || anhangVorschlag({ betrieb, kunde, typ: 'angebot', beleg: p.angebot }) };
        if (!inhalt.anhaenge.agb) delete inhalt.betrieb.agbText;
        if (!inhalt.anhaenge.widerruf) delete inhalt.betrieb.widerrufText;
        await links.erstelle(token, nutzer.uid, { ...inhalt, meldeUrl: await pushMeldeUrl() });
        const neu = await speichereProjekt({
          ...p,
          status: ['kalkuliert', 'entwurf', 'fragen'].includes(p.status) ? 'versendet' : p.status,
          angebot: { ...p.angebot, versendetAm: p.angebot.versendetAm || heuteIso() },
          angebotLink: { token, status: 'offen', erstelltAm: new Date().toISOString(), ablaufAm: inhalt.ablaufAm, kennung: positionenKennung(p.ergebnis?.positionen || []) },
        });
        dokumentSheet(neu, 'angebot');
        toast('Link erstellt – jetzt „Link senden“ tippen', 'ok');
      } else if (art === 'weg') {
        if (!(await bestaetigen('Link zurückziehen? Der Kunde kann das Angebot dann nicht mehr öffnen.', { ja: 'Zurückziehen' }))) { dokumentSheet(p, 'angebot'); return; }
        await links.loesche(p.angebotLink.token);
        const neu = await speichereProjekt({ ...p, angebotLink: null });
        toast('Link zurückgezogen', 'ok');
        dokumentSheet(neu, 'angebot');
      } else {
        await sendeLink(p, art);
      }
    } catch (err) {
      toast(err.message || 'Link fehlgeschlagen', 'fehler');
    } finally { btn.disabled = false; }
  }));
}

// Antworten aus offenen Links abholen (Übersicht und Projekt), höchstens
// alle 30 Sekunden je Link.
const linkGeprueft = new Map();
let linkPruefungLaeuft = false;
async function synchronisiereLinks(projekte) {
  if (!links.verfuegbar || linkPruefungLaeuft) return;
  const jetzt = Date.now();
  const offen = projekte.filter((p) => p.angebotLink?.status === 'offen' && !(jetzt - (linkGeprueft.get(p.angebotLink.token) || 0) < 30000));
  if (!offen.length) return;
  linkPruefungLaeuft = true;
  const vorher = plattform.pfad();
  let geaendert = 0;
  try {
    for (const p of offen) {
      linkGeprueft.set(p.angebotLink.token, jetzt);
      const link = await links.lies(p.angebotLink.token).catch(() => null);
      const neu = linkAntwortUebernehmen(p, link);
      if (!neu) continue;
      await speichereProjekt(neu);
      geaendert++;
      if (neu.angebotLink.status === 'angenommen') toast(`✍ ${neu.angebot.unterschrift?.name || 'Der Kunde'} hat Angebot ${neu.angebot.nummer} online angenommen!`, 'ok');
      else toast(`Angebot ${neu.angebot.nummer} wurde online abgelehnt.`);
    }
  } finally { linkPruefungLaeuft = false; }
  if (geaendert && plattform.pfad() === vorher && !document.getElementById('sheet-bg')) route();
}

// ---------------------------------------------------------------------------
// Unterschrift auf dem Bildschirm
// ---------------------------------------------------------------------------
function personName(k) {
  if (!k) return '';
  return [k.vorname, k.nachname].filter(Boolean).join(' ') || (k.firma ? '' : kundenName(k));
}


/**
 * Bedarfs-/Alternativpositionen wählen lassen; Promise mit den gewählten IDs
 * ([] ohne Auswahl), null bei Abbruch.
 */
function variantenWahl(p, { titel, knopf, wahl = p.angebot?.wahl || [] }) {
  const positionen = p.ergebnis?.positionen || [];
  if (!variantenPositionen(positionen).length) return Promise.resolve([]);
  return new Promise((fertig) => {
    let ergebnis = null;
    const s = sheet(`
      <h3>${esc(titel)}</h3>
      <p class="mute" style="margin-top:-8px">Welche Bedarfs- und Alternativpositionen sind beauftragt? Nicht gewählte werden aus der Kalkulation genommen und nicht berechnet.</p>
      <form id="vw">${wahlHtml(positionen, wahl)}
        <button class="btn block" type="submit" style="margin-top:12px">${esc(knopf)}</button>
      </form>`);
    s.querySelector('#vw').addEventListener('submit', (e) => {
      e.preventDefault();
      ergebnis = wahlAusFormular(e.target);
      schliesseSheet();
    });
    // Sheet geschlossen (Auswahl oder Abbruch): auf das Verschwinden achten
    const beob = new MutationObserver(() => {
      if (document.body.contains(s)) return;
      beob.disconnect();
      fertig(ergebnis);
    });
    beob.observe(document.body, { childList: true, subtree: true });
  });
}

async function auftragUnterschreiben(p, { danach } = {}) {
  if (!p.angebot) return;
  const kunde = await store.get('kunden', p.kundeId);
  const spaet = ['berechnet', 'bezahlt'].includes(p.status);
  const wahl = spaet ? [] : await variantenWahl(p, { titel: 'Auftrag erteilen', knopf: 'Weiter zur Unterschrift' });
  if (!wahl) return;
  const angeboten = JSON.parse(JSON.stringify(p.ergebnis?.positionen || []));
  const mitAngebot = { ...p, angebot: { ...p.angebot, positionen: angeboten } };
  const u = await unterschreibenLassen({
    titel: 'Auftrag erteilen',
    text: auftragsText(mitAngebot, betrieb, wahl),
    name: personName(kunde), ort: p.ort || kunde?.ort || '',
  });
  if (!u) return;
  const gewaehlt = spaet ? mitAngebot : variantenWahlUebernehmen(mitAngebot, wahl);
  const neu = await speichereProjekt({
    ...gewaehlt,
    angebot: { ...gewaehlt.angebot, unterschrift: u, positionen: angeboten },
    status: spaet ? p.status : 'angenommen',
  });
  toast('Auftrag unterschrieben – Glückwunsch!', 'ok');
  if (danach) danach(neu); else route();
}

function nachfassLink(p, kunde) {
  if (!kunde?.email) return `tel:${kunde?.telefon || ''}`;
  const text = `${briefAnredeText(kunde)}\n\nich wollte kurz nachfragen, ob Sie unser Angebot ${p.angebot.nummer} vom ${formatDatum(p.angebot.datum)} erhalten haben und ob noch Fragen offen sind. Gerne bespreche ich es auch telefonisch mit Ihnen.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}\n${betrieb.telefon || ''}`;
  return `mailto:${encodeURIComponent(kunde.email)}?subject=${encodeURIComponent(`Unser Angebot ${p.angebot.nummer}`)}&body=${encodeURIComponent(text)}`;
}

const briefAnredeText = (k) => (k?.anrede === 'Herr' && k.nachname ? `Sehr geehrter Herr ${k.nachname},` : k?.anrede === 'Frau' && k.nachname ? `Sehr geehrte Frau ${k.nachname},` : 'Guten Tag,');

// ---------------------------------------------------------------------------
// Baustelle: Bautagebuch, Mängelliste, Checkliste
// ---------------------------------------------------------------------------
function baustelleAbschnitt(p) {
  if (!p.angebot) return '';
  const tb = (p.tagebuch || []).length;
  const offen = offeneMaengel(p).length;
  const ueber = offeneMaengel(p).filter((m) => m.frist && m.frist < heuteIso()).length;
  const cl = checklisteStand(p, betrieb);
  const bz = p.bauzeitenplan?.vorgaenge?.length ? p.bauzeitenplan : null;
  let bzText = 'Ablauf der Gewerke als Balkenplan, PDF für den Kunden';
  if (bz) {
    try {
      const b = bzBerechne(bz, { frei: bzFrei(bz.start, betrieb.bundesland) });
      bzText = `${bz.vorgaenge.length} Vorgänge · ${formatDatum(b.start)} – ${formatDatum(b.ende)} · ${bzFortschritt(bz)} % erledigt`;
    } catch (err) { bzText = err.message; }
  }
  return `
    <h2 class="h2">Baustelle</h2>
    <div class="karte">
      <a class="zeile" href="#/p/${encodeURIComponent(p.id)}/bauzeiten" id="bauzeiten"><span class="aufgabe-icon" aria-hidden="true">📊</span><span class="zeile-main"><span class="zeile-titel">Bauzeitenplan</span><span class="zeile-sub">${esc(bzText)}</span></span><span class="pfeil">›</span></a>
      <button type="button" class="zeile" id="tagebuch"><span class="aufgabe-icon" aria-hidden="true">📔</span><span class="zeile-main"><span class="zeile-titel">Bautagebuch</span><span class="zeile-sub">${tb ? `${tb} Eintr${tb === 1 ? 'ag' : 'äge'} · zuletzt ${esc(formatDatum(p.tagebuch.at(-1).datum))}` : 'Noch keine Einträge – KI formuliert aus Stichworten'}</span></span><span class="pfeil">›</span></button>
      <button type="button" class="zeile" id="maengel"><span class="aufgabe-icon" aria-hidden="true">⚠</span><span class="zeile-main"><span class="zeile-titel">Mängelliste</span><span class="zeile-sub">${(p.maengel || []).length ? `${offen} offen${ueber ? ` · ${ueber} über der Frist` : ''} · ${(p.maengel || []).length - offen} erledigt` : 'Keine Mängel erfasst'}</span></span><span class="pfeil">›</span></button>
      <button type="button" class="zeile" id="checkliste"><span class="aufgabe-icon" aria-hidden="true">✅</span><span class="zeile-main"><span class="zeile-titel">Baustellenende-Checkliste</span><span class="zeile-sub">${cl.erledigt} von ${cl.gesamt} erledigt</span></span><span class="pfeil">›</span></button>
    </div>`;
}

// ---------------------------------------------------------------------------
// Bauzeitenplan (Logik in bauzeitenplan.js)
// ---------------------------------------------------------------------------
const BZ_GEWERKE = ['Elektro', 'Sanitär', 'Heizung', 'Trockenbau', 'Putz', 'Estrich', 'Fliesen', 'Maler', 'Tischler', 'Dachdecker', 'Gerüstbau', 'Abbruch', 'Netzbetreiber'];
const WT_KURZ = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

async function renderBauzeiten(id) {
  let p = await ladeProjekt(id);
  const kunde = p.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
  let ma = [];
  try { ma = await tafel.mitarbeiter(); } catch { /* ohne Namen */ }
  const maName = (mid) => ma.find((m) => m.id === mid)?.name || 'Mitarbeiter';
  const plan = () => bauzeitenplan(p.bauzeitenplan || {}, { start: naechsterArbeitstag(heuteIso()) });
  const frei = () => bzFrei(plan().start, betrieb.bundesland);
  let kette = Promise.resolve();
  const speichere = (neuerPlan, { neuZeichnen = true } = {}) => {
    kette = kette.then(async () => {
      p = await speichereProjekt({ ...p, bauzeitenplan: { ...bauzeitenplan(neuerPlan), stand: new Date().toISOString() } });
      // Diese Seite zeichnet sich selbst neu; kein Neuaufbau beim Schließen eines Sheets
      ansichtVeraltet = false;
      if (neuZeichnen) zeichne();
    }).catch((err) => { if (err.code !== 'konflikt') toast(err.message, 'fehler'); });
    return kette;
  };

  const zeichne = () => {
    const pl = plan();
    const kopf = `<a href="#/p/${encodeURIComponent(p.id)}" class="mute klein">‹ ${esc(anzeigeTitel(p))}</a>
      <h1 class="h1 h1-detail">Bauzeitenplan</h1>`;
    if (!pl.vorgaenge.length) {
      view.innerHTML = `${kopf}
        <p class="mute">Lege fest, welche Gewerke wann arbeiten und was worauf wartet. Wochenenden und Feiertage (${esc(BUNDESLAENDER.find(([k]) => k === (betrieb.bundesland || 'NW'))?.[1] || 'NRW')}) rechnet die App heraus. Verschiebt sich ein Vorgang, rutschen alle Nachfolger mit.</p>
        <label class="feld"><span>Baubeginn</span><input type="date" id="bz-start" value="${esc(pl.start)}"></label>
        <div class="label"><span>Mit einer Vorlage beginnen</span></div>
        <div class="karte">${Object.entries(BZ_VORLAGEN).map(([k, v]) => `<button type="button" class="zeile" data-vorlage="${esc(k)}"><span class="zeile-main"><span class="zeile-titel">${esc(v.name)}</span><span class="zeile-sub">${v.vorgaenge.length} Vorgänge: ${esc(v.vorgaenge.slice(0, 3).map((x) => x[0]).join(', '))} …</span></span><span class="pfeil">›</span></button>`).join('')}</div>
        <button type="button" class="btn sekundaer block" id="bz-leer" style="margin-top:12px">＋ Leer beginnen (ersten Vorgang anlegen)</button>`;
      const start = () => view.querySelector('#bz-start').value || pl.start;
      view.querySelectorAll('[data-vorlage]').forEach((b) => b.addEventListener('click', () => speichere({ start: start(), vorgaenge: bzAusVorlage(b.dataset.vorlage, uid) })));
      view.querySelector('#bz-leer').addEventListener('click', () => { p = { ...p, bauzeitenplan: { ...pl, start: start() } }; vorgangSheet(null); });
      return;
    }
    let b;
    try { b = bzBerechne(pl, { frei: frei() }); } catch (err) {
      view.innerHTML = `${kopf}<p class="hinweis-band">${esc(err.message)} Bitte bei einem der Vorgänge „Beginnt nach“ ändern.</p><div class="karte">${pl.vorgaenge.map((v) => `<button type="button" class="zeile" data-bz="${esc(v.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(v.name)}</span></span><span class="pfeil">›</span></button>`).join('')}</div>`;
      view.querySelectorAll('[data-bz]').forEach((x) => x.addEventListener('click', () => vorgangSheet(pl.vorgaenge.find((v) => v.id === x.dataset.bz))));
      return;
    }
    const heute = heuteIso();
    const achse = bzZeitachse(b.start, b.ende);
    const fr = frei();
    const breite = achse.tage.length > 120 ? 10 : achse.tage.length > 63 ? 14 : 22;
    const spalte = (iso) => achse.tage.indexOf(iso) + 2;
    const zeilen = [...b.vorgaenge].sort((x, y) => x.von.localeCompare(y.von) || x.bis.localeCompare(y.bis) || x.name.localeCompare(y.name));
    const freiSpalten = achse.tage.map((t, i) => (fr.has(t) && i % 7 < 5 ? `<div class="bz-frei" style="grid-column:${i + 2}" title="Feiertag"></div>` : '')).join('');
    const heuteSpalte = achse.tage.includes(heute) ? `<div class="bz-heute" style="grid-column:${spalte(heute)}"></div>` : '';
    const laufend = bzHeute(b, heute);
    view.innerHTML = `${kopf}
      <div class="kacheln bz-kacheln">
        <div class="kachel"><span class="kachel-titel">Beginn</span><b>${esc(formatDatum(b.start))}</b><span class="kachel-sub">KW ${bzKw(b.start)}</span></div>
        <div class="kachel"><span class="kachel-titel">Fertig</span><b>${esc(formatDatum(b.ende))}</b><span class="kachel-sub">KW ${bzKw(b.ende)}</span></div>
        <div class="kachel"><span class="kachel-titel">Dauer</span><b>${b.arbeitstage} AT</b><span class="kachel-sub">Arbeitstage</span></div>
        <div class="kachel"><span class="kachel-titel">Erledigt</span><b>${bzFortschritt(pl)} %</b><span class="kachel-sub">${laufend.length ? `heute: ${esc(laufend.map((v) => v.name).join(', ').slice(0, 60))}` : 'nach Arbeitstagen'}</span></div>
      </div>
      <div class="bz-gantt" style="--bz-tag:${breite}px;--bz-tage:${achse.tage.length}">
        <div class="bz-zeile bz-kopf"><div class="bz-name">Vorgang</div>${achse.wochen.map((w, i) => `<div class="bz-woche" style="grid-column:${i * 7 + 2} / span 7">KW ${bzKw(w)}${breite >= 14 ? ` · ${esc(formatDatum(w).slice(0, 6))}` : ''}</div>`).join('')}</div>
        ${breite >= 14 ? `<div class="bz-zeile bz-kopf bz-tage"><div class="bz-name"></div>${achse.tage.map((t, i) => `<div class="bz-tag ${i % 7 >= 5 || fr.has(t) ? 'we' : ''} ${t === heute ? 'heute' : ''}" style="grid-column:${i + 2}">${breite >= 22 ? WT_KURZ[i % 7].slice(0, 1) : ''}${Number(t.slice(8))}</div>`).join('')}</div>` : ''}
        ${zeilen.map((v) => `
          <div class="bz-zeile" data-bz="${esc(v.id)}">
            <button type="button" class="bz-name" data-bz-name="${esc(v.id)}"><span class="bz-titel">${v.erledigt ? '✓ ' : ''}${esc(v.name)}</span><span class="bz-sub">${esc([v.gewerk, v.eigen ? '' : 'fremd', `${formatDatum(v.von).slice(0, 6)}–${formatDatum(v.bis).slice(0, 6)}`, `${v.dauer} AT`].filter(Boolean).join(' · '))}</span></button>
            <div class="bz-raster"></div>${freiSpalten}${heuteSpalte}
            <button type="button" class="bz-balken ${v.eigen ? 'eigen' : 'fremd'} ${v.kritisch ? 'kritisch' : ''} ${v.erledigt ? 'erledigt' : ''}" style="grid-column:${spalte(v.von)} / ${spalte(v.bis) + 1}" data-bz-balken="${esc(v.id)}" title="${esc(`${v.name}: ${formatDatum(v.von)} – ${formatDatum(v.bis)}${v.kritisch ? ' (kritisch)' : ` (${v.spielraum} AT Spielraum)`}`)}">${breite * (spalte(v.bis) - spalte(v.von) + 1) > 70 ? esc((v.mitarbeiterIds || []).map(maName).map((n) => n.split(' ')[0]).join(', ') || v.gewerk) : ''}</button>
          </div>`).join('')}
      </div>
      <p class="mute klein bz-legende"><span class="bz-punkt eigen"></span> eigene Leistung <span class="bz-punkt fremd"></span> anderes Gewerk <span class="bz-punkt kritisch"></span> kritisch (verschiebt das Ende) <span class="bz-punkt frei"></span> Wochenende/Feiertag · AT = Arbeitstage</p>
      <div class="chip-reihe">
        <button type="button" class="chip" id="bz-neu">＋ Vorgang</button>
        <button type="button" class="chip" id="bz-pdf">📄 PDF für den Kunden</button>
        <button type="button" class="chip" id="bz-tafel">🗓 In die ${esc(tafel.name)}</button>
        <label class="chip grau">Baubeginn <input type="date" id="bz-start" value="${esc(pl.start)}" style="border:0;background:none;font:inherit;color:inherit"></label>
        <button type="button" class="chip grau" id="bz-weg">Plan löschen</button>
      </div>`;
    view.querySelectorAll('[data-bz-name],[data-bz-balken]').forEach((x) => x.addEventListener('click', () => vorgangSheet(pl.vorgaenge.find((v) => v.id === (x.dataset.bzName || x.dataset.bzBalken)))));
    view.querySelector('#bz-neu').addEventListener('click', () => vorgangSheet(null));
    view.querySelector('#bz-start').addEventListener('change', (e) => { if (e.target.value) speichere({ ...pl, start: e.target.value }); });
    view.querySelector('#bz-pdf').addEventListener('click', () => pdfSheet({
      titel: 'Bauzeitenplan', untertitel: `${formatDatum(b.start)} – ${formatDatum(b.ende)}`, kunde,
      erzeuge: async () => (await import('./pdf.js')).bauzeitenplanPdf({ projekt: p, betrieb, kunde, berechnet: b, frei: fr }),
      mail: { betreff: `Bauzeitenplan ${anzeigeTitel(p)}`, text: `${briefAnredeText(kunde)}

anbei erhalten Sie den Bauzeitenplan zu ${anzeigeTitel(p)}. Voraussichtlicher Beginn ist der ${formatDatum(b.start)}, die Fertigstellung planen wir bis ${formatDatum(b.ende)}.

Mit freundlichen Grüßen
${betrieb.inhaber || betrieb.firmenname}` },
    }));
    view.querySelector('#bz-tafel').addEventListener('click', () => inPlantafel(b));
    view.querySelector('#bz-weg').addEventListener('click', async () => {
      if (!(await bestaetigen('Den ganzen Bauzeitenplan löschen? Termine in der Plantafel bleiben bestehen.', { ja: 'Löschen' }))) return;
      kette = kette.then(async () => { const { bauzeitenplan: _weg, ...rest } = p; p = await speichereProjekt(rest); ansichtVeraltet = false; zeichne(); }).catch((err) => { if (err.code !== 'konflikt') toast(err.message, 'fehler'); });
    });
  };

  const vorgangSheet = (v) => {
    const pl = plan();
    const andere = pl.vorgaenge.filter((x) => x.id !== v?.id);
    const gewerke = [...new Set([...BZ_GEWERKE, ...pl.vorgaenge.map((x) => x.gewerk).filter(Boolean)])];
    const s = sheet(`
      <h3>${v ? 'Vorgang bearbeiten' : 'Neuer Vorgang'}</h3>
      <form id="bzf">
        <label class="feld"><span>Was?</span><input name="name" value="${esc(v?.name || '')}" placeholder="z. B. Rohinstallation, Estrich, Fliesen" required></label>
        <div class="reihe">
          <label class="feld"><span>Gewerk</span><input name="gewerk" value="${esc(v?.gewerk ?? 'Elektro')}" list="bz-gewerke"></label>
          <label class="feld"><span>Dauer (Arbeitstage)</span><input name="dauer" type="number" min="1" max="250" value="${esc(String(v?.dauer || 1))}" required></label>
        </div>
        <datalist id="bz-gewerke">${gewerke.map((g) => `<option value="${esc(g)}">`).join('')}</datalist>
        <label class="check"><input type="checkbox" name="eigen" ${v?.eigen === false ? '' : 'checked'}> <span>Machen wir selbst (sonst: anderes Gewerk)</span></label>
        ${andere.length ? `<div class="label"><span>Beginnt nach</span></div><div class="karte bz-nach">${andere.map((x) => `<label class="check zeile"><input type="checkbox" name="nach" value="${esc(x.id)}" ${(v?.nach || []).includes(x.id) ? 'checked' : ''}> <span>${esc(x.name)}${x.gewerk ? ` <small class="mute">${esc(x.gewerk)}</small>` : ''}</span></label>`).join('')}</div>` : ''}
        <div class="reihe">
          <label class="feld"><span>Puffer danach (Arbeitstage, z. B. Trocknung)</span><input name="puffer" type="number" min="0" max="60" value="${esc(String(v?.puffer || 0))}"></label>
          <label class="feld"><span>Frühestens am</span><input name="fest" type="date" value="${esc(v?.fest || '')}"></label>
        </div>
        ${ma.length ? `<div class="label"><span>Mitarbeiter (für die ${esc(tafel.name)})</span></div><div class="chips-wrap">${ma.filter((m) => !m.ausgeschieden || (v?.mitarbeiterIds || []).includes(m.id)).map((m) => `<label class="chip-check"><input type="checkbox" name="ma" value="${esc(m.id)}" ${(v?.mitarbeiterIds || []).includes(m.id) ? 'checked' : ''}><span>${esc(m.name)}</span></label>`).join('')}</div>` : ''}
        <label class="feld" style="margin-top:10px"><span>Notiz (nur intern)</span><input name="notiz" value="${esc(v?.notiz || '')}"></label>
        ${v ? `<label class="check"><input type="checkbox" name="erledigt" ${v.erledigt ? 'checked' : ''}> <span>Erledigt</span></label>` : ''}
        <button class="btn block" type="submit">Speichern</button>
        ${v ? `<div class="reihe" style="margin-top:10px"><button type="button" class="btn sekundaer" data-schieb="-1">◀ 1 Tag früher</button><button type="button" class="btn sekundaer" data-schieb="1">1 Tag später ▶</button></div>
        <button type="button" class="btn gefahr block" id="bz-del" style="margin-top:10px">Vorgang löschen</button>` : ''}
      </form>`);
    s.querySelector('#bzf').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      try {
        const neu = bzVorgang({
          ...(v || {}), id: v?.id || uid(), name: f.name.value, gewerk: f.gewerk.value, dauer: f.dauer.value, eigen: f.eigen.checked,
          nach: [...f.querySelectorAll('input[name="nach"]:checked')].map((x) => x.value), puffer: f.puffer.value, fest: f.fest.value,
          mitarbeiterIds: [...f.querySelectorAll('input[name="ma"]:checked')].map((x) => x.value), notiz: f.notiz.value, erledigt: f.erledigt?.checked || false,
        });
        const vorgaenge = v ? pl.vorgaenge.map((x) => (x.id === v.id ? neu : x)) : [...pl.vorgaenge, neu];
        bzBerechne({ ...pl, vorgaenge }, { frei: frei() }); // Kreis? dann Fehler anzeigen, nicht speichern
        schliesseSheet();
        speichere({ ...pl, vorgaenge });
      } catch (err) { toast(err.message, 'fehler'); }
    });
    s.querySelectorAll('[data-schieb]').forEach((x) => x.addEventListener('click', () => {
      schliesseSheet();
      speichere(bzVerschiebe(pl, v.id, Number(x.dataset.schieb), { frei: frei() }));
    }));
    s.querySelector('#bz-del')?.addEventListener('click', async () => {
      if (!(await bestaetigen(`„${v.name}“ löschen?`, { ja: 'Löschen' }))) { zeichne(); return; }
      if (v.tafelTerminId && tafel.eigen) await tafel.loesche(v.tafelTerminId).catch(() => {});
      speichere({ ...pl, vorgaenge: pl.vorgaenge.filter((x) => x.id !== v.id).map((x) => ({ ...x, nach: x.nach.filter((n) => n !== v.id) })) });
    });
  };

  /** Eigene Vorgänge mit Mitarbeitern als Termine in die Plantafel (und ins Projekt). */
  const inPlantafel = async (b) => {
    const offen = b.vorgaenge.filter((v) => v.eigen && !v.erledigt && (v.mitarbeiterIds || []).length);
    if (!offen.length) { toast('Keine offenen eigenen Vorgänge mit Mitarbeitern. Im Vorgang Mitarbeiter auswählen.', 'fehler'); return; }
    if (!(await bestaetigen(`${offen.length} Vorgang${offen.length === 1 ? '' : 'e'} in die ${tafel.name} eintragen bzw. dort aktualisieren?`, { ja: 'Eintragen', gefahr: false }))) { zeichne(); return; }
    try {
      const pl = plan();
      let termine = [...(p.termine || [])];
      const ids = {};
      let geaendert = 0;
      for (const v of offen) {
        const daten = bzTafelDaten(v, { titel: anzeigeTitel(p), ort: p.ort || '' });
        const tid = v.tafelTerminId || tafel.neueId();
        const alt = v.tafelTerminId ? await tafel.lies(v.tafelTerminId).catch(() => null) : null;
        const t = tafel.eigen
          ? tafelTermin({ ...daten, id: tid, kundeId: p.kundeId || '', kiProjektId: p.id })
          : werkoraTermin({ ...daten, id: tid, kundeId: kunde?.werkoraId || '', projektId: '' });
        const gleich = alt && String(alt.start).slice(0, 10) === daten.datum && (alt.ende || '') === daten.bisDatum && JSON.stringify([...(alt.mitarbeiterIds || [])].sort()) === JSON.stringify([...daten.mitarbeiterIds].sort());
        if (!gleich) {
          await tafel.schreibe(alt ? { ...alt, ...t, erstelltAm: alt.erstelltAm || t.erstelltAm } : t);
          meldeEinplanung(daten.mitarbeiterIds, { datum: daten.datum, von: daten.uhrzeit, titel: daten.titel, ort: daten.ort });
          geaendert += 1;
        }
        ids[v.id] = tid;
        const ref = tafel.eigen ? 'tafelTerminId' : 'werkoraTerminId';
        const pt = termin({ id: termine.find((x) => x[ref] === tid)?.id || uid(), datum: v.von, von: daten.uhrzeit, titel: v.name, notiz: v.bis > v.von ? `bis ${formatDatum(v.bis)} (Bauzeitenplan)` : 'Bauzeitenplan' });
        termine = [...termine.filter((x) => x[ref] !== tid), { ...pt, [ref]: tid }];
      }
      p = { ...p, termine };
      await speichere({ ...pl, vorgaenge: pl.vorgaenge.map((v) => (ids[v.id] ? { ...v, tafelTerminId: ids[v.id] } : v)) });
      toast(geaendert ? `${geaendert} Termin${geaendert === 1 ? '' : 'e'} in der ${tafel.name} eingetragen` : `${tafel.name} ist schon aktuell`, 'ok');
    } catch (err) { toast(err.message, 'fehler'); }
  };

  zeichne();
}

const sheetZuRoute = (s) => { const zu = s.closest('.sheet-bg'); zu.addEventListener('click', (e) => { if (e.target === zu) route(); }); };

async function tagebuchSheet(p) {
  const liste = [...(p.tagebuch || [])].reverse();
  const s = sheet(`
    <h3>Bautagebuch</h3>
    <p class="mute" style="margin-top:-8px">${esc(anzeigeTitel(p))}${p.ort ? ` · ${esc(p.ort)}` : ''}</p>
    <button type="button" class="btn block" id="tb-neu">＋ Eintrag für heute</button>
    ${liste.length ? `<div class="karte" style="margin-top:12px">${liste.map((e) => `
      <button type="button" class="zeile" data-tb="${esc(e.id)}"><span class="zeile-main">
        <span class="zeile-titel">${esc(kurzDatum(e.datum))}${e.wetter ? ` · ${esc(e.wetter)}` : ''}${e.temperatur !== null && e.temperatur !== undefined ? ` ${esc(String(e.temperatur))} °C` : ''}</span>
        <span class="zeile-sub tb-text">${esc(e.arbeiten)}</span>
        ${e.anwesend ? `<span class="zeile-sub">👷 ${esc(e.anwesend)}</span>` : ''}
      </span><span class="pfeil">›</span></button>`).join('')}</div>
      <button type="button" class="btn sekundaer block" id="tb-pdf" style="margin-top:12px">📄 Bautagebuch als PDF</button>` : '<p class="mute" style="margin-top:12px">Halte jeden Tag fest, wer da war und was gemacht wurde – Stichworte reichen, die KI macht daraus einen sauberen Text.</p>'}`);
  s.querySelector('#tb-neu').addEventListener('click', () => {
    const heute = (p.tagebuch || []).find((e) => e.datum === heuteIso());
    tagebuchFormular(p, heute || null);
  });
  s.querySelectorAll('[data-tb]').forEach((b) => b.addEventListener('click', () => tagebuchFormular(p, p.tagebuch.find((e) => e.id === b.dataset.tb))));
  s.querySelector('#tb-pdf')?.addEventListener('click', async () => {
    const kunde = await store.get('kunden', p.kundeId);
    pdfSheet({
      titel: 'Bautagebuch', untertitel: `${(p.tagebuch || []).length} Einträge`, kunde,
      erzeuge: async () => (await import('./pdf.js')).bautagebuchPdf({ projekt: p, betrieb, kunde }),
      mail: { betreff: `Bautagebuch ${anzeigeTitel(p)}`, text: `${briefAnredeText(kunde)}\n\nanbei erhalten Sie das Bautagebuch zu ${anzeigeTitel(p)}.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}` },
    });
  });
  sheetZuRoute(s);
}

function tagebuchFormular(p, e) {
  const datum = e?.datum || heuteIso();
  const s = sheet(`
    <h3>${e ? 'Eintrag bearbeiten' : 'Neuer Eintrag'}</h3>
    <form id="tbf">
      <div class="reihe">
        <label class="feld"><span>Datum</span><input type="date" name="datum" value="${esc(datum)}" required></label>
        <label class="feld"><span>Wetter</span><select name="wetter"><option value="">–</option>${WETTER.map((w) => `<option ${e?.wetter === w ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select></label>
        <label class="feld"><span>°C</span><input name="temperatur" inputmode="numeric" value="${esc(e?.temperatur ?? '')}"></label>
      </div>
      <label class="feld"><span>Anwesend</span><input name="anwesend" value="${esc(e?.anwesend ?? anwesendAusZeiten(p, datum))}" placeholder="z. B. Danny, Tom (8 Std.)"></label>
      <label class="feld"><span>Ausgeführte Arbeiten</span><textarea name="arbeiten" rows="6" placeholder="Stichworte reichen, z. B.: Schlitze Küche, 6 Dosen gesetzt, NYM gezogen">${esc(e?.arbeiten ?? stichworteAusZeiten(p, datum))}</textarea></label>
      <button type="button" class="btn sekundaer block" id="tb-ki" style="margin:-4px 0 14px">✨ Mit KI ausformulieren</button>
      <label class="feld"><span>Besonderheiten / Behinderungen (optional)</span><textarea name="besonderheiten" rows="2" placeholder="z. B. Material fehlte, Kunde nicht da, Anordnung vor Ort">${esc(e?.besonderheiten ?? '')}</textarea></label>
      <button class="btn block" type="submit">Speichern</button>
      ${e ? '<button type="button" class="btn gefahr block" id="tb-weg" style="margin-top:10px">Eintrag löschen</button>' : ''}
    </form>`);
  const form = s.querySelector('#tbf');
  form.datum.addEventListener('change', () => { if (!e && !form.anwesend.value) form.anwesend.value = anwesendAusZeiten(p, form.datum.value); });
  s.querySelector('#tb-ki').addEventListener('click', async (ev) => {
    const stichworte = form.arbeiten.value.trim();
    if (!stichworte) { toast('Bitte zuerst ein paar Stichworte eintragen.'); return; }
    const btn = ev.currentTarget;
    btn.disabled = true; btn.textContent = 'KI schreibt …';
    try {
      const r = await ki.bericht({ beschreibung: `${p.beschreibung}\n\n(Bautagebuch-Eintrag für den ${formatDatum(form.datum.value)}: nur die an diesem Tag ausgeführten Arbeiten beschreiben, kurz und sachlich.)`, positionen: p.ergebnis?.positionen || [], stichworte, gewerke: betrieb.gewerke });
      form.arbeiten.value = r.bericht;
    } catch (err) { toast(err.message, 'fehler'); } finally { btn.disabled = false; btn.textContent = '✨ Mit KI ausformulieren'; }
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const eintrag = tagebuchEintrag({ ...formularDaten(form), id: e?.id || uid() });
      const neu = await speichereProjekt(mitTagebuch(await ladeProjekt(p.id), eintrag));
      toast('Gespeichert', 'ok');
      tagebuchSheet(neu);
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#tb-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Diesen Tagebuch-Eintrag löschen?', { ja: 'Löschen' }))) return;
    const frisch = await ladeProjekt(p.id);
    tagebuchSheet(await speichereProjekt({ ...frisch, tagebuch: frisch.tagebuch.filter((x) => x.id !== e.id) }));
  });
}

async function maengelSheet(p) {
  const akte = await store.list('akte');
  const fotos = Object.fromEntries(akte.map((a) => [a.id, a]));
  const liste = [...(p.maengel || [])].sort((a, b) => (a.status === 'erledigt') - (b.status === 'erledigt') || String(a.frist || '9').localeCompare(String(b.frist || '9')));
  const heute = heuteIso();
  const s = sheet(`
    <h3>Mängelliste</h3>
    <p class="mute" style="margin-top:-8px">${offeneMaengel(p).length} offen · ${(p.maengel || []).length - offeneMaengel(p).length} erledigt</p>
    ${liste.length ? `<div class="karte">${liste.map((m) => `
      <div class="zeile mangel ${m.status === 'erledigt' ? 'erledigt' : ''}">
        <button type="button" class="haken ${m.status === 'erledigt' ? 'an' : ''}" data-m-haken="${esc(m.id)}" aria-label="${m.status === 'erledigt' ? 'Wieder öffnen' : 'Als erledigt markieren'}">${m.status === 'erledigt' ? '✓' : ''}</button>
        <span class="zeile-main"><span class="zeile-titel">${esc(m.text)}</span>
          <span class="zeile-sub">${[m.ort, m.zustaendig ? `zuständig: ${m.zustaendig}` : '', m.status === 'erledigt' ? `erledigt ${formatDatum(m.erledigtAm)}` : m.frist ? `${m.frist < heute ? '⚠ Frist war' : 'bis'} ${formatDatum(m.frist)}` : ''].filter(Boolean).map(esc).join(' · ')}</span></span>
        ${m.fotoId && fotos[m.fotoId] ? `<button type="button" class="rund klein-rund" data-m-foto-zeigen="${esc(m.fotoId)}" aria-label="Foto ansehen">🖼</button>` : `<label class="rund klein-rund" aria-label="Foto hinzufügen">📷<input type="file" accept="image/*" capture="environment" hidden data-m-foto="${esc(m.id)}"></label>`}
        <button type="button" class="rund klein-rund" data-m-weg="${esc(m.id)}" aria-label="Löschen">✕</button>
      </div>`).join('')}</div>` : ''}
    ${p.abnahme?.maengel && maengelAusAbnahme(p, () => 'x') !== p ? '<button type="button" class="btn sekundaer block" id="m-abnahme" style="margin-top:10px">Mängel aus dem Abnahmeprotokoll übernehmen</button>' : ''}
    <details class="nt-neu" ${liste.length ? '' : 'open'}>
      <summary>＋ Mangel erfassen</summary>
      <form id="mf">
        <label class="feld"><span>Mangel / Restarbeit</span><input name="text" required placeholder="z. B. Abdeckrahmen Flur fehlt"></label>
        <div class="reihe">
          <label class="feld"><span>Ort / Raum</span><input name="ort" placeholder="Flur EG"></label>
          <label class="feld"><span>Frist</span><input type="date" name="frist"></label>
        </div>
        <label class="feld"><span>Zuständig (optional)</span><input name="zustaendig" placeholder="z. B. Tom / Fliesenleger"></label>
        <button class="btn sekundaer block" type="submit">Mangel speichern</button>
      </form>
    </details>
    ${liste.length ? '<button type="button" class="btn sekundaer block" id="m-pdf" style="margin-top:12px">📄 Mängelliste als PDF</button>' : ''}`);
  const neuLaden = async (aendern) => { const frisch = await ladeProjekt(p.id); maengelSheet(await speichereProjekt(aendern(frisch))); };
  s.querySelector('#mf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const m = mangel({ ...formularDaten(e.target), id: uid() });
      await neuLaden((x) => ({ ...x, maengel: [...(x.maengel || []), m] }));
      toast('Mangel erfasst', 'ok');
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelectorAll('[data-m-haken]').forEach((b) => b.addEventListener('click', () => neuLaden((x) => ({
    ...x, maengel: x.maengel.map((m) => (m.id === b.dataset.mHaken ? { ...m, status: m.status === 'erledigt' ? 'offen' : 'erledigt', erledigtAm: m.status === 'erledigt' ? '' : heuteIso() } : m)),
  }))));
  s.querySelectorAll('[data-m-weg]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await bestaetigen('Diesen Mangel löschen?', { ja: 'Löschen' }))) { maengelSheet(p); return; }
    await neuLaden((x) => ({ ...x, maengel: x.maengel.filter((m) => m.id !== b.dataset.mWeg) }));
  }));
  s.querySelectorAll('[data-m-foto-zeigen]').forEach((b) => b.addEventListener('click', () => zeigeEintrag(fotos[b.dataset.mFotoZeigen])));
  s.querySelectorAll('[data-m-foto]').forEach((input) => input.addEventListener('change', async () => {
    const f = input.files?.[0];
    if (!f) return;
    const m = p.maengel.find((x) => x.id === input.dataset.mFoto);
    const markiert = await markierenNachAufnahme(f);
    if (!markiert) return;
    try {
      toast('Foto wird gespeichert …');
      const blob = await bildAlsBlob(f, dateien.inline ? { maxSeite: 1024, qualitaet: 0.6 } : { maxSeite: 2000, qualitaet: 0.82 });
      const id = uid();
      const name = `Mangel ${m.text.slice(0, 40)}.jpg`;
      const { pfad, url } = await dateien.hochladen(id, name, blob, 'image/jpeg');
      const eintrag = akteEintrag({ id, art: 'foto', projektId: p.id, kundeId: p.kundeId || '', name, mime: 'image/jpeg', groesse: blob.size, pfad, url });
      await store.put('akte', eintrag);
      if (markiert !== 'ohne') await speichereMarkierung(eintrag, markiert).catch((err) => toast(`Markierung: ${err.message}`, 'fehler'));
      await neuLaden((x) => ({ ...x, maengel: x.maengel.map((y) => (y.id === m.id ? { ...y, fotoId: id } : y)) }));
      toast('Foto gespeichert – auch in der Projektakte', 'ok');
    } catch (err) { toast(err.message || 'Foto fehlgeschlagen', 'fehler'); }
  }));
  s.querySelector('#m-abnahme')?.addEventListener('click', async () => {
    const vorher = (p.maengel || []).length;
    const frisch = maengelAusAbnahme(await ladeProjekt(p.id), uid);
    const neu = (frisch.maengel || []).length - vorher;
    if (!neu) { toast('Alle Mängel aus der Abnahme sind schon in der Liste.'); return; }
    maengelSheet(await speichereProjekt(frisch));
    toast(`${neu} Mängel übernommen`, 'ok');
  });
  s.querySelector('#m-pdf')?.addEventListener('click', async () => {
    const kunde = await store.get('kunden', p.kundeId);
    pdfSheet({
      titel: 'Mängelliste', untertitel: `${offeneMaengel(p).length} offen`, kunde,
      erzeuge: async () => (await import('./pdf.js')).maengelPdf({ projekt: p, betrieb, kunde, heute: heuteIso() }),
      mail: { betreff: `Mängelliste ${anzeigeTitel(p)}`, text: `${briefAnredeText(kunde)}\n\nanbei erhalten Sie den aktuellen Stand der Mängelliste zu ${anzeigeTitel(p)}.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}` },
    });
  });
  sheetZuRoute(s);
}

function checklisteSheet(p) {
  const punkte = checklistePunkte(p, betrieb);
  const stand = checklisteStand(p, betrieb);
  const s = sheet(`
    <h3>Baustellenende-Checkliste</h3>
    <p class="mute" style="margin-top:-8px">${stand.erledigt} von ${stand.gesamt} erledigt${stand.erledigt === stand.gesamt ? ' – alles erledigt 👍' : ''}</p>
    <div class="balken" style="margin-bottom:12px"><div style="width:${Math.round((stand.erledigt / Math.max(1, stand.gesamt)) * 100)}%"></div></div>
    <div class="karte">${punkte.map((pk) => `
      <label class="zeile check-zeile ${pk.erledigt ? 'erledigt' : ''}">
        <input type="checkbox" data-cl="${esc(pk.id)}" ${pk.erledigt ? 'checked' : ''} ${pk.id === 'abnahme' && p.abnahme ? 'disabled' : ''}>
        <span class="zeile-main"><span class="zeile-titel">${esc(pk.text)}</span>${pk.am ? `<span class="zeile-sub">erledigt am ${esc(formatDatum(pk.am))}</span>` : pk.id === 'abnahme' && p.abnahme ? `<span class="zeile-sub">Abnahme vom ${esc(formatDatum(p.abnahme.datum))}</span>` : ''}</span>
      </label>`).join('')}</div>
    <form id="clf" class="reihe" style="margin-top:12px">
      <label class="feld"><span>Eigener Punkt für dieses Projekt</span><input name="text" placeholder="z. B. Schlüssel zurückgeben"></label>
      <button class="btn sekundaer" type="submit" style="align-self:end;margin-bottom:14px">＋</button>
    </form>`);
  s.querySelectorAll('[data-cl]').forEach((cb) => cb.addEventListener('change', async () => {
    const frisch = await ladeProjekt(p.id);
    checklisteSheet(await speichereProjekt(hakeCheckliste(frisch, cb.dataset.cl, cb.checked)));
  }));
  s.querySelector('#clf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const frisch = await ladeProjekt(p.id);
      checklisteSheet(await speichereProjekt(checklisteZusatz(frisch, { id: uid(), text: e.target.text.value })));
    } catch (err) { toast(err.message, 'fehler'); }
  });
  sheetZuRoute(s);
}

// ---------------------------------------------------------------------------
// Auftragsbestätigung
// ---------------------------------------------------------------------------
function auftragsbestaetigungSheet(p, kunde) {
  const termine = (p.termine || []).filter((t) => t.datum >= heuteIso()).sort((a, b) => a.datum.localeCompare(b.datum));
  const vorschlag = termine.length ? `ab ${formatDatum(termine[0].datum)}` : '';
  pdfSheet({
    titel: 'Auftragsbestätigung',
    untertitel: `zu Angebot ${p.angebot.nummer}${p.angebot.unterschrift ? ` · beauftragt am ${formatDatum(p.angebot.unterschrift.datum)}` : ''}`,
    kunde,
    extra: `<label class="feld" style="margin-top:14px"><span>Geplante Ausführung (optional, steht im PDF)</span><input id="ab-ausfuehrung" value="${esc(vorschlag)}" placeholder="z. B. KW 3 / ab 12.01.2027"></label>
      ${texteBlock({ fuer: null, typ: 'auftragsbestaetigung', beleg: null, kunde })}`,
    erzeuge: async (s) => (await import('./pdf.js')).auftragsbestaetigungPdf({
      projekt: p, betrieb, kunde, ausfuehrung: document.querySelector('#ab-ausfuehrung')?.value.trim() || '', anhaenge: (await texteFuerPdf(s, null)).anhaenge,
    }),
    mail: { betreff: `Auftragsbestätigung zu Angebot ${p.angebot.nummer}`, text: `${briefAnredeText(kunde)}\n\nvielen Dank für Ihren Auftrag. Anbei erhalten Sie unsere Auftragsbestätigung.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}` },
  });
}

// ---------------------------------------------------------------------------
// Zahlungseingang mit Einbehalt
// ---------------------------------------------------------------------------
function einbehaltAnzeige(p) {
  const e = p.rechnung?.einbehalt;
  if (!e) return '';
  if (e.erhalten) return `<p class="mute klein" style="margin:0">🔓 ${esc(e.titel)} über ${esc(formatEuro(e.betrag))} erhalten am ${esc(formatDatum(e.erhaltenAm))}</p>`;
  const faellig = e.freigabeAm <= heuteIso();
  return `<div class="zahl-status ${faellig ? 'warn' : ''}"><span>${faellig ? '🔓' : '🔒'} ${esc(e.titel)} ${faellig ? `seit ${esc(formatDatum(e.freigabeAm))} zurückfordern` : `bis ${esc(formatDatum(e.freigabeAm))}`}</span><b>${esc(formatEuro(e.betrag))}</b></div>
    <button type="button" class="btn sekundaer block" id="einbehalt-erhalten">✓ Einbehalt erhalten</button>`;
}

function bezahltDialog(p, { danach } = {}) {
  const zahl = belegBetraege(p.rechnung).zahlbetrag;
  const s = sheet(`
    <h3>Zahlung eingegangen</h3>
    <p class="mute" style="margin-top:-8px">${(p.rechnung.abschlaege || []).length ? 'Schlussrechnung' : 'Rechnung'} ${esc(p.rechnung.nummer)} über ${esc(formatEuro(zahl))}</p>
    <form id="bzf">
      <label class="feld"><span>Bezahlt am</span><input name="am" type="date" value="${esc(heuteIso())}" required></label>
      <label class="check"><input type="checkbox" name="mitEinbehalt"> <span>Kunde hat einen Teil einbehalten (Sicherheits- oder Gewährleistungseinbehalt)</span></label>
      <div id="eb-felder" hidden>
        <div class="segment" role="radiogroup" aria-label="Art des Einbehalts">
          ${Object.entries(EINBEHALT_ARTEN).map(([id, a], i) => `<label><input type="radio" name="art" value="${id}" ${i === 1 ? 'checked' : ''}><span>${esc(a.titel.replace('einbehalt', ''))}</span></label>`).join('')}
        </div>
        <div class="reihe">
          <label class="feld"><span>Prozent</span><input name="prozent" type="number" min="0" max="99" step="any" inputmode="decimal" value="5"></label>
          <label class="feld"><span>oder Betrag (€)</span><input name="betrag" type="number" min="0" step="0.01" inputmode="decimal" placeholder="fester Betrag"></label>
        </div>
        <label class="feld"><span>Auszahlung fällig am</span><input name="freigabeAm" type="date"></label>
        <p class="zahl-status" id="eb-vorschau"></p>
        <p class="mute klein">Sicherheitseinbehalt: meist bis die Mängel beseitigt sind. Gewährleistungseinbehalt: bis die Gewährleistung endet (BGB 5 Jahre, VOB/B 4 Jahre). Du wirst auf der Übersicht erinnert, wenn du ihn zurückfordern kannst.</p>
      </div>
      <button class="btn block" type="submit">Als bezahlt speichern</button>
    </form>`);
  const form = s.querySelector('#bzf');
  const felder = s.querySelector('#eb-felder');
  const vorschlagDatum = () => {
    const art = form.querySelector('input[name="art"]:checked').value;
    const d = new Date(`${form.am.value || heuteIso()}T12:00:00`);
    d.setMonth(d.getMonth() + EINBEHALT_ARTEN[art].monate);
    return heuteIso(d);
  };
  let datumSelbst = false;
  form.freigabeAm.addEventListener('input', () => { datumSelbst = true; });
  const aktualisiere = () => {
    felder.hidden = !form.mitEinbehalt.checked;
    if (!datumSelbst) form.freigabeAm.value = vorschlagDatum();
    try {
      const e = einbehalt({ art: form.querySelector('input[name="art"]:checked').value, prozent: form.prozent.value, betrag: form.betrag.value, freigabeAm: form.freigabeAm.value }, zahl);
      s.querySelector('#eb-vorschau').innerHTML = `<span>Eingang jetzt ${esc(formatEuro(Math.round((zahl - e.betrag) * 100) / 100))} · einbehalten</span><b>${esc(formatEuro(e.betrag))}</b>`;
    } catch (err) { s.querySelector('#eb-vorschau').innerHTML = `<span>${esc(err.message)}</span>`; }
  };
  form.addEventListener('input', aktualisiere);
  form.addEventListener('change', aktualisiere);
  aktualisiere();
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const e = form.mitEinbehalt.checked
        ? einbehalt({ art: form.querySelector('input[name="art"]:checked').value, prozent: form.prozent.value, betrag: form.betrag.value, freigabeAm: form.freigabeAm.value }, zahl, form.am.value)
        : null;
      const neu = await speichereProjekt({ ...p, status: 'bezahlt', rechnung: { ...p.rechnung, bezahltAm: form.am.value || heuteIso(), einbehalt: e } });
      toast(e ? `Bezahlt – ${e.titel} ${formatEuro(e.betrag)} bis ${formatDatum(e.freigabeAm)} vorgemerkt` : 'Als bezahlt markiert', 'ok');
      if (danach) danach(neu); else route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

// ---------------------------------------------------------------------------
// Nachträge
// ---------------------------------------------------------------------------
function nachtragAbschnitt(p) {
  if (!p.angebot) return '';
  const liste = p.nachtraege || [];
  if (!liste.length && p.rechnung) return '';
  return `
    <div class="label"><span>Nachträge</span>${beauftragteNachtraege(p).length ? `<span>beauftragt ${esc(formatEuro(summen(beauftragteNachtraege(p).flatMap((n) => n.positionen), betrieb).netto))} netto</span>` : ''}</div>
    ${liste.length ? `<div class="karte">${liste.map((n) => `
      <button type="button" class="zeile" data-nachtrag="${esc(n.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(n.titel)} · ${esc(formatEuro(summen(n.positionen || [], betrieb).netto))}</span>
        <span class="zeile-sub">${esc(n.nummer)} · <span class="nt-status nt-${esc(n.status)}">${esc(NACHTRAG_STATUS[n.status] || n.status)}</span>${n.unterschrift ? ' ✍' : ''}</span></span>
        <span class="pfeil">›</span>
      </button>`).join('')}</div>` : ''}
    ${p.rechnung ? '' : '<button type="button" class="btn sekundaer block" id="nachtrag-neu">➕ Nachtrag erstellen</button>'}`;
}

function nachtragNeuDialog(p) {
  if (!p.kundeId) { toast('Bitte zuerst einen Kunden auswählen.'); return; }
  const s = sheet(`
    <h3>Neuer Nachtrag</h3>
    <p class="mute" style="margin-top:-8px">Zusätzliche Leistungen zum Auftrag ${esc(p.angebot.nummer)} – der Kunde unterschreibt, danach landen sie automatisch in der Schlussrechnung.</p>
    <form id="ntf">
      <label class="feld"><span>Titel</span><input name="titel" placeholder="z. B. Zusätzliche Steckdosen Küche" required></label>
      <label class="feld"><span>Grund (optional, steht im PDF)</span><input name="grund" placeholder="z. B. auf Wunsch des Kunden / bei Ausführung festgestellt"></label>
      <button class="btn block" type="submit">Weiter zu den Positionen</button>
    </form>`);
  s.querySelector('#ntf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const d = formularDaten(e.target);
      const id = uid();
      const neu = await speichereProjekt(neuerNachtrag(p, { id, titel: d.titel, grund: d.grund }));
      nachtragSheet(neu, id);
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

async function nachtragSheet(p, id) {
  const n = (p.nachtraege || []).find((x) => x.id === id);
  if (!n) return;
  const kunde = await store.get('kunden', p.kundeId);
  const offen = n.status === 'offen' && !p.rechnung;
  const sum = summen(n.positionen || [], steuerFuer(betrieb, p));
  const s = sheet(`
    <h3>${esc(n.titel)}</h3>
    <p class="mute" style="margin-top:-8px">${esc(n.nummer)} vom ${esc(formatDatum(n.datum))} · ${esc(NACHTRAG_STATUS[n.status])}${n.grund ? ` · ${esc(n.grund)}` : ''}</p>
    ${n.unterschrift ? `<p class="zahl-status ok"><span>✍ Beauftragt</span><b>${esc(n.unterschrift.name)}, ${esc(formatDatum(n.unterschrift.datum))}</b></p>` : ''}
    <div class="karte" style="margin-bottom:10px">
      ${(n.positionen || []).map((pos, i) => `
        <div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(pos.bezeichnung)}</span><span class="zeile-sub">${esc(formatMenge(pos.menge))} ${esc(pos.einheit)} × ${esc(formatEuro(pos.einzelpreis))} = ${esc(formatEuro(positionsBetrag(pos)))}</span></span>
        ${offen ? `<button type="button" class="rund klein-rund" data-weg="${i}" aria-label="Position löschen">✕</button>` : ''}</div>`).join('') || '<p class="mute" style="margin:12px">Noch keine Positionen.</p>'}
    </div>
    ${(n.positionen || []).length ? `<p class="zahl-status"><span>Summe netto${betrieb.kleinunternehmer ? '' : ` · brutto ${esc(formatEuro(sum.brutto))}`}</span><b>${esc(formatEuro(sum.netto))}</b></p>` : ''}
    ${offen ? `
      <details class="nt-neu" ${(n.positionen || []).length ? '' : 'open'}>
        <summary>＋ Position hinzufügen</summary>
        <form id="ntp">
          <label class="feld"><span>Art</span><select name="art">${POSITIONS_ARTEN.map((a) => `<option value="${a.id}">${esc(a.titel)}</option>`).join('')}</select></label>
          <label class="feld"><span>Bezeichnung</span><input name="bezeichnung" required></label>
          <div class="reihe">
            <label class="feld"><span>Menge</span><input name="menge" inputmode="decimal" value="1" required></label>
            <label class="feld"><span>Einheit</span><input name="einheit" placeholder="Stk."></label>
            <label class="feld"><span>Einzelpreis €</span><input name="einzelpreis" inputmode="decimal" required></label>
          </div>
          <button class="btn sekundaer block" type="submit">Position übernehmen</button>
        </form>
      </details>` : ''}
    <div class="stack" style="margin-top:14px">
      ${offen && (n.positionen || []).length ? '<button type="button" class="btn block" id="nt-unterschrift">✍ Vom Kunden unterschreiben lassen</button>' : ''}
      ${(n.positionen || []).length ? '<button type="button" class="btn sekundaer block" id="nt-pdf">📄 Nachtrag als PDF senden …</button>' : ''}
      ${offen ? `<div class="reihe">
        ${(n.positionen || []).length ? '<button type="button" class="btn sekundaer" id="nt-ohne">✓ Beauftragt (ohne Unterschrift)</button>' : ''}
        <button type="button" class="btn sekundaer" id="nt-abgelehnt">Abgelehnt</button>
      </div>` : ''}
      ${offen && p.nachtraege.at(-1)?.id === n.id ? '<button type="button" class="btn gefahr block" id="nt-loeschen">Nachtrag löschen</button>' : ''}
    </div>`);
  const neuLaden = async (neu) => { await speichereProjekt(neu); const frisch = await ladeProjekt(p.id); nachtragSheet(frisch, id); };
  s.querySelector('#ntp')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const d = formularDaten(e.target);
      await neuLaden(aendereNachtrag(p, id, (alt) => ({ ...alt, positionen: [...alt.positionen, d] })));
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelectorAll('[data-weg]').forEach((b) => b.addEventListener('click', async () => {
    try { await neuLaden(aendereNachtrag(p, id, (alt) => ({ ...alt, positionen: alt.positionen.filter((_, i) => i !== Number(b.dataset.weg)) }))); } catch (err) { toast(err.message, 'fehler'); }
  }));
  s.querySelector('#nt-unterschrift')?.addEventListener('click', async () => {
    const u = await unterschreibenLassen({
      titel: 'Nachtrag beauftragen',
      text: `Hiermit beauftrage ich die Leistungen gemäß Nachtrag ${n.nummer} über ${formatEuro(betrieb.kleinunternehmer ? sum.netto : sum.brutto)}${betrieb.kleinunternehmer ? '' : ' brutto'} zusätzlich zum Auftrag ${p.angebot.nummer}.`,
      name: personName(kunde), ort: p.ort || kunde?.ort || '',
    });
    if (!u) { nachtragSheet(await ladeProjekt(p.id), id); return; }
    try {
      await neuLaden(entscheideNachtrag(await ladeProjekt(p.id), id, { angenommen: true, unterschrift: u }));
      toast('Nachtrag beauftragt – er wird mit der Schlussrechnung abgerechnet.', 'ok');
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#nt-ohne')?.addEventListener('click', async () => {
    try { await neuLaden(entscheideNachtrag(p, id, { angenommen: true })); toast('Nachtrag als beauftragt markiert', 'ok'); } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#nt-abgelehnt')?.addEventListener('click', async () => {
    try { await neuLaden(entscheideNachtrag(p, id, { angenommen: false })); toast('Nachtrag als abgelehnt markiert'); } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#nt-loeschen')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`Nachtrag „${n.titel}“ löschen?`, { ja: 'Löschen' }))) return;
    await speichereProjekt({ ...p, nachtraege: p.nachtraege.filter((x) => x.id !== id) });
    route();
  });
  s.querySelector('#nt-pdf')?.addEventListener('click', () => pdfSheet({
    titel: `Nachtrag ${n.nummer}`,
    untertitel: n.titel,
    kunde,
    extra: texteBlock({ fuer: null, typ: 'nachtrag', beleg: null, kunde }),
    erzeuge: async (s) => (await import('./pdf.js')).nachtragPdf({ projekt: p, betrieb, kunde, beleg: n, anhaenge: (await texteFuerPdf(s, null)).anhaenge }),
    mail: { betreff: `Nachtrag ${n.nummer}: ${n.titel}`, text: `${briefAnredeText(kunde)}\n\nanbei erhalten Sie unser Nachtragsangebot ${n.nummer} zu Ihrem Auftrag ${p.angebot.nummer}. Bitte senden Sie es uns unterschrieben zurück, damit wir die Leistungen ausführen können.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}` },
  }));
  const zu = s.closest('.sheet-bg');
  zu.addEventListener('click', (e) => { if (e.target === zu) route(); });
}

// ---------------------------------------------------------------------------
// Abschlagsrechnungen
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Zahlungsplan: Raten im Angebot, je Rate eine Abschlagsrechnung
// ---------------------------------------------------------------------------
const RATE_MARKE = { offen: ['grau', 'offen'], abgerechnet: ['warn', 'abgerechnet'], bezahlt: ['ok', 'bezahlt'], schluss: ['warn', 'Schlussrechnung'] };

function zahlungsplanAbschnitt(p) {
  if (!p.ergebnis?.positionen?.length) return '';
  const plan = p.zahlungsplan || [];
  if (!plan.length) return p.rechnung ? '' : '<button type="button" class="btn sekundaer block" id="plan-neu">📅 Zahlungsplan festlegen</button>';
  const stand = ratenStand(p, betrieb);
  const naechste = naechsteRate(p, betrieb);
  return `
    <div class="label"><span>Zahlungsplan</span>${planAenderbar(p) ? '<button type="button" class="link-knopf" id="plan-aendern">ändern</button>' : ''}</div>
    <div class="karte zahlungsplan">${stand.map((r, i) => `
      <div class="zeile">
        <span class="zeile-main"><span class="zeile-titel">${i + 1}. ${esc(formatMenge(r.prozent))} % ${esc(r.text)}</span>
        <span class="zeile-sub">${r.schluss ? 'mit der Schlussrechnung (abzüglich der Abschläge)' : r.abschlag ? `Abschlag ${esc(r.abschlag.nummer)} vom ${esc(formatDatum(r.abschlag.datum))}` : 'als Abschlagsrechnung'}</span></span>
        <span class="beleg-rechts"><span>${esc(formatEuro(r.betrag))}</span><span class="marke ${RATE_MARKE[r.status][0]}">${RATE_MARKE[r.status][1]}</span></span>
      </div>`).join('')}
    </div>
    ${naechste ? `<button type="button" class="btn ${p.status === 'angenommen' ? '' : 'sekundaer'} block" id="rate-abrechnen" data-rate="${esc(naechste.id)}">💶 ${stand.indexOf(stand.find((r) => r.id === naechste.id)) + 1}. Rate abrechnen (${esc(formatMenge(naechste.prozent))} % · ${esc(formatEuro(naechste.betrag))})</button>` : ''}`;
}

function zahlungsplanSheet(p) {
  const zeile = (r = {}) => `<div class="plan-zeile">
      <input name="prozent" type="number" min="0" max="100" step="any" inputmode="decimal" value="${esc(r.prozent ?? '')}" aria-label="Prozent" placeholder="%">
      <span class="mute">%</span>
      <input name="text" value="${esc(r.text || '')}" maxlength="120" aria-label="Fällig" placeholder="z. B. nach Rohinstallation">
      <input type="hidden" name="id" value="${esc(r.id || '')}">
      <button type="button" class="rund klein-rund" data-weg aria-label="Rate entfernen">✕</button>
    </div>`;
  const s = sheet(`
    <h3>Zahlungsplan</h3>
    <p class="mute" style="margin-top:-8px">Steht im Angebot und im Angebotslink. Jede Rate wird später mit einem Tipp als Abschlagsrechnung gestellt, die letzte ist der Rest mit der Schlussrechnung.</p>
    <div class="chip-reihe" style="margin-bottom:10px">${ZAHLUNGSPLAN_VORLAGEN.map((v, i) => `<button type="button" class="chip" data-vorlage="${i}">${esc(v.name)}</button>`).join('')}</div>
    <form id="zpf">
      <div id="plan-zeilen">${(p.zahlungsplan?.length ? p.zahlungsplan : planAusVorlage(ZAHLUNGSPLAN_VORLAGEN[0], { neueId: uid })).map(zeile).join('')}</div>
      <button type="button" class="btn sekundaer klein-btn" id="plan-plus" style="margin:6px 0 10px">＋ Rate</button>
      <p class="zahl-status" id="plan-summe"></p>
      <button class="btn block" type="submit">Speichern</button>
      ${p.zahlungsplan?.length ? '<button type="button" class="btn sekundaer block" id="plan-weg">Zahlungsplan entfernen</button>' : ''}
    </form>`);
  const box = s.querySelector('#plan-zeilen');
  const summe = planSumme(p, betrieb);
  const lies = () => [...box.querySelectorAll('.plan-zeile')].map((z) => ({ id: z.querySelector('[name="id"]').value, prozent: z.querySelector('[name="prozent"]').value, text: z.querySelector('[name="text"]').value }));
  const zeige = () => {
    const gesamt = Math.round(lies().reduce((n, r) => n + (Number(String(r.prozent).replace(',', '.')) || 0), 0) * 100) / 100;
    const el = s.querySelector('#plan-summe');
    el.className = `zahl-status ${Math.abs(gesamt - 100) < 0.001 ? 'ok' : 'warn'}`;
    el.innerHTML = `<span>Zusammen ${esc(formatMenge(gesamt))} %${Math.abs(gesamt - 100) < 0.001 ? '' : ' – es müssen 100 % sein'}</span><b>${esc(formatEuro((betrieb.kleinunternehmer ? summe.netto : summe.brutto) * gesamt / 100))}</b>`;
    box.querySelectorAll('[data-weg]').forEach((b) => { b.onclick = () => { if (box.children.length > 2) { b.parentElement.remove(); zeige(); } else toast('Mindestens zwei Raten.'); }; });
  };
  box.addEventListener('input', zeige);
  s.querySelector('#plan-plus').addEventListener('click', () => {
    if (box.children.length >= 8) { toast('Höchstens 8 Raten.'); return; }
    box.insertAdjacentHTML('beforeend', zeile());
    zeige();
    box.lastElementChild.querySelector('[name="prozent"]').focus();
  });
  s.querySelectorAll('[data-vorlage]').forEach((b) => b.addEventListener('click', () => {
    box.innerHTML = planAusVorlage(ZAHLUNGSPLAN_VORLAGEN[Number(b.dataset.vorlage)], { neueId: uid }).map(zeile).join('');
    zeige();
  }));
  zeige();
  s.querySelector('#zpf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const plan = zahlungsplan(lies(), { neueId: uid });
      const frisch = (await store.get('projekte', p.id)) || p;
      if (!planAenderbar(frisch)) throw new Error('Es wurde schon eine Rate abgerechnet – der Plan lässt sich nicht mehr ändern.');
      await speichereProjekt({ ...frisch, zahlungsplan: plan });
      schliesseSheet();
      toast('Zahlungsplan gespeichert – steht jetzt im Angebot', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { if (err.code !== 'konflikt') toast(err.message, 'fehler'); }
  });
  s.querySelector('#plan-weg')?.addEventListener('click', async () => {
    const frisch = (await store.get('projekte', p.id)) || p;
    if (!planAenderbar(frisch)) { toast('Es wurde schon eine Rate abgerechnet – der Plan bleibt.', 'fehler'); return; }
    const { zahlungsplan: _weg, ...ohne } = frisch;
    await speichereProjekt(ohne);
    schliesseSheet();
    toast('Zahlungsplan entfernt', 'ok');
    route({ scroll: window.scrollY });
  });
}

function rateAbrechnenDialog(p, rateId) {
  if (!betriebVollstaendig(betrieb)) { toast('Bitte zuerst die Firmendaten vervollständigen.'); geheZu('#/firma'); return; }
  const stand = ratenStand(p, betrieb);
  const i = stand.findIndex((r) => r.id === rateId);
  const r = stand[i];
  if (!r || r.schluss || r.status !== 'offen') return;
  const s = sheet(`
    <h3>${i + 1}. Rate abrechnen</h3>
    <p class="mute" style="margin-top:-8px">${esc(formatMenge(r.prozent))} % ${esc(r.text)} – als ${aktiveAbschlaege(p).length + 1}. Abschlagsrechnung</p>
    <form id="raf">
      <p class="zahl-status"><span>${betrieb.kleinunternehmer ? 'Betrag' : `${esc(formatEuro(r.netto))} netto + ${esc(formatMenge(planSumme(p, betrieb).steuersatz))} %`}</span><b>${esc(formatEuro(r.betrag))}</b></p>
      <label class="feld"><span>Text auf der Rechnung</span><input name="text" value="${esc(r.text)}" maxlength="200"></label>
      <label class="feld"><span>Zahlungsziel (Tage)</span><input name="zahlungszielTage" type="number" min="0" step="1" inputmode="numeric" value="${esc(betrieb.zahlungszielTage ?? 14)}"></label>
      <button class="btn block" type="submit">Abschlagsrechnung erstellen</button>
    </form>`);
  s.querySelector('#raf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    try {
      const { projekt: gespeichert, abschlag } = await mitNummer(p, (b, aktuell) => erstelleAbschlag(aktuell, b, {
        prozent: r.prozent, text: d.text || r.text, zahlungszielTage: d.zahlungszielTage, rateId: r.id,
      }));
      toast(`Abschlagsrechnung ${abschlag.nummer} für die ${i + 1}. Rate erstellt`, 'ok');
      const nachher = await automatikNachRechnung(gespeichert, gespeichert.abschlaege.at(-1));
      dokumentSheet(nachher, 'abschlag', nachher.abschlaege.at(-1));
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function abschlagAbschnitt(p) {
  if (!p.angebot) return '';
  const liste = p.abschlaege || [];
  const heute = heuteIso();
  return `
    ${liste.length ? `
      <div class="label">Abschlagsrechnungen</div>
      <div class="karte">${liste.map((a, i) => {
        const b = belegBetraege(a);
        const marke = a.storno ? ['grau', 'storniert'] : a.bezahlt ? ['ok', 'bezahlt'] : a.faelligAm < heute ? ['rot', 'überfällig'] : ['warn', 'offen'];
        return `
          <button type="button" class="zeile" data-abschlag="${i}">
            <span class="zeile-main"><span class="zeile-titel">${a.lfd}. Abschlag ${esc(a.nummer)}</span><span class="zeile-sub">vom ${esc(formatDatum(a.datum))}${a.storno ? ` · Storno ${esc(a.storno.nummer)}` : ` · fällig ${esc(formatDatum(a.faelligAm))}`}${(a.mahnungen || []).length ? ` · ${esc(a.mahnungen.at(-1).titel)}` : ''}</span></span>
            <span class="beleg-rechts"><span>${esc(formatEuro(b.zahlbetrag))}</span><span class="marke ${marke[0]}">${marke[1]}</span></span>
          </button>`;
      }).join('')}</div>` : ''}
    ${p.rechnung ? '' : '<button type="button" class="btn sekundaer block" id="abschlag-neu">💶 Abschlagsrechnung erstellen</button>'}`;
}

function abschlagDialog(p) {
  if (!betriebVollstaendig(betrieb)) { toast('Bitte zuerst die Firmendaten vervollständigen.'); geheZu('#/firma'); return; }
  const auftrag = summen(auftragsPositionen(p), steuerFuer(betrieb, p));
  const bisher = aktiveAbschlaege(p).reduce((n, a) => n + belegBetraege(a).netto, 0);
  const s = sheet(`
    <h3>${aktiveAbschlaege(p).length + 1}. Abschlagsrechnung</h3>
    <p class="mute" style="margin-top:-8px">Auftrag ${esc(formatEuro(auftrag.netto))} netto${bisher ? ` · bisher abgerechnet ${esc(formatEuro(bisher))} netto` : ''}</p>
    <form id="af">
      <div class="segment" role="radiogroup" aria-label="Berechnung">
        <label><input type="radio" name="art" value="prozent" checked><span>Prozent</span></label>
        <label><input type="radio" name="art" value="betrag"><span>Fester Betrag</span></label>
      </div>
      <label class="feld" data-feld="prozent"><span>Prozent der Auftragssumme</span><input name="prozent" type="number" min="1" max="100" step="any" inputmode="decimal" value="30"></label>
      <label class="feld" data-feld="betrag" hidden><span>Betrag netto (€)</span><input name="betrag" type="number" min="0" step="0.01" inputmode="decimal"></label>
      <p class="zahl-status" id="vorschau"></p>
      <label class="feld"><span>Text (optional, steht auf der Rechnung)</span><input name="text" placeholder="z. B. nach Materiallieferung / Rohinstallation fertig"></label>
      <label class="feld"><span>Zahlungsziel (Tage)</span><input name="zahlungszielTage" type="number" min="0" step="1" inputmode="numeric" value="${esc(betrieb.zahlungszielTage ?? 14)}"></label>
      <button class="btn block" type="submit">Abschlagsrechnung erstellen</button>
    </form>`);
  const form = s.querySelector('#af');
  const vorschau = () => {
    const art = form.querySelector('input[name="art"]:checked').value;
    s.querySelector('[data-feld="prozent"]').hidden = art !== 'prozent';
    s.querySelector('[data-feld="betrag"]').hidden = art !== 'betrag';
    const netto = art === 'prozent' ? auftrag.netto * (Number(form.prozent.value.replace(',', '.')) || 0) / 100 : Number(form.betrag.value.replace(',', '.')) || 0;
    const r = Math.round(netto * 100) / 100;
    s.querySelector('#vorschau').innerHTML = betrieb.kleinunternehmer
      ? `<span>Betrag</span><b>${esc(formatEuro(r))}</b>`
      : `<span>${esc(formatEuro(r))} netto + ${esc(formatMenge(betrieb.steuersatz))} %</span><b>${esc(formatEuro(Math.round(r * (1 + (Number(betrieb.steuersatz) || 0) / 100) * 100) / 100))}</b>`;
  };
  form.addEventListener('input', vorschau);
  vorschau();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = { ...formularDaten(form), art: form.querySelector('input[name="art"]:checked').value };
    try {
      const { projekt: gespeichert, abschlag } = await mitNummer(p, (b, aktuell) => erstelleAbschlag(aktuell, b, {
        prozent: d.art === 'prozent' ? d.prozent : '', betrag: d.art === 'betrag' ? d.betrag : '', text: d.text, zahlungszielTage: d.zahlungszielTage,
      }));
      toast(`Abschlagsrechnung ${abschlag.nummer} erstellt`, 'ok');
      const nachher = await automatikNachRechnung(gespeichert, gespeichert.abschlaege.at(-1));
      dokumentSheet(nachher, 'abschlag', nachher.abschlaege.at(-1));
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function abschlagStornoDialog(p, index) {
  const a = p.abschlaege[index];
  const s = sheet(`
    <h3>Abschlagsrechnung ${esc(a.nummer)} stornieren</h3>
    <p class="mute" style="margin-top:-8px">Es wird eine Stornorechnung mit eigener Nummer erstellt. Beide bleiben im Projekt gespeichert.</p>
    <form id="sf">
      <label class="feld"><span>Grund (optional)</span><input name="grund"></label>
      <button class="btn gefahr block" type="submit">Stornorechnung erstellen</button>
    </form>`);
  s.querySelector('#sf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const daten = formularDaten(e.target);
      const { projekt: gespeichert, storno } = await mitNummer(p, (b, aktuell) => storniereAbschlag(aktuell, b, index, daten));
      toast(`Stornorechnung ${storno.nummer} erstellt`, 'ok');
      const nachher = await automatikNachRechnung(gespeichert, gespeichert.abschlaege[index].storno);
      dokumentSheet(nachher, 'storno', nachher.abschlaege[index].storno);
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

/** Projekt mit geändertem Beleg (Rechnung oder Abschlag, über die Nummer gefunden). */
// ---------------------------------------------------------------------------
// Automatik: Rechnungen per E-Mail versenden und in Lexware buchen
// ---------------------------------------------------------------------------
const findeBeleg = (p, nummer) => alleRechnungsbelege([p]).find((x) => x.beleg.nummer === nummer)?.beleg || null;

/** Rechnungs-PDF ohne Dialog: Schlusstext und Anhänge wie voreingestellt (und am Beleg festgehalten). */
async function automatikPdf(p, beleg, kunde, { zugferd = false } = {}) {
  const typ = beleg.storno ? 'storno' : 'rechnung';
  const wahl = anhangVorschlag({ betrieb, kunde, typ, beleg });
  const fest = {};
  if (!beleg.storno && typeof beleg.schlusstext !== 'string') fest.schlusstext = schlusstextFuerBeleg(betrieb, 'rechnung', beleg);
  if (!beleg.anhaenge) fest.anhaenge = wahl;
  let projekt = p;
  let dok = beleg;
  if (Object.keys(fest).length) {
    projekt = await speichereProjekt(mitBelegFeldern(p, beleg.nummer, fest));
    dok = findeBeleg(projekt, beleg.nummer) || { ...beleg, ...fest };
  }
  const anhaenge = anhangSeiten(wahl, await aktuelleRechtstexte());
  const modul = await import('./pdf.js');
  let pdf = null;
  if (zugferd) {
    try { pdf = await modul.zugferdPdf({ projekt, betrieb, kunde, detailgrad: 'einzelpreise', beleg: dok, anhaenge }); } catch (err) { console.warn('ZUGFeRD für Versand nicht möglich:', err.message); }
  }
  pdf ||= await modul.rechnungPdf({ projekt, betrieb, kunde, detailgrad: 'einzelpreise', beleg: dok, anhaenge });
  return { projekt, dok, pdf };
}

/** Schickt die Rechnung an den Kunden und vermerkt den Versand am Beleg. */
async function sendeRechnungPerMail(p, dok, kunde, an, pdf) {
  const { betreff, text: grundtext } = rechnungsMail({ betrieb, kunde, beleg: dok, projekt: p, mitSignatur: signaturAktiv() });
  ({ p, dok } = await zahlLinkFuerMail(p, dok, kunde));
  const text = dok.zahlLink?.status === 'offen' ? mitBezahllink(grundtext, rechnungLinks.url(dok.zahlLink.token)) : grundtext;
  await sendeMail({ an, betreff, text, antwortAn: betrieb.email || '', anhaenge: [{ name: pdf.dateiname, mime: 'application/pdf', blob: pdf.blob }] });
  return speichereProjekt(mitBelegFeldern(p, dok.nummer, { versendetAm: new Date().toISOString(), versendetAn: an, versandOffen: false }));
}

/**
 * Nach dem Erstellen einer Rechnung/Abschlags-/Stornorechnung: je nach
 * Einstellung in Lexware buchen und per E-Mail senden. Fehler brechen nichts
 * ab; ohne Google-Verbindung wartet die E-Mail unter „Braucht dich“.
 */
async function automatikNachRechnung(p, beleg, { bericht = null } = {}) {
  if (!beleg) return p;
  const kunde = p.kundeId ? await store.get('kunden', p.kundeId) : null;
  const buchen = lexware.verfuegbar && sollBuchen(betrieb, { beleg });
  const m = sollMailen(betrieb, { beleg, projekt: p, kunde });
  if (!buchen && !m.ja) return p;
  const teile = [];
  let projekt = p;
  try {
    const erg = await automatikPdf(p, beleg, kunde, { zugferd: m.ja && !!kunde?.firma && betrieb.autoMailZugferd !== false });
    projekt = erg.projekt;
    const { dok, pdf } = erg;
    if (buchen) {
      try {
        if (!kunde) throw new Error('kein Kunde');
        const contactId = await lexwareKontaktFuer(kunde);
        const { voucherId, dateiFehler } = await lexware.bucheRechnung(lexwareBeleg(dok, contactId), pdf);
        projekt = await speichereProjekt(mitBelegFeldern(projekt, dok.nummer, { lexwareId: voucherId, lexwareAm: heuteIso() }));
        teile.push(dateiFehler ? 'in Lexware gebucht (ohne PDF)' : 'in Lexware gebucht');
      } catch (err) { teile.push(`Lexware-Fehler: ${err.message}`); }
    }
    if (m.ja) {
      if (mail.bereit()) {
        try {
          projekt = await sendeRechnungPerMail(projekt, findeBeleg(projekt, dok.nummer) || dok, kunde, m.an, pdf);
          teile.push(`an ${m.an} gesendet`);
        } catch (err) {
          projekt = await speichereProjekt(mitBelegFeldern(projekt, dok.nummer, { versandOffen: true }));
          teile.push(`E-Mail wartet (${err.message})`);
        }
      } else {
        projekt = await speichereProjekt(mitBelegFeldern(projekt, dok.nummer, { versandOffen: true }));
        teile.push('E-Mail wartet auf Google-Verbindung (Übersicht → Braucht dich)');
      }
    }
  } catch (err) {
    teile.push(`Automatik-Fehler: ${err.message}`);
  }
  const text = `${beleg.nummer}: ${teile.join(', ')}`;
  if (bericht) bericht.push(text); else toast(text, teile.some((t) => /Fehler|wartet/.test(t)) ? 'info' : 'ok');
  return projekt;
}

/** Rechnungen, deren E-Mail noch wartet. */
function offeneVersaende(projekte) {
  return projekte.flatMap((p) => alleRechnungsbelege([p]).filter((x) => x.beleg.versandOffen && !x.beleg.versendetAm).map((x) => ({ projekt: p, beleg: x.beleg })));
}

async function versandSheet() {
  const offen = offeneVersaende(await store.list('projekte'));
  const kunden = Object.fromEntries((await store.list('kunden')).map((k) => [k.id, k]));
  const s = sheet(`<h3>Rechnungen per E-Mail senden</h3>
    <p class="mute" style="margin-top:-8px">Diese Rechnungen sollten automatisch rausgehen, aber die Google-Verbindung fehlte.</p>
    <div class="karte">${offen.map(({ projekt: p, beleg: b }) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(b.nummer)} · ${esc(formatEuro(belegBetraege(b).zahlbetrag))}</span><span class="zeile-sub">${esc(kundenName(kunden[p.kundeId]))} · ${esc(sollMailen({ autoMail: 'alle' }, { beleg: { ...b, versendetAm: '' }, projekt: p, kunde: kunden[p.kundeId] }).an || 'keine E-Mail-Adresse')}</span></span></div>`).join('') || '<p class="mute" style="padding:12px">Nichts offen.</p>'}</div>
    <button type="button" class="btn block" id="v-senden" ${offen.length ? '' : 'disabled'} style="margin-top:12px">${mail.bereit() ? '✉️ Jetzt senden' : '✉️ Mit Google verbinden und senden'}</button>
    <button type="button" class="btn sekundaer block" id="v-verwerfen" ${offen.length ? '' : 'disabled'}>Nicht senden (selbst verschicken)</button>`);
  mail.vorbereiten().catch(() => {});
  s.querySelector('#v-senden').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await mail.verbinden();
      let n = 0;
      for (const { projekt, beleg } of offen) {
        const p = await store.get('projekte', projekt.id);
        const b = findeBeleg(p, beleg.nummer);
        const kunde = kunden[p.kundeId];
        const an = sollMailen({ autoMail: 'alle' }, { beleg: { ...b, versendetAm: '' }, projekt: p, kunde }).an;
        if (!b || !an) continue;
        const { projekt: p2, dok, pdf } = await automatikPdf(p, b, kunde, { zugferd: !!kunde?.firma && betrieb.autoMailZugferd !== false });
        await sendeRechnungPerMail(p2, dok, kunde, an, pdf);
        n += 1;
      }
      toast(`${n} Rechnung${n === 1 ? '' : 'en'} gesendet`, 'ok');
      route();
    } catch (err) { btn.disabled = false; toast(err.message || 'Senden fehlgeschlagen', 'fehler'); }
  });
  s.querySelector('#v-verwerfen').addEventListener('click', async () => {
    for (const { projekt, beleg } of offen) {
      const p = await store.get('projekte', projekt.id);
      if (p) await speichereProjekt(mitBelegFeldern(p, beleg.nummer, { versandOffen: false }));
    }
    route();
  });
}

// ---------------------------------------------------------------------------
// Angebote automatisch nachfassen (Erinnerung per E-Mail über Gmail)
// ---------------------------------------------------------------------------
function faelligeNachfassungen(projekte, kundenById) {
  if (nachfassEinstellungen(betrieb).modus !== 'senden' || !mail.verfuegbar) return [];
  const heute = heuteIso();
  return projekte.map((p) => ({ projekt: p, f: nachfassFaellig(p, { betrieb, kunde: kundenById[p.kundeId], heute }) })).filter((x) => x.f.ja);
}

/** Adresse des noch gültigen Angebotslinks (sonst leer). */
function offenerAngebotsLink(p) {
  const l = p.angebotLink;
  if (!l || l.status !== 'offen' || !l.token) return '';
  if (l.ablaufAm && String(l.ablaufAm) < new Date().toISOString()) return '';
  return links.url(l.token);
}

/** Schickt eine Erinnerung und vermerkt sie am Projekt; null, wenn nicht (mehr) fällig. */
async function sendeNachfassung(projektId) {
  const p = await store.get('projekte', projektId);
  const kunde = p?.kundeId ? await store.get('kunden', p.kundeId) : null;
  const f = p ? nachfassFaellig(p, { betrieb, kunde, heute: heuteIso() }) : { ja: false };
  if (!f.ja) return null;
  const { betreff, text } = nachfassMail({ betrieb, kunde, projekt: p, link: offenerAngebotsLink(p), mitSignatur: signaturAktiv() });
  await sendeMail({ an: f.an, betreff, text, antwortAn: betrieb.email || '' });
  return speichereProjekt(mitNachfassung(p, { am: new Date().toISOString(), an: f.an, stufe: f.stufe }));
}

let nachfassenLaeuft = false;
/** Beim Öffnen der Übersicht: fällige Erinnerungen senden (höchstens 10 je Durchgang). */
async function automatischNachfassen({ melden = true } = {}) {
  if (nachfassenLaeuft || !mail.bereit()) return 0;
  nachfassenLaeuft = true;
  const gesendet = [];
  try {
    const kunden = Object.fromEntries((await store.list('kunden')).map((k) => [k.id, k]));
    const liste = faelligeNachfassungen(await store.list('projekte'), kunden).slice(0, 10);
    for (const { projekt } of liste) {
      try {
        const neu = await sendeNachfassung(projekt.id);
        if (neu) gesendet.push(neu.angebot.nummer);
      } catch (err) {
        if (melden) toast(`Nachfassen ${projekt.angebot.nummer}: ${err.message}`, 'fehler');
        break;
      }
    }
  } finally { nachfassenLaeuft = false; }
  if (gesendet.length && melden) {
    toast(`📨 ${gesendet.length === 1 ? `Angebot ${gesendet[0]}` : `${gesendet.length} Angebote`} automatisch nachgefasst`, 'ok');
    if (!plattform.pfad().replace(/^#\/?/, '') && !document.getElementById('sheet-bg')) route();
  }
  return gesendet.length;
}

async function nachfassSheet() {
  const kunden = Object.fromEntries((await store.list('kunden')).map((k) => [k.id, k]));
  const liste = faelligeNachfassungen(await store.list('projekte'), kunden);
  const s = sheet(`<h3>Angebote nachfassen</h3>
    <p class="mute" style="margin-top:-8px">Für diese Angebote ist eine Erinnerung fällig. Gesendet wird über dein Google-Konto (Gmail) – dafür fehlt gerade die Verbindung.</p>
    <div class="karte">${liste.map(({ projekt: p, f }) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(p.angebot.nummer)} · ${esc(anzeigeTitel(p))}</span><span class="zeile-sub">${esc(kundenName(kunden[p.kundeId]))} · ${esc(f.an)} · ${f.stufe}. Erinnerung</span></span></div>`).join('') || '<p class="mute" style="padding:12px">Nichts fällig.</p>'}</div>
    <button type="button" class="btn block" id="nf-senden" ${liste.length ? '' : 'disabled'} style="margin-top:12px">✉️ Mit Google verbinden und senden</button>
    <a class="btn sekundaer block" href="#/automatik">Einstellungen ändern</a>`);
  mail.vorbereiten().catch(() => {});
  s.querySelector('#nf-senden').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await mail.verbinden();
      const n = await automatischNachfassen({ melden: false });
      schliesseSheet();
      toast(n ? `${n} Erinnerung${n === 1 ? '' : 'en'} gesendet` : 'Nichts gesendet', n ? 'ok' : 'info');
      route();
    } catch (err) { btn.disabled = false; toast(err.message || 'Senden fehlgeschlagen', 'fehler'); }
  });
}

function renderAutomatik() {
  const b = betrieb;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Automatik: Versand & Buchhaltung</h1>
    <p class="mute">Was nach dem Erstellen einer Rechnung von selbst passieren soll – auch bei Vertragsrechnungen, die automatisch entstehen – und wie unbeantwortete Angebote nachgefasst werden.</p>
    <form id="amf">
      <div class="label">E-Mail an den Kunden</div>
      <label class="feld"><span>Rechnungen automatisch senden</span><select name="autoMail">${Object.entries(AUTO_MAIL).map(([k, v]) => `<option value="${k}" ${(b.autoMail || 'aus') === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" name="autoMailZugferd" ${b.autoMailZugferd !== false ? 'checked' : ''}> <span>Firmenkunden bekommen die ZUGFeRD-Rechnung (PDF mit E-Rechnungsdaten)</span></label>
      <label class="feld"><span>Betreff</span><input name="mailBetreff" value="${esc(b.mailBetreff || '')}" placeholder="{belegart} {nummer}: {projekt} – {firma}"></label>
      <label class="feld"><span>Text</span><textarea name="mailText" rows="9" placeholder="${esc(MAIL_TEXT_STANDARD)}">${esc(b.mailText || '')}</textarea></label>
      <p class="mute klein">Platzhalter: {anrede}, {belegart}, {nummer}, {betrag}, {faellig}, {projekt}, {absender}, {firma}. Leer = Standardtext. Gesendet wird über das Google-Konto des Betriebs (Gmail); Antworten gehen an ${esc(b.email || 'deine E-Mail-Adresse')}. Die Rechnung kommt als PDF mit Schlusstext und den voreingestellten Anhängen.</p>
      <div class="label">Angebote nachfassen</div>
      <label class="feld"><span>Wenn der Kunde nicht antwortet</span><select name="nachfassAuto">${Object.entries(NACHFASS_MODI).map(([k, v]) => `<option value="${k}" ${nachfassEinstellungen(b).modus === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      <div class="reihe">
        <label class="feld"><span>Erinnern nach (Tagen)</span><input name="nachfassTage" type="number" min="1" max="60" step="1" inputmode="numeric" value="${esc(nachfassEinstellungen(b).tage)}"></label>
        <label class="feld"><span>Höchstens (Erinnerungen)</span><input name="nachfassMax" type="number" min="1" max="5" step="1" inputmode="numeric" value="${esc(nachfassEinstellungen(b).max)}"></label>
      </div>
      <label class="feld"><span>Betreff</span><input name="nachfassBetreff" value="${esc(b.nachfassBetreff || '')}" placeholder="Unser Angebot {nummer}: {projekt}"></label>
      <label class="feld"><span>Text</span><textarea name="nachfassText" rows="9" placeholder="${esc(NACHFASS_TEXT_STANDARD)}">${esc(b.nachfassText || '')}</textarea></label>
      <p class="mute klein">Platzhalter: {anrede}, {nummer}, {datum}, {gueltig}, {betrag}, {projekt}, {link} (Absatz mit dem Angebotslink, falls einer offen ist), {telefon}, {absender}, {firma}. Leer = Standardtext. Erinnert wird nur bei Angeboten mit Status „versendet“, solange sie gültig sind und der Kunde eine E-Mail-Adresse hat – gezählt ab dem Versand bzw. der letzten Erinnerung oder deinem „✓ Nachgefasst“. Gesendet wird, sobald die Übersicht geöffnet ist und Google verbunden ist; sonst steht es unter „Braucht dich“. Je Angebot abschaltbar.</p>
      <div class="label">E-Mail-Signatur</div>
      <label class="feld"><span>Signatur unter allen E-Mails</span><select name="mailSignatur">${Object.entries(SIGNATUR_QUELLEN).map(([k, v]) => `<option value="${k}" ${(b.mailSignatur || 'gmail') === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      <label class="feld" id="sig-eigen" ${(b.mailSignatur || 'gmail') === 'eigen' ? '' : 'hidden'}><span>Eigene Signatur</span><textarea name="mailSignaturText" rows="6" placeholder="${esc(signaturAusBetrieb(b)?.text || 'Name\nFirma\nTelefon')}">${esc(b.mailSignaturText || '')}</textarea></label>
      <p class="mute klein">Gilt für Rechnungen und Antworten aus dem Postfach. Die Gmail-Signatur (mit Logo und Links) wird aus deinem Gmail-Konto gelesen, dafür muss das Postfach verbunden sein. Ändere sie in Gmail › Einstellungen › Signatur.</p>
      <button type="button" class="btn sekundaer block" id="sig-vorschau" style="margin-bottom:6px">Signatur ansehen</button>
      <div id="sig-box"></div>
      <div class="zahl-status ${mail.bereit() ? 'ok' : ''}" id="g-status"><span>${mail.bereit() ? '✓ Google verbunden' : 'Google nicht verbunden'}</span><b>${mail.bereit() ? 'Versand ohne Rückfrage möglich' : 'Wird beim ersten Senden abgefragt'}</b></div>
      ${mail.bereit() ? '' : '<button type="button" class="btn sekundaer block" id="g-verbinden" style="margin-bottom:14px">Mit Google verbinden</button>'}
      ${lexware.verfuegbar ? `<div class="label">Lexware Office</div>
      <label class="check"><input type="checkbox" name="autoLexware" ${b.autoLexware ? 'checked' : ''}> <span>Neue Rechnungen, Abschlags- und Stornorechnungen automatisch in Lexware buchen (mit PDF)</span></label>
      <p class="mute klein">Gebucht wird wie mit „In Lexware buchen“: als Ausgangsbeleg mit derselben Rechnungsnummer, der Kunde wird gesucht oder angelegt. Schon gebuchte Rechnungen werden nicht doppelt gebucht.</p>` : ''}
      <button class="btn block" type="submit">Speichern</button>
    </form>`;
  mail.vorbereiten().catch(() => {});
  view.querySelector('#g-verbinden')?.addEventListener('click', async () => {
    try { await mail.verbinden(); toast('Google verbunden', 'ok'); route(); } catch (err) { toast(err.message, 'fehler'); }
  });
  const sigWahl = view.querySelector('[name="mailSignatur"]');
  sigWahl.addEventListener('change', () => { view.querySelector('#sig-eigen').hidden = sigWahl.value !== 'eigen'; view.querySelector('#sig-box').innerHTML = ''; });
  view.querySelector('#sig-vorschau').addEventListener('click', async (ev) => {
    const box = view.querySelector('#sig-box');
    const knopf = ev.currentTarget;
    knopf.disabled = true;
    const vorher = { mailSignatur: betrieb.mailSignatur, mailSignaturText: betrieb.mailSignaturText };
    try {
      Object.assign(betrieb, { mailSignatur: sigWahl.value, mailSignaturText: view.querySelector('[name="mailSignaturText"]').value });
      if (sigWahl.value === 'gmail') await mail.gmailSignatur({ neu: true }).catch(() => null);
      const sig = await mailSignatur();
      const herkunft = { gmail: 'aus Gmail', firma: 'aus den Firmendaten', eigen: 'eigener Text' };
      box.innerHTML = sig
        ? `<p class="mute klein">Signatur ${esc(herkunft[sig.quelle] || '')}${sigWahl.value === 'gmail' && sig.quelle !== 'gmail' ? ' – die Gmail-Signatur war nicht lesbar (Postfach verbinden oder in Gmail eine Signatur anlegen)' : ''}:</p><iframe class="sig-vorschau" sandbox="" title="Signatur"></iframe>`
        : '<p class="mute klein">Keine Signatur.</p>';
      const fr = box.querySelector('iframe');
      if (fr) fr.srcdoc = `<!doctype html><meta charset="utf-8"><body style="font:14px/1.4 Arial,sans-serif;margin:8px;color:#222">-- <br>${sig.html}</body>`;
    } finally { Object.assign(betrieb, vorher); knopf.disabled = false; }
  });
  view.querySelector('#amf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    await speichereBetrieb({
      mailSignatur: SIGNATUR_QUELLEN[d.mailSignatur] ? d.mailSignatur : 'gmail', mailSignaturText: d.mailSignaturText || '',
      autoMail: AUTO_MAIL[d.autoMail] ? d.autoMail : 'aus', autoMailZugferd: !!d.autoMailZugferd,
      mailBetreff: d.mailBetreff || '', mailText: d.mailText || '',
      nachfassAuto: NACHFASS_MODI[d.nachfassAuto] ? d.nachfassAuto : 'aus',
      nachfassTage: nachfassEinstellungen({ nachfassTage: d.nachfassTage }).tage,
      nachfassMax: nachfassEinstellungen({ nachfassMax: d.nachfassMax }).max,
      nachfassBetreff: d.nachfassBetreff || '', nachfassText: d.nachfassText || '',
      ...(lexware.verfuegbar ? { autoLexware: !!d.autoLexware } : {}),
    });
    toast('Gespeichert', 'ok');
    geheZu('#/profil');
  });
}

// ---------------------------------------------------------------------------
// Schlusstext und Anhänge (AGB, Widerrufsbelehrung) je Beleg
// ---------------------------------------------------------------------------
let werkoraEinstellungen; // undefined = noch nicht geladen
async function aktuelleRechtstexte() {
  if (werkora.verfuegbar && werkoraEinstellungen === undefined) werkoraEinstellungen = await werkora.einstellungen();
  return rechtstexte(betrieb, werkoraEinstellungen || null);
}

/** Auswahlblock im Beleg-Sheet. fuer = 'angebot' | 'rechnung' | null (nur Anhänge). */
function texteBlock({ fuer, typ, beleg, kunde }) {
  const fest = fuer === 'rechnung' && typeof beleg?.schlusstext === 'string';
  const gewaehlt = fuer ? schlusstextIdFuerBeleg(betrieb, fuer, beleg) : '';
  const liste = fuer ? schlusstexteFuer(betrieb, fuer) : [];
  const wahl = anhangVorschlag({ betrieb, kunde, typ, beleg });
  const verbraucher = kunde && !kunde.firma;
  return `<details class="mehr-felder texte-wahl" data-texte ${fest ? 'data-fest' : ''}>
    <summary>Schlusstext & Anhänge <span class="mute klein" data-texte-info></span></summary>
    ${fuer ? `<label class="feld"><span>Schlusstext</span>
      <select name="schlusstext" ${fest ? 'disabled' : ''}>
        ${fest && gewaehlt === '' ? '<option value="" selected>Wie beim ersten Erstellen</option>' : ''}
        ${liste.map((t) => `<option value="${esc(t.id)}" ${t.id === gewaehlt ? 'selected' : ''}>${esc(t.titel)}${t.standard ? ' (Standard)' : ''}</option>`).join('')}
        <option value="${KEIN_SCHLUSSTEXT}" ${gewaehlt === KEIN_SCHLUSSTEXT ? 'selected' : ''}>Ohne Schlusstext</option>
      </select></label>
      <p class="mute klein schluss-vorschau" data-schluss-vorschau></p>
      ${fest ? '<p class="mute klein">Bei Rechnungen bleibt der Schlusstext nach dem ersten Erstellen fest, damit jede Kopie gleich aussieht.</p>' : ''}` : ''}
    <label class="check"><input type="checkbox" name="anhang-agb" ${wahl.agb ? 'checked' : ''}> <span>AGB als Anlage anhängen</span></label>
    <label class="check"><input type="checkbox" name="anhang-widerruf" ${wahl.widerruf ? 'checked' : ''}> <span>Widerrufsbelehrung mit Muster-Formular anhängen${verbraucher ? ' <span class="mute klein">(Privatkunde)</span>' : ''}</span></label>
    <p class="mute klein"><a href="#/texte">Texte bearbeiten</a></p>
  </details>`;
}

function bindeTexteBlock(s, fuer, beleg) {
  const box = s.querySelector('[data-texte]');
  if (!box) return;
  const info = () => {
    const w = leseTexteWahl(s);
    const teile = [];
    if (fuer) {
      const t = schlusstextFuerBeleg(betrieb, fuer, box.hasAttribute('data-fest') ? beleg : { schlusstextId: w.schlusstextId });
      const v = box.querySelector('[data-schluss-vorschau]');
      if (v) v.textContent = t ? `„${t}“` : 'Kein eigener Schlusstext.';
      if (!t) teile.push('ohne Schlusstext');
    }
    if (w.anhaenge.agb) teile.push('+ AGB');
    if (w.anhaenge.widerruf) teile.push('+ Widerruf');
    box.querySelector('[data-texte-info]').textContent = teile.length ? `· ${teile.join(' ')}` : '';
  };
  box.addEventListener('change', info);
  info();
}

function leseTexteWahl(s) {
  const box = s.querySelector('[data-texte]');
  return {
    schlusstextId: box?.querySelector('select[name="schlusstext"]')?.value || '',
    anhaenge: { agb: !!box?.querySelector('[name="anhang-agb"]')?.checked, widerruf: !!box?.querySelector('[name="anhang-widerruf"]')?.checked },
  };
}

/** Was ins PDF kommt: Schlusstext (undefined = Standardlogik) und Anhangseiten. */
async function texteFuerPdf(s, fuer, beleg) {
  const box = s.querySelector('[data-texte]');
  if (!box) return { anhaenge: [] };
  const w = leseTexteWahl(s);
  const anhaenge = anhangSeiten(w.anhaenge, await aktuelleRechtstexte());
  if (!fuer) return { anhaenge, wahl: w };
  const fest = box.hasAttribute('data-fest');
  return { anhaenge, wahl: w, schlusstext: schlusstextFuerBeleg(betrieb, fuer, fest ? beleg : { schlusstextId: w.schlusstextId }) };
}

function mitBeleg(p, dok, aendern) {
  if (p.rechnung?.nummer === dok.nummer) return { ...p, rechnung: aendern(p.rechnung) };
  return { ...p, abschlaege: (p.abschlaege || []).map((a) => (a.nummer === dok.nummer ? aendern(a) : a)) };
}
const belegAus = (p, nummer) => (p.rechnung?.nummer === nummer ? p.rechnung : (p.abschlaege || []).find((a) => a.nummer === nummer));

// ---------------------------------------------------------------------------
// Mahnwesen
// ---------------------------------------------------------------------------
function mahnDialog(p, dok, kunde) {
  const bisher = dok.mahnungen || [];
  const naechste = Math.min(3, (bisher.at(-1)?.stufe || 0) + 1);
  const offen = Math.round((belegBetraege(dok).zahlbetrag - gutschriftSumme(p, dok.nummer)) * 100) / 100;
  const satz = verzugszinssatz(betrieb, kunde);
  const s = sheet(`
    <h3>Mahnen: ${esc(dok.nummer)}</h3>
    <p class="mute" style="margin-top:-8px">Offen ${esc(formatEuro(offen))} · fällig seit ${esc(formatDatum(dok.faelligAm))}${bisher.length ? ` · zuletzt ${esc(bisher.at(-1).titel)} vom ${esc(formatDatum(bisher.at(-1).datum))}` : ''}</p>
    <form id="mf">
      <label class="feld"><span>Stufe</span><select name="stufe">${MAHNSTUFEN.map((m) => `<option value="${m.stufe}" ${m.stufe === naechste ? 'selected' : ''}>${esc(m.titel)}</option>`).join('')}</select></label>
      <div class="reihe">
        <label class="feld"><span>${kunde?.firma ? 'Gebühr / Pauschale (€)' : 'Mahngebühr (€)'}</span><input name="gebuehr" type="number" min="0" step="0.01" inputmode="decimal" value="${vorschlagMahngebuehr(naechste, { betrieb, kunde, beleg: dok })}"></label>
        <label class="feld"><span>Neue Frist (Tage)</span><input name="fristTage" type="number" min="1" step="1" inputmode="numeric" value="${esc(betrieb.mahnFristTage ?? 7)}"></label>
      </div>
      <label class="check"><input type="checkbox" name="zinsen" ${bisher.length ? '' : 'disabled'}> <span>Verzugszinsen berechnen (${esc(formatMenge(satz))} % p. a.)${bisher.length ? ` ab ${esc(formatDatum(new Date(new Date(`${bisher[0].datum}T12:00:00`).getTime() + 86400000).toISOString()))}` : ' – erst ab der 2. Stufe, Verzug beginnt mit der ersten Mahnung'}</span></label>
      <p class="mute klein">${kunde?.firma ? 'Firmenkunde: einmalig 40 € Verzugspauschale (§ 288 Abs. 5 BGB) möglich, Zinsen 9 Prozentpunkte über dem Basiszins.' : 'Privatkunde: nur die tatsächlichen Kosten als Mahngebühr (meist 1–3 €), Zinsen 5 Prozentpunkte über dem Basiszins.'}</p>
      <button class="btn block" type="submit">Mahnung erstellen</button>
    </form>`);
  const form = s.querySelector('#mf');
  form.stufe.addEventListener('change', () => { form.gebuehr.value = vorschlagMahngebuehr(Number(form.stufe.value), { betrieb, kunde, beleg: dok }); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const d = formularDaten(form);
      const m = erstelleMahnung(dok, { betrieb, kunde, stufe: Number(d.stufe), gebuehr: d.gebuehr, zinsen: d.zinsen, fristTage: d.fristTage, gutschrift: gutschriftSumme(p, dok.nummer) });
      const neu = await speichereProjekt(mitBeleg(p, dok, (b) => ({ ...b, mahnungen: [...(b.mahnungen || []), m] })));
      toast(`${m.titel} erstellt`, 'ok');
      mahnungSheet(neu, belegAus(neu, dok.nummer), m, kunde);
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function mahnungSheet(p, dok, m, kunde) {
  pdfSheet({
    titel: `${m.titel} vom ${formatDatum(m.datum)}`,
    untertitel: `${dok.nummer} · ${formatEuro(m.gesamt)} · Frist ${formatDatum(m.frist)}`,
    kunde,
    erzeuge: async () => (await import('./pdf.js')).mahnungPdf({ projekt: p, betrieb, kunde, beleg: dok, mahnung: m }),
    mail: { betreff: `${m.titel} zur Rechnung ${dok.nummer}`, text: `Guten Tag,\n\nanbei erhalten Sie unsere ${m.titel} zur Rechnung ${dok.nummer}. Bitte überweisen Sie den offenen Betrag von ${formatEuro(m.gesamt)} bis zum ${formatDatum(m.frist)}.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}` },
  });
}

/** Einfaches Sheet: PDF senden, herunterladen oder per Mail vorbereiten. */
function pdfSheet({ titel, untertitel = '', kunde, erzeuge, mail, extra = '' }) {
  const s = sheet(`
    <h3>${esc(titel)}</h3>
    ${untertitel ? `<p class="mute" style="margin-top:-8px">${esc(untertitel)}</p>` : ''}
    <div class="stack">
      ${plattform.kannTeilen ? '<button type="button" class="btn block" data-a="teilen">Senden / Teilen …</button>' : ''}
      <button type="button" class="btn ${plattform.kannTeilen ? 'sekundaer' : ''} block" data-a="laden">PDF herunterladen</button>
      ${kunde?.email && plattform.kannMail && mail ? `<button type="button" class="btn sekundaer block" data-a="mail">E-Mail an ${esc(kunde.email)} vorbereiten</button>` : ''}
    </div>
    ${extra}`);
  bindeTexteBlock(s, null, null);
  s.querySelectorAll('[data-a]').forEach((btn) => btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const { blob, dateiname } = await erzeuge(s);
      if (btn.dataset.a === 'teilen') await plattform.teile(new File([blob], dateiname, { type: 'application/pdf' }), titel);
      else {
        await plattform.speichere(blob, dateiname);
        if (btn.dataset.a === 'mail') location.href = `mailto:${encodeURIComponent(kunde.email)}?subject=${encodeURIComponent(mail.betreff)}&body=${encodeURIComponent(mail.text)}`;
      }
    } catch (err) {
      if (err.code !== 'declined') toast(err.message || 'PDF fehlgeschlagen', 'fehler');
    } finally { btn.disabled = false; }
  }));
  const zu = s.closest('.sheet-bg');
  zu.addEventListener('click', (e) => { if (e.target === zu) route(); });
  return s;
}

// ---------------------------------------------------------------------------
// Regieberichte (Stundenlohnarbeiten mit Kundenunterschrift)
// ---------------------------------------------------------------------------
function regieAbschnitt(p) {
  const liste = [...(p.regieberichte || [])].sort((a, b) => b.datum.localeCompare(a.datum));
  if (!liste.length && p.rechnung) return '';
  const offen = liste.filter((r) => r.unterschrift && !r.abgerechnet);
  const marke = (r) => { const st = regieStatus(r); return `<span class="marke ${st === 'abgerechnet' ? 'grau' : st === 'unterschrieben' ? 'ok' : ''}">${st === 'unterschrieben' ? '✍ ' : ''}${esc(REGIE_STATUS_TEXT[st])}</span>`; };
  return `
    <h2 class="h2">Regieberichte <small>${liste.length ? `${esc(formatMenge(liste.reduce((s, r) => s + regieStunden(r), 0)))} Std.` : 'Stundenlohnarbeiten'}</small></h2>
    ${liste.length ? `<div class="karte">${liste.map((r) => `
      <button type="button" class="zeile" data-regie="${esc(r.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(formatDatum(r.datum))} · ${esc(regieKurz(r))} ${marke(r)}</span>
        <span class="zeile-sub">${esc(r.arbeiten.slice(0, 90))}${r.quelle === 'team' && r.erstelltVon ? ` · von ${esc(r.erstelltVon)}` : ''}</span></span>
        <span class="pfeil">›</span>
      </button>`).join('')}</div>` : '<p class="mute klein">Stunden und Material vor Ort festhalten und vom Kunden unterschreiben lassen – danach mit einem Tipp in die Rechnung übernehmen.</p>'}
    ${p.rechnung ? '' : '<button type="button" class="btn sekundaer block" id="regie-neu">✍ Regiebericht (Stunden & Material)</button>'}
    ${offen.length && !p.rechnung ? `<button type="button" class="btn block" id="regie-abrechnen" style="margin-top:8px">🧾 ${offen.length} unterschriebene${offen.length === 1 ? 'n Bericht' : ' Berichte'} abrechnen</button>` : ''}`;
}

function bindeRegie(p, kunde) {
  view.querySelector('#regie-neu')?.addEventListener('click', () => regieBearbeiten(p, kunde));
  view.querySelector('#regie-abrechnen')?.addEventListener('click', () => regieAbrechnenDialog(p));
  view.querySelectorAll('[data-regie]').forEach((b) => b.addEventListener('click', () => regieSheet(p, kunde, (p.regieberichte || []).find((r) => r.id === b.dataset.regie))));
}

async function regieBearbeiten(p, kunde, alt = null) {
  const [ma, preise] = await Promise.all([tafel.mitarbeiter().catch(() => []), store.list('preise').catch(() => [])]);
  const namen = [...new Set([...(p.mitarbeiterIds || []).map((id) => ma.find((m) => m.id === id)?.name), ...ma.filter((m) => !m.ausgeschieden).map((m) => m.name), meinName()].filter(Boolean))];
  const material = [...new Set([...preise.filter((x) => !x._geloescht).map((x) => x.bezeichnung), ...materialListe(p).map((m) => m.bezeichnung)].filter(Boolean))];
  const daten = await regieFormular({
    vorgabe: alt || {}, namen, material, ohneUnterschriftErlaubt: true,
    kundeName: kunde ? [kunde.vorname, kunde.nachname].filter(Boolean).join(' ') || kunde.firma || '' : '', ort: kunde?.ort || betrieb.ort || '',
  });
  if (!daten) return;
  try {
    const aktuell = await store.get('projekte', p.id) || p;
    const r = regiebericht(daten, { id: uid(), alt, erstelltVon: meinName() || betrieb.inhaber || '' });
    await speichereProjekt({ ...aktuell, regieberichte: [...(aktuell.regieberichte || []).filter((x) => x.id !== r.id), r] });
    schliesseSheet();
    toast(r.unterschrift ? `Regiebericht unterschrieben von ${r.unterschrift.name}` : 'Regiebericht gespeichert – noch nicht unterschrieben', 'ok');
    route({ scroll: window.scrollY });
  } catch (err) { toast(err.message, 'fehler'); }
}

function regieSheet(p, kunde, r) {
  if (!r) return;
  const st = regieStatus(r);
  const s = sheet(`
    <h3>Regiebericht vom ${esc(formatDatum(r.datum))}</h3>
    <p class="mute" style="margin-top:-8px">${esc(REGIE_STATUS_TEXT[st])}${r.unterschrift ? ` · ${esc(r.unterschrift.name)}, ${esc(formatDatum(r.unterschrift.datum))}` : ''}${r.erstelltVon ? ` · erfasst von ${esc(r.erstelltVon)}` : ''}${r.abgerechnet ? ` · übernommen am ${esc(formatDatum(r.abgerechnet.am))}` : ''}</p>
    <p class="text" style="white-space:pre-line">${esc(r.arbeiten)}</p>
    ${(r.lohn || []).length ? `<div class="label">Arbeitszeit · ${esc(formatMenge(regieStunden(r)))} Std.</div><div class="karte">${r.lohn.map((z) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(z.name)}</span></span><span>${esc(formatMenge(z.stunden))} Std.</span></div>`).join('')}</div>` : ''}
    ${(r.material || []).length ? `<div class="label">Material</div><div class="karte">${r.material.map((z) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(z.text)}</span></span><span>${esc(formatMenge(z.menge))} ${esc(z.einheit)}</span></div>`).join('')}</div>` : ''}
    ${r.unterschrift ? `<img class="regie-unterschrift" src="${esc(r.unterschrift.bild)}" alt="Unterschrift ${esc(r.unterschrift.name)}">` : ''}
    <div class="stack" style="margin-top:14px">
      <button type="button" class="btn block" data-r="pdf">📄 PDF für den Kunden</button>
      ${!r.unterschrift ? '<button type="button" class="btn block" data-r="unterschreiben">✍ Jetzt unterschreiben lassen</button>' : ''}
      ${!r.abgerechnet ? `<button type="button" class="btn sekundaer block" data-r="bearbeiten">✎ Bearbeiten${r.unterschrift ? ' (Unterschrift wird aufgehoben)' : ''}</button>` : ''}
      ${r.abgerechnet && !p.rechnung ? '<button type="button" class="btn sekundaer block" data-r="zurueck">↩ Übernahme zurücknehmen</button>' : ''}
      ${!r.abgerechnet ? '<button type="button" class="btn gefahr block" data-r="loeschen">Bericht löschen</button>' : ''}
    </div>`);
  const speichere = async (aendern, meldung) => {
    const aktuell = await store.get('projekte', p.id) || p;
    await speichereProjekt(aendern(aktuell));
    schliesseSheet();
    if (meldung) toast(meldung, 'ok');
    route({ scroll: window.scrollY });
  };
  s.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', async () => {
    const a = b.dataset.r;
    try {
      if (a === 'pdf') {
        pdfSheet({
          titel: 'Regiebericht', untertitel: `${formatDatum(r.datum)} · ${regieKurz(r)}`, kunde,
          erzeuge: async () => (await import('./pdf.js')).regiePdf({ projekt: p, betrieb, kunde, bericht: r }),
          mail: { betreff: `Regiebericht vom ${formatDatum(r.datum)} – ${anzeigeTitel(p)}`, text: `Guten Tag,\n\nanbei erhalten Sie den Regiebericht vom ${formatDatum(r.datum)} zu Ihrer Unterlage.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}` },
        });
      } else if (a === 'unterschreiben') {
        const u = await unterschreibenLassen({ titel: 'Regiebericht unterschreiben', text: regieZusammenfassung(r), name: kunde ? [kunde.vorname, kunde.nachname].filter(Boolean).join(' ') || kunde.firma || '' : '', ort: kunde?.ort || '' });
        if (!u) return;
        await speichere((x) => ({ ...x, regieberichte: (x.regieberichte || []).map((y) => (y.id === r.id ? { ...y, unterschrift: u, geaendertAm: new Date().toISOString() } : y)) }), `Unterschrieben von ${u.name}`);
      } else if (a === 'bearbeiten') {
        if (r.unterschrift && !(await bestaetigen('Beim Bearbeiten wird die Unterschrift des Kunden aufgehoben. Danach bitte erneut unterschreiben lassen.', { ja: 'Bearbeiten', gefahr: false }))) return;
        regieBearbeiten(p, kunde, { ...r, unterschrift: null });
      } else if (a === 'zurueck') {
        if (!(await bestaetigen('Die Positionen dieses Berichts (und gemeinsam übernommener Berichte) wieder aus der Kalkulation entfernen?', { ja: 'Zurücknehmen' }))) return;
        await speichere((x) => regieAbrechnungZurueck(x, r.id), 'Übernahme zurückgenommen');
      } else if (a === 'loeschen') {
        if (!(await bestaetigen(`Regiebericht vom ${formatDatum(r.datum)} löschen?`, { ja: 'Löschen' }))) return;
        await speichere((x) => ({ ...x, regieberichte: (x.regieberichte || []).filter((y) => y.id !== r.id) }), 'Regiebericht gelöscht');
      }
    } catch (err) { toast(err.message, 'fehler'); }
  }));
}

function regieAbrechnenDialog(p) {
  const offen = (p.regieberichte || []).filter((r) => r.unterschrift && !r.abgerechnet).sort((a, b) => a.datum.localeCompare(b.datum));
  const s = sheet(`
    <h3>Regieberichte abrechnen</h3>
    <p class="mute" style="margin-top:-8px">Die Stunden und das Material kommen als Positionen in die Kalkulation – danach wie gewohnt die Rechnung erstellen. Materialpreise kommen aus „Eigene Preise“; fehlende bitte nachtragen.</p>
    <form id="raf">
      <div class="karte">${offen.map((r) => `<label class="zeile check-zeile"><input type="checkbox" name="r" value="${esc(r.id)}" checked><span class="zeile-main"><span class="zeile-titel">${esc(formatDatum(r.datum))} · ${esc(regieKurz(r))}</span><span class="zeile-sub">${esc(r.arbeiten.slice(0, 80))}</span></span></label>`).join('')}</div>
      <label class="feld" style="margin-top:12px"><span>Stundensatz netto (€)</span><input name="satz" inputmode="decimal" value="${esc(String(betrieb.stundensatz || '').replace('.', ','))}" required></label>
      <button class="btn block" type="submit">In die Kalkulation übernehmen</button>
    </form>`);
  s.querySelector('#raf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ids = [...e.target.querySelectorAll('input[name="r"]:checked')].map((c) => c.value);
    const satz = Number(String(e.target.satz.value).replace(',', '.'));
    if (!(satz >= 0)) { toast('Stundensatz bitte als Zahl.', 'fehler'); return; }
    try {
      const [aktuell, preise] = await Promise.all([store.get('projekte', p.id), store.list('preise').catch(() => [])]);
      const { projekt, positionen, ohnePreis } = regieAbrechnen(aktuell || p, ids, { stundensatz: satz, preise, neueId: uid });
      await speichereProjekt(projekt);
      schliesseSheet();
      toast(`${positionen.length} Position${positionen.length === 1 ? '' : 'en'} übernommen${ohnePreis ? ` – bei ${ohnePreis} fehlt noch der Preis` : ''}`, ohnePreis ? 'fehler' : 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

// ---------------------------------------------------------------------------
// Abnahme
// ---------------------------------------------------------------------------
async function abnahmeDialog(p) {
  const kunde = await store.get('kunden', p.kundeId);
  const s = sheet(`
    <h3>Abnahme</h3>
    <p class="mute" style="margin-top:-8px">Gemeinsam mit dem Kunden die Arbeiten ansehen, offene Mängel notieren und unterschreiben lassen.</p>
    <form id="abf">
      <label class="feld"><span>Datum der Abnahme</span><input name="datum" type="date" value="${esc(heuteIso())}" required></label>
      <label class="feld"><span>Mängel / Restarbeiten (leer = keine)</span><textarea name="maengel" rows="4" placeholder="z. B. Abdeckung Steckdose Flur fehlt noch"></textarea></label>
      <label class="feld"><span>Mängel beseitigt bis (optional)</span><input name="frist" type="date"></label>
      <button class="btn block" type="submit">Weiter zur Unterschrift</button>
    </form>`);
  s.querySelector('#abf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    const u = await unterschreibenLassen({
      titel: 'Abnahme bestätigen',
      text: `Ich nehme die Leistungen „${anzeigeTitel(p)}“ ${d.maengel ? 'unter dem Vorbehalt der notierten Mängel' : 'ohne Vorbehalt'} ab.`,
      name: personName(kunde), ort: p.ort || kunde?.ort || '',
    });
    if (!u) return;
    const neu = await speichereProjekt(maengelAusAbnahme({ ...p, abnahme: { datum: d.datum || heuteIso(), maengel: d.maengel, frist: d.maengel ? d.frist : '', unterschrift: u } }, uid));
    toast('Abnahme gespeichert', 'ok');
    abnahmeSheet(neu);
  });
}

async function abnahmeSheet(p) {
  const kunde = await store.get('kunden', p.kundeId);
  const s = pdfSheet({
    titel: 'Abnahmeprotokoll',
    untertitel: `vom ${formatDatum(p.abnahme.datum)} · unterschrieben von ${p.abnahme.unterschrift?.name || ''}${p.abnahme.maengel ? ' · mit Mängeln' : ' · ohne Mängel'}`,
    kunde,
    erzeuge: async () => (await import('./pdf.js')).abnahmePdf({ projekt: p, betrieb, kunde }),
    mail: { betreff: `Abnahmeprotokoll ${anzeigeTitel(p)}`, text: `Guten Tag,\n\nanbei erhalten Sie das Abnahmeprotokoll vom ${formatDatum(p.abnahme.datum)}.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}` },
    extra: '<button type="button" class="btn gefahr block" id="abnahme-weg" style="margin-top:14px">Abnahme löschen</button>',
  });
  s.querySelector('#abnahme-weg').addEventListener('click', async () => {
    if (!(await bestaetigen('Abnahme mit Unterschrift löschen?', { ja: 'Löschen' }))) return;
    await speichereProjekt({ ...p, abnahme: null });
    route();
  });
}

// ---------------------------------------------------------------------------
// Prüfprotokolle (VDE 0100-600 / 0105-100)
// ---------------------------------------------------------------------------
const elektroBetrieb = () => !(betrieb.gewerke || []).length || (betrieb.gewerke || []).some((g) => /elektr/i.test(g));
const ZUSTAND_KURZ = { ok: 'i. O.', mangel: 'Mangel', entfaellt: 'entfällt' };

function pruefAbschnitt(p, folgen = []) {
  const liste = p.pruefungen || [];
  const gliste = p.geraetepruefungen || [];
  return `
    <h2 class="h2">Protokolle</h2>
    <div class="karte">
      ${folgen.map((f) => `<button type="button" class="zeile aufgabe aufgabe-wartung" data-folge="${esc(f.pr.id)}"><span class="aufgabe-icon" aria-hidden="true">🔁</span><span class="zeile-main"><span class="zeile-titel">${esc(f.folge.label)} ${f.ueberfaellig ? 'überfällig' : 'fällig'}</span><span class="zeile-sub">${esc([f.objekt, `${f.ueberfaellig ? 'seit' : 'am'} ${formatDatum(f.naechste)}`, f.geplant ? `📅 geplant ${formatDatum(f.geplant.datum)}${f.geplant.von ? ` ${f.geplant.von} Uhr` : ''}` : 'Termin planen oder Protokoll anlegen'].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></button>`).join('')}
      ${[...liste].sort((a, b) => String(b.datum).localeCompare(String(a.datum))).map((pr) => {
    const b = bewertePruefung(pr);
    return `<a class="zeile" href="#/p/${encodeURIComponent(p.id)}/pruefung/${encodeURIComponent(pr.id)}"><span class="aufgabe-icon" aria-hidden="true">🔌</span><span class="zeile-main"><span class="zeile-titel">${esc(ARTEN[pr.art]?.split(' (')[0] || 'Prüfung')} vom ${esc(formatDatum(pr.datum))}${pr.abgeschlossen ? ' ✍' : ''}</span><span class="zeile-sub">${esc([pr.anlage, `${(pr.stromkreise || []).length} Stromkreise`, pr.abgeschlossen ? (!b.bewertet && b.ok ? 'abgeschlossen' : b.ok ? 'ohne Mängel' : `${b.maengel.length} ${b.maengel.length === 1 ? 'Mangel' : 'Mängel'}`) : 'in Arbeit'].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></a>`;
  }).join('')}
      ${[...gliste].sort((a, b) => String(b.datum).localeCompare(String(a.datum))).map((gp) => {
    const z = bewerteGeraetepruefung(gp);
    return `<a class="zeile" href="#/p/${encodeURIComponent(p.id)}/geraete/${encodeURIComponent(gp.id)}"><span class="aufgabe-icon" aria-hidden="true">🔧</span><span class="zeile-main"><span class="zeile-titel">Geräteprüfung vom ${esc(formatDatum(gp.datum))}${gp.abgeschlossen ? ' ✍' : ''}</span><span class="zeile-sub">${esc([gp.bereich, `${(gp.geraete || []).length} Geräte`, gp.abgeschlossen ? `${z.ok} bestanden${z.mangel ? `, ${z.mangel} nicht bestanden` : ''}` : 'in Arbeit'].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></a>`;
  }).join('')}
      ${protokollZeilen(p)}
      <button type="button" class="zeile" id="protokoll-neu"><span class="aufgabe-icon" aria-hidden="true">＋</span><span class="zeile-main"><span class="zeile-titel">Neues Protokoll</span><span class="zeile-sub">${elektroBetrieb() ? 'Prüfprotokoll, Geräteprüfung, Abnahme, Aufmaß …' : 'Abnahme, Aufmaß, Prüf- und Übergabeprotokolle für dein Gewerk'}</span></span><span class="pfeil">›</span></button>
    </div>`;
}

async function pruefNeuDialog(p) {
  const projekte = await store.list('projekte');
  const frueher = [...(p.pruefungen || []).map((pr) => ({ projekt: p, pr })).filter(({ pr }) => (pr.stromkreise || []).length),
    ...fruehereProtokolle(projekte.filter((x) => x.id !== p.id), { kundeId: p.kundeId })];
  const s = sheet(`
    <h3>Neues Prüfprotokoll</h3>
    <form id="pn">
      <label class="feld"><span>Art der Prüfung</span><select name="art">${Object.entries(ARTEN).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></label>
      <label class="feld"><span>Anlage / Bereich</span><input name="anlage" placeholder="z. B. Einfamilienhaus, UV Keller" value="${esc(p.ort || '')}"></label>
      ${frueher.length ? `<label class="feld"><span>Stromkreise übernehmen aus</span><select name="vorlage"><option value="">– nicht übernehmen –</option>${frueher.map(({ projekt, pr }, i) => `<option value="${i}" ${i === 0 ? 'selected' : ''}>${esc(`${formatDatum(pr.datum)} · ${pr.anlage || anzeigeTitel(projekt)} · ${(pr.stromkreise || []).length} Stromkreise`)}</option>`).join('')}</select></label>
        <p class="mute klein" style="margin-top:-6px">Stromkreise, Netzform und Messgerät werden ohne Messwerte übernommen.</p>` : ''}
      <button class="btn block" type="submit">Anlegen</button>
    </form>`);
  s.querySelector('#pn').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    const vorlage = d.vorlage !== undefined && d.vorlage !== '' ? frueher[Number(d.vorlage)]?.pr : null;
    const pr = neuePruefung({ id: uid(), datum: heuteIso(), pruefer: betrieb.inhaber || '', anlage: d.anlage, art: d.art, vorlage, idFn: uid });
    if (vorlage) pr.art = d.art;
    try {
      await speichereProjekt({ ...p, pruefungen: [...(p.pruefungen || []), pr] });
      schliesseSheet();
      geheZu(`#/p/${p.id}/pruefung/${pr.id}`);
    } catch (err) { if (err.code !== 'konflikt') toast(err.message, 'fehler'); }
  });
}

const skKurz = (sk) => [sk.schutz && sk.in ? `${sk.schutz}${sk.in}` : '', sk.rcd ? `RCD ${sk.rcd} mA` : '', sk.zs ? `Zs ${sk.zs} Ω` : '', sk.riso ? `Riso ${sk.riso} MΩ` : '', sk.ta ? `${sk.ta} ms` : ''].filter(Boolean).join(' · ');
const STATUS_MARKE = { ok: '<span class="pr-marke ok">✓ i. O.</span>', mangel: '<span class="pr-marke mangel">⚠ Mangel</span>', offen: '<span class="pr-marke offen">offen</span>' };

async function renderPruefung(id, prId) {
  let p = await ladeProjekt(id);
  const pr0 = (p.pruefungen || []).find((x) => x.id === prId);
  if (!pr0) { plattform.ersetze(`#/p/${id}`); return; }
  const kunde = p.kundeId ? await store.get('kunden', p.kundeId) : null;
  const pr = () => p.pruefungen.find((x) => x.id === prId);
  let kette = Promise.resolve();
  const aendere = (fn, { neuZeichnen = false } = {}) => {
    kette = kette.then(async () => {
      const neuPr = fn({ ...pr() });
      p = await speichereProjekt({ ...p, pruefungen: p.pruefungen.map((x) => (x.id === prId ? neuPr : x)) });
      if (neuZeichnen) zeichne();
      else zeichneBewertung();
    }).catch((err) => { if (err.code !== 'konflikt') toast(err.message, 'fehler'); });
    return kette;
  };
  const auswahl = (name, wert, optionen) => `<select name="${name}">${optionen.map(([k, t]) => `<option value="${esc(k)}" ${String(wert ?? '') === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const zustand = (prefix, key, wert) => auswahl(`${prefix}${key}`, wert, [['', '–'], ['ok', 'i. O.'], ['mangel', 'Mangel'], ['entfaellt', 'entfällt']]);

  function zeichneBewertung() {
    const b = bewertePruefung(pr());
    const box = view.querySelector('#pr-ergebnis');
    if (box) {
      box.className = `karte pr-ergebnis ${b.ok ? 'ok' : 'mangel'}`;
      box.innerHTML = `<b>${b.ok ? (b.offen ? 'Bisher keine Mängel' : 'Keine Mängel festgestellt') : `${b.maengel.length} ${b.maengel.length === 1 ? 'Mangel' : 'Mängel'} festgestellt`}</b>
        <span class="mute klein">${b.besichtigt} von ${BESICHTIGUNG.length} Besichtigungspunkten · ${(pr().stromkreise || []).length} Stromkreise${b.offen ? ` · ${b.offen} ohne Messwerte` : ''}</span>
        ${b.maengel.length ? `<ul>${b.maengel.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}`;
    }
    view.querySelectorAll('[data-sk]').forEach((el) => {
      const x = b.stromkreise.find((s) => s.sk.id === el.dataset.sk);
      const marke = el.querySelector('.pr-status');
      if (x && marke) marke.innerHTML = STATUS_MARKE[x.b.status];
    });
  }

  function zeichne() {
    const x = pr();
    const zu = !!x.abgeschlossen;
    const b = bewertePruefung(x);
    view.innerHTML = `${kopf({ zurueck: `#/p/${encodeURIComponent(id)}` })}
      <h1 class="h1">Prüfprotokoll</h1>
      <p class="mute" style="margin-top:-12px">${esc(anzeigeTitel(p))}${kunde ? ` · ${esc(kundenName(kunde))}` : ''}</p>
      ${zu ? `<div class="karte pr-zu"><p>✍ Abgeschlossen am ${esc(formatDatum(x.unterschrift?.datum || x.datum))} von ${esc(x.unterschrift?.name || x.pruefer)}. Zum Ändern wieder öffnen.</p>
        <div class="stack"><button type="button" class="btn block" id="pr-pdf">📄 Protokoll als PDF</button><button type="button" class="btn sekundaer block" id="pr-oeffnen">Wieder öffnen</button></div></div>` : ''}
      <form id="prf"><fieldset ${zu ? 'disabled' : ''} class="pr-fs">
        <h2 class="h2">Allgemein</h2>
        <div class="karte pr-karte">
          <label class="feld"><span>Art der Prüfung</span>${auswahl('art', x.art, Object.entries(ARTEN))}</label>
          <div class="reihe">
            <label class="feld"><span>Prüfdatum</span><input name="datum" type="date" value="${esc(x.datum)}"></label>
            <label class="feld"><span>Prüfer (Elektrofachkraft)</span><input name="pruefer" value="${esc(x.pruefer)}"></label>
          </div>
          <label class="feld"><span>Anlage / Bereich</span><input name="anlage" value="${esc(x.anlage)}"></label>
          <div class="reihe">
            <label class="feld"><span>Netzform</span>${auswahl('netz', x.netz, NETZFORMEN.map((n) => [n, n]))}</label>
            <label class="feld"><span>Nennspannung</span><input name="spannung" value="${esc(x.spannung)}"></label>
          </div>
          <label class="feld"><span>Netzbetreiber (optional)</span><input name="netzbetreiber" value="${esc(x.netzbetreiber)}"></label>
          <div class="reihe">
            <label class="feld"><span>Messgerät (Fabrikat, Typ)</span><input name="messgeraet" value="${esc(x.messgeraet)}"></label>
            <label class="feld"><span>kalibriert bis</span><input name="kalibriertBis" type="date" value="${esc(x.kalibriertBis)}"></label>
          </div>
        </div>
        <h2 class="h2">Besichtigung ${zu ? '' : '<button type="button" class="btn sekundaer klein-btn" id="b-alle">Rest i. O.</button>'}</h2>
        <div class="karte pr-karte">${BESICHTIGUNG.map(([k, t]) => `<label class="pr-punkt"><span>${esc(t)}</span>${zustand('b_', k, x.besichtigung?.[k])}</label>`).join('')}</div>
        <h2 class="h2">Erprobung</h2>
        <div class="karte pr-karte">${ERPROBUNG.map(([k, t]) => `<label class="pr-punkt"><span>${esc(t)}</span>${zustand('e_', k, x.erprobung?.[k])}</label>`).join('')}</div>
        <h2 class="h2">Messungen an der Anlage</h2>
        <div class="karte pr-karte"><div class="reihe">
          <label class="feld"><span>Schutzpotentialausgleich (Ω)</span><input name="potentialausgleich" inputmode="decimal" value="${esc(x.potentialausgleich)}" placeholder="z. B. 0,12"></label>
          <label class="feld"><span>Erdungswiderstand R<sub>A</sub> (Ω)${x.netz === 'TT' ? '' : ' – nur TT'}</span><input name="erdung" inputmode="decimal" value="${esc(x.erdung)}"></label>
        </div></div>
      </fieldset></form>
      <h2 class="h2">Stromkreise <small>${(x.stromkreise || []).length}</small></h2>
      <div class="karte">${(x.stromkreise || []).map((sk, i) => {
    const bb = b.stromkreise[i].b;
    return `<button type="button" class="zeile" data-sk="${esc(sk.id)}" ${zu ? 'disabled' : ''}><span class="zeile-main"><span class="zeile-titel">${esc(sk.nr || String(i + 1))} ${esc(sk.bezeichnung || 'Stromkreis')}</span><span class="zeile-sub">${esc(skKurz(sk) || 'noch keine Werte')}</span></span><span class="pr-status">${STATUS_MARKE[bb.status]}</span></button>`;
  }).join('') || '<p class="mute" style="padding:12px">Noch keine Stromkreise.</p>'}</div>
      ${zu ? '' : '<button type="button" class="btn sekundaer block" id="sk-neu" style="margin-top:10px">＋ Stromkreis</button>'}
      <h2 class="h2">Ergebnis</h2>
      <div id="pr-ergebnis"></div>
      <form id="prf2"><fieldset ${zu ? 'disabled' : ''} class="pr-fs">
        <label class="feld"><span>Mängel / Bemerkungen fürs Protokoll</span><textarea name="maengel" rows="4" placeholder="Leer = festgestellte Mängel werden automatisch aufgeführt">${esc(x.maengel)}</textarea></label>
        <label class="feld"><span>Nächste Prüfung empfohlen</span><input name="naechste" type="date" value="${esc(x.naechste)}"></label>
        ${zu ? '' : `<div class="chip-reihe" style="margin:-4px 0 12px">${[1, 2, 4].map((j) => `<button type="button" class="chip" data-jahre="${j}">in ${j} Jahr${j === 1 ? '' : 'en'}</button>`).join('')}</div>`}
      </fieldset></form>
      ${zu ? '' : `<p class="mute klein">Die Bewertung ist eine Hilfe aus üblichen Grenzwerten (R<sub>iso</sub> ≥ 1 MΩ, Z<sub>s</sub> ≤ ⅔ · U<sub>0</sub>/I<sub>a</sub>, RCD ≤ 300 ms, U<sub>B</sub> ≤ 50 V). Maßgeblich ist dein Urteil als Elektrofachkraft.</p>
        <div class="stack"><button type="button" class="btn block" id="pr-fertig">✍ Prüfung abschließen und unterschreiben</button>
        <button type="button" class="btn gefahr block" id="pr-weg">Protokoll löschen</button></div>`}`;
    zeichneBewertung();

    const formWerte = () => {
      const d = { ...formularDaten(view.querySelector('#prf')), ...formularDaten(view.querySelector('#prf2')) };
      const besichtigung = {};
      const erprobung = {};
      for (const [k] of BESICHTIGUNG) if (d[`b_${k}`]) besichtigung[k] = d[`b_${k}`];
      for (const [k] of ERPROBUNG) if (d[`e_${k}`]) erprobung[k] = d[`e_${k}`];
      return {
        art: d.art, datum: d.datum, pruefer: d.pruefer, anlage: d.anlage, netz: d.netz, spannung: d.spannung, netzbetreiber: d.netzbetreiber,
        messgeraet: d.messgeraet, kalibriertBis: d.kalibriertBis, potentialausgleich: d.potentialausgleich, erdung: d.erdung,
        maengel: d.maengel, naechste: d.naechste, besichtigung, erprobung,
      };
    };
    if (!zu) {
      view.querySelectorAll('#prf, #prf2').forEach((f) => f.addEventListener('change', () => aendere((alt) => ({ ...alt, ...formWerte() }))));
      view.querySelector('#b-alle').addEventListener('click', () => {
        view.querySelectorAll('#prf select[name^="b_"]').forEach((s) => { if (!s.value) s.value = 'ok'; });
        aendere((alt) => ({ ...alt, ...formWerte() }));
      });
      view.querySelectorAll('[data-jahre]').forEach((btn) => btn.addEventListener('click', () => {
        view.querySelector('[name="naechste"]').value = naechsterTermin(view.querySelector('[name="datum"]').value || heuteIso(), Number(btn.dataset.jahre));
        aendere((alt) => ({ ...alt, ...formWerte() }));
      }));
      view.querySelectorAll('[data-sk]').forEach((el) => el.addEventListener('click', () => stromkreisSheet(pr().stromkreise.findIndex((s) => s.id === el.dataset.sk))));
      view.querySelector('#sk-neu').addEventListener('click', () => stromkreisSheet(-1));
      view.querySelector('#pr-weg').addEventListener('click', async () => {
        if (!(await bestaetigen('Prüfprotokoll mit allen Messwerten löschen?', { ja: 'Löschen' }))) return;
        await kette;
        await speichereProjekt({ ...p, pruefungen: p.pruefungen.filter((y) => y.id !== prId) });
        geheZu(`#/p/${id}`);
      });
      view.querySelector('#pr-fertig').addEventListener('click', async () => {
        await aendere((alt) => ({ ...alt, ...formWerte() }));
        const bb = bewertePruefung(pr());
        if (bb.offen && !(await bestaetigen(`${bb.offen} Stromkreis${bb.offen === 1 ? ' hat' : 'e haben'} noch keine Messwerte. Trotzdem abschließen?`, { ja: 'Abschließen', gefahr: false }))) return;
        const u = await unterschreibenLassen({
          titel: 'Prüfung abschließen',
          text: `Ich habe die Anlage „${pr().anlage || anzeigeTitel(p)}“ am ${formatDatum(pr().datum)} geprüft. Ergebnis: ${bb.ok ? 'keine Mängel festgestellt' : `${bb.maengel.length} Mängel festgestellt`}.`,
          name: pr().pruefer || betrieb.inhaber || '', ort: p.ort || betrieb.ort || '',
        });
        if (!u) return;
        await aendere((alt) => ({ ...alt, abgeschlossen: true, unterschrift: u }), { neuZeichnen: true });
        toast('Prüfung abgeschlossen', 'ok');
        pdfAnzeigen();
      });
    } else {
      view.querySelector('#pr-pdf').addEventListener('click', pdfAnzeigen);
      view.querySelector('#pr-oeffnen').addEventListener('click', async () => {
        if (!(await bestaetigen('Protokoll wieder öffnen? Die Unterschrift wird dabei entfernt.', { ja: 'Öffnen', gefahr: false }))) return;
        aendere((alt) => ({ ...alt, abgeschlossen: false, unterschrift: null }), { neuZeichnen: true });
      });
    }
  }

  function pdfAnzeigen() {
    const x = pr();
    const bb = bewertePruefung(x);
    pdfSheet({
      titel: 'Prüfprotokoll',
      untertitel: `${ARTEN[x.art] || ''} · ${formatDatum(x.datum)} · ${bb.ok ? 'ohne Mängel' : `${bb.maengel.length} ${bb.maengel.length === 1 ? 'Mangel' : 'Mängel'}`}`,
      kunde,
      erzeuge: async () => (await import('./pdf.js')).pruefprotokollPdf({ projekt: p, pr: x, betrieb, kunde }),
      mail: { betreff: `Prüfprotokoll ${x.anlage || anzeigeTitel(p)}`, text: `Guten Tag,\n\nanbei erhalten Sie das Prüfprotokoll Ihrer elektrischen Anlage vom ${formatDatum(x.datum)}.${x.naechste ? ` Die nächste Prüfung empfehlen wir bis ${formatDatum(x.naechste)}.` : ''}\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}` },
    });
  }

  function stromkreisSheet(index) {
    const liste = pr().stromkreise || [];
    const vorhanden = index >= 0;
    const letzter = liste.at(-1);
    const sk = vorhanden ? liste[index] : neuerStromkreis(letzter ? { ...letzter, nr: naechsteNr(letzter.nr, liste.length), bezeichnung: '' } : { nr: '1' }, uid);
    const feld = (name, label, { einheit = '', breit = false, ph = '' } = {}) => `<label class="feld ${breit ? '' : 'pr-mess'}"><span>${label}${einheit ? ` <small>(${einheit})</small>` : ''}</span><input name="${name}" inputmode="decimal" value="${esc(sk[name] ?? '')}" placeholder="${esc(ph)}" autocomplete="off"></label>`;
    const s = sheet(`
      <h3>${vorhanden ? 'Stromkreis' : 'Neuer Stromkreis'}</h3>
      <form id="skf">
        <div class="reihe nr-reihe"><label class="feld pr-nr"><span>Nr.</span><input name="nr" value="${esc(sk.nr)}"></label>
          <label class="feld"><span>Bezeichnung</span><input name="bezeichnung" value="${esc(sk.bezeichnung)}" placeholder="z. B. Küche Steckdosen"></label></div>
        <div class="reihe drei"><label class="feld"><span>Leitung</span><input name="leitung" value="${esc(sk.leitung)}"></label>
          <label class="feld pr-mess"><span>Adern</span><input name="adern" inputmode="numeric" value="${esc(sk.adern)}"></label>
          <label class="feld pr-mess"><span>mm²</span><input name="querschnitt" inputmode="decimal" value="${esc(sk.querschnitt)}"></label></div>
        <div class="reihe vier"><label class="feld pr-mess"><span>Schutz</span>${auswahl('schutz', sk.schutz, SCHUTZ.map((x) => [x, x]))}</label>
          <label class="feld pr-mess"><span>I<sub>n</sub> (A)</span><input name="in" inputmode="decimal" value="${esc(sk.in)}"></label>
          <label class="feld pr-mess"><span>I<sub>Δn</sub> (mA)</span><input name="rcd" inputmode="decimal" value="${esc(sk.rcd)}" placeholder="ohne"></label>
          <label class="feld pr-mess"><span>RCD-Typ</span>${auswahl('rcdTyp', sk.rcdTyp, RCD_TYPEN.map((x) => [x, x]))}</label></div>
        <label class="check"><input type="checkbox" name="selv" ${sk.selv ? 'checked' : ''}> <span>SELV/PELV (Kleinspannung, R<sub>iso</sub> ≥ 0,5 MΩ)</span></label>
        <div class="label" style="margin-top:12px"><span>Messwerte</span></div>
        <div class="reihe drei">${feld('rpe', 'R<sub>PE</sub>', { einheit: 'Ω' })}${feld('riso', 'R<sub>iso</sub>', { einheit: 'MΩ', ph: '>299' })}${feld('zs', 'Z<sub>s</sub>', { einheit: 'Ω' })}</div>
        <div class="reihe drei">${feld('ta', 't<sub>A</sub>', { einheit: 'ms' })}${feld('ia', 'I<sub>Δ</sub>', { einheit: 'mA' })}${feld('ub', 'U<sub>B</sub>', { einheit: 'V' })}</div>
        <div id="sk-bew" class="sk-bew"></div>
        <label class="feld"><span>Urteil</span>${auswahl('urteil', sk.urteil, [['', 'automatisch aus den Messwerten'], ['ok', 'in Ordnung (von Hand)'], ['mangel', 'Mangel (von Hand)']])}</label>
        <div class="stack">
          <button class="btn block" type="submit">Speichern</button>
          <button class="btn sekundaer block" type="submit" data-weiter>Speichern + nächster Stromkreis</button>
          ${vorhanden ? '<button type="button" class="btn gefahr block" id="sk-weg">Stromkreis löschen</button>' : ''}
        </div>
      </form>`);
    const form = s.querySelector('#skf');
    const werte = () => {
      const d = formularDaten(form);
      return { ...sk, ...d, selv: !!d.selv };
    };
    const zeigeBew = () => {
      const bb = bewerteStromkreis(werte(), { u0: Number(pr().u0) || 230 });
      const g = zsGrenze(werte(), { u0: Number(pr().u0) || 230 });
      s.querySelector('#sk-bew').innerHTML = `${STATUS_MARKE[bb.status]}${bb.ik ? ` <span class="mute klein">I<sub>k</sub> ≈ ${esc(formatMenge(Math.round(bb.ik)))} A</span>` : ''}${g ? ` <span class="mute klein">· Z<sub>s</sub> zulässig ≤ ${esc(formatMenge(Math.round(g.zsMess * 100) / 100))} Ω</span>` : ''}
        ${bb.meldungen.map((m) => `<div class="sk-meldung ${m.art}">${m.art === 'mangel' ? '⚠' : 'ℹ'} ${esc(m.text)}</div>`).join('')}`;
    };
    form.addEventListener('input', zeigeBew);
    zeigeBew();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const weiter = !!e.submitter?.hasAttribute('data-weiter');
      const neu = werte();
      schliesseSheet();
      await aendere((alt) => {
        const sks = [...(alt.stromkreise || [])];
        const i = sks.findIndex((y) => y.id === neu.id);
        if (i >= 0) sks[i] = neu; else sks.push(neu);
        return { ...alt, stromkreise: sks };
      }, { neuZeichnen: true });
      if (weiter) stromkreisSheet(-1);
    });
    s.querySelector('#sk-weg')?.addEventListener('click', async () => {
      if (!(await bestaetigen('Stromkreis löschen?', { ja: 'Löschen' }))) return;
      schliesseSheet();
      aendere((alt) => ({ ...alt, stromkreise: alt.stromkreise.filter((y) => y.id !== sk.id) }), { neuZeichnen: true });
    });
    s.querySelector('[name="bezeichnung"]').focus();
  }

  zeichne();
}

/** Nächste Stromkreisnummer: "F3" → "F4", "1.2" → "1.3", sonst laufende Nummer. */
function naechsteNr(nr, anzahl) {
  const m = /^(.*?)(\d+)$/.exec(String(nr || ''));
  return m ? `${m[1]}${Number(m[2]) + 1}` : String(anzahl + 1);
}

const dateiName = (t) => String(t || '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80);

// ---------------------------------------------------------------------------
// Geräteprüfung (DIN EN 50699 / VDE 0702, DIN EN 50678 / VDE 0701)
// ---------------------------------------------------------------------------
const G_MARKE = { ok: '<span class="pr-marke ok">✓ bestanden</span>', mangel: '<span class="pr-marke mangel">⚠ nicht bestanden</span>', offen: '<span class="pr-marke offen">offen</span>', fehlt: '<span class="pr-marke offen">ausgemustert</span>' };

async function geraeteNeuDialog(p) {
  const projekte = await store.list('projekte');
  const frueher = [...(p.geraetepruefungen || []).filter((gp) => (gp.geraete || []).length).map((gp) => ({ projekt: p, gp })),
    ...fruehereGeraetepruefungen(projekte.filter((x) => x.id !== p.id), { kundeId: p.kundeId })];
  const s = sheet(`
    <h3>Neue Geräteprüfung</h3>
    <p class="mute" style="margin-top:-8px">Ortsveränderliche Geräte (Bohrmaschinen, Verlängerungen, Kaffeemaschinen …) prüfen, Prüfplaketten drucken, an die nächste Prüfung erinnern.</p>
    <form id="gn">
      <label class="feld"><span>Art der Prüfung</span><select name="art">${Object.entries(G_ARTEN).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></label>
      <label class="feld"><span>Bereich / Standort</span><input name="bereich" placeholder="z. B. Büro 1. OG, Werkstatt"></label>
      ${frueher.length ? `<label class="feld"><span>Geräte übernehmen aus</span><select name="vorlage"><option value="">– nicht übernehmen –</option>${frueher.map(({ projekt, gp }, i) => `<option value="${i}" ${i === 0 ? 'selected' : ''}>${esc(`${formatDatum(gp.datum)} · ${gp.bereich || anzeigeTitel(projekt)} · ${(gp.geraete || []).length} Geräte`)}</option>`).join('')}</select></label>
        <p class="mute klein" style="margin-top:-6px">Gerätedaten werden ohne Messwerte übernommen, ausgemusterte Geräte nicht.</p>` : ''}
      <button class="btn block" type="submit">Anlegen</button>
    </form>`);
  s.querySelector('#gn').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    const vorlage = d.vorlage !== undefined && d.vorlage !== '' ? frueher[Number(d.vorlage)]?.gp : null;
    const gp = neueGeraetepruefung({ id: uid(), datum: heuteIso(), pruefer: betrieb.inhaber || '', art: d.art, bereich: d.bereich, vorlage, idFn: uid });
    try {
      await speichereProjekt({ ...p, geraetepruefungen: [...(p.geraetepruefungen || []), gp] });
      schliesseSheet();
      geheZu(`#/p/${p.id}/geraete/${gp.id}`);
    } catch (err) { if (err.code !== 'konflikt') toast(err.message, 'fehler'); }
  });
}

async function renderGeraetepruefung(id, gpId) {
  let p = await ladeProjekt(id);
  if (!(p.geraetepruefungen || []).some((x) => x.id === gpId)) { plattform.ersetze(`#/p/${id}`); return; }
  const kunde = p.kundeId ? await store.get('kunden', p.kundeId) : null;
  const gp = () => p.geraetepruefungen.find((x) => x.id === gpId);
  let filter = '';
  let kette = Promise.resolve();
  const aendere = (fn, { neuZeichnen = false } = {}) => {
    kette = kette.then(async () => {
      const neu = fn({ ...gp() });
      p = await speichereProjekt({ ...p, geraetepruefungen: p.geraetepruefungen.map((x) => (x.id === gpId ? neu : x)) });
      if (neuZeichnen) zeichne();
    }).catch((err) => { if (err.code !== 'konflikt') toast(err.message, 'fehler'); });
    return kette;
  };
  const auswahl = (name, wert, optionen) => `<select name="${name}">${optionen.map(([k, t]) => `<option value="${esc(k)}" ${String(wert ?? '') === String(k) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const passt = (g) => !filter || normalisiereSuche(`${g.nr} ${g.bezeichnung} ${g.hersteller} ${g.typ} ${g.standort} ${g.seriennr}`).includes(normalisiereSuche(filter));

  function liste() {
    const z = bewerteGeraetepruefung(gp());
    const box = view.querySelector('#g-liste');
    const zu = !!gp().abgeschlossen;
    const sichtbar = z.geraete.filter(({ g }) => passt(g));
    box.innerHTML = sichtbar.map(({ g, b }) => `<button type="button" class="zeile" data-g="${esc(g.id)}" ${zu ? 'disabled' : ''}><span class="zeile-main"><span class="zeile-titel">${esc(g.nr ? `${g.nr} · ` : '')}${esc(g.bezeichnung || 'Gerät')}</span><span class="zeile-sub">${esc([[g.hersteller, g.typ].filter(Boolean).join(' '), g.standort, `SK ${g.schutzklasse}`].filter(Boolean).join(' · '))}</span></span>${G_MARKE[b.status]}</button>`).join('')
      || `<p class="mute" style="padding:12px">${(gp().geraete || []).length ? 'Kein Gerät passt zur Suche.' : 'Noch keine Geräte.'}</p>`;
    box.querySelectorAll('[data-g]').forEach((el) => el.addEventListener('click', () => geraetSheet(gp().geraete.findIndex((x) => x.id === el.dataset.g))));
    view.querySelector('#g-zahlen').innerHTML = `<span class="pr-marke ok">${z.ok} bestanden</span> <span class="pr-marke mangel">${z.mangel} nicht bestanden</span> <span class="pr-marke offen">${z.offen} offen</span>${z.fehlt ? ` <span class="pr-marke offen">${z.fehlt} ausgemustert</span>` : ''}${z.naechste ? ` <span class="mute klein">· nächste Prüfung ab ${esc(formatDatum(z.naechste))}</span>` : ''}`;
  }

  function zeichne() {
    const x = gp();
    const zu = !!x.abgeschlossen;
    view.innerHTML = `${kopf({ zurueck: `#/p/${encodeURIComponent(id)}` })}
      <h1 class="h1">Geräteprüfung</h1>
      <p class="mute" style="margin-top:-12px">${esc(anzeigeTitel(p))}${kunde ? ` · ${esc(kundenName(kunde))}` : ''}</p>
      ${zu ? `<div class="karte pr-zu"><p>✍ Abgeschlossen am ${esc(formatDatum(x.unterschrift?.datum || x.datum))} von ${esc(x.unterschrift?.name || x.pruefer)}. Zum Ändern wieder öffnen.</p>
        <div class="stack"><button type="button" class="btn block" id="g-pdf">📄 Protokoll als PDF</button><button type="button" class="btn sekundaer block" id="g-plaketten">🏷 Prüfplaketten drucken</button><button type="button" class="btn sekundaer block" id="g-csv">⤓ Geräteliste (CSV)</button><button type="button" class="btn sekundaer block" id="g-oeffnen">Wieder öffnen</button></div></div>` : ''}
      <form id="gf"><fieldset ${zu ? 'disabled' : ''} class="pr-fs">
        <div class="karte pr-karte">
          <label class="feld"><span>Art der Prüfung</span>${auswahl('art', x.art, Object.entries(G_ARTEN))}</label>
          <div class="reihe">
            <label class="feld"><span>Prüfdatum</span><input name="datum" type="date" value="${esc(x.datum)}"></label>
            <label class="feld"><span>Prüfer (Elektrofachkraft)</span><input name="pruefer" value="${esc(x.pruefer)}"></label>
          </div>
          <label class="feld"><span>Bereich / Standort</span><input name="bereich" value="${esc(x.bereich)}"></label>
          <div class="reihe">
            <label class="feld"><span>Messgerät (Fabrikat, Typ)</span><input name="messgeraet" value="${esc(x.messgeraet)}"></label>
            <label class="feld"><span>kalibriert bis</span><input name="kalibriertBis" type="date" value="${esc(x.kalibriertBis)}"></label>
          </div>
        </div>
      </fieldset></form>
      <h2 class="h2">Geräte <small>${(x.geraete || []).length}</small></h2>
      <div id="g-zahlen" class="g-zahlen"></div>
      ${(x.geraete || []).length > 6 ? '<input class="eingabe" id="g-suche" type="search" placeholder="Suchen: Nr., Bezeichnung, Standort …" style="margin-bottom:10px">' : ''}
      <div class="karte" id="g-liste"></div>
      ${zu ? '' : '<button type="button" class="btn sekundaer block" id="g-neu" style="margin-top:10px">＋ Gerät</button>'}
      <form id="gf2"><fieldset ${zu ? 'disabled' : ''} class="pr-fs">
        <label class="feld" style="margin-top:14px"><span>Bemerkungen fürs Protokoll (optional)</span><textarea name="bemerkung" rows="3">${esc(x.bemerkung)}</textarea></label>
      </fieldset></form>
      ${zu ? '' : `<p class="mute klein">Bewertungshilfe nach üblichen Grenzwerten: R<sub>PE</sub> ≤ 0,3 Ω bis 5 m (+0,1 Ω je 7,5 m, max. 1 Ω), R<sub>iso</sub> ≥ 1 / 2 / 0,25 MΩ (SK I / II / III), I<sub>PE</sub> ≤ 3,5 mA, I<sub>B</sub> ≤ 0,5 mA. Maßgeblich ist dein Urteil als Elektrofachkraft.</p>
        <div class="stack"><button type="button" class="btn block" id="g-fertig">✍ Prüfung abschließen und unterschreiben</button>
        <button type="button" class="btn gefahr block" id="g-weg">Geräteprüfung löschen</button></div>`}`;
    liste();
    view.querySelector('#g-suche')?.addEventListener('input', (e) => { filter = e.target.value; liste(); });
    const kopfWerte = () => ({ ...formularDaten(view.querySelector('#gf')), ...formularDaten(view.querySelector('#gf2')) });
    if (!zu) {
      view.querySelectorAll('#gf, #gf2').forEach((f) => f.addEventListener('change', () => aendere((alt) => ({ ...alt, ...kopfWerte() }))));
      view.querySelector('#g-neu').addEventListener('click', () => geraetSheet(-1));
      view.querySelector('#g-weg').addEventListener('click', async () => {
        if (!(await bestaetigen('Geräteprüfung mit allen Messwerten löschen?', { ja: 'Löschen' }))) return;
        await kette;
        await speichereProjekt({ ...p, geraetepruefungen: p.geraetepruefungen.filter((y) => y.id !== gpId) });
        geheZu(`#/p/${id}`);
      });
      view.querySelector('#g-fertig').addEventListener('click', async () => {
        await aendere((alt) => ({ ...alt, ...kopfWerte() }));
        const z = bewerteGeraetepruefung(gp());
        if (!(gp().geraete || []).length) { toast('Noch keine Geräte erfasst.'); return; }
        if (z.offen && !(await bestaetigen(`${z.offen} Gerät${z.offen === 1 ? ' ist' : 'e sind'} noch nicht geprüft. Trotzdem abschließen?`, { ja: 'Abschließen', gefahr: false }))) return;
        const u = await unterschreibenLassen({
          titel: 'Geräteprüfung abschließen',
          text: `Ich habe am ${formatDatum(gp().datum)} ${z.ok + z.mangel} Geräte geprüft: ${z.ok} bestanden, ${z.mangel} nicht bestanden.`,
          name: gp().pruefer || betrieb.inhaber || '', ort: p.ort || betrieb.ort || '',
        });
        if (!u) return;
        await aendere((alt) => ({ ...alt, abgeschlossen: true, unterschrift: u }), { neuZeichnen: true });
        toast('Geräteprüfung abgeschlossen', 'ok');
        pdfAnzeigen();
      });
    } else {
      view.querySelector('#g-pdf').addEventListener('click', pdfAnzeigen);
      view.querySelector('#g-plaketten').addEventListener('click', plakettenSheet);
      view.querySelector('#g-csv').addEventListener('click', async () => {
        const name = dateiName(`Geraeteliste_${gp().bereich || anzeigeTitel(p)}_${gp().datum}`);
        await plattform.speichere(new Blob([`﻿${geraeteCsv(gp())}`], { type: 'text/csv;charset=utf-8' }), `${name}.csv`);
      });
      view.querySelector('#g-oeffnen').addEventListener('click', async () => {
        if (!(await bestaetigen('Geräteprüfung wieder öffnen? Die Unterschrift wird dabei entfernt.', { ja: 'Öffnen', gefahr: false }))) return;
        aendere((alt) => ({ ...alt, abgeschlossen: false, unterschrift: null }), { neuZeichnen: true });
      });
    }
  }

  function pdfAnzeigen() {
    const x = gp();
    const z = bewerteGeraetepruefung(x);
    pdfSheet({
      titel: 'Geräteprüfung',
      untertitel: `${formatDatum(x.datum)} · ${z.ok} bestanden · ${z.mangel} nicht bestanden`,
      kunde,
      erzeuge: async () => (await import('./pdf.js')).geraetepruefungPdf({ projekt: p, gp: x, betrieb, kunde }),
      mail: { betreff: `Prüfprotokoll ortsveränderliche Geräte ${x.bereich || anzeigeTitel(p)}`, text: `Guten Tag,\n\nanbei erhalten Sie das Protokoll der Geräteprüfung vom ${formatDatum(x.datum)}.${z.mangel ? ` ${z.mangel} Gerät${z.mangel === 1 ? ' hat' : 'e haben'} die Prüfung nicht bestanden und ${z.mangel === 1 ? 'darf' : 'dürfen'} bis zur Instandsetzung nicht benutzt werden.` : ''}${z.naechste ? ` Die nächste Prüfung ist ab ${formatDatum(z.naechste)} fällig.` : ''}\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}` },
    });
  }

  function plakettenSheet() {
    const z = bewerteGeraetepruefung(gp());
    const s = sheet(`<h3>Prüfplaketten</h3>
      <p class="mute" style="margin-top:-8px">${z.ok} bestandene Geräte · A4-Bogen mit 3 × 8 Etiketten (70 × 37 mm). Für Etikettenbögen oder Normalpapier zum Ausschneiden.</p>
      <form id="pf">
        <label class="feld"><span>Beginnen bei Etikett Nr. (bereits benutzte überspringen)</span><input name="start" type="number" min="1" max="24" value="1"></label>
        <button class="btn block" type="submit" ${z.ok ? '' : 'disabled'}>PDF erzeugen</button>
      </form>`);
    s.querySelector('#pf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const start = Math.min(24, Math.max(1, Number(formularDaten(e.target).start) || 1));
      try {
        const { blob, dateiname } = await (await import('./pdf.js')).pruefplakettenPdf({ gp: gp(), betrieb, start });
        await plattform.speichere(blob, dateiname);
      } catch (err) { toast(err.message, 'fehler'); }
    });
  }

  function geraetSheet(index) {
    const alle = gp().geraete || [];
    const vorhanden = index >= 0;
    const letzter = alle.at(-1);
    const g = vorhanden ? alle[index] : neuesGeraet(letzter ? { nr: naechsteInventarNr(letzter.nr, alle.length), standort: letzter.standort, schutzklasse: letzter.schutzklasse, intervall: letzter.intervall } : { nr: '1', intervall: betrieb.geraeteIntervall || 12 }, uid);
    const mess = (name, label, einheit, ph = '') => `<label class="feld pr-mess"><span>${label} <small>(${einheit})</small></span><input name="${name}" inputmode="decimal" value="${esc(g[name] ?? '')}" placeholder="${esc(ph)}" autocomplete="off"></label>`;
    const okMangel = (name, wert) => auswahl(name, wert, [['', '–'], ['ok', 'i. O.'], ['mangel', 'Mangel']]);
    const s = sheet(`
      <h3>${vorhanden ? 'Gerät' : 'Neues Gerät'}</h3>
      <form id="gef">
        <div class="reihe nr-reihe"><label class="feld"><span>Inv.-Nr.</span><input name="nr" value="${esc(g.nr)}"></label>
          <label class="feld"><span>Bezeichnung</span><input name="bezeichnung" value="${esc(g.bezeichnung)}" placeholder="z. B. Bohrhammer"></label></div>
        <div class="reihe drei"><label class="feld"><span>Hersteller</span><input name="hersteller" value="${esc(g.hersteller)}"></label>
          <label class="feld"><span>Typ</span><input name="typ" value="${esc(g.typ)}"></label>
          <label class="feld"><span>Serien-Nr.</span><input name="seriennr" value="${esc(g.seriennr)}"></label></div>
        <div class="reihe"><label class="feld"><span>Standort</span><input name="standort" value="${esc(g.standort)}"></label>
          <label class="feld"><span>Prüffrist</span>${auswahl('intervall', g.intervall, G_INTERVALLE.map(([m, t]) => [String(m), t]))}</label></div>
        <div class="reihe drei"><label class="feld pr-mess"><span>Schutzklasse</span>${auswahl('schutzklasse', g.schutzklasse, SCHUTZKLASSEN.map((k) => [k, k]))}</label>
          <label class="feld pr-mess"><span>Leitung <small>(m)</small></span><input name="laenge" inputmode="decimal" value="${esc(g.laenge)}" placeholder="bis 5"></label>
          <label class="feld pr-mess"><span>Heizleistung <small>(kW)</small></span><input name="heizKw" inputmode="decimal" value="${esc(g.heizKw)}" placeholder="–"></label></div>
        <div class="label" style="margin-top:12px"><span>Prüfung</span></div>
        <div class="reihe"><label class="feld"><span>Sichtprüfung</span>${okMangel('sicht', g.sicht)}</label><label class="feld"><span>Funktionsprüfung</span>${okMangel('funktion', g.funktion)}</label></div>
        <div class="reihe vier">${mess('rpe', 'R<sub>PE</sub>', 'Ω')}${mess('riso', 'R<sub>iso</sub>', 'MΩ', '>200')}${mess('ipe', 'I<sub>PE</sub>', 'mA')}${mess('ib', 'I<sub>B</sub>', 'mA')}</div>
        <div id="ge-bew" class="sk-bew"></div>
        <label class="feld"><span>Urteil</span>${auswahl('urteil', g.urteil, Object.entries(URTEILE).map(([k, t]) => [k, k ? `${t} (von Hand)` : 'automatisch aus den Messwerten']))}</label>
        <label class="feld"><span>Bemerkung</span><input name="bemerkung" value="${esc(g.bemerkung)}" placeholder="z. B. Stecker getauscht"></label>
        <div class="stack">
          <button class="btn block" type="submit">Speichern</button>
          <button class="btn sekundaer block" type="submit" data-weiter>Speichern + nächstes Gerät</button>
          ${vorhanden ? '<button type="button" class="btn gefahr block" id="ge-weg">Gerät löschen</button>' : ''}
        </div>
      </form>`);
    const form = s.querySelector('#gef');
    const werte = () => { const d = formularDaten(form); return { ...g, ...d, intervall: Number(d.intervall) || 12 }; };
    const zeigeBew = () => {
      const w = werte();
      const b = bewerteGeraet(w);
      const gw = b.gw || grenzwerte(w);
      s.querySelector('#ge-bew').innerHTML = `${G_MARKE[b.status]} <span class="mute klein">Grenzwerte: ${[gw.rpe !== null ? `R<sub>PE</sub> ≤ ${esc(formatMenge(gw.rpe))} Ω` : '', `R<sub>iso</sub> ≥ ${esc(formatMenge(gw.riso))} MΩ`, gw.ipe !== null ? `I<sub>PE</sub> ≤ ${esc(formatMenge(gw.ipe))} mA` : '', gw.ib !== null ? `I<sub>B</sub> ≤ ${esc(formatMenge(gw.ib))} mA` : ''].filter(Boolean).join(' · ')}</span>
        ${b.meldungen.map((m) => `<div class="sk-meldung ${m.art}">${m.art === 'mangel' ? '⚠' : 'ℹ'} ${esc(m.text)}</div>`).join('')}`;
    };
    form.addEventListener('input', zeigeBew);
    form.addEventListener('change', zeigeBew);
    zeigeBew();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const weiter = !!e.submitter?.hasAttribute('data-weiter');
      const neu = werte();
      schliesseSheet();
      await aendere((alt) => {
        const gs = [...(alt.geraete || [])];
        const i = gs.findIndex((y) => y.id === neu.id);
        if (i >= 0) gs[i] = neu; else gs.push(neu);
        return { ...alt, geraete: gs };
      }, { neuZeichnen: true });
      if (weiter) geraetSheet(vorhanden ? (index + 1 < (gp().geraete || []).length ? index + 1 : -1) : -1);
    });
    s.querySelector('#ge-weg')?.addEventListener('click', async () => {
      if (!(await bestaetigen('Gerät aus der Liste löschen? Wenn es nur nicht mehr da ist, besser Urteil „nicht vorgefunden / ausgemustert“ wählen.', { ja: 'Löschen' }))) return;
      schliesseSheet();
      aendere((alt) => ({ ...alt, geraete: alt.geraete.filter((y) => y.id !== g.id) }), { neuZeichnen: true });
    });
    if (!vorhanden) s.querySelector('[name="bezeichnung"]').focus();
  }

  zeichne();
}

// ---------------------------------------------------------------------------
// Protokolle aller Gewerke (Vorlagen aus protokolle.js)
// ---------------------------------------------------------------------------
async function protokollNeuDialog(p) {
  const gruppen = vorlagenFuer(betrieb.gewerke || []);
  const elektro = elektroBetrieb();
  const s = sheet(`
    <h3>Neues Protokoll</h3>
    <div class="vorlagen-liste">
      ${elektro ? `<div class="label"><span>Elektro</span></div><div class="karte">
        <button type="button" class="zeile" data-elektro="anlage"><span class="zeile-main"><span class="zeile-titel">Prüfprotokoll elektrische Anlage</span><span class="zeile-sub">VDE 0100-600 / 0105-100</span></span><span class="pfeil">›</span></button>
        <button type="button" class="zeile" data-elektro="geraete"><span class="zeile-main"><span class="zeile-titel">Geräteprüfung</span><span class="zeile-sub">VDE 0701 / 0702, mit Prüfplaketten</span></span><span class="pfeil">›</span></button></div>` : ''}
      ${gruppen.map((g) => `<div class="label"><span>${esc(g.gewerk)}</span></div><div class="karte">${g.liste.map((v) => `<button type="button" class="zeile" data-vorlage="${esc(v.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(v.titel)}</span></span><span class="pfeil">›</span></button>`).join('')}</div>`).join('')}
      ${elektro ? '' : `<div class="label"><span>Elektro</span></div><div class="karte">
        <button type="button" class="zeile" data-elektro="anlage"><span class="zeile-main"><span class="zeile-titel">Prüfprotokoll elektrische Anlage</span></span><span class="pfeil">›</span></button>
        <button type="button" class="zeile" data-elektro="geraete"><span class="zeile-main"><span class="zeile-titel">Geräteprüfung</span></span><span class="pfeil">›</span></button></div>`}
    </div>
    ${mitarbeiterModus ? '' : '<a class="btn sekundaer block" href="#/protokollvorlagen" style="margin-top:12px">＋ Eigene Vorlage anlegen</a>'}`);
  s.querySelectorAll('[data-elektro]').forEach((b) => b.addEventListener('click', () => (b.dataset.elektro === 'anlage' ? pruefNeuDialog(p) : geraeteNeuDialog(p))));
  s.querySelectorAll('[data-vorlage]').forEach((b) => b.addEventListener('click', async () => {
    const vorlageId = b.dataset.vorlage;
    const reihe = protokollVorlage(vorlageId)?.reihe;
    const passt = (y) => y.vorlage === vorlageId || (reihe && vorlageVon(y)?.reihe === reihe);
    const projekte = await store.list('projekte');
    const frueher = projekte.filter((x) => x.id === p.id || (p.kundeId && x.kundeId === p.kundeId))
      .flatMap((x) => (x.protokolle || []).filter(passt))
      .sort((a, c) => String(c.datum).localeCompare(String(a.datum)) || (c.vorlage === vorlageId) - (a.vorlage === vorlageId))[0] || null;
    protokollAnlegen(p, vorlageId, frueher);
  }));
}

/** Fälliger Folgetermin: Termin planen, Protokoll anlegen, Wartungsvertrag. */
async function folgeSheet(p, f) {
  const [kunden, vertraege] = await Promise.all([store.list('kunden'), p.kundeId ? store.list('vertraege') : []]);
  const vVomKunden = vertraege.filter((v) => v.kundeId === p.kundeId && v.aktiv !== false);
  const g = f.geplant;
  const vorschlag = g?.datum || (f.naechste < heuteIso() ? heuteIso() : f.naechste);
  const s = sheet(`
    <h3>🔁 ${esc(f.folge.label)}</h3>
    <p class="mute" style="margin-top:-8px">${esc([f.objekt, `${f.ueberfaellig ? 'fällig seit' : 'fällig am'} ${formatDatum(f.naechste)}`, `letztes Protokoll ${formatDatum(f.pr.datum)}`].filter(Boolean).join(' · '))}</p>
    <form id="ff" class="karte pr-karte">
      <div class="label" style="margin-top:0"><span>${g ? 'Termin geplant' : 'Termin planen'}</span></div>
      <div class="reihe">
        <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(vorschlag)}" required></label>
        <label class="feld"><span>Beginn</span><input name="von" type="time" value="${esc(g?.von || '')}"></label>
      </div>
      <label class="feld"><span>Notiz</span><input name="notiz" value="${esc(g?.notiz || '')}"></label>
      <button class="btn block" type="submit">📅 ${g ? 'Termin ändern' : 'Termin eintragen'}</button>
      <p class="mute klein" style="margin:8px 0 0">Erscheint bei den Projektterminen und in der Plantafel.</p>
    </form>
    <div class="stack" style="margin-top:12px">
      <button type="button" class="btn sekundaer block" id="ff-prot">📋 Protokoll jetzt anlegen</button>
      ${vVomKunden.length
        ? `<p class="mute klein" style="margin:4px 0 0">📑 Vertrag beim Kunden: ${vVomKunden.map((v) => esc(v.titel)).join(', ')}</p>`
        : p.kundeId ? '<button type="button" class="btn sekundaer block" id="ff-vertrag">📑 Wartungsvertrag anlegen</button>' : ''}
    </div>`);
  s.querySelector('#ff').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const d = formularDaten(e.target);
      const t = { ...termin({ id: g?.id || uid(), datum: d.datum, von: d.von, titel: `${f.folge.label}${f.objekt ? ` – ${f.objekt}` : ''}`, notiz: d.notiz }), folgeVon: f.pr.id };
      const frisch = await ladeProjekt(p.id);
      await speichereProjekt({ ...frisch, termine: [...(frisch.termine || []).filter((x) => x.id !== t.id), t] });
      schliesseSheet();
      toast(`Termin am ${formatDatum(t.datum)} eingetragen`, 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#ff-prot').addEventListener('click', () => protokollAnlegen(p, f.folge.vorlage, f.pr));
  s.querySelector('#ff-vertrag')?.addEventListener('click', () => vertragSheet(null, kunden, {
    kundeId: p.kundeId,
    vorgabe: { titel: `Wartungsvertrag ${f.folge.label.replace(/^Wartung\s*/, '')}${f.objekt ? ` ${f.objekt}` : ''}`.trim(), intervall: vertragsIntervall(f.pr.wiederholung), positionen: [{ bezeichnung: f.folge.label, menge: 1, einheit: 'pauschal' }] },
  }));
}

async function protokollAnlegen(p, vorlageId, uebernehmen = null) {
  const pr = neuesProtokoll({ id: uid(), vorlageId, datum: heuteIso(), uebernehmen, idFn: uid });
  try {
    const frisch = await ladeProjekt(p.id);
    await speichereProjekt({ ...frisch, protokolle: [...(frisch.protokolle || []), pr] });
    schliesseSheet();
    geheZu(`#/p/${p.id}/protokoll/${pr.id}`);
  } catch (err) { if (err.code !== 'konflikt') toast(err.message, 'fehler'); }
}

const protokollZeilen = (p) => [...(p.protokolle || [])].sort((a, b) => String(b.datum).localeCompare(String(a.datum))).map((pr) => {
  const b = bewerteProtokoll(pr);
  const v = vorlageVon(pr);
  return `<a class="zeile" href="#/p/${encodeURIComponent(p.id)}/protokoll/${encodeURIComponent(pr.id)}"><span class="aufgabe-icon" aria-hidden="true">📋</span><span class="zeile-main"><span class="zeile-titel">${esc(pr.titel || v?.titel || 'Protokoll')}${pr.abgeschlossen ? ' ✍' : ''}</span><span class="zeile-sub">${esc([formatDatum(pr.datum), v?.gewerk, pr.abgeschlossen ? (!b.bewertet && b.ok ? 'abgeschlossen' : b.ok ? 'ohne Mängel' : `${b.maengel.length} ${b.maengel.length === 1 ? 'Mangel' : 'Mängel'}`) : 'in Arbeit', pr.abgeschlossen && naechsterProtokollTermin(pr) ? `nächster Termin ${formatDatum(naechsterProtokollTermin(pr))}` : ''].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></a>`;
}).join('');

async function renderProtokoll(id, prId) {
  let p = await ladeProjekt(id);
  if (!(p.protokolle || []).some((x) => x.id === prId)) { plattform.ersetze(`#/p/${id}`); return; }
  const kunde = p.kundeId ? await store.get('kunden', p.kundeId) : null;
  const pr = () => p.protokolle.find((x) => x.id === prId);
  const v = vorlageVon(pr());
  if (!v) { view.innerHTML = '<div class="leer"><p>Unbekannte Protokollvorlage.</p></div>'; return; }
  const fotoIds = new Set((pr().fotos || []).map((f) => f.id));
  const akte = new Map((fotoIds.size ? await store.list('akte') : []).filter((e) => fotoIds.has(e.id)).map((e) => [e.id, e]));
  let fotoBezug = '';
  let kette = Promise.resolve();
  const aendere = (fn, { neuZeichnen = false } = {}) => {
    kette = kette.then(async () => {
      const neu = fn({ ...pr() });
      p = await speichereProjekt({ ...p, protokolle: p.protokolle.map((x) => (x.id === prId ? neu : x)) });
      if (neuZeichnen) zeichne(); else zeichneErgebnis();
    }).catch((err) => { if (err.code !== 'konflikt') toast(err.message, 'fehler'); });
    return kette;
  };
  const opt = (wert, optionen) => optionen.map((o) => `<option value="${esc(o)}" ${String(wert ?? '') === o ? 'selected' : ''}>${esc(o || '–')}</option>`).join('');
  const zustandSel = (name, wert) => `<select name="${esc(name)}">${[['', '–'], ['ok', 'i. O.'], ['mangel', 'Mangel'], ['entfaellt', 'entfällt']].map(([k, t]) => `<option value="${k}" ${String(wert ?? '') === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const eingabe = (name, f, wert) => {
    if (f.typ === 'auswahl') return `<select name="${esc(name)}">${opt(wert, f.optionen.includes('') ? f.optionen : ['', ...f.optionen])}</select>`;
    if (f.typ === 'zustand') return zustandSel(name, wert);
    if (f.typ === 'lang') return `<textarea name="${esc(name)}" rows="3">${esc(wert ?? '')}</textarea>`;
    if (f.typ === 'datum') return `<input name="${esc(name)}" type="date" value="${esc(wert ?? '')}">`;
    if (f.typ === 'zeit') return `<input name="${esc(name)}" type="time" value="${esc(wert ?? '')}">`;
    if (f.typ === 'zahl') return `<input name="${esc(name)}" inputmode="decimal" value="${esc(wert ?? '')}" autocomplete="off"${f.min !== undefined || f.max !== undefined ? ` placeholder="${esc([f.min !== undefined ? `≥ ${formatMenge(f.min)}` : '', f.max !== undefined ? `≤ ${formatMenge(f.max)}` : ''].filter(Boolean).join(' '))}"` : ''}>`;
    return `<input name="${esc(name)}" value="${esc(wert ?? '')}" autocomplete="off">`;
  };
  const label = (f) => `${esc(f.l)}${f.einheit ? ` <small>(${esc(f.einheit)})</small>` : ''}`;
  const fotoKnopf = (bezug, x, zu) => {
    const n = (x.fotos || []).filter((f) => f.bezug === bezug).length;
    if (zu && !n) return '';
    const inhalt = `📷${n ? `<small>${n}</small>` : ''}`;
    const aria = n ? `${n} Foto${n === 1 ? '' : 's'}` : 'Foto aufnehmen';
    // abgeschlossen: liegt im deaktivierten Fieldset, daher kein <button>
    if (zu) return `<span class="foto-knopf hat" role="button" tabindex="0" data-foto-zeigen="${esc(bezug)}" aria-label="${aria} ansehen">${inhalt}</span>`;
    return `<button type="button" class="foto-knopf ${n ? 'hat' : ''}" data-foto-neu="${esc(bezug)}" aria-label="${aria}">${inhalt}</button>`;
  };

  function zeichneErgebnis() {
    const nt = naechsterProtokollTermin(pr());
    const ntEl = view.querySelector('#prot-naechste');
    if (ntEl) ntEl.textContent = nt ? `Erinnerung in der Übersicht ab 30 Tagen vor dem ${formatDatum(nt)}.` : 'Keine Erinnerung.';
    const b = bewerteProtokoll(pr());
    const box = view.querySelector('#prot-ergebnis');
    if (!box) return;
    box.className = `karte pr-ergebnis ${b.ok ? 'ok' : 'mangel'}`;
    box.innerHTML = `<b>${!b.bewertet && b.ok ? 'Aufmaß erfasst' : b.ok ? 'Keine Mängel festgestellt' : `${b.maengel.length} ${b.maengel.length === 1 ? 'Mangel' : 'Mängel'} festgestellt`}</b>
      ${b.punkte ? `<span class="mute klein">${b.geprueft} von ${b.punkte} Prüfpunkten bewertet</span>` : ''}
      ${b.werte.length ? `<div class="prot-werte">${b.werte.map((x) => `<span><span class="mute">${esc(x.l)}:</span> <b>${esc(x.wert)}</b></span>`).join('')}</div>` : ''}
      ${b.maengel.length ? `<ul>${b.maengel.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
      ${b.hinweise.map((h) => `<div class="sk-meldung hinweis">ℹ ${esc(h)}</div>`).join('')}`;
    for (const a of v.abschnitte) {
      if (a.typ !== 'tabelle' || !a.berechnet) continue;
      for (const z of pr().tabellen?.[a.k] || []) for (const c of a.berechnet) { const el = view.querySelector(`[data-ber="${a.k}:${z.id}:${c.k}"]`); if (el) el.textContent = `${formatMenge(c.formel(z))} ${c.einheit}`; }
      for (const c of a.berechnet) { const el = view.querySelector(`[data-summe="${a.k}.${c.k}"]`); if (el) el.textContent = `${formatMenge(b.summen[`${a.k}.${c.k}`] || 0)} ${c.einheit}`; }
    }
  }

  function abschnittHtml(a, x, zu) {
    if (a.typ === 'felder') {
      return `<div class="karte pr-karte prot-felder">${a.felder.map((f) => `<label class="feld ${f.typ === 'lang' ? 'breit' : ''}"><span>${label(f)}</span>${eingabe(`w:${a.k}.${f.k}`, f, x.werte?.[`${a.k}.${f.k}`])}</label>`).join('')}</div>`;
    }
    if (a.typ === 'check') {
      return `<div class="karte pr-karte">${a.punkte.map(([k, t]) => `<div class="pr-punkt"><label for="pp-${esc(a.k)}-${esc(k)}">${esc(t)}</label><span class="pr-aktion">${fotoKnopf(`w:${a.k}.${k}`, x, zu)}${zustandSel(`w:${a.k}.${k}`, x.werte?.[`${a.k}.${k}`]).replace('<select ', `<select id="pp-${esc(a.k)}-${esc(k)}" `)}</span></div>`).join('')}</div>`;
    }
    const zeilen = x.tabellen?.[a.k] || [];
    return `<div class="prot-tabelle">${zeilen.map((z) => `
      <div class="karte prot-zeile">
        <div class="prot-zeile-felder">${a.spalten.map((c) => `<label class="feld ${c === a.spalten[0] ? 'breit' : ''}"><span>${label(c)}</span>${eingabe(`t:${a.k}:${z.id}:${c.k}`, c, z[c.k])}</label>`).join('')}</div>
        ${(a.berechnet || []).length ? `<div class="prot-berechnet">${a.berechnet.map((c) => `<span><span class="mute">${esc(c.l)}</span> <b data-ber="${a.k}:${z.id}:${c.k}"></b></span>`).join('')}</div>` : ''}
        <div class="prot-zeile-fuss">${fotoKnopf(`t:${a.k}:${z.id}`, x, zu)}${zu ? '' : `<button type="button" class="link-btn" data-zeile-weg="${esc(a.k)}:${esc(z.id)}">Zeile entfernen</button>`}</div>
      </div>`).join('') || '<p class="mute klein" style="margin:0 4px 8px">Noch keine Einträge.</p>'}
      ${(a.berechnet || []).some((c) => c.summe) && zeilen.length ? `<div class="karte prot-summen">${a.berechnet.filter((c) => c.summe).map((c) => `<span><span class="mute">Summe ${esc(c.l)}</span> <b data-summe="${a.k}.${c.k}"></b></span>`).join('')}</div>` : ''}
      ${zu ? '' : `<button type="button" class="btn sekundaer block" data-zeile-neu="${esc(a.k)}">＋ ${esc(a.spalten[0].l)}</button>`}
    </div>`;
  }

  function galerieHtml(x, zu) {
    const fotos = fotosGeordnet(x);
    if (zu && !fotos.length) return '';
    return `<h2 class="h2">Fotos ${fotos.length ? `<span class="mute klein">${fotos.length}</span>` : ''}</h2>
      <div class="karte prot-fotos">
        ${fotos.length ? `<div class="prot-galerie">${fotos.map((f) => {
          const e = akte.get(f.id);
          return `<button type="button" class="prot-foto" data-foto="${esc(f.id)}" aria-label="Foto ${f.nr} ansehen">
            <span class="thumb gross" ${e?.url ? `style="background-image:url('${esc(e.url)}')"` : ''}>${e?.url ? '' : '?'}</span>
            <span class="prot-foto-text"><b>${f.nr}</b> ${esc(f.text || f.bezugText || 'Foto')}</span></button>`;
        }).join('')}</div>` : '<p class="mute klein" style="margin:0">Fotos zu Prüfpunkten und Zeilen über 📷 aufnehmen – oder hier allgemeine Fotos hinzufügen. Sie erscheinen im PDF und in der Projektakte.</p>'}
        ${zu ? '' : '<button type="button" class="btn sekundaer block" data-foto-neu="" style="margin-top:10px">📷 Foto hinzufügen</button>'}
      </div>`;
  }

  async function fotosSpeichern(files, bezug) {
    const neu = [];
    for (const [i, f] of files.entries()) {
      try {
        toast(files.length > 1 ? `Foto wird gespeichert … ${i + 1} von ${files.length}` : 'Foto wird gespeichert …');
        let blob = await bildAlsBlob(f, dateien.inline ? { maxSeite: 1024, qualitaet: 0.6 } : { maxSeite: 2000, qualitaet: 0.82 });
        if (blob.size > dateien.maxBytes) blob = await bildAlsBlob(f, { maxSeite: 720, qualitaet: 0.5 });
        const vorschau = dateien.inline ? '' : await bildAlsDataUrl(f, { maxSeite: 900, qualitaet: 0.6 });
        const fid = uid();
        const name = `${[v.titel.slice(0, 40), fotoBezugText(pr(), bezug).slice(0, 40)].filter(Boolean).join(' ')}.jpg`;
        const { pfad, url } = await dateien.hochladen(fid, name, blob, 'image/jpeg');
        const eintrag = akteEintrag({ id: fid, art: 'foto', projektId: p.id, kundeId: p.kundeId || '', name, mime: 'image/jpeg', groesse: blob.size, pfad, url, vorschau });
        try { await store.put('akte', eintrag); } catch (err) { await dateien.loeschen(pfad).catch(() => {}); throw err; }
        akte.set(fid, eintrag);
        neu.push({ id: fid, bezug, text: '', am: new Date().toISOString() });
      } catch (err) {
        console.error(err);
        toast(err.message || 'Foto fehlgeschlagen', 'fehler');
      }
    }
    if (!neu.length) return;
    const daten = pr().abgeschlossen ? {} : sammle();
    await aendere((alt) => ({ ...alt, ...daten, fotos: [...(alt.fotos || []), ...neu] }), { neuZeichnen: true });
    toast(neu.length === 1 ? 'Foto gespeichert – auch in der Projektakte' : `${neu.length} Fotos gespeichert`, 'ok');
  }

  function fotoSheet(fid) {
    const x = pr();
    const f = fotosGeordnet(x).find((y) => y.id === fid);
    if (!f) return;
    const e = akte.get(fid);
    const zu = !!x.abgeschlossen;
    const s = sheet(`
      <h3>Foto ${f.nr}</h3>
      ${f.bezugText ? `<p class="mute" style="margin-top:-8px">${esc(f.bezugText)}</p>` : ''}
      ${e?.url ? `<img src="${esc(e.url)}" alt="Foto ${f.nr}" class="akte-bild">` : '<p class="mute">Das Foto ist nicht mehr in der Projektakte.</p>'}
      <form id="pff">
        <label class="feld"><span>Beschreibung (erscheint im PDF)</span><input name="text" value="${esc(f.text)}" ${zu ? 'disabled' : ''} placeholder="z. B. Riss in der Fuge, Wandseite links"></label>
        <div class="stack">
          ${zu ? '' : '<button class="btn block" type="submit">Speichern</button>'}
          ${e?.url ? '<button type="button" class="btn sekundaer block" data-oeffnen>In voller Größe öffnen</button>' : ''}
          ${zu ? '' : '<button type="button" class="btn gefahr block" data-entfernen>Aus dem Protokoll entfernen</button>'}
        </div>
      </form>
      ${zu ? '' : '<p class="mute klein">Entfernte Fotos bleiben in der Projektakte.</p>'}`);
    s.querySelector('[data-oeffnen]')?.addEventListener('click', () => oeffneDatei(e.url));
    s.querySelector('#pff').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const text = ev.target.text.value.trim().slice(0, 200);
      schliesseSheet();
      await aendere((alt) => ({ ...alt, fotos: (alt.fotos || []).map((y) => (y.id === fid ? { ...y, text } : y)) }), { neuZeichnen: true });
    });
    s.querySelector('[data-entfernen]')?.addEventListener('click', async () => {
      schliesseSheet();
      await aendere((alt) => ({ ...alt, fotos: (alt.fotos || []).filter((y) => y.id !== fid) }), { neuZeichnen: true });
      toast('Foto aus dem Protokoll entfernt', 'ok');
    });
  }

  function fotoAuswahl(bezug, vorhanden) {
    const s = sheet(`
      <h3>Fotos</h3>
      <p class="mute" style="margin-top:-8px">${esc(fotoBezugText(pr(), bezug))}</p>
      <div class="karte">${vorhanden.map((f) => `<button type="button" class="zeile" data-f="${esc(f.id)}"><span class="aufgabe-icon" aria-hidden="true">🖼</span><span class="zeile-main"><span class="zeile-titel">Foto ${f.nr}</span>${f.text ? `<span class="zeile-sub">${esc(f.text)}</span>` : ''}</span><span class="pfeil">›</span></button>`).join('')}</div>
      ${pr().abgeschlossen ? '' : '<button type="button" class="btn block" id="pf-mehr" style="margin-top:12px">📷 Weiteres Foto</button>'}`);
    s.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => fotoSheet(b.dataset.f)));
    s.querySelector('#pf-mehr')?.addEventListener('click', () => {
      fotoBezug = bezug;
      const datei = view.querySelector('#prot-foto-datei');
      schliesseSheet();
      datei?.click();
    });
  }

  function sammle() {
    const form = view.querySelector('#prot');
    const werte = {};
    const tabellen = {};
    for (const a of v.abschnitte) if (a.typ === 'tabelle') tabellen[a.k] = (pr().tabellen?.[a.k] || []).map((z) => ({ ...z }));
    form.querySelectorAll('[name]').forEach((el) => {
      const n = el.name;
      if (n.startsWith('w:')) { if (el.value.trim() !== '') werte[n.slice(2)] = el.value.trim(); } else if (n.startsWith('t:')) {
        const [, tk, zid, sp] = n.split(':');
        const z = tabellen[tk]?.find((y) => y.id === zid);
        if (z) z[sp] = el.value.trim();
      }
    });
    return { werte, tabellen, datum: form.querySelector('[name="datum"]').value || pr().datum, bemerkung: form.querySelector('[name="bemerkung"]').value.trim(), wiederholung: Number(form.querySelector('[name="wiederholung"]').value) || 0 };
  }

  function zeichne() {
    const x = pr();
    const zu = !!x.abgeschlossen;
    const u = x.unterschriften || {};
    view.innerHTML = `${kopf({ zurueck: `#/p/${encodeURIComponent(id)}` })}
      <h1 class="h1">${esc(v.titel)}</h1>
      <p class="mute" style="margin-top:-12px">${esc(v.gewerk)} · ${esc(anzeigeTitel(p))}${kunde ? ` · ${esc(kundenName(kunde))}` : ''}</p>
      ${zu ? `<div class="karte pr-zu"><p>✍ Abgeschlossen am ${esc(formatDatum(u.firma?.datum || x.datum))}${u.kunde ? ` · unterschrieben von ${esc(u.kunde.name)}` : ''}. Zum Ändern wieder öffnen.</p>
        <label class="feld"><span>🔁 Folgetermin${v.wiederkehr ? ` (${esc(v.wiederkehr.label)})` : ''}${naechsterProtokollTermin(x) ? `: <b>${esc(formatDatum(naechsterProtokollTermin(x)))}</b>` : ''}</span><select id="prot-folge">${WIEDERHOLUNGEN.map(([m, t]) => `<option value="${m}" ${Number(x.wiederholung || 0) === m ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        ${(() => {
          const alle = protokollMaengel(x).length;
          const offen = offeneUebernahme(p, x).length;
          if (!alle) return '';
          return offen
            ? `<button type="button" class="btn sekundaer block" id="prot-maengel" style="margin-bottom:10px">🔧 ${offen} ${offen === 1 ? 'Mangel' : 'Mängel'} in die Mängelliste übernehmen</button>`
            : `<button type="button" class="link-btn" id="prot-maengel-liste" style="color:inherit;margin-bottom:8px">✓ Mängel stehen in der Mängelliste des Projekts ›</button>`;
        })()}
        <div class="stack"><button type="button" class="btn block" id="prot-pdf">📄 Protokoll als PDF</button>
        ${u.kunde ? '' : `<button type="button" class="btn sekundaer block" id="prot-kunde">✍ ${esc(v.unterschriften[1][1])} unterschreiben lassen</button>`}
        <button type="button" class="btn sekundaer block" id="prot-oeffnen">Wieder öffnen</button></div></div>` : ''}
      <form id="prot"><fieldset class="pr-fs" ${zu ? 'disabled' : ''}>
        <div class="karte pr-karte prot-felder">
          <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(x.datum)}"></label>
          <label class="feld"><span>Folgetermin${v.wiederkehr ? ` (${esc(v.wiederkehr.label)})` : ''}</span><select name="wiederholung">${WIEDERHOLUNGEN.map(([m, t]) => `<option value="${m}" ${Number(x.wiederholung || 0) === m ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
          <p class="mute klein breit" id="prot-naechste" style="margin:0 0 4px"></p>
        </div>
        ${v.abschnitte.map((a) => `<h2 class="h2">${esc(a.titel)} ${a.typ === 'check' && !zu ? `<button type="button" class="btn sekundaer klein-btn" data-rest="${esc(a.k)}">Rest i. O.</button>` : ''}</h2>${abschnittHtml(a, x, zu)}`).join('')}
        <h2 class="h2">Ergebnis</h2>
        <div id="prot-ergebnis"></div>
        <label class="feld" style="margin-top:12px"><span>Bemerkungen</span><textarea name="bemerkung" rows="3">${esc(x.bemerkung)}</textarea></label>
      </fieldset></form>
      ${galerieHtml(x, zu)}
      <input type="file" accept="image/*" multiple hidden id="prot-foto-datei">
      ${zu ? '' : `<p class="mute klein">Grenzwerte sind übliche Richtwerte; maßgeblich sind Herstellerangaben und deine fachliche Beurteilung.</p>
        <div class="stack"><button type="button" class="btn block" id="prot-fertig">✍ Abschließen und unterschreiben</button>
        <button type="button" class="btn gefahr block" id="prot-weg">Protokoll löschen</button></div>`}`;
    zeichneErgebnis();
    view.querySelectorAll('[data-foto]').forEach((b) => b.addEventListener('click', () => fotoSheet(b.dataset.foto)));
    view.querySelectorAll('[data-foto-zeigen]').forEach((b) => {
      const zeigen = () => {
        const liste = fotosGeordnet(pr()).filter((f) => f.bezug === b.dataset.fotoZeigen);
        if (liste.length === 1) fotoSheet(liste[0].id); else if (liste.length) fotoAuswahl(b.dataset.fotoZeigen, liste);
      };
      b.addEventListener('click', zeigen);
      b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zeigen(); } });
    });
    const datei = view.querySelector('#prot-foto-datei');
    datei.addEventListener('change', () => {
      const files = [...(datei.files || [])];
      datei.value = '';
      if (files.length) fotosSpeichern(files, fotoBezug);
    });
    view.querySelectorAll('[data-foto-neu]').forEach((b) => b.addEventListener('click', () => {
      const bezug = b.dataset.fotoNeu;
      const vorhanden = fotosGeordnet(pr()).filter((f) => f.bezug === bezug);
      if (bezug && vorhanden.length) { fotoAuswahl(bezug, vorhanden); return; }
      fotoBezug = bezug;
      datei.click();
    }));
    if (zu) {
      view.querySelector('#prot-folge')?.addEventListener('change', (e) => {
        const wiederholung = Number(e.target.value) || 0;
        aendere((alt) => ({ ...alt, wiederholung }), { neuZeichnen: true }).then(() => toast(wiederholung ? `Folgetermin ${formatDatum(naechsterProtokollTermin(pr()))}` : 'Kein Folgetermin', 'ok'));
      });
      view.querySelector('#prot-pdf').addEventListener('click', pdfAnzeigen);
      view.querySelector('#prot-maengel')?.addEventListener('click', maengelSheetProt);
      view.querySelector('#prot-maengel-liste')?.addEventListener('click', () => maengelSheet(p));
      view.querySelector('#prot-kunde')?.addEventListener('click', kundeUnterschreibt);
      view.querySelector('#prot-oeffnen').addEventListener('click', async () => {
        if (!(await bestaetigen('Protokoll wieder öffnen? Die Unterschriften werden dabei entfernt.', { ja: 'Öffnen', gefahr: false }))) return;
        aendere((alt) => ({ ...alt, abgeschlossen: false, unterschriften: {} }), { neuZeichnen: true });
      });
      return;
    }
    const form = view.querySelector('#prot');
    form.addEventListener('change', () => aendere((alt) => ({ ...alt, ...sammle() })));
    view.querySelectorAll('[data-rest]').forEach((btn) => btn.addEventListener('click', () => {
      view.querySelectorAll(`select[name^="w:${btn.dataset.rest}."]`).forEach((sel) => { if (!sel.value) sel.value = 'ok'; });
      aendere((alt) => ({ ...alt, ...sammle() }));
    }));
    view.querySelectorAll('[data-zeile-neu]').forEach((btn) => btn.addEventListener('click', () => {
      const tk = btn.dataset.zeileNeu;
      const daten = sammle();
      daten.tabellen[tk] = [...(daten.tabellen[tk] || []), { id: uid() }];
      aendere((alt) => ({ ...alt, ...daten }), { neuZeichnen: true }).then(() => {
        const letzte = [...view.querySelectorAll(`[name^="t:${tk}:"]`)].at(-v.abschnitte.find((a) => a.k === tk).spalten.length);
        letzte?.focus();
      });
    }));
    view.querySelectorAll('[data-zeile-weg]').forEach((btn) => btn.addEventListener('click', () => {
      const [tk, zid] = btn.dataset.zeileWeg.split(':');
      const daten = sammle();
      daten.tabellen[tk] = daten.tabellen[tk].filter((z) => z.id !== zid);
      aendere((alt) => ({ ...alt, ...daten }), { neuZeichnen: true });
    }));
    view.querySelector('#prot-weg').addEventListener('click', async () => {
      if (!(await bestaetigen('Protokoll löschen?', { ja: 'Löschen' }))) return;
      await kette;
      await speichereProjekt({ ...p, protokolle: p.protokolle.filter((y) => y.id !== prId) });
      geheZu(`#/p/${id}`);
    });
    view.querySelector('#prot-fertig').addEventListener('click', async () => {
      await aendere((alt) => ({ ...alt, ...sammle() }));
      const b = bewerteProtokoll(pr());
      const uf = await unterschreibenLassen({
        titel: v.unterschriften[0][1],
        text: `${v.titel} vom ${formatDatum(pr().datum)}: ${!b.bewertet && b.ok ? 'Angaben geprüft und bestätigt' : b.ok ? 'keine Mängel festgestellt' : `${b.maengel.length} ${b.maengel.length === 1 ? 'Mangel' : 'Mängel'} festgestellt`}.`,
        name: betrieb.inhaber || '', ort: p.ort || betrieb.ort || '',
      });
      if (!uf) return;
      await aendere((alt) => ({ ...alt, abgeschlossen: true, unterschriften: { ...(alt.unterschriften || {}), firma: uf } }), { neuZeichnen: true });
      toast('Protokoll abgeschlossen', 'ok');
      if (await bestaetigen(`Soll auch ${v.unterschriften[1][1]} jetzt unterschreiben?`, { ja: 'Ja, unterschreiben', nein: 'Später', gefahr: false })) await kundeUnterschreibt();
      else pdfAnzeigen();
    });
  }

  function maengelSheetProt() {
    const liste = offeneUebernahme(p, pr());
    if (!liste.length) return;
    const vorschlag = (() => { const d = new Date(`${heuteIso()}T12:00:00`); d.setDate(d.getDate() + 14); return d.toISOString().slice(0, 10); })();
    const s = sheet(`
      <h3>Mängel übernehmen</h3>
      <p class="mute" style="margin-top:-8px">In der Mängelliste des Projekts verfolgst du Frist und Erledigung. Ist die Frist bald erreicht, steht der Mangel in der Übersicht.</p>
      <form id="pmf">
        <div class="karte">${liste.map((m) => `<label class="zeile check-zeile"><input type="checkbox" name="m" value="${esc(m.schluessel)}" checked><span class="zeile-main"><span class="zeile-titel">${esc(m.text)}</span><span class="zeile-sub">${esc([m.ort, m.frist ? `bis ${formatDatum(m.frist)}` : '', m.fotoId ? '📷' : ''].filter(Boolean).join(' · '))}</span></span></label>`).join('')}</div>
        <label class="feld" style="margin-top:12px"><span>Frist für Mängel ohne eigene Frist</span><input type="date" name="frist" value="${esc(vorschlag)}"></label>
        <button class="btn block" type="submit">Übernehmen</button>
      </form>`);
    s.querySelector('#pmf').addEventListener('submit', (e) => {
      e.preventDefault();
      const auswahl = [...e.target.querySelectorAll('[name=m]:checked')].map((c) => c.value);
      const frist = e.target.frist.value;
      if (!auswahl.length) { schliesseSheet(); return; }
      kette = kette.then(async () => {
        const r = maengelUebernehmen(p, pr(), { uidFn: uid, frist, auswahl });
        p = await speichereProjekt(r.projekt);
        schliesseSheet();
        zeichne();
        toast(`${r.neu.length} ${r.neu.length === 1 ? 'Mangel' : 'Mängel'} in die Mängelliste übernommen`, 'ok');
      }).catch((err) => { if (err.code !== 'konflikt') toast(err.message, 'fehler'); });
    });
  }

  async function kundeUnterschreibt() {
    const b = bewerteProtokoll(pr());
    const uk = await unterschreibenLassen({
      titel: v.unterschriften[1][1],
      text: `Ich habe das ${v.titel} vom ${formatDatum(pr().datum)} zur Kenntnis genommen${b.maengel.length ? ` (${b.maengel.length} ${b.maengel.length === 1 ? 'Mangel' : 'Mängel'} festgestellt)` : ''}.`,
      name: personName(kunde), ort: p.ort || kunde?.ort || '',
    });
    if (!uk) return;
    await aendere((alt) => ({ ...alt, unterschriften: { ...(alt.unterschriften || {}), kunde: uk } }), { neuZeichnen: true });
    pdfAnzeigen();
  }

  async function fotosFuerPdf(x) {
    return Promise.all(fotosGeordnet(x).map(async (f) => {
      const e = akte.get(f.id) || await store.get('akte', f.id).catch(() => null);
      let bild = e?.vorschau || (e?.url?.startsWith('data:image/') ? e.url : null);
      if (!bild && e?.url) {
        try { bild = await bildAlsDataUrl(await (await fetch(e.url)).blob(), { maxSeite: 900, qualitaet: 0.6 }); } catch { bild = null; }
      }
      return { ...f, bild };
    }));
  }

  function pdfAnzeigen() {
    const x = pr();
    const b = bewerteProtokoll(x);
    pdfSheet({
      titel: v.titel,
      untertitel: `${formatDatum(x.datum)} · ${b.ok ? 'ohne Mängel' : `${b.maengel.length} ${b.maengel.length === 1 ? 'Mangel' : 'Mängel'}`}`,
      kunde,
      erzeuge: async () => (await import('./pdf.js')).protokollPdf({ projekt: p, pr: x, betrieb, kunde, fotos: await fotosFuerPdf(x) }),
      mail: { betreff: `${v.titel} ${anzeigeTitel(p)}`, text: `Guten Tag,\n\nanbei erhalten Sie das ${v.titel} vom ${formatDatum(x.datum)}.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}` },
    });
  }

  zeichne();
}

// ---------------------------------------------------------------------------
// Vorlagen
// ---------------------------------------------------------------------------
async function waehleVorlage(entwurf) {
  const vorlagen = (await store.list('vorlagen')).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  if (!vorlagen.length) { toast('Noch keine Vorlagen. Im Projekt über „…“ → „Als Vorlage speichern“ anlegen.'); return; }
  const s = sheet(`
    <h3>Aus Vorlage erstellen</h3>
    <p class="mute" style="margin-top:-8px">Sofort fertig kalkuliert, ohne KI. Mengen und Preise danach im Projekt anpassen.</p>
    <div class="karte">${vorlagen.map((v) => `
      <button type="button" class="zeile" data-v="${esc(v.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(v.name)}</span><span class="zeile-sub">${v.positionen.length} Positionen · ${esc(formatEuro(summen(v.positionen, betrieb).netto))} netto</span></span>
        <span class="pfeil">›</span>
      </button>`).join('')}</div>`);
  s.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', async () => {
    const v = vorlagen.find((x) => x.id === b.dataset.v);
    const p = projektAusVorlage(v, { id: uid(), kundeId: entwurf.kundeId || '', ort: entwurf.ort || '' });
    if (entwurf.beschreibung?.trim()) p.beschreibung = entwurf.beschreibung.trim();
    await speichereProjekt(p);
    sessionStorage.removeItem(ENTWURF_KEY);
    toast('Projekt aus Vorlage erstellt', 'ok');
    geheZu(`#/p/${p.id}`);
  }));
}

// ---------------------------------------------------------------------------
// Eigene Protokollvorlagen (betrieb.eigeneProtokolle)
// ---------------------------------------------------------------------------
async function renderProtokollvorlagen() {
  const alle = () => betrieb.eigeneProtokolle || [];
  const aktiv = alle().filter((v) => !v.geloescht).sort((a, b) => a.titel.localeCompare(b.titel, 'de'));
  const gruppen = new Map();
  for (const v of PROTOKOLL_VORLAGEN) { if (!gruppen.has(v.gewerk)) gruppen.set(v.gewerk, []); gruppen.get(v.gewerk).push(v); }
  const anzahl = (v) => v.abschnitte.reduce((n, a) => n + (a.punkte || a.felder || a.spalten || []).length, 0);
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Protokollvorlagen</h1>
    <p class="mute">Stell dir eigene Protokolle zusammen: Prüfpunkte mit i. O. / Mangel, Eingabefelder mit Grenzwerten, Tabellen und eine Mängelliste. Du kannst auch eine mitgelieferte Vorlage kopieren und anpassen. Eigene Vorlagen erscheinen bei jedem Projekt unter „Neues Protokoll“.</p>
    <h2 class="h2">Eigene Vorlagen <small>${aktiv.length || ''}</small></h2>
    ${aktiv.length ? `<div class="karte">${aktiv.map((v) => `
      <div class="zeile schluss-zeile">
        <button type="button" class="zeile-main" data-bearbeiten="${esc(v.id)}"><span class="zeile-titel">${esc(v.titel)}</span><span class="zeile-sub">${esc([v.gewerk, `${v.abschnitte.length} ${v.abschnitte.length === 1 ? 'Abschnitt' : 'Abschnitte'}`, `${anzahl(v)} Punkte`, v.wiederkehr ? WIEDERHOLUNGEN.find(([m]) => m === v.wiederkehr.monate)?.[1] : ''].filter(Boolean).join(' · '))}</span></button>
        <button type="button" class="rund" data-weg="${esc(v.id)}" aria-label="Vorlage ${esc(v.titel)} löschen">✕</button>
      </div>`).join('')}</div>` : '<p class="mute">Noch keine eigenen Vorlagen.</p>'}
    <button type="button" class="btn block" id="pv-neu" style="margin-top:12px">＋ Neue Vorlage</button>
    <h2 class="h2">Mitgelieferte Vorlage kopieren</h2>
    <div class="vorlagen-liste">${[...gruppen.entries()].map(([g, liste]) => `<div class="label"><span>${esc(g)}</span></div><div class="karte">${liste.map((v) => `<button type="button" class="zeile" data-kopie="${esc(v.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(v.titel)}</span><span class="zeile-sub">${v.abschnitte.length} Abschnitte · kopieren und anpassen</span></span><span class="pfeil">›</span></button>`).join('')}</div>`).join('')}</div>`;
  view.querySelector('#pv-neu').addEventListener('click', () => protokollvorlageEditor({ titel: '', gewerk: '', unterschrift1: 'Auftragnehmer', unterschrift2: 'Auftraggeber', monate: 0, abschnitte: [
    { typ: 'felder', titel: 'Allgemein', text: 'Objekt / Anlage\nAnlass: Erstprüfung / Wiederholungsprüfung / Störung' },
    { typ: 'check', titel: 'Prüfung', text: '' },
    { typ: 'maengel', titel: 'Mängel', text: '' },
  ] }));
  view.querySelectorAll('[data-bearbeiten]').forEach((b) => b.addEventListener('click', () => {
    const v = alle().find((x) => x.id === b.dataset.bearbeiten);
    if (v) protokollvorlageEditor(editorAusVorlage(v), v);
  }));
  view.querySelectorAll('[data-kopie]').forEach((b) => b.addEventListener('click', () => {
    const v = PROTOKOLL_VORLAGEN.find((x) => x.id === b.dataset.kopie);
    if (v) protokollvorlageEditor(editorAusVorlage(v, { kopie: true }));
  }));
  view.querySelectorAll('[data-weg]').forEach((b) => b.addEventListener('click', async () => {
    const v = alle().find((x) => x.id === b.dataset.weg);
    if (!v || !(await bestaetigen(`Vorlage „${v.titel}“ löschen? Protokolle, die schon damit angelegt sind, bleiben unverändert.`, { ja: 'Löschen' }))) return;
    await speichereBetrieb({ eigeneProtokolle: alle().map((x) => (x.id === v.id ? { ...x, geloescht: true, geaendert: heuteIso() } : x)) });
    toast('Vorlage gelöscht', 'ok');
    route();
  }));
}

/** Editor für eine eigene Protokollvorlage; `alt` ist die gespeicherte Fassung. */
function protokollvorlageEditor(modell, alt = null) {
  let m = JSON.parse(JSON.stringify(modell));
  const arten = Object.fromEntries(ABSCHNITT_ARTEN);
  const gewerke = [...new Set([...(betrieb.gewerke || []), ...PROTOKOLL_VORLAGEN.map((v) => v.gewerk)])];
  const lies = () => {
    const f = view.querySelector('#pvf');
    if (!f) return;
    m = { ...m, titel: f.titel.value, gewerk: f.gewerk.value, unterschrift1: f.unterschrift1.value, unterschrift2: f.unterschrift2.value, monate: Number(f.monate.value) || 0 };
    m.abschnitte = [...f.querySelectorAll('[data-abschnitt]')].map((el, i) => ({
      k: m.abschnitte[i]?.k || '',
      typ: el.querySelector('[name=typ]').value,
      titel: el.querySelector('[name=atitel]').value,
      text: el.querySelector('[name=text]')?.value || '',
      vorgabe: el.querySelector('[name=vorgabe]')?.value || '',
    }));
  };
  const platzhalter = { check: 'Ein Prüfpunkt pro Zeile, z. B.\nSchutzleiter angeschlossen\nBeschriftung vorhanden', felder: 'Ein Feld pro Zeile, z. B.\nHersteller\nAnlagendruck (bar) 1-3\nArt: Neubau / Bestand\nNächste Prüfung [datum]', tabelle: 'Eine Spalte pro Zeile, z. B.\nRaum\nZustand [zustand]\nFläche (m²)\nBemerkung' };
  const zeichne = () => {
    view.innerHTML = `${kopf({ zurueck: '#/protokollvorlagen' })}
      <h1 class="h1">${alt ? 'Vorlage bearbeiten' : 'Neue Protokollvorlage'}</h1>
      <form id="pvf" novalidate>
        <div class="karte pr-karte">
          <label class="feld"><span>Name des Protokolls</span><input name="titel" maxlength="120" required value="${esc(m.titel)}" placeholder="z. B. Wartungsprotokoll Lüftungsanlage"></label>
          <label class="feld"><span>Gewerk</span><input name="gewerk" maxlength="60" list="pv-gewerke" value="${esc(m.gewerk)}" placeholder="z. B. Lüftung"><datalist id="pv-gewerke">${gewerke.map((g) => `<option value="${esc(g)}">`).join('')}</datalist></label>
          <div class="reihe">
            <label class="feld"><span>Unterschrift 1</span><input name="unterschrift1" maxlength="60" value="${esc(m.unterschrift1)}" placeholder="Auftragnehmer"></label>
            <label class="feld"><span>Unterschrift 2</span><input name="unterschrift2" maxlength="60" value="${esc(m.unterschrift2)}" placeholder="Auftraggeber"></label>
          </div>
          <label class="feld"><span>Nächster Termin (Erinnerung)</span><select name="monate">${WIEDERHOLUNGEN.map(([mo, l]) => `<option value="${mo}" ${Number(m.monate) === mo ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        </div>
        ${m.abschnitte.map((a, i) => `
        <div class="karte pr-karte pv-abschnitt" data-abschnitt="${i}">
          <div class="pv-kopf">
            <strong>Abschnitt ${i + 1}</strong>
            <span class="pv-knoepfe">
              <button type="button" class="rund" data-hoch="${i}" aria-label="Abschnitt ${i + 1} nach oben" ${i === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="rund" data-runter="${i}" aria-label="Abschnitt ${i + 1} nach unten" ${i === m.abschnitte.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" class="rund" data-entfernen="${i}" aria-label="Abschnitt ${i + 1} entfernen">✕</button>
            </span>
          </div>
          <div class="reihe">
            <label class="feld"><span>Art</span><select name="typ" data-typ="${i}">${ABSCHNITT_ARTEN.map(([k, l]) => `<option value="${k}" ${a.typ === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
            <label class="feld"><span>Überschrift</span><input name="atitel" maxlength="80" value="${esc(a.titel)}" placeholder="${esc(arten[a.typ] || '')}"></label>
          </div>
          ${a.typ === 'maengel' ? '<p class="mute klein">Tabelle mit Mangel, Ort, Frist und Erledigt. Offene Mängel lassen sich nach dem Abschluss in die Mängelliste des Projekts übernehmen.</p>' : `
          <label class="feld"><span>${a.typ === 'check' ? 'Prüfpunkte' : a.typ === 'felder' ? 'Felder' : 'Spalten'} <small class="mute">· eine pro Zeile${a.typ === 'check' ? ', bewertet mit i. O. / Mangel / entfällt' : ''}</small></span><textarea name="text" rows="${Math.min(14, Math.max(4, String(a.text || '').split('\n').length + 1))}" placeholder="${esc(platzhalter[a.typ])}">${esc(a.text || '')}</textarea></label>
          ${a.typ === 'tabelle' ? `<label class="feld"><span>Vorgegebene Zeilen <small class="mute">· optional, Eintrag der ersten Spalte, einer pro Zeile</small></span><textarea name="vorgabe" rows="3" placeholder="z. B.\nFlur\nKüche\nBad">${esc(a.vorgabe || '')}</textarea></label>` : ''}`}
        </div>`).join('')}
        <div class="chip-reihe" style="margin:4px 0 14px">${ABSCHNITT_ARTEN.map(([k, l]) => `<button type="button" class="chip" data-plus="${k}">＋ ${esc(l.replace(/ \(.*\)$/, ''))}</button>`).join('')}</div>
        <details class="karte pr-karte pv-hilfe">
          <summary>So schreibst du Felder und Spalten</summary>
          <ul class="mute klein">
            <li><code>Hersteller</code> – Textfeld</li>
            <li><code>Anlagendruck (bar) 1-3</code> – Zahl mit Einheit; außerhalb von 1 bis 3 zählt als Mangel. Auch <code>min 1</code> oder <code>max 0</code>.</li>
            <li><code>Bauart: Neubau / Bestand / Umbau</code> – Auswahl</li>
            <li><code>Nächste Prüfung [datum]</code> – auch <code>[zahl]</code>, <code>[zeit]</code>, <code>[lang]</code> (mehrzeiliger Text) und <code>[text]</code></li>
            <li><code>Zustand [zustand]</code> – nur in Tabellen: i. O. / Mangel / entfällt je Zeile</li>
          </ul>
        </details>
        <div class="reihe">
          <button type="button" class="btn sekundaer" id="pv-vorschau">PDF-Vorschau</button>
          <button type="submit" class="btn">Speichern</button>
        </div>
      </form>`;
    const f = view.querySelector('#pvf');
    f.querySelectorAll('[data-typ]').forEach((el) => el.addEventListener('change', () => { lies(); zeichne(); }));
    f.querySelectorAll('[data-plus]').forEach((b) => b.addEventListener('click', () => {
      lies();
      m.abschnitte.push({ typ: b.dataset.plus, titel: '', text: '' });
      zeichne();
      view.querySelector(`[data-abschnitt="${m.abschnitte.length - 1}"] [name=atitel]`)?.focus();
    }));
    const tausche = (i, j) => { lies(); [m.abschnitte[i], m.abschnitte[j]] = [m.abschnitte[j], m.abschnitte[i]]; zeichne(); };
    f.querySelectorAll('[data-hoch]').forEach((b) => b.addEventListener('click', () => tausche(Number(b.dataset.hoch), Number(b.dataset.hoch) - 1)));
    f.querySelectorAll('[data-runter]').forEach((b) => b.addEventListener('click', () => tausche(Number(b.dataset.runter), Number(b.dataset.runter) + 1)));
    f.querySelectorAll('[data-entfernen]').forEach((b) => b.addEventListener('click', () => { lies(); m.abschnitte.splice(Number(b.dataset.entfernen), 1); zeichne(); }));
    const definition = () => {
      lies();
      return vorlageAusEditor({ ...m, id: alt?.id || `e-${uid()}` }, alt);
    };
    f.querySelector('#pv-vorschau').addEventListener('click', async () => {
      let def;
      try { def = definition(); } catch (err) { toast(err.message, 'fehler'); return; }
      const pr = { id: 'vorschau', vorlage: def.id, vorlageDef: def, titel: def.titel, datum: heuteIso(), werte: {}, tabellen: Object.fromEntries(def.abschnitte.filter((a) => a.typ === 'tabelle').map((a) => [a.k, (a.vorgabe || []).map((z, i) => ({ id: `v${i}`, ...z }))])), unterschriften: {}, fotos: [], wiederholung: def.wiederkehr?.monate || 0 };
      pdfSheet({ titel: 'Vorschau', untertitel: 'Leeres Protokoll nach dieser Vorlage – auch zum Ausdrucken', erzeuge: async () => (await import('./pdf.js')).protokollPdf({ projekt: { id: 'vorschau', titel: 'Beispielprojekt' }, pr, betrieb, kunde: null, blanko: true }) });
    });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      let def;
      try { def = definition(); } catch (err) { toast(err.message, 'fehler'); return; }
      def.geaendert = heuteIso();
      const liste = betrieb.eigeneProtokolle || [];
      const neu = liste.some((x) => x.id === def.id) ? liste.map((x) => (x.id === def.id ? def : x)) : [...liste, def];
      try {
        await speichereBetrieb({ eigeneProtokolle: neu });
      } catch (err) { toast(err.message, 'fehler'); return; }
      toast(alt ? 'Vorlage gespeichert' : 'Vorlage angelegt', 'ok');
      if (location.hash === '#/protokollvorlagen') route(); else geheZu('#/protokollvorlagen');
    });
  };
  zeichne();
  window.scrollTo(0, 0);
}

async function renderVorlagen() {
  const vorlagen = (await store.list('vorlagen')).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  view.innerHTML = `
    ${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Vorlagen</h1>
    <p class="mute">Im Projekt über „…“ → „★ Als Vorlage speichern“ anlegen. Neue Projekte dann unter „Neu“ → „📋 Aus Vorlage“.</p>
    <div class="karte">${vorlagen.map((v) => `
      <button type="button" class="zeile" data-v="${esc(v.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(v.name)}</span><span class="zeile-sub">${v.positionen.length} Positionen · ${esc(formatEuro(summen(v.positionen, betrieb).netto))} netto</span></span>
        <span class="pfeil">›</span>
      </button>`).join('') || '<p class="mute" style="padding:14px 0">Noch keine Vorlagen.</p>'}</div>`;
  view.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => {
    const v = vorlagen.find((x) => x.id === b.dataset.v);
    const s = sheet(`
      <h3>${esc(v.name)}</h3>
      <div class="karte" style="margin-bottom:12px">${v.positionen.map((ps) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(ps.bezeichnung)}</span><span class="zeile-sub">${esc(formatMenge(ps.menge))} ${esc(ps.einheit)} × ${esc(formatEuro(ps.einzelpreis))}</span></span></div>`).join('')}</div>
      <form id="vf"><label class="feld"><span>Name</span><input name="name" value="${esc(v.name)}" required></label>
      <button class="btn block" type="submit">Umbenennen</button></form>
      <button type="button" class="btn gefahr block" id="del" style="margin-top:10px">Vorlage löschen</button>`);
    s.querySelector('#vf').addEventListener('submit', async (e) => {
      e.preventDefault();
      await store.put('vorlagen', { ...v, name: formularDaten(e.target).name || v.name });
      route();
    });
    s.querySelector('#del').addEventListener('click', async () => {
      if (!(await bestaetigen('Vorlage löschen?', { ja: 'Löschen' }))) return;
      await store.remove('vorlagen', v.id);
      route();
    });
  }));
}

// ---------------------------------------------------------------------------
// Materialliste
// ---------------------------------------------------------------------------
function materialSheet(p) {
  let projekt = p;
  const liste = materialListe(p);
  const zeichne = () => {
    const ab = projekt.materialAbgehakt || {};
    const fertig = liste.filter((m) => ab[m.schluessel]).length;
    const materialPos = () => (projekt.ergebnis?.positionen || []).filter((pos) => artVon(pos) === 'material');
    const offeneIds = () => (s?.querySelector('#nur-offen')?.checked ? new Set(liste.filter((m) => !(projekt.materialAbgehakt || {})[m.schluessel]).map((m) => m.schluessel)) : null);
    const bestellung = bestellListe(materialPos());
    let s = null;
    s = sheet(`
      <h3>Materialliste</h3>
      <p class="mute" style="margin-top:-8px">${fertig} von ${liste.length} besorgt · Abhaken beim Einkauf oder auf der Baustelle</p>
      <div class="karte" style="margin-bottom:12px">${liste.map((m) => `
        <label class="zeile check-zeile ${ab[m.schluessel] ? 'erledigt' : ''}">
          <input type="checkbox" data-m="${esc(m.schluessel)}" ${ab[m.schluessel] ? 'checked' : ''}>
          <span class="zeile-main"><span class="zeile-titel">${esc(formatMenge(m.menge))} ${esc(m.einheit)} ${esc(m.bezeichnung)}</span>${m.beschreibung ? `<span class="zeile-sub">${esc(m.beschreibung)}</span>` : ''}</span>
        </label>`).join('')}</div>
      <label class="check"><input type="checkbox" id="nur-offen" ${fertig ? 'checked' : ''}> <span>Nur noch nicht besorgtes Material senden</span></label>
      <div class="stack">
        ${navigator.share ? '<button type="button" class="btn block" data-t="teilen">Liste senden (WhatsApp, Mail …)</button>' : ''}
        <button type="button" class="btn ${navigator.share ? 'sekundaer' : ''} block" data-t="kopieren">Liste kopieren</button>
      </div>
      ${bestellung.some((g) => g.lieferantId) ? `<div class="label" style="margin-top:18px">Beim Großhändler bestellen</div>
        <div class="karte">${bestellung.map((g, i) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(g.lieferant)}</span><span class="zeile-sub">${g.zeilen.length} Artikel${g.lieferantId ? '' : ' ohne Artikelnummer'}</span></span>
          <button type="button" class="btn klein" data-b="${i}">Bestelltext</button>${g.lieferantId ? `<button type="button" class="btn klein sekundaer" data-csv="${i}">CSV</button>` : ''}</div>`).join('')}</div>
        <p class="mute klein">CSV (Artikelnummer;Menge;Einheit;Bezeichnung) passt in die Schnellerfassung der meisten Webshops. Es zählt die Auswahl „nur noch nicht besorgtes Material“.</p>` : ''}
      <div id="ids-bereich"></div>`);
    katalogDaten().then(({ lieferanten }) => {
      const mitIds = lieferanten.filter(idsBereit);
      const box = s.querySelector('#ids-bereich');
      if (!mitIds.length || !box) return;
      box.innerHTML = `<div class="label" style="margin-top:18px">Online im Shop bestellen (IDS-Connect)</div>
        <div class="karte">${mitIds.map((l) => { const n = positionenFuerShop(materialPos(), l.id).passend.length; return `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(l.name)}</span><span class="zeile-sub">${n ? `${n} Artikel mit Artikelnummer` : 'keine Artikel mit Artikelnummer'}</span></span>
          ${n ? `<button type="button" class="btn klein" data-ids-wks="${esc(l.id)}">In den Shop</button>` : ''}<button type="button" class="btn klein sekundaer" data-ids-hol="${esc(l.id)}">Warenkorb holen</button></div>`; }).join('')}</div>
        <p class="mute klein">„In den Shop“ legt das Material in den Warenkorb des Großhändlers – dort prüfen und bestellen. „Warenkorb holen“ übernimmt, was du im Shop zusammenstellst, in dieses Projekt.</p>`;
      box.querySelectorAll('[data-ids-wks]').forEach((b) => b.addEventListener('click', () => {
        const l = mitIds.find((x) => x.id === b.dataset.idsWks);
        const ids = offeneIds();
        idsWarenkorbSenden(l, projekt, materialPos().filter((pos) => !ids || ids.has(pos.id)));
      }));
      box.querySelectorAll('[data-ids-hol]').forEach((b) => b.addEventListener('click', () => idsOeffnen(mitIds.find((x) => x.id === b.dataset.idsHol), 'WKE', { projektId: projekt.id })));
    }).catch(() => {});
    s.querySelectorAll('[data-m]').forEach((c) => c.addEventListener('change', async () => {
      projekt = await speichereProjekt({ ...projekt, materialAbgehakt: { ...(projekt.materialAbgehakt || {}), [c.dataset.m]: c.checked } });
      c.closest('.zeile').classList.toggle('erledigt', c.checked);
      s.querySelector('p.mute').textContent = `${liste.filter((m) => projekt.materialAbgehakt[m.schluessel]).length} von ${liste.length} besorgt · Abhaken beim Einkauf oder auf der Baustelle`;
    }));
    const gruppe = (i) => bestellListe(materialPos(), { nurIds: offeneIds() }).find((g) => g.lieferantId === bestellung[i].lieferantId);
    s.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', async () => {
      const g = gruppe(Number(b.dataset.b));
      if (!g) { toast('Für diesen Großhändler ist alles besorgt.'); return; }
      const text = bestellText(g, { firma: betrieb.firmenname, kommission: [kundenName(await store.get('kunden', projekt.kundeId).catch(() => null)), projekt.ort].filter(Boolean).join(', '), betreff: projekt.ergebnis?.betreff || anzeigeTitel(projekt) });
      try {
        if (navigator.share) await navigator.share({ title: `Bestellung ${g.lieferant}`, text });
        else { await navigator.clipboard.writeText(text); toast('Bestelltext kopiert', 'ok'); }
      } catch (err) { if (err.name !== 'AbortError') toast('Teilen nicht möglich.', 'fehler'); }
    }));
    s.querySelectorAll('[data-csv]').forEach((b) => b.addEventListener('click', async () => {
      const g = gruppe(Number(b.dataset.csv));
      if (!g) { toast('Für diesen Großhändler ist alles besorgt.'); return; }
      await plattform.speichere(new Blob([`\ufeff${bestellCsv(g)}`], { type: 'text/csv;charset=utf-8' }), `Bestellung_${g.lieferant.replace(/[^\wäöüÄÖÜß-]+/g, '_')}.csv`);
    }));
    s.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', async () => {
      const text = materialText(projekt, { nurOffen: s.querySelector('#nur-offen').checked });
      try {
        if (b.dataset.t === 'teilen') await navigator.share({ title: 'Materialliste', text });
        else { await navigator.clipboard.writeText(text); toast('Liste kopiert', 'ok'); }
      } catch (err) { if (err.name !== 'AbortError') toast('Teilen nicht möglich – bitte „Liste kopieren“ nutzen.', 'fehler'); }
    }));
  };
  zeichne();
}

// ---------------------------------------------------------------------------
// Termine
// ---------------------------------------------------------------------------
const MONAT_KURZ = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

function terminAbschnitt(p) {
  const liste = [...(p.termine || [])].sort((a, b) => `${a.datum}${a.von}`.localeCompare(`${b.datum}${b.von}`));
  const heute = heuteIso();
  return `
    <h2 class="h2">Termine <small>${liste.length || ''}</small></h2>
    ${liste.length ? `<div class="karte">${liste.map((t) => `
      <button type="button" class="zeile ${t.datum < heute ? 'vergangen' : ''}" data-termin="${esc(t.id)}">
        <span class="termin-datum"><b>${esc(formatDatum(t.datum).slice(0, 2))}</b><span>${esc(MONAT_KURZ[Number(t.datum.slice(5, 7)) - 1])}</span></span>
        <span class="zeile-main"><span class="zeile-titel">${esc(t.titel)}</span><span class="zeile-sub">${esc(kurzDatum(t.datum))}${t.von ? ` · ${esc(t.von)}${t.bis ? `–${esc(t.bis)}` : ''} Uhr` : ' · ganztägig'}${t.notiz ? ` · ${esc(t.notiz)}` : ''}</span></span>
        <span class="pfeil">›</span>
      </button>`).join('')}</div>` : ''}
    ${terminLinkStatus(p)}
    <div class="chip-reihe" style="margin-top:10px">
      <button type="button" class="chip" id="termin-neu">＋ Termin</button>
      ${p.terminLink?.status === 'offen' ? '' : '<button type="button" class="chip" id="termin-link">🔗 Kunde wählt Termin</button>'}
      ${liste.some((t) => t.datum >= heute) ? '<button type="button" class="chip" id="termine-ics">📅 In den Kalender</button>' : ''}
    </div>`;
}

// ---------------------------------------------------------------------------
// Online-Terminbuchung: Kunde wählt per Link einen der vorgeschlagenen Termine
// ---------------------------------------------------------------------------
const slotText = (x) => `${kurzDatum(x.datum)} · ${x.von}–${x.bis} Uhr`;

function terminLinkStatus(p) {
  const tl = p.terminLink;
  if (!tl) return '';
  if (tl.status === 'offen') {
    return `<div class="karte" style="padding:10px 14px;margin-top:10px">
      <p style="margin:0 0 6px"><b>🔗 ${esc(tl.art || 'Termin')}: ${tl.slots.length} Vorschläge offen</b></p>
      <p class="mute klein" style="margin:0 0 8px">${esc(tl.slots.map(slotText).join(' · '))}<br>Link gültig bis ${esc(formatDatum(String(tl.ablaufAm).slice(0, 10)))}. Sobald der Kunde wählt, steht der Termin hier und in der Plantafel.</p>
      <div class="chip-reihe"><button type="button" class="chip" data-tl="senden">Link senden</button><button type="button" class="chip" data-tl="weg">Zurückziehen</button></div>
    </div>`;
  }
  if (tl.status === 'abgelehnt') {
    return `<div class="karte" style="padding:10px 14px;margin-top:10px">
      <p style="margin:0 0 6px"><b>📅 Kein Vorschlag passt dem Kunden</b></p>
      ${tl.antwort?.notiz ? `<p class="klein" style="margin:0 0 6px">„${esc(tl.antwort.notiz)}“</p>` : ''}
      ${tl.antwort?.telefon ? `<p class="mute klein" style="margin:0 0 6px">${esc(tl.antwort.name || '')} · <a href="tel:${esc(tl.antwort.telefon.replace(/[^\d+]/g, ''))}">${esc(tl.antwort.telefon)}</a></p>` : ''}
      <div class="chip-reihe"><button type="button" class="chip" data-tl="neu">Neue Vorschläge senden</button></div>
    </div>`;
  }
  if (tl.status === 'gebucht' && tl.gewaehlt) return `<p class="mute klein" style="margin-top:8px">✓ Online gebucht: ${esc(tl.art || 'Termin')} am ${esc(slotText(tl.gewaehlt))}</p>`;
  return '';
}

async function terminLinkDialog(p) {
  const heute = heuteIso();
  const [projekte, kunde] = await Promise.all([store.list('projekte'), p.kundeId ? store.get('kunden', p.kundeId) : null]);
  if (!kunde) { toast('Bitte zuerst einen Kunden auswählen.', 'fehler'); return; }
  const belegt = [...projekte.filter((x) => !x._geloescht).flatMap((x) => x.termine || []), ...reservierteSlots(projekte.filter((x) => x.id !== p.id), heute)];
  let ausGoogle = false;
  if (kalEinst().belegt !== false && kalender.bereit()) {
    try { belegt.push(...await kalender.belegt({ kalenderId: kalEinst().kalenderId, von: heute, bis: plusTageIso(heute, 22) })); ausGoogle = true; } catch { /* ohne Google weiter */ }
  }
  let eigene = [];
  const s = sheet(`
    <h3>🔗 Kunde wählt Termin</h3>
    <p class="mute" style="margin-top:-8px">Du schlägst freie Termine vor, ${esc(kundenName(kunde))} wählt per Link einen aus. Der Termin landet automatisch im Projekt und in der Plantafel.</p>
    <form id="tlf">
      <div class="reihe">
        <label class="feld"><span>Was?</span><input name="art" list="tl-arten" value="${esc(p.status === 'angenommen' ? 'Montage' : 'Besichtigung')}" maxlength="60" required></label>
        <label class="feld"><span>Dauer</span><select name="dauer">${[30, 60, 90, 120, 180, 240, 480].map((m) => `<option value="${m}" ${m === 60 ? 'selected' : ''}>${m < 60 ? `${m} Min.` : `${String(m / 60).replace('.', ',')} Std.`}</option>`).join('')}</select></label>
      </div>
      <datalist id="tl-arten">${TERMIN_ARTEN.map((a) => `<option value="${esc(a)}">`).join('')}</datalist>
      <div class="reihe">
        <label class="feld"><span>Arbeitszeit von</span><input name="von" type="time" value="${esc(betrieb.terminVon || '08:00')}"></label>
        <label class="feld"><span>bis</span><input name="bis" type="time" value="${esc(betrieb.terminBis || '16:00')}"></label>
      </div>
      <div class="label"><span>Freie Termine (nächste 3 Wochen)</span></div>
      <div class="karte" id="tl-slots" style="padding:6px 12px"></div>
      <div class="reihe" style="margin-top:10px;align-items:end">
        <label class="feld"><span>Weiterer Termin</span><input name="xdatum" type="date" min="${esc(heute)}"></label>
        <label class="feld"><span>Beginn</span><input name="xvon" type="time"></label>
        <button type="button" class="btn sekundaer klein" id="tl-plus" style="margin-bottom:14px">＋</button>
      </div>
      <label class="feld"><span>Hinweis an den Kunden (optional)</span><textarea name="notiz" rows="2" maxlength="500" placeholder="z. B. Bitte Zugang zum Sicherungskasten freihalten."></textarea></label>
      <button class="btn block" type="submit">Link erstellen</button>
      <p class="mute klein">Belegte Zeiten aus allen Projektterminen${ausGoogle ? ', deinem Google-Kalender' : ''} und offenen Vorschlägen werden ausgelassen (mit 30 Min. Puffer). Der Link gilt 14 Tage.</p>
    </form>`);
  const form = s.querySelector('#tlf');
  const zeichne = () => {
    const vorher = new Set([...form.querySelectorAll('[data-slot]:checked')].map((c) => c.value));
    const neu = freieSlots(belegt, { heute, tage: 21, dauer: Number(form.dauer.value), von: form.von.value, bis: form.bis.value, land: betrieb.bundesland || 'NW', max: 8 });
    const alle = [...eigene, ...neu.filter((x) => !eigene.some((e) => e.datum === x.datum && e.von === x.von))]
      .sort((x, y) => `${x.datum}${x.von}`.localeCompare(`${y.datum}${y.von}`));
    s.querySelector('#tl-slots').innerHTML = alle.length ? alle.map((x, i) => {
      const wert = JSON.stringify(x);
      const an = vorher.size ? vorher.has(wert) : i < 6;
      return `<label class="check" style="margin:6px 0"><input type="checkbox" data-slot value="${esc(wert)}" ${an || eigene.includes(x) ? 'checked' : ''}> ${esc(slotText(x))}</label>`;
    }).join('') : '<p class="mute klein">Keine freien Zeiten gefunden – unten einen Termin von Hand hinzufügen.</p>';
  };
  zeichne();
  ['dauer', 'von', 'bis'].forEach((n) => form[n].addEventListener('change', zeichne));
  s.querySelector('#tl-plus').addEventListener('click', () => {
    const d = form.xdatum.value;
    const v = form.xvon.value;
    if (!d || !v) { toast('Bitte Datum und Beginn angeben.'); return; }
    const m = Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5)) + Number(form.dauer.value);
    eigene = [{ datum: d, von: v, bis: `${String(Math.min(23, Math.floor(m / 60))).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }, ...eigene];
    form.xdatum.value = ''; form.xvon.value = '';
    zeichne();
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const knopf = form.querySelector('[type="submit"]');
    knopf.disabled = true;
    try {
      const slots = slotsPruefen([...form.querySelectorAll('[data-slot]:checked')].map((c) => JSON.parse(c.value)), heute);
      const inhalt = terminLinkInhalt({ projekt: p, kunde, betrieb, slots, art: form.art.value.trim(), notiz: form.notiz.value.trim(), heute });
      const frisch = (await store.get('projekte', p.id)) || p;
      if (frisch.terminLink?.status === 'offen') await terminLinks.loesche(frisch.terminLink.token).catch(() => {});
      const token = terminLinks.neuerToken();
      await terminLinks.erstelle(token, nutzer.uid, { ...inhalt, meldeUrl: await pushMeldeUrl() });
      if (form.von.value !== (betrieb.terminVon || '08:00') || form.bis.value !== (betrieb.terminBis || '16:00')) await speichereBetrieb({ terminVon: form.von.value, terminBis: form.bis.value });
      const neu = await speichereProjekt({ ...frisch, terminLink: { token, status: 'offen', art: inhalt.art, slots: inhalt.slots, ablaufAm: inhalt.ablaufAm, erstelltAm: new Date().toISOString() } });
      schliesseSheet();
      route({ scroll: window.scrollY });
      await terminLinkSenden(neu, kunde);
    } catch (err) { knopf.disabled = false; toast(err.message, 'fehler'); }
  });
}

async function terminLinkSenden(p, kunde = null) {
  kunde = kunde || (p.kundeId ? await store.get('kunden', p.kundeId) : null) || {};
  const tl = p.terminLink;
  const url = terminLinks.url(tl.token);
  const text = `${briefAnredeText(kunde)}\n\nfür ${tl.art ? `den Termin „${tl.art}“` : 'unseren Termin'} habe ich Ihnen ${tl.slots.length === 1 ? 'einen Vorschlag' : `${tl.slots.length} Vorschläge`} zusammengestellt. Bitte wählen Sie hier den passenden aus – das dauert nur einen Moment:\n${url}\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}\n${betrieb.firmenname}${betrieb.telefon ? `\n${betrieb.telefon}` : ''}`;
  const betreff = `Terminvorschläge: ${tl.art || 'Termin'}`;
  const wa = whatsappNummer(kunde.mobil || kunde.telefon);
  const kannSenden = !!kunde.email && mail.verfuegbar && mail.bereit();
  const s = sheet(`
    <h3>Terminvorschläge senden</h3>
    <p class="mute" style="margin-top:-8px">${esc(kundenName(kunde) || 'Kunde')} · ${tl.slots.length} Vorschläge</p>
    <label class="feld"><span>Nachricht</span><textarea id="tls-text" rows="9">${esc(text)}</textarea></label>
    <div style="display:grid;gap:8px;margin-top:10px">
      ${kannSenden ? `<button type="button" class="btn block" data-tls="mail">✉️ Per E-Mail an ${esc(kunde.email)} senden</button>` : ''}
      ${kunde.email ? `<button type="button" class="btn ${kannSenden ? 'sekundaer' : ''} block" data-tls="mailto">E-Mail an ${esc(kunde.email)} vorbereiten</button>` : ''}
      ${wa ? `<button type="button" class="btn sekundaer block" data-tls="whatsapp">💬 Per WhatsApp an ${esc(kunde.mobil || kunde.telefon)}</button>` : ''}
      <button type="button" class="btn sekundaer block" data-tls="kopieren">${navigator.share ? 'Teilen …' : 'Nachricht kopieren'}</button>
      <button type="button" class="btn sekundaer block" data-tls="link">Nur den Link kopieren</button>
    </div>`);
  s.querySelectorAll('[data-tls]').forEach((btn) => btn.addEventListener('click', async () => {
    const art = btn.dataset.tls;
    const t = s.querySelector('#tls-text').value.trim();
    try {
      if (art === 'mail') { btn.disabled = true; await mail.sende({ an: kunde.email, betreff, text: t }); toast(`Terminvorschläge an ${kunde.email} gesendet`, 'ok'); }
      else if (art === 'mailto') location.href = `mailto:${encodeURIComponent(kunde.email)}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(t)}`;
      else if (art === 'whatsapp') window.open(`https://wa.me/${wa}?text=${encodeURIComponent(t)}`, '_blank', 'noopener');
      else if (art === 'kopieren' && navigator.share) {
        try { await navigator.share({ title: betreff, text: t }); } catch (err) { if (err?.name === 'AbortError') return; throw err; }
      } else { await navigator.clipboard.writeText(art === 'link' ? url : t); toast(art === 'link' ? 'Link kopiert' : 'Nachricht kopiert', 'ok'); }
      schliesseSheet();
    } catch (err) { btn.disabled = false; toast(err.message || 'Senden fehlgeschlagen', 'fehler'); }
  }));
}

const terminLinkGeprueft = new Map();
let terminPruefungLaeuft = false;
async function synchronisiereTerminLinks(projekte) {
  if (terminPruefungLaeuft) return;
  const jetzt = Date.now();
  const offen = projekte.filter((p) => p.terminLink?.status === 'offen' && !(jetzt - (terminLinkGeprueft.get(p.terminLink.token) || 0) < 30000));
  if (!offen.length) return;
  terminPruefungLaeuft = true;
  const vorher = plattform.pfad();
  let geaendert = 0;
  try {
    for (const p of offen) {
      terminLinkGeprueft.set(p.terminLink.token, jetzt);
      const link = await terminLinks.lies(p.terminLink.token).catch(() => null);
      const frisch = link && link.status !== 'offen' ? (await store.get('projekte', p.id)) || p : p;
      const neu = terminAntwortUebernehmen(frisch, link, { id: uid() });
      if (!neu) continue;
      await speichereProjekt(neu);
      geaendert++;
      if (neu.terminLink.status === 'gebucht') toast(`📅 ${neu.terminLink.antwort.name || 'Der Kunde'} hat ${neu.terminLink.art || 'einen Termin'} am ${slotText(neu.terminLink.gewaehlt)} gebucht`, 'ok');
      else toast(`${neu.terminLink.antwort?.name || 'Der Kunde'}: keiner der Terminvorschläge passt${neu.terminLink.antwort?.notiz ? ` – „${neu.terminLink.antwort.notiz.slice(0, 80)}“` : ''}`);
    }
  } finally { terminPruefungLaeuft = false; }
  if (geaendert && plattform.pfad() === vorher && !document.getElementById('sheet-bg')) route();
}

// ---------------------------------------------------------------------------
// Google Kalender: Projekttermine übertragen (je Gerät/Benutzer eingestellt)
// ---------------------------------------------------------------------------
const KAL_EINST = 'kk-kalender-einst';
// Was in den Kalender-Terminen steht (ändert es sich, wird abgeglichen)
const kalenderMerkmale = (p) => (p ? JSON.stringify([p.termine || [], p.titel, p.strasse, p.plz, p.ort, p.kundeId, !!p._geloescht]) : '');
function kalEinst() { try { return { kalenderId: 'primary', auto: false, belegt: true, ...JSON.parse(localStorage.getItem(KAL_EINST) || '{}') }; } catch { return { kalenderId: 'primary', auto: false, belegt: true }; } }
function kalEinstSetzen(update) { localStorage.setItem(KAL_EINST, JSON.stringify({ ...kalEinst(), ...update })); }

let kalTimer = null;
let kalLaeuft = null;
function planeKalenderAbgleich(ms = 4000) {
  const e = kalEinst();
  if (!e.auto) return;
  if (!kalender.bereit()) { kalEinstSetzen({ offen: true }); return; }
  clearTimeout(kalTimer);
  kalTimer = setTimeout(() => kalenderAbgleich().catch(() => {}), ms);
}

async function kalenderAbgleich({ melden = false } = {}) {
  if (kalLaeuft) return kalLaeuft;
  kalLaeuft = (async () => {
    const heute = heuteIso();
    const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
    try {
      const r = await kalender.abgleichen({ kalenderId: kalEinst().kalenderId, projekte, kunden, von: plusTageIso(heute, -30), bis: plusTageIso(heute, 400), appUrl: new URL('./', location.href).href });
      kalEinstSetzen({ offen: false, letzter: { zeit: Date.now(), ...r, fehler: r.fehler.slice(0, 5) } });
      if (melden || r.fehler.length) toast(`Google Kalender: ${r.geschrieben} übertragen, ${r.geloescht} entfernt${r.fehler.length ? `, ${r.fehler.length} Fehler` : ''}`, r.fehler.length ? 'fehler' : 'ok');
      return r;
    } catch (err) {
      if (err.code === 'kein-token') kalEinstSetzen({ offen: true });
      kalEinstSetzen({ letzter: { ...(kalEinst().letzter || {}), fehlerText: err.message } });
      if (melden) throw err;
      return null;
    }
  })();
  try { return await kalLaeuft; } finally { kalLaeuft = null; }
}

async function renderKalender() {
  const e = kalEinst();
  const bereit = kalender.bereit();
  const eingerichtet = await kalender.vorbereiten().catch(() => false);
  const l = e.letzter;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Google Kalender</h1>
    <p class="mute">Alle Projekttermine – auch online gebuchte – erscheinen in deinem Google-Kalender, auf dem Handy wie am PC. Berger KI ist dabei führend: ändern oder löschen bitte in Berger KI, sonst wird es beim nächsten Abgleich zurückgesetzt. Deine eigenen Google-Termine bleiben unberührt und werden bei Terminvorschlägen als belegt berücksichtigt.</p>
    <div class="karte" style="padding:12px 14px">
      <p style="margin:0 0 10px"><b>${bereit ? '✓ Verbunden' : 'Nicht verbunden'}</b>${bereit && !kalender.demo ? '<span class="mute klein"> · Google meldet die Verbindung nach etwa einer Stunde ab; dann einmal neu verbinden.</span>' : ''}</p>
      ${eingerichtet ? `<button type="button" class="btn ${bereit ? 'sekundaer' : ''} block" id="kal-verbinden">${bereit ? '↻ Jetzt abgleichen' : '🗓 Mit Google Kalender verbinden'}</button>`
        : '<p class="fehler">Google ist noch nicht eingerichtet: Unter Benutzer & Rollen → Verbindungen die Google-Client-ID eintragen (dieselbe wie für Gmail). In der Google Cloud Console zusätzlich die „Google Calendar API“ aktivieren.</p>'}
      ${l?.zeit ? `<p class="mute klein" style="margin:8px 0 0">Letzter Abgleich: ${esc(new Date(l.zeit).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }))} · ${l.geschrieben ?? 0} übertragen, ${l.geloescht ?? 0} entfernt, ${l.unveraendert ?? 0} unverändert${(l.fehler || []).length ? ` · Fehler: ${esc(l.fehler.join('; '))}` : ''}</p>` : ''}
      ${l?.fehlerText ? `<p class="fehler klein">${esc(l.fehlerText)}</p>` : ''}
    </div>
    <form id="kal-form" class="karte" style="padding:12px 14px;margin-top:14px">
      <label class="check"><input type="checkbox" name="auto" ${e.auto ? 'checked' : ''}> Automatisch abgleichen, sobald Termine sich ändern</label>
      <label class="check"><input type="checkbox" name="belegt" ${e.belegt !== false ? 'checked' : ''}> Belegte Zeiten aus Google bei „Kunde wählt Termin“ auslassen</label>
      <label class="feld"><span>Kalender</span><input name="kalenderId" value="${esc(e.kalenderId === 'primary' ? '' : e.kalenderId)}" placeholder="leer = Hauptkalender; sonst Kalender-ID, z. B. …@group.calendar.google.com"></label>
      <p class="mute klein" style="margin-top:-4px">Für einen eigenen Firmenkalender: in Google Kalender → Einstellungen des Kalenders → „Kalender-ID“ kopieren. Übertragen werden Termine von 30 Tagen zurück bis ein Jahr voraus.</p>
      <button type="submit" class="btn sekundaer block">Speichern</button>
      ${bereit && !kalender.demo ? '<button type="button" class="btn sekundaer block" id="kal-trennen" style="margin-top:8px">Verbindung trennen</button>' : ''}
    </form>`;
  view.querySelector('#kal-verbinden')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    try {
      await kalender.verbinden();
      await kalenderAbgleich({ melden: true });
    } catch (err) { toast(err.message, 'fehler'); }
    route({ scroll: window.scrollY });
  });
  view.querySelector('#kal-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const id = f.kalenderId.value.trim();
    if (id && !/^[\w.@+-]{3,200}$/.test(id)) { toast('Die Kalender-ID sieht nicht richtig aus.', 'fehler'); return; }
    kalEinstSetzen({ auto: f.auto.checked, belegt: f.belegt.checked, kalenderId: id || 'primary' });
    toast('Gespeichert', 'ok');
    if (f.auto.checked && kalender.bereit()) planeKalenderAbgleich(100);
    route({ scroll: window.scrollY });
  });
  view.querySelector('#kal-trennen')?.addEventListener('click', () => { kalender.trennen(); toast('Google Kalender getrennt', 'ok'); route(); });
}

function ladeKalender(termine, dateiname) {
  const ics = kalenderIcs(termine, { firma: betrieb.firmenname });
  plattform.speichere(new Blob([ics], { type: 'text/calendar;charset=utf-8' }), dateiname)
    .then(() => toast('Kalenderdatei erstellt – antippen zum Eintragen', 'ok'))
    .catch((err) => { if (err?.code !== 'declined') toast('Kalenderdatei fehlgeschlagen', 'fehler'); });
}

function bindeTermine(p) {
  const bearbeite = (t) => {
    const s = sheet(`
      <h3>${t ? 'Termin bearbeiten' : 'Neuer Termin'}</h3>
      <form id="tf">
        <label class="feld"><span>Was?</span><input name="titel" value="${esc(t?.titel || '')}" placeholder="z. B. Montage, Besichtigung, Abnahme" list="termin-arten"></label>
        <datalist id="termin-arten">${['Besichtigung', 'Aufmaß', 'Montage', 'Material liefern', 'Abnahme', 'Wartung'].map((x) => `<option value="${x}">`).join('')}</datalist>
        <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(t?.datum || heuteIso())}" required></label>
        <div class="reihe">
          <label class="feld"><span>Beginn (leer = ganztägig)</span><input name="von" type="time" value="${esc(t?.von || '')}"></label>
          <label class="feld"><span>Ende</span><input name="bis" type="time" value="${esc(t?.bis || '')}"></label>
        </div>
        <label class="feld"><span>Notiz</span><input name="notiz" value="${esc(t?.notiz || '')}"></label>
        <button class="btn block" type="submit">Speichern</button>
        ${t ? `<button type="button" class="btn sekundaer block" id="ics" style="margin-top:10px">📅 In den Kalender</button>
        <button type="button" class="btn gefahr block" id="del" style="margin-top:10px">Termin löschen</button>` : ''}
      </form>`);
    s.querySelector('#tf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const neu = termin({ ...formularDaten(e.target), id: t?.id || uid() });
        if (t?.werkoraTerminId) neu.werkoraTerminId = t.werkoraTerminId;
        if (t?.folgeVon) neu.folgeVon = t.folgeVon;
        if (t?.tafelTerminId) {
          neu.tafelTerminId = t.tafelTerminId;
          const tt = await tafel.lies(t.tafelTerminId).catch(() => null);
          if (tt && tafel.eigen) await tafel.schreibe({ ...verschiebeTafelTermin(tt, { nachTag: neu.datum }), start: `${neu.datum}T${neu.von || String(tt.start).slice(11, 16) || '08:00'}`, titel: neu.titel });
        }
        await speichereProjekt({ ...p, termine: [...(p.termine || []).filter((x) => x.id !== neu.id), neu] });
        route();
      } catch (err) { toast(err.message, 'fehler'); }
    });
    s.querySelector('#ics')?.addEventListener('click', () => ladeKalender([{ ...t, projekt: p }], `Termin_${t.datum}.ics`));
    s.querySelector('#del')?.addEventListener('click', async () => {
      if (!(await bestaetigen('Termin löschen?', { ja: 'Löschen' }))) return;
      if (t.tafelTerminId && tafel.eigen) await tafel.loesche(t.tafelTerminId).catch(() => {});
      await speichereProjekt({ ...p, termine: (p.termine || []).filter((x) => x.id !== t.id) });
      route();
    });
  };
  view.querySelector('#termin-neu')?.addEventListener('click', () => bearbeite(null));
  view.querySelector('#termin-link')?.addEventListener('click', () => terminLinkDialog(p));
  view.querySelectorAll('[data-tl]').forEach((b) => b.addEventListener('click', async () => {
    const art = b.dataset.tl;
    try {
      if (art === 'senden') await terminLinkSenden(p);
      else if (art === 'neu') terminLinkDialog(p);
      else if (art === 'weg') {
        if (!(await bestaetigen('Terminvorschläge zurückziehen? Der Kunde kann dann keinen Termin mehr wählen.', { ja: 'Zurückziehen' }))) return;
        await terminLinks.loesche(p.terminLink.token).catch(() => {});
        await speichereProjekt({ ...p, terminLink: null });
        toast('Terminvorschläge zurückgezogen', 'ok');
        route({ scroll: window.scrollY });
      }
    } catch (err) { toast(err.message, 'fehler'); }
  }));
  view.querySelectorAll('[data-termin]').forEach((b) => b.addEventListener('click', () => bearbeite((p.termine || []).find((t) => t.id === b.dataset.termin))));
  view.querySelector('#termine-ics')?.addEventListener('click', () => ladeKalender((p.termine || []).filter((t) => t.datum >= heuteIso()).map((t) => ({ ...t, projekt: p })), 'Termine.ics'));
}

// ---------------------------------------------------------------------------
// Auswertung
// ---------------------------------------------------------------------------
let auswertungJahr = new Date().getFullYear();

async function renderAuswertung() {
  const [projekte, kunden, belege] = await Promise.all([store.list('projekte'), store.list('kunden'), store.list('belege').catch(() => [])]);
  const a = auswertung(projekte, { jahr: auswertungJahr });
  const pe = projektErgebnisse(projekte.map((p) => mitBelegEinkaeufen(p, belege)), betrieb, { jahr: auswertungJahr });
  const max = Math.max(...a.monate.map((m) => m.netto), 1);
  const kundeName = (id) => kundenName(kunden.find((k) => k.id === id)) || '(gelöscht)';
  view.innerHTML = `
    ${kopf({ zurueck: '#/profil' })}
    <div class="topbar"><h1 class="h1" style="margin:0">Auswertung</h1>
      <div class="jahr-wahl"><button type="button" class="rund" data-jahr="-1" aria-label="Vorjahr">‹</button><b>${a.jahr}</b><button type="button" class="rund" data-jahr="1" aria-label="Nächstes Jahr">›</button></div></div>
    <div class="kennzahlen">
      <div><span class="zahl">${esc(formatEuro(a.umsatzNetto))}</span><span>Umsatz netto</span></div>
      <div><span class="zahl">${esc(formatEuro(a.offen))}</span><span>Offen</span></div>
      <div><span class="zahl ${a.ueberfaellig ? 'warn' : ''}">${esc(formatEuro(a.ueberfaellig))}</span><span>Überfällig</span></div>
    </div>
    <h2 class="h2">Umsatz je Monat <small>netto, nach Rechnungsdatum</small></h2>
    <div class="karte monate">${a.monate.map((m) => `
      <div class="monat"><span>${MONAT_KURZ[m.monat - 1]}</span><span class="monat-balken"><span style="width:${Math.max(0, Math.round((m.netto / max) * 100))}%"></span></span><span class="monat-wert">${m.netto ? esc(formatEuro(m.netto)) : '–'}</span></div>`).join('')}</div>
    <h2 class="h2">Angebote ${a.jahr}</h2>
    <div class="kennzahlen">
      <div><span class="zahl">${a.angebote}</span><span>geschrieben</span></div>
      <div><span class="zahl">${a.quote === null ? '–' : `${a.quote} %`}</span><span>beauftragt (${a.angenommen})</span></div>
      <div><span class="zahl">${esc(formatEuro(a.angebotsvolumen))}</span><span>Volumen netto</span></div>
    </div>
    <h2 class="h2">Ergebnis je Projekt <small>berechnete Projekte, netto</small></h2>
    ${pe.liste.length ? `
      <div class="kennzahlen">
        <div><span class="zahl">${esc(formatEuro(pe.erloes))}</span><span>Erlös</span></div>
        <div><span class="zahl">${esc(formatEuro(pe.kosten))}</span><span>Kosten (Lohn ${esc(formatEuro(pe.lohn))}, Material ${esc(formatEuro(pe.material))}, Sonstiges ${esc(formatEuro(pe.sonstiges))})</span></div>
        <div><span class="zahl ${pe.ergebnis < 0 ? 'warn' : ''}">${esc(formatEuro(pe.ergebnis))}</span><span>Ergebnis · ${esc(prozent(pe.marge))}</span></div>
      </div>
      ${betrieb.stundenKosten ? '' : '<p class="hinweis-band klein">Ohne „Interne Kosten je Arbeitsstunde“ (Firmendaten) fehlen die Lohnkosten – das Ergebnis ist zu hoch.</p>'}
      <p class="mute klein">Schwächste Marge zuerst. ≈ = Zeiten oder Einkäufe noch nicht erfasst, Werte aus der Kalkulation.</p>
      <div class="karte">${pe.liste.slice(0, 15).map((x) => `
        <a class="zeile" href="#/p/${encodeURIComponent(x.projekt.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(x.projekt))}</span><span class="zeile-sub">Erlös ${esc(formatEuro(x.erloes))} · Kosten ${esc(formatEuro(x.kosten))}${x.geschaetzt.stunden || x.geschaetzt.material ? ' ≈' : ''}</span></span>
        <span class="nk-wert"><b class="${x.ergebnis < 0 ? 'nk-minus' : ''}">${esc(formatEuro(x.ergebnis))}</b><span class="marke ${(x.marge ?? 0) < 10 ? 'rot' : (x.marge ?? 0) >= 25 ? 'ok' : 'grau'}">${esc(prozent(x.marge))}</span></span></a>`).join('')}</div>
      <button type="button" class="btn sekundaer block" id="pe-csv" style="margin-top:10px">CSV (Excel)</button>`
      : '<p class="mute">Noch keine berechneten Projekte in diesem Jahr.</p>'}
    <h2 class="h2">Kalkulation vs. Ist <small>Arbeitsstunden</small></h2>
    ${a.genauigkeit.length ? `
      <p class="mute klein" style="margin-top:-6px">Im Schnitt ${a.mittlereAbweichung > 0 ? `${esc(formatMenge(a.mittlereAbweichung))} % mehr` : a.mittlereAbweichung < 0 ? `${esc(formatMenge(-a.mittlereAbweichung))} % weniger` : 'genau so viel'} Zeit als kalkuliert${Math.abs(a.mittlereAbweichung) >= 15 ? ' – Stundensatz oder Zeitansätze prüfen.' : '.'}</p>
      <div class="karte">${a.genauigkeit.slice(0, 10).map((g) => `
        <a class="zeile" href="#/p/${encodeURIComponent(g.projekt.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(g.projekt))}</span><span class="zeile-sub">${esc(formatMenge(g.ist))} von ${esc(formatMenge(g.soll))} Std.</span></span>
        <span class="marke ${g.abweichung > 10 ? 'rot' : g.abweichung < -10 ? 'ok' : 'grau'}">${g.abweichung > 0 ? '+' : ''}${esc(formatMenge(g.abweichung))} %</span></a>`).join('')}</div>`
      : '<p class="mute">Noch keine Projekte mit Zeiterfassung.</p>'}
    <h2 class="h2">Stundenzettel <small>für Lohnbüro / Mitarbeiter</small></h2>
    <form class="karte stundenzettel-form" id="szf">
      <div class="reihe">
        <label class="feld"><span>Monat</span><input type="month" name="monat" value="${esc(heuteIso().slice(0, 7))}" required></label>
        <label class="feld"><span>Mitarbeiter</span><select name="mitarbeiter"><option value="">Alle</option>${mitarbeiterNamen(projekte).map((n) => `<option>${esc(n)}</option>`).join('')}</select></label>
      </div>
      <p class="zahl-status" id="sz-vorschau"></p>
      <div class="reihe" style="margin-bottom:12px">
        <button type="button" class="btn sekundaer" data-sz="pdf">PDF</button>
        <button type="button" class="btn sekundaer" data-sz="csv">CSV (Excel)</button>
      </div>
    </form>
    ${a.topKunden.length ? `
      <h2 class="h2">Beste Kunden ${a.jahr}</h2>
      <div class="karte">${a.topKunden.map((k) => `
        <a class="zeile" href="#/k/${encodeURIComponent(k.kundeId)}"><span class="zeile-main"><span class="zeile-titel">${esc(kundeName(k.kundeId))}</span></span><span class="betrag">${esc(formatEuro(k.netto))}</span></a>`).join('')}</div>` : ''}`;
  view.querySelectorAll('[data-jahr]').forEach((b) => b.addEventListener('click', () => { auswertungJahr += Number(b.dataset.jahr); renderAuswertung(); }));
  view.querySelector('#pe-csv')?.addEventListener('click', async () => {
    const z = (x) => String(x).replace('.', ',');
    const zelle = (t) => `"${String(t ?? '').replace(/"/g, '""')}"`;
    const zeilen = [['Projekt', 'Kunde', 'Erlös netto', 'Stunden', 'Lohnkosten', 'Material EK', 'Fremd/Sonstiges', 'Kosten', 'Ergebnis', 'Marge %', 'geschätzt'].map(zelle).join(';'),
      ...pe.liste.map((x) => [anzeigeTitel(x.projekt), kundenName(kunden.find((k) => k.id === x.projekt.kundeId)) || '', z(x.erloes), z(x.stunden), z(x.lohn), z(x.material), z(x.sonstiges), z(x.kosten), z(x.ergebnis), x.marge === null ? '' : z(x.marge),
        [x.geschaetzt.stunden && 'Stunden', x.geschaetzt.material && 'Material'].filter(Boolean).join('+')].map(zelle).join(';'))];
    try { await plattform.speichere(new Blob(['\ufeff' + zeilen.join('\r\n')], { type: 'text/csv;charset=utf-8' }), `Projektergebnisse_${auswertungJahr}.csv`); } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
  });
  const szf = view.querySelector('#szf');
  const szDaten = () => {
    const [j, m] = szf.monat.value.split('-').map(Number);
    const bis = new Date(j, m, 0);
    return stundenzettel(projekte, { von: `${szf.monat.value}-01`, bis: `${szf.monat.value}-${String(bis.getDate()).padStart(2, '0')}`, mitarbeiter: szf.mitarbeiter.value });
  };
  const szVorschau = () => {
    try {
      const sz = szDaten();
      view.querySelector('#sz-vorschau').innerHTML = `<span>${sz.zeilen.length} Einträge${sz.mitarbeiter ? '' : ` · ${sz.jeMitarbeiter.length} Mitarbeiter`}</span><b>${esc(formatMenge(sz.stunden))} Std.</b>`;
    } catch (err) { view.querySelector('#sz-vorschau').innerHTML = `<span>${esc(err.message)}</span>`; }
  };
  szf.addEventListener('input', szVorschau);
  szf.addEventListener('change', szVorschau);
  szVorschau();
  view.querySelectorAll('[data-sz]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      const sz = szDaten();
      if (!sz.zeilen.length) throw new Error('In diesem Monat sind keine Zeiten erfasst.');
      if (b.dataset.sz === 'csv') {
        await plattform.speichere(new Blob([stundenzettelCsv(sz)], { type: 'text/csv;charset=utf-8' }), `Stundenzettel_${sz.von.slice(0, 7)}${sz.mitarbeiter ? `_${sz.mitarbeiter.replace(/[^\wäöüÄÖÜß-]+/g, '_')}` : ''}.csv`);
      } else {
        const { blob, dateiname } = await (await import('./pdf.js')).stundenzettelPdf({ sz, betrieb });
        await plattform.speichere(blob, dateiname);
      }
    } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); } finally { b.disabled = false; }
  }));
}

function projektMenue(p) {
  const s = sheet(`
    <h3>${esc(anzeigeTitel(p))}</h3>
    <div class="stack">
      <button type="button" class="btn sekundaer block" data-a="bearbeiten">Titel, Beschreibung, Standort ändern</button>
      ${p.fragen.length ? '<button type="button" class="btn sekundaer block" data-a="fragen">Rückfragen neu beantworten</button>' : ''}
      ${p.ergebnis?.positionen?.length ? '<button type="button" class="btn sekundaer block" data-a="vorlage">★ Als Vorlage speichern</button>' : ''}
      <button type="button" class="btn sekundaer block" data-a="kopie">Projekt kopieren</button>
      <button type="button" class="btn gefahr block" data-a="loeschen">Projekt löschen</button>
    </div>`);
  s.querySelector('[data-a="bearbeiten"]').addEventListener('click', () => {
    const s2 = sheet(`
      <h3>Projekt bearbeiten</h3>
      <form id="f">
        <label class="feld"><span>Titel</span><input name="titel" value="${esc(p.titel)}"></label>
        <label class="feld"><span>Beschreibung</span><textarea name="beschreibung" rows="7">${esc(p.beschreibung)}</textarea></label>
        <label class="feld"><span>Standort</span><input name="ort" value="${esc(p.ort)}"></label>
        <button class="btn block" type="submit">Speichern</button>
      </form>`);
    s2.querySelector('#f').addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = formularDaten(e.target);
      await speichereProjekt({ ...p, titel: d.titel, beschreibung: d.beschreibung || p.beschreibung, ort: d.ort });
      route();
    });
  });
  s.querySelector('[data-a="fragen"]')?.addEventListener('click', async () => {
    await speichereProjekt({ ...p, frageIndex: 0 });
    geheZu(`#/p/${p.id}/fragen`);
  });
  s.querySelector('[data-a="vorlage"]')?.addEventListener('click', () => {
    const s2 = sheet(`
      <h3>Als Vorlage speichern</h3>
      <p class="mute" style="margin-top:-8px">Positionen, Mengen und Preise werden übernommen – für den nächsten gleichen Auftrag ohne neue KI-Kalkulation.</p>
      <form id="vf"><label class="feld"><span>Name der Vorlage</span><input name="name" value="${esc(anzeigeTitel(p))}" required></label>
      <button class="btn block" type="submit">Speichern</button></form>`);
    s2.querySelector('#vf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await store.put('vorlagen', vorlageAusProjekt(p, { id: uid(), name: formularDaten(e.target).name }));
        toast('Vorlage gespeichert', 'ok');
        schliesseSheet();
      } catch (err) { toast(err.message, 'fehler'); }
    });
  });
  s.querySelector('[data-a="kopie"]').addEventListener('click', async () => {
    const jetzt = new Date().toISOString();
    const kopie = { ...p, id: uid(), titel: `${anzeigeTitel(p)} (Kopie)`, kundeId: '', angebot: null, status: p.ergebnis ? 'kalkuliert' : p.status, erstelltAm: jetzt };
    await speichereProjekt(kopie);
    toast('Kopie erstellt', 'ok');
    geheZu(`#/p/${kopie.id}`);
  });
  s.querySelector('[data-a="loeschen"]').addEventListener('click', async () => {
    if (!loeschbar(p)) { toast('Projekte mit Rechnung müssen 8 Jahre aufbewahrt werden (GoBD) und lassen sich nicht löschen. Eine falsche Rechnung bitte stornieren.', 'fehler'); return; }
    if (!(await bestaetigen('Dieses Projekt mit allen Fotos, Dokumenten und Notizen wirklich löschen?', { ja: 'Löschen' }))) return;
    for (const e of akteFuerProjekt(await store.list('akte'), p.id)) await loescheEintrag(e);
    await store.remove('projekte', p.id);
    toast('Projekt gelöscht', 'ok');
    geheZu('#/');
  });
}

function bearbeitePosition(p, index, vorbelegt = null) {
  const vorhanden = index >= 0 ? p.ergebnis.positionen[index] : null;
  const basis = vorhanden ? { ...vorhanden, art: artVon(vorhanden) } : { art: 'material', gewerk: '', bezeichnung: '', beschreibung: '', einheit: 'Stk.', menge: 1, einzelpreis: 0, quelle: 'Manuell', annahme: '' };
  const pos = vorbelegt ? { ...basis, ...vorbelegt } : basis;
  const s = sheet(`
    <h3>${vorhanden ? 'Position bearbeiten' : 'Neue Position'}</h3>
    ${pos.artikelnummer ? `<p class="mute klein" style="margin-top:-8px">🏬 ${esc(pos.lieferant || 'Großhandel')} · Art.-Nr. ${esc(pos.artikelnummer)}${pos.ek ? ` · EK ${esc(formatEuro(pos.ek))}/${esc(pos.einheit)} · Aufschlag ${esc(formatMenge(betrieb.materialaufschlag || 0))} %` : ''}</p>` : ''}
    <button type="button" class="btn sekundaer block" id="aus-katalog" style="margin-bottom:12px">🔎 Artikel aus dem Großhandelskatalog</button>
    <form id="f">
      <label class="feld"><span>Bereich</span><select name="art">${POSITIONS_ARTEN.map((a) => `<option value="${a.id}" ${a.id === pos.art ? 'selected' : ''}>${esc(a.kurz)}</option>`).join('')}</select></label>
      <label class="feld"><span>Bezeichnung</span><input name="bezeichnung" value="${esc(pos.bezeichnung)}" required></label>
      <label class="feld"><span>Beschreibung</span><textarea name="beschreibung" rows="2">${esc(pos.beschreibung)}</textarea></label>
      <div class="reihe">
        <label class="feld"><span>Menge</span><input name="menge" type="number" step="any" min="0" inputmode="decimal" value="${esc(pos.menge)}"></label>
        <label class="feld"><span>Einheit</span><input name="einheit" value="${esc(pos.einheit)}"></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>Einzelpreis netto (€)</span><input name="einzelpreis" type="number" step="any" min="0" inputmode="decimal" value="${esc(pos.einzelpreis)}"></label>
        <label class="feld" id="ek-feld" ${pos.art === 'arbeit' ? 'hidden' : ''}><span>EK je Einheit (€)</span><input name="ek" type="number" step="any" min="0" inputmode="decimal" value="${esc(Number(pos.ek) > 0 ? pos.ek : '')}" placeholder="${esc(pos.art === 'material' && Number(pos.einzelpreis) > 0 ? formatMenge(positionsEk({ ...pos, ek: 0 }, betrieb).ek) : '')}"></label>
      </div>
      <p class="mute klein" id="ek-info" ${pos.art === 'arbeit' ? 'hidden' : ''} style="margin-top:-6px">EK nur für deine Nachkalkulation, erscheint nicht im Angebot.</p>
      ${p.gaeb && pos.gaeb ? '' : `<label class="feld"><span>Im Angebot</span><select name="variante">
        <option value="">Normale Position (in der Summe)</option>
        <option value="bedarf" ${pos.variante === 'bedarf' ? 'selected' : ''}>Bedarfsposition (nicht in der Summe)</option>
        <option value="alternativ" ${pos.variante === 'alternativ' ? 'selected' : ''}>Alternative zu einer Position</option>
      </select></label>
      <label class="feld" id="alt-feld" ${pos.variante === 'alternativ' ? '' : 'hidden'}><span>Alternative zu</span><select name="alternativZu">
        <option value="">– keine bestimmte Position –</option>
        ${(p.ergebnis.positionen || []).filter((x) => x.id && x.id !== pos.id && !VARIANTEN[x.variante] && !x.ohneGb).map((x) => `<option value="${esc(x.id)}" ${x.id === pos.alternativZu ? 'selected' : ''}>${esc(x.bezeichnung || 'Position')} (${esc(formatEuro(positionsBetrag(x)))})</option>`).join('')}
      </select></label>
      <p class="mute klein" id="variante-info" ${pos.variante ? '' : 'hidden'} style="margin-top:-6px">Steht mit Preis im Angebot, zählt aber nicht zur Summe. Der Kunde kann sie beim Annehmen per Link ankreuzen.</p>`}
      <div class="stack">
        <button class="btn block" type="submit">Speichern</button>
        ${vorhanden ? `<button type="button" class="btn sekundaer block" id="aufmass">📏 Aufmaß${pos.aufmass?.length ? ` · ${pos.aufmass.length} Zeile${pos.aufmass.length === 1 ? '' : 'n'}` : ' – Menge aus Maßen berechnen'}</button>` : ''}
        <button type="button" class="btn sekundaer block" id="als-preis">★ Als eigenen Preis merken</button>
        ${vorhanden ? '<button type="button" class="btn gefahr block" id="del">Position löschen</button>' : ''}
      </div>
    </form>`);
  s.querySelector('[name="art"]').addEventListener('change', (e) => {
    s.querySelector('#ek-feld').hidden = e.target.value === 'arbeit';
    s.querySelector('#ek-info').hidden = e.target.value === 'arbeit';
    if (e.target.value === 'arbeit') {
      s.querySelector('[name="einheit"]').value = 'Std.';
      if (!vorhanden) s.querySelector('[name="einzelpreis"]').value = betrieb.stundensatz;
    }
  });
  s.querySelector('[name="variante"]')?.addEventListener('change', (e) => {
    s.querySelector('#alt-feld').hidden = e.target.value !== 'alternativ';
    s.querySelector('#variante-info').hidden = !e.target.value;
  });
  s.querySelector('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    const { katalogAuto, variante: vAlt, alternativZu: _az, ...bisher } = pos; // bearbeitet = geprüft
    const { ek: ekEingabe, variante: vEingabe = vAlt || '', alternativZu: azEingabe = '', ...rest } = d;
    const { ek: ekAlt, ...ohneEk } = bisher;
    const ek = rest.art === 'arbeit' ? 0 : Number(ekEingabe) || 0;
    const variante = VARIANTEN[vEingabe] ? vEingabe : '';
    const alternativZu = variante === 'alternativ' ? azEingabe : '';
    const id = pos.id || uid();
    const neu = { ...ohneEk, ...rest, ...(ek > 0 ? { ek } : {}), ...(variante ? { variante } : {}), ...(alternativZu ? { alternativZu } : {}), id, menge: Number(d.menge) || 0, einzelpreis: Number(d.einzelpreis) || 0 };
    let positionen = p.ergebnis.positionen.slice();
    if (vorhanden) positionen[index] = neu; else positionen.push(neu);
    // Wird eine Position selbst zur Variante, verlieren Alternativen zu ihr den Bezug
    if (variante) positionen = positionen.map((x) => (x.alternativZu === id ? (({ alternativZu: _, ...r }) => r)(x) : x));
    await speichereProjekt({ ...p, ergebnis: { ...p.ergebnis, positionen } });
    route();
  });
  // Positionsbibliothek: Bezeichnung/Einheit/Preis in "Eigene Preise" -
  // die KI nimmt ihn bei der nächsten Kalkulation vorrangig.
  s.querySelector('#als-preis').addEventListener('click', async () => {
    const d = formularDaten(s.querySelector('#f'));
    const bezeichnung = String(d.bezeichnung || '').trim();
    if (!bezeichnung) { toast('Bitte zuerst eine Bezeichnung eingeben.'); return; }
    const preise = await store.list('preise');
    const gleich = preise.find((x) => (x.bezeichnung || '').trim().toLowerCase() === bezeichnung.toLowerCase() && (x.einheit || '') === (d.einheit || ''));
    await store.put('preise', { ...(gleich || {}), id: gleich?.id || uid(), bezeichnung, einheit: d.einheit || '', preis: Number(d.einzelpreis) || 0 });
    toast(gleich ? 'Eigener Preis aktualisiert' : 'Als eigener Preis gespeichert – gilt ab der nächsten Kalkulation', 'ok');
  });
  s.querySelector('#aufmass')?.addEventListener('click', () => aufmassSheet(p, index));
  s.querySelector('#aus-katalog').addEventListener('click', () => {
    // Eingegebenes nicht verlieren: Menge und Text der Position bleiben
    const d = formularDaten(s.querySelector('#f'));
    katalogSucheSheet({
      vorschlag: d.bezeichnung || '',
      onWahl: (a) => bearbeitePosition(p, index, { ...d, menge: Number(d.menge) || 1, ...positionAusArtikel(a, { aufschlag: betrieb.materialaufschlag }), beschreibung: d.beschreibung || '' }),
    });
  });
  s.querySelector('#del')?.addEventListener('click', async () => {
    const weg = p.ergebnis.positionen[index]?.id;
    const positionen = p.ergebnis.positionen.filter((_, i) => i !== index)
      .map((x) => (weg && x.alternativZu === weg ? (({ alternativZu: _, ...r }) => r)(x) : x));
    await speichereProjekt({ ...p, ergebnis: { ...p.ergebnis, positionen } });
    route();
  });
}

// ---------------------------------------------------------------------------
// Großhandelskatalog (Datanorm/CSV): Lieferanten, Pakete, Suche
// ---------------------------------------------------------------------------
let katalogCache = null;
/** Lieferanten und Suchindex (einmal je Sitzung geladen, nach Änderungen neu). */
async function katalogDaten() {
  if (!katalogCache) {
    katalogCache = (async () => {
      const lieferanten = (await store.list('lieferanten')).filter((l) => !l._geloescht);
      const pakete = lieferanten.length ? await store.list('katalog') : [];
      return { lieferanten, index: baueIndex(pakete, lieferanten), anzahl: pakete.reduce((n, x) => n + (x.artikel?.length || 0), 0) };
    })();
    katalogCache.catch(() => { katalogCache = null; });
  }
  return katalogCache;
}
const katalogNeu = () => { katalogCache = null; };

function trefferZeile(a, { knopf = true } = {}) {
  const vk = verkaufspreis(a.ek, betrieb.materialaufschlag);
  return `<${knopf ? `button type="button" data-treffer="${esc(`${a.lieferantId}|${a.nr}`)}"` : 'div'} class="zeile treffer">
    <span class="zeile-main"><span class="zeile-titel">${esc(a.text)}</span>
    <span class="zeile-sub">${esc(a.lieferant)} · Art.-Nr. ${esc(a.nr)} · EK ${esc(formatEuro(a.ek))}/${esc(a.einheit)}${a.listenpreis && a.nettopreis == null ? ` (Liste ${esc(formatEuro(a.listenpreis))})` : ''}</span></span>
    <span class="betrag">${esc(formatEuro(vk))}</span></${knopf ? 'button' : 'div'}>`;
}

/** Suche im Katalog; onWahl(artikel) bei Auswahl. */
async function katalogSucheSheet({ vorschlag = '', onWahl }) {
  const s = sheet(`<h3>Großhandelskatalog</h3><p class="mute">Lade Katalog …</p>`);
  const { lieferanten, index, anzahl } = await katalogDaten();
  if (!document.body.contains(s)) return;
  if (!lieferanten.length) {
    s.innerHTML = `<h3>Großhandelskatalog</h3>
      <p>Noch kein Katalog eingelesen. Deine Großhändler stellen ihre Artikel mit deinen Preisen als <b>Datanorm</b>-Datei bereit (meist im Webshop unter „Datenaustausch“ oder auf Anfrage beim Außendienst).</p>
      <a class="btn block" href="#/grosshandel">Katalog einlesen</a>`;
    return;
  }
  s.innerHTML = `<h3>Großhandelskatalog</h3>
    <p class="mute klein" style="margin-top:-8px">${esc(anzahl.toLocaleString('de-DE'))} Artikel von ${esc(lieferanten.map((l) => l.name).join(', '))} · Preis rechts = EK + ${esc(formatMenge(betrieb.materialaufschlag || 0))} % Aufschlag</p>
    <input class="eingabe" id="ks" type="search" placeholder="Suchen: Bezeichnung, Artikelnummer oder EAN" value="${esc(vorschlag)}" autocomplete="off">
    <div class="karte treffer-liste" id="kt" style="margin-top:10px"></div>`;
  const feld = s.querySelector('#ks');
  const liste = s.querySelector('#kt');
  let treffer = [];
  const zeige = () => {
    treffer = katalogSuche(index, feld.value, { limit: 40 });
    liste.innerHTML = treffer.map((a) => trefferZeile(a)).join('') || `<p class="mute" style="padding:12px">${feld.value.trim() ? 'Nichts gefunden. Weniger oder andere Wörter versuchen.' : 'Suchbegriff eingeben.'}</p>`;
    liste.querySelectorAll('[data-treffer]').forEach((b) => b.addEventListener('click', () => {
      const a = treffer.find((x) => `${x.lieferantId}|${x.nr}` === b.dataset.treffer);
      if (a) { schliesseSheet(); onWahl(a); }
    }));
  };
  let t = null;
  feld.addEventListener('input', () => { clearTimeout(t); t = setTimeout(zeige, 150); });
  zeige();
  feld.focus();
}

const einheitGleich = (pos, a) => dnEinheit(pos.einheit) === dnEinheit(a.einheit);

/** Materialpositionen des Projekts mit dem Katalog abgleichen (Vorschläge zum Übernehmen). */
async function abgleichSheet(p) {
  const s = sheet('<h3>Preise mit Großhandel abgleichen</h3><p class="mute">Suche passende Artikel …</p>');
  const { lieferanten, index } = await katalogDaten();
  if (!document.body.contains(s)) return;
  if (!lieferanten.length) { schliesseSheet(); katalogSucheSheet({ onWahl: () => {} }); return; }
  const vorschlaege = (p.ergebnis.positionen || []).map((pos, i) => ({ pos, i }))
    .filter(({ pos }) => artVon(pos) === 'material')
    .map(({ pos, i }) => ({ pos, i, a: pos.artikelnummer ? null : besterTreffer(index, `${pos.bezeichnung} ${pos.beschreibung || ''}`) }));
  const mit = vorschlaege.filter((v) => v.a);
  s.innerHTML = `<h3>Preise mit Großhandel abgleichen</h3>
    <p class="mute" style="margin-top:-8px">${mit.length ? `Für ${mit.length} von ${vorschlaege.length} Materialpositionen gibt es einen passenden Artikel. Bitte prüfen – übernommen werden Artikelnummer und Preis (EK + ${esc(formatMenge(betrieb.materialaufschlag || 0))} %), Menge bleibt.` : 'Keine sicheren Treffer gefunden. Einzelne Positionen kannst du antippen und „Artikel aus dem Großhandelskatalog“ suchen.'}</p>
    <form id="ab">${vorschlaege.map(({ pos, i, a }) => `
      <div class="abgleich ${a ? '' : 'ohne'}">
        <div class="abgleich-pos"><b>${esc(pos.bezeichnung)}</b><span class="mute klein">${esc(formatMenge(pos.menge))} ${esc(pos.einheit)} × ${esc(formatEuro(pos.einzelpreis))}${pos.artikelnummer ? ` · schon zugeordnet (Art.-Nr. ${esc(pos.artikelnummer)})` : ''}</span></div>
        ${a ? `<label class="check"><input type="checkbox" name="i${i}" ${a.sicherheit >= 75 && einheitGleich(pos, a) ? 'checked' : ''}> <span>${esc(a.text)}<br><span class="mute klein">${esc(a.lieferant)} · Art.-Nr. ${esc(a.nr)} · ${esc(formatEuro(verkaufspreis(a.ek, betrieb.materialaufschlag)))}/${esc(a.einheit)} · Übereinstimmung ${a.sicherheit} %</span>${einheitGleich(pos, a) ? '' : `<br><span class="einheit-warn klein">Andere Einheit (${esc(a.einheit)} statt ${esc(pos.einheit)}) – Menge danach anpassen.</span>`}</span></label>` : ''}
      </div>`).join('')}
      ${mit.length ? '<button class="btn block" type="submit" style="margin-top:12px">Ausgewählte übernehmen</button>' : ''}
    </form>`;
  s.querySelector('#ab').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    const positionen = p.ergebnis.positionen.slice();
    let n = 0;
    for (const { pos, i, a } of mit) {
      if (!d[`i${i}`]) continue;
      positionen[i] = { ...pos, ...positionAusArtikel(a, { aufschlag: betrieb.materialaufschlag }), bezeichnung: pos.bezeichnung, menge: pos.menge, einheit: a.einheit || pos.einheit };
      n++;
    }
    if (!n) { toast('Nichts ausgewählt.'); return; }
    try {
      await speichereProjekt({ ...p, ergebnis: { ...p.ergebnis, positionen } });
      toast(`${n} Position${n === 1 ? '' : 'en'} mit Großhandelspreis`, 'ok');
      schliesseSheet();
      route({ scroll: window.scrollY });
    } catch (err) { if (err.code !== 'konflikt') toast(err.message, 'fehler'); }
  });
}

/** Automatisch aus dem Katalog gesetzte Preise prüfen: behalten oder zum KI-Preis zurück. */
function katalogPruefSheet(p) {
  const liste = (p.ergebnis.positionen || []).map((pos, i) => ({ pos, i })).filter(({ pos }) => pos.katalogAuto);
  const s = sheet(`<h3>Preise aus dem Großhandel prüfen</h3>
    <p class="mute" style="margin-top:-8px">Abgehakt bleibt der Großhandelspreis. Ohne Haken gilt wieder der Preis der KI.</p>
    <form id="kp">${liste.map(({ pos, i }) => `
      <div class="abgleich">
        <div class="abgleich-pos"><b>${esc(pos.bezeichnung)}</b><span class="mute klein">${esc(formatMenge(pos.menge))} ${esc(pos.einheit)} · KI: ${esc(formatEuro(pos.kiPreis))}${pos.kiQuelle ? ` (${esc(pos.kiQuelle)})` : ''}</span></div>
        <label class="check"><input type="checkbox" name="i${i}" checked> <span>${esc(pos.katalogText || pos.bezeichnung)}<br><span class="mute klein">${esc(pos.lieferant || '')} · Art.-Nr. ${esc(pos.artikelnummer || '')} · ${esc(formatEuro(pos.einzelpreis))}/${esc(pos.einheit)} (EK ${esc(formatEuro(pos.ek))})</span></span></label>
      </div>`).join('')}
      <button class="btn block" type="submit" style="margin-top:12px">Fertig geprüft</button>
    </form>`);
  s.querySelector('#kp').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    const positionen = p.ergebnis.positionen.map((pos, i) => {
      if (!pos.katalogAuto) return pos;
      if (!d[`i${i}`]) return ohneKatalog(pos);
      const { katalogAuto, ...rest } = pos;
      return rest;
    });
    const zurueck = liste.filter(({ i }) => !d[`i${i}`]).length;
    try {
      await speichereProjekt({ ...p, ergebnis: { ...p.ergebnis, positionen } });
      toast(zurueck ? `${zurueck} Position${zurueck === 1 ? '' : 'en'} wieder mit KI-Preis` : 'Großhandelspreise übernommen', 'ok');
      schliesseSheet();
      route({ scroll: window.scrollY });
    } catch (err) { if (err.code !== 'konflikt') toast(err.message, 'fehler'); }
  });
}

async function renderGrosshandel() {
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}<h1 class="h1">Großhandel</h1><p class="mute">Lade …</p>`;
  const { lieferanten, index, anzahl } = await katalogDaten();
  lieferanten.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Großhandel</h1>
    <p class="mute" style="margin-top:-12px">Artikel und Einkaufspreise deiner Großhändler aus Datanorm-Dateien (oder CSV aus dem Webshop). Im Angebot suchst du Artikel direkt heraus; der Verkaufspreis ist dein EK plus Materialaufschlag (${esc(formatMenge(betrieb.materialaufschlag || 0))} %, unter Menü › Firma).</p>
    ${lieferanten.length ? `<div class="karte">${lieferanten.map((l) => `
      <button type="button" class="zeile" data-l="${esc(l.id)}">
        <span class="menue-icon" aria-hidden="true">🏬</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(l.name)}</span>
        <span class="zeile-sub">${l.anzahl ? `${esc((l.anzahl || 0).toLocaleString('de-DE'))} Artikel · ${esc(l.format || '')}${l.stand ? ` · Stand ${esc(formatDatum(l.stand))}` : ''} · ${Object.keys(l.rabatte || {}).length} Rabattgruppen` : 'ohne Katalog'}${idsBereit(l) ? ' · 🛒 IDS-Connect' : ''}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : ''}
    ${lieferanten.some(idsBereit) ? `<div class="label" style="margin-top:14px"><span>Im Shop einkaufen (IDS-Connect)</span></div><div class="karte">${lieferanten.filter(idsBereit).map((l) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(l.name)}</span><span class="zeile-sub">Warenkorb im Shop zusammenstellen und hierher holen</span></span><button type="button" class="btn klein" data-ids-wke="${esc(l.id)}">🛒 Shop öffnen</button></div>`).join('')}</div>` : ''}
    <label class="btn block" style="margin-top:14px">⬆ Katalog einlesen (Datanorm, ZIP oder CSV)<input type="file" id="dn-datei" multiple hidden accept=".zip,.csv,.txt,.rab,.wrg,.RAB,.WRG,.001,.002,.003,.004,.005,.006,.007,.008,.009,.010,application/zip,text/csv,text/plain"></label>
    <button type="button" class="btn sekundaer block" id="gh-ohne">＋ Großhändler nur mit Shop (IDS-Connect)</button>
    ${PREISLISTE_KNOPF}
    <p class="mute klein">Alle Dateien der Lieferung auf einmal auswählen (z. B. DATANORM.001, DATANORM.RAB, DATANORM.WRG, DATPREIS.001) oder die ZIP-Datei. Datanorm 4 wird gelesen; Datanorm 5 bitte als Datanorm 4 beim Großhändler anfordern.</p>
    ${anzahl ? `<h2 class="h2">Artikel suchen</h2>
      <input class="eingabe" id="gs" type="search" placeholder="Bezeichnung, Artikelnummer oder EAN" autocomplete="off">
      <div class="karte treffer-liste" id="gt" style="margin-top:10px"></div>` : ''}`;
  view.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => lieferantSheet(lieferanten.find((l) => l.id === b.dataset.l))));
  view.querySelector('#dn-datei').addEventListener('change', (e) => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) katalogImport(f, lieferanten); });
  view.querySelector('#gh-ohne')?.addEventListener('click', () => lieferantOhneKatalog());
  bindePreisliste(view, 'katalog');
  view.querySelectorAll('[data-ids-wke]').forEach((b) => b.addEventListener('click', () => idsOeffnen(lieferanten.find((l) => l.id === b.dataset.idsWke), 'WKE')));
  const feld = view.querySelector('#gs');
  if (feld) {
    let t = null;
    feld.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const tr = katalogSuche(index, feld.value, { limit: 30 });
        view.querySelector('#gt').innerHTML = feld.value.trim() ? (tr.map((a) => trefferZeile(a, { knopf: false })).join('') || '<p class="mute" style="padding:12px">Nichts gefunden.</p>') : '';
      }, 150);
    });
  }
}

/** Dateien lesen, Vorschau zeigen, Katalog speichern (ersetzt einen vorhandenen gleichen Namens). */
async function katalogImport(dateien, lieferanten) {
  const s = sheet('<h3>Katalog einlesen</h3><p class="mute">Lese Dateien …</p>');
  let gelesen;
  try {
    const roh = await Promise.all(dateien.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
    gelesen = await leseDateien(roh);
  } catch (err) {
    s.innerHTML = `<h3>Katalog einlesen</h3><p class="fehler">${esc(err.message || String(err))}</p>`;
    return;
  }
  const vorschlagName = gelesen.kopf.info || dateien[0].name.replace(/\.[^.]+$/, '');
  const beispiele = gelesen.artikel.slice(0, 3);
  s.innerHTML = `<h3>Katalog einlesen</h3>
    <p><b>${esc(gelesen.artikel.length.toLocaleString('de-DE'))} Artikel</b> · ${esc(gelesen.kopf.version === 'CSV' ? 'CSV' : `Datanorm ${Number(gelesen.kopf.version) || 4}`)}${gelesen.kopf.datum ? ` · Stand ${esc(formatDatum(gelesen.kopf.datum))}` : ''} · ${Object.keys(gelesen.rabatte).length} Rabattgruppen</p>
    <div class="karte" style="margin-bottom:12px">${beispiele.map((a) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(a.text)}</span><span class="zeile-sub">Art.-Nr. ${esc(a.nr)} · ${a.nettopreis != null ? `Netto ${esc(formatEuro(a.nettopreis))}` : `Liste ${esc(formatEuro(a.listenpreis || 0))}`}/${esc(a.einheit)}${a.rabattgruppe ? ` · Rabattgr. ${esc(a.rabattgruppe)}` : ''}</span></span></div>`).join('')}</div>
    <form id="kf">
      <label class="feld"><span>Großhändler</span><input name="name" value="${esc(vorschlagName)}" list="kf-l" required></label>
      <datalist id="kf-l">${lieferanten.map((l) => `<option value="${esc(l.name)}">`).join('')}</datalist>
      <p class="mute klein" id="kf-hinweis"></p>
      ${!Object.keys(gelesen.rabatte).length && gelesen.artikel.some((a) => a.nettopreis == null) ? '<p class="hinweis-band" style="margin:0 0 12px">Die Datei hat Listenpreise ohne Rabattgruppen. Deine Rabatte (z. B. aus der Datei DATANORM.RAB oder der Konditionsliste) trägst du danach beim Großhändler ein.</p>' : ''}
      <button class="btn block" type="submit">Speichern</button>
    </form>`;
  const f = s.querySelector('#kf');
  const hinweis = () => {
    const l = lieferanten.find((x) => x.name.toLowerCase() === f.name.value.trim().toLowerCase());
    s.querySelector('#kf-hinweis').textContent = l ? `Ersetzt den Katalog von ${l.name} (${(l.anzahl || 0).toLocaleString('de-DE')} Artikel). Deine Rabatte bleiben.` : 'Neuer Großhändler.';
  };
  f.name.addEventListener('input', hinweis);
  hinweis();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = f.querySelector('button[type=submit]');
    btn.disabled = true;
    const name = f.name.value.trim();
    const alt = lieferanten.find((x) => x.name.toLowerCase() === name.toLowerCase());
    try {
      const id = alt?.id || uid();
      const pakete = katalogPakete(id, gelesen.artikel);
      const l = lieferantDatensatz({ id, name, gelesen, alt: alt || {}, anzahl: gelesen.artikel.length, pakete: pakete.length });
      // zuerst als "wird eingelesen" markieren, dann Pakete, dann fertig
      await store.put('lieferanten', { ...l, _geloescht: !alt });
      for (let i = 0; i < pakete.length; i++) {
        btn.textContent = `Speichere … ${Math.round(((i + 1) / pakete.length) * 100)} %`;
        await store.put('katalog', pakete[i]);
      }
      if (alt) for (let i = pakete.length; i < (alt.pakete || 0); i++) await store.remove('katalog', `${id}-${String(i).padStart(4, '0')}`);
      await store.put('lieferanten', l);
      katalogNeu();
      toast(`${gelesen.artikel.length.toLocaleString('de-DE')} Artikel von ${name} gespeichert`, 'ok');
      schliesseSheet();
      route();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Speichern';
      toast(err.message || String(err), 'fehler');
    }
  });
}

/** Rabatte eines Großhändlers pflegen, Katalog löschen. */
function lieferantSheet(l) {
  const gruppen = Object.keys(l.rabatte || {}).sort();
  const s = sheet(`<h3>${esc(l.name)}</h3>
    <p class="mute" style="margin-top:-8px">${l.anzahl ? `${esc((l.anzahl || 0).toLocaleString('de-DE'))} Artikel · ${esc(l.format || '')}${l.stand ? ` · Stand ${esc(formatDatum(l.stand))}` : ''} · eingelesen am ${esc(formatDatum(String(l.importiertAm).slice(0, 10)))}` : 'Ohne Katalog – Artikel kommen über den Shop (IDS-Connect).'}</p>
    <form id="lf">
      <label class="feld"><span>Name</span><input name="name" value="${esc(l.name)}" required></label>
      <label class="feld"><span>Standardrabatt auf Listenpreise (%)</span><input name="standardRabatt" inputmode="decimal" value="${esc(String(l.standardRabatt ?? 0).replace('.', ','))}"></label>
      <p class="mute klein">Gilt für Artikel mit Listenpreis, deren Rabattgruppe unten nicht steht. Artikel mit Nettopreis bleiben unverändert.</p>
      <details class="karte" style="padding:10px 14px;margin-bottom:12px" ${idsBereit(l) || !l.anzahl ? 'open' : ''}><summary style="cursor:pointer;font-weight:600">🛒 Shop-Anbindung (IDS-Connect)${idsBereit(l) ? ' · eingerichtet' : ''}</summary>
        <p class="mute klein">Die IDS-Adresse und die Zugangsdaten bekommst du vom Großhändler (Shop-Kundenkonto oder Außendienst; oft „IDS-Connect-Schnittstelle für Handwerkersoftware“ freischalten lassen).</p>
        <label class="feld"><span>IDS-Adresse des Shops</span><input name="ids_url" type="url" inputmode="url" value="${esc(l.ids?.url || '')}" placeholder="https://…"></label>
        <div class="reihe"><label class="feld"><span>Kundennummer</span><input name="ids_kundennummer" value="${esc(l.ids?.kundennummer || '')}" autocomplete="off"></label>
          <label class="feld"><span>Benutzername</span><input name="ids_benutzer" value="${esc(l.ids?.benutzer || '')}" autocomplete="off"></label></div>
        <div class="reihe"><label class="feld"><span>Passwort</span><input name="ids_passwort" type="password" value="${esc(idsPasswort(l.id))}" autocomplete="new-password"></label>
          <label class="feld"><span>Version</span><select name="ids_version">${IDS_VERSIONEN.map((v) => `<option ${v === (l.ids?.version || '2.5') ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
        <p class="mute klein">Das Passwort bleibt nur auf diesem Gerät gespeichert, nicht in der Datenbank.</p>
        ${idsBereit(l) ? '<button type="button" class="btn sekundaer block" id="lf-ids-wke">🛒 Shop öffnen und Warenkorb holen</button>' : ''}
      </details>
      ${gruppen.length ? `<div class="label">Rabattgruppen (%)</div><div class="rabatt-raster">${gruppen.map((g) => `<label class="feld"><span>${esc(g)}${l.rabattTexte?.[g] ? ` · ${esc(l.rabattTexte[g])}` : ''}</span><input name="r_${esc(g)}" inputmode="decimal" value="${esc(String(l.rabatte[g]).replace('.', ','))}"></label>`).join('')}</div>` : ''}
      <button class="btn block" type="submit">Speichern</button>
      <button type="button" class="btn gefahr block" id="lf-weg" style="margin-top:10px">${l.anzahl ? 'Katalog löschen' : 'Großhändler löschen'}</button>
    </form>`);
  const prozent = (v) => {
    const n = Number(String(v ?? '').replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || n >= 100) throw new Error('Rabatte zwischen 0 und 99,99 %.');
    return n;
  };
  s.querySelector('#lf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const d = formularDaten(e.target);
      const rabatte = Object.fromEntries(gruppen.map((g) => [g, prozent(d[`r_${g}`])]));
      if (!String(d.name || '').trim()) throw new Error('Bitte einen Namen eingeben.');
      const ids = idsEinstellungen({ url: d.ids_url, kundennummer: d.ids_kundennummer, benutzer: d.ids_benutzer, version: d.ids_version });
      idsPasswort(l.id, d.ids_passwort);
      await store.put('lieferanten', { ...l, name: d.name.trim().slice(0, 80), standardRabatt: prozent(d.standardRabatt), rabatte, ids });
      katalogNeu();
      toast('Gespeichert – neue Einkaufspreise gelten ab sofort für neu gewählte Artikel', 'ok');
      schliesseSheet();
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#lf-ids-wke')?.addEventListener('click', () => idsOeffnen(l, 'WKE'));
  s.querySelector('#lf-weg').addEventListener('click', async () => {
    if (!(await bestaetigen(`Katalog von ${l.name} löschen? Angebote und Rechnungen bleiben unverändert.`, { ja: 'Löschen' }))) return;
    try {
      await store.put('lieferanten', { ...l, _geloescht: true });
      for (let i = 0; i < (l.pakete || 0); i++) await store.remove('katalog', `${l.id}-${String(i).padStart(4, '0')}`);
      await store.remove('lieferanten', l.id);
      katalogNeu();
      toast('Katalog gelöscht', 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

// ---------------------------------------------------------------------------
// Aufmaß
// ---------------------------------------------------------------------------
function aufmassSheet(p, index) {
  const pos = p.ergebnis.positionen[index];
  const zahl = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
  const zeileHtml = (z = {}) => `
    <div class="aufmass-zeile">
      <div class="aufmass-kopf">
        <input class="eingabe" name="text" placeholder="Bauteil / Raum, z. B. Wand Küche" value="${esc(z.text || '')}">
        <button type="button" class="rund klein-rund" data-weg aria-label="Zeile entfernen">✕</button>
      </div>
      <div class="aufmass-masse">
        <label><span>Anz.</span><input class="eingabe" name="anzahl" inputmode="decimal" value="${esc(zahl(z.anzahl ?? 1))}"></label>
        <label><span>Länge</span><input class="eingabe" name="laenge" inputmode="decimal" value="${esc(zahl(z.laenge))}"></label>
        <label><span>Breite</span><input class="eingabe" name="breite" inputmode="decimal" value="${esc(zahl(z.breite))}"></label>
        <label><span>Höhe</span><input class="eingabe" name="hoehe" inputmode="decimal" value="${esc(zahl(z.hoehe))}"></label>
      </div>
      <div class="aufmass-fuss"><label class="check"><input type="checkbox" name="abzug" ${z.abzug ? 'checked' : ''}> <span>Abzug</span></label><b class="aufmass-wert"></b></div>
    </div>`;
  const s = sheet(`
    <h3>Aufmaß</h3>
    <p class="mute" style="margin-top:-8px">${esc(pos.bezeichnung)} · in ${esc(pos.einheit || 'Einheit')}. Leere Maße werden ignoriert, Komma oder Punkt sind egal.</p>
    <div class="ansage-box">
      <label class="feld"><span>🎙️ Maße ansagen oder eintippen</span><textarea id="ansage" rows="2" placeholder="z. B. Wand Küche 3,50 mal 2,60, Fenster 1,20 mal 1,40 abziehen"></textarea></label>
      <div class="reihe"><button type="button" class="btn sekundaer" id="ansage-mic" hidden>🎙️ Ansagen</button><button type="button" class="btn" id="ansage-ok">Auswerten</button></div>
      <p class="mute klein">Mehrere Bauteile mit Komma, „dann“ oder neuer Zeile trennen. Fenster und Türen mit „abziehen“ ansagen. Was die App nicht sicher versteht, wertet die KI aus. Bitte die Zeilen danach prüfen.</p>
    </div>
    <div id="zeilen">${(pos.aufmass?.length ? pos.aufmass : [{}]).map(zeileHtml).join('')}</div>
    <button type="button" class="btn sekundaer block" id="plus">＋ Zeile</button>
    <div class="aufmass-summe"><span>Menge</span><b id="summe"></b></div>
    <div class="stack">
      <button type="button" class="btn block" id="ok">Menge übernehmen</button>
      ${pos.aufmass?.length ? '<button type="button" class="btn gefahr block" id="leeren">Aufmaß entfernen (Menge bleibt)</button>' : ''}
    </div>`);
  const host = s.querySelector('#zeilen');
  const lies = () => [...host.querySelectorAll('.aufmass-zeile')].map((el) => {
    const w = (n) => el.querySelector(`[name="${n}"]`);
    return { text: w('text').value, anzahl: w('anzahl').value, laenge: w('laenge').value, breite: w('breite').value, hoehe: w('hoehe').value, abzug: w('abzug').checked };
  });
  // Eine Zeile ohne Text, ohne Maße und mit Anzahl 1 ist leer und zählt nicht.
  const leer = (roh) => !roh.text.trim() && !roh.laenge.trim() && !roh.breite.trim() && !roh.hoehe.trim() && ['', '1'].includes(roh.anzahl.trim());
  const rechne = () => {
    let ok = true;
    const zeilen = [];
    const roh = lies();
    host.querySelectorAll('.aufmass-zeile').forEach((el, i) => {
      const anzeige = el.querySelector('.aufmass-wert');
      if (leer(roh[i])) { anzeige.textContent = ''; el.classList.remove('falsch'); return; }
      try {
        const z = aufmassZeile(roh[i]);
        zeilen.push(z);
        anzeige.textContent = `${aufmassFormel(z)} = ${formatMenge(aufmassWert(z))}`;
        anzeige.classList.toggle('rot', z.abzug);
        el.classList.remove('falsch');
      } catch (err) { ok = false; anzeige.textContent = err.message; anzeige.classList.add('rot'); el.classList.add('falsch'); }
    });
    s.querySelector('#summe').textContent = ok ? `${formatMenge(aufmassMenge(zeilen))} ${pos.einheit || ''}` : '–';
    return ok ? zeilen : null;
  };
  const binde = (el) => {
    el.querySelectorAll('input').forEach((i) => i.addEventListener('input', rechne));
    el.querySelector('[data-weg]').addEventListener('click', () => { el.remove(); rechne(); });
  };
  host.querySelectorAll('.aufmass-zeile').forEach(binde);
  aufmassAnsage(s, pos, { host, zeileHtml, binde, rechne, lies, leer });
  s.querySelector('#plus').addEventListener('click', () => {
    host.insertAdjacentHTML('beforeend', zeileHtml());
    const neu = host.lastElementChild;
    binde(neu); rechne(); neu.querySelector('input').focus();
  });
  s.querySelector('#ok').addEventListener('click', async () => {
    const zeilen = rechne();
    if (!zeilen) { toast('Bitte die rot markierten Maße prüfen.', 'fehler'); return; }
    const genutzt = zeilen;
    await speichereProjekt(mitAufmass(p, index, genutzt.map((z) => ({ ...z, id: z.id || uid() }))));
    toast(`Menge ${formatMenge(aufmassMenge(genutzt))} ${pos.einheit || ''} übernommen`, 'ok');
    schliesseSheet();
  });
  s.querySelector('#leeren')?.addEventListener('click', async () => {
    await speichereProjekt(mitAufmass(p, index, []));
    schliesseSheet();
  });
  rechne();
}

/** Aufmaß per Sprache: Diktat/Eingabe → Zeilen (erst selbst erkennen, Unklares per KI). */
function aufmassAnsage(s, pos, { host, zeileHtml, binde, rechne, lies, leer }) {
  const feld = s.querySelector('#ansage');
  const mic = s.querySelector('#ansage-mic');
  const ok = s.querySelector('#ansage-ok');
  plattform.diktat().then((d) => {
    if (!d || !mic.isConnected) return;
    mic.hidden = false;
    let aktiv = false;
    let basis = '';
    mic.addEventListener('click', () => {
      if (aktiv) { d.stoppe(); return; }
      basis = feld.value.replace(/\s+$/, '');
      aktiv = true;
      mic.classList.add('aktiv');
      mic.textContent = '■ Stopp';
      d.starte({
        zwischen: (z) => { feld.value = `${basis}${z ? `${basis ? '\n' : ''}${z}` : ''}`; },
        fertig: (f) => { basis = `${basis ? `${basis}\n` : ''}${f}`; feld.value = basis; },
        ende: (fehler) => {
          aktiv = false;
          mic.classList.remove('aktiv');
          mic.textContent = '🎙️ Ansagen';
          feld.value = basis;
          if (fehler) toast(`Diktat: ${fehler}`, 'fehler');
        },
      });
    });
  }).catch(() => {});
  ok.addEventListener('click', async () => {
    const text = feld.value.trim();
    if (!text) { toast('Bitte zuerst Maße ansagen oder eintippen.'); feld.focus(); return; }
    let { zeilen, unklar } = aufmassAusAnsage(text);
    let hinweis = '';
    if (unklar.length || !zeilen.length) {
      if (navigator.onLine === false) hinweis = 'Ohne Netz kann die KI nicht helfen.';
      else {
        ok.disabled = true;
        ok.textContent = '✨ KI wertet aus …';
        try {
          const r = await ki.aufmass({ text, einheit: pos.einheit || '', bezeichnung: pos.bezeichnung || '' });
          zeilen = r.zeilen;
          unklar = [];
          hinweis = r.hinweis || '';
        } catch (err) { hinweis = err.message; }
        finally { ok.disabled = false; ok.textContent = 'Auswerten'; }
      }
    }
    if (!s.isConnected) return;
    if (!zeilen.length) { toast(hinweis || 'In der Ansage wurden keine Maße erkannt.', 'fehler'); return; }
    const roh = lies();
    [...host.querySelectorAll('.aufmass-zeile')].forEach((el, i) => { if (leer(roh[i])) el.remove(); });
    for (const z of zeilen) {
      host.insertAdjacentHTML('beforeend', zeileHtml(z));
      binde(host.lastElementChild);
    }
    rechne();
    feld.value = unklar.join('\n');
    toast(`${zeilen.length} ${zeilen.length === 1 ? 'Zeile' : 'Zeilen'} übernommen – bitte prüfen${unklar.length ? `. Nicht verstanden: ${unklar.join(' · ')}` : ''}${hinweis ? ` (${hinweis})` : ''}`, unklar.length ? 'fehler' : 'ok');
  });
}

// ---------------------------------------------------------------------------
// Kunden
// ---------------------------------------------------------------------------
function kundenFormular(k = {}) {
  return `
    <form id="kf">
      <label class="feld"><span>Kundennummer</span><input name="kundennummer" maxlength="40" value="${esc(k.kundennummer)}" placeholder="wird automatisch vergeben" autocomplete="off"></label>
      <label class="feld"><span>Firma (leer lassen bei Privatkunden)</span><input name="firma" value="${esc(k.firma)}" autocomplete="organization"></label>
      <div class="reihe">
        <label class="feld"><span>Anrede</span><select name="anrede">${['', 'Herr', 'Frau'].map((a) => `<option ${k.anrede === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
        <label class="feld"><span>Vorname</span><input name="vorname" value="${esc(k.vorname)}" autocomplete="given-name"></label>
      </div>
      <label class="feld"><span>Nachname</span><input name="nachname" value="${esc(k.nachname)}" autocomplete="family-name"></label>
      <label class="feld"><span>Straße</span><input name="strasse" value="${esc(k.strasse)}" autocomplete="address-line1"></label>
      <div class="reihe">
        <label class="feld"><span>PLZ</span><input name="plz" value="${esc(k.plz)}" inputmode="numeric" autocomplete="postal-code"></label>
        <label class="feld"><span>Ort</span><input name="ort" value="${esc(k.ort)}" autocomplete="address-level2"></label>
      </div>
      <label class="feld"><span>Telefon</span><input name="telefon" type="tel" value="${esc(k.telefon)}" autocomplete="tel"></label>
      <label class="feld"><span>E-Mail</span><input name="email" type="email" value="${esc(k.email)}" autocomplete="email"></label>
      <label class="feld"><span>Werbung per E-Mail</span><select name="werbung">${Object.entries(WERBUNG_STATUS).map(([v, t]) => `<option value="${v}" ${(k.werbung || '') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      ${k.werbungAm ? `<p class="mute klein" style="margin-top:-6px">Werbe-Status geändert am ${esc(formatDatum(k.werbungAm))}</p>` : ''}
      <details class="mehr-felder" ${k.ustId || k.leitwegId ? 'open' : ''}><summary>Für E-Rechnung (Firmenkunden, optional)</summary>
        <label class="feld"><span>USt-IdNr. des Kunden</span><input name="ustId" value="${esc(k.ustId)}" placeholder="DE123456789"></label>
        <label class="feld"><span>Leitweg-ID / Käuferreferenz</span><input name="leitwegId" value="${esc(k.leitwegId)}" placeholder="z. B. Bestellnummer oder Leitweg-ID (Behörden)"></label>
      </details>
      ${felderFuer(betrieb, 'kunde').length ? `<div class="label">Weitere Angaben</div>${feldEingaben(felderFuer(betrieb, 'kunde'), k.felder)}` : ''}
      <button class="btn block" type="submit">Speichern</button>
    </form>`;
}

/**
 * Speichert einen Kunden; ohne Kundennummer wird die nächste vergeben -
 * Zähler und Kunde in einer Transaktion (keine doppelte Nummer).
 */
async function speichereKunde(k) {
  if (String(k.kundennummer || '').trim()) { await store.put('kunden', k); return k; }
  const wert = await store.transaktion([], (frisch) => {
    const { nummer, betriebUpdate } = naechsteKundennummer({ ...betrieb, ...zaehlerAus(frisch) });
    const neu = { ...k, kundennummer: nummer };
    return { betrieb: betriebUpdate, schreiben: [['kunden', neu]], wert: { neu, betriebUpdate } };
  });
  betrieb = { ...betrieb, ...wert.betriebUpdate };
  return wert.neu;
}

function kundeAusFormular(form, alt = {}) {
  const { rest: d, roh } = ohneFeldEingaben(formularDaten(form));
  if (!d.firma && !d.nachname && !d.vorname) throw new Error('Bitte Firma oder Namen eingeben.');
  // Einwilligung/Widerspruch für Werbe-Mails mit Datum festhalten (Nachweis)
  if ((d.werbung || '') !== (alt.werbung || '')) d.werbungAm = heuteIso();
  return mitFeldwerten({ ...alt, ...d, id: alt.id || uid(), erstelltAm: alt.erstelltAm || new Date().toISOString() }, felderFuer(betrieb, 'kunde'), roh);
}

function waehleKunde(p, kunden, { danach } = {}) {
  const sortiert = kunden.slice().sort((a, b) => kundenName(a).localeCompare(kundenName(b), 'de'));
  const s = sheet(`
    <h3>Kunde auswählen</h3>
    <input class="eingabe" id="suche" placeholder="Name suchen" aria-label="Kunde suchen">
    <button type="button" class="btn sekundaer block" id="neu" style="margin-top:10px">＋ Neuen Kunden anlegen</button>
    <div class="karte" style="margin-top:12px" id="liste"></div>`);
  const zuweisen = async (kundeId) => {
    const neu = await speichereProjekt({ ...p, kundeId });
    if (danach) danach(neu); else route();
  };
  const zeichne = (q) => {
    const treffer = sortiert.filter((k) => `${kundenName(k)} ${k.ort || ''}`.toLowerCase().includes(q.toLowerCase())).slice(0, 50);
    s.querySelector('#liste').innerHTML = treffer.map((k) => `
      <button type="button" class="zeile" data-id="${esc(k.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(kundenName(k))}</span><span class="zeile-sub">${esc([k.strasse, k.ort].filter(Boolean).join(', '))}</span></span>
        ${k.id === p.kundeId ? '<span class="haken an">✓</span>' : ''}
      </button>`).join('') || '<p class="mute" style="padding:12px 0">Noch keine Kunden.</p>';
    s.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => zuweisen(b.dataset.id)));
  };
  zeichne('');
  s.querySelector('#suche').addEventListener('input', (e) => zeichne(e.target.value));
  s.querySelector('#neu').addEventListener('click', () => {
    const s2 = sheet(`<h3>Neuer Kunde</h3>${kundenFormular()}`);
    s2.querySelector('#kf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const k = await speichereKunde(kundeAusFormular(e.target));
        await zuweisen(k.id);
      } catch (err) { toast(err.message, 'fehler'); }
    });
  });
}

async function renderKunden() {
  const kunden = (await store.list('kunden')).sort((a, b) => kundenName(a).localeCompare(kundenName(b), 'de'));
  view.innerHTML = `
    ${kopf({ zurueck: '#/profil', rechts: '<button type="button" class="rund primaer" id="neu" aria-label="Neuer Kunde">＋</button>' })}
    <h1 class="h1">Kunden</h1>
    <div class="karte">${kunden.map((k) => `
      <button type="button" class="zeile" data-id="${esc(k.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(kundenName(k))}</span><span class="zeile-sub">${esc([k.strasse, k.ort, k.telefon].filter(Boolean).join(' · '))}</span></span>
        <span class="pfeil">›</span>
      </button>`).join('') || '<p class="mute" style="padding:14px 0">Noch keine Kunden. Kunden werden auch direkt im Projekt angelegt.</p>'}</div>
    ${werkora.verfuegbar ? '<button type="button" class="btn sekundaer block" id="werkora" style="margin-top:12px">Kunden aus Werkora übernehmen</button>' : ''}`;
  view.querySelector('#werkora')?.addEventListener('click', () => werkoraImport(kunden));
  view.querySelector('#neu').addEventListener('click', () => {
    const s = sheet(`<h3>Neuer Kunde</h3>${kundenFormular()}`);
    s.querySelector('#kf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { const k = await speichereKunde(kundeAusFormular(e.target)); geheZu(`#/k/${k.id}`); } catch (err) { toast(err.message, 'fehler'); }
    });
  });
  view.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => geheZu(`#/k/${b.dataset.id}`)));
}

async function werkoraImport(kunden) {
  const s = sheet(`<h3>Kunden aus Werkora</h3><p class="mute">Wird geladen …</p>`);
  let liste;
  try { liste = await werkora.kunden(); } catch (err) { schliesseSheet(); toast(err.message || 'Werkora nicht erreichbar', 'fehler'); return; }
  const verknuepft = new Set(kunden.map((k) => k.werkoraId).filter(Boolean));
  const namen = new Set(kunden.map((k) => kundenName(k).trim().toLowerCase()));
  const neu = liste.filter((w) => !verknuepft.has(w.id) && !namen.has(String(w.firma || '').trim().toLowerCase()))
    .sort((a, b) => String(a.firma || '').localeCompare(String(b.firma || ''), 'de'));
  s.innerHTML = `<div class="sheet-griff"></div>
    <h3>Kunden aus Werkora</h3>
    <p class="mute" style="margin-top:-8px">${neu.length ? `${neu.length} Kunde${neu.length === 1 ? '' : 'n'} noch nicht in Berger KI. Antippen zum Übernehmen.` : 'Alle Werkora-Kunden sind schon da.'}</p>
    ${neu.length > 8 ? '<input class="eingabe" id="suche" placeholder="Name suchen" aria-label="Werkora-Kunde suchen">' : ''}
    <div class="karte" style="margin-top:12px">${neu.map((w) => `
      <button type="button" class="zeile" data-w="${esc(w.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(w.firma || '(ohne Namen)')}</span><span class="zeile-sub">${esc([w.ansprechpartner, w.strasse, w.ort].filter(Boolean).join(' · '))}</span></span>
        <span class="pfeil">＋</span>
      </button>`).join('')}</div>
    ${neu.length > 1 ? '<button type="button" class="btn sekundaer block" id="alle" style="margin-top:12px">Alle übernehmen</button>' : ''}`;
  const uebernimm = async (ws) => {
    for (const w of ws) await speichereKunde(kundeAusWerkora(w, { id: uid() }));
    toast(ws.length === 1 ? `${ws[0].firma} übernommen` : `${ws.length} Kunden übernommen`, 'ok');
    schliesseSheet();
    route();
  };
  s.querySelector('#suche')?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    s.querySelectorAll('[data-w]').forEach((b) => { b.hidden = q && !b.textContent.toLowerCase().includes(q); });
  });
  s.querySelectorAll('[data-w]').forEach((b) => b.addEventListener('click', () => uebernimm([neu.find((w) => w.id === b.dataset.w)])));
  s.querySelector('#alle')?.addEventListener('click', async () => {
    if (await bestaetigen(`Alle ${neu.length} Kunden aus Werkora übernehmen?`, { ja: 'Übernehmen', gefahr: false })) uebernimm(neu);
    else werkoraImport(kunden);
  });
}

// ---------------------------------------------------------------------------
// Eigene Konten: kein Zugang, Benutzer & Rollen
// ---------------------------------------------------------------------------
function renderKeinZugang() {
  document.body.dataset.seite = 'kein-zugang';
  view.innerHTML = `
    <div class="login">
      <div class="login-logo">B</div>
      <h1 class="h1" style="margin:12px 0 6px">Noch nicht freigeschaltet</h1>
      <p class="mute">Du bist als <strong>${esc(nutzer?.email || '')}</strong> angemeldet, aber dieses Konto hat noch keinen Zugang zu ${esc(CONFIG.appName)}.</p>
      <form id="code-form" class="karte" style="padding:16px;text-align:left">
        <p class="mute klein" style="margin-top:0">Hast du einen Einladungscode vom Büro? Dann hier eintragen.</p>
        ${einladungFehler ? `<p class="fehler">${esc(einladungFehler)}</p>` : ''}
        <label class="feld"><span>Einladungscode</span><input name="code" placeholder="ABCD-EFGH-JKMN" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label>
        <button class="btn block" type="submit">Einlösen</button>
      </form>
      <button type="button" class="btn sekundaer block" id="abmelden" style="margin-top:12px">Abmelden</button>
    </div>`;
  view.querySelector('#code-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = normalisiereCode(formularDaten(e.target).code);
    if (code.length !== 12) { einladungFehler = 'Der Code hat 12 Zeichen (Buchstaben und Ziffern).'; route(); return; }
    einladungFehler = '';
    sessionStorage.setItem(EINLADUNG_KEY, code);
    e.target.querySelector('button').disabled = true;
    await ladeBetrieb();
    geheZu('#/');
    route();
  });
  view.querySelector('#abmelden').addEventListener('click', async () => { if (!(await abmeldenSicher())) return; nutzer = null; rolle = null; geheZu('#/'); route(); });
}

async function renderBenutzer() {
  if (!eigeneKonten() || !istAdmin()) { view.innerHTML = `${kopf({ zurueck: '#/profil' })}<p class="mute">Nur für Admins.</p>`; return; }
  const [konten, einladungen, zugang, verb] = await Promise.all([
    teamKonten.konten().catch(() => []), teamKonten.einladungen().catch(() => []),
    teamKonten.einstellung('zugang'), teamKonten.einstellung('verbindungen'),
  ]);
  const werkoraAn = zugang?.werkoraLogin !== false;
  const jetzt = new Date().toISOString();
  const ich = nutzer.uid;
  const sortiert = [...konten].sort((a, b) => ['admin', 'buero', 'mitarbeiter'].indexOf(a.rolle) - ['admin', 'buero', 'mitarbeiter'].indexOf(b.rolle) || String(a.name || a.email).localeCompare(String(b.name || b.email), 'de'));
  const offen = einladungen.filter((e) => !e.eingeloestVon && String(e.ablaufAm) > jetzt && e.rolle && e.rolle !== 'mitarbeiter');
  const admins = konten.filter((k) => k.rolle === 'admin').length;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Benutzer & Rollen</h1>
    <p class="mute" style="margin-top:-12px">Wer ${esc(CONFIG.appName)} nutzen darf, steht hier – unabhängig von Werkora. <strong>Admin</strong>: alles inkl. Benutzer und Verbindungen. <strong>Büro</strong>: alles außer Benutzer und Verbindungen. <strong>Mitarbeiter</strong>: nur zugeteilte Baustellen, Termine und eigene Zeiten (Einladung unter Mitarbeiter › Name › App-Zugang).</p>
    <div class="karte">${sortiert.map((k) => `
      <div class="zeile">
        <span class="zeile-main"><span class="zeile-titel">${esc(k.name || k.email || k.uid)}${k.uid === ich ? ' <small class="mute">(du)</small>' : ''}</span>
          <span class="zeile-sub">${esc([k.name ? k.email : '', k.quelle === 'werkora' ? 'aus Werkora übernommen' : 'per Einladung', `seit ${formatDatum(String(k.seit || '').slice(0, 10))}`].filter(Boolean).join(' · '))}</span></span>
        ${k.rolle === 'mitarbeiter' || k.uid === ich ? `<span class="chip">${esc(KONTO_ROLLEN[k.rolle] || k.rolle)}</span>` : `<select data-rolle="${esc(k.uid)}" aria-label="Rolle von ${esc(k.name || k.email)}">${['admin', 'buero'].map((r) => `<option value="${r}" ${k.rolle === r ? 'selected' : ''}>${KONTO_ROLLEN[r]}</option>`).join('')}</select>`}
        ${k.uid === ich ? '' : `<button type="button" class="rund" data-konto-weg="${esc(k.uid)}" aria-label="Zugang von ${esc(k.name || k.email)} entfernen">✕</button>`}
      </div>`).join('') || '<p class="mute" style="padding:14px 0">Noch keine Konten.</p>'}</div>

    <h2 class="h2">Einladen</h2>
    ${offen.length ? `<div class="karte">${offen.map((e) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(e.name || 'Einladung')} · ${esc(KONTO_ROLLEN[e.rolle])}</span><span class="zeile-sub einladung-code">${esc(codeAnzeige(e.code))} · gültig bis ${esc(formatDatum(String(e.ablaufAm).slice(0, 10)))}</span></span>
      <button type="button" class="btn klein" data-teilen="${esc(e.code)}" data-name="${esc(e.name || '')}">Senden</button><button type="button" class="rund" data-einl-weg="${esc(e.code)}" aria-label="Einladung zurückziehen">✕</button></div>`).join('')}</div>` : ''}
    <form id="einl-form" class="karte" style="padding:14px">
      <div class="reihe">
        <label class="feld"><span>Name</span><input name="name" required maxlength="80" placeholder="z. B. Sabine (Büro)"></label>
        <label class="feld"><span>Rolle</span><select name="rolle"><option value="buero">Büro</option><option value="admin">Admin</option></select></label>
      </div>
      <button class="btn block" type="submit">✉ Einladung erstellen</button>
      <p class="mute klein" style="margin-bottom:0">Die Person öffnet den Link, legt mit ihrer E-Mail ein Konto an (oder meldet sich an) und ist freigeschaltet. Der Code gilt ${EINLADUNG_TAGE} Tage und nur einmal.</p>
    </form>

    <h2 class="h2">Anmeldung über Werkora</h2>
    <div class="karte" style="padding:14px">
      <label class="check"><input type="checkbox" id="werkora-login" ${werkoraAn ? 'checked' : ''} ${werkora.verfuegbar || !werkoraAn ? '' : 'disabled'}> <span>Werkora-Konten (Admin, Büro, Mitarbeiter) dürfen sich weiter anmelden und werden dabei als Konto übernommen</span></label>
      <p class="mute klein" style="margin-bottom:0">${werkoraAn
        ? 'Zum Abkoppeln von Werkora ausschalten – danach zählen nur noch die Konten oben. Wer noch fehlt, vorher einmal anmelden lassen oder einladen.'
        : 'Ausgeschaltet: Werkora-Rollen haben keinen Einfluss mehr auf den Zugang. Die Daten-Übernahme aus Werkora funktioniert weiter, solange dein Werkora-Konto lesen darf.'}</p>
    </div>

    <h2 class="h2">Verbindungen</h2>
    <form id="verb-form" class="karte" style="padding:14px">
      <p class="mute klein" style="margin-top:0">${verb?.uebernommenAm ? `Aus Werkora übernommen am ${esc(formatDatum(String(verb.uebernommenAm).slice(0, 10)))}. ` : ''}Diese Angaben nutzt ${esc(CONFIG.appName)} statt der Werkora-Einstellungen.</p>
      ${VERBINDUNG_FELDER.map(([feld, label, ph]) => feld === 'lexwareSecret'
        ? `<label class="feld"><span>${label}</span><input name="${feld}" type="password" autocomplete="new-password" placeholder="${verb?.lexwareSecret ? '•••••• (gespeichert – leer lassen zum Behalten)' : ''}"></label>`
        : `<label class="feld"><span>${label}</span><input name="${feld}" value="${esc(verb?.[feld] || '')}" placeholder="${esc(ph)}" ${feld.endsWith('Url') ? 'inputmode="url"' : ''}></label>`).join('')}
      <div class="reihe">
        <button class="btn" type="submit">Speichern</button>
        ${werkora.verfuegbar ? '<button type="button" class="btn sekundaer" id="verb-werkora">Aus Werkora übernehmen</button>' : ''}
      </div>
    </form>`;

  const fehler = (err) => toast(err.message || String(err), 'fehler');
  view.querySelectorAll('[data-rolle]').forEach((sel) => sel.addEventListener('change', async () => {
    const k = konten.find((x) => x.uid === sel.dataset.rolle);
    if (k.rolle === 'admin' && sel.value !== 'admin' && admins <= 1) { toast('Es muss mindestens einen Admin geben.', 'fehler'); sel.value = 'admin'; return; }
    try { await teamKonten.aendereKonto(k.uid, { rolle: sel.value }); toast(`${k.name || k.email} ist jetzt ${KONTO_ROLLEN[sel.value]}`, 'ok'); route(); } catch (err) { fehler(err); route(); }
  }));
  view.querySelectorAll('[data-konto-weg]').forEach((b) => b.addEventListener('click', async () => {
    const k = konten.find((x) => x.uid === b.dataset.kontoWeg);
    const hinweis = werkoraAn && k.quelle === 'werkora' ? ' Solange die Anmeldung über Werkora an ist, wird das Konto beim nächsten Login wieder übernommen – dafür in Werkora die Rolle entziehen oder die Werkora-Anmeldung ausschalten.' : '';
    if (!(await bestaetigen(`Zugang von ${k.name || k.email} entfernen?${hinweis}`, { ja: 'Entfernen' }))) return;
    try { await teamKonten.entferneKonto(k.uid); toast('Zugang entfernt', 'ok'); route(); } catch (err) { fehler(err); }
  }));
  const teilen = async (code, name) => {
    const link = `${location.origin}${location.pathname}?einladung=${code}`;
    const text = `Hallo ${name || ''}, hier ist dein Zugang zu ${CONFIG.appName} von ${betrieb.firmenname || 'uns'}: ${link}\nKonto mit deiner E-Mail anlegen oder anmelden – fertig. Falls nach dem Code gefragt wird: ${codeAnzeige(code)}. Er gilt ${EINLADUNG_TAGE} Tage und nur einmal.`;
    if (navigator.share) { try { await navigator.share({ title: 'Einladung', text }); return; } catch (err) { if (err?.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast('Einladung kopiert – jetzt per WhatsApp oder E-Mail schicken', 'ok'); } catch { toast(`Code: ${codeAnzeige(code)}`, 'ok'); }
  };
  view.querySelectorAll('[data-teilen]').forEach((b) => b.addEventListener('click', () => teilen(b.dataset.teilen, b.dataset.name)));
  view.querySelectorAll('[data-einl-weg]').forEach((b) => b.addEventListener('click', async () => {
    try { await teamKonten.entferneEinladung(b.dataset.einlWeg); route(); } catch (err) { fehler(err); }
  }));
  view.querySelector('#einl-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { name, rolle: r } = formularDaten(e.target);
    e.target.querySelector('button').disabled = true;
    try {
      const code = einladungsCode();
      await teamKonten.einladen({ code, name, rolle: r, tage: EINLADUNG_TAGE });
      await teilen(code, name);
      route();
    } catch (err) { fehler(err); e.target.querySelector('button').disabled = false; }
  });
  view.querySelector('#werkora-login').addEventListener('change', async (e) => {
    const an = e.target.checked;
    if (!an && !(await bestaetigen(`Anmeldung über Werkora ausschalten? Danach haben nur noch die ${konten.length} Konten oben Zugang (${admins} Admin${admins === 1 ? '' : 's'}). Werkora-Konten ohne eigenes Konto werden ausgesperrt.`, { ja: 'Ausschalten' }))) { e.target.checked = true; return; }
    try { await teamKonten.setzeEinstellung('zugang', { werkoraLogin: an }); toast(an ? 'Werkora-Anmeldung wieder an' : 'Berger KI ist jetzt von Werkora-Rollen unabhängig', 'ok'); route(); } catch (err) { fehler(err); route(); }
  });
  const verbForm = view.querySelector('#verb-form');
  verbForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const v = verbindungenAusFormular(formularDaten(verbForm), verb || {});
      const gespeichert = await teamKonten.setzeEinstellung('verbindungen', { ...v, ...(verb?.uebernommenAm ? { uebernommenAm: verb.uebernommenAm } : {}) });
      setzeVerbindungen(gespeichert);
      toast('Verbindungen gespeichert', 'ok');
      route();
    } catch (err) { fehler(err); }
  });
  view.querySelector('#verb-werkora')?.addEventListener('click', async () => {
    const aus = verbindungenAusWerkora(await werkora.einstellungen(), { kiAnhang: CONFIG.kiApiUrlAusFirestore?.anhang || '' });
    if (!Object.keys(aus).length) { toast('In Werkora sind keine Verbindungen lesbar.', 'fehler'); return; }
    try {
      const gespeichert = await teamKonten.setzeEinstellung('verbindungen', { ...(verb || {}), ...aus, uebernommenAm: new Date().toISOString() });
      setzeVerbindungen(gespeichert);
      toast('Aus Werkora übernommen', 'ok');
      route();
    } catch (err) { fehler(err); }
  });
}

// ---------------------------------------------------------------------------
// Daten übernehmen: Kunden, Artikel/Leistungen, Angebote, Rechnungen aus
// Werkora oder Lexware Office (nur lesend; nichts wird dort geändert)
// ---------------------------------------------------------------------------
const IMPORT_TEILE = [['kunden', 'Kunden'], ['preise', 'Artikel & Leistungen'], ['angebote', 'Angebote'], ['rechnungen', 'Rechnungen']];
let importPlan = null;

function renderImport() {
  const quellen = [werkora.verfuegbar && ['werkora', 'Werkora', 'Kunden, Katalog (Artikel, Leistungen, Geräte), Angebote und Rechnungen aus der Werkora-Datenbank.'],
    lexware.verfuegbar && ['lexware', 'Lexware Office', 'Kunden, Artikel, Angebote und Rechnungen über die Lexware-Verbindung. Lexware erlaubt nur etwa zwei Abrufe pro Sekunde – viele Belege dauern ein paar Minuten.']].filter(Boolean);
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Daten übernehmen</h1>
    <p class="mute">Holt bestehende Daten einmalig nach Berger KI. In Werkora und Lexware wird nichts geändert. Schon übernommene Einträge werden erkannt und nicht doppelt angelegt – du kannst die Übernahme also jederzeit wiederholen.</p>
    ${quellen.length ? quellen.map(([id, name, text]) => `
      <form class="karte imp-quelle" data-quelle="${id}" style="padding:14px;margin-bottom:14px">
        <h2 class="h2" style="margin-top:0">${name}</h2>
        <p class="mute klein">${text}</p>
        <div class="imp-wahl">${IMPORT_TEILE.map(([k, t]) => `<label class="check"><input type="checkbox" name="${k}" checked> <span>${t}</span></label>`).join('')}</div>
        <label class="check"><input type="checkbox" name="entwuerfe"> <span>Auch Entwürfe übernehmen</span></label>
        <div class="imp-ergebnis" aria-live="polite"></div>
        <button class="btn block" type="submit">Prüfen</button>
      </form>`).join('') : '<p class="hinweis-band">Weder Werkora noch Lexware ist in dieser Installation verbunden.</p>'}
    <p class="mute klein">Angebote und Rechnungen werden als Projekte mit ihrer bisherigen Nummer angelegt (Status, Positionen, Steuerart, bezahlt/offen). Dein eigener Nummernkreis läuft unverändert weiter. Stornierte Rechnungen werden nicht übernommen.</p>`;
  view.querySelectorAll('.imp-quelle').forEach((form) => form.addEventListener('submit', (e) => { e.preventDefault(); importPruefen(form); }));
}

async function importPruefen(form) {
  const quelle = form.dataset.quelle;
  const teile = Object.fromEntries([...IMPORT_TEILE.map(([k]) => k), 'entwuerfe'].map((k) => [k, form[k].checked]));
  const ausgabe = form.querySelector('.imp-ergebnis');
  const knopf = form.querySelector('button[type=submit]');
  if (!IMPORT_TEILE.some(([k]) => teile[k])) { toast('Bitte mindestens einen Bereich auswählen.', 'fehler'); return; }
  knopf.disabled = true;
  ausgabe.innerHTML = '<p class="mute">Wird geladen …</p>';
  try {
    const [kunden, preise, projekte] = await Promise.all([store.list('kunden'), store.list('preise'), store.list('projekte')]);
    const plan = quelle === 'werkora' ? await werkoraPlan(teile, { kunden, preise, projekte }) : await lexwarePlan(teile, { kunden, preise, projekte }, ausgabe);
    importPlan = { quelle, teile, ...plan };
    const zeilen = [
      teile.kunden && [plan.kundenNeu.length, plan.kundenGesamt, 'Kunden'],
      teile.preise && [plan.preiseNeu.length, plan.preiseGesamt, 'Artikel & Leistungen'],
      teile.angebote && [plan.angeboteNeu, plan.angeboteGesamt, 'Angebote'],
      teile.rechnungen && [plan.rechnungenNeu, plan.rechnungenGesamt, 'Rechnungen'],
    ].filter(Boolean);
    const summe = zeilen.reduce((n, [neu]) => n + neu, 0);
    ausgabe.innerHTML = `<div class="imp-tabelle">${zeilen.map(([neu, ges, t]) => `<div><span>${t}</span><strong>${neu} neu</strong><small class="mute">von ${ges}</small></div>`).join('')}</div>
      ${plan.hinweise.map((h) => `<p class="hinweis-band klein">${esc(h)}</p>`).join('')}
      ${summe ? `<button type="button" class="btn block" id="imp-los-${quelle}">${summe} Einträge übernehmen</button>` : '<p class="mute">Alles schon da – nichts zu übernehmen.</p>'}`;
    ausgabe.querySelector(`#imp-los-${quelle}`)?.addEventListener('click', () => importAusfuehren(form));
  } catch (err) {
    ausgabe.innerHTML = `<p class="hinweis-band klein">${esc(err.message || String(err))}</p>`;
  } finally { knopf.disabled = false; }
}

async function werkoraPlan(teile, { kunden, preise, projekte }) {
  const brauchtBelege = teile.angebote || teile.rechnungen;
  const [wKunden, katalog, angebote, rechnungen] = await Promise.all([
    teile.kunden || brauchtBelege ? werkora.kunden() : [],
    teile.preise ? werkora.listeOderLeer('katalog') : [],
    teile.angebote ? werkora.listeOderLeer('angebote') : [],
    teile.rechnungen ? werkora.listeOderLeer('rechnungen') : [],
  ]);
  const hinweise = [];
  if (teile.preise && !katalog.length) hinweise.push('Katalog leer oder für dein Konto nicht lesbar (nur Admin/Büro).');
  if (teile.rechnungen && !rechnungen.length) hinweise.push('Keine Rechnungen gefunden oder für dein Konto nicht lesbar (nur Admin/Büro).');
  const belege = [...angebote.map((b) => belegAusWerkora(b, 'angebot', uid)), ...rechnungen.map((b) => belegAusWerkora(b, 'rechnung', uid))];
  return importPlanAus({
    teile, kunden, preise, projekte, hinweise, belege,
    quellKunden: wKunden.map((w) => ({ roh: w, ref: { werkoraId: w.id, name: w.firma || '' }, neu: () => kundeAusWerkora(w, { id: uid() }) })),
    quellPreise: katalog.map((k) => preisAusWerkora(k, { id: uid() })).filter((p) => p.bezeichnung),
  });
}

async function lexwarePlan(teile, { kunden, preise, projekte }, ausgabe) {
  const brauchtBelege = teile.angebote || teile.rechnungen;
  const kontakte = teile.kunden || brauchtBelege ? await lexware.alleKunden() : [];
  const artikel = teile.preise ? await lexware.alleArtikel() : [];
  const listen = {};
  for (const [teil, typ] of [['angebote', 'quotation'], ['rechnungen', 'invoice']]) {
    if (!teile[teil]) continue;
    ausgabe.innerHTML = `<p class="mute">${teil === 'angebote' ? 'Angebote' : 'Rechnungen'} werden gelistet …</p>`;
    listen[typ] = await lexware.belegliste(typ);
  }
  // Schon übernommene oder stornierte Belege gar nicht erst einzeln abrufen
  const offen = (typ, art) => (listen[typ] || []).filter((v) => !['voided', ...(teile.entwuerfe ? [] : ['draft'])].includes(v.voucherStatus)
    && !belegVorhanden(projekte, { quelle: 'lexware', art, fremdId: v.id, nummer: v.voucherNumber || '' }));
  return importPlanAus({
    teile, kunden, preise, projekte, hinweise: [], belege: null,
    lexwareListen: { quotation: offen('quotation', 'angebot'), invoice: offen('invoice', 'rechnung') },
    gesamt: { angebote: (listen.quotation || []).length, rechnungen: (listen.invoice || []).length },
    quellKunden: kontakte.map((c) => ({ roh: c, ref: { lexwareId: c.id, name: lexwareKontaktName(c) }, neu: () => kundeAusLexware(c, { id: uid() }) })),
    quellPreise: artikel.map((a) => preisAusLexware(a, { id: uid() })).filter((p) => p.bezeichnung),
  });
}

function importPlanAus({ teile, kunden, preise, projekte, hinweise, belege, quellKunden, quellPreise, lexwareListen = null, gesamt = {} }) {
  const kundenNeu = teile.kunden ? quellKunden.filter((q) => !vorhandenerKunde(kunden, q.ref)) : [];
  const preiseNeu = [];
  for (const p of quellPreise) if (!preisVorhanden([...preise, ...preiseNeu], p)) preiseNeu.push(p);
  const gruppen = belege ? belegGruppen(belege, projekte, { mitEntwuerfen: teile.entwuerfe }) : null;
  const zaehle = (art) => (gruppen ? gruppen.filter((g) => g[art]).length : lexwareListen[art === 'angebot' ? 'quotation' : 'invoice'].length);
  return {
    hinweise, quellKunden, kundenNeu, kundenGesamt: quellKunden.length, preiseNeu, preiseGesamt: quellPreise.length,
    gruppen, lexwareListen,
    angeboteNeu: teile.angebote ? zaehle('angebot') : 0, angeboteGesamt: gesamt.angebote ?? (belege || []).filter((b) => b.art === 'angebot').length,
    rechnungenNeu: teile.rechnungen ? zaehle('rechnung') : 0, rechnungenGesamt: gesamt.rechnungen ?? (belege || []).filter((b) => b.art === 'rechnung').length,
  };
}

async function importAusfuehren(form) {
  const plan = importPlan;
  if (!plan || plan.quelle !== form.dataset.quelle) return;
  const ausgabe = form.querySelector('.imp-ergebnis');
  form.querySelectorAll('button, input').forEach((el) => { el.disabled = true; });
  const stand = (t) => { ausgabe.innerHTML = `<p class="mute">${esc(t)}</p>`; };
  const ergebnis = { kunden: 0, preise: 0, angebote: 0, rechnungen: 0, fehler: [] };
  try {
    const kunden = await store.list('kunden');
    for (const [i, q] of plan.kundenNeu.entries()) {
      stand(`Kunden: ${i + 1} von ${plan.kundenNeu.length}`);
      kunden.push(await speichereKunde(q.neu()));
      ergebnis.kunden++;
    }
    for (const [i, p] of plan.preiseNeu.entries()) {
      if (i % 20 === 0) stand(`Artikel & Leistungen: ${i + 1} von ${plan.preiseNeu.length}`);
      await store.put('preise', p);
      ergebnis.preise++;
    }
    let gruppen = plan.gruppen;
    if (!gruppen) {
      // Lexware: Belege jetzt einzeln abrufen (je 10 pro Aufruf)
      const belege = [];
      for (const [typ, art] of [['quotation', 'angebot'], ['invoice', 'rechnung']]) {
        const ids = plan.lexwareListen[typ].map((v) => v.id);
        for (let i = 0; i < ids.length; i += 10) {
          stand(`${art === 'angebot' ? 'Angebote' : 'Rechnungen'} aus Lexware: ${Math.min(i + 10, ids.length)} von ${ids.length}`);
          const r = await lexware.belegdetails(typ, ids.slice(i, i + 10));
          belege.push(...(r.belege || []).map((b) => belegAusLexware(b, art, uid)));
          ergebnis.fehler.push(...(r.fehler || []).map((f) => `${art} ${f.id}: ${f.error}`));
        }
      }
      gruppen = belegGruppen(belege, await store.list('projekte'), { mitEntwuerfen: plan.teile.entwuerfe });
    }
    // Kunden der Belege: vorhandene zuordnen, fehlende aus der Quelle anlegen
    const kundeFuer = async (ref) => {
      if (!ref.werkoraId && !ref.lexwareId && !ref.name) return '';
      const q = plan.quellKunden.find((x) => (ref.werkoraId && x.ref.werkoraId === ref.werkoraId) || (ref.lexwareId && x.ref.lexwareId === ref.lexwareId));
      const da = vorhandenerKunde(kunden, { ...ref, name: q?.ref.name || ref.name });
      if (da) return da.id;
      const neu = q ? q.neu() : { id: uid(), firma: ref.name, erstelltAm: new Date().toISOString() };
      const k = await speichereKunde(neu);
      kunden.push(k);
      ergebnis.kunden++;
      return k.id;
    };
    for (const [i, g] of gruppen.entries()) {
      stand(`Projekte anlegen: ${i + 1} von ${gruppen.length}`);
      const haupt = g.rechnung || g.angebot;
      try {
        const kundeId = await kundeFuer(haupt.kunde);
        await store.put('projekte', { ...projektAusBelegen(g, { id: uid(), kundeId }), geaendertVon: meinName() });
        if (g.angebot) ergebnis.angebote++;
        if (g.rechnung) ergebnis.rechnungen++;
      } catch (err) { ergebnis.fehler.push(`${haupt.nummer || haupt.fremdId}: ${err.message}`); }
    }
    ansichtVeraltet = true;
    ausgabe.innerHTML = `<p class="hinweis-band klein ok">Übernommen: ${ergebnis.kunden} Kunden, ${ergebnis.preise} Artikel & Leistungen, ${ergebnis.angebote} Angebote, ${ergebnis.rechnungen} Rechnungen.</p>
      ${ergebnis.fehler.length ? `<details><summary>${ergebnis.fehler.length} Fehler</summary><ul>${ergebnis.fehler.slice(0, 50).map((f) => `<li>${esc(f)}</li>`).join('')}</ul></details>` : ''}`;
    toast('Übernahme abgeschlossen', 'ok');
  } catch (err) {
    ausgabe.innerHTML = `<p class="hinweis-band klein">Abgebrochen: ${esc(err.message || String(err))}. Bereits Übernommenes bleibt erhalten; ein neuer Lauf macht dort weiter.</p>`;
  } finally {
    importPlan = null;
    form.querySelectorAll('button, input').forEach((el) => { el.disabled = false; });
  }
}

// ---------------------------------------------------------------------------
// Kundenakte
// ---------------------------------------------------------------------------
const BELEG_NAME = { angebot: 'Angebot', rechnung: 'Rechnung', storno: 'Stornorechnung', gutschrift: 'Gutschrift', abschlag: 'Abschlagsrechnung', abnahme: '' };

async function renderKunde(id) {
  const [kunde, projekte, akte, alleVertraege] = await Promise.all([store.get('kunden', id), store.list('projekte'), store.list('akte'), store.list('vertraege')]);
  const vertraege = alleVertraege.filter((v) => v.kundeId === id);
  if (!kunde) throw new Error('Diesen Kunden gibt es nicht mehr.');
  const ueb = kundenUebersicht(id, projekte, betrieb);
  const eintraege = akteFuerKunde(akte, id, projekte);
  const projektNamen = new Map(ueb.projekte.map((p) => [p.id, anzeigeTitel(p)]));
  const kiFotos = ueb.projekte.flatMap((p) => (p.bilder || []).map((url) => ({ url, projektId: p.id })));
  const adresse = [kunde.strasse, [kunde.plz, kunde.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const person = kunde.firma ? [kunde.anrede, kunde.vorname, kunde.nachname].filter(Boolean).join(' ') : '';
  const kontakt = [
    adresse && `<a class="zeile" href="https://maps.apple.com/?q=${encodeURIComponent(adresse)}" target="_blank" rel="noopener"><span class="zeile-main"><span class="zeile-sub">Adresse</span><span class="zeile-titel">${esc(adresse)}</span></span><span class="pfeil">›</span></a>`,
    kunde.telefon && `<a class="zeile" href="tel:${esc(kunde.telefon.replace(/[^\d+]/g, ''))}"><span class="zeile-main"><span class="zeile-sub">Telefon</span><span class="zeile-titel">${esc(kunde.telefon)}</span></span><span class="pfeil">›</span></a>`,
    kunde.email && `<a class="zeile" href="mailto:${esc(kunde.email)}"><span class="zeile-main"><span class="zeile-sub">E-Mail</span><span class="zeile-titel">${esc(kunde.email)}</span></span><span class="pfeil">›</span></a>`,
    kunde.email && mail.verfuegbar && `<a class="zeile" href="#/postfach/kunde/${encodeURIComponent(kunde.id)}"><span class="zeile-main"><span class="zeile-sub">Postfach</span><span class="zeile-titel">📥 E-Mails mit ${esc(kundenName(kunde) || kunde.email)}</span></span><span class="pfeil">›</span></a>`,
  ].filter(Boolean);

  view.innerHTML = `
    ${kopf({ zurueck: '#/kunden', rechts: '<button type="button" class="rund" id="bearbeiten" aria-label="Kunde bearbeiten">✎</button>' })}
    <h1 class="h1 h1-detail">${esc(kundenName(kunde))}</h1>
    ${person || kunde.kundennummer || kunde.datevKonto ? `<p class="mute" style="margin-top:-6px">${esc([person, kunde.kundennummer ? `Kunden-Nr. ${kunde.kundennummer}` : '', kunde.datevKonto ? `DATEV-Debitor ${kunde.datevKonto}` : ''].filter(Boolean).join(' · '))}</p>` : ''}
    ${kontakt.length ? `<div class="karte">${kontakt.join('')}</div>` : '<p class="mute">Noch keine Kontaktdaten. Tippe oben auf ✎.</p>'}
    ${felderAnzeige(felderFuer(betrieb, 'kunde'), kunde) ? `<div class="karte" style="margin-top:10px">${felderAnzeige(felderFuer(betrieb, 'kunde'), kunde)}</div>` : ''}

    <div class="kennzahlen">
      <div><span class="zahl">${ueb.projekte.length}</span><span>Projekte</span></div>
      <div><span class="zahl">${esc(formatEuro(ueb.umsatz))}</span><span>Umsatz</span></div>
      <div><span class="zahl ${ueb.offen ? 'warn' : ''}">${esc(formatEuro(ueb.offen))}</span><span>Offen</span></div>
    </div>

    <h2 class="h2">Projekte <small>${ueb.projekte.length || ''}</small></h2>
    ${ueb.projekte.length ? `<div class="karte">${ueb.projekte.map((p) => `
      <a class="zeile" href="#/p/${encodeURIComponent(p.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(p))}</span><span class="zeile-sub">${esc(formatDatum(p.erstelltAm))} · <span class="status status-${esc(p.status)}">${esc(STATUS[p.status] || p.status)}</span></span></span>
        <span class="pfeil">›</span>
      </a>`).join('')}</div>` : '<p class="mute">Noch keine Projekte für diesen Kunden.</p>'}
    <button type="button" class="btn sekundaer block" id="neues-projekt" style="margin-top:12px">＋ Neue Kalkulation für diesen Kunden</button>

    <h2 class="h2">Verträge <small>${vertraege.length || ''}</small></h2>
    ${vertraege.length ? `<div class="karte">${vertraege.map((v) => `
      <button type="button" class="zeile" data-vertrag="${esc(v.id)}"><span class="aufgabe-icon" aria-hidden="true">📑</span><span class="zeile-main"><span class="zeile-titel">${esc(v.titel)}</span><span class="zeile-sub">${esc(INTERVALLE[v.intervall].name)} ${esc(formatEuro(vertragsWert(v, betrieb).netto))} netto · ${esc(vertragStatusText(v))}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : ''}
    <button type="button" class="btn sekundaer block" id="neuer-vertrag" style="margin-top:12px">＋ Vertrag mit wiederkehrender Rechnung</button>

    ${!mitarbeiterModus ? `<h2 class="h2">Kundenportal</h2>${portalBlock(kunde)}` : ''}

    ${ueb.belege.length ? `
      <h2 class="h2">Angebote & Rechnungen <small>${ueb.belege.length}</small></h2>
      <div class="karte">${ueb.belege.map((b, i) => `
        <button type="button" class="zeile" data-beleg="${i}">
          <span class="zeile-main">
            <span class="zeile-titel">${esc(b.typ === 'rechnung' && (b.beleg.abschlaege || []).length ? 'Schlussrechnung' : BELEG_NAME[b.typ])} ${esc(b.nummer)}${b.unterschrieben || b.typ === 'abnahme' ? ' ✍' : ''}</span>
            <span class="zeile-sub">${esc(formatDatum(b.datum))} · ${esc(anzeigeTitel(b.projekt))}</span>
          </span>
          <span class="beleg-rechts"><span>${b.betrag === null ? '' : esc(formatEuro(b.betrag))}</span>${['rechnung', 'abschlag'].includes(b.typ) ? `<span class="marke ${b.storniert ? 'grau' : b.bezahlt ? 'ok' : b.ueberfaellig ? 'rot' : 'warn'}">${b.storniert ? 'storniert' : b.bezahlt ? 'bezahlt' : b.ueberfaellig ? 'überfällig' : 'offen'}</span>` : ''}</span>
        </button>`).join('')}</div>` : ''}

    ${akteAbschnitt(eintraege, { kiFotos, projektNamen })}`;

  bindeAkte(eintraege, { kundeId: id }, kiFotos, projektNamen);
  if (!mitarbeiterModus) {
    bindePortalBlock(kunde);
    if (portalAktiv(kunde)) setTimeout(() => portalAuffrischen(kunde, { projekte }).catch((err) => console.warn('Kundenportal:', err.message)), 0);
  }
  view.querySelectorAll('[data-beleg]').forEach((el) => el.addEventListener('click', async () => {
    const b = ueb.belege[Number(el.dataset.beleg)];
    const voll = (await store.get('projekte', b.projekt.id)) || b.projekt;
    if (b.typ === 'abnahme') abnahmeSheet(voll); else dokumentSheet(voll, b.typ === 'gutschrift' ? 'storno' : b.typ, b.beleg);
  }));
  view.querySelectorAll('[data-vertrag]').forEach((b) => b.addEventListener('click', async () => vertragSheet(vertraege.find((v) => v.id === b.dataset.vertrag), await store.list('kunden'))));
  view.querySelector('#neuer-vertrag').addEventListener('click', async () => vertragSheet(null, await store.list('kunden'), { kundeId: id }));
  view.querySelector('#neues-projekt').addEventListener('click', () => {
    sichereEntwurf({ ...ladeEntwurf(), kundeId: id });
    geheZu('#/neu');
  });
  view.querySelector('#bearbeiten').addEventListener('click', () => {
    const s = sheet(`<h3>Kunde bearbeiten</h3>${kundenFormular(kunde)}<button type="button" class="btn gefahr block" id="del" style="margin-top:10px">Kunde löschen</button>`);
    s.querySelector('#kf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await speichereKunde(kundeAusFormular(e.target, kunde)); route(); } catch (err) { toast(err.message, 'fehler'); }
    });
    s.querySelector('#del').addEventListener('click', async () => {
      const direkt = eintraege.filter((e) => !e.projektId);
      if (!(await bestaetigen(`Kunde löschen? Projekte bleiben erhalten.${direkt.length ? ` ${direkt.length} Foto(s), Dokument(e) und Notiz(en) direkt beim Kunden werden mitgelöscht.` : ''}`, { ja: 'Löschen' }))) return;
      for (const e of direkt) await loescheEintrag(e);
      await store.remove('kunden', id);
      toast('Kunde gelöscht', 'ok');
      geheZu('#/kunden');
    });
  });
}

// ---------------------------------------------------------------------------
// Akte: Fotos, Dokumente und Notizen (im Projekt und in der Kundenakte)
// ---------------------------------------------------------------------------
const dateiGroesse = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

function akteAbschnitt(eintraege, { kiFotos = [], projektNamen = null, leer = 'Noch nichts abgelegt – z. B. Baustellenfotos, Pläne, Aufmaße, Lieferscheine oder Notizen.' } = {}) {
  const fotos = eintraege.filter((e) => e.art === 'foto');
  const doks = eintraege.filter((e) => e.art === 'dokument');
  const notizen = eintraege.filter((e) => e.art === 'notiz');
  const anzahl = kiFotos.length + eintraege.length;
  const projekt = (e) => (projektNamen && e.projektId && projektNamen.has(e.projektId) ? ` · ${esc(projektNamen.get(e.projektId))}` : '');
  return `
    <section class="akte">
      <h2 class="h2">Fotos, Dokumente & Notizen <small>${anzahl || ''}</small></h2>
      ${fotos.length || kiFotos.length ? `<div class="fotos">
        ${fotos.map((e) => `<button type="button" class="thumb gross" data-akte="${esc(e.id)}" style="background-image:url('${esc(e.url)}')" aria-label="Foto anzeigen"></button>`).join('')}
        ${kiFotos.map((f, i) => `<button type="button" class="thumb gross" data-ki="${i}" style="background-image:url('${esc(f.url)}')" aria-label="Foto anzeigen"></button>`).join('')}
      </div>` : ''}
      ${doks.length ? `<div class="karte" style="margin-top:10px">${doks.map((e) => `
        <button type="button" class="zeile" data-akte="${esc(e.id)}">
          <span class="zeile-main"><span class="zeile-titel">${e.mime === 'application/pdf' ? '📄' : '📎'} ${esc(e.name || 'Dokument')}</span><span class="zeile-sub">${esc(formatDatum(e.erstelltAm))} · ${esc(dateiGroesse(e.groesse))}${projekt(e)}</span></span>
          <span class="pfeil">›</span>
        </button>`).join('')}</div>` : ''}
      ${notizen.length ? `<div class="karte" style="margin-top:10px">${notizen.map((e) => `
        <button type="button" class="zeile notiz" data-akte="${esc(e.id)}">
          <span class="zeile-main"><span class="zeile-sub">✎ ${esc(formatDatum(e.erstelltAm))}${projekt(e)}</span><span class="notiz-text">${esc(e.text)}</span></span>
        </button>`).join('')}</div>` : ''}
      ${anzahl ? '' : `<p class="mute klein">${esc(leer)}</p>`}
      <div class="chip-reihe" style="margin-top:12px">
        <label class="chip">📷 Fotos<input type="file" accept="image/*" multiple hidden data-upload></label>
        <label class="chip">📎 PDF/Datei<input type="file" accept="application/pdf,image/*" multiple hidden data-upload></label>
        <button type="button" class="chip" data-notiz>✎ Notiz</button>
      </div>
    </section>`;
}

function bindeAkte(eintraege, kontext, kiFotos = [], projektNamen = null) {
  const nachId = new Map(eintraege.map((e) => [e.id, e]));
  view.querySelectorAll('.akte [data-akte]').forEach((el) => el.addEventListener('click', () => zeigeEintrag(nachId.get(el.dataset.akte), projektNamen)));
  view.querySelectorAll('.akte [data-ki]').forEach((el) => el.addEventListener('click', () => {
    const f = kiFotos[Number(el.dataset.ki)];
    const s = sheet(`<img src="${esc(f.url)}" alt="Foto" class="akte-bild">
      <p class="mute klein">Foto aus der Auftragsbeschreibung${f.projektId && projektNamen?.has(f.projektId) ? ` · ${esc(projektNamen.get(f.projektId))}` : ''}</p>
      ${f.projektId ? `<a class="btn sekundaer block" href="#/p/${encodeURIComponent(f.projektId)}">Zum Projekt</a>` : ''}`);
    s.querySelector('a')?.addEventListener('click', () => schliesseSheet());
  }));
  view.querySelectorAll('.akte [data-upload]').forEach((input) => input.addEventListener('change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (await ladeDateienHoch(files, kontext)) route();
  }));
  view.querySelector('.akte [data-notiz]')?.addEventListener('click', () => notizSheet(null, kontext));
}

async function ladeDateienHoch(files, kontext) {
  let ok = 0;
  // Ein einzelnes Foto: gleich markieren lassen (optional)
  let markiert = null;
  if (files.length === 1 && (files[0].type || '').startsWith('image/')) {
    markiert = await markierenNachAufnahme(files[0]);
    if (!markiert) return false;
  }
  const chips = view.querySelectorAll('.akte .chip');
  chips.forEach((c) => c.classList.add('beschaeftigt'));
  try {
    for (const [i, f] of files.entries()) {
      toast(files.length > 1 ? `Wird gespeichert … ${i + 1} von ${files.length}` : 'Wird gespeichert …');
      try {
        const istBild = (f.type || '').startsWith('image/');
        if (!istBild && f.type !== 'application/pdf') throw new Error('Nur Fotos und PDF-Dateien möglich.');
        let blob = f;
        let mime = f.type;
        let name = f.name || (istBild ? 'foto.jpg' : 'dokument.pdf');
        if (istBild) {
          blob = await bildAlsBlob(f, dateien.inline ? { maxSeite: 1024, qualitaet: 0.6 } : { maxSeite: 2000, qualitaet: 0.82 });
          if (blob.size > dateien.maxBytes) blob = await bildAlsBlob(f, { maxSeite: 720, qualitaet: 0.5 });
          mime = 'image/jpeg';
          name = `${name.replace(/\.[^.]+$/, '') || 'foto'}.jpg`;
        }
        const id = uid();
        const { pfad, url } = await dateien.hochladen(id, name, blob, mime);
        const eintrag = akteEintrag({ id, art: istBild ? 'foto' : 'dokument', ...kontext, name, mime, groesse: blob.size, pfad, url });
        try { await store.put('akte', eintrag); } catch (err) { await dateien.loeschen(pfad).catch(() => {}); throw err; }
        if (markiert && markiert !== 'ohne') await speichereMarkierung(eintrag, markiert).catch((err) => toast(`Markierung: ${err.message}`, 'fehler'));
        ok++;
      } catch (err) {
        console.error(err);
        toast(`${f.name || 'Datei'}: ${err.message || 'Speichern fehlgeschlagen.'}`, 'fehler');
      }
    }
  } finally {
    chips.forEach((c) => c.classList.remove('beschaeftigt'));
  }
  if (ok) toast(ok === 1 ? 'Gespeichert' : `${ok} Dateien gespeichert`, 'ok');
  return ok > 0;
}

function zeigeEintrag(e, projektNamen = null) {
  if (!e) return;
  if (e.art === 'notiz') { notizSheet(e); return; }
  const info = `${esc(formatDatum(e.erstelltAm))} · ${esc(dateiGroesse(e.groesse))}${e.projektId && projektNamen?.has(e.projektId) ? ` · ${esc(projektNamen.get(e.projektId))}` : ''}`;
  const s = sheet(`
    ${e.art === 'foto' ? `<img src="${esc(e.url)}" alt="Foto" class="akte-bild">` : `<h3>📄 ${esc(e.name || 'Dokument')}</h3>`}
    <p class="mute klein">${info}${e.markierung ? ' · ✏️ markiert' : ''}</p>
    <div class="stack">
      ${e.art === 'foto' ? `<button type="button" class="btn block" data-markieren>✏️ ${e.markierung ? 'Markierung bearbeiten' : 'Markieren (Pfeil, Kreis, Text …)'}</button>` : ''}
      <button type="button" class="btn ${e.art === 'foto' ? 'sekundaer' : ''} block" data-oeffnen>${e.art === 'foto' ? 'In voller Größe öffnen' : 'Öffnen'}</button>
      ${e.original ? '<button type="button" class="btn sekundaer block" data-unmarkiert>Markierung entfernen (Original)</button>' : ''}
      ${e.projektId && projektNamen ? `<a class="btn sekundaer block" href="#/p/${encodeURIComponent(e.projektId)}">Zum Projekt</a>` : ''}
      <button type="button" class="btn gefahr block" data-loeschen>Löschen</button>
    </div>`);
  s.querySelector('[data-oeffnen]').addEventListener('click', () => oeffneDatei(e.url));
  s.querySelector('[data-markieren]')?.addEventListener('click', async () => {
    schliesseSheet();
    try { const neu = await markiereEintrag(e); if (neu) { toast('Markiertes Foto gespeichert', 'ok'); route(); } } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('[data-unmarkiert]')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Markierungen entfernen und wieder das Original-Foto zeigen?', { ja: 'Entfernen' }))) return;
    try { await entferneMarkierung(e); toast('Original wiederhergestellt', 'ok'); route(); } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('a')?.addEventListener('click', () => schliesseSheet());
  s.querySelector('[data-loeschen]').addEventListener('click', async () => {
    if (!(await bestaetigen(`${e.art === 'foto' ? 'Foto' : 'Dokument'} endgültig löschen?`, { ja: 'Löschen' }))) return;
    try { await loescheEintrag(e); toast('Gelöscht', 'ok'); route(); } catch (err) { toast(err.message, 'fehler'); }
  });
}

function notizSheet(e, kontext = {}) {
  const s = sheet(`
    <h3>${e ? 'Notiz' : 'Neue Notiz'}</h3>
    ${e ? `<p class="mute klein" style="margin-top:-8px">vom ${esc(formatDatum(e.erstelltAm))}</p>` : ''}
    <form id="nf">
      <label class="feld"><span>Text</span><textarea name="text" rows="6" placeholder="z. B. Absprache mit dem Kunden, Zugang, Besonderheiten">${esc(e?.text)}</textarea></label>
      <button class="btn block" type="submit">Speichern</button>
    </form>
    ${e ? '<button type="button" class="btn gefahr block" id="del" style="margin-top:10px">Notiz löschen</button>' : ''}`);
  s.querySelector('#nf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const text = formularDaten(ev.target).text;
      const neu = e ? { ...e, ...akteEintrag({ ...e, text, jetzt: e.erstelltAm }) } : akteEintrag({ id: uid(), art: 'notiz', ...kontext, text });
      await store.put('akte', neu);
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#del')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Notiz löschen?', { ja: 'Löschen' }))) return;
    await loescheEintrag(e);
    route();
  });
}

async function loescheEintrag(e) {
  await dateien.loeschen(e.pfad);
  if (e.original?.pfad && e.original.pfad !== e.pfad) await dateien.loeschen(e.original.pfad).catch(() => {});
  await store.remove('akte', e.id);
}

// ---------------------------------------------------------------------------
// Fotos markieren (Original bleibt erhalten, Markierung bleibt bearbeitbar)
// ---------------------------------------------------------------------------
const markierGroesse = () => (dateien.inline ? { maxSeite: 1024, qualitaet: 0.6 } : { maxSeite: 2000, qualitaet: 0.85 });

/** Direkt nach der Aufnahme fragen: markieren oder so speichern. Liefert {blob, markierung}, 'ohne' oder null (abgebrochen). */
async function markierenNachAufnahme(datei, { ohne = 'Ohne Markierung speichern', fertig = 'Speichern' } = {}) {
  try {
    return await markiereFoto(datei, { titel: 'Foto markieren (optional)', ohne, fertig, ...markierGroesse() });
  } catch (err) {
    console.warn('Markieren nicht möglich:', err.message);
    return 'ohne';
  }
}

/** Akte-Foto markieren: Editor mit Original und vorhandenen Formen, Ergebnis speichern. */
async function markiereEintrag(e) {
  let erg;
  try {
    erg = await markiereFoto(e.original?.url || e.url, { markierung: e.markierung, fertig: 'Speichern', ...markierGroesse() });
  } catch (err) {
    // Speicher gibt das Foto nicht frei: mit der gespeicherten Vorschau arbeiten
    const vorschau = e.original ? e.original.vorschau : e.vorschau;
    if (!vorschau) throw err;
    erg = await markiereFoto(vorschau, { markierung: e.markierung, fertig: 'Speichern', ...markierGroesse() });
  }
  if (!erg || erg === 'ohne') return null;
  return speichereMarkierung(e, erg);
}

async function speichereMarkierung(e, { blob, markierung }) {
  toast('Markiertes Foto wird gespeichert …');
  const original = e.original || { pfad: e.pfad || '', url: e.url, groesse: e.groesse || 0, ...(e.vorschau ? { vorschau: e.vorschau } : {}) };
  const { pfad, url } = await dateien.hochladen(e.id, `markiert-${Date.now().toString(36)}.jpg`, blob, 'image/jpeg');
  const vorschau = e.vorschau ? await bildAlsDataUrl(blob, { maxSeite: 900, qualitaet: 0.6 }) : null;
  const neu = { ...e, url, pfad, groesse: blob.size, mime: 'image/jpeg', original, markierung, markiertAm: new Date().toISOString(), ...(vorschau ? { vorschau } : {}) };
  try { await store.put('akte', neu); } catch (err) { await dateien.loeschen(pfad).catch(() => {}); throw err; }
  if (e.original && e.pfad && e.pfad !== original.pfad) await dateien.loeschen(e.pfad).catch(() => {});
  return neu;
}

async function entferneMarkierung(e) {
  const o = e.original;
  if (!o) return e;
  const { original, markierung, markiertAm, ...rest } = e;
  const neu = { ...rest, url: o.url, pfad: o.pfad, groesse: o.groesse, ...(o.vorschau ? { vorschau: o.vorschau } : {}) };
  await store.put('akte', neu);
  if (e.pfad && e.pfad !== o.pfad) await dateien.loeschen(e.pfad).catch(() => {});
  return neu;
}

// ---------------------------------------------------------------------------
// Eigene Preisliste
// ---------------------------------------------------------------------------
async function renderPreise() {
  const preise = (await store.list('preise')).sort((a, b) => (a.bezeichnung || '').localeCompare(b.bezeichnung || '', 'de'));
  view.innerHTML = `
    ${kopf({ zurueck: '#/profil', rechts: '<button type="button" class="rund primaer" id="neu" aria-label="Neuer Preis">＋</button>' })}
    <h1 class="h1">Eigene Preise</h1>
    <p class="mute" style="margin-top:-12px">Materialien und Pauschalen mit deinen Preisen. Die KI übernimmt sie bevorzugt, bevor sie im Internet sucht.</p>
    <div class="karte">${preise.map((pr) => `
      <button type="button" class="zeile" data-id="${esc(pr.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(pr.bezeichnung)}</span><span class="zeile-sub">${esc(pr.einheit || '')}</span></span>
        <span class="betrag">${esc(formatEuro(pr.preis))}</span>
      </button>`).join('') || '<p class="mute" style="padding:14px 0">Noch keine eigenen Preise.</p>'}</div>
    ${PREISLISTE_KNOPF}`;
  bindePreisliste(view, 'preise');
  const oeffne = (pr) => {
    const s = sheet(`
      <h3>${pr ? 'Preis bearbeiten' : 'Neuer Preis'}</h3>
      <form id="f">
        <label class="feld"><span>Bezeichnung</span><input name="bezeichnung" value="${esc(pr?.bezeichnung)}" required placeholder="z. B. Feinsteinzeug 60×60 grau"></label>
        <div class="reihe">
          <label class="feld"><span>Einheit</span><input name="einheit" value="${esc(pr?.einheit || 'Stk.')}"></label>
          <label class="feld"><span>Preis netto (€)</span><input name="preis" type="number" step="any" min="0" inputmode="decimal" value="${esc(pr?.preis ?? '')}" required></label>
        </div>
        <button class="btn block" type="submit">Speichern</button>
        ${pr ? '<button type="button" class="btn gefahr block" id="del" style="margin-top:10px">Löschen</button>' : ''}
      </form>`);
    s.querySelector('#f').addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = formularDaten(e.target);
      await store.put('preise', { ...(pr || {}), ...d, id: pr?.id || uid(), preis: Number(d.preis) || 0 });
      route();
    });
    s.querySelector('#del')?.addEventListener('click', async () => { await store.remove('preise', pr.id); route(); });
  };
  view.querySelector('#neu').addEventListener('click', () => oeffne(null));
  view.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => oeffne(preise.find((x) => x.id === b.dataset.id))));
}

// ---------------------------------------------------------------------------
// KI liest Lieferanten-Preislisten (PDF, Foto, Excel, CSV)
// ---------------------------------------------------------------------------
const PREISLISTE_KNOPF = `<label class="btn sekundaer block" style="margin-top:14px">📄 Preisliste mit KI einlesen (PDF, Foto, Excel)<input type="file" id="pl-datei" hidden accept="application/pdf,.pdf,image/*,.xlsx,.csv,.txt,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
    <p class="mute klein">Preisliste oder Angebot eines Lieferanten hochladen oder abfotografieren: Die KI liest Artikel und Einkaufspreise aus, du prüfst und übernimmst sie in deine eigenen Preise oder als Großhändler-Katalog.</p>`;

function bindePreisliste(host, ziel) {
  host.querySelector('#pl-datei')?.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) preislisteMitKi(f, ziel);
  });
}

/** Datei → { datei } (Foto/PDF als data:-URL) oder { text } (Excel/CSV), plus Hinweis, ob gekürzt. */
async function preislisteDatei(file) {
  const name = String(file.name || '').toLowerCase();
  if (/\.xlsx$/.test(name) || file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
    return textFuerKi(await xlsxText(new Uint8Array(await file.arrayBuffer())));
  }
  if (/\.xls$/.test(name)) throw new Error('Alte Excel-Dateien (.xls) bitte in Excel als .xlsx oder CSV speichern.');
  if (/\.(csv|txt)$/.test(name) || /^text\//.test(file.type)) return textFuerKi(dekodiere(new Uint8Array(await file.arrayBuffer())).replace(/;/g, ' | '));
  if (file.type === 'application/pdf' || /\.pdf$/.test(name)) {
    if (file.size > MAX_BELEG_BYTES) throw new Error('PDF zu groß für die KI (max. 3,5 MB) – bitte nur die benötigten Seiten speichern oder die Preisliste als Excel/CSV anfordern.');
    const url = await new Promise((ok, fehler) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => fehler(new Error('Datei konnte nicht gelesen werden.')); r.readAsDataURL(file); });
    return { datei: String(url).replace(/^data:[^;]*;/, 'data:application/pdf;') };
  }
  if (!/^image\//.test(file.type)) throw new Error('Bitte eine PDF-, Excel- (.xlsx), CSV-Datei oder ein Foto wählen.');
  let datei = await bildAlsDataUrl(file, { maxSeite: 2400, qualitaet: 0.85 });
  if (datei.length > MAX_BELEG_BYTES) datei = await bildAlsDataUrl(file, { maxSeite: 1800, qualitaet: 0.75 });
  return { datei };
}

async function preislisteMitKi(file, ziel = 'preise') {
  let eingabe;
  try { eingabe = await preislisteDatei(file); } catch (err) { toast(err.message, 'fehler'); return; }
  const warte = sheet(`<div class="laden" style="padding:10px 0"><div class="spinner"></div><h3>Preisliste wird gelesen …</h3><p class="mute">Die KI liest Artikelnummern, Bezeichnungen, Einheiten und Preise aus. Bei langen Listen kann das 1–2 Minuten dauern.</p></div>`);
  let r;
  try { r = await ki.preisliste(eingabe); } catch (err) {
    if (warte.isConnected) { schliesseSheet(); toast(`KI konnte die Preisliste nicht lesen: ${err.message}`, 'fehler'); }
    return;
  }
  if (!warte.isConnected) return;
  preislistePruefen(r, { ziel, gekuerzt: !!eingabe.gekuerzt, dateiname: file.name || '' });
}

async function preislistePruefen(r, { ziel, gekuerzt, dateiname }) {
  const lieferanten = await store.list('lieferanten').catch(() => []);
  const aufschlag = Number(betrieb.materialaufschlag) || 0;
  const zahl = (n) => String(n).replace('.', ',');
  const s = sheet(`<h3>Preisliste prüfen</h3>
    <p class="hinweis-band klein">Von der KI ausgelesen: <b>${r.artikel.length} Artikel</b>${dateiname ? ` aus „${esc(dateiname)}“` : ''}. Bitte Bezeichnungen und Preise kurz prüfen; Preise sind je 1 Einheit, netto.</p>
    ${r.hinweis ? `<p class="mute klein">KI-Hinweis: ${esc(r.hinweis)}</p>` : ''}
    ${gekuerzt ? '<p class="fehler klein">Die Datei war sehr lang; gelesen wurde nur der Anfang. Den Rest bitte in einer zweiten Datei einlesen.</p>' : ''}
    <form id="plf">
      <label class="feld"><span>Lieferant</span><input name="lieferant" value="${esc(r.lieferant)}" list="pl-lief" maxlength="80" placeholder="z. B. Elektrogroßhandel Muster"></label>
      <datalist id="pl-lief">${lieferanten.filter((l) => !l._geloescht).map((l) => `<option value="${esc(l.name)}">`).join('')}</datalist>
      <div class="label">Übernehmen in</div>
      <label class="check"><input type="radio" name="ziel" value="preise" ${ziel === 'preise' ? 'checked' : ''}> <span><b>Eigene Preise</b> – Verkaufspreis = EK + Aufschlag; die KI nimmt diese Preise bei Kalkulationen zuerst</span></label>
      <label class="feld" id="pl-aufschlag-feld"><span>Aufschlag auf den EK (%)</span><input name="aufschlag" inputmode="decimal" value="${esc(zahl(aufschlag))}"></label>
      <label class="check"><input type="radio" name="ziel" value="katalog" ${ziel === 'katalog' ? 'checked' : ''}> <span><b>Großhandel-Katalog</b> des Lieferanten (EK; Aufschlag und Rabatte wie beim Datanorm-Katalog). Vorhandene Artikel mit gleicher Nummer werden aktualisiert.</span></label>
      <div class="reihe" style="margin:12px 0 6px"><label class="check"><input type="checkbox" id="pl-alle" checked> <span>alle</span></label><span class="mute klein" id="pl-zahl"></span></div>
      <div class="karte pl-liste">${r.artikel.map((a, i) => `<div class="pl-zeile" data-i="${i}">
        <input type="checkbox" name="an" checked aria-label="übernehmen">
        <div class="pl-mitte"><input class="eingabe" name="text" value="${esc(a.text)}" maxlength="200" aria-label="Bezeichnung"><span class="mute klein">${a.nr ? `Art.-Nr. ${esc(a.nr)} · ` : ''}${esc(a.einheit)}${a.art === 'liste' ? ' · Listenpreis' : ''}</span></div>
        <input class="eingabe pl-preis" name="preis" inputmode="decimal" value="${esc(zahl(a.preis))}" aria-label="Preis netto je ${esc(a.einheit)}">
      </div>`).join('')}</div>
      <button class="btn block" type="submit" id="pl-ok" style="margin-top:12px">Übernehmen</button>
    </form>`);
  const f = s.querySelector('#plf');
  const zeilen = [...s.querySelectorAll('.pl-zeile')];
  const gewaehlt = () => zeilen.filter((z) => z.querySelector('[name=an]').checked);
  const zeige = () => {
    const n = gewaehlt().length;
    const zielWert = f.querySelector('[name=ziel]:checked')?.value;
    s.querySelector('#pl-aufschlag-feld').hidden = zielWert !== 'preise';
    s.querySelector('#pl-zahl').textContent = `${n} von ${zeilen.length} ausgewählt`;
    s.querySelector('#pl-ok').textContent = `${n} ${n === 1 ? 'Artikel' : 'Artikel'} übernehmen`;
    s.querySelector('#pl-ok').disabled = !n;
  };
  s.querySelector('#pl-alle').addEventListener('change', (e) => { zeilen.forEach((z) => { z.querySelector('[name=an]').checked = e.target.checked; }); zeige(); });
  f.addEventListener('change', zeige);
  zeige();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = s.querySelector('#pl-ok');
    try {
      const artikel = gewaehlt().map((z) => {
        const a = r.artikel[Number(z.dataset.i)];
        const preis = Number(String(z.querySelector('[name=preis]').value).trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
        const text = z.querySelector('[name=text]').value.trim();
        if (!text) throw new Error('Bitte bei jedem gewählten Artikel eine Bezeichnung angeben.');
        if (!(preis > 0)) throw new Error(`Preis bei „${text}“ prüfen.`);
        return { ...a, text, preis };
      });
      const lieferant = f.lieferant.value.trim();
      btn.disabled = true;
      if (f.ziel.value === 'preise') {
        const auf = Number(String(f.aufschlag.value).replace(',', '.'));
        if (!Number.isFinite(auf) || auf < 0 || auf > 1000) throw new Error('Aufschlag bitte als Prozent zwischen 0 und 1000.');
        const { eintraege, neu, geaendert } = inEigenePreise(await store.list('preise'), artikel, { aufschlag: auf, lieferant, neueId: uid });
        for (let i = 0; i < eintraege.length; i++) { btn.textContent = `Speichere … ${i + 1}/${eintraege.length}`; await store.put('preise', eintraege[i]); }
        toast(`Eigene Preise: ${neu} neu, ${geaendert} aktualisiert`, 'ok');
        schliesseSheet();
        if (plattform.pfad().startsWith('#/preise')) route(); else geheZu('#/preise');
      } else {
        if (!lieferant) throw new Error('Bitte den Lieferanten angeben – der Katalog wird unter diesem Namen gespeichert.');
        const alt = lieferanten.find((l) => !l._geloescht && l.name.toLowerCase() === lieferant.toLowerCase());
        const id = alt?.id || uid();
        const altePakete = alt ? (await store.list('katalog')).filter((p) => p.lieferantId === id) : [];
        const { artikel: alle, neu, geaendert } = inKatalog(altePakete, artikel);
        const pakete = katalogPakete(id, alle);
        const l = { ...lieferantDatensatz({ id, name: lieferant, gelesen: { kopf: { datum: r.stand }, rabatte: {} }, alt: alt || {}, anzahl: alle.length, pakete: pakete.length }), format: alt?.format || 'Preisliste (KI)' };
        await store.put('lieferanten', { ...l, _geloescht: !alt });
        for (let i = 0; i < pakete.length; i++) { btn.textContent = `Speichere … ${Math.round(((i + 1) / pakete.length) * 100)} %`; await store.put('katalog', pakete[i]); }
        for (let i = pakete.length; i < (alt?.pakete || 0); i++) await store.remove('katalog', `${id}-${String(i).padStart(4, '0')}`);
        await store.put('lieferanten', l);
        katalogNeu();
        toast(`Katalog ${lieferant}: ${neu} neu, ${geaendert} aktualisiert`, 'ok');
        schliesseSheet();
        if (plattform.pfad().startsWith('#/grosshandel')) route(); else geheZu('#/grosshandel');
      }
    } catch (err) {
      btn.disabled = false;
      zeige();
      toast(err.message || String(err), 'fehler');
    }
  });
}

// ---------------------------------------------------------------------------
// Sicherheit: Zwei-Faktor-Anmeldung (TOTP, Authenticator-App)
// ---------------------------------------------------------------------------
function qrSvgCode(text, label) {
  const { groesse, dunkel } = qrMatrix(text);
  const rand = 4;
  let pfad = '';
  for (let r = 0; r < groesse; r++) for (let c = 0; c < groesse; c++) if (dunkel(r, c)) pfad += `M${c + rand} ${r + rand}h1v1h-1z`;
  const g = groesse + 2 * rand;
  return `<svg class="tf-qr" viewBox="0 0 ${g} ${g}" role="img" aria-label="${esc(label)}" shape-rendering="crispEdges"><rect width="${g}" height="${g}" fill="#fff"/><path d="${pfad}" fill="#000"/></svg>`;
}

/** Aktion, die Firebase nur mit frischer Anmeldung erlaubt: bei Bedarf Passwort abfragen, dann wiederholen. */
async function mitFrischerAnmeldung(aktion) {
  try { return await aktion(); } catch (err) {
    if (err.code !== 'neu-anmelden') throw err;
    await new Promise((ok, abbruch) => {
      const s = sheet(`<h3>Passwort bestätigen</h3>
        <p class="mute">Für diese Änderung verlangt die Anmeldung zur Sicherheit noch einmal dein Passwort.</p>
        <form id="reauth"><label class="feld"><span>Passwort</span><input name="passwort" type="password" autocomplete="current-password" required></label>
        <button class="btn block" type="submit">Bestätigen</button></form>`);
      let fertig = false;
      // Sheet ohne Bestätigen geschlossen (Hintergrund, Esc) → abbrechen
      const wache = setInterval(() => { if (!s.isConnected) { clearInterval(wache); if (!fertig) abbruch(Object.assign(new Error('Abgebrochen'), { code: 'abgebrochen' })); } }, 300);
      s.querySelector('#reauth').addEventListener('submit', async (e) => {
        e.preventDefault();
        try { await auth.zweiFaktor.erneutAnmelden(e.target.passwort.value); fertig = true; schliesseSheet(); ok(); } catch (er) { toast(er.message, 'fehler'); }
      });
    });
    return aktion();
  }
}

async function renderSicherheit() {
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}<h1 class="h1">Sicherheit</h1><p class="mute">Lade …</p>`;
  let st;
  try { st = await auth.zweiFaktor.status(); } catch (err) { view.querySelector('.mute').textContent = err.message; return; }
  if (st.demo) {
    view.innerHTML = `${kopf({ zurueck: '#/profil' })}<h1 class="h1">Sicherheit</h1><p class="hinweis-band">Im Demo-Modus gibt es keine Anmeldung und damit keine Zwei-Faktor-Anmeldung.</p>`;
    return;
  }
  const f = st.faktor;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Sicherheit</h1>
    <p class="mute" style="margin-top:-12px">Angemeldet als ${esc(st.email)}</p>
    ${!st.verifiziert ? `<div class="karte" style="padding:16px;margin-bottom:16px">
      <h2 class="h2" style="margin-top:0">E-Mail-Adresse bestätigen</h2>
      <p class="mute">Vor der Zwei-Faktor-Anmeldung muss deine E-Mail-Adresse bestätigt sein. Du bekommst dazu eine E-Mail mit einem Link.</p>
      <div class="stack"><button type="button" class="btn block" id="tf-mail">Bestätigungs-E-Mail senden</button>
      <button type="button" class="btn sekundaer block" id="tf-neu">Ich habe bestätigt – aktualisieren</button></div>
    </div>` : ''}
    <div class="karte" style="padding:16px">
      <h2 class="h2" style="margin-top:0">🔐 Zwei-Faktor-Anmeldung</h2>
      <p class="mute">Zusätzlich zum Passwort fragt ${esc(CONFIG.appName)} bei der Anmeldung nach einem Code aus einer Authenticator-App (z. B. Google Authenticator, Microsoft Authenticator, 1Password). Wer nur dein Passwort kennt, kommt dann nicht an Kunden, Angebote und Rechnungen.</p>
      ${f ? `<p><span class="marke ok">✓ aktiv</span> ${esc(f.name)}${f.seit ? ` · seit ${esc(formatDatum(String(new Date(f.seit).toISOString()).slice(0, 10)))}` : ''}</p>
        <button type="button" class="btn gefahr block" id="tf-aus">Ausschalten</button>`
      : `<p><span class="marke grau">nicht aktiv</span></p>
        <button type="button" class="btn block" id="tf-an" ${st.verifiziert ? '' : 'disabled'}>Einrichten</button>`}
      <p class="mute klein" style="margin-top:12px">Gilt für dein Konto, also auch für andere Programme mit derselben Anmeldung (z. B. Werkora). Jeder im Team richtet sie für sein eigenes Konto ein.</p>
    </div>`;
  view.querySelector('#tf-mail')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { await auth.zweiFaktor.sendeBestaetigung(); toast('E-Mail gesendet – bitte den Link darin öffnen und dann „aktualisieren“ tippen.', 'ok'); } catch (err) { toast(err.message, 'fehler'); }
    e.target.disabled = false;
  });
  view.querySelector('#tf-neu')?.addEventListener('click', async () => {
    try { await auth.zweiFaktor.aktualisiere(); } catch (err) { toast(err.message, 'fehler'); return; }
    const neu = await auth.zweiFaktor.status();
    toast(neu.verifiziert ? 'E-Mail-Adresse ist bestätigt.' : 'Noch nicht bestätigt – bitte zuerst den Link in der E-Mail öffnen.', neu.verifiziert ? 'ok' : 'fehler');
    route();
  });
  view.querySelector('#tf-aus')?.addEventListener('click', async () => {
    if (!await bestaetigen('Zwei-Faktor-Anmeldung ausschalten? Dein Konto ist dann nur noch durch das Passwort geschützt.', { ja: 'Ausschalten', gefahr: true })) return;
    try { await mitFrischerAnmeldung(() => auth.zweiFaktor.deaktiviere(f.uid)); toast('Zwei-Faktor-Anmeldung ausgeschaltet', 'ok'); route(); } catch (err) { if (err.code !== 'abgebrochen') toast(err.message, 'fehler'); }
  });
  view.querySelector('#tf-an')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    let g;
    try { g = await mitFrischerAnmeldung(() => auth.zweiFaktor.starte(CONFIG.appName)); } catch (err) {
      e.target.disabled = false;
      if (err.code !== 'abgebrochen') toast(`Einrichtung nicht möglich: ${err.message}`, 'fehler');
      return;
    }
    e.target.disabled = false;
    const s = sheet(`<h3>Zwei-Faktor-Anmeldung einrichten</h3>
      <ol class="tf-schritte">
        <li>Authenticator-App öffnen (z. B. Google Authenticator) und „Konto hinzufügen“ bzw. ＋ tippen.</li>
        <li>Diesen QR-Code scannen. Auf dem Handy, mit dem du gerade arbeitest: den Schlüssel kopieren oder abtippen.</li>
        <li>Den 6-stelligen Code aus der App hier eingeben.</li>
      </ol>
      <div class="tf-qr-box">${qrSvgCode(g.uri, 'QR-Code für die Authenticator-App')}</div>
      <p class="mute klein" style="text-align:center">Schlüssel: <code id="tf-schluessel" style="user-select:all">${esc(schluesselGruppen(g.schluessel))}</code> <button type="button" class="link-knopf" id="tf-kopie">kopieren</button></p>
      <form id="tf-form"><label class="feld"><span>Code aus der App</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></label>
      <button class="btn block" type="submit">Einschalten</button></form>`);
    s.querySelector('#tf-kopie').addEventListener('click', async () => { try { await navigator.clipboard.writeText(g.schluessel); toast('Schlüssel kopiert', 'ok'); } catch { toast('Bitte den Schlüssel markieren und kopieren.'); } });
    s.querySelector('#tf-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const btn = ev.target.querySelector('button[type=submit]');
      btn.disabled = true;
      try {
        await mitFrischerAnmeldung(() => auth.zweiFaktor.bestaetige(ev.target.code.value));
        toast('Zwei-Faktor-Anmeldung ist eingeschaltet', 'ok');
        schliesseSheet();
        route();
      } catch (err) { btn.disabled = false; if (err.code !== 'abgebrochen') toast(err.message, 'fehler'); }
    });
  });
}

// ---------------------------------------------------------------------------
// Profil + Firmendaten
// ---------------------------------------------------------------------------
async function renderProfil() {
  const name = betrieb.inhaber || betrieb.firmenname || nutzer.email;
  const initialen = String(name).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((t) => t[0].toUpperCase()).join('');
  view.innerHTML = `
    <h1 class="h1">Menü</h1>
    <div class="profil-kopf">
      ${betrieb.logoDataUrl ? `<img class="avatar" src="${esc(betrieb.logoDataUrl)}" alt="Logo">` : `<div class="avatar">${esc(initialen || '?')}</div>`}
      <div><strong>${esc(betrieb.firmenname || 'Mein Betrieb')}</strong><span class="mute">${esc(nutzer.demo ? 'Demo-Modus' : nutzer.email || nutzer.anzeige || '')}</span></div>
    </div>
    <div class="label">KI-Kalkulationen</div>
    <div class="kontingent" id="kontingent" style="margin-bottom:22px"><span class="mute">Lade Kontingent …</span></div>
    ${menue().map((g) => `
    <button type="button" class="label menue-gruppe" data-gruppe="${esc(g.titel)}" aria-expanded="true">${esc(g.titel)}<span class="gruppe-pfeil" aria-hidden="true">▾</span></button>
    <div class="karte menue-karte" data-in-gruppe="${esc(g.titel)}" style="margin-bottom:22px">
      ${g.eintraege.map((e) => `<a class="zeile" href="#/${e.route}"><span class="menue-icon" aria-hidden="true">${e.icon}</span><span class="zeile-main"><span class="zeile-titel">${esc(e.titel)}</span><span class="zeile-sub">${esc(e.sub)}</span></span>${e.route === 'postfach' ? ZAEHLER : ''}<span class="pfeil">›</span></a>`).join('')}
    </div>`).join('')}
    ${gemeinsam() ? '<p class="hinweis-band" style="margin:0 0 18px">👥 Gemeinsamer Datenbestand: Alle Admin- und Büro-Konten sehen und bearbeiten dieselben Projekte, Kunden und Belege. Rechnungsnummern werden fortlaufend für alle vergeben.</p>' : ''}
    <div class="label">Konto</div>
    <div class="karte">
      <button type="button" class="zeile" id="export"><span class="zeile-main"><span class="zeile-titel">Alle Daten exportieren</span><span class="zeile-sub">Als JSON-Datei (DSGVO-Auskunft, Sicherung, Umzug${werkoraTeam() ? ' – mit Mitarbeitern, Terminen und Zeiten aus Werkora' : ''})</span></span></button>
      ${mitarbeiterModus ? '' : '<label class="zeile" id="import-zeile"><span class="zeile-main"><span class="zeile-titel">Daten aus Sicherung übernehmen</span><span class="zeile-sub">Export-Datei einlesen, z. B. beim Umzug in eine eigene Installation</span></span><input type="file" id="import" accept="application/json,.json" hidden></label>'}
      ${nutzer.demo || nutzer.ohneLogin ? '' : '<button type="button" class="zeile" id="push-einstellungen"><span class="zeile-main"><span class="zeile-titel">🔔 Benachrichtigungen aufs Handy</span><span class="zeile-sub">Meldungen von der Baustelle, Kunde hat reagiert, neue Anfragen</span></span><span class="pfeil">›</span></button>'}
      ${nutzer.demo || nutzer.ohneLogin ? '' : '<button type="button" class="zeile" id="logout"><span class="zeile-main"><span class="zeile-titel">Abmelden</span></span></button>'}
      ${gemeinsam() ? '' : `<button type="button" class="zeile" id="loeschen"><span class="zeile-main"><span class="zeile-titel rot">${nutzer.demo ? 'Demo-Daten löschen' : nurDatenLoeschen() ? 'Alle Daten löschen' : 'Konto und alle Daten löschen'}</span></span></button>`}
    </div>
    <p class="mute klein" style="text-align:center;margin-top:22px">
      ${esc(CONFIG.appName)}
      ${CONFIG.impressumUrl ? ` · <a href="${esc(CONFIG.impressumUrl)}" target="_blank" rel="noopener">Impressum</a>` : ''}
      ${CONFIG.datenschutzUrl ? ` · <a href="${esc(CONFIG.datenschutzUrl)}" target="_blank" rel="noopener">Datenschutz</a>` : ''}
      ${CONFIG.supportEmail ? ` · <a href="mailto:${esc(CONFIG.supportEmail)}">Support</a>` : ''}
    </p>`;

  ki.kontingent().then((k) => {
    const el = view.querySelector('#kontingent');
    if (!el) return;
    el.innerHTML = k.titel
      ? `<b>${esc(k.titel)}</b><span>${esc(k.hinweis || '')}</span>`
      : k.unbegrenzt
      ? `<b>Unbegrenzt</b><span>Kalkulationen in deinem Paket</span>${k.abo?.verfuegbar && k.abo.kunde ? '<button type="button" class="btn sekundaer klein" id="abo-portal" style="margin-top:10px">Abo verwalten</button>' : ''}`
      : `<b>${esc(Math.max(0, k.limit - k.genutzt))} von ${esc(k.limit)}</b><span>Kalkulationen diesen Monat übrig</span>
         <div class="balken"><div style="width:${Math.min(100, Math.round((k.genutzt / k.limit) * 100))}%"></div></div>
         ${k.abo?.verfuegbar ? '<button type="button" class="btn klein" id="abo-checkout" style="margin-top:10px">Pro freischalten – unbegrenzt kalkulieren</button>' : ''}`;
    bindeAboKnoepfe(el);
  }).catch((err) => {
    const el = view.querySelector('#kontingent');
    if (el) el.innerHTML = `<span class="mute">${esc(err.message)}</span>`;
  });

  zeigeGruppen();
  view.querySelectorAll('.menue-gruppe').forEach((k) => k.addEventListener('click', () => klappeGruppe(k.dataset.gruppe)));
  view.querySelector('#export').addEventListener('click', async () => {
    toast('Export wird erstellt …');
    const daten = { format: SICHERUNG_FORMAT, app: CONFIG.appName, quelle: werkoraTeam() ? 'werkora' : 'eigen', exportiertAm: new Date().toISOString(), betrieb: await store.getBetrieb() };
    for (const s of UMZUG_SAMMLUNGEN.filter((x) => x !== 'projekte')) daten[s] = await store.list(s).catch(() => []);
    daten.projekte = await Promise.all((await store.list('projekte')).map((p) => store.get('projekte', p.id)));
    if (werkoraTeam()) {
      // Team aus Werkora mitnehmen, damit eine eigenständige Installation es übernehmen kann
      const [oeff, voll, termine, zeiten] = await Promise.all([werkora.listeOderLeer('mitarbeiterOeffentlich'), werkora.listeOderLeer('mitarbeiter'), werkora.listeOderLeer('termine'), werkora.listeOderLeer('zeiterfassung')]);
      const ma = [...voll, ...oeff.filter((o) => !voll.some((v) => v.id === o.id))].map((m) => ({ ...m, ...(oeff.find((o) => o.id === m.id) || {}) }));
      daten.mitarbeiter = mitarbeiterFuerUmzug(ma, daten.mitarbeiter);
      daten.termine = [...daten.termine, ...termine.filter((t) => !daten.termine.some((e) => e.id === t.id))];
      daten.zeiten = [...daten.zeiten, ...zeiten.filter((z) => !daten.zeiten.some((e) => e.id === z.id))];
    }
    try {
      await plattform.speichere(new Blob([JSON.stringify(daten, null, 2)], { type: 'application/json' }), `berger-ki-export-${new Date().toISOString().slice(0, 10)}.json`);
    } catch (err) { if (err.code !== 'declined') toast(err.message || 'Export fehlgeschlagen', 'fehler'); }
  });
  view.querySelector('#import')?.addEventListener('change', async (e) => {
    const datei = e.target.files[0];
    e.target.value = '';
    if (!datei) return;
    let p;
    try { p = sicherungPruefen(JSON.parse(await datei.text())); } catch (err) { toast(err instanceof SyntaxError ? 'Die Datei ist kein gültiges JSON.' : err.message, 'fehler'); return; }
    const ok = await bestaetigen(`Aus der Sicherung übernehmen: ${sicherungText(p)}. Einträge mit gleicher ID werden überschrieben, alles andere bleibt. Nummernkreise laufen weiter, nie rückwärts.${p.quelle === 'werkora' && werkoraTeam() ? ' Hinweis: Diese Installation ist mit Werkora verbunden – Mitarbeiter, Termine und Zeiten werden erst genutzt, wenn Werkora aus ist.' : ''}`, { ja: 'Übernehmen', gefahr: false });
    if (!ok) return;
    try {
      let n = 0;
      for (const [samm, liste] of Object.entries(p.sammlungen)) {
        for (const d of liste) {
          await store.put(samm, d);
          if (++n % 25 === 0) toast(`Wird übernommen … ${n} von ${p.gesamt}`);
        }
      }
      if (p.betrieb) await speichereBetrieb(betriebFuerUmzug(await store.getBetrieb(), p.betrieb));
      toast(`Übernommen: ${sicherungText(p)}`, 'ok');
      route();
    } catch (err) { toast(`Abgebrochen: ${err.message}`, 'fehler'); }
  });
  view.querySelector('#push-einstellungen')?.addEventListener('click', () => oeffnePushEinstellungen());
  view.querySelector('#logout')?.addEventListener('click', async () => { if (!(await abmeldenSicher())) return; nutzer = null; betrieb = null; rolle = null; mitarbeiterModus = false; geheZu('#/'); });
  view.querySelector('#loeschen')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`Wirklich ALLE Daten (Projekte, Kunden, Preise, Firmendaten)${nurDatenLoeschen() ? '' : ' und das Konto'} endgültig löschen? Das kann nicht rückgängig gemacht werden.`, { ja: 'Alles löschen' }))) return;
    try {
      await store.loescheAlles();
      if (CONFIG.kontoLoeschbar !== false) await auth.kontoLoeschen();
      toast('Alle Daten wurden gelöscht.', 'ok');
      if (nurDatenLoeschen()) { await ladeBetrieb(); geheZu('#/einrichten'); return; }
      nutzer = null;
      betrieb = null;
      geheZu('#/');
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

// Konto bleibt bestehen (Demo, Claude, oder gemeinsames Login wie Werkora)
function nurDatenLoeschen() {
  return nutzer.demo || nutzer.ohneLogin || CONFIG.kontoLoeschbar === false;
}

function renderFirma() {
  const b = betrieb;
  const feld = (name, label, attrs = '') => `<label class="feld"><span>${label}</span><input name="${name}" value="${esc(b[name])}" ${attrs}></label>`;
  view.innerHTML = `
    ${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Firmendaten</h1>
    <form id="form" class="stack">
      <div class="label">Logo</div>
      <div class="logo-feld">
        <div class="logo-vorschau" id="logo-vorschau">${b.logoDataUrl ? `<img src="${esc(b.logoDataUrl)}" alt="Logo">` : '<span class="mute">Kein Logo</span>'}</div>
        <label class="btn sekundaer">Logo wählen<input type="file" id="logo" accept="image/png,image/jpeg" hidden></label>
        ${b.logoDataUrl ? '<button type="button" class="btn sekundaer" id="logo-weg">Entfernen</button>' : ''}
      </div>
      <div id="logo-einstellung" ${b.logoDataUrl ? '' : 'hidden'}>
        <label class="feld"><span>Größe auf dem Angebot: <b id="logo-mm">${esc(logoHoehe(b))} mm</b></span>
          <input name="logoGroesse" type="range" min="${LOGO_MIN}" max="${LOGO_MAX}" step="1" value="${esc(logoHoehe(b))}"></label>
        <label class="feld"><span>Position</span><select name="logoPosition">${[['links', 'Links'], ['mitte', 'Mitte'], ['rechts', 'Rechts']].map(([v, t]) => `<option value="${v}" ${(b.logoPosition || 'mitte') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <div class="logo-papier" id="logo-papier" aria-hidden="true"><img alt=""><span></span><span></span><span></span></div>
      </div>
      <div class="label">Briefpapier</div>
      <button type="button" class="zeile karte" id="bp-einrichten" style="width:100%">
        <span class="zeile-main"><span class="zeile-titel">${briefpapierEinstellung(b.briefpapier).aktiv ? '✅ Eigenes Briefpapier aktiv' : 'Eigenes Briefpapier verwenden'}</span>
        <span class="zeile-sub">${briefpapierEinstellung(b.briefpapier).aktiv ? esc(briefpapierEinstellung(b.briefpapier).erste.name || 'Briefpapier') : 'Vorgedrucktes Briefpapier als PDF oder Bild unter Angebote, Rechnungen & Co. legen'}</span></span><span class="chev">›</span></button>
      <div class="label">Betrieb</div>
      ${feld('firmenname', 'Firmenname *', 'required')}
      ${feld('inhaber', 'Inhaber/in')}
      ${feld('strasse', 'Straße und Hausnummer *', 'required')}
      <div class="reihe">${feld('plz', 'PLZ *', 'required inputmode="numeric"')}${feld('ort', 'Ort *', 'required')}</div>
      <div class="reihe">${feld('telefon', 'Telefon', 'type="tel"')}${feld('email', 'E-Mail', 'type="email"')}</div>
      ${feld('website', 'Website')}
      <div class="label">Bereiche & Gewerke</div>
      ${gewerkeChips(b.gewerke || [])}
      <div class="label">Steuer & Bank</div>
      <div class="reihe">${feld('ustId', 'USt-IdNr.')}${feld('steuernummer', 'Steuernummer')}</div>
      <div class="reihe">${feld('kontoinhaber', 'Kontoinhaber')}${feld('bank', 'Bank')}</div>
      <div class="reihe">${feld('iban', 'IBAN')}${feld('bic', 'BIC')}</div>
      <label class="check"><input type="checkbox" name="girocode" ${b.girocode !== false ? 'checked' : ''}> <span>QR-Code zum Bezahlen (GiroCode) auf Rechnungen und Mahnungen</span></label>
      <p class="mute klein" style="margin-top:-6px">Der Kunde scannt ihn mit der Banking-App – Empfänger (Kontoinhaber bzw. Firmenname), IBAN, Betrag und Rechnungsnummer sind dann ausgefüllt.</p>
      <div class="label" id="online-bezahlen">Online bezahlen</div>
      <p class="mute klein" style="margin-top:-4px">Mit einem Bezahllink öffnet der Kunde eine eigene Seite mit Betrag, Bankverbindung und QR-Code und kann – je nach Einrichtung – gleich per PayPal oder Karte, Apple Pay, Google Pay, Klarna bezahlen. Bezahlte Rechnungen bucht die App von selbst.</p>
      ${feld('paypalMe', 'PayPal.me-Name (optional)', 'placeholder="z. B. meinbetrieb" autocomplete="off" autocapitalize="off"')}
      <div class="karte" id="stripe-block" style="padding:12px 14px;margin-bottom:10px"><p class="mute klein" style="margin:0">Lade …</p></div>
      <label class="check"><input type="checkbox" name="zahllinkAuto" ${b.zahllinkAuto ? 'checked' : ''}> <span>Bezahllink automatisch in jede Rechnungs-E-Mail einfügen</span></label>
      <div class="label">Kalkulation</div>
      <div class="reihe">
        <label class="feld"><span>Stundensatz netto (€) *</span><input name="stundensatz" type="number" step="0.5" min="1" required inputmode="decimal" value="${esc(b.stundensatz)}"></label>
        <label class="feld"><span>Materialaufschlag (%)</span><input name="materialaufschlag" type="number" step="1" min="0" max="100" inputmode="numeric" value="${esc(b.materialaufschlag)}"></label>
      </div>
      <label class="feld"><span>Interne Kosten je Arbeitsstunde (€)</span><input name="stundenKosten" type="number" step="0.5" min="0" inputmode="decimal" value="${esc(b.stundenKosten ?? '')}" placeholder="z. B. 38"></label>
      <p class="mute klein" style="margin-top:-6px">Was dich eine Stunde wirklich kostet (Lohn + Lohnnebenkosten + anteilige Fahrzeug- und Bürokosten). Nur für die Nachkalkulation: Ergebnis je Projekt und Auswertung.</p>
      <div class="reihe">
        <label class="feld"><span>MwSt. (%)</span><input name="steuersatz" type="number" step="0.5" min="0" inputmode="decimal" value="${esc(b.steuersatz)}"></label>
        <label class="feld"><span>Angebot gültig (Tage)</span><input name="angebotGueltigTage" type="number" step="1" min="1" inputmode="numeric" value="${esc(b.angebotGueltigTage)}"></label>
      </div>
      <label class="check"><input type="checkbox" name="kleinunternehmer" ${b.kleinunternehmer ? 'checked' : ''}> <span>Kleinunternehmer (§ 19 UStG)</span></label>
      <div class="label">Nummern für Angebote, Rechnungen und Kunden</div>
      <label class="feld"><span>Aufbau der Nummer</span><select name="nummernFormat" id="nummern-format">${NUMMERN_FORMATE.map(([k, l, bsp]) => `<option value="${k}" ${(b.nummernFormat || 'datum') === k ? 'selected' : ''}>${esc(l)} (${esc(bsp)})</option>`).join('')}</select></label>
      <div class="reihe drei">
        ${feld('angebotPrefix', 'Angebot', 'maxlength="10"')}
        ${feld('rechnungPrefix', 'Rechnung', 'maxlength="10"')}
        ${feld('kundePrefix', 'Kunde', 'maxlength="10"')}
      </div>
      <p class="mute klein" id="nummern-vorschau" style="margin-top:-4px"></p>
      <p class="mute klein">Die Nummern werden automatisch und lückenlos vergeben. Rechnungsnummern müssen eindeutig und fortlaufend sein; ein Wechsel des Aufbaus ist jederzeit möglich, weil das Datum in der Nummer steht.</p>
      <button type="button" class="btn klein sekundaer" id="kd-nummern" style="display:none"></button>
      <p class="mute klein">Schlusstexte, AGB und Widerrufsbelehrung: <a href="#/texte">Menü → Schlusstexte, AGB & Widerruf</a></p>
      <div class="label">Rechnung</div>
      <label class="feld"><span>Zahlungsziel (Tage)</span><input name="zahlungszielTage" type="number" step="1" min="0" inputmode="numeric" value="${esc(b.zahlungszielTage ?? 14)}"></label>
      <div class="label">Bewertungen</div>
      <label class="feld"><span>Link zu deinen Bewertungen (z. B. Google)</span><input name="bewertungLink" type="url" inputmode="url" value="${esc(b.bewertungLink || '')}" placeholder="https://g.page/r/…/review"></label>
      <p class="mute klein" style="margin-top:-4px">Im Google-Unternehmensprofil unter „Nach Rezensionen fragen“ den Link kopieren. Nach bezahlter Rechnung erinnert dich die Startseite, den Kunden um eine Bewertung zu bitten.</p>
      <label class="feld"><span>Text der Anfrage</span><textarea name="bewertungText" rows="8" placeholder="${esc(BEWERTUNG_STANDARD)}">${esc(b.bewertungText || '')}</textarea></label>
      <p class="mute klein" style="margin-top:-4px">Leer = Standardtext. Platzhalter: {anrede}, {projekt}, {link}, {firma}, {inhaber}.</p>
      <div class="label">Arbeitszeit</div>
      <label class="feld"><span>Bundesland (gesetzliche Feiertage)</span><select name="bundesland">${BUNDESLAENDER.map(([k, l]) => `<option value="${k}" ${(b.bundesland || 'NW') === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <p class="mute klein" style="margin-top:-4px">Feiertage werden beim Soll der Mitarbeiter (Stunden je Woche und Monat) und beim Urlaub nicht mitgezählt.</p>
      <div class="label">Mahnwesen</div>
      <div class="reihe">
        <label class="feld"><span>Mahngebühr Privatkunden (€)</span><input name="mahngebuehr" type="number" step="0.01" min="0" inputmode="decimal" value="${esc(b.mahngebuehr ?? 2.5)}"></label>
        <label class="feld"><span>Zahlungsfrist in Mahnungen (Tage)</span><input name="mahnFristTage" type="number" step="1" min="1" inputmode="numeric" value="${esc(b.mahnFristTage ?? 7)}"></label>
      </div>
      <label class="feld"><span>Basiszinssatz in % (für Verzugszinsen)</span><input name="basiszins" type="number" step="0.01" inputmode="decimal" value="${esc(b.basiszins ?? 1.27)}"></label>
      <p class="mute klein" style="margin-top:-4px">Der Basiszinssatz ändert sich zum 1. Januar und 1. Juli (Deutsche Bundesbank). Verzugszinsen: Privatkunden +5, Firmenkunden +9 Prozentpunkte. Mahngebühren bei Privatkunden nur in Höhe der echten Kosten (meist 1–3 €); Firmenkunden: einmalig 40 € Pauschale.</p>
      <button class="btn block" type="submit">Speichern</button>
    </form>`;
  let logo = b.logoDataUrl;
  const form = view.querySelector('#form');
  view.querySelector('#bp-einrichten').addEventListener('click', () => briefpapierSheet());
  view.querySelector('#logo').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      logo = await bildAlsDataUrl(f, { maxSeite: 600, qualitaet: 0.9, format: f.type === 'image/png' ? 'image/png' : 'image/jpeg' });
      if (logo.length > 150 * 1024) logo = await bildAlsDataUrl(f, { maxSeite: 400, qualitaet: 0.8 });
      if (logo.length > 150 * 1024) logo = await bildAlsDataUrl(f, { maxSeite: 300, qualitaet: 0.7 });
      if (logo.length > 150 * 1024) throw new Error('Das Logo ist zu groß – bitte eine kleinere Datei wählen.');
      view.querySelector('#logo-vorschau').innerHTML = `<img src="${esc(logo)}" alt="Logo">`;
      zeigeLogoPapier();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelector('#logo-weg')?.addEventListener('click', () => { logo = ''; view.querySelector('#logo-vorschau').innerHTML = '<span class="mute">Kein Logo</span>'; zeigeLogoPapier(); });
  // Mini-Vorschau: Kopf eines A4-Angebots (210 mm breit) mit Logo in echter Proportion
  function zeigeLogoPapier() {
    const box = view.querySelector('#logo-einstellung');
    box.hidden = !logo;
    if (!logo) return;
    const mm = Number(form.logoGroesse.value);
    view.querySelector('#logo-mm').textContent = `${mm} mm`;
    const papier = view.querySelector('#logo-papier');
    papier.dataset.pos = form.logoPosition.value;
    const img = papier.querySelector('img');
    if (img.getAttribute('src') !== logo) img.src = logo;
    img.style.height = `${(mm / 210) * 100}cqw`;
  }
  zeigeStripeBlock(form.querySelector('#stripe-block'));
  form.logoGroesse.addEventListener('input', zeigeLogoPapier);
  form.logoPosition.addEventListener('change', zeigeLogoPapier);
  zeigeLogoPapier();
  // Nummern: Vorschau und Kundennummern für Bestandskunden
  const vorschau = () => {
    const d = formularDaten(form);
    const x = { ...betrieb, nummernFormat: d.nummernFormat, angebotPrefix: d.angebotPrefix, rechnungPrefix: d.rechnungPrefix, kundePrefix: d.kundePrefix };
    form.querySelector('#nummern-vorschau').textContent = `Nächste Nummern: ${naechsteAngebotsnummer(x).nummer} · ${naechsteRechnungsnummer(x).nummer} · ${naechsteKundennummer(x).nummer}`;
  };
  ['nummernFormat', 'angebotPrefix', 'rechnungPrefix', 'kundePrefix'].forEach((n) => form.elements[n].addEventListener('input', vorschau));
  form.elements.nummernFormat.addEventListener('change', vorschau);
  vorschau();
  const kdKnopf = form.querySelector('#kd-nummern');
  store.list('kunden').then((kunden) => {
    const ohne = kunden.filter((k) => !String(k.kundennummer || '').trim()).sort((a, c) => String(a.erstelltAm || '').localeCompare(String(c.erstelltAm || '')));
    if (!ohne.length) return;
    kdKnopf.style.display = '';
    kdKnopf.textContent = `Kundennummern für ${ohne.length} Kunden ohne Nummer vergeben`;
    kdKnopf.addEventListener('click', async () => {
      if (!(await bestaetigen(`${ohne.length} Kunden bekommen jetzt eine Kundennummer nach dem eingestellten Aufbau (gespeicherte Einstellung). Fortfahren?`, { ja: 'Nummern vergeben', gefahr: false }))) return;
      kdKnopf.disabled = true;
      let n = 0;
      for (const k of ohne) { await speichereKunde(k); n++; }
      toast(`${n} Kundennummern vergeben`, 'ok');
      kdKnopf.style.display = 'none';
      vorschau();
    });
  }).catch(() => {});
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(form);
    delete d.gewerk;
    if (d.paypalMe) {
      const pp = paypalMeName(d.paypalMe);
      if (!pp) { toast('Der PayPal.me-Name ist ungültig (nur Buchstaben und Ziffern, z. B. „meinbetrieb“).', 'fehler'); form.paypalMe.focus(); return; }
      d.paypalMe = pp;
    }
    await speichereBetrieb({ ...d, logoGroesse: Number(d.logoGroesse) || 22, gewerke: leseGewerke(form), logoDataUrl: logo, eingerichtet: true });
    if (d.iban && !ibanGueltig(d.iban)) toast('Gespeichert – aber die IBAN stimmt nicht (Prüfziffer). Bitte prüfen; ohne gültige IBAN gibt es keinen QR-Code zum Bezahlen.', 'fehler');
    else toast('Gespeichert', 'ok');
    geheZu('#/profil');
  });
}

start();

// ---------------------------------------------------------------------------
// Team (über Werkora): Plantafel-Warteschlange, Zeiten freigeben, Wartungen
// ---------------------------------------------------------------------------
const TEAM_REITER = [['planen', '📅 Einplanen'], ['zeiten', '⏱ Zeiten'], ['lohn', '💶 Lohn'], ['wartungen', '🔧 Wartungen']];

async function renderTeam() {
  const teile = plattform.pfad().replace(/^#\/?/, '').split('/');
  // Wartungen lesen offene Wartungsprojekte aus Werkora (auch wenn das Team in
  // Berger KI läuft) und legen daraus Berger-KI-Projekte an; ohne Werkora entfällt der Reiter
  const reiterListe = werkora.verfuegbar ? TEAM_REITER : TEAM_REITER.filter(([id]) => id !== 'wartungen');
  const reiter = reiterListe.some(([id]) => id === teile[1]) ? teile[1] : 'planen';
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Team</h1>
    ${reiterListe.length > 1 ? `<nav class="reiter" aria-label="Team-Bereiche">${reiterListe.map(([id, name]) => `<a href="#/team/${id}" class="${id === reiter ? 'aktiv' : ''}" ${id === reiter ? 'aria-current="page"' : ''}>${name}</a>`).join('')}</nav>` : ''}
    <div id="urlaub-antraege"></div>
    <div id="team-inhalt"><p class="mute">Lade …</p></div>`;
  const el = view.querySelector('#team-inhalt');
  zeigeUrlaubAntraege(view.querySelector('#urlaub-antraege')).catch(() => {});
  urlaubAbgleich();
  try {
    if (reiter === 'zeiten') await teamZeiten(el, teile[2]);
    else if (reiter === 'lohn') await teamLohn(el, teile[2]);
    else if (reiter === 'wartungen') await teamWartungen(el);
    else await teamPlanen(el);
  } catch (err) {
    console.error(err);
    el.innerHTML = `<div class="leer"><p>${werkoraTeam() ? 'Werkora-Daten' : 'Daten'} konnten nicht geladen werden: ${esc(err.message || String(err))}</p></div>`;
  }
}

// ---------------------------------------------------------------------------
// Plantafel (Übersicht): Woche × Mitarbeiter, Termine aus Werkora und Berger KI
// ---------------------------------------------------------------------------
let ptWoche = null;
const WOCHENTAG_KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

async function zeichnePlantafel(box) {
  const woche = ptWoche || wochenStart(heuteIso());
  const [kiP, kk, termine, ma] = await Promise.all([
    store.list('projekte'), store.list('kunden'),
    tafel.termine().catch(() => []),
    tafel.mitarbeiter().catch(() => []),
  ]);
  if (!box.isConnected) return;
  const eintraege = plantafelEintraege({ termine, kiProjekte: kiP, kiKunden: kk });
  const raster = plantafelWoche({ woche, eintraege, mitarbeiter: ma });
  const { kw, jahr } = kalenderwoche(woche);
  const heute = heuteIso();
  const nurTermine = raster.zeilen.length === 1;
  const liste = [];
  const eintragHtml = (e, tag) => {
    liste.push(e);
    const fortsetzung = e.von < tag;
    const farbe = e.farbe || (e.kiProjektId ? 'var(--akzent)' : '#94a3b8');
    return `<button type="button" class="pt-eintrag ${e.kiProjektId ? 'pt-ki' : ''} ${e.status === 'erledigt' || e.status === 'dokumentiert' ? 'pt-fertig' : ''}" data-e="${liste.length - 1}" data-tag="${tag}" style="--f:${esc(farbe)}" title="${esc([e.titel, e.kunde, e.ort].filter(Boolean).join(' · '))}">
      <span class="pt-zeit">${fortsetzung ? '↦' : esc(e.zeit || '')}</span><span class="pt-titel">${esc(e.titel)}</span></button>`;
  };
  box.innerHTML = `
    <div class="label pt-kopf"><span>🗓 Plantafel · KW ${kw}/${jahr}</span>
      <span class="pt-nav"><button type="button" class="rund klein-rund" data-pt="-7" aria-label="Vorige Woche">‹</button><button type="button" class="btn sekundaer klein" data-pt="0">Heute</button><button type="button" class="rund klein-rund" data-pt="7" aria-label="Nächste Woche">›</button></span></div>
    <div class="karte pt-karte"><div class="pt-raster" style="--tage:${raster.tage.length}" role="grid" aria-label="Plantafel KW ${kw}">
      <div class="pt-ecke" role="columnheader">${nurTermine ? '' : 'Team'}</div>
      ${raster.tage.map((t) => `<div class="pt-tag ${t === heute ? 'heute' : ''}" role="columnheader"><b>${WOCHENTAG_KURZ[new Date(`${t}T12:00:00`).getDay()]}</b> ${esc(formatDatum(t).slice(0, 6))}</div>`).join('')}
      ${raster.zeilen.map((z) => `
        <div class="pt-name" role="rowheader">${z.id === OHNE ? '' : `<span class="ma-punkt" style="background:${esc(z.farbe || '#94a3b8')}"></span>`}<span>${esc(nurTermine ? 'Termine' : z.name)}${z.id !== OHNE ? `<small>${z.belegteTage ? `${z.belegteTage} von ${raster.tage.length} Tagen` : 'frei'}</small>` : ''}</span></div>
        ${z.zellen.map((zelle, i) => `<div class="pt-zelle ${raster.tage[i] === heute ? 'heute' : ''} ${raster.tage[i] < heute ? 'vergangen' : ''}" data-zeile="${esc(z.id)}" data-tag="${raster.tage[i]}" role="gridcell">
          ${zelle.map((e) => eintragHtml(e, raster.tage[i])).join('')}
          ${raster.tage[i] >= heute ? `<button type="button" class="pt-plus" aria-label="Am ${esc(formatDatum(raster.tage[i]))}${z.id === OHNE ? '' : ` für ${esc(z.name)}`} einplanen">＋</button>` : ''}
        </div>`).join('')}`).join('')}
    </div></div>
    <p class="mute klein pt-hilfe">${werkoraTeam() ? 'Termine kommen aus der Werkora-Plantafel und deinen Projekten.' : ma.length ? 'Termine aus der Plantafel und deinen Projekten.' : 'Lege unter <a href="#/mitarbeiter">Menü › Mitarbeiter</a> dein Team an, dann bekommt jeder eine eigene Zeile.'} ＋ plant einen Auftrag ein; am PC lassen sich Termine auf einen anderen Tag oder Mitarbeiter ziehen.</p>`;

  // Schmaler Bildschirm: zum heutigen Tag scrollen
  const karte = box.querySelector('.pt-karte');
  const heuteKopf = box.querySelector('.pt-tag.heute');
  if (karte && heuteKopf && karte.scrollWidth > karte.clientWidth) karte.scrollLeft = Math.max(0, heuteKopf.offsetLeft - box.querySelector('.pt-ecke').offsetWidth);
  box.querySelectorAll('[data-pt]').forEach((b) => b.addEventListener('click', () => {
    const d = Number(b.dataset.pt);
    ptWoche = d ? plusTageIso(woche, d) : wochenStart(heute);
    zeichnePlantafel(box);
  }));
  const kontext = { ma, termine, kiP, kk };
  box.querySelectorAll('.pt-plus').forEach((b) => b.addEventListener('click', () => {
    const z = b.closest('.pt-zelle');
    plantafelPlanen(z.dataset.tag, z.dataset.zeile, kontext);
  }));
  box.querySelectorAll('.pt-eintrag').forEach((b) => b.addEventListener('click', () => {
    const e = liste[Number(b.dataset.e)];
    if (e.kiProjektId) geheZu(`#/p/${encodeURIComponent(e.kiProjektId)}`);
    else plantafelTerminSheet(e, kontext);
  }));
  // Ziehen und Ablegen (Maus): Tag und/oder Mitarbeiter ändern
  const kannZiehen = matchMedia('(pointer: fine)').matches;
  let gezogen = null;
  box.querySelectorAll('.pt-eintrag').forEach((b) => {
    const e = liste[Number(b.dataset.e)];
    if (!kannZiehen) return;
    b.draggable = true;
    b.addEventListener('dragstart', (ev) => {
      gezogen = { e, tag: b.dataset.tag, zeile: b.closest('.pt-zelle').dataset.zeile };
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', e.titel);
      b.classList.add('zieht');
    });
    b.addEventListener('dragend', () => { b.classList.remove('zieht'); box.querySelectorAll('.pt-ziel').forEach((z) => z.classList.remove('pt-ziel')); });
  });
  box.querySelectorAll('.pt-zelle').forEach((z) => {
    z.addEventListener('dragover', (ev) => { if (gezogen) { ev.preventDefault(); z.classList.add('pt-ziel'); } });
    z.addEventListener('dragleave', () => z.classList.remove('pt-ziel'));
    z.addEventListener('drop', async (ev) => {
      ev.preventDefault();
      z.classList.remove('pt-ziel');
      const g = gezogen;
      gezogen = null;
      if (!g || (g.tag === z.dataset.tag && g.zeile === z.dataset.zeile)) return;
      try {
        await verschiebeEintrag(g.e, { nachTag: plusTageIso(g.e.von, tageZwischen(g.tag, z.dataset.tag)), vonZeile: g.zeile, nachZeile: z.dataset.zeile });
        toast(`„${g.e.titel}“ verschoben`, 'ok');
      } catch (err) { toast(err.message || 'Verschieben fehlgeschlagen', 'fehler'); }
      zeichnePlantafel(box);
    });
  });
}

/** Verschiebt einen Plantafel-Eintrag (Werkora-Termin und ggf. verknüpften Projekttermin bzw. Projekttermin). */
async function verschiebeEintrag(e, { nachTag, vonZeile, nachZeile }) {
  if (e.quelle === 'tafel') {
    const aktuell = (await tafel.lies(e.id)) || e.roh;
    await tafel.schreibe(verschiebeTafelTermin(aktuell, { nachTag, vonZeile, nachZeile }));
    if (e.kiProjektId) {
      const p = await store.get('projekte', e.kiProjektId);
      if (p && (p.termine || []).some((t) => tafelRef(t) === e.id)) await speichereProjekt({ ...p, termine: (p.termine || []).map((t) => (tafelRef(t) === e.id ? { ...t, datum: nachTag } : t)) });
    }
    return;
  }
  const p = await store.get('projekte', e.kiProjektId);
  if (!p) throw new Error('Projekt nicht gefunden.');
  await speichereProjekt(verschiebeKiTermin(p, e.terminId, { nachTag, vonZeile, nachZeile }));
}

/** ＋ in einer Zelle: Auftrag wählen (ohne Termin zuerst) oder freien Termin anlegen. */
async function plantafelPlanen(tag, zeile, { ma, termine, kiP, kk }) {
  const heute = heuteIso();
  const [wp, wk] = werkoraTeam() ? await Promise.all([werkora.liste('projekte').catch(() => []), werkora.kunden().catch(() => [])]) : [[], []];
  const tafelTermine = termine;
  const ohneTermin = new Set(warteschlange({ werkoraProjekte: wp, termine, kiProjekte: kiP, werkoraKunden: wk, kiKunden: kk, heute }).map((a) => `${a.quelle}:${a.id}`));
  const alle = warteschlange({ werkoraProjekte: wp, termine: [], kiProjekte: kiP.map((p) => ({ ...p, termine: [] })), werkoraKunden: wk, kiKunden: kk, heute })
    .map((a) => ({ ...a, ohne: ohneTermin.has(`${a.quelle}:${a.id}`) }))
    .sort((a, b) => Number(b.ohne) - Number(a.ohne));
  const person = zeile !== OHNE ? ma.find((m) => m.id === zeile) : null;
  const s = sheet(`
    <h3>Einplanen am ${esc(formatDatum(tag))}</h3>
    <p class="mute" style="margin-top:-8px">${person ? `für ${esc(person.name)} · ` : ''}Welcher Auftrag?</p>
    ${alle.length ? `<div class="karte">${alle.map((a, i) => `
      <button type="button" class="zeile" data-a="${i}">
        <span class="aufgabe-icon" aria-hidden="true">${a.quelle === 'ki' ? '🧮' : '🗂'}</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(a.titel)}</span><span class="zeile-sub">${esc([a.kunde, a.ort].filter(Boolean).join(' · '))}</span></span>
        ${a.ohne ? '<span class="marke">ohne Termin</span>' : '<span class="pfeil">›</span>'}
      </button>`).join('')}</div>` : '<p class="mute">Keine angenommenen Aufträge.</p>'}
    <button type="button" class="btn sekundaer block" id="pt-frei" style="margin-top:12px">Freier Termin (ohne Auftrag)</button>`);
  const auslastung = (mid) => tafelTermine.filter((t) => t.status !== 'storniert' && (t.mitarbeiterIds || []).includes(mid) && String(t.start).slice(0, 10) >= heute && String(t.start).slice(0, 10) <= plusTageIso(heute, 13)).length;
  const vorgabe = { datum: tag, maIds: person ? [person.id] : [] };
  s.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
    const a = alle[Number(b.dataset.a)];
    einplanenDialog(a, { ma, auslastung, kk, vorgabe });
  }));
  s.querySelector('#pt-frei')?.addEventListener('click', () => einplanenDialog({ quelle: 'frei', titel: '', ort: '', kundeId: '', id: '' }, { ma, auslastung, kk, vorgabe }));
}

/** Plantafel-Termin ohne Berger-KI-Projekt: ansehen, Tag/Mitarbeiter ändern (auch am Handy). */
function plantafelTerminSheet(e, { ma }) {
  const t = e.roh;
  const s = sheet(`
    <h3>${esc(e.titel)}</h3>
    <p class="mute" style="margin-top:-8px">${esc([e.von === e.bis ? formatDatum(e.von) : `${formatDatum(e.von)} – ${formatDatum(e.bis)}`, e.zeit, e.ort].filter(Boolean).join(' · '))}</p>
    ${e.notizen ? `<p class="hinweis-band" style="white-space:pre-line">${esc(e.notizen)}</p>` : ''}
    <form id="ptf">
      <div class="reihe">
        <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(e.von)}" required></label>
        <label class="feld"><span>Beginn</span><input name="uhrzeit" type="time" value="${esc(e.zeit || '')}"></label>
      </div>
      <div class="label">Mitarbeiter</div>
      <label class="feld"><span>Titel</span><input name="titel" value="${esc(e.titel)}" required></label>
      <div class="karte ma-wahl">${ma.filter((m) => !m.ausgeschieden).map((m) => `<label class="zeile check-zeile"><input type="checkbox" name="ma" value="${esc(m.id)}" ${e.mitarbeiterIds.includes(m.id) ? 'checked' : ''}><span class="ma-punkt" style="background:${esc(m.farbe || '#94a3b8')}"></span><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}</span></span></label>`).join('') || '<p class="mute" style="padding:12px">Keine Mitarbeiter angelegt.</p>'}</div>
      <button class="btn block" type="submit">Speichern</button>
      ${tafel.eigen ? '<button type="button" class="btn gefahr block" id="pt-loeschen" style="margin-top:10px">Termin löschen</button>' : ''}
    </form>
    ${tafel.eigen ? '' : '<p class="mute klein">Weitere Angaben (Serie, Geräte, Teams) in der Werkora-Plantafel.</p>'}`);
  s.querySelector('#pt-loeschen')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`Termin „${e.titel}“ löschen?`, { ja: 'Löschen' }))) return;
    try { await tafel.loesche(e.id); toast('Termin gelöscht', 'ok'); route(); } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#ptf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      if (d.uhrzeit && !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.uhrzeit)) throw new Error('Uhrzeit bitte als HH:MM.');
      const aktuell = (await tafel.lies(e.id)) || t;
      const verschoben = verschiebeTafelTermin(aktuell, { nachTag: d.datum });
      const neu = { ...verschoben, titel: String(d.titel || '').trim() || aktuell.titel, start: `${d.datum}T${d.uhrzeit || String(aktuell.start).slice(11, 16) || '08:00'}`, mitarbeiterIds: [...ev.target.querySelectorAll('input[name="ma"]:checked')].map((c) => c.value) };
      await tafel.schreibe(neu);
      const geaendert = String(aktuell.start) !== neu.start;
      meldeEinplanung(neu.mitarbeiterIds.filter((m) => geaendert || !(aktuell.mitarbeiterIds || []).includes(m)), { datum: d.datum, von: neu.start.slice(11, 16), titel: neu.titel, ort: neu.ort || aktuell.ort });
      toast('Termin gespeichert', 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

// ---------------------------------------------------------------------------
// Tourenplanung: Termine eines Tages je Mitarbeiter als Route
// ---------------------------------------------------------------------------
const TOUR_EINST = 'kk-tour';
const tourZustand = { tag: null, zeile: null, reihenfolge: null, neueZeiten: false, lauf: 0 };
function tourEinst() {
  try { return { start: '', beginn: '07:30', rueckkehr: true, ...JSON.parse(localStorage.getItem(TOUR_EINST) || '{}') }; } catch { return { start: '', beginn: '07:30', rueckkehr: true }; }
}
function tourEinstSetzen(u) { try { localStorage.setItem(TOUR_EINST, JSON.stringify({ ...tourEinst(), ...u })); } catch { /* privat */ } }
const fahrtText = (f) => (f ? `${String(f.km).replace('.', ',')} km · ca. ${f.minuten} Min.` : 'Fahrt unbekannt');

async function renderTour() {
  const e = tourEinst();
  const tag = tourZustand.tag || heuteIso();
  const betriebAdresse = adresseVon(betrieb);
  const startAdresse = e.start || betriebAdresse;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}<h1 class="h1">Tourenplanung</h1><p class="mute">Lade …</p>`;
  const [kiP, kk, termine, ma] = await Promise.all([
    store.list('projekte'), store.list('kunden'), tafel.termine().catch(() => []), tafel.mitarbeiter().catch(() => []),
  ]);
  const aktive = ma.filter((m) => !m.ausgeschieden && !m._geloescht).sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'));
  const eintraege = plantafelEintraege({ termine, kiProjekte: kiP, kiKunden: kk });
  if (tourZustand.zeile == null) {
    // Vorauswahl: erster Mitarbeiter, der an dem Tag Termine hat
    const mitTermin = aktive.find((m) => tourStopps({ eintraege, tag, zeile: m.id, projekte: kiP, kunden: kk }).length);
    tourZustand.zeile = (mitTermin || aktive[0])?.id ?? '';
  }
  const zeile = tourZustand.zeile;
  const stopps = tourStopps({ eintraege, tag, zeile, projekte: kiP, kunden: kk });
  // Koordinaten: zuerst nur die gemerkten, fehlende werden unten nachgeladen
  const start = startAdresse ? geoGemerkt(startAdresse) || null : null;
  for (const s of stopps) s.geo = s.adresse ? geoGemerkt(s.adresse) || null : null;
  const fehlend = [startAdresse, ...stopps.map((s) => s.adresse)].filter((a) => a && geoGemerkt(a) === undefined);
  const nichtGefunden = stopps.filter((s) => s.adresse && geoGemerkt(s.adresse) === null);

  const ids = tourZustand.reihenfolge;
  const reihe = ids && ids.length === stopps.length && stopps.every((s) => ids.includes(s.id))
    ? ids.map((id) => stopps.find((s) => s.id === id)) : stopps;
  if (reihe === stopps) { tourZustand.reihenfolge = null; tourZustand.neueZeiten = false; }
  const z = zeitplan({ start, stopps: reihe, beginn: e.beginn, rueckkehr: e.rueckkehr, neueZeiten: tourZustand.neueZeiten });
  const links = mapsLinks(startAdresse, reihe.map((s) => s.adresse).filter(Boolean), { rueckkehr: e.rueckkehr });
  const wtag = new Date(`${tag}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'long' });
  const name = zeile === '' ? 'alle' : zeile === OHNE ? 'ohne Zuteilung' : aktive.find((m) => m.id === zeile)?.name || '';

  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Tourenplanung</h1>
    <div class="tour-kopf">
      <div class="jahr-wahl"><button type="button" class="rund" data-tt="-1" aria-label="Vortag">‹</button>
        <label class="tour-tag"><b>${esc(wtag)}, ${esc(formatDatum(tag))}</b><input type="date" id="tour-datum" value="${esc(tag)}" aria-label="Tag wählen"></label>
        <button type="button" class="rund" data-tt="1" aria-label="Nächster Tag">›</button></div>
      <select id="tour-ma" aria-label="Mitarbeiter">
        ${aktive.map((m) => `<option value="${esc(m.id)}" ${m.id === zeile ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
        <option value="${OHNE}" ${zeile === OHNE ? 'selected' : ''}>Ohne Zuteilung</option>
        <option value="" ${zeile === '' ? 'selected' : ''}>Alle Termine</option>
      </select>
    </div>
    <details class="karte tour-einst" ${startAdresse ? '' : 'open'}>
      <summary>Start ${esc(startAdresse || '– bitte eintragen')} · ab ${esc(e.beginn)} Uhr${e.rueckkehr ? ' · mit Rückfahrt' : ''}</summary>
      <form id="tour-form">
        <label class="feld"><span>Startadresse</span><input name="start" value="${esc(e.start)}" placeholder="${esc(betriebAdresse || 'Straße Nr., PLZ Ort')}"></label>
        <p class="mute klein" style="margin-top:-6px">Leer = Firmenadresse aus den Firmendaten.</p>
        <div class="reihe">
          <label class="feld"><span>Losfahren um</span><input name="beginn" type="time" value="${esc(e.beginn)}" required></label>
          <label class="check" style="align-self:end;margin-bottom:12px"><input type="checkbox" name="rueckkehr" ${e.rueckkehr ? 'checked' : ''}> Rückfahrt zum Start</label>
        </div>
        <button class="btn sekundaer block" type="submit">Übernehmen</button>
      </form>
    </details>
    ${fehlend.length ? `<p class="hinweis-band" id="tour-laden">📍 Suche ${fehlend.length} Adresse${fehlend.length === 1 ? '' : 'n'} auf der Karte …</p>` : ''}
    ${!reihe.length ? `<div class="leer"><div class="leer-icon">🧭</div><p>Keine Termine am ${esc(formatDatum(tag))}${zeile === '' ? '' : ` für ${esc(name)}`}.</p><a class="btn sekundaer" href="#/">Zur Plantafel</a></div>` : `
    <div class="kennzahlen tour-zahlen">
      <div><span class="zahl">${reihe.length}</span><span>Stopp${reihe.length === 1 ? '' : 's'}</span></div>
      <div><span class="zahl">${z.unvollstaendig && !z.km ? '–' : `${String(z.km).replace('.', ',')} km`}</span><span>Fahrstrecke${z.unvollstaendig ? ' (Teil)' : ''}</span></div>
      <div><span class="zahl ${z.knapp ? 'warn' : ''}">${z.unvollstaendig && !z.fahrMinuten ? '–' : z.fahrMinuten >= 60 ? `${Math.floor(z.fahrMinuten / 60)} Std. ${z.fahrMinuten % 60} Min.` : `${z.fahrMinuten} Min.`}</span><span>Fahrzeit (geschätzt)</span></div>
    </div>
    ${z.knapp ? `<p class="hinweis-band warn">⚠ ${z.knapp === 1 ? 'Ein Termin ist' : `${z.knapp} Termine sind`} mit der Fahrt dazwischen nicht zu schaffen. „Zeiten neu planen“ schlägt passende Uhrzeiten vor.</p>` : ''}
    ${tourZustand.neueZeiten ? '<p class="hinweis-band">Vorschlag – noch nicht gespeichert. Mit „Zeiten übernehmen“ werden die Termine geändert und die Mitarbeiter per Push informiert.</p>' : ''}
    <ol class="karte tour-liste">
      <li class="tour-punkt start"><span class="tour-nr">⌂</span><span class="zeile-main"><span class="zeile-titel">Start ${esc(e.beginn)} Uhr</span><span class="zeile-sub">${esc(startAdresse || 'keine Startadresse')}</span></span></li>
      ${z.plan.map((p, i) => `
        <li class="tour-fahrt">🚐 ${esc(fahrtText(p.fahrt))}</li>
        <li class="tour-punkt ${p.knapp ? 'knapp' : ''}" data-stopp="${esc(p.id)}">
          <span class="tour-nr">${i + 1}</span>
          <span class="zeile-main">
            <span class="zeile-titel">${esc(p.ankunft)}–${esc(p.ende)} ${esc(p.titel)}${p.geaendert ? ` <span class="marke">${p.von ? `vorher ${esc(p.von)}` : 'neu'}</span>` : ''}${p.knapp ? ' <span class="marke warn">zu knapp</span>' : ''}${p.mehrtaegig ? ' <span class="marke grau">mehrtägig</span>' : ''}</span>
            <span class="zeile-sub">${esc([p.kunde, p.adresse || 'ohne Adresse'].filter(Boolean).join(' · '))}${p.adresse && !p.geo && geoGemerkt(p.adresse) === null ? ' · <b>nicht auf der Karte gefunden</b>' : ''}</span>
          </span>
          <span class="tour-knoepfe">
            <button type="button" class="rund klein-rund" data-hoch="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Früher">↑</button>
            <button type="button" class="rund klein-rund" data-runter="${i}" ${i === z.plan.length - 1 ? 'disabled' : ''} aria-label="Später">↓</button>
          </span>
        </li>`).join('')}
      ${z.zurueck ? `<li class="tour-fahrt">🚐 ${esc(fahrtText(z.zurueck.fahrt))}</li><li class="tour-punkt start"><span class="tour-nr">⌂</span><span class="zeile-main"><span class="zeile-titel">Zurück ca. ${esc(z.zurueck.ankunft)} Uhr</span><span class="zeile-sub">${esc(startAdresse)}</span></span></li>` : ''}
    </ol>
    ${nichtGefunden.length ? `<p class="mute klein">Nicht gefunden: ${nichtGefunden.map((s) => esc(s.adresse)).join('; ')} – Adresse im Projekt bzw. Termin prüfen. <button type="button" class="tour-link" id="tour-neu-suchen">Erneut suchen</button></p>` : ''}
    <div class="stack" style="margin-top:14px">
      <button type="button" class="btn sekundaer block" id="tour-opt" ${reihe.filter((s) => s.geo).length < 2 || !start ? 'disabled' : ''}>✨ Kürzeste Reihenfolge</button>
      <button type="button" class="btn sekundaer block" id="tour-zeiten">🕑 Zeiten neu planen (ab ${esc(e.beginn)} Uhr)</button>
      ${tourZustand.neueZeiten ? '<button type="button" class="btn block" id="tour-speichern">✓ Zeiten übernehmen</button><button type="button" class="btn sekundaer block" id="tour-verwerfen">Vorschlag verwerfen</button>' : ''}
      ${links.map((l, i) => `<a class="btn ${tourZustand.neueZeiten ? 'sekundaer' : ''} block" href="${esc(l)}" target="_blank" rel="noopener">🧭 In Google Maps öffnen${links.length > 1 ? ` (Teil ${i + 1} von ${links.length})` : ''}</a>`).join('')}
    </div>`}
    <p class="mute klein" style="margin-top:14px">Fahrzeiten sind Schätzungen aus der Entfernung (ohne Verkehr). Die genaue Route und Staus zeigt Google Maps. Adressen werden über OpenStreetMap gesucht und auf diesem Gerät gemerkt.</p>`;

  const neu = (u = {}) => { Object.assign(tourZustand, u); route({ scroll: window.scrollY }); };
  view.querySelectorAll('[data-tt]').forEach((b) => b.addEventListener('click', () => neu({ tag: plusTageIso(tag, Number(b.dataset.tt)), reihenfolge: null })));
  view.querySelector('#tour-datum').addEventListener('change', (ev) => { if (/^\d{4}-\d{2}-\d{2}$/.test(ev.target.value)) neu({ tag: ev.target.value, reihenfolge: null }); });
  view.querySelector('#tour-ma').addEventListener('change', (ev) => neu({ zeile: ev.target.value, reihenfolge: null }));
  view.querySelector('#tour-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = ev.target;
    if (tourMinuten(f.beginn.value) == null) { toast('Uhrzeit bitte als HH:MM.', 'fehler'); return; }
    tourEinstSetzen({ start: f.start.value.trim(), beginn: f.beginn.value, rueckkehr: f.rueckkehr.checked });
    neu();
  });
  const tausche = (i, j) => { const r = reihe.map((s) => s.id); [r[i], r[j]] = [r[j], r[i]]; neu({ reihenfolge: r }); };
  view.querySelectorAll('[data-hoch]').forEach((b) => b.addEventListener('click', () => tausche(Number(b.dataset.hoch), Number(b.dataset.hoch) - 1)));
  view.querySelectorAll('[data-runter]').forEach((b) => b.addEventListener('click', () => tausche(Number(b.dataset.runter), Number(b.dataset.runter) + 1)));
  view.querySelector('#tour-opt')?.addEventListener('click', () => {
    const r = optimiereReihenfolge(start, reihe, { rueckkehr: e.rueckkehr }).map((s) => s.id);
    const gleich = r.every((id, i) => id === reihe[i].id);
    toast(gleich ? 'Die Reihenfolge ist schon die kürzeste.' : 'Reihenfolge geändert – jetzt „Zeiten neu planen“ oder so übernehmen.', 'ok');
    neu({ reihenfolge: r });
  });
  view.querySelector('#tour-zeiten')?.addEventListener('click', () => neu({ reihenfolge: reihe.map((s) => s.id), neueZeiten: true }));
  view.querySelector('#tour-verwerfen')?.addEventListener('click', () => neu({ reihenfolge: null, neueZeiten: false }));
  view.querySelector('#tour-speichern')?.addEventListener('click', async (ev) => {
    ev.currentTarget.disabled = true;
    try {
      const n = await tourZeitenSpeichern(tag, z.plan.filter((p) => p.geaendert && !p.mehrtaegig));
      toast(n ? `${n} Termin${n === 1 ? '' : 'e'} geändert` : 'Keine Änderung nötig', 'ok');
      neu({ reihenfolge: null, neueZeiten: false });
    } catch (err) { ev.target.disabled = false; toast(err.message, 'fehler'); }
  });
  view.querySelector('#tour-neu-suchen')?.addEventListener('click', () => { nichtGefunden.forEach((s) => geoVergiss(s.adresse)); neu(); });

  // Fehlende Adressen nacheinander suchen (höchstens 1 pro Sekunde), dann neu zeichnen
  if (fehlend.length) {
    const pfad = plattform.pfad();
    const lauf = ++tourZustand.lauf;
    let fehler = '';
    for (const a of fehlend) {
      if (lauf !== tourZustand.lauf || plattform.pfad() !== pfad) return;
      try { await geocode(a); } catch (err) { fehler = err.message; break; }
    }
    if (lauf !== tourZustand.lauf || plattform.pfad() !== pfad) return;
    if (fehler) { const box = view.querySelector('#tour-laden'); if (box) { box.textContent = `📍 ${fehler} Fahrzeiten fehlen deshalb; Google Maps funktioniert trotzdem.`; box.classList.add('warn'); } return; }
    route({ scroll: window.scrollY });
  }
}

/** Neue Uhrzeiten aus der Tour in die Termine schreiben (Projekttermine und Plantafel). */
async function tourZeitenSpeichern(tag, geaendert) {
  let n = 0;
  const projekte = new Map();
  const holeP = async (id) => { if (!projekte.has(id)) projekte.set(id, await store.get('projekte', id)); return projekte.get(id); };
  for (const p of geaendert) {
    if (p.quelle === 'ki') {
      const pr = await holeP(p.kiProjektId);
      if (!pr) continue;
      pr.termine = (pr.termine || []).map((t) => (t.id === p.terminId ? { ...t, von: p.ankunft, bis: p.ende } : t));
    } else {
      const aktuell = (await tafel.lies(p.id).catch(() => null)) || p.roh;
      if (!aktuell) continue;
      await tafel.schreibe({ ...aktuell, start: `${tag}T${p.ankunft}`, aktualisiertAm: new Date().toISOString() });
      for (const pr of (await store.list('projekte')).filter((x) => (x.termine || []).some((t) => t.tafelTerminId === p.id))) {
        const ziel = await holeP(pr.id);
        ziel.termine = (ziel.termine || []).map((t) => (t.tafelTerminId === p.id ? { ...t, von: p.ankunft, bis: p.ende } : t));
      }
    }
    meldeEinplanung(p.mitarbeiterIds, { datum: tag, von: p.ankunft, titel: p.titel, ort: p.adresse });
    n++;
  }
  for (const pr of projekte.values()) if (pr) await speichereProjekt(pr);
  return n;
}

// ---------------------------------------------------------------------------
// Mitarbeiter (eigene, ohne Werkora)
// ---------------------------------------------------------------------------
async function renderMitarbeiter() {
  const alle = (await tafel.mitarbeiter()).sort((a, b) => Number(!!a.ausgeschieden) - Number(!!b.ausgeschieden) || String(a.name).localeCompare(String(b.name), 'de'));
  const teile = plattform.pfad().replace(/^#\/?/, '').split('/');
  if (teile[1]) return renderMitarbeiterAkte(decodeURIComponent(teile[1]));
  const zeile = (m) => `<a href="#/mitarbeiter/${encodeURIComponent(m.id)}" class="zeile ${m.ausgeschieden ? 'vergangen' : ''}" data-ma="${esc(m.id)}">
      <span class="ma-punkt gross" style="background:${esc(m.farbe || '#94a3b8')}"></span>
      <span class="zeile-main"><span class="zeile-titel">${esc(m.name)}${m.ausgeschieden ? ' <span class="marke grau">ausgeschieden</span>' : ''}</span>
      <span class="zeile-sub">${esc([m.funktion, m.telefon, m.wochenstunden !== '' && m.wochenstunden != null ? `${String(m.wochenstunden).replace('.', ',')} Std./Woche` : ''].filter(Boolean).join(' · ') || ' ')}</span></span>
      <span class="pfeil">›</span></a>`;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Mitarbeiter</h1>
    ${tafel.eigen ? '<p class="mute">Tippe auf einen Mitarbeiter für die Akte: Vertrag, persönliche Daten, Urlaub, Krankheit, Stunden je Monat und Dokumente. Jeder Mitarbeiter bekommt eine Zeile auf der Plantafel.</p>' : '<p class="hinweis-band">Berger KI ist mit Werkora verbunden: Name, Farbe und Login kommen aus Werkora. Vertrag, Personaldaten, Urlaub und Dokumente pflegst du hier in der Akte.</p>'}
    <div id="urlaub-antraege"></div>
    ${alle.length ? `<div class="karte">${alle.map(zeile).join('')}</div>` : '<div class="leer"><div class="leer-icon">🧑‍🔧</div><p>Noch keine Mitarbeiter.</p></div>'}
    ${alle.length ? `<button type="button" class="btn sekundaer block" id="ma-uebertrag" style="margin-top:14px">🌴 Resturlaub ${uebertragJahr()} ins Jahr ${uebertragJahr() + 1} übertragen</button>` : ''}
    ${tafel.eigen ? '<button type="button" class="btn block" id="ma-neu" style="margin-top:14px">＋ Mitarbeiter anlegen</button>' : ''}
    ${tafel.eigen && werkora.verfuegbar ? `<button type="button" class="btn sekundaer block" id="ma-werkora" style="margin-top:10px">⇄ Mitarbeiter, Termine und Zeiten aus Werkora übernehmen</button>
      <p class="mute klein">Einmalig beim Umstieg (mehrfach möglich, schon Übernommenes bleibt unverändert). Anmelden in der Mitarbeiter-App weiter mit dem Werkora-Konto: Wer die App nutzen soll, wird in Werkora angelegt und mit seinem Konto verknüpft und dann hier übernommen.</p>` : ''}`;
  zeigeUrlaubAntraege(view.querySelector('#urlaub-antraege')).catch(() => {});
  urlaubAbgleich();
  view.querySelector('#ma-uebertrag')?.addEventListener('click', () => uebertragSheet(uebertragJahr()));
  if (!tafel.eigen) return;
  view.querySelector('#ma-werkora')?.addEventListener('click', werkoraTeamHolen);
  view.querySelector('#ma-neu').addEventListener('click', () => mitarbeiterSheet(null, alle, { danach: (neu) => geheZu(`#/mitarbeiter/${encodeURIComponent(neu.id)}`) }));
}

const euro0 = (n) => formatEuro(Number(n) || 0);
// Jahr, dessen Resturlaub übertragen wird: bis Juni das Vorjahr, danach das laufende
const uebertragJahr = () => { const h = heuteIso(); return Number(h.slice(0, 4)) - (h.slice(5, 7) <= '06' ? 1 : 0); };
const tageText = (n) => `${String(Math.round(n * 10) / 10).replace('.', ',')} ${Math.abs(n) === 1 ? 'Tag' : 'Tage'}`;
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** Mitarbeiter mit Akte: mit Werkora Stammdaten von dort, Akte aus Berger KI (gleiche ID). */
/** Umstieg: Werkoras Mitarbeiter, Plantafel-Termine und Zeiterfassung nach Berger KI kopieren. */
async function werkoraTeamHolen() {
  try {
    toast('Lade aus Werkora …');
    const [oeff, voll, termine, zeiten, eigenMa, eigenT, eigenZ] = await Promise.all([
      werkora.listeOderLeer('mitarbeiterOeffentlich'), werkora.listeOderLeer('mitarbeiter'), werkora.listeOderLeer('termine'), werkora.listeOderLeer('zeiterfassung'),
      store.list('mitarbeiter'), store.list('termine'), store.list('zeiten'),
    ]);
    const ma = [...voll, ...oeff.filter((o) => !voll.some((v) => v.id === o.id))].map((m) => ({ ...m, ...(oeff.find((o) => o.id === m.id) || {}) }));
    const neu = werkoraTeamUebernahme({ mitarbeiter: ma, termine, zeiten }, { mitarbeiter: eigenMa, termine: eigenT, zeiten: eigenZ }, { wochenStart });
    const zahl = neu.mitarbeiter.length + neu.termine.length + neu.zeiten.length;
    if (!zahl) { toast('Alles aus Werkora ist schon übernommen.', 'ok'); return; }
    if (!(await bestaetigen(`Aus Werkora übernehmen: ${neu.mitarbeiter.length} Mitarbeiter, ${neu.termine.length} Termine, ${neu.zeiten.length} Zeiteinträge. In Werkora bleibt alles unverändert.`, { ja: 'Übernehmen', gefahr: false }))) return;
    let n = 0;
    for (const [samm, liste] of [['mitarbeiter', neu.mitarbeiter], ['termine', neu.termine], ['zeiten', neu.zeiten]]) {
      for (const d of liste) {
        await store.put(samm, d);
        if (++n % 25 === 0) toast(`Wird übernommen … ${n} von ${zahl}`);
      }
    }
    toast(`Übernommen: ${neu.mitarbeiter.length} Mitarbeiter, ${neu.termine.length} Termine, ${neu.zeiten.length} Zeiten`, 'ok');
    route();
  } catch (err) { toast(err.message || String(err), 'fehler'); }
}

async function ladeMitarbeiter(id) {
  const [alle, eigen] = await Promise.all([tafel.mitarbeiter(), store.get('mitarbeiter', id)]);
  const basis = alle.find((m) => m.id === id);
  if (!basis && !eigen) return { m: null, alle };
  return { m: tafel.eigen ? { ...(eigen || {}), ...(basis || {}) } : { ...(eigen || {}), ...(basis || {}), ...(eigen?.wochenstunden !== undefined && eigen?.wochenstunden !== '' ? { wochenstunden: eigen.wochenstunden } : {}) }, eigen, alle };
}

/** Speichert Akte-Felder; mit Werkora als eigener Datensatz mit gleicher ID. */
async function speichereAkte(m, eigen, aenderung) {
  const basis = eigen || { id: m.id, name: m.name, farbe: m.farbe || '', nurAkte: !tafel.eigen, erstelltAm: new Date().toISOString() };
  const neu = { ...basis, ...aenderung, id: m.id, name: tafel.eigen ? (aenderung.name ?? basis.name) : m.name };
  await store.put('mitarbeiter', neu);
  await spiegleUrlaub({ ...m, ...neu });
  return neu;
}

// ---------------------------------------------------------------------------
// Urlaub: Anträge aus der Mitarbeiter-App, Urlaubsstand für die App, Übertrag
// ---------------------------------------------------------------------------
const tageZahl = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const antragZeitraum = (a) => `${zeitraumText(a, formatDatum)}${a.halb ? ' (halber Tag)' : ''}`;

/** Urlaubsstand (ohne Lohn- und Personaldaten) für die Mitarbeiter-App schreiben. */
async function spiegleUrlaub(m, vorhanden = undefined) {
  if (!m?.id) return;
  try {
    const neu = urlaubSpiegel(m, { land: betrieb?.bundesland || 'NW' });
    const alt = vorhanden !== undefined ? vorhanden : await store.get('urlaubskonten', m.id).catch(() => null);
    if (!spiegelGleich(alt, neu)) await store.put('urlaubskonten', neu);
  } catch (err) { console.warn('Urlaubsstand:', err?.message || err); }
}

/** Einmal je Sitzung: Urlaubsstand aller Mitarbeiter abgleichen (z. B. nach Änderungen vor diesem Stand). */
let urlaubAbgleichGelaufen = false;
async function urlaubAbgleich() {
  if (urlaubAbgleichGelaufen || mitarbeiterModus) return;
  urlaubAbgleichGelaufen = true;
  try {
    const [ma, staende] = await Promise.all([store.list('mitarbeiter'), store.list('urlaubskonten').catch(() => [])]);
    const nachId = new Map(staende.map((x) => [x.id, x]));
    for (const m of ma) await spiegleUrlaub(m, nachId.get(m.id) || null);
    for (const x of staende) if (!ma.some((m) => m.id === x.id)) await store.remove('urlaubskonten', x.id).catch(() => {});
  } catch (err) { urlaubAbgleichGelaufen = false; console.warn('Urlaubsabgleich:', err?.message || err); }
}

/** Offene Urlaubsanträge (optional nur eines Mitarbeiters) als Karte; mit verlauf auch die letzten entschiedenen. */
async function zeigeUrlaubAntraege(box, { mitarbeiterId = '', verlauf = false } = {}) {
  if (!box) return;
  const alle = (await store.list('urlaubsantraege').catch(() => [])).filter((a) => !a._geloescht && (!mitarbeiterId || a.mitarbeiterId === mitarbeiterId));
  const offen = alle.filter((a) => a.status === 'offen').sort((a, b) => a.von.localeCompare(b.von));
  const fertig = verlauf ? alle.filter((a) => a.status !== 'offen').sort((a, b) => b.von.localeCompare(a.von)).slice(0, 5) : [];
  if (!box.isConnected) return;
  const marke = { genehmigt: 'ok', abgelehnt: 'rot', zurueckgezogen: 'grau' };
  box.innerHTML = offen.length || fertig.length ? `
    <h2 class="h2">🌴 Urlaubsanträge ${offen.length ? `<small>${offen.length} offen</small>` : ''}</h2>
    <div class="karte">${[...offen, ...fertig].map((a) => `<button type="button" class="zeile" data-antrag="${esc(a.id)}" ${a.status === 'offen' ? '' : 'disabled'}>
      <span class="zeile-main"><span class="zeile-titel">${mitarbeiterId ? '' : `${esc(a.name || 'Mitarbeiter')}: `}${esc(antragZeitraum(a))}</span>
      <span class="zeile-sub">${esc([`${tageZahl(a.tage)} ${a.tage === 1 ? 'Arbeitstag' : 'Arbeitstage'}`, a.notiz, a.antwort ? `Antwort: ${a.antwort}` : ''].filter(Boolean).join(' · '))}</span></span>
      ${a.status === 'offen' ? '<span class="btn klein">Entscheiden</span>' : `<span class="marke ${marke[a.status] || 'grau'}">${esc(ANTRAG_STATUS[a.status] || a.status)}</span>`}</button>`).join('')}</div>` : '';
  box.querySelectorAll('[data-antrag]').forEach((b) => b.addEventListener('click', () => antragSheet(alle.find((a) => a.id === b.dataset.antrag))));
}

async function antragSheet(a) {
  if (!a || a.status !== 'offen') return;
  const { m, eigen } = await ladeMitarbeiter(a.mitarbeiterId);
  const jahr = Number(a.von.slice(0, 4));
  const land = betrieb.bundesland || 'NW';
  const vorher = m ? urlaubskonto(m, jahr, { heute: heuteIso(), land }) : null;
  const ueberschneidung = m ? (m.abwesenheiten || []).filter((x) => x.von <= a.bis && a.von <= x.bis && x.id !== a.id) : [];
  const s = sheet(`<h3>🌴 Urlaubsantrag · ${esc(a.name || m?.name || '')}</h3>
    <p><b>${esc(antragZeitraum(a))}</b> · ${esc(tageZahl(a.tage))} ${a.tage === 1 ? 'Arbeitstag' : 'Arbeitstage'}</p>
    ${a.notiz ? `<p class="mute">„${esc(a.notiz)}“</p>` : ''}
    ${vorher ? `<p class="mute klein">Resturlaub ${jahr}: ${esc(tageZahl(vorher.rest))} Tage, danach ${esc(tageZahl(vorher.rest - a.tage))} Tage${vorher.rest - a.tage < 0 ? ' – <b class="rot">mehr als vorhanden</b>' : ''}.</p>` : '<p class="fehler">Mitarbeiter nicht gefunden.</p>'}
    ${ueberschneidung.length ? `<p class="hinweis-band">Schon eingetragen in diesem Zeitraum: ${esc(ueberschneidung.map((x) => `${ABWESENHEITEN.find(([k]) => k === x.art)?.[1] || x.art} ${formatDatum(x.von)}`).join(', '))}</p>` : ''}
    <label class="feld"><span>Antwort an ${esc(a.name || 'den Mitarbeiter')} (optional)</span><input id="an-antwort" maxlength="300" placeholder="z. B. Geht klar / Bitte eine Woche später"></label>
    <div class="reihe"><button type="button" class="btn" id="an-ja" ${m ? '' : 'disabled'}>✓ Genehmigen</button><button type="button" class="btn gefahr" id="an-nein">✕ Ablehnen</button></div>
    <p class="mute klein">Genehmigter Urlaub steht danach in der Akte und auf der Plantafel. ${esc(a.name || 'Der Mitarbeiter')} bekommt eine Benachrichtigung, wenn sie in der App eingeschaltet ist.</p>`);
  const entscheide = async (status) => {
    try {
      const antwort = s.querySelector('#an-antwort').value;
      const neu = entscheideAntrag(a, status, { antwort, von: meinName() });
      if (status === 'genehmigt') await speichereAkte(m, eigen, { abwesenheiten: urlaubInAkte(m.abwesenheiten || [], neu) });
      await store.put('urlaubsantraege', neu);
      pushMelde('einplanung', {
        titel: status === 'genehmigt' ? '🌴 Urlaub genehmigt' : '🌴 Urlaub abgelehnt',
        text: `${antragZeitraum(a)}${neu.antwort ? ` – ${neu.antwort}` : ''}`, url: '#/urlaub', mitarbeiterIds: [a.mitarbeiterId],
      });
      toast(status === 'genehmigt' ? 'Urlaub genehmigt und eingetragen' : 'Antrag abgelehnt', 'ok');
      schliesseSheet();
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  };
  s.querySelector('#an-ja').addEventListener('click', () => entscheide('genehmigt'));
  s.querySelector('#an-nein').addEventListener('click', () => entscheide('abgelehnt'));
}

/** Resturlaub eines Jahres für alle ins Folgejahr übertragen (Vorschlag, je Mitarbeiter änderbar). */
async function uebertragSheet(jahr) {
  const ma = (await store.list('mitarbeiter')).filter((m) => !m._geloescht);
  const land = betrieb.bundesland || 'NW';
  const vorschlag = uebertragVorschlag(ma, jahr, { land });
  if (!vorschlag.length) { toast('Keine Mitarbeiter mit Urlaubsanspruch – bitte zuerst in der Akte unter „Vertrag“ eintragen.'); return; }
  const s = sheet(`<h3>Resturlaub ${jahr} → ${jahr + 1}</h3>
    <p class="mute klein">Vorschlag: Rest aus ${jahr} (nicht genommener und nicht geplanter Urlaub). Werte kannst du ändern, z. B. wenn ihr eine Obergrenze habt. Übertragener Urlaub verfällt nach dem Bundesurlaubsgesetz in der Regel am 31. März, wenn ihr rechtzeitig darauf hingewiesen habt – das prüft die App nicht.</p>
    <form id="ueb"><div class="karte">${vorschlag.map((v) => `<label class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(v.name)}</span><span class="zeile-sub">Rest ${jahr}: ${esc(tageZahl(v.rest))} Tage${v.vorhanden !== null ? ` · bisher eingetragen: ${esc(tageZahl(v.vorhanden))}` : ''}</span></span>
      <input name="${esc(v.id)}" inputmode="decimal" value="${esc(tageZahl(v.vorhanden ?? v.rest))}" style="width:5.5em;text-align:right" aria-label="Übertrag ${esc(v.name)}"></label>`).join('')}</div>
      <button class="btn block" type="submit" style="margin-top:12px">Übertrag für ${jahr + 1} speichern</button></form>`);
  s.querySelector('#ueb').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const fd = formularDaten(e.target);
      const neu = vorschlag.map((v) => { const m = ma.find((x) => x.id === v.id); return [m, mitUebertrag(m, jahr + 1, fd[v.id])]; });
      for (const [m, urlaubUebertrag] of neu) await speichereAkte(m, m, { urlaubUebertrag });
      toast(`Resturlaub nach ${jahr + 1} übertragen`, 'ok');
      schliesseSheet();
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

/** Übertrag eines Mitarbeiters für ein Jahr einzeln ändern (Akte). */
function uebertragEinzeln(m, eigen, jahr) {
  const s = sheet(`<h3>Übertrag aus ${jahr - 1} · ${esc(m.name)}</h3>
    <form id="ue1"><label class="feld"><span>Tage (halbe Tage erlaubt)</span><input name="tage" inputmode="decimal" value="${esc(tageZahl(Number(m.urlaubUebertrag?.[String(jahr)]) || 0))}"></label>
    <button class="btn block" type="submit">Speichern</button></form>`);
  s.querySelector('#ue1').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await speichereAkte(m, eigen, { urlaubUebertrag: mitUebertrag(m, jahr, formularDaten(e.target).tage) });
      toast('Gespeichert', 'ok');
      schliesseSheet();
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

async function renderMitarbeiterAkte(id) {
  const { m, eigen, alle } = await ladeMitarbeiter(id);
  if (!m) { view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter' })}<div class="leer"><p>Mitarbeiter nicht gefunden.</p></div>`; return; }
  const heute = heuteIso();
  const jahr = Number(heute.slice(0, 4));
  const [zeiten, freigaben, akte] = await Promise.all([zeitQuelle.liste().catch(() => []), store.list('freigaben').catch(() => []), store.list('akte')]);
  const monate = Array.from({ length: 6 }, (_, i) => { const d = new Date(Date.UTC(jahr, Number(heute.slice(5, 7)) - 1 - i, 1)); return d.toISOString().slice(0, 7); });
  const land = betrieb.bundesland || 'NW';
  const stunden = monate.filter((mo, i) => i === 0 || !m.eintrittsdatum || `${mo}-31` >= m.eintrittsdatum).map((mo) => monatsStunden(m, zeiten, { monat: mo, heute, land }));
  const jetzt = stunden[0];
  const konto = zeitkonto(freigaben, m.id);
  const urlaub = urlaubskonto(m, jahr, { heute, land });
  const abw = [...(m.abwesenheiten || [])].sort((a, b) => b.von.localeCompare(a.von));
  const eintraege = akteFuerMitarbeiter(akte, m.id);
  const art = (liste, k) => liste.find(([x]) => x === k)?.[1] || '';
  const feld = (l, w) => (w === '' || w == null ? '' : `<div class="zeile ma-feld"><span class="zeile-main"><span class="zeile-sub">${esc(l)}</span><span class="zeile-titel">${esc(w)}</span></span></div>`);
  const block = (titel, felder, knopf) => {
    const inhalt = felder.filter(Boolean).join('');
    return `<h2 class="h2">${titel}</h2><div class="karte">${inhalt || '<p class="mute klein" style="padding:10px 0">Noch nichts eingetragen.</p>'}</div>${knopf}`;
  };
  const anschrift = [m.strasse, [m.plz, m.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const monatName = (mo) => `${MONATE[Number(mo.slice(5, 7)) - 1]} ${mo.slice(0, 4)}`;
  view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter' })}
    <h1 class="h1 h1-detail"><span class="ma-punkt gross" style="background:${esc(m.farbe || '#94a3b8')}"></span> ${esc(m.name)}</h1>
    <p class="mute" style="margin-top:-6px">${esc([m.funktion, m.personalnummer ? `Personal-Nr. ${m.personalnummer}` : '', m.ausgeschieden ? 'ausgeschieden' : ''].filter(Boolean).join(' · ') || ' ')}</p>
    ${tafel.eigen ? '<button type="button" class="btn sekundaer klein" id="ma-bearbeiten">✎ Name, Kontakt, Farbe</button>' : ''}

    <div class="kacheln ma-kacheln">
      <div class="kachel"><b>${esc(stundenText(jetzt.ist))}</b><span class="kachel-sub">${esc(MONATE[Number(jetzt.monat.slice(5, 7)) - 1])}${jetzt.mitSoll ? ` · Soll ${esc(stundenText(jetzt.soll))}` : ''}</span></div>
      <div class="kachel"><b class="${konto.saldo < 0 ? 'rot' : ''}">${esc(stundenText(konto.saldo, { vorzeichen: true }))}</b><span class="kachel-sub">Zeitkonto (${konto.wochen} freigegebene Wochen)</span></div>
      <div class="kachel"><b class="${urlaub.rest < 0 ? 'rot' : ''}">${esc(tageText(urlaub.rest))}</b><span class="kachel-sub">Resturlaub ${jahr} (von ${esc(tageText(urlaub.anspruch + urlaub.uebertrag))}${urlaub.uebertrag ? `, davon ${esc(tageText(urlaub.uebertrag))} aus ${jahr - 1}` : ''})</span></div>
    </div>

    <h2 class="h2">Stunden je Monat</h2>
    <div class="karte tabelle-karte"><table class="ma-stunden">
      <thead><tr><th>Monat</th><th>Ist</th><th>Soll</th><th>Saldo</th><th>Abwesend</th></tr></thead>
      <tbody>${stunden.map((s) => `<tr><td>${esc(monatName(s.monat))}</td><td>${esc(stundenText(s.ist))}</td><td>${s.mitSoll ? esc(stundenText(s.soll)) : '–'}</td><td class="${s.mitSoll && s.saldo < 0 ? 'rot' : ''}">${s.mitSoll ? esc(stundenText(s.saldo, { vorzeichen: true })) : '–'}</td><td>${esc([...Object.entries(s.abwesenheit).map(([k, n]) => `${art(ABWESENHEITEN, k)} ${String(n).replace('.', ',')}`), s.feiertage ? `Feiertag ${s.feiertage}` : ''].filter(Boolean).join(', ') || '–')}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="mute klein">Soll bis heute aus Wochenstunden und Arbeitstagen; Urlaub und Krankheit zählen als erfüllt, Feiertage (${esc(BUNDESLAENDER.find(([k]) => k === land)?.[1] || land)}) sind abgezogen. Ist aus der Zeiterfassung${tafel.eigen ? '' : ' (Werkora)'}. <a href="#/team/zeiten">Zeiten ansehen</a></p>

    <div id="urlaub-antraege"></div>
    <h2 class="h2">Urlaub & Abwesenheit <small>${abw.length || ''}</small></h2>
    <p class="mute klein" style="margin-top:-6px">${jahr}: Anspruch ${esc(tageText(urlaub.anspruch))}, Übertrag aus ${jahr - 1} ${esc(tageText(urlaub.uebertrag))} <button type="button" class="link-knopf" id="ueb-einzeln">ändern</button>, genommen ${esc(tageText(urlaub.genommen))}, geplant ${esc(tageText(urlaub.geplant))}, Rest ${esc(tageText(urlaub.rest))}</p>
    ${abw.length ? `<div class="karte">${abw.slice(0, 30).map((a) => `<button type="button" class="zeile" data-abw="${esc(a.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(art(ABWESENHEITEN, a.art))}${a.halb ? ' (halber Tag)' : ''}</span><span class="zeile-sub">${esc(a.von === a.bis ? formatDatum(a.von) : `${formatDatum(a.von)} – ${formatDatum(a.bis)}`)}${a.notiz ? ` · ${esc(a.notiz)}` : ''}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : ''}
    <button type="button" class="btn sekundaer block" id="abw-neu" style="margin-top:10px">＋ Urlaub, Krankheit … eintragen</button>

    ${block('Vertrag', [
      feld('Vertragsart', art(VERTRAGSARTEN, m.vertragsart)),
      feld('Eintritt', m.eintrittsdatum ? formatDatum(m.eintrittsdatum) : ''),
      feld('Befristet bis', m.befristetBis ? formatDatum(m.befristetBis) : ''),
      feld('Probezeit bis', m.probezeitBis ? formatDatum(m.probezeitBis) : ''),
      feld('Wochenstunden', m.wochenstunden !== '' && m.wochenstunden != null ? `${String(m.wochenstunden).replace('.', ',')} Std. an ${m.arbeitstage || 5} Tagen` : ''),
      feld('Urlaubsanspruch', m.urlaubstage ? `${m.urlaubstage} Tage pro Jahr` : ''),
      feld(art(LOHNARTEN, m.lohnart) || 'Lohn', m.lohn !== '' && m.lohn != null ? `${euro0(m.lohn)}${m.lohnart === 'stunde' ? ' pro Stunde' : m.lohnart === 'monat' ? ' im Monat' : ''} brutto` : ''),
      feld('Kündigungsfrist', m.kuendigungsfrist),
      feld('Austritt', m.austrittsdatum ? formatDatum(m.austrittsdatum) : ''),
    ], '<button type="button" class="btn sekundaer block" data-akte-teil="vertrag" style="margin-top:10px">✎ Vertrag bearbeiten</button>')}

    ${block('Persönliche Daten', [
      feld('Geburtsdatum', m.geburtsdatum ? formatDatum(m.geburtsdatum) : ''),
      feld('Anschrift', anschrift),
      feld('Telefon', m.telefon), feld('E-Mail', m.email),
      feld('Notfallkontakt', [m.notfallName, m.notfallTelefon].filter(Boolean).join(' · ')),
      feld('Führerschein', m.fuehrerschein),
      feld('Qualifikationen', m.qualifikationen),
    ], '<button type="button" class="btn sekundaer block" data-akte-teil="person" style="margin-top:10px">✎ Persönliche Daten bearbeiten</button>')}

    ${block('Lohnabrechnung', [
      feld('Steuer-ID', m.steuerId), feld('Steuerklasse', m.steuerklasse),
      feld('Sozialversicherungs-Nr.', m.svNummer), feld('Krankenkasse', m.krankenkasse),
      feld('IBAN', m.iban),
    ], '<p class="mute klein" style="margin-top:6px">Nur für Inhaber und Büro sichtbar, nicht in der Mitarbeiter-App.</p><button type="button" class="btn sekundaer block" data-akte-teil="lohn" style="margin-top:6px">✎ Lohndaten bearbeiten</button>')}

    ${m.notizen ? `<h2 class="h2">Notizen</h2><p class="text">${esc(m.notizen)}</p>` : ''}
    ${akteAbschnitt(eintraege, { leer: 'Noch nichts abgelegt – z. B. Arbeitsvertrag, Zeugnisse, Führerschein- oder Schulungsnachweise, Krankmeldungen.' })}`;

  view.querySelector('#ma-bearbeiten')?.addEventListener('click', () => mitarbeiterSheet(eigen || m, alle));
  view.querySelectorAll('[data-akte-teil]').forEach((b) => b.addEventListener('click', () => akteSheet(m, eigen, b.dataset.akteTeil)));
  view.querySelector('#abw-neu').addEventListener('click', () => abwesenheitSheet(m, eigen, null));
  view.querySelector('#ueb-einzeln').addEventListener('click', () => uebertragEinzeln(m, eigen, jahr));
  zeigeUrlaubAntraege(view.querySelector('#urlaub-antraege'), { mitarbeiterId: m.id, verlauf: true }).catch(() => {});
  view.querySelectorAll('[data-abw]').forEach((b) => b.addEventListener('click', () => abwesenheitSheet(m, eigen, (m.abwesenheiten || []).find((a) => a.id === b.dataset.abw))));
  bindeAkte(eintraege, { mitarbeiterId: m.id });
}

function akteSheet(m, eigen, teil) {
  const t = (name, label, attrs = '') => `<label class="feld"><span>${label}</span><input name="${name}" value="${esc(m[name] ?? '')}" ${attrs}></label>`;
  const d = (name, label) => `<label class="feld"><span>${label}</span><input name="${name}" type="date" value="${esc(m[name] || '')}"></label>`;
  const sel = (name, label, liste) => `<label class="feld"><span>${label}</span><select name="${name}"><option value="">–</option>${liste.map(([k, l]) => `<option value="${k}" ${m[name] === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  const inhalt = {
    vertrag: ['Vertrag', `${sel('vertragsart', 'Vertragsart', VERTRAGSARTEN)}
      <div class="reihe">${d('eintrittsdatum', 'Eintritt')}${d('befristetBis', 'Befristet bis')}</div>
      <div class="reihe">${d('probezeitBis', 'Probezeit bis')}${d('austrittsdatum', 'Austritt')}</div>
      <div class="reihe">${t('wochenstunden', 'Wochenstunden', 'inputmode="decimal" placeholder="40"')}${t('arbeitstage', 'Arbeitstage pro Woche', 'inputmode="numeric" placeholder="5"')}</div>
      <div class="reihe">${sel('lohnart', 'Lohnart', LOHNARTEN)}${t('lohn', 'Lohn brutto (€)', 'inputmode="decimal"')}</div>
      <div class="reihe">${t('urlaubstage', 'Urlaubstage pro Jahr', 'inputmode="decimal" placeholder="30"')}${t('kuendigungsfrist', 'Kündigungsfrist', 'placeholder="z. B. 4 Wochen zum Monatsende"')}</div>`],
    person: ['Persönliche Daten', `${t('personalnummer', 'Personalnummer')}${d('geburtsdatum', 'Geburtsdatum')}
      ${t('strasse', 'Straße und Hausnummer', 'autocomplete="off"')}
      <div class="reihe">${t('plz', 'PLZ', 'inputmode="numeric"')}${t('ort', 'Ort')}</div>
      <div class="reihe">${t('notfallName', 'Notfallkontakt')}${t('notfallTelefon', 'Telefon Notfall', 'type="tel"')}</div>
      ${t('fuehrerschein', 'Führerscheinklassen', 'placeholder="z. B. B, BE, C1"')}
      <label class="feld"><span>Qualifikationen, Schulungen</span><textarea name="qualifikationen" rows="3" placeholder="z. B. Elektrofachkraft, Arbeiten unter Spannung, Ersthelfer bis 03/2027">${esc(m.qualifikationen || '')}</textarea></label>
      <label class="feld"><span>Notizen</span><textarea name="notizen" rows="3">${esc(m.notizen || '')}</textarea></label>`],
    lohn: ['Lohnabrechnung', `${t('steuerId', 'Steuer-ID', 'inputmode="numeric" autocomplete="off"')}
      <div class="reihe">${t('steuerklasse', 'Steuerklasse', 'placeholder="z. B. 1"')}${t('krankenkasse', 'Krankenkasse')}</div>
      ${t('svNummer', 'Sozialversicherungs-Nr.', 'autocomplete="off"')}
      ${t('iban', 'IBAN', 'autocomplete="off"')}`],
  }[teil];
  const s = sheet(`<h3>${inhalt[0]} · ${esc(m.name)}</h3><form id="akf">${inhalt[1]}<button class="btn block" type="submit">Speichern</button></form>`);
  s.querySelector('#akf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const fd = formularDaten(e.target);
      const daten = mitarbeiterAkte(fd, { alt: m });
      await speichereAkte(m, eigen, { ...Object.fromEntries(Object.keys(fd).map((k) => [k, daten[k]])), aktualisiertAm: daten.aktualisiertAm });
      toast('Gespeichert', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function abwesenheitSheet(m, eigen, a) {
  const s = sheet(`<h3>${a ? 'Abwesenheit' : 'Abwesenheit eintragen'} · ${esc(m.name)}</h3>
    <form id="abf">
      <label class="feld"><span>Art</span><select name="art">${ABWESENHEITEN.map(([k, l]) => `<option value="${k}" ${(a?.art || 'urlaub') === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <div class="reihe">
        <label class="feld"><span>Von</span><input name="von" type="date" required value="${esc(a?.von || heuteIso())}"></label>
        <label class="feld"><span>Bis</span><input name="bis" type="date" value="${esc(a?.bis || '')}"></label>
      </div>
      <label class="check"><input type="checkbox" name="halb" ${a?.halb ? 'checked' : ''}> <span>Halber Tag (nur bei einem Tag)</span></label>
      <label class="feld"><span>Notiz</span><input name="notiz" maxlength="200" value="${esc(a?.notiz || '')}" placeholder="z. B. AU liegt vor"></label>
      <button class="btn block" type="submit">Speichern</button>
    </form>
    ${a ? '<button type="button" class="btn gefahr block" id="abw-weg" style="margin-top:10px">Löschen</button>' : ''}`);
  const liste = () => [...(m.abwesenheiten || [])];
  s.querySelector('#abf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const fd = formularDaten(e.target);
      const neu = abwesenheit({ ...fd, halb: !!e.target.halb.checked }, { id: a?.id || uid() });
      const abwesenheiten = a ? liste().map((x) => (x.id === a.id ? neu : x)) : [...liste(), neu];
      await speichereAkte(m, eigen, { abwesenheiten });
      toast('Gespeichert', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#abw-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Abwesenheit löschen?', { ja: 'Löschen' }))) return;
    await speichereAkte(m, eigen, { abwesenheiten: liste().filter((x) => x.id !== a.id) });
    route({ scroll: window.scrollY });
  });
}

function mitarbeiterSheet(m, alle, { danach = null } = {}) {
  const farbe = m?.farbe || freieFarbe(alle);
  const s = sheet(`
    <h3>${m ? 'Mitarbeiter bearbeiten' : 'Neuer Mitarbeiter'}</h3>
    <form id="maf">
      <label class="feld"><span>Name *</span><input name="name" value="${esc(m?.name || '')}" required autocomplete="off"></label>
      <label class="feld"><span>Funktion</span><input name="funktion" value="${esc(m?.funktion || '')}" placeholder="z. B. Geselle, Monteur, Azubi" list="ma-funktionen"></label>
      <datalist id="ma-funktionen">${['Meister', 'Geselle', 'Monteur', 'Helfer', 'Azubi', 'Büro'].map((x) => `<option value="${x}">`).join('')}</datalist>
      <div class="reihe">
        <label class="feld"><span>Telefon</span><input name="telefon" type="tel" value="${esc(m?.telefon || '')}"></label>
        <label class="feld"><span>E-Mail</span><input name="email" type="email" value="${esc(m?.email || '')}"></label>
      </div>
      <div class="label">Farbe auf der Plantafel</div>
      <div class="farb-wahl" role="radiogroup" aria-label="Farbe">${MA_FARBEN.map((f) => `<label><input type="radio" name="farbe" value="${f}" ${f === farbe ? 'checked' : ''}><span style="background:${f}"></span></label>`).join('')}</div>
      <div class="reihe">
        <label class="feld"><span>Wochenstunden</span><input name="wochenstunden" inputmode="decimal" value="${esc(m?.wochenstunden ?? '')}" placeholder="40"></label>
        <label class="feld"><span>Ausgeschieden zum</span><input name="austrittsdatum" type="date" value="${esc(m?.austrittsdatum || '')}"></label>
      </div>
      <button class="btn block" type="submit">Speichern</button>
    </form>
    ${m && eigenerTeamLogin() ? `<div class="label" style="margin-top:18px">App-Zugang</div>
      <div class="karte ma-zugang" id="ma-zugang"><p class="mute klein">Lade …</p></div>` : ''}
    ${m ? '<button type="button" class="btn gefahr block" id="ma-weg" style="margin-top:14px">Mitarbeiter löschen</button>' : ''}`);
  const zugang = s.querySelector('#ma-zugang');
  if (zugang) zeichneZugang(zugang, m).catch((err) => { zugang.innerHTML = `<p class="fehler">${esc(err.message || String(err))}</p>`; });
  s.querySelector('#maf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const neu = mitarbeiterDatensatz(formularDaten(e.target), { id: uid(), alt: m || {} });
      await store.put('mitarbeiter', neu);
      await spiegleUrlaub(neu);
      toast(m ? 'Gespeichert' : `${neu.name} angelegt`, 'ok');
      if (danach) { schliesseSheet(); danach(neu); } else route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#ma-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`${m.name} löschen? Die Termine bleiben erhalten, nur die Zuteilung zu ${m.name} wird entfernt. Wer nur nicht mehr da ist, bekommt besser ein Austrittsdatum.`, { ja: 'Löschen' }))) return;
    try {
      for (const t of ohneMitarbeiter(await tafel.termine(), m.id)) await tafel.schreibe(t);
      for (const p of (await store.list('projekte')).filter((x) => (x.mitarbeiterIds || []).includes(m.id))) {
        await speichereProjekt({ ...p, mitarbeiterIds: p.mitarbeiterIds.filter((id) => id !== m.id) });
      }
      if (eigenerTeamLogin()) {
        for (const k of (await teamKonten.konten().catch(() => [])).filter((x) => x.mitarbeiterId === m.id)) await teamKonten.entferneKonto(k.uid);
        for (const e of (await teamKonten.einladungen().catch(() => [])).filter((x) => x.mitarbeiterId === m.id && !x.eingeloestVon)) await teamKonten.entferneEinladung(e.code);
      }
      await store.remove('mitarbeiter', m.id);
      toast(`${m.name} gelöscht`, 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

/** App-Zugang eines Mitarbeiters: verbundene Konten, offene Einladungen, neue Einladung. */
async function zeichneZugang(box, m) {
  const [konten, einladungen] = await Promise.all([teamKonten.konten(), teamKonten.einladungen()]);
  if (!box.isConnected) return;
  const jetzt = new Date().toISOString();
  const meine = konten.filter((k) => k.mitarbeiterId === m.id);
  const offen = einladungen.filter((e) => e.mitarbeiterId === m.id && !e.eingeloestVon && String(e.ablaufAm) > jetzt);
  box.innerHTML = `
    ${meine.map((k) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">✓ ${esc(k.email || 'Konto verbunden')}</span><span class="zeile-sub">verbunden seit ${esc(formatDatum(String(k.seit).slice(0, 10)))}</span></span>
      <button type="button" class="btn klein sekundaer" data-konto-weg="${esc(k.uid)}">Entfernen</button></div>`).join('')}
    ${offen.map((e) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel einladung-code">${esc(codeAnzeige(e.code))}</span><span class="zeile-sub">Einladung · gültig bis ${esc(formatDatum(String(e.ablaufAm).slice(0, 10)))}</span></span>
      <button type="button" class="btn klein" data-teilen="${esc(e.code)}">Senden</button><button type="button" class="btn klein sekundaer" data-einl-weg="${esc(e.code)}" aria-label="Einladung zurückziehen">✕</button></div>`).join('')}
    ${meine.length || offen.length ? '' : `<p class="mute klein">${esc(m.name)} hat noch keinen Zugang. Mit einer Einladung legt ${esc(m.name)} ein eigenes Konto an und sieht dann in der App nur die zugeteilten Baustellen und Termine (ohne Preise) und erfasst die Arbeitszeit.</p>`}
    <button type="button" class="btn sekundaer block" id="einladen" style="margin-top:8px">${offen.length ? 'Neuen Code erstellen' : '✉ Einladung erstellen'}</button>`;
  const neu = () => zeichneZugang(box, m);
  const teilen = async (code) => {
    const link = `${location.origin}${location.pathname}?einladung=${code}`;
    const text = `Hallo ${m.name}, hier ist dein Zugang zur App von ${betrieb.firmenname || 'uns'}: ${link}\nMelde dich mit deiner E-Mail an (oder lege ein Konto an). Falls nach dem Code gefragt wird: ${codeAnzeige(code)}. Der Code gilt ${EINLADUNG_TAGE} Tage und nur einmal.`;
    if (navigator.share) {
      try { await navigator.share({ title: 'Einladung zur App', text }); return; } catch (err) { if (err?.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); toast('Einladung kopiert – jetzt per WhatsApp oder E-Mail schicken', 'ok'); } catch { toast(`Code: ${codeAnzeige(code)}`, 'ok'); }
  };
  box.querySelector('#einladen').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    try {
      const code = einladungsCode();
      await teamKonten.einladen({ code, mitarbeiterId: m.id, name: m.name, tage: EINLADUNG_TAGE });
      await neu();
      await teilen(code);
    } catch (err) { toast(err.message, 'fehler'); neu(); }
  });
  box.querySelectorAll('[data-teilen]').forEach((b) => b.addEventListener('click', () => teilen(b.dataset.teilen)));
  box.querySelectorAll('[data-einl-weg]').forEach((b) => b.addEventListener('click', async () => {
    try { await teamKonten.entferneEinladung(b.dataset.einlWeg); neu(); } catch (err) { toast(err.message, 'fehler'); }
  }));
  box.querySelectorAll('[data-konto-weg]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await bestaetigen(`Zugang von ${m.name} entfernen? Das Konto sieht danach keine Baustellen und Zeiten dieses Betriebs mehr. Erfasste Zeiten bleiben erhalten.`, { ja: 'Entfernen' }))) return;
    try { await teamKonten.entferneKonto(b.dataset.kontoWeg); toast('Zugang entfernt', 'ok'); neu(); } catch (err) { toast(err.message, 'fehler'); }
  }));
}

async function teamPlanen(el) {
  const heute = heuteIso();
  const [wp, termine, kiP, wk, kk, ma] = await Promise.all([
    werkoraTeam() ? werkora.liste('projekte') : [], tafel.termine(), store.list('projekte'), werkoraTeam() ? werkora.kunden() : [], store.list('kunden'), tafel.mitarbeiter(),
  ]);
  const liste = warteschlange({ werkoraProjekte: wp, termine, kiProjekte: kiP, werkoraKunden: wk, kiKunden: kk, heute });
  const bis = plusTageIso(heute, 13);
  const auslastung = (mid) => termine.filter((t) => t.status !== 'storniert' && (t.mitarbeiterIds || []).includes(mid) && String(t.start).slice(0, 10) >= heute && String(t.start).slice(0, 10) <= bis).length;
  el.innerHTML = `
    <p class="mute">Aufträge, die angenommen sind, aber noch keinen Termin ab heute haben – älteste zuerst. Ein Termin landet direkt auf der ${tafel.name}${tafel.eigen ? ' (Übersicht)' : ''}.</p>
    ${liste.length ? `<div class="karte">${liste.map((a, i) => `
      <button type="button" class="zeile" data-planen="${i}">
        <span class="aufgabe-icon" aria-hidden="true">${a.quelle === 'ki' ? '🧮' : '🗂'}</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(a.titel)}</span><span class="zeile-sub">${esc([a.kunde, a.status, a.seit ? `seit ${formatDatum(a.seit)}` : ''].filter(Boolean).join(' · '))}</span></span>
        <span class="marke ${a.quelle === 'ki' ? '' : 'grau'}">${a.quelle === 'ki' ? 'Berger KI' : 'Werkora'}</span>
      </button>`).join('')}</div>` : '<div class="leer"><div class="leer-icon">✅</div><p>Alle angenommenen Aufträge haben einen Termin.</p></div>'}`;
  el.querySelectorAll('[data-planen]').forEach((b) => b.addEventListener('click', () => einplanenDialog(liste[Number(b.dataset.planen)], { ma, auslastung, kk })));
}

function naechsterWerktag(iso) {
  let t = plusTageIso(iso, 1);
  while ([0, 6].includes(new Date(`${t}T12:00:00`).getDay())) t = plusTageIso(t, 1);
  return t;
}

function einplanenDialog(a, { ma, auslastung, kk, vorgabe = {} }) {
  const s = sheet(`
    <h3>${a.quelle === 'frei' ? 'Freier Termin' : 'Einplanen'}</h3>
    ${a.quelle === 'frei' ? '' : `<p class="mute" style="margin-top:-8px">${esc([a.titel, a.kunde].filter(Boolean).join(' · '))}</p>`}
    <form id="ef">
      <label class="feld"><span>Titel auf der Plantafel</span><input name="titel" value="${esc(a.titel)}" placeholder="z. B. Besichtigung, Material holen" required></label>
      <div class="reihe">
        <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(vorgabe.datum || naechsterWerktag(heuteIso()))}" required></label>
        <label class="feld"><span>Beginn</span><input name="uhrzeit" type="time" value="07:30"></label>
      </div>
      <label class="feld"><span>Bis (bei mehreren Tagen)</span><input name="bisDatum" type="date"></label>
      <label class="feld"><span>Ort</span><input name="ort" value="${esc(a.ort)}"></label>
      <div class="label">Mitarbeiter</div>
      ${ma.length ? `<div class="karte ma-wahl">${ma.filter((m) => !m.ausgeschieden).sort((x, y) => x.name.localeCompare(y.name, 'de')).map((m) => {
        const n = auslastung(m.id);
        return `<label class="zeile check-zeile"><input type="checkbox" name="ma" value="${esc(m.id)}" ${(vorgabe.maIds || []).includes(m.id) ? 'checked' : ''}><span class="ma-punkt" style="background:${esc(m.farbe || '#94a3b8')}"></span><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}</span><span class="zeile-sub">${n ? `${n} Termin${n === 1 ? '' : 'e'} in den nächsten 14 Tagen` : 'frei in den nächsten 14 Tagen'}</span></span></label>`;
      }).join('')}</div>` : (tafel.eigen ? '<p class="mute">Noch keine Mitarbeiter angelegt – unter <a href="#/mitarbeiter">Menü › Mitarbeiter</a>.</p>' : '<p class="mute">In Werkora sind keine Mitarbeiter angelegt.</p>')}
      <label class="feld"><span>Notiz für das Team</span><textarea name="notizen" rows="2"></textarea></label>
      <button class="btn block" type="submit">In die Plantafel eintragen</button>
    </form>`);
  s.querySelector('#ef').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    const mitarbeiterIds = [...e.target.querySelectorAll('input[name="ma"]:checked')].map((c) => c.value);
    const knopf = e.target.querySelector('button[type="submit"]');
    knopf.disabled = true;
    try {
      const kiKunde = a.quelle === 'ki' ? kk.find((k) => k.id === a.kundeId) : null;
      const daten = {
        id: tafel.neueId(), titel: d.titel, datum: d.datum, uhrzeit: d.uhrzeit, bisDatum: d.bisDatum, ort: d.ort,
        mitarbeiterIds, notizen: [d.notizen, a.quelle === 'ki' && !tafel.eigen ? `Auftrag aus Berger KI: ${a.titel}` : ''].filter(Boolean).join('\n'),
      };
      const t = tafel.eigen
        ? tafelTermin({ ...daten, kundeId: kiKunde?.id || '', kiProjektId: a.quelle === 'ki' ? a.id : '' })
        : werkoraTermin({ ...daten, kundeId: a.quelle === 'werkora' ? a.kundeId : kiKunde?.werkoraId || '', projektId: a.quelle === 'werkora' ? a.id : '' });
      await tafel.schreibe(t);
      meldeEinplanung(mitarbeiterIds, { datum: d.datum, von: d.uhrzeit, titel: d.titel, ort: d.ort });
      if (a.quelle === 'ki') {
        const p = await store.get('projekte', a.id);
        const neu = termin({ id: uid(), datum: d.datum, von: d.uhrzeit, titel: d.titel, notiz: d.notizen });
        await speichereProjekt({ ...p, termine: [...(p.termine || []), { ...neu, [tafel.eigen ? 'tafelTerminId' : 'werkoraTerminId']: t.id }] });
      }
      toast(`Eingeplant am ${formatDatum(d.datum)}`, 'ok');
      route();
    } catch (err) { knopf.disabled = false; toast(err.message, 'fehler'); }
  });
  sheetZuRoute(s);
}

/**
 * Zeiteinträge: mit Werkora dessen Zeiterfassung (nur lesen), sonst Berger
 * KIs eigene Sammlung "zeiten" (Büro, Mitarbeiter-App, Stempeluhr).
 */
const zeitQuelle = {
  get eigen() { return !werkoraTeam(); },
  liste: async () => (werkoraTeam() ? werkora.liste('zeiterfassung') : (await store.list('zeiten')).filter((z) => !z._geloescht)),
  async projekte() {
    if (werkoraTeam()) return (await werkora.liste('projekte')).map((p) => ({ id: p.id, titel: p.titel || 'Projekt' }));
    return (await store.list('projekte')).filter((p) => !p.archiviert || p.mitarbeiterIds?.length).map((p) => ({ id: p.id, titel: anzeigeTitel(p), geaendertAm: p.geaendertAm || '' }));
  },
};

async function teamZeiten(el, wocheRoh) {
  const woche = /^\d{4}-\d{2}-\d{2}$/.test(wocheRoh || '') ? wochenStart(wocheRoh) : wochenStart(heuteIso());
  const [eintraege, ma, freigaben, projekte] = await Promise.all([zeitQuelle.liste(), tafel.mitarbeiter(), store.list('freigaben'), zeitQuelle.projekte()]);
  const zeilen = wochenZeiten({ eintraege, mitarbeiter: ma, freigaben, woche, land: betrieb.bundesland || 'NW' });
  const projektName = Object.fromEntries(projekte.map((p) => [p.id, p.titel]));
  const eigen = zeitQuelle.eigen;
  const uhrzeit = (iso) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const { kw, jahr } = kalenderwoche(woche);
  const WT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const STAND = { offen: ['warn', 'offen'], freigegeben: ['ok', 'freigegeben'], geaendert: ['rot', 'nach Freigabe geändert'] };
  const offen = zeilen.filter((z) => z.stand !== 'freigegeben' && z.eintraege.length);
  el.innerHTML = `
    <div class="woche-nav">
      <a class="rund" href="#/team/zeiten/${plusTageIso(woche, -7)}" aria-label="Vorige Woche">‹</a>
      <div><strong>KW ${kw}/${jahr}</strong><span class="mute">${esc(formatDatum(woche))} – ${esc(formatDatum(plusTageIso(woche, 6)))}</span></div>
      <a class="rund" href="#/team/zeiten/${plusTageIso(woche, 7)}" aria-label="Nächste Woche">›</a>
    </div>
    ${eigen ? `<button type="button" class="btn ${offen.length > 1 ? 'sekundaer ' : ''}block" id="zeit-erfassen" style="margin-bottom:10px">＋ Zeit erfassen</button>` : ''}
    ${offen.length > 1 ? `<button type="button" class="btn block" id="alle-frei" style="margin-bottom:14px">Alle ${offen.length} offenen Wochen freigeben</button>` : ''}
    ${zeilen.length ? zeilen.map((z) => {
      const konto = zeitkonto(freigaben, z.mitarbeiterId, { bisWoche: woche });
      const [cls, text] = STAND[z.stand];
      return `
      <div class="karte zeit-karte">
        <div class="zk-kopf"><span class="ma-punkt" style="background:${esc(z.farbe || '#94a3b8')}"></span><strong>${esc(z.name)}</strong><span class="marke ${cls}">${text}</span></div>
        <div class="zk-tage">${z.tage.map((t, i) => `<div class="${t.minuten ? '' : 'leer-tag'}"><span>${WT[i]}</span><b>${t.minuten ? esc(formatMenge(Math.round((t.minuten / 60) * 100) / 100)) : '–'}</b></div>`).join('')}</div>
        <div class="zk-summen">
          <span>Ist <b>${esc(stundenText(z.ist))}</b></span><span>Soll <b>${esc(stundenText(z.soll))}</b></span>
          <span>Woche <b class="${z.saldo < 0 ? 'rot' : ''}">${esc(stundenText(z.saldo, { vorzeichen: true }))}</b></span>
          <span>Zeitkonto <b class="${konto.saldo < 0 ? 'rot' : ''}">${esc(stundenText(konto.saldo, { vorzeichen: true }))}</b> <small class="mute">(${konto.wochen} Wo. freigegeben)</small></span>
        </div>
        ${z.eintraege.length ? `<details class="zk-details"><summary>${z.eintraege.length} Eintr${z.eintraege.length === 1 ? 'ag' : 'äge'}</summary>
          ${z.eintraege.map((e) => `<${eigen ? `button type="button" data-zeit-id="${esc(e.id)}"` : 'div'} class="zk-eintrag ${e.laeuft ? 'laeuft' : ''}"><span>${esc(formatDatum(e.datum))}${e.laeuft ? '' : e.startzeit ? ` ${esc(e.startzeit)}–${esc(e.endzeit || '')}` : ''}</span><span>${esc([e.laeuft ? `⏱ läuft seit ${uhrzeit(e.startAm)}` : '', projektName[e.projektId], e.taetigkeit, e.beschreibung, e.quelle === 'stempel' ? 'Stempeluhr' : e.quelle === 'mitarbeiter' ? 'vom Mitarbeiter' : ''].filter(Boolean).join(' · ') || '—')}</span><b>${e.laeuft ? '…' : `${esc(formatMenge(Math.round((Number(e.dauerMinuten) || 0) / 60 * 100) / 100))} h`}</b></${eigen ? 'button' : 'div'}>`).join('')}
        </details>` : '<p class="mute klein">Keine Zeiten in dieser Woche.</p>'}
        ${z.freigabe ? `<p class="mute klein">Freigegeben am ${esc(formatDatum(z.freigabe.freigegebenAm))}${z.stand === 'geaendert' ? ` – danach wurden Einträge ${eigen ? '' : 'in Werkora '}geändert.` : ''}</p>` : ''}
        <div class="zk-knoepfe">
          ${z.stand !== 'freigegeben' && z.eintraege.length ? `<button type="button" class="btn" data-frei="${esc(z.mitarbeiterId)}">${z.stand === 'geaendert' ? 'Erneut freigeben' : 'Woche freigeben'}</button>` : ''}
          ${z.freigabe ? `<button type="button" class="btn sekundaer" data-zurueck="${esc(z.freigabe.id)}">Freigabe zurücknehmen</button>` : ''}
        </div>
      </div>`;
    }).join('') : '<div class="leer"><p>Keine Mitarbeiter und keine Zeiten in dieser Woche.</p></div>'}
    <p class="mute klein">${eigen
      ? 'Soll = Wochenstunden des Mitarbeiters (Menü › Mitarbeiter, ohne Angabe 40 Std.). Mitarbeiter mit App-Zugang stempeln selbst oder tragen nach; freigegebene Wochen können sie nicht mehr ändern. Urlaub, Feiertage und Krankheit als Zeit mit Tätigkeit „Urlaub“ usw. erfassen.'
      : 'Soll = Wochenstunden aus Werkora (ohne Angabe 40 Std.). Feiertage, Urlaub und Krankheit bitte in Werkora als Zeit erfassen. Die Werkora-Einträge selbst werden nicht verändert.'}</p>`;
  const gib = async (z) => store.put('freigaben', freigabe(z, { woche, uid: nutzer.uid }));
  el.querySelectorAll('[data-frei]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try { await gib(zeilen.find((z) => z.mitarbeiterId === b.dataset.frei)); toast('Woche freigegeben', 'ok'); route(); } catch (err) { b.disabled = false; toast(err.message, 'fehler'); }
  }));
  el.querySelector('#alle-frei')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`${offen.length} Wochen freigeben (${offen.map((z) => z.name).join(', ')})?`, { ja: 'Freigeben', gefahr: false }))) return;
    try { for (const z of offen) await gib(z); toast('Wochen freigegeben', 'ok'); route(); } catch (err) { toast(err.message, 'fehler'); }
  });
  el.querySelectorAll('[data-zurueck]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await bestaetigen('Freigabe dieser Woche zurücknehmen? Das Zeitkonto wird neu berechnet.', { ja: 'Zurücknehmen' }))) return;
    await store.remove('freigaben', b.dataset.zurueck);
    route();
  }));
  if (!eigen) return;
  const aktiveMa = ma.filter((m) => !m.ausgeschieden);
  el.querySelector('#zeit-erfassen')?.addEventListener('click', () => zeitSheet(null, { ma: aktiveMa, projekte, woche }));
  el.querySelectorAll('[data-zeit-id]').forEach((b) => b.addEventListener('click', () => {
    const e = eintraege.find((x) => x.id === b.dataset.zeitId);
    if (e) zeitSheet(e, { ma: ma.filter((m) => !m.ausgeschieden || m.id === e.mitarbeiterId), projekte, woche });
  }));
}

/** Stunden für die Lohnabrechnung: Monatswerte je Mitarbeiter und Exporte fürs Lohnbüro. */
async function teamLohn(el, monatRoh) {
  const heute = heuteIso();
  const vormonat = () => { const d = new Date(Date.UTC(Number(heute.slice(0, 4)), Number(heute.slice(5, 7)) - 2, 1)); return d.toISOString().slice(0, 7); };
  const monat = /^\d{4}-\d{2}$/.test(monatRoh || '') ? monatRoh : vormonat();
  const verschiebe = (n) => { const [j, m] = monat.split('-').map(Number); return new Date(Date.UTC(j, m - 1 + n, 1)).toISOString().slice(0, 7); };
  const [eintraege, alle, akten, freigaben, projekte] = await Promise.all([zeitQuelle.liste(), tafel.mitarbeiter(), store.list('mitarbeiter').catch(() => []), store.list('freigaben').catch(() => []), zeitQuelle.projekte().catch(() => [])]);
  // Akte-Daten (Wochenstunden, Abwesenheiten, Personal-Nr.) wie in der Mitarbeiterakte zusammenführen
  const akteVon = Object.fromEntries(akten.map((a) => [a.id, a]));
  const mitarbeiter = [...alle.map((b) => ({ ...(akteVon[b.id] || {}), ...b, ...(!tafel.eigen && akteVon[b.id]?.wochenstunden !== undefined && akteVon[b.id]?.wochenstunden !== '' ? { wochenstunden: akteVon[b.id].wochenstunden } : {}) })),
    ...akten.filter((a) => !alle.some((b) => b.id === a.id) && !a.nurAkte)];
  const land = betrieb.bundesland || 'NW';
  const lm = lohnMonat({ monat, eintraege, mitarbeiter, freigaben, land, projekte });
  const monatName = new Date(`${monat}-15T12:00:00`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  const offen = lm.zeilen.filter((z) => z.offeneWochen.length);
  const ohneNr = lm.zeilen.filter((z) => !z.personalnummer);
  const h = (min) => (min === null ? '–' : stundenText(min));
  const zeile = (titel, wert, extra = '') => (wert ? `<div class="lohn-zeile"><span>${titel}</span><b>${wert}</b>${extra}</div>` : '');
  el.innerHTML = `
    <div class="woche-nav">
      <a class="rund" href="#/team/lohn/${verschiebe(-1)}" aria-label="Voriger Monat">‹</a>
      <div><strong>${esc(monatName)}</strong><span class="mute">Stunden für die Lohnabrechnung</span></div>
      <a class="rund" href="#/team/lohn/${verschiebe(1)}" aria-label="Nächster Monat">›</a>
    </div>
    ${lm.bis >= heute ? '<p class="hinweis-band">Der Monat läuft noch – die Werte sind vorläufig.</p>' : ''}
    ${offen.length ? `<p class="hinweis-band">⚠️ Nicht alle Wochen sind freigegeben: ${offen.map((z) => `${esc(z.name)} (${z.offeneWochen.map((w) => `<a href="#/team/zeiten/${w}">KW ${kalenderwoche(w).kw}</a>`).join(', ')})`).join('; ')}. Bitte erst prüfen und freigeben.</p>` : ''}
    <div class="stack" style="margin-bottom:16px">
      <button type="button" class="btn block" data-lohn="uebersicht">⬇ Monatsübersicht fürs Lohnbüro (Excel/CSV)</button>
      <div class="reihe">
        <button type="button" class="btn sekundaer" data-lohn="einzeln">⬇ Einzelnachweis</button>
        <button type="button" class="btn sekundaer" data-lohn="pdf">⬇ Stundenzettel</button>
      </div>
      <button type="button" class="btn sekundaer block" data-lohn="lodas">DATEV LODAS …</button>
    </div>
    ${lm.zeilen.length ? lm.zeilen.map((z) => `
      <div class="karte lohn-karte">
        <div class="zk-kopf"><strong>${esc(z.name)}</strong><span class="mute klein">${esc([z.personalnummer ? `Pers.-Nr. ${z.personalnummer}` : 'ohne Personal-Nr.', LOHNARTEN.find(([k]) => k === z.lohnart)?.[1] || ''].filter(Boolean).join(' · '))}</span>
          ${z.offeneWochen.length ? '<span class="marke warn">nicht freigegeben</span>' : z.eintraege.length ? '<span class="marke ok">freigegeben</span>' : ''}</div>
        <div class="zk-summen">
          <span>Gearbeitet <b>${h(z.minuten.arbeit)}</b></span><span>Soll <b>${h(z.soll)}</b></span>
          <span>Saldo <b class="${z.saldo < 0 ? 'rot' : ''}">${z.saldo === null ? '–' : esc(stundenText(z.saldo, { vorzeichen: true }))}</b></span>
        </div>
        ${zeile('Nachtarbeit 20–6 Uhr', z.minuten.nacht && h(z.minuten.nacht), z.minuten.nacht0 ? `<small class="mute">davon 0–4 Uhr ${h(z.minuten.nacht0)}</small>` : '')}
        ${zeile('Sonntagsarbeit', z.minuten.sonntag && h(z.minuten.sonntag))}
        ${zeile('Feiertagsarbeit', z.minuten.feiertag && h(z.minuten.feiertag))}
        ${[['urlaub', 'Urlaub'], ['krank', 'Krank'], ['feiertagFrei', 'Feiertag (frei)'], ['sonder', 'Sonderurlaub'], ['schule', 'Berufsschule'], ['unbezahlt', 'Unbezahlt frei']].map(([k, t]) => zeile(t, z.tage[k] && `${formatMenge(z.tage[k])} ${z.tage[k] === 1 ? 'Tag' : 'Tage'}${z.minuten[k] ? ` · ${h(z.minuten[k])}` : ''}`)).join('')}
      </div>`).join('') : '<div class="leer"><p>Keine Mitarbeiter und keine Zeiten in diesem Monat.</p></div>'}
    ${lm.feiertage.length ? `<p class="mute klein">Feiertage (${esc(BUNDESLAENDER.find(([k]) => k === land)?.[1] || land)}): ${lm.feiertage.map(([d, n]) => `${esc(formatDatum(d))} ${esc(n)}`).join(', ')}.</p>` : ''}
    <p class="mute klein">Soll = Wochenstunden aus der Mitarbeiterakte auf die Arbeitstage verteilt, ohne Feiertage. Urlaub, Krank usw. kommen aus der Akte (Abwesenheiten)${zeitQuelle.eigen ? ' oder' : ' bzw.'} aus Zeiten mit der Tätigkeit „Urlaub“, „Krank“, „Feiertag“, „Schule“. Zuschlagsstunden nach § 3b EStG: Nacht 20–6 Uhr (davon 0–4 Uhr), Sonntag, Feiertag sowie 24.12./31.12. ab 14 Uhr; die Pause wird anteilig abgezogen. Prozentsätze und Abrechnung macht das Lohnbüro.</p>`;
  const speichere = (inhalt, name, typ) => plattform.speichere(new Blob([inhalt], { type: typ }), name);
  el.querySelectorAll('[data-lohn]').forEach((b) => b.addEventListener('click', async () => {
    const art = b.dataset.lohn;
    if (art === 'lodas') return lodasSheet(lm, ohneNr);
    b.disabled = true;
    try {
      if (art === 'uebersicht') await speichere(lohnUebersichtCsv(lm), `Lohn_Stunden_${monat}.csv`, 'text/csv;charset=utf-8');
      else if (art === 'einzeln') {
        if (!lm.zeilen.some((z) => z.eintraege.length)) throw new Error('In diesem Monat sind keine Zeiten erfasst.');
        await speichere(lohnEinzelnachweisCsv(lm), `Lohn_Einzelnachweis_${monat}.csv`, 'text/csv;charset=utf-8');
      } else {
        const sz = lohnStundenzettel(lm);
        if (!sz.zeilen.length) throw new Error('In diesem Monat sind keine Zeiten erfasst.');
        const { blob } = await (await import('./pdf.js')).stundenzettelPdf({ sz, betrieb });
        await plattform.speichere(blob, `Stundenzettel_${monat}.pdf`);
      }
    } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); } finally { b.disabled = false; }
  }));
}

/** DATEV LODAS: Nummern vom Steuerbüro eintragen (bleiben gespeichert) und Datei erzeugen. */
function lodasSheet(lm, ohneNr) {
  const e = betrieb.lohnExport || {};
  const la = e.lohnarten || {};
  const s = sheet(`
    <h3>DATEV LODAS</h3>
    <p class="mute" style="margin-top:-8px">Erzeugt eine Importdatei mit den Stunden je Lohnart für LODAS. Die Nummern bekommst du vom Steuerbüro bzw. Lohnbüro; Arten ohne Nummer werden weggelassen. Bitte den ersten Import gemeinsam mit dem Steuerbüro prüfen – LODAS hängt importierte Werte an, also jede Datei nur einmal einlesen.</p>
    ${ohneNr.length ? `<p class="hinweis-band">Ohne Personalnummer: ${ohneNr.map((z) => esc(z.name)).join(', ')} – in der Mitarbeiterakte eintragen.</p>` : ''}
    <form id="lodas">
      <div class="reihe">
        <label class="feld"><span>Beraternummer</span><input name="beraterNr" inputmode="numeric" value="${esc(e.beraterNr || '')}" autocomplete="off"></label>
        <label class="feld"><span>Mandantennummer</span><input name="mandantenNr" inputmode="numeric" value="${esc(e.mandantenNr || '')}" autocomplete="off"></label>
      </div>
      <div class="label">Lohnart-Nummern</div>
      ${LOHN_ARTEN.map(([k, t]) => `<label class="feld feld-zeile"><span>${esc(t)}</span><input name="la_${k}" inputmode="numeric" maxlength="4" style="max-width:90px" value="${esc(la[k] || '')}"></label>`).join('')}
      <label class="feld"><span>Bearbeitungsschlüssel</span><input name="bs" inputmode="numeric" maxlength="2" style="max-width:90px" value="${esc(e.bearbeitungsschluessel || '1')}"></label>
      <button class="btn block" type="submit">Speichern und Datei erzeugen</button>
    </form>`);
  s.querySelector('#lodas').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    const einst = {
      beraterNr: String(d.beraterNr || '').trim(), mandantenNr: String(d.mandantenNr || '').trim(), bearbeitungsschluessel: String(d.bs || '1').trim(),
      lohnarten: Object.fromEntries(LOHN_ARTEN.map(([k]) => [k, String(d[`la_${k}`] || '').trim()]).filter(([, v]) => v)),
    };
    try {
      for (const [k, v] of Object.entries(einst.lohnarten)) if (!/^\d{1,4}$/.test(v)) throw new Error(`Lohnart „${LOHN_ARTEN.find(([x]) => x === k)[1]}“: nur Ziffern (höchstens 4).`);
      await speichereBetrieb({ lohnExport: einst });
      const datei = lodasDatei(lm, einst);
      await plattform.speichere(new Blob([datei], { type: 'text/plain' }), `LODAS_Bewegungsdaten_${lm.monat}.txt`);
      schliesseSheet();
    } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
  });
}

/** Zeit erfassen/bearbeiten (Büro, eigene Zeiterfassung). Laufende Stempelzeit: hier beenden. */
function zeitSheet(z, { ma, projekte, woche }) {
  const jetzt = new Date();
  const lauf = z?.laeuft ? laufMinuten(z, jetzt) : 0;
  const ende = z?.laeuft ? jetzt.toTimeString().slice(0, 5) : z?.endzeit || '';
  const vorschlagTag = woche && heuteIso() >= woche && heuteIso() <= plusTageIso(woche, 6) ? heuteIso() : woche || heuteIso();
  const projektListe = [...projekte].sort((a, b) => String(b.geaendertAm || '').localeCompare(String(a.geaendertAm || ''))).slice(0, 200);
  const s = sheet(`
    <h3>${z ? (z.laeuft ? 'Laufende Zeit beenden' : 'Zeit bearbeiten') : 'Zeit erfassen'}</h3>
    ${z?.laeuft ? `<p class="mute" style="margin-top:-8px">Gestempelt seit ${esc(z.startzeit)} Uhr (${esc(stundenText(lauf))}).</p>` : ''}
    <form id="ztf">
      <label class="feld"><span>Mitarbeiter *</span><select name="mitarbeiterId" required>
        ${ma.length > 1 && !z ? '<option value="">– wählen –</option>' : ''}${ma.map((m) => `<option value="${esc(m.id)}" ${z?.mitarbeiterId === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
      </select></label>
      <label class="feld"><span>Datum *</span><input type="date" name="datum" value="${esc(z?.datum || vorschlagTag)}" required></label>
      <div class="reihe">
        <label class="feld"><span>Beginn *</span><input type="time" name="startzeit" value="${esc(z?.startzeit || '07:00')}" required></label>
        <label class="feld"><span>Ende *</span><input type="time" name="endzeit" value="${esc(ende || '16:00')}" required></label>
        <label class="feld"><span>Pause (min)</span><input name="pauseMinuten" inputmode="numeric" value="${esc(z && !z.laeuft ? z.pauseMinuten ?? 0 : 30)}"></label>
      </div>
      <p class="mute klein" id="zt-netto"></p>
      <label class="feld"><span>Projekt / Baustelle</span><select name="projektId"><option value="">– ohne (Werkstatt, Büro …) –</option>
        ${projektListe.map((p) => `<option value="${esc(p.id)}" ${z?.projektId === p.id ? 'selected' : ''}>${esc(p.titel)}</option>`).join('')}
      </select></label>
      <label class="feld"><span>Tätigkeit</span><input name="taetigkeit" value="${esc(z?.taetigkeit || '')}" list="zt-taetigkeiten" placeholder="z. B. Montage, Fahrt, Urlaub" autocomplete="off"></label>
      <datalist id="zt-taetigkeiten">${['Montage', 'Fahrt', 'Material holen', 'Werkstatt', 'Büro', 'Urlaub', 'Krank', 'Feiertag', 'Schule'].map((t) => `<option value="${t}">`).join('')}</datalist>
      <label class="feld"><span>Notiz</span><textarea name="beschreibung" rows="2">${esc(z?.beschreibung || '')}</textarea></label>
      <button class="btn block" type="submit">Speichern</button>
      ${z ? '<button type="button" class="btn gefahr block" id="zt-weg" style="margin-top:10px">Eintrag löschen</button>' : ''}
    </form>`);
  const f = s.querySelector('#ztf');
  const netto = () => {
    const d = formularDaten(f);
    const min = nettoMinuten(d.startzeit, d.endzeit, d.pauseMinuten);
    s.querySelector('#zt-netto').textContent = min ? `Arbeitszeit: ${stundenText(min)}` : '';
  };
  f.addEventListener('input', netto);
  netto();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const neu = zeitDatensatz(formularDaten(f), { id: uid(), alt: z || {}, quelle: 'buero', uid: nutzer.uid });
      await store.put('zeiten', { ...neu, geaendertVon: meinName() });
      toast(z ? 'Gespeichert' : 'Zeit erfasst', 'ok');
      schliesseSheet();
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#zt-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Diesen Zeiteintrag löschen?', { ja: 'Löschen' }))) return;
    try { await store.remove('zeiten', z.id); toast('Gelöscht', 'ok'); schliesseSheet(); route({ scroll: window.scrollY }); } catch (err) { toast(err.message, 'fehler'); }
  });
}

async function teamWartungen(el) {
  const [wp, rechnungen, termine, zeiten, wk, kiP] = await Promise.all([
    werkora.liste('projekte'), werkora.listeOderLeer('rechnungen'), werkora.liste('termine'), werkora.liste('zeiterfassung'), werkora.kunden(), store.list('projekte'),
  ]);
  const liste = wartungenZuBerechnen({ werkoraProjekte: wp, rechnungen, termine, zeiten, werkoraKunden: wk, kiProjekte: kiP });
  el.innerHTML = `
    <p class="mute">Wartungen und Prüfungen aus Werkora, die erledigt, aber noch nicht abgerechnet sind. „Abrechnen“ legt ein Projekt mit Kunde und Positionen an – Arbeitszeit aus der Werkora-Zeiterfassung, zum Stundensatz aus deinen Firmendaten.${werkoraTeam() ? '' : ' Neue wiederkehrende Wartungen legst du in Berger KI unter <a href="#/vertraege">Menü › Verträge</a> an.'}</p>
    ${liste.length ? `<div class="karte">${liste.map((w, i) => `
      <div class="zeile wartung-zeile">
        <span class="aufgabe-icon" aria-hidden="true">🔧</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(w.titel)}</span><span class="zeile-sub">${esc([w.kunde, w.grund, w.minuten ? stundenText(w.minuten) : ''].filter(Boolean).join(' · '))}</span></span>
        <button type="button" class="btn klein" data-abrechnen="${i}">Abrechnen</button>
      </div>`).join('')}</div>` : '<div class="leer"><div class="leer-icon">✅</div><p>Keine offenen Wartungen – alles abgerechnet.</p></div>'}`;
  el.querySelectorAll('[data-abrechnen]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      const w = liste[Number(b.dataset.abrechnen)];
      let kundeId = '';
      if (w.kundeId) {
        const kunden = await store.list('kunden');
        kundeId = kunden.find((k) => k.werkoraId === w.kundeId)?.id || '';
        const wkunde = !kundeId && wk.find((k) => k.id === w.kundeId);
        if (wkunde) { kundeId = uid(); await speichereKunde(kundeAusWerkora(wkunde, { id: kundeId })); }
      }
      const id = uid();
      const jetzt = new Date().toISOString();
      const p = {
        ...neuesProjekt({ id, beschreibung: `${w.titel} (aus Werkora)`, jetzt }),
        titel: w.titel, kundeId, status: 'angenommen',
        ergebnis: { betreff: w.titel, einleitung: '', positionen: wartungPositionen(w, { stundensatz: betrieb.stundensatz, id }) },
        werkora: { wartungId: w.id },
      };
      await speichereProjekt(p);
      toast('Projekt angelegt – Positionen prüfen, dann Rechnung erstellen.', 'ok');
      geheZu(`#/p/${id}`);
    } catch (err) { b.disabled = false; toast(err.message, 'fehler'); }
  }));
}

// ---------------------------------------------------------------------------
// GoBD-Verfahrensdokumentation
// ---------------------------------------------------------------------------
function renderGobd() {
  const a = { ...GOBD_STANDARD, ...(betrieb.gobd || {}) };
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">GoBD-Verfahrensdokumentation</h1>
    <p class="mute">Das Finanzamt verlangt eine Beschreibung, wie Belege entstehen, nummeriert, festgeschrieben und aufbewahrt werden. Den Teil zu dieser Software erzeugen wir automatisch; trage hier deine betrieblichen Angaben ein und gib das PDF deinem Steuerbüro.</p>
    <form id="gf">
      ${GOBD_FELDER.map(([name, label, ph]) => (String(a[name] || '').length > 70 || ['datensicherung', 'zugriff', 'kasse', 'scan'].includes(name)
        ? `<label class="feld"><span>${esc(label)}</span><textarea name="${name}" rows="3" placeholder="${esc(ph)}">${esc(a[name])}</textarea></label>`
        : `<label class="feld"><span>${esc(label)}</span><input name="${name}" value="${esc(a[name])}" placeholder="${esc(ph)}"></label>`)).join('')}
      <div class="stack">
        <button class="btn block" type="submit">Speichern und PDF erstellen</button>
      </div>
    </form>
    <p class="mute klein">Stand ${esc(formatDatum(betrieb.gobdStand || heuteIso()))}. Bei Änderungen (neues Programm, neue Abläufe) neu erzeugen und die alte Fassung 10 Jahre aufbewahren. Die Vorlage ersetzt keine steuerliche Beratung.</p>`;
  view.querySelector('#gf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const stand = heuteIso();
    await speichereBetrieb({ gobd: formularDaten(e.target), gobdStand: stand });
    const abschnitte = gobdAbschnitte(betrieb, { appName: CONFIG.appName || 'Berger KI Software', heute: stand, mitWerkora: werkora.verfuegbar, mitLexware: lexware.verfuegbar });
    pdfSheet({ titel: 'GoBD-Verfahrensdokumentation', untertitel: `Stand ${formatDatum(stand)}`, erzeuge: async () => (await import('./pdf.js')).gobdPdf({ abschnitte, betrieb, stand }) });
  });
}

// ---------------------------------------------------------------------------
// Schlusstexte, AGB und Widerrufsbelehrung
// ---------------------------------------------------------------------------
async function renderTexte() {
  const liste = schlusstexte(betrieb);
  const texte = await aktuelleRechtstexte().catch(() => rechtstexte(betrieb, null));
  const quelle = (q) => (q === 'eigen' ? 'Eigener Text' : q === 'werkora' ? 'Aus Werkora übernommen (Werkora → Einstellungen)' : 'Mustertext von Berger KI');
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Schlusstexte, AGB & Widerruf</h1>
    <p class="mute">Lege mehrere Schlusstexte an und wähle beim Angebot oder bei der Rechnung, welcher darunter steht. AGB und Widerrufsbelehrung hängst du dort mit einem Haken als eigene Seiten an.</p>
    ${Object.entries(SCHLUSS_FUER).map(([fuer, name]) => {
      const eigene = liste.filter((t) => t.fuer === fuer);
      const vorschlaege = SCHLUSS_VORSCHLAEGE.filter((v) => v.fuer === fuer && !eigene.some((t) => t.text === v.text));
      return `<h2 class="h2">Schlusstexte für ${name} <small>${eigene.length || ''}</small></h2>
        ${eigene.length ? `<div class="karte">${eigene.map((t) => `
          <div class="zeile schluss-zeile">
            <button type="button" class="zeile-main" data-bearbeiten="${esc(t.id)}"><span class="zeile-titel">${esc(t.titel)}${t.standard ? ' <span class="badge">Standard</span>' : ''}</span><span class="zeile-sub">${esc(t.text)}</span></button>
            ${t.standard ? '' : `<button type="button" class="btn klein sekundaer" data-standard="${esc(t.id)}">Als Standard</button>`}
            <button type="button" class="rund" data-weg="${esc(t.id)}" aria-label="Schlusstext ${esc(t.titel)} löschen">✕</button>
          </div>`).join('')}</div>` : '<p class="mute">Noch keine Schlusstexte – dann steht nur der Pflichttext (z. B. Zahlungshinweis) im Beleg.</p>'}
        <div class="chip-reihe" style="margin-top:8px">
          <button type="button" class="chip" data-neu="${fuer}">＋ Eigener Text</button>
          ${vorschlaege.map((v) => `<button type="button" class="chip" data-vorschlag="${esc(SCHLUSS_VORSCHLAEGE.indexOf(v))}">＋ ${esc(v.titel)}</button>`).join('')}
        </div>`;
    }).join('')}

    <h2 class="h2">Anhänge</h2>
    <form id="af" class="karte" style="padding:14px">
      <label class="check"><input type="checkbox" name="agbBeiAngebot" ${betrieb.agbBeiAngebot !== false ? 'checked' : ''}> <span>AGB bei Angeboten, Nachträgen und Auftragsbestätigungen vorausgewählt</span></label>
      <label class="check"><input type="checkbox" name="agbBeiRechnung" ${betrieb.agbBeiRechnung ? 'checked' : ''}> <span>AGB bei Rechnungen vorausgewählt</span></label>
      <label class="check"><input type="checkbox" name="widerrufBeiPrivat" ${betrieb.widerrufBeiPrivat !== false ? 'checked' : ''}> <span>Widerrufsbelehrung bei Angeboten an Privatkunden vorausgewählt</span></label>
      <p class="mute klein">Die Vorauswahl lässt sich bei jedem Beleg ändern. Eine Widerrufsbelehrung brauchen Privatkunden, wenn der Vertrag außerhalb deiner Geschäftsräume (z. B. beim Kunden vor Ort) oder per E-Mail, Telefon oder Link geschlossen wird.</p>

      <label class="feld"><span>Allgemeine Geschäftsbedingungen <small class="mute">· ${esc(quelle(texte.agb.quelle))}</small></span>
        <textarea name="agbText" rows="8" placeholder="Leer lassen = ${esc(quelle(texte.agb.quelle === 'eigen' ? 'standard' : texte.agb.quelle))}">${esc(betrieb.agbText || '')}</textarea></label>
      <div class="reihe">
        <button type="button" class="btn klein sekundaer" data-einfuegen="agb">Aktuellen Text zum Bearbeiten einfügen</button>
        <button type="button" class="btn klein sekundaer" data-ansehen="agb">PDF-Vorschau</button>
      </div>

      <label class="feld" style="margin-top:14px"><span>Widerrufsbelehrung mit Muster-Formular <small class="mute">· ${esc(quelle(texte.widerruf.quelle))}</small></span>
        <textarea name="widerrufText" rows="8" placeholder="Leer lassen = ${esc(quelle(texte.widerruf.quelle === 'eigen' ? 'standard' : texte.widerruf.quelle))}">${esc(betrieb.widerrufText || '')}</textarea></label>
      <div class="reihe">
        <button type="button" class="btn klein sekundaer" data-einfuegen="widerruf">Aktuellen Text zum Bearbeiten einfügen</button>
        <button type="button" class="btn klein sekundaer" data-ansehen="widerruf">PDF-Vorschau</button>
      </div>
      <p class="mute klein">Zeilen, die mit „## “ beginnen, werden im PDF als Zwischenüberschrift gesetzt. Platzhalter im Mustertext ({firma}, {anschrift}, {telefon}, {email}) füllt die App mit deinen Firmendaten. Die Mustertexte sind keine Rechtsberatung – bitte vor dem ersten Einsatz von Kammer, Innung oder Anwalt prüfen lassen.</p>
      <button class="btn block" type="submit">Speichern</button>
    </form>`;

  const speichereListe = async (neu) => {
    await speichereBetrieb(schlusstexteUpdate(neu));
    route();
  };
  const textDialog = (vorlage) => {
    const s = sheet(`<h3>${vorlage.id ? 'Schlusstext bearbeiten' : `Neuer Schlusstext für ${SCHLUSS_FUER[vorlage.fuer]}`}</h3>
      <form id="stf">
        <label class="feld"><span>Name (nur für dich)</span><input name="titel" maxlength="80" required value="${esc(vorlage.titel || '')}" placeholder="z. B. Mit Termin"></label>
        <label class="feld"><span>Text</span><textarea name="text" rows="5" maxlength="2000" required>${esc(vorlage.text || '')}</textarea></label>
        <label class="check"><input type="checkbox" name="standard" ${vorlage.standard || !liste.some((t) => t.fuer === vorlage.fuer) ? 'checked' : ''}> <span>Standard für neue ${SCHLUSS_FUER[vorlage.fuer]}</span></label>
        <button class="btn block" type="submit">Speichern</button>
      </form>`);
    s.querySelector('#stf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = formularDaten(e.target);
      const eintrag = { id: vorlage.id || uid(), fuer: vorlage.fuer, titel: d.titel, text: d.text, standard: !!d.standard };
      let neu = vorlage.id ? liste.map((t) => (t.id === vorlage.id ? eintrag : t)) : [...liste, eintrag];
      if (eintrag.standard) neu = neu.map((t) => (t.fuer === eintrag.fuer && t.id !== eintrag.id ? { ...t, standard: false } : t));
      await speichereListe(neu);
    });
  };
  view.querySelectorAll('[data-neu]').forEach((b) => b.addEventListener('click', () => textDialog({ fuer: b.dataset.neu })));
  view.querySelectorAll('[data-vorschlag]').forEach((b) => b.addEventListener('click', () => textDialog({ ...SCHLUSS_VORSCHLAEGE[Number(b.dataset.vorschlag)], standard: false })));
  view.querySelectorAll('[data-bearbeiten]').forEach((b) => b.addEventListener('click', () => textDialog(liste.find((t) => t.id === b.dataset.bearbeiten))));
  view.querySelectorAll('[data-standard]').forEach((b) => b.addEventListener('click', async () => {
    const t = liste.find((x) => x.id === b.dataset.standard);
    await speichereListe(liste.map((x) => (x.fuer === t.fuer ? { ...x, standard: x.id === t.id } : x)));
  }));
  view.querySelectorAll('[data-weg]').forEach((b) => b.addEventListener('click', async () => {
    const t = liste.find((x) => x.id === b.dataset.weg);
    if (!(await bestaetigen(`Schlusstext „${t.titel}“ löschen? Bereits erstellte Rechnungen behalten ihren Text.`, { ja: 'Löschen' }))) return;
    await speichereListe(liste.filter((x) => x.id !== t.id));
  }));
  const form = view.querySelector('#af');
  view.querySelectorAll('[data-einfuegen]').forEach((b) => b.addEventListener('click', () => {
    const feld = form[b.dataset.einfuegen === 'agb' ? 'agbText' : 'widerrufText'];
    if (feld.value.trim()) { toast('Das Feld enthält schon einen eigenen Text.'); return; }
    feld.value = texte[b.dataset.einfuegen].text;
    feld.focus();
  }));
  view.querySelectorAll('[data-ansehen]').forEach((b) => b.addEventListener('click', () => {
    const art = b.dataset.ansehen;
    const feld = form[art === 'agb' ? 'agbText' : 'widerrufText'];
    const text = feld.value.trim() || texte[art].text;
    const titel = art === 'agb' ? 'Allgemeine Geschäftsbedingungen' : 'Widerrufsbelehrung';
    pdfSheet({ titel, erzeuge: async () => (await import('./pdf.js')).anhangPdf({ betrieb, anhaenge: [{ titel, text }] }) });
  }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(form);
    await speichereBetrieb({
      agbBeiAngebot: !!d.agbBeiAngebot, agbBeiRechnung: !!d.agbBeiRechnung, widerrufBeiPrivat: !!d.widerrufBeiPrivat,
      agbText: String(d.agbText || '').trim(), widerrufText: String(d.widerrufText || '').trim(),
    });
    toast('Gespeichert', 'ok');
    route();
  });
}

// ---------------------------------------------------------------------------
// Eigene Datenfelder
// ---------------------------------------------------------------------------
function renderFelder() {
  const felder = betrieb.felder || [];
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Eigene Datenfelder</h1>
    <p class="mute">Zusätzliche Angaben, die du bei Projekten oder Kunden festhalten willst – z. B. Zählernummer, Netzbetreiber, Baujahr, Schlüssel hinterlegt. Die Werte sind durchsuchbar.</p>
    ${Object.entries(FELD_FUER).map(([fuer, name]) => {
      const liste = felder.filter((f) => f.fuer === fuer);
      return `<h2 class="h2">${name} <small>${liste.length || ''}</small></h2>
        ${liste.length ? `<div class="karte">${liste.map((f) => `
          <div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(f.label)}</span><span class="zeile-sub">${esc(FELD_TYPEN[f.typ])}${f.optionen ? `: ${esc(f.optionen.join(', '))}` : ''}</span></span>
          <button type="button" class="rund" data-weg="${esc(f.id)}" aria-label="Feld ${esc(f.label)} entfernen">✕</button></div>`).join('')}</div>` : '<p class="mute">Noch keine eigenen Felder.</p>'}`;
    }).join('')}
    <h2 class="h2">Neues Feld</h2>
    <form id="ff" class="karte" style="padding:14px">
      <label class="feld"><span>Name</span><input name="label" placeholder="z. B. Zählernummer" required maxlength="60"></label>
      <div class="reihe">
        <label class="feld"><span>Für</span><select name="fuer">${Object.entries(FELD_FUER).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label class="feld"><span>Typ</span><select name="typ">${Object.entries(FELD_TYPEN).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      </div>
      <label class="feld" id="opt-feld" hidden><span>Möglichkeiten (durch Komma getrennt)</span><input name="optionen" placeholder="z. B. Drehstrom, Wechselstrom"></label>
      <button class="btn block" type="submit">Feld hinzufügen</button>
    </form>`;
  const form = view.querySelector('#ff');
  form.typ.addEventListener('change', () => { view.querySelector('#opt-feld').hidden = form.typ.value !== 'auswahl'; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const f = feldDefinition({ id: uid(), ...formularDaten(form) });
      await speichereBetrieb({ felder: [...felder, f] });
      toast(`Feld „${f.label}“ angelegt`, 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelectorAll('[data-weg]').forEach((b) => b.addEventListener('click', async () => {
    const f = felder.find((x) => x.id === b.dataset.weg);
    if (!(await bestaetigen(`Feld „${f.label}“ entfernen? Bereits eingetragene Werte bleiben gespeichert, werden aber nicht mehr angezeigt.`, { ja: 'Entfernen' }))) return;
    await speichereBetrieb({ felder: felder.filter((x) => x.id !== f.id) });
    route();
  }));
}

/** Eingabefelder für eigene Datenfelder (Name feld_<id>). */
function feldEingaben(felder, werte = {}) {
  return felder.map((f) => {
    const n = `feld_${esc(f.id)}`;
    const w = werte[f.id];
    if (f.typ === 'janein') return `<label class="feld"><span>${esc(f.label)}</span><select name="${n}"><option value=""></option><option value="ja" ${w === true ? 'selected' : ''}>Ja</option><option value="nein" ${w === false ? 'selected' : ''}>Nein</option></select></label>`;
    if (f.typ === 'auswahl') return `<label class="feld"><span>${esc(f.label)}</span><select name="${n}"><option value=""></option>${(f.optionen || []).map((o) => `<option ${o === w ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
    if (f.typ === 'datum') return `<label class="feld"><span>${esc(f.label)}</span><input type="date" name="${n}" value="${esc(w || '')}"></label>`;
    if (f.typ === 'zahl') return `<label class="feld"><span>${esc(f.label)}</span><input inputmode="decimal" name="${n}" value="${esc(w === undefined ? '' : String(w).replace('.', ','))}"></label>`;
    return `<label class="feld"><span>${esc(f.label)}</span><input name="${n}" value="${esc(w || '')}" maxlength="500"></label>`;
  }).join('');
}

/** Trennt feld_*-Werte aus Formulardaten ab. */
function ohneFeldEingaben(d) {
  const rest = {};
  const roh = {};
  for (const [k, v] of Object.entries(d)) {
    if (k.startsWith('feld_')) roh[k.slice(5)] = v; else rest[k] = v;
  }
  return { rest, roh };
}

function felderAnzeige(felder, obj) {
  const gefuellt = felder.map((f) => [f, feldAnzeige(f, obj.felder?.[f.id])]).filter(([, t]) => t);
  return gefuellt.map(([f, t]) => `<div class="zeile"><span class="zeile-main"><span class="zeile-sub">${esc(f.label)}</span><span class="zeile-titel">${esc(t)}</span></span></div>`).join('');
}

function projektFelderAbschnitt(p) {
  const felder = felderFuer(betrieb, 'projekt');
  if (!felder.length) return '';
  const inhalt = felderAnzeige(felder, p);
  return `
    <h2 class="h2">Weitere Angaben</h2>
    <div class="karte">${inhalt}<button type="button" class="zeile" id="felder-bearbeiten"><span class="zeile-main"><span class="zeile-titel">${inhalt ? 'Angaben bearbeiten' : `${felder.length} eigene${felder.length === 1 ? 's Feld' : ' Felder'} ausfüllen`}</span></span><span class="pfeil">›</span></button></div>`;
}

function projektFelderDialog(p) {
  const felder = felderFuer(betrieb, 'projekt');
  const s = sheet(`<h3>Weitere Angaben</h3><form id="pff">${feldEingaben(felder, p.felder)}<button class="btn block" type="submit">Speichern</button></form>`);
  s.querySelector('#pff').addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await speichereProjekt(mitFeldwerten(p, felder, ohneFeldEingaben(formularDaten(e.target)).roh)); route(); } catch (err) { toast(err.message, 'fehler'); }
  });
  sheetZuRoute(s);
}

// ---------------------------------------------------------------------------
// Verträge mit wiederkehrender Rechnung
// ---------------------------------------------------------------------------
let vertragsLauf = null;

/** Erstellt die Rechnungen aller fälligen Perioden der übergebenen Verträge. Gibt die neuen Projekte zurück. */
function rechneVertraegeAb(liste) {
  // Nie zwei Läufe gleichzeitig (sonst doppelte Rechnungsnummern)
  vertragsLauf = (vertragsLauf || Promise.resolve()).catch(() => {}).then(async () => {
    const neu = [];
    for (const alt of liste) {
      // IDs vorab, weil Firestore die Transaktion bei Konflikten wiederholt
      const ids = Array.from({ length: 30 }, () => uid());
      const jetzt = new Date();
      const r = await store.transaktion([['vertraege', alt.id]], (frisch, [v]) => {
        if (!v) return { wert: { projekte: [] } };
        let i = 0;
        const e = vertragAbrechnen(v, { ...betrieb, ...zaehlerAus(frisch) }, { heute: heuteIso(), neueId: () => ids[i++], jetzt });
        if (!e.projekte.length) return { wert: e };
        const projekte = e.projekte.map((p) => ({ ...p, geaendertVon: meinName() }));
        // Rechnungen, Zähler und Vertragsstand in einem Schritt (zwei Konten gleichzeitig → keine doppelte Rechnung)
        return { betrieb: e.betriebUpdate, schreiben: [...projekte.map((p) => ['projekte', p]), ['vertraege', e.vertrag]], wert: { ...e, projekte } };
      });
      if (!r.projekte.length) continue;
      betrieb = { ...betrieb, ...r.betriebUpdate };
      ansichtVeraltet = true;
      neu.push(...r.projekte);
    }
    // Versand / Lexware-Buchung (falls eingeschaltet) – nur auf dem Gerät, das die Rechnung erstellt hat
    const berichte = [];
    for (const p of neu) {
      try { await automatikNachRechnung(p, p.rechnung, { bericht: berichte }); } catch (err) { console.error(err); }
    }
    if (berichte.length) toast(berichte.join(' · '), berichte.some((b) => /wartet|Fehler|:/.test(b)) ? 'info' : 'ok');
    return neu;
  });
  return vertragsLauf;
}

/** Beim Öffnen der Übersicht: automatische Verträge abrechnen, Hinweis für die übrigen. */
async function vertraegeBeimStart() {
  const vertraege = await store.list('vertraege');
  if (!vertraege.length) return { hinweis: null, neu: [] };
  const heute = heuteIso();
  let neu = [];
  const auto = vertraege.filter((v) => v.auto && faelligePerioden(v, heute).length);
  if (auto.length && betriebVollstaendig(betrieb)) {
    try { neu = await rechneVertraegeAb(auto); } catch (err) { console.error(err); toast(`Vertragsrechnungen: ${err.message}`, 'fehler'); }
  }
  let geplant = [];
  if (vertraege.some((v) => faelligeWartungen(v, heute).length)) {
    try { geplant = await planeWartungen(); } catch (err) { console.error(err); toast(`Wartungen einplanen: ${err.message}`, 'fehler'); }
  }
  const ueb = vertragsUebersicht(await store.list('vertraege'), betrieb, heute);
  return { hinweis: ueb.anzahlFaellig ? ueb : null, neu, geplant };
}

let wartungsLauf = null;
/**
 * Legt die fälligen Wartungstermine aller Verträge in der Plantafel an.
 * Der Vertrag wird per Transaktion weitergezählt (zwei Geräte gleichzeitig →
 * kein doppelter Termin); mit eigener Plantafel im selben Schritt wie der Termin.
 */
function planeWartungen() {
  wartungsLauf = (wartungsLauf || Promise.resolve()).catch(() => {}).then(async () => {
    const heute = heuteIso();
    const [vertraege, kunden] = await Promise.all([store.list('vertraege'), store.list('kunden')]);
    const kundenById = Object.fromEntries(kunden.map((k) => [k.id, k]));
    const ergebnis = [];
    for (const alt of vertraege.filter((v) => faelligeWartungen(v, heute).length)) {
      const kunde = kundenById[alt.kundeId] || null;
      const ids = Array.from({ length: 6 }, () => tafel.neueId());
      const jetzt = new Date().toISOString();
      const r = await store.transaktion([['vertraege', alt.id]], (_b, [v]) => {
        if (!v) return { wert: { termine: [] } };
        let vv = v;
        const termine = faelligeWartungen(v, heute).map((w, i) => {
          const daten = { ...wartungsTerminDaten(v, w, { kunde }), id: ids[i], jetzt };
          const t = tafel.eigen
            ? { ...tafelTermin({ ...daten, kundeId: v.kundeId }), vertragId: v.id, geaendertVon: meinName(), geaendertAm: jetzt }
            : { ...werkoraTermin({ ...daten, kundeId: kunde?.werkoraId || '' }), vertragId: v.id };
          vv = mitWartungstermin(vv, w, t.id);
          return { w, t };
        });
        if (!termine.length) return { wert: { termine } };
        return { schreiben: [...(tafel.eigen ? termine.map((x) => ['termine', x.t]) : []), ['vertraege', vv]], wert: { termine, v: vv } };
      });
      for (const { w, t } of r.termine) {
        if (!tafel.eigen) await tafel.schreibe(t).catch((err) => console.error(err));
        meldeEinplanung(t.mitarbeiterIds, { datum: w.datum, von: String(t.start).slice(11, 16), titel: t.titel, ort: t.ort });
        let mailGesendet = false;
        if (r.v.einplanen?.kundeInformieren && kunde?.email && mail.bereit()) {
          try { const m = wartungsMail({ v: r.v, w, kunde, betrieb }); await sendeMail({ an: kunde.email, betreff: m.betreff, text: m.text }); mailGesendet = true; } catch (err) { console.error(err); }
        }
        ergebnis.push({ v: r.v, w, t, mailGesendet });
      }
    }
    if (ergebnis.length) {
      ansichtVeraltet = true;
      const mails = ergebnis.filter((x) => x.mailGesendet).length;
      toast(`${ergebnis.length} Wartungstermin${ergebnis.length === 1 ? '' : 'e'} in die ${tafel.name} eingetragen${mails ? `, ${mails} Kunde${mails === 1 ? '' : 'n'} informiert` : ''}: ${ergebnis.map((x) => `${x.v.titel} ${formatDatum(x.w.datum)}`).join(', ')}`, 'ok');
    }
    return ergebnis;
  });
  return wartungsLauf;
}

function vertragStatusText(v) {
  if (!v.aktiv) return 'pausiert';
  const n = naechstePeriode(v);
  if (!n) return 'beendet';
  const w = naechsteWartung(v);
  return `nächste Rechnung ${n.rechnungAm <= heuteIso() ? 'fällig' : `am ${formatDatum(n.rechnungAm)}`} (${periodenText(n)})${w ? ` · nächste Wartung ${formatDatum(w.datum)}` : ''}`;
}

async function renderVertraege() {
  const [vertraege, kunden] = await Promise.all([store.list('vertraege'), store.list('kunden')]);
  const kundenById = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const heute = heuteIso();
  const ueb = vertragsUebersicht(vertraege, betrieb, heute);
  vertraege.sort((a, b) => (naechstePeriode(a)?.rechnungAm || '9').localeCompare(naechstePeriode(b)?.rechnungAm || '9') || a.titel.localeCompare(b.titel, 'de'));
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Verträge</h1>
    <p class="mute">Wartungsverträge und Daueraufträge mit wiederkehrender Rechnung (monatlich, vierteljährlich, halbjährlich oder jährlich). Jede Rechnung bekommt eine normale Rechnungsnummer und erscheint mit PDF, E-Rechnung und Mahnwesen wie jede andere Rechnung in der Übersicht.</p>
    ${vertraege.length ? `<div class="kacheln">
      <div class="kachel"><span class="kachel-titel">Aktive Verträge</span><b>${ueb.aktiv}</b></div>
      <div class="kachel"><span class="kachel-titel">Jahreswert</span><b>${esc(formatEuro(ueb.jahrNetto))}</b><span class="kachel-sub">netto, wiederkehrend</span></div>
      <div class="kachel ${ueb.anzahlFaellig ? 'warn' : ''}"><span class="kachel-titel">Fällig</span><b>${ueb.anzahlFaellig}</b><span class="kachel-sub">Rechnung${ueb.anzahlFaellig === 1 ? '' : 'en'}</span></div>
    </div>` : ''}
    ${ueb.anzahlFaellig ? `<button type="button" class="btn block" id="v-abrechnen" style="margin-bottom:14px">🧾 ${ueb.anzahlFaellig} fällige Rechnung${ueb.anzahlFaellig === 1 ? '' : 'en'} jetzt erstellen</button>` : ''}
    ${vertraege.length ? `<div class="karte">${vertraege.map((v) => {
      const w = vertragsWert(v, betrieb);
      const faellig = faelligePerioden(v, heute).length;
      return `<button type="button" class="zeile" data-v="${esc(v.id)}">
        <span class="aufgabe-icon" aria-hidden="true">📑</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(v.titel)}</span>
        <span class="zeile-sub">${esc([kundenName(kundenById[v.kundeId]), `${INTERVALLE[v.intervall].name} ${formatEuro(w.netto)} netto`, vertragStatusText(v)].filter(Boolean).join(' · '))}</span></span>
        ${faellig ? `<span class="marke rot">${faellig} fällig</span>` : v.auto && v.aktiv ? '<span class="marke ok">automatisch</span>' : !v.aktiv || !naechstePeriode(v) ? '<span class="marke grau">inaktiv</span>' : ''}
      </button>`;
    }).join('')}</div>` : '<div class="leer"><div class="leer-icon">📑</div><p>Noch keine Verträge. Lege z. B. einen Wartungsvertrag an, der jedes Jahr automatisch abgerechnet wird.</p></div>'}
    <button type="button" class="btn sekundaer block" id="v-neu" style="margin-top:14px">＋ Neuer Vertrag</button>`;
  view.querySelector('#v-neu').addEventListener('click', () => vertragSheet(null, kunden));
  view.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => vertragSheet(vertraege.find((v) => v.id === b.dataset.v), kunden)));
  view.querySelector('#v-abrechnen')?.addEventListener('click', async (e) => {
    if (!betriebVollstaendig(betrieb)) { toast('Bitte zuerst die Firmendaten vervollständigen.'); geheZu('#/firma'); return; }
    e.target.disabled = true;
    try {
      const neu = await rechneVertraegeAb(ueb.faellig.map((x) => x.v));
      toast(`${neu.length} Rechnung${neu.length === 1 ? '' : 'en'} erstellt: ${neu.map((p) => p.rechnung.nummer).join(', ')}`, 'ok');
      route();
    } catch (err) { e.target.disabled = false; toast(err.message, 'fehler'); }
  });
}

// ---------------------------------------------------------------------------
// Serien-Mail: Info oder Werbung an gefilterte Kunden, einzeln und gedrosselt
// ---------------------------------------------------------------------------
let serienStand = { filter: { art: 'info', typ: 'alle', kunden: 'alle' }, betreff: '', text: '{anrede}\n\n' };
let serienLaeuft = null;

async function renderSerienmail() {
  const [kunden, projekte] = await Promise.all([store.list('kunden'), store.list('projekte')]);
  const st = serienStand;
  const f = st.filter;
  const r = serienEmpfaenger({ kunden, projekte, filter: f });
  const gruende = r.ausgeschlossen.reduce((m, x) => ({ ...m, [x.grund]: (m[x.grund] || 0) + 1 }), {});
  const verlauf = betrieb.serienmails || [];
  const gewerke = betrieb.gewerke || [];
  view.innerHTML = `${kopf({ zurueck: '#/kunden' })}
    <h1 class="h1">Serien-Mail</h1>
    <p class="mute">Eine E-Mail an viele Kunden – jede einzeln, mit persönlicher Anrede, über dein Gmail. Am Ende steht immer ein Abmelde-Hinweis; wer „Abmelden“ antwortet, bekommt in der Kundenakte „keine Werbe-Mails“.</p>
    <form id="smf" class="stack">
      <div class="label">1. Art</div>
      ${Object.entries(SERIEN_ARTEN).map(([k, a]) => `<label class="karte sm-art"><input type="radio" name="art" value="${k}" ${f.art === k ? 'checked' : ''}> <b>${esc(a.name)}</b><span class="mute klein">${esc(a.sub)}</span></label>`).join('')}
      ${f.art === 'werbung' ? '<p class="hinweis-band klein">Werbung per E-Mail nur mit ausdrücklicher Einwilligung – oder an Bestandskunden, die ihre E-Mail beim Auftrag angegeben haben, auf das Widerspruchsrecht hingewiesen wurden und nicht widersprochen haben (§ 7 Abs. 3 UWG; nur für ähnliche eigene Leistungen). Den Status pflegst du in der Kundenakte.</p>' : ''}
      <div class="label">2. Empfänger</div>
      <div class="reihe">
        <label class="feld"><span>Kunden</span><select name="typ"><option value="alle" ${f.typ === 'alle' ? 'selected' : ''}>Privat und Firmen</option><option value="privat" ${f.typ === 'privat' ? 'selected' : ''}>nur Privat</option><option value="firma" ${f.typ === 'firma' ? 'selected' : ''}>nur Firmen</option></select></label>
        <label class="feld"><span>Aufträge</span><select name="kunden"><option value="alle" ${f.kunden === 'alle' ? 'selected' : ''}>alle</option><option value="auftrag" ${f.kunden === 'auftrag' ? 'selected' : ''}>mit Auftrag</option><option value="ohneAuftrag" ${f.kunden === 'ohneAuftrag' ? 'selected' : ''}>ohne Auftrag</option></select></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>PLZ beginnt mit</span><input name="plz" value="${esc((f.plz || []).join ? (f.plz || []).join(', ') : f.plz || '')}" placeholder="z. B. 451, 452"></label>
        <label class="feld"><span>Ort enthält</span><input name="ort" value="${esc(f.ort || '')}"></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>Projekt seit</span><input type="date" name="seit" value="${esc(f.seit || '')}"></label>
        <label class="feld"><span>Gewerk im Projekt</span><input name="gewerk" list="sm-gewerke" value="${esc(f.gewerk || '')}"><datalist id="sm-gewerke">${gewerke.map((g) => `<option value="${esc(g)}">`).join('')}</datalist></label>
      </div>
      <details class="karte" id="sm-empf"><summary class="zeile" style="cursor:pointer"><span class="zeile-main"><span class="zeile-titel"><b id="sm-anzahl">${r.liste.length}</b> Empfänger${r.liste.length > MAX_EMPFAENGER ? ` <span class="marke rot">max. ${MAX_EMPFAENGER}</span>` : ''}</span>
        <span class="zeile-sub">${r.ausgeschlossen.length ? `${r.ausgeschlossen.length} ausgeschlossen: ${esc(Object.entries(gruende).map(([g, n]) => `${n}× ${g}`).join(', '))}` : 'niemand ausgeschlossen'}</span></span><span class="chev">›</span></summary>
        ${r.liste.slice(0, 300).map((x) => `<div class="zeile klein"><span class="zeile-main">${esc(kundenName(x.kunde))}</span><span class="mute">${esc(x.email)}</span></div>`).join('')}
        ${r.ausgeschlossen.length ? `<div class="label" style="padding:8px 12px 0">Ausgeschlossen</div>${r.ausgeschlossen.slice(0, 300).map((x) => `<a class="zeile klein" href="#/k/${encodeURIComponent(x.kunde.id)}"><span class="zeile-main">${esc(kundenName(x.kunde))}</span><span class="mute">${esc(x.grund)}</span></a>`).join('')}` : ''}
      </details>
      <div class="label">3. Nachricht</div>
      <label class="feld"><span>Betreff</span><input name="betreff" value="${esc(st.betreff)}" maxlength="150" required placeholder="z. B. Betriebsurlaub vom 22.12. bis 02.01."></label>
      <label class="feld"><span>Text</span><textarea name="text" rows="9" required>${esc(st.text)}</textarea></label>
      <div class="chips-wrap" id="sm-platzhalter">${Object.entries(PLATZHALTER).map(([k, t]) => `<button type="button" class="chip grau" data-ph="${k}" title="${esc(t)}">{${k}}</button>`).join('')}</div>
      <div id="sm-pruefung"></div>
      <div class="karte" style="padding:12px"><div class="mute klein">Vorschau${r.liste[0] ? ` für ${esc(kundenName(r.liste[0].kunde))}` : ''}</div><b id="sm-vb"></b><pre id="sm-vt" class="sm-vorschau"></pre></div>
      <button type="button" class="btn sekundaer block" id="sm-test" ${betrieb.email ? '' : 'disabled'}>Testmail an mich (${esc(betrieb.email || 'E-Mail in Firmendaten fehlt')})</button>
      <button type="submit" class="btn block" id="sm-senden">An ${r.liste.length} Empfänger senden</button>
    </form>
    <div id="sm-fortschritt"></div>
    ${verlauf.length ? `<div class="label" style="margin-top:18px">Gesendet</div><div class="karte">${verlauf.map((v) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(v.betreff)}</span><span class="zeile-sub">${esc(formatDatum(v.datum))} · ${esc(SERIEN_ARTEN[v.art]?.name || '')} · ${v.gesendet} gesendet${v.fehler ? ` · ${v.fehler} Fehler` : ''}${v.abgebrochen ? ' · abgebrochen' : ''}</span></span></div>`).join('')}</div>` : ''}`;
  const form = view.querySelector('#smf');
  const leseFilter = () => { const d = formularDaten(form); return { art: d.art, typ: d.typ, kunden: d.kunden, plz: d.plz, ort: d.ort, seit: d.seit, gewerk: d.gewerk }; };
  const merke = () => { serienStand = { ...serienStand, betreff: form.betreff.value, text: form.text.value }; };
  // Filter ändern → neu zeichnen (Text bleibt erhalten)
  for (const n of ['art', 'typ', 'kunden', 'plz', 'ort', 'seit', 'gewerk']) {
    form.querySelectorAll(`[name="${n}"]`).forEach((el) => el.addEventListener('change', () => { merke(); serienStand.filter = leseFilter(); route({ scroll: window.scrollY }); }));
  }
  const mitSig = signaturAktiv();
  const vorschau = () => {
    merke();
    const fehl = unbekanntePlatzhalter(form.betreff.value, form.text.value);
    view.querySelector('#sm-pruefung').innerHTML = fehl.length ? `<p class="hinweis-band warn klein">Unbekannte Platzhalter: ${esc(fehl.map((x) => `{${x}}`).join(', '))}</p>` : '';
    if (!r.liste[0]) { view.querySelector('#sm-vb').textContent = ''; view.querySelector('#sm-vt').textContent = 'Keine Empfänger.'; return; }
    const m = serienMail({ betreff: form.betreff.value, text: form.text.value, empf: r.liste[0], betrieb, mitSignatur: mitSig });
    view.querySelector('#sm-vb').textContent = m.betreff;
    view.querySelector('#sm-vt').textContent = m.text;
  };
  form.betreff.addEventListener('input', vorschau);
  form.text.addEventListener('input', vorschau);
  vorschau();
  view.querySelectorAll('[data-ph]').forEach((b) => b.addEventListener('click', () => {
    const t = form.text;
    const pos = t.selectionStart ?? t.value.length;
    t.value = `${t.value.slice(0, pos)}{${b.dataset.ph}}${t.value.slice(t.selectionEnd ?? pos)}`;
    t.focus();
    t.selectionStart = t.selectionEnd = pos + b.dataset.ph.length + 2;
    vorschau();
  }));
  const verbinde = async () => {
    if (mail.bereit()) return;
    await mail.vorbereiten();
    await mail.verbinden();
  };
  view.querySelector('#sm-test').addEventListener('click', async () => {
    try {
      pruefeSerie({ betreff: form.betreff.value, text: form.text.value, liste: r.liste.length ? r.liste : [{}] });
      await verbinde();
      const beispiel = r.liste[0] || { kunde: { vorname: 'Max', nachname: 'Mustermann', anrede: 'Herr' }, email: betrieb.email, letztesProjekt: null };
      const m = serienMail({ betreff: form.betreff.value, text: form.text.value, empf: beispiel, betrieb, mitSignatur: mitSig });
      await sendeMail({ an: betrieb.email, betreff: `[Test] ${m.betreff}`, text: m.text, antwortAn: betrieb.email || '' });
      toast(`Testmail an ${betrieb.email} gesendet`, 'ok');
    } catch (err) { toast(err.message, 'fehler'); }
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (serienLaeuft) return;
    try {
      pruefeSerie({ betreff: form.betreff.value, text: form.text.value, liste: r.liste });
      if (!(await bestaetigen(`„${form.betreff.value}“ jetzt an ${r.liste.length} Kunden senden? Jede Mail geht einzeln über dein Gmail (etwa ${Math.ceil((r.liste.length * PAUSE_MS) / 60000)} Min.).`, { ja: 'Senden', gefahr: false }))) return;
      await verbinde();
    } catch (err) { toast(err.message, 'fehler'); return; }
    const betreff = form.betreff.value;
    const text = form.text.value;
    const liste = r.liste.slice();
    const box = view.querySelector('#sm-fortschritt');
    serienLaeuft = { abbrechen: false };
    form.querySelectorAll('button, input, textarea, select').forEach((el) => { el.disabled = true; });
    let gesendet = 0;
    const fehler = [];
    const zeige = () => {
      box.innerHTML = `<div class="karte" style="padding:12px;margin-top:12px"><b>${gesendet + fehler.length} von ${liste.length}</b> · ${gesendet} gesendet${fehler.length ? `, ${fehler.length} Fehler` : ''}
        <div class="sm-balken"><span style="width:${Math.round(((gesendet + fehler.length) / liste.length) * 100)}%"></span></div>
        ${serienLaeuft ? '<button type="button" class="btn sekundaer block" id="sm-stopp">Abbrechen</button>' : ''}
        ${fehler.length ? `<details><summary class="mute klein">Fehler</summary>${fehler.map((x) => `<div class="klein">${esc(x.email)}: ${esc(x.fehler)}</div>`).join('')}</details>` : ''}</div>`;
      box.querySelector('#sm-stopp')?.addEventListener('click', () => { if (serienLaeuft) serienLaeuft.abbrechen = true; });
    };
    zeige();
    for (const empf of liste) {
      if (serienLaeuft.abbrechen) break;
      try {
        const m = serienMail({ betreff, text, empf, betrieb, mitSignatur: mitSig });
        await sendeMail({ an: m.an, betreff: m.betreff, text: m.text, antwortAn: betrieb.email || '' });
        gesendet += 1;
      } catch (err) {
        fehler.push({ email: empf.email, fehler: err.message });
        if (err.code === 'kein-token') break; // Google-Sitzung weg: nicht weiter versuchen
      }
      zeige();
      await new Promise((ok) => { setTimeout(ok, PAUSE_MS); });
    }
    const abgebrochen = serienLaeuft.abbrechen || gesendet + fehler.length < liste.length;
    serienLaeuft = null;
    await speichereBetrieb({ serienmails: serienProtokoll(betrieb.serienmails, { id: uid(), datum: heuteIso(), betreff, art: st.filter.art || 'info', gesendet, fehler: fehler.length, abgebrochen, empfaenger: liste.length }) });
    zeige();
    toast(`${gesendet} Mail${gesendet === 1 ? '' : 's'} gesendet${fehler.length ? `, ${fehler.length} Fehler` : ''}${abgebrochen ? ' (abgebrochen)' : ''}`, fehler.length || abgebrochen ? 'fehler' : 'ok');
    form.querySelectorAll('button, input, textarea, select').forEach((el) => { el.disabled = false; });
  });
}

// ---------------------------------------------------------------------------
// Subunternehmer: Stammdaten, Freistellung (§ 48b EStG), Nachweise, Vergaben
// ---------------------------------------------------------------------------
const SUB_STATUS = {
  gueltig: ['ok', 'Freistellung gültig'], laeuftAb: ['gelb', 'Freistellung läuft ab'], abgelaufen: ['rot', 'Freistellung abgelaufen'],
  fehlt: ['rot', 'Keine Freistellung'], nochNicht: ['gelb', 'Freistellung noch nicht gültig'],
};

async function renderSubunternehmer() {
  const heute = heuteIso();
  const [subs, projekte, belege] = await Promise.all([store.list('subunternehmer').catch(() => []), store.list('projekte'), store.list('belege').catch(() => [])]);
  const liste = subs.filter((x) => !x._geloescht).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const daten = liste.map((x) => ({ sub: x, u: subUebersicht(x, { projekte, belege, heute }), f: freistellungStatus(x, heute) }));
  const probleme = daten.filter((x) => x.u.warnungen.some((w) => w.stufe === 'rot' || w.stufe === 'gelb'));
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Subunternehmer</h1>
    <p class="mute">Nachunternehmer mit Freistellungsbescheinigung (§ 48b EStG) und Nachweisen. Läuft etwas ab, siehst du es hier und beim Bezahlen der Rechnung.</p>
    ${probleme.length ? `<p class="hinweis-band warn" id="sub-warnung">⚠️ ${probleme.length} Subunternehmer mit fehlenden oder ablaufenden Nachweisen.</p>` : ''}
    <div class="karte" id="sub-liste">${daten.map(({ sub: x, u, f }) => `<button type="button" class="zeile" data-sub="${esc(x.id)}">
      <span class="zeile-main"><span class="zeile-titel">${esc(x.name)}${x.gewerk ? ` <span class="mute">· ${esc(x.gewerk)}</span>` : ''}</span>
      <span class="zeile-sub"><span class="marke ${SUB_STATUS[f.status][0]}">${esc(SUB_STATUS[f.status][1])}</span>${f.status === 'gueltig' || f.status === 'laeuftAb' ? ` bis ${esc(formatDatum(x.freistellung.gueltigBis))}` : ''}${u.warnungen.filter((w) => w.art === 'nachweis').map((w) => ` · ${esc(w.text)}`).join('')}</span>
      <span class="zeile-sub">${u.vergaben.length} Vergabe${u.vergaben.length === 1 ? '' : 'n'} · ${esc(formatEuro(u.vergeben))} vergeben · ${esc(formatEuro(u.abgerechnet))} abgerechnet${u.offen ? ` · ${esc(formatEuro(u.offen))} offen` : ''}</span></span>
      <span class="chev">›</span></button>`).join('') || '<div class="leer"><div class="leer-icon">🤝</div><p>Noch keine Subunternehmer angelegt.</p></div>'}</div>
    <button type="button" class="btn block" id="sub-neu" style="margin-top:12px">＋ Subunternehmer</button>
    <p class="mute klein" style="margin-top:12px">Bauabzugsteuer: Ohne gültige Freistellungsbescheinigung am Zahltag müssen Unternehmer bei Bauleistungen 15 % des Bruttobetrags einbehalten und ans Finanzamt des Subunternehmers abführen – außer die Zahlungen an ihn bleiben im Jahr bei höchstens ${esc(formatEuro(BAUABZUG_BAGATELLE))}. Die App weist darauf hin; im Zweifel das Steuerbüro fragen.</p>`;
  view.querySelector('#sub-neu').addEventListener('click', () => subSheet(null));
  view.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => subSheet(liste.find((x) => x.id === b.dataset.sub), { projekte, belege })));
}

async function nachweisDatei(file, art) {
  if (!file) return null;
  if (file.size > 10 * 1024 * 1024) throw new Error('Die Datei ist zu groß (max. 10 MB).');
  if (!/^(application\/pdf|image\/)/.test(file.type || '')) throw new Error('Bitte ein PDF oder Foto wählen.');
  const { pfad, url } = await dateien.hochladen(`sub-${art}-${uid()}`, file.name || 'Nachweis.pdf', file, file.type);
  return { url, pfad, name: String(file.name || 'Nachweis').slice(0, 80), mime: file.type };
}

function subSheet(x, { projekte = [], belege = [] } = {}) {
  const heute = heuteIso();
  const fs = x?.freistellung || {};
  let fsDatei = fs.datei || null;
  let nachweise = [...(x?.nachweise || [])];
  const hochgeladen = [];
  const feld = (name, label, wert, attrs = '') => `<label class="feld"><span>${label}</span><input name="${name}" value="${esc(wert ?? '')}" ${attrs}></label>`;
  const u = x ? subUebersicht(x, { projekte, belege, heute }) : null;
  const nachweisListe = () => nachweise.map((n, i) => {
    const g = n.gueltigBis ? (n.gueltigBis < heute ? 'rot' : '') : '';
    return `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(n.bezeichnung || NACHWEIS_ARTEN.find(([k]) => k === n.art)?.[1] || 'Nachweis')}</span>
      <span class="zeile-sub">${n.gueltigBis ? `<span class="${g ? 'marke rot' : ''}">gültig bis ${esc(formatDatum(n.gueltigBis))}</span>` : 'ohne Ablaufdatum'}${n.datei ? ` · <a href="#" data-nw-auf="${i}">📄 ansehen</a>` : ''}</span></span>
      <button type="button" class="rund klein-rund" data-nw-weg="${i}" aria-label="Entfernen">✕</button></div>`;
  }).join('') || '<p class="mute klein" style="padding:8px 0">Noch keine weiteren Nachweise.</p>';
  const s = sheet(`<h3>${x ? esc(x.name) : 'Neuer Subunternehmer'}</h3>
    ${u ? `${u.warnungen.map((w) => `<p class="hinweis-band ${w.stufe === 'rot' ? 'warn' : ''} klein">${esc(w.text)}</p>`).join('')}
      <div class="kacheln"><div class="kachel"><span class="kachel-titel">Vergeben</span><b>${esc(formatEuro(u.vergeben))}</b><span class="kachel-sub">${u.vergaben.length} Vergaben</span></div>
      <div class="kachel"><span class="kachel-titel">Abgerechnet netto</span><b>${esc(formatEuro(u.abgerechnet))}</b><span class="kachel-sub">${u.offen ? `${esc(formatEuro(u.offen))} offen` : 'nichts offen'}</span></div></div>
      ${u.vergaben.length ? `<div class="karte" style="margin-bottom:12px">${u.vergaben.map((v) => `<a class="zeile" href="#/p/${encodeURIComponent(v.projekt.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(v.leistung)}</span><span class="zeile-sub">${esc(v.projekt.titel || 'Projekt')} · ${esc(VERGABE_STATUS[v.status])}</span></span><span class="betrag">${esc(formatEuro(v.betrag))}</span></a>`).join('')}</div>` : ''}` : ''}
    <form id="subf" class="stack">
      ${feld('name', 'Firma *', x?.name, 'required')}
      <div class="reihe">${feld('gewerk', 'Gewerk', x?.gewerk, 'placeholder="z. B. Trockenbau"')}${feld('ansprechpartner', 'Ansprechpartner', x?.ansprechpartner)}</div>
      <div class="reihe">${feld('telefon', 'Telefon', x?.telefon, 'type="tel"')}${feld('email', 'E-Mail', x?.email, 'type="email"')}</div>
      ${feld('strasse', 'Straße', x?.strasse)}
      <div class="reihe">${feld('plz', 'PLZ', x?.plz, 'inputmode="numeric"')}${feld('ort', 'Ort', x?.ort)}</div>
      <div class="reihe">${feld('steuernummer', 'Steuernummer', x?.steuernummer)}${feld('ustId', 'USt-IdNr.', x?.ustId)}</div>
      <div class="reihe">${feld('iban', 'IBAN', x?.iban)}${feld('stundensatz', 'Stundensatz netto (€)', x?.stundensatz, 'inputmode="decimal"')}</div>
      <div class="label">Freistellungsbescheinigung (§ 48b EStG)</div>
      <div class="reihe">${feld('fs_nummer', 'Nummer', fs.nummer)}${feld('fs_finanzamt', 'Finanzamt', fs.finanzamt)}</div>
      <div class="reihe">${feld('fs_gueltigAb', 'Gültig ab', fs.gueltigAb, 'type="date"')}${feld('fs_gueltigBis', 'Gültig bis', fs.gueltigBis, 'type="date"')}</div>
      <label class="feld"><span>Nur für einen Auftrag? (sonst leer)</span><select name="fs_nurAuftrag"><option value="">Für alle Aufträge</option>${projekte.filter((p) => !p._geloescht && ['angenommen', 'berechnet'].includes(p.status)).map((p) => `<option value="${esc(p.id)}" ${p.id === fs.nurAuftrag ? 'selected' : ''}>${esc(p.titel || 'Projekt')}</option>`).join('')}</select></label>
      <div class="zeile" style="padding:4px 0"><span class="zeile-main" id="sub-fs-datei">${fsDatei ? `📄 <a href="#" id="sub-fs-auf">${esc(fsDatei.name)}</a>` : '<span class="mute">Bescheinigung noch nicht hochgeladen</span>'}</span>
        <label class="btn sekundaer klein">PDF/Foto<input type="file" id="sub-fs-upload" accept="application/pdf,image/*" hidden></label></div>
      <div class="label">Weitere Nachweise</div>
      <div id="sub-nachweise">${nachweisListe()}</div>
      <details><summary class="mute klein" style="cursor:pointer">＋ Nachweis hinzufügen</summary>
        <div class="reihe" style="margin-top:8px"><label class="feld"><span>Art</span><select id="nw-art">${NACHWEIS_ARTEN.map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></label>
        <label class="feld"><span>Gültig bis</span><input type="date" id="nw-bis"></label></div>
        <label class="btn sekundaer block">Datei wählen und hinzufügen<input type="file" id="nw-datei" accept="application/pdf,image/*" hidden></label>
        <button type="button" class="btn sekundaer block" id="nw-ohne" style="margin-top:6px">Ohne Datei hinzufügen</button>
      </details>
      <label class="feld"><span>Notiz</span><textarea name="notiz" rows="2">${esc(x?.notiz || '')}</textarea></label>
      <button type="submit" class="btn block">Speichern</button>
      ${x ? '<button type="button" class="btn gefahr block" id="sub-weg">Löschen</button>' : ''}
    </form>`);
  const form = s.querySelector('#subf');
  const zeichneNachweise = () => {
    s.querySelector('#sub-nachweise').innerHTML = nachweisListe();
    s.querySelectorAll('[data-nw-weg]').forEach((b) => b.addEventListener('click', () => { nachweise.splice(Number(b.dataset.nwWeg), 1); zeichneNachweise(); }));
    s.querySelectorAll('[data-nw-auf]').forEach((a) => a.addEventListener('click', (ev) => { ev.preventDefault(); oeffneDatei(nachweise[Number(a.dataset.nwAuf)].datei.url); }));
  };
  zeichneNachweise();
  const fsAuf = () => s.querySelector('#sub-fs-auf')?.addEventListener('click', (ev) => { ev.preventDefault(); oeffneDatei(fsDatei.url); });
  fsAuf();
  s.querySelector('#sub-fs-upload').addEventListener('change', async (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    try {
      const d = await nachweisDatei(f, 'fs');
      if (!d) return;
      hochgeladen.push(d);
      fsDatei = d;
      s.querySelector('#sub-fs-datei').innerHTML = `📄 <a href="#" id="sub-fs-auf">${esc(d.name)}</a>`;
      fsAuf();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  const neuerNachweis = (d) => {
    nachweise.push({ id: uid(), art: s.querySelector('#nw-art').value, gueltigBis: s.querySelector('#nw-bis').value, datei: d });
    s.querySelector('#nw-bis').value = '';
    zeichneNachweise();
  };
  s.querySelector('#nw-datei').addEventListener('change', async (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    try { const d = await nachweisDatei(f, 'nw'); if (d) { hochgeladen.push(d); neuerNachweis(d); } } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#nw-ohne').addEventListener('click', () => neuerNachweis(null));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const d = formularDaten(form);
      const neu = subDatensatz({
        ...d, nachweise,
        freistellung: { nummer: d.fs_nummer, finanzamt: d.fs_finanzamt, gueltigAb: d.fs_gueltigAb, gueltigBis: d.fs_gueltigBis, nurAuftrag: d.fs_nurAuftrag, datei: fsDatei },
      }, { id: uid(), alt: x || {} });
      for (const k of Object.keys(neu)) if (k.startsWith('fs_')) delete neu[k];
      await store.put('subunternehmer', neu);
      // ersetzte/entfernte Dateien aufräumen
      const behalten = new Set([neu.freistellung.datei?.pfad, ...neu.nachweise.map((n) => n.datei?.pfad)].filter(Boolean));
      const vorher = [x?.freistellung?.datei, ...(x?.nachweise || []).map((n) => n.datei), ...hochgeladen].filter(Boolean);
      for (const alt of vorher) if (alt.pfad && !behalten.has(alt.pfad)) await dateien.loeschen(alt.pfad).catch(() => {});
      toast('Gespeichert', 'ok');
      schliesseSheet();
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#sub-weg')?.addEventListener('click', async () => {
    if (u?.vergaben.length && !(await bestaetigen(`${x.name} hat ${u.vergaben.length} Vergabe(n) in Projekten. Trotzdem löschen? Die Vergaben bleiben im Projekt stehen.`, { ja: 'Löschen' }))) return;
    if (!u?.vergaben.length && !(await bestaetigen(`${x.name} löschen?`, { ja: 'Löschen' }))) return;
    await store.remove('subunternehmer', x.id);
    for (const d of [x.freistellung?.datei, ...(x.nachweise || []).map((n) => n.datei)]) if (d?.pfad) await dateien.loeschen(d.pfad).catch(() => {});
    toast('Gelöscht', 'ok');
    schliesseSheet();
    route();
  });
}

/** Projekt: an Subunternehmer vergebene Leistungen mit abgerechnetem Stand. */
function vergabenAbschnitt(p, subs = [], belege = []) {
  const liste = vergabenStand(p, belege);
  if (!liste.length && !['angenommen', 'berechnet'].includes(p.status) && !subs.length) return '';
  const subName = (id) => subs.find((x) => x.id === id)?.name || 'Subunternehmer (gelöscht)';
  const heute = heuteIso();
  return `<h2 class="h2">Subunternehmer <small>vergebene Leistungen</small></h2>
    <div class="karte" id="vergaben">
      ${liste.map((v) => {
        const sub = subs.find((x) => x.id === v.subId);
        const w = sub ? subWarnungen(sub, heute).filter((x) => x.art === 'freistellung') : [];
        return `<button type="button" class="zeile" data-vergabe="${esc(v.id)}">
          <span class="zeile-main"><span class="zeile-titel">${esc(v.leistung)}</span>
          <span class="zeile-sub">${esc(subName(v.subId))} · ${esc(VERGABE_STATUS[v.status])}${v.von ? ` · ${esc(formatDatum(v.von))}${v.bis ? `–${esc(formatDatum(v.bis))}` : ''}` : ''}</span>
          <span class="zeile-sub">${esc(formatEuro(v.abgerechnet))} von ${esc(formatEuro(v.betrag))} abgerechnet${v.ueber ? ' <span class="marke rot">überschritten</span>' : ''}${w.map((x) => ` <span class="marke ${x.stufe === 'rot' ? 'rot' : 'gelb'}">${esc(x.text)}</span>`).join('')}</span></span>
          <span class="betrag">${esc(formatEuro(v.betrag))}</span></button>`;
      }).join('') || '<p class="mute" style="padding:12px">Noch nichts vergeben.</p>'}
      ${liste.length ? `<p class="mute klein" style="padding:4px 12px 8px">Vergeben ${esc(formatEuro(liste.reduce((s, v) => s + v.betrag, 0)))} · abgerechnet ${esc(formatEuro(liste.reduce((s, v) => s + v.abgerechnet, 0)))} (Eingangsrechnungen „Fremdleistung“ mit Subunternehmer)</p>` : ''}
    </div>
    <button type="button" class="btn sekundaer block" id="vergabe-neu" style="margin-top:8px">＋ Leistung vergeben</button>`;
}

function bindeVergaben(p, subs = []) {
  const sheetFuer = (v) => {
    if (!subs.length) { toast('Lege zuerst einen Subunternehmer an (Menü › Subunternehmer).', 'fehler'); return; }
    const s = sheet(`<h3>${v ? 'Vergabe bearbeiten' : 'Leistung vergeben'}</h3>
      <form id="vgf">
        <label class="feld"><span>Subunternehmer</span><select name="subId" required>${subs.filter((x) => !x._geloescht).sort((a, b) => a.name.localeCompare(b.name, 'de')).map((x) => `<option value="${esc(x.id)}" ${x.id === v?.subId ? 'selected' : ''}>${esc(x.name)}${x.gewerk ? ` (${esc(x.gewerk)})` : ''}</option>`).join('')}</select></label>
        <div id="vg-warnung"></div>
        <label class="feld"><span>Leistung</span><input name="leistung" value="${esc(v?.leistung || '')}" required placeholder="z. B. Fliesenarbeiten Bad EG"></label>
        <div class="reihe">
          <label class="feld"><span>Vereinbart netto (€)</span><input name="betrag" inputmode="decimal" value="${v ? esc(String(v.betrag).replace('.', ',')) : ''}" required></label>
          <label class="feld"><span>Status</span><select name="status">${Object.entries(VERGABE_STATUS).map(([k, t]) => `<option value="${k}" ${k === (v?.status || 'vergeben') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        </div>
        <div class="reihe">
          <label class="feld"><span>Von</span><input type="date" name="von" value="${esc(v?.von || '')}"></label>
          <label class="feld"><span>Bis</span><input type="date" name="bis" value="${esc(v?.bis || '')}"></label>
        </div>
        <label class="feld"><span>Notiz</span><input name="notiz" value="${esc(v?.notiz || '')}"></label>
        <button class="btn block" type="submit">Speichern</button>
        ${v ? '<button type="button" class="btn gefahr block" id="vg-weg" style="margin-top:8px">Entfernen</button>' : ''}
      </form>`);
    const f = s.querySelector('#vgf');
    const warne = () => {
      const sub = subs.find((x) => x.id === f.subId.value);
      const w = sub ? subWarnungen(sub, heuteIso()) : [];
      s.querySelector('#vg-warnung').innerHTML = w.map((x) => `<p class="hinweis-band ${x.stufe === 'rot' ? 'warn' : ''} klein">${esc(x.text)}</p>`).join('');
    };
    f.subId.addEventListener('change', warne);
    warne();
    const speichere = async (liste) => {
      const frisch = await store.get('projekte', p.id);
      await speichereProjekt({ ...frisch, vergaben: liste(frisch.vergaben || []) });
      schliesseSheet();
      route({ scroll: window.scrollY });
    };
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const neu = vergabeDatensatz({ ...formularDaten(f), datum: v?.datum || heuteIso() }, { id: uid(), alt: v || {} });
        await speichere((l) => (v ? l.map((x) => (x.id === v.id ? neu : x)) : [...l, neu]));
        toast('Gespeichert', 'ok');
      } catch (err) { toast(err.message, 'fehler'); }
    });
    s.querySelector('#vg-weg')?.addEventListener('click', async () => {
      if (!(await bestaetigen('Vergabe entfernen? Zugeordnete Eingangsrechnungen bleiben erhalten.', { ja: 'Entfernen' }))) return;
      await speichere((l) => l.filter((x) => x.id !== v.id));
    });
  };
  view.querySelector('#vergabe-neu')?.addEventListener('click', () => sheetFuer(null));
  view.querySelectorAll('[data-vergabe]').forEach((b) => b.addEventListener('click', () => sheetFuer((p.vergaben || []).find((x) => x.id === b.dataset.vergabe))));
}

// ---------------------------------------------------------------------------
// Kapazitätsübersicht: verfügbare vs. verplante Tage je Woche und Mitarbeiter
// ---------------------------------------------------------------------------
let kapWochen = 8;
async function renderKapazitaet() {
  const heute = heuteIso();
  const [kiP, kk, termine, alle, akten, teamZeiten] = await Promise.all([
    store.list('projekte'), store.list('kunden'), tafel.termine().catch(() => []), tafel.mitarbeiter().catch(() => []),
    store.list('mitarbeiter').catch(() => []), zeitQuelle.liste().catch(() => []),
  ]);
  // Akte-Daten (Wochenstunden, Arbeitstage, Abwesenheiten) wie in der Mitarbeiterakte zusammenführen
  const akteVon = Object.fromEntries(akten.map((a) => [a.id, a]));
  const mitarbeiter = [...alle.map((b) => ({ ...(akteVon[b.id] || {}), ...b, ...(!tafel.eigen && akteVon[b.id]?.wochenstunden !== undefined && akteVon[b.id]?.wochenstunden !== '' ? { wochenstunden: akteVon[b.id].wochenstunden } : {}) })),
    ...akten.filter((a) => !alle.some((b) => b.id === a.id) && !a.nurAkte)];
  const land = betrieb.bundesland || 'NW';
  const eintraege = plantafelEintraege({ termine, kiProjekte: kiP, kiKunden: kk });
  const wochen = kapazitaetWochen({ mitarbeiter, eintraege, start: heute, wochen: kapWochen, land });
  const aktiveZahl = wochen[0]?.zeilen.length || 0;
  const stdTag = aktiveZahl ? wochen[0].zeilen.reduce((s, z) => s + z.stundenProTag, 0) / aktiveZahl : 8;
  const stundenVon = Object.fromEntries((wochen[0]?.zeilen || []).map((z) => [z.id, z.stundenProTag]));
  const bestand = auftragsBestand({ projekte: kiP, teamZeiten, eintraege, heute, stundenProTag: stdTag, stundenVon, land });
  const rw = reichweite(wochen, bestand.offen);
  const kName = Object.fromEntries(kk.map((k) => [k.id, k.firma || [k.vorname, k.nachname].filter(Boolean).join(' ')]));
  const zahl = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
  const farbe = (q) => (q === null ? '' : q > 100 ? 'kap-ueber' : q >= 85 ? 'kap-voll' : q >= 50 ? 'kap-mittel' : 'kap-frei');
  const zelle = (z) => (z.verfuegbar === 0 && !z.geplant
    ? `<td class="kap-zelle kap-weg" title="${esc(`${z.abwesend ? 'abwesend' : 'kein Arbeitstag'}${z.konflikte ? ` · ${z.konflikte}× verplant trotz Abwesenheit` : ''}`)}">${z.abwesend ? '🏖' : '–'}${z.konflikte ? '<i class="kap-konflikt">!</i>' : ''}</td>`
    : `<td class="kap-zelle ${farbe(z.auslastung)}" title="${esc(`${zahl(z.geplant)} von ${zahl(z.verfuegbar)} Tagen verplant · ${zahl(z.stunden.frei)} Std. frei${z.abwesend ? ` · ${zahl(z.abwesend)} Tg. abwesend` : ''}${z.konflikte ? ` · ${z.konflikte}× verplant trotz Abwesenheit` : ''}`)}">
        <b>${z.auslastung === null ? '–' : `${z.auslastung}%`}</b><small>${zahl(z.frei)} Tg. frei</small>${z.konflikte ? '<i class="kap-konflikt">!</i>' : ''}</td>`);
  const konflikte = wochen.flatMap((w) => w.zeilen.filter((z) => z.konflikte).map((z) => `${z.name} (KW ${w.kw})`));
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Kapazität</h1>
    <p class="mute">Verfügbare Arbeitstage je Mitarbeiter (laut Akte, ohne Feiertage, Urlaub und Krankheit) gegen die in der <a href="#/team">Plantafel</a> verplanten Tage.</p>
    <div class="kacheln" style="margin-bottom:12px">
      <div class="kachel"><span class="kachel-titel">Diese Woche frei</span><b>${esc(zahl(wochen[0]?.summe.frei || 0))} Tage</b><span class="kachel-sub">${esc(zahl(wochen[0]?.summe.stunden.frei || 0))} Std.</span></div>
      <div class="kachel"><span class="kachel-titel">${kapWochen} Wochen frei</span><b>${esc(zahl(wochen.reduce((s, w) => s + w.summe.frei, 0)))} Tage</b><span class="kachel-sub">${esc(zahl(wochen.reduce((s, w) => s + w.summe.stunden.frei, 0)))} Std.</span></div>
      <div class="kachel" id="kap-bestand"><span class="kachel-titel">Noch einzuplanen</span><b>${esc(zahl(bestand.offen))} Std.</b><span class="kachel-sub">${rw.woche ? `belegt bis KW ${rw.woche.kw}` : bestand.offen > 0 ? `${esc(zahl(rw.fehlen))} Std. mehr als frei` : 'alles eingeplant'}</span></div>
    </div>
    ${konflikte.length ? `<p class="hinweis-band warn">⚠️ Verplant trotz Urlaub/Krankheit: ${esc(konflikte.join(', '))}</p>` : ''}
    ${!aktiveZahl ? '<div class="leer"><div class="leer-icon">👷</div><p>Noch keine Mitarbeiter. Lege sie unter Team an – mit Wochenstunden und Arbeitstagen in der Akte.</p></div>' : `
    <div class="kap-scroll"><table class="kap-tabelle" id="kap-tabelle">
      <thead><tr><th></th>${wochen.map((w) => `<th>KW ${w.kw}<small>${esc(formatDatum(w.von).slice(0, 6))}</small></th>`).join('')}</tr></thead>
      <tbody>
        ${wochen[0].zeilen.map((z, i) => `<tr><th class="kap-name"><span class="punkt" style="background:${esc(z.farbe || '#999')}"></span>${esc(z.name)}</th>${wochen.map((w) => zelle(w.zeilen[i])).join('')}</tr>`).join('')}
        <tr class="kap-summe"><th>Gesamt</th>${wochen.map((w) => `<td class="kap-zelle ${farbe(w.summe.auslastung)}"><b>${w.summe.auslastung === null ? '–' : `${w.summe.auslastung}%`}</b><small>${esc(zahl(w.summe.frei))} Tg. frei</small></td>`).join('')}</tr>
        ${wochen.some((w) => w.ohneZuteilung) ? `<tr><th class="kap-name mute">Ohne Zuteilung</th>${wochen.map((w) => `<td class="kap-zelle">${w.ohneZuteilung ? `<small>${esc(zahl(w.ohneZuteilung))} Tg.</small>` : ''}</td>`).join('')}</tr>` : ''}
      </tbody>
    </table></div>
    <div class="kap-legende mute klein"><span class="kap-frei">unter 50 %</span><span class="kap-mittel">50–84 %</span><span class="kap-voll">85–100 %</span><span class="kap-ueber">über 100 %</span></div>
    <div style="display:flex;gap:8px;margin-top:8px">${[4, 8, 13].map((n) => `<button type="button" class="chip ${n === kapWochen ? 'aktiv' : ''}" data-kap-wochen="${n}">${n} Wochen</button>`).join('')}</div>`}
    <div class="label" style="margin-top:18px"><span>Auftragsbestand</span><span>${esc(zahl(bestand.soll))} Std. kalkuliert</span></div>
    <div class="karte" id="kap-auftraege">${bestand.liste.map((x) => `<a class="zeile" href="#/p/${encodeURIComponent(x.projekt.id)}">
      <span class="zeile-main"><span class="zeile-titel">${esc(x.projekt.titel || 'Projekt')}${kName[x.projekt.kundeId] ? ` · ${esc(kName[x.projekt.kundeId])}` : ''}</span>
      <span class="zeile-sub">${esc(zahl(x.soll))} Std. kalkuliert · ${esc(zahl(x.ist))} gearbeitet · ${esc(zahl(x.geplant))} eingeplant</span></span>
      <span class="betrag ${x.offen > 0 ? 'minus' : ''}">${x.offen > 0 ? `${esc(zahl(x.offen))} Std. offen` : '✓'}</span></a>`).join('') || '<p class="mute" style="padding:12px">Keine beauftragten, noch nicht abgerechneten Projekte.</p>'}</div>
    <p class="mute klein" style="margin-top:8px">Kalkulierte Stunden aus den Arbeitspositionen (Auftrag), gearbeitete aus der Zeiterfassung, eingeplante aus der Plantafel ab heute (Tage × Stunden pro Tag der eingeteilten Mitarbeiter).</p>`;
  view.querySelectorAll('[data-kap-wochen]').forEach((b) => b.addEventListener('click', () => { kapWochen = Number(b.dataset.kapWochen); route(); }));
}

// ---------------------------------------------------------------------------
// Briefpapier: eigenes Briefpapier (PDF/Bild) unter die Kunden-PDFs legen
// ---------------------------------------------------------------------------
async function briefpapierHochladen(file) {
  if (!file) return null;
  if (file.size > BRIEFPAPIER_MAX) throw new Error('Das Briefpapier ist zu groß (max. 5 MB).');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const typ = briefpapierTyp(bytes, file.type);
  if (!typ) throw new Error('Briefpapier bitte als PDF, PNG oder JPG.');
  if (typ === 'pdf') {
    await (await import('./pdf.js')).pruefeBriefpapierPdf(bytes);
  }
  const mime = typ === 'pdf' ? 'application/pdf' : typ === 'png' ? 'image/png' : 'image/jpeg';
  const name = String(file.name || `Briefpapier.${typ}`).slice(0, 80);
  const { pfad, url } = await dateien.hochladen(`briefpapier-${uid()}`, name, new Blob([bytes], { type: mime }), mime);
  return { url, pfad, typ, name };
}

function briefpapierSheet() {
  const e = briefpapierEinstellung(betrieb.briefpapier);
  const datei = (d) => (d ? `📄 ${esc(d.name || d.typ.toUpperCase())}` : '<span class="mute">noch keine Datei</span>');
  const s = sheet(`<h3>Briefpapier</h3>
    <p class="mute">Hast du gedrucktes Briefpapier (Logo, Kopf, Fußzeile mit Bank und Steuernummer)? Lade es als PDF (A4) oder Bild hoch – es liegt dann unter Angeboten, Rechnungen, Mahnungen, Lieferscheinen, Aufmaß, Regieberichten und Protokollen.</p>
    <form id="bpf" class="stack">
      <div class="karte" style="padding:12px">
        <div class="zeile-titel">Erste Seite</div>
        <div class="zeile-sub" id="bp-erste">${datei(e.erste)}</div>
        <label class="btn sekundaer" style="margin-top:8px">Datei wählen<input type="file" id="bp-datei-erste" accept="application/pdf,image/png,image/jpeg" hidden></label>
      </div>
      <label class="feld"><span>Folgeseiten</span><select name="folgeModus">${Object.entries(FOLGE_MODI).map(([k, t]) => `<option value="${k}" ${k === e.folgeModus ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <div class="karte" style="padding:12px" id="bp-folge-feld" ${e.folgeModus === 'eigen' ? '' : 'hidden'}>
        <div class="zeile-titel">Folgeseiten</div>
        <div class="zeile-sub" id="bp-folge">${datei(e.folge)}</div>
        <label class="btn sekundaer" style="margin-top:8px">Datei wählen<input type="file" id="bp-datei-folge" accept="application/pdf,image/png,image/jpeg" hidden></label>
      </div>
      <label class="feld"><span>Text auf Folgeseiten beginnt … mm vom oberen Rand</span><input name="folgeOben" type="number" min="15" max="80" step="1" inputmode="numeric" value="${esc(e.folgeOben)}"></label>
      <label class="check"><input type="checkbox" name="ohneKopf" ${e.ohneKopf ? 'checked' : ''}> Logo und Firmenname oben weglassen (stehen auf dem Briefpapier)</label>
      <label class="check"><input type="checkbox" name="ohneFuss" ${e.ohneFuss ? 'checked' : ''}> Fußzeile mit Firmen- und Bankdaten weglassen</label>
      <p class="mute klein">Tipp: Die Anschrift steht wie üblich im Fensterbereich (DIN 5008), der Text beginnt oben ca. 4,5 cm vom Rand. Ein PDF bleibt gestochen scharf; Bilder am besten mit 150–300 dpi.</p>
      <label class="check"><input type="checkbox" name="aktiv" ${e.aktiv || !betrieb.briefpapier ? 'checked' : ''}> Briefpapier verwenden</label>
      <button type="submit" class="btn block">Speichern</button>
      <button type="button" class="btn sekundaer block" id="bp-probe">Probe-PDF ansehen</button>
      ${e.erste ? '<button type="button" class="btn gefahr block" id="bp-weg">Briefpapier entfernen</button>' : ''}
    </form>`);
  const neu = { erste: e.erste, folge: e.folge };
  const alt = { erste: e.erste, folge: e.folge };
  const form = s.querySelector('#bpf');
  const lesen = () => {
    const d = formularDaten(form);
    return { ...e, ...neu, folgeModus: d.folgeModus, folgeOben: Number(d.folgeOben) || 25, ohneKopf: !!d.ohneKopf, ohneFuss: !!d.ohneFuss, aktiv: !!d.aktiv };
  };
  form.folgeModus.addEventListener('change', () => { s.querySelector('#bp-folge-feld').hidden = form.folgeModus.value !== 'eigen'; });
  for (const art of ['erste', 'folge']) {
    s.querySelector(`#bp-datei-${art}`).addEventListener('change', async (ev) => {
      const f = ev.target.files?.[0];
      ev.target.value = '';
      if (!f) return;
      try {
        toast('Briefpapier wird hochgeladen …');
        const d = await briefpapierHochladen(f);
        // zuvor in diesem Fenster hochgeladene (noch nicht gespeicherte) Datei aufräumen
        if (neu[art] && neu[art] !== alt[art]) await dateien.loeschen(neu[art].pfad).catch(() => {});
        neu[art] = d;
        s.querySelector(`#bp-${art}`).innerHTML = datei(d);
        toast('Hochgeladen – bitte speichern', 'ok');
      } catch (err) { toast(err.message, 'fehler'); }
    });
  }
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const w = lesen();
    if (w.aktiv && !w.erste) { toast('Bitte zuerst das Briefpapier für die erste Seite wählen.', 'fehler'); return; }
    if (w.aktiv && w.folgeModus === 'eigen' && !w.folge) { toast('Bitte das Briefpapier für die Folgeseiten wählen – oder „wie die erste Seite“.', 'fehler'); return; }
    await speichereBetrieb({ briefpapier: briefpapierEinstellung(w) });
    for (const art of ['erste', 'folge']) if (alt[art] && alt[art] !== neu[art]) await dateien.loeschen(alt[art].pfad).catch(() => {});
    toast(w.aktiv ? 'Briefpapier gespeichert' : 'Gespeichert – Briefpapier ist aus', 'ok');
    route({ scroll: window.scrollY });
  });
  s.querySelector('#bp-probe').addEventListener('click', async () => {
    const w = briefpapierEinstellung({ ...lesen(), aktiv: true });
    if (!w.erste) { toast('Bitte zuerst eine Datei wählen.', 'fehler'); return; }
    const heute = heuteIso();
    const projekt = {
      id: 'probe', titel: 'Probe Briefpapier', status: 'angebot',
      angebot: { nummer: 'PROBE', datum: heute, gueltigBis: plusTageIso(heute, 30) },
      ergebnis: { positionen: Array.from({ length: 28 }, (_, i) => ({ id: `p${i}`, art: i % 3 ? 'material' : 'arbeit', bezeichnung: i % 3 ? `Material ${i + 1}` : `Arbeitsleistung ${i + 1}`, einheit: i % 3 ? 'Stk.' : 'Std.', menge: 1 + (i % 4), einzelpreis: 25 + i * 3 })) },
    };
    const kunde = { vorname: 'Erika', nachname: 'Musterfrau', strasse: 'Musterweg 1', plz: '12345', ort: 'Musterstadt' };
    pdfSheet({ titel: 'Probe-PDF', untertitel: 'Angebot mit Musterdaten, zwei Seiten', erzeuge: async () => (await import('./pdf.js')).angebotPdf({ projekt, betrieb: { ...betrieb, briefpapier: w }, kunde }) });
  });
  s.querySelector('#bp-weg')?.addEventListener('click', async () => {
    if (!await bestaetigen('Briefpapier entfernen? Die PDFs nutzen dann wieder den normalen Kopf und die Fußzeile.')) return;
    await speichereBetrieb({ briefpapier: null });
    for (const d of [alt.erste, alt.folge, neu.erste, neu.folge]) if (d?.pfad) await dateien.loeschen(d.pfad).catch(() => {});
    toast('Briefpapier entfernt', 'ok');
    route({ scroll: window.scrollY });
  });
}

// ---------------------------------------------------------------------------
// Liquiditätsvorschau: Kontostand + erwartete Zahlungen je Woche
// ---------------------------------------------------------------------------
const liqEinst = () => ({ kasse: true, verzug: true, puffer: 0, fest: [], ...(betrieb.liquiditaet || {}) });

async function renderLiquiditaet() {
  const e = liqEinst();
  const heute = heuteIso();
  const [projekte, belege, vertraege, kunden, kasse] = await Promise.all([
    store.list('projekte'), store.list('belege').catch(() => []), store.list('vertraege').catch(() => []), store.list('kunden'), store.list('kasse').catch(() => []),
  ]);
  const verzugTage = zahlungsVerzug(projekte, heute);
  const verzug = e.verzug && verzugTage ? verzugTage : 0;
  const bis = plusTageIso(wochenStart(heute), LIQ_WOCHEN * 7 - 1);
  const { posten, ohneDatum } = liquiditaetsPosten({ projekte, belege, vertraege, kunden, betrieb, heute, bis, verzug, fest: e.fest || [] });
  const hatKonto = e.kontostand !== undefined && e.kontostand !== '' && e.kontostand !== null;
  const bar = e.kasse && kasse.length ? kassenBestand(kasse) : 0;
  const anfang = Math.round(((Number(e.kontostand) || 0) + bar) * 100) / 100;
  const wochen = liquiditaetsWochen(posten, { heute, anfang });
  const fazit = liquiditaetsFazit(wochen, { puffer: Number(e.puffer) || 0 });
  const max = Math.max(1, ...wochen.map((w) => Math.abs(w.ende)), Math.abs(anfang));
  const kw = (w) => `KW ${w.kw}`;
  const zeitraum = (w) => `${formatDatum(w.von).slice(0, 6)}–${formatDatum(w.bis).slice(0, 6)}`;
  const vorzeichen = (n) => `${n < 0 ? '−' : ''}${formatEuro(Math.abs(n))}`;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Liquiditätsvorschau</h1>
    <p class="mute">Wie viel Geld in den nächsten ${LIQ_WOCHEN} Wochen voraussichtlich auf dem Konto ist: heutiger Stand plus offene Rechnungen und Abschläge, freiwerdende Einbehalte und kommende Vertragsrechnungen, minus offene Eingangsrechnungen und feste Kosten.</p>
    <div class="karte" style="padding:12px 14px;margin-bottom:12px">
      <div style="display:flex;align-items:center;gap:10px">
        <div style="flex:1"><div class="mute klein">Kontostand${hatKonto && e.stand ? ` am ${esc(formatDatum(e.stand))}` : ''}${e.quelle === 'kontoauszug' ? ' (aus Kontoauszug)' : ''}</div>
        <b style="font-size:22px" id="liq-konto">${hatKonto ? esc(vorzeichen(Number(e.kontostand))) : '–'}</b></div>
        <button type="button" class="btn sekundaer" id="liq-konto-aendern">${hatKonto ? 'Ändern' : 'Eintragen'}</button>
      </div>
      ${kasse.length ? `<label class="check" style="margin-top:8px"><input type="checkbox" id="liq-kasse" ${e.kasse ? 'checked' : ''}> Barkasse einrechnen (${esc(formatEuro(kassenBestand(kasse)))})</label>` : ''}
      <label class="check"><input type="checkbox" id="liq-verzug" ${e.verzug && verzugTage ? 'checked' : ''} ${verzugTage ? '' : 'disabled'}> Zahlungsverhalten berücksichtigen ${verzugTage ? `(Kunden zahlen im Schnitt ${verzugTage} Tag${verzugTage === 1 ? '' : 'e'} nach Fälligkeit)` : '(noch zu wenig bezahlte Rechnungen)'}</label>
    </div>
    ${!hatKonto ? '<p class="hinweis-band">Trag den heutigen Kontostand ein – oder lade im <a href="#/bank">Zahlungsabgleich</a> einen CAMT-Kontoauszug, dann wird er übernommen.</p>' : ''}
    ${fazit.minus ? `<p class="hinweis-band warn" id="liq-fazit">⚠️ In ${esc(kw(fazit.minus))} (${esc(zeitraum(fazit.minus))}) rutscht das Konto voraussichtlich ins Minus: ${esc(vorzeichen(fazit.minus.ende))}. Tiefster Stand ${esc(vorzeichen(fazit.tiefst.ende))} in ${esc(kw(fazit.tiefst))}.</p>`
    : fazit.knapp ? `<p class="hinweis-band" id="liq-fazit">In ${esc(kw(fazit.knapp))} fällt der Stand unter deinen Puffer von ${esc(formatEuro(Number(e.puffer)))}: ${esc(vorzeichen(fazit.knapp.ende))}.</p>`
    : `<p class="mute" id="liq-fazit">✅ Kein Engpass in Sicht. Tiefster Stand: ${esc(vorzeichen(fazit.tiefst.ende))} in ${esc(kw(fazit.tiefst))}.</p>`}
    <div class="liq-diagramm" role="img" aria-label="Kontostand je Woche">${wochen.map((w) => `<div class="liq-saeule" title="${esc(`${kw(w)}: ${vorzeichen(w.ende)}`)}">
      <div class="liq-plus">${w.ende > 0 ? `<span style="height:${Math.round((w.ende / max) * 100)}%"></span>` : ''}</div>
      <div class="liq-minus">${w.ende < 0 ? `<span style="height:${Math.round((-w.ende / max) * 100)}%"></span>` : ''}</div>
      <small>${w.kw}</small></div>`).join('')}</div>
    <div class="karte" id="liq-wochen">${wochen.map((w, i) => `<details class="liq-woche" ${i === 0 && w.posten.length ? 'open' : ''}>
      <summary class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(kw(w))} · ${esc(zeitraum(w))}</span>
        <span class="zeile-sub">${w.ein ? `+${esc(formatEuro(w.ein))}` : ''}${w.ein && w.aus ? ' · ' : ''}${w.aus ? `−${esc(formatEuro(w.aus))}` : ''}${!w.ein && !w.aus ? 'keine Zahlungen' : ''}</span></span>
        <span class="betrag ${w.ende < 0 ? 'minus' : ''}">${esc(vorzeichen(w.ende))}</span></summary>
      ${w.posten.map((x) => `<div class="zeile liq-posten"><span class="zeile-main"><span class="zeile-titel">${esc(x.art)}${x.ueberfaellig ? ' <span class="marke rot">überfällig</span>' : ''}</span><span class="zeile-sub">${esc(formatDatum(x.datum))} · ${esc(x.text)}</span></span><span class="betrag ${x.betrag < 0 ? 'minus' : ''}">${x.betrag < 0 ? '−' : '+'}${esc(formatEuro(Math.abs(x.betrag)))}</span></div>`).join('')}
    </details>`).join('')}</div>
    ${ohneDatum ? `<p class="mute klein" style="margin-top:8px">Noch nicht abgerechnete Aufträge: ${esc(formatEuro(ohneDatum))} – ohne Termin nicht eingerechnet.</p>` : ''}
    <div class="label" style="margin-top:18px"><span>Feste Zahlungen</span></div>
    <div class="karte" id="liq-fest">${(e.fest || []).map((f) => `<button type="button" class="zeile" data-fest="${esc(f.id)}">
      <span class="zeile-main"><span class="zeile-titel">${esc(f.text)}</span><span class="zeile-sub">${esc(FIX_INTERVALLE[f.intervall].name)} ab ${esc(formatDatum(f.ab))}${f.bis ? ` bis ${esc(formatDatum(f.bis))}` : ''}</span></span>
      <span class="betrag ${f.richtung === 'aus' ? 'minus' : ''}">${f.richtung === 'aus' ? '−' : '+'}${esc(formatEuro(f.betrag))}</span></button>`).join('') || '<p class="mute" style="padding:12px">Miete, Löhne, Leasing, Versicherungen, Umsatzsteuer-Vorauszahlung … hier eintragen, damit sie in der Vorschau nicht fehlen.</p>'}</div>
    <button type="button" class="btn sekundaer block" id="liq-fest-neu" style="margin-top:10px">＋ Feste Zahlung</button>
    <label class="feld" style="margin-top:14px"><span>Puffer (Warnung, wenn der Stand darunter fällt)</span><input id="liq-puffer" inputmode="decimal" value="${e.puffer ? esc(String(e.puffer).replace('.', ',')) : ''}" placeholder="z. B. 5.000"></label>`;
  const speichere = async (update) => { await speichereBetrieb({ liquiditaet: { ...liqEinst(), ...update } }); route({ scroll: window.scrollY }); };
  view.querySelector('#liq-kasse')?.addEventListener('change', (ev) => speichere({ kasse: ev.target.checked }));
  view.querySelector('#liq-verzug').addEventListener('change', (ev) => speichere({ verzug: ev.target.checked }));
  view.querySelector('#liq-puffer').addEventListener('change', (ev) => {
    const n = Number(String(ev.target.value).replace(/\./g, '').replace(',', '.')) || 0;
    speichere({ puffer: Math.max(0, n) });
  });
  view.querySelector('#liq-konto-aendern').addEventListener('click', () => {
    const s = sheet(`<h3>Kontostand</h3>
      <form id="lkf">
        <div class="reihe">
          <label class="feld"><span>Betrag</span><input name="betrag" inputmode="decimal" value="${hatKonto ? esc(String(e.kontostand).replace('.', ',')) : ''}" required autofocus placeholder="z. B. 12.500,00 oder -800"></label>
          <label class="feld"><span>Stand vom</span><input type="date" name="stand" value="${esc(heute)}" max="${esc(heute)}" required></label>
        </div>
        <p class="mute klein">Alle Geschäftskonten zusammen. Tipp: Ein CAMT-Kontoauszug im Zahlungsabgleich setzt den Stand automatisch.</p>
        <button class="btn block" type="submit">Speichern</button>
      </form>`);
    s.querySelector('#lkf').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const t = String(ev.target.betrag.value).trim().replace(/\s|€/g, '');
      const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^-?\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t);
      if (!Number.isFinite(n)) { toast('Bitte den Kontostand als Zahl eingeben.', 'fehler'); return; }
      speichere({ kontostand: Math.round(n * 100) / 100, stand: ev.target.stand.value, quelle: 'manuell' });
    });
  });
  const festSheet = (f) => {
    const d = f || { richtung: 'aus', intervall: 'monatlich', ab: heute };
    const s = sheet(`<h3>${f ? esc(f.text) : 'Feste Zahlung'}</h3>
      <form id="lff">
        <label class="feld"><span>Bezeichnung</span><input name="text" maxlength="80" value="${esc(d.text || '')}" required placeholder="z. B. Miete Werkstatt"></label>
        <div class="reihe">
          <label class="feld"><span>Richtung</span><select name="richtung"><option value="aus" ${d.richtung === 'aus' ? 'selected' : ''}>Ausgabe</option><option value="ein" ${d.richtung === 'ein' ? 'selected' : ''}>Einnahme</option></select></label>
          <label class="feld"><span>Betrag</span><input name="betrag" inputmode="decimal" value="${d.betrag ? esc(String(d.betrag).replace('.', ',')) : ''}" required></label>
        </div>
        <div class="reihe">
          <label class="feld"><span>Intervall</span><select name="intervall">${Object.entries(FIX_INTERVALLE).map(([k, x]) => `<option value="${k}" ${k === d.intervall ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
          <label class="feld"><span>Nächste Zahlung</span><input type="date" name="ab" value="${esc(d.ab)}" required></label>
        </div>
        <label class="feld"><span>Endet am (optional)</span><input type="date" name="bis" value="${esc(d.bis || '')}"></label>
        <button class="btn block" type="submit">Speichern</button>
        ${f ? '<button type="button" class="btn gefahr block" id="lff-weg" style="margin-top:8px">Löschen</button>' : ''}
      </form>`);
    s.querySelector('#lff').addEventListener('submit', (ev) => {
      ev.preventDefault();
      try {
        const neu = festePosition({ ...formularDaten(ev.target), id: f?.id }, { id: uid() });
        const liste = (liqEinst().fest || []).filter((x) => x.id !== neu.id);
        speichere({ fest: [...liste, neu].sort((a, b) => a.text.localeCompare(b.text, 'de')) });
      } catch (err) { toast(err.message, 'fehler'); }
    });
    s.querySelector('#lff-weg')?.addEventListener('click', () => speichere({ fest: (liqEinst().fest || []).filter((x) => x.id !== f.id) }));
  };
  view.querySelector('#liq-fest-neu').addEventListener('click', () => festSheet(null));
  view.querySelectorAll('[data-fest]').forEach((b) => b.addEventListener('click', () => festSheet((e.fest || []).find((x) => x.id === b.dataset.fest))));
}

// ---------------------------------------------------------------------------
// Kassenbuch (Barkasse): fortlaufende Nummern, keine Änderungen, Storno,
// Kassensturz mit Zählprotokoll, Monats-PDF/CSV
// ---------------------------------------------------------------------------
let kasseMonatWahl = '';
const MONATSNAMEN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const monatGrenzen = (jm) => {
  const [j, m] = jm.split('-').map(Number);
  return { von: `${jm}-01`, bis: `${jm}-${String(new Date(j, m, 0).getDate()).padStart(2, '0')}`, name: `${MONATSNAMEN[m - 1]} ${j}` };
};
const monatPlus = (jm, n) => { const [j, m] = jm.split('-').map(Number); const d = new Date(j, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

/** Bucht neue Kassenbuchungen mit fortlaufender Nummer (Zähler im Betrieb, per Transaktion). */
async function kasseBuchen(baue) {
  const eintraege = await store.list('kasse');
  const maxNr = eintraege.reduce((m, e) => Math.max(m, Number(e.nr) || 0), 0);
  const ids = [uid(), uid()];
  const neu = await store.transaktion([], (frisch) => {
    const nr = Math.max(Number(frisch.kasseNr) || 0, maxNr) + 1;
    const buchungen = baue({ nr, ids, eintraege });
    return { betrieb: { kasseNr: nr + buchungen.length - 1 }, schreiben: buchungen.map((e) => ['kasse', e]), wert: buchungen };
  });
  betrieb = { ...betrieb, kasseNr: neu[neu.length - 1].nr };
  return neu;
}

async function renderKasse() {
  const eintraege = (await store.list('kasse')).filter((e) => e?.id);
  const heute = heuteIso();
  if (!kasseMonatWahl) kasseMonatWahl = heute.slice(0, 7);
  const g = monatGrenzen(kasseMonatWahl);
  const mon = kassenMonat(eintraege, g.von, g.bis);
  const bestand = kassenBestand(eintraege);
  const storniert = stornierteIds(eintraege);
  const nrById = Object.fromEntries(eintraege.map((e) => [e.id, e.nr]));
  const abg = abgeschlossenBis(eintraege);
  const neg = negativeTage(eintraege);
  const letzteZaehlung = kassenVerlauf(eintraege).filter((e) => e.art === 'zaehlung').pop();
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Kassenbuch</h1>
    <p class="mute">Für Bargeld im Betrieb: jede Einnahme und Ausgabe am selben Tag erfassen. Buchungen sind fortlaufend nummeriert und lassen sich nicht ändern oder löschen – Fehler korrigierst du mit einem Storno. Der Kassensturz zählt das Bargeld und schließt die Tage davor ab.</p>
    ${neg.length ? `<p class="hinweis-band">⚠️ Kassenbestand negativ am ${neg.map((x) => esc(formatDatum(x.datum))).join(', ')} – eine Einnahme oder Einlage fehlt.</p>` : ''}
    <div class="kacheln">
      <div class="kachel"><span class="kachel-titel">Bestand</span><b id="ka-bestand">${esc(formatEuro(bestand))}</b><span class="kachel-sub">${letzteZaehlung ? `gezählt am ${esc(formatDatum(letzteZaehlung.datum))}` : 'noch nie gezählt'}</span></div>
      <div class="kachel"><span class="kachel-titel">Einnahmen</span><b>${esc(formatEuro(mon.ein))}</b><span class="kachel-sub">${esc(g.name)}</span></div>
      <div class="kachel"><span class="kachel-titel">Ausgaben</span><b>${esc(formatEuro(mon.aus))}</b><span class="kachel-sub">${esc(g.name)}</span></div>
    </div>
    ${eintraege.length ? `<div class="reihe" style="margin-bottom:12px">
      <button type="button" class="btn" id="ka-ein">➕ Einnahme</button>
      <button type="button" class="btn sekundaer" id="ka-aus">➖ Ausgabe</button>
    </div>
    <div class="reihe" style="margin-bottom:14px">
      <button type="button" class="btn sekundaer" id="ka-mehr">👛 Einlage, Entnahme, Bank</button>
      <button type="button" class="btn sekundaer" id="ka-zaehlen">🧮 Kassensturz</button>
    </div>` : `<div class="leer"><div class="leer-icon">💶</div><p>Noch keine Buchungen. Fang mit dem Bargeld an, das jetzt in der Kasse liegt.</p>
      <button type="button" class="btn" id="ka-anfang">Anfangsbestand erfassen</button></div>`}
    <div class="monat-nav" style="display:flex;align-items:center;gap:10px;margin:6px 0 10px">
      <button type="button" class="rund" id="ka-vor" aria-label="Voriger Monat">‹</button>
      <b style="flex:1;text-align:center">${esc(g.name)}</b>
      <button type="button" class="rund" id="ka-nach" aria-label="Nächster Monat" ${kasseMonatWahl >= heute.slice(0, 7) ? 'disabled' : ''}>›</button>
    </div>
    <div class="karte" id="ka-liste">
      <div class="zeile"><span class="zeile-main"><span class="zeile-titel">Anfangsbestand</span><span class="zeile-sub">${esc(formatDatum(g.von))}</span></span><span class="betrag">${esc(formatEuro(mon.anfang))}</span></div>
      ${mon.liste.map((e) => `<button type="button" class="zeile ${storniert.has(e.id) ? 'storniert' : ''}" data-ka="${esc(e.id)}">
        <span class="aufgabe-icon" aria-hidden="true">${KASSE_ARTEN[e.art].icon}</span>
        <span class="zeile-main"><span class="zeile-titel">${e.nr}. ${esc(e.text)}</span>
        <span class="zeile-sub">${esc([formatDatum(e.datum), KASSE_ARTEN[e.art].name, ['einnahme', 'ausgabe'].includes(e.art) ? `${e.steuersatz} %` : '', e.belegNr ? `Beleg ${e.belegNr}` : '', storniert.has(e.id) ? 'storniert' : '', e.stornoVon ? `Storno zu Nr. ${nrById[e.stornoVon] ?? '?'}` : '', `Bestand ${formatEuro(e.saldo)}`].filter(Boolean).join(' · '))}</span></span>
        <span class="betrag ${e.wirkung < 0 ? 'minus' : ''}">${e.art === 'zaehlung' ? '🧮' : `${e.wirkung < 0 ? '−' : '+'}${esc(formatEuro(Math.abs(e.wirkung)))}`}</span>
      </button>`).join('') || '<p class="mute" style="padding:12px">Keine Buchungen in diesem Monat.</p>'}
      <div class="zeile"><span class="zeile-main"><span class="zeile-titel">Endbestand</span><span class="zeile-sub">${esc(formatDatum(g.bis > heute ? heute : g.bis))}</span></span><span class="betrag"><b>${esc(formatEuro(mon.ende))}</b></span></div>
    </div>
    ${abg ? `<p class="mute klein">Letzter Kassensturz am ${esc(formatDatum(abg))} – Buchungen davor sind abgeschlossen.</p>` : ''}
    <div class="reihe" style="margin-top:12px">
      <button type="button" class="btn sekundaer" id="ka-pdf">📄 Monat als PDF</button>
      <button type="button" class="btn sekundaer" id="ka-csv">⬇️ CSV</button>
    </div>
    <p class="mute klein" style="margin-top:8px">Fürs Steuerbüro: die Kassenbuchungen gehen auch im <a href="#/datev">DATEV-Export</a> mit.</p>`;
  const nochmal = () => route({ scroll: window.scrollY });
  view.querySelector('#ka-vor').addEventListener('click', () => { kasseMonatWahl = monatPlus(kasseMonatWahl, -1); nochmal(); });
  view.querySelector('#ka-nach').addEventListener('click', () => { kasseMonatWahl = monatPlus(kasseMonatWahl, 1); nochmal(); });
  view.querySelector('#ka-anfang')?.addEventListener('click', () => kasseSheet('anfang', eintraege));
  view.querySelector('#ka-ein')?.addEventListener('click', () => kasseSheet('einnahme', eintraege));
  view.querySelector('#ka-aus')?.addEventListener('click', () => kasseSheet('ausgabe', eintraege));
  view.querySelector('#ka-mehr')?.addEventListener('click', () => kasseSheet('einlage', eintraege));
  view.querySelector('#ka-zaehlen')?.addEventListener('click', () => kassensturzSheet(eintraege));
  view.querySelectorAll('[data-ka]').forEach((b) => b.addEventListener('click', () => kasseDetail(eintraege.find((e) => e.id === b.dataset.ka), eintraege)));
  view.querySelector('#ka-csv').addEventListener('click', async () => {
    try { await plattform.speichere(new Blob([kassenCsv(eintraege, { von: g.von, bis: g.bis })], { type: 'text/csv;charset=utf-8' }), `Kassenbuch_${kasseMonatWahl}.csv`); } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
  });
  view.querySelector('#ka-pdf').addEventListener('click', () => pdfSheet({
    titel: 'Kassenbuch', untertitel: g.name,
    erzeuge: async () => (await import('./pdf.js')).kassenbuchPdf({ betrieb, titel: g.name, monat: mon }),
  }));
}

function kasseSheet(art, eintraege) {
  const mehr = !['einnahme', 'ausgabe', 'anfang'].includes(art);
  const ku = !!betrieb.kleinunternehmer;
  const titel = art === 'anfang' ? 'Anfangsbestand' : mehr ? 'Einlage, Entnahme oder Bank' : KASSE_ARTEN[art].name;
  const s = sheet(`
    <h3>${esc(titel)}</h3>
    <form id="kaf">
      ${mehr ? `<label class="feld"><span>Art</span><select name="art">${['einlage', 'entnahme', 'vonBank', 'zurBank'].map((k) => `<option value="${k}" ${k === art ? 'selected' : ''}>${esc(KASSE_ARTEN[k].name)}</option>`).join('')}</select></label>` : `<input type="hidden" name="art" value="${art}">`}
      <div class="reihe">
        <label class="feld"><span>Datum</span><input type="date" name="datum" value="${esc(heuteIso())}" max="${esc(heuteIso())}" required></label>
        <label class="feld"><span>Betrag (brutto)</span><input name="betrag" inputmode="decimal" placeholder="0,00" required autofocus></label>
      </div>
      ${art === 'anfang' ? '<p class="mute klein">Das Bargeld, das jetzt in der Kasse liegt. Am besten vorher zählen.</p>' : `
      <label class="feld"><span>Wofür</span><input name="text" maxlength="200" required placeholder="${art === 'einnahme' ? 'z. B. Kleinreparatur Müller, bar bezahlt' : art === 'ausgabe' ? 'z. B. Kleinmaterial Baumarkt' : 'z. B. Wechselgeld'}"></label>
      <div class="reihe">
        ${KASSE_ARTEN[art]?.steuer && !ku ? `<label class="feld"><span>Steuersatz</span><select name="steuersatz"><option value="19">19 %</option><option value="7">7 %</option><option value="0">0 %</option></select></label>` : ''}
        <label class="feld"><span>Beleg-Nr. (optional)</span><input name="belegNr" maxlength="40" placeholder="${art === 'einnahme' ? 'z. B. Quittung Q-12' : 'z. B. Kassenbon'}"></label>
      </div>`}
      <button class="btn block" type="submit">Buchen</button>
      <p class="mute klein">Nach dem Buchen nicht mehr änderbar – nur noch per Storno.</p>
    </form>`);
  s.querySelector('#kaf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    const knopf = e.target.querySelector('button[type="submit"]');
    knopf.disabled = true;
    try {
      const [b] = await kasseBuchen(({ nr, ids, eintraege: alle }) => [kassenBuchung(d, { id: ids[0], nr, eintraege: alle, heute: heuteIso(), von: meinName(), kleinunternehmer: ku })]);
      schliesseSheet();
      toast(`Gebucht: Nr. ${b.nr} · ${formatEuro(b.betrag)}`, 'ok');
      kasseMonatWahl = b.datum.slice(0, 7);
      route();
    } catch (err) { knopf.disabled = false; toast(err.message, 'fehler'); }
  });
}

function kasseDetail(e, eintraege) {
  if (!e) return;
  const storniert = stornierteIds(eintraege).has(e.id);
  const nrById = Object.fromEntries(eintraege.map((x) => [x.id, x.nr]));
  const stornoNr = eintraege.find((x) => x.stornoVon === e.id)?.nr;
  const s = sheet(`
    <h3>Buchung Nr. ${e.nr}</h3>
    <div class="karte">
      ${[['Art', KASSE_ARTEN[e.art].name], ['Datum', formatDatum(e.datum)], ['Betrag', formatEuro(Math.abs(e.betrag))], ['Text', e.text],
    ['einnahme', 'ausgabe'].includes(e.art) ? ['Steuersatz', `${e.steuersatz} %`] : null, e.belegNr ? ['Beleg', e.belegNr] : null,
    e.stornoVon ? ['Storno zu', `Nr. ${nrById[e.stornoVon] ?? '?'}`] : null, stornoNr ? ['Storniert durch', `Nr. ${stornoNr}`] : null,
    e.art === 'zaehlung' ? ['Gezählt', `${formatEuro(e.ist)} (Buchbestand ${formatEuro(e.soll)})`] : null,
    ['Erfasst', `${zeitpunkt(e.erfasstAm, { uhr: true })}${e.erfasstVon ? ` · ${e.erfasstVon}` : ''}`]].filter(Boolean)
    .map(([k, v]) => `<div class="zeile"><span class="zeile-main"><span class="zeile-sub">${esc(k)}</span><span class="zeile-titel">${esc(v)}</span></span></div>`).join('')}
    </div>
    ${e.art === 'zaehlung' && e.zaehlung ? `<p class="mute klein">${Object.entries(e.zaehlung).map(([w, c]) => `${c} × ${esc(formatEuro(Number(w)))}`).join(' · ')}</p>` : ''}
    ${!storniert && !e.stornoVon && e.art !== 'zaehlung' ? `<form id="kas" style="margin-top:12px">
      <label class="feld"><span>Grund für das Storno</span><input name="grund" maxlength="120" required placeholder="z. B. Betrag falsch erfasst"></label>
      <button class="btn gefahr block" type="submit">Buchung stornieren</button>
      <p class="mute klein">Es entsteht eine Gegenbuchung mit heutigem Datum; die Buchung selbst bleibt sichtbar.</p>
    </form>` : ''}`);
  s.querySelector('#kas')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const grund = ev.target.grund.value;
    try {
      const [b] = await kasseBuchen(({ nr, ids, eintraege: alle }) => [stornoBuchung(alle.find((x) => x.id === e.id) || e, { id: ids[0], nr, eintraege: alle, heute: heuteIso(), von: meinName(), grund })]);
      schliesseSheet();
      toast(`Storniert mit Nr. ${b.nr}`, 'ok');
      kasseMonatWahl = b.datum.slice(0, 7);
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function kassensturzSheet(eintraege) {
  const soll = kassenBestand(eintraege);
  const s = sheet(`
    <h3>Kassensturz</h3>
    <p class="mute">Bargeld zählen und die Stückzahl je Schein und Münze eintragen. Weicht das Ergebnis vom Buchbestand (${esc(formatEuro(soll))}) ab, bucht die App die Differenz. Danach lassen sich keine Buchungen mehr vor heute erfassen.</p>
    <form id="ksf">
      <div class="zaehl-raster">${STUECKELUNG.map((w) => `<label class="feld"><span>${esc(formatEuro(w).replace(',00', ''))}</span><input name="w${String(w).replace('.', '_')}" data-wert="${w}" inputmode="numeric" placeholder="0"></label>`).join('')}</div>
      <div class="summe-box" id="ks-summe">Gezählt 0,00 € · Differenz ${esc(formatEuro(-soll))}</div>
      <button class="btn block" type="submit">Kassensturz buchen</button>
    </form>`);
  const stueck = () => Object.fromEntries([...s.querySelectorAll('[data-wert]')].map((i) => [i.dataset.wert, i.value]));
  const zeige = () => {
    const ist = zaehlSumme(stueck());
    const diff = Math.round((ist - soll) * 100) / 100;
    s.querySelector('#ks-summe').textContent = `Gezählt ${formatEuro(ist)} · ${diff ? `Differenz ${diff > 0 ? '+' : '−'}${formatEuro(Math.abs(diff))}` : 'stimmt mit dem Buchbestand überein'}`;
    s.querySelector('#ks-summe').classList.toggle('warn', !!diff);
  };
  s.querySelector('#ksf').addEventListener('input', zeige);
  s.querySelector('#ksf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const neu = await kasseBuchen(({ nr, ids, eintraege: alle }) => kassensturz({ stueck: stueck(), datum: heuteIso(), heute: heuteIso(), eintraege: alle, ids, nr, von: meinName() }).buchungen);
      schliesseSheet();
      const diff = neu.find((x) => x.art === 'differenz');
      toast(diff ? `Kassensturz gebucht, Differenz ${formatEuro(diff.betrag)} als Nr. ${diff.nr}` : 'Kassensturz gebucht – Kasse stimmt', 'ok');
      kasseMonatWahl = heuteIso().slice(0, 7);
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

// ---------------------------------------------------------------------------
// Eingangsrechnungen: Lieferantenrechnungen per Foto/PDF mit KI erfassen,
// Projekten zuordnen (zählen in der Nachkalkulation), offen/bezahlt, CSV
// ---------------------------------------------------------------------------
let eingangFilter = 'alle';
const BELEG_ART_NAME = Object.fromEntries(BELEG_ARTEN);
const MAX_BELEG_BYTES = 3.5 * 1024 * 1024; // Base64 bleibt so unter der 5-MB-Grenze des KI-Servers

async function belegKontext() {
  const [projekte, kunden, belege] = await Promise.all([store.list('projekte'), store.list('kunden'), store.list('belege')]);
  return { projekte: projekte.filter((p) => !p._geloescht), kunden, belege: belege.filter((b) => !b._geloescht) };
}

function projektTitel(p, kunden) {
  const k = kunden.find((x) => x.id === p.kundeId);
  return [p.titel || p.angebot?.betreff || 'Projekt', kundenName(k)].filter(Boolean).join(' · ');
}

async function renderEingang() {
  const { projekte, kunden, belege } = await belegKontext();
  const heute = heuteIso();
  const u = belegUebersicht(belege, heute);
  const filter = {
    alle: () => true,
    offen: (b) => b.status !== 'bezahlt',
    bezahlt: (b) => b.status === 'bezahlt',
    ohne: (b) => !b.projektId,
  };
  const liste = sortiereBelege(belege.filter(filter[eingangFilter] || filter.alle));
  const projektById = Object.fromEntries(projekte.map((p) => [p.id, p]));
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Eingangsrechnungen</h1>
    <p class="mute">Rechnungen von Großhändlern, Subunternehmern und Lieferanten: fotografieren oder als PDF wählen, die KI liest Lieferant, Nummer, Beträge und Fälligkeit aus. Einem Projekt zugeordnet zählen sie in dessen Nachkalkulation.</p>
    ${belege.length ? `<div class="kacheln">
      <div class="kachel"><span class="kachel-titel">Offen</span><b>${esc(formatEuro(u.offenBrutto))}</b><span class="kachel-sub">${u.anzahlOffen} Rechnung${u.anzahlOffen === 1 ? '' : 'en'}, brutto</span></div>
      <div class="kachel ${u.anzahlUeberfaellig ? 'warn' : ''}"><span class="kachel-titel">Überfällig</span><b>${esc(formatEuro(u.ueberfaelligBrutto))}</b><span class="kachel-sub">${u.anzahlUeberfaellig} Rechnung${u.anzahlUeberfaellig === 1 ? '' : 'en'}</span></div>
      <div class="kachel"><span class="kachel-titel">Diesen Monat</span><b>${esc(formatEuro(u.monatNetto))}</b><span class="kachel-sub">netto eingekauft</span></div>
    </div>` : ''}
    <div class="reihe" style="margin-bottom:14px">
      <label class="btn block" style="margin:0">📷 Rechnung erfassen<input type="file" id="eg-datei" hidden accept="image/*,application/pdf"></label>
      <button type="button" class="btn sekundaer block" id="eg-hand" style="margin:0">＋ Ohne KI</button>
    </div>
    ${belege.length ? `<div class="chips" style="margin-bottom:10px">${[['alle', 'Alle'], ['offen', 'Offen'], ['bezahlt', 'Bezahlt'], ['ohne', `Ohne Projekt${u.ohneProjekt ? ` (${u.ohneProjekt})` : ''}`]].map(([k, l]) => `<button type="button" class="chip ${eingangFilter === k ? 'aktiv' : 'grau'}" data-eg-filter="${k}">${esc(l)}</button>`).join('')}</div>` : ''}
    ${liste.length ? `<div class="karte">${liste.map((b) => {
      const p = projektById[b.projektId];
      const ueber = b.status !== 'bezahlt' && b.faelligAm && b.faelligAm < heute;
      return `<button type="button" class="zeile" data-beleg="${esc(b.id)}">
        <span class="aufgabe-icon" aria-hidden="true">🧾</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(b.lieferant || 'Ohne Lieferant')}${b.rechnungsnummer ? ` <small class="mute">${esc(b.rechnungsnummer)}</small>` : ''}</span>
        <span class="zeile-sub">${esc([formatDatum(b.datum), BELEG_ART_NAME[b.art], p ? projektTitel(p, kunden) : 'kein Projekt', b.status !== 'bezahlt' && b.faelligAm ? `fällig ${formatDatum(b.faelligAm)}` : ''].filter(Boolean).join(' · '))}</span></span>
        <span class="betrag">${esc(formatEuro(b.brutto))}</span>
        ${b.status === 'bezahlt' ? '<span class="marke ok">bezahlt</span>' : ueber ? '<span class="marke rot">überfällig</span>' : '<span class="marke grau">offen</span>'}
      </button>`;
    }).join('')}</div>` : `<div class="leer"><div class="leer-icon">🧾</div><p>${belege.length ? 'Keine Rechnungen in dieser Auswahl.' : 'Noch keine Eingangsrechnungen. Fotografiere die nächste Lieferantenrechnung – die KI füllt alles aus.'}</p></div>`}
    ${belege.length ? '<button type="button" class="btn sekundaer block" id="eg-csv" style="margin-top:14px">⬇ CSV für das Steuerbüro</button>' : ''}`;
  view.querySelector('#eg-datei').addEventListener('change', (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (f) belegMitKi(f);
  });
  view.querySelector('#eg-hand').addEventListener('click', async () => belegSheet(null, await belegKontext()));
  view.querySelectorAll('[data-eg-filter]').forEach((b) => b.addEventListener('click', () => { eingangFilter = b.dataset.egFilter; route(); }));
  view.querySelectorAll('[data-beleg]').forEach((b) => b.addEventListener('click', async () => belegSheet(belege.find((x) => x.id === b.dataset.beleg), await belegKontext())));
  view.querySelector('#eg-csv')?.addEventListener('click', async () => {
    try { await plattform.speichere(new Blob([belegeCsv(belege, projekte)], { type: 'text/csv;charset=utf-8' }), `Eingangsrechnungen_${heute}.csv`); } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
  });
}

/** Datei für KI und Ablage vorbereiten: Fotos verkleinern (JPEG), PDFs unverändert. */
async function belegDatei(file) {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    if (file.size > MAX_BELEG_BYTES) throw new Error('PDF zu groß für die KI (max. 3,5 MB) – bitte nur die Rechnungsseiten wählen oder ohne KI erfassen.');
    const url = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
      r.readAsDataURL(file);
    });
    return { dataUrl: String(url).replace(/^data:[^;]*;/, 'data:application/pdf;'), blob: file, name: file.name || 'rechnung.pdf', quelle: 'pdf' };
  }
  if (!/^image\//.test(file.type)) throw new Error('Bitte ein Foto oder eine PDF-Datei wählen.');
  let dataUrl = await bildAlsDataUrl(file, { maxSeite: 2000, qualitaet: 0.8 });
  if (dataUrl.length > MAX_BELEG_BYTES) dataUrl = await bildAlsDataUrl(file, { maxSeite: 1600, qualitaet: 0.7 });
  return { dataUrl, blob: dataUrlZuBlob(dataUrl), name: `${String(file.name || 'rechnung').replace(/\.[^.]+$/, '')}.jpg`, quelle: 'foto' };
}

/** Foto/PDF → KI liest aus → Formular vorausgefüllt (gespeichert wird erst mit „Speichern“). */
async function belegMitKi(file, { projektId = '', quelle = '', lieferant = '' } = {}) {
  let datei;
  try { datei = await belegDatei(file); } catch (err) { toast(err.message, 'fehler'); return; }
  if (quelle) datei.quelle = quelle;
  const warte = sheet(`<div class="laden" style="padding:10px 0"><div class="spinner"></div><h3>Rechnung wird gelesen …</h3><p class="mute">Die KI liest Lieferant, Rechnungsnummer, Beträge und Fälligkeit aus. Das dauert meist 10–20 Sekunden.</p></div>`);
  let erkannt = null;
  try {
    erkannt = await ki.beleg({ datei: datei.dataUrl });
  } catch (err) {
    toast(`KI konnte die Rechnung nicht lesen: ${err.message} – bitte die Felder selbst ausfüllen.`, 'fehler');
  }
  if (!warte.isConnected) return; // Nutzer hat abgebrochen
  const kontext = await belegKontext();
  const vorlage = { ...(erkannt || {}), lieferant: erkannt?.lieferant || lieferant, quelle: datei.quelle };
  if (projektId) vorlage.projektId = projektId;
  else if (erkannt) vorlage.projektId = projektVorschlag(erkannt, kontext.projekte, kontext.kunden)?.id || '';
  belegSheet(null, kontext, { vorlage, datei, erkannt: !!erkannt });
}

function belegSheet(beleg, { projekte, kunden, belege }, { vorlage = {}, datei = null, erkannt = false } = {}) {
  const neu = !beleg;
  const d = beleg || { datum: heuteIso(), steuersatz: 19, art: 'material', status: 'offen', ...vorlage, datum: vorlage.datum || heuteIso() };
  const zahlFeld = (v) => (v === undefined || v === null || v === '' ? '' : String(v).replace('.', ','));
  const offen = projekte.filter((p) => !['bezahlt', 'abgelehnt', 'storniert'].includes(p.status) || p.id === d.projektId)
    .sort((a, b) => String(b.geaendertAm || '').localeCompare(String(a.geaendertAm || '')));
  const positionen = d.positionen || [];
  const vorschau = datei?.quelle === 'foto' ? datei.dataUrl : '';
  const s = sheet(`
    <h3>${neu ? 'Eingangsrechnung erfassen' : esc(d.lieferant || 'Eingangsrechnung')}</h3>
    ${erkannt ? '<p class="hinweis-band klein">Von der KI ausgelesen – bitte kurz prüfen, besonders Beträge und Datum.</p>' : ''}
    ${vorschau ? `<img src="${esc(vorschau)}" alt="Rechnung" style="max-width:100%;max-height:220px;object-fit:contain;border-radius:10px;margin-bottom:10px">` : ''}
    ${datei && !vorschau ? `<p class="mute klein">📄 ${esc(datei.name)}</p>` : ''}
    ${d.datei?.url ? '<button type="button" class="btn sekundaer block" id="bf-ansehen" style="margin-bottom:10px">📄 Beleg ansehen</button>' : ''}
    <form id="bf">
      <label class="feld"><span>Lieferant</span><input name="lieferant" value="${esc(d.lieferant || '')}" placeholder="z. B. Elektrogroßhandel" required></label>
      <div class="reihe">
        <label class="feld"><span>Rechnungsnummer</span><input name="rechnungsnummer" value="${esc(d.rechnungsnummer || '')}"></label>
        <label class="feld"><span>Art</span><select name="art">${BELEG_ARTEN.map(([k, l]) => `<option value="${k}" ${d.art === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>Rechnungsdatum</span><input name="datum" type="date" value="${esc(d.datum || '')}" required></label>
        <label class="feld"><span>Fällig am</span><input name="faelligAm" type="date" value="${esc(d.faelligAm || '')}"></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>Netto (€)</span><input name="netto" inputmode="decimal" value="${esc(zahlFeld(d.netto))}"></label>
        <label class="feld"><span>USt-Satz</span><select name="steuersatz">${BELEG_STEUERSAETZE.map((x) => `<option value="${x}" ${Number(d.steuersatz) === x ? 'selected' : ''}>${x} %</option>`).join('')}</select></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>USt (€)</span><input name="steuer" inputmode="decimal" value="${esc(zahlFeld(d.steuer))}"></label>
        <label class="feld"><span>Brutto (€)</span><input name="brutto" inputmode="decimal" value="${esc(zahlFeld(d.brutto))}"></label>
      </div>
      <p class="mute klein" style="margin-top:-6px">Netto oder Brutto reicht, der Rest wird aus dem Steuersatz berechnet.</p>
      <div id="bf-sub-feld" ${d.art === 'fremd' ? '' : 'hidden'}>
        <div class="reihe">
          <label class="feld"><span>Subunternehmer</span><select name="subId"><option value="">– keiner –</option></select></label>
          <label class="feld"><span>Vergabe</span><select name="vergabeId"><option value="">–</option></select></label>
        </div>
        <div id="bf-bauabzug"></div>
      </div>
      <label class="check"><input type="checkbox" name="reverseCharge" ${d.reverseCharge ? 'checked' : ''}> <span>Steuerschuldnerschaft des Leistungsempfängers (§ 13b)</span></label>
      <label class="feld"><span>Projekt</span><select name="projektId"><option value="">Kein Projekt (allgemeine Kosten)</option>${offen.map((p) => `<option value="${esc(p.id)}" ${p.id === d.projektId ? 'selected' : ''}>${esc(projektTitel(p, kunden))}</option>`).join('')}</select></label>
      ${d.kommission ? `<p class="mute klein" style="margin-top:-6px">Kommission auf der Rechnung: ${esc(d.kommission)}</p>` : ''}
      <div class="reihe">
        <label class="feld"><span>Status</span><select name="status"><option value="offen" ${d.status !== 'bezahlt' ? 'selected' : ''}>Offen</option><option value="bezahlt" ${d.status === 'bezahlt' ? 'selected' : ''}>Bezahlt</option></select></label>
        <label class="feld"><span>Bezahlt am</span><input name="bezahltAm" type="date" value="${esc(d.bezahltAm || '')}"></label>
      </div>
      <label class="feld"><span>Notiz (optional)</span><input name="notiz" value="${esc(d.notiz || '')}"></label>
      ${positionen.length ? `<details style="margin-bottom:12px"><summary class="mute klein">${positionen.length} Position${positionen.length === 1 ? '' : 'en'} auf der Rechnung</summary>
        <div class="klein">${positionen.map((p) => `<div class="zeile" style="padding:6px 0"><span class="zeile-main">${esc(p.bezeichnung)}${p.menge ? ` <span class="mute">(${esc(formatMenge(p.menge))} ${esc(p.einheit || '')})</span>` : ''}</span><span class="betrag">${p.betrag ? esc(formatEuro(p.betrag)) : ''}</span></div>`).join('')}</div></details>` : ''}
      <button class="btn block" type="submit">Speichern</button>
      ${!neu && d.status !== 'bezahlt' ? '<button type="button" class="btn sekundaer block" id="bf-bezahlt" style="margin-top:10px">✓ Heute bezahlt</button>' : ''}
      ${neu ? '' : '<button type="button" class="btn gefahr block" id="bf-weg" style="margin-top:10px">Löschen</button>'}
    </form>`);
  const form = s.querySelector('#bf');
  let warnungGezeigt = false;
  const zeigeDoppelt = (x) => {
    if (s.querySelector('#bf-doppelt')) return;
    form.insertAdjacentHTML('beforebegin', `<p class="hinweis-band klein" id="bf-doppelt">Schon erfasst? ${esc(x.lieferant)}${x.rechnungsnummer ? ` ${esc(x.rechnungsnummer)}` : ''} vom ${esc(formatDatum(x.datum))} über ${esc(formatEuro(x.brutto))}.</p>`);
  };
  if (neu && (d.lieferant || d.rechnungsnummer)) {
    try {
      const x = belegDoppelt(belegAusEingabe({ ...d, netto: d.netto || d.brutto || 1 }), belege);
      if (x) { warnungGezeigt = true; zeigeDoppelt(x); }
    } catch { /* unvollständig: Prüfung beim Speichern */ }
  }
  form.status.addEventListener('change', () => { if (form.status.value === 'bezahlt' && !form.bezahltAm.value) form.bezahltAm.value = heuteIso(); });
  // Fremdleistung: Subunternehmer und Vergabe wählen, Bauabzugsteuer prüfen
  let subs = [];
  const subVon = (id) => subs.find((x) => x.id === id);
  const zahlWert = (v) => { const t = String(v || '').trim(); return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t) || 0; };
  const bruttoAusForm = () => {
    const b = zahlWert(form.brutto.value);
    if (b) return b;
    const n = zahlWert(form.netto.value);
    return Math.round(n * (1 + Number(form.steuersatz.value) / 100) * 100) / 100;
  };
  const pruefeAbzug = () => {
    const box = s.querySelector('#bf-bauabzug');
    const sub = form.art.value === 'fremd' ? subVon(form.subId.value) : null;
    if (!sub) { box.innerHTML = ''; return null; }
    const zahltag = form.status.value === 'bezahlt' ? form.bezahltAm.value || heuteIso() : heuteIso();
    const r = bauabzug(sub, { beleg: { id: beleg?.id || '', brutto: bruttoAusForm(), projektId: form.projektId.value }, belege, zahltag });
    const f = freistellungStatus(sub, heuteIso(), zahltag);
    box.innerHTML = r.pflicht
      ? `<p class="hinweis-band warn klein">⚠️ Bauabzugsteuer: ${f.status === 'fehlt' ? 'keine Freistellungsbescheinigung' : 'Freistellung am Zahltag nicht gültig'} und mehr als ${esc(formatEuro(BAUABZUG_BAGATELLE))} im Jahr. ${BAUABZUG_SATZ} % = <b>${esc(formatEuro(r.betrag))}</b> einbehalten, nur ${esc(formatEuro(r.auszahlung))} überweisen und bis ${esc(formatDatum(r.anmeldenBis))} beim Finanzamt des Subunternehmers anmelden (§ 48 EStG).</p>`
      : r.grund === 'freistellung' ? `<p class="mute klein">✅ Freistellung gültig bis ${esc(formatDatum(sub.freistellung.gueltigBis))} – kein Steuerabzug.</p>`
      : `<p class="mute klein">Ohne gültige Freistellung, aber unter ${esc(formatEuro(BAUABZUG_BAGATELLE))} im Jahr (${esc(formatEuro(r.imJahr))}) – kein Abzug nötig.</p>`;
    return r;
  };
  const fuelleVergaben = () => {
    const p = projekte.find((x) => x.id === form.projektId.value);
    const liste = (p?.vergaben || []).filter((v) => !form.subId.value || v.subId === form.subId.value);
    form.vergabeId.innerHTML = `<option value="">–</option>${liste.map((v) => `<option value="${esc(v.id)}" ${v.id === (form.vergabeId.value || d.vergabeId) ? 'selected' : ''}>${esc(v.leistung)}</option>`).join('')}`;
  };
  store.list('subunternehmer').catch(() => []).then((liste) => {
    subs = liste.filter((x) => !x._geloescht).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    form.subId.innerHTML = `<option value="">– keiner –</option>${subs.map((x) => `<option value="${esc(x.id)}" ${x.id === d.subId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}`;
    // Lieferant passt zu einem Subunternehmer → vorschlagen
    if (!d.subId && form.art.value === 'fremd') {
      const n = String(form.lieferant.value || '').toLowerCase().trim();
      const treffer = n && subs.find((x) => x.name.toLowerCase() === n);
      if (treffer) form.subId.value = treffer.id;
    }
    fuelleVergaben();
    pruefeAbzug();
  });
  form.art.addEventListener('change', () => { s.querySelector('#bf-sub-feld').hidden = form.art.value !== 'fremd'; pruefeAbzug(); });
  form.subId.addEventListener('change', () => {
    const x = subVon(form.subId.value);
    if (x && !form.lieferant.value.trim()) form.lieferant.value = x.name;
    fuelleVergaben();
    pruefeAbzug();
  });
  form.projektId.addEventListener('change', () => { fuelleVergaben(); pruefeAbzug(); });
  for (const n of ['brutto', 'netto', 'status', 'bezahltAm', 'steuersatz']) form[n].addEventListener('change', pruefeAbzug);
  const speichere = async (eingabe) => {
    const id = beleg?.id || uid();
    // Zahlung an Subunternehmer ohne gültige Freistellung: Steuerabzug bestätigen lassen
    if (eingabe.status === 'bezahlt' && eingabe.art === 'fremd' && subVon(eingabe.subId) && !beleg?.bauabzug) {
      const r = bauabzug(subVon(eingabe.subId), { beleg: { id: beleg?.id || '', brutto: bruttoAusForm(), projektId: eingabe.projektId }, belege, zahltag: eingabe.bezahltAm || heuteIso() });
      if (r.pflicht) {
        if (!(await bestaetigen(`Bauabzugsteuer: ${subVon(eingabe.subId).name} hat keine gültige Freistellungsbescheinigung. ${BAUABZUG_SATZ} % (${formatEuro(r.betrag)}) einbehalten und bis ${formatDatum(r.anmeldenBis)} beim Finanzamt anmelden und abführen; überwiesen werden ${formatEuro(r.auszahlung)}. Als bezahlt mit Einbehalt speichern?`, { ja: 'Mit Einbehalt speichern', gefahr: false }))) return false;
        eingabe = { ...eingabe, bauabzug: { betrag: r.betrag, auszahlung: r.auszahlung, anmeldenBis: r.anmeldenBis } };
      }
    }
    const neuBeleg = belegAusEingabe({ ...eingabe, positionen: positionen.length ? positionen : undefined, kommission: d.kommission, quelle: d.quelle }, { ...(beleg || {}), id });
    if (neu) {
      const doppelt = belegDoppelt(neuBeleg, belege);
      if (doppelt && !warnungGezeigt) {
        warnungGezeigt = true;
        zeigeDoppelt(doppelt);
        throw new Error('Diese Rechnung ist schon erfasst – zum Speichern trotzdem noch einmal auf „Speichern“ tippen.');
      }
      neuBeleg.erfasstAm = new Date().toISOString();
      if (datei) {
        try {
          const ablage = await dateien.hochladen(`beleg-${id}`, datei.name, datei.blob, datei.blob.type || 'application/octet-stream');
          neuBeleg.datei = { ...ablage, name: datei.name, mime: datei.blob.type || '' };
        } catch (err) {
          toast(`Rechnung gespeichert, aber die Datei nicht: ${err.message}`, 'fehler');
        }
      }
    }
    neuBeleg.geaendertAm = new Date().toISOString();
    await store.put('belege', neuBeleg);
    return true;
  };
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const knopf = form.querySelector('[type="submit"]');
    knopf.disabled = true;
    try {
      const daten = formularDaten(ev.target);
      if (!String(daten.lieferant || '').trim()) throw new Error('Bitte den Lieferanten angeben.');
      if (await speichere(daten)) {
        toast('Eingangsrechnung gespeichert', 'ok');
        schliesseSheet();
        route({ scroll: window.scrollY });
      }
    } catch (err) { toast(err.message, 'fehler'); }
    knopf.disabled = false;
  });
  s.querySelector('#bf-bezahlt')?.addEventListener('click', async () => {
    try {
      if (!(await speichere({ ...formularDaten(form), status: 'bezahlt', bezahltAm: heuteIso() }))) return;
      toast('Als bezahlt markiert', 'ok');
      schliesseSheet();
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#bf-ansehen')?.addEventListener('click', () => oeffneDatei(d.datei.url));
  s.querySelector('#bf-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Diese Eingangsrechnung löschen? Sie zählt dann auch nicht mehr in der Nachkalkulation.', { ja: 'Löschen' }))) return;
    try {
      await store.put('belege', { ...beleg, _geloescht: true });
      if (beleg.datei?.pfad) await dateien.loeschen(beleg.datei.pfad).catch(() => {});
      await store.remove('belege', beleg.id);
      toast('Gelöscht', 'ok');
      schliesseSheet();
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

// ---------------------------------------------------------------------------
// Zahlungsabgleich: Kontoauszug (CAMT/CSV) einlesen, Zahlungen offenen
// Rechnungen, Abschlägen und Eingangsrechnungen zuordnen, als bezahlt buchen
// ---------------------------------------------------------------------------
let bankStand = null; // { datei, ergebnis, posten }

async function bankPosten() {
  const [projekte, kunden, belege] = await Promise.all([store.list('projekte'), store.list('kunden'), store.list('belege').catch(() => [])]);
  const kundeById = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const ausgang = offenePosten(projekte.filter((p) => !p._geloescht)).filter((o) => o.beleg?.nummer && o.betrag > 0).map((o) => {
    const k = kundeById[o.projekt.kundeId];
    return { art: o.art, projektId: o.projekt.id, nummer: o.beleg.nummer, betrag: o.betrag, name: [kundenName(k), k?.firma].filter(Boolean).join(' '), anzeige: kundenName(k), titel: o.projekt.titel || o.projekt.angebot?.betreff || '' };
  });
  const eingang = belege.filter((b) => !b._geloescht && b.status !== 'bezahlt' && b.brutto > 0)
    .map((b) => ({ art: 'beleg', belegId: b.id, nummer: b.rechnungsnummer || '', betrag: b.brutto, name: b.lieferant || '', titel: 'Eingangsrechnung' }));
  return { ausgang, eingang };
}

const postenSchluessel = (p) => (p.art === 'beleg' ? `beleg:${p.belegId}` : `${p.art}:${p.projektId}:${p.nummer}`);
const postenText = (p) => `${p.art === 'beleg' ? '🧾' : p.art === 'abschlag' ? 'Abschlag' : 'Rechnung'} ${p.nummer || ''} · ${p.anzeige || p.name || p.titel} · ${formatEuro(p.betrag)}`;

async function leseBankdatei(file) {
  const { dekodiere, entpackeZip } = await import('./datanorm.js');
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Schlusssaldo (CAMT) für die Liquiditätsvorschau mitnehmen
  const mitSaldo = (liste, texte) => {
    const saldi = texte.map((t) => leseCamtSaldo(t)).filter(Boolean).sort((a, b) => a.datum.localeCompare(b.datum));
    return Object.assign(liste, { saldo: saldi.at(-1) || null });
  };
  if (/\.zip$/i.test(file.name) || (bytes[0] === 0x50 && bytes[1] === 0x4b)) {
    const teile = (await entpackeZip(bytes)).filter((d) => /\.(xml|csv|txt)$/i.test(d.name));
    if (!teile.length) throw new Error('In der ZIP-Datei ist kein Kontoauszug (XML/CSV).');
    const texte = teile.map((d) => dekodiere(d.bytes));
    return mitSaldo(teile.flatMap((d, i) => leseKontoauszug(texte[i], d.name)), texte.filter((t, i) => /\.xml$/i.test(teile[i].name)));
  }
  const text = dekodiere(bytes);
  return mitSaldo(leseKontoauszug(text, file.name), /<\?xml|<Document/i.test(text.slice(0, 500)) ? [text] : []);
}

async function renderBank() {
  const st = bankStand;
  const alle = st ? [...st.posten.ausgang, ...st.posten.eingang] : [];
  const nachSchluessel = Object.fromEntries(alle.map((p) => [postenSchluessel(p), p]));
  const u = st ? abgleichUebersicht(st.ergebnis) : null;
  const zeile = (e, i) => {
    const richtung = e.umsatz.betrag > 0 ? st.posten.ausgang : st.posten.eingang;
    const andere = richtung.filter((p) => !e.kandidaten.includes(p));
    const gewaehlt = e.vorschlag ? postenSchluessel(e.vorschlag) : '';
    return `<div class="zeile bank-zeile" style="flex-wrap:wrap;gap:6px 10px">
      <label class="check" style="margin:0"><input type="checkbox" data-bank-an="${i}" ${e.sicher ? 'checked' : ''} ${e.vorschlag ? '' : 'disabled'} aria-label="Buchen"></label>
      <span class="zeile-main" style="min-width:0;flex:1"><span class="zeile-titel">${esc(e.umsatz.name || 'Ohne Namen')}</span>
        <span class="zeile-sub">${esc(formatDatum(e.umsatz.datum))} · ${esc(e.umsatz.zweck || '–')}</span></span>
      <span class="betrag" style="color:${e.umsatz.betrag > 0 ? 'var(--ok, #1a7f37)' : 'inherit'}">${esc(formatEuro(e.umsatz.betrag))}</span>
      <select data-bank-wahl="${i}" style="flex-basis:100%;min-width:0" aria-label="Zuordnung">
        <option value="">– nicht zuordnen –</option>
        ${e.kandidaten.length ? `<optgroup label="Vorschläge">${e.kandidaten.map((p) => `<option value="${esc(postenSchluessel(p))}" ${postenSchluessel(p) === gewaehlt ? 'selected' : ''}>${esc(postenText(p))}</option>`).join('')}</optgroup>` : ''}
        ${andere.length ? `<optgroup label="${e.umsatz.betrag > 0 ? 'Alle offenen Rechnungen' : 'Alle offenen Eingangsrechnungen'}">${andere.map((p) => `<option value="${esc(postenSchluessel(p))}">${esc(postenText(p))}</option>`).join('')}</optgroup>` : ''}
      </select>
      ${e.vorschlag ? `<span class="mute klein" style="flex-basis:100%">${e.sicher ? '✓ ' : '? '}${esc(e.grund || '')}</span>` : ''}
    </div>`;
  };
  const mitVorschlag = st ? st.ergebnis.map((e, i) => [e, i]).filter(([e]) => e.vorschlag) : [];
  const ohne = st ? st.ergebnis.map((e, i) => [e, i]).filter(([e]) => !e.vorschlag) : [];
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Zahlungsabgleich</h1>
    <p class="mute">Kontoauszug aus dem Onlinebanking als Datei laden (CAMT-XML, auch als ZIP, oder CSV-Umsatzexport). Zahlungseingänge werden offenen Rechnungen und Abschlägen zugeordnet, Abbuchungen offenen Eingangsrechnungen – per Rechnungsnummer im Verwendungszweck, Betrag und Name. Du prüfst und buchst mit einem Tipp.</p>
    <label class="btn block" style="margin-bottom:14px">🏦 Kontoauszug laden<input type="file" id="bank-datei" hidden accept=".xml,.csv,.txt,.zip,text/csv,text/xml,application/xml,application/zip"></label>
    ${st ? `
      <div class="kacheln">
        <div class="kachel"><span class="kachel-titel">Umsätze</span><b>${st.ergebnis.length}</b><span class="kachel-sub">${u.eingaenge} Eingänge · ${u.ausgaenge} Ausgänge</span></div>
        <div class="kachel"><span class="kachel-titel">Sicher zugeordnet</span><b>${u.sicher}</b><span class="kachel-sub">${esc(formatEuro(u.summeSicher))}</span></div>
        <div class="kachel ${u.vorschlaege ? 'warn' : ''}"><span class="kachel-titel">Bitte prüfen</span><b>${u.vorschlaege}</b><span class="kachel-sub">Vorschläge</span></div>
      </div>
      <p class="mute klein">${esc(st.datei)}</p>
      ${mitVorschlag.length ? `<div class="label"><span>Zuordnungen</span><span>${mitVorschlag.length}</span></div><div class="karte">${mitVorschlag.map(([e, i]) => zeile(e, i)).join('')}</div>
        <button type="button" class="btn block" id="bank-buchen" style="margin-top:14px">✓ Ausgewählte als bezahlt buchen</button>` : '<div class="leer"><p>Keine Zahlung passt zu einer offenen Rechnung.</p></div>'}
      ${ohne.length ? `<details style="margin-top:18px"><summary class="label" style="cursor:pointer"><span>Ohne Zuordnung</span><span>${ohne.length}</span></summary><div class="karte">${ohne.map(([e, i]) => zeile(e, i)).join('')}</div></details>` : ''}`
    : `<div class="leer"><div class="leer-icon">🏦</div><p>Noch kein Kontoauszug geladen. Im Onlinebanking unter Umsätze → Export „CAMT“ oder „CSV“ wählen.</p></div>`}`;
  view.querySelector('#bank-datei').addEventListener('change', async (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f) return;
    try {
      const umsaetze = await leseBankdatei(f);
      if (umsaetze.saldo && !(betrieb.liquiditaet?.stand > umsaetze.saldo.datum)) {
        await speichereBetrieb({ liquiditaet: { ...(betrieb.liquiditaet || {}), kontostand: umsaetze.saldo.betrag, stand: umsaetze.saldo.datum, quelle: 'kontoauszug' } });
        toast(`Kontostand ${formatEuro(umsaetze.saldo.betrag)} vom ${formatDatum(umsaetze.saldo.datum)} für die Liquiditätsvorschau übernommen`, 'ok');
      }
      if (!umsaetze.length) throw new Error('Im Kontoauszug wurden keine Umsätze gefunden.');
      const posten = await bankPosten();
      bankStand = { datei: `${f.name} · ${umsaetze.length} Umsätze von ${formatDatum(umsaetze.map((x) => x.datum).sort()[0])} bis ${formatDatum(umsaetze.map((x) => x.datum).sort().at(-1))}`, ergebnis: zuordnen(umsaetze, posten), posten };
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelectorAll('[data-bank-wahl]').forEach((sel) => sel.addEventListener('change', () => {
    const i = Number(sel.dataset.bankWahl);
    const e = st.ergebnis[i];
    e.vorschlag = nachSchluessel[sel.value] || null;
    const cb = view.querySelector(`[data-bank-an="${i}"]`);
    cb.disabled = !e.vorschlag;
    cb.checked = !!e.vorschlag;
  }));
  view.querySelector('#bank-buchen')?.addEventListener('click', async (ev) => {
    const wahl = st.ergebnis.map((e, i) => [e, i]).filter(([e, i]) => e.vorschlag && view.querySelector(`[data-bank-an="${i}"]`)?.checked);
    if (!wahl.length) { toast('Bitte mindestens eine Zahlung auswählen.'); return; }
    const doppelt = wahl.map(([e]) => postenSchluessel(e.vorschlag)).filter((k, i, a) => a.indexOf(k) !== i);
    if (doppelt.length) { toast('Eine Rechnung ist mehreren Zahlungen zugeordnet – bitte eine davon abwählen.', 'fehler'); return; }
    ev.currentTarget.disabled = true;
    let ok = 0;
    const fehler = [];
    for (const [e] of wahl) {
      try { if (await bucheZahlung(e.vorschlag, e.umsatz)) ok++; } catch (err) { fehler.push(`${e.vorschlag.nummer}: ${err.message}`); }
    }
    toast(`${ok} Zahlung${ok === 1 ? '' : 'en'} gebucht${fehler.length ? ` – ${fehler.length} nicht: ${fehler.join('; ')}` : ''}`, fehler.length ? 'fehler' : 'ok');
    // Gebuchte fallen aus den offenen Posten: neu zuordnen
    const posten = await bankPosten();
    const gebucht = new Set(wahl.map(([e]) => e.umsatz.id));
    bankStand = { ...st, ergebnis: zuordnen(st.ergebnis.map((e) => e.umsatz).filter((x) => !gebucht.has(x.id)), posten), posten };
    route();
  });
}

/** Einen offenen Posten mit der Zahlung aus dem Kontoauszug als bezahlt buchen. */
async function bucheZahlung(posten, umsatz) {
  const zahlung = { datum: umsatz.datum, betrag: Math.abs(umsatz.betrag), name: umsatz.name, zweck: umsatz.zweck.slice(0, 200), umsatzId: umsatz.id, quelle: umsatz.quelle || 'kontoauszug' };
  if (posten.art === 'beleg') {
    const b = await store.get('belege', posten.belegId);
    if (!b || b.status === 'bezahlt') return false;
    await store.put('belege', { ...b, status: 'bezahlt', bezahltAm: umsatz.datum, zahlung, geaendertAm: new Date().toISOString() });
    // Zahlung an Subunternehmer ohne Freistellung voll überwiesen? Hinweis auf Bauabzugsteuer
    if (b.art === 'fremd' && b.subId && !b.bauabzug) {
      const sub = await store.get('subunternehmer', b.subId).catch(() => null);
      const r = sub ? bauabzug(sub, { beleg: b, belege: await store.list('belege').catch(() => []), zahltag: umsatz.datum }) : null;
      if (r?.pflicht) toast(`⚠️ ${sub.name}: keine gültige Freistellung – ${formatEuro(r.betrag)} Bauabzugsteuer (15 %) hätten einbehalten werden müssen. Bitte mit dem Steuerbüro klären.`, 'fehler');
    }
    return true;
  }
  const p = await store.get('projekte', posten.projektId);
  if (!p) throw new Error('Projekt nicht gefunden');
  if (posten.art === 'rechnung') {
    if (p.rechnung?.nummer !== posten.nummer || p.status === 'bezahlt') return false;
    await speichereProjekt({ ...p, status: 'bezahlt', rechnung: { ...p.rechnung, bezahltAm: umsatz.datum, zahlung } });
    return true;
  }
  const a = (p.abschlaege || []).find((x) => x.nummer === posten.nummer);
  if (!a || a.bezahlt || a.storno) return false;
  await speichereProjekt(mitBeleg(p, a, (x) => ({ ...x, bezahlt: true, bezahltAm: umsatz.datum, zahlung })));
  return true;
}

// ---------------------------------------------------------------------------
// Online bezahlen per Link (rechnung.html#<token>, siehe zahllink.js)
// ---------------------------------------------------------------------------
let stripeStatus = null;
/** { aktiv, modus, endung, konto } vom KI-Server; im Demo-Modus/ohne Server { aktiv: false }. */
async function holeStripeStatus({ neu = false } = {}) {
  if (DEMO_MODUS) return { aktiv: false, demo: true };
  if (stripeStatus && !neu) return stripeStatus;
  try { stripeStatus = (await ki.zahlung.status()).stripe || { aktiv: false }; } catch (err) { return { aktiv: false, fehler: err.status === 403 ? '' : err.message }; }
  return stripeStatus;
}

async function zeigeStripeBlock(el) {
  if (!el) return;
  const st = await holeStripeStatus();
  const titel = '<b>Karte, Apple Pay, Google Pay, Klarna (über Stripe)</b>';
  el.innerHTML = st.demo
    ? `${titel}<p class="mute klein" style="margin:4px 0 0">Im Demo-Modus nicht verfügbar – im Echtbetrieb verbindest du hier dein eigenes Stripe-Konto.</p>`
    : st.aktiv
      ? `<div class="zahl-status ok" style="margin:0 0 6px"><span>✓ Stripe verbunden${st.modus === 'test' ? ' (Testmodus)' : ''}</span><b>Schlüssel …${esc(st.endung)}</b></div>
        ${st.konto ? `<p class="mute klein" style="margin:0 0 6px">Konto: ${esc(st.konto)}</p>` : ''}
        <p class="mute klein" style="margin:0 0 8px">Welche Zahlarten der Kunde sieht, stellst du bei Stripe unter Einstellungen › Zahlungsmethoden ein. Das Geld geht direkt auf dein Stripe-Konto.</p>
        <button type="button" class="btn sekundaer klein" id="stripe-neu">Schlüssel ändern</button> <button type="button" class="btn sekundaer klein" id="stripe-weg">Trennen</button>`
      : `${titel}<p class="mute klein" style="margin:4px 0 8px">${st.fehler ? `${esc(st.fehler)} · ` : ''}Verbinde dein eigenes Stripe-Konto – das Geld geht direkt an dich, Stripe berechnet je Zahlung eine Gebühr.</p>
        <button type="button" class="btn sekundaer klein" id="stripe-verbinden">Stripe verbinden …</button>`;
  const verbinden = () => stripeSheet(() => zeigeStripeBlock(document.getElementById('stripe-block')));
  el.querySelector('#stripe-verbinden')?.addEventListener('click', verbinden);
  el.querySelector('#stripe-neu')?.addEventListener('click', verbinden);
  el.querySelector('#stripe-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Stripe trennen? Offene Bezahllinks zeigen danach nur noch Überweisung und PayPal.', { ja: 'Trennen' }))) return;
    try { stripeStatus = (await ki.zahlung.entfernen()).stripe; toast('Stripe getrennt', 'ok'); } catch (err) { toast(err.message, 'fehler'); }
    zeigeStripeBlock(el);
  });
}

function stripeSheet(danach) {
  const s = sheet(`
    <h3>Stripe verbinden</h3>
    <ol class="text klein" style="padding-left:18px;margin-top:0">
      <li>Bei <b>stripe.com</b> ein Konto für deinen Betrieb anlegen (Bankkonto für Auszahlungen hinterlegen).</li>
      <li>Dort unter <b>Entwickler › API-Schlüssel</b> einen <b>eingeschränkten Schlüssel</b> erstellen und bei „Checkout Sessions“ <b>Schreiben</b> erlauben – oder den geheimen Schlüssel (sk_live_…) nehmen.</li>
      <li>Den Schlüssel hier einfügen. Er wird nur auf dem Server gespeichert; App und Mitarbeiter sehen ihn danach nicht mehr.</li>
      <li>Bei Stripe unter <b>Einstellungen › Zahlungsmethoden</b> wählen, was Kunden nutzen können (Karte, Apple Pay, Google Pay, Klarna, SEPA …).</li>
    </ol>
    <form id="stf">
      <label class="feld"><span>Stripe-Schlüssel</span><input name="schluessel" type="password" autocomplete="off" required placeholder="rk_live_… oder sk_live_…" spellcheck="false"></label>
      <button class="btn block" type="submit">Prüfen und speichern</button>
      <p class="mute klein">Zum Ausprobieren geht auch ein Testschlüssel (…_test_…): Dann zahlt der Kunde nur zum Schein, z. B. mit der Karte 4242 4242 4242 4242.</p>
    </form>`);
  s.querySelector('#stf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const knopf = e.target.querySelector('[type="submit"]');
    knopf.disabled = true;
    try {
      stripeStatus = (await ki.zahlung.einrichten(e.target.schluessel.value.trim())).stripe;
      schliesseSheet();
      toast(`Stripe verbunden${stripeStatus.modus === 'test' ? ' (Testmodus)' : ''}`, 'ok');
      danach?.();
    } catch (err) { knopf.disabled = false; toast(err.message, 'fehler'); }
  });
}

function zahlLinkBlock(dok) {
  const zl = dok.zahlLink;
  if (zl?.status === 'offen' && zl.ablaufAm > new Date().toISOString()) {
    return `<div class="karte" style="padding:10px 14px;margin-bottom:12px">
      <p style="margin:0 0 8px">💳 Bezahllink aktiv bis ${esc(formatDatum(zl.ablaufAm.slice(0, 10)))}${zl.betrag ? ` · ${esc(formatEuro(zl.betrag))}` : ''}</p>
      <div class="reihe"><button type="button" class="btn sekundaer klein" id="zl-senden">Link senden</button><button type="button" class="btn sekundaer klein" id="zl-neu">Neu erstellen</button><button type="button" class="btn sekundaer klein" id="zl-weg">Zurückziehen</button></div>
    </div>`;
  }
  return '<button type="button" class="btn sekundaer block" id="zl-erstellen" style="margin-bottom:12px">💳 Bezahllink erstellen und senden</button>';
}

function bindeZahlLinkBlock(s, projekt, beleg, kunde, danach) {
  const neu = async (btn) => {
    btn.disabled = true;
    try {
      const p = await erstelleZahlLink(projekt(), beleg(), kunde);
      await zahlLinkSenden(p, belegAus(p, beleg().nummer), kunde);
    } catch (err) { btn.disabled = false; toast(err.message, 'fehler'); }
  };
  s.querySelector('#zl-erstellen')?.addEventListener('click', (e) => neu(e.currentTarget));
  s.querySelector('#zl-neu')?.addEventListener('click', (e) => neu(e.currentTarget));
  s.querySelector('#zl-senden')?.addEventListener('click', () => zahlLinkSenden(projekt(), beleg(), kunde));
  s.querySelector('#zl-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Bezahllink zurückziehen? Der Kunde kann die Seite danach nicht mehr öffnen.', { ja: 'Zurückziehen' }))) return;
    try {
      const p = (await store.get('projekte', projekt().id)) || projekt();
      const b = belegAus(p, beleg().nummer);
      await rechnungLinks.loesche(b.zahlLink.token);
      danach(await speichereProjekt(mitBeleg(p, b, (x) => ({ ...x, zahlLink: { ...x.zahlLink, status: 'zurueckgezogen' } }))));
      toast('Bezahllink zurückgezogen', 'ok');
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

/** Neuen Bezahllink anlegen (ein vorhandener offener Link wird ersetzt). Liefert das gespeicherte Projekt. */
async function erstelleZahlLink(p, dok, kunde) {
  const frisch = (await store.get('projekte', p.id)) || p;
  const beleg = belegAus(frisch, dok.nummer) || dok;
  const posten = offenePosten([frisch]).find((o) => o.beleg.nummer === beleg.nummer);
  if (!posten) throw new Error(`${beleg.nummer} ist schon bezahlt oder storniert.`);
  const st = await holeStripeStatus();
  const inhalt = rechnungLinkInhalt({ projekt: frisch, beleg, betrag: posten.betrag, kunde, betrieb, stripeAktiv: !!st.aktiv, seite: new URL('rechnung.html', location.href).href, heute: heuteIso() });
  if (inhalt.zahlarten.karte) inhalt.zahlUrl = `${await kiServerBasis()}/api/zahlung`;
  if (beleg.zahlLink?.status === 'offen') await rechnungLinks.loesche(beleg.zahlLink.token).catch(() => {});
  const token = rechnungLinks.neuerToken();
  await rechnungLinks.erstelle(token, nutzer.uid, inhalt);
  const wege = Object.entries(inhalt.zahlarten).filter(([, v]) => v).map(([k]) => k);
  return speichereProjekt(mitBeleg(frisch, beleg, (x) => ({ ...x, zahlLink: { token, status: 'offen', betrag: inhalt.beleg.betrag, ablaufAm: inhalt.ablaufAm, erstelltAm: new Date().toISOString(), wege } })));
}

/** Für die Rechnungs-E-Mail: vorhandenen Link nehmen oder (Einstellung) einen anlegen. */
async function zahlLinkFuerMail(p, dok, kunde) {
  if (dok.zahlLink?.status === 'offen' && dok.zahlLink.ablaufAm > new Date().toISOString()) return { p, dok };
  if (!betrieb.zahllinkAuto || dok.storno || dok.gutschrift) return { p, dok };
  try {
    const neu = await erstelleZahlLink(p, dok, kunde);
    return { p: neu, dok: belegAus(neu, dok.nummer) || dok };
  } catch (err) {
    console.warn('Bezahllink:', err.message);
    return { p, dok };
  }
}

async function zahlLinkSenden(p, dok, kunde) {
  kunde = kunde || (p.kundeId ? await store.get('kunden', p.kundeId) : null) || {};
  const zl = dok.zahlLink;
  const url = rechnungLinks.url(zl.token);
  const art = dok.abschlag ? 'Abschlagsrechnung' : 'Rechnung';
  const text = `${briefAnredeText(kunde)}\n\nIhre ${art} ${dok.nummer} über ${formatEuro(zl.betrag)} können Sie hier ansehen und bequem online bezahlen:\n${url}\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}\n${betrieb.firmenname}${betrieb.telefon ? `\n${betrieb.telefon}` : ''}`;
  const betreff = `${art} ${dok.nummer} – online bezahlen`;
  const an = kunde.rechnungEmail || kunde.email;
  const wa = whatsappNummer(kunde.mobil || kunde.telefon);
  const kannSenden = !!an && mail.verfuegbar && mail.bereit();
  const wege = { ueberweisung: 'Überweisung/QR-Code', paypal: 'PayPal', karte: 'Karte, Apple Pay, Google Pay …' };
  const s = sheet(`
    <h3>Bezahllink senden</h3>
    <p class="mute" style="margin-top:-8px">${esc(art)} ${esc(dok.nummer)} · ${esc(formatEuro(zl.betrag))} · ${esc((zl.wege || []).map((w) => wege[w] || w).join(', '))}</p>
    <label class="feld"><span>Nachricht</span><textarea id="zls-text" rows="9">${esc(text)}</textarea></label>
    <div style="display:grid;gap:8px;margin-top:10px">
      ${kannSenden ? `<button type="button" class="btn block" data-zls="mail">✉️ Per E-Mail an ${esc(an)} senden</button>` : ''}
      ${an ? `<button type="button" class="btn ${kannSenden ? 'sekundaer' : ''} block" data-zls="mailto">E-Mail an ${esc(an)} vorbereiten</button>` : ''}
      ${wa ? `<button type="button" class="btn sekundaer block" data-zls="whatsapp">💬 Per WhatsApp an ${esc(kunde.mobil || kunde.telefon)}</button>` : ''}
      <button type="button" class="btn sekundaer block" data-zls="kopieren">${navigator.share ? 'Teilen …' : 'Nachricht kopieren'}</button>
      <button type="button" class="btn sekundaer block" data-zls="link">Nur den Link kopieren</button>
      <a class="btn sekundaer block" href="${esc(url)}" target="_blank" rel="noopener">Kundenseite ansehen</a>
    </div>`);
  s.querySelectorAll('[data-zls]').forEach((btn) => btn.addEventListener('click', async () => {
    const was = btn.dataset.zls;
    const t = s.querySelector('#zls-text').value.trim();
    try {
      if (was === 'mail') { btn.disabled = true; await mail.sende({ an, betreff, text: t }); toast(`Bezahllink an ${an} gesendet`, 'ok'); }
      else if (was === 'mailto') location.href = `mailto:${encodeURIComponent(an)}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(t)}`;
      else if (was === 'whatsapp') window.open(`https://wa.me/${wa}?text=${encodeURIComponent(t)}`, '_blank', 'noopener');
      else if (was === 'kopieren' && navigator.share) {
        try { await navigator.share({ title: betreff, text: t }); } catch (err) { if (err?.name === 'AbortError') return; throw err; }
      } else { await navigator.clipboard.writeText(was === 'link' ? url : t); toast(was === 'link' ? 'Link kopiert' : 'Nachricht kopiert', 'ok'); }
      schliesseSheet();
    } catch (err) { btn.disabled = false; toast(err.message || 'Senden fehlgeschlagen', 'fehler'); }
  }));
}

/** Online-Zahlung in Rechnung/Abschlag übernehmen; false, wenn nichts (mehr) zu buchen war. */
async function bucheOnlineZahlung(projektId, nummer, token, z) {
  const p = await store.get('projekte', projektId);
  const b = p && belegAus(p, nummer);
  if (!b || b.zahlLink?.token !== token || b.zahlLink.status === 'bezahlt') return false;
  const zahlLink = { ...b.zahlLink, status: 'bezahlt', bezahltAm: z.datum, art: z.name };
  const istRechnung = p.rechnung?.nummer === nummer;
  if ((istRechnung ? p.status === 'bezahlt' : b.bezahlt) || b.storno) {
    await speichereProjekt(mitBeleg(p, b, (x) => ({ ...x, zahlLink })));
    toast(`⚠ ${nummer} wurde online bezahlt (${formatEuro(z.betrag)}), war aber schon als bezahlt markiert – bitte prüfen, ob doppelt gezahlt wurde.`, 'fehler');
    return false;
  }
  const zahlung = { datum: z.datum, betrag: z.betrag, name: z.name, zweck: z.zweck, umsatzId: z.umsatzId, quelle: 'online' };
  if (istRechnung) await speichereProjekt({ ...p, status: 'bezahlt', rechnung: { ...p.rechnung, bezahltAm: z.datum, zahlung, zahlLink } });
  else await speichereProjekt(mitBeleg(p, b, (x) => ({ ...x, bezahlt: true, bezahltAm: z.datum, zahlung, zahlLink })));
  return true;
}

const zahlLinkGeprueft = new Map();
let zahlPruefungLaeuft = false;
/** Offene Bezahllinks nachsehen: bezahlt -> buchen; Rechnung schon bezahlt/storniert -> Link zurückziehen. */
async function synchronisiereZahlLinks(projekte) {
  if (zahlPruefungLaeuft || !rechnungLinks) return;
  const jetzt = Date.now();
  const offen = [];
  for (const p of projekte) {
    if (p._geloescht) continue;
    const belege = [p.rechnung, ...(p.abschlaege || []), ...(p.archiv || []).map((a) => a.rechnung)].filter((b) => b?.zahlLink?.status === 'offen');
    for (const b of belege) if (!(jetzt - (zahlLinkGeprueft.get(b.zahlLink.token) || 0) < 15000)) offen.push({ p, b });
  }
  if (!offen.length) return;
  zahlPruefungLaeuft = true;
  const vorher = plattform.pfad();
  let geaendert = 0;
  try {
    for (const { p, b } of offen.slice(0, 20)) {
      const token = b.zahlLink.token;
      zahlLinkGeprueft.set(token, jetzt);
      let lesefehler = false;
      let link = await rechnungLinks.lies(token).catch(() => { lesefehler = true; return null; });
      if (lesefehler) continue;
      if (link?.status === 'offen' && link.checkoutAm && !DEMO_MODUS) {
        // Kunde war bei Stripe, Seite evtl. vorher geschlossen: dort nachsehen
        const r = await ki.zahlung.pruefen(token).catch(() => null);
        if (r?.status === 'bezahlt') link = (await rechnungLinks.lies(token).catch(() => null)) || link;
      }
      const z = onlineZahlung(link);
      if (z) {
        if (await bucheOnlineZahlung(p.id, b.nummer, token, z)) { geaendert++; toast(`💶 ${b.nummer} online bezahlt (${formatEuro(z.betrag)})`, 'ok'); }
        continue;
      }
      const archiviert = p.rechnung?.nummer !== b.nummer && !(p.abschlaege || []).some((a) => a.nummer === b.nummer);
      const erledigt = archiviert || b.storno || (p.rechnung?.nummer === b.nummer ? p.status === 'bezahlt' : b.bezahlt);
      if (!erledigt && link) continue;
      // Rechnung erledigt oder Link weg/abgelaufen: Link nicht mehr anbieten
      if (link) await rechnungLinks.loesche(token).catch(() => {});
      const frisch = (await store.get('projekte', p.id)) || p;
      const status = link ? 'zurueckgezogen' : 'abgelaufen';
      const aendere = (x) => (x?.zahlLink?.token === token ? { ...x, zahlLink: { ...x.zahlLink, status } } : x);
      await speichereProjekt({ ...frisch, rechnung: aendere(frisch.rechnung), abschlaege: (frisch.abschlaege || []).map(aendere), ...(frisch.archiv ? { archiv: frisch.archiv.map((a) => ({ ...a, rechnung: aendere(a.rechnung) })) } : {}) });
      geaendert++;
    }
  } finally { zahlPruefungLaeuft = false; }
  if (geaendert && plattform.pfad() === vorher && !document.getElementById('sheet-bg')) route();
}

// ---------------------------------------------------------------------------
// Kundenportal: ein Link je Kunde (portal.html#token) mit Projekten, Belegen,
// Bezahllinks, Terminen, PDFs und Nachrichten an den Betrieb
// ---------------------------------------------------------------------------
const portalAktiv = (k) => !!(k?.portal?.token && k.portal.ablaufAm > new Date().toISOString());

function portalBlock(kunde) {
  const pt = kunde.portal;
  if (portalAktiv(kunde)) {
    return `<div class="karte" style="padding:12px 14px">
      <p style="margin:0 0 4px">🔗 Portal aktiv bis ${esc(formatDatum(pt.ablaufAm.slice(0, 10)))}</p>
      <p class="mute klein" style="margin:0 0 10px">Stand vom ${esc(formatDatum(String(pt.aktualisiertAm || '').slice(0, 10)))}${pt.aktualisiertAm ? `, ${esc(new Date(pt.aktualisiertAm).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }))} Uhr` : ''} · wird bei Änderungen automatisch aufgefrischt</p>
      <div class="reihe" style="flex-wrap:wrap;gap:6px"><button type="button" class="btn sekundaer klein" id="pt-senden">Link senden</button><button type="button" class="btn sekundaer klein" id="pt-auffrischen">Jetzt auffrischen</button><a class="btn sekundaer klein" href="${esc(portale.url(pt.token))}" target="_blank" rel="noopener">Ansehen</a><button type="button" class="btn sekundaer klein" id="pt-weg">Zurückziehen</button></div>
      <div id="pt-nachrichten"></div>
    </div>`;
  }
  return `<p class="mute klein" style="margin-top:-4px">Ein Link für den Kunden: alle Angebote, Rechnungen (mit Bezahllink), Termine und PDFs an einem Ort – und der Kunde kann Ihnen direkt schreiben.</p>
    <button type="button" class="btn sekundaer block" id="pt-erstellen">🔗 Kundenportal erstellen und senden</button>`;
}

const blobAlsDataUrl = (blob) => new Promise((ok, fehler) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => fehler(r.error); r.readAsDataURL(blob); });

/** PDF eines Belegs fürs Portal (ohne Anhänge, damit es klein bleibt). */
async function portalPdf(typ, beleg, projekt, kunde) {
  const modul = await import('./pdf.js');
  if (typ === 'angebot') {
    return modul.angebotPdf({ projekt, betrieb, kunde, detailgrad: beleg.detailgrad || 'einzelpreise', schlusstext: schlusstextFuerBeleg(betrieb, 'angebot', beleg), anhaenge: [] });
  }
  const schluss = typeof beleg.schlusstext === 'string' ? beleg.schlusstext : beleg.storno ? '' : schlusstextFuerBeleg(betrieb, 'rechnung', beleg);
  return modul.rechnungPdf({ projekt, betrieb, kunde, detailgrad: 'einzelpreise', beleg: { ...beleg, schlusstext: schluss }, schlusstext: schluss, anhaenge: [] });
}

/**
 * Portalstand schreiben: geänderte PDFs hochladen, entfallene löschen.
 * Liefert den gespeicherten Kunden (mit kunde.portal) oder den alten, wenn nichts zu tun war.
 */
async function portalAuffrischen(kunde, { projekte = null, erzwingen = false, token = null, ablaufAm = null } = {}) {
  projekte ||= await store.list('projekte');
  const alt = kunde.portal || {};
  token ||= alt.token;
  ablaufAm ||= alt.ablaufAm;
  const dateienAlt = alt.token === token ? alt.dateien || {} : {};
  const pdfs = portalPdfs(kunde, projekte);
  const dateien = {};
  for (const d of pdfs) dateien[d.id] = dateienAlt[d.id] && dateienAlt[d.id].startsWith(`${d.hash}:`) ? dateienAlt[d.id] : null;
  const urls = { angebot: (t) => links.url(t), rechnung: (t) => rechnungLinks.url(t), termin: (t) => terminLinks.url(t) };
  const vorlaeufig = portalInhalt({ kunde, projekte, betrieb, heute: heuteIso(), urls, pdf: (typ, b) => b?.nummer ? `${typ}:${b.nummer}` : '' });
  const meldeUrl = await pushMeldeUrl().catch(() => '');
  const signatur = pruefwert({ vorlaeufig, pdfs: pdfs.map((d) => [d.id, d.hash]), meldeUrl, ablaufAm });
  if (!erzwingen && alt.token === token && alt.signatur === signatur) return kunde;
  const ok = (id) => !!dateien[id]?.endsWith(':ok');
  const stand = () => portalInhalt({ kunde, projekte, betrieb, heute: heuteIso(), urls, pdf: (typ, b) => (ok(dateiId(typ, b?.nummer)) ? dateiId(typ, b.nummer) : '') });
  // Neues Portal zuerst anlegen (die PDFs darunter verlangen es), dann die PDFs
  if (alt.token !== token) await portale.schreibe(token, nutzer.uid, { ...stand(), kundeId: kunde.id, ablaufAm, meldeUrl });
  for (const d of pdfs) {
    if (dateien[d.id] !== null) continue;
    try {
      const pdf = await portalPdf(d.typ, d.beleg, d.projekt, kunde);
      const inhalt = await blobAlsDataUrl(pdf.blob);
      if (inhalt.length >= 990000) { dateien[d.id] = `${d.hash}:zu-gross`; continue; }
      await portale.dateiSchreiben(token, d.id, { name: pdf.dateiname, inhalt });
      dateien[d.id] = `${d.hash}:ok`;
    } catch (err) {
      console.warn('Portal-PDF', d.id, err.message);
    }
  }
  for (const id of Object.keys(dateienAlt)) if (!(id in dateien) && dateienAlt[id].endsWith(':ok')) await portale.dateiLoeschen(token, id).catch(() => {});
  await portale.schreibe(token, nutzer.uid, { ...stand(), kundeId: kunde.id, ablaufAm, meldeUrl });
  const portal = { token, ablaufAm, erstelltAm: alt.token === token ? alt.erstelltAm : new Date().toISOString(), aktualisiertAm: new Date().toISOString(), signatur, dateien: Object.fromEntries(Object.entries(dateien).filter(([, v]) => v)) };
  const neu = { ...((await store.get('kunden', kunde.id)) || kunde), portal };
  await store.put('kunden', neu);
  return neu;
}

async function portalErstellen(kunde) {
  if (portalAktiv(kunde)) await portale.loesche(kunde.portal.token).catch(() => {});
  const token = portale.neuerToken();
  const ablaufAm = new Date(Date.now() + PORTAL_TAGE * 86400000).toISOString();
  return portalAuffrischen(kunde, { token, ablaufAm, erzwingen: true });
}

async function portalSenden(kunde) {
  const url = portale.url(kunde.portal.token);
  const text = `${briefAnredeText(kunde)}\n\nunter diesem Link finden Sie ab sofort alle Angebote, Rechnungen, Termine und Unterlagen zu Ihren Aufträgen bei uns – immer auf dem aktuellen Stand. Rechnungen können Sie dort auch direkt bezahlen, und Sie können uns über die Seite jederzeit eine Nachricht schicken:\n${url}\n\nBitte geben Sie den Link nicht weiter.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname}\n${betrieb.firmenname}${betrieb.telefon ? `\n${betrieb.telefon}` : ''}`;
  const betreff = `Ihr Kundenportal bei ${betrieb.firmenname || 'uns'}`;
  const an = kunde.email || kunde.rechnungEmail;
  const wa = whatsappNummer(kunde.mobil || kunde.telefon);
  const kannSenden = !!an && mail.verfuegbar && mail.bereit();
  const s = sheet(`
    <h3>Kundenportal senden</h3>
    <p class="mute" style="margin-top:-8px">${esc(kundenName(kunde))} · gültig bis ${esc(formatDatum(kunde.portal.ablaufAm.slice(0, 10)))}</p>
    <label class="feld"><span>Nachricht</span><textarea id="pts-text" rows="10">${esc(text)}</textarea></label>
    <div style="display:grid;gap:8px;margin-top:10px">
      ${kannSenden ? `<button type="button" class="btn block" data-pts="mail">✉️ Per E-Mail an ${esc(an)} senden</button>` : ''}
      ${an ? `<button type="button" class="btn ${kannSenden ? 'sekundaer' : ''} block" data-pts="mailto">E-Mail an ${esc(an)} vorbereiten</button>` : ''}
      ${wa ? `<button type="button" class="btn sekundaer block" data-pts="whatsapp">💬 Per WhatsApp an ${esc(kunde.mobil || kunde.telefon)}</button>` : ''}
      <button type="button" class="btn sekundaer block" data-pts="kopieren">${navigator.share ? 'Teilen …' : 'Nachricht kopieren'}</button>
      <button type="button" class="btn sekundaer block" data-pts="link">Nur den Link kopieren</button>
    </div>`);
  s.querySelectorAll('[data-pts]').forEach((btn) => btn.addEventListener('click', async () => {
    const was = btn.dataset.pts;
    const t = s.querySelector('#pts-text').value.trim();
    try {
      if (was === 'mail') { btn.disabled = true; await mail.sende({ an, betreff, text: t }); toast(`Portal-Link an ${an} gesendet`, 'ok'); }
      else if (was === 'mailto') location.href = `mailto:${encodeURIComponent(an)}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(t)}`;
      else if (was === 'whatsapp') window.open(`https://wa.me/${wa}?text=${encodeURIComponent(t)}`, '_blank', 'noopener');
      else if (was === 'kopieren' && navigator.share) {
        try { await navigator.share({ title: betreff, text: t }); } catch (err) { if (err?.name === 'AbortError') return; throw err; }
      } else { await navigator.clipboard.writeText(was === 'link' ? url : t); toast(was === 'link' ? 'Link kopiert' : 'Nachricht kopiert', 'ok'); }
      schliesseSheet();
    } catch (err) { btn.disabled = false; toast(err.message || 'Senden fehlgeschlagen', 'fehler'); }
  }));
}

function nachrichtZeile(n, kundeName = '') {
  return `<div class="zeile aufgabe" data-pn="${esc(n.id)}">
    <span class="aufgabe-icon" aria-hidden="true">💬</span>
    <span class="zeile-main"><span class="zeile-titel">${esc(n.name)}${kundeName && kundeName !== n.name ? ` <span class="mute">(${esc(kundeName)})</span>` : ''}${n.status === 'neu' ? ' <span class="marke warn">neu</span>' : ''}</span>
    <span class="zeile-sub" style="white-space:pre-wrap">${esc(n.text)}</span>
    <span class="zeile-sub">${esc([n.telefon && `☎ ${n.telefon}`, n.am && relativesDatum(n.am)].filter(Boolean).join(' · '))}</span></span>
    ${n.status !== 'erledigt' ? `<button type="button" class="rund klein-rund" data-pn-erledigt="${esc(n.id)}" aria-label="Erledigt" title="Erledigt">✓</button>` : ''}
  </div>`;
}

async function zeichnePortalNachrichten(box, kunde) {
  if (!box || !portalAktiv(kunde)) return;
  const liste = await portale.nachrichten(kunde.portal.token).catch(() => []);
  if (!box.isConnected || !liste.length) return;
  box.innerHTML = `<div class="label" style="margin-top:12px"><span>Nachrichten aus dem Portal</span><span>${liste.length}</span></div>
    <div class="karte">${liste.slice(0, 20).map((n) => nachrichtZeile(n)).join('')}</div>`;
  box.querySelectorAll('[data-pn-erledigt]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try { await portale.nachrichtStatus(kunde.portal.token, b.dataset.pnErledigt, 'erledigt'); portalPost.liste = portalPost.liste.filter((x) => x.id !== b.dataset.pnErledigt); await zeichnePortalNachrichten(box, kunde); } catch (err) { b.disabled = false; toast(err.message, 'fehler'); }
  }));
  // gesehen: "neu" -> "gelesen"
  for (const n of liste.filter((x) => x.status === 'neu')) portale.nachrichtStatus(kunde.portal.token, n.id, 'gelesen').catch(() => {});
}

function bindePortalBlock(kunde) {
  const knopf = (sel, f) => view.querySelector(sel)?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try { await f(); } catch (err) { toast(err.message, 'fehler'); } finally { b.disabled = false; }
  });
  knopf('#pt-erstellen', async () => { toast('Kundenportal wird erstellt …'); const neu = await portalErstellen(kunde); route(); portalSenden(neu); });
  knopf('#pt-senden', async () => portalSenden(kunde));
  knopf('#pt-auffrischen', async () => { await portalAuffrischen(kunde, { erzwingen: true }); toast('Kundenportal aufgefrischt', 'ok'); route(); });
  knopf('#pt-weg', async () => {
    if (!(await bestaetigen('Kundenportal zurückziehen? Der Link funktioniert danach nicht mehr, Nachrichten des Kunden werden gelöscht.', { ja: 'Zurückziehen' }))) return;
    await portale.loesche(kunde.portal.token);
    const { portal, ...rest } = (await store.get('kunden', kunde.id)) || kunde;
    await store.put('kunden', rest);
    toast('Kundenportal zurückgezogen', 'ok');
    route();
  });
  zeichnePortalNachrichten(view.querySelector('#pt-nachrichten'), kunde).catch((err) => console.warn('Portal-Nachrichten:', err.message));
}

/** Neue Nachrichten aus allen Portalen (für die Startseite). */
const portalPost = { liste: [], geprueft: 0, laeuft: false };
async function zeichnePortalPost(box, kunden) {
  if (!box) return;
  const mitPortal = kunden.filter((k) => !k._geloescht && portalAktiv(k));
  if (!mitPortal.length) { box.innerHTML = ''; return; }
  if (Date.now() - portalPost.geprueft > 30000 && !portalPost.laeuft) {
    portalPost.laeuft = true;
    try {
      const alle = await Promise.all(mitPortal.map(async (k) => (await portale.nachrichten(k.portal.token).catch(() => [])).filter((n) => n.status !== 'erledigt').map((n) => ({ ...n, kunde: k }))));
      portalPost.liste = alle.flat().sort((a, b) => String(b.am).localeCompare(String(a.am)));
      portalPost.geprueft = Date.now();
    } finally { portalPost.laeuft = false; }
  }
  if (!box.isConnected) return;
  const liste = portalPost.liste;
  if (!liste.length) { box.innerHTML = ''; return; }
  box.innerHTML = `
    <div class="label"><span>💬 Nachrichten aus dem Kundenportal</span><span>${liste.length}</span></div>
    <div class="karte" style="margin-bottom:22px">${liste.slice(0, 6).map((n) => nachrichtZeile(n, kundenName(n.kunde))).join('')}
      ${liste.length > 6 ? `<p class="mute klein" style="padding:8px 14px">… und ${liste.length - 6} weitere</p>` : ''}</div>`;
  box.querySelectorAll('[data-pn]').forEach((z) => z.querySelector('.zeile-main').addEventListener('click', () => {
    const n = liste.find((x) => x.id === z.dataset.pn);
    if (n) geheZu(`#/k/${encodeURIComponent(n.kunde.id)}`);
  }));
  box.querySelectorAll('[data-pn-erledigt]').forEach((b) => b.addEventListener('click', async (e) => {
    e.stopPropagation();
    const n = liste.find((x) => x.id === b.dataset.pnErledigt);
    b.disabled = true;
    try {
      await portale.nachrichtStatus(n.kunde.portal.token, n.id, 'erledigt');
      portalPost.liste = portalPost.liste.filter((x) => x.id !== n.id);
      await zeichnePortalPost(box, kunden);
    } catch (err) { b.disabled = false; toast(err.message, 'fehler'); }
  }));
}

/** Portale im Hintergrund auffrischen, wenn sich etwas geändert hat (höchstens alle 60 s je Kunde). */
const portalGeprueft = new Map();
let portalSyncLaeuft = false;
async function synchronisierePortale(projekte, kunden = null) {
  if (portalSyncLaeuft || mitarbeiterModus) return;
  portalSyncLaeuft = true;
  try {
    kunden ||= await store.list('kunden');
    // Projektansicht (wenige Projekte): nur deren Kunden; Startseite: alle
    const nur = projekte.length <= 3 ? new Set(projekte.map((p) => p.kundeId).filter(Boolean)) : null;
    for (const k of kunden) {
      if (k._geloescht || !portalAktiv(k) || (nur && !nur.has(k.id))) continue;
      if (Date.now() - (portalGeprueft.get(k.id) || 0) < 60000) continue;
      portalGeprueft.set(k.id, Date.now());
      await portalAuffrischen(k, { projekte: await store.list('projekte') }).catch((err) => console.warn('Kundenportal', k.id, err.message));
    }
  } catch (err) {
    console.warn('Kundenportale:', err.message);
  } finally { portalSyncLaeuft = false; }
}

// ---------------------------------------------------------------------------
// DATEV-Export: Buchungsstapel (EXTF) für das Steuerbüro

// ---------------------------------------------------------------------------
let datevWahl = null; // { zeitraum, ausgang, eingang, kasse }

function datevZeitraeume(heute = heuteIso()) {
  const j = Number(heute.slice(0, 4));
  const monate = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  return [j, j - 1].map((jahr) => `<optgroup label="${jahr}">
    <option value="${jahr}">Ganzes Jahr ${jahr}</option>
    ${[1, 2, 3, 4].map((q) => `<option value="${jahr}-Q${q}">${q}. Quartal ${jahr}</option>`).join('')}
    ${monate.map((m, i) => `<option value="${jahr}-${String(i + 1).padStart(2, '0')}">${m} ${jahr}</option>`).join('')}
  </optgroup>`).join('');
}

async function renderDatev() {
  const heute = heuteIso();
  const vormonat = new Date(Number(heute.slice(0, 4)), Number(heute.slice(5, 7)) - 2, 1);
  const w = datevWahl || { zeitraum: `${vormonat.getFullYear()}-${String(vormonat.getMonth() + 1).padStart(2, '0')}`, ausgang: true, eingang: true, kasse: true };
  datevWahl = w;
  const e = datevEinstellungen(betrieb);
  const fehler = datevPruefen(e);
  const z = zeitraum(w.zeitraum);
  const [projekte, belege, kunden, kasse] = await Promise.all([store.list('projekte'), store.list('belege').catch(() => []), store.list('kunden'), store.list('kasse').catch(() => [])]);
  const debitorKonten = Object.fromEntries(kunden.filter((k) => /^\d{5}$/.test(String(k.datevKonto || ''))).map((k) => [k.id, String(k.datevKonto)]));
  const { buchungen, hinweise } = datevBuchungen({ projekte, belege, kunden, betrieb, von: z.von, bis: z.bis, ausgang: w.ausgang, eingang: w.eingang, debitorKonten, kasse, mitKasse: w.kasse !== false });
  const u = datevUebersicht(buchungen);
  const letzter = betrieb.datev?.letzterExport;
  const roh = betrieb.datev || {};
  const sp = e.skr === 'SKR04' ? 3 : 2;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">DATEV-Export</h1>
    <p class="mute">Rechnungen, Abschläge, Stornos, Gutschriften, Eingangsrechnungen und das Kassenbuch als DATEV-Buchungsstapel. Dein Steuerbüro liest die Datei in DATEV Rechnungswesen ein (Stapelverarbeitung → Import ASCII/DATEV-Format). Die Konten unten bitte einmal mit dem Steuerbüro abstimmen.</p>
    <form id="dx-wahl" class="karte" style="padding:12px 14px">
      <label class="feld"><span>Zeitraum</span><select name="zeitraum">${datevZeitraeume(heute)}</select></label>
      <label class="check"><input type="checkbox" name="ausgang" ${w.ausgang ? 'checked' : ''}> Ausgangsrechnungen (Rechnungen, Abschläge, Stornos, Gutschriften)</label>
      <label class="check"><input type="checkbox" name="eingang" ${w.eingang ? 'checked' : ''}> Eingangsrechnungen (Lieferanten)</label>
      <label class="check"><input type="checkbox" name="kasse" ${w.kasse !== false ? 'checked' : ''}> Kassenbuch (Barkasse)</label>
    </form>
    <div class="kacheln" style="margin-top:14px">
      <div class="kachel"><span class="kachel-titel">Ausgang</span><b>${u.anzahlAusgang}</b><span class="kachel-sub">${esc(formatEuro(u.ausgang))} brutto</span></div>
      <div class="kachel"><span class="kachel-titel">Eingang</span><b>${u.anzahlEingang}</b><span class="kachel-sub">${esc(formatEuro(u.eingang))}</span></div>
      ${u.anzahlKasse ? `<div class="kachel"><span class="kachel-titel">Kasse</span><b>${u.anzahlKasse}</b><span class="kachel-sub">Saldo ${esc(formatEuro(u.kasse))}</span></div>` : ''}
    </div>
    ${hinweise.length ? `<div class="karte" style="padding:10px 14px;border-color:var(--warn, #b45309)">${hinweise.map((h) => `<p class="klein">⚠️ ${esc(h)}</p>`).join('')}</div>` : ''}
    ${fehler.length ? `<p class="fehler" style="margin:12px 0">Für den Export fehlt noch: ${esc(fehler.join(', '))}. Bitte unten unter „Einstellungen fürs Steuerbüro“ eintragen.</p>` : ''}
    <button type="button" class="btn block" id="dx-laden" style="margin-top:12px" ${buchungen.length && !fehler.length ? '' : 'disabled'}>⬇ DATEV-Datei für ${esc(z.name)} herunterladen</button>
    ${letzter ? `<p class="mute klein" style="margin-top:6px">Zuletzt exportiert: ${esc(letzter.name)} am ${esc(formatDatum(letzter.am))} (${letzter.anzahl} Buchungen). Denselben Zeitraum nicht doppelt importieren.</p>` : ''}
    ${buchungen.length ? `<details style="margin-top:16px"><summary class="label" style="cursor:pointer"><span>Buchungen</span><span>${buchungen.length}</span></summary>
      <div class="karte">${buchungen.map((b) => `<div class="zeile dx-zeile"><span class="zeile-main"><span class="zeile-titel">${esc(b.art)} ${esc(b.belegfeld1)}</span>
        <span class="zeile-sub">${esc(formatDatum(b.datum))} · ${esc(b.text)} · ${b.sh === 'S' ? 'Soll' : 'Haben'} ${esc(b.konto)} / ${esc(b.gegenkonto)}${b.bu ? ` · BU ${esc(b.bu)}` : ''}</span></span>
        <span class="betrag">${b.sh === 'H' && b.richtung === 'ausgang' ? '−' : ''}${esc(formatEuro(b.betrag))}</span></div>`).join('')}</div></details>`
      : '<div class="leer"><p>Im gewählten Zeitraum gibt es keine Belege.</p></div>'}
    <details style="margin-top:18px" ${fehler.length ? 'open' : ''}><summary class="label" style="cursor:pointer"><span>Einstellungen fürs Steuerbüro</span></summary>
      <form id="dx-einst" class="karte" style="padding:12px 14px">
        <label class="feld"><span>Beraternummer</span><input name="berater" inputmode="numeric" maxlength="7" value="${esc(roh.berater || '')}" placeholder="vom Steuerbüro, z. B. 1234567"></label>
        <label class="feld"><span>Mandantennummer</span><input name="mandant" inputmode="numeric" maxlength="5" value="${esc(roh.mandant || '')}" placeholder="vom Steuerbüro, z. B. 10001"></label>
        <label class="feld"><span>Kontenrahmen</span><select name="skr">${KONTENRAHMEN.map((k) => `<option ${k === e.skr ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
        <label class="feld"><span>Kunden buchen auf</span><select name="debitoren">
          <option value="sammel" ${e.debitoren === 'sammel' ? 'selected' : ''}>ein Sammelkonto (Debitor oben)</option>
          <option value="einzeln" ${e.debitoren === 'einzeln' ? 'selected' : ''}>eigenes Debitorenkonto je Kunde (ab Debitor oben)</option>
        </select></label>
        <p class="mute klein">Konten (Sachkontenlänge 4). Leer = Vorgabe für ${esc(e.skr)}. Eingangsrechnungen werden auf Konten ohne Steuerautomatik mit BU-Schlüssel 9 (19 % Vorsteuer) bzw. 8 (7 %) gebucht.</p>
        ${KONTEN.map(([k, name]) => `<label class="feld"><span>${esc(name)}</span><input name="k_${k}" inputmode="numeric" maxlength="5" value="${esc(roh.konten?.[k] || '')}" placeholder="${esc(KONTEN.find((x) => x[0] === k)[sp])}"></label>`).join('')}
        <button type="submit" class="btn sekundaer block">Einstellungen speichern</button>
      </form>
    </details>`;
  const wahl = view.querySelector('#dx-wahl');
  wahl.querySelector('[name="zeitraum"]').value = w.zeitraum;
  wahl.addEventListener('change', () => {
    datevWahl = { zeitraum: wahl.zeitraum.value, ausgang: wahl.ausgang.checked, eingang: wahl.eingang.checked, kasse: wahl.kasse.checked };
    route({ scroll: window.scrollY });
  });
  view.querySelector('#dx-einst').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const konten = {};
    for (const [k] of KONTEN) { const v = f[`k_${k}`].value.replace(/\D/g, ''); if (v) konten[k] = v; }
    const neu = { ...roh, berater: f.berater.value.replace(/\D/g, ''), mandant: f.mandant.value.replace(/\D/g, ''), skr: f.skr.value, debitoren: f.debitoren.value, konten };
    const probe = datevPruefen(datevEinstellungen({ datev: neu }));
    if (probe.length) { toast(`Bitte prüfen: ${probe.join(', ')}`, 'fehler'); return; }
    try {
      await speichereBetrieb({ datev: neu });
      toast('DATEV-Einstellungen gespeichert', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelector('#dx-laden').addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    try {
      let liste = buchungen;
      if (e.debitoren === 'einzeln') {
        const ids = new Set(buchungen.filter((b) => b.kundeId).map((b) => b.kundeId));
        const { nummern, neu } = debitorNummern(kunden, ids, e.konten.debitor);
        for (const { kunde, konto } of neu) await store.put('kunden', { ...kunde, datevKonto: konto });
        liste = datevBuchungen({ projekte, belege, kunden, betrieb, von: z.von, bis: z.bis, ausgang: w.ausgang, eingang: w.eingang, debitorKonten: nummern, kasse, mitKasse: w.kasse !== false }).buchungen;
        if (neu.length) toast(`${neu.length} Kunden haben eine Debitorennummer bekommen`, 'ok');
      }
      const text = datevStapel(liste, { betrieb, von: z.von, bis: z.bis, bezeichnung: `Berger KI ${z.name}` });
      await plattform.speichere(new Blob([cp1252(text)], { type: 'text/csv' }), datevDateiname(z.von, z.bis));
      await speichereBetrieb({ datev: { ...(betrieb.datev || {}), letzterExport: { name: z.name, am: heute, anzahl: liste.length } } });
      route({ scroll: window.scrollY });
    } catch (err) {
      btn.disabled = false;
      toast(err.message || 'Export fehlgeschlagen', 'fehler');
    }
  });
}

function vertragPosZeile(p = {}) {
  return `<div class="v-pos">
    <input name="bez" placeholder="Bezeichnung, z. B. Jährliche Wartung" value="${esc(p.bezeichnung || '')}" aria-label="Bezeichnung">
    <input name="menge" inputmode="decimal" value="${esc(p.menge === undefined ? '1' : formatMenge(p.menge))}" aria-label="Menge">
    <input name="einheit" value="${esc(p.einheit || 'pauschal')}" aria-label="Einheit">
    <input name="preis" inputmode="decimal" placeholder="Preis netto" value="${esc(p.einzelpreis === undefined ? '' : String(p.einzelpreis).replace('.', ','))}" aria-label="Einzelpreis netto">
    <button type="button" class="rund klein-rund" data-pos-weg aria-label="Position entfernen">✕</button>
  </div>`;
}

function vertragSheet(v, kunden, { kundeId = '', vorgabe = {} } = {}) {
  const neu = !v;
  const d = v || { intervall: 'jaehrlich', abrechnung: 'voraus', start: heuteIso(), positionen: [{}], kundeId, auto: false, ...vorgabe };
  const fest = (v?.abgerechnet || 0) > 0; // Beginn/Intervall nach der ersten Rechnung nicht mehr änderbar
  const ep = { ...EINPLAN_STANDARD, ...(d.einplanen || {}) };
  const sortiert = kunden.slice().sort((a, b) => kundenName(a).localeCompare(kundenName(b), 'de'));
  const s = sheet(`
    <h3>${neu ? 'Neuer Vertrag' : esc(v.titel)}</h3>
    <form id="vtf">
      <label class="feld"><span>Name des Vertrags</span><input name="titel" value="${esc(d.titel || '')}" placeholder="z. B. Wartungsvertrag Elektroanlage" required></label>
      <label class="feld"><span>Kunde</span><select name="kundeId" required><option value="">Bitte wählen</option>${sortiert.map((k) => `<option value="${esc(k.id)}" ${k.id === d.kundeId ? 'selected' : ''}>${esc(kundenName(k))}</option>`).join('')}</select></label>
      <div class="reihe">
        <label class="feld"><span>Intervall</span><select name="intervall" ${fest ? 'disabled' : ''}>${Object.entries(INTERVALLE).map(([k, i]) => `<option value="${k}" ${k === d.intervall ? 'selected' : ''}>${i.name}</option>`).join('')}</select></label>
        <label class="feld"><span>Abrechnung</span><select name="abrechnung">${Object.entries(ABRECHNUNG).map(([k, t]) => `<option value="${k}" ${k === d.abrechnung ? 'selected' : ''}>${k === 'voraus' ? 'im Voraus' : 'nachträglich'}</option>`).join('')}</select></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>Beginn</span><input type="date" name="start" value="${esc(d.start)}" ${fest ? 'disabled' : ''} required></label>
        <label class="feld"><span>Ende (optional)</span><input type="date" name="ende" value="${esc(d.ende || '')}"></label>
      </div>
      <div class="label">Positionen je Rechnung (netto)</div>
      <div id="v-posliste">${d.positionen.map(vertragPosZeile).join('')}</div>
      <button type="button" class="btn sekundaer" id="v-pos-neu" style="margin:6px 0 12px">＋ Position</button>
      <label class="zeile check-zeile"><input type="checkbox" name="auto" ${d.auto ? 'checked' : ''}><span class="zeile-main"><span class="zeile-titel">Rechnungen automatisch erstellen</span><span class="zeile-sub">Beim Öffnen der App, sobald ein Zeitraum fällig ist. Sonst erinnert die Übersicht daran.</span></span></label>
      <label class="zeile check-zeile"><input type="checkbox" name="einplanAn" id="v-einplan" ${ep.an ? 'checked' : ''}><span class="zeile-main"><span class="zeile-titel">Wartungstermine automatisch einplanen</span><span class="zeile-sub">Legt je Zeitraum einen Termin in der ${esc(tafel.name)} an, rechtzeitig vor dem Wunschtermin.</span></span></label>
      <div id="v-einplan-felder" ${ep.an ? '' : 'hidden'}>
        <div class="reihe">
          <label class="feld"><span>Tage nach Beginn des Zeitraums</span><input name="versatzTage" inputmode="numeric" value="${esc(String(ep.versatzTage))}"></label>
          <label class="feld"><span>Uhrzeit</span><input type="time" name="uhrzeit" value="${esc(ep.uhrzeit)}"></label>
        </div>
        <label class="feld"><span>Termin anlegen … Tage vorher</span><input name="vorlaufTage" inputmode="numeric" value="${esc(String(ep.vorlaufTage))}"></label>
        <div class="label">Mitarbeiter</div>
        <div id="v-ma" class="mute klein">Lade …</div>
        <label class="zeile check-zeile"><input type="checkbox" name="kundeInformieren" ${ep.kundeInformieren ? 'checked' : ''}><span class="zeile-main"><span class="zeile-titel">Kunden per E-Mail über den Termin informieren</span><span class="zeile-sub">${mail.verfuegbar ? 'Über dein verbundenes Postfach, sobald der Termin angelegt wird.' : 'Braucht ein verbundenes E-Mail-Postfach.'}</span></span></label>
      </div>
      <label class="feld"><span>Notiz (intern)</span><textarea name="notiz" rows="2">${esc(d.notiz || '')}</textarea></label>
      <button class="btn block" type="submit">Speichern</button>
    </form>
    ${!neu ? `
      <p class="mute klein" style="margin-top:10px">${esc(vertragStatusText(v))}${fest ? ' · Beginn und Intervall sind nach der ersten Rechnung fest.' : ''}</p>
      ${(v.rechnungen || []).length ? `<div class="label">Bisherige Rechnungen</div><div class="karte">${v.rechnungen.slice().reverse().map((r) => `
        <a class="zeile" href="#/p/${encodeURIComponent(r.projektId)}"><span class="zeile-main"><span class="zeile-titel">${esc(r.nummer)} · ${esc(periodenText(r))}</span><span class="zeile-sub">vom ${esc(formatDatum(r.datum))}</span></span><span class="pfeil">›</span></a>`).join('')}</div>` : ''}
      ${(v.wartungstermine || []).length ? `<div class="label">Eingeplante Wartungen</div><div class="karte" id="v-wartungen">${v.wartungstermine.slice(-6).reverse().map((t) => `
        <div class="zeile"><span class="zeile-main"><span class="zeile-titel">🔧 ${esc(formatDatum(t.datum))}</span><span class="zeile-sub">Zeitraum ${esc(periodenText(t))} · in der ${esc(tafel.name)}</span></span></div>`).join('')}</div>` : ''}
      <div class="stack" style="margin-top:12px">
        <button type="button" class="btn sekundaer block" id="v-pause">${v.aktiv ? 'Vertrag pausieren' : 'Vertrag fortsetzen'}</button>
        ${(v.rechnungen || []).length ? '' : '<button type="button" class="btn gefahr block" id="v-del">Vertrag löschen</button>'}
      </div>` : ''}`);
  s.querySelector('#v-einplan').addEventListener('change', (e) => { s.querySelector('#v-einplan-felder').hidden = !e.target.checked; });
  tafel.mitarbeiter().then((ma) => {
    const el = s.querySelector('#v-ma');
    if (!el) return;
    const aktiv = ma.filter((m) => !m.ausgeschieden);
    el.className = aktiv.length ? 'chips-wrap' : 'mute klein';
    el.innerHTML = aktiv.length ? aktiv.map((m) => `<label class="chip-check"><input type="checkbox" name="ma" value="${esc(m.id)}" ${ep.mitarbeiterIds.includes(m.id) ? 'checked' : ''}><span>${esc(m.name)}</span></label>`).join('')
      : 'Noch keine Mitarbeiter angelegt – der Termin kommt dann in die Zeile „ohne Mitarbeiter“.';
  }).catch(() => { const el = s.querySelector('#v-ma'); if (el) el.textContent = 'Mitarbeiter konnten nicht geladen werden.'; });
  const liste = s.querySelector('#v-posliste');
  const bindeWeg = () => liste.querySelectorAll('[data-pos-weg]').forEach((b) => { b.onclick = () => { if (liste.children.length > 1) b.parentElement.remove(); }; });
  bindeWeg();
  s.querySelector('#v-pos-neu').addEventListener('click', () => { liste.insertAdjacentHTML('beforeend', vertragPosZeile()); bindeWeg(); liste.lastElementChild.querySelector('input').focus(); });
  s.querySelector('#vtf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const positionen = [...liste.querySelectorAll('.v-pos')].map((z) => ({
      bezeichnung: z.querySelector('[name="bez"]').value, menge: z.querySelector('[name="menge"]').value || '1',
      einheit: z.querySelector('[name="einheit"]').value, einzelpreis: z.querySelector('[name="preis"]').value || '0',
    }));
    try {
      const gespeichert = vertrag({
        ...(v || {}), id: v?.id || uid(), titel: f.titel.value, kundeId: f.kundeId.value, intervall: fest ? v.intervall : f.intervall.value,
        abrechnung: f.abrechnung.value, start: fest ? v.start : f.start.value, ende: f.ende.value, auto: f.auto.checked, notiz: f.notiz.value, positionen,
        einplanen: {
          an: f.einplanAn.checked, versatzTage: f.versatzTage.value, vorlaufTage: f.vorlaufTage.value, uhrzeit: f.uhrzeit.value || '08:00',
          mitarbeiterIds: [...f.querySelectorAll('input[name="ma"]:checked')].map((c) => c.value), kundeInformieren: f.kundeInformieren.checked,
        },
      });
      await store.put('vertraege', gespeichert);
      const faellig = faelligePerioden(gespeichert, heuteIso()).length;
      toast(faellig ? `Vertrag gespeichert – ${faellig} Rechnung${faellig === 1 ? '' : 'en'} fällig` : 'Vertrag gespeichert', 'ok');
      if (faelligeWartungen(gespeichert, heuteIso()).length) await planeWartungen().catch((err) => toast(`Wartungen einplanen: ${err.message}`, 'fehler'));
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#v-pause')?.addEventListener('click', async () => {
    await store.put('vertraege', { ...v, aktiv: !v.aktiv });
    toast(v.aktiv ? 'Vertrag pausiert' : 'Vertrag läuft wieder', 'ok');
    route();
  });
  s.querySelector('#v-del')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`Vertrag „${v.titel}“ löschen?`, { ja: 'Löschen' }))) return;
    await store.remove('vertraege', v.id);
    route();
  });
  sheetZuRoute(s);
}

// ---------------------------------------------------------------------------
// Fahrtenbuch je Fahrzeug
// ---------------------------------------------------------------------------
let fbJahr = '';
const kmText = (n) => (n === '' || n == null ? '–' : `${Number(n).toLocaleString('de-DE')} km`);
const WT_SO = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const wtDatum = (d) => `${WT_SO[new Date(`${d}T12:00:00`).getDay()]} ${formatDatum(d)}`;

async function fahrtenbuchDaten() {
  const [inventar, fahrten] = await Promise.all([store.list('inventar').catch(() => []), store.list('fahrten').catch(() => [])]);
  const fahrzeuge = inventar.filter((x) => x.art === 'fahrzeug' && !x._geloescht).sort((a, b) => (a.ausgemustert - b.ausgemustert) || a.name.localeCompare(b.name, 'de'));
  return { fahrzeuge, fahrten: fahrten.filter((f) => !f._geloescht) };
}

/** Kilometerstand am Fahrzeug nachziehen (für Inspektion nach km). */
async function fahrzeugKmNachziehen(fz, fahrten) {
  const stand = naechsterKmStand(fahrten, fz);
  if (stand !== '' && stand > (Number(fz.km) || 0)) {
    const aktuell = (await store.get('inventar', fz.id)) || fz;
    if (stand > (Number(aktuell.km) || 0)) await store.put('inventar', { ...aktuell, km: stand });
  }
}

async function renderFahrtenbuch() {
  const teile = plattform.pfad().replace(/^#\/?/, '').split('/');
  const heute = heuteIso();
  const { fahrzeuge, fahrten } = await fahrtenbuchDaten();
  const aktive = fahrzeuge.filter((x) => !x.ausgemustert);
  const gewaehlt = decodeURIComponent(teile[1] || '');
  const fz = fahrzeuge.find((x) => x.id === gewaehlt) || aktive[0] || fahrzeuge[0];
  if (!fz) {
    view.innerHTML = `${kopf({ zurueck: '#/profil' })}<h1 class="h1">Fahrtenbuch</h1>
      <div class="leer"><div class="leer-icon">🚗</div><p>Noch kein Fahrzeug. Lege es unter „Lager, Werkzeug & Fahrzeuge“ an – mit Kennzeichen, Fahrer und Kilometerstand. Danach führst du hier das Fahrtenbuch.</p>
      <button type="button" class="btn" id="fb-fz">🚐 Fahrzeug anlegen</button></div>`;
    view.querySelector('#fb-fz').addEventListener('click', () => { inventarTab = 'fahrzeug'; geheZu('#/inventar'); setTimeout(() => inventarSheet(null, 'fahrzeug'), 50); });
    return;
  }
  fahrzeugKmNachziehen(fz, fahrten).catch(() => {});
  const jahre = fahrtenJahre(fahrten, fz.id, heute);
  if (!jahre.includes(fbJahr)) fbJahr = jahre[0];
  const von = `${fbJahr}-01-01`; const bis = `${fbJahr}-12-31`;
  const summe = fahrtenSummen(fahrten, fz.id, { von, bis });
  const hinweise = pruefeFahrten(fahrten, fz.id, { heute }).filter((h) => h.fahrt.datum >= von && h.fahrt.datum <= bis);
  const schwer = hinweise.filter((h) => HINWEIS_SCHWER[h.art]);
  const liste = fahrtenVon(fahrten, fz.id, { mitStorno: true }).filter((f) => f.datum >= von && f.datum <= bis).reverse();
  const projekte = await store.list('projekte').catch(() => []);
  const pName = (id) => { const p = projekte.find((x) => x.id === id); return p ? anzeigeTitel(p) : ''; };
  const hinweisVon = new Map();
  for (const h of hinweise) hinweisVon.set(h.fahrt.id, [...(hinweisVon.get(h.fahrt.id) || []), h]);
  const monate = [];
  for (const f of liste) {
    const m = f.datum.slice(0, 7);
    if (!monate.length || monate[monate.length - 1].m !== m) monate.push({ m, fahrten: [] });
    monate[monate.length - 1].fahrten.push(f);
  }
  const MONAT = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const projektSummen = Object.entries(summe.projekte).map(([id, s]) => ({ id, name: pName(id) || '(gelöschtes Projekt)', ...s })).sort((a, b) => b.km - a.km);
  const neuVomTeam = liste.filter((f) => f.quelle === 'mitarbeiter' && !f.uebernommenAm && !f.storniert);
  view.innerHTML = `${kopf({ zurueck: '#/profil', rechts: `<button type="button" class="rund primaer" id="fb-neu" aria-label="Neue Fahrt" title="Neue Fahrt">＋</button>` })}
    <h1 class="h1">Fahrtenbuch</h1>
    <p class="mute">Jede Fahrt mit Kilometerstand, Ziel, Zweck und Geschäftspartner – lückenlos und zeitnah. Änderungen werden protokolliert, Fahrten werden storniert statt gelöscht.</p>
    ${fahrzeuge.length > 1 ? `<div class="chips" style="margin-bottom:10px">${fahrzeuge.map((x) => `<a class="chip ${x.id === fz.id ? 'aktiv' : ''}" href="#/fahrtenbuch/${encodeURIComponent(x.id)}">🚐 ${esc(x.name)}${x.ausgemustert ? ' (ausgemustert)' : ''}</a>`).join('')}</div>` : ''}
    <div class="reihe" style="align-items:flex-end;margin-bottom:6px">
      <div style="flex:2"><b>${esc(fz.name)}</b>${fz.modell ? ` <span class="mute">· ${esc(fz.modell)}</span>` : ''}<br><span class="mute klein">${esc([fz.fahrerName ? `Fahrer: ${fz.fahrerName}` : 'kein fester Fahrer', `Stand ${kmText(naechsterKmStand(fahrten, fz))}`].join(' · '))}</span></div>
      <label class="feld" style="flex:1;margin:0"><span>Jahr</span><select id="fb-jahr">${jahre.map((j) => `<option ${j === fbJahr ? 'selected' : ''}>${j}</option>`).join('')}</select></label>
    </div>
    <div class="kacheln">
      <div class="kachel"><span class="kachel-titel">Gefahren ${esc(fbJahr)}</span><b>${esc(kmText(summe.gesamt))}</b><span class="kachel-sub">${summe.anzahl} Fahrten${summe.anzahl ? ` · ${esc(Number(summe.kmVon).toLocaleString('de-DE'))}–${esc(Number(summe.kmBis).toLocaleString('de-DE'))}` : ''}</span></div>
      <div class="kachel"><span class="kachel-titel">Geschäftlich</span><b>${esc(kmText(summe.geschaeftlich))}</b><span class="kachel-sub">${String(summe.anteilGeschaeftlich).replace('.', ',')} %</span></div>
      <div class="kachel"><span class="kachel-titel">Privat · Wohnung–Betrieb</span><b>${esc(kmText(summe.privat))}</b><span class="kachel-sub">${esc(kmText(summe.arbeitsweg))} Arbeitsweg</span></div>
      <div class="kachel ${schwer.length ? 'warn' : ''}"><span class="kachel-titel">Prüfung</span><b>${schwer.length ? `${schwer.length} Fehler` : hinweise.length ? `${hinweise.length} Hinweise` : 'lückenlos'}</b><span class="kachel-sub">${schwer.length ? 'Lücken, Überschneidungen' : 'km-Stände passen'}</span></div>
    </div>
    ${hinweise.length ? `<div class="label"><span>Prüfung</span><span>${hinweise.length}</span></div><div class="karte" style="margin-bottom:14px">${hinweise.slice(0, 12).map((h) => `
      <button type="button" class="zeile" data-fahrt="${esc(h.fahrt.id)}"><span class="aufgabe-icon" aria-hidden="true">${HINWEIS_SCHWER[h.art] ? '⚠️' : 'ℹ️'}</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(wtDatum(h.fahrt.datum))}${h.fahrt.ziel ? ` · ${esc(h.fahrt.ziel)}` : ''}</span><span class="zeile-sub">${esc(h.text)}</span></span>
        ${HINWEIS_SCHWER[h.art] ? '<span class="marke rot">prüfen</span>' : ''}</button>`).join('')}${hinweise.length > 12 ? `<p class="mute klein" style="padding:8px 12px">… und ${hinweise.length - 12} weitere</p>` : ''}</div>` : ''}
    ${neuVomTeam.length ? `<p class="hinweis-band uebernahme">👷 ${neuVomTeam.length} ${neuVomTeam.length === 1 ? 'Fahrt' : 'Fahrten'} vom Team eingetragen – bitte ansehen und bestätigen. <button type="button" class="btn klein sekundaer" id="fb-bestaetigen">Alle bestätigen</button></p>` : ''}
    <div class="chips" style="margin:6px 0 12px">
      ${fz.ausgemustert ? '' : '<button type="button" class="chip" id="fb-vorschlag">📋 Aus Terminen & Zeiten</button>'}
      <button type="button" class="chip" id="fb-pdf" ${liste.length ? '' : 'disabled'}>📄 PDF ${esc(fbJahr)}</button>
      <button type="button" class="chip" id="fb-csv" ${liste.length ? '' : 'disabled'}>⬇ CSV</button>
      <a class="chip" href="#/inventar">🚐 Fahrzeugdaten</a>
    </div>
    ${monate.length ? monate.map(({ m, fahrten: fs }) => `<div class="label"><span>${MONAT[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}</span><span>${esc(kmText(fs.filter((f) => !f.storniert).reduce((n, f) => n + f.km, 0)))}</span></div>
      <div class="karte" style="margin-bottom:12px">${fs.map((f) => {
        const hs = hinweisVon.get(f.id) || [];
        return `<button type="button" class="zeile fahrt-zeile ${f.storniert ? 'storniert' : ''}" data-fahrt="${esc(f.id)}"><span class="aufgabe-icon" aria-hidden="true">${FAHRT_ARTEN.find(([k]) => k === f.art)?.[2] || '🚗'}</span>
          <span class="zeile-main"><span class="zeile-titel">${esc(wtDatum(f.datum))}${f.abfahrt ? ` <span class="mute">${esc(f.abfahrt)}${f.ankunft ? `–${esc(f.ankunft)}` : ''}</span>` : ''} · ${esc(f.art === 'geschaeftlich' ? f.ziel : FAHRT_ART_NAME[f.art])}</span>
          <span class="zeile-sub">${esc([f.art === 'geschaeftlich' ? f.zweck : f.ziel, f.partner, `${f.kmStart.toLocaleString('de-DE')} → ${f.kmEnde.toLocaleString('de-DE')}`, f.fahrerName].filter(Boolean).join(' · '))}</span></span>
          <span class="betrag">${esc(f.km.toLocaleString('de-DE'))} km</span>
          ${f.storniert ? '<span class="marke grau">storniert</span>' : hs.some((h) => HINWEIS_SCHWER[h.art]) ? '<span class="marke rot">prüfen</span>' : f.quelle === 'mitarbeiter' && !f.uebernommenAm ? '<span class="marke grau">vom Team</span>' : (f.aenderungen || []).length ? '<span class="marke grau">geändert</span>' : ''}</button>`;
      }).join('')}</div>`).join('')
      : `<div class="leer"><div class="leer-icon">🚗</div><p>Noch keine Fahrten ${esc(fbJahr)}. Trag die erste Fahrt mit ＋ ein oder übernimm sie aus Terminen und Zeiten.</p></div>`}
    ${projektSummen.length ? `<details style="margin-top:8px"><summary class="label" style="cursor:pointer"><span>Kilometer je Projekt</span><span>${projektSummen.length}</span></summary><div class="karte">${projektSummen.map((p) => `<a class="zeile" href="#/p/${encodeURIComponent(p.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(p.name)}</span><span class="zeile-sub">${p.fahrten} ${p.fahrten === 1 ? 'Fahrt' : 'Fahrten'}</span></span><span class="betrag">${esc(kmText(p.km))}</span></a>`).join('')}</div></details>` : ''}`;
  view.querySelector('#fb-jahr').addEventListener('change', (e) => { fbJahr = e.target.value; route(); });
  view.querySelector('#fb-neu').addEventListener('click', () => (fz.ausgemustert ? toast('Das Fahrzeug ist ausgemustert.', 'fehler') : fahrtSheet(null, { fz, fahrten })));
  view.querySelectorAll('[data-fahrt]').forEach((b) => b.addEventListener('click', () => {
    const f = fahrten.find((x) => x.id === b.dataset.fahrt);
    if (f) fahrtSheet(f, { fz, fahrten });
  }));
  view.querySelector('#fb-vorschlag')?.addEventListener('click', () => fahrtVorschlagSheet({ fz, fahrten }));
  view.querySelector('#fb-bestaetigen')?.addEventListener('click', async () => {
    const jetzt = new Date().toISOString();
    await Promise.all(neuVomTeam.map((f) => store.put('fahrten', { ...f, uebernommenAm: jetzt, uebernommenVon: meinName() })));
    toast('Bestätigt', 'ok');
    route({ scroll: window.scrollY });
  });
  view.querySelector('#fb-csv').addEventListener('click', async () => {
    try {
      await plattform.speichere(new Blob([fahrtenCsv(fahrten, fz.id, { von, bis, projektName: pName })], { type: 'text/csv;charset=utf-8' }), `Fahrtenbuch_${fz.name.replace(/[^\w-]+/g, '_')}_${fbJahr}.csv`);
    } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
  });
  view.querySelector('#fb-pdf').addEventListener('click', () => pdfSheet({
    titel: 'Fahrtenbuch', untertitel: `${fz.name} · ${fbJahr}`,
    erzeuge: async () => (await import('./pdf.js')).fahrtenbuchPdf({ betrieb, fahrzeug: fz, jahr: fbJahr, fahrten: fahrtenVon(fahrten, fz.id, { mitStorno: true }).filter((f) => f.datum >= von && f.datum <= bis), summe, hinweise, projektName: pName }),
  }));
}

/** Neue Fahrt oder bestehende ansehen/ändern/stornieren. */
async function fahrtSheet(f, { fz, fahrten, vorlage = {} }) {
  const neu = !f;
  const d = f || { datum: heuteIso(), art: 'geschaeftlich', kmStart: naechsterKmStand(fahrten, fz), fahrerId: fz.fahrerId || '', fahrerName: fz.fahrerName || '', start: '', ...vorlage };
  if (neu && !d.start) {
    const letzte = fahrtenVon(fahrten, fz.id).pop();
    d.start = letzte && letzte.datum === d.datum ? letzte.ziel : [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'Betrieb';
  }
  const [auswahl, ma] = await Promise.all([projektAuswahl(d.projektId || ''), tafel.mitarbeiter().catch(() => [])]);
  const gesperrt = !!f?.storniert;
  const dis = gesperrt ? 'disabled' : '';
  const s = sheet(`
    <h3>${neu ? 'Neue Fahrt' : gesperrt ? 'Stornierte Fahrt' : 'Fahrt'} <small class="mute">${esc(fz.name)}</small></h3>
    ${f?.quelle === 'mitarbeiter' ? `<p class="mute klein" style="margin-top:-8px">👷 Eingetragen von ${esc(f.fahrerName || 'Mitarbeiter')} am ${esc(zeitpunkt(f.erstelltAm, { uhr: true }))}${f.uebernommenAm ? ' · bestätigt' : ''}</p>` : f ? `<p class="mute klein" style="margin-top:-8px">Erfasst am ${esc(zeitpunkt(f.erstelltAm, { uhr: true }))}</p>` : ''}
    ${gesperrt ? `<p class="hinweis-band">Storniert am ${esc(zeitpunkt(f.stornoAm, { uhr: true }))}${f.stornoVon ? ` von ${esc(f.stornoVon)}` : ''}: ${esc(f.stornoGrund)}</p>` : ''}
    <form id="fbf">
      <div class="segment" role="radiogroup" aria-label="Art der Fahrt">${FAHRT_ARTEN.map(([k, l, i]) => `<label><input type="radio" name="art" value="${k}" ${d.art === k ? 'checked' : ''} ${dis}><span>${i} ${esc(l)}</span></label>`).join('')}</div>
      <div class="reihe">
        <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(d.datum)}" required ${dis}></label>
        <label class="feld"><span>Abfahrt</span><input name="abfahrt" type="time" value="${esc(d.abfahrt || '')}" ${dis}></label>
        <label class="feld"><span>Ankunft</span><input name="ankunft" type="time" value="${esc(d.ankunft || '')}" ${dis}></label>
      </div>
      <div class="reihe">
        <label class="feld"><span>km-Stand Beginn</span><input name="kmStart" inputmode="numeric" value="${esc(d.kmStart ?? '')}" required ${dis}></label>
        <label class="feld"><span>km-Stand Ende</span><input name="kmEnde" inputmode="numeric" value="${esc(d.kmEnde ?? '')}" ${dis}></label>
        <label class="feld"><span>oder gefahren</span><input name="strecke" inputmode="numeric" placeholder="km" value="${esc(neu && d.strecke ? d.strecke : '')}" ${dis}></label>
      </div>
      <div data-nur="geschaeftlich">
        <label class="feld"><span>Projekt (optional)</span><select name="projektId" ${dis}>${auswahl.html}</select></label>
        <label class="feld"><span>Start</span><input name="start" value="${esc(d.start || '')}" placeholder="z. B. Betrieb, Musterstr. 1, Essen" ${dis}></label>
        <label class="feld"><span>Ziel (Ort, Adresse)</span><input name="ziel" value="${esc(d.ziel || '')}" placeholder="z. B. Ruhrallee 1, 45138 Essen" ${dis}></label>
        <label class="feld"><span>Zweck</span><input name="zweck" value="${esc(d.zweck || '')}" placeholder="z. B. Wallbox montieren, Material holen" ${dis}></label>
        <label class="feld"><span>Geschäftspartner</span><input name="partner" value="${esc(d.partner || '')}" placeholder="Kunde, Lieferant, Behörde" ${dis}></label>
        <label class="feld"><span>Umweg / Route (nur wenn nicht direkt)</span><input name="umweg" value="${esc(d.umweg || '')}" ${dis}></label>
      </div>
      <label class="feld"><span>Fahrer</span><select name="fahrerId" ${dis}><option value="">–</option>${ma.filter((m) => !m.ausgeschieden || m.id === d.fahrerId).map((m) => `<option value="${esc(m.id)}" ${m.id === d.fahrerId ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}${d.fahrerId && !ma.some((m) => m.id === d.fahrerId) ? `<option value="${esc(d.fahrerId)}" selected>${esc(d.fahrerName || 'Fahrer')}</option>` : ''}</select></label>
      ${!neu && !gesperrt ? '<label class="feld"><span>Grund der Änderung (wird protokolliert)</span><input name="grund" placeholder="z. B. Tippfehler km-Stand"></label>' : ''}
      ${gesperrt ? '' : `<button class="btn block" type="submit">${neu ? 'Fahrt speichern' : 'Änderung speichern'}</button>`}
      ${!neu && !gesperrt ? `<button type="button" class="btn gefahr block" id="fb-storno" style="margin-top:10px">Fahrt stornieren</button>
      <div id="fb-sb" hidden style="margin-top:10px"><label class="feld"><span>Grund fürs Stornieren (wird protokolliert)</span><input name="stornoGrund" placeholder="z. B. doppelt erfasst"></label>
        <button type="button" class="btn gefahr block" id="fb-storno-ok">Jetzt stornieren</button></div>` : ''}
      ${!neu && f.quelle === 'mitarbeiter' && !f.uebernommenAm && !gesperrt ? '<button type="button" class="btn sekundaer block" id="fb-ok" style="margin-top:10px">✓ Fahrt bestätigen</button>' : ''}
    </form>
    ${(f?.aenderungen || []).length ? `<div class="label" style="margin-top:14px"><span>Änderungsprotokoll</span><span>${f.aenderungen.length}</span></div><div class="karte">${f.aenderungen.map((a) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(zeitpunkt(a.am, { uhr: true }))} Uhr${a.von ? ` · ${esc(a.von)}` : ''}</span>
      <span class="zeile-sub">${esc(Object.entries(a.vorher).map(([k, v]) => `${FELD_NAME[k] || k} vorher: ${k === 'art' ? FAHRT_ART_NAME[v] || v : k === 'projektId' ? (v ? (auswahl.projekte.find((p) => p.id === v) ? anzeigeTitel(auswahl.projekte.find((p) => p.id === v)) : v) : '–') : v === '' ? '–' : v}`).join(' · '))}${a.grund ? ` — ${esc(a.grund)}` : ''}</span></span></div>`).join('')}</div>` : ''}`);
  const form = s.querySelector('#fbf');
  const zeigeArt = () => { const art = form.querySelector('[name="art"]:checked')?.value; form.querySelector('[data-nur]').hidden = art !== 'geschaeftlich'; };
  form.querySelectorAll('[name="art"]').forEach((r) => r.addEventListener('change', zeigeArt));
  zeigeArt();
  form.projektId.addEventListener('change', () => {
    const p = auswahl.projekte.find((x) => x.id === form.projektId.value);
    if (!p) return;
    const k = auswahl.kunden.find((x) => x.id === p.kundeId);
    if (!form.ziel.value) form.ziel.value = p.ort || [k?.strasse, [k?.plz, k?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    if (!form.partner.value && k) form.partner.value = kundenName(k);
    if (!form.zweck.value) form.zweck.value = `Baustelle: ${anzeigeTitel(p)}`;
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const e = formularDaten(form);
      const sel = form.fahrerId;
      e.fahrerName = sel.value ? sel.options[sel.selectedIndex].text : '';
      if (e.art !== 'geschaeftlich') Object.assign(e, { projektId: '', zweck: '', partner: '', umweg: '' });
      let gespeichert;
      if (neu) {
        gespeichert = fahrt({ ...e, fahrzeugId: fz.id, fahrzeugName: fz.name }, { id: uid(), uid: nutzer?.uid || '' });
      } else {
        const r = aendereFahrt(f, e, { von: meinName(), grund: e.grund });
        if (!r.geaendert) { schliesseSheet(); return; }
        gespeichert = r.fahrt;
      }
      await store.put('fahrten', gespeichert);
      await fahrzeugKmNachziehen(fz, [...fahrten.filter((x) => x.id !== gespeichert.id), gespeichert]).catch(() => {});
      schliesseSheet();
      toast(neu ? `Fahrt gespeichert · ${gespeichert.km.toLocaleString('de-DE')} km` : 'Änderung gespeichert und protokolliert', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#fb-storno')?.addEventListener('click', () => {
    s.querySelector('#fb-storno').hidden = true;
    s.querySelector('#fb-sb').hidden = false;
    form.stornoGrund.focus();
  });
  s.querySelector('#fb-storno-ok')?.addEventListener('click', async () => {
    try {
      await store.put('fahrten', storniereFahrt(f, { grund: form.stornoGrund.value, von: meinName() }));
      schliesseSheet();
      toast('Fahrt storniert', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#fb-ok')?.addEventListener('click', async () => {
    await store.put('fahrten', { ...f, uebernommenAm: new Date().toISOString(), uebernommenVon: meinName() });
    schliesseSheet();
    route({ scroll: window.scrollY });
  });
}

/** Geschäftliche Fahrten eines Tages aus Projektterminen, Plantafel und Zeiten übernehmen. */
async function fahrtVorschlagSheet({ fz, fahrten, datum = heuteIso() }) {
  const [projekte, kunden, zeiten, termine] = await Promise.all([
    store.list('projekte'), store.list('kunden'),
    tafel.eigen ? store.list('zeiten').catch(() => []) : Promise.resolve([]),
    tafel.termine().catch(() => []),
  ]);
  const vorschlaege = fahrtVorschlaege({ datum, projekte, kunden, zeiten, termine, fahrten, fahrerId: fz.fahrerId || '', fahrzeugId: fz.id });
  const betriebOrt = [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'Betrieb';
  const s = sheet(`
    <h3>Fahrten aus Terminen & Zeiten</h3>
    <p class="mute klein" style="margin-top:-8px">${esc(fz.name)}${fz.fahrerName ? ` · Fahrer ${esc(fz.fahrerName)}` : ''}. Termine des Tages und gestempelte Baustellen, die noch keine Fahrt haben. Gefahrene km eintragen – die km-Stände rechnet die App fortlaufend.</p>
    <form id="fvf">
      <div class="reihe"><label class="feld"><span>Tag</span><input name="datum" type="date" value="${esc(datum)}"></label>
        <label class="feld"><span>km-Stand bei Abfahrt</span><input name="kmStart" inputmode="numeric" value="${esc(naechsterKmStand(fahrten, fz))}" required></label></div>
      ${vorschlaege.length ? `<div class="karte">${vorschlaege.map((v, i) => `<div class="zeile fv-zeile"><label class="check" style="flex:1"><input type="checkbox" name="v${i}" checked>
        <span><b>${esc(v.uhrzeit ? `${v.uhrzeit} · ` : '')}${esc(v.ziel || '(ohne Adresse)')}</b><br><span class="mute klein">${esc([v.zweck, v.partner].filter(Boolean).join(' · '))}</span></span></label>
        <input name="km${i}" inputmode="numeric" placeholder="km" aria-label="gefahrene km" style="width:72px"></div>`).join('')}
        <div class="zeile fv-zeile"><label class="check" style="flex:1"><input type="checkbox" name="zurueck" checked><span><b>Rückfahrt zum Betrieb</b><br><span class="mute klein">${esc(betriebOrt)}</span></span></label><input name="kmZurueck" inputmode="numeric" placeholder="km" aria-label="gefahrene km zurück" style="width:72px"></div></div>
        <button class="btn block" type="submit" style="margin-top:12px">Fahrten übernehmen</button>`
      : '<p class="mute">Für diesen Tag gibt es keine Termine oder gestempelten Baustellen ohne Fahrt.</p>'}
    </form>`);
  const form = s.querySelector('#fvf');
  form.datum.addEventListener('change', () => { schliesseSheet(); fahrtVorschlagSheet({ fz, fahrten, datum: form.datum.value || heuteIso() }); });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      let km = kmZahl(form.kmStart.value);
      if (!Number.isFinite(km)) throw new Error('Bitte den km-Stand bei Abfahrt angeben.');
      let start = betriebOrt;
      const neue = [];
      vorschlaege.forEach((v, i) => {
        if (!form[`v${i}`].checked) return;
        const strecke = kmZahl(form[`km${i}`].value);
        if (!Number.isFinite(strecke) || strecke <= 0) throw new Error(`Bitte die gefahrenen km für „${v.ziel || v.zweck}“ angeben.`);
        neue.push(fahrt({ fahrzeugId: fz.id, fahrzeugName: fz.name, datum, abfahrt: v.uhrzeit, art: 'geschaeftlich', kmStart: km, strecke, start, ziel: v.ziel || v.zweck, zweck: v.zweck, partner: v.partner, projektId: v.projektId, fahrerId: fz.fahrerId || '', fahrerName: fz.fahrerName || '' }, { id: uid(), uid: nutzer?.uid || '' }));
        km += strecke;
        start = v.ziel || start;
      });
      if (form.zurueck?.checked && neue.length) {
        const strecke = kmZahl(form.kmZurueck.value);
        if (!Number.isFinite(strecke) || strecke <= 0) throw new Error('Bitte die km für die Rückfahrt angeben (oder Haken entfernen).');
        neue.push(fahrt({ fahrzeugId: fz.id, fahrzeugName: fz.name, datum, art: 'geschaeftlich', kmStart: km, strecke, start, ziel: betriebOrt, zweck: 'Rückfahrt zum Betrieb', partner: betrieb.firmenname || '', fahrerId: fz.fahrerId || '', fahrerName: fz.fahrerName || '' }, { id: uid(), uid: nutzer?.uid || '' }));
      }
      if (!neue.length) throw new Error('Bitte mindestens eine Fahrt auswählen.');
      for (const n of neue) await store.put('fahrten', n);
      await fahrzeugKmNachziehen(fz, [...fahrten, ...neue]).catch(() => {});
      schliesseSheet();
      toast(`${neue.length} ${neue.length === 1 ? 'Fahrt' : 'Fahrten'} übernommen`, 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

// ---------------------------------------------------------------------------
// Lager, Werkzeug & Fahrzeuge
// ---------------------------------------------------------------------------
let inventarTab = 'lager';
let inventarSuchText = '';
const INV_NAME = Object.fromEntries(INVENTAR_ARTEN.map(([k, l]) => [k, l]));
const INV_ICON = Object.fromEntries(INVENTAR_ARTEN.map(([k, , i]) => [k, i]));
const mengeText = (n) => String(Math.round((Number(n) || 0) * 1000) / 1000).replace('.', ',');
const VERLAUF_NAME = { zugang: 'Zugang', entnahme: 'Entnahme', inventur: 'Inventur', ausgabe: 'Ausgegeben an', zurueck: 'Zurück ins Lager', pruefung: 'Prüfung erledigt', hu: 'HU erledigt', inspektion: 'Inspektion erledigt' };

function inventarZeileSub(x, heute) {
  if (x.art === 'lager') {
    const niedrig = x.mindestbestand !== '' && x.mindestbestand != null && Number(x.bestand) <= Number(x.mindestbestand);
    return { sub: [x.artikelnummer, x.lagerort, x.ek !== '' && x.ek != null ? `EK ${formatEuro(x.ek)}/${x.einheit}` : ''].filter(Boolean).join(' · '), rechts: `<span class="betrag">${esc(mengeText(x.bestand))} ${esc(x.einheit)}</span>${niedrig ? '<span class="marke rot">nachbestellen</span>' : ''}` };
  }
  if (x.art === 'werkzeug') {
    const s = x.standort || { typ: 'lager', name: 'Lager' };
    const faellig = x.naechstePruefung && x.naechstePruefung <= plusTageIso(heute, 30);
    return { sub: [x.inventarnummer, s.typ === 'lager' ? 'im Lager' : `bei ${s.name}${s.seit ? ` seit ${formatDatum(s.seit)}` : ''}`, x.naechstePruefung ? `Prüfung ${formatDatum(x.naechstePruefung)}` : ''].filter(Boolean).join(' · '), rechts: faellig ? `<span class="marke ${x.naechstePruefung < heute ? 'rot' : 'grau'}">Prüfung</span>` : (s.typ !== 'lager' ? '<span class="marke grau">ausgegeben</span>' : '') };
  }
  const bald = (d) => d && d <= plusTageIso(heute, 30);
  return { sub: [x.modell, x.fahrerName ? `Fahrer: ${x.fahrerName}` : '', x.km !== '' && x.km != null ? `${Number(x.km).toLocaleString('de-DE')} km` : '', x.hu ? `HU ${formatDatum(x.hu).slice(3)}` : ''].filter(Boolean).join(' · '), rechts: `${bald(x.hu) ? `<span class="marke ${x.hu < heute ? 'rot' : 'grau'}">HU</span>` : ''}${bald(x.inspektion) ? `<span class="marke ${x.inspektion < heute ? 'rot' : 'grau'}">Inspektion</span>` : ''}` };
}

async function renderInventar() {
  const heute = heuteIso();
  const alle = (await store.list('inventar')).filter((x) => !x._geloescht);
  const u = inventarUebersicht(alle);
  const faellig = inventarFaellig(alle, heute);
  const ausgemustert = alle.filter((x) => x.art === inventarTab && x.ausgemustert);
  const liste = alle.filter((x) => x.art === inventarTab && !x.ausgemustert).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const anzahl = { lager: u.lager, werkzeug: u.werkzeug, fahrzeug: u.fahrzeuge };
  const neuName = inventarTab === 'lager' ? 'Neuer Artikel' : inventarTab === 'werkzeug' ? 'Neues Gerät' : 'Neues Fahrzeug';
  view.innerHTML = `${kopf({ zurueck: '#/profil', rechts: `<button type="button" class="rund primaer" id="inv-neu" aria-label="${neuName}" title="${neuName}">＋</button>` })}
    <h1 class="h1">Lager, Werkzeug & Fahrzeuge</h1>
    <p class="mute">Was im Lager liegt, wer welches Gerät hat und wann Prüfung, HU oder Inspektion fällig sind. Entnahmen für ein Projekt zählen in dessen Nachkalkulation.</p>
    <div class="kacheln">
      <div class="kachel"><span class="kachel-titel">Lagerwert</span><b>${esc(formatEuro(u.lagerwert))}</b><span class="kachel-sub">${u.lager} Artikel · EK netto</span></div>
      <div class="kachel"><span class="kachel-titel">Werkzeug & Geräte</span><b>${u.werkzeug}</b><span class="kachel-sub">${u.ausgegeben} ausgegeben</span></div>
      <div class="kachel ${faellig.some((f) => f.ueberfaellig) ? 'warn' : ''}"><span class="kachel-titel">Fällig</span><b>${faellig.length}</b><span class="kachel-sub">Nachbestellen, Prüfung, HU</span></div>
    </div>
    ${faellig.length ? `<div class="label"><span>Braucht dich</span><span>${faellig.length}</span></div><div class="karte" style="margin-bottom:16px">${faellig.slice(0, 10).map((f) => `
      <button type="button" class="zeile" data-inv="${esc(f.eintrag.id)}"><span class="aufgabe-icon" aria-hidden="true">${INV_ICON[f.eintrag.art]}</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(f.titel)}</span><span class="zeile-sub">${f.art === 'nachbestellen' ? `Bestand ${esc(mengeText(f.eintrag.bestand))} ${esc(f.eintrag.einheit)} · Mindestbestand ${esc(mengeText(f.eintrag.mindestbestand))}` : `${f.ueberfaellig ? 'überfällig seit' : 'am'} ${esc(formatDatum(f.datum))}`}</span></span>
        ${f.ueberfaellig ? '<span class="marke rot">überfällig</span>' : ''}</button>`).join('')}</div>` : ''}
    <div class="segment inv-tabs" role="radiogroup" aria-label="Bereich">
      ${INVENTAR_ARTEN.map(([k, l, i]) => `<label><input type="radio" name="inv-tab" value="${k}" ${inventarTab === k ? 'checked' : ''}><span>${i} ${esc(k === 'werkzeug' ? 'Werkzeug' : l)}${anzahl[k] ? ` <small class="mute">${anzahl[k]}</small>` : ''}</span></label>`).join('')}
    </div>
    <label class="suche" style="margin-bottom:12px"><span aria-hidden="true">🔍</span><input id="inv-suche" type="search" placeholder="Suchen: Name, Nummer, Ort, Person …" value="${esc(inventarSuchText)}" autocomplete="off" aria-label="Inventar durchsuchen"></label>
    <div id="inv-liste">${liste.length ? `<div class="karte">${liste.map((x) => {
      const z = inventarZeileSub(x, heute);
      return `<button type="button" class="zeile" data-inv="${esc(x.id)}" data-inv-zeile><span class="aufgabe-icon" aria-hidden="true">${INV_ICON[x.art]}</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(x.name)}</span><span class="zeile-sub">${esc(z.sub)}</span></span>${z.rechts}</button>`;
    }).join('')}</div>` : `<div class="leer"><div class="leer-icon">${INV_ICON[inventarTab]}</div><p>${inventarTab === 'lager' ? 'Noch keine Lagerartikel. Lege an, was du auf Lager oder im Wagen hast – mit Mindestbestand erinnert die App ans Nachbestellen.' : inventarTab === 'werkzeug' ? 'Noch kein Werkzeug. Erfasse Messgeräte, Maschinen und Leitern – mit Prüfintervall (z. B. DGUV V3) erinnert die App an die Prüfung.' : 'Noch keine Fahrzeuge. Mit HU- und Inspektionstermin erinnert die App rechtzeitig.'}</p></div>`}</div>
    ${inventarTab === 'lager' ? `<div class="reihe" style="margin-top:14px">
      ${u.lager ? '<button type="button" class="btn sekundaer block" id="inv-entnahme" style="margin:0">➖ Entnahme buchen</button><button type="button" class="btn sekundaer block" id="inv-zugang" style="margin:0">➕ Wareneingang</button>' : ''}
    </div>${u.lager ? '<button type="button" class="btn sekundaer block" id="inv-csv" style="margin-top:8px">⬇ Lagerliste als CSV (Inventur)</button>' : ''}` : ''}
    ${ausgemustert.length ? `<details style="margin-top:16px"><summary class="label" style="cursor:pointer"><span>Ausgemustert</span><span>${ausgemustert.length}</span></summary><div class="karte">${ausgemustert.map((x) => `<button type="button" class="zeile" data-inv="${esc(x.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(x.name)}</span></span></button>`).join('')}</div></details>` : ''}`;
  view.querySelectorAll('[name="inv-tab"]').forEach((r) => r.addEventListener('change', () => { inventarTab = r.value; route(); }));
  const suche = view.querySelector('#inv-suche');
  const filtere = () => {
    const treffer = new Set(inventarSuche(liste, inventarSuchText).map((x) => x.id));
    view.querySelectorAll('[data-inv-zeile]').forEach((z) => { z.style.display = treffer.has(z.dataset.inv) ? '' : 'none'; });
  };
  suche.addEventListener('input', () => { inventarSuchText = suche.value; filtere(); });
  filtere();
  view.querySelector('#inv-neu').addEventListener('click', () => inventarSheet(null, inventarTab));
  view.querySelectorAll('[data-inv]').forEach((b) => b.addEventListener('click', () => {
    const x = alle.find((y) => y.id === b.dataset.inv);
    if (x) inventarDetail(x);
  }));
  const lager = alle.filter((x) => x.art === 'lager' && !x.ausgemustert);
  view.querySelector('#inv-entnahme')?.addEventListener('click', () => lagerBuchungSheet(null, 'entnahme', { lager }));
  view.querySelector('#inv-zugang')?.addEventListener('click', () => lagerBuchungSheet(null, 'zugang', { lager }));
  view.querySelector('#inv-csv')?.addEventListener('click', async () => {
    try { await plattform.speichere(new Blob([lagerCsv(alle)], { type: 'text/csv;charset=utf-8' }), `Lagerliste_${heute}.csv`); } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
  });
}

/** Neu anlegen oder Stammdaten bearbeiten. */
function inventarSheet(x, art) {
  const a = x?.art || art;
  const d = x || {};
  const f = (name, label, attrs = '', wert = d[name]) => `<label class="feld"><span>${label}</span><input name="${name}" value="${esc(wert ?? '')}" ${attrs}></label>`;
  const felder = a === 'lager' ? `
      ${f('name', 'Bezeichnung', 'required placeholder="z. B. NYM-J 3x1,5"')}
      <div class="reihe">${f('artikelnummer', 'Artikelnummer (optional)')}
        <label class="feld"><span>Einheit</span><select name="einheit">${[...new Set([...LAGER_EINHEITEN, d.einheit].filter(Boolean))].map((e) => `<option ${e === (d.einheit || 'Stk.') ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></label></div>
      <div class="reihe">${x ? '' : f('bestand', 'Anfangsbestand', 'inputmode="decimal" placeholder="0"')}${f('mindestbestand', 'Mindestbestand', 'inputmode="decimal" placeholder="optional"', d.mindestbestand === '' ? '' : (d.mindestbestand != null ? mengeText(d.mindestbestand) : ''))}</div>
      <div class="reihe">${f('ek', 'EK netto je Einheit (€)', 'inputmode="decimal" placeholder="optional"', d.ek === '' || d.ek == null ? '' : String(d.ek).replace('.', ','))}${f('lagerort', 'Lagerort', 'placeholder="z. B. Regal 3, Wagen 1"')}</div>
      ${f('lieferant', 'Lieferant (optional)')}`
    : a === 'werkzeug' ? `
      ${f('name', 'Bezeichnung', 'required placeholder="z. B. Installationstester, Bohrhammer"')}
      <div class="reihe">${f('inventarnummer', 'Inventarnummer')}${f('seriennummer', 'Seriennummer')}</div>
      <div class="reihe">${f('hersteller', 'Hersteller / Modell')}${f('kaufdatum', 'Kaufdatum', 'type="date"')}</div>
      <div class="reihe">${f('kaufpreis', 'Kaufpreis netto (€)', 'inputmode="decimal"', d.kaufpreis === '' || d.kaufpreis == null ? '' : String(d.kaufpreis).replace('.', ','))}${f('pruefIntervall', 'Prüfintervall (Monate)', 'inputmode="numeric" placeholder="z. B. 12"')}</div>
      <div class="reihe">${f('letztePruefung', 'Letzte Prüfung', 'type="date"')}${f('naechstePruefung', 'Nächste Prüfung', 'type="date"')}</div>
      <p class="mute klein" style="margin-top:-6px">Nächste Prüfung leer lassen: sie wird aus letzter Prüfung + Intervall berechnet.</p>`
    : `
      ${f('name', 'Kennzeichen / Name', 'required placeholder="z. B. E-NV 123"')}
      <div class="reihe">${f('modell', 'Modell', 'placeholder="z. B. VW Caddy"')}<label class="feld"><span>Fahrer</span><select name="fahrerId"><option value="">–</option></select></label></div>
      <div class="reihe">${f('km', 'Kilometerstand', 'inputmode="numeric"')}${f('versicherung', 'Versicherung / Vertrag')}</div>
      <div class="reihe">${f('hu', 'Nächste HU', 'type="date"')}${f('inspektion', 'Nächste Inspektion', 'type="date"')}</div>
      ${f('inspektionKm', 'Inspektion spätestens bei km (optional)', 'inputmode="numeric"')}`;
  const s = sheet(`
    <h3>${x ? `${esc(x.name)} bearbeiten` : `Neu: ${esc(INV_NAME[a])}`}</h3>
    <form id="invf">
      ${felder}
      <label class="feld"><span>Notiz</span><textarea name="notiz" rows="2">${esc(d.notiz || '')}</textarea></label>
      <button class="btn block" type="submit">Speichern</button>
      ${x ? `<button type="button" class="btn sekundaer block" id="inv-aus" style="margin-top:10px">${x.ausgemustert ? 'Wieder aktiv' : 'Ausmustern'}</button>
      <button type="button" class="btn gefahr block" id="inv-del" style="margin-top:10px">Löschen</button>` : ''}
    </form>`);
  if (a === 'fahrzeug') {
    tafel.mitarbeiter().then((ma) => {
      const sel = s.querySelector('[name="fahrerId"]');
      if (!sel) return;
      const liste = ma.filter((m) => !m.ausgeschieden);
      sel.innerHTML = `<option value="">–</option>${liste.map((m) => `<option value="${esc(m.id)}" ${m.id === d.fahrerId ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}${d.fahrerId && !liste.some((m) => m.id === d.fahrerId) ? `<option value="${esc(d.fahrerId)}" selected>${esc(d.fahrerName || 'bisheriger Fahrer')}</option>` : ''}`;
    }).catch(() => {});
  }
  s.querySelector('#invf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const e = formularDaten(ev.target);
      if (a === 'fahrzeug') { const sel = ev.target.fahrerId; e.fahrerName = sel.value ? sel.options[sel.selectedIndex].text : ''; }
      const eintrag = inventarAusEingabe({ ...e, art: a, id: x?.id || uid(), datum: heuteIso() }, x || {});
      await store.put('inventar', eintrag);
      schliesseSheet();
      toast('Gespeichert', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#inv-aus')?.addEventListener('click', async () => {
    await store.put('inventar', { ...x, ausgemustert: !x.ausgemustert });
    schliesseSheet();
    route({ scroll: window.scrollY });
  });
  s.querySelector('#inv-del')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`„${x.name}“ endgültig löschen? Der Verlauf geht verloren. Ausmustern behält ihn.`, { ja: 'Löschen' }))) return;
    await store.remove('inventar', x.id);
    schliesseSheet();
    route({ scroll: window.scrollY });
  });
}

function verlaufHtml(x) {
  const v = (x.verlauf || []).slice(0, 30);
  if (!v.length) return '';
  return `<div class="label" style="margin-top:14px"><span>Verlauf</span><span>${(x.verlauf || []).length}</span></div><div class="karte">${v.map((b) => {
    const was = b.art === 'ausgabe' ? `${VERLAUF_NAME.ausgabe} ${b.an}` : VERLAUF_NAME[b.art] || b.art;
    const menge = x.art === 'lager' && b.menge !== undefined ? `${b.art === 'entnahme' ? '−' : b.menge > 0 ? '+' : ''}${mengeText(b.art === 'entnahme' ? b.menge : b.menge)} ${x.einheit}` : '';
    return `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(was)}${b.projektName ? ` · ${esc(b.projektName)}` : ''}</span>
      <span class="zeile-sub">${esc([b.datum ? formatDatum(b.datum) : '', b.km ? `${Number(b.km).toLocaleString('de-DE')} km` : '', b.wer, b.notiz].filter(Boolean).join(' · '))}</span></span>${menge ? `<span class="betrag">${esc(menge)}</span>` : ''}</div>`;
  }).join('')}</div>`;
}

/** Detailansicht mit den Aktionen je Art. */
function inventarDetail(x) {
  const heute = heuteIso();
  const info = (l, w) => (w === '' || w == null ? '' : `<div class="zeile"><span class="zeile-main"><span class="zeile-sub">${esc(l)}</span><span class="zeile-titel">${esc(w)}</span></span></div>`);
  let infos = '';
  let aktionen = '';
  if (x.art === 'lager') {
    infos = [info('Bestand', `${mengeText(x.bestand)} ${x.einheit}`), info('Mindestbestand', x.mindestbestand === '' ? '' : `${mengeText(x.mindestbestand)} ${x.einheit}`), info('Artikelnummer', x.artikelnummer), info('Lagerort', x.lagerort),
      info('EK netto', x.ek === '' || x.ek == null ? '' : `${formatEuro(x.ek)} je ${x.einheit} · Wert ${formatEuro((Number(x.bestand) || 0) * x.ek)}`), info('Lieferant', x.lieferant)].join('');
    aktionen = `<div class="reihe"><button type="button" class="btn block" data-akt="entnahme" style="margin:0">➖ Entnahme</button><button type="button" class="btn sekundaer block" data-akt="zugang" style="margin:0">➕ Zugang</button></div>
      <button type="button" class="btn sekundaer block" data-akt="inventur" style="margin-top:8px">🔢 Inventur: Bestand gezählt</button>`;
  } else if (x.art === 'werkzeug') {
    const s = x.standort || { typ: 'lager', name: 'Lager' };
    infos = [info('Wo', s.typ === 'lager' ? 'im Lager' : `bei ${s.name}${s.seit ? ` seit ${formatDatum(s.seit)}` : ''}`), info('Inventarnummer', x.inventarnummer), info('Seriennummer', x.seriennummer), info('Hersteller / Modell', x.hersteller),
      info('Kauf', [x.kaufdatum ? formatDatum(x.kaufdatum) : '', x.kaufpreis !== '' && x.kaufpreis != null ? formatEuro(x.kaufpreis) : ''].filter(Boolean).join(' · ')),
      info('Prüfung', [x.letztePruefung ? `zuletzt ${formatDatum(x.letztePruefung)}` : '', x.naechstePruefung ? `nächste ${formatDatum(x.naechstePruefung)}${x.naechstePruefung < heute ? ' (überfällig)' : ''}` : '', x.pruefIntervall ? `alle ${x.pruefIntervall} Monate` : ''].filter(Boolean).join(' · '))].join('');
    aktionen = `${s.typ === 'lager' ? '<button type="button" class="btn block" data-akt="ausgeben">👷 Ausgeben an …</button>' : '<button type="button" class="btn block" data-akt="zurueck">↩ Zurück ins Lager</button><button type="button" class="btn sekundaer block" data-akt="ausgeben" style="margin-top:8px">👷 Weitergeben an …</button>'}
      <button type="button" class="btn sekundaer block" data-akt="pruefung" style="margin-top:8px">✅ Prüfung erledigt</button>`;
  } else {
    infos = [info('Modell', x.modell), info('Fahrer', x.fahrerName), info('Kilometerstand', x.km === '' || x.km == null ? '' : `${Number(x.km).toLocaleString('de-DE')} km`),
      info('Nächste HU', x.hu ? `${formatDatum(x.hu)}${x.hu < heute ? ' (überfällig)' : ''}` : ''), info('Nächste Inspektion', [x.inspektion ? formatDatum(x.inspektion) : '', x.inspektionKm ? `bei ${Number(x.inspektionKm).toLocaleString('de-DE')} km` : ''].filter(Boolean).join(' oder ')), info('Versicherung', x.versicherung)].join('');
    aktionen = `<a class="btn block" href="#/fahrtenbuch/${encodeURIComponent(x.id)}" data-fahrtenbuch>🚗 Fahrtenbuch</a>
      <button type="button" class="btn sekundaer block" data-akt="km" style="margin-top:8px">🔢 Kilometerstand eintragen</button>
      <div class="reihe" style="margin-top:8px"><button type="button" class="btn sekundaer block" data-akt="hu" style="margin:0">✅ HU erledigt</button><button type="button" class="btn sekundaer block" data-akt="inspektion" style="margin:0">✅ Inspektion erledigt</button></div>`;
  }
  const s = sheet(`
    <h3>${INV_ICON[x.art]} ${esc(x.name)}${x.ausgemustert ? ' <small class="mute">ausgemustert</small>' : ''}</h3>
    <div class="karte">${infos}</div>
    ${x.notiz ? `<p class="mute klein">${esc(x.notiz)}</p>` : ''}
    ${x.ausgemustert ? '' : `<div style="margin-top:12px">${aktionen}</div>`}
    <button type="button" class="btn sekundaer block" id="inv-bearb" style="margin-top:8px">✎ Stammdaten bearbeiten</button>
    ${verlaufHtml(x)}`);
  s.querySelector('[data-fahrtenbuch]')?.addEventListener('click', () => schliesseSheet());
  s.querySelector('#inv-bearb').addEventListener('click', () => { schliesseSheet(); inventarSheet(x); });
  s.querySelectorAll('[data-akt]').forEach((b) => b.addEventListener('click', async () => {
    const akt = b.dataset.akt;
    schliesseSheet();
    if (['entnahme', 'zugang', 'inventur'].includes(akt)) return lagerBuchungSheet(x, akt, {});
    if (akt === 'ausgeben') return werkzeugAusgabeSheet(x);
    if (akt === 'zurueck') return inventarSpeichern(werkzeugUmsetzen(x, { typ: 'lager' }, { datum: heuteIso(), wer: meinName() }), `${x.name} ist zurück im Lager`);
    return pruefungSheet(x, akt);
  }));
}

async function inventarSpeichern(neu, meldung) {
  try {
    await store.put('inventar', neu);
    if (meldung) toast(meldung, 'ok');
    route({ scroll: window.scrollY });
  } catch (err) { toast(err.message, 'fehler'); }
}

async function projektAuswahl(vorgabe = '') {
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
  const offen = projekte.filter((p) => !p._geloescht && !p.archiviert && p.status !== 'verloren')
    .sort((a, b) => (b.geaendertAm || '').localeCompare(a.geaendertAm || '')).slice(0, 80);
  return { projekte, kunden, html: `<option value="">– ohne Projekt –</option>${offen.map((p) => `<option value="${esc(p.id)}" ${p.id === vorgabe ? 'selected' : ''}>${esc(projektTitel(p, kunden))}</option>`).join('')}` };
}

/** Zugang, Entnahme (optional für ein Projekt) oder Inventur. artikel=null: Artikel im Formular wählen. */
async function lagerBuchungSheet(artikel, art, { lager = [], projekt = null }) {
  const titel = { zugang: 'Wareneingang buchen', entnahme: 'Entnahme buchen', inventur: 'Inventur: gezählter Bestand' }[art];
  const auswahl = art === 'entnahme' ? await projektAuswahl(projekt?.id || '') : null;
  const artikelListe = artikel ? [artikel] : lager.slice().sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const s = sheet(`
    <h3>${titel}</h3>
    ${projekt ? `<p class="mute klein" style="margin-top:-8px">Für ${esc(projektTitel(projekt, auswahl.kunden))} – mit EK zählt die Entnahme in der Nachkalkulation.</p>` : ''}
    <form id="lbf">
      ${artikel ? `<p><b>${esc(artikel.name)}</b> <span class="mute">· Bestand ${esc(mengeText(artikel.bestand))} ${esc(artikel.einheit)}</span></p>`
        : `<label class="feld"><span>Artikel</span><select name="artikelId" required><option value="">Bitte wählen</option>${artikelListe.map((a) => `<option value="${esc(a.id)}">${esc(a.name)} (${esc(mengeText(a.bestand))} ${esc(a.einheit)})</option>`).join('')}</select></label>`}
      <div class="reihe">
        <label class="feld"><span>${art === 'inventur' ? 'Gezählter Bestand' : 'Menge'}</span><input name="menge" inputmode="decimal" required ${art === 'inventur' ? `value="${esc(mengeText(artikel?.bestand))}"` : ''}></label>
        <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(heuteIso())}" required></label>
      </div>
      ${auswahl && !projekt ? `<label class="feld"><span>Für Projekt</span><select name="projektId">${auswahl.html}</select></label>` : ''}
      <label class="feld"><span>Notiz (optional)</span><input name="notiz" placeholder="${art === 'zugang' ? 'z. B. Lieferschein-Nr.' : ''}"></label>
      <button class="btn block" type="submit">Buchen</button>
    </form>`);
  s.querySelector('#lbf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    try {
      const id = artikel?.id || f.artikelId.value;
      const aktuell = await store.get('inventar', id) || artikelListe.find((a) => a.id === id);
      if (!aktuell) throw new Error('Bitte einen Artikel wählen.');
      const projektId = projekt?.id || f.projektId?.value || '';
      const p = projektId ? (projekt || auswahl.projekte.find((x) => x.id === projektId)) : null;
      const { artikel: neu, buchung } = lagerBuchung(aktuell, {
        art, menge: f.menge.value, datum: f.datum.value, notiz: f.notiz.value, wer: meinName(), id: uid(),
        projektId, projektName: p ? projektTitel(p, auswahl?.kunden || []) : '',
      });
      await store.put('inventar', neu);
      const einkauf = p ? entnahmeAlsEinkauf(neu, buchung) : null;
      if (einkauf) {
        const pa = await store.get('projekte', p.id) || p;
        await speichereProjekt({ ...pa, einkaeufe: [...(pa.einkaeufe || []), einkauf] });
      }
      schliesseSheet();
      toast(`${mengeText(Math.abs(buchung.menge))} ${neu.einheit} ${neu.name} ${art === 'zugang' ? 'eingebucht' : art === 'entnahme' ? 'entnommen' : 'gezählt'}${einkauf ? ` · ${formatEuro(einkauf.betrag)} in der Nachkalkulation` : ''}`, 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

async function werkzeugAusgabeSheet(w) {
  const [ma, auswahl] = await Promise.all([tafel.mitarbeiter().catch(() => []), projektAuswahl()]);
  const aktiv = ma.filter((m) => !m.ausgeschieden);
  const s = sheet(`
    <h3>${esc(w.name)} ausgeben</h3>
    <form id="wgf">
      <label class="feld"><span>An Mitarbeiter</span><select name="maId"><option value="">–</option>${aktiv.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select></label>
      <label class="feld"><span>oder auf die Baustelle (Projekt)</span><select name="projektId">${auswahl.html}</select></label>
      <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(heuteIso())}" required></label>
      <button class="btn block" type="submit">Ausgeben</button>
    </form>`);
  s.querySelector('#wgf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const m = aktiv.find((x) => x.id === f.maId.value);
    const p = auswahl.projekte.find((x) => x.id === f.projektId.value);
    if (!m && !p) { toast('Bitte einen Mitarbeiter oder ein Projekt wählen.', 'fehler'); return; }
    const an = m ? { typ: 'mitarbeiter', id: m.id, name: m.name } : { typ: 'projekt', id: p.id, name: projektTitel(p, auswahl.kunden) };
    try {
      const aktuell = await store.get('inventar', w.id) || w;
      schliesseSheet();
      await inventarSpeichern(werkzeugUmsetzen(aktuell, an, { datum: f.datum.value, wer: meinName() }), `${w.name} ist jetzt bei ${an.name}`);
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function pruefungSheet(x, was) {
  const titel = { pruefung: 'Prüfung erledigt', hu: 'HU erledigt', inspektion: 'Inspektion erledigt', km: 'Kilometerstand' }[was];
  const vorschlag = was === 'km' ? '' : x.art === 'werkzeug' ? (x.pruefIntervall ? `alle ${x.pruefIntervall} Monate` : 'kein Intervall hinterlegt') : was === 'hu' ? 'Vorgabe: in 24 Monaten' : 'Vorgabe: in 12 Monaten';
  const s = sheet(`
    <h3>${esc(x.name)}: ${titel}</h3>
    <form id="pef">
      ${was === 'km' ? '' : `<div class="reihe">
        <label class="feld"><span>Erledigt am</span><input name="datum" type="date" value="${esc(heuteIso())}" required></label>
        <label class="feld"><span>Nächste fällig</span><input name="naechste" type="date"></label>
      </div><p class="mute klein" style="margin-top:-6px">Nächste leer lassen: ${esc(vorschlag)}.</p>`}
      ${x.art === 'fahrzeug' ? `<label class="feld"><span>Kilometerstand</span><input name="km" inputmode="numeric" value="${esc(x.km ?? '')}" ${was === 'km' ? 'required' : ''}></label>` : ''}
      ${was === 'km' ? '' : '<label class="feld"><span>Notiz (optional)</span><input name="notiz" placeholder="z. B. Prüfprotokoll-Nr., Werkstatt"></label>'}
      <button class="btn block" type="submit">Speichern</button>
    </form>`);
  s.querySelector('#pef').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    try {
      const aktuell = await store.get('inventar', x.id) || x;
      let neu;
      if (was === 'km') neu = inventarAusEingabe({ ...aktuell, km: f.km.value }, aktuell);
      else neu = pruefungErledigt(aktuell, { datum: f.datum.value, was, naechste: f.naechste.value, km: f.km?.value || '', notiz: f.notiz.value });
      schliesseSheet();
      await inventarSpeichern(neu, was === 'km' ? 'Kilometerstand gespeichert' : `${titel} – gespeichert`);
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

// ---------------------------------------------------------------------------
// IDS-Connect: Warenkorb mit dem Shop des Großhändlers austauschen
// ---------------------------------------------------------------------------
const IDS_PW_KEY = 'kk-ids-pw:';
const IDS_SITZUNG_KEY = 'kk-ids-sitzungen';
const IDS_FENSTER = 'berger-ki-shop';

/** Passwort nur auf diesem Gerät (lesen bzw. mit wert setzen). */
function idsPasswort(lieferantId, wert) {
  const k = IDS_PW_KEY + lieferantId;
  if (wert === undefined) return localStorage.getItem(k) || '';
  if (wert) localStorage.setItem(k, wert); else localStorage.removeItem(k);
  return wert;
}

function idsSitzungen() {
  try {
    const alle = JSON.parse(localStorage.getItem(IDS_SITZUNG_KEY) || '{}');
    const grenze = Date.now() - 2 * 86400000;
    return Object.fromEntries(Object.entries(alle).filter(([, v]) => v.zeit > grenze));
  } catch { return {}; }
}

function idsSitzungMerken(sitzung, info) {
  const alle = Object.entries({ ...idsSitzungen(), [sitzung]: { ...info, zeit: Date.now() } }).sort((a, b) => b[1].zeit - a[1].zeit).slice(0, 10);
  localStorage.setItem(IDS_SITZUNG_KEY, JSON.stringify(Object.fromEntries(alle)));
}

function idsSitzungErledigt(sitzung) {
  const alle = idsSitzungen();
  if (!alle[sitzung]) return false;
  delete alle[sitzung];
  localStorage.setItem(IDS_SITZUNG_KEY, JSON.stringify(alle));
  return true;
}

function lieferantOhneKatalog() {
  const s = sheet(`<h3>Großhändler ohne Katalog</h3>
    <p class="mute" style="margin-top:-8px">Für den Einkauf über den Webshop per IDS-Connect. Einen Datanorm-Katalog kannst du später trotzdem einlesen.</p>
    <form id="lok"><label class="feld"><span>Name des Großhändlers</span><input name="name" required placeholder="z. B. Elektro-Großhandel Muster"></label>
    <button class="btn block" type="submit">Weiter</button></form>`);
  s.querySelector('#lok').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const l = lieferantDatensatz({ id: uid(), name: e.target.name.value, anzahl: 0, pakete: 0 });
      await store.put('lieferanten', l);
      katalogNeu();
      schliesseSheet();
      await route();
      lieferantSheet(l);
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

/**
 * Shop öffnen (WKE: Warenkorb holen, WKS: Warenkorb senden). Das Fenster wird
 * sofort geöffnet (sonst blockt der Browser es), dann das Formular hineingeschickt.
 */
async function idsOeffnen(l, aktion, { projektId = '', warenkorb = '' } = {}) {
  if (!l) return;
  const fenster = window.open('', IDS_FENSTER);
  try {
    const basis = await kiServerBasis().catch(() => '');
    if (!basis) throw new Error('Der Berger-KI-Server ist nicht eingerichtet – ohne ihn kann der Shop den Warenkorb nicht zurückschicken.');
    const sitzung = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[b & 63]).join('');
    const hookurl = idsHookUrl(basis, { sitzung, ziel: location.origin + location.pathname });
    const f = idsFormular({ lieferant: l, passwort: idsPasswort(l.id), aktion, hookurl, warenkorb });
    idsSitzungMerken(sitzung, { lieferantId: l.id, lieferant: l.name, projektId, aktion, server: new URL(basis).origin });
    const form = document.createElement('form');
    form.method = 'post';
    form.enctype = 'multipart/form-data';
    form.acceptCharset = 'utf-8';
    form.action = f.url;
    form.target = fenster ? IDS_FENSTER : '_self';
    form.hidden = true;
    for (const [name, wert] of f.felder) {
      const feld = document.createElement(name === 'warenkorb' ? 'textarea' : 'input');
      if (name !== 'warenkorb') feld.type = 'hidden';
      feld.name = name;
      feld.value = wert;
      form.appendChild(feld);
    }
    document.body.appendChild(form);
    form.submit();
    form.remove();
    if (!idsPasswort(l.id) && l.ids?.benutzer) toast('Kein Passwort auf diesem Gerät gespeichert – ggf. im Shop anmelden.');
    else if (fenster) toast(aktion === 'WKS' ? `Warenkorb an ${l.name} übergeben – im Shop prüfen und bestellen` : `Shop von ${l.name} geöffnet – Warenkorb dort zusammenstellen und an Berger KI zurückgeben`, 'ok');
  } catch (err) {
    fenster?.close();
    toast(err.message, 'fehler');
  }
}

async function idsWarenkorbSenden(l, projekt, positionen) {
  const { passend, ohneNummer, andere } = positionenFuerShop(positionen, l.id);
  try {
    const kunde = projekt.kundeId ? await store.get('kunden', projekt.kundeId).catch(() => null) : null;
    const kommission = [kundenName(kunde), projekt.ort].filter(Boolean).join(', ') || anzeigeTitel(projekt);
    const { xml, anzahl, langeNummern } = warenkorbXml({ positionen: passend, version: l.ids?.version, kommission });
    const hinweise = [
      ohneNummer.length ? `${ohneNummer.length} Position${ohneNummer.length === 1 ? ' ohne Artikelnummer bleibt' : 'en ohne Artikelnummer bleiben'} draußen` : '',
      andere.length ? `${andere.length} von einem anderen Großhändler` : '',
      langeNummern.length ? 'Artikelnummern über 15 Zeichen akzeptiert nicht jeder Shop' : '',
    ].filter(Boolean);
    if (hinweise.length) toast(`${anzahl} Artikel gehen in den Shop · ${hinweise.join(' · ')}`);
    await idsOeffnen(l, 'WKS', { projektId: projekt.id, warenkorb: xml });
  } catch (err) { toast(err.message, 'fehler'); }
}

/** Nachricht vom Rücksprung-Fenster (Shop → Server → hier). */
function idsNachricht(e) {
  const d = e.data;
  if (!d || d.typ !== 'berger-ki-ids' || typeof d.xml !== 'string' || typeof d.sitzung !== 'string') return;
  const info = idsSitzungen()[d.sitzung];
  if (!info || info.server !== e.origin) return; // nur eigene, offene Sitzungen vom eigenen Server
  try { e.source?.postMessage({ typ: 'berger-ki-ids-ok', sitzung: d.sitzung }, e.origin); } catch { /* Fenster schon zu */ }
  idsSitzungErledigt(d.sitzung);
  warenkorbEmpfangen(d.xml, info);
}

/** Rücksprung per Adresse: #/ids/<sitzung>/<warenkorb base64url>. */
async function renderIdsRueckweg() {
  const [, sitzung = '', daten = ''] = plattform.pfad().replace(/^#\/?/, '').split('/');
  const info = idsSitzungen()[sitzung] || null;
  let xml = '';
  try { xml = textAusBase64url(daten); } catch { /* kaputt */ }
  idsSitzungErledigt(sitzung);
  plattform.ersetze(info?.projektId ? `#/p/${encodeURIComponent(info.projektId)}` : '#/grosshandel', { ohneRoute: true });
  route();
  if (!xml) { toast('Der Warenkorb ist unterwegs verloren gegangen – bitte erneut holen.', 'fehler'); return; }
  setTimeout(() => warenkorbEmpfangen(xml, info || {}), 400);
}

/** Warenkorb aus dem Shop: zeigen und übernehmen (Angebot, Nachkalkulation oder Lager). */
async function warenkorbEmpfangen(xml, info = {}) {
  let wk;
  try { wk = leseWarenkorb(xml); } catch (err) { toast(`Warenkorb nicht lesbar: ${err.message}`, 'fehler'); return; }
  const [projekte, kunden, lager] = await Promise.all([store.list('projekte'), store.list('kunden'), store.list('inventar').catch(() => [])]);
  const offen = projekte.filter((p) => !p._geloescht && !p.archiviert).sort((a, b) => (b.geaendertAm || '').localeCompare(a.geaendertAm || '')).slice(0, 80);
  const vorgabeProjekt = projekte.find((p) => p.id === info.projektId);
  if (vorgabeProjekt && !offen.includes(vorgabeProjekt)) offen.unshift(vorgabeProjekt);
  const lieferantName = info.lieferant || 'Großhandel';
  const zuordnung = lagerZuordnung(wk, lager);
  const vorgabeArt = !vorgabeProjekt ? 'lager' : wk.rueckgabe === 'bestellung' || info.aktion === 'WKS' ? 'einkauf' : 'positionen';
  const s = sheet(`
    <h3>🛒 Warenkorb von ${esc(lieferantName)}</h3>
    <p class="mute" style="margin-top:-8px">${wk.positionen.length} Artikel · ${esc(formatEuro(wk.summe))} netto${wk.rueckgabe === 'bestellung' ? ' · im Shop bestellt' : ''}${wk.kommission ? ` · ${esc(wk.kommission)}` : ''}</p>
    ${wk.hinweise.map((h) => `<p class="hinweis-band klein">${esc(h)}</p>`).join('')}
    <div class="karte" style="max-height:40vh;overflow:auto">${wk.positionen.map((p, i) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(formatMenge(p.menge))} ${esc(p.einheit)} ${esc(p.kurztext || p.artikelnummer)}</span>
      <span class="zeile-sub">${esc([p.artikelnummer ? `Art.-Nr. ${p.artikelnummer}` : '', p.ek != null ? `EK ${formatEuro(p.ek)}/${p.einheit}` : 'ohne Preis', zuordnung[i].artikel ? `Lager: ${zuordnung[i].artikel.name}` : '', p.hinweis].filter(Boolean).join(' · '))}</span></span>
      <span class="betrag">${p.summe != null ? esc(formatEuro(p.summe)) : '–'}</span></div>`).join('')}</div>
    <form id="wkf" style="margin-top:12px">
      <label class="feld"><span>Übernehmen als</span><select name="art">
        <option value="positionen" ${vorgabeArt === 'positionen' ? 'selected' : ''}>Materialpositionen im Angebot (EK + ${esc(formatMenge(betrieb.materialaufschlag || 0))} % Aufschlag)</option>
        <option value="einkauf" ${vorgabeArt === 'einkauf' ? 'selected' : ''}>Einkauf in der Nachkalkulation (${esc(formatEuro(wk.summe))})</option>
        <option value="lager" ${vorgabeArt === 'lager' ? 'selected' : ''}>Wareneingang ins Lager</option>
      </select></label>
      <label class="feld" id="wkf-projekt"><span>Projekt</span><select name="projektId"><option value="">Bitte wählen</option>${offen.map((p) => `<option value="${esc(p.id)}" ${p.id === vorgabeProjekt?.id ? 'selected' : ''}>${esc(projektTitel(p, kunden))}</option>`).join('')}</select></label>
      <button class="btn block" type="submit">Übernehmen</button>
    </form>`);
  const f = s.querySelector('#wkf');
  const sichtbar = () => {
    const lagerArt = f.art.value === 'lager';
    s.querySelector('#wkf-projekt').querySelector('span').textContent = lagerArt ? 'Projekt (optional: sofort wieder entnehmen)' : 'Projekt';
  };
  f.art.addEventListener('change', sichtbar);
  sichtbar();
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = f.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const art = f.art.value;
      const p = projekte.find((x) => x.id === f.projektId.value);
      if (art !== 'lager' && !p) throw new Error('Bitte ein Projekt wählen.');
      const heute = heuteIso();
      let meldung = '';
      if (art === 'positionen') {
        const aktuell = await store.get('projekte', p.id) || p;
        const neu = positionenAusWarenkorb(wk, { aufschlag: betrieb.materialaufschlag, lieferant: lieferantName, lieferantId: info.lieferantId || '', id: uid });
        const ergebnis = aktuell.ergebnis || { betreff: anzeigeTitel(aktuell), positionen: [] };
        await speichereProjekt({ ...aktuell, ergebnis: { ...ergebnis, positionen: [...(ergebnis.positionen || []), ...neu] } });
        meldung = `${neu.length} Positionen ins Projekt übernommen${aktuell.angebot ? ' – das Angebot neu erstellen, damit sie darin stehen' : ''}`;
      } else if (art === 'einkauf') {
        const aktuell = await store.get('projekte', p.id) || p;
        const e = einkaufAusWarenkorb(wk, { id: uid(), datum: wk.datum || heute, lieferant: lieferantName });
        await speichereProjekt({ ...aktuell, einkaeufe: [...(aktuell.einkaeufe || []), e] });
        meldung = `${formatEuro(e.betrag)} als Einkauf in der Nachkalkulation`;
      } else {
        let n = 0;
        let einkauf = 0;
        for (const { position: pos, artikel } of zuordnung) {
          if (!(pos.menge > 0)) continue;
          let a = artikel ? (await store.get('inventar', artikel.id) || artikel) : null;
          if (!a) {
            a = inventarAusEingabe({ art: 'lager', id: uid(), name: pos.kurztext || pos.artikelnummer, artikelnummer: pos.artikelnummer, einheit: pos.einheit, ek: pos.ek ?? '', lieferant: lieferantName, bestand: '' }, {});
          } else if (pos.ek != null) a = { ...a, ek: pos.ek };
          let r = lagerBuchung(a, { art: 'zugang', menge: pos.menge, datum: heute, notiz: `Warenkorb ${lieferantName}`, wer: meinName(), id: uid() });
          if (p) {
            r = lagerBuchung(r.artikel, { art: 'entnahme', menge: pos.menge, datum: heute, projektId: p.id, projektName: projektTitel(p, kunden), wer: meinName(), id: uid() });
            const e = entnahmeAlsEinkauf(r.artikel, r.buchung);
            if (e) {
              const aktuell = await store.get('projekte', p.id) || p;
              await speichereProjekt({ ...aktuell, einkaeufe: [...(aktuell.einkaeufe || []), e] });
              einkauf += e.betrag;
            }
          }
          await store.put('inventar', r.artikel);
          n++;
        }
        meldung = `${n} Artikel ins Lager gebucht${p ? ` und für das Projekt entnommen (${formatEuro(einkauf)})` : ''}`;
      }
      schliesseSheet();
      toast(meldung, 'ok');
      route({ scroll: window.scrollY });
    } catch (err) {
      btn.disabled = false;
      toast(err.message, 'fehler');
    }
  });
}

// ---------------------------------------------------------------------------
// GAEB: Leistungsverzeichnis einlesen, Angebot als X84 zurückgeben
// ---------------------------------------------------------------------------
function gaebKarte(p) {
  const g = p.gaeb;
  const pr = gaebPruefen(p);
  return `<div class="karte" style="padding:12px 14px;margin:14px 0">
    <p style="margin:0"><b>📄 ${esc(phaseName(g.phase))}</b>${g.datei ? ` <span class="mute klein">· ${esc(g.datei)}</span>` : ''}</p>
    <p class="mute klein" style="margin:4px 0 10px">${pr.anzahl} LV-Positionen${pr.ohnePreis.length ? ` · <b style="color:var(--rot, #b91c1c)">${pr.ohnePreis.length} ohne Preis</b>` : ' · alle bepreist'}${pr.eigene.length ? ` · ${pr.eigene.length} eigene (nicht im X84)` : ''}</p>
    ${(g.hinweise || []).length ? `<details style="margin-bottom:10px"><summary class="klein" style="cursor:pointer">Vorbemerkungen und Hinweise (${g.hinweise.length})</summary>${g.hinweise.map((h) => `<p class="klein" style="white-space:pre-line">${h.pfad ? `<b>${esc(h.pfad)}</b> ` : ''}${esc(h.text)}</p>`).join('')}</details>` : ''}
    <button type="button" class="btn block" id="gaeb-x84">⬇ Angebot als GAEB X84 exportieren</button>
    <p class="mute klein" style="margin:6px 0 0">Tippe auf eine Position und trage den Einheitspreis ein. Die X84-Datei lädst du im Vergabeportal hoch oder schickst sie dem Planer.</p>
  </div>`;
}

function gaebPositionenHtml(pos) {
  let bereich = null;
  return `<div class="karte">${pos.map((ps, index) => {
    const b = ps.gaeb ? ps.bereich || '' : 'Zusätzliche Leistungen';
    const kopf = b !== bereich ? `<div class="label" style="padding:10px 14px 4px;margin:0">${esc(b || 'Positionen')}</div>` : '';
    bereich = b;
    const ohnePreis = ps.gaeb && !(Number(ps.einzelpreis) > 0) && ps.gaeb.art !== 'entfaellt';
    const gp = ps.ohneGb ? (ps.gaeb?.art === 'alternativ' ? 'Alternative' : ps.gaeb?.art === 'entfaellt' ? 'entfällt' : 'nur EP') : formatEuro(positionsBetrag(ps));
    return `${kopf}<button type="button" class="pos" data-i="${index}">
      <span class="pos-kopf"><span>${ps.oz ? `<b>${esc(ps.oz)}</b> ` : ''}${esc(ps.bezeichnung)}</span><span>${esc(gp)} <span class="pos-stift" aria-hidden="true">✎</span></span></span>
      <span class="pos-sub">${ps.gaeb?.mengeOffen && !(Number(ps.menge) > 0) ? 'Menge vom Bieter · ' : ''}${esc(formatMenge(ps.menge))} ${esc(ps.einheit)} × ${esc(formatEuro(ps.einzelpreis))}${ps.gaeb?.art === 'bedarf' || ps.gaeb?.art === 'bedarfMitGb' ? ' · Bedarfsposition' : ''}${ps.gaeb?.art === 'pauschal' ? ' · Pauschal' : ''}</span>
      ${ohnePreis ? '<span class="marke rot" style="align-self:flex-start">Preis fehlt</span>' : ''}${ps.gaeb?.mengeOffen && !(Number(ps.menge) > 0) ? '<span class="marke grau" style="align-self:flex-start">Menge eintragen</span>' : ''}
      ${ps.beschreibung ? `<span class="pos-sub" style="white-space:pre-line">${esc(ps.beschreibung.length > 400 ? `${ps.beschreibung.slice(0, 400)} …` : ps.beschreibung)}</span>` : ''}
    </button>`;
  }).join('')}</div>`;
}

async function gaebEinlesen(datei, { ort = '' } = {}) {
  let lv;
  try {
    lv = leseGaeb(gaebText(new Uint8Array(await datei.arrayBuffer())));
  } catch (err) { toast(err.message, 'fehler'); return; }
  const kunden = (await store.list('kunden')).filter((k) => !k._geloescht).sort((a, b) => kundenName(a).localeCompare(kundenName(b), 'de'));
  const ag = lv.auftraggeber;
  const vorhanden = ag.name ? kunden.find((k) => kundenName(k).toLowerCase() === ag.name.toLowerCase()) : null;
  const zaehl = (art) => lv.positionen.filter((x) => x.gaeb.art === art).length;
  const s = sheet(`
    <h3>📄 Leistungsverzeichnis einlesen</h3>
    <p class="mute" style="margin-top:-8px">${esc(phaseName(lv.phase))} · GAEB DA XML ${esc(lv.version)}</p>
    <div class="karte" style="padding:10px 14px;margin-bottom:12px">
      <p style="margin:0"><b>${esc(lv.projekt || datei.name)}</b>${lv.lblPrj ? `<br><span class="mute">${esc(lv.lblPrj)}</span>` : ''}</p>
      <p class="klein" style="margin:6px 0 0">${lv.positionen.length} Position${lv.positionen.length === 1 ? '' : 'en'} in ${lv.bereiche.length} Bereich${lv.bereiche.length === 1 ? '' : 'en'}${zaehl('bedarf') ? ` · ${zaehl('bedarf')} Bedarfsposition${zaehl('bedarf') === 1 ? '' : 'en'}` : ''}${zaehl('alternativ') ? ` · ${zaehl('alternativ')} Alternativposition${zaehl('alternativ') === 1 ? '' : 'en'}` : ''}${zaehl('pauschal') ? ` · ${zaehl('pauschal')} pauschal` : ''}${lv.mitPreisen ? ' · mit Preisen' : ''}</p>
      ${ag.name ? `<p class="mute klein" style="margin:4px 0 0">Auftraggeber: ${esc([ag.name, [ag.plz, ag.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '))}</p>` : ''}
    </div>
    <form id="gaebf">
      <label class="feld"><span>Kunde</span><select name="kundeId">
        <option value="">– ohne Kunde –</option>
        ${ag.name && !vorhanden ? `<option value="#neu" selected>Neu anlegen: ${esc(ag.name)}</option>` : ''}
        ${kunden.map((k) => `<option value="${esc(k.id)}" ${k.id === vorhanden?.id ? 'selected' : ''}>${esc(kundenName(k))}</option>`).join('')}
      </select></label>
      <button class="btn block" type="submit">Als neues Projekt anlegen</button>
    </form>`);
  s.querySelector('#gaebf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      let kundeId = e.target.kundeId.value;
      if (kundeId === '#neu') {
        const k = await speichereKunde({ id: uid(), firma: ag.name.slice(0, 200), vorname: '', nachname: '', strasse: ag.strasse, plz: ag.plz, ort: ag.ort, email: ag.email, telefon: ag.telefon, quelle: 'gaeb', erstelltAm: new Date().toISOString() });
        kundeId = k.id;
      }
      const id = uid();
      const { positionen, gekuerzt } = gaebKuerzen(lv.positionen.map((x, i) => ({ ...x, id: `${id}-${i}` })));
      const titel = (lv.projekt || datei.name.replace(/\.[^.]+$/, '')).slice(0, 120);
      const p = {
        ...neuesProjekt({ id, beschreibung: [lv.projekt, lv.lblPrj].filter(Boolean).join(' – ') || titel, ort }),
        titel, kundeId, status: 'kalkuliert',
        ergebnis: { betreff: [lv.projekt, lv.lblPrj].filter(Boolean).join(' – ') || titel, einleitung: '', positionen },
        gaeb: gaebProjektInfo(lv, { datei: datei.name }),
      };
      await speichereProjekt(p);
      schliesseSheet();
      toast(`${positionen.length} LV-Positionen übernommen${gekuerzt ? ` · ${gekuerzt} sehr lange Langtexte gekürzt` : ''}`, 'ok');
      plattform.geheZu(`#/p/${encodeURIComponent(id)}`);
    } catch (err) {
      btn.disabled = false;
      toast(err.message, 'fehler');
    }
  });
}

async function gaebExport(p) {
  const aktuell = await store.get('projekte', p.id) || p;
  const pr = gaebPruefen(aktuell);
  if (pr.ohnePreis.length && !(await bestaetigen(`${pr.ohnePreis.length} Position${pr.ohnePreis.length === 1 ? ' hat' : 'en haben'} noch keinen Preis (z. B. ${pr.ohnePreis.slice(0, 3).map((x) => x.oz).join(', ')}). Trotzdem exportieren?`, { ja: 'Exportieren', gefahr: false }))) return;
  try {
    const xml = gaebX84(aktuell, betrieb);
    await plattform.speichere(new Blob([xml], { type: 'application/xml' }), gaebDateiname(aktuell));
    if (pr.eigene.length) toast(`${pr.eigene.length} eigene Position${pr.eigene.length === 1 ? ' steht' : 'en stehen'} nicht im LV und fehlen in der X84-Datei.`);
  } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
}

// ---------------------------------------------------------------------------
// Offline-Modus: Hinweis oben, Fotos nachladen, sicher abmelden
// ---------------------------------------------------------------------------
let fotoQueue = null;
let offlineGestartet = false;

/** Eingeplante Mitarbeiter per Push benachrichtigen (nur mit Mitarbeiter-App). */
function meldeEinplanung(ids, termin) {
  if (!ids?.length || !teamZugangMoeglich()) return;
  pushMelde('einplanung', { ...einplanungPush(termin), mitarbeiterIds: ids });
}

function starteOffline() {
  if (offlineGestartet) return;
  offlineGestartet = true;
  if (!DEMO_MODUS && globalThis.indexedDB && !dateien.inline) {
    fotoQueue = fotoWarteschlange({
      speicher: idbSpeicher(),
      hochladen: (id, name, blob, mime) => dateien.hochladen(id, name, blob, mime),
      speichern: async (m) => {
        const gespeichert = baustelleMeldung({ ...m, jetzt: m.am });
        await store.put('meldungen', gespeichert);
        pushMelde('meldung', meldungPush(gespeichert, { text: m.daten?.name || 'Foto' }));
      },
      besitzer: () => nutzer?.uid || '',
    });
    fotoQueue.zaehle().then((n) => { if (n && online()) fotoQueue.nachholen(); }).catch(() => {});
    setInterval(() => { if (online() && sync.fotos) fotoQueue.nachholen(); }, 60000);
  }
  let warOffline = !online();
  let uebertragen = null;
  const nachOnline = () => {
    if (uebertragen) return;
    netzHinweis();
    uebertragen = Promise.all([
      store.allesUebertragen(120000).catch(() => false),
      fotoQueue ? fotoQueue.nachholen().then(() => fotoQueue.zaehle()).catch(() => 1) : 0,
    ]).then(([alles, fotos]) => {
      uebertragen = null;
      if (alles && !fotos && online()) { warOffline = false; toast('Wieder online – alle Änderungen sind übertragen.', 'ok'); }
      netzHinweis();
    });
  };
  window.addEventListener('offline', () => { warOffline = true; netzHinweis(); });
  window.addEventListener('online', () => { if (warOffline || sync.offen) nachOnline(); else netzHinweis(); });
  let haengt = null;
  sync.abo((e) => {
    if (e.fehler) {
      const code = String(e.fehler.code || '');
      toast(code === 'permission-denied' ? 'Eine Änderung wurde vom Server abgelehnt (keine Berechtigung).' : `Eine Änderung konnte nicht übertragen werden: ${e.fehler.message || e.fehler}`, 'fehler');
    }
    // Kurze Wartezeiten beim normalen Speichern nicht anzeigen
    clearTimeout(haengt);
    if (sync.offen && online()) haengt = setTimeout(netzHinweis, 2500); else netzHinweis();
  });
  netzHinweis();
}

/** Kleiner Hinweis oben: offline bzw. Änderungen, die noch übertragen werden. */
function netzHinweis() {
  let el = document.getElementById('netz-hinweis');
  const offen = sync.offen;
  const text = !online()
    ? `📴 Offline – wird auf dem Gerät gespeichert${offen ? ` · ${offen} ${offen === 1 ? 'Änderung wartet' : 'Änderungen warten'}` : ''}`
    : offen ? `⏳ Übertrage ${offen} ${offen === 1 ? 'Änderung' : 'Änderungen'} …` : '';
  if (!text) { el?.remove(); document.body.classList.remove('mit-netz-hinweis'); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'netz-hinweis';
    el.className = 'netz-hinweis';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.classList.toggle('offline', !online());
  el.textContent = text;
  el.title = !online() ? 'Ohne Netz bleiben Änderungen und Fotos auf diesem Gerät und werden automatisch übertragen, sobald wieder Netz da ist. Nummern für Angebote und Rechnungen gibt es nur mit Netz.' : '';
  document.body.classList.add('mit-netz-hinweis');
}

/**
 * Abmelden: Hängen noch Änderungen oder Fotos auf dem Gerät, erst fragen -
 * beim Abmelden wird der Gerätespeicher geleert. Liefert false bei Abbruch.
 */
async function abmeldenSicher() {
  const [alles, fotos] = await Promise.all([
    store.allesUebertragen(1500).catch(() => true),
    fotoQueue ? fotoQueue.zaehle().catch(() => 0) : 0,
  ]);
  if (!alles || fotos) {
    const was = [!alles ? 'Änderungen' : '', fotos ? `${fotos} Foto${fotos === 1 ? '' : 's'}` : ''].filter(Boolean).join(' und ');
    const ok = await bestaetigen(`Auf diesem Gerät liegen noch ${was}, die nicht übertragen sind${online() ? '' : ' (kein Netz)'}. Beim Abmelden gehen sie verloren. Besser warten, bis wieder Netz da ist.`, { ja: 'Trotzdem abmelden' });
    if (!ok) return false;
  }
  stoppeLive();
  if (fotoQueue) await fotoQueue.leeren().catch(() => {});
  await auth.abmelden();
  if (!DEMO_MODUS) {
    // Firestore ist beendet und der Gerätespeicher geleert: neu laden
    location.replace(`${location.pathname}${location.search}#/`);
    location.reload();
    return new Promise(() => {});
  }
  return true;
}
