// Zeiten-Check: findet in den Stempelzeiten einer Woche Überschneidungen,
// vergessenes Ausstempeln, Lücken, Zeiten ohne Auftrag und Termine ohne
// gebuchte Zeit. Ergänzt die ArbZG-Prüfung im Arbeitszeitkonto. Reine Logik
// (tests/runde20.test.mjs).

export const ZC_ARTEN = {
  ueberschneidung: { titel: 'Überschneidung', icon: '⛔', gewicht: 0 },
  ausstempeln: { titel: 'Ausstempeln vergessen?', icon: '⏰', gewicht: 1 },
  lang: { titel: 'Sehr lange Buchung', icon: '⏳', gewicht: 2 },
  ohneAuftrag: { titel: 'Zeit ohne Auftrag', icon: '❔', gewicht: 3 },
  ohneZeit: { titel: 'Termin ohne Zeit', icon: '📅', gewicht: 4 },
  luecke: { titel: 'Lücke am Tag', icon: '↔', gewicht: 5 },
};
export const ZC_STANDARD = { lueckeMin: 60, langStunden: 11 };

const min = (s) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(s || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const uhr = (n) => `${String(Math.floor(n / 60) % 24).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const iso = (d) => d.toISOString().slice(0, 10);

/** Beginn/Ende einer Buchung in Minuten des Tages (laufend: bis jetzt bzw. Tagesende). */
function spanne(z, { heute, jetztMin }) {
  const a = min(z.startzeit);
  if (a === null) return null;
  let e = min(z.endzeit);
  if (z.laeuft) e = z.datum === heute ? Math.max(a, jetztMin) : 24 * 60;
  if (e === null) e = a + (Number(z.dauerMinuten) || 0) + (Number(z.pauseMinuten) || 0);
  if (e < a) e += 24 * 60; // über Mitternacht
  return { a, e };
}

/**
 * Prüft die Zeiten von → bis (YYYY-MM-DD).
 * zeiten: Team-Zeiten (startzeit/endzeit/laeuft/projektId), termine: plantafelEintraege().
 * → { funde: [{ art, mitarbeiterId, datum, text, zeitIds, terminId }], jeArt, jeTag }
 */
export function zeitenCheck({ zeiten = [], termine = [], mitarbeiter = [], von, bis, heute, jetztMin = 12 * 60, einst = {} } = {}) {
  const e = { ...ZC_STANDARD, ...einst };
  const aktiv = new Set(mitarbeiter.filter((m) => m && m.aktiv !== false && !m._geloescht).map((m) => m.id));
  const funde = [];
  const gruppen = new Map();
  for (const z of zeiten) {
    if (!z || z._geloescht || z.storniert || !z.datum || z.datum < von || z.datum > bis) continue;
    if (aktiv.size && !aktiv.has(z.mitarbeiterId)) continue;
    const k = `${z.mitarbeiterId}|${z.datum}`;
    if (!gruppen.has(k)) gruppen.set(k, []);
    gruppen.get(k).push(z);
  }
  for (const [k, liste] of gruppen) {
    const [mitarbeiterId, datum] = k.split('|');
    const mit = liste.map((z) => ({ z, s: spanne(z, { heute, jetztMin }) })).filter((x) => x.s).sort((a, b) => a.s.a - b.s.a);
    for (const { z, s } of mit) {
      if (z.laeuft && datum < heute) funde.push({ art: 'ausstempeln', mitarbeiterId, datum, text: `Läuft seit ${z.startzeit} Uhr – nicht ausgestempelt.`, zeitIds: [z.id] });
      else if ((s.e - s.a) / 60 > e.langStunden) funde.push({ art: z.laeuft ? 'ausstempeln' : 'lang', mitarbeiterId, datum, text: `${uhr(s.a)}–${z.laeuft ? 'läuft' : uhr(s.e)} = ${String(Math.round(((s.e - s.a) / 60) * 10) / 10).replace('.', ',')} Std. am Stück.`, zeitIds: [z.id] });
      if (!String(z.projektId || '').trim() && !/büro|buero|lager|werkstatt|fahrt|schulung|pause|urlaub|krank/i.test(`${z.taetigkeit || ''} ${z.beschreibung || ''}`)) {
        funde.push({ art: 'ohneAuftrag', mitarbeiterId, datum, text: `${uhr(s.a)}–${z.laeuft ? 'läuft' : uhr(s.e)}${z.taetigkeit ? ` „${z.taetigkeit}“` : ''} – keinem Auftrag zugeordnet.`, zeitIds: [z.id] });
      }
    }
    for (let i = 0; i < mit.length; i++) {
      for (let j = i + 1; j < mit.length; j++) {
        if (mit[j].s.a >= mit[i].s.e) break;
        const bisU = Math.min(mit[i].s.e, mit[j].s.e);
        funde.push({ art: 'ueberschneidung', mitarbeiterId, datum, text: `${uhr(mit[i].s.a)}–${uhr(mit[i].s.e)} und ${uhr(mit[j].s.a)}–${uhr(mit[j].s.e)} überlappen (${bisU - mit[j].s.a} Min.).`, zeitIds: [mit[i].z.id, mit[j].z.id] });
      }
    }
    let ende = null;
    for (const { z, s } of mit) {
      if (ende !== null && s.a - ende >= e.lueckeMin) funde.push({ art: 'luecke', mitarbeiterId, datum, text: `${uhr(ende)}–${uhr(s.a)} nichts gebucht (${s.a - ende} Min.).`, zeitIds: [z.id] });
      ende = ende === null ? s.e : Math.max(ende, s.e);
    }
  }
  // Termine in der Vergangenheit, an denen der eingeplante Mitarbeiter keine Zeit auf den Auftrag gebucht hat
  for (const t of termine) {
    if (!t || t.status === 'storniert' || !t.von) continue;
    const tage = [];
    for (let d = new Date(`${t.von}T12:00:00Z`); iso(d) <= (t.bis || t.von) && tage.length < 31; d.setUTCDate(d.getUTCDate() + 1)) tage.push(iso(d));
    for (const datum of tage) {
      if (datum < von || datum > bis || datum >= heute) continue;
      for (const mid of t.mitarbeiterIds || []) {
        if (aktiv.size && !aktiv.has(mid)) continue;
        const tagZeiten = gruppen.get(`${mid}|${datum}`) || [];
        const passt = t.kiProjektId ? tagZeiten.some((z) => z.projektId === t.kiProjektId) : tagZeiten.length > 0;
        if (!passt) funde.push({ art: 'ohneZeit', mitarbeiterId: mid, datum, text: `„${t.titel}“ eingeplant${t.zeit ? ` um ${t.zeit}` : ''} – ${tagZeiten.length ? 'keine Zeit auf diesen Auftrag' : 'keine Zeit gebucht'}.`, zeitIds: [], terminId: t.id, projektId: t.kiProjektId || '' });
      }
    }
  }
  funde.sort((a, b) => a.datum.localeCompare(b.datum) || a.mitarbeiterId.localeCompare(b.mitarbeiterId) || ZC_ARTEN[a.art].gewicht - ZC_ARTEN[b.art].gewicht);
  const jeArt = Object.fromEntries(Object.keys(ZC_ARTEN).map((k) => [k, funde.filter((f) => f.art === k).length]));
  return { funde, jeArt, anzahl: funde.length, ernst: funde.filter((f) => ['ueberschneidung', 'ausstempeln'].includes(f.art)).length };
}
