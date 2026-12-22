// Gewährleistung und Reklamationen je Projekt: Frist ab Abnahme je nach
// Vertragsart, Erinnerung vor dem Ende (Begehung anbieten, Einbehalt), und
// ein einfacher Ablauf für Reklamationen. Reine Logik
// (tests/gewaehrleistung.test.mjs).
import { plusMonateDatum } from './aufgaben.js';

/** Fristen für Mängelansprüche (vereinfachte Übersicht, ersetzt keine Rechtsberatung). */
export const GEWAEHR_ARTEN = {
  'bgb-bau': { titel: 'BGB-Werkvertrag am Bauwerk', monate: 60, hinweis: '5 Jahre (§ 634a Abs. 1 Nr. 2 BGB), z. B. Elektroinstallation im Gebäude' },
  bgb: { titel: 'BGB-Werkvertrag, sonstige Arbeiten', monate: 24, hinweis: '2 Jahre (§ 634a Abs. 1 Nr. 1 BGB), z. B. Reparatur, Prüfung, Wartung' },
  vob: { titel: 'VOB/B-Vertrag', monate: 48, hinweis: '4 Jahre (§ 13 Abs. 4 Nr. 1 VOB/B), wenn nichts anderes vereinbart ist' },
  'vob-anlage': { titel: 'VOB/B, elektrotechnische Anlage ohne Wartungsauftrag', monate: 24, hinweis: '2 Jahre für Teile, bei denen die Wartung Einfluss auf die Sicherheit und Funktion hat (§ 13 Abs. 4 Nr. 2 VOB/B)' },
  kauf: { titel: 'Nur Lieferung (Kaufvertrag)', monate: 24, hinweis: '2 Jahre (§ 438 Abs. 1 Nr. 3 BGB)' },
  frei: { titel: 'Eigene Frist', monate: 0, hinweis: 'Frist in Monaten selbst angeben' },
};

export const ERINNERN_TAGE = 90; // so lange vor Ablauf: Begehung anbieten

export const REKL_STATUS = {
  neu: 'Neu',
  pruefung: 'Wird geprüft',
  termin: 'Termin geplant',
  erledigt: 'Erledigt',
  abgelehnt: 'Abgelehnt',
};
export const REKL_OFFEN = ['neu', 'pruefung', 'termin'];

const tageZwischen = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const istDatum = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));

/** Einstellung je Projekt (mit Vorgabe aus den Firmendaten). */
export function gewaehrDaten(p, betrieb = {}) {
  const g = p?.gewaehrleistung || {};
  const art = GEWAEHR_ARTEN[g.art] ? g.art : (GEWAEHR_ARTEN[betrieb.gewaehrStandard] ? betrieb.gewaehrStandard : 'bgb-bau');
  const monate = art === 'frei' ? Math.max(0, Math.min(360, Math.round(Number(g.monate) || 0))) : GEWAEHR_ARTEN[art].monate;
  // Beginn: Abnahme, sonst von Hand eingetragen
  const beginn = istDatum(p?.abnahme?.datum) ? p.abnahme.datum : istDatum(g.beginn) ? g.beginn : '';
  return { art, monate, beginn, quelle: istDatum(p?.abnahme?.datum) ? 'abnahme' : beginn ? 'hand' : '', aus: !!g.aus, notiz: String(g.notiz || '') };
}

/** Stand der Gewährleistung: keine | laeuft | endet-bald | abgelaufen (+ Ende, Resttage). */
export function gewaehrStand(p, heute, betrieb = {}) {
  const d = gewaehrDaten(p, betrieb);
  if (d.aus || !d.beginn || !d.monate) return { ...d, status: 'keine', ende: '', rest: null };
  const ende = plusMonateDatum(d.beginn, d.monate);
  const rest = tageZwischen(heute, ende);
  const status = rest < 0 ? 'abgelaufen' : rest <= ERINNERN_TAGE ? 'endet-bald' : 'laeuft';
  return { ...d, status, ende, rest };
}

/** War ein Datum (z. B. Meldung der Reklamation) noch innerhalb der Gewährleistung? */
export function inGewaehr(p, datum, betrieb = {}) {
  const s = gewaehrStand(p, datum, betrieb);
  return s.status === 'laeuft' || s.status === 'endet-bald' ? (datum >= s.beginn) : false;
}

export function gewaehrText(s) {
  if (s.status === 'keine') return s.aus ? 'keine Gewährleistung erfasst' : 'beginnt mit der Abnahme';
  if (s.status === 'abgelaufen') return `abgelaufen am ${deDatum(s.ende)}`;
  return `bis ${deDatum(s.ende)} (noch ${s.rest > ERINNERN_TAGE ? `${Math.round(s.rest / 30.4)} Monate` : `${s.rest} Tage`})`;
}
const deDatum = (iso) => (istDatum(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

/** Neue oder geänderte Reklamation. */
export function reklamation(eingabe = {}, { p, betrieb = {}, alt = null, id, heute, jetzt = new Date().toISOString() } = {}) {
  const text = String(eingabe.text ?? alt?.text ?? '').trim().slice(0, 2000);
  if (!text) throw new Error('Bitte beschreiben, was reklamiert wird.');
  const datum = istDatum(eingabe.datum) ? eingabe.datum : (alt?.datum || heute);
  const status = REKL_STATUS[eingabe.status] ? eingabe.status : (alt?.status || 'neu');
  const gewaehr = eingabe.gewaehr === undefined ? (alt ? alt.gewaehr : inGewaehr(p, datum, betrieb)) : !!eingabe.gewaehr;
  return {
    id: alt?.id || id,
    datum,
    text,
    kontakt: String(eingabe.kontakt ?? alt?.kontakt ?? '').trim().slice(0, 200),
    status,
    gewaehr,
    termin: istDatum(eingabe.termin) ? eingabe.termin : (eingabe.termin === '' ? '' : alt?.termin || ''),
    ergebnis: String(eingabe.ergebnis ?? alt?.ergebnis ?? '').trim().slice(0, 2000),
    erledigtAm: status === 'erledigt' || status === 'abgelehnt' ? (alt?.erledigtAm && (alt.status === status) ? alt.erledigtAm : heute) : '',
    erstelltAm: alt?.erstelltAm || jetzt,
    geaendertAm: jetzt,
  };
}

export const reklOffen = (r) => REKL_OFFEN.includes(r.status);

/** Erinnerungen für „Braucht dich“: offene Reklamationen und Gewährleistung endet bald. */
export function gewaehrAufgaben(projekte = [], heute, betrieb = {}) {
  const out = [];
  for (const p of projekte) {
    if (p._geloescht) continue;
    for (const r of (p.reklamationen || []).filter(reklOffen)) {
      const ueber = r.status === 'termin' && r.termin && r.termin < heute;
      out.push({ art: 'reklamation', projekt: p, reklamationId: r.id, titel: `Reklamation: ${r.text.slice(0, 60)}${r.text.length > 60 ? '…' : ''}`, sub: `${REKL_STATUS[r.status]}${r.termin ? ` · Termin ${deDatum(r.termin)}${ueber ? ' (vorbei)' : ''}` : ''} · ${r.gewaehr ? 'in Gewährleistung, kostenlos' : 'außerhalb der Gewährleistung'}` });
    }
    const s = gewaehrStand(p, heute, betrieb);
    const gesehen = p.gewaehrleistung?.erinnertFuer === s.ende;
    if (s.status === 'endet-bald' && !gesehen) {
      out.push({ art: 'gewaehr', projekt: p, titel: 'Gewährleistung endet bald', sub: `${gewaehrText(s)} – Begehung anbieten, Einbehalt prüfen` });
    }
  }
  return out;
}

/** Übersicht für die Seite „Gewährleistung“. */
export function gewaehrUebersicht(projekte = [], heute, betrieb = {}, { filter = 'offen' } = {}) {
  const zeilen = [];
  for (const p of projekte) {
    if (p._geloescht) continue;
    const s = gewaehrStand(p, heute, betrieb);
    const rekl = p.reklamationen || [];
    const offen = rekl.filter(reklOffen);
    if (s.status === 'keine' && !rekl.length) continue;
    zeilen.push({ projekt: p, stand: s, reklamationen: rekl, offen: offen.length });
  }
  const passt = {
    offen: (z) => z.offen > 0,
    bald: (z) => z.stand.status === 'endet-bald',
    laeuft: (z) => z.stand.status === 'laeuft' || z.stand.status === 'endet-bald',
    abgelaufen: (z) => z.stand.status === 'abgelaufen',
    alle: () => true,
  }[filter] || (() => true);
  const sortiert = zeilen.filter(passt).sort((a, b) => (b.offen - a.offen) || String(a.stand.ende || '9999').localeCompare(String(b.stand.ende || '9999')));
  return {
    zeilen: sortiert,
    zahlen: {
      offen: zeilen.reduce((s, z) => s + z.offen, 0),
      bald: zeilen.filter((z) => z.stand.status === 'endet-bald').length,
      laeuft: zeilen.filter((z) => z.stand.status === 'laeuft' || z.stand.status === 'endet-bald').length,
    },
  };
}

