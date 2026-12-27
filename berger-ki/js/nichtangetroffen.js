// „Kunde nicht angetroffen“: Der Monteur meldet in der Mitarbeiter-App Uhrzeit,
// kurze Notiz und Foto (Meldung 'notiz' mit daten.nichtAngetroffen). Das Büro
// bekommt einen Vorschlag: Ausfallrechnung (Anfahrt + Ausfallpauschale aus dem
// Preisblatt) oder Mail für einen neuen Termin. Gespeichert am Projekt
// (p.nichtAngetroffen). Reine Logik (tests/runde20.test.mjs). Keine Rechtsberatung.

export const NA_HINWEIS = 'Eine Ausfallpauschale darf nur berechnet werden, wenn sie vereinbart ist (z. B. in den AGB oder der Auftragsbestätigung) und der Termin verbindlich abgesprochen war. Keine Rechtsberatung.';
export const NA_MAX = 30;
const txt = (s, n = 300) => String(s ?? '').trim().slice(0, n);
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** Meldungsdaten aus der Mitarbeiter-App prüfen. */
export function nichtAngetroffenMeldung(d = {}) {
  const uhr = /^\d{1,2}:\d{2}$/.test(String(d.uhrzeit || '').trim()) ? String(d.uhrzeit).trim().padStart(5, '0') : '';
  if (!uhr) throw new Error('Bitte die Uhrzeit angeben.');
  const datum = /^\d{4}-\d{2}-\d{2}$/.test(d.datum || '') ? d.datum : '';
  if (!datum) throw new Error('Bitte das Datum angeben.');
  const wartezeit = Math.max(0, Math.min(240, Math.round(Number(d.wartezeit) || 0)));
  const fotos = (Array.isArray(d.fotos) ? d.fotos : []).filter((f) => f && (f.pfad || f.url)).slice(0, 3).map((f) => ({ pfad: txt(f.pfad, 300), url: txt(f.url, 600) }));
  return { datum, uhrzeit: uhr, wartezeit, geklingelt: !!d.geklingelt, angerufen: !!d.angerufen, zettel: !!d.zettel, notiz: txt(d.notiz, 400), fotos, terminId: txt(d.terminId, 64) };
}

export function nichtAngetroffenText(x) {
  const was = [x.geklingelt && 'geklingelt', x.angerufen && 'angerufen', x.zettel && 'Nachricht hinterlassen'].filter(Boolean).join(', ');
  return `Kunde nicht angetroffen am ${x.datum.split('-').reverse().join('.')} um ${x.uhrzeit} Uhr${x.wartezeit ? `, ${x.wartezeit} Min. gewartet` : ''}${was ? ` (${was})` : ''}${x.notiz ? ` – ${x.notiz}` : ''}`;
}

/** Meldung ins Projekt übernehmen (doppelte zählen einmal). */
export function nichtAngetroffenUebernehmen(p, m) {
  if ((p.nichtAngetroffen || []).some((x) => x.id === m.id)) return p;
  const e = { id: m.id, ...m.daten.nichtAngetroffen, von: m.name || '', mitarbeiterId: m.mitarbeiterId || '', am: m.am, status: 'offen' };
  return { ...p, nichtAngetroffen: [...(p.nichtAngetroffen || []), e].slice(-NA_MAX) };
}

export const naOffen = (projekte = []) => projekte.flatMap((p) => (p && !p._geloescht ? (p.nichtAngetroffen || []).filter((x) => x.status === 'offen').map((x) => ({ p, x })) : []));

export function naErledigen(p, id, status, { jetzt = new Date().toISOString(), projektId = '' } = {}) {
  if (!['rechnung', 'termin', 'verworfen', 'offen'].includes(status)) throw new Error('Unbekannter Status.');
  return { ...p, nichtAngetroffen: (p.nichtAngetroffen || []).map((x) => (x.id === id ? { ...x, status, erledigtAm: jetzt, ...(projektId ? { ausfallProjektId: projektId } : {}) } : x)) };
}

/** Pauschale „Ausfall/Leerfahrt“ im Preisblatt finden. */
export function ausfallPauschale(pb = {}) {
  return (pb.pauschalen || []).find((x) => /ausfall|leerfahrt|nicht angetroffen|vergebliche/i.test(x.name || '')) || null;
}

/**
 * Positionen für die Ausfallrechnung: Anfahrt (Zonen) und Ausfallpauschale.
 * Ohne Pauschale im Preisblatt: Arbeitszeit für die Wartezeit nach Stundensatz.
 */
export function ausfallPositionen(x, { pb = {}, anfahrt = null, stundensatz = 0, neueId = () => '' } = {}) {
  const pos = [];
  if (anfahrt?.preis) pos.push({ id: neueId(), art: 'sonstiges', kdZusatz: 'anfahrt', bezeichnung: 'Anfahrt (vergeblich)', beschreibung: `Entfernung ca. ${String(anfahrt.km).replace('.', ',')} km (${anfahrt.zone})`, menge: 1, einheit: 'psch.', einzelpreis: cent(anfahrt.preis) });
  const pa = ausfallPauschale(pb);
  const am = `am ${x.datum.split('-').reverse().join('.')} um ${x.uhrzeit} Uhr`;
  if (pa) pos.push({ id: neueId(), art: 'sonstiges', bezeichnung: pa.name, beschreibung: `Vereinbarter Termin ${am} – Kunde nicht angetroffen.`, menge: 1, einheit: pa.einheit === 'pauschal' || !pa.einheit ? 'psch.' : pa.einheit, einzelpreis: cent(pa.preis) });
  else if (stundensatz > 0) {
    const h = Math.max(0.25, Math.round(((x.wartezeit || 15) / 60) * 4) / 4);
    pos.push({ id: neueId(), art: 'arbeit', bezeichnung: 'Wartezeit / Ausfallzeit', beschreibung: `Vereinbarter Termin ${am} – Kunde nicht angetroffen.`, menge: h, einheit: 'Std.', einzelpreis: cent(stundensatz) });
  }
  return { positionen: pos, ohnePauschale: !pa };
}

/** Mail an den Kunden: neuer Termin. */
export function neuerTerminMail(x, { kunde = '', betrieb = {}, titel = '' } = {}) {
  return {
    betreff: `Unser Termin am ${x.datum.split('-').reverse().join('.')}${titel ? ` – ${titel}` : ''}`,
    text: `Guten Tag${kunde ? ` ${kunde}` : ''},\n\nam ${x.datum.split('-').reverse().join('.')} um ${x.uhrzeit} Uhr waren wir wie vereinbart bei Ihnen, haben Sie aber leider nicht angetroffen.\n\nBitte melden Sie sich für einen neuen Termin – telefonisch${betrieb.telefon ? ` unter ${betrieb.telefon}` : ''} oder per Antwort auf diese Mail.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname || ''}`,
  };
}
