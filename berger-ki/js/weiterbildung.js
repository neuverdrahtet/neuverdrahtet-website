// Weiterbildungsplan: Schulungen je Mitarbeiter (m.schulungen) mit Termin,
// Kosten, Freistellung und Jahresbudget (betrieb.weiterbildungBudget). Nach
// der Teilnahme landet der Nachweis bei den Qualifikationen (m.nachweise).
// Mitarbeiter sehen ihre Schulungen in der App und können eine wünschen
// (Meldung art 'notiz', daten.schulungWunsch). Reine Logik (tests/runde14.test.mjs).
import { QUALI_ARTEN, nachweis } from './arbeitsschutz.js';

export const SCHULUNG_STATUS = {
  wunsch: { name: 'Wunsch', icon: '💭' },
  geplant: { name: 'geplant', icon: '🗓' },
  angemeldet: { name: 'angemeldet', icon: '✅' },
  erledigt: { name: 'teilgenommen', icon: '🎓' },
  abgesagt: { name: 'abgesagt', icon: '✖' },
};
export const WEITERBILDUNG_HINWEIS = 'Freistellung, Bildungsurlaub und Rückzahlungsklauseln richten sich nach Arbeitsvertrag und Landesrecht – keine Rechtsberatung.';

const text = (v, n = 120) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const zahl = (v) => {
  if (v === undefined || v === null || v === '') return 0;
  const n = Number(String(v).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

/** Arbeitstage zwischen zwei Daten (Mo–Fr, ohne Feiertage). */
export function schulungsTage(von, bis) {
  if (!istDatum(von)) return 0;
  const ende = istDatum(bis) && bis >= von ? bis : von;
  let n = 0;
  for (let d = new Date(`${von}T12:00:00Z`); d.toISOString().slice(0, 10) <= ende; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) n++;
  }
  return n;
}

/** Schulung prüfen (Büro). */
export function schulungAusEingabe(e = {}, { alt = null, id } = {}) {
  const titel = text(e.titel, 120);
  if (!titel) throw new Error('Bitte den Titel der Schulung angeben.');
  const von = istDatum(e.von) ? e.von : '';
  const bis = istDatum(e.bis) ? e.bis : von;
  if (von && bis < von) throw new Error('„bis“ liegt vor „von“.');
  const kosten = zahl(e.kosten);
  const reise = zahl(e.reisekosten);
  if ([kosten, reise].some((n) => Number.isNaN(n) || n < 0)) throw new Error('Kosten bitte als Zahl angeben, z. B. 450,00.');
  const status = SCHULUNG_STATUS[e.status] ? e.status : (alt?.status || 'geplant');
  return {
    ...(alt || {}),
    id: alt?.id || id, titel, anbieter: text(e.anbieter, 120), ort: text(e.ort, 120),
    art: QUALI_ARTEN[e.art] ? e.art : '', von, bis, tage: von ? schulungsTage(von, bis) : 0,
    kosten: cent(kosten), reisekosten: cent(reise), freistellung: e.freistellung === true || e.freistellung === 'ja' || e.freistellung === 'on',
    status, notiz: text(e.notiz, 500), gueltigMonate: Math.max(0, Math.min(120, Math.round(zahl(e.gueltigMonate) || 0))),
  };
}

/** Schulung abschließen: Status „teilgenommen“ und Nachweis bei den Qualifikationen. */
export function schulungAbschliessen(m, schulungId, { datum, gueltigBis = '', idFn = () => '' } = {}) {
  const s = (m.schulungen || []).find((x) => x.id === schulungId);
  if (!s) throw new Error('Schulung nicht gefunden.');
  const tag = istDatum(datum) ? datum : (s.bis || s.von);
  if (!istDatum(tag)) throw new Error('Bitte das Datum der Teilnahme angeben.');
  let bis = istDatum(gueltigBis) ? gueltigBis : '';
  if (!bis && s.gueltigMonate) {
    const d = new Date(`${tag}T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + s.gueltigMonate);
    bis = d.toISOString().slice(0, 10);
  }
  const alterNachweis = (m.nachweise || []).find((n) => n.id === s.nachweisId);
  const n = nachweis({ art: s.art || 'sonstiges', bezeichnung: s.art ? '' : s.titel, datum: tag, gueltigBis: bis, ohneAblauf: !bis && !s.art, notiz: [s.anbieter, s.titel].filter(Boolean).join(' · ') }, { alt: alterNachweis, id: idFn() });
  if (!s.art) n.bezeichnung = s.titel;
  const nachweise = alterNachweis ? m.nachweise.map((x) => (x.id === n.id ? n : x)) : [...(m.nachweise || []), n];
  return { ...m, nachweise, schulungen: m.schulungen.map((x) => (x.id === schulungId ? { ...x, status: 'erledigt', erledigtAm: tag, nachweisId: n.id } : x)) };
}

const imJahr = (s, jahr) => String(s.von || s.erledigtAm || '').startsWith(`${jahr}-`);

/** Jahresübersicht: Kosten, Tage, Budget und Rest (abgesagte und Wünsche zählen nicht). */
export function weiterbildungJahr(mitarbeiter = [], jahr, budget = 0) {
  const je = mitarbeiter.filter((m) => !m._geloescht && !m.ausgeschieden).map((m) => {
    const liste = (m.schulungen || []).filter((s) => imJahr(s, jahr) && !['abgesagt', 'wunsch'].includes(s.status));
    return {
      m, anzahl: liste.length,
      kosten: cent(liste.reduce((n, s) => n + (s.kosten || 0) + (s.reisekosten || 0), 0)),
      tage: liste.reduce((n, s) => n + (s.tage || 0), 0),
      erledigt: liste.filter((s) => s.status === 'erledigt').length,
      wuensche: (m.schulungen || []).filter((s) => s.status === 'wunsch').length,
    };
  });
  const kosten = cent(je.reduce((n, x) => n + x.kosten, 0));
  const b = cent(Number(budget) || 0);
  return { jahr, je, kosten, tage: je.reduce((n, x) => n + x.tage, 0), budget: b, rest: b ? cent(b - kosten) : null, ueber: !!b && kosten > b, wuensche: je.reduce((n, x) => n + x.wuensche, 0) };
}

/** Anstehende Schulungen (nächste `tage`) und offene Wünsche für die Startseite. */
export function schulungAufgaben(mitarbeiter = [], heute, { tage = 14 } = {}) {
  const d = new Date(`${heute}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + tage);
  const bis = d.toISOString().slice(0, 10);
  const liste = [];
  for (const m of mitarbeiter.filter((x) => !x._geloescht && !x.ausgeschieden)) {
    for (const s of m.schulungen || []) {
      if (s.status === 'wunsch') liste.push({ art: 'wunsch', m, s });
      else if (['geplant', 'angemeldet'].includes(s.status) && s.von && s.von >= heute && s.von <= bis) liste.push({ art: 'bald', m, s });
      else if (['geplant', 'angemeldet'].includes(s.status) && (s.bis || s.von) && (s.bis || s.von) < heute) liste.push({ art: 'nachweis', m, s });
    }
  }
  return liste.sort((a, b) => String(a.s.von || '9').localeCompare(String(b.s.von || '9')));
}

/** Spiegel für die Mitarbeiter-App: eigene kommende und offene Schulungen (ohne Kosten). */
export function schulungSpiegel(m, { heute } = {}) {
  const liste = (m?.schulungen || [])
    .filter((s) => s.status === 'wunsch' || (['geplant', 'angemeldet'].includes(s.status) && (!s.bis || s.bis >= heute)) || (s.status === 'erledigt' && String(s.erledigtAm || '') >= `${Number(String(heute).slice(0, 4)) - 1}-01-01`))
    .sort((a, b) => String(a.von || '9').localeCompare(String(b.von || '9')))
    .slice(0, 20)
    .map((s) => ({ id: s.id, titel: s.titel, anbieter: s.anbieter || '', ort: s.ort || '', von: s.von || '', bis: s.bis || '', status: s.status }));
  return liste.length ? { schulungen: liste } : {};
}

/** Wunsch aus der Mitarbeiter-App prüfen (daten.schulungWunsch). */
export function schulungWunsch(e = {}) {
  const titel = text(e.titel, 120);
  if (!titel) throw new Error('Bitte angeben, welche Schulung du dir wünschst.');
  return { titel, anbieter: text(e.anbieter, 120), grund: text(e.grund, 500), zeitraum: text(e.zeitraum, 60) };
}

/** Wunsch in die Akte übernehmen (Büro). */
export function schulungAusWunsch(m, daten, { id, am = '' } = {}) {
  if ((m.schulungen || []).some((s) => s.wunschId === id)) return m;
  const s = {
    id, wunschId: id, titel: text(daten.titel, 120), anbieter: text(daten.anbieter, 120), ort: '', art: '', von: '', bis: '', tage: 0,
    kosten: 0, reisekosten: 0, freistellung: false, status: 'wunsch', notiz: [daten.grund, daten.zeitraum ? `Zeitraum: ${daten.zeitraum}` : ''].filter(Boolean).join(' · ').slice(0, 500),
    gueltigMonate: 0, gewuenschtAm: am,
  };
  return { ...m, schulungen: [...(m.schulungen || []), s].slice(-100) };
}

/** CSV des Weiterbildungsplans eines Jahres. */
export function weiterbildungCsv(mitarbeiter = [], jahr) {
  const q = (v) => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const z = (n) => cent(n).toFixed(2).replace('.', ',');
  const zeilen = [];
  for (const m of mitarbeiter) {
    for (const s of (m.schulungen || []).filter((x) => imJahr(x, jahr) || x.status === 'wunsch')) {
      zeilen.push([m.name || 'Mitarbeiter', s.titel, s.anbieter, s.von, s.bis, s.tage, z(s.kosten), z(s.reisekosten), s.freistellung ? 'ja' : 'nein', SCHULUNG_STATUS[s.status]?.name || s.status]);
    }
  }
  return [['Mitarbeiter', 'Schulung', 'Anbieter', 'von', 'bis', 'Arbeitstage', 'Kosten', 'Reisekosten', 'Freistellung', 'Status'], ...zeilen].map((r) => r.map(q).join(';')).join('\r\n');
}

/** Text der Meldung für die Akte. */
export const schulungWunschText = (w) => `🎓 Schulungswunsch: ${w.titel}${w.anbieter ? ` (${w.anbieter})` : ''}`;
