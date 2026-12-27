// Rückrufliste & Telefonnotizen: Anruf schnell erfassen, Rückruf als Aufgabe
// (Sammlung aufgaben, Feld rueckruf), Versuche zählen, erledigt mit Notiz.
// Reine Logik ohne DOM/Datenbank (tests/runde13.test.mjs).

export const RUECKRUF_PRAEFIX = '📞 Rückruf:';
const text = (v, n = 200) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const istZeit = (s) => /^\d{2}:\d{2}$/.test(s || '');

/** Telefonnummer säubern: nur Ziffern, +, Leerzeichen, / - ( ). */
export function telefonSauber(t) {
  const s = String(t ?? '').replace(/[^\d+\s/()-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30);
  return (s.match(/\d/g) || []).length >= 3 ? s : '';
}
/** tel:-Link (deutsche Nummern mit führender 0 → +49). */
export function telLink(t) {
  let z = String(t ?? '').replace(/[^\d+]/g, '');
  if (!z) return '';
  if (z.startsWith('00')) z = `+${z.slice(2)}`;
  else if (z.startsWith('0')) z = `+49${z.slice(1)}`;
  return `tel:${z}`;
}
const letzteZiffern = (t) => String(t ?? '').replace(/\D/g, '').slice(-8);

/** Kunde mit derselben Nummer (Festnetz oder Mobil, letzte 8 Ziffern). */
export function kundeZuTelefon(kunden = [], telefon) {
  const z = letzteZiffern(telefon);
  if (z.length < 6) return null;
  return kunden.find((k) => !k._geloescht && [k.telefon, k.mobil].some((x) => letzteZiffern(x) === z)) || null;
}

/** Telefonnotiz → Aufgabe mit Rückruf-Daten. */
export function rueckrufAusEingabe(d = {}, { id, heute, jetzt = new Date().toISOString(), von = '', kunde = null } = {}) {
  const telefon = telefonSauber(d.telefon);
  const name = text(d.name, 80) || (kunde ? text(d.kundeName, 80) : '');
  const anliegen = text(d.anliegen, 500);
  if (!name && !telefon) throw new Error('Bitte Name oder Telefonnummer angeben.');
  if (d.telefon && !telefon) throw new Error('Die Telefonnummer sieht nicht richtig aus.');
  if (anliegen.length < 3) throw new Error('Worum geht es? Bitte kurz notieren.');
  const faellig = istDatum(d.faellig) ? d.faellig : heute;
  const dringend = !!d.dringend;
  return {
    id: String(id),
    titel: `${RUECKRUF_PRAEFIX} ${name || telefon}`.slice(0, 140),
    notiz: anliegen,
    faellig,
    uhrzeit: istZeit(d.uhrzeit) ? d.uhrzeit : '',
    wichtig: dringend,
    wiederholung: '',
    zustaendigUid: text(d.zustaendigUid, 128),
    zustaendigName: d.zustaendigUid ? text(d.zustaendigName, 80) : '',
    kundeId: kunde?.id ? String(kunde.id) : text(d.kundeId, 128),
    projektId: text(d.projektId, 128),
    erledigtAm: '',
    erledigtVon: '',
    erstelltAm: jetzt,
    erstelltVon: text(von, 80),
    rueckruf: { name, telefon, anliegen, dringend, versuche: [], ergebnis: '', angenommenAm: jetzt },
  };
}

export const istRueckruf = (a) => !!a?.rueckruf && !a._geloescht;

/** Offene Rückrufe: dringend zuerst, dann nach Fälligkeit/Uhrzeit/Eingang. */
export function offeneRueckrufe(aufgaben = [], heute) {
  return aufgaben.filter((a) => istRueckruf(a) && !a.erledigtAm)
    .map((a) => ({ a, ueberfaellig: !!a.faellig && a.faellig < heute, heute: a.faellig === heute, versuche: (a.rueckruf.versuche || []).length }))
    .sort((x, y) => (y.a.rueckruf.dringend - x.a.rueckruf.dringend) || String(x.a.faellig || '9').localeCompare(String(y.a.faellig || '9'))
      || String(x.a.uhrzeit || '99').localeCompare(String(y.a.uhrzeit || '99')) || String(x.a.erstelltAm).localeCompare(String(y.a.erstelltAm)));
}

/** Rückrufe, die heute (oder früher) dran sind – für die Startseite. */
export const rueckrufeFaellig = (aufgaben, heute) => offeneRueckrufe(aufgaben, heute).filter((x) => !x.a.faellig || x.a.faellig <= heute);

/** Nicht erreicht: Versuch vermerken; ab dem 3. Versuch auf morgen schieben. */
export function rueckrufVersuch(a, { jetzt = new Date().toISOString(), wer = '', notiz = '', morgen = '' } = {}) {
  if (!istRueckruf(a)) throw new Error('Kein Rückruf.');
  if (a.erledigtAm) throw new Error('Der Rückruf ist schon erledigt.');
  const versuche = [...(a.rueckruf.versuche || []), { am: jetzt, wer: text(wer, 80), notiz: text(notiz, 200) }].slice(-10);
  const schieben = versuche.length >= 3 && istDatum(morgen) && (!a.faellig || a.faellig < morgen);
  return { ...a, faellig: schieben ? morgen : a.faellig, rueckruf: { ...a.rueckruf, versuche } };
}

/** Erledigt (Kunde erreicht) mit kurzem Ergebnis. */
export function rueckrufErledigt(a, { heute, wer = '', ergebnis = '' } = {}) {
  if (!istRueckruf(a)) throw new Error('Kein Rückruf.');
  const e = text(ergebnis, 500);
  if (e.length < 2) throw new Error('Bitte kurz notieren, was besprochen wurde.');
  return { ...a, erledigtAm: heute, erledigtVon: text(wer, 80), rueckruf: { ...a.rueckruf, ergebnis: e } };
}

/** Kontakt-Eintrag für den Verlauf in der Kundenakte (Argumente für kontaktEintrag). */
export function rueckrufKontakt(a) {
  if (!a?.kundeId) return null;
  const r = a.rueckruf || {};
  return { kundeId: a.kundeId, projektId: a.projektId || '', art: 'anruf-raus', text: `Rückruf: ${r.anliegen}${r.ergebnis ? ` – ${r.ergebnis}` : ''}${(r.versuche || []).length ? ` (${r.versuche.length}× nicht erreicht)` : ''}`.slice(0, 2000) };
}

/** Vorbelegung fürs Kundenformular (Name in Vor-/Nachname zerlegt). */
export function rueckrufKunde(a) {
  const teile = String(a?.rueckruf?.name || '').split(/\s+/).filter(Boolean);
  return { vorname: teile.length > 1 ? teile[0] : '', nachname: teile.length > 1 ? teile.slice(1).join(' ') : (teile[0] || ''), telefon: a?.rueckruf?.telefon || '' };
}

/** Statistik der letzten 30 Tage: Anzahl, erledigt, Ø Stunden bis zum Rückruf. */
export function rueckrufStatistik(aufgaben = [], { heute }) {
  const ab = new Date(`${heute}T12:00:00Z`); ab.setUTCDate(ab.getUTCDate() - 30);
  const liste = aufgaben.filter((a) => istRueckruf(a) && String(a.erstelltAm).slice(0, 10) >= ab.toISOString().slice(0, 10));
  const erledigt = liste.filter((a) => a.erledigtAm);
  return { anzahl: liste.length, erledigt: erledigt.length, offen: liste.length - erledigt.length };
}
