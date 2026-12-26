// Digitales Berichtsheft (Ausbildungsnachweis) für Azubis: Wochenbericht,
// vorausgefüllt aus den erfassten Zeiten. Der Azubi ergänzt und reicht ein,
// der Ausbilder zeichnet im Büro ab; je Ausbildungsjahr gibt es ein PDF.
// Form und Inhalt legt die zuständige Kammer fest – das hier ist eine Hilfe,
// keine Rechtsberatung.

const txt = (v, max = 3000) => String(v ?? '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
const istDatum = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const tagIso = (d) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
const plusTage = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return tagIso(d); };
const TAG_KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

export const BERICHT_HINWEIS = 'Hilfe für den schriftlichen Ausbildungsnachweis (§ 13 BBiG), keine Rechtsberatung. Form und Umfang legt die zuständige Kammer fest.';
export const BERICHT_STATUS = { eingereicht: 'eingereicht', abgezeichnet: 'abgezeichnet', zurueck: 'zurück an Azubi' };

/** Montag der Woche (ISO-Datum). */
export function montag(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  const wt = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - wt);
  return tagIso(d);
}

/** Kalenderwoche (ISO 8601) eines Datums. */
export function kalenderwoche(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  const wt = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - wt + 3);
  const erster = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d - erster) / 86400000 - 3 + ((erster.getUTCDay() + 6) % 7)) / 7);
}

export const wocheText = (woche) => `KW ${kalenderwoche(woche)} (${woche.slice(8, 10)}.${woche.slice(5, 7)}. – ${plusTage(woche, 4).slice(8, 10)}.${plusTage(woche, 4).slice(5, 7)}.${plusTage(woche, 4).slice(0, 4)})`;

const minuten = (z) => {
  if (Number(z.dauerMinuten) > 0) return Number(z.dauerMinuten);
  const m = (t) => (/^\d{1,2}:\d{2}$/.test(String(t || '')) ? Number(t.split(':')[0]) * 60 + Number(t.split(':')[1]) : null);
  const a = m(z.startzeit || z.von);
  const b = m(z.endzeit || z.bis);
  return a === null || b === null || b <= a ? 0 : b - a - (Number(z.pauseMinuten || z.pause) || 0);
};

/** Vorschlag aus den Zeiten der Woche: je Tag Baustelle/Tätigkeit und Stunden. */
export function berichtEntwurf({ woche, zeiten = [], titel = {} }) {
  const tage = [];
  let summe = 0;
  for (let i = 0; i < 5; i++) {
    const datum = plusTage(woche, i);
    const eigene = zeiten.filter((z) => !z._geloescht && !z.laeuft && z.datum === datum);
    const min = eigene.reduce((n, z) => n + minuten(z), 0);
    summe += min;
    const was = [...new Set(eigene.map((z) => [titel[z.projektId] || '', z.taetigkeit || '', z.notiz || ''].filter(Boolean).join(' – ')).filter(Boolean))];
    if (was.length || min) tage.push(`${TAG_KURZ[new Date(`${datum}T12:00:00Z`).getUTCDay()]}: ${was.join('; ') || 'Arbeit im Betrieb'}${min ? ` (${String(Math.round((min / 60) * 10) / 10).replace('.', ',')} h)` : ''}`);
  }
  return { woche, betrieb: tage.join('\n'), stunden: Math.round((summe / 60) * 10) / 10 };
}

/** Eingereichter Wochenbericht (Mitarbeiter-App → Meldung). */
export function berichtAusEingabe(e = {}) {
  if (!istDatum(e.woche)) throw new Error('Welche Woche?');
  const woche = montag(e.woche);
  const betrieb = txt(e.betrieb);
  if (betrieb.length < 10) throw new Error('Bitte die betrieblichen Tätigkeiten der Woche beschreiben.');
  const stunden = e.stunden === '' || e.stunden == null ? '' : Number(String(e.stunden).replace(',', '.'));
  if (stunden !== '' && (!Number.isFinite(stunden) || stunden < 0 || stunden > 80)) throw new Error('Bitte die Stunden als Zahl angeben.');
  return { woche, betrieb, unterweisung: txt(e.unterweisung, 1500), schule: txt(e.schule, 2000), stunden };
}

/** Bericht aus der Meldung in die Mitarbeiterakte (m.berichtsheft); abgezeichnete Wochen bleiben. */
export function berichtUebernehmen(m, meldung) {
  if (!m || !meldung?.daten?.berichtsheft) return null;
  let b;
  try { b = berichtAusEingabe(meldung.daten.berichtsheft); } catch { return null; }
  const liste = m.berichtsheft || [];
  const alt = liste.find((x) => x.woche === b.woche);
  if (alt?.status === 'abgezeichnet') return null;
  const neu = { ...b, status: 'eingereicht', eingereichtAm: meldung.am || '', meldungId: meldung.id, grund: '' };
  return { ...m, berichtsheft: [...liste.filter((x) => x.woche !== b.woche), neu].sort((x, y) => x.woche.localeCompare(y.woche)) };
}

export function berichtAbzeichnen(m, woche, { name, datum }) {
  if (!txt(name, 80)) throw new Error('Wer zeichnet ab?');
  return { ...m, berichtsheft: (m.berichtsheft || []).map((x) => (x.woche === woche ? { ...x, status: 'abgezeichnet', ausbilder: txt(name, 80), abgezeichnetAm: datum, grund: '' } : x)) };
}

export function berichtZurueck(m, woche, grund) {
  const g = txt(grund, 300);
  if (g.length < 3) throw new Error('Bitte kurz sagen, was fehlt.');
  return { ...m, berichtsheft: (m.berichtsheft || []).map((x) => (x.woche === woche && x.status !== 'abgezeichnet' ? { ...x, status: 'zurueck', grund: g } : x)) };
}

export const istAzubi = (m) => !!(m?.azubi?.aktiv && istDatum(m.azubi.beginn));

/** Ausbildungsjahr (1, 2, …) einer Woche ab Ausbildungsbeginn. */
export function ausbildungsjahr(beginn, woche) {
  if (!istDatum(beginn) || woche < montag(beginn)) return 0;
  const b = new Date(`${beginn}T12:00:00Z`);
  const w = new Date(`${plusTage(woche, 4)}T12:00:00Z`);
  let jahr = w.getUTCFullYear() - b.getUTCFullYear();
  if (w.getUTCMonth() < b.getUTCMonth() || (w.getUTCMonth() === b.getUTCMonth() && w.getUTCDate() < b.getUTCDate())) jahr -= 1;
  return jahr + 1;
}

/** Wochen ohne eingereichten Bericht (ab Beginn, höchstens die letzten 8, ohne laufende Woche). */
export function offeneWochen(m, heute, { max = 8 } = {}) {
  if (!istAzubi(m)) return [];
  const da = new Map((m.berichtsheft || []).map((x) => [x.woche, x]));
  const out = [];
  let w = plusTage(montag(heute), -7);
  const start = montag(m.azubi.beginn);
  while (w >= start && out.length < max) {
    const x = da.get(w);
    if (!x || x.status === 'zurueck') out.push(w);
    w = plusTage(w, -7);
  }
  return out;
}

/** Berichte eines Ausbildungsjahres, nach Woche. */
export function berichteImJahr(m, jahr) {
  return (m.berichtsheft || []).filter((x) => ausbildungsjahr(m.azubi?.beginn, x.woche) === jahr).sort((a, b) => a.woche.localeCompare(b.woche));
}

/** Stand für die Mitarbeiter-App (über den Urlaubsstand gespiegelt). */
export function berichtsheftSpiegel(m) {
  if (!istAzubi(m)) return {};
  return {
    azubi: { beginn: m.azubi.beginn, beruf: txt(m.azubi.beruf, 80) },
    berichte: Object.fromEntries((m.berichtsheft || []).slice(-60).map((x) => [x.woche, { status: x.status, grund: x.grund || '' }])),
  };
}
