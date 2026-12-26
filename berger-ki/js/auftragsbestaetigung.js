// Automatische Auftragsbestätigung nach Online-Annahme eines Angebots oder
// Nachtrags: PDF in die Projektablage, Mail-Entwurf an den Kunden, Aufgabe
// „AB senden“ auf der Startseite. Reine Logik (tests/runde9.test.mjs).

/**
 * Braucht dieses Projekt (noch) eine automatische AB? seit: nur Annahmen ab
 * diesem Zeitpunkt (ältere Aufträge bekommen nicht nachträglich eine AB).
 */
export function abFaellig(p, betrieb = {}, { seit = '' } = {}) {
  if (betrieb.abAutomatisch === false || p?._geloescht) return false;
  if (seit && String(p?.angebotLink?.antwortAm || p?.angebot?.unterschrift?.zeitpunkt || '') < seit) return false;
  return p?.angebotLink?.status === 'angenommen' && !!p.angebot?.unterschrift && !p.angebot?.abAuto;
}

/** Online beauftragte Nachträge ohne Bestätigung. */
export function nachtraegeOhneAb(p, betrieb = {}, { seit = '' } = {}) {
  if (betrieb.abAutomatisch === false) return [];
  return (p?.nachtraege || []).filter((n) => n.status === 'angenommen' && n.link?.status === 'angenommen' && !n.abAuto && (!seit || String(n.link.antwortAm || '') >= seit));
}

/** Merker nach dem Ablegen (Angebot oder Nachtrag). */
export function abVermerk({ akteId = '', name = '', jetzt = new Date().toISOString() } = {}) {
  return { akteId, name: String(name).slice(0, 120), am: jetzt, gesendet: '' };
}

/** Offene „AB senden“-Aufgaben eines Projekts: [{ art:'angebot'|'nachtrag', id, nummer, ab }]. */
export function abZuSenden(p) {
  const out = [];
  if (p?.angebot?.abAuto && !p.angebot.abAuto.gesendet) out.push({ art: 'angebot', id: '', nummer: p.angebot.nummer || '', ab: p.angebot.abAuto });
  for (const n of p?.nachtraege || []) if (n.abAuto && !n.abAuto.gesendet) out.push({ art: 'nachtrag', id: n.id, nummer: n.nummer || '', ab: n.abAuto });
  return out;
}

/** Als gesendet markieren. */
export function abGesendet(p, { art, id = '' }, jetzt = new Date().toISOString()) {
  if (art === 'angebot') return { ...p, angebot: { ...p.angebot, abAuto: { ...p.angebot.abAuto, gesendet: jetzt } } };
  return { ...p, nachtraege: (p.nachtraege || []).map((n) => (n.id === id && n.abAuto ? { ...n, abAuto: { ...n.abAuto, gesendet: jetzt } } : n)) };
}

/** Mail-Entwurf an den Kunden. anrede: briefAnredeText(kunde). */
export function abMail({ p, nachtrag = null, anrede = 'Guten Tag,', betrieb = {}, ausfuehrung = '' }) {
  const gruss = `Mit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname || ''}`.trim();
  const wann = ausfuehrung ? `\n\nGeplante Ausführung: ${ausfuehrung}.` : '';
  if (nachtrag) {
    return {
      betreff: `Bestätigung Ihres Nachtragsauftrags ${nachtrag.nummer || ''}`.trim(),
      text: `${anrede}\n\nvielen Dank für Ihre Beauftragung des Nachtrags ${nachtrag.nummer || ''}${nachtrag.titel ? ` („${nachtrag.titel}“)` : ''}. Anbei erhalten Sie den unterschriebenen Nachtrag als Bestätigung.${wann}\n\n${gruss}`,
    };
  }
  const a = p.angebot || {};
  const wahl = (a.wahl || []).length ? ' inklusive der von Ihnen gewählten Positionen' : '';
  const plan = (p.zahlungsplan || []).length ? ' Der vereinbarte Zahlungsplan steht in der Bestätigung.' : '';
  return {
    betreff: `Auftragsbestätigung zu Angebot ${a.nummer || ''}`.trim(),
    text: `${anrede}\n\nvielen Dank für Ihren Auftrag. Anbei erhalten Sie unsere Auftragsbestätigung zu Angebot ${a.nummer || ''}${wahl}.${plan}${wann}\n\n${gruss}`,
  };
}

/** Vorschlag für „Geplante Ausführung“ aus dem nächsten Termin. */
export function ausfuehrungVorschlag(p, heute, formatDatum = (d) => d) {
  const t = (p?.termine || []).filter((x) => x.datum >= heute).sort((a, b) => a.datum.localeCompare(b.datum))[0];
  return t ? `ab ${formatDatum(t.datum)}` : '';
}
