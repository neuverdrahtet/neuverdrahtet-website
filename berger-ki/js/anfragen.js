// Website-Anfragen (Kontaktformular/Kostenrechner auf der Website des Betriebs,
// vom Formular-Worker in die Sammlung "anfragen" geschrieben): anzeigen und
// als Kunde + neues Projekt übernehmen. Reine Funktionen, ohne DOM.

const text = (v, n) => String(v ?? '').trim().slice(0, n);
const klein = (s) => String(s || '').trim().toLowerCase();
const NAME_ZUSATZ = /^(herr|frau|dr\.?|prof\.?)$/i;

export const ANFRAGE_QUELLEN = { kontakt: 'Kontaktformular', wallbox: 'Wallbox-Rechner', 'elektro-komplett': 'Elektro-Kostenrechner' };

/** Offene Anfragen, neueste zuerst. */
export function offeneAnfragen(anfragen) {
  return (anfragen || []).filter((a) => a && !a._geloescht && (a.status || 'neu') === 'neu')
    .sort((a, b) => String(b.eingegangenAm || '').localeCompare(String(a.eingegangenAm || '')));
}

/** "Erika Muster" → Vor- und Nachname (letztes Wort = Nachname). */
export function teileName(name) {
  const teile = text(name, 200).split(/\s+/).filter((t) => t && !NAME_ZUSATZ.test(t));
  if (teile.length <= 1) return { vorname: '', nachname: teile[0] || '' };
  return { vorname: teile.slice(0, -1).join(' '), nachname: teile.at(-1) };
}

/** Schon vorhandener Kunde: gleiche E-Mail, sonst gleicher Name + PLZ. */
export function kundeZuAnfrage(anfrage, kunden) {
  const aktiv = (kunden || []).filter((k) => !k._geloescht);
  const mail = klein(anfrage.email);
  if (mail) {
    const k = aktiv.find((x) => klein(x.email) === mail);
    if (k) return k;
  }
  const { vorname, nachname } = teileName(anfrage.name);
  if (!nachname) return null;
  return aktiv.find((x) => klein(x.nachname) === klein(nachname) && klein(x.vorname) === klein(vorname)
    && (!anfrage.plz || !x.plz || x.plz === anfrage.plz)) || null;
}

/** Neuer Kunde aus der Anfrage. */
export function kundeAusAnfrage(anfrage, { id, jetzt = new Date().toISOString() } = {}) {
  const { vorname, nachname } = teileName(anfrage.name);
  const code = empfehlungAusText(`${anfrage.empfehlung || ''} ${anfrage.nachricht || ''} ${anfrage.beschreibung || ''}`);
  return {
    id,
    firma: text(anfrage.firma, 200),
    vorname: text(vorname, 100),
    nachname: text(nachname, 100),
    strasse: text(anfrage.strasse, 200),
    plz: text(anfrage.plz, 10),
    ort: text(anfrage.ort, 100),
    telefon: text(anfrage.telefon, 60),
    email: text(anfrage.email, 200),
    quelle: 'website',
    // Kunden werben Kunden: Empfehlungscode in der Nachricht („EMP-XXXXXX“)
    ...(code ? { empfohlenCode: code } : {}),
    erstelltAm: jetzt,
  };
}

/** Findet einen Empfehlungscode im Text. */
export function empfehlungAusText(t) {
  const m = String(t || '').toUpperCase().match(/\bEMP-?([A-HJ-NP-Z2-9]{6})\b/);
  return m ? `EMP-${m[1]}` : '';
}

const deDatum = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : '');

/** Wunschtermin als Text, z. B. "12.01.2027, Vormittags (8–12 Uhr)". */
export function anfrageTermin(anfrage) {
  return [deDatum(anfrage.terminDatum), text(anfrage.terminZeitfenster, 60)].filter(Boolean).join(', ');
}

/** Auftragsbeschreibung für die neue Kalkulation. */
export function beschreibungAusAnfrage(anfrage) {
  const kopf = [
    anfrage.leistung ? `Anfrage über die Website: ${text(anfrage.leistung, 80)}` : 'Anfrage über die Website',
    anfrageTermin(anfrage) ? `Wunschtermin: ${anfrageTermin(anfrage)}` : '',
    [anfrage.strasse, [anfrage.plz, anfrage.ort].filter(Boolean).join(' ')].filter(Boolean).length ? `Ort: ${[text(anfrage.strasse, 120), [text(anfrage.plz, 10), text(anfrage.ort, 80)].filter(Boolean).join(' ')].filter(Boolean).join(', ')}` : '',
  ].filter(Boolean).join('\n');
  // Beim Kontaktformular reicht die Nachricht, die Kostenrechner liefern eine fertige Zusammenfassung
  const inhalt = text(anfrage.quelle === 'kontakt' ? (anfrage.nachricht || anfrage.beschreibung) : (anfrage.beschreibung || anfrage.nachricht), 3500);
  return [kopf, inhalt].filter(Boolean).join('\n\n').slice(0, 4000);
}
