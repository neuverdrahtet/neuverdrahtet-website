// Service Worker: Speicher zuerst. Beim Installieren werden alle Dateien der
// App vorab gespeichert (Offline-Modus auf der Baustelle). Danach kommen sie
// beim Start direkt vom Gerät statt aus dem Netz – das macht den Start schnell.
// Neue Version: Jede Änderung an den App-Dateien ändert INHALT (und CACHE),
// damit ändert sich sw.js, der Browser installiert den neuen Stand komplett
// und die App lädt einmal neu (js/plattform.js). Stand prüft
// tests/sw-stand.test.mjs, setzen mit: node tools/sw-stand.mjs
// Die Liste prüft tests/offline.test.mjs.
const CACHE = 'kk-v156';
const INHALT = 'dc0c1b6b2cfa269b';
const DATEIEN = [
  './', './index.html', './angebot.html', './termin.html', './rechnung.html', './portal.html', './umfrage.html', './manifest.webmanifest', './css/app.css',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png', './icons/icon.svg', './fonts/Manrope.woff2', './fonts/OFL.txt', './img/crafturio-hell.svg', './img/crafturio-dunkel.svg',
  './js/anbindung.js', './js/anfragen.js', './js/app.js', './js/neueversion.js', './js/googledauer.js', './js/livecache.js', './js/ladezeiten.js', './js/krankzeit.js', './js/pruefsumme.js', './js/auth.js', './js/bank.js', './js/chat.js', './js/chat-ansicht.js', './js/bauzeitenplan.js', './js/baustelle.js', './js/fahrtenbuch.js', './js/sprache.js', './js/sprachen.js', './js/urlaub.js',
  './js/aufmass-sprache.js', './js/preisliste.js', './js/zweifaktor.js',
  './js/tour.js',
  './js/geo.js', './js/regie.js', './js/regie-ansicht.js', './js/varianten-ansicht.js', './js/nachfassen.js', './js/mahnlauf.js', './js/angebotsversionen.js', './js/mengenabgleich.js', './js/vorlagen.js', './js/elektro.js', './js/konditionen.js', './js/sammelrechnung.js', './js/verteiler.js', './js/anfahrt.js', './js/pv.js', './js/textbausteine.js', './js/materialauszug.js', './js/leitungsbedarf.js', './js/verteilerplaner.js', './js/schalterprogramm.js', './js/leistungsbilanz.js', './js/raumbuch.js', './js/raumplanung.js', './js/beleuchtung.js', './js/datennetz.js', './js/waermepumpe.js', './js/klima.js', './js/wirtschaftlichkeit.js', './js/erdung.js', './js/ueberspannung.js', './js/notstrom.js', './js/altbau.js', './js/knx.js', './js/zahlungsplan.js', './js/kassenbuch.js', './js/liquiditaet.js', './js/briefpapier.js', './js/kapazitaet.js', './js/subunternehmer.js', './js/serienmail.js', './js/plaene.js', './js/planbild.js', './js/anlagen.js', './js/bestellungen.js', './js/kundendienst.js', './js/aufgaben.js', './js/rechnungsliste.js', './js/kontaktverlauf.js', './js/ortung.js', './js/dokumente.js', './js/gewaehrleistung.js', './js/scan.js', './js/netzanmeldung.js', './js/arbeitsschutz.js',
  './js/vob.js',
  './js/auftragsart.js', './js/verluste.js', './js/bausteinlernen.js', './js/pflichtfotos.js', './js/materialbedarf.js', './js/deckungsbeitrag.js', './js/zusatzabnahme.js', './js/wochenplan.js', './js/krankmeldung.js', './js/messwerte.js', './js/werkzeugausgabe.js', './js/preisalarm.js', './js/uebergabe.js', './js/auftragsbestaetigung.js', './js/abfahrt.js', './js/berichtsheft.js', './js/qualifikation.js', './js/terminbuchung.js', './js/pakete.js', './js/lagerhueter.js', './js/fotobericht.js', './js/auslagen.js', './js/notdienst.js', './js/sicherheit.js', './js/foerderung.js', './js/empfehlung.js', './js/retouren.js', './js/fehlersuche.js', './js/schluessel.js', './js/zugangshinweise.js', './js/psa.js', './js/schaden.js', './js/einarbeitung.js', './js/gutscheine.js', './js/ideen.js', './js/rueckrufe.js', './js/entsorgung.js', './js/leihgeraete.js', './js/reservierung.js', './js/betriebsvertraege.js', './js/gespraeche.js', './js/referenzen.js', './js/inventur.js', './js/zip.js', './js/jahresuebergabe.js', './js/geraetevorort.js', './js/bonus.js', './js/weiterbildung.js', './js/angebotsfreigabe.js', './js/reparatur.js',
  './js/rechnungspruefung.js',
  './js/zahlungsvorschlag.js',
  './js/ustvorschau.js', './js/lexabgleich.js', './js/eur.js',
  './js/preischeck.js',
  './js/wochenzettel.js',
  './js/betriebsurlaub.js',
  './js/rueckgewinnung.js',
  './js/zahlungsmoral.js', './js/preisanfrage.js', './js/urlaubskalender.js', './js/bwa.js', './js/fahrzeugkosten.js', './js/leistungsstand.js', './js/firmennachweise.js',
  './js/rechnungscheck.js', './js/kontoauszug.js', './js/lieferantenbewertung.js', './js/abcanalyse.js', './js/fehlzeiten.js', './js/routinen.js', './js/ablaufplaene.js',
  './js/angebotscheck.js', './js/auftragscockpit.js', './js/anlagenqr.js', './js/materialreservierung.js', './js/praemien.js', './js/loeschfristen.js', './js/notfallordner.js',
  './js/bankmappe.js', './js/preisblatt.js', './js/vertragsrendite.js', './js/fristenkalender.js', './js/packliste.js', './js/arbeitsanleitungen.js', './js/rollen.js', './js/sitzung.js', './js/festschreibung.js',
  './js/journal.js', './js/erechnung-pruefen.js',
  './js/sicherung-krypto.js', './js/betriebspruefung.js', './js/rechtsregeln.js', './js/dienstleister.js', './js/navigation.js', './js/geraeteimport.js', './js/vertragsregeln.js', './js/partnerimport.js', './js/kiassistent.js',
  './js/chefcockpit.js', './js/kuendigung.js', './js/saas.js', './js/wiederholen.js', './js/krankgetrennt.js',
  './js/views/ablage.js', './js/views/arbeit.js', './js/views/belege.js', './js/views/einstellungen.js', './js/views/finanzen.js', './js/views/kunden.js', './js/views/material.js', './js/views/planung.js', './js/views/team.js', './js/views/weitere.js', './js/pfand.js', './js/jahresrueckblick.js', './js/buergschaften.js', './js/aushang.js', './js/nichtangetroffen.js', './js/zeitencheck.js', './js/mietgeraete.js', './js/tankkarte.js', './js/werkzeugkosten.js', './js/verpflegung.js',
  './js/forderung.js', './js/umplanung.js', './js/fuehrerschein.js', './js/dubletten.js', './js/gewerke.js', './js/verbrauch.js', './js/kleinmaterial.js', './js/paragraf14a.js',
  './js/bauabzug.js', './js/abschottung.js', './js/ruecklastschrift.js', './js/vermietung.js', './js/zuladung.js', './js/ersthelfer.js', './js/afa.js', './js/ausweis.js',
  './js/jugendschutz.js', './js/mutterschutz.js', './js/notlicht.js', './js/dsgvo.js', './js/efkbestellung.js', './js/rahmenvertrag.js', './js/efz.js', './js/dienstwagen.js',
  './js/elternzeit.js', './js/schwerbehinderung.js', './js/zeugnis.js', './js/bewerbungen.js', './js/bglohnnachweis.js', './js/paragraph35a.js', './js/kreditlimit.js', './js/gefahrstoffe.js',
  './js/einrichtung.js', './js/wasneu.js', './js/kundenliste.js',
  './js/quellen.js',
  './js/bausteine.js', './js/bausteinrechner.js',
  './js/arbeitszeit.js',
  './js/verrechnungssatz.js',
  './js/sepa.js', './js/schnellzugriff.js', './js/projektmappe.js', './js/belegsprache.js', './js/zufriedenheit.js', './js/kunde-umfrage.js', './js/kundeninfo.js',
  './js/bewertung.js',
  './js/config.js', './js/datanorm.js', './js/datev.js', './js/eingang.js', './js/erechnung.js', './js/erechnung-lesen.js', './js/gaeb.js', './js/geraete.js', './js/girocode.js',
  './js/gobd.js', './js/ids.js', './js/import.js', './js/inventar.js', './js/kalender.js', './js/ki.js', './js/kunde-angebot.js',
  './js/kunde-portal.js', './js/kunde-rechnung.js', './js/kunde-termin.js', './js/links.js', './js/logik.js', './js/lohn.js', './js/mail.js', './js/markieren.js', './js/offline.js', './js/pdf.js', './js/plantafel.js', './js/start.js', './js/karte.js', './js/thema.js', './js/artikel.js', './js/budget.js', './js/produktiv.js', './js/wochenbericht.js', './js/sprachbefehl.js', './js/hausakte.js', './js/materialanforderung.js',
  './js/plattform.js', './js/portal.js', './js/postfach.js', './js/push.js', './js/prompts.js', './js/protokolle.js', './js/pruefung.js', './js/store.js',
  './js/csvimport.js', './js/gliederung.js', './js/team-zugang.js', './js/team.js', './js/terminwahl.js', './js/texte.js', './js/ui.js', './js/umzug.js', './js/unterschrift.js', './js/zahllink.js',
  './js/verbindungen.js', './js/versand.js', './js/vertraege.js', './js/zugferd.js',
  './vendor/firebase/firebase-app.js', './vendor/firebase/firebase-auth.js', './vendor/firebase/firebase-firestore.js', './vendor/firebase/firebase-storage.js',
  './vendor/fonts/LiberationSans-Bold.ttf', './vendor/fonts/LiberationSans-Regular.ttf',
  './vendor/jspdf.plugin.autotable.min.js', './vendor/jspdf.umd.min.js', './vendor/pdf-lib.min.js', './vendor/qrcode-generator.mjs', './vendor/jsQR.js', './vendor/srgb.icc',
];

self.addEventListener('install', (e) => {
  // Einzeln laden: fehlt eine Datei, wird der Rest trotzdem gespeichert
  e.waitUntil(caches.open(CACHE)
    .then((c) => Promise.all(DATEIEN.map((d) => c.add(new Request(d, { cache: 'reload' })).catch(() => {}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const ausSpeicher = async (req) => {
  const seite = req.mode === 'navigate';
  // Seitenaufrufe (auch mit ?anbindung=… oder #/…) bekommen die gespeicherte App
  const r = await caches.match(req, { ignoreSearch: seite });
  if (r || !seite) return r || Response.error();
  return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
};

const ausNetz = (req) => fetch(req).then((res) => {
  if (res.ok && res.type === 'basic') { const kopie = res.clone(); caches.open(CACHE).then((c) => c.put(req, kopie)); }
  return res;
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Gespeicherte Dateien dieses Stands sofort vom Gerät; alles andere (und
  // was noch fehlt) aus dem Netz, offline der zuletzt geladene Stand.
  e.respondWith((async () => {
    const treffer = await caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: e.request.mode === 'navigate' })).catch(() => null);
    if (treffer) return treffer;
    if (e.request.mode === 'navigate') {
      const app = await caches.open(CACHE).then((c) => c.match('./index.html')).catch(() => null);
      // Seiten im Bereich ohne eigene Datei (z. B. ./?x, #/…) → App
      if (app && /\/(index\.html)?$/.test(url.pathname)) return app;
    }
    try { return await ausNetz(e.request); } catch { return ausSpeicher(e.request); }
  })());
});

self.addEventListener('message', (e) => { if (e.data?.typ === 'kk-version') e.source?.postMessage({ typ: 'kk-version', cache: CACHE, inhalt: INHALT }); });

// Push-Benachrichtigungen (siehe js/push.js und worker/push.js)
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { text: e.data ? e.data.text() : '' }; }
  const url = new URL(typeof d.url === 'string' && d.url.startsWith('#/') ? d.url : '#/', self.registration.scope).href;
  e.waitUntil(self.registration.showNotification(String(d.titel || 'Neue Benachrichtigung').slice(0, 120), {
    body: String(d.text || '').slice(0, 300),
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url || self.registration.scope;
  e.waitUntil((async () => {
    const fenster = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const app = fenster.find((c) => c.url.startsWith(self.registration.scope) && !/\/(angebot|termin|rechnung|portal)\.html/.test(c.url));
    if (app) {
      app.postMessage({ typ: 'kk-oeffne', url });
      return app.focus();
    }
    return self.clients.openWindow(url);
  })());
});
