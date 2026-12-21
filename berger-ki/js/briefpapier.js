// Briefpapier: eigenes Briefpapier (PDF oder Bild) als Hintergrund unter die
// Kunden-PDFs legen – erste Seite und Folgeseiten getrennt. Der Inhalt der
// Seiten (Text, Links, Anhänge) bleibt unverändert, das Briefpapier kommt in
// einem eigenen Inhaltsstrom DAVOR (liegt also darunter).
// PDFLib wird übergeben (Browser: vendor/pdf-lib.min.js), damit die Logik in
// Node testbar ist (tests/briefpapier.test.mjs).

export const BRIEFPAPIER_MAX = 5 * 1024 * 1024;
export const FOLGE_MODI = { gleich: 'wie die erste Seite', eigen: 'eigenes Briefpapier', leer: 'ohne Briefpapier' };

/** Art einer Briefpapier-Datei aus MIME-Typ bzw. den ersten Bytes. */
export function briefpapierTyp(bytes, mime = '') {
  const b = bytes || new Uint8Array();
  if (/pdf/i.test(mime) || (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46)) return 'pdf';
  if (/png/i.test(mime) || (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)) return 'png';
  if (/jpe?g/i.test(mime) || (b[0] === 0xff && b[1] === 0xd8)) return 'jpg';
  return null;
}

/** Einstellungen bereinigen (betrieb.briefpapier). */
export function briefpapierEinstellung(e = {}) {
  return {
    aktiv: !!e.aktiv && !!e.erste?.url,
    erste: e.erste?.url ? { url: e.erste.url, pfad: e.erste.pfad || '', typ: e.erste.typ, name: e.erste.name || '' } : null,
    folge: e.folge?.url ? { url: e.folge.url, pfad: e.folge.pfad || '', typ: e.folge.typ, name: e.folge.name || '' } : null,
    folgeModus: FOLGE_MODI[e.folgeModus] ? e.folgeModus : 'gleich',
    // Logo/Firmenname oben und die Fußzeile stehen meist schon auf dem Briefpapier
    ohneKopf: e.ohneKopf !== false,
    ohneFuss: !!e.ohneFuss,
    // Abstand des Textes vom oberen Rand auf Folgeseiten (mm)
    folgeOben: Math.min(80, Math.max(15, Math.round(Number(e.folgeOben) || 25))),
  };
}

/** Welches Briefpapier auf Seite i (0-basiert): 'erste' | 'folge' | null. */
export function briefpapierFuerSeite(i, einst) {
  if (i === 0) return 'erste';
  if (einst.folgeModus === 'leer') return null;
  if (einst.folgeModus === 'eigen') return einst.folge ? 'folge' : null;
  return 'erste';
}

async function einbetten(PDFLib, ziel, datei) {
  if (!datei) return null;
  const typ = briefpapierTyp(datei.bytes, datei.typ === 'pdf' ? 'application/pdf' : '');
  if (typ === 'pdf') {
    const quelle = await PDFLib.PDFDocument.load(datei.bytes, { ignoreEncryption: true });
    if (!quelle.getPageCount()) throw new Error('Das Briefpapier-PDF hat keine Seite.');
    const [seite] = await ziel.embedPdf(quelle, [0]);
    return { art: 'pdf', obj: seite };
  }
  if (typ === 'png') return { art: 'bild', obj: await ziel.embedPng(datei.bytes) };
  if (typ === 'jpg') return { art: 'bild', obj: await ziel.embedJpg(datei.bytes) };
  throw new Error('Briefpapier bitte als PDF, PNG oder JPG.');
}

/**
 * Legt das Briefpapier unter alle Seiten von `pdfBytes`.
 * dateien: { erste: { bytes, typ }, folge?: { bytes, typ } }
 * Liefert die neuen PDF-Bytes.
 */
export async function mitBriefpapier(PDFLib, pdfBytes, dateien, einst) {
  const doc = await PDFLib.PDFDocument.load(pdfBytes, { updateMetadata: false });
  const erste = await einbetten(PDFLib, doc, dateien.erste);
  const folge = einst.folgeModus === 'eigen' ? await einbetten(PDFLib, doc, dateien.folge) : null;
  const vorlagen = { erste, folge };
  doc.getPages().forEach((seite, i) => {
    const v = vorlagen[briefpapierFuerSeite(i, einst)];
    if (!v) return;
    const { width, height } = seite.getSize();
    // Ganze Seite füllen (Briefpapier ist A4 wie das Dokument)
    if (v.art === 'pdf') seite.drawPage(v.obj, { x: 0, y: 0, width, height });
    else seite.drawImage(v.obj, { x: 0, y: 0, width, height });
    // Den eben angehängten Inhaltsstrom an den Anfang stellen: darunter statt darüber
    const inhalt = seite.node.Contents();
    if (inhalt instanceof PDFLib.PDFArray && inhalt.size() > 1) {
      const letzter = inhalt.get(inhalt.size() - 1);
      inhalt.remove(inhalt.size() - 1);
      inhalt.insert(0, letzter);
    }
  });
  return doc.save({ useObjectStreams: false });
}
