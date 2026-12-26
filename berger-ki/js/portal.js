// Kundenportal: ein Link je Kunde (portal.html#<token>), über den der Kunde
// seine Projekte, Angebote, Rechnungen (mit Bezahllink), Termine und PDFs
// sieht und dem Betrieb eine Nachricht schreiben kann. Die App legt einen
// Stand im öffentlichen Dokument kundenPortale/{token} ab und frischt ihn auf,
// wenn sich etwas ändert. Reine Funktionen, ohne DOM - in Node testbar.
import { summen, steuerFuer, belegBetraege, gutschriftSumme, teilzahlungsSumme } from './logik.js';
import { empfehlungsCode, empfehlungText } from './empfehlung.js';

export const PORTAL_TAGE = 365;
const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;
const kurz = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Was der Kunde als Stand seines Auftrags sieht. */
export const KUNDEN_STATUS = {
  versendet: 'Angebot liegt vor',
  angenommen: 'Auftrag erteilt',
  berechnet: 'Rechnung gestellt',
  bezahlt: 'Abgeschlossen',
};

/** Dateiname/Kennung für ein PDF im Portal (Dokument-ID unter dateien/). */
export const dateiId = (typ, nummer) => `${typ}-${String(nummer || '').replace(/[^\w-]+/g, '_')}`.slice(0, 120);

/** Kurzer Prüfwert (FNV-1a) - erkennt, ob sich ein Beleg oder der Portalstand geändert hat. */
export function pruefwert(wert) {
  const s = typeof wert === 'string' ? wert : JSON.stringify(wert);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

/** Gehört das Projekt ins Portal? (Entwürfe, reine Kalkulationen und Absagen nicht) */
export function imPortal(p) {
  if (!p || p._geloescht || p.status === 'abgelehnt') return false;
  return !!(p.angebot?.nummer && KUNDEN_STATUS[p.status]) || !!p.rechnung || (p.abschlaege || []).length > 0;
}

/**
 * Belege eines Projekts für das Portal: Rechnung/Abschläge (offen, bezahlt
 * oder storniert), Stornos und Gutschriften. pdf(typ, beleg) -> Datei-ID oder ''.
 */
function portalBelege(p, { heute, zahlUrl, pdf }) {
  const liste = [];
  const zahl = (b) => (b.zahlLink?.status === 'offen' && b.zahlLink.ablaufAm > heute ? zahlUrl(b.zahlLink.token) : '');
  const eintrag = (typ, b, extra = {}) => ({
    typ, titel: extra.titel, nummer: kurz(b.nummer, 40), datum: b.datum || '', faelligAm: b.faelligAm || '',
    betrag: rund(extra.betrag ?? belegBetraege(b).zahlbetrag), zustand: extra.zustand, zahlUrl: extra.zahlUrl || '', datei: pdf(typ, b),
  });
  for (const a of p.abschlaege || []) {
    liste.push(eintrag('abschlag', a, { titel: 'Abschlagsrechnung', ...(!a.bezahlt && !a.storno && teilzahlungsSumme(a) ? { betrag: belegBetraege(a).zahlbetrag - teilzahlungsSumme(a) } : {}), zustand: a.storno ? 'storniert' : a.bezahlt ? 'bezahlt' : 'offen', zahlUrl: !a.storno && !a.bezahlt ? zahl(a) : '' }));
    if (a.storno) liste.push(eintrag('storno', a.storno, { titel: 'Stornorechnung', zustand: 'storno' }));
  }
  for (const a of p.archiv || []) {
    liste.push(eintrag('rechnung', a.rechnung, { titel: 'Rechnung', zustand: 'storniert' }));
    liste.push(eintrag('storno', a.storno, { titel: 'Stornorechnung', zustand: 'storno' }));
  }
  for (const g of p.gutschriften || []) liste.push(eintrag('gutschrift', g, { titel: 'Gutschrift', zustand: 'gutschrift' }));
  if (p.rechnung) {
    const offen = p.status !== 'bezahlt';
    liste.push(eintrag('rechnung', p.rechnung, {
      titel: (p.rechnung.abschlaege || []).length ? 'Schlussrechnung' : 'Rechnung',
      betrag: rund(belegBetraege(p.rechnung).zahlbetrag - gutschriftSumme(p, p.rechnung.nummer) - (offen ? teilzahlungsSumme(p.rechnung) : 0)),
      zustand: offen ? 'offen' : 'bezahlt', zahlUrl: offen ? zahl(p.rechnung) : '',
    }));
  }
  for (const b of liste) if (b.zustand === 'offen' && b.faelligAm && b.faelligAm < heute) b.ueberfaellig = true;
  return liste.sort((a, b) => String(b.datum).localeCompare(String(a.datum)) || String(b.nummer).localeCompare(String(a.nummer)));
}

/**
 * Inhalt des Portal-Dokuments (ohne token/uid/ablaufAm).
 * urls: { angebot(token), rechnung(token), termin(token) }
 * pdf(typ, beleg): Datei-ID, wenn das PDF im Portal liegt
 */
export function portalInhalt({ kunde, projekte, betrieb = {}, heute = new Date().toISOString().slice(0, 10), urls = {}, pdf = () => '', buchung = null }) {
  const url = (art, token) => (token && urls[art] ? urls[art](token) : '');
  const eigene = (projekte || []).filter((p) => p.kundeId === kunde.id && imPortal(p))
    .sort((a, b) => String(b.erstelltAm || '').localeCompare(String(a.erstelltAm || '')));
  const liste = eigene.map((p) => {
    const a = p.angebot;
    const al = p.angebotLink;
    const tl = p.terminLink;
    return {
      id: p.id,
      titel: kurz(p.titel || a?.betreff || 'Auftrag', 120),
      ort: kurz(p.ort, 120),
      status: KUNDEN_STATUS[p.status] || (p.rechnung ? 'Rechnung gestellt' : 'Auftrag erteilt'),
      angebot: a?.nummer ? {
        nummer: kurz(a.nummer, 40), datum: a.datum || '', gueltigBis: a.gueltigBis || '',
        betrag: rund(summen(p.ergebnis?.positionen, steuerFuer(betrieb, p)).brutto),
        angenommen: !!a.unterschrift || ['angenommen', 'berechnet', 'bezahlt'].includes(p.status),
        url: al?.status === 'offen' && al.ablaufAm > heute ? url('angebot', al.token) : '',
        datei: pdf('angebot', a),
      } : null,
      belege: portalBelege(p, { heute, zahlUrl: (t) => url('rechnung', t), pdf }),
      termine: (p.termine || []).filter((t) => t.datum >= heute).sort((x, y) => `${x.datum}${x.von || ''}`.localeCompare(`${y.datum}${y.von || ''}`))
        .slice(0, 10).map((t) => ({ datum: t.datum, von: t.von || '', bis: t.bis || '', titel: kurz(t.titel || 'Termin', 80) })),
      terminUrl: tl?.status === 'offen' && tl.ablaufAm > heute ? url('termin', tl.token) : '',
      ...(p.fotobericht?.nummer ? { fotobericht: { datum: p.fotobericht.datum || '', anzahl: (p.fotobericht.fotos || []).length, datei: pdf('fotobericht', p.fotobericht) } } : {}),
    };
  });
  const offen = rund(liste.flatMap((p) => p.belege).filter((b) => b.zustand === 'offen').reduce((n, b) => n + b.betrag, 0));
  return {
    art: 'portal',
    kunde: { name: kurz(kunde.firma || [kunde.vorname, kunde.nachname].filter(Boolean).join(' ') || kunde.name, 100), kundennummer: kurz(kunde.kundennummer, 30) },
    betrieb: {
      firmenname: kurz(betrieb.firmenname, 100), strasse: kurz(betrieb.strasse, 100), plz: kurz(betrieb.plz, 10), ort: kurz(betrieb.ort, 60),
      telefon: kurz(betrieb.telefon, 40), email: kurz(betrieb.email, 120), website: kurz(betrieb.website, 120),
      logoDataUrl: String(betrieb.logoDataUrl || '').length < 400000 ? betrieb.logoDataUrl || '' : '',
    },
    projekte: liste,
    offen,
    // Online-Terminbuchung (Kundendienst): freie Zeitfenster, der Kunde antwortet per Nachricht
    // Kunden werben Kunden: persönlicher Code
    ...(betrieb.empfehlung?.aktiv ? { empfehlung: { code: empfehlungsCode(kunde), text: kurz(empfehlungText(betrieb.empfehlung), 400) } } : {}),
    ...(buchung?.slots?.length ? { buchung: { slots: buchung.slots.slice(0, 40).map((x) => ({ datum: x.datum, von: x.von, bis: x.bis })), hinweis: kurz(buchung.hinweis, 300) } } : {}),
  };
}

/** PDFs, die ins Portal gehören: { id, typ, beleg, projekt, hash } (Hash erkennt Änderungen). */
export function portalPdfs(kunde, projekte) {
  const out = [];
  for (const p of (projekte || []).filter((x) => x.kundeId === kunde.id && imPortal(x))) {
    const mit = (typ, beleg) => beleg?.nummer && out.push({ id: dateiId(typ, beleg.nummer), typ, beleg, projekt: p, hash: pruefwert({ beleg, pos: typ === 'angebot' ? p.ergebnis?.positionen : null }) });
    if (p.angebot) mit('angebot', p.angebot);
    for (const a of p.abschlaege || []) { mit('abschlag', a); if (a.storno) mit('storno', a.storno); }
    for (const a of p.archiv || []) { mit('rechnung', a.rechnung); mit('storno', a.storno); }
    for (const g of p.gutschriften || []) mit('gutschrift', g);
    if (p.rechnung) mit('rechnung', p.rechnung);
    if (p.fotobericht?.nummer) mit('fotobericht', p.fotobericht);
  }
  return out;
}

/** Nachricht aus dem Portal prüfen und säubern (gleiche Grenzen wie firestore.rules). */
export function portalNachricht({ name, telefon = '', text, projektId = '' }) {
  const n = { name: kurz(name, 100), telefon: kurz(telefon, 40), text: String(text ?? '').trim().slice(0, 2000), projektId: kurz(projektId, 64) };
  if (!n.name) throw new Error('Bitte Ihren Namen angeben.');
  if (n.text.length < 3) throw new Error('Bitte eine Nachricht eingeben.');
  return n;
}
