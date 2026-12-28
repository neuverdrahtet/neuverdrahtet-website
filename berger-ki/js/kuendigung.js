// Runde 34 – Vorzeitig beendete, gekündigte oder abgebrochene Aufträge:
// Kündigungsakte mit Änderungshistorie, chronologische Projektakte,
// Leistungsstands-, Material- und Kostenübersicht, Übergabeprotokoll,
// Abrechnungsvorschlag und Export. Dazu ein Behinderungstagebuch.
//
// Grundsätze:
// - Keine rechtliche Einstufung. Die App sagt nie, ob eine Kündigung wirksam
//   ist oder welche Forderung besteht. Sie trennt nur
//   1. dokumentierte Kosten (belegt/erfasst),
//   2. Vergütung für erbrachte Leistungen (vereinbarte Preise × Leistungsstand),
//   3. rechtlich zu prüfende Positionen (z. B. nicht erbrachte Leistungen).
// - Nichts wird überschrieben: jede Änderung an der Akte landet in der
//   Historie (wer, wann, Feld, alt → neu). Die Historie wird nie gekürzt.
// - Reine Logik ohne DOM – in Node testbar (tests/kuendigung.test.mjs).

import { auftragsPositionen, summen, rundeCent, aktiveAbschlaege, belegBetraege } from './logik.js';
import { leistungsstand } from './leistungsstand.js';
import { istMinuten } from './budget.js';
import { SCHREIBEN_ARTEN, VERSANDARTEN } from './vob.js';

export const K_HINWEIS = 'Dokumentation und Rechenhilfe – keine Rechtsberatung. Ob eine Kündigung wirksam ist und welche Forderungen bestehen, prüft ein Rechtsanwalt.';
export const K_GRUNDLAGEN = { bgb: 'BGB-Werkvertrag', verbraucher: 'Verbraucherbauvertrag (BGB)', vob: 'VOB/B vereinbart', sonstiges: 'Sonstige Vereinbarung' };
export const K_PARTEIEN = { auftraggeber: 'Auftraggeber (Kunde)', auftragnehmer: 'Auftragnehmer (wir)', einvernehmlich: 'Einvernehmliche Aufhebung', abbruch: 'Abbruch ohne Erklärung' };
export const K_ZUGANG = { einschreiben: 'Einschreiben', bote: 'Bote / persönlich übergeben', mail: 'E-Mail', post: 'Brief', muendlich: 'Mündlich / telefonisch', unbekannt: 'Unbekannt' };
export const MAT_STATUS = { bestellt: 'Bestellt', geliefert: 'Geliefert (nicht eingebaut)', eingebaut: 'Eingebaut', zurueck: 'Zurückgegeben', beistellung: 'Beistellung durch Kunde' };
export const K_STATUS = { offen: 'In Bearbeitung', abgeschlossen: 'Akte abgeschlossen' };

const cent = rundeCent;
const txt = (v, n = 2000) => String(v ?? '').trim().slice(0, n);
const zahl = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const datum = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
const ja = (v) => v === true || v === 'true' || v === 'on' || v === 'ja';

/** Einfache Felder der Akte mit Normalisierung. */
const FELDER = {
  grundlage: (v) => (K_GRUNDLAGEN[v] ? v : 'bgb'),
  vertragsdokument: (v) => txt(v, 300),
  auftragsdatum: datum,
  auftragswert: (v) => cent(zahl(v)),
  kuendigungsdatum: datum,
  zugangAm: datum,
  zugangArt: (v) => (K_ZUGANG[v] ? v : 'unbekannt'),
  partei: (v) => (K_PARTEIEN[v] ? v : 'auftraggeber'),
  grund: (v) => txt(v, 2000),
  grundBeleg: (v) => txt(v, 300),
  planungStunden: (v) => Math.max(0, zahl(v)),
  planungText: (v) => txt(v, 1000),
  baustellenzustand: (v) => txt(v, 2000),
  aufmassAm: datum,
  aufmassTeilnehmer: (v) => txt(v, 300),
  aufmassGemeinsam: ja,
  schluesselAm: datum,
  schluesselAn: (v) => txt(v, 200),
  schluesselText: (v) => txt(v, 300),
  unterlagenAm: datum,
  unterlagenText: (v) => txt(v, 1000),
  notiz: (v) => txt(v, 2000),
  status: (v) => (K_STATUS[v] ? v : 'offen'),
};
export const K_FELDNAMEN = {
  grundlage: 'Vertragsgrundlage', vertragsdokument: 'Vertragsdokument', auftragsdatum: 'Auftragsdatum', auftragswert: 'Ursprünglicher Auftragswert',
  kuendigungsdatum: 'Kündigungsdatum', zugangAm: 'Zugang der Kündigung', zugangArt: 'Zugang per', partei: 'Kündigende Partei', grund: 'Dokumentierter Grund',
  grundBeleg: 'Beleg zum Grund', planungStunden: 'Planungsstunden', planungText: 'Planungsleistungen', baustellenzustand: 'Baustellenzustand',
  aufmassAm: 'Aufmaß am', aufmassTeilnehmer: 'Aufmaß Teilnehmer', aufmassGemeinsam: 'Aufmaß gemeinsam', schluesselAm: 'Schlüsselübergabe am',
  schluesselAn: 'Schlüssel an', schluesselText: 'Schlüssel', unterlagenAm: 'Unterlagen herausgegeben am', unterlagenText: 'Herausgegebene Unterlagen', notiz: 'Notiz', status: 'Status',
  material: 'Material',
};

/** Eine Materialzeile normalisieren. */
export function materialZeile(d = {}, { id } = {}) {
  return {
    id: txt(d.id || id || '', 40) || `m${Math.random().toString(36).slice(2, 8)}`,
    bezeichnung: txt(d.bezeichnung, 200) || 'Material',
    menge: Math.max(0, zahl(d.menge)),
    einheit: txt(d.einheit, 20) || 'Stk.',
    ek: Math.max(0, cent(zahl(d.ek))),
    status: MAT_STATUS[d.status] ? d.status : 'geliefert',
    rueckgabefaehig: ja(d.rueckgabefaehig),
    ruecknahmegebuehr: Math.max(0, cent(zahl(d.ruecknahmegebuehr))),
    quelle: txt(d.quelle, 80),
  };
}

/** Vorschlag für die Materialliste aus Bestellungen (mit projektId) und Material-Einkäufen am Auftrag. */
export function materialAusProjekt(p = {}, bestellungen = []) {
  const liste = [];
  for (const b of bestellungen) {
    if (!b || b._geloescht || b.projektId !== p.id || b.status === 'entwurf' || b.status === 'storniert') continue;
    for (const pos of b.positionen || []) {
      const geliefert = Math.min(zahl(pos.menge), zahl(pos.geliefert));
      const rest = Math.max(0, zahl(pos.menge) - geliefert);
      if (geliefert > 0) liste.push(materialZeile({ id: `b-${b.id}-${pos.id}-g`, bezeichnung: pos.bezeichnung, menge: geliefert, einheit: pos.einheit, ek: pos.ek, status: 'geliefert', quelle: `Bestellung ${b.nummer || b.id}` }));
      if (rest > 0) liste.push(materialZeile({ id: `b-${b.id}-${pos.id}-o`, bezeichnung: pos.bezeichnung, menge: rest, einheit: pos.einheit, ek: pos.ek, status: 'bestellt', quelle: `Bestellung ${b.nummer || b.id}` }));
    }
  }
  for (const e of p.einkaeufe || []) {
    if (e.art !== 'material') continue;
    liste.push(materialZeile({ id: `e-${e.id}`, bezeichnung: e.text || e.bezeichnung || e.lieferant || 'Material-Einkauf', menge: 1, einheit: 'psch', ek: e.betrag, status: 'geliefert', quelle: 'Einkauf am Auftrag' }));
  }
  for (const pos of auftragsPositionen(p)) {
    if (pos.beistellung) liste.push(materialZeile({ id: `bs-${pos.id}`, bezeichnung: pos.bezeichnung, menge: pos.menge, einheit: pos.einheit, ek: 0, status: 'beistellung', quelle: 'Position mit Kundenbeistellung' }));
  }
  return liste;
}

/** Akte anlegen. Vorbelegt aus dem Auftrag. */
export function kuendigungAnlegen(p = {}, e = {}, { von = '', jetzt = new Date().toISOString(), betrieb = {} } = {}) {
  if (p.kuendigung) throw new Error('Für diesen Auftrag gibt es schon eine Kündigungsakte.');
  const basis = {
    grundlage: String(p?.gewaehrleistung?.art || '').startsWith('vob') ? 'vob' : 'bgb',
    auftragsdatum: String(p.angenommenAm || p.angebot?.angenommenAm || p.auftragsbestaetigung?.datum || '').slice(0, 10),
    auftragswert: summen(auftragsPositionen(p), betrieb).netto,
  };
  const k = { material: [], historie: [], status: 'offen', angelegtAm: jetzt, angelegtVon: txt(von, 80) };
  for (const [f, norm] of Object.entries(FELDER)) if (f !== 'status') k[f] = norm(e[f] ?? basis[f] ?? '');
  k.material = (e.material || []).map((m) => materialZeile(m));
  k.historie.push({ am: jetzt, von: txt(von, 80), aktion: 'angelegt' });
  return k;
}

/** Änderung an der Akte – mit Historie je Feld. Abgeschlossene Akten nehmen nur noch Notizen und den Status an. */
export function kuendigungAendern(k, e = {}, { von = '', jetzt = new Date().toISOString() } = {}) {
  if (!k) throw new Error('Keine Kündigungsakte.');
  const neu = { ...k, historie: [...(k.historie || [])] };
  const zu = k.status === 'abgeschlossen';
  for (const [f, norm] of Object.entries(FELDER)) {
    if (!(f in e)) continue;
    if (zu && f !== 'status' && f !== 'notiz') continue;
    const wert = norm(e[f]);
    if (JSON.stringify(wert) === JSON.stringify(k[f] ?? (typeof wert === 'boolean' ? false : ''))) continue;
    neu.historie.push({ am: jetzt, von: txt(von, 80), feld: f, alt: k[f] ?? '', neu: wert });
    neu[f] = wert;
  }
  if (e.material && !zu) {
    const m = e.material.map((x) => materialZeile(x));
    const alt = k.material || [];
    if (JSON.stringify(m) !== JSON.stringify(alt)) {
      neu.historie.push({ am: jetzt, von: txt(von, 80), feld: 'material', alt: `${alt.length} Zeilen, ${materialSummen(alt).gesamtEk} € EK`, neu: `${m.length} Zeilen, ${materialSummen(m).gesamtEk} € EK` });
      neu.material = m;
    }
  }
  return neu;
}

/** Summen der Materialliste je Status. */
export function materialSummen(material = []) {
  const s = { bestellt: 0, geliefert: 0, eingebaut: 0, zurueck: 0, beistellung: 0, rueckgabefaehig: 0, gebuehren: 0, gesamtEk: 0 };
  for (const m of material) {
    const w = cent(m.menge * m.ek);
    s[m.status] = cent((s[m.status] || 0) + w);
    if (m.status !== 'zurueck' && m.status !== 'beistellung') s.gesamtEk = cent(s.gesamtEk + w);
    if (m.rueckgabefaehig && (m.status === 'geliefert' || m.status === 'bestellt')) s.rueckgabefaehig = cent(s.rueckgabefaehig + w);
    s.gebuehren = cent(s.gebuehren + (m.ruecknahmegebuehr || 0));
  }
  return s;
}

/** Leistungsstand und Kennzahlen des Auftrags zum Kündigungszeitpunkt. */
export function kuendigungsStand(p = {}, { betrieb = {}, teamZeiten = [], jetzt = new Date() } = {}) {
  const k = p.kuendigung || {};
  const ls = leistungsstand(p, betrieb);
  const ausgefuehrt = ls.zeilen.filter((z) => z.prozent > 0).map((z) => ({ bezeichnung: z.pos.bezeichnung, menge: z.pos.menge, einheit: z.pos.einheit, prozent: z.prozent, wert: z.wert, betrag: z.betrag }));
  const offen = ls.zeilen.filter((z) => z.prozent < 100).map((z) => ({ bezeichnung: z.pos.bezeichnung, menge: z.pos.menge, einheit: z.pos.einheit, prozent: 100 - z.prozent, wert: cent(z.betrag * (ls.auftrag > 0 && ls.zeilen.length ? ls.auftrag / ls.zeilen.reduce((s, x) => s + x.betrag, 0) : 1) * (100 - z.prozent) / 100) }));
  const nt = p.nachtraege || [];
  const ntWert = (n) => summen(n.positionen || [], betrieb).netto;
  const abschlaege = aktiveAbschlaege(p);
  const abschlagNetto = cent(abschlaege.reduce((s, a) => s + belegBetraege(a).netto, 0));
  const abschlagBezahlt = cent(abschlaege.filter((a) => a.bezahlt).reduce((s, a) => s + belegBetraege(a).zahlbetrag, 0) + abschlaege.filter((a) => !a.bezahlt).reduce((s, a) => s + (a.teilzahlungen || []).reduce((n, z) => n + zahl(z.betrag), 0), 0));
  return {
    auftragswert: k.auftragswert || ls.auftrag,
    leistungsstand: ls.prozent, erbracht: ls.erbracht, gepflegt: !!p.leistungsstand?.stand && Object.keys(p.leistungsstand.stand).length > 0,
    ausgefuehrt, offen,
    stunden: Math.round(istMinuten(p, teamZeiten, jetzt) / 6) / 10,
    planungStunden: k.planungStunden || 0,
    nachtraegeFrei: nt.filter((n) => n.status === 'angenommen').map((n) => ({ nummer: n.nummer, titel: n.titel || n.grund || '', wert: ntWert(n), online: !!n.unterschrift?.online })),
    nachtraegeOffen: nt.filter((n) => n.status === 'offen').map((n) => ({ nummer: n.nummer, titel: n.titel || n.grund || '', wert: ntWert(n) })),
    abschlaege: abschlaege.map((a) => ({ nummer: a.nummer, datum: a.datum, netto: belegBetraege(a).netto, bezahlt: !!a.bezahlt })),
    abschlagNetto, abschlagBezahlt,
    material: materialSummen(k.material || []),
    fotos: (p.bilder || []).length + (p.fotos || []).length,
    schreiben: (p.schreiben || []).length,
    dokumente: (p.dokumente || []).length,
  };
}

/**
 * Abrechnungsvorschlag in drei getrennten Blöcken. Beträge netto.
 * Es wird nichts als „geschuldet“ oder „wirksam“ eingestuft.
 */
export function abrechnungsVorschlag(p = {}, stand, { betrieb = {} } = {}) {
  const k = p.kuendigung || {};
  const ks = Number(betrieb.stundenKosten) || 0;
  const m = stand.material;
  const kosten = [
    { titel: 'Lohnkosten erfasste Stunden', betrag: cent(stand.stunden * ks), formel: `${stand.stunden} Std. × ${ks} € interne Kosten je Std.` },
    ...(stand.planungStunden ? [{ titel: 'Planungsleistungen', betrag: cent(stand.planungStunden * ks), formel: `${stand.planungStunden} Std. × ${ks} €` }] : []),
    { titel: 'Material eingebaut (EK)', betrag: m.eingebaut, formel: 'Σ Menge × EK, Status „Eingebaut“' },
    { titel: 'Material geliefert, nicht eingebaut (EK)', betrag: m.geliefert, formel: 'Σ Menge × EK, Status „Geliefert“' },
    { titel: 'Material bestellt, noch nicht geliefert (EK)', betrag: m.bestellt, formel: 'Σ Menge × EK, Status „Bestellt“' },
    { titel: 'Rücknahmegebühren', betrag: m.gebuehren, formel: 'Σ Rücknahmegebühren der Materialzeilen' },
  ].filter((x) => x.betrag > 0 || x.titel.startsWith('Lohn'));
  const kostenSumme = cent(kosten.reduce((s, x) => s + x.betrag, 0));
  const frei = stand.nachtraegeFrei.reduce((s, n) => s + n.wert, 0);
  const verguetung = [
    { titel: 'Erbrachte Leistungen nach Leistungsstand', betrag: stand.erbracht, formel: `vereinbarte Preise × Leistungsstand je Position (${stand.leistungsstand} %)${stand.gepflegt ? '' : ' – Leistungsstand noch nicht gepflegt'}` },
    { titel: 'abzüglich berechneter Abschläge', betrag: -stand.abschlagNetto, formel: `${stand.abschlaege.length} Abschlagsrechnung(en), netto` },
  ];
  const verguetungSumme = cent(verguetung.reduce((s, x) => s + x.betrag, 0));
  const nichtErbracht = cent(Math.max(0, stand.auftragswert - stand.erbracht));
  const vermutung = cent(nichtErbracht * 0.05);
  const pruefen = [
    { titel: 'Wert der nicht erbrachten Leistungen', betrag: nichtErbracht, formel: `Auftragswert ${stand.auftragswert} € − erbracht ${stand.erbracht} €`,
      hinweis: k.grundlage === 'vob'
        ? 'Ob und in welcher Höhe dafür eine Vergütung verlangt werden kann, hängt von Kündigungsart und -grund ab (bei VOB/B z. B. § 8 Abs. 1 Nr. 2 VOB/B: vereinbarte Vergütung abzüglich ersparter Kosten). Rechtlich prüfen lassen.'
        : `Ob und in welcher Höhe dafür eine Vergütung verlangt werden kann, hängt von Kündigungsart und -grund ab (z. B. freie Kündigung § 648 BGB – gesetzliche Vermutung 5 % des nicht erbrachten Teils = ${vermutung.toFixed(2).replace('.', ',')} € – oder Kündigung aus wichtigem Grund § 648a BGB). Rechtlich prüfen lassen.` },
    ...(stand.nachtraegeOffen.length ? [{ titel: 'Nicht freigegebene Nachträge', betrag: cent(stand.nachtraegeOffen.reduce((s, n) => s + n.wert, 0)), formel: `${stand.nachtraegeOffen.length} Nachtrag/Nachträge mit Status „Offen“`, hinweis: 'Ohne Beauftragung durch den Kunden – ob eine Vergütung besteht, ist rechtlich zu prüfen.' }] : []),
    ...(m.geliefert > 0 ? [{ titel: 'Geliefertes, nicht eingebautes Material', betrag: m.geliefert, formel: 'EK laut Materialliste', hinweis: `${m.rueckgabefaehig > 0 ? `Davon rückgabefähig: ${m.rueckgabefaehig.toFixed(2).replace('.', ',')} € EK. ` : ''}Ob der Kunde es übernimmt oder bezahlt, ist zu klären.` }] : []),
  ];
  return {
    kosten, kostenSumme,
    verguetung, verguetungSumme, nachtraegeFreiInfo: frei > 0 ? `Beauftragte Nachträge (${cent(frei)} € netto) sind im Auftragswert und Leistungsstand enthalten.` : '',
    pruefen, pruefenSumme: cent(pruefen.reduce((s, x) => s + x.betrag, 0)),
    hinweis: K_HINWEIS,
  };
}

/** Chronologische Projektakte aus allem, was am Auftrag erfasst ist. */
export function chronologie(p = {}, { teamZeiten = [], bestellungen = [] } = {}) {
  const ev = [];
  const add = (d, art, text) => { const x = String(d || '').slice(0, 10); if (/^\d{4}-\d{2}-\d{2}$/.test(x)) ev.push({ datum: x, art, text }); };
  add(p.erstelltAm, 'anfrage', 'Anfrage / Projekt angelegt');
  if (p.angebot?.datum) add(p.angebot.datum, 'angebot', `Angebot ${p.angebot.nummer || ''}`.trim());
  if (p.angenommenAm || p.angebot?.angenommenAm) add(p.angenommenAm || p.angebot.angenommenAm, 'auftrag', 'Auftrag erteilt');
  if (p.auftragsbestaetigung?.datum) add(p.auftragsbestaetigung.datum, 'auftrag', `Auftragsbestätigung${p.auftragsbestaetigung.gesendetAm ? ' (versendet)' : ''}`);
  for (const t of p.termine || []) add(t.datum || t.start, 'termin', `Termin${t.titel ? `: ${t.titel}` : ''}`);
  // Zeiten je Tag zusammengefasst
  const tage = new Map();
  for (const z of teamZeiten.filter((x) => x && !x._geloescht && x.projektId === p.id)) tage.set(String(z.datum || z.start || '').slice(0, 10), (tage.get(String(z.datum || z.start || '').slice(0, 10)) || 0) + (Number(z.dauerMinuten) || 0));
  for (const [d, min] of tage) add(d, 'arbeit', `Arbeitszeit ${Math.round(min / 6) / 10} Std.`);
  for (const n of p.nachtraege || []) {
    add(n.datum, 'nachtrag', `Nachtrag ${n.nummer || ''} angelegt`.trim());
    if (n.entschiedenAm) add(n.entschiedenAm, 'nachtrag', `Nachtrag ${n.nummer || ''} ${n.status === 'angenommen' ? 'beauftragt' : n.status === 'abgelehnt' ? 'abgelehnt' : 'entschieden'}${n.unterschrift?.online ? ' (online)' : ''}`);
  }
  for (const a of p.abschlaege || []) { add(a.datum, 'rechnung', `Abschlagsrechnung ${a.nummer || ''}${a.storno ? ' (storniert)' : ''}`); if (a.bezahltAm) add(a.bezahltAm, 'zahlung', `Zahlung auf ${a.nummer || 'Abschlag'}`); }
  for (const b of bestellungen.filter((x) => x && !x._geloescht && x.projektId === p.id)) {
    add(b.bestelltAm || b.erstelltAm, 'material', `Bestellung ${b.nummer || ''} bei ${b.lieferant || 'Lieferant'}`);
    for (const l of b.lieferungen || []) add(l.datum, 'material', `Lieferung zu Bestellung ${b.nummer || ''}`);
  }
  for (const s of p.schreiben || []) add(s.datum, 'schreiben', `${SCHREIBEN_ARTEN[s.art]?.titel || 'Schreiben'}${s.nummer ? ` ${s.nummer}` : ''}${s.versandart || s.versand ? ` (${VERSANDARTEN[s.versandart || s.versand] || s.versandart || s.versand})` : ''}`);
  for (const b of p.behinderungen || []) add(b.von, 'behinderung', `Behinderung: ${b.grund}${b.bis ? ` bis ${b.bis}` : ' (andauernd)'}`);
  const k = p.kuendigung;
  if (k) {
    add(k.kuendigungsdatum, 'kuendigung', `Kündigung erklärt durch ${K_PARTEIEN[k.partei] || k.partei}`);
    add(k.zugangAm, 'kuendigung', `Kündigung zugegangen (${K_ZUGANG[k.zugangArt] || k.zugangArt})`);
    add(k.aufmassAm, 'aufmass', `${k.aufmassGemeinsam ? 'Gemeinsames ' : ''}Aufmaß${k.aufmassTeilnehmer ? ` mit ${k.aufmassTeilnehmer}` : ''}`);
    add(k.schluesselAm, 'uebergabe', `Schlüsselübergabe${k.schluesselAn ? ` an ${k.schluesselAn}` : ''}`);
    add(k.unterlagenAm, 'uebergabe', 'Unterlagen herausgegeben');
  }
  const rang = { anfrage: 0, angebot: 1, auftrag: 2 };
  return ev.sort((a, b) => a.datum.localeCompare(b.datum) || (rang[a.art] ?? 5) - (rang[b.art] ?? 5));
}

/** Übergabeprotokoll als Zeilen [Punkt, Angabe]. */
export function uebergabeprotokoll(k = {}) {
  return [
    ['Baustellenzustand', k.baustellenzustand || '– nicht erfasst –'],
    ['Gemeinsames Aufmaß', k.aufmassAm ? `${k.aufmassGemeinsam ? 'Ja' : 'Einseitig'} am ${k.aufmassAm}${k.aufmassTeilnehmer ? `, Teilnehmer: ${k.aufmassTeilnehmer}` : ''}` : '– nicht erfasst –'],
    ['Schlüsselübergabe', k.schluesselAm ? `am ${k.schluesselAm}${k.schluesselAn ? ` an ${k.schluesselAn}` : ''}${k.schluesselText ? ` (${k.schluesselText})` : ''}` : '– nicht erfasst –'],
    ['Herausgabe von Unterlagen', k.unterlagenAm ? `am ${k.unterlagenAm}${k.unterlagenText ? `: ${k.unterlagenText}` : ''}` : '– nicht erfasst –'],
  ];
}

/** Was in der Akte noch fehlt (keine Bewertung, nur Vollständigkeit). */
export function fehlendeAngaben(k = {}, stand = null) {
  const f = [];
  if (!k.kuendigungsdatum) f.push('Kündigungsdatum');
  if (!k.zugangAm) f.push('Zugang der Kündigung');
  if (!k.grund) f.push('Dokumentierter Kündigungsgrund');
  if (!k.baustellenzustand) f.push('Baustellenzustand');
  if (!k.aufmassAm) f.push('Aufmaß');
  if (stand && !stand.gepflegt) f.push('Leistungsstand je Position');
  if (stand && !stand.fotos) f.push('Fotos');
  return f;
}

/** Export für Steuerberater oder Rechtsanwalt: vollständiges, maschinenlesbares Paket (die Prüfsumme bildet der Aufrufer). */
export function exportPaket(p = {}, { betrieb = {}, teamZeiten = [], bestellungen = [], jetzt = new Date() } = {}) {
  const k = p.kuendigung;
  if (!k) throw new Error('Keine Kündigungsakte.');
  const stand = kuendigungsStand(p, { betrieb, teamZeiten, jetzt });
  return {
    art: 'crafturio-kuendigungsakte', version: 1, erstelltAm: jetzt.toISOString(), hinweis: K_HINWEIS,
    auftrag: { id: p.id, titel: p.ergebnis?.betreff || p.titel || '', kundeId: p.kundeId || '' },
    akte: { ...k, historie: undefined },
    historie: k.historie || [],
    stand,
    abrechnungsvorschlag: abrechnungsVorschlag(p, stand, { betrieb }),
    chronologie: chronologie(p, { teamZeiten, bestellungen }),
    uebergabeprotokoll: uebergabeprotokoll(k),
    fotos: [...(p.bilder || []), ...(p.fotos || [])].map((f, i) => ({ nr: i + 1, name: f?.name || f?.titel || `Foto ${i + 1}`, aufgenommen: f?.datum || f?.am || '', sha256: f?.sha256 || '' })),
  };
}

// ---------------------------------------------------------------------------
// Behinderungstagebuch (ergänzt die VOB-Behinderungsanzeige)
// ---------------------------------------------------------------------------
export const BEH_URSACHEN = { vorgewerk: 'Vorgewerk nicht fertig', planung: 'Pläne/Freigaben fehlen', zugang: 'Kein Zugang zur Baustelle', material: 'Beistellung des Kunden fehlt', witterung: 'Witterung', anordnung: 'Anordnung des Auftraggebers', sonstiges: 'Sonstiges' };

export function behinderung(e = {}, { id, von = '', jetzt = new Date().toISOString() } = {}) {
  const v = datum(e.von);
  if (!v) throw new Error('Bitte den Beginn der Behinderung angeben.');
  const b = datum(e.bis);
  if (b && b < v) throw new Error('Das Ende liegt vor dem Beginn.');
  if (!txt(e.grund)) throw new Error('Bitte beschreiben, was die Arbeit behindert.');
  return {
    id: txt(id || e.id || `bh${Date.now().toString(36)}`, 40), von: v, bis: b, ursache: BEH_URSACHEN[e.ursache] ? e.ursache : 'sonstiges',
    grund: txt(e.grund, 1000), folgen: txt(e.folgen, 1000), stunden: Math.max(0, zahl(e.stunden)), personen: Math.max(0, Math.round(zahl(e.personen))),
    angezeigt: txt(e.angezeigt, 60), erfasstAm: jetzt, erfasstVon: txt(von, 80),
  };
}

/** Summen: Tage (Kalendertage bis heute bei offenem Ende) und dokumentierte Ausfallstunden. */
export function behinderungSummen(liste = [], heute) {
  let tage = 0, stunden = 0;
  for (const b of liste) {
    const bis = b.bis || heute;
    if (bis && b.von) tage += Math.max(1, Math.round((Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${b.von}T00:00:00Z`)) / 864e5) + 1);
    stunden += Number(b.stunden) || 0;
  }
  return { anzahl: liste.length, tage, stunden, offen: liste.filter((b) => !b.bis).length };
}

