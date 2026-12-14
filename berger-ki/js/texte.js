// Schlusstexte zur Auswahl und Anhänge (AGB, Widerrufsbelehrung) für
// Angebote und Rechnungen. Reine Logik ohne DOM, damit sie testbar ist.
//
// Die Standardtexte sind Entwürfe und KEINE Rechtsberatung: Vor dem ersten
// Einsatz von Handwerkskammer, Innung oder Anwalt prüfen lassen.

export const SCHLUSS_FUER = { angebot: 'Angebote', rechnung: 'Rechnungen' };
/** Auswahl „ohne Schlusstext“ (statt einer Text-ID). */
export const KEIN_SCHLUSSTEXT = 'kein';

const STANDARD_SCHLUSS = {
  angebot: 'Wir freuen uns auf Ihren Auftrag. Bei Fragen sind wir gerne für Sie da.',
  rechnung: 'Vielen Dank für Ihren Auftrag und das entgegengebrachte Vertrauen.',
};

/** Vorschläge, die man mit einem Tipp in die eigene Liste übernehmen kann. */
export const SCHLUSS_VORSCHLAEGE = [
  { fuer: 'angebot', titel: 'Freundlich', text: STANDARD_SCHLUSS.angebot },
  { fuer: 'angebot', titel: 'Mit Termin', text: 'Gerne führen wir die Arbeiten zeitnah aus. Sprechen Sie uns für einen Termin einfach an – wir freuen uns auf Ihren Auftrag.' },
  { fuer: 'angebot', titel: 'Mit AGB-Hinweis', text: 'Es gelten unsere Allgemeinen Geschäftsbedingungen (siehe Anlage). Wir freuen uns auf Ihren Auftrag.' },
  { fuer: 'angebot', titel: 'Nach Ortstermin', text: 'Vielen Dank für das freundliche Gespräch vor Ort. Das Angebot beruht auf unserer Besichtigung; bei Fragen rufen Sie uns gerne an.' },
  { fuer: 'rechnung', titel: 'Dank', text: STANDARD_SCHLUSS.rechnung },
  { fuer: 'rechnung', titel: 'Weiterempfehlung', text: 'Vielen Dank für Ihren Auftrag. Wenn Sie zufrieden waren, freuen wir uns über eine Weiterempfehlung.' },
  { fuer: 'rechnung', titel: 'Wartung', text: 'Vielen Dank für Ihr Vertrauen. Gerne erinnern wir Sie rechtzeitig an die nächste Wartung oder Prüfung.' },
];

const sauber = (t) => String(t ?? '').replace(/\r\n?/g, '\n').trim();

/**
 * Die Schlusstexte des Betriebs. Alte Betriebe haben nur angebotSchlusstext
 * und rechnungSchlusstext – daraus wird je ein Standardtext.
 */
export function schlusstexte(b = {}) {
  if (Array.isArray(b.schlusstexte)) {
    return b.schlusstexte
      .filter((s) => s && SCHLUSS_FUER[s.fuer] && sauber(s.text))
      .map((s) => ({ id: String(s.id), fuer: s.fuer, titel: sauber(s.titel) || 'Ohne Titel', text: sauber(s.text), standard: !!s.standard }));
  }
  const alt = [];
  for (const fuer of Object.keys(SCHLUSS_FUER)) {
    const text = sauber(b[`${fuer}Schlusstext`] ?? STANDARD_SCHLUSS[fuer]);
    if (text) alt.push({ id: `standard-${fuer}`, fuer, titel: 'Bisheriger Text', text, standard: true });
  }
  return alt;
}

export function schlusstexteFuer(b, fuer) {
  return schlusstexte(b).filter((s) => s.fuer === fuer);
}

/** Der als Standard markierte Text (sonst der erste) – oder null. */
export function standardSchlusstext(b, fuer) {
  const liste = schlusstexteFuer(b, fuer);
  return liste.find((s) => s.standard) || liste[0] || null;
}

/**
 * Prüft und speichert die Liste: höchstens ein Standard je Art. Liefert das
 * Update für den Betrieb, inkl. angebotSchlusstext/rechnungSchlusstext
 * (die nutzen ältere Stellen wie Lexware und das Angebot per Link).
 */
export function schlusstexteUpdate(liste) {
  const gesehen = {};
  const neu = (liste || [])
    .map((s) => ({ id: String(s.id || ''), fuer: s.fuer, titel: sauber(s.titel).slice(0, 80) || 'Ohne Titel', text: sauber(s.text).slice(0, 2000), standard: !!s.standard }))
    .filter((s) => s.id && SCHLUSS_FUER[s.fuer] && s.text)
    .map((s) => {
      if (s.standard && gesehen[s.fuer]) return { ...s, standard: false };
      if (s.standard) gesehen[s.fuer] = true;
      return s;
    });
  const update = { schlusstexte: neu };
  for (const fuer of Object.keys(SCHLUSS_FUER)) {
    const st = neu.find((s) => s.fuer === fuer && s.standard) || neu.find((s) => s.fuer === fuer);
    update[`${fuer}Schlusstext`] = st ? st.text : '';
  }
  return update;
}

/**
 * Der Schlusstext für einen Beleg: gespeicherte Wahl (beleg.schlusstext als
 * fester Text, z. B. bei Rechnungen) vor ID-Auswahl vor Standard.
 */
export function schlusstextFuerBeleg(b, fuer, beleg = null) {
  if (beleg && typeof beleg.schlusstext === 'string') return beleg.schlusstext;
  const id = beleg?.schlusstextId;
  if (id === KEIN_SCHLUSSTEXT) return '';
  const gewaehlt = id ? schlusstexteFuer(b, fuer).find((s) => s.id === id) : null;
  return (gewaehlt || standardSchlusstext(b, fuer))?.text || '';
}

/** ID des Textes, der für den Beleg vorausgewählt ist. */
export function schlusstextIdFuerBeleg(b, fuer, beleg = null) {
  const liste = schlusstexteFuer(b, fuer);
  if (beleg && typeof beleg.schlusstext === 'string') {
    if (!beleg.schlusstext) return KEIN_SCHLUSSTEXT;
    return liste.find((s) => s.text === beleg.schlusstext)?.id || '';
  }
  if (beleg?.schlusstextId === KEIN_SCHLUSSTEXT) return KEIN_SCHLUSSTEXT;
  if (beleg?.schlusstextId && liste.some((s) => s.id === beleg.schlusstextId)) return beleg.schlusstextId;
  return standardSchlusstext(b, fuer)?.id || KEIN_SCHLUSSTEXT;
}

// ---------------------------------------------------------------------------
// AGB und Widerrufsbelehrung
// ---------------------------------------------------------------------------
// Platzhalter: {firma}, {anschrift}, {telefon}, {email}, {ort}
export const AGB_STANDARD = `## § 1 Geltungsbereich
1. Diese Allgemeinen Geschäftsbedingungen gelten für alle Verträge über handwerkliche Leistungen (Installation, Reparatur, Wartung, Prüfung) zwischen {firma} (nachfolgend „Auftragnehmer“) und ihren Auftraggebern, Verbrauchern wie Unternehmern.
2. Verbraucher ist jede natürliche Person, die den Auftrag überwiegend zu privaten Zwecken erteilt (§ 13 BGB). Unternehmer ist, wer in Ausübung seiner gewerblichen oder selbständigen beruflichen Tätigkeit handelt (§ 14 BGB).
3. Abweichende Bedingungen des Auftraggebers gelten nur, wenn der Auftragnehmer ihnen ausdrücklich in Textform zustimmt.

## § 2 Angebot und Vertragsschluss
1. Angebote sind freibleibend, sofern sie nicht ausdrücklich als verbindlich bezeichnet sind. Sie gelten für die im Angebot genannte Frist.
2. Der Vertrag kommt mit der Annahme des Angebots durch den Auftraggeber (z. B. Unterschrift) oder mit der Auftragsbestätigung des Auftragnehmers zustande.
3. Zusätzliche oder geänderte Leistungen (Nachträge) werden gesondert in Textform vereinbart und vergütet.

## § 3 Ausführung und Material
1. Die Leistungen werden nach den anerkannten Regeln der Technik und den einschlägigen Normen ausgeführt.
2. Ist kein bestimmtes Fabrikat vereinbart, wird Material handelsüblicher Qualität verwendet. Ist ein vereinbartes Fabrikat nicht lieferbar, darf ein gleichwertiges verwendet werden, soweit dies dem Auftraggeber zumutbar ist.

## § 4 Preise und Abrechnung
1. Es gelten die vereinbarten Preise zuzüglich der gesetzlichen Umsatzsteuer; gegenüber Verbrauchern werden Endpreise ausgewiesen.
2. Mengen im Angebot beruhen auf einer Schätzung. Abgerechnet wird nach tatsächlichem Aufwand und Verbrauch, soweit kein Pauschalpreis vereinbart ist.
3. Bei größeren Aufträgen kann der Auftragnehmer Abschlagszahlungen nach Baufortschritt verlangen (§ 632a BGB).

## § 5 Zahlung
1. Rechnungen sind innerhalb der auf der Rechnung genannten Frist ohne Abzug zu zahlen.
2. Bei Zahlungsverzug gelten die gesetzlichen Regelungen (§§ 286, 288 BGB).

## § 6 Termine und Mitwirkung
1. Ausführungstermine sind unverbindlich, sofern sie nicht ausdrücklich als verbindlich vereinbart sind.
2. Der Auftraggeber sorgt für freien Zugang zum Einsatzort sowie für Strom und Wasser, soweit erforderlich. Mehraufwand durch fehlende Mitwirkung wird gesondert berechnet.
3. Behinderungen durch höhere Gewalt, Lieferengpässe oder Umstände, die der Auftraggeber zu vertreten hat, verlängern die Ausführungsfrist angemessen.

## § 7 Abnahme
1. Nach Fertigstellung wird die Leistung abgenommen. Kleine Mängel berechtigen nicht zur Verweigerung der Abnahme.
2. Die Leistung gilt als abgenommen, wenn der Auftraggeber sie nicht innerhalb einer gesetzten angemessenen Frist unter Angabe mindestens eines Mangels verweigert (§ 640 Abs. 2 BGB); Verbraucher werden zuvor auf diese Folge hingewiesen.

## § 8 Eigentumsvorbehalt
Geliefertes Material bleibt bis zur vollständigen Bezahlung Eigentum des Auftragnehmers, soweit es nicht wesentlicher Bestandteil eines Gebäudes geworden ist (§§ 93, 94 BGB).

## § 9 Gewährleistung
1. Es gelten die gesetzlichen Vorschriften des Werkvertragsrechts (§§ 633 ff. BGB).
2. Gegenüber Verbrauchern bleiben die gesetzlichen Verjährungsfristen unberührt. Gegenüber Unternehmern beträgt die Frist für Arbeiten, die kein Bauwerk betreffen, ein Jahr ab Abnahme.

## § 10 Haftung
1. Der Auftragnehmer haftet unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie für Schäden aus der Verletzung von Leben, Körper oder Gesundheit.
2. Bei leichter Fahrlässigkeit haftet er nur bei Verletzung wesentlicher Vertragspflichten und begrenzt auf den vorhersehbaren, vertragstypischen Schaden. Die Haftung nach dem Produkthaftungsgesetz bleibt unberührt.

## § 11 Widerrufsrecht
Verbrauchern steht bei Verträgen außerhalb von Geschäftsräumen oder im Fernabsatz ein gesetzliches Widerrufsrecht zu; Einzelheiten regelt die Widerrufsbelehrung.

## § 12 Schlussbestimmungen
1. Es gilt das Recht der Bundesrepublik Deutschland.
2. Ist der Auftraggeber Unternehmer, ist Gerichtsstand der Sitz des Auftragnehmers.
3. Sollte eine Bestimmung unwirksam sein, bleibt die Wirksamkeit der übrigen Bestimmungen unberührt.`;

// Muster nach Anlage 1 und 2 zu Art. 246a § 1 Abs. 2 EGBGB (Dienstleistungen)
export const WIDERRUF_STANDARD = `## Widerrufsrecht
Sie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen.

Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag des Vertragsabschlusses.

Um Ihr Widerrufsrecht auszuüben, müssen Sie uns ({firma}, {anschrift}{telefon}{email}) mittels einer eindeutigen Erklärung (z. B. ein mit der Post versandter Brief oder eine E-Mail) über Ihren Entschluss, diesen Vertrag zu widerrufen, informieren. Sie können dafür das beigefügte Muster-Widerrufsformular verwenden, das jedoch nicht vorgeschrieben ist.

Zur Wahrung der Widerrufsfrist reicht es aus, dass Sie die Mitteilung über die Ausübung des Widerrufsrechts vor Ablauf der Widerrufsfrist absenden.

## Folgen des Widerrufs
Wenn Sie diesen Vertrag widerrufen, haben wir Ihnen alle Zahlungen, die wir von Ihnen erhalten haben, einschließlich der Lieferkosten (mit Ausnahme der zusätzlichen Kosten, die sich daraus ergeben, dass Sie eine andere Art der Lieferung als die von uns angebotene, günstigste Standardlieferung gewählt haben), unverzüglich und spätestens binnen vierzehn Tagen ab dem Tag zurückzuzahlen, an dem die Mitteilung über Ihren Widerruf dieses Vertrags bei uns eingegangen ist. Für diese Rückzahlung verwenden wir dasselbe Zahlungsmittel, das Sie bei der ursprünglichen Transaktion eingesetzt haben, es sei denn, mit Ihnen wurde ausdrücklich etwas anderes vereinbart; in keinem Fall werden Ihnen wegen dieser Rückzahlung Entgelte berechnet.

Haben Sie verlangt, dass die Dienstleistungen während der Widerrufsfrist beginnen sollen, so haben Sie uns einen angemessenen Betrag zu zahlen, der dem Anteil der bis zu dem Zeitpunkt, zu dem Sie uns von der Ausübung des Widerrufsrechts hinsichtlich dieses Vertrags unterrichten, bereits erbrachten Dienstleistungen im Vergleich zum Gesamtumfang der im Vertrag vorgesehenen Dienstleistungen entspricht.

## Muster-Widerrufsformular
(Wenn Sie den Vertrag widerrufen wollen, dann füllen Sie bitte dieses Formular aus und senden Sie es zurück.)

An {firma}, {anschrift}{email}:

Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über die Erbringung der folgenden Dienstleistung:

______________________________________________

Bestellt am (*) / erhalten am (*): ______________________

Name des/der Verbraucher(s): ______________________

Anschrift des/der Verbraucher(s): ______________________

Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier): ______________________

Datum: ______________________

(*) Unzutreffendes streichen.`;

/** Setzt die Firmenangaben in die Platzhalter ein. */
export function fuelleText(text, b = {}) {
  const anschrift = [b.strasse, [b.plz, b.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return String(text || '')
    .replaceAll('{firma}', b.firmenname || 'Auftragnehmer')
    .replaceAll('{anschrift}', anschrift)
    .replaceAll('{ort}', b.ort || '')
    .replaceAll('{telefon}', b.telefon ? `, Telefon ${b.telefon}` : '')
    .replaceAll('{email}', b.email ? `, E-Mail ${b.email}` : '');
}

/**
 * Welche Texte gelten: eigener Text im Betrieb > Text aus Werkora
 * (einstellungen/global, falls verbunden) > Standardtext.
 */
export function rechtstexte(b = {}, werkoraEinstellungen = null) {
  const wahl = (eigen, werkora, standard) => {
    if (sauber(eigen)) return { text: sauber(eigen), quelle: 'eigen' };
    if (sauber(werkora)) return { text: sauber(werkora), quelle: 'werkora' };
    return { text: fuelleText(standard, b), quelle: 'standard' };
  };
  return {
    agb: wahl(b.agbText, werkoraEinstellungen?.agbText, AGB_STANDARD),
    widerruf: wahl(b.widerrufText, werkoraEinstellungen?.widerrufText, WIDERRUF_STANDARD),
  };
}

const istVerbraucher = (kunde) => !!kunde && !sauber(kunde.firma);

/**
 * Vorauswahl der Anhänge für einen Beleg. Gespeicherte Wahl am Beleg geht vor.
 * Standard: AGB bei Angeboten (abschaltbar), Widerruf bei Angeboten an
 * Privatkunden; bei Rechnungen nichts.
 */
export function anhangVorschlag({ betrieb: b = {}, kunde = null, typ = 'angebot', beleg = null } = {}) {
  if (beleg?.anhaenge && typeof beleg.anhaenge === 'object') return { agb: !!beleg.anhaenge.agb, widerruf: !!beleg.anhaenge.widerruf };
  const angebotArt = ['angebot', 'nachtrag', 'auftragsbestaetigung'].includes(typ);
  return {
    agb: angebotArt ? b.agbBeiAngebot !== false : !!b.agbBeiRechnung,
    widerruf: angebotArt && typ !== 'auftragsbestaetigung' && istVerbraucher(kunde) && b.widerrufBeiPrivat !== false,
  };
}

/** Die anzuhängenden Seiten [{titel, text}] für die gewählten Anhänge. */
export function anhangSeiten(wahl = {}, texte = {}) {
  const seiten = [];
  if (wahl.agb && sauber(texte.agb?.text)) seiten.push({ titel: 'Allgemeine Geschäftsbedingungen', text: texte.agb.text });
  if (wahl.widerruf && sauber(texte.widerruf?.text)) seiten.push({ titel: 'Widerrufsbelehrung', text: texte.widerruf.text });
  return seiten;
}

/** Zerlegt einen Text in Überschriften („## …“) und Absätze. */
export function textBloecke(text) {
  const bloecke = [];
  let absatz = [];
  const fertig = () => { if (absatz.length) bloecke.push({ art: 'absatz', text: absatz.join('\n') }); absatz = []; };
  for (const zeile of sauber(text).split('\n')) {
    const z = zeile.trimEnd();
    if (/^#{1,3}\s+/.test(z)) { fertig(); bloecke.push({ art: 'ueberschrift', text: z.replace(/^#{1,3}\s+/, '') }); }
    else if (!z.trim()) fertig();
    else absatz.push(z);
  }
  fertig();
  return bloecke;
}
