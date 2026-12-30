// Seiten des Bereichs „arbeit“ – aus app.js ausgelagert (Runde 36), wird beim ersten Aufruf nachgeladen.
import { AMPEL as AMPEL_GRENZE } from '../deckungsbeitrag.js';
import { ANGEBOT_FILTER, AUFTRAG_FILTER, auftragsListe, geplanteProjekte } from '../start.js';
import { ANLEITUNGEN, anleitung, anleitungAlsText, anleitungVorlageSpeichern, anleitungVorlageZuruecksetzen, anleitungVorlagen } from '../arbeitsanleitungen.js';
import { BAUABZUG_BAGATELLE, NACHWEIS_ARTEN, VERGABE_STATUS, freistellungStatus, subDatensatz, subUebersicht } from '../subunternehmer.js';
import { ENTSORGUNG_HINWEIS, ENTSORGUNG_ICON, ENTSORGUNG_NAME, entsorgungCsv, entsorgungJahr } from '../entsorgung.js';
import { GEWAEHR_ARTEN, gewaehrText, gewaehrUebersicht } from '../gewaehrleistung.js';
import { INTERVALLE, faelligePerioden, naechstePeriode, vertragsUebersicht, vertragsWert } from '../vertraege.js';
import { KD_PRIO, KD_STATUS, kdEinstellungen, kdUebersicht, kundendienstAuftrag } from '../kundendienst.js';
import { NETZ_TYPEN, netzUebersicht } from '../netzanmeldung.js';
import { OHNE, plantafelEintraege } from '../plantafel.js';
import { PERSON_HINWEIS, SCHADEN_HINWEIS, SCHADEN_ICON, SCHADEN_STATUS, SCHADEN_STATUS_NAME, alleSchaeden, schadenAendern, schadenEinkauf, versicherungText } from '../schaden.js';
import { PI_FELDER, PI_HINWEIS, auftraegeAusCsv, auftragAusKi, auftragAusText, auftraggeberFinden, dublettenPruefen, einsatzort, meldungText, partnerFelder, tourVorschlag } from '../partnerimport.js';
import { REP_HINWEIS, REP_REIHE, REP_STATUS, naechsteRepNr, reparaturAnnahme, reparaturUebersicht } from '../reparatur.js';
import { RV_HINWEIS, RV_STATUS, RV_WARN, rahmenUebersicht } from '../rahmenvertrag.js';
import { STATUS, anzeigeTitel, betriebVollstaendig, einkaufEintrag, formatDatum, formatEuro, formatMenge, heuteIso, kundenName, mangel, neuesProjekt, suche, unterschrift } from '../logik.js';
import { adresseVon, mapsLinks, optimiereReihenfolge, minuten as tourMinuten, tourStopps, zeitplan } from '../tour.js';
import { anfahrtPreis } from '../anfahrt.js';
import { aufgabenGruppen, aufgabenZaehler } from '../aufgaben.js';
import { beiSheetZu, bestaetigen, datei, esc, formularDaten, oeffneDatei, schliesseSheet, sheet, toast } from '../ui.js';
import { bewerteGeraetepruefung, faelligeGeraetepruefungen, fruehereGeraetepruefungen, neueGeraetepruefung } from '../geraete.js';
import { cockpitUebersicht } from '../auftragscockpit.js';
import { dateien, gemeinsam, store, uid } from '../store.js';
import { geoGemerkt, vergiss as geoVergiss, geocode } from '../geo.js';
import { geraeteDesKunden } from '../geraetevorort.js';
import { gewerkeUebersicht } from '../gewerke.js';
import { ki } from '../ki.js';
import { links } from '../links.js';
import { plattform } from '../plattform.js';
import { plusTageIso } from '../team.js';
import { pruefkosten } from '../geraeteimport.js';
import { pushMelde } from '../push.js';
import { regelnKurz } from '../vertragsregeln.js';
import { unterschreibenLassen } from '../unterschrift.js';
import { versicherungFuerSchaden } from '../betriebsvertraege.js';
import { GW_MARKE, KD_MARKE, anfahrtKm, anleitungSheet, baustellenNeuVeroeffentlichen, aufgabeSheet, aufgabeZeile, auftragNeuSheet, aushangSheet, belegDatei, betrieb, bindeAufgabenZeilen, bvListe, geheZu, gewerkeSheet, kdNeuSheet, kopf, meinName, meldeEinplanung, mitarbeiterModus, nachweisDatei, nurBuero, nutzer, pdfSheet, projektTitel, r23Datum, rahmenSheet, rechneVertraegeAb, route, setzeNavZaehler, speichereBetrieb, speichereKunde, speichereProjekt, start, startFristen, tafel, teamZugangMoeglich, vertragSheet, vertragStatusText, view, zahlText, zeichnePlantafel, zeitQuelle } from '../app.js';

export async function renderPlantafelSeite() {
  view.innerHTML = `<div class="start-kopf"><div><h1 class="h1">Plantafel</h1><p class="mute start-datum">Wer ist wann wo – Woche je Mitarbeiter</p></div>
    <div class="start-aktionen"><a class="btn sekundaer" href="#/tour">🧭 Touren</a><a class="btn sekundaer" href="#/kapazitaet">📊 Kapazität</a><button type="button" class="btn" data-neu="auftrag">＋ Auftrag einplanen</button></div></div>
    <section class="plantafel-bereich" id="plantafel" aria-label="Plantafel"></section>`;
  view.querySelector('[data-neu]').addEventListener('click', () => auftragNeuSheet('auftrag'));
  await zeichnePlantafel(view.querySelector('#plantafel')).catch((err) => { console.error(err); });
}

export async function renderAuftraege(art = 'auftrag', filterRoh = '') {
  const angebot = art === 'angebot';
  const [projekte, kunden, zeiten, tafTermine] = await Promise.all([store.list('projekte'), store.list('kunden'), angebot ? Promise.resolve([]) : zeitQuelle.liste().catch(() => []), tafel.termine().catch(() => [])]);
  const einsaetze = plantafelEintraege({ termine: tafTermine, kiProjekte: projekte, kiKunden: kunden });
  const geplant = geplanteProjekte(einsaetze, heuteIso());
  const kById = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const st = renderAuftraege[art] ||= { suche: '' };
  const filterListe = angebot ? ANGEBOT_FILTER : AUFTRAG_FILTER;
  const filter = filterListe.some(([k]) => k === filterRoh) ? filterRoh : '';
  const zeitenProjekte = new Set(zeiten.filter((z) => z.projektId).map((z) => z.projektId));
  setzeNavZaehler(projekte, geplant);
  const STAND_MARKE = { 'nicht-eingeplant': 'warn', eingeplant: '', 'in-arbeit': 'ok', fertig: 'warn', abgerechnet: '', bezahlt: 'ok', entwurf: '', versendet: '', angenommen: 'ok', abgelehnt: 'rot' };
  const STAND_TEXT = Object.fromEntries([...AUFTRAG_FILTER, ...ANGEBOT_FILTER]);
  STAND_TEXT.fertig = 'Fertig, nicht abgerechnet';
  STAND_TEXT.abgerechnet = 'Abgerechnet';
  view.innerHTML = `<div class="start-kopf"><div><h1 class="h1">${angebot ? 'Angebote' : 'Aufträge'}</h1><p class="mute start-datum" id="al-summe"></p></div>
    <div class="start-aktionen">${angebot ? '<button type="button" class="btn sekundaer" data-al-neu="ki">✨ Mit KI</button><button type="button" class="btn" data-al-neu="angebot">＋ Neues Angebot</button>' : '<a class="btn sekundaer" href="#/plantafel">🗓 Plantafel</a><button type="button" class="btn" data-al-neu="auftrag">＋ Neuer Auftrag</button>'}</div></div>
    <div class="chips-wrap al-filter" id="al-filter"></div>
    <label class="suche" style="margin:10px 0 12px"><span aria-hidden="true">🔍</span><input id="al-suche" type="search" placeholder="Suchen: Kunde, Ort, Nummer …" value="${esc(st.suche)}" autocomplete="off" aria-label="${angebot ? 'Angebote' : 'Aufträge'} durchsuchen"></label>
    <div id="al-liste"></div>`;
  const zeichne = () => {
    const r = auftragsListe(projekte, { art, filter, heute: heuteIso(), zeitenProjekte, geplant, einsaetze, suche: st.suche, kundenName: (p) => kundenName(kById[p.kundeId]) });
    view.querySelector('#al-filter').innerHTML = filterListe.map(([k, t]) => `<a class="chip ${r.filter === k ? '' : 'grau'}" href="#/${angebot ? 'angebote' : 'auftraege'}/${k}" aria-current="${r.filter === k}">${esc(t)}${r.zaehler[k] ? ` <small>${r.zaehler[k]}</small>` : ''}</a>`).join('');
    view.querySelector('#al-summe').textContent = `${r.zeilen.length} ${angebot ? (r.zeilen.length === 1 ? 'Angebot' : 'Angebote') : (r.zeilen.length === 1 ? 'Auftrag' : 'Aufträge')} · ${formatEuro(r.summe)} netto`;
    view.querySelector('#al-liste').innerHTML = r.zeilen.length ? `<div class="karte al-tabelle">
      <div class="al-kopf nur-breit-block"><span>${angebot ? 'Angebot' : 'Auftrag'}</span><span>Kunde</span><span>${angebot ? 'Datum' : 'Nächster Termin'}</span><span>Stand</span><span class="al-betrag">Netto</span></div>
      ${r.zeilen.map((z) => {
        const p = z.projekt;
        const kunde = kundenName(kById[p.kundeId]);
        const t = z.termin ? `${formatDatum(z.termin.datum)}${z.termin.von ? ` ${z.termin.von}` : ''}` : '';
        return `<a class="al-zeile" href="#/p/${encodeURIComponent(p.id)}">
          <span class="al-titel"><b>${esc(anzeigeTitel(p))}</b><small>${esc([angebot ? p.angebot?.nummer : p.rechnung?.nummer || p.angebot?.nummer, p.ort].filter(Boolean).join(' · '))}</small></span>
          <span class="al-kunde">${esc(kunde || '–')}</span>
          <span class="al-termin">${esc(angebot ? (z.datum ? formatDatum(z.datum) : '–') : t || '–')}</span>
          <span class="al-stand"><span class="marke ${STAND_MARKE[z.stand] || ''}">${esc(STAND_TEXT[z.stand] || z.stand)}</span></span>
          <span class="al-betrag">${esc(formatEuro(z.netto))}</span>
        </a>`;
      }).join('')}</div>`
      : `<div class="leer"><p>${st.suche.trim() ? `Nichts gefunden für „${esc(st.suche.trim())}“.` : angebot ? 'Keine Angebote in diesem Stand.' : 'Keine Aufträge in diesem Stand.'}</p></div>`;
  };
  zeichne();
  const feld = view.querySelector('#al-suche');
  feld.addEventListener('input', () => { st.suche = feld.value; zeichne(); });
  view.querySelectorAll('[data-al-neu]').forEach((b) => b.addEventListener('click', () => (b.dataset.alNeu === 'ki' ? geheZu('#/neu') : auftragNeuSheet(b.dataset.alNeu))));
}

export async function renderAufgaben() {
  const [aufgaben, kunden, projekte] = await Promise.all([store.list('aufgaben'), store.list('kunden'), store.list('projekte')]);
  const team = gemeinsam();
  const st = renderAufgaben.stand ||= { wer: team ? 'meine' : 'alle', mitErledigten: false, suche: '' };
  const heute = heuteIso();
  const f = { ...st, uid: nutzer?.uid || '', name: meinName() };
  const gruppen = aufgabenGruppen(aufgaben, heute, f);
  const z = aufgabenZaehler(aufgaben, heute, { uid: nutzer?.uid || '', name: meinName() });
  view.innerHTML = `<h1 class="h1">Aufgaben</h1>
    <p class="mute">To-dos und Wiedervorlagen – fällige stehen auch auf der Startseite.${team ? ' Wird eine Aufgabe jemand anderem zugewiesen, bekommt er eine Push-Nachricht.' : ''}</p>
    <button type="button" class="btn block" id="aufgabe-neu">＋ Neue Aufgabe</button>
    <div class="chips-wrap" style="margin-top:14px">
      ${team ? [['meine', 'Meine'], ['offen', 'Nicht zugewiesen'], ['alle', 'Alle']].map(([k, t]) => `<button type="button" class="chip ${st.wer === k ? '' : 'grau'}" data-wer="${k}">${t}</button>`).join('') : ''}
      <button type="button" class="chip ${st.mitErledigten ? '' : 'grau'}" id="mit-erledigten">✓ Erledigte zeigen</button>
    </div>
    <label class="suche" style="margin:10px 0"><span aria-hidden="true">🔍</span><input type="search" id="auf-suche" placeholder="Aufgaben durchsuchen" value="${esc(st.suche)}"></label>
    ${z.faellig ? `<p class="klein"><span class="marke ${z.ueberfaellig ? 'rot' : 'warn'}">${z.faellig} fällig${z.ueberfaellig ? `, ${z.ueberfaellig} überfällig` : ''}</span></p>` : ''}
    <div id="auf-liste">${gruppen.length ? gruppen.map((g) => `<div class="label"><span>${esc(g.titel)}</span><span>${g.aufgaben.length}</span></div>
      <div class="karte" style="margin-bottom:16px">${g.aufgaben.map((a) => aufgabeZeile(a, { kunden, projekte, heute })).join('')}</div>`).join('') : `<p class="mute" style="text-align:center;margin:28px 0">${st.suche ? 'Nichts gefunden.' : 'Keine offenen Aufgaben. 🎉'}</p>`}</div>`;
  view.querySelector('#aufgabe-neu').addEventListener('click', () => aufgabeSheet());
  view.querySelectorAll('[data-wer]').forEach((b) => b.addEventListener('click', () => { st.wer = b.dataset.wer; route(); }));
  view.querySelector('#mit-erledigten').addEventListener('click', () => { st.mitErledigten = !st.mitErledigten; route(); });
  const suche = view.querySelector('#auf-suche');
  suche.addEventListener('change', () => { st.suche = suche.value; route(); });
  suche.addEventListener('search', () => { st.suche = suche.value; route(); });
  bindeAufgabenZeilen(view.querySelector('#auf-liste'), aufgaben);
}

export async function renderNetzanmeldungen() {
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
  const kName = Object.fromEntries(kunden.map((k) => [k.id, kundenName(k)]));
  const st = renderNetzanmeldungen.stand ||= { alle: false };
  const heute = heuteIso();
  const zeilen = netzUebersicht(projekte, heute, { alle: st.alle });
  view.innerHTML = `<h1 class="h1">Netzanmeldungen</h1>
    <p class="mute">Checklisten für Wallbox, PV-Anlage, Speicher, Wärmepumpe, Hausanschluss und Steckersolar – angelegt im Projekt. Erinnert an die Anmeldung vor der Montage, ans Nachhaken beim Netzbetreiber und an die Frist fürs Marktstammdatenregister (ein Monat nach Inbetriebnahme).</p>
    <label class="check" style="margin:8px 0 12px"><input type="checkbox" id="netz-alle" ${st.alle ? 'checked' : ''}> <span>Auch abgeschlossene zeigen</span></label>
    ${zeilen.length ? `<div class="karte">${zeilen.map((z) => {
      const t = NETZ_TYPEN[z.anmeldung.typ];
      return `<a class="zeile" href="#/p/${encodeURIComponent(z.projekt.id)}"><span class="zeile-main"><span class="zeile-titel">${t.icon} ${esc(anzeigeTitel(z.projekt))}</span>
        <span class="zeile-sub">${esc([t.titel, kName[z.projekt.kundeId], z.stand.naechster ? `als Nächstes: ${z.stand.naechster.titel}` : 'abgeschlossen'].filter(Boolean).join(' · '))}</span></span>
        <span class="marke ${z.stand.komplett ? 'ok' : z.dringend ? 'rot' : 'warn'}">${z.stand.fertig}/${z.stand.gesamt}</span></a>`;
    }).join('')}</div>` : `<p class="mute">${st.alle ? 'Noch keine Netzanmeldungen.' : 'Keine offenen Netzanmeldungen.'} Anlegen im Projekt unter „⚡ Netzanmeldung“ (erscheint, wenn im Projekt Wallbox, PV, Speicher oder Wärmepumpe vorkommt).</p>`}
    <form id="netz-einst" class="karte" style="margin-top:16px;padding:12px 14px">
      <b>Angaben für das Datenblatt</b>
      <label class="feld" style="margin-top:8px"><span>Nummer im Installateurverzeichnis</span><input name="installateurNr" value="${esc(betrieb.installateurNr || '')}"></label>
      <label class="feld"><span>Netzbetreiber (Vorgabe für neue Anmeldungen)</span><input name="netzbetreiber" value="${esc(betrieb.netzbetreiber || '')}"></label>
      <button class="btn sekundaer block" type="submit">Speichern</button>
      <p class="mute klein">Vereinfachte Übersicht – maßgeblich sind die Technischen Anschlussbedingungen (TAB) und Vorgaben deines Netzbetreibers.</p>
    </form>`;
  view.querySelector('#netz-alle').addEventListener('change', (e) => { st.alle = e.target.checked; route(); });
  view.querySelector('#netz-einst').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    await speichereBetrieb({ installateurNr: String(d.installateurNr || '').trim().slice(0, 60), netzbetreiber: String(d.netzbetreiber || '').trim().slice(0, 120) });
    toast('Gespeichert', 'ok');
  });
}

const GW_FILTER = { offen: 'Offene Reklamationen', bald: 'Endet bald', laeuft: 'Läuft', abgelaufen: 'Abgelaufen', alle: 'Alle' };

export async function renderGewaehrleistung() {
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
  const kName = Object.fromEntries(kunden.map((k) => [k.id, kundenName(k)]));
  const st = renderGewaehrleistung.stand ||= { filter: '' };
  const heute = heuteIso();
  const zeichne = () => {
    const alle = gewaehrUebersicht(projekte, heute, betrieb);
    if (!st.filter) st.filter = alle.zahlen.offen ? 'offen' : alle.zahlen.bald ? 'bald' : 'laeuft';
    const { zeilen, zahlen } = gewaehrUebersicht(projekte, heute, betrieb, { filter: st.filter });
    view.querySelector('#gw-zahlen').innerHTML = `
      <div><span class="zahl ${zahlen.offen ? 'rot' : ''}">${zahlen.offen}</span><span>offene Reklamationen</span></div>
      <div><span class="zahl ${zahlen.bald ? 'warn' : ''}">${zahlen.bald}</span><span>endet in 90 Tagen</span></div>
      <div><span class="zahl">${zahlen.laeuft}</span><span>Projekte in Gewährleistung</span></div>`;
    view.querySelectorAll('[data-gf]').forEach((b) => b.classList.toggle('grau', b.dataset.gf !== st.filter));
    view.querySelector('#gw-liste').innerHTML = zeilen.length ? `<div class="karte">${zeilen.map((z) => {
      const [cls, wort] = GW_MARKE[z.stand.status];
      return `<a class="zeile" href="#/p/${encodeURIComponent(z.projekt.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(z.projekt))}</span>
        <span class="zeile-sub">${esc([kName[z.projekt.kundeId], gewaehrText(z.stand), z.offen ? `${z.offen} Reklamation${z.offen === 1 ? '' : 'en'} offen` : ''].filter(Boolean).join(' · '))}</span></span>
        <span class="marke ${z.offen ? 'rot' : cls}">${esc(z.offen ? 'Reklamation' : wort)}</span></a>`;
    }).join('')}</div>` : '<p class="mute">Nichts in dieser Ansicht.</p>';
  };
  view.innerHTML = `<h1 class="h1">Gewährleistung & Reklamationen</h1>
    <p class="mute">Die Frist beginnt mit der Abnahme (Abnahmeprotokoll im Projekt) oder einem von Hand eingetragenen Datum. 90 Tage vor dem Ende erinnert die Übersicht daran, eine Begehung anzubieten und Einbehalte zurückzufordern. Reklamationen nimmst du im Projekt auf.</p>
    <div class="kennzahlen" id="gw-zahlen"></div>
    <div class="chips-wrap" style="margin:12px 0 8px">${Object.entries(GW_FILTER).map(([k, t]) => `<button type="button" class="chip" data-gf="${k}">${esc(t)}</button>`).join('')}</div>
    <div id="gw-liste"></div>
    <details class="karte" style="margin-top:16px;padding:12px 14px"><summary><b>Standard für neue Projekte</b></summary>
      <label class="feld" style="margin-top:10px"><span>Vertragsart, wenn im Projekt nichts anderes eingestellt ist</span><select id="gw-standard">${Object.entries(GEWAEHR_ARTEN).filter(([k]) => k !== 'frei').map(([k, a]) => `<option value="${k}" ${(betrieb.gewaehrStandard || 'bgb-bau') === k ? 'selected' : ''}>${esc(a.titel)} – ${a.monate / 12} Jahre</option>`).join('')}</select></label>
      <p class="mute klein">Vereinfachte Übersicht der gesetzlichen Fristen, keine Rechtsberatung.</p>
    </details>`;
  view.querySelectorAll('[data-gf]').forEach((b) => b.addEventListener('click', () => { st.filter = b.dataset.gf; zeichne(); }));
  view.querySelector('#gw-standard').addEventListener('change', async (e) => { await speichereBetrieb({ gewaehrStandard: e.target.value }); toast('Gespeichert', 'ok'); zeichne(); });
  zeichne();
}

export async function renderKundendienst() {
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
  const st = renderKundendienst.stand ||= { nurOffen: true };
  const kById = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const heute = heuteIso();
  const liste = kdUebersicht(projekte, heute, st);
  const offen = kdUebersicht(projekte, heute, { nurOffen: true }).length;
  const alle = kdUebersicht(projekte, heute, { nurOffen: false }).length;
  const e = kdEinstellungen(betrieb.kundendienst);
  view.innerHTML = `<h1 class="h1">Kundendienst & Störungen</h1>
    <p class="mute">Störung am Telefon aufnehmen, Einsatz planen, vor Ort Stunden und Material mit Unterschrift festhalten und direkt abrechnen – ohne Angebot.</p>
    <button type="button" class="btn block" id="kd-neu">＋ Störung / Kundendienst aufnehmen</button>
    <div class="chips-wrap" style="margin-top:14px">
      <button type="button" class="chip ${st.nurOffen ? '' : 'grau'}" data-kdo="1">Offen ${offen}</button>
      <button type="button" class="chip ${st.nurOffen ? 'grau' : ''}" data-kdo="0">Alle ${alle}</button>
    </div>
    ${liste.length ? `<div class="karte" id="kd-liste">${liste.map(({ p, status, termin: t }) => `<a class="zeile" href="#/p/${encodeURIComponent(p.id)}"><span class="aufgabe-icon" aria-hidden="true">${p.kd.prio === 'notdienst' ? '🚨' : '🛠'}</span><span class="zeile-main"><span class="zeile-titel">${esc(kundenName(kById[p.kundeId]) || 'Kunde')} · ${esc(p.titel.replace(/^Störung: /, ''))}</span><span class="zeile-sub">${esc([t ? `${formatDatum(t.datum)}${t.von ? ` ${t.von}` : ''}` : `gemeldet ${formatDatum(p.kd.gemeldetAm.slice(0, 10))}`, p.ort].filter(Boolean).join(' · '))}</span></span>${p.kd.prio !== 'normal' ? `<span class="marke ${KD_PRIO[p.kd.prio].marke}">${esc(KD_PRIO[p.kd.prio].name)}</span>` : ''}<span class="marke ${KD_MARKE[status]}">${esc(KD_STATUS[status])}</span></a>`).join('')}</div>` : `<p class="mute">${st.nurOffen ? 'Keine offenen Störungen.' : 'Noch keine Kundendienst-Aufträge.'}</p>`}
    <details class="karte" style="margin-top:18px;padding:12px" id="kd-einst"><summary style="cursor:pointer"><b>Preise für die Abrechnung</b> <span class="mute klein">Anfahrt ${esc(formatEuro(e.anfahrt))} · Notdienst +${esc(String(e.notdienstProzent).replace('.', ','))} %${e.dringendProzent ? ` · dringend +${esc(String(e.dringendProzent).replace('.', ','))} %` : ''}</span></summary>
      <form id="kdef" class="stack" style="margin-top:10px">
        <label class="feld"><span>Anfahrtspauschale netto (€, 0 = keine)</span><input name="anfahrt" inputmode="decimal" value="${esc(String(e.anfahrt).replace('.', ','))}"></label>
        <div class="reihe">
          <label class="feld"><span>Notdienstzuschlag (% auf Lohn)</span><input name="notdienstProzent" inputmode="decimal" value="${esc(String(e.notdienstProzent).replace('.', ','))}"></label>
          <label class="feld"><span>Zuschlag „dringend“ (%)</span><input name="dringendProzent" inputmode="decimal" value="${esc(String(e.dringendProzent).replace('.', ','))}"></label>
        </div>
        <p class="mute klein">Stundensatz aus den Firmendaten (${esc(formatEuro(Number(betrieb.stundensatz) || 0))}). Materialpreise kommen aus „Eigene Preise“.</p>
        <button class="btn sekundaer block" type="submit">Speichern</button>
      </form>
    </details>`;
  view.querySelectorAll('[data-kdo]').forEach((b) => b.addEventListener('click', () => { st.nurOffen = b.dataset.kdo === '1'; route(); }));
  view.querySelector('#kd-neu').addEventListener('click', () => kdNeuSheet(kunden.filter((k) => !k._geloescht)));
  view.querySelector('#kdef').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    await speichereBetrieb({ kundendienst: kdEinstellungen(formularDaten(ev.target)) });
    toast('Gespeichert', 'ok');
    route();
  });
}

export async function renderPartnerimport() {
  const [kunden, projekte] = await Promise.all([store.list('kunden'), store.list('projekte')]);
  const aktiv = kunden.filter((k) => !k._geloescht);
  const st = renderPartnerimport.stand ||= { auftraggeber: '', liste: [], angelegt: {} };
  const firmen = aktiv.filter((k) => k.firma).map((k) => kundenName(k)).sort((a, b) => a.localeCompare(b, 'de'));
  view.innerHTML = `<h1 class="h1">Partneraufträge importieren</h1>
    <p class="mute">Aufträge von Hausverwaltungen, Herstellern, Serviceplattformen oder Versicherungen übernehmen – ohne Abtippen. ${esc(PI_HINWEIS)}</p>
    <div class="karte" style="padding:12px">
      <label class="feld"><span>Auftraggeber (zahlt die Rechnung)</span><input id="pi-ag" list="pi-firmen" autocomplete="off" value="${esc(st.auftraggeber)}" placeholder="z. B. Hausverwaltung Ruhr GmbH"><datalist id="pi-firmen">${firmen.map((n) => `<option value="${esc(n)}">`).join('')}</datalist></label>
      <p class="mute klein" id="pi-ag-info"></p>
      <label class="feld"><span>E-Mail oder Text des Auftrags einfügen</span><textarea id="pi-text" rows="7" placeholder="Auftragsnummer: …&#10;Mieter: …&#10;Adresse: …&#10;Störung: …"></textarea></label>
      <div class="reihe" style="gap:8px;flex-wrap:wrap">
        <button type="button" class="btn" id="pi-lesen">🔎 Text auslesen</button>
        <button type="button" class="btn sekundaer" id="pi-ki">✨ Text mit KI auslesen</button>
      </div>
      <div class="label" style="margin-top:12px">oder Datei wählen</div>
      <input type="file" id="pi-datei" accept=".csv,.txt,text/csv,image/*,application/pdf">
      <p class="mute klein">CSV/Excel als CSV gespeichert: eine Zeile je Auftrag, ohne KI. Screenshot oder PDF: wird von der KI gelesen (nur Büro und Inhaber, kein Kontingent).</p>
    </div>
    <div id="pi-liste">${st.liste.map((x, i) => piKarte(x, i, { kunden: aktiv, projekte, angelegt: st.angelegt[i] })).join('')}</div>`;
  const agFeld = view.querySelector('#pi-ag');
  const agInfo = () => {
    st.auftraggeber = agFeld.value.trim();
    const k = auftraggeberFinden(st.auftraggeber, aktiv);
    view.querySelector('#pi-ag-info').innerHTML = !st.auftraggeber ? 'Leer lassen, wenn der Auftraggeber im Dokument steht.' : k ? `✓ in der Kundenliste: <a href="#/k/${encodeURIComponent(k.id)}">${esc(kundenName(k))}</a>${k.vertragsregeln?.aktiv ? ` · 📜 ${esc(regelnKurz(k.vertragsregeln))}` : ' · keine Vertragsregeln hinterlegt'}` : 'Noch nicht in der Kundenliste – wird beim Anlegen als Firma angelegt.';
  };
  agFeld.addEventListener('input', agInfo);
  agInfo();
  const zeige = (neu) => { st.liste = neu; st.angelegt = {}; route(); };
  view.querySelector('#pi-lesen').addEventListener('click', () => {
    try { zeige([auftragAusText(view.querySelector('#pi-text').value, { auftraggeber: st.auftraggeber })]); } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelector('#pi-ki').addEventListener('click', async () => {
    const text = view.querySelector('#pi-text').value;
    if (text.trim().length < 10) { toast('Bitte zuerst den Text einfügen.', 'fehler'); return; }
    const warte = sheet('<div class="laden" style="padding:10px 0"><div class="spinner"></div><h3>Auftrag wird gelesen …</h3></div>');
    try { const r = await ki.auftrag({ text }); schliesseSheet(); zeige([{ ...auftragAusKi(r, { auftraggeber: st.auftraggeber }), original: text.slice(0, 20000) }]); } catch (err) { if (warte) schliesseSheet(); toast(err.message, 'fehler'); }
  });
  view.querySelector('#pi-datei').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      if (/\.(csv|txt)$/i.test(f.name) || /csv|text\/plain/.test(f.type)) {
        const roh = new Uint8Array(await f.arrayBuffer());
        let t = new TextDecoder('utf-8').decode(roh);
        if (t.includes('\uFFFD')) t = new TextDecoder('windows-1252').decode(roh);
        const r = auftraegeAusCsv(t, { auftraggeber: st.auftraggeber });
        r.fehler.forEach((x) => toast(x));
        zeige(r.auftraege.map((x) => ({ ...x, datei: f.name, quelleArt: 'csv' })));
        return;
      }
      const datei = await belegDatei(f);
      sheet('<div class="laden" style="padding:10px 0"><div class="spinner"></div><h3>Auftrag wird gelesen …</h3><p class="mute">Die KI liest das Dokument. Das dauert meist 10–20 Sekunden.</p></div>');
      const r = await ki.auftrag({ datei: datei.dataUrl });
      schliesseSheet();
      zeige([{ ...auftragAusKi(r, { auftraggeber: st.auftraggeber }), original: '', vorschau: datei.quelle === 'foto' ? datei.dataUrl : '', datei: f.name, quelleArt: datei.quelle }]);
    } catch (err) { schliesseSheet(); toast(err.message, 'fehler'); }
  });
  view.querySelectorAll('[data-pi-anlegen]').forEach((b) => b.addEventListener('click', () => piAnlegen(Number(b.dataset.piAnlegen), { kunden: aktiv, projekte })));
  view.querySelectorAll('[data-pi-weg]').forEach((b) => b.addEventListener('click', () => { st.liste.splice(Number(b.dataset.piWeg), 1); st.angelegt = {}; route(); }));
  for (const [i, pid] of Object.entries(st.angelegt)) piTourVorschlag(Number(i), pid).catch((err) => console.warn('Tourenvorschlag:', err.message));
}

function piKarte(x, i, { kunden, projekte, angelegt }) {
  const d = x.daten;
  if (angelegt) return `<div class="karte pi-karte" data-pi="${i}" style="padding:12px;margin-top:12px"><b>✓ Auftrag angelegt</b> – <a href="#/p/${encodeURIComponent(angelegt)}">${esc(d.auftragsnummer ? `Nr. ${d.auftragsnummer}` : 'öffnen')}</a><div id="pi-tour-${i}" class="pi-tour"></div></div>`;
  const ag = auftraggeberFinden(d.auftraggeber, kunden);
  const dub = dublettenPruefen(d, { projekte, kunden, auftraggeberId: ag?.id || '' });
  const unsicher = new Set(x.unsicher || []);
  const pruef = ag?.vertragsregeln?.aktiv ? ag.vertragsregeln : null;
  return `<div class="karte pi-karte" data-pi="${i}" style="padding:12px;margin-top:12px">
    <div class="pi-kopf"><b>Auftrag ${i + 1}${x.zeile ? ` (Zeile ${x.zeile})` : ''}</b>${unsicher.size ? ` <span class="marke warn">${unsicher.size} unsicher</span>` : ''}${dub.auftrag.length ? ' <span class="marke rot">schon importiert?</span>' : ''} <button type="button" class="link-btn" data-pi-weg="${i}">verwerfen</button></div>
    <div class="pi-zwei">
      <div class="pi-original"><div class="label">Original${x.datei ? ` · ${esc(x.datei)}` : ''}</div>${x.vorschau ? `<img src="${esc(x.vorschau)}" alt="Original" style="max-width:100%;border-radius:8px">` : ''}${x.original ? `<pre class="pi-pre">${esc(x.original)}</pre>` : x.vorschau ? '' : '<p class="mute klein">PDF – Original in der Datei.</p>'}</div>
      <form class="pi-form stack" data-pi-form="${i}">
        ${PI_FELDER.map(([k, t]) => {
          const wert = d[k] || '';
          const mark = unsicher.has(k) ? ' pi-unsicher' : '';
          if (k === 'beschreibung') return `<label class="feld${mark}"><span>${esc(t)}${unsicher.has(k) ? ' ⚠ prüfen' : ''}</span><textarea name="${k}" rows="3">${esc(wert)}</textarea></label>`;
          if (k === 'prio') return `<label class="feld"><span>${esc(t)}</span><select name="prio">${Object.entries(KD_PRIO).map(([pk, pv]) => `<option value="${pk}" ${d.prio === pk ? 'selected' : ''}>${esc(pv.name)}</option>`).join('')}</select></label>`;
          if (k === 'termin') return `<label class="feld${mark}"><span>${esc(t.replace(' (TT.MM.JJJJ)', ''))}${unsicher.has(k) ? ' ⚠ prüfen' : ''}</span><input type="date" name="termin" value="${/^\d{4}-\d{2}-\d{2}$/.test(wert) ? esc(wert) : ''}">${wert && !/^\d{4}-\d{2}-\d{2}$/.test(wert) ? `<small class="mute">im Dokument: ${esc(wert)}</small>` : ''}</label>`;
          return `<label class="feld${mark}"><span>${esc(t)}${unsicher.has(k) ? ' ⚠ prüfen' : ''}</span><input name="${k}" value="${esc(wert)}"></label>`;
        }).join('')}
        ${dub.auftrag.length ? `<p class="hinweis-band klein pi-dublette">⚠ Auftragsnummer ${esc(d.auftragsnummer)} gibt es schon: ${dub.auftrag.map((p) => `<a href="#/p/${encodeURIComponent(p.id)}">${esc(anzeigeTitel(p))}</a>`).join(', ')}</p>` : ''}
        <div class="label">Endkunde (vor Ort)</div>
        <label class="check"><input type="radio" name="endkunde" value="" ${dub.endkunde.length ? '' : 'checked'}> nur am Auftrag vermerken</label>
        ${dub.endkunde.map((m, j) => `<label class="check pi-treffer"><input type="radio" name="endkunde" value="${esc(m.kunde.id)}" ${j === 0 ? 'checked' : ''}> bestehender Kunde: <b>${esc(kundenName(m.kunde))}</b> <span class="mute klein">(gleich: ${esc(m.gruende.join(', '))})</span></label>`).join('')}
        <label class="check"><input type="radio" name="endkunde" value="neu"> als neuen Kunden anlegen</label>
        <div class="label">Auftraggeber</div>
        <p class="klein">${ag ? `${esc(kundenName(ag))}${pruef ? ` · 📜 Vertrag: ${esc(regelnKurz(pruef))}` : ' · keine Vertragsregeln'}` : d.auftraggeber ? `${esc(d.auftraggeber)} – wird als Firma angelegt` : '<span class="rot">Kein Auftraggeber – bitte oben oder im Feld eintragen.</span>'}</p>
        ${pruef?.stoerung ? `<p class="mute klein">Störungseinsätze laut Vertrag: ${esc(pruef.stoerung)}</p>` : ''}
        <label class="feld"><span>Benötigte Qualifikation (für den Tourenvorschlag, optional)</span><input name="quali" placeholder="z. B. Kältetechnik, Elektrofachkraft"></label>
        <button type="button" class="btn block" data-pi-anlegen="${i}">✓ Geprüft – Auftrag anlegen</button>
      </form>
    </div>
  </div>`;
}

async function piAnlegen(i, { kunden, projekte }) {
  const st = renderPartnerimport.stand;
  const x = st.liste[i];
  const form = view.querySelector(`[data-pi-form="${i}"]`);
  const d = { ...x.daten, ...formularDaten(form) };
  try {
    if (!String(d.beschreibung || d.leistung || '').trim()) throw new Error('Bitte die Beschreibung bzw. Leistung prüfen – sie ist leer.');
    let ag = auftraggeberFinden(d.auftraggeber, kunden);
    if (!ag) {
      const name = String(d.auftraggeber || '').trim();
      if (name.length < 2) throw new Error('Bitte den Auftraggeber eintragen.');
      ag = await speichereKunde({ id: uid(), firma: name, erstelltAm: new Date().toISOString() });
    }
    const dub = dublettenPruefen(d, { projekte, kunden, auftraggeberId: ag.id });
    if (dub.auftrag.length && !(await bestaetigen(`Die Auftragsnummer ${d.auftragsnummer} wurde schon importiert. Trotzdem einen weiteren Auftrag anlegen?`, { ja: 'Trotzdem anlegen', gefahr: false }))) return;
    let endkundeId = d.endkunde && d.endkunde !== 'neu' ? d.endkunde : '';
    if (d.endkunde === 'neu') {
      const name = String(d.endkundeName || '').trim().replace(/^(herr|frau|familie|fam\.)\s+/i, '');
      if (name.length < 2) throw new Error('Für einen neuen Kunden bitte den Namen des Endkunden eintragen.');
      const teile = name.split(/\s+/);
      const k = await speichereKunde({ id: uid(), vorname: teile.length > 1 ? teile.slice(0, -1).join(' ') : '', nachname: teile.at(-1), telefon: d.telefon || '', email: d.email || '', strasse: d.strasse || '', plz: d.plz || '', ort: d.ort || '', notiz: `Endkunde von ${kundenName(ag)}`, erstelltAm: new Date().toISOString() });
      endkundeId = k.id;
    }
    const jetzt = new Date().toISOString();
    const p = kundendienstAuftrag({ id: uid(), kundeId: ag.id, meldung: meldungText(d), prio: d.prio, ort: einsatzort(d), ansprechpartner: d.endkundeName || '', telefon: d.telefon || '', termin: null, jetzt });
    if (d.auftragsnummer) p.titel = `${String(d.auftragsnummer).slice(0, 30)}: ${p.titel}`.slice(0, 120);
    Object.assign(p, partnerFelder(d, { quelle: x.quelleArt || (x.original ? 'text' : 'ki'), datei: x.datei || '', jetzt, endkundeId }));
    p.partner.qualifikation = String(d.quali || '').trim().slice(0, 120);
    await speichereProjekt(p);
    st.angelegt[i] = p.id;
    toast('Auftrag angelegt', 'ok');
    route();
  } catch (err) { toast(err.message, 'fehler'); }
}

async function piTourVorschlag(i, pid) {
  const box = view.querySelector(`#pi-tour-${i}`);
  if (!box) return;
  const p = await store.get('projekte', pid);
  let ma = [];
  try { ma = (await tafel.mitarbeiter()).filter((m) => !m.ausgeschieden); } catch { /* ohne Team */ }
  const tag = p.partner?.wunschtermin || heuteIso();
  if (!ma.length) { box.innerHTML = `<p class="mute klein">Kein Team hinterlegt – Einsatz direkt in der <a href="#/plantafel">Plantafel</a> einplanen.</p>`; return; }
  const projekte = await store.list('projekte');
  const ziel = p.ort ? geoGemerkt(p.ort) || null : null;
  const kandidaten = ma.map((m) => {
    const heute = projekte.flatMap((x) => (x.termine || []).filter((t) => t.datum === tag && ((t.mitarbeiterIds || x.mitarbeiterIds || []).includes(m.id))).map(() => x));
    const letzter = [...heute].reverse().find((x) => x.ort && geoGemerkt(x.ort));
    return { id: m.id, name: m.name, qualifikationen: String(m.qualifikationen || '').split(/[,;\n]/).map((q) => q.trim()).filter(Boolean), termine: heute.length, letzterOrt: letzter ? geoGemerkt(letzter.ort) : (m.adresse ? geoGemerkt(m.adresse) : null) };
  });
  const tv = betrieb.tourGrenzen || {};
  const v = tourVorschlag({ ziel, kandidaten, benoetigt: p.partner?.qualifikation ? [p.partner.qualifikation] : [], maxTermine: Number(tv.maxTermine) || 8, maxKm: Number(tv.maxKm) || 250 });
  box.innerHTML = `<div class="label" style="margin-top:10px">Tourenvorschlag für ${esc(formatDatum(tag))}</div>
    <div class="karte">${v.slice(0, 5).map((k, j) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${j === 0 && k.passt ? '⭐ ' : ''}${esc(k.name)}${k.passt ? '' : ' <span class="marke warn">passt nicht</span>'}</span><span class="zeile-sub">${esc(k.gruende.join(' · '))}</span></span></div>`).join('')}</div>
    <p class="mute klein">Grenzen: höchstens ${Number(tv.maxTermine) || 8} Termine und ${Number(tv.maxKm) || 250} km je Tag (Einstellung in der Tourenplanung). Entfernungen sind Schätzungen (Luftlinie × 1,3).</p>
    <a class="btn sekundaer block" href="#/tour">🧭 Zur Tourenplanung</a>`;
}

const TOUR_EINST = 'kk-tour';

const tourZustand = { tag: null, zeile: null, reihenfolge: null, neueZeiten: false, lauf: 0 };

function tourEinst() {
  try { return { start: '', beginn: '07:30', rueckkehr: true, ...JSON.parse(localStorage.getItem(TOUR_EINST) || '{}') }; } catch { return { start: '', beginn: '07:30', rueckkehr: true }; }
}

function tourEinstSetzen(u) { try { localStorage.setItem(TOUR_EINST, JSON.stringify({ ...tourEinst(), ...u })); } catch { /* privat */ } }

const fahrtText = (f) => (f ? `${String(f.km).replace('.', ',')} km · ca. ${f.minuten} Min.` : 'Fahrt unbekannt');

export async function renderTour() {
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
        <div class="reihe">
          <label class="feld"><span>Max. km je Tag</span><input name="maxKm" type="number" min="10" max="2000" value="${esc(String(betrieb.tourGrenzen?.maxKm || 250))}"></label>
          <label class="feld"><span>Max. Termine je Tag</span><input name="maxTermine" type="number" min="1" max="30" value="${esc(String(betrieb.tourGrenzen?.maxTermine || 8))}"></label>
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
    ${z.km > (Number(betrieb.tourGrenzen?.maxKm) || 250) ? `<p class="hinweis-band warn" id="tour-grenze-km">⚠ Die Tour ist mit ${esc(String(z.km).replace('.', ','))} km länger als die eingestellten ${esc(String(Number(betrieb.tourGrenzen?.maxKm) || 250))} km je Tag.</p>` : ''}
    ${reihe.length > (Number(betrieb.tourGrenzen?.maxTermine) || 8) ? `<p class="hinweis-band warn" id="tour-grenze-termine">⚠ ${reihe.length} Termine – mehr als die eingestellten ${esc(String(Number(betrieb.tourGrenzen?.maxTermine) || 8))} je Tag.</p>` : ''}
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
            <span class="zeile-sub">${esc([p.kunde, p.adresse || 'ohne Adresse'].filter(Boolean).join(' · '))}${p.adresse && !p.geo && geoGemerkt(p.adresse) === null ? ' · <b>nicht auf der Karte gefunden</b>' : ''}</span>${p.zugang ? `<span class="zeile-sub tour-zugang">🚪 ${esc(p.zugang)}</span>` : ''}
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
    const g = { maxKm: Math.min(2000, Math.max(10, Number(f.maxKm.value) || 250)), maxTermine: Math.min(30, Math.max(1, Number(f.maxTermine.value) || 8)) };
    if (g.maxKm !== betrieb.tourGrenzen?.maxKm || g.maxTermine !== betrieb.tourGrenzen?.maxTermine) speichereBetrieb({ tourGrenzen: g }).catch((err) => toast(err.message, 'fehler'));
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

export async function renderVertraege() {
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

const SUB_STATUS = {
  gueltig: ['ok', 'Freistellung gültig'], laeuftAb: ['gelb', 'Freistellung läuft ab'], abgelaufen: ['rot', 'Freistellung abgelaufen'],
  fehlt: ['rot', 'Keine Freistellung'], nochNicht: ['gelb', 'Freistellung noch nicht gültig'],
};

export async function renderSubunternehmer() {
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

export async function renderSchaeden() {
  const projekte = await store.list('projekte').catch(() => []);
  const alle = alleSchaeden(projekte);
  const offen = alle.filter(({ s }) => !['abgeschlossen', 'reguliert'].includes(s.status));
  const zeile = ({ s, projekt }) => `<button type="button" class="zeile ${s.status === 'gemeldet' ? 'warn-zeile' : ''}" data-schaden="${esc(projekt.id)}|${esc(s.id)}"><span class="aufgabe-icon" aria-hidden="true">${SCHADEN_ICON[s.art] || '💥'}</span>
    <span class="zeile-main"><span class="zeile-titel">${esc(s.was)} <span class="marke ${s.status === 'gemeldet' ? 'warn' : ['reguliert', 'abgeschlossen'].includes(s.status) ? 'ok' : ''}">${esc(SCHADEN_STATUS_NAME[s.status])}</span></span>
    <span class="zeile-sub">${esc(formatDatum(s.datum))} · ${esc(anzeigeTitel(projekt))} · ${esc(s.gemeldetVon)}${s.kosten ? ` · ${esc(formatEuro(s.kosten))}` : ''}${s.personen ? ' · ⚠ Personen' : ''}</span></span><span class="pfeil">›</span></button>`;
  view.innerHTML = `${kopf({ zurueck: '#/' })}
    <h1 class="h1">💥 Schäden & Versicherung</h1>
    <p class="mute">Schadensmeldungen der Mitarbeiter (beim Kunden, am Fahrzeug, am Werkzeug) mit Fotos und Hergang. Status führen, Kosten auf den Auftrag buchen, Meldung an die Versicherung als PDF-Entwurf.</p>
    ${offen.length ? `<h2 class="h2">Offen <small>${offen.length}</small></h2><div class="karte" id="sd-offen">${offen.map(zeile).join('')}</div>` : '<div class="leer"><div class="leer-icon">✅</div><p>Keine offenen Schäden.</p></div>'}
    ${alle.length > offen.length ? `<h2 class="h2">Erledigt</h2><div class="karte">${alle.filter((x) => !offen.includes(x)).slice(0, 30).map(zeile).join('')}</div>` : ''}
    <p class="mute klein">${esc(SCHADEN_HINWEIS)}</p>`;
  view.querySelectorAll('[data-schaden]').forEach((b) => b.addEventListener('click', () => {
    const [pid, sid] = b.dataset.schaden.split('|');
    const p = projekte.find((x) => x.id === pid);
    const s = (p?.schaeden || []).find((x) => x.id === sid);
    if (p && s) schadenSheet(p, s);
  }));
}

async function schadenSheet(p, sd) {
  const kunde = p.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
  const s = sheet(`<h3>${SCHADEN_ICON[sd.art] || '💥'} ${esc(sd.was)}</h3>
    <p class="mute" style="margin-top:-6px">${esc(anzeigeTitel(p))} · gemeldet von ${esc(sd.gemeldetVon)} · ${esc(formatDatum(sd.datum))}${sd.uhrzeit ? ` ${esc(sd.uhrzeit)} Uhr` : ''}</p>
    ${sd.personen ? `<p class="hinweis-band">${esc(PERSON_HINWEIS)}</p>` : ''}
    <div class="karte">
      <div class="zeile"><span class="zeile-main"><span class="zeile-sub">Hergang</span><span class="zeile-titel" style="white-space:pre-wrap">${esc(sd.hergang)}</span></span></div>
      ${sd.fahrzeugName ? `<div class="zeile"><span class="zeile-main"><span class="zeile-sub">Fahrzeug</span><span class="zeile-titel">${esc(sd.fahrzeugName)}</span></span></div>` : ''}
      ${sd.gegner ? `<div class="zeile"><span class="zeile-main"><span class="zeile-sub">Beteiligte</span><span class="zeile-titel">${esc(sd.gegner)}</span></span></div>` : ''}
      ${sd.zeugen ? `<div class="zeile"><span class="zeile-main"><span class="zeile-sub">Zeugen</span><span class="zeile-titel">${esc(sd.zeugen)}</span></span></div>` : ''}
      <div class="zeile"><span class="zeile-main"><span class="zeile-sub">Kunde informiert</span><span class="zeile-titel">${sd.kundeInformiert ? 'ja' : 'nein'}</span></span></div>
    </div>
    ${sd.fotos?.length ? `<div class="auslage-fotos">${sd.fotos.map((f) => `<a href="${esc(f.url)}" target="_blank" rel="noopener"><img src="${esc(f.url)}" alt="Schadenfoto" loading="lazy"></a>`).join('')}</div>` : ''}
    <form id="sd-f" class="stack" style="margin-top:12px">
      <label class="feld"><span>Status</span><select name="status">${SCHADEN_STATUS.map(([k, t]) => `<option value="${k}" ${sd.status === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <div class="reihe"><label class="feld"><span>Schadenhöhe (€)</span><input name="kosten" inputmode="decimal" value="${sd.kosten ? esc(String(sd.kosten).replace('.', ',')) : ''}"></label>
        <label class="feld"><span>Von Versicherung erstattet (€)</span><input name="regulierung" inputmode="decimal" value="${sd.regulierung ? esc(String(sd.regulierung).replace('.', ',')) : ''}"></label></div>
      <label class="feld"><span>Schaden-Nr. der Versicherung</span><input name="versicherungNr" value="${esc(sd.versicherungNr || '')}" maxlength="60"></label>
      <label class="feld"><span>Notiz</span><textarea name="notiz" rows="2" maxlength="1000">${esc(sd.notiz || '')}</textarea></label>
      <label class="check"><input type="checkbox" name="kostenBuchen" ${p.einkaeufe?.some((e) => e.id === `schaden-${sd.id}`) ? 'checked' : ''}> Eigenanteil als Kosten in die Nachkalkulation des Auftrags</label>
      <button class="btn block" type="submit">Speichern</button>
      <button type="button" class="btn sekundaer block" id="sd-pdf">📄 Meldung an die Versicherung (Entwurf)</button>
      <p class="mute klein">${esc(SCHADEN_HINWEIS)}</p></form>`);
  s.querySelector('#sd-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      const aktuell = (await store.get('projekte', p.id)) || p;
      let neu = schadenAendern(aktuell, sd.id, d, { heute: heuteIso(), wer: meinName() });
      const x = neu.schaeden.find((y) => y.id === sd.id);
      const ohne = (neu.einkaeufe || []).filter((e) => e.id !== `schaden-${sd.id}`);
      const e = d.kostenBuchen ? schadenEinkauf(x) : null;
      neu = { ...neu, einkaeufe: e ? [...ohne, einkaufEintrag(e)] : ohne };
      await speichereProjekt(neu);
      schliesseSheet();
      toast('Gespeichert', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#sd-pdf').addEventListener('click', () => {
    const vers = versicherungFuerSchaden(betrieb.betriebsvertraege || [], sd.art, heuteIso());
    const betriebV = vers ? { ...betrieb, versicherungsnummer: vers.vertragsnummer || betrieb.versicherungsnummer, versicherung: vers.anbieter || betrieb.versicherung } : betrieb;
    const text = versicherungText(sd, { betrieb: betriebV, projekt: anzeigeTitel(p), kunde: kunde ? kundenName(kunde) : '', ort: [kunde?.strasse, [kunde?.plz, kunde?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') });
    const zeilen = text.split('\n');
    pdfSheet({
      titel: 'Schadenmeldung (Entwurf)', untertitel: sd.was, kunde: null,
      erzeuge: async () => (await import('../pdf.js')).briefPdf({
        betrieb, empfaenger: { firma: betriebV.versicherung || 'Betriebshaftpflicht-Versicherung' }, info: [['Datum', formatDatum(heuteIso())], ['Schadentag', formatDatum(sd.datum)]],
        betreff: zeilen[0], anrede: 'Sehr geehrte Damen und Herren,', absaetze: ['wir melden folgenden Schaden:', ...zeilen.slice(1, -1), 'Fotos und weitere Unterlagen senden wir Ihnen gern zu.', zeilen.at(-1)],
        gruss: ['Mit freundlichen Grüßen', betrieb.inhaber || betrieb.firmenname || ''], dateiname: `Schadenmeldung_${sd.datum}.pdf`, hinweis: 'Entwurf aus Crafturio – vor dem Versand prüfen und ergänzen.',
      }),
      mail: { betreff: `Schadenmeldung ${sd.datum}: ${sd.was}`, text: `Sehr geehrte Damen und Herren,\n\nanbei unsere Schadenmeldung vom ${formatDatum(sd.datum)}.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname || ''}` },
    });
  });
}

export async function renderEntsorgung() {
  const jahr = renderEntsorgung.jahr || heuteIso().slice(0, 4);
  const projekte = (await store.list('projekte')).filter((p) => !p._geloescht);
  const j = entsorgungJahr(projekte, jahr);
  view.innerHTML = `${kopf({ zurueck: '#/' })}
    <h1 class="h1">♻️ Entsorgung & Schrott</h1>
    <p class="mute">Mengen, Kosten und Erlöse je Auftrag – erfasst im Projekt unter „Baustelle“ oder von den Monteuren in der App („Schrott abgegeben“ mit Foto vom Wiegeschein).</p>
    <div class="chips-wrap">${[0, 1, 2].map((i) => String(Number(heuteIso().slice(0, 4)) - i)).map((y) => `<button type="button" class="chip ${y === jahr ? '' : 'grau'}" data-ent-jahr="${y}">${y}</button>`).join('')}</div>
    <div class="kacheln" style="margin-top:10px"><div class="kachel"><span class="kachel-titel">Kosten</span><b>${esc(formatEuro(j.kosten))}</b></div><div class="kachel"><span class="kachel-titel">Erlöse</span><b>${esc(formatEuro(j.erloes))}</b></div><div class="kachel"><span class="kachel-titel">Einträge</span><b>${j.eintraege.length}</b></div></div>
    ${j.ohneNachweis ? `<p class="hinweis-band">⚠ ${j.ohneNachweis} Einträge (Elektroaltgeräte, Leuchtmittel, Batterien) ohne Nachweis-Nr. oder Foto.</p>` : ''}
    ${j.mengen.length ? `<h2 class="h2">Mengen ${esc(jahr)}</h2><div class="karte">${j.mengen.map((m) => `<div class="zeile"><span class="aufgabe-icon" aria-hidden="true">${ENTSORGUNG_ICON[m.art]}</span><span class="zeile-main"><span class="zeile-titel">${esc(ENTSORGUNG_NAME[m.art])}</span></span><b>${esc(String(m.menge).replace('.', ','))} ${esc(m.einheit)}</b></div>`).join('')}</div>` : ''}
    ${j.eintraege.length ? `<h2 class="h2">Einträge</h2><div class="karte" id="ent-liste">${j.eintraege.slice(0, 100).map(({ x, p }) => `<a class="zeile" href="#/p/${encodeURIComponent(p.id)}"><span class="aufgabe-icon" aria-hidden="true">${ENTSORGUNG_ICON[x.art]}</span><span class="zeile-main"><span class="zeile-titel">${esc(String(x.menge).replace('.', ','))} ${esc(x.einheit)} ${esc(ENTSORGUNG_NAME[x.art])}</span><span class="zeile-sub">${esc(formatDatum(x.datum))} · ${esc(anzeigeTitel(p))}${x.entsorger ? ` · ${esc(x.entsorger)}` : ''}${x.kosten ? ` · ${esc(formatEuro(x.kosten))}` : ''}${x.erloes ? ` · +${esc(formatEuro(x.erloes))}` : ''}</span></span><span class="pfeil">›</span></a>`).join('')}</div>
      <button type="button" class="btn sekundaer block" id="ent-csv" style="margin-top:10px">CSV fürs Jahr</button>` : '<div class="leer"><div class="leer-icon">♻️</div><p>Noch nichts erfasst.</p></div>'}
    <p class="mute klein">${esc(ENTSORGUNG_HINWEIS)}</p>`;
  view.querySelectorAll('[data-ent-jahr]').forEach((b) => b.addEventListener('click', () => { renderEntsorgung.jahr = b.dataset.entJahr; route(); }));
  view.querySelector('#ent-csv')?.addEventListener('click', async () => {
    try { await plattform.speichere(new Blob([`\ufeff${entsorgungCsv(j.eintraege, anzeigeTitel)}`], { type: 'text/csv;charset=utf-8' }), `Entsorgung_${jahr}.csv`); } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
  });
}

export async function renderReparaturen() {
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
  const heute = heuteIso();
  const u = reparaturUebersicht(projekte, heute);
  const kName = (id) => { const k = kunden.find((x) => x.id === id); return k ? kundenName(k) : ''; };
  const zeile = (p) => `<a class="zeile" href="#/p/${encodeURIComponent(p.id)}"><span class="aufgabe-icon" aria-hidden="true">${REP_STATUS[p.reparatur.status].icon}</span><span class="zeile-main"><span class="zeile-titel">${esc(p.reparatur.nr)} · ${esc(p.reparatur.geraet)}</span><span class="zeile-sub">${esc([kName(p.kundeId), REP_STATUS[p.reparatur.status].name, p.reparatur.fertigBis && p.reparatur.status !== 'fertig' ? `bis ${formatDatum(p.reparatur.fertigBis)}` : '', p.reparatur.status === 'fertig' && p.reparatur.fertigAm ? `fertig seit ${formatDatum(p.reparatur.fertigAm)}` : ''].filter(Boolean).join(' · '))}</span></span>${u.ueberfaellig.includes(p) || u.liegen.includes(p) ? '<span class="marke warn">!</span>' : ''}<span class="pfeil">›</span></a>`;
  view.innerHTML = `${kopf({ zurueck: '#/' })}
    <h1 class="h1">🛠 Reparaturannahme</h1>
    <p class="mute">Geräte in der Werkstatt annehmen – mit Fehler, Zubehör, Kostengrenze und Unterschrift. Abgerechnet wird wie bei jedem Auftrag über die Positionen.</p>
    <button type="button" class="btn block" id="rep-neu">＋ Gerät annehmen</button>
    <div class="kacheln" style="margin-top:12px">${REP_REIHE.filter((s) => s !== 'abgeholt').map((s) => `<div class="kachel"><span class="kachel-titel">${REP_STATUS[s].icon} ${esc(REP_STATUS[s].name)}</span><b>${u.je[s].length}</b></div>`).join('')}</div>
    <h2 class="h2">In der Werkstatt <small>${u.offen.length || ''}</small></h2>
    ${u.offen.length ? `<div class="karte" id="rep-liste">${u.offen.sort((a, b) => REP_REIHE.indexOf(b.reparatur.status) - REP_REIHE.indexOf(a.reparatur.status)).map(zeile).join('')}</div>` : '<p class="mute">Keine Geräte in der Werkstatt.</p>'}
    ${u.abgeholt.length ? `<h2 class="h2">Zuletzt abgeholt</h2><div class="karte">${u.abgeholt.sort((a, b) => String(b.reparatur.abgeholtAm).localeCompare(String(a.reparatur.abgeholtAm))).slice(0, 10).map(zeile).join('')}</div>` : ''}
    <p class="mute klein">${esc(REP_HINWEIS)}</p>`;
  view.querySelector('#rep-neu').addEventListener('click', () => repNeuSheet(kunden, projekte));
}

function repNeuSheet(kunden, projekte) {
  const namen = kunden.filter((k) => !k._geloescht).map((k) => ({ k, n: `${kundenName(k)}${k.ort ? ` (${k.ort})` : ''}` })).sort((a, b) => a.n.localeCompare(b.n, 'de'));
  const s = sheet(`<h3>🛠 Gerät annehmen</h3>
    <form id="rep-f" class="stack">
      <label class="feld"><span>Kunde</span><input name="kunde" list="rep-kunden" autocomplete="off" placeholder="Name eingeben …" required><datalist id="rep-kunden">${namen.map((x) => `<option value="${esc(x.n)}">`).join('')}</datalist></label>
      <div id="rep-neukunde" hidden><p class="mute klein">Neuer Kunde – wird angelegt.</p><div class="reihe"><label class="feld"><span>Telefon</span><input name="kTelefon" type="tel"></label><label class="feld"><span>E-Mail</span><input name="kEmail" type="email"></label></div></div>
      <div class="reihe"><label class="feld"><span>Gerät</span><input name="geraet" required maxlength="120" placeholder="z. B. Bohrhammer, Kaffeevollautomat"></label><label class="feld"><span>Hersteller / Typ</span><input name="hersteller" maxlength="80"></label></div>
      <label class="feld"><span>Serien-Nr.</span><input name="seriennr" maxlength="60"></label>
      <label class="feld"><span>Fehler laut Kunde</span><textarea name="fehler" rows="3" required placeholder="z. B. geht beim Einschalten aus, FI löst aus"></textarea></label>
      <label class="feld"><span>Zubehör</span><input name="zubehoer" maxlength="300" placeholder="z. B. Koffer, Ladegerät, 2 Akkus"></label>
      <label class="feld"><span>Zustand / Schäden</span><input name="zustand" maxlength="300" placeholder="z. B. Gehäuse zerkratzt"></label>
      <div class="reihe"><label class="feld"><span>Kostengrenze (€ brutto)</span><input name="kostengrenze" inputmode="decimal" placeholder="z. B. 150"></label><label class="feld"><span>Fertig bis ca.</span><input type="date" name="fertigBis" value="${esc(plusTageIso(heuteIso(), 7))}"></label></div>
      <label class="check"><input type="checkbox" name="kva"> Kostenvoranschlag vor der Reparatur</label>
      <label class="check"><input type="checkbox" name="unterschreiben" checked> Kunde unterschreibt den Annahmeschein</label>
      <button class="btn block" type="submit">Annehmen</button>
      <p class="mute klein">${esc(REP_HINWEIS)}</p>
    </form>`);
  const form = s.querySelector('#rep-f');
  const gefunden = () => namen.find((x) => x.n === form.kunde.value.trim())?.k || kunden.find((k) => kundenName(k).toLowerCase() === form.kunde.value.trim().toLowerCase()) || null;
  form.kunde.addEventListener('input', () => { s.querySelector('#rep-neukunde').hidden = !form.kunde.value.trim() || !!gefunden(); });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(form);
    try {
      let k = gefunden();
      if (!k) {
        const name = String(d.kunde || '').trim();
        if (name.length < 2) throw new Error('Bitte den Namen des Kunden eingeben.');
        const teile = name.split(/\s+/);
        k = await speichereKunde({ id: uid(), vorname: teile.length > 1 ? teile.slice(0, -1).join(' ') : '', nachname: teile.at(-1), telefon: d.kTelefon || '', email: d.kEmail || '' });
      }
      const probe = reparaturAnnahme(d, { id: 'x', kundeId: k.id, heute: heuteIso() });
      let unterschrift = null;
      if (d.unterschreiben) {
        unterschrift = await unterschreibenLassen({ titel: 'Annahmeschein', text: `Ich gebe das Gerät „${probe.reparatur.geraet}“ zur Reparatur ab${probe.reparatur.kostengrenze ? ` und stimme einer Reparatur bis ${formatEuro(probe.reparatur.kostengrenze)} ohne Rückfrage zu` : ''}.`, name: kundenName(k) });
        if (!unterschrift) return;
      }
      const p = reparaturAnnahme({ ...d, unterschrift }, { id: uid(), nr: naechsteRepNr(projekte, heuteIso()), kundeId: k.id, heute: heuteIso(), von: meinName() });
      await speichereProjekt({ ...p, ergebnis: { betreff: p.titel, positionen: [] } });
      schliesseSheet(); toast(`Angenommen: ${p.reparatur.nr}`, 'ok');
      geheZu(`#/p/${encodeURIComponent(p.id)}`);
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderDguv() {
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
  const aktiv = projekte.filter((p) => !p._geloescht);
  const heute = heuteIso();
  const kName = (id) => { const k = kunden.find((x) => x.id === id); return k ? kundenName(k) : 'Kunde'; };
  const offen = aktiv.flatMap((p) => (p.geraetepruefungen || []).filter((gp) => !gp.abgeschlossen).map((gp) => ({ p, gp })));
  const faellig = faelligeGeraetepruefungen(aktiv, { heute, tage: 60 });
  const mitGeraeten = [...new Set(aktiv.filter((p) => (p.geraetepruefungen || []).some((gp) => (gp.geraete || []).length)).map((p) => p.kundeId).filter(Boolean))]
    .map((id) => ({ id, name: kName(id), geraete: geraeteDesKunden(aktiv, id) })).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  view.innerHTML = `${kopf({ zurueck: '#/' })}
    <h1 class="h1">🔌 Geräteprüfung beim Kunden</h1>
    <p class="mute">Ortsveränderliche Geräte prüfen (DGUV Vorschrift 3, DIN EN 50699 / VDE 0702): Geräteliste je Kunde, Messwerte vor Ort – auch durch die Monteure in der App –, Prüfplaketten, Protokoll und Abrechnung nach Stückzahl.</p>
    <button type="button" class="btn block" id="dg-neu">＋ Neue Geräteprüfung beim Kunden</button>
    <button type="button" class="btn sekundaer block" id="dg-kosten" style="margin-top:8px">🧮 Prüfkosten kalkulieren (Sammelprüfung)</button>
    ${offen.length ? `<h2 class="h2">In Arbeit <small>${offen.length}</small></h2><div class="karte" id="dg-offen">${offen.map(({ p, gp }) => { const z = bewerteGeraetepruefung(gp); return `<a class="zeile" href="#/p/${encodeURIComponent(p.id)}/geraete/${encodeURIComponent(gp.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(kName(p.kundeId))}${gp.bereich ? ` · ${esc(gp.bereich)}` : ''}</span><span class="zeile-sub">${esc(formatDatum(gp.datum))} · ${(gp.geraete || []).length} Geräte · ${z.ok} bestanden · ${z.mangel} Mangel · ${z.offen} offen${(p.mitarbeiterIds || []).length ? ' · Monteur zugewiesen' : ''}</span></span><span class="pfeil">›</span></a>`; }).join('')}</div>` : ''}
    ${faellig.length ? `<h2 class="h2">Fällig in 60 Tagen <small>${faellig.length}</small></h2><div class="karte">${faellig.map((f) => `<button type="button" class="zeile" data-wieder="${esc(f.projekt.id)}" data-gp="${esc(f.gp.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(kName(f.projekt.kundeId))}${f.gp.bereich ? ` · ${esc(f.gp.bereich)}` : ''}</span><span class="zeile-sub">nächste Prüfung ${esc(formatDatum(f.naechste))} · ${(f.gp.geraete || []).length} Geräte</span></span>${f.ueberfaellig ? '<span class="marke rot">überfällig</span>' : ''}<span class="btn klein">Neu prüfen</span></button>`).join('')}</div>` : ''}
    <h2 class="h2">Kunden mit Geräten <small>${mitGeraeten.length || ''}</small></h2>
    ${mitGeraeten.length ? `<div class="karte">${mitGeraeten.map((k) => { const mangel = k.geraete.filter((g) => g.status === 'mangel').length; return `<button type="button" class="zeile" data-kunde="${esc(k.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(k.name)}</span><span class="zeile-sub">${k.geraete.length} Geräte${mangel ? ` · ${mangel} nicht bestanden` : ''}</span></span><span class="pfeil">›</span></button>`; }).join('')}</div>` : '<p class="mute">Noch keine Geräteprüfungen.</p>'}`;
  view.querySelector('#dg-neu').addEventListener('click', () => dguvNeuSheet(kunden, aktiv, null));
  view.querySelector('#dg-kosten').addEventListener('click', () => pruefkostenSheet(kunden));
  view.querySelectorAll('[data-wieder]').forEach((b) => b.addEventListener('click', () => {
    const p = aktiv.find((x) => x.id === b.dataset.wieder);
    dguvNeuSheet(kunden, aktiv, { kundeId: p.kundeId, gp: p.geraetepruefungen.find((g) => g.id === b.dataset.gp) });
  }));
  view.querySelectorAll('[data-kunde]').forEach((b) => b.addEventListener('click', () => {
    const k = mitGeraeten.find((x) => x.id === b.dataset.kunde);
    sheet(`<h3>🔌 ${esc(k.name)}</h3><p class="mute" style="margin-top:-8px">${k.geraete.length} Geräte, jeweils letzter Prüfstand</p>
      <div class="karte">${k.geraete.map((x) => `<a class="zeile" href="#/p/${encodeURIComponent(x.projektId)}/geraete/${encodeURIComponent(x.gpId)}"><span class="zeile-main"><span class="zeile-titel">${esc(x.geraet.nr ? `${x.geraet.nr} · ` : '')}${esc(x.geraet.bezeichnung || 'Gerät')}</span><span class="zeile-sub">${esc([x.bereich, x.geraet.standort, formatDatum(x.datum), x.geraet.plakette ? `Plakette ${x.geraet.plakette}` : ''].filter(Boolean).join(' · '))}</span></span><span class="marke ${x.status === 'ok' ? 'ok' : x.status === 'mangel' ? 'rot' : 'grau'}">${esc({ ok: 'bestanden', mangel: 'Mangel', offen: 'offen', fehlt: 'fehlt' }[x.status])}</span></a>`).join('')}</div>`);
  }));
}

function pruefkostenSheet(kunden) {
  const pr = betrieb.geraetePreise || {};
  const namen = kunden.filter((k) => !k._geloescht).map((k) => ({ k, n: `${kundenName(k)}${k.ort ? ` (${k.ort})` : ''}` })).sort((a, b) => a.n.localeCompare(b.n, 'de'));
  const s = sheet(`<h3>🧮 Prüfkosten kalkulieren</h3>
    <p class="mute klein" style="margin-top:-6px">Für Angebote über viele Betriebsmittel: Zeit je Gerät × Stundensatz, dazu Plaketten, Einrichten und Anfahrt.</p>
    <form id="pk-f" class="stack">
      <div class="reihe"><label class="feld"><span>Anzahl Geräte</span><input name="anzahl" type="number" min="1" max="100000" required value="264"></label>
        <label class="feld"><span>Minuten je Gerät</span><input name="minutenJeGeraet" inputmode="decimal" required value="${esc(String(pr.minuten || 5))}"></label></div>
      <div class="reihe"><label class="feld"><span>Stundensatz (€ netto)</span><input name="stundensatz" inputmode="decimal" required value="${esc(String(betrieb.stundensatz || ''))}"></label>
        <label class="feld"><span>Plakette je Gerät (€)</span><input name="plakettePreis" inputmode="decimal" value="${esc(String(pr.plakette || ''))}"></label></div>
      <div class="reihe"><label class="feld"><span>Einrichten / Protokoll (€)</span><input name="pauschale" inputmode="decimal" value="${esc(String(pr.pauschale || ''))}"></label>
        <label class="feld"><span>Anfahrt (€)</span><input name="anfahrt" inputmode="decimal" value=""></label></div>
      <div id="pk-ergebnis" class="karte" style="padding:10px"></div>
      <label class="feld"><span>Kunde fürs Angebot</span><input name="kunde" list="pk-kunden" autocomplete="off"><datalist id="pk-kunden">${namen.map((x) => `<option value="${esc(x.n)}">`).join('')}</datalist></label>
      <button class="btn block" type="submit">Als Angebot anlegen</button>
    </form>`);
  const form = s.querySelector('#pk-f');
  const rechne = () => {
    const box = s.querySelector('#pk-ergebnis');
    try {
      const k = pruefkosten(formularDaten(form));
      box.innerHTML = `<b id="pk-gesamt">${esc(formatEuro(k.gesamt))} netto</b><br><span class="mute klein">${esc(formatEuro(k.jeGeraet))} je Gerät · ${esc(formatMenge(k.stunden))} Std. Prüfzeit${k.plaketten ? ` · Plaketten ${esc(formatEuro(k.plaketten))}` : ''}</span>`;
      return k;
    } catch (err) { box.innerHTML = `<span class="mute">${esc(err.message)}</span>`; return null; }
  };
  form.addEventListener('input', rechne);
  rechne();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const k = rechne();
    if (!k) return;
    const d = formularDaten(form);
    const kunde = namen.find((x) => x.n === String(d.kunde || '').trim())?.k || null;
    const titel = `Prüfung ortsveränderlicher Geräte (${d.anzahl} Stück)`;
    const ort = kunde ? [kunde.strasse, [kunde.plz, kunde.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '';
    const kosten = pruefkosten(d, { neueId: uid });
    const neu = { ...neuesProjekt({ id: uid(), beschreibung: titel, ort }), titel, kundeId: kunde?.id || '', status: 'kalkuliert', selbstErstellt: true, ergebnis: { betreff: titel, einleitung: '', positionen: kosten.positionen } };
    await speichereProjekt(neu);
    beiSheetZu(null);
    schliesseSheet();
    toast('Angebot angelegt', 'ok');
    geheZu(`#/p/${encodeURIComponent(neu.id)}`);
  });
}

async function dguvNeuSheet(kunden, projekte, vorgabe) {
  let ma = [];
  try { ma = (await tafel.mitarbeiter()).filter((m) => !m.ausgeschieden); } catch { /* ohne Team */ }
  const namen = kunden.filter((k) => !k._geloescht).map((k) => ({ k, n: `${kundenName(k)}${k.ort ? ` (${k.ort})` : ''}` })).sort((a, b) => a.n.localeCompare(b.n, 'de'));
  const vk = vorgabe ? namen.find((x) => x.k.id === vorgabe.kundeId) : null;
  const s = sheet(`<h3>🔌 Neue Geräteprüfung</h3>
    <form id="dg-f" class="stack">
      <label class="feld"><span>Kunde</span><input name="kunde" list="dg-kunden" autocomplete="off" required value="${esc(vk?.n || '')}"><datalist id="dg-kunden">${namen.map((x) => `<option value="${esc(x.n)}">`).join('')}</datalist></label>
      <div class="reihe"><label class="feld"><span>Bereich / Standort</span><input name="bereich" value="${esc(vorgabe?.gp?.bereich || '')}" placeholder="z. B. Büro 1. OG"></label><label class="feld"><span>Prüfdatum</span><input type="date" name="datum" value="${esc(heuteIso())}"></label></div>
      ${ma.length ? `<div class="label">Wer prüft vor Ort? (sieht die Geräteliste in der App)</div><div class="chips-wrap">${ma.map((m) => `<label class="chip-radio"><input type="checkbox" name="ma_${esc(m.id)}"><span>${esc(m.name)}</span></label>`).join('')}</div>` : ''}
      <p class="mute klein">${vorgabe?.gp ? `${(vorgabe.gp.geraete || []).length} Geräte aus der letzten Prüfung werden übernommen.` : 'Gibt es beim Kunden schon eine Prüfung, werden die Geräte übernommen.'}</p>
      <button class="btn block" type="submit">Anlegen</button>
    </form>`);
  s.querySelector('#dg-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const d = formularDaten(form);
    const k = namen.find((x) => x.n === String(d.kunde).trim())?.k || kunden.find((x) => kundenName(x).toLowerCase() === String(d.kunde).trim().toLowerCase());
    if (!k) { toast('Bitte einen vorhandenen Kunden wählen.', 'fehler'); return; }
    const vorlage = vorgabe?.gp || fruehereGeraetepruefungen(projekte, { kundeId: k.id }).find((x) => !d.bereich || String(x.gp.bereich).toLowerCase() === String(d.bereich).toLowerCase())?.gp || null;
    const gp = neueGeraetepruefung({ id: uid(), datum: d.datum || heuteIso(), pruefer: betrieb.inhaber || '', bereich: d.bereich, vorlage, idFn: uid });
    const maIds = Object.keys(d).filter((x) => x.startsWith('ma_') && d[x]).map((x) => x.slice(3));
    const titel = `Geräteprüfung DGUV V3${d.bereich ? ` – ${d.bereich}` : ''}`;
    const p = { id: uid(), kundeId: k.id, titel, beschreibung: 'Prüfung ortsveränderlicher elektrischer Geräte', status: 'angenommen', ort: [k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '), fragen: [], frageIndex: 0, antworten: [], termine: [], mitarbeiterIds: maIds, ergebnis: { betreff: titel, positionen: [] }, geraetepruefungen: [gp], erstelltAm: new Date().toISOString() };
    await speichereProjekt(p);
    if (maIds.length && teamZugangMoeglich()) pushMelde('einplanung', { titel: `🔌 Geräteprüfung: ${kundenName(k)}`, text: [d.bereich, formatDatum(gp.datum)].filter(Boolean).join(' · '), url: '#/', mitarbeiterIds: maIds });
    schliesseSheet();
    geheZu(`#/p/${encodeURIComponent(p.id)}/geraete/${encodeURIComponent(gp.id)}`);
  });
}

export async function renderCockpit() {
  if (mitarbeiterModus) { view.innerHTML = `${kopf()}<p class="leer">Nur für Chef und Büro.</p>`; return; }
  const [projekte, kunden, zeiten, belege, bestellungen] = await Promise.all([
    store.list('projekte'), store.list('kunden'), zeitQuelle.liste().catch(() => []), store.list('belege').catch(() => []), store.list('bestellungen').catch(() => []),
  ]);
  const liste = cockpitUebersicht(projekte, { betrieb, zeiten, belege, bestellungen });
  const e = (x) => esc(formatEuro(x));
  const summe = (f) => liste.reduce((n, c) => n + f(c), 0);
  const zahl = { rot: liste.filter((c) => c.ampel === 'rot').length, gelb: liste.filter((c) => c.ampel === 'gelb').length, gruen: liste.filter((c) => c.ampel === 'gruen').length };
  view.innerHTML = `${kopf({ zurueck: '#/profil/arbeit' })}
    <h1 class="h1">🎛 Auftrags-Cockpit</h1>
    <p class="mute">Laufende Aufträge (angenommen, noch ohne Schlussrechnung): kalkuliert gegen bisher angefallen – Stunden, Material inkl. offener Bestellungen, Fremdleistung – und hochgerechnet auf das Ergebnis bei Fertigstellung.</p>
    <div class="kacheln">
      <div class="kachel"><span class="kachel-titel">Laufende Aufträge</span><b>${liste.length}</b><small class="mute">${zahl.rot} rot · ${zahl.gelb} gelb · ${zahl.gruen} grün</small></div>
      <div class="kachel"><span class="kachel-titel">Ergebnis kalkuliert</span><b>${e(summe((c) => c.soll.ergebnis))}</b><small class="mute">Erlös ${e(summe((c) => c.soll.erloes))}</small></div>
      <div class="kachel"><span class="kachel-titel">Ergebnis hochgerechnet</span><b class="${summe((c) => c.prognose.abweichung) < 0 ? 'rot' : ''}" id="ck-summe">${e(summe((c) => c.prognose.ergebnis))}</b><small class="mute">Abweichung ${e(summe((c) => c.prognose.abweichung))}</small></div>
    </div>
    ${liste.length ? `<div class="karte" id="ck-liste">${liste.map((c) => `<a class="zeile" href="#/p/${encodeURIComponent(c.projekt.id)}">
      <span class="ck-punkt ck-${c.ampel || 'grau'}" aria-label="${c.ampel || 'ohne Bewertung'}"></span>
      <span class="zeile-main"><span class="zeile-titel">${esc(projektTitel(c.projekt, kunden))}</span>
        <span class="zeile-sub">Std. ${esc(formatMenge(c.ist.stunden))}/${esc(formatMenge(c.soll.stunden))}${c.fortschritt ? ` · ${esc(formatMenge(c.fortschritt.prozent))} % fertig` : ''} · Material ${e(c.ist.material)}/${e(c.soll.material)}${c.soll.fremd || c.ist.fremd ? ` · Fremd ${e(c.ist.fremd)}/${e(c.soll.fremd)}` : ''}${c.hinweise.length ? ` · ⚠ ${esc(c.hinweise[0])}` : ''}</span></span>
      <span class="zeile-wert">${e(c.prognose.ergebnis)}<small class="mute">${c.prognose.marge !== null ? `${esc(formatMenge(c.prognose.marge))} %` : ''} (${c.prognose.abweichung >= 0 ? '+' : ''}${e(c.prognose.abweichung)})</small></span></a>`).join('')}</div>` : '<p class="leer">Keine laufenden Aufträge mit Positionen.</p>'}
    <p class="mute klein">Hochrechnung: Lohn = bisherige Stunden ÷ Fortschritt (aus Leistungsstand oder Fortschrittsmeldung der Baustelle, ab 10 %), sonst mindestens wie kalkuliert; Material und Fremdleistung mindestens wie kalkuliert. Ampel: rot unter ${AMPEL_GRENZE.rot} % Marge oder Verlust, gelb unter ${AMPEL_GRENZE.gelb} % oder deutlich unter Kalkulation.${betrieb.stundenKosten ? '' : ' <b>Interne Kosten je Arbeitsstunde fehlen in den Firmendaten.</b>'}</p>`;
}

export async function renderVertragsrendite() {
  // Lazy Loading (Runde 36)
  const { renditeUebersicht, aufwandAusEingabe, RENDITE_ZIEL } = await import('../vertragsrendite.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const [vertraege, projekte, zeiten, termine, kunden] = await Promise.all([store.list('vertraege').catch(() => []), store.list('projekte'), zeitQuelle.liste().catch(() => []), tafel.termine().catch(() => []), store.list('kunden')]);
  const u = renditeUebersicht(vertraege, { projekte, zeiten, termine, betrieb, heute });
  const kName = (id) => kundenName(kunden.find((k) => k.id === id)) || '';
  const e = (x) => esc(formatEuro(x));
  view.innerHTML = `${kopf({ zurueck: '#/vertraege' })}
    <h1 class="h1">📉 Rentabilität der Wartungsverträge</h1>
    <p class="mute">Letzte 12 Monate: gestellte Vertragsrechnungen (sonst Planwert) gegen Stunden × interne Kosten (${esc(formatEuro(Number(betrieb.stundenKosten) || 0))}/Std.) und Material. Ohne erfasste Stunden zählt deine Schätzung je Einsatz. Ziel: ${RENDITE_ZIEL} % Deckungsbeitrag.</p>
    ${Number(betrieb.stundenKosten) > 0 ? '' : '<p class="hinweis-band warn">Interne Kosten je Stunde fehlen – in den <a href="#/firma">Firmendaten</a> oder im <a href="#/stundensatz">Stundensatz-Rechner</a> eintragen, sonst wirkt jeder Vertrag rentabel.</p>'}
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">Ertrag</span><b>${e(u.ertrag)}</b></div><div class="kachel"><span class="kachel-titel">Aufwand</span><b>${e(u.kosten)}</b></div><div class="kachel"><span class="kachel-titel">Deckungsbeitrag</span><b class="${u.db < 0 ? 'rot' : ''}" id="vr-db">${e(u.db)}${u.quote !== null ? ` · ${esc(formatMenge(u.quote))} %` : ''}</b><small class="${u.unrentabel ? 'rot' : 'mute'}">${u.unrentabel} unrentabel</small></div></div>
    <div class="karte" id="vr-liste">${u.liste.map((x) => `<div class="zeile vr-zeile" data-vr="${esc(x.v.id)}"><span class="ck-punkt ck-${x.ampel}" aria-hidden="true"></span>
      <span class="zeile-main"><span class="zeile-titel">${esc(x.v.titel)}${kName(x.v.kundeId) ? ` · ${esc(kName(x.v.kundeId))}` : ''}</span>
      <span class="zeile-sub">${esc([`Ertrag ${formatEuro(x.ertrag)}${x.rechnungen ? '' : ' (Plan)'}`, `${formatMenge(x.stunden)} Std.${x.geschaetzt ? ' geschätzt' : ''}`, x.material ? `Material ${formatEuro(x.material)}` : '', `${x.einsaetze} Einsätze`, x.jeStunde ? `${formatEuro(x.jeStunde)} je Std.` : ''].filter(Boolean).join(' · '))}</span>
      ${x.ohneAufwand ? '<span class="zeile-sub">Kein Aufwand bekannt – Schätzung je Einsatz eintragen</span>' : ''}
      ${x.plusProzent ? `<span class="zeile-sub rot">Für ${RENDITE_ZIEL} % Marge nötig: ${esc(formatEuro(x.noetig))} im Jahr (+${esc(formatMenge(x.plusProzent))} %)</span>` : ''}</span>
      <b class="${x.db < 0 ? 'rot' : ''}">${x.quote === null ? '–' : `${esc(formatMenge(x.quote))} %`}</b>
      <button type="button" class="btn klein sekundaer" data-vr-aufwand="${esc(x.v.id)}">Schätzung</button></div>`).join('') || '<p class="mute" style="padding:12px">Keine aktiven Verträge.</p>'}</div>
    <p class="mute klein">Preis anpassen: im <a href="#/vertraege">Vertrag</a> unter „Preisanpassung“ (Index oder fester Prozentsatz) – mit Ankündigung an den Kunden.</p>`;
  view.querySelectorAll('[data-vr-aufwand]').forEach((b) => b.addEventListener('click', () => {
    const v = vertraege.find((x) => x.id === b.dataset.vrAufwand);
    const a = v.aufwand || {};
    const s = sheet(`<h3>Aufwand je Einsatz: ${esc(v.titel)}</h3>
      <p class="mute klein" style="margin-top:-6px">Gilt, solange keine Stunden auf dem Vertrag erfasst sind (Zeiten auf den Vertragsrechnungen oder den Wartungsterminen).</p>
      <form id="vrf" class="stack"><div class="reihe">
        <label class="feld"><span>Stunden je Einsatz (inkl. Fahrt)</span><input name="stunden" inputmode="decimal" value="${esc(a.stunden === undefined ? '' : zahlText(a.stunden))}" required></label>
        <label class="feld"><span>Material je Einsatz €</span><input name="material" inputmode="decimal" value="${esc(a.material === undefined ? '' : zahlText(a.material))}"></label>
        <label class="feld"><span>Einsätze je Jahr</span><input name="einsaetze" inputmode="numeric" value="${esc(a.einsaetze === undefined ? '' : String(a.einsaetze))}" placeholder="aus Terminen"></label>
      </div><button class="btn block" type="submit">Speichern</button></form>`);
    s.querySelector('#vrf').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try { await store.put('vertraege', { ...v, aufwand: aufwandAusEingabe(formularDaten(ev.target)) }); schliesseSheet(); route(); } catch (err) { toast(err.message, 'fehler'); }
    });
  }));
}

export async function renderFristen() {
  // Lazy Loading (Runde 36)
  const { FRIST_ARTEN, FRIST_STANDARD, weitereFristen, fristenListe, fristenIcs } = await import('../fristenkalender.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const e = { ...FRIST_STANDARD, ...(betrieb.fristenIcs || {}) };
  const bis = plusTageIso(heute, Math.round((Number(e.monate) || 12) * 30.5));
  const [projekte, kunden, inventar, vertraege, belege] = await Promise.all([store.list('projekte'), store.list('kunden'), store.list('inventar').catch(() => []), store.list('vertraege').catch(() => []), store.list('belege').catch(() => [])]);
  const kundenById = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const basis = startFristen({ projekte, kunden, kundenById, inventar, vertraege, tage: Math.round((Number(e.monate) || 12) * 30.5) });
  const alle = fristenListe([...basis, ...weitereFristen({ projekte, kunden, belege, firmennachweise: betrieb.firmennachweise || [], betriebsvertraege: bvListe(), heute, bis })], { heute, bis, arten: Object.keys(FRIST_ARTEN) });
  const liste = alle.filter((f) => e.arten.includes(f.art || 'pruefung'));
  const zaehl = (a) => alle.filter((f) => (f.art || 'pruefung') === a).length;
  view.innerHTML = `${kopf({ zurueck: '#/profil/arbeit' })}
    <h1 class="h1">⏰ Alle Fristen als Kalender</h1>
    <p class="mute">Eine Kalenderdatei (.ics) mit allen Fristen der nächsten Monate – einmal öffnen, dann stehen sie im Handy-, Outlook- oder Google-Kalender, mit Erinnerung vorher. Bei Änderungen einfach neu erzeugen: gleiche Fristen werden aktualisiert statt doppelt angelegt.</p>
    <form id="fkf" class="stack">
      <div class="karte" style="padding:8px 12px">${Object.entries(FRIST_ARTEN).map(([k, t]) => `<label class="check"><input type="checkbox" name="art_${k}" ${e.arten.includes(k) ? 'checked' : ''}> <span>${esc(t)} <small class="mute">${zaehl(k)}</small></span></label>`).join('')}</div>
      <div class="reihe">
        <label class="feld"><span>Zeitraum</span><select name="monate">${[3, 6, 12, 24].map((m) => `<option value="${m}" ${Number(e.monate) === m ? 'selected' : ''}>${m} Monate</option>`).join('')}</select></label>
        <label class="feld"><span>Erinnerung</span><select name="erinnerung">${[[0, 'am Tag (9 Uhr)'], [1, '1 Tag vorher'], [3, '3 Tage vorher'], [7, '1 Woche vorher'], [14, '2 Wochen vorher'], [30, '1 Monat vorher']].map(([v, t]) => `<option value="${v}" ${Number(e.erinnerung) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      </div>
      <button class="btn block" type="submit" id="fk-ics">📅 ${liste.length} Fristen als Kalenderdatei</button>
    </form>
    <div class="karte" id="fk-liste" style="margin-top:12px">${liste.slice(0, 200).map((f) => `<div class="zeile"><span class="aufgabe-icon" aria-hidden="true">${f.icon || '⏰'}</span><span class="zeile-main"><span class="zeile-titel">${esc(f.titel)}</span><span class="zeile-sub">${esc([formatDatum(f.datum), f.sub, FRIST_ARTEN[f.art || 'pruefung']].filter(Boolean).join(' · '))}</span></span></div>`).join('') || '<p class="mute" style="padding:12px">Keine Fristen im Zeitraum.</p>'}</div>`;
  const f = view.querySelector('#fkf');
  const lesen = () => { const d = formularDaten(f); return { arten: Object.keys(FRIST_ARTEN).filter((k) => d[`art_${k}`]), monate: Number(d.monate) || 12, erinnerung: Number(d.erinnerung) || 0 }; };
  f.addEventListener('change', async () => { await speichereBetrieb({ fristenIcs: lesen() }); route({ scroll: window.scrollY }); });
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const w = lesen();
    await speichereBetrieb({ fristenIcs: w });
    const ics = fristenIcs(liste, { firma: betrieb.firmenname, erinnerung: w.erinnerung });
    plattform.speichere(new Blob([ics], { type: 'text/calendar;charset=utf-8' }), `Fristen_${heute}.ics`)
      .then(() => toast('Kalenderdatei erstellt – antippen zum Eintragen', 'ok'))
      .catch((err) => { if (err?.code !== 'declined') toast('Kalenderdatei fehlgeschlagen', 'fehler'); });
  });
}

export async function renderAushang() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const projekte = (await store.list('projekte')).filter((p) => !p._geloescht && !p.archiviert && p.status === 'angenommen');
  view.innerHTML = `${kopf({ zurueck: '#/profil/arbeit' })}
    <h1 class="h1">⚡ Aushang „Strom wird abgeschaltet“</h1>
    <p class="mute">Für Zählerwechsel, Verteilertausch oder Arbeiten am Hausanschluss: Aushang fürs Treppenhaus – auf Wunsch zusätzlich auf Englisch, Türkisch, Arabisch, Polnisch, Russisch, Ukrainisch und Rumänisch – und eine Mail an die Hausverwaltung.</p>
    <div class="karte" id="ah-projekte">${projekte.map((p) => `<button type="button" class="zeile" data-ah="${esc(p.id)}"><span class="aufgabe-icon" aria-hidden="true">${p.aushang ? '📄' : '⚡'}</span><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(p))}</span><span class="zeile-sub">${p.aushang ? `Aushang für ${esc(formatDatum(p.aushang.datum))}, ${esc(p.aushang.von)}–${esc(p.aushang.bis)} Uhr` : esc(p.ort || 'noch kein Aushang')}</span></span></button>`).join('') || '<p class="mute" style="padding:12px">Keine laufenden Aufträge.</p>'}</div>`;
  view.querySelectorAll('[data-ah]').forEach((b) => b.addEventListener('click', () => aushangSheet(b.dataset.ah)));
}

export async function renderNichtAngetroffen() {
  // Lazy Loading (Runde 36)
  const { preisblattEinstellungen } = await import('../preisblatt.js');
  const { NA_HINWEIS, naOffen, naErledigen, ausfallPositionen, ausfallPauschale, neuerTerminMail } = await import('../nichtangetroffen.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden').catch(() => [])]);
  const kn = new Map(kunden.map((k) => [k.id, k]));
  const offen = naOffen(projekte);
  const erledigt = projekte.flatMap((p) => (p._geloescht ? [] : (p.nichtAngetroffen || []).filter((x) => x.status !== 'offen').map((x) => ({ p, x })))).sort((a, b) => String(b.x.am).localeCompare(String(a.x.am))).slice(0, 30);
  const pb = preisblattEinstellungen(betrieb);
  const pa = ausfallPauschale(pb);
  const STATUS = { rechnung: '🧾 Ausfallrechnung', termin: '📅 neuer Termin', verworfen: '– verworfen' };
  const zeile = ({ p, x }) => `<div class="zeile" data-na="${esc(p.id)}|${esc(x.id)}"><span class="aufgabe-icon" aria-hidden="true">🚪</span><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(p))}${kn.get(p.kundeId) ? ` · ${esc(kundenName(kn.get(p.kundeId)))}` : ''}</span>
      <span class="zeile-sub">${esc(formatDatum(x.datum))}, ${esc(x.uhrzeit)} Uhr · ${esc(x.von || 'Monteur')}${x.wartezeit ? ` · ${x.wartezeit} Min. gewartet` : ''}${[x.geklingelt && 'geklingelt', x.angerufen && 'angerufen', x.zettel && 'Zettel'].filter(Boolean).map((t) => ` · ${t}`).join('')}${x.fotos?.length ? ` · 📷 ${x.fotos.length}` : ''}${x.notiz ? ` · ${esc(x.notiz)}` : ''}${x.status !== 'offen' ? ` · ${STATUS[x.status]}` : ''}</span></span>
      ${x.status === 'offen' ? `<span class="reihe"><button type="button" class="btn klein" data-na-rechnung>🧾 Ausfallrechnung</button><button type="button" class="btn sekundaer klein" data-na-termin>📅 Neuer Termin</button><button type="button" class="btn sekundaer klein" data-na-weg aria-label="Verwerfen">✕</button></span>` : ''}</div>`;
  view.innerHTML = `${kopf({ zurueck: '#/profil/arbeit' })}
    <h1 class="h1">🚪 Kunde nicht angetroffen</h1>
    <p class="mute">Meldet ein Monteur in der Mitarbeiter-App „Kunde nicht angetroffen“, landet es hier – mit Uhrzeit, Wartezeit und Foto in der Akte. Du entscheidest: Ausfallrechnung (Anfahrt nach Zonen${pa ? ` + „${esc(pa.name)}“ ${esc(formatEuro(pa.preis))}` : ' + Wartezeit'}) oder Mail für einen neuen Termin.</p>
    ${pa ? '' : '<p class="hinweis-band">Tipp: Im <a href="#/preisblatt">Preisblatt</a> eine Pauschale „Ausfallpauschale“ oder „Leerfahrt“ anlegen – dann kommt sie automatisch in die Ausfallrechnung.</p>'}
    <div class="label">Offen (${offen.length})</div>
    <div class="karte" id="na-liste">${offen.map(zeile).join('') || '<p class="mute" style="padding:12px">Nichts offen.</p>'}</div>
    ${erledigt.length ? `<div class="label" style="margin-top:12px">Erledigt</div><div class="karte">${erledigt.map(zeile).join('')}</div>` : ''}
    <p class="mute klein" style="margin-top:10px">${esc(NA_HINWEIS)}</p>`;
  const finde = (el) => { const [pid, xid] = el.closest('[data-na]').dataset.na.split('|'); const p = projekte.find((y) => y.id === pid); return { p, x: (p.nichtAngetroffen || []).find((y) => y.id === xid) }; };
  const setze = async (p, x, status, extra = {}) => speichereProjekt(naErledigen(await store.get('projekte', p.id), x.id, status, extra));
  view.querySelectorAll('[data-na-weg]').forEach((b) => b.addEventListener('click', async () => { const { p, x } = finde(b); await setze(p, x, 'verworfen'); route({ scroll: window.scrollY }); }));
  view.querySelectorAll('[data-na-termin]').forEach((b) => b.addEventListener('click', async () => {
    const { p, x } = finde(b);
    const k = kn.get(p.kundeId);
    const m = neuerTerminMail(x, { kunde: k ? kundenName(k) : '', betrieb, titel: anzeigeTitel(p) });
    await setze(p, x, 'termin');
    location.href = `mailto:${encodeURIComponent(k?.email || '')}?subject=${encodeURIComponent(m.betreff)}&body=${encodeURIComponent(m.text)}`;
    toast('Mail vorbereitet', 'ok'); route({ scroll: window.scrollY });
  }));
  view.querySelectorAll('[data-na-rechnung]').forEach((b) => b.addEventListener('click', async () => {
    const { p, x } = finde(b);
    if (!(await bestaetigen(`Ausfallrechnung als neuen Auftrag anlegen? ${NA_HINWEIS}`, { ja: 'Anlegen' }))) return;
    b.disabled = true;
    try {
      const k = kn.get(p.kundeId);
      let anfahrt = null;
      if (betrieb.anfahrtZonen) { const km = p.anfahrtKm ?? await anfahrtKm(p, k); anfahrt = km === null ? null : anfahrtPreis(km, betrieb.anfahrtZonen); }
      const r = ausfallPositionen(x, { pb, anfahrt, stundensatz: Number(betrieb.stundensatz) || 0, neueId: uid });
      if (!r.positionen.length) throw new Error('Weder Anfahrtszonen noch Ausfallpauschale noch Stundensatz hinterlegt.');
      const id = uid();
      const titel = `Ausfall ${formatDatum(x.datum)} – ${anzeigeTitel(p)}`.slice(0, 120);
      await speichereProjekt({ ...neuesProjekt({ id, beschreibung: titel, ort: p.ort || '' }), titel, kundeId: p.kundeId || '', status: 'angenommen', ergebnis: { betreff: titel, einleitung: `Am ${formatDatum(x.datum)} um ${x.uhrzeit} Uhr waren wir zum vereinbarten Termin vor Ort, haben Sie aber nicht angetroffen.`, positionen: r.positionen }, ausfallVon: { projektId: p.id, meldungId: x.id } });
      await setze(p, x, 'rechnung', { projektId: id });
      toast(r.ohnePauschale ? 'Auftrag angelegt (ohne Pauschale – Wartezeit nach Stundensatz). Positionen prüfen, dann Rechnung erstellen.' : 'Auftrag angelegt – Positionen prüfen, dann Rechnung erstellen.', 'ok');
      geheZu(`#/p/${id}`);
    } catch (err) { b.disabled = false; toast(err.message, 'fehler'); }
  }));
}

export async function renderGewerke() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const projekte = (await store.list('projekte')).filter((p) => !p._geloescht);
  const u = gewerkeUebersicht(projekte, heute);
  const laufend = projekte.filter((p) => p.status === 'angenommen' && !p.archiviert).sort((a, b) => anzeigeTitel(a).localeCompare(anzeigeTitel(b), 'de'));
  const marke = { ueberfaellig: '<span class="marke rot">überfällig</span>', bald: '<span class="marke warn">bald</span>', offen: '<span class="marke">offen</span>', erledigt: '<span class="marke gruen">erledigt</span>', ohne: '' };
  view.innerHTML = `${kopf({ zurueck: '#/auftraege' })}
    <h1 class="h1">🤝 Abstimmung mit anderen Gewerken</h1>
    <p class="mute">Je Baustelle: wer ist wann vor Ort, welche Vorleistung brauchen wir (z. B. Schlitze, Ständerwerk, Estrich) oder liefern wir. Überfällig → Erinnerung per Mail oder Behinderungsanzeige.</p>
    <div class="kacheln">
      <div class="kachel"><span class="kachel-titel">überfällig</span><b id="gw-ueberfaellig">${u.ueberfaellig.length}</b></div>
      <div class="kachel"><span class="kachel-titel">heute vor Ort</span><b id="gw-heute">${u.heute.length}</b></div>
      <div class="kachel"><span class="kachel-titel">diese Woche</span><b id="gw-woche">${u.woche.length}</b></div>
    </div>
    <div class="karte" id="gw-liste" style="margin-top:12px">${u.zeilen.filter((z) => z.status !== 'erledigt' || z.woche).slice(0, 60).map(({ p, g, status }) => `<button type="button" class="zeile" data-gw="${esc(p.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(g.gewerk)}${g.firma ? ` · ${esc(g.firma)}` : ''} ${marke[status]}</span><span class="zeile-sub">${esc(anzeigeTitel(p))}${g.vorleistung ? ` · ${g.richtung === 'liefere' ? 'wir liefern' : 'wir brauchen'}: ${esc(g.vorleistung)}${g.faelligAm ? ` bis ${esc(formatDatum(g.faelligAm))}` : ''}` : ''}${g.von ? ` · vor Ort ${esc(formatDatum(g.von))}${g.bis && g.bis !== g.von ? `–${esc(formatDatum(g.bis))}` : ''}` : ''}</span></span><span class="pfeil">›</span></button>`).join('') || '<p class="mute" style="padding:10px">Noch keine Gewerke eingetragen.</p>'}</div>
    ${laufend.length ? `<label class="feld" style="margin-top:12px"><span>Gewerk zu einem Auftrag eintragen</span><select id="gw-projekt"><option value="">– Auftrag wählen –</option>${laufend.map((p) => `<option value="${esc(p.id)}">${esc(anzeigeTitel(p))}</option>`).join('')}</select></label>` : ''}`;
  view.querySelectorAll('[data-gw]').forEach((b) => b.addEventListener('click', () => gewerkeSheet(b.dataset.gw)));
  view.querySelector('#gw-projekt')?.addEventListener('change', (ev) => { if (ev.target.value) gewerkeSheet(ev.target.value, { neu: true }); });
}

export async function renderRahmenvertraege() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const [kunden, projekte] = await Promise.all([store.list('kunden').catch(() => []), store.list('projekte').catch(() => [])]);
  const ue = rahmenUebersicht(kunden.filter((k) => !k._geloescht), projekte.filter((p) => !p._geloescht), heute);
  view.innerHTML = `${kopf({ zurueck: '#/vertraege' })}
    <h1 class="h1">📑 Rahmenverträge & Abrufe</h1>
    <p class="mute">Festpreise und Höchstbetrag je Kunde (z. B. Hausverwaltung, Wohnungsbaugesellschaft). Jeder Abruf wird ein eigener Auftrag mit Abrufnummer; das Restbudget sinkt mit jedem Angebot und jeder Rechnung, ab ${RV_WARN} % gibt es eine Warnung. Monatlich abrechnen geht über die Sammelrechnung beim Kunden.</p>
    <div class="karte" id="rv-liste">${ue.length ? ue.map(({ kunde, rv, status, verbrauch: v }) => `<button type="button" class="zeile" data-rv="${esc(kunde.id)}|${esc(rv.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(rv.titel)}${rv.nummer ? ` · ${esc(rv.nummer)}` : ''} · ${esc(kundenName(kunde))}</span><span class="zeile-sub">${esc(RV_STATUS[status])}${rv.bis ? ` bis ${r23Datum(rv.bis)}` : ''} · ${v.abrufe.length} Abrufe · ${esc(formatEuro(v.verbraucht))}${rv.budget ? ` von ${esc(formatEuro(rv.budget))} (${v.anteil} %) · Rest ${esc(formatEuro(v.rest))}` : ''}</span></span><span class="marke ${v.ueber ? 'rot' : v.warn ? 'warn' : status === 'aktiv' || status === 'laeuftAb' ? 'ok' : 'grau'}" data-rv-anteil>${rv.budget ? `${v.anteil} %` : esc(RV_STATUS[status])}</span></button>`).join('') : '<p class="leer">Noch kein Rahmenvertrag.</p>'}</div>
    <div class="reihe" style="margin-top:12px"><label class="feld" style="flex:1"><span>Neuer Rahmenvertrag für</span><select id="rv-wahl"><option value="">Kunde wählen …</option>${kunden.filter((k) => !k._geloescht && !k.anonymisiert).map((k) => `<option value="${esc(k.id)}">${esc(kundenName(k))}</option>`).join('')}</select></label></div>
    <p class="mute klein">${esc(RV_HINWEIS)}</p>`;
  view.querySelectorAll('[data-rv]').forEach((b) => b.addEventListener('click', () => { const [k, r] = b.dataset.rv.split('|'); rahmenSheet(k, r); }));
  view.querySelector('#rv-wahl').addEventListener('change', (ev) => { if (ev.target.value) rahmenSheet(ev.target.value, ''); });
}

export async function renderAnleitungen() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const vorlagen = anleitungVorlagen(betrieb);
  const projekte = (await store.list('projekte').catch(() => [])).filter((p) => !p._geloescht && !p.archiviert && !p.rechnung && (p.status === 'angenommen' || p.art === 'kundendienst' || p.art === 'wartung'));
  const ausgeblendet = (betrieb.anleitungenAus || []).filter((k) => ANLEITUNGEN[k]);
  const laufend = projekte.map((p) => ({ p, a: anleitung(p, betrieb) })).filter((x) => x.a.gesamt).sort((x, y) => x.a.prozent - y.a.prozent);
  view.innerHTML = `${kopf({ zurueck: '#/auftraege' })}
    <h1 class="h1">📋 Arbeitsanleitungen</h1>
    <p class="mute">Schritt für Schritt je Gewerk – vom Einrichten der Baustelle bis zur Übergabe. Jeder Auftrag bekommt automatisch passende Anleitungen (aus Auftragsart, Titel und Leistungen), die Monteure haken sie in der Mitarbeiter-App ab. Vorlagen kannst du an deinen Betrieb anpassen. Hinweise ohne Gewähr – Normen und Herstellervorgaben gehen vor.</p>
    ${laufend.length ? `<h2 class="h2">Laufende Aufträge <small>${laufend.length}</small></h2>
    <div class="karte" id="an-auftraege">${laufend.slice(0, 30).map(({ p, a }) => `<button type="button" class="zeile" data-an-p="${esc(p.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(p))}</span><span class="zeile-sub">${esc(a.teile.map((t) => t.name).join(' · '))}${a.naechster ? ` · als Nächstes: ${esc(a.naechster.text)}` : ''}</span></span><b>${a.prozent} %</b></button>`).join('')}</div>` : ''}
    <h2 class="h2">Vorlagen <small>${Object.keys(vorlagen).length}</small></h2>
    <div class="karte" id="an-vorlagen">${Object.values(vorlagen).map((v) => `<button type="button" class="zeile" data-an-v="${esc(v.schluessel)}"><span class="aufgabe-icon" aria-hidden="true">${esc(v.icon)}</span><span class="zeile-main"><span class="zeile-titel">${esc(v.name)}</span><span class="zeile-sub">${v.phasen.length} Abschnitte · ${v.phasen.reduce((n, [, x]) => n + x.length, 0)} Schritte${v.angepasst ? (v.standard ? ' · angepasst' : ' · eigene') : ''}</span></span><span class="pfeil">›</span></button>`).join('')}</div>
    <button type="button" class="btn block" id="an-eigene" style="margin-top:12px">＋ Eigene Anleitung</button>
    <label class="check" style="margin-top:16px"><input type="checkbox" id="an-sperre" ${betrieb.anleitungAbnahmeSperre ? 'checked' : ''}> <span>Abnahme erst, wenn alle Sicherheitspunkte (⚠) erledigt sind – sonst nur ein Hinweis vor der Abnahme</span></label>
    ${ausgeblendet.length ? `<p class="mute klein" style="margin-top:12px">Ausgeblendet: ${ausgeblendet.map((k) => `<button type="button" class="link" data-an-ein="${esc(k)}">${esc(ANLEITUNGEN[k].name)}</button>`).join(', ')}</p>` : ''}`;
  view.querySelectorAll('[data-an-p]').forEach((b) => b.addEventListener('click', () => anleitungSheet(b.dataset.anP)));
  view.querySelectorAll('[data-an-v]').forEach((b) => b.addEventListener('click', () => anleitungVorlageSheet(b.dataset.anV)));
  view.querySelector('#an-eigene').addEventListener('click', () => anleitungVorlageSheet(''));
  view.querySelector('#an-sperre').addEventListener('change', async (ev) => {
    try {
      await speichereBetrieb({ anleitungAbnahmeSperre: ev.target.checked });
      // Baustellen-Dokumente der Mitarbeiter-App tragen die Einstellung mit
      if (teamZugangMoeglich()) await baustellenNeuVeroeffentlichen().catch((err) => console.warn('Baustellen:', err?.message || err));
      toast(ev.target.checked ? 'Abnahme erst nach allen Sicherheitspunkten' : 'Vor der Abnahme nur ein Hinweis', 'ok');
    } catch (err) { ev.target.checked = !ev.target.checked; toast(err.message, 'fehler'); }
  });
  view.querySelectorAll('[data-an-ein]').forEach((b) => b.addEventListener('click', async () => { await speichereBetrieb(anleitungVorlageZuruecksetzen(betrieb, b.dataset.anEin)); renderAnleitungen(); }));
}

function anleitungVorlageSheet(schluessel) {
  const v = schluessel ? anleitungVorlagen(betrieb)[schluessel] : null;
  const standard = schluessel && ANLEITUNGEN[schluessel];
  const s = sheet(`<h3>${v ? `${esc(v.icon)} ${esc(v.name)}` : '＋ Eigene Anleitung'}</h3>
    <form id="an-form">
      <div class="reihe"><label class="feld" style="flex:0 0 80px"><span>Symbol</span><input class="eingabe" name="icon" maxlength="4" value="${esc(v?.icon || '📋')}"></label>
      <label class="feld" style="flex:1"><span>Name</span><input class="eingabe" name="name" maxlength="80" value="${esc(v?.name || '')}" ${standard ? '' : 'required'}></label></div>
      <label class="feld"><span>Schritte – „# Abschnitt“ als Überschrift, darunter ein Schritt je Zeile. „⚠ “ vorn = Sicherheitspunkt, „📷 “ = Foto machen.</span>
      <textarea class="eingabe" name="text" rows="16" style="font-family:inherit">${esc(v ? anleitungAlsText(v) : '# Vorbereitung\n📷 Vorher-Fotos\n\n# Arbeiten\n\n# Abschluss\nAbnahme mit Unterschrift in der App')}</textarea></label>
      <button class="btn block" type="submit">Speichern</button>
    </form>
    ${v?.angepasst && standard ? '<button type="button" class="btn sekundaer block" id="an-standard" style="margin-top:8px">Auf Standard zurücksetzen</button>' : ''}
    ${v ? `<button type="button" class="btn gefahr block" id="an-weg" style="margin-top:8px">${standard ? 'Ausblenden' : 'Löschen'}</button>` : ''}`);
  const fertig = async (neu, text) => { await speichereBetrieb({ anleitungen: neu.anleitungen || [], anleitungenAus: neu.anleitungenAus || [] }); schliesseSheet(); toast(text, 'ok'); if (location.hash.startsWith('#/anleitungen')) renderAnleitungen(); };
  s.querySelector('#an-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    try {
      const k = schluessel || `eigen-${uid().slice(0, 12).replace(/[^\w-]/g, '')}`;
      await fertig(anleitungVorlageSpeichern(betrieb, k, { name: f.name.value, icon: f.icon.value, text: f.text.value }), 'Anleitung gespeichert');
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#an-standard')?.addEventListener('click', () => fertig(anleitungVorlageZuruecksetzen(betrieb, schluessel), 'Standard wiederhergestellt'));
  s.querySelector('#an-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen(standard ? 'Diese Anleitung ausblenden? Du kannst sie später wieder einblenden.' : 'Diese eigene Anleitung löschen?'))) return;
    fertig(anleitungVorlageZuruecksetzen(betrieb, schluessel, { ausblenden: !!standard }), standard ? 'Ausgeblendet' : 'Gelöscht');
  });
}
