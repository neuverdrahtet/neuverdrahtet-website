import { getSettings, setSettings, exportAll, importAll, getAll, put, remove, clearStore, TEXTBAUSTEIN_KATEGORIEN, ZUGRIFFSROLLEN } from '../db.js';
import { uid, escapeHtml, toast, compressImage, formatDateTime } from '../utils.js';
import { openModal, confirmDelete } from '../ui.js';
import * as google from '../google.js';
import * as metaSocial from '../metaSocial.js';
import * as lexoffice from '../lexoffice.js';
import * as push from '../push.js';
import { FIREBASE_ENABLED } from '../employeeAuth.js';
import { selfhostConfig } from '../selfhost-config.js';
import { previewLegacyData, migrateLegacyData } from '../migrate.js';
import { isStandalone, canPromptInstall, isIos, onInstallAvailabilityChange, promptInstall } from '../installPrompt.js';

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Logo konnte nicht gelesen werden.'));
    reader.readAsDataURL(blob);
  });
}

// Gmail-Signaturen sind HTML - unser Postfach-Compose kann nur reinen Text
// versenden, daher hier grob in Text umwandeln (Zeilenumbrüche erhalten,
// Formatierung/Bilder gehen bewusst verloren) statt HTML zu verschicken.
function htmlSignaturZuText(html) {
  const mitUmbruechen = (html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/div>/gi, '\n');
  const div = document.createElement('div');
  div.innerHTML = mitUmbruechen;
  return (div.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}

const NAV = [
  { group: 'Unternehmen & Team', items: [
    { id: 'firma', icon: '🏢', label: 'Firmendaten' },
    { id: 'marken', icon: '🏷️', label: 'Marken' },
    { id: 'rollen', icon: '🛡️', label: 'Rollen & Berechtigungen' },
    { id: 'zugang', icon: '🔒', label: 'Zugangscode' },
  ] },
  { group: 'Finanzen & Kalkulation', items: [
    { id: 'nummern', icon: '#️⃣', label: 'Nummernkreise & Fristen' },
    { id: 'kalkulation', icon: '📈', label: 'Zuschläge & Kalkulation' },
  ] },
  { group: 'Personal & Zeit', items: [
    { id: 'zeit', icon: '⏱️', label: 'Zeiterfassung & Buchhaltung' },
  ] },
  { group: 'Vorlagen & Texte', items: [
    { id: 'textbausteine', icon: '📝', label: 'Textbausteine (Schlusstexte)' },
    { id: 'layout', icon: '🎨', label: 'Layout (Dokument-Design)' },
  ] },
  { group: 'Integrationen', items: [
    { id: 'google', icon: '📅', label: 'Google-Verbindung' },
    { id: 'ki', icon: '✨', label: 'KI-Angebotserstellung' },
    { id: 'kibuerokraft', icon: '🤖', label: 'KI-Bürokraft-API' },
    { id: 'lexoffice', icon: '🧾', label: 'lexoffice-Verbindung' },
    { id: 'social', icon: '📱', label: 'Social-Media-Veröffentlichung' },
    { id: 'qonto', icon: '🏦', label: 'Qonto-Zahlungsabgleich' },
    { id: 'push', icon: '🔔', label: 'Benachrichtigungen' },
  ] },
  { group: 'Daten & Sicherheit', items: [
    { id: 'daten', icon: '💾', label: 'Datensicherung / Geräte-Sync' },
  ] },
];

/**
 * Zeigt, je nach Gerät/Browser, den passenden Weg, Werkora auf DIESEM Gerät
 * als App zu installieren (Home-Bildschirm/Desktop) - Chrome/Edge/Android
 * bieten dafür einen echten Install-Dialog (beforeinstallprompt), Safari/iOS
 * und andere Browser nur den manuellen "Zum Home-Bildschirm"-Weg.
 */
function renderInstallSection(host) {
  function draw() {
    if (isStandalone()) {
      host.innerHTML = '<p class="hint">✅ Bereits als App installiert.</p>';
      return;
    }
    if (canPromptInstall()) {
      host.innerHTML = `
        <p class="hint">Startet danach wie eine eigene App, ohne Browser-Adressleiste, mit eigenem Icon auf dem Home-Bildschirm/Desktop.</p>
        <button type="button" class="btn btn-primary" id="btn-install">📲 Jetzt installieren</button>
      `;
      host.querySelector('#btn-install').addEventListener('click', async () => {
        const outcome = await promptInstall();
        if (outcome === 'accepted') toast('Wird installiert ...', 'success');
        draw();
      });
      return;
    }
    if (isIos()) {
      host.innerHTML = `
        <p class="hint">Auf dem iPhone/iPad geht das nur manuell über Safari (nicht in Chrome/Firefox verfügbar):</p>
        <ol style="margin:0 0 0 18px;padding:0">
          <li>Diese Seite in <strong>Safari</strong> öffnen</li>
          <li>Unten das <strong>Teilen-Symbol</strong> (Quadrat mit Pfeil nach oben) antippen</li>
          <li><strong>"Zum Home-Bildschirm"</strong> auswählen</li>
        </ol>
      `;
      return;
    }
    host.innerHTML = `
      <p class="hint">Im Browser-Menü (meist drei Punkte oben rechts) nach <strong>"App installieren"</strong> bzw. <strong>"Zum Startbildschirm hinzufügen"</strong> suchen.</p>
    `;
  }
  draw();
  onInstallAvailabilityChange(draw);
}

export async function render(container) {
  const settings = await getSettings();
  const textbausteine = await getAll('textbausteine');
  textbausteine.sort((a, b) => (a.titel || '').localeCompare(b.titel || ''));
  const marken = await getAll('marken');
  marken.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const isLight = settings.theme === 'light';
  const currentTheme = settings.theme === 'dark' ? 'dark' : 'light';
  const pushCapable = push.isBrowserCapable();
  const pushPermission = push.permissionState();
  const pushSubscribed = pushCapable ? await push.isSubscribed() : false;
  const SELFHOST_ENABLED = !!selfhostConfig.enabled;

  container.innerHTML = `
    <div class="view-header">
      <h1>Einstellungen</h1>
      <div class="actions">
        <div class="theme-switch-group" role="group" aria-label="Design">
          <button type="button" class="btn btn-sm theme-opt" data-theme-choice="light" aria-pressed="${currentTheme === 'light'}">☀️ Hell</button>
          <button type="button" class="btn btn-sm theme-opt" data-theme-choice="dark" aria-pressed="${currentTheme === 'dark'}">🌙 Dunkel</button>
        </div>
      </div>
    </div>

    <div class="settings-layout">
      <nav class="settings-nav" id="settings-nav">
        ${NAV.map((g) => `
          <div class="settings-nav-group">
            <h3>${escapeHtml(g.group)}</h3>
            ${g.items.map((it) => `<button type="button" class="settings-nav-item" data-panel="${it.id}">${it.icon} ${escapeHtml(it.label)}</button>`).join('')}
          </div>
        `).join('')}
      </nav>
      <div class="settings-content" id="settings-content">

        <div class="card settings-panel" data-panel="firma" hidden>
          <h2>Firmendaten</h2>
          <form id="firma-form">
            <div class="form-grid">
              <div class="field col-span-2">
                <label>Firmenlogo (für PDFs)</label>
                <div class="flex-row" style="align-items:flex-start">
                  <div id="logo-preview" style="width:88px;height:88px;border:1px solid var(--border);border-radius:8px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:var(--card-2);flex-shrink:0">
                    ${settings.logoDataUrl ? `<img src="${settings.logoDataUrl}" alt="Logo" style="max-width:100%;max-height:100%;object-fit:contain">` : '<span class="text-mute" style="font-size:11px">Kein Logo</span>'}
                  </div>
                  <div class="flex-row flex-wrap">
                    <label class="btn btn-sm" style="cursor:pointer">
                      Logo hochladen
                      <input type="file" id="logo-input" accept="image/*" hidden>
                    </label>
                    ${settings.logoDataUrl ? '<button type="button" class="btn btn-sm btn-danger" id="btn-logo-remove">Entfernen</button>' : ''}
                  </div>
                </div>
              </div>
              <div class="field col-span-2"><label>Firmenname</label><input name="firmenname" value="${escapeHtml(settings.firmenname)}"></div>
              <div class="field"><label>Straße &amp; Hausnr.</label><input name="strasse" value="${escapeHtml(settings.strasse)}"></div>
              <div class="field"><label>PLZ &amp; Ort</label><input name="plzOrt" value="${escapeHtml(settings.plzOrt)}"></div>
              <div class="field"><label>Telefon</label><input name="telefon" value="${escapeHtml(settings.telefon)}"></div>
              <div class="field"><label>E-Mail</label><input type="email" name="email" value="${escapeHtml(settings.email)}"></div>
              <div class="field"><label>USt-IdNr.</label><input name="ustId" value="${escapeHtml(settings.ustId)}"></div>
              <div class="field"><label>Steuernummer</label><input name="steuernummer" value="${escapeHtml(settings.steuernummer)}"></div>
              <div class="field"><label>IBAN</label><input name="iban" value="${escapeHtml(settings.iban)}"></div>
              <div class="field"><label>BIC</label><input name="bic" value="${escapeHtml(settings.bic)}"></div>
              <div class="field"><label>Bank</label><input name="bank" value="${escapeHtml(settings.bank)}"></div>
              <div class="field"><label>Inhaber</label><input name="inhaber" value="${escapeHtml(settings.inhaber || '')}"></div>
              <div class="field field-checkbox col-span-2"><input type="checkbox" name="kleinunternehmer" id="ku" ${settings.kleinunternehmer ? 'checked' : ''}><label for="ku">Kleinunternehmer nach §19 UStG (keine USt. ausweisen)</label></div>
              <div class="field"><label>Rechtsform</label>
                <select name="rechtsform">
                  <option value="kapitalgesellschaft" ${settings.rechtsform === 'kapitalgesellschaft' ? 'selected' : ''}>Kapitalgesellschaft (GmbH/UG/AG)</option>
                  <option value="einzelunternehmen" ${settings.rechtsform === 'einzelunternehmen' ? 'selected' : ''}>Einzelunternehmen</option>
                  <option value="personengesellschaft" ${settings.rechtsform === 'personengesellschaft' ? 'selected' : ''}>Personengesellschaft (GbR/OHG/KG)</option>
                </select>
                <span class="hint mb-0">Bestimmt, welche Steuerschätzung in der Buchhaltung angezeigt wird (Körperschaftsteuer nur bei Kapitalgesellschaften).</span>
              </div>
              <div class="field"><label>Gewerbesteuer-Hebesatz (%)</label><input type="number" step="1" min="0" name="gewerbesteuerHebesatz" value="${settings.gewerbesteuerHebesatz}">
                <span class="hint mb-0">Von deiner Gemeinde festgelegt, steht z.B. auf dem letzten Gewerbesteuerbescheid.</span>
              </div>
            </div>
            <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
          </form>
        </div>

        <div class="card settings-panel" data-panel="marken" hidden>
          <h2>Marken</h2>
          <p class="hint">Für ein zweites Unternehmen unter eigenem Namen, das rechtlich/steuerlich weiter zur selben Firma gehört (gleiche Steuernummer/Bankverbindung). Bei einem Projekt eine Marke auswählen – auf Angeboten, Rechnungen, Mahnungen und Berichten für dieses Projekt erscheinen dann Name/Logo dieser Marke statt der Firmendaten oben. Leer gelassene Felder übernehmen automatisch die Firmendaten.</p>
          <div id="marken-list"></div>
          <button class="btn btn-sm" id="btn-marke-new" style="margin-top:8px">+ Neue Marke</button>
        </div>

        <div class="card settings-panel" data-panel="rollen" hidden>
          <h2>Rollen &amp; Berechtigungen</h2>
          <p class="hint">Jeder Mitarbeiter kann in der Personalakte (Menü „Mitarbeiter“) einen eigenen Zugangscode und eine der folgenden Rollen bekommen. Die Rolle steuert, welche Menüpunkte sichtbar und nutzbar sind.</p>
          <ul class="cal-event-list">
            ${ZUGRIFFSROLLEN.map((r) => `
              <li>
                <div>
                  <strong>${escapeHtml(r.titel)}</strong>
                  <div class="text-mute">${escapeHtml(r.beschreibung)}</div>
                </div>
              </li>
            `).join('')}
          </ul>
          <p class="hint">Wichtig: Diese App läuft komplett lokal im Browser ohne Server – der Zugangscode ist eine einfache Bedienungssperre für dieses Gerät, kein vollwertiges Benutzerkonto mit Verschlüsselung.</p>
          <a class="btn btn-sm" href="#/mitarbeiter">Zu den Mitarbeitern →</a>
        </div>

        <div class="card settings-panel" data-panel="zugang" hidden>
          <h2>Zugangscode</h2>
          <p class="hint">Optionaler Zugangscode für dieses Gerät (Administrator-Zugang). Hinweis: Dies ist kein vollwertiger Passwortschutz, sondern nur eine einfache Zugriffshürde – die Daten liegen unverschlüsselt im Browser dieses Geräts.</p>
          <form id="pw-form">
            <div class="form-grid">
              <div class="field"><label>Zugangscode (leer = kein Schutz)</label><input name="passcode" value="${escapeHtml(settings.passcode || '')}"></div>
              <div class="field"><label>Automatisch sperren nach Inaktivität (Minuten, 0 = deaktiviert)</label><input type="number" step="1" min="0" name="autoLockMinuten" value="${settings.autoLockMinuten ?? 15}"></div>
            </div>
            <p class="hint">Sperrt das Gerät automatisch, wenn länger keine Eingabe erfolgt ist – z.B. wenn ein Tablet im Fahrzeug liegen bleibt. Wirkt nur, wenn oben ein Zugangscode gesetzt ist bzw. (bei Mitarbeiter-Login per E-Mail) immer.</p>
            <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
          </form>
        </div>

        <div class="card settings-panel" data-panel="nummern" hidden>
          <h2>Nummernkreise &amp; Fristen</h2>
          <p class="hint">
            Angebots-/Rechnungsnummer und Kundennummer werden automatisch nach dem Schema
            <strong>Jahr + Tag + Monat + laufende Tagesnummer</strong> vergeben, z.B. <code>2026180701</code>
            für den 18.07., 1. Dokument dieses Tages – bei Jahreswechsel geht es automatisch wieder bei
            <code>...010101</code> los. Die Nummer bleibt bei jedem Angebot/jeder Rechnung/jedem Kunden
            im Formular weiterhin frei editierbar, hier legst du nur das Präfix fest.
          </p>
          <form id="nr-form">
            <div class="form-grid">
              <div class="field"><label>Angebots-Präfix</label><input name="angebotPrefix" value="${escapeHtml(settings.angebotPrefix)}"></div>
              <div class="field"><label>Auftragsbestätigungs-Präfix</label><input name="auftragsbestaetigungPrefix" value="${escapeHtml(settings.auftragsbestaetigungPrefix)}"></div>
              <div class="field"><label>Rechnungs-Präfix</label><input name="rechnungPrefix" value="${escapeHtml(settings.rechnungPrefix)}"></div>
              <div class="field"><label>Standard USt.-Satz (%)</label><input type="number" name="standardSteuersatz" value="${settings.standardSteuersatz}"></div>
              <div class="field"><label>Angebot gültig (Tage)</label><input type="number" name="angebotGueltigTage" value="${settings.angebotGueltigTage}"></div>
              <div class="field"><label>Zahlungsziel Rechnung (Tage)</label><input type="number" name="zahlungszielTage" value="${settings.zahlungszielTage}"></div>
              <div class="field"><label>Mahnfrist (Tage)</label><input type="number" name="mahnfristTage" value="${settings.mahnfristTage}"></div>
              <div class="field"><label>Nachfass-Erinnerung Angebot (Tage)</label><input type="number" name="angebotNachfassTage" value="${settings.angebotNachfassTage}"><span class="hint mb-0">Ab wie vielen Tagen ohne Rückmeldung ein versendetes Angebot im Dashboard, in der Angebotsliste und per Push-Benachrichtigung als "nachfassen" markiert wird.</span></div>
              <div class="field"><label>Mahngebühr Stufe 1 (€)</label><input type="number" step="0.01" name="mahn1" value="${settings.mahnGebuehr?.[1] ?? 0}"></div>
              <div class="field"><label>Mahngebühr Stufe 2 (€)</label><input type="number" step="0.01" name="mahn2" value="${settings.mahnGebuehr?.[2] ?? 0}"></div>
              <div class="field"><label>Mahngebühr Stufe 3 (€)</label><input type="number" step="0.01" name="mahn3" value="${settings.mahnGebuehr?.[3] ?? 0}"></div>
              <div class="field"><label>Skonto-Standard (%)</label><input type="number" step="0.1" min="0" name="skontoProzentStandard" value="${settings.skontoProzentStandard ?? 0}"><span class="hint mb-0">0 = kein Skonto voreingestellt. Lässt sich pro Rechnung anpassen.</span></div>
              <div class="field"><label>Skonto-Frist (Tage)</label><input type="number" min="0" name="skontoTageStandard" value="${settings.skontoTageStandard ?? 0}"></div>
            </div>
            <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
          </form>
        </div>

        <div class="card settings-panel" data-panel="kalkulation" hidden>
          <h2>Zuschläge &amp; Kalkulation</h2>
          <p class="hint">Wird als Vorschlag für den Zuschlag (%) beim Anlegen neuer Artikel/Leistungen/Pakete im Katalog verwendet (EK × (1 + Zuschlag/100) = VK). Lässt sich pro Eintrag weiterhin frei anpassen.</p>
          <form id="kalk-form">
            <div class="form-grid">
              <div class="field"><label>Standard-Zuschlag (%)</label><input type="number" step="1" min="0" name="standardAufschlagProzent" value="${settings.standardAufschlagProzent ?? 20}"></div>
            </div>
            <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
          </form>
        </div>

        <div class="card settings-panel" data-panel="zeit" hidden>
          <h2>Zeiterfassung &amp; Buchhaltung</h2>
          <form id="buch-form">
            <div class="form-grid">
              <div class="field"><label>Stundensatz für Zeiterfassung (€)</label><input type="number" step="0.01" min="0" name="stundensatz" value="${settings.stundensatz}"></div>
              <div class="field"></div>
              <div class="field"><label>DATEV Berater-Nr.</label><input name="datevBeraterNr" value="${escapeHtml(settings.datevBeraterNr || '')}"></div>
              <div class="field"><label>DATEV Mandanten-Nr.</label><input name="datevMandantNr" value="${escapeHtml(settings.datevMandantNr || '')}"></div>
              <div class="field"><label>Erlöskonto (SKR)</label><input name="datevErloesKonto" value="${escapeHtml(settings.datevErloesKonto)}"></div>
              <div class="field"><label>Aufwandskonto (SKR)</label><input name="datevAufwandKonto" value="${escapeHtml(settings.datevAufwandKonto)}"></div>
              <div class="field"><label>USt.-Voranmeldungszeitraum</label>
                <select name="ustvaZeitraum">
                  <option value="monatlich" ${settings.ustvaZeitraum !== 'vierteljaehrlich' ? 'selected' : ''}>Monatlich</option>
                  <option value="vierteljaehrlich" ${settings.ustvaZeitraum === 'vierteljaehrlich' ? 'selected' : ''}>Vierteljährlich</option>
                </select>
              </div>
            </div>
            <p class="hint">Die DATEV-Felder werden nur für den Buchhaltungsexport benötigt – bitte mit deinem Steuerberater abstimmen.</p>
            <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
          </form>
        </div>

        <div class="card settings-panel" data-panel="textbausteine" hidden>
          <h2>Textbausteine (Schlusstexte)</h2>
          <p class="hint">Wiederverwendbare Schlusstexte für Angebote/Rechnungen – dort per Mehrfachauswahl in die Notizen einfügbar.</p>
          <div id="tb-list"></div>
          <button class="btn btn-sm" id="btn-tb-new" style="margin-top:8px">+ Neuer Textbaustein</button>
        </div>

        <div class="card settings-panel" data-panel="layout" hidden>
          <h2>Layout (Dokument-Design)</h2>
          <p class="hint">Gilt für Angebote, Auftragsbestätigungen, Rechnungen, Mahnungen und Berichte/Protokolle (PDF und Druckvorschau). Die Fußzeile ist immer am unteren Rand jeder Seite fixiert und verschiebt sich nicht, egal wie viel Text im Hauptteil steht.</p>
          <form id="layout-form">
            <div class="form-grid">
              <div class="field"><label>Akzentfarbe (Tabellenköpfe)</label><input type="color" name="dokAkzentfarbe" id="layout-akzent" value="${escapeHtml(settings.dokAkzentfarbe || '#0f1b2d')}"></div>
              <div class="field"><label>Schriftgröße Fließtext (pt)</label><input type="number" min="8" max="14" step="0.5" name="dokSchriftgroesse" id="layout-schriftgroesse" value="${settings.dokSchriftgroesse || 10}"></div>
              <div class="field"><label>Logo-Position</label>
                <select name="dokLogoPosition" id="layout-logo-position">
                  <option value="links" ${(settings.dokLogoPosition || 'links') === 'links' ? 'selected' : ''}>Links</option>
                  <option value="mittig" ${settings.dokLogoPosition === 'mittig' ? 'selected' : ''}>Mittig</option>
                  <option value="rechts" ${settings.dokLogoPosition === 'rechts' ? 'selected' : ''}>Rechts</option>
                </select>
              </div>
              <div class="field"><label>Logo-Größe</label>
                <select name="dokLogoGroesse" id="layout-logo-groesse">
                  <option value="klein" ${settings.dokLogoGroesse === 'klein' ? 'selected' : ''}>Klein</option>
                  <option value="mittel" ${(settings.dokLogoGroesse || 'mittel') === 'mittel' ? 'selected' : ''}>Mittel</option>
                  <option value="gross" ${settings.dokLogoGroesse === 'gross' ? 'selected' : ''}>Groß</option>
                </select>
              </div>
              <div class="field"><label>Standard-Ansicht beim Öffnen eines Dokuments</label>
                <select name="dokStandardansicht" id="layout-standardansicht">
                  <option value="formular" ${(settings.dokStandardansicht || 'formular') === 'formular' ? 'selected' : ''}>Formular (Eingabemaske)</option>
                  <option value="druck" ${settings.dokStandardansicht === 'druck' ? 'selected' : ''}>Druckansicht (wie das fertige Dokument aussieht)</option>
                </select>
                <p class="hint">Gilt für Angebote, Auftragsbestätigungen und Rechnungen. Lässt sich beim Bearbeiten jederzeit oben umschalten.</p>
              </div>
            </div>
            <div class="divider"></div>
            <h3 style="font-size:13px;margin:0 0 8px">Fußzeile</h3>
            <div class="form-grid">
              <div class="field field-checkbox"><input type="checkbox" name="dokFooterFirmendaten" id="layout-footer-firma" ${settings.dokFooterFirmendaten !== false ? 'checked' : ''}><label for="layout-footer-firma">Firmendaten (Adresse, Telefon, E-Mail)</label></div>
              <div class="field field-checkbox"><input type="checkbox" name="dokFooterSteuerdaten" id="layout-footer-steuer" ${settings.dokFooterSteuerdaten !== false ? 'checked' : ''}><label for="layout-footer-steuer">Steuer-Infos (USt-IdNr., Steuernummer, Inhaber)</label></div>
              <div class="field field-checkbox"><input type="checkbox" name="dokFooterBankverbindung" id="layout-footer-bank" ${settings.dokFooterBankverbindung !== false ? 'checked' : ''}><label for="layout-footer-bank">Bankverbindung</label></div>
              <div class="field field-checkbox"><input type="checkbox" name="dokFooterSeitenzahl" id="layout-footer-seite" ${settings.dokFooterSeitenzahl !== false ? 'checked' : ''}><label for="layout-footer-seite">Seitenzahl</label></div>
              <div class="field col-span-2"><label>Zusatztext (z.B. Rechtshinweis, Slogan)</label><textarea name="dokFooterZusatztext" id="layout-footer-zusatz" placeholder="Erscheint als zusätzliche Zeile über der Fußzeile">${escapeHtml(settings.dokFooterZusatztext || '')}</textarea></div>
            </div>
            <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
          </form>
          <div class="divider"></div>
          <h3 style="font-size:13px;margin:0 0 8px">Vorschau</h3>
          <div class="dok-layout-preview" id="layout-preview" style="--dok-akzent:${escapeHtml(settings.dokAkzentfarbe || '#0f1b2d')};--dok-fontsize:${settings.dokSchriftgroesse || 10}px">
            <div class="dlp-header" id="layout-preview-header" style="justify-content:${settings.dokLogoPosition === 'rechts' ? 'flex-end' : settings.dokLogoPosition === 'mittig' ? 'center' : 'space-between'}">
              <div>${escapeHtml(settings.firmenname || 'Musterfirma GmbH')}</div>
              ${settings.dokLogoPosition === 'mittig' ? '' : `<div class="dlp-titel">Rechnung</div>`}
            </div>
            <table class="dlp-table">
              <thead><tr><th>Pos.</th><th>Bezeichnung</th><th>Menge</th><th>Preis</th></tr></thead>
              <tbody><tr><td>1</td><td>Beispiel-Leistung</td><td>1</td><td>100,00 €</td></tr></tbody>
            </table>
            <div class="dlp-footer" id="layout-preview-footer">${settings.dokFooterZusatztext ? `${escapeHtml(settings.dokFooterZusatztext)}<br>` : ''}${escapeHtml(settings.firmenname || 'Musterfirma GmbH')} · Fußzeile bleibt immer am unteren Rand</div>
          </div>
        </div>

        <div class="card settings-panel" data-panel="google" hidden>
          <h2>Google-Verbindung (Kalender &amp; Gmail)</h2>
          <p class="hint">
            Verbindet die Verwaltung mit deinem Google-Konto, damit Termine mit Google Kalender abgeglichen werden und du Angebote/Rechnungen/Mahnungen direkt per Gmail verschicken kannst.
            Dafür brauchst du einmalig eine kostenlose <strong>Google Client-ID</strong> aus der Google Cloud Console – frag mich im Chat, wenn du dabei Hilfe brauchst.
            Die Verbindung gilt jeweils nur für die aktuelle Browser-Sitzung; nach dem Schließen des Browsers musst du dich beim nächsten Mal neu verbinden.
          </p>
          <form id="google-form">
            <div class="form-grid">
              <div class="field col-span-2"><label>Google Client-ID</label><input name="googleClientId" placeholder="xxxxxxxx.apps.googleusercontent.com" value="${escapeHtml(settings.googleClientId || '')}"></div>
              <div class="field col-span-2"><label>Kalender-ID</label><input name="googleCalendarId" value="${escapeHtml(settings.googleCalendarId || 'primary')}"><span class="hint mb-0">Meist reicht "primary" (dein Hauptkalender).</span></div>
            </div>
            <div class="modal-actions" style="border:none;padding-top:10px">
              <span id="google-status" class="badge ${google.isConnected() ? 'badge-success' : 'badge'}">${google.isConnected() ? 'Verbunden' : 'Nicht verbunden'}</span>
              <span class="spacer"></span>
              <button type="button" class="btn" id="btn-google-disconnect" ${google.isConnected() ? '' : 'disabled'}>Trennen</button>
              <button type="button" class="btn" id="btn-google-connect">Mit Google verbinden</button>
              <button type="submit" class="btn btn-primary">Speichern</button>
            </div>
          </form>

          <div class="divider"></div>
          <h2 style="font-size:14px">E-Mail-Signatur</h2>
          <p class="hint">
            Wird beim Verfassen neuer E-Mails im Postfach automatisch unter den Text gesetzt. Eine aus Gmail übernommene
            Signatur wird dabei in reinen Text umgewandelt (Formatierungen/Bilder gehen verloren) und kann hier frei angepasst werden.
          </p>
          <div class="flex-row" style="gap:10px;align-items:center;margin-bottom:8px">
            <button type="button" class="btn" id="btn-signature-import" ${google.isConnected() ? '' : 'disabled title="Erst mit Google verbinden"'}>Aus Gmail übernehmen</button>
          </div>
          <form id="signature-form">
            <div class="field"><textarea name="emailSignature" rows="5" placeholder="Mit freundlichen Grüßen&#10;...">${escapeHtml(settings.emailSignature || '')}</textarea></div>
            <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
          </form>

          <div class="divider"></div>
          <h2 style="font-size:14px">Begrüßungsmail an neue Kunden</h2>
          <p class="hint">
            Versendet automatisch eine Willkommensmail, sobald ein neuer Kunde mit E-Mail-Adresse angelegt wird (benötigt die Google-Verbindung oben). Jeder Kunde bekommt die Mail nur einmal.
            Beim erstmaligen Aktivieren werden alle schon bestehenden Kunden übersprungen - es geht also nur an wirklich neue Kunden ab jetzt.
          </p>
          <form id="begruessung-form">
            <div class="field"><label><input type="checkbox" name="begruessungsmailAktiv" ${settings.begruessungsmailAktiv ? 'checked' : ''}> Aktiv</label></div>
            <div class="field"><label>Text (leer = Standardtext)</label><textarea name="begruessungsmailText" rows="6" placeholder="Guten Tag,&#10;&#10;vielen Dank für Ihr Vertrauen ...">${escapeHtml(settings.begruessungsmailText || '')}</textarea></div>
            <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
          </form>

          <div class="divider"></div>
          <h2 style="font-size:14px">AGB &amp; Widerrufsbelehrung</h2>
          <p class="hint">
            Werden beim Versenden von Angeboten, Auftragsbestätigungen und Rechnungen optional als zusätzliche Seiten ans PDF angehängt (Checkbox im Versand-Dialog). Zeilen, die mit "## " beginnen, erscheinen als Zwischenüberschrift.
            <strong>Entwurf, keine Rechtsberatung</strong> - vor dem ersten Einsatz mit echten Kunden von der Handwerkskammer Düsseldorf oder einem Anwalt prüfen lassen.
          </p>
          <form id="agb-form">
            <div class="field"><label>AGB-Text</label><textarea name="agbText" rows="10">${escapeHtml(settings.agbText || '')}</textarea></div>
            <div class="field"><label>Widerrufsbelehrung &amp; Muster-Widerrufsformular</label><textarea name="widerrufText" rows="10">${escapeHtml(settings.widerrufText || '')}</textarea></div>
            <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
          </form>
        </div>

        <div class="card settings-panel" data-panel="kibuerokraft" hidden>
          <h2>KI-Bürokraft-API</h2>
          <p class="hint">
            Verbindungsdaten für eine KI-Bürokraft (z.B. Claude, ein eigenes Skript oder Zapier), die über den dedizierten Cloudflare Worker <code>cloudflare-worker-ki-buerokraft/</code> lesend und mit eingeschränkten Rechten schreibend auf Werkora zugreift. Der API-Schlüssel selbst wird NICHT hier gespeichert, sondern ausschließlich im Cloudflare Dashboard als Secret - hier trägst du nur die Worker-URL zur eigenen Übersicht ein und die Webhook-URL, an die der Worker Ereignisse meldet. Details/Einrichtung: Ordner <code>cloudflare-worker-ki-buerokraft/README.md</code>.
          </p>
          <form id="kibuerokraft-form">
            <div class="form-grid">
              <div class="field col-span-2"><label>Worker-URL (nur zur Übersicht, keine Funktion in Werkora selbst)</label><input name="kiBuerokraftApiUrl" placeholder="https://neuverdrahtet-ki-buerokraft.DEIN-SUBDOMAIN.workers.dev" value="${escapeHtml(settings.kiBuerokraftApiUrl || '')}"></div>
              <div class="field col-span-2"><label>Webhook-URL (an die der Worker Ereignisse wie "neuer Lead" meldet)</label><input name="kiWebhookUrl" placeholder="https://..." value="${escapeHtml(settings.kiWebhookUrl || '')}"></div>
            </div>
            <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
          </form>
          <p class="hint">Protokoll und Freigabe-Anfragen der KI-Bürokraft siehst du unter <a href="#/ki-aktivitaet">KI-Aktivität</a> und <a href="#/ki-freigaben">KI-Freigaben</a>.</p>
        </div>

        <div class="card settings-panel" data-panel="ki" hidden>
          <h2>KI-Angebotserstellung</h2>
          <p class="hint">
            Erstellt Angebotspositionen automatisch aus Stichpunkten (z.B. auf der Baustelle diktiert). Dafür wird ein kleiner, separater Cloud-Vermittler (Cloudflare Worker) benötigt, der deinen Anthropic-API-Schlüssel sicher verwahrt – der Schlüssel selbst liegt niemals im Browser. Details/Einrichtung: Ordner <code>cloudflare-worker/</code> im Projekt bzw. frag im Chat nach.
          </p>
          <p class="hint">
            Derselbe Worker treibt auch den <strong>KI-Assistenten</strong> (Chat, siehe Menüpunkt "KI-Bürokraft → KI-Assistent") an - dieselbe Worker-URL/App-Secret gelten dafür mit. Damit der Assistent auf echte Firmendaten zugreifen kann, zusätzlich am Worker die Variablen <code>KI_BUEROKRAFT_URL</code> und <code>KI_BUEROKRAFT_API_KEY</code> setzen (siehe Kommentar oben in <code>cloudflare-worker/worker.js</code> bzw. <code>cloudflare-worker-ki-buerokraft/README.md</code>).
          </p>
          <form id="ai-form">
            <div class="form-grid">
              <div class="field col-span-2"><label>Worker-URL</label><input name="aiWorkerUrl" placeholder="https://neuverdrahtet-ki-angebote.DEIN-SUBDOMAIN.workers.dev" value="${escapeHtml(settings.aiWorkerUrl || '')}"></div>
              <div class="field col-span-2"><label>App-Secret (im Worker als APP_SECRET hinterlegt)</label><input type="password" name="aiAppSecret" value="${escapeHtml(settings.aiAppSecret || '')}"></div>
              <div class="field field-checkbox col-span-2"><input type="checkbox" name="autoKundeAusAnfrage" id="auto-kunde" ${settings.autoKundeAusAnfrage !== false ? 'checked' : ''}><label for="auto-kunde">Kundenanfragen (z.B. vom Kontaktformular der Webseite) automatisch als Kunde/Projekt anlegen</label></div>
              <div class="field field-checkbox col-span-2"><input type="checkbox" name="autoTerminAusAnfrage" id="auto-termin" ${settings.autoTerminAusAnfrage !== false ? 'checked' : ''}><label for="auto-termin">Bei eindeutigem Terminwunsch in der E-Mail (Datum + Uhrzeit) automatisch einen Termin in der Plantafel anlegen</label></div>
              <div class="field field-checkbox col-span-2"><input type="checkbox" name="autoBelegAusRechnungLieferant" id="auto-beleg-rechnung" ${settings.autoBelegAusRechnungLieferant !== false ? 'checked' : ''}><label for="auto-beleg-rechnung">Als "Rechnung/Lieferant" einsortierte E-Mails mit Anhang automatisch als Ausgabe übernehmen und verbuchen (statt manuell "Als Beleg übernehmen" klicken) - Ergebnis danach in Ausgaben prüfen</label></div>
              <div class="field field-checkbox col-span-2"><input type="checkbox" name="angebotAutoVersandBeiFreigabe" id="auto-angebot-versand" ${settings.angebotAutoVersandBeiFreigabe ? 'checked' : ''}><label for="auto-angebot-versand">Angebot beim Umschalten auf "Versendet" automatisch per E-Mail an den Kunden schicken (ohne Rückfrage - erfordert verbundenes Gmail-Konto und hinterlegte Kunden-E-Mail)</label></div>
              <div class="field field-checkbox col-span-2"><input type="checkbox" name="mahnungenAutoVersand" id="auto-mahnung-versand" ${settings.mahnungenAutoVersand ? 'checked' : ''}><label for="auto-mahnung-versand">Fällige Mahnungen automatisch per E-Mail versenden, sobald die App geöffnet wird (kein eigener Server-Cron - läuft beim nächsten Öffnen der Buchhaltung/Mahnungen)</label></div>
            </div>
            <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
          </form>
        </div>

        <div class="card settings-panel" data-panel="lexoffice" hidden>
          <h2>lexoffice-Verbindung</h2>
          <p class="hint">
            Überträgt Zeiterfassung und verwendete Leistungen/Material je Auftrag als Rechnungsentwurf nach lexoffice – die eigentlichen Preise kommen dabei aus deinem lexoffice-Artikelstamm, nicht aus dieser App.
            lexoffice lehnt Aufrufe direkt aus dem Browser ab (CORS) - dafür wird ein kleiner, separater Cloud-Vermittler (Cloudflare Worker) benötigt, der den lexoffice-API-Schlüssel sicher verwahrt. Details/Einrichtung: Ordner <code>cloudflare-worker-lexoffice/</code> im Projekt bzw. frag im Chat nach.
            Den API-Key dafür erzeugst du unter <a href="https://app.lexware.de/addons/public-api" target="_blank" rel="noopener">app.lexware.de/addons/public-api</a>.
          </p>
          <form id="lexoffice-form">
            <div class="form-grid">
              <div class="field col-span-2"><label>Worker-URL</label><input name="lexofficeWorkerUrl" placeholder="https://neuverdrahtet-lexoffice.DEIN-SUBDOMAIN.workers.dev" value="${escapeHtml(settings.lexofficeWorkerUrl || '')}"></div>
              <div class="field col-span-2"><label>App-Secret (im Worker als APP_SECRET hinterlegt)</label><input type="password" name="lexofficeAppSecret" value="${escapeHtml(settings.lexofficeAppSecret || '')}"></div>
            </div>
            <div class="modal-actions" style="border:none;padding-top:10px">
              <span id="lexoffice-status" class="badge ${settings.lexofficeWorkerUrl && settings.lexofficeAppSecret ? 'badge-success' : 'badge'}">${settings.lexofficeWorkerUrl && settings.lexofficeAppSecret ? 'Eingerichtet' : 'Noch nicht eingerichtet'}</span>
              <span class="spacer"></span>
              <button type="button" class="btn" id="btn-lexoffice-test">Verbindung testen</button>
              <button type="submit" class="btn btn-primary">Speichern</button>
            </div>
          </form>
          <div class="divider"></div>
          <h2 style="font-size:14px">Arbeitsstunde-Artikel</h2>
          <p class="hint">Beim „An lexoffice übertragen"-Button in der Projekt-Akte wird die erfasste Zeit als Menge dieses lexoffice-Artikels auf dem Rechnungsentwurf abgebildet.</p>
          <div class="flex-row" style="gap:10px;align-items:center">
            <span id="lexoffice-arbeitsstunde-status">${settings.lexofficeArbeitsstundeArtikelName ? `Ausgewählt: <strong>${escapeHtml(settings.lexofficeArbeitsstundeArtikelName)}</strong>` : 'Noch kein Artikel ausgewählt.'}</span>
            <span class="spacer"></span>
            <button type="button" class="btn" id="btn-lexoffice-arbeitsstunde-choose">Artikel wählen ...</button>
          </div>
        </div>

        <div class="card settings-panel" data-panel="social" hidden>
          <h2>Social-Media-Veröffentlichung (Meta)</h2>
          <p class="hint">
            Veröffentlicht einen unter <a href="#/social">Social-Media-Post</a> erstellten Post direkt auf der Facebook-Seite bzw. dem verknüpften Instagram-Business-Konto, ohne Bild/Text manuell hochzuladen. Die Anmeldung läuft wie bei Google komplett im Browser über dein Facebook-Konto - dafür wird einmalig eine kostenlose Meta-App sowie ein kleiner, separater Cloud-Vermittler (Cloudflare Worker) benötigt. Details/Einrichtung: Ordner <code>cloudflare-worker-social-publish/README.md</code> im Projekt bzw. frag im Chat nach.
          </p>
          <form id="social-connect-form">
            <div class="form-grid">
              <div class="field col-span-2"><label>Meta App-ID</label><input name="metaAppId" placeholder="123456789012345" value="${escapeHtml(settings.metaAppId || '')}"></div>
              <div class="field col-span-2"><label>Worker-URL</label><input name="socialPublishWorkerUrl" placeholder="https://neuverdrahtet-social-publish.DEIN-SUBDOMAIN.workers.dev" value="${escapeHtml(settings.socialPublishWorkerUrl || '')}"></div>
              <div class="field col-span-2"><label>App-Secret (im Worker als APP_SECRET hinterlegt)</label><input type="password" name="socialPublishAppSecret" value="${escapeHtml(settings.socialPublishAppSecret || '')}"></div>
            </div>
            <div class="modal-actions" style="border:none;padding-top:10px">
              <span id="meta-status" class="badge ${metaSocial.isConnected() ? 'badge-success' : 'badge'}">${metaSocial.isConnected() ? `Verbunden: ${escapeHtml(metaSocial.getConnection()?.pageName || '')}${metaSocial.getConnection()?.instagramUsername ? ` · Instagram: @${escapeHtml(metaSocial.getConnection().instagramUsername)}` : ' · kein Instagram verknüpft'}` : 'Nicht verbunden'}</span>
              <span class="spacer"></span>
              <button type="button" class="btn" id="btn-meta-disconnect" ${metaSocial.isConnected() ? '' : 'disabled'}>Trennen</button>
              <button type="button" class="btn" id="btn-meta-connect">Mit Facebook verbinden</button>
              <button type="submit" class="btn btn-primary">Speichern</button>
            </div>
          </form>
        </div>

        <div class="card settings-panel" data-panel="qonto" hidden>
          <h2>Qonto-Zahlungsabgleich</h2>
          <p class="hint">
            Ruft eingehende Kontobewegungen von eurem Qonto-Geschäftskonto ab und schlägt unter <a href="#/zahlungsabgleich">Zahlungsabgleich</a> passende offene Rechnungen zum Abhaken vor - gebucht wird nie automatisch, du bestätigst jeden Treffer selbst. Dafür wird ein kleiner, separater Cloud-Vermittler (Cloudflare Worker) benötigt, der den Qonto-API-Schlüssel sicher verwahrt. Details/Einrichtung: Ordner <code>cloudflare-worker-qonto-sync/</code> im Projekt bzw. frag im Chat nach.
          </p>
          <form id="qonto-form">
            <div class="form-grid">
              <div class="field col-span-2"><label>Worker-URL</label><input name="qontoWorkerUrl" placeholder="https://neuverdrahtet-qonto-sync.DEIN-SUBDOMAIN.workers.dev" value="${escapeHtml(settings.qontoWorkerUrl || '')}"></div>
              <div class="field col-span-2"><label>App-Secret (im Worker als APP_SECRET hinterlegt)</label><input type="password" name="qontoAppSecret" value="${escapeHtml(settings.qontoAppSecret || '')}"></div>
            </div>
            <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
          </form>
        </div>

        <div class="card settings-panel" data-panel="push" hidden>
          <h2>Benachrichtigungen</h2>
          <p class="hint">
            Zeigt System-Benachrichtigungen auf diesem Gerät, z.B. für neue Postfach-Anfragen - auch wenn die App gerade nicht geöffnet ist.
            Muss je Gerät/Browser einmal aktiviert werden (Handy, Laptop, ... jeweils einzeln).
          </p>
          ${!pushCapable ? `
            <p class="hint">${!FIREBASE_ENABLED ? 'Benachrichtigungen benötigen die Firebase-Cloud- oder die Selfhost-Server-Anbindung (im lokalen Testmodus nicht verfügbar).' : 'Dieser Browser/dieses Gerät unterstützt Push-Benachrichtigungen nicht (z.B. iPhone-Safari ohne "Zum Home-Bildschirm hinzufügen").'}</p>
          ` : `
            ${!SELFHOST_ENABLED ? `
            <form id="push-vapid-form">
              <div class="form-grid">
                <div class="field col-span-2"><label>VAPID-Key (aus der Firebase-Konsole, Cloud Messaging)</label><input type="password" name="pushVapidKey" value="${escapeHtml(settings.pushVapidKey || '')}"></div>
              </div>
              <div class="modal-actions" style="border:none;padding-top:10px"><button type="submit" class="btn btn-primary">Speichern</button></div>
            </form>
            <div class="divider"></div>
            ` : ''}
            <div class="flex-row" style="gap:10px;align-items:center">
              <span id="push-status" class="badge ${pushSubscribed ? 'badge-success' : 'badge'}">${pushSubscribed ? 'Aktiviert auf diesem Gerät' : pushPermission === 'denied' ? 'Vom Browser blockiert' : 'Nicht aktiviert'}</span>
              <span class="spacer"></span>
              ${pushSubscribed
                ? '<button type="button" class="btn" id="btn-push-toggle">Auf diesem Gerät deaktivieren</button>'
                : `<button type="button" class="btn" id="btn-push-toggle" ${(!SELFHOST_ENABLED && !settings.pushVapidKey) || pushPermission === 'denied' ? 'disabled' : ''}>Auf diesem Gerät aktivieren</button>`}
            </div>
            ${pushPermission === 'denied' ? '<p class="hint">Benachrichtigungen wurden für diese Seite im Browser blockiert - das lässt sich nur in den Browser-Einstellungen wieder ändern.</p>' : ''}
          `}
        </div>

        <div class="card settings-panel" data-panel="daten" hidden>
          <h2>App auf diesem Gerät installieren</h2>
          <div id="install-host"></div>

          <h2 style="margin-top:28px">Datensicherung / Geräte-Sync</h2>
          <p class="hint">Alle Daten werden nur lokal in diesem Browser gespeichert. Über Export/Import können Daten als Datei zwischen Geräten oder mit Mitarbeitern ausgetauscht werden.</p>
          <div class="flex-row flex-wrap">
            <button class="btn" id="btn-export">Daten exportieren (JSON)</button>
            <button class="btn" id="btn-import">Daten importieren ...</button>
            <input type="file" id="import-file" accept="application/json" hidden>
          </div>

          ${FIREBASE_ENABLED ? `
            <h2 style="margin-top:28px">Alte lokale Daten von diesem Gerät übertragen</h2>
            <p class="hint">
              Falls auf <strong>diesem Gerät</strong> noch Daten aus der Zeit vor der gemeinsamen Datenbank liegen
              (z.B. Mitarbeiter, Kunden, Katalog, Firmendaten/Logo, die hier nicht mehr auftauchen), können sie
              hierüber einmalig in die neue gemeinsame Datenbank übertragen werden. Nichts wird dabei gelöscht.
              Fotos/Belege/Unterschriften, die zu groß für die aktuelle Datenbank sind, werden übersprungen und
              am Ende gemeldet – dafür kommt später eine eigene Lösung.
            </p>
            <div class="flex-row flex-wrap">
              <button class="btn" id="btn-migrate-check">Lokale Altdaten auf diesem Gerät prüfen</button>
            </div>
            <div id="migrate-host"></div>
          ` : ''}

          <h2 style="margin-top:28px">Automatisches Cloud-Backup (Google Drive)</h2>
          <p class="hint">
            Sichert die Daten zusätzlich in deinem Google Drive (eigener Ordner, nur für diese App sichtbar).
            Läuft automatisch mit, sobald die Google-Verbindung aktiv ist (max. 1x pro Tag) – dafür muss die
            Google-Verbindung (siehe Einstellungen → Google-Verbindung) eingerichtet sein. Ohne aktiv geöffnete
            Verwaltung/Verbindung kann kein Backup laufen, daher zusätzlich den "Jetzt sichern"-Button nutzen,
            wenn du sichergehen willst.
          </p>
          <div class="field field-checkbox"><input type="checkbox" id="drive-backup-enabled" ${settings.driveBackupEnabled ? 'checked' : ''}><label for="drive-backup-enabled">Automatisches Backup aktivieren</label></div>
          <p class="hint" id="drive-backup-last">Letztes Backup: ${settings.driveBackupLastAt ? escapeHtml(formatDateTime(settings.driveBackupLastAt)) : 'noch nie'}</p>
          <div class="flex-row flex-wrap">
            <button class="btn" id="btn-backup-now">☁️ Jetzt sichern</button>
            <button class="btn" id="btn-backup-list">Verfügbare Backups anzeigen</button>
          </div>
          <div id="drive-backup-list-host"></div>

          <h2 style="margin-top:28px">Testdaten zurücksetzen</h2>
          <p class="hint">Löscht alle Datensätze im gewählten Bereich unwiderruflich – auch bereits versendete/gesperrte Rechnungen. Gedacht, um Testeinträge komplett zu entfernen und wieder bei 0 anzufangen.</p>
          <form id="reset-form" style="max-width:360px">
            <div class="field field-checkbox"><input type="checkbox" name="bereich" value="rechnungen" id="reset-rechnungen"><label for="reset-rechnungen">Rechnungen</label></div>
            <div class="field field-checkbox"><input type="checkbox" name="bereich" value="angebote" id="reset-angebote"><label for="reset-angebote">Angebote</label></div>
            <div class="field field-checkbox"><input type="checkbox" name="bereich" value="auftragsbestaetigungen" id="reset-ab"><label for="reset-ab">Auftragsbestätigungen</label></div>
            <div class="field field-checkbox"><input type="checkbox" name="bereich" value="mahnungen" id="reset-mahnungen"><label for="reset-mahnungen">Mahnungen</label></div>
            <button type="submit" class="btn btn-danger" style="margin-top:12px">Ausgewählte Bereiche löschen</button>
          </form>
        </div>

      </div>
    </div>
  `;

  const nav = container.querySelector('#settings-nav');
  function showPanel(id) {
    container.querySelectorAll('.settings-panel').forEach((p) => { p.hidden = p.dataset.panel !== id; });
    nav.querySelectorAll('.settings-nav-item').forEach((b) => b.classList.toggle('active', b.dataset.panel === id));
    try { sessionStorage.setItem('nv-settings-panel', id); } catch { /* ignore */ }
  }
  nav.querySelectorAll('.settings-nav-item').forEach((btn) => {
    btn.addEventListener('click', () => showPanel(btn.dataset.panel));
  });
  const lastPanel = (() => { try { return sessionStorage.getItem('nv-settings-panel'); } catch { return null; } })();
  const firstPanelId = NAV[0].items[0].id;
  const allIds = NAV.flatMap((g) => g.items.map((i) => i.id));
  showPanel(allIds.includes(lastPanel) ? lastPanel : firstPanelId);

  container.querySelectorAll('.theme-opt').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const theme = btn.dataset.themeChoice;
      await setSettings({ theme });
      document.documentElement.dataset.theme = theme;
      container.querySelectorAll('.theme-opt').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      toast('Darstellung gespeichert', 'success');
    });
  });

  const tbListHost = container.querySelector('#tb-list');
  function renderTbList() {
    tbListHost.innerHTML = textbausteine.length === 0
      ? '<p class="text-mute">Noch keine Textbausteine angelegt.</p>'
      : `<ul class="cal-event-list">${textbausteine.map((t) => `
          <li data-id="${t.id}">
            <div>
              <strong>${escapeHtml(t.titel)}</strong>
              <div class="text-mute">${escapeHtml(TEXTBAUSTEIN_KATEGORIEN.find((k) => k.id === t.kategorie)?.titel || '')} · ${escapeHtml((t.text || '').slice(0, 60))}${(t.text || '').length > 60 ? '…' : ''}</div>
            </div>
            <div class="flex-row">
              <button type="button" class="btn btn-sm btn-ghost btn-tb-edit">Bearbeiten</button>
              <button type="button" class="btn btn-sm btn-ghost btn-tb-del">Löschen</button>
            </div>
          </li>
        `).join('')}</ul>`;
    tbListHost.querySelectorAll('.btn-tb-edit').forEach((btn) => {
      btn.addEventListener('click', () => openTbForm(textbausteine.find((t) => t.id === btn.closest('li').dataset.id)));
    });
    tbListHost.querySelectorAll('.btn-tb-del').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.closest('li').dataset.id;
        const t = textbausteine.find((x) => x.id === id);
        if (!confirmDelete(`Textbaustein "${t.titel}" wirklich löschen?`)) return;
        await remove('textbausteine', id);
        const i = textbausteine.findIndex((x) => x.id === id);
        textbausteine.splice(i, 1);
        renderTbList();
        toast('Textbaustein gelöscht');
      });
    });
  }
  function openTbForm(t) {
    const isEdit = !!t;
    const data = t || { id: uid(), titel: '', text: '', kategorie: 'beide' };
    const { body, close } = openModal({
      title: isEdit ? 'Textbaustein bearbeiten' : 'Neuer Textbaustein',
      bodyHtml: `
        <form id="tb-form">
          <div class="form-grid">
            <div class="field col-span-2"><label>Titel *</label><input name="titel" required value="${escapeHtml(data.titel)}"></div>
            <div class="field col-span-2"><label>Verwendung</label>
              <select name="kategorie">${TEXTBAUSTEIN_KATEGORIEN.map((k) => `<option value="${k.id}" ${k.id === data.kategorie ? 'selected' : ''}>${escapeHtml(k.titel)}</option>`).join('')}</select>
            </div>
            <div class="field col-span-2"><label>Text *</label><textarea name="text" required style="min-height:100px">${escapeHtml(data.text)}</textarea></div>
          </div>
          <div class="modal-actions">
            <span class="spacer"></span>
            <button type="button" class="btn" id="btn-cancel">Abbrechen</button>
            <button type="submit" class="btn btn-primary">Speichern</button>
          </div>
        </form>
      `,
    });
    body.querySelector('#btn-cancel').addEventListener('click', close);
    body.querySelector('#tb-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = { ...data, titel: (fd.get('titel') || '').toString().trim(), text: (fd.get('text') || '').toString().trim(), kategorie: fd.get('kategorie') || 'beide' };
      if (!updated.titel || !updated.text) return;
      await put('textbausteine', updated);
      if (!isEdit) textbausteine.push(updated);
      else Object.assign(t, updated);
      textbausteine.sort((a, b) => (a.titel || '').localeCompare(b.titel || ''));
      toast(isEdit ? 'Textbaustein aktualisiert' : 'Textbaustein angelegt', 'success');
      close();
      renderTbList();
    });
  }
  renderTbList();
  container.querySelector('#btn-tb-new').addEventListener('click', () => openTbForm());

  const markenListHost = container.querySelector('#marken-list');
  function renderMarkenList() {
    markenListHost.innerHTML = marken.length === 0
      ? '<p class="text-mute">Noch keine Marken angelegt.</p>'
      : `<ul class="cal-event-list">${marken.map((m) => `
          <li data-id="${m.id}">
            <div class="flex-row" style="align-items:center;gap:10px">
              <div style="width:36px;height:36px;border:1px solid var(--border);border-radius:6px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:var(--card-2);flex-shrink:0">
                ${m.logoDataUrl ? `<img src="${escapeHtml(m.logoDataUrl)}" alt="" style="max-width:100%;max-height:100%;object-fit:contain">` : '<span style="font-size:10px" class="text-mute">–</span>'}
              </div>
              <strong>${escapeHtml(m.name)}</strong>
            </div>
            <div class="flex-row">
              <button type="button" class="btn btn-sm btn-ghost btn-marke-edit">Bearbeiten</button>
              <button type="button" class="btn btn-sm btn-ghost btn-marke-del">Löschen</button>
            </div>
          </li>
        `).join('')}</ul>`;
    markenListHost.querySelectorAll('.btn-marke-edit').forEach((btn) => {
      btn.addEventListener('click', () => openMarkeForm(marken.find((m) => m.id === btn.closest('li').dataset.id)));
    });
    markenListHost.querySelectorAll('.btn-marke-del').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.closest('li').dataset.id;
        const m = marken.find((x) => x.id === id);
        if (!confirmDelete(`Marke "${m.name}" wirklich löschen? Projekte, die diese Marke nutzen, fallen danach auf die Firmendaten zurück.`)) return;
        await remove('marken', id);
        const i = marken.findIndex((x) => x.id === id);
        marken.splice(i, 1);
        renderMarkenList();
        toast('Marke gelöscht');
      });
    });
  }
  function openMarkeForm(m) {
    const isEdit = !!m;
    const data = m || { id: uid(), name: '', logoDataUrl: '', strasse: '', plzOrt: '', telefon: '', email: '', website: '' };
    const { body, close } = openModal({
      title: isEdit ? 'Marke bearbeiten' : 'Neue Marke',
      bodyHtml: `
        <form id="marke-form">
          <div class="form-grid">
            <div class="field col-span-2">
              <label>Logo (für PDFs)</label>
              <div class="flex-row" style="align-items:flex-start">
                <div id="marke-logo-preview" style="width:88px;height:88px;border:1px solid var(--border);border-radius:8px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:var(--card-2);flex-shrink:0">
                  ${data.logoDataUrl ? `<img src="${escapeHtml(data.logoDataUrl)}" alt="Logo" style="max-width:100%;max-height:100%;object-fit:contain">` : '<span class="text-mute" style="font-size:11px">Kein Logo</span>'}
                </div>
                <div class="flex-row flex-wrap">
                  <label class="btn btn-sm" style="cursor:pointer">
                    Logo hochladen
                    <input type="file" id="marke-logo-input" accept="image/*" hidden>
                  </label>
                  ${data.logoDataUrl ? '<button type="button" class="btn btn-sm btn-danger" id="btn-marke-logo-remove">Entfernen</button>' : ''}
                </div>
              </div>
            </div>
            <div class="field col-span-2"><label>Name *</label><input name="name" required value="${escapeHtml(data.name)}"></div>
          </div>
          <p class="hint" style="margin-top:10px">Die folgenden Felder sind optional – leer gelassen, gelten die Firmendaten weiter.</p>
          <div class="form-grid">
            <div class="field"><label>Straße &amp; Hausnr.</label><input name="strasse" value="${escapeHtml(data.strasse || '')}"></div>
            <div class="field"><label>PLZ &amp; Ort</label><input name="plzOrt" value="${escapeHtml(data.plzOrt || '')}"></div>
            <div class="field"><label>Telefon</label><input name="telefon" value="${escapeHtml(data.telefon || '')}"></div>
            <div class="field"><label>E-Mail</label><input type="email" name="email" value="${escapeHtml(data.email || '')}"></div>
            <div class="field col-span-2"><label>Website</label><input name="website" value="${escapeHtml(data.website || '')}"></div>
          </div>
          <div class="modal-actions">
            <span class="spacer"></span>
            <button type="button" class="btn" id="btn-cancel">Abbrechen</button>
            <button type="submit" class="btn btn-primary">Speichern</button>
          </div>
        </form>
      `,
    });
    body.querySelector('#marke-logo-input').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const blob = await compressImage(file, { maxWidth: 400, quality: 0.9 });
        data.logoDataUrl = await blobToDataUrl(blob);
        body.querySelector('#marke-logo-preview').innerHTML = `<img src="${data.logoDataUrl}" alt="Logo" style="max-width:100%;max-height:100%;object-fit:contain">`;
      } catch (err) {
        toast(err.message, 'danger');
      }
    });
    const markeLogoRemoveBtn = body.querySelector('#btn-marke-logo-remove');
    if (markeLogoRemoveBtn) {
      markeLogoRemoveBtn.addEventListener('click', () => {
        data.logoDataUrl = '';
        body.querySelector('#marke-logo-preview').innerHTML = '<span class="text-mute" style="font-size:11px">Kein Logo</span>';
        markeLogoRemoveBtn.remove();
      });
    }
    body.querySelector('#btn-cancel').addEventListener('click', close);
    body.querySelector('#marke-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = {
        ...data,
        name: (fd.get('name') || '').toString().trim(),
        strasse: (fd.get('strasse') || '').toString().trim(),
        plzOrt: (fd.get('plzOrt') || '').toString().trim(),
        telefon: (fd.get('telefon') || '').toString().trim(),
        email: (fd.get('email') || '').toString().trim(),
        website: (fd.get('website') || '').toString().trim(),
      };
      if (!updated.name) return;
      await put('marken', updated);
      if (!isEdit) marken.push(updated);
      else Object.assign(m, updated);
      marken.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      toast(isEdit ? 'Marke aktualisiert' : 'Marke angelegt', 'success');
      close();
      renderMarkenList();
    });
  }
  renderMarkenList();
  container.querySelector('#btn-marke-new').addEventListener('click', () => openMarkeForm());

  container.querySelector('#logo-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const blob = await compressImage(file, { maxWidth: 400, quality: 0.9 });
      const dataUrl = await blobToDataUrl(blob);
      await setSettings({ logoDataUrl: dataUrl });
      toast('Logo gespeichert', 'success');
      render(container);
    } catch (err) {
      toast(err.message, 'danger');
    }
  });
  const logoRemoveBtn = container.querySelector('#btn-logo-remove');
  if (logoRemoveBtn) {
    logoRemoveBtn.addEventListener('click', async () => {
      await setSettings({ logoDataUrl: '' });
      toast('Logo entfernt');
      render(container);
    });
  }

  container.querySelector('#firma-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const update = {};
    for (const key of ['firmenname', 'strasse', 'plzOrt', 'telefon', 'email', 'ustId', 'steuernummer', 'iban', 'bic', 'bank', 'inhaber']) {
      update[key] = (fd.get(key) || '').toString().trim();
    }
    update.kleinunternehmer = fd.get('kleinunternehmer') === 'on';
    update.rechtsform = fd.get('rechtsform') || 'kapitalgesellschaft';
    update.gewerbesteuerHebesatz = Number(fd.get('gewerbesteuerHebesatz')) || 0;
    await setSettings(update);
    toast('Firmendaten gespeichert', 'success');
  });

  const layoutPreview = container.querySelector('#layout-preview');
  const layoutPreviewHeader = container.querySelector('#layout-preview-header');
  const layoutPreviewFooter = container.querySelector('#layout-preview-footer');
  const layoutAkzentInput = container.querySelector('#layout-akzent');
  const layoutSchriftInput = container.querySelector('#layout-schriftgroesse');
  const layoutLogoPosInput = container.querySelector('#layout-logo-position');
  const layoutFooterZusatzInput = container.querySelector('#layout-footer-zusatz');
  layoutAkzentInput.addEventListener('input', () => {
    layoutPreview.style.setProperty('--dok-akzent', layoutAkzentInput.value);
  });
  layoutSchriftInput.addEventListener('input', () => {
    layoutPreview.style.setProperty('--dok-fontsize', `${Number(layoutSchriftInput.value) || 10}px`);
  });
  layoutLogoPosInput.addEventListener('change', () => {
    const pos = layoutLogoPosInput.value;
    layoutPreviewHeader.style.justifyContent = pos === 'rechts' ? 'flex-end' : pos === 'mittig' ? 'center' : 'space-between';
    const titelEl = layoutPreviewHeader.querySelector('.dlp-titel');
    if (titelEl) titelEl.hidden = pos === 'mittig';
  });
  layoutFooterZusatzInput.addEventListener('input', () => {
    const zusatz = layoutFooterZusatzInput.value.trim();
    layoutPreviewFooter.innerHTML = `${zusatz ? `${escapeHtml(zusatz)}<br>` : ''}${escapeHtml(settings.firmenname || 'Musterfirma GmbH')} · Fußzeile bleibt immer am unteren Rand`;
  });
  container.querySelector('#layout-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await setSettings({
      dokAkzentfarbe: (fd.get('dokAkzentfarbe') || '#0f1b2d').toString(),
      dokSchriftgroesse: Number(fd.get('dokSchriftgroesse')) || 10,
      dokLogoPosition: (fd.get('dokLogoPosition') || 'links').toString(),
      dokLogoGroesse: (fd.get('dokLogoGroesse') || 'mittel').toString(),
      dokStandardansicht: (fd.get('dokStandardansicht') || 'formular').toString(),
      dokFooterFirmendaten: fd.get('dokFooterFirmendaten') === 'on',
      dokFooterSteuerdaten: fd.get('dokFooterSteuerdaten') === 'on',
      dokFooterBankverbindung: fd.get('dokFooterBankverbindung') === 'on',
      dokFooterSeitenzahl: fd.get('dokFooterSeitenzahl') === 'on',
      dokFooterZusatztext: (fd.get('dokFooterZusatztext') || '').toString().trim(),
    });
    toast('Layout gespeichert', 'success');
  });

  container.querySelector('#kalk-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await setSettings({ standardAufschlagProzent: Number(fd.get('standardAufschlagProzent')) || 0 });
    toast('Kalkulationseinstellungen gespeichert', 'success');
  });

  container.querySelector('#buch-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await setSettings({
      stundensatz: Number(fd.get('stundensatz')) || 0,
      datevBeraterNr: (fd.get('datevBeraterNr') || '').toString().trim(),
      datevMandantNr: (fd.get('datevMandantNr') || '').toString().trim(),
      datevErloesKonto: (fd.get('datevErloesKonto') || '8400').toString().trim(),
      datevAufwandKonto: (fd.get('datevAufwandKonto') || '4900').toString().trim(),
      ustvaZeitraum: fd.get('ustvaZeitraum') === 'vierteljaehrlich' ? 'vierteljaehrlich' : 'monatlich',
    });
    toast('Gespeichert', 'success');
  });

  container.querySelector('#ai-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await setSettings({
      aiWorkerUrl: (fd.get('aiWorkerUrl') || '').toString().trim(),
      aiAppSecret: (fd.get('aiAppSecret') || '').toString().trim(),
      autoKundeAusAnfrage: fd.get('autoKundeAusAnfrage') === 'on',
      autoTerminAusAnfrage: fd.get('autoTerminAusAnfrage') === 'on',
      autoBelegAusRechnungLieferant: fd.get('autoBelegAusRechnungLieferant') === 'on',
      angebotAutoVersandBeiFreigabe: fd.get('angebotAutoVersandBeiFreigabe') === 'on',
      mahnungenAutoVersand: fd.get('mahnungenAutoVersand') === 'on',
    });
    toast('KI-Einstellungen gespeichert', 'success');
  });

  container.querySelector('#kibuerokraft-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await setSettings({
      kiBuerokraftApiUrl: (fd.get('kiBuerokraftApiUrl') || '').toString().trim(),
      kiWebhookUrl: (fd.get('kiWebhookUrl') || '').toString().trim(),
    });
    toast('KI-Bürokraft-Einstellungen gespeichert', 'success');
  });

  container.querySelector('#google-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const patch = {
      googleClientId: (fd.get('googleClientId') || '').toString().trim(),
      googleCalendarId: (fd.get('googleCalendarId') || 'primary').toString().trim() || 'primary',
    };
    await setSettings(patch);
    // Cache in google.js sofort nachziehen, damit ein direkt folgender Klick
    // auf "Mit Google verbinden" nicht noch die alte/leere Client-ID aus dem
    // beim App-Start gefüllten Cache verwendet.
    google.updateCachedSettings(patch);
    toast('Google-Einstellungen gespeichert', 'success');
  });

  container.querySelector('#btn-google-connect').addEventListener('click', async () => {
    try {
      await google.connect();
      toast('Mit Google verbunden', 'success');
      render(container);
    } catch (err) {
      toast(err.message, 'danger');
    }
  });

  container.querySelector('#btn-google-disconnect').addEventListener('click', () => {
    google.disconnect();
    toast('Google-Verbindung getrennt');
    render(container);
  });

  container.querySelector('#btn-signature-import')?.addEventListener('click', async () => {
    const btn = container.querySelector('#btn-signature-import');
    btn.disabled = true;
    btn.textContent = 'Lädt ...';
    try {
      const html = await google.getSignature();
      const text = htmlSignaturZuText(html);
      container.querySelector('textarea[name="emailSignature"]').value = text;
      toast(text ? 'Signatur aus Gmail übernommen – bitte prüfen und bei Bedarf anpassen' : 'In Gmail ist aktuell keine Signatur hinterlegt', text ? 'success' : 'info');
    } catch (err) {
      toast(`Übernehmen fehlgeschlagen: ${err.message}`, 'danger');
    }
    btn.disabled = false;
    btn.textContent = 'Aus Gmail übernehmen';
  });

  container.querySelector('#signature-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await setSettings({ emailSignature: (fd.get('emailSignature') || '').toString() });
    toast('Signatur gespeichert', 'success');
  });

  container.querySelector('#agb-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await setSettings({
      agbText: (fd.get('agbText') || '').toString(),
      widerrufText: (fd.get('widerrufText') || '').toString(),
    });
    toast('AGB/Widerrufsbelehrung gespeichert', 'success');
  });

  container.querySelector('#begruessung-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const neuAktiv = fd.get('begruessungsmailAktiv') === 'on';
    // Beim Umschalten von AUS auf AN: alle bereits bestehenden Kunden als
    // "übersprungen" markieren, damit der nächste Hintergrund-Check (siehe
    // pushTriggers.js checkBegruessungsmails) nicht allen Bestandskunden auf
    // einen Schlag eine "Willkommen"-Mail schickt, sondern nur echten
    // Neuanlagen ab jetzt.
    if (neuAktiv && !settings.begruessungsmailAktiv) {
      const bestandskunden = await getAll('kunden');
      for (const k of bestandskunden) {
        if (!k.begruessungsmailGesendetAm) {
          await put('kunden', { ...k, begruessungsmailGesendetAm: 'uebersprungen (Bestandskunde bei Aktivierung)' });
        }
      }
    }
    await setSettings({
      begruessungsmailAktiv: neuAktiv,
      begruessungsmailText: (fd.get('begruessungsmailText') || '').toString(),
    });
    toast('Begrüßungsmail-Einstellungen gespeichert', 'success');
    render(container);
  });

  container.querySelector('#lexoffice-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await setSettings({
      lexofficeWorkerUrl: (fd.get('lexofficeWorkerUrl') || '').toString().trim(),
      lexofficeAppSecret: (fd.get('lexofficeAppSecret') || '').toString().trim(),
    });
    toast('lexoffice-Einstellungen gespeichert', 'success');
    render(container);
  });

  container.querySelector('#qonto-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await setSettings({
      qontoWorkerUrl: (fd.get('qontoWorkerUrl') || '').toString().trim(),
      qontoAppSecret: (fd.get('qontoAppSecret') || '').toString().trim(),
    });
    toast('Qonto-Einstellungen gespeichert', 'success');
    render(container);
  });

  container.querySelector('#social-connect-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const patch = {
      metaAppId: (fd.get('metaAppId') || '').toString().trim(),
      socialPublishWorkerUrl: (fd.get('socialPublishWorkerUrl') || '').toString().trim(),
      socialPublishAppSecret: (fd.get('socialPublishAppSecret') || '').toString().trim(),
    };
    await setSettings(patch);
    metaSocial.updateCachedSettings(patch);
    toast('Social-Media-Einstellungen gespeichert', 'success');
  });

  container.querySelector('#btn-meta-connect').addEventListener('click', async () => {
    try {
      await metaSocial.connect();
      toast('Mit Facebook verbunden', 'success');
      render(container);
    } catch (err) {
      toast(err.message, 'danger');
    }
  });

  container.querySelector('#btn-meta-disconnect').addEventListener('click', () => {
    metaSocial.disconnect();
    toast('Facebook-Verbindung getrennt');
    render(container);
  });

  container.querySelector('#btn-lexoffice-test').addEventListener('click', async (e) => {
    const btn = e.target;
    btn.disabled = true;
    btn.textContent = 'Teste ...';
    try {
      const profile = await lexoffice.testConnection();
      toast(`Verbindung erfolgreich${profile?.companyName ? ` (${profile.companyName})` : ''}`, 'success');
    } catch (err) {
      toast(err.message, 'danger');
    }
    btn.disabled = false;
    btn.textContent = 'Verbindung testen';
  });

  container.querySelector('#btn-lexoffice-arbeitsstunde-choose').addEventListener('click', async (e) => {
    const btn = e.target;
    btn.disabled = true;
    btn.textContent = 'Lade ...';
    let artikel;
    try {
      artikel = await lexoffice.fetchArtikel();
    } catch (err) {
      toast(err.message, 'danger');
      btn.disabled = false;
      btn.textContent = 'Artikel wählen ...';
      return;
    }
    btn.disabled = false;
    btn.textContent = 'Artikel wählen ...';
    const { body, close } = openModal({
      title: 'Arbeitsstunde-Artikel wählen',
      bodyHtml: `
        <p class="hint">Wähle den Artikel aus deinem lexoffice-Artikelstamm, der beim Übertragen einer Zeiterfassung als Menge (Stunden) verwendet wird.</p>
        <table class="data-table">
          <thead><tr><th>Bezeichnung</th><th>Einheit</th><th class="text-right">Preis</th><th></th></tr></thead>
          <tbody>
            ${artikel.map((a) => `
              <tr>
                <td>${escapeHtml(a.title || a.name || '')}</td>
                <td>${escapeHtml(a.unitName || '')}</td>
                <td class="text-right">${a.price?.netPrice != null ? `${a.price.netPrice.toFixed(2)} €` : ''}</td>
                <td><button type="button" class="btn btn-sm" data-id="${escapeHtml(a.id)}" data-name="${escapeHtml(a.title || a.name || '')}">Wählen</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="modal-actions"><span class="spacer"></span><button type="button" class="btn" id="btn-cancel">Schließen</button></div>
      `,
    });
    body.querySelectorAll('button[data-id]').forEach((choose) => {
      choose.addEventListener('click', async () => {
        await setSettings({ lexofficeArbeitsstundeArtikelId: choose.dataset.id, lexofficeArbeitsstundeArtikelName: choose.dataset.name });
        toast('Arbeitsstunde-Artikel gespeichert', 'success');
        close();
        render(container);
      });
    });
    body.querySelector('#btn-cancel').addEventListener('click', close);
  });

  const pushVapidForm = container.querySelector('#push-vapid-form');
  if (pushVapidForm) {
    pushVapidForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await setSettings({ pushVapidKey: (fd.get('pushVapidKey') || '').toString().trim() });
      toast('Einstellungen gespeichert', 'success');
      render(container);
    });
  }

  const pushToggleBtn = container.querySelector('#btn-push-toggle');
  if (pushToggleBtn) {
    pushToggleBtn.addEventListener('click', async () => {
      pushToggleBtn.disabled = true;
      try {
        if (pushSubscribed) {
          await push.unsubscribe();
          toast('Benachrichtigungen auf diesem Gerät deaktiviert', 'success');
        } else {
          await push.subscribe();
          toast('Benachrichtigungen auf diesem Gerät aktiviert', 'success');
        }
      } catch (err) {
        toast(err.message, 'danger');
      }
      render(container);
    });
  }

  container.querySelector('#nr-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await setSettings({
      angebotPrefix: fd.get('angebotPrefix') || 'AN-',
      auftragsbestaetigungPrefix: fd.get('auftragsbestaetigungPrefix') || 'AB-',
      rechnungPrefix: fd.get('rechnungPrefix') || 'RE-',
      standardSteuersatz: Number(fd.get('standardSteuersatz')) || 19,
      angebotGueltigTage: Number(fd.get('angebotGueltigTage')) || 30,
      zahlungszielTage: Number(fd.get('zahlungszielTage')) || 14,
      mahnfristTage: Number(fd.get('mahnfristTage')) || 10,
      angebotNachfassTage: Number(fd.get('angebotNachfassTage')) || 7,
      mahnGebuehr: [0, Number(fd.get('mahn1')) || 0, Number(fd.get('mahn2')) || 0, Number(fd.get('mahn3')) || 0],
      skontoProzentStandard: Number(fd.get('skontoProzentStandard')) || 0,
      skontoTageStandard: Number(fd.get('skontoTageStandard')) || 0,
    });
    toast('Einstellungen gespeichert', 'success');
  });

  container.querySelector('#pw-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await setSettings({
      passcode: (fd.get('passcode') || '').toString().trim(),
      autoLockMinuten: Math.max(0, Number(fd.get('autoLockMinuten')) || 0),
    });
    toast('Zugangscode gespeichert. Wird nach Neuladen aktiv.', 'success');
  });

  renderInstallSection(container.querySelector('#install-host'));

  container.querySelector('#btn-export').addEventListener('click', async () => {
    const data = await exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neuverdrahtet-verwaltung-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Export erstellt', 'success');
  });

  const fileInput = container.querySelector('#import-file');
  container.querySelector('#btn-import').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    if (!confirmDelete('Import fügt Daten hinzu bzw. überschreibt vorhandene Einträge mit gleicher ID. Fortfahren?')) {
      fileInput.value = '';
      return;
    }
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      await importAll(data, { replace: false });
      toast('Import erfolgreich. Seite wird neu geladen.', 'success');
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      toast('Import fehlgeschlagen: ' + err.message, 'danger');
    }
    fileInput.value = '';
  });

  if (FIREBASE_ENABLED) {
    const migrateHost = container.querySelector('#migrate-host');
    container.querySelector('#btn-migrate-check').addEventListener('click', async () => {
      migrateHost.innerHTML = '<p class="hint">Suche lokale Daten auf diesem Gerät ...</p>';
      let preview;
      try {
        preview = await previewLegacyData();
      } catch (err) {
        migrateHost.innerHTML = `<p class="hint">Fehler beim Prüfen: ${escapeHtml(err.message)}</p>`;
        return;
      }
      if (preview.total === 0) {
        migrateHost.innerHTML = '<p class="hint">Keine lokalen Altdaten auf diesem Gerät gefunden.</p>';
        return;
      }
      const rows = Object.entries(preview.counts).map(([store, count]) => `<li>${escapeHtml(store)}: ${count} Datensätze</li>`).join('');
      migrateHost.innerHTML = `
        <p class="hint">Gefunden (insgesamt ${preview.total} Datensätze):</p>
        <ul class="cal-event-list">${rows}</ul>
        <button class="btn btn-primary" id="btn-migrate-run">Jetzt in die gemeinsame Datenbank übertragen</button>
      `;
      migrateHost.querySelector('#btn-migrate-run').addEventListener('click', async () => {
        if (!confirmDelete(`${preview.total} Datensätze jetzt übertragen? Bestehende Einträge mit gleicher ID in der gemeinsamen Datenbank werden dabei überschrieben.`)) return;
        migrateHost.innerHTML = '<p class="hint">Übertrage Daten ...</p>';
        const result = await migrateLegacyData();
        const summary = Object.entries(result).map(([store, r]) => {
          const failedNote = r.failed > 0 ? ` <span style="color:var(--danger)">(${r.failed} fehlgeschlagen, meist zu große Fotos/Belege)</span>` : '';
          return `<li>${escapeHtml(store)}: ${r.migrated} / ${r.total} übertragen${failedNote}</li>`;
        }).join('');
        migrateHost.innerHTML = `<p class="hint">Fertig:</p><ul class="cal-event-list">${summary}</ul><p class="hint">Bitte die Seite neu laden, damit die neuen Daten überall angezeigt werden.</p>`;
        toast('Altdaten übertragen', 'success');
      });
    });
  }

  container.querySelector('#drive-backup-enabled').addEventListener('change', async (e) => {
    await setSettings({ driveBackupEnabled: e.target.checked });
    toast(e.target.checked ? 'Automatisches Backup aktiviert' : 'Automatisches Backup deaktiviert', 'success');
  });

  container.querySelector('#btn-backup-now').addEventListener('click', async () => {
    const btn = container.querySelector('#btn-backup-now');
    btn.disabled = true;
    btn.textContent = 'Sichere ...';
    try {
      await google.runBackupNow();
      const updated = await getSettings();
      container.querySelector('#drive-backup-last').textContent = `Letztes Backup: ${formatDateTime(updated.driveBackupLastAt)}`;
      toast('Backup zu Google Drive hochgeladen', 'success');
    } catch (err) {
      toast(`Backup fehlgeschlagen: ${err.message}`, 'danger');
    }
    btn.disabled = false;
    btn.textContent = '☁️ Jetzt sichern';
  });

  container.querySelector('#btn-backup-list').addEventListener('click', async () => {
    const listHost = container.querySelector('#drive-backup-list-host');
    listHost.innerHTML = '<p class="text-mute">Lädt ...</p>';
    try {
      const files = await google.listDriveBackups();
      if (files.length === 0) {
        listHost.innerHTML = '<p class="text-mute">Noch keine Backups in Drive vorhanden.</p>';
        return;
      }
      listHost.innerHTML = `<ul class="cal-event-list">${files.map((f) => `
        <li>
          <div>
            <strong>${escapeHtml(f.name)}</strong>
            <div class="text-mute">${escapeHtml(formatDateTime(f.createdTime))}</div>
          </div>
          <button class="btn btn-sm" data-fileid="${f.id}">Wiederherstellen</button>
        </li>
      `).join('')}</ul>`;
      listHost.querySelectorAll('button[data-fileid]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirmDelete('Dieses Backup wiederherstellen? Vorhandene Einträge mit gleicher ID werden überschrieben.')) return;
          btn.disabled = true;
          btn.textContent = 'Lädt ...';
          try {
            const text = await google.downloadDriveFileContent(btn.dataset.fileid);
            const data = JSON.parse(text);
            await importAll(data, { replace: false });
            toast('Wiederherstellung erfolgreich. Seite wird neu geladen.', 'success');
            setTimeout(() => window.location.reload(), 1200);
          } catch (err) {
            toast(`Wiederherstellung fehlgeschlagen: ${err.message}`, 'danger');
            btn.disabled = false;
            btn.textContent = 'Wiederherstellen';
          }
        });
      });
    } catch (err) {
      listHost.innerHTML = `<p class="text-mute">Fehler beim Laden: ${escapeHtml(err.message)}</p>`;
    }
  });

  const resetLabels = { rechnungen: 'Rechnungen', angebote: 'Angebote', mahnungen: 'Mahnungen' };
  container.querySelector('#reset-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const bereiche = Array.from(e.target.querySelectorAll('input[name="bereich"]:checked')).map((c) => c.value);
    if (!bereiche.length) {
      toast('Bitte mindestens einen Bereich auswählen', 'info');
      return;
    }
    const namen = bereiche.map((b) => resetLabels[b]).join(', ');
    if (!confirmDelete(`${namen} wirklich unwiderruflich löschen? Das betrifft auch bereits versendete/gesperrte Einträge und kann nicht rückgängig gemacht werden.`)) return;
    for (const bereich of bereiche) {
      await clearStore(bereich);
    }
    if (bereiche.includes('rechnungen')) await setSettings({ rechnungNummerDatum: '', rechnungNummerZaehler: 0 });
    if (bereiche.includes('angebote')) await setSettings({ angebotNummerDatum: '', angebotNummerZaehler: 0 });
    toast(`${namen} gelöscht`, 'success');
    e.target.querySelectorAll('input[name="bereich"]').forEach((c) => { c.checked = false; });
  });
}
