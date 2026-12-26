// Hausakte: alles zu einer Adresse – Aufträge, Anlagen, Prüfprotokolle,
// Fotos, Pläne und Dokumente –, auch wenn Eigentümer oder Mieter wechseln.
// Grundlage ist die Baustellenadresse des Auftrags, sonst die Adresse des
// Kunden (Straße mit Hausnummer + PLZ). Reine Logik, ohne DOM.

const UMLAUT = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };

/** Straße vereinheitlichen: „Ringstraße 5a“, „Ringstr. 5 A“ und „ringstrasse 5a“ ergeben dasselbe. */
export function strasseNorm(strasse) {
  return String(strasse || '').toLowerCase().normalize('NFC')
    .replace(/[äöüß]/g, (c) => UMLAUT[c])
    .replace(/\b(str|strasse)\b\.?/g, 'str').replace(/strasse\b|str\./g, 'str')
    .replace(/(\d+)\s*-\s*(\d+)/g, '$1-$2')
    .replace(/[^a-z0-9-]+/g, '');
}

/** Schlüssel einer Adresse (für die URL), leer wenn Straße oder PLZ fehlt. */
export function adresseSchluessel({ strasse, plz } = {}) {
  const s = strasseNorm(strasse);
  const p = String(plz || '').replace(/\D/g, '').slice(0, 5);
  return s && p.length === 5 && /\d/.test(s) ? `${p}-${s}` : '';
}

const istFoto = (e) => e.art === 'foto' || /^image\//.test(e.mime || '');
const adresseText = (k) => [k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
const neu = (a, b) => String(b || '').localeCompare(String(a || ''));

/** Freitext „Ringstraße 5, 44787 Bochum“ → { strasse, plz, ort } oder null (ohne Hausnummer oder PLZ). */
export function adresseAusText(text) {
  const m = String(text || '').trim().match(/^(.+?\d+\s*[a-zA-Z]?(?:\s*[-/]\s*\d+\s*[a-zA-Z]?)?)\s*,?\s+(\d{5})(?:\s+(.+))?$/);
  if (!m) return null;
  const a = { strasse: m[1].trim().replace(/,$/, ''), plz: m[2], ort: (m[3] || '').trim() };
  return adresseSchluessel(a) ? a : null;
}

/** Adresse eines Auftrags: eigene Baustellenadresse (Feld „Adresse der Baustelle“), sonst die des Kunden. */
export function projektAdresse(p, kunde) {
  return adresseAusText(p?.ort) || (kunde && adresseSchluessel(kunde) ? kunde : null);
}
export const projektSchluessel = (p, kunde) => adresseSchluessel(projektAdresse(p, kunde) || {});

/** Alle Häuser: [{ schluessel, adresse, kunden (Bewohner), projekte, anlagen }] – mehrfach genutzte zuerst. */
export function hausakten(kunden = [], projekte = []) {
  const map = new Map();
  const eintrag = (s, adr) => {
    if (!map.has(s)) map.set(s, { schluessel: s, adresse: adresseText(adr), kunden: [], auftraggeber: [], projekte: 0, anlagen: 0 });
    return map.get(s);
  };
  const lebende = kunden.filter((k) => !k._geloescht);
  for (const k of lebende) {
    const s = adresseSchluessel(k);
    if (!s) continue;
    const e = eintrag(s, k);
    e.kunden.push(k);
    e.anlagen += (k.anlagen || []).length;
  }
  const kunde = new Map(lebende.map((k) => [k.id, k]));
  for (const p of projekte) {
    if (p._geloescht) continue;
    const k = kunde.get(p.kundeId);
    const adr = projektAdresse(p, k);
    if (!adr) continue;
    const e = eintrag(adresseSchluessel(adr), adr);
    e.projekte += 1;
    if (k && !e.kunden.includes(k) && !e.auftraggeber.includes(k)) e.auftraggeber.push(k);
  }
  return [...map.values()].sort((a, b) => b.kunden.length - a.kunden.length || (b.projekte + b.anlagen) - (a.projekte + a.anlagen) || a.adresse.localeCompare(b.adresse));
}

/**
 * Inhalt einer Hausakte.
 * Rückgabe { schluessel, adresse, kunden (Bewohner), auftraggeber (z. B. Hausverwaltung), projekte,
 *   anlagen[{anlage,kunde}], protokolle[{id,art,titel,datum,abgeschlossen,projekt,naechste}],
 *   fotos[{url,projekt}], plaene[{plan,projekt}], dokumente[], akte[], ablageKunde }
 * oder null, wenn zu dieser Adresse weder Kunde noch Auftrag gehört.
 */
export function hausakte(schluessel, { kunden = [], projekte = [], akte = [] } = {}) {
  const lebende = kunden.filter((k) => !k._geloescht);
  const kundeNach = new Map(lebende.map((k) => [k.id, k]));
  const proj = projekte.filter((p) => !p._geloescht && projektSchluessel(p, kundeNach.get(p.kundeId)) === schluessel)
    .sort((a, b) => neu(a.erstelltAm, b.erstelltAm));
  const hier = lebende.filter((k) => adresseSchluessel(k) === schluessel)
    // aktuelle Bewohner zuerst: wer zuletzt einen Auftrag an diesem Haus hatte
    .map((k) => ({ k, zuletzt: proj.filter((p) => p.kundeId === k.id).map((p) => p.erstelltAm || '')[0] || k.erstelltAm || '' }))
    .sort((a, b) => neu(a.zuletzt, b.zuletzt)).map((x) => x.k);
  if (!hier.length && !proj.length) return null;
  const kIds = new Set(hier.map((k) => k.id));
  const auftraggeber = [...new Set(proj.map((p) => p.kundeId))].filter((id) => id && !kIds.has(id)).map((id) => kundeNach.get(id)).filter(Boolean);
  const pIds = new Set(proj.map((p) => p.id));
  const protokolle = [
    ...proj.flatMap((p) => (p.pruefungen || []).map((x) => ({ id: x.id, art: 'pruefung', titel: `Prüfprotokoll ${x.art === 'wiederholung' ? 'Wiederholungsprüfung' : 'Erstprüfung'}${x.anlage ? ` – ${x.anlage}` : ''}`, datum: x.datum || '', abgeschlossen: !!x.abgeschlossen, naechste: x.naechste || '', projekt: p }))),
    ...proj.flatMap((p) => (p.protokolle || []).map((x) => ({ id: x.id, art: 'protokoll', titel: x.titel || 'Protokoll', datum: x.datum || '', abgeschlossen: !!x.abgeschlossen, naechste: '', projekt: p }))),
  ].sort((a, b) => neu(a.datum, b.datum));
  // Ablage: Einträge der Aufträge hier und direkt bei den Bewohnern (nicht die ganze Akte einer Hausverwaltung)
  const dokumente = akte.filter((e) => !e._geloescht && !e.mitarbeiterId && (e.projektId ? pIds.has(e.projektId) : kIds.has(e.kundeId)))
    .sort((a, b) => neu(a.erstelltAm, b.erstelltAm));
  const adr = hier[0] || projektAdresse(proj[0], kundeNach.get(proj[0].kundeId));
  return {
    schluessel,
    adresse: adresseText(adr),
    kunden: hier,
    auftraggeber,
    projekte: proj,
    anlagen: hier.flatMap((k) => (k.anlagen || []).map((anlage) => ({ anlage, kunde: k }))),
    protokolle,
    fotos: [
      ...proj.flatMap((p) => (p.bilder || []).map((url) => ({ url, projekt: p }))),
      ...dokumente.filter((e) => istFoto(e) && e.url).map((e) => ({ url: e.url, projekt: proj.find((p) => p.id === e.projektId) || null, akte: e })),
    ],
    plaene: proj.flatMap((p) => (p.plaene || []).map((plan) => ({ plan, projekt: p }))),
    dokumente: dokumente.filter((e) => !istFoto(e) && e.art !== 'notiz'),
    akte: dokumente,
    // neue Fotos/Dokumente: beim aktuellen Bewohner, sonst beim jüngsten Auftrag
    ablage: hier[0] ? { kundeId: hier[0].id } : { projektId: proj[0].id, kundeId: proj[0].kundeId || '' },
    kundeVon: (id) => kundeNach.get(id) || null,
  };
}

// ---------------------------------------------------------------------------
// Hauspass (PDF) und fällige Prüfungen je Haus
// ---------------------------------------------------------------------------
const plusTage = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ANGEBOT_PAUSE = 60; // so lange nach einem Anschreiben nicht noch einmal vorschlagen

/** Daten für den Hauspass: Anlagen, Prüfungen, nächste Termine, Aufträge. */
export function hauspassDaten(h, { heute, typName = (t) => t, titel = (p) => p.titel || 'Auftrag' } = {}) {
  const anlagen = h.anlagen.filter(({ anlage: a }) => a.aktiv !== false).map(({ anlage: a }) => ({
    typ: typName(a.typ), bezeichnung: a.bezeichnung || '', standort: a.standort || '',
    geraet: [a.hersteller, a.modell].filter(Boolean).join(' '), seriennummer: a.seriennummer || '',
    inbetrieb: a.inbetrieb || '', naechste: a.naechste || '',
  }));
  const pruefungen = h.protokolle.filter((x) => x.art === 'pruefung' && x.abgeschlossen)
    .map((x) => ({ titel: x.titel, datum: x.datum, naechste: x.naechste, auftrag: titel(x.projekt) }));
  // nächste Termine: je Anlage und je geprüfter Anlage die jüngste Prüfung
  const neueste = new Map();
  for (const x of [...pruefungen].reverse()) neueste.set(x.titel, x); // protokolle sind neueste zuerst
  const termine = [
    ...anlagen.filter((a) => a.naechste).map((a) => ({ was: [a.typ, a.bezeichnung].filter(Boolean).join(' – '), datum: a.naechste })),
    ...[...neueste.values()].filter((x) => x.naechste).map((x) => ({ was: x.titel.replace(/^Prüfprotokoll /, ''), datum: x.naechste })),
  ].map((t) => ({ ...t, ueberfaellig: !!heute && t.datum < heute })).sort((a, b) => a.datum.localeCompare(b.datum));
  const arbeiten = [...h.projekte].reverse().map((p) => ({
    datum: String(p.rechnung?.datum || p.angebot?.datum || p.erstelltAm || '').slice(0, 10),
    titel: titel(p), status: p.status || '',
  }));
  return { adresse: h.adresse, anlagen, pruefungen, termine, arbeiten };
}

/**
 * Was in einem Haus bald zur Prüfung ansteht (bis `tage` voraus oder
 * überfällig), mit Empfänger fürs Anschreiben: bei Anlagen deren Kunde, bei
 * Prüfprotokollen der Auftraggeber des Auftrags (z. B. die Hausverwaltung).
 * Kürzlich angeschriebene Punkte (angebotenAm) bleiben eine Zeit lang weg.
 */
export function faelligImHaus(h, { heute, tage = 60, typName = (t) => t } = {}) {
  const bis = plusTage(heute, tage);
  const ruhe = (am) => am && plusTage(String(am).slice(0, 10), ANGEBOT_PAUSE) > heute;
  const punkte = [];
  for (const { anlage: a, kunde } of h.anlagen) {
    if (a.aktiv === false || !a.naechste || a.naechste > bis || ruhe(a.angebotenAm)) continue;
    punkte.push({ art: 'anlage', titel: [typName(a.typ), a.bezeichnung].filter(Boolean).join(' – '), naechste: a.naechste, kunde, ref: { kundeId: kunde.id, anlageId: a.id } });
  }
  // Herstellergarantie endet bald: Wartung/Prüfung vor Garantieende anbieten
  for (const { anlage: a, kunde } of h.anlagen) {
    if (a.aktiv === false || !a.garantieBis || a.garantieBis < heute || a.garantieBis > bis || ruhe(a.garantieAngebotenAm)) continue;
    punkte.push({ art: 'garantie', titel: `${[typName(a.typ), a.bezeichnung].filter(Boolean).join(' – ')}: Herstellergarantie endet`, naechste: a.garantieBis, kunde, ref: { kundeId: kunde.id, anlageId: a.id, garantie: true } });
  }
  const gesehen = new Set();
  for (const x of h.protokolle.filter((y) => y.art === 'pruefung' && y.abgeschlossen)) {
    if (gesehen.has(x.titel)) continue; // nur die jüngste Prüfung je Anlage
    gesehen.add(x.titel);
    const pr = (x.projekt.pruefungen || []).find((y) => y.id === x.id);
    if (!x.naechste || x.naechste > bis || ruhe(pr?.angebotenAm)) continue;
    const kunde = h.kundeVon(x.projekt.kundeId) || h.kunden[0] || null;
    if (!kunde) continue;
    punkte.push({ art: 'pruefung', titel: x.titel.replace(/^Prüfprotokoll /, ''), naechste: x.naechste, kunde, ref: { projektId: x.projekt.id, pruefungId: x.id } });
  }
  return punkte.map((p) => ({ ...p, ueberfaellig: p.naechste < heute })).sort((a, b) => a.naechste.localeCompare(b.naechste));
}

/** Anschreiben je Empfänger: Punkte nach Kunde gruppiert. */
export function nachEmpfaenger(punkte = []) {
  const m = new Map();
  for (const p of punkte) {
    if (!m.has(p.kunde.id)) m.set(p.kunde.id, { kunde: p.kunde, punkte: [] });
    m.get(p.kunde.id).punkte.push(p);
  }
  return [...m.values()];
}

const datumDe = (iso) => (iso ? iso.split('-').reverse().join('.') : '');

/** Mailentwurf: Prüfung/Wartung anbieten (wird vor dem Senden angezeigt). */
export function pruefAngebotMail({ kunde = {}, punkte = [], adresse = '', betrieb = {} }) {
  const name = ['Herr', 'Frau'].includes(kunde.anrede) ? `${kunde.anrede} ${kunde.nachname || ''}`.trim() : [kunde.vorname, kunde.nachname].filter(Boolean).join(' ');
  const anrede = kunde.nachname && name ? `Guten Tag ${name}` : 'Guten Tag';
  const zeilen = punkte.map((p) => (p.art === 'garantie' ? `- ${p.titel} am ${datumDe(p.naechste)} – gern prüfen wir die Anlage vorher, damit Sie eventuelle Mängel noch innerhalb der Garantie melden können` : `- ${p.titel}: ${p.ueberfaellig ? 'war fällig am' : 'fällig am'} ${datumDe(p.naechste)}`)).join('\n');
  return {
    betreff: `Anstehende Prüfung${punkte.length > 1 ? 'en' : ''} – ${adresse}`,
    text: `${anrede},\n\nfür das Objekt ${adresse} stehen laut unseren Unterlagen folgende Termine an:\n\n${zeilen}\n\nGern übernehmen wir das für Sie. Antworten Sie einfach auf diese E-Mail mit zwei, drei passenden Terminen${betrieb.telefon ? ` oder rufen Sie uns an: ${betrieb.telefon}` : ''} – auf Wunsch schicken wir vorab ein Angebot.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname || ''}`.trim(),
  };
}

// ---------------------------------------------------------------------------
// Sanierungsbedarf je Haus: Hinweise aus Altbau-Begehungen, Prüfprotokollen
// und Anlagen (z. B. „kein FI“, „Zählerschrank über 35 Jahre“). Nur aus den
// eigenen Unterlagen – keine Prüfung vor Ort, keine Rechtsberatung.
// ---------------------------------------------------------------------------
export const SANIERUNG_PAUSE = 180; // Tage Ruhe nach einem Anschreiben
const RANG = { sofort: 0, bald: 1, empfohlen: 2 };
const istAuftragHaus = (p) => !!(p.angebot && (p.angebot.unterschrift || ['angenommen', 'berechnet', 'bezahlt'].includes(p.status) || p.rechnung));
const posVon = (p) => [...(p.angebot?.positionen || p.ergebnis?.positionen || []), ...(p.nachtraege || []).filter((n) => n.angenommen).flatMap((n) => n.positionen || [])];
// Woran man erkennt, dass ein späterer Auftrag den Befund erledigt hat
const ERLEDIGT_MUSTER = {
  zweileiter: /neu verlegen|neu verdrahten/i, stoff: /neu verdrahten|neu verlegen/i, alu: /aluminium/i,
  kein_fi: /fehlerstrom|\bfi\b|\brcd\b/i, bad_fi: /fehlerstrom|\bfi\b|\brcd\b/i, schmelz: /leitungsschutzschalter/i,
  zaehler: /zählerschrank|zählerplatz/i, verteiler: /verteiler/i, pa: /potentialausgleich|erdungsschiene/i,
  erder: /erder/i, ues: /überspannung/i, rwm: /rauchwarnmelder|rauchmelder/i,
};
const jahreAlt = (iso, heute) => (iso ? (new Date(`${heute}T12:00:00Z`) - new Date(`${String(iso).slice(0, 10)}T12:00:00Z`)) / (365.25 * 864e5) : 0);

/**
 * Hinweise für ein Haus. altbau(eingabe) und pruefMaengel(pr) kommen aus
 * altbau.js / pruefung.js (hier übergeben, damit die Hausakte schlank bleibt).
 * Liefert [{ art, id, titel, grund, dringlichkeit, quelle, datum, kunde, ref, ueberfaellig? }].
 */
export function sanierungImHaus(h, { heute, altbau, pruefMaengel, typName = (t) => t } = {}) {
  const punkte = [];
  const ruht = (x) => x && (x.erledigt || (x.angebotenAm && plusTage(String(x.angebotenAm).slice(0, 10), SANIERUNG_PAUSE) > heute));
  const beauftragt = h.projekte.filter(istAuftragHaus);
  // Altbau-Begehungen: jeder Befund, solange kein späterer Auftrag ihn abdeckt
  if (altbau) {
    for (const p of h.projekte.filter((x) => x.altbau)) {
      const r = altbau(p.altbau);
      const ab = String(p.altbau.datum || p.erstelltAm || '').slice(0, 10);
      for (const b of r.befunde) {
        const id = `ab-${p.id}-${b.id}`;
        if (ruht(p.sanierung?.[id])) continue;
        const erledigt = beauftragt.some((q) => posVon(q).some((pos) => (q.id === p.id ? pos.abAus && String(pos.beschreibung || '').startsWith(b.text)
          : String(q.erstelltAm || '').slice(0, 10) >= ab && (pos.abAus ? String(pos.beschreibung || '').startsWith(b.text) : ERLEDIGT_MUSTER[b.id]?.test(pos.bezeichnung || '')))));
        if (erledigt) continue;
        punkte.push({ art: 'altbau', id, titel: b.text, grund: b.grund || '', dringlichkeit: b.dringlichkeit, quelle: `Altbau-Begehung vom ${datumDe(ab)}`, datum: ab, kunde: h.kundeVon(p.kundeId) || h.kunden[0] || null, ref: { projektId: p.id, id } });
      }
    }
  }
  // Prüfprotokolle: Mängel der jüngsten abgeschlossenen Prüfung je Anlage
  if (pruefMaengel) {
    const gesehen = new Set();
    for (const x of h.protokolle.filter((y) => y.art === 'pruefung' && y.abgeschlossen)) {
      if (gesehen.has(x.titel)) continue;
      gesehen.add(x.titel);
      const pr = (x.projekt.pruefungen || []).find((y) => y.id === x.id);
      if (!pr) continue;
      pruefMaengel(pr).forEach((text, i) => {
        const id = `pr-${pr.id}-${i}`;
        if (ruht(x.projekt.sanierung?.[id])) return;
        punkte.push({ art: 'pruefung', id, titel: text, grund: 'Bei der Prüfung festgestellt.', dringlichkeit: 'bald', quelle: `${x.titel.replace(/^Prüfprotokoll /, 'Prüfung ')} vom ${datumDe(x.datum)}`, datum: x.datum, kunde: h.kundeVon(x.projekt.kundeId) || h.kunden[0] || null, ref: { projektId: x.projekt.id, id } });
      });
    }
  }
  // Anlagen: Alter
  for (const { anlage: a, kunde } of h.anlagen) {
    if (a.aktiv === false) continue;
    const alter = jahreAlt(a.inbetrieb, heute);
    const regel = a.typ === 'rauchmelder' && alter >= 10 ? { titel: 'Rauchwarnmelder älter als 10 Jahre – Austausch', grund: 'Rauchwarnmelder sind auf etwa 10 Jahre ausgelegt; danach lassen Sensor und Batterie nach.', dringlichkeit: 'bald' }
      : a.typ === 'verteilung' && alter >= 35 ? { titel: `${typName(a.typ)} über 35 Jahre alt`, grund: 'Für neue Verbraucher (Wallbox, Wärmepumpe, PV) verlangt der Netzbetreiber meist einen Zählerschrank nach aktueller TAB.', dringlichkeit: 'empfohlen' }
        : null;
    if (!regel) continue;
    const id = `an-${a.id}-${a.typ}`;
    if (ruht(a.sanierung?.[id])) continue;
    punkte.push({ art: 'anlage', id, ...regel, titel: a.bezeichnung ? `${regel.titel} (${a.bezeichnung})` : regel.titel, quelle: `Anlage seit ${datumDe(String(a.inbetrieb).slice(0, 10))}`, datum: a.inbetrieb, kunde, ref: { kundeId: kunde.id, anlageId: a.id, id } });
  }
  return punkte.filter((p) => p.kunde).sort((a, b) => (RANG[a.dringlichkeit] ?? 3) - (RANG[b.dringlichkeit] ?? 3) || String(a.titel).localeCompare(String(b.titel), 'de'));
}

const DRINGLICH_TEXT = { sofort: 'Dringend (Sicherheit)', bald: 'Bald beheben', empfohlen: 'Empfehlung' };

/** Mailentwurf mit den Hinweisen (wird vor dem Senden angezeigt und ist änderbar). */
export function sanierungMail({ kunde = {}, punkte = [], adresse = '', betrieb = {} }) {
  const name = ['Herr', 'Frau'].includes(kunde.anrede) ? `${kunde.anrede} ${kunde.nachname || ''}`.trim() : [kunde.vorname, kunde.nachname].filter(Boolean).join(' ');
  const anrede = kunde.nachname && name ? `Guten Tag ${name}` : 'Guten Tag';
  const gruppen = Object.keys(DRINGLICH_TEXT).map((d) => [d, punkte.filter((p) => p.dringlichkeit === d)]).filter(([, l]) => l.length);
  const block = gruppen.map(([d, l]) => `${DRINGLICH_TEXT[d]}:\n${l.map((p) => `- ${p.titel}${p.grund ? `\n  ${p.grund}` : ''}`).join('\n')}`).join('\n\n');
  const quellen = [...new Set(punkte.map((p) => p.quelle))].join(', ');
  return {
    betreff: `Hinweise zur Elektroanlage – ${adresse}`,
    text: `${anrede},\n\nbei unseren Arbeiten am Objekt ${adresse} sind uns folgende Punkte aufgefallen (${quellen}):\n\n${block}\n\nGern besprechen wir mit Ihnen, was davon sinnvoll ist, und schicken Ihnen ein unverbindliches Angebot. Antworten Sie einfach auf diese E-Mail${betrieb.telefon ? ` oder rufen Sie uns an: ${betrieb.telefon}` : ''}.\n\nDie Hinweise stammen aus unseren Unterlagen; sie ersetzen keine Prüfung vor Ort.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname || ''}`.trim(),
  };
}
