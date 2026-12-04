import { getAll, put, remove } from '../db.js';
import { uid, escapeHtml, toast, openTerminMitVorbelegung, farbeAusText, formatDate, openDokumentMitVorbelegung } from '../utils.js';
import { openModal, confirmDelete, mountKundePicker, openKundeSchnellanlage } from '../ui.js';
import { openStatusManager } from '../statusManager.js';
import { verschiebeProjektReferenzen } from '../projektMerge.js';

const SPALTEN_FARBEN = ['#2b7fd6', '#1f8a4c', '#f0a020', '#8e44ad', '#c0392b', '#14b8a6', '#e91e8c', '#6b7280'];

export async function render(container) {
  let [projekte, kunden, mitarbeiter, spalten, marken] = await Promise.all([
    getAll('projekte'), getAll('kunden'), getAll('mitarbeiter'), getAll('kanbanSpalten'), getAll('marken'),
  ]);
  spalten.sort((a, b) => a.reihenfolge - b.reihenfolge);
  const kundenById = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const mitarbeiterById = Object.fromEntries(mitarbeiter.map((m) => [m.id, m]));
  const markenById = Object.fromEntries(marken.map((m) => [m.id, m]));

  container.innerHTML = `
    <div class="view-header">
      <h1>Kanban</h1>
      <div class="actions">
        <button class="btn" id="btn-duplikate-pruefen">🔍 Doppelte Anfragen prüfen</button>
        <button class="btn" id="btn-status-manage">⚙️ Status verwalten</button>
        <button class="btn" id="btn-new-col">+ Spalte</button>
        <button class="btn btn-primary" id="btn-new-card">+ Neues Projekt</button>
      </div>
    </div>
    <div class="kanban-board" id="board"></div>
  `;
  const board = container.querySelector('#board');
  const eingeklapptExpandedIds = new Set();

  function spalteVollHtml(s, { collapseButton } = {}) {
    const cards = projekte.filter((p) => p.status === s.id);
    return `
      <div class="kanban-col" data-col="${s.id}" style="--col-color:${farbeAusText(s.id, SPALTEN_FARBEN)}">
        <div class="kanban-col-header">
          <span class="col-title"><span class="col-dot"></span>${escapeHtml(s.titel)}</span>
          <span class="flex-row" style="gap:6px;align-items:center">
            <span class="count">${cards.length}</span>
            ${collapseButton ? `<button type="button" class="btn-collapse-col" data-collapse-col="${s.id}" title="Spalte einklappen">»</button>` : ''}
          </span>
        </div>
        <div class="kanban-cards" data-col-body="${s.id}">
          ${cards.map((p) => `
            <div class="kanban-card" draggable="true" data-id="${p.id}" style="border-left-color:${escapeHtml(p.farbe || 'var(--accent)')}">
              ${p.autoErstellt ? '<span class="badge badge-accent" style="display:block;width:fit-content;margin-bottom:4px">🆕 Neue Anfrage</span>' : ''}
              ${marken.length > 0 && p.markeId && markenById[p.markeId] ? `<span class="badge" style="display:block;width:fit-content;margin-bottom:4px">🏷️ ${escapeHtml(markenById[p.markeId].name)}</span>` : ''}
              <div class="title">${escapeHtml(p.titel)}</div>
              <div class="meta">${escapeHtml(kundenById[p.kundeId]?.firma || '')}</div>
              ${p.mitarbeiterIds?.length ? `<div class="meta">${p.mitarbeiterIds.map((id) => escapeHtml(mitarbeiterById[id]?.name || '')).filter(Boolean).join(', ')}</div>` : ''}
              <div class="card-quick-actions">
                <button type="button" class="btn btn-sm card-quick-action" data-id="${p.id}" data-action="angebote" title="Angebot erstellen">📄</button>
                <button type="button" class="btn btn-sm card-quick-action" data-id="${p.id}" data-action="rechnungen" title="Rechnung erstellen">🧾</button>
                <button type="button" class="btn btn-sm card-quick-action" data-id="${p.id}" data-action="auftragsbestaetigung" title="Auftragsbestätigung erstellen">✅</button>
              </div>
              <select class="card-move" data-id="${p.id}" title="Spalte wechseln (auch per Ziehen möglich)">
                ${spalten.map((s2) => `<option value="${s2.id}" ${s2.id === p.status ? 'selected' : ''}>${escapeHtml(s2.titel)}</option>`).join('')}
              </select>
            </div>
          `).join('')}
        </div>
        <div class="flex-row" style="margin-top:6px">
          <button class="btn btn-sm btn-ghost btn-rename" data-col="${s.id}">Umbenennen</button>
          <button class="btn btn-sm btn-ghost btn-del-col" data-col="${s.id}">Löschen</button>
        </div>
      </div>
    `;
  }

  function spalteEingeklapptHtml(s) {
    const count = projekte.filter((p) => p.status === s.id).length;
    return `
      <button type="button" class="kanban-col-collapsed" data-expand-col="${s.id}" style="--col-color:${farbeAusText(s.id, SPALTEN_FARBEN)}" title="${escapeHtml(s.titel)} aufklappen">
        <span class="count">${count}</span>
        <span class="collapsed-label">${escapeHtml(s.titel)}</span>
      </button>
    `;
  }

  function renderBoard() {
    // Geschlossene Status (Abgeschlossen/Storniert - s.geschlossen) werden
    // als schmale Leiste eingeklappt dargestellt statt als volle Spalte
    // (Dannys Wunsch 4.12.2026, nach Vorbild eines anderen Tools) - außer
    // der Nutzer hat sie in dieser Sitzung bereits aufgeklappt.
    const offeneSpalten = spalten.filter((s) => !s.geschlossen);
    const geschlosseneSpalten = spalten.filter((s) => s.geschlossen);
    board.innerHTML = offeneSpalten.map((s) => spalteVollHtml(s)).join('')
      + geschlosseneSpalten.map((s) => (eingeklapptExpandedIds.has(s.id) ? spalteVollHtml(s, { collapseButton: true }) : spalteEingeklapptHtml(s))).join('')
      + `
      <div class="kanban-col kanban-add-col">
        <button class="btn" id="btn-new-col-inline" style="width:100%">+ Spalte hinzufügen</button>
      </div>
    `;

    board.querySelectorAll('[data-expand-col]').forEach((btn) => {
      btn.addEventListener('click', () => { eingeklapptExpandedIds.add(btn.dataset.expandCol); renderBoard(); });
    });
    board.querySelectorAll('[data-collapse-col]').forEach((btn) => {
      btn.addEventListener('click', () => { eingeklapptExpandedIds.delete(btn.dataset.collapseCol); renderBoard(); });
    });
    board.querySelectorAll('.kanban-col-collapsed').forEach((el) => {
      el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drag-over'); });
      el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
      el.addEventListener('drop', async (e) => {
        e.preventDefault();
        el.classList.remove('drag-over');
        const id = e.dataTransfer.getData('text/plain');
        const projekt = projekte.find((p) => p.id === id);
        const newStatus = el.dataset.expandCol;
        if (!projekt || !newStatus || projekt.status === newStatus) return;
        projekt.status = newStatus;
        await put('projekte', projekt);
        renderBoard();
      });
    });

    board.querySelectorAll('.kanban-card').forEach((card) => {
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', card.dataset.id);
        setTimeout(() => card.classList.add('dragging'), 0);
      });
      card.addEventListener('dragend', () => card.classList.remove('dragging'));
      card.addEventListener('click', async (e) => {
        if (e.target.closest('.card-move') || e.target.closest('.card-quick-action')) return;
        const p = projekte.find((p) => p.id === card.dataset.id);
        if (p?.autoErstellt) {
          p.autoErstellt = false;
          await put('projekte', p);
          renderBoard();
        }
        openCardForm(p);
      });
    });

    board.querySelectorAll('.card-move').forEach((select) => {
      select.addEventListener('click', (e) => e.stopPropagation());
      select.addEventListener('change', async (e) => {
        e.stopPropagation();
        const projekt = projekte.find((p) => p.id === select.dataset.id);
        if (!projekt) return;
        projekt.status = select.value;
        await put('projekte', projekt);
        renderBoard();
      });
    });

    board.querySelectorAll('.card-quick-action').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const projekt = projekte.find((p) => p.id === btn.dataset.id);
        if (projekt) openDokumentMitVorbelegung(btn.dataset.action, { kundeId: projekt.kundeId || '', projektId: projekt.id });
      });
    });

    board.querySelectorAll('.kanban-col').forEach((col) => {
      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.classList.add('drag-over');
      });
      col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
      col.addEventListener('drop', async (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        const id = e.dataTransfer.getData('text/plain');
        const projekt = projekte.find((p) => p.id === id);
        const newStatus = col.dataset.col;
        if (!projekt || !newStatus || projekt.status === newStatus) return;
        projekt.status = newStatus;
        await put('projekte', projekt);
        renderBoard();
      });
    });

    board.querySelectorAll('.btn-rename').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const s = spalten.find((x) => x.id === btn.dataset.col);
        const name = window.prompt('Spaltenname', s.titel);
        if (!name) return;
        s.titel = name.trim();
        await put('kanbanSpalten', s);
        renderBoard();
      });
    });
    board.querySelectorAll('.btn-del-col').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const s = spalten.find((x) => x.id === btn.dataset.col);
        const inUse = projekte.some((p) => p.status === s.id);
        if (inUse) {
          toast('Spalte enthält noch Projekte – erst verschieben', 'danger');
          return;
        }
        if (!confirmDelete(`Spalte "${s.titel}" wirklich löschen?`)) return;
        await remove('kanbanSpalten', s.id);
        spalten = spalten.filter((x) => x.id !== s.id);
        renderBoard();
      });
    });

    const addColBtn = board.querySelector('#btn-new-col-inline');
    if (addColBtn) addColBtn.addEventListener('click', addColumn);
  }

  async function addColumn() {
    const name = window.prompt('Name der neuen Spalte');
    if (!name) return;
    const s = { id: uid(), titel: name.trim(), reihenfolge: spalten.length };
    await put('kanbanSpalten', s);
    spalten.push(s);
    renderBoard();
  }
  container.querySelector('#btn-new-col').addEventListener('click', addColumn);
  container.querySelector('#btn-new-card').addEventListener('click', () => openCardForm());
  container.querySelector('#btn-status-manage').addEventListener('click', () => {
    openStatusManager({
      title: 'Projekt-Status verwalten',
      store: 'kanbanSpalten',
      items: spalten,
      zeigeGeschlossen: true,
      canDelete: (it) => !projekte.some((p) => p.status === it.id),
      onChange: () => render(container),
    });
  });
  container.querySelector('#btn-duplikate-pruefen').addEventListener('click', openDuplikatePruefenModal);

  function openDuplikatePruefenModal() {
    const gruppenMap = new Map();
    for (const p of projekte) {
      if (!p.kundeId) continue;
      if (!gruppenMap.has(p.kundeId)) gruppenMap.set(p.kundeId, []);
      gruppenMap.get(p.kundeId).push(p);
    }
    const gruppen = [...gruppenMap.entries()]
      .filter(([, liste]) => liste.length > 1)
      .map(([kundeId, liste]) => ({ kundeId, liste: liste.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')) }));

    const { body, close } = openModal({
      title: `Mögliche doppelte Projekte (${gruppen.length} Kunde${gruppen.length === 1 ? '' : 'n'} mit mehreren Projekten)`,
      wide: true,
      bodyHtml: `
        <p class="hint">Häufigste Ursache: derselbe Kunde schreibt mehrfach zum selben Anliegen, wodurch bei jeder Anfrage ein neues Projekt entsteht. Prüfe pro Gruppe, ob es sich wirklich um dasselbe Anliegen handelt, bevor du zusammenlegst - unterschiedliche Aufträge desselben Kunden sollten getrennt bleiben.</p>
        ${gruppen.length === 0 ? '<p class="text-mute">Keine Kunden mit mehreren Projekten gefunden.</p>' : gruppen.map((g, gi) => `
          <div class="card" style="margin-bottom:12px">
            <strong>${escapeHtml(kundenById[g.kundeId]?.firma || '(unbekannter Kunde)')}</strong>
            <span class="text-mute"> · ${g.liste.length} Projekte</span>
            <ul class="cal-event-list" style="margin-top:8px">
              ${g.liste.map((p, pi) => `
                <li>
                  <label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer">
                    <input type="radio" name="keep-${gi}" value="${p.id}" ${pi === 0 ? 'checked' : ''} style="margin-top:3px">
                    <span>
                      <strong>${escapeHtml(p.titel)}</strong> <span class="text-mute">(angelegt ${p.createdAt ? formatDate(p.createdAt) : 'unbekannt'})</span><br>
                      <span class="text-mute" style="white-space:pre-wrap">${escapeHtml((p.beschreibung || '').slice(0, 200))}</span>
                    </span>
                  </label>
                </li>
              `).join('')}
            </ul>
            <p class="hint" style="margin:4px 0 8px">Ausgewähltes Projekt (Radiobutton) bleibt bestehen, alle anderen dieser Gruppe werden hineingelegt (Beschreibungen zusammengeführt, Termine/Aufgaben/Angebote/Rechnungen/etc. umgehängt) und danach in den Papierkorb verschoben.</p>
            <button type="button" class="btn btn-sm btn-primary btn-merge-gruppe" data-gi="${gi}">In ausgewähltes Projekt zusammenlegen</button>
          </div>
        `).join('')}
      `,
    });

    body.querySelectorAll('.btn-merge-gruppe').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const gi = Number(btn.dataset.gi);
        const gruppe = gruppen[gi];
        const behaltenId = body.querySelector(`input[name="keep-${gi}"]:checked`)?.value;
        if (!behaltenId) return;
        const behalten = gruppe.liste.find((p) => p.id === behaltenId);
        const rest = gruppe.liste.filter((p) => p.id !== behaltenId);
        if (rest.length === 0) return;
        if (!confirmDelete(`${rest.length} Projekt(e) in "${behalten.titel}" zusammenlegen? Alle zugehörigen Termine/Aufgaben/Angebote/Rechnungen/Ausgaben/Dokumente werden umgehängt, die übrigen Projekte danach in den Papierkorb verschoben.`)) return;
        btn.disabled = true;
        btn.textContent = 'Wird zusammengelegt …';
        try {
          let aktuellBehalten = behalten;
          for (const p of rest) {
            await verschiebeProjektReferenzen(p.id, behaltenId);
            aktuellBehalten = {
              ...aktuellBehalten,
              beschreibung: [aktuellBehalten.beschreibung, `--- Zusammengelegt aus "${p.titel}" ---\n${p.beschreibung || ''}`.trim()].filter(Boolean).join('\n\n'),
            };
            await put('projekte', aktuellBehalten);
            await remove('projekte', p.id);
          }
          toast(`${rest.length} Projekt(e) zusammengelegt`, 'success');
          close();
          render(container);
        } catch (err) {
          toast(err.message || 'Zusammenlegen fehlgeschlagen', 'danger');
          btn.disabled = false;
          btn.textContent = 'In ausgewähltes Projekt zusammenlegen';
        }
      });
    });
  }

  function openCardForm(p) {
    const isEdit = !!p;
    const data = p || { id: uid(), titel: '', kundeId: '', status: spalten[0]?.id || '', beschreibung: '', start: '', ende: '', mitarbeiterIds: [], farbe: '', bereich: 'projekt', createdAt: new Date().toISOString() };
    const { body, close } = openModal({
      title: isEdit ? 'Projekt bearbeiten' : 'Neues Projekt',
      bodyHtml: `
        <form id="card-form">
          <div class="form-grid">
            <div class="field col-span-2"><label>Titel *</label><input name="titel" required value="${escapeHtml(data.titel)}"></div>
            <div class="field"><label>Kunde</label>
              <div class="flex-row" style="gap:6px;align-items:flex-start">
                <div id="f-kunde-host" style="flex:1"></div>
                <button type="button" class="btn btn-sm" id="btn-card-kunde-bearbeiten" title="Daten des ausgewählten Kunden ergänzen (z.B. Adresse)" ${data.kundeId ? '' : 'hidden'}>✏️</button>
              </div>
            </div>
            <div class="field"><label>Status</label>
              <select name="status">${spalten.map((s) => `<option value="${s.id}" ${s.id === data.status ? 'selected' : ''}>${escapeHtml(s.titel)}</option>`).join('')}</select>
            </div>
            <div class="field"><label>Farbe</label><input type="color" name="farbe" value="${escapeHtml(data.farbe || '#2b7fd6')}"></div>
            <div class="field col-span-2"><label>Beschreibung</label><textarea name="beschreibung">${escapeHtml(data.beschreibung || '')}</textarea></div>
          </div>
          <div class="modal-actions">
            ${isEdit ? '<button type="button" class="btn btn-danger" id="btn-delete">Löschen</button>' : ''}
            ${isEdit ? '<button type="button" class="btn" id="btn-neuer-termin">📅 + Termin</button>' : ''}
            ${isEdit ? '<button type="button" class="btn" id="btn-neues-angebot">📄 + Angebot</button>' : ''}
            ${isEdit ? '<button type="button" class="btn" id="btn-neue-rechnung">🧾 + Rechnung</button>' : ''}
            ${isEdit ? '<button type="button" class="btn" id="btn-neue-ab">✅ + Auftragsbestätigung</button>' : ''}
            <span class="spacer"></span>
            <button type="button" class="btn" id="btn-cancel">Abbrechen</button>
            <button type="submit" class="btn btn-primary">Speichern</button>
          </div>
        </form>
      `,
    });
    body.querySelector('#btn-cancel').addEventListener('click', close);
    const bearbeitenBtn = body.querySelector('#btn-card-kunde-bearbeiten');
    const kundePicker = mountKundePicker(body.querySelector('#f-kunde-host'), {
      kunden, kundenById, selectedId: data.kundeId,
      onChange: (kundeId) => { bearbeitenBtn.hidden = !kundeId; },
    });
    bearbeitenBtn.addEventListener('click', () => {
      const bestehenderKunde = kundenById[kundePicker.getValue()];
      if (!bestehenderKunde) return;
      openKundeSchnellanlage({
        kunde: bestehenderKunde,
        onUpdated: (aktualisierterKunde) => {
          const idx = kunden.findIndex((k) => k.id === aktualisierterKunde.id);
          if (idx !== -1) kunden[idx] = aktualisierterKunde;
          kundenById[aktualisierterKunde.id] = aktualisierterKunde;
          kundePicker.setValue(kundePicker.getValue());
        },
      });
    });
    if (isEdit) {
      body.querySelector('#btn-delete').addEventListener('click', async () => {
        if (!confirmDelete(`Projekt "${data.titel}" in den Papierkorb verschieben?`)) return;
        await remove('projekte', data.id);
        toast('Projekt in den Papierkorb verschoben');
        close();
        render(container);
      });
      body.querySelector('#btn-neuer-termin').addEventListener('click', () => {
        const kunde = kundenById[kundePicker.getValue()];
        const prefill = {
          titel: data.titel, kundeId: kunde?.id || '', projektId: data.id,
          ort: kunde ? [kunde.strasse, kunde.plz, kunde.ort].filter((s) => s && s.trim()).join(', ') : '',
        };
        close();
        openTerminMitVorbelegung(prefill);
      });
      const dokumentPrefill = () => ({ kundeId: kundePicker.getValue() || '', projektId: data.id });
      body.querySelector('#btn-neues-angebot').addEventListener('click', () => { close(); openDokumentMitVorbelegung('angebote', dokumentPrefill()); });
      body.querySelector('#btn-neue-rechnung').addEventListener('click', () => { close(); openDokumentMitVorbelegung('rechnungen', dokumentPrefill()); });
      body.querySelector('#btn-neue-ab').addEventListener('click', () => { close(); openDokumentMitVorbelegung('auftragsbestaetigung', dokumentPrefill()); });
    }
    body.querySelector('#card-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = { ...data };
      for (const key of ['titel', 'kundeId', 'status', 'beschreibung', 'farbe']) {
        updated[key] = (fd.get(key) || '').toString().trim();
      }
      if (!updated.titel) return;
      await put('projekte', updated);
      toast(isEdit ? 'Projekt aktualisiert' : 'Projekt angelegt', 'success');
      close();
      render(container);
    });
  }

  renderBoard();
}
