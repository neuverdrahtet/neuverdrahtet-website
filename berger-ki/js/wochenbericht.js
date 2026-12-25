// Wochenbericht für den Chef: was lief letzte Woche (Montag–Sonntag), was ist
// offen. Rein aus vorhandenen Daten berechnet; die App legt eine Kurzfassung
// beim Server ab, der sie montags früh als Push verschickt.
import { kennzahlenZeitraum, jahresziel } from './start.js';
import { alleRechnungsbelege, rundeCent } from './logik.js';
import { wochenStart, plusTageIso, kalenderwoche } from './team.js';
import { produktivAuswertung, stundenAus } from './produktiv.js';
import { stundenBudgets } from './budget.js';

/** Montag–Sonntag der Vorwoche zu einem Tag. */
export function vorwoche(heute) {
  const von = plusTageIso(wochenStart(heute), -7);
  return { von, bis: plusTageIso(von, 6), kw: kalenderwoche(von).kw };
}

const lebt = (p) => p && !p._geloescht;

/** Zahlungseingänge (brutto) im Zeitraum: bezahlte Rechnungen und Teilzahlungen. */
export function zahlungseingang(projekte, { von, bis }) {
  let summe = 0;
  for (const b of alleRechnungsbelege(projekte.filter(lebt))) {
    if (b.art === 'storno') continue;
    const zahlungen = b.beleg.teilzahlungen?.length ? b.beleg.teilzahlungen : b.beleg.bezahlt && b.beleg.bezahltAm ? [{ datum: b.beleg.bezahltAm, betrag: b.gesamt }] : [];
    for (const z of zahlungen) if (z.datum >= von && z.datum <= bis) summe += Number(z.betrag) || 0;
  }
  return rundeCent(summe);
}

export function wochenbericht({ projekte = [], zeiten = [], mitarbeiter = [], betrieb = {}, heute, zielProduktiv = 85 } = {}) {
  const w = vorwoche(heute);
  const k = kennzahlenZeitraum(projekte, { von: w.von, bis: w.bis, heute });
  const davor = kennzahlenZeitraum(projekte, { von: plusTageIso(w.von, -7), bis: plusTageIso(w.bis, -7), heute });
  const jahr = heute.slice(0, 4);
  const jz = jahresziel({ ziel: betrieb?.jahresziele?.[jahr], umsatz: kennzahlenZeitraum(projekte, { von: `${jahr}-01-01`, bis: heute, heute }).umsatz, heute });
  const std = produktivAuswertung({ zeiten, mitarbeiter, von: w.von, bis: w.bis, zielProduktiv });
  const budgets = stundenBudgets({ projekte, zeiten }).filter((b) => b.stufe);
  return {
    ...w,
    umsatz: k.umsatz, rechnungen: k.rechnungen, umsatzVorher: davor.umsatz,
    eingang: zahlungseingang(projekte, w),
    angebote: k.angebote, angebotsvolumen: k.angebotsvolumen,
    angeboteOffen: k.angeboteOffen, angeboteOffenAnzahl: k.angeboteOffenAnzahl,
    offen: k.offen, offenAnzahl: k.offenAnzahl, ueberfaellig: k.ueberfaellig,
    auftragsbestand: k.auftragsbestand, auftraege: k.auftraege,
    stunden: stundenAus(std.betrieb.gesamt), produktiv: std.betrieb.quote, zielProduktiv: std.ziel,
    jahresziel: jz ? { prozent: jz.prozent, vorsprung: jz.vorsprung } : null,
    budgetWarnungen: budgets.length, budgetUeber: budgets.filter((b) => b.stufe === 'ueber').length,
  };
}

const euro = (n) => `${Math.round(n).toLocaleString('de-DE')} €`;

/** Kurzfassung für den Push am Montag (Titel max. 80, Text max. 240 Zeichen). */
export function wochenPush(r, montag) {
  const teile = [
    `Umsatz ${euro(r.umsatz)}`,
    r.eingang ? `Eingang ${euro(r.eingang)}` : '',
    `${r.angebote} Angebot${r.angebote === 1 ? '' : 'e'} (${euro(r.angebotsvolumen)})`,
    r.ueberfaellig ? `${euro(r.ueberfaellig)} überfällig` : r.offenAnzahl ? `${r.offenAnzahl} Rechnung${r.offenAnzahl === 1 ? '' : 'en'} offen` : '',
    r.stunden ? `${String(r.stunden).replace('.', ',')} Std.${r.produktiv !== null ? ` (${r.produktiv} % auf Aufträgen)` : ''}` : '',
    r.budgetUeber ? `${r.budgetUeber} Auftrag${r.budgetUeber === 1 ? '' : 'e'} über Stunden` : '',
    r.jahresziel ? `Jahresziel ${r.jahresziel.prozent} %` : '',
  ].filter(Boolean);
  return { montag, titel: `📊 Deine Woche (KW ${r.kw})`, text: teile.join(' · ').slice(0, 240) };
}
