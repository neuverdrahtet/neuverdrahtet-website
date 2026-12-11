// HTML-Bausteine: Layout, Kopf, Navigation, Fußzeile, Icons, strukturierte Daten.
import { readFileSync } from 'node:fs';
import { CONFIG } from './config.mjs';

// Stylesheet direkt in jede Seite einbetten (keine render-blockierende Zusatzanfrage).
const CSS_INLINE = readFileSync(new URL('../public/assets/css/style.css', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/url\('\.\.\/fonts\/([^']+)'\)/g, 'url(assets/fonts/$1)')
  .replace(/\s+/g, ' ')
  .replace(/\s*([{}:;,>])\s*/g, '$1')
  .replace(/;}/g, '}')
  .replace(/@media\(/g, '@media (').replace(/\)and\(/g, ') and (')
  .trim();
import { BEREICHE } from './daten/bereiche.mjs';

export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const absUrl = (pfad) => `${CONFIG.website.url.replace(/\/$/, '')}/${pfad === 'index.html' ? '' : pfad}`;

export const MARKE = 'Berger Service Solutions';

const WA_TEXT = 'Hallo, ich habe eine Anfrage an BERGER SERVICE SOLUTIONS: ';
export const telLink = () => (CONFIG.kontakt.telefon ? `tel:${CONFIG.kontakt.telefon.replace(/[^\d+]/g, '')}` : null);
export const telAnzeige = () => (CONFIG.kontakt.telefon || '').replace(/^\+49\s?/, '0');
export const waLink = () => (CONFIG.kontakt.whatsapp ? `https://wa.me/${CONFIG.kontakt.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(WA_TEXT)}` : null);

export function seitenTitel(titel) {
  const mitMarke = `${titel} | ${MARKE}`;
  return mitMarke.length <= 70 ? mitMarke : titel;
}

// ---------------------------------------------------------------------------
// Icons (inline SVG, currentColor, dekorativ)
// ---------------------------------------------------------------------------
const PFADE = {
  blitz: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  kelle: '<path d="M3 21l7-7"/><path d="M14 4l6 6-8 8-6-6z"/><path d="M14 4l2-2 6 6-2 2"/>',
  haus: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  kiste: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>',
  kalender: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  pin: '<path d="M12 22s7-7.2 7-13a7 7 0 1 0-14 0c0 5.8 7 13 7 13z"/><circle cx="12" cy="9" r="2.5"/>',
  haken: '<path d="M5 12l5 5 9-11"/>',
  telefon: '<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A18 18 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  dokument: '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h8"/>',
  pfeil: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  menue: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  schliessen: '<path d="M6 6l12 12M18 6 6 18"/>',
  schild: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  personen: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15 20a5 5 0 0 1 6-4.8"/>',
  whatsapp: '<path fill="currentColor" stroke="none" d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.4 5 5.2-1.36A9.9 9.9 0 1 0 12.04 2zm0 1.8a8.1 8.1 0 1 1-4.13 15.07l-.3-.18-3.08.8.82-3-.2-.31A8.1 8.1 0 0 1 12.04 3.8zm-3.3 4.2c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.08 3.18 5.04 4.46 2.46 1.06 2.96.85 3.5.8.53-.05 1.72-.7 1.96-1.38.24-.68.24-1.26.17-1.38-.07-.12-.27-.2-.56-.34-.3-.15-1.73-.85-2-.95-.27-.1-.46-.15-.66.15-.2.3-.76.95-.93 1.14-.17.2-.34.22-.64.07-.3-.15-1.24-.46-2.37-1.46-.87-.78-1.46-1.74-1.63-2.04-.17-.3-.02-.45.13-.6.13-.13.3-.34.44-.51.15-.17.2-.3.3-.49.1-.2.05-.37-.02-.52-.08-.15-.66-1.6-.9-2.18-.24-.57-.48-.5-.66-.5z"/>',
};
export const icon = (name, klasse = 'icon') =>
  `<svg class="${klasse}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${PFADE[name] || ''}</svg>`;

// Firmenlogo (Originale in marke/, web-optimiert in public/assets/img/)
const LOGO = '<img class="logo-bild" src="assets/img/logo-hell.webp" srcset="assets/img/logo-hell-300.webp 300w, assets/img/logo-hell.webp 520w" sizes="(min-width: 1080px) 179px, 147px" width="520" height="163" alt="BERGER SERVICE SOLUTIONS – Handwerk. Service. Lösungen.">';

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------
export function navigation(leistungenNachBereich) {
  const spalten = BEREICHE.map((b) => {
    const items = (leistungenNachBereich[b.id] || []).filter((l) => !l.eltern)
      .map((l) => `<li><a href="${l.slug}.html">${esc(l.name)}</a></li>`).join('');
    return `<div class="mega-spalte"><a class="mega-titel" href="${b.slug}.html">${icon(b.icon)}<span>${esc(b.name)}</span></a><ul>${items}</ul></div>`;
  }).join('');
  return `
${CONFIG.kontakt.telefon || CONFIG.kontakt.email ? `<div class="info-leiste"><div class="huelle info-innen">
  <span class="info-zeiten">${esc(CONFIG.kontakt.oeffnungszeiten.map((z) => `${z.tage[0]}–${z.tage[z.tage.length - 1]} ${z.von}–${z.bis} Uhr`).join(', '))} · Essen und 50 km Umkreis</span>
  <span class="info-kontakt">${CONFIG.kontakt.telefon ? `<a href="${telLink()}">${icon('telefon')}${esc(telAnzeige())}</a>` : ''}${CONFIG.kontakt.whatsapp ? `<a href="${esc(waLink())}" target="_blank" rel="noopener">${icon('whatsapp')}WhatsApp</a>` : ''}${CONFIG.kontakt.email ? `<a href="mailto:${esc(CONFIG.kontakt.email)}">${icon('mail')}${esc(CONFIG.kontakt.email)}</a>` : ''}</span>
</div></div>` : ''}
<header class="kopf" id="kopf">
  <div class="huelle kopf-innen">
    <a class="logo" href="index.html" title="Zur Startseite">${LOGO}</a>
    <button class="nav-schalter" type="button" aria-expanded="false" aria-controls="hauptnav"><span class="nur-sr">Menü öffnen</span>${icon('menue')}</button>
    <nav class="hauptnav" id="hauptnav" aria-label="Hauptnavigation">
      <ul class="nav-liste">
        <li class="hat-mega">
          <button class="mega-schalter" type="button" aria-expanded="false" aria-controls="mega">Leistungen</button>
          <div class="mega" id="mega"><div class="mega-raster">${spalten}</div><a class="mega-alle" href="leistungen.html">Alle Leistungen im Überblick ${icon('pfeil')}</a></div>
        </li>
        <li><a href="einsatzgebiet.html">Einsatzgebiet</a></li>
        <li><a href="hausverwaltungen.html">Hausverwaltungen</a></li>
        <li><a href="ablauf.html">So arbeiten wir</a></li>
        <li><a href="ueber-uns.html">Über uns</a></li>
        <li><a href="kontakt.html">Kontakt</a></li>
      </ul>
      <a class="knopf knopf-akzent nav-cta" href="buchen.html">${icon('kalender')}Online buchen</a>
    </nav>
  </div>
</header>`;
}

export function brotkrumen(krumen) {
  if (!krumen || krumen.length === 0) return '';
  const alle = [['Startseite', 'index.html'], ...krumen];
  const li = alle.map(([name, url], i) => i === alle.length - 1
    ? `<li aria-current="page">${esc(name)}</li>`
    : `<li><a href="${url}">${esc(name)}</a></li>`).join('');
  return `<nav class="brotkrumen huelle" aria-label="Brotkrumen"><ol>${li}</ol></nav>`;
}

export function brotkrumenJsonLd(krumen) {
  const alle = [['Startseite', 'index.html'], ...krumen];
  return {
    '@type': 'BreadcrumbList',
    itemListElement: alle.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absUrl(url) })),
  };
}

export function fuss(leistungenNachBereich, orteSeiten, ortName) {
  const k = CONFIG.kontakt;
  const kontaktZeilen = [
    k.strasse ? `${esc(k.strasse)}<br>${esc(k.plz || '')} ${esc(k.ort)}` : esc(k.ort) + ', ' + esc(k.region),
    k.telefon ? `<a href="tel:${esc(k.telefon.replace(/\s/g, ''))}">${esc(k.telefon)}</a>` : '',
    k.email ? `<a href="mailto:${esc(k.email)}">${esc(k.email)}</a>` : '',
  ].filter(Boolean).map((z) => `<li>${z}</li>`).join('');
  const bereiche = BEREICHE.map((b) => `<li><a href="${b.slug}.html">${esc(b.kurzname)}</a></li>`).join('');
  const orte = orteSeiten.map((o) => `<li><a href="einsatzgebiet-${o.slug}.html">${esc(ortName(o.slug))}</a></li>`).join('');
  return `
<footer class="fuss">
  <div class="huelle fuss-raster">
    <div>
      <img class="fuss-logo" src="assets/img/logo-dunkel.webp" width="900" height="330" alt="BERGER SERVICE SOLUTIONS – Handwerk. Service. Lösungen." loading="lazy">
      <ul class="fuss-liste">${kontaktZeilen}</ul>
      <a class="knopf knopf-akzent" href="buchen.html">${icon('kalender')}Termin oder Angebot anfragen</a>
    </div>
    <div><p class="fuss-titel">Leistungsbereiche</p><ul class="fuss-liste">${bereiche}<li><a href="bodenlegearbeiten.html">Bodenlegearbeiten</a></li><li><a href="leistungen.html">Alle Leistungen</a></li></ul></div>
    <div><p class="fuss-titel">Einsatzgebiet</p><ul class="fuss-liste fuss-orte">${orte}<li><a href="einsatzgebiet.html">Alle Orte im 50-km-Radius</a></li></ul></div>
    <div><p class="fuss-titel">Unternehmen</p><ul class="fuss-liste"><li><a href="ueber-uns.html">Über uns</a></li><li><a href="ablauf.html">So arbeiten wir</a></li><li><a href="referenzen.html">Referenzen</a></li><li><a href="ratgeber.html">Ratgeber</a></li><li><a href="hausverwaltungen.html">Für Hausverwaltungen</a></li><li><a href="gewerbekunden.html">Für Gewerbekunden</a></li><li><a href="faq.html">Häufige Fragen</a></li><li><a href="kontakt.html">Kontakt</a></li><li><a href="impressum.html">Impressum</a></li><li><a href="datenschutz.html">Datenschutz</a></li><li><a href="agb.html">AGB</a></li><li><a href="widerruf.html">Widerrufsbelehrung</a></li></ul></div>
  </div>
  <div class="huelle fuss-unten"><p>© ${new Date().getFullYear()} ${esc(CONFIG.firma.name)} · Essen · Einsatzgebiet rund 50 km um Essen</p></div>
</footer>
<div class="mobil-leiste" role="navigation" aria-label="Schnellzugriff">
  ${k.telefon ? `<a href="${telLink()}">${icon('telefon')}Anrufen</a>` : `<a href="kontakt.html">${icon('mail')}Kontakt</a>`}
  ${k.whatsapp ? `<a class="mobil-whatsapp" href="${esc(waLink())}" target="_blank" rel="noopener">${icon('whatsapp')}WhatsApp</a>` : ''}
  <a class="mobil-cta" href="buchen.html">${icon('kalender')}Online buchen</a>
</div>
${k.whatsapp ? `<a class="whatsapp-schwebend" href="${esc(waLink())}" target="_blank" rel="noopener" aria-label="Per WhatsApp schreiben">${icon('whatsapp')}<span>Per WhatsApp schreiben</span></a>` : ''}`;
}

// ---------------------------------------------------------------------------
// Strukturierte Daten
// ---------------------------------------------------------------------------
export function unternehmenJsonLd(orte) {
  const k = CONFIG.kontakt;
  const org = {
    '@type': 'HomeAndConstructionBusiness',
    '@id': absUrl('index.html') + '#unternehmen',
    name: CONFIG.firma.name,
    alternateName: MARKE,
    slogan: CONFIG.firma.slogan,
    url: absUrl('index.html'),
    logo: absUrl('assets/img/logo-hell-gross.png'),
    image: absUrl('assets/img/og-bild.jpg'),
    description: 'Elektrotechnik, Prüfung und Wartung, Handwerk und Sanierung inklusive Bodenlegearbeiten, Hausmeister- und Objektservice in Essen und im Umkreis von rund 50 Kilometern.',
    areaServed: [
      { '@type': 'GeoCircle', geoMidpoint: { '@type': 'GeoCoordinates', latitude: CONFIG.einsatzgebiet.zentrum.lat, longitude: CONFIG.einsatzgebiet.zentrum.lon }, geoRadius: String(CONFIG.einsatzgebiet.radiusKm * 1000) },
      ...orte.map((o) => ({ '@type': 'City', name: o.name })),
    ],
    knowsAbout: ['Elektroinstallation', 'DGUV-V3-Prüfung', 'Wärmepumpenwartung', 'Klimaanlagenwartung', 'Photovoltaik', 'Wallbox', 'Badsanierung', 'Bodenlegearbeiten', 'Hausmeisterservice', 'Gebäudereinigung', 'Winterdienst'],
  };
  if (k.strasse && k.plz) {
    org.address = { '@type': 'PostalAddress', streetAddress: k.strasse, postalCode: k.plz, addressLocality: k.ort, addressRegion: k.region, addressCountry: k.land };
  }
  if (k.strasse && k.plz) org.hasMap = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${CONFIG.firma.name}, ${k.strasse}, ${k.plz} ${k.ort}`)}`;
  if (CONFIG.firma.inhaber) org.founder = { '@type': 'Person', name: CONFIG.firma.inhaber };
  if (CONFIG.firma.ustId) org.vatID = CONFIG.firma.ustId;
  if (CONFIG.firma.profile?.length) org.sameAs = CONFIG.firma.profile;
  if (k.telefon) org.telephone = k.telefon;
  if (k.email) org.email = k.email;
  if (k.oeffnungszeiten?.length) {
    const tagMap = { Mo: 'Monday', Di: 'Tuesday', Mi: 'Wednesday', Do: 'Thursday', Fr: 'Friday', Sa: 'Saturday', So: 'Sunday' };
    org.openingHoursSpecification = k.oeffnungszeiten.map((z) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: z.tage.map((t) => tagMap[t]), opens: z.von, closes: z.bis }));
  }
  return org;
}

export function faqJsonLd(faq) {
  if (!faq?.length) return null;
  return {
    '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
}

export function faqHtml(faq, titel = 'Häufige Fragen') {
  if (!faq?.length) return '';
  return `<section class="abschnitt" aria-labelledby="faq-titel"><div class="huelle schmal"><h2 id="faq-titel">${esc(titel)}</h2><div class="faq">${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></div></section>`;
}

// ---------------------------------------------------------------------------
// Seitengerüst
// ---------------------------------------------------------------------------
export function layout({ pfad, titel, beschreibung, inhalt, krumen = [], jsonld = [], noindex = false, skripte = [], kopf, fussHtml, ogTyp = 'website' }) {
  const indexierbar = CONFIG.website.indexierbar && !noindex;
  const vollTitel = seitenTitel(titel);
  const knoten = jsonld.filter(Boolean).map((k) => ({ ...k }));
  // Aktualisierungsdatum für Suchmaschinen und KI-Systeme (Aktualität)
  const stand = CONFIG.website.stand;
  const seitenKnoten = knoten.find((k) => ['WebPage', 'ContactPage', 'AboutPage', 'CollectionPage'].includes(k['@type']));
  if (seitenKnoten) { seitenKnoten.dateModified ||= stand; }
  else if (!knoten.some((k) => k['@type'] === 'Article')) {
    knoten.push({ '@type': 'WebPage', '@id': `${absUrl(pfad)}#webseite`, url: absUrl(pfad), name: vollTitel, description: beschreibung, inLanguage: 'de-DE', dateModified: stand, isPartOf: { '@id': `${absUrl('index.html')}#website` }, publisher: { '@id': `${absUrl('index.html')}#unternehmen` } });
  }
  const graph = { '@context': 'https://schema.org', '@graph': knoten };
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(vollTitel)}</title>
<meta name="description" content="${esc(beschreibung)}">
<meta name="robots" content="${indexierbar ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'}">
<link rel="canonical" href="${esc(absUrl(pfad))}">
<meta property="og:type" content="${ogTyp}">
<meta property="og:locale" content="de_DE">
<meta property="og:site_name" content="${esc(CONFIG.firma.name)}">
<meta property="og:title" content="${esc(vollTitel)}">
<meta property="og:description" content="${esc(beschreibung)}">
<meta property="og:url" content="${esc(absUrl(pfad))}">
<meta property="og:image" content="${esc(absUrl('assets/img/og-bild.jpg'))}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0a2654">
<link rel="icon" href="assets/img/favicon.ico" sizes="any">
<link rel="icon" href="assets/img/favicon-48.png" type="image/png">
<link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png">
<link rel="preload" href="assets/fonts/inter-var.woff2" as="font" type="font/woff2" crossorigin>
<style>${CSS_INLINE}</style>
<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>
</head>
<body>
<a class="sprungmarke" href="#inhalt">Zum Inhalt springen</a>
${!CONFIG.website.prototypHinweis ? '' : '<div class="status-band" role="note">Prototyp – Inhalte und Kontaktdaten werden vor der Veröffentlichung final geprüft.</div>'}
${kopf}
${brotkrumen(krumen)}
<main id="inhalt">
${inhalt}
</main>
${fussHtml}
<script src="assets/js/main.js" defer></script>
${skripte.map((s) => `<script type="module" src="${s}"></script>`).join('\n')}
</body>
</html>
`;
}
