// Gefahrstoffverzeichnis (§ 6 Abs. 12 GefStoffV) und Betriebsanweisungen
// (§ 14 GefStoffV, Gliederung nach TRGS 555). Gespeichert in betrieb.gefahrstoffe.

export const GS_HINWEIS = 'Nach der Gefahrstoffverordnung: Verzeichnis aller im Betrieb verwendeten Gefahrstoffe mit Verweis auf das Sicherheitsdatenblatt führen und aktuell halten; für jeden Gefahrstoff eine Betriebsanweisung in verständlicher Sprache erstellen und die Beschäftigten vor der ersten Verwendung und danach mindestens einmal jährlich mündlich unterweisen (Nachweis mit Unterschrift). Sicherheitsdatenblätter beim Lieferanten anfordern; ändert sich das Datenblatt, Betriebsanweisung prüfen. Gefährdungsbeurteilung und Ersatzstoffprüfung nicht vergessen. Keine Rechtsberatung.';

export const GHS = {
  GHS01: { titel: 'Explosiv', symbol: '💥' },
  GHS02: { titel: 'Entzündbar', symbol: '🔥' },
  GHS03: { titel: 'Brandfördernd', symbol: '⭕' },
  GHS04: { titel: 'Gas unter Druck', symbol: '🧯' },
  GHS05: { titel: 'Ätzend', symbol: '🧪' },
  GHS06: { titel: 'Giftig', symbol: '☠️' },
  GHS07: { titel: 'Reizend / gesundheitsschädlich', symbol: '❗' },
  GHS08: { titel: 'Gesundheitsgefahr', symbol: '⚕️' },
  GHS09: { titel: 'Umweltgefährlich', symbol: '🐟' },
};
export const GS_SIGNAL = { gefahr: 'Gefahr', achtung: 'Achtung', '': 'ohne Signalwort' };

/** Vorlagen für typische Stoffe im Elektrohandwerk (Angaben vor Gebrauch mit dem Datenblatt abgleichen). */
export const GS_VORLAGEN = [
  { id: 'pu', name: 'PU-Montageschaum (Dose)', ghs: ['GHS02', 'GHS07', 'GHS08'], signal: 'gefahr', gefahren: 'Extrem entzündbares Aerosol, Behälter steht unter Druck. Enthält Isocyanate: kann beim Einatmen Allergie- oder asthmaartige Symptome auslösen, reizt Haut und Augen.', schutz: 'Nur bei guter Lüftung verwenden, nicht in der Nähe von Zündquellen. Schutzhandschuhe (Nitril) und Schutzbrille tragen. Nicht rauchen. Dose vor Hitze über 50 °C schützen.', ersteHilfe: 'Haut: Schaum sofort mechanisch entfernen, mit Wasser und Seife waschen. Augen: mehrere Minuten mit Wasser spülen, Arzt. Einatmen: an die frische Luft.', notfall: 'Brand: Löschpulver, Schaum oder CO₂ – Dosen können bersten. Ausgetretenen Schaum aushärten lassen.', entsorgung: 'Restentleerte Dosen in den Wertstoff, nicht entleerte Dosen als Sondermüll (Händler-Rücknahme).' },
  { id: 'brandschutz', name: 'Brandschutzmasse / -kitt', ghs: ['GHS07'], signal: 'achtung', gefahren: 'Kann Haut und Augen reizen.', schutz: 'Schutzhandschuhe tragen, Staub beim Schleifen vermeiden, nach der Arbeit Hände waschen.', ersteHilfe: 'Haut mit Wasser und Seife waschen, Augen mit Wasser spülen.', notfall: 'Verschüttetes Material aufnehmen.', entsorgung: 'Ausgehärtete Reste über den Restmüll bzw. nach Datenblatt.' },
  { id: 'loet', name: 'Lötzinn mit Flussmittel', ghs: ['GHS07', 'GHS08'], signal: 'gefahr', gefahren: 'Lötrauch (Kolophonium) kann Allergien und Atemwegsbeschwerden auslösen.', schutz: 'Lötrauch absaugen bzw. gut lüften, nicht essen und trinken am Arbeitsplatz, Hände waschen.', ersteHilfe: 'Bei Atembeschwerden an die frische Luft, Arzt.', notfall: 'Brand: übliche Löschmittel.', entsorgung: 'Reste als Metallschrott bzw. nach Datenblatt.' },
  { id: 'kontaktspray', name: 'Kontakt-/Reinigungsspray', ghs: ['GHS02', 'GHS07', 'GHS09'], signal: 'gefahr', gefahren: 'Extrem entzündbar, Dämpfe können Schläfrigkeit verursachen, giftig für Wasserorganismen.', schutz: 'Nur an spannungsfreien Teilen, gut lüften, nicht auf heiße Oberflächen sprühen, Schutzbrille.', ersteHilfe: 'Augen spülen, an die frische Luft, bei Beschwerden Arzt.', notfall: 'Zündquellen entfernen, Brand mit CO₂ oder Pulver löschen.', entsorgung: 'Nicht leere Dosen als Sondermüll.' },
  { id: 'akku', name: 'Lithium-Akkus und -Batterien', ghs: ['GHS02', 'GHS09'], signal: 'achtung', gefahren: 'Beschädigte oder überhitzte Akkus können brennen oder explodieren (thermisches Durchgehen).', schutz: 'Nur Original-Ladegeräte, beschädigte Akkus nicht laden, nicht im Fahrzeug in der Sonne lagern, Pole abkleben.', ersteHilfe: 'Bei Kontakt mit Elektrolyt mit viel Wasser spülen, Arzt.', notfall: 'Brennenden Akku mit viel Wasser kühlen oder in Sand, Abstand halten, Feuerwehr.', entsorgung: 'Über die Rücknahme (GRS/Händler), Pole abgeklebt, beschädigte Akkus getrennt.' },
  { id: 'kleber', name: 'Kabelkanal-/Montagekleber', ghs: ['GHS07'], signal: 'achtung', gefahren: 'Reizt Haut und Augen, Dämpfe können Kopfschmerzen verursachen.', schutz: 'Gut lüften, Schutzhandschuhe, Behälter geschlossen halten.', ersteHilfe: 'Haut waschen, Augen spülen, an die frische Luft.', notfall: 'Zündquellen fernhalten, Reste aufnehmen.', entsorgung: 'Ausgehärtete Reste Restmüll, flüssige Reste Sondermüll.' },
];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const iso = (v) => (ISO.test(String(v || '')) ? String(v) : '');
const txt = (v, n) => String(v || '').trim().slice(0, n);
const plusJahre = (d, n) => `${Number(d.slice(0, 4)) + n}${d.slice(4)}`;

export function stoffAusEingabe(d = {}, { id } = {}) {
  const name = txt(d.name, 100);
  if (!name) throw new Error('Bitte den Handelsnamen eintragen.');
  const ghs = (Array.isArray(d.ghs) ? d.ghs : Object.keys(GHS).filter((g) => d[`g_${g}`])).filter((g) => GHS[g]);
  return {
    id: id || d.id || `gs${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    name, hersteller: txt(d.hersteller, 80),
    ghs, signal: GS_SIGNAL[d.signal] !== undefined ? d.signal : '',
    hSaetze: txt(d.hSaetze, 200),
    lagerort: txt(d.lagerort, 80), menge: txt(d.menge, 40),
    einsatz: txt(d.einsatz, 200),
    sdbDatum: iso(d.sdbDatum), sdbLink: txt(d.sdbLink, 300),
    gefahren: txt(d.gefahren, 800), schutz: txt(d.schutz, 800), ersteHilfe: txt(d.ersteHilfe, 600), notfall: txt(d.notfall, 600), entsorgung: txt(d.entsorgung, 400),
    psa: txt(d.psa, 200),
    artikel: txt(d.artikel, 200),
    unterweisungId: txt(d.unterweisungId, 60),
    ersatzGeprueft: !!d.ersatzGeprueft && d.ersatzGeprueft !== 'false',
  };
}

export function stoffSetzen(liste = [], s) { return [...(liste || []).filter((x) => x.id !== s.id), s].sort((a, b) => a.name.localeCompare(b.name, 'de')); }
export function stoffEntfernen(liste = [], id) { return (liste || []).filter((x) => x.id !== id); }

/** Fehlende Angaben je Stoff. */
export function stoffMaengel(s, heute) {
  const m = [];
  if (!s.sdbDatum && !s.sdbLink) m.push('Sicherheitsdatenblatt fehlt');
  else if (s.sdbDatum && heute && plusJahre(s.sdbDatum, 3) < heute) m.push('Datenblatt älter als 3 Jahre – beim Lieferanten aktuelles anfordern');
  if (!s.gefahren || !s.schutz || !s.ersteHilfe) m.push('Betriebsanweisung unvollständig');
  if (!s.unterweisungId) m.push('noch nicht unterwiesen');
  if (!s.lagerort) m.push('Lagerort fehlt');
  return m;
}

/** Text der Betriebsanweisung (für Unterweisung und PDF). */
export function betriebsanweisung(s, betrieb = {}) {
  const ghs = s.ghs.map((g) => `${GHS[g].titel} (${g})`).join(', ');
  const ab = [
    ['Anwendungsbereich', `${s.name}${s.hersteller ? ` (${s.hersteller})` : ''}${s.einsatz ? ` – ${s.einsatz}` : ''}. Betrieb: ${betrieb.firmenname || ''}. Lagerort: ${s.lagerort || '–'}.`],
    ['Gefahren für Mensch und Umwelt', [ghs ? `Kennzeichnung: ${ghs}${s.signal ? `, Signalwort „${GS_SIGNAL[s.signal]}“` : ''}.` : '', s.hSaetze ? `H-Sätze: ${s.hSaetze}.` : '', s.gefahren].filter(Boolean).join(' ')],
    ['Schutzmaßnahmen und Verhaltensregeln', [s.schutz, s.psa ? `Persönliche Schutzausrüstung: ${s.psa}.` : ''].filter(Boolean).join(' ')],
    ['Verhalten im Gefahrfall', `${s.notfall || 'Bereich räumen, Vorgesetzten informieren.'} Notruf 112.`],
    ['Erste Hilfe', `${s.ersteHilfe || ''} Ersthelfer verständigen, bei Beschwerden Arzt aufsuchen und Datenblatt mitnehmen.`.trim()],
    ['Sachgerechte Entsorgung', s.entsorgung || 'Nach Sicherheitsdatenblatt.'],
  ];
  return ab;
}
export function betriebsanweisungText(s, betrieb) {
  return betriebsanweisung(s, betrieb).map(([t, x]) => `${t.toUpperCase()}\n${x}`).join('\n\n');
}

/** Verzeichnis-Zeilen für das PDF. */
export function verzeichnisZeilen(liste = []) {
  return liste.map((s) => [s.name, s.hersteller || '', s.ghs.map((g) => g.replace('GHS0', 'GHS ')).join(', ') + (s.signal ? ` · ${GS_SIGNAL[s.signal]}` : ''), s.menge || '', s.lagerort || '', s.einsatz || '', s.sdbDatum ? s.sdbDatum.split('-').reverse().join('.') : (s.sdbLink ? 'Link' : '–')]);
}

/** Stoff zu einer Materialbezeichnung finden (für Hinweise an Positionen). */
export function stoffFuer(bezeichnung, liste = []) {
  const b = String(bezeichnung || '').toLowerCase();
  if (!b) return null;
  return liste.find((s) => [s.name, ...String(s.artikel || '').split(/[,;]/)].map((x) => x.trim().toLowerCase()).filter((x) => x.length >= 4).some((x) => b.includes(x))) || null;
}

export function gsAufgaben(liste = [], heute) {
  const mit = liste.map((s) => ({ s, m: stoffMaengel(s, heute) })).filter((x) => x.m.length);
  return mit.length ? [{ art: 'gefahrstoffe', text: `Gefahrstoffverzeichnis: ${mit.length} Stoff${mit.length === 1 ? '' : 'e'} mit offenen Punkten (${mit[0].s.name}: ${mit[0].m[0]})` }] : [];
}

/** Gefahrstoffe, die laut Leistungen/Material auf einer Baustelle gebraucht werden (für die Mitarbeiter-App). */
export function gefahrstoffeFuerBaustelle(p, betrieb = {}) {
  const liste = (betrieb?.gefahrstoffe || []).filter((s) => s && s.name);
  if (!liste.length) return [];
  const texte = [
    ...(p.angebot?.positionen || p.ergebnis?.positionen || []).map((x) => `${x.bezeichnung || ''} ${x.beschreibung || ''}`),
    ...(p.materialanforderungen || []).map((a) => a.artikel),
  ].filter(Boolean);
  const treffer = new Map();
  for (const t of texte) { const s = stoffFuer(t, liste); if (s && !treffer.has(s.id)) treffer.set(s.id, { s, bei: String(t).trim().slice(0, 80) }); }
  return [...treffer.values()].slice(0, 12).map(({ s, bei }) => ({
    id: s.id, name: s.name, ghs: s.ghs, signal: s.signal, bei, unterweisungId: s.unterweisungId || '',
    anweisung: betriebsanweisung(s, betrieb).map(([titel, text]) => ({ titel, text: String(text).slice(0, 900) })),
  }));
}
