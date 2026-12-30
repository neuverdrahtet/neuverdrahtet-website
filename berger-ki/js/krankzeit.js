// „Krank“ in der Zeiterfassung (Offene Punkte #62): Zeiteinträge liest jedes
// Büro-Konto, die Tätigkeit „Krank“ verriete den Grund. Mit getrennter
// Personalakte (CONFIG.personalGetrennt) wird daraus ein Krank-Tag in der
// Akte des Mitarbeiters (art 'krank'); store.js legt ihn vollständig nur in
// der Personalakte ab, im Mitarbeiter-Dokument steht neutral „abwesend“.
// Der Lohnexport rechnet Krank-Tage aus der Akte bereits ab (lohn.js).
// Bestehende Zeiteinträge bleiben unverändert (abgerechnete Monate).

export const istKrankTaetigkeit = (t) => /^krank/i.test(String(t || '').trim());

/**
 * Krank-Tag aus den Formulardaten der Zeiterfassung.
 * minuten: erfasste Nettozeit; proTag: Soll-Minuten je Arbeitstag (0 = unbekannt).
 * Bis zur Hälfte des Solls gilt der Tag als halber Tag.
 */
export function krankTagAusZeit({ datum, minuten = 0, proTag = 0, id }) {
  const halb = proTag > 0 && minuten > 0 && minuten <= proTag / 2;
  return { id, art: 'krank', von: datum, bis: datum, ...(halb ? { halb: true } : {}) };
}

/** Mitarbeiter mit eingetragenem Krank-Tag (gleicher Tag schon krank: unverändert). */
export function mitKrankTag(m, tag) {
  const liste = Array.isArray(m?.abwesenheiten) ? m.abwesenheiten : [];
  const schon = liste.some((a) => a?.art === 'krank' && a.von <= tag.von && a.bis >= tag.bis);
  return schon ? { m, neu: false } : { m: { ...m, abwesenheiten: [...liste, tag] }, neu: true };
}
