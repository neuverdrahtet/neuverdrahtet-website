// Schadensmeldung: Mitarbeiter meldet aus der App einen Schaden beim Kunden,
// am Fahrzeug oder am Werkzeug – mit Fotos und Hergang. Das Büro führt den
// Vorgang (Status, Kosten auf den Auftrag) und erstellt einen Entwurf für die
// Meldung an die Versicherung. Keine Diagnosen, keine Angaben zu Verletzungen.

export const SCHADEN_ARTEN = [['kunde', 'Beim Kunden (Sachschaden)'], ['fahrzeug', 'Am Firmenfahrzeug'], ['werkzeug', 'Werkzeug/Gerät'], ['sonstiges', 'Sonstiges']];
export const SCHADEN_ICON = { kunde: '🏠', fahrzeug: '🚐', werkzeug: '🧰', sonstiges: '💥' };
export const SCHADEN_STATUS = [['gemeldet', 'gemeldet'], ['inBearbeitung', 'in Bearbeitung'], ['versicherung', 'bei der Versicherung'], ['reguliert', 'reguliert'], ['abgeschlossen', 'abgeschlossen']];
export const SCHADEN_STATUS_NAME = Object.fromEntries(SCHADEN_STATUS);
export const SCHADEN_PRAEFIX = '💥 Schaden';
export const SCHADEN_HINWEIS = 'Schaden sofort melden, nichts zusagen oder anerkennen. Fristen und Deckung stehen im Versicherungsvertrag – keine Rechtsberatung.';
export const PERSON_HINWEIS = 'Ist jemand verletzt? Erst Erste Hilfe und Notruf 112. Verletzungen gehören ins Verbandbuch bzw. als Unfallanzeige an die BG – nicht in diese Meldung.';

const text = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const isoOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');

/** Prüft die Eingabe aus der App. */
export function schadenAusEingabe(e, { heute }) {
  const art = SCHADEN_ARTEN.some(([k]) => k === e?.art) ? e.art : '';
  if (!art) throw new Error('Wo ist der Schaden entstanden?');
  const was = text(e.was, 200);
  if (was.length < 3) throw new Error('Was ist beschädigt? (z. B. Parkett im Flur, Stoßstange hinten)');
  const hergang = text(e.hergang, 1500);
  if (hergang.length < 10) throw new Error('Bitte kurz beschreiben, wie es passiert ist.');
  const datum = isoOk(e.datum) ? e.datum : heute;
  if (datum > heute) throw new Error('Das Datum liegt in der Zukunft.');
  const fotos = (e.fotos || []).filter((f) => f?.url).slice(0, 4).map((f) => ({ url: String(f.url), pfad: String(f.pfad || '') }));
  return {
    art, was, hergang, datum, uhrzeit: /^\d{2}:\d{2}$/.test(e.uhrzeit || '') ? e.uhrzeit : '',
    fahrzeugId: art === 'fahrzeug' ? text(e.fahrzeugId, 64) : '', fahrzeugName: art === 'fahrzeug' ? text(e.fahrzeugName, 80) : '',
    gegner: text(e.gegner, 300), zeugen: text(e.zeugen, 300), kundeInformiert: !!e.kundeInformiert, personen: !!e.personen, fotos,
  };
}

export const schadenText = (s) => `${SCHADEN_PRAEFIX} ${SCHADEN_ICON[s.art] || ''}: ${s.was}${s.personen ? ' · ⚠ Personen betroffen' : ''}`.replace(/\s+/g, ' ');

/** Eintrag im Projekt aus der Meldung. */
export function schadenEintrag(m) {
  const s = m.daten.schaden;
  return { id: m.id, ...s, status: 'gemeldet', gemeldetVon: text(m.name, 80), mitarbeiterId: m.mitarbeiterId || '', gemeldetAm: m.am, kosten: 0, versicherungNr: '', notiz: '', verlauf: [{ status: 'gemeldet', am: String(m.am).slice(0, 10), wer: text(m.name, 80) }] };
}

/** Status/Kosten ändern. */
export function schadenAendern(p, id, { status, kosten, versicherungNr, notiz, regulierung }, { heute, wer = '' }) {
  const liste = p.schaeden || [];
  const alt = liste.find((x) => x.id === id);
  if (!alt) throw new Error('Schaden nicht gefunden.');
  const st = status && SCHADEN_STATUS_NAME[status] ? status : alt.status;
  const k = kosten === undefined || kosten === '' ? alt.kosten : Math.round(Number(String(kosten).replace(',', '.')) * 100) / 100;
  if (!Number.isFinite(k) || k < 0) throw new Error('Kosten bitte als Betrag angeben.');
  const r = regulierung === undefined || regulierung === '' ? alt.regulierung || 0 : Math.round(Number(String(regulierung).replace(',', '.')) * 100) / 100;
  if (!Number.isFinite(r) || r < 0) throw new Error('Regulierung bitte als Betrag angeben.');
  const neu = { ...alt, status: st, kosten: k, regulierung: r, versicherungNr: versicherungNr === undefined ? alt.versicherungNr : text(versicherungNr, 60), notiz: notiz === undefined ? alt.notiz : text(notiz, 1000) };
  if (st !== alt.status) neu.verlauf = [...(alt.verlauf || []), { status: st, am: heute, wer: text(wer, 80) }].slice(-30);
  return { ...p, schaeden: liste.map((x) => (x.id === id ? neu : x)) };
}

/** Offene Schäden über alle Projekte: [{ s, projekt }]. */
export function offeneSchaeden(projekte = []) {
  return projekte.filter((p) => !p._geloescht).flatMap((p) => (p.schaeden || []).filter((s) => !['abgeschlossen', 'reguliert'].includes(s.status)).map((s) => ({ s, projekt: p })))
    .sort((a, b) => String(b.s.gemeldetAm).localeCompare(String(a.s.gemeldetAm)));
}

/** Alle Schäden (für die Übersicht, neueste zuerst). */
export function alleSchaeden(projekte = []) {
  return projekte.filter((p) => !p._geloescht).flatMap((p) => (p.schaeden || []).map((s) => ({ s, projekt: p }))).sort((a, b) => String(b.s.gemeldetAm).localeCompare(String(a.s.gemeldetAm)));
}

/** Eigenanteil = Kosten − Regulierung (nicht negativ). */
export const eigenanteil = (s) => Math.max(0, Math.round(((Number(s.kosten) || 0) - (Number(s.regulierung) || 0)) * 100) / 100);

/** Kosten-Eintrag für die Nachkalkulation (id schaden-<id>). */
export function schadenEinkauf(s) {
  const betrag = eigenanteil(s);
  if (!(betrag > 0)) return null;
  return { id: `schaden-${s.id}`, datum: s.datum, art: 'sonstiges', lieferant: 'Schaden', text: `Schaden (Eigenanteil): ${s.was}`, betrag };
}

/** Text für die Schadenmeldung an die Versicherung (Entwurf, wird vom Betrieb geprüft). */
export function versicherungText(s, { betrieb = {}, projekt = null, kunde = '', ort = '' } = {}) {
  const z = [];
  z.push(`Schadenmeldung – ${SCHADEN_ARTEN.find(([k]) => k === s.art)?.[1] || ''}`);
  if (betrieb.versicherungsnummer) z.push(`Versicherungsschein-Nr.: ${betrieb.versicherungsnummer}`);
  if (s.versicherungNr) z.push(`Schaden-Nr. der Versicherung: ${s.versicherungNr}`);
  z.push(`Versicherungsnehmer: ${[betrieb.firmenname, betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')}`);
  z.push(`Schadentag: ${s.datum}${s.uhrzeit ? `, ${s.uhrzeit} Uhr` : ''}`);
  if (projekt) z.push(`Auftrag: ${projekt}`);
  if (kunde) z.push(`Geschädigter / Auftraggeber: ${kunde}`);
  if (ort) z.push(`Schadenort: ${ort}`);
  if (s.fahrzeugName) z.push(`Fahrzeug: ${s.fahrzeugName}`);
  z.push(`Beschädigt: ${s.was}`);
  z.push(`Hergang: ${s.hergang}`);
  if (s.gegner) z.push(`Beteiligte: ${s.gegner}`);
  if (s.zeugen) z.push(`Zeugen: ${s.zeugen}`);
  z.push(`Gemeldet von: ${s.gemeldetVon || ''}`);
  if (s.kosten) z.push(`Geschätzte Schadenhöhe: ${Number(s.kosten).toFixed(2).replace('.', ',')} €`);
  z.push(`Fotos: ${(s.fotos || []).length}`);
  z.push('Ein Anerkenntnis der Haftung ist mit dieser Meldung nicht verbunden.');
  return z.join('\n');
}
