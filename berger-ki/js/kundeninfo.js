// Kunden informieren: Erinnerung vor dem Termin (am Werktag davor) und
// „Wir sind unterwegs“ aus der Mitarbeiter-App mit voraussichtlicher
// Ankunft. Reine Funktionen, ohne DOM.

export const TERMIN_ERINNERUNG_MODI = {
  hinweis: 'Auf der Übersicht vorschlagen (E-Mail oder WhatsApp)',
  auto: 'Automatisch per E-Mail senden (ohne E-Mail: auf der Übersicht vorschlagen)',
  aus: 'Nicht erinnern',
};

const WOCHENTAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const tagPlus = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const wochentag = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const datumDe = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

export const terminErinnerungModus = (b = {}) => (TERMIN_ERINNERUNG_MODI[b.terminErinnerung] ? b.terminErinnerung : 'hinweis');

/**
 * Bis zu welchem Tag erinnert wird: der nächste Werktag (freitags also bis
 * Montag, damit Termine am Wochenende und Montag rechtzeitig dran sind).
 */
export function erinnerungBis(heute) {
  let bis = tagPlus(heute, 1);
  while ([0, 6].includes(wochentag(bis))) bis = tagPlus(bis, 1);
  return bis;
}

const lebt = (p) => p && !p._geloescht && !['abgelehnt', 'storniert'].includes(p.status);

/**
 * Termine, an die der Kunde jetzt erinnert werden sollte: nach heute bis zum
 * nächsten Werktag, noch nicht erinnert, Kunde mit E-Mail oder Telefon.
 */
export function terminErinnerungenFaellig(projekte, kunden, { heute, modus = 'hinweis' } = {}) {
  if (modus === 'aus') return [];
  const bis = erinnerungBis(heute);
  const kById = Array.isArray(kunden) ? Object.fromEntries(kunden.map((k) => [k.id, k])) : (kunden || {});
  const liste = [];
  for (const p of projekte || []) {
    if (!lebt(p)) continue;
    const kunde = kById[p.kundeId];
    if (!kunde || (!kunde.email && !kunde.mobil && !kunde.telefon)) continue;
    for (const t of p.termine || []) {
      if (!t?.datum || t.datum <= heute || t.datum > bis || t.erinnertAm || t.erinnerungAus) continue;
      liste.push({ projekt: p, termin: t, kunde });
    }
  }
  return liste.sort((a, b) => `${a.termin.datum}${a.termin.von || ''}`.localeCompare(`${b.termin.datum}${b.termin.von || ''}`));
}

const anrede = (k) => (k?.anrede === 'Herr' && k.nachname ? `Guten Tag Herr ${k.nachname},`
  : k?.anrede === 'Frau' && k.nachname ? `Guten Tag Frau ${k.nachname},`
    : k?.vorname && !k.firma ? `Guten Tag ${[k.vorname, k.nachname].filter(Boolean).join(' ')},` : 'Guten Tag,');

/** „Montag, 04.01.2027 um 08:00 Uhr“ bzw. „… (ganztägig)“ */
export function terminZeitText(t) {
  const tag = `${WOCHENTAGE[wochentag(t.datum)]}, ${datumDe(t.datum)}`;
  if (!t.von) return tag;
  return `${tag}, ${t.bis ? `${t.von}–${t.bis} Uhr` : `ab ${t.von} Uhr`}`;
}

/** Betreff und Text der Erinnerung. monteure: Namen (optional). */
export function terminErinnerungText({ betrieb = {}, kunde = {}, projekt = {}, termin, monteure = [], adresse = '' }) {
  const firma = betrieb.firmenname || '';
  const art = termin.titel && termin.titel !== 'Termin' ? termin.titel : 'Termin';
  const zeilen = [
    anrede(kunde),
    '',
    `wir möchten Sie an unseren Termin erinnern:`,
    '',
    `${art}: ${terminZeitText(termin)}`,
    projekt.titel ? `Auftrag: ${projekt.titel}` : null,
    adresse ? `Ort: ${adresse}` : null,
    monteure.length ? `Es kommt: ${monteure.join(', ')}` : null,
    '',
    `Bitte sorgen Sie dafür, dass wir Zugang haben${termin.notiz ? ` (${termin.notiz})` : ''}. Falls etwas dazwischenkommt, geben Sie uns bitte kurz Bescheid${betrieb.telefon ? `: ${betrieb.telefon}` : '.'}`,
    '',
    'Mit freundlichen Grüßen',
    betrieb.inhaber || null,
    firma,
  ];
  return {
    betreff: `Erinnerung: ${art} am ${datumDe(termin.datum)}${firma ? ` – ${firma}` : ''}`,
    text: zeilen.filter((z) => z !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim(),
  };
}

/** Uhrzeit „HH:MM“ in jetzt + minuten, auf 5 Minuten aufgerundet (Ortszeit des Geräts). */
export function ankunftUm(jetzt, minuten) {
  const d = new Date(jetzt.getTime() + Math.max(0, Number(minuten) || 0) * 60000);
  let h = d.getHours();
  let m = Math.ceil(d.getMinutes() / 5) * 5;
  if (m === 60) { m = 0; h = (h + 1) % 24; }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Nachricht „Wir sind unterwegs“. */
export function unterwegsText({ kundeName = '', ansprechpartner = '', monteur = '', firma = '', ankunft = '' }) {
  const an = ansprechpartner || kundeName;
  return `Guten Tag${an ? ` ${an}` : ''},\nhier ist ${monteur || 'Ihr Monteur'}${firma ? ` von ${firma}` : ''}. Ich bin jetzt auf dem Weg zu Ihnen${ankunft ? ` und voraussichtlich gegen ${ankunft} Uhr da` : ''}.\nViele Grüße`;
}

/** Telefonnummer für sms:/wa.me – nur Ziffern und führendes +. */
export const telefonRoh = (tel) => String(tel || '').replace(/[^\d+]/g, '');
