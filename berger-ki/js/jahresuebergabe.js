// Jahresübergabe an den Steuerberater: Checkliste aus den vorhandenen Daten
// (Rechnungen, Eingangsbelege, Kasse, Fahrtenbuch, Inventur, Verträge),
// Warnungen bei Lücken und Inhalt des Exportpakets. Keine Steuerberatung.
// Reine Logik (tests/runde14.test.mjs).
import { projektBelege, offenePosten } from './logik.js';
import { abgeschlossenBis, negativeTage } from './kassenbuch.js';
import { pruefeFahrten, HINWEIS_SCHWER } from './fahrtenbuch.js';
import { inventurZumJahr } from './inventur.js';
import { BV_NAME } from './betriebsvertraege.js';

export const UEBERGABE_HINWEIS = 'Checkliste zur Vorbereitung aus den Daten der App. Was dein Steuerberater genau braucht, stimmst du mit ihm ab – keine Steuerberatung.';
export const PUNKT_STATUS = { ok: '✅', warn: '⚠️', fehlt: '❌', entfaellt: '➖' };

const imJahr = (d, jahr) => String(d || '').startsWith(`${jahr}-`);
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const euro = (n) => `${cent(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

/**
 * Checkliste eines Geschäftsjahres.
 * → { jahr, punkte: [{ key, titel, status, text, details[], href }], ok, warn, fehlt }
 */
export function jahresCheck({ jahr, projekte = [], belege = [], kasse = [], fahrten = [], fahrzeuge = [], inventar = [], inventuren = [], vertraege = [], betrieb = {}, heute }) {
  const ende = `${jahr}-12-31`;
  const aktiv = (projekte || []).filter((p) => !p._geloescht);
  const punkte = [];

  // Ausgangsrechnungen
  const pb = projektBelege(aktiv, betrieb, heute).belege.filter((b) => ['rechnung', 'abschlag', 'storno', 'gutschrift'].includes(b.typ) && imJahr(b.datum, jahr));
  const offen = offenePosten(aktiv, ende).filter((o) => String(o.beleg.datum || '') <= ende && o.betrag > 0);
  const ohneNr = pb.filter((b) => !b.nummer).length;
  punkte.push({
    key: 'rechnungen', titel: 'Ausgangsrechnungen', href: '#/rechnungen',
    status: !pb.length ? 'fehlt' : ohneNr ? 'warn' : 'ok',
    text: pb.length ? `${pb.length} Rechnungen, Abschläge, Stornos und Gutschriften` : 'Keine Rechnungen in diesem Jahr gefunden.',
    details: [
      ...(offen.length ? [`${offen.length} offene Posten zum 31.12. (${euro(offen.reduce((n, o) => n + o.betrag, 0))}) – Liste liegt im Paket`] : []),
      ...(ohneNr ? [`${ohneNr} Belege ohne Nummer`] : []),
    ],
  });

  // Eingangsbelege
  const eb = (belege || []).filter((b) => !b._geloescht && imJahr(b.datum, jahr));
  const ohneDatei = eb.filter((b) => !b.datei?.url && b.quelle !== 'erechnung');
  const offenEb = eb.filter((b) => b.status !== 'bezahlt');
  punkte.push({
    key: 'belege', titel: 'Eingangsrechnungen', href: '#/eingang',
    status: !eb.length ? 'fehlt' : ohneDatei.length ? 'warn' : 'ok',
    text: eb.length ? `${eb.length} Eingangsrechnungen, netto ${euro(eb.reduce((n, b) => n + (Number(b.netto) || 0), 0))}` : 'Keine Eingangsrechnungen in diesem Jahr erfasst.',
    details: [
      ...(ohneDatei.length ? [`${ohneDatei.length} ohne Beleg-Datei (Foto/PDF fehlt): ${ohneDatei.slice(0, 5).map((b) => `${b.lieferant || 'Lieferant'} ${b.rechnungsnummer || b.datum}`).join(', ')}${ohneDatei.length > 5 ? ' …' : ''}`] : []),
      ...(offenEb.length ? [`${offenEb.length} noch nicht als bezahlt markiert`] : []),
    ],
  });

  // Kassenbuch
  const kj = (kasse || []).filter((e) => imJahr(e.datum, jahr));
  if (!kj.length) punkte.push({ key: 'kasse', titel: 'Kassenbuch', href: '#/kasse', status: 'entfaellt', text: 'Keine Barkasse in diesem Jahr.', details: [] });
  else {
    const bis = abgeschlossenBis(kasse);
    const neg = negativeTage(kasse).filter((t) => imJahr(t.datum, jahr));
    const letzterTag = kj.map((e) => e.datum).sort().pop();
    const zu = bis && bis >= letzterTag;
    punkte.push({
      key: 'kasse', titel: 'Kassenbuch', href: '#/kasse',
      status: neg.length ? 'fehlt' : zu ? 'ok' : 'warn',
      text: `${kj.length} Buchungen${bis ? ` · letzter Kassensturz ${bis}` : ' · noch kein Kassensturz'}`,
      details: [
        ...(neg.length ? [`Negativer Bestand an ${neg.length} Tag${neg.length === 1 ? '' : 'en'} (${neg.slice(0, 3).map((t) => t.datum).join(', ')})`] : []),
        ...(!zu ? ['Kasse nach der letzten Buchung des Jahres zählen (Kassensturz)'] : []),
      ],
    });
  }

  // Fahrtenbuch
  const fzMitFahrten = (fahrzeuge || []).filter((f) => (fahrten || []).some((x) => x.fahrzeugId === f.id && imJahr(x.datum, jahr)));
  if (!fzMitFahrten.length) punkte.push({ key: 'fahrten', titel: 'Fahrtenbuch', href: '#/fahrtenbuch', status: 'entfaellt', text: 'Kein Fahrtenbuch in diesem Jahr geführt.', details: [] });
  else {
    const details = [];
    for (const f of fzMitFahrten) {
      const schwer = pruefeFahrten((fahrten || []).filter((x) => imJahr(x.datum, jahr)), f.id, { heute }).filter((h) => HINWEIS_SCHWER[h.art]);
      if (schwer.length) details.push(`${f.name || f.kennzeichen || 'Fahrzeug'}: ${schwer.length} Lücke${schwer.length === 1 ? '' : 'n'}/Fehler`);
    }
    punkte.push({ key: 'fahrten', titel: 'Fahrtenbuch', href: '#/fahrtenbuch', status: details.length ? 'warn' : 'ok', text: `${fzMitFahrten.length} Fahrzeug${fzMitFahrten.length === 1 ? '' : 'e'} mit Fahrten`, details });
  }

  // Inventur
  const hatLager = (inventar || []).some((x) => x.art === 'lager' && !x._geloescht && !x.ausgemustert);
  const inv = inventurZumJahr(inventuren, jahr);
  punkte.push(!hatLager && !inv
    ? { key: 'inventur', titel: 'Inventur zum Jahresende', href: '#/inventur', status: 'entfaellt', text: 'Kein Lager in der App.', details: [] }
    : {
      key: 'inventur', titel: 'Inventur zum Jahresende', href: '#/inventur', status: inv ? (inv.ergebnis?.ungezaehlt ? 'warn' : 'ok') : 'fehlt',
      text: inv ? `Stichtag ${inv.stichtag} · Wert ${euro(inv.ergebnis?.summe)}` : 'Noch keine abgeschlossene Inventur zum 31.12.',
      details: inv?.ergebnis?.ungezaehlt ? [`${inv.ergebnis.ungezaehlt} Positionen nicht gezählt (Bestand laut App übernommen)`] : [],
    });

  // Verträge
  const vt = (vertraege || []).filter((v) => !v._geloescht && (!v.laufzeitBis || v.laufzeitBis >= `${jahr}-01-01`) && (!v.beginn || v.beginn <= ende));
  punkte.push({ key: 'vertraege', titel: 'Verträge (Versicherung, Leasing, Miete …)', href: '#/betriebsvertraege', status: vt.length ? 'ok' : 'entfaellt', text: vt.length ? `${vt.length} laufende Verträge – Liste liegt im Paket` : 'Keine Betriebsverträge hinterlegt.', details: [] });

  const zaehle = (s) => punkte.filter((p) => p.status === s).length;
  return { jahr, punkte, ok: zaehle('ok'), warn: zaehle('warn'), fehlt: zaehle('fehlt'), offenePosten: offen, rechnungen: pb, eingang: eb };
}

/** CSV der offenen Posten zum Jahresende. */
export function offenePostenCsv(offen, { kundeName = () => '' } = {}) {
  const q = (v) => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const z = (n) => cent(n).toFixed(2).replace('.', ',');
  const kopf = ['Nummer', 'Datum', 'Fällig am', 'Kunde', 'offen brutto'];
  return [kopf, ...offen.map((o) => [o.beleg.nummer, o.beleg.datum, o.beleg.faelligAm || '', kundeName(o.projekt.kundeId), z(o.betrag)])].map((r) => r.map(q).join(';')).join('\r\n');
}

/** CSV der Ausgangsrechnungen eines Jahres. */
export function rechnungenCsv(rechnungen, { kundeName = () => '' } = {}) {
  const q = (v) => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const z = (n) => cent(n).toFixed(2).replace('.', ',');
  const art = { rechnung: 'Rechnung', abschlag: 'Abschlagsrechnung', storno: 'Storno', gutschrift: 'Gutschrift' };
  const zeilen = [...rechnungen].sort((a, b) => String(a.datum).localeCompare(String(b.datum)))
    .map((b) => [b.nummer, b.datum, art[b.typ] || b.typ, kundeName(b.projekt.kundeId), z(b.betrag), b.storniert ? 'storniert' : b.bezahlt ? 'bezahlt' : '']);
  return [['Nummer', 'Datum', 'Art', 'Kunde', 'Betrag brutto', 'Status'], ...zeilen].map((r) => r.map(q).join(';')).join('\r\n');
}

/** CSV der Betriebsverträge. */
export function vertraegeCsv(vertraege) {
  const q = (v) => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const z = (n) => cent(n).toFixed(2).replace('.', ',');
  return [['Art', 'Bezeichnung', 'Anbieter', 'Vertrags-Nr.', 'Beitrag', 'Intervall', 'Beginn', 'Laufzeit bis', 'Gekündigt am'],
    ...(vertraege || []).filter((v) => !v._geloescht).map((v) => [BV_NAME[v.art] || v.art, v.bezeichnung, v.anbieter, v.vertragsnummer, z(v.beitrag), v.intervall, v.beginn, v.laufzeitBis, v.gekuendigtAm])]
    .map((r) => r.map(q).join(';')).join('\r\n');
}

/** Begleittext für das Paket (LIESMICH.txt). */
export function uebergabeText(check, { betriebName = '', erstellt = '' } = {}) {
  const zeilen = [
    `Jahresunterlagen ${check.jahr}${betriebName ? ` – ${betriebName}` : ''}`,
    erstellt ? `Erstellt am ${erstellt} mit Berger KI` : 'Erstellt mit Berger KI',
    '',
    ...check.punkte.flatMap((p) => [`${PUNKT_STATUS[p.status]} ${p.titel}: ${p.text}`, ...p.details.map((d) => `   – ${d}`)]),
    '',
    UEBERGABE_HINWEIS,
  ];
  return zeilen.join('\r\n');
}
