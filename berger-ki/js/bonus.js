// Großhändler-Bonus & Einkaufsvolumen: Jahresumsatz je Lieferant aus den
// Eingangsrechnungen, Bonusstaffel (im Lieferanten gespeichert), was bis zur
// nächsten Stufe fehlt, Hochrechnung aufs Jahr und Erinnerung, den Bonus fürs
// Vorjahr anzufordern. Reine Logik (tests/runde14.test.mjs).

export const BONUS_HINWEIS = 'Grundlage sind die erfassten Eingangsrechnungen (netto). Maßgeblich sind die Bonusvereinbarung und die Abrechnung des Großhändlers.';
export const BONUS_ERINNERN_BIS_MONAT = 6; // bis Ende Juni ans Vorjahr erinnern

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\b(gmbh|co|kg|ag|ohg|se|und|&)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const zahl = (v) => {
  if (v === undefined || v === null || v === '') return NaN;
  const n = Number(String(v).replace(/\s|€|%/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

/** Staffel prüfen: [{ ab, prozent }] aufsteigend, ab > 0, 0 < prozent ≤ 20. */
export function staffelAusEingabe(zeilen = []) {
  const liste = [];
  for (const z of zeilen) {
    if ((z.ab === '' || z.ab == null) && (z.prozent === '' || z.prozent == null)) continue;
    const ab = zahl(z.ab);
    const prozent = zahl(z.prozent);
    if (!(ab > 0) || ab > 1e9) throw new Error('Bitte den Umsatz ab dem die Stufe gilt als Zahl angeben.');
    if (!(prozent > 0) || prozent > 20) throw new Error('Bitte den Bonus in Prozent angeben (0,1 bis 20).');
    liste.push({ ab: cent(ab), prozent: Math.round(prozent * 100) / 100 });
  }
  liste.sort((a, b) => a.ab - b.ab);
  for (let i = 1; i < liste.length; i++) if (liste[i].ab === liste[i - 1].ab) throw new Error('Zwei Stufen mit demselben Umsatz.');
  return liste.slice(0, 10);
}

/** Gehört eine Eingangsrechnung zu diesem Lieferanten? (Name oder weitere Namen) */
export function lieferantPasst(beleg, lieferant) {
  const b = norm(beleg?.lieferant);
  if (!b) return false;
  return [lieferant?.name, ...(lieferant?.bonusNamen || [])].map(norm).filter((n) => n.length >= 3).some((n) => b === n || b.includes(n) || n.includes(b));
}

/** Einkaufsvolumen eines Jahres (netto, ohne gelöschte; Gutschriften mindern). */
export function einkaufsvolumen(belege = [], lieferant, jahr) {
  const monate = Array(12).fill(0);
  let anzahl = 0;
  for (const b of belege) {
    if (b._geloescht || !String(b.datum || '').startsWith(`${jahr}-`) || !lieferantPasst(b, lieferant)) continue;
    const n = (Number(b.netto) || 0) * (b.art === 'gutschrift' || b.gutschrift ? -1 : 1);
    monate[Number(b.datum.slice(5, 7)) - 1] += n;
    anzahl++;
  }
  return { netto: cent(monate.reduce((s, n) => s + n, 0)), anzahl, monate: monate.map(cent) };
}

/** Anteil des Jahres, der bis heute vergangen ist (0..1). */
export function jahresAnteil(jahr, heute) {
  if (String(heute).slice(0, 4) > String(jahr)) return 1;
  if (String(heute).slice(0, 4) < String(jahr)) return 0;
  const start = Date.parse(`${jahr}-01-01T00:00:00Z`);
  const ende = Date.parse(`${Number(jahr) + 1}-01-01T00:00:00Z`);
  return Math.min(1, Math.max(0, (Date.parse(`${heute}T12:00:00Z`) - start) / (ende - start)));
}

/** Stufe, Bonus, Abstand zur nächsten Stufe und Hochrechnung. */
export function bonusStand(netto, staffel = [], { jahr, heute } = {}) {
  const i = staffel.reduce((k, s, j) => (netto >= s.ab ? j : k), -1);
  const stufe = i >= 0 ? staffel[i] : null;
  const naechste = staffel[i + 1] || null;
  const anteil = jahr && heute ? jahresAnteil(jahr, heute) : 1;
  const hochrechnung = anteil > 0.05 && anteil < 1 ? cent(netto / anteil) : netto;
  return {
    stufe: i, prozent: stufe?.prozent || 0, bonus: cent(netto * (stufe?.prozent || 0) / 100),
    naechste: naechste ? { ab: naechste.ab, prozent: naechste.prozent, fehlt: cent(naechste.ab - netto), bonusDann: cent(naechste.ab * naechste.prozent / 100) } : null,
    hochrechnung, anteil,
    hochrechnungStufe: staffel.reduce((k, s, j) => (hochrechnung >= s.ab ? j : k), -1),
  };
}

/** Übersicht aller Lieferanten mit Staffel oder Umsatz im Jahr. */
export function bonusUebersicht({ lieferanten = [], belege = [], jahr, heute }) {
  return lieferanten.filter((l) => !l._geloescht)
    .map((l) => {
      const v = einkaufsvolumen(belege, l, jahr);
      return { lieferant: l, ...v, staffel: l.bonusStaffel || [], stand: bonusStand(v.netto, l.bonusStaffel || [], { jahr, heute }), angefordert: l.bonusAngefordert?.[jahr] || '' };
    })
    .filter((x) => x.staffel.length || x.netto > 0)
    .sort((a, b) => b.netto - a.netto);
}

/**
 * Erinnerungen: Bonus fürs Vorjahr erreicht und noch nicht angefordert
 * (bis Ende Juni), und knapp unter der nächsten Stufe im laufenden Jahr
 * (ab Oktober, wenn höchstens 15 % fehlen).
 */
export function bonusErinnerungen({ lieferanten = [], belege = [], heute }) {
  const jahr = Number(String(heute).slice(0, 4));
  const monat = Number(String(heute).slice(5, 7));
  const liste = [];
  for (const l of lieferanten.filter((x) => !x._geloescht && (x.bonusStaffel || []).length)) {
    if (monat <= BONUS_ERINNERN_BIS_MONAT && !l.bonusAngefordert?.[jahr - 1]) {
      const v = einkaufsvolumen(belege, l, jahr - 1);
      const s = bonusStand(v.netto, l.bonusStaffel);
      if (s.bonus > 0) liste.push({ art: 'anfordern', lieferant: l, jahr: jahr - 1, bonus: s.bonus, prozent: s.prozent, netto: v.netto });
    }
    if (monat >= 10) {
      const v = einkaufsvolumen(belege, l, jahr);
      const s = bonusStand(v.netto, l.bonusStaffel, { jahr, heute });
      if (s.naechste && s.naechste.fehlt <= s.naechste.ab * 0.15) liste.push({ art: 'knapp', lieferant: l, jahr, fehlt: s.naechste.fehlt, prozent: s.naechste.prozent, netto: v.netto });
    }
  }
  return liste;
}

/** Text für die Anforderung des Bonus (Mail an den Großhändler). */
export function bonusAnforderungText({ lieferant, jahr, netto, prozent, bonus, betrieb = {} }) {
  const e = (n) => `${cent(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  return {
    betreff: `Jahresbonus ${jahr}${betrieb.kundennummern?.[lieferant.id] ? ` – Kundennummer ${betrieb.kundennummern[lieferant.id]}` : ''}`,
    text: `Guten Tag,\n\nnach unseren Unterlagen lag unser Einkaufsumsatz ${jahr} bei Ihnen bei ${e(netto)} netto. Nach unserer Bonusvereinbarung ergibt das ${String(prozent).replace('.', ',')} % Bonus, also rund ${e(bonus)}.\n\nBitte senden Sie uns die Bonusabrechnung bzw. Gutschrift für ${jahr}.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname || ''}`,
  };
}
