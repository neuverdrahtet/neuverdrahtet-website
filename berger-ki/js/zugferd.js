// ZUGFeRD / Factur-X: bettet die Rechnungsdaten (CII-XML) in das Rechnungs-PDF
// ein und macht daraus ein PDF/A-3b (XMP-Metadaten, Farbprofil, eingebettete
// Datei mit AFRelationship). Ohne DOM - bekommt pdf-lib (PDFLib) übergeben,
// damit die Funktion auch in Node getestet werden kann.
import { ZUGFERD_DATEI } from './erechnung.js';

const xmlEsc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** ISO-Zeit ohne Millisekunden in UTC (für XMP; muss zum Info-Dictionary passen). */
const xmpZeit = (d) => `${d.toISOString().slice(0, 19)}Z`;

export function zugferdXmp({ titel, autor, erzeuger, zeit, dokumentArt = 'INVOICE' }) {
  const prop = (name, beschreibung) => `<rdf:li rdf:parseType="Resource"><pdfaProperty:name>${name}</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>${beschreibung}</pdfaProperty:description></rdf:li>`;
  return `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlEsc(titel)}</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>${xmlEsc(autor)}</rdf:li></rdf:Seq></dc:creator></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><pdf:Producer>${xmlEsc(erzeuger)}</pdf:Producer></rdf:Description>
<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><xmp:CreatorTool>${xmlEsc(erzeuger)}</xmp:CreatorTool><xmp:CreateDate>${xmpZeit(zeit)}</xmp:CreateDate><xmp:ModifyDate>${xmpZeit(zeit)}</xmp:ModifyDate><xmp:MetadataDate>${xmpZeit(zeit)}</xmp:MetadataDate></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">
<pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource">
<pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema>
<pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI>
<pdfaSchema:prefix>fx</pdfaSchema:prefix>
<pdfaSchema:property><rdf:Seq>${prop('DocumentFileName', 'name of the embedded XML invoice file')}${prop('DocumentType', 'INVOICE')}${prop('Version', 'The actual version of the Factur-X XML schema')}${prop('ConformanceLevel', 'The conformance level of the embedded Factur-X data')}</rdf:Seq></pdfaSchema:property>
</rdf:li></rdf:Bag></pdfaExtension:schemas>
</rdf:Description>
<rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#"><fx:DocumentType>${dokumentArt}</fx:DocumentType><fx:DocumentFileName>${ZUGFERD_DATEI}</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>EN 16931</fx:ConformanceLevel></rdf:Description>
</rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

/**
 * PDF (Bytes, alle Schriften eingebettet) + CII-XML -> ZUGFeRD-PDF/A-3b (Bytes).
 * icc: sRGB-Farbprofil (Bytes) für den OutputIntent.
 */
export async function pdfA3MitXml(PDFLib, pdfBytes, { xml, icc, titel, autor, erzeuger = 'Berger KI Software', zeit = new Date() }) {
  const { PDFDocument, PDFName, PDFString, AFRelationship } = PDFLib;
  const doc = await PDFDocument.load(pdfBytes, { updateMetadata: false });
  const sekunden = new Date(Math.floor(zeit.getTime() / 1000) * 1000);
  const xmlBytes = new TextEncoder().encode(xml);
  await doc.attach(xmlBytes, ZUGFERD_DATEI, {
    mimeType: 'text/xml',
    description: 'Rechnungsdaten nach EN 16931 (ZUGFeRD / Factur-X)',
    creationDate: sekunden,
    modificationDate: sekunden,
    afRelationship: AFRelationship.Alternative,
  });
  // Info-Dictionary und XMP müssen übereinstimmen (PDF/A)
  doc.setTitle(titel, { showInWindowTitleBar: true });
  doc.setAuthor(autor);
  doc.setCreator(erzeuger);
  doc.setProducer(erzeuger);
  doc.setCreationDate(sekunden);
  doc.setModificationDate(sekunden);
  const info = doc.getInfoDict();
  for (const k of ['Subject', 'Keywords']) info.delete(PDFName.of(k));
  const ctx = doc.context;
  const meta = ctx.stream(new TextEncoder().encode(zugferdXmp({ titel, autor, erzeuger, zeit: sekunden })), { Type: 'Metadata', Subtype: 'XML' });
  doc.catalog.set(PDFName.of('Metadata'), ctx.register(meta));
  const profil = ctx.flateStream(icc, { N: 3 });
  const intent = ctx.obj({
    Type: 'OutputIntent', S: 'GTS_PDFA1',
    OutputConditionIdentifier: PDFString.of('sRGB IEC61966-2.1'), Info: PDFString.of('sRGB IEC61966-2.1'),
    DestOutputProfile: ctx.register(profil),
  });
  doc.catalog.set(PDFName.of('OutputIntents'), ctx.obj([ctx.register(intent)]));
  return doc.save({ useObjectStreams: false });
}
