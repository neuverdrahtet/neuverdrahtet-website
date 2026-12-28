// Seiten des Bereichs „ablage“ – aus app.js ausgelagert (Runde 36), wird beim ersten Aufruf nachgeladen.
import { ABSCHNITT_ARTEN, VORLAGEN as PROTOKOLL_VORLAGEN, WIEDERHOLUNGEN, editorAusVorlage, vorlageAusEditor } from '../protokolle.js';
import { DS_ARTEN, DS_HINWEIS, DS_WEGE, auskunftDaten, auskunftJson, dsAnfrage, dsAntwortText, dsErledigt, dsFrist, dsOffen, dsSpeichern, dsVerlaengern, loeschPruefung } from '../dsgvo.js';
import { FN_ARTEN, FN_HINWEIS, FN_MAPPEN, aktuelleNachweise, firmennachweis, fnStatus, fnTitel, fnWarnungen, mappeDateiname, mappeInhalt, mappeLiesmich } from '../firmennachweise.js';
import { LOESCH_HINWEIS, anfrageAnonymisieren, kundeAnonymisieren, loeschEinstellungen, loeschProtokoll, loeschUebersicht, projektAnonymisieren } from '../loeschfristen.js';
import { anzeigeTitel, auftragsPositionen, formatDatum, heuteIso, kundenName, offenePosten, summen } from '../logik.js';
import { bestaetigen, datei, esc, formularDaten, oeffneDatei, schliesseSheet, sheet, toast } from '../ui.js';
import { dateien, store, uid } from '../store.js';
import { plattform } from '../plattform.js';
import { zipStore } from '../zip.js';
import { alleMitarbeiterR16, betrieb, bvListe, dateiName, geheZu, kopf, mailtoLink, meinName, mitarbeiterModus, nachweisDatei, nurBuero, pdfSheet, r23Datum, r23Pdf, r23Wahl, route, speichereBetrieb, speichereProjekt, tafel, view } from '../app.js';

export async function renderProtokollvorlagen() {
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
      pdfSheet({ titel: 'Vorschau', untertitel: 'Leeres Protokoll nach dieser Vorlage – auch zum Ausdrucken', erzeuge: async () => (await import('../pdf.js')).protokollPdf({ projekt: { id: 'vorschau', titel: 'Beispielprojekt' }, pr, betrieb, kunde: null, blanko: true }) });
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

export async function renderFirmennachweise() {
  const heute = heuteIso();
  const liste = betrieb.firmennachweise || [];
  const aktuell = aktuelleNachweise(liste);
  const warn = fnWarnungen(liste, heute);
  const marke = (n) => { const s = fnStatus(n, heute); return s === 'abgelaufen' ? '<span class="marke rot">abgelaufen</span>' : s === 'bald' ? '<span class="marke warn">läuft bald ab</span>' : s === 'ok' ? '<span class="marke ok">gültig</span>' : '<span class="marke grau">unbefristet</span>'; };
  const sortiert = [...aktuell].sort((a, b) => Object.keys(FN_ARTEN).indexOf(a.art) - Object.keys(FN_ARTEN).indexOf(b.art));
  const aeltere = liste.filter((n) => !aktuell.includes(n));
  view.innerHTML = `${kopf({ zurueck: '#/' })}
    <h1 class="h1">📁 Firmennachweise</h1>
    <p class="mute">Eigene Nachweise des Betriebs mit Ablaufdatum: Gewerbeanmeldung, Handwerksrolle, Installateurverzeichnis, Freistellungsbescheinigung, Unbedenklichkeitsbescheinigungen, Betriebshaftpflicht, Zertifikate. Die App erinnert vor dem Ablauf und packt die Mappe für Ausschreibung, Generalunternehmer oder Netzbetreiber.</p>
    ${warn.length ? `<p class="hinweis-band" id="fn-warn">⚠️ ${warn.map((w) => `${esc(fnTitel(w.n))} ${w.status === 'abgelaufen' ? 'abgelaufen' : 'läuft ab'} am ${esc(formatDatum(w.n.gueltigBis))}`).join(' · ')}</p>` : ''}
    <button type="button" class="btn block" id="fn-neu">＋ Nachweis hinzufügen</button>
    ${sortiert.length ? `<div class="karte" id="fn-liste" style="margin-top:10px">${sortiert.map((n) => `<button type="button" class="zeile" data-fn="${esc(n.id)}"><span class="aufgabe-icon" aria-hidden="true">${n.datei?.url ? '📄' : '📋'}</span><span class="zeile-main"><span class="zeile-titel">${esc(fnTitel(n))}</span><span class="zeile-sub">${esc([n.nummer ? `Nr. ${n.nummer}` : '', n.aussteller, n.gueltigBis ? `gültig bis ${formatDatum(n.gueltigBis)}` : '', n.datei?.url ? '' : 'ohne Datei'].filter(Boolean).join(' · '))}</span></span>${marke(n)}</button>`).join('')}</div>` : '<p class="mute" style="margin-top:10px">Noch keine Nachweise hinterlegt.</p>'}
    ${aeltere.length ? `<details style="margin-top:10px"><summary class="mute">Ältere Fassungen (${aeltere.length})</summary><div class="karte">${aeltere.map((n) => `<button type="button" class="zeile" data-fn="${esc(n.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(fnTitel(n))}</span><span class="zeile-sub">${esc(n.gueltigBis ? `bis ${formatDatum(n.gueltigBis)}` : formatDatum(n.ausgestellt))}</span></span><span class="pfeil">›</span></button>`).join('')}</div></details>` : ''}
    <h2 class="h2">📦 Mappe zusammenstellen</h2>
    <div class="karte">${Object.entries(FN_MAPPEN).map(([k, m]) => { const inh = mappeInhalt(liste, k, heute); return `<button type="button" class="zeile" data-mappe="${esc(k)}"><span class="zeile-main"><span class="zeile-titel">${esc(m.titel)}</span><span class="zeile-sub">${esc([`${inh.dabei.length} Dateien`, inh.fehlend.length ? `${inh.fehlend.length} fehlen` : '', inh.abgelaufen.length ? `${inh.abgelaufen.length} abgelaufen` : ''].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></button>`; }).join('')}</div>
    <p class="mute klein">${esc(FN_HINWEIS)}</p>`;
  view.querySelector('#fn-neu').addEventListener('click', () => firmennachweisSheet(null));
  view.querySelectorAll('[data-fn]').forEach((b) => b.addEventListener('click', () => firmennachweisSheet(liste.find((n) => n.id === b.dataset.fn))));
  view.querySelectorAll('[data-mappe]').forEach((b) => b.addEventListener('click', () => mappeSheet(b.dataset.mappe)));
}

function firmennachweisSheet(n) {
  let datei = n?.datei || null;
  const s = sheet(`<h3>📁 ${n ? esc(fnTitel(n)) : 'Nachweis hinzufügen'}</h3>
    <form id="fnf">
      <label class="feld"><span>Art</span><select name="art">${Object.entries(FN_ARTEN).map(([k, a]) => `<option value="${k}" ${(n?.art || 'freistellung') === k ? 'selected' : ''}>${esc(a.titel)}</option>`).join('')}</select></label>
      <label class="feld" id="fn-titel-feld"><span>Bezeichnung</span><input name="titel" maxlength="120" value="${esc(n?.titel || '')}" placeholder="z. B. Fachkraft für PV-Anlagen"></label>
      <div class="reihe"><label class="feld"><span>Nummer / Aktenzeichen</span><input name="nummer" maxlength="60" value="${esc(n?.nummer || '')}"></label><label class="feld"><span>Ausgestellt von</span><input name="aussteller" maxlength="120" value="${esc(n?.aussteller || '')}" placeholder="z. B. Finanzamt Essen"></label></div>
      <div class="reihe"><label class="feld"><span>Ausgestellt am</span><input name="ausgestellt" type="date" value="${esc(n?.ausgestellt || '')}"></label><label class="feld"><span>Gültig bis</span><input name="gueltigBis" type="date" value="${esc(n?.gueltigBis || '')}"></label></div>
      <p class="mute klein" id="fn-vorschlag" style="margin-top:-6px"></p>
      <label class="check"><input type="checkbox" name="unbefristet" ${n && !n.gueltigBis ? 'checked' : ''}> <span>unbefristet</span></label>
      <div id="fn-datei">${datei ? `📄 <a href="#" id="fn-auf">${esc(datei.name)}</a>` : '<span class="mute">Noch keine Datei</span>'}</div>
      <label class="btn sekundaer block" style="margin-top:6px">📎 PDF oder Foto wählen<input type="file" accept="application/pdf,image/*" id="fn-upload" hidden></label>
      <button class="btn block" type="submit" style="margin-top:10px">Speichern</button>
      ${n ? '<button type="button" class="btn gefahr block" id="fn-weg" style="margin-top:10px">Löschen</button>' : ''}
    </form>`);
  const f = s.querySelector('#fnf');
  const sichtbar = () => {
    s.querySelector('#fn-titel-feld').hidden = !['sonstiges', 'zertifikat'].includes(f.art.value);
    const m = FN_ARTEN[f.art.value].monate;
    s.querySelector('#fn-vorschlag').textContent = m && !f.gueltigBis.value ? `Ohne Datum gilt der Nachweis ${m} Monate ab Ausstellung.` : '';
  };
  f.art.addEventListener('change', sichtbar);
  f.gueltigBis.addEventListener('input', sichtbar);
  sichtbar();
  const auf = () => s.querySelector('#fn-auf')?.addEventListener('click', (ev) => { ev.preventDefault(); oeffneDatei(datei.url); });
  auf();
  s.querySelector('#fn-upload').addEventListener('change', async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    try {
      const d = await nachweisDatei(file, 'firma');
      if (!d) return;
      datei = d;
      s.querySelector('#fn-datei').innerHTML = `📄 <a href="#" id="fn-auf">${esc(d.name)}</a>`;
      auf();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const d = formularDaten(f);
      const neu = firmennachweis({ ...d, unbefristet: f.unbefristet.checked, datei }, { id: uid(), alt: n || {} });
      const liste = betrieb.firmennachweise || [];
      await speichereBetrieb({ firmennachweise: n ? liste.map((x) => (x.id === n.id ? neu : x)) : [...liste, neu] });
      schliesseSheet();
      toast('Nachweis gespeichert', 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#fn-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`„${fnTitel(n)}“ löschen?`, { ja: 'Löschen' }))) return;
    await speichereBetrieb({ firmennachweise: (betrieb.firmennachweise || []).filter((x) => x.id !== n.id) });
    if (n.datei?.pfad) dateien.loeschen(n.datei.pfad).catch(() => {});
    route();
  });
}

function mappeSheet(mappe) {
  const heute = heuteIso();
  const inh = mappeInhalt(betrieb.firmennachweise || [], mappe, heute);
  const s = sheet(`<h3>📦 ${esc(FN_MAPPEN[mappe].titel)}</h3>
    ${inh.dabei.length ? `<div class="karte">${inh.dabei.map((n, i) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">✓ ${esc(fnTitel(n))}</span><span class="zeile-sub">${esc(mappeDateiname(n, i))}</span></span></div>`).join('')}</div>` : '<p class="mute">Noch keine passenden Nachweise mit Datei.</p>'}
    ${inh.fehlend.length || inh.abgelaufen.length || inh.ohneDatei.length ? `<p class="hinweis-band" id="mappe-fehlt">Fehlt noch: ${[...inh.fehlend.map((a) => FN_ARTEN[a].titel), ...inh.abgelaufen.map((n) => `${fnTitel(n)} (abgelaufen)`), ...inh.ohneDatei.map((n) => `${fnTitel(n)} (ohne Datei)`)].map(esc).join(', ')}</p>` : '<p class="hinweis-band ok">✓ Vollständig.</p>'}
    <button type="button" class="btn block" id="mappe-zip" ${inh.dabei.length ? '' : 'disabled'}>📦 Als ZIP speichern</button>`);
  s.querySelector('#mappe-zip').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const dateienZip = [{ name: '00_Inhalt.txt', daten: mappeLiesmich(inh, { betrieb, mappe, heute }) }];
      let fehler = 0;
      for (const [i, n] of inh.dabei.entries()) {
        try {
          const res = await fetch(n.datei.url);
          if (!res.ok) throw new Error(String(res.status));
          dateienZip.push({ name: mappeDateiname(n, i), daten: new Uint8Array(await res.arrayBuffer()) });
        } catch { fehler++; }
      }
      await plattform.speichere(new Blob([zipStore(dateienZip)], { type: 'application/zip' }), `Nachweise_${dateiName(FN_MAPPEN[mappe].titel)}_${heute}.zip`);
      toast(fehler ? `ZIP erstellt – ${fehler} Datei${fehler === 1 ? '' : 'en'} nicht ladbar` : `ZIP mit ${dateienZip.length - 1} Nachweisen erstellt`, fehler ? 'fehler' : 'ok');
    } catch (err) { toast(err.message, 'fehler'); }
    btn.disabled = false;
  });
}

export async function renderLoeschfristen() {
  if (mitarbeiterModus) { view.innerHTML = `${kopf()}<p class="leer">Nur für Chef und Büro.</p>`; return; }
  const heute = heuteIso();
  const e = loeschEinstellungen(betrieb);
  const [kunden, projekte, anfragen, mitarbeiter] = await Promise.all([store.list('kunden'), store.list('projekte'), store.list('anfragen').catch(() => []), alleMitarbeiterR16().catch(() => [])]);
  const u = loeschUebersicht({ kunden, projekte: projekte.filter((p) => !p._geloescht), anfragen, mitarbeiter, heute, einstellungen: e });
  const prot = (betrieb.loeschprotokoll || []).slice().reverse();
  const d = (x) => (x ? formatDatum(x) : '–');
  view.innerHTML = `${kopf({ zurueck: '#/profil/ablage' })}
    <h1 class="h1">🗑 Löschfristen & Aufbewahrung</h1>
    <p class="mute">Welche Daten nach DSGVO weg können, welche wegen Aufbewahrungspflicht noch liegen bleiben müssen (dann nur noch für Steuer und Buchhaltung) – und ein Protokoll, was wann anonymisiert wurde.</p>
    <details class="karte" style="padding:12px"><summary class="label" style="cursor:pointer">Fristen einstellen</summary>
      <form id="lff" class="stack" style="margin-top:8px"><div class="reihe">
        <label class="feld"><span>Kunde inaktiv nach (Jahren)</span><input name="kundenInaktivJahre" inputmode="numeric" value="${e.kundenInaktivJahre}"></label>
        <label class="feld"><span>Anfragen ohne Auftrag nach (Monaten)</span><input name="anfragenMonate" inputmode="numeric" value="${e.anfragenMonate}"></label>
        <label class="feld"><span>Ehemalige Mitarbeiter nach (Jahren)</span><input name="mitarbeiterJahre" inputmode="numeric" value="${e.mitarbeiterJahre}"></label></div>
        <button class="btn sekundaer block" type="submit">Speichern</button></form></details>
    <h2 class="h2">Kann anonymisiert werden <small>${u.loeschbar.length}</small></h2>
    ${u.loeschbar.length ? `<div class="karte" id="lf-kunden">${u.loeschbar.map((x) => `<label class="zeile"><input type="checkbox" data-lf-kunde="${esc(x.kunde.id)}" checked><span class="zeile-main"><span class="zeile-titel">${esc(kundenName(x.kunde))}</span><span class="zeile-sub">zuletzt aktiv ${esc(d(x.letzteAktivitaet))} · ${x.projekte} Projekt${x.projekte === 1 ? '' : 'e'} · ${esc(x.grund)}</span></span></label>`).join('')}</div>
      <button type="button" class="btn gefahr block" id="lf-kunden-anon">Ausgewählte Kunden anonymisieren …</button>` : '<p class="mute">Keine Kunden über der Frist.</p>'}
    <h2 class="h2">Alte Anfragen ohne Auftrag <small>${u.anfragen.length}</small></h2>
    ${u.anfragen.length ? `<div class="karte" id="lf-anfragen">${u.anfragen.map((x) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(x.anfrage.name || 'Anfrage')}</span><span class="zeile-sub">eingegangen ${esc(d(String(x.anfrage.eingegangenAm).slice(0, 10)))} · frei seit ${esc(d(x.bis))}</span></span></div>`).join('')}</div>
      <button type="button" class="btn gefahr block" id="lf-anfragen-anon">Alle ${u.anfragen.length} Anfragen anonymisieren …</button>` : '<p class="mute">Keine alten Anfragen.</p>'}
    <h2 class="h2">Gesperrt – nur noch aufbewahren <small>${u.gesperrt.length}</small></h2>
    ${u.gesperrt.length ? `<div class="karte" id="lf-gesperrt">${u.gesperrt.slice(0, 50).map((x) => `<a class="zeile" href="#/k/${encodeURIComponent(x.kunde.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(kundenName(x.kunde))}</span><span class="zeile-sub">${esc(x.grund)}</span></span></a>`).join('')}</div>
      <p class="mute klein">Diese Kunden nicht mehr anschreiben (keine Werbung, keine Serien-Mail) – die Daten bleiben nur für Finanzamt und Buchhaltung.</p>` : '<p class="mute">Keine.</p>'}
    <h2 class="h2">Ehemalige Mitarbeiter <small>${u.mitarbeiter.length}</small></h2>
    ${u.mitarbeiter.length ? `<div class="karte">${u.mitarbeiter.map((x) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(x.mitarbeiter.name || '')}</span><span class="zeile-sub">ausgeschieden ${esc(d(x.seit))} · Lohnunterlagen aufbewahren bis ${esc(d(x.lohnBis))}</span></span></div>`).join('')}</div>
      <p class="mute klein">Personalakte prüfen: Bewerbung, Gesprächsnotizen, Fotos und Kontaktdaten löschen; Lohn- und Steuerunterlagen bis zum genannten Datum aufbewahren.</p>` : '<p class="mute">Keine.</p>'}
    <p class="mute klein">Bewerberdaten führt die App nicht – Bewerbungsunterlagen (Mails, Papier) bitte spätestens 6 Monate nach der Absage löschen, wenn keine Einwilligung für länger vorliegt.</p>
    <h2 class="h2">Protokoll</h2>
    ${prot.length ? `<div class="karte" id="lf-protokoll">${prot.slice(0, 30).map((x) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(x.text || x.art)}</span><span class="zeile-sub">${esc(formatDatum(String(x.am).slice(0, 10)))}${x.von ? ` · ${esc(x.von)}` : ''}</span></span></div>`).join('')}</div>` : '<p class="mute">Noch nichts anonymisiert.</p>'}
    <p class="mute klein">${esc(LOESCH_HINWEIS)}</p>`;
  view.querySelector('#lff').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = formularDaten(ev.target);
    await speichereBetrieb({ loeschfristen: loeschEinstellungen({ loeschfristen: f }) });
    toast('Gespeichert', 'ok'); route();
  });
  const protokolliere = (eintrag) => speichereBetrieb({ loeschprotokoll: loeschProtokoll(betrieb.loeschprotokoll || [], { am: new Date().toISOString(), von: meinName(), ...eintrag }) });
  view.querySelector('#lf-kunden-anon')?.addEventListener('click', async () => {
    const ids = [...view.querySelectorAll('[data-lf-kunde]:checked')].map((c) => c.dataset.lfKunde);
    if (!ids.length) { toast('Keine Kunden ausgewählt.'); return; }
    if (!(await bestaetigen(`${ids.length} Kunde${ids.length === 1 ? '' : 'n'} anonymisieren? Name, Anschrift, Kontaktdaten, Anlagen und Notizen werden gelöscht; Projekte bleiben ohne Adresse und Fotos für die Auswertung erhalten. Das lässt sich nicht rückgängig machen.`, { ja: 'Anonymisieren', gefahr: true }))) return;
    for (const id of ids) {
      const k = await store.get('kunden', id);
      if (!k) continue;
      await store.put('kunden', kundeAnonymisieren(k, { am: heute, von: meinName() }));
      for (const p of projekte.filter((x) => x.kundeId === id && !x._geloescht)) await speichereProjekt(projektAnonymisieren(p));
    }
    await protokolliere({ art: 'kunden', anzahl: ids.length, text: `${ids.length} Kunde${ids.length === 1 ? '' : 'n'} anonymisiert (Löschfrist abgelaufen)` });
    toast('Anonymisiert', 'ok'); route();
  });
  view.querySelector('#lf-anfragen-anon')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`${u.anfragen.length} Anfragen anonymisieren? Name, Kontaktdaten und Nachricht werden gelöscht; Quelle und Datum bleiben für die Auswertung.`, { ja: 'Anonymisieren', gefahr: true }))) return;
    for (const x of u.anfragen) await store.put('anfragen', anfrageAnonymisieren(x.anfrage, { am: heute }));
    await protokolliere({ art: 'anfragen', anzahl: u.anfragen.length, text: `${u.anfragen.length} Anfragen ohne Auftrag anonymisiert` });
    toast('Anonymisiert', 'ok'); route();
  });
}

export async function renderNotfallordner() {
  // Lazy Loading (Runde 36)
  const { notfallAusEingabe, notfallLuecken, notfallAbschnitte, NF_HINWEIS } = await import('../notfallordner.js');
  if (mitarbeiterModus) { view.innerHTML = `${kopf()}<p class="leer">Nur für Chef und Büro.</p>`; return; }
  const nf = betrieb.notfall || {};
  const vertraege = bvListe();
  const nachweise = betrieb.firmennachweise || [];
  const luecken = notfallLuecken(nf, { vertraege, nachweise });
  const z = nf.zugaenge?.length ? nf.zugaenge : [{}, {}, {}];
  const f = (name, label, wert, attrs = '') => `<label class="feld"><span>${label}</span><input name="${name}" value="${esc(wert || '')}" ${attrs}></label>`;
  view.innerHTML = `${kopf({ zurueck: '#/profil/ablage' })}
    <h1 class="h1">🆘 Notfallordner</h1>
    <p class="mute">Wenn du ausfällst: Wer führt weiter, wo ist was, wer ist anzurufen. Ein PDF mit allem – ausdrucken und an einem bekannten Ort ablegen, eine Kopie an die Vertretung.</p>
    ${luecken.length ? `<div class="karte rc rc-gelb" id="nf-luecken" style="padding:10px 12px"><b>Noch offen:</b><ul class="rc-liste">${luecken.map((l) => `<li class="rc-warn">⚠ ${esc(l)}</li>`).join('')}</ul></div>` : '<p class="zahl-status ok"><span>✓ Alles Wichtige eingetragen</span></p>'}
    <form id="nff" class="stack">
      <h2 class="h2">Vertretung</h2>
      <div class="reihe">${f('vertretungName', 'Name', nf.vertretung?.name)}${f('vertretungTelefon', 'Telefon', nf.vertretung?.telefon, 'type="tel"')}</div>
      ${f('vertretungEmail', 'E-Mail', nf.vertretung?.email, 'type="email"')}
      ${f('vollmacht', 'Vollmacht liegt …', nf.vertretung?.vollmacht, 'placeholder="z. B. Ordner „Verträge“, Bank hat Kopie"')}
      <div class="reihe">${f('vertretung2Name', '2. Vertretung (optional)', nf.vertretung2?.name)}${f('vertretung2Telefon', 'Telefon', nf.vertretung2?.telefon, 'type="tel"')}</div>
      <h2 class="h2">Bank und Steuerbüro</h2>
      <div class="reihe">${f('bankInstitut', 'Bank', nf.bank?.institut || betrieb.bank || '')}${f('bankBerater', 'Berater', nf.bank?.berater)}${f('bankTelefon', 'Telefon', nf.bank?.telefon, 'type="tel"')}</div>
      ${f('bankHinweis', 'Hinweis (z. B. Kontovollmacht für …)', nf.bank?.hinweis)}
      <div class="reihe">${f('stbName', 'Steuerbüro', nf.steuerbuero?.name)}${f('stbAnsprechpartner', 'Ansprechpartner', nf.steuerbuero?.ansprechpartner)}</div>
      <div class="reihe">${f('stbTelefon', 'Telefon', nf.steuerbuero?.telefon, 'type="tel"')}${f('stbEmail', 'E-Mail', nf.steuerbuero?.email, 'type="email"')}</div>
      <h2 class="h2">Zugänge – nur wo hinterlegt, keine Passwörter</h2>
      <div id="nf-zugaenge">${z.map((x, i) => `<div class="reihe nf-zugang"><label class="feld"><span>Dienst</span><input data-z="${i}" data-k="dienst" value="${esc(x.dienst || '')}" placeholder="z. B. Online-Banking"></label><label class="feld"><span>Wer hat Zugriff</span><input data-z="${i}" data-k="wer" value="${esc(x.wer || '')}"></label><label class="feld"><span>Wo hinterlegt</span><input data-z="${i}" data-k="wo" value="${esc(x.wo || '')}" placeholder="z. B. Passwort-Manager, Notfallzugang"></label></div>`).join('')}</div>
      <button type="button" class="btn sekundaer" id="nf-zugang-neu">＋ Zugang</button>
      <h2 class="h2">Unterlagen und Hinweise</h2>
      ${f('unterlagen', 'Wo liegen Ordner und Originale?', nf.unterlagen)}
      <label class="feld"><span>Hinweise für die Vertretung</span><textarea name="hinweise" rows="4" maxlength="2000" placeholder="z. B. wichtige Kunden, laufende Fristen, wer Schlüssel hat">${esc(nf.hinweise || '')}</textarea></label>
      <p class="mute klein">${esc(NF_HINWEIS)}</p>
      <button class="btn block" type="submit">Speichern</button>
    </form>
    <button type="button" class="btn sekundaer block" id="nf-pdf" style="margin-top:10px">📄 Notfallordner als PDF</button>
    <p class="mute klein">Versicherungen und Verträge kommen aus „Verträge & Versicherungen“, Nachweise aus „Firmennachweise“, Aufträge, offene Rechnungen, Team und Lieferanten aus der App.${nf.geprueftAm ? ` Zuletzt gespeichert ${esc(formatDatum(nf.geprueftAm))}${nf.geprueftVon ? ` von ${esc(nf.geprueftVon)}` : ''}.` : ''}</p>`;
  view.querySelector('#nf-zugang-neu').addEventListener('click', () => {
    const box = view.querySelector('#nf-zugaenge');
    const i = box.querySelectorAll('.nf-zugang').length;
    box.insertAdjacentHTML('beforeend', `<div class="reihe nf-zugang"><label class="feld"><span>Dienst</span><input data-z="${i}" data-k="dienst"></label><label class="feld"><span>Wer hat Zugriff</span><input data-z="${i}" data-k="wer"></label><label class="feld"><span>Wo hinterlegt</span><input data-z="${i}" data-k="wo"></label></div>`);
  });
  view.querySelector('#nff').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    const zugaenge = [];
    view.querySelectorAll('[data-z]').forEach((inp) => { const i = Number(inp.dataset.z); (zugaenge[i] ||= {})[inp.dataset.k] = inp.value; });
    try {
      await speichereBetrieb({ notfall: notfallAusEingabe({ ...d, zugaenge: zugaenge.filter(Boolean) }, { am: heuteIso(), von: meinName() }) });
      toast('Notfallordner gespeichert', 'ok'); route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelector('#nf-pdf').addEventListener('click', async () => {
    const [projekte, kunden, lieferanten, mitarbeiter] = await Promise.all([store.list('projekte'), store.list('kunden'), store.list('lieferanten').catch(() => []), alleMitarbeiterR16().catch(() => [])]);
    const aktiv = projekte.filter((p) => !p._geloescht);
    const auftraege = aktiv.filter((p) => p.status === 'angenommen' && !p.rechnung).map((p) => ({ titel: anzeigeTitel(p), kunde: kundenName(kunden.find((k) => k.id === p.kundeId)), netto: summen(auftragsPositionen(p)).netto, hinweis: p.ort || '' }));
    const op = offenePosten(aktiv, heuteIso()).filter((o) => o.betrag > 0).map((o) => ({ name: kundenName(kunden.find((k) => k.id === o.projekt.kundeId)), nummer: o.beleg.nummer, faellig: o.beleg.faelligAm, betrag: o.betrag }));
    const ab = notfallAbschnitte({ betrieb, vertraege, nachweise, auftraege, offenePosten: op, mitarbeiter, lieferanten, heute: heuteIso() });
    pdfSheet({
      titel: 'Notfallordner', untertitel: formatDatum(heuteIso()), kunde: null,
      erzeuge: async () => (await import('../pdf.js')).notfallordnerPdf({ betrieb, abschnitte: ab, hinweis: NF_HINWEIS, dateiname: `Notfallordner_${heuteIso()}.pdf` }),
    });
  });
}

export async function renderDatenschutz() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const kunden = (await store.list('kunden').catch(() => [])).filter((k) => !k._geloescht);
  const offen = dsOffen(kunden, heute);
  const erledigt = kunden.flatMap((k) => (k.dsgvo || []).filter((a) => a.erledigtAm).map((a) => ({ k, a }))).sort((x, y) => y.a.erledigtAm.localeCompare(x.a.erledigtAm)).slice(0, 20);
  view.innerHTML = `${kopf({ zurueck: '#/loeschfristen' })}
    <h1 class="h1">🛡 Datenschutz-Anfragen</h1>
    <a class="zeile karte" href="#/dienstleister" style="margin-bottom:14px"><span class="aufgabe-icon" aria-hidden="true">🔗</span><span class="zeile-main"><span class="zeile-titel">Dienstleister und Auftragsverarbeitung</span><span class="zeile-sub">Welche externen Dienste Crafturio nutzt, welche Daten dorthin gehen, AV-Verträge festhalten</span></span><span class="pfeil">›</span></a>
    <p class="mute">Auskunft, Löschung, Widerspruch … je Kunde mit Monatsfrist. Auskunft mit einem Klick als PDF und Datei, Löschung nur, wenn keine Aufbewahrungspflicht entgegensteht – mit Protokoll.</p>
    <h2 class="h2">Offen <small>${offen.length}</small></h2>
    <div class="karte" id="ds-offen">${offen.length ? offen.map(({ kunde, anfrage: a, stand: f }) => `<button type="button" class="zeile" data-ds="${esc(kunde.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(DS_ARTEN[a.art] || a.art)} · ${esc(kundenName(kunde))}</span><span class="zeile-sub">Eingang ${r23Datum(a.eingang)} · Frist ${r23Datum(a.frist)}${a.verlaengert ? ' (verlängert)' : ''}</span></span><span class="marke ${f.ueber ? 'rot' : f.bald ? 'warn' : ''}">${f.ueber ? 'überfällig' : `${f.tage} Tage`}</span></button>`).join('') : '<p class="leer">Keine offenen Anfragen.</p>'}</div>
    <h2 class="h2">Neue Anfrage</h2>
    <div class="reihe"><label class="feld" style="flex:1"><span>Kunde</span><select id="ds-wahl"><option value="">Kunde wählen …</option>${kunden.filter((k) => !k.anonymisiert).map((k) => `<option value="${esc(k.id)}">${esc(kundenName(k))}</option>`).join('')}</select></label></div>
    ${erledigt.length ? `<h2 class="h2">Erledigt</h2><div class="karte" id="ds-erledigt">${erledigt.map(({ k, a }) => `<button type="button" class="zeile" data-ds="${esc(k.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(DS_ARTEN[a.art] || a.art)} · ${esc(kundenName(k))}</span><span class="zeile-sub">erledigt ${r23Datum(a.erledigtAm)}${a.erledigtVon ? ` · ${esc(a.erledigtVon)}` : ''}</span></span></button>`).join('')}</div>` : ''}
    <p class="mute klein">${esc(DS_HINWEIS)}</p>`;
  view.querySelectorAll('[data-ds]').forEach((b) => b.addEventListener('click', () => datenschutzSheet(b.dataset.ds)));
  view.querySelector('#ds-wahl').addEventListener('change', (ev) => { if (ev.target.value) datenschutzSheet(ev.target.value); });
}

async function datenschutzSheet(kundeId) {
  const heute = heuteIso();
  const [k, projekte, termine, anfragen, chat] = await Promise.all([store.get('kunden', kundeId), store.list('projekte').catch(() => []), tafel.termine().catch(() => []), store.list('anfragen').catch(() => []), store.list('chat').catch(() => [])]);
  if (!k) return;
  const lp = loeschPruefung(k, projekte, heute);
  const liste = (k.dsgvo || []).slice().sort((x, y) => y.eingang.localeCompare(x.eingang));
  const s = sheet(`<h3>🛡 Datenschutz · ${esc(kundenName(k))}</h3>
    <div class="karte" id="ds-anfragen">${liste.length ? liste.map((a) => { const f = dsFrist(a, heute); return `<div class="zeile" data-ds-a="${esc(a.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(DS_ARTEN[a.art] || a.art)} · ${r23Datum(a.eingang)}</span><span class="zeile-sub">${a.erledigtAm ? `✅ erledigt ${r23Datum(a.erledigtAm)}` : `Frist ${r23Datum(a.frist)}${f.ueber ? ' · 🔴 überfällig' : ` · noch ${f.tage} Tage`}`}${a.identGeprueft ? ' · Identität geprüft' : ''}</span></span>${a.erledigtAm ? '' : `<button type="button" class="chip" data-ds-erl="${esc(a.id)}">erledigt</button>${a.verlaengert ? '' : `<button type="button" class="chip" data-ds-verl="${esc(a.id)}">+2 Monate</button>`}`}<button type="button" class="chip" data-ds-text="${esc(a.id)}">✉ Antwort</button></div>`; }).join('') : '<p class="leer">Noch keine Anfrage.</p>'}</div>
    <h4 style="margin:12px 0 4px">Anfrage erfassen</h4>
    <form id="ds-f" class="stack">
      <div class="reihe"><label class="feld"><span>Art</span><select name="art">${r23Wahl(DS_ARTEN, 'auskunft')}</select></label><label class="feld"><span>Eingang</span><input type="date" name="eingang" value="${heute}" required></label></div>
      <div class="reihe"><label class="feld"><span>Weg</span><select name="weg">${r23Wahl(DS_WEGE, 'mail')}</select></label><label class="check" style="align-self:end"><input type="checkbox" name="identGeprueft"> Identität geprüft</label></div>
      <label class="feld"><span>Notiz</span><input name="notiz" maxlength="300"></label>
      <button class="btn block" type="submit">Anfrage speichern</button>
    </form>
    <div class="reihe" style="margin-top:12px;flex-wrap:wrap"><button type="button" class="btn sekundaer" id="ds-pdf" style="flex:1">📄 Auskunft (PDF)</button><button type="button" class="btn sekundaer" id="ds-json" style="flex:1">⬇️ Daten als Datei (JSON)</button></div>
    <p class="hinweis-band ${lp.erlaubt ? '' : 'warn'}" id="ds-loesch">${lp.erlaubt ? '🗑 ' : '🔒 '}${esc(lp.grund)}</p>
    ${lp.erlaubt ? '<button type="button" class="btn gefahr block" id="ds-anon">Kunde jetzt anonymisieren</button>' : ''}
    <p class="mute klein">${esc(DS_HINWEIS)}</p>`);
  const sichern = async (fn) => { const frisch = await store.get('kunden', kundeId); await store.put('kunden', fn(frisch)); datenschutzSheet(kundeId); };
  s.querySelector('#ds-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { const a = dsAnfrage(formularDaten(ev.target), { id: uid(), heute }); await sichern((x) => dsSpeichern(x, a)); toast(`Gespeichert – Frist ${formatDatum(a.frist)}`, 'ok'); } catch (err) { toast(err.message, 'fehler'); }
  });
  const finde = (id) => (k.dsgvo || []).find((a) => a.id === id);
  s.querySelectorAll('[data-ds-erl]').forEach((b) => b.addEventListener('click', async () => {
    const a = finde(b.dataset.dsErl);
    await sichern((x) => dsSpeichern(x, dsErledigt(a, { am: heute, von: meinName() })));
    await speichereBetrieb({ loeschprotokoll: loeschProtokoll(betrieb.loeschprotokoll || [], { am: new Date().toISOString(), von: meinName(), art: 'dsgvo', anzahl: 1, text: `${DS_ARTEN[a.art] || a.art} erledigt (Kunde ${k.kundennummer || k.id})` }) });
  }));
  s.querySelectorAll('[data-ds-verl]').forEach((b) => b.addEventListener('click', async () => {
    const grund = window.prompt('Begründung für die Verlängerung (wird dem Kunden mitgeteilt):', 'Umfang und Anzahl der Anfragen');
    if (!grund) return;
    try { const a = dsVerlaengern(finde(b.dataset.dsVerl), { grund, heute }); await sichern((x) => dsSpeichern(x, a)); } catch (err) { toast(err.message, 'fehler'); }
  }));
  s.querySelectorAll('[data-ds-text]').forEach((b) => b.addEventListener('click', () => {
    const a = finde(b.dataset.dsText);
    const text = dsAntwortText(a, k, { betrieb, loesch: lp });
    if (k.email) window.open(mailtoLink(k.email, `Ihre Datenschutz-Anfrage vom ${formatDatum(a.eingang)}`, text), '_blank');
    else { navigator.clipboard?.writeText(text).catch(() => {}); toast('Kein E-Mail-Kontakt – Text in die Zwischenablage kopiert', 'info'); }
  }));
  const au = () => auskunftDaten(k, { projekte, termine, anfragen, chat, betrieb });
  s.querySelector('#ds-pdf').addEventListener('click', () => { const x = au(); r23Pdf('Auskunft nach Art. 15 DSGVO', `${x.name} · Stand ${formatDatum(heute)}`, { abschnitte: x.abschnitte, texte: [] }, DS_HINWEIS); });
  s.querySelector('#ds-json').addEventListener('click', () => plattform.speichere(new Blob([auskunftJson(au())], { type: 'application/json' }), `Datenauskunft-${(k.kundennummer || k.id)}.json`));
  s.querySelector('#ds-anon')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Kunden jetzt anonymisieren? Name, Anschrift, Kontaktdaten, Anlagen und Notizen werden gelöscht. Das lässt sich nicht rückgängig machen.', { ja: 'Anonymisieren', gefahr: true }))) return;
    const offene = (k.dsgvo || []).filter((a) => !a.erledigtAm && a.art === 'loeschung');
    await store.put('kunden', kundeAnonymisieren(k, { am: heute, von: meinName() }));
    for (const p of projekte.filter((x) => x.kundeId === k.id && !x._geloescht)) await speichereProjekt(projektAnonymisieren(p));
    await speichereBetrieb({ loeschprotokoll: loeschProtokoll(betrieb.loeschprotokoll || [], { am: new Date().toISOString(), von: meinName(), art: 'kunden', anzahl: 1, text: `1 Kunde anonymisiert (Löschantrag${offene.length ? ` vom ${formatDatum(offene[0].eingang)}` : ''})` }) });
    schliesseSheet(); toast('Anonymisiert und protokolliert', 'ok'); route();
  });
}
