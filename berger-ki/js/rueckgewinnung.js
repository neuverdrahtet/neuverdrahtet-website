// Kunden zurückgewinnen: Kunden ohne Auftrag seit einer wählbaren Zeit,
// sortiert nach früherem Umsatz und Alter der Anlagen, mit passendem Anlass,
// Mailvorschlag und Vermerk. Die Werbeeinwilligung (§ 7 UWG) wird beachtet.
// Reine Logik (tests/runde15.test.mjs). Keine Rechtsberatung.

import { alleRechnungsbelege, briefAnrede } from './logik.js';

export const RG_MONATE = 24;
export const RG_PAUSE_TAGE = 180; // nach einem Anschreiben so lange Ruhe
export const RG_HINWEIS = 'Werbe-Mails nur mit Einwilligung oder an Bestandskunden mit Hinweis auf das Widerspruchsrecht (§ 7 Abs. 3 UWG). Ohne Einwilligung lieber anrufen oder einen Brief schicken – keine Rechtsberatung.';

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const jahreSeit = (d, heute) => (d ? (Date.parse(`${heute}T12:00:00Z`) - Date.parse(`${d}T12:00:00Z`)) / (365.25 * 86400000) : 0);
const monateSeit = (d, heute) => (d ? Math.floor(jahreSeit(d, heute) * 12) : 999);
const datum = (v) => String(v || '').slice(0, 10);
const kName = (k) => [k?.firma, [k?.vorname, k?.nachname].filter(Boolean).join(' ')].filter(Boolean).join(' – ') || 'Kunde';

/** Anlässe aus den Anlagen und der Auftragshistorie. */
export function rueckgewinnAnlaesse(kunde, { projekte = [], heute } = {}) {
  const anl = (kunde.anlagen || []).filter((a) => a.aktiv !== false);
  const liste = [];
  const alter = (a) => jahreSeit(a.inbetrieb, heute);
  for (const a of anl) {
    if (!a.inbetrieb) continue;
    if (a.typ === 'rauchmelder' && alter(a) >= 9.5) liste.push({ typ: 'rauchmelder', gewicht: 3, text: `Rauchwarnmelder von ${a.inbetrieb.slice(0, 4)} – nach etwa 10 Jahren sollten sie getauscht werden.` });
    if (a.typ === 'verteilung' && alter(a) >= 25) liste.push({ typ: 'verteilung', gewicht: 3, text: `Zählerschrank/Verteilung von ${a.inbetrieb.slice(0, 4)} – Modernisierung (FI-Schutz, Überspannungsschutz, Platz für Wallbox/PV) anbieten.` });
    if (a.typ === 'pv' && alter(a) >= 8) liste.push({ typ: 'pv', gewicht: 2, text: `PV-Anlage von ${a.inbetrieb.slice(0, 4)} – Speicher nachrüsten oder Wechselrichter prüfen lassen.` });
    if (a.typ === 'wallbox' && alter(a) >= 8) liste.push({ typ: 'wallbox', gewicht: 1, text: `Wallbox von ${a.inbetrieb.slice(0, 4)} – Prüfung oder neue, steuerbare Ladestation anbieten.` });
    if (a.typ === 'sprechanlage' && alter(a) >= 15) liste.push({ typ: 'sprechanlage', gewicht: 1, text: `Sprechanlage von ${a.inbetrieb.slice(0, 4)} – Video-Sprechanlage anbieten.` });
  }
  const typen = new Set(anl.map((a) => a.typ));
  if (typen.has('pv') && !typen.has('wallbox')) liste.push({ typ: 'wallbox', gewicht: 2, text: 'PV-Anlage ohne Wallbox – Laden mit eigenem Solarstrom anbieten.' });
  if (typen.has('pv') && !typen.has('speicher') && !liste.some((x) => x.typ === 'pv')) liste.push({ typ: 'speicher', gewicht: 1, text: 'PV-Anlage ohne Speicher – Batteriespeicher anbieten.' });
  const letzter = letzterAuftrag(kunde.id, projekte);
  if (letzter && jahreSeit(letzter, heute) >= 4) liste.push({ typ: 'sicherheit', gewicht: 1, text: 'Letzter Auftrag liegt über 4 Jahre zurück – Sicherheitscheck der Elektroanlage anbieten.' });
  if (!liste.length) liste.push({ typ: 'allgemein', gewicht: 0, text: 'Länger nichts gehört – kurz nachfragen, ob etwas ansteht.' });
  return liste.sort((a, b) => b.gewicht - a.gewicht);
}

/** Datum des letzten Auftrags (Rechnung, angenommenes Angebot oder Anlage des Projekts). */
export function letzterAuftrag(kundeId, projekte = []) {
  let letzter = '';
  for (const p of projekte) {
    if (p._geloescht || p.kundeId !== kundeId) continue;
    const auftrag = p.rechnung || (p.abschlaege || []).length || ['angenommen', 'berechnet', 'bezahlt', 'abgeschlossen'].includes(p.status) || p.angebot?.unterschrift;
    if (!auftrag) continue;
    const d = datum(p.rechnung?.datum || p.angebot?.unterschrift?.am || p.angebot?.datum || p.aktualisiertAm || p.erstelltAm);
    if (d > letzter) letzter = d;
  }
  return letzter;
}

/** Darf eine Werbe-Mail raus? */
export function werbungErlaubt(kunde, { hatteAuftrag = true } = {}) {
  if (!kunde?.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(kunde.email).trim())) return { mail: false, grund: 'keine E-Mail-Adresse' };
  if (kunde.werbung === 'widerspruch') return { mail: false, grund: 'hat Werbung widersprochen' };
  if (kunde.werbung === 'einwilligung') return { mail: true, grund: 'Einwilligung liegt vor' };
  if (kunde.werbung === 'bestandskunde' && hatteAuftrag) return { mail: true, grund: 'Bestandskunde mit Hinweis auf Widerspruchsrecht' };
  return { mail: false, grund: 'keine Werbe-Einwilligung erfasst' };
}

/**
 * Liste der Kunden ohne Auftrag seit `monate`, sortiert nach Punktzahl
 * (Umsatz und Anlässe). Kürzlich angeschriebene stehen am Ende.
 */
export function kundenRueckgewinnung({ kunden = [], projekte = [], heute, monate = RG_MONATE, minUmsatz = 0 } = {}) {
  const umsatz = {};
  for (const r of alleRechnungsbelege(projekte.filter((p) => !p._geloescht))) {
    const id = r.projekt.kundeId;
    if (id) umsatz[id] = cent((umsatz[id] || 0) + (Number(r.netto) || 0));
  }
  const pauseBis = (k) => (k.rueckgewinnung?.am ? new Date(Date.parse(`${datum(k.rueckgewinnung.am)}T12:00:00Z`) + RG_PAUSE_TAGE * 86400000).toISOString().slice(0, 10) : '');
  return kunden
    .filter((k) => !k._geloescht && !k.inaktiv && k.rueckgewinnung?.art !== 'kein')
    .map((k) => {
      const letzter = letzterAuftrag(k.id, projekte);
      if (!letzter) return null;
      const seit = monateSeit(letzter, heute);
      if (seit < monate) return null;
      const u = umsatz[k.id] || 0;
      if (u < minUmsatz) return null;
      const laufend = projekte.some((p) => !p._geloescht && p.kundeId === k.id && ['entwurf', 'angebot', 'gesendet', 'angenommen'].includes(p.status) && datum(p.aktualisiertAm || p.erstelltAm) >= letzter);
      if (laufend) return null;
      const anlaesse = rueckgewinnAnlaesse(k, { projekte, heute });
      const pause = pauseBis(k);
      const punkte = Math.round(Math.log10(1 + u) * 10 + anlaesse.reduce((s, a) => s + a.gewicht * 3, 0));
      return { kunde: k, name: kName(k), letzterAuftrag: letzter, monateSeit: seit, umsatz: u, anlaesse, werbung: werbungErlaubt(k), punkte, pausiertBis: pause && pause > heute ? pause : '' };
    })
    .filter(Boolean)
    .sort((a, b) => (a.pausiertBis ? 1 : 0) - (b.pausiertBis ? 1 : 0) || b.punkte - a.punkte || b.umsatz - a.umsatz);
}

/** Mailvorschlag für einen Anlass. */
export function rueckgewinnMail({ kunde = {}, anlass, betrieb = {} }) {
  const thema = {
    rauchmelder: ['Ihre Rauchwarnmelder', 'Rauchwarnmelder halten nicht ewig: Nach etwa zehn Jahren lässt die Sensorik nach, und viele Hersteller empfehlen den Austausch. Ihre Melder sind inzwischen in diesem Alter. Gern tauschen wir sie aus – auf Wunsch mit Funkvernetzung.'],
    verteilung: ['Ihr Zählerschrank', 'Ihr Zählerschrank ist schon einige Jahre alt. Heute gehören FI-Schutzschalter für alle Stromkreise und ein Überspannungsschutz dazu, und für Wallbox, Wärmepumpe oder PV braucht es oft Platz und Leistung. Wir schauen uns das gern unverbindlich an.'],
    pv: ['Ihre PV-Anlage', 'Ihre PV-Anlage läuft jetzt seit einigen Jahren. Mit einem Batteriespeicher nutzen Sie mehr von Ihrem Solarstrom selbst. Gern prüfen wir auch den Wechselrichter.'],
    speicher: ['Mehr aus Ihrem Solarstrom', 'Mit einem Batteriespeicher nutzen Sie Ihren Solarstrom auch abends. Wir rechnen Ihnen gern aus, was sich bei Ihnen lohnt.'],
    wallbox: ['Laden mit eigenem Strom', 'Mit einer Wallbox laden Sie Ihr Elektroauto sicher zu Hause – mit Ihrer PV-Anlage sogar mit eigenem Solarstrom. Wir beraten Sie gern.'],
    sprechanlage: ['Ihre Sprechanlage', 'Ihre Sprechanlage ist schon etwas älter. Eine Video-Sprechanlage zeigt Ihnen, wer vor der Tür steht – auch auf dem Handy. Gern machen wir Ihnen ein Angebot.'],
    sicherheit: ['Sicherheitscheck Ihrer Elektroanlage', 'Unser letzter Auftrag bei Ihnen liegt schon einige Jahre zurück. Elektroanlagen sollten regelmäßig geprüft werden – gern machen wir einen Sicherheitscheck und sagen Ihnen, ob alles in Ordnung ist.'],
    allgemein: ['Wir sind weiter für Sie da', 'wir haben länger nichts voneinander gehört und wollten kurz nachfragen, ob bei Ihnen etwas ansteht – von der Steckdose bis zur Wallbox.'],
  }[anlass?.typ] || ['Wir sind weiter für Sie da', 'wir wollten kurz nachfragen, ob bei Ihnen etwas ansteht.'];
  const anrede = briefAnrede(kunde);
  const text = [
    `${anrede},`,
    '',
    thema[1].charAt(0).toUpperCase() + thema[1].slice(1),
    '',
    'Melden Sie sich einfach per Mail oder Telefon, dann vereinbaren wir einen Termin.',
    '',
    'Freundliche Grüße',
    betrieb.inhaber || '',
    betrieb.firmenname || '',
    betrieb.telefon || '',
    '',
    'Sie möchten keine solchen Hinweise mehr? Eine kurze Antwort genügt.',
  ].filter((z, i, l) => z !== '' || l[i - 1] !== '').join('\n').trim();
  return { an: String(kunde.email || '').trim(), betreff: `${thema[0]} – ${betrieb.firmenname || 'Ihr Elektriker'}`, text };
}

/** Vermerk im Kunden (Pause und Anlass). */
export function rueckgewinnVermerk(kunde, { am, art, anlass = '' }) {
  return { ...kunde, rueckgewinnung: { am: String(am || '').slice(0, 30), art: String(art || '').slice(0, 20), anlass: String(anlass || '').slice(0, 40) } };
}
