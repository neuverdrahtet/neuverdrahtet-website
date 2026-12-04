import { el, escapeHtml, debounce, uid, toast, farbeAusText, nextDailyNummer } from './utils.js';
import { searchAddress } from './geocode.js';
import { put, getAll, getSettings, setSettings } from './db.js';
import { findeLieferantFuerHaendler } from './mahnungAbgleich.js';

// Seitliches Ausblenden (Mask-Gradient) für horizontal scrollbare Container
// (Tabellen, Positionstabellen, Plantafel-Gantt, Tag-Kalender, Kanban) - macht
// auf schmalen Bildschirmen (Handy/Tablet) sichtbar, dass noch mehr Inhalt
// links/rechts liegt, statt dass der Inhalt einfach kommentarlos am
// Bildschirmrand abgeschnitten wirkt.
const SCROLL_FADE_SELECTOR = '#table-host, .tag-cal, #pos-host, .plantafel-grid, .kanban-board';

function updateScrollFade(elem) {
  const canLeft = elem.scrollLeft > 4;
  const canRight = elem.scrollLeft < elem.scrollWidth - elem.clientWidth - 4;
  elem.classList.toggle('can-scroll-left', canLeft);
  elem.classList.toggle('can-scroll-right', canRight);
}

function wireOne(elem) {
  if (elem.dataset.scrollFadeWired) { updateScrollFade(elem); return; }
  elem.dataset.scrollFadeWired = '1';
  elem.classList.add('scroll-x-fade');
  updateScrollFade(elem);
  elem.addEventListener('scroll', () => updateScrollFade(elem), { passive: true });
}

let scrollFadeObserver = null;

/**
 * Verdrahtet alle aktuell vorhandenen Treffer UND beobachtet den Container
 * dauerhaft weiter (MutationObserver) - viele Ansichten (Plantafel-Woche,
 * Kanban, Positionstabelle) ersetzen ihren Inhalt bei Filter-/Navigations-
 * Interaktionen per innerHTML, ohne dass die Route wechselt; ein einmaliges
 * Verdrahten würde solche neu eingefügten Elemente sonst verpassen. Wird
 * einmalig beim App-Start auf document.body aufgerufen (main.js boot()) -
 * nicht pro Routenwechsel, da Modals (z.B. die Positionstabelle im Angebots-
 * /Rechnungsformular) außerhalb des Routen-Containers direkt an <body>
 * hängen und so sonst nicht erfasst würden.
 */
export function wireScrollFades(root = document) {
  if (scrollFadeObserver) scrollFadeObserver.disconnect();
  const wireAll = () => root.querySelectorAll(SCROLL_FADE_SELECTOR).forEach(wireOne);
  wireAll();
  scrollFadeObserver = new MutationObserver(wireAll);
  // attributes/attributeFilter zusätzlich zu childList: fängt auch den Fall
  // ab, dass ein Container (z.B. die Tag-Ansicht der Plantafel) erst per
  // hidden/class-Wechsel sichtbar wird, ohne dass dabei Kindknoten neu
  // eingefügt werden - sonst bliebe die Breite beim ersten Verdrahten auf 0
  // hängen (Element war zu dem Zeitpunkt noch unsichtbar).
  scrollFadeObserver.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
}

/**
 * Hängt eine Adress-Autovervollständigung an ein Text-Input: bei Eingabe
 * (ab 3 Zeichen, debounced) werden Vorschläge über die freie Nominatim-Suche
 * geladen und als Dropdown darunter angezeigt. Klick auf einen Vorschlag ruft
 * onSelect({ label, strasse, plz, ort, lat, lng }) auf.
 */
export function attachAddressSearch(inputEl, onSelect) {
  const parent = inputEl.parentElement;
  if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
  const dropdown = el('<div class="address-search-dropdown" hidden></div>');
  parent.appendChild(dropdown);

  const runSearch = debounce(async () => {
    const q = inputEl.value.trim();
    if (q.length < 3) { dropdown.hidden = true; return; }
    let results = [];
    try {
      results = await searchAddress(q);
    } catch {
      dropdown.hidden = true;
      return;
    }
    if (!results.length) { dropdown.hidden = true; return; }
    dropdown.innerHTML = results.map((r, i) => `<div class="address-search-item" data-i="${i}">${escapeHtml(r.label)}</div>`).join('');
    dropdown.hidden = false;
    dropdown.querySelectorAll('.address-search-item').forEach((item) => {
      // mousedown statt click, damit der Vorschlag ausgewählt wird, bevor
      // der "blur"-Handler des Inputs das Dropdown schon wieder versteckt.
      item.addEventListener('mousedown', (e) => {
        e.preventDefault();
        onSelect(results[Number(item.dataset.i)]);
        dropdown.hidden = true;
      });
    });
  }, 500);

  inputEl.addEventListener('input', runSearch);
  inputEl.addEventListener('blur', () => { setTimeout(() => { dropdown.hidden = true; }, 150); });
}

// Alle aktuell offenen Modals (Stack statt reinem Zähler, damit closeAllModals()
// unten jedes einzeln sauber über seine eigene close()/onClose()-Logik schließen
// kann, statt nur den Backdrop pauschal aus dem DOM zu reißen).
let openModals = [];

export function openModal({ title, bodyHtml, wide = false, fullscreen = false, panel = false, onClose, headerExtra = '' } = {}) {
  const backdrop = el(`<div class="modal-backdrop ${fullscreen ? 'modal-backdrop-fullscreen' : ''} ${panel ? 'modal-backdrop-panel' : ''}"></div>`);
  const modal = el(`<div class="modal ${wide ? 'modal-wide' : ''} ${fullscreen ? 'modal-fullscreen' : ''} ${panel ? 'modal-panel' : ''}">
    <div class="modal-header">
      <h2>${title}</h2>
      ${headerExtra}
      <button type="button" class="modal-close" aria-label="Schließen">&times;</button>
    </div>
    <div class="modal-body"></div>
  </div>`);
  modal.querySelector('.modal-body').innerHTML = bodyHtml;
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);

  // Ohne diese Sperre bleibt die Hintergrundseite hinter dem Modal weiter
  // scrollbar - auf iOS Safari kann das dazu führen, dass beim Scrollen im
  // Modal (oder mit dem Finger knapp daneben) die Hintergrundseite sichtbar
  // "durchscheint" (gemeldeter Bug: Formular + darunterliegende Liste
  // gleichzeitig lesbar). Stack statt einfachem Flag, da Modals
  // verschachtelt geöffnet werden (z.B. der Kalkulator im Katalog-Formular,
  // oder der Angebotsrechner im Angebot-Formular).
  if (openModals.length === 0) document.body.classList.add('modal-open');

  // Zwei gestapelte position:fixed-Backdrops mit jeweils eigenem Scroll
  // (overflow-y:auto) können sich sonst beim Scrollen im obersten Modal
  // sichtbar überlagern/durchmischen (derselbe Effekt wie oben, hier
  // zwischen zwei Modals statt Modal+Basisseite) - das vorherige Backdrop
  // deshalb ausblenden, solange dieses hier offen ist.
  const previous = openModals[openModals.length - 1];
  if (previous) previous.backdrop.style.display = 'none';

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    backdrop.remove();
    document.removeEventListener('keydown', onKey);
    openModals = openModals.filter((m) => m.close !== close);
    if (previous) previous.backdrop.style.display = '';
    if (openModals.length === 0) document.body.classList.remove('modal-open');
    if (onClose) onClose();
  }
  openModals.push({ close, backdrop });
  function onKey(e) {
    if (e.key === 'Escape') close();
  }
  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  modal.querySelector('.modal-close').addEventListener('click', close);

  return { backdrop, modal, body: modal.querySelector('.modal-body'), close };
}

// Schließt alle offenen Modals (inkl. verschachtelter) über ihre jeweils
// eigene close()-Funktion - vom Router bei jedem Routenwechsel aufgerufen,
// damit ein offen gebliebenes Formular nicht als Karteileiche über der
// nächsten Ansicht hängen bleibt, wenn man während der Bearbeitung z.B.
// über die Seitenleiste wegnavigiert.
export function closeAllModals() {
  [...openModals].forEach((m) => m.close());
}

export function confirmDelete(msg = 'Wirklich löschen?') {
  return window.confirm(msg);
}

/**
 * Ladebalken für Datei-Uploads (Fotos/Dokumente/Berichte/Material) - macht
 * sichtbar, dass ein Vorgang noch läuft, statt dass der Nutzer bei einer
 * langsamen Verbindung nur eine reglose Seite sieht und ggf. mehrfach
 * klickt. `setProgress(pct)` für echten Fortschritt (z.B. "Datei X von Y"
 * bei mehreren Dateien in einer Schleife); ohne bekannten Fortschritt
 * `indeterminate: true` übergeben - zeigt eine wandernde Animation statt
 * einer festen Prozentzahl.
 */
export function mountProgressBar(host, { indeterminate = false, label = '' } = {}) {
  const wrap = el(`
    <div class="progress-wrap">
      ${label ? `<div class="progress-label">${escapeHtml(label)}</div>` : ''}
      <div class="progress-bar ${indeterminate ? 'is-indeterminate' : ''}"><div class="progress-bar-fill" style="width:${indeterminate ? '40' : '0'}%"></div></div>
    </div>
  `);
  host.appendChild(wrap);
  return {
    setProgress: (pct) => {
      wrap.querySelector('.progress-bar').classList.remove('is-indeterminate');
      wrap.querySelector('.progress-bar-fill').style.width = `${Math.max(0, Math.min(100, pct))}%`;
    },
    setLabel: (text) => {
      let labelEl = wrap.querySelector('.progress-label');
      if (!labelEl) {
        labelEl = el('<div class="progress-label"></div>');
        wrap.insertBefore(labelEl, wrap.firstChild);
      }
      labelEl.textContent = text;
    },
    remove: () => wrap.remove(),
  };
}

/**
 * Chip-Auswahl (ToolTime-Stil) als Ersatz für ein natives <select>: zeigt den
 * gewählten Eintrag als Chip (Icon + fett + X zum Entfernen) bzw. einen
 * leeren "+ Platzhalter"-Button, wenn nichts gewählt ist. Klick auf den Chip
 * (außerhalb des X) öffnet ein Modal mit Suchfeld zum Auswählen. Rendert
 * zusätzlich ein verstecktes <input type="hidden" name="..."> ins host-Element,
 * damit FormData(form) und bestehende `[name="..."]`-Selektoren unverändert
 * funktionieren - inkl. eines synthetischen 'change'-Events bei jeder
 * Änderung, damit vorhandene change-Listener (z.B. Abschlags-Neuberechnung)
 * weiterlaufen, ohne dass Aufrufer wissen müssen, dass hier kein <select> mehr
 * steckt.
 */
export function mountChipPicker(host, { name, icon = '📄', title = 'Auswählen', placeholder = '– wählen –', items = [], selectedId = '', itemLabel, itemSub, onChange, disabled = false, onCreateNew, createNewLabel = '+ Neu anlegen' } = {}) {
  let list = items;
  let currentId = selectedId || '';

  host.innerHTML = '';
  const hidden = document.createElement('input');
  hidden.type = 'hidden';
  hidden.name = name;
  hidden.value = currentId;
  host.appendChild(hidden);

  const box = el(`<div class="chip-picker ${disabled ? 'chip-picker-disabled' : ''}"></div>`);
  host.appendChild(box);

  function findItem(id) { return list.find((it) => String(it.id) === String(id)); }

  function renderBox() {
    const it = currentId ? findItem(currentId) : null;
    if (it) {
      box.innerHTML = `
        <span class="chip-picker-icon">${icon}</span>
        <span class="chip-picker-label">${escapeHtml(itemLabel(it))}</span>
        ${!disabled ? '<button type="button" class="chip-picker-clear" aria-label="Entfernen">&times;</button>' : ''}
      `;
    } else {
      box.innerHTML = `
        <span class="chip-picker-icon chip-picker-icon-empty">${icon}</span>
        <span class="chip-picker-placeholder">${escapeHtml(placeholder)}</span>
      `;
    }
  }
  renderBox();

  function setValue(id, { silent = false } = {}) {
    currentId = id || '';
    hidden.value = currentId;
    renderBox();
    if (!silent) {
      hidden.dispatchEvent(new Event('change', { bubbles: true }));
      if (onChange) onChange(currentId);
    }
  }

  function openPicker() {
    const modal = openModal({
      title,
      bodyHtml: `
        <input type="text" class="chip-picker-search" placeholder="Suchen…" autocomplete="off">
        ${onCreateNew ? `<button type="button" class="btn btn-sm" id="chip-picker-create" style="margin-top:8px">${escapeHtml(createNewLabel)}</button>` : ''}
        <div class="chip-picker-results"></div>
      `,
    });
    const searchInput = modal.body.querySelector('.chip-picker-search');
    const results = modal.body.querySelector('.chip-picker-results');
    if (onCreateNew) {
      modal.body.querySelector('#chip-picker-create').addEventListener('click', async () => {
        const neu = await onCreateNew();
        if (neu) {
          list = [...list, neu];
          setValue(neu.id);
          modal.close();
        }
      });
    }
    function renderResults() {
      const q = searchInput.value.trim().toLowerCase();
      const filtered = q ? list.filter((it) => itemLabel(it).toLowerCase().includes(q) || (itemSub && itemSub(it) || '').toLowerCase().includes(q)) : list;
      if (!filtered.length) {
        results.innerHTML = '<div class="chip-picker-empty">Keine Treffer</div>';
        return;
      }
      results.innerHTML = filtered.map((it) => `
        <div class="chip-picker-result ${String(it.id) === String(currentId) ? 'is-selected' : ''}" data-id="${it.id}">
          <span class="chip-picker-result-label">${escapeHtml(itemLabel(it))}</span>
          ${itemSub ? `<span class="chip-picker-result-sub">${escapeHtml(itemSub(it) || '')}</span>` : ''}
        </div>
      `).join('');
      results.querySelectorAll('.chip-picker-result').forEach((row) => {
        row.addEventListener('click', () => {
          setValue(row.dataset.id);
          modal.close();
        });
      });
    }
    renderResults();
    searchInput.addEventListener('input', renderResults);
    searchInput.focus();
  }

  box.addEventListener('click', (e) => {
    if (disabled) return;
    if (e.target.closest('.chip-picker-clear')) {
      e.stopPropagation();
      setValue('');
      return;
    }
    openPicker();
  });

  return {
    getValue: () => currentId,
    setValue,
    setItems: (newItems) => { list = newItems; renderBox(); },
  };
}

const KUNDE_SCHNELL_FARBEN = ['#6b7280', '#2b7fd6', '#1f8a4c', '#f0a020', '#8e44ad', '#c0392b', '#14b8a6', '#e91e8c'];

/**
 * Schlankes "Neuer Kunde"-Formular für die Schnellanlage aus anderen
 * Dialogen heraus (Kanban/Projekt-Formular, Kunde-Auswahl bei Angebot/
 * Rechnung/Auftragsbestätigung) - damit man dafür nicht erst zur
 * Kunden-Ansicht wechseln muss. Legt nur die Kernfelder an; alles Weitere
 * (Notizen, Kundennummer usw.) lässt sich danach wie gewohnt in der
 * Kunden-Ansicht ergänzen. `onCreated(neuerKunde)` wird nach dem Anlegen
 * aufgerufen - der Aufrufer ist dafür zuständig, den neuen Kunden in seine
 * eigenen lokalen Listen (kunden/kundenById) einzutragen, da diese pro
 * Ansicht unterschiedlich gehalten werden.
 */
// Grobe Ähnlichkeitsprüfung gegen Rechtsform-Zusätze/Groß-Klein-Schreibung
// hinweg, damit "Müller Elektro" und "Müller Elektro GmbH" als derselbe
// Kunde erkannt werden. Bewusst einfach gehalten (keine Tippfehler-Erkennung)
// - reicht aus, um die häufigsten Dubletten abzufangen, ohne bei echten
// Neuanlagen störend oft nachzufragen.
function normFirma(s) {
  return (s || '').toLowerCase()
    .replace(/[.,]/g, '')
    .replace(/\b(gmbh|ug|ag|kg|ohg|gbr|co|inh)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
function findAehnlichenKunden(firma, kunden) {
  const norm = normFirma(firma);
  if (norm.length < 4) return null;
  return kunden.find((k) => {
    const n = normFirma(k.firma);
    return n.length >= 4 && (n === norm || n.includes(norm) || norm.includes(n));
  });
}

export function openKundeSchnellanlage({ kunde, onCreated, onUpdated } = {}) {
  const isEdit = !!kunde;
  const data = kunde || { firma: '', ansprechpartner: '', telefon: '', email: '', strasse: '', plz: '', ort: '' };
  const { body, close } = openModal({
    title: isEdit ? 'Kunde bearbeiten' : 'Neuer Kunde',
    bodyHtml: `
      <form id="kunde-schnell-form">
        <div class="form-grid">
          <div class="field col-span-2"><label>Firma / Name *</label><input name="firma" required value="${escapeHtml(data.firma || '')}"></div>
          <div class="field"><label>Ansprechpartner</label><input name="ansprechpartner" value="${escapeHtml(data.ansprechpartner || '')}"></div>
          <div class="field"><label>Telefon</label><input name="telefon" value="${escapeHtml(data.telefon || '')}"></div>
          <div class="field col-span-2"><label>E-Mail</label><input type="email" name="email" value="${escapeHtml(data.email || '')}"></div>
          <div class="field col-span-2"><label>Straße, Nr.</label><input name="strasse" autocomplete="off" value="${escapeHtml(data.strasse || '')}"></div>
          <div class="field"><label>PLZ</label><input name="plz" value="${escapeHtml(data.plz || '')}"></div>
          <div class="field"><label>Ort</label><input name="ort" value="${escapeHtml(data.ort || '')}"></div>
        </div>
        <div class="modal-actions">
          <span class="spacer"></span>
          <button type="button" class="btn" id="ks-cancel">Abbrechen</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Speichern' : 'Anlegen'}</button>
        </div>
      </form>
    `,
  });
  attachAddressSearch(body.querySelector('input[name="strasse"]'), (r) => {
    const form = body.querySelector('#kunde-schnell-form');
    form.strasse.value = r.strasse || form.strasse.value;
    if (r.plz) form.plz.value = r.plz;
    if (r.ort) form.ort.value = r.ort;
  });
  body.querySelector('#ks-cancel').addEventListener('click', close);
  body.querySelector('#kunde-schnell-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const firma = (fd.get('firma') || '').toString().trim();
    if (!firma) return;
    if (!isEdit) {
      const aehnlicher = findAehnlichenKunden(firma, await getAll('kunden'));
      if (aehnlicher && !window.confirm(`Es gibt bereits einen Kunden mit ähnlichem Namen: "${aehnlicher.firma}". Trotzdem einen neuen, separaten Kunden anlegen?`)) {
        return;
      }
    }
    const submitBtn = body.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    const felder = {
      firma,
      ansprechpartner: (fd.get('ansprechpartner') || '').toString().trim(),
      telefon: (fd.get('telefon') || '').toString().trim(),
      email: (fd.get('email') || '').toString().trim(),
      strasse: (fd.get('strasse') || '').toString().trim(),
      plz: (fd.get('plz') || '').toString().trim(),
      ort: (fd.get('ort') || '').toString().trim(),
    };
    // Im Bearbeiten-Modus bleiben Felder erhalten, die diese schlanke Maske
    // nicht zeigt (Notizen, Kundennummer, Status, ...) - nur die hier
    // gezeigten Felder werden überschrieben, nicht der ganze Datensatz.
    let gespeicherterKunde;
    if (isEdit) {
      gespeicherterKunde = { ...data, ...felder };
    } else {
      // Automatische Kundennummer wie in der vollen Kunden-Ansicht (kunden.js)
      // - bleibt dort jederzeit änderbar, hier nur die erste Vergabe.
      const currentSettings = await getSettings();
      const { nummer: autoNummer, datum: nDatum, zaehler: nZaehler } = nextDailyNummer(
        '', { datum: currentSettings.kundeNummerDatum, zaehler: currentSettings.kundeNummerZaehler }
      );
      await setSettings({ kundeNummerDatum: nDatum, kundeNummerZaehler: nZaehler });
      gespeicherterKunde = { id: uid(), ...felder, notizen: '', kundennummer: autoNummer, farbe: farbeAusText(firma, KUNDE_SCHNELL_FARBEN), status: 'kunde', createdAt: new Date().toISOString() };
    }
    try {
      await put('kunden', gespeicherterKunde);
    } catch (err) {
      toast(`Kunde ${isEdit ? 'speichern' : 'anlegen'} fehlgeschlagen: ${err.message}`, 'danger');
      submitBtn.disabled = false;
      return;
    }
    toast(isEdit ? 'Kunde aktualisiert' : 'Kunde angelegt', 'success');
    close();
    if (isEdit) { if (onUpdated) onUpdated(gespeicherterKunde); }
    else if (onCreated) onCreated(gespeicherterKunde);
  });
}

/**
 * Schlankes "Neues Projekt"-Formular für die Schnellanlage aus anderen
 * Dialogen heraus (z.B. Zeiterfassung, wenn das passende Projekt für einen
 * Zeiteintrag noch fehlt) - analog zu openKundeSchnellanlage oben. Legt nur
 * die Kernfelder an (Titel, Kunde); alles Weitere (Beschreibung, Farbe,
 * Gewerk usw.) lässt sich danach wie gewohnt in Kanban/Projekte ergänzen.
 * `kundeId` belegt die Kunde-Auswahl vor, falls im Aufrufer bereits ein
 * Kunde gewählt war. `onCreated(neuesProjekt)` wird nach dem Anlegen
 * aufgerufen - der Aufrufer ist dafür zuständig, das neue Projekt in seine
 * eigenen lokalen Listen (projekte/projekteById) einzutragen.
 */
export async function openProjektSchnellanlage({ kundeId = '', onCreated } = {}) {
  const [kunden, spalten] = await Promise.all([getAll('kunden'), getAll('kanbanSpalten')]);
  spalten.sort((a, b) => a.reihenfolge - b.reihenfolge);
  const { body, close } = openModal({
    title: 'Neues Projekt',
    bodyHtml: `
      <form id="projekt-schnell-form">
        <div class="form-grid">
          <div class="field col-span-2"><label>Titel *</label><input name="titel" required autofocus></div>
          <div class="field col-span-2"><label>Kunde</label>
            <select name="kundeId">
              <option value="">– kein Kunde –</option>
              ${kunden.map((k) => `<option value="${k.id}" ${k.id === kundeId ? 'selected' : ''}>${escapeHtml(k.firma)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="modal-actions">
          <span class="spacer"></span>
          <button type="button" class="btn" id="ps-cancel">Abbrechen</button>
          <button type="submit" class="btn btn-primary">Anlegen</button>
        </div>
      </form>
    `,
  });
  body.querySelector('#ps-cancel').addEventListener('click', close);
  body.querySelector('#projekt-schnell-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const titel = (fd.get('titel') || '').toString().trim();
    if (!titel) return;
    const submitBtn = body.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    const neuesProjekt = {
      id: uid(), titel, kundeId: (fd.get('kundeId') || '').toString(), status: spalten[0]?.id || '',
      beschreibung: '', bereich: 'projekt', farbe: farbeAusText(titel, KUNDE_SCHNELL_FARBEN), createdAt: new Date().toISOString(),
    };
    try {
      await put('projekte', neuesProjekt);
    } catch (err) {
      toast(`Projekt anlegen fehlgeschlagen: ${err.message}`, 'danger');
      submitBtn.disabled = false;
      return;
    }
    toast('Projekt angelegt', 'success');
    close();
    if (onCreated) onCreated(neuesProjekt);
  });
}

// Schlankes "Neuer Lieferant"-Formular für die Schnellanlage aus anderen
// Dialogen heraus (14.11.2026, auf Dannys Wunsch - bisher ließ sich ein
// fehlender Lieferant im Katalog-Formular gar nicht anlegen, da die eigene
// Lieferanten-Verwaltungsseite im Solo-Betrieb ausgeblendet ist, siehe
// db.js ROUTE_ROLLEN.lieferanten) - analog zu openKundeSchnellanlage/
// openProjektSchnellanlage oben. Legt nur die Kernfelder an; alles Weitere
// (Kundennummer beim Lieferanten, Zahlungsziel, IDS-Connect-Zugang, ...)
// lässt sich danach in der - zwar ausgeblendeten, aber weiterhin
// funktionierenden - vollen Lieferanten-Ansicht ergänzen (Route bei Bedarf
// in ROUTE_ROLLEN wieder freischalten).
const LIEFERANT_SCHNELL_FARBEN = ['#2b7fd6', '#1f8a4c', '#f0a020', '#8e44ad', '#c0392b', '#14b8a6', '#e91e8c', '#6b7280'];
// Gemeinsame Feld-Grundstruktur für einen neuen Lieferanten, genutzt von
// openLieferantSchnellanlage() (Nutzer füllt Ansprechpartner/Telefon/E-Mail
// aus) und ermittleOderErstelleLieferant() (nur der Name ist bekannt) - ein
// künftig neues Feld muss dadurch nur an einer Stelle ergänzt werden.
function neuerLieferantBasis(firma, zusatzfelder = {}) {
  return {
    id: uid(), firma, ansprechpartner: '', telefon: '', email: '',
    strasse: '', plz: '', ort: '', kundennummer: '', zahlungszielTage: '', notizen: '',
    idsConnectAktiv: false, idsConnectEndpoint: '', idsConnectBenutzername: '', idsConnectPasswort: '',
    farbe: farbeAusText(firma, LIEFERANT_SCHNELL_FARBEN),
    ...zusatzfelder,
  };
}

export function openLieferantSchnellanlage({ onCreated } = {}) {
  const { body, close } = openModal({
    title: 'Neuer Lieferant',
    bodyHtml: `
      <form id="lieferant-schnell-form">
        <div class="form-grid">
          <div class="field col-span-2"><label>Firma *</label><input name="firma" required autofocus></div>
          <div class="field"><label>Ansprechpartner</label><input name="ansprechpartner"></div>
          <div class="field"><label>Telefon</label><input type="tel" name="telefon"></div>
          <div class="field col-span-2"><label>E-Mail</label><input type="email" name="email"></div>
        </div>
        <div class="modal-actions">
          <span class="spacer"></span>
          <button type="button" class="btn" id="lf-schnell-cancel">Abbrechen</button>
          <button type="submit" class="btn btn-primary">Anlegen</button>
        </div>
      </form>
    `,
  });
  body.querySelector('#lf-schnell-cancel').addEventListener('click', close);
  body.querySelector('#lieferant-schnell-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const firma = (fd.get('firma') || '').toString().trim();
    if (!firma) return;
    const submitBtn = body.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    const neuerLieferant = neuerLieferantBasis(firma, {
      ansprechpartner: (fd.get('ansprechpartner') || '').toString().trim(),
      telefon: (fd.get('telefon') || '').toString().trim(),
      email: (fd.get('email') || '').toString().trim(),
    });
    try {
      await put('lieferanten', neuerLieferant);
    } catch (err) {
      toast(`Lieferant anlegen fehlgeschlagen: ${err.message}`, 'danger');
      submitBtn.disabled = false;
      return;
    }
    toast('Lieferant angelegt', 'success');
    close();
    if (onCreated) onCreated(neuerLieferant);
  });
}

/**
 * Nicht-interaktives Gegenstück zu openLieferantSchnellanlage() oben: sucht
 * per findeLieferantFuerHaendler() einen bereits angelegten Lieferanten mit
 * passendem Namen, oder legt - ohne Formular/Rückfrage - einen neuen mit nur
 * dem Namen an (20.11.2026, auf Dannys Wunsch: "automatisch die Lieferanten
 * erstellen"). Gedacht für automatisierte Abläufe (E-Mail-Import, KI-Beleg-
 * Erkennung), bei denen kein Nutzer zum Ausfüllen eines Formulars da ist.
 * `lieferanten` wird vom Aufrufer gehalten und bei Neuanlage per `.push()`
 * ergänzt, analog zu mountKundePicker/mountProjektPicker oben.
 */
export async function ermittleOderErstelleLieferant(haendler, lieferanten) {
  if (!haendler) return null;
  const bestehender = findeLieferantFuerHaendler(haendler, lieferanten);
  if (bestehender) return bestehender;
  const neuerLieferant = neuerLieferantBasis(haendler);
  await put('lieferanten', neuerLieferant);
  lieferanten.push(neuerLieferant);
  return neuerLieferant;
}

// Gemeinsamer Kunde/Projekt-Picker mit Schnellanlage (20.11.2026) - fasst das
// bis dahin fast identisch in 12 Formularen kopierte Muster
// "mountChipPicker + onCreateNew -> openKunde-/openProjektSchnellanlage +
// neuen Datensatz in die lokale(n) Liste(n) des Aufrufers eintragen" an
// einer Stelle zusammen. `kunden`/`projekte` werden dabei weiterhin vom
// Aufrufer gehalten (nicht hier geladen) und bei einer Neuanlage per
// `.push()` ergänzt, damit bereits vorhandene abgeleitete Strukturen wie
// `kundenById`/`projekteById` weiterhin über den `onCreated`-Callback
// synchron gehalten werden können. Gibt wie mountChipPicker selbst
// {getValue, setValue, setItems} zurück, für Aufrufer mit zusätzlicher
// Logik (Bereichs-Hinweise, abhängige Felder, KI-Vorbelegung, ...).
export function mountKundePicker(host, { kunden, kundenById, name = 'kundeId', selectedId = '', icon = '👤', title = 'Kunde wählen', placeholder = '– kein Kunde –', disabled = false, onChange, onCreated } = {}) {
  return mountChipPicker(host, {
    name, icon, title, placeholder, disabled,
    items: kunden, selectedId,
    itemLabel: (k) => k.firma, itemSub: (k) => [k.plz, k.ort].filter(Boolean).join(' '),
    onChange,
    onCreateNew: () => new Promise((resolve) => {
      openKundeSchnellanlage({
        onCreated: (neuerKunde) => {
          kunden.push(neuerKunde);
          if (kundenById) kundenById[neuerKunde.id] = neuerKunde;
          if (onCreated) onCreated(neuerKunde);
          resolve(neuerKunde);
        },
      });
    }),
  });
}
export function mountProjektPicker(host, { projekte, items, kundenById, name = 'projektId', selectedId = '', kundeId = '', getKundeId, icon = '📁', title = 'Projekt wählen', placeholder = '– kein Projekt –', disabled = false, onChange, onCreated } = {}) {
  return mountChipPicker(host, {
    name, icon, title, placeholder, disabled,
    items: items || projekte, selectedId,
    itemLabel: (p) => p.titel, itemSub: (p) => kundenById?.[p.kundeId]?.firma || '',
    onChange,
    onCreateNew: () => new Promise((resolve) => {
      openProjektSchnellanlage({
        kundeId: getKundeId ? getKundeId() : kundeId,
        onCreated: (neuesProjekt) => {
          projekte.push(neuesProjekt);
          if (onCreated) onCreated(neuesProjekt);
          resolve(neuesProjekt);
        },
      });
    }),
  });
}

// Kunde+Projekt-Picker-Paar mit automatischer Filterung (20.11.2026, auf
// Dannys Wunsch): sobald ein Kunde gewählt ist, zeigt der Projekt-Picker nur
// noch dessen Projekte/Aufträge statt aller Projekte - z.B. beim Belege
// verbuchen (Ausgaben) weniger Scrollen/Suchen in der Projektliste. Wird
// stattdessen zuerst ein Projekt gewählt (Kunde noch leer), füllt sich der
// Kunde wie bisher automatisch nach; das löst dann selbst wieder die
// Filterung aus, zeigt aber wegen des bereits passenden Projekts keine
// Überraschung. Ändert sich der Kunde nachträglich und das bisher gewählte
// Projekt gehört nicht mehr dazu, wird die Projekt-Auswahl geleert (wie
// schon zuvor in der Zeiterfassung so gelöst).
export function mountKundeProjektPicker({
  kundeHost, projektHost, kunden, projekte, kundenById,
  kundeSelectedId = '', projektSelectedId = '',
  kundeIcon, projektIcon, kundeTitle, projektTitle, kundePlaceholder, projektPlaceholder,
  kundeDisabled = false, projektDisabled = false,
  onKundeChange, onProjektChange, onKundeCreated, onProjektCreated,
} = {}) {
  function projekteFuerKunde(kundeId) {
    return kundeId ? projekte.filter((p) => p.kundeId === kundeId) : projekte;
  }
  const kundePicker = mountKundePicker(kundeHost, {
    kunden, kundenById, selectedId: kundeSelectedId, icon: kundeIcon, title: kundeTitle, placeholder: kundePlaceholder, disabled: kundeDisabled,
    onCreated: onKundeCreated,
    onChange: (kundeId) => {
      const gefiltert = projekteFuerKunde(kundeId);
      if (projektPicker.getValue() && !gefiltert.some((p) => p.id === projektPicker.getValue())) projektPicker.setValue('');
      projektPicker.setItems(gefiltert);
      if (onKundeChange) onKundeChange(kundeId);
    },
  });
  const projektPicker = mountProjektPicker(projektHost, {
    projekte, items: projekteFuerKunde(kundeSelectedId), kundenById, selectedId: projektSelectedId,
    icon: projektIcon, title: projektTitle, placeholder: projektPlaceholder, disabled: projektDisabled,
    getKundeId: () => kundePicker.getValue(),
    onCreated: onProjektCreated,
    onChange: (projektId) => {
      const projekt = projekte.find((p) => p.id === projektId);
      if (projekt?.kundeId && kundePicker.getValue() !== projekt.kundeId) kundePicker.setValue(projekt.kundeId);
      if (onProjektChange) onProjektChange(projektId);
    },
  });
  return { kundePicker, projektPicker };
}

export function optionList(items, { value = 'id', label = 'name', selected = '', placeholder = '' } = {}) {
  const labelFn = typeof label === 'function' ? label : (item) => escapeHtml(item[label] ?? '');
  let html = placeholder !== null ? `<option value="">${placeholder}</option>` : '';
  for (const item of items) {
    const v = item[value];
    const sel = String(v) === String(selected) ? 'selected' : '';
    html += `<option value="${v}" ${sel}>${labelFn(item)}</option>`;
  }
  return html;
}
