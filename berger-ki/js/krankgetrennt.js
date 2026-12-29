// Krankmeldungen getrennt von Urlaubsanträgen (Crafturio Runde 25c).
// Nur mit CONFIG.personalGetrennt (siehe store.js). Meldungen aus der
// Mitarbeiter-App sind Gesundheitsdaten: Sie liegen in <bestand>/krankmeldungen,
// das Büro-Konten nur mit dem Recht "personal" lesen. Für die App bleibt es
// die Sammlung "urlaubsantraege": lesen fügt beide zusammen, speichern sortiert.
// Alte Krankmeldungen in urlaubsantraege zieht ein berechtigtes Konto um
// (erst neu anlegen, dann alt löschen – es geht nichts verloren).
// Reine Logik über ein übergebenes Speicher-Objekt (tests/krankgetrennt.test.mjs).

export const KRANK_SAMMLUNG = 'krankmeldungen';
const URLAUB = 'urlaubsantraege';
// wie istKrankmeldung() in krankmeldung.js (ohne Import: keine Modul-Schleife über store.js)
export const istKrankmeldung = (a) => String(a?.notiz || '').startsWith('🤒 Krank');

export function antraegeZusammen(urlaub = [], krank = []) {
  const ids = new Set(krank.map((k) => k.id));
  return [...urlaub.filter((a) => !ids.has(a.id)), ...krank];
}

/**
 * impl: { list, abfrage, put, remove } wie im Store. keinRecht(e): Fehler ist
 * „keine Berechtigung“. personalLesbar(): true/false/null (unbekannt).
 */
export function antragSpeicher(impl, { keinRecht, personalLesbar = () => null, warn = (...a) => console.warn(...a) }) {
  const ohneRecht = (p) => p.then((l) => ({ l, darf: true }), (e) => { if (keinRecht(e)) return { l: [], darf: false }; throw e; });
  async function umziehen(urlaub, krank) {
    const ids = new Set(krank.map((x) => x.id));
    let n = 0;
    for (const a of urlaub.filter(istKrankmeldung)) {
      try {
        if (!ids.has(a.id)) await impl.put(KRANK_SAMMLUNG, a);
        await impl.remove(URLAUB, a.id);
        n += 1;
      } catch (e) { warn('Krankmeldung umziehen:', e?.message || e); }
    }
    return n;
  }
  return {
    async list() {
      const [u, k] = await Promise.all([impl.list(URLAUB), ohneRecht(impl.list(KRANK_SAMMLUNG))]);
      if (k.darf && personalLesbar() !== false) await umziehen(u, k.l);
      return antraegeZusammen(u, k.l);
    },
    async abfrage(feld, op, wert) {
      const [u, k] = await Promise.all([impl.abfrage(URLAUB, feld, op, wert), ohneRecht(impl.abfrage(KRANK_SAMMLUNG, feld, op, wert))]);
      return antraegeZusammen(u, k.l);
    },
    async put(o) {
      if (!istKrankmeldung(o)) return impl.put(URLAUB, o);
      const r = await impl.put(KRANK_SAMMLUNG, o);
      // alte Fassung in urlaubsantraege entfernen (Mitarbeiter dürfen das nicht – egal)
      if (personalLesbar() !== false) await impl.remove(URLAUB, o.id).catch(() => {});
      return r;
    },
    async remove(id) {
      await impl.remove(KRANK_SAMMLUNG, id).catch((e) => { if (!keinRecht(e)) throw e; });
      return impl.remove(URLAUB, id);
    },
  };
}
