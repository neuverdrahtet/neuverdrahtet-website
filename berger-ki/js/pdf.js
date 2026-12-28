// Angebot und Rechnung als PDF (jsPDF + AutoTable, lokal unter vendor/).
import { abnahmePunkte } from './zusatzabnahme.js';
import {
  dauerMinuten, zeitStunden,
  gruppiere, summen, formatEuro, formatDatum, formatMenge, positionsBetrag, kundenName,
  kundenAnschrift, briefAnrede, anzeigeTitel,
  logoHoehe, belegBetraege, zeitBestaetigungGueltig, heuteIso,
  aufmassPositionen, aufmassFormel, aufmassWert, aufmassMenge,
  steuerFuer, belegSteuer, steuerHinweis,
  VARIANTEN, variantenBetrag, variantenText, alternativBezug, variantenPositionen, summenMitWahl,
  rabattVon, nachlassVon, skontoVon,
} from './logik.js';
import { planZeilen } from './zahlungsplan.js';
import { pvRechnung, AUSRICHTUNGEN } from './pv.js';
import { gesamtWirtschaftlichkeit, wpWirtschaftlichkeit, wbWirtschaftlichkeit, klWirtschaftlichkeit } from './wirtschaftlichkeit.js';
import { schlusstextFuerBeleg, textBloecke } from './texte.js';
import { girocodeFuerBeleg, qrMatrix } from './girocode.js';
import { perLastschrift, vorabInfo } from './sepa.js';
import { belegSprache, datumEn, euroEn, mengeEn, einheitEn, ART_TITEL_EN, posTextEn, positionenMitEn, anredeEn, anschriftEn, steuerHinweisEn, variantenTextEn, vorabInfoEn } from './belegsprache.js';
import { zeitachse, kw } from './bauzeitenplan.js';
import { zeitpunkt } from './fahrtenbuch.js';
import { briefpapierEinstellung, mitBriefpapier } from './briefpapier.js';
import { gueltigePakete, paketeMitSummen, paketAusWahl } from './pakete.js';
import { zeige35a, hinweisText } from './paragraph35a.js';

function ladeSkript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error(`${src} konnte nicht geladen werden.`));
    document.head.appendChild(s);
  });
}

async function jsPdf() {
  if (!window.jspdf) await ladeSkript(new URL('../vendor/jspdf.umd.min.js', import.meta.url).href);
  if (!window.jspdf.jsPDF.API.autoTable) await ladeSkript(new URL('../vendor/jspdf.plugin.autotable.min.js', import.meta.url).href);
  return window.jspdf.jsPDF;
}

/** PDFLib für andere Module (z. B. E-Rechnung lesen). */
export async function pdfLibLaden() { return pdfLib(); }

async function pdfLib() {
  if (!window.PDFLib) await ladeSkript(new URL('../vendor/pdf-lib.min.js', import.meta.url).href);
  return window.PDFLib;
}

const vendorDatei = async (pfad) => {
  const res = await fetch(new URL(`../vendor/${pfad}`, import.meta.url).href);
  if (!res.ok) throw new Error(`${pfad} konnte nicht geladen werden.`);
  return new Uint8Array(await res.arrayBuffer());
};
const SCHRIFTEN = {};
async function schriftBase64(datei) {
  if (!SCHRIFTEN[datei]) {
    const b = await vendorDatei(`fonts/${datei}`);
    let s = '';
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    SCHRIFTEN[datei] = btoa(s);
  }
  return SCHRIFTEN[datei];
}

/**
 * PDF/A verlangt eingebettete Schriften: Liberation Sans (metrisch gleich
 * wie Helvetica/Arial) laden und alle Aufrufe auf „helvetica“ umleiten.
 */
async function mitEingebettetenSchriften(doc) {
  for (const [datei, stil] of [['LiberationSans-Regular.ttf', 'normal'], ['LiberationSans-Bold.ttf', 'bold']]) {
    doc.addFileToVFS(datei, await schriftBase64(datei));
    doc.addFont(datei, 'LiberationSans', stil);
  }
  const original = doc.setFont.bind(doc);
  doc.setFont = (name, stil, ...rest) => original(
    String(name || '').toLowerCase() === 'helvetica' ? 'LiberationSans' : name,
    stil === 'italic' ? 'normal' : stil === 'bolditalic' ? 'bold' : stil,
    ...rest,
  );
  doc.setFont('helvetica', 'normal');
}

function bildFormat(dataUrl) {
  const m = /^data:image\/(png|jpe?g|webp)/.exec(dataUrl || '');
  return m ? m[1].replace('jpg', 'jpeg').toUpperCase() : null;
}

function bildMasse(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/**
 * Erzeugt das Angebots-PDF. projekt.angebot (Nummer/Datum) muss gesetzt sein.
 * Liefert { blob, dateiname }.
 */
export async function angebotPdf(args) {
  return dokumentPdf({ ...args, typ: 'angebot' });
}

/** Nachtragsangebot (beleg = der Nachtrag). */
export async function nachtragPdf(args) {
  return dokumentPdf({ ...args, typ: 'nachtrag' });
}

/** Auftragsbestätigung zum angenommenen Angebot (Positionen wie unterschrieben). */
export async function auftragsbestaetigungPdf(args) {
  return dokumentPdf({ ...args, typ: 'auftragsbestaetigung' });
}

/**
 * ZUGFeRD-Rechnung (PDF/A-3b mit eingebettetem CII-XML, Profil EN 16931).
 * Sieht aus wie die normale Rechnung, enthält aber die maschinenlesbaren Daten.
 */
export async function zugferdPdf({ projekt, betrieb, kunde, detailgrad = 'einzelpreise', beleg, anhaenge = [] }) {
  const { zugferdXml } = await import('./erechnung.js');
  const xml = zugferdXml({ beleg, betrieb, kunde, projekt });
  const typ = beleg.storno ? 'storno' : beleg.abschlag ? 'abschlag' : 'rechnung';
  const [{ blob, dateiname }, PDFLib, icc, { pdfA3MitXml }] = await Promise.all([
    dokumentPdf({ projekt, betrieb, kunde, detailgrad, typ, beleg, anhaenge, pdfa: true }), pdfLib(), vendorDatei('srgb.icc'), import('./zugferd.js'),
  ]);
  const name = beleg.gutschrift ? 'Gutschrift' : typ === 'storno' ? 'Stornorechnung' : typ === 'abschlag' ? 'Abschlagsrechnung' : (beleg.abschlaege || []).length ? 'Schlussrechnung' : 'Rechnung';
  const bytes = await pdfA3MitXml(PDFLib, new Uint8Array(await blob.arrayBuffer()), {
    xml, icc, titel: `${name} ${beleg.nummer}`, autor: betrieb.firmenname || 'Crafturio',
  });
  return { blob: new Blob([bytes], { type: 'application/pdf' }), dateiname: dateiname.replace(/\.pdf$/, '_ZUGFeRD.pdf') };
}

/** Rechnungs-PDF aus projekt.rechnung (festgeschriebene Positionen). */
export async function rechnungPdf(args) {
  return dokumentPdf({ ...args, typ: args.beleg?.storno ? 'storno' : args.beleg?.abschlag ? 'abschlag' : 'rechnung' });
}

/** Unterschrift (PNG) mit Name, Ort und Datum darunter. Liefert die neue y-Position. */
function zeichneUnterschrift(doc, u, x, y, { breite = 70, beschriftung = '', grau = [107, 114, 128], en = false } = {}) {
  const h = breite / 3;
  if (u?.bild) { try { doc.addImage(u.bild, 'PNG', x, y, breite, h); } catch { /* ungültig */ } }
  doc.setDrawColor(150).line(x, y + h + 1, x + breite, y + h + 1);
  doc.setFontSize(8).setTextColor(...grau).setFont('helvetica', 'normal');
  const unten = u ? [`${u.name}${u.ort ? `, ${u.ort}` : ''}, ${en ? datumEn(u.datum) : formatDatum(u.datum)}`, beschriftung].filter(Boolean) : [beschriftung];
  doc.text(unten, x, y + h + 5);
  doc.setTextColor(0);
  return y + h + 5 + unten.length * 3.6;
}

/** Dateinamen-tauglich: Umlaute umschreiben, Sonderzeichen zu _. */
function dateiTeil(text) {
  return String(text || '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
    .replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '');
}

function seitenzahlen(doc, RAND, grau) {
  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) {
    doc.setPage(i);
    doc.setFontSize(8).setTextColor(...grau).text(ENGLISCH.has(doc) ? `Page ${i} of ${seiten}` : `Seite ${i} von ${seiten}`, 210 - RAND, 294, { align: 'right' });
  }
}

function neuesDokument(JsPDF) {
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'normal');
  return { doc, RAND: 20, BREITE: 170, dunkel: [22, 33, 62], grau: [107, 114, 128] };
}

/** Anschrift links und Infoblock rechts (wie bei Angebot/Rechnung). */
function anschriftUndInfo(doc, { betrieb, kunde, info, RAND, grau }) {
  const y = 50;
  doc.setFontSize(7.5).setTextColor(...grau);
  doc.text([betrieb.firmenname, betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(' · '), RAND, y);
  doc.setFontSize(11).setTextColor(0);
  const anschrift = ENGLISCH.has(doc) ? anschriftEn(kunde) : kundenAnschrift(kunde);
  doc.text(anschrift.length ? anschrift : ['(Kunde)'], RAND, y + 6);
  doc.setFontSize(9.5);
  info.forEach(([k, v], i) => {
    doc.setTextColor(...grau).text(k, 135, y + 6 + i * 5.2);
    doc.setTextColor(0).text(String(v ?? ''), 210 - RAND, y + 6 + i * 5.2, { align: 'right' });
  });
}

// Briefpapier (betrieb.briefpapier): Dokumente mit Briefkopf merken, Kopf/Fuß
// ggf. weglassen und am Ende das Briefpapier unterlegen (briefpapier.js).
const MIT_BRIEFPAPIER = new WeakSet();
const BRIEFPAPIER_CACHE = new Map();
async function briefpapierBytes(datei) {
  if (!datei?.url) return null;
  if (!BRIEFPAPIER_CACHE.has(datei.url)) {
    BRIEFPAPIER_CACHE.set(datei.url, fetch(datei.url).then((r) => {
      if (!r.ok) throw new Error('Briefpapier konnte nicht geladen werden.');
      return r.arrayBuffer();
    }).then((b) => new Uint8Array(b)).catch((e) => { BRIEFPAPIER_CACHE.delete(datei.url); throw e; }));
  }
  return { bytes: await BRIEFPAPIER_CACHE.get(datei.url), typ: datei.typ };
}
async function fertig(doc, betrieb) {
  const blob = doc.output('blob');
  if (!MIT_BRIEFPAPIER.has(doc)) return blob;
  const einst = briefpapierEinstellung(betrieb.briefpapier);
  const [PDFLib, erste, folge] = await Promise.all([
    pdfLib(), briefpapierBytes(einst.erste), einst.folgeModus === 'eigen' ? briefpapierBytes(einst.folge) : null,
  ]);
  const bytes = await mitBriefpapier(PDFLib, new Uint8Array(await blob.arrayBuffer()), { erste, folge }, einst);
  return new Blob([bytes], { type: 'application/pdf' });
}

/** Oberer Rand der Folgeseiten in mm (Briefpapier kann ihn vergrößern). */
function folgeseitenOben(betrieb) {
  const bp = briefpapierEinstellung(betrieb.briefpapier);
  return bp.aktiv ? bp.folgeOben : 25;
}

/** Briefpapier-PDF prüfen: lesbar, erste Seite A4 hoch. */
export async function pruefeBriefpapierPdf(bytes) {
  const PDFLib = await pdfLib();
  const d = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true }).catch(() => null);
  if (!d || !d.getPageCount()) throw new Error('Das PDF lässt sich nicht lesen.');
  const { width, height } = d.getPage(0).getSize();
  if (Math.abs(width - 595) > 15 || Math.abs(height - 842) > 15) throw new Error('Das Briefpapier muss eine A4-Seite im Hochformat sein.');
}

async function zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau }) {
  const bp = briefpapierEinstellung(betrieb.briefpapier);
  if (bp.aktiv) {
    MIT_BRIEFPAPIER.add(doc);
    if (bp.ohneKopf) return;
  }
  // Kopf: mit Logo NUR das Logo (rechts oben), ohne Logo Firmenname und
  // Kontakt als Text. Absender steht ohnehin klein über der Anschrift und
  // vollständig in der Fußzeile.
  const y = 18;
  let mitLogo = false;
  if (bildFormat(betrieb.logoDataUrl)) {
    const masse = await bildMasse(betrieb.logoDataUrl);
    if (masse) {
      // Höhe aus den Firmendaten (12-34 mm), max. Satzspiegelbreite,
      // Seitenverhältnis bleibt erhalten. Position links/mitte/rechts.
      const ratio = masse.w / masse.h;
      const w = Math.min(BREITE, ratio * logoHoehe(betrieb));
      const h = w / ratio;
      const x = betrieb.logoPosition === 'links' ? RAND : betrieb.logoPosition === 'rechts' ? 210 - RAND - w : (210 - w) / 2;
      try { doc.addImage(betrieb.logoDataUrl, bildFormat(betrieb.logoDataUrl), x, 12, w, h); mitLogo = true; } catch { /* Logo ungültig - dann Text */ }
    }
  }
  if (!mitLogo) {
    doc.setFontSize(14).setFont('helvetica', 'bold').setTextColor(...dunkel);
    doc.text(betrieb.firmenname || '', RAND, y);
    doc.setFontSize(9).setFont('helvetica', 'normal').setTextColor(...grau);
    const kontakt = [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' '), betrieb.telefon, betrieb.email].filter(Boolean);
    doc.text(kontakt.join(' · '), RAND, y + 5);
  }
}

function zeitraum(von, bis) {
  if (!von) return '';
  return !bis || bis === von ? formatDatum(von) : `${formatDatum(von)} – ${formatDatum(bis)}`;
}

async function dokumentPdf({ projekt, betrieb, kunde, detailgrad = 'einzelpreise', typ = 'angebot', beleg = null, ...opts }) {
  const istStorno = typ === 'storno';
  const istRechnung = typ === 'rechnung' || typ === 'abschlag' || istStorno;
  const re = beleg || projekt.rechnung || {};
  const istAbschlag = !!re.abschlag && istRechnung;
  const istSchluss = istRechnung && !istStorno && !istAbschlag && (re.abschlaege || []).length > 0;
  const istNachtrag = typ === 'nachtrag';
  const istAB = typ === 'auftragsbestaetigung';
  const istGutschrift = istStorno && !!re.gutschrift;
  const nt = istNachtrag ? beleg || {} : null;
  // Belegsprache des Kunden (belegsprache.js): Englisch mit eigenen Formaten
  const en = belegSprache(kunde) === 'en';
  const tt = (de, e) => (en ? e : de);
  const fE = en ? euroEn : formatEuro;
  const fD = en ? datumEn : formatDatum;
  const fM = en ? mengeEn : formatMenge;
  const einh = (e) => (en ? einheitEn(e) : e);
  const titelWort = en
    ? (istNachtrag ? 'Supplementary quotation' : istAB ? 'Order confirmation' : istGutschrift ? 'Credit note (invoice correction)' : istStorno ? (istAbschlag ? 'Cancellation of interim invoice' : 'Cancellation invoice') : istAbschlag ? 'Interim invoice' : istSchluss ? 'Final invoice' : istRechnung ? 'Invoice' : 'Quotation')
    : istNachtrag ? 'Nachtragsangebot' : istAB ? 'Auftragsbestätigung' : istGutschrift ? 'Gutschrift (Rechnungskorrektur)' : istStorno ? (istAbschlag ? 'Stornorechnung zur Abschlagsrechnung' : 'Stornorechnung') : istAbschlag ? 'Abschlagsrechnung' : istSchluss ? 'Schlussrechnung' : istRechnung ? 'Rechnung' : 'Angebot';
  const JsPDF = await jsPdf();
  const doc = new JsPDF({ unit: 'mm', format: 'a4', putOnlyUsedFonts: !!opts.pdfa });
  if (en) ENGLISCH.add(doc);
  if (opts.pdfa) await mitEingebettetenSchriften(doc);
  const RAND = 20;
  const BREITE = 210 - 2 * RAND;
  const dunkel = [22, 33, 62];
  const grau = [107, 114, 128];
  doc.setFont('helvetica', 'normal');
  // Folgeseiten: Text beginnt unter dem Briefpapier-Kopf (Standard 25 mm)
  const OBEN = folgeseitenOben(betrieb);

  let y = 18;
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  doc.setFontSize(9).setFont('helvetica', 'normal');

  // Anschrift
  y = 50;
  doc.setFontSize(7.5).setTextColor(...grau);
  doc.text([betrieb.firmenname, betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(' · '), RAND, y);
  doc.setFontSize(11).setTextColor(0);
  const anschrift = en ? anschriftEn(kunde) : kundenAnschrift(kunde);
  doc.text(anschrift.length ? anschrift : [tt('(Kunde)', '(Customer)')], RAND, y + 6);

  // Angebotsdaten rechts
  const a = projekt.angebot || {};
  const info = istRechnung
    ? istGutschrift
      ? [[tt('Gutschrift Nr.', 'Credit note no.'), re.nummer || ''], [tt('Datum', 'Date'), fD(re.datum)], [tt('zu Rechnung', 'For invoice'), re.bezug?.nummer || ''], [tt('vom', 'dated'), fD(re.bezug?.datum)]]
      : istStorno
      ? [[tt('Storno Nr.', 'Cancellation no.'), re.nummer || ''], [tt('Datum', 'Date'), fD(re.datum)], [tt('zu Rechnung', 'For invoice'), re.bezug?.nummer || ''], [tt('vom', 'dated'), fD(re.bezug?.datum)]]
      : istAbschlag
      ? [[tt('Rechnung Nr.', 'Invoice no.'), re.nummer || ''], [tt('Datum', 'Date'), fD(re.datum)], [tt('Abschlag', 'Instalment'), tt(`${re.lfd || 1}. Abschlag`, `No. ${re.lfd || 1}`)], ...(a.nummer ? [[tt('Angebot Nr.', 'Quotation no.'), a.nummer]] : [])]
      : [[tt('Rechnung Nr.', 'Invoice no.'), re.nummer || ''], [tt('Datum', 'Date'), fD(re.datum)], [tt('Leistung', 'Service period'), en ? [re.leistungVon, re.leistungBis].filter((d, i, l) => d && l.indexOf(d) === i).map(fD).join(' – ') : zeitraum(re.leistungVon, re.leistungBis)], ...(a.nummer ? [[tt('Angebot Nr.', 'Quotation no.'), a.nummer]] : [])]
    : istNachtrag
    ? [[tt('Nachtrag Nr.', 'Supplement no.'), nt.nummer || ''], [tt('Datum', 'Date'), fD(nt.datum)], [tt('zu Angebot', 'For quotation'), a.nummer || '']]
    : istAB
    ? [[tt('Angebot Nr.', 'Quotation no.'), a.nummer || ''], [tt('Datum', 'Date'), fD(heuteIso())], ...(a.unterschrift ? [[tt('Auftrag vom', 'Order dated'), fD(a.unterschrift.datum)]] : [])]
    : [[tt('Angebot Nr.', 'Quotation no.'), a.nummer || ''], [tt('Datum', 'Date'), fD(a.datum)], [tt('Gültig bis', 'Valid until'), fD(a.gueltigBis)]];
  if (kunde?.kundennummer) info.push([tt('Kunden-Nr.', 'Customer no.'), kunde.kundennummer]);
  doc.setFontSize(9.5);
  info.forEach(([k, v], i) => {
    doc.setTextColor(...grau).text(k, 135, y + 6 + i * 5.2);
    doc.setTextColor(0).text(String(v), 210 - RAND, y + 6 + i * 5.2, { align: 'right' });
  });

  // Betreff + Anschreiben
  y = 95;
  const e = projekt.ergebnis || { positionen: [] };
  doc.setFontSize(14).setFont('helvetica', 'bold').setTextColor(...dunkel);
  const betreffText = en ? ((istRechnung ? re.betreffEn : '') || e.betreffEn?.text && e.betreffEn.quelle === e.betreff && e.betreffEn.text) || ((istRechnung ? re.betreff : '') || e.betreff || anzeigeTitel(projekt)) : ((istRechnung ? re.betreff : '') || e.betreff || anzeigeTitel(projekt));
  const betreffZeilen = doc.splitTextToSize(`${titelWort}: ${istNachtrag ? `${nt.titel} – ` : ''}${betreffText}`, BREITE);
  doc.text(betreffZeilen, RAND, y);
  // mehrzeiliger Betreff: Anschreiben entsprechend tiefer setzen
  y += 9 + (betreffZeilen.length - 1) * 6;
  doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0);
  const anschreiben = en ? [anredeEn(kunde), '', istNachtrag
    ? `During the execution of the order according to quotation ${a.nummer || ''}${a.datum ? ` dated ${fD(a.datum)}` : ''}, additional work has become necessary${nt.grund ? ` (${nt.grund})` : ''}. We offer you the following:`
    : istAB
    ? `Thank you for your order${a.unterschrift ? ` dated ${fD(a.unterschrift.datum)}` : ''}. We hereby confirm that we will carry out the following work according to our quotation ${a.nummer || ''}${a.datum ? ` dated ${fD(a.datum)}` : ''}:`
    : istGutschrift
    ? `With reference to our invoice ${re.bezug?.nummer || ''} dated ${fD(re.bezug?.datum)}, we credit you with the following amounts.${re.grund ? ` Reason: ${re.grund}` : ''}`
    : istStorno
    ? `We hereby cancel our ${istAbschlag ? 'interim invoice' : 'invoice'} ${re.bezug?.nummer || ''} dated ${fD(re.bezug?.datum)} in full.${re.grund ? ` Reason: ${re.grund}` : ''}`
    : istAbschlag
    ? 'As agreed, we invoice the following interim payment for the ongoing order:'
    : istSchluss
    ? 'Thank you for your order. Now that the work is complete, we invoice the total services less the interim invoices already issued:'
    : istRechnung
    ? 'Thank you for your order. For the work carried out we invoice:'
    : (e.einleitungEn?.text && e.einleitungEn.quelle === (e.einleitung || '') ? e.einleitungEn.text : 'Thank you for your enquiry. We are pleased to offer you the following:')] : [briefAnrede(kunde), '', istNachtrag
    ? `während der Ausführung des Auftrags gemäß Angebot ${a.nummer || ''}${a.datum ? ` vom ${fD(a.datum)}` : ''} sind zusätzliche Leistungen notwendig geworden${nt.grund ? ` (${nt.grund})` : ''}. Für diese Leistungen bieten wir Ihnen an:`
    : istAB
    ? `vielen Dank für Ihren Auftrag${a.unterschrift ? ` vom ${fD(a.unterschrift.datum)}` : ''}. Hiermit bestätigen wir Ihnen die Ausführung der folgenden Leistungen gemäß unserem Angebot ${a.nummer || ''}${a.datum ? ` vom ${fD(a.datum)}` : ''}:`
    : istGutschrift
    ? `zu unserer Rechnung ${re.bezug?.nummer || ''} vom ${fD(re.bezug?.datum)} schreiben wir Ihnen folgende Beträge gut.${re.grund ? ` Grund: ${re.grund}` : ''}`
    : istStorno
    ? `hiermit stornieren wir unsere ${istAbschlag ? 'Abschlagsrechnung' : 'Rechnung'} ${re.bezug?.nummer || ''} vom ${fD(re.bezug?.datum)} vollständig.${re.grund ? ` Grund: ${re.grund}` : ''}`
    : istAbschlag
    ? 'wie vereinbart berechnen wir Ihnen für den laufenden Auftrag folgende Abschlagszahlung:'
    : istSchluss
    ? 'vielen Dank für Ihren Auftrag. Nach Abschluss der Arbeiten berechnen wir Ihnen die Gesamtleistung abzüglich der bereits gestellten Abschlagsrechnungen:'
    : istRechnung
    ? 'vielen Dank für Ihren Auftrag. Für die ausgeführten Leistungen berechnen wir Ihnen:'
    : e.einleitung || 'vielen Dank für Ihre Anfrage. Gerne bieten wir Ihnen folgende Leistungen an:'];
  // Vertragsrechnung: Hinweis auf eine vereinbarte Preisanpassung
  if (istRechnung && !istStorno && !istGutschrift && projekt.vertragId && e.einleitung && !en) anschreiben.push('', e.einleitung);
  if (projekt.ort) anschreiben.push('', `${tt('Ausführungsort', 'Site address')}: ${projekt.ort}`);
  const zeilen = doc.splitTextToSize(anschreiben.join('\n'), BREITE);
  doc.text(zeilen, RAND, y);
  y += zeilen.length * 4.6 + 4;

  // Rechnung: Arbeitsbericht ("Ausgeführte Arbeiten")
  if (istRechnung && !istStorno && re.bericht) {
    doc.setFont('helvetica', 'bold').setFontSize(10).text(tt('Ausgeführte Arbeiten', 'Work carried out'), RAND, y);
    y += 5;
    doc.setFont('helvetica', 'normal').setFontSize(9.5);
    const bericht = doc.splitTextToSize(en && re.berichtEn ? re.berichtEn : re.bericht, BREITE);
    bericht.forEach((zeile) => {
      if (y > 262) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
      doc.text(zeile, RAND, y);
      y += 4.4;
    });
    y += 4;
  }
  // Unterschriebenes Angebot: die Positionen zum Zeitpunkt der Unterschrift
  const positionen = istNachtrag ? nt.positionen || [] : istRechnung ? positionenMitEn(re).map((pos) => (istStorno ? { ...pos, menge: -(Number(pos.menge) || 0) } : pos)) : (a.unterschrift && a.positionen) || e.positionen;
  const steuer = istRechnung ? belegSteuer(re) : steuerFuer(betrieb, projekt);

  // Positionen
  const gruppen = gruppiere(positionen);
  const body = [];
  const gpText = (pos) => (VARIANTEN[pos.variante] ? `(${fE(variantenBetrag(pos))})` : pos.ohneGb ? (pos.gaeb?.art === 'alternativ' ? 'Alternative' : pos.gaeb?.art === 'entfaellt' ? tt('entfällt', 'omitted') : tt('nur EP', 'unit price only')) : fE(positionsBetrag(pos)));
  // Positionsnummern (für "Alternative zu Pos. 1.2") und Kennzeichnung der Bedarfs-/Alternativpositionen
  const posNr = new Map();
  gruppen.forEach((g, gi) => g.positionen.forEach(({ pos }, pi) => { if (pos.id) posNr.set(pos.id, `${gi + 1}.${pi + 1}`); }));
  const wahlAngebot = !istRechnung && !istNachtrag ? (a.wahl || []) : [];
  const variantenZeile = (pos) => {
    if (!VARIANTEN[pos.variante]) return '';
    const t = en ? variantenTextEn(pos, alternativBezug(positionen, pos), alternativBezug(positionen, pos) ? posNr.get(alternativBezug(positionen, pos).id) || '' : '') : variantenText(positionen, pos, { nummer: (b) => posNr.get(b.id) || '' });
    return `\n${t}${a.unterschrift && wahlAngebot.includes(pos.id) ? tt(' · vom Kunden gewählt', ' · selected by the customer') : ''}`;
  };
  // Englisch: übersetzter Positionstext, falls vorhanden und aktuell
  const texteVon = (pos) => (en && posTextEn(pos)) || pos;
  const rabattZeile = (pos) => (rabattVon(pos) ? `\n${tt(`abzgl. ${fM(rabattVon(pos))} % Rabatt`, `less ${fM(rabattVon(pos))}% discount`)}` : '');
  const posText = (pos) => { const x = texteVon(pos); return `${x.beschreibung ? `${x.bezeichnung}\n${x.beschreibung}` : x.bezeichnung}${rabattZeile(pos)}${variantenZeile(pos)}`; };
  if (projekt.gaeb && !istAbschlag && detailgrad !== 'abschnitte') {
    // Leistungsverzeichnis (GAEB): Reihenfolge und Ordnungszahlen wie im LV
    let bereich = null;
    positionen.filter((pos) => pos.art !== 'nachlass').forEach((pos) => {
      const b = pos.gaeb ? pos.bereich || '' : tt('Zusätzliche Leistungen', 'Additional work');
      if (b !== bereich) {
        bereich = b;
        if (b) body.push([{ content: b, colSpan: 5, styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } }]);
      }
      const text = posText(pos);
      body.push([pos.oz ? `${pos.oz}  ${text}` : text, fM(pos.menge), einh(pos.einheit), fE(pos.einzelpreis), gpText(pos)]);
    });
  } else if (istAbschlag) {
    positionen.forEach((pos, pi) => {
      const x = texteVon(pos);
      const text = x.beschreibung ? `${x.bezeichnung}\n${x.beschreibung}` : x.bezeichnung;
      body.push([positionen.length > 1 ? `${pi + 1}  ${text}` : text, fM(pos.menge), einh(pos.einheit), fE(pos.einzelpreis), fE(positionsBetrag(pos))]);
    });
  } else gruppen.forEach((g, gi) => {
    const gTitel = en && !g.gliederung ? ART_TITEL_EN[g.id] || g.titel : g.titel;
    const kopf = g.id === 'arbeit' && !istStorno ? `${gi + 1}. ${gTitel} (${tt('ca.', 'approx.')} ${fM(g.stunden)} ${tt('Std.', 'h')})` : `${gi + 1}. ${gTitel}`;
    if (detailgrad === 'abschnitte') {
      body.push([{ content: kopf, styles: { fontStyle: 'bold' } }, '', '', '', fE(g.netto)]);
      return;
    }
    body.push([{ content: kopf, colSpan: 5, styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } }]);
    g.positionen.forEach(({ pos }, pi) => {
      body.push([`${gi + 1}.${pi + 1}  ${posText(pos)}`, fM(pos.menge), einh(pos.einheit), fE(pos.einzelpreis), gpText(pos)]);
    });
    body.push([{ content: `${tt('Summe', 'Subtotal')} ${gTitel}`, colSpan: 4, styles: { halign: 'right', textColor: grau } }, { content: fE(g.netto), styles: { textColor: grau } }]);
  });

  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 28, top: OBEN },
    head: [detailgrad === 'abschnitte' ? [tt('Leistung', 'Description'), '', '', '', tt('Betrag', 'Amount')] : en ? ['Description', 'Qty', 'Unit', 'Unit price', 'Total'] : ['Leistung', 'Menge', 'Einheit', 'Einzelpreis', 'Gesamt']],
    body,
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 }, valign: 'top', overflow: 'linebreak' },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 16, halign: 'right' },
      2: { cellWidth: 16 },
      3: { cellWidth: 25, halign: 'right' },
      4: { cellWidth: 27, halign: 'right' },
    },
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });

  // Summen
  y = doc.lastAutoTable.finalY + 6;
  if (y > 240) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
  const s = summen(positionen, steuer);
  const bb = istRechnung ? belegBetraege(re) : null;
  // Nachlass aufs Ganze: Zwischensumme und Abzug über der Summe
  const nl = nachlassVon(positionen);
  const nlZeilen = nl ? [[tt('Zwischensumme netto', 'Subtotal (net)'), fE(nl.basis)], [en ? (nl.prozent ? `Discount ${fM(nl.prozent)}%` : 'Discount') : nl.label, fE(-nl.betrag)]] : [];
  const sumZeilen = [...nlZeilen];
  sumZeilen.push(...(steuer.kleinunternehmer
    ? [[tt('Gesamtbetrag', 'Total'), fE(s.netto)]]
    : steuer.steuerart === '13b'
      ? [[tt('Summe netto', 'Net total'), fE(s.netto)], [tt('Umsatzsteuer', 'VAT'), fE(0), tt('Steuerschuldnerschaft des Leistungsempfängers (§ 13b UStG)', 'Reverse charge (Section 13b UStG)')], [istSchluss ? tt('Gesamtleistung netto', 'Total services, net') : tt('Gesamtbetrag netto', 'Total, net'), fE(s.netto)]]
      : [[tt('Summe netto', 'Net total'), fE(s.netto)], [tt(`zzgl. ${fM(steuer.steuersatz)} % MwSt.`, `plus ${fM(steuer.steuersatz)}% VAT`), fE(s.steuer)], [istSchluss ? tt('Gesamtleistung', 'Total services') : tt('Gesamtbetrag', 'Total'), fE(s.brutto)]]));
  // Schlussrechnung: Abschläge mit Netto und Steuer absetzen (§ 14 Abs. 5 UStG)
  const abzugZeilen = [];
  if (istSchluss || (istStorno && (re.abschlaege || []).length)) {
    const f = istStorno ? -1 : 1;
    for (const ab of re.abschlaege) {
      abzugZeilen.push([tt(`abzgl. Abschlag ${ab.nummer}`, `less interim invoice ${ab.nummer}`), fE(-f * (steuer.kleinunternehmer ? ab.netto : ab.brutto)),
        `${tt('vom', 'dated')} ${fD(ab.datum)}${steuer.kleinunternehmer ? '' : ` · ${tt('netto', 'net')} ${fE(ab.netto)}, ${tt('MwSt.', 'VAT')} ${fE(ab.steuer)}`}`]);
    }
  }
  doc.setFontSize(10);
  const zeichneZeilen = (liste, { fettLetzte = true } = {}) => liste.forEach(([k, v, unter], i) => {
    const letzte = fettLetzte && i === liste.length - 1;
    doc.setFont('helvetica', letzte ? 'bold' : 'normal').setTextColor(letzte ? 0 : 60).setFontSize(10);
    if (letzte) doc.setDrawColor(200).line(110, y - 4, 210 - RAND, y - 4);
    doc.text(k, 110, y);
    doc.text(v, 210 - RAND, y, { align: 'right' });
    y += 6;
    if (unter) { doc.setFontSize(8).setTextColor(...grau).text(unter, 110, y - 2.2); y += 2.5; }
  });
  // QR-Code zum Bezahlen (GiroCode) links neben den Summen, wenn Platz ist
  // Kunde mit Lastschriftmandat: Einzug statt Überweisung (kein QR-Code)
  const lastschrift = istRechnung && !istStorno && !istGutschrift && bb?.zahlbetrag > 0 && perLastschrift(kunde, betrieb, String(re.datum || new Date().toISOString().slice(0, 10)));
  // Online schon bezahlt (z. B. Anzahlung bei der Auftragserteilung): Quittungshinweis statt Zahlungsaufforderung
  const onlineBezahlt = istRechnung && !istStorno && !istGutschrift && re.bezahlt && re.zahlung?.quelle === 'online' ? re.zahlung : null;
  const epc = istRechnung && !istStorno && !lastschrift && !onlineBezahlt && bb?.zahlbetrag > 0
    ? girocodeFuerBeleg({ betrieb, betrag: bb.zahlbetrag, nummer: re.nummer, kundennummer: kunde?.kundennummer }) : null;
  let epcGezeichnet = false;
  let epcEnde = 0;
  const epcSeite = doc.getNumberOfPages();
  if (epc && y + 30 <= 262) {
    epcEnde = zeichneGirocode(doc, epc, { x: RAND, y: y - 5, betrag: bb.zahlbetrag, dunkel, grau, breite: 84, mm: 26, en });
    epcGezeichnet = true;
  }
  zeichneZeilen(sumZeilen, { fettLetzte: !abzugZeilen.length });
  // Unterschriebenes Angebot mit gewählten Bedarfs-/Alternativpositionen: beauftragte Summe
  const mitVarianten = !istRechnung && !istNachtrag && variantenPositionen(positionen).length > 0;
  let planBasis = s;
  if (mitVarianten && a.unterschrift && wahlAngebot.length) {
    try {
      const sw = summenMitWahl(positionen, wahlAngebot, steuer);
      planBasis = sw;
      y += 2;
      zeichneZeilen([[steuer.kleinunternehmer || steuer.steuerart === '13b' ? tt('Beauftragt (mit Wahl, netto)', 'Ordered (with selection, net)') : tt('Beauftragt (mit Wahl)', 'Ordered (with selection)'), fE(steuer.kleinunternehmer || steuer.steuerart === '13b' ? sw.netto : sw.brutto)]]);
    } catch { /* widersprüchliche Wahl: nur Grundangebot zeigen */ }
  }
  // Gut/Besser/Best-Pakete: Gegenüberstellung im Angebot (bzw. gewähltes Paket nach der Unterschrift)
  const pdfPakete = mitVarianten && !en ? gueltigePakete(positionen, projekt.pakete) : [];
  if (pdfPakete.length) {
    const gewaehlt = a.unterschrift ? paketAusWahl(wahlAngebot, pdfPakete) : null;
    if (gewaehlt) {
      y += 2;
      doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...grau).text(`Beauftragtes Paket: ${gewaehlt.name}`, 110, y);
      y += 5;
    } else {
      const ps = paketeMitSummen(positionen, pdfPakete, steuer).filter((x) => x.summen);
      const netto = steuer.kleinunternehmer || steuer.steuerart === '13b';
      const hoehe = 12 + ps.length * 9;
      if (y + hoehe > 262) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
      y += 4;
      doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...dunkel).text('Ihre Paket-Auswahl', RAND, y);
      y += 5;
      const breite = (BREITE - (ps.length - 1) * 4) / ps.length;
      ps.forEach((x, i) => {
        const left = RAND + i * (breite + 4);
        doc.setDrawColor(...(x.id === 'besser' ? dunkel : [210, 210, 210])).setLineWidth(x.id === 'besser' ? 0.6 : 0.3).roundedRect(left, y, breite, 22, 2, 2);
        doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(0).text(x.name, left + 3, y + 5.5);
        doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...dunkel).text(fE(netto ? x.summen.netto : x.summen.brutto), left + breite - 3, y + 5.5, { align: 'right' });
        if (x.text) doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...grau).text(doc.splitTextToSize(x.text, breite - 6).slice(0, 3), left + 3, y + 10.5);
      });
      doc.setLineWidth(0.2);
      y += 26;
      doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...grau).text(`Beträge ${netto ? 'netto' : 'inkl. MwSt.'}. Das Paket wählen Sie bei der Auftragserteilung – online über den Angebotslink oder auf dem Auftrag.`, RAND, y, { maxWidth: BREITE });
      y += 6;
    }
  }
  if (abzugZeilen.length) {
    if (y > 245) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
    zeichneZeilen(abzugZeilen, { fettLetzte: false });
    const rest = [];
    if (!steuer.kleinunternehmer) rest.push([tt('verbleibend netto', 'remaining net'), fE(bb.netto - bb.abzuege.netto)], [tt('verbleibende MwSt.', 'remaining VAT'), fE(bb.steuer - bb.abzuege.steuer)]);
    rest.push([istStorno ? tt('Gutschrift', 'Credit') : tt('Noch zu zahlen', 'Amount due'), fE(bb.zahlbetrag)]);
    zeichneZeilen(rest);
  }
  if (epcGezeichnet && doc.getNumberOfPages() === epcSeite) y = Math.max(y, epcEnde - 2);
  y += 6;

  // Zahlungsplan (nur im Angebot)
  const plan = !istRechnung && !istNachtrag ? projekt.zahlungsplan || [] : [];
  if (plan.length) {
    const zeilen = planZeilen(plan, { ...planBasis, steuersatz: steuer.steuersatz, kleinunternehmer: steuer.kleinunternehmer || steuer.steuerart === '13b' });
    if (y + 10 + zeilen.length * 5 > 262) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...dunkel).text(tt('Zahlungsplan', 'Payment schedule'), RAND, y);
    y += 5;
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(0);
    zeilen.forEach((z) => {
      const text = doc.splitTextToSize(en ? `${z.nr}. ${fM(z.prozent)}% ${z.text}` : z.zeile, BREITE - 40);
      doc.text(text, RAND, y);
      doc.text(fE(z.betrag), 210 - RAND, y, { align: 'right' });
      y += 4.6 * text.length;
    });
    doc.setFontSize(8).setTextColor(...grau).text(en ? `Amounts ${steuer.kleinunternehmer ? '' : steuer.steuerart === '13b' ? 'net ' : 'incl. VAT '}based on the quotation total; instalments are invoiced as interim invoices, the last one with the final invoice.`.replace('  ', ' ') : `Beträge ${steuer.kleinunternehmer ? '' : steuer.steuerart === '13b' ? 'netto ' : 'inkl. MwSt. '}bezogen auf die Angebotssumme; die Raten werden als Abschlagsrechnungen gestellt, die letzte mit der Schlussrechnung.`.replace('  ', ' '), RAND, y + 0.5, { maxWidth: BREITE });
    y += 9;
  }

  // Schlusstext
  doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(0);
  const schluss = [];
  if (en) {
    if (steuer.kleinunternehmer) schluss.push('No VAT is charged pursuant to Section 19 of the German VAT Act (small business regulation).');
    if (steuerHinweisEn(steuer.steuerart)) schluss.push(steuerHinweisEn(steuer.steuerart));
    if (mitVarianten) schluss.push('Prices in brackets belong to optional or alternative items: they are not included in the total and will only be carried out and invoiced if you order them.');
    if (steuer.steuerart === '13b' && kunde?.ustId) schluss.push(`VAT ID of the recipient: ${kunde.ustId}`);
    if (istGutschrift) schluss.push(`This invoice correction reduces the amount of invoice ${re.bezug?.nummer || ''}. If the invoice has already been paid, we will refund the amount or offset it against open receivables; otherwise please only pay the remaining amount.`);
    else if (istStorno) schluss.push('Any amount already paid will be refunded or offset against open receivables. This cancellation invoice cancels the above invoice in full.');
    else if (istRechnung) {
      if (onlineBezahlt) schluss.push(`The amount of ${fE(onlineBezahlt.betrag)} was paid online on ${fD(onlineBezahlt.datum)}. Thank you – there is nothing left to pay.`);
      else if (lastschrift) schluss.push(vorabInfoEn({ betrag: bb.zahlbetrag, faelligAm: re.faelligAm || re.datum, mandat: kunde.sepa, betrieb }));
      else if (skontoVon(re)) {
        const sk = skontoVon(re);
        schluss.push(`Please transfer the amount of ${fE(bb.zahlbetrag)} by ${fD(re.faelligAm)} to the account below, quoting invoice number ${re.nummer}. If paid by ${fD(sk.bis)}, you may deduct a ${fM(sk.prozent)}% early payment discount (${fE(sk.abzug)}) and transfer ${fE(sk.zahlbetrag)}.`);
      } else schluss.push(Number(re.zahlungszielTage) === 0
        ? `Please transfer the amount of ${fE(bb.zahlbetrag)} immediately without deduction to the account below, quoting invoice number ${re.nummer}.`
        : `Please transfer the amount of ${fE(bb.zahlbetrag)} by ${fD(re.faelligAm)} without deduction to the account below, quoting invoice number ${re.nummer}.`);
      if (!steuer.kleinunternehmer && kunde && !kunde.firma) schluss.push('As a private individual, you are required to keep this invoice for two years (Section 14b (1) sentence 5 UStG).');
    } else if (istNachtrag) schluss.push('The prices in this supplement apply in addition to the original order. We will carry out the work once you have ordered it; it will be invoiced with the final invoice.');
    else if (istAB) {
      if (opts.ausfuehrung) schluss.push(`Planned execution: ${opts.ausfuehrung}.`);
      schluss.push('Invoicing is based on actual time and materials used. We look forward to working with you.');
    } else schluss.push('Quantities are estimates; invoicing is based on actual time and materials used. We will inform you of any deviations before carrying out the work.');
    if (!istRechnung && !istNachtrag && !istAB && a.startHinweis?.zeigen && a.startHinweis.kw) schluss.push(`As things stand, work can start from calendar week ${a.startHinweis.kw}/${a.startHinweis.jahr}.`);
  } else {
  if (steuer.kleinunternehmer) schluss.push('Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.');
  if (steuerHinweis(steuer.steuerart)) schluss.push(steuerHinweis(steuer.steuerart));
  if (istRechnung && !istStorno && !istGutschrift && zeige35a(kunde, betrieb, re) && hinweisText(re)) schluss.push(hinweisText(re));
  if (mitVarianten) schluss.push('Preise in Klammern gehören zu Bedarfs- bzw. Alternativpositionen: Sie sind in der Summe nicht enthalten und werden nur ausgeführt und berechnet, wenn Sie sie beauftragen.');
  if (steuer.steuerart === '13b' && kunde?.ustId) schluss.push(`USt-IdNr. des Leistungsempfängers: ${kunde.ustId}`);
  if (istGutschrift) {
    schluss.push(`Diese Rechnungskorrektur mindert den Betrag der Rechnung ${re.bezug?.nummer || ''}. Ist die Rechnung schon bezahlt, erstatten wir Ihnen den Betrag bzw. verrechnen ihn mit offenen Forderungen; sonst überweisen Sie bitte nur den verbleibenden Betrag.`);
  } else if (istStorno) {
    schluss.push('Ein bereits gezahlter Betrag wird Ihnen erstattet bzw. mit offenen Forderungen verrechnet. Diese Stornorechnung hebt die genannte Rechnung vollständig auf.');
  } else if (istRechnung) {
    const betrag = fE(bb.zahlbetrag);
    if (onlineBezahlt) schluss.push(`Den Betrag von ${fE(onlineBezahlt.betrag)} haben Sie am ${fD(onlineBezahlt.datum)} bereits online bezahlt. Vielen Dank – es ist nichts mehr zu überweisen.`);
    else if (lastschrift) schluss.push(vorabInfo({ betrag: bb.zahlbetrag, faelligAm: re.faelligAm || re.datum, mandat: kunde.sepa, betrieb }));
    else if (skontoVon(re)) {
      const sk = skontoVon(re);
      schluss.push(`Bitte überweisen Sie den Betrag von ${betrag} bis zum ${fD(re.faelligAm)} unter Angabe der Rechnungsnummer ${re.nummer} auf das unten genannte Konto. Bei Zahlung bis zum ${fD(sk.bis)} dürfen Sie ${fM(sk.prozent)} % Skonto (${fE(sk.abzug)}) abziehen und überweisen dann ${fE(sk.zahlbetrag)}.`);
    } else schluss.push(Number(re.zahlungszielTage) === 0
      ? `Bitte überweisen Sie den Betrag von ${betrag} sofort ohne Abzug unter Angabe der Rechnungsnummer ${re.nummer} auf das unten genannte Konto.`
      : `Bitte überweisen Sie den Betrag von ${betrag} bis zum ${fD(re.faelligAm)} ohne Abzug unter Angabe der Rechnungsnummer ${re.nummer} auf das unten genannte Konto.`);
    // § 14 Abs. 4 Nr. 9 UStG: Hinweis auf die Aufbewahrungspflicht bei Privatkunden
    if (!steuer.kleinunternehmer && kunde && !kunde.firma) schluss.push('Als Privatperson sind Sie verpflichtet, diese Rechnung zwei Jahre aufzubewahren (§ 14b Abs. 1 Satz 5 UStG).');
    const eigener = opts.schlusstext ?? schlusstextFuerBeleg(betrieb, 'rechnung', re);
    if (eigener) schluss.push(eigener);
  } else if (istNachtrag) {
    schluss.push('Die Preise dieses Nachtrags gelten zusätzlich zum ursprünglichen Auftrag. Die Leistungen führen wir nach Ihrer Beauftragung aus; sie werden mit der Schlussrechnung abgerechnet.');
  } else if (istAB) {
    if (opts.ausfuehrung) schluss.push(`Geplante Ausführung: ${opts.ausfuehrung}.`);
    schluss.push('Abgerechnet wird nach tatsächlichem Aufwand und Verbrauch. Wir freuen uns auf die Zusammenarbeit.');
  } else {
    schluss.push('Die Mengen beruhen auf einer Schätzung; abgerechnet wird nach tatsächlichem Aufwand und Verbrauch. Abweichungen teilen wir Ihnen vor Ausführung mit.');
    // Frühester Start aus Plantafel und Kapazität (vom Büro im Angebot eingeschaltet)
    if (a.startHinweis?.zeigen && a.startHinweis.kw) schluss.push(`Ausführung nach heutigem Stand ab KW ${a.startHinweis.kw}/${a.startHinweis.jahr} möglich.`);
    const eigener = opts.schlusstext ?? schlusstextFuerBeleg(betrieb, 'angebot', a);
    if (eigener) schluss.push(eigener);
    // Förderhinweis (vom Büro im Projekt eingeschaltet)
    if (projekt.foerderText) schluss.push(String(projekt.foerderText).slice(0, 800));
  }
  }
  schluss.push('', tt('Mit freundlichen Grüßen', 'Kind regards'), betrieb.inhaber || betrieb.firmenname || '');
  const schlussZeilen = doc.splitTextToSize(schluss.join('\n'), BREITE);
  if (y + schlussZeilen.length * 4.4 > 265) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
  doc.text(schlussZeilen, RAND, y);
  y += schlussZeilen.length * 4.4 + 8;

  // GiroCode, falls neben den Summen kein Platz mehr war
  if (epc && !epcGezeichnet) {
    if (y > 236) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
    y = zeichneGirocode(doc, epc, { x: RAND, y, betrag: bb.zahlbetrag, dunkel, grau, en });
  }

  // Angebot: Auftragserteilung (mit Unterschrift, falls schon unterschrieben)
  if (istNachtrag) {
    const u = nt.unterschrift || null;
    if (y > 225) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...dunkel).text(tt('Beauftragung des Nachtrags', 'Order of the supplement'), RAND, y);
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(0);
    doc.text(doc.splitTextToSize(tt(`Hiermit beauftrage ich die Leistungen gemäß Nachtrag ${nt.nummer || ''}.`, `I hereby order the work according to supplement ${nt.nummer || ''}.`), BREITE), RAND, y + 5);
    zeichneUnterschrift(doc, u, RAND, y + 9, { beschriftung: u ? tt('Auftraggeber (digital unterschrieben)', 'Customer (signed digitally)') : tt('Ort, Datum, Unterschrift Auftraggeber', 'Place, date, customer signature'), grau, en });
  } else if (!istRechnung && !istAB) {
    const u = a.unterschrift || null;
    if (y > 225) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...dunkel).text(tt('Auftragserteilung', 'Order'), RAND, y);
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(0);
    doc.text(en ? `I hereby place the order according to this quotation ${a.nummer || ''}${u && wahlAngebot.length ? ' including the items marked as selected' : ''}.` : `Hiermit erteile ich den Auftrag gemäß diesem Angebot ${a.nummer || ''}${u && wahlAngebot.length ? ' mit den als gewählt markierten Positionen' : ''}.`, RAND, y + 5);
    zeichneUnterschrift(doc, u, RAND, y + 9, { beschriftung: u ? tt('Auftraggeber (digital unterschrieben)', 'Customer (signed digitally)') : tt('Ort, Datum, Unterschrift Auftraggeber', 'Place, date, customer signature'), grau, en });
  }

  // PV-Wirtschaftlichkeit (Schätzung) als eigene Seite im Angebot
  if ((typ === 'angebot' || typ === 'nachtrag') && !en && projekt.pvRechnung?.eingabe) {
    try { zeichnePvSeite(doc, pvRechnung(projekt.pvRechnung.eingabe), { betrieb, RAND, BREITE, dunkel, grau }); } catch { /* unvollständige Eingabe */ }
  }
  // Wirtschaftlichkeit Wärmepumpe/Wallbox/Klima/Gesamt als eigene Seite
  if ((typ === 'angebot' || typ === 'nachtrag') && !en && projekt.wirtschaftlichkeit?.imAngebot) {
    try {
      const w = wirtDaten(projekt);
      if (w.g.teile.length) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); zeichneWirtTabellen(doc, w, { betrieb, RAND, BREITE, dunkel, grau, y: 30, ueberschrift: true }); }
    } catch { /* unvollständige Eingabe */ }
  }
  // Anhänge (AGB, Widerrufsbelehrung) als eigene Seiten
  zeichneAnhaenge(doc, opts.anhaenge, { betrieb, RAND, BREITE, dunkel, grau });

  // Seitenzahlen
  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) {
    doc.setPage(i);
    doc.setFontSize(8).setTextColor(...grau).text(tt(`Seite ${i} von ${seiten}`, `Page ${i} of ${seiten}`), 210 - RAND, 294, { align: 'right' });
  }

  const dateiname = istNachtrag
    ? `Nachtrag_${(nt.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}.pdf`
    : istAB
    ? `Auftragsbestaetigung_${(a.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}.pdf`
    : istAbschlag && !istStorno
    ? `Abschlagsrechnung_${(re.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}.pdf`
    : istSchluss
    ? `Schlussrechnung_${(re.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}.pdf`
    : istGutschrift
    ? `Gutschrift_${(re.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}.pdf`
    : istStorno
    ? `Stornorechnung_${(re.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}.pdf`
    : istRechnung
    ? `Rechnung_${(re.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}.pdf`
    : `Angebot_${(a.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}.pdf`;
  return { blob: await fertig(doc, betrieb), dateiname };
}

/** Nur die Anhänge als eigenes PDF (Vorschau unter Menü → Schlusstexte, AGB & Widerruf). */
export async function anhangPdf({ betrieb, anhaenge }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  zeichneAnhaenge(doc, anhaenge, { betrieb, RAND, BREITE, dunkel, grau });
  doc.deletePage(1);
  seitenzahlen(doc, RAND, grau);
  return { blob: doc.output('blob'), dateiname: `${dateiTeil(anhaenge[0]?.titel || 'Anhang')}.pdf` };
}

/** Hängt Textseiten an (Zeilen mit „## “ werden Zwischenüberschriften). */
/** Seite „Wirtschaftlichkeit Ihrer PV-Anlage (Schätzung)“. */
function zeichnePvSeite(doc, r, { betrieb, RAND, BREITE, dunkel, grau }) {
  const e = r.eingabe;
  const de = (n, st = 0) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: st, minimumFractionDigits: st }).format(n);
  doc.addPage();
  fusszeile(doc, betrieb, RAND, grau);
  let y = 30;
  doc.setFontSize(15).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Wirtschaftlichkeit Ihrer PV-Anlage (Schätzung)', RAND, y);
  y += 7;
  doc.setFontSize(9).setFont('helvetica', 'normal').setTextColor(...grau)
    .text(doc.splitTextToSize(`${de(e.kwp, 2)} kWp · ${AUSRICHTUNGEN[e.ausrichtung].name}, ${de(e.neigung)}° Neigung${e.speicher ? ` · Speicher ${de(e.speicher, 1)} kWh` : ' · ohne Speicher'} · Verbrauch ${de(e.verbrauch)} kWh/Jahr`, BREITE), RAND, y);
  y += 9;
  const kacheln = [
    ['Ertrag pro Jahr', `${de(r.ertrag)} kWh`],
    ['Eigenverbrauch', `${de(r.eigen)} kWh (${r.eigenverbrauchsquote} %)`],
    ['Autarkie', `${r.autarkie} %`],
    ['Ersparnis im 1. Jahr', formatEuro(r.ersparnisJahr1)],
    ['Amortisation', r.amortisation ? `ca. ${de(r.amortisation, 1)} Jahre` : 'nicht innerhalb von 20 Jahren'],
    ['Ergebnis nach 20 Jahren', formatEuro(r.gewinn20)],
  ];
  const w = (BREITE - 8) / 3;
  kacheln.forEach(([t, v], i) => {
    const x = RAND + (i % 3) * (w + 4);
    const yy = y + Math.floor(i / 3) * 22;
    doc.setFillColor(243, 244, 246).roundedRect(x, yy, w, 18, 2, 2, 'F');
    doc.setFontSize(8).setTextColor(...grau).text(t, x + 3, yy + 6);
    doc.setFontSize(11.5).setFont('helvetica', 'bold').setTextColor(0).text(doc.splitTextToSize(v, w - 6)[0], x + 3, yy + 13.5);
    doc.setFont('helvetica', 'normal');
  });
  y += 50;
  // Balken: kumuliertes Ergebnis je Jahr
  const max = Math.max(...r.jahre.map((j) => Math.abs(j.kumuliert)), 1);
  const hoehe = 50;
  const mitte = y + hoehe / 2;
  doc.setFontSize(9).setTextColor(0).text('Kumuliertes Ergebnis (Ersparnis minus Investition)', RAND, y - 3);
  doc.setDrawColor(200).line(RAND, mitte, RAND + BREITE, mitte);
  const bw = BREITE / r.jahre.length;
  r.jahre.forEach((j, i) => {
    const h = (Math.abs(j.kumuliert) / max) * (hoehe / 2);
    doc.setFillColor(...(j.kumuliert >= 0 ? [22, 101, 52] : [185, 28, 28]));
    doc.rect(RAND + i * bw + 0.6, j.kumuliert >= 0 ? mitte - h : mitte, bw - 1.2, h, 'F');
    if ((i + 1) % 5 === 0) doc.setFontSize(7).setTextColor(...grau).text(String(j.jahr), RAND + i * bw + bw / 2, y + hoehe + 4, { align: 'center' });
  });
  y += hoehe + 12;
  doc.setFontSize(9).setTextColor(0).text('Annahmen', RAND, y);
  y += 5;
  const annahmen = [
    `Spezifischer Ertrag ${de(e.spezErtrag)} kWh/kWp, Minderleistung 0,5 % pro Jahr`,
    `Strompreis ${de(e.strompreis, 1)} ct/kWh, Steigerung ${de(e.preissteigerung, 1)} % pro Jahr`,
    `Einspeisevergütung ${de(e.verguetung, 2)} ct/kWh, Einspeisung ca. ${de(r.einspeisung)} kWh/Jahr`,
    `Investition ${formatEuro(e.investition)}, Betriebskosten ${de(e.betriebskosten, 1)} % pro Jahr`,
  ];
  doc.setFontSize(8.5).setTextColor(...grau);
  annahmen.forEach((t) => { doc.text(`• ${t}`, RAND, y); y += 4.6; });
  y += 4;
  doc.setFontSize(8).text(doc.splitTextToSize('Unverbindliche Schätzung mit einem vereinfachten Modell (kein Lastprofil, keine Wetterdaten). Tatsächliche Erträge, Verbrauch, Strompreise und Vergütung können abweichen. Keine Steuer- oder Finanzberatung.', BREITE), RAND, y);
}

function zeichneAnhaenge(doc, anhaenge, { betrieb, RAND, BREITE, dunkel, grau }) {
  for (const anhang of anhaenge || []) {
    doc.addPage();
    fusszeile(doc, betrieb, RAND, grau);
    let y = 25;
    const platz = (bedarf) => {
      if (y + bedarf <= 266) return;
      doc.addPage();
      fusszeile(doc, betrieb, RAND, grau);
      y = 22;
    };
    doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(...dunkel).text(anhang.titel, RAND, y);
    y += 4;
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...grau).text(betrieb.firmenname || '', RAND, y + 1.5);
    y += 8;
    for (const block of textBloecke(anhang.text)) {
      if (block.art === 'ueberschrift') {
        platz(12);
        y += 1.5;
        doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...dunkel);
        for (const z of doc.splitTextToSize(block.text, BREITE)) { doc.text(z, RAND, y); y += 4.6; }
        y += 0.8;
        continue;
      }
      doc.setFont('helvetica', 'normal').setFontSize(8.8).setTextColor(0);
      for (const z of doc.splitTextToSize(block.text, BREITE)) {
        platz(4.2);
        doc.text(z, RAND, y);
        y += 3.9;
      }
      y += 2.2;
    }
  }
}

// Dokumente in englischer Belegsprache (Fußzeile, GiroCode-Text)
const ENGLISCH = new WeakSet();

function fusszeile(doc, b, rand, grau) {
  if (MIT_BRIEFPAPIER.has(doc) && briefpapierEinstellung(b.briefpapier).ohneFuss) return;
  if (ENGLISCH.has(doc)) {
    doc.setFontSize(7.5).setTextColor(...grau).setFont('helvetica', 'normal');
    const sp = [
      [b.firmenname, b.inhaber ? `Owner: ${b.inhaber}` : '', b.strasse, [b.plz, b.ort].filter(Boolean).join(' '), 'Germany'],
      [b.telefon ? `Phone ${b.telefon}` : '', b.email, b.website],
      [b.ustId ? `VAT ID ${b.ustId}` : '', b.steuernummer ? `Tax no. ${b.steuernummer}` : '', b.kontoinhaber ? `Account holder: ${b.kontoinhaber}` : '', b.bank, b.iban ? `IBAN ${b.iban}` : '', b.bic ? `BIC ${b.bic}` : ''],
    ];
    doc.setDrawColor(220).line(rand, 271, 210 - rand, 271);
    sp.forEach((zeilen, i) => doc.text(zeilen.filter(Boolean), rand + i * 58, 275));
    return;
  }
  doc.setFontSize(7.5).setTextColor(...grau).setFont('helvetica', 'normal');
  const spalten = [
    [b.firmenname, b.inhaber ? `Inhaber: ${b.inhaber}` : '', b.strasse, [b.plz, b.ort].filter(Boolean).join(' ')],
    [b.telefon ? `Tel. ${b.telefon}` : '', b.email, b.website],
    [b.ustId ? `USt-IdNr. ${b.ustId}` : '', b.steuernummer ? `St.-Nr. ${b.steuernummer}` : '', b.kontoinhaber ? `Kontoinhaber: ${b.kontoinhaber}` : '', b.bank, b.iban ? `IBAN ${b.iban}` : '', b.bic ? `BIC ${b.bic}` : ''],
  ];
  doc.setDrawColor(220).line(rand, 271, 210 - rand, 271);
  spalten.forEach((zeilen, i) => doc.text(zeilen.filter(Boolean), rand + i * 58, 275));
}

/** Stundennachweis (Anlage zur Rechnung) aus den Zeiteinträgen. */
export async function stundennachweisPdf({ projekt, betrieb, kunde, beleg = null }) {
  const JsPDF = await jsPdf();
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  const RAND = 20;
  const BREITE = 210 - 2 * RAND;
  const dunkel = [22, 33, 62];
  const grau = [107, 114, 128];
  doc.setFont('helvetica', 'normal');
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  const zeiten = [...(beleg?.zeiten || projekt.zeiten || [])].sort((a, b) => `${a.datum}${a.von}`.localeCompare(`${b.datum}${b.von}`));

  let y = 50;
  doc.setFontSize(16).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Stundennachweis', RAND, y);
  y += 8;
  doc.setFontSize(9.5).setFont('helvetica', 'normal').setTextColor(0);
  const info = [
    ['Projekt', projekt.ergebnis?.betreff || anzeigeTitel(projekt)],
    ['Kunde', [kundenAnschrift(kunde)[0], kunde?.ort].filter(Boolean).join(', ')],
    ...(projekt.ort ? [['Ausführungsort', projekt.ort]] : []),
    ...(beleg?.nummer ? [['Zu Rechnung', `${beleg.nummer} vom ${formatDatum(beleg.datum)}`]] : []),
  ];
  info.forEach(([k, v]) => {
    doc.setTextColor(...grau).text(k, RAND, y);
    doc.setTextColor(0).text(doc.splitTextToSize(String(v || ''), BREITE - 35), RAND + 35, y);
    y += 5.2;
  });

  const stunden = (min) => formatMenge(Math.round((min / 60) * 100) / 100);
  doc.autoTable({
    startY: y + 4,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [['Datum', 'Mitarbeiter', 'Zeit', 'Pause', 'Std.', 'Tätigkeit']],
    body: zeiten.map((z) => [formatDatum(z.datum), z.mitarbeiter || '', `${z.von}–${z.bis}`, z.pause ? `${z.pause} min` : '', stunden(dauerMinuten(z)), z.notiz || '']),
    foot: [[{ content: 'Summe', colSpan: 4, styles: { halign: 'right' } }, `${formatMenge(zeitStunden(zeiten))}`, '']],
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 }, valign: 'top', overflow: 'linebreak' },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    footStyles: { fontStyle: 'bold', fillColor: [243, 244, 246], textColor: 0 },
    columnStyles: { 0: { cellWidth: 21 }, 1: { cellWidth: 30 }, 2: { cellWidth: 22 }, 3: { cellWidth: 15 }, 4: { cellWidth: 13, halign: 'right' }, 5: { cellWidth: 'auto' } },
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });

  const bestaetigt = !beleg && zeitBestaetigungGueltig(projekt) ? projekt.zeitBestaetigung
    : beleg?.zeitBestaetigung || null;
  y = doc.lastAutoTable.finalY + 12;
  if (y > 245) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 30; }
  if (bestaetigt) {
    doc.setFontSize(9).setTextColor(0).text('Die aufgeführten Arbeitszeiten werden vom Auftraggeber bestätigt.', RAND, y);
  }
  zeichneUnterschrift(doc, null, RAND, y + 3, { beschriftung: 'Ort, Datum, Unterschrift Auftragnehmer', grau });
  zeichneUnterschrift(doc, bestaetigt, 210 - RAND - 70, y + 3, { beschriftung: bestaetigt ? 'Auftraggeber (digital unterschrieben)' : 'Ort, Datum, Unterschrift Auftraggeber', grau });

  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) {
    doc.setPage(i);
    doc.setFontSize(8).setTextColor(...grau).text(`Seite ${i} von ${seiten}`, 210 - RAND, 294, { align: 'right' });
  }
  const nr = beleg?.nummer ? `_${beleg.nummer}` : '';
  return { blob: await fertig(doc, betrieb), dateiname: `Stundennachweis${nr.replace(/[^\w-]+/g, '_')}.pdf` };
}

/** Zahlungserinnerung / Mahnung zu einer Rechnung oder Abschlagsrechnung. */
export async function mahnungPdf({ projekt, betrieb, kunde, beleg, mahnung }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  const en = belegSprache(kunde) === 'en';
  if (en) ENGLISCH.add(doc);
  const fE = en ? euroEn : formatEuro;
  const fD = en ? datumEn : formatDatum;
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  anschriftUndInfo(doc, { betrieb, kunde, RAND, grau, info: en
    ? [['Date', fD(mahnung.datum)], ['Invoice no.', beleg.nummer], ['dated', fD(beleg.datum)], ['due since', fD(beleg.faelligAm)]]
    : [['Datum', formatDatum(mahnung.datum)], ['Rechnung Nr.', beleg.nummer], ['vom', formatDatum(beleg.datum)], ['fällig seit', formatDatum(beleg.faelligAm)]] });
  let y = 95;
  doc.setFontSize(14).setFont('helvetica', 'bold').setTextColor(...dunkel);
  const titelEn = { 1: 'Payment reminder', 2: 'Second reminder', 3: 'Final reminder' }[mahnung.stufe] || 'Reminder';
  doc.text(en ? `${titelEn} – ${beleg.abschlag ? 'interim invoice' : 'invoice'} ${beleg.nummer}` : `${mahnung.titel} zur ${beleg.abschlag ? 'Abschlagsrechnung' : 'Rechnung'} ${beleg.nummer}`, RAND, y);
  y += 9;
  doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0);
  const text = (en ? {
    1: `perhaps this has escaped your attention: our invoice ${beleg.nummer} dated ${fD(beleg.datum)} was due on ${fD(beleg.faelligAm)}. To date we have not received your payment.`,
    2: `despite our payment reminder, we have not yet received payment of our invoice ${beleg.nummer} dated ${fD(beleg.datum)}.`,
    3: `despite our previous reminders, our invoice ${beleg.nummer} dated ${fD(beleg.datum)} is still unpaid. This is our final reminder.`,
  } : {
    1: `sicher ist es Ihrer Aufmerksamkeit entgangen: Unsere Rechnung ${beleg.nummer} vom ${formatDatum(beleg.datum)} war am ${formatDatum(beleg.faelligAm)} fällig. Bis heute konnten wir keinen Zahlungseingang feststellen.`,
    2: `leider konnten wir trotz unserer Zahlungserinnerung bis heute keinen Zahlungseingang zu unserer Rechnung ${beleg.nummer} vom ${formatDatum(beleg.datum)} feststellen.`,
    3: `trotz unserer bisherigen Erinnerungen ist unsere Rechnung ${beleg.nummer} vom ${formatDatum(beleg.datum)} weiterhin offen. Dies ist unsere letzte Mahnung.`,
  })[mahnung.stufe];
  const anrede = en ? anredeEn(kunde) : briefAnrede(kunde);
  const zeilen = doc.splitTextToSize([anrede, '', en ? text.charAt(0).toUpperCase() + text.slice(1) : text].join('\n'), BREITE);
  doc.text(zeilen, RAND, y);
  y += zeilen.length * 4.6 + 6;

  const gezahlt = Number(mahnung.bereitsGezahlt) || 0;
  const body = [[en ? `${beleg.abschlag ? 'Interim invoice' : 'Invoice'} ${beleg.nummer} dated ${fD(beleg.datum)}` : `${beleg.abschlag ? 'Abschlagsrechnung' : 'Rechnung'} ${beleg.nummer} vom ${formatDatum(beleg.datum)}`, fE(mahnung.hauptforderung + gezahlt)]];
  if (gezahlt) body.push([en ? 'Less your payments received' : 'abzüglich Ihrer bisherigen Zahlungen', fE(-gezahlt)]);
  if (mahnung.gebuehrenBisher) body.push([en ? 'Reminder fees from previous reminders' : 'Mahngebühren aus früheren Mahnungen', fE(mahnung.gebuehrenBisher)]);
  if (mahnung.gebuehr) body.push([mahnung.gebuehr >= 40 && kunde?.firma ? (en ? 'Late payment lump sum (Section 288 (5) BGB)' : 'Verzugspauschale (§ 288 Abs. 5 BGB)') : (en ? 'Reminder fee' : 'Mahngebühr'), fE(mahnung.gebuehr)]);
  if (mahnung.zinsen) body.push([en ? `Default interest ${mengeEn(mahnung.zinssatz)}% p.a. for ${mahnung.zinsTage} days from ${fD(mahnung.zinsAb)}` : `Verzugszinsen ${formatMenge(mahnung.zinssatz)} % p. a. für ${mahnung.zinsTage} Tage ab ${formatDatum(mahnung.zinsAb)}`, fE(mahnung.zinsen)]);
  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [en ? ['Outstanding item', 'Amount'] : ['Offener Posten', 'Betrag']],
    body,
    foot: [[en ? 'Total amount due' : 'Zu zahlender Gesamtbetrag', fE(mahnung.gesamt)]],
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9.5, cellPadding: { top: 2, bottom: 2, left: 1.5, right: 1.5 } },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    footStyles: { fontStyle: 'bold', fillColor: [243, 244, 246], textColor: 0 },
    columnStyles: { 1: { cellWidth: 35, halign: 'right' } },
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });
  y = doc.lastAutoTable.finalY + 10;
  const schluss = (en ? [
    `Please transfer the amount of ${fE(mahnung.gesamt)} by ${fD(mahnung.frist)} to the account below, quoting invoice number ${beleg.nummer}.`,
    mahnung.stufe === 3 ? 'If the amount has not been received by then, we will take legal action or pass the claim to a debt collection agency without further notice. Any resulting costs will be charged to you.' : '',
    'If you have already made the payment, please disregard this letter.',
    '', 'Kind regards', betrieb.inhaber || betrieb.firmenname || '',
  ] : [
    `Bitte überweisen Sie den Betrag von ${formatEuro(mahnung.gesamt)} bis zum ${formatDatum(mahnung.frist)} unter Angabe der Rechnungsnummer ${beleg.nummer} auf das unten genannte Konto.`,
    mahnung.stufe === 3 ? 'Sollte der Betrag bis dahin nicht eingegangen sein, werden wir die Forderung ohne weitere Ankündigung gerichtlich geltend machen bzw. an ein Inkassounternehmen übergeben. Die dadurch entstehenden Kosten gehen zu Ihren Lasten.' : '',
    'Sollten Sie die Zahlung bereits veranlasst haben, betrachten Sie dieses Schreiben bitte als gegenstandslos.',
    '', 'Mit freundlichen Grüßen', betrieb.inhaber || betrieb.firmenname || '',
  ]).filter((z, i) => z !== '' || i > 2);
  doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0);
  const schlussZeilen = doc.splitTextToSize(schluss.join('\n'), BREITE);
  doc.text(schlussZeilen, RAND, y);
  y += schlussZeilen.length * 4.6 + 8;
  const epc = mahnung.gesamt > 0 ? girocodeFuerBeleg({ betrieb, betrag: mahnung.gesamt, nummer: beleg.nummer, kundennummer: kunde?.kundennummer }) : null;
  if (epc) {
    if (y > 236) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 25; }
    zeichneGirocode(doc, epc, { x: RAND, y, betrag: mahnung.gesamt, dunkel, grau, en });
  }
  seitenzahlen(doc, RAND, grau);
  const dateiname = `${en ? dateiTeil(titelEn) : dateiTeil(mahnung.titel)}_${dateiTeil(beleg.nummer)}_${mahnung.datum}.pdf`;
  return { blob: await fertig(doc, betrieb), dateiname };
}

/** Allgemeiner Brief (z. B. Bedenken-, Behinderungs-, Mehrkostenanzeige). */
export async function briefPdf({ betrieb, empfaenger, info = [], betreff, anrede, absaetze = [], gruss = [], dateiname, hinweis = '' }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  anschriftUndInfo(doc, { betrieb, kunde: empfaenger, RAND, grau, info });
  fusszeile(doc, betrieb, RAND, grau);
  let y = 95;
  doc.setFontSize(12).setFont('helvetica', 'bold').setTextColor(...dunkel);
  const kopf = doc.splitTextToSize(betreff, BREITE);
  doc.text(kopf, RAND, y);
  y += kopf.length * 5.6 + 5;
  doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0);
  const schreibe = (text, abstand = 3.2) => {
    for (const zeile of doc.splitTextToSize(text, BREITE)) {
      if (y > 268) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 25; }
      doc.text(zeile, RAND, y);
      y += 4.6;
    }
    y += abstand;
  };
  schreibe(anrede);
  absaetze.forEach((a) => schreibe(a));
  y += 2;
  gruss.forEach((z) => schreibe(z, 0));
  if (hinweis) {
    y += 4;
    doc.setFontSize(8).setTextColor(...grau);
    schreibe(hinweis, 0);
  }
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname };
}

/** Abnahmeprotokoll mit Unterschrift des Auftraggebers. */
export async function abnahmePdf({ projekt, betrieb, kunde }) {
  const ab = projekt.abnahme;
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = 50;
  doc.setFontSize(16).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Abnahmeprotokoll', RAND, y);
  y += 9;
  doc.setFontSize(9.5).setFont('helvetica', 'normal');
  const info = [
    ['Auftragnehmer', [betrieb.firmenname, betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
    ['Auftraggeber', [kundenAnschrift(kunde)[0], kunde?.strasse, [kunde?.plz, kunde?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
    ['Bauvorhaben', projekt.ergebnis?.betreff || anzeigeTitel(projekt)],
    ...(projekt.ort ? [['Ausführungsort', projekt.ort]] : []),
    ...(projekt.angebot?.nummer ? [['Auftrag', `Angebot ${projekt.angebot.nummer} vom ${formatDatum(projekt.angebot.datum)}`]] : []),
    ['Abnahme am', formatDatum(ab.datum)],
  ];
  info.forEach(([k, v]) => {
    const z = doc.splitTextToSize(String(v || ''), BREITE - 38);
    doc.setTextColor(...grau).text(k, RAND, y);
    doc.setTextColor(0).text(z, RAND + 38, y);
    y += 5.2 * z.length;
  });
  y += 6;
  doc.setFontSize(10).setTextColor(0);
  const absatz = (t) => { const z = doc.splitTextToSize(t, BREITE); doc.text(z, RAND, y); y += z.length * 4.8 + 4; };
  absatz(`Die vertraglich vereinbarten Leistungen wurden am ${formatDatum(ab.datum)} gemeinsam besichtigt. Der Auftraggeber nimmt die Leistungen ${ab.maengel ? 'unter dem Vorbehalt der unten aufgeführten Mängel' : 'ohne Vorbehalt'} ab.`);
  // Checkliste aus der Mitarbeiter-App
  const punkte = abnahmePunkte(ab);
  if (punkte.length) {
    doc.setFont('helvetica', 'bold').text('Geprüft bei der Abnahme', RAND, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    punkte.forEach((x) => { doc.text(`${x.ok ? '[x]' : '[ ]'}  ${x.text}`, RAND, y); y += 5; });
    y += 3;
  }
  doc.setFont('helvetica', 'bold').text('Festgestellte Mängel / Restarbeiten', RAND, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  absatz(ab.maengel || 'Keine.');
  if (ab.maengel && ab.frist) absatz(`Der Auftragnehmer beseitigt die genannten Mängel bis zum ${formatDatum(ab.frist)}.`);
  if (ab.bemerkung) absatz(`Bemerkung: ${ab.bemerkung}`);
  if (ab.quelle === 'team' && ab.von) absatz(`Aufgenommen auf der Baustelle von ${ab.von}.`);
  absatz('Mit der Abnahme beginnt die Gewährleistungsfrist. Die Gefahr geht auf den Auftraggeber über.');
  if (y > 230) { doc.addPage(); y = 30; }
  y += 6;
  zeichneUnterschrift(doc, null, RAND, y, { beschriftung: 'Ort, Datum, Unterschrift Auftragnehmer', grau });
  zeichneUnterschrift(doc, ab.unterschrift, 210 - RAND - 70, y, { beschriftung: 'Auftraggeber (digital unterschrieben)', grau });
  fusszeile(doc, betrieb, RAND, grau);
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Abnahmeprotokoll_${dateiTeil(anzeigeTitel(projekt)).slice(0, 40)}_${ab.datum}.pdf` };
}

/** Regiebericht (Stundenlohnarbeiten): Arbeitszeit und Material ohne Preise, mit Unterschrift des Kunden. */
export async function regiePdf({ projekt, betrieb, kunde, bericht: r }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = 50;
  doc.setFontSize(16).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Regiebericht (Stundenlohnarbeiten)', RAND, y);
  y += 9;
  doc.setFontSize(9.5).setFont('helvetica', 'normal');
  const info = [
    ['Auftragnehmer', [betrieb.firmenname, betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
    ['Auftraggeber', [kundenAnschrift(kunde)[0], kunde?.strasse, [kunde?.plz, kunde?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
    ['Bauvorhaben', projekt.ergebnis?.betreff || anzeigeTitel(projekt)],
    ...(projekt.ort ? [['Ausführungsort', projekt.ort]] : []),
    ['Ausgeführt am', formatDatum(r.datum)],
  ];
  info.forEach(([k, v]) => {
    const z = doc.splitTextToSize(String(v || ''), BREITE - 38);
    doc.setTextColor(...grau).text(k, RAND, y);
    doc.setTextColor(0).text(z, RAND + 38, y);
    y += 5.2 * z.length;
  });
  y += 5;
  const platz = (n) => { if (y + n > 262) { doc.addPage(); y = 30; } };
  const ueberschrift = (t) => { platz(14); doc.setFontSize(10.5).setFont('helvetica', 'bold').setTextColor(...dunkel).text(t, RAND, y); y += 6; doc.setFont('helvetica', 'normal').setTextColor(0).setFontSize(9.5); };
  ueberschrift('Ausgeführte Arbeiten');
  const arb = doc.splitTextToSize(r.arbeiten || '', BREITE);
  platz(arb.length * 4.8);
  doc.text(arb, RAND, y);
  y += arb.length * 4.8 + 5;
  const tabelle = (kopf, spalten, zeilen, rechts = []) => {
    platz(16);
    doc.setFontSize(9).setFont('helvetica', 'bold').setTextColor(...grau);
    kopf.forEach((t, i) => doc.text(t, rechts.includes(i) ? spalten[i] : spalten[i], y, rechts.includes(i) ? { align: 'right' } : undefined));
    y += 2;
    doc.setDrawColor(220).line(RAND, y, 210 - RAND, y);
    y += 5;
    doc.setFont('helvetica', 'normal').setTextColor(0).setFontSize(9.5);
    zeilen.forEach((z) => {
      const letzte = z.length - 1;
      const lang = doc.splitTextToSize(String(z[letzte]), 210 - RAND - spalten[letzte]);
      platz(lang.length * 4.6 + 2);
      z.forEach((t, i) => {
        if (i === letzte) doc.text(lang, spalten[i], y);
        else doc.text(String(t), spalten[i], y, rechts.includes(i) ? { align: 'right' } : undefined);
      });
      y += lang.length * 4.6 + 2;
    });
    doc.line(RAND, y - 1, 210 - RAND, y - 1);
    y += 5;
  };
  if ((r.lohn || []).length) {
    ueberschrift('Arbeitszeit');
    const summe = r.lohn.reduce((s, z) => s + (Number(z.stunden) || 0), 0);
    tabelle(['Stunden', 'Mitarbeiter'], [RAND + 18, RAND + 26], [...r.lohn.map((z) => [formatMenge(z.stunden), z.name]), [formatMenge(Math.round(summe * 100) / 100), 'Summe']], [0]);
  }
  if ((r.material || []).length) {
    ueberschrift('Verbautes Material');
    tabelle(['Menge', 'Einheit', 'Bezeichnung'], [RAND + 18, RAND + 24, RAND + 46], r.material.map((z) => [formatMenge(z.menge), z.einheit, z.text]), [0]);
  }
  platz(10);
  doc.setFontSize(9.5).text(doc.splitTextToSize('Der Auftraggeber bestätigt die oben aufgeführten Arbeitszeiten und das verbaute Material. Die Abrechnung erfolgt mit gesonderter Rechnung nach den vereinbarten Stundensätzen und Preisen.', BREITE), RAND, y);
  y += 14;
  platz(36);
  zeichneUnterschrift(doc, null, RAND, y, { beschriftung: `Auftragnehmer${r.erstelltVon ? ` (${r.erstelltVon})` : ''}`, grau });
  zeichneUnterschrift(doc, r.unterschrift, 210 - RAND - 70, y, { beschriftung: r.unterschrift ? 'Auftraggeber (digital unterschrieben)' : 'Auftraggeber (Name, Unterschrift)', grau });
  fusszeile(doc, betrieb, RAND, grau);
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Regiebericht_${dateiTeil(anzeigeTitel(projekt)).slice(0, 40)}_${r.datum}.pdf` };
}

/** Lieferschein: gelieferte Positionen mit Mengen, ohne Preise, mit Empfangsbestätigung. */
export async function lieferscheinPdf({ projekt, betrieb, kunde, lieferschein: ls }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = 50;
  doc.setFontSize(11).setTextColor(0);
  const anschrift = kundenAnschrift(kunde);
  doc.text(anschrift.length ? anschrift : ['(Kunde)'], RAND, y + 6);
  const info = [['Lieferschein Nr.', ls.nummer], ['Datum', formatDatum(ls.datum)], ['Lieferung am', formatDatum(ls.lieferdatum || ls.datum)],
    ...(projekt.angebot?.nummer ? [['Auftrag', projekt.angebot.nummer]] : []), ...(kunde?.kundennummer ? [['Kunden-Nr.', kunde.kundennummer]] : [])];
  doc.setFontSize(9.5);
  info.forEach(([k, v], i) => {
    doc.setTextColor(...grau).text(k, 135, y + 6 + i * 5.2);
    doc.setTextColor(0).text(String(v || ''), 210 - RAND, y + 6 + i * 5.2, { align: 'right' });
  });
  y = 95;
  doc.setFontSize(14).setFont('helvetica', 'bold').setTextColor(...dunkel);
  const titel = doc.splitTextToSize(`Lieferschein: ${projekt.ergebnis?.betreff || anzeigeTitel(projekt)}`, BREITE);
  doc.text(titel, RAND, y);
  y += 8 + (titel.length - 1) * 6;
  doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0);
  if (projekt.ort) { doc.text(`Lieferort: ${projekt.ort}`, RAND, y); y += 7; }
  // Tabelle: Pos. | Menge | Einheit | Bezeichnung
  const spalten = [RAND, RAND + 12, RAND + 34, RAND + 54];
  doc.setFontSize(9).setFont('helvetica', 'bold').setTextColor(...grau);
  ['Pos.', 'Menge', 'Einheit', 'Bezeichnung'].forEach((t, i) => doc.text(t, spalten[i], y));
  y += 2;
  doc.setDrawColor(220).line(RAND, y, 210 - RAND, y);
  y += 5;
  doc.setFont('helvetica', 'normal').setTextColor(0).setFontSize(9.5);
  ls.positionen.forEach((p, i) => {
    const z = doc.splitTextToSize(p.bezeichnung, 210 - RAND - spalten[3]);
    if (y + z.length * 4.6 > 255) { doc.addPage(); y = 30; }
    doc.text(String(i + 1), spalten[0], y);
    doc.text(formatMenge(p.menge), spalten[1] + 14, y, { align: 'right' });
    doc.text(p.einheit || '', spalten[2], y);
    doc.text(z, spalten[3], y);
    y += z.length * 4.6 + 2;
  });
  doc.line(RAND, y, 210 - RAND, y);
  y += 8;
  if (ls.notiz) {
    const z = doc.splitTextToSize(ls.notiz, BREITE);
    if (y + z.length * 4.8 > 240) { doc.addPage(); y = 30; }
    doc.text(z, RAND, y);
    y += z.length * 4.8 + 6;
  }
  doc.text(doc.splitTextToSize('Ware bzw. Leistung vollständig und in einwandfreiem Zustand erhalten. Die Berechnung erfolgt mit gesonderter Rechnung.', BREITE), RAND, y);
  y += 14;
  if (y > 240) { doc.addPage(); y = 30; }
  zeichneUnterschrift(doc, null, RAND, y, { beschriftung: 'Ort, Datum, Unterschrift Lieferant', grau });
  zeichneUnterschrift(doc, null, 210 - RAND - 70, y, { beschriftung: 'Empfang bestätigt (Name, Unterschrift)', grau });
  fusszeile(doc, betrieb, RAND, grau);
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Lieferschein_${String(ls.nummer).replace(/[^\w-]+/g, '_')}.pdf` };
}

/** Aufmaßblatt: Rechenweg je Position als prüfbare Anlage zu Angebot oder Rechnung. */
export async function aufmassPdf({ projekt, betrieb, kunde }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  const r = projekt.rechnung;
  const info = [['Datum', formatDatum(new Date().toISOString().slice(0, 10))]];
  if (r?.nummer) info.push(['zu Rechnung', r.nummer]);
  else if (projekt.angebot?.nummer) info.push(['zu Angebot', projekt.angebot.nummer]);
  if (projekt.ort) info.push(['Ort', projekt.ort]);
  anschriftUndInfo(doc, { betrieb, kunde, RAND, grau, info });
  let y = 95;
  doc.setFontSize(14).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Aufmaß', RAND, y);
  y += 6;
  doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0).text(projekt.ergebnis?.betreff || anzeigeTitel(projekt), RAND, y);
  const fmt3 = (n) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(n);
  const body = [];
  for (const { pos, nr } of aufmassPositionen(projekt)) {
    body.push([{ content: `Pos. ${nr}  ${pos.bezeichnung}`, colSpan: 3, styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } }]);
    for (const z of pos.aufmass) {
      const w = aufmassWert(z);
      body.push([z.text || '', aufmassFormel(z), { content: `${fmt3(w)} ${pos.einheit || ''}`, styles: w < 0 ? { textColor: [185, 28, 28] } : {} }]);
    }
    body.push([{ content: 'Summe', colSpan: 2, styles: { halign: 'right', fontStyle: 'bold' } }, { content: `${formatMenge(aufmassMenge(pos.aufmass))} ${pos.einheit || ''}`, styles: { fontStyle: 'bold' } }]);
  }
  doc.autoTable({
    startY: y + 6,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [['Bauteil / Ort', 'Rechenweg (Anzahl × L × B × H)', 'Ergebnis']],
    body,
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 }, overflow: 'linebreak' },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 60 }, 2: { cellWidth: 32, halign: 'right' } },
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });
  y = doc.lastAutoTable.finalY + 12;
  if (y > 245) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 30; }
  doc.setFontSize(9).setTextColor(0).text('Aufmaß gemeinsam erstellt / geprüft:', RAND, y);
  zeichneUnterschrift(doc, null, RAND, y + 3, { beschriftung: 'Ort, Datum, Unterschrift Auftragnehmer', grau });
  zeichneUnterschrift(doc, null, 210 - RAND - 70, y + 3, { beschriftung: 'Ort, Datum, Unterschrift Auftraggeber', grau });
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Aufmass_${dateiTeil(r?.nummer || anzeigeTitel(projekt)).slice(0, 40)}.pdf` };
}

/** Mengenaufstellung: angebotene gegen ausgeführte Mengen (Mehr-/Mindermengen). */
export async function mengenPdf({ projekt, betrieb, kunde, abgleich }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  const r = projekt.rechnung;
  const info = [['Datum', formatDatum(new Date().toISOString().slice(0, 10))]];
  if (projekt.angebot?.nummer) info.push(['zu Angebot', projekt.angebot.nummer]);
  if (r?.nummer) info.push(['zu Rechnung', r.nummer]);
  if (projekt.ort) info.push(['Ort', projekt.ort]);
  anschriftUndInfo(doc, { betrieb, kunde, RAND, grau, info });
  let y = 95;
  doc.setFontSize(14).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Mengenaufstellung', RAND, y);
  y += 6;
  doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0).text(projekt.ergebnis?.betreff || anzeigeTitel(projekt), RAND, y);
  y += 5;
  doc.setFontSize(9).setTextColor(...grau).text('Angebotene und tatsächlich ausgeführte Mengen (laut Aufmaß) im Vergleich. Beträge netto.', RAND, y);
  const fm = (n) => formatMenge(Math.round(n * 1000) / 1000);
  const pm = (n) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${formatEuro(Math.abs(n))}`;
  const ART = { mehr: 'Mehrmenge', minder: 'Mindermenge', zusatz: 'zusätzlich', entfallen: 'entfallen', geaendert: 'Preis geändert', gleich: '' };
  const body = abgleich.zeilen.map((z) => [
    { content: `${z.pos.bezeichnung || ''}${ART[z.art] ? `\n${ART[z.art]}${z.prozent !== null && ['mehr', 'minder'].includes(z.art) ? ` (${z.prozent > 0 ? '+' : ''}${formatMenge(z.prozent)} %)` : ''}${z.aufmass ? ' · lt. Aufmaß' : ''}` : ''}`, styles: z.ueberSchwelle ? { textColor: [146, 64, 14] } : {} },
    z.art === 'zusatz' ? '–' : `${fm(z.angeboten)} ${z.pos.einheit || ''}`,
    z.art === 'entfallen' ? '–' : `${fm(z.ausgefuehrt)} ${z.pos.einheit || ''}`,
    formatEuro(Number(z.pos.einzelpreis) || 0),
    { content: z.art === 'gleich' ? '' : pm(z.diff), styles: { textColor: z.diff < 0 ? [185, 28, 28] : [0, 0, 0] } },
  ]);
  const summe = (t, n, fett = false) => [{ content: t, colSpan: 4, styles: { halign: 'right', fontStyle: fett ? 'bold' : 'normal' } }, { content: n, styles: { halign: 'right', fontStyle: fett ? 'bold' : 'normal' } }];
  if (abgleich.mehr) body.push(summe('Mehrmengen', pm(abgleich.mehr)));
  if (abgleich.minder) body.push(summe('Mindermengen', pm(abgleich.minder)));
  if (abgleich.zusatz) body.push(summe('Zusätzliche Positionen', pm(abgleich.zusatz)));
  if (abgleich.entfallen) body.push(summe('Entfallene Positionen', pm(abgleich.entfallen)));
  if (abgleich.geaendert) body.push(summe('Preisänderungen', pm(abgleich.geaendert)));
  body.push(summe(`Angebot ${formatEuro(abgleich.netto.angeboten)}, ausgeführt ${formatEuro(abgleich.netto.ausgefuehrt)}, Differenz`, pm(abgleich.netto.diff), true));
  doc.autoTable({
    startY: y + 5,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [['Position', 'Angeboten', 'Ausgeführt', 'EP', 'Differenz']],
    body,
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 }, overflow: 'linebreak' },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 1: { cellWidth: 26, halign: 'right' }, 2: { cellWidth: 26, halign: 'right' }, 3: { cellWidth: 24, halign: 'right' }, 4: { cellWidth: 28, halign: 'right' } },
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });
  y = doc.lastAutoTable.finalY + 12;
  if (y > 245) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 30; }
  if (aufmassPositionen(projekt).length) { doc.setFontSize(9).setTextColor(...grau).text('Die Aufmaße zu den Positionen liegen als eigenes Aufmaßblatt bei.', RAND, y); y += 8; }
  doc.setFontSize(9).setTextColor(0).text('Mengen gemeinsam geprüft:', RAND, y);
  zeichneUnterschrift(doc, null, RAND, y + 3, { beschriftung: 'Ort, Datum, Unterschrift Auftragnehmer', grau });
  zeichneUnterschrift(doc, null, 210 - RAND - 70, y + 3, { beschriftung: 'Ort, Datum, Unterschrift Auftraggeber', grau });
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Mengenaufstellung_${dateiTeil(r?.nummer || projekt.angebot?.nummer || anzeigeTitel(projekt)).slice(0, 40)}.pdf` };
}

/** Kopfblock für Baustellen-Dokumente (Bautagebuch, Mängelliste). */
function baustellenKopf(doc, { titel, projekt, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz = [] }) {
  let y = 50;
  doc.setFontSize(16).setFont('helvetica', 'bold').setTextColor(...dunkel).text(titel, RAND, y);
  y += 9;
  doc.setFontSize(9.5).setFont('helvetica', 'normal');
  const info = [
    ['Bauvorhaben', projekt.ergebnis?.betreff || anzeigeTitel(projekt)],
    ...(projekt.ort ? [['Ausführungsort', projekt.ort]] : []),
    ['Auftraggeber', [kundenAnschrift(kunde)[0], kunde?.strasse, [kunde?.plz, kunde?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
    ['Auftragnehmer', [betrieb.firmenname, betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
    ...(projekt.angebot?.nummer ? [['Auftrag', `Angebot ${projekt.angebot.nummer} vom ${formatDatum(projekt.angebot.datum)}`]] : []),
    ...zusatz,
  ];
  info.forEach(([k, v]) => {
    const z = doc.splitTextToSize(String(v || ''), BREITE - 38);
    doc.setTextColor(...grau).text(k, RAND, y);
    doc.setTextColor(0).text(z, RAND + 38, y);
    y += 5.2 * z.length;
  });
  return y + 5;
}

/** Bautagebuch als PDF (alle Einträge, chronologisch). */
export async function bautagebuchPdf({ projekt, betrieb, kunde }) {
  const eintraege = projekt.tagebuch || [];
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  const zeitraum = eintraege.length ? `${formatDatum(eintraege[0].datum)} – ${formatDatum(eintraege.at(-1).datum)} (${eintraege.length} Tag${eintraege.length === 1 ? '' : 'e'})` : '–';
  const y = baustellenKopf(doc, { titel: 'Bautagebuch', projekt, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz: [['Zeitraum', zeitraum]] });
  const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [['Datum', 'Wetter', 'Anwesend', 'Ausgeführte Arbeiten / Besonderheiten']],
    body: eintraege.map((e) => [
      `${WT[new Date(`${e.datum}T12:00:00`).getDay()]} ${formatDatum(e.datum)}`,
      [e.wetter, e.temperatur !== null && e.temperatur !== undefined ? `${e.temperatur} °C` : ''].filter(Boolean).join(', '),
      e.anwesend || '',
      e.besonderheiten ? `${e.arbeiten}\n\nBesonderheiten: ${e.besonderheiten}` : e.arbeiten,
    ]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.6, cellPadding: 1.8, valign: 'top', overflow: 'linebreak', lineColor: [229, 231, 235] },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 22 }, 1: { cellWidth: 22 }, 2: { cellWidth: 32 }, 3: { cellWidth: 'auto' } },
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });
  let yy = doc.lastAutoTable.finalY + 16;
  if (yy > 250) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); yy = 30; }
  zeichneUnterschrift(doc, null, RAND, yy, { beschriftung: 'Ort, Datum, Unterschrift Bauleitung', grau });
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Bautagebuch_${dateiTeil(anzeigeTitel(projekt)).slice(0, 40)}.pdf` };
}

/** Mängelliste als PDF (offene zuerst, mit Frist und Status). */
export async function maengelPdf({ projekt, betrieb, kunde, heute = new Date().toISOString().slice(0, 10) }) {
  const liste = [...(projekt.maengel || [])].sort((a, b) => (a.status === 'erledigt') - (b.status === 'erledigt') || String(a.frist || '9').localeCompare(String(b.frist || '9')));
  const offen = liste.filter((m) => m.status !== 'erledigt').length;
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  const y = baustellenKopf(doc, { titel: 'Mängelliste', projekt, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz: [['Stand', `${formatDatum(heute)} · ${offen} offen, ${liste.length - offen} erledigt`]] });
  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [['Nr.', 'Mangel / Restarbeit', 'Ort', 'Frist', 'Status']],
    body: liste.map((m, i) => [
      String(i + 1), m.zustaendig ? `${m.text}\nzuständig: ${m.zustaendig}` : m.text, m.ort || '', m.frist ? formatDatum(m.frist) : '',
      m.status === 'erledigt' ? `erledigt${m.erledigtAm ? `\n${formatDatum(m.erledigtAm)}` : ''}` : m.frist && m.frist < heute ? 'offen –\nFrist überschritten' : 'offen',
    ]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.8, valign: 'top', overflow: 'linebreak', lineColor: [229, 231, 235] },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 10 }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 28 }, 3: { cellWidth: 22 }, 4: { cellWidth: 28 } },
    didParseCell: (d) => { if (d.section === 'body' && d.column.index === 4) d.cell.styles.textColor = String(d.cell.raw).startsWith('erledigt') ? [22, 101, 52] : String(d.cell.raw).includes('Frist') ? [153, 27, 27] : [0, 0, 0]; },
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });
  let yy = doc.lastAutoTable.finalY + 16;
  if (yy > 250) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); yy = 30; }
  zeichneUnterschrift(doc, null, RAND, yy, { beschriftung: 'Ort, Datum, Unterschrift Auftragnehmer', grau });
  zeichneUnterschrift(doc, null, 210 - RAND - 70, yy, { beschriftung: 'Ort, Datum, Unterschrift Auftraggeber', grau });
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Maengelliste_${dateiTeil(anzeigeTitel(projekt)).slice(0, 40)}.pdf` };
}

/**
 * Plan mit Pins: Seite 1 Legende (Kopf ohne Briefpapier, weil die Planseite quer
 * liegen kann), danach der Plan formatfüllend mit nummerierten Pins.
 * legende: aus planLegende(); bild: Data-URL (JPEG) des Plans.
 */
export async function planPdf({ projekt, plan, bild, legende, betrieb, kunde, heute = new Date().toISOString().slice(0, 10) }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, { ...betrieb, briefpapier: {} }, { RAND, BREITE, dunkel, grau });
  const offen = legende.filter((l) => l.status.startsWith('offen')).length;
  const y = baustellenKopf(doc, { titel: `Plan: ${plan.titel}`, projekt, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz: [['Stand', `${formatDatum(heute)} · ${legende.length} Markierungen${offen ? `, ${offen} offene Mängel` : ''}`]] });
  const farbe = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const status = (st) => st.replace(/(\d{4}-\d{2}-\d{2})/, (d) => formatDatum(d));
  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 24 },
    head: [['Nr.', 'Art', 'Beschreibung', 'Status']],
    body: legende.length ? legende.map((l) => [String(l.nr), l.kurz ? `${l.art} ${l.kurz}` : l.art, l.text, status(l.status)]) : [['', '', 'Keine Markierungen', '']],
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.8, valign: 'top', overflow: 'linebreak', lineColor: [229, 231, 235] },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 12, halign: 'center', fontStyle: 'bold' }, 1: { cellWidth: 28 }, 2: { cellWidth: 'auto' }, 3: { cellWidth: 34 } },
    didParseCell: (d) => {
      if (d.section !== 'body') return;
      const l = legende[d.row.index];
      if (l && d.column.index === 0) { d.cell.styles.fillColor = farbe(l.farbe); d.cell.styles.textColor = 255; }
      if (l && d.column.index === 3) d.cell.styles.textColor = l.status.startsWith('erledigt') ? [22, 101, 52] : l.status ? [153, 27, 27] : [0, 0, 0];
    },
  });
  const zaehlung = (await import('./plaene.js')).elektroZaehlung([plan]);
  if (zaehlung.length) {
    const sy = (await import('./plaene.js')).SYMBOLE;
    doc.autoTable({
      startY: doc.lastAutoTable.finalY + 6,
      margin: { left: RAND, right: RAND, bottom: 24 },
      head: [['Raum', 'Elektro-Symbole']],
      body: zaehlung.map((r) => [r.raum, Object.entries(r.symbole).map(([k, n]) => `${n} × ${sy[k].kurz} ${sy[k].name}`).join(', ')]),
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.8, lineColor: [229, 231, 235] },
      headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 40, fontStyle: 'bold' } },
    });
  }
  // Planseite: Ausrichtung nach Seitenverhältnis
  const quer = plan.breite >= plan.hoehe;
  doc.addPage('a4', quer ? 'l' : 'p');
  const W = quer ? 297 : 210;
  const H = quer ? 210 : 297;
  const R = 8;
  doc.setFontSize(9).setFont('helvetica', 'bold').setTextColor(...dunkel).text(`${plan.titel} – ${anzeigeTitel(projekt)}`, R, R + 2);
  doc.setFont('helvetica', 'normal').setTextColor(...grau).text(`Stand ${formatDatum(heute)}`, W - R, R + 2, { align: 'right' });
  const fw = W - 2 * R;
  const fh = H - 2 * R - 10;
  const f = Math.min(fw / plan.breite, fh / plan.hoehe);
  const bw = plan.breite * f;
  const bh = plan.hoehe * f;
  const bx = R + (fw - bw) / 2;
  const by = R + 6 + (fh - bh) / 2;
  if (bild) doc.addImage(bild, 'JPEG', bx, by, bw, bh, undefined, 'FAST');
  doc.setDrawColor(200).rect(bx, by, bw, bh);
  for (const l of legende) {
    const pin = plan.pins.find((p) => p.nr === l.nr);
    if (!pin) continue;
    const cx = bx + pin.x * bw;
    const cy = by + pin.y * bh;
    if (l.kurz) {
      doc.setFontSize(6).setFont('helvetica', 'bold');
      const w = Math.max(4.6, doc.getTextWidth(l.kurz) + 1.8);
      doc.setFillColor(255).setDrawColor(217, 119, 6).setLineWidth(0.4).roundedRect(cx - w / 2, cy - 2.2, w, 4.4, 0.8, 0.8, 'FD');
      doc.setTextColor(180, 83, 9).text(l.kurz, cx, cy + 0.8, { align: 'center' });
      continue;
    }
    const r = l.nr > 99 ? 3.2 : 2.6;
    doc.setFillColor(...(l.status.startsWith('erledigt') ? [120, 120, 120] : farbe(l.farbe))).setDrawColor(255).setLineWidth(0.5).circle(cx, cy, r, 'FD');
    doc.setFontSize(l.nr > 99 ? 6 : 7).setFont('helvetica', 'bold').setTextColor(255).text(String(l.nr), cx, cy + 0.9, { align: 'center' });
  }
  doc.setLineWidth(0.2);
  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) {
    doc.setPage(i);
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    doc.setFontSize(8).setFont('helvetica', 'normal').setTextColor(...grau).text(`Seite ${i} von ${seiten}`, pw - (i === seiten ? 8 : RAND), ph - 3, { align: 'right' });
  }
  return { blob: doc.output('blob'), dateiname: `Plan_${dateiTeil(plan.titel).slice(0, 30)}_${dateiTeil(anzeigeTitel(projekt)).slice(0, 30)}.pdf` };
}

/** Stundenzettel (aus stundenzettel()) je Mitarbeiter mit Summen und Unterschriftsfeldern. */
export async function stundenzettelPdf({ sz, betrieb }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  const namen = sz.jeMitarbeiter.length ? sz.jeMitarbeiter : [{ name: sz.mitarbeiter, stunden: 0 }];
  const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  for (const [ni, m] of namen.entries()) {
    if (ni > 0) doc.addPage();
    await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
    let y = 50;
    doc.setFontSize(16).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Stundenzettel', RAND, y);
    y += 8;
    doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0);
    doc.text(`Mitarbeiter: ${m.name || '(ohne Namen)'}`, RAND, y);
    doc.text(`Zeitraum: ${formatDatum(sz.von)} – ${formatDatum(sz.bis)}`, 210 - RAND, y, { align: 'right' });
    y += 6;
    const zeilen = sz.zeilen.filter((z) => z.mitarbeiter === m.name);
    doc.autoTable({
      startY: y,
      margin: { left: RAND, right: RAND, bottom: 28 },
      head: [['Datum', 'Beginn', 'Ende', 'Pause', 'Std.', 'Projekt / Tätigkeit']],
      body: [
        ...zeilen.map((z) => [`${WT[new Date(`${z.datum}T12:00:00`).getDay()]} ${formatDatum(z.datum)}`, z.von, z.bis, z.pause ? `${z.pause} Min.` : '', formatMenge(Math.round((z.minuten / 60) * 100) / 100), [z.projekt + (z.ort ? `, ${z.ort}` : ''), z.notiz].filter(Boolean).join('\n')]),
        [{ content: 'Summe', colSpan: 4, styles: { fontStyle: 'bold', halign: 'right' } }, { content: formatMenge(m.stunden), styles: { fontStyle: 'bold' } }, ''],
      ],
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.6, valign: 'top', overflow: 'linebreak', lineColor: [229, 231, 235] },
      headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 15 }, 2: { cellWidth: 15 }, 3: { cellWidth: 16 }, 4: { cellWidth: 14, halign: 'right' }, 5: { cellWidth: 'auto' } },
      didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
    });
    let yy = doc.lastAutoTable.finalY + 16;
    if (yy > 250) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); yy = 30; }
    zeichneUnterschrift(doc, null, RAND, yy, { beschriftung: 'Datum, Unterschrift Mitarbeiter', grau });
    zeichneUnterschrift(doc, null, 210 - RAND - 70, yy, { beschriftung: 'Datum, Unterschrift Arbeitgeber', grau });
  }
  seitenzahlen(doc, RAND, grau);
  return { blob: doc.output('blob'), dateiname: `Stundenzettel_${sz.von}_${sz.bis}${sz.mitarbeiter ? `_${dateiTeil(sz.mitarbeiter)}` : ''}.pdf` };
}

/** GoBD-Verfahrensdokumentation (abschnitte aus gobd.js → gobdAbschnitte). */
export async function gobdPdf({ abschnitte, betrieb, stand }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  fusszeile(doc, betrieb, RAND, grau);
  let y = 50;
  doc.setFontSize(16).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Verfahrensdokumentation nach GoBD', RAND, y);
  y += 6;
  doc.setFontSize(9.5).setFont('helvetica', 'normal').setTextColor(...grau).text(`Belegerstellung mit Crafturio · Stand ${formatDatum(stand)}`, RAND, y);
  y += 10;
  const neueSeite = (bedarf) => {
    if (y + bedarf <= 268) return;
    doc.addPage();
    fusszeile(doc, betrieb, RAND, grau);
    y = 22;
  };
  for (const a of abschnitte) {
    neueSeite(18);
    doc.setFontSize(12).setFont('helvetica', 'bold').setTextColor(...dunkel).text(a.titel, RAND, y);
    y += 6;
    doc.setTextColor(0);
    if (a.tabelle?.length) {
      doc.autoTable({
        startY: y,
        margin: { left: RAND, right: RAND, bottom: 28, top: 22 },
        body: a.tabelle.map(([k, v]) => [k, String(v ?? '')]),
        theme: 'plain',
        styles: { font: 'helvetica', fontSize: 9.5, cellPadding: { top: 1.2, bottom: 1.2, left: 0, right: 2 }, valign: 'top', overflow: 'linebreak' },
        columnStyles: { 0: { cellWidth: 48, textColor: grau }, 1: { cellWidth: 'auto' } },
        didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
      });
      y = doc.lastAutoTable.finalY + 4;
    }
    doc.setFontSize(9.5).setFont('helvetica', 'normal');
    for (const text of a.absaetze || []) {
      const zeilen = doc.splitTextToSize(text, BREITE);
      for (const z of zeilen) {
        neueSeite(5);
        doc.text(z, RAND, y);
        y += 4.6;
      }
      y += 2.4;
    }
    y += 4;
  }
  seitenzahlen(doc, RAND, grau);
  return { blob: doc.output('blob'), dateiname: `GoBD-Verfahrensdokumentation_${stand}.pdf` };
}

/** Prüfprotokoll einer elektrischen Anlage (VDE 0100-600 / 0105-100). */
export async function pruefprotokollPdf({ projekt, pr, betrieb, kunde }) {
  const { ARTEN, BESICHTIGUNG, ERPROBUNG, ZUSTAENDE, bewertePruefung, zahl } = await import('./pruefung.js');
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await mitEingebettetenSchriften(doc); // Ω, Δ, ≤, ≥ brauchen eine Unicode-Schrift
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  const b = bewertePruefung(pr);
  let y = baustellenKopf(doc, {
    titel: 'Prüfprotokoll', projekt, betrieb, kunde, RAND, BREITE, dunkel, grau,
    zusatz: [
      ['Prüfung', ARTEN[pr.art] || ''],
      ['Anlage', pr.anlage || ''],
      ['Prüfdatum', formatDatum(pr.datum)],
      ['Prüfer', pr.pruefer || ''],
      ['Netz', [pr.netz, pr.spannung, pr.netzbetreiber ? `Netzbetreiber: ${pr.netzbetreiber}` : ''].filter(Boolean).join(' · ')],
      ['Messgerät', [pr.messgeraet, pr.kalibriertBis ? `kalibriert bis ${formatDatum(pr.kalibriertBis)}` : ''].filter(Boolean).join(' · ') || '–'],
    ],
  });
  const mitFuss = new Set();
  const fuss = () => { const n = doc.getCurrentPageInfo().pageNumber; if (!mitFuss.has(n)) { mitFuss.add(n); fusszeile(doc, betrieb, RAND, grau); } };
  const tabelle = (kopf, body, opts = {}) => {
    doc.autoTable({
      startY: y,
      margin: { left: RAND, right: RAND, bottom: 28 },
      head: [kopf],
      body,
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.4, overflow: 'linebreak', lineColor: [220, 222, 226], lineWidth: 0.1 },
      headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
      didDrawPage: fuss,
      ...opts,
    });
    y = doc.lastAutoTable.finalY + 7;
  };
  const zustand = (v) => ({ content: ZUSTAENDE[v] || '–', styles: v === 'mangel' ? { textColor: [185, 28, 28], fontStyle: 'bold' } : {} });
  tabelle(['Besichtigung', 'Ergebnis'], BESICHTIGUNG.map(([k, t]) => [t, zustand(pr.besichtigung?.[k])]), { columnStyles: { 1: { cellWidth: 24 } } });
  tabelle(['Erprobung', 'Ergebnis'], ERPROBUNG.map(([k, t]) => [t, zustand(pr.erprobung?.[k])]), { columnStyles: { 1: { cellWidth: 24 } } });
  const anlage = [
    zahl(pr.potentialausgleich) !== null ? `Schutzpotentialausgleich: ${pr.potentialausgleich} Ω` : '',
    zahl(pr.erdung) !== null ? `Erdungswiderstand RA: ${pr.erdung} Ω` : '',
  ].filter(Boolean).join('   ·   ');
  if (anlage) { doc.setFontSize(9).setTextColor(0).text(`Messungen an der Anlage: ${anlage}`, RAND, y); y += 7; }
  if ((pr.stromkreise || []).length) {
    const fmt0 = (n) => (n === null || n === undefined ? '' : new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(n));
    tabelle(
      ['Nr.', 'Stromkreis', 'Leitung', 'Schutz', 'RCD', 'RPE Ω', 'Riso MΩ', 'Zs Ω', 'Ik A', 'tA ms', 'IΔ mA', 'UB V', 'Urteil'],
      b.stromkreise.map(({ sk, b: bb }) => [
        sk.nr || '', sk.bezeichnung || '', [sk.leitung, sk.adern && sk.querschnitt ? `${sk.adern}×${sk.querschnitt}` : ''].filter(Boolean).join(' '),
        sk.schutz && sk.in ? `${sk.schutz}${sk.in}` : '', sk.rcd ? `${sk.rcd} mA ${sk.rcdTyp || ''}`.trim() : '–',
        sk.rpe || '', sk.riso || '', sk.zs || '', fmt0(bb.ik), sk.ta || '', sk.ia || '', sk.ub || '',
        { content: bb.status === 'ok' ? 'i. O.' : bb.status === 'mangel' ? 'Mangel' : '–', styles: bb.status === 'mangel' ? { textColor: [185, 28, 28], fontStyle: 'bold' } : {} },
      ]),
      { styles: { font: 'helvetica', fontSize: 7, cellPadding: 1.1, overflow: 'linebreak', lineColor: [220, 222, 226], lineWidth: 0.1 }, headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold', fontSize: 6.5 }, columnStyles: { 0: { cellWidth: 9 }, 1: { cellWidth: 28 }, 2: { cellWidth: 19 } } },
    );
  }
  const platz = (h) => { if (y + h > 265) { doc.addPage(); fuss(); y = 25; } };
  platz(30);
  doc.setFontSize(10).setFont('helvetica', 'bold').setTextColor(0).text('Festgestellte Mängel / Bemerkungen', RAND, y);
  y += 5;
  doc.setFont('helvetica', 'normal').setFontSize(9);
  const maengelText = pr.maengel || (b.maengel.length ? b.maengel.map((m) => `– ${m}`).join('\n') : 'Keine.');
  const zeilen = doc.splitTextToSize(maengelText, BREITE);
  platz(zeilen.length * 4.4);
  doc.text(zeilen, RAND, y);
  y += zeilen.length * 4.4 + 5;
  platz(30);
  doc.setFont('helvetica', 'bold').setFontSize(10).text('Ergebnis', RAND, y);
  y += 5;
  doc.setFont('helvetica', 'normal').setFontSize(9);
  const ergebnis = b.ok
    ? 'Bei der Prüfung wurden keine Mängel festgestellt. Die Anlage entspricht nach dem Ergebnis der Prüfung den anerkannten Regeln der Elektrotechnik.'
    : 'Bei der Prüfung wurden Mängel festgestellt. Sie sind umgehend zu beseitigen; danach ist die Anlage erneut zu prüfen.';
  const ez = doc.splitTextToSize(`${ergebnis}${pr.naechste ? ` Nächste Prüfung empfohlen bis ${formatDatum(pr.naechste)}.` : ''}`, BREITE);
  doc.text(ez, RAND, y);
  y += ez.length * 4.4 + 3;
  doc.setFontSize(7.5).setTextColor(...grau);
  const gz = doc.splitTextToSize('Grenzwerte der Bewertung: Riso ≥ 1 MΩ bei 500 V (SELV/PELV ≥ 0,5 MΩ bei 250 V); Zs ≤ 2/3 · U0/Ia (Ia = 5/10/20 · In für B/C/D); RCD: tA ≤ 300 ms bei IΔn (selektiv 130–500 ms), Auslösestrom 0,5–1,0 · IΔn, UB ≤ 50 V.', BREITE);
  doc.text(gz, RAND, y);
  y += gz.length * 3.6 + 8;
  platz(32);
  zeichneUnterschrift(doc, pr.unterschrift, RAND, y, { beschriftung: 'Prüfer (Elektrofachkraft)', grau });
  zeichneUnterschrift(doc, null, 210 - RAND - 70, y, { beschriftung: 'Ort, Datum, Unterschrift Auftraggeber', grau });
  fuss();
  seitenzahlen(doc, RAND, grau);
  return { blob: doc.output('blob'), dateiname: `Pruefprotokoll_${dateiTeil(pr.anlage || anzeigeTitel(projekt)).slice(0, 40)}_${pr.datum}.pdf` };
}

/** Protokoll der Prüfung ortsveränderlicher Geräte (DIN EN 50699 / 50678). */
export async function geraetepruefungPdf({ projekt, gp, betrieb, kunde }) {
  const { G_ARTEN, bewerteGeraetepruefung, naechsteFuerGeraet } = await import('./geraete.js');
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await mitEingebettetenSchriften(doc);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  const z = bewerteGeraetepruefung(gp);
  const mitFuss = new Set();
  const fuss = () => { const n = doc.getCurrentPageInfo().pageNumber; if (!mitFuss.has(n)) { mitFuss.add(n); fusszeile(doc, betrieb, RAND, grau); } };
  let y = baustellenKopf(doc, {
    titel: 'Prüfprotokoll ortsveränderliche Geräte', projekt, betrieb, kunde, RAND, BREITE, dunkel, grau,
    zusatz: [
      ['Prüfung', G_ARTEN[gp.art] || ''],
      ['Bereich', gp.bereich || '–'],
      ['Prüfdatum', formatDatum(gp.datum)],
      ['Prüfer', gp.pruefer || ''],
      ['Messgerät', [gp.messgeraet, gp.kalibriertBis ? `kalibriert bis ${formatDatum(gp.kalibriertBis)}` : ''].filter(Boolean).join(' · ') || '–'],
      ['Ergebnis', `${z.ok + z.mangel} Geräte geprüft: ${z.ok} bestanden, ${z.mangel} nicht bestanden${z.offen ? `, ${z.offen} nicht geprüft` : ''}${z.fehlt ? `, ${z.fehlt} nicht vorgefunden` : ''}`],
    ],
  });
  const kurz = { ok: 'i. O.', mangel: 'Mangel' };
  const rot = { textColor: [185, 28, 28], fontStyle: 'bold' };
  const ST = { ok: { content: 'bestanden' }, mangel: { content: 'nicht bestanden', styles: rot }, offen: { content: 'nicht geprüft' }, fehlt: { content: 'nicht vorgef.' } };
  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [['Nr.', 'Gerät', 'Standort', 'SK', 'Sicht', 'RPE Ω', 'Riso MΩ', 'IPE mA', 'IB mA', 'Funkt.', 'Ergebnis', 'Nächste']],
    body: z.geraete.map(({ g, b }) => [
      g.nr || '', [g.bezeichnung, [g.hersteller, g.typ].filter(Boolean).join(' '), g.seriennr ? `SN ${g.seriennr}` : '', g.plakette ? `Plakette ${g.plakette}` : '', g.bemerkung].filter(Boolean).join('\n'),
      g.standort || '', g.schutzklasse || '', kurz[g.sicht] || '', g.rpe || '', g.riso || '', g.ipe || '', g.ib || '', kurz[g.funktion] || '',
      { content: ST[b.status].content, styles: ST[b.status].styles || {} },
      b.status === 'ok' ? formatDatum(naechsteFuerGeraet(g, gp.datum)) : '',
    ]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 7, cellPadding: 1.1, overflow: 'linebreak', lineColor: [220, 222, 226], lineWidth: 0.1 },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold', fontSize: 6.5 },
    columnStyles: { 0: { cellWidth: 11 }, 1: { cellWidth: 38 }, 3: { cellWidth: 7 } },
    didDrawPage: fuss,
  });
  y = doc.lastAutoTable.finalY + 8;
  const platz = (h) => { if (y + h > 265) { doc.addPage(); fuss(); y = 25; } };
  const maengel = z.geraete.filter(({ b }) => b.status === 'mangel');
  if (maengel.length) {
    platz(14);
    doc.setFontSize(10).setFont('helvetica', 'bold').setTextColor(0).text('Nicht bestandene Geräte', RAND, y);
    y += 5;
    doc.setFont('helvetica', 'normal').setFontSize(9);
    const t = doc.splitTextToSize(`${maengel.map(({ g, b }) => `– ${g.nr ? `${g.nr} ` : ''}${g.bezeichnung}: ${b.meldungen.filter((m) => m.art === 'mangel').map((m) => m.text).join('; ') || 'Mangel festgestellt'}`).join('\n')}\nDiese Geräte dürfen bis zur Instandsetzung und erneuten Prüfung nicht benutzt werden.`, BREITE);
    platz(t.length * 4.4);
    doc.text(t, RAND, y);
    y += t.length * 4.4 + 5;
  }
  if (gp.bemerkung) {
    const t = doc.splitTextToSize(gp.bemerkung, BREITE);
    platz(8 + t.length * 4.4);
    doc.setFont('helvetica', 'bold').setFontSize(10).text('Bemerkungen', RAND, y);
    y += 5;
    doc.setFont('helvetica', 'normal').setFontSize(9).text(t, RAND, y);
    y += t.length * 4.4 + 5;
  }
  doc.setFontSize(7.5).setTextColor(...grau);
  const gz = doc.splitTextToSize('Grenzwerte der Bewertung: RPE ≤ 0,3 Ω bis 5 m Leitung (+0,1 Ω je weitere 7,5 m, höchstens 1 Ω); Riso ≥ 1 MΩ (SK I), ≥ 2 MΩ (SK II), ≥ 0,25 MΩ (SK III), SK I mit Heizung > 3,5 kW ≥ 0,3 MΩ; IPE ≤ 3,5 mA (Heizgeräte 1 mA/kW, höchstens 10 mA); IB ≤ 0,5 mA.', BREITE);
  platz(gz.length * 3.6 + 40);
  doc.text(gz, RAND, y);
  y += gz.length * 3.6 + 10;
  zeichneUnterschrift(doc, gp.unterschrift, RAND, y, { beschriftung: 'Prüfer (Elektrofachkraft)', grau });
  zeichneUnterschrift(doc, null, 210 - RAND - 70, y, { beschriftung: 'Ort, Datum, Unterschrift Auftraggeber', grau });
  fuss();
  seitenzahlen(doc, RAND, grau);
  return { blob: doc.output('blob'), dateiname: `Geraetepruefung_${dateiTeil(gp.bereich || anzeigeTitel(projekt)).slice(0, 40)}_${gp.datum}.pdf` };
}

/** Prüfplaketten für bestandene Geräte: A4 mit 3 × 8 Etiketten (70 × 37 mm). */
export async function pruefplakettenPdf({ gp, betrieb, start = 1 }) {
  const { bewerteGeraetepruefung, naechsteFuerGeraet } = await import('./geraete.js');
  const JsPDF = await jsPdf();
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  await mitEingebettetenSchriften(doc);
  const gruen = [22, 101, 52];
  const geraete = bewerteGeraetepruefung(gp).geraete.filter(({ b }) => b.status === 'ok').map(({ g }) => g);
  const norm = gp.art === 'instandsetzung' ? 'DIN EN 50678 (VDE 0701)' : 'DIN EN 50699 (VDE 0702)';
  const monat = (iso) => (iso ? `${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
  let feld = Math.max(0, start - 1);
  for (const g of geraete) {
    if (feld === 24) { doc.addPage(); feld = 0; }
    const x = (feld % 3) * 70;
    const y = 0.5 + Math.floor(feld / 3) * 37;
    doc.setDrawColor(225).setLineWidth(0.1).rect(x + 0.5, y + 0.5, 69, 36);
    doc.setFillColor(...gruen).rect(x + 3, y + 3, 64, 7.5, 'F');
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(255).text('ELEKTRISCH GEPRÜFT', x + 35, y + 8.2, { align: 'center' });
    doc.setTextColor(0).setFontSize(7).setFont('helvetica', 'normal').text(norm, x + 35, y + 14, { align: 'center' });
    doc.setFontSize(8.5).setFont('helvetica', 'bold').text(doc.splitTextToSize(`${g.nr ? `Nr. ${g.nr} · ` : ''}${g.bezeichnung || ''}`, 62)[0], x + 4, y + 19.5);
    doc.setFont('helvetica', 'normal').setFontSize(8).text(`Geprüft: ${formatDatum(gp.datum)}`, x + 4, y + 24.5);
    doc.setFont('helvetica', 'bold').text(`Nächste Prüfung: ${monat(naechsteFuerGeraet(g, gp.datum))}`, x + 4, y + 29);
    doc.setFont('helvetica', 'normal').setFontSize(6.5).setTextColor(90).text(doc.splitTextToSize([betrieb.firmenname, betrieb.telefon].filter(Boolean).join(' · '), 62)[0] || '', x + 4, y + 33.5);
    feld++;
  }
  return { blob: doc.output('blob'), dateiname: `Pruefplaketten_${dateiTeil(gp.bereich || 'Geraete').slice(0, 40)}_${gp.datum}.pdf` };
}

/**
 * Geräte-Etiketten vor der Prüfung (Runde 30): je Gerät Inventar-Nr. groß und
 * als QR-Code (nur die Nummer, damit Scanner am Prüfgerät sie lesen), dazu
 * Bezeichnung und Standort. Ausgemusterte Geräte und Geräte ohne Nummer fehlen.
 */
export async function geraeteEtikettenPdf({ gp, betrieb, kunde = null, start = 1 }) {
  const geraete = (gp.geraete || []).filter((g) => g.urteil !== 'fehlt' && String(g.nr || '').trim());
  if (!geraete.length) throw new Error('Keine Geräte mit Inventar-Nr. – bitte zuerst Nummern vergeben.');
  const JsPDF = await jsPdf();
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  await mitEingebettetenSchriften(doc);
  let feld = Math.max(0, Math.min(23, start - 1));
  for (const g of geraete) {
    if (feld === 24) { doc.addPage(); feld = 0; }
    const x = (feld % 3) * 70;
    const y = 0.5 + Math.floor(feld / 3) * 37;
    doc.setDrawColor(225).setLineWidth(0.1).rect(x + 0.5, y + 0.5, 69, 36);
    zeichneQr(doc, String(g.nr).trim(), { x: x + 2, y: y + 3, mm: 30, ruhe: 1 });
    doc.setTextColor(0).setFont('helvetica', 'bold').setFontSize(13).text(doc.splitTextToSize(String(g.nr).trim(), 34)[0], x + 34, y + 11);
    doc.setFont('helvetica', 'normal').setFontSize(8).text(doc.splitTextToSize(g.bezeichnung || '', 34).slice(0, 2), x + 34, y + 17);
    doc.setFontSize(7).setTextColor(90).text(doc.splitTextToSize([g.standort, kunde ? kundenName(kunde) : ''].filter(Boolean).join(' · '), 34).slice(0, 2), x + 34, y + 25);
    doc.setFontSize(6).text(doc.splitTextToSize(betrieb.firmenname || '', 34)[0] || '', x + 34, y + 33);
    feld++;
  }
  return { blob: doc.output('blob'), dateiname: `Geraete-Etiketten_${dateiTeil(gp.bereich || 'Geraete').slice(0, 40)}_${gp.datum}.pdf` };
}

/** Protokoll nach Vorlage (protokolle.js): Felder, Prüfpunkte, Tabellen, Ergebnis, zwei Unterschriften. */
export async function protokollPdf({ projekt, pr, betrieb, kunde, fotos = [], blanko = false }) {
  const { vorlageVon, bewerteProtokoll, ZUSTAND, naechsterProtokollTermin } = await import('./protokolle.js');
  const v = vorlageVon(pr);
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await mitEingebettetenSchriften(doc);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  const b = bewerteProtokoll(pr);
  const w = pr.werte || {};
  const mitFuss = new Set();
  const fuss = () => { const n = doc.getCurrentPageInfo().pageNumber; if (!mitFuss.has(n)) { mitFuss.add(n); fusszeile(doc, betrieb, RAND, grau); } };
  let y = baustellenKopf(doc, { titel: v.titel, projekt, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz: [['Datum', formatDatum(pr.datum)], ['Gewerk', v.gewerk], ...(naechsterProtokollTermin(pr) ? [['Nächster Termin', `${formatDatum(naechsterProtokollTermin(pr))}${v.wiederkehr ? ` (${v.wiederkehr.label})` : ''}`]] : [])] });
  const platz = (h) => { if (y + h > 265) { doc.addPage(); fuss(); y = 25; } };
  const basis = { theme: 'grid', margin: { left: RAND, right: RAND, bottom: 28 }, styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.4, overflow: 'linebreak', lineColor: [220, 222, 226], lineWidth: 0.1 }, headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' }, didDrawPage: fuss };
  const rot = { textColor: [185, 28, 28], fontStyle: 'bold' };
  const datum = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? formatDatum(s) : s);
  const fotoNr = new Map();
  for (const f of fotos) if (f.bezug) fotoNr.set(f.bezug, [...(fotoNr.get(f.bezug) || []), f.nr]);
  const mitFoto = (text, bezug) => (fotoNr.has(bezug) ? `${text}  [Foto ${fotoNr.get(bezug).join(', ')}]` : text);
  const anzeige = (f, wert) => {
    if (wert === undefined || wert === '') return '';
    if (f.typ === 'zustand') return ZUSTAND[wert] || wert;
    if (f.typ === 'datum') return datum(wert);
    return `${wert}${f.einheit && f.typ === 'zahl' ? ` ${f.einheit}` : ''}`;
  };
  for (const a of v.abschnitte) {
    if (a.typ === 'felder') {
      // Blanko: alle Felder mit Platz zum Ausfüllen (Vorschau, Papierformular)
      const body = blanko
        ? a.felder.map((f) => [f.l, { content: f.typ === 'auswahl' ? (f.optionen || []).filter(Boolean).join('  /  ') : f.einheit ? f.einheit : '', styles: { textColor: grau, halign: f.typ === 'auswahl' ? 'left' : 'right', minCellHeight: f.typ === 'lang' ? 16 : 7 } }])
        : a.felder.filter((f) => w[`${a.k}.${f.k}`] !== undefined && w[`${a.k}.${f.k}`] !== '').map((f) => [`${f.l}${f.einheit && f.typ !== 'zahl' ? ` (${f.einheit})` : ''}`, anzeige(f, w[`${a.k}.${f.k}`])]);
      if (!body.length) continue;
      platz(14);
      doc.autoTable({ ...basis, startY: y, head: [[{ content: a.titel, colSpan: 2 }]], body, columnStyles: { 0: { cellWidth: 70, textColor: grau } } });
    } else if (a.typ === 'check') {
      platz(14);
      doc.autoTable({ ...basis, startY: y, head: [[a.titel, 'Ergebnis']], body: a.punkte.map(([k, t]) => { const z = w[`${a.k}.${k}`]; return [mitFoto(t, `w:${a.k}.${k}`), { content: ZUSTAND[z] || (blanko ? '' : '–'), styles: z === 'mangel' ? rot : {} }]; }), columnStyles: { 1: { cellWidth: 24 } } });
    } else {
      const zeilen = (pr.tabellen?.[a.k] || []).filter((z) => a.spalten.some((c) => z[c.k]));
      if (blanko) for (let i = 0, n = zeilen.length < 3 ? 5 - zeilen.length : 2; i < n; i++) zeilen.push({ id: `leer${i}` });
      if (!zeilen.length) continue;
      const ber = a.berechnet || [];
      const body = zeilen.map((z) => [
        ...a.spalten.map((c, i) => (i === 0 && c.typ !== 'zustand' ? mitFoto(anzeige({ ...c, einheit: '' }, z[c.k]), `t:${a.k}:${z.id}`) : c.typ === 'zustand' ? { content: ZUSTAND[z[c.k]] || (blanko ? '' : '–'), styles: z[c.k] === 'mangel' ? rot : {} } : anzeige({ ...c, einheit: '' }, z[c.k]))),
        ...ber.map((c) => formatMenge(c.formel(z))),
      ]);
      if (ber.some((c) => c.summe)) body.push([{ content: 'Summe', colSpan: a.spalten.length, styles: { fontStyle: 'bold', halign: 'right' } }, ...ber.map((c) => ({ content: c.summe ? formatMenge(b.summen[`${a.k}.${c.k}`] || 0) : '', styles: { fontStyle: 'bold' } }))]);
      platz(14);
      doc.setFontSize(10).setFont('helvetica', 'bold').setTextColor(0).text(a.titel, RAND, y);
      y += 2;
      doc.autoTable({ ...basis, startY: y, head: [[...a.spalten.map((c) => `${c.l}${c.einheit ? ` (${c.einheit})` : ''}`), ...ber.map((c) => `${c.l} (${c.einheit})`)]], body, ...(blanko ? { bodyStyles: { minCellHeight: 7 } } : {}) });
    }
    y = doc.lastAutoTable.finalY + 6;
  }
  const zeilen = blanko ? [] : [
    ...b.werte.map((x) => `${x.l}: ${x.wert}`),
    ...(!b.bewertet && b.ok ? [] : [b.ok ? 'Es wurden keine Mängel festgestellt.' : 'Festgestellte Mängel:']),
    ...b.maengel.map((m) => `– ${m}`),
    ...b.hinweise.map((h) => `Hinweis: ${h}`),
    ...(pr.bemerkung ? ['', `Bemerkungen: ${pr.bemerkung}`] : []),
  ];
  if (zeilen.length) {
    platz(24);
    doc.setFontSize(10).setFont('helvetica', 'bold').setTextColor(0).text(b.bewertet ? 'Ergebnis' : 'Bemerkungen', RAND, y);
    y += 5;
    doc.setFont('helvetica', 'normal').setFontSize(9);
    const t = doc.splitTextToSize(zeilen.join('\n'), BREITE);
    platz(t.length * 4.4);
    doc.text(t, RAND, y);
    y += t.length * 4.4 + 10;
  } else y += 4;
  platz(32);
  const u = pr.unterschriften || {};
  zeichneUnterschrift(doc, u.firma, RAND, y, { beschriftung: v.unterschriften[0][1], grau });
  zeichneUnterschrift(doc, u.kunde, 210 - RAND - 70, y, { beschriftung: v.unterschriften[1][1], grau });
  fuss();
  if (fotos.length) {
    doc.addPage();
    fuss();
    y = 25;
    doc.setFontSize(12).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Fotodokumentation', RAND, y);
    y += 8;
    const spalte = (BREITE - 6) / 2;
    const bildH = 64;
    for (let i = 0; i < fotos.length; i += 2) {
      const paar = fotos.slice(i, i + 2);
      const texte = paar.map((f) => doc.setFontSize(8).splitTextToSize(`Foto ${f.nr}${f.bezugText ? ` – ${f.bezugText}` : ''}${f.text ? `: ${f.text}` : ''}`, spalte).slice(0, 4));
      const h = bildH + 3 + Math.max(...texte.map((t) => t.length)) * 3.6 + 6;
      platz(h);
      paar.forEach((f, j) => {
        const x = RAND + j * (spalte + 6);
        let gezeichnet = false;
        if (f.bild) {
          try {
            const eig = doc.getImageProperties(f.bild);
            const m = Math.min(spalte / eig.width, bildH / eig.height);
            const bw = eig.width * m;
            const bh = eig.height * m;
            doc.addImage(f.bild, bildFormat(f.bild), x + (spalte - bw) / 2, y + (bildH - bh) / 2, bw, bh);
            gezeichnet = true;
          } catch { /* Bild ungültig */ }
        }
        if (!gezeichnet) {
          doc.setDrawColor(200).setLineWidth(0.2).rect(x, y, spalte, bildH);
          doc.setFontSize(8).setFont('helvetica', 'normal').setTextColor(...grau).text('Foto nicht verfügbar', x + spalte / 2, y + bildH / 2, { align: 'center' });
        }
        doc.setFontSize(8).setFont('helvetica', 'normal').setTextColor(0).text(texte[j], x, y + bildH + 4);
      });
      y += h;
    }
  }
  seitenzahlen(doc, RAND, grau);
  return { blob: doc.output('blob'), dateiname: `${dateiTeil(v.titel).slice(0, 40)}_${dateiTeil(anzeigeTitel(projekt)).slice(0, 30)}_${pr.datum}.pdf` };
}

/**
 * GiroCode zeichnen (Kasten mit QR-Code und kurzer Erklärung). Liefert das
 * neue y. Der Code ist 28 mm groß; Banking-Apps lesen ihn ab etwa 2 cm.
 */
/** QR-Code als Vektor zeichnen (x, y = linke obere Ecke inkl. Ruhezone, mm = Kantenlänge). */
function zeichneQr(doc, text, { x, y, mm, ruhe = 2 }) {
  const { groesse, dunkel: istDunkel } = qrMatrix(text);
  const m = mm / (groesse + 2 * ruhe);
  doc.setFillColor(0, 0, 0);
  const x0 = x + ruhe * m;
  const y0 = y + ruhe * m;
  for (let r = 0; r < groesse; r++) {
    // Nebeneinanderliegende dunkle Module als ein Rechteck (kleineres PDF)
    let c = 0;
    while (c < groesse) {
      if (!istDunkel(r, c)) { c++; continue; }
      let ende = c;
      while (ende + 1 < groesse && istDunkel(r, ende + 1)) ende++;
      doc.rect(x0 + c * m, y0 + r * m, (ende - c + 1) * m + 0.01, m + 0.01, 'F');
      c = ende + 1;
    }
  }
}

function zeichneGirocode(doc, text, { x, y, betrag, dunkel, grau, mm = 28, breite = 170, en = false }) {
  doc.setDrawColor(220).setLineWidth(0.3).roundedRect(x, y, breite, mm + 4, 2, 2);
  zeichneQr(doc, text, { x: x + 2, y: y + 2, mm });
  const tx = x + mm + 7;
  const schmal = breite < 120;
  doc.setFont('helvetica', 'bold').setFontSize(schmal ? 9 : 10).setTextColor(...dunkel).text(en ? (schmal ? ['Pay easily', 'by QR code'] : 'Pay easily by QR code') : schmal ? ['Bequem bezahlen', 'per QR-Code'] : 'Bequem bezahlen per QR-Code', tx, y + 7);
  doc.setFont('helvetica', 'normal').setFontSize(schmal ? 7.5 : 8.5).setTextColor(...grau);
  const erkl = en
    ? `Scan with your banking app (SEPA QR / EPC) – payee, IBAN, amount (${euroEn(betrag)}) and reference are filled in automatically.`
    : schmal
    ? `Mit der Banking-App scannen – Empfänger, IBAN, Betrag (${formatEuro(betrag)}) und Verwendungszweck sind dann ausgefüllt.`
    : `Scannen Sie den Code mit Ihrer Banking-App (Funktion „Fotoüberweisung“ bzw. „QR-Code scannen“). Empfänger, IBAN, Betrag (${formatEuro(betrag)}) und Verwendungszweck werden automatisch übernommen.`;
  doc.text(doc.splitTextToSize(erkl, breite - mm - 10), tx, y + (schmal ? 16.5 : 13.5));
  doc.setTextColor(0);
  return y + mm + 10;
}

/**
 * Bauzeitenplan als Balkenplan (A4 quer). berechnet = berechne(plan) aus
 * bauzeitenplan.js, frei = Set der Feiertage. Lange Pläne werden in Wochen
 * gestaucht; viele Vorgänge gehen auf Folgeseiten weiter.
 */
export async function bauzeitenplanPdf({ projekt, betrieb, kunde, berechnet, frei = new Set(), heute = heuteIso() }) {
  const JsPDF = await jsPdf();
  const doc = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  doc.setFont('helvetica', 'normal');
  const B = 297; const H = 210; const RAND = 12;
  const dunkel = [22, 33, 62]; const grau = [107, 114, 128]; const linie = [220, 223, 228];
  const akzent = [15, 92, 87]; const fremd = [138, 148, 166]; const rot = [179, 54, 43];
  const NAME_B = 78;
  const achse = zeitachse(berechnet.start, berechnet.ende);
  const tage = achse.tage;
  const x0 = RAND + NAME_B;
  const tagB = (B - RAND - x0) / tage.length;
  const xVon = (iso) => x0 + tage.indexOf(iso) * tagB;
  const zeilen = [...berechnet.vorgaenge].sort((a, b) => a.von.localeCompare(b.von) || a.bis.localeCompare(b.bis) || a.name.localeCompare(b.name));
  const ZEILE_H = 7.2;
  const kunde1 = kundenAnschrift(kunde)[0] || '';

  const seitenkopf = () => {
    doc.setFontSize(15).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Bauzeitenplan', RAND, 15);
    doc.setFontSize(9).setFont('helvetica', 'normal').setTextColor(40);
    doc.text([
      `Bauvorhaben: ${projekt.ergebnis?.betreff || anzeigeTitel(projekt)}${projekt.ort ? `, ${projekt.ort}` : ''}`,
      [kunde1 ? `Auftraggeber: ${kunde1}` : '', `Zeitraum: ${formatDatum(berechnet.start)} – ${formatDatum(berechnet.ende)} (${berechnet.arbeitstage} Arbeitstage)`].filter(Boolean).join('   ·   '),
    ], RAND, 21);
    doc.setFontSize(8).setTextColor(...grau).text([betrieb.firmenname || '', `Stand: ${formatDatum(heute)}`].filter(Boolean), B - RAND, 15, { align: 'right' });
    // Zeitachse
    let y = 31;
    doc.setFillColor(243, 244, 246).rect(RAND, y, B - 2 * RAND, 10, 'F');
    tage.forEach((t, i) => {
      const x = x0 + i * tagB;
      if (i % 7 >= 5 || frei.has(t)) doc.setFillColor(232, 234, 238).rect(x, y + 5, tagB, 5, 'F');
      if (i % 7 === 0) {
        doc.setDrawColor(...linie).line(x, y, x, y + 10);
        doc.setFontSize(7).setTextColor(60).setFont('helvetica', 'bold').text(`KW ${kw(t)}`, x + 0.8, y + 3.6);
        if (tagB * 7 > 22) doc.setFont('helvetica', 'normal').setTextColor(...grau).text(formatDatum(t).slice(0, 6), x + 9.5, y + 3.6);
      }
      if (tagB >= 3.2) doc.setFontSize(tagB >= 4.5 ? 6.5 : 5.5).setFont('helvetica', 'normal').setTextColor(...grau).text(String(Number(t.slice(8))), x + tagB / 2, y + 8.7, { align: 'center' });
    });
    doc.setFontSize(8).setFont('helvetica', 'bold').setTextColor(60).text('Vorgang', RAND + 1.5, y + 6.5);
    return y + 10;
  };
  const fuss = () => {
    doc.setFontSize(7).setFont('helvetica', 'normal').setTextColor(...grau);
    const lx = RAND; const ly = H - 9;
    const punkt = (x, farbe, text, rahmen = false) => {
      doc.setFillColor(...farbe).roundedRect(x, ly - 2.4, 6, 3, 0.8, 0.8, 'F');
      if (rahmen) doc.setDrawColor(...rot).setLineWidth(0.5).roundedRect(x, ly - 2.4, 6, 3, 0.8, 0.8, 'S').setLineWidth(0.2);
      doc.text(text, x + 7.5, ly);
      return x + 9 + doc.getTextWidth(text) + 5;
    };
    let x = punkt(lx, akzent, betrieb.firmenname ? `${betrieb.firmenname} (eigene Leistung)` : 'eigene Leistung');
    x = punkt(x, fremd, 'andere Gewerke');
    x = punkt(x, [255, 255, 255], 'kritisch (verschiebt die Fertigstellung)', true);
    punkt(x, [232, 234, 238], 'Wochenende / Feiertag');
    doc.text('Geplante Termine, Änderungen durch Witterung, Lieferzeiten oder andere Gewerke vorbehalten.', B - RAND, ly, { align: 'right' });
  };

  let y = seitenkopf();
  const yStart = y;
  const rasterBis = (yEnde) => {
    // Wochenlinien und Feiertage über die ganze Höhe, heute rot
    tage.forEach((t, i) => {
      const x = x0 + i * tagB;
      if (i % 7 >= 5 || frei.has(t)) doc.setFillColor(246, 247, 249).rect(x, yStart, tagB, yEnde - yStart, 'F');
    });
    tage.forEach((t, i) => { if (i % 7 === 0) doc.setDrawColor(...linie).line(x0 + i * tagB, yStart, x0 + i * tagB, yEnde); });
  };
  const heuteLinie = (yEnde) => {
    if (!tage.includes(heute)) return;
    const x = xVon(heute) + tagB / 2;
    doc.setDrawColor(...rot).setLineWidth(0.4).line(x, yStart - 10, x, yEnde).setLineWidth(0.2);
  };
  const maxY = H - 16;
  let seiteZeilen = [];
  const zeichneSeite = (liste) => {
    const yEnde = yStart + liste.length * ZEILE_H;
    rasterBis(yEnde);
    liste.forEach((v, i) => {
      const yy = yStart + i * ZEILE_H;
      doc.setDrawColor(...linie).line(RAND, yy + ZEILE_H, B - RAND, yy + ZEILE_H);
      doc.setFontSize(8).setFont('helvetica', 'bold').setTextColor(v.erledigt ? 150 : 30);
      const name = doc.splitTextToSize(`${v.name}${v.erledigt ? ' (erledigt)' : ''}`, NAME_B - 3)[0];
      doc.text(name, RAND + 1.5, yy + 3.2);
      doc.setFontSize(6.5).setFont('helvetica', 'normal').setTextColor(...grau)
        .text(doc.splitTextToSize([v.gewerk, `${formatDatum(v.von).slice(0, 6)} – ${formatDatum(v.bis).slice(0, 6)}`, `${v.dauer} AT`].filter(Boolean).join(' · '), NAME_B - 3)[0], RAND + 1.5, yy + 6.2);
      const x = xVon(v.von); const w = xVon(v.bis) + tagB - x;
      doc.setFillColor(...(v.eigen ? akzent : fremd));
      if (v.erledigt) doc.setFillColor(...(v.eigen ? [159, 190, 187] : [200, 205, 214]));
      doc.roundedRect(x + 0.3, yy + 1.4, Math.max(1, w - 0.6), ZEILE_H - 2.8, 1, 1, 'F');
      if (v.kritisch && !v.erledigt) doc.setDrawColor(...rot).setLineWidth(0.5).roundedRect(x + 0.3, yy + 1.4, Math.max(1, w - 0.6), ZEILE_H - 2.8, 1, 1, 'S').setLineWidth(0.2);
      if (w > 18 && v.gewerk) doc.setFontSize(6.5).setTextColor(255).text(doc.splitTextToSize(v.gewerk, w - 2)[0], x + 1.5, yy + ZEILE_H / 2 + 1.1);
    });
    doc.setDrawColor(...linie).line(x0, yStart - 10, x0, yEnde);
    heuteLinie(yEnde);
    fuss();
  };
  for (const v of zeilen) {
    if (yStart + (seiteZeilen.length + 1) * ZEILE_H > maxY) {
      zeichneSeite(seiteZeilen);
      seiteZeilen = [];
      doc.addPage();
      seitenkopf();
    }
    seiteZeilen.push(v);
  }
  zeichneSeite(seiteZeilen);
  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) { doc.setPage(i); doc.setFontSize(7).setTextColor(...grau).text(`Seite ${i} von ${seiten}`, B - RAND, H - 4, { align: 'right' }); }
  return { blob: doc.output('blob'), dateiname: `Bauzeitenplan_${dateiTeil(anzeigeTitel(projekt)).slice(0, 40)}.pdf` };
}

/** Fahrtenbuch eines Fahrzeugs für ein Jahr (A4 quer), mit stornierten Fahrten und Änderungen. */
export async function fahrtenbuchPdf({ betrieb, fahrzeug, jahr, fahrten, summe, hinweise = [], projektName = () => '', heute = heuteIso() }) {
  const JsPDF = await jsPdf();
  const doc = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  doc.setFont('helvetica', 'normal');
  const B = 297; const H = 210; const RAND = 12;
  const dunkel = [22, 33, 62]; const grau = [107, 114, 128];
  const ART = { geschaeftlich: 'G', privat: 'P', arbeitsweg: 'W' };
  const km = (n) => (n === '' || n == null ? '' : Number(n).toLocaleString('de-DE'));
  const kopf = () => {
    doc.setFontSize(15).setFont('helvetica', 'bold').setTextColor(...dunkel).text(`Fahrtenbuch ${jahr}`, RAND, 15);
    doc.setFontSize(9).setFont('helvetica', 'normal').setTextColor(40);
    doc.text([`Fahrzeug: ${fahrzeug.name}${fahrzeug.modell ? ` (${fahrzeug.modell})` : ''}`, [betrieb.firmenname, [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(' · ')], RAND, 21);
    doc.setFontSize(8).setTextColor(...grau).text(`Stand: ${formatDatum(heute)}`, B - RAND, 15, { align: 'right' });
  };
  kopf();
  const gueltig = fahrten.filter((f) => !f.storniert);
  const zeilen = fahrten.map((f) => {
    const aenderung = (f.aenderungen || []).map((a) => `${zeitpunkt(a.am, { uhr: true })}${a.von ? ` ${a.von}` : ''}: ${Object.entries(a.vorher).map(([k, v]) => `${k === 'kmStart' ? 'km Beginn' : k === 'kmEnde' ? 'km Ende' : k} vorher ${k === 'projektId' ? (projektName(v) || v || '–') : (v === '' ? '–' : v)}`).join(', ')}${a.grund ? ` (${a.grund})` : ''}`).join('\n');
    const zeile = [
      formatDatum(f.datum), [f.abfahrt, f.ankunft].filter(Boolean).join('–'), km(f.kmStart), km(f.kmEnde), km(f.km), ART[f.art] || '',
      f.art === 'geschaeftlich' ? [f.start ? `von ${f.start}` : '', f.ziel, f.umweg ? `Umweg: ${f.umweg}` : ''].filter(Boolean).join('\n') : (f.art === 'privat' ? 'Privatfahrt' : 'Wohnung – Betrieb'),
      f.art === 'geschaeftlich' ? [f.zweck, f.projektId && projektName(f.projektId) && !String(f.zweck).includes(projektName(f.projektId)) ? `Projekt: ${projektName(f.projektId)}` : ''].filter(Boolean).join('\n') : '',
      f.partner || '', f.fahrerName || '',
      [f.storniert ? `STORNIERT ${zeitpunkt(f.stornoAm)}: ${f.stornoGrund}` : '', `erfasst ${zeitpunkt(f.erstelltAm)}${f.quelle === 'mitarbeiter' ? ' (Fahrer)' : ''}`, aenderung].filter(Boolean).join('\n'),
    ];
    return f.storniert ? zeile.map((c) => ({ content: c, styles: { textColor: [150, 150, 150], fontStyle: 'italic' } })) : zeile;
  });
  doc.autoTable({
    startY: 30,
    margin: { left: RAND, right: RAND, top: 28, bottom: 16 },
    head: [['Datum', 'Uhrzeit', 'km Beginn', 'km Ende', 'km', 'Art', 'Reiseziel / Route', 'Zweck', 'Geschäftspartner', 'Fahrer', 'Erfassung / Änderungen']],
    body: zeilen.length ? zeilen : [[{ content: 'Keine Fahrten in diesem Jahr.', colSpan: 11 }]],
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.3, valign: 'top', overflow: 'linebreak', lineColor: [229, 231, 235] },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 17 }, 1: { cellWidth: 17 }, 2: { cellWidth: 16, halign: 'right' }, 3: { cellWidth: 16, halign: 'right' }, 4: { cellWidth: 11, halign: 'right' }, 5: { cellWidth: 8, halign: 'center' }, 6: { cellWidth: 50 }, 7: { cellWidth: 44 }, 8: { cellWidth: 32 }, 9: { cellWidth: 22 }, 10: { cellWidth: 'auto' } },
    didDrawPage: (d) => { if (d.pageNumber > 1) kopf(); },
  });
  let y = doc.lastAutoTable.finalY + 8;
  if (y > H - 45) { doc.addPage(); kopf(); y = 32; }
  doc.setFontSize(10).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Zusammenfassung', RAND, y);
  doc.setFontSize(8.5).setFont('helvetica', 'normal').setTextColor(40);
  const proz = (n) => (summe.gesamt ? `${String(Math.round((n / summe.gesamt) * 1000) / 10).replace('.', ',')} %` : '');
  doc.text([
    `Gefahren: ${km(summe.gesamt)} km in ${gueltig.length} Fahrten${gueltig.length ? ` (km-Stand ${km(summe.kmVon)} bis ${km(summe.kmBis)})` : ''}`,
    `Geschäftlich (G): ${km(summe.geschaeftlich)} km · ${proz(summe.geschaeftlich)}`,
    `Privat (P): ${km(summe.privat)} km · ${proz(summe.privat)}`,
    `Wohnung – Betrieb (W): ${km(summe.arbeitsweg)} km · ${proz(summe.arbeitsweg)}`,
  ], RAND, y + 6);
  const schwer = hinweise.filter((h) => ['luecke', 'ueberschneidung', 'zukunft'].includes(h.art));
  doc.text([
    schwer.length ? `Prüfung: ${schwer.length} offene Punkte (Lücken oder Überschneidungen im km-Stand)` : 'Prüfung: km-Stände lückenlos fortlaufend',
    'Stornierte Fahrten sind grau dargestellt und zählen nicht mit.',
    'Spätere Änderungen sind mit Datum, Person und vorherigem Wert vermerkt.',
  ], B / 2, y + 6);
  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) {
    doc.setPage(i);
    doc.setFontSize(7).setTextColor(...grau).text(`${fahrzeug.name} · ${jahr} · Seite ${i} von ${seiten}`, B - RAND, H - 7, { align: 'right' });
  }
  return { blob: doc.output('blob'), dateiname: `Fahrtenbuch_${dateiTeil(fahrzeug.name)}_${jahr}.pdf` };
}

/** Kassenbuch eines Monats (A4 hoch): Anfangsbestand, Buchungen mit laufendem Bestand, Summen je Steuersatz. */
export async function kassenbuchPdf({ betrieb, titel, monat, heute = heuteIso() }) {
  const JsPDF = await jsPdf();
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'normal');
  const B = 210; const H = 297; const RAND = 14;
  const dunkel = [22, 33, 62]; const grau = [107, 114, 128];
  const kopf = () => {
    doc.setFontSize(15).setFont('helvetica', 'bold').setTextColor(...dunkel).text(`Kassenbuch ${titel}`, RAND, 16);
    doc.setFontSize(9).setFont('helvetica', 'normal').setTextColor(40)
      .text([betrieb.firmenname, [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(' · '), RAND, 22);
    doc.setFontSize(8).setTextColor(...grau).text(`Stand: ${formatDatum(heute)}`, B - RAND, 16, { align: 'right' });
  };
  kopf();
  const nrById = Object.fromEntries(monat.liste.map((e) => [e.id, e.nr]));
  const zeilen = [
    [{ content: 'Anfangsbestand', colSpan: 5, styles: { fontStyle: 'bold' } }, '', '', { content: formatEuro(monat.anfang), styles: { fontStyle: 'bold' } }],
    ...monat.liste.map((e) => {
      const z = [String(e.nr), formatDatum(e.datum), e.text + (e.stornoVon && nrById[e.stornoVon] === undefined ? '' : ''), e.belegNr || '',
        e.art === 'zaehlung' ? '' : (e.steuersatz || e.steuersatz === 0) && ['einnahme', 'ausgabe'].includes(e.art) ? `${e.steuersatz} %` : '',
        e.wirkung > 0 ? formatEuro(e.wirkung) : '', e.wirkung < 0 ? formatEuro(-e.wirkung) : '', formatEuro(e.saldo)];
      return e.art === 'zaehlung' ? z.map((c) => ({ content: c, styles: { fontStyle: 'italic', textColor: [80, 80, 80] } })) : z;
    }),
    [{ content: 'Endbestand', colSpan: 5, styles: { fontStyle: 'bold' } }, { content: formatEuro(monat.ein), styles: { fontStyle: 'bold' } }, { content: formatEuro(monat.aus), styles: { fontStyle: 'bold' } }, { content: formatEuro(monat.ende), styles: { fontStyle: 'bold' } }],
  ];
  doc.autoTable({
    startY: 30,
    margin: { left: RAND, right: RAND, top: 28, bottom: 16 },
    head: [['Nr.', 'Datum', 'Buchungstext', 'Beleg', 'USt', 'Einnahme', 'Ausgabe', 'Bestand']],
    body: zeilen,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.4, valign: 'top', overflow: 'linebreak', lineColor: [229, 231, 235] },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 10 }, 1: { cellWidth: 19 }, 2: { cellWidth: 'auto' }, 3: { cellWidth: 18 }, 4: { cellWidth: 11, halign: 'right' }, 5: { cellWidth: 22, halign: 'right' }, 6: { cellWidth: 22, halign: 'right' }, 7: { cellWidth: 24, halign: 'right' } },
    didDrawPage: (d) => { if (d.pageNumber > 1) kopf(); },
  });
  let y = doc.lastAutoTable.finalY + 8;
  const saetze = Object.values(monat.saetze).filter((x) => x.brutto);
  if (saetze.length) {
    if (y > H - 40) { doc.addPage(); kopf(); y = 32; }
    doc.setFontSize(10).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Summen je Steuersatz', RAND, y);
    doc.autoTable({
      startY: y + 2, margin: { left: RAND, right: RAND },
      head: [['', 'Steuersatz', 'Brutto', 'Netto', 'Umsatzsteuer / Vorsteuer']],
      body: saetze.map((x) => [x.art === 'einnahme' ? 'Einnahmen' : 'Ausgaben', `${x.steuersatz} %`, formatEuro(x.brutto), formatEuro(x.netto), formatEuro(x.steuer)]),
      theme: 'grid', styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.4 }, headStyles: { fillColor: dunkel, textColor: 255 },
      columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    });
    y = doc.lastAutoTable.finalY + 6;
  }
  if (y > H - 20) { doc.addPage(); kopf(); y = 32; }
  doc.setFontSize(7.5).setFont('helvetica', 'normal').setTextColor(...grau)
    .text(doc.splitTextToSize('Buchungen sind fortlaufend nummeriert und werden nach dem Erfassen nicht geändert oder gelöscht; Korrekturen erscheinen als Storno-Buchung mit Verweis auf die Original-Nummer. Ein Kassensturz (Zählung) schließt die Tage davor ab.', B - 2 * RAND), RAND, y);
  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) { doc.setPage(i); doc.setFontSize(7).setTextColor(...grau).text(`Kassenbuch ${titel} · Seite ${i} von ${seiten}`, B - RAND, H - 7, { align: 'right' }); }
  return { blob: doc.output('blob'), dateiname: `Kassenbuch_${dateiTeil(titel)}.pdf` };
}

/**
 * Projektmappe: Deckblatt mit Inhaltsverzeichnis, Leistungsübersicht (ohne
 * Preise), Fotoseiten und danach die fertigen Einzel-PDFs (Abnahme,
 * Prüfprotokolle, Pläne …) zu einem PDF zusammengefügt.
 * teile: [{ titel, blob }] in der gewünschten Reihenfolge.
 */
export async function projektmappePdf({ projekt, betrieb, kunde, deckblatt, leistungen = null, fotos = [], teile = [] }) {
  const [JsPDF, PDFLib] = await Promise.all([jsPdf(), pdfLib()]);
  // Seitenzahlen der angehängten PDFs vorab ermitteln (für das Inhaltsverzeichnis)
  const geladen = [];
  for (const t of teile) {
    try {
      const d = await PDFLib.PDFDocument.load(new Uint8Array(await t.blob.arrayBuffer()), { ignoreEncryption: true });
      geladen.push({ titel: t.titel, d });
    } catch { /* unlesbares Teil auslassen */ }
  }
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = 62;
  doc.setFontSize(22).setFont('helvetica', 'bold').setTextColor(...dunkel).text(deckblatt.titel, RAND, y);
  y += 11;
  doc.setFontSize(10).setFont('helvetica', 'normal');
  for (const [k, v] of deckblatt.zeilen) {
    const z = doc.splitTextToSize(String(v || ''), BREITE - 40);
    doc.setTextColor(...grau).text(k, RAND, y);
    doc.setTextColor(0).text(z, RAND + 40, y);
    y += 5.6 * z.length;
  }
  const inhaltY = y + 10;
  fusszeile(doc, betrieb, RAND, grau);
  const inhalt = [];
  // Leistungsübersicht
  if (leistungen?.zeilen?.length) {
    doc.addPage();
    fusszeile(doc, betrieb, RAND, grau);
    inhalt.push({ titel: 'Leistungsübersicht', seite: doc.getNumberOfPages() });
    doc.setFontSize(14).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Ausgeführte Leistungen', RAND, 25);
    doc.setFontSize(8.5).setFont('helvetica', 'normal').setTextColor(...grau).text(`Grundlage: ${leistungen.quelle}`, RAND, 31);
    doc.autoTable({
      startY: 35, margin: { left: RAND, right: RAND, bottom: 30 },
      head: [['Pos.', 'Leistung', 'Menge']],
      body: leistungen.zeilen.map((z, i) => [String(i + 1), z.beschreibung ? `${z.bezeichnung}\n${z.beschreibung}` : z.bezeichnung, z.menge ? `${formatMenge(z.menge)} ${z.einheit}`.trim() : '']),
      styles: { font: 'helvetica', fontSize: 8.8, cellPadding: 1.8, valign: 'top' },
      headStyles: { fillColor: dunkel, textColor: 255 },
      columnStyles: { 0: { cellWidth: 12 }, 2: { cellWidth: 28, halign: 'right' } },
      didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
    });
  }
  // Fotos: zwei je Seite
  const mitBild = fotos.filter((f) => bildFormat(f.bild));
  if (mitBild.length) {
    for (let i = 0; i < mitBild.length; i++) {
      if (i % 2 === 0) {
        doc.addPage();
        fusszeile(doc, betrieb, RAND, grau);
        if (i === 0) inhalt.push({ titel: `Fotodokumentation (${mitBild.length})`, seite: doc.getNumberOfPages() });
        doc.setFontSize(12).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Fotodokumentation', RAND, 22);
      }
      const f = mitBild[i];
      const oben = i % 2 === 0 ? 28 : 148;
      const m = await bildMasse(f.bild);
      const maxW = BREITE;
      const maxH = 108;
      let w = maxW;
      let h = m ? (m.h / m.w) * w : maxH;
      if (h > maxH) { h = maxH; w = m ? (m.w / m.h) * h : maxW; }
      try { doc.addImage(f.bild, bildFormat(f.bild), RAND + (maxW - w) / 2, oben, w, h); } catch { /* defektes Bild */ }
      doc.setFontSize(8.5).setFont('helvetica', 'normal').setTextColor(...grau)
        .text(doc.splitTextToSize(`${i + 1}. ${f.text || ''}`.trim(), BREITE).slice(0, 2), RAND, oben + h + 4);
    }
  }
  // angehängte Teile
  let seite = doc.getNumberOfPages() + 1;
  for (const g of geladen) {
    inhalt.push({ titel: g.titel, seite });
    seite += g.d.getPageCount();
  }
  // Inhaltsverzeichnis auf dem Deckblatt
  doc.setPage(1);
  let iy = inhaltY;
  if (inhalt.length) {
    doc.setFontSize(12).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Inhalt', RAND, iy);
    iy += 7;
    doc.setFontSize(9.5).setFont('helvetica', 'normal');
    for (const e of inhalt) {
      if (iy > 262) break;
      const t = doc.splitTextToSize(e.titel, BREITE - 20)[0];
      doc.setTextColor(0).text(t, RAND, iy);
      doc.setTextColor(...grau).text(`Seite ${e.seite}`, 210 - RAND, iy, { align: 'right' });
      doc.setDrawColor(230).line(RAND, iy + 1.6, 210 - RAND, iy + 1.6);
      iy += 6.2;
    }
  }
  const gesamt = seite - 1;
  const vorne = doc.getNumberOfPages();
  for (let i = 1; i <= vorne; i++) {
    doc.setPage(i);
    doc.setFontSize(8).setTextColor(...grau).text(`Seite ${i} von ${gesamt}`, 210 - RAND, 294, { align: 'right' });
  }
  const vornBlob = await fertig(doc, betrieb);
  const ziel = await PDFLib.PDFDocument.load(new Uint8Array(await vornBlob.arrayBuffer()), { ignoreEncryption: true });
  for (const g of geladen) {
    const kopien = await ziel.copyPages(g.d, g.d.getPageIndices());
    kopien.forEach((pg) => ziel.addPage(pg));
  }
  ziel.setTitle(`${deckblatt.titel} – ${anzeigeTitel(projekt)}`);
  ziel.setAuthor(betrieb.firmenname || '');
  const bytes = await ziel.save();
  return { blob: new Blob([bytes], { type: 'application/pdf' }), dateiname: `Projektmappe_${dateiTeil(anzeigeTitel(projekt)).slice(0, 50)}_${heuteIso()}.pdf` };
}

/** QR-Aushang zum Stempeln (A4): großer Code, Baustelle, kurze Anleitung. */
export async function stempelAushangPdf({ projekt, betrieb, url, adresse = '' }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...dunkel).text(betrieb.firmenname || '', 105, 24, { align: 'center' });
  doc.setFontSize(30).setTextColor(0).text('Zeiterfassung', 105, 44, { align: 'center' });
  doc.setFont('helvetica', 'normal').setFontSize(14).setTextColor(...grau).text('Beim Kommen und Gehen scannen', 105, 54, { align: 'center' });
  const mm = 120;
  zeichneQr(doc, url, { x: 105 - mm / 2, y: 64, mm, ruhe: 3 });
  let y = 64 + mm + 14;
  doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor(...dunkel);
  const titel = doc.splitTextToSize(anzeigeTitel(projekt), BREITE);
  doc.text(titel, 105, y, { align: 'center' });
  y += titel.length * 8;
  if (adresse) { doc.setFont('helvetica', 'normal').setFontSize(12).setTextColor(0).text(doc.splitTextToSize(adresse, BREITE), 105, y, { align: 'center' }); y += 10; }
  doc.setFontSize(10.5).setTextColor(...grau);
  const anleitung = [
    '1. Handy-Kamera oder in der App „QR an der Baustelle scannen“ auf den Code richten.',
    '2. Die Arbeitszeit startet auf dieser Baustelle (beim zweiten Scan: Arbeit beenden).',
    'Nur für Mitarbeiter, die dieser Baustelle zugeteilt sind.',
  ];
  doc.text(anleitung, 105, Math.max(y + 4, 250), { align: 'center', lineHeightFactor: 1.5 });
  doc.setFontSize(7.5).text('Hängt der Aushang nicht mehr an der Baustelle, im Projekt einen neuen Code erzeugen – der alte gilt dann nicht mehr.', 105, 287, { align: 'center' });
  return { blob: doc.output('blob'), dateiname: `QR-Stempeln_${dateiTeil(anzeigeTitel(projekt)).slice(0, 40)}.pdf` };
}

/** Verteiler-Beschriftung (Seite 1, zum Ausschneiden) und Stromkreisliste (Seite 2). */
export async function verteilerPdf({ projekt, pr, betrieb, kunde }) {
  const { verteilerGruppen, verteilerZeilen } = await import('./verteiler.js');
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await mitEingebettetenSchriften(doc);
  const gruppen = verteilerGruppen(pr.stromkreise || []);
  const zeilen = verteilerZeilen(pr.stromkreise || []);
  // Seite 1: Legende für die Verteilertür
  doc.setDrawColor(150).setLineDashPattern([2, 1.5], 0);
  const hoehe = Math.min(260, 24 + zeilen.length * 7.2);
  doc.rect(RAND, 18, BREITE, hoehe);
  doc.setLineDashPattern([], 0);
  doc.setFontSize(7).setTextColor(...grau).text('Entlang der gestrichelten Linie ausschneiden', RAND, 15);
  doc.setFontSize(14).setFont('helvetica', 'bold').setTextColor(0).text(`Verteiler ${pr.anlage || ''}`.trim(), RAND + 4, 27);
  doc.setFontSize(8).setFont('helvetica', 'normal').setTextColor(...grau).text([betrieb.firmenname, betrieb.telefon, `Stand ${formatDatum(pr.datum || new Date().toISOString().slice(0, 10))}`].filter(Boolean).join(' · '), RAND + BREITE - 4, 27, { align: 'right' });
  doc.autoTable({
    startY: 31,
    margin: { left: RAND + 3, right: RAND + 3 },
    head: [['Nr.', 'Stromkreis', 'Schutz', 'FI']],
    body: zeilen.map((z) => [z.nr, z.bezeichnung, z.schutz, z.fi]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 11, cellPadding: 1.6, lineColor: [180, 180, 180], lineWidth: 0.2, textColor: 0 },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 16, fontStyle: 'bold' }, 2: { cellWidth: 24 }, 3: { cellWidth: 18 } },
  });
  // Seite 2: Stromkreisliste
  doc.addPage();
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = baustellenKopf(doc, { titel: 'Stromkreisliste', projekt, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz: [['Anlage', pr.anlage || ''], ['Stand', formatDatum(pr.datum)]] });
  const body = [];
  for (const g of gruppen) {
    body.push([{ content: g.titel, colSpan: 4, styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } }]);
    for (const z of g.kreise) body.push([z.nr, z.bezeichnung, z.schutz, z.leitung]);
  }
  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [['Nr.', 'Stromkreis', 'Schutz', 'Leitung']],
    body,
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9.5, cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 } },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 16 }, 2: { cellWidth: 26 }, 3: { cellWidth: 42 } },
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });
  return { blob: await fertig(doc, betrieb), dateiname: `Verteiler_${dateiTeil(pr.anlage || anzeigeTitel(projekt)).slice(0, 40)}_${pr.datum || ''}.pdf` };
}

/** Leitungsbedarf nach Aufmaß: Summen je Leitung, Zuleitungen, Räume, Stromkreise. */
export async function leitungsbedarfPdf({ projekt, r, betrieb, kunde, preise = {} }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await mitEingebettetenSchriften(doc);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  const p = projekt || { ergebnis: { betreff: 'Leitungsbedarf' } };
  const e = r.eingabe;
  let y = baustellenKopf(doc, { titel: 'Leitungsbedarf', projekt: p, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz: [['Stand', formatDatum(new Date().toISOString().slice(0, 10))], ['Verschnitt', `${String(e.verschnitt).replace('.', ',')} %`]] });
  const tab = (opts) => {
    doc.autoTable({
      margin: { left: RAND, right: RAND, bottom: 28 }, theme: 'plain',
      styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 1.5, bottom: 1.5, left: 1.5, right: 1.5 } },
      headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
      didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
      // Kopf und Fuß wie die Spalten ausrichten
      didParseCell: (d) => { if (d.section !== 'body') { const h = opts.columnStyles?.[d.column.index]?.halign; if (h) d.cell.styles.halign = h; } },
      ...opts,
    });
    return doc.lastAutoTable.finalY + 7;
  };
  const mitPreis = r.summen.some((s) => Number(preise[s.key]) > 0);
  y = tab({
    startY: y,
    head: [['Leitung', 'gerechnet', 'inkl. Verschnitt', ...(mitPreis ? ['€/m', 'Betrag'] : [])]],
    body: r.summen.map((s) => [s.key, `${formatMenge(s.meter)} m`, `${s.mitVerschnitt} m`, ...(mitPreis ? [Number(preise[s.key]) > 0 ? formatEuro(Number(preise[s.key])) : '', Number(preise[s.key]) > 0 ? formatEuro(Math.round(s.mitVerschnitt * preise[s.key] * 100) / 100) : ''] : [])]),
    foot: [['Gesamt', '', `${r.gesamtMeter} m`, ...(mitPreis ? ['', formatEuro(Math.round(r.summen.reduce((n, s) => n + s.mitVerschnitt * (Number(preise[s.key]) || 0), 0) * 100) / 100)] : [])]],
    footStyles: { fontStyle: 'bold', fillColor: [243, 244, 246], textColor: 0 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
  });
  if (r.strecken.length) {
    y = tab({
      startY: y,
      head: [['Zuleitung', 'Leitung', 'Länge', 'Absicherung', 'Spannungsfall']],
      body: r.strecken.map((s) => [s.name, s.key, `${formatMenge(s.meter)} m`, `${s.absicherung} A`, `${String(s.prozent).replace('.', ',')} % (max. ${String(s.grenze).replace('.', ',')} %)`]),
      columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    });
  }
  if (r.raeume.length) {
    y = tab({
      startY: y,
      head: [['Raum', 'Verteiler', 'Weg', 'Kreise', 'Leitungen']],
      body: r.raeume.map((x) => [x.name, x.verteiler, `${formatMenge(x.weg)} m`, String(x.stromkreise), Object.entries(x.leitungen).map(([k, m]) => `${k}: ${formatMenge(m)} m`).join('\n')]),
      columnStyles: { 0: { cellWidth: 32 }, 1: { cellWidth: 28 }, 2: { cellWidth: 16, halign: 'right' }, 3: { cellWidth: 14, halign: 'right' } },
    });
  }
  const kreise = Object.entries(r.stromkreise).map(([n, k]) => `${n}: ${k}`).join(' · ');
  const zeilen = [
    kreise ? `Stromkreise: ${kreise} (gesamt ${r.stromkreiseGesamt})` : '',
    `Dosen: ${r.dosen.geraete} Geräte-/Schalterdosen, ${r.dosen.abzweig} Abzweigdosen`,
    ...r.hinweise,
    'Annahmen: Installationszone 30 cm unter der Decke, Steckdosen auf 30 cm, Schalter auf 105 cm, Reserve im Verteiler je Leitungsende. Richtwerte zur Kalkulation – Strombelastbarkeit, Häufung und Verlegeart nach DIN VDE 0298-4 sowie die Vorgaben des Netzbetreibers sind gesondert zu prüfen.',
  ].filter(Boolean);
  if (y > 250) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 20; }
  doc.setFontSize(8.5).setTextColor(...grau);
  for (const z of zeilen) {
    const t = doc.splitTextToSize(z, BREITE);
    if (y + t.length * 4 > 268) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 20; }
    doc.text(t, RAND, y);
    y += t.length * 4 + 1.5;
  }
  return { blob: await fertig(doc, betrieb), dateiname: `Leitungsbedarf_${dateiTeil(anzeigeTitel(p)).slice(0, 40)}.pdf` };
}

/** Formen aus verteilerplaner.js (rect/line/text in Pixeln) ins PDF zeichnen. */
function zeichneFormen(doc, { w, h, formen }, x0, y0, maxB, maxH) {
  const s = Math.min(maxB / w, maxH / h);
  const pt = s * 72 / 25.4;
  for (const f of formen) {
    if (f.t === 'rect') {
      const fill = f.fill && f.fill !== 'none';
      const stroke = f.stroke !== 'none';
      if (fill) doc.setFillColor(f.fill);
      if (stroke) doc.setDrawColor(f.stroke || '#000000');
      doc.setLineWidth(0.8 * s).setLineDashPattern(f.dash ? [3 * s, 2 * s] : [], 0);
      const art = fill && stroke ? 'FD' : fill ? 'F' : 'S';
      if (f.r) doc.roundedRect(x0 + f.x * s, y0 + f.y * s, f.w * s, f.h * s, f.r * s, f.r * s, art);
      else doc.rect(x0 + f.x * s, y0 + f.y * s, f.w * s, f.h * s, art);
      doc.setLineDashPattern([], 0);
    } else if (f.t === 'line') {
      doc.setDrawColor('#111827').setLineWidth((f.w || 1) * s).line(x0 + f.x1 * s, y0 + f.y1 * s, x0 + f.x2 * s, y0 + f.y2 * s);
    } else {
      doc.setFont('helvetica', f.bold ? 'bold' : 'normal').setFontSize(f.s * pt).setTextColor(f.color || '#111827');
      const x = x0 + f.x * s;
      const y = y0 + f.y * s;
      if (f.rot) {
        // SVG rotate(-90) mit text-anchor end: Text endet am Punkt und läuft nach oben
        const len = doc.getTextWidth(f.text);
        const start = f.anchor === 'end' ? len : f.anchor === 'middle' ? len / 2 : 0;
        doc.text(f.text, x, y + start, { angle: 90 });
      } else {
        doc.text(f.text, x, y, { align: f.anchor === 'middle' ? 'center' : f.anchor === 'end' ? 'right' : 'left' });
      }
    }
  }
  doc.setTextColor(0).setDrawColor(0);
  return h * s;
}

/** Verteiler- und Zählerschrankplanung: Ansichten, Schaltpläne, Legenden, Stückliste. */
export async function verteilerplanPdf({ projekt, plan, betrieb, kunde, preise = {} }) {
  const vp = await import('./verteilerplaner.js');
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await mitEingebettetenSchriften(doc);
  const p = projekt || { ergebnis: { betreff: 'Verteilerplanung' } };
  const o = plan.optionen;
  const titelZeile = (titel, quer = false) => {
    if (titel) doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...dunkel).text(titel, RAND, 16);
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...grau).text([betrieb.firmenname, p.ergebnis?.betreff || anzeigeTitel(p), formatDatum(new Date().toISOString().slice(0, 10))].filter(Boolean).join(' · '), quer ? 277 : RAND + BREITE, 16, { align: 'right' });
    doc.setTextColor(0);
  };
  // Seite 1: Übersicht und Zählerschrank
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = baustellenKopf(doc, { titel: 'Verteiler- und Zählerschrankplanung', projekt: p, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz: [['Zählerschrank', plan.zaehlerschrank.text]] });
  const zs = plan.orte.find((x) => x.art === 'zs');
  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [['Standort', 'Zuleitung', 'Reihen', 'Stromkreise', 'TE belegt']],
    body: plan.orte.map((x) => [x.art === 'zs' ? 'Zählerschrank (Verteilerfeld)' : x.name, x.zuleitung, `${x.reihen.length} × ${o.teReihe} TE`, String(x.kreise.length), `${x.teBelegt} von ${x.teGesamt}`]),
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.6 },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
  });
  y = doc.lastAutoTable.finalY + 6;
  doc.setFontSize(8.5).setTextColor(...grau).text(doc.splitTextToSize(`Außenleiter einphasige Kreise: ${plan.orte.map((x) => `${x.name} L1 ${x.aussenleiter[0]} / L2 ${x.aussenleiter[1]} / L3 ${x.aussenleiter[2]}`).join(' · ')}. Folgeseiten: Ansichten, Übersichtsschaltpläne, Legende und Stückliste.`, BREITE), RAND, y);
  fusszeile(doc, betrieb, RAND, grau);
  doc.addPage('a4', 'landscape');
  titelZeile('Ansicht Zählerschrank', true);
  zeichneFormen(doc, vp.zaehlerschrankAnsicht(plan.zaehlerschrank, zs, o), RAND, 22, 257, 180);
  for (const ort of plan.orte.filter((x) => x.art === 'uv')) {
    doc.addPage('a4', 'portrait');
    titelZeile(`Ansicht ${ort.name}`);
    zeichneFormen(doc, vp.verteilerAnsicht(ort, o), RAND, 24, BREITE, 240);
    fusszeile(doc, betrieb, RAND, grau);
  }
  // Schaltpläne quer
  for (const ort of plan.orte.filter((x) => x.kreise.length)) {
    doc.addPage('a4', 'landscape');
    titelZeile('', true);
    zeichneFormen(doc, vp.schaltplan(ort, o), RAND, 22, 257, 178);
  }
  // Legenden
  doc.addPage('a4', 'portrait');
  titelZeile('Legende und Stromkreisliste');
  y = 26;
  for (const ort of plan.orte.filter((x) => x.kreise.length)) {
    doc.autoTable({
      startY: y,
      margin: { left: RAND, right: RAND, bottom: 28 },
      head: [[{ content: `${ort.name} · ${ort.reihen.length} Reihen à ${o.teReihe} TE · Zuleitung ${ort.zuleitung}`, colSpan: 6, styles: { fillColor: [243, 244, 246], textColor: 0 } }], ['Kennz.', 'Stromkreis', 'Schutz', 'FI', 'Phase', 'Leitung']],
      body: ort.kreise.map((k) => [k.kennz, k.bezeichnung, k.schutz, k.fi || '–', k.phase, k.leitung]),
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.5, lineColor: [200, 200, 200], lineWidth: 0.2, textColor: 0 },
      headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 16, fontStyle: 'bold' }, 2: { cellWidth: 16 }, 3: { cellWidth: 16 }, 4: { cellWidth: 16 }, 5: { cellWidth: 32 } },
      didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
    });
    y = doc.lastAutoTable.finalY + 8;
  }
  // Stückliste
  const mitPreis = plan.material.some((m) => preise[m.bezeichnung] > 0);
  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [['Menge', 'Stückliste', ...(mitPreis ? ['Einzelpreis', 'Betrag'] : [])]],
    body: plan.material.map((m) => [`${m.menge} ${m.einheit}`, m.bezeichnung, ...(mitPreis ? [preise[m.bezeichnung] > 0 ? formatEuro(preise[m.bezeichnung]) : '', preise[m.bezeichnung] > 0 ? formatEuro(Math.round(m.menge * preise[m.bezeichnung] * 100) / 100) : ''] : [])]),
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.5 },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 20 }, 2: { halign: 'right', cellWidth: 26 }, 3: { halign: 'right', cellWidth: 26 } },
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });
  y = doc.lastAutoTable.finalY + 6;
  doc.setFontSize(8).setTextColor(...grau);
  for (const t of [...plan.hinweise, 'Planungshilfe: Zählerschrank vereinfacht nach VDE-AR-N 4100. Selektivität, Kurzschlussfestigkeit, Strombelastbarkeit, Herstellervorgaben und die TAB des Netzbetreibers sind gesondert zu prüfen.']) {
    const z = doc.splitTextToSize(t, BREITE);
    if (y + z.length * 3.8 > 268) { doc.addPage('a4', 'portrait'); fusszeile(doc, betrieb, RAND, grau); y = 20; }
    doc.text(z, RAND, y);
    y += z.length * 3.8 + 1.5;
  }
  return { blob: await fertig(doc, betrieb), dateiname: `Verteilerplanung_${dateiTeil(anzeigeTitel(p)).slice(0, 40)}.pdf` };
}

/** Leistungsbilanz Hausanschluss als PDF (für Beratung und Netzbetreiber-Anfrage). */
export async function leistungsbilanzPdf({ projekt, ergebnis: r, betrieb, kunde }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await mitEingebettetenSchriften(doc);
  const p = projekt || { ergebnis: { betreff: 'Leistungsbilanz' } };
  const de = (n) => String(n).replace('.', ',');
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = baustellenKopf(doc, { titel: 'Leistungsbilanz Hausanschluss', projekt: p, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz: [['Hausanschluss', `${r.eingabe.hak} A je Außenleiter`]] });
  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [['Verbraucher', 'installiert', 'Gleichzeitigkeit', 'gleichzeitig']],
    body: [...r.zeilen.map((z) => [z.name, z.installiert !== null ? `${de(z.installiert)} kW` : z.hinweis || '', z.g !== null ? de(z.g) : '', `${de(z.kw)} kW`]),
      [{ content: 'Summe', styles: { fontStyle: 'bold' } }, '', '', { content: `${de(r.summe)} kW`, styles: { fontStyle: 'bold' } }]],
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.6 },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    didParseCell: (d) => { if (d.section === 'head' && d.column.index > 0) d.cell.styles.halign = 'right'; },
  });
  y = doc.lastAutoTable.finalY + 8;
  const zeile = (a, b, fett = false) => { doc.setFont('helvetica', fett ? 'bold' : 'normal').setFontSize(10).setTextColor(0).text(a, RAND, y).text(b, RAND + BREITE, y, { align: 'right' }); y += 6; };
  zeile('Strom je Außenleiter (400 V, cos φ 0,95)', `${de(r.strom)} A`, true);
  zeile('Hausanschlusssicherung', `${r.eingabe.hak} A`);
  zeile('Auslastung', `${r.auslastung} %${r.auslastung > 100 ? ` – erforderlich mindestens ${r.empfehlung ? `${r.empfehlung} A` : 'Sonderanschluss'}` : ''}`, r.auslastung > 100);
  if (r.pvEinspeisung) zeile(`Einspeisung PV (${de(r.pvEinspeisung)} kVA)`, `${de(r.iPv)} A`);
  y += 4;
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(0);
  for (const h of r.hinweise) {
    const t = doc.splitTextToSize(`• ${h}`, BREITE);
    if (y + t.length * 4.5 > 265) { doc.addPage(); y = 20; }
    doc.text(t, RAND, y); y += t.length * 4.5 + 1.5;
  }
  y += 4;
  doc.setFontSize(8).setTextColor(...grau).text(doc.splitTextToSize('Richtwerte für Wohnungen in Anlehnung an DIN 18015-1, große Verbraucher mit eigenem Gleichzeitigkeitsfaktor. Die verbindliche Bemessung des Hausanschlusses legt der Netzbetreiber nach seinen TAB fest. Planungshilfe, keine Rechtsberatung.', BREITE), RAND, Math.min(y, 262));
  fusszeile(doc, betrieb, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Leistungsbilanz_${dateiTeil(anzeigeTitel(p)).slice(0, 40)}.pdf` };
}

/** Raumbuch je Raum mit Höhen, Stromkreisen, Leitungen und Abhakfeld. */
export async function raumbuchPdf({ projekt: p, rb, betrieb, kunde }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await mitEingebettetenSchriften(doc);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = baustellenKopf(doc, { titel: 'Raumbuch', projekt: p, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz: [['Stand', `${rb.erledigt} von ${rb.gesamt} Punkten erledigt`]] });
  for (const r of rb.raeume) {
    doc.autoTable({
      startY: y,
      margin: { left: RAND, right: RAND, bottom: 28 },
      head: [[{ content: `${r.name}${r.geschoss ? ` · ${r.geschoss}` : ''} · ${r.verteiler}`, colSpan: 6, styles: { halign: 'left' } }], ['', 'Anz.', 'Was', 'Höhe', 'Stromkreis', 'Leitung']],
      body: r.punkte.map((pt) => ['', String(pt.anzahl), pt.hinweis ? `${pt.text}\n${pt.hinweis}` : pt.text, pt.hoehe, pt.stromkreis, pt.leitung]),
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 1.5, lineColor: [210, 210, 210], lineWidth: 0.1, valign: 'top' },
      headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 7, halign: 'center' }, 1: { cellWidth: 10, halign: 'right' }, 2: { cellWidth: 52 }, 3: { cellWidth: 34 }, 5: { cellWidth: 26 } },
      didParseCell: (d) => { if (d.section === 'head' && d.row.index === 1 && d.column.index === 1) d.cell.styles.halign = 'right'; },
      didDrawCell: (d) => {
        if (d.section !== 'body' || d.column.index !== 0) return;
        const x = d.cell.x + 1.8;
        const yy = d.cell.y + 1.6;
        doc.setDrawColor(90).setLineWidth(0.25).rect(x, yy, 3.4, 3.4);
        if (r.punkte[d.row.index]?.erledigt) doc.setLineWidth(0.5).line(x + 0.6, yy + 1.8, x + 1.4, yy + 2.7).line(x + 1.4, yy + 2.7, x + 2.9, yy + 0.7);
      },
      didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
    });
    y = doc.lastAutoTable.finalY + 5;
  }
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...grau).text(doc.splitTextToSize('Höhen bis Dosenmitte über Fertigfußboden, übliche Werte nach den Installationszonen der DIN 18015-3; Abweichungen nach Absprache. Stromkreise aus dem Verteilerplan.', BREITE), RAND, Math.min(y + 2, 265));
  if (!rb.raeume.length) fusszeile(doc, betrieb, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Raumbuch_${dateiTeil(anzeigeTitel(p)).slice(0, 40)}.pdf` };
}

/** Gemeinsamer Aufbau für Planungs-PDFs: Kopf, Tabellen-Abschnitte, Hinweise, Fußtext. */
async function planungsPdf({ titel, projekt: p, betrieb, kunde, zusatz = [], abschnitte = [], hinweise = [], fussText = '', unterschrift = false, dateiname }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await mitEingebettetenSchriften(doc);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = baustellenKopf(doc, { titel, projekt: p, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz });
  for (const a of abschnitte) {
    if (a.text) {
      const t = doc.splitTextToSize(a.text, BREITE);
      if (y + t.length * 4.4 > 262) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(0).text(t, RAND, y);
      y += t.length * 4.4 + 3;
      continue;
    }
    doc.autoTable({
      startY: y,
      margin: { left: RAND, right: RAND, bottom: 28 },
      head: a.head, body: a.body,
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: a.klein ? 8 : 8.8, cellPadding: 1.6, lineColor: [215, 215, 215], lineWidth: 0.1, valign: 'top' },
      headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
      columnStyles: a.spalten || {},
      didParseCell: (d) => { if (d.section === 'head' && a.spalten?.[d.column.index]?.halign) d.cell.styles.halign = a.spalten[d.column.index].halign; if (d.section === 'body' && a.fett?.(d.row.index)) d.cell.styles.fontStyle = 'bold'; },
      didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
    });
    y = doc.lastAutoTable.finalY + 6;
  }
  if (hinweise.length) {
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(0);
    for (const h of hinweise) {
      const t = doc.splitTextToSize(`• ${h}`, BREITE);
      if (y + t.length * 4.4 > 262) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 20; }
      doc.text(t, RAND, y); y += t.length * 4.4 + 1.5;
    }
    y += 3;
  }
  if (unterschrift) {
    if (y > 235) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 30; }
    y += 18;
    doc.setDrawColor(120).setLineWidth(0.2).line(RAND, y, RAND + 75, y).line(RAND + BREITE - 75, y, RAND + BREITE, y);
    doc.setFontSize(8).setTextColor(...grau).text('Datum, Unterschrift Auftraggeber', RAND, y + 4).text('Datum, Unterschrift Fachbetrieb', RAND + BREITE - 75, y + 4);
    y += 12;
  }
  if (fussText) doc.setFontSize(8).setTextColor(...grau).text(doc.splitTextToSize(fussText, BREITE), RAND, Math.min(y + 2, 262));
  if (doc.getNumberOfPages() === 1 && !abschnitte.some((a) => !a.text)) fusszeile(doc, betrieb, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `${dateiname}_${dateiTeil(anzeigeTitel(p)).slice(0, 40)}.pdf` };
}

export async function ausstattungPdf({ projekt, a, betrieb, kunde }) {
  const N = { steckdosen: 'Steckdosen', licht: 'Lichtauslässe', daten: 'Datendosen', geraete: 'Gerätedosen', herd: 'Herd' };
  return planungsPdf({
    titel: 'Elektrische Ausstattung', projekt, betrieb, kunde, zusatz: [['Ausstattungswert', `${a.wert} – ${a.name}`]], dateiname: 'Ausstattung',
    abschnitte: [
      { text: 'Die Ausstattung richtet sich nach drei Stufen: 1 Mindestausstattung, 2 Standardausstattung, 3 Komfortausstattung (Richtwerte in Anlehnung an RAL-RG 678 und DIN 18015-2). Die Tabelle zeigt je Raum die geplante Anzahl und den Richtwert der gewählten Stufe.' },
      { head: [['Raum', 'Fläche', 'Ausstattung geplant / Richtwert', 'Stand']], body: a.raeume.map((r) => [`${r.name}\n${r.artName}`, r.flaeche ? `${String(r.flaeche).replace('.', ',')} m²` : '', Object.keys(r.soll).map((f) => `${N[f]}: ${r.ist[f]} / ${r.soll[f]}`).join('\n'), r.ok ? 'erfüllt' : `fehlt: ${Object.entries(r.fehlt).map(([f, n]) => `${n} ${N[f]}`).join(', ')}`]), spalten: { 1: { cellWidth: 18, halign: 'right' }, 3: { cellWidth: 48 } } },
    ],
    fussText: 'Richtwerte zur Orientierung; vereinbart ist die Ausstattung laut Angebot.',
  });
}

export async function rauchmelderPdf({ projekt, r, mitEmpfohlen = true, datum = '', betrieb, kunde }) {
  const raeume = r.raeume.filter((x) => mitEmpfohlen || x.status === 'pflicht');
  const n = raeume.reduce((s, x) => s + x.anzahl, 0);
  return planungsPdf({
    titel: 'Rauchwarnmelder – Übergabe', projekt, betrieb, kunde, dateiname: 'Rauchwarnmelder',
    zusatz: [['Anzahl', `${n} Rauchwarnmelder (DIN EN 14604)`], ...(datum ? [['Montiert am', formatDatum(datum)]] : [])],
    abschnitte: [
      { head: [['Raum', 'Grund', 'Anzahl', 'Montiert', 'Funktion geprüft']], body: raeume.map((x) => [x.name, x.grund, String(x.anzahl), '', '']), spalten: { 2: { cellWidth: 16, halign: 'right' }, 3: { cellWidth: 26 }, 4: { cellWidth: 30 } } },
    ],
    hinweise: [
      'Montage an der Decke, möglichst in Raummitte, mindestens 50 cm Abstand zu Wänden, Balken und Leuchten (DIN 14676).',
      'Wartung mindestens einmal jährlich: Sichtprüfung, Raucheintrittsöffnungen, Warnsignal (DIN 14676-1). Batterie- bzw. Gerätetausch nach Herstellerangabe, spätestens nach 10 Jahren.',
      `Pflicht nach Landesbauordnung (${r.land}): Schlafräume, Kinderzimmer, Flure als Rettungswege${['BE', 'BB'].includes(r.land) ? ', zusätzlich Aufenthaltsräume außer Küchen' : ''}. Wer für Einbau und Wartung zuständig ist, regelt die Landesbauordnung – keine Rechtsberatung.`,
    ],
    unterschrift: true,
  });
}

export async function beleuchtungPdf({ projekt, plan, betrieb, kunde }) {
  const de = (v) => String(v).replace('.', ',');
  const rs = plan.raeume.filter((r) => !r.fehlt && !r.aus);
  return planungsPdf({
    titel: 'Beleuchtungsplanung', projekt, betrieb, kunde, dateiname: 'Beleuchtung',
    zusatz: [['Leuchte', `${plan.leuchte.name}, ${plan.leuchte.lumen} lm, ${de(plan.leuchte.watt)} W`], ['Summe', `${plan.summe} Leuchten, ${de(plan.watt)} W`]],
    abschnitte: [
      { head: [['Raum', 'Fläche', 'Soll', 'Leuchten', 'Anordnung', 'erreicht', 'Leistung']], body: rs.map((r) => [r.name, `${de(r.flaeche)} m²`, `${r.e} lx`, String(r.n), `${r.raster.reihen} × ${r.raster.spalten}\nAbstand ${de(r.raster.abstandA)}/${de(r.raster.abstandB)} m\nRand ${de(r.raster.randA)}/${de(r.raster.randB)} m`, `ca. ${r.erreicht} lx`, `${de(r.wattGesamt)} W\n${de(r.wProM2)} W/m²`]), spalten: { 1: { halign: 'right', cellWidth: 18 }, 2: { halign: 'right', cellWidth: 16 }, 3: { halign: 'right', cellWidth: 18 }, 5: { halign: 'right', cellWidth: 20 }, 6: { halign: 'right', cellWidth: 20 } } },
    ],
    fussText: `Wirkungsgradverfahren n = E · A / (Φ · η · WF), Wartungsfaktor ${de(rs[0]?.wf ?? 0.8)}, η für LED-Direktleuchten bei heller Decke und Wänden; Sollwerte als Richtwerte in Anlehnung an DIN EN 12464-1 / ASR A3.4. Überschlägige Planung, keine lichttechnische Berechnung nach Herstellerdaten.`,
  });
}

export async function datennetzPdf({ projekt, plan, betrieb, kunde }) {
  return planungsPdf({
    titel: 'Datennetz – Portplan', projekt, betrieb, kunde, dateiname: 'Datennetz',
    zusatz: [['Netzwerkschrank', `${plan.schrank} HE, ${plan.felder} Patchfeld${plan.felder === 1 ? '' : 'er'}, Switch ${plan.switchAnzahl > 1 ? `${plan.switchAnzahl} × ` : ''}${plan.switchGroesse} Ports`], ['Ports', `${plan.belegt} belegt (${plan.dosen} Datendosen, ${plan.ap} Access-Points)`]],
    abschnitte: [
      { head: [['Patchfeld-Port', 'Bezeichnung (Dose und Patchfeld beschriften)', 'Geschoss', 'Raum']], body: plan.ports.map((x) => [`P${x.feld}-${String(x.port).padStart(2, '0')}`, x.bezeichnung, x.geschoss, x.raum]), spalten: { 0: { cellWidth: 26, fontStyle: 'bold' }, 2: { cellWidth: 28 } }, klein: true },
      { head: [['Menge', 'Material']], body: plan.material.map((m) => [`${m.menge} ${m.einheit}`, m.bezeichnung]), spalten: { 0: { cellWidth: 22, halign: 'right' } } },
    ],
    hinweise: plan.hinweise,
  });
}

export async function waermepumpePdf({ projekt, w, material = [], betrieb, kunde }) {
  const d = (v) => String(v).replace('.', ',');
  const el = w.elektro;
  const zeilen = [
    ['Heizlast', `${d(w.heizlast)} kW`, w.herleitung],
    ['Warmwasser', `${d(w.wwKw)} kW`, `${w.eingabe.personen} Personen × 0,25 kW`],
    ...(w.eingabe.zuschlag ? [['Zuschlag', `${d(w.eingabe.zuschlag)} kW`, '']] : []),
    ...(w.sperrFaktor > 1 ? [['Sperrzeit', `× ${d(w.sperrFaktor)}`, `${d(w.eingabe.sperrzeit)} h/Tag`]] : []),
    ['Auslegungsleistung', `${d(w.bedarf)} kW`, `Normaußentemperatur ${w.eingabe.normAussen} °C`],
    ['Wärmepumpe', `${w.nenn} kW`, `${w.bauartName}${w.eingabe.bauart !== 'sole' ? ', bei A2/W35' : ''}`],
    ['Bivalenzpunkt', `${d(w.biv)} °C`, `bei ${w.eingabe.normAussen} °C ca. ${d(w.beiNat)} kW (${w.deckung} %), Rest Heizstab`],
    ['Heizstab', w.heizstab ? `${w.heizstab} kW` : '–', 'Spitzenlast, Estrichtrocknung, Notbetrieb'],
    ['Pufferspeicher', `${w.puffer} l`, ''],
    ['Warmwasserspeicher', `${w.wwSpeicher} l`, ''],
    ['Jahresarbeitszahl', `ca. ${d(w.jaz)}`, VORLAUF_NAME[w.eingabe.vorlauf] || ''],
    ['Strombedarf', `ca. ${w.stromJahr.toLocaleString('de-DE')} kWh/a`, `Wärme ca. ${w.waermeJahr.toLocaleString('de-DE')} kWh/a`],
  ];
  const elektro = [
    ['Verdichter', `max. ${d(el.pVerdichter)} kW, ${d(el.iVerdichter)} A`, `LS C${el.sichV}, NYM-J 5×${d(el.qV)} mm², ${d(el.laenge)} m`],
    ...(el.heizstab ? [['Heizstab', `${el.heizstab} kW, ${d(el.iStab)} A`, `LS B${el.sichS}, NYM-J 5×${d(el.qS)} mm²`]] : []),
    ['Zählung', w.eingabe.zaehler === 'eigen' ? 'eigener WP-Zähler' : 'Haushaltszähler', '§ 14a EnWG: Steuerbox/Smart-Meter-Gateway'],
    ...(w.schall ? [['Schall', `L_WA ${d(w.schall.lwa)} dB(A)`, `nachts ${w.schall.grenze} dB(A) ab ca. ${d(w.schall.noetig)} m${w.schall.beiAbstand !== null ? `; bei ${d(w.eingabe.abstand)} m ca. ${d(w.schall.beiAbstand)} dB(A)` : ''}`]] : []),
  ];
  return planungsPdf({
    titel: 'Wärmepumpe – Auslegung', projekt, betrieb, kunde, dateiname: 'Waermepumpe',
    zusatz: [['Wärmepumpe', `${w.bauartName} ${w.nenn} kW${w.heizstab ? ` + Heizstab ${w.heizstab} kW` : ''}`], ['Heizlast', `${d(w.heizlast)} kW (überschlägig)`]],
    abschnitte: [
      { head: [['Auslegung', 'Wert', 'Herleitung']], body: zeilen, spalten: { 0: { cellWidth: 40, fontStyle: 'bold' }, 1: { cellWidth: 34 } } },
      ...(w.raeume.length ? [{ head: [['Raum', 'Fläche', 'Solltemperatur', 'Heizlast']], body: w.raeume.map((r) => [r.name, `${d(r.flaeche)} m²`, `${r.ti} °C`, `${r.w} W`]), spalten: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } }, klein: true }] : []),
      { head: [['Elektroanschluss', 'Leistung', 'Ausführung']], body: elektro, spalten: { 0: { cellWidth: 40, fontStyle: 'bold' }, 1: { cellWidth: 40 } } },
      ...(material.length ? [{ head: [['Menge', 'Material / Leistung']], body: material.map((m) => [`${String(m.menge).replace('.', ',')} ${m.einheit}`, m.bezeichnung]), spalten: { 0: { cellWidth: 22, halign: 'right' } }, klein: true }] : []),
    ],
    hinweise: w.hinweise,
    fussText: 'Überschlägige Auslegung nach Richtwerten. Ersetzt keine raumweise Heizlastberechnung nach DIN EN 12831 und keine Auslegung nach Herstellerdaten; Angaben zu § 14a EnWG und TA Lärm ohne Gewähr, keine Rechtsberatung.',
  });
}
const VORLAUF_NAME = { fbh: 'Fußbodenheizung 35 °C', nt: 'Heizkörper 45 °C', hk: 'Heizkörper 55 °C' };

export async function klimaPdf({ projekt, k, material = [], betrieb, kunde }) {
  const d = (v) => String(v).replace('.', ',');
  const RI = { N: 'Nord', O: 'Ost', S: 'Süd', W: 'West', D: 'Dach' };
  return planungsPdf({
    titel: 'Klimaanlage – Planung', projekt, betrieb, kunde, dateiname: 'Klima',
    zusatz: [['System', `${k.system === 'multi' ? 'Multisplit' : 'Single-Split'}, ${k.raeume.length} Innengerät${k.raeume.length === 1 ? '' : 'e'}, ${k.eingabe.kaeltemittel}`], ['Kühllast', `${d(Math.round(k.summeLast / 100) / 10)} kW gesamt (überschlägig)`]],
    abschnitte: [
      { head: [['Raum', 'Fläche', 'Fenster', 'Kühllast', 'Innengerät', 'Leitung']], body: k.raeume.map((r) => [`${r.name}${r.dach ? '\nunter dem Dach' : ''}`, `${d(r.flaeche)} m²`, r.fenster ? `${d(r.fenster)} m² ${RI[r.richtung]}` : '–', `${r.last.w} W`, `${d(r.innen)} kW`, `${d(r.leitung)} m\n${r.rohr}`]), spalten: { 1: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } } },
      { head: [['Außengerät', 'Kältemittel', 'Elektroanschluss']], body: k.aussen.map((a) => [a.art, `ca. ${d(a.fuellung)} kg${a.nachfuellen ? ` (Nachfüllen ${d(a.nachfuellen)} kg)` : ''}${a.co2 ? `\n${d(a.co2.t)} t CO₂-Äq.` : ''}`, `${a.phasen === 3 ? '400' : '230'} V, ${d(a.strom)} A\nLS C${a.sicherung}, NYM-J ${a.phasen === 3 ? 5 : 3}×${d(a.q)} mm²`]) },
      ...(material.length ? [{ head: [['Menge', 'Material / Leistung']], body: material.map((m) => [`${String(m.menge).replace('.', ',')} ${m.einheit}`, m.bezeichnung]), spalten: { 0: { cellWidth: 22, halign: 'right' } }, klein: true }] : []),
    ],
    hinweise: k.hinweise,
    fussText: 'Überschlägige Kühllast nach Richtwerten; ersetzt keine Berechnung nach VDI 2078 und keine Herstellerauslegung. Keine Rechtsberatung.',
  });
}

/** Rechnung aus den gespeicherten Eingaben eines Projekts. */
function wirtDaten(p) {
  const w = p.wirtschaftlichkeit || {};
  const an = (k) => w[k]?.an;
  const g = gesamtWirtschaftlichkeit({ pv: an('pv') ? p.pvRechnung?.eingabe : null, wp: an('wp') ? w.wp.eingabe : null, wb: an('wb') ? w.wb.eingabe : null, kl: an('kl') ? w.kl.eingabe : null });
  return { g, wp: an('wp') ? wpWirtschaftlichkeit(w.wp.eingabe) : null, wb: an('wb') ? wbWirtschaftlichkeit(w.wb.eingabe) : null, kl: an('kl') ? klWirtschaftlichkeit(w.kl.eingabe) : null };
}
const eu0 = (n) => `${Math.round(Number(n) || 0).toLocaleString('de-DE')} €`;
const jt = (a, inv = 1) => (!inv ? 'Investition fehlt' : a === null ? 'nicht in 20 Jahren' : a === 0 ? 'sofort' : `ca. ${String(Math.round(a * 10) / 10).replace('.', ',')} Jahre`);

function zeichneWirtTabellen(doc, { g }, { betrieb, RAND, BREITE, dunkel, grau, y, ueberschrift = false }) {
  if (ueberschrift) {
    doc.setFontSize(15).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Wirtschaftlichkeit (Schätzung)', RAND, y);
    y += 8;
  }
  doc.autoTable({
    startY: y, margin: { left: RAND, right: RAND, bottom: 28 }, theme: 'grid',
    head: [['', 'Eigenanteil', 'Ersparnis 1. Jahr', 'Amortisation', 'Nach 20 Jahren']],
    body: [...g.teile.map((t) => [t.name, eu0(t.investition), eu0(t.ersparnisJahr1), jt(t.amortisation, t.investition), eu0(t.summe)]), ['Gesamt', eu0(g.investition), eu0(g.ersparnisJahr1), jt(g.amortisation), eu0(g.summe)]],
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.8, lineColor: [215, 215, 215], lineWidth: 0.1 },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    didParseCell: (d) => { if (d.section === 'body' && d.row.index === g.teile.length) d.cell.styles.fontStyle = 'bold'; if (d.section === 'head' && d.column.index) d.cell.styles.halign = 'right'; },
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });
  y = doc.lastAutoTable.finalY + 10;
  // Balken: kumuliertes Ergebnis
  const max = Math.max(...g.jahre.map((j) => Math.abs(j.kumuliert)), 1);
  const hoehe = 46; const mitte = y + hoehe / 2; const bw = BREITE / g.jahre.length;
  doc.setFontSize(9).setFont('helvetica', 'normal').setTextColor(0).text('Kumuliertes Ergebnis aller Teile (Ersparnis minus Eigenanteil)', RAND, y - 3);
  doc.setDrawColor(200).line(RAND, mitte, RAND + BREITE, mitte);
  g.jahre.forEach((j, i) => {
    const h = (Math.abs(j.kumuliert) / max) * (hoehe / 2);
    doc.setFillColor(...(j.kumuliert >= 0 ? [22, 101, 52] : [185, 28, 28]));
    doc.rect(RAND + i * bw + 0.6, j.kumuliert >= 0 ? mitte - h : mitte, bw - 1.2, h, 'F');
    if ((i + 1) % 5 === 0) doc.setFontSize(7).setTextColor(...grau).text(String(j.jahr), RAND + i * bw + bw / 2, y + hoehe + 4, { align: 'center' });
  });
  y += hoehe + 12;
  const t = [];
  if (g.pv && g.mehrVerbrauch) t.push(`Durch Wärmepumpe, Wallbox und Klimaanlage steigt der Eigenverbrauch der PV-Anlage von ${g.pv.quoteVorher} % auf ${g.pv.quoteNachher} %. Der PV-Strom ist nur bei der PV-Anlage gerechnet.`);
  if (g.foerderung) t.push(`Förderung ${eu0(g.foerderung)} ist im Eigenanteil abgezogen (Antrag vor Auftragsvergabe nach den Regeln der Förderstelle).`);
  if (g.co2) t.push(`CO2-Einsparung ca. ${(g.co2 / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} t pro Jahr.`);
  t.push('Unverbindliche Schätzung über 20 Jahre mit Preissteigerung, ohne Zinsen. Tatsächliche Kosten hängen von Verbrauch, Wetter, Tarifen und Förderbedingungen ab. Keine Steuer- oder Förderberatung.');
  doc.setFontSize(8.5).setTextColor(...grau);
  for (const x of t) { const z = doc.splitTextToSize(x, BREITE); doc.text(z, RAND, y); y += z.length * 4 + 2; }
  return y;
}

export async function wirtschaftlichkeitPdf({ projekt, betrieb, kunde }) {
  const w = wirtDaten(projekt);
  const g = w.g;
  const abschnitte = [];
  const tab = (titel, zeilen) => ({ head: [[titel, '']], body: zeilen, spalten: { 1: { halign: 'right', cellWidth: 60 } } });
  if (w.wp) abschnitte.push(tab('Wärmepumpe gegen bisherige Heizung', [['Investition brutto', eu0(w.wp.eingabe.investition)], ['Förderung', eu0(w.wp.foerderung)], ...(w.wp.eingabe.ohnehin ? [['Ohnehin-Kosten neue Gas-/Ölheizung', eu0(w.wp.eingabe.ohnehin)]] : []), ['Eigenanteil', eu0(w.wp.netto)], ['Heizkosten bisher (1. Jahr)', eu0(w.wp.altJahr1)], ['Kosten mit Wärmepumpe (1. Jahr)', eu0(w.wp.wpJahr1)], ['Stromverbrauch', `${w.wp.stromWp.toLocaleString('de-DE')} kWh/a (JAZ ${String(w.wp.eingabe.jaz).replace('.', ',')})`], ['Amortisation', jt(w.wp.amortisation)], ['Ergebnis nach 20 Jahren', eu0(w.wp.summe)]]));
  if (w.wb) abschnitte.push(tab(`Wallbox gegen ${w.wb.eingabe.vergleich === 'verbrenner' ? 'Verbrenner' : 'öffentliches Laden'}`, [['Eigenanteil', eu0(w.wb.netto)], ['Fahrleistung', `${w.wb.eingabe.km.toLocaleString('de-DE')} km/a`], ['Kosten je 100 km', `${String(w.wb.je100.mitWb).replace('.', ',')} € statt ${String(w.wb.je100.vergleich).replace('.', ',')} €`], ['Kosten pro Jahr', `${eu0(w.wb.mitWbJahr1)} statt ${eu0(w.wb.vergleichJahr1)}`], ['Amortisation', jt(w.wb.amortisation, w.wb.netto + w.wb.eingabe.foerderung)], ['Ergebnis nach 20 Jahren', eu0(w.wb.summe)]]));
  if (w.kl) abschnitte.push(tab('Klimaanlage', [['Investition brutto', eu0(w.kl.eingabe.investition)], ['Stromkosten Kühlen (1. Jahr)', `${eu0(w.kl.kuehlJahr1)} (${w.kl.kuehlStrom} kWh${w.kl.pvKwh ? `, davon ${w.kl.pvKwh} kWh PV` : ''})`], ...(w.kl.eingabe.heizWaerme ? [['Ersparnis Heizen in der Übergangszeit', eu0(w.kl.heizErsparnisJahr1)]] : []), ['Betriebskosten gesamt (1. Jahr)', eu0(w.kl.betriebJahr1)], ['Amortisation', w.kl.eingabe.heizWaerme ? jt(w.kl.amortisation) : 'Komfort – keine Amortisation']]));
  abschnitte.push({ head: [['Jahr', 'Ersparnis', 'Kumuliert']], body: g.jahre.map((j) => [String(j.jahr), eu0(j.ersparnis), eu0(j.kumuliert)]), spalten: { 1: { halign: 'right' }, 2: { halign: 'right' } }, klein: true });
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await mitEingebettetenSchriften(doc);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = baustellenKopf(doc, { titel: 'Wirtschaftlichkeit', projekt, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz: [['Teile', g.teile.map((t) => t.name).join(', ')]] });
  y = zeichneWirtTabellen(doc, w, { betrieb, RAND, BREITE, dunkel, grau, y });
  doc.addPage(); fusszeile(doc, betrieb, RAND, grau);
  y = 25;
  for (const a of abschnitte) {
    doc.autoTable({ startY: y, margin: { left: RAND, right: RAND, bottom: 28 }, head: a.head, body: a.body, theme: 'grid', styles: { font: 'helvetica', fontSize: a.klein ? 8 : 9, cellPadding: 1.6, lineColor: [215, 215, 215], lineWidth: 0.1 }, headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' }, columnStyles: a.spalten, didDrawPage: () => fusszeile(doc, betrieb, RAND, grau) });
    y = doc.lastAutoTable.finalY + 6;
  }
  return { blob: await fertig(doc, betrieb), dateiname: `Wirtschaftlichkeit_${dateiTeil(anzeigeTitel(projekt)).slice(0, 40)}.pdf` };
}

// ---- Erdung, Überspannungsschutz, Notstrom, Altbau, KNX ----
const pdfMenge = (material) => ({ head: [['Menge', 'Material / Leistung']], body: material.map((m) => [`${String(m.menge).replace('.', ',')} ${m.einheit}`, m.bezeichnung]), spalten: { 0: { cellWidth: 24, halign: 'right' } } });
const pdfD = (v) => String(v).replace('.', ',');

export async function erdungPdf({ projekt, r, material = [], betrieb, kunde }) {
  return planungsPdf({
    titel: 'Erdungsanlage – Planung (DIN 18014)', projekt, betrieb, kunde, dateiname: 'Erdungsanlage',
    zusatz: [['Ausführung', r.ring ? 'Ringerder (Edelstahl V4A) mit Funktionspotentialausgleichsleiter' : 'Fundamenterder'], ['Gebäude', `${pdfD(r.L)} × ${pdfD(r.B)} m, Umfang ${pdfD(r.umfang)} m`]],
    abschnitte: [
      { head: [['Kennwerte', '']], body: [['Erder/Leiter', `${r.leiterMeter} m`], ['Maschen (max. 20 × 20 m)', `${r.maschen}${r.querL + r.querB ? ` (${r.querL + r.querB} Querverbinder)` : ''}`], ['Anschlussfahnen', String(r.fahnen)], ...(r.ableitungen ? [['davon für Blitzschutz-Ableitungen', String(r.ableitungen)]] : [])], spalten: { 1: { halign: 'right', cellWidth: 60 } } },
      pdfMenge(material),
    ],
    hinweise: r.hinweise,
  });
}

export async function ueberspannungPdf({ projekt, r, material = [], betrieb, kunde }) {
  return planungsPdf({
    titel: 'Überspannungsschutz – Konzept', projekt, betrieb, kunde, dateiname: 'Ueberspannungsschutz',
    zusatz: [['Ergebnis', `${r.pflicht} notwendige, ${r.empfohlen} empfohlene Maßnahmen`]],
    abschnitte: [
      { head: [['Ort', 'Schutz', 'Begründung', '']], body: r.massnahmen.map((m) => [m.ort, m.typ, m.grund, m.status === 'pflicht' ? 'notwendig' : 'empfohlen']), spalten: { 0: { cellWidth: 36, fontStyle: 'bold' }, 1: { cellWidth: 26 }, 3: { cellWidth: 20 } }, klein: true },
      pdfMenge(material),
    ],
    hinweise: [...r.hinweise, 'Schutzkonzept nach DIN VDE 0100-443/-534 als Planungshilfe; maßgeblich sind die örtlichen Gegebenheiten, die TAB des Netzbetreibers und die Herstellerangaben.'],
    unterschrift: true,
  });
}

export async function notstromPdf({ projekt, r, material = [], betrieb, kunde }) {
  const e = r.eingabe;
  return planungsPdf({
    titel: 'Notstrom / Ersatzstrom', projekt, betrieb, kunde, dateiname: 'Notstrom',
    zusatz: [['Ausführung', ({ steckdose: 'Notstromsteckdose am Wechselrichter', teil: 'Ersatzstrom für ausgewählte Stromkreise', voll: 'Ersatzstrom für das ganze Haus' })[e.art]], ['Speicher', `${pdfD(e.speicher)} kWh (nutzbar ca. ${pdfD(r.nutzbar)} kWh), Wechselrichter ${pdfD(e.wrLeistung)} kW ${e.phasen}-phasig`]],
    abschnitte: [
      { head: [['Verbraucher bei Stromausfall', 'Leistung', 'Betrieb', 'kWh/Tag']], body: r.an.map((v) => [v.name, `${v.w} W`, `${pdfD(v.h)} h/Tag`, pdfD(Math.round(v.w * v.h / 100) / 10)]), spalten: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } } },
      { head: [['Ergebnis', '']], body: [['Gleichzeitige Leistung', `${pdfD(Math.round(r.dauer / 100) / 10)} kW${r.ok.dauer ? '' : ' – zu groß für den Wechselrichter'}`], ['Anlaufspitze', `${pdfD(Math.round(r.spitze / 100) / 10)} kW`], ['Verbrauch', `${pdfD(r.tag)} kWh/Tag`], ['Überbrückung aus dem Speicher', r.stunden === null ? '–' : `ca. ${pdfD(r.stunden)} Stunden`], ...(e.kwp ? [[`PV-Nachladung (${e.winter ? 'Winter' : 'Sommer'})`, `ca. ${pdfD(r.pvTag)} kWh/Tag${r.dauerhaft ? ' – reicht für Dauerbetrieb' : ''}`]] : [])], spalten: { 1: { halign: 'right', cellWidth: 75 } } },
      pdfMenge(material),
    ],
    hinweise: r.hinweise,
  });
}

export async function altbauPdf({ projekt, r, betrieb, kunde }) {
  const D = { sofort: 'Sofort', bald: 'Bald', empfohlen: 'Empfohlen' };
  return planungsPdf({
    titel: 'Elektroinstallation – Befund und Empfehlung', projekt, betrieb, kunde, dateiname: 'Begehung_Elektro',
    zusatz: [['Begehung', [r.eingabe.datum ? r.eingabe.datum.split('-').reverse().join('.') : '', r.eingabe.baujahr ? `Installation ca. ${r.eingabe.baujahr}` : '', r.eingabe.netz].filter(Boolean).join(' · ') || '–'], ['Befunde', `${r.zaehl.sofort} sofort, ${r.zaehl.bald} bald, ${r.zaehl.empfohlen} empfohlen`]],
    abschnitte: [
      { head: [['Dringlichkeit', 'Befund', 'Warum das wichtig ist']], body: r.befunde.map((b) => [D[b.dringlichkeit], `${b.text}${b.ort ? `\nOrt: ${b.ort}` : ''}${b.notiz ? `\n${b.notiz}` : ''}`, b.grund]), spalten: { 0: { cellWidth: 24, fontStyle: 'bold' }, 1: { cellWidth: 70 } }, klein: true },
      { text: 'Sofort: Gefahr für Personen oder Brandgefahr – Abhilfe ohne Aufschub. Bald: erheblicher Mangel, in den nächsten Monaten beheben. Empfohlen: entspricht nicht dem Stand der Technik, Nachrüstung sinnvoll.' },
    ],
    hinweise: ['Ergebnis einer Sichtprüfung bei der Begehung. Eine Prüfung mit Messungen (z. B. nach DIN VDE 0105-100) kann weitere Mängel ergeben. Bestehende Anlagen genießen grundsätzlich Bestandsschutz, solange keine Gefahr besteht; bei Änderungen und Erweiterungen gelten die aktuellen Normen. Keine Rechtsberatung.'],
    unterschrift: true,
  });
}

export async function knxPdf({ projekt, r, material = [], betrieb, kunde }) {
  return planungsPdf({
    titel: 'KNX-Gebäudesystem – Planung', projekt, betrieb, kunde, dateiname: 'KNX',
    zusatz: [['Umfang', `${r.teilnehmer} Teilnehmer, ${r.linien} Linie${r.linien === 1 ? '' : 'n'}, Busstrom ca. ${r.busstrom} mA, ca. ${r.te} TE im Verteiler`]],
    abschnitte: [
      { head: [['Raum', 'Licht', 'Dimmen', 'Rollladen', 'Heizung', 'Steckd.', 'Taster', 'Präsenz']], body: r.eingabe.raeume.map((x) => [x.name, x.licht, x.dimm, x.rollladen, x.heizung ? x.stellantriebe : 0, x.steckdosen, x.taster, x.praesenz].map(String)), spalten: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((i) => [i, { halign: 'right' }])), klein: true },
      { head: [['Aktor', 'Stück', 'Kanäle belegt', 'frei']], body: r.aktoren.map((a) => [a.name, String(a.stk), String(a.benoetigt), String(a.frei)]), spalten: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } } },
      { head: [['Gruppenadresse', 'Raum', 'Funktion', 'DPT']], body: r.gruppen.map((g) => [g.adresse, g.raum, g.name, g.dpt]), spalten: { 0: { cellWidth: 26 }, 3: { cellWidth: 18 } }, klein: true },
      pdfMenge(material),
    ],
    hinweise: r.hinweise,
  });
}

/** Hauspass: Anlagen, Prüfungen, nächste Termine und unsere Aufträge an einer Adresse. */
export async function hauspassPdf({ daten: d, betrieb, empfaenger = null, heute = heuteIso() }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = 50;
  doc.setFontSize(16).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Hauspass Elektro', RAND, y);
  y += 9;
  doc.setFontSize(9.5).setFont('helvetica', 'normal');
  [['Objekt', d.adresse], ...(empfaenger ? [['Für', empfaenger]] : []), ['Erstellt von', [betrieb.firmenname, betrieb.telefon].filter(Boolean).join(' · ')], ['Stand', formatDatum(heute)]].forEach(([k, v]) => {
    const z = doc.splitTextToSize(String(v || ''), BREITE - 38);
    doc.setTextColor(...grau).text(k, RAND, y);
    doc.setTextColor(0).text(z, RAND + 38, y);
    y += 5.2 * z.length;
  });
  y += 4;
  const stil = { theme: 'grid', styles: { font: 'helvetica', fontSize: 8.8, cellPadding: 1.8, valign: 'top', overflow: 'linebreak', lineColor: [229, 231, 235] }, headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' }, margin: { left: RAND, right: RAND, bottom: 28 }, didDrawPage: () => fusszeile(doc, betrieb, RAND, grau) };
  const abschnitt = (titel, head, body, extra = {}) => {
    if (y > 250) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 30; }
    doc.setFontSize(11.5).setFont('helvetica', 'bold').setTextColor(...dunkel).text(titel, RAND, y);
    y += 3;
    if (!body.length) {
      doc.setFontSize(9).setFont('helvetica', 'normal').setTextColor(...grau).text('– keine Einträge –', RAND, y + 5);
      y += 14;
      return;
    }
    doc.autoTable({ ...stil, startY: y, head: [head], body, ...extra });
    y = doc.lastAutoTable.finalY + 10;
  };
  abschnitt('Nächste Termine', ['Fällig', 'Was'], d.termine.map((t) => [`${formatDatum(t.datum)}${t.ueberfaellig ? '\nüberfällig' : ''}`, t.was]), {
    columnStyles: { 0: { cellWidth: 28 } },
    didParseCell: (c) => { if (c.section === 'body' && c.column.index === 0 && String(c.cell.raw).includes('überfällig')) c.cell.styles.textColor = [153, 27, 27]; },
  });
  abschnitt('Anlagen', ['Anlage', 'Standort', 'Gerät / Seriennr.', 'In Betrieb', 'Nächste'], d.anlagen.map((a) => [[a.typ, a.bezeichnung].filter(Boolean).join('\n'), a.standort, [a.geraet, a.seriennummer ? `SN ${a.seriennummer}` : ''].filter(Boolean).join('\n'), a.inbetrieb ? formatDatum(a.inbetrieb) : '', a.naechste ? formatDatum(a.naechste) : '']), {
    columnStyles: { 0: { cellWidth: 46 }, 3: { cellWidth: 22 }, 4: { cellWidth: 22 } },
  });
  abschnitt('Prüfungen', ['Datum', 'Prüfung', 'Nächste'], d.pruefungen.map((x) => [x.datum ? formatDatum(x.datum) : '', x.titel.replace(/^Prüfprotokoll /, ''), x.naechste ? formatDatum(x.naechste) : '']), {
    columnStyles: { 0: { cellWidth: 22 }, 2: { cellWidth: 22 } },
  });
  abschnitt('Aufträge an diesem Objekt', ['Datum', 'Auftrag'], d.arbeiten.map((a) => [a.datum ? formatDatum(a.datum) : '', a.titel]), { columnStyles: { 0: { cellWidth: 22 } } });
  if (y > 265) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 30; }
  doc.setFontSize(8).setFont('helvetica', 'normal').setTextColor(...grau)
    .text(doc.splitTextToSize('Zusammenstellung aus unseren Unterlagen zu diesem Objekt. Prüfprotokolle und Rechnungen bleiben die maßgeblichen Nachweise; Arbeiten anderer Betriebe sind hier nicht enthalten.', BREITE), RAND, y);
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Hauspass_${dateiTeil(d.adresse).slice(0, 50)}.pdf` };
}

/** Berichtsheft (Ausbildungsnachweis) eines Ausbildungsjahres: je Woche Tätigkeiten, Unterweisung, Schule, Abzeichnung. */
export async function berichtsheftPdf({ betrieb, mitarbeiter: m, jahr, berichte = [] }) {
  const { wocheText, BERICHT_HINWEIS } = await import('./berichtsheft.js');
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = 50;
  doc.setFontSize(16).setFont('helvetica', 'bold').setTextColor(...dunkel).text(`Ausbildungsnachweis – ${jahr}. Ausbildungsjahr`, RAND, y);
  y += 9;
  doc.setFontSize(9.5).setFont('helvetica', 'normal');
  [['Auszubildende/r', m.name], ['Ausbildungsberuf', m.azubi?.beruf || ''], ['Ausbildungsbeginn', m.azubi?.beginn ? formatDatum(m.azubi.beginn) : ''], ['Ausbildungsbetrieb', [betrieb.firmenname, betrieb.ort].filter(Boolean).join(', ')], ['Ausbilder/in', m.azubi?.ausbilder || '']]
    .filter(([, v]) => v).forEach(([k, v]) => { doc.setTextColor(...grau).text(k, RAND, y); doc.setTextColor(0).text(String(v), RAND + 40, y); y += 5.2; });
  doc.autoTable({
    startY: y + 4,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [['Woche', 'Betriebliche Tätigkeiten', 'Unterweisungen / Berufsschule', 'Std.', 'Abgezeichnet']],
    body: berichte.map((b) => [
      wocheText(b.woche).replace(' (', '\n('),
      b.betrieb || '',
      [b.unterweisung ? `Unterweisung: ${b.unterweisung}` : '', b.schule ? `Berufsschule: ${b.schule}` : ''].filter(Boolean).join('\n\n'),
      b.stunden !== '' && b.stunden != null ? String(b.stunden).replace('.', ',') : '',
      b.status === 'abgezeichnet' ? `${b.ausbilder || ''}\n${formatDatum(b.abgezeichnetAm)}` : b.status === 'zurueck' ? 'zurück' : 'offen',
    ]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.2, cellPadding: 1.8, valign: 'top', overflow: 'linebreak', lineColor: [229, 231, 235] },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 26 }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 48 }, 3: { cellWidth: 11, halign: 'right' }, 4: { cellWidth: 26 } },
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });
  let yy = doc.lastAutoTable.finalY + 14;
  if (yy > 245) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); yy = 30; }
  zeichneUnterschrift(doc, null, RAND, yy, { beschriftung: 'Datum, Unterschrift Auszubildende/r', grau, breite: 70 });
  zeichneUnterschrift(doc, null, RAND + 95, yy, { beschriftung: 'Datum, Unterschrift Ausbilder/in', grau, breite: 70 });
  doc.setFontSize(7.5).setTextColor(...grau).text(doc.splitTextToSize(BERICHT_HINWEIS, BREITE), RAND, Math.min(yy + 40, 275));
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Berichtsheft_${dateiTeil(m.name).slice(0, 30)}_${jahr}_Ausbildungsjahr.pdf` };
}

/** Vorher/Nachher-Fotobericht für den Kunden. fotos: [{ bild (Data-URL), text, phase }]. */
export async function fotoberichtPdf({ projekt, betrieb, kunde, fotos = [], text = '', bewertungLink = '', datum = new Date().toISOString().slice(0, 10) }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = baustellenKopf(doc, { titel: 'Vorher / Nachher', projekt, betrieb, kunde, RAND, BREITE, dunkel, grau, zusatz: [['Datum', formatDatum(datum)], ...(projekt.abnahme?.datum ? [['Abnahme', formatDatum(projekt.abnahme.datum)]] : [])] });
  if (text) {
    const z = doc.splitTextToSize(text, BREITE);
    doc.setFontSize(10).setTextColor(0).text(z, RAND, y);
    y += z.length * 5 + 4;
  }
  const vorher = fotos.filter((f) => f.phase === 'vorher' && bildFormat(f.bild));
  const nachher = fotos.filter((f) => f.phase === 'nachher' && bildFormat(f.bild));
  const spalte = (BREITE - 6) / 2;
  const zeilen = Math.max(vorher.length, nachher.length);
  const maxH = 78;
  for (let i = 0; i < zeilen; i++) {
    if (y + maxH + 14 > 275) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 24; }
    if (i === 0 || y === 24) {
      doc.setFontSize(10).setFont('helvetica', 'bold').setTextColor(...dunkel).text('Vorher', RAND, y).text('Nachher', RAND + spalte + 6, y);
      doc.setFont('helvetica', 'normal');
      y += 4;
    }
    let hoehe = 0;
    for (const [k, f] of [[0, vorher[i]], [1, nachher[i]]]) {
      if (!f) continue;
      const mm = await bildMasse(f.bild);
      let w = spalte;
      let h = mm ? (mm.h / mm.w) * w : maxH;
      if (h > maxH) { h = maxH; w = mm ? (mm.w / mm.h) * h : spalte; }
      const x = RAND + k * (spalte + 6) + (spalte - w) / 2;
      try { doc.addImage(f.bild, bildFormat(f.bild), x, y, w, h); } catch { /* defektes Bild */ }
      if (f.text) doc.setFontSize(8).setTextColor(...grau).text(doc.splitTextToSize(f.text, spalte).slice(0, 2), RAND + k * (spalte + 6), y + h + 4);
      hoehe = Math.max(hoehe, h);
    }
    y += hoehe + 12;
  }
  if (bewertungLink) {
    if (y > 255) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 30; }
    doc.setFontSize(10).setTextColor(0).text('Zufrieden mit unserer Arbeit? Wir freuen uns über Ihre Bewertung:', RAND, y + 4);
    doc.setTextColor(37, 99, 235).textWithLink(bewertungLink.slice(0, 90), RAND, y + 10, { url: bewertungLink });
    doc.setTextColor(0);
  }
  fusszeile(doc, betrieb, RAND, grau);
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Fotobericht_${dateiTeil(anzeigeTitel(projekt)).slice(0, 40)}.pdf` };
}

/** Wertgutschein (A4, obere Hälfte zum Ausschneiden/Falten). */
export async function gutscheinPdf({ gutschein: g, betrieb }) {
  const JsPDF = await jsPdf();
  const { doc, dunkel, grau } = neuesDokument(JsPDF);
  const x = 15;
  const y = 15;
  const b = 180;
  const h = 120;
  doc.setDrawColor(...dunkel).setLineWidth(1.2).roundedRect(x, y, b, h, 6, 6);
  doc.setLineWidth(0.3).roundedRect(x + 4, y + 4, b - 8, h - 8, 4, 4);
  doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...dunkel).text(betrieb.firmenname || '', 105, y + 18, { align: 'center' });
  doc.setFontSize(38).setTextColor(0).text('GUTSCHEIN', 105, y + 40, { align: 'center' });
  doc.setFontSize(30).setTextColor(...dunkel).text(formatEuro(g.wert), 105, y + 60, { align: 'center' });
  doc.setFont('helvetica', 'normal').setFontSize(12).setTextColor(0);
  let yy = y + 72;
  if (g.fuer) { doc.text(`für ${g.fuer}`, 105, yy, { align: 'center' }); yy += 7; }
  if (g.text) { const t = doc.splitTextToSize(g.text, b - 30); doc.setTextColor(...grau).text(t.slice(0, 3), 105, yy, { align: 'center' }); yy += t.slice(0, 3).length * 5.5; }
  doc.setFont('courier', 'bold').setFontSize(16).setTextColor(0).text(g.code, 105, y + h - 26, { align: 'center' });
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...grau);
  doc.text(`Ausgestellt am ${formatDatum(g.datum)} · einlösbar bis ${formatDatum(g.gueltigBis)} · bei Beauftragung den Code nennen`, 105, y + h - 17, { align: 'center' });
  doc.text([betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' '), betrieb.telefon, betrieb.email].filter(Boolean).join(' · '), 105, y + h - 11, { align: 'center' });
  doc.setFontSize(7.5).text('Keine Barauszahlung. Restwerte bleiben bis zum Ablaufdatum erhalten.', 105, y + h + 6, { align: 'center' });
  return { blob: doc.output('blob'), dateiname: `Gutschein_${g.code}.pdf` };
}

/** Protokoll Mitarbeitergespräch (Leitfaden, Vorbereitung, Notizen, Ziele, Unterschriften). */
export async function gespraechPdf({ betrieb, mitarbeiter: m, gespraech: g, fragen = [] }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  const titel = { jahr: 'Jahresgespräch', probezeit: 'Probezeitgespräch', feedback: 'Feedbackgespräch' }[g.art] || 'Mitarbeitergespräch';
  const p = g.protokoll || {};
  let y = 58;
  doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...dunkel).text(`${titel} – Protokoll`, RAND, y);
  y += 8;
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(0).text(`Mitarbeiter: ${m.name}   ·   Datum: ${formatDatum(p.am || g.datum)}${p.von ? `   ·   Gesprächsführung: ${p.von}` : ''}`, RAND, y);
  y += 8;
  const absatz = (kopfText, text) => {
    if (!text) return;
    const z = doc.splitTextToSize(String(text), BREITE);
    if (y + 8 + z.length * 5 > 270) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 24; }
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...dunkel).text(kopfText, RAND, y);
    doc.setFont('helvetica', 'normal').setTextColor(0).text(z, RAND, y + 5);
    y += 8 + z.length * 5;
  };
  const v = g.vorbereitung?.antworten || {};
  if (Object.keys(v).length) for (const [k, t] of fragen) absatz(t, v[k] ? `Vorbereitung: ${v[k]}` : '');
  absatz('Gesprächsnotizen', p.notizen);
  if ((p.ziele || []).length) absatz('Vereinbarte Ziele', p.ziele.map((z) => `• ${z.text}${z.bis ? ` (bis ${formatDatum(z.bis)})` : ''}${z.erreicht ? ' – erreicht' : ''}`).join('\n'));
  absatz('Weiterbildung', p.weiterbildung);
  if (p.naechstes) absatz('Nächstes Gespräch', formatDatum(p.naechstes));
  if (y > 230) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 30; }
  y += 6;
  const breite = (BREITE - 10) / 2;
  [[p.unterschriftChef, 'Vorgesetzter'], [p.unterschriftMa, m.name]].forEach(([u, wer], i) => {
    const x = RAND + i * (breite + 10);
    if (u?.bild && bildFormat(u.bild)) { try { doc.addImage(u.bild, bildFormat(u.bild), x, y, 50, 18); } catch { /* defekt */ } }
    doc.setDrawColor(...grau).line(x, y + 20, x + breite, y + 20);
    doc.setFontSize(8).setTextColor(...grau).text(`${wer}${u?.am ? `, ${formatDatum(String(u.am).slice(0, 10))}` : ''}`, x, y + 24);
  });
  doc.setFontSize(7.5).setTextColor(...grau).text('Vertraulich – nur für die Personalakte. Keine Gesundheitsdaten.', RAND, 282);
  fusszeile(doc, betrieb, RAND, grau);
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `${titel}_${dateiTeil(m.name).slice(0, 30)}_${p.am || g.datum}.pdf` };
}

/** Referenzliste: je Referenz Titel, Ort, Datum, Leistungen und bis zu zwei Fotos. */
export async function referenzenPdf({ betrieb, eintraege = [] }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  let y = 58;
  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(...dunkel).text('Referenzen', RAND, y);
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...grau).text(`Eine Auswahl unserer Arbeiten · ${betrieb.firmenname || ''}`, RAND, y + 6);
  y += 14;
  const spalte = (BREITE - 6) / 2;
  for (const e of eintraege) {
    const hoehe = e.fotos.length ? 72 : 22;
    if (y + hoehe > 272) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 24; }
    doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(0).text(String(e.titel).slice(0, 80), RAND, y);
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...grau).text([e.ort, e.datum, e.leistungen].filter(Boolean).join(' · ').slice(0, 120), RAND, y + 5);
    y += 8;
    if (e.text) { const z = doc.splitTextToSize(e.text, BREITE).slice(0, 2); doc.setTextColor(0).text(z, RAND, y + 2); y += z.length * 4.5 + 1; }
    let h = 0;
    for (const [k, f] of e.fotos.slice(0, 2).entries()) {
      if (!bildFormat(f.bild)) continue;
      const mm = await bildMasse(f.bild);
      let w = spalte; let hh = mm ? (mm.h / mm.w) * w : 55;
      if (hh > 55) { hh = 55; w = mm ? (mm.w / mm.h) * hh : spalte; }
      try { doc.addImage(f.bild, bildFormat(f.bild), RAND + k * (spalte + 6), y + 2, w, hh); } catch { /* defekt */ }
      doc.setFontSize(7.5).setTextColor(...grau).text(f.phase === 'vorher' ? 'vorher' : 'nachher', RAND + k * (spalte + 6), y + hh + 5);
      h = Math.max(h, hh + 6);
    }
    y += h + 8;
  }
  doc.setFontSize(7.5).setTextColor(...grau).text('Veröffentlichung mit Einwilligung der Auftraggeber.', RAND, 282);
  fusszeile(doc, betrieb, RAND, grau);
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: 'Referenzen.pdf' };
}

/**
 * Einfache Liste als Tabelle mit Briefkopf (Zählliste, Inventurliste,
 * Checkliste, Weiterbildungsplan …). zeilen: Arrays von Texten.
 * fuss: Zeilen unter der Tabelle; unterschrift: Linien für Unterschriften.
 */
export async function tabellePdf({ betrieb, titel, untertitel = '', kopf, zeilen = [], spalten = {}, fuss = [], unterschrift = [], dateiname = 'Liste.pdf', hinweis = '' }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...dunkel).text(String(titel), RAND, 58);
  if (untertitel) doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(...grau).text(doc.splitTextToSize(String(untertitel), BREITE).slice(0, 2), RAND, 64);
  doc.autoTable({
    startY: untertitel ? 72 : 64,
    margin: { left: RAND, right: RAND, top: 20, bottom: 22 },
    head: [kopf],
    body: zeilen.length ? zeilen : [[{ content: 'Keine Einträge.', colSpan: kopf.length }]],
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 1.6, valign: 'top', overflow: 'linebreak', lineColor: [229, 231, 235] },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    columnStyles: spalten,
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });
  let y = doc.lastAutoTable.finalY + 8;
  if (fuss.length) {
    if (y > 250) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 24; }
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(0);
    for (const z of fuss) {
      const t = doc.splitTextToSize(String(z), BREITE);
      doc.text(t, RAND, y);
      y += t.length * 5 + 1;
    }
  }
  if (unterschrift.length) {
    if (y > 245) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 30; }
    y += 14;
    const breite = (BREITE - 10) / 2;
    unterschrift.slice(0, 2).forEach((wer, i) => {
      const x = RAND + i * (breite + 10);
      doc.setDrawColor(...grau).line(x, y, x + breite, y);
      doc.setFontSize(8).setTextColor(...grau).text(String(wer), x, y + 4);
    });
  }
  if (hinweis) doc.setFontSize(7.5).setTextColor(...grau).text(doc.splitTextToSize(String(hinweis), BREITE).slice(0, 2), RAND, 280);
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname };
}

/** Annahmeschein einer Reparatur mit Unterschrift des Kunden (und Abholung). */
export async function annahmescheinPdf({ projekt: p, betrieb, kunde }) {
  const r = p.reparatur;
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  anschriftUndInfo(doc, { betrieb, kunde, info: [['Auftrag', r.nr], ['Angenommen', formatDatum(r.angenommenAm)], ...(r.fertigBis ? [['Fertig bis ca.', formatDatum(r.fertigBis)]] : [])], RAND, grau });
  let y = 106;
  doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...dunkel).text('Annahmeschein Reparatur', RAND, y);
  y += 9;
  const feld = (k, v) => {
    if (!v) return;
    const t = doc.splitTextToSize(String(v), BREITE - 42);
    doc.setFont('helvetica', 'bold').setFontSize(9.5).setTextColor(...dunkel).text(k, RAND, y);
    doc.setFont('helvetica', 'normal').setTextColor(0).text(t, RAND + 42, y);
    y += Math.max(6, t.length * 4.8 + 1.5);
  };
  feld('Gerät', [r.geraet, r.hersteller].filter(Boolean).join(' · '));
  feld('Serien-Nr.', r.seriennr);
  feld('Fehler laut Kunde', r.fehler);
  feld('Zubehör', r.zubehoer || 'ohne Zubehör');
  feld('Zustand', r.zustand);
  feld('Kostengrenze', r.kostengrenze ? `Reparatur bis ${r.kostengrenze.toLocaleString('de-DE', { minimumFractionDigits: 2 })} € (brutto) ohne Rückfrage; darüber rufen wir vorher an.` : 'Keine – vor der Reparatur erhalten Sie einen Kostenvoranschlag.');
  if (r.kva) feld('Kostenvoranschlag', 'Gewünscht – Reparatur erst nach Freigabe.');
  y += 4;
  doc.setFontSize(8.5).setTextColor(...grau).text(doc.splitTextToSize(betrieb.reparaturBedingungen || 'Bitte bringen Sie diesen Schein zur Abholung mit. Für Daten auf dem Gerät übernehmen wir keine Haftung. Nicht abgeholte Geräte lagern wir bis zu drei Monate.', BREITE), RAND, y);
  y += 16;
  const breite = (BREITE - 10) / 2;
  [[r.unterschrift, `Kunde bei Annahme${r.unterschrift?.name ? `: ${r.unterschrift.name}` : ''}`], [r.abholUnterschrift, r.abgeholtAm ? `Abgeholt am ${formatDatum(r.abgeholtAm)}${r.abholUnterschrift?.name ? `: ${r.abholUnterschrift.name}` : ''}` : 'Abholung (Datum, Unterschrift)']].forEach(([u, wer], i) => {
    const x = RAND + i * (breite + 10);
    if (u?.bild && bildFormat(u.bild)) { try { doc.addImage(u.bild, bildFormat(u.bild), x, y, 50, 18); } catch { /* defekt */ } }
    doc.setDrawColor(...grau).line(x, y + 20, x + breite, y + 20);
    doc.setFontSize(8).setTextColor(...grau).text(wer, x, y + 24);
  });
  fusszeile(doc, betrieb, RAND, grau);
  seitenzahlen(doc, RAND, grau);
  return { blob: await fertig(doc, betrieb), dateiname: `Annahmeschein_${dateiTeil(r.nr || 'Reparatur')}.pdf` };
}

/** Notfallordner: mehrere Tabellen-Abschnitte in einem PDF. */
export async function notfallordnerPdf({ betrieb, abschnitte = [], hinweis = '', dateiname = 'Notfallordner.pdf' }) {
  return berichtPdf({ betrieb, titel: 'Notfallordner', untertitel: `Stand ${new Date().toLocaleDateString('de-DE')} – vertraulich, sicher aufbewahren`, abschnitte, hinweis, dateiname });
}

/** Runde 19: allgemeiner Bericht (Bankmappe, Preisblatt, Jahresrückblick …): Titel, Tabellen, Textzeilen, Hinweis. */
export async function berichtPdf({ betrieb, titel, untertitel = '', abschnitte = [], texte = [], hinweis = '', dateiname = 'Bericht.pdf', aufzaehlung = true }) {
  const JsPDF = await jsPdf();
  const { doc, RAND, BREITE, dunkel, grau } = neuesDokument(JsPDF);
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...dunkel).text(String(titel), RAND, 58);
  if (untertitel) doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(...grau).text(String(untertitel), RAND, 64);
  let y = 72;
  for (const ab of abschnitte) {
    if (y > 250) { doc.addPage(); y = 24; }
    doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...dunkel).text(String(ab.titel), RAND, y);
    doc.autoTable({
      startY: y + 2,
      margin: { left: RAND, right: RAND, top: 20, bottom: 22 },
      head: [ab.kopf],
      body: ab.zeilen.length ? ab.zeilen : [[{ content: 'Keine Einträge.', colSpan: ab.kopf.length }]],
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 1.6, valign: 'top', overflow: 'linebreak', lineColor: [229, 231, 235] },
      headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
      didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
    });
    y = doc.lastAutoTable.finalY + 9;
  }
  for (const t of texte) {
    const zeilen = doc.splitTextToSize(aufzaehlung ? `• ${t}` : String(t), BREITE);
    if (y + zeilen.length * 4.4 > 270) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 24; }
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(...dunkel).text(zeilen, RAND, y);
    y += zeilen.length * 4.4 + 1.5;
  }
  if (texte.length) y += 4;
  if (hinweis) {
    if (y > 265) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 24; }
    doc.setFont('helvetica', 'italic').setFontSize(8).setTextColor(...grau).text(doc.splitTextToSize(String(hinweis), BREITE), RAND, y);
  }
  return { blob: await fertig(doc, betrieb), dateiname };
}
