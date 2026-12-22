// Kundenzufriedenheit: einige Tage nach der Zahlung bekommt der Kunde einen
// Link (umfrage.html#token) mit Sternen für Pünktlichkeit, Sauberkeit,
// Qualität und Preis-Leistung plus Freitext. Reine Funktionen, ohne DOM.

/** Kriterien in der Reihenfolge der Umfrage (Schlüssel wie in firestore.rules). */
export const UMFRAGE_KRITERIEN = [
  ['puenktlich', 'Pünktlichkeit'],
  ['sauber', 'Sauberkeit'],
  ['qualitaet', 'Qualität der Arbeit'],
  ['preis', 'Preis-Leistung'],
];

/** So viele Tage nach der Zahlung wird die Umfrage vorgeschlagen (Standard). */
export const UMFRAGE_TAGE_STANDARD = 3;
/** Bis so viele Tage nach der Zahlung bleibt der Vorschlag stehen. */
export const UMFRAGE_FENSTER = 60;
/** So lange ist ein Umfrage-Link gültig. */
export const UMFRAGE_GUELTIG_TAGE = 60;

const tage = (von, bis) => Math.round((Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${von}T00:00:00Z`)) / 86400000);
const runde = (n) => Math.round(n * 10) / 10;

/** Datum der Zahlung (bzw. der Rechnung, falls kein Zahlungsdatum erfasst ist). */
export function bezahltAm(p) {
  if (p?.rechnung?.bezahltAm) return String(p.rechnung.bezahltAm).slice(0, 10);
  if (p?.status === 'bezahlt') return String(p.rechnung?.datum || p.geaendertAm || '').slice(0, 10);
  return '';
}

/** Tage nach der Zahlung, ab denen gefragt wird (betrieb.umfrageTage, 0–30). */
export function umfrageAbTagen(betrieb = {}) {
  const n = Number(betrieb.umfrageTage);
  return Number.isFinite(n) && betrieb.umfrageTage !== '' && betrieb.umfrageTage !== undefined ? Math.min(30, Math.max(0, Math.round(n))) : UMFRAGE_TAGE_STANDARD;
}

/**
 * Projekte, bei denen die Umfrage ansteht: bezahlt vor mindestens `ab` und
 * höchstens UMFRAGE_FENSTER Tagen, noch keine Umfrage (auch nicht abgewählt).
 */
export function umfrageFaellig(projekte, { heute, ab = UMFRAGE_TAGE_STANDARD, aus = false } = {}) {
  if (aus) return [];
  return (projekte || []).filter((p) => !p._geloescht && p.rechnung && !p.umfrage).map((p) => {
    const seit = bezahltAm(p);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(seit)) return null;
    const t = tage(seit, heute);
    return t >= ab && t <= UMFRAGE_FENSTER ? { projekt: p, seit, tage: t } : null;
  }).filter(Boolean).sort((a, b) => a.seit.localeCompare(b.seit));
}

/** Antwort des Kunden prüfen und säubern (gleiche Grenzen wie firestore.rules). */
export function umfrageAntwort(eingabe = {}) {
  const a = {};
  for (const [k, label] of UMFRAGE_KRITERIEN) {
    const n = Number(eingabe[k]);
    if (!Number.isInteger(n) || n < 1 || n > 5) throw new Error(`Bitte „${label}“ mit 1 bis 5 Sternen bewerten.`);
    a[k] = n;
  }
  a.text = String(eingabe.text ?? '').trim().slice(0, 2000);
  a.name = String(eingabe.name ?? '').trim().slice(0, 100);
  if (eingabe.empfehlen === true || eingabe.empfehlen === false) a.empfehlen = eingabe.empfehlen;
  return a;
}

/** Durchschnitt der Sterne einer Antwort (eine Nachkommastelle) oder null. */
export function umfrageSchnitt(antwort) {
  const werte = UMFRAGE_KRITERIEN.map(([k]) => Number(antwort?.[k])).filter((n) => n >= 1 && n <= 5);
  return werte.length ? runde(werte.reduce((s, n) => s + n, 0) / werte.length) : null;
}

/** Kritik: Schnitt unter 4 oder ein Kriterium mit 1–2 Sternen oder „nicht empfehlen“. */
export function istKritik(antwort) {
  const s = umfrageSchnitt(antwort);
  if (s === null) return false;
  return s < 4 || UMFRAGE_KRITERIEN.some(([k]) => Number(antwort[k]) <= 2) || antwort.empfehlen === false;
}

/** Anrede für die Nachricht. */
const anrede = (k) => (k?.anrede === 'Herr' && k.nachname ? `Guten Tag Herr ${k.nachname},`
  : k?.anrede === 'Frau' && k.nachname ? `Guten Tag Frau ${k.nachname},`
    : k?.vorname && !k.firma ? `Guten Tag ${[k.vorname, k.nachname].filter(Boolean).join(' ')},` : 'Guten Tag,');

/** Betreff und Text der Einladung zur Umfrage. */
export function umfrageNachricht(betrieb = {}, kunde = {}, projekt = {}, link = '') {
  const firma = betrieb.firmenname || 'uns';
  const titel = projekt.titel || 'Ihren Auftrag';
  return {
    betreff: `Wie zufrieden waren Sie? – ${firma}`,
    text: `${anrede(kunde)}

vielen Dank für Ihren Auftrag „${titel}“. Uns ist wichtig, wie Sie unsere Arbeit erlebt haben – waren wir pünktlich, sauber und zu Ihrer Zufriedenheit?

Die Umfrage hat vier kurze Fragen und dauert eine Minute:
${link}

Ihre Antwort geht nur an uns.

Mit freundlichen Grüßen
${betrieb.inhaber || ''}
${betrieb.firmenname || ''}`.replace(/\n{3,}/g, '\n\n').trim(),
  };
}

/** Inhalt des öffentlichen Link-Dokuments (nur, was die Kundenseite braucht). */
export function umfrageLinkInhalt({ betrieb = {}, kunde = {}, projekt = {}, heute, googleLink = '' }) {
  const ablauf = new Date(Date.parse(`${heute}T00:00:00Z`) + UMFRAGE_GUELTIG_TAGE * 86400000).toISOString();
  const name = kunde.firma || [kunde.vorname, kunde.nachname].filter(Boolean).join(' ');
  return {
    status: 'offen',
    ablaufAm: ablauf,
    art: 'umfrage',
    betrieb: {
      firmenname: betrieb.firmenname || '', strasse: betrieb.strasse || '', plz: betrieb.plz || '', ort: betrieb.ort || '',
      telefon: betrieb.telefon || '', email: betrieb.email || '', logoDataUrl: betrieb.logoDataUrl || '',
    },
    kunde: { name },
    projekt: { titel: projekt.titel || '' },
    googleLink,
  };
}

/** Antwort aus dem Link ins Projekt übernehmen; null, wenn nichts Neues. */
export function umfrageAntwortUebernehmen(p, link) {
  if (!p?.umfrage || p.umfrage.status !== 'offen' || !link || link.status !== 'beantwortet' || !link.antwort) return null;
  const antwort = umfrageAntwort(link.antwort);
  return { ...p, umfrage: { ...p.umfrage, status: 'beantwortet', antwort, antwortAm: String(link.antwortAm || new Date().toISOString()), schnitt: umfrageSchnitt(antwort), kritik: istKritik(antwort) } };
}

/** Mitarbeiter-IDs, die an einem Projekt gearbeitet haben (Zeiten, sonst Termine). */
export function projektMonteure(projektId, { zeiten = [], termine = [] } = {}) {
  const aus = (liste, f) => new Set(liste.filter((x) => x && !x._geloescht && x.projektId === projektId).flatMap(f).filter(Boolean));
  const z = aus(zeiten, (x) => [x.mitarbeiterId]);
  return [...(z.size ? z : aus(termine, (t) => (t.status === 'storniert' ? [] : t.mitarbeiterIds || [])))];
}

/**
 * Auswertung aller beantworteten Umfragen: gesamt, je Kriterium, je Monat
 * (Monat der Antwort) und je Monteur (wer am Projekt gearbeitet hat).
 */
export function umfrageAuswertung(projekte, { zeiten = [], termine = [], mitarbeiter = [], von = '', bis = '' } = {}) {
  const antworten = (projekte || []).filter((p) => !p._geloescht && p.umfrage?.status === 'beantwortet' && p.umfrage.antwort)
    .map((p) => ({ p, a: p.umfrage.antwort, monat: String(p.umfrage.antwortAm || '').slice(0, 7), datum: String(p.umfrage.antwortAm || '').slice(0, 10) }))
    .filter((x) => (!von || x.datum >= von) && (!bis || x.datum <= bis));
  const gruppe = (liste) => {
    const kriterien = Object.fromEntries(UMFRAGE_KRITERIEN.map(([k]) => {
      const w = liste.map((x) => Number(x.a[k])).filter((n) => n >= 1 && n <= 5);
      return [k, w.length ? runde(w.reduce((s, n) => s + n, 0) / w.length) : null];
    }));
    const schnitte = liste.map((x) => umfrageSchnitt(x.a)).filter((n) => n !== null);
    return {
      anzahl: liste.length,
      schnitt: schnitte.length ? runde(schnitte.reduce((s, n) => s + n, 0) / schnitte.length) : null,
      kriterien,
      kritik: liste.filter((x) => istKritik(x.a)).length,
    };
  };
  const monate = [...new Set(antworten.map((x) => x.monat).filter(Boolean))].sort().reverse()
    .map((monat) => ({ monat, ...gruppe(antworten.filter((x) => x.monat === monat)) }));
  const namen = Object.fromEntries((mitarbeiter || []).map((m) => [m.id, m.name || [m.vorname, m.nachname].filter(Boolean).join(' ') || 'Mitarbeiter']));
  const jeMonteur = new Map();
  for (const x of antworten) {
    for (const id of projektMonteure(x.p.id, { zeiten, termine })) {
      if (!jeMonteur.has(id)) jeMonteur.set(id, []);
      jeMonteur.get(id).push(x);
    }
  }
  const monteure = [...jeMonteur].map(([id, liste]) => ({ id, name: namen[id] || 'Unbekannt', ...gruppe(liste) }))
    .sort((a, b) => (b.schnitt ?? 0) - (a.schnitt ?? 0) || b.anzahl - a.anzahl || a.name.localeCompare(b.name, 'de'));
  const offen = (projekte || []).filter((p) => !p._geloescht && p.umfrage?.status === 'offen').length;
  const gesendet = antworten.length + offen;
  return {
    gesamt: gruppe(antworten),
    monate,
    monteure,
    offen,
    ruecklauf: gesendet ? Math.round((antworten.length / gesendet) * 100) : null,
    letzte: antworten.sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 20).map((x) => ({ projekt: x.p, antwort: x.a, datum: x.datum, schnitt: umfrageSchnitt(x.a), kritik: istKritik(x.a) })),
  };
}
