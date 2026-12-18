// Berger KI Software im neuverdrahtet-Worker: nur Werkora-Konten mit der
// Rolle admin oder buero dürfen die KI nutzen (Kosten laufen über den
// Anthropic-Schlüssel dieses Workers). Andere Konten im selben
// Firebase-Projekt (Mitarbeiter, Techniker, Kunden, Fremde) bekommen 403.
export const ERLAUBTE_ROLLEN = ['admin', 'buero'];

/** leseRolle(uid) -> Promise<string|null>, z. B. aus users/{uid}.role */
export function rollenPruefung(leseRolle, erlaubt = ERLAUBTE_ROLLEN) {
  return async (nutzer) => {
    const rolle = await leseRolle(nutzer.uid);
    if (!erlaubt.includes(rolle)) {
      const err = new Error('Kein Zugriff: Berger KI ist nur für Admin und Büro freigeschaltet.');
      err.status = 403;
      throw err;
    }
  };
}

/**
 * Rolle für Berger KI: zuerst das eigene Konto (bergerKiKonten/{uid}.rolle),
 * sonst die Werkora-Rolle (users/{uid}.role) - die aber nur, solange
 * bergerKiEinstellungen/zugang.werkoraLogin nicht false ist (wie firestore.rules).
 * Quellen sind Funktionen, damit nur gelesen wird, was nötig ist.
 */
export async function bergerKiRolle(uid, { leseKonto, leseWerkoraRolle, leseZugang }) {
  const konto = await leseKonto(uid);
  if (konto?.rolle) return konto.rolle;
  const zugang = await leseZugang();
  if (zugang?.werkoraLogin === false) return null;
  return leseWerkoraRolle(uid);
}
