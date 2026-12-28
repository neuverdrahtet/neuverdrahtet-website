// Arbeitszeugnis ohne KI: einfaches oder qualifiziertes Zeugnis, auch als
// Zwischenzeugnis. Noten 1–4 je Bereich → übliche Formulierungen.
// Gespeichert in der Mitarbeiterakte (m.zeugnisse).

export const ZG_HINWEIS = 'Nach § 109 GewO besteht Anspruch auf ein schriftliches Zeugnis (einfach: Art und Dauer der Tätigkeit; qualifiziert: zusätzlich Leistung und Verhalten). Es muss wohlwollend und wahr sein, keine versteckten Hinweise enthalten und auf Firmenpapier unterschrieben werden. Die Formulierungen sind Vorschläge – bitte vor dem Unterschreiben lesen und anpassen. Keine Rechtsberatung.';

export const ZG_ARTEN = { qualifiziert: 'Qualifiziertes Zeugnis', einfach: 'Einfaches Zeugnis' };
export const ZG_GRUENDE = {
  eigen: 'auf eigenen Wunsch',
  befristung: 'mit Ablauf der Befristung',
  betrieb: 'aus betrieblichen Gründen',
  ausbildung: 'nach erfolgreich abgeschlossener Ausbildung',
  einvernehmlich: 'im gegenseitigen Einvernehmen',
  keiner: '(ohne Angabe)',
};
export const ZG_BEREICHE = [
  { id: 'fach', titel: 'Fachwissen' },
  { id: 'arbeitsweise', titel: 'Arbeitsweise und Sorgfalt' },
  { id: 'einsatz', titel: 'Einsatz und Belastbarkeit' },
  { id: 'sicherheit', titel: 'Arbeitssicherheit' },
  { id: 'gesamt', titel: 'Leistung insgesamt' },
  { id: 'verhalten', titel: 'Verhalten (Vorgesetzte, Kollegen, Kunden)' },
];

// {n} = Name, {er}/{sie} über Pronomen
const SAETZE = {
  fach: [
    '{N} verfügt über ein umfassendes und fundiertes Fachwissen, das {P} stets sicher und zielgerichtet in der Praxis einsetzte.',
    '{N} verfügt über ein gutes und fundiertes Fachwissen, das {P} sicher in der Praxis einsetzte.',
    '{N} verfügt über ein solides Fachwissen, das {P} in der Praxis einsetzte.',
    '{N} verfügt über die erforderlichen Grundkenntnisse für die übertragenen Aufgaben.',
  ],
  arbeitsweise: [
    'Die übertragenen Arbeiten erledigte {P} stets äußerst sorgfältig, selbstständig und zuverlässig.',
    'Die übertragenen Arbeiten erledigte {P} stets sorgfältig, selbstständig und zuverlässig.',
    'Die übertragenen Arbeiten erledigte {P} sorgfältig und zuverlässig.',
    'Die übertragenen Arbeiten erledigte {P} im Wesentlichen sorgfältig.',
  ],
  einsatz: [
    '{N} zeigte stets außerordentlich hohe Einsatzbereitschaft und behielt auch unter hoher Belastung jederzeit den Überblick.',
    '{N} zeigte stets hohe Einsatzbereitschaft und behielt auch unter Belastung den Überblick.',
    '{N} zeigte Einsatzbereitschaft und war den üblichen Belastungen gewachsen.',
    '{N} war den Anforderungen im Allgemeinen gewachsen.',
  ],
  sicherheit: [
    'Die Regeln der Arbeitssicherheit und die elektrotechnischen Sicherheitsregeln beachtete {P} jederzeit vorbildlich.',
    'Die Regeln der Arbeitssicherheit und die elektrotechnischen Sicherheitsregeln beachtete {P} stets gewissenhaft.',
    'Die Regeln der Arbeitssicherheit beachtete {P}.',
    'Die Regeln der Arbeitssicherheit waren {D} bekannt.',
  ],
  gesamt: [
    'Mit den Leistungen von {N} waren wir stets in jeder Hinsicht außerordentlich zufrieden.',
    'Mit den Leistungen von {N} waren wir stets voll zufrieden.',
    'Mit den Leistungen von {N} waren wir voll zufrieden.',
    'Mit den Leistungen von {N} waren wir zufrieden.',
  ],
  verhalten: [
    'Das Verhalten gegenüber Vorgesetzten, Kollegen und Kunden war stets vorbildlich. {N} war wegen {G} freundlichen und hilfsbereiten Art überall sehr geschätzt.',
    'Das Verhalten gegenüber Vorgesetzten, Kollegen und Kunden war stets einwandfrei. {N} war wegen {G} freundlichen Art geschätzt.',
    'Das Verhalten gegenüber Vorgesetzten, Kollegen und Kunden war einwandfrei.',
    'Das Verhalten gegenüber Vorgesetzten, Kollegen und Kunden gab keinen Anlass zur Beanstandung.',
  ],
};
const SCHLUSS = [
  'Wir bedauern {S} Ausscheiden sehr, danken {D} für die stets hervorragende Zusammenarbeit und wünschen {D} für die Zukunft beruflich wie persönlich alles Gute und weiterhin viel Erfolg.',
  'Wir bedauern {S} Ausscheiden, danken {D} für die gute Zusammenarbeit und wünschen {D} für die Zukunft alles Gute und weiterhin viel Erfolg.',
  'Wir danken {D} für die Zusammenarbeit und wünschen {D} für die Zukunft alles Gute.',
  'Wir wünschen {D} für die Zukunft alles Gute.',
];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const iso = (v) => (ISO.test(String(v || '')) ? String(v) : '');
const de = (d) => (d ? d.split('-').reverse().join('.') : '');

/** Pronomen: w → sie/ihr/ihre, m → er/ihm/seine, d → Name. */
function pron(g, name) {
  if (g === 'w') return { P: 'sie', D: 'ihr', G: 'ihrer', S: 'ihr', Ps: 'Sie', Anrede: 'Frau' };
  if (g === 'm') return { P: 'er', D: 'ihm', G: 'seiner', S: 'sein', Ps: 'Er', Anrede: 'Herr' };
  return { P: name, D: name, G: 'der', S: `das`, Ps: name, Anrede: '' };
}
function ersetze(t, p, name) {
  return t.replace(/\{N\}/g, name).replace(/\{P\}/g, p.P).replace(/\{D\}/g, p.D).replace(/\{G\}/g, p.G).replace(/\{S\}/g, p.S)
    .replace(/(^|\. )(er|sie)\b/g, (_, a, b) => a + b[0].toUpperCase() + b.slice(1));
}

export function zeugnisAusEingabe(d = {}, { id, heute } = {}) {
  const art = ZG_ARTEN[d.art] ? d.art : 'qualifiziert';
  const noten = {};
  for (const b of ZG_BEREICHE) {
    const n = Number(d[`n_${b.id}`] ?? d.noten?.[b.id] ?? 2);
    noten[b.id] = n >= 1 && n <= 4 ? Math.round(n) : 2;
  }
  const taetigkeiten = String(d.taetigkeiten || '').split(/\n|;/).map((x) => x.trim()).filter(Boolean).slice(0, 20);
  if (!taetigkeiten.length) throw new Error('Bitte mindestens eine Tätigkeit eintragen.');
  return {
    id: id || d.id || `zg${Date.now().toString(36)}`,
    art, zwischen: !!d.zwischen && d.zwischen !== 'false',
    datum: iso(d.datum) || heute || '',
    austritt: iso(d.austritt),
    grund: ZG_GRUENDE[d.grund] ? d.grund : 'keiner',
    geschlecht: ['w', 'm', 'd'].includes(d.geschlecht) ? d.geschlecht : 'd',
    position: String(d.position || '').trim().slice(0, 80) || 'Elektroniker',
    taetigkeiten, noten,
    zusatz: String(d.zusatz || '').trim().slice(0, 800),
    anlass: String(d.anlass || '').trim().slice(0, 120),
    unterzeichner: String(d.unterzeichner || '').trim().slice(0, 80),
  };
}

/** Text des Zeugnisses (Absätze). */
export function zeugnisText(z, m, { betrieb = {}, qualis = [] } = {}) {
  const name = m.name || 'Mitarbeiter';
  const p = pron(z.geschlecht, name);
  const anrede = p.Anrede ? `${p.Anrede} ${name}` : name;
  const geb = m.geburtsdatum ? `, geboren am ${de(m.geburtsdatum)},` : '';
  const firma = betrieb.firmenname || 'unser Betrieb';
  const von = de(m.eintrittsdatum) || '…';
  const absaetze = [];
  const zeit = z.zwischen ? `ist seit dem ${von}` : `war vom ${von} bis zum ${de(z.austritt || m.austrittsdatum) || '…'}`;
  absaetze.push(`${anrede}${geb} ${zeit} in unserem Elektro-Fachbetrieb ${firma} als ${z.position} ${z.zwischen ? 'beschäftigt' : 'tätig'}.`);
  absaetze.push(`Zu ${z.geschlecht === 'w' ? 'ihren' : z.geschlecht === 'm' ? 'seinen' : 'den'} Aufgaben gehörten insbesondere:\n${z.taetigkeiten.map((t) => `– ${t}`).join('\n')}`);
  if (qualis.length) absaetze.push(`${p.Ps} verfügt über folgende Qualifikationen und Bestellungen: ${qualis.join(', ')}.`);
  if (z.art === 'qualifiziert') {
    absaetze.push(['fach', 'arbeitsweise', 'einsatz', 'sicherheit'].map((b) => ersetze(SAETZE[b][z.noten[b] - 1], p, name)).join(' '));
    if (z.zusatz) absaetze.push(z.zusatz);
    absaetze.push(ersetze(SAETZE.gesamt[z.noten.gesamt - 1], p, name));
    absaetze.push(ersetze(SAETZE.verhalten[z.noten.verhalten - 1], p, name));
  } else if (z.zusatz) absaetze.push(z.zusatz);
  if (z.zwischen) {
    absaetze.push(`Dieses Zwischenzeugnis wird ${z.anlass ? `auf Wunsch von ${anrede} (${z.anlass})` : `auf Wunsch von ${anrede}`} erstellt. Wir freuen uns auf die weitere Zusammenarbeit.`);
  } else {
    const g = z.grund !== 'keiner' ? `Das Arbeitsverhältnis endet ${ZG_GRUENDE[z.grund]}.` : '';
    const s = z.art === 'qualifiziert' ? ersetze(SCHLUSS[Math.round((z.noten.gesamt + z.noten.verhalten) / 2) - 1], p, name) : ersetze(SCHLUSS[3], p, name);
    absaetze.push([g, s].filter(Boolean).join(' '));
  }
  return absaetze;
}

/** Durchschnittsnote (für die Anzeige). */
export function zeugnisNote(z) {
  if (z.art !== 'qualifiziert') return null;
  const w = Object.values(z.noten || {});
  return w.length ? Math.round((w.reduce((a, b) => a + b, 0) / w.length) * 10) / 10 : null;
}
