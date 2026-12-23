// Berger KI Software - Anfahrt nach Entfernungszonen: Zonen (bis X km → Preis)
// und je km darüber; Entfernung Betrieb → Einsatzort als Straßenkilometer
// (≈ 1,3 × Luftlinie, siehe tour.js). Reine Logik (tests/anfahrt.test.mjs).

const zahl = (v) => Number(String(v ?? '').trim().replace(',', '.'));
const cent = (n) => Math.round(n * 100) / 100;

/** Formular → { zonen: [{ bisKm, preis }], jeKm, text } oder null (keine Zone). */
export function anfahrtZonen(e = {}) {
  const zonen = (e.zonen || [])
    .filter((z) => String(z.bisKm ?? '').trim() !== '' || String(z.preis ?? '').trim() !== '')
    .map((z) => {
      const bisKm = zahl(z.bisKm);
      const preis = zahl(z.preis);
      if (!(bisKm > 0 && bisKm <= 1000)) throw new Error('Zone: bitte die Entfernung „bis km“ angeben.');
      if (!(preis >= 0 && preis <= 10000)) throw new Error('Zone: bitte einen Preis angeben.');
      return { bisKm, preis: cent(preis) };
    })
    .sort((a, b) => a.bisKm - b.bisKm);
  if (new Set(zonen.map((z) => z.bisKm)).size !== zonen.length) throw new Error('Zwei Zonen haben dieselbe Entfernung.');
  const jeKm = String(e.jeKm ?? '').trim() === '' ? 0 : zahl(e.jeKm);
  if (!(jeKm >= 0 && jeKm <= 100)) throw new Error('Preis je km bitte zwischen 0 und 100 €.');
  if (!zonen.length && !jeKm) return null;
  return { zonen, jeKm: cent(jeKm), text: String(e.text || '').trim().slice(0, 80) || 'Anfahrt' };
}

/**
 * Preis für eine Entfernung (einfache Strecke, km): erste Zone, die passt;
 * darüber letzte Zone + je km (oder nur je km, wenn es keine Zone gibt).
 */
export function anfahrtPreis(km, z) {
  if (!z || !(km >= 0)) return null;
  const k = Math.round(km * 10) / 10;
  const zone = z.zonen.find((x) => k <= x.bisKm);
  if (zone) return { km: k, preis: zone.preis, zone: `Zone bis ${String(zone.bisKm).replace('.', ',')} km` };
  const letzte = z.zonen.at(-1);
  if (!z.jeKm) return letzte ? { km: k, preis: letzte.preis, zone: `über ${String(letzte.bisKm).replace('.', ',')} km` } : null;
  const ab = letzte ? letzte.bisKm : 0;
  const preis = cent((letzte?.preis || 0) + Math.ceil(k - ab) * z.jeKm);
  return { km: k, preis, zone: letzte ? `über ${String(ab).replace('.', ',')} km: ${String(letzte.preis.toFixed(2)).replace('.', ',')} € + ${Math.ceil(k - ab)} km × ${String(z.jeKm.toFixed(2)).replace('.', ',')} €` : `${Math.ceil(k)} km × ${String(z.jeKm.toFixed(2)).replace('.', ',')} €` };
}

/** Anfahrtsposition setzen bzw. ersetzen (kdZusatz 'anfahrt', damit der Kundendienst keine zweite Pauschale anhängt). */
export function mitAnfahrt(positionen = [], { preis, km, zone, text = 'Anfahrt', id }) {
  const alt = positionen.find((p) => p.kdZusatz === 'anfahrt');
  const pos = {
    id: alt?.id || id, art: 'sonstiges', kdZusatz: 'anfahrt', bezeichnung: text,
    beschreibung: `Entfernung ca. ${String(km).replace('.', ',')} km (${zone})`, menge: 1, einheit: 'psch.', einzelpreis: preis,
    ...(alt?.abschnitt ? { abschnitt: alt.abschnitt } : {}),
  };
  if (alt) return positionen.map((p) => (p === alt ? pos : p));
  const nl = positionen.findIndex((p) => p.art === 'nachlass');
  return nl >= 0 ? [...positionen.slice(0, nl), pos, ...positionen.slice(nl)] : [...positionen, pos];
}
