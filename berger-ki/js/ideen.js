// Ideenbox: Verbesserungsvorschläge aus der Mitarbeiter-App.
// Das Büro bewertet (Status, Antwort, Prämie); der Mitarbeiter sieht das Ergebnis.

export const IDEE_KATEGORIEN = [['ablauf', 'Abläufe'], ['werkzeug', 'Werkzeug & Material'], ['sicherheit', 'Sicherheit'], ['kunde', 'Kunden'], ['fahrzeug', 'Fahrzeuge'], ['app', 'App'], ['sonstiges', 'Sonstiges']];
export const IDEE_ICON = { ablauf: '🔄', werkzeug: '🧰', sicherheit: '🦺', kunde: '🤝', fahrzeug: '🚐', app: '📱', sonstiges: '💡' };
export const IDEE_STATUS = [['neu', 'neu'], ['geprueft', 'wird geprüft'], ['umgesetzt', 'umgesetzt'], ['abgelehnt', 'nicht umgesetzt']];
export const IDEE_STATUS_NAME = Object.fromEntries(IDEE_STATUS);
export const IDEE_HINWEIS = 'Prämien für Verbesserungsvorschläge sind in der Regel lohnsteuer- und sozialversicherungspflichtig – bitte über die Lohnabrechnung zahlen (keine Steuerberatung).';

const text = (v, n = 200) => String(v ?? '').trim().slice(0, n);

export function ideeAusEingabe(e) {
  const kategorie = IDEE_KATEGORIEN.some(([k]) => k === e?.kategorie) ? e.kategorie : 'sonstiges';
  const titel = text(e?.titel, 100);
  const t = text(e?.text, 1500);
  if (titel.length < 3) throw new Error('Bitte der Idee einen kurzen Titel geben.');
  if (t.length < 10) throw new Error('Bitte die Idee in ein, zwei Sätzen beschreiben.');
  return { kategorie, titel, text: t };
}
export const ideeText = (i) => `💡 Idee: ${i.titel}`;

export function ideeUebernehmen(m, meldung) {
  const i = meldung?.daten?.idee;
  if (!m || !i || (m.ideen || []).some((x) => x.id === meldung.id)) return null;
  return { ...m, ideen: [...(m.ideen || []), { id: meldung.id, ...i, am: String(meldung.am).slice(0, 10), status: 'neu', antwort: '', praemie: 0 }].slice(-100) };
}

export function ideeBewerten(m, id, { status, antwort, praemie }, { heute, wer = '' }) {
  const alt = (m.ideen || []).find((x) => x.id === id);
  if (!alt) throw new Error('Idee nicht gefunden.');
  const st = IDEE_STATUS_NAME[status] ? status : alt.status;
  const p = praemie === undefined || praemie === '' ? 0 : Math.round(Number(String(praemie).replace(',', '.')) * 100) / 100;
  if (!Number.isFinite(p) || p < 0 || p > 10000) throw new Error('Prämie bitte als Betrag angeben.');
  if (st === 'abgelehnt' && !text(antwort)) throw new Error('Bitte kurz begründen – der Mitarbeiter sieht die Antwort.');
  const neu = { ...alt, status: st, antwort: text(antwort, 600), praemie: st === 'umgesetzt' ? p : 0, bewertetAm: heute, bewertetVon: text(wer, 80) };
  return { ...m, ideen: m.ideen.map((x) => (x.id === id ? neu : x)) };
}

/** Alle Ideen über alle Mitarbeiter: [{ i, m }], neue zuerst. */
export function alleIdeen(mitarbeiter = []) {
  const rang = { neu: 0, geprueft: 1, umgesetzt: 2, abgelehnt: 3 };
  return mitarbeiter.flatMap((m) => (m.ideen || []).map((i) => ({ i, m })))
    .sort((a, b) => (rang[a.i.status] ?? 9) - (rang[b.i.status] ?? 9) || String(b.i.am).localeCompare(String(a.i.am)));
}

export function ideenStatistik(mitarbeiter = [], jahr) {
  const liste = alleIdeen(mitarbeiter).filter((x) => !jahr || String(x.i.am).startsWith(String(jahr)));
  return {
    gesamt: liste.length,
    umgesetzt: liste.filter((x) => x.i.status === 'umgesetzt').length,
    neu: liste.filter((x) => x.i.status === 'neu').length,
    praemien: Math.round(liste.reduce((n, x) => n + (Number(x.i.praemie) || 0), 0) * 100) / 100,
  };
}

/** Für die Mitarbeiter-App: eigene Ideen mit Status und Antwort. */
export function ideenSpiegel(m) {
  const out = {};
  for (const i of (m?.ideen || []).slice(-30)) out[i.id] = { titel: i.titel, kategorie: i.kategorie, am: i.am, status: i.status, antwort: i.antwort || '', praemie: i.praemie || 0 };
  return { ideen: out };
}
