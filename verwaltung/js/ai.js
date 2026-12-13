import { getSettings } from './db.js';
import { todayISO } from './utils.js';

export async function generateAngebotFromStichpunkte({ stichpunkte, kundeName, katalog, ort }) {
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) {
    throw new Error('KI-Funktion ist noch nicht eingerichtet (Einstellungen → KI-Angebotserstellung).');
  }
  const res = await fetch(settings.aiWorkerUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-App-Secret': settings.aiAppSecret || '',
    },
    body: JSON.stringify({
      stichpunkte,
      kundeName,
      katalog: (katalog || []).map((k) => ({ bezeichnung: k.bezeichnung, einheit: k.einheit, preis: k.preis, steuersatz: k.steuersatz })),
      standardSteuersatz: settings.standardSteuersatz,
      ort,
    }),
  });
  if (!res.ok) {
    let message = `Fehler (${res.status})`;
    try {
      const data = await res.json();
      if (data.error) message = data.error;
    } catch { /* ignore parse error */ }
    throw new Error(message);
  }
  return res.json();
}

/**
 * Erstellt aus gesprochenen/diktierten Stichpunkten strukturierte Daten für
 * einen neuen Kunden, ein neues Projekt, einen neuen Termin oder den Inhalt
 * eines Berichts/Protokolls ("Mit KI aus Sprache erstellen" in den
 * jeweiligen Ansichten). entityType: 'kunde' | 'projekt' | 'termin' |
 * 'bericht'. kontext liefert bei Bedarf bereits vorhandene Stammdaten (z.B.
 * Kundenliste, Gewerke, Terminarten), aus denen die KI gezielt eine ID
 * auswählen kann, statt Namen frei zu erfinden.
 */
export async function generateEntityFromStichpunkte({ entityType, stichpunkte, kontext }) {
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) {
    throw new Error('KI-Funktion ist noch nicht eingerichtet (Einstellungen → KI-Angebotserstellung).');
  }
  const res = await fetch(settings.aiWorkerUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-App-Secret': settings.aiAppSecret || '',
    },
    body: JSON.stringify({ action: 'entity-stichpunkte', entityType, stichpunkte, heute: todayISO(), kontext: kontext || {} }),
  });
  if (!res.ok) {
    let message = `Fehler (${res.status})`;
    try {
      const data = await res.json();
      if (data.error) message = data.error;
    } catch { /* ignore parse error */ }
    throw new Error(message);
  }
  return res.json();
}

/** Liest ein hochgeladenes fremdes Angebot (PDF/Foto, z.B. von einem Mitbewerber) per KI aus und übernimmt dessen Positionen. */
export async function extractAngebotFromFremdPdf({ fileDataUrl, standardSteuersatz }) {
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) {
    throw new Error('KI-Funktion ist noch nicht eingerichtet (Einstellungen → KI-Angebotserstellung).');
  }
  const res = await fetch(settings.aiWorkerUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-App-Secret': settings.aiAppSecret || '',
    },
    body: JSON.stringify({ action: 'angebot-pdf-import', fileDataUrl, standardSteuersatz: standardSteuersatz || settings.standardSteuersatz }),
  });
  if (!res.ok) {
    let message = `Fehler (${res.status})`;
    try {
      const data = await res.json();
      if (data.error) message = data.error;
    } catch { /* ignore parse error */ }
    throw new Error(message);
  }
  return res.json();
}

/**
 * Baut per KI ein Formular (Name/Beschreibung/Felder) für den freien
 * Formular-Baukasten (verwaltung/js/views/formulare.js) nach - entweder aus
 * einer hochgeladenen Vorlage (PDF/Foto eines bestehenden Formulars) oder aus
 * frei diktierten Stichpunkten, was erfasst werden soll. Mindestens eines der
 * beiden Felder muss gesetzt sein.
 */
export async function generateFormularFelder({ stichpunkte, fileDataUrl }) {
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) {
    throw new Error('KI-Funktion ist noch nicht eingerichtet (Einstellungen → KI-Angebotserstellung).');
  }
  const res = await fetch(settings.aiWorkerUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-App-Secret': settings.aiAppSecret || '',
    },
    body: JSON.stringify({ action: 'formular-generieren', stichpunkte, fileDataUrl }),
  });
  if (!res.ok) {
    let message = `Fehler (${res.status})`;
    try {
      const data = await res.json();
      if (data.error) message = data.error;
    } catch { /* ignore parse error */ }
    throw new Error(message);
  }
  return res.json();
}

/** Ordnet eine Charge von E-Mails per KI in Kategorien ein (kundenanfrage/rechnung-lieferant/werbung/sonstiges). */
export async function classifyEmails({ emails }) {
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) {
    throw new Error('KI-Funktion ist noch nicht eingerichtet (Einstellungen → KI-Angebotserstellung).');
  }
  // Läuft unbeaufsichtigt im Hintergrund (siehe classifyPendingEmails in
  // emailsync.js) - ohne Timeout würde ein hängender Worker-Aufruf die
  // komplette restliche Kategorisierung für immer blockieren, statt nur
  // diesen einen Batch zu überspringen.
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 45000);
  let res;
  try {
    res = await fetch(settings.aiWorkerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-App-Secret': settings.aiAppSecret || '',
      },
      body: JSON.stringify({ action: 'email-classify', emails, heute: todayISO() }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Zeitüberschreitung beim KI-Worker (keine Antwort innerhalb von 45s).');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
  if (!res.ok) {
    let message = `Fehler (${res.status})`;
    try {
      const data = await res.json();
      if (data.error) message = data.error;
    } catch { /* ignore parse error */ }
    throw new Error(message);
  }
  return res.json();
}

/**
 * Lässt einen fotografierten Beleg, ein PDF oder eine XRechnung (elektronische
 * Rechnung im XML-Format) per KI auslesen (Händler/Datum/Betrag/Kategorie).
 * Genau eines angeben: imageDataUrl (Foto/PDF als Data-URL), xmlText (reiner
 * XML-Inhalt einer XRechnung) oder belegUrl (bereits hochgeladener Beleg,
 * z.B. eine Firebase-Storage-URL - wird vom Worker server-seitig geladen,
 * da Firebase Storage kein Cross-Origin-fetch() aus dem Browser erlaubt).
 */
export async function analyzeBeleg({ imageDataUrl, xmlText, belegUrl, kategorien }) {
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) {
    throw new Error('KI-Funktion ist noch nicht eingerichtet (Einstellungen → KI-Angebotserstellung).');
  }
  const res = await fetch(settings.aiWorkerUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-App-Secret': settings.aiAppSecret || '',
    },
    body: JSON.stringify({ action: 'beleg-scan', imageDataUrl, xmlText, belegUrl, kategorien }),
  });
  if (!res.ok) {
    let message = `Fehler (${res.status})`;
    try {
      const data = await res.json();
      if (data.error) message = data.error;
    } catch { /* ignore parse error */ }
    throw new Error(message);
  }
  return res.json();
}

/** Erzeugt aus einem Foto Social-Media-Texte (Instagram/Facebook/LinkedIn/Google Unternehmensprofil) samt Alt-Text und Hashtags. */
export async function generateSocialPost({ imageDataUrl, firmenname, ort, gewerk, leistung, kontext }) {
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) {
    throw new Error('KI-Funktion ist noch nicht eingerichtet (Einstellungen → KI-Angebotserstellung).');
  }
  const res = await fetch(settings.aiWorkerUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-App-Secret': settings.aiAppSecret || '',
    },
    body: JSON.stringify({ action: 'social-post', imageDataUrl, firmenname, ort, gewerk, leistung, kontext }),
  });
  if (!res.ok) {
    let message = `Fehler (${res.status})`;
    try {
      const data = await res.json();
      if (data.error) message = data.error;
    } catch { /* ignore parse error */ }
    throw new Error(message);
  }
  return res.json();
}

/**
 * Recherchiert per KI (Claude Web-Search) marktübliche Netto-Einzelpreise für
 * unbepreiste Positionen, z.B. nach einem GAEB-Import. Batcht in Gruppen von
 * 15 Positionen, um Tokens/Latenz pro Worker-Aufruf zu begrenzen. Gibt eine
 * flache Liste `{ index, einzelpreis, gefunden, quelle }` zurück, wobei
 * `index` sich auf die Position im übergebenen `positionen`-Array bezieht.
 */
export async function rechercherePreiseFuerPositionen(positionen) {
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) {
    throw new Error('KI-Funktion ist noch nicht eingerichtet (Einstellungen → KI-Angebotserstellung).');
  }
  const BATCH_SIZE = 15;
  const ergebnisse = [];
  for (let start = 0; start < positionen.length; start += BATCH_SIZE) {
    const batch = positionen.slice(start, start + BATCH_SIZE);
    // Web-Search-Recherche pro Batch dauert deutlich länger als ein normaler
    // KI-Aufruf (z.B. beleg-scan) - 90s statt der sonst üblichen 45s Timeout.
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 90000);
    let res;
    try {
      res = await fetch(settings.aiWorkerUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-App-Secret': settings.aiAppSecret || '',
        },
        body: JSON.stringify({
          action: 'gaeb-preise-recherchieren',
          positionen: batch.map((p) => ({ bezeichnung: p.bezeichnung, beschreibung: p.beschreibung, menge: p.menge, einheit: p.einheit })),
        }),
        signal: controller.signal,
      });
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new Error('Zeitüberschreitung bei der KI-Preisrecherche (keine Antwort innerhalb von 90s).');
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
    if (!res.ok) {
      let message = `Fehler (${res.status})`;
      try {
        const data = await res.json();
        if (data.error) message = data.error;
      } catch { /* ignore parse error */ }
      throw new Error(message);
    }
    const data = await res.json();
    for (const r of data.ergebnisse || []) {
      ergebnisse.push({ ...r, index: start + r.index });
    }
  }
  return ergebnisse;
}

/**
 * Interner KI-Assistent (Chat): schickt den kompletten bisherigen
 * Gesprächsverlauf an denselben Cloudflare Worker, der auch die
 * Angebotserstellung antreibt. Der Worker führt dort einen Tool-Use-Loop
 * gegen die KI-Bürokraft-API aus (echte Kunden-/Projekt-/Aufgabendaten) und
 * gibt nur die finale Textantwort zurück - siehe cloudflare-worker/worker.js,
 * Aktion "assistent-chat".
 */
/**
 * JARVIS-Chat: wie chatMitAssistent, aber zusätzlich mit dem Firebase-
 * ID-Token des eingeloggten Nutzers - der Worker verifiziert damit
 * serverseitig, WER fragt, und prüft dessen Rolle (aktuell nur admin
 * freigegeben) bei JEDEM Werkzeugaufruf, nicht nur beim Verbindungsaufbau.
 * Siehe cloudflare-worker/worker.js, Action "jarvis-chat".
 */
export async function chatMitJarvis({ messages }) {
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) {
    throw new Error('KI-Funktion ist noch nicht eingerichtet (Einstellungen → KI-Angebotserstellung).');
  }
  const { auth } = await import('./firebase.js');
  if (!auth.currentUser) {
    throw new Error('JARVIS benötigt eine aktive Firebase-Anmeldung (im reinen Zugangscode-Modus nicht verfügbar).');
  }
  const idToken = await auth.currentUser.getIdToken();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 45000);
  let res;
  try {
    res = await fetch(settings.aiWorkerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-App-Secret': settings.aiAppSecret || '',
      },
      body: JSON.stringify({ action: 'jarvis-chat', messages, idToken }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Zeitüberschreitung bei JARVIS (keine Antwort innerhalb von 45s).');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
  if (!res.ok) {
    let message = `Fehler (${res.status})`;
    try {
      const data = await res.json();
      if (data.error) message = data.error;
    } catch { /* ignore parse error */ }
    throw new Error(message);
  }
  return res.json();
}

/**
 * Gemeinsamer Aufruf-Helfer für die Phase-5-JARVIS-Aktionen (Freigabecenter/
 * Zentrale/Tagesbericht) - bewusst NICHT in chatMitJarvis() integriert, um
 * dessen bereits getesteten Code-Pfad nicht anzufassen. Reicht wie
 * chatMitJarvis das aktuelle Firebase-ID-Token durch, damit der Worker
 * serverseitig Rolle/Berechtigung prüfen kann.
 */
async function callJarvisBackend(action, extraBody = {}) {
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) {
    throw new Error('KI-Funktion ist noch nicht eingerichtet (Einstellungen → KI-Angebotserstellung).');
  }
  const { auth } = await import('./firebase.js');
  if (!auth.currentUser) {
    throw new Error('JARVIS benötigt eine aktive Firebase-Anmeldung (im reinen Zugangscode-Modus nicht verfügbar).');
  }
  const idToken = await auth.currentUser.getIdToken();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  let res;
  try {
    res = await fetch(settings.aiWorkerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-App-Secret': settings.aiAppSecret || '' },
      body: JSON.stringify({ action, idToken, ...extraBody }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('Zeitüberschreitung bei JARVIS (keine Antwort innerhalb von 30s).');
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
  if (!res.ok) {
    let message = `Fehler (${res.status})`;
    try { const data = await res.json(); if (data.error) message = data.error; } catch { /* ignore */ }
    throw new Error(message);
  }
  return res.json();
}

/** JARVIS-Zentrale (Phase 5): aggregierte Übersicht aller offenen Entwürfe/Freigaben/Jobs/Kosten. */
export async function holeJarvisZentrale() {
  const { daten } = await callJarvisBackend('jarvis-zentrale');
  return daten;
}

/**
 * Freigeben/Ablehnen/Bearbeiten eines freigabepflichtigen JARVIS-Vorgangs.
 * erwarteteVersion MUSS die Version sein, die beim Laden der Detailansicht
 * angezeigt wurde (Versionssicherung - siehe worker.js erstelleUndFuehreJarvisFreigabeAus).
 */
export async function sendeJarvisFreigabe({ typ, entityId, payload }) {
  const { ergebnis } = await callJarvisBackend('jarvis-freigabe', { typ, entityId, payload });
  return ergebnis;
}

/** JARVIS-Tagesbericht (Phase 5, erste Version - noch nicht automatisch per Cron erzeugt). */
export async function holeJarvisTagesbericht() {
  const { bericht } = await callJarvisBackend('jarvis-tagesbericht');
  return bericht;
}

/** JARVIS CONTROL (Phase 6): wirtschaftliche Unternehmensübersicht, nur lesend. */
export async function holeJarvisControl() {
  const { daten } = await callJarvisBackend('jarvis-control');
  return daten;
}

/** Phase 10 - Pilotüberwachung: zentrale Statusübersicht (Dienste, Cron-Läufe, Fehler, Kosten, Feature-Flags). */
export async function holeJarvisStatus() {
  const { status } = await callJarvisBackend('jarvis-status');
  return status;
}

/**
 * Manueller "Jetzt starten"-Knopf für den Tagescheck (28.10.2026) - ruft
 * dieselbe Funktion wie der tägliche 5-Uhr-Cron auf, nur synchron, damit das
 * tatsächliche Ergebnis zurückkommt. Liefert { status: 'erledigt' |
 * 'uebersprungen' | 'fehlgeschlagen' | 'deaktiviert' | 'nicht_eingerichtet',
 * ... }, siehe runTagescheck() in worker.js.
 */
export async function starteTagescheckJetzt() {
  const { ergebnis } = await callJarvisBackend('jarvis-tagescheck-jetzt');
  return ergebnis;
}

/** JARVIS-Wochenbericht (Phase 6, erste Version - noch nicht automatisch per Cron erzeugt). */
export async function holeJarvisWochenbericht() {
  const { bericht } = await callJarvisBackend('jarvis-wochenbericht');
  return bericht;
}

// =============================================================================
// JARVIS TECH (Phase 7) - Dokument-/Bild-/Text-Analyse, Prüfprotokolle.
// =============================================================================

/** Analysiert ein Foto/Dokument/Symptom (siehe worker.js fuehreJarvisTechAnalyseAus). */
export async function analysiereJarvisTech({ analyseTyp, bildDataUrl, herstellerquelleText, herstellerquelleName, herstellerquelleDatum, kontextText, kundeIdHinweis, anlagenIdHinweis, anlagenId }) {
  const { analyse } = await callJarvisBackend('jarvis-tech-analysiere', { analyseTyp, bildDataUrl, herstellerquelleText, herstellerquelleName, herstellerquelleDatum, kontextText, kundeIdHinweis, anlagenIdHinweis, anlagenId });
  return analyse;
}

/** Bestätigt EXPLIZIT die Verknüpfung einer TECH-Analyse mit einer echten Anlage (niemals automatisch). */
export async function verknuepfeJarvisTechAnalyse({ analyseId, erwarteteVersion, anlagenId, kundeId }) {
  const { ergebnis } = await callJarvisBackend('jarvis-tech-verknuepfen', { analyseId, erwarteteVersion, anlagenId, kundeId });
  return ergebnis;
}

/**
 * Markiert EINEN Befund explizit als unabhängig verifizierte Herstellerquelle
 * - setzt voraus, dass die aufrufende Person die Quelle persönlich geprüft
 * hat (niemals automatisch durch die Analyse selbst, siehe worker.js
 * verifiziereHerstellerBefund).
 */
export async function verifiziereJarvisHerstellerBefund({ analyseId, erwarteteVersion, befundIndex, dokumentName, dokumentHersteller, dokumentVersionOderDatum, fundstelle, pruefendePersonName }) {
  const { ergebnis } = await callJarvisBackend('jarvis-tech-verifizieren', {
    analyseId, erwarteteVersion, befundIndex, dokumentName, dokumentHersteller, dokumentVersionOderDatum, fundstelle, pruefendePersonName,
  });
  return ergebnis;
}

/** Liste bisheriger TECH-Analysen. */
export async function holeJarvisTechAnalysen() {
  const { analysen } = await callJarvisBackend('jarvis-tech-analysen');
  return analysen;
}

/** Legt einen neuen DGUV-V3-/VDE-Prüfprotokoll-Entwurf an. */
export async function erstelleJarvisPruefprotokoll({ anlagenId, kundeId, pruefart, messwerte }) {
  const { protokoll } = await callJarvisBackend('jarvis-pruefprotokoll-erstellen', { anlagenId, kundeId, pruefart, messwerte });
  return protokoll;
}

/** Aktualisiert die Messwerte eines bestehenden Prüfprotokoll-Entwurfs. */
export async function aktualisiereJarvisPruefprotokoll({ protokollId, erwarteteVersion, messwerte }) {
  const { ergebnis } = await callJarvisBackend('jarvis-pruefprotokoll-aktualisieren', { protokollId, erwarteteVersion, messwerte });
  return ergebnis;
}

/**
 * Dokumentiert, dass eine Person das Prüfprotokoll durchgesehen hat - AUSDRÜCKLICH
 * keine automatische fachliche Prüfungsfreigabe, nur ein nachvollziehbarer Vermerk.
 */
export async function dokumentiereDurchsichtPruefprotokoll({ protokollId, erwarteteVersion, vonName, notiz }) {
  const { protokoll } = await callJarvisBackend('jarvis-pruefprotokoll-durchsicht', { protokollId, erwarteteVersion, vonName, notiz });
  return protokoll;
}

/**
 * Legt eine NEUE Prüfnorm-Fassung an (optional als Nachfolger einer
 * bestehenden Fassung) - niemals eine Löschung/Überschreibung, siehe
 * worker.js erstelleJarvisPruefnorm (Phase 9 Sicherheitsprüfung).
 */
export async function erstelleJarvisPruefnorm({ pruefart, messgroesse, einheit, grenzwertMin, grenzwertMax, bedingung, gueltigkeitsbereich, normReferenz, vorherigeVersionId, aenderungsgrund }) {
  const { norm } = await callJarvisBackend('jarvis-pruefnorm-erstellen', { pruefart, messgroesse, einheit, grenzwertMin, grenzwertMax, bedingung, gueltigkeitsbereich, normReferenz, vorherigeVersionId, aenderungsgrund });
  return norm;
}

/** Setzt eine Prüfnorm-Fassung ohne Nachfolger außer Kraft (keine Löschung). */
export async function setzeJarvisPruefnormAusserKraft({ normId, grund }) {
  const { norm } = await callJarvisBackend('jarvis-pruefnorm-ausser-kraft', { normId, grund });
  return norm;
}

/** Vollständige Versionshistorie aller Prüfnormen-Fassungen. */
export async function holeJarvisPruefnormen() {
  const { normen } = await callJarvisBackend('jarvis-pruefnormen');
  return normen;
}

/** Liste bisheriger Prüfprotokoll-Entwürfe. */
export async function holeJarvisPruefprotokolle() {
  const { protokolle } = await callJarvisBackend('jarvis-pruefprotokolle');
  return protokolle;
}

export async function chatMitAssistent({ messages }) {
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) {
    throw new Error('KI-Funktion ist noch nicht eingerichtet (Einstellungen → KI-Angebotserstellung).');
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 45000);
  let res;
  try {
    res = await fetch(settings.aiWorkerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-App-Secret': settings.aiAppSecret || '',
      },
      body: JSON.stringify({ action: 'assistent-chat', messages }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Zeitüberschreitung beim KI-Assistenten (keine Antwort innerhalb von 45s).');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
  if (!res.ok) {
    let message = `Fehler (${res.status})`;
    try {
      const data = await res.json();
      if (data.error) message = data.error;
    } catch { /* ignore parse error */ }
    throw new Error(message);
  }
  return res.json();
}

/**
 * Löst über denselben Cloudflare Worker eine Push-Benachrichtigung an die
 * übergebenen FCM-Geräte-Tokens aus. Der Worker braucht dafür zusätzlich das
 * Secret FIREBASE_SERVICE_ACCOUNT_JSON (siehe worker.js-Kommentar). Läuft
 * bewusst "best effort" im Hintergrund - ein Fehler hier darf die eigentliche
 * Aktion (z.B. Postfach-Sync), die die Benachrichtigung ausgelöst hat, nicht
 * stören.
 */
export async function sendPushNotification({ tokens, title, body, url }) {
  if (!tokens || tokens.length === 0) return;
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) return;
  await fetch(settings.aiWorkerUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-App-Secret': settings.aiAppSecret || '',
    },
    body: JSON.stringify({ action: 'push-send', tokens, title, body, url }),
  }).catch(() => { /* Push ist ein Komfort-Feature, darf den Aufrufer nicht stören */ });
}

// =============================================================================
// KI-Wartungsdisposition MVP Phase 1 (Screenshot-Import Partner-Wartungs-
// aufträge, siehe "Entwicklungsfreigabe MVP Phase 1") - admin-only wie JARVIS
// insgesamt, siehe worker.js Kopfkommentar zum Abschnitt.
// =============================================================================

/** Analysiert EINEN Screenshot und führt ihn in den (ggf. bestehenden) Entwurfs-Batch zusammen. */
export async function analysierePartnerImportScreenshot({ batchId, partnerId, bildDataUrl, screenshotIndex }) {
  const { batch } = await callJarvisBackend('partnerimport-screenshot-analysieren', { batchId, partnerId, bildDataUrl, screenshotIndex });
  return batch;
}

/** Übernimmt ausgewählte, geprüfte Entwurfszeilen in echte Serviceaufträge. */
export async function uebernehmePartnerImportZeilen({ batchId, erwarteteVersion, zeilenIds }) {
  const { ergebnis } = await callJarvisBackend('partnerimport-uebernehmen', { batchId, erwarteteVersion, zeilenIds });
  return ergebnis;
}

/** Verwirft ausgewählte Entwurfszeilen (z.B. erkannte Fehlerkennungen) ohne sie zu übernehmen. */
export async function verwirfPartnerImportZeilen({ batchId, erwarteteVersion, zeilenIds }) {
  const { ergebnis } = await callJarvisBackend('partnerimport-verwerfen', { batchId, erwarteteVersion, zeilenIds });
  return ergebnis;
}

async function postSchaetzung(payload) {
  const settings = await getSettings();
  if (!settings.aiWorkerUrl) {
    throw new Error('KI-Funktion ist noch nicht eingerichtet (Einstellungen → KI-Angebotserstellung).');
  }
  const res = await fetch(settings.aiWorkerUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-App-Secret': settings.aiAppSecret || '' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let message = `Fehler (${res.status})`;
    try {
      const data = await res.json();
      if (data.error) message = data.error;
    } catch { /* ignore parse error */ }
    throw new Error(message);
  }
  return res.json();
}

/** KI-Kostenschätzung Schritt 1: gezielte Rückfragen (mit Antwortoptionen) zur Auftragsbeschreibung. */
export function generateSchaetzungFragen({ beschreibung, ort, bilder }) {
  return postSchaetzung({ action: 'schaetzung-fragen', beschreibung, ort, bilder });
}

/** KI-Kostenschätzung Schritt 2: Positionsliste aus Beschreibung, Antworten und Fotos. */
export async function generateSchaetzungKalkulation({ beschreibung, antworten, ort, bilder, katalog }) {
  const settings = await getSettings();
  return postSchaetzung({
    action: 'schaetzung-kalkulation', beschreibung, antworten, ort, bilder,
    standardSteuersatz: settings.standardSteuersatz,
    stundensatz: Number(settings.stundensatz) || 0,
    katalog: (katalog || []).map((k) => ({ bezeichnung: k.bezeichnung, einheit: k.einheit, preis: k.preis, steuersatz: k.steuersatz })),
  });
}
