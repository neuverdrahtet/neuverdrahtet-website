// Aufmaß per Sprache: angesagte Maße („Wand Küche 3,50 mal 2,60, Fenster
// 1,20 mal 1,40 abziehen“) in Aufmaß-Zeilen umwandeln. Einfache Ansagen
// erkennt die App selbst (offline, sofort); was sie nicht sicher versteht,
// geht an die KI (siehe prompts.js aufmassSystem).

const ZAHLWORTE = {
  ein: 1, eins: 1, eine: 1, einen: 1, einem: 1, einer: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9,
  zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, zwanzig: 20,
};
// Wörter, die eine Zahl als Länge/Breite/Höhe verbinden
const MAL = '(?:mal|x|×|\\*|auf)';
const ZAHL = '\\d+(?:[.,]\\d+)?';
const ABZUG = /(?:\bab\s*$|\b(?:abzüglich|abzueglich|abzgl\.?|abzug|minus|abziehen|abgezogen|ziehe?n? ab|ab ziehen)\b)/i;
const HOEHE = /\b(?:hoch|höhe|hoehe|wand|wände|waende)\b/i;

/** Ansage in einzelne Zeilen teilen (Zeilenumbruch, Semikolon, Satzende, „dann“, „nächste“, Komma vor neuem Bauteil). */
export function ansageTeile(text) {
  return String(text || '')
    .replace(/\r/g, '')
    .split(/\n|;|\.(?=\s|$)|\b(?:und dann|dann|danach|nächste(?:s|r)?|naechste(?:s|r)?|neue zeile|plus)\b/i)
    // „, “ trennt erst, wenn der Teil davor schon ein Maß hat („Wand Küche, 3,50 …“ bleibt zusammen)
    .flatMap((t) => t.split(/,\s+/).reduce((teile, stueck) => {
      if (teile.length && !/\d/.test(teile[teile.length - 1])) teile[teile.length - 1] += ` ${stueck}`;
      else teile.push(stueck);
      return teile;
    }, []))
    .map((t) => t.trim())
    .filter(Boolean);
}

const zahl = (s) => Number(String(s).replace(',', '.'));
const runde = (n) => Math.round(n * 1000) / 1000;

/** Zahlwörter, Meter/Zentimeter und „3 Meter 50“ in Zahlen in Metern umsetzen. */
function normalisiere(t) {
  let s = ` ${t} `;
  s = s.replace(/\b([a-zäöüß]+)\b/gi, (w) => (ZAHLWORTE[w.toLowerCase()] !== undefined && !/^ein(e[mnr]?)?$/i.test(w) ? String(ZAHLWORTE[w.toLowerCase()]) : w));
  // „ein Fenster“ / „eine Tür“ → Anzahl 1 nur vor einem Wort
  s = s.replace(/\b(?:ein|eine|einen)\b(?=\s+[a-zäöüß])/gi, '1');
  s = s.replace(/(\d)\s*(?:komma)\s*(\d)/gi, '$1,$2');
  // „3 Meter 50“ → 3,50 ; „3 m 5“ → 3,05
  s = s.replace(new RegExp(`(\\d+)\\s*(?:meter|m)\\s+(\\d{1,2})(?![\\d.,])(?!\\s*(?:cm|zentimeter|mm|millimeter|meter|m)\\b)`, 'gi'), (_, m, cm) => String(runde(Number(m) + Number(cm) / 100)).replace('.', ','));
  s = s.replace(new RegExp(`(${ZAHL})\\s*(?:cm|zentimeter)\\b`, 'gi'), (_, n) => String(runde(zahl(n) / 100)).replace('.', ','));
  s = s.replace(new RegExp(`(${ZAHL})\\s*(?:mm|millimeter)\\b`, 'gi'), (_, n) => String(runde(zahl(n) / 1000)).replace('.', ','));
  s = s.replace(new RegExp(`(${ZAHL})\\s*(?:meter|m)\\b(?!²|³)`, 'gi'), '$1');
  s = s.replace(/(\d)\s*x(?=\s|\d)/gi, '$1 x');
  return s.replace(/\s+/g, ' ').trim();
}

/** Eine Teil-Ansage → Zeile oder null, wenn keine Maße erkennbar sind. */
export function ansageZeile(roh) {
  const original = String(roh || '').trim();
  if (!original) return null;
  const abzug = ABZUG.test(original);
  let s = normalisiere(original.replace(ABZUG, ' '));
  // Maßkette: Zahl (mal Zahl){0,2}
  const kette = new RegExp(`(${ZAHL})(?:\\s*${MAL}\\s*(${ZAHL}))?(?:\\s*${MAL}\\s*(${ZAHL}))?`, 'gi');
  const ketten = [...s.matchAll(kette)].map((m) => ({ text: m[0], start: m.index, werte: [m[1], m[2], m[3]].filter(Boolean).map(zahl) }));
  if (!ketten.length) return null;
  let anzahl = 1;
  let masse = [];
  const stueck = new RegExp(`(${ZAHL})\\s*(?:stück|stueck|stk\\.?|st\\.|x\\b)`, 'i').exec(s);
  if (stueck && ketten.length === 1 && ketten[0].werte.length === 1) {
    // „Steckdosen 8 Stück“
    anzahl = zahl(stueck[1]);
  } else if (ketten.length >= 2 && ketten[0].werte.length === 1) {
    // „2 Fenster 1,20 mal 1,40“: erste einzelne Zahl ist die Anzahl
    if (ketten.length > 2) return null;
    anzahl = ketten[0].werte[0];
    masse = ketten[1].werte;
  } else {
    if (ketten.length > 1) return null; // mehrere Maßketten: lieber die KI fragen
    masse = ketten[0].werte;
  }
  if (!(anzahl > 0) || masse.some((x) => !(x > 0))) return null;
  let text = s;
  for (const k of ketten) text = text.replace(k.text, ' ');
  text = text.replace(/\b(?:stück|stueck|stk\.?|st\.|mal|auf|und|ist|sind|von|mit|mit den maßen|maße|maß|breit|lang|länge|breite|tief|tiefe|groß|anzahl|qm|quadratmeter|m²|m³|kubikmeter)\b/gi, ' ')
    .replace(/[,:()=+*×-]/g, ' ').replace(/\s+/g, ' ').trim();
  // Reste wie „fünfzig“ oder weitere Zahlen: lieber die KI fragen
  if (/\d|(?:zig|ßig|ssig|hundert|tausend|halb|viertel)\b/i.test(text)) return null;
  text = text ? text[0].toUpperCase() + text.slice(1) : '';
  const z = { text: text.slice(0, 120), anzahl, laenge: null, breite: null, hoehe: null, abzug };
  if (masse.length === 1) z.laenge = masse[0];
  else if (masse.length === 2 && HOEHE.test(original)) { z.laenge = masse[0]; z.hoehe = masse[1]; }
  else if (masse.length >= 2) { [z.laenge, z.breite] = masse; if (masse[2] !== undefined) z.hoehe = masse[2]; }
  return z;
}

/**
 * Ganze Ansage → { zeilen, unklar }. unklar: Teile ohne erkennbare Maße
 * (dann besser die KI fragen).
 */
export function aufmassAusAnsage(text) {
  const zeilen = [];
  const unklar = [];
  for (const teil of ansageTeile(text)) {
    const z = ansageZeile(teil);
    if (z) zeilen.push(z); else unklar.push(teil);
  }
  return { zeilen, unklar };
}
