// Wochenplan für Monteure: alle Einsätze Mo–So mit Zeit und Adresse, Änderungen
// seit dem letzten „Gesehen“ markiert, und am Sonntag ein Push mit der neuen
// Woche (über den vorhandenen Guten-Morgen-Push). Reine Logik
// (tests/wochenplan.test.mjs).
import { plusTageIso } from './team.js';

const tagNr = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0 = So
const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const kurzDatum = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;

/** Montag der Woche, die man sehen will: am Wochenende schon die nächste. */
export function planWochenStart(heute) {
  const n = tagNr(heute);
  if (n === 6) return plusTageIso(heute, 2);
  if (n === 0) return plusTageIso(heute, 1);
  return plusTageIso(heute, 1 - n);
}

/**
 * Einsätze einer Woche ab `start` (Montag): eigene Plantafel-Termine und
 * Termine der Baustellen, je Tag sortiert. Jeder Eintrag hat einen Schlüssel
 * (für „geändert“) und einen Fingerabdruck seines Inhalts.
 */
export function wochenplan({ termine = [], baustellen = [], start, tage = 7 }) {
  const bMap = Object.fromEntries(baustellen.map((b) => [b.id, b]));
  const adresse = (b) => (b ? b.ort || [b.kunde?.strasse, [b.kunde?.plz, b.kunde?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '');
  return Array.from({ length: tage }, (_, i) => {
    const datum = plusTageIso(start, i);
    const eintraege = [];
    const verknuepft = new Set();
    for (const t of termine) {
      if (t._geloescht || t.status === 'storniert') continue;
      const tag = String(t.start || '').slice(0, 10);
      const ende = t.ende && t.ende > tag ? t.ende : tag;
      if (!(tag <= datum && ende >= datum)) continue;
      const b = bMap[t.kiProjektId];
      eintraege.push({
        schluessel: `t:${t.id}:${datum}`, zeit: tag === datum ? String(t.start).slice(11, 16) : '', bis: String(t.ende || '').slice(11, 16),
        titel: t.titel || b?.titel || 'Termin', ort: adresse(b) || String(t.ort || ''), projektId: b ? b.id : '', mehrtaegig: ende > tag,
      });
      verknuepft.add(t.id);
    }
    for (const b of baustellen) {
      for (const t of b.termine || []) {
        if (t.datum !== datum || (t.tafelTerminId && verknuepft.has(t.tafelTerminId))) continue;
        eintraege.push({ schluessel: `b:${b.id}:${t.id}`, zeit: t.von || '', bis: t.bis || '', titel: t.titel && t.titel !== 'Termin' ? `${b.titel} – ${t.titel}` : b.titel, ort: adresse(b), projektId: b.id, mehrtaegig: false });
      }
    }
    eintraege.sort((a, b) => `${a.zeit || '99'}${a.titel}`.localeCompare(`${b.zeit || '99'}${b.titel}`));
    return { datum, wochentag: WT[tagNr(datum)], eintraege: eintraege.map((e) => ({ ...e, abdruck: [datum, e.zeit, e.bis, e.titel, e.ort].join('|') })) };
  });
}

/** Stand zum Merken: Schlüssel → Fingerabdruck. */
export function planStand(plan) {
  return Object.fromEntries(plan.flatMap((d) => d.eintraege.map((e) => [e.schluessel, e.abdruck])));
}

/**
 * Plan mit Markierungen gegenüber dem zuletzt gesehenen Stand:
 * e.marke = 'neu' | 'geaendert' | ''; entfallen = Einträge, die es nicht mehr gibt.
 * Ohne gesehenen Stand (erster Blick) wird nichts markiert.
 */
export function markiereAenderungen(plan, gesehen = null) {
  if (!gesehen) return { plan: plan.map((d) => ({ ...d, eintraege: d.eintraege.map((e) => ({ ...e, marke: '' })) })), entfallen: [], geaendert: 0 };
  const jetzt = planStand(plan);
  let geaendert = 0;
  const neu = plan.map((d) => ({
    ...d,
    eintraege: d.eintraege.map((e) => {
      const alt = gesehen[e.schluessel];
      const marke = alt === undefined ? 'neu' : alt !== e.abdruck ? 'geaendert' : '';
      if (marke) geaendert += 1;
      return { ...e, marke };
    }),
  }));
  const tage = new Set(plan.map((d) => d.datum));
  const entfallen = Object.entries(gesehen).filter(([k, abdruck]) => !(k in jetzt) && tage.has(abdruck.split('|')[0]))
    .map(([schluessel, abdruck]) => { const [datum, zeit, , titel, ort] = abdruck.split('|'); return { schluessel, datum, zeit, titel, ort }; });
  return { plan: neu, entfallen, geaendert: geaendert + entfallen.length };
}

/** Kurzer Text für den Sonntags-Push. */
export function wochenplanText(plan) {
  const tage = plan.filter((d) => d.eintraege.length);
  if (!tage.length) return 'Diese Woche ist noch nichts eingeplant.';
  return tage.map((d) => `${d.wochentag}: ${d.eintraege.slice(0, 2).map((e) => [e.zeit, e.titel].filter(Boolean).join(' ')).join(', ')}${d.eintraege.length > 2 ? ` (+${d.eintraege.length - 2})` : ''}`).join(' · ').slice(0, 240);
}

/**
 * Morgen-Push-Tage mit dem Wochenplan am Sonntag: ersetzt die Sonntagsnachricht
 * innerhalb der Liste (oder fügt sie hinzu), nur wenn die neue Woche Einsätze hat.
 */
export function mitSonntagsplan(tage = [], { termine = [], baustellen = [], heute, vorname = '' }) {
  const n = tagNr(heute);
  const sonntag = plusTageIso(heute, (7 - n) % 7);
  const plan = wochenplan({ termine, baustellen, start: plusTageIso(sonntag, 1) });
  const anzahl = plan.reduce((s, d) => s + d.eintraege.length, 0);
  if (!anzahl) return tage;
  const eintrag = {
    datum: sonntag,
    titel: `📅 ${vorname ? `${vorname}, deine` : 'Deine'} Woche ab ${kurzDatum(plan[0].datum)}`,
    text: `${anzahl} ${anzahl === 1 ? 'Einsatz' : 'Einsätze'} – ${wochenplanText(plan)}`.slice(0, 240),
    url: '#/woche',
    abend: true,
  };
  // Der normale Guten-Morgen-Eintrag des Sonntags bleibt; der Wochenplan kommt am Abend.
  return [...tage.filter((t) => !(t.datum === sonntag && t.abend)), eintrag].sort((a, b) => a.datum.localeCompare(b.datum) || (a.abend ? 1 : 0) - (b.abend ? 1 : 0));
}
