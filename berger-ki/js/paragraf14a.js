// Steuerbare Verbrauchseinrichtungen nach § 14a EnWG (Wallbox, Wärmepumpe,
// Klimaanlage, Speicher über 4,2 kW, Inbetriebnahme ab 2024): Checkliste für
// den Elektriker und Infoblatt für den Kunden zu den Netzentgelt-Modulen.
// Reine Logik (tests/runde21.test.mjs). Keine Rechtsberatung.
import { erkenneAnlagen, leistungAusText } from './netzanmeldung.js';

export const P14A_SCHWELLE = 4.2;
export const P14A_AB = '2024-01-01';
export const P14A_HINWEIS = 'Stand der Festlegungen der Bundesnetzagentur (2023/2024). Maßgeblich sind die Vorgaben und Preisblätter des Netzbetreibers. Keine Rechtsberatung.';

export const P14A_ARTEN = {
  wallbox: { titel: 'Wallbox / Ladepunkt (nicht öffentlich)', icon: '🔌' },
  waermepumpe: { titel: 'Wärmepumpe (Heizung)', icon: '♨️' },
  klima: { titel: 'Klimaanlage (Raumkühlung)', icon: '❄️' },
  speicher: { titel: 'Stromspeicher (Bezug aus dem Netz)', icon: '🔋' },
};

export const P14A_MODULE = {
  1: { titel: 'Modul 1 – pauschale Reduzierung', text: 'Der Netzbetreiber gewährt eine jährliche pauschale Reduzierung des Netzentgelts. Kein zusätzlicher Zähler nötig. Die Höhe steht im Preisblatt des Netzbetreibers.' },
  2: { titel: 'Modul 2 – reduzierter Arbeitspreis', text: 'Das Netzentgelt (Arbeitspreis) für den Strom der steuerbaren Geräte sinkt um 60 %. Dafür ist ein eigener Zählpunkt (zweiter Zähler) nötig. Lohnt sich vor allem bei hohem Verbrauch, z. B. Wärmepumpe.' },
  3: { titel: 'Modul 3 – zeitvariables Netzentgelt (Zusatz zu Modul 1)', text: 'Seit April 2025 zusätzlich wählbar: günstigere Netzentgelte zu bestimmten Tageszeiten, teurere zu Spitzenzeiten. Setzt ein intelligentes Messsystem (Smart Meter) voraus.' },
};

export const P14A_CHECKS = [
  { id: 'anmeldung', titel: 'Beim Netzbetreiber als steuerbare Verbrauchseinrichtung angemeldet' },
  { id: 'modul', titel: 'Modul mit dem Kunden gewählt und dem Netzbetreiber mitgeteilt' },
  { id: 'zaehlerplatz', titel: 'Platz im Zählerschrank für Steuerungseinrichtung / Steuerbox vorgesehen' },
  { id: 'schnittstelle', titel: 'Gerät hat Steuereingang (Relais, EEBus, Modbus o. ä.) und ist angeschlossen' },
  { id: 'steuerleitung', titel: 'Steuer-/Kommunikationsleitung vom Zählerplatz zum Gerät bzw. Energiemanagement' },
  { id: 'zaehler2', titel: 'Bei Modul 2: separater Zähler gesetzt', nurModul: 2 },
  { id: 'ems', titel: 'Bei mehreren Geräten: Energiemanagement (EMS) eingerichtet', nurMehrere: true },
  { id: 'msb', titel: 'Messstellenbetreiber / Smart Meter beauftragt', nurModul: 3 },
  { id: 'kundeinfo', titel: 'Kunde informiert, Infoblatt übergeben' },
];

const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const kw = (v) => { if (String(v ?? '').trim() === '') return ''; const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : ''; };

/** Vorschlag aus Titel/Beschreibung/Positionen des Auftrags. */
export function p14aVorschlag(p = {}) {
  const typen = erkenneAnlagen(p);
  const pos = (p.angebot?.positionen || p.ergebnis?.positionen || []);
  const text = [p.titel, p.beschreibung, ...pos.map((x) => x.bezeichnung)].join(' ');
  const geraete = [];
  const leistung = (re) => { const z = pos.find((x) => re.test(x.bezeichnung || '')); return leistungAusText(z?.bezeichnung || '') || ''; };
  if (typen.includes('wallbox')) geraete.push({ art: 'wallbox', kw: leistung(/wallbox|lade/i) || 11 });
  if (typen.includes('waermepumpe')) geraete.push({ art: 'waermepumpe', kw: leistung(/w(ä|ae)rmepumpe/i) });
  if (/klima/i.test(text)) geraete.push({ art: 'klima', kw: leistung(/klima/i) });
  if (typen.includes('speicher')) geraete.push({ art: 'speicher', kw: leistung(/speicher/i) });
  return geraete;
}

export const p14aRelevant = (p) => !!(p?.paragraf14a || p14aVorschlag(p).length);

export function p14aAusEingabe(d = {}, { alt = null } = {}) {
  const geraete = [];
  for (const art of Object.keys(P14A_ARTEN)) {
    if (!(d[`g_${art}`] === true || d[`g_${art}`] === 'on')) continue;
    geraete.push({ art, kw: kw(d[`kw_${art}`]) });
  }
  const checks = {};
  for (const c of P14A_CHECKS) if (d[`c_${c.id}`] === true || d[`c_${c.id}`] === 'on') checks[c.id] = true;
  return {
    ...(alt || {}), geraete, inbetriebnahme: istDatum(d.inbetriebnahme) ? d.inbetriebnahme : '', modul: ['1', '2', '3'].includes(String(d.modul)) ? Number(d.modul) : 0,
    netzbetreiber: String(d.netzbetreiber || '').trim().slice(0, 120), checks, notiz: String(d.notiz || '').trim().slice(0, 500),
  };
}

/** Welche Geräte fallen unter § 14a, welche Checks gelten? */
export function p14aStand(s = {}) {
  const neu = !s.inbetriebnahme || s.inbetriebnahme >= P14A_AB;
  const geraete = (s.geraete || []).map((g) => ({ ...g, titel: P14A_ARTEN[g.art]?.titel || g.art, pflicht: neu && (g.kw === '' || Number(g.kw) > P14A_SCHWELLE), unklar: g.kw === '' }));
  const pflichtig = geraete.filter((g) => g.pflicht);
  const mehrere = pflichtig.length > 1;
  const checks = P14A_CHECKS.filter((c) => (!c.nurModul || c.nurModul === s.modul) && (!c.nurMehrere || mehrere)).map((c) => ({ ...c, erledigt: !!s.checks?.[c.id] }));
  const hinweise = [];
  if (!neu) hinweise.push('Inbetriebnahme vor 2024: Bestandsanlage – alte Regeln gelten weiter (Übergangsfristen beachten), Wechsel ins neue Modell möglich.');
  if (geraete.some((g) => g.unklar)) hinweise.push('Leistung fehlt – Geräte über 4,2 kW fallen unter § 14a.');
  if (pflichtig.some((g) => ['waermepumpe', 'klima'].includes(g.art) && Number(g.kw) > 11)) hinweise.push('Wärmepumpe/Klimaanlage über 11 kW: abweichende Mindestleistung bei Steuerung – Vorgaben des Netzbetreibers prüfen.');
  if (mehrere) hinweise.push('Mehrere steuerbare Geräte: Steuerung möglichst über ein Energiemanagement; der Netzbetreiber nennt die gemeinsame Mindestleistung.');
  if (pflichtig.length && !s.modul) hinweise.push('Noch kein Modul gewählt – ohne Wahl gilt beim Netzbetreiber meist Modul 1.');
  return { neu, geraete, pflichtig, mehrere, checks, offen: checks.filter((c) => !c.erledigt).length, hinweise };
}

/** Infoblatt für den Kunden (Abschnitte für berichtPdf). */
export function p14aKundenblatt(s = {}, { kundeName = '' } = {}) {
  const st = p14aStand(s);
  const abschnitte = [
    { titel: 'Ihre Geräte', kopf: ['Gerät', 'Leistung', 'Steuerbar nach § 14a'], zeilen: st.geraete.map((g) => [g.titel, g.kw === '' ? '–' : `${String(g.kw).replace('.', ',')} kW`, g.pflicht ? 'ja' : 'nein']) },
    { titel: 'Die Module zur Wahl', kopf: ['Modul', 'Was bedeutet das?'], zeilen: Object.entries(P14A_MODULE).map(([n, m]) => [`${m.titel}${Number(n) === s.modul ? ' (gewählt)' : ''}`, m.text]) },
  ];
  const texte = [
    `${kundeName ? `${kundeName}: ` : ''}Seit 2024 neu angeschlossene Wallboxen, Wärmepumpen, Klimaanlagen und Stromspeicher mit mehr als 4,2 kW darf der Netzbetreiber bei drohender Überlastung des Netzes vorübergehend in der Leistung begrenzen („dimmen“) – nie ganz abschalten.`,
    'Es bleibt immer eine Mindestleistung von 4,2 kW je Gerät: Laden und Heizen sind weiter möglich, nur langsamer.',
    'Im Gegenzug zahlen Sie weniger Netzentgelt. Wie viel genau, steht im Preisblatt Ihres Netzbetreibers.',
    'Für die Steuerung wird im Zählerschrank eine Steuerungseinrichtung des Netzbetreibers bzw. Messstellenbetreibers gesetzt. Wir bereiten Platz und Leitungen vor.',
    ...(st.mehrere ? ['Bei mehreren Geräten übernimmt ein Energiemanagement die Aufteilung der verfügbaren Leistung.'] : []),
  ];
  return { abschnitte, texte };
}
