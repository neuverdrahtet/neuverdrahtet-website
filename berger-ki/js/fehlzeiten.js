// Fehlzeiten-Auswertung: Krankheitstage je Mitarbeiter und Monat,
// Krankenquote, Kurzerkrankungen, Urlaub, dazu Hinweise auf das Ende der
// Entgeltfortzahlung nach 6 Wochen (§ 3 EFZG, bei derselben Krankheit) und
// auf das betriebliche Eingliederungsmanagement (BEM, § 167 Abs. 2 SGB IX:
// mehr als 6 Wochen arbeitsunfähig innerhalb von 12 Monaten).
// Grundlage: Abwesenheiten in der Mitarbeiterakte. Nur für Chef/Büro.
// Keine Rechtsberatung. Reine Logik (tests/runde17.test.mjs).

import { feiertagsSet, tageIn, werktage } from './team.js';

export const FEHLZEITEN_HINWEIS = 'Auswertung aus den eingetragenen Abwesenheiten – keine Rechtsberatung. Ob es dieselbe Krankheit ist (Entgeltfortzahlung) und wie ein BEM abläuft, bitte mit Steuerbüro, Krankenkasse bzw. Fachanwalt klären. Diagnosen gehören nicht in die App.';
export const SECHS_WOCHEN = 42; // Kalendertage
export const KURZ_TAGE = 3;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const plus = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const kal = (von, bis) => Math.round((Date.parse(`${bis}T12:00:00Z`) - Date.parse(`${von}T12:00:00Z`)) / 864e5) + 1;
const r1 = (n) => Math.round(n * 10) / 10;

/** Krankheitsfälle: aneinandergrenzende Krank-Einträge (auch über Wochenenden) zu einem Fall zusammengefasst. */
export function krankheitsFaelle(abwesenheiten = []) {
  const krank = (abwesenheiten || []).filter((a) => a.art === 'krank' && ISO.test(a.von || '') && ISO.test(a.bis || a.von)).map((a) => ({ von: a.von, bis: a.bis || a.von, halb: !!a.halb })).sort((a, b) => a.von.localeCompare(b.von));
  const faelle = [];
  for (const a of krank) {
    const letzter = faelle.at(-1);
    // Lücke nur aus Wochenende (Fr → Mo) oder direkt anschließend: derselbe Fall
    if (letzter && a.von <= plus(letzter.bis, 3) && (a.von <= plus(letzter.bis, 1) || [5, 6, 0].includes(new Date(`${letzter.bis}T12:00:00Z`).getUTCDay()))) {
      if (a.bis > letzter.bis) letzter.bis = a.bis;
      letzter.teile++;
    } else faelle.push({ von: a.von, bis: a.bis, teile: 1, halb: a.halb });
  }
  return faelle.map((f) => ({ ...f, kalendertage: kal(f.von, f.bis) }));
}

/**
 * Auswertung eines Jahres für alle (aktiven) Mitarbeiter.
 * Liefert { jahr, mitarbeiter: [{ id, name, krankTage, faelle, kurz, langeFaelle, urlaubTage, sollTage, quote, monate[12], efzg[], bem }], gesamt: { krankTage, sollTage, quote, monate[12] }, hinweise[] }.
 */
export function fehlzeiten(mitarbeiter = [], { jahr, land = 'NW', heute } = {}) {
  const von = `${jahr}-01-01`;
  const bisJahr = `${jahr}-12-31`;
  const bis = heute && heute < bisJahr && heute >= von ? heute : bisJahr;
  const frei = feiertagsSet(`${jahr - 1}-01-01`, bisJahr, land);
  const monate = Array.from({ length: 12 }, (_, i) => ({ von: `${jahr}-${String(i + 1).padStart(2, '0')}-01`, bis: new Date(Date.UTC(jahr, i + 1, 0, 12)).toISOString().slice(0, 10) }));
  const gesamtMonate = monate.map(() => ({ krank: 0, soll: 0 }));
  const liste = [];
  const hinweise = [];
  for (const m of mitarbeiter || []) {
    if (m._geloescht || m.aktiv === false) continue;
    if (m.austrittsdatum && m.austrittsdatum < von) continue;
    const tpw = Number(m.arbeitstage) || 5;
    const start = m.eintrittsdatum && m.eintrittsdatum > von ? m.eintrittsdatum : von;
    const ende = m.austrittsdatum && m.austrittsdatum < bis ? m.austrittsdatum : bis;
    if (start > ende) continue;
    const abw = m.abwesenheiten || [];
    const krank = abw.filter((a) => a.art === 'krank');
    const urlaub = abw.filter((a) => a.art === 'urlaub');
    const sollTage = werktage(start, ende, tpw, frei);
    const krankTage = krank.reduce((n, a) => n + (a.bis >= start && a.von <= ende ? tageIn(a, start, ende, tpw, frei) : 0), 0);
    const urlaubTage = urlaub.reduce((n, a) => n + (a.bis >= start && a.von <= ende ? tageIn(a, start, ende, tpw, frei) : 0), 0);
    const mm = monate.map((mo, i) => {
      if (mo.von > ende || mo.bis < start) return { krank: 0, soll: 0 };
      const v = mo.von < start ? start : mo.von;
      const b = mo.bis > ende ? ende : mo.bis;
      const k = krank.reduce((n, a) => n + (a.bis >= v && a.von <= b ? tageIn(a, v, b, tpw, frei) : 0), 0);
      const s = werktage(v, b, tpw, frei);
      gesamtMonate[i].krank += k;
      gesamtMonate[i].soll += s;
      return { krank: k, soll: s };
    });
    const alleFaelle = krankheitsFaelle(abw);
    const faelle = alleFaelle.filter((f) => f.bis >= start && f.von <= ende);
    const kurz = faelle.filter((f) => f.kalendertage <= KURZ_TAGE).length;
    const efzg = faelle.filter((f) => f.kalendertage > SECHS_WOCHEN).map((f) => ({ ...f, endeFortzahlung: plus(f.von, SECHS_WOCHEN - 1) }));
    // BEM: Kalendertage Arbeitsunfähigkeit in den letzten 12 Monaten bis zum Stichtag
    const stich = heute && heute <= bisJahr ? heute : bisJahr;
    const ab12 = plus(stich, -364);
    const bemTage = alleFaelle.reduce((n, f) => {
      const v = f.von > ab12 ? f.von : ab12;
      const b = f.bis < stich ? f.bis : stich;
      return v <= b ? n + kal(v, b) : n;
    }, 0);
    const name = m.name || [m.vorname, m.nachname].filter(Boolean).join(' ') || '(ohne Namen)';
    const e = {
      id: m.id, name, krankTage: r1(krankTage), faelle: faelle.length, kurz, langeFaelle: efzg.length, urlaubTage: r1(urlaubTage), sollTage,
      quote: sollTage ? r1((krankTage / sollTage) * 100) : 0, monate: mm, efzg, bemTage, bem: bemTage > SECHS_WOCHEN,
      kurzMuster: kurz >= 4,
    };
    if (e.bem) hinweise.push({ art: 'bem', mitarbeiterId: m.id, name, text: `${name}: ${bemTage} Kalendertage arbeitsunfähig in 12 Monaten – BEM anbieten (§ 167 Abs. 2 SGB IX).` });
    for (const f of efzg) hinweise.push({ art: 'efzg', mitarbeiterId: m.id, name, text: `${name}: Krankheitsfall seit ${f.von.split('-').reverse().join('.')} länger als 6 Wochen – Entgeltfortzahlung endet am ${f.endeFortzahlung.split('-').reverse().join('.')} (bei derselben Krankheit), danach Krankengeld.` });
    if (e.kurzMuster) hinweise.push({ art: 'kurz', mitarbeiterId: m.id, name, text: `${name}: ${kurz} Kurzerkrankungen (bis ${KURZ_TAGE} Tage) – ggf. Gespräch anbieten.` });
    liste.push(e);
  }
  const krankSumme = liste.reduce((n, x) => n + x.krankTage, 0);
  const sollSumme = liste.reduce((n, x) => n + x.sollTage, 0);
  return {
    jahr, bis,
    mitarbeiter: liste.sort((a, b) => b.krankTage - a.krankTage || a.name.localeCompare(b.name)),
    gesamt: {
      krankTage: r1(krankSumme), sollTage: sollSumme, quote: sollSumme ? r1((krankSumme / sollSumme) * 100) : 0,
      monate: gesamtMonate.map((x) => ({ krank: r1(x.krank), soll: x.soll, quote: x.soll ? r1((x.krank / x.soll) * 100) : 0 })),
    },
    hinweise,
  };
}

/** CSV für das Steuerbüro (Semikolon, deutsches Komma). */
export function fehlzeitenCsv(a) {
  const z = (n) => String(n).replace('.', ',');
  const kopf = ['Mitarbeiter', 'Soll-Arbeitstage', 'Krankheitstage', 'Krankenquote %', 'Fälle', 'davon bis 3 Tage', 'über 6 Wochen', 'Urlaubstage', ...['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']];
  const zeilen = a.mitarbeiter.map((x) => [x.name, x.sollTage, z(x.krankTage), z(x.quote), x.faelle, x.kurz, x.langeFaelle, z(x.urlaubTage), ...x.monate.map((m) => z(m.krank))]);
  zeilen.push(['Gesamt', a.gesamt.sollTage, z(a.gesamt.krankTage), z(a.gesamt.quote), '', '', '', '', ...a.gesamt.monate.map((m) => z(m.krank))]);
  return [kopf, ...zeilen].map((r) => r.map((c) => (/[;"\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(';')).join('\r\n');
}
