// Zahlungsabgleich: Kontoauszug (CAMT.052/053/054 als XML oder CSV-Export
// des Onlinebankings) einlesen und Zahlungen offenen Rechnungen, Abschlägen
// und Eingangsrechnungen zuordnen. Reine Funktionen, ohne DOM.

const rund = (n) => Math.round((Number(n) || 0) * 100) / 100;

// ---------------------------------------------------------------------------
// Einlesen
// ---------------------------------------------------------------------------
function xmlText(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .trim();
}
// Tags mit oder ohne Namensraum-Präfix (z. B. <ns2:Amt>)
const tag = (name) => `(?:[\\w-]+:)?${name}`;
function erstes(xml, ...pfad) {
  let teil = xml;
  for (const name of pfad) {
    const m = new RegExp(`<${tag(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag(name)}>`).exec(teil);
    if (!m) return '';
    teil = m[1];
  }
  return xmlText(teil);
}
function alle(xml, name) {
  return [...xml.matchAll(new RegExp(`<${tag(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag(name)}>`, 'g'))].map((m) => m[1]);
}

/** Stabile Kennung eines Umsatzes (Datum, Betrag, Zweck), damit doppelt eingelesene Auszüge nicht doppelt zählen. */
export function umsatzId(u) {
  const s = `${u.datum}|${rund(u.betrag).toFixed(2)}|${u.name}|${u.zweck}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return `u${(h >>> 0).toString(36)}${Math.abs(Math.round(u.betrag * 100)).toString(36)}`;
}

function umsatz({ datum, betrag, name = '', zweck = '', iban = '' }) {
  const u = { datum, betrag: rund(betrag), name: String(name).trim().slice(0, 140), zweck: String(zweck).replace(/\s+/g, ' ').trim().slice(0, 500), iban: String(iban).replace(/\s/g, '').toUpperCase() };
  return { ...u, id: umsatzId(u) };
}

/** CAMT.052/053/054 (ISO 20022) → Umsätze. Vorgemerkte Buchungen (Sts PDNG) fallen weg. */
export function leseCamt(xml) {
  const liste = [];
  for (const e of alle(xml, 'Ntry')) {
    const status = erstes(e, 'Sts', 'Cd') || erstes(e, 'Sts');
    if (/^PDNG$/i.test(status)) continue;
    const betrag = Number(erstes(e, 'Amt'));
    if (!Number.isFinite(betrag)) continue;
    const haben = erstes(e, 'CdtDbtInd') !== 'DBIT';
    const datum = (erstes(e, 'BookgDt', 'Dt') || erstes(e, 'BookgDt', 'DtTm') || erstes(e, 'ValDt', 'Dt')).slice(0, 10);
    const details = alle(e, 'TxDtls');
    const teile = details.length ? details : [e];
    // Sammelbuchung mit mehreren Einzelumsätzen: jeden einzeln, sonst die Buchung
    for (const d of teile) {
      const einzel = details.length > 1 ? Number(erstes(d, 'Amt') || erstes(d, 'AmtDtls', 'TxAmt', 'Amt')) : betrag;
      const partei = haben ? 'Dbtr' : 'Cdtr';
      const name = erstes(d, 'RltdPties', partei, 'Nm') || erstes(d, 'RltdPties', partei, 'Pty', 'Nm') || erstes(d, 'RltdPties', `Ultmt${partei}`, 'Nm');
      const iban = erstes(d, 'RltdPties', `${partei}Acct`, 'Id', 'IBAN');
      const zweck = [...alle(d, 'Ustrd').map(xmlText), erstes(d, 'Strd', 'CdtrRefInf', 'Ref')].filter(Boolean).join(' ') || erstes(e, 'AddtlNtryInf');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || !Number.isFinite(einzel)) continue;
      liste.push(umsatz({ datum, betrag: haben ? einzel : -einzel, name, zweck, iban }));
    }
  }
  return liste;
}

/** Schlusssaldo eines CAMT-Auszugs (CLBD, sonst CLAV/ITBD): { betrag, datum } oder null. */
export function leseCamtSaldo(xml) {
  let best = null;
  for (const b of alle(String(xml || ''), 'Bal')) {
    const tp = erstes(b, 'Tp', 'CdOrPrtry', 'Cd') || erstes(b, 'Tp', 'Cd');
    const rang = { CLBD: 3, ITBD: 2, CLAV: 1 }[tp];
    if (!rang) continue;
    const betrag = Number(erstes(b, 'Amt'));
    // <Dt><Dt>…</Dt></Dt> ist verschachtelt: Datum direkt aus dem Abschnitt lesen
    const datum = (/<(?:[\w-]+:)?Dt(?:Tm)?>\s*(\d{4}-\d{2}-\d{2})/.exec(b) || [])[1] || '';
    if (!Number.isFinite(betrag) || !/^\d{4}-\d{2}-\d{2}$/.test(datum)) continue;
    const wert = { betrag: rund(erstes(b, 'CdtDbtInd') === 'DBIT' ? -betrag : betrag), datum };
    if (!best || datum > best.datum || (datum === best.datum && rang > best.rang)) best = { ...wert, rang };
  }
  return best ? { betrag: best.betrag, datum: best.datum } : null;
}

function csvZeile(zeile, trenner) {
  const felder = [];
  let feld = '', inQ = false;
  for (let i = 0; i < zeile.length; i++) {
    const c = zeile[i];
    if (inQ) {
      if (c === '"' && zeile[i + 1] === '"') { feld += '"'; i++; } else if (c === '"') inQ = false; else feld += c;
    } else if (c === '"') inQ = true;
    else if (c === trenner) { felder.push(feld); feld = ''; }
    else feld += c;
  }
  felder.push(feld);
  return felder.map((f) => f.trim());
}

/** "1.234,56" / "-12,50" / "1234.56" / "12,50 S" → Zahl (NaN wenn unlesbar). */
export function betragZahl(s) {
  let t = String(s ?? '').replace(/\s|€|EUR/gi, '');
  let vz = 1;
  if (/S$/i.test(t)) { vz = -1; t = t.slice(0, -1); } else if (/H$/i.test(t)) t = t.slice(0, -1);
  if (/^\(.*\)$/.test(t)) { vz = -vz; t = t.slice(1, -1); }
  if (!t) return NaN;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n * vz : NaN;
}

function datumIso(s) {
  const t = String(s || '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/.exec(t);
  if (!m) return '';
  const jahr = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${jahr}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

const SPALTEN = {
  datum: [/^buchungs?(tag|datum)$/, /^buchung$/, /^datum$/, /^valuta(datum)?$/, /^wertstellung$/, /^booking date$/, /^date$/],
  betrag: [/^betrag( \(eur\)| in eur| eur)?$/, /^umsatz( in eur)?$/, /^amount$/, /^betrag \(€\)$/],
  soll: [/^soll( \(eur\))?$/, /^ausgang$/, /^debit$/],
  haben: [/^haben( \(eur\))?$/, /^eingang$/, /^credit$/],
  kennz: [/^soll\/haben$/, /^s\/h$/],
  name: [/^(name )?zahlungs(beteiligter|pflichtiger|empfänger)$/, /^beguenstigter\/zahlungspflichtiger$/, /^begünstigter\/zahlungspflichtiger$/, /^auftraggeber\/empfänger$/, /^auftraggeber \/ begünstigter$/, /^empfänger\/auftraggeber$/, /^name$/, /^gegenkonto( name)?$/, /^payee$/, /^name zahlungsbeteiligter$/],
  zweck: [/^verwendungszweck$/, /^buchungstext$/, /^vorgang\/verwendungszweck$/, /^beschreibung$/, /^description$/, /^purpose$/],
  iban: [/^iban( zahlungsbeteiligter)?$/, /^kontonummer\/iban$/, /^iban auftraggeber\/empfänger$/],
};

/** CSV-Export einer Bank → Umsätze. Kopfzeile wird gesucht (Vorspann wie bei ING/DKB ist erlaubt). */
export function leseCsvAuszug(text) {
  const zeilen = String(text || '').split(/\r?\n/).filter((z) => z.trim());
  for (let k = 0; k < Math.min(zeilen.length, 40); k++) {
    const trenner = [';', '\t', ','].sort((x, y) => zeilen[k].split(y).length - zeilen[k].split(x).length)[0];
    const kopf = csvZeile(zeilen[k], trenner).map((s) => s.toLowerCase().replace(/^\ufeff/, '').replace(/\s+/g, ' '));
    const spalte = (art) => kopf.findIndex((h) => SPALTEN[art].some((r) => r.test(h)));
    const s = Object.fromEntries(Object.keys(SPALTEN).map((a) => [a, spalte(a)]));
    if (s.datum < 0 || (s.betrag < 0 && s.haben < 0)) continue;
    // Mehrere Zweck-Spalten (z. B. „Verwendungszweck“ und „Buchungstext“) zusammenführen
    const zweckSpalten = kopf.map((h, i) => (SPALTEN.zweck.some((r) => r.test(h)) ? i : -1)).filter((i) => i >= 0);
    const liste = [];
    for (const z of zeilen.slice(k + 1)) {
      const f = csvZeile(z, trenner);
      const datum = datumIso(f[s.datum]);
      if (!datum) continue;
      let betrag;
      if (s.betrag >= 0) {
        betrag = betragZahl(f[s.betrag]);
        if (s.kennz >= 0 && /^s/i.test(f[s.kennz] || '') && betrag > 0) betrag = -betrag;
      } else {
        const h = betragZahl(f[s.haben]), so = betragZahl(f[s.soll]);
        betrag = (Number.isFinite(h) ? Math.abs(h) : 0) - (Number.isFinite(so) ? Math.abs(so) : 0);
      }
      if (!Number.isFinite(betrag) || !betrag) continue;
      liste.push(umsatz({ datum, betrag, name: s.name >= 0 ? f[s.name] : '', zweck: zweckSpalten.map((i) => f[i]).filter(Boolean).join(' '), iban: s.iban >= 0 ? f[s.iban] : '' }));
    }
    return liste;
  }
  throw new Error('In der CSV-Datei wurden keine Spalten für Datum und Betrag gefunden. Bitte den Umsatz-Export (CSV oder CAMT) aus dem Onlinebanking verwenden.');
}

/** Datei-Inhalt (Text) → Umsätze, doppelte (gleiche Kennung) nur einmal. */
export function leseKontoauszug(text, name = '') {
  const t = String(text || '');
  const liste = /<(?:[\w-]+:)?(BkToCstmrStmt|BkToCstmrAcctRpt|BkToCstmrDbtCdtNtfctn)\b/.test(t) ? leseCamt(t)
    : /\.xml$/i.test(name) || /^\s*<\?xml/.test(t) ? (() => { throw new Error('Diese XML-Datei ist kein Kontoauszug im CAMT-Format.'); })()
    : leseCsvAuszug(t);
  const gesehen = new Set();
  return liste.filter((u) => (gesehen.has(u.id) ? false : gesehen.add(u.id)));
}

// ---------------------------------------------------------------------------
// Zuordnen
// ---------------------------------------------------------------------------
const kompakt = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const woerter = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
const FIRMEN_WOERTER = new Set(['gmbh', 'mbh', 'kgaa', 'gbr', 'ohg', 'elektro', 'handel', 'grosshandel', 'service', 'bank', 'sparkasse', 'volksbank']);

/** Kommt die Belegnummer im Verwendungszweck vor? (ohne Leer-/Trennzeichen, ganze Nummer) */
export function nummerImZweck(nummer, zweck) {
  const n = kompakt(nummer);
  if (n.length < 4) return false;
  const z = kompakt(zweck);
  let i = z.indexOf(n);
  while (i >= 0) {
    // keine längere Nummer (RE-2026-001 darf nicht in RE-2026-0012 passen)
    if (!/\d/.test(z[i + n.length] || '') || !/\d$/.test(n)) return true;
    i = z.indexOf(n, i + 1);
  }
  return false;
}

function namePasst(name, kandidat) {
  const a = woerter(name).filter((w) => !FIRMEN_WOERTER.has(w));
  const b = new Set(woerter(kandidat).filter((w) => !FIRMEN_WOERTER.has(w)));
  return a.some((w) => b.has(w));
}

/**
 * Offene Posten für den Abgleich.
 * ausgang: [{ art: 'rechnung'|'abschlag', projektId, nummer, betrag, name }]
 * eingang: [{ art: 'beleg', belegId, nummer, betrag, name }]
 */
export function zuordnen(umsaetze, { ausgang = [], eingang = [] } = {}) {
  const vergeben = new Set();
  const schluessel = (p) => `${p.art}:${p.belegId || `${p.projektId}:${p.nummer}`}`;
  const ergebnis = (umsaetze || []).map((u) => {
    const posten = u.betrag > 0 ? ausgang : eingang;
    const betrag = Math.abs(u.betrag);
    const kandidaten = posten.map((p) => {
      const nr = nummerImZweck(p.nummer, `${u.zweck} ${u.name}`);
      // Pünktlich mit Skontoabzug bezahlt zählt wie der volle Betrag
      const mitSkonto = !!p.skonto && u.betrag > 0 && (!u.datum || u.datum <= p.skonto.bis) && Math.abs(rund(p.skonto.betrag) - betrag) < 0.055;
      const gleich = Math.abs(rund(p.betrag) - betrag) < 0.005 || mitSkonto;
      const name = namePasst(u.name, p.name) || (u.betrag > 0 && namePasst(u.zweck, p.name));
      const punkte = (nr ? 10 : 0) + (gleich ? 5 : 0) + (name ? 3 : 0);
      return { posten: p, nr, gleich, name, punkte, mitSkonto };
    }).filter((k) => k.nr || (k.gleich && k.name) || k.gleich).sort((a, b) => b.punkte - a.punkte);
    const bester = kandidaten[0];
    if (!bester) return { umsatz: u, kandidaten: [], vorschlag: null, sicher: false };
    // Sicher: Nummer und Betrag passen, oder Betrag + Name eindeutig
    const gleichAuf = kandidaten.filter((k) => k.punkte === bester.punkte).length > 1;
    const sicher = !gleichAuf && bester.gleich && (bester.nr || bester.name);
    const grund = [bester.nr && 'Nummer im Verwendungszweck', bester.gleich && (bester.mitSkonto ? `Betrag passt mit ${String(bester.posten.skonto.prozent).replace('.', ',')} % Skonto` : 'Betrag passt'), bester.name && 'Name passt'].filter(Boolean).join(', ')
      + (!bester.gleich ? ` – Betrag weicht ab (${rund(bester.posten.betrag).toFixed(2).replace('.', ',')} € offen)` : '');
    return { umsatz: u, kandidaten: kandidaten.map((k) => k.posten), vorschlag: gleichAuf && !bester.nr ? null : bester.posten, sicher, grund };
  });
  // Jeder offene Posten nur einmal sicher vorschlagen: der erste gewinnt, weitere werden unsicher
  for (const e of ergebnis) {
    if (!e.vorschlag) continue;
    const k = schluessel(e.vorschlag);
    if (vergeben.has(k)) { e.sicher = false; e.grund = `${e.grund}; schon einer anderen Zahlung zugeordnet`; } else if (e.sicher) vergeben.add(k);
  }
  return ergebnis;
}

/** Zusammenfassung für die Anzeige. */
export function abgleichUebersicht(ergebnis) {
  const ein = ergebnis.filter((e) => e.umsatz.betrag > 0);
  const aus = ergebnis.filter((e) => e.umsatz.betrag < 0);
  return {
    eingaenge: ein.length,
    ausgaenge: aus.length,
    sicher: ergebnis.filter((e) => e.sicher).length,
    vorschlaege: ergebnis.filter((e) => e.vorschlag && !e.sicher).length,
    ohne: ergebnis.filter((e) => !e.vorschlag).length,
    summeSicher: rund(ergebnis.filter((e) => e.sicher).reduce((n, e) => n + Math.abs(e.umsatz.betrag), 0)),
  };
}
