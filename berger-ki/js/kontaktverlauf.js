// Kontaktverlauf je Kunde: Telefonate und Absprachen festhalten und mit
// allem anderen (Angebote, Rechnungen, Mahnungen, Termine, Notizen, Dateien,
// Website-Anfragen, erledigte Aufgaben) auf einer Zeitleiste zeigen.
// Kontakte liegen als Akte-Notiz mit Feld „kontakt“ – keine neue Sammlung.
// Reine Logik (tests/kontaktverlauf.test.mjs).
import { akteEintrag } from './logik.js';

export const KONTAKT_ARTEN = {
  'anruf-rein': { icon: '📞', name: 'Anruf vom Kunden' },
  'anruf-raus': { icon: '📱', name: 'Kunde angerufen' },
  'nicht-erreicht': { icon: '📵', name: 'Nicht erreicht' },
  besuch: { icon: '🤝', name: 'Gespräch vor Ort' },
  mail: { icon: '✉️', name: 'E-Mail / Brief' },
  sonstiges: { icon: '💬', name: 'Sonstiges' },
};
export const VERLAUF_FILTER = { alle: 'Alles', kontakt: 'Kontakte', beleg: 'Angebote & Rechnungen', termin: 'Termine' };

/** Kontakt als Akte-Eintrag. am: ISO-Zeitpunkt (Datum + Uhrzeit). */
export function kontaktEintrag({ id, kundeId, projektId = '', art, text = '', am, von = '', jetzt = new Date().toISOString() }) {
  if (!kundeId) throw new Error('Kein Kunde angegeben.');
  if (!KONTAKT_ARTEN[art]) throw new Error('Bitte die Art des Kontakts wählen.');
  const t = String(text || '').trim().slice(0, 2000);
  if (!t && art !== 'nicht-erreicht') throw new Error('Bitte kurz notieren, worum es ging.');
  const zeit = am && !Number.isNaN(Date.parse(am)) ? new Date(am).toISOString() : jetzt;
  return {
    ...akteEintrag({ id, art: 'notiz', kundeId, projektId, text: t || KONTAKT_ARTEN[art].name, jetzt: zeit }),
    kontakt: { art, von: String(von || '').slice(0, 80) },
  };
}

export const istKontakt = (e) => !!e?.kontakt && e.art === 'notiz';

const tag = (d) => String(d || '').slice(0, 10);
const ereignis = (o) => (o.datum ? o : null);

/**
 * Zeitleiste eines Kunden, neueste zuerst. Jeder Eintrag:
 * { datum (ISO, ggf. nur Tag), typ: kontakt|notiz|datei|beleg|termin|anfrage|aufgabe,
 *   icon, titel, text, projektId, ref, id }
 */
export function kundenVerlauf({ kundeId, projekte = [], akte = [], aufgaben = [], anfragen = [], heute = '' }) {
  const liste = [];
  const eigene = projekte.filter((p) => p.kundeId === kundeId && !p._geloescht);
  const titelVon = Object.fromEntries(eigene.map((p) => [p.id, p.titel || 'Projekt']));
  for (const e of akte) {
    if (e.kundeId !== kundeId && !(e.projektId && titelVon[e.projektId])) continue;
    if (istKontakt(e)) {
      const k = KONTAKT_ARTEN[e.kontakt.art] || KONTAKT_ARTEN.sonstiges;
      liste.push({ id: e.id, datum: e.erstelltAm, typ: 'kontakt', icon: k.icon, titel: `${k.name}${e.kontakt.von ? ` · ${e.kontakt.von}` : ''}`, text: e.text === k.name ? '' : e.text, projektId: e.projektId, ref: e });
    } else if (e.art === 'notiz') {
      liste.push({ id: e.id, datum: e.erstelltAm, typ: 'notiz', icon: '📝', titel: 'Notiz', text: e.text, projektId: e.projektId, ref: e });
    } else {
      liste.push({ id: e.id, datum: e.erstelltAm, typ: 'datei', icon: e.art === 'foto' ? '📷' : '📎', titel: e.art === 'foto' ? 'Foto abgelegt' : `Dokument: ${e.name || 'Datei'}`, text: '', projektId: e.projektId, ref: e });
    }
  }
  for (const p of eigene) {
    const pid = p.id;
    const add = (o) => { const x = ereignis({ projektId: pid, ...o }); if (x) liste.push(x); };
    add({ id: `${pid}-neu`, datum: p.erstelltAm, typ: 'projekt', icon: '🆕', titel: `Projekt angelegt: ${titelVon[pid]}`, text: '' });
    if (p.angebot) {
      add({ id: `${pid}-an`, datum: p.angebot.versendetAm || p.angebot.datum, typ: 'beleg', icon: '📄', titel: `Angebot ${p.angebot.nummer || ''}${p.angebot.versendetAm ? ' gesendet' : ' erstellt'}`, text: '', art: 'angebot' });
      if (p.nachgefasstAm) add({ id: `${pid}-nf`, datum: p.nachgefasstAm, typ: 'kontakt', icon: '📨', titel: 'Angebot nachgefasst', text: '' });
      if (p.angebot.unterschrift) add({ id: `${pid}-ok`, datum: p.angebot.unterschrift.zeitpunkt || p.angebot.unterschrift.datum, typ: 'beleg', icon: '✍', titel: `Angebot ${p.angebot.nummer || ''} angenommen${p.angebot.unterschrift.online ? ' (online)' : ''}`, text: p.angebot.unterschrift.name || '', art: 'angebot' });
      if (p.status === 'abgelehnt') add({ id: `${pid}-ab`, datum: p.geaendertAm, typ: 'beleg', icon: '✖', titel: `Angebot ${p.angebot.nummer || ''} abgelehnt`, text: '' });
    }
    for (const a of p.abschlaege || []) {
      add({ id: `${pid}-${a.nummer}`, datum: a.datum, typ: 'beleg', icon: '🧾', titel: `Abschlagsrechnung ${a.nummer}`, text: '', art: 'abschlag', beleg: a });
      if (a.bezahltAm) add({ id: `${pid}-${a.nummer}-bez`, datum: a.bezahltAm, typ: 'beleg', icon: '💶', titel: `Abschlag ${a.nummer} bezahlt`, text: '' });
      (a.mahnungen || []).forEach((m, i) => add({ id: `${pid}-${a.nummer}-m${i}`, datum: m.datum, typ: 'beleg', icon: '⚠', titel: `${m.stufe || i + 1}. Mahnung zu ${a.nummer}`, text: '' }));
    }
    if (p.rechnung) {
      const r = p.rechnung;
      add({ id: `${pid}-re`, datum: r.datum, typ: 'beleg', icon: '🧾', titel: `Rechnung ${r.nummer}`, text: '', art: 'rechnung', beleg: r });
      if (r.bezahltAm) add({ id: `${pid}-re-bez`, datum: r.bezahltAm, typ: 'beleg', icon: '💶', titel: `Rechnung ${r.nummer} bezahlt`, text: '' });
      (r.mahnungen || []).forEach((m, i) => add({ id: `${pid}-re-m${i}`, datum: m.datum, typ: 'beleg', icon: '⚠', titel: `${m.stufe || i + 1}. Mahnung zu ${r.nummer}`, text: '' }));
    }
    for (const a of p.archiv || []) {
      if (a.storno) add({ id: `${pid}-st-${a.storno.nummer}`, datum: a.storno.datum, typ: 'beleg', icon: '↩', titel: `Storno ${a.storno.nummer} zu ${a.rechnung?.nummer || ''}`, text: '' });
    }
    if (p.abnahme) add({ id: `${pid}-abn`, datum: p.abnahme.datum, typ: 'beleg', icon: '📋', titel: 'Abnahme unterschrieben', text: '' });
    for (const t of p.termine || []) {
      add({ id: `${pid}-t-${t.id || t.datum}`, datum: `${t.datum}${t.von ? `T${t.von}` : ''}`, typ: 'termin', icon: t.datum >= heute ? '📅' : '🗓', titel: `${t.datum >= heute ? 'Termin geplant' : 'Termin'}: ${t.titel || titelVon[pid]}`, text: '', zukunft: t.datum > heute });
    }
    for (const r of p.regieberichte || []) {
      add({ id: `${pid}-rg-${r.id}`, datum: r.datum, typ: 'beleg', icon: '✍', titel: `Arbeitsbericht${r.unterschrift ? ' unterschrieben' : ''}`, text: String(r.arbeiten || '').slice(0, 140) });
    }
  }
  for (const a of anfragen) {
    if (a.kundeId !== kundeId) continue;
    liste.push({ id: `anf-${a.id}`, datum: a.erstelltAm || a.eingang || '', typ: 'anfrage', icon: '🌐', titel: 'Anfrage über die Website', text: String(a.nachricht || a.beschreibung || '').slice(0, 200), projektId: a.projektId || '' });
  }
  for (const a of aufgaben) {
    if (a._geloescht || a.kundeId !== kundeId || !a.erledigtAm) continue;
    liste.push({ id: `auf-${a.id}`, datum: a.erledigtAm, typ: 'aufgabe', icon: '✅', titel: `Erledigt: ${a.titel}`, text: a.erledigtVon ? `von ${a.erledigtVon}` : '', projektId: a.projektId || '' });
  }
  return liste.filter((x) => x.datum).sort((a, b) => String(b.datum).localeCompare(String(a.datum)) || String(a.id).localeCompare(String(b.id)));
}

/** Filter nach VERLAUF_FILTER; „kontakt“ umfasst Kontakte, Notizen, Anfragen und erledigte Aufgaben. */
export function verlaufGefiltert(verlauf, filter = 'alle') {
  if (filter === 'kontakt') return verlauf.filter((x) => ['kontakt', 'notiz', 'anfrage', 'aufgabe'].includes(x.typ));
  if (filter === 'beleg') return verlauf.filter((x) => x.typ === 'beleg');
  if (filter === 'termin') return verlauf.filter((x) => x.typ === 'termin');
  return verlauf;
}

/** Zukünftige Termine oben getrennt, dann nach Monat gruppiert: [{ monat: 'JJJJ-MM', eintraege }]. */
export function verlaufNachMonat(verlauf, heute) {
  const gruppen = [];
  for (const e of verlauf) {
    const m = tag(e.datum) > heute ? 'zukunft' : tag(e.datum).slice(0, 7);
    const g = gruppen.at(-1);
    if (g?.monat === m) g.eintraege.push(e); else gruppen.push({ monat: m, eintraege: [e] });
  }
  return gruppen;
}

/** Letzter Kontakt (für die Kopfzeile der Kundenakte). */
export function letzterKontakt(verlauf) {
  return verlauf.find((x) => x.typ === 'kontakt') || null;
}
