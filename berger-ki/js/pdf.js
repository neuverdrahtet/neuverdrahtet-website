// Angebot und Rechnung als PDF (jsPDF + AutoTable, lokal unter vendor/).
import {
  dauerMinuten, zeitStunden,
  gruppiereNachArt, summen, formatEuro, formatDatum, formatMenge, positionsBetrag,
  kundenAnschrift, briefAnrede, anzeigeTitel,
  logoHoehe, belegBetraege, zeitBestaetigungGueltig, heuteIso,
  aufmassPositionen, aufmassFormel, aufmassWert, aufmassMenge,
} from './logik.js';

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

async function zeichneKopf(doc, betrieb, { RAND, BREITE, dunkel, grau }) {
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
  const nt = istNachtrag ? beleg || {} : null;
  const titelWort = istNachtrag ? 'Nachtragsangebot' : istAB ? 'Auftragsbestätigung' : istStorno ? (istAbschlag ? 'Stornorechnung zur Abschlagsrechnung' : 'Stornorechnung') : istAbschlag ? 'Abschlagsrechnung' : istSchluss ? 'Schlussrechnung' : istRechnung ? 'Rechnung' : 'Angebot';
  const JsPDF = await jsPdf();
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  const RAND = 20;
  const BREITE = 210 - 2 * RAND;
  const dunkel = [22, 33, 62];
  const grau = [107, 114, 128];
  doc.setFont('helvetica', 'normal');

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
    ? istStorno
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
  doc.text(doc.splitTextToSize(`${titelWort}: ${istNachtrag ? `${nt.titel} – ` : ''}${(istRechnung ? re.betreff : '') || e.betreff || anzeigeTitel(projekt)}`, BREITE), RAND, y);
  y += 9;
  doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0);
  const anschreiben = [briefAnrede(kunde), '', istNachtrag
    ? `während der Ausführung des Auftrags gemäß Angebot ${a.nummer || ''}${a.datum ? ` vom ${formatDatum(a.datum)}` : ''} sind zusätzliche Leistungen notwendig geworden${nt.grund ? ` (${nt.grund})` : ''}. Für diese Leistungen bieten wir Ihnen an:`
    : istAB
    ? `vielen Dank für Ihren Auftrag${a.unterschrift ? ` vom ${formatDatum(a.unterschrift.datum)}` : ''}. Hiermit bestätigen wir Ihnen die Ausführung der folgenden Leistungen gemäß unserem Angebot ${a.nummer || ''}${a.datum ? ` vom ${formatDatum(a.datum)}` : ''}:`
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
      if (y > 262) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 25; }
      doc.text(zeile, RAND, y);
      y += 4.4;
    });
    y += 4;
  }
  // Unterschriebenes Angebot: die Positionen zum Zeitpunkt der Unterschrift
  const positionen = istNachtrag ? nt.positionen || [] : istRechnung ? (re.positionen || []).map((pos) => (istStorno ? { ...pos, menge: -(Number(pos.menge) || 0) } : pos)) : (a.unterschrift && a.positionen) || e.positionen;
  const steuer = istRechnung
    ? { steuersatz: re.steuersatz, kleinunternehmer: !!re.kleinunternehmer }
    : { steuersatz: betrieb.steuersatz, kleinunternehmer: !!betrieb.kleinunternehmer };

  // Positionen
  const gruppen = gruppiereNachArt(positionen);
  const body = [];
  if (istAbschlag) {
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
      const text = pos.beschreibung ? `${pos.bezeichnung}\n${pos.beschreibung}` : pos.bezeichnung;
      body.push([`${gi + 1}.${pi + 1}  ${text}`, formatMenge(pos.menge), pos.einheit, formatEuro(pos.einzelpreis), formatEuro(positionsBetrag(pos))]);
    });
    body.push([{ content: `Summe ${g.titel}`, colSpan: 4, styles: { halign: 'right', textColor: grau } }, { content: formatEuro(g.netto), styles: { textColor: grau } }]);
  });

  doc.autoTable({
    startY: y,
    margin: { left: RAND, right: RAND, bottom: 28 },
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
  if (y > 240) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 25; }
  const s = summen(positionen, steuer);
  const bb = istRechnung ? belegBetraege(re) : null;
  const sumZeilen = steuer.kleinunternehmer
    ? [['Gesamtbetrag', formatEuro(s.netto)]]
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
  zeichneZeilen(sumZeilen, { fettLetzte: !abzugZeilen.length });
  if (abzugZeilen.length) {
    if (y > 245) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 25; }
    zeichneZeilen(abzugZeilen, { fettLetzte: false });
    const rest = [];
    if (!steuer.kleinunternehmer) rest.push(['verbleibend netto', formatEuro(bb.netto - bb.abzuege.netto)], ['verbleibende MwSt.', formatEuro(bb.steuer - bb.abzuege.steuer)]);
    rest.push([istStorno ? 'Gutschrift' : 'Noch zu zahlen', formatEuro(bb.zahlbetrag)]);
    zeichneZeilen(rest);
  }
  y += 6;

  // Schlusstext
  doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(0);
  const schluss = [];
  if (steuer.kleinunternehmer) schluss.push('Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.');
  if (istStorno) {
    schluss.push('Ein bereits gezahlter Betrag wird Ihnen erstattet bzw. mit offenen Forderungen verrechnet. Diese Stornorechnung hebt die genannte Rechnung vollständig auf.');
  } else if (istRechnung) {
    const betrag = formatEuro(bb.zahlbetrag);
    schluss.push(Number(re.zahlungszielTage) === 0
      ? `Bitte überweisen Sie den Betrag von ${betrag} sofort ohne Abzug unter Angabe der Rechnungsnummer ${re.nummer} auf das unten genannte Konto.`
      : `Bitte überweisen Sie den Betrag von ${betrag} bis zum ${formatDatum(re.faelligAm)} ohne Abzug unter Angabe der Rechnungsnummer ${re.nummer} auf das unten genannte Konto.`);
    // § 14 Abs. 4 Nr. 9 UStG: Hinweis auf die Aufbewahrungspflicht bei Privatkunden
    if (!steuer.kleinunternehmer && kunde && !kunde.firma) schluss.push('Als Privatperson sind Sie verpflichtet, diese Rechnung zwei Jahre aufzubewahren (§ 14b Abs. 1 Satz 5 UStG).');
    if (betrieb.rechnungSchlusstext) schluss.push(betrieb.rechnungSchlusstext);
  } else if (istNachtrag) {
    schluss.push('Die Preise dieses Nachtrags gelten zusätzlich zum ursprünglichen Auftrag. Die Leistungen führen wir nach Ihrer Beauftragung aus; sie werden mit der Schlussrechnung abgerechnet.');
  } else if (istAB) {
    if (opts.ausfuehrung) schluss.push(`Geplante Ausführung: ${opts.ausfuehrung}.`);
    schluss.push('Abgerechnet wird nach tatsächlichem Aufwand und Verbrauch. Wir freuen uns auf die Zusammenarbeit.');
  } else {
    schluss.push('Die Mengen beruhen auf einer Schätzung; abgerechnet wird nach tatsächlichem Aufwand und Verbrauch. Abweichungen teilen wir Ihnen vor Ausführung mit.');
    if (betrieb.angebotSchlusstext) schluss.push(betrieb.angebotSchlusstext);
  }
  schluss.push('', 'Mit freundlichen Grüßen', betrieb.inhaber || betrieb.firmenname || '');
  const schlussZeilen = doc.splitTextToSize(schluss.join('\n'), BREITE);
  if (y + schlussZeilen.length * 4.4 > 265) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 25; }
  doc.text(schlussZeilen, RAND, y);
  y += schlussZeilen.length * 4.4 + 8;

  // Angebot: Auftragserteilung (mit Unterschrift, falls schon unterschrieben)
  if (istNachtrag) {
    const u = nt.unterschrift || null;
    if (y > 225) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 25; }
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...dunkel).text('Beauftragung des Nachtrags', RAND, y);
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(0);
    doc.text(doc.splitTextToSize(`Hiermit beauftrage ich die Leistungen gemäß Nachtrag ${nt.nummer || ''}.`, BREITE), RAND, y + 5);
    zeichneUnterschrift(doc, u, RAND, y + 9, { beschriftung: u ? 'Auftraggeber (digital unterschrieben)' : 'Ort, Datum, Unterschrift Auftraggeber', grau });
  } else if (!istRechnung && !istAB) {
    const u = a.unterschrift || null;
    if (y > 225) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 25; }
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...dunkel).text('Auftragserteilung', RAND, y);
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(0);
    doc.text(doc.splitTextToSize(`Hiermit erteile ich den Auftrag gemäß diesem Angebot ${a.nummer || ''}.`, BREITE), RAND, y + 5);
    zeichneUnterschrift(doc, u, RAND, y + 9, { beschriftung: u ? 'Auftraggeber (digital unterschrieben)' : 'Ort, Datum, Unterschrift Auftraggeber', grau });
  }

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
    : istStorno
    ? `Stornorechnung_${(re.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}.pdf`
    : istRechnung
    ? `Rechnung_${(re.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}.pdf`
    : `Angebot_${(a.nummer || 'Entwurf').replace(/[^\w-]+/g, '_')}.pdf`;
  return { blob: doc.output('blob'), dateiname };
}

function fusszeile(doc, b, rand, grau) {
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
  return { blob: doc.output('blob'), dateiname: `Stundennachweis${nr.replace(/[^\w-]+/g, '_')}.pdf` };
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
  doc.text(doc.splitTextToSize(schluss.join('\n'), BREITE), RAND, y);
  seitenzahlen(doc, RAND, grau);
  const dateiname = `${dateiTeil(mahnung.titel)}_${dateiTeil(beleg.nummer)}_${mahnung.datum}.pdf`;
  return { blob: doc.output('blob'), dateiname };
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
  return { blob: doc.output('blob'), dateiname: `Abnahmeprotokoll_${dateiTeil(anzeigeTitel(projekt)).slice(0, 40)}_${ab.datum}.pdf` };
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
  return { blob: doc.output('blob'), dateiname: `Aufmass_${dateiTeil(r?.nummer || anzeigeTitel(projekt)).slice(0, 40)}.pdf` };
}
