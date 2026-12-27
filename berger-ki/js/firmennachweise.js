// Firmennachweise & Ausschreibungsmappe: eigene Nachweise des Betriebs mit
// Ablaufdatum (Gewerbeanmeldung, Handwerksrolle, Installateurverzeichnis,
// Freistellungsbescheinigung § 48b, Unbedenklichkeitsbescheinigungen,
// Betriebshaftpflicht, Zertifikate …), Erinnerung vor Ablauf und Mappe als ZIP
// für Ausschreibung, Generalunternehmer oder Netzbetreiber. Gespeichert im
// Betrieb (betrieb.firmennachweise). Reine Logik (tests/runde16.test.mjs).

export const FN_HINWEIS = 'Welche Nachweise verlangt werden, steht in der jeweiligen Ausschreibung bzw. im Vertrag. Hilfe zur Ablage, keine Rechtsberatung.';
export const FN_ARTEN = {
  gewerbe: { titel: 'Gewerbeanmeldung', monate: 0 },
  handwerksrolle: { titel: 'Eintragung Handwerksrolle (Handwerkskarte)', monate: 0 },
  installateur: { titel: 'Eintrag Installateurverzeichnis (Netzbetreiber)', monate: 0 },
  handelsregister: { titel: 'Handelsregisterauszug', monate: 6 },
  freistellung: { titel: 'Freistellungsbescheinigung § 48b EStG', monate: 0 },
  ub_finanzamt: { titel: 'Unbedenklichkeitsbescheinigung Finanzamt', monate: 6 },
  ub_kasse: { titel: 'Unbedenklichkeitsbescheinigung Krankenkasse(n)', monate: 3 },
  ub_bg: { titel: 'Unbedenklichkeitsbescheinigung Berufsgenossenschaft', monate: 12 },
  haftpflicht: { titel: 'Betriebshaftpflicht (Versicherungsbestätigung)', monate: 12 },
  mindestlohn: { titel: 'Eigenerklärung Mindestlohn / Tariftreue', monate: 12 },
  gewerbezentral: { titel: 'Auszug Gewerbezentralregister', monate: 3 },
  zertifikat: { titel: 'Zertifikat / Qualifikation', monate: 0 },
  referenz: { titel: 'Referenzliste', monate: 0 },
  sonstiges: { titel: 'Sonstiger Nachweis', monate: 0 },
};
export const FN_MAPPEN = {
  ausschreibung: { titel: 'Öffentliche Ausschreibung', arten: ['gewerbe', 'handwerksrolle', 'handelsregister', 'freistellung', 'ub_finanzamt', 'ub_kasse', 'ub_bg', 'haftpflicht', 'gewerbezentral', 'mindestlohn', 'referenz'] },
  gu: { titel: 'Generalunternehmer / Bauträger', arten: ['freistellung', 'ub_finanzamt', 'ub_kasse', 'ub_bg', 'haftpflicht', 'mindestlohn', 'handwerksrolle'] },
  netzbetreiber: { titel: 'Netzbetreiber', arten: ['installateur', 'handwerksrolle', 'zertifikat', 'haftpflicht'] },
  alle: { titel: 'Alle gültigen Nachweise', arten: Object.keys(FN_ARTEN) },
};
export const fnTitel = (n) => (n.art === 'sonstiges' || n.art === 'zertifikat') && n.titel ? n.titel : FN_ARTEN[n.art]?.titel || n.titel || 'Nachweis';

const iso = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? d : '');
const plusMonate = (tag, m) => { const d = new Date(`${tag}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + m); return d.toISOString().slice(0, 10); };
const plusTage = (tag, n) => { const d = new Date(`${tag}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Eintrag aus der Eingabe. Ohne Ablaufdatum wird es aus Ausstellung + übliche Gültigkeit vorgeschlagen. */
export function firmennachweis(e = {}, { id, alt = {} } = {}) {
  const art = FN_ARTEN[e.art] ? e.art : 'sonstiges';
  const ausgestellt = iso(e.ausgestellt);
  let gueltigBis = iso(e.gueltigBis);
  if (!gueltigBis && ausgestellt && FN_ARTEN[art].monate && !e.unbefristet) gueltigBis = plusMonate(ausgestellt, FN_ARTEN[art].monate);
  if (gueltigBis && ausgestellt && gueltigBis < ausgestellt) throw new Error('„Gültig bis“ liegt vor dem Ausstellungsdatum.');
  const titel = String(e.titel || '').trim().slice(0, 120);
  if ((art === 'sonstiges' || art === 'zertifikat') && !titel) throw new Error('Bitte eine Bezeichnung angeben.');
  return {
    ...alt, id: alt.id || id, art, titel,
    aussteller: String(e.aussteller || '').trim().slice(0, 120),
    nummer: String(e.nummer || '').trim().slice(0, 60),
    ausgestellt, gueltigBis: e.unbefristet ? '' : gueltigBis,
    datei: e.datei === undefined ? (alt.datei || null) : e.datei,
  };
}

/** 'ok' | 'bald' | 'abgelaufen' | 'unbefristet' */
export function fnStatus(n, heute, { vorlaufTage = 30 } = {}) {
  if (!n.gueltigBis) return 'unbefristet';
  if (n.gueltigBis < heute) return 'abgelaufen';
  if (n.gueltigBis <= plusTage(heute, vorlaufTage)) return 'bald';
  return 'ok';
}

/** Neuester Nachweis je Art. */
export function aktuelleNachweise(liste = []) {
  const m = new Map();
  for (const n of liste) {
    const key = n.art === 'sonstiges' || n.art === 'zertifikat' ? `${n.art}:${n.titel}` : n.art;
    const alt = m.get(key);
    if (!alt || (n.gueltigBis || '9999') > (alt.gueltigBis || '9999') || (n.ausgestellt || '') > (alt.ausgestellt || '')) m.set(key, n);
  }
  return [...m.values()];
}

/** Warnungen: abgelaufene und bald ablaufende (nur der jeweils neueste je Art). */
export function fnWarnungen(liste = [], heute, opt = {}) {
  return aktuelleNachweise(liste).map((n) => ({ n, status: fnStatus(n, heute, opt) }))
    .filter((x) => x.status === 'abgelaufen' || x.status === 'bald')
    .sort((a, b) => a.n.gueltigBis.localeCompare(b.n.gueltigBis));
}

/**
 * Inhalt einer Mappe: { dabei: [n], fehlend: [art], abgelaufen: [n], ohneDatei: [n] }.
 * Abgelaufene kommen nicht in die Mappe.
 */
export function mappeInhalt(liste = [], mappe = 'ausschreibung', heute) {
  const arten = FN_MAPPEN[mappe]?.arten || FN_MAPPEN.alle.arten;
  const aktuell = aktuelleNachweise(liste).filter((n) => arten.includes(n.art));
  const dabei = [], abgelaufen = [], ohneDatei = [];
  for (const n of aktuell) {
    if (fnStatus(n, heute) === 'abgelaufen') abgelaufen.push(n);
    else if (!n.datei?.url) ohneDatei.push(n);
    else dabei.push(n);
  }
  const vorhanden = new Set([...dabei, ...ohneDatei, ...abgelaufen].map((n) => n.art));
  const fehlend = mappe === 'alle' ? [] : arten.filter((a) => !vorhanden.has(a) && !['sonstiges', 'zertifikat', 'referenz'].includes(a));
  return { dabei, fehlend, abgelaufen, ohneDatei };
}

/** Dateiname in der Mappe. */
export function mappeDateiname(n, i) {
  const ext = (String(n.datei?.name || '').match(/\.([a-z0-9]{2,5})$/i)?.[1] || (n.datei?.mime === 'application/pdf' ? 'pdf' : 'jpg')).toLowerCase();
  const name = fnTitel(n).replace(/[^\wäöüÄÖÜß.-]+/g, '_').replace(/_+/g, '_').slice(0, 60);
  return `${String(i + 1).padStart(2, '0')}_${name}${n.gueltigBis ? `_bis_${n.gueltigBis}` : ''}.${ext}`;
}

/** Inhaltsverzeichnis der Mappe. */
export function mappeLiesmich(inhalt, { betrieb = {}, mappe = 'ausschreibung', heute } = {}) {
  const d = (t) => (t ? t.split('-').reverse().join('.') : '');
  return [
    `Nachweise ${betrieb.firmenname || ''} – ${FN_MAPPEN[mappe]?.titel || ''}`.trim(),
    `Stand: ${d(heute)}`, '',
    ...inhalt.dabei.map((n, i) => `${mappeDateiname(n, i)}  –  ${fnTitel(n)}${n.nummer ? `, Nr. ${n.nummer}` : ''}${n.aussteller ? `, ${n.aussteller}` : ''}${n.gueltigBis ? `, gültig bis ${d(n.gueltigBis)}` : ''}`),
    ...(inhalt.fehlend.length || inhalt.abgelaufen.length || inhalt.ohneDatei.length ? ['', 'Noch nicht enthalten:', ...inhalt.fehlend.map((a) => `- ${FN_ARTEN[a].titel} (fehlt)`), ...inhalt.abgelaufen.map((n) => `- ${fnTitel(n)} (abgelaufen am ${d(n.gueltigBis)})`), ...inhalt.ohneDatei.map((n) => `- ${fnTitel(n)} (keine Datei hinterlegt)`)] : []),
    '', betrieb.firmenname || '', [betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '), betrieb.telefon || '', betrieb.email || '',
  ].join('\r\n').trim();
}
