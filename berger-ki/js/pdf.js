// Angebot und Rechnung als PDF (jsPDF + AutoTable, lokal unter vendor/).
import {
  gruppiereNachArt, summen, formatEuro, formatDatum, formatMenge, positionsBetrag,
  kundenAnschrift, briefAnrede, anzeigeTitel,
  logoHoehe,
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

/** Rechnungs-PDF aus projekt.rechnung (festgeschriebene Positionen). */
export async function rechnungPdf(args) {
  return dokumentPdf({ ...args, typ: args.beleg?.storno ? 'storno' : 'rechnung' });
}

function zeitraum(von, bis) {
  if (!von) return '';
  return !bis || bis === von ? formatDatum(von) : `${formatDatum(von)} – ${formatDatum(bis)}`;
}

async function dokumentPdf({ projekt, betrieb, kunde, detailgrad = 'einzelpreise', typ = 'angebot', beleg = null }) {
  const istStorno = typ === 'storno';
  const istRechnung = typ === 'rechnung' || istStorno;
  const re = beleg || projekt.rechnung || {};
  const titelWort = istStorno ? 'Stornorechnung' : istRechnung ? 'Rechnung' : 'Angebot';
  const JsPDF = await jsPdf();
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  const RAND = 20;
  const BREITE = 210 - 2 * RAND;
  const dunkel = [22, 33, 62];
  const grau = [107, 114, 128];
  doc.setFont('helvetica', 'normal');

  // Kopf: mit Logo NUR das Logo (rechts oben), ohne Logo Firmenname und
  // Kontakt als Text. Absender steht ohnehin klein über der Anschrift und
  // vollständig in der Fußzeile.
  let y = 18;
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
      : [['Rechnung Nr.', re.nummer || ''], ['Datum', formatDatum(re.datum)], ['Leistung', zeitraum(re.leistungVon, re.leistungBis)], ...(a.nummer ? [['Angebot Nr.', a.nummer]] : [])]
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
  doc.text(doc.splitTextToSize(`${titelWort}: ${(istRechnung ? re.betreff : '') || e.betreff || anzeigeTitel(projekt)}`, BREITE), RAND, y);
  y += 9;
  doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0);
  const anschreiben = [briefAnrede(kunde), '', istStorno
    ? `hiermit stornieren wir unsere Rechnung ${re.bezug?.nummer || ''} vom ${formatDatum(re.bezug?.datum)} vollständig.${re.grund ? ` Grund: ${re.grund}` : ''}`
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
  const positionen = istRechnung ? (re.positionen || []).map((pos) => (istStorno ? { ...pos, menge: -(Number(pos.menge) || 0) } : pos)) : e.positionen;
  const steuer = istRechnung
    ? { steuersatz: re.steuersatz, kleinunternehmer: !!re.kleinunternehmer }
    : { steuersatz: betrieb.steuersatz, kleinunternehmer: !!betrieb.kleinunternehmer };

  // Positionen
  const gruppen = gruppiereNachArt(positionen);
  const body = [];
  gruppen.forEach((g, gi) => {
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
  const sumZeilen = steuer.kleinunternehmer
    ? [['Gesamtbetrag', formatEuro(s.netto)]]
    : [['Summe netto', formatEuro(s.netto)], [`zzgl. ${formatMenge(steuer.steuersatz)} % MwSt.`, formatEuro(s.steuer)], ['Gesamtbetrag', formatEuro(s.brutto)]];
  doc.setFontSize(10);
  sumZeilen.forEach(([k, v], i) => {
    const letzte = i === sumZeilen.length - 1;
    doc.setFont('helvetica', letzte ? 'bold' : 'normal').setTextColor(letzte ? 0 : 60);
    if (letzte) doc.setDrawColor(200).line(120, y + i * 6 - 4, 210 - RAND, y + i * 6 - 4);
    doc.text(k, 120, y + i * 6);
    doc.text(v, 210 - RAND, y + i * 6, { align: 'right' });
  });
  y += sumZeilen.length * 6 + 6;

  // Schlusstext
  doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(0);
  const schluss = [];
  if (steuer.kleinunternehmer) schluss.push('Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.');
  if (istStorno) {
    schluss.push('Ein bereits gezahlter Betrag wird Ihnen erstattet bzw. mit offenen Forderungen verrechnet. Diese Stornorechnung hebt die genannte Rechnung vollständig auf.');
  } else if (istRechnung) {
    const betrag = formatEuro(steuer.kleinunternehmer ? s.netto : s.brutto);
    schluss.push(Number(re.zahlungszielTage) === 0
      ? `Bitte überweisen Sie den Betrag von ${betrag} sofort ohne Abzug unter Angabe der Rechnungsnummer ${re.nummer} auf das unten genannte Konto.`
      : `Bitte überweisen Sie den Betrag von ${betrag} bis zum ${formatDatum(re.faelligAm)} ohne Abzug unter Angabe der Rechnungsnummer ${re.nummer} auf das unten genannte Konto.`);
    // § 14 Abs. 4 Nr. 9 UStG: Hinweis auf die Aufbewahrungspflicht bei Privatkunden
    if (!steuer.kleinunternehmer && kunde && !kunde.firma) schluss.push('Als Privatperson sind Sie verpflichtet, diese Rechnung zwei Jahre aufzubewahren (§ 14b Abs. 1 Satz 5 UStG).');
    if (betrieb.rechnungSchlusstext) schluss.push(betrieb.rechnungSchlusstext);
  } else {
    schluss.push('Die Mengen beruhen auf einer Schätzung; abgerechnet wird nach tatsächlichem Aufwand und Verbrauch. Abweichungen teilen wir Ihnen vor Ausführung mit.');
    if (betrieb.angebotSchlusstext) schluss.push(betrieb.angebotSchlusstext);
  }
  schluss.push('', 'Mit freundlichen Grüßen', betrieb.inhaber || betrieb.firmenname || '');
  const schlussZeilen = doc.splitTextToSize(schluss.join('\n'), BREITE);
  if (y + schlussZeilen.length * 4.4 > 265) { doc.addPage(); fusszeile(doc, betrieb, RAND, grau); y = 25; }
  doc.text(schlussZeilen, RAND, y);

  // Seitenzahlen
  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) {
    doc.setPage(i);
    doc.setFontSize(8).setTextColor(...grau).text(`Seite ${i} von ${seiten}`, 210 - RAND, 294, { align: 'right' });
  }

  const dateiname = istStorno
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
