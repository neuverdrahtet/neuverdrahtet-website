// „Was ist neu“: kurze Übersicht der letzten Runden. Gelesen-Stand je Gerät.

export const WASNEU_KEY = 'kk-wasneu-gelesen';

export const NEUIGKEITEN = [
  {
    id: 'anl', datum: '2026-12-28', titel: 'Arbeitsanleitungen je Gewerk',
    punkte: [
      ['Schritt-für-Schritt-Anleitungen für 23 Gewerke und Auftragsarten', '#/anleitungen'], ['Am Auftrag: Checkliste mit Stand, eigene Schritte', ''],
      ['Mitarbeiter-App: abhaken auf der Baustelle', ''], ['Vorlagen an den eigenen Betrieb anpassen', '#/anleitungen'],
    ],
  },
  {
    id: 'r24', datum: '2026-12-28', titel: 'Personal, Forderungen & Gefahrstoffe',
    punkte: [
      ['Elternzeit & Pflegezeit', '#/elternzeit'], ['Schwerbehinderung & Ausgleichsabgabe', '#/schwerbehinderung'], ['Arbeitszeugnis', '#/zeugnis'], ['Bewerbungen', '#/bewerbungen'],
      ['BG-Lohnnachweis', '#/bglohnnachweis'], ['Lohnanteil § 35a auf Rechnungen', '#/p35a'], ['Kreditlimit & Bauhandwerkersicherung', '#/kreditlimit'], ['Gefahrstoffverzeichnis', '#/gefahrstoffe'],
      ['Kompakte Seitenleiste – selbst anpassbar', ''], ['Kundenliste mit Filtern, Sortierung und CSV', '#/kunden'],
    ],
  },
  {
    id: 'r23', datum: '2026-12-21', titel: 'Schutzvorschriften & Verträge',
    punkte: [
      ['Jugendarbeitsschutz', '#/jugendschutz'], ['Mutterschutz', '#/mutterschutz'], ['Prüfbuch Sicherheitsbeleuchtung', '#/notlicht'], ['Datenschutz-Anfragen', '#/datenschutz'],
      ['VEFK & Bestellungen', '#/vefk'], ['Rahmenverträge', '#/rahmenvertraege'], ['Entgeltfortzahlung & U1', '#/efz'], ['Dienstwagen', '#/dienstwagen'],
    ],
  },
  {
    id: 'r22', datum: '2026-12-14', titel: 'Bau & Betrieb',
    punkte: [['Bauabzugsteuer', '#/bauabzug'], ['Brandschutz-Abschottungen', ''], ['Rücklastschriften', ''], ['Gerätevermietung', '#/vermietung'], ['Zuladung', '#/zuladung'], ['Ersthelfer', '#/ersthelfer'], ['AfA-Liste', '#/afa'], ['Firmenausweis', '#/ausweise']],
  },
];

export function ungelesen(gelesen) {
  const i = NEUIGKEITEN.findIndex((n) => n.id === gelesen);
  return i === -1 ? NEUIGKEITEN.length : i;
}
