// Datenübernahme aus Werkora und Lexware Office: Kunden, Artikel/Leistungen
// (→ Eigene Preise), Angebote und Rechnungen (→ Projekte mit Beleg-Historie).
// Reine Umrechnung ohne Speichern; app.js lädt, zeigt die Vorschau und speichert.
// Übernommene Belege bekommen `importiert` und werden nicht neu nummeriert –
// die Nummer aus dem Altsystem bleibt, der eigene Nummernkreis läuft unverändert.
import { artVon, rundeCent, kundenName } from './logik.js';

const text = (s, n = 500) => String(s ?? '').trim().slice(0, n);
const zahl = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const datum = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || '')) ? String(d).slice(0, 10) : '');
const normName = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

// ---------------------------------------------------------------------------
// Kunden
// ---------------------------------------------------------------------------
/** Berger-KI-Kunde aus einem Lexware-Kontakt (Rolle Kunde). */
export function kundeAusLexware(c, { id, jetzt = new Date().toISOString() } = {}) {
  const adr = c.addresses?.billing?.[0] || c.addresses?.shipping?.[0] || {};
  const ap = c.company?.contactPersons?.find((p) => p.primary) || c.company?.contactPersons?.[0] || null;
  const person = c.person || ap || {};
  const anrede = ['Herr', 'Frau'].includes(person.salutation) ? person.salutation : '';
  return {
    id,
    firma: text(c.company?.name, 200),
    anrede,
    vorname: text(person.firstName, 100),
    nachname: text(person.lastName, 100),
    strasse: text(adr.street, 200), plz: text(adr.zip, 10), ort: text(adr.city, 100),
    telefon: text(c.phoneNumbers?.business?.[0] || c.phoneNumbers?.mobile?.[0] || c.phoneNumbers?.private?.[0] || ap?.phoneNumber, 60),
    email: text(c.emailAddresses?.business?.[0] || c.emailAddresses?.office?.[0] || c.emailAddresses?.private?.[0] || ap?.emailAddress, 200),
    ustId: text(c.company?.vatRegistrationId, 30),
    ...(c.roles?.customer?.number ? { altKundennummer: String(c.roles.customer.number) } : {}),
    lexwareId: c.id,
    erstelltAm: jetzt,
  };
}

/** Name eines Lexware-Kontakts für Anzeige und Abgleich. */
export const lexwareKontaktName = (c) => c.company?.name || [c.person?.firstName, c.person?.lastName].filter(Boolean).join(' ');

/** Findet einen schon vorhandenen Berger-KI-Kunden (Verknüpfung, sonst gleicher Name). */
export function vorhandenerKunde(kunden, { werkoraId = '', lexwareId = '', name = '' }) {
  return kunden.find((k) => (werkoraId && k.werkoraId === werkoraId) || (lexwareId && k.lexwareId === lexwareId))
    || (name ? kunden.find((k) => normName(kundenName(k)) === normName(name) || (k.firma && normName(k.firma) === normName(name))) : null)
    || null;
}

// ---------------------------------------------------------------------------
// Artikel und Leistungen → Eigene Preise
// ---------------------------------------------------------------------------
/** Eigener Preis aus einem Werkora-Katalogeintrag (artikel, leistung, geraet). */
export function preisAusWerkora(w, { id } = {}) {
  const leistung = w.typ === 'leistung';
  return {
    id,
    bezeichnung: text(w.bezeichnung, 200),
    beschreibung: text(w.beschreibung, 1000),
    einheit: text(w.einheit, 20) || (leistung ? 'Std.' : 'Stk.'),
    preis: rundeCent(zahl(w.preis)),
    ...(zahl(w.einkaufspreis) > 0 ? { ek: rundeCent(zahl(w.einkaufspreis)) } : {}),
    art: leistung ? 'arbeit' : 'material',
    ...(w.gewerk ? { gewerk: text(w.gewerk, 60) } : {}),
    quelle: 'werkora', werkoraId: w.id,
  };
}

/** Eigener Preis aus einem Lexware-Artikel (PRODUCT/SERVICE). */
export function preisAusLexware(a, { id } = {}) {
  const leistung = a.type === 'SERVICE';
  const netto = a.price?.netPrice ?? (a.price?.grossPrice != null ? a.price.grossPrice / (1 + zahl(a.price.taxRate) / 100) : 0);
  return {
    id,
    bezeichnung: text(a.title, 200),
    beschreibung: text(a.description, 1000),
    einheit: text(a.unitName, 20) || (leistung ? 'Std.' : 'Stk.'),
    preis: rundeCent(zahl(netto)),
    art: leistung ? 'arbeit' : 'material',
    ...(a.articleNumber ? { artikelnummer: text(a.articleNumber, 60) } : {}),
    quelle: 'lexware', lexwareId: a.id,
  };
}

/** Ist dieser Preis schon da (gleiche Quelle-ID oder gleiche Bezeichnung + Einheit)? */
export function preisVorhanden(preise, neu) {
  return preise.some((p) => (neu.werkoraId && p.werkoraId === neu.werkoraId) || (neu.lexwareId && p.lexwareId === neu.lexwareId)
    || (normName(p.bezeichnung) === normName(neu.bezeichnung) && normName(p.einheit) === normName(neu.einheit)));
}

// ---------------------------------------------------------------------------
// Positionen
// ---------------------------------------------------------------------------
/** Positionen aus Werkora (Überschriften und Textzeilen entfallen). */
export function positionenAusWerkora(liste = [], uidFn) {
  return (liste || []).filter((p) => p && !['ueberschrift', 'text', 'zwischensumme'].includes(p.typ) && (p.bezeichnung || zahl(p.einzelpreis)))
    .map((p) => {
      const pos = { einheit: text(p.einheit, 20), bezeichnung: text(p.bezeichnung, 300) };
      return {
        id: uidFn(), art: ['arbeit', 'material', 'sonstiges'].includes(p.art) ? p.art : (p.typ === 'leistung' ? 'arbeit' : artVon(pos)),
        gewerk: '', ...pos, beschreibung: text(p.beschreibung, 2000),
        menge: zahl(p.menge), einzelpreis: rundeCent(zahl(p.einzelpreis)), quelle: 'Werkora', annahme: '',
        ...(zahl(p.einkaufspreis) > 0 ? { ek: rundeCent(zahl(p.einkaufspreis)) } : {}),
      };
    });
}

/** Positionen aus Lexware (lineItems; Textzeilen entfallen, Rabatte als Minuspreis). */
export function positionenAusLexware(lineItems = [], uidFn) {
  return (lineItems || []).filter((l) => l && l.type !== 'text').map((l) => {
    const pos = { einheit: text(l.unitName, 20), bezeichnung: text(l.name, 300) };
    const netto = l.unitPrice?.netAmount ?? (l.unitPrice?.grossAmount != null ? l.unitPrice.grossAmount / (1 + zahl(l.unitPrice.taxRatePercentage) / 100) : 0);
    const rabatt = zahl(l.discountPercentage);
    return {
      id: uidFn(), art: l.type === 'service' ? 'arbeit' : artVon(pos), gewerk: '', ...pos,
      beschreibung: text(l.description, 2000), menge: zahl(l.quantity),
      einzelpreis: rundeCent(zahl(netto) * (1 - rabatt / 100)), quelle: 'Lexware', annahme: '',
    };
  });
}

// ---------------------------------------------------------------------------
// Belege → Projekte
// ---------------------------------------------------------------------------
const steuerArtLexware = (t) => ({ constructionService13b: '13b', externalService13b: '13b', photovoltaicEquipment: 'pv' }[t] || '');

/**
 * Einheitliche Belegform aus beiden Quellen:
 * { quelle, art: 'angebot'|'rechnung', fremdId, nummer, datum, faelligAm, gueltigBis, leistungVon, leistungBis,
 *   betreff, positionen, steuersatz, steuerart, status ('offen'|'bezahlt'|'angenommen'|'abgelehnt'|'storniert'|'entwurf'),
 *   bezahltAm, kunde: { werkoraId?, lexwareId?, name } }
 */
export function belegAusWerkora(b, art, uidFn) {
  const positionen = positionenAusWerkora(b.positionen, uidFn);
  const saetze = (b.positionen || []).filter((p) => !['ueberschrift', 'text'].includes(p?.typ)).map((p) => zahl(p.steuersatz));
  const klein = b.steuerart === 'kleinunternehmer';
  const p13b = ['13b', 'reverse-charge', 'reverse_charge'].includes(b.steuerart);
  const frei = ['ig-lieferung', 'export'].includes(b.steuerart);
  const hoechster = saetze.length ? Math.max(...saetze) : 19;
  const steuerart = p13b ? '13b' : klein || frei ? '' : hoechster === 7 ? 'ermaessigt' : hoechster === 0 ? 'pv' : '';
  const satz = klein || p13b || frei ? 0 : hoechster;
  const st = String(b.status || '').toLowerCase();
  const status = art === 'rechnung'
    ? (st === 'bezahlt' ? 'bezahlt' : ['storniert', 'storno', 'cancelled'].includes(st) ? 'storniert' : st === 'entwurf' ? 'entwurf' : 'offen')
    : (st === 'angenommen' || st === 'beauftragt' ? 'angenommen' : st === 'abgelehnt' ? 'abgelehnt' : st === 'entwurf' ? 'entwurf' : 'offen');
  return {
    quelle: 'werkora', art, fremdId: b.id, nummer: text(b.nummer, 60), datum: datum(b.datum), faelligAm: datum(b.faelligAm),
    gueltigBis: datum(b.gueltigBis), leistungVon: datum(b.leistungsdatum || b.datum), leistungBis: datum(b.leistungsdatumBis || b.leistungsdatum || b.datum),
    betreff: text(b.betreff, 200), positionen,
    steuersatz: satz, kleinunternehmer: klein, steuerart,
    // Abschläge, die schon in einer Schlussrechnung verrechnet sind, zählen dort mit.
    status: art === 'rechnung' && b.rechnungstyp === 'abschlag' && b.verrechnetIn ? 'verrechnet' : status,
    bezahltAm: datum(b.bezahltAm), angebotId: b.angebotId || '',
    kunde: { werkoraId: b.kundeId || '', name: '' },
  };
}

export function belegAusLexware(b, art, uidFn) {
  const positionen = positionenAusLexware(b.lineItems, uidFn);
  const saetze = (b.lineItems || []).filter((l) => l.type !== 'text').map((l) => zahl(l.unitPrice?.taxRatePercentage));
  const steuerart = steuerArtLexware(b.taxConditions?.taxType);
  const klein = b.taxConditions?.taxType === 'vatfree' || b.taxConditions?.taxType === 'smallBusiness';
  const satz = steuerart || klein ? 0 : (saetze.length ? Math.max(...saetze) : 19);
  const st = String(b.voucherStatus || '').toLowerCase();
  const status = art === 'rechnung'
    ? (['paid', 'paidoff'].includes(st) ? 'bezahlt' : st === 'voided' ? 'storniert' : st === 'draft' ? 'entwurf' : 'offen')
    : (st === 'accepted' ? 'angenommen' : st === 'rejected' ? 'abgelehnt' : st === 'draft' ? 'entwurf' : 'offen');
  const tage = zahl(b.paymentConditions?.paymentTermDuration);
  const d = datum(b.voucherDate);
  let faellig = '';
  if (d && tage > 0) { const f = new Date(`${d}T12:00:00Z`); f.setUTCDate(f.getUTCDate() + tage); faellig = f.toISOString().slice(0, 10); }
  return {
    quelle: 'lexware', art, fremdId: b.id, nummer: text(b.voucherNumber, 60), datum: d, faelligAm: datum(b.dueDate) || faellig || d,
    gueltigBis: datum(b.expirationDate), leistungVon: datum(b.shippingConditions?.shippingDate) || d,
    leistungBis: datum(b.shippingConditions?.shippingEndDate || b.shippingConditions?.shippingDate) || d,
    betreff: text(b.title && !/^(rechnung|angebot)$/i.test(b.title.trim()) ? b.title : (positionen[0]?.bezeichnung || ''), 200),
    positionen, steuersatz: satz, kleinunternehmer: klein, steuerart: satz === 7 && !steuerart ? 'ermaessigt' : steuerart,
    status, bezahltAm: status === 'bezahlt' ? (datum(b.paidDate) || '') : '', angebotId: '',
    kunde: { lexwareId: b.address?.contactId || '', name: text(b.address?.name, 200) },
  };
}

/** Projekt aus einem (oder einem Angebot plus der zugehörigen Rechnung). */
export function projektAusBelegen({ angebot = null, rechnung = null }, { id, kundeId = '', jetzt = new Date().toISOString() }) {
  const haupt = rechnung || angebot;
  const quelleName = haupt.quelle === 'werkora' ? 'Werkora' : 'Lexware Office';
  const steuer = { steuersatz: haupt.steuersatz, kleinunternehmer: !!haupt.kleinunternehmer, steuerart: haupt.steuerart || '' };
  const titel = haupt.betreff || angebot?.betreff || `${rechnung ? 'Rechnung' : 'Angebot'} ${haupt.nummer}`;
  const status = rechnung
    ? (rechnung.status === 'bezahlt' ? 'bezahlt' : 'berechnet')
    : (angebot.status === 'angenommen' ? 'angenommen' : angebot.status === 'abgelehnt' ? 'abgelehnt' : angebot.status === 'entwurf' ? 'kalkuliert' : 'versendet');
  const quelle = (b) => ({ quelle: b.quelle, art: b.art, id: b.fremdId, nummer: b.nummer });
  return {
    id, titel, beschreibung: `Übernommen aus ${quelleName}${haupt.nummer ? ` (${rechnung ? 'Rechnung' : 'Angebot'} ${haupt.nummer})` : ''}.`,
    ort: '', kundeId, bilder: [], fragen: [], antworten: [], frageIndex: 0,
    status, steuerart: haupt.steuerart || '',
    ergebnis: { betreff: haupt.betreff || angebot?.betreff || '', einleitung: '', positionen: JSON.parse(JSON.stringify((angebot || rechnung).positionen)) },
    angebot: angebot ? { nummer: angebot.nummer, datum: angebot.datum || jetzt.slice(0, 10), gueltigBis: angebot.gueltigBis || '', positionen: JSON.parse(JSON.stringify(angebot.positionen)), importiert: quelle(angebot) } : null,
    ...(rechnung ? {
      rechnung: {
        nummer: rechnung.nummer, datum: rechnung.datum || jetzt.slice(0, 10),
        leistungVon: rechnung.leistungVon || rechnung.datum, leistungBis: rechnung.leistungBis || rechnung.datum,
        faelligAm: rechnung.faelligAm || rechnung.datum, betreff: rechnung.betreff || '',
        positionen: JSON.parse(JSON.stringify(rechnung.positionen)), ...steuer,
        abschlaege: [], mahnungen: [], bericht: '',
        ...(rechnung.status === 'bezahlt' ? { bezahltAm: rechnung.bezahltAm || rechnung.faelligAm || rechnung.datum } : {}),
        importiert: quelle(rechnung),
      },
    } : {}),
    importiert: { quelle: haupt.quelle, am: jetzt, belege: [angebot, rechnung].filter(Boolean).map(quelle) },
    // Beleg-Datum statt Übernahmezeitpunkt, damit alte Belege nicht als „gerade geändert“ oben stehen
    erstelltAm: (angebot || rechnung).datum ? `${(angebot || rechnung).datum}T12:00:00.000Z` : jetzt,
    geaendertAm: haupt.datum ? `${haupt.datum}T12:00:00.000Z` : jetzt,
  };
}

/** Schon übernommen? (gleiche Quelle-ID oder gleiche Beleg-Nummer im Projekt) */
export function belegVorhanden(projekte, b) {
  return projekte.some((p) => (p.importiert?.belege || []).some((x) => x.quelle === b.quelle && x.id === b.fremdId)
    || (b.nummer && ((b.art === 'rechnung' && p.rechnung?.nummer === b.nummer) || (b.art === 'angebot' && p.angebot?.nummer === b.nummer))));
}

/**
 * Plant die Übernahme von Belegen: Stornierte, verrechnete Abschläge und Entwürfe fallen weg, schon
 * vorhandene werden übersprungen, Werkora-Rechnungen mit angebotId kommen in
 * dasselbe Projekt wie ihr Angebot. Liefert [{ angebot, rechnung }].
 */
export function belegGruppen(belege, projekte = [], { mitEntwuerfen = false } = {}) {
  const neu = belege.filter((b) => !['storniert', 'verrechnet'].includes(b.status) && (mitEntwuerfen || b.status !== 'entwurf') && b.positionen.length && !belegVorhanden(projekte, b));
  const angebote = new Map(neu.filter((b) => b.art === 'angebot').map((b) => [`${b.quelle}:${b.fremdId}`, { angebot: b, rechnung: null }]));
  const gruppen = [];
  for (const r of neu.filter((b) => b.art === 'rechnung')) {
    const g = r.angebotId && angebote.get(`${r.quelle}:${r.angebotId}`);
    if (g && !g.rechnung) g.rechnung = r; else gruppen.push({ angebot: null, rechnung: r });
  }
  return [...angebote.values(), ...gruppen];
}
