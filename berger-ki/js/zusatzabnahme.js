import { linkInhalt, summen, formatEuro, entscheideNachtrag } from './logik.js';

// Von der Baustelle: Zusatzarbeiten melden (→ Nachtrag im Büro) und Abnahme
// mit Kundenunterschrift in der Mitarbeiter-App. Beides reist als Meldung der
// Art „notiz“ mit festem Textanfang; die Abnahme trägt ihre Daten zusätzlich
// im Feld „abnahme“. Reine Logik (tests/zusatzabnahme.test.mjs).

// ---------------------------------------------------------------------------
// Zusatzarbeiten („Zusatz: 2 Steckdosen Küche“)
// ---------------------------------------------------------------------------
export const ZUSATZ_PRAEFIX = '➕ Zusatz: ';
export const ZUSATZ_STATUS = { offen: 'Offen', nachtrag: 'Nachtrag erstellt', verworfen: 'Verworfen' };
const txt = (t, n = 500) => String(t ?? '').trim().slice(0, n);

export function zusatzText(text) {
  const t = txt(text, 480);
  if (!t) throw new Error('Bitte beschreiben, was zusätzlich gemacht werden soll.');
  return `${ZUSATZ_PRAEFIX}${t}`;
}

/** { text } aus einer Notiz mit Zusatz-Anfang, sonst null. */
export function zusatzAusNotiz(text) {
  const t = String(text || '');
  if (!t.startsWith(ZUSATZ_PRAEFIX)) return null;
  const rest = t.slice(ZUSATZ_PRAEFIX.length).trim();
  return rest ? { text: rest } : null;
}

/** Eintrag im Projekt (projekt.zusatzarbeiten) aus der Meldung. */
export function zusatzEintrag(m, z) {
  return { id: String(m.id), text: txt(z.text), von: txt(m.name, 80), mitarbeiterId: String(m.mitarbeiterId || ''), am: String(m.am || ''), status: 'offen', nachtragId: '' };
}

export const offeneZusaetze = (p) => (p.zusatzarbeiten || []).filter((z) => z.status === 'offen');

/** Status setzen (nachtrag mit nachtragId oder verworfen). */
export function zusatzStatus(p, id, status, { nachtragId = '' } = {}) {
  if (!ZUSATZ_STATUS[status]) throw new Error('Unbekannter Status.');
  return { ...p, zusatzarbeiten: (p.zusatzarbeiten || []).map((z) => (z.id === id ? { ...z, status, nachtragId: status === 'nachtrag' ? String(nachtragId) : '' } : z)) };
}

/**
 * Für das Baustellenblatt: die letzten 20 Zusatzmeldungen mit Stand; ist der
 * Nachtrag beauftragt, sieht das Team „beauftragt“ und darf loslegen.
 */
export function zusaetzeFuerTeam(p) {
  const nt = new Map((p.nachtraege || []).map((n) => [n.id, n]));
  return (p.zusatzarbeiten || []).slice(-20).map((z) => {
    const n = z.nachtragId ? nt.get(z.nachtragId) : null;
    const stand = z.status === 'verworfen' ? 'verworfen' : !n ? 'offen' : n.status === 'angenommen' ? 'beauftragt' : n.status === 'abgelehnt' ? 'abgelehnt' : 'angeboten';
    return { id: z.id, text: z.text, von: z.von, am: z.am, stand };
  });
}

/** Vorschlag für einen Nachtrag aus einer oder mehreren Zusatzmeldungen. */
export function nachtragVorschlag(zusaetze = []) {
  const texte = zusaetze.map((z) => z.text).filter(Boolean);
  return {
    titel: texte.length === 1 ? texte[0].slice(0, 80) : `Zusatzarbeiten (${texte.length})`,
    grund: `Von der Baustelle gemeldet${zusaetze[0]?.von ? ` (${[...new Set(zusaetze.map((z) => z.von).filter(Boolean))].join(', ')})` : ''}:\n${texte.map((t) => `- ${t}`).join('\n')}`,
  };
}

// ---------------------------------------------------------------------------
// Abnahme auf der Baustelle (Mitarbeiter-App): Checkliste, offene Mängel,
// Unterschrift des Kunden. Das Büro übernimmt sie als projekt.abnahme.
// ---------------------------------------------------------------------------
export const ABNAHME_PRAEFIX = '✅ Abnahme: ';
export const ABNAHME_PUNKTE = [
  { id: 'vollstaendig', text: 'Arbeiten vollständig ausgeführt' },
  { id: 'funktion', text: 'Anlage in Betrieb genommen, Funktion vorgeführt' },
  { id: 'einweisung', text: 'Kunde in die Bedienung eingewiesen' },
  { id: 'unterlagen', text: 'Unterlagen und Prüfprotokoll übergeben' },
  { id: 'sauber', text: 'Arbeitsbereich sauber hinterlassen' },
];
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const BILD = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

/** Prüft die Angaben aus der App und liefert die Meldungsdaten (notiz mit Feld abnahme). */
export function abnahmeMeldung({ datum, punkte = [], maengel = '', bemerkung = '', unterschrift } = {}) {
  if (!DATUM.test(String(datum || ''))) throw new Error('Bitte ein Datum angeben.');
  if (!unterschrift?.bild || !BILD.test(unterschrift.bild) || unterschrift.bild.length > 290000) throw new Error('Bitte den Kunden unterschreiben lassen.');
  if (!txt(unterschrift.name, 100)) throw new Error('Bitte den Namen des Kunden angeben.');
  const ids = ABNAHME_PUNKTE.map((x) => x.id);
  const abnahme = {
    datum,
    punkte: [...new Set(punkte.map(String))].filter((id) => ids.includes(id)),
    maengel: txt(maengel, 2000),
    bemerkung: txt(bemerkung, 1000),
    unterschrift: { bild: unterschrift.bild, name: txt(unterschrift.name, 100), ort: txt(unterschrift.ort, 100), datum: DATUM.test(unterschrift.datum || '') ? unterschrift.datum : datum, zeitpunkt: txt(unterschrift.zeitpunkt, 40) },
  };
  const text = `${ABNAHME_PRAEFIX}${datum} · ${abnahme.maengel ? 'mit Vorbehalt (Mängel)' : 'ohne Vorbehalt'} · ${abnahme.unterschrift.name}`;
  return { text, abnahme };
}

export const istAbnahmeNotiz = (m) => m?.art === 'notiz' && String(m.daten?.text || '').startsWith(ABNAHME_PRAEFIX) && !!m.daten?.abnahme;

/** Daten von unterwegs erneut prüfen (Meldungen kommen aus einer fremden Quelle). */
export function abnahmeAusMeldung(m) {
  if (!istAbnahmeNotiz(m)) return null;
  try { return abnahmeMeldung(m.daten.abnahme).abnahme; } catch { return null; }
}

/** Text, den der Kunde mit seiner Unterschrift bestätigt. */
export function abnahmeBestaetigung({ titel, maengel }) {
  return `Ich nehme die Leistungen „${titel}“ ${maengel ? 'unter dem Vorbehalt der notierten Mängel' : 'ohne Vorbehalt'} ab.`;
}

/**
 * Übernimmt die Abnahme ins Projekt. Eine schon vorhandene Abnahme wird
 * nicht überschrieben (dann bleibt die Meldung als Notiz in der Akte).
 */
export function abnahmeUebernehmen(p, m, a) {
  if (p.abnahme) return null;
  return {
    ...p,
    abnahme: { datum: a.datum, maengel: a.maengel, frist: '', unterschrift: a.unterschrift, punkte: a.punkte, bemerkung: a.bemerkung, quelle: 'team', von: txt(m.name, 80), meldungId: String(m.id) },
  };
}

/** Punkte mit Text für PDF und Anzeige ([{ text, ok }]). */
export function abnahmePunkte(a) {
  if (!Array.isArray(a?.punkte)) return [];
  return ABNAHME_PUNKTE.map((x) => ({ text: x.text, ok: a.punkte.includes(x.id) }));
}

// ---------------------------------------------------------------------------
// Nachtrag online freigeben: derselbe Kundenlink wie beim Angebot (gleiche
// Sammlung und Regeln), mit dem Feld „nachtrag“. Die Antwort des Kunden wird
// beim nächsten Abgleich in den Nachtrag übernommen.
// ---------------------------------------------------------------------------
/** Inhalt des Kundenlinks für einen offenen Nachtrag. */
export function nachtragLinkInhalt(p, n, betrieb, kunde, { jetzt = new Date() } = {}) {
  if (n.status !== 'offen') throw new Error('Der Nachtrag ist schon entschieden.');
  if (!(n.positionen || []).length) throw new Error('Der Nachtrag hat noch keine Positionen.');
  if (p.rechnung) throw new Error('Die Schlussrechnung ist schon gestellt.');
  const alsAngebot = { ...p, angebot: { nummer: n.nummer, datum: n.datum, gueltigBis: '' }, ergebnis: { betreff: n.titel, positionen: n.positionen }, zahlungsplan: [] };
  return {
    ...linkInhalt(alsAngebot, betrieb, kunde, { jetzt }),
    nachtrag: { id: n.id, nummer: n.nummer, titel: txt(n.titel, 200), grund: txt(n.grund, 1000), zuAngebot: p.angebot?.nummer || '', zuDatum: p.angebot?.datum || '' },
  };
}

/** Bestätigungstext für den Kunden (Kundenseite). */
export function nachtragAuftragsText(link, betrieb = {}) {
  const nt = link.nachtrag || {};
  const sum = summen(link.projekt?.ergebnis?.positionen || [], betrieb);
  return `Hiermit beauftrage ich die Leistungen gemäß Nachtrag ${nt.nummer} über ${formatEuro(betrieb.kleinunternehmer ? sum.netto : sum.brutto)}${betrieb.kleinunternehmer ? '' : ' brutto'} zusätzlich zum Auftrag ${nt.zuAngebot}.`;
}

/** Antwort aus dem Link in den Nachtrag übernehmen; null, wenn nichts zu tun ist. */
export function nachtragLinkUebernehmen(p, nachtragId, link) {
  const n = (p.nachtraege || []).find((x) => x.id === nachtragId);
  if (!n?.link || n.link.status !== 'offen' || !link || !['angenommen', 'abgelehnt'].includes(link.status)) return null;
  const u = link.antwort || {};
  const antwortAm = link.antwortAm || u.zeitpunkt || '';
  let neu = p;
  if (n.status === 'offen') {
    try {
      neu = entscheideNachtrag(p, nachtragId, link.status === 'angenommen'
        ? { angenommen: true, unterschrift: { bild: u.bild, name: u.name, ort: u.ort || '', zeitpunkt: u.zeitpunkt, datum: u.datum, online: true } }
        : { angenommen: false });
    } catch { neu = p; }
  }
  return { ...neu, nachtraege: neu.nachtraege.map((x) => (x.id === nachtragId ? { ...x, link: { ...x.link, status: link.status, antwortAm, ...(link.status === 'abgelehnt' ? { grund: txt(u.grund, 1000), name: txt(u.name, 100) } : {}) } } : x)) };
}

/** Nachträge mit offenem Kundenlink (für den Abgleich). */
export const offeneNachtragLinks = (projekte = []) => projekte.filter((p) => !p._geloescht)
  .flatMap((p) => (p.nachtraege || []).filter((n) => n.link?.status === 'offen').map((n) => ({ projekt: p, nachtrag: n })));
