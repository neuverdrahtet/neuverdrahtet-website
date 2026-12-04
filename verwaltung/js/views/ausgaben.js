import { getAll, put, remove, getSettings, KALK_KATEGORIEN, USTSAETZE } from '../db.js';
import { uid, escapeHtml, formatCurrency, formatDate, todayISO, compressImage, toast, toCsv, downloadTextFile, textColorForBg } from '../utils.js';
import { openModal, confirmDelete, mountKundeProjektPicker, ermittleOderErstelleLieferant } from '../ui.js';
import { openBelegImport, guessAusgabenKategorie } from '../belegimport.js';
import { downloadBlob } from '../docexport.js';
import { createBulkSelect } from '../bulkselect.js';
import { analyzeBeleg } from '../ai.js';
import { FIREBASE_ENABLED, uploadBlobToStorage } from '../blobstore.js';
import * as journal from '../journal.js';
import { freigebenBelegVorschlag, ablehnenBelegVorschlag, freigebenBelegVorschlaegeSammel, BelegVorschlagVeraltetError } from '../belegvorschlaege.js';
import { getSession } from '../auth.js';
import * as lexoffice from '../lexoffice.js';

export const KATEGORIEN = ['Material', 'Werkzeug/Maschinen', 'Fahrzeug/Sprit', 'Miete', 'Versicherung', 'Büro/Verwaltung', 'Werbung/Marketing', 'Personal', 'Sonstiges'];
// Dieselben Farben wie die bisher ungenutzten .badge-kat-*-Klassen in
// app.css (14.11.2026, auf Dannys Wunsch "farbiger Button statt nur Text"
// auch bei der Kategorie-Auswahl, nicht nur beim Status).
const KATEGORIE_FARBE = {
  'Material': '#2b7fd6', 'Werkzeug/Maschinen': '#14b8a6', 'Fahrzeug/Sprit': '#f0a020',
  'Miete': '#8e44ad', 'Versicherung': '#6366f1', 'Büro/Verwaltung': '#6b7280',
  'Werbung/Marketing': '#e91e8c', 'Personal': '#1f8a4c', 'Sonstiges': '#94a3b8',
};
const KALK_KATEGORIEN_AUSGABEN = KALK_KATEGORIEN.filter((k) => k.id !== 'lohn');

function openBelegAnsicht(beleg) {
  if (beleg?.url) {
    window.open(beleg.url, '_blank', 'noopener');
  } else if (beleg instanceof Blob) {
    const url = URL.createObjectURL(beleg);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
    reader.readAsDataURL(blob);
  });
}

// Lädt den bereits gespeicherten Beleg zu einer Ausgabe erneut als Blob -
// egal ob er (Firebase-Modus) nur als {url, mime, ...} referenziert ist oder
// (lokaler IndexedDB-Modus) direkt als Blob im Datensatz liegt. Für den
// nachträglichen KI-Rescan bereits importierter Belege (siehe
// "Alle jetzt automatisch prüfen").
async function holBelegBlob(a) {
  if (a.beleg?.url) {
    const res = await fetch(a.beleg.url);
    if (!res.ok) throw new Error('Beleg konnte nicht geladen werden.');
    const raw = await res.blob();
    return a.beleg.mime ? new Blob([raw], { type: a.beleg.mime }) : raw;
  }
  if (a.beleg instanceof Blob) return a.beleg;
  throw new Error('Kein Beleg hinterlegt.');
}

function istXmlBlob(blob, belegMeta) {
  const mime = blob.type || belegMeta?.mime || '';
  return mime === 'application/xml' || mime === 'text/xml' || mime.endsWith('/xml');
}

const DOKUMENTTYP_LABEL = {
  ausgangsrechnung: 'eigene Ausgangsrechnung (Einnahme, keine Ausgabe)',
  mahnung: 'Mahnung (kein neuer Einkauf)',
  lieferschein: 'Lieferschein (kein neuer Einkauf)',
  sonstiges: 'kein Buchhaltungs-Beleg (z.B. AGB/Sonstiges)',
};

export async function render(container) {
  // belegVorschlaege ist per firestore.rules bewusst admin-only (siehe
  // Phase 11.1 - JARVIS/KI-Bürokraft-Automation ist konsequent auf admin
  // beschränkt) - für büro/mitarbeiter würde ein Lesezugriff mit
  // PERMISSION_DENIED fehlschlagen, deshalb hier gar nicht erst anfragen.
  const istAdmin = getSession().role === 'admin';
  let [ausgaben, settings, projekte, kunden, buchungen, rechnungen, mahnungen, belegVorschlaege, lieferanten] = await Promise.all([
    getAll('ausgaben'), getSettings(), getAll('projekte'), getAll('kunden'), getAll('buchungen'), getAll('rechnungen'), getAll('mahnungen'),
    istAdmin ? getAll('belegVorschlaege') : Promise.resolve([]),
    getAll('lieferanten'),
  ]);
  let offeneVorschlaege = belegVorschlaege.filter((v) => v.status === 'offen');
  const projekteById = Object.fromEntries(projekte.map((p) => [p.id, p]));
  const kundenById = Object.fromEntries(kunden.map((k) => [k.id, k]));
  ausgaben.sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
  let filtered = ausgaben;
  const jahrOptionen = Array.from(new Set(ausgaben.map((a) => (a.datum || '').slice(0, 4)).filter(Boolean))).sort().reverse();
  const MONATSNAMEN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  function imQuartal(datum, q) {
    if (!q) return true;
    const monat = Number((datum || '').slice(5, 7));
    return monat >= (Number(q) - 1) * 3 + 1 && monat <= Number(q) * 3;
  }
  const bulk = createBulkSelect('ausgaben', {
    label: 'Ausgaben',
    deleteFn: async (id) => {
      await remove('ausgaben', id);
      try { await journal.entferneBuchungFuerAusgabe(id); } catch { /* Verbuchung ist ein Komfort-Feature */ }
    },
    // Auf Dannys Wunsch (4.12.2026): Belege gezielt nur für die per
    // Checkbox ausgewählten Ausgaben exportieren, statt immer alle
    // gefilterten (siehe #btn-export-belege oben in der Toolbar).
    extraActions: [{
      id: 'bulk-export-belege',
      label: '⇩ Belege exportieren',
      onClick: (ids) => {
        const ausgewaehlt = ausgaben.filter((a) => ids.includes(a.id));
        exportBelegeFuerAusgaben(ausgewaehlt, tableHost.querySelector('#bulk-export-belege'));
      },
    }],
  });

  const heute = todayISO();

  container.innerHTML = `
    <div class="view-header">
      <h1>Ausgaben</h1>
      <div class="actions">
        <button class="btn" id="btn-beleg-import">⇪ Belege importieren (ZIP)</button>
        <button class="btn" id="btn-beleg-scan">📷 Beleg scannen</button>
        <input type="file" id="beleg-scan-input" accept="image/*" capture="environment" hidden>
        <button class="btn" id="btn-export">⇩ Export (CSV)</button>
        <button class="btn" id="btn-export-belege">⇩ Belege exportieren (einzeln)</button>
        <button class="btn" id="btn-ausgaben-pruefen">🔍 Belege & Rechnungen prüfen</button>
        <button class="btn btn-primary" id="btn-new">+ Ausgabe erfassen</button>
      </div>
    </div>
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-value" id="kpi-periode-wert">–</div>
        <div class="kpi-label" id="kpi-periode-label">–</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-value" id="kpi-jahr-wert">–</div>
        <div class="kpi-label" id="kpi-jahr-label">–</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-value" id="kpi-gesamt-wert">–</div>
        <div class="kpi-label">Gesamt · ${ausgaben.length} Ausgabe(n)</div>
      </div>
    </div>
    <div class="search-bar">
      <input type="search" id="search" placeholder="Suche nach Beschreibung/Lieferant ...">
      <select id="filter-kategorie"><option value="">Alle Kategorien</option>${KATEGORIEN.map((k) => `<option value="${k}">${k}</option>`).join('')}</select>
      <select id="filter-kunde"><option value="">Alle Kunden</option>${kunden.map((k) => `<option value="${k.id}">${escapeHtml(k.firma)}</option>`).join('')}</select>
      <select id="filter-jahr"><option value="">Alle Jahre</option>${jahrOptionen.map((j) => `<option value="${j}">${j}</option>`).join('')}</select>
      <select id="filter-quartal">
        <option value="">Ganzes Jahr</option>
        <option value="1">1. Quartal</option>
        <option value="2">2. Quartal</option>
        <option value="3">3. Quartal</option>
        <option value="4">4. Quartal</option>
      </select>
      <select id="filter-monat">
        <option value="">Alle Monate</option>
        ${MONATSNAMEN.map((name, i) => `<option value="${String(i + 1).padStart(2, '0')}">${name}</option>`).join('')}
      </select>
    </div>
    <div id="vorschlaege-host"></div>
    <div id="table-host"></div>
  `;
  const tableHost = container.querySelector('#table-host');

  // --- Beleg-Vorschläge (Phase 11): bulkFixReceipts legt hier nur noch
  // Vorschläge an (alte+neue Werte), die ein admin/büro-Nutzer einzeln oder
  // als Sammelfreigabe bestätigen oder ablehnen muss - siehe
  // belegvorschlaege.js für die versionsgebundene Freigabelogik selbst.
  const BELEGVORSCHLAG_FELD_LABEL = { betragBrutto: 'Betrag (brutto)', betragNetto: 'Betrag (netto)', steuersatz: 'MwSt.-Satz', datum: 'Datum', lieferant: 'Lieferant', kategorie: 'Kategorie' };
  function formatVorschlagWert(feld, wert) {
    if (wert === null || wert === undefined || wert === '') return '–';
    if (feld === 'betragBrutto' || feld === 'betragNetto') return formatCurrency(wert);
    if (feld === 'steuersatz') return `${wert}%`;
    if (feld === 'datum') return formatDate(wert);
    return escapeHtml(String(wert));
  }
  function renderVorschlaege() {
    const host = container.querySelector('#vorschlaege-host');
    if (!host) return;
    if (offeneVorschlaege.length === 0) { host.innerHTML = ''; return; }
    host.innerHTML = `
      <div class="card" style="margin-bottom:12px;border:1px solid var(--color-warn,#f0a020)">
        <h2 style="font-size:14px;margin:0 0 8px">🧾 Beleg-Vorschläge (KI-Belegerkennung, noch nicht übernommen) · ${offeneVorschlaege.length}</h2>
        <p class="hint">Diese Werte wurden von der KI aus dem Beleg-Foto ausgelesen, aber NICHT automatisch übernommen - bitte je Vorschlag prüfen und freigeben oder ablehnen.</p>
        <button type="button" class="btn btn-sm btn-primary" id="btn-vorschlaege-alle-freigeben">✓ Alle anzeigen freigeben</button>
        <table class="data-table" style="margin-top:8px">
          <thead><tr><th>Beleg</th><th>Feld</th><th>Bisher</th><th>Vorschlag</th><th></th></tr></thead>
          <tbody>
            ${offeneVorschlaege.map((v) => Object.keys(v.neueWerte).map((feld, i) => `
              <tr data-vorschlag-id="${v.id}">
                ${i === 0 ? `<td rowspan="${Object.keys(v.neueWerte).length}">${escapeHtml(v.ausgabeLieferant || v.ausgabeDatum || v.ausgabeId)}</td>` : ''}
                <td>${BELEGVORSCHLAG_FELD_LABEL[feld] || escapeHtml(feld)}</td>
                <td>${formatVorschlagWert(feld, v.alteWerte?.[feld])}</td>
                <td><strong>${formatVorschlagWert(feld, v.neueWerte[feld])}</strong></td>
                ${i === 0 ? `<td rowspan="${Object.keys(v.neueWerte).length}">
                  <button type="button" class="btn btn-sm btn-primary btn-vorschlag-freigeben" data-id="${v.id}">✓ Freigeben</button>
                  <button type="button" class="btn btn-sm btn-danger btn-vorschlag-ablehnen" data-id="${v.id}">✗ Ablehnen</button>
                </td>` : ''}
              </tr>`).join('')).join('')}
          </tbody>
        </table>
      </div>`;

    host.querySelectorAll('.btn-vorschlag-freigeben').forEach((btn) => btn.addEventListener('click', async () => {
      try {
        const { auth } = await import('../firebase.js');
        await freigebenBelegVorschlag(btn.dataset.id, { freigegebenVonUid: auth.currentUser?.uid });
        toast('Beleg-Vorschlag freigegeben, Ausgabe aktualisiert.', 'success');
      } catch (err) {
        toast(err instanceof BelegVorschlagVeraltetError ? err.message : `Freigabe fehlgeschlagen: ${err.message}`, 'danger');
      }
      render(container);
    }));
    host.querySelectorAll('.btn-vorschlag-ablehnen').forEach((btn) => btn.addEventListener('click', async () => {
      try {
        const { auth } = await import('../firebase.js');
        await ablehnenBelegVorschlag(btn.dataset.id, { abgelehntVonUid: auth.currentUser?.uid });
        toast('Beleg-Vorschlag abgelehnt.', 'success');
      } catch (err) {
        toast(`Ablehnen fehlgeschlagen: ${err.message}`, 'danger');
      }
      render(container);
    }));
    const alleBtn = host.querySelector('#btn-vorschlaege-alle-freigeben');
    if (alleBtn) alleBtn.addEventListener('click', async () => {
      const { auth } = await import('../firebase.js');
      const ergebnisse = await freigebenBelegVorschlaegeSammel(offeneVorschlaege.map((v) => v.id), { freigegebenVonUid: auth.currentUser?.uid });
      const erfolge = ergebnisse.filter((e) => e.erfolg).length;
      const fehlgeschlagen = ergebnisse.length - erfolge;
      toast(fehlgeschlagen === 0 ? `${erfolge} Beleg-Vorschläge freigegeben.` : `${erfolge} freigegeben, ${fehlgeschlagen} übersprungen (veraltet/fehlgeschlagen) - bitte einzeln prüfen.`, fehlgeschlagen === 0 ? 'success' : 'danger');
      render(container);
    });
  }
  renderVorschlaege();

  function applyFilter() {
    const q = container.querySelector('#search').value.trim().toLowerCase();
    const kategorie = container.querySelector('#filter-kategorie').value;
    const kundeId = container.querySelector('#filter-kunde').value;
    const jahrFilter = container.querySelector('#filter-jahr').value;
    const quartalFilter = container.querySelector('#filter-quartal').value;
    const monatFilter = container.querySelector('#filter-monat').value;
    filtered = ausgaben.filter((a) => {
      if (kategorie && a.kategorie !== kategorie) return false;
      if (kundeId && a.kundeId !== kundeId) return false;
      if (jahrFilter && (a.datum || '').slice(0, 4) !== jahrFilter) return false;
      if (monatFilter && (a.datum || '').slice(5, 7) !== monatFilter) return false;
      if (!monatFilter && quartalFilter && !imQuartal(a.datum, quartalFilter)) return false;
      if (!q) return true;
      return [a.beschreibung, a.lieferant, kundenById[a.kundeId]?.firma].filter(Boolean).join(' ').toLowerCase().includes(q);
    });
    updateKpis(jahrFilter, quartalFilter, monatFilter);
    renderTable();
  }

  // Die drei Kennzahlen-Kacheln oben folgen der Jahr-/Quartal-/Monat-Auswahl
  // statt immer nur den aktuellen Kalendermonat zu zeigen - so stimmen die
  // Zahlen auch, wenn z.B. "2025" und "Januar" oder "2. Quartal" gewählt ist.
  function updateKpis(jahrFilter, quartalFilter, monatFilter) {
    const aktJahr = jahrFilter || heute.slice(0, 4);
    let periodeLabel, periodeSumme;
    if (monatFilter) {
      periodeLabel = `${MONATSNAMEN[Number(monatFilter) - 1]} ${aktJahr}`;
      periodeSumme = ausgaben.filter((a) => (a.datum || '').slice(0, 4) === aktJahr && (a.datum || '').slice(5, 7) === monatFilter).reduce((s, a) => s + (a.betragBrutto || 0), 0);
    } else if (quartalFilter) {
      periodeLabel = `${quartalFilter}. Quartal ${aktJahr}`;
      periodeSumme = ausgaben.filter((a) => (a.datum || '').slice(0, 4) === aktJahr && imQuartal(a.datum, quartalFilter)).reduce((s, a) => s + (a.betragBrutto || 0), 0);
    } else if (jahrFilter) {
      periodeLabel = `Jahr ${aktJahr}`;
      periodeSumme = ausgaben.filter((a) => (a.datum || '').slice(0, 4) === aktJahr).reduce((s, a) => s + (a.betragBrutto || 0), 0);
    } else {
      periodeLabel = 'Diesen Monat';
      periodeSumme = ausgaben.filter((a) => (a.datum || '').startsWith(heute.slice(0, 7))).reduce((s, a) => s + (a.betragBrutto || 0), 0);
    }
    const jahrSumme = ausgaben.filter((a) => (a.datum || '').slice(0, 4) === aktJahr).reduce((s, a) => s + (a.betragBrutto || 0), 0);
    const gesamtSumme = ausgaben.reduce((s, a) => s + (a.betragBrutto || 0), 0);
    container.querySelector('#kpi-periode-wert').textContent = formatCurrency(periodeSumme);
    container.querySelector('#kpi-periode-label').textContent = periodeLabel;
    container.querySelector('#kpi-jahr-wert').textContent = formatCurrency(jahrSumme);
    container.querySelector('#kpi-jahr-label').textContent = `Jahr ${aktJahr} gesamt`;
    container.querySelector('#kpi-gesamt-wert').textContent = formatCurrency(gesamtSumme);
  }

  function renderTable() {
    if (filtered.length === 0) {
      tableHost.innerHTML = `<div class="empty-state">Noch keine Ausgaben erfasst.</div>`;
      return;
    }
    const summe = filtered.reduce((s, a) => s + (a.betragBrutto || 0), 0);
    tableHost.innerHTML = `
      <p class="hint">Summe: ${formatCurrency(summe)}</p>
      ${bulk.barHtml()}
      <table class="data-table">
        <thead><tr>${bulk.headerCell()}<th>Datum</th><th>Kategorie</th><th>Beschreibung</th><th>Kunde</th><th>Projekt</th><th class="text-right">Betrag (brutto)</th><th></th></tr></thead>
        <tbody>
          ${filtered.map((a) => `
            <tr data-id="${a.id}">
              ${bulk.rowCell(a.id)}
              <td>${formatDate(a.datum)}</td>
              <td>
                <select class="inline-select kategorie-select" data-id="${a.id}" title="Kategorie ändern" style="background-color:${KATEGORIE_FARBE[a.kategorie] || '#6b7280'};border-color:${KATEGORIE_FARBE[a.kategorie] || '#6b7280'};color:${textColorForBg(KATEGORIE_FARBE[a.kategorie])}">
                  ${KATEGORIEN.map((k) => `<option value="${k}" ${k === a.kategorie ? 'selected' : ''}>${k}</option>`).join('')}
                </select>
              </td>
              <td>${a.mahnungErhaltenAm ? `<span class="badge badge-danger" title="Mahnung vom Lieferanten erhalten am ${formatDate(a.mahnungErhaltenAm)}">⚠️ Mahnung</span> ` : ''}${a.lieferscheinErhaltenAm ? `<span class="badge" title="Lieferschein erhalten am ${formatDate(a.lieferscheinErhaltenAm)}">📦 Lieferschein</span> ` : ''}${escapeHtml(a.beschreibung || '')}</td>
              <td>${escapeHtml(kundenById[a.kundeId]?.firma || '')}</td>
              <td>${escapeHtml(projekteById[a.projektId]?.titel || '')}</td>
              <td class="text-right">${formatCurrency(a.betragBrutto)}</td>
              <td>${a.beleg ? '📎' : ''}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
    tableHost.querySelectorAll('tbody tr').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('.kategorie-select')) return;
        openForm(ausgaben.find((a) => a.id === row.dataset.id));
      });
    });
    tableHost.querySelectorAll('.kategorie-select').forEach((select) => {
      select.addEventListener('click', (e) => e.stopPropagation());
      select.addEventListener('change', async () => {
        const a = ausgaben.find((x) => x.id === select.dataset.id);
        if (!a) return;
        a.kategorie = select.value;
        await put('ausgaben', a);
        try { await journal.syncBuchungFuerAusgabe(a, settings); } catch { /* Verbuchung ist ein Komfort-Feature, darf das Speichern nicht blockieren */ }
        toast('Kategorie aktualisiert', 'success');
        renderTable();
      });
    });
    bulk.wire(tableHost, {
      onChange: renderTable,
      onDeleted: (ids) => {
        ausgaben = ausgaben.filter((a) => !ids.includes(a.id));
        filtered = filtered.filter((a) => !ids.includes(a.id));
        renderTable();
      },
    });
  }

  container.querySelector('#search').addEventListener('input', applyFilter);
  container.querySelector('#filter-kategorie').addEventListener('change', applyFilter);
  container.querySelector('#filter-kunde').addEventListener('change', applyFilter);
  container.querySelector('#filter-jahr').addEventListener('change', applyFilter);
  container.querySelector('#filter-quartal').addEventListener('change', (e) => {
    if (e.target.value) container.querySelector('#filter-monat').value = '';
    applyFilter();
  });
  container.querySelector('#filter-monat').addEventListener('change', (e) => {
    if (e.target.value) container.querySelector('#filter-quartal').value = '';
    applyFilter();
  });
  container.querySelector('#btn-new').addEventListener('click', () => openForm());
  container.querySelector('#btn-export').addEventListener('click', () => {
    const header = ['Datum', 'Kategorie', 'Beschreibung', 'Lieferant', 'Betrag netto', 'USt.-Satz', 'Betrag brutto', 'Bezahlt mit'];
    const rows = [header, ...filtered.map((a) => [
      a.datum || '', a.kategorie || '', a.beschreibung || '', a.lieferant || '',
      a.betragNetto ?? '', a.steuersatz ?? '', a.betragBrutto ?? '', a.bezahltMit || '',
    ])];
    downloadTextFile(`neuverdrahtet-ausgaben-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows));
    toast('Export erstellt', 'success');
  });
  /**
   * Lädt die Beleg-Dateien der übergebenen Ausgaben einzeln herunter (nicht
   * als ZIP, siehe Kommentar unten) - gemeinsam genutzt vom Toolbar-Button
   * (exportiert die aktuell gefilterte Liste) und der Sammelauswahl-Leiste
   * (exportiert nur die per Checkbox ausgewählten Ausgaben, Dannys Wunsch
   * 4.12.2026: "möchte das man alle oder mehrere exportieren kann").
   */
  async function exportBelegeFuerAusgaben(liste, exportBtn) {
    const mitBeleg = liste.filter((a) => a.beleg);
    if (mitBeleg.length === 0) { toast('Keine Ausgabe mit angehängtem Beleg in der Auswahl', 'info'); return; }
    const urspruenglicherText = exportBtn.textContent;
    exportBtn.disabled = true;
    try {
      const usedNames = new Set();
      const files = [];
      for (let i = 0; i < mitBeleg.length; i++) {
        const a = mitBeleg[i];
        exportBtn.textContent = `Lade Belege ... (${i + 1}/${mitBeleg.length})`;
        let blob;
        if (a.beleg instanceof Blob) {
          blob = a.beleg;
        } else if (a.beleg?.url) {
          try {
            blob = await (await fetch(a.beleg.url)).blob();
          } catch {
            continue; // einzelner Beleg nicht abrufbar (z.B. noch nicht hochgeladen) - überspringen statt Export abzubrechen
          }
        } else {
          continue;
        }
        const mime = blob.type || a.beleg?.mime || '';
        const ext = mime === 'application/pdf' ? 'pdf' : mime === 'image/png' ? 'png' : /^image\//.test(mime) ? 'jpg' : 'bin';
        const lieferant = (a.lieferant || a.kategorie || 'Beleg').replace(/[^\p{L}\p{N} ._-]+/gu, '').trim().replace(/\s+/g, '-');
        let name = `${a.datum || 'ohne-datum'}_${lieferant}_${(a.betragBrutto || 0).toFixed(2).replace('.', ',')}EUR.${ext}`;
        if (usedNames.has(name)) {
          const dot = name.lastIndexOf('.');
          name = `${name.slice(0, dot)}-${i + 1}${name.slice(dot)}`;
        }
        usedNames.add(name);
        files.push({ name, blob });
      }
      if (files.length === 0) { toast('Keine Belegdateien abrufbar', 'danger'); return; }
      // Einzelne Dateien statt ZIP (auf Dannys Wunsch, Dezember 2026) - direkt
      // zum Reinziehen in den Beleg-Upload von lexoffice, ohne vorher
      // entpacken zu müssen. Mit kurzer Pause zwischen jedem Download, sonst
      // blockt Chrome ab ca. 10 automatischen Downloads in Folge ("mehrere
      // Dateien herunterladen?").
      for (let i = 0; i < files.length; i++) {
        exportBtn.textContent = `Lade herunter ... (${i + 1}/${files.length})`;
        downloadBlob(files[i].blob, files[i].name);
        if (i < files.length - 1) await new Promise((r) => setTimeout(r, 300));
      }
      toast(`${files.length} Beleg(e) heruntergeladen`, 'success');
    } finally {
      exportBtn.disabled = false;
      exportBtn.textContent = urspruenglicherText;
    }
  }
  container.querySelector('#btn-export-belege').addEventListener('click', () => {
    exportBelegeFuerAusgaben(filtered, container.querySelector('#btn-export-belege'));
  });
  container.querySelector('#btn-beleg-import').addEventListener('click', () => {
    openBelegImport({ onImported: () => render(container) });
  });
  container.querySelector('#btn-ausgaben-pruefen').addEventListener('click', () => openAusgabenPruefung());

  // "Ausgaben prüfen": findet mögliche Duplikate (gleiches Datum/Betrag/
  // Lieferant - z.B. wenn dieselbe ZIP-Datei versehentlich zweimal
  // importiert wurde), unvollständige Einträge (Betrag 0 - typisch für lose
  // importierte Belegfotos ohne erkennbaren Betrag) und Ausgaben, die noch
  // als "Sonstiges" laufen, obwohl Lieferant/Beschreibung inzwischen einer
  // konkreteren Kategorie zuordenbar wären (z.B. weil die Erkennung erst
  // später ergänzt wurde).
  function openAusgabenPruefung() {
    const dupKey = (a) => `${a.datum}|${Number(a.betragBrutto).toFixed(2)}|${(a.lieferant || '').trim().toLowerCase()}`;
    const dupGroups = Array.from(
      ausgaben.filter((a) => Number(a.betragBrutto) > 0).reduce((map, a) => {
        const key = dupKey(a);
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(a);
        return map;
      }, new Map()).values()
    ).filter((g) => g.length > 1);

    // Aufgeteilt nach dem Grund, warum noch kein Betrag drinsteht - sonst
    // wirkt die Gesamtzahl wie ein "die KI hat nichts gemacht", obwohl z.B.
    // Einträge ganz ohne Beleg-Foto von keiner automatischen Erkennung (auch
    // nicht der KI-Bürokraft-Schnittstelle, siehe kiAnalyseUnsicher-Feld
    // dort) je gelöst werden können und Einträge mit kiAnalyseUnsicher=true
    // von ihr bereits bewusst übersprungen werden, weil ein früherer
    // Automatik-Versuch den Betrag nicht sicher lesen konnte.
    const unvollstaendig = ausgaben.filter((a) => !Number(a.betragBrutto));
    const unvollstaendigOhneBeleg = unvollstaendig.filter((a) => !a.beleg?.url);
    const unvollstaendigKiUnsicher = unvollstaendig.filter((a) => a.beleg?.url && a.kiAnalyseUnsicher);
    const unvollstaendigOffen = unvollstaendig.filter((a) => a.beleg?.url && !a.kiAnalyseUnsicher);
    const kategorieVerbesserbar = ausgaben
      .filter((a) => a.kategorie === 'Sonstiges')
      .map((a) => ({ a, vorschlag: guessAusgabenKategorie(`${a.lieferant || ''} ${a.beschreibung || ''}`) }))
      .filter(({ vorschlag }) => vorschlag !== 'Sonstiges');
    // Ohne Kunde/Projekt: kein Fehler an sich (allgemeine Kosten wie Miete/
    // Versicherung/Büromaterial brauchen keine Zuordnung) - hier trotzdem
    // auflisten, damit gezielt geprüft werden kann, ob einzelne davon
    // eigentlich einem Projekt zugeordnet gehören (z.B. für die
    // Nachkalkulation). Ohne Betrag bereits oben gelistet, daher hier
    // ausgeschlossen, um nicht doppelt zu erscheinen.
    const ohneZuordnung = ausgaben.filter((a) => Number(a.betragBrutto) > 0 && !a.kundeId && !a.projektId);
    const OHNE_ZUORDNUNG_LIMIT = 30;

    // Ausgaben, die bereits einen Betrag haben (also nicht in der obigen
    // "ohne Betrag"-Prüfung auftauchen), aber trotzdem kein Beleg-Foto/PDF
    // hinterlegt ist - z.B. von Hand ohne Foto erfasst. Steuerlich "nicht
    // belegbar", wenn das so bleibt - deshalb hier nur zur Prüfung aufgeführt
    // (nicht automatisch löschbar, siehe Dannys Entscheidung vom 20.11.2026:
    // echte, bereits gebuchte Kosten sollen nicht blind entfernt werden).
    const nichtBelegbar = ausgaben.filter((a) => Number(a.betragBrutto) > 0 && !a.beleg?.url && !(a.beleg instanceof Blob));

    // Lieferantenrechnungen, zu denen eine empfangene Mahnung erkannt und
    // zugeordnet wurde (siehe mahnungAbgleich.js/postfach.js) und die noch
    // nicht als geklärt markiert wurden.
    const mahnungenErhalten = ausgaben.filter((a) => a.mahnungErhaltenAm);

    // Ausgaben, die direkt per put() angelegt wurden statt über das normale
    // Formular (v.a. der ZIP-Belegimport und die "Anhang als Beleg
    // übernehmen"-Funktion im Postfach, siehe belegimport.js/postfach.js),
    // riefen früher nie journal.syncBuchungFuerAusgabe() auf - solche
    // Altfälle haben trotz Betrag keinen Buchungssatz in der Buchhaltung.
    const gebuchteAusgabenIds = new Set(buchungen.filter((b) => b.quelle?.typ === 'ausgabe').map((b) => b.quelle.id));
    const fehltBuchung = ausgaben.filter((a) => !a.istInvestition && Number(a.betragBrutto) > 0 && !gebuchteAusgabenIds.has(a.id));

    // Rechnungen (Einnahmen-Seite) auf Duplikate prüfen - analog zu den
    // Ausgaben-Duplikaten oben, aber getrennt: eine doppelte Rechnungsnummer
    // ist ein echter Datenfehler (Nummern müssen eindeutig/fortlaufend sein),
    // während gleiches Datum/Betrag/Kunde bei unterschiedlicher Nummer eher
    // auf eine versehentlich zweimal angelegte Rechnung hindeutet (z.B. durch
    // einen doppelten ZIP-Import-Lauf). Wird bewusst nur angezeigt statt per
    // Klick löschbar zu machen - eine bereits versendete Rechnung ist GoBD-
    // gesperrt und darf nur per Storno korrigiert werden, nicht gelöscht.
    const rechnungNummerGruppen = Array.from(
      rechnungen.reduce((map, r) => {
        const key = (r.nummer || '').trim().toLowerCase();
        if (!key) return map;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(r);
        return map;
      }, new Map()).values()
    ).filter((g) => g.length > 1);
    const rechnungInhaltGruppen = Array.from(
      rechnungen.filter((r) => r.status !== 'storniert' && !rechnungNummerGruppen.some((g) => g.includes(r))).reduce((map, r) => {
        const key = `${r.datum}|${Number(r.brutto || 0).toFixed(2)}|${r.kundeId}`;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(r);
        return map;
      }, new Map()).values()
    ).filter((g) => g.length > 1);

    // Mahnungen, deren verknüpfte Rechnung nicht (mehr) existiert - z.B. wenn
    // die Rechnung im Papierkorb gelöscht wurde, ohne die zugehörige(n)
    // Mahnung(en) mitzunehmen.
    const rechnungenById2 = Object.fromEntries(rechnungen.map((r) => [r.id, r]));
    const mahnungenOhneRechnung = mahnungen.filter((m) => !rechnungenById2[m.rechnungId]);

    // Für die Beleg-Art-Vollprüfung (KI erkennt Eingangsrechnung/Ausgangs-
    // rechnung/Mahnung/Sonstiges) - anders als die obige "Unvollständig"-
    // Prüfung auf ALLE Ausgaben mit Beleg angewendet, nicht nur die ohne
    // Betrag, damit auch bereits mit einem (fälschlich übernommenen) Betrag
    // versehene Fehleinträge gefunden werden.
    const ausgabenMitBeleg = ausgaben.filter((a) => a.beleg?.url || a.beleg instanceof Blob);

    const { body, close } = openModal({
      title: 'Belege & Rechnungen prüfen',
      wide: true,
      bodyHtml: `
        <h2 style="font-size:14px;margin:0 0 8px">Mögliche Duplikate (${dupGroups.length} Gruppe${dupGroups.length === 1 ? '' : 'n'})</h2>
        ${dupGroups.length === 0 ? '<p class="text-mute">Keine Ausgaben mit identischem Datum/Betrag/Lieferant gefunden.</p>' : `
          <p class="hint">Gleiches Datum, gleicher Betrag, gleicher Lieferant – prüfe vor dem Löschen, ob es wirklich Duplikate sind (der erste Eintrag je Gruppe ist vorausgewählt zum Behalten).</p>
          ${dupGroups.map((g, gi) => `
            <div class="card" style="margin-bottom:8px;padding:10px">
              <strong>${formatDate(g[0].datum)} · ${formatCurrency(g[0].betragBrutto)} · ${escapeHtml(g[0].lieferant || '– kein Lieferant –')}</strong>
              <table class="data-table" style="margin-top:6px">
                <thead><tr><th></th><th>Kategorie</th><th>Beschreibung</th><th></th></tr></thead>
                <tbody>
                  ${g.map((a, ai) => `
                    <tr>
                      <td><input type="checkbox" class="ausg-dup-del" data-gi="${gi}" data-ai="${ai}" ${ai === 0 ? '' : 'checked'}></td>
                      <td>${escapeHtml(a.kategorie)}</td>
                      <td>${escapeHtml(a.beschreibung || '')}${ai === 0 ? ' <span class="text-mute">(bleibt erhalten)</span>' : ''}</td>
                      <td>${a.beleg ? `<button type="button" class="btn btn-sm ausg-beleg-ansehen" data-id="${a.id}" title="Beleg ansehen">📎</button>` : ''}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `).join('')}
        `}
        <div class="divider"></div>
        <h2 style="font-size:14px;margin:0 0 8px">Kategorie "Sonstiges" könnte konkreter sein (${kategorieVerbesserbar.length})</h2>
        ${kategorieVerbesserbar.length === 0 ? '<p class="text-mute">Keine Verbesserungsvorschläge gefunden.</p>' : `
          <p class="hint">Anhand von Lieferant/Beschreibung erkennbar einer konkreteren Kategorie zuordenbar.</p>
          <ul class="cal-event-list">
            ${kategorieVerbesserbar.map(({ a, vorschlag }) => `<li><span>${formatDate(a.datum)} · ${escapeHtml(a.lieferant || a.beschreibung || '')}</span><span class="text-mute">Sonstiges → ${escapeHtml(vorschlag)}</span></li>`).join('')}
          </ul>
          <button type="button" class="btn btn-sm btn-primary" id="btn-fix-kategorie" style="margin-top:8px">Kategorie automatisch übernehmen (${kategorieVerbesserbar.length})</button>
        `}
        <div class="divider"></div>
        <h2 style="font-size:14px;margin:0 0 8px">Ohne Buchungssatz in der Buchhaltung (${fehltBuchung.length})</h2>
        ${fehltBuchung.length === 0 ? '<p class="text-mute">Alle Ausgaben mit Betrag sind verbucht.</p>' : `
          <p class="hint">Diese Ausgaben haben trotz Betrag noch keinen Buchungssatz - meist Altfälle aus dem ZIP-Belegimport oder aus "Anhang als Beleg übernehmen" im Postfach (beide verbuchen seit Kurzem automatisch, ältere Einträge davor nicht mehr rückwirkend).</p>
          <ul class="cal-event-list">
            ${fehltBuchung.slice(0, 30).map((a) => `<li><span>${formatDate(a.datum)} · ${escapeHtml(a.kategorie)} · ${escapeHtml(a.lieferant || a.beschreibung || '')}</span><span class="text-mute">${formatCurrency(a.betragBrutto)}</span></li>`).join('')}
            ${fehltBuchung.length > 30 ? `<li><span class="text-mute">… und ${fehltBuchung.length - 30} weitere</span></li>` : ''}
          </ul>
          <button type="button" class="btn btn-sm btn-primary" id="btn-fix-buchung" style="margin-top:8px">Fehlende Buchungen nachholen (${fehltBuchung.length})</button>
        `}
        <div class="divider"></div>
        <h2 style="font-size:14px;margin:0 0 8px">Unvollständige Einträge ohne Betrag (${unvollstaendig.length})</h2>
        ${unvollstaendig.length === 0 ? '<p class="text-mute">Keine Ausgaben mit Betrag 0 gefunden.</p>' : `
          <p class="hint">Aufgeteilt nach dem Grund - Belege ohne Foto/PDF und von der KI als unsicher markierte Belege werden von der automatischen Erkennung (auch über die KI-Bürokraft-Anbindung) nicht (mehr) angefasst und brauchen manuelle Prüfung. Anklicken zum Bearbeiten.</p>
          ${unvollstaendigOffen.length > 0 ? `
            <p style="font-weight:600;margin:10px 0 4px">Noch nicht automatisch geprüft (${unvollstaendigOffen.length})</p>
            <ul class="cal-event-list">
              ${unvollstaendigOffen.map((a) => `<li class="ausg-unvollst-row" data-id="${a.id}" style="cursor:pointer"><span>${formatDate(a.datum)} · ${escapeHtml(a.beschreibung || a.lieferant || '(ohne Angaben)')}</span><span>${a.beleg ? `<button type="button" class="btn btn-sm ausg-beleg-ansehen" data-id="${a.id}" title="Beleg ansehen">📎</button>` : ''}</span></li>`).join('')}
            </ul>
            <button type="button" class="btn btn-sm btn-primary" id="btn-beleg-nachscannen" style="margin-top:8px">🤖 Alle jetzt automatisch prüfen (${unvollstaendigOffen.length})</button>
          ` : ''}
          ${unvollstaendigKiUnsicher.length > 0 ? `
            <p style="font-weight:600;margin:10px 0 4px">KI konnte den Betrag nicht sicher lesen (${unvollstaendigKiUnsicher.length})</p>
            <ul class="cal-event-list">
              ${unvollstaendigKiUnsicher.map((a) => `<li class="ausg-unvollst-row" data-id="${a.id}" style="cursor:pointer"><span>${formatDate(a.datum)} · ${escapeHtml(a.beschreibung || a.lieferant || '(ohne Angaben)')}${a.kiAnalyseGrund ? ` <span class="text-mute">– ${escapeHtml(a.kiAnalyseGrund)}</span>` : ''}</span><span>${a.beleg ? `<button type="button" class="btn btn-sm ausg-beleg-ansehen" data-id="${a.id}" title="Beleg ansehen">📎</button>` : ''}</span></li>`).join('')}
            </ul>
          ` : ''}
          ${unvollstaendigOhneBeleg.length > 0 ? `
            <p style="font-weight:600;margin:10px 0 4px">Kein Beleg-Foto/PDF hinterlegt (${unvollstaendigOhneBeleg.length})</p>
            <ul class="cal-event-list">
              ${unvollstaendigOhneBeleg.map((a) => `<li class="ausg-unvollst-row" data-id="${a.id}" style="cursor:pointer"><span>${formatDate(a.datum)} · ${escapeHtml(a.beschreibung || a.lieferant || '(ohne Angaben)')}</span></li>`).join('')}
            </ul>
          ` : ''}
        `}
        <div class="divider"></div>
        <h2 style="font-size:14px;margin:0 0 8px">Ohne Kunde/Projekt-Zuordnung (${ohneZuordnung.length})</h2>
        ${ohneZuordnung.length === 0 ? '<p class="text-mute">Alle Ausgaben mit Betrag sind einem Kunden/Projekt zugeordnet oder allgemeine Kosten.</p>' : `
          <p class="hint">Kein Fehler an sich – allgemeine Kosten (Miete, Versicherung, Büromaterial) brauchen keine Zuordnung. Zur gezielten Prüfung, ob einzelne davon eigentlich einem Projekt zugeordnet gehören (z.B. für die Nachkalkulation). Anklicken zum Zuordnen.${ohneZuordnung.length > OHNE_ZUORDNUNG_LIMIT ? ` Zeigt die ersten ${OHNE_ZUORDNUNG_LIMIT} von ${ohneZuordnung.length}.` : ''}</p>
          <ul class="cal-event-list">
            ${ohneZuordnung.slice(0, OHNE_ZUORDNUNG_LIMIT).map((a) => `<li class="ausg-unvollst-row" data-id="${a.id}" style="cursor:pointer"><span>${formatDate(a.datum)} · ${escapeHtml(a.kategorie)} · ${escapeHtml(a.lieferant || a.beschreibung || '')}</span><span>${formatCurrency(a.betragBrutto)} ${a.beleg ? `<button type="button" class="btn btn-sm ausg-beleg-ansehen" data-id="${a.id}" title="Beleg ansehen">📎</button>` : ''}</span></li>`).join('')}
          </ul>
        `}
        <div class="divider"></div>
        <h2 style="font-size:14px;margin:0 0 8px">Mahnung vom Lieferanten erhalten – noch nicht geklärt (${mahnungenErhalten.length})</h2>
        ${mahnungenErhalten.length === 0 ? '<p class="text-mute">Keine offenen Mahnungen von Lieferanten.</p>' : `
          <p class="hint">Diese Lieferantenrechnungen haben laut einer per Postfach erkannten Mahnung noch keine Zahlung erhalten – zeitnah prüfen. Anklicken zum Öffnen, dort auch "Als geklärt markieren".</p>
          <ul class="cal-event-list">
            ${mahnungenErhalten.map((a) => `<li class="ausg-unvollst-row" data-id="${a.id}" style="cursor:pointer"><span>⚠️ ${formatDate(a.mahnungErhaltenAm)} · ${escapeHtml(a.lieferant || a.beschreibung || '(ohne Angaben)')}</span><span class="text-mute">${formatCurrency(a.betragBrutto)}</span></li>`).join('')}
          </ul>
        `}
        <div class="divider"></div>
        <h2 style="font-size:14px;margin:0 0 8px">Ausgaben mit Betrag, aber ohne Beleg – nicht belegbar (${nichtBelegbar.length})</h2>
        ${nichtBelegbar.length === 0 ? '<p class="text-mute">Zu allen Ausgaben mit Betrag ist ein Beleg-Foto/PDF hinterlegt.</p>' : `
          <p class="hint">Diese Ausgaben haben bereits einen Betrag, aber kein Beleg-Foto/PDF – bei einer Steuerprüfung sonst nicht nachweisbar. Bewusst nur zur Prüfung aufgeführt statt automatisch gelöscht (eine echte, bereits gebuchte Kosten sollte nicht einfach verschwinden) – entweder nachträglich einen Beleg hinterlegen oder bewusst so lassen. Anklicken zum Ergänzen.${nichtBelegbar.length > OHNE_ZUORDNUNG_LIMIT ? ` Zeigt die ersten ${OHNE_ZUORDNUNG_LIMIT} von ${nichtBelegbar.length}.` : ''}</p>
          <ul class="cal-event-list">
            ${nichtBelegbar.slice(0, OHNE_ZUORDNUNG_LIMIT).map((a) => `<li class="ausg-unvollst-row" data-id="${a.id}" style="cursor:pointer"><span>${formatDate(a.datum)} · ${escapeHtml(a.kategorie)} · ${escapeHtml(a.lieferant || a.beschreibung || '')}</span><span class="text-mute">${formatCurrency(a.betragBrutto)}</span></li>`).join('')}
          </ul>
        `}
        <div class="divider"></div>
        <h2 style="font-size:14px;margin:0 0 8px">Rechnungen (Einnahmen) – doppelte Nummer (${rechnungNummerGruppen.length})</h2>
        ${rechnungNummerGruppen.length === 0 ? '<p class="text-mute">Keine zwei Rechnungen mit derselben Nummer gefunden.</p>' : `
          <p class="hint">Echter Datenfehler – Rechnungsnummern müssen eindeutig sein. Nicht automatisch löschbar (GoBD-Sperre), bitte die betroffenen Rechnungen einzeln in der Rechnungen-Ansicht prüfen und ggf. per Storno korrigieren.</p>
          ${rechnungNummerGruppen.map((g) => `
            <ul class="cal-event-list">
              ${g.map((r) => `<li><span>${escapeHtml(r.nummer)} · ${formatDate(r.datum)} · ${escapeHtml(kundenById[r.kundeId]?.firma || '(unbekannter Kunde)')}</span><span class="text-mute">${formatCurrency(r.brutto)} · Status: ${escapeHtml(r.status || '')}</span></li>`).join('')}
            </ul>
          `).join('')}
        `}
        <div class="divider"></div>
        <h2 style="font-size:14px;margin:0 0 8px">Rechnungen – möglicherweise doppelt angelegt (${rechnungInhaltGruppen.length})</h2>
        ${rechnungInhaltGruppen.length === 0 ? '<p class="text-mute">Keine Rechnungen mit identischem Kunde/Datum/Betrag unter unterschiedlicher Nummer gefunden.</p>' : `
          <p class="hint">Gleicher Kunde, gleiches Datum, gleicher Bruttobetrag, aber unterschiedliche Rechnungsnummer – prüfen, ob dieselbe Rechnung versehentlich zweimal angelegt wurde (z.B. durch einen doppelten Import-Lauf).</p>
          ${rechnungInhaltGruppen.map((g) => `
            <ul class="cal-event-list">
              ${g.map((r) => `<li><span>${escapeHtml(r.nummer)} · ${formatDate(r.datum)} · ${escapeHtml(kundenById[r.kundeId]?.firma || '(unbekannter Kunde)')}</span><span class="text-mute">${formatCurrency(r.brutto)} · Status: ${escapeHtml(r.status || '')}</span></li>`).join('')}
            </ul>
          `).join('')}
        `}
        <div class="divider"></div>
        <h2 style="font-size:14px;margin:0 0 8px">Mahnungen ohne zugehörige Rechnung (${mahnungenOhneRechnung.length})</h2>
        ${mahnungenOhneRechnung.length === 0 ? '<p class="text-mute">Jede Mahnung ist einer bestehenden Rechnung zugeordnet.</p>' : `
          <p class="hint">Diese Mahnungen verweisen auf eine Rechnung, die nicht mehr existiert (z.B. gelöscht) – sie können entfernt werden.</p>
          <ul class="cal-event-list">
            ${mahnungenOhneRechnung.map((m) => `<li><span>${formatDate(m.datum)} · Stufe ${escapeHtml(String(m.stufe ?? ''))} · Rechnungs-ID: ${escapeHtml(m.rechnungId || '(keine)')}</span><span><button type="button" class="btn btn-sm btn-danger mahnung-verwaist-loeschen" data-id="${m.id}">Löschen</button></span></li>`).join('')}
          </ul>
        `}
        <div class="divider"></div>
        <h2 style="font-size:14px;margin:0 0 8px">Beleg-Art aller Ausgaben mit Beleg prüfen (KI)</h2>
        <p class="hint">Prüft ALLE ${ausgabenMitBeleg.length} Ausgaben mit hinterlegtem Beleg-Foto/PDF (auch bereits vollständige) auf ihre tatsächliche Art - findet z.B. versehentlich als Ausgabe abgelegte Ausgangsrechnungen, Mahnungen oder branchenfremde Dokumente (AGB usw.). Kann bei vielen Belegen einige Zeit dauern.</p>
        ${ausgabenMitBeleg.length === 0 ? '<p class="text-mute">Keine Ausgaben mit Beleg vorhanden.</p>' : `<button type="button" class="btn btn-sm" id="btn-belegtyp-vollpruefung">🤖 Jetzt prüfen (${ausgabenMitBeleg.length} Beleg(e))</button>`}
        <div id="belegtyp-ergebnis"></div>
        <div class="modal-actions">
          <span class="spacer"></span>
          <button type="button" class="btn" id="btn-cancel">Schließen</button>
          ${dupGroups.length > 0 ? '<button type="button" class="btn btn-danger" id="btn-ausg-dup-delete">Ausgewählte Ausgaben-Duplikate löschen</button>' : ''}
        </div>
      `,
    });
    body.querySelector('#btn-cancel').addEventListener('click', close);
    body.querySelectorAll('.mahnung-verwaist-loeschen').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirmDelete('Diese verwaiste Mahnung wirklich löschen?')) return;
        await remove('mahnungen', btn.dataset.id);
        mahnungen = mahnungen.filter((m) => m.id !== btn.dataset.id);
        toast('Mahnung gelöscht');
        close();
        openAusgabenPruefung();
      });
    });
    body.querySelector('#btn-belegtyp-vollpruefung')?.addEventListener('click', async (e) => {
      const btn = e.target;
      btn.disabled = true;
      const gefunden = [];
      let fehler = 0;
      for (let i = 0; i < ausgabenMitBeleg.length; i++) {
        const a = ausgabenMitBeleg[i];
        btn.textContent = `Prüfe ${i + 1}/${ausgabenMitBeleg.length} ...`;
        try {
          const result = a.beleg?.url
            ? await analyzeBeleg({ belegUrl: a.beleg.url, kategorien: KATEGORIEN })
            : await (async () => {
                const blob = await holBelegBlob(a);
                return istXmlBlob(blob, a.beleg)
                  ? analyzeBeleg({ xmlText: await blob.text(), kategorien: KATEGORIEN })
                  : analyzeBeleg({ imageDataUrl: await blobToDataUrl(blob), kategorien: KATEGORIEN });
              })();
          if (result.dokumenttyp && result.dokumenttyp !== 'eingangsrechnung') {
            gefunden.push({ a, dokumenttyp: result.dokumenttyp });
          }
        } catch {
          fehler++;
        }
      }
      btn.disabled = false;
      btn.textContent = `🤖 Jetzt prüfen (${ausgabenMitBeleg.length} Beleg(e))`;
      const ergebnisHost = body.querySelector('#belegtyp-ergebnis');
      if (gefunden.length === 0) {
        ergebnisHost.innerHTML = `<p class="text-mute">Keine falsch einsortierten Belege gefunden.${fehler ? ` (${fehler} Beleg(e) konnten nicht geprüft werden.)` : ''}</p>`;
        return;
      }
      ergebnisHost.innerHTML = `
        <p class="hint">${gefunden.length} vermutlich falsch einsortierte Ausgabe(n) gefunden${fehler ? ` (${fehler} Beleg(e) konnten nicht geprüft werden)` : ''} - Häkchen prüfen und löschen:</p>
        <ul class="cal-event-list">
          ${gefunden.map(({ a, dokumenttyp }, i) => `<li><span><input type="checkbox" class="belegtyp-del" data-i="${i}" checked> ${formatDate(a.datum)} · ${escapeHtml(a.lieferant || a.beschreibung || '(ohne Angaben)')}</span><span class="text-mute">${DOKUMENTTYP_LABEL[dokumenttyp] || dokumenttyp} ${a.beleg ? `<button type="button" class="btn btn-sm ausg-beleg-ansehen-vp" data-i="${i}" title="Beleg ansehen">📎</button>` : ''}</span></li>`).join('')}
        </ul>
        <button type="button" class="btn btn-sm btn-danger" id="btn-belegtyp-loeschen">Ausgewählte löschen</button>
      `;
      ergebnisHost.querySelectorAll('.ausg-beleg-ansehen-vp').forEach((b) => {
        b.addEventListener('click', () => openBelegAnsicht(gefunden[Number(b.dataset.i)].a.beleg));
      });
      ergebnisHost.querySelector('#btn-belegtyp-loeschen').addEventListener('click', async () => {
        const ausgewaehlt = Array.from(ergebnisHost.querySelectorAll('.belegtyp-del:checked')).map((c) => gefunden[Number(c.dataset.i)].a);
        if (ausgewaehlt.length === 0) { toast('Nichts ausgewählt', 'info'); return; }
        if (!confirmDelete(`${ausgewaehlt.length} Ausgabe(n) in den Papierkorb verschieben?`)) return;
        for (const a of ausgewaehlt) {
          await remove('ausgaben', a.id);
          try { await journal.entferneBuchungFuerAusgabe(a.id); } catch { /* Verbuchung ist ein Komfort-Feature */ }
        }
        toast(`${ausgewaehlt.length} Ausgabe(n) in den Papierkorb verschoben`, 'success');
        close();
        render(container);
      });
    });
    body.querySelector('#btn-fix-kategorie')?.addEventListener('click', async () => {
      for (const { a, vorschlag } of kategorieVerbesserbar) {
        const updated = { ...a, kategorie: vorschlag };
        await put('ausgaben', updated);
        Object.assign(a, updated);
      }
      toast(`${kategorieVerbesserbar.length} Ausgabe(n) neu kategorisiert`, 'success');
      close();
      render(container);
    });
    body.querySelector('#btn-fix-buchung')?.addEventListener('click', async (e) => {
      e.target.disabled = true;
      e.target.textContent = 'Verbuche ...';
      let fehler = 0;
      for (const a of fehltBuchung) {
        try { await journal.syncBuchungFuerAusgabe(a, settings); } catch { fehler++; }
      }
      toast(fehler === 0
        ? `${fehltBuchung.length} Ausgabe(n) nachträglich verbucht`
        : `${fehltBuchung.length - fehler} Ausgabe(n) verbucht, ${fehler} fehlgeschlagen`, fehler === 0 ? 'success' : 'danger');
      close();
      render(container);
    });
    body.querySelector('#btn-beleg-nachscannen')?.addEventListener('click', async (e) => {
      const btn = e.target;
      btn.disabled = true;
      let erfolgreich = 0;
      let fehler = 0;
      const gesamt = unvollstaendigOffen.length;
      for (let i = 0; i < gesamt; i++) {
        const a = unvollstaendigOffen[i];
        btn.textContent = `Prüfe ${i + 1}/${gesamt} ...`;
        try {
          // Bei einer Firebase-Storage-URL den Beleg NICHT selbst per fetch()
          // laden (Firebase Storage blockt Cross-Origin-fetch() aus dem
          // Browser per CORS) - stattdessen die URL an den Worker geben,
          // der lädt sie server-seitig ohne diese Einschränkung. Nur für
          // lokal als Blob gespeicherte Belege (kein Firebase-Projekt
          // konfiguriert) wird hier direkt gelesen.
          const result = a.beleg?.url
            ? await analyzeBeleg({ belegUrl: a.beleg.url, kategorien: KATEGORIEN })
            : await (async () => {
                const blob = await holBelegBlob(a);
                return istXmlBlob(blob, a.beleg)
                  ? analyzeBeleg({ xmlText: await blob.text(), kategorien: KATEGORIEN })
                  : analyzeBeleg({ imageDataUrl: await blobToDataUrl(blob), kategorien: KATEGORIEN });
              })();
          let updated;
          if (result.dokumenttyp && result.dokumenttyp !== 'eingangsrechnung') {
            // Kein eigener Einkauf - Betrag NICHT aus dem Dokument übernehmen
            // (der stünde sonst für die falsche Sache), stattdessen klar als
            // "vermutlich falsch einsortiert" markieren statt es wie eine
            // normal gelöste Ausgabe aussehen zu lassen.
            updated = {
              ...a,
              beschreibung: `⚠️ Vermutlich falsch einsortiert (${DOKUMENTTYP_LABEL[result.dokumenttyp] || result.dokumenttyp}): ${a.beschreibung || ''}`.trim(),
              kiAnalyseUnsicher: true,
              kiAnalyseGrund: `KI erkennt dies als ${DOKUMENTTYP_LABEL[result.dokumenttyp] || result.dokumenttyp} statt als Eingangsrechnung - bitte prüfen, ob dieser Ausgaben-Eintrag korrekt ist (ggf. löschen).`,
            };
            await put('ausgaben', updated);
            Object.assign(a, updated);
            erfolgreich++;
          } else {
            const kategorie = KATEGORIEN.includes(result.kategorie) ? result.kategorie : a.kategorie;
            const steuersatz = [0, 7, 19].includes(Number(result.steuersatz)) ? Number(result.steuersatz) : (a.steuersatz || 19);
            const datum = /^\d{4}-\d{2}-\d{2}$/.test(result.datum || '') ? result.datum : a.datum;
            const unsicher = !result.lesbar || !result.kategorieSicher;
            updated = {
              ...a, datum, kategorie, steuersatz,
              beschreibung: `${unsicher ? '⚠️ Bitte prüfen: ' : ''}${result.beschreibung || a.beschreibung || ''}`.trim(),
              lieferant: result.haendler || a.lieferant,
              betragNetto: Number(result.betragNetto) || 0,
              betragBrutto: calcBrutto(Number(result.betragNetto) || 0, steuersatz),
              kiAnalyseUnsicher: unsicher,
              kiAnalyseGrund: unsicher ? (!result.lesbar ? 'Beleg nicht klar lesbar' : 'Kategorie/Händler unsicher erkannt') : '',
            };
            await put('ausgaben', updated);
            try { await journal.syncBuchungFuerAusgabe(updated, settings); } catch { /* Verbuchung ist ein Komfort-Feature, darf die Prüfung nicht blockieren */ }
            Object.assign(a, updated);
            erfolgreich++;
          }
        } catch {
          fehler++;
        }
      }
      toast(`${erfolgreich} Beleg(e) automatisch eingelesen${fehler ? `, ${fehler} fehlgeschlagen (weiterhin manuell prüfbar)` : ''}`, fehler ? 'info' : 'success');
      close();
      render(container);
    });
    body.querySelectorAll('.ausg-unvollst-row').forEach((row) => {
      row.addEventListener('click', () => {
        close();
        openForm(unvollstaendig.find((a) => a.id === row.dataset.id) || ohneZuordnung.find((a) => a.id === row.dataset.id) || nichtBelegbar.find((a) => a.id === row.dataset.id) || mahnungenErhalten.find((a) => a.id === row.dataset.id));
      });
    });
    body.querySelectorAll('.ausg-beleg-ansehen').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const a = dupGroups.flat().find((x) => x.id === btn.dataset.id)
          || unvollstaendig.find((x) => x.id === btn.dataset.id)
          || ohneZuordnung.find((x) => x.id === btn.dataset.id);
        if (a) openBelegAnsicht(a.beleg);
      });
    });
    body.querySelector('#btn-ausg-dup-delete')?.addEventListener('click', async () => {
      const zuLoeschen = [];
      body.querySelectorAll('.ausg-dup-del:checked').forEach((chk) => {
        const g = dupGroups[Number(chk.dataset.gi)];
        const a = g[Number(chk.dataset.ai)];
        if (a) zuLoeschen.push(a);
      });
      if (zuLoeschen.length === 0) { toast('Keine Duplikate ausgewählt', 'info'); return; }
      if (!confirmDelete(`${zuLoeschen.length} Ausgabe(n) in den Papierkorb verschieben?`)) return;
      for (const a of zuLoeschen) {
        await remove('ausgaben', a.id);
        try { await journal.entferneBuchungFuerAusgabe(a.id); } catch { /* Verbuchung ist ein Komfort-Feature */ }
      }
      toast(`${zuLoeschen.length} Ausgabe(n) in den Papierkorb verschoben`, 'success');
      close();
      render(container);
    });
  }

  const belegScanInput = container.querySelector('#beleg-scan-input');
  container.querySelector('#btn-beleg-scan').addEventListener('click', () => belegScanInput.click());
  belegScanInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    belegScanInput.value = '';
    if (!file) return;
    const scanBtn = container.querySelector('#btn-beleg-scan');
    scanBtn.disabled = true;
    scanBtn.textContent = 'Beleg wird analysiert ...';
    try {
      const belegBlob = await compressImage(file, { maxWidth: 1400 });
      const imageDataUrl = await blobToDataUrl(await compressImage(file, { maxWidth: 1000, quality: 0.7 }));
      let prefill = { beleg: belegBlob };
      try {
        const result = await analyzeBeleg({ imageDataUrl, kategorien: KATEGORIEN });
        const kategorie = KATEGORIEN.includes(result.kategorie) ? result.kategorie : 'Sonstiges';
        const unsicher = !result.lesbar || !result.kategorieSicher;
        const datum = /^\d{4}-\d{2}-\d{2}$/.test(result.datum || '') ? result.datum : todayISO();
        const steuersatz = [0, 7, 19].includes(Number(result.steuersatz)) ? Number(result.steuersatz) : 19;
        prefill = {
          ...prefill,
          datum,
          kategorie,
          beschreibung: `${unsicher ? '⚠️ Bitte prüfen: ' : ''}${result.beschreibung || ''}`.trim(),
          lieferant: result.haendler || '',
          betragNetto: Number(result.betragNetto) || 0,
          steuersatz,
          betragBrutto: calcBrutto(Number(result.betragNetto) || 0, steuersatz),
        };
        toast(unsicher ? 'Beleg gescannt – bitte Angaben prüfen' : 'Beleg erkannt', unsicher ? 'info' : 'success');
      } catch (err) {
        toast(`KI-Erkennung fehlgeschlagen (${err.message}) – bitte manuell ausfüllen`, 'danger');
      }
      openForm(null, { prefill });
    } catch (err) {
      toast(err.message, 'danger');
    }
    scanBtn.disabled = false;
    scanBtn.textContent = '📷 Beleg scannen';
  });

  function calcBrutto(netto, steuersatz) {
    return Math.round(Number(netto) * (1 + Number(steuersatz) / 100) * 100) / 100;
  }
  function calcNetto(brutto, steuersatz) {
    return Math.round((Number(brutto) / (1 + Number(steuersatz) / 100)) * 100) / 100;
  }

  function openForm(a, { prefill } = {}) {
    const isEdit = !!a;
    const data = a || {
      id: uid(), datum: todayISO(), kategorie: KATEGORIEN[0], beschreibung: '', lieferant: '', lieferantId: '', rechnungsnummer: '',
      betragNetto: 0, steuersatz: settings.standardSteuersatz, betragBrutto: 0, bezahltMit: 'überweisung', beleg: null,
      projektId: '', kundeId: '', kalkKategorie: '',
      bezahlstatus: '', faelligAm: '', bezahltAm: '', istInvestition: false, mahnungErhaltenAm: '', lieferscheinErhaltenAm: '',
      ...prefill,
    };
    const istOffeneKreditorenRechnung = isEdit && data.bezahlstatus === 'offen';
    const { body, close } = openModal({
      title: isEdit ? 'Ausgabe bearbeiten' : 'Neue Ausgabe',
      bodyHtml: `
        <form id="ausgabe-form">
          ${data.mahnungErhaltenAm ? `
            <div class="card card-hinweis" style="margin-bottom:10px">
              <div class="flex-row" style="justify-content:space-between;align-items:center">
                <p class="mb-0">⚠️ Mahnung vom Lieferanten erhalten am ${formatDate(data.mahnungErhaltenAm)} – bitte zeitnah zahlen.</p>
                <button type="button" class="btn btn-sm" id="btn-mahnung-geklaert">Als geklärt markieren</button>
              </div>
            </div>
          ` : ''}
          <div class="form-grid">
            <div class="field"><label>Datum</label><input type="date" name="datum" value="${data.datum}"></div>
            <div class="field"><label>Kategorie</label>
              <select name="kategorie" id="ausgabe-kategorie">${KATEGORIEN.map((k) => `<option value="${k}" ${k === data.kategorie ? 'selected' : ''}>${k}</option>`).join('')}</select>
            </div>
            <div class="field col-span-2"><label>Beschreibung</label><input name="beschreibung" id="ausgabe-beschreibung" value="${escapeHtml(data.beschreibung || '')}"></div>
            <div class="field"><label>Lieferant</label><input name="lieferant" id="ausgabe-lieferant" value="${escapeHtml(data.lieferant || '')}"></div>
            <div class="field"><label>Rechnungsnummer (optional)</label><input name="rechnungsnummer" value="${escapeHtml(data.rechnungsnummer || '')}"></div>
            <div class="field"><label>Bezahlt mit</label>
              <select name="bezahltMit">
                <option value="überweisung" ${data.bezahltMit === 'überweisung' ? 'selected' : ''}>Überweisung</option>
                <option value="karte" ${data.bezahltMit === 'karte' ? 'selected' : ''}>Karte</option>
                <option value="bar" ${data.bezahltMit === 'bar' ? 'selected' : ''}>Bar</option>
                <option value="lastschrift" ${data.bezahltMit === 'lastschrift' ? 'selected' : ''}>Lastschrift</option>
              </select>
            </div>
            <div class="field">
              <label>Betrag (€)</label>
              <input type="number" step="0.01" min="0" name="betrag" id="ausgabe-betrag" value="${data.betragNetto}">
              <div class="toggle-group" id="ausgabe-betrag-typ" style="margin-top:6px">
                <button type="button" data-val="netto" class="active">Netto</button>
                <button type="button" data-val="brutto">Brutto (inkl. MwSt.)</button>
              </div>
              <input type="hidden" name="betragTyp" id="ausgabe-betrag-typ-val" value="netto">
              <span class="hint mb-0" id="ausgabe-betrag-hint"></span>
            </div>
            <div class="field"><label>USt.-Satz (%)</label>
              <select name="steuersatz" id="ausgabe-steuersatz">
                ${USTSAETZE.map((s) => `<option value="${s.wert}" ${Number(data.steuersatz) === s.wert ? 'selected' : ''}>${escapeHtml(s.titel)}</option>`).join('')}
              </select>
            </div>
            <div class="field"><label>Kunde</label><div id="f-kunde-host"></div></div>
            <div class="field"><label>Projekt / Auftrag (für Nachkalkulation)</label><div id="f-projekt-host"></div></div>
            <div class="field"><label>Kalkulations-Kategorie</label>
              <select name="kalkKategorie" id="ausgabe-kalkkategorie" ${data.projektId ? '' : 'disabled'}>
                <option value="">–</option>
                ${KALK_KATEGORIEN_AUSGABEN.map((k) => `<option value="${k.id}" ${k.id === data.kalkKategorie ? 'selected' : ''}>${escapeHtml(k.titel)}</option>`).join('')}
              </select>
            </div>
            <div class="field col-span-2"><label>Beleg (Foto oder PDF)</label>
              <input type="file" accept="image/*,application/pdf" id="beleg-input">
              <div id="beleg-preview">${data.beleg ? '<a href="#" class="btn btn-sm" id="beleg-view-link">📎 Beleg ansehen</a>' : ''}</div>
            </div>
            ${istOffeneKreditorenRechnung ? `
              <div class="card col-span-2 card-hinweis">
                <p class="mb-0">⚠️ Diese Ausgabe ist als offene Lieferantenrechnung erfasst${data.faelligAm ? ` - fällig am ${escapeHtml(data.faelligAm)}` : ''}. Sie wird erst als Betriebsausgabe verbucht, wenn sie als bezahlt markiert wird.</p>
              </div>
              <div class="field"><label>Bezahlt am</label><input type="date" id="ausgabe-bezahlt-am" value="${todayISO()}"></div>
              <div class="field"><button type="button" class="btn btn-primary" id="btn-jetzt-bezahlt" style="margin-top:22px">Jetzt als bezahlt markieren</button></div>
            ` : `
              <div class="field col-span-2">
                <label><input type="checkbox" name="nochNichtBezahlt" id="ausgabe-offen-checkbox" ${data.bezahlstatus === 'offen' ? 'checked' : ''}> Diese Ausgabe ist noch nicht bezahlt (Lieferantenrechnung)</label>
              </div>
              <div class="col-span-2" id="ausgabe-faellig-section" ${data.bezahlstatus === 'offen' ? '' : 'hidden'}>
                <div class="field"><label>Fällig am</label><input type="date" name="faelligAm" value="${data.faelligAm || ''}"></div>
              </div>
              <div class="field col-span-2">
                <label><input type="checkbox" id="ausgabe-investition-checkbox" ${data.istInvestition ? 'checked' : ''}> Diese Ausgabe ist eine Anschaffung für das Anlagevermögen (Abschreibung über mehrere Jahre statt Sofortaufwand)</label>
              </div>
            `}
          </div>
          <div class="modal-actions">
            ${isEdit ? '<button type="button" class="btn btn-danger" id="btn-delete">Löschen</button>' : ''}
            <span class="spacer"></span>
            <button type="button" class="btn" id="btn-cancel">Abbrechen</button>
            ${istOffeneKreditorenRechnung ? '' : '<button type="submit" class="btn btn-primary">Speichern</button>'}
          </div>
        </form>
      `,
    });

    const { kundePicker, projektPicker } = mountKundeProjektPicker({
      kundeHost: body.querySelector('#f-kunde-host'), projektHost: body.querySelector('#f-projekt-host'),
      kunden, projekte, kundenById,
      kundeSelectedId: data.kundeId, projektSelectedId: data.projektId,
      kundePlaceholder: '– keinem Kunden zugeordnet –', projektPlaceholder: '– keinem Projekt zugeordnet –',
      onProjektChange: (projektId) => { body.querySelector('#ausgabe-kalkkategorie').disabled = !projektId; },
    });

    if (!istOffeneKreditorenRechnung) {
      body.querySelector('#ausgabe-offen-checkbox').addEventListener('change', (e) => {
        body.querySelector('#ausgabe-faellig-section').hidden = !e.target.checked;
      });
    } else {
      body.querySelector('#btn-jetzt-bezahlt').addEventListener('click', async () => {
        const bezahltAm = body.querySelector('#ausgabe-bezahlt-am').value || todayISO();
        const updated = { ...data, bezahlstatus: 'bezahlt', bezahltAm };
        await put('ausgaben', updated);
        try { await journal.syncBuchungFuerAusgabe(updated, settings); } catch { /* Verbuchung ist ein Komfort-Feature, darf das Speichern nicht blockieren */ }
        toast('Ausgabe als bezahlt markiert', 'success');
        close();
        render(container);
      });
    }

    // Betrag netto oder brutto (inkl. MwSt.) eingeben - viele Belege/Kassenzettel
    // zeigen nur den Bruttobetrag prominent an, der Nutzer müsste sonst immer
    // erst selbst den Nettobetrag zurückrechnen. Die Umschaltung ändert nur,
    // wie die eingegebene Zahl interpretiert wird - gespeichert wird wie
    // bisher immer betragNetto + betragBrutto (siehe Submit-Handler unten).
    const betragInput = body.querySelector('#ausgabe-betrag');
    const betragTypGroup = body.querySelector('#ausgabe-betrag-typ');
    const betragTypVal = body.querySelector('#ausgabe-betrag-typ-val');
    const betragHint = body.querySelector('#ausgabe-betrag-hint');
    const steuersatzSelect = body.querySelector('#ausgabe-steuersatz');
    function updateBetragHint() {
      const betrag = Number(betragInput.value) || 0;
      const steuersatz = Number(steuersatzSelect.value) || 0;
      if (betrag <= 0) { betragHint.textContent = ''; return; }
      if (betragTypVal.value === 'brutto') {
        const netto = calcNetto(betrag, steuersatz);
        betragHint.textContent = `Netto: ${formatCurrency(netto)} · USt.: ${formatCurrency(betrag - netto)}`;
      } else {
        const brutto = calcBrutto(betrag, steuersatz);
        betragHint.textContent = `Brutto: ${formatCurrency(brutto)} · USt.: ${formatCurrency(brutto - betrag)}`;
      }
    }
    betragTypGroup.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        betragTypGroup.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        betragTypVal.value = btn.dataset.val;
        updateBetragHint();
      });
    });
    betragInput.addEventListener('input', updateBetragHint);
    steuersatzSelect.addEventListener('change', updateBetragHint);
    updateBetragHint();

    // Kategorie automatisch aus Lieferant/Beschreibung vorschlagen (gleiche
    // Erkennung wie beim Belege-Import) - nur solange der Nutzer die
    // Kategorie noch nicht selbst per Hand geändert hat, damit ein bewusst
    // gewählter Wert nicht überschrieben wird.
    const kategorieSelect = body.querySelector('#ausgabe-kategorie');
    let kategorieManuellGewaehlt = isEdit;
    kategorieSelect.addEventListener('change', () => { kategorieManuellGewaehlt = true; });
    const kategorieAutoErkennen = () => {
      if (kategorieManuellGewaehlt) return;
      const text = `${body.querySelector('#ausgabe-lieferant').value} ${body.querySelector('#ausgabe-beschreibung').value}`.trim();
      if (!text) return;
      const erkannt = guessAusgabenKategorie(text);
      if (erkannt !== 'Sonstiges' && KATEGORIEN.includes(erkannt)) kategorieSelect.value = erkannt;
    };
    body.querySelector('#ausgabe-lieferant').addEventListener('input', kategorieAutoErkennen);
    body.querySelector('#ausgabe-beschreibung').addEventListener('input', kategorieAutoErkennen);

    // newBelegBlob ist nur gesetzt, wenn der Nutzer gerade eine neue Datei
    // ausgewählt hat (entweder über den Datei-Input oder - noch nicht
    // gespeichert - über den "Beleg scannen"-Vorschlag). Ein bereits
    // gespeicherter Beleg im Firebase-Modus liegt als {url,path,...} vor,
    // kein Blob - der wird beim Speichern unverändert übernommen.
    let newBelegBlob = data.beleg instanceof Blob ? data.beleg : null;
    const belegViewLink = body.querySelector('#beleg-view-link');
    if (belegViewLink) {
      belegViewLink.addEventListener('click', (e) => {
        e.preventDefault();
        openBelegAnsicht(data.beleg);
      });
    }
    body.querySelector('#beleg-input').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        newBelegBlob = file.type === 'application/pdf' ? file : await compressImage(file, { maxWidth: 1400 });
        body.querySelector('#beleg-preview').innerHTML = '<span class="badge badge-success">Beleg hinzugefügt (wird beim Speichern übernommen)</span>';
      } catch (err) {
        toast(err.message, 'danger');
      }
    });

    body.querySelector('#btn-cancel').addEventListener('click', close);
    body.querySelector('#btn-mahnung-geklaert')?.addEventListener('click', async () => {
      const aktualisiert = { ...data, mahnungErhaltenAm: '' };
      await put('ausgaben', aktualisiert);
      Object.assign(data, aktualisiert);
      toast('Mahnung als geklärt markiert', 'success');
      close();
      openForm(data);
    });
    if (isEdit) {
      body.querySelector('#btn-delete').addEventListener('click', async () => {
        if (!confirmDelete('Ausgabe in den Papierkorb verschieben?')) return;
        await remove('ausgaben', data.id);
        try { await journal.entferneBuchungFuerAusgabe(data.id); } catch { /* Verbuchung ist ein Komfort-Feature */ }
        toast('Ausgabe in den Papierkorb verschoben');
        close();
        render(container);
      });
    }
    body.querySelector('#ausgabe-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = { ...data };
      updated.datum = fd.get('datum') || data.datum;
      updated.kategorie = fd.get('kategorie') || KATEGORIEN[0];
      updated.beschreibung = (fd.get('beschreibung') || '').toString().trim();
      updated.lieferant = (fd.get('lieferant') || '').toString().trim();
      if (updated.lieferant !== data.lieferant) {
        // Lieferant automatisch erstellen/verknüpfen, nur wenn sich der Name
        // tatsächlich geändert hat - sonst bei jedem Speichern unnötig neu
        // nachschlagen bzw. eine bewusst manuell gelöste Verknüpfung nicht
        // versehentlich überschreiben.
        const lieferant = updated.lieferant ? await ermittleOderErstelleLieferant(updated.lieferant, lieferanten) : null;
        updated.lieferantId = lieferant?.id || '';
      }
      updated.rechnungsnummer = (fd.get('rechnungsnummer') || '').toString().trim();
      updated.bezahltMit = fd.get('bezahltMit') || 'überweisung';
      const betragEingegeben = Number(fd.get('betrag')) || 0;
      updated.steuersatz = Number(fd.get('steuersatz')) || 0;
      if (fd.get('betragTyp') === 'brutto') {
        updated.betragBrutto = betragEingegeben;
        updated.betragNetto = calcNetto(betragEingegeben, updated.steuersatz);
      } else {
        updated.betragNetto = betragEingegeben;
        updated.betragBrutto = calcBrutto(betragEingegeben, updated.steuersatz);
      }
      if (newBelegBlob) {
        updated.beleg = FIREBASE_ENABLED ? await uploadBlobToStorage(`ausgaben/${data.id}`, newBelegBlob) : newBelegBlob;
      } else {
        updated.beleg = data.beleg || null;
      }
      updated.projektId = fd.get('projektId') || '';
      updated.kundeId = fd.get('kundeId') || '';
      updated.kalkKategorie = updated.projektId ? (fd.get('kalkKategorie') || '') : '';
      const nochNichtBezahlt = body.querySelector('#ausgabe-offen-checkbox')?.checked || false;
      updated.bezahlstatus = nochNichtBezahlt ? 'offen' : '';
      updated.faelligAm = nochNichtBezahlt ? (fd.get('faelligAm') || '') : '';
      updated.bezahltAm = nochNichtBezahlt ? '' : updated.bezahltAm || '';
      updated.istInvestition = body.querySelector('#ausgabe-investition-checkbox')?.checked || false;
      await put('ausgaben', updated);
      try { await journal.syncBuchungFuerAusgabe(updated, settings); } catch { /* Verbuchung ist ein Komfort-Feature, darf das Speichern nicht blockieren */ }

      // Automatische Beleg-Übertragung nach lexoffice (Werkora -> lexoffice,
      // siehe lexoffice.js createExpenseVoucher) - nur beim ERSTEN Mal
      // (lexofficeVoucherId noch nicht gesetzt), damit ein Beleg nicht bei
      // jedem erneuten Speichern doppelt als Voucher angelegt wird. Komfort-
      // Feature wie die Verbuchung oben - ein Fehler hier (z.B. lexoffice
      // nicht eingerichtet, Datei zu groß) darf das Speichern der Ausgabe
      // selbst nicht verhindern.
      if (updated.beleg?.url && !updated.lexofficeVoucherId) {
        try {
          if (await lexoffice.isConfigured()) {
            const belegBlob = newBelegBlob || await (await fetch(updated.beleg.url)).blob();
            if (belegBlob && belegBlob.size > 0 && belegBlob.size <= 5 * 1024 * 1024) {
              const voucherId = await lexoffice.createExpenseVoucher({
                blob: belegBlob,
                mime: updated.beleg.mime || belegBlob.type || 'application/octet-stream',
                totalGrossAmount: updated.betragBrutto,
                totalTaxAmount: Math.round((updated.betragBrutto - updated.betragNetto) * 100) / 100,
                taxRatePercent: updated.steuersatz,
                voucherDate: updated.datum,
                remark: updated.beschreibung || updated.lieferant || '',
              });
              if (voucherId) {
                const mitVoucher = { ...updated, lexofficeVoucherId: voucherId };
                await put('ausgaben', mitVoucher);
                Object.assign(updated, mitVoucher);
              }
            }
          }
        } catch { /* lexoffice-Übertragung ist ein Komfort-Feature, darf das Speichern nicht blockieren */ }
      }

      if (updated.istInvestition && !isEdit) {
        // Als Anlagevermögen markiert: keine eigene Aufwandsbuchung (siehe
        // Guard in journal.js erzeugeBuchungenFuerAusgabe) - stattdessen
        // Übergabe an ein vorausgefülltes Neue-Anlage-Formular in der
        // Buchhaltung, wo Nutzungsdauer/GWG ergänzt werden.
        try {
          sessionStorage.setItem('nv-anlage-prefill', JSON.stringify({
            bezeichnung: updated.beschreibung || updated.lieferant || '',
            lieferant: updated.lieferant || '',
            anschaffungsdatum: updated.datum,
            anschaffungswertNetto: updated.betragNetto,
            steuersatz: updated.steuersatz,
            bezahltMit: updated.bezahltMit === 'bar' ? 'bar' : 'überweisung',
            ausgabeId: updated.id,
          }));
        } catch { /* sessionStorage evtl. nicht verfügbar */ }
        toast('Ausgabe erfasst - bitte im Anlagenverzeichnis mit Nutzungsdauer ergänzen', 'success');
        close();
        window.location.hash = '#/buchhaltung';
        return;
      }
      toast(isEdit ? 'Ausgabe aktualisiert' : 'Ausgabe erfasst', 'success');
      close();
      render(container);
    });
  }

  applyFilter();
}
