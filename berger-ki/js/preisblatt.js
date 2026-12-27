// Preisblatt für Kunden: Stundensätze, Anfahrtszonen, Zuschläge für
// Notdienst/Abend/Wochenende und Pauschalen als PDF – für Hausverwaltungen,
// Gewerbekunden und als Anhang zum Angebot. Werte kommen aus den
// Einstellungen (Stundensatz, Anfahrtszonen, Notdienst) und dem Preisblatt
// selbst (betrieb.preisblatt). Reine Logik (tests/runde19.test.mjs).
import { notdienstEinstellungen } from './notdienst.js';

export const PB_STANDARD = {
  saetze: [
    { name: 'Elektroniker/in (Geselle)', faktor: 1 },
    { name: 'Meister/in, Techniker/in', faktor: 1.15 },
    { name: 'Helfer/in, Auszubildende', faktor: 0.65 },
  ],
  pauschalen: [
    { name: 'Sicherheitscheck Wohnung (bis 3 Zimmer)', preis: 149, einheit: 'pauschal' },
    { name: 'Prüfung ortsveränderlicher Geräte (DGUV V3)', preis: 4.9, einheit: 'je Gerät' },
  ],
  takt: 15,
  mindest: 30,
  material: 'Material nach Verbrauch zum aktuellen Listenpreis.',
  hinweis: '',
  brutto: false,
};

const zahl = (v) => {
  const n = Number(String(v ?? '').replace(/\./g, (m, i, s) => (s.includes(',') ? '' : m)).replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};
const txt = (s, n = 120) => String(s ?? '').trim().slice(0, n);
const rund = (n) => Math.round(n * 100) / 100;

/** Gespeichertes Preisblatt mit Standardwerten. */
export function preisblattEinstellungen(betrieb = {}) {
  const e = betrieb.preisblatt || {};
  const st = Number(betrieb.stundensatz) || 0;
  const saetze = (Array.isArray(e.saetze) && e.saetze.length ? e.saetze : PB_STANDARD.saetze.map((x) => ({ name: x.name, preis: rund(st * x.faktor) })))
    .filter((x) => x.name);
  return {
    saetze, pauschalen: Array.isArray(e.pauschalen) ? e.pauschalen : PB_STANDARD.pauschalen,
    takt: Number(e.takt ?? PB_STANDARD.takt) || 0, mindest: Number(e.mindest ?? PB_STANDARD.mindest) || 0,
    material: e.material ?? PB_STANDARD.material, hinweis: e.hinweis || '', brutto: !!e.brutto, gueltigAb: e.gueltigAb || '',
  };
}

/** Formular → Preisblatt (wirft bei ungültigen Zahlen). */
export function preisblattAusEingabe(d = {}) {
  const zeilen = (praefix, mitEinheit) => {
    const out = [];
    for (let i = 0; i < 20; i++) {
      const name = txt(d[`${praefix}name${i}`]);
      const roh = d[`${praefix}preis${i}`];
      if (!name && (roh === undefined || roh === '')) continue;
      if (!name) throw new Error('Bitte jeder Zeile eine Bezeichnung geben.');
      const preis = zahl(roh);
      if (!(preis >= 0)) throw new Error(`Preis für „${name}“ fehlt.`);
      out.push({ name, preis: rund(preis), ...(mitEinheit ? { einheit: txt(d[`${praefix}einheit${i}`], 30) || 'pauschal' } : {}) });
    }
    return out;
  };
  const saetze = zeilen('s', false);
  if (!saetze.length) throw new Error('Mindestens einen Stundensatz angeben.');
  const takt = zahl(d.takt || 0);
  const mindest = zahl(d.mindest || 0);
  if (!(takt >= 0 && takt <= 60) || !(mindest >= 0 && mindest <= 240)) throw new Error('Abrechnungstakt 0–60 Min., Mindestzeit 0–240 Min.');
  return { saetze, pauschalen: zeilen('p', true), takt, mindest, material: txt(d.material, 300), hinweis: txt(d.hinweis, 600), brutto: !!d.brutto, gueltigAb: /^\d{4}-\d{2}-\d{2}$/.test(d.gueltigAb || '') ? d.gueltigAb : '' };
}

const eur = (n) => `${rund(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

/** Abschnitte fürs PDF (Tabellen) und der Fußtext zur Steuer. */
export function preisblattAbschnitte(betrieb = {}, { pb = preisblattEinstellungen(betrieb) } = {}) {
  const ku = !!betrieb.kleinunternehmer;
  const satz = Number(betrieb.steuersatz ?? 19);
  const preis = (n) => eur(pb.brutto && !ku ? n * (1 + satz / 100) : n);
  const zusatz = ku ? '' : pb.brutto ? ` inkl. ${satz} % USt.` : ' zzgl. USt.';
  const nd = notdienstEinstellungen(betrieb.notdienst || {});
  const z = betrieb.anfahrtZonen;
  const abschnitte = [
    { titel: 'Stundensätze', kopf: ['Leistung', `je Stunde${zusatz}`], zeilen: pb.saetze.map((s) => [s.name, preis(s.preis)]) },
  ];
  if (z?.zonen?.length) {
    let von = 0;
    abschnitte.push({ titel: 'Anfahrt', kopf: ['Entfernung (Straßenkilometer ab Betrieb)', `je Einsatz${zusatz}`], zeilen: [
      ...z.zonen.map((x) => { const r = [`${von ? `über ${von} ` : ''}bis ${x.bisKm} km`, preis(x.preis)]; von = x.bisKm; return r; }),
      ...(Number(z.jeKm) > 0 ? [[`über ${von} km: letzte Zone plus je weiterem km`, preis(z.jeKm)]] : []),
    ] });
  }
  abschnitte.push({ titel: 'Zuschläge auf den Stundensatz', kopf: ['Wann', 'Zuschlag'], zeilen: [
    [`werktags außerhalb ${nd.von}–${nd.bis} Uhr`, `${nd.zuschlagNacht} %`],
    ['Samstag, Sonntag', `${nd.zuschlagWochenende} %`],
    ['gesetzliche Feiertage', `${nd.zuschlagFeiertag} %`],
  ] });
  if (pb.pauschalen.length) abschnitte.push({ titel: 'Pauschalen', kopf: ['Leistung', 'Einheit', `Preis${zusatz}`], zeilen: pb.pauschalen.map((x) => [x.name, x.einheit || 'pauschal', preis(x.preis)]) });
  const regeln = [
    pb.takt ? `Abrechnung im ${pb.takt}-Minuten-Takt` : '',
    pb.mindest ? `Mindestberechnung ${pb.mindest} Minuten je Einsatz` : '',
    pb.material,
    ku ? 'Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.' : '',
    pb.hinweis,
  ].filter(Boolean);
  return { abschnitte, regeln, titel: 'Preisblatt', untertitel: `${pb.gueltigAb ? `Gültig ab ${pb.gueltigAb.split('-').reverse().join('.')}` : `Stand ${new Date().toLocaleDateString('de-DE')}`}${zusatz ? ` · Preise${zusatz}` : ''}` };
}
