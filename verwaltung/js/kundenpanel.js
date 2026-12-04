import { getAll, put } from './db.js';
import { escapeHtml, formatDate, formatCurrency, offenerRestbetrag } from './utils.js';
import { openModal } from './ui.js';

/**
 * Leichte Kunden-Schnellansicht als Seiten-Panel (nicht die volle
 * Kundenakte, siehe views/kunden.js renderKundenakte) - öffnet sich, wenn
 * irgendwo in der App (Kundenanfragen/Lead-Pipeline, Projekt-/Auftrags-Akte,
 * Serviceaufträge, ...) ein Kundenname angeklickt wird, OHNE von der
 * aktuellen Liste/dem aktuellen Kanban wegzunavigieren (Dannys Wunsch
 * 4.12.2026: "an der Seite eine Maske ... wo man alles sehen kann vom
 * Kunden"). Lädt bewusst seine eigenen Daten per getAll() statt vom
 * Aufrufer übergebene Listen zu verlangen - einfacher wiederverwendbar an
 * vielen verschiedenen Stellen, Performance-Kosten hier vernachlässigbar
 * (einmaliger Klick, keine Liste).
 *
 * Für die volle Akte (Dokumente, Anlagen, Portal-Zugang, DSGVO, ...) führt
 * ein Button auf #/kunden/<id> - dieser Deep-Link existiert in kunden.js
 * bereits (dort "Direktsprung auf einen einzelnen Kunden").
 */
export async function openKundeInfoPanel(kundeId, { onEdit, zeigeNaechsterSchritt = false, onStatusChanged } = {}) {
  const [kunden, projekte, angebote, rechnungen, termine, kanbanSpalten, kundenStatus] = await Promise.all([
    getAll('kunden'), getAll('projekte'), getAll('angebote'), getAll('rechnungen'), getAll('termine'), getAll('kanbanSpalten'), getAll('kundenStatus'),
  ]);
  const kunde = kunden.find((k) => k.id === kundeId);
  if (!kunde) return;

  const spaltenById = Object.fromEntries(kanbanSpalten.map((s) => [s.id, s]));
  const statusById = Object.fromEntries(kundenStatus.map((s) => [s.id, s]));
  const kProjekte = projekte.filter((p) => p.kundeId === kunde.id).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const offenCount = kProjekte.filter((p) => !spaltenById[p.status]?.geschlossen).length;
  const kAngebote = angebote.filter((a) => a.kundeId === kunde.id);
  const kRechnungen = rechnungen.filter((r) => r.kundeId === kunde.id);
  const offenerBetrag = kRechnungen.filter((r) => r.status === 'offen' || r.status === 'teilbezahlt').reduce((s, r) => s + offenerRestbetrag(r), 0);
  const heute = new Date().toISOString().slice(0, 10);
  const naechsterTermin = termine
    .filter((t) => t.kundeId === kunde.id && (t.start || '') >= heute)
    .sort((a, b) => (a.start || '').localeCompare(b.start || ''))[0];
  const adresse = [kunde.strasse, [kunde.plz, kunde.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');

  // "Nächster Schritt" (nur in der Lead-Pipeline relevant, siehe
  // leadpipeline.js) - die nächste offene (nicht geschlossene) Spalte nach
  // der aktuellen Reihenfolge, als Ein-Klick-Vorschlag zum Weiterschieben.
  // Befindet sich der Kunde bereits in einer geschlossenen Spalte (Verloren),
  // gibt es keinen sinnvollen "nächsten" Schritt mehr.
  const aktuelleSpalte = statusById[kunde.status];
  const offeneSpalten = kundenStatus.filter((s) => !s.geschlossen).sort((a, b) => (a.reihenfolge || 0) - (b.reihenfolge || 0));
  const naechsteSpalte = (zeigeNaechsterSchritt && !aktuelleSpalte?.geschlossen)
    ? offeneSpalten.find((s) => (s.reihenfolge || 0) > (aktuelleSpalte?.reihenfolge || 0))
    : null;

  const { body, modal, close } = openModal({
    title: escapeHtml(kunde.firma),
    panel: true,
    headerExtra: `
      <div style="display:flex;gap:6px;flex-shrink:0;margin-right:8px">
        ${onEdit ? '<button type="button" class="btn btn-sm" id="kpanel-edit">✏️ Bearbeiten</button>' : ''}
        <button type="button" class="btn btn-sm" id="kpanel-akte">📁 Akte öffnen</button>
      </div>
    `,
    bodyHtml: `
      <p class="text-mute" style="margin-top:-8px">${kunde.istPrivatperson ? 'Privatperson' : 'Firmenkunde'}${statusById[kunde.status] ? ' · ' + escapeHtml(statusById[kunde.status].titel) : ''}</p>
      <div class="flex-row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px">
        ${kunde.telefon ? `<a class="btn btn-sm" href="tel:${escapeHtml(kunde.telefon)}">📞 Anrufen</a>` : ''}
        ${kunde.email ? `<a class="btn btn-sm" href="mailto:${escapeHtml(kunde.email)}">✉️ E-Mail</a>` : ''}
        ${adresse ? `<a class="btn btn-sm" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(adresse)}" target="_blank" rel="noopener">🗺️ Route</a>` : ''}
      </div>
      <div class="akte-info-rows">
        ${kunde.ansprechpartner ? `<div class="akte-info-row"><span class="text-mute">Ansprechpartner</span><span>${escapeHtml(kunde.ansprechpartner)}</span></div>` : ''}
        ${kunde.telefon ? `<div class="akte-info-row"><span class="text-mute">Telefon</span><span>${escapeHtml(kunde.telefon)}</span></div>` : ''}
        ${kunde.email ? `<div class="akte-info-row"><span class="text-mute">E-Mail</span><span>${escapeHtml(kunde.email)}</span></div>` : ''}
        ${adresse ? `<div class="akte-info-row"><span class="text-mute">Adresse</span><span>${escapeHtml(adresse)}</span></div>` : ''}
      </div>
      ${zeigeNaechsterSchritt && !aktuelleSpalte?.geschlossen ? `
        <div class="divider"></div>
        <h2 style="font-size:13px;margin:0 0 6px">Nächster Schritt</h2>
        <textarea id="kpanel-naechster-schritt" rows="2" placeholder="z.B. Termin vereinbaren" style="width:100%">${escapeHtml(kunde.naechsterSchritt || '')}</textarea>
        ${naechsteSpalte ? `<button type="button" class="btn btn-sm btn-primary" id="kpanel-schritt-erledigt" style="margin-top:6px">✓ Erledigt → ${escapeHtml(naechsteSpalte.titel)}</button>` : ''}
      ` : ''}
      <div class="divider"></div>
      <h2 style="font-size:13px;margin:0 0 8px">Aufträge &amp; Projekte (${kProjekte.length}, ${offenCount} offen)</h2>
      ${kProjekte.length ? `<ul class="cal-event-list">${kProjekte.slice(0, 5).map((p) => `
        <li class="kpanel-row-link" data-href="#/kunden/${kunde.id}">
          <div><strong>${escapeHtml(p.titel)}</strong><div class="text-mute">${formatDate(p.start)}</div></div>
          <span class="badge" style="background:${escapeHtml(spaltenById[p.status]?.farbe || 'var(--border)')}22;color:${escapeHtml(spaltenById[p.status]?.farbe || 'var(--text)')}">${escapeHtml(spaltenById[p.status]?.titel || p.status || '')}</span>
        </li>
      `).join('')}</ul>${kProjekte.length > 5 ? `<p class="text-mute">... und ${kProjekte.length - 5} weitere – in der Akte einsehbar.</p>` : ''}` : '<p class="text-mute">Keine Aufträge/Projekte.</p>'}
      <div class="divider"></div>
      <div class="kpi-grid" style="grid-template-columns:repeat(2,1fr)">
        <div class="kpi-card"><div class="kpi-value">${kAngebote.length}</div><div class="kpi-label">Angebote</div></div>
        <div class="kpi-card ${offenerBetrag > 0 ? 'kpi-warn' : ''}"><div class="kpi-value">${formatCurrency(offenerBetrag)}</div><div class="kpi-label">Offener Betrag</div></div>
      </div>
      ${naechsterTermin ? `<p class="hint">📅 Nächster Termin: ${formatDate(naechsterTermin.start)}${naechsterTermin.titel ? ' – ' + escapeHtml(naechsterTermin.titel) : ''}</p>` : ''}
      ${kunde.notizen ? `<div class="divider"></div><h2 style="font-size:13px;margin:0 0 6px">Notizen</h2><p class="text-mute" style="white-space:pre-wrap">${escapeHtml(kunde.notizen)}</p>` : ''}
    `,
  });

  body.querySelectorAll('.kpanel-row-link').forEach((rowEl) => {
    rowEl.addEventListener('click', () => { close(); window.location.hash = rowEl.dataset.href; });
  });
  modal.querySelector('#kpanel-akte')?.addEventListener('click', () => {
    close();
    window.location.hash = `#/kunden/${kunde.id}`;
  });
  modal.querySelector('#kpanel-edit')?.addEventListener('click', () => {
    close();
    onEdit(kunde);
  });
  modal.querySelector('#kpanel-naechster-schritt')?.addEventListener('change', async (e) => {
    await put('kunden', { ...kunde, naechsterSchritt: e.target.value });
  });
  modal.querySelector('#kpanel-schritt-erledigt')?.addEventListener('click', async () => {
    await put('kunden', { ...kunde, status: naechsteSpalte.id, naechsterSchritt: '' });
    close();
    if (onStatusChanged) onStatusChanged();
  });
}
