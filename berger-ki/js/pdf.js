// Angebot und Rechnung als PDF (jsPDF + AutoTable, lokal unter vendor/).
import {
  dauerMinuten, zeitStunden,
  gruppiereNachArt, summen, formatEuro, formatDatum, formatMenge, positionsBetrag,
  kundenAnschrift, briefAnrede, anzeigeTitel,
  logoHoehe, belegBetraege, zeitBestaetigungGueltig, heuteIso,
  aufmassPositionen, aufmassFormel, aufmassWert, aufmassMenge,
  steuerFuer, belegSteuer, steuerHinweis,
  VARIANTEN, variantenBetrag, variantenText, variantenPositionen, summenMitWahl,
} from './logik.js';
import { planZeilen } from './zahlungsplan.js';
import { schlusstextFuerBeleg, textBloecke } from './texte.js';
import { girocodeFuerBeleg, qrMatrix } from './girocode.js';
import { perLastschrift, vorabInfo } from './sepa.js';
import { zeitachse, kw } from './bauzeitenplan.js';
import { zeitpunkt } from './fahrtenbuch.js';
import { briefpapierEinstellung, mitBriefpapier } from './briefpapier.js';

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
    xml, icc, titel: `${name} ${beleg.nummer}`, autor: betrieb.firmenname || 'Berger KI Software',
  });
  return { blob: new Blob([bytes], { type: 'application/pdf' }), dateiname: dateiname.replace(/\.pdf$/, '_ZUGFeRD.pdf') };
}

/** Rechnungs-PDF aus projekt.rechnung (festgeschriebene Positionen). */
export async function rechnungPdf(args) {
  return dokumentPdf({ ...args, typ: args.beleg?.storno ? 'storno' : args.beleg?.abschlag ? 'abschlag' : 'rechnung' });
}

/** Unterschrift (PNG) mit Name, Ort und Datum darunter. Liefert die neue y-Position. */
function zeichneUnterschrift(doc, u, x, y, { breite = 70, beschriftung = '', grau = [107, 114, 128] } = {}) {
  const h = breite / 3;
  if (u?.bild) { try { doc.addImage(u.bild, 'PNG', x, y, breite, h); } catch { /* ungültig */ } }
  doc.setDrawColor(150).line(x, y + h + 1, x + breite, y + h + 1);
  doc.setFontSize(8).setTextColor(...grau).setFont('helvetica', 'normal');
  const unten = u ? [`${u.name}${u.ort ? `, ${u.ort}` : ''}, ${formatDatum(u.datum)}`, beschriftung].filter(Boolean) : [beschriftung];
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
    doc.setFontSize(8).setTextColor(...grau).text(`Seite ${i} von ${seiten}`, 210 - RAND, 294, { align: 'right' });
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
  const anschrift = kundenAnschrift(kunde);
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
  const titelWort = istNachtrag ? 'Nachtragsangebot' : istAB ? 'Auftragsbestätigung' : istGutschrift ? 'Gutschrift (Rechnungskorrektur)' : istStorno ? (istAbschlag ? 'Stornorechnung zur Abschlagsrechnung' : 'Stornorechnung') : istAbschlag ? 'Abschlagsrechnung' : istSchluss ? 'Schlussrechnung' : istRechnung ? 'Rechnung' : 'Angebot';
  const JsPDF = await jsPdf();
  const doc = new JsPDF({ unit: 'mm', format: 'a4', putOnlyUsedFonts: !!opts.pdfa });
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
  const anschrift = kundenAnschrift(kunde);
  doc.text(anschrift.length ? anschrift : ['(Kunde)'], RAND, y + 6);

  // Angebotsdaten rechts
  const a = projekt.angebot || {};
  const info = istRechnung
    ? istGutschrift
      ? [['Gutschrift Nr.', re.nummer || ''], ['Datum', formatDatum(re.datum)], ['zu Rechnung', re.bezug?.nummer || ''], ['vom', formatDatum(re.bezug?.datum)]]
      : istStorno
      ? [['Storno Nr.', re.nummer || ''], ['Datum', formatDatum(re.datum)], ['zu Rechnung', re.bezug?.nummer || ''], ['vom', formatDatum(re.bezug?.datum)]]
      : istAbschlag
      ? [['Rechnung Nr.', re.nummer || ''], ['Datum', formatDatum(re.datum)], ['Abschlag', `${re.lfd || 1}. Abschlag`], ...(a.nummer ? [['Angebot Nr.', a.nummer]] : [])]
      : [['Rechnung Nr.', re.nummer || ''], ['Datum', formatDatum(re.datum)], ['Leistung', zeitraum(re.leistungVon, re.leistungBis)], ...(a.nummer ? [['Angebot Nr.', a.nummer]] : [])]
    : istNachtrag
    ? [['Nachtrag Nr.', nt.nummer || ''], ['Datum', formatDatum(nt.datum)], ['zu Angebot', a.nummer || '']]
    : istAB
    ? [['Angebot Nr.', a.nummer || ''], ['Datum', formatDatum(heuteIso())], ...(a.unterschrift ? [['Auftrag vom', formatDatum(a.unterschrift.datum)]] : [])]
    : [['Angebot Nr.', a.nummer || ''], ['Datum', formatDatum(a.datum)], ['Gültig bis', formatDatum(a.gueltigBis)]];
  if (kunde?.kundennummer) info.push(['Kunden-Nr.', kunde.kundennummer]);
  doc.setFontSize(9.5);
  info.forEach(([k, v], i) => {
    doc.setTextColor(...grau).text(k, 135, y + 6 + i * 5.2);
    doc.setTextColor(0).text(String(v), 210 - RAND, y + 6 + i * 5.2, { align: 'right' });
  });

  // Betreff + Anschreiben
  y = 95;
  const e = projekt.ergebnis || { positionen: [] };
  doc.setFontSize(14).setFont('helvetica', 'bold').setTextColor(...dunkel);
  const betreffZeilen = doc.splitTextToSize(`${titelWort}: ${istNachtrag ? `${nt.titel} – ` : ''}${(istRechnung ? re.betreff : '') || e.betreff || anzeigeTitel(projekt)}`, BREITE);
  doc.text(betreffZeilen, RAND, y);
  // mehrzeiliger Betreff: Anschreiben entsprechend tiefer setzen
  y += 9 + (betreffZeilen.length - 1) * 6;
  doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0);
  const anschreiben = [briefAnrede(kunde), '', istNachtrag
    ? `während der Ausführung des Auftrags gemäß Angebot ${a.nummer || ''}${a.datum ? ` vom ${formatDatum(a.datum)}` : ''} sind zusätzliche Leistungen notwendig geworden${nt.grund ? ` (${nt.grund})` : ''}. Für diese Leistungen bieten wir Ihnen an:`
    : istAB
    ? `vielen Dank für Ihren Auftrag${a.unterschrift ? ` vom ${formatDatum(a.unterschrift.datum)}` : ''}. Hiermit bestätigen wir Ihnen die Ausführung der folgenden Leistungen gemäß unserem Angebot ${a.nummer || ''}${a.datum ? ` vom ${formatDatum(a.datum)}` : ''}:`
    : istGutschrift
    ? `zu unserer Rechnung ${re.bezug?.nummer || ''} vom ${formatDatum(re.bezug?.datum)} schreiben wir Ihnen folgende Beträge gut.${re.grund ? ` Grund: ${re.grund}` : ''}`
    : istStorno
    ? `hiermit stornieren wir unsere ${istAbschlag ? 'Abschlagsrechnung' : 'Rechnung'} ${re.bezug?.nummer || ''} vom ${formatDatum(re.bezug?.datum)} vollständig.${re.grund ? ` Grund: ${re.grund}` : ''}`
    : istAbschlag
    ? 'wie vereinbart berechnen wir Ihnen für den laufenden Auftrag folgende Abschlagszahlung:'
    : istSchluss
    ? 'vielen Dank für Ihren Auftrag. Nach Abschluss der Arbeiten berechnen wir Ihnen die Gesamtleistung abzüglich der bereits gestellten Abschlagsrechnungen:'
    : istRechnung
    ? 'vielen Dank für Ihren Auftrag. Für die ausgeführten Leistungen berechnen wir Ihnen:'
    : e.einleitung || 'vielen Dank für Ihre Anfrage. Gerne bieten wir Ihnen folgende Leistungen an:'];
  if (projekt.ort) anschreiben.push('', `Ausführungsort: ${projekt.ort}`);
  const zeilen = doc.splitTextToSize(anschreiben.join('\n'), BREITE);
  doc.text(zeilen, RAND, y);
  y += zeilen.length * 4.6 + 4;

  // Rechnung: Arbeitsbericht ("Ausgeführte Arbeiten")
  if (istRechnung && !istStorno && re.bericht) {
    doc.setFont('helvetica', 'bold').setFontSize(10).text('Ausgeführte Arbeiten', RAND, y);
    y += 5;
    doc.setFont('helvetica', 'normal').setFontSize(9.5);
    const bericht = doc.splitTextToSize(re.bericht, BREITE);
    bericht.forEach((zeile) => {
      if (y > 262) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
      doc.text(zeile, RAND, y);
      y += 4.4;
    });
    y += 4;
  }
  // Unterschriebenes Angebot: die Positionen zum Zeitpunkt der Unterschrift
  const positionen = istNachtrag ? nt.positionen || [] : istRechnung ? (re.positionen || []).map((pos) => (istStorno ? { ...pos, menge: -(Number(pos.menge) || 0) } : pos)) : (a.unterschrift && a.positionen) || e.positionen;
  const steuer = istRechnung ? belegSteuer(re) : steuerFuer(betrieb, projekt);

  // Positionen
  const gruppen = gruppiereNachArt(positionen);
  const body = [];
  const gpText = (pos) => (VARIANTEN[pos.variante] ? `(${formatEuro(variantenBetrag(pos))})` : pos.ohneGb ? (pos.gaeb?.art === 'alternativ' ? 'Alternative' : pos.gaeb?.art === 'entfaellt' ? 'entfällt' : 'nur EP') : formatEuro(positionsBetrag(pos)));
  // Positionsnummern (für "Alternative zu Pos. 1.2") und Kennzeichnung der Bedarfs-/Alternativpositionen
  const posNr = new Map();
  gruppen.forEach((g, gi) => g.positionen.forEach(({ pos }, pi) => { if (pos.id) posNr.set(pos.id, `${gi + 1}.${pi + 1}`); }));
  const wahlAngebot = !istRechnung && !istNachtrag ? (a.wahl || []) : [];
  const variantenZeile = (pos) => {
    if (!VARIANTEN[pos.variante]) return '';
    const t = variantenText(positionen, pos, { nummer: (b) => posNr.get(b.id) || '' });
    return `\n${t}${a.unterschrift && wahlAngebot.includes(pos.id) ? ' · vom Kunden gewählt' : ''}`;
  };
  const posText = (pos) => `${pos.beschreibung ? `${pos.bezeichnung}\n${pos.beschreibung}` : pos.bezeichnung}${variantenZeile(pos)}`;
  if (projekt.gaeb && !istAbschlag && detailgrad !== 'abschnitte') {
    // Leistungsverzeichnis (GAEB): Reihenfolge und Ordnungszahlen wie im LV
    let bereich = null;
    positionen.forEach((pos) => {
      const b = pos.gaeb ? pos.bereich || '' : 'Zusätzliche Leistungen';
      if (b !== bereich) {
        bereich = b;
        if (b) body.push([{ content: b, colSpan: 5, styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } }]);
      }
      const text = posText(pos);
      body.push([pos.oz ? `${pos.oz}  ${text}` : text, formatMenge(pos.menge), pos.einheit, formatEuro(pos.einzelpreis), gpText(pos)]);
    });
  } else if (istAbschlag) {
    positionen.forEach((pos, pi) => {
      const text = pos.beschreibung ? `${pos.bezeichnung}\n${pos.beschreibung}` : pos.bezeichnung;
      body.push([positionen.length > 1 ? `${pi + 1}  ${text}` : text, formatMenge(pos.menge), pos.einheit, formatEuro(pos.einzelpreis), formatEuro(positionsBetrag(pos))]);
    });
  } else gruppen.forEach((g, gi) => {
    const kopf = g.id === 'arbeit' && !istStorno ? `${gi + 1}. ${g.titel} (ca. ${formatMenge(g.stunden)} Std.)` : `${gi + 1}. ${g.titel}`;
    if (detailgrad === 'abschnitte') {
      body.push([{ content: kopf, styles: { fontStyle: 'bold' } }, '', '', '', formatEuro(g.netto)]);
      return;
    }
    body.push([{ content: kopf, colSpan: 5, styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } }]);
    g.positionen.forEach(({ pos }, pi) => {
      body.push([`${gi + 1}.${pi + 1}  ${posText(pos)}`, formatMenge(pos.menge), pos.einheit, formatEuro(pos.einzelpreis), gpText(pos)]);
    });
    body.push([{ content: `Summe ${g.titel}`, colSpan: 4, styles: { halign: 'right', textColor: grau } }, { content: formatEuro(g.netto), styles: { textColor: grau } }]);
  });

  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 28, top: OBEN },
    head: [detailgrad === 'abschnitte' ? ['Leistung', '', '', '', 'Betrag'] : ['Leistung', 'Menge', 'Einheit', 'Einzelpreis', 'Gesamt']],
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
  const sumZeilen = steuer.kleinunternehmer
    ? [['Gesamtbetrag', formatEuro(s.netto)]]
    : steuer.steuerart === '13b'
      ? [['Summe netto', formatEuro(s.netto)], ['Umsatzsteuer', formatEuro(0), 'Steuerschuldnerschaft des Leistungsempfängers (§ 13b UStG)'], [istSchluss ? 'Gesamtleistung netto' : 'Gesamtbetrag netto', formatEuro(s.netto)]]
      : [['Summe netto', formatEuro(s.netto)], [`zzgl. ${formatMenge(steuer.steuersatz)} % MwSt.`, formatEuro(s.steuer)], [istSchluss ? 'Gesamtleistung' : 'Gesamtbetrag', formatEuro(s.brutto)]];
  // Schlussrechnung: Abschläge mit Netto und Steuer absetzen (§ 14 Abs. 5 UStG)
  const abzugZeilen = [];
  if (istSchluss || (istStorno && (re.abschlaege || []).length)) {
    const f = istStorno ? -1 : 1;
    for (const ab of re.abschlaege) {
      abzugZeilen.push([`abzgl. Abschlag ${ab.nummer}`, formatEuro(-f * (steuer.kleinunternehmer ? ab.netto : ab.brutto)),
        `vom ${formatDatum(ab.datum)}${steuer.kleinunternehmer ? '' : ` · netto ${formatEuro(ab.netto)}, MwSt. ${formatEuro(ab.steuer)}`}`]);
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
  const epc = istRechnung && !istStorno && !lastschrift && bb?.zahlbetrag > 0
    ? girocodeFuerBeleg({ betrieb, betrag: bb.zahlbetrag, nummer: re.nummer, kundennummer: kunde?.kundennummer }) : null;
  let epcGezeichnet = false;
  let epcEnde = 0;
  const epcSeite = doc.getNumberOfPages();
  if (epc && y + 30 <= 262) {
    epcEnde = zeichneGirocode(doc, epc, { x: RAND, y: y - 5, betrag: bb.zahlbetrag, dunkel, grau, breite: 84, mm: 26 });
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
      zeichneZeilen([[steuer.kleinunternehmer || steuer.steuerart === '13b' ? 'Beauftragt (mit Wahl, netto)' : 'Beauftragt (mit Wahl)', formatEuro(steuer.kleinunternehmer || steuer.steuerart === '13b' ? sw.netto : sw.brutto)]]);
    } catch { /* widersprüchliche Wahl: nur Grundangebot zeigen */ }
  }
  if (abzugZeilen.length) {
    if (y > 245) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
    zeichneZeilen(abzugZeilen, { fettLetzte: false });
    const rest = [];
    if (!steuer.kleinunternehmer) rest.push(['verbleibend netto', formatEuro(bb.netto - bb.abzuege.netto)], ['verbleibende MwSt.', formatEuro(bb.steuer - bb.abzuege.steuer)]);
    rest.push([istStorno ? 'Gutschrift' : 'Noch zu zahlen', formatEuro(bb.zahlbetrag)]);
    zeichneZeilen(rest);
  }
  if (epcGezeichnet && doc.getNumberOfPages() === epcSeite) y = Math.max(y, epcEnde - 2);
  y += 6;

  // Zahlungsplan (nur im Angebot)
  const plan = !istRechnung && !istNachtrag ? projekt.zahlungsplan || [] : [];
  if (plan.length) {
    const zeilen = planZeilen(plan, { ...planBasis, steuersatz: steuer.steuersatz, kleinunternehmer: steuer.kleinunternehmer || steuer.steuerart === '13b' });
    if (y + 10 + zeilen.length * 5 > 262) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...dunkel).text('Zahlungsplan', RAND, y);
    y += 5;
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(0);
    zeilen.forEach((z) => {
      const text = doc.splitTextToSize(z.zeile, BREITE - 40);
      doc.text(text, RAND, y);
      doc.text(formatEuro(z.betrag), 210 - RAND, y, { align: 'right' });
      y += 4.6 * text.length;
    });
    doc.setFontSize(8).setTextColor(...grau).text(`Beträge ${steuer.kleinunternehmer ? '' : steuer.steuerart === '13b' ? 'netto ' : 'inkl. MwSt. '}bezogen auf die Angebotssumme; die Raten werden als Abschlagsrechnungen gestellt, die letzte mit der Schlussrechnung.`.replace('  ', ' '), RAND, y + 0.5, { maxWidth: BREITE });
    y += 9;
  }

  // Schlusstext
  doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(0);
  const schluss = [];
  if (steuer.kleinunternehmer) schluss.push('Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.');
  if (steuerHinweis(steuer.steuerart)) schluss.push(steuerHinweis(steuer.steuerart));
  if (mitVarianten) schluss.push('Preise in Klammern gehören zu Bedarfs- bzw. Alternativpositionen: Sie sind in der Summe nicht enthalten und werden nur ausgeführt und berechnet, wenn Sie sie beauftragen.');
  if (steuer.steuerart === '13b' && kunde?.ustId) schluss.push(`USt-IdNr. des Leistungsempfängers: ${kunde.ustId}`);
  if (istGutschrift) {
    schluss.push(`Diese Rechnungskorrektur mindert den Betrag der Rechnung ${re.bezug?.nummer || ''}. Ist die Rechnung schon bezahlt, erstatten wir Ihnen den Betrag bzw. verrechnen ihn mit offenen Forderungen; sonst überweisen Sie bitte nur den verbleibenden Betrag.`);
  } else if (istStorno) {
    schluss.push('Ein bereits gezahlter Betrag wird Ihnen erstattet bzw. mit offenen Forderungen verrechnet. Diese Stornorechnung hebt die genannte Rechnung vollständig auf.');
  } else if (istRechnung) {
    const betrag = formatEuro(bb.zahlbetrag);
    if (lastschrift) schluss.push(vorabInfo({ betrag: bb.zahlbetrag, faelligAm: re.faelligAm || re.datum, mandat: kunde.sepa, betrieb }));
    else schluss.push(Number(re.zahlungszielTage) === 0
      ? `Bitte überweisen Sie den Betrag von ${betrag} sofort ohne Abzug unter Angabe der Rechnungsnummer ${re.nummer} auf das unten genannte Konto.`
      : `Bitte überweisen Sie den Betrag von ${betrag} bis zum ${formatDatum(re.faelligAm)} ohne Abzug unter Angabe der Rechnungsnummer ${re.nummer} auf das unten genannte Konto.`);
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
    const eigener = opts.schlusstext ?? schlusstextFuerBeleg(betrieb, 'angebot', a);
    if (eigener) schluss.push(eigener);
  }
  schluss.push('', 'Mit freundlichen Grüßen', betrieb.inhaber || betrieb.firmenname || '');
  const schlussZeilen = doc.splitTextToSize(schluss.join('\n'), BREITE);
  if (y + schlussZeilen.length * 4.4 > 265) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
  doc.text(schlussZeilen, RAND, y);
  y += schlussZeilen.length * 4.4 + 8;

  // GiroCode, falls neben den Summen kein Platz mehr war
  if (epc && !epcGezeichnet) {
    if (y > 236) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
    y = zeichneGirocode(doc, epc, { x: RAND, y, betrag: bb.zahlbetrag, dunkel, grau });
  }

  // Angebot: Auftragserteilung (mit Unterschrift, falls schon unterschrieben)
  if (istNachtrag) {
    const u = nt.unterschrift || null;
    if (y > 225) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...dunkel).text('Beauftragung des Nachtrags', RAND, y);
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(0);
    doc.text(doc.splitTextToSize(`Hiermit beauftrage ich die Leistungen gemäß Nachtrag ${nt.nummer || ''}.`, BREITE), RAND, y + 5);
    zeichneUnterschrift(doc, u, RAND, y + 9, { beschriftung: u ? 'Auftraggeber (digital unterschrieben)' : 'Ort, Datum, Unterschrift Auftraggeber', grau });
  } else if (!istRechnung && !istAB) {
    const u = a.unterschrift || null;
    if (y > 225) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = OBEN; }
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...dunkel).text('Auftragserteilung', RAND, y);
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(0);
    doc.text(`Hiermit erteile ich den Auftrag gemäß diesem Angebot ${a.nummer || ''}${u && wahlAngebot.length ? ' mit den als gewählt markierten Positionen' : ''}.`, RAND, y + 5);
    zeichneUnterschrift(doc, u, RAND, y + 9, { beschriftung: u ? 'Auftraggeber (digital unterschrieben)' : 'Ort, Datum, Unterschrift Auftraggeber', grau });
  }

  // Anhänge (AGB, Widerrufsbelehrung) als eigene Seiten
  zeichneAnhaenge(doc, opts.anhaenge, { betrieb, RAND, BREITE, dunkel, grau });

  // Seitenzahlen
  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) {
    doc.setPage(i);
    doc.setFontSize(8).setTextColor(...grau).text(`Seite ${i} von ${seiten}`, 210 - RAND, 294, { align: 'right' });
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

function fusszeile(doc, b, rand, grau) {
  if (MIT_BRIEFPAPIER.has(doc) && briefpapierEinstellung(b.briefpapier).ohneFuss) return;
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
  await zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau });
  anschriftUndInfo(doc, { betrieb, kunde, RAND, grau, info: [['Datum', formatDatum(mahnung.datum)], ['Rechnung Nr.', beleg.nummer], ['vom', formatDatum(beleg.datum)], ['fällig seit', formatDatum(beleg.faelligAm)]] });
  let y = 95;
  doc.setFontSize(14).setFont('helvetica', 'bold').setTextColor(...dunkel);
  doc.text(`${mahnung.titel} zur ${beleg.abschlag ? 'Abschlagsrechnung' : 'Rechnung'} ${beleg.nummer}`, RAND, y);
  y += 9;
  doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0);
  const text = {
    1: `sicher ist es Ihrer Aufmerksamkeit entgangen: Unsere Rechnung ${beleg.nummer} vom ${formatDatum(beleg.datum)} war am ${formatDatum(beleg.faelligAm)} fällig. Bis heute konnten wir keinen Zahlungseingang feststellen.`,
    2: `leider konnten wir trotz unserer Zahlungserinnerung bis heute keinen Zahlungseingang zu unserer Rechnung ${beleg.nummer} vom ${formatDatum(beleg.datum)} feststellen.`,
    3: `trotz unserer bisherigen Erinnerungen ist unsere Rechnung ${beleg.nummer} vom ${formatDatum(beleg.datum)} weiterhin offen. Dies ist unsere letzte Mahnung.`,
  }[mahnung.stufe];
  const zeilen = doc.splitTextToSize([briefAnrede(kunde), '', text].join('\n'), BREITE);
  doc.text(zeilen, RAND, y);
  y += zeilen.length * 4.6 + 6;

  const body = [[`${beleg.abschlag ? 'Abschlagsrechnung' : 'Rechnung'} ${beleg.nummer} vom ${formatDatum(beleg.datum)}`, formatEuro(mahnung.hauptforderung)]];
  if (mahnung.gebuehrenBisher) body.push(['Mahngebühren aus früheren Mahnungen', formatEuro(mahnung.gebuehrenBisher)]);
  if (mahnung.gebuehr) body.push([mahnung.gebuehr >= 40 && kunde?.firma ? 'Verzugspauschale (§ 288 Abs. 5 BGB)' : 'Mahngebühr', formatEuro(mahnung.gebuehr)]);
  if (mahnung.zinsen) body.push([`Verzugszinsen ${formatMenge(mahnung.zinssatz)} % p. a. für ${mahnung.zinsTage} Tage ab ${formatDatum(mahnung.zinsAb)}`, formatEuro(mahnung.zinsen)]);
  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 28 },
    head: [['Offener Posten', 'Betrag']],
    body,
    foot: [['Zu zahlender Gesamtbetrag', formatEuro(mahnung.gesamt)]],
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9.5, cellPadding: { top: 2, bottom: 2, left: 1.5, right: 1.5 } },
    headStyles: { fillColor: dunkel, textColor: 255, fontStyle: 'bold' },
    footStyles: { fontStyle: 'bold', fillColor: [243, 244, 246], textColor: 0 },
    columnStyles: { 1: { cellWidth: 35, halign: 'right' } },
    didDrawPage: () => fusszeile(doc, betrieb, RAND, grau),
  });
  y = doc.lastAutoTable.finalY + 10;
  const schluss = [
    `Bitte überweisen Sie den Betrag von ${formatEuro(mahnung.gesamt)} bis zum ${formatDatum(mahnung.frist)} unter Angabe der Rechnungsnummer ${beleg.nummer} auf das unten genannte Konto.`,
    mahnung.stufe === 3 ? 'Sollte der Betrag bis dahin nicht eingegangen sein, werden wir die Forderung ohne weitere Ankündigung gerichtlich geltend machen bzw. an ein Inkassounternehmen übergeben. Die dadurch entstehenden Kosten gehen zu Ihren Lasten.' : '',
    'Sollten Sie die Zahlung bereits veranlasst haben, betrachten Sie dieses Schreiben bitte als gegenstandslos.',
    '', 'Mit freundlichen Grüßen', betrieb.inhaber || betrieb.firmenname || '',
  ].filter((z, i) => z !== '' || i > 2);
  doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0);
  const schlussZeilen = doc.splitTextToSize(schluss.join('\n'), BREITE);
  doc.text(schlussZeilen, RAND, y);
  y += schlussZeilen.length * 4.6 + 8;
  const epc = mahnung.gesamt > 0 ? girocodeFuerBeleg({ betrieb, betrag: mahnung.gesamt, nummer: beleg.nummer, kundennummer: kunde?.kundennummer }) : null;
  if (epc) {
    if (y > 236) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 25; }
    zeichneGirocode(doc, epc, { x: RAND, y, betrag: mahnung.gesamt, dunkel, grau });
  }
  seitenzahlen(doc, RAND, grau);
  const dateiname = `${dateiTeil(mahnung.titel)}_${dateiTeil(beleg.nummer)}_${mahnung.datum}.pdf`;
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
  doc.setFont('helvetica', 'bold').text('Festgestellte Mängel / Restarbeiten', RAND, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  absatz(ab.maengel || 'Keine.');
  if (ab.maengel && ab.frist) absatz(`Der Auftragnehmer beseitigt die genannten Mängel bis zum ${formatDatum(ab.frist)}.`);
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
    body: legende.length ? legende.map((l) => [String(l.nr), l.art, l.text, status(l.status)]) : [['', '', 'Keine Markierungen', '']],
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
  doc.setFontSize(9.5).setFont('helvetica', 'normal').setTextColor(...grau).text(`Belegerstellung mit der Berger KI Software · Stand ${formatDatum(stand)}`, RAND, y);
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
      g.nr || '', [g.bezeichnung, [g.hersteller, g.typ].filter(Boolean).join(' '), g.seriennr ? `SN ${g.seriennr}` : '', g.bemerkung].filter(Boolean).join('\n'),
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
function zeichneGirocode(doc, text, { x, y, betrag, dunkel, grau, mm = 28, breite = 170 }) {
  const { groesse, dunkel: istDunkel } = qrMatrix(text);
  const ruhe = 2; // Ruhezone in Modulen (innerhalb des weißen Kastens)
  const m = mm / (groesse + 2 * ruhe);
  doc.setDrawColor(220).setLineWidth(0.3).roundedRect(x, y, breite, mm + 4, 2, 2);
  doc.setFillColor(0, 0, 0);
  const x0 = x + 2 + ruhe * m;
  const y0 = y + 2 + ruhe * m;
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
  const tx = x + mm + 7;
  const schmal = breite < 120;
  doc.setFont('helvetica', 'bold').setFontSize(schmal ? 9 : 10).setTextColor(...dunkel).text(schmal ? ['Bequem bezahlen', 'per QR-Code'] : 'Bequem bezahlen per QR-Code', tx, y + 7);
  doc.setFont('helvetica', 'normal').setFontSize(schmal ? 7.5 : 8.5).setTextColor(...grau);
  const erkl = schmal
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
