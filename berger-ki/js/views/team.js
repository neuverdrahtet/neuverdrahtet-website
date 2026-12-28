// Seiten des Bereichs „team“ – aus app.js ausgelagert (Runde 36), wird beim ersten Aufruf nachgeladen.
import { ABWESENHEITEN, BUNDESLAENDER, EINLADUNG_TAGE, LOHNARTEN, MA_FARBEN, VERTRAGSARTEN, abwesenheit, codeAnzeige, einladungsCode, freieFarbe, kalenderwoche, mitarbeiterAkte, mitarbeiterDatensatz, monatsStunden, plusTageIso, stundenText, urlaubskonto, warteschlange, wartungPositionen, wartungenZuBerechnen, wochenStart, zeitkonto } from '../team.js';
import { ANTRAG_STATUS, mitUebertrag, uebertragVorschlag } from '../urlaub.js';
import { AUSLAGE_HINWEIS, AUSLAGE_ICON, ERSTATTUNG_WEGE, auslageAblehnen, auslageEinkauf, auslageErstatten, auslageKasse, auslagenFuerLohn, auslagenSumme } from '../auslagen.js';
import { AW_HINWEIS, AW_JAHRE, AW_STATUS, ausweisAufgaben, ausweisAusstellen, ausweisQrText, ausweisSperren, ausweisStatus, naechsteAusweisNr } from '../ausweis.js';
import { BERICHT_HINWEIS, BERICHT_STATUS, ausbildungsjahr, berichtAbzeichnen, berichtZurueck, berichteImJahr, istAzubi, wocheText } from '../berichtsheft.js';
import { BE_ARTEN, BE_HINWEIS, bestellungAusEingabe, bestellungStand, bestellungUnterschrift, bestellungUrkunde, elektroRolle, truppCheckAktiv, truppOhneFachkraft } from '../efkbestellung.js';
import { BU_HINWEIS, BU_TEXT_ARTEN, MAX_BETRIEBSURLAUB, betriebsurlaubAusAkte, betriebsurlaubAusEingabe, betriebsurlaubInAkte, betriebsurlaubTage, betriebsurlaubText, brueckentage, termineImBetriebsurlaub } from '../betriebsurlaub.js';
import { BW_DOK_ID, BW_HINWEIS, BW_OFFEN, BW_STATUS, bewerbungAusEingabe, bwEntfernen, bwListe, bwLoeschen, bwSetzen, bwStatusSetzen, bwVorlage, bwZuMitarbeiter, stelleAusEingabe } from '../bewerbungen.js';
import { DW_ANTRIEBE, DW_HINWEIS, DW_METHODEN, DW_WEG, dwAufgaben, dwAusEingabe, dwCsv, dwUebersicht } from '../dienstwagen.js';
import { EFZ_HINWEIS, U1_GRENZE, U1_SATZ_STANDARD, efzAufgaben, efzFaelle, efzSetzen, efzUebersicht, entgeltJeTag, u1Beschaeftigte } from '../efz.js';
import { EINARBEITUNG_HINWEIS, EINARBEITUNG_VORLAGE, EINARBEITUNG_WER, einarbeitungStarten, fortschritt, offeneEinarbeitungen, punktSetzen } from '../einarbeitung.js';
import { EZ_ARTEN, EZ_HINWEIS, ezAbwesenheiten, ezAusEingabe, ezPruefung, ezStand, ezUrlaubsKuerzung } from '../elternzeit.js';
import { FS_HINWEIS, fsBestaetigen, fsEinstellungen, fsKontrolle, fsKontrolleSpeichern, fsStand, fsUebersicht } from '../fuehrerschein.js';
import { GESPRAECH_ARTEN, GESPRAECH_HINWEIS, GESPRAECH_NAME, LEITFADEN, gespraechAbsagen, gespraechPlanen, gespraecheFaellig, offeneZiele, protokollSpeichern, protokollUnterschreiben, zielAbhaken } from '../gespraeche.js';
import { GHS, GS_HINWEIS, GS_SIGNAL, GS_VORLAGEN, betriebsanweisung, betriebsanweisungText, stoffAusEingabe, stoffEntfernen, stoffMaengel, stoffSetzen, verzeichnisZeilen } from '../gefahrstoffe.js';
import { GROESSEN_FELDER, PSA_ARTEN, PSA_HINWEIS, PSA_NAME, groessenAusFormular, psaAktuell, psaAusgabe, psaBestellliste, psaFaellig } from '../psa.js';
import { IDEE_HINWEIS, IDEE_ICON, IDEE_KATEGORIEN, IDEE_STATUS, IDEE_STATUS_NAME, alleIdeen, ideeBewerten, ideenStatistik } from '../ideen.js';
import { JU_ARTEN, JU_HINWEIS, juUebersicht, schultage } from '../jugendschutz.js';
import { KAL_ARTEN, MB_HINWEIS, MB_QUALIS, besetzungsLuecken, lueckenText, mbRegel, regelAktiv, urlaubskalender } from '../urlaubskalender.js';
import { KONTO_ARTEN, arbzgPruefung, kontoBuchung } from '../arbeitszeit.js';
import { LOHN_ARTEN, lodasDatei, lohnEinzelnachweisCsv, lohnMonat, lohnStundenzettel, lohnUebersichtCsv } from '../lohn.js';
import { MS_HINWEIS, MS_PFLICHTEN, MS_PHASE, MS_VERBOTE, msAbwesenheiten, msAusEingabe, msStatus, msZeitenPruefung, schutzfrist } from '../mutterschutz.js';
import { NOTDIENST_HINWEIS, bereitschaft, notdienstEinstellungen, planReihum, wocheVon } from '../notdienst.js';
import { QUALI_ARTEN, UNTERWEISUNG_INTERVALL, UNTERWEISUNG_VORLAGEN, arbeitsschutzAufgaben, arbeitsschutzUebersicht, nachweis, nachweisStand, quittung, unterweisung, unterweisungStand } from '../arbeitsschutz.js';
import { SB_ARTEN, SB_HINWEIS, sbAusEingabe, sbQuote, sbStand, zusatzurlaub } from '../schwerbehinderung.js';
import { SCHULUNG_STATUS, WEITERBILDUNG_HINWEIS, schulungAbschliessen, schulungAusEingabe, weiterbildungCsv, weiterbildungJahr } from '../weiterbildung.js';
import { WZ_STATUS, offeneWochenzettel, unbestaetigtImMonat, wochenzettelStand } from '../wochenzettel.js';
import { ZEIT_ARTEN, produktivAuswertung, stundenAus, zeitArt, zielAusBetrieb } from '../produktiv.js';
import { ZG_ARTEN, ZG_BEREICHE, ZG_GRUENDE, ZG_HINWEIS, zeugnisAusEingabe, zeugnisNote, zeugnisText } from '../zeugnis.js';
import { akteFuerMitarbeiter, anzeigeTitel, einkaufEintrag, formatDatum, formatEuro, formatMenge, heuteIso, kundeAusWerkora, neuesProjekt } from '../logik.js';
import { bestaetigen, bildAlsBlob, datei, esc, formularDaten, oeffneDatei, schliesseSheet, sheet, toast } from '../ui.js';
import { dateien, protokoll, store, teamKonten, uid } from '../store.js';
import { istKrankmeldung, krankHinweis } from '../krankmeldung.js';
import { kassenBuchung } from '../kassenbuch.js';
import { konflikte } from '../reservierung.js';
import { mail } from '../mail.js';
import { ohneMitarbeiter, plantafelEintraege } from '../plantafel.js';
import { plattform } from '../plattform.js';
import { pushMelde } from '../push.js';
import { qualiTitel } from '../qualifikation.js';
import { unterschreibenLassen } from '../unterschrift.js';
import { vorwoche } from '../wochenbericht.js';
import { werkora } from '../anbindung.js';
import { werkoraTeamUebernahme } from '../umzug.js';
import { MONATE, akteAbschnitt, alleMitarbeiterR16, antragSheet, antragZeitraum, baustellenNeuVeroeffentlichen, betrieb, bindeAkte, darf, eigenerTeamLogin, einplanenDialog, geheZu, inventarAendern, istAdmin, kasseBuchen, kopf, ladeArbeitsschutz, ladeMitarbeiter, mailtoLink, meinName, mitAkte, mitarbeiterModus, monatPlus, notdienstEinst, nurBuero, nutzer, pdfSheet, qrSvgCode, r23Datum, r23Pdf, r23Wahl, r24Beschaeftigte, r24Csv, r24Pdf, route, speichereAkte, speichereBetrieb, speichereKunde, speichereProjekt, spiegleUrlaub, start, tafel, tageZahl, teamZeiten, teamZugangMoeglich, view, werkoraTeam, zahlText, zeitQuelle, zeitSheet } from '../app.js';

const NW_MARKE = { abgelaufen: ['rot', 'abgelaufen'], 'laeuft-ab': ['warn', 'läuft ab'], gueltig: ['ok', 'gültig'], unbefristet: ['grau', 'ohne Ablauf'] };

function nachweisZeile(n, heute) {
  const st = nachweisStand(n, heute);
  const [farbe, text] = NW_MARKE[st.status];
  return `<button type="button" class="zeile" data-nachweis="${esc(n.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(n.bezeichnung)}</span>
    <span class="zeile-sub">${esc([n.datum ? `vom ${formatDatum(n.datum)}` : '', n.gueltigBis ? `gültig bis ${formatDatum(n.gueltigBis)}` : '', n.notiz].filter(Boolean).join(' · '))}</span></span>
    <span class="marke ${farbe}">${esc(text)}</span></button>`;
}

function nachweisSheet(m, eigen, n) {
  const d = n || {};
  const s = sheet(`<h3>${n ? 'Nachweis' : 'Nachweis eintragen'} – ${esc(m.name)}</h3>
    <form id="nwf">
      <label class="feld"><span>Art</span><select name="art">${Object.entries(QUALI_ARTEN).map(([k, a]) => `<option value="${k}" ${d.art === k ? 'selected' : ''}>${esc(a.titel)}</option>`).join('')}</select></label>
      <label class="feld"><span>Bezeichnung</span><input name="bezeichnung" value="${esc(d.bezeichnung || '')}" placeholder="leer = Art"></label>
      <div class="reihe">
        <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(d.datum || '')}"></label>
        <label class="feld"><span>Gültig bis</span><input name="gueltigBis" type="date" value="${esc(d.gueltigBis || '')}"></label>
      </div>
      <p class="mute klein" id="nw-hinweis"></p>
      <label class="feld"><span>Notiz</span><input name="notiz" value="${esc(d.notiz || '')}" placeholder="z. B. Schulungsträger, Fahrzeugklasse"></label>
      <button class="btn block" type="submit">Speichern</button>
    </form>
    ${n ? '<button type="button" class="btn gefahr block" id="nw-weg" style="margin-top:10px">Nachweis löschen</button>' : ''}
    <p class="mute klein">Scan oder Foto des Nachweises unten in der Akte ablegen.</p>`);
  const form = s.querySelector('#nwf');
  const hinweis = () => {
    const a = QUALI_ARTEN[form.art.value];
    s.querySelector('#nw-hinweis').textContent = a.monate && !form.gueltigBis.value ? `Ohne „Gültig bis“ werden ${a.monate} Monate ab dem Datum angenommen.` : '';
  };
  form.addEventListener('input', hinweis); hinweis();
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const neu = nachweis(formularDaten(form), { alt: n, id: uid() });
      const liste = n ? (m.nachweise || []).map((x) => (x.id === n.id ? neu : x)) : [...(m.nachweise || []), neu];
      await speichereAkte(m, eigen, { nachweise: liste });
      schliesseSheet();
      toast('Gespeichert', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#nw-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`„${n.bezeichnung}“ löschen?`, { ja: 'Löschen' }))) return;
    await speichereAkte(m, eigen, { nachweise: (m.nachweise || []).filter((x) => x.id !== n.id) });
    schliesseSheet();
    route({ scroll: window.scrollY });
  });
}

export async function renderArbeitsschutz() {
  const teile = plattform.pfad().replace(/^#\/?/, '').split('/');
  if (teile[1] === 'u' && teile[2]) return renderUnterweisung(decodeURIComponent(teile[2]));
  const heute = heuteIso();
  const d = await ladeArbeitsschutz();
  const ue = arbeitsschutzUebersicht({ ...d, heute });
  const liste = [...d.unterweisungen].sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  const hinweise = arbeitsschutzAufgaben({ ...d, heute });
  view.innerHTML = `<h1 class="h1">🦺 Arbeitsschutz</h1>
    <p class="mute">Unterweisungen (mindestens einmal im Jahr, DGUV Vorschrift 1) bestätigen die Mitarbeiter mit Unterschrift in ihrer App oder direkt hier. Nachweise mit Ablaufdatum stehen in der Mitarbeiterakte, die Gefährdungsbeurteilung je Baustelle im Projekt.</p>
    ${hinweise.length ? `<div class="karte hinweis-karte">${hinweise.map((h) => `<a class="zeile" href="${esc(h.route)}"><span class="zeile-main"><span class="zeile-titel">${esc(h.titel)}</span><span class="zeile-sub">${esc(h.sub)}</span></span><span class="pfeil">›</span></a>`).join('')}</div>` : ''}
    <div class="topbar" style="margin-top:12px"><h2 class="h2" style="margin:0">Unterweisungen</h2><button type="button" class="btn klein" id="uw-neu">＋ Unterweisung</button></div>
    ${liste.length ? `<div class="karte">${liste.map((u) => {
      const st = unterweisungStand(u, d.quittungen, heute);
      return `<a class="zeile" href="#/arbeitsschutz/u/${encodeURIComponent(u.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(u.titel)}</span>
        <span class="zeile-sub">${esc([formatDatum(u.datum), u.durchgefuehrtVon, st.wiederholen ? `wiederholen ${formatDatum(st.wiederholen)}` : ''].filter(Boolean).join(' · '))}</span></span>
        <span class="marke ${st.komplett ? 'ok' : 'warn'}">${st.bestaetigt}/${st.gesamt}</span></a>`;
    }).join('')}</div>` : '<p class="mute">Noch keine Unterweisung. Vorlagen gibt es z. B. für die fünf Sicherheitsregeln, Leitern, PSA, Elektrowerkzeuge, Erste Hilfe und Firmenfahrzeuge.</p>'}
    <h2 class="h2">Mitarbeiter</h2>
    ${ue.length ? `<div class="karte">${ue.map((x) => {
      const offen = x.nachweise.filter((n) => n.stand.status === 'abgelaufen' || n.stand.status === 'laeuft-ab');
      return `<a class="zeile" href="#/mitarbeiter/${encodeURIComponent(x.m.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(x.m.name)}</span>
        <span class="zeile-sub">${esc([x.letzte ? `letzte Unterweisung ${formatDatum(x.letzte)}` : 'noch keine Unterweisung bestätigt', `${x.nachweise.length} Nachweis${x.nachweise.length === 1 ? '' : 'e'}`, ...offen.map((n) => `${n.bezeichnung} ${NW_MARKE[n.stand.status][1]}`)].join(' · '))}</span></span>
        <span class="marke ${x.ueberfaellig ? 'rot' : x.warnung ? 'warn' : 'ok'}">${x.ueberfaellig ? 'Unterweisung fällig' : x.warnung ? 'prüfen' : 'ok'}</span></a>`;
    }).join('')}</div>` : '<p class="mute">Noch keine Mitarbeiter angelegt.</p>'}
    <p class="mute klein" style="margin-top:14px">Die Vorlagen sind Vorschläge und ersetzen keine Gefährdungsbeurteilung des Betriebs oder Beratung durch Fachkraft für Arbeitssicherheit und Berufsgenossenschaft (keine Rechtsberatung).</p>`;
  view.querySelector('#uw-neu').addEventListener('click', () => unterweisungSheet(null, d.mitarbeiter));
}

function unterweisungSheet(u, mitarbeiter) {
  const d = u || { datum: heuteIso(), intervallMonate: UNTERWEISUNG_INTERVALL, durchgefuehrtVon: meinName(), mitarbeiterIds: mitarbeiter.filter((m) => !m.ausgeschieden).map((m) => m.id) };
  const s = sheet(`<h3>${u ? 'Unterweisung bearbeiten' : 'Neue Unterweisung'}</h3>
    <form id="uwf">
      ${u ? '' : `<label class="feld"><span>Vorlage</span><select id="uw-vorlage"><option value="">– eigene Unterweisung –</option>${UNTERWEISUNG_VORLAGEN.map((v) => `<option value="${v.id}">${esc(v.titel)}</option>`).join('')}</select></label>`}
      <label class="feld"><span>Thema</span><input name="titel" value="${esc(d.titel || '')}" required></label>
      <label class="feld"><span>Inhalt (sehen die Mitarbeiter in ihrer App)</span><textarea name="inhalt" rows="10">${esc(d.inhalt || '')}</textarea></label>
      <div class="reihe">
        <label class="feld"><span>Datum</span><input name="datum" type="date" value="${esc(d.datum || '')}"></label>
        <label class="feld"><span>Wiederholen nach (Monaten)</span><input name="intervallMonate" type="number" min="0" max="60" value="${esc(String(d.intervallMonate ?? UNTERWEISUNG_INTERVALL))}"></label>
      </div>
      <label class="feld"><span>Durchgeführt von</span><input name="durchgefuehrtVon" value="${esc(d.durchgefuehrtVon || '')}"></label>
      <div class="label"><span>Teilnehmer</span></div>
      <div class="chips-wrap">${mitarbeiter.filter((m) => !m.ausgeschieden || (d.mitarbeiterIds || []).includes(m.id)).map((m) => `<label class="chip-check"><input type="checkbox" name="ma" value="${esc(m.id)}" ${(d.mitarbeiterIds || []).includes(m.id) ? 'checked' : ''}><span>${esc(m.name)}</span></label>`).join('') || '<p class="mute">Keine Mitarbeiter angelegt.</p>'}</div>
      ${u ? '<p class="mute klein">Wird Thema oder Inhalt geändert, müssen alle neu bestätigen.</p>' : ''}
      <button class="btn block" type="submit" style="margin-top:12px">Speichern</button>
    </form>`);
  const form = s.querySelector('#uwf');
  s.querySelector('#uw-vorlage')?.addEventListener('change', (e) => {
    const v = UNTERWEISUNG_VORLAGEN.find((x) => x.id === e.target.value);
    if (!v) return;
    form.titel.value = v.titel;
    form.inhalt.value = v.inhalt;
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const e = formularDaten(form);
      const neu = unterweisung({ ...e, mitarbeiterIds: [...form.querySelectorAll('[name="ma"]:checked')].map((x) => x.value) }, { alt: u, id: uid(), heute: heuteIso() });
      await store.put('unterweisungen', neu);
      if (!u && teamZugangMoeglich()) pushMelde('einplanung', { mitarbeiterIds: neu.mitarbeiterIds, titel: '🦺 Neue Unterweisung', text: `${neu.titel} – bitte lesen und bestätigen`, url: '#/' });
      schliesseSheet();
      toast('Gespeichert', 'ok');
      geheZu(`#/arbeitsschutz/u/${encodeURIComponent(neu.id)}`);
      if (u) route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

async function renderUnterweisung(id) {
  const heute = heuteIso();
  const d = await ladeArbeitsschutz();
  const u = d.unterweisungen.find((x) => x.id === id);
  if (!u) { view.innerHTML = `${kopf({ zurueck: '#/arbeitsschutz' })}<div class="leer"><p>Unterweisung nicht gefunden.</p></div>`; return; }
  const st = unterweisungStand(u, d.quittungen, heute);
  const maVon = Object.fromEntries(d.mitarbeiter.map((m) => [m.id, m]));
  view.innerHTML = `${kopf({ zurueck: '#/arbeitsschutz' })}
    <h1 class="h1 h1-detail">🦺 ${esc(u.titel)}</h1>
    <p class="mute" style="margin-top:-6px">${esc([formatDatum(u.datum), u.durchgefuehrtVon ? `durchgeführt von ${u.durchgefuehrtVon}` : '', st.wiederholen ? `wiederholen ${formatDatum(st.wiederholen)}` : '', u.version > 1 ? `Fassung ${u.version}` : ''].filter(Boolean).join(' · '))}</p>
    <h2 class="h2">Bestätigt ${st.bestaetigt}/${st.gesamt}</h2>
    <div class="karte">${st.je.map((x) => {
      const m = maVon[x.mitarbeiterId];
      return `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(m?.name || x.quittung?.name || x.mitarbeiterId)}</span>
        <span class="zeile-sub">${x.quittung ? esc(`${formatDatum(x.quittung.am.slice(0, 10))}${x.quittung.vorOrt ? ' · vor Ort' : ' · in der App'}`) : 'noch offen'}</span></span>
        ${x.quittung?.unterschrift ? `<img class="uw-sig" src="${esc(x.quittung.unterschrift.bild)}" alt="Unterschrift">` : ''}
        ${x.quittung ? '<span class="marke ok">✓</span>' : `<button type="button" class="btn sekundaer klein" data-vorort="${esc(x.mitarbeiterId)}">✍ Vor Ort</button>`}</div>`;
    }).join('')}</div>
    <h2 class="h2">Inhalt</h2>
    <div class="karte" style="padding:12px 14px"><p class="text" style="white-space:pre-wrap;margin:0">${esc(u.inhalt)}</p></div>
    <div class="stack" style="margin-top:14px">
      <button type="button" class="btn sekundaer block" id="uw-druck">🖨 Nachweis drucken / PDF</button>
      <button type="button" class="btn sekundaer block" id="uw-bearbeiten">✎ Bearbeiten</button>
      <button type="button" class="btn sekundaer block" id="uw-kopie">⟳ Wiederholen (neue Unterweisung mit gleichem Inhalt)</button>
      <button type="button" class="btn gefahr block" id="uw-weg">Löschen</button>
    </div>`;
  view.querySelectorAll('[data-vorort]').forEach((b) => b.addEventListener('click', async () => {
    const m = maVon[b.dataset.vorort];
    const sig = await unterschreibenLassen({ titel: u.titel, text: `${m?.name || ''}: Ich habe an der Unterweisung teilgenommen und den Inhalt verstanden.`, name: m?.name || '', ort: betrieb.ort || '' });
    if (!sig) return;
    await store.put('quittungen', quittung({ bezugId: u.id, version: u.version || 1, mitarbeiterId: b.dataset.vorort, uid: nutzer?.uid || '', name: m?.name || sig.name, unterschrift: sig, vorOrt: true }));
    toast('Unterschrift gespeichert', 'ok');
    route({ scroll: window.scrollY });
  }));
  view.querySelector('#uw-bearbeiten').addEventListener('click', () => unterweisungSheet(u, d.mitarbeiter));
  view.querySelector('#uw-kopie').addEventListener('click', () => unterweisungSheet(null, d.mitarbeiter));
  view.querySelector('#uw-kopie').addEventListener('click', () => {
    const f = document.querySelector('#uwf');
    if (!f) return;
    f.titel.value = u.titel; f.inhalt.value = u.inhalt; f.intervallMonate.value = u.intervallMonate;
    f.querySelectorAll('[name="ma"]').forEach((c) => { c.checked = u.mitarbeiterIds.includes(c.value) && !maVon[c.value]?.ausgeschieden; });
  });
  view.querySelector('#uw-weg').addEventListener('click', async () => {
    if (!(await bestaetigen(`Unterweisung „${u.titel}“ mit allen Bestätigungen löschen? Besser als Nachweis aufbewahren.`, { ja: 'Löschen' }))) return;
    await store.remove('unterweisungen', u.id);
    geheZu('#/arbeitsschutz');
  });
  view.querySelector('#uw-druck').addEventListener('click', () => {
    const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Unterweisungsnachweis – ${esc(u.titel)}</title><style>
      @page { size: A4; margin: 16mm; } body { font-family: Arial, sans-serif; font-size: 10.5pt; color: #111; }
      h1 { font-size: 15pt; margin: 0 0 4mm; } .kopf { color: #444; margin-bottom: 6mm; } .inhalt { white-space: pre-wrap; border: 0.3mm solid #bbb; padding: 4mm; margin-bottom: 6mm; }
      table { width: 100%; border-collapse: collapse; } th, td { border: 0.3mm solid #999; padding: 2mm; text-align: left; vertical-align: middle; } td img { height: 12mm; }
      .fuss { margin-top: 8mm; color: #555; font-size: 9pt; }
    </style></head><body>
      <h1>Unterweisungsnachweis</h1>
      <div class="kopf"><b>${esc(betrieb.firmenname || '')}</b><br>Thema: <b>${esc(u.titel)}</b><br>Datum: ${esc(formatDatum(u.datum))}${u.durchgefuehrtVon ? ` · Durchgeführt von: ${esc(u.durchgefuehrtVon)}` : ''}${u.version > 1 ? ` · Fassung ${u.version}` : ''}</div>
      <div class="inhalt">${esc(u.inhalt)}</div>
      <table><thead><tr><th>Name</th><th>Bestätigt am</th><th>Unterschrift</th></tr></thead><tbody>
      ${st.je.map((x) => `<tr><td>${esc(maVon[x.mitarbeiterId]?.name || x.quittung?.name || '')}</td><td>${x.quittung ? esc(new Date(x.quittung.am).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })) : ''}</td><td>${x.quittung?.unterschrift ? `<img src="${esc(x.quittung.unterschrift.bild)}" alt="">` : x.quittung ? 'in der App bestätigt' : ''}</td></tr>`).join('')}
      </tbody></table>
      <p class="fuss">Erstellt mit Crafturio am ${esc(formatDatum(heute))}. Aufbewahren als Nachweis der Unterweisung.</p>
      <script>setTimeout(() => print(), 400);<\/script></body></html>`;
    oeffneDatei(URL.createObjectURL(new Blob([html], { type: 'text/html' })));
  });
}

const TEAM_REITER = [['planen', '📅 Einplanen'], ['zeiten', '⏱ Zeiten'], ['lohn', '💶 Lohn'], ['wartungen', '🔧 Wartungen']];

export async function renderTeam() {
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

export async function renderMitarbeiter() {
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
    ${tafel.eigen ? '<p class="mute">Tippe auf einen Mitarbeiter für die Akte: Vertrag, persönliche Daten, Urlaub, Krankheit, Stunden je Monat und Dokumente. Jeder Mitarbeiter bekommt eine Zeile auf der Plantafel.</p>' : '<p class="hinweis-band">Crafturio ist mit Werkora verbunden: Name, Farbe und Login kommen aus Werkora. Vertrag, Personaldaten, Urlaub und Dokumente pflegst du hier in der Akte.</p>'}
    <div id="urlaub-antraege"></div>
    ${alle.length ? `<div class="karte">${alle.map(zeile).join('')}</div>` : '<div class="leer"><div class="leer-icon">🧑‍🔧</div><p>Noch keine Mitarbeiter.</p></div>'}
    ${alle.length ? '<div class="reihe" style="margin-top:14px"><a class="btn sekundaer" href="#/auslagen" id="ma-auslagen">🧾 Auslagen</a><a class="btn sekundaer" href="#/notdienst" id="ma-notdienst">🚨 Bereitschaft</a><a class="btn sekundaer" href="#/psa" id="ma-psa">🦺 PSA</a><a class="btn sekundaer" href="#/einarbeitung" id="ma-einarbeitung">🧭 Einarbeitung</a><a class="btn sekundaer" href="#/ideen" id="ma-ideen">💡 Ideen</a><a class="btn sekundaer" href="#/gespraeche" id="ma-gespraeche">🗣 Gespräche</a><a class="btn sekundaer" href="#/weiterbildung" id="ma-weiterbildung">🎓 Weiterbildung</a></div>' : ''}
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

const uebertragJahr = () => { const h = heuteIso(); return Number(h.slice(0, 4)) - (h.slice(5, 7) <= '06' ? 1 : 0); };

const tageText = (n) => `${String(Math.round(n * 10) / 10).replace('.', ',')} ${Math.abs(n) === 1 ? 'Tag' : 'Tage'}`;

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

let urlaubAbgleichGelaufen = false;

async function urlaubAbgleich() {
  if (urlaubAbgleichGelaufen || mitarbeiterModus) return;
  urlaubAbgleichGelaufen = true;
  try {
    const [ma, staende, inventar, kunden] = await Promise.all([store.list('mitarbeiter'), store.list('urlaubskonten').catch(() => []), store.list('inventar').catch(() => []), store.list('kunden').catch(() => [])]);
    const nachId = new Map(staende.map((x) => [x.id, x]));
    for (const m of ma) await spiegleUrlaub(m, nachId.get(m.id) || null, inventar, kunden);
    for (const x of staende) if (!ma.some((m) => m.id === x.id)) await store.remove('urlaubskonten', x.id).catch(() => {});
  } catch (err) { urlaubAbgleichGelaufen = false; console.warn('Urlaubsabgleich:', err?.message || err); }
}

async function zeigeUrlaubAntraege(box, { mitarbeiterId = '', verlauf = false } = {}) {
  if (!box) return;
  const alle = (await store.list('urlaubsantraege').catch(() => [])).filter((a) => !a._geloescht && (!mitarbeiterId || a.mitarbeiterId === mitarbeiterId));
  const offen = alle.filter((a) => a.status === 'offen').sort((a, b) => a.von.localeCompare(b.von));
  const fertig = verlauf ? alle.filter((a) => a.status !== 'offen').sort((a, b) => b.von.localeCompare(a.von)).slice(0, 5) : [];
  if (!box.isConnected) return;
  const marke = { genehmigt: 'ok', abgelehnt: 'rot', zurueckgezogen: 'grau' };
  const krank = offen.filter(istKrankmeldung);
  const urlaubOffen = offen.filter((a) => !istKrankmeldung(a));
  const zeile = (a) => {
    const k = istKrankmeldung(a);
    return `<button type="button" class="zeile ${k && a.status === 'offen' ? 'krank-offen' : ''}" data-antrag="${esc(a.id)}" ${a.status === 'offen' ? '' : 'disabled'}>
      <span class="zeile-main"><span class="zeile-titel">${k ? '🤒 ' : ''}${mitarbeiterId ? '' : `${esc(a.name || 'Mitarbeiter')}: `}${k ? 'krank ' : ''}${esc(antragZeitraum(a))}</span>
      <span class="zeile-sub">${esc((k ? [krankHinweis(a), a.antwort ? `Antwort: ${a.antwort}` : ''] : [`${tageZahl(a.tage)} ${a.tage === 1 ? 'Arbeitstag' : 'Arbeitstage'}`, a.notiz, a.antwort ? `Antwort: ${a.antwort}` : '']).filter(Boolean).join(' · '))}</span></span>
      ${a.status === 'offen' ? `<span class="btn klein">${k ? 'Ansehen' : 'Entscheiden'}</span>` : `<span class="marke ${marke[a.status] || 'grau'}">${esc(k && a.status === 'genehmigt' ? 'Zur Kenntnis genommen' : ANTRAG_STATUS[a.status] || a.status)}</span>`}</button>`;
  };
  box.innerHTML = `${krank.length ? `<h2 class="h2">🤒 Krankmeldungen <small>${krank.length} neu</small></h2><div class="karte">${krank.map(zeile).join('')}</div>` : ''}
    ${urlaubOffen.length || fertig.length ? `<h2 class="h2">🌴 Urlaubsanträge ${urlaubOffen.length ? `<small>${urlaubOffen.length} offen</small>` : ''}</h2>
    <div class="karte">${[...urlaubOffen, ...fertig].map(zeile).join('')}</div>` : ''}`;
  box.querySelectorAll('[data-antrag]').forEach((b) => b.addEventListener('click', () => antragSheet(alle.find((a) => a.id === b.dataset.antrag))));
}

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
  if (darf('personal') && !personalGesehen.has(id)) { personalGesehen.add(id); protokoll.schreibe('personalakte', { ziel: m.name || id, name: meinName() }); }
  const heute = heuteIso();
  const jahr = Number(heute.slice(0, 4));
  const [zeiten, freigaben, akte] = await Promise.all([zeitQuelle.liste().catch(() => []), store.list('freigaben').catch(() => []), store.list('akte')]);
  const monate = Array.from({ length: 6 }, (_, i) => { const d = new Date(Date.UTC(jahr, Number(heute.slice(5, 7)) - 1 - i, 1)); return d.toISOString().slice(0, 7); });
  const land = betrieb.bundesland || 'NW';
  const stunden = monate.filter((mo, i) => i === 0 || !m.eintrittsdatum || `${mo}-31` >= m.eintrittsdatum).map((mo) => monatsStunden(m, zeiten, { monat: mo, heute, land }));
  const jetzt = stunden[0];
  const buchungen = [...(m.zeitBuchungen || [])].sort((a, b) => b.datum.localeCompare(a.datum));
  const konto = zeitkonto(freigaben, m.id, { buchungen });
  const urlaub = urlaubskonto(m, jahr, { heute, land });
  const arbzg = zeitQuelle.eigen ? arbzgPruefung(zeiten.filter((z) => z.mitarbeiterId === m.id), { von: plusTageIso(heute, -56), bis: heute, land }) : [];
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
      <div class="kachel"><b class="${konto.saldo < 0 ? 'rot' : ''}">${esc(stundenText(konto.saldo, { vorzeichen: true }))}</b><span class="kachel-sub">Zeitkonto (${konto.wochen} freigegebene Wochen${konto.gebucht ? `, Buchungen ${esc(stundenText(konto.gebucht, { vorzeichen: true }))}` : ''})</span></div>
      <div class="kachel"><b class="${urlaub.rest < 0 ? 'rot' : ''}">${esc(tageText(urlaub.rest))}</b><span class="kachel-sub">Resturlaub ${jahr} (von ${esc(tageText(urlaub.anspruch + urlaub.uebertrag))}${urlaub.uebertrag ? `, davon ${esc(tageText(urlaub.uebertrag))} aus ${jahr - 1}` : ''})</span></div>
    </div>

    <h2 class="h2">Stunden je Monat</h2>
    <div class="karte tabelle-karte"><table class="ma-stunden">
      <thead><tr><th>Monat</th><th>Ist</th><th>Soll</th><th>Saldo</th><th>Abwesend</th></tr></thead>
      <tbody>${stunden.map((s) => `<tr><td>${esc(monatName(s.monat))}</td><td>${esc(stundenText(s.ist))}</td><td>${s.mitSoll ? esc(stundenText(s.soll)) : '–'}</td><td class="${s.mitSoll && s.saldo < 0 ? 'rot' : ''}">${s.mitSoll ? esc(stundenText(s.saldo, { vorzeichen: true })) : '–'}</td><td>${esc([...Object.entries(s.abwesenheit).map(([k, n]) => `${art(ABWESENHEITEN, k)} ${String(n).replace('.', ',')}`), s.feiertage ? `Feiertag ${s.feiertage}` : ''].filter(Boolean).join(', ') || '–')}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="mute klein">Soll bis heute aus Wochenstunden und Arbeitstagen; Urlaub und Krankheit zählen als erfüllt, Feiertage (${esc(BUNDESLAENDER.find(([k]) => k === land)?.[1] || land)}) sind abgezogen. Ist aus der Zeiterfassung${tafel.eigen ? '' : ' (Werkora)'}. <a href="#/team/zeiten">Zeiten ansehen</a></p>

    <h2 class="h2">⏱ Zeitkonto</h2>
    <p class="mute klein" style="margin-top:-6px">Saldo = Ist − Soll aller freigegebenen Wochen plus Buchungen. Hier trägst du den Stand beim Start, ausgezahlte Überstunden oder Korrekturen ein.</p>
    ${buchungen.length ? `<div class="karte">${buchungen.slice(0, 20).map((b) => `<button type="button" class="zeile" data-zbuch="${esc(b.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(KONTO_ARTEN[b.art] || b.art)}</span><span class="zeile-sub">${esc(formatDatum(b.datum))}${b.notiz ? ` · ${esc(b.notiz)}` : ''}</span></span><b class="${b.minuten < 0 ? 'rot' : ''}">${esc(stundenText(b.minuten, { vorzeichen: true }))}</b></button>`).join('')}</div>` : ''}
    <button type="button" class="btn sekundaer block" id="zbuch-neu" style="margin-top:10px">＋ Buchung (Anfangssaldo, Auszahlung, Korrektur)</button>
    ${zeitQuelle.eigen ? `<h3 class="h3" style="margin-top:16px">Arbeitszeitgesetz · letzte 8 Wochen</h3>
    ${arbzg.length ? `<ul class="arbzg-liste">${arbzg.map((x) => `<li class="${x.schwere}">${x.schwere === 'verstoss' ? '⚠' : 'ℹ'} ${esc(x.text)}</li>`).join('')}</ul>` : '<p class="mute klein">✓ Keine Auffälligkeiten: höchstens 10 Std. am Tag, Pausen und 11 Std. Ruhezeit eingehalten.</p>'}
    <p class="mute klein">Geprüft werden die erfassten Zeiten (§§ 3, 4, 5, 9 ArbZG). Ausnahmen z. B. aus Tarifvertrag oder Notdienst kennt die App nicht – keine Rechtsberatung.</p>` : ''}

    <div id="urlaub-antraege"></div>
    <h2 class="h2">Urlaub & Abwesenheit <small>${abw.length || ''}</small></h2>
    <p class="mute klein" style="margin-top:-6px">${jahr}: Anspruch ${esc(tageText(urlaub.anspruch))}, Übertrag aus ${jahr - 1} ${esc(tageText(urlaub.uebertrag))} <button type="button" class="link-knopf" id="ueb-einzeln">ändern</button>, genommen ${esc(tageText(urlaub.genommen))}, geplant ${esc(tageText(urlaub.geplant))}, Rest ${esc(tageText(urlaub.rest))}</p>
    ${abw.length ? `<div class="karte">${abw.slice(0, 30).map((a) => `<button type="button" class="zeile" data-abw="${esc(a.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(art(ABWESENHEITEN, a.art) || ABW_SONDER[a.art] || a.art)}${a.halb ? ' (halber Tag)' : ''}</span><span class="zeile-sub">${esc(a.von === a.bis ? formatDatum(a.von) : `${formatDatum(a.von)} – ${formatDatum(a.bis)}`)}${a.notiz ? ` · ${esc(a.notiz)}` : ''}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : ''}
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

    ${berichtsheftAbschnitt(m, heute)}

    ${einarbeitungAbschnitt(m)}

    ${psaAbschnitt(m, heute)}

    ${ideenAbschnitt(m)}

    ${gespraecheAbschnitt(m)}

    <h2 class="h2">🦺 Nachweise & Schulungen</h2>
    ${(m.nachweise || []).length ? `<div class="karte">${[...m.nachweise].sort((a, b) => String(a.gueltigBis || '9999').localeCompare(String(b.gueltigBis || '9999'))).map((n) => nachweisZeile(n, heute)).join('')}</div>` : '<p class="mute klein">Noch keine Nachweise – z. B. Ersthelfer, Bestellung zur Elektrofachkraft, Hubarbeitsbühne, Führerscheinkontrolle. Bei Ablauf erinnert die Startseite.</p>'}
    <button type="button" class="btn sekundaer block" id="nw-neu" style="margin-top:10px">＋ Nachweis eintragen</button>

    ${m.notizen ? `<h2 class="h2">Notizen</h2><p class="text">${esc(m.notizen)}</p>` : ''}
    ${akteAbschnitt(eintraege, { leer: 'Noch nichts abgelegt – z. B. Arbeitsvertrag, Zeugnisse, Führerschein- oder Schulungsnachweise, Krankmeldungen.' })}`;

  view.querySelector('#ma-bearbeiten')?.addEventListener('click', () => mitarbeiterSheet(eigen || m, alle));
  view.querySelectorAll('[data-akte-teil]').forEach((b) => b.addEventListener('click', () => akteSheet(m, eigen, b.dataset.akteTeil)));
  view.querySelector('#abw-neu').addEventListener('click', () => abwesenheitSheet(m, eigen, null));
  view.querySelector('#nw-neu').addEventListener('click', () => nachweisSheet(m, eigen, null));
  view.querySelector('#azubi-daten').addEventListener('click', () => azubiSheet(m, eigen));
  view.querySelector('#psa-ausgabe').addEventListener('click', () => psaAusgabeSheet(m, eigen));
  view.querySelector('#psa-groessen').addEventListener('click', () => groessenSheet(m, eigen));
  view.querySelector('#ea-start')?.addEventListener('click', () => einarbeitungStartSheet(m, eigen));
  view.querySelector('#gs-neu')?.addEventListener('click', () => gespraechPlanSheet(m, eigen));
  view.querySelectorAll('[data-gs]').forEach((b) => b.addEventListener('click', () => { const g = (m.gespraeche || []).find((x) => x.id === b.dataset.gs); if (g) gespraechSheet(m, eigen, g); }));
  view.querySelectorAll('[data-ea]').forEach((c) => c.addEventListener('change', async () => {
    try {
      const basis = eigen || m;
      await speichereAkte(m, eigen, { einarbeitung: punktSetzen(basis.einarbeitung, c.dataset.ea, c.checked, { heute: heuteIso(), wer: meinName() }) });
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  }));
  view.querySelectorAll('[data-bericht]').forEach((b) => b.addEventListener('click', () => berichtSheet(m, eigen, b.dataset.bericht)));
  view.querySelectorAll('[data-bericht-pdf]').forEach((b) => b.addEventListener('click', () => berichtsheftPdfSheet(m, Number(b.dataset.berichtPdf))));
  view.querySelector('#zbuch-neu').addEventListener('click', () => zeitBuchungSheet(m, eigen, null));
  view.querySelectorAll('[data-zbuch]').forEach((b) => b.addEventListener('click', () => zeitBuchungSheet(m, eigen, buchungen.find((x) => x.id === b.dataset.zbuch))));
  view.querySelectorAll('[data-nachweis]').forEach((b) => b.addEventListener('click', () => nachweisSheet(m, eigen, (m.nachweise || []).find((n) => n.id === b.dataset.nachweis))));
  view.querySelector('#ueb-einzeln').addEventListener('click', () => uebertragEinzeln(m, eigen, jahr));
  zeigeUrlaubAntraege(view.querySelector('#urlaub-antraege'), { mitarbeiterId: m.id, verlauf: true }).catch(() => {});
  view.querySelectorAll('[data-abw]').forEach((b) => b.addEventListener('click', () => abwesenheitSheet(m, eigen, (m.abwesenheiten || []).find((a) => a.id === b.dataset.abw))));
  bindeAkte(eintraege, { mitarbeiterId: m.id });
}

function berichtsheftAbschnitt(m, heute) {
  const azubi = istAzubi(m);
  const berichte = [...(m.berichtsheft || [])].sort((a, b) => b.woche.localeCompare(a.woche));
  const jahre = [...new Set(berichte.map((x) => ausbildungsjahr(m.azubi?.beginn, x.woche)).filter((j) => j > 0))].sort();
  const marke = { eingereicht: 'warn', abgezeichnet: 'ok', zurueck: 'grau' };
  return `<h2 class="h2">📒 Ausbildung & Berichtsheft${berichte.some((x) => x.status === 'eingereicht') ? ` <span class="marke warn">${berichte.filter((x) => x.status === 'eingereicht').length} abzeichnen</span>` : ''}</h2>
    ${azubi ? `<p class="mute klein" style="margin-top:-6px">${esc([m.azubi.beruf, `Beginn ${formatDatum(m.azubi.beginn)}`, `${ausbildungsjahr(m.azubi.beginn, heute) || 1}. Ausbildungsjahr`, m.azubi.ausbilder ? `Ausbilder: ${m.azubi.ausbilder}` : ''].filter(Boolean).join(' · '))}</p>
      ${berichte.length ? `<div class="karte">${berichte.slice(0, 12).map((x) => `<button type="button" class="zeile" data-bericht="${esc(x.woche)}"><span class="zeile-main"><span class="zeile-titel">${esc(wocheText(x.woche))}</span>
        <span class="zeile-sub">${esc([x.stunden !== '' && x.stunden != null ? `${String(x.stunden).replace('.', ',')} h` : '', x.status === 'abgezeichnet' ? `abgezeichnet ${formatDatum(x.abgezeichnetAm)}` : x.grund].filter(Boolean).join(' · '))}</span></span>
        <span class="marke ${marke[x.status] || ''}">${esc(BERICHT_STATUS[x.status] || x.status)}</span></button>`).join('')}</div>
        <div class="chip-reihe" style="margin-top:8px">${jahre.map((j) => `<button type="button" class="chip" data-bericht-pdf="${j}">📄 PDF ${j}. Ausbildungsjahr</button>`).join('')}</div>`
        : '<p class="mute klein">Noch kein Wochenbericht. Der Azubi füllt ihn in der Mitarbeiter-App aus – vorausgefüllt aus seinen Zeiten – und reicht ihn ein.</p>'}`
      : '<p class="mute klein" style="margin-top:-6px">Für Azubis: Ausbildungsbeginn eintragen, dann führt der Azubi sein Berichtsheft in der Mitarbeiter-App und du zeichnest hier ab.</p>'}
    <button type="button" class="btn sekundaer block" id="azubi-daten" style="margin-top:8px">✎ ${azubi ? 'Ausbildungsdaten' : 'Als Azubi einrichten'}</button>
    <p class="mute klein">${esc(BERICHT_HINWEIS)}</p>`;
}

function azubiSheet(m, eigen) {
  const a = m.azubi || {};
  const s = sheet(`<h3>📒 Ausbildung · ${esc(m.name)}</h3>
    <form id="azf">
      <label class="check"><input type="checkbox" name="aktiv" ${a.aktiv || !m.azubi ? 'checked' : ''}> In Ausbildung (Berichtsheft in der Mitarbeiter-App)</label>
      <div class="reihe"><label class="feld"><span>Ausbildungsbeginn</span><input type="date" name="beginn" value="${esc(a.beginn || '')}" required></label>
      <label class="feld"><span>Beruf</span><input name="beruf" maxlength="80" value="${esc(a.beruf || '')}" placeholder="Elektroniker/in Energie- und Gebäudetechnik"></label></div>
      <label class="feld"><span>Ausbilder/in</span><input name="ausbilder" maxlength="80" value="${esc(a.ausbilder || betrieb.inhaber || '')}"></label>
      <div class="feld"><span>Berufsschultage (zählen als Arbeitszeit)</span><div class="reihe" id="az-schultage" style="flex-wrap:wrap">${['Mo', 'Di', 'Mi', 'Do', 'Fr'].map((t, i) => `<label class="check"><input type="checkbox" name="st_${i + 1}" ${(a.schultage || []).includes(i + 1) ? 'checked' : ''}> ${t}</label>`).join('')}</div></div>
      <label class="feld"><span>Langer Schultag (mehr als 5 Unterrichtsstunden, unter 18: keine Arbeit danach)</span><select name="langerSchultag"><option value="">keiner</option>${['Mo', 'Di', 'Mi', 'Do', 'Fr'].map((t, i) => `<option value="${i + 1}" ${Number(a.langerSchultag) === i + 1 ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <button class="btn block" type="submit">Speichern</button>
    </form>`);
  s.querySelector('#azf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(e.target);
    try {
      const schultage = [1, 2, 3, 4, 5].filter((i) => d[`st_${i}`]);
      const lang = Number(d.langerSchultag) || 0;
      await speichereAkte(m, eigen, { azubi: { ...(m.azubi || {}), aktiv: !!d.aktiv, beginn: d.beginn, beruf: String(d.beruf || '').trim().slice(0, 80), ausbilder: String(d.ausbilder || '').trim().slice(0, 80), schultage: lang && !schultage.includes(lang) ? [...schultage, lang].sort() : schultage, langerSchultag: lang } });
      schliesseSheet();
      toast('Gespeichert', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function berichtSheet(m, eigen, woche) {
  const x = (m.berichtsheft || []).find((b) => b.woche === woche);
  if (!x) return;
  const absatz = (t, w) => (w ? `<p class="label" style="margin:12px 0 4px"><span>${esc(t)}</span></p><p class="text" style="white-space:pre-line;margin:0">${esc(w)}</p>` : '');
  const s = sheet(`<h3>📒 ${esc(wocheText(x.woche))}</h3>
    <p class="mute klein" style="margin-top:-6px">${esc(m.name)} · ${esc(BERICHT_STATUS[x.status] || x.status)}${x.ausbilder ? ` · ${esc(x.ausbilder)}, ${esc(formatDatum(x.abgezeichnetAm))}` : ''}</p>
    ${absatz('Betriebliche Tätigkeiten', x.betrieb)}${absatz('Unterweisungen, betrieblicher Unterricht', x.unterweisung)}${absatz('Berufsschule', x.schule)}
    ${x.stunden !== '' && x.stunden != null ? `<p class="mute klein">Stunden: ${esc(String(x.stunden).replace('.', ','))}</p>` : ''}
    ${x.status !== 'abgezeichnet' ? `<div class="reihe" style="margin-top:14px"><button type="button" class="btn" id="br-ok">✍ Abzeichnen</button><button type="button" class="btn sekundaer" id="br-zurueck">↩ Zurück an Azubi</button></div>` : ''}`);
  const speichere = async (neu, text, push) => {
    await speichereAkte(m, eigen, { berichtsheft: neu.berichtsheft });
    if (teamZugangMoeglich()) pushMelde('einplanung', { titel: push, text: wocheText(woche), url: '#/berichtsheft', mitarbeiterIds: [m.id] });
    schliesseSheet();
    toast(text, 'ok');
    route({ scroll: window.scrollY });
  };
  s.querySelector('#br-ok')?.addEventListener('click', async () => {
    try { await speichere(berichtAbzeichnen(m, woche, { name: m.azubi?.ausbilder || meinName(), datum: heuteIso() }), 'Abgezeichnet', '📒 Berichtsheft abgezeichnet'); } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#br-zurueck')?.addEventListener('click', async () => {
    const grund = prompt('Was fehlt oder soll ergänzt werden?');
    if (grund === null) return;
    try { await speichere(berichtZurueck(m, woche, grund), 'Zurück an den Azubi', '📒 Berichtsheft: bitte ergänzen'); } catch (err) { toast(err.message, 'fehler'); }
  });
}

async function berichtsheftPdfSheet(m, jahr) {
  const berichte = berichteImJahr(m, jahr);
  pdfSheet({
    titel: `Berichtsheft ${jahr}. Ausbildungsjahr`, kunde: null,
    erzeuge: async () => (await import('../pdf.js')).berichtsheftPdf({ betrieb, mitarbeiter: m, jahr, berichte }),
  });
}

function zeitBuchungSheet(m, eigen, alt) {
  const b = alt || { art: 'start', datum: heuteIso() };
  const s = sheet(`<h3>${alt ? 'Buchung bearbeiten' : 'Buchung im Zeitkonto'} · ${esc(m.name)}</h3>
    <form id="zbf">
      <label class="feld"><span>Art</span><select name="art">${Object.entries(KONTO_ARTEN).map(([k, l]) => `<option value="${k}" ${b.art === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <div class="reihe">
        <label class="feld"><span>Datum</span><input type="date" name="datum" value="${esc(b.datum)}" required></label>
        <label class="feld"><span>Stunden</span><input name="stunden" inputmode="text" value="${alt ? esc(String(Math.round((alt.art === 'auszahlung' ? -alt.minuten : alt.minuten) / 6) / 10).replace('.', ',')) : ''}" placeholder="z. B. 12,5 oder -3:30" required></label>
      </div>
      <p class="mute klein">Plus = Guthaben, Minus = Minusstunden. Ausgezahlte Überstunden werden immer abgezogen und erscheinen im Lohnexport.</p>
      <label class="feld"><span>Notiz</span><input name="notiz" value="${esc(b.notiz || '')}" placeholder="z. B. Übertrag aus 2025, Auszahlung mit Dezemberlohn"></label>
      <button class="btn block" type="submit">Speichern</button>
      ${alt ? '<button class="btn sekundaer block gefahr" type="button" id="zb-weg" style="margin-top:8px">Buchung löschen</button>' : ''}
    </form>`);
  const liste = m.zeitBuchungen || [];
  const sichern = async (neu) => {
    await speichereAkte(m, eigen, { zeitBuchungen: neu, aktualisiertAm: new Date().toISOString() });
    schliesseSheet();
    route({ scroll: window.scrollY });
  };
  s.querySelector('#zbf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const n = kontoBuchung({ ...formularDaten(e.target), id: alt?.id, erstelltAm: alt?.erstelltAm }, { id: uid() });
      await sichern([...liste.filter((x) => x.id !== n.id), n].sort((x, y) => x.datum.localeCompare(y.datum)).slice(-300));
      toast('Gebucht', 'ok');
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#zb-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Diese Buchung löschen?'))) return;
    await sichern(liste.filter((x) => x.id !== alt.id));
  });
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
        <span class="marke ${a.quelle === 'ki' ? '' : 'grau'}">${a.quelle === 'ki' ? 'Crafturio' : 'Werkora'}</span>
      </button>`).join('')}</div>` : '<div class="leer"><div class="leer-icon">✅</div><p>Alle angenommenen Aufträge haben einen Termin.</p></div>'}`;
  el.querySelectorAll('[data-planen]').forEach((b) => b.addEventListener('click', () => einplanenDialog(liste[Number(b.dataset.planen)], { ma, auslastung, kk })));
}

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
  const wzOffen = zeitQuelle.eigen ? mitarbeiter.filter((m) => !m.nurAkte).map((m) => ({ m, wochen: unbestaetigtImMonat({ ...m, wochenzettel: akteVon[m.id]?.wochenzettel || m.wochenzettel }, eintraege, monat) })).filter((x) => x.wochen.length) : [];
  const h = (min) => (min === null ? '–' : stundenText(min));
  const zeile = (titel, wert, extra = '') => (wert ? `<div class="lohn-zeile"><span>${titel}</span><b>${wert}</b>${extra}</div>` : '');
  el.innerHTML = `
    <div class="woche-nav">
      <a class="rund" href="#/team/lohn/${verschiebe(-1)}" aria-label="Voriger Monat">‹</a>
      <div><strong>${esc(monatName)}</strong><span class="mute">Stunden für die Lohnabrechnung</span></div>
      <a class="rund" href="#/team/lohn/${verschiebe(1)}" aria-label="Nächster Monat">›</a>
    </div>
    ${lm.bis >= heute ? '<p class="hinweis-band">Der Monat läuft noch – die Werte sind vorläufig.</p>' : ''}
    <div id="lohn-dw"></div>
    ${wzOffen.length ? `<p class="hinweis-band" id="lohn-wz">✍️ Wochenzettel nicht bestätigt: ${wzOffen.map((x) => `${esc(x.m.name)} (${x.wochen.map((w) => `KW ${w.kw}${w.status === 'geaendert' ? ' geändert' : ''}`).join(', ')})`).join('; ')}. <a href="#/wochenzettel">Zu den Wochenzetteln</a></p>` : ''}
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
        ${zeile('Überstunden ausgezahlt', z.minuten.ausgezahlt && h(z.minuten.ausgezahlt), '<small class="mute">aus dem Zeitkonto</small>')}
        ${[['urlaub', 'Urlaub'], ['krank', 'Krank'], ['feiertagFrei', 'Feiertag (frei)'], ['sonder', 'Sonderurlaub'], ['schule', 'Berufsschule'], ['unbezahlt', 'Unbezahlt frei']].map(([k, t]) => zeile(t, z.tage[k] && `${formatMenge(z.tage[k])} ${z.tage[k] === 1 ? 'Tag' : 'Tage'}${z.minuten[k] ? ` · ${h(z.minuten[k])}` : ''}`)).join('')}
      </div>`).join('') : '<div class="leer"><p>Keine Mitarbeiter und keine Zeiten in diesem Monat.</p></div>'}
    ${lm.feiertage.length ? `<p class="mute klein">Feiertage (${esc(BUNDESLAENDER.find(([k]) => k === land)?.[1] || land)}): ${lm.feiertage.map(([d, n]) => `${esc(formatDatum(d))} ${esc(n)}`).join(', ')}.</p>` : ''}
    <p class="mute klein">Soll = Wochenstunden aus der Mitarbeiterakte auf die Arbeitstage verteilt, ohne Feiertage. Urlaub, Krank usw. kommen aus der Akte (Abwesenheiten)${zeitQuelle.eigen ? ' oder' : ' bzw.'} aus Zeiten mit der Tätigkeit „Urlaub“, „Krank“, „Feiertag“, „Schule“. Zuschlagsstunden nach § 3b EStG: Nacht 20–6 Uhr (davon 0–4 Uhr), Sonntag, Feiertag sowie 24.12./31.12. ab 14 Uhr; die Pause wird anteilig abgezogen. Prozentsätze und Abrechnung macht das Lohnbüro.</p>`;
  // Runde 23: geldwerter Vorteil Dienstwagen gehört in dieselbe Lohnabrechnung
  try {
    const [inv23, fahrten23] = await Promise.all([store.list('inventar').catch(() => []), store.list('fahrten').catch(() => [])]);
    const dw = dwUebersicht(inv23, mitarbeiter, { monat, fahrten: fahrten23 });
    const box = el.querySelector('#lohn-dw');
    if (dw.length && box) {
      box.innerHTML = `<p class="hinweis-band" id="lohn-dw-band">🚘 Geldwerter Vorteil Dienstwagen: ${dw.map((x) => `${esc(x.m.name)} ${esc(formatEuro(x.wert.summe))}`).join(', ')} · <button type="button" class="chip" id="lohn-dw-csv">⬇ CSV</button> <a href="#/dienstwagen" class="klein">Details</a></p>`;
      box.querySelector('#lohn-dw-csv').addEventListener('click', () => plattform.speichere(new Blob([dwCsv(dw, monat)], { type: 'text/csv;charset=utf-8' }), `Dienstwagen-${monat}.csv`));
    }
  } catch (err) { console.warn('Dienstwagen:', err.message); }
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
        const { blob } = await (await import('../pdf.js')).stundenzettelPdf({ sz, betrieb });
        await plattform.speichere(blob, `Stundenzettel_${monat}.pdf`);
      }
    } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); } finally { b.disabled = false; }
  }));
}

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

async function teamWartungen(el) {
  const [wp, rechnungen, termine, zeiten, wk, kiP] = await Promise.all([
    werkora.liste('projekte'), werkora.listeOderLeer('rechnungen'), werkora.liste('termine'), werkora.liste('zeiterfassung'), werkora.kunden(), store.list('projekte'),
  ]);
  const liste = wartungenZuBerechnen({ werkoraProjekte: wp, rechnungen, termine, zeiten, werkoraKunden: wk, kiProjekte: kiP });
  el.innerHTML = `
    <p class="mute">Wartungen und Prüfungen aus Werkora, die erledigt, aber noch nicht abgerechnet sind. „Abrechnen“ legt ein Projekt mit Kunde und Positionen an – Arbeitszeit aus der Werkora-Zeiterfassung, zum Stundensatz aus deinen Firmendaten.${werkoraTeam() ? '' : ' Neue wiederkehrende Wartungen legst du in Crafturio unter <a href="#/vertraege">Menü › Verträge</a> an.'}</p>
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

let kapWochen = 8;

export async function renderKapazitaet() {
  // Lazy Loading (Runde 36)
  const { kapazitaetWochen, auftragsBestand, reichweite } = await import('../kapazitaet.js');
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

let pdZeitraum = 'monat';

function pdVonBis(art, heute) {
  if (art === 'woche') return vorwoche(plusTageIso(wochenStart(heute), 7));
  if (art === 'vorwoche') return vorwoche(heute);
  if (art === 'jahr') return { von: `${heute.slice(0, 4)}-01-01`, bis: heute };
  if (art === 'vormonat') {
    const [j, m] = heute.split('-').map(Number);
    const von = m === 1 ? `${j - 1}-12-01` : `${j}-${String(m - 1).padStart(2, '0')}-01`;
    return { von, bis: plusTageIso(`${heute.slice(0, 7)}-01`, -1) };
  }
  return { von: `${heute.slice(0, 7)}-01`, bis: heute };
}

export async function renderProduktiv() {
  const [zeiten, ma] = await Promise.all([werkoraTeam() ? Promise.resolve([]) : zeitQuelle.liste().catch(() => []), tafel.mitarbeiter().catch(() => [])]);
  const { von, bis } = pdVonBis(pdZeitraum, heuteIso());
  const a = produktivAuswertung({ zeiten, mitarbeiter: ma, von, bis, zielProduktiv: zielAusBetrieb(betrieb) });
  const b = a.betrieb;
  const h = (min) => `${esc(formatMenge(stundenAus(min)))} Std.`;
  const anteil = (min, ges) => (ges > 0 ? Math.round((min / ges) * 100) : 0);
  const balken = (x) => `<div class="pd-balken" aria-hidden="true">${ZEIT_ARTEN.map(([k]) => (x[k] ? `<span class="pd-${k}" style="width:${anteil(x[k], x.gesamt)}%"></span>` : '')).join('')}<i style="left:${a.ziel}%"></i></div>`;
  const zeitraeume = [['woche', 'Diese Woche'], ['vorwoche', 'Letzte Woche'], ['monat', 'Dieser Monat'], ['vormonat', 'Letzter Monat'], ['jahr', 'Dieses Jahr']];
  const ohne = zeiten.filter((z) => !z._geloescht && z.datum >= von && z.datum <= bis && zeitArt(z) === 'sonstiges').length;
  const hinweis = b.quote === null ? '' : b.abweichung >= 0
    ? `✓ ${b.quote} % auf Aufträgen – im Rahmen deines Stundensatz-Rechners (${a.ziel} %).`
    : `${b.quote} % auf Aufträgen – ${-b.abweichung} Punkte unter deinem Ansatz von ${a.ziel} % im Stundensatz-Rechner. ${a.groesster ? `Größter Block: ${esc(ZEIT_ARTEN.find(([k]) => k === a.groesster)[1])}.` : ''} Entweder die nicht verrechenbare Zeit senken oder den Ansatz im <a href="#/stundensatz">Stundensatz-Rechner</a> anpassen.`;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Produktive Stunden</h1>
    <p class="mute">Gestempelte und erfasste Zeiten des Teams: auf einem Auftrag = produktiv; ohne Auftrag nach Tätigkeit sortiert (Fahrt, Lager/Material, Büro). Fahrt zur Baustelle auf einen Auftrag gestempelt zählt beim Auftrag.</p>
    <div class="chips" style="margin:10px 0 14px">${zeitraeume.map(([k, t]) => `<button type="button" class="chip ${k === pdZeitraum ? 'aktiv' : ''}" data-pd="${k}">${t}</button>`).join('')}</div>
    ${!b.gesamt ? '<div class="leer"><div class="leer-icon">⏱</div><p>Im Zeitraum sind keine Zeiten erfasst.</p></div>' : `
    <div class="karte pd-karte">
      <div class="pd-kopf"><span><b class="pd-quote ${b.abweichung < 0 ? 'minus' : ''}">${b.quote} %</b> auf Aufträgen</span><span class="mute">${h(b.gesamt)} gesamt · Ziel ${a.ziel} %</span></div>
      ${balken(b)}
      <div class="pd-legende">${ZEIT_ARTEN.map(([k, t, icon]) => `<span><i class="pd-${k}"></i>${icon} ${esc(t)}: <b>${h(b[k])}</b> (${anteil(b[k], b.gesamt)} %)</span>`).join('')}</div>
      <p class="${b.abweichung < 0 ? 'hinweis-band warn' : 'mute'}" style="margin:12px 0 0">${hinweis}</p>
    </div>
    ${ohne ? `<p class="mute klein">${ohne} Zeit${ohne === 1 ? '' : 'en'} ohne Auftrag und ohne erkennbare Tätigkeit zählen unter „Sonstiges“. Tipp: Beim Stempeln ohne Baustelle die Tätigkeit wählen (Fahrt, Material holen, Werkstatt).</p>` : ''}
    ${istAdmin() ? `
    <div class="label" style="margin-top:18px"><span>Je Mitarbeiter</span><span>nur für Admins sichtbar</span></div>
    <div class="karte">${a.personen.map((m) => `<div class="zeile pd-person">
      <span class="zeile-main"><span class="zeile-titel">${esc(m.name)} · ${m.quote === null ? '–' : `${m.quote} %`}</span>
      <span class="zeile-sub">${h(m.gesamt)} · Aufträge ${h(m.auftrag)} · Fahrt ${h(m.fahrt)} · Lager ${h(m.lager)} · Büro ${h(m.buero)}${m.sonstiges ? ` · Sonstiges ${h(m.sonstiges)}` : ''}</span>${balken(m)}</span></div>`).join('')}</div>
    <p class="mute klein">Gedacht, um Abläufe zu verbessern (Fahrwege, Materialbeschaffung), nicht zur Leistungskontrolle einzelner. Gibt es einen Betriebsrat, hat er bei der Auswertung von Arbeitszeiten mitzubestimmen (§ 87 Abs. 1 Nr. 6 BetrVG) – keine Rechtsberatung.</p>` : '<p class="mute klein">Die Auswertung je Mitarbeiter sehen nur Admins.</p>'}`}`;
  view.querySelectorAll('[data-pd]').forEach((x) => x.addEventListener('click', () => { pdZeitraum = x.dataset.pd; route(); }));
}

const AUSLAGE_STATUS_MARKE = { offen: '', erstattet: 'ok', abgelehnt: 'grau' };

export async function renderAuslagen() {
  const akten = (await store.list('mitarbeiter').catch(() => [])).filter((m) => (m.auslagen || []).length);
  const projekte = await store.list('projekte').catch(() => []);
  const titel = (id) => { const p = projekte.find((x) => x.id === id); return p ? anzeigeTitel(p) : ''; };
  const alle = akten.flatMap((m) => (m.auslagen || []).map((a) => ({ a, m }))).sort((x, y) => Number(x.a.status !== 'offen') - Number(y.a.status !== 'offen') || String(y.a.datum).localeCompare(String(x.a.datum)));
  const offen = alle.filter((x) => x.a.status === 'offen');
  const lohn = akten.flatMap((m) => auslagenFuerLohn(m).map((a) => ({ a, m })));
  const zeile = ({ a, m }) => `<button type="button" class="zeile" data-auslage="${esc(m.id)}|${esc(a.id)}">
      <span class="aufgabe-icon" aria-hidden="true">${AUSLAGE_ICON[a.art] || '🧾'}</span>
      <span class="zeile-main"><span class="zeile-titel">${esc(m.name)} · ${esc(formatEuro(a.betrag))} <span class="marke ${AUSLAGE_STATUS_MARKE[a.status] || ''}">${esc(a.status)}</span></span>
      <span class="zeile-sub">${esc(formatDatum(a.datum))} · ${esc(a.text)}${a.projektId ? ` · ${esc(titel(a.projektId))}` : ''}${a.fotos?.length ? ' · 📷' : ''}</span></span>
      <span class="pfeil">›</span></button>`;
  view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter' })}
    <h1 class="h1">🧾 Auslagen</h1>
    <p class="mute">Tankbelege, Parktickets und Kleinmaterial, die Mitarbeiter in der App eingereicht haben. Erstattet wird bar aus der Kasse (Buchung im Kassenbuch), per Überweisung oder mit dem nächsten Lohn. Mit Auftrag zählt die Auslage netto als Kosten in der Nachkalkulation.</p>
    ${offen.length ? `<h2 class="h2">Offen <small>${offen.length} · ${esc(formatEuro(auslagenSumme(offen.map((x) => x.a))))}</small></h2><div class="karte" id="auslagen-offen">${offen.map(zeile).join('')}</div>` : '<div class="leer"><div class="leer-icon">🧾</div><p>Keine offenen Auslagen.</p></div>'}
    ${lohn.length ? `<h2 class="h2">Mit dem Lohn auszahlen <small>${esc(formatEuro(auslagenSumme(lohn.map((x) => x.a))))}</small></h2><div class="karte">${lohn.map(({ a, m }) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)} · ${esc(formatEuro(a.betrag))}</span><span class="zeile-sub">${esc(a.text)}</span></span><button type="button" class="btn klein sekundaer" data-lohn-ok="${esc(m.id)}|${esc(a.id)}">Ausgezahlt</button></div>`).join('')}</div>` : ''}
    ${alle.length > offen.length ? `<h2 class="h2">Erledigt</h2><div class="karte">${alle.filter((x) => x.a.status !== 'offen').slice(0, 40).map(zeile).join('')}</div>` : ''}
    <p class="mute klein" style="margin-top:12px">${esc(AUSLAGE_HINWEIS)}</p>`;
  view.querySelectorAll('[data-auslage]').forEach((b) => b.addEventListener('click', () => {
    const [mid, aid] = b.dataset.auslage.split('|');
    const m = akten.find((x) => x.id === mid);
    auslageSheet(m, (m?.auslagen || []).find((x) => x.id === aid), projekte);
  }));
  view.querySelectorAll('[data-lohn-ok]').forEach((b) => b.addEventListener('click', async () => {
    const [mid, aid] = b.dataset.lohnOk.split('|');
    const m = akten.find((x) => x.id === mid);
    const neu = { ...m, auslagen: m.auslagen.map((x) => (x.id === aid ? { ...x, lohnVermerkt: heuteIso() } : x)) };
    await store.put('mitarbeiter', neu);
    toast('Als ausgezahlt vermerkt', 'ok');
    route({ scroll: window.scrollY });
  }));
}

function auslageSheet(m, a, projekte) {
  if (!m || !a) return;
  const p = projekte.find((x) => x.id === a.projektId);
  const s = sheet(`<h3>${AUSLAGE_ICON[a.art] || '🧾'} Auslage von ${esc(m.name)}</h3>
    <div class="karte">
      <div class="zeile"><span class="zeile-main"><span class="zeile-sub">Betrag (brutto)</span><span class="zeile-titel">${esc(formatEuro(a.betrag))} · ${esc(String(a.steuersatz))} % MwSt.</span></span></div>
      <div class="zeile"><span class="zeile-main"><span class="zeile-sub">Wofür</span><span class="zeile-titel">${esc(a.text)}</span></span></div>
      <div class="zeile"><span class="zeile-main"><span class="zeile-sub">Datum</span><span class="zeile-titel">${esc(formatDatum(a.datum))}</span></span></div>
      ${p ? `<div class="zeile"><span class="zeile-main"><span class="zeile-sub">Auftrag</span><span class="zeile-titel">${esc(anzeigeTitel(p))}</span></span></div>` : ''}
    </div>
    ${a.fotos?.length ? `<div class="auslage-fotos">${a.fotos.map((f) => `<a href="${esc(f.url)}" target="_blank" rel="noopener"><img src="${esc(f.url)}" alt="Beleg" loading="lazy"></a>`).join('')}</div>` : '<p class="mute klein">Kein Foto – Originalbeleg anfordern.</p>'}
    ${a.status === 'offen' ? `<form id="al-f" class="stack" style="margin-top:12px">
      <div class="label">Wie wird erstattet?</div>
      <div class="chips-wrap">${ERSTATTUNG_WEGE.map(([k, t], i) => `<label class="chip-radio"><input type="radio" name="weg" value="${k}" ${i === 0 ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>
      <label class="feld"><span>Datum</span><input type="date" name="datum" value="${esc(heuteIso())}" required></label>
      ${p ? '<label class="check"><input type="checkbox" name="kosten" checked> Als Kosten in die Nachkalkulation des Auftrags (netto)</label>' : ''}
      <button class="btn block" type="submit">✓ Erstatten</button>
      <button type="button" class="btn sekundaer block" id="al-ab">Ablehnen …</button>
    </form>` : `<p class="hinweis-band ${a.status === 'erstattet' ? 'ok' : ''}" style="margin-top:12px">${a.status === 'erstattet' ? `Erstattet am ${esc(formatDatum(a.erstattetAm))} (${esc((ERSTATTUNG_WEGE.find(([k]) => k === a.weg) || [, ''])[1])})` : `Abgelehnt: ${esc(a.grund)}`}</p>`}`);
  s.querySelector('#al-f')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    const knopf = ev.target.querySelector('[type="submit"]');
    knopf.disabled = true;
    try {
      const aktuell = (await store.get('mitarbeiter', m.id)) || m;
      const neu = auslageErstatten(aktuell, a.id, { weg: d.weg, datum: d.datum, wer: meinName() });
      if (d.weg === 'bar') {
        const ku = !!betrieb.kleinunternehmer;
        await kasseBuchen(({ nr, ids, eintraege }) => [kassenBuchung(auslageKasse(a, { name: m.name, heute: d.datum }), { id: ids[0], nr, eintraege, heute: heuteIso(), von: meinName(), kleinunternehmer: ku })]);
      }
      if (p && d.kosten) {
        const pr = (await store.get('projekte', p.id)) || p;
        const e = auslageEinkauf(a, { name: m.name });
        if (!(pr.einkaeufe || []).some((x) => x.id === e.id)) await speichereProjekt({ ...pr, einkaeufe: [...(pr.einkaeufe || []), einkaufEintrag(e)] });
      }
      await store.put('mitarbeiter', neu);
      await spiegleUrlaub(neu);
      if (teamZugangMoeglich()) pushMelde('einplanung', { titel: `🧾 Auslage erstattet: ${formatEuro(a.betrag)}`, text: a.text, url: '#/', mitarbeiterIds: [m.id] });
      schliesseSheet();
      toast(d.weg === 'bar' ? 'Erstattet und im Kassenbuch gebucht' : 'Erstattet', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { knopf.disabled = false; toast(err.message, 'fehler'); }
  });
  s.querySelector('#al-ab')?.addEventListener('click', async () => {
    const grund = window.prompt('Grund für die Ablehnung (sieht der Mitarbeiter in der App):', 'Beleg fehlt');
    if (grund == null) return;
    try {
      const aktuell = (await store.get('mitarbeiter', m.id)) || m;
      const neu = auslageAblehnen(aktuell, a.id, grund);
      await store.put('mitarbeiter', neu);
      await spiegleUrlaub(neu);
      if (teamZugangMoeglich()) pushMelde('einplanung', { titel: '🧾 Auslage abgelehnt', text: `${a.text}: ${grund}`, url: '#/', mitarbeiterIds: [m.id] });
      schliesseSheet();
      toast('Abgelehnt', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderNotdienst() {
  const e = notdienstEinst();
  const heute = heuteIso();
  const ma = (await tafel.mitarbeiter()).filter((m) => !m.ausgeschieden);
  const akten = await store.list('mitarbeiter').catch(() => []);
  const name = (id) => ma.find((m) => m.id === id)?.name || akten.find((m) => m.id === id)?.name || '';
  const start = wocheVon(heute);
  const wochen = Array.from({ length: 10 }, (_, i) => plusTageIso(start, i * 7));
  const tausch = akten.flatMap((m) => (m.notdienstTausch || []).filter((t) => !t.erledigt).map((t) => ({ t, m })));
  const jetzt = bereitschaft(e.plan, heute);
  view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter' })}
    <h1 class="h1">🚨 Notdienst-Bereitschaft</h1>
    <p class="mute">Wer hat diese Woche Bereitschaft? Kommt außerhalb der Arbeitszeit ein Kundendienstauftrag rein, bekommt die Bereitschaft eine Push-Nachricht. Bei der Abrechnung schlägt Crafturio den Notdienstzuschlag vor.</p>
    ${e.aktiv && jetzt ? `<p class="hinweis-band ok">Diese Woche: <b>${esc(name(jetzt))}</b></p>` : ''}
    <form id="nd-f" class="stack">
      <label class="check"><input type="checkbox" name="aktiv" ${e.aktiv ? 'checked' : ''}> Bereitschaftsplan nutzen</label>
      <div class="reihe"><label class="feld"><span>Arbeitszeit von</span><input type="time" name="von" value="${esc(e.von)}"></label><label class="feld"><span>bis</span><input type="time" name="bis" value="${esc(e.bis)}"></label></div>
      <div class="label">Arbeitstage</div>
      <div class="chips-wrap">${[[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']].map(([n, t]) => `<label class="chip-radio"><input type="checkbox" name="tag_${n}" ${e.tage.includes(n) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
      <div class="label">Zuschlag auf die Arbeitszeit (%)</div>
      <div class="reihe"><label class="feld"><span>Nacht/abends</span><input name="zuschlagNacht" inputmode="numeric" value="${esc(String(e.zuschlagNacht))}"></label>
        <label class="feld"><span>Wochenende</span><input name="zuschlagWochenende" inputmode="numeric" value="${esc(String(e.zuschlagWochenende))}"></label>
        <label class="feld"><span>Feiertag</span><input name="zuschlagFeiertag" inputmode="numeric" value="${esc(String(e.zuschlagFeiertag))}"></label></div>
      <h2 class="h2">Plan <small>je Woche ab Montag</small></h2>
      <div class="karte" id="nd-plan">${wochen.map((w) => `<label class="zeile nd-woche"><span class="zeile-main"><span class="zeile-titel">${esc(formatDatum(w))} – ${esc(formatDatum(plusTageIso(w, 6)))}</span></span>
        <select name="w_${w}"><option value="">– niemand –</option>${ma.map((m) => `<option value="${esc(m.id)}" ${e.plan[w] === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>`).join('')}</div>
      <button type="button" class="btn sekundaer block" id="nd-reihum">↻ Leere Wochen reihum füllen</button>
      <button class="btn block" type="submit">Speichern</button>
    </form>
    ${tausch.length ? `<h2 class="h2">Tauschwünsche</h2><div class="karte" id="nd-tausch">${tausch.map(({ t, m }) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}: Woche ab ${esc(formatDatum(t.woche))}</span><span class="zeile-sub">${esc(t.grund)}</span></span><button type="button" class="btn klein sekundaer" data-tausch="${esc(m.id)}|${esc(t.id)}">Erledigt</button></div>`).join('')}</div>` : ''}
    <p class="mute klein" style="margin-top:12px">${esc(NOTDIENST_HINWEIS)}</p>`;
  const form = view.querySelector('#nd-f');
  const lies = () => {
    const d = formularDaten(form);
    const plan = { ...e.plan };
    for (const w of wochen) { if (d[`w_${w}`]) plan[w] = d[`w_${w}`]; else delete plan[w]; }
    // alte Wochen nicht ewig mitschleppen
    for (const w of Object.keys(plan)) if (w < plusTageIso(start, -56)) delete plan[w];
    return notdienstEinstellungen({ ...d, aktiv: !!d.aktiv, tage: [0, 1, 2, 3, 4, 5, 6].filter((n) => d[`tag_${n}`]), plan });
  };
  const speichern = async (neu) => {
    await speichereBetrieb({ notdienst: neu });
    for (const m of akten) await spiegleUrlaub(m);
    if (teamZugangMoeglich()) {
      const neuDiese = bereitschaft(neu.plan, heute);
      if (neu.aktiv && neuDiese && neuDiese !== bereitschaft(e.plan, heute)) pushMelde('einplanung', { titel: '🚨 Du hast diese Woche Bereitschaft', text: `ab ${formatDatum(wocheVon(heute))}`, url: '#/', mitarbeiterIds: [neuDiese] });
    }
  };
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await speichern(lies()); toast('Bereitschaftsplan gespeichert', 'ok'); route({ scroll: window.scrollY }); } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelector('#nd-reihum').addEventListener('click', async () => {
    try {
      const neu = lies();
      neu.plan = planReihum(neu.plan, ma.map((m) => m.id), { start, wochen: wochen.length });
      await speichern(neu);
      toast('Wochen verteilt', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelectorAll('[data-tausch]').forEach((b) => b.addEventListener('click', async () => {
    const [mid, tid] = b.dataset.tausch.split('|');
    const m = akten.find((x) => x.id === mid);
    const neu = { ...m, notdienstTausch: (m.notdienstTausch || []).map((t) => (t.id === tid ? { ...t, erledigt: true } : t)) };
    await store.put('mitarbeiter', neu);
    route({ scroll: window.scrollY });
  }));
}

export async function renderPsa() {
  const heute = heuteIso();
  const akten = (await store.list('mitarbeiter').catch(() => [])).filter((m) => !m.ausgeschieden);
  const liste = psaBestellliste(akten, { heute });
  const faellig = akten.flatMap((m) => psaFaellig(m, { heute }).map((f) => ({ ...f, m })));
  const wuensche = akten.flatMap((m) => (m.psaWuensche || []).filter((w) => !w.erledigt).map((w) => ({ w, m })));
  view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter' })}
    <h1 class="h1">🦺 PSA & Arbeitskleidung</h1>
    <p class="mute">Größen, Ausgaben mit Unterschrift, Austausch- und Prüftermine je Mitarbeiter. Ausgeben und Größen pflegen in der Mitarbeiterakte.</p>
    ${wuensche.length ? `<h2 class="h2">Ersatzwünsche aus der App <small>${wuensche.length}</small></h2><div class="karte" id="psa-wuensche">${wuensche.map(({ w, m }) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}: ${esc(PSA_NAME[w.art])}${w.groesse ? ` (${esc(w.groesse)})` : ''}</span><span class="zeile-sub">${esc(formatDatum(w.am))} · ${esc(w.grund)}</span></span><button type="button" class="btn klein sekundaer" data-psa-erledigt="${esc(m.id)}|${esc(w.id)}">Erledigt</button></div>`).join('')}</div>` : ''}
    ${faellig.length ? `<h2 class="h2">Fällig in den nächsten 30 Tagen <small>${faellig.length}</small></h2><div class="karte" id="psa-faellig">${faellig.map((f) => `<a class="zeile ${f.status === 'faellig' ? 'warn-zeile' : ''}" href="#/mitarbeiter/${encodeURIComponent(f.m.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(f.m.name)}: ${esc(PSA_NAME[f.x.art])}</span><span class="zeile-sub">${f.x.typ === 'pruefung' ? 'Prüfung' : 'Austausch'} ${f.status === 'faellig' ? 'seit' : 'am'} ${esc(formatDatum(f.x.faellig))}</span></span><span class="pfeil">›</span></a>`).join('')}</div>` : ''}
    <h2 class="h2">Bestellliste nach Größen</h2>
    ${liste.length ? `<div class="karte" id="psa-bestellung">${liste.map((g) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${g.anzahl}× ${esc(PSA_NAME[g.art])} ${g.groesse ? `· Größe ${esc(g.groesse)}` : '· Größe fehlt'}</span><span class="zeile-sub">${esc(g.fuer.join(', '))}</span></span></div>`).join('')}</div>
      <button type="button" class="btn sekundaer block" id="psa-kopieren" style="margin-top:10px">📋 Bestellliste kopieren</button>` : '<p class="mute">Nichts zu bestellen.</p>'}
    <h2 class="h2">Größen</h2>
    <div class="karte">${akten.map((m) => `<a class="zeile" href="#/mitarbeiter/${encodeURIComponent(m.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}</span><span class="zeile-sub">${GROESSEN_FELDER.map(([k, t]) => (m.groessen?.[k] ? `${t.split(' ')[0]} ${m.groessen[k]}` : '')).filter(Boolean).map(esc).join(' · ') || 'keine Größen erfasst'}</span></span><span class="pfeil">›</span></a>`).join('') || '<p class="mute klein" style="padding:10px 0">Keine Mitarbeiter.</p>'}</div>
    <p class="mute klein">${esc(PSA_HINWEIS)}</p>`;
  view.querySelectorAll('[data-psa-erledigt]').forEach((b) => b.addEventListener('click', async () => {
    const [mid, wid] = b.dataset.psaErledigt.split('|');
    const m = akten.find((x) => x.id === mid);
    await store.put('mitarbeiter', { ...m, psaWuensche: m.psaWuensche.map((w) => (w.id === wid ? { ...w, erledigt: heuteIso() } : w)) });
    await spiegleUrlaub({ ...m, psaWuensche: m.psaWuensche.map((w) => (w.id === wid ? { ...w, erledigt: heuteIso() } : w)) });
    route({ scroll: window.scrollY });
  }));
  view.querySelector('#psa-kopieren')?.addEventListener('click', async () => {
    const t = liste.map((g) => `${g.anzahl}x ${PSA_NAME[g.art]}${g.groesse ? `, Gr. ${g.groesse}` : ''}`).join('\n');
    try { await navigator.clipboard.writeText(t); toast('Bestellliste kopiert', 'ok'); } catch { toast(t); }
  });
}

function psaAbschnitt(m, heute) {
  const teile = psaAktuell(m).sort((a, b) => String(a.faellig || '9999').localeCompare(String(b.faellig || '9999')));
  const g = m.groessen || {};
  return `<h2 class="h2">🦺 PSA & Arbeitskleidung</h2>
    <p class="mute klein" id="ma-groessen">${GROESSEN_FELDER.map(([k, t]) => (g[k] ? `${t.split(' ')[0]}: ${g[k]}` : '')).filter(Boolean).map(esc).join(' · ') || 'Keine Größen erfasst.'}</p>
    ${teile.length ? `<div class="karte" id="ma-psa">${teile.map((x) => { const st = x.faellig && x.faellig < heute ? 'rot' : x.faellig && x.faellig <= plusTageIso(heute, 30) ? 'warn' : ''; return `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(PSA_NAME[x.art])}${x.groesse ? ` · ${esc(x.groesse)}` : ''}${x.anzahl > 1 ? ` · ${x.anzahl}×` : ''}${x.unterschrift ? ' ✍' : ''}</span><span class="zeile-sub">ausgegeben ${esc(formatDatum(x.datum))}${x.faellig ? ` · ${x.typ === 'pruefung' ? 'Prüfung' : 'Austausch'} <span class="marke ${st}">${esc(formatDatum(x.faellig))}</span>` : ''}</span></span></div>`; }).join('')}</div>` : ''}
    <div class="reihe" style="margin-top:10px"><button type="button" class="btn sekundaer" id="psa-ausgabe">＋ Ausgabe</button><button type="button" class="btn sekundaer" id="psa-groessen">Größen</button></div>`;
}

function psaAusgabeSheet(m, eigen) {
  const g = m.groessen || {};
  const s = sheet(`<h3>🦺 Ausgabe an ${esc(m.name)}</h3>
    <form id="psa-f" class="stack">
      <label class="feld"><span>Was?</span><select name="art" required>${PSA_ARTEN.map(([k, n, gf, mon, typ]) => `<option value="${k}" data-groesse="${esc(g[gf] || '')}" data-monate="${mon}">${esc(n)}${mon ? ` (${typ === 'pruefung' ? 'Prüfung' : 'Austausch'} nach ${mon} Mon.)` : ''}</option>`).join('')}</select></label>
      <div class="reihe"><label class="feld"><span>Größe</span><input name="groesse" maxlength="12"></label><label class="feld"><span>Anzahl</span><input name="anzahl" inputmode="numeric" value="1"></label></div>
      <div class="reihe"><label class="feld"><span>Ausgabe am</span><input type="date" name="datum" value="${esc(heuteIso())}" max="${esc(heuteIso())}"></label><label class="feld"><span>Austausch/Prüfung nach (Monate)</span><input name="monate" inputmode="numeric"></label></div>
      <label class="check"><input type="checkbox" name="unterschrift" checked> Mitarbeiter unterschreibt den Empfang</label>
      <button class="btn block" type="submit">Speichern</button>
      <p class="mute klein">${esc(PSA_HINWEIS)}</p></form>`);
  const f = s.querySelector('#psa-f');
  const vorschlag = () => { const o = f.art.selectedOptions[0]; f.groesse.value = o.dataset.groesse || ''; f.monate.value = o.dataset.monate === '0' ? '' : o.dataset.monate; };
  f.art.addEventListener('change', vorschlag);
  vorschlag();
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(f);
    try {
      let u = null;
      if (d.unterschrift) {
        u = await unterschreibenLassen({ titel: `Empfang ${PSA_NAME[d.art]}`, text: `Ich habe ${d.anzahl || 1}× ${PSA_NAME[d.art]}${d.groesse ? ` (Größe ${d.groesse})` : ''} erhalten und wurde in die Benutzung eingewiesen.`, name: m.name });
        if (!u) return;
      }
      const x = psaAusgabe({ ...d, monate: d.monate === '' ? 0 : d.monate }, { id: uid(), heute: heuteIso(), wer: meinName(), unterschrift: u });
      const basis = eigen || m;
      const wuensche = (basis.psaWuensche || []).map((w) => (w.art === x.art && !w.erledigt ? { ...w, erledigt: heuteIso() } : w));
      await speichereAkte(m, eigen, { psa: [...(basis.psa || []), x].slice(-200), psaWuensche: wuensche });
      schliesseSheet();
      toast('Ausgabe gespeichert', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function groessenSheet(m, eigen) {
  const g = m.groessen || {};
  const s = sheet(`<h3>Größen · ${esc(m.name)}</h3><form id="gr-f" class="stack">
    ${GROESSEN_FELDER.map(([k, t]) => `<label class="feld"><span>${esc(t)}</span><input name="g_${k}" value="${esc(g[k] || '')}" maxlength="12"></label>`).join('')}
    <button class="btn block" type="submit">Speichern</button></form>`);
  s.querySelector('#gr-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    await speichereAkte(m, eigen, { groessen: groessenAusFormular(formularDaten(ev.target)) });
    schliesseSheet();
    toast('Größen gespeichert', 'ok');
    route({ scroll: window.scrollY });
  });
}

function einarbeitungAbschnitt(m) {
  const e = m.einarbeitung;
  if (!e) return `<h2 class="h2">🧭 Einarbeitung</h2><button type="button" class="btn sekundaer block" id="ea-start">Einarbeitung starten (Checkliste mit Pate)</button>`;
  const f = fortschritt(e);
  const gruppen = [...new Set(e.punkte.map((p) => p.gruppe))];
  return `<h2 class="h2">🧭 Einarbeitung <small>${f.fertig}/${f.gesamt}${e.abgeschlossen ? ' · abgeschlossen' : ''}</small></h2>
    <p class="mute klein">Start ${esc(formatDatum(e.start))}${e.pateName ? ` · Pate: ${esc(e.pateName)}` : ''}</p>
    <div class="fortschritt"><span style="width:${f.prozent}%"></span></div>
    <div class="karte" id="ea-liste">${gruppen.map((g) => `<div class="label" style="padding:8px 0 0">${esc(g)}</div>${e.punkte.filter((p) => p.gruppe === g).map((p) => `<label class="zeile check ${p.gemeldet && !p.erledigt ? 'warn-zeile' : ''}"><input type="checkbox" data-ea="${esc(p.id)}" ${p.erledigt ? 'checked' : ''}><span class="zeile-main"><span class="zeile-titel">${esc(p.text)}</span><span class="zeile-sub">${esc(EINARBEITUNG_WER[p.wer] || '')}${p.erledigt ? ` · ✓ ${esc(formatDatum(p.am))} ${esc(p.von)}` : p.gemeldet ? ` · vom Mitarbeiter als erledigt gemeldet (${esc(formatDatum(p.gemeldet))})` : ''}</span></span></label>`).join('')}`).join('')}</div>
    <p class="mute klein">${esc(EINARBEITUNG_HINWEIS)}</p>`;
}

async function einarbeitungStartSheet(m, eigen) {
  const ma = (await tafel.mitarbeiter().catch(() => [])).filter((x) => !x.ausgeschieden && x.id !== m.id);
  const s = sheet(`<h3>🧭 Einarbeitung · ${esc(m.name)}</h3><form id="ea-f" class="stack">
    <label class="feld"><span>Erster Arbeitstag</span><input type="date" name="start" value="${esc(m.eintrittsdatum || heuteIso())}"></label>
    <label class="feld"><span>Pate</span><select name="pateId"><option value="">– keiner –</option>${ma.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>
    <label class="feld"><span>Eigene Punkte (eine Zeile je Punkt, optional)</span><textarea name="eigene" rows="3" placeholder="z. B. Schulung Wallbox-Hersteller"></textarea></label>
    <p class="mute klein">Die Checkliste enthält ${EINARBEITUNG_VORLAGE.length} Punkte von Unterlagen über PSA und Unterweisung bis zum Gespräch vor Ende der Probezeit.</p>
    <button class="btn block" type="submit">Starten</button></form>`);
  s.querySelector('#ea-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    const pate = ma.find((x) => x.id === d.pateId);
    await speichereAkte(m, eigen, { einarbeitung: einarbeitungStarten({ ...d, pateName: pate?.name || '' }, { heute: heuteIso() }) });
    if (teamZugangMoeglich()) pushMelde('einplanung', { titel: '🧭 Willkommen im Team!', text: 'Deine Einarbeitung steht in der App.', url: '#/einarbeitung', mitarbeiterIds: [m.id] });
    schliesseSheet();
    toast('Einarbeitung gestartet', 'ok');
    route({ scroll: window.scrollY });
  });
}

export async function renderEinarbeitung() {
  const akten = await store.list('mitarbeiter').catch(() => []);
  const offen = offeneEinarbeitungen(akten);
  const fertig = akten.filter((m) => m.einarbeitung?.abgeschlossen);
  view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter' })}
    <h1 class="h1">🧭 Einarbeitung</h1>
    <p class="mute">Checkliste für neue Mitarbeiter: Unterlagen, PSA, Unterweisung, Werkzeug, Fahrzeug, App. Starten und abhaken in der Mitarbeiterakte; der Mitarbeiter sieht seine Punkte in der App.</p>
    ${offen.length ? `<div class="karte" id="ea-offen">${offen.map(({ m, f, gemeldet }) => `<a class="zeile" href="#/mitarbeiter/${encodeURIComponent(m.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)} · ${f.fertig}/${f.gesamt}${gemeldet ? ` <span class="marke warn">${gemeldet} gemeldet</span>` : ''}</span><span class="zeile-sub">seit ${esc(formatDatum(m.einarbeitung.start))}${m.einarbeitung.pateName ? ` · Pate ${esc(m.einarbeitung.pateName)}` : ''}</span></span><span class="pfeil">›</span></a>`).join('')}</div>` : '<div class="leer"><div class="leer-icon">🧭</div><p>Keine laufende Einarbeitung. In der Mitarbeiterakte starten.</p></div>'}
    ${fertig.length ? `<h2 class="h2">Abgeschlossen</h2><div class="karte">${fertig.map((m) => `<a class="zeile" href="#/mitarbeiter/${encodeURIComponent(m.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}</span><span class="zeile-sub">fertig am ${esc(formatDatum(m.einarbeitung.abgeschlossen))}</span></span></a>`).join('')}</div>` : ''}
    <p class="mute klein">${esc(EINARBEITUNG_HINWEIS)}</p>`;
}

function ideenAbschnitt(m) {
  const liste = [...(m.ideen || [])].reverse();
  if (!liste.length) return '';
  return `<h2 class="h2">💡 Ideen <small>${liste.length}</small></h2><div class="karte">${liste.slice(0, 5).map((i) => `<a class="zeile" href="#/ideen"><span class="zeile-main"><span class="zeile-titel">${IDEE_ICON[i.kategorie] || '💡'} ${esc(i.titel)} <span class="marke ${i.status === 'umgesetzt' ? 'ok' : i.status === 'neu' ? 'warn' : 'grau'}">${esc(IDEE_STATUS_NAME[i.status])}</span></span><span class="zeile-sub">${esc(formatDatum(i.am))}</span></span></a>`).join('')}</div>`;
}

export async function renderIdeen() {
  const akten = await store.list('mitarbeiter').catch(() => []);
  const liste = alleIdeen(akten);
  const st = ideenStatistik(akten, heuteIso().slice(0, 4));
  view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter' })}
    <h1 class="h1">💡 Ideenbox</h1>
    <p class="mute">Verbesserungsvorschläge der Mitarbeiter aus der App. Bewerten, antworten, Prämie vermerken – der Mitarbeiter sieht, was aus seiner Idee geworden ist.</p>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">Ideen ${esc(heuteIso().slice(0, 4))}</span><b>${st.gesamt}</b></div><div class="kachel"><span class="kachel-titel">umgesetzt</span><b>${st.umgesetzt}</b></div><div class="kachel"><span class="kachel-titel">Prämien</span><b>${esc(formatEuro(st.praemien))}</b></div></div>
    ${liste.length ? `<div class="karte" id="ideen-liste">${liste.map(({ i, m }) => `<button type="button" class="zeile" data-idee="${esc(m.id)}|${esc(i.id)}"><span class="aufgabe-icon" aria-hidden="true">${IDEE_ICON[i.kategorie] || '💡'}</span><span class="zeile-main"><span class="zeile-titel">${esc(i.titel)} <span class="marke ${i.status === 'umgesetzt' ? 'ok' : i.status === 'neu' ? 'warn' : 'grau'}">${esc(IDEE_STATUS_NAME[i.status])}</span></span><span class="zeile-sub">${esc(m.name)} · ${esc(formatDatum(i.am))}${i.praemie ? ` · Prämie ${esc(formatEuro(i.praemie))}` : ''}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : '<div class="leer"><div class="leer-icon">💡</div><p>Noch keine Ideen. Mitarbeiter schicken sie in der App über „Idee“.</p></div>'}
    <p class="mute klein">${esc(IDEE_HINWEIS)}</p>`;
  view.querySelectorAll('[data-idee]').forEach((b) => b.addEventListener('click', () => {
    const [mid, iid] = b.dataset.idee.split('|');
    const m = akten.find((x) => x.id === mid);
    const i = (m?.ideen || []).find((x) => x.id === iid);
    if (m && i) ideeSheet(m, i);
  }));
}

function ideeSheet(m, i) {
  const s = sheet(`<h3>${IDEE_ICON[i.kategorie] || '💡'} ${esc(i.titel)}</h3>
    <p class="mute" style="margin-top:-6px">${esc(m.name)} · ${esc(formatDatum(i.am))} · ${esc((IDEE_KATEGORIEN.find(([k]) => k === i.kategorie) || [, ''])[1])}</p>
    <p class="text">${esc(i.text)}</p>
    <form id="id-f" class="stack">
      <div class="chips-wrap">${IDEE_STATUS.map(([k, t]) => `<label class="chip-radio"><input type="radio" name="status" value="${k}" ${i.status === k ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>
      <label class="feld"><span>Antwort an ${esc(m.name)}</span><textarea name="antwort" rows="3" maxlength="600">${esc(i.antwort || '')}</textarea></label>
      <label class="feld"><span>Prämie (€, nur bei „umgesetzt“)</span><input name="praemie" inputmode="decimal" value="${i.praemie ? esc(String(i.praemie).replace('.', ',')) : ''}"></label>
      <button class="btn block" type="submit">Speichern</button>
      <p class="mute klein">${esc(IDEE_HINWEIS)}</p></form>`);
  s.querySelector('#id-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      const aktuell = (await store.get('mitarbeiter', m.id)) || m;
      const neu = ideeBewerten(aktuell, i.id, d, { heute: heuteIso(), wer: meinName() });
      await store.put('mitarbeiter', neu);
      await spiegleUrlaub(neu);
      if (teamZugangMoeglich() && d.status !== i.status) pushMelde('einplanung', { titel: `💡 Deine Idee: ${IDEE_STATUS_NAME[d.status]}`, text: i.titel, url: '#/idee', mitarbeiterIds: [m.id] });
      schliesseSheet();
      toast('Gespeichert', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function gespraecheAbschnitt(m) {
  const liste = [...(m.gespraeche || [])].sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  const ziele = offeneZiele(m);
  return `<h2 class="h2">🗣 Mitarbeitergespräche <small>${liste.length || ''}</small></h2>
    ${liste.length ? `<div class="karte" id="gs-liste">${liste.slice(0, 6).map((g) => `<button type="button" class="zeile" data-gs="${esc(g.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(GESPRAECH_NAME[g.art])} <span class="marke ${g.status === 'geplant' ? '' : 'ok'}">${g.status === 'geplant' ? `geplant ${esc(formatDatum(g.datum))}` : 'durchgeführt'}</span>${g.vorbereitung ? ' <span class="marke grau">vorbereitet</span>' : ''}</span><span class="zeile-sub">${g.protokoll ? `${esc(formatDatum(g.protokoll.am))} · ${g.protokoll.ziele.length} Ziele${g.protokoll.unterschriftMa ? ' · unterschrieben' : ''}` : `${g.uhrzeit ? `${esc(g.uhrzeit)} Uhr` : ''}${g.ort ? ` · ${esc(g.ort)}` : ''}`}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : ''}
    ${ziele.length ? `<p class="mute klein">Offene Ziele: ${ziele.map((z) => esc(z.text)).join(' · ')}</p>` : ''}
    <button type="button" class="btn sekundaer block" id="gs-neu" style="margin-top:8px">＋ Gespräch planen</button>`;
}

function gespraechPlanSheet(m, eigen) {
  const s = sheet(`<h3>🗣 Gespräch mit ${esc(m.name)}</h3>
    <form id="gsp-f" class="stack">
      <div class="chips-wrap">${GESPRAECH_ARTEN.map(([k, t], i) => `<label class="chip-radio"><input type="radio" name="art" value="${k}" ${i === 0 ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>
      <div class="reihe"><label class="feld"><span>Datum</span><input type="date" name="datum" required value="${plusTageIso(heuteIso(), 7)}"></label><label class="feld"><span>Uhrzeit</span><input type="time" name="uhrzeit"></label></div>
      <label class="feld"><span>Ort</span><input name="ort" maxlength="80" placeholder="z. B. Büro"></label>
      <p class="mute klein">${teamZugangMoeglich() ? 'Der Mitarbeiter bekommt die Fragen des Leitfadens in der App und kann sich vorbereiten.' : ''}</p>
      <button class="btn block" type="submit">Planen</button></form>`);
  s.querySelector('#gsp-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      const basis = eigen || m;
      const neu = gespraechPlanen(basis, { id: uid(), ...d }, { heute: heuteIso() });
      await speichereAkte(m, eigen, { gespraeche: neu.gespraeche });
      if (teamZugangMoeglich()) pushMelde('einplanung', { titel: `🗣 ${GESPRAECH_NAME[d.art]} am ${formatDatum(d.datum)}`, text: 'Bereite dich in der App vor – die Fragen stehen dort.', url: '#/gespraech', mitarbeiterIds: [m.id] });
      schliesseSheet(); toast('Gespräch geplant', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function gespraechSheet(m, eigen, g) {
  const fragen = LEITFADEN[g.art] || [];
  const v = g.vorbereitung?.antworten || {};
  const p = g.protokoll;
  const s = sheet(`<h3>🗣 ${esc(GESPRAECH_NAME[g.art])} · ${esc(m.name)}</h3>
    <p class="mute" style="margin-top:-6px">${esc(formatDatum(g.datum))}${g.uhrzeit ? ` ${esc(g.uhrzeit)} Uhr` : ''}${g.ort ? ` · ${esc(g.ort)}` : ''}</p>
    <div class="label">Leitfaden${g.vorbereitung ? ' (mit Vorbereitung des Mitarbeiters)' : ''}</div>
    <div class="karte">${fragen.map(([k, t]) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(t)}</span>${v[k] ? `<span class="zeile-sub">💬 ${esc(v[k])}</span>` : ''}</span></div>`).join('')}</div>
    ${p ? `<div class="label" style="margin-top:12px">Protokoll vom ${esc(formatDatum(p.am))}</div>
      <p class="text" style="white-space:pre-wrap">${esc(p.notizen)}</p>
      ${p.ziele.length ? `<div class="karte">${p.ziele.map((z) => `<label class="zeile check"><input type="checkbox" data-gs-ziel="${esc(z.id)}" ${z.erreicht ? 'checked' : ''}><span class="zeile-main"><span class="zeile-titel">${esc(z.text)}</span>${z.bis ? `<span class="zeile-sub">bis ${esc(formatDatum(z.bis))}</span>` : ''}</span></label>`).join('')}</div>` : ''}
      ${p.weiterbildung ? `<p class="mute">🎓 ${esc(p.weiterbildung)}</p>` : ''}
      ${p.naechstes ? `<p class="mute">Nächstes Gespräch: ${esc(formatDatum(p.naechstes))}</p>` : ''}
      <p class="mute klein">${p.unterschriftChef ? '✓ Chef unterschrieben' : '○ Chef'} · ${p.unterschriftMa ? '✓ Mitarbeiter unterschrieben' : '○ Mitarbeiter'}</p>
      ${!p.unterschriftChef || !p.unterschriftMa ? '<button type="button" class="btn sekundaer block" id="gs-unterschrift">✍️ Protokoll unterschreiben</button>' : ''}
      <button type="button" class="btn sekundaer block" id="gs-pdf" style="margin-top:8px">📄 Protokoll als PDF</button>`
    : `<form id="gs-f" class="stack" style="margin-top:12px">
      <label class="feld"><span>Gesprächsnotizen</span><textarea name="notizen" rows="5" maxlength="4000"></textarea></label>
      <label class="feld"><span>Vereinbarte Ziele (eine Zeile je Ziel)</span><textarea name="ziele" rows="3" maxlength="2000"></textarea></label>
      <label class="feld"><span>Weiterbildung</span><input name="weiterbildung" maxlength="500"></label>
      <div class="reihe"><label class="feld"><span>Gespräch geführt am</span><input type="date" name="datum" value="${esc(g.datum <= heuteIso() ? g.datum : heuteIso())}"></label><label class="feld"><span>Nächstes Gespräch</span><input type="date" name="naechstes" value="${esc(plusTageIso(heuteIso(), g.art === 'jahr' ? 365 : 180))}"></label></div>
      <button class="btn block" type="submit">Protokoll speichern</button>
      <button type="button" class="btn sekundaer block" id="gs-absagen">Gespräch absagen</button></form>`}
    <p class="mute klein">${esc(GESPRAECH_HINWEIS)}</p>`);
  const neuLaden = async () => (await store.get('mitarbeiter', m.id)) || eigen || m;
  s.querySelector('#gs-f')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const neu = protokollSpeichern(await neuLaden(), g.id, formularDaten(ev.target), { heute: heuteIso(), wer: meinName() });
      await speichereAkte(m, eigen, { gespraeche: neu.gespraeche });
      schliesseSheet(); toast('Protokoll gespeichert', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#gs-absagen')?.addEventListener('click', async () => {
    if (!window.confirm('Gespräch absagen?')) return;
    await speichereAkte(m, eigen, { gespraeche: gespraechAbsagen(await neuLaden(), g.id).gespraeche });
    schliesseSheet(); route({ scroll: window.scrollY });
  });
  s.querySelectorAll('[data-gs-ziel]').forEach((c) => c.addEventListener('change', async () => {
    await speichereAkte(m, eigen, { gespraeche: zielAbhaken(await neuLaden(), g.id, c.dataset.gsZiel, c.checked).gespraeche });
  }));
  s.querySelector('#gs-unterschrift')?.addEventListener('click', async () => {
    const text = `Protokoll ${GESPRAECH_NAME[g.art]} vom ${formatDatum(p.am)} gelesen und besprochen.`;
    const chef = p.unterschriftChef || await unterschreibenLassen({ titel: 'Unterschrift Vorgesetzter', text, name: betrieb.inhaber || meinName() });
    if (!chef) return;
    const mau = p.unterschriftMa || await unterschreibenLassen({ titel: `Unterschrift ${m.name}`, text, name: m.name });
    const neu = protokollUnterschreiben(await neuLaden(), g.id, { chef, ma: mau || null });
    await speichereAkte(m, eigen, { gespraeche: neu.gespraeche });
    schliesseSheet(); toast('Unterschrieben', 'ok'); route({ scroll: window.scrollY });
  });
  s.querySelector('#gs-pdf')?.addEventListener('click', () => {
    pdfSheet({
      titel: `${GESPRAECH_NAME[g.art]} – Protokoll`, untertitel: m.name, kunde: null,
      erzeuge: async () => (await import('../pdf.js')).gespraechPdf({ betrieb, mitarbeiter: m, gespraech: g, fragen }),
    });
  });
}

export async function renderGespraeche() {
  const heute = heuteIso();
  const akten = (await store.list('mitarbeiter').catch(() => [])).filter((m) => !m._geloescht);
  const faellig = gespraecheFaellig(akten, heute);
  const geplant = akten.flatMap((m) => (m.gespraeche || []).filter((g) => g.status === 'geplant').map((g) => ({ m, g }))).sort((a, b) => a.g.datum.localeCompare(b.g.datum));
  const fertig = akten.flatMap((m) => (m.gespraeche || []).filter((g) => g.status === 'durchgefuehrt').map((g) => ({ m, g }))).sort((a, b) => String(b.g.protokoll?.am).localeCompare(String(a.g.protokoll?.am))).slice(0, 20);
  view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter' })}
    <h1 class="h1">🗣 Mitarbeitergespräche</h1>
    <p class="mute">Jahres-, Probezeit- und Feedbackgespräche mit Leitfaden. Der Mitarbeiter bereitet sich in der App vor; Protokoll mit Zielen und Unterschrift in der Mitarbeiterakte.</p>
    ${faellig.filter((f) => !f.geplant).length ? `<h2 class="h2">Fällig</h2><div class="karte" id="gs-faellig">${faellig.filter((f) => !f.geplant).map((f) => `<a class="zeile" href="#/mitarbeiter/${encodeURIComponent(f.m.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(f.m.name)}: ${esc(GESPRAECH_NAME[f.art])}</span><span class="zeile-sub">${esc(f.grund)} · ${esc(formatDatum(f.datum))}</span></span><span class="pfeil">›</span></a>`).join('')}</div>` : ''}
    ${geplant.length ? `<h2 class="h2">Geplant</h2><div class="karte">${geplant.map(({ m, g }) => `<a class="zeile" href="#/mitarbeiter/${encodeURIComponent(m.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}: ${esc(GESPRAECH_NAME[g.art])}${g.vorbereitung ? ' <span class="marke ok">vorbereitet</span>' : ''}</span><span class="zeile-sub">${esc(formatDatum(g.datum))}${g.uhrzeit ? ` ${esc(g.uhrzeit)} Uhr` : ''}</span></span><span class="pfeil">›</span></a>`).join('')}</div>` : ''}
    ${fertig.length ? `<h2 class="h2">Durchgeführt</h2><div class="karte">${fertig.map(({ m, g }) => `<a class="zeile" href="#/mitarbeiter/${encodeURIComponent(m.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}: ${esc(GESPRAECH_NAME[g.art])}</span><span class="zeile-sub">${esc(formatDatum(g.protokoll?.am))} · ${g.protokoll?.ziele.length || 0} Ziele</span></span><span class="pfeil">›</span></a>`).join('')}</div>` : ''}
    ${!faellig.length && !geplant.length && !fertig.length ? '<div class="leer"><div class="leer-icon">🗣</div><p>Noch keine Gespräche. Planen in der Mitarbeiterakte.</p></div>' : ''}
    <p class="mute klein">${esc(GESPRAECH_HINWEIS)}</p>`;
}

export async function renderWeiterbildung() {
  const heute = heuteIso();
  const st = renderWeiterbildung.stand ||= { jahr: Number(heute.slice(0, 4)) };
  const ma = (await store.list('mitarbeiter').catch(() => [])).filter((m) => !m._geloescht);
  const budget = betrieb.weiterbildungBudget?.[st.jahr] || 0;
  const j = weiterbildungJahr(ma, st.jahr, budget);
  const wuensche = ma.flatMap((m) => (m.schulungen || []).filter((s) => s.status === 'wunsch').map((s) => ({ m, s })));
  const jahre = [Number(heute.slice(0, 4)) + 1, Number(heute.slice(0, 4)), Number(heute.slice(0, 4)) - 1];
  const zeile = (m, s) => `<button type="button" class="zeile" data-ma="${esc(m.id)}" data-sch="${esc(s.id)}"><span class="aufgabe-icon" aria-hidden="true">${SCHULUNG_STATUS[s.status]?.icon || '🎓'}</span><span class="zeile-main"><span class="zeile-titel">${esc(s.titel)}</span><span class="zeile-sub">${esc([s.anbieter, s.von ? `${formatDatum(s.von)}${s.bis && s.bis !== s.von ? `–${formatDatum(s.bis)}` : ''}` : '', s.tage ? `${s.tage} Tag${s.tage === 1 ? '' : 'e'}` : '', s.kosten || s.reisekosten ? formatEuro((s.kosten || 0) + (s.reisekosten || 0)) : '', s.freistellung ? 'Freistellung' : '', SCHULUNG_STATUS[s.status]?.name].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></button>`;
  view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter' })}
    <h1 class="h1">🎓 Weiterbildungsplan</h1>
    <p class="mute">Schulungen je Mitarbeiter mit Termin, Kosten und Freistellung. Nach der Teilnahme landet der Nachweis automatisch bei den Qualifikationen (Arbeitsschutz). Mitarbeiter sehen ihre Schulungen in der App und können sich welche wünschen.</p>
    <div class="segment" role="radiogroup" aria-label="Jahr">${jahre.map((x) => `<label><input type="radio" name="jahr" value="${x}" ${x === st.jahr ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div>
    <div class="kacheln" style="margin-top:12px"><div class="kachel"><span class="kachel-titel">Kosten ${st.jahr}</span><b>${esc(formatEuro(j.kosten))}</b></div><button type="button" class="kachel" id="wb-budget"><span class="kachel-titel">Budget</span><b>${budget ? esc(formatEuro(budget)) : '–'}</b><span class="kachel-sub">${j.rest !== null ? `${j.ueber ? 'überschritten um' : 'frei'} ${esc(formatEuro(Math.abs(j.rest)))}` : 'festlegen'}</span></button><div class="kachel"><span class="kachel-titel">Schulungstage</span><b>${j.tage}</b></div></div>
    <button type="button" class="btn block" id="wb-neu" style="margin-top:10px">＋ Schulung planen</button>
    ${wuensche.length ? `<h2 class="h2">💭 Wünsche aus dem Team <small>${wuensche.length}</small></h2><div class="karte" id="wb-wuensche">${wuensche.map(({ m, s }) => zeile(m, s).replace('<span class="zeile-titel">', `<span class="zeile-titel">${esc(m.name)}: `)).join('')}</div>` : ''}
    ${j.je.filter((x) => x.anzahl || (x.m.schulungen || []).some((s) => s.status !== 'wunsch' && String(s.von || s.erledigtAm || '').startsWith(`${st.jahr}-`))).map((x) => `<h2 class="h2">${esc(x.m.name)} <small>${x.anzahl} · ${esc(formatEuro(x.kosten))}</small></h2><div class="karte">${(x.m.schulungen || []).filter((s) => s.status !== 'wunsch' && String(s.von || s.erledigtAm || '').startsWith(`${st.jahr}-`)).sort((a, b) => String(a.von).localeCompare(String(b.von))).map((s) => zeile(x.m, s)).join('')}</div>`).join('') || '<p class="mute" style="margin-top:12px">Für dieses Jahr ist noch nichts geplant.</p>'}
    <div class="stack" style="margin-top:12px"><button type="button" class="btn sekundaer block" id="wb-csv">⤓ Plan als CSV</button><button type="button" class="btn sekundaer block" id="wb-pdf">📄 Plan als PDF</button></div>
    <p class="mute klein">${esc(WEITERBILDUNG_HINWEIS)}</p>`;
  view.querySelectorAll('[name="jahr"]').forEach((r) => r.addEventListener('change', () => { st.jahr = Number(r.value); route(); }));
  view.querySelector('#wb-neu').addEventListener('click', () => schulungSheet(ma, null, null));
  view.querySelectorAll('[data-sch]').forEach((b) => b.addEventListener('click', () => {
    const m = ma.find((x) => x.id === b.dataset.ma);
    schulungSheet(ma, m, (m.schulungen || []).find((s) => s.id === b.dataset.sch));
  }));
  view.querySelector('#wb-budget').addEventListener('click', async () => {
    const w = window.prompt(`Weiterbildungsbudget ${st.jahr} (€):`, budget ? String(budget).replace('.', ',') : '');
    if (w === null) return;
    const n = Number(String(w).replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) { toast('Bitte eine Zahl eingeben.', 'fehler'); return; }
    await speichereBetrieb({ weiterbildungBudget: { ...(betrieb.weiterbildungBudget || {}), [st.jahr]: Math.round(n * 100) / 100 } });
    route();
  });
  view.querySelector('#wb-csv').addEventListener('click', () => plattform.speichere(new Blob([`\ufeff${weiterbildungCsv(ma, st.jahr)}`], { type: 'text/csv;charset=utf-8' }), `Weiterbildung_${st.jahr}.csv`));
  view.querySelector('#wb-pdf').addEventListener('click', () => pdfSheet({
    titel: 'Weiterbildungsplan', untertitel: String(st.jahr), kunde: null,
    erzeuge: async () => (await import('../pdf.js')).tabellePdf({
      betrieb, titel: `Weiterbildungsplan ${st.jahr}`, untertitel: `Kosten ${formatEuro(j.kosten)}${budget ? ` · Budget ${formatEuro(budget)}` : ''} · ${j.tage} Schulungstage`,
      kopf: ['Mitarbeiter', 'Schulung', 'Anbieter', 'Termin', 'Tage', 'Kosten', 'Status'],
      zeilen: ma.flatMap((m) => (m.schulungen || []).filter((s) => s.status !== 'wunsch' && s.status !== 'abgesagt' && String(s.von || s.erledigtAm || '').startsWith(`${st.jahr}-`)).map((s) => [m.name, s.titel, s.anbieter || '', s.von ? `${formatDatum(s.von)}${s.bis && s.bis !== s.von ? ` – ${formatDatum(s.bis)}` : ''}` : '', String(s.tage || ''), formatEuro((s.kosten || 0) + (s.reisekosten || 0)), SCHULUNG_STATUS[s.status]?.name || ''])),
      spalten: { 4: { halign: 'right' }, 5: { halign: 'right' } }, hinweis: WEITERBILDUNG_HINWEIS, dateiname: `Weiterbildungsplan_${st.jahr}.pdf`,
    }),
  }));
}

function schulungSheet(ma, m, s) {
  const x = s || { status: 'geplant' };
  const aktiv = ma.filter((y) => !y.austrittsdatum || y.austrittsdatum >= heuteIso());
  const sh = sheet(`<h3>🎓 ${s ? esc(s.titel) : 'Schulung planen'}</h3>
    <form id="sch-f" class="stack">
      ${m ? `<p class="mute" style="margin-top:-8px">${esc(m.name)}</p>` : `<label class="feld"><span>Mitarbeiter</span><select name="maId" required>${aktiv.map((y) => `<option value="${esc(y.id)}">${esc(y.name)}</option>`).join('')}</select></label>`}
      <div class="reihe"><label class="feld"><span>Schulung</span><input name="titel" required maxlength="120" value="${esc(x.titel || '')}" placeholder="z. B. Wallbox-Fachkraft"></label><label class="feld"><span>Anbieter</span><input name="anbieter" maxlength="120" value="${esc(x.anbieter || '')}" placeholder="z. B. HWK, Hersteller"></label></div>
      <label class="feld"><span>Nachweis bei den Qualifikationen als</span><select name="art"><option value="">Sonstiger Nachweis (Titel der Schulung)</option>${Object.entries(QUALI_ARTEN).filter(([k]) => k !== 'sonstiges').map(([k, q]) => `<option value="${k}" ${x.art === k ? 'selected' : ''}>${esc(q.titel)}</option>`).join('')}</select></label>
      <div class="reihe"><label class="feld"><span>von</span><input type="date" name="von" value="${esc(x.von || '')}"></label><label class="feld"><span>bis</span><input type="date" name="bis" value="${esc(x.bis || '')}"></label></div>
      <label class="feld"><span>Ort</span><input name="ort" maxlength="120" value="${esc(x.ort || '')}"></label>
      <div class="reihe"><label class="feld"><span>Kursgebühr (€)</span><input name="kosten" inputmode="decimal" value="${x.kosten ? esc(String(x.kosten).replace('.', ',')) : ''}"></label><label class="feld"><span>Reise/Hotel (€)</span><input name="reisekosten" inputmode="decimal" value="${x.reisekosten ? esc(String(x.reisekosten).replace('.', ',')) : ''}"></label></div>
      <div class="reihe"><label class="feld"><span>Status</span><select name="status">${Object.entries(SCHULUNG_STATUS).filter(([k]) => k !== 'erledigt' || x.status === 'erledigt').map(([k, v]) => `<option value="${k}" ${x.status === k ? 'selected' : ''}>${v.icon} ${esc(v.name)}</option>`).join('')}</select></label><label class="feld"><span>Gültig (Monate, 0 = unbefristet)</span><input name="gueltigMonate" type="number" min="0" max="120" value="${esc(String(x.gueltigMonate || ''))}"></label></div>
      <label class="check"><input type="checkbox" name="freistellung" ${x.freistellung ? 'checked' : ''}> Bezahlte Freistellung (Arbeitszeit)</label>
      <label class="feld"><span>Notiz</span><input name="notiz" maxlength="500" value="${esc(x.notiz || '')}"></label>
      <button class="btn block" type="submit">Speichern</button>
      ${s && s.status !== 'erledigt' && s.status !== 'wunsch' ? '<button type="button" class="btn sekundaer block" id="sch-fertig">🎓 Teilnahme bestätigen → Nachweis</button>' : ''}
      ${s?.status === 'erledigt' ? `<p class="mute klein">✓ Teilgenommen am ${esc(formatDatum(s.erledigtAm))} – Nachweis bei den Qualifikationen.</p>` : ''}
      ${s ? '<button type="button" class="btn gefahr block" id="sch-weg">Löschen</button>' : ''}
      <p class="mute klein">${esc(WEITERBILDUNG_HINWEIS)}</p>
    </form>`);
  const speichere = async (fn) => {
    const maId = m?.id || sh.querySelector('[name="maId"]').value;
    const akt = await store.get('mitarbeiter', maId);
    const neu = fn(akt);
    await store.put('mitarbeiter', neu);
    await spiegleUrlaub(neu);
    return neu;
  };
  sh.querySelector('#sch-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      const neuS = schulungAusEingabe({ ...d, freistellung: !!d.freistellung }, { alt: s, id: uid() });
      await speichere((akt) => ({ ...akt, schulungen: [...(akt.schulungen || []).filter((y) => y.id !== neuS.id), neuS].slice(-100) }));
      schliesseSheet(); toast('Gespeichert', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  sh.querySelector('#sch-fertig')?.addEventListener('click', async () => {
    const datum = window.prompt('Teilgenommen am (JJJJ-MM-TT):', s.bis || s.von || heuteIso());
    if (!datum) return;
    try {
      await speichere((akt) => schulungAbschliessen(akt, s.id, { datum, idFn: uid }));
      schliesseSheet(); toast('Nachweis eingetragen', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  sh.querySelector('#sch-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Schulung löschen?', { ja: 'Löschen' }))) return;
    await speichere((akt) => ({ ...akt, schulungen: (akt.schulungen || []).filter((y) => y.id !== s.id) }));
    schliesseSheet(); route({ scroll: window.scrollY });
  });
}

export async function renderWochenzettel() {
  const heute = heuteIso();
  const [alle, zeiten] = await Promise.all([mitAkte(await tafel.mitarbeiter().catch(() => [])), zeitQuelle.liste().catch(() => [])]);
  const akten = Object.fromEntries((await store.list('mitarbeiter').catch(() => [])).map((a) => [a.id, a]));
  const ma = alle.filter((m) => !m.ausgeschieden).map((m) => ({ ...m, wochenzettel: akten[m.id]?.wochenzettel || {}, eintrittsdatum: akten[m.id]?.eintrittsdatum || m.eintrittsdatum || '' }));
  const offen = offeneWochenzettel({ mitarbeiter: ma, zeiten, heute, wochen: 4 });
  const chip = (w) => `<button type="button" class="wz-chip wz-${w.status}" data-ma="${esc(w.maId)}" data-woche="${esc(w.montag)}" title="${esc(WZ_STATUS[w.status])}">KW ${w.kw}<small>${w.status === 'leer' ? '–' : esc(stundenText(w.minuten))}</small></button>`;
  view.innerHTML = `${kopf({ zurueck: '#/team' })}
    <h1 class="h1">✍️ Wochenzettel</h1>
    <p class="mute">Die Monteure bestätigen ihre Stunden der Woche in der App mit Unterschrift (ab Freitag). Hier siehst du, wer noch offen ist und ob nach der Bestätigung etwas geändert wurde.</p>
    ${zeitQuelle.eigen ? '' : '<p class="hinweis-band">Wochenzettel bestätigen geht nur mit der eigenen Zeiterfassung der Mitarbeiter-App, nicht mit Werkora-Zeiten.</p>'}
    ${offen.length ? `<p class="hinweis-band">${offen.length} Mitarbeiter mit offenen Wochenzetteln.</p>${teamZugangMoeglich() ? '<button type="button" class="btn block" id="wz-erinnern">🔔 Erinnern (Push an die Mitarbeiter)</button>' : ''}` : '<p class="hinweis-band ok">✓ Alle Wochenzettel der letzten Wochen sind bestätigt.</p>'}
    <div class="wz-legende klein mute" style="margin:10px 0"><span class="wz-chip wz-bestaetigt">bestätigt</span> <span class="wz-chip wz-offen">offen</span> <span class="wz-chip wz-geaendert">geändert</span></div>
    ${ma.map((m) => { const s = wochenzettelStand(m, zeiten, { heute, wochen: 6 }); return `<div class="karte wz-karte" style="padding:10px 12px;margin-bottom:8px"><b>${esc(m.name)}</b><div class="wz-reihe">${s.map((w) => chip({ ...w, maId: m.id })).join('')}</div></div>`; }).join('') || '<p class="mute">Noch keine Mitarbeiter.</p>'}
    <p class="mute klein">Die Unterschrift liegt als Notiz in der Personalakte, dazu ein Vermerk mit Stunden und Prüfwert. Ändert jemand danach eine Zeit, steht die Woche auf „geändert“ und muss neu bestätigt werden.</p>`;
  view.querySelector('#wz-erinnern')?.addEventListener('click', () => {
    pushMelde('einplanung', { titel: '✍️ Wochenzettel bestätigen', text: 'Bitte deine Stunden der Woche prüfen und unterschreiben.', url: '#/zeiten', mitarbeiterIds: offen.map((x) => x.m.id) });
    toast(`Erinnerung an ${offen.length} Mitarbeiter geschickt`, 'ok');
  });
  view.querySelectorAll('.wz-chip[data-ma]').forEach((b) => b.addEventListener('click', async () => {
    const m = ma.find((x) => x.id === b.dataset.ma);
    const w = wochenzettelStand(m, zeiten, { heute, wochen: 8 }).find((x) => x.montag === b.dataset.woche);
    if (!w) return;
    const nachweis = w.vermerk ? await store.get('akte', `wz-${m.id}-${w.montag}`).catch(() => null) : null;
    sheet(`<h3>✍️ ${esc(m.name)} · KW ${w.kw}/${w.jahr}</h3>
      <p class="mute" style="margin-top:-8px">${esc(formatDatum(w.montag))} – ${esc(formatDatum(w.bis))} · ${esc(WZ_STATUS[w.status])}</p>
      <div class="karte">${w.tage.map((t) => `<div class="lohn-zeile"><span>${esc(new Date(`${t.datum}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short' }))} ${esc(formatDatum(t.datum))}</span><b>${esc(stundenText(t.minuten))}</b></div>`).join('') || '<p class="mute">Keine Zeiten.</p>'}<div class="lohn-zeile"><span><b>Woche</b></span><b>${esc(stundenText(w.minuten))}</b></div></div>
      ${w.vermerk ? `<p class="klein">Bestätigt am ${esc(formatDatum(String(w.vermerk.am).slice(0, 10)))} von ${esc(w.vermerk.name || m.name)} mit ${esc(stundenText(w.vermerk.minuten))}</p>${w.status === 'geaendert' ? '<p class="hinweis-band">Seit der Bestätigung wurden Zeiten geändert – bitte neu bestätigen lassen.</p>' : ''}` : ''}
      ${nachweis?.wochenzettel?.unterschrift?.bild ? `<img src="${esc(nachweis.wochenzettel.unterschrift.bild)}" alt="Unterschrift" class="wz-unterschrift">` : ''}
      <a class="btn sekundaer block" href="#/team/zeiten/${esc(w.montag)}" style="margin-top:10px">Zeiten der Woche ansehen</a>`);
  }));
}

export async function renderBetriebsurlaub() {
  const heute = heuteIso();
  const land = betrieb.bundesland || 'NW';
  const st = renderBetriebsurlaub.stand ||= { jahr: Number(heute.slice(0, 4)) };
  const liste = [...(betrieb.betriebsurlaub || [])].sort((a, b) => a.von.localeCompare(b.von));
  const kommend = liste.filter((b) => b.bis >= heute);
  const vorbei = liste.filter((b) => b.bis < heute).reverse().slice(0, 5);
  const bt = brueckentage(st.jahr, land);
  const projekte = await store.list('projekte').catch(() => []);
  const termine = projekte.filter((p) => !p._geloescht).flatMap((p) => (p.termine || []).map((t) => ({ ...t, projekt: p })));
  const konflikte = termineImBetriebsurlaub(termine.filter((t) => String(t.datum) >= heute), kommend);
  const zeile = (b) => `<button type="button" class="zeile" data-bu="${esc(b.id)}"><span class="aufgabe-icon" aria-hidden="true">🏖</span><span class="zeile-main"><span class="zeile-titel">${esc(b.titel)}</span><span class="zeile-sub">${esc(formatDatum(b.von))} – ${esc(formatDatum(b.bis))} · ${betriebsurlaubTage(b, { land })} Arbeitstage${b.urlaubAbziehen ? ' · vom Urlaub abgezogen' : ' · ohne Urlaubsabzug'}</span></span><span class="pfeil">›</span></button>`;
  view.innerHTML = `${kopf({ zurueck: '#/team' })}
    <h1 class="h1">🏖 Betriebsurlaub & Brückentage</h1>
    <p class="mute">Betriebsferien planen: Der Urlaub wird bei allen Mitarbeitern eingetragen und abgezogen, die Plantafel zeigt alle als abwesend. Dazu fertige Hinweistexte für Kunden und Vorschläge für Brückentage.</p>
    <button type="button" class="btn block" id="bu-neu">＋ Betriebsurlaub planen</button>
    ${konflikte.length ? `<p class="hinweis-band" style="margin-top:12px">⚠️ ${konflikte.length} Termin${konflikte.length === 1 ? '' : 'e'} im Betriebsurlaub: ${konflikte.slice(0, 5).map((k) => `<a href="#/projekt/${esc(k.termin.projekt.id)}">${esc(formatDatum(k.termin.datum))} ${esc(anzeigeTitel(k.termin.projekt))}</a>`).join(', ')}</p>` : ''}
    ${kommend.length ? `<h2 class="h2">Geplant</h2><div class="karte">${kommend.map(zeile).join('')}</div>` : '<p class="mute" style="margin-top:12px">Kein Betriebsurlaub geplant.</p>'}
    ${vorbei.length ? `<details style="margin-top:10px"><summary class="mute">Vergangen</summary><div class="karte">${vorbei.map(zeile).join('')}</div></details>` : ''}
    <h2 class="h2">🌉 Brückentage ${st.jahr} <small>${esc(BUNDESLAENDER.find(([k]) => k === land)?.[1] || land)}</small></h2>
    <div class="segment" role="radiogroup" aria-label="Jahr">${[Number(heute.slice(0, 4)), Number(heute.slice(0, 4)) + 1].map((j) => `<label><input type="radio" name="jahr" value="${j}" ${j === st.jahr ? 'checked' : ''}><span>${j}</span></label>`).join('')}</div>
    <div class="karte" style="margin-top:8px">${bt.map((b) => `<button type="button" class="zeile" data-bt="${esc(b.von)}|${esc(b.bis)}" ${b.bis < heute ? 'disabled' : ''}><span class="zeile-main"><span class="zeile-titel">${esc(b.text)}</span><span class="zeile-sub">frei ${esc(formatDatum(b.ab))} – ${esc(formatDatum(b.bisFrei))}</span></span><span class="marke ${b.effizienz >= 4 ? 'ok' : ''}">×${esc(formatMenge(b.effizienz))}</span></button>`).join('') || '<p class="mute">Keine Brückentage gefunden.</p>'}</div>
    <p class="mute klein">Antippen übernimmt den Brückentag als Betriebsurlaub. ${esc(BU_HINWEIS)}</p>`;
  view.querySelectorAll('[name="jahr"]').forEach((r) => r.addEventListener('change', () => { st.jahr = Number(r.value); route(); }));
  view.querySelector('#bu-neu').addEventListener('click', () => betriebsurlaubSheet(null));
  view.querySelectorAll('[data-bu]').forEach((b) => b.addEventListener('click', () => betriebsurlaubSheet(liste.find((x) => x.id === b.dataset.bu))));
  view.querySelectorAll('[data-bt]').forEach((b) => b.addEventListener('click', () => { const [von, bis] = b.dataset.bt.split('|'); betriebsurlaubSheet(null, { von, bis, titel: 'Brückentag' }); }));
}

async function betriebsurlaubAnwenden(bu, { entfernen = false } = {}) {
  const [alle, akten] = await Promise.all([tafel.mitarbeiter().catch(() => []), store.list('mitarbeiter').catch(() => [])]);
  const byId = Object.fromEntries(akten.map((a) => [a.id, a]));
  const ids = new Set([...alle.map((m) => m.id), ...akten.filter((a) => !a._geloescht && !a.nurAkte).map((a) => a.id)]);
  let n = 0;
  for (const id of ids) {
    const eigen = byId[id] || null;
    const basis = alle.find((m) => m.id === id) || {};
    const m = { ...(eigen || {}), ...basis, abwesenheiten: eigen?.abwesenheiten || basis.abwesenheiten || [], eintrittsdatum: eigen?.eintrittsdatum || basis.eintrittsdatum || '', austrittsdatum: eigen?.austrittsdatum || basis.austrittsdatum || '' };
    if (m._geloescht || (m.austrittsdatum && m.austrittsdatum < bu.von)) continue;
    const neu = entfernen ? betriebsurlaubAusAkte(m, bu.id) : betriebsurlaubInAkte(m, bu);
    if (JSON.stringify(neu.abwesenheiten) === JSON.stringify(m.abwesenheiten)) continue;
    await speichereAkte(m, eigen, { abwesenheiten: neu.abwesenheiten });
    n++;
  }
  return n;
}

function betriebsurlaubSheet(bu, vorlage = {}) {
  const x = bu || { urlaubAbziehen: true, ...vorlage };
  const s = sheet(`<h3>🏖 ${bu ? esc(bu.titel) : 'Betriebsurlaub planen'}</h3>
    <form id="bu-f" class="stack">
      <label class="feld"><span>Bezeichnung</span><input name="titel" maxlength="80" value="${esc(x.titel || 'Betriebsurlaub')}"></label>
      <div class="reihe"><label class="feld"><span>von</span><input type="date" name="von" required value="${esc(x.von || '')}"></label><label class="feld"><span>bis</span><input type="date" name="bis" required value="${esc(x.bis || '')}"></label></div>
      <label class="check"><input type="checkbox" name="urlaubAbziehen" ${x.urlaubAbziehen !== false ? 'checked' : ''}> Bei allen Mitarbeitern als Urlaub eintragen und abziehen</label>
      <label class="feld"><span>Notdienst / Erreichbarkeit (für den Kundentext)</span><input name="notdienst" maxlength="200" value="${esc(x.notdienst || '')}" placeholder="z. B. 0171 1234567"></label>
      <label class="feld"><span>Notiz</span><input name="notiz" maxlength="500" value="${esc(x.notiz || '')}"></label>
      <p id="bu-tage" class="mute klein"></p>
      <button class="btn block" type="submit">Speichern${bu ? '' : ' und eintragen'}</button>
      ${bu ? '<button type="button" class="btn sekundaer block" id="bu-texte">✉️ Hinweistexte für Kunden</button><button type="button" class="btn gefahr block" id="bu-weg">Löschen (Urlaub wieder austragen)</button>' : ''}
      <p class="mute klein">${esc(BU_HINWEIS)}</p>
    </form>`);
  const f = s.querySelector('#bu-f');
  const tage = () => { const d = formularDaten(f); try { const b = betriebsurlaubAusEingabe(d, { id: 'x' }); s.querySelector('#bu-tage').textContent = `${betriebsurlaubTage(b, { land: betrieb.bundesland || 'NW' })} Arbeitstage (ohne Wochenende und Feiertage)`; } catch { s.querySelector('#bu-tage').textContent = ''; } };
  f.addEventListener('input', tage);
  tage();
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const neu = betriebsurlaubAusEingabe(formularDaten(ev.target), { id: bu?.id || uid(), alt: bu || {} });
      const andere = (betrieb.betriebsurlaub || []).filter((b) => b.id !== neu.id);
      if (andere.length >= MAX_BETRIEBSURLAUB) throw new Error('Zu viele Einträge – bitte alte löschen.');
      await speichereBetrieb({ betriebsurlaub: [...andere, neu].sort((a, b) => a.von.localeCompare(b.von)) });
      const n = await betriebsurlaubAnwenden(neu);
      schliesseSheet();
      toast(neu.urlaubAbziehen ? `Gespeichert – bei ${n} Mitarbeiter${n === 1 ? '' : 'n'} eingetragen` : 'Gespeichert', 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#bu-texte')?.addEventListener('click', () => betriebsurlaubTexteSheet(bu));
  s.querySelector('#bu-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`„${bu.titel}“ löschen und den Urlaub bei allen wieder austragen?`, { ja: 'Löschen' }))) return;
    try {
      await speichereBetrieb({ betriebsurlaub: (betrieb.betriebsurlaub || []).filter((b) => b.id !== bu.id) });
      await betriebsurlaubAnwenden(bu, { entfernen: true });
      schliesseSheet(); toast('Gelöscht', 'ok'); route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function betriebsurlaubTexteSheet(bu) {
  const s = sheet(`<h3>✉️ Hinweistexte</h3>
    ${Object.entries(BU_TEXT_ARTEN).map(([k, t]) => `<div class="label">${esc(t)}</div><textarea class="bu-text" rows="${k === 'mail' ? 9 : 3}" readonly>${esc(betriebsurlaubText(bu, { art: k, betrieb }))}</textarea><button type="button" class="btn sekundaer klein" data-kopie="${k}" style="margin:4px 0 12px">📋 Kopieren</button>`).join('')}
    ${mail.verfuegbar ? '<a class="btn block" href="#/serienmail">📣 Als Serien-Mail (Service-Info) an Kunden</a>' : ''}`);
  s.querySelectorAll('[data-kopie]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(betriebsurlaubText(bu, { art: b.dataset.kopie, betrieb })); toast('Kopiert', 'ok'); } catch { toast('Bitte den Text markieren und kopieren.'); }
  }));
}

export async function renderUrlaubskalender() {
  const heute = heuteIso();
  const land = betrieb.bundesland || 'NW';
  const st = renderUrlaubskalender.stand ||= { monat: heute.slice(0, 7) };
  const [j, m] = st.monat.split('-').map(Number);
  const von = `${st.monat}-01`;
  const bis = `${st.monat}-${String(new Date(Date.UTC(j, m, 0)).getUTCDate()).padStart(2, '0')}`;
  const ma = await alleMitarbeiterR16();
  const antraege = (await store.list('urlaubsantraege').catch(() => [])).filter((a) => a.status === 'offen' && !a.krank && a.art !== 'krank' && a.bis >= von && a.von <= bis);
  const kal = urlaubskalender(ma, { von, bis, land, betriebsurlaub: betrieb.betriebsurlaub || [] });
  const regel = mbRegel(betrieb.mindestbesetzung || {});
  const luecken = besetzungsLuecken(ma, regel, { von, bis, land, betriebsurlaub: betrieb.betriebsurlaub || [] });
  const lSet = new Set(luecken.map((l) => l.tag));
  const offenSet = new Set(antraege.flatMap((a) => kal.tage.filter((t) => t.tag >= a.von && t.tag <= a.bis).map((t) => `${a.mitarbeiterId}|${t.tag}`)));
  const monatName = new Date(Date.UTC(j, m - 1, 1)).toLocaleDateString('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const verschieben = (n) => { const d = new Date(Date.UTC(j, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
  const wt = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  view.innerHTML = `${kopf({ zurueck: '#/team' })}
    <h1 class="h1">👥 Urlaubskalender</h1>
    <p class="mute">Alle Mitarbeiter auf einen Blick: Urlaub, Krankheit, Berufsschule und Betriebsurlaub. Mit der Mindestbesetzung warnt die App, wenn zu wenige Leute (oder keine Elektrofachkraft) da sind – auch schon beim Genehmigen eines Urlaubsantrags.</p>
    <div class="uk-nav"><button type="button" class="btn sekundaer klein" id="uk-zurueck" aria-label="Vormonat">‹</button><b id="uk-monat">${esc(monatName)}</b><button type="button" class="btn sekundaer klein" id="uk-vor" aria-label="Nächster Monat">›</button></div>
    ${regelAktiv(regel) ? (luecken.length ? `<p class="hinweis-band" id="uk-luecken">⚠️ ${esc(lueckenText(luecken, 6))}</p>` : '<p class="hinweis-band ok" id="uk-luecken">✓ Mindestbesetzung an allen Arbeitstagen erreicht.</p>') : ''}
    <div class="tabelle-scroll"><table class="uk-tabelle" id="uk-tabelle"><thead><tr><th></th>${kal.tage.map((t) => `<th class="${t.arbeitstag ? '' : 'uk-frei'} ${lSet.has(t.tag) ? 'uk-luecke' : ''}" title="${esc(t.feiertag)}">${wt[new Date(`${t.tag}T00:00:00Z`).getUTCDay()]}<br>${Number(t.tag.slice(8))}</th>`).join('')}</tr></thead>
    <tbody>${kal.zeilen.map((z) => `<tr><th>${esc(z.m.name || '')}</th>${kal.tage.map((t) => { const art = z.tage[t.tag]; const offen = offenSet.has(`${z.m.id}|${t.tag}`); return `<td class="${t.arbeitstag ? '' : 'uk-frei'} ${art ? `uk-${esc(art)}` : ''} ${offen && !art ? 'uk-antrag' : ''}">${art && art !== 'aus' ? esc(KAL_ARTEN[art]?.kurz || '') : offen ? '?' : ''}</td>`; }).join('')}</tr>`).join('') || `<tr><td colspan="${kal.tage.length + 1}" class="mute">Noch keine Mitarbeiter.</td></tr>`}</tbody></table></div>
    <p class="mute klein">${Object.entries(KAL_ARTEN).map(([k, a]) => `<span class="uk-legende uk-${k}">${esc(a.kurz)}</span> ${esc(a.name)}`).join(' · ')} · <span class="uk-legende uk-antrag">?</span> Antrag offen</p>
    <h2 class="h2">Mindestbesetzung</h2>
    <form id="mb-form" class="karte" style="padding:12px">
      <label class="feld"><span>Mindestens anwesend (Arbeitstage)</span><input name="gesamt" type="number" min="0" max="99" value="${esc(regel.gesamt || '')}" placeholder="z. B. 2"></label>
      ${MB_QUALIS.map((q) => { const r = regel.qualis.find((x) => x.art === q); return `<label class="feld"><span>davon mit „${esc(qualiTitel(q))}“</span><input name="q-${q}" type="number" min="0" max="99" value="${esc(r?.anzahl || '')}"></label>`; }).join('')}
      <button class="btn block" type="submit">Speichern</button>
      <p class="mute klein">${esc(MB_HINWEIS)} Qualifikationen kommen aus den Nachweisen im Arbeitsschutz.</p>
    </form>`;
  view.querySelector('#uk-zurueck').addEventListener('click', () => { st.monat = verschieben(-1); route(); });
  view.querySelector('#uk-vor').addEventListener('click', () => { st.monat = verschieben(1); route(); });
  view.querySelector('#mb-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const neu = mbRegel({ gesamt: f.gesamt.value, qualis: MB_QUALIS.map((q) => ({ art: q, anzahl: f[`q-${q}`].value })) });
    await speichereBetrieb({ mindestbesetzung: neu });
    toast('Mindestbesetzung gespeichert', 'ok');
    route({ scroll: window.scrollY });
  });
}

export async function renderFehlzeiten() {
  // Lazy Loading (Runde 36)
  const { fehlzeiten, fehlzeitenCsv, FEHLZEITEN_HINWEIS } = await import('../fehlzeiten.js');
  if (mitarbeiterModus) { view.innerHTML = `${kopf()}<p class="leer">Nur für Chef und Büro.</p>`; return; }
  const heute = heuteIso();
  const st = renderFehlzeiten.stand ||= { jahr: Number(heute.slice(0, 4)) };
  const ma = await alleMitarbeiterR16();
  const a = fehlzeiten(ma, { jahr: st.jahr, land: betrieb.bundesland || 'NW', heute });
  const MON = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const maxQ = Math.max(1, ...a.gesamt.monate.map((m) => m.quote));
  view.innerHTML = `${kopf({ zurueck: '#/profil/team' })}
    <h1 class="h1">📉 Fehlzeiten</h1>
    <p class="mute">Krankheitstage und Urlaub aus den Abwesenheiten in der Mitarbeiterakte (Arbeitstage, ohne Feiertage), Krankenquote je Monat, Hinweise zu 6 Wochen und BEM.</p>
    <div class="segment" role="radiogroup" aria-label="Jahr">${[st.jahr - 1, st.jahr, ...(st.jahr < Number(heute.slice(0, 4)) ? [st.jahr + 1] : [])].map((y) => `<label><input type="radio" name="fz-jahr" value="${y}" ${y === st.jahr ? 'checked' : ''}><span>${y}</span></label>`).join('')}</div>
    <div class="kacheln" style="margin-top:10px">
      <div class="kachel"><span class="kachel-titel">Krankenquote</span><b id="fz-quote">${esc(formatMenge(a.gesamt.quote))} %</b><small class="mute">${esc(formatMenge(a.gesamt.krankTage))} von ${a.gesamt.sollTage} Arbeitstagen</small></div>
      <div class="kachel"><span class="kachel-titel">Mitarbeiter</span><b>${a.mitarbeiter.length}</b><small class="mute">bis ${esc(formatDatum(a.bis))}</small></div>
      <div class="kachel"><span class="kachel-titel">Hinweise</span><b class="${a.hinweise.length ? 'rot' : ''}">${a.hinweise.length}</b><small class="mute">6 Wochen, BEM, Kurzerkrankungen</small></div>
    </div>
    ${a.hinweise.length ? `<div class="karte" id="fz-hinweise">${a.hinweise.map((h) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${h.art === 'bem' ? '🤝' : h.art === 'efzg' ? '⏳' : '🗣'} ${esc(h.text)}</span></span></div>`).join('')}</div>` : ''}
    <div class="bwa-balken fz-balken" aria-hidden="true">${a.gesamt.monate.map((m, i) => `<div class="bwa-monat"><div class="bwa-saeulen"><span class="bwa-k" style="height:${Math.round((m.quote / maxQ) * 100)}%"></span></div><small>${MON[i]}</small></div>`).join('')}</div>
    <div class="tabelle-scroll"><table class="tabelle" id="fz-tabelle"><thead><tr><th>Mitarbeiter</th><th>Krank</th><th>Quote</th><th>Fälle</th><th>≤3 T</th><th>Urlaub</th>${MON.map((m) => `<th>${m}</th>`).join('')}</tr></thead><tbody>
      ${a.mitarbeiter.map((x) => `<tr><th>${esc(x.name)}${x.bem ? ' <span class="marke rot">BEM</span>' : ''}</th><td>${esc(formatMenge(x.krankTage))}</td><td>${esc(formatMenge(x.quote))} %</td><td>${x.faelle}</td><td>${x.kurz}</td><td>${esc(formatMenge(x.urlaubTage))}</td>${x.monate.map((m) => `<td>${m.krank ? esc(formatMenge(m.krank)) : ''}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div>
    <div class="reihe" style="margin-top:10px"><button type="button" class="btn sekundaer" id="fz-csv">CSV</button><button type="button" class="btn sekundaer" id="fz-pdf">PDF fürs Steuerbüro</button></div>
    <p class="mute klein">${esc(FEHLZEITEN_HINWEIS)}</p>`;
  view.querySelectorAll('[name="fz-jahr"]').forEach((r) => r.addEventListener('change', () => { st.jahr = Number(r.value); route(); }));
  view.querySelector('#fz-csv').addEventListener('click', () => plattform.speichere(new Blob([fehlzeitenCsv(a)], { type: 'text/csv;charset=utf-8' }), `Fehlzeiten_${st.jahr}.csv`));
  view.querySelector('#fz-pdf').addEventListener('click', () => pdfSheet({
    titel: 'Fehlzeiten', untertitel: String(st.jahr), kunde: null,
    erzeuge: async () => (await import('../pdf.js')).tabellePdf({
      betrieb, titel: `Fehlzeiten ${st.jahr}`, untertitel: `Arbeitstage ohne Feiertage, Stand ${formatDatum(a.bis)}`,
      kopf: ['Mitarbeiter', 'Soll-AT', 'Krank', 'Quote', 'Fälle', 'Urlaub', ...MON],
      zeilen: a.mitarbeiter.map((x) => [x.name, String(x.sollTage), formatMenge(x.krankTage), `${formatMenge(x.quote)} %`, String(x.faelle), formatMenge(x.urlaubTage), ...x.monate.map((m) => (m.krank ? formatMenge(m.krank) : ''))]),
      fuss: [`Gesamt: ${formatMenge(a.gesamt.krankTage)} Krankheitstage von ${a.gesamt.sollTage} Arbeitstagen – Krankenquote ${formatMenge(a.gesamt.quote)} %`],
      hinweis: FEHLZEITEN_HINWEIS, dateiname: `Fehlzeiten_${st.jahr}.pdf`,
    }),
  }));
}

export async function renderPraemien() {
  // Lazy Loading (Runde 36)
  const { praemienRegeln, praemienAusEingabe, praemienMonat, praemienCsv, PRAEMIEN_ARTEN, PRAEMIEN_HINWEIS } = await import('../praemien.js');
  if (mitarbeiterModus) { view.innerHTML = `${kopf()}<p class="leer">Nur für Chef und Büro.</p>`; return; }
  const heute = heuteIso();
  const st = renderPraemien.stand ||= { monat: heute.slice(0, 7) };
  const regeln = praemienRegeln(betrieb);
  const [projekte, zeiten, termine, mitarbeiter] = await Promise.all([store.list('projekte'), zeitQuelle.liste().catch(() => []), tafel.termine().catch(() => []), alleMitarbeiterR16().catch(() => [])]);
  const a = praemienMonat({ projekte: projekte.filter((p) => !p._geloescht), zeiten, termine, mitarbeiter, regeln, monat: st.monat });
  const monate = Array.from({ length: 12 }, (_, i) => { const d = new Date(`${heute.slice(0, 7)}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - i); return d.toISOString().slice(0, 7); });
  const mName = (m) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  view.innerHTML = `${kopf({ zurueck: '#/profil/team' })}
    <h1 class="h1">🏅 Prämien für Monteure</h1>
    <p class="mute">Feste, nachvollziehbare Regeln: verkaufte Zusatzarbeiten von der Baustelle, gute Kundenbewertungen und Aufträge unter Stundenbudget. Die Monatsliste geht ans Lohnbüro.</p>
    <details class="karte" style="padding:12px" ${regeln.aktiv ? '' : 'open'} id="pr-regeln"><summary class="label" style="cursor:pointer">Regeln ${regeln.aktiv ? '<span class="marke ok">aktiv</span>' : '<span class="marke">aus</span>'}</summary>
      <form id="prf" class="stack" style="margin-top:8px">
        <label class="check"><input type="checkbox" name="aktiv" ${regeln.aktiv ? 'checked' : ''}> Prämienmodell nutzen</label>
        <div class="reihe"><label class="feld"><span>Zusatzarbeit verkauft: % vom Nachtrag netto</span><input name="nachtragProzent" inputmode="decimal" value="${esc(formatMenge(regeln.nachtragProzent))}"></label>
        <label class="feld"><span>€ je Monteur bei Bewertung ab … Sternen</span><span class="reihe" style="gap:6px"><input name="bewertungEuro" inputmode="decimal" value="${esc(formatMenge(regeln.bewertungEuro))}" aria-label="Euro je Bewertung"><input name="bewertungMin" inputmode="decimal" value="${esc(formatMenge(regeln.bewertungMin))}" aria-label="Mindeststerne"></span></label></div>
        <div class="reihe"><label class="feld"><span>€ je eingesparter Stunde (bei Schlussrechnung)</span><input name="budgetEuroJeStunde" inputmode="decimal" value="${esc(formatMenge(regeln.budgetEuroJeStunde))}"></label>
        <label class="feld"><span>Deckel je Monteur und Monat (€, 0 = ohne)</span><input name="deckel" inputmode="decimal" value="${esc(formatMenge(regeln.deckel))}"></label></div>
        <p class="mute klein">Zusatzarbeit zählt im Monat, in dem der Kunde den Nachtrag angenommen hat, für den Monteur, der sie gemeldet hat. Bewertung zählt für alle, die am Projekt gearbeitet haben. Eingesparte Stunden werden nach Stundenanteil verteilt.</p>
        <button class="btn sekundaer block" type="submit">Regeln speichern</button>
      </form></details>
    <label class="feld" style="margin-top:12px"><span>Monat</span><select id="pr-monat">${monate.map((m) => `<option value="${m}" ${m === st.monat ? 'selected' : ''}>${esc(mName(m))}</option>`).join('')}</select></label>
    ${!regeln.aktiv ? '<p class="mute">Prämienmodell ist ausgeschaltet – die Liste zeigt, was nach den Regeln anfallen würde.</p>' : ''}
    ${a.mitarbeiter.length ? `<div class="karte" id="pr-liste">${a.mitarbeiter.map((m) => `<details class="pr-ma"><summary class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}</span><span class="zeile-sub">${m.posten.length} Posten${m.gedeckelt ? ` · ${esc(formatEuro(m.gedeckelt))} über Deckel` : ''}</span></span><span class="zeile-wert">${esc(formatEuro(m.summe))}</span></summary>
      <ul class="rc-liste">${m.posten.map((x) => `<li>${esc(PRAEMIEN_ARTEN[x.art])}: ${esc(x.text)} – <b>${esc(formatEuro(x.betrag))}</b></li>`).join('')}</ul></details>`).join('')}</div>
      <p><b>Summe ${esc(mName(st.monat))}: <span id="pr-summe">${esc(formatEuro(a.summe))}</span></b></p>` : '<p class="leer">Keine Prämien in diesem Monat.</p>'}
    <div class="reihe" style="margin-top:10px"><button type="button" class="btn sekundaer" id="pr-csv">CSV fürs Lohnbüro</button><button type="button" class="btn sekundaer" id="pr-pdf">PDF fürs Lohnbüro</button></div>
    <p class="mute klein">${esc(PRAEMIEN_HINWEIS)} Monteure sehen ihren Prämienstand nicht in der Mitarbeiter-App: die Daten liegen in der Personalakte, die nur Chef und Büro lesen dürfen.</p>`;
  view.querySelector('#pr-monat').addEventListener('change', (ev) => { st.monat = ev.target.value; route(); });
  view.querySelector('#prf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    await speichereBetrieb({ praemien: praemienAusEingabe(formularDaten(ev.target)) });
    toast('Regeln gespeichert', 'ok'); route();
  });
  view.querySelector('#pr-csv').addEventListener('click', () => plattform.speichere(new Blob([praemienCsv(a)], { type: 'text/csv;charset=utf-8' }), `Praemien_${st.monat}.csv`));
  view.querySelector('#pr-pdf').addEventListener('click', () => pdfSheet({
    titel: 'Prämien', untertitel: mName(st.monat), kunde: null,
    erzeuge: async () => (await import('../pdf.js')).tabellePdf({
      betrieb, titel: `Prämien ${mName(st.monat)}`, untertitel: 'Monatsliste für das Lohnbüro',
      kopf: ['Mitarbeiter', 'Art', 'Beschreibung', 'Betrag'],
      zeilen: a.mitarbeiter.flatMap((m) => [...m.posten.map((x) => [m.name, PRAEMIEN_ARTEN[x.art], x.text, formatEuro(x.betrag)]), ...(m.gedeckelt ? [[m.name, 'Deckel', 'über dem Monatsdeckel', formatEuro(-m.gedeckelt)]] : []), [{ content: `${m.name}: Summe`, colSpan: 3, styles: { fontStyle: 'bold' } }, { content: formatEuro(m.summe), styles: { fontStyle: 'bold' } }]]),
      spalten: { 3: { halign: 'right', cellWidth: 26 } },
      fuss: [`Summe aller Prämien: ${formatEuro(a.summe)}`],
      hinweis: PRAEMIEN_HINWEIS, dateiname: `Praemien_${st.monat}.pdf`,
    }),
  }));
}

export async function renderZeitenCheck() {
  // Lazy Loading (Runde 36)
  const { ZC_ARTEN, zeitenCheck } = await import('../zeitencheck.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const st = renderZeitenCheck.stand ||= { woche: wochenStart(plusTageIso(heute, -7)) };
  const von = st.woche;
  const bis = plusTageIso(von, 6);
  const [zeiten, projekte, kunden, termine, ma] = await Promise.all([zeitQuelle.liste().catch(() => []), store.list('projekte'), store.list('kunden').catch(() => []), tafel.termine().catch(() => []), alleMitarbeiterR16().catch(() => [])]);
  const jetzt = new Date();
  const eintraege = plantafelEintraege({ termine, kiProjekte: projekte.filter((p) => !p._geloescht), kiKunden: kunden });
  const aktive = ma.filter((m) => !m.ausgeschieden);
  const r = zeitenCheck({ zeiten, termine: eintraege, mitarbeiter: aktive, von, bis, heute, jetztMin: jetzt.getHours() * 60 + jetzt.getMinutes() });
  const mn = new Map(ma.map((m) => [m.id, m.name || 'Mitarbeiter']));
  const tage = Array.from({ length: 7 }, (_, i) => plusTageIso(von, i));
  view.innerHTML = `${kopf({ zurueck: '#/profil/team' })}
    <h1 class="h1">🔍 Zeiten-Check</h1>
    <p class="mute">Prüft die gebuchten Zeiten einer Woche auf Überschneidungen, vergessenes Ausstempeln, Lücken über 60 Minuten, Zeiten ohne Auftrag und Termine, an denen keine Zeit gebucht wurde. Pausen und Höchstarbeitszeit prüft das <a href="#/team">Arbeitszeitkonto</a> (ArbZG).</p>
    <div class="reihe" style="align-items:center"><button type="button" class="btn sekundaer" id="zc-zurueck" aria-label="Vorige Woche">‹</button><b style="flex:1;text-align:center">KW ${kalenderwoche(von)} · ${esc(formatDatum(von))}–${esc(formatDatum(bis))}</b><button type="button" class="btn sekundaer" id="zc-vor" aria-label="Nächste Woche" ${plusTageIso(von, 7) > heute ? 'disabled' : ''}>›</button></div>
    <div class="kacheln" style="margin-top:10px">${Object.entries(ZC_ARTEN).map(([k, v]) => `<div class="kachel"><span class="kachel-titel">${v.icon} ${esc(v.titel)}</span><b class="${r.jeArt[k] && ['ueberschneidung', 'ausstempeln'].includes(k) ? 'rot' : ''}" id="zc-${k}">${r.jeArt[k]}</b></div>`).join('')}</div>
    ${r.anzahl ? tage.filter((d) => r.funde.some((f) => f.datum === d)).map((d) => `<div class="label" style="margin-top:12px">${esc(wochentagName(d))}, ${esc(formatDatum(d))}</div><div class="karte">${r.funde.filter((f) => f.datum === d).map((f) => `<button type="button" class="zeile" ${f.zeitIds.length ? `data-zc-zeit="${esc(f.zeitIds[0])}"` : f.projektId ? `data-zc-p="${esc(f.projektId)}"` : ''}><span class="aufgabe-icon" aria-hidden="true">${ZC_ARTEN[f.art].icon}</span><span class="zeile-main"><span class="zeile-titel">${esc(mn.get(f.mitarbeiterId) || 'Mitarbeiter')} · ${esc(ZC_ARTEN[f.art].titel)}</span><span class="zeile-sub">${esc(f.text)}</span></span>${f.zeitIds.length || f.projektId ? '<span class="mute">›</span>' : ''}</button>`).join('')}</div>`).join('') : '<p class="hinweis-band ok" id="zc-ok" style="margin-top:12px">✓ Keine Auffälligkeiten in dieser Woche.</p>'}`;
  view.querySelector('#zc-zurueck').addEventListener('click', () => { st.woche = plusTageIso(st.woche, -7); route(); });
  view.querySelector('#zc-vor').addEventListener('click', () => { st.woche = plusTageIso(st.woche, 7); route(); });
  const pl = await zeitQuelle.projekte().catch(() => []);
  view.querySelectorAll('[data-zc-zeit]').forEach((b) => b.addEventListener('click', () => {
    const z = zeiten.find((x) => x.id === b.dataset.zcZeit);
    if (!z) return;
    if (!zeitQuelle.eigen) { toast('Zeiten werden in Werkora bearbeitet.'); return; }
    zeitSheet(z, { ma: ma.filter((m) => !m.ausgeschieden || m.id === z.mitarbeiterId), projekte: pl, woche: wochenStart(z.datum) });
  }));
  view.querySelectorAll('[data-zc-p]').forEach((b) => b.addEventListener('click', () => geheZu(`#/p/${encodeURIComponent(b.dataset.zcP)}`)));
}

const wochentagName = (d) => ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][new Date(`${d}T12:00:00Z`).getUTCDay()];

export async function renderVerpflegung() {
  // Lazy Loading (Runde 36)
  const { VP_HINWEIS, vpEinstellungen, verpflegungMonat, dreiMonatsGrenze, vpEingabeSetzen, verpflegungCsv } = await import('../verpflegung.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const st = renderVerpflegung.stand ||= { monat: (Number(heute.slice(8, 10)) <= 10 ? plusTageIso(`${heute.slice(0, 7)}-01`, -1) : heute).slice(0, 7), ma: '' };
  const [zeiten, ma, projekte] = await Promise.all([zeitQuelle.liste().catch(() => []), alleMitarbeiterR16().catch(() => []), store.list('projekte')]);
  const einst = vpEinstellungen(betrieb);
  const aktive = ma.filter((m) => !m.ausgeschieden || String(m.austrittsdatum || '9') >= `${st.monat}-01`);
  const listen = aktive.map((m) => ({ m, name: m.name || 'Mitarbeiter', personalnummer: m.personalnummer || '', monat: st.monat, ...verpflegungMonat({ zeiten, mitarbeiterId: m.id, monat: st.monat, eingaben: m.verpflegung || {}, einst, dreiMonate: dreiMonatsGrenze(zeiten, m.id) }) }));
  const pn = new Map(projekte.map((p) => [p.id, anzeigeTitel(p)]));
  const e = (x) => esc(formatEuro(x));
  const [jj, mm] = st.monat.split('-').map(Number);
  const monatName = new Date(Date.UTC(jj, mm - 1, 15)).toLocaleDateString('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const ART = { '8h': '> 8 Std.', an: 'Anreise', ab: 'Abreise', '24h': 'ganzer Tag', '': '–' };
  const offen = listen.find((l) => l.m.id === st.ma);
  view.innerHTML = `${kopf({ zurueck: '#/profil/team' })}
    <h1 class="h1">🥪 Verpflegungspauschalen</h1>
    <p class="mute">Aus den Baustellenzeiten: Tage mit mehr als ${einst.mindestStunden} Stunden auswärts (erste bis letzte Buchung${einst.wegMinuten ? ` + 2 × ${einst.wegMinuten} Min. Weg` : ''}). Übernachtungen und gestellte Mahlzeiten trägst du je Tag ein.</p>
    <div class="reihe" style="align-items:center"><button type="button" class="btn sekundaer" id="vp-zurueck" aria-label="Voriger Monat">‹</button><b style="flex:1;text-align:center" id="vp-monat">${esc(monatName)}</b><button type="button" class="btn sekundaer" id="vp-vor" aria-label="Nächster Monat" ${st.monat >= heute.slice(0, 7) ? 'disabled' : ''}>›</button></div>
    <div class="kacheln" style="margin-top:10px"><div class="kachel"><span class="kachel-titel">Steuerfrei gesamt</span><b id="vp-summe">${e(listen.reduce((n, l) => n + l.summe, 0))}</b><small class="mute">${listen.reduce((n, l) => n + l.anzahl, 0)} Tage</small></div>
      <div class="kachel"><span class="kachel-titel">Sätze</span><b>${e(einst.satz8)} / ${e(einst.satz24)}</b><small class="mute">> 8 Std. / ganzer Tag</small></div></div>
    <div class="karte" id="vp-liste" style="margin-top:10px">${listen.map((l) => `<button type="button" class="zeile ${st.ma === l.m.id ? 'aktiv' : ''}" data-vp="${esc(l.m.id)}"><span class="aufgabe-icon" aria-hidden="true">👷</span><span class="zeile-main"><span class="zeile-titel">${esc(l.name)}</span><span class="zeile-sub">${l.anzahl} Tage${l.kuerzungen ? ` · Kürzung ${e(l.kuerzungen)}` : ''}</span></span><b>${e(l.summe)}</b></button>`).join('') || '<p class="mute" style="padding:12px">Keine Mitarbeiter.</p>'}</div>
    ${offen ? `<div class="label" style="margin-top:12px">${esc(offen.name)} – Tage</div><div class="karte" id="vp-tage">${offen.tage.map((t) => `<div class="zeile vp-tag" data-vp-tag="${t.datum}"><span class="zeile-main"><span class="zeile-titel">${esc(wochentagName(t.datum).slice(0, 2))} ${esc(formatDatum(t.datum))} · ${esc(formatMenge(t.stunden))} Std. · ${esc(ART[t.art])}${t.betrag ? ` · <b>${e(t.betrag)}</b>` : ''}${t.dreiMonate ? ' · <span class="marke">3-Monats-Frist</span>' : ''}</span><span class="zeile-sub">${t.projekte.map((id) => esc(pn.get(id) || 'Auftrag')).join(', ')}</span>
      <span class="chips-wrap" style="margin-top:4px">${[['f', 'Frühstück'], ['m', 'Mittag'], ['a', 'Abend'], ['u', 'Übernachtung danach'], ['aus', 'nicht auswärts']].map(([k, n]) => `<label class="check klein"><input type="checkbox" data-vp-feld="${k}" ${t[k] ? 'checked' : ''}> ${n}</label>`).join('')}</span></span></div>`).join('') || '<p class="mute" style="padding:12px">Keine Tage mit Auftragszeiten in diesem Monat.</p>'}</div>` : ''}
    <div class="reihe" style="margin-top:12px"><button type="button" class="btn" id="vp-pdf" style="flex:1">📄 Monatsliste (PDF)</button><button type="button" class="btn sekundaer" id="vp-csv" style="flex:1">⬇ CSV für den Lohn</button></div>
    <details style="margin-top:12px"><summary>Einstellungen</summary><form id="vpf" class="stack" style="margin-top:8px">
      <div class="reihe"><label class="feld"><span>> 8 Std. / An-/Abreise €</span><input name="satz8" inputmode="decimal" value="${esc(zahlText(einst.satz8))}"></label><label class="feld"><span>Ganzer Tag €</span><input name="satz24" inputmode="decimal" value="${esc(zahlText(einst.satz24))}"></label></div>
      <div class="reihe"><label class="feld"><span>Kürzung Frühstück %</span><input name="kuerzungFruehstueck" inputmode="decimal" value="${esc(zahlText(einst.kuerzungFruehstueck))}"></label><label class="feld"><span>Kürzung Mittag/Abend %</span><input name="kuerzungMahlzeit" inputmode="decimal" value="${esc(zahlText(einst.kuerzungMahlzeit))}"></label></div>
      <div class="reihe"><label class="feld"><span>Mindestens Stunden</span><input name="mindestStunden" inputmode="decimal" value="${esc(zahlText(einst.mindestStunden))}"></label><label class="feld"><span>Weg je Richtung (Min.)</span><input name="wegMinuten" inputmode="numeric" value="${esc(String(einst.wegMinuten))}"></label></div>
      <button class="btn sekundaer block" type="submit">Speichern</button></form></details>
    <p class="mute klein" style="margin-top:10px">${esc(VP_HINWEIS)}</p>`;
  const monatPlus = (n) => { const d = new Date(Date.UTC(jj, mm - 1 + n, 15)); return d.toISOString().slice(0, 7); };
  view.querySelector('#vp-zurueck').addEventListener('click', () => { st.monat = monatPlus(-1); route(); });
  view.querySelector('#vp-vor').addEventListener('click', () => { st.monat = monatPlus(1); route(); });
  view.querySelectorAll('[data-vp]').forEach((b) => b.addEventListener('click', () => { st.ma = st.ma === b.dataset.vp ? '' : b.dataset.vp; route({ scroll: window.scrollY }); }));
  view.querySelectorAll('[data-vp-feld]').forEach((inp) => inp.addEventListener('change', async () => {
    const zeile = inp.closest('[data-vp-tag]');
    const werte = Object.fromEntries([...zeile.querySelectorAll('[data-vp-feld]')].map((x) => [x.dataset.vpFeld, x.checked]));
    const akte = (await store.get('mitarbeiter', st.ma).catch(() => null)) || { id: st.ma, name: offen.name, nurAkte: false };
    const plus = akte.verpflegung?.[zeile.dataset.vpTag]?.plus || 0;
    await store.put('mitarbeiter', vpEingabeSetzen(akte, zeile.dataset.vpTag, { ...werte, plus }));
    route({ scroll: window.scrollY });
  }));
  view.querySelector('#vpf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    const n = (v) => Number(String(v || '').replace(',', '.'));
    await speichereBetrieb({ verpflegung: { ...(betrieb.verpflegung || {}), satz8: n(d.satz8), satz24: n(d.satz24), kuerzungFruehstueck: n(d.kuerzungFruehstueck), kuerzungMahlzeit: n(d.kuerzungMahlzeit), mindestStunden: n(d.mindestStunden), wegMinuten: Math.round(n(d.wegMinuten)) } });
    toast('Gespeichert', 'ok'); route();
  });
  view.querySelector('#vp-csv').addEventListener('click', () => {
    plattform.speichere(new Blob(['\uFEFF', verpflegungCsv(listen)], { type: 'text/csv;charset=utf-8' }), `Verpflegung_${st.monat}.csv`);
  });
  view.querySelector('#vp-pdf').addEventListener('click', () => {
    const abschnitte = [{ titel: 'Übersicht', kopf: ['Mitarbeiter', 'Pers.-Nr.', 'Tage', 'Kürzung', 'Steuerfrei'], zeilen: listen.map((l) => [l.name, l.personalnummer, String(l.anzahl), formatEuro(l.kuerzungen), formatEuro(l.summe)]) },
      ...listen.filter((l) => l.tage.some((t) => t.satz)).map((l) => ({ titel: l.name, kopf: ['Datum', 'Std.', 'Art', 'Pauschale', 'Kürzung', 'Betrag'], zeilen: l.tage.filter((t) => t.satz).map((t) => [formatDatum(t.datum), formatMenge(t.stunden), ART[t.art], formatEuro(t.satz), formatEuro(t.kuerzung), formatEuro(t.betrag)]) }))];
    pdfSheet({ titel: 'Verpflegungspauschalen', untertitel: monatName, kunde: null, erzeuge: async () => (await import('../pdf.js')).berichtPdf({ betrieb, titel: 'Verpflegungspauschalen', untertitel: `${betrieb.firmenname || ''} · ${monatName}`, abschnitte, hinweis: VP_HINWEIS, dateiname: `Verpflegung_${st.monat}.pdf` }) });
  });
}

export async function renderFuehrerschein() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const [mitarbeiter, inventar] = await Promise.all([alleMitarbeiterR16(), store.list('inventar').catch(() => [])]);
  const fahrzeuge = inventar.filter((x) => x.art === 'fahrzeug' && !x._geloescht && !x.ausgemustert);
  const einst = fsEinstellungen(betrieb);
  const u = fsUebersicht(mitarbeiter, fahrzeuge, { heute, einst });
  const andere = mitarbeiter.filter((m) => !u.zeilen.some((z) => z.m.id === m.id) && !(m.austrittsdatum && m.austrittsdatum < heute));
  const statusText = { ok: '✅ ok', bald: '🟠 bald fällig', faellig: '🔴 fällig', nie: '🔴 noch nie kontrolliert', mangel: '🔴 Mangel' };
  view.innerHTML = `${kopf({ zurueck: '#/fahrzeugkosten' })}
    <h1 class="h1">🪪 Führerscheinkontrolle</h1>
    <p class="mute">Alle Fahrer von Firmenfahrzeugen (Fahrer am Fahrzeug) und von Hand markierte Mitarbeiter. Kontrolle im Büro (Sichtprüfung) oder per Foto aus der Mitarbeiter-App.</p>
    <div class="kacheln">
      <div class="kachel"><span class="kachel-titel">fällig</span><b id="fs-faellig">${u.faellig.length}</b></div>
      <div class="kachel"><span class="kachel-titel">in ${einst.vorlaufTage} Tagen</span><b id="fs-bald">${u.bald.length}</b></div>
      <div class="kachel"><span class="kachel-titel">Fotos zu prüfen</span><b id="fs-eingereicht">${u.eingereicht.length}</b></div>
    </div>
    <div class="karte" id="fs-liste" style="margin-top:12px">${u.zeilen.map(({ m, stand, fahrzeuge: fz }) => `<button type="button" class="zeile" data-fs="${esc(m.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}${stand.eingereicht ? ' <span class="marke warn">Foto prüfen</span>' : ''}</span><span class="zeile-sub">${statusText[stand.status]}${stand.letzte ? ` · zuletzt ${esc(formatDatum(stand.letzte.datum))}` : ''}${stand.naechste ? ` · nächste ${esc(formatDatum(stand.naechste))}` : ''}${stand.klassen.length ? ` · ${esc(stand.klassen.join(', '))}` : ''}${stand.ablaufStatus && stand.ablaufStatus !== 'ok' ? ` · ⚠ Karte/Klasse ${stand.ablaufStatus === 'abgelaufen' ? 'abgelaufen' : 'läuft ab'} ${esc(formatDatum(stand.ablauf))}` : ''}${fz.length ? ` · 🚐 ${esc(fz.join(', '))}` : ''}</span></span><span class="pfeil">›</span></button>`).join('') || '<p class="mute" style="padding:10px">Noch keine Fahrer – am Fahrzeug den Fahrer eintragen oder unten jemanden hinzufügen.</p>'}</div>
    ${andere.length ? `<label class="feld" style="margin-top:10px"><span>Weitere Person kontrollieren</span><select id="fs-dazu"><option value="">– wählen –</option>${andere.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select></label>` : ''}
    <form id="fs-einst" class="reihe" style="margin-top:10px"><label class="feld"><span>Intervall (Monate)</span><input name="intervallMonate" type="number" min="1" max="24" value="${esc(einst.intervallMonate)}"></label><label class="feld"><span>Vorlauf (Tage)</span><input name="vorlaufTage" type="number" min="0" max="90" value="${esc(einst.vorlaufTage)}"></label><button class="btn sekundaer" type="submit" style="align-self:end">Speichern</button></form>
    <p class="mute klein">${esc(FS_HINWEIS)}</p>`;
  view.querySelectorAll('[data-fs]').forEach((b) => b.addEventListener('click', () => fuehrerscheinSheet(b.dataset.fs)));
  view.querySelector('#fs-dazu')?.addEventListener('change', (ev) => { if (ev.target.value) fuehrerscheinSheet(ev.target.value); });
  view.querySelector('#fs-einst').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    await speichereBetrieb({ fuehrerschein: { intervallMonate: Math.max(1, Math.min(24, Math.round(Number(d.intervallMonate) || 6))), vorlaufTage: Math.max(0, Math.min(90, Math.round(Number(d.vorlaufTage) || 14))) } });
    toast('Gespeichert', 'ok'); route();
  });
}

async function fuehrerscheinSheet(maId) {
  const heute = heuteIso();
  const { m, eigen } = await ladeMitarbeiter(maId);
  if (!m) { toast('Mitarbeiter nicht gefunden', 'fehler'); return; }
  const fs = m.fuehrerschein || {};
  const st = fsStand(m, { heute, einst: fsEinstellungen(betrieb) });
  const speichern = async (neuM) => { await speichereAkte(m, eigen, { fuehrerschein: neuM.fuehrerschein }); };
  const s = sheet(`<h3>🪪 ${esc(m.name)}</h3>
    <p class="mute" style="margin-top:-6px">${st.letzte ? `Zuletzt ${esc(formatDatum(st.letzte.datum))} (${st.letzte.art === 'foto' ? 'Foto' : 'Sichtprüfung'}${st.letzte.geprueftVon ? `, ${esc(st.letzte.geprueftVon)}` : ''}) · nächste ${esc(formatDatum(st.naechste))}` : 'Noch keine Kontrolle'}</p>
    ${(fs.eingereicht || []).map((e) => `<div class="karte" style="padding:10px 12px;margin-bottom:8px" data-fs-e="${esc(e.id)}"><b>Fotos aus der App${e.am ? ` · ${esc(formatDatum(e.am.slice(0, 10)))}` : ''}</b>
      <div class="reihe" style="margin:6px 0">${(e.fotos || []).map((f, i) => `<a href="${esc(f.url)}" target="_blank" rel="noopener"><img src="${esc(f.url)}" alt="Führerschein ${i ? 'Rückseite' : 'Vorderseite'}" style="max-width:140px;max-height:100px;border-radius:6px"></a>`).join('')}</div>
      <p class="mute klein">${e.klassen?.length ? `Klassen ${esc(e.klassen.join(', '))}` : ''}${e.ablauf ? ` · gültig bis ${esc(formatDatum(e.ablauf))}` : ''}</p>
      <div class="reihe"><button type="button" class="btn" data-fs-ok="${esc(e.id)}">✓ Geprüft – gültig</button><button type="button" class="btn sekundaer gefahr" data-fs-mangel="${esc(e.id)}">✗ Nicht in Ordnung</button></div></div>`).join('')}
    <form id="fsk" class="stack">
      <b>Sichtprüfung eintragen</b>
      <div class="reihe"><label class="feld"><span>Datum</span><input type="date" name="datum" value="${esc(heute)}" max="${esc(heute)}"></label><label class="feld"><span>Klassen</span><input name="klassen" value="${esc((st.klassen || []).join(', '))}" placeholder="B, BE"></label></div>
      <div class="reihe"><label class="feld"><span>Karte/Klasse gültig bis</span><input type="date" name="ablauf" value="${esc(st.ablauf || '')}"></label><label class="feld"><span>Ergebnis</span><select name="ergebnis"><option value="ok">gültig</option><option value="mangel">nicht in Ordnung</option></select></label></div>
      <label class="feld"><span>Bemerkung</span><input name="bemerkung" maxlength="300"></label>
      <button class="btn block" type="submit">Kontrolle speichern</button>
    </form>
    <label class="check" style="margin-top:10px"><input type="checkbox" id="fs-pflicht" ${fs.pflicht ? 'checked' : ''}> <span>Muss kontrolliert werden (auch ohne festes Fahrzeug)</span></label>
    ${(fs.kontrollen || []).length ? `<h4 style="margin:12px 0 4px">Verlauf</h4><ul class="rc-liste" id="fs-verlauf">${fs.kontrollen.slice().reverse().slice(0, 8).map((k) => `<li>${esc(formatDatum(k.datum))} · ${k.art === 'foto' ? 'Foto' : 'Sicht'} · ${k.ergebnis === 'ok' ? 'gültig' : 'Mangel'}${k.geprueftVon ? ` · ${esc(k.geprueftVon)}` : ''}${k.bemerkung ? ` · ${esc(k.bemerkung)}` : ''}</li>`).join('')}</ul>` : ''}
    <p class="mute klein">${esc(FS_HINWEIS)}</p>`);
  const bestaetige = async (id, ergebnis) => {
    try {
      const r = fsBestaetigen(m, id, { heute, von: meinName(), ergebnis });
      await speichern(r.m);
      for (const f of r.fotos) if (f.pfad) await dateien.loeschen(f.pfad).catch(() => {});
      toast(ergebnis === 'ok' ? 'Kontrolle eingetragen, Fotos gelöscht' : 'Mangel eingetragen', 'ok');
      schliesseSheet(); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  };
  s.querySelectorAll('[data-fs-ok]').forEach((b) => b.addEventListener('click', () => bestaetige(b.dataset.fsOk, 'ok')));
  s.querySelectorAll('[data-fs-mangel]').forEach((b) => b.addEventListener('click', () => bestaetige(b.dataset.fsMangel, 'mangel')));
  s.querySelector('#fsk').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const k = fsKontrolle(formularDaten(ev.target), { id: uid(), heute, von: meinName() });
      await speichern(fsKontrolleSpeichern(m, k));
      toast('Kontrolle gespeichert', 'ok'); schliesseSheet(); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#fs-pflicht').addEventListener('change', async (ev) => {
    await speichern({ fuehrerschein: { ...fs, pflicht: ev.target.checked } });
    toast('Gespeichert', 'ok'); route({ scroll: window.scrollY });
  });
}

export async function renderErsthelfer() {
  // Lazy Loading (Runde 36)
  const { EH_HINWEIS, ehUebersicht, baustellenOhneErsthelfer, ehAushang } = await import('../ersthelfer.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const [mitarbeiter, termine, projekte, kunden] = await Promise.all([alleMitarbeiterR16(), tafel.termine().catch(() => []), store.list('projekte').catch(() => []), store.list('kunden').catch(() => [])]);
  const verwaltung = !!betrieb.ersthelferVerwaltung;
  const u = ehUebersicht(mitarbeiter, { heute, verwaltung });
  const eintraege = plantafelEintraege({ termine, kiProjekte: projekte, kiKunden: kunden });
  const tage = [heute, plusTageIso(heute, 1)];
  const ohne = tage.map((t) => ({ t, l: baustellenOhneErsthelfer(eintraege, mitarbeiter, t) }));
  const reihe = (k, t) => `<div class="kachel"><span class="kachel-titel">${t}</span><b id="eh-${k}">${u.ist[k].length} / ${u.soll[k]}</b></div>`;
  view.innerHTML = `${kopf({ zurueck: '#/arbeitsschutz' })}
    <h1 class="h1">⛑ Ersthelfer & Beauftragte</h1>
    <p class="mute">${u.versicherte} Beschäftigte. Soll nach Betriebsgröße, Ist aus den Nachweisen der Mitarbeiter (Arbeitsschutz → Nachweise: „Ersthelfer“, „Brandschutzhelfer“, „Bestellung Sicherheitsbeauftragter“).</p>
    <div class="kacheln">${reihe('ersthelfer', 'Ersthelfer')}${reihe('brandschutz', 'Brandschutzhelfer')}${reihe('sibe', 'Sicherheitsbeauftragte')}</div>
    ${Object.entries(u.fehlt).filter(([, n]) => n).map(([k, n]) => `<p class="hinweis-band warn">Es fehlen ${n} ${k === 'ersthelfer' ? 'Ersthelfer' : k === 'brandschutz' ? 'Brandschutzhelfer' : 'Sicherheitsbeauftragte'}.</p>`).join('')}
    ${ohne.map(({ t, l }) => `<h2 class="h2">${t === heute ? 'Heute' : 'Morgen'}: Baustellen ohne Ersthelfer <small>${l.length}</small></h2><div class="karte" data-eh-tag="${t}">${l.map((g) => `<${g.projektId ? `a href="#/p/${esc(g.projektId)}"` : 'div'} class="zeile"><span class="aufgabe-icon">⛑</span><span class="zeile-main"><span class="zeile-titel">${esc(g.titel || 'Einsatz')}</span><span class="zeile-sub">${esc(g.namen.join(', '))}${g.vorschlag.length ? ` · Ersthelfer verfügbar: ${esc(g.vorschlag.join(', '))}` : ''}</span></span></${g.projektId ? 'a' : 'div'}>`).join('') || '<p class="mute" style="padding:10px 14px">✓ Jedes Team hat einen gültigen Ersthelfer.</p>'}</div>`).join('')}
    <h2 class="h2">Lehrgänge laufen ab</h2>
    <div class="karte" id="eh-ablauf">${u.ablauf.map((a) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(a.m.name)} · ${esc(QUALI_ARTEN[a.art]?.titel || a.art)}</span><span class="zeile-sub">${a.abgelaufen ? '🔴 abgelaufen' : '🟠 gültig'} bis ${esc(formatDatum(a.n.gueltigBis))}${a.art === 'ersthelfer' ? ' · Fortbildung alle 2 Jahre (9 UE)' : ''}</span></span></div>`).join('') || '<p class="mute" style="padding:10px 14px">Nichts läuft in den nächsten 60 Tagen ab.</p>'}</div>
    <label class="check" style="margin-top:10px"><input type="checkbox" id="eh-verw" ${verwaltung ? 'checked' : ''}> Verwaltungs-/Handelsbetrieb (5 % statt 10 % Ersthelfer)</label>
    <button type="button" class="btn sekundaer block" id="eh-pdf" style="margin-top:10px">📄 Aushang „Erste Hilfe“ (PDF)</button>
    <p class="mute klein">Kosten der Aus- und Fortbildung übernimmt in der Regel die Berufsgenossenschaft. ${esc(EH_HINWEIS)}</p>`;
  view.querySelector('#eh-verw').addEventListener('change', async (ev) => { await speichereBetrieb({ ersthelferVerwaltung: ev.target.checked }); route(); });
  view.querySelector('#eh-pdf').addEventListener('click', () => {
    const inhalt = ehAushang(u, { betrieb });
    pdfSheet({ titel: 'Aushang Erste Hilfe', untertitel: betrieb.firmenname || '', erzeuge: async () => (await import('../pdf.js')).berichtPdf({ betrieb, titel: 'Erste Hilfe & Brandschutz', untertitel: `Stand ${formatDatum(heute)}`, abschnitte: inhalt.abschnitte, texte: inhalt.texte, hinweis: EH_HINWEIS, dateiname: 'Aushang-Erste-Hilfe.pdf' }) });
  });
}

export async function renderAusweise() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const mitarbeiter = (await alleMitarbeiterR16()).filter((m) => !(m.austrittsdatum && m.austrittsdatum < plusTageIso(heute, -365)));
  const aufg = ausweisAufgaben(mitarbeiter, heute);
  view.innerHTML = `${kopf({ zurueck: '#/arbeitsschutz' })}
    <h1 class="h1">🪪 Digitale Firmenausweise</h1>
    <p class="mute">Ausweis mit Foto, Name, Firma, Gültigkeit und QR-Code (Klartext) in der Mitarbeiter-App – zum Vorzeigen bei Kunden, Hausverwaltungen und auf Baustellen. Bei Austritt sperren.</p>
    ${aufg.map((a) => `<p class="hinweis-band warn">${esc(a.text)}</p>`).join('')}
    <div class="karte" id="aw-liste">${mitarbeiter.map((m) => { const s = ausweisStatus(m.ausweis, heute); return `<button type="button" class="zeile" data-aw="${esc(m.id)}"><span class="aufgabe-icon">${m.ausweis?.foto?.url ? `<img src="${esc(m.ausweis.foto.url)}" alt="" style="width:40px;height:40px;object-fit:cover;border-radius:50%">` : '🪪'}</span><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}</span><span class="zeile-sub">${esc(AW_STATUS[s])}${m.ausweis ? ` · ${esc(m.ausweis.nr)} · bis ${esc(formatDatum(m.ausweis.gueltigBis))}` : ''}${m.austrittsdatum && m.austrittsdatum < heute ? ' · ausgeschieden' : ''}</span></span><span class="chev">›</span></button>`; }).join('') || '<p class="mute" style="padding:10px 14px">Keine Mitarbeiter.</p>'}</div>
    <p class="mute klein">${esc(AW_HINWEIS)}</p>`;
  view.querySelectorAll('[data-aw]').forEach((b) => b.addEventListener('click', () => ausweisSheet(b.dataset.aw)));
}

async function ausweisSheet(maId) {
  const heute = heuteIso();
  const { m, eigen } = await ladeMitarbeiter(maId);
  if (!m) { toast('Mitarbeiter nicht gefunden', 'fehler'); return; }
  const a = m.ausweis;
  const st = ausweisStatus(a, heute);
  const s = sheet(`<h3>🪪 ${esc(m.name)}</h3>
    ${a ? `<div class="karte" style="padding:12px;display:flex;gap:12px;align-items:center;margin-bottom:10px" id="aw-vorschau">
      ${a.foto?.url ? `<img src="${esc(a.foto.url)}" alt="" style="width:72px;height:90px;object-fit:cover;border-radius:6px">` : ''}
      <div style="flex:1"><b>${esc(betrieb.firmenname || '')}</b><br>${esc(m.name)}${a.funktion ? `<br><span class="mute">${esc(a.funktion)}</span>` : ''}<br><span class="mute klein">${esc(a.nr)} · ${esc(AW_STATUS[st])} · bis ${esc(formatDatum(a.gueltigBis))}</span></div>
      <div style="width:90px">${qrSvgCode(ausweisQrText(m, betrieb), 'QR-Code Firmenausweis')}</div></div>` : ''}
    <form id="aw-form" class="stack">
      <label class="feld"><span>Funktion</span><input name="funktion" maxlength="60" value="${esc(a?.funktion || m.position || '')}" placeholder="z. B. Elektroniker, Monteur"></label>
      <label class="feld"><span>Gültig bis</span><input type="date" name="gueltigBis" value="${esc(a && !a.gesperrt && a.gueltigBis >= heute ? a.gueltigBis : '')}"></label>
      <label class="feld"><span>Passfoto${a?.foto ? ' (ersetzen)' : ''}</span><input type="file" name="foto" accept="image/*" capture="user"></label>
      <button class="btn block" type="submit">${a && !a.gesperrt ? 'Ausweis verlängern / ändern' : 'Ausweis ausstellen'}</button>
    </form>
    ${a && !a.gesperrt ? '<button type="button" class="btn warn block" id="aw-sperren" style="margin-top:8px">⛔ Ausweis sperren</button>' : ''}
    <p class="mute klein">Ohne Datum gilt der Ausweis ${AW_JAHRE} Jahre, höchstens bis zum Austritt. ${esc(AW_HINWEIS)}</p>`);
  s.querySelector('#aw-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    const datei = ev.target.foto.files?.[0];
    try {
      let foto;
      if (datei) {
        const blob = await bildAlsBlob(datei, { maxSeite: 600, qualitaet: 0.7 });
        const r = await dateien.hochladen(`ausweis-${maId}`, `foto-${uid().slice(0, 6)}.jpg`, blob, 'image/jpeg');
        foto = { pfad: r.pfad, url: r.url };
      }
      const nr = naechsteAusweisNr(await alleMitarbeiterR16(), heute);
      const neu = ausweisAusstellen(m, { ...d, ...(foto ? { foto } : {}) }, { heute, nr, wer: meinName() });
      await speichereAkte(m, eigen, { ausweis: neu.ausweis });
      schliesseSheet(); toast(`Ausweis ${neu.ausweis.nr} gültig bis ${formatDatum(neu.ausweis.gueltigBis)}`, 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#aw-sperren')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`Ausweis von ${m.name} sperren? Die Mitarbeiter-App zeigt ihn dann als gesperrt.`, { ja: 'Sperren', gefahr: true }))) return;
    const neu = ausweisSperren(m, { heute, grund: m.austrittsdatum && m.austrittsdatum <= heute ? 'Austritt' : 'gesperrt' });
    await speichereAkte(m, eigen, { ausweis: neu.ausweis });
    schliesseSheet(); toast('Gesperrt', 'ok'); route({ scroll: window.scrollY });
  });
}

export async function renderJugendschutz() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const [mitarbeiter, zeiten] = await Promise.all([alleMitarbeiterR16(), store.list('zeiten').catch(() => [])]);
  const ue = juUebersicht(mitarbeiter, zeiten, { heute, tage: 28 });
  const U_TEXT = { ok: '✅ vorhanden', fehlt: '🔴 fehlt', alt: '🔴 älter als 14 Monate', entfaellt: '–', faellig: '🟠 fällig', ueberfaellig: '🔴 überfällig', spaeter: 'später' };
  view.innerHTML = `${kopf({ zurueck: '#/arbeitsschutz' })}
    <h1 class="h1">🧒 Jugendarbeitsschutz</h1>
    <p class="mute">Mitarbeiter unter 18 (aus dem Geburtsdatum in der Akte). Geprüft werden die erfassten Zeiten der letzten 4 Wochen, Berufsschultage aus dem Ausbildungsbogen zählen mit. In der Plantafel erscheinen Einsätze am Wochenende und am langen Schultag als Hinweis.</p>
    ${ue.length ? '' : '<p class="leer" id="ju-leer">Keine Mitarbeiter unter 18. Das Geburtsdatum steht in der Mitarbeiterakte unter „Daten“.</p>'}
    <div id="ju-liste">${ue.map((u) => `<div class="karte" data-ju="${esc(u.m.id)}" style="margin-bottom:12px">
      <div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(u.m.name)} · ${u.alter} Jahre</span><span class="zeile-sub">volljährig am ${r23Datum(u.volljaehrig)}${u.unters.beginn ? ` · Beginn ${r23Datum(u.unters.beginn)}` : ''}</span></span><a class="chip" href="#/team/m/${esc(u.m.id)}">Akte</a></div>
      <div class="zeile"><span class="zeile-main"><span class="zeile-titel">Erstuntersuchung (§ 32)</span><span class="zeile-sub" data-ju-erst>${U_TEXT[u.unters.erst]}</span></span></div>
      <div class="zeile"><span class="zeile-main"><span class="zeile-titel">Nachuntersuchung (§ 33)</span><span class="zeile-sub" data-ju-nach>${U_TEXT[u.unters.nach]}${u.unters.nachBis && u.unters.nach !== 'entfaellt' ? ` · ${r23Datum(u.unters.nachAb)} bis ${r23Datum(u.unters.nachBis)}` : ''}</span></span></div>
      <div class="zeile"><span class="zeile-main"><span class="zeile-titel">Berufsschule</span><span class="zeile-sub">${(() => { const st = schultage(u.m); return st.tage.length ? `${st.tage.map((t) => ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr'][t]).join(', ')}${st.lang ? ` · langer Tag: ${['', 'Mo', 'Di', 'Mi', 'Do', 'Fr'][st.lang]}` : ''}` : 'nicht eingetragen (Akte → Ausbildung)'; })()}</span></span></div>
      <h4 style="margin:10px 0 4px">Hinweise aus den Zeiten <small>${u.verstoesse.length}</small></h4>
      <div data-ju-v>${u.verstoesse.length ? u.verstoesse.slice(0, 30).map((v) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(formatDatum(v.datum))} · ${esc(JU_ARTEN[v.art] || v.art)}</span><span class="zeile-sub">${esc(v.text)}</span></span></div>`).join('') : '<p class="mute klein">Keine Auffälligkeiten.</p>'}</div>
    </div>`).join('')}</div>
    <p class="mute klein">Untersuchungen trägst du unter Arbeitsschutz → Nachweise ein („Erstuntersuchung JArbSchG“, „Nachuntersuchung JArbSchG“). ${esc(JU_HINWEIS)}</p>`;
}

export async function renderMutterschutz() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const mitarbeiter = (await alleMitarbeiterR16()).filter((m) => !(m.austrittsdatum && m.austrittsdatum < heute));
  const mit = mitarbeiter.filter((m) => m.mutterschutz?.et).map((m) => ({ m, s: msStatus(m, heute) }));
  view.innerHTML = `${kopf({ zurueck: '#/arbeitsschutz' })}
    <h1 class="h1">🤰 Mutterschutz</h1>
    <p class="mute">Nur in der Mitarbeiterakte im Büro gespeichert – nichts davon erscheint in der Mitarbeiter-App oder bei Kollegen. Schutzfrist und Beschäftigungsverbot sperren die Plantafel.</p>
    <div class="karte" id="ms-liste">${mit.length ? mit.map(({ m, s }) => `<button type="button" class="zeile" data-ms="${esc(m.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)} · ${esc(MS_PHASE[s.phase])}</span><span class="zeile-sub">Schutzfrist ${r23Datum(s.frist.von)} – ${r23Datum(s.frist.bis)}${s.offen.length && s.phase !== 'beendet' ? ` · ${s.offen.length} Pflicht${s.offen.length === 1 ? '' : 'en'} offen` : ''}</span></span><span class="marke ${s.phase === 'beendet' ? 'grau' : s.offen.length ? 'warn' : 'ok'}">${s.offen.length && s.phase !== 'beendet' ? 'offen' : 'ok'}</span></button>`).join('') : '<p class="leer">Keine Mitteilung erfasst.</p>'}</div>
    <div class="reihe" style="margin-top:12px"><label class="feld" style="flex:1"><span>Mitteilung erfassen für</span><select id="ms-wahl"><option value="">Mitarbeiterin wählen …</option>${mitarbeiter.filter((m) => !m.mutterschutz?.et).map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select></label></div>
    <p class="mute klein">${esc(MS_HINWEIS)}</p>`;
  view.querySelectorAll('[data-ms]').forEach((b) => b.addEventListener('click', () => mutterschutzSheet(b.dataset.ms)));
  view.querySelector('#ms-wahl').addEventListener('change', (ev) => { if (ev.target.value) mutterschutzSheet(ev.target.value); });
}

async function mutterschutzSheet(id) {
  const { m, eigen } = await ladeMitarbeiter(id);
  if (!m) return;
  const ms = m.mutterschutz || {};
  const heute = heuteIso();
  const f = ms.et ? schutzfrist(ms) : null;
  const zeiten = (await store.list('zeiten').catch(() => [])).filter((z) => z.mitarbeiterId === m.id && z.datum >= (ms.gemeldetAm || plusTageIso(heute, -60)));
  const zv = ms.et ? msZeitenPruefung(zeiten, m) : [];
  const s = sheet(`<h3>🤰 Mutterschutz · ${esc(m.name)}</h3>
    ${f ? `<p class="hinweis-band" id="ms-frist">Schutzfrist ${r23Datum(f.von)} bis ${r23Datum(f.bis)} (${f.nachTage} Tage nach der Entbindung)</p>` : ''}
    ${zv.length ? `<div class="hinweis-band warn" id="ms-zeiten">⚠ ${zv.slice(0, 6).map((v) => `${esc(formatDatum(v.datum))}: ${esc(v.text)}`).join('<br>')}</div>` : ''}
    <form id="ms-f" class="stack">
      <input type="hidden" name="formular" value="1">
      <div class="reihe"><label class="feld"><span>Mitteilung am</span><input type="date" name="gemeldetAm" value="${esc(ms.gemeldetAm || heute)}"></label><label class="feld"><span>Errechneter Entbindungstermin</span><input type="date" name="et" required value="${esc(ms.et || '')}"></label></div>
      <div class="reihe"><label class="feld"><span>Tatsächliche Entbindung</span><input type="date" name="entbindung" value="${esc(ms.entbindung || '')}"></label><label class="feld"><span>Stillend bis (falls mitgeteilt)</span><input type="date" name="stillendBis" value="${esc(ms.stillendBis || '')}"></label></div>
      <label class="check"><input type="checkbox" name="verlaengert" ${ms.verlaengert ? 'checked' : ''}> Früh-/Mehrlingsgeburt oder Behinderung des Kindes (12 Wochen nach der Geburt)</label>
      <label class="feld"><span>Beschäftigungsverbot ab (ärztlich oder betrieblich)</span><input type="date" name="verbotAb" value="${esc(ms.verbotAb || '')}"></label>
      <h4 style="margin:8px 0 0">Pflichten des Betriebs</h4>
      ${MS_PFLICHTEN.map((p) => `<label class="check"><input type="checkbox" name="p_${p.id}" ${ms.pflichten?.[p.id] ? 'checked' : ''}> ${esc(p.titel)}${ms.pflichten?.[p.id] ? ` <small class="mute">${r23Datum(ms.pflichten[p.id])}</small>` : ''}</label>`).join('')}
      <h4 style="margin:8px 0 0">Nicht mehr einsetzen für</h4>
      ${MS_VERBOTE.map((v) => `<label class="check"><input type="checkbox" name="v_${v.id}" ${(ms.verbote || []).includes(v.id) || (!ms.et && ['spannung', 'absturz', 'heben', 'staub', 'nacht', 'sonntag', 'mehrarbeit', 'allein'].includes(v.id)) ? 'checked' : ''}> ${esc(v.titel)}</label>`).join('')}
      <label class="feld"><span>Notiz (keine Diagnosen)</span><textarea name="notiz" rows="2" maxlength="500">${esc(ms.notiz || '')}</textarea></label>
      <button class="btn block" type="submit">Speichern</button>
      ${ms.et ? '<button class="btn sekundaer block" type="button" id="ms-weg">Mutterschutz-Daten entfernen</button>' : ''}
      <p class="mute klein">${esc(MS_HINWEIS)}</p>
    </form>`);
  s.querySelector('#ms-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const neu = msAusEingabe({ ...formularDaten(ev.target), heute }, ms);
      await speichereAkte(m, eigen, { mutterschutz: neu, abwesenheiten: msAbwesenheiten(m.abwesenheiten || [], neu) });
      schliesseSheet(); toast('Gespeichert – Schutzfrist in der Plantafel gesperrt', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#ms-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Alle Mutterschutz-Daten dieser Mitarbeiterin löschen (z. B. nach Ende der Stillzeit)?', { ja: 'Entfernen', gefahr: true }))) return;
    await speichereAkte(m, eigen, { mutterschutz: null, abwesenheiten: msAbwesenheiten(m.abwesenheiten || [], null) });
    schliesseSheet(); toast('Entfernt', 'ok'); route();
  });
}

export async function renderEfkBestellungen() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const [mitarbeiter, termine, projekte, kunden] = await Promise.all([alleMitarbeiterR16(), tafel.termine().catch(() => []), store.list('projekte').catch(() => []), store.list('kunden').catch(() => [])]);
  const st = bestellungStand(mitarbeiter, { betrieb, heute });
  const eintraege = plantafelEintraege({ termine, kiProjekte: projekte, kiKunden: kunden });
  const tage = [0, 1, 2, 3, 4, 5, 6].map((i) => plusTageIso(heute, i));
  const trupp = tage.flatMap((t) => truppOhneFachkraft(eintraege, mitarbeiter, t).map((g) => ({ ...g, t })));
  const ROLLE = { vefk: 'VEFK', efk: 'Elektrofachkraft', efk_ft: 'EFK festgelegte Tätigkeiten', eup: 'Elektrotechnisch unterwiesen', azubi: 'Auszubildende/r', '': '–' };
  view.innerHTML = `${kopf({ zurueck: '#/arbeitsschutz' })}
    <h1 class="h1">⚡ VEFK & Bestellungen</h1>
    <p class="mute">Schriftliche Bestellung mit Unterschrift beider Seiten für VEFK, Elektrofachkraft, EFK für festgelegte Tätigkeiten und elektrotechnisch unterwiesene Person. Die Plantafel warnt, wenn ein Trupp keine Elektrofachkraft hat oder ein Azubi allein eingeteilt ist.</p>
    ${st.vefkFehlt ? '<p class="hinweis-band warn" id="be-vefk">⚠ Keine verantwortliche Elektrofachkraft bestellt. Trägt die Inhaberin bzw. der Inhaber selbst die Fachverantwortung (Meister), unten ankreuzen.</p>' : ''}
    <label class="check"><input type="checkbox" id="be-inhaber" ${betrieb.vefkInhaber ? 'checked' : ''}> Inhaber/in trägt die Fachverantwortung selbst (keine VEFK-Bestellung nötig)</label>
    <h2 class="h2">Rollen im Team</h2>
    <div class="karte" id="be-rollen">${mitarbeiter.filter((m) => !(m.austrittsdatum && m.austrittsdatum < heute)).map((m) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}</span><span class="zeile-sub" data-rolle="${esc(m.id)}">${esc(ROLLE[elektroRolle(m, heute)])}</span></span></div>`).join('')}</div>
    <h2 class="h2">Bestellungen <small>${st.liste.length}</small></h2>
    <div class="karte" id="be-liste">${st.liste.length ? st.liste.map(({ m, n, gilt, vollstaendig }) => `<button type="button" class="zeile" data-be="${esc(m.id)}|${esc(n.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)} · ${esc(BE_ARTEN[n.art].titel)}</span><span class="zeile-sub">${r23Datum(n.datum)}${n.bestellung?.bereich ? ` · ${esc(n.bestellung.bereich)}` : ''}${gilt ? '' : ' · abgelaufen'}</span></span><span class="marke ${vollstaendig ? 'ok' : 'warn'}">${vollstaendig ? 'unterschrieben' : 'Unterschrift fehlt'}</span></button>`).join('') : '<p class="leer">Noch keine Bestellung.</p>'}</div>
    <h2 class="h2">Trupps ohne Elektrofachkraft (7 Tage) <small>${trupp.length}</small></h2>
    <div class="karte" id="be-trupp">${trupp.length ? trupp.map((g) => `<${g.projektId ? `a href="#/p/${esc(g.projektId)}"` : 'div'} class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(formatDatum(g.t))} · ${esc(g.titel || 'Einsatz')}</span><span class="zeile-sub">${esc(g.namen.join(', '))}</span></span></${g.projektId ? 'a' : 'div'}>`).join('') : `<p class="leer">${truppCheckAktiv(mitarbeiter) ? 'Alle Trupps haben eine Elektrofachkraft.' : 'Check startet, sobald eine Elektrofachkraft (Nachweis oder Bestellung) eingetragen ist.'}</p>`}</div>
    <h2 class="h2">Neue Bestellung</h2>
    <form id="be-f" class="stack karte" style="padding:12px">
      <div class="reihe"><label class="feld"><span>Mitarbeiter</span><select name="mitarbeiterId" required><option value="">wählen …</option>${mitarbeiter.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select></label><label class="feld"><span>Art</span><select name="art">${r23Wahl(BE_ARTEN, 'efk')}</select></label></div>
      <label class="feld"><span>Verantwortungsbereich</span><input name="bereich" maxlength="200" required placeholder="z. B. gesamter Betrieb / Kundendienst / Baustellen Wohnungsbau"></label>
      <label class="feld"><span>Festgelegte Tätigkeiten (nur EFK-FT)</span><textarea name="taetigkeiten" rows="2" maxlength="500" placeholder="z. B. Austausch von Leuchtmitteln und Steckdosen gleicher Art"></textarea></label>
      <label class="feld"><span>Befugnisse (optional)</span><input name="befugnisse" maxlength="300" placeholder="Weisungsbefugnis, Freigabe von Arbeitsmitteln …"></label>
      <div class="reihe"><label class="feld"><span>Bestellt am</span><input type="date" name="datum" value="${heute}"></label><label class="feld"><span>Gültig bis (optional)</span><input type="date" name="gueltigBis"></label></div>
      <button class="btn block" type="submit">Bestellung anlegen</button>
    </form>
    <p class="mute klein">Ergänzt den Qualifikations-Check aus den Nachweisen (Arbeitsschutz). ${esc(BE_HINWEIS)}</p>`;
  view.querySelector('#be-inhaber').addEventListener('change', async (ev) => { await speichereBetrieb({ vefkInhaber: ev.target.checked }); route(); });
  view.querySelectorAll('[data-be]').forEach((b) => b.addEventListener('click', () => { const [mid, nid] = b.dataset.be.split('|'); efkBestellungSheet(mid, nid); }));
  view.querySelector('#be-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      const { m, eigen } = await ladeMitarbeiter(d.mitarbeiterId);
      if (!m) throw new Error('Bitte einen Mitarbeiter wählen.');
      const n = bestellungAusEingabe(d, { id: uid(), heute, von: betrieb.inhaber || meinName() });
      await speichereAkte(m, eigen, { nachweise: [...(m.nachweise || []).filter((x) => x.id !== n.id), n] });
      toast('Bestellung angelegt – jetzt unterschreiben lassen', 'ok');
      efkBestellungSheet(m.id, n.id);
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

async function efkBestellungSheet(mid, nid) {
  const { m, eigen } = await ladeMitarbeiter(mid);
  const n = (m?.nachweise || []).find((x) => x.id === nid);
  if (!n) return;
  const b = n.bestellung || {};
  const u = (x) => (x ? `✅ ${esc(x.name || '')} · ${esc(formatDatum(String(x.am || '').slice(0, 10)))}` : '— fehlt');
  const s = sheet(`<h3>⚡ ${esc(BE_ARTEN[n.art].titel)} · ${esc(m.name)}</h3>
    <div class="karte">
      <div class="zeile"><span class="zeile-main"><span class="zeile-titel">Bereich</span><span class="zeile-sub">${esc(b.bereich || '')}</span></span></div>
      ${b.taetigkeiten ? `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">Festgelegte Tätigkeiten</span><span class="zeile-sub">${esc(b.taetigkeiten)}</span></span></div>` : ''}
      <div class="zeile"><span class="zeile-main"><span class="zeile-titel">Unterschrift Betrieb</span><span class="zeile-sub" id="be-u-betrieb">${u(b.unterschriftBetrieb)}</span></span>${b.unterschriftBetrieb ? '' : '<button type="button" class="chip" data-be-u="betrieb">✍ unterschreiben</button>'}</div>
      <div class="zeile"><span class="zeile-main"><span class="zeile-titel">Unterschrift ${esc(m.name)}</span><span class="zeile-sub" id="be-u-ma">${u(b.unterschriftMa)}</span></span>${b.unterschriftMa ? '' : '<button type="button" class="chip" data-be-u="ma">✍ unterschreiben</button>'}</div>
    </div>
    <div class="reihe" style="margin-top:12px"><button type="button" class="btn sekundaer" id="be-pdf" style="flex:1">📄 Bestellungsurkunde (PDF)</button><button type="button" class="btn sekundaer" id="be-weg">Löschen</button></div>
    <p class="mute klein">${esc(BE_HINWEIS)}</p>`);
  s.querySelectorAll('[data-be-u]').forEach((x) => x.addEventListener('click', async () => {
    const wer = x.dataset.beU;
    const urk = bestellungUrkunde(n, m, { betrieb });
    const sig = await unterschreibenLassen({ titel: BE_ARTEN[n.art].titel, text: urk.texte.join('\n').slice(0, 900), name: wer === 'ma' ? m.name : (betrieb.inhaber || ''), ort: betrieb.ort || '' });
    if (!sig) return;
    const neu = bestellungUnterschrift(n, wer, sig);
    await speichereAkte(m, eigen, { nachweise: (m.nachweise || []).map((y) => (y.id === n.id ? neu : y)) });
    toast('Unterschrift gespeichert', 'ok');
    efkBestellungSheet(mid, nid);
  }));
  s.querySelector('#be-pdf').addEventListener('click', () => r23Pdf(BE_ARTEN[n.art].titel, `${m.name} · ${betrieb.firmenname || ''}`, bestellungUrkunde(n, m, { betrieb }), BE_HINWEIS));
  s.querySelector('#be-weg').addEventListener('click', async () => {
    if (!(await bestaetigen('Bestellung löschen?', { ja: 'Löschen', gefahr: true }))) return;
    await speichereAkte(m, eigen, { nachweise: (m.nachweise || []).filter((y) => y.id !== n.id) });
    schliesseSheet(); route();
  });
}

export async function renderEfz() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const mitarbeiter = await alleMitarbeiterR16();
  const satz = Number(betrieb.u1Satz) || U1_SATZ_STANDARD;
  const ue = efzUebersicht(mitarbeiter, { heute, monate: 18, satz, land: betrieb.bundesland || 'NW' });
  const auf = efzAufgaben(ue, { heute, u1: betrieb.u1 !== false });
  const besch = u1Beschaeftigte(mitarbeiter, heute);
  const summe = ue.flatMap((x) => x.faelle).filter((f) => !f.u1?.erstattetAm).reduce((n, f) => n + f.erst.erstattung, 0);
  view.innerHTML = `${kopf({ zurueck: '#/fehlzeiten' })}
    <h1 class="h1">🩺 Entgeltfortzahlung & U1</h1>
    <p class="mute">Aus den Krankmeldungen der Akte: 6-Wochen-Anspruch je Krankheit (auch über mehrere Krankmeldungen derselben Ursache), Wartezeit in den ersten 4 Wochen, Beginn des Krankengelds und die voraussichtliche U1-Erstattung. Die Fehlzeiten-Auswertung zeigt weiterhin den einfachen 6-Wochen-Hinweis; hier wird gerechnet.</p>
    <div class="kacheln">
      <div class="kachel"><span class="kachel-titel">Beschäftigte (U1-Zählung)</span><b id="efz-besch">${String(besch).replace('.', ',')}</b></div>
      <div class="kachel"><span class="kachel-titel">Erstattungssatz</span><b>${satz} %</b></div>
      <div class="kachel"><span class="kachel-titel">Noch zu erstatten (vorauss.)</span><b id="efz-summe">${esc(formatEuro(summe))}</b></div>
    </div>
    ${besch > U1_GRENZE ? `<p class="hinweis-band warn">Mehr als ${U1_GRENZE} Beschäftigte – der Betrieb nimmt in der Regel nicht am U1-Verfahren teil.</p>` : ''}
    ${auf.map((a) => `<p class="hinweis-band warn">${esc(a.text)}</p>`).join('')}
    <div class="reihe"><label class="feld"><span>U1-Erstattungssatz der Krankenkasse</span><select id="efz-satz">${[40, 50, 60, 65, 70, 75, 80].map((n) => `<option ${n === satz ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div id="efz-liste">${ue.length ? ue.map(({ m, faelle }) => `<div class="karte" style="margin-bottom:12px"><div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)}</span><span class="zeile-sub">${m.lohn ? `${esc(formatEuro(entgeltJeTag(m)))} je Arbeitstag` : 'kein Lohn in der Akte – Erstattung nicht berechenbar'}</span></span></div>
      ${faelle.slice().reverse().map((f) => `<button type="button" class="zeile" data-efz="${esc(m.id)}|${esc(f.key)}"><span class="zeile-main"><span class="zeile-titel">${r23Datum(f.von)} – ${r23Datum(f.bis)} · ${f.kalendertage} Tage${f.gruppe !== f.key ? ' · Fortsetzung' : ''}</span><span class="zeile-sub">${f.wartezeit ? 'Wartezeit · ' : ''}EFZ ${f.efzTage} Tage${f.efzBis ? ` bis ${r23Datum(f.efzBis)}` : ''}${f.krankengeldAb ? ` · Krankengeld ab ${r23Datum(f.krankengeldAb)}` : ''} · U1 ${esc(formatEuro(f.erst.erstattung))}${f.u1?.erstattetAm ? ' ✅ erstattet' : f.u1?.beantragtAm ? ' · beantragt' : ''}</span></span>${f.endeBald ? '<span class="marke warn">endet bald</span>' : ''}</button>`).join('')}</div>`).join('') : '<p class="leer">Keine Krankmeldungen in den letzten 18 Monaten.</p>'}</div>
    <p class="mute klein">Den Antrag stellst du über das Lohnprogramm bzw. das Lohnbüro (elektronisch, Erstattungsantrag U1). ${esc(EFZ_HINWEIS)}</p>`;
  view.querySelector('#efz-satz').addEventListener('change', async (ev) => { await speichereBetrieb({ u1Satz: Number(ev.target.value) }); route(); });
  view.querySelectorAll('[data-efz]').forEach((b) => b.addEventListener('click', () => { const [mid, key] = b.dataset.efz.split('|'); efzSheet(mid, key); }));
}

async function efzSheet(mid, key) {
  const { m, eigen } = await ladeMitarbeiter(mid);
  if (!m) return;
  const faelle = efzFaelle(m, { heute: heuteIso() });
  const f = faelle.find((x) => x.key === key);
  if (!f) return;
  const frueher = faelle.filter((x) => x.von < f.von);
  const u1 = m.efz?.u1?.[key] || {};
  const s = sheet(`<h3>🩺 ${esc(m.name)} · ${r23Datum(f.von)} – ${r23Datum(f.bis)}</h3>
    <form id="efz-f" class="stack">
      <label class="feld"><span>Gleiche Ursache wie (Fortsetzungserkrankung, laut Krankenkasse)</span><select name="gruppe"><option value="">eigene Krankheit</option>${frueher.map((x) => `<option value="${esc(x.gruppe)}" ${m.efz?.gruppen?.[key] === x.gruppe ? 'selected' : ''}>${r23Datum(x.von)} – ${r23Datum(x.bis)}</option>`).join('')}</select></label>
      <div class="reihe"><label class="feld"><span>U1 beantragt am</span><input type="date" name="beantragtAm" value="${esc(u1.beantragtAm || '')}"></label><label class="feld"><span>Erstattet am</span><input type="date" name="erstattetAm" value="${esc(u1.erstattetAm || '')}"></label></div>
      <label class="feld"><span>Erstatteter Betrag (€)</span><input name="betrag" inputmode="decimal" value="${esc(u1.betrag ?? '')}"></label>
      <button class="btn block" type="submit">Speichern</button>
      <p class="mute klein">Keine Diagnosen eintragen. Ob es dieselbe Krankheit ist, teilt die Krankenkasse auf Anfrage mit (Vorerkrankungsanfrage). ${esc(EFZ_HINWEIS)}</p>
    </form>`);
  s.querySelector('#efz-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    const betrag = Number(String(d.betrag || '').replace(',', '.')) || 0;
    const efz = efzSetzen(m.efz || {}, key, { gruppe: d.gruppe || '', u1: d.beantragtAm || d.erstattetAm || betrag ? { beantragtAm: d.beantragtAm || '', erstattetAm: d.erstattetAm || '', betrag } : null });
    await speichereAkte(m, eigen, { efz });
    schliesseSheet(); toast('Gespeichert', 'ok'); route({ scroll: window.scrollY });
  });
}

let dwMonatWahl = '';

export async function renderDienstwagen() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const monat = dwMonatWahl || heute.slice(0, 7);
  const [inventar, mitarbeiter, fahrten] = await Promise.all([store.list('inventar').catch(() => []), alleMitarbeiterR16(), store.list('fahrten').catch(() => [])]);
  const fz = inventar.filter((x) => x.art === 'fahrzeug' && !x._geloescht && !x.ausgemustert);
  const ue = dwUebersicht(inventar, mitarbeiter, { monat, fahrten });
  const auf = dwAufgaben(inventar, fahrten, { heute });
  const monate = [0, 1, 2, 3, 4, 5].map((i) => { const [j, mm] = heute.slice(0, 7).split('-').map(Number); const d = new Date(Date.UTC(j, mm - 1 - i, 1)); return d.toISOString().slice(0, 7); });
  view.innerHTML = `${kopf({ zurueck: '#/fahrtenbuch' })}
    <h1 class="h1">🚘 Dienstwagen · geldwerter Vorteil</h1>
    <p class="mute">Private Nutzung von Firmenwagen je Mitarbeiter und Monat: 1-%-Regel (0,5 % Plug-in-Hybrid, 0,25 % Elektro) plus Arbeitsweg, abzüglich Nutzungsentgelt – oder Fahrtenbuch-Methode mit den tatsächlichen Kosten. Ergebnis als CSV fürs Lohnbüro.</p>
    <div class="reihe"><label class="feld"><span>Monat</span><select id="dw-monat">${monate.map((x) => `<option ${x === monat ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
    ${auf.map((a) => `<p class="hinweis-band warn">${esc(a.text)}</p>`).join('')}
    <div class="karte" id="dw-liste">${ue.length ? ue.map(({ fz: f, m, wert }) => `<button type="button" class="zeile" data-dw="${esc(f.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)} · ${esc(f.name)}${f.kennzeichen ? ` (${esc(f.kennzeichen)})` : ''}</span><span class="zeile-sub">${wert.zeilen.map(([t, b]) => `${esc(t)}: ${esc(formatEuro(b))}`).join(' · ')}</span></span><b data-dw-summe>${esc(formatEuro(wert.summe))}</b></button>`).join('') : '<p class="leer">Kein Fahrzeug mit privater Nutzung in diesem Monat.</p>'}</div>
    <div class="reihe" style="margin-top:12px"><button type="button" class="btn sekundaer" id="dw-csv" ${ue.length ? '' : 'disabled'}>⬇️ CSV fürs Lohnbüro</button></div>
    <h2 class="h2">Fahrzeuge</h2>
    <div class="karte" id="dw-fz">${fz.length ? fz.map((f) => `<button type="button" class="zeile" data-dw="${esc(f.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(f.name)}${f.kennzeichen ? ` · ${esc(f.kennzeichen)}` : ''}</span><span class="zeile-sub">${f.dienstwagen ? `privat: ${esc(mitarbeiter.find((m) => m.id === f.dienstwagen.mitarbeiterId)?.name || '?')} · ${esc(DW_METHODEN[f.dienstwagen.methode])}` : 'keine private Nutzung'}</span></span></button>`).join('') : '<p class="leer">Keine Fahrzeuge im Inventar.</p>'}</div>
    <p class="mute klein">Das Fahrtenbuch bleibt die Alternative zur 1-%-Regel; Fahrten zur Arbeit für die Einzelbewertung kommen aus dem Fahrtenbuch (Art „Arbeitsweg“). ${esc(DW_HINWEIS)}</p>`;
  view.querySelector('#dw-monat').addEventListener('change', (ev) => { dwMonatWahl = ev.target.value; route(); });
  view.querySelectorAll('[data-dw]').forEach((b) => b.addEventListener('click', () => dienstwagenSheet(inventar.find((x) => x.id === b.dataset.dw), mitarbeiter)));
  view.querySelector('#dw-csv').addEventListener('click', () => plattform.speichere(new Blob([dwCsv(ue, monat)], { type: 'text/csv;charset=utf-8' }), `Dienstwagen-${monat}.csv`));
}

function dienstwagenSheet(fz, mitarbeiter) {
  if (!fz) return;
  const dw = fz.dienstwagen || {};
  const s = sheet(`<h3>🚘 ${esc(fz.name)}</h3>
    <form id="dw-f" class="stack">
      <label class="feld"><span>Privat genutzt von</span><select name="mitarbeiterId"><option value="">niemand (keine private Nutzung)</option>${mitarbeiter.map((m) => `<option value="${esc(m.id)}" ${m.id === dw.mitarbeiterId ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
      <div class="reihe"><label class="feld"><span>Methode</span><select name="methode">${r23Wahl(DW_METHODEN, dw.methode || 'pauschal')}</select></label><label class="feld"><span>Antrieb</span><select name="antrieb">${r23Wahl(DW_ANTRIEBE, dw.antrieb || 'verbrenner')}</select></label></div>
      <div class="reihe"><label class="feld"><span>Bruttolistenpreis inkl. Sonderausstattung (€)</span><input name="listenpreis" inputmode="decimal" value="${esc(dw.listenpreis || '')}"></label><label class="feld"><span>Angeschafft am</span><input type="date" name="anschaffung" value="${esc(dw.anschaffung || '')}"></label></div>
      <div class="reihe"><label class="feld"><span>Arbeitsweg</span><select name="weg">${r23Wahl(DW_WEG, dw.weg || 'monat')}</select></label><label class="feld"><span>Entfernung Wohnung – Betrieb (km)</span><input name="entfernungKm" inputmode="numeric" value="${esc(dw.entfernungKm || '')}"></label></div>
      <div class="reihe"><label class="feld"><span>Nutzungsentgelt des Mitarbeiters je Monat (€)</span><input name="zuzahlung" inputmode="decimal" value="${esc(dw.zuzahlung || '')}"></label><label class="feld"><span>Gesamtkosten im Jahr (nur Fahrtenbuch, €)</span><input name="kostenJahr" inputmode="decimal" value="${esc(dw.kostenJahr || '')}"></label></div>
      <div class="reihe"><label class="feld"><span>Ab</span><input type="date" name="ab" value="${esc(dw.ab || '')}"></label><label class="feld"><span>Bis</span><input type="date" name="bis" value="${esc(dw.bis || '')}"></label></div>
      <button class="btn block" type="submit">Speichern</button>
      <p class="mute klein">${esc(DW_HINWEIS)}</p>
    </form>`);
  s.querySelector('#dw-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      await inventarAendern(fz.id, (x) => { const neu = { ...x }; if (d.mitarbeiterId) neu.dienstwagen = dwAusEingabe(d, x.dienstwagen || {}); else delete neu.dienstwagen; return neu; });
      schliesseSheet(); toast('Gespeichert', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

const ABW_SONDER = { mutterschutz: 'Mutterschutz', beschaeftigungsverbot: 'Beschäftigungsverbot', elternzeit: 'Elternzeit', pflegezeit: 'Pflegezeit' };

const r24Aktiv = async () => { const h = heuteIso(); return (await alleMitarbeiterR16()).filter((m) => !(m.austrittsdatum && m.austrittsdatum < h)); };

const r24MaWahl = (ma, id, text) => `<label class="feld" style="flex:1"><span>${esc(text)}</span><select id="${id}"><option value="">Mitarbeiter wählen …</option>${ma.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select></label>`;

export async function renderElternzeit() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const ma = await r24Aktiv();
  const beschaeftigte = r24Beschaeftigte(ma, heute);
  const mit = ma.filter((m) => (m.familienzeiten || []).length).map((m) => ({ m, st: ezStand(m, { heute, beschaeftigte }) }));
  view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter' })}
    <h1 class="h1">👶 Elternzeit & Pflegezeit</h1>
    <p class="mute">Anmeldung erfassen, Fristen und Kündigungsschutz prüfen, Rückkehr planen. Die Zeit wird in der Plantafel gesperrt (bei Teilzeit nicht). Nur in der Akte im Büro – nichts davon in der Mitarbeiter-App.</p>
    <p class="mute klein">${beschaeftigte} Beschäftigte ohne Azubis – ${beschaeftigte > 15 ? 'Anspruch auf Teilzeit in der Elternzeit und auf Pflegezeit besteht.' : 'kein Anspruch auf Teilzeit/Pflegezeit (bis 15 Beschäftigte), freiwillig möglich.'}</p>
    <div class="karte" id="ez-liste">${mit.length ? mit.flatMap(({ m, st }) => st.liste.map(({ e, p }) => `<button type="button" class="zeile" data-ez="${esc(m.id)}|${esc(e.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)} · ${esc(EZ_ARTEN[e.art])}${e.teilzeitStd ? ` (Teilzeit ${String(e.teilzeitStd).replace('.', ',')} Std.)` : ''}</span><span class="zeile-sub">${r23Datum(e.von)} – ${r23Datum(e.bis)}${p.laeuft ? ` · Rückkehr ${r23Datum(p.rueckkehr)}` : ''}${p.kschutzAb ? ` · Kündigungsschutz ab ${r23Datum(p.kschutzAb)}` : ''}${p.hinweise.length ? ` · ⚠ ${esc(p.hinweise[0].text)}` : ''}</span></span><span class="marke ${p.vorbei ? 'grau' : p.laeuft ? 'ok' : 'warn'}">${p.vorbei ? 'vorbei' : p.laeuft ? 'läuft' : 'geplant'}</span></button>`)).join('') : '<p class="leer">Noch nichts erfasst.</p>'}</div>
    <div class="reihe" style="margin-top:12px">${r24MaWahl(ma, 'ez-wahl', 'Anmeldung erfassen für')}</div>
    <p class="mute klein">${esc(EZ_HINWEIS)}</p>`;
  view.querySelectorAll('[data-ez]').forEach((b) => b.addEventListener('click', () => { const [mid, eid] = b.dataset.ez.split('|'); ezSheet(mid, eid, beschaeftigte); }));
  view.querySelector('#ez-wahl').addEventListener('change', (ev) => { if (ev.target.value) ezSheet(ev.target.value, '', beschaeftigte); });
}

async function ezSheet(id, eintragId, beschaeftigte) {
  const { m, eigen } = await ladeMitarbeiter(id);
  if (!m) return;
  const heute = heuteIso();
  const liste = m.familienzeiten || [];
  const e = liste.find((x) => x.id === eintragId) || {};
  const p = e.von ? ezPruefung(e, { beschaeftigte, heute }) : null;
  const jahr = Number(heute.slice(0, 4));
  const kj = e.von ? [...new Set([Number(e.von.slice(0, 4)), Number(e.bis.slice(0, 4))])] : [];
  const kuerz = kj.map((j) => ({ j, k: ezUrlaubsKuerzung(m, j) })).filter((x) => x.k.tage > 0);
  const s = sheet(`<h3>👶 ${esc(m.name)}</h3>
    ${p ? `<div class="hinweis-band ${p.hinweise.length ? 'warn' : ''}" id="ez-pruef">${p.frist ? `Anmeldefrist: ${r23Datum(p.frist)} ${p.fristOk ? '✓' : '⚠'}<br>` : ''}Kündigungsschutz ${p.kschutzAb ? `${r23Datum(p.kschutzAb)} – ${r23Datum(p.kschutzBis)}` : 'ab Anmeldung'}<br>Rückkehr am ${r23Datum(p.rueckkehr)}${p.hinweise.map((h) => `<br>⚠ ${esc(h.text)}`).join('')}</div>` : ''}
    <form id="ez-f" class="stack">
      <label class="feld"><span>Art</span><select name="art">${Object.entries(EZ_ARTEN).map(([k, t]) => `<option value="${k}" ${(e.art || 'elternzeit') === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <div class="reihe"><label class="feld"><span>Beginn</span><input type="date" name="von" required value="${esc(e.von || '')}"></label><label class="feld"><span>Ende</span><input type="date" name="bis" required value="${esc(e.bis || '')}"></label></div>
      <div class="reihe"><label class="feld"><span>Geburt des Kindes (bei Elternzeit)</span><input type="date" name="geburt" value="${esc(e.geburt || '')}"></label><label class="feld"><span>Kind / Angehörige(r)</span><input name="kind" maxlength="60" value="${esc(e.kind || '')}" placeholder="optional, z. B. Vorname"></label></div>
      <div class="reihe"><label class="feld"><span>Schriftlich angemeldet am</span><input type="date" name="angemeldetAm" value="${esc(e.angemeldetAm || '')}"></label><label class="feld"><span>Teilzeit (Std./Woche, leer = ganz frei)</span><input name="teilzeitStd" inputmode="decimal" value="${esc(e.teilzeitStd || '')}"></label></div>
      <label class="feld"><span>Notiz</span><input name="notiz" maxlength="300" value="${esc(e.notiz || '')}"></label>
      <button class="btn block" type="submit">Speichern</button>
      ${kuerz.length ? `<button class="btn sekundaer block" type="button" id="ez-kuerz">Urlaub kürzen: ${kuerz.map((x) => `${x.j} −${String(x.k.tage).replace('.', ',')} Tage`).join(', ')}</button>
      <p class="mute klein" style="margin-top:-4px">Die Kürzung (1/12 je vollem Monat Elternzeit, § 17 BEEG) muss gegenüber ${esc(m.name)} erklärt werden – am besten vor oder während der Elternzeit. Sie wird im Urlaubskonto und in der Mitarbeiter-App als Korrektur geführt.</p>` : ''}
      ${e.von ? '<button class="btn sekundaer block" type="button" id="ez-pdf">📄 Bestätigung als PDF</button><button class="btn sekundaer block" type="button" id="ez-weg">Eintrag löschen</button>' : ''}
      <p class="mute klein">${esc(EZ_HINWEIS)}</p>
    </form>`);
  const speichern = async (neuListe, extra = {}) => {
    await speichereAkte(m, eigen, { familienzeiten: neuListe, abwesenheiten: ezAbwesenheiten(m.abwesenheiten || [], neuListe), ...extra });
  };
  s.querySelector('#ez-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const neu = ezAusEingabe(formularDaten(ev.target), { id: e.id || `fz${uid()}` });
      neu.kuerzungErklaert = !!e.kuerzungErklaert;
      await speichern([...liste.filter((x) => x.id !== neu.id), neu]);
      schliesseSheet(); toast(neu.teilzeitStd ? 'Gespeichert' : 'Gespeichert – Zeitraum in der Plantafel gesperrt', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#ez-kuerz')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`Urlaubskürzung für ${m.name} eintragen? Bitte die Kürzung auch schriftlich erklären.`, { ja: 'Eintragen' }))) return;
    const korr = { ...(m.urlaubKorrektur || {}) };
    for (const { j, k } of kuerz) korr[j] = { ...(typeof korr[j] === 'object' ? korr[j] : {}), ez: -k.tage };
    await speichern(liste.map((x) => (x.id === e.id ? { ...x, kuerzungErklaert: true } : x)), { urlaubKorrektur: korr });
    schliesseSheet(); toast('Urlaubskonto korrigiert', 'ok'); route();
  });
  s.querySelector('#ez-pdf')?.addEventListener('click', () => r24Pdf(`Bestätigung ${EZ_ARTEN[e.art]}`, m.name, {
    aufzaehlung: false,
    texte: [`${betrieb.ort || ''}, ${formatDatum(heute)}`, `Bestätigung der ${EZ_ARTEN[e.art]}`, `${m.name},`,
      `wir bestätigen den Eingang Ihrer Anmeldung${e.angemeldetAm ? ` vom ${formatDatum(e.angemeldetAm)}` : ''} und Ihre ${EZ_ARTEN[e.art]} vom ${formatDatum(e.von)} bis zum ${formatDatum(e.bis)}${e.teilzeitStd ? ` mit einer Teilzeit von ${String(e.teilzeitStd).replace('.', ',')} Stunden pro Woche` : ''}.`,
      e.art === 'elternzeit' && !e.teilzeitStd ? `Für jeden vollen Kalendermonat der Elternzeit kürzen wir Ihren Erholungsurlaub um ein Zwölftel (§ 17 Abs. 1 BEEG).${kuerz.length ? ` Das sind ${kuerz.map((x) => `${String(x.k.tage).replace('.', ',')} Tage für ${x.j}`).join(' und ')}.` : ''}` : '',
      `Wir freuen uns auf Ihre Rückkehr am ${formatDatum(p?.rueckkehr || e.bis)}.`, 'Mit freundlichen Grüßen', '', '______________________________', betrieb.inhaber || betrieb.firmenname || ''].filter((x) => x !== ''),
  }));
  s.querySelector('#ez-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Diesen Eintrag löschen?', { ja: 'Löschen', gefahr: true }))) return;
    await speichern(liste.filter((x) => x.id !== e.id)); schliesseSheet(); toast('Gelöscht', 'ok'); route();
  });
  void jahr;
}

export async function renderSchwerbehinderung() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const jahr = Number(heute.slice(0, 4));
  const ma = await alleMitarbeiterR16();
  const aktiv = ma.filter((m) => !(m.austrittsdatum && m.austrittsdatum < heute));
  const mit = aktiv.filter((m) => m.schwerbehinderung).map((m) => ({ m, st: sbStand(m, heute) }));
  const vj = sbQuote(ma, jahr - 1);
  const lj = sbQuote(ma, jahr);
  const gemeldet = betrieb.sbGemeldet || {};
  const quoteHtml = (q, j) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${j}: ${String(q.apSchnitt).replace('.', ',')} Arbeitsplätze im Schnitt</span><span class="zeile-sub">${q.pflichtig ? `Pflicht ab 20: ${q.monate[0]?.pflicht ?? 0}–${Math.max(...q.monate.map((x) => x.pflicht))} Pflichtplatz/-plätze · besetzt im Schnitt ${String(q.besetztSchnitt).replace('.', ',')} · Quote ${String(q.quote).replace('.', ',')} % · ${q.unbesetztMonate} unbesetzte Pflichtplatz-Monate${q.betrag !== null ? ` · Ausgleichsabgabe ca. ${esc(formatEuro(q.betrag))}` : q.unbesetztMonate ? ' · Ausgleichsabgabe nach der Staffel für kleinere Betriebe' : ''}` : 'Unter 20 Arbeitsplätzen – keine Beschäftigungspflicht, keine Anzeige'}</span></span>${q.pflichtig ? `<span class="marke ${q.unbesetztMonate ? 'warn' : 'ok'}">${q.unbesetztMonate ? 'Abgabe' : 'erfüllt'}</span>` : ''}</div>`;
  view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter' })}
    <h1 class="h1">♿ Schwerbehinderung & Gleichstellung</h1>
    <p class="mute">Zusatzurlaub, besonderer Kündigungsschutz, Ausweis-Ablauf und – ab 20 Arbeitsplätzen – Beschäftigungsquote, Anzeige bis 31.03. und Ausgleichsabgabe. Nur in der Akte im Büro.</p>
    <div class="karte" id="sb-liste">${mit.length ? mit.map(({ m, st }) => `<button type="button" class="zeile" data-sb="${esc(m.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)} · GdB ${st.gdb}${st.art === 'gleichgestellt' ? ' (gleichgestellt)' : ''}</span><span class="zeile-sub">${st.zusatz ? `Zusatzurlaub ${jahr}: ${st.zusatz} Tage · ` : ''}${st.unbefristet ? 'Ausweis unbefristet' : st.ausweisBis ? `Ausweis bis ${r23Datum(st.ausweisBis)}` : 'Ausweis-Ende fehlt'}${st.kschutz ? ' · Kündigung nur mit Zustimmung des Integrationsamts' : ''}</span></span><span class="marke ${!st.aktiv ? 'grau' : st.ablauf !== null && st.ablauf <= 60 ? 'warn' : 'ok'}">${!st.aktiv ? 'abgelaufen' : st.ablauf !== null && st.ablauf <= 60 ? 'Ausweis' : 'aktiv'}</span></button>`).join('') : '<p class="leer">Niemand erfasst.</p>'}</div>
    <div class="reihe" style="margin-top:12px">${r24MaWahl(aktiv.filter((m) => !m.schwerbehinderung), 'sb-wahl', 'Bescheid erfassen für')}</div>
    <h2 class="h2">Beschäftigungsquote (5 %)</h2>
    <div class="karte" id="sb-quote">${quoteHtml(vj, jahr - 1)}${quoteHtml(lj, jahr)}</div>
    ${vj.pflichtig ? `<div class="reihe" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button type="button" class="btn sekundaer" id="sb-csv">⬇ Monatswerte ${jahr - 1} (CSV)</button>${gemeldet[jahr - 1] ? `<span class="mute klein">✓ Anzeige ${jahr - 1} erledigt am ${r23Datum(gemeldet[jahr - 1])}</span>` : `<button type="button" class="btn sekundaer" id="sb-gemeldet">✓ Anzeige ${jahr - 1} erledigt (IW-Elan / REHADAT)</button>`}</div>` : ''}
    <p class="mute klein">Gezählt werden Arbeitsplätze mit mindestens 18 Std./Woche, Azubis nicht. Schwerbehinderte Azubis zählen doppelt. Beträge der Ausgleichsabgabe (2026: 155/275/405/815 € je Monat und unbesetztem Platz ab 60 Arbeitsplätzen) bitte vor der Zahlung prüfen – für kleinere Betriebe gelten Sonderregeln. ${esc(SB_HINWEIS)}</p>`;
  view.querySelectorAll('[data-sb]').forEach((b) => b.addEventListener('click', () => sbSheet(b.dataset.sb)));
  view.querySelector('#sb-wahl').addEventListener('change', (ev) => { if (ev.target.value) sbSheet(ev.target.value); });
  view.querySelector('#sb-csv')?.addEventListener('click', () => r24Csv(`\ufeffMonat;Arbeitsplätze;Pflichtplätze;besetzt;unbesetzt\r\n${vj.monate.map((x) => [x.monat, String(x.ap).replace('.', ','), x.pflicht, String(x.besetzt).replace('.', ','), x.unbesetzt].join(';')).join('\r\n')}\r\n`, `Schwerbehinderte-Anzeige-${jahr - 1}.csv`));
  view.querySelector('#sb-gemeldet')?.addEventListener('click', async () => { await speichereBetrieb({ sbGemeldet: { ...gemeldet, [jahr - 1]: heute } }); toast('Vermerkt', 'ok'); route(); });
}

async function sbSheet(id) {
  const { m, eigen } = await ladeMitarbeiter(id);
  if (!m) return;
  const heute = heuteIso();
  const jahr = Number(heute.slice(0, 4));
  const sb = m.schwerbehinderung || {};
  const zus = m.schwerbehinderung ? zusatzurlaub(m, jahr) : 0;
  const s = sheet(`<h3>♿ ${esc(m.name)}</h3>
    <form id="sb-f" class="stack">
      <label class="feld"><span>Art</span><select name="art">${Object.entries(SB_ARTEN).map(([k, t]) => `<option value="${k}" ${(sb.art || 'schwerbehindert') === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <div class="reihe"><label class="feld"><span>Grad der Behinderung</span><input name="gdb" inputmode="numeric" required value="${esc(sb.gdb || '')}" placeholder="50"></label><label class="feld"><span>Gilt seit (Bescheid)</span><input type="date" name="seit" required value="${esc(sb.seit || '')}"></label></div>
      <div class="reihe"><label class="feld"><span>Ausweis gültig bis</span><input type="date" name="ausweisBis" value="${esc(sb.ausweisBis || '')}"></label><label class="feld"><span>Nachweis gesehen am</span><input type="date" name="nachweisGesehen" value="${esc(sb.nachweisGesehen || heute)}"></label></div>
      <label class="check"><input type="checkbox" name="unbefristet" ${sb.unbefristet ? 'checked' : ''}> Ausweis unbefristet</label>
      <label class="feld"><span>Notiz (keine Diagnosen)</span><input name="notiz" maxlength="300" value="${esc(sb.notiz || '')}"></label>
      <button class="btn block" type="submit">Speichern</button>
      ${zus ? `<button class="btn sekundaer block" type="button" id="sb-urlaub">Zusatzurlaub ${jahr}: ${zus} Tage ins Urlaubskonto</button>` : ''}
      ${m.schwerbehinderung ? '<button class="btn sekundaer block" type="button" id="sb-weg">Angaben entfernen</button>' : ''}
      <p class="mute klein">Nur speichern, was ${esc(m.name)} freiwillig mitgeteilt hat (Kopie des Ausweises nicht nötig). ${esc(SB_HINWEIS)}</p>
    </form>`);
  s.querySelector('#sb-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const neu = sbAusEingabe(formularDaten(ev.target));
      await speichereAkte(m, eigen, { schwerbehinderung: neu });
      schliesseSheet(); toast('Gespeichert', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#sb-urlaub')?.addEventListener('click', async () => {
    const korr = { ...(m.urlaubKorrektur || {}) };
    korr[jahr] = { ...(typeof korr[jahr] === 'object' ? korr[jahr] : {}), sb: zus };
    await speichereAkte(m, eigen, { urlaubKorrektur: korr });
    schliesseSheet(); toast(`+${zus} Tage im Urlaubskonto ${jahr}`, 'ok'); route();
  });
  s.querySelector('#sb-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Angaben zur Schwerbehinderung löschen?', { ja: 'Entfernen', gefahr: true }))) return;
    const korr = { ...(m.urlaubKorrektur || {}) };
    for (const j of Object.keys(korr)) if (typeof korr[j] === 'object') { const { sb: _sb, ...rest } = korr[j]; korr[j] = rest; }
    await speichereAkte(m, eigen, { schwerbehinderung: null, urlaubKorrektur: korr });
    schliesseSheet(); toast('Entfernt', 'ok'); route();
  });
}

export async function renderZeugnis() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const ma = await alleMitarbeiterR16();
  const mit = ma.filter((m) => (m.zeugnisse || []).length);
  view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter' })}
    <h1 class="h1">📜 Arbeitszeugnis</h1>
    <p class="mute">Einfaches, qualifiziertes oder Zwischenzeugnis aus Bausteinen – ohne KI. Tätigkeiten, Bestellungen und Nachweise kommen aus der Akte, die Bewertung wählst du je Bereich (1 = sehr gut bis 4 = ausreichend).</p>
    <div class="karte" id="zg-liste">${mit.length ? mit.flatMap((m) => m.zeugnisse.map((z) => `<button type="button" class="zeile" data-zg="${esc(m.id)}|${esc(z.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.name)} · ${z.zwischen ? 'Zwischenzeugnis' : esc(ZG_ARTEN[z.art])}</span><span class="zeile-sub">${r23Datum(z.datum)}${zeugnisNote(z) ? ` · Note ${String(zeugnisNote(z)).replace('.', ',')}` : ''}</span></span><span class="pfeil">›</span></button>`)).join('') : '<p class="leer">Noch kein Zeugnis erstellt.</p>'}</div>
    <div class="reihe" style="margin-top:12px">${r24MaWahl(ma, 'zg-wahl', 'Neues Zeugnis für')}</div>
    <p class="mute klein">${esc(ZG_HINWEIS)}</p>`;
  view.querySelectorAll('[data-zg]').forEach((b) => b.addEventListener('click', () => { const [mid, zid] = b.dataset.zg.split('|'); zeugnisSheet(mid, zid); }));
  view.querySelector('#zg-wahl').addEventListener('change', (ev) => { if (ev.target.value) zeugnisSheet(ev.target.value, ''); });
}

async function zeugnisSheet(id, zid) {
  const { m, eigen } = await ladeMitarbeiter(id);
  if (!m) return;
  const heute = heuteIso();
  const z = (m.zeugnisse || []).find((x) => x.id === zid) || null;
  const qualis = [...new Set((m.nachweise || []).filter((n) => QUALI_ARTEN[n.art] || n.titel).map((n) => (QUALI_ARTEN[n.art]?.titel || n.titel || '').replace(/^Bestellung /, '')).filter(Boolean))];
  const noteWahl = (b) => `<label class="feld"><span>${esc(b.titel)}</span><select name="n_${b.id}">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${(z?.noten?.[b.id] ?? 2) === n ? 'selected' : ''}>${n} – ${['sehr gut', 'gut', 'befriedigend', 'ausreichend'][n - 1]}</option>`).join('')}</select></label>`;
  const s = sheet(`<h3>📜 Zeugnis · ${esc(m.name)}</h3>
    <form id="zg-f" class="stack">
      <div class="reihe"><label class="feld"><span>Art</span><select name="art">${Object.entries(ZG_ARTEN).map(([k, t]) => `<option value="${k}" ${(z?.art || 'qualifiziert') === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label><label class="feld"><span>Anrede</span><select name="geschlecht">${[['m', 'Herr'], ['w', 'Frau'], ['d', 'neutral (Name)']].map(([k, t]) => `<option value="${k}" ${(z?.geschlecht || (m.anrede === 'Frau' ? 'w' : m.anrede === 'Herr' ? 'm' : 'd')) === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <label class="check"><input type="checkbox" name="zwischen" ${z?.zwischen ? 'checked' : ''}> Zwischenzeugnis (Beschäftigung läuft weiter)</label>
      <div class="reihe"><label class="feld"><span>Position</span><input name="position" maxlength="80" value="${esc(z?.position || m.funktion || 'Elektroniker')}"></label><label class="feld"><span>Datum</span><input type="date" name="datum" value="${esc(z?.datum || heute)}"></label></div>
      <label class="feld"><span>Tätigkeiten (eine je Zeile)</span><textarea name="taetigkeiten" rows="5" required>${esc((z?.taetigkeiten || ['Elektroinstallation in Wohn- und Gewerbegebäuden', 'Montage und Anschluss von Verteilern und Zählerschränken', 'Prüfung und Messung nach DIN VDE 0100-600', 'Fehlersuche und Kundendienst']).join('\n'))}</textarea></label>
      ${qualis.length ? `<p class="mute klein">Aus der Akte übernommen: ${esc(qualis.join(', '))}</p>` : ''}
      <h4 style="margin:6px 0 0">Bewertung (nur qualifiziertes Zeugnis)</h4>
      ${ZG_BEREICHE.map(noteWahl).join('')}
      <div class="reihe"><label class="feld"><span>Austritt</span><input type="date" name="austritt" value="${esc(z?.austritt || m.austrittsdatum || '')}"></label><label class="feld"><span>Grund</span><select name="grund">${Object.entries(ZG_GRUENDE).map(([k, t]) => `<option value="${k}" ${(z?.grund || 'keiner') === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>
      <label class="feld"><span>Anlass (Zwischenzeugnis)</span><input name="anlass" maxlength="120" value="${esc(z?.anlass || '')}" placeholder="z. B. Vorgesetztenwechsel, auf eigenen Wunsch"></label>
      <label class="feld"><span>Besondere Leistungen / Projekte (optional)</span><textarea name="zusatz" rows="2" maxlength="800">${esc(z?.zusatz || '')}</textarea></label>
      <label class="feld"><span>Unterschrift</span><input name="unterzeichner" maxlength="80" value="${esc(z?.unterzeichner || betrieb.inhaber || '')}"></label>
      <button class="btn block" type="submit">Speichern & PDF</button>
      ${z ? '<button class="btn sekundaer block" type="button" id="zg-weg">Zeugnis löschen</button>' : ''}
      <p class="mute klein">${esc(ZG_HINWEIS)}</p>
    </form>`);
  s.querySelector('#zg-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const neu = zeugnisAusEingabe(formularDaten(ev.target), { id: z?.id || `zg${uid()}`, heute });
      await speichereAkte(m, eigen, { zeugnisse: [...(m.zeugnisse || []).filter((x) => x.id !== neu.id), neu] });
      const absaetze = zeugnisText(neu, m, { betrieb, qualis });
      schliesseSheet();
      r24Pdf(neu.zwischen ? 'Zwischenzeugnis' : 'Arbeitszeugnis', m.name, {
        aufzaehlung: false, dateiname: `Zeugnis-${m.name.replace(/[^\wäöüÄÖÜß-]+/g, '-')}.pdf`,
        texte: [...absaetze, '', `${betrieb.ort || ''}, ${formatDatum(neu.datum)}`, '', '', '______________________________', [neu.unterzeichner, betrieb.firmenname].filter(Boolean).join(', ')].filter((x, i, a) => x !== '' || a[i - 1] !== ''),
      });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#zg-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Dieses Zeugnis aus der Akte löschen?', { ja: 'Löschen', gefahr: true }))) return;
    await speichereAkte(m, eigen, { zeugnisse: (m.zeugnisse || []).filter((x) => x.id !== z.id) });
    schliesseSheet(); toast('Gelöscht', 'ok'); route();
  });
}

const bwDok = async () => ({ id: BW_DOK_ID, art: 'bewerbungen', stellen: [], bewerbungen: [], ...((await store.get('akte', BW_DOK_ID).catch(() => null)) || {}) });

const bwSpeichern = (dok) => store.put('akte', { ...dok, id: BW_DOK_ID, art: 'bewerbungen', geaendertAm: new Date().toISOString() });

export async function renderBewerbungen() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const dok = await bwDok();
  const st = JSON.parse(sessionStorage.getItem('kk-bw') || '{"status":"offen"}');
  const alle = bwListe(dok, { heute });
  const zaehl = { offen: alle.filter((b) => BW_OFFEN.includes(b.status)).length, ...Object.fromEntries(Object.keys(BW_STATUS).map((k) => [k, alle.filter((b) => b.status === k).length])) };
  const liste = st.status === 'offen' ? alle.filter((b) => BW_OFFEN.includes(b.status)) : st.status === 'alle' ? alle : alle.filter((b) => b.status === st.status);
  const stelleName = (sid) => (dok.stellen || []).find((x) => x.id === sid)?.titel || 'Initiativ';
  const faellig = alle.filter((b) => b.loeschFaellig);
  view.innerHTML = `${kopf({ zurueck: '#/mitarbeiter', rechts: '<button type="button" class="rund primaer" id="bw-neu" aria-label="Neue Bewerbung">＋</button>' })}
    <h1 class="h1">📨 Bewerbungen</h1>
    <p class="mute">Offene Stellen, Bewerbungen mit Status, Vorstellungsgespräch und Probearbeit, Antwort-Vorlagen und Löschfrist. Bei Zusage legt die App die Mitarbeiterakte an und startet die Einarbeitung.</p>
    ${faellig.length ? `<div class="hinweis-band warn" id="bw-loeschen">🗑 ${faellig.length} abgesagte Bewerbung${faellig.length === 1 ? '' : 'en'} älter als 6 Monate <button type="button" class="btn klein" id="bw-loeschen-jetzt">Jetzt löschen</button></div>` : ''}
    <div class="chips-wrap al-filter" id="bw-filter">${[['offen', 'Offen'], ['zusage', 'Zusage'], ['absage', 'Absage'], ['alle', 'Alle']].map(([k, t]) => `<button type="button" class="chip ${st.status === k ? '' : 'grau'}" data-bwf="${k}">${t} <span class="chip-zahl">${k === 'alle' ? alle.length : zaehl[k] || 0}</span></button>`).join('')}</div>
    <div class="karte" id="bw-liste" style="margin-top:10px">${liste.length ? liste.map((b) => `<button type="button" class="zeile" data-bw="${esc(b.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(b.name)}</span><span class="zeile-sub">${esc(stelleName(b.stelleId))} · seit ${r23Datum(b.eingang)}${b.termin ? ` · 📅 ${esc(r23Datum(b.termin.slice(0, 10)))}${b.termin.length > 10 ? ` ${esc(b.termin.slice(11, 16))}` : ''}` : ''}${b.loeschAm ? ` · löschen ab ${r23Datum(b.loeschAm)}` : ''}</span></span><span class="marke ${b.status === 'zusage' ? 'ok' : ['absage', 'zurueck'].includes(b.status) ? 'grau' : b.status === 'eingang' && b.tage >= 7 ? 'warn' : ''}">${esc(BW_STATUS[b.status])}</span></button>`).join('') : '<p class="leer">Keine Bewerbungen.</p>'}</div>
    <h2 class="h2">Stellen</h2>
    <div class="karte" id="bw-stellen">${(dok.stellen || []).length ? dok.stellen.map((x) => `<button type="button" class="zeile" data-stelle="${esc(x.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(x.titel)}</span><span class="zeile-sub">${esc({ vollzeit: 'Vollzeit', teilzeit: 'Teilzeit', ausbildung: 'Ausbildung', minijob: 'Minijob' }[x.art])}${x.ab ? ` · ab ${r23Datum(x.ab)}` : ''} · ${alle.filter((b) => b.stelleId === x.id && BW_OFFEN.includes(b.status)).length} offen</span></span><span class="marke ${x.offen ? 'ok' : 'grau'}">${x.offen ? 'offen' : 'besetzt'}</span></button>`).join('') : '<p class="leer">Noch keine Stelle angelegt.</p>'}</div>
    <button type="button" class="btn sekundaer block" id="stelle-neu" style="margin-top:10px">＋ Stelle anlegen</button>
    <p class="mute klein">${esc(BW_HINWEIS)}</p>`;
  view.querySelectorAll('[data-bwf]').forEach((b) => b.addEventListener('click', () => { sessionStorage.setItem('kk-bw', JSON.stringify({ status: b.dataset.bwf })); route(); }));
  view.querySelectorAll('[data-bw]').forEach((b) => b.addEventListener('click', () => bewerbungSheet(b.dataset.bw)));
  view.querySelector('#bw-neu').addEventListener('click', () => bewerbungSheet(''));
  view.querySelector('#stelle-neu').addEventListener('click', () => stelleSheet(''));
  view.querySelectorAll('[data-stelle]').forEach((b) => b.addEventListener('click', () => stelleSheet(b.dataset.stelle)));
  view.querySelector('#bw-loeschen-jetzt')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`${faellig.length} Bewerbung${faellig.length === 1 ? '' : 'en'} endgültig löschen?`, { ja: 'Löschen', gefahr: true }))) return;
    const r = bwLoeschen(await bwDok(), heute);
    await bwSpeichern(r.dok); toast(`${r.geloescht.length} gelöscht`, 'ok'); route();
  });
}

async function stelleSheet(sid) {
  const dok = await bwDok();
  const x = (dok.stellen || []).find((y) => y.id === sid) || {};
  const s = sheet(`<h3>Stelle</h3><form id="st-f" class="stack">
    <label class="feld"><span>Bezeichnung</span><input name="titel" required maxlength="80" value="${esc(x.titel || '')}" placeholder="Elektroniker/in für Energie- und Gebäudetechnik"></label>
    <div class="reihe"><label class="feld"><span>Art</span><select name="art">${[['vollzeit', 'Vollzeit'], ['teilzeit', 'Teilzeit'], ['ausbildung', 'Ausbildung'], ['minijob', 'Minijob']].map(([k, t]) => `<option value="${k}" ${x.art === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="feld"><span>Ab</span><input type="date" name="ab" value="${esc(x.ab || '')}"></label></div>
    <label class="check"><input type="checkbox" name="offen" ${x.offen !== false ? 'checked' : ''}> Stelle ist offen</label>
    <button class="btn block" type="submit">Speichern</button></form>`);
  s.querySelector('#st-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const d = formularDaten(ev.target);
      const neu = stelleAusEingabe({ ...d, offen: !!d.offen }, { id: x.id || `st${uid()}` });
      await bwSpeichern(bwSetzen(dok, neu, 'stellen')); schliesseSheet(); toast('Gespeichert', 'ok'); route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

async function bewerbungSheet(bid) {
  const heute = heuteIso();
  const dok = await bwDok();
  const b = (dok.bewerbungen || []).find((x) => x.id === bid) || null;
  const stelle = (dok.stellen || []).find((x) => x.id === b?.stelleId) || null;
  const vorlage = (art) => bwVorlage(art, b, { betrieb, stelle });
  const s = sheet(`<h3>📨 ${b ? esc(b.name) : 'Neue Bewerbung'}</h3>
    <form id="bw-f" class="stack">
      <label class="feld"><span>Name</span><input name="name" required maxlength="80" value="${esc(b?.name || '')}"></label>
      <div class="reihe"><label class="feld"><span>E-Mail</span><input name="email" type="email" value="${esc(b?.email || '')}"></label><label class="feld"><span>Telefon</span><input name="telefon" type="tel" value="${esc(b?.telefon || '')}"></label></div>
      <div class="reihe"><label class="feld"><span>Stelle</span><select name="stelleId"><option value="">Initiativ</option>${(dok.stellen || []).map((x) => `<option value="${esc(x.id)}" ${b?.stelleId === x.id ? 'selected' : ''}>${esc(x.titel)}</option>`).join('')}</select></label><label class="feld"><span>Eingang</span><input type="date" name="eingang" value="${esc(b?.eingang || heute)}"></label></div>
      <div class="reihe"><label class="feld"><span>Status</span><select name="status">${Object.entries(BW_STATUS).map(([k, t]) => `<option value="${k}" ${(b?.status || 'eingang') === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label><label class="feld"><span>Quelle</span><input name="quelle" maxlength="60" value="${esc(b?.quelle || '')}" placeholder="Website, Agentur, Empfehlung …"></label></div>
      <div class="reihe"><label class="feld"><span>Vorstellungstermin</span><input type="datetime-local" name="termin" value="${esc(b?.termin || '')}"></label><label class="feld"><span>Wunschgehalt</span><input name="gehalt" maxlength="40" value="${esc(b?.gehalt || '')}"></label></div>
      <div class="reihe"><label class="feld"><span>Probearbeit von</span><input type="date" name="probeVon" value="${esc(b?.probeVon || '')}"></label><label class="feld"><span>bis</span><input type="date" name="probeBis" value="${esc(b?.probeBis || '')}"></label></div>
      <label class="feld"><span>Möglicher Eintritt</span><input type="date" name="eintritt" value="${esc(b?.eintritt || '')}"></label>
      <label class="check"><input type="checkbox" name="talentpool" ${b?.talentpool ? 'checked' : ''}> Einwilligung für den Talentpool liegt vor (dann keine automatische Löschung)</label>
      <label class="feld"><span>Notiz</span><textarea name="notiz" rows="3" maxlength="1000">${esc(b?.notiz || '')}</textarea></label>
      <button class="btn block" type="submit">Speichern</button>
    </form>
    ${b ? `<h4 style="margin:14px 0 6px">Antwort per Mail</h4><div class="reihe" style="flex-wrap:wrap;gap:6px" id="bw-vorlagen">${[['eingang', 'Eingangsbestätigung'], ['einladung', 'Einladung'], ['zusage', 'Zusage'], ['absage', 'Absage']].map(([k, t]) => `<a class="btn sekundaer klein" href="${esc(mailtoLink(b.email, vorlage(k).betreff, vorlage(k).text))}" data-vorlage="${k}">${t}</a>`).join('')}</div>
      ${b.status === 'zusage' && !b.mitarbeiterId ? '<button type="button" class="btn block" id="bw-ma" style="margin-top:12px">👷 Mitarbeiterakte anlegen & Einarbeitung starten</button>' : ''}
      ${b.mitarbeiterId ? `<a class="btn sekundaer block" href="#/mitarbeiter/${encodeURIComponent(b.mitarbeiterId)}" style="margin-top:12px">Zur Mitarbeiterakte</a>` : ''}
      <button type="button" class="btn sekundaer block" id="bw-weg" style="margin-top:8px">Bewerbung löschen</button>` : ''}`);
  s.querySelector('#bw-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const d = formularDaten(ev.target);
      let neu = bewerbungAusEingabe(d, { id: b?.id || `bw${uid()}`, heute });
      neu = { ...(b || {}), ...neu };
      if (!b || b.status !== neu.status) neu = bwStatusSetzen(neu, neu.status, heute);
      await bwSpeichern(bwSetzen(await bwDok(), neu)); schliesseSheet(); toast('Gespeichert', 'ok'); route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelectorAll('[data-vorlage]').forEach((a) => a.addEventListener('click', async () => {
    const k = a.dataset.vorlage;
    const st = { eingang: b.status === 'eingang' ? 'pruefung' : b.status, einladung: 'gespraech', zusage: 'zusage', absage: 'absage' }[k];
    if (st && st !== b.status) { await bwSpeichern(bwSetzen(await bwDok(), bwStatusSetzen(b, st, heute))); setTimeout(() => route(), 300); }
  }));
  s.querySelector('#bw-ma')?.addEventListener('click', async () => {
    if (!tafel.eigen) { toast('Mitarbeiter bitte zuerst im verbundenen Programm anlegen – danach die Akte hier ergänzen.'); return; }
    try {
      const felder = bwZuMitarbeiter(b, stelle);
      const alle = await tafel.mitarbeiter().catch(() => []);
      const neu = { ...mitarbeiterDatensatz({ name: felder.name, email: felder.email, telefon: felder.telefon, funktion: stelle?.art === 'ausbildung' ? 'Azubi' : '', farbe: freieFarbe(alle) }, { id: uid(), alt: {} }), eintrittsdatum: felder.eintrittsdatum, vertragsart: felder.vertragsart, einarbeitung: einarbeitungStarten({ start: felder.eintrittsdatum || heute }, { heute }) };
      await store.put('mitarbeiter', neu);
      await spiegleUrlaub(neu);
      await bwSpeichern(bwSetzen(await bwDok(), { ...b, mitarbeiterId: neu.id }));
      schliesseSheet(); toast(`${neu.name} angelegt – Einarbeitung gestartet`, 'ok'); geheZu(`#/mitarbeiter/${encodeURIComponent(neu.id)}`);
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#bw-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`Bewerbung von ${b.name} endgültig löschen?`, { ja: 'Löschen', gefahr: true }))) return;
    await bwSpeichern(bwEntfernen(await bwDok(), b.id)); schliesseSheet(); toast('Gelöscht', 'ok'); route();
  });
}

export async function renderGefahrstoffe() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const liste = betrieb.gefahrstoffe || [];
  view.innerHTML = `${kopf({ zurueck: '#/arbeitsschutz', rechts: '<button type="button" class="rund primaer" id="gs-neu" aria-label="Neuer Gefahrstoff">＋</button>' })}
    <h1 class="h1">⚠️ Gefahrstoffe</h1>
    <p class="mute">Gefahrstoffverzeichnis mit Lagerort, Menge und Sicherheitsdatenblatt, Betriebsanweisung je Stoff als PDF und als Unterweisung mit Unterschrift. Monteure sehen die Betriebsanweisung in der Mitarbeiter-App, sobald der Stoff in den Leistungen oder Materialanforderungen ihrer Baustelle vorkommt.</p>
    <div class="karte" id="gs-liste">${liste.length ? liste.map((s) => { const mg = stoffMaengel(s, heute); return `<button type="button" class="zeile" data-gs="${esc(s.id)}"><span class="zeile-main"><span class="zeile-titel">${s.ghs.map((g) => GHS[g].symbol).join('')} ${esc(s.name)}</span><span class="zeile-sub">${esc([s.lagerort, s.menge, s.signal ? GS_SIGNAL[s.signal] : ''].filter(Boolean).join(' · '))}${mg.length ? ` · ⚠ ${esc(mg.join(', '))}` : ''}</span></span><span class="marke ${mg.length ? 'warn' : 'ok'}">${mg.length ? 'offen' : 'ok'}</span></button>`; }).join('') : '<p class="leer">Noch kein Gefahrstoff erfasst. Typisch im Elektrohandwerk: PU-Schaum, Brandschutzmasse, Kontaktspray, Lötzinn, Akkus.</p>'}</div>
    ${liste.length ? '<button type="button" class="btn sekundaer block" id="gs-pdf" style="margin-top:10px">📄 Gefahrstoffverzeichnis (PDF)</button>' : ''}
    <p class="mute klein">${esc(GS_HINWEIS)}</p>`;
  view.querySelector('#gs-neu').addEventListener('click', () => stoffSheet(''));
  view.querySelectorAll('[data-gs]').forEach((b) => b.addEventListener('click', () => stoffSheet(b.dataset.gs)));
  view.querySelector('#gs-pdf')?.addEventListener('click', () => r24Pdf('Gefahrstoffverzeichnis', `${betrieb.firmenname || ''} · Stand ${formatDatum(heute)}`, {
    abschnitte: [{ titel: 'Gefahrstoffe (§ 6 Abs. 12 GefStoffV)', kopf: ['Stoff', 'Hersteller', 'Kennzeichnung', 'Menge', 'Lagerort', 'Verwendung', 'SDB vom'], zeilen: verzeichnisZeilen(liste) }],
    hinweis: GS_HINWEIS,
  }));
}

function stoffSheet(id) {
  const liste = betrieb.gefahrstoffe || [];
  const x = liste.find((s) => s.id === id) || {};
  const s = sheet(`<h3>⚠️ ${x.name ? esc(x.name) : 'Neuer Gefahrstoff'}</h3>
    ${!x.id ? `<label class="feld"><span>Vorlage</span><select id="gs-vorlage"><option value="">Ohne Vorlage …</option>${GS_VORLAGEN.map((v) => `<option value="${v.id}">${esc(v.name)}</option>`).join('')}</select></label>` : ''}
    <form id="gs-f" class="stack">
      <label class="feld"><span>Handelsname</span><input name="name" required maxlength="100" value="${esc(x.name || '')}"></label>
      <div class="reihe"><label class="feld"><span>Hersteller</span><input name="hersteller" maxlength="80" value="${esc(x.hersteller || '')}"></label><label class="feld"><span>Signalwort</span><select name="signal">${Object.entries(GS_SIGNAL).map(([k, t]) => `<option value="${k}" ${(x.signal || '') === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>
      <div class="chips-wrap">${Object.entries(GHS).map(([g, d]) => `<label class="chip-check"><input type="checkbox" name="g_${g}" ${(x.ghs || []).includes(g) ? 'checked' : ''}><span>${d.symbol} ${esc(d.titel)}</span></label>`).join('')}</div>
      <label class="feld"><span>H-Sätze</span><input name="hSaetze" maxlength="200" value="${esc(x.hSaetze || '')}" placeholder="z. B. H222, H229, H334"></label>
      <div class="reihe"><label class="feld"><span>Lagerort</span><input name="lagerort" maxlength="80" value="${esc(x.lagerort || '')}" placeholder="Lager, Fahrzeug …"></label><label class="feld"><span>Menge</span><input name="menge" maxlength="40" value="${esc(x.menge || '')}" placeholder="z. B. 12 Dosen"></label></div>
      <label class="feld"><span>Verwendung</span><input name="einsatz" maxlength="200" value="${esc(x.einsatz || '')}"></label>
      <label class="feld"><span>Suchbegriffe im Material (Komma-getrennt)</span><input name="artikel" maxlength="200" value="${esc(x.artikel || '')}" placeholder="z. B. Montageschaum, PU-Schaum"></label>
      <div class="reihe"><label class="feld"><span>Sicherheitsdatenblatt vom</span><input type="date" name="sdbDatum" value="${esc(x.sdbDatum || '')}"></label><label class="feld"><span>Link zum Datenblatt</span><input name="sdbLink" maxlength="300" value="${esc(x.sdbLink || '')}" placeholder="https://…"></label></div>
      <h4 style="margin:6px 0 0">Betriebsanweisung</h4>
      <label class="feld"><span>Gefahren für Mensch und Umwelt</span><textarea name="gefahren" rows="2" maxlength="800">${esc(x.gefahren || '')}</textarea></label>
      <label class="feld"><span>Schutzmaßnahmen und Verhaltensregeln</span><textarea name="schutz" rows="2" maxlength="800">${esc(x.schutz || '')}</textarea></label>
      <label class="feld"><span>Persönliche Schutzausrüstung</span><input name="psa" maxlength="200" value="${esc(x.psa || '')}"></label>
      <label class="feld"><span>Verhalten im Gefahrfall</span><textarea name="notfall" rows="2" maxlength="600">${esc(x.notfall || '')}</textarea></label>
      <label class="feld"><span>Erste Hilfe</span><textarea name="ersteHilfe" rows="2" maxlength="600">${esc(x.ersteHilfe || '')}</textarea></label>
      <label class="feld"><span>Entsorgung</span><input name="entsorgung" maxlength="400" value="${esc(x.entsorgung || '')}"></label>
      <label class="check"><input type="checkbox" name="ersatzGeprueft" ${x.ersatzGeprueft ? 'checked' : ''}> Ersatzstoff geprüft (weniger gefährliches Produkt nicht möglich)</label>
      <button class="btn block" type="submit">Speichern</button>
    </form>
    ${x.id ? `<button type="button" class="btn sekundaer block" id="gs-ba" style="margin-top:8px">📄 Betriebsanweisung (PDF)</button>
      <button type="button" class="btn sekundaer block" id="gs-uw" style="margin-top:8px">🦺 ${x.unterweisungId ? 'Unterweisung aktualisieren' : 'Als Unterweisung an das Team'}</button>
      <button type="button" class="btn sekundaer block" id="gs-weg" style="margin-top:8px">Aus dem Verzeichnis löschen</button>` : ''}`);
  const form = s.querySelector('#gs-f');
  s.querySelector('#gs-vorlage')?.addEventListener('change', (ev) => {
    const v = GS_VORLAGEN.find((y) => y.id === ev.target.value);
    if (!v) return;
    for (const k of ['name', 'gefahren', 'schutz', 'ersteHilfe', 'notfall', 'entsorgung']) form[k].value = v[k] || '';
    form.signal.value = v.signal || '';
    for (const g of Object.keys(GHS)) form[`g_${g}`].checked = v.ghs.includes(g);
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const neu = { ...stoffAusEingabe(formularDaten(ev.target), { id: x.id || `gs${uid()}` }), unterweisungId: x.unterweisungId || '' };
      await speichereBetrieb({ gefahrstoffe: stoffSetzen(betrieb.gefahrstoffe || [], neu) });
      await baustellenNeuVeroeffentlichen().catch(() => {});
      schliesseSheet(); toast('Gespeichert', 'ok'); route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#gs-ba')?.addEventListener('click', () => {
    const ab = betriebsanweisung(x, betrieb);
    r24Pdf(`Betriebsanweisung: ${x.name}`, `nach § 14 GefStoffV · ${betrieb.firmenname || ''} · Stand ${formatDatum(heuteIso())}`, {
      abschnitte: [{ titel: 'Kennzeichnung', kopf: ['Piktogramme', 'Signalwort', 'H-Sätze'], zeilen: [[x.ghs.map((g) => `${g} ${GHS[g].titel}`).join(', ') || '–', GS_SIGNAL[x.signal] || '–', x.hSaetze || '–']] }],
      texte: ab.flatMap(([t, txt]) => [t.toUpperCase(), txt]), aufzaehlung: false,
      dateiname: `Betriebsanweisung-${x.name.replace(/[^\wäöüÄÖÜß-]+/g, '-')}.pdf`,
    });
  });
  s.querySelector('#gs-uw')?.addEventListener('click', async () => {
    try {
      const ma = (await r24Aktiv()).map((m) => m.id);
      const alt = x.unterweisungId ? await store.get('unterweisungen', x.unterweisungId).catch(() => null) : null;
      const neu = unterweisung({ titel: `Betriebsanweisung ${x.name}`, inhalt: betriebsanweisungText(x, betrieb), datum: heuteIso(), intervallMonate: 12, durchgefuehrtVon: betrieb.inhaber || '', mitarbeiterIds: [...new Set([...(alt?.mitarbeiterIds || []), ...ma])] }, { alt, id: uid(), heute: heuteIso() });
      await store.put('unterweisungen', neu);
      await speichereBetrieb({ gefahrstoffe: stoffSetzen(betrieb.gefahrstoffe || [], { ...x, unterweisungId: neu.id }) });
      if (!alt && teamZugangMoeglich()) pushMelde('einplanung', { mitarbeiterIds: neu.mitarbeiterIds, titel: '🦺 Neue Unterweisung', text: `${neu.titel} – bitte lesen und bestätigen`, url: '#/' });
      schliesseSheet(); toast(alt ? 'Unterweisung aktualisiert – bei geändertem Inhalt bestätigen alle neu' : `Unterweisung an ${neu.mitarbeiterIds.length} Mitarbeiter verteilt`, 'ok'); route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#gs-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`${x.name} aus dem Verzeichnis löschen?`, { ja: 'Löschen', gefahr: true }))) return;
    await speichereBetrieb({ gefahrstoffe: stoffEntfernen(betrieb.gefahrstoffe || [], x.id) });
    schliesseSheet(); toast('Gelöscht', 'ok'); route();
  });
}

const personalGesehen = new Set();
