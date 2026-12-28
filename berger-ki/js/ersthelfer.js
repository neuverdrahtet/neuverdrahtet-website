// Ersthelfer, Brandschutzhelfer und Sicherheitsbeauftragte: Soll nach
// Betriebsgröße, Ist aus den Nachweisen der Mitarbeiter (arbeitsschutz.js,
// QUALI_ARTEN ersthelfer/brandschutz/sibe), ablaufende Lehrgänge und je
// Baustelle des Tages mindestens ein gültiger Ersthelfer.
// Reine Logik (tests/runde22.test.mjs). Keine Rechtsberatung.

export const EH_HINWEIS = 'Richtwerte nach DGUV Vorschrift 1 § 26 (Ersthelfer: 1 bei 2–20 Versicherten, darüber 10 % – in Verwaltungs- und Handelsbetrieben 5 %), ASR A2.2 (Brandschutzhelfer: 5 % der Beschäftigten) und § 20 DGUV V1 (Sicherheitsbeauftragte ab mehr als 20 Beschäftigten, Anzahl nach Vorgabe der BG). Auf Baustellen außerhalb des Betriebs sollte jedes Team einen Ersthelfer haben. Keine Rechtsberatung.';
export const EH_VORLAUF = 60;
const plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

const aktiv = (m, heute) => !m._geloescht && !m.ausgeschieden && !(m.austrittsdatum && m.austrittsdatum < heute) && !(m.eintrittsdatum && m.eintrittsdatum > heute);

/** Gültiger Nachweis einer Art am Datum? */
export function hatNachweis(m, art, datum) {
  return (m.nachweise || []).some((n) => n.art === art && (!n.datum || n.datum <= datum) && (!n.gueltigBis || n.gueltigBis >= datum));
}

/** Soll-Zahlen nach Betriebsgröße. */
export function ehSoll(versicherte, { verwaltung = false } = {}) {
  const n = Math.max(0, Math.round(versicherte));
  return {
    ersthelfer: n < 2 ? (n ? 1 : 0) : n <= 20 ? 1 : Math.ceil(n * (verwaltung ? 0.05 : 0.1)),
    brandschutz: n ? Math.max(1, Math.ceil(n * 0.05)) : 0,
    sibe: n > 20 ? 1 : 0,
  };
}

/** Übersicht: Soll/Ist, ablaufende Lehrgänge. */
export function ehUebersicht(mitarbeiter = [], { heute, verwaltung = false, vorlauf = EH_VORLAUF } = {}) {
  const liste = mitarbeiter.filter((m) => aktiv(m, heute));
  const soll = ehSoll(liste.length, { verwaltung });
  const ist = { ersthelfer: [], brandschutz: [], sibe: [] };
  const ablauf = [];
  for (const m of liste) {
    for (const art of Object.keys(ist)) {
      const ns = (m.nachweise || []).filter((n) => n.art === art).sort((a, b) => String(b.gueltigBis || '9999').localeCompare(String(a.gueltigBis || '9999')));
      const n = ns[0];
      if (!n) continue;
      if (!n.gueltigBis || n.gueltigBis >= heute) ist[art].push({ m, n });
      if (n.gueltigBis && n.gueltigBis <= plus(heute, vorlauf)) ablauf.push({ m, n, art, abgelaufen: n.gueltigBis < heute });
    }
  }
  ablauf.sort((a, b) => a.n.gueltigBis.localeCompare(b.n.gueltigBis));
  const fehlt = Object.fromEntries(Object.keys(soll).map((k) => [k, Math.max(0, soll[k] - ist[k].length)]));
  return { versicherte: liste.length, soll, ist, fehlt, ablauf, ok: !Object.values(fehlt).some(Boolean) };
}

/**
 * Baustellen eines Tages ohne gültigen Ersthelfer. eintraege: Plantafel
 * ({ von, bis, mitarbeiterIds, kiProjektId, titel }).
 */
export function baustellenOhneErsthelfer(eintraege = [], mitarbeiter = [], datum) {
  const mm = new Map(mitarbeiter.map((m) => [m.id, m]));
  const gruppen = new Map();
  for (const e of eintraege) {
    if (!(e.von <= datum && (e.bis || e.von) >= datum)) continue;
    const ids = (e.mitarbeiterIds || []).filter((id) => mm.has(id));
    if (!ids.length) continue;
    const key = e.kiProjektId || e.titel || e.id;
    if (!gruppen.has(key)) gruppen.set(key, { key, projektId: e.kiProjektId || '', titel: e.titel || '', ids: new Set() });
    ids.forEach((id) => gruppen.get(key).ids.add(id));
  }
  return [...gruppen.values()].map((g) => ({ ...g, ids: [...g.ids], namen: [...g.ids].map((id) => mm.get(id).name || id), ersthelfer: [...g.ids].filter((id) => hatNachweis(mm.get(id), 'ersthelfer', datum)) }))
    .filter((g) => !g.ersthelfer.length)
    .map((g) => ({ ...g, vorschlag: mitarbeiter.filter((m) => aktiv(m, datum) && !g.ids.includes(m.id) && hatNachweis(m, 'ersthelfer', datum)).map((m) => m.name).slice(0, 3) }));
}

/** Aushang-Inhalt (berichtPdf): wer ist Ersthelfer/Brandschutzhelfer/SiBe. */
export function ehAushang(u, { betrieb = {} } = {}) {
  const dat = (d) => (d ? d.split('-').reverse().join('.') : 'unbefristet');
  const z = (art) => u.ist[art].map(({ m, n }) => [m.name || '', m.telefon || m.mobil || '', dat(n.gueltigBis)]);
  return {
    abschnitte: [
      { titel: 'Ersthelfer', kopf: ['Name', 'Telefon', 'gültig bis'], zeilen: z('ersthelfer') },
      { titel: 'Brandschutzhelfer', kopf: ['Name', 'Telefon', 'gültig bis'], zeilen: z('brandschutz') },
      { titel: 'Sicherheitsbeauftragte', kopf: ['Name', 'Telefon', 'bestellt bis'], zeilen: z('sibe') },
    ],
    texte: [`Notruf 112 · ${betrieb.firmenname || ''}${betrieb.telefon ? ` · Büro ${betrieb.telefon}` : ''}`, 'Verbandbuch bzw. Meldeblock: jede Erste-Hilfe-Leistung dokumentieren (5 Jahre aufbewahren).'],
  };
}
