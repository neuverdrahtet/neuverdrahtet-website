// Runde 37: Transaktionen bei Konkurrenz wiederholen.
// Wenn zwei Geräte gleichzeitig eine Nummer vergeben, lehnt Firestore die
// spätere Transaktion ab (je nach Zeitpunkt als „aborted“ oder – weil die
// Festschreibung der schon vergebenen Nummer nicht überschrieben werden darf –
// als „permission-denied“). Ein neuer Versuch liest den aktuellen Zähler und
// vergibt die nächste freie Nummer. Echte Rechtefehler schlagen auch beim
// Wiederholen fehl und werden dann weitergereicht.
export const WIEDERHOLEN_BEI = ['aborted', 'failed-precondition', 'permission-denied', 'unavailable'];

export async function mitWiederholung(fn, { versuche = 4, pauseMs = 120, codes = WIEDERHOLEN_BEI, warte = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let letzter;
  for (let i = 0; i < versuche; i++) {
    try {
      return await fn(i);
    } catch (err) {
      letzter = err;
      const code = String(err?.code || '').replace(/^firestore\//, '');
      if (!codes.includes(code) || i === versuche - 1) throw err;
      await warte(pauseMs * (i + 1) + Math.floor(Math.random() * pauseMs));
    }
  }
  throw letzter;
}
