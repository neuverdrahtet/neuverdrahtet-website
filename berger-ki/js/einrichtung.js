// „Betrieb vervollständigen“: Einrichtungs-Checkliste für die Startseite
// (ersetzt die früheren vier „Ersten Schritte“).

import { betriebVollstaendig } from './logik.js';

export function einrichtungSchritte(betrieb = {}, { projekte = [], preise = [], kunden = [], team = [] } = {}) {
  return [
    { id: 'betrieb', titel: 'Adresse und Stundensatz eintragen', sub: 'Grundlage für jede Kalkulation', erledigt: betriebVollstaendig(betrieb), href: '#/firma' },
    { id: 'steuer', titel: 'USt-IdNr. oder Steuernummer hinterlegen', sub: 'Pflichtangabe auf jeder Rechnung (§ 14 UStG)', erledigt: !!(String(betrieb.ustId || '').trim() || String(betrieb.steuernummer || '').trim()), href: '#/firma' },
    { id: 'iban', titel: 'IBAN hinterlegen', sub: 'Für die Bankverbindung, den GiroCode und die E-Rechnung', erledigt: !!String(betrieb.iban || '').trim(), href: '#/firma' },
    { id: 'logo', titel: 'Logo oder Briefpapier hochladen', sub: 'Erscheint auf Angeboten und Rechnungen', erledigt: !!(betrieb.logoDataUrl || betrieb.briefpapier), href: '#/firma' },
    { id: 'preise', titel: 'Eigene Preise anlegen', sub: 'Die KI nutzt deine Preise zuerst', erledigt: preise.length > 0, href: '#/preise' },
    { id: 'kunden', titel: 'Kunden anlegen oder importieren', sub: 'CSV aus dem bisherigen Programm übernehmen', erledigt: kunden.some((k) => !k._geloescht), href: '#/csvimport' },
    { id: 'kalkulation', titel: 'Erste Kalkulation erstellen', sub: 'Auftrag beschreiben und rechnen lassen', erledigt: projekte.some((p) => p.ergebnis), href: '#/neu' },
    { id: 'team', titel: 'Team einladen', sub: 'Monteure arbeiten mit der Mitarbeiter-App', erledigt: team.length > 0, href: '#/team' },
  ];
}

export function einrichtungStand(schritte) {
  const erledigt = schritte.filter((s) => s.erledigt).length;
  return { erledigt, gesamt: schritte.length, offen: schritte.length - erledigt, prozent: Math.round((erledigt / schritte.length) * 100), fertig: erledigt === schritte.length };
}
