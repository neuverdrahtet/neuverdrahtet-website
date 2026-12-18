// GAEB DA XML (3.x): Leistungsverzeichnis einlesen (X81, X83, X86 …) und das
// Angebot mit Preisen als X84 (Angebotsabgabe) zurückgeben.
// Ein kleiner XML-Leser/-Schreiber ist eingebaut (läuft auch ohne DOM, in Tests).

// ---------------------------------------------------------------------------
// XML
// ---------------------------------------------------------------------------
const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const entities = (s) => String(s).replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
  return ENT[e] ?? m;
});
export const xmlEsc = (s) => String(s ?? '')
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attrEsc = (s) => xmlEsc(s).replace(/"/g, '&quot;');

/** XML-Text → Baum { n (lokaler Name), q (Name mit Präfix), a: [[name, wert]], c: [Knoten | Text] }. */
export function parseXml(s) {
  const doc = { n: '#doc', q: '#doc', a: [], c: [] };
  const stapel = [doc];
  const oben = () => stapel[stapel.length - 1];
  const fehler = () => { throw new Error('Die Datei ist kein gültiges XML.'); };
  let i = 0;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt < 0) { if (s.slice(i).trim()) oben().c.push(entities(s.slice(i))); break; }
    if (lt > i) oben().c.push(entities(s.slice(i, lt)));
    if (s.startsWith('<!--', lt)) { const e = s.indexOf('-->', lt + 4); if (e < 0) fehler(); i = e + 3; continue; }
    if (s.startsWith('<![CDATA[', lt)) { const e = s.indexOf(']]>', lt); if (e < 0) fehler(); oben().c.push(s.slice(lt + 9, e)); i = e + 3; continue; }
    if (s.startsWith('<?', lt)) { const e = s.indexOf('?>', lt); if (e < 0) fehler(); i = e + 2; continue; }
    if (s.startsWith('<!', lt)) { const e = s.indexOf('>', lt); if (e < 0) fehler(); i = e + 1; continue; }
    if (s[lt + 1] === '/') {
      const e = s.indexOf('>', lt);
      if (e < 0) fehler();
      const name = s.slice(lt + 2, e).trim();
      const zu = stapel.pop();
      if (!zu || zu.q !== name || stapel.length === 0) fehler();
      i = e + 1;
      continue;
    }
    let j = lt + 1;
    let quote = null;
    for (; j < s.length; j++) {
      const ch = s[j];
      if (quote) { if (ch === quote) quote = null; } else if (ch === '"' || ch === "'") quote = ch; else if (ch === '>') break;
    }
    if (j >= s.length) fehler();
    let inner = s.slice(lt + 1, j);
    const selbst = inner.endsWith('/');
    if (selbst) inner = inner.slice(0, -1);
    const q = (/^[^\s/>]+/.exec(inner) || [''])[0];
    if (!q) fehler();
    const a = [...inner.slice(q.length).matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((m) => [m[1], entities(m[2] ?? m[3] ?? '')]);
    const knoten = { n: q.includes(':') ? q.slice(q.indexOf(':') + 1) : q, q, a, c: [] };
    oben().c.push(knoten);
    if (!selbst) stapel.push(knoten);
    i = j + 1;
  }
  if (stapel.length !== 1) fehler();
  const wurzel = doc.c.find((k) => typeof k === 'object');
  if (!wurzel) fehler();
  return wurzel;
}

/** Baum → XML-Text. */
export function xmlAus(k) {
  if (typeof k === 'string') return xmlEsc(k);
  const a = k.a.map(([n, v]) => ` ${n}="${attrEsc(v)}"`).join('');
  return k.c.length ? `<${k.q}${a}>${k.c.map(xmlAus).join('')}</${k.q}>` : `<${k.q}${a}/>`;
}

const elemente = (k) => (k?.c || []).filter((x) => typeof x === 'object');
const kinder = (k, n) => elemente(k).filter((x) => x.n === n);
const kind = (k, ...pfad) => pfad.reduce((x, n) => (x ? elemente(x).find((y) => y.n === n) : null), k);
const attr = (k, n) => (k?.a.find(([x]) => x === n) || [])[1] ?? '';
const roh = (k) => (k ? k.c.map((x) => (typeof x === 'string' ? x : roh(x))).join('') : '');
const wert = (k, ...pfad) => roh(kind(k, ...pfad)).replace(/\s+/g, ' ').trim();

/** Formatierten GAEB-Text (p, span, br …) in Klartext mit Zeilenumbrüchen. */
export function klartext(k) {
  if (!k) return '';
  const teile = [];
  const lauf = (x) => {
    if (typeof x === 'string') { teile.push(x.replace(/\s+/g, ' ')); return; }
    if (x.n === 'br') { teile.push('\n'); return; }
    if (x.n === 'image' || x.n === 'attachment') return;
    const block = x.n === 'p' || x.n === 'div' || x.n === 'table' || x.n === 'tr';
    if (block) teile.push('\n');
    if (x.n === 'td') teile.push(' ');
    x.c.forEach(lauf);
    if (block) teile.push('\n');
  };
  k.c.forEach(lauf);
  return teile.join('').split('\n').map((z) => z.replace(/\s+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ---------------------------------------------------------------------------
// Datei lesen
// ---------------------------------------------------------------------------
/** Bytes → Text (BOM, encoding-Angabe; sonst UTF-8, ersatzweise Windows-1252). */
export function gaebText(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return new TextDecoder('utf-8').decode(b.subarray(3));
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b.subarray(2));
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b.subarray(2));
  const kopf = new TextDecoder('latin1').decode(b.subarray(0, 200));
  const enc = (/encoding\s*=\s*["']([^"']+)["']/i.exec(kopf) || [])[1]?.toLowerCase() || '';
  if (/8859|1252|latin/.test(enc)) return new TextDecoder('windows-1252').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}

const zahl = (v) => {
  const s = String(v ?? '').trim();
  if (!s) return null;
  const n = Number(s.includes(',') && !s.includes('.') ? s.replace(',', '.') : s);
  return Number.isFinite(n) ? n : null;
};
const ja = (k, n) => /^(yes|true|1)$/i.test(wert(k, n));

// Elemente einer Position, die wir selbst schreiben (Rest bleibt beim Export erhalten)
const EIGEN = new Set(['Qty', 'QtyTBD', 'QU', 'UP', 'UPBkdn', 'UPComp1', 'UPComp2', 'UPComp3', 'UPComp4', 'UPComp5', 'UPComp6', 'IT', 'Description', 'DiscountPcnt', 'TimeQu', 'QtySplit']);

const HTML_ZEIT = /^(h|std|std\.|stunde|stunden)$/i;

/**
 * GAEB-XML lesen. Liefert { phase, version, versDate, projekt, lblPrj, auftraggeber, boq, bereiche,
 * positionen, hinweise, summe }. Positionen sind schon im Format von Berger KI (ohne id).
 */
export function leseGaeb(text) {
  const t = String(text || '').replace(/^\uFEFF/, '');
  if (!/^\s*</.test(t)) throw new Error('Das ist keine GAEB-XML-Datei (z. B. .x83). Ältere GAEB-90/2000-Dateien (.d83, .p83) bitte als GAEB DA XML anfordern.');
  const gaeb = parseXml(t);
  if (gaeb.n !== 'GAEB') throw new Error('Das ist keine GAEB-Datei.');
  const ns = attr(gaeb, 'xmlns') || '';
  const info = kind(gaeb, 'GAEBInfo');
  const version = wert(info, 'Version') || (/\/(\d\.\d)$/.exec(ns) || [])[1] || '';
  if (version && !/^3\./.test(version)) throw new Error(`GAEB-Version ${version} wird nicht unterstützt (nur GAEB DA XML 3.x).`);
  const award = kind(gaeb, 'Award');
  if (!award) throw new Error('In der Datei steht kein Leistungsverzeichnis.');
  const phase = wert(award, 'DP') || (/DA(\d\d)/.exec(ns) || [])[1] || '';
  const prj = kind(gaeb, 'PrjInfo');
  const own = kind(award, 'OWN');
  const adr = kind(own, 'Address');
  const boq = kind(award, 'BoQ');
  if (!boq) throw new Error('In der Datei steht kein Leistungsverzeichnis (BoQ).');
  const boqInfo = kind(boq, 'BoQInfo');
  const bereiche = [];
  const positionen = [];
  const hinweise = [];
  const textVon = (k) => klartext(kind(k, 'Description', 'CompleteText', 'DetailTxt', 'Text') || kind(k, 'Description', 'CompleteText', 'DetailTxt'));
  const kurzVon = (k) => klartext(kind(k, 'Description', 'CompleteText', 'OutlineText', 'OutlTxt', 'TextOutlTxt') || kind(k, 'Description', 'OutlineText', 'OutlTxt', 'TextOutlTxt') || kind(k, 'Description', 'OutlineText', 'OutlTxt'));
  const lauf = (body, pfad, titel) => {
    for (const k of elemente(body)) {
      if (k.n === 'BoQCtgy') {
        const rno = attr(k, 'RNoPart');
        const name = klartext(kind(k, 'LblTx')) || '';
        const neuPfad = [...pfad, rno];
        bereiche.push({ pfad: neuPfad.join('.'), rno, id: attr(k, 'ID'), titel: name, tiefe: neuPfad.length });
        lauf(kind(k, 'BoQBody'), neuPfad, [...titel, `${neuPfad.join('.')} ${name}`.trim()]);
      } else if (k.n === 'Itemlist') {
        for (const x of elemente(k)) {
          if (x.n === 'Item') positionen.push(position(x, pfad, titel));
          else if (x.n === 'Remark' || x.n === 'PerfDescr') { const h = textVon(x) || kurzVon(x); if (h) hinweise.push({ pfad: pfad.join('.'), text: h }); } else if (x.n === 'MarkupItem') hinweise.push({ pfad: pfad.join('.'), text: `Zuschlagsposition ${attr(x, 'RNoPart')} wird nicht übernommen.` });
        }
      } else if (k.n === 'Remark' || k.n === 'PerfDescr') {
        const h = textVon(k) || kurzVon(k);
        if (h) hinweise.push({ pfad: pfad.join('.'), text: h });
      }
    }
  };
  const position = (k, pfad, titel) => {
    const rno = attr(k, 'RNoPart');
    const oz = [...pfad, rno].filter(Boolean).join('.');
    const lang = textVon(k);
    const kurz = kurzVon(k) || lang.split('\n')[0].slice(0, 160);
    const provis = wert(k, 'Provis');
    const alnSer = wert(k, 'ALNSerNo');
    const pauschal = ja(k, 'LumpSumItem');
    const entfaellt = ja(k, 'NotAppl');
    const qty = zahl(wert(k, 'Qty'));
    const art = entfaellt ? 'entfaellt' : /without/i.test(provis) ? 'bedarf' : /with/i.test(provis) ? 'bedarfMitGb' : alnSer && alnSer !== '0' ? 'alternativ' : pauschal ? 'pauschal' : 'normal';
    // Was wir nicht selbst schreiben, bleibt für den Export erhalten (vor bzw. nach der Menge)
    const vor = [];
    const nach = [];
    let gesehen = false;
    for (const x of elemente(k)) {
      if (EIGEN.has(x.n)) { if (x.n === 'Qty' || x.n === 'QU' || x.n === 'QtyTBD') gesehen = true; continue; }
      (gesehen ? nach : vor).push(xmlAus(x));
    }
    const qu = wert(k, 'QU');
    return {
      art: HTML_ZEIT.test(qu) ? 'arbeit' : 'sonstiges',
      bezeichnung: (kurz || `Position ${oz}`).slice(0, 300),
      beschreibung: lang && lang !== kurz ? lang.slice(0, 8000) : '',
      menge: qty ?? (pauschal ? 1 : 0),
      einheit: qu || (pauschal ? 'psch' : ''),
      einzelpreis: zahl(wert(k, 'UP')) ?? 0,
      oz,
      bereich: titel.join(' › '),
      ...(['bedarf', 'alternativ', 'entfaellt'].includes(art) ? { ohneGb: true } : {}),
      gaeb: { id: attr(k, 'ID'), rno, pfad: pfad.join('.'), art, qu, ohneMenge: qty == null, mengeOffen: ja(k, 'QtyTBD'), vor, nach },
    };
  };
  lauf(kind(boq, 'BoQBody'), [], []);
  if (!positionen.length) throw new Error('Das Leistungsverzeichnis hat keine Positionen.');
  return {
    phase, version: version || '3.2', versDate: wert(info, 'VersDate'),
    projekt: wert(prj, 'NamePrj') || wert(boqInfo, 'Name') || '',
    lblPrj: wert(prj, 'LblPrj') || wert(boqInfo, 'LblBoQ') || '',
    auftraggeber: { name: [wert(adr, 'Name1'), wert(adr, 'Name2')].filter(Boolean).join(' '), strasse: wert(adr, 'Street'), plz: wert(adr, 'PCode'), ort: wert(adr, 'City'), email: wert(adr, 'Email') || wert(adr, 'EMail'), telefon: wert(adr, 'Phone') },
    ownXml: own ? xmlAus(own) : '',
    boq: { id: attr(boq, 'ID'), name: wert(boqInfo, 'Name'), lbl: wert(boqInfo, 'LblBoQ'), bkdnXml: kinder(boqInfo, 'BoQBkdn').map(xmlAus) },
    bereiche,
    positionen,
    hinweise,
    mitPreisen: positionen.some((p) => p.einzelpreis > 0),
  };
}

const PHASEN = { 81: 'Leistungsbeschreibung', 82: 'Kostenansatz', 83: 'Angebotsaufforderung', 84: 'Angebotsabgabe', 85: 'Nebenangebot', 86: 'Auftragserteilung' };
export const phaseName = (dp) => (PHASEN[dp] ? `X${dp} ${PHASEN[dp]}` : dp ? `X${dp}` : 'GAEB');

/** Was im Projekt bleibt (Positionen stehen im Ergebnis). */
export function gaebProjektInfo(lv, { datei = '', jetzt = new Date().toISOString() } = {}) {
  return {
    datei: String(datei).slice(0, 200), phase: lv.phase, version: lv.version, versDate: lv.versDate,
    projekt: lv.projekt, lblPrj: lv.lblPrj, ownXml: lv.ownXml, boq: lv.boq,
    bereiche: lv.bereiche, hinweise: lv.hinweise.slice(0, 200), importiertAm: jetzt,
  };
}

// ---------------------------------------------------------------------------
// Export X84 (Angebotsabgabe)
// ---------------------------------------------------------------------------
const dez = (n, s) => (Math.round((Number(n) || 0) * 10 ** s) / 10 ** s).toFixed(s);
const up = (n) => { const s = dez(n, 3); return s.endsWith('0') ? dez(n, 2) : s; };
const zaehlt = (pos) => !pos.ohneGb && !['bedarf', 'alternativ', 'entfaellt'].includes(pos.gaeb?.art);

/** Prüfen vor dem Export: ohne Preis, geänderte Mengen, fremde Positionen. */
export function gaebPruefen(projekt) {
  const pos = projekt.ergebnis?.positionen || [];
  const lv = pos.filter((p) => p.gaeb?.id || p.gaeb?.rno);
  return {
    anzahl: lv.length,
    ohnePreis: lv.filter((p) => !(Number(p.einzelpreis) > 0) && p.gaeb?.art !== 'entfaellt'),
    eigene: pos.filter((p) => !(p.gaeb?.id || p.gaeb?.rno)),
  };
}

/** Projekt mit GAEB-Herkunft → X84-XML. */
export function gaebX84(projekt, betrieb = {}, { jetzt = new Date() } = {}) {
  const g = projekt.gaeb;
  if (!g) throw new Error('Dieses Projekt kommt nicht aus einer GAEB-Datei.');
  const pos = (projekt.ergebnis?.positionen || []).filter((p) => p.gaeb?.id || p.gaeb?.rno);
  if (!pos.length) throw new Error('Keine Positionen aus dem Leistungsverzeichnis mehr im Projekt.');
  const version = /^3\.[0-3]$/.test(g.version) ? g.version : '3.2';
  const ns = `http://www.gaeb.de/GAEB_DA_XML/DA84/${version}`;
  const z2 = (n) => String(n).padStart(2, '0');
  const datum = `${jetzt.getFullYear()}-${z2(jetzt.getMonth() + 1)}-${z2(jetzt.getDate())}`;
  const zeit = `${z2(jetzt.getHours())}:${z2(jetzt.getMinutes())}:${z2(jetzt.getSeconds())}`;
  const el = (n, v) => (v === '' || v == null ? '' : `<${n}>${xmlEsc(v)}</${n}>`);
  const span = (t) => `<p><span>${xmlEsc(t)}</span></p>`;
  const betrag = (p) => (Math.round((Number(p.menge) || 0) * (Number(p.einzelpreis) || 0) * 100) / 100);

  const itemXml = (p) => {
    const x = p.gaeb;
    const menge = x.ohneMenge && x.art === 'pauschal' ? '' : `<Qty>${dez(p.menge, 3)}</Qty>`;
    const qu = x.qu && (x.qu === p.einheit || !p.einheit) ? x.qu : p.einheit || x.qu || '';
    return `<Item${x.id ? ` ID="${attrEsc(x.id)}"` : ''} RNoPart="${attrEsc(x.rno)}">${(x.vor || []).join('')}${menge}${el('QU', qu)}<UP>${up(p.einzelpreis)}</UP><IT>${dez(x.art === 'entfaellt' ? 0 : betrag(p), 2)}</IT>${(x.nach || []).join('')}<Description><OutlineText><OutlTxt><TextOutlTxt>${span(String(p.bezeichnung || '').slice(0, 300))}</TextOutlTxt></OutlTxt></OutlineText></Description></Item>`;
  };

  // Baum aus den Bereichen; Positionen hängen an ihrem Pfad
  const bereiche = (g.bereiche || []).slice();
  const bekannt = new Set(bereiche.map((b) => b.pfad));
  for (const p of pos) {
    const teile = String(p.gaeb.pfad || '').split('.').filter(Boolean);
    for (let i = 1; i <= teile.length; i++) {
      const pf = teile.slice(0, i).join('.');
      if (!bekannt.has(pf)) { bekannt.add(pf); bereiche.push({ pfad: pf, rno: teile[i - 1], titel: '', tiefe: i }); }
    }
  }
  const summeVon = (pfad) => pos.filter((p) => zaehlt(p) && (p.gaeb.pfad === pfad || String(p.gaeb.pfad).startsWith(`${pfad}.`) || pfad === '')).reduce((n, p) => n + betrag(p), 0);
  const body = (pfad) => {
    const unter = bereiche.filter((b) => b.pfad.split('.').length === (pfad ? pfad.split('.').length + 1 : 1) && (pfad ? b.pfad.startsWith(`${pfad}.`) : true));
    const eigene = pos.filter((p) => (p.gaeb.pfad || '') === pfad);
    const ctgy = unter.map((b) => `<BoQCtgy${b.id ? ` ID="${attrEsc(b.id)}"` : ''} RNoPart="${attrEsc(b.rno)}"><LblTx>${span(b.titel || '')}</LblTx>${body(b.pfad)}<Totals><Total>${dez(summeVon(b.pfad), 2)}</Total></Totals></BoQCtgy>`).join('');
    return `<BoQBody>${ctgy}${eigene.length ? `<Itemlist>${eigene.map(itemXml).join('')}</Itemlist>` : ''}</BoQBody>`;
  };
  const adresse = [el('Name1', String(betrieb.firmenname || '').slice(0, 40)), el('Name2', String(betrieb.inhaber || '').slice(0, 40)), el('Street', betrieb.strasse), el('PCode', betrieb.plz), el('City', betrieb.ort), el('Phone', betrieb.telefon)].join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<GAEB xmlns="${ns}">
<GAEBInfo><Version>${version}</Version>${el('VersDate', g.versDate)}<Date>${datum}</Date><Time>${zeit}</Time><ProgSystem>Berger KI</ProgSystem><ProgName>Berger KI</ProgName></GAEBInfo>
<PrjInfo>${el('NamePrj', g.projekt || projekt.titel || 'Angebot')}${el('LblPrj', g.lblPrj)}<Cur>EUR</Cur><CurLbl>Euro</CurLbl></PrjInfo>
<Award><DP>84</DP><AwardInfo><Cur>EUR</Cur><CurLbl>Euro</CurLbl></AwardInfo>${g.ownXml || ''}<CTR><Address>${adresse}</Address></CTR>
<BoQ${g.boq?.id ? ` ID="${attrEsc(g.boq.id)}"` : ''}><BoQInfo>${el('Name', g.boq?.name)}${el('LblBoQ', g.boq?.lbl)}${(g.boq?.bkdnXml || []).join('')}<Totals><Total>${dez(summeVon(''), 2)}</Total></Totals></BoQInfo>${body('')}</BoQ>
</Award>
</GAEB>
`;
}

/** Dateiname für den Export. */
export function gaebDateiname(projekt) {
  const basis = String(projekt.gaeb?.datei || projekt.titel || 'Angebot').replace(/\.[^.]+$/, '').replace(/[^\wäöüÄÖÜß-]+/g, '_').slice(0, 60) || 'Angebot';
  return `${basis}.X84`;
}

/**
 * Langtexte kürzen, damit ein großes LV in ein Projekt-Dokument passt
 * (Firestore erlaubt höchstens 1 MiB je Dokument). Die Langtexte stehen im
 * X84 nicht, sie dienen nur zur Ansicht und für das Angebots-PDF.
 */
export function gaebKuerzen(positionen, { proText = 3000, gesamt = 600000 } = {}) {
  let gekuerzt = 0;
  const groesse = (liste) => liste.reduce((s, p) => s + JSON.stringify(p).length, 0);
  let liste = positionen.map((p) => {
    if ((p.beschreibung || '').length <= proText) return p;
    gekuerzt += 1;
    return { ...p, beschreibung: `${p.beschreibung.slice(0, proText).trimEnd()} …` };
  });
  let grenze = proText;
  while (groesse(liste) > gesamt && grenze > 200) {
    grenze = Math.floor(grenze / 2);
    liste = liste.map((p) => {
      if ((p.beschreibung || '').length <= grenze + 2) return p;
      if (!p.beschreibung.endsWith(' …')) gekuerzt += 1;
      return { ...p, beschreibung: `${p.beschreibung.slice(0, grenze).trimEnd()} …` };
    });
  }
  return { positionen: liste, gekuerzt };
}
