/**
 * Drittanbieter- und Auftragsverarbeiter-Register (Crafturio Runde 28b).
 *
 * Welche externen Dienste Crafturio technisch nutzt, wofür, welche Daten
 * dorthin gehen und wann. Grundlage für das Verzeichnis von
 * Verarbeitungstätigkeiten (Art. 30 DSGVO) und die Prüfung der
 * Auftragsverarbeitungsverträge (Art. 28 DSGVO) des Betriebs.
 *
 * Ob ein AV-Vertrag tatsächlich abgeschlossen ist, weiß die App nicht – das
 * hält der Betrieb in den Einstellungen fest. Keine Rechtsberatung.
 */
export const DL_HINWEIS = 'Diese Liste zeigt, welche externen Dienste Crafturio technisch nutzt und welche Daten dabei übertragen werden. Ob Verträge zur Auftragsverarbeitung (Art. 28 DSGVO) bestehen und ob Übermittlungen in Drittländer abgesichert sind, muss der Betrieb selbst prüfen und hier festhalten. Keine Rechtsberatung.';

/** Rolle: av = Auftragsverarbeiter, eigen = eigene Verantwortung des Dienstes, link = nur Link/Weiterleitung im Browser. */
export const DL_ROLLEN = { av: 'Auftragsverarbeiter (Art. 28)', eigen: 'eigenständig Verantwortlicher', link: 'nur Link, keine Übertragung durch Crafturio' };

/**
 * id, name, anbieter, zweck, daten, wann (Bedingung), rolle, region,
 * drittland (Hinweis zur Übermittlung), immer (true = bei jeder Nutzung).
 */
export const DIENSTLEISTER = [
  { id: 'firebase', name: 'Google Firebase (Authentication, Firestore, Storage)', anbieter: 'Google Ireland Ltd. / Google LLC', zweck: 'Anmeldung, Datenbank, Dateiablage (Fotos, Belege)', daten: 'alle in Crafturio gespeicherten Daten: Kunden, Projekte, Belege, Mitarbeiter, Fotos', wann: 'immer (Cloud-Betrieb)', rolle: 'av', region: 'EU-Region je nach Projekteinstellung', drittland: 'Mutterkonzern in den USA; Google nennt EU-Standardvertragsklauseln und das EU-US Data Privacy Framework', immer: true },
  { id: 'cloudflare', name: 'Cloudflare Workers', anbieter: 'Cloudflare, Inc.', zweck: 'Server-Funktionen: KI-Anfragen, Push, öffentliche Links, Online-Zahlung', daten: 'Inhalte der jeweiligen Anfrage (z. B. Text an die KI, Angebotslink, Zahlbetrag), IP-Adresse', wann: 'bei KI, Push, Kundenlinks und Online-Zahlung', rolle: 'av', region: 'weltweites Netz, Verarbeitung nahe am Nutzer', drittland: 'USA; Standardvertragsklauseln/Data Privacy Framework laut Anbieter' },
  { id: 'anthropic', name: 'Anthropic Claude (KI)', anbieter: 'Anthropic PBC', zweck: 'KI-Funktionen: Angebote vorschlagen, Belege und Preislisten lesen, Texte', daten: 'der an die KI geschickte Text bzw. das Bild (z. B. Projektbeschreibung, Rechnungsfoto); keine Anmeldedaten', wann: 'nur wenn eine KI-Funktion benutzt wird; Mitarbeiter haben keinen KI-Zugriff', rolle: 'av', region: 'USA', drittland: 'USA; Übermittlung über den Worker des Betreibers' },
  { id: 'stripe', name: 'Stripe (Online bezahlen)', anbieter: 'Stripe Payments Europe Ltd.', zweck: 'Bezahlseite für Rechnungen per Link', daten: 'Rechnungsnummer, Betrag, Name/E-Mail des Zahlenden; Zahlungsdaten gibt der Kunde direkt bei Stripe ein', wann: 'nur wenn „Online bezahlen“ eingerichtet ist', rolle: 'eigen', region: 'EU (Irland), Konzern USA', drittland: 'Stripe ist für Zahlungsdaten eigenständig verantwortlich' },
  { id: 'push', name: 'Push-Dienste der Browser (Google FCM, Mozilla, Apple)', anbieter: 'je nach Browser des Geräts', zweck: 'Benachrichtigungen aufs Gerät', daten: 'verschlüsselte Nachricht (Titel, Kurztext), Geräte-Kennung', wann: 'nur wenn Push auf dem Gerät erlaubt wurde', rolle: 'eigen', region: 'je nach Anbieter', drittland: 'Inhalt Ende-zu-Ende verschlüsselt (Web Push)' },
  { id: 'lexware', name: 'Lexware Office', anbieter: 'Haufe Service Center GmbH', zweck: 'Belege an die Buchhaltung übergeben (nur Entwürfe)', daten: 'Rechnungsdaten mit Kundenname und Anschrift', wann: 'nur wenn die Lexware-Verbindung eingerichtet ist', rolle: 'av', region: 'Deutschland', drittland: '—' },
  { id: 'gmail', name: 'Google Gmail-API', anbieter: 'Google Ireland Ltd.', zweck: 'Angebote und Rechnungen aus dem eigenen Postfach senden', daten: 'E-Mail mit Anhang an den Kunden', wann: 'nur wenn das Google-Postfach verbunden ist', rolle: 'av', region: 'EU/USA', drittland: 'siehe Google Firebase' },
  { id: 'osm', name: 'OpenStreetMap (Karte, Adresssuche)', anbieter: 'OpenStreetMap Foundation', zweck: 'Karte auf der Startseite, Adressen in Koordinaten umwandeln', daten: 'Adresse der Baustelle bzw. Kartenausschnitt, IP-Adresse', wann: 'bei Karte und Tourenplanung', rolle: 'eigen', region: 'Vereinigtes Königreich/EU', drittland: 'UK mit Angemessenheitsbeschluss' },
  { id: 'maps-links', name: 'Google Maps / Apple Karten, WhatsApp, PayPal-Links', anbieter: 'jeweiliger Anbieter', zweck: 'Navigation, Nachricht, Zahlungslink – öffnet sich erst beim Antippen', daten: 'keine Übertragung durch Crafturio; der Link enthält z. B. die Adresse', wann: 'nur beim Antippen', rolle: 'link', region: '—', drittland: '—' },
];

/**
 * Dienste mit Status für den Betrieb: aktiv true/false, oder null wenn die App
 * es nicht sicher weiß („je nach Einrichtung“). Dazu der gespeicherte AV-Stand.
 */
export function dienstleisterFuer({ betrieb = {}, an = {} } = {}) {
  const av = betrieb.avVertraege || {};
  return DIENSTLEISTER.map((d) => ({ ...d, aktiv: d.immer ? true : an[d.id] === undefined ? null : !!an[d.id], av: av[d.id] || null }));
}

/** Offene Punkte: Auftragsverarbeiter, die (vielleicht) genutzt werden und keinen festgehaltenen AV-Vertrag haben. */
export function avOffen(liste) {
  return liste.filter((d) => d.aktiv !== false && d.rolle === 'av' && !d.av?.am);
}

/** Datensatz für den AV-Stand: { am: ISO-Datum, notiz }. */
export function avEintrag(am, notiz = '') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(am || ''))) throw new Error('Bitte das Datum des Vertrags angeben.');
  return { am: String(am), notiz: String(notiz || '').trim().slice(0, 200) };
}
