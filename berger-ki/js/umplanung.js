// Umplanung bei Krankheit/Ausfall: betroffene Einsätze einer Person und je
// Einsatz Vertretungen vorschlagen (frei, nicht abwesend, Qualifikation passt,
// kennt die Baustelle). Dazu die Info-Mail an den Kunden.
// Reine Logik (tests/runde21.test.mjs).
import { abwesendAm } from './krankmeldung.js';
import { qualiLuecken } from './qualifikation.js';

const plus = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const de = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

function tageVon(von, bis) {
  const out = [];
  for (let d = von; d <= bis && out.length < 60; d = plus(d, 1)) out.push(d);
  return out;
}

/**
 * eintraege: plantafelEintraege(); mitarbeiter mit abwesenheiten/nachweise;
 * projekte: Array oder Map id → Projekt. Liefert je betroffenem Einsatz
 * { eintrag, tage, projekt, kandidaten[], bester }.
 */
export function vertretungen({ eintraege = [], mitarbeiter = [], projekte = [], fehltId, von, bis, heute = von }) {
  const pMap = projekte instanceof Map ? projekte : new Map((projekte || []).map((p) => [p.id, p]));
  const ab = von > heute ? von : heute;
  const betroffen = eintraege.filter((e) => (e.mitarbeiterIds || []).includes(fehltId) && e.von <= bis && (e.bis || e.von) >= ab)
    .sort((a, b) => `${a.von}${a.zeit || ''}`.localeCompare(`${b.von}${b.zeit || ''}`));
  // Belegung je Person und Tag
  const belegung = new Map();
  for (const e of eintraege) {
    for (const t of tageVon(e.von, e.bis || e.von)) {
      for (const id of e.mitarbeiterIds || []) {
        const k = `${id}|${t}`;
        belegung.set(k, (belegung.get(k) || 0) + 1);
      }
    }
  }
  const aktiv = mitarbeiter.filter((m) => m.id !== fehltId && !m._geloescht && !m.ausgeschieden && !(m.austrittsdatum && m.austrittsdatum < heute));
  return betroffen.map((e) => {
    const tage = tageVon(e.von > ab ? e.von : ab, (e.bis || e.von) < bis ? (e.bis || e.von) : bis);
    const p = e.kiProjektId ? pMap.get(e.kiProjektId) : null;
    const kandidaten = aktiv.filter((m) => !(e.mitarbeiterIds || []).includes(m.id) && !(m.austrittsdatum && m.austrittsdatum < tage[0])).map((m) => {
      const abwesend = tage.map((t) => abwesendAm(m, t)).find(Boolean) || null;
      const belegt = tage.reduce((n, t) => n + (belegung.get(`${m.id}|${t}`) || 0), 0);
      const quali = p ? qualiLuecken(m, p, tage[0]) : [];
      const kennt = !!(p && ((p.mitarbeiterIds || []).includes(m.id) || eintraege.some((x) => x !== e && x.kiProjektId === p.id && (x.mitarbeiterIds || []).includes(m.id))));
      const score = (abwesend ? 1000 : 0) + belegt * 10 + quali.length * 20 - (kennt ? 5 : 0);
      return { id: m.id, name: m.name || [m.vorname, m.nachname].filter(Boolean).join(' ') || 'Mitarbeiter', abwesend: abwesend?.art || '', belegt, frei: !abwesend && belegt === 0, quali, kennt, score };
    }).sort((a, b) => a.score - b.score || a.name.localeCompare(b.name, 'de'));
    const verfuegbar = kandidaten.filter((k) => !k.abwesend);
    return { eintrag: e, tage, projekt: p, kandidaten: verfuegbar, nichtDa: kandidaten.filter((k) => k.abwesend), bester: verfuegbar[0] || null };
  });
}

/** Mail an den Kunden: „statt X kommt Y“ oder „Termin muss verschoben werden“. */
export function kundenInfo(eintrag, { kunde = {}, betrieb = {}, neu = '', modus = 'tausch' } = {}) {
  const anrede = kunde.nachname ? `Guten Tag ${[kunde.anrede, kunde.nachname].filter(Boolean).join(' ')},` : 'Guten Tag,';
  const wann = `${de(eintrag.von)}${eintrag.zeit ? ` um ${eintrag.zeit} Uhr` : ''}`;
  const firma = betrieb.firma || betrieb.name || '';
  const text = modus === 'tausch'
    ? `${anrede}\n\nIhr Termin am ${wann} findet wie geplant statt. Wegen einer Erkrankung im Team kommt ${neu ? `unser Mitarbeiter ${neu}` : 'ein anderer Kollege'} zu Ihnen.\n\nBei Fragen erreichen Sie uns jederzeit.\n\nFreundliche Grüße\n${firma}`
    : `${anrede}\n\nleider müssen wir Ihren Termin am ${wann} wegen einer kurzfristigen Erkrankung im Team verschieben. Wir melden uns schnellstmöglich mit einem neuen Terminvorschlag – gerne können Sie uns auch direkt einen Wunschtermin nennen.\n\nWir bitten um Ihr Verständnis.\n\nFreundliche Grüße\n${firma}`;
  return { an: kunde.email || '', betreff: modus === 'tausch' ? `Ihr Termin am ${de(eintrag.von)}` : `Terminverschiebung ${de(eintrag.von)}`, text };
}
