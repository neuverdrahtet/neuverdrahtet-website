import { getAll, put, remove, clearStore, getSettings, setSettings, resolveMarkeSettings, BEREICHE } from '../db.js';
import { uid, escapeHtml, el, formatDate, formatCurrency, todayISO, addDays, toast, excelFileToCsvText, readTextAutoEncoding, toCsv, downloadTextFile, nextDailyNummer, navigationUrl, farbeAusText, offenerRestbetrag, offenerGutschriftBetrag, textColorForBg } from '../utils.js';

const KUNDEN_FARBEN = ['#6b7280', '#2b7fd6', '#1f8a4c', '#f0a020', '#8e44ad', '#c0392b', '#14b8a6', '#e91e8c'];
import { openModal, confirmDelete, attachAddressSearch } from '../ui.js';
import * as google from '../google.js';
import { openWhatsApp } from '../whatsapp.js';
import { openReplyOrNewEmailComposer } from '../emailsend.js';
import { renderDokumenteSection, KUNDE_DOKUMENT_KATEGORIEN } from '../dokumente.js';
import { createBulkSelect } from '../bulkselect.js';
import { FIREBASE_ENABLED, inviteCustomer, revokeInvite, revokeUserAccess, getCustomerAuthStatus } from '../employeeAuth.js';
import { openStichpunkteSprachModal } from '../voicenote.js';
import { generateEntityFromStichpunkte } from '../ai.js';
import { erzeugeDatenauskunft, berechneLoeschung } from '../dsgvo.js';

const KUNDEN_FELDER = ['firma', 'ansprechpartner', 'strasse', 'plz', 'ort', 'telefon', 'email', 'notizen'];
const KUNDEN_HEADER = ['Firma/Name', 'Ansprechpartner', 'Straße', 'PLZ', 'Ort', 'Telefon', 'E-Mail', 'Notizen'];

// Kategorien für wiederkehrende Prüfungen auf Kundenanlagen (E-Check, DGUV V3,
// ...) - bewusst unabhängig von den internen Geräte-Prüfungen (geraete.js),
// da dort nur eigene Werkzeuge/Maschinen erfasst werden, nicht die beim
// Kunden verbauten Anlagen.
const ANLAGEN_KATEGORIEN = [
  { id: 'echeck', titel: 'E-Check' },
  { id: 'dguv-v3', titel: 'Wiederkehrende Prüfung (DGUV V3)' },
  { id: 'uvv', titel: 'UVV-Prüfung' },
  { id: 'blitzschutz', titel: 'Blitzschutzprüfung' },
  { id: 'wartungsvertrag', titel: 'Wartungsvertrag' },
  { id: 'sonstiges', titel: 'Sonstiges' },
];

function anlagenKategorieTitel(id) {
  return ANLAGEN_KATEGORIEN.find((k) => k.id === id)?.titel || id;
}

const ANGEBOT_STATUS_LABEL = { entwurf: 'Entwurf', versendet: 'Versendet', angenommen: 'Angenommen', abgelehnt: 'Abgelehnt' };
const ANGEBOT_STATUS_BADGE = { entwurf: 'badge', versendet: 'badge-accent', angenommen: 'badge-success', abgelehnt: 'badge-danger' };
const RECHNUNG_STATUS_LABEL = { offen: 'Offen', teilbezahlt: 'Teilbezahlt', bezahlt: 'Bezahlt', storniert: 'Storniert' };
const RECHNUNG_STATUS_BADGE = { offen: 'badge-warn', teilbezahlt: 'badge-accent', bezahlt: 'badge-success', storniert: 'badge-danger' };

// Mountet die Liste der wiederkehrenden Prüfungen (Anlagen) eines Kunden -
// z.B. E-Check/DGUV-V3-Termine für beim Kunden verbaute Anlagen, damit man
// proaktiv Wartungsverträge bedienen kann statt nur auf Anfrage zu reagieren.
async function mountAnlagenSection(host, kundeId) {
  let anlagen = (await getAll('anlagen')).filter((a) => a.kundeId === kundeId);
  anlagen.sort((a, b) => (a.naechstePruefung || '').localeCompare(b.naechstePruefung || ''));

  function faelligkeitBadge(naechstePruefung) {
    if (!naechstePruefung) return '';
    const heute = todayISO();
    if (naechstePruefung < heute) return `<span class="badge badge-danger">überfällig seit ${formatDate(naechstePruefung)}</span>`;
    if (naechstePruefung <= addDays(heute, 30)) return `<span class="badge badge-warn">fällig ${formatDate(naechstePruefung)}</span>`;
    return `<span class="badge">fällig ${formatDate(naechstePruefung)}</span>`;
  }

  function openAnlageForm(anlage) {
    const isEdit = !!anlage;
    const data = anlage || { id: uid(), kundeId, bezeichnung: '', kategorie: 'echeck', standort: '', intervallMonate: 12, letztePruefung: '', naechstePruefung: '', notizen: '' };
    const { body, close } = openModal({
      title: isEdit ? 'Anlage bearbeiten' : 'Neue Anlage/Wartungsobjekt',
      bodyHtml: `
        <form id="anlage-form">
          <div class="form-grid">
            <div class="field col-span-2"><label>Bezeichnung *</label><input name="bezeichnung" required value="${escapeHtml(data.bezeichnung)}" placeholder="z.B. Elektroanlage Hauptgebäude"></div>
            <div class="field"><label>Kategorie</label>
              <select name="kategorie">${ANLAGEN_KATEGORIEN.map((k) => `<option value="${k.id}" ${k.id === data.kategorie ? 'selected' : ''}>${escapeHtml(k.titel)}</option>`).join('')}</select>
            </div>
            <div class="field"><label>Standort</label><input name="standort" value="${escapeHtml(data.standort || '')}"></div>
            <div class="field"><label>Prüfintervall (Monate)</label><input type="number" min="1" name="intervallMonate" value="${data.intervallMonate || 12}"></div>
            <div class="field"><label>Letzte Prüfung</label><input type="date" name="letztePruefung" value="${data.letztePruefung || ''}"></div>
            <div class="field"><label>Nächste Prüfung</label><input type="date" name="naechstePruefung" value="${data.naechstePruefung || ''}"></div>
            <div class="field col-span-2"><label>Notizen</label><textarea name="notizen">${escapeHtml(data.notizen || '')}</textarea></div>
          </div>
          <div class="modal-actions">
            ${isEdit ? '<button type="button" class="btn btn-danger" id="anlage-delete">Löschen</button>' : ''}
            <span class="spacer"></span>
            <button type="button" class="btn" id="anlage-cancel">Abbrechen</button>
            <button type="submit" class="btn btn-primary">Speichern</button>
          </div>
        </form>
      `,
    });
    body.querySelector('#anlage-cancel').addEventListener('click', close);
    // Nächste Prüfung automatisch aus letzter Prüfung + Intervall vorschlagen,
    // bleibt aber frei überschreibbar (z.B. wenn ein Prüfer einen abweichenden Termin nennt).
    const letzteInput = body.querySelector('input[name="letztePruefung"]');
    const intervallInput = body.querySelector('input[name="intervallMonate"]');
    const naechsteInput = body.querySelector('input[name="naechstePruefung"]');
    function vorschlagNaechste() {
      if (!letzteInput.value || naechsteInput.dataset.manuell === 'true') return;
      const d = new Date(letzteInput.value + 'T00:00:00');
      d.setMonth(d.getMonth() + (Number(intervallInput.value) || 12));
      naechsteInput.value = d.toISOString().slice(0, 10);
    }
    letzteInput.addEventListener('change', vorschlagNaechste);
    intervallInput.addEventListener('change', vorschlagNaechste);
    naechsteInput.addEventListener('input', () => { naechsteInput.dataset.manuell = 'true'; });
    body.querySelector('#anlage-delete')?.addEventListener('click', async () => {
      if (!confirmDelete(`Anlage "${data.bezeichnung}" wirklich löschen?`)) return;
      await remove('anlagen', data.id);
      anlagen = anlagen.filter((a) => a.id !== data.id);
      close();
      renderList();
      toast('Anlage gelöscht');
    });
    body.querySelector('#anlage-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = {
        ...data,
        bezeichnung: (fd.get('bezeichnung') || '').toString().trim(),
        kategorie: fd.get('kategorie') || 'sonstiges',
        standort: (fd.get('standort') || '').toString().trim(),
        intervallMonate: Number(fd.get('intervallMonate')) || 12,
        letztePruefung: fd.get('letztePruefung') || '',
        naechstePruefung: fd.get('naechstePruefung') || '',
        notizen: (fd.get('notizen') || '').toString().trim(),
      };
      if (!updated.bezeichnung) return;
      await put('anlagen', updated);
      const idx = anlagen.findIndex((a) => a.id === updated.id);
      if (idx === -1) anlagen.push(updated); else anlagen[idx] = updated;
      anlagen.sort((a, b) => (a.naechstePruefung || '').localeCompare(b.naechstePruefung || ''));
      toast(isEdit ? 'Anlage aktualisiert' : 'Anlage angelegt', 'success');
      close();
      renderList();
    });
  }

  function renderList() {
    host.innerHTML = `
      <div class="flex-row" style="justify-content:space-between;align-items:center;margin-bottom:6px">
        <span class="text-mute" style="font-size:12px">${anlagen.length} Anlage(n)/Wartungsobjekt(e)</span>
        <button type="button" class="btn btn-sm" id="anlage-add">+ Anlage hinzufügen</button>
      </div>
      ${anlagen.length === 0 ? '<p class="text-mute" style="font-size:12px">Noch keine wiederkehrenden Prüfungen erfasst.</p>' : `
        <ul class="cal-event-list">
          ${anlagen.map((a) => `
            <li data-id="${a.id}" style="cursor:pointer">
              <div>
                <strong>${escapeHtml(a.bezeichnung)}</strong>
                <div class="text-mute">${escapeHtml(anlagenKategorieTitel(a.kategorie))}${a.standort ? ' · ' + escapeHtml(a.standort) : ''}</div>
              </div>
              ${faelligkeitBadge(a.naechstePruefung)}
            </li>
          `).join('')}
        </ul>
      `}
    `;
    host.querySelector('#anlage-add').addEventListener('click', () => openAnlageForm());
    host.querySelectorAll('[data-id]').forEach((li) => {
      li.addEventListener('click', () => openAnlageForm(anlagen.find((a) => a.id === li.dataset.id)));
    });
  }
  renderList();
}

function parseKundenCsv(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rows = [];
  const errors = [];
  for (const line of lines) {
    const delimiter = line.includes(';') ? ';' : ',';
    const cols = line.split(delimiter).map((c) => c.trim());
    if (/^firma/i.test(cols[0] || '')) continue;
    const [firma, ansprechpartner, strasse, plz, ort, telefon, email, notizen] = cols;
    if (!firma) { errors.push(line); continue; }
    const id = uid();
    rows.push({
      id, firma, ansprechpartner: ansprechpartner || '', strasse: strasse || '',
      plz: plz || '', ort: ort || '', telefon: telefon || '', email: email || '', notizen: notizen || '',
      farbe: farbeAusText(id, KUNDEN_FARBEN),
    });
  }
  return { rows, errors };
}

function isLexofficeCsv(text) {
  const firstLine = (text.split(/\r?\n/)[0] || '');
  return /^kundennummer;/i.test(firstLine.trim());
}

/** lexoffice-Kontakte-Export (Kundennummer;Lieferantennummer;Firmenname;Anrede;Kontakt;Vorname;Nachname;...). */
function parseLexofficeCsv(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rows = [];
  const errors = [];
  for (const line of lines) {
    const cols = line.split(';').map((c) => c.trim());
    if (/^kundennummer$/i.test(cols[0] || '')) continue;
    const [
      kundennummer, , firmenname, , kontakt, vorname, nachname, , ustId,
      , strasse1, plz1, ort1, , , , , , ,
      telefon1, telefon2, email1, email2,
      ansprechpartner1, , apVorname, apNachname, apEmail, apTelefon,
    ] = cols;
    const firma = firmenname || kontakt || [vorname, nachname].filter(Boolean).join(' ').trim();
    if (!firma) { errors.push(line); continue; }
    const ansprechpartner = ansprechpartner1 || [apVorname, apNachname].filter(Boolean).join(' ').trim();
    const id = uid();
    rows.push({
      id, firma, ansprechpartner,
      strasse: strasse1 || '', plz: plz1 || '', ort: ort1 || '',
      telefon: telefon1 || telefon2 || apTelefon || '',
      email: email1 || email2 || apEmail || '',
      notizen: ustId ? `USt-IdNr.: ${ustId}` : '',
      kundennummer: kundennummer || '',
      farbe: farbeAusText(id, KUNDEN_FARBEN),
    });
  }
  return { rows, errors };
}

export async function render(container, route) {
  let [kunden, projekte, spalten, kategorien, dokumente, settings, ausgaben, marken, kundenStatusListe, termine, angebote, auftragsbestaetigungen, rechnungen, aufgaben, emails, gutschriften, mahnungen] = await Promise.all([
    getAll('kunden'), getAll('projekte'), getAll('kanbanSpalten'), getAll('kategorien'), getAll('dokumente'), getSettings(), getAll('ausgaben'), getAll('marken'), getAll('kundenStatus'),
    getAll('termine'), getAll('angebote'), getAll('auftragsbestaetigungen'), getAll('rechnungen'), getAll('aufgaben'), getAll('emails'), getAll('gutschriften'), getAll('mahnungen'),
  ]);
  kunden.sort((a, b) => (a.firma || '').localeCompare(b.firma || ''));
  spalten.sort((a, b) => a.reihenfolge - b.reihenfolge);
  kundenStatusListe.sort((a, b) => a.reihenfolge - b.reihenfolge);
  const spaltenById = Object.fromEntries(spalten.map((s) => [s.id, s]));
  const kategorienById = Object.fromEntries(kategorien.map((k) => [k.id, k]));
  const markenById = Object.fromEntries(marken.map((m) => [m.id, m]));
  let filtered = kunden;
  // Sichtbarkeit (Maßnahme auf Dannys Wunsch, November 2026): verlorene Kunden
  // (Status mit istVerlustStatus, siehe DEFAULT_KUNDEN_STATUS/leadpipeline.js)
  // standardmäßig aus der Hauptliste ausblenden statt sie mit aktiven Kunden
  // zu mischen - über die Auswahl oben aber weiterhin einsehbar.
  let sichtbarkeit = 'aktiv';
  const bulk = createBulkSelect('kunden', { label: 'Kunden' });

  function istVerlorenerKunde(k) {
    return !!kundenStatusListe.find((s) => s.id === (k.status || 'kunde'))?.istVerlustStatus;
  }

  container.innerHTML = `
    <div class="view-header">
      <h1>Kunden</h1>
      <div class="actions">
        <button class="btn" id="btn-duplikate">🧹 Duplikate zusammenführen</button>
        <button class="btn" id="btn-export">⇩ Export (CSV)</button>
        <button class="btn" id="btn-import">⇪ Importieren</button>
        <button class="btn btn-primary" id="btn-new">+ Neuer Kunde</button>
      </div>
    </div>
    <div class="search-bar">
      <input type="search" id="search" placeholder="Suche nach Firma, Kundennummer, Ansprechpartner, Ort ...">
      <select id="sichtbarkeit-filter">
        <option value="aktiv">Aktive Kunden</option>
        <option value="verloren">Verlorene Kunden</option>
        <option value="alle">Alle Kunden</option>
      </select>
    </div>
    <div id="table-host"></div>
  `;

  const tableHost = container.querySelector('#table-host');

  function applyFilter() {
    const basis = sichtbarkeit === 'alle' ? kunden
      : sichtbarkeit === 'verloren' ? kunden.filter(istVerlorenerKunde)
      : kunden.filter((k) => !istVerlorenerKunde(k));
    const q = container.querySelector('#search').value.trim().toLowerCase();
    filtered = !q ? basis : basis.filter((k) =>
      [k.firma, k.kundennummer, k.ansprechpartner, k.ort, k.email, k.telefon].filter(Boolean).join(' ').toLowerCase().includes(q)
    );
    renderTable();
  }

  function renderTable() {
    if (filtered.length === 0) {
      tableHost.innerHTML = `<div class="empty-state">Keine Kunden gefunden.</div>`;
      return;
    }
    tableHost.innerHTML = `
      ${bulk.barHtml()}
      <table class="data-table">
        <thead><tr>
          ${bulk.headerCell()}<th></th><th>Firma / Name</th><th>Kundennummer</th><th>Status</th><th>Ansprechpartner</th><th>Ort</th><th>Telefon</th><th>E-Mail</th><th></th>
        </tr></thead>
        <tbody>
          ${filtered.map((k) => {
            const statusFarbe = kundenStatusListe.find((s) => s.id === (k.status || 'kunde'))?.farbe || '#6b7280';
            return `
            <tr data-id="${k.id}">
              ${bulk.rowCell(k.id)}
              <td><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${k.farbe || '#6b7280'}"></span></td>
              <td>${escapeHtml(k.firma)}</td>
              <td>${escapeHtml(k.kundennummer || '')}</td>
              <td>
                <select class="inline-select status-select" data-id="${k.id}" title="Status ändern" style="background-color:${escapeHtml(statusFarbe)};border-color:${escapeHtml(statusFarbe)};color:${textColorForBg(statusFarbe)}">
                  ${kundenStatusListe.map((s) => `<option value="${s.id}" ${s.id === (k.status || 'kunde') ? 'selected' : ''}>${escapeHtml(s.titel)}</option>`).join('')}
                </select>
              </td>
              <td>${escapeHtml(k.ansprechpartner || '')}</td>
              <td>${escapeHtml(k.ort || '')}</td>
              <td>${escapeHtml(k.telefon || '')}</td>
              <td>${escapeHtml(k.email || '')}</td>
              <td><button type="button" class="btn btn-sm btn-ghost btn-notiz-toggle" data-id="${k.id}" title="Notiz schnell bearbeiten">📝</button></td>
            </tr>
          `;
          }).join('')}
        </tbody>
      </table>
      <div class="tt-card-list">
        ${filtered.map((k) => {
          const projektAnzahl = projekte.filter((p) => p.kundeId === k.id).length;
          const adresse = [k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
          return `
            <div class="tt-card" data-id="${k.id}">
              <div class="tt-card-top">
                <span class="tt-card-id">${escapeHtml(k.kundennummer || '')}</span>
                <span class="tt-card-meta">${projektAnzahl} Projekt${projektAnzahl === 1 ? '' : 'e'}</span>
              </div>
              <div class="tt-card-title-row">
                <span class="tt-card-icon">${k.istPrivatperson ? '🏠' : '🏢'}</span>
                <span>${escapeHtml(k.firma)}</span>
              </div>
              ${adresse ? `<div class="tt-card-sub">${escapeHtml(adresse)}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
    tableHost.querySelectorAll('tbody tr, .tt-card').forEach((row) => {
      row.addEventListener('click', () => {
        const kunde = kunden.find((k) => k.id === row.dataset.id);
        renderKundenakte(kunde);
      });
    });
    tableHost.querySelectorAll('.status-select').forEach((select) => {
      select.addEventListener('click', (e) => e.stopPropagation());
      select.addEventListener('change', async () => {
        const kunde = kunden.find((k) => k.id === select.dataset.id);
        if (!kunde) return;
        kunde.status = select.value;
        await put('kunden', kunde);
        toast('Status aktualisiert', 'success');
        applyFilter();
      });
    });
    tableHost.querySelectorAll('.btn-notiz-toggle').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const row = btn.closest('tr');
        const existing = row.nextElementSibling;
        if (existing?.classList.contains('notiz-row')) { existing.remove(); return; }
        tableHost.querySelectorAll('.notiz-row').forEach((r) => r.remove());
        const kunde = kunden.find((k) => k.id === btn.dataset.id);
        if (!kunde) return;
        const notizRow = document.createElement('tr');
        notizRow.className = 'notiz-row';
        notizRow.innerHTML = `
          <td colspan="${row.children.length}">
            <div class="flex-row" style="gap:8px;align-items:flex-start;padding:4px 0">
              <textarea class="notiz-inline-input" style="flex:1;min-height:60px">${escapeHtml(kunde.notizen || '')}</textarea>
              <button type="button" class="btn btn-sm btn-primary btn-notiz-save">Speichern</button>
            </div>
          </td>
        `;
        notizRow.addEventListener('click', (ev) => ev.stopPropagation());
        row.after(notizRow);
        const textarea = notizRow.querySelector('textarea');
        textarea.focus();
        notizRow.querySelector('.btn-notiz-save').addEventListener('click', async () => {
          kunde.notizen = textarea.value.trim();
          await put('kunden', kunde);
          toast('Notiz gespeichert', 'success');
          notizRow.remove();
        });
      });
    });
    bulk.wire(tableHost, {
      onChange: renderTable,
      onDeleted: (ids) => {
        kunden = kunden.filter((k) => !ids.includes(k.id));
        filtered = filtered.filter((k) => !ids.includes(k.id));
        renderTable();
      },
    });
  }

  container.querySelector('#search').addEventListener('input', applyFilter);
  container.querySelector('#sichtbarkeit-filter').addEventListener('change', (e) => {
    sichtbarkeit = e.target.value;
    applyFilter();
  });

  container.querySelector('#btn-new').addEventListener('click', () => openForm());
  container.querySelector('#btn-export').addEventListener('click', () => {
    const rows = [KUNDEN_HEADER, ...kunden.map((k) => KUNDEN_FELDER.map((f) => k[f] || ''))];
    downloadTextFile(`neuverdrahtet-kunden-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows));
    toast('Export erstellt', 'success');
  });
  container.querySelector('#btn-import').addEventListener('click', () => openImport());
  container.querySelector('#btn-duplikate').addEventListener('click', () => openKundenDuplikateModal());

  // Findet Kunden mit exakt gleichem Firmennamen (Groß-/Kleinschreibung und
  // Leerzeichen ignoriert) - z.B. wenn derselbe Kunde versehentlich zweimal
  // manuell angelegt oder ein zweites Mal über eine E-Mail-Anfrage/Import
  // erzeugt wurde. Anders als bei Terminen reicht hier "löschen" nicht: an
  // einem Kunden hängen i.d.R. Projekte/Termine/Rechnungen usw., die sonst
  // verwaist zurückblieben - deshalb "zusammenführen" statt nur löschen.
  const KUNDEN_VERKNUEPFTE_COLLECTIONS = [
    { store: 'projekte', liste: projekte, feld: 'kundeId' },
    { store: 'termine', liste: termine, feld: 'kundeId' },
    { store: 'angebote', liste: angebote, feld: 'kundeId' },
    { store: 'auftragsbestaetigungen', liste: auftragsbestaetigungen, feld: 'kundeId' },
    { store: 'rechnungen', liste: rechnungen, feld: 'kundeId' },
    { store: 'ausgaben', liste: ausgaben, feld: 'kundeId' },
    { store: 'aufgaben', liste: aufgaben, feld: 'kundeId' },
    // Review-Befund: fehlte hier - Gutschriften eines zusammengeführten
    // (gelöschten) Kunden hingen sonst weiterhin an dessen nicht mehr
    // existierender kundeId und verschwanden aus der Kundenakte.
    { store: 'gutschriften', liste: gutschriften, feld: 'kundeId' },
  ];

  function verknuepfteAnzahl(kundeId) {
    let n = KUNDEN_VERKNUEPFTE_COLLECTIONS.reduce((s, c) => s + c.liste.filter((r) => r[c.feld] === kundeId).length, 0);
    n += dokumente.filter((d) => d.bezugTyp === 'kunde' && d.bezugId === kundeId).length;
    return n;
  }

  /**
   * Gruppiert über mehrere Erkennungsmerkmale (Firmenname, E-Mail, Telefon)
   * statt nur exaktem Firmennamen - per Union-Find, damit zwei Kunden auch
   * zusammenfinden, wenn nur EIN starkes Merkmal übereinstimmt (z.B. gleiche
   * E-Mail, aber Firma leicht anders geschrieben). Bewusst unabhängig davon,
   * ob der Kunde mehrere Aufträge/Rechnungen hat - ein neuer Auftrag beim
   * selben (bereits erkannten) Kunden ist kein Duplikat, nur ein zweiter
   * Kunden-STAMMDATENSATZ für dieselbe Person/Firma ist eines.
   */
  function findKundenDuplikatGruppen() {
    const parent = new Map();
    function find(x) { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; }
    function union(a, b) { const ra = find(a); const rb = find(b); if (ra !== rb) parent.set(ra, rb); }
    for (const k of kunden) parent.set(k.id, k.id);

    const byFirma = new Map();
    const byEmail = new Map();
    const byTelefon = new Map();
    for (const k of kunden) {
      const firma = (k.firma || '').trim().toLowerCase();
      const email = (k.email || '').trim().toLowerCase();
      const telefon = (k.telefon || '').replace(/[^0-9+]/g, '');
      if (firma) { if (!byFirma.has(firma)) byFirma.set(firma, []); byFirma.get(firma).push(k.id); }
      if (email) { if (!byEmail.has(email)) byEmail.set(email, []); byEmail.get(email).push(k.id); }
      if (telefon.length >= 6) { if (!byTelefon.has(telefon)) byTelefon.set(telefon, []); byTelefon.get(telefon).push(k.id); }
    }
    for (const ids of [...byFirma.values(), ...byEmail.values(), ...byTelefon.values()]) {
      for (let i = 1; i < ids.length; i++) union(ids[0], ids[i]);
    }

    const groups = new Map();
    for (const k of kunden) {
      const root = find(k.id);
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push(k);
    }
    return [...groups.values()].filter((g) => g.length > 1);
  }

  async function fuehreKundenZusammen(behaltenId, duplikatIds) {
    for (const c of KUNDEN_VERKNUEPFTE_COLLECTIONS) {
      for (const record of c.liste) {
        if (duplikatIds.includes(record[c.feld])) {
          await put(c.store, { ...record, [c.feld]: behaltenId });
        }
      }
    }
    for (const d of dokumente) {
      if (d.bezugTyp === 'kunde' && duplikatIds.includes(d.bezugId)) {
        await put('dokumente', { ...d, bezugId: behaltenId });
      }
    }
    for (const id of duplikatIds) {
      await remove('kunden', id);
    }
  }

  function openKundenDuplikateModal() {
    const gruppen = findKundenDuplikatGruppen();
    if (gruppen.length === 0) {
      toast('Keine Duplikate gefunden.', 'success');
      return;
    }
    // Vorauswahl: zuerst ein Kunde mit vergebener Kundennummer (klares Signal
    // für den "echten" Stammdatensatz), sonst der mit den meisten verknüpften
    // Datensätzen - vor dem Zusammenführen trotzdem prüfen, da z.B. Adresse
    // oder Ansprechpartner vom jeweils anderen Datensatz stammen könnten.
    function kundenScore(k) {
      return (k.kundennummer ? 1000 : 0) + verknuepfteAnzahl(k.id);
    }
    const empfehlung = new Map(gruppen.map((g) => {
      const sortiert = [...g].sort((a, b) => kundenScore(b) - kundenScore(a));
      return [g, sortiert[0].id];
    }));
    const { body, close } = openModal({
      title: 'Kunden-Duplikate zusammenführen',
      wide: true,
      bodyHtml: `
        <p class="hint">${gruppen.length} Gruppe(n) mit gleichem Firmennamen, gleicher E-Mail oder gleichem Telefon gefunden - ein neuer Auftrag/Projekt beim selben Kunden zählt dabei nicht als Duplikat, nur ein zweiter Kunden-Stammdatensatz. Der ausgewählte Kunde je Gruppe bleibt bestehen, alle verknüpften Projekte/Termine/Angebote/Rechnungen/Ausgaben/Aufgaben/Dokumente der anderen werden dorthin übertragen, die Duplikate danach gelöscht. Gruppen abwählen, die keine echten Duplikate sind (z.B. zufällig gleiche Zentrale-Telefonnummer).</p>
        <label class="field-checkbox" style="display:flex;align-items:center;gap:8px;padding:4px 0;font-weight:600;border-bottom:1px solid var(--border);margin-bottom:8px;padding-bottom:8px">
          <input type="checkbox" id="kdup-select-all" checked>
          <span>Alle Gruppen auswählen / abwählen</span>
        </label>
        <div id="kdup-groups">
          ${gruppen.map((g, gi) => `
            <div class="card" style="margin-bottom:10px">
              <label class="field-checkbox" style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
                <input type="checkbox" class="kdup-gruppe-aktiv" data-gi="${gi}" checked>
                <strong>${escapeHtml(g[0].firma)}</strong>
              </label>
              <div class="text-mute" style="font-size:12px;margin-bottom:6px">${g.length} gleiche Einträge</div>
              ${g.map((k) => `
                <label class="field-checkbox" style="display:flex;align-items:center;gap:8px;padding:4px 0 4px 26px">
                  <input type="radio" name="kdup-behalten-${gi}" class="kdup-behalten" data-gi="${gi}" value="${k.id}" ${k.id === empfehlung.get(g) ? 'checked' : ''}>
                  <span>${escapeHtml([k.ansprechpartner, k.ort, k.email].filter(Boolean).join(' · ') || '– keine weiteren Angaben –')} <span class="text-mute">(${verknuepfteAnzahl(k.id)} verknüpft${k.kundennummer ? `, Nr. ${escapeHtml(k.kundennummer)}` : ''})</span></span>
                </label>
              `).join('')}
            </div>
          `).join('')}
        </div>
        <div class="modal-actions">
          <span class="spacer"></span>
          <button type="button" class="btn" id="btn-cancel">Abbrechen</button>
          <button type="button" class="btn btn-primary" id="btn-kdup-merge">Zusammenführen</button>
        </div>
      `,
    });
    const gruppenAktivCheckboxen = () => Array.from(body.querySelectorAll('.kdup-gruppe-aktiv'));
    const kdupSelectAll = body.querySelector('#kdup-select-all');
    const kdupMergeBtn = body.querySelector('#btn-kdup-merge');
    function updateKdupMergeButton() {
      const n = gruppenAktivCheckboxen().filter((cb) => cb.checked).length;
      kdupMergeBtn.textContent = n > 0 ? `Zusammenführen (${n})` : 'Zusammenführen';
      kdupMergeBtn.disabled = n === 0;
    }
    function updateKdupSelectAllState() {
      const all = gruppenAktivCheckboxen();
      kdupSelectAll.checked = all.length > 0 && all.every((cb) => cb.checked);
      kdupSelectAll.indeterminate = all.some((cb) => cb.checked) && !kdupSelectAll.checked;
    }
    kdupSelectAll.addEventListener('change', () => {
      gruppenAktivCheckboxen().forEach((cb) => { cb.checked = kdupSelectAll.checked; });
      updateKdupMergeButton();
    });
    gruppenAktivCheckboxen().forEach((cb) => {
      cb.addEventListener('change', () => { updateKdupSelectAllState(); updateKdupMergeButton(); });
    });
    updateKdupMergeButton();
    body.querySelector('#btn-cancel').addEventListener('click', close);
    kdupMergeBtn.addEventListener('click', async () => {
      const gruppenMitAuswahl = gruppen
        .map((g, gi) => {
          const aktiv = body.querySelector(`.kdup-gruppe-aktiv[data-gi="${gi}"]`)?.checked;
          const gewaehlt = body.querySelector(`.kdup-behalten[data-gi="${gi}"]:checked`)?.value;
          return { g, aktiv, behaltenId: gewaehlt };
        })
        .filter((x) => x.aktiv);
      if (gruppenMitAuswahl.length === 0) { toast('Keine Gruppe ausgewählt.', 'danger'); return; }
      if (gruppenMitAuswahl.some((x) => !x.behaltenId)) { toast('Bitte in jeder ausgewählten Gruppe einen Kunden zum Behalten auswählen.', 'danger'); return; }
      if (!confirmDelete(`${gruppenMitAuswahl.length} Gruppe(n) zusammenführen? Die jeweils nicht ausgewählten Kunden werden danach gelöscht.`)) return;
      let anzahlZusammengefuehrt = 0;
      for (const { g, behaltenId } of gruppenMitAuswahl) {
        const duplikatIds = g.map((k) => k.id).filter((id) => id !== behaltenId);
        if (duplikatIds.length === 0) continue;
        await fuehreKundenZusammen(behaltenId, duplikatIds);
        anzahlZusammengefuehrt += duplikatIds.length;
      }
      toast(`${anzahlZusammengefuehrt} Duplikat(e) zusammengeführt`, 'success');
      close();
      render(container);
    });
  }

  function openImport() {
    const { body, close } = openModal({
      title: 'Kunden importieren',
      wide: true,
      bodyHtml: `
        <p class="hint">CSV oder Excel (.xlsx/.xls) einfügen/wählen. Eigenes Format: <code>Firma;Ansprechpartner;Straße;PLZ;Ort;Telefon;E-Mail;Notizen</code> – nur Firma/Name ist Pflicht. Ein lexoffice-Kontakte-Export wird automatisch erkannt und passend zugeordnet. Eine optionale Kopfzeile wird erkannt.</p>
        <div class="field" style="margin-bottom:10px">
          <label>CSV- oder Excel-Datei</label>
          <input type="file" id="import-file" accept=".csv,.xlsx,.xls,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel">
        </div>
        <div class="field">
          <label>oder CSV-Text einfügen</label>
          <textarea id="import-text" style="min-height:160px;font-family:monospace" placeholder="Mustermann GmbH;Max Mustermann;Musterstr. 1;45357;Essen;0201123456;info@mustermann.de"></textarea>
        </div>
        <div class="field field-checkbox" style="margin-top:8px">
          <input type="checkbox" id="import-replace">
          <label for="import-replace">Bestehende Kunden vor dem Import löschen (vollständig ersetzen)</label>
        </div>
        <p class="hint" id="import-replace-warning" hidden>⚠️ Löscht unwiderruflich alle bisherigen Kunden. Bereits verknüpfte Projekte/Rechnungen bleiben erhalten, verweisen aber danach ggf. ins Leere.</p>
        <div id="import-preview" class="text-mute" style="margin-top:8px"></div>
        <div class="modal-actions">
          <span class="spacer"></span>
          <button type="button" class="btn" id="btn-cancel">Abbrechen</button>
          <button type="button" class="btn btn-primary" id="btn-do-import">Importieren</button>
        </div>
      `,
    });
    body.querySelector('#btn-cancel').addEventListener('click', close);
    body.querySelector('#import-replace').addEventListener('change', (e) => {
      body.querySelector('#import-replace-warning').hidden = !e.target.checked;
    });
    body.querySelector('#import-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const isExcel = /\.xlsx?$/i.test(file.name);
      try {
        body.querySelector('#import-text').value = isExcel ? await excelFileToCsvText(file) : await readTextAutoEncoding(file);
      } catch (err) {
        toast(err.message, 'danger');
      }
    });
    body.querySelector('#btn-do-import').addEventListener('click', async () => {
      const text = body.querySelector('#import-text').value;
      const { rows, errors } = isLexofficeCsv(text) ? parseLexofficeCsv(text) : parseKundenCsv(text);
      if (rows.length === 0) {
        body.querySelector('#import-preview').textContent = 'Keine gültigen Zeilen gefunden.';
        return;
      }
      const wirdErsetzt = body.querySelector('#import-replace').checked;
      if (wirdErsetzt) {
        if (!confirmDelete(`Wirklich ALLE ${kunden.length} bestehenden Kunden löschen und durch ${rows.length} neue ersetzen?`)) return;
        await clearStore('kunden');
      }
      // Duplikat-Schutz: sonst legt ein versehentlich zweimal hochgeladenes
      // CSV (oder ein CSV mit doppelten Zeilen) bei jedem Import stillschweigend
      // neue Kunden an, statt bestehende zu erkennen - anders als bei den
      // übrigen Kunden-Anlage-Wegen (E-Mail-Anfrage, KI-Bürokraft-API), die
      // bereits auf Firma/E-Mail abgleichen.
      const bekannteNamen = new Set(wirdErsetzt ? [] : kunden.map((k) => (k.firma || '').trim().toLowerCase()));
      let duplikate = 0;
      const zuImportieren = [];
      for (const row of rows) {
        const name = (row.firma || '').trim().toLowerCase();
        if (bekannteNamen.has(name)) { duplikate++; continue; }
        bekannteNamen.add(name);
        zuImportieren.push(row);
      }
      for (const row of zuImportieren) await put('kunden', row);
      const hinweise = [
        errors.length ? `${errors.length} Zeile(n) übersprungen` : '',
        duplikate ? `${duplikate} Duplikat(e) übersprungen (Firma bereits vorhanden)` : '',
      ].filter(Boolean).join(', ');
      toast(`${zuImportieren.length} Kunde(n) importiert${hinweise ? `, ${hinweise}` : ''}`, 'success');
      close();
      render(container);
    });
  }

  function openForm(kunde) {
    const isEdit = !!kunde;
    const neueId = uid();
    const data = kunde || { id: neueId, firma: '', ansprechpartner: '', strasse: '', plz: '', ort: '', telefon: '', email: '', notizen: '', kundennummer: '', istPrivatperson: false, farbe: farbeAusText(neueId, KUNDEN_FARBEN), status: kundenStatusListe[0]?.id || 'lead', createdAt: new Date().toISOString() };
    const linkedProjekte = isEdit ? projekte.filter((p) => p.kundeId === data.id).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')) : [];
    const offenCount = linkedProjekte.filter((p) => !spaltenById[p.status]?.geschlossen).length;
    const linkedProjektIds = new Set(linkedProjekte.map((p) => p.id));
    const linkedAusgaben = isEdit ? ausgaben.filter((a) => a.kundeId === data.id || linkedProjektIds.has(a.projektId)) : [];
    const ausgabenSumme = linkedAusgaben.reduce((s, a) => s + (a.betragBrutto || 0), 0);
    const suggestedKundennummer = !isEdit
      ? nextDailyNummer('', { datum: settings.kundeNummerDatum, zaehler: settings.kundeNummerZaehler }).nummer
      : '';
    const { body, close } = openModal({
      title: isEdit ? 'Kunde bearbeiten' : 'Neuer Kunde',
      bodyHtml: `
        <form id="kunde-form">
          ${!isEdit ? '<div class="flex-row" style="margin-bottom:10px"><button type="button" class="btn btn-sm" id="btn-ki-sprache">✨ Mit KI aus Sprache erstellen</button></div>' : ''}
          <div class="form-grid">
            <div class="field col-span-2"><label>Firma / Name *</label><input name="firma" required value="${escapeHtml(data.firma)}"></div>
            <div class="field"><label>Ansprechpartner</label><input name="ansprechpartner" value="${escapeHtml(data.ansprechpartner || '')}"></div>
            <div class="field"><label>Kundennummer</label><input name="kundennummer" value="${escapeHtml(data.kundennummer || suggestedKundennummer)}"></div>
            <div class="field"><label>Status</label>
              <select name="status">${kundenStatusListe.map((s) => `<option value="${s.id}" ${s.id === (data.status || 'kunde') ? 'selected' : ''}>${escapeHtml(s.titel)}</option>`).join('')}</select>
            </div>
            <div class="field"><label>Telefon</label><input name="telefon" value="${escapeHtml(data.telefon || '')}"></div>
            <div class="field"><label>E-Mail</label><input type="email" name="email" value="${escapeHtml(data.email || '')}"></div>
            <div class="field"><label>Straße & Hausnr.</label><input name="strasse" value="${escapeHtml(data.strasse || '')}"></div>
            <div class="field"><label>PLZ</label><input name="plz" value="${escapeHtml(data.plz || '')}"></div>
            <div class="field"><label>Ort</label><input name="ort" value="${escapeHtml(data.ort || '')}"></div>
            ${!FIREBASE_ENABLED ? `<div class="field"><label>Portal-Zugangscode (Testmodus)</label><input name="portalZugangscode" placeholder="leer = kein Portal-Zugang" value="${escapeHtml(data.portalZugangscode || '')}"></div>` : ''}
            <div class="field col-span-2"><button type="button" class="btn btn-sm" id="btn-kunde-navi">🧭 Navigation zur Adresse</button></div>
            <div class="field col-span-2">
              <label class="field-checkbox"><input type="checkbox" name="istPrivatperson" ${data.istPrivatperson ? 'checked' : ''}> Privatperson (kein Unternehmen)</label>
              <span class="hint mb-0">Steuert den Aufbewahrungshinweis (§ 14 Abs. 4 Nr. 9 UStG) auf Rechnungen an diesen Kunden.</span>
            </div>
            <div class="field col-span-2"><label>Notizen</label><textarea name="notizen">${escapeHtml(data.notizen || '')}</textarea></div>
          </div>
          ${isEdit ? `
            <div class="divider"></div>
            <div class="flex-row" style="justify-content:space-between;margin-bottom:8px">
              <h2 style="font-size:14px;margin:0">Aufträge &amp; Projekte (${linkedProjekte.length}, davon ${offenCount} offen)</h2>
              <button type="button" class="btn btn-sm" id="btn-akte">📁 Kundenakte öffnen</button>
            </div>
            ${linkedProjekte.length ? `<ul class="cal-event-list">${linkedProjekte.slice(0, 5).map((p) => `
              <li>
                <div>
                  <strong>${escapeHtml(p.titel)}</strong>
                  <div class="text-mute">${formatDate(p.start)}${p.ende ? ' – ' + formatDate(p.ende) : ''}</div>
                </div>
                <span class="badge" style="background:${escapeHtml(spaltenById[p.status]?.farbe || 'var(--border)')}22;color:${escapeHtml(spaltenById[p.status]?.farbe || 'var(--text)')}">${escapeHtml(spaltenById[p.status]?.titel || p.status || '')}</span>
              </li>
            `).join('')}</ul>${linkedProjekte.length > 5 ? `<p class="text-mute">... und ${linkedProjekte.length - 5} weitere – in der Kundenakte einsehbar.</p>` : ''}` : '<p class="text-mute">Noch keine Aufträge/Projekte für diesen Kunden.</p>'}
            ${linkedAusgaben.length ? `<p class="hint">💶 ${linkedAusgaben.length} Ausgabe(n) diesem Kunden zugeordnet · ${formatCurrency(ausgabenSumme)} – Details in der Kundenakte.</p>` : ''}
            <p class="hint">Alle Aufträge, Wartungen, Projekte, Ausgaben und Dokumente dieses Kunden findest du gesammelt in der Kundenakte.</p>
            <div class="divider"></div>
            <h2 style="font-size:14px;margin:0 0 8px">🔧 Wiederkehrende Prüfungen (Anlagen)</h2>
            <div id="anlagen-host"></div>
            <div class="divider"></div>
            <div id="dok-host"></div>
            ${FIREBASE_ENABLED ? `
              <div class="divider"></div>
              <h2 style="font-size:14px;margin:0 0 8px">🔐 Kundenportal-Zugang</h2>
              <p class="hint">Damit kann dieser Kunde sich unter <code>/verwaltung/portal/</code> anmelden und dort seine eigenen Angebote, Rechnungen und Termine einsehen (rein lesend).</p>
              <div id="portal-status-host">Lädt Portal-Status …</div>
            ` : ''}
          ` : ''}
          ${isEdit && data.email ? `
            <div class="divider"></div>
            <div class="flex-row" style="justify-content:space-between;margin-bottom:8px">
              <h2 style="font-size:14px;margin:0">E-Mail-Verlauf (Gmail)</h2>
              <button type="button" class="btn btn-sm" id="btn-load-emails">E-Mails laden</button>
            </div>
            <div id="email-history"><p class="text-mute">Noch nicht geladen.</p></div>
          ` : ''}
          <div class="modal-actions">
            ${isEdit ? '<button type="button" class="btn btn-danger" id="btn-delete">Löschen</button>' : ''}
            ${isEdit && data.telefon ? `<a class="btn" id="btn-anrufen" href="tel:${escapeHtml(data.telefon)}">📞 Anrufen</a>` : ''}
            ${isEdit && data.telefon ? '<button type="button" class="btn" id="btn-whatsapp">📱 Per WhatsApp senden</button>' : ''}
            ${isEdit && data.email ? '<button type="button" class="btn" id="btn-send-email">✉️ E-Mail senden</button>' : ''}
            <span class="spacer"></span>
            <button type="button" class="btn" id="btn-cancel">Abbrechen</button>
            <button type="submit" class="btn btn-primary">Speichern</button>
          </div>
        </form>
      `,
    });

    body.querySelector('#btn-cancel').addEventListener('click', close);
    if (!isEdit) {
      body.querySelector('#btn-ki-sprache').addEventListener('click', () => {
        openStichpunkteSprachModal({
          title: 'Kunde per Sprache anlegen',
          placeholder: 'z.B. "Neuer Kunde Max Mustermann, Musterstraße 5, 45127 Essen, Telefon 0201 1234567" - sprechen oder tippen',
          onSubmit: async (stichpunkte) => {
            const btn = body.querySelector('#btn-ki-sprache');
            btn.disabled = true;
            btn.textContent = 'KI erstellt Kundendaten ...';
            try {
              const result = await generateEntityFromStichpunkte({ entityType: 'kunde', stichpunkte });
              const form = body.querySelector('#kunde-form');
              if (result.firma) form.firma.value = result.firma;
              if (result.ansprechpartner) form.ansprechpartner.value = result.ansprechpartner;
              if (result.strasse) form.strasse.value = result.strasse;
              if (result.plz) form.plz.value = result.plz;
              if (result.ort) form.ort.value = result.ort;
              if (result.telefon) form.telefon.value = result.telefon;
              if (result.email) form.email.value = result.email;
              if (result.notizen) form.notizen.value = result.notizen;
              if (result.istPrivatperson) form.istPrivatperson.checked = true;
              toast('Kundendaten von der KI übernommen - bitte prüfen', 'success');
            } catch (err) {
              toast(err.message, 'danger');
            }
            btn.disabled = false;
            btn.textContent = '✨ Mit KI aus Sprache erstellen';
          },
        });
      });
    }
    attachAddressSearch(body.querySelector('input[name="strasse"]'), (r) => {
      const form = body.querySelector('#kunde-form');
      form.strasse.value = r.strasse || form.strasse.value;
      if (r.plz) form.plz.value = r.plz;
      if (r.ort) form.ort.value = r.ort;
    });
    body.querySelector('#btn-kunde-navi').addEventListener('click', () => {
      const form = body.querySelector('#kunde-form');
      const adresse = [form.strasse.value, form.plz.value, form.ort.value].filter((s) => s.trim()).join(', ');
      if (!adresse) { toast('Bitte zuerst eine Adresse eintragen', 'danger'); return; }
      window.open(navigationUrl(adresse), '_blank', 'noopener');
    });
    if (isEdit) {
      body.querySelector('#btn-akte').addEventListener('click', () => { close(); renderKundenakte(data); });
      mountAnlagenSection(body.querySelector('#anlagen-host'), data.id);
      renderDokumenteSection(body.querySelector('#dok-host'), 'kunde', data.id, {
        kategorien: KUNDE_DOKUMENT_KATEGORIEN, title: 'Dokumente (Rechnungen, Angebote, Verträge, ...)',
        berichtContext: { settings, kunde: data, projekt: '' },
      });
      body.querySelector('#btn-delete').addEventListener('click', async () => {
        if (!confirmDelete(`Kunde "${data.firma}" in den Papierkorb verschieben?`)) return;
        await remove('kunden', data.id);
        toast('Kunde in den Papierkorb verschoben');
        close();
        render(container);
      });
      const whatsappBtn = body.querySelector('#btn-whatsapp');
      if (whatsappBtn) {
        whatsappBtn.addEventListener('click', () => {
          openWhatsApp(data.telefon, `Hallo${data.ansprechpartner ? ' ' + data.ansprechpartner : ''}, hier ist neuverdrahtet.`);
        });
      }
      const sendEmailBtn = body.querySelector('#btn-send-email');
      if (sendEmailBtn) {
        sendEmailBtn.addEventListener('click', () => {
          openReplyOrNewEmailComposer({ to: data.email });
        });
      }
      const loadEmailsBtn = body.querySelector('#btn-load-emails');
      if (loadEmailsBtn) {
        loadEmailsBtn.addEventListener('click', async () => {
          const host = body.querySelector('#email-history');
          loadEmailsBtn.disabled = true;
          loadEmailsBtn.textContent = 'Lädt ...';
          host.innerHTML = '<p class="text-mute">Lädt ...</p>';
          try {
            const emails = await google.searchEmailsForAddress(data.email);
            host.innerHTML = emails.length === 0
              ? '<p class="text-mute">Keine E-Mails gefunden.</p>'
              : `<ul class="cal-event-list">${emails.map((m) => `
                  <li>
                    <div>
                      <strong>${escapeHtml(m.subject)}</strong>
                      <div class="text-mute">${escapeHtml(m.from)} · ${escapeHtml(m.date)}</div>
                      <div class="text-mute">${escapeHtml(m.snippet)}</div>
                    </div>
                    <div class="flex-row" style="gap:4px">
                      <button type="button" class="btn btn-sm btn-reply-email" data-id="${escapeHtml(m.id)}">Antworten</button>
                      <a class="btn btn-sm" href="https://mail.google.com/mail/u/0/#all/${m.threadId}" target="_blank" rel="noopener">Öffnen</a>
                    </div>
                  </li>
                `).join('')}</ul>`;
            host.querySelectorAll('.btn-reply-email').forEach((btn) => {
              btn.addEventListener('click', async () => {
                btn.disabled = true;
                btn.textContent = 'Lädt ...';
                try {
                  const full = await google.getMessageFull(btn.dataset.id);
                  openReplyOrNewEmailComposer({ replyTo: full });
                } catch (err) {
                  toast(`Fehler: ${err.message}`, 'danger');
                } finally {
                  btn.disabled = false;
                  btn.textContent = 'Antworten';
                }
              });
            });
          } catch (err) {
            host.innerHTML = `<p class="text-mute">Fehler: ${escapeHtml(err.message)}</p>`;
          }
          loadEmailsBtn.disabled = false;
          loadEmailsBtn.textContent = 'E-Mails laden';
        });
      }
      if (FIREBASE_ENABLED) renderPortalStatus(body, data);
    }

    body.querySelector('#kunde-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = { ...data };
      for (const [k, v] of fd.entries()) updated[k] = v.trim ? v.trim() : v;
      updated.istPrivatperson = fd.get('istPrivatperson') === 'on';
      if (!updated.firma) return;
      if (!isEdit) {
        const currentSettings = await getSettings();
        const { nummer: autoNummer, datum: nDatum, zaehler: nZaehler } = nextDailyNummer(
          '', { datum: currentSettings.kundeNummerDatum, zaehler: currentSettings.kundeNummerZaehler }
        );
        if (!updated.kundennummer) updated.kundennummer = autoNummer;
        await setSettings({ kundeNummerDatum: nDatum, kundeNummerZaehler: nZaehler });
      }
      await put('kunden', updated);
      toast(isEdit ? 'Kunde aktualisiert' : 'Kunde angelegt', 'success');
      close();
      render(container);
    });
  }

  async function renderPortalStatus(body, data) {
    const host = body.querySelector('#portal-status-host');
    if (!host) return;
    const status = await getCustomerAuthStatus(data.id);

    function draw() {
      if (status.status === 'registered') {
        host.innerHTML = `
          <p class="hint">✅ Registriert mit <strong>${escapeHtml(status.email)}</strong> – kann sich im Portal anmelden.</p>
          <button type="button" class="btn btn-sm btn-danger" id="btn-revoke-portal-access">Zugriff entziehen</button>
        `;
        host.querySelector('#btn-revoke-portal-access').addEventListener('click', async () => {
          if (!confirmDelete('Portal-Zugriff wirklich entziehen? Der Kunde kann sich danach nicht mehr im Portal anmelden.')) return;
          await revokeUserAccess(status.uid);
          toast('Portal-Zugriff entzogen', 'success');
          status.status = 'none';
          draw();
        });
      } else if (status.status === 'invited') {
        host.innerHTML = `
          <p class="hint">📧 Eingeladen mit <strong>${escapeHtml(status.email)}</strong> – wartet auf Registrierung durch den Kunden.</p>
          <button type="button" class="btn btn-sm" id="btn-revoke-portal-invite">Einladung zurückziehen</button>
        `;
        host.querySelector('#btn-revoke-portal-invite').addEventListener('click', async () => {
          await revokeInvite(status.email);
          toast('Einladung zurückgezogen', 'success');
          status.status = 'none';
          draw();
        });
      } else {
        host.innerHTML = `
          <div class="field"><label>E-Mail für Portal-Einladung</label><input type="email" id="portal-invite-email" placeholder="kunde@beispiel.de" value="${escapeHtml(data.email || '')}"></div>
          <button type="button" class="btn btn-sm btn-primary" id="btn-portal-invite">Zum Portal einladen</button>
          <p class="hint">Der Kunde bekommt keine automatische E-Mail – bitte die Adresse selbst mitteilen. Registrierung erfolgt unter <code>/verwaltung/portal/</code> über "Registrieren".</p>
        `;
        host.querySelector('#btn-portal-invite').addEventListener('click', async () => {
          const email = host.querySelector('#portal-invite-email').value.trim();
          if (!email) return;
          await inviteCustomer({ email, kundeId: data.id, name: data.firma });
          toast('Einladung erstellt', 'success');
          status.status = 'invited';
          status.email = email;
          draw();
        });
      }
    }
    draw();
  }

  // Erzeugt einen zeitlich befristeten, tokenbasierten Link (Firestore-
  // Collection uploadLinks), über den der Kunde OHNE Login auf
  // upload.html (Repo-Root, siehe cloudflare-worker/worker.js
  // handleKundenUpload) Fotos/Dokumente hochladen kann - landen danach
  // direkt als normaler dokumente-Eintrag (mit vonKundeHochgeladen-
  // Markierung, siehe dokumente.js) in der Dokumente-Sektion unten.
  async function openUploadLinkModal(kunde) {
    if (!settings.aiWorkerUrl) {
      toast('Bitte zuerst unter Einstellungen → KI-Angebotserstellung die Worker-URL hinterlegen.', 'danger');
      return;
    }
    const token = uid();
    const ablaufAm = addDays(todayISO(), 14);
    await put('uploadLinks', { id: token, kundeId: kunde.id, erstelltAm: new Date().toISOString(), ablaufAm });
    const link = `${location.origin}/upload.html?t=${encodeURIComponent(token)}&w=${encodeURIComponent(settings.aiWorkerUrl)}`;

    const { body, close } = openModal({
      title: `Upload-Link für ${kunde.firma}`,
      bodyHtml: `
        <p class="hint">Dieser Link lässt ${escapeHtml(kunde.firma)} Fotos/Dokumente hochladen, ohne sich einzuloggen - sie erscheinen danach direkt unten bei den Dokumenten. Gültig bis ${formatDate(ablaufAm)}.</p>
        <div class="field"><input type="text" id="upload-link-field" readonly value="${escapeHtml(link)}"></div>
        <div class="modal-actions" style="border:none;padding-top:10px">
          <span class="spacer"></span>
          ${kunde.telefon ? '<button type="button" class="btn" id="btn-link-whatsapp">📱 Per WhatsApp teilen</button>' : ''}
          <button type="button" class="btn" id="btn-link-copy">Kopieren</button>
          <button type="button" class="btn btn-primary" id="btn-link-close">Fertig</button>
        </div>
      `,
    });
    body.querySelector('#btn-link-close').addEventListener('click', close);
    body.querySelector('#btn-link-copy').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(link);
        toast('Link kopiert', 'success');
      } catch {
        const field = body.querySelector('#upload-link-field');
        field.select();
        toast('Bitte manuell kopieren (markiert)', 'info');
      }
    });
    const waBtn = body.querySelector('#btn-link-whatsapp');
    if (waBtn) {
      waBtn.addEventListener('click', () => {
        openWhatsApp(kunde.telefon, `Hallo${kunde.ansprechpartner ? ' ' + kunde.ansprechpartner : ''}, bitte laden Sie Fotos/Unterlagen hier hoch: ${link}`);
      });
    }
  }

  // Maßnahme 9 (DSGVO, November 2026): Auskunft (Art. 15) + Löschung auf
  // Antrag (Art. 17) je Kunde - siehe dsgvo.js für die eigentliche Logik,
  // hier nur die Modal-Bedienung.
  function dsgvoKontext() {
    return { projekte, termine, angebote, auftragsbestaetigungen, rechnungen, gutschriften, ausgaben, emails, dokumente, mahnungen };
  }

  function openDsgvoModal(kunde) {
    const { gesperrt, gesperrteBelege } = berechneLoeschung(kunde, dsgvoKontext());
    const { body, close } = openModal({
      title: `Datenschutz – ${kunde.firma}`,
      bodyHtml: `
        <div class="card">
          <h2 style="margin-top:0;font-size:14px">Auskunft (Art. 15 DSGVO)</h2>
          <p class="hint">Erzeugt eine JSON-Datei mit allen zu diesem Kunden in Werkora gespeicherten Daten (Stammdaten, Projekte, Termine, Angebote, Rechnungen, Gutschriften, Mahnungen, Ausgaben, E-Mails, Dokumente-Metadaten).</p>
          <button type="button" class="btn" id="btn-dsgvo-auskunft">⇩ Auskunft als JSON herunterladen</button>
        </div>
        <div class="divider"></div>
        <div class="card">
          <h2 style="margin-top:0;font-size:14px">Löschung auf Antrag (Art. 17 DSGVO)</h2>
          <p class="hint">Löscht sofort: Ansprechpartner, Telefon, E-Mail, Notizen, Portal-Zugangscode.</p>
          ${gesperrt ? `
            <p class="hint">⚠️ Firma/Name und Anschrift bleiben bestehen, solange folgende GoBD-gesperrte Belege existieren (§147 AO – Aufbewahrungspflicht):</p>
            <ul class="cal-event-list">${gesperrteBelege.map((b) => `<li>${escapeHtml(b.typ)} ${escapeHtml(b.nummer)}</li>`).join('')}</ul>
          ` : '<p class="hint">Keine GoBD-gesperrten Belege gefunden – Firma/Name und Anschrift werden ebenfalls anonymisiert.</p>'}
          <p class="hint">Projekte, Rechnungen, Gutschriften, Mahnungen und Belege selbst bleiben für die Buchhaltung/Historie bestehen, nur ohne erkennbaren Personenbezug, soweit rechtlich möglich.</p>
          <button type="button" class="btn btn-danger" id="btn-dsgvo-loeschen">Löschung jetzt durchführen</button>
        </div>
        <div class="modal-actions" style="border:none;padding-top:10px">
          <span class="spacer"></span>
          <button type="button" class="btn" id="btn-dsgvo-close">Schließen</button>
        </div>
      `,
    });
    body.querySelector('#btn-dsgvo-close').addEventListener('click', close);
    body.querySelector('#btn-dsgvo-auskunft').addEventListener('click', () => {
      const auskunft = erzeugeDatenauskunft(kunde, dsgvoKontext());
      downloadTextFile(`dsgvo-auskunft-${(kunde.firma || kunde.id).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(auskunft, null, 2), 'application/json;charset=utf-8');
      toast('Auskunft erstellt', 'success');
    });
    body.querySelector('#btn-dsgvo-loeschen').addEventListener('click', async () => {
      const { aktualisiert, geloeschteFelder } = berechneLoeschung(kunde, dsgvoKontext());
      if (geloeschteFelder.length === 0) {
        toast('Keine löschbaren personenbezogenen Daten mehr vorhanden.', 'info');
        return;
      }
      if (!confirmDelete(`Folgende Daten von "${kunde.firma}" jetzt unwiderruflich löschen/anonymisieren?\n\n${geloeschteFelder.join(', ')}`)) return;
      await put('kunden', aktualisiert);
      toast('Löschung durchgeführt', 'success');
      close();
      renderKundenakte(aktualisiert);
    });
  }

  // Ganzseitige Kundenakte (ToolTime-Vorbild) - kompletter Überblick über
  // alles, was zu einem Kunden gehört: Projekte, Termine, Angebote,
  // Rechnungen, Ausgaben und Dokumente an einer Stelle statt verteilt über
  // mehrere Listen. Ersetzt den bisherigen Popup-Aufruf; Bearbeiten der
  // Stammdaten läuft weiter über die bestehende openForm()-Maske.
  function renderKundenakte(kunde) {
    const kProjekte = projekte
      .filter((p) => p.kundeId === kunde.id)
      .sort((a, b) => (b.start || b.createdAt || '').localeCompare(a.start || a.createdAt || ''));
    const projektIds = new Set(kProjekte.map((p) => p.id));
    const projekteById2 = Object.fromEntries(kProjekte.map((p) => [p.id, p]));
    const kTermine = termine.filter((t) => t.kundeId === kunde.id).sort((a, b) => (b.start || '').localeCompare(a.start || ''));
    const kAngebote = angebote.filter((a) => a.kundeId === kunde.id).sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
    const kAB = auftragsbestaetigungen.filter((a) => a.kundeId === kunde.id).sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
    const kRechnungen = rechnungen.filter((r) => r.kundeId === kunde.id).sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
    const heute = todayISO();
    const umsatz = kRechnungen.filter((r) => r.status !== 'storniert').reduce((s, r) => s + (r.brutto || 0), 0);
    const offenerBetrag = kRechnungen.filter((r) => r.status === 'offen' || r.status === 'teilbezahlt').reduce((s, r) => s + offenerRestbetrag(r), 0);
    const kGutschriften = gutschriften.filter((g) => g.kundeId === kunde.id).sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
    const guthaben = kGutschriften.filter((g) => g.status !== 'storniert').reduce((s, g) => s + offenerGutschriftBetrag(g), 0);
    const offen = kProjekte.filter((p) => !spaltenById[p.status]?.geschlossen).length;
    const kAusgaben = ausgaben
      .filter((a) => a.kundeId === kunde.id || projektIds.has(a.projektId))
      .sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
    const kAusgabenSumme = kAusgaben.reduce((s, a) => s + (a.betragBrutto || 0), 0);
    const kEmails = emails.filter((e) => e.kundeId === kunde.id).sort((a, b) => (b.dateSort || '').localeCompare(a.dateSort || ''));

    const gruppen = [
      ...BEREICHE.map((b) => ({ id: b.id, titel: b.titel, items: kProjekte.filter((p) => p.bereich === b.id) })),
      { id: '__sonstige__', titel: 'Ohne Bereich', items: kProjekte.filter((p) => !BEREICHE.some((b) => b.id === p.bereich)) },
    ].filter((g) => g.items.length > 0);

    function projektMeta(p) {
      const dokCount = dokumente.filter((d) => d.bezugTyp === 'projekt' && d.bezugId === p.id).length;
      return `
        <summary>
          <span class="color-dot" style="background:${escapeHtml(p.farbe || 'var(--border)')}"></span>
          <strong>${escapeHtml(p.titel)}</strong>
          <span class="text-mute">${escapeHtml(kategorienById[p.kategorieId]?.titel || '')}</span>
          <span class="text-mute">${formatDate(p.start)}${p.ende ? ' – ' + formatDate(p.ende) : ''}</span>
          <span class="badge" style="background:${escapeHtml(spaltenById[p.status]?.farbe || 'var(--border)')}22;color:${escapeHtml(spaltenById[p.status]?.farbe || 'var(--text)')}">${escapeHtml(spaltenById[p.status]?.titel || p.status || '')}</span>
          <span class="text-mute">📎 ${dokCount}</span>
        </summary>
        <div class="akte-projekt-body">
          ${p.notizen ? `<p class="text-mute">${escapeHtml(p.notizen)}</p>` : ''}
          <div class="akte-dok-host" data-projekt-id="${p.id}"></div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="fullpage-form">
        <div class="fullpage-form-header">
          <button type="button" class="btn-back" id="akte-back">← ${escapeHtml(kunde.firma)}</button>
          <div class="fullpage-form-actions">
            <button type="button" class="btn" id="akte-upload-link" title="Link erzeugen, über den der Kunde ohne Login Fotos/Dokumente hochladen kann">📎 Upload-Link</button>
          <button type="button" class="btn" id="akte-dsgvo" title="Auskunft (Art. 15) oder Löschung auf Antrag (Art. 17) DSGVO">🔐 Datenschutz</button>
          <button type="button" class="btn" id="akte-edit">✏️ Bearbeiten</button>
          </div>
        </div>
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-value">${formatCurrency(umsatz)}</div><div class="kpi-label">Umsatz (alle Rechnungen)</div></div>
          <div class="kpi-card"><div class="kpi-value">${formatCurrency(kAusgabenSumme)}</div><div class="kpi-label">Ausgaben</div></div>
          <div class="kpi-card ${offenerBetrag > 0 ? 'kpi-warn' : ''}"><div class="kpi-value">${formatCurrency(offenerBetrag)}</div><div class="kpi-label">Offener Betrag</div></div>
          ${guthaben > 0 ? `<div class="kpi-card kpi-success"><div class="kpi-value">${formatCurrency(guthaben)}</div><div class="kpi-label">Guthaben (Gutschriften)</div></div>` : ''}
        </div>
        <div class="tabs akte-mobile-tabs">
          <button type="button" class="tab-item active" data-akte-tab="details">Details</button>
          <button type="button" class="tab-item" data-akte-tab="dokumentation">Dokumentation</button>
        </div>
        <div class="akte-split" data-active-tab="details">
          <div class="akte-info-col">
            <div class="card">
              <h2 style="margin-top:0">${escapeHtml(kunde.firma)}</h2>
              <p class="text-mute" style="margin-top:-8px">${kunde.istPrivatperson ? 'Privatperson' : 'Firmenkunde'}</p>
              ${(kunde.strasse || kunde.plz || kunde.ort) ? `<p>${escapeHtml(kunde.strasse || '')}${kunde.strasse ? '<br>' : ''}${escapeHtml([kunde.plz, kunde.ort].filter(Boolean).join(' '))}</p>` : ''}
              <div class="akte-info-rows">
                ${kunde.ansprechpartner ? `<div class="akte-info-row"><span class="text-mute">Ansprechpartner</span><span>${escapeHtml(kunde.ansprechpartner)}</span></div>` : ''}
                ${kunde.telefon ? `<div class="akte-info-row"><span class="text-mute">Telefon</span><span>${escapeHtml(kunde.telefon)}</span></div>` : ''}
                ${kunde.email ? `<div class="akte-info-row"><span class="text-mute">E-Mail</span><span>${escapeHtml(kunde.email)}</span></div>` : ''}
                ${kunde.kundennummer ? `<div class="akte-info-row"><span class="text-mute">Kundennummer</span><span>${escapeHtml(kunde.kundennummer)}</span></div>` : ''}
              </div>
              ${kunde.notizen ? `<div class="divider"></div><p class="text-mute" style="white-space:pre-wrap">${escapeHtml(kunde.notizen)}</p>` : ''}
            </div>
          </div>
          <div class="akte-main-col">
            <div class="akte-bereich" data-tab="details">
              <h2 style="font-size:14px;margin:0 0 8px">Projekte (${kProjekte.length}, davon ${offen} offen)</h2>
              ${gruppen.length === 0 ? '<p class="text-mute">Noch keine Aufträge, Wartungen oder Projekte für diesen Kunden.</p>' : gruppen.map((g) => `
                <h3 style="font-size:12px;color:var(--text-mute);margin:10px 0 6px">${escapeHtml(g.titel)} (${g.items.length})</h3>
                <div class="akte-projekte-list">
                  ${g.items.map((p) => `<details class="akte-projekt" data-id="${p.id}">${projektMeta(p)}</details>`).join('')}
                </div>
              `).join('')}
            </div>

            <div class="akte-bereich" data-tab="details">
              <h2 style="font-size:14px;margin:0 0 8px">Termine (${kTermine.length})</h2>
              ${kTermine.length === 0 ? '<p class="text-mute">Noch keine Termine.</p>' : `
                <table class="data-table">
                  <thead><tr><th>Datum</th><th>Uhrzeit</th><th>Titel</th></tr></thead>
                  <tbody>${kTermine.map((t) => `
                    <tr class="akte-row-link" data-datum="${(t.start || '').slice(0, 10)}">
                      <td>${formatDate(t.start)}</td>
                      <td>${escapeHtml((t.start || '').slice(11, 16) || '')}</td>
                      <td>${escapeHtml(t.titel)}</td>
                    </tr>
                  `).join('')}</tbody>
                </table>
              `}
            </div>

            <div class="akte-bereich" data-tab="details">
              <h2 style="font-size:14px;margin:0 0 8px">Angebote (${kAngebote.length})</h2>
              ${kAngebote.length === 0 ? '<p class="text-mute">Noch keine Angebote.</p>' : `
                <table class="data-table">
                  <thead><tr><th>Datum</th><th>Nr.</th><th>Status</th><th>Betreff</th><th class="text-right">Betrag</th></tr></thead>
                  <tbody>${kAngebote.map((a) => `
                    <tr class="akte-row-link" data-href="#/angebote/${a.id}">
                      <td>${formatDate(a.datum)}</td>
                      <td>${escapeHtml(a.nummer)}</td>
                      <td><span class="badge ${ANGEBOT_STATUS_BADGE[a.status] || 'badge'}">${ANGEBOT_STATUS_LABEL[a.status] || a.status}</span></td>
                      <td>${escapeHtml(a.betreff || '')}</td>
                      <td class="text-right">${formatCurrency(a.brutto)}</td>
                    </tr>
                  `).join('')}</tbody>
                </table>
              `}
              <p class="hint"><a href="#/angebote">Alle Angebote →</a></p>
            </div>

            ${kAB.length ? `
              <div class="akte-bereich" data-tab="details">
                <h2 style="font-size:14px;margin:0 0 8px">Auftragsbestätigungen (${kAB.length})</h2>
                <table class="data-table">
                  <thead><tr><th>Datum</th><th>Nr.</th><th>Betreff</th><th class="text-right">Betrag</th></tr></thead>
                  <tbody>${kAB.map((a) => `
                    <tr class="akte-row-link" data-href="#/auftragsbestaetigung/${a.id}">
                      <td>${formatDate(a.datum)}</td>
                      <td>${escapeHtml(a.nummer)}</td>
                      <td>${escapeHtml(a.betreff || '')}</td>
                      <td class="text-right">${formatCurrency(a.brutto)}</td>
                    </tr>
                  `).join('')}</tbody>
                </table>
              </div>
            ` : ''}

            <div class="akte-bereich" data-tab="details">
              <h2 style="font-size:14px;margin:0 0 8px">Rechnungen (${kRechnungen.length})</h2>
              ${kRechnungen.length === 0 ? '<p class="text-mute">Noch keine Rechnungen.</p>' : `
                <table class="data-table">
                  <thead><tr><th>Datum</th><th>Nr.</th><th>Status</th><th>Betreff</th><th class="text-right">Betrag</th></tr></thead>
                  <tbody>${kRechnungen.map((r) => {
                    const ueberfaellig = (r.status === 'offen' || r.status === 'teilbezahlt') && r.faelligAm && r.faelligAm < heute;
                    return `
                    <tr class="akte-row-link" data-href="#/rechnungen/${r.id}">
                      <td>${formatDate(r.datum)}</td>
                      <td>${escapeHtml(r.nummer)}</td>
                      <td>
                        <span class="badge ${RECHNUNG_STATUS_BADGE[r.status] || 'badge'}">${RECHNUNG_STATUS_LABEL[r.status] || r.status}</span>
                        ${ueberfaellig ? '<span class="badge badge-danger">überfällig</span>' : ''}
                      </td>
                      <td>${escapeHtml(r.betreff || '')}</td>
                      <td class="text-right">${formatCurrency(r.brutto)}</td>
                    </tr>
                  `;
                  }).join('')}</tbody>
                </table>
              `}
              <p class="hint"><a href="#/rechnungen">Alle Rechnungen →</a></p>
            </div>

            <div class="akte-bereich" data-tab="details">
              <h2 style="font-size:14px;margin:0 0 8px">Gutschriften${kGutschriften.length ? ` (${kGutschriften.length}${guthaben > 0 ? `, Guthaben ${formatCurrency(guthaben)}` : ''})` : ''}</h2>
              ${kGutschriften.length === 0 ? '<p class="text-mute">Noch keine Gutschriften.</p>' : `
                <table class="data-table">
                  <thead><tr><th>Datum</th><th>Nr.</th><th>Status</th><th>Grund</th><th class="text-right">Brutto</th><th class="text-right">Noch offen</th></tr></thead>
                  <tbody>${kGutschriften.map((g) => `
                    <tr class="akte-row-link" data-href="#/gutschriften/${g.id}">
                      <td>${formatDate(g.datum)}</td>
                      <td>${escapeHtml(g.nummer)}</td>
                      <td><span class="badge ${g.status === 'eingeloest' ? 'badge-success' : g.status === 'storniert' ? 'badge-danger' : 'badge-warn'}">${g.status === 'eingeloest' ? 'Eingelöst' : g.status === 'storniert' ? 'Storniert' : 'Offen'}</span></td>
                      <td>${escapeHtml(g.betreff || '')}</td>
                      <td class="text-right">${formatCurrency(g.brutto)}</td>
                      <td class="text-right">${g.status === 'storniert' ? '–' : formatCurrency(offenerGutschriftBetrag(g))}</td>
                    </tr>
                  `).join('')}</tbody>
                </table>
              `}
              <p class="hint"><a href="#/gutschriften/neu/${kunde.id}">+ Neue Gutschrift für diesen Kunden</a> · <a href="#/gutschriften">Alle Gutschriften →</a></p>
            </div>

            <div class="akte-bereich" data-tab="details">
              <h2 style="font-size:14px;margin:0 0 8px">Ausgaben / Belege${kAusgaben.length ? ` (${kAusgaben.length}, ${formatCurrency(kAusgabenSumme)})` : ''}</h2>
              ${kAusgaben.length === 0 ? '<p class="text-mute">Noch keine Ausgaben diesem Kunden oder seinen Projekten zugeordnet.</p>' : `
                <table class="data-table">
                  <thead><tr><th>Datum</th><th>Kategorie</th><th>Beschreibung</th><th>Projekt</th><th class="text-right">Betrag</th><th></th></tr></thead>
                  <tbody>
                    ${kAusgaben.map((a) => `
                      <tr>
                        <td>${formatDate(a.datum)}</td>
                        <td><span class="badge">${escapeHtml(a.kategorie)}</span></td>
                        <td>${escapeHtml(a.beschreibung || a.lieferant || '')}</td>
                        <td>${escapeHtml(projekteById2[a.projektId]?.titel || '')}</td>
                        <td class="text-right">${formatCurrency(a.betragBrutto)}</td>
                        <td>${a.beleg ? `<a href="#" class="btn btn-sm akte-ausgabe-beleg" data-id="${a.id}">📎</a>` : ''}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              `}
            </div>

            <div class="akte-bereich" data-tab="dokumentation">
              <h2 style="font-size:14px;margin:0 0 8px">E-Mail-Verlauf${kEmails.length ? ` (${kEmails.length})` : ''}</h2>
              <p class="hint">Automatisch erkannt anhand der hinterlegten E-Mail-Adresse - läuft im Hintergrund beim Öffnen des Postfachs, keine manuelle Zuordnung nötig.</p>
              ${kEmails.length === 0 ? '<p class="text-mute">Noch keine zugeordneten E-Mails gefunden.</p>' : `
                <ul class="cal-event-list akte-email-liste">
                  ${kEmails.slice(0, 25).map((e) => `
                    <li class="akte-email-row" data-id="${e.id}" style="cursor:pointer">
                      <span>${e.richtung === 'ausgang' ? '↗' : '↘'} ${escapeHtml(e.subject || '(ohne Betreff)')}</span>
                      <span class="text-mute">${formatDate(e.date)}</span>
                    </li>
                  `).join('')}
                </ul>
                ${kEmails.length > 25 ? `<p class="hint">... und ${kEmails.length - 25} weitere. Vollständig im <a href="#/postfach">Postfach</a>.</p>` : ''}
              `}
              <div class="divider"></div>
              <div id="akte-kunden-dok-host"></div>
            </div>
          </div>
        </div>
      </div>
    `;

    const close = () => render(container);
    container.querySelector('#akte-back').addEventListener('click', close);
    container.querySelector('#akte-edit').addEventListener('click', () => openForm(kunde));
    container.querySelector('#akte-upload-link').addEventListener('click', () => openUploadLinkModal(kunde));
    container.querySelector('#akte-dsgvo').addEventListener('click', () => openDsgvoModal(kunde));
    container.querySelectorAll('.akte-email-row').forEach((row) => {
      row.addEventListener('click', () => {
        const e = kEmails.find((x) => x.id === row.dataset.id);
        if (!e) return;
        openModal({
          title: e.subject || '(ohne Betreff)',
          wide: true,
          bodyHtml: `
            <p class="text-mute">${e.richtung === 'ausgang' ? 'Gesendet' : 'Empfangen'} · ${formatDate(e.date)}${e.projektId ? ` · Projekt: ${escapeHtml(projekteById2[e.projektId]?.titel || '')}` : ''}</p>
            <div class="divider"></div>
            <div style="white-space:pre-wrap">${escapeHtml(e.text || '(kein Textinhalt)')}</div>
          `,
        });
      });
    });
    // Reiter-Umschalter "Details"/"Dokumentation" - nur auf dem Handy sichtbar
    // (siehe app.css @media 760px), auf dem Desktop bleiben beide Spalten wie
    // gehabt komplett sichtbar und die Reiter-Leiste ist ausgeblendet.
    const akteSplit = container.querySelector('.akte-split');
    container.querySelectorAll('.akte-mobile-tabs .tab-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.akte-mobile-tabs .tab-item').forEach((b) => b.classList.toggle('active', b === btn));
        akteSplit.dataset.activeTab = btn.dataset.akteTab;
      });
    });

    renderDokumenteSection(container.querySelector('#akte-kunden-dok-host'), 'kunde', kunde.id, {
      kategorien: KUNDE_DOKUMENT_KATEGORIEN, title: 'Dokumente',
    });

    // Termine/Angebote/Auftragsbestätigungen/Rechnungen direkt aus der
    // Kundenakte anklickbar machen - Termine springen auf den Tag in der
    // Plantafel (wie Termine-Liste), die Dokumente öffnen ihr Formular direkt
    // per Deep-Link (#/angebote/<id> usw.), statt nur zur Liste zu verlinken.
    container.querySelectorAll('tr.akte-row-link[data-href]').forEach((row) => {
      row.style.cursor = 'pointer';
      row.addEventListener('click', () => { window.location.hash = row.dataset.href; });
    });
    container.querySelectorAll('tr.akte-row-link[data-datum]').forEach((row) => {
      row.style.cursor = 'pointer';
      row.addEventListener('click', () => { window.location.hash = `#/plantafel/tag/${row.dataset.datum}`; });
    });

    container.querySelectorAll('.akte-ausgabe-beleg').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const a = kAusgaben.find((x) => x.id === link.dataset.id);
        if (!a?.beleg) return;
        if (a.beleg.url) { window.open(a.beleg.url, '_blank', 'noopener'); return; }
        const url = URL.createObjectURL(a.beleg);
        window.open(url, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      });
    });
    container.querySelectorAll('details.akte-projekt').forEach((det) => {
      let loaded = false;
      det.addEventListener('toggle', () => {
        if (!det.open || loaded) return;
        loaded = true;
        const p = kProjekte.find((x) => x.id === det.dataset.id);
        const host = det.querySelector('.akte-dok-host');
        renderDokumenteSection(host, 'projekt', p.id, {
          title: 'Dokumente',
          berichtContext: { settings: resolveMarkeSettings(settings, markenById[p.markeId]), kunde, projekt: p.titel },
        });
      });
    });
  }

  // Direktsprung auf einen einzelnen Kunden, z.B. aus den Auswertungen
  // (Top-Kunden) per #/kunden/<id> - öffnet die Kundenakte sofort statt nur
  // der Liste.
  const zielKunde = route ? kunden.find((k) => k.id === route) : null;
  if (zielKunde) renderKundenakte(zielKunde);
  else applyFilter();
}
