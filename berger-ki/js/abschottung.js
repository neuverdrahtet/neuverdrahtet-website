// Brandschutz-Abschottungen dokumentieren: je Durchführung durch eine Wand
// oder Decke mit Feuerwiderstand Ort, System, Zulassung (abZ/aBG/ETA),
// Kennzeichnungsschild und Fotos. Erfasst im Büro oder in der Mitarbeiter-App
// (Meldung 'notiz' mit daten.abschottung). Daraus die Übereinstimmungs-
// erklärung als PDF. Gespeichert am Projekt (p.abschottungen).
// Reine Logik (tests/runde22.test.mjs). Keine Rechtsberatung.

export const AB_HINWEIS = 'Hilfe zur Dokumentation. Maßgeblich sind die Zulassung bzw. Bauartgenehmigung des Systems (abZ/aBG/ETA), die Montageanleitung des Herstellers und die Vorgaben des Brandschutzkonzepts. Keine Rechtsberatung.';
export const AB_BAUTEILE = { wand: 'Wand', decke: 'Decke' };
export const AB_KLASSEN = ['EI 30', 'EI 60', 'EI 90', 'EI 120'];
export const AB_SYSTEME = ['Brandschutzmörtel', 'Brandschutzkissen', 'Weichschott (Mineralfaserplatte + Beschichtung)', 'Brandschutzmanschette', 'Brandschutzschaum', 'Kabelbox / Brandschutzbox', 'Brandschutzstein'];
export const AB_MAX = 300;
const txt = (s, n = 200) => String(s ?? '').trim().slice(0, n);
const iso = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '');
const fotosAus = (l) => (Array.isArray(l) ? l : []).filter((f) => f && (f.pfad || f.url) && /^(https?:|data:image\/)/.test(String(f.url || 'https:'))).slice(0, 3).map((f) => ({ pfad: txt(f.pfad, 300), url: txt(f.url, 600) }));

function basis(d = {}) {
  const ort = txt(d.ort, 120);
  if (!ort) throw new Error('Wo ist die Abschottung (Geschoss, Raum, Achse)?');
  const bauteil = AB_BAUTEILE[d.bauteil] ? d.bauteil : 'wand';
  const klasse = AB_KLASSEN.includes(d.klasse) ? d.klasse : 'EI 90';
  const system = txt(d.system, 120);
  if (!system) throw new Error('Welches System wurde verbaut?');
  return {
    ort, bauteil, klasse, system,
    hersteller: txt(d.hersteller, 80),
    zulassung: txt(d.zulassung, 60),
    schildNr: txt(d.schildNr, 40),
    leitungen: txt(d.leitungen, 200),
    datum: iso(d.datum),
    notiz: txt(d.notiz, 300),
    fotos: fotosAus(d.fotos),
  };
}

/** Eingabe im Büro. */
export function abschottungAusEingabe(d = {}, { id, alt = null, heute, von = '' } = {}) {
  const b = basis(d);
  return { ...(alt || {}), ...b, id: alt?.id || id, datum: b.datum || alt?.datum || heute, fotos: b.fotos.length ? b.fotos : (alt?.fotos || []), von: alt?.von || txt(von, 80) };
}

/** Meldungsdaten aus der Mitarbeiter-App prüfen. */
export function abschottungMeldung(d = {}) {
  return basis(d);
}

export const abschottungText = (x) => `🧯 Brandschutz-Abschottung: ${x.ort} (${AB_BAUTEILE[x.bauteil]} ${x.klasse}) – ${x.system}${x.schildNr ? `, Schild ${x.schildNr}` : ''}`;

/** Meldung ins Projekt übernehmen (doppelte zählen einmal). */
export function abschottungUebernehmen(p, m) {
  if ((p.abschottungen || []).some((x) => x.id === m.id)) return p;
  const x = m.daten.abschottung;
  return { ...p, abschottungen: [...(p.abschottungen || []), { ...x, id: m.id, datum: x.datum || String(m.am || '').slice(0, 10), von: txt(m.name, 80), mitarbeiterId: m.mitarbeiterId || '' }].slice(-AB_MAX) };
}

export function abschottungSpeichern(p, x) {
  const liste = p.abschottungen || [];
  return { ...p, abschottungen: liste.some((y) => y.id === x.id) ? liste.map((y) => (y.id === x.id ? x : y)) : [...liste, x].slice(-AB_MAX) };
}
export const abschottungLoeschen = (p, id) => ({ ...p, abschottungen: (p.abschottungen || []).filter((x) => x.id !== id) });

/** Was fehlt für eine prüffähige Dokumentation? */
export function abschottungLuecken(x) {
  const l = [];
  if (!x.zulassung) l.push('Zulassung');
  if (!x.schildNr) l.push('Kennzeichnungsschild');
  if (!(x.fotos || []).length) l.push('Foto');
  return l;
}

/** Laufende Nummern und Stand. */
export function abschottungStand(p) {
  const liste = (p.abschottungen || []).slice().sort((a, b) => String(a.datum).localeCompare(String(b.datum)) || String(a.ort).localeCompare(String(b.ort), 'de'));
  const zeilen = liste.map((x, i) => ({ x, nr: i + 1, luecken: abschottungLuecken(x) }));
  return { zeilen, unvollstaendig: zeilen.filter((z) => z.luecken.length).length };
}

/** Inhalt der Übereinstimmungserklärung (berichtPdf). */
export function abschottungPdf(p, { betrieb = {}, kunde = {}, ort = '', heute } = {}) {
  const { zeilen } = abschottungStand(p);
  const name = kunde.firma || [kunde.vorname, kunde.nachname].filter(Boolean).join(' ');
  const dat = (d) => (d ? d.split('-').reverse().join('.') : '');
  return {
    abschnitte: [
      { titel: 'Bauvorhaben', kopf: ['Angabe', 'Wert'], zeilen: [['Bauherr / Auftraggeber', name || '–'], ['Bauvorhaben', p.titel || '–'], ['Ort', ort || p.ort || '–'], ['Ausführender Betrieb', betrieb.firmenname || '–'], ['Anzahl Abschottungen', String(zeilen.length)]] },
      { titel: 'Ausgeführte Abschottungen', kopf: ['Nr.', 'Ort', 'Bauteil', 'Klasse', 'System / Hersteller', 'Zulassung', 'Schild', 'Datum'], zeilen: zeilen.map(({ x, nr }) => [String(nr), x.ort, AB_BAUTEILE[x.bauteil], x.klasse, [x.system, x.hersteller].filter(Boolean).join(' / '), x.zulassung || '–', x.schildNr || '–', dat(x.datum)]) },
    ],
    texte: [
      `Hiermit bestätigt ${betrieb.firmenname || 'der ausführende Betrieb'}, dass die oben aufgeführten Abschottungen entsprechend den Bestimmungen der jeweiligen Zulassung bzw. Bauartgenehmigung und der Montageanleitung des Herstellers hergestellt und eingebaut wurden. Die Abschottungen sind mit dem Kennzeichnungsschild versehen.`,
      `Ort, Datum: ${betrieb.ort || ''}${betrieb.ort ? ', ' : ''}${dat(heute)}            Unterschrift: ______________________________`,
    ],
  };
}
