// Sprachbefehle für Monteure: „Zeit starten Baustelle Müller“, „Feierabend,
// 30 Minuten Pause“, „Notiz: Dose im Flur fehlt“, „Material: 3 Rollen NYM
// 3x1,5“, „Mangel: FI löst aus“. Erkennt die App selbst (ohne KI, offline).

const ZAHLWORTE = { ein: 1, eins: 1, eine: 1, einen: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, zwoelf: 12, fünfzehn: 15, zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50, hundert: 100, halbe: 0.5 };
const EINHEITEN = [
  [/^(rolle|rollen|ring|ringe)$/i, 'Rolle'], [/^(stück|stueck|stk\.?|teile?)$/i, 'Stk.'], [/^(meter|m)$/i, 'm'],
  [/^(packung|packungen|pack|päckchen|paket|pakete)$/i, 'Pkg.'], [/^(karton|kartons|kiste|kisten)$/i, 'Karton'], [/^(beutel|tüte|tüten)$/i, 'Beutel'],
];

const norm = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/[„“"]/g, '').replace(/\s+/g, ' ').trim();
const zahl = (w) => {
  const t = String(w || '').toLowerCase();
  if (/^\d+(?:[.,]\d+)?$/.test(t)) return Number(t.replace(',', '.'));
  return ZAHLWORTE[t] ?? null;
};

/** Baustelle zu einem gesprochenen Namen: Titel-, Kunden- oder Ortsteil, beste Übereinstimmung. */
export function findeBaustelle(text, baustellen = []) {
  const woerter = norm(text).replace(/\b(baustelle|bei|auf|in|der|die|das|dem|den|beim|projekt|kunde|kundin|familie|herr|frau)\b/g, ' ').split(/[^\p{L}\d]+/u).filter((w) => w.length >= 3);
  if (!woerter.length) return null;
  let beste = null;
  for (const b of baustellen) {
    const ziel = norm([b.titel, b.kunde, b.kundeName, b.ort, b.adresse, b.strasse].filter(Boolean).join(' '));
    const treffer = woerter.filter((w) => ziel.includes(w)).length;
    if (treffer && (!beste || treffer > beste.treffer)) beste = { b, treffer };
  }
  return beste?.b || null;
}

/** Material „3 Rollen NYM 3x1,5“ → { menge, einheit, artikel }. */
export function materialAus(text) {
  const t = String(text || '').trim().replace(/[.!]+$/, '');
  const teile = t.split(/\s+/);
  let menge = zahl(teile[0]);
  let i = menge === null ? 0 : 1;
  if (menge === null) menge = 1;
  let einheit = 'Stk.';
  const e = EINHEITEN.find(([re]) => re.test(teile[i] || ''));
  if (e) { einheit = e[1]; i += 1; }
  const artikel = teile.slice(i).join(' ').replace(/^(x|mal)\s+/i, '').trim();
  return artikel ? { menge, einheit, artikel } : null;
}

/**
 * Befehl erkennen. Rückgabe { art, … } mit art:
 *  start (projektId|null, taetigkeit), stopp (pause|null), notiz/mangel (text), material (menge, einheit, artikel), unbekannt.
 */
export function befehlAus(roh, { baustellen = [] } = {}) {
  const text = String(roh || '').trim();
  const t = norm(text);
  if (!t) return { art: 'unbekannt' };
  const nachDoppelpunkt = (re) => text.replace(re, '').replace(/^[\s:,.-]+/, '').trim();

  // Notiz / Mangel / Material: Schlüsselwort am Anfang
  let m = t.match(/^(notiz|notieren|merken|info)\b/);
  if (m) { const x = nachDoppelpunkt(/^\s*(notiz|notieren|merken|info)\b/i); return x ? { art: 'notiz', text: x } : { art: 'unbekannt' }; }
  m = t.match(/^(mangel|mängel|maengel|problem|schaden|fehler)\b/);
  if (m) { const x = nachDoppelpunkt(/^\s*(mangel|mängel|maengel|problem|schaden|fehler)\b/i); return x ? { art: 'mangel', text: x } : { art: 'unbekannt' }; }
  m = t.match(/^(material|bestellen|bestellung|brauche|wir brauchen|es fehlt|fehlt)\b/);
  if (m) {
    const x = nachDoppelpunkt(/^\s*(material|bestellen|bestellung|brauche|wir brauchen|es fehlt|fehlt)\b/i);
    const mat = materialAus(x);
    return mat ? { art: 'material', ...mat, text: x } : { art: 'unbekannt' };
  }

  // Zeit stoppen
  if (/\b(feierabend|schluss|stopp|stop|stoppen|beenden|beende|aufhören|ende|fertig)\b/.test(t) && !/\b(starten|start|beginnen|beginne|anfangen)\b/.test(t)) {
    const p = t.match(/(\d+|[a-zäöüß]+)\s*(?:minuten|min)\s*pause|pause\s*(?:von\s*)?(\d+|[a-zäöüß]+)\s*(?:minuten|min)?/);
    const pause = p ? zahl(p[1] || p[2]) : null;
    return { art: 'stopp', pause: Number.isFinite(pause) ? Math.round(pause) : null };
  }

  // Zeit starten (optional mit Baustelle oder Tätigkeit)
  if (/\b(starten|starte|start|beginnen|beginne|anfangen|fange|los|loslegen|einstempeln)\b/.test(t)) {
    const rest = t.replace(/\b(zeit|arbeit|arbeitszeit|jetzt|starten|starte|start|beginnen|beginne|anfangen|fange|an|los|loslegen|einstempeln|ich|mit|der|die)\b/g, ' ');
    const b = findeBaustelle(rest, baustellen);
    const taetigkeit = !b && /\b(fahrt|fahre)\b/.test(rest) ? 'Fahrt' : !b && /\b(lager|material holen|großhandel|grosshandel)\b/.test(rest) ? 'Material holen' : !b && /\bwerkstatt\b/.test(rest) ? 'Werkstatt' : '';
    return { art: 'start', projektId: b?.id || null, titel: b?.titel || '', taetigkeit };
  }
  return { art: 'unbekannt' };
}

/** Text für die Vorschau / Bestätigung (deutsch; die App übersetzt die festen Teile). */
export function befehlBeschreibung(b) {
  if (b.art === 'start') return b.titel ? `Zeit starten auf „${b.titel}“` : b.taetigkeit ? `Zeit starten: ${b.taetigkeit}` : 'Zeit starten (ohne Baustelle)';
  if (b.art === 'stopp') return b.pause !== null ? `Zeit beenden, ${b.pause} Minuten Pause` : 'Zeit beenden (gesetzliche Mindestpause)';
  if (b.art === 'notiz') return `Notiz ans Büro: ${b.text}`;
  if (b.art === 'mangel') return `Mangel melden: ${b.text}`;
  if (b.art === 'material') return `Material anfordern: ${String(b.menge).replace('.', ',')} ${b.einheit} ${b.artikel}`;
  return 'Nicht verstanden';
}
