// Service Worker: Netz zuerst, bei Offline der zuletzt geladene Stand.
// Beim Installieren werden alle Dateien der App vorab gespeichert, damit sie
// auch ohne Netz startet (Offline-Modus auf der Baustelle), selbst wenn ein
// Bereich vorher nie geöffnet wurde. Die Liste prüft tests/offline.test.mjs.
const CACHE = 'kk-v50';
const DATEIEN = [
  './', './index.html', './angebot.html', './termin.html', './manifest.webmanifest', './css/app.css',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png', './icons/icon.svg',
  './js/anbindung.js', './js/anfragen.js', './js/app.js', './js/auth.js', './js/bank.js', './js/baustelle.js', './js/bewertung.js',
  './js/config.js', './js/datanorm.js', './js/datev.js', './js/eingang.js', './js/erechnung.js', './js/gaeb.js', './js/geraete.js', './js/girocode.js',
  './js/gobd.js', './js/ids.js', './js/import.js', './js/inventar.js', './js/kalender.js', './js/ki.js', './js/kunde-angebot.js',
  './js/kunde-termin.js', './js/links.js', './js/logik.js', './js/mail.js', './js/offline.js', './js/pdf.js', './js/plantafel.js',
  './js/plattform.js', './js/postfach.js', './js/prompts.js', './js/protokolle.js', './js/pruefung.js', './js/store.js',
  './js/team-zugang.js', './js/team.js', './js/terminwahl.js', './js/texte.js', './js/ui.js', './js/umzug.js', './js/unterschrift.js',
  './js/verbindungen.js', './js/versand.js', './js/vertraege.js', './js/zugferd.js',
  './vendor/firebase/firebase-app.js', './vendor/firebase/firebase-auth.js', './vendor/firebase/firebase-firestore.js', './vendor/firebase/firebase-storage.js',
  './vendor/fonts/LiberationSans-Bold.ttf', './vendor/fonts/LiberationSans-Regular.ttf',
  './vendor/jspdf.plugin.autotable.min.js', './vendor/jspdf.umd.min.js', './vendor/pdf-lib.min.js', './vendor/qrcode-generator.mjs', './vendor/srgb.icc',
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

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) { const kopie = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, kopie)); }
        return res;
      })
      .catch(() => ausSpeicher(e.request)),
  );
});
