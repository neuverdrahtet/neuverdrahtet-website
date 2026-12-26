// Gut/Besser/Best-Pakete im Online-Angebot: ein Paket ist eine feste Auswahl
// aus den Bedarfs- und Alternativpositionen des Angebots. „Gut“ ist meist das
// Angebot ohne Zusätze, „Besser“ und „Best“ legen Alternativen und Extras
// dazu. Der Kunde wählt online ein Paket und unterschreibt; die Wahl läuft
// wie bisher über antwort.wahl (dazu 'paket:<id>'), die Regeln bleiben gleich.
import { mitVariantenWahl, summenMitWahl, variantenPositionen } from './logik.js';

export const PAKET_IDS = ['gut', 'besser', 'best'];
export const PAKET_STANDARD = { gut: 'Gut', besser: 'Besser', best: 'Best' };
export const PAKET_ICON = { gut: '🥉', besser: '🥈', best: '🥇' };

const txt = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Formular → Pakete (prüft, ob die Auswahl je Paket gültig ist). */
export function paketeAusEingabe(e = {}, positionen = []) {
  const varianten = new Set(variantenPositionen(positionen).map((p) => p.id));
  if (!varianten.size) throw new Error('Pakete brauchen Bedarfs- oder Alternativpositionen im Angebot.');
  const pakete = PAKET_IDS.map((id) => {
    const wahl = [...new Set((e[id]?.wahl || []).filter((x) => varianten.has(x)))];
    const name = txt(e[id]?.name, 30) || PAKET_STANDARD[id];
    try { mitVariantenWahl(positionen, wahl); } catch (err) { throw new Error(`${name}: ${err.message}`); }
    return { id, name, text: txt(e[id]?.text, 200), wahl };
  });
  const schluessel = new Set(pakete.map((p) => [...p.wahl].sort().join('|')));
  if (schluessel.size < 2) throw new Error('Die Pakete unterscheiden sich nicht – bitte für „Besser“ oder „Best“ Positionen wählen.');
  return pakete;
}

/** Pakete mit Summen (für Büro und Kundenseite). */
export function paketeMitSummen(positionen, pakete = [], steuer) {
  return pakete.map((p) => {
    try { return { ...p, summen: summenMitWahl(positionen, p.wahl, steuer) }; } catch { return { ...p, summen: null }; }
  });
}

/** Wahl, die beim Annehmen gesendet wird: Positionen des Pakets plus Kennung. */
export const paketWahl = (paket) => [...(paket?.wahl || []), `paket:${paket?.id}`];

/** Gewähltes Paket aus antwort.wahl (oder null). */
export function paketAusWahl(wahl, pakete = []) {
  const id = (Array.isArray(wahl) ? wahl : []).find((x) => typeof x === 'string' && x.startsWith('paket:'))?.slice(6);
  return pakete.find((p) => p.id === id) || null;
}

/** Pakete nur, wenn sie noch zu den Positionen passen (Positionen gelöscht → ungültig). */
export function gueltigePakete(positionen = [], pakete = []) {
  const ids = new Set(variantenPositionen(positionen).map((p) => p.id));
  if (!Array.isArray(pakete) || pakete.length < 2) return [];
  if (pakete.some((p) => (p.wahl || []).some((x) => !ids.has(x)))) return [];
  return pakete.filter((p) => PAKET_IDS.includes(p.id));
}
