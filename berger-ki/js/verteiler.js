// Berger KI Software - Verteiler-Beschriftung und Stromkreisliste aus den
// Stromkreisen eines Prüfprotokolls (pruefung.js). Reine Logik
// (tests/verteiler.test.mjs), das PDF baut pdf.js (verteilerPdf).

const de = (n) => String(n ?? '').replace('.', ',');

/** Kurzform des Schutzorgans, z. B. "B16", "C32", "gG 35". */
export function schutzText(sk) {
  if (!sk.schutz && !sk.in) return '';
  const inn = de(sk.in || '');
  return /^(gG|NH)$/.test(sk.schutz || '') ? `${sk.schutz} ${inn} A`.trim() : `${sk.schutz || ''}${inn}`;
}

/** Leitung, z. B. "NYM-J 3x1,5". */
export function leitungText(sk) {
  const q = sk.adern && sk.querschnitt ? `${sk.adern}x${de(sk.querschnitt)}` : sk.querschnitt ? `${de(sk.querschnitt)} mm²` : '';
  return [sk.leitung, q].filter(Boolean).join(' ');
}

/**
 * Stromkreise nach Fehlerstromschutz gruppiert: aufeinanderfolgende Kreise mit
 * gleichem RCD (I_Δn + Typ) bilden eine Gruppe "FI 1", "FI 2" …; Kreise ohne
 * RCD stehen in "ohne RCD". Leere Kreise (ohne Nr. und Bezeichnung) fallen weg.
 */
export function verteilerGruppen(stromkreise = []) {
  const gruppen = [];
  let fi = 0;
  for (const sk of stromkreise) {
    if (!String(sk.nr || '').trim() && !String(sk.bezeichnung || '').trim()) continue;
    const rcd = Number(String(sk.rcd || '').replace(',', '.')) || 0;
    const schluessel = rcd ? `${rcd}|${sk.rcdTyp || ''}` : '';
    const letzte = gruppen.at(-1);
    if (!letzte || letzte.schluessel !== schluessel || (!schluessel && letzte.schluessel)) {
      if (schluessel) fi += 1;
      gruppen.push({ schluessel, titel: schluessel ? `FI ${fi} · ${rcd} mA${sk.rcdTyp ? ` Typ ${sk.rcdTyp}` : ''}` : 'ohne Fehlerstromschutz', kreise: [] });
    }
    gruppen.at(-1).kreise.push({ nr: String(sk.nr || '').trim(), bezeichnung: String(sk.bezeichnung || '').trim() || '–', schutz: schutzText(sk), leitung: leitungText(sk), fi: schluessel ? `FI ${fi}` : '' });
  }
  return gruppen;
}

/** Flache Liste für die Legende. */
export const verteilerZeilen = (stromkreise) => verteilerGruppen(stromkreise).flatMap((g) => g.kreise);
