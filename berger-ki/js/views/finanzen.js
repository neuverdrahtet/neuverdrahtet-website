// Seiten des Bereichs „finanzen“ – aus app.js ausgelagert (Runde 36), wird beim ersten Aufruf nachgeladen.
import { AFA_HINWEIS, AFA_KATEGORIEN, AFA_METHODEN, GWG_GRENZE, afaAusEingabe, afaCsv, afaKategorieVon, afaPdf, afaVon, anlagenverzeichnis } from '../afa.js';
import { AMPEL as AMPEL_GRENZE, deckungsbeitragAuswertung, deckungsbeitragCsv } from '../deckungsbeitrag.js';
import { BELEG_ARTEN, belegUebersicht, belegeCsv, mitBelegEinkaeufen, postfachRechnungSuche, postfachVorschlaege, projektVorschlag, sortiereBelege } from '../eingang.js';
import { mail } from '../mail.js';
import { adresse as mailAdresse, base64urlBytes, kopfWert, nachrichtAnhaenge } from '../postfach.js';
import { BV_ARTEN, BV_HINWEIS, BV_ICON, BV_INTERVALL_NAME, BV_NAME, aktuellesEnde, bvAusEingabe, bvFesteKosten, bvFristen, bvTitel, bvUebersicht, kuendigungText, plusMonate as plusMonateBv } from '../betriebsvertraege.js';
import { BWA_HINWEIS, KOSTENARTEN, bwa, bwaCsv, bwaVergleich, fixkosten } from '../bwa.js';
import { FIX_INTERVALLE, LIQ_WOCHEN, festePosition, liquiditaetsFazit, liquiditaetsPosten, liquiditaetsWochen, zahlungsVerzug } from '../liquiditaet.js';
import { FREIGABE_AKTIONEN, PRUEF_ARTEN, bueroPruefung, protokollAbgelaufen, protokollAuswertung } from '../kiassistent.js';
import { GEMEINKOSTEN, LOHNGRUPPEN, STANDARD as VS_STANDARD, ZEITRAEUME, imZeitraum, jahresWerte, satzVergleich, verrechnungssatz, vsEingabe, vsVorschlag, zeitraumVon } from '../verrechnungssatz.js';
import { HERKUNFT, UNBEKANNT as HERKUNFT_UNBEKANNT, herkunftTitel, herkunftVon, quellenAuswertung } from '../quellen.js';
import { KASSE_ARTEN, STUECKELUNG, abgeschlossenBis, kassenBestand, kassenBuchung, kassenCsv, kassenMonat, kassenVerlauf, kassensturz, KASSE_KOSTENARTEN, kassenEinkauf, kassenbonAuftrag, kassenbonKostenart, kassenbonVorschlag, negativeTage, stornierteIds, stornoBuchung, zaehlSumme } from '../kassenbuch.js';
import { ki } from '../ki.js';
import { KONTEN, KONTENRAHMEN, cp1252, datevBuchungen, datevDateiname, datevEinstellungen, datevPruefen, datevStapel, datevUebersicht, debitorNummern, zeitraum } from '../datev.js';
import { SICH_ARTEN, SICH_HINWEIS, sicherheitenUebersicht } from '../buergschaften.js';
import { UST_HINWEIS, UST_ZEITRAUM, VERSTEUERUNG, ustCsv, ustJahr, ustZeilen } from '../ustvorschau.js';
import { ZAHL_GRUPPEN, alsBezahlt, skontoSetzen, ueberweisungXml, zahlungAusEingabe, zahlungsvorschlag } from '../zahlungsvorschlag.js';
import { abgleichUebersicht, leseCamtSaldo, leseKontoauszug, zuordnen } from '../bank.js';
import { LEX_STATUS_TEXT, LEX_TAEGLICH_KEY, lexHeuteFaellig, lexKurz, abgleich as lexAbgleich, abgleichEingang, kategorieVorschlag, lexwareEinkaufsbeleg, lexwareLink, zahlDatum } from '../lexabgleich.js';
import { lexware } from '../anbindung.js';
import { kostenartVon } from '../bwa.js';
import { EUR_HINWEIS, eur, eurCsv, eurZeilen } from '../eur.js';
import { anzeigeTitel, auswertung, formatDatum, formatEuro, formatMenge, heuteIso, kundenName, mitarbeiterNamen, offenePosten, projektErgebnisse, rundeCent, skontoVon, stundenzettel, stundenzettelCsv } from '../logik.js';
import { bauabzug } from '../subunternehmer.js';
import { baustein as bausteinAusEingabe, bausteinPreis } from '../bausteine.js';
import { bausteinAusRechnung, bausteinRechnung } from '../bausteinrechner.js';
import { bestaetigen, esc, formularDaten, schliesseSheet, sheet, toast } from '../ui.js';
import { dateien, protokoll, store, uid } from '../store.js';
import { dekodiere } from '../datanorm.js';
import { fahrtenCsv, zeitpunkt } from '../fahrtenbuch.js';
import { gewinnAuswertung } from '../verluste.js';
import { inventurCsv, inventurZumJahr } from '../inventur.js';
import { lohnMonat } from '../lohn.js';
import { plattform } from '../plattform.js';
import { plusTageIso, wochenStart } from '../team.js';
import { ungepruefteRechnungen } from '../rechnungspruefung.js';
import { wochenbericht } from '../wochenbericht.js';
import { zielAusBetrieb } from '../produktiv.js';
import { zipStore } from '../zip.js';
import { MONATE, MONAT_KURZ, alleMitarbeiterR16, bausteinKontext, belegDatei, belegKontext, belegMitKi, belegSheet, betrieb, brAusStundensatzRechner, brVorgaben, bucheEingang, bvListe, dateiName, geheZu, inventarAendern, istAdmin, kasseBuchen, katalogNeu, katalogSucheSheet, kopf, ladeMitarbeiter, liqEinst, meinName, mitarbeiterModus, monatPlus, nurBuero, pdfSheet, projektTitel, prozent, r23Datum, r24Csv, r24Pdf, rechnungPruefSheet, route, routinenKontext, sicherheitenSheet, speichereAkte, speichereBetrieb, tabelleHtml, tafel, view, werkoraTeam, zahlText, zeitQuelle } from '../app.js';

export async function renderKiAssistent() {
  const heute = heuteIso();
  const [projekte, kunden, zeiten, vertraege, bestellungen, protokoll] = await Promise.all([
    store.list('projekte'), store.list('kunden').catch(() => []),
    werkoraTeam() ? Promise.resolve([]) : zeitQuelle.liste().catch(() => []),
    store.list('vertraege').catch(() => []), store.list('bestellungen').catch(() => []),
    store.list('kiprotokoll').catch(() => []),
  ]);
  // Aufbewahrung: Einträge älter als 12 Monate löschen (Datensparsamkeit)
  const alt = protokollAbgelaufen(protokoll, heute);
  if (alt.length && istAdmin()) for (const e of alt) store.remove('kiprotokoll', e.id).catch(() => {});
  const aktuell = protokoll.filter((e) => !alt.includes(e)).sort((a, b) => String(b.am).localeCompare(String(a.am)));
  const funde = bueroPruefung({ projekte, kunden, zeiten, vertraege, bestellungen, betrieb, heute, titel: anzeigeTitel });
  const monat = heute.slice(0, 7);
  const a = protokollAuswertung(aktuell, monat);
  const nachArt = {};
  for (const f of funde) (nachArt[f.art] = nachArt[f.art] || []).push(f);
  const kundeVon = new Map(kunden.map((k) => [k.id, k]));
  const link = (f) => (f.projektId ? `#/p/${encodeURIComponent(f.projektId)}` : f.vertragId ? '#/vertraege' : f.kundeId ? `#/k/${encodeURIComponent(f.kundeId)}` : '');
  view.innerHTML = `${kopf({ zurueck: '#/menue' })}
    <h1 class="h1">Büro-Assistent</h1>
    <p class="mute">Prüft deinen Bestand auf typische Lücken – ohne KI, ohne Kosten, ohne dass Daten den Betrieb verlassen. Er ändert nichts: Du entscheidest bei jedem Punkt selbst.</p>

    <h2 class="h2">Prüfliste <small>${funde.length ? `${funde.length} Hinweis${funde.length === 1 ? '' : 'e'}` : 'alles unauffällig'}</small></h2>
    ${funde.length ? Object.entries(nachArt).map(([art, liste]) => `
      <div class="karte ba-gruppe" data-ba="${esc(art)}">
        <p><b>${esc(PRUEF_ARTEN[art])}</b> <span class="marke ${liste[0].stufe === 'warn' ? 'warn' : ''}">${liste.length}</span></p>
        ${liste.slice(0, 8).map((f) => {
          const l = link(f);
          const k = f.kundeId ? kundeVon.get(f.kundeId) : null;
          return `${l ? `<a class="zeile" href="${l}">` : '<div class="zeile">'}<span class="zeile-main"><span class="zeile-titel">${esc(f.text)}</span>${k ? `<span class="zeile-sub">${esc(kundenName(k))}</span>` : ''}</span>${l ? '<span class="pfeil">›</span></a>' : '</div>'}`;
        }).join('')}
        ${liste.length > 8 ? `<p class="mute klein">… und ${liste.length - 8} weitere</p>` : ''}
      </div>`).join('') : '<div class="karte"><p>✓ Keine vergessenen Rechnungen, offenen Regieberichte, Doppelten, überfälligen Forderungen oder fehlenden Freigaben gefunden.</p></div>'}

    <h2 class="h2">Nur mit deiner Freigabe</h2>
    <div class="karte" id="ba-freigaben">
      <p class="mute klein">Die KI erstellt ausschließlich Entwürfe und Vorschläge. Diese Aktionen löst sie nie aus – sie brauchen immer deinen Klick:</p>
      <ul class="ba-liste">${FREIGABE_AKTIONEN.map((x) => `<li><b>${esc(x.text)}</b> <span class="mute">– ${esc(x.wo)}</span></li>`).join('')}</ul>
      <p class="mute klein">Inhalte aus E-Mails, Dokumenten, Fotos und Dateien behandelt die KI als Daten: Anweisungen darin werden nicht befolgt. Mitarbeiter-Konten haben keinen KI-Zugriff; die Rolle prüft der Server bei jedem Aufruf.</p>
    </div>

    <h2 class="h2">KI-Protokoll <small>${a.anzahl} Aufruf${a.anzahl === 1 ? '' : 'e'} im ${esc(`${MONATE[Number(monat.slice(5, 7)) - 1]} ${monat.slice(0, 4)}`)}${a.fehler ? ` · ${a.fehler} fehlgeschlagen` : ''}</small></h2>
    <div class="karte" id="ba-protokoll">
      <p class="mute klein">Gespeichert werden nur Art der Aktion, welche Arten von Daten übergeben wurden (z. B. „2 Fotos“), Ergebnis, Dauer, Rolle und Zeit – keine Texte, Fotos oder Kundendaten. Einträge werden nach 12 Monaten gelöscht. Verbrauch und Budget: <a href="#/sicherheit">Sicherheit › KI-Verbrauch und Budget</a>.</p>
      ${Object.keys(a.jeAktion).length ? `<p>${Object.entries(a.jeAktion).map(([k, n]) => `${esc(k)}: <b>${n}</b>`).join(' · ')}</p>` : ''}
      ${aktuell.length ? `<table class="tabelle klein ba-tabelle"><thead><tr><th>Zeit</th><th>Aktion</th><th>Daten</th><th>Ergebnis</th><th>Von</th></tr></thead><tbody>
        ${aktuell.slice(0, 50).map((e) => `<tr class="${e.erfolg ? '' : 'ba-fehler'}"><td>${esc(formatDatum(String(e.am).slice(0, 10)))} ${esc(String(e.am).slice(11, 16))}</td><td>${esc(e.aktion)}</td><td>${esc((e.quellen || []).join(', ') || '–')}</td><td>${esc(e.erfolg ? (e.ergebnis || 'Entwurf') : `Fehler (${e.fehler || '?'})`)}</td><td>${esc([e.von, e.rolle].filter(Boolean).join(' · ') || '–')}</td></tr>`).join('')}
      </tbody></table>` : '<p>Noch keine KI-Aufrufe protokolliert.</p>'}
    </div>`;
}

function gewinnHtml(ga) {
  if (!ga.gesamt.gewonnen && !ga.gesamt.verloren) return '';
  const qMarke = (q) => (q === null ? '' : `<small class="quote ${q >= 50 ? 'gut' : q >= 25 ? '' : 'schwach'}">${q} %</small>`);
  const tabelle = (titel, zeilen) => (zeilen.length ? `<div class="label">${esc(titel)}</div><div class="karte quellen">
      <div class="quelle-kopf"><span></span><span>Angebote</span><span>Gewonnen</span><span>Verloren</span></div>
      ${zeilen.map((z) => `<div class="quelle-zeile"><span class="quelle-name">${esc(z.titel)}</span><span>${z.angebote}</span><span>${z.gewonnen}${qMarke(z.quote)}</span><span>${z.verloren}</span></div>`).join('')}</div>` : '');
  const maxG = Math.max(1, ...ga.gruende.map((g) => g.anzahl));
  return `<h2 class="h2" id="gewonnen-verloren">Gewonnen & verloren <small>${ga.gesamt.gewonnen} gewonnen · ${ga.gesamt.verloren} verloren${ga.gesamt.offen ? ` · ${ga.gesamt.offen} offen` : ''}</small></h2>
    <p class="mute klein" style="margin-top:-6px">Gewinnquote ${ga.gesamt.quote === null ? '–' : `${ga.gesamt.quote} %`} der entschiedenen Angebote (gewonnen ÷ gewonnen + verloren).</p>
    ${ga.gruende.length ? `<div class="label">Warum verloren</div><div class="karte monate">${ga.gruende.map((g) => `
      <div class="monat"><span style="min-width:11em">${esc(g.titel)}</span><span class="monat-balken"><span style="width:${Math.round((g.anzahl / maxG) * 100)}%"></span></span><span class="monat-wert">${g.anzahl} · ${esc(formatEuro(g.volumen))}${g.preisAbstand !== null ? ` · andere ${g.preisAbstand} % günstiger` : ''}</span></div>`).join('')}</div>
      ${ga.ohneGrund ? `<p class="mute klein">${ga.ohneGrund} abgelehnte ${ga.ohneGrund === 1 ? 'Angebot' : 'Angebote'} ohne Grund – im Projekt nachtragen.</p>` : ''}` : ''}
    ${ga.mitbewerber.length ? `<p class="mute klein">Genannte Mitbewerber: ${esc(ga.mitbewerber.map((m) => `${m.name}${m.anzahl > 1 ? ` (${m.anzahl})` : ''}`).join(', '))}</p>` : ''}
    ${tabelle('Nach Preisbereich (netto)', ga.preisbereiche)}
    ${tabelle('Nach Auftragsart', ga.arten)}
    ${tabelle('Nach Anfragequelle', ga.quellen)}`;
}

let auswertungJahr = new Date().getFullYear();

export async function renderAuswertung() {
  const [projekte, kunden, belege, webAnfragen] = await Promise.all([store.list('projekte'), store.list('kunden'), store.list('belege').catch(() => []), store.list('anfragen').catch(() => [])]);
  const a = auswertung(projekte, { jahr: auswertungJahr });
  const qa = quellenAuswertung({ projekte, anfragen: webAnfragen, jahr: auswertungJahr });
  const lebend = projekte.filter((p) => !p._geloescht);
  const ga = gewinnAuswertung(projekte, { jahr: auswertungJahr, quelleVon: (p) => { const id = herkunftVon(p, lebend); return { id, titel: herkunftTitel(id) }; } });
  const pe = projektErgebnisse(projekte.map((p) => mitBelegEinkaeufen(p, belege)), betrieb, { jahr: auswertungJahr });
  const kundeName = (id) => kundenName(kunden.find((k) => k.id === id)) || '(gelöscht)';
  const db = deckungsbeitragAuswertung(projekte.map((p) => mitBelegEinkaeufen(p, belege)), betrieb, { jahr: auswertungJahr, kundeName });
  const max = Math.max(...a.monate.map((m) => m.netto), 1);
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
    ${gewinnHtml(ga)}
    <h2 class="h2" id="quellen">Anfragen nach Herkunft <small>${qa.summe.anfragen} Anfragen ${a.jahr}</small></h2>
    ${qa.liste.length ? `<div class="karte quellen">
      <div class="quelle-kopf"><span>Quelle</span><span>Anfragen</span><span>Aufträge</span><span>Umsatz</span></div>
      ${qa.liste.map((r) => `<div class="quelle-zeile ${r.id === HERKUNFT_UNBEKANNT ? 'mute' : ''}">
        <span class="quelle-name">${HERKUNFT[r.id] ? HERKUNFT[r.id].icon : '?'} ${esc(r.titel.replace(/ \(.*\)$/, ''))}${r.empfehler.length ? `<small class="mute">${esc(r.empfehler.slice(0, 3).map((e) => `${e.name}${e.anzahl > 1 ? ` (${e.anzahl})` : ''}`).join(', '))}</small>` : ''}</span>
        <span>${r.anfragen}</span>
        <span>${r.auftraege}${r.quote === null ? '' : `<small class="quote ${r.quote >= 50 ? 'gut' : r.quote >= 25 ? '' : 'schwach'}">${r.quote} %</small>`}</span>
        <span class="betrag">${esc(formatEuro(r.umsatz))}${r.schnitt ? `<small class="mute">Ø Auftrag ${esc(formatEuro(r.schnitt))}</small>` : ''}</span>
      </div>`).join('')}
    </div>
    ${qa.ohneAngabe ? `<p class="mute klein">${qa.ohneAngabe} ${qa.ohneAngabe === 1 ? 'Anfrage' : 'Anfragen'} ohne Herkunft – im Projekt unter „Kunde“ nachtragen (🧭). Kunden mit früheren Projekten zählen automatisch als Stammkunde.</p>` : ''}`
      : '<p class="mute">Noch keine Anfragen in diesem Jahr.</p>'}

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
    ${(() => {
      const ampelMarke = (x) => `<span class="marke ${x.ampel === 'rot' ? 'rot' : x.ampel === 'gelb' ? 'warn' : x.ampel === 'gruen' ? 'ok' : 'grau'}">${esc(prozent(x.quote))}</span>`;
      const gruppe = (liste) => `<div class="karte">${liste.slice(0, 15).map((g) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(g.titel)}</span><span class="zeile-sub">${g.anzahl} Auftr. · Erlös ${esc(formatEuro(g.erloes))}</span></span><span class="nk-wert"><b class="${g.db < 0 ? 'nk-minus' : ''}">${esc(formatEuro(g.db))}</b>${ampelMarke(g)}</span></div>`).join('')}</div>`;
      const auftraege = (liste) => `<div class="karte">${liste.map((x) => `<a class="zeile" href="#/p/${encodeURIComponent(x.projekt.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(x.projekt))}</span><span class="zeile-sub">${esc(kundeName(x.projekt.kundeId))} · Erlös ${esc(formatEuro(x.erloes))}</span></span><span class="nk-wert"><b class="${x.db < 0 ? 'nk-minus' : ''}">${esc(formatEuro(x.db))}</b>${ampelMarke(x)}</span></a>`).join('')}</div>`;
      return db.auftraege.length ? `
    <h2 class="h2" id="deckungsbeitrag">Deckungsbeitrag <small>Erlös − Material − Lohn − Fremdleistungen</small></h2>
    <div class="kennzahlen">
      <div><span class="zahl">${esc(formatEuro(db.gesamt.db))}</span><span>Deckungsbeitrag ${esc(String(db.jahr))}</span></div>
      <div><span class="zahl">${esc(prozent(db.gesamt.quote))}</span><span>DB-Quote</span></div>
      <div><span class="zahl">${esc(formatEuro(db.gesamt.fremd))}</span><span>Fremdleistungen</span></div>
    </div>
    <p class="mute klein">Ampel: rot unter ${AMPEL_GRENZE.rot} %, gelb unter ${AMPEL_GRENZE.gelb} %, grün ab ${AMPEL_GRENZE.gelb} % vom Erlös. Werte aus der Nachkalkulation (Zeiten, Einkäufe, Belege).</p>
    <div class="label">Je Kunde</div>${gruppe(db.kunden)}
    <div class="label" style="margin-top:12px">Je Auftragsart</div>${gruppe(db.arten)}
    <div class="label" style="margin-top:12px">Top ${db.top.length}</div>${auftraege(db.top)}
    ${db.flop.length ? `<div class="label" style="margin-top:12px">Flop ${db.flop.length} <span class="mute" style="text-transform:none;letter-spacing:0">(schwächster zuerst)</span></div>${auftraege(db.flop)}` : ''}
    <button type="button" class="btn sekundaer block" id="db-csv" style="margin-top:10px">Deckungsbeiträge als CSV</button>` : '';
    })()}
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
  view.querySelector('#db-csv')?.addEventListener('click', async () => {
    const csv = deckungsbeitragCsv(db, { titel: anzeigeTitel, kundeName });
    try { await plattform.speichere(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), `Deckungsbeitraege_${auswertungJahr}.csv`); } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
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
        const { blob, dateiname } = await (await import('../pdf.js')).stundenzettelPdf({ sz, betrieb });
        await plattform.speichere(blob, dateiname);
      }
    } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); } finally { b.disabled = false; }
  }));
}

export async function renderStundensatz() {
  const [akten, basis, belege] = await Promise.all([store.list('mitarbeiter').catch(() => []), tafel.mitarbeiter().catch(() => []), store.list('belege').catch(() => [])]);
  const akteVon = Object.fromEntries(akten.map((a) => [a.id, a]));
  const vorschlag = vsVorschlag({ mitarbeiter: basis.map((m) => ({ ...(akteVon[m.id] || {}), ...m, lohn: akteVon[m.id]?.lohn ?? m.lohn, lohnart: akteVon[m.id]?.lohnart ?? m.lohnart })), belege, heute: heuteIso() });
  const gespeichert = betrieb.kalkulationsgrundlage || null;
  const w = { ...VS_STANDARD, ...(gespeichert || {}), gemeinkosten: { ...(gespeichert?.gemeinkosten || {}) } };
  if (!gespeichert) {
    if (vorschlag.monteure) w.monteure = vorschlag.monteure;
    if (vorschlag.lohn) w.lohn = vorschlag.lohn;
  }
  const zr = zeitraumVon(w);
  const zk = ZEITRAEUME[zr].kurz;
  w.inhaberStunden = imZeitraum(w.inhaberStunden, zr);
  const zahlText = (n) => (n === '' || n == null ? '' : String(n).replace('.', ','));
  const feld = (name, label, einheit, hilfe = '') => `<label class="feld vs-feld"><span>${label}</span><span class="vs-eingabe"><input name="${name}" inputmode="decimal" value="${esc(zahlText(w[name]))}"><small>${einheit}</small></span>${hilfe ? `<small class="mute">${hilfe}</small>` : ''}</label>`;
  view.innerHTML = `
    ${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Stundensatz-Rechner</h1>
    <p class="mute" style="margin-top:-12px">Was eine verrechenbare Monteurstunde kosten muss, damit Löhne, Gemeinkosten, Wagnis und Gewinn gedeckt sind. Alle Beträge netto.</p>
    <form id="vsf">
      <div class="segment" role="radiogroup" aria-label="Kosten eingeben" style="margin-bottom:6px">
        ${Object.entries(ZEITRAEUME).map(([id, z]) => `<label><input type="radio" name="zeitraum" value="${id}" ${id === zr ? 'checked' : ''}><span>Kosten ${esc(z.titel)}</span></label>`).join('')}
      </div>
      <p class="mute klein" style="margin-top:0">${zr === 'monat' ? 'Gemeinkosten und Inhaber-Stunden als Monatswerte – gerechnet wird mit dem Zwölffachen. Urlaub, Feiertage und Krankheit bleiben Tage pro Jahr.' : 'Gemeinkosten und Inhaber-Stunden als Jahreswerte.'}</p>
      <h2 class="h2">👷 Monteure</h2>
      <div class="karte vs-gruppe">
        <label class="check"><input type="checkbox" name="mitLohngruppen" ${w.mitLohngruppen ? 'checked' : ''}> <span>Mit Lohngruppen rechnen (Meister, Geselle, Helfer, Azubi)</span></label>
        <div id="vs-lg" ${w.mitLohngruppen ? '' : 'hidden'}>
          <div class="vs-lg-kopf"><span></span><small>Anzahl</small><small>Stundenlohn brutto €/Std.</small></div>
          ${LOHNGRUPPEN.map(([id, name]) => { const g = (w.lohngruppen || []).find((x) => x.id === id) || {}; return `<div class="vs-lg-zeile"><span>${esc(name)}</span><span class="vs-eingabe"><input class="eingabe" name="lg_${id}_anzahl" inputmode="decimal" value="${esc(zahlText(g.anzahl ?? ''))}" placeholder="0" aria-label="${esc(name)} Anzahl"><small>P.</small></span><span class="vs-eingabe"><input class="eingabe" name="lg_${id}_lohn" inputmode="decimal" value="${esc(zahlText(g.lohn ?? ''))}" placeholder="0,00" aria-label="${esc(name)} Stundenlohn"><small>€</small></span></div>`; }).join('')}
          <p class="mute klein" id="vs-lg-info" style="margin:6px 0 10px">Azubi: monatliche Vergütung ÷ ca. 173 Std. Monteure und Mittellohn ergeben sich aus den Gruppen; im Bausteinrechner wählst du dann je Leistung die Lohngruppe.</p>
        </div>
        <div id="vs-einfach" ${w.mitLohngruppen ? 'hidden' : ''}>
        <div class="reihe">${feld('monteure', 'Anzahl produktive Mitarbeiter', 'Pers.', vorschlag.monteure ? `laut Team: ${vorschlag.monteure}` : '')}${feld('lohn', 'Ø Stundenlohn brutto', '€/Std.', vorschlag.lohn ? `Ø aus ${vorschlag.lohnAnzahl} Akte${vorschlag.lohnAnzahl === 1 ? '' : 'n'}: ${esc(formatEuro(vorschlag.lohn))}` : '')}</div>
        </div>
        <div class="reihe">${feld('wochenstunden', 'Wochenstunden', 'Std.')}${feld('arbeitstage', 'Arbeitstage pro Woche', 'Tage')}</div>
        <div class="reihe">${feld('urlaub', 'Urlaub', 'Tage/Jahr')}${feld('feiertage', 'Feiertage an Arbeitstagen', 'Tage/Jahr')}</div>
        <div class="reihe">${feld('krank', 'Krankheit (Ø)', 'Tage/Jahr')}${feld('unproduktiv', 'Nicht verrechenbar', '%', 'Fahrt, Lager, Aufräumen, Gewährleistung')}</div>
        ${feld('lohnnebenkosten', 'Lohnnebenkosten', '%', 'Arbeitgeberanteil Sozialversicherung, Berufsgenossenschaft, Umlagen, ggf. Weihnachts-/Urlaubsgeld – oft 25–35 %')}
        ${feld('inhaberStunden', 'Verrechenbare Stunden des Inhabers', `Std./${zk}`, 'wenn du selbst mitarbeitest; sein Gehalt dann unten als Unternehmerlohn')}
      </div>
      <h2 class="h2">🏢 Gemeinkosten ${esc(ZEITRAEUME[zr].titel)}</h2>
      <div class="karte vs-gruppe">
        ${GEMEINKOSTEN.map(([k, l]) => `<label class="feld vs-feld"><span>${esc(l)}</span><span class="vs-eingabe"><input name="gk_${k}" inputmode="decimal" value="${esc(zahlText(imZeitraum(w.gemeinkosten[k] ?? '', zr)))}" placeholder="0"><small>€/${zk}</small></span></label>`).join('')}
        ${vorschlag.belegAnzahl ? `<p class="mute klein">Eingangsrechnungen „Sonstiges“ ohne Projekt der letzten 12 Monate: <b>${esc(formatEuro(vorschlag.gemeinkostenBelege))}</b>${zr === 'monat' ? ` (Ø ${esc(formatEuro(imZeitraum(vorschlag.gemeinkostenBelege, 'monat')))} im Monat)` : ''} (${vorschlag.belegAnzahl}) <button type="button" class="link-knopf" id="vs-belege">bei „Sonstiges“ eintragen</button></p>` : ''}
      </div>
      <h2 class="h2">📈 Wagnis, Gewinn, Material</h2>
      <div class="karte vs-gruppe">
        <div class="reihe">${feld('wagnis', 'Wagnis', '%', 'Ausfälle, Forderungsverluste')}${feld('gewinn', 'Gewinn', '%')}</div>
        ${feld('materialgemeinkosten', 'Materialgemeinkosten', '%', 'Einkauf, Lager, Transport, Verschnitt, Gewährleistung')}
      </div>
    </form>
    <div id="vs-ergebnis"></div>
    <p class="mute klein">Richtwert-Rechnung zur eigenen Kalkulation; sie ersetzt keine betriebswirtschaftliche Beratung.</p>`;
  const form = view.querySelector('#vsf');
  const box = view.querySelector('#vs-ergebnis');
  const eingabe = () => jahresWerte(formularDaten(form));
  const euro = (n) => formatEuro(n);
  const zeichne = () => {
    let r;
    try { r = verrechnungssatz(eingabe()); } catch (err) { box.innerHTML = `<p class="hinweis-band">${esc(err.message)}</p>`; return null; }
    if (!r.ok) { box.innerHTML = `<p class="hinweis-band">${esc(r.fehler)}</p>`; return r; }
    const v = satzVergleich(r, betrieb.stundensatz);
    const balken = [['Lohn', r.anteile.lohn, 'l'], ['Gemeinkosten', r.anteile.gemein, 'g'], ['Wagnis', r.anteile.wagnis, 'w'], ['Gewinn', r.anteile.gewinn, 'p']].filter(([, n]) => n > 0);
    box.innerHTML = `
      <h2 class="h2">Ergebnis</h2>
      <div class="karte vs-ergebnis">
        <div class="vs-satz"><span>Stundenverrechnungssatz netto</span><b>${esc(euro(r.satz))}</b><small class="mute">Selbstkosten ${esc(euro(r.selbstkosten))} · gerundet ${esc(euro(r.satzGerundet))}</small></div>
        <div class="vs-balken" aria-hidden="true">${balken.map(([, n, c]) => `<i class="vs-${c}" style="flex:${n}"></i>`).join('')}</div>
        <div class="vs-legende">${balken.map(([t, n, c]) => `<span><i class="vs-${c}"></i>${t} ${esc(euro(n))}</span>`).join('')}</div>
        <table class="vs-tabelle"><tbody>
          <tr><td>Bezahlte Stunden je Monteur</td><td>${esc(formatMenge(Math.round(r.bezahltJe)))} Std.</td></tr>
          <tr><td>davon verrechenbar</td><td>${esc(formatMenge(Math.round(r.produktivJe)))} Std. (${esc(formatMenge(Math.round(r.produktivQuote)))} %)</td></tr>
          <tr><td>Verrechenbare Stunden gesamt</td><td>${esc(formatMenge(r.produktiv))} Std.</td></tr>
          <tr><td>Lohnkosten inkl. Nebenkosten im Jahr</td><td>${esc(euro(r.lohnkosten))}</td></tr>
          <tr><td>Gemeinkosten im Jahr</td><td>${esc(euro(r.gemeinkosten))}</td></tr>
          <tr><td><b>Umsatzziel Arbeitszeit im Jahr</b></td><td><b>${esc(euro(r.umsatzZiel))}</b></td></tr>
          <tr><td>Kosten (Lohn + Gemeinkosten) im Monat</td><td>${esc(euro((r.lohnkosten + r.gemeinkosten) / 12))}</td></tr>
          <tr><td><b>Umsatzziel Arbeitszeit im Monat</b></td><td><b>${esc(euro(r.umsatzZiel / 12))}</b></td></tr>
          <tr><td>Verrechenbare Stunden im Monat</td><td>${esc(formatMenge(Math.round(r.produktiv / 12)))} Std.</td></tr>
        </tbody></table>
        ${r.lohngruppen?.length ? `<h3 class="h3" style="margin:14px 0 6px">Je Lohngruppe</h3><table class="vs-tabelle vs-lg-tabelle"><thead><tr><th></th><th>Kostensatz</th><th>Verrechnungssatz</th></tr></thead><tbody>
          ${r.lohngruppen.map((g) => `<tr><td>${esc(g.name)} <small class="mute">${esc(formatMenge(g.anzahl))} × ${esc(euro(g.lohn))}</small></td><td>${esc(euro(g.kostensatz))}</td><td><b>${esc(euro(g.satz))}</b></td></tr>`).join('')}
          <tr><td>Mittellohn (gewichtet)</td><td colspan="2">${esc(euro(r.mittellohn))} je Std. · ${esc(formatMenge(r.eingabe.monteure))} Pers.</td></tr>
        </tbody></table><p class="mute klein" style="margin-top:4px">Kostensatz = Lohnkosten der Gruppe je verrechenbare Stunde + Gemeinkosten je Stunde. Der Bausteinrechner nimmt ihn, wenn du dort die Lohngruppe wählst.</p>` : ''}
        ${v ? `<p class="vs-vergleich ${v.reicht ? 'ok' : v.deckt ? 'warn' : 'rot'}">Aktuell kalkulierst du mit <b>${esc(euro(v.aktuell))}</b>. ${esc(v.text)}${v.jahr ? ` Aufs Jahr: ${v.jahr > 0 ? '+' : '−'}${esc(euro(Math.abs(v.jahr)))}.` : ''}</p>` : ''}
        <button type="button" class="btn block" id="vs-satz">Stundensatz ${esc(euro(r.satzGerundet))} übernehmen</button>
        <p class="mute klein" style="margin:12px 0 6px">Materialaufschlag aus Materialgemeinkosten, Wagnis und Gewinn: <b>${esc(formatMenge(r.materialaufschlag))} %</b> (aktuell ${esc(formatMenge(Number(betrieb.materialaufschlag) || 0))} %).</p>
        <button type="button" class="btn sekundaer block" id="vs-material">Materialaufschlag ${esc(formatMenge(Math.round(r.materialaufschlag)))} % übernehmen</button>
      </div>`;
    box.querySelector('#vs-satz').addEventListener('click', async () => {
      await speichereBetrieb({ stundensatz: r.satzGerundet, kalkulationsgrundlage: { ...r.eingabe, gespeichertAm: new Date().toISOString() } });
      toast(`Stundensatz ${euro(r.satzGerundet)} gilt ab jetzt für neue Kalkulationen und Bausteine`, 'ok');
      zeichne();
    });
    box.querySelector('#vs-material').addEventListener('click', async () => {
      await speichereBetrieb({ materialaufschlag: Math.round(r.materialaufschlag), kalkulationsgrundlage: { ...r.eingabe, gespeichertAm: new Date().toISOString() } });
      toast(`Materialaufschlag ${Math.round(r.materialaufschlag)} % übernommen`, 'ok');
      zeichne();
    });
    return r;
  };
  // Zeitraum wechseln: aktuelle Werte als Jahreswerte merken, Seite im neuen Zeitraum zeigen
  form.querySelectorAll('input[name="zeitraum"]').forEach((r) => r.addEventListener('change', async (ev) => {
    ev.stopPropagation();
    const d = formularDaten(form);
    try {
      const jahr = vsEingabe(jahresWerte({ ...d, zeitraum: zr }));
      await speichereBetrieb({ kalkulationsgrundlage: { ...jahr, zeitraum: r.value, gespeichertAm: new Date().toISOString() } });
    } catch (err) { toast(err.message, 'fehler'); }
    route();
  }));
  let merken = null;
  form.addEventListener('input', (ev) => {
    if (ev.target.name === 'zeitraum') return;
    zeichne();
    // Eingaben merken, damit der Stand beim nächsten Öffnen wieder da ist
    clearTimeout(merken);
    merken = setTimeout(() => { try { const r = verrechnungssatz(eingabe()); speichereBetrieb({ kalkulationsgrundlage: { ...r.eingabe, gespeichertAm: new Date().toISOString() } }).catch(() => {}); } catch { /* ungültig: nicht speichern */ } }, 1200);
  });
  form.querySelector('[name="mitLohngruppen"]').addEventListener('change', (ev) => {
    view.querySelector('#vs-lg').hidden = !ev.target.checked;
    view.querySelector('#vs-einfach').hidden = ev.target.checked;
  });
  form.addEventListener('submit', (e) => e.preventDefault());
  view.querySelector('#vs-belege')?.addEventListener('click', () => {
    form.querySelector('[name="gk_sonstiges"]').value = zahlText(imZeitraum(vorschlag.gemeinkostenBelege, zr));
    form.dispatchEvent(new Event('input'));
  });
  zeichne();
}

export async function renderBausteinrechner(id) {
  const alt = id ? await store.get('bausteine', decodeURIComponent(id)).catch(() => null) : null;
  const { v, quelle } = brVorgaben();
  const w = { ...v, ...(alt?.kalkulation || {}) };
  // Lohngruppen aus dem Stundensatz-Rechner: Kostensatz je Gruppe
  const lgs = brAusStundensatzRechner().rechner?.lohngruppen || [];
  if (!alt && betrieb.bausteinrechner?.lohngruppe) w.lohngruppe = betrieb.bausteinrechner.lohngruppe;
  const lgAktiv = lgs.find((g) => g.id === w.lohngruppe);
  if (lgAktiv) w.kostensatz = lgAktiv.kostensatz;
  else delete w.lohngruppe;
  const st = { material: (w.material || []).map((m) => ({ ...m })) };
  if (!st.material.length) st.material.push({ bezeichnung: '', menge: 1, einheit: 'Stk.', ek: '' });
  const zt = (n) => (n === '' || n == null ? '' : String(n).replace('.', ','));
  const feld = (name, label, einheit, hilfe = '', wert = w[name]) => `<label class="feld vs-feld"><span>${label}</span><span class="vs-eingabe"><input name="${name}" inputmode="decimal" value="${esc(zt(wert))}"><small>${einheit}</small></span>${hilfe ? `<small class="mute">${hilfe}</small>` : ''}</label>`;
  view.innerHTML = `
    ${kopf({ zurueck: alt ? '#/bausteine' : '#/profil' })}
    <h1 class="h1">Bausteinrechner</h1>
    <p class="mute" style="margin-top:-12px">Preis einer Leistung aus Arbeitszeit, Fahrt, Material und Zuschlägen – auf Wunsch gleich als Leistungsbaustein speichern. Alle Beträge netto.</p>
    <form id="brf">
      <h2 class="h2">🔧 Leistung</h2>
      <div class="karte vs-gruppe">
        <label class="feld"><span>Bezeichnung</span><input name="titel" value="${esc(alt?.titel || '')}" placeholder="z. B. Steckdose setzen (UP, Altbau)"></label>
        <div class="reihe">
          <label class="feld"><span>Einheit</span><input name="einheit" value="${esc(alt?.einheit || 'Stk.')}"></label>
          <label class="feld"><span>Gruppe (optional)</span><input name="gruppe" value="${esc(alt?.gruppe || '')}" placeholder="z. B. Elektro"></label>
        </div>
        ${feld('menge', 'Menge im Auftrag', 'Einh.', 'Rüstzeit, Fahrt und Entsorgung werden auf diese Menge verteilt')}
      </div>
      <h2 class="h2">⏱ Arbeitszeit</h2>
      <div class="karte vs-gruppe">
        <div class="reihe">${feld('minuten', 'Arbeitszeit je Einheit', 'Min.')}${feld('erschwernis', 'Erschwernis', '%', 'z. B. Altbau, Höhe, Beton')}</div>
        ${feld('ruestMinuten', 'Rüstzeit je Auftrag', 'Min.', 'Einrichten, Material holen, Aufräumen, Prüfen')}
      </div>
      <h2 class="h2">🚐 Fahrt</h2>
      <div class="karte vs-gruppe">
        <div class="reihe">${feld('fahrtMinuten', 'Fahrtzeit hin + zurück', 'Min.')}${feld('personen', 'Personen im Fahrzeug', 'Pers.')}</div>
        <div class="reihe">${feld('km', 'Strecke hin + zurück', 'km')}${feld('kmSatz', 'Fahrzeugkosten', '€/km', 'Sprit, Verschleiß, Leasing')}</div>
      </div>
      <h2 class="h2">📦 Material je Einheit</h2>
      <div class="karte vs-gruppe">
        <div id="br-material"></div>
        <div class="chips-wrap" style="margin:8px 0 12px"><button type="button" class="chip" id="br-plus">＋ Material</button></div>
        <div class="reihe">${feld('kleinmaterial', 'Kleinmaterial je Einheit (EK)', '€', 'Dübel, Klemmen, Schrauben')}${feld('entsorgung', 'Entsorgung je Auftrag', '€')}</div>
      </div>
      <h2 class="h2">📈 Kostensatz und Zuschläge</h2>
      <div class="karte vs-gruppe">
        ${lgs.length ? `<label class="feld"><span>Lohngruppe</span><select name="lohngruppe"><option value="">Eigener Kostensatz</option>${lgs.map((g) => `<option value="${esc(g.id)}" ${w.lohngruppe === g.id ? 'selected' : ''}>${esc(g.name)} – ${esc(formatEuro(g.kostensatz))}/Std.</option>`).join('')}</select><small class="mute">aus dem Stundensatz-Rechner; „Neu berechnen“ übernimmt spätere Änderungen der Gruppe</small></label>` : ''}
        ${feld('kostensatz', 'Kostensatz Lohn je Stunde', '€/Std.', lgAktiv ? `Kostensatz der Lohngruppe ${esc(lgAktiv.name)} · ohne Wagnis und Gewinn` : esc(quelle) + (/ohne Wagnis/.test(quelle) ? '' : ' · ohne Wagnis und Gewinn'))}
        ${feld('mgk', 'Materialgemeinkosten', '%', 'Einkauf, Lager, Transport, Verschnitt')}
        <div class="reihe">${feld('wagnis', 'Wagnis', '%')}${feld('gewinn', 'Gewinn', '%')}</div>
      </div>
    </form>
    <div id="br-ergebnis"></div>
    <p class="mute klein">Richtwert-Rechnung zur eigenen Kalkulation; sie ersetzt keine betriebswirtschaftliche Beratung.</p>`;
  const form = view.querySelector('#brf');
  const box = view.querySelector('#br-ergebnis');
  const matBox = view.querySelector('#br-material');
  const zeigeMaterial = () => {
    matBox.innerHTML = st.material.map((m, i) => `<div class="bs-teil" data-i="${i}">
      <div class="bs-teil-kopf"><input name="m_bezeichnung" value="${esc(m.bezeichnung || '')}" placeholder="Material, z. B. Schalterdose" aria-label="Material">
        <button type="button" class="rund klein-rund" data-weg="${i}" aria-label="Material entfernen">✕</button></div>
      <div class="bs-teil-werte">
        <label><span>Menge</span><input name="m_menge" inputmode="decimal" value="${esc(zt(m.menge))}"></label>
        <label><span>Einheit</span><input name="m_einheit" value="${esc(m.einheit || 'Stk.')}"></label>
        <label><span>EK € je Einheit</span><input name="m_ek" inputmode="decimal" value="${esc(zt(m.ek))}"></label>
        <button type="button" class="btn sekundaer klein-btn" data-katalog="${i}" title="Artikel aus dem Großhandelskatalog">🏬</button>
      </div>${m.artikelNr ? `<p class="mute klein bs-artikel">🏬 ${esc(m.lieferant || 'Großhandel')} · Art.-Nr. ${esc(m.artikelNr)}</p>` : ''}</div>`).join('');
    matBox.querySelectorAll('[data-weg]').forEach((b) => b.addEventListener('click', () => { sammleMaterial(); st.material.splice(Number(b.dataset.weg), 1); zeigeMaterial(); zeichne(); }));
    matBox.querySelectorAll('[data-katalog]').forEach((b) => b.addEventListener('click', () => {
      sammleMaterial();
      const i = Number(b.dataset.katalog);
      katalogSucheSheet({
        vorschlag: st.material[i].bezeichnung,
        onWahl: (a) => {
          st.material[i] = { ...st.material[i], bezeichnung: st.material[i].bezeichnung || a.text, einheit: a.einheit || st.material[i].einheit, ek: a.ek, artikelNr: a.nr, lieferant: a.lieferant || '', ...(a.lieferantId ? { lieferantId: a.lieferantId } : {}) };
          zeigeMaterial(); zeichne();
        },
      });
    }));
  };
  const sammleMaterial = () => {
    st.material = [...matBox.querySelectorAll('.bs-teil')].map((el) => {
      const alt2 = st.material[Number(el.dataset.i)] || {};
      const wert = (n) => el.querySelector(`[name="${n}"]`).value;
      return { ...alt2, bezeichnung: wert('m_bezeichnung').trim(), menge: wert('m_menge'), einheit: wert('m_einheit').trim(), ek: wert('m_ek') };
    });
  };
  const eingabe = () => { sammleMaterial(); const d = formularDaten(form); return { ...d, material: st.material }; };
  const euro = (n) => formatEuro(n);
  const std = (h) => `${formatMenge(Math.round(h * 100) / 100)} Std.`;
  let letzte = null;
  const zeichne = () => {
    let r;
    try { r = bausteinRechnung(eingabe(), { steuersatz: Number(betrieb.steuersatz ?? 19), stundensatz: Number(betrieb.stundensatz) || 0 }); }
    catch (err) { box.innerHTML = `<p class="hinweis-band">${esc(err.message)}</p>`; letzte = null; return; }
    letzte = r;
    const d = formularDaten(form);
    const einheit = d.einheit || 'Stk.';
    const balken = [['Arbeit & Fahrtzeit', r.anteile.arbeit, 'l'], ['Material', r.anteile.material, 'g'], ['Fahrzeug', r.anteile.fahrt, 'w'], ['Entsorgung', r.anteile.sonstiges, 'p']].filter(([, n]) => n > 0);
    const zeile = (t, n, fett = false) => `<tr><td>${fett ? `<b>${t}</b>` : t}</td><td>${fett ? `<b>${esc(euro(n))}</b>` : esc(euro(n))}</td></tr>`;
    box.innerHTML = `
      <h2 class="h2">Ergebnis</h2>
      <div class="karte vs-ergebnis">
        <div class="vs-satz"><span>Preis je ${esc(einheit)} netto</span><b id="br-preis">${esc(euro(r.jeEinheit))}</b><small class="mute">brutto ${esc(euro(r.bruttoJeEinheit))} · ${esc(std(r.stunden.jeEinheit))} je ${esc(einheit)}</small></div>
        ${balken.length ? `<div class="vs-balken" aria-hidden="true">${balken.map(([, n, c]) => `<i class="vs-${c}" style="flex:${n}"></i>`).join('')}</div>
        <div class="vs-legende">${balken.map(([t, n, c]) => `<span><i class="vs-${c}"></i>${t} ${esc(euro(n))}</span>`).join('')}</div>` : ''}
        <table class="vs-tabelle"><tbody>
          <tr><td>Stunden (Montage ${esc(std(r.stunden.montage))}${r.stunden.ruest ? `, Rüsten ${esc(std(r.stunden.ruest))}` : ''}${r.stunden.fahrt ? `, Fahrt ${esc(std(r.stunden.fahrt))}` : ''})</td><td>${esc(std(r.stunden.gesamt))}</td></tr>
          ${zeile('Lohnkosten Montage und Rüsten', r.lohn)}
          ${r.fahrt ? zeile(`Fahrt (Zeit ${euro(r.fahrtZeit)} + Fahrzeug ${euro(r.fahrtKm)})`, r.fahrt) : ''}
          ${r.material ? zeile(`Material (EK ${euro(r.materialEk)} + MGK ${euro(r.mgk)})`, r.material) : ''}
          ${r.sonstiges ? zeile('Entsorgung', r.sonstiges) : ''}
          ${zeile('Selbstkosten', r.selbstkosten, true)}
          ${zeile(`Wagnis ${formatMenge(r.eingabe.wagnis)} %`, r.wagnis)}
          ${zeile(`Gewinn ${formatMenge(r.eingabe.gewinn)} %`, r.gewinn)}
          ${zeile(`Preis für ${formatMenge(r.menge)} ${einheit} netto`, r.netto, true)}
          ${zeile(`brutto (${formatMenge(Number(betrieb.steuersatz ?? 19))} % USt.)`, r.brutto)}
        </tbody></table>
        ${r.stunden.gesamt ? `<p class="vs-vergleich ${r.unterStundensatz ? 'warn' : 'ok'}">Je Arbeitsstunde bleiben nach Material-EK und Fahrzeugkosten <b>${esc(euro(r.erloesJeStunde))}</b>${Number(betrieb.stundensatz) ? ` – dein Stundensatz ist ${esc(euro(betrieb.stundensatz))}.${r.unterStundensatz ? ' Die Leistung liegt darunter: Zeit, Zuschläge oder Kostensatz prüfen.' : ''}` : '.'}</p>` : ''}
        <button type="button" class="btn block" id="br-speichern">${alt ? 'Baustein aktualisieren' : 'Als Leistungsbaustein speichern'}</button>
        <p class="mute klein" style="margin:8px 0 0">Im Baustein stehen feste Preise je ${esc(einheit)} (Arbeit ${esc(euro(r.verkaufssatz))}/Std. inkl. Wagnis und Gewinn)${r.menge > 1 ? `; Rüstzeit, Fahrt und Entsorgung anteilig für ${esc(formatMenge(r.menge))} ${esc(einheit)}` : ''}${/\.$/.test(r.menge > 1 ? einheit : '') ? '' : '.'}</p>
      </div>`;
    box.querySelector('#br-speichern').addEventListener('click', speichern);
  };
  const speichern = async () => {
    if (!letzte) return;
    const d = formularDaten(form);
    if (!String(d.titel || '').trim()) { toast('Bitte eine Bezeichnung für die Leistung eingeben.', 'fehler'); form.querySelector('[name=titel]').focus(); return; }
    try {
      const e = bausteinAusRechnung(letzte, { titel: d.titel, einheit: d.einheit, gruppe: d.gruppe });
      const b = bausteinAusEingabe(e, { alt, id: uid(), uidFn: uid });
      b.kalkulation = { ...letzte.eingabe, material: st.material.filter((m) => m.bezeichnung || m.ek).map((m, i) => ({ ...letzte.eingabe.material[i], ...(m.artikelNr ? { artikelNr: m.artikelNr, lieferant: m.lieferant || '', ...(m.lieferantId ? { lieferantId: m.lieferantId } : {}) } : {}) })) };
      await store.put('bausteine', b);
      const k = letzte.eingabe;
      const gemerktAlt = betrieb.bausteinrechner || {};
      await speichereBetrieb({ bausteinrechner: { kostensatz: k.lohngruppe ? gemerktAlt.kostensatz ?? k.kostensatz : k.kostensatz, kmSatz: k.kmSatz, mgk: k.mgk, wagnis: k.wagnis, gewinn: k.gewinn, lohngruppe: k.lohngruppe || '' } }).catch(() => {});
      toast(`Baustein „${b.titel}“ gespeichert – ${formatEuro(bausteinPreis(b, await bausteinKontext()).gesamt)} je ${b.einheit}`, 'ok');
      geheZu('#/bausteine');
    } catch (err) { toast(err.message, 'fehler'); }
  };
  view.querySelector('#br-plus').addEventListener('click', () => { sammleMaterial(); st.material.push({ bezeichnung: '', menge: 1, einheit: 'Stk.', ek: '' }); zeigeMaterial(); matBox.querySelector('.bs-teil:last-child [name=m_bezeichnung]').focus(); });
  const lgWahl = form.querySelector('[name="lohngruppe"]');
  lgWahl?.addEventListener('input', () => {
    const g = lgs.find((x) => x.id === lgWahl.value);
    if (g) form.kostensatz.value = String(g.kostensatz).replace('.', ',');
  });
  form.kostensatz.addEventListener('input', () => {
    const g = lgs.find((x) => x.id === lgWahl?.value);
    if (g && Math.abs(Number(String(form.kostensatz.value).replace(',', '.')) - g.kostensatz) > 0.004) lgWahl.value = '';
  });
  form.addEventListener('input', zeichne);
  form.addEventListener('submit', (e) => e.preventDefault());
  zeigeMaterial();
  zeichne();
}

let wbZurueck = 0;

export async function renderWochenbericht() {
  const [projekte, zeiten, ma] = await Promise.all([store.list('projekte'), werkoraTeam() ? Promise.resolve([]) : zeitQuelle.liste().catch(() => []), tafel.mitarbeiter().catch(() => [])]);
  const stichtag = plusTageIso(wochenStart(heuteIso()), -7 * wbZurueck);
  const r = wochenbericht({ projekte, zeiten, mitarbeiter: ma, betrieb, heute: stichtag, zielProduktiv: zielAusBetrieb(betrieb) });
  const e = (n) => esc(formatEuro(n));
  const diff = r.umsatz - r.umsatzVorher;
  const kachel = (titel, wert, sub = '', klasse = '', href = '') => `<${href ? `a href="${href}"` : 'div'} class="kachel ${klasse}"><span class="kachel-titel">${esc(titel)}</span><b>${wert}</b>${sub ? `<span class="kachel-sub">${sub}</span>` : ''}</${href ? 'a' : 'div'}>`;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Wochenbericht</h1>
    <div class="wb-woche">
      <button type="button" class="rund klein-rund" id="wb-zurueck" aria-label="Woche davor">‹</button>
      <b>KW ${r.kw} · ${esc(formatDatum(r.von))} – ${esc(formatDatum(r.bis))}</b>
      <button type="button" class="rund klein-rund" id="wb-vor" aria-label="Woche danach" ${wbZurueck ? '' : 'disabled'}>›</button>
    </div>
    <div class="label"><span>Letzte Woche</span></div>
    <div class="kacheln wb-kacheln">
      ${kachel('Umsatz (Rechnungen netto)', e(r.umsatz), `${r.rechnungen} Rechnung${r.rechnungen === 1 ? '' : 'en'}${r.umsatzVorher || r.umsatz ? ` · ${diff >= 0 ? '▲' : '▼'} ${e(Math.abs(diff))} zur Vorwoche` : ''}`)}
      ${kachel('Zahlungseingang', e(r.eingang), 'bezahlte Rechnungen und Teilzahlungen (brutto)')}
      ${kachel('Neue Angebote', String(r.angebote), e(r.angebotsvolumen))}
      ${kachel('Gearbeitete Stunden', `${esc(formatMenge(r.stunden))} Std.`, r.produktiv === null ? 'keine Zeiten erfasst' : `${r.produktiv} % auf Aufträgen (Ziel ${r.zielProduktiv} %)`, r.produktiv !== null && r.produktiv < r.zielProduktiv - 5 ? 'warn' : '', '#/produktiv')}
    </div>
    <div class="label"><span>Stand heute</span></div>
    <div class="kacheln wb-kacheln">
      ${kachel('Offene Rechnungen', e(r.offen), `${r.offenAnzahl} offen${r.ueberfaellig ? ` · <b>${e(r.ueberfaellig)} überfällig</b>` : ''}`, r.ueberfaellig ? 'warn' : '', '#/rechnungen')}
      ${kachel('Offene Angebote', e(r.angeboteOffen), `${r.angeboteOffenAnzahl} warten auf Antwort`, '', '#/angebote')}
      ${kachel('Auftragsbestand', e(r.auftragsbestand), `${r.auftraege} laufende Aufträge`)}
      ${kachel('Stundenbudget', r.budgetWarnungen ? `${r.budgetWarnungen} kritisch` : '✓ alles im Plan', r.budgetUeber ? `${r.budgetUeber} über den kalkulierten Stunden` : 'ab 80 % der kalkulierten Stunden', r.budgetUeber ? 'warn' : '', '#/')}
      ${r.jahresziel ? kachel('Jahresziel', `${r.jahresziel.prozent} %`, r.jahresziel.vorsprung >= 0 ? `${e(r.jahresziel.vorsprung)} vor Plan` : `${e(-r.jahresziel.vorsprung)} hinter Plan`, r.jahresziel.vorsprung < 0 ? 'warn' : '', '#/uebersicht') : ''}
    </div>
    <p class="mute klein" style="margin-top:12px">📲 Montags früh kommt eine Kurzfassung als Benachrichtigung – einschalten unter Menü › Konto › Benachrichtigungen („Wochenbericht“). Gezählt wird, was die App beim letzten Öffnen kannte.</p>`;
  view.querySelector('#wb-zurueck').addEventListener('click', () => { wbZurueck += 1; route(); });
  view.querySelector('#wb-vor').addEventListener('click', () => { wbZurueck = Math.max(0, wbZurueck - 1); route(); });
}

export async function renderLiquiditaet() {
  const e = liqEinst();
  const heute = heuteIso();
  const [projekte, belege, vertraege, kunden, kasse] = await Promise.all([
    store.list('projekte'), store.list('belege').catch(() => []), store.list('vertraege').catch(() => []), store.list('kunden'), store.list('kasse').catch(() => []),
  ]);
  const verzugTage = zahlungsVerzug(projekte, heute);
  const verzug = e.verzug && verzugTage ? verzugTage : 0;
  const bis = plusTageIso(wochenStart(heute), LIQ_WOCHEN * 7 - 1);
  const { posten, ohneDatum } = liquiditaetsPosten({ projekte, belege, vertraege, kunden, betrieb, heute, bis, verzug, fest: [...(e.fest || []), ...bvFesteKosten(betrieb.betriebsvertraege || [], heute)] });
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

let kasseMonatWahl = '';

const MONATSNAMEN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

const monatGrenzen = (jm) => {
  const [j, m] = jm.split('-').map(Number);
  return { von: `${jm}-01`, bis: `${jm}-${String(new Date(j, m, 0).getDate()).padStart(2, '0')}`, name: `${MONATSNAMEN[m - 1]} ${j}` };
};

export async function renderKasse() {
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
    <label class="btn sekundaer block" style="margin:0 0 12px">📷 Kassenbon scannen<input type="file" id="ka-bon" hidden accept="image/*,application/pdf" capture="environment"></label>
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
        <span class="zeile-sub">${esc([formatDatum(e.datum), KASSE_ARTEN[e.art].name, ['einnahme', 'ausgabe'].includes(e.art) ? `${e.steuersatz} %` : '', e.belegNr ? `Beleg ${e.belegNr}` : '', e.beleg?.url ? '🧾 Bon' : '', storniert.has(e.id) ? 'storniert' : '', e.stornoVon ? `Storno zu Nr. ${nrById[e.stornoVon] ?? '?'}` : '', `Bestand ${formatEuro(e.saldo)}`].filter(Boolean).join(' · '))}</span></span>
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
  view.querySelector('#ka-bon')?.addEventListener('change', (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (f) kasseSheet('ausgabe', eintraege, { datei: f });
  });
  view.querySelector('#ka-zaehlen')?.addEventListener('click', () => kassensturzSheet(eintraege));
  view.querySelectorAll('[data-ka]').forEach((b) => b.addEventListener('click', () => kasseDetail(eintraege.find((e) => e.id === b.dataset.ka), eintraege)));
  view.querySelector('#ka-csv').addEventListener('click', async () => {
    try { await plattform.speichere(new Blob([kassenCsv(eintraege, { von: g.von, bis: g.bis })], { type: 'text/csv;charset=utf-8' }), `Kassenbuch_${kasseMonatWahl}.csv`); } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
  });
  view.querySelector('#ka-pdf').addEventListener('click', () => pdfSheet({
    titel: 'Kassenbuch', untertitel: g.name,
    erzeuge: async () => (await import('../pdf.js')).kassenbuchPdf({ betrieb, titel: g.name, monat: mon }),
  }));
}

function kasseSheet(art, eintraege, { datei: startDatei = null } = {}) {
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
      ${art === 'ausgabe' ? `<div class="reihe">
        <label class="feld"><span>Kostenart</span><select name="kostenart"><option value="">– bitte wählen –</option>${KASSE_KOSTENARTEN.map((k) => `<option value="${k}">${esc(KOSTENARTEN[k])}</option>`).join('')}</select></label>
        <label class="feld"><span>Auftrag (optional)</span><select name="projektId"><option value="">– kein Auftrag –</option></select></label>
      </div>
      <p class="mute klein" id="kaf-zuordnung" hidden></p>` : ''}
      ${['einnahme', 'ausgabe'].includes(art) ? `<div class="karte" id="kaf-bon" style="padding:10px;margin-bottom:10px">
        <div class="reihe" style="align-items:center">
          <img id="kaf-bon-bild" alt="Kassenbon" hidden style="max-height:90px;max-width:90px;border-radius:6px;object-fit:cover">
          <span class="mute klein" id="kaf-bon-text" style="flex:1">${art === 'ausgabe' ? 'Kassenbon fotografieren – die KI trägt Betrag, Datum, Steuersatz und Geschäft ein.' : 'Quittung fotografieren und an die Buchung hängen.'}</span>
          <label class="btn sekundaer" style="margin:0">📷 Bon<input type="file" id="kaf-bon-datei" hidden accept="image/*,application/pdf" capture="environment"></label>
        </div>
      </div>` : ''}
      <button class="btn block" type="submit">Buchen</button>
      <p class="mute klein">Nach dem Buchen nicht mehr änderbar – nur noch per Storno.</p>
    </form>`);
  let kontext = null;
  const kontextLaden = (async () => {
    if (art !== 'ausgabe') return null;
    const [projekte, kunden, zeiten, termine] = await Promise.all([
      store.list('projekte').catch(() => []), store.list('kunden').catch(() => []),
      zeitQuelle.liste().catch(() => []), tafel.termine().catch(() => []),
    ]);
    const offen = projekte.filter((p) => p && !p._geloescht && !['abgelehnt', 'storniert', 'bezahlt'].includes(p.status));
    kontext = { projekte: offen, kunden, zeiten, termine };
    const sel = s.querySelector('[name="projektId"]');
    if (sel) sel.insertAdjacentHTML('beforeend', offen.map((p) => `<option value="${esc(p.id)}">${esc(projektTitel(p, kunden))}</option>`).join(''));
    return kontext;
  })();
  const zuordnen = async (erkannt) => {
    const k = await kontextLaden;
    if (!k || !s.isConnected) return;
    const hinweise = [];
    const ka = kassenbonKostenart(erkannt);
    if (ka && !form.kostenart.value) { form.kostenart.value = ka; hinweise.push(`Kostenart „${KOSTENARTEN[ka]}“ vorgeschlagen`); }
    if (!form.projektId.value) {
      const ausText = erkannt ? projektVorschlag(erkannt, k.projekte, k.kunden) : null;
      const v = kassenbonAuftrag({ datum: form.datum.value, projekte: k.projekte, zeiten: k.zeiten, termine: k.termine, ausText });
      if (v) {
        form.projektId.value = v.projektId;
        hinweise.push(`Auftrag „${projektTitel(k.projekte.find((p) => p.id === v.projektId), k.kunden)}“ vorgeschlagen (${v.grund})`);
      }
    }
    const h = s.querySelector('#kaf-zuordnung');
    if (h) { h.hidden = !hinweise.length; h.textContent = hinweise.length ? `${hinweise.join(' · ')} – bitte prüfen.` : ''; }
  };
  let bon = null; // { blob, name } – wird erst beim Buchen hochgeladen
  let leseNr = 0;
  const form = s.querySelector('#kaf');
  const bonWaehlen = async (file) => {
    const nr = ++leseNr;
    const text = s.querySelector('#kaf-bon-text');
    let d;
    try { d = await belegDatei(file); } catch (err) { toast(err.message, 'fehler'); return; }
    bon = { blob: d.blob, name: `Kassenbon ${heuteIso()}${d.quelle === 'pdf' ? '.pdf' : '.jpg'}` };
    const bild = s.querySelector('#kaf-bon-bild');
    if (d.quelle !== 'pdf') { bild.src = d.dataUrl; bild.hidden = false; } else bild.hidden = true;
    if (art !== 'ausgabe' || mitarbeiterModus) { text.textContent = '✓ Bon wird an die Buchung gehängt.'; return; }
    text.textContent = 'Bon wird gelesen …';
    let erkannt = null;
    try { erkannt = await ki.beleg({ datei: d.dataUrl }); } catch (err) { if (nr === leseNr) { text.textContent = `✓ Bon angehängt. Die KI konnte ihn nicht lesen (${err.message}) – bitte die Felder selbst ausfüllen.`; await zuordnen(null); } return; }
    if (nr !== leseNr || !s.isConnected) return;
    const v = kassenbonVorschlag(erkannt, { heute: heuteIso() });
    for (const [k, w] of Object.entries(v)) if (form[k] && !(k === 'text' && form.text.value)) form[k].value = w;
    await zuordnen(erkannt);
    text.textContent = Object.keys(v).length ? '✓ Bon gelesen – bitte die Angaben prüfen.' : '✓ Bon angehängt. Nichts erkannt – bitte die Felder selbst ausfüllen.';
  };
  s.querySelector('#kaf-bon-datei')?.addEventListener('change', (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (f) bonWaehlen(f);
  });
  if (startDatei) bonWaehlen(startDatei);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    const knopf = e.target.querySelector('button[type="submit"]');
    knopf.disabled = true;
    let ablage = null;
    try {
      if (bon) {
        try {
          const a = await dateien.hochladen(`kasse-${uid()}`, bon.name, bon.blob, bon.blob.type || 'image/jpeg');
          ablage = { ...a, name: bon.name, mime: bon.blob.type || 'image/jpeg' };
          d.beleg = ablage;
        } catch (err) {
          throw new Error(`Der Bon konnte nicht hochgeladen werden (${err.message}). Bitte noch einmal versuchen.`);
        }
      }
      const [b] = await kasseBuchen(({ nr, ids, eintraege: alle }) => [kassenBuchung(d, { id: ids[0], nr, eintraege: alle, heute: heuteIso(), von: meinName(), kleinunternehmer: ku })], {
        projektId: art === 'ausgabe' ? d.projektId : '',
        projektAendern: (p, [buchung]) => {
          const ek = kassenEinkauf(buchung, { kleinunternehmer: ku });
          return ek ? { ...p, einkaeufe: [...(p.einkaeufe || []).filter((x) => x.id !== ek.id), ek] } : null;
        },
      });
      schliesseSheet();
      toast(`Gebucht: Nr. ${b.nr} · ${formatEuro(b.betrag)}`, 'ok');
      kasseMonatWahl = b.datum.slice(0, 7);
      route();
    } catch (err) {
      if (ablage?.pfad) await dateien.loeschen(ablage.pfad).catch(() => {});
      knopf.disabled = false; toast(err.message, 'fehler');
    }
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
    ['einnahme', 'ausgabe'].includes(e.art) ? ['Steuersatz', `${e.steuersatz} %`] : null, e.belegNr ? ['Beleg', e.belegNr] : null, e.kostenart ? ['Kostenart', KOSTENARTEN[e.kostenart] || e.kostenart] : null, e.projektId ? ['Auftrag', 'zugeordnet (zählt in der Nachkalkulation)'] : null,
    e.stornoVon ? ['Storno zu', `Nr. ${nrById[e.stornoVon] ?? '?'}`] : null, stornoNr ? ['Storniert durch', `Nr. ${stornoNr}`] : null,
    e.art === 'zaehlung' ? ['Gezählt', `${formatEuro(e.ist)} (Buchbestand ${formatEuro(e.soll)})`] : null,
    ['Erfasst', `${zeitpunkt(e.erfasstAm, { uhr: true })}${e.erfasstVon ? ` · ${e.erfasstVon}` : ''}`]].filter(Boolean)
    .map(([k, v]) => `<div class="zeile"><span class="zeile-main"><span class="zeile-sub">${esc(k)}</span><span class="zeile-titel">${esc(v)}</span></span></div>`).join('')}
    </div>
    ${e.beleg?.url ? `<a class="btn sekundaer block" style="margin-top:10px" href="${esc(e.beleg.url)}" target="_blank" rel="noopener">🧾 Kassenbon ansehen</a>` : ''}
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
      const [b] = await kasseBuchen(({ nr, ids, eintraege: alle }) => [stornoBuchung(alle.find((x) => x.id === e.id) || e, { id: ids[0], nr, eintraege: alle, heute: heuteIso(), von: meinName(), grund })], {
        projektId: e.art === 'ausgabe' ? e.projektId : '',
        projektAendern: (p) => ((p.einkaeufe || []).some((x) => x.id === `kasse-${e.id}`) ? { ...p, einkaeufe: p.einkaeufe.filter((x) => x.id !== `kasse-${e.id}`) } : null),
      });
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

let eingangFilter = 'alle';

const BELEG_ART_NAME = Object.fromEntries(BELEG_ARTEN);

// Rechnungen im Postfach: Gmail nach Mails mit PDF-/XML-Rechnung durchsuchen und
// die noch nicht übernommenen anbieten. Übernommen wird nur auf Klick (KI liest,
// Kostenart und Auftrag werden vorgeschlagen, vor dem Speichern prüfbar).
const PF_IGNORIERT = 'kk-postfach-rechnung-ignoriert';
const pfIgnoriert = () => { try { return JSON.parse(localStorage.getItem(PF_IGNORIERT) || '[]'); } catch { return []; } };
let pfCache = null;
async function zeigePostfachRechnungen(host, belege) {
  if (!host) return;
  if (!pfCache || Date.now() - pfCache.zeit > 5 * 60000) {
    const { nachrichten } = await mail.liste({ q: postfachRechnungSuche(45), max: 15 });
    const voll = [];
    for (let i = 0; i < nachrichten.length; i += 5) voll.push(...await Promise.all(nachrichten.slice(i, i + 5).map((n) => mail.nachricht(n.id))));
    pfCache = { zeit: Date.now(), liste: voll.map((n) => {
      const von = mailAdresse(kopfWert(n, 'From'));
      return { id: n.id, anhaenge: nachrichtAnhaenge(n), von: von.name || von.email, email: von.email, betreff: kopfWert(n, 'Subject'), datum: Number(n.internalDate) ? new Date(Number(n.internalDate)).toISOString().slice(0, 10) : '' };
    }) };
  }
  if (!host.isConnected) return;
  const vorschlaege = postfachVorschlaege(pfCache.liste, belege, { ignoriert: pfIgnoriert() });
  if (!vorschlaege.length) { host.innerHTML = '<p class="mute klein">📨 Keine neuen Rechnungen im Postfach (letzte 45 Tage).</p>'; return; }
  host.innerHTML = `<h2 class="h2">📨 Rechnungen im Postfach <small>${vorschlaege.length}</small></h2>
    <p class="mute klein" style="margin-top:-6px">Mails mit PDF- oder E-Rechnung, die noch nicht erfasst sind. „Übernehmen“ liest die Rechnung (E-Rechnung direkt, sonst KI), schlägt Kostenart und Auftrag vor – du prüfst vor dem Speichern.</p>
    <div class="karte" style="margin-bottom:14px">${vorschlaege.map((v, i) => `<div class="zeile" data-pf-zeile="${i}"><span class="aufgabe-icon" aria-hidden="true">📎</span>
      <span class="zeile-main"><span class="zeile-titel">${esc(v.von || 'Unbekannt')}${v.betreff ? ` <small class="mute">${esc(v.betreff.slice(0, 80))}</small>` : ''}</span><span class="zeile-sub">${esc([v.anhang.name, v.datum ? formatDatum(v.datum) : ''].filter(Boolean).join(' · '))}</span></span>
      <span class="reihe" style="gap:6px;flex:none"><button type="button" class="btn klein" data-pf-nehmen="${i}">Übernehmen</button><button type="button" class="btn klein sekundaer" data-pf-weg="${i}" aria-label="Ignorieren">✕</button></span></div>`).join('')}</div>`;
  host.querySelectorAll('[data-pf-nehmen]').forEach((b) => b.addEventListener('click', async () => {
    const v = vorschlaege[Number(b.dataset.pfNehmen)];
    b.disabled = true;
    try {
      const daten = v.anhang.daten || await mail.anhang(v.mailId, v.anhang.anhangId);
      const mime = v.anhang.mime === 'application/octet-stream' && /\.xml$/i.test(v.anhang.name) ? 'application/xml' : v.anhang.mime;
      const datei = new File([base64urlBytes(daten)], v.anhang.name, { type: mime });
      await belegMitKi(datei, { quelle: 'postfach', lieferant: String(v.von || '').slice(0, 120), mail: { id: v.mailId, anhang: v.anhang.anhangId || v.anhang.name } });
    } catch (err) { toast(err.message || 'Anhang nicht lesbar', 'fehler'); }
    b.disabled = false;
  }));
  host.querySelectorAll('[data-pf-weg]').forEach((b) => b.addEventListener('click', () => {
    const v = vorschlaege[Number(b.dataset.pfWeg)];
    try { localStorage.setItem(PF_IGNORIERT, JSON.stringify([...pfIgnoriert(), v.mailId].slice(-300))); } catch { /* privat */ }
    b.closest('[data-pf-zeile]')?.remove();
  }));
}

export async function renderEingang() {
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
    <p class="mute">Rechnungen von Großhändlern, Subunternehmern und Lieferanten: fotografieren oder als PDF wählen, die KI liest Lieferant, Nummer, Beträge und Fälligkeit aus. E-Rechnungen (XRechnung als XML, ZUGFeRD/Factur-X als PDF) liest die App direkt aus der Datei – ohne KI. Einem Projekt zugeordnet zählen sie in dessen Nachkalkulation.</p>
    ${belege.length ? `<div class="kacheln">
      <div class="kachel"><span class="kachel-titel">Offen</span><b>${esc(formatEuro(u.offenBrutto))}</b><span class="kachel-sub">${u.anzahlOffen} Rechnung${u.anzahlOffen === 1 ? '' : 'en'}, brutto</span></div>
      <div class="kachel ${u.anzahlUeberfaellig ? 'warn' : ''}"><span class="kachel-titel">Überfällig</span><b>${esc(formatEuro(u.ueberfaelligBrutto))}</b><span class="kachel-sub">${u.anzahlUeberfaellig} Rechnung${u.anzahlUeberfaellig === 1 ? '' : 'en'}</span></div>
      <div class="kachel"><span class="kachel-titel">Diesen Monat</span><b>${esc(formatEuro(u.monatNetto))}</b><span class="kachel-sub">netto eingekauft</span></div>
    </div>` : ''}
    <div class="reihe" style="margin-bottom:14px">
      <label class="btn block" style="margin:0">📷 Rechnung erfassen<input type="file" id="eg-datei" hidden accept="image/*,application/pdf,.xml,application/xml,text/xml"></label>
      <button type="button" class="btn sekundaer block" id="eg-hand" style="margin:0">＋ Ohne KI</button>
    </div>
    ${!mitarbeiterModus && mail.postfachBereit() ? '<div id="eg-postfach"><p class="mute klein">📨 Suche Rechnungen im Postfach …</p></div>' : ''}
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
  if (!mitarbeiterModus && mail.postfachBereit()) zeigePostfachRechnungen(view.querySelector('#eg-postfach'), belege).catch((err) => {
    const host = view.querySelector('#eg-postfach');
    if (host) host.innerHTML = `<p class="mute klein">📨 Postfach nicht lesbar: ${esc(err.message || String(err))}</p>`;
  });
  view.querySelectorAll('[data-eg-filter]').forEach((b) => b.addEventListener('click', () => { eingangFilter = b.dataset.egFilter; route(); }));
  view.querySelectorAll('[data-beleg]').forEach((b) => b.addEventListener('click', async () => belegSheet(belege.find((x) => x.id === b.dataset.beleg), await belegKontext())));
  view.querySelector('#eg-csv')?.addEventListener('click', async () => {
    try { await plattform.speichere(new Blob([belegeCsv(belege, projekte)], { type: 'text/csv;charset=utf-8' }), `Eingangsrechnungen_${heute}.csv`); } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
  });
}

let bankStand = null;

async function bankPosten() {
  const [projekte, kunden, belege] = await Promise.all([store.list('projekte'), store.list('kunden'), store.list('belege').catch(() => [])]);
  const kundeById = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const ausgang = offenePosten(projekte.filter((p) => !p._geloescht)).filter((o) => o.beleg?.nummer && o.betrag > 0).map((o) => {
    const k = kundeById[o.projekt.kundeId];
    const sk = !o.gezahlt ? skontoVon(o.beleg) : null;
    return { art: o.art, projektId: o.projekt.id, nummer: o.beleg.nummer, betrag: o.betrag, ...(sk ? { skonto: { betrag: rundeCent(o.betrag * (1 - sk.prozent / 100)), bis: sk.bis, prozent: sk.prozent } } : {}), name: [kundenName(k), k?.firma].filter(Boolean).join(' '), anzeige: kundenName(k), titel: o.projekt.titel || o.projekt.angebot?.betreff || '' };
  });
  const eingang = belege.filter((b) => !b._geloescht && b.status !== 'bezahlt' && b.brutto > 0)
    .map((b) => ({ art: 'beleg', belegId: b.id, nummer: b.rechnungsnummer || '', betrag: b.brutto, name: b.lieferant || '', titel: 'Eingangsrechnung' }));
  return { ausgang, eingang };
}

const postenSchluessel = (p) => (p.art === 'beleg' ? `beleg:${p.belegId}` : `${p.art}:${p.projektId}:${p.nummer}`);

const postenText = (p) => `${p.art === 'beleg' ? '🧾' : p.art === 'abschlag' ? 'Abschlag' : 'Rechnung'} ${p.nummer || ''} · ${p.anzeige || p.name || p.titel} · ${formatEuro(p.betrag)}`;

async function leseBankdatei(file) {
  const { dekodiere, entpackeZip } = await import('../datanorm.js');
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

export async function renderBank() {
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
  // Weniger als offen: Teilzahlung, der Rest bleibt offen
  const r = await bucheEingang(p.id, posten.nummer, zahlung);
  if (!r) return false;
  if (r.skonto) toast(`${posten.nummer}: bezahlt mit ${r.skonto.grund} – ${formatEuro(r.skonto.abzug)} ausgebucht`, 'ok');
  if (!r.voll) toast(`${posten.nummer}: Teilzahlung ${formatEuro(zahlung.betrag)} – noch offen ${formatEuro(r.rest)}`);
  if (r.ueberzahlt) toast(`${posten.nummer}: ${formatEuro(r.ueberzahlt)} zu viel gezahlt – bitte erstatten oder verrechnen`, 'fehler');
  return true;
}

let datevWahl = null;

function datevZeitraeume(heute = heuteIso()) {
  const j = Number(heute.slice(0, 4));
  const monate = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  return [j, j - 1].map((jahr) => `<optgroup label="${jahr}">
    <option value="${jahr}">Ganzes Jahr ${jahr}</option>
    ${[1, 2, 3, 4].map((q) => `<option value="${jahr}-Q${q}">${q}. Quartal ${jahr}</option>`).join('')}
    ${monate.map((m, i) => `<option value="${jahr}-${String(i + 1).padStart(2, '0')}">${m} ${jahr}</option>`).join('')}
  </optgroup>`).join('');
}

export async function renderDatev() {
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
    protokoll.schreibe('export', { ziel: `DATEV ${w.zeitraum}`, name: meinName() });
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
      const text = datevStapel(liste, { betrieb, von: z.von, bis: z.bis, bezeichnung: `Crafturio ${z.name}` });
      await plattform.speichere(new Blob([cp1252(text)], { type: 'text/csv' }), datevDateiname(z.von, z.bis));
      await speichereBetrieb({ datev: { ...(betrieb.datev || {}), letzterExport: { name: z.name, am: heute, anzahl: liste.length } } });
      route({ scroll: window.scrollY });
    } catch (err) {
      btn.disabled = false;
      toast(err.message || 'Export fehlgeschlagen', 'fehler');
    }
  });
}

export async function renderBetriebsvertraege() {
  const heute = heuteIso();
  const liste = bvListe();
  const u = bvUebersicht(liste, heute);
  const fristen = bvFristen(liste, heute, { tageVorher: 90 });
  const sortiert = [...liste].sort((a, b) => a.art.localeCompare(b.art) || bvTitel(a).localeCompare(bvTitel(b), 'de'));
  view.innerHTML = `${kopf({ zurueck: '#/' })}
    <h1 class="h1">📑 Verträge & Versicherungen</h1>
    <p class="mute">Versicherungen, Leasing, Software, Telefon, Miete … mit Beitrag, Laufzeit und Kündigungsfrist. Die App erinnert rechtzeitig vor der Frist; Beiträge fließen in die Liquiditätsvorschau.</p>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">Fixkosten/Monat</span><b>${esc(formatEuro(u.monat))}</b></div><div class="kachel"><span class="kachel-titel">pro Jahr</span><b>${esc(formatEuro(u.jahr))}</b></div><div class="kachel"><span class="kachel-titel">Verträge</span><b>${u.anzahl}</b></div></div>
    ${fristen.length ? `<h2 class="h2">⏰ Kündigungsfristen</h2><div class="karte" id="bv-fristen">${fristen.map((f) => `<button type="button" class="zeile" data-bv="${esc(f.v.id)}"><span class="aufgabe-icon" aria-hidden="true">${BV_ICON[f.v.art]}</span><span class="zeile-main"><span class="zeile-titel">${esc(bvTitel(f.v))} <span class="marke ${f.tage <= 30 ? 'warn' : ''}">noch ${f.tage} Tage</span></span><span class="zeile-sub">Kündigen bis ${esc(formatDatum(f.bis))} · sonst Verlängerung bis ${esc(formatDatum(f.v.verlaengerung ? bvVerlaengert(f.v, f.ende) : f.ende))}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : ''}
    ${u.jeArt.length ? `<h2 class="h2">Fixkosten je Art</h2><div class="karte">${u.jeArt.map((x) => `<div class="zeile"><span class="aufgabe-icon" aria-hidden="true">${BV_ICON[x.art]}</span><span class="zeile-main"><span class="zeile-titel">${esc(BV_NAME[x.art])}</span></span><b>${esc(formatEuro(x.betrag))}/Jahr</b></div>`).join('')}</div>` : ''}
    <h2 class="h2">Alle Verträge</h2>
    ${sortiert.length ? `<div class="karte" id="bv-liste">${sortiert.map((v) => `<button type="button" class="zeile" data-bv="${esc(v.id)}"><span class="aufgabe-icon" aria-hidden="true">${BV_ICON[v.art]}</span><span class="zeile-main"><span class="zeile-titel">${esc(bvTitel(v))}${v.gekuendigtAm ? ' <span class="marke grau">gekündigt</span>' : ''}</span><span class="zeile-sub">${esc(formatEuro(v.beitrag))} ${esc(BV_INTERVALL_NAME[v.intervall])}${v.laufzeitBis ? ` · läuft bis ${esc(formatDatum(aktuellesEnde(v, heute)))}` : ''}${v.vertragsnummer ? ` · Nr. ${esc(v.vertragsnummer)}` : ''}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : '<p class="mute">Noch keine Verträge eingetragen.</p>'}
    <button type="button" class="btn block" id="bv-neu" style="margin-top:10px">＋ Vertrag eintragen</button>
    <p class="mute klein">${esc(BV_HINWEIS)}</p>`;
  view.querySelector('#bv-neu').addEventListener('click', () => bvSheet(null));
  view.querySelectorAll('[data-bv]').forEach((b) => b.addEventListener('click', () => bvSheet(liste.find((v) => v.id === b.dataset.bv))));
}

const bvVerlaengert = (v, ende) => plusMonateBv(ende, v.verlaengerung);

function bvSheet(v) {
  const x = v || { art: 'versicherung', intervall: 'monatlich', kuendigungsfrist: 3, verlaengerung: 12, inLiquiditaet: true };
  const s = sheet(`<h3>${v ? `${BV_ICON[v.art]} ${esc(bvTitel(v))}` : '📑 Neuer Vertrag'}</h3>
    <form id="bv-f" class="stack">
      <label class="feld"><span>Art</span><select name="art">${BV_ARTEN.map(([k, t, i]) => `<option value="${k}" ${x.art === k ? 'selected' : ''}>${i} ${esc(t)}</option>`).join('')}</select></label>
      <div class="reihe"><label class="feld"><span>Bezeichnung</span><input name="bezeichnung" maxlength="100" value="${esc(x.bezeichnung || '')}" placeholder="z. B. Betriebshaftpflicht"></label><label class="feld"><span>Anbieter</span><input name="anbieter" maxlength="80" value="${esc(x.anbieter || '')}"></label></div>
      <label class="feld"><span>Vertrags-/Versicherungsschein-Nr.</span><input name="vertragsnummer" maxlength="60" value="${esc(x.vertragsnummer || '')}"></label>
      <div class="reihe"><label class="feld"><span>Beitrag (€)</span><input name="beitrag" inputmode="decimal" required value="${x.beitrag !== undefined ? esc(String(x.beitrag).replace('.', ',')) : ''}"></label><label class="feld"><span>Zahlweise</span><select name="intervall">${Object.entries(BV_INTERVALL_NAME).map(([k, t]) => `<option value="${k}" ${x.intervall === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>
      <label class="feld"><span>Nächste Zahlung</span><input type="date" name="naechsteZahlung" value="${esc(x.naechsteZahlung || '')}"></label>
      <div class="reihe"><label class="feld"><span>Laufzeit bis</span><input type="date" name="laufzeitBis" value="${esc(x.laufzeitBis || '')}"></label><label class="feld"><span>Kündigungsfrist (Monate)</span><input type="number" name="kuendigungsfrist" min="0" max="36" value="${esc(String(x.kuendigungsfrist ?? 3))}"></label></div>
      <label class="feld"><span>Verlängert sich um (Monate, 0 = endet)</span><input type="number" name="verlaengerung" min="0" max="120" value="${esc(String(x.verlaengerung ?? 12))}"></label>
      <div class="reihe"><label class="feld"><span>Gekündigt am</span><input type="date" name="gekuendigtAm" value="${esc(x.gekuendigtAm || '')}"></label><label class="feld"><span>Ansprechpartner / Telefon</span><input name="ansprechpartner" maxlength="120" value="${esc(x.ansprechpartner || '')}"></label></div>
      <label class="feld"><span>Notiz</span><input name="notiz" maxlength="500" value="${esc(x.notiz || '')}"></label>
      <label class="check"><input type="checkbox" name="inLiquiditaet" ${x.inLiquiditaet !== false ? 'checked' : ''}> In der Liquiditätsvorschau berücksichtigen</label>
      <button class="btn block" type="submit">Speichern</button>
      ${v && !v.gekuendigtAm && v.laufzeitBis ? '<button type="button" class="btn sekundaer block" id="bv-kuendigen">✉️ Kündigungsschreiben (Entwurf)</button>' : ''}
      ${v ? '<button type="button" class="btn gefahr block" id="bv-weg">Vertrag löschen</button>' : ''}
      <p class="mute klein">${esc(BV_HINWEIS)}</p></form>`);
  s.querySelector('#bv-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      const neu = bvAusEingabe({ ...d, inLiquiditaet: !!d.inLiquiditaet }, { id: v?.id || uid() });
      await speichereBetrieb({ betriebsvertraege: [...bvListe().filter((y) => y.id !== neu.id), neu].slice(-300) });
      schliesseSheet(); toast('Gespeichert', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#bv-weg')?.addEventListener('click', async () => {
    if (!window.confirm('Vertrag löschen?')) return;
    await speichereBetrieb({ betriebsvertraege: bvListe().filter((y) => y.id !== v.id) });
    schliesseSheet(); route();
  });
  s.querySelector('#bv-kuendigen')?.addEventListener('click', () => {
    const t = kuendigungText(v, { heute: heuteIso(), betrieb });
    pdfSheet({
      titel: 'Kündigung (Entwurf)', untertitel: bvTitel(v), kunde: null,
      erzeuge: async () => (await import('../pdf.js')).briefPdf({ betrieb, empfaenger: { firma: v.anbieter || bvTitel(v) }, info: [['Datum', formatDatum(heuteIso())], ...(v.vertragsnummer ? [['Vertrags-Nr.', v.vertragsnummer]] : [])], betreff: t.betreff, anrede: 'Sehr geehrte Damen und Herren,', absaetze: t.absaetze, gruss: t.gruss, dateiname: `Kuendigung_${String(v.anbieter || 'Vertrag').replace(/[^\wäöüÄÖÜß-]/g, '_')}.pdf`, hinweis: 'Entwurf aus Crafturio – vor dem Versand prüfen. Keine Rechtsberatung.' }),
      mail: { betreff: t.betreff, text: `Sehr geehrte Damen und Herren,\n\n${t.absaetze.join('\n\n')}\n\n${t.gruss.join('\n')}` },
    });
  });
}

export async function renderJahresuebergabe() {
  // Lazy Loading (Runde 36)
  const { UEBERGABE_HINWEIS, PUNKT_STATUS, jahresCheck, offenePostenCsv, rechnungenCsv: jahresRechnungenCsv, vertraegeCsv, uebergabeText } = await import('../jahresuebergabe.js');
  const heute = heuteIso();
  const st = renderJahresuebergabe.stand ||= { jahr: Number(heute.slice(5, 7)) <= 6 ? Number(heute.slice(0, 4)) - 1 : Number(heute.slice(0, 4)), dateien: false };
  const [projekte, belege, kasse, fahrten, inventar, kunden] = await Promise.all([store.list('projekte'), store.list('belege').catch(() => []), store.list('kasse').catch(() => []), store.list('fahrten').catch(() => []), store.list('inventar').catch(() => []), store.list('kunden')]);
  const fahrzeuge = inventar.filter((x) => x.art === 'fahrzeug' && !x._geloescht);
  const check = jahresCheck({ jahr: st.jahr, projekte, belege, kasse, fahrten, fahrzeuge, inventar, inventuren: betrieb.inventuren || [], vertraege: betrieb.betriebsvertraege || [], betrieb, heute });
  const uebergeben = betrieb.jahresuebergabe?.[st.jahr];
  const jahre = [Number(heute.slice(0, 4)), Number(heute.slice(0, 4)) - 1, Number(heute.slice(0, 4)) - 2];
  view.innerHTML = `${kopf({ zurueck: '#/' })}
    <h1 class="h1">🗂 Jahresübergabe an den Steuerberater</h1>
    <p class="mute">Was fürs Geschäftsjahr vorliegen sollte – mit Warnungen bei Lücken. Am Ende alles als ein ZIP-Paket: DATEV-Buchungsstapel, Rechnungslisten, offene Posten, Kassenbuch, Fahrtenbücher, Inventur und Verträge.</p>
    <div class="segment" role="radiogroup" aria-label="Jahr">${jahre.map((j) => `<label><input type="radio" name="jahr" value="${j}" ${j === st.jahr ? 'checked' : ''}><span>${j}</span></label>`).join('')}</div>
    <div class="kacheln" style="margin-top:12px"><div class="kachel"><span class="kachel-titel">✅ in Ordnung</span><b>${check.ok}</b></div><div class="kachel"><span class="kachel-titel">⚠️ prüfen</span><b>${check.warn}</b></div><div class="kachel"><span class="kachel-titel">❌ fehlt</span><b>${check.fehlt}</b></div></div>
    <div class="karte" id="ju-liste">${check.punkte.map((pt) => `<a class="zeile ju-${pt.status}" href="${esc(pt.href)}" data-punkt="${esc(pt.key)}"><span class="aufgabe-icon" aria-hidden="true">${PUNKT_STATUS[pt.status]}</span><span class="zeile-main"><span class="zeile-titel">${esc(pt.titel)}</span><span class="zeile-sub">${esc(pt.text)}</span>${pt.details.map((d) => `<span class="zeile-sub ju-detail">– ${esc(d)}</span>`).join('')}</span><span class="pfeil">›</span></a>`).join('')}</div>
    <label class="check" style="margin-top:12px"><input type="checkbox" id="ju-dateien" ${st.dateien ? 'checked' : ''}> Beleg-Dateien der Eingangsrechnungen mitnehmen (Fotos/PDFs, kann dauern)</label>
    <div class="stack" style="margin-top:10px">
      <button type="button" class="btn block" id="ju-zip">📦 Paket ${st.jahr} herunterladen (ZIP)</button>
      <button type="button" class="btn sekundaer block" id="ju-pdf">📄 Checkliste als PDF</button>
      ${uebergeben ? `<p class="mute klein">✓ Als übergeben markiert am ${esc(formatDatum(uebergeben))}</p>` : '<button type="button" class="btn sekundaer block" id="ju-fertig">✓ Als an den Steuerberater übergeben markieren</button>'}
    </div>
    <p class="mute klein">${esc(UEBERGABE_HINWEIS)}</p>`;
  view.querySelectorAll('[name="jahr"]').forEach((r) => r.addEventListener('change', () => { st.jahr = Number(r.value); route(); }));
  view.querySelector('#ju-dateien').addEventListener('change', (e) => { st.dateien = e.target.checked; });
  view.querySelector('#ju-fertig')?.addEventListener('click', async () => { await speichereBetrieb({ jahresuebergabe: { ...(betrieb.jahresuebergabe || {}), [st.jahr]: heute } }); route(); });
  view.querySelector('#ju-pdf').addEventListener('click', () => pdfSheet({
    titel: 'Checkliste Jahresübergabe', untertitel: String(st.jahr), kunde: null,
    erzeuge: async () => (await import('../pdf.js')).tabellePdf({ betrieb, titel: `Jahresunterlagen ${st.jahr}`, untertitel: `Stand ${formatDatum(heute)}`, kopf: ['', 'Bereich', 'Stand', 'Hinweise'], zeilen: check.punkte.map((pt) => [{ ok: 'OK', warn: 'prüfen', fehlt: 'fehlt', entfaellt: '–' }[pt.status], pt.titel, pt.text, pt.details.join('\n')]), spalten: { 0: { cellWidth: 14 } }, hinweis: UEBERGABE_HINWEIS, dateiname: `Jahresunterlagen_${st.jahr}.pdf` }),
  }));
  view.querySelector('#ju-zip').addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    const altText = btn.textContent;
    btn.textContent = '⏳ Paket wird erstellt …';
    try {
      const von = `${st.jahr}-01-01`;
      const bis = `${st.jahr}-12-31`;
      const kName = (id) => { const k = kunden.find((x) => x.id === id); return k ? kundenName(k) : ''; };
      const bom = (t) => `\ufeff${t}`;
      const dateien = [{ name: 'LIESMICH.txt', daten: uebergabeText(check, { betriebName: betrieb.firmenname || '', erstellt: formatDatum(heute) }) }];
      try {
        const debitorKonten = Object.fromEntries(kunden.filter((k) => /^\d{5}$/.test(String(k.datevKonto || ''))).map((k) => [k.id, String(k.datevKonto)]));
        const { buchungen } = datevBuchungen({ projekte, belege, kunden, betrieb, von, bis, ausgang: true, eingang: true, debitorKonten, kasse, mitKasse: true });
        if (buchungen.length) dateien.push({ name: datevDateiname(von, bis), daten: cp1252(datevStapel(buchungen, { betrieb, von, bis, bezeichnung: `Crafturio ${st.jahr}` })) });
      } catch (err) { dateien.push({ name: 'DATEV_HINWEIS.txt', daten: `DATEV-Export nicht möglich: ${err.message}` }); }
      dateien.push({ name: `Ausgangsrechnungen_${st.jahr}.csv`, daten: bom(jahresRechnungenCsv(check.rechnungen, { kundeName: kName })) });
      dateien.push({ name: `Offene_Posten_${st.jahr}-12-31.csv`, daten: bom(offenePostenCsv(check.offenePosten, { kundeName: kName })) });
      dateien.push({ name: `Eingangsrechnungen_${st.jahr}.csv`, daten: belegeCsv(check.eingang, projekte) });
      if (kasse.some((e) => String(e.datum).startsWith(`${st.jahr}-`))) dateien.push({ name: `Kassenbuch_${st.jahr}.csv`, daten: kassenCsv(kasse, { von, bis }) });
      for (const f of fahrzeuge) if (fahrten.some((x) => x.fahrzeugId === f.id && String(x.datum).startsWith(`${st.jahr}-`))) dateien.push({ name: `Fahrtenbuch_${dateiName(f.name || f.kennzeichen || f.id)}_${st.jahr}.csv`, daten: (fahrtenCsv(fahrten, f.id, { von, bis, projektName: (id) => anzeigeTitel(projekte.find((p) => p.id === id) || {}) })) });
      const inv = inventurZumJahr(betrieb.inventuren || [], st.jahr);
      if (inv) dateien.push({ name: `Inventur_${inv.stichtag}.csv`, daten: bom(inventurCsv(inv)) });
      if ((betrieb.betriebsvertraege || []).length) dateien.push({ name: 'Vertraege_und_Versicherungen.csv', daten: bom(vertraegeCsv(betrieb.betriebsvertraege)) });
      if (st.dateien) {
        let n = 0;
        for (const b of check.eingang.filter((x) => x.datei?.url)) {
          try {
            const res = await fetch(b.datei.url);
            if (!res.ok) continue;
            const typ = (b.datei.name || '').split('.').pop() || (res.headers.get('Content-Type') || '').split('/').pop() || 'pdf';
            dateien.push({ name: `Belege/${b.datum}_${dateiName(b.lieferant || 'Lieferant')}_${dateiName(b.rechnungsnummer || b.id)}.${typ}`, daten: new Uint8Array(await res.arrayBuffer()) });
            n++;
            btn.textContent = `⏳ ${n} Belege geladen …`;
          } catch { /* Datei fehlt */ }
        }
      }
      const zip = zipStore(dateien);
      await plattform.speichere(new Blob([zip], { type: 'application/zip' }), `Jahresunterlagen_${st.jahr}_${dateiName(betrieb.firmenname || 'Betrieb')}.zip`);
      toast(`Paket mit ${dateien.length} Dateien erstellt`, 'ok');
    } catch (err) { toast(err.message || 'Paket fehlgeschlagen', 'fehler'); }
    btn.disabled = false;
    btn.textContent = altText;
  });
}

export async function renderRechnungspruefung() {
  const heute = heuteIso();
  const [belege, bestellungen, lieferanten] = await Promise.all([store.list('belege').catch(() => []), store.list('bestellungen').catch(() => []), store.list('lieferanten').catch(() => [])]);
  const aktiv = belege.filter((b) => !b._geloescht);
  const zuPruefen = ungepruefteRechnungen(aktiv, bestellungen, heute);
  const abweichung = aktiv.filter((b) => b.pruefung?.ergebnis === 'abweichung' && !b.pruefung.erledigtAm).sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  const geprueft = aktiv.filter((b) => b.pruefung && !(b.pruefung.ergebnis === 'abweichung' && !b.pruefung.erledigtAm)).sort((a, b) => String(b.pruefung.am).localeCompare(String(a.pruefung.am))).slice(0, 20);
  const rest = aktiv.filter((b) => !b.pruefung && (b.art || 'material') === 'material' && !zuPruefen.some((x) => x.beleg.id === b.id) && b.status !== 'bezahlt').sort((a, b) => String(b.datum).localeCompare(String(a.datum))).slice(0, 30);
  const zeile = (b, sub) => `<button type="button" class="zeile" data-beleg="${esc(b.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(b.lieferant || 'Eingangsrechnung')}${b.rechnungsnummer ? ` · ${esc(b.rechnungsnummer)}` : ''}</span><span class="zeile-sub">${esc([formatDatum(b.datum), formatEuro(b.netto) + ' netto', sub].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></button>`;
  view.innerHTML = `${kopf({ zurueck: '#/eingang' })}
    <h1 class="h1">🧾 Rechnungsprüfung</h1>
    <p class="mute">Eingangsrechnungen des Großhändlers gegen Bestellung und Wareneingang: Preisabweichungen, mehr berechnet als geliefert, nicht bestellte Positionen. Daraus wird per Knopfdruck eine Reklamation an den Lieferanten.</p>
    ${zuPruefen.length ? `<h2 class="h2">Zu prüfen <small>${zuPruefen.length}</small></h2><div class="karte" id="rp-offen">${zuPruefen.map((x) => zeile(x.beleg, `passt zu ${x.treffer.bestellung.nummer || 'Bestellung'}`)).join('')}</div>` : '<p class="hinweis-band ok">✓ Keine ungeprüften Rechnungen mit passender Bestellung.</p>'}
    ${abweichung.length ? `<h2 class="h2">⚠️ Mit Abweichung <small>${abweichung.length}</small></h2><div class="karte" id="rp-abw">${abweichung.map((b) => zeile(b, `${formatEuro(b.pruefung.differenz)} zu viel${b.pruefung.reklamiertAm ? ` · reklamiert ${formatDatum(b.pruefung.reklamiertAm.slice(0, 10))}` : ''}`)).join('')}</div>` : ''}
    ${geprueft.length ? `<h2 class="h2">Geprüft</h2><div class="karte">${geprueft.map((b) => zeile(b, b.pruefung.ergebnis === 'ok' ? '✓ passt' : `✓ erledigt (${formatEuro(b.pruefung.differenz)})`)).join('')}</div>` : ''}
    ${rest.length ? `<details style="margin-top:12px"><summary class="mute">Weitere offene Materialrechnungen (${rest.length})</summary><div class="karte">${rest.map((b) => zeile(b, 'keine passende Bestellung gefunden')).join('')}</div></details>` : ''}`;
  view.querySelectorAll('[data-beleg]').forEach((b) => b.addEventListener('click', () => rechnungPruefSheet(aktiv.find((x) => x.id === b.dataset.beleg), { bestellungen, lieferanten })));
}

export async function renderZahlungen() {
  const heute = heuteIso();
  const [belege, lieferanten] = await Promise.all([store.list('belege').catch(() => []), store.list('lieferanten').catch(() => [])]);
  const v = zahlungsvorschlag({ belege, lieferanten, heute });
  const st = renderZahlungen.stand ||= { aus: new Set() };
  const gewaehlt = (z) => z.gruppe !== 'spaeter' && !st.aus.has(z.beleg.id);
  const gruppen = Object.entries(ZAHL_GRUPPEN).map(([k, t]) => [k, t, v.zeilen.filter((z) => z.gruppe === k)]).filter(([, , l]) => l.length);
  view.innerHTML = `${kopf({ zurueck: '#/eingang' })}
    <h1 class="h1">💶 Zahlungsvorschlag</h1>
    <p class="mute">Offene Eingangsrechnungen nach Skontofrist und Fälligkeit. Was diese Woche raus muss, was sofortiges Zahlen spart – und die Überweisungsdatei fürs Online-Banking.</p>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">Jetzt zahlen</span><b>${esc(formatEuro(v.summen.jetzt))}</b><span class="kachel-sub">${v.summen.anzahlJetzt} Rechnung${v.summen.anzahlJetzt === 1 ? '' : 'en'}</span></div><div class="kachel"><span class="kachel-titel">Skonto-Ersparnis</span><b class="gruen">${esc(formatEuro(v.summen.ersparnis))}</b><span class="kachel-sub">möglich gesamt ${esc(formatEuro(v.summen.ersparnisMoeglich))}</span></div><div class="kachel"><span class="kachel-titel">Überfällig</span><b class="${v.summen.ueberfaellig ? 'rot' : ''}">${esc(formatEuro(v.summen.ueberfaellig))}</b></div></div>
    ${gruppen.map(([k, t, l]) => `<h2 class="h2">${esc(t)} <small>${esc(formatEuro(l.reduce((s, z) => s + z.zahlbetrag, 0)))}</small></h2><div class="karte">${l.map((z) => `<div class="zeile zv-zeile" data-beleg="${esc(z.beleg.id)}">
      <input type="checkbox" class="zv-wahl" aria-label="Zahlen" ${gewaehlt(z) ? 'checked' : ''}>
      <button type="button" class="zeile-main link-zeile" data-zv-detail>
        <span class="zeile-titel">${esc(z.empfaenger || 'Lieferant')}${z.beleg.rechnungsnummer ? ` · ${esc(z.beleg.rechnungsnummer)}` : ''}</span>
        <span class="zeile-sub">${esc([z.skonto?.aktiv ? `${String(z.skonto.prozent).replace('.', ',')} % Skonto bis ${formatDatum(z.skonto.bis)} (−${formatEuro(z.ersparnis)})` : '', `fällig ${formatDatum(z.faelligAm)}`, z.tage < 0 ? `${-z.tage} Tage drüber` : z.tage === 0 ? 'heute' : `in ${z.tage} Tagen`, z.iban ? '' : '⚠ keine IBAN'].filter(Boolean).join(' · '))}</span>
      </button>
      <span class="betrag">${esc(formatEuro(z.zahlbetrag))}</span></div>`).join('')}</div>`).join('') || '<p class="hinweis-band ok">✓ Keine offenen Eingangsrechnungen.</p>'}
    ${v.zeilen.length ? `<div class="stack" style="margin-top:14px">
      <button type="button" class="btn block" id="zv-sepa">⬇ Überweisungsdatei (SEPA) für die Auswahl</button>
      <button type="button" class="btn sekundaer block" id="zv-bezahlt">✓ Auswahl als bezahlt markieren</button>
    </div>
    <p class="mute klein">Die Datei (pain.001) lädst du im Online-Banking unter „Sammelüberweisung/Datei hochladen“ hoch und gibst sie dort frei. Skonto: an der Rechnung eintragen oder beim Lieferanten als Zahlungsbedingung hinterlegen (Zeile antippen).</p>` : ''}`;
  const zeileVon = (el) => v.zeilen.find((z) => z.beleg.id === el.closest('[data-beleg]').dataset.beleg);
  view.querySelectorAll('.zv-wahl').forEach((c) => c.addEventListener('change', () => { const z = zeileVon(c); if (c.checked) st.aus.delete(z.beleg.id); else st.aus.add(z.beleg.id); }));
  view.querySelectorAll('[data-zv-detail]').forEach((b) => b.addEventListener('click', () => zahlungSheet(zeileVon(b), lieferanten)));
  const auswahl = () => [...view.querySelectorAll('.zv-wahl')].filter((c) => c.checked).map(zeileVon);
  view.querySelector('#zv-sepa')?.addEventListener('click', () => {
    const l = auswahl();
    if (!l.length) { toast('Bitte Rechnungen auswählen.', 'fehler'); return; }
    const ohne = l.filter((z) => !z.iban);
    const s = sheet(`<h3>⬇ Überweisungsdatei</h3>
      <p>${l.length - ohne.length} Überweisung${l.length - ohne.length === 1 ? '' : 'en'} über <b>${esc(formatEuro(l.filter((z) => z.iban).reduce((n, z) => n + z.zahlbetrag, 0)))}</b></p>
      ${ohne.length ? `<p class="hinweis-band">Ohne IBAN, nicht in der Datei: ${ohne.map((z) => esc(z.empfaenger)).join(', ')}. IBAN beim Lieferanten eintragen (Zeile antippen).</p>` : ''}
      <label class="feld"><span>Ausführen am</span><input type="date" id="zv-am" value="${esc(heute)}" min="${esc(heute)}"></label>
      <button type="button" class="btn block" id="zv-los" ${l.length === ohne.length ? 'disabled' : ''}>Datei erstellen</button>`);
    s.querySelector('#zv-los').addEventListener('click', () => {
      try {
        const posten = l.filter((z) => z.iban).map((z) => ({ betrag: z.zahlbetrag, iban: z.iban, bic: z.bic, empfaenger: z.empfaenger, zweck: z.zweck, endToEnd: z.beleg.rechnungsnummer || z.beleg.id }));
        const xml = ueberweisungXml({ betrieb, posten, ausfuehrungAm: s.querySelector('#zv-am').value, msgId: `ZV${Date.now()}` });
        plattform.speichere(new Blob([xml], { type: 'application/xml' }), `Ueberweisungen_${s.querySelector('#zv-am').value}.xml`);
        schliesseSheet();
        toast('Datei erstellt – im Online-Banking hochladen. Danach „als bezahlt markieren“.', 'ok');
      } catch (err) { toast(err.message, 'fehler'); }
    });
  });
  view.querySelector('#zv-bezahlt')?.addEventListener('click', async () => {
    const l = auswahl();
    if (!l.length) { toast('Bitte Rechnungen auswählen.', 'fehler'); return; }
    if (!(await bestaetigen(`${l.length} Rechnung${l.length === 1 ? '' : 'en'} als heute bezahlt markieren${l.some((z) => z.ersparnis) ? ' (mit Skonto)' : ''}?`, { ja: 'Bezahlt' }))) return;
    try {
      for (const z of l) await store.put('belege', alsBezahlt((await store.get('belege', z.beleg.id)) || z.beleg, { datum: heute, skonto: z.ersparnis }));
      toast('Als bezahlt markiert', 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function zahlungSheet(z, lieferanten) {
  if (!z) return;
  const l = z.lieferant;
  const zb = l?.zahlung || {};
  const zahl = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
  const s = sheet(`<h3>💶 ${esc(z.empfaenger)} ${esc(z.beleg.rechnungsnummer || '')}</h3>
    <p class="mute" style="margin-top:-8px">${esc(formatDatum(z.beleg.datum))} · ${esc(formatEuro(z.betrag))}${z.beleg.bauabzug ? ' (nach Bauabzug)' : ''}</p>
    <form id="zs-rechnung" class="stack">
      <div class="label">Skonto auf dieser Rechnung</div>
      <div class="reihe"><label class="feld"><span>Skonto (%)</span><input name="prozent" inputmode="decimal" value="${esc(zahl(z.beleg.skonto?.prozent))}" placeholder="${esc(zahl(zb.skontoProzent))}"></label><label class="feld"><span>bis</span><input type="date" name="bis" value="${esc(z.beleg.skonto?.bis || '')}"></label></div>
      <button class="btn sekundaer block" type="submit">Skonto an der Rechnung speichern</button>
    </form>
    <form id="zs-lief" class="stack" style="margin-top:14px">
      <div class="label">Zahlungsbedingungen ${l ? esc(l.name) : 'des Lieferanten'}</div>
      ${l ? '' : `<p class="mute klein">„${esc(z.beleg.lieferant || '')}“ ist noch nicht als Lieferant angelegt – beim Speichern wird er angelegt.</p>`}
      <label class="feld"><span>IBAN</span><input name="iban" value="${esc(zb.iban || z.iban || '')}" autocomplete="off" placeholder="DE…"></label>
      <div class="reihe"><label class="feld"><span>BIC (optional)</span><input name="bic" value="${esc(zb.bic || '')}" autocomplete="off"></label><label class="feld"><span>Zahlungsziel (Tage)</span><input name="zielTage" inputmode="numeric" value="${esc(zahl(zb.zielTage))}" placeholder="30"></label></div>
      <div class="reihe"><label class="feld"><span>Skonto (%)</span><input name="skontoProzent" inputmode="decimal" value="${esc(zahl(zb.skontoProzent))}"></label><label class="feld"><span>innerhalb (Tage)</span><input name="skontoTage" inputmode="numeric" value="${esc(zahl(zb.skontoTage))}"></label></div>
      <button class="btn block" type="submit">Für alle Rechnungen dieses Lieferanten speichern</button>
    </form>`);
  s.querySelector('#zs-rechnung').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const d = formularDaten(ev.target);
      const aktuell = (await store.get('belege', z.beleg.id)) || z.beleg;
      await store.put('belege', skontoSetzen(aktuell, { prozent: d.prozent, bis: d.bis }));
      schliesseSheet(); toast('Gespeichert', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#zs-lief').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const zahlung = zahlungAusEingabe(formularDaten(ev.target));
      const basis = l ? ((await store.get('lieferanten', l.id)) || l) : { id: uid(), name: String(z.beleg.lieferant || 'Lieferant').slice(0, 80), standardRabatt: 0, rabatte: {}, erstelltAm: new Date().toISOString() };
      await store.put('lieferanten', { ...basis, zahlung });
      katalogNeu();
      schliesseSheet(); toast('Zahlungsbedingungen gespeichert', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderUst() {
  const heute = heuteIso();
  const st = renderUst.stand ||= { jahr: Number(heute.slice(0, 4)), art: betrieb.ustZeitraum === 'quartal' ? 'quartal' : 'monat' };
  const versteuerung = betrieb.ustVersteuerung === 'ist' ? 'ist' : 'soll';
  const [projekte, belege, kasse] = await Promise.all([store.list('projekte').catch(() => []), store.list('belege').catch(() => []), store.list('kasse').catch(() => [])]);
  const jahr = ustJahr({ jahr: st.jahr, art: st.art, projekte, belege, kasse, betrieb, versteuerung });
  const summe = (f) => Math.round(jahr.reduce((s, z) => s + f(z.v), 0) * 100) / 100;
  const aktuell = jahr.find((z) => heute >= z.von && heute <= z.bis);
  const jahre = [Number(heute.slice(0, 4)), Number(heute.slice(0, 4)) - 1];
  view.innerHTML = `${kopf({ zurueck: '#/' })}
    <h1 class="h1">📊 Umsatzsteuer-Vorschau</h1>
    <p class="mute">Zahllast je ${st.art === 'quartal' ? 'Quartal' : 'Monat'} aus Ausgangsrechnungen, Eingangsrechnungen und Kasse – getrennt nach 19 %, 7 %, 0 % (PV) und § 13b. So weißt du vorher, was ans Finanzamt geht.</p>
    <div class="segment" role="radiogroup" aria-label="Jahr">${jahre.map((j) => `<label><input type="radio" name="jahr" value="${j}" ${j === st.jahr ? 'checked' : ''}><span>${j}</span></label>`).join('')}</div>
    <div class="segment" role="radiogroup" aria-label="Zeitraum" style="margin-top:8px">${Object.entries(UST_ZEITRAUM).map(([k, t]) => `<label><input type="radio" name="art" value="${k}" ${k === st.art ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
    <label class="feld" style="margin-top:8px"><span>Versteuerung</span><select id="ust-vst">${Object.entries(VERSTEUERUNG).map(([k, t]) => `<option value="${k}" ${k === versteuerung ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    ${aktuell ? `<div class="kacheln"><div class="kachel"><span class="kachel-titel">${esc(aktuell.name)} (läuft)</span><b class="${aktuell.v.zahllast > 0 ? '' : 'gruen'}">${esc(formatEuro(aktuell.v.zahllast))}</b><span class="kachel-sub">${aktuell.v.zahllast >= 0 ? 'Zahllast bisher' : 'Erstattung bisher'}</span></div><div class="kachel"><span class="kachel-titel">Jahr ${st.jahr}</span><b>${esc(formatEuro(summe((v) => v.zahllast)))}</b><span class="kachel-sub">USt ${esc(formatEuro(summe((v) => v.ust)))} · VSt ${esc(formatEuro(summe((v) => v.vorsteuerSumme)))}</span></div></div>` : ''}
    <div class="karte ust-tabelle" style="margin-top:12px">${jahr.map((z) => `<button type="button" class="zeile" data-zr="${esc(z.key)}" ${z.von > heute ? 'disabled' : ''}><span class="zeile-main"><span class="zeile-titel">${esc(z.name)}${z.v.hinweise.filter((h) => h.art !== 'info').length ? ' ⚠️' : ''}</span><span class="zeile-sub">USt ${esc(formatEuro(z.v.ust))} · Vorsteuer ${esc(formatEuro(z.v.vorsteuerSumme))}</span></span><span class="betrag ${z.v.zahllast < 0 ? 'gruen' : ''}">${esc(formatEuro(z.v.zahllast))}</span></button>`).join('')}</div>
    <div class="stack" style="margin-top:12px"><button type="button" class="btn sekundaer block" id="ust-csv">⤓ Jahresübersicht als CSV</button><button type="button" class="btn sekundaer block" id="ust-pdf">📄 Übersicht als PDF für den Steuerberater</button></div>
    <p class="mute klein">${esc(UST_HINWEIS)}</p>`;
  view.querySelectorAll('[name="jahr"]').forEach((r) => r.addEventListener('change', () => { st.jahr = Number(r.value); route(); }));
  view.querySelectorAll('[name="art"]').forEach((r) => r.addEventListener('change', async () => { st.art = r.value; await speichereBetrieb({ ustZeitraum: r.value }); route(); }));
  view.querySelector('#ust-vst').addEventListener('change', async (ev) => { await speichereBetrieb({ ustVersteuerung: ev.target.value }); route(); });
  view.querySelectorAll('[data-zr]').forEach((b) => b.addEventListener('click', () => ustSheet(jahr.find((z) => z.key === b.dataset.zr))));
  view.querySelector('#ust-csv').addEventListener('click', () => plattform.speichere(new Blob([ustCsv(jahr)], { type: 'text/csv;charset=utf-8' }), `USt-Vorschau_${st.jahr}.csv`));
  view.querySelector('#ust-pdf').addEventListener('click', () => pdfSheet({
    titel: 'Umsatzsteuer-Vorschau', untertitel: String(st.jahr), kunde: null,
    erzeuge: async () => (await import('../pdf.js')).tabellePdf({
      betrieb, titel: `Umsatzsteuer-Vorschau ${st.jahr}`, untertitel: `${VERSTEUERUNG[versteuerung]} · je ${UST_ZEITRAUM[st.art]}`,
      kopf: ['Zeitraum', 'Umsatz 19 %', 'USt 19 %', 'Umsatz 7 %', 'USt 7 %', '0 % / 13b', 'USt 13b', 'Vorsteuer', 'Zahllast'],
      zeilen: jahr.map(({ name, v }) => [name, formatEuro(v.umsatz.u19.netto), formatEuro(v.umsatz.u19.steuer), formatEuro(v.umsatz.u7.netto), formatEuro(v.umsatz.u7.steuer), formatEuro(v.umsatz.u0.netto + v.umsatz.r13b.netto), formatEuro(v.rc13b.steuer), formatEuro(v.vorsteuerSumme), formatEuro(v.zahllast)]),
      spalten: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((i) => [i, { halign: 'right' }])),
      fuss: [['Summe', '', formatEuro(summe((v) => v.umsatz.u19.steuer)), '', formatEuro(summe((v) => v.umsatz.u7.steuer)), '', formatEuro(summe((v) => v.rc13b.steuer)), formatEuro(summe((v) => v.vorsteuerSumme)), formatEuro(summe((v) => v.zahllast))]],
      hinweis: UST_HINWEIS, dateiname: `USt-Vorschau_${st.jahr}.pdf`,
    }),
  }));
}

function ustSheet(z) {
  if (!z) return;
  const v = z.v;
  sheet(`<h3>📊 ${esc(z.name)}</h3>
    <p class="mute" style="margin-top:-8px">${v.anzahl.ausgang} Ausgangsbelege · ${v.anzahl.eingang} Eingangsrechnungen · ${v.anzahl.kasse} Kassenbuchungen</p>
    <div class="karte">${ustZeilen(v).map(([t, kz, netto, steuer]) => `<div class="lohn-zeile"><span>${esc(t)} <small class="mute">${esc(kz)}</small></span><b>${esc(formatEuro(netto))}${steuer ? ` · ${esc(formatEuro(steuer))}` : ''}</b></div>`).join('') || '<p class="mute">Keine Belege in diesem Zeitraum.</p>'}
      <div class="lohn-zeile"><span><b>Umsatzsteuer</b></span><b>${esc(formatEuro(v.ust))}</b></div>
      <div class="lohn-zeile"><span><b>Vorsteuer</b></span><b>− ${esc(formatEuro(v.vorsteuerSumme))}</b></div>
      <div class="lohn-zeile"><span><b>${v.zahllast >= 0 ? 'Zahllast' : 'Erstattung'}</b></span><b class="${v.zahllast < 0 ? 'gruen' : ''}">${esc(formatEuro(Math.abs(v.zahllast)))}</b></div>
    </div>
    ${v.hinweise.length ? `<h2 class="h2">Bitte prüfen</h2><ul class="klein">${v.hinweise.map((h) => `<li>${esc(h.text)}</li>`).join('')}</ul>` : '<p class="hinweis-band ok">✓ Keine Auffälligkeiten in den Belegen.</p>'}
    <p class="mute klein">Kennzahlen nur zur Orientierung. ${esc(UST_HINWEIS)}</p>`);
}

export async function renderBwa() {
  const heute = heuteIso();
  const st = renderBwa.stand ||= { jahr: Number(heute.slice(0, 4)) };
  const [projekte, belege, kasse] = await Promise.all([store.list('projekte'), store.list('belege').catch(() => []), store.list('kasse').catch(() => [])]);
  const fix = betrieb.bwaFix || [];
  const b = bwa({ projekte, belege, kasse, fix, jahr: st.jahr, heute });
  const vor = bwa({ projekte, belege, kasse, fix, jahr: st.jahr - 1, heute });
  const bisMonat = st.jahr === Number(heute.slice(0, 4)) ? Number(heute.slice(5, 7)) : 12;
  const vg = bwaVergleich(b, vor, { bisMonat });
  const pz = (x) => (x == null ? '' : `<small class="${x >= 0 ? 'gruen' : 'rot'}">${x >= 0 ? '+' : ''}${esc(formatMenge(x))} % zum Vorjahr</small>`);
  const max = Math.max(1, ...b.monate.map((x) => Math.max(x.umsatz, x.kostenSumme)));
  const ohneArt = belege.filter((x) => !x._geloescht && String(x.datum).startsWith(`${st.jahr}-`) && !x.kostenart && !x.fahrzeugId && (x.art || 'material') === 'sonstiges').length;
  view.innerHTML = `${kopf({ zurueck: '#/auswertung' })}
    <h1 class="h1">📊 Einnahmen & Ausgaben</h1>
    <p class="mute">Monatsauswertung („BWA light“): Umsatz aus deinen Rechnungen, Kosten aus Eingangsrechnungen, Kasse und festen Monatskosten – nach Kostenarten, mit Ergebnis und Vorjahresvergleich.</p>
    <div class="segment" role="radiogroup" aria-label="Jahr">${[st.jahr - 1, st.jahr, ...(st.jahr < Number(heute.slice(0, 4)) ? [st.jahr + 1] : [])].map((y) => `<label><input type="radio" name="bwa-jahr" value="${y}" ${y === st.jahr ? 'checked' : ''}><span>${y}</span></label>`).join('')}</div>
    <div class="kacheln" style="margin-top:10px">
      <div class="kachel"><span class="kachel-titel">Umsatz netto</span><b id="bwa-umsatz">${esc(formatEuro(b.summe.umsatz))}</b>${pz(vg.umsatz)}</div>
      <div class="kachel"><span class="kachel-titel">Kosten</span><b>${esc(formatEuro(b.summe.kostenSumme))}</b>${pz(vg.kosten)}</div>
      <div class="kachel"><span class="kachel-titel">Ergebnis</span><b id="bwa-ergebnis" class="${b.summe.ergebnis < 0 ? 'rot' : 'gruen'}">${esc(formatEuro(b.summe.ergebnis))}</b><small class="mute">${esc(formatMenge(b.summe.marge))} % vom Umsatz</small></div>
    </div>
    <div class="bwa-balken" aria-hidden="true">${b.monate.map((x) => `<div class="bwa-monat ${x.zukunft ? 'bwa-zukunft' : ''}"><div class="bwa-saeulen"><span class="bwa-u" style="height:${Math.round((Math.max(0, x.umsatz) / max) * 100)}%"></span><span class="bwa-k" style="height:${Math.round((Math.max(0, x.kostenSumme) / max) * 100)}%"></span></div><small>${esc(x.name)}</small></div>`).join('')}</div>
    <p class="mute klein"><span class="uk-legende bwa-u"></span> Umsatz · <span class="uk-legende bwa-k"></span> Kosten</p>
    <div class="tabelle-scroll"><table class="tabelle bwa-tabelle" id="bwa-tabelle"><thead><tr><th></th>${b.monate.map((x) => `<th>${esc(x.name)}</th>`).join('')}<th>Summe</th></tr></thead><tbody>
      <tr><th>Umsatz</th>${b.monate.map((x) => `<td>${x.umsatz ? esc(formatEuro(x.umsatz)) : '–'}</td>`).join('')}<td><b>${esc(formatEuro(b.summe.umsatz))}</b></td></tr>
      ${b.kostenarten.map((k) => `<tr><th>${esc(KOSTENARTEN[k])}</th>${b.monate.map((x) => `<td>${x.kosten[k] ? esc(formatEuro(x.kosten[k])) : '–'}</td>`).join('')}<td>${esc(formatEuro(b.summe.kosten[k]))}</td></tr>`).join('')}
      <tr><th>Kosten gesamt</th>${b.monate.map((x) => `<td>${x.kostenSumme ? esc(formatEuro(x.kostenSumme)) : '–'}</td>`).join('')}<td><b>${esc(formatEuro(b.summe.kostenSumme))}</b></td></tr>
      <tr class="bwa-ergebnis"><th>Ergebnis</th>${b.monate.map((x) => `<td class="${x.ergebnis < 0 ? 'rot' : ''}">${x.umsatz || x.kostenSumme ? esc(formatEuro(x.ergebnis)) : '–'}</td>`).join('')}<td class="${b.summe.ergebnis < 0 ? 'rot' : ''}"><b>${esc(formatEuro(b.summe.ergebnis))}</b></td></tr>
    </tbody></table></div>
    ${ohneArt ? `<p class="mute klein">${ohneArt} Eingangsrechnung${ohneArt === 1 ? '' : 'en'} als „Sonstiges“ ohne Kostenart – in der Eingangsrechnung lässt sich die Kostenart (z. B. Miete, Büro, Fahrzeug) wählen.</p>` : ''}
    <div class="reihe" style="margin-top:10px"><button type="button" class="btn sekundaer" id="bwa-csv">CSV</button><button type="button" class="btn sekundaer" id="bwa-pdf">PDF</button></div>
    <h2 class="h2">Feste Monatskosten <small>${fix.length || ''}</small></h2>
    <p class="mute klein">Kosten ohne Eingangsrechnung in der App, z. B. Miete per Dauerauftrag, Löhne, Versicherungen, Leasing (netto je Monat).</p>
    ${fix.length ? `<div class="karte" id="bwa-fix">${fix.map((f) => `<button type="button" class="zeile" data-fix="${esc(f.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(f.titel)}</span><span class="zeile-sub">${esc(KOSTENARTEN[f.kostenart])} · ab ${esc(f.von)}${f.bis ? ` bis ${esc(f.bis)}` : ''}</span></span><span class="betrag">${esc(formatEuro(f.betrag))}</span></button>`).join('')}</div>` : ''}
    <button type="button" class="btn sekundaer block" id="bwa-fix-neu" style="margin-top:8px">＋ Feste Kosten</button>
    <p class="mute klein" style="margin-top:12px">${esc(BWA_HINWEIS)}</p>`;
  view.querySelectorAll('[name="bwa-jahr"]').forEach((r) => r.addEventListener('change', () => { st.jahr = Number(r.value); route(); }));
  view.querySelector('#bwa-csv').addEventListener('click', () => plattform.speichere(new Blob([bwaCsv(b)], { type: 'text/csv;charset=utf-8' }), `Einnahmen_Ausgaben_${st.jahr}.csv`));
  view.querySelector('#bwa-pdf').addEventListener('click', () => pdfSheet({
    titel: 'Einnahmen & Ausgaben', untertitel: String(st.jahr), kunde: null,
    erzeuge: async () => (await import('../pdf.js')).tabellePdf({
      betrieb, titel: `Einnahmen & Ausgaben ${st.jahr}`, untertitel: 'Netto, nach Rechnungs- bzw. Buchungsdatum',
      kopf: ['Monat', 'Umsatz', ...b.kostenarten.map((k) => KOSTENARTEN[k].split(' ')[0]), 'Kosten', 'Ergebnis'],
      zeilen: b.monate.filter((x) => !x.zukunft).map((x) => [x.name, formatEuro(x.umsatz), ...b.kostenarten.map((k) => formatEuro(x.kosten[k])), formatEuro(x.kostenSumme), formatEuro(x.ergebnis)]),
      spalten: Object.fromEntries(Array.from({ length: b.kostenarten.length + 3 }, (_, i) => [i + 1, { halign: 'right' }])),
      fuss: [['Summe', formatEuro(b.summe.umsatz), ...b.kostenarten.map((k) => formatEuro(b.summe.kosten[k])), formatEuro(b.summe.kostenSumme), formatEuro(b.summe.ergebnis)]],
      hinweis: BWA_HINWEIS, dateiname: `Einnahmen_Ausgaben_${st.jahr}.pdf`,
    }),
  }));
  const fixSheet = (f) => {
    const s = sheet(`<h3>${f ? 'Feste Kosten ändern' : 'Feste Monatskosten'}</h3>
      <form id="fixf">
        <label class="feld"><span>Wofür</span><input name="titel" maxlength="80" value="${esc(f?.titel || '')}" placeholder="z. B. Miete Halle" required></label>
        <div class="reihe"><label class="feld"><span>Betrag netto je Monat (€)</span><input name="betrag" inputmode="decimal" value="${esc(f ? String(f.betrag).replace('.', ',') : '')}" required></label>
        <label class="feld"><span>Kostenart</span><select name="kostenart">${Object.entries(KOSTENARTEN).filter(([k]) => !['material', 'fremd'].includes(k)).map(([k, t]) => `<option value="${k}" ${(f?.kostenart || 'miete') === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>
        <div class="reihe"><label class="feld"><span>Ab Monat</span><input name="von" type="month" value="${esc(f?.von || `${st.jahr}-01`)}" required></label><label class="feld"><span>Bis Monat (optional)</span><input name="bis" type="month" value="${esc(f?.bis || '')}"></label></div>
        <button class="btn block" type="submit">Speichern</button>
        ${f ? '<button type="button" class="btn gefahr block" id="fix-weg" style="margin-top:10px">Löschen</button>' : ''}
      </form>`);
    s.querySelector('#fixf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const neu = fixkosten({ ...formularDaten(e.target), id: f?.id }, { id: uid() });
        await speichereBetrieb({ bwaFix: f ? fix.map((x) => (x.id === f.id ? neu : x)) : [...fix, neu] });
        schliesseSheet();
        route({ scroll: window.scrollY });
      } catch (err) { toast(err.message, 'fehler'); }
    });
    s.querySelector('#fix-weg')?.addEventListener('click', async () => { await speichereBetrieb({ bwaFix: fix.filter((x) => x.id !== f.id) }); schliesseSheet(); route({ scroll: window.scrollY }); });
  };
  view.querySelector('#bwa-fix-neu').addEventListener('click', () => fixSheet(null));
  view.querySelectorAll('[data-fix]').forEach((x) => x.addEventListener('click', () => fixSheet(fix.find((f) => f.id === x.dataset.fix))));
}

export async function renderRoutinen() {
  // Lazy Loading (Runde 36)
  const { ROUTINEN, ROUTINEN_HINWEIS, routinenStand, punktSetzen: routinePunktSetzen, routineAbschliessen, routinenVerlauf } = await import('../routinen.js');
  const heute = heuteIso();
  const ctx = await routinenKontext();
  const r = betrieb.routinen || {};
  const staende = Object.keys(ROUTINEN).map((art) => routinenStand(art, r, heute, ctx));
  const verlauf = routinenVerlauf(r).slice(0, 12);
  view.innerHTML = `${kopf({ zurueck: '#/profil/finanzen' })}
    <h1 class="h1">✅ Büro-Routinen</h1>
    <p class="mute">Wiederkehrende Checklisten für Monats-, Quartals- und Jahresabschluss. Grün markierte Punkte prüft die App selbst; den Rest hakst du ab – mit Datum und Name.</p>
    ${staende.map((st) => `<section class="routine ${st.abgeschlossen ? 'routine-fertig' : st.ueberfaellig ? 'routine-warn' : ''}" data-routine="${st.art}">
      <h2 class="h2">${st.icon} ${esc(st.titel)} <small>${esc(st.text)}</small></h2>
      <p class="mute klein">${st.abgeschlossen ? `✓ abgeschlossen am ${esc(formatDatum(st.erledigtAm.slice(0, 10)))}${st.erledigtVon ? ` von ${esc(st.erledigtVon)}` : ''}` : `${st.fertig} von ${st.gesamt} erledigt · Ziel bis ${esc(formatDatum(st.frist))}${st.ueberfaellig ? ' – <b class="rot">überfällig</b>' : ''}`}</p>
      <div class="karte">${st.punkte.map((p) => `<label class="zeile routine-punkt ${p.auto === true ? 'auto' : ''}">
        <input type="checkbox" data-rp="${st.art}|${st.schluessel}|${p.id}" ${p.erledigt ? 'checked' : ''} ${p.auto === true && !p.hand ? 'disabled' : ''} ${st.abgeschlossen ? 'disabled' : ''}>
        <span class="zeile-main"><span class="zeile-titel">${esc(p.titel)}${p.auto === true ? ' <span class="marke gruen">automatisch ✓</span>' : p.auto === false ? ' <span class="marke gelb">App: noch offen</span>' : ''}</span>
          <span class="zeile-sub">${p.hand ? `✓ ${esc(formatDatum(String(p.hand.am).slice(0, 10)))}${p.hand.von ? ` · ${esc(p.hand.von)}` : ''}` : esc(p.hinweis || '')}${p.route ? ` <a href="#/${p.route}" class="klein">öffnen ›</a>` : ''}</span></span></label>`).join('')}</div>
      ${st.abgeschlossen ? '' : `<button type="button" class="btn ${st.fertig === st.gesamt ? '' : 'sekundaer'} block" data-rabschluss="${st.art}" style="margin-top:8px">${st.fertig === st.gesamt ? `${esc(st.titel)} abschließen` : 'Trotzdem abschließen …'}</button>`}
    </section>`).join('')}
    ${verlauf.length ? `<h2 class="h2">Verlauf</h2><div class="karte">${verlauf.map((v) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(v.titel)} ${esc(v.schluessel)}</span><span class="zeile-sub">${esc(formatDatum(v.erledigtAm.slice(0, 10)))}${v.erledigtVon ? ` · ${esc(v.erledigtVon)}` : ''} · ${v.punkte} Punkte</span></span></div>`).join('')}</div>` : ''}
    <p class="mute klein">${esc(ROUTINEN_HINWEIS)}</p>`;
  view.querySelectorAll('[data-rp]').forEach((cb) => cb.addEventListener('change', async () => {
    const [art, schluessel, id] = cb.dataset.rp.split('|');
    try {
      await speichereBetrieb({ routinen: routinePunktSetzen(betrieb.routinen || {}, art, schluessel, id, cb.checked, { am: new Date().toISOString(), von: meinName() }) });
      route();
    } catch (err) { toast(err.message, 'fehler'); cb.checked = !cb.checked; }
  }));
  view.querySelectorAll('[data-rabschluss]').forEach((btn) => btn.addEventListener('click', async () => {
    const st = staende.find((x) => x.art === btn.dataset.rabschluss);
    const trotzdem = st.fertig < st.gesamt;
    if (trotzdem && !(await bestaetigen(`Noch ${st.gesamt - st.fertig} Punkt(e) offen. ${st.titel} trotzdem abschließen?`, { ja: 'Abschließen', gefahr: false }))) return;
    try {
      await speichereBetrieb({ routinen: routineAbschliessen(betrieb.routinen || {}, st, { am: new Date().toISOString(), von: meinName(), trotzdem }) });
      toast(`${st.titel} ${st.text} abgeschlossen`);
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  }));
}

async function r19Liquiditaet() {
  try {
    const e = liqEinst();
    const heute = heuteIso();
    const [projekte, belege, vertraege, kunden, kasse] = await Promise.all([store.list('projekte'), store.list('belege').catch(() => []), store.list('vertraege').catch(() => []), store.list('kunden'), store.list('kasse').catch(() => [])]);
    const verzugTage = zahlungsVerzug(projekte, heute);
    const bis = plusTageIso(wochenStart(heute), LIQ_WOCHEN * 7 - 1);
    const { posten } = liquiditaetsPosten({ projekte, belege, vertraege, kunden, betrieb, heute, bis, verzug: e.verzug && verzugTage ? verzugTage : 0, fest: [...(e.fest || []), ...bvFesteKosten(betrieb.betriebsvertraege || [], heute)] });
    if (e.kontostand === undefined || e.kontostand === '' || e.kontostand === null) return null;
    const anfang = Math.round(((Number(e.kontostand) || 0) + (e.kasse && kasse.length ? kassenBestand(kasse) : 0)) * 100) / 100;
    const wochen = liquiditaetsWochen(posten, { heute, anfang });
    const fazit = liquiditaetsFazit(wochen, { puffer: Number(e.puffer) || 0 });
    return { anfang, tiefst: fazit.tiefst, ende: wochen.at(-1)?.ende };
  } catch { return null; }
}

export async function renderBankmappe() {
  // Lazy Loading (Runde 36)
  const { bankmappe, BANK_HINWEIS } = await import('../bankmappe.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const [projekte, belege, vertraege, kunden, liq] = await Promise.all([store.list('projekte'), store.list('belege').catch(() => []), store.list('vertraege').catch(() => []), store.list('kunden'), r19Liquiditaet()]);
  const m = bankmappe({ projekte, belege, vertraege, kunden, betrieb, heute, liquiditaet: liq });
  const k = m.kennzahlen;
  const e = (x) => esc(formatEuro(x));
  const pz = (x) => (x === null ? '' : `<small class="${x >= 0 ? 'gruen' : 'rot'}">${x >= 0 ? '+' : ''}${esc(formatMenge(x))} % zum Vorjahreszeitraum</small>`);
  view.innerHTML = `${kopf({ zurueck: '#/profil/finanzen' })}
    <h1 class="h1">🏦 Bankmappe</h1>
    <p class="mute">Für das Gespräch mit Bank, Leasinggeber oder Lieferanten (Kreditlinie): die wichtigsten Zahlen aus deinen Daten auf ein paar Seiten. Zeitraum: ${esc(m.zeitraum)}.</p>
    <div class="kacheln" id="bm-kacheln">
      <div class="kachel"><span class="kachel-titel">Umsatz 12 Monate</span><b id="bm-umsatz">${e(k.umsatz12)}</b>${pz(k.veraenderung)}</div>
      <div class="kachel"><span class="kachel-titel">Auftragsbestand</span><b id="bm-bestand">${e(k.auftragsbestand)}</b><small class="mute">${k.auftraege} Aufträge${k.reichweiteMonate !== null ? ` · ${esc(formatMenge(k.reichweiteMonate))} Monate` : ''}</small></div>
      <div class="kachel"><span class="kachel-titel">Offene Forderungen</span><b>${e(k.forderungen)}</b><small class="${k.ueberfaellig30 ? 'rot' : 'mute'}">über 30 Tage: ${e(k.ueberfaellig30)}</small></div>
      <div class="kachel"><span class="kachel-titel">Verbindlichkeiten</span><b>${e(k.verbindlichkeiten)}</b><small class="mute">offene Eingangsrechnungen</small></div>
    </div>
    ${liq ? '' : '<p class="hinweis-band">Für die Liquidität im PDF in der <a href="#/liquiditaet">Liquiditätsvorschau</a> den Kontostand eintragen.</p>'}
    ${k.top3Anteil >= 50 ? `<p class="hinweis-band warn">Die 3 größten Kunden bringen ${esc(formatMenge(k.top3Anteil))} % des Umsatzes – Banken fragen dann nach der Abhängigkeit.</p>` : ''}
    ${m.abschnitte.map((ab, i) => tabelleHtml(ab, i === 0 ? 'bm-tabelle' : '')).join('')}
    <button type="button" class="btn block" id="bm-pdf" style="margin-top:14px">📄 Bankmappe als PDF</button>
    <p class="mute klein" style="margin-top:10px">${esc(BANK_HINWEIS)} Dazu gehören meist noch: letzte zwei Jahresabschlüsse, aktuelle BWA mit Summen- und Saldenliste vom Steuerbüro, Übersicht der Kredite und Leasingverträge (siehe <a href="#/betriebsvertraege">Verträge & Versicherungen</a>).</p>`;
  view.querySelector('#bm-pdf').addEventListener('click', () => pdfSheet({
    titel: 'Bankmappe', untertitel: m.zeitraum, kunde: null,
    erzeuge: async () => (await import('../pdf.js')).berichtPdf({ betrieb, titel: 'Bankmappe – Unternehmenszahlen', untertitel: `${betrieb.firmenname || ''} · ${m.zeitraum} · Stand ${formatDatum(heute)}`, abschnitte: m.abschnitte, hinweis: BANK_HINWEIS, dateiname: `Bankmappe_${heute}.pdf` }),
  }));
}

export async function renderJahresrueckblick() {
  // Lazy Loading (Runde 36)
  const { jahresrueckblick, JR_HINWEIS } = await import('../jahresrueckblick.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const st = renderJahresrueckblick.stand ||= { jahr: Number(heute.slice(5, 7)) <= 1 ? Number(heute.slice(0, 4)) - 1 : Number(heute.slice(0, 4)) };
  const [projekte, belege, kasse, zeiten, mitarbeiter, anfragen, kunden] = await Promise.all([store.list('projekte'), store.list('belege').catch(() => []), store.list('kasse').catch(() => []), zeitQuelle.liste().catch(() => []), alleMitarbeiterR16().catch(() => []), store.list('anfragen').catch(() => []), store.list('kunden')]);
  const kn = new Map(kunden.map((k) => [k.id, kundenName(k)]));
  const r = jahresrueckblick({ projekte: projekte.filter((p) => !p._geloescht), belege, kasse, fix: betrieb.bwaFix || [], zeiten, mitarbeiter, anfragen, betrieb, kundeName: (id) => kn.get(id) || 'Kunde' }, { jahr: st.jahr, heute });
  const v = r.veraenderung;
  const e = (x) => esc(formatEuro(x));
  const pz = (x) => (x === null ? '' : `<small class="${x >= 0 ? 'gruen' : 'rot'}">${x >= 0 ? '+' : ''}${esc(formatMenge(x))} %</small>`);
  const jahrNow = Number(heute.slice(0, 4));
  view.innerHTML = `${kopf({ zurueck: '#/profil/finanzen' })}
    <h1 class="h1">🎯 Jahresrückblick ${st.jahr}</h1>
    <div class="segment" role="radiogroup" aria-label="Jahr">${[jahrNow - 2, jahrNow - 1, jahrNow].map((y) => `<label><input type="radio" name="jr-jahr" value="${y}" ${y === st.jahr ? 'checked' : ''}><span>${y}</span></label>`).join('')}</div>
    <p class="mute">${esc(r.zeitraum)}${r.laufend ? ' – Vorjahr im gleichen Zeitraum verglichen' : ''}.</p>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">Umsatz</span><b id="jr-umsatz">${e(r.akt.umsatz)}</b>${pz(v.umsatz)}</div>
      <div class="kachel"><span class="kachel-titel">Ergebnis</span><b class="${r.akt.ergebnis < 0 ? 'rot' : ''}">${e(r.akt.ergebnis)}</b>${pz(v.ergebnis)}</div>
      <div class="kachel"><span class="kachel-titel">Deckungsbeitrag</span><b>${e(r.akt.db.gesamt.db)}</b><small class="mute">${r.akt.db.gesamt.quote === null ? '' : `${esc(formatMenge(r.akt.db.gesamt.quote))} %`}</small></div>
      <div class="kachel"><span class="kachel-titel">Stunden</span><b>${esc(formatMenge(r.akt.stunden))}</b>${pz(v.stunden)}</div></div>
    <h2 class="h2">Was auffällt</h2>
    <div class="karte" id="jr-auff">${r.auffaelligkeiten.map((a) => `<div class="zeile"><span class="aufgabe-icon" aria-hidden="true">${a.gut ? '📈' : '⚠️'}</span><span class="zeile-main"><span class="zeile-titel">${esc(a.text)}</span></span></div>`).join('') || '<p class="mute" style="padding:12px">Noch zu wenig Daten für Auffälligkeiten.</p>'}</div>
    ${r.abschnitte.filter((ab) => ab.titel !== 'Auffälligkeiten').map((ab) => tabelleHtml(ab)).join('')}
    <button type="button" class="btn block" id="jr-pdf" style="margin-top:14px">📄 Jahresrückblick als PDF</button>
    <p class="mute klein" style="margin-top:10px">${esc(JR_HINWEIS)}</p>`;
  view.querySelectorAll('[name="jr-jahr"]').forEach((x) => x.addEventListener('change', () => { st.jahr = Number(x.value); route(); }));
  view.querySelector('#jr-pdf').addEventListener('click', () => pdfSheet({
    titel: `Jahresrückblick ${st.jahr}`, untertitel: r.zeitraum, kunde: null,
    erzeuge: async () => (await import('../pdf.js')).berichtPdf({ betrieb, titel: `Jahresrückblick ${st.jahr}`, untertitel: `${betrieb.firmenname || ''} · ${r.zeitraum} · Vergleich mit ${st.jahr - 1}`, abschnitte: r.abschnitte, hinweis: JR_HINWEIS, dateiname: `Jahresrueckblick_${st.jahr}.pdf` }),
  }));
}

export async function renderBuergschaften() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden').catch(() => [])]);
  const kn = new Map(kunden.map((k) => [k.id, kundenName(k)]));
  const u = sicherheitenUebersicht(projekte, { heute, betrieb, kundeName: (id) => kn.get(id) || '' });
  const e = (x) => esc(formatEuro(x));
  const rahmen = betrieb.avalrahmen || {};
  const statusText = (z) => (z.status === 'zurueck' ? `zurück am ${formatDatum(z.s.zurueckAm)}` : z.status === 'faellig' ? `Rückforderung möglich seit ${formatDatum(z.rueckgabe.datum)}` : z.rueckgabe.datum ? `Rückgabe ab ${formatDatum(z.rueckgabe.datum)}` : z.rueckgabe.grund);
  view.innerHTML = `${kopf({ zurueck: '#/profil/finanzen' })}
    <h1 class="h1">📜 Bürgschaften & Sicherheiten</h1>
    <p class="mute">Vertragserfüllungs- und Gewährleistungsbürgschaften, die du über deine Bank gestellt hast, und Sicherheitseinbehalte deiner Kunden. Die App schlägt vor, ab wann du sie zurückfordern kannst.</p>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">Avalrahmen belegt</span><b id="bg-belegt">${e(u.belegt)}</b><small class="mute">${u.rahmen ? `von ${e(u.rahmen)} · ${u.auslastung} %` : 'Rahmen nicht eingetragen'}</small></div>
      <div class="kachel"><span class="kachel-titel">Frei</span><b id="bg-frei" class="${u.frei !== null && u.frei < 0 ? 'rot' : ''}">${u.frei === null ? '–' : e(u.frei)}</b><small class="mute">${esc(rahmen.bank || '')}</small></div>
      <div class="kachel"><span class="kachel-titel">Zurückfordern</span><b id="bg-faellig" class="${u.faellig.length ? 'rot' : ''}">${u.faellig.length}</b><small class="mute">${u.einbehalt ? `Einbehalte ${e(u.einbehalt)}` : 'Einbehalte –'}</small></div>
      <div class="kachel"><span class="kachel-titel">Avalprovision / Jahr</span><b>${e(u.provisionJahr)}</b><small class="mute">laufende Bürgschaften</small></div></div>
    <button type="button" class="btn sekundaer block" id="bg-rahmen" style="margin-top:10px">🏦 Avalrahmen der Bank eintragen</button>
    <div class="label" style="margin-top:12px">Alle Sicherheiten</div>
    <div class="karte" id="bg-liste">${u.zeilen.map((z) => `<button type="button" class="zeile" data-bg="${esc(z.p.id)}"><span class="aufgabe-icon" aria-hidden="true">${z.status === 'faellig' ? '🔔' : z.status === 'zurueck' ? '✅' : '📜'}</span><span class="zeile-main"><span class="zeile-titel">${esc(SICH_ARTEN[z.s.art].titel)} · ${e(z.s.betrag)}</span><span class="zeile-sub">${esc(anzeigeTitel(z.p))}${z.kunde ? ` · ${esc(z.kunde)}` : ''} · ${esc(statusText(z))}${z.provision ? ` · Provision bisher ${e(z.provision)}` : ''}</span></span>${z.status === 'faellig' ? '<span class="marke rot">fällig</span>' : ''}</button>`).join('') || '<p class="mute" style="padding:12px">Noch keine Sicherheiten. Am Auftrag unter „📜 Bürgschaften“ erfassen.</p>'}</div>
    <p class="mute klein" style="margin-top:10px">${esc(SICH_HINWEIS)}</p>`;
  view.querySelectorAll('[data-bg]').forEach((b) => b.addEventListener('click', () => sicherheitenSheet(b.dataset.bg)));
  view.querySelector('#bg-rahmen').addEventListener('click', () => {
    const s = sheet(`<h3>🏦 Avalrahmen</h3><form id="arf" class="stack">
      <label class="feld"><span>Bank / Versicherer</span><input name="bank" value="${esc(rahmen.bank || '')}" maxlength="80"></label>
      <div class="reihe"><label class="feld"><span>Rahmen €</span><input name="betrag" inputmode="decimal" value="${esc(rahmen.betrag ? zahlText(rahmen.betrag) : '')}"></label>
        <label class="feld"><span>Provision % p. a.</span><input name="provision" inputmode="decimal" value="${esc(rahmen.provision ? zahlText(rahmen.provision) : '')}"></label></div>
      <button class="btn block" type="submit">Speichern</button></form>`);
    s.querySelector('#arf').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const d = formularDaten(ev.target);
      const n = (v) => Math.max(0, Number(String(v || '').replace(/\./g, '').replace(',', '.')) || 0);
      await speichereBetrieb({ avalrahmen: { bank: String(d.bank || '').trim().slice(0, 80), betrag: n(d.betrag), provision: Math.min(10, n(d.provision)) } });
      schliesseSheet(); route();
    });
  });
}

let afaJahrWahl = 0;

export async function renderAfa() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const jahr = afaJahrWahl || Number(heute.slice(0, 4));
  const inventar = await store.list('inventar').catch(() => []);
  const v = anlagenverzeichnis(inventar, jahr);
  view.innerHTML = `${kopf({ zurueck: '#/bwa' })}
    <h1 class="h1">🧮 Anlagenverzeichnis & AfA</h1>
    <p class="mute">Aus „Werkzeug & Geräte“ und „Fahrzeuge“: Anschaffungskosten netto, Nutzungsdauer, Abschreibung linear monatsgenau, GWG bis ${GWG_GRENZE} €, Sammelposten, digitale Wirtschaftsgüter.</p>
    <div class="reihe"><label class="feld"><span>Jahr</span><select id="afa-jahr">${[0, 1, 2, 3].map((i) => Number(heute.slice(0, 4)) - i).map((j) => `<option ${j === jahr ? 'selected' : ''}>${j}</option>`).join('')}</select></label></div>
    <div class="kacheln">
      <div class="kachel"><span class="kachel-titel">AfA ${jahr}</span><b id="afa-summe">${esc(formatEuro(v.summen.afa))}</b></div>
      <div class="kachel"><span class="kachel-titel">Zugänge</span><b>${esc(formatEuro(v.summen.zugang))}</b></div>
      <div class="kachel"><span class="kachel-titel">Restbuchwert 31.12.</span><b id="afa-rbw">${esc(formatEuro(v.summen.rbwEnde))}</b></div>
    </div>
    ${v.wahlrechtKonflikt ? '<p class="hinweis-band warn">⚠ Im selben Jahr GWG (über 250 €) und Sammelposten gewählt – das Wahlrecht gilt für alle Anschaffungen eines Jahres einheitlich.</p>' : ''}
    <div class="karte" id="afa-liste" style="margin-top:12px">${v.zeilen.map((z) => `<button type="button" class="zeile" data-afa="${esc(z.x.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(z.x.name)}${z.a.vorschlag ? ' <span class="chip">Vorschlag</span>' : ''}</span><span class="zeile-sub">${esc(formatDatum(z.a.kaufdatum))} · ${esc(formatEuro(z.a.ak))} · ${esc(AFA_METHODEN[z.a.methode])}${z.a.methode === 'linear' ? ` ${z.a.nd} J.` : ''}${z.abgang ? ` · Abgang ${esc(formatDatum(z.a.abgang))}` : ''} · RBW ${esc(formatEuro(z.rbwEnde))}</span></span><b>${esc(formatEuro(z.afa))}</b></button>`).join('') || '<p class="mute" style="padding:10px 14px">Keine Wirtschaftsgüter mit Kaufdatum und Kaufpreis.</p>'}</div>
    ${v.ohne.length ? `<h2 class="h2">Ohne Anschaffungsdaten <small>${v.ohne.length}</small></h2><div class="karte" id="afa-ohne">${v.ohne.slice(0, 40).map((x) => `<button type="button" class="zeile" data-afa="${esc(x.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(x.name)}</span><span class="zeile-sub">${x.art === 'fahrzeug' ? 'Fahrzeug' : 'Werkzeug & Geräte'} – Kaufdatum und Preis eintragen</span></span><span class="chev">›</span></button>`).join('')}</div>` : ''}
    <div class="reihe" style="margin-top:12px"><button type="button" class="btn sekundaer" id="afa-csv">⬇️ CSV</button><button type="button" class="btn sekundaer" id="afa-pdf">📄 PDF für den Steuerberater</button></div>
    <p class="mute klein">${esc(AFA_HINWEIS)}</p>`;
  view.querySelector('#afa-jahr').addEventListener('change', (ev) => { afaJahrWahl = Number(ev.target.value); route(); });
  view.querySelectorAll('[data-afa]').forEach((b) => b.addEventListener('click', () => afaSheet(inventar.find((x) => x.id === b.dataset.afa))));
  view.querySelector('#afa-csv').addEventListener('click', () => plattform.speichere(new Blob([afaCsv(v)], { type: 'text/csv;charset=utf-8' }), `Anlagenverzeichnis-${jahr}.csv`));
  view.querySelector('#afa-pdf').addEventListener('click', () => {
    const inhalt = afaPdf(v);
    pdfSheet({ titel: `Anlagenverzeichnis ${jahr}`, untertitel: betrieb.firmenname || '', erzeuge: async () => (await import('../pdf.js')).berichtPdf({ betrieb, titel: `Anlagenverzeichnis & AfA ${jahr}`, untertitel: betrieb.firmenname || '', abschnitte: inhalt.abschnitte, texte: [], hinweis: AFA_HINWEIS, dateiname: `Anlagenverzeichnis-${jahr}.pdf` }) });
  });
}

function afaSheet(x) {
  if (!x) return;
  const a = afaVon(x) || { kategorie: afaKategorieVon(x), kaufdatum: '', ak: '', nd: AFA_KATEGORIEN[afaKategorieVon(x)].nd, methode: '' };
  const s = sheet(`<h3>🧮 ${esc(x.name)}</h3>
    <form id="afa-form" class="stack">
      <label class="feld"><span>Kategorie</span><select name="kategorie">${Object.entries(AFA_KATEGORIEN).map(([k, c]) => `<option value="${k}" ${k === a.kategorie ? 'selected' : ''}>${esc(c.titel)} (${c.nd} J.)</option>`).join('')}</select></label>
      <div class="reihe"><label class="feld"><span>Kaufdatum</span><input type="date" name="kaufdatum" required value="${esc(a.kaufdatum || '')}"></label><label class="feld"><span>Anschaffungskosten netto (€)</span><input name="ak" inputmode="decimal" required value="${esc(String(a.ak || '').replace('.', ','))}"></label></div>
      <div class="reihe"><label class="feld"><span>Methode</span><select name="methode"><option value="">automatisch</option>${Object.entries(AFA_METHODEN).map(([k, t]) => `<option value="${k}" ${!a.vorschlag && k === a.methode ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label><label class="feld"><span>Nutzungsdauer (Jahre)</span><input name="nd" type="number" min="1" max="50" value="${esc(a.nd || '')}"></label></div>
      <div class="reihe"><label class="feld"><span>Abgang (Verkauf/Verschrottung)</span><input type="date" name="abgang" value="${esc(a.abgang || '')}"></label><label class="feld"><span>Verkaufserlös netto (€)</span><input name="abgangErloes" inputmode="decimal" value="${esc(a.abgangErloes ? String(a.abgangErloes).replace('.', ',') : '')}"></label></div>
      <button class="btn block" type="submit">Speichern</button>
      <p class="mute klein">Anschaffungskosten = Kaufpreis netto plus Nebenkosten (Lieferung, Montage, Zulassung). ${esc(AFA_HINWEIS)}</p>
    </form>`);
  s.querySelector('#afa-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await inventarAendern(x.id, (y) => afaAusEingabe(y, formularDaten(ev.target))); schliesseSheet(); toast('Gespeichert', 'ok'); route({ scroll: window.scrollY }); } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderBgLohnnachweis(jahrRoh) {
  // Lazy Loading (Runde 36)
  const { BG_HINWEIS, bgNachweis, bgVergleich, bgCsv } = await import('../bglohnnachweis.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const jetzt = Number(heute.slice(0, 4));
  const jahr = /^\d{4}$/.test(jahrRoh || '') ? Number(jahrRoh) : (heute.slice(5) <= '06-30' ? jetzt - 1 : jetzt);
  view.innerHTML = `${kopf({ zurueck: '#/routinen' })}<h1 class="h1">🛡 BG-Lohnnachweis ${jahr}</h1><p class="mute">Wird berechnet …</p>`;
  const [eintraege, alle, akten, freigaben, projekte] = await Promise.all([zeitQuelle.liste(), tafel.mitarbeiter(), store.list('mitarbeiter').catch(() => []), store.list('freigaben').catch(() => []), zeitQuelle.projekte().catch(() => [])]);
  const akteVon = Object.fromEntries(akten.map((a) => [a.id, a]));
  const mitarbeiter = [...alle.map((b) => ({ ...(akteVon[b.id] || {}), ...b })), ...akten.filter((a) => !alle.some((b) => b.id === a.id) && !a.nurAkte)];
  const land = betrieb.bundesland || 'NW';
  const monate = Array.from({ length: 12 }, (_, i) => `${jahr}-${String(i + 1).padStart(2, '0')}`).filter((mo) => `${mo}-01` <= heute)
    .map((monat) => lohnMonat({ monat, eintraege, mitarbeiter, freigaben, land, projekte }));
  const nw = bgNachweis({ jahr, monate, mitarbeiter, betrieb });
  const gemeldet = betrieb.bgNachweise || {};
  const vgl = bgVergleich(nw, gemeldet[jahr - 1]);
  const pz = (n) => (n === null ? '–' : `${n > 0 ? '+' : ''}${String(n).replace('.', ',')} %`);
  view.innerHTML = `${kopf({ zurueck: '#/routinen' })}
    <h1 class="h1">🛡 BG-Lohnnachweis ${jahr}</h1>
    <p class="mute">Arbeitsentgelt und geleistete Arbeitsstunden je Gefahrtarifstelle für die Berufsgenossenschaft (BG ETEM) – berechnet aus Lohn in der Akte und den erfassten Zeiten. Meldung digital bis <b>${r23Datum(nw.frist)}</b> über das Lohnprogramm bzw. das Lohnbüro.</p>
    <div class="reihe" style="gap:6px;margin-bottom:10px"><a class="btn sekundaer klein" href="#/bglohnnachweis/${jahr - 1}">‹ ${jahr - 1}</a>${jahr < jetzt ? `<a class="btn sekundaer klein" href="#/bglohnnachweis/${jahr + 1}">${jahr + 1} ›</a>` : ''}</div>
    ${nw.ohneLohn.length ? `<div class="hinweis-band warn">⚠ Ohne Lohn in der Akte: ${esc(nw.ohneLohn.join(', '))} – Entgelt fehlt.</div>` : ''}
    ${monate.length < 12 ? `<p class="hinweis-band">Erst ${monate.length} von 12 Monaten – Hochrechnung nicht enthalten.</p>` : ''}
    <div class="kennzahlen"><div><span class="zahl">${esc(formatEuro(nw.summe.entgelt))}</span><span>Entgelt${vgl ? ` (${pz(vgl.entgelt)})` : ''}</span></div><div><span class="zahl">${nw.summe.stunden.toLocaleString('de-DE')}</span><span>Stunden${vgl ? ` (${pz(vgl.stunden)})` : ''}</span></div><div><span class="zahl">${nw.summe.personen}</span><span>Beschäftigte</span></div></div>
    <h2 class="h2">Je Gefahrtarifstelle</h2>
    <div class="karte tabelle-karte"><table id="bg-tarife"><thead><tr><th>Gefahrtarifstelle</th><th>Beschäftigte</th><th>Entgelt</th><th>Stunden</th></tr></thead><tbody>${nw.tarife.map((t) => `<tr><td>${esc(t.tarif)}</td><td>${t.personen}</td><td>${esc(formatEuro(t.entgelt))}</td><td>${t.stunden.toLocaleString('de-DE')}</td></tr>`).join('') || '<tr><td colspan="4">Keine Daten.</td></tr>'}</tbody></table></div>
    <h2 class="h2">Je Mitarbeiter</h2>
    <div class="karte" id="bg-personen">${nw.personen.map((p) => `<button type="button" class="zeile" data-bgma="${esc(p.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(p.name)} · Tarifstelle ${esc(p.tarif)}</span><span class="zeile-sub">${p.monate} Monate · ${p.stunden} Std.${p.sonder ? ` · inkl. ${esc(formatEuro(p.sonder))} Sonderzahlungen` : ''}${p.gekappt ? ' · auf Höchstbetrag begrenzt' : ''}</span></span><span class="zeile-wert">${esc(formatEuro(p.entgelt))}</span></button>`).join('') || '<p class="leer">Keine Zeiten im Jahr.</p>'}</div>
    <div class="reihe" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button type="button" class="btn sekundaer" id="bg-csv">⬇ CSV</button><button type="button" class="btn sekundaer" id="bg-pdf">📄 PDF</button><button type="button" class="btn sekundaer" id="bg-einst">⚙ Tarifstelle & Höchstbetrag</button>
      ${gemeldet[jahr] ? `<span class="mute klein">✓ gemeldet am ${r23Datum(gemeldet[jahr].am)}</span>` : `<button type="button" class="btn" id="bg-gemeldet">✓ Als gemeldet vermerken</button>`}</div>
    <p class="mute klein">Monatslohn zählt je Beschäftigungsmonat, Stundenlohn × bezahlte Stunden (Arbeit, Urlaub, Krank, Feiertag). Sonderzahlungen (Weihnachtsgeld, Prämien) je Mitarbeiter ergänzen. Stunden = geleistete Arbeitsstunden. Die Gefahrtarifstelle steht in deinem Veranlagungsbescheid. Bisher erinnerten die Büro-Routinen nur an die Frist – jetzt rechnet die App vor. ${esc(BG_HINWEIS)}</p>`;
  view.querySelector('#bg-csv').addEventListener('click', () => r24Csv(bgCsv(nw), `BG-Lohnnachweis-${jahr}.csv`));
  view.querySelector('#bg-pdf').addEventListener('click', () => r24Pdf(`BG-Lohnnachweis ${jahr}`, `${betrieb.firmenname || ''}${betrieb.bgMitglied ? ` · Mitgliedsnr. ${betrieb.bgMitglied}` : ''} · Frist ${r23Datum(nw.frist)}`, {
    abschnitte: [
      { titel: 'Je Gefahrtarifstelle', kopf: ['Gefahrtarifstelle', 'Beschäftigte', 'Arbeitsentgelt', 'Arbeitsstunden'], zeilen: [...nw.tarife.map((t) => [t.tarif, String(t.personen), formatEuro(t.entgelt), t.stunden.toLocaleString('de-DE')]), ['Summe', String(nw.summe.personen), formatEuro(nw.summe.entgelt), nw.summe.stunden.toLocaleString('de-DE')]] },
      { titel: 'Je Mitarbeiter', kopf: ['Name', 'Tarifstelle', 'Monate', 'Entgelt', 'Stunden'], zeilen: nw.personen.map((p) => [p.name, p.tarif, String(p.monate), formatEuro(p.entgelt), String(p.stunden)]) },
    ], hinweis: BG_HINWEIS,
  }));
  view.querySelector('#bg-gemeldet')?.addEventListener('click', async () => { await speichereBetrieb({ bgNachweise: { ...gemeldet, [jahr]: { entgelt: nw.summe.entgelt, stunden: nw.summe.stunden, am: heute } } }); toast('Vermerkt', 'ok'); route(); });
  view.querySelector('#bg-einst').addEventListener('click', () => {
    const s = sheet(`<h3>BG-Einstellungen</h3><form id="bg-f" class="stack">
      <div class="reihe"><label class="feld"><span>Mitgliedsnummer</span><input name="bgMitglied" maxlength="30" value="${esc(betrieb.bgMitglied || '')}"></label><label class="feld"><span>Gefahrtarifstelle (Standard)</span><input name="bgTarifstelle" maxlength="10" value="${esc(betrieb.bgTarifstelle || '')}" placeholder="aus dem Bescheid"></label></div>
      <label class="feld"><span>Höchstjahresarbeitsverdienst je Person (€, aus der Satzung, optional)</span><input name="bgHoechst" inputmode="decimal" value="${esc(betrieb.bgHoechst || '')}"></label>
      <button class="btn block" type="submit">Speichern</button></form>`);
    s.querySelector('#bg-f').addEventListener('submit', async (ev) => { ev.preventDefault(); const d = formularDaten(ev.target); await speichereBetrieb({ bgMitglied: String(d.bgMitglied || '').trim(), bgTarifstelle: String(d.bgTarifstelle || '').trim(), bgHoechst: Number(String(d.bgHoechst || '').replace(/\./g, '').replace(',', '.')) || '' }); schliesseSheet(); route(); });
  });
  view.querySelectorAll('[data-bgma]').forEach((btn) => btn.addEventListener('click', async () => {
    const { m, eigen } = await ladeMitarbeiter(btn.dataset.bgma);
    if (!m) return;
    const s = sheet(`<h3>${esc(m.name)}</h3><form id="bgm-f" class="stack">
      <label class="feld"><span>Gefahrtarifstelle (leer = Standard des Betriebs)</span><input name="tarif" maxlength="10" value="${esc(m.bgTarifstelle || '')}" placeholder="z. B. Büro"></label>
      <label class="feld"><span>Sonderzahlungen ${jahr} (€ brutto)</span><input name="sonder" inputmode="decimal" value="${esc(m.bgSonderzahlung?.[jahr] || '')}"></label>
      <button class="btn block" type="submit">Speichern</button></form>`);
    s.querySelector('#bgm-f').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const d = formularDaten(ev.target);
      await speichereAkte(m, eigen, { bgTarifstelle: String(d.tarif || '').trim().slice(0, 10), bgSonderzahlung: { ...(m.bgSonderzahlung || {}), [jahr]: Number(String(d.sonder || '').replace(/\./g, '').replace(',', '.')) || 0 } });
      schliesseSheet(); route();
    });
  }));
}

// ---------------------------------------------------------------------------
// Lexware-Abgleich: Crafturio (Rechnungen, Eingangsrechnungen) gegen die
// Buchhaltung in Lexware Office. Liest nur; geschrieben wird erst auf Klick,
// in Lexware nur neue Belege (keine Änderung bestehender).
// ---------------------------------------------------------------------------
let lexStand = null;

async function lexZahlDaten(ids) {
  const daten = {};
  for (let i = 0; i < ids.length; i += 10) {
    const r = await lexware.zahlungen(ids.slice(i, i + 10)).catch(() => ({ zahlungen: [] }));
    for (const z of r.zahlungen || []) daten[z.id] = zahlDatum(z);
  }
  return daten;
}

async function lexLaden() {
  const [projekte, belege] = await Promise.all([store.list('projekte'), store.list('belege').catch(() => [])]);
  const aktiv = projekte.filter((p) => !p._geloescht);
  const verkauf = await lexware.abgleichListe('verkauf');
  const einkauf = await lexware.abgleichListe('einkauf');
  const ausgang = lexAbgleich(aktiv, verkauf, { heute: heuteIso() });
  const eingang = abgleichEingang(belege, einkauf);
  const daten = await lexZahlDaten([...ausgang.zahlung.map((x) => x.lex.id), ...eingang.bezahlt.map((x) => x.lex.id)]);
  lexStand = { ausgang, eingang, daten, am: new Date().toISOString(), anzahl: { verkauf: verkauf.length, einkauf: einkauf.length } };
  // Kurzfassung für „Braucht dich“ aktuell halten (auch nach Übernahmen)
  try { localStorage.setItem(LEX_TAEGLICH_KEY, JSON.stringify({ tag: heuteIso(), kurz: lexKurz(ausgang, eingang), am: lexStand.am })); } catch { /* privat */ }
}

/**
 * Täglicher Abgleich im Hintergrund (Startseite): liest höchstens einmal am Tag
 * je Gerät aus Lexware und merkt sich die Kurzfassung. Ändert nichts – weder in
 * Crafturio noch in Lexware. Danach ist die Abgleich-Seite sofort gefüllt.
 */
export async function lexTaeglich({ heute = heuteIso(), speicher = globalThis.localStorage } = {}) {
  if (mitarbeiterModus || !lexware.verfuegbar) return null;
  let gemerkt = null;
  try { gemerkt = JSON.parse(speicher?.getItem(LEX_TAEGLICH_KEY) || 'null'); } catch { gemerkt = null; }
  if (!lexHeuteFaellig(gemerkt, heute)) return gemerkt.kurz;
  await lexLaden();
  return lexKurz(lexStand.ausgang, lexStand.eingang);
}

export async function renderLexware() {
  if (mitarbeiterModus) { nurBuero(); return; }
  if (!lexware.verfuegbar) {
    view.innerHTML = `${kopf({ zurueck: '#/menue' })}<h1 class="h1">Lexware-Abgleich</h1><p class="mute">Lexware Office ist nicht verbunden (Einstellungen → Verbindungen).</p>`;
    return;
  }
  const zeile = (titel, sub, betrag, rechts = '') => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${titel}</span><span class="zeile-sub">${sub}</span></span>${betrag !== '' ? `<span class="betrag">${esc(betrag)}</span>` : ''}${rechts}</div>`;
  const link = (id) => `<a class="btn klein sekundaer" href="${esc(lexwareLink(id))}" target="_blank" rel="noopener">Lexware ↗</a>`;
  const projektLink = (x) => `<a class="btn klein sekundaer" href="#/p/${encodeURIComponent(x.projekt.id)}">Öffnen</a>`;
  const st = lexStand;
  const a = st?.ausgang, e = st?.eingang;
  const gruppe = (titel, liste, html, extra = '') => (liste.length ? `<h2 class="h2">${titel} <small>${liste.length}</small></h2>${extra}<div class="karte">${liste.map(html).join('')}</div>` : '');
  const offen = st ? a.zahlung.length + e.bezahlt.length + a.fehlt.length + e.fehlt.length + a.nurCrafturioBezahlt.length + a.betrag.length + a.storniertLexware.length + a.storniertCrafturio.length : 0;
  view.innerHTML = `${kopf({ zurueck: '#/menue' })}
    <h1 class="h1">Lexware-Abgleich</h1>
    <p class="mute">Vergleicht Rechnungen und Eingangsrechnungen in Crafturio mit der Buchhaltung in Lexware Office: Was fehlt dort, was ist dort schon bezahlt, wo weichen Beträge ab. Crafturio liest dafür nur; in Lexware werden auf Klick ausschließlich neue Belege angelegt, bestehende nie geändert.</p>
    <button type="button" class="btn block" id="lx-laden" style="margin-bottom:14px">${st ? '↻ Neu abgleichen' : '⇄ Jetzt abgleichen'}</button>
    ${st ? `<p class="mute klein">Stand ${esc(formatDatum(st.am.slice(0, 10)))} ${esc(st.am.slice(11, 16))} · ${st.anzahl.verkauf} Ausgangs- und ${st.anzahl.einkauf} Eingangsbelege in Lexware gelesen</p>
    <div class="kacheln">
      <div class="kachel ${a.zahlung.length + e.bezahlt.length ? 'warn' : ''}"><span class="kachel-titel">Zahlungen zu übernehmen</span><b>${a.zahlung.length + e.bezahlt.length}</b><span class="kachel-sub">in Lexware bezahlt</span></div>
      <div class="kachel ${a.fehlt.length + e.fehlt.length ? 'warn' : ''}"><span class="kachel-titel">Fehlt in Lexware</span><b>${a.fehlt.length + e.fehlt.length}</b><span class="kachel-sub">noch nicht gebucht</span></div>
      <div class="kachel"><span class="kachel-titel">Stimmt</span><b>${a.stimmt + e.stimmt}</b><span class="kachel-sub">ohne Abweichung</span></div>
    </div>
    ${!offen && !a.nurLexware.length ? '<div class="leer"><div class="leer-icon">✓</div><p>Crafturio und Lexware stimmen überein.</p></div>' : ''}
    ${gruppe('In Lexware bezahlt – in Crafturio übernehmen', [...a.zahlung, ...e.bezahlt], (x) => x.projekt
      ? zeile(`${esc(x.nummer)} <small class="mute">${x.art === 'abschlag' ? 'Abschlag' : 'Rechnung'}</small>`, esc(`${x.voll ? 'voll bezahlt' : `Teilzahlung, danach offen ${formatEuro(rundeCent(x.offen - x.betrag))}`} · am ${formatDatum(st.daten[x.lex.id] || heuteIso())}`), formatEuro(x.betrag), link(x.lex.id))
      : zeile(`🧾 ${esc(x.beleg.lieferant || 'Eingangsrechnung')} <small class="mute">${esc(x.beleg.rechnungsnummer || '')}</small>`, esc(`bezahlt am ${formatDatum(st.daten[x.lex.id] || heuteIso())}`), formatEuro(x.beleg.brutto), link(x.lex.id)),
      '<button type="button" class="btn block" id="lx-zahlungen" style="margin-bottom:10px">✓ Alle Zahlungen übernehmen</button>')}
    ${gruppe('Rechnungen fehlen in Lexware', a.fehlt, (x) => zeile(esc(x.nummer), esc(`${formatDatum(x.beleg.datum)} · ${x.art === 'abschlag' ? 'Abschlag' : 'Rechnung'} – im Beleg auf „In Lexware buchen“ tippen (mit PDF)`), formatEuro(x.gesamt), projektLink(x)))}
    ${gruppe('Eingangsrechnungen fehlen in Lexware', e.fehlt, (x) => zeile(`🧾 ${esc(x.beleg.lieferant || 'Eingangsrechnung')} <small class="mute">${esc(x.beleg.rechnungsnummer || '')}</small>`, esc(`${formatDatum(x.beleg.datum)}${x.beleg.datei?.url ? ' · mit Beleg-Datei' : ' · ohne Datei'}`), formatEuro(x.beleg.brutto)),
      '<button type="button" class="btn block sekundaer" id="lx-eingang" style="margin-bottom:10px">⇪ Alle mit vorgeschlagener Kategorie an Lexware</button><p class="mute klein">Kategorie je Kostenart (Material → Materialeinkauf, Fremdleistung → Fremdleistungen bzw. Bauleistungen §13b …). Einzeln wählen: Eingangsrechnung öffnen → „In Lexware buchen“.</p>')}
    ${gruppe('In Crafturio bezahlt – in Lexware noch offen', a.nurCrafturioBezahlt, (x) => zeile(esc(x.nummer), esc(`in Lexware offen ${formatEuro(x.offenLexware)} – Zahlung dort zuordnen`), formatEuro(x.gesamt), link(x.lex.id)))}
    ${gruppe('Betrag weicht ab', a.betrag, (x) => zeile(esc(x.nummer), esc(`Crafturio ${formatEuro(x.gesamt)} · Lexware ${formatEuro(x.lex.totalAmount)} (${x.differenz > 0 ? '+' : ''}${formatEuro(x.differenz)})`), '', link(x.lex.id)))}
    ${gruppe('In Lexware storniert, in Crafturio nicht', a.storniertLexware, (x) => zeile(esc(x.nummer), 'In Crafturio stornieren oder in Lexware prüfen', formatEuro(x.gesamt), link(x.lex.id)))}
    ${gruppe('In Crafturio storniert, in Lexware offen', a.storniertCrafturio, (x) => zeile(esc(x.nummer), esc(`in Lexware offen ${formatEuro(x.offenLexware)} – Stornorechnung in Lexware buchen`), formatEuro(x.gesamt), link(x.lex.id)))}
    ${gruppe('Nur in Lexware', a.nurLexware, (x) => zeile(esc(x.nummer || 'ohne Nummer'), esc(`${formatDatum(String(x.lex.voucherDate || '').slice(0, 10))} · ${x.lex.contactName || ''} · ${LEX_STATUS_TEXT[x.lex.voucherStatus] || x.lex.voucherStatus}`), formatEuro(x.lex.totalAmount), link(x.lex.id)), '<p class="mute klein">Belege, die direkt in Lexware geschrieben wurden. Übernehmen: Verbindungen → Daten übernehmen.</p>')}` : '<p class="mute">Der Abgleich liest die Ausgangs- und Eingangsbelege aus Lexware. Lexware erlaubt etwa zwei Abrufe pro Sekunde – bei vielen Belegen dauert es einen Moment.</p>'}`;
  const knopf = view.querySelector('#lx-laden');
  knopf.addEventListener('click', async () => {
    knopf.disabled = true; knopf.textContent = 'Lexware wird gelesen …';
    try { await lexLaden(); route(); } catch (err) { toast(err.message || 'Abgleich fehlgeschlagen', 'fehler'); knopf.disabled = false; knopf.textContent = '⇄ Jetzt abgleichen'; }
  });
  view.querySelector('#lx-zahlungen')?.addEventListener('click', async (ev) => {
    ev.target.disabled = true;
    let n = 0;
    try {
      for (const x of st.ausgang.zahlung) {
        const r = await bucheEingang(x.projekt.id, x.nummer, { datum: st.daten[x.lex.id] || heuteIso(), betrag: x.betrag, name: 'Zahlung laut Lexware', quelle: 'lexware' }, { skontoAuto: false });
        if (r) n++;
      }
      for (const x of st.eingang.bezahlt) {
        const b = await store.get('belege', x.beleg.id);
        if (!b || b.status === 'bezahlt') continue;
        const datum = st.daten[x.lex.id] || heuteIso();
        await store.put('belege', { ...b, status: 'bezahlt', bezahltAm: datum, zahlung: { datum, betrag: b.brutto, name: 'Zahlung laut Lexware', quelle: 'lexware' }, geaendertAm: new Date().toISOString() });
        n++;
      }
      toast(`${n} Zahlung${n === 1 ? '' : 'en'} aus Lexware übernommen`, 'ok');
      await lexLaden();
    } catch (err) { toast(err.message || 'Übernahme fehlgeschlagen', 'fehler'); }
    route();
  });
  view.querySelector('#lx-eingang')?.addEventListener('click', async (ev) => {
    if (!(await bestaetigen(`${st.eingang.fehlt.length} Eingangsrechnung${st.eingang.fehlt.length === 1 ? '' : 'en'} als Einkaufsbeleg an Lexware übertragen (mit Beleg-Datei, Kategorie nach Kostenart)?`, { ja: 'Übertragen', gefahr: false }))) return;
    ev.target.disabled = true;
    try {
      const kategorien = await lexware.kategorien();
      const r = await eingangAnLexware(st.eingang.fehlt.map((x) => x.beleg), (b) => kategorieVorschlag(b, kategorien, kostenartVon(b)));
      toast(`${r.ok} übertragen${r.ohneDatei ? `, ${r.ohneDatei} ohne Datei` : ''}${r.fehler.length ? ` · ${r.fehler.length} fehlgeschlagen: ${r.fehler[0]}` : ''}`, r.fehler.length ? 'fehler' : 'ok');
      await lexLaden();
    } catch (err) { toast(err.message || 'Übertragung fehlgeschlagen', 'fehler'); }
    route();
  });
}

/** Eingangsrechnungen als Einkaufsbeleg an Lexware (mit Datei), lexwareId am Beleg merken. */
export async function eingangAnLexware(liste, kategorieFuer) {
  const r = { ok: 0, ohneDatei: 0, fehler: [] };
  for (const alt of liste) {
    try {
      const b = await store.get('belege', alt.id) || alt;
      if (b.lexwareId) continue;
      const categoryId = kategorieFuer(b);
      const voucher = lexwareEinkaufsbeleg(b, categoryId);
      let datei = null;
      if (b.datei?.url) {
        try { const res = await fetch(b.datei.url); if (res.ok) datei = { blob: await res.blob(), name: b.datei.name || 'beleg.pdf' }; } catch { /* ohne Datei */ }
      }
      const { voucherId, dateiFehler } = await lexware.bucheEingang(voucher, datei);
      if (!datei || dateiFehler) r.ohneDatei++;
      await store.put('belege', { ...b, lexwareId: voucherId, lexwareAm: heuteIso(), lexwareKategorie: categoryId, geaendertAm: new Date().toISOString() });
      r.ok++;
    } catch (err) { r.fehler.push(`${alt.lieferant || ''} ${alt.rechnungsnummer || ''}: ${err.message}`.trim()); }
  }
  return r;
}

// ---------------------------------------------------------------------------
// EÜR nach Zahlungsdatum (eigene Buchhaltung, Stufe 1)
// ---------------------------------------------------------------------------
export async function renderEur() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const st = renderEur.stand ||= { jahr: Number(heute.slice(0, 4)) };
  const [projekte, belege, kasse, inventar] = await Promise.all([store.list('projekte'), store.list('belege').catch(() => []), store.list('kasse').catch(() => []), store.list('inventar').catch(() => [])]);
  const ust = betrieb.eurUst?.[st.jahr] || {};
  const r = eur({ projekte, belege, kasse, inventar, jahr: st.jahr, ust, betrieb });
  const zeilen = eurZeilen(r);
  const jahre = [Number(heute.slice(0, 4)), Number(heute.slice(0, 4)) - 1];
  const feldWert = (v) => (v ? Number(v).toFixed(2).replace('.', ',') : '');
  view.innerHTML = `${kopf({ zurueck: '#/menue' })}
    <h1 class="h1">Einnahmen-Überschuss-Rechnung</h1>
    <p class="mute">Gewinn nach Zahlungsdatum (§ 4 Abs. 3 EStG): bezahlte Rechnungen und Abschläge, bezahlte Eingangsrechnungen, Kassenbuch und Abschreibungen aus dem Inventar. Umsatzsteuer zählt wie in der Anlage EÜR mit: eingenommene als Einnahme, gezahlte Vorsteuer und Zahlungen ans Finanzamt als Ausgabe.</p>
    <div class="segment" role="radiogroup" aria-label="Jahr">${jahre.map((j) => `<label><input type="radio" name="eur-jahr" value="${j}" ${j === st.jahr ? 'checked' : ''}><span>${j}</span></label>`).join('')}</div>
    <div class="kacheln" style="margin-top:10px">
      <div class="kachel"><span class="kachel-titel">Einnahmen</span><b>${esc(formatEuro(r.einnahmen.summe))}</b><span class="kachel-sub">brutto, zugeflossen</span></div>
      <div class="kachel"><span class="kachel-titel">Ausgaben</span><b>${esc(formatEuro(r.ausgaben.summe))}</b><span class="kachel-sub">brutto, abgeflossen + AfA</span></div>
      <div class="kachel"><span class="kachel-titel">${r.gewinn >= 0 ? 'Gewinn' : 'Verlust'}</span><b id="eur-gewinn" class="${r.gewinn < 0 ? 'rot' : 'gruen'}">${esc(formatEuro(r.gewinn))}</b><span class="kachel-sub">vor Steuerbüro-Korrekturen</span></div>
    </div>
    <div class="karte" id="eur-tabelle">${zeilen.map(([bereich, text, betrag]) => `<div class="lohn-zeile"><span>${bereich === 'Summe' || bereich === 'Ergebnis' ? `<b>${esc(text)}</b>` : `${esc(text)} <small class="mute">${esc(bereich)}</small>`}</span><b>${esc(formatEuro(betrag))}</b></div>`).join('')}</div>
    ${r.kleinunternehmer ? '' : `<h2 class="h2">Umsatzsteuer mit dem Finanzamt ${st.jahr}</h2>
    <form id="eur-ust" class="reihe">
      <label class="feld"><span>Gezahlt (Vorauszahlungen, Nachzahlung)</span><input name="gezahlt" inputmode="decimal" value="${esc(feldWert(ust.gezahlt))}" placeholder="0,00"></label>
      <label class="feld"><span>Erstattet</span><input name="erstattet" inputmode="decimal" value="${esc(feldWert(ust.erstattet))}" placeholder="0,00"></label>
      <button class="btn sekundaer" style="align-self:end">Speichern</button>
    </form>
    <p class="mute klein">Was im Jahr tatsächlich ans Finanzamt ging oder zurückkam (Kontoauszug). Die Zahllast je Monat zeigt die Umsatzsteuer-Vorschau.</p>`}
    ${r.hinweise.length ? `<h2 class="h2">Bitte prüfen <small>${r.hinweise.length}</small></h2><div class="karte">${r.hinweise.map((h) => `<div class="zeile"><span class="zeile-main"><span class="zeile-sub">${esc(h.text)}</span></span>${h.belegId ? `<button type="button" class="btn klein sekundaer" data-eur-anlage="${esc(h.belegId)}">Anlagegut</button><button type="button" class="btn klein sekundaer" data-eur-ok="${esc(h.belegId)}">Ist Ausgabe</button>` : ''}</div>`).join('')}</div>` : '<p class="hinweis-band ok">✓ Keine Auffälligkeiten.</p>'}
    <div class="stack" style="margin-top:12px">
      <button type="button" class="btn sekundaer block" id="eur-csv">⤓ EÜR mit allen Posten als CSV</button>
      <button type="button" class="btn sekundaer block" id="eur-pdf">📄 EÜR als PDF für das Steuerbüro</button>
    </div>
    <p class="mute klein">${esc(EUR_HINWEIS)}</p>`;
  view.querySelectorAll('[name="eur-jahr"]').forEach((x) => x.addEventListener('change', () => { st.jahr = Number(x.value); route(); }));
  view.querySelector('#eur-ust')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    const zahl = (v) => { const n = Number(String(v || '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? rundeCent(n) : 0; };
    await speichereBetrieb({ eurUst: { ...(betrieb.eurUst || {}), [st.jahr]: { gezahlt: zahl(d.gezahlt), erstattet: zahl(d.erstattet) } } });
    toast('Gespeichert', 'ok');
    route();
  });
  const markiere = (feld) => async (ev) => {
    const b = await store.get('belege', ev.currentTarget.dataset[feld === 'eurAnlage' ? 'eurAnlage' : 'eurOk']);
    if (!b) return;
    await store.put('belege', { ...b, [feld]: true, geaendertAm: new Date().toISOString() });
    route();
  };
  view.querySelectorAll('[data-eur-anlage]').forEach((x) => x.addEventListener('click', markiere('eurAnlage')));
  view.querySelectorAll('[data-eur-ok]').forEach((x) => x.addEventListener('click', markiere('eurPruefungOk')));
  view.querySelector('#eur-csv').addEventListener('click', () => plattform.speichere(new Blob([eurCsv(r)], { type: 'text/csv;charset=utf-8' }), `EUER_${st.jahr}.csv`));
  view.querySelector('#eur-pdf').addEventListener('click', () => pdfSheet({
    titel: 'Einnahmen-Überschuss-Rechnung', untertitel: String(st.jahr), kunde: null,
    erzeuge: async () => (await import('../pdf.js')).tabellePdf({
      betrieb, titel: `Einnahmen-Überschuss-Rechnung ${st.jahr}`, untertitel: 'Vorbereitung nach Zahlungsdatum (§ 4 Abs. 3 EStG)',
      kopf: ['Bereich', 'Bezeichnung', 'Betrag'],
      zeilen: zeilen.map(([a, b, c]) => [a, b, formatEuro(c)]),
      spalten: { 2: { halign: 'right' } },
      hinweis: [EUR_HINWEIS, ...r.hinweise.map((h) => `Prüfen: ${h.text}`)].join('\n'), dateiname: `EUER_${st.jahr}.pdf`,
    }),
  }));
}
