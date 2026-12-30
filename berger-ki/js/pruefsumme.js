// Beweissicherung Fotos/Dokumente (Offene Punkte #46): SHA-256 der Datei
// beim Hochladen. store.js merkt sich die Prüfsumme je Speicherpfad und
// trägt sie beim Speichern des Akte-Eintrags (Feld sha256) ein. Später lässt
// sich die Datei erneut laden und vergleichen: gleiche Prüfsumme = Datei seit
// dem Hochladen unverändert. Das ist ein technischer Nachweis, keine
// qualifizierte Signatur oder Zeitstempel nach eIDAS.

export async function sha256Hex(daten, subtle = globalThis.crypto?.subtle) {
  if (!subtle) return '';
  const puffer = daten instanceof ArrayBuffer ? daten : typeof daten?.arrayBuffer === 'function' ? await daten.arrayBuffer() : daten;
  const h = await subtle.digest('SHA-256', puffer);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Merkt Prüfsummen je Pfad (begrenzt) und trägt sie in Einträge ein. */
export function pruefsummenSpeicher(max = 200) {
  const karte = new Map();
  return {
    merke(pfad, sha256) {
      if (!pfad || !sha256) return;
      karte.delete(pfad); karte.set(pfad, sha256);
      while (karte.size > max) karte.delete(karte.keys().next().value);
    },
    /** Eintrag mit sha256, wenn die Datei in dieser Sitzung hochgeladen wurde (sonst unverändert). */
    ergaenze(o) {
      const h = o?.pfad && karte.get(o.pfad);
      if (!h || o.sha256 === h) return o;
      return { ...o, sha256: h };
    },
  };
}

/** Datei erneut laden und mit der gespeicherten Prüfsumme vergleichen. */
export async function pruefeDatei(eintrag, { laden = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`Datei nicht ladbar (${r.status})`); return r.arrayBuffer(); }) } = {}) {
  if (!eintrag?.sha256) return { ergebnis: 'ohne', text: 'Für diese Datei wurde beim Hochladen keine Prüfsumme gespeichert (vor Einführung).' };
  const ist = await sha256Hex(await laden(eintrag.url));
  return ist === eintrag.sha256
    ? { ergebnis: 'gleich', text: 'Datei unverändert seit dem Hochladen (SHA-256 stimmt überein).', ist }
    : { ergebnis: 'abweichend', text: 'Achtung: Die Datei weicht von der beim Hochladen gespeicherten Prüfsumme ab.', ist };
}
