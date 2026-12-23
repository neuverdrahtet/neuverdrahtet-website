// Projektmappe: Übergabe-Dokumentation als ein PDF (Deckblatt, Leistungen,
// Fotos, Protokolle, Pläne, Gewährleistung). Hier nur die reine Logik –
// welche Teile es gibt und was in der Leistungsübersicht steht.
import { mitVariantenWahl, VARIANTEN, anzeigeTitel, aufmassPositionen } from './logik.js';
import { projektMengenAbgleich } from './mengenabgleich.js';

const datumText = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || '') ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

/**
 * Ausgeführte Leistungen ohne Preise: aus der (Schluss-)Rechnung, sonst aus
 * dem beauftragten Angebot (mit gewählten Bedarfs-/Alternativpositionen)
 * und beauftragten Nachträgen.
 */
export function mappeLeistungen(p) {
  let positionen;
  let quelle;
  if ((p?.rechnung?.positionen || []).length) {
    positionen = p.rechnung.positionen;
    quelle = `Rechnung ${p.rechnung.nummer || ''}`.trim();
  } else {
    const a = p?.angebot || {};
    const basis = (a.unterschrift && a.positionen) || p?.ergebnis?.positionen || [];
    try { positionen = mitVariantenWahl(basis, a.wahl || []); } catch { positionen = basis.filter((x) => !VARIANTEN[x.variante]); }
    for (const n of p?.nachtraege || []) if (n.status === 'angenommen') positionen = [...positionen, ...(n.positionen || [])];
    quelle = a.nummer ? `Angebot ${a.nummer}` : 'Angebot';
  }
  const zeilen = (positionen || [])
    .filter((x) => !VARIANTEN[x.variante] && String(x.bezeichnung || x.text || '').trim())
    .map((x) => ({
      bezeichnung: String(x.bezeichnung || x.text || '').trim().slice(0, 300),
      beschreibung: String(x.beschreibung || '').trim().slice(0, 600),
      menge: Number(x.menge) || 0,
      einheit: String(x.einheit || '').slice(0, 20),
      art: x.art || '',
    }));
  return { quelle, zeilen };
}

/** Fotos des Projekts (aus der Akte), älteste zuerst. */
export function mappeFotos(akte, projektId) {
  return (akte || []).filter((e) => e.projektId === projektId && e.art === 'foto' && !e._geloescht)
    .sort((a, b) => String(a.erstelltAm || '').localeCompare(String(b.erstelltAm || '')));
}

/**
 * Alle Teile, die es für dieses Projekt gibt: { key, titel, sub, an }.
 * an = standardmäßig ausgewählt.
 */
export function mappeTeile(p, { akte = [], gewaehr = null, protokollTitel = () => 'Protokoll' } = {}) {
  const teile = [];
  const t = (key, titel, sub = '', an = true) => teile.push({ key, titel, sub, an });
  const l = mappeLeistungen(p);
  if (l.zeilen.length) t('leistungen', 'Leistungsübersicht', `${l.zeilen.length} Positionen aus ${l.quelle} (ohne Preise)`);
  const fotos = mappeFotos(akte, p.id);
  if (fotos.length) t('fotos', 'Fotos', `${fotos.length} Foto${fotos.length === 1 ? '' : 's'} – Auswahl unten`);
  if (p.abnahme?.datum) t('abnahme', 'Abnahmeprotokoll', `vom ${datumText(p.abnahme.datum)}${p.abnahme.unterschrift ? ' · unterschrieben' : ''}`);
  for (const x of p.pruefungen || []) {
    if (!(x.stromkreise || []).length && !x.abgeschlossen) continue;
    t(`pruefung:${x.id}`, 'Prüfprotokoll', [x.anlage, datumText(x.datum)].filter(Boolean).join(' · '));
  }
  for (const x of p.geraetepruefungen || []) {
    if (!(x.geraete || []).length) continue;
    t(`geraete:${x.id}`, 'Prüfung ortsveränderlicher Geräte', `${x.geraete.length} Geräte · ${datumText(x.datum)}`);
  }
  for (const x of p.protokolle || []) {
    t(`protokoll:${x.id}`, protokollTitel(x) || 'Protokoll', `${datumText(x.datum)}${x.abgeschlossen ? ' · abgeschlossen' : ' · noch offen'}`, !!x.abgeschlossen);
  }
  for (const x of p.plaene || []) {
    if (!x.url) continue;
    t(`plan:${x.id}`, `Plan: ${x.titel || 'ohne Titel'}`, `${(x.pins || []).length} Markierungen`);
  }
  // Elektroplanung (aus Leitungsbedarf und den Planern)
  const lb = p.leitungsbedarf?.eingabe;
  if (lb?.raeume?.length && p.verteilerplan) t('verteilerplan', 'Verteiler und Zählerschrank', 'Ansichten, Übersichtsschaltpläne, Legende');
  if (p.leistungsbilanz) t('leistungsbilanz', 'Leistungsbilanz Hausanschluss', p.leistungsbilanz.strom ? `${String(p.leistungsbilanz.strom).replace('.', ',')} A je Außenleiter` : '');
  if (p.beleuchtung?.summe) t('beleuchtung', 'Beleuchtungsplanung', `${p.beleuchtung.summe} Leuchten`);
  if (p.rauchmelder?.anzahl) t('rauchmelder', 'Rauchwarnmelder – Übergabe', `${p.rauchmelder.anzahl} Melder`);
  if (p.datennetz?.ports) t('datennetz', 'Datennetz – Portplan', `${p.datennetz.ports} Ports`);
  if (p.waermepumpe?.nenn) t('waermepumpe', 'Wärmepumpe – Auslegung', `${p.waermepumpe.nenn} kW`);
  if (p.klima?.geraete) t('klima', 'Klimaanlage – Planung', `${p.klima.geraete} Innengeräte`);
  if (['pv', 'wp', 'wb', 'kl'].some((k) => p.wirtschaftlichkeit?.[k]?.an)) t('wirtschaftlichkeit', 'Wirtschaftlichkeit', 'Ersparnis und Amortisation');
  if (p.erdung?.eingabe) t('erdung', 'Erdungsanlage – Planung', p.erdung.ring ? 'Ringerder' : 'Fundamenterder');
  if (p.ueberspannung?.eingabe) t('ueberspannung', 'Überspannungsschutz – Konzept', `${p.ueberspannung.pflicht || 0} notwendige Maßnahmen`);
  if (p.notstrom?.eingabe) t('notstrom', 'Notstrom / Ersatzstrom', 'Konzept und Überbrückungszeit');
  if (p.knx?.eingabe) t('knx', 'KNX – Planung', `${p.knx.teilnehmer || 0} Teilnehmer, Gruppenadressen`);
  if (Object.values(p.altbau?.befunde || {}).some((b) => b.an) || p.altbau?.eigene?.length) t('altbau', 'Befund und Empfehlung (Begehung)', 'Sanierungsbedarf nach Dringlichkeit');
  if (lb?.raeume?.length && lb.ausstattungswert) t('ausstattung', 'Elektrische Ausstattung', `Ausstattungswert ${lb.ausstattungswert}`, false);
  if (lb?.raeume?.length) t('raumbuch', 'Raumbuch', 'Höhen, Stromkreise und Leitungen je Raum', false);
  if (aufmassPositionen(p).length) t('aufmass', 'Aufmaßblatt', '', false);
  if (projektMengenAbgleich(p)?.abweichungen) t('mengen', 'Mengenaufstellung', 'Angebot gegen ausgeführt', false);
  if ((p.maengel || []).length) t('maengel', 'Mängelliste', `${p.maengel.length} Einträge`, false);
  if ((p.tagebuch || []).length) t('bautagebuch', 'Bautagebuch', `${p.tagebuch.length} Einträge`, false);
  if (gewaehr && gewaehr.status !== 'keine') t('gewaehr', 'Gewährleistung (auf dem Deckblatt)', gewaehr.ende ? `bis ${datumText(gewaehr.ende)}` : '');
  return teile;
}

/** Deckblattangaben. */
export function mappeDeckblatt(p, { betrieb = {}, kunde = null, gewaehr = null, heute }) {
  const kname = kunde ? (kunde.firma || [kunde.vorname, kunde.nachname].filter(Boolean).join(' ')) : '';
  const zeilen = [
    ['Bauvorhaben', p?.ergebnis?.betreff || anzeigeTitel(p)],
    ['Auftraggeber', [kname, kunde?.strasse, [kunde?.plz, kunde?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
    ...(p?.ort ? [['Ausführungsort', p.ort]] : []),
    ['Auftragnehmer', [betrieb.firmenname, betrieb.strasse, [betrieb.plz, betrieb.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
    ...(p?.angebot?.nummer ? [['Auftrag', `Angebot ${p.angebot.nummer}${p.angebot.datum ? ` vom ${datumText(p.angebot.datum)}` : ''}`]] : []),
    ...(p?.abnahme?.datum ? [['Abnahme', datumText(p.abnahme.datum)]] : []),
    ...(gewaehr && gewaehr.status !== 'keine' && gewaehr.ende ? [['Gewährleistung', `${datumText(gewaehr.beginn)} bis ${datumText(gewaehr.ende)}`]] : []),
    ['Stand', datumText(heute)],
  ];
  return { titel: 'Projektdokumentation', zeilen: zeilen.filter(([, v]) => String(v || '').trim()) };
}
