// Beispielrechnungen für die E-Rechnung (Crafturio Runde 26d): aus dem
// echten App-Code (logik.js, erechnung.js) erzeugt. Werden in der CI mit dem
// offiziellen KoSIT-Validator (XRechnung-Konfiguration; UBL und CII) geprüft und hier vom
// eingebauten Prüfbericht. Reine Testdaten, keine Produktivdaten.
//
// Aufruf als Skript: node erechnung-beispiele.mjs <zielordner>
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const BASIS = process.env.ERECHNUNG_APP || new URL('../berger-ki/js/', import.meta.url).href;
const { xrechnungXml, zugferdXml } = await import(new URL('erechnung.js', BASIS.endsWith('/') ? BASIS : `${BASIS}/`).href);
const { erstelleAbschlag, erstelleRechnung } = await import(new URL('logik.js', BASIS.endsWith('/') ? BASIS : `${BASIS}/`).href);

const betrieb = {
  firmenname: 'Muster Elektro GmbH', inhaber: 'Max Muster', strasse: 'Teststraße 1', plz: '45127', ort: 'Essen', telefon: '0201 000000',
  email: 'rechnung@muster-elektro.example', ustId: 'DE123456789', steuernummer: '112/345/67890', iban: 'DE02120300000000202051', bic: 'BYLADEM1001',
  steuersatz: 19, zahlungszielTage: 14, rechnungsnummerFormat: 'jahr',
};
const kunde = { firma: 'Beispiel Bau AG', strasse: 'Am Markt 5', plz: '44135', ort: 'Dortmund', email: 'eingang@beispiel-bau.example', kundennummer: 'K-1001' };
const pos = [
  { art: 'lohn', bezeichnung: 'Elektroinstallation', menge: 6.5, einheit: 'Std.', einzelpreis: 62 },
  { art: 'material', bezeichnung: 'NYM-J 3x1,5 mm²', menge: 50, einheit: 'm', einzelpreis: 0.89 },
  { art: 'material', bezeichnung: 'Schalter, reinweiß', menge: 3, einheit: 'Stk', einzelpreis: 12.49 },
];
const re = (d = {}) => ({ nummer: 'RE-2026-0001', datum: '2026-12-14', leistungVon: '2026-12-01', leistungBis: '2026-12-10', faelligAm: '2026-12-28', zahlungszielTage: 14, steuersatz: 19, positionen: pos, ...d });

export function beispielRechnungen() {
  const liste = [
    ['01-standard-19', { beleg: re(), betrieb, kunde }],
    ['02-ermaessigt-7', { beleg: re({ nummer: 'RE-2026-0002', steuersatz: 7 }), betrieb, kunde }],
    ['03-kleinunternehmer', { beleg: re({ nummer: 'RE-2026-0003', kleinunternehmer: true, steuersatz: 0 }), betrieb: { ...betrieb, ustId: '' }, kunde }],
    ['04-reverse-charge-13b', { beleg: re({ nummer: 'RE-2026-0004', steuerart: '13b', steuersatz: 0 }), betrieb, kunde: { ...kunde, ustId: 'DE987654321' } }],
    ['05-photovoltaik-0', { beleg: re({ nummer: 'RE-2026-0005', steuerart: 'pv', steuersatz: 0 }), betrieb, kunde }],
    ['06-rabatt-und-nachlass', { beleg: re({ nummer: 'RE-2026-0006', positionen: [{ ...pos[0], rabatt: 10 }, pos[1], pos[2], { art: 'nachlass', bezeichnung: 'Nachlass', nachlassProzent: 3 }] }), betrieb, kunde }],
    ['07-skonto', { beleg: re({ nummer: 'RE-2026-0007', skonto: { prozent: 2, tage: 10, bis: '2026-12-24' } }), betrieb, kunde }],
    ['08-storno', { beleg: re({ nummer: 'RE-2026-0008', storno: true, bezug: { nummer: 'RE-2026-0001', datum: '2026-12-14' }, grund: 'Rechnung fehlerhaft' }), betrieb, kunde }],
    ['09-leitweg-id', { beleg: re({ nummer: 'RE-2026-0009' }), betrieb, kunde: { ...kunde, leitwegId: '991-12345-67' } }],
  ];
  // Abschlag und Schlussrechnung aus der echten Logik
  let projekt = { id: 'p1', titel: 'Neubau', status: 'angenommen', ergebnis: { positionen: pos, betreff: 'Neubau EFH' }, abschlaege: [] };
  const a = erstelleAbschlag(projekt, betrieb, { prozent: 30 }, new Date('2026-11-20'));
  projekt = { ...a.projekt, abschlaege: a.projekt.abschlaege.map((x) => ({ ...x, nummer: 'RE-2026-0010' })) };
  liste.push(['10-abschlag', { beleg: projekt.abschlaege[0], betrieb, kunde }]);
  const schluss = erstelleRechnung(projekt, betrieb, { leistungVon: '2026-11-01', leistungBis: '2026-12-10' }, new Date('2026-12-14')).projekt.rechnung;
  liste.push(['11-schlussrechnung', { beleg: { ...schluss, nummer: 'RE-2026-0011' }, betrieb, kunde }]);
  return liste.map(([name, daten]) => ({ name, daten }));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const ziel = process.argv[2] || 'erechnung-beispiele';
  mkdirSync(ziel, { recursive: true });
  // XRechnung (UBL) und die ZUGFeRD-Daten (CII, Profil EN 16931) derselben Rechnung
  for (const { name, daten } of beispielRechnungen()) {
    writeFileSync(join(ziel, `${name}.xml`), xrechnungXml(daten));
    writeFileSync(join(ziel, `${name}-zugferd-cii.xml`), zugferdXml(daten));
  }
  console.log(`${beispielRechnungen().length * 2} Beispielrechnungen (UBL und CII) in ${ziel}`);
}
