// Zugangshinweise am Objekt: Hund, Klingel, Parken, Zählerschrank, Hauptsicherung …
// Einmal beim Kunden gepflegt (kunde.zugang), je Auftrag überschreibbar (projekt.zugang).
// Erscheinen in der Mitarbeiter-App, in der Tour und im Kundendienstauftrag.

export const ZUGANG_MARKEN = [
  ['hund', '🐕 Hund im Haus'],
  ['anrufen', '📞 Vorher anrufen'],
  ['nachbar', '🔔 Beim Nachbarn klingeln'],
  ['hausmeister', '🧑‍🔧 Hausmeister öffnet'],
  ['schuhe', '👟 Schuhe aus / Überzieher'],
  ['parken', '🅿 Parken schwierig'],
  ['treppe', '🪜 Kein Aufzug / enge Treppe'],
  ['ruhe', '🤫 Ruhezeiten beachten'],
  ['allergie', '⚠ Bitte nicht rauchen / Staub vermeiden'],
];
const MARKE_TEXT = Object.fromEntries(ZUGANG_MARKEN);
export const ZUGANG_FELDER = [
  ['klingel', 'Klingel / Zugang', 'z. B. Hintereingang, Klingel „Meier 2. OG“'],
  ['parkplatz', 'Parken', 'z. B. Hof, Einfahrt links, Parkhaus Nord'],
  ['zaehler', 'Zählerschrank', 'z. B. Keller, Raum hinter der Waschküche'],
  ['hauptsicherung', 'Hauptsicherung / HAK', 'z. B. Hausanschlussraum, Schlüssel beim Hausmeister'],
  ['notiz', 'Sonstiges', 'z. B. Alarmanlage: Code beim Kunden erfragen'],
];
export const ZUGANG_HINWEIS = 'Keine Codes, Passwörter oder Alarmanlagen-PINs eintragen – die Hinweise sehen alle eingeteilten Mitarbeiter.';

const text = (v, n = 200) => String(v ?? '').trim().slice(0, n);

/** Zugangshinweise aus Formulardaten (Felder z_<feld>, Marken zm_<marke>). */
export function zugangAusFormular(d = {}) {
  const marken = ZUGANG_MARKEN.map(([k]) => k).filter((k) => d[`zm_${k}`]);
  const z = { marken };
  for (const [k] of ZUGANG_FELDER) { const v = text(d[`z_${k}`], k === 'notiz' ? 400 : 160); if (v) z[k] = v; }
  return zugangLeer(z) ? null : z;
}

export const zugangLeer = (z) => !z || (!(z.marken || []).length && !ZUGANG_FELDER.some(([k]) => text(z[k])));

/** Hinweise für einen Auftrag: Projekt überschreibt Kunde feldweise, Marken werden vereinigt. */
export function zugangFuer(kunde, projekt) {
  const k = kunde?.zugang || {};
  const p = projekt?.zugang || {};
  const z = { marken: [...new Set([...(k.marken || []), ...(p.marken || [])])].filter((m) => MARKE_TEXT[m]) };
  for (const [f] of ZUGANG_FELDER) { const v = text(p[f]) || text(k[f]); if (v) z[f] = v; }
  return zugangLeer(z) ? null : z;
}

/** Kurztext (eine Zeile) für Tour und Listen. */
export function zugangKurz(z, tx = (x) => x) {
  if (zugangLeer(z)) return '';
  return [...(z.marken || []).map((m) => tx(MARKE_TEXT[m])), z.klingel ? `${tx('Zugang')}: ${z.klingel}` : '', z.parkplatz ? `${tx('Parken')}: ${z.parkplatz}` : ''].filter(Boolean).join(' · ');
}

/** Zeilen für die Detailanzeige: [[titel, text], …] */
export function zugangZeilen(z, tx = (x) => x) {
  if (zugangLeer(z)) return [];
  const zeilen = (z.marken || []).map((m) => [tx(MARKE_TEXT[m]), '']);
  for (const [f, titel] of ZUGANG_FELDER) if (z[f]) zeilen.push([tx(titel), z[f]]);
  return zeilen;
}

/** Warnt bei Feldern, die nach Codes/PINs aussehen. */
export function zugangWarnung(z) {
  if (zugangLeer(z)) return '';
  const alle = ZUGANG_FELDER.map(([f]) => z[f] || '').join(' ');
  return /\b(pin|passwort|kennwort|code)\b\s*[:=]?\s*\d{3,}/i.test(alle) || /\b\d{4,8}\s*#/.test(alle) ? 'Das sieht nach einem Code oder einer PIN aus – bitte nicht in den Zugangshinweisen speichern.' : '';
}
