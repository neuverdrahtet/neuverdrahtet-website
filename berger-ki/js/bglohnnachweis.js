// BG-Lohnnachweis (Lohnnachweis digital an die BG ETEM): Entgelte und
// Arbeitsstunden des Jahres je Gefahrtarifstelle, aus Zeiten und Akte.
// Frist 16.02. des Folgejahres.

export const BG_HINWEIS = 'Lohnnachweis digital (§ 99 SGB IV): bis 16.02. des Folgejahres über das Lohnprogramm bzw. das Lohnbüro für alle Beschäftigten, auch Aushilfen, Minijobber und Azubis – Arbeitsentgelt (brutto, beitragspflichtig) und geleistete Arbeitsstunden je Gefahrtarifstelle. Die Werte hier sind eine Vorschau aus den erfassten Zeiten und dem Lohn in der Akte (Stundenlohn × bezahlte Stunden bzw. Monatsgehalt je Beschäftigungsmonat, plus eingetragene Sonderzahlungen); maßgeblich sind die Werte aus der Lohnabrechnung. Entgelt je Person höchstens bis zum Höchstjahresarbeitsverdienst der BG (Satzung). Unternehmer/in selbst nur mit freiwilliger Versicherung (Versicherungssumme). Keine Steuer- oder Rechtsberatung.';

const zahl = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const r2 = (n) => Math.round(n * 100) / 100;

/** Frist des Lohnnachweises für ein Meldejahr (16.02., bei Wochenende nächster Montag). */
export function bgFrist(jahr) {
  const d = new Date(Date.UTC(jahr + 1, 1, 16, 12));
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Jahreswerte. monate: Ergebnisse von lohnMonat() für Jan–Dez.
 * mitarbeiter: Akten (lohn, lohnart, bgTarifstelle, bgSonderzahlung{jahr}).
 */
export function bgNachweis({ jahr, monate = [], mitarbeiter = [], betrieb = {} }) {
  const byId = Object.fromEntries(mitarbeiter.map((m) => [m.id, m]));
  const standard = String(betrieb.bgTarifstelle || '').trim() || '1';
  const hoechst = zahl(betrieb.bgHoechst);
  const je = new Map();
  for (const lm of monate) {
    for (const z of lm.zeilen || []) {
      const m = byId[z.mitarbeiterId] || {};
      const p = je.get(z.mitarbeiterId) || { id: z.mitarbeiterId, name: z.name, tarif: String(m.bgTarifstelle || '').trim() || standard, minArbeit: 0, minBezahlt: 0, entgelt: 0, monate: 0, ohneLohn: false };
      const mi = z.minuten || {};
      const arbeit = (mi.arbeit || 0);
      const bezahlt = arbeit + (mi.urlaub || 0) + (mi.krank || 0) + (mi.sonder || 0) + (mi.schule || 0) + (mi.feiertagFrei || 0);
      p.minArbeit += arbeit;
      p.minBezahlt += bezahlt;
      p.monate += 1;
      const lohn = zahl(m.lohn ?? z.lohn);
      const art = m.lohnart || z.lohnart;
      if (!lohn) p.ohneLohn = true;
      else if (art === 'monat') p.entgelt += lohn;
      else p.entgelt += lohn * (bezahlt / 60);
      je.set(z.mitarbeiterId, p);
    }
  }
  const personen = [...je.values()].map((p) => {
    const sonder = zahl(byId[p.id]?.bgSonderzahlung?.[jahr]);
    const roh = r2(p.entgelt + sonder);
    const gekappt = hoechst && roh > hoechst;
    return { ...p, sonder, entgelt: gekappt ? hoechst : roh, entgeltRoh: roh, gekappt, stunden: Math.round(p.minArbeit / 60) };
  }).filter((p) => p.monate).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const tarife = new Map();
  for (const p of personen) {
    const t = tarife.get(p.tarif) || { tarif: p.tarif, personen: 0, entgelt: 0, stunden: 0 };
    t.personen += 1; t.entgelt = r2(t.entgelt + p.entgelt); t.stunden += p.stunden;
    tarife.set(p.tarif, t);
  }
  return {
    jahr, frist: bgFrist(jahr), personen, tarife: [...tarife.values()].sort((a, b) => a.tarif.localeCompare(b.tarif)),
    summe: { personen: personen.length, entgelt: r2(personen.reduce((n, p) => n + p.entgelt, 0)), stunden: personen.reduce((n, p) => n + p.stunden, 0) },
    ohneLohn: personen.filter((p) => p.ohneLohn).map((p) => p.name),
  };
}

/** Vergleich mit dem gemeldeten Vorjahr (betrieb.bgNachweise[jahr]). */
export function bgVergleich(nw, vorjahr) {
  if (!vorjahr) return null;
  const pz = (a, b) => (b ? Math.round(((a - b) / b) * 1000) / 10 : null);
  return { entgelt: pz(nw.summe.entgelt, zahl(vorjahr.entgelt)), stunden: pz(nw.summe.stunden, zahl(vorjahr.stunden)) };
}

export function bgCsv(nw) {
  const f = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const de = (n) => r2(n).toFixed(2).replace('.', ',');
  const zeilen = [['Gefahrtarifstelle', 'Beschäftigte', 'Arbeitsentgelt (EUR)', 'Arbeitsstunden'], ...nw.tarife.map((t) => [t.tarif, t.personen, de(t.entgelt), t.stunden]), [],
    ['Mitarbeiter', 'Gefahrtarifstelle', 'Monate', 'Arbeitsentgelt (EUR)', 'davon Sonderzahlungen', 'Arbeitsstunden', 'Hinweis'],
    ...nw.personen.map((p) => [p.name, p.tarif, p.monate, de(p.entgelt), de(p.sonder), p.stunden, [p.gekappt ? 'auf Höchstjahresarbeitsverdienst begrenzt' : '', p.ohneLohn ? 'Lohn fehlt in der Akte' : ''].filter(Boolean).join(', ')])];
  return `\ufeff${zeilen.map((r) => r.map(f).join(';')).join('\r\n')}\r\n`;
}

export function bgAufgaben({ heute, gemeldet = {} }) {
  const jahr = Number(heute.slice(0, 4)) - 1;
  const md = heute.slice(5);
  if (md < '01-02' || md > '02-28' || gemeldet[jahr]) return [];
  return [{ art: 'lohnnachweis', text: `BG-Lohnnachweis ${jahr} bis ${bgFrist(jahr).split('-').reverse().join('.')} übermitteln` }];
}
