// Werkzeug: Reparieren oder ersetzen? Reparatur-, Prüf- und Ersatzteilkosten
// sowie Ausfalltage je Gerät, verglichen mit dem Neupreis. Ersatz-Empfehlung
// für einen Kostenvoranschlag und Liste der teuersten Geräte im Jahr.
// Gespeichert am Werkzeug (inventar, w.werkzeugkosten, w.neupreis). Reine Logik
// (tests/runde20.test.mjs).

export const WK_ARTEN = { reparatur: 'Reparatur', pruefung: 'Prüfung / Kalibrierung', ersatzteil: 'Ersatzteil / Akku', miete: 'Ersatzgerät gemietet' };
export const WK_MAX = 100;
export const WK_STANDARD = { nutzungsJahre: 5, grenzeEinzeln: 50, grenzeSumme: 60, grenzeAlt: 30 };
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const zahl = (v) => Number(String(v ?? '').replace(/\./g, (m, i, s) => (s.includes(',') ? '' : m)).replace(',', '.'));
const iso = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '');

export function werkzeugKostenEintrag(d = {}, { id } = {}) {
  const datum = iso(d.datum);
  if (!datum) throw new Error('Bitte ein Datum angeben.');
  const betrag = d.betrag === '' || d.betrag == null ? 0 : zahl(d.betrag);
  if (!(betrag >= 0 && betrag <= 1e6)) throw new Error('Bitte den Betrag netto angeben.');
  const ausfallTage = d.ausfallTage === '' || d.ausfallTage == null ? 0 : Math.round(zahl(d.ausfallTage));
  if (!(ausfallTage >= 0 && ausfallTage <= 365)) throw new Error('Ausfalltage zwischen 0 und 365.');
  if (!betrag && !ausfallTage) throw new Error('Betrag oder Ausfalltage angeben.');
  return { id, datum, art: WK_ARTEN[d.art] ? d.art : 'reparatur', betrag: cent(betrag), ausfallTage, notiz: String(d.notiz || '').trim().slice(0, 200) };
}

export function werkzeugKostenBuchen(w, e) {
  const l = [...(w.werkzeugkosten || []).filter((x) => x.id !== e.id), e].sort((a, b) => a.datum.localeCompare(b.datum)).slice(-WK_MAX);
  return { ...w, werkzeugkosten: l };
}

const monateZwischen = (von, bis) => {
  const [jv, mv] = von.split('-').map(Number);
  const [jb, mb] = bis.split('-').map(Number);
  return (jb - jv) * 12 + (mb - mv);
};
const minusMonate = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() - n); return x.toISOString().slice(0, 10); };

/** Kennzahlen eines Geräts. ausfallTagessatz: was ein Ausfalltag kostet (Miete/Stillstand). */
export function werkzeugBilanz(w, { heute, ausfallTagessatz = 0 } = {}) {
  const l = w.werkzeugkosten || [];
  const seit24 = minusMonate(heute, 24);
  const kosten = cent(l.reduce((n, x) => n + x.betrag, 0));
  const kosten24 = cent(l.filter((x) => x.datum >= seit24).reduce((n, x) => n + x.betrag, 0));
  const ausfallTage = l.reduce((n, x) => n + (x.ausfallTage || 0), 0);
  const ausfallTage24 = l.filter((x) => x.datum >= seit24).reduce((n, x) => n + (x.ausfallTage || 0), 0);
  const neupreis = Number(w.neupreis) > 0 ? Number(w.neupreis) : Number(w.kaufpreis) > 0 ? Number(w.kaufpreis) : 0;
  const alterMonate = w.kaufdatum ? Math.max(0, monateZwischen(w.kaufdatum, heute)) : null;
  const ausfall24 = cent(ausfallTage24 * ausfallTagessatz);
  return {
    kosten, kosten24, ausfallTage, ausfallTage24, ausfall24, neupreis, alterMonate, reparaturen: l.filter((x) => x.art === 'reparatur').length,
    quote24: neupreis ? Math.round(((kosten24 + ausfall24) / neupreis) * 100) : null,
  };
}

/**
 * Empfehlung für einen anstehenden Kostenvoranschlag (angebot, netto, optional).
 * → { empfehlung: 'reparieren'|'ersetzen'|'pruefen', gruende: [], quoteAngebot, restwert }
 */
export function reparierenOderErsetzen(w, { heute, angebot = 0, ausfallTage = 0, ausfallTagessatz = 0, einst = {} } = {}) {
  const e = { ...WK_STANDARD, ...einst };
  const b = werkzeugBilanz(w, { heute, ausfallTagessatz });
  const gruende = [];
  if (!b.neupreis) return { empfehlung: 'pruefen', gruende: ['Kein Neupreis hinterlegt – bitte Neupreis (Wiederbeschaffung) eintragen.'], bilanz: b, quoteAngebot: null, restwert: null };
  const jetztKosten = cent((Number(angebot) || 0) + ausfallTage * ausfallTagessatz);
  const quoteAngebot = Math.round((jetztKosten / b.neupreis) * 100);
  const nutzung = e.nutzungsJahre * 12;
  const restwert = b.alterMonate === null ? null : cent(Math.max(0, b.neupreis * (1 - b.alterMonate / nutzung)));
  const alt = b.alterMonate !== null && b.alterMonate >= nutzung;
  let ersetzen = false;
  if (quoteAngebot >= e.grenzeEinzeln) { ersetzen = true; gruende.push(`Reparatur kostet ${quoteAngebot} % vom Neupreis (Grenze ${e.grenzeEinzeln} %).`); }
  const summe = Math.round(((b.kosten24 + b.ausfall24 + jetztKosten) / b.neupreis) * 100);
  if (summe >= e.grenzeSumme) { ersetzen = true; gruende.push(`In 24 Monaten zusammen ${summe} % vom Neupreis (Grenze ${e.grenzeSumme} %).`); }
  if (alt && quoteAngebot >= e.grenzeAlt) { ersetzen = true; gruende.push(`Gerät ist ${Math.floor(b.alterMonate / 12)} Jahre alt (Nutzungsdauer ${e.nutzungsJahre} J.) und die Reparatur kostet ${quoteAngebot} %.`); }
  if (restwert !== null && jetztKosten > restwert && jetztKosten > 0) { ersetzen = true; gruende.push(`Reparatur (${jetztKosten.toFixed(2).replace('.', ',')} €) ist teurer als der Restwert (ca. ${restwert.toFixed(2).replace('.', ',')} €).`); }
  if (b.reparaturen >= 3 && !ersetzen) gruende.push(`Schon ${b.reparaturen} Reparaturen – im Blick behalten.`);
  if (!ersetzen) gruende.unshift(`Reparatur kostet ${quoteAngebot} % vom Neupreis – Reparieren lohnt sich.`);
  return { empfehlung: ersetzen ? 'ersetzen' : 'reparieren', gruende, bilanz: b, quoteAngebot, restwert, jetztKosten };
}

/** Teuerste Geräte eines Jahres (Kosten + Ausfall). */
export function werkzeugRangliste(werkzeuge = [], { jahr, ausfallTagessatz = 0, heute } = {}) {
  return werkzeuge
    .filter((w) => w && !w._geloescht && w.art === 'werkzeug')
    .map((w) => {
      const l = (w.werkzeugkosten || []).filter((x) => x.datum.startsWith(`${jahr}-`));
      const kosten = cent(l.reduce((n, x) => n + x.betrag, 0));
      const tage = l.reduce((n, x) => n + (x.ausfallTage || 0), 0);
      const gesamt = cent(kosten + tage * ausfallTagessatz);
      const b = werkzeugBilanz(w, { heute, ausfallTagessatz });
      return { w, kosten, tage, gesamt, eintraege: l.length, quote: b.neupreis ? Math.round((gesamt / b.neupreis) * 100) : null, neupreis: b.neupreis };
    })
    .filter((x) => x.eintraege)
    .sort((a, b) => b.gesamt - a.gesamt);
}
