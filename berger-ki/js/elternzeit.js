// Elternzeit und Pflegezeit: Anmeldefristen, Kündigungsschutz, Teilzeit,
// Urlaubskürzung um 1/12 je vollem Monat, Sperre in der Plantafel.
// Nur in der Mitarbeiterakte im Büro (m.familienzeiten).

export const EZ_HINWEIS = 'Nach BEEG, PflegeZG und FPfZG (Stand 2025): Elternzeit bis zu 3 Jahre je Kind bis zum 8. Geburtstag; schriftlich anmelden 7 Wochen vor Beginn (vor dem 3. Geburtstag) bzw. 13 Wochen (danach). Kündigungsschutz ab der Anmeldung, frühestens 8 bzw. 14 Wochen vor Beginn, bis zum Ende. Teilzeit in der Elternzeit 15–32 Std./Woche, Anspruch in Betrieben mit mehr als 15 Beschäftigten. Der Urlaub kann für jeden vollen Kalendermonat Elternzeit um 1/12 gekürzt werden (Erklärung an die Mitarbeiterin bzw. den Mitarbeiter, nicht bei Teilzeit). Pflegezeit bis 6 Monate (Ankündigung 10 Arbeitstage vorher, mehr als 15 Beschäftigte), Familienpflegezeit bis 24 Monate mit mindestens 15 Std./Woche (Ankündigung 8 Wochen vorher, mehr als 25 Beschäftigte), zusammen höchstens 24 Monate; kurzzeitige Arbeitsverhinderung bis 10 Arbeitstage (ohne Lohn, Pflegeunterstützungsgeld der Pflegekasse). Keine Rechtsberatung.';

export const EZ_ARTEN = {
  elternzeit: 'Elternzeit',
  pflegezeit: 'Pflegezeit',
  familienpflegezeit: 'Familienpflegezeit',
  kurzpflege: 'Kurzzeitige Arbeitsverhinderung (Pflege)',
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const iso = (v) => (ISO.test(String(v || '')) ? String(v) : '');
const plus = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const plusJahre = (d, n) => `${Number(d.slice(0, 4)) + n}${d.slice(4)}`.replace(/-02-29$/, '-02-28');
const plusMonate = (d, n) => { const [j, m, t] = d.split('-').map(Number); const x = new Date(Date.UTC(j, m - 1 + n, 1)); const l = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate(); x.setUTCDate(Math.min(t, l)); return x.toISOString().slice(0, 10); };
const tageZw = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const zahl = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const wtag = (d) => new Date(`${d}T12:00:00Z`).getUTCDay();
/** n Arbeitstage (Mo–Fr) vor einem Datum. */
function arbeitstageVor(d, n) {
  let x = d; let k = 0;
  while (k < n) { x = plus(x, -1); if (wtag(x) % 6 !== 0) k++; }
  return x;
}
function arbeitstageZw(von, bis) {
  let n = 0;
  for (let x = von; x <= bis; x = plus(x, 1)) if (wtag(x) % 6 !== 0) n++;
  return n;
}

/** Eingabe prüfen → Eintrag. */
export function ezAusEingabe(d = {}, { id } = {}) {
  const art = EZ_ARTEN[d.art] ? d.art : 'elternzeit';
  const von = iso(d.von);
  const bis = iso(d.bis);
  if (!von || !bis) throw new Error('Bitte Beginn und Ende eintragen.');
  if (bis < von) throw new Error('Das Ende liegt vor dem Beginn.');
  const geburt = iso(d.geburt);
  if (art === 'elternzeit') {
    if (!geburt) throw new Error('Bitte das Geburtsdatum (bzw. den errechneten Termin) des Kindes eintragen.');
    if (bis >= plusJahre(geburt, 8)) throw new Error('Elternzeit geht höchstens bis zum Tag vor dem 8. Geburtstag.');
    if (von < geburt) throw new Error('Elternzeit beginnt frühestens mit der Geburt.');
  }
  if (art === 'pflegezeit' && bis >= plusMonate(von, 6)) throw new Error('Pflegezeit dauert höchstens 6 Monate.');
  if (art === 'familienpflegezeit' && bis >= plusMonate(von, 24)) throw new Error('Familienpflegezeit dauert höchstens 24 Monate.');
  if (art === 'kurzpflege' && arbeitstageZw(von, bis) > 10) throw new Error('Kurzzeitige Arbeitsverhinderung: höchstens 10 Arbeitstage.');
  const teilzeit = zahl(d.teilzeitStd);
  if (teilzeit && (teilzeit < 0 || teilzeit > 40)) throw new Error('Teilzeit-Stunden pro Woche prüfen.');
  if (art === 'familienpflegezeit' && teilzeit < 15) throw new Error('Familienpflegezeit: mindestens 15 Std. pro Woche weiterarbeiten.');
  return {
    id: id || d.id || `fz${Date.now().toString(36)}`,
    art, von, bis, geburt,
    kind: String(d.kind || '').trim().slice(0, 60),
    angemeldetAm: iso(d.angemeldetAm),
    teilzeitStd: art === 'kurzpflege' ? 0 : teilzeit,
    kuerzungErklaert: !!d.kuerzungErklaert && d.kuerzungErklaert !== 'false',
    notiz: String(d.notiz || '').trim().slice(0, 300),
  };
}

/** Fristen und Hinweise zu einem Eintrag. beschaeftigte = Zahl ohne Azubis. */
export function ezPruefung(e, { beschaeftigte = 0, heute } = {}) {
  const hinweise = [];
  let frist = '';
  let kschutzAb = '';
  if (e.art === 'elternzeit') {
    const vorDrei = e.von < plusJahre(e.geburt, 3);
    frist = plus(e.von, vorDrei ? -49 : -91);
    const frueh = plus(e.von, vorDrei ? -56 : -98);
    kschutzAb = e.angemeldetAm ? (e.angemeldetAm > frueh ? e.angemeldetAm : frueh) : '';
    if (tageZw(e.von, e.bis) > 3 * 365 + 1) hinweise.push({ art: 'dauer', text: 'Mehr als 3 Jahre Elternzeit für ein Kind' });
    if (e.teilzeitStd && (e.teilzeitStd < 15 || e.teilzeitStd > 32)) hinweise.push({ art: 'teilzeit', text: 'Teilzeit in der Elternzeit: 15 bis 32 Std. pro Woche' });
    if (e.teilzeitStd && beschaeftigte <= 15) hinweise.push({ art: 'anspruch', text: 'Kein Anspruch auf Teilzeit (höchstens 15 Beschäftigte) – freiwillig möglich' });
  } else if (e.art === 'pflegezeit') {
    frist = arbeitstageVor(e.von, 10);
    kschutzAb = e.angemeldetAm ? (e.angemeldetAm > plus(e.von, -84) ? e.angemeldetAm : plus(e.von, -84)) : '';
    if (beschaeftigte <= 15) hinweise.push({ art: 'anspruch', text: 'Kein Anspruch auf Pflegezeit (höchstens 15 Beschäftigte) – freiwillig möglich' });
  } else if (e.art === 'familienpflegezeit') {
    frist = plus(e.von, -56);
    kschutzAb = e.angemeldetAm ? (e.angemeldetAm > plus(e.von, -84) ? e.angemeldetAm : plus(e.von, -84)) : '';
    if (beschaeftigte <= 25) hinweise.push({ art: 'anspruch', text: 'Kein Anspruch auf Familienpflegezeit (höchstens 25 Beschäftigte) – freiwillig möglich' });
  } else {
    kschutzAb = e.angemeldetAm || e.von;
  }
  const fristOk = !frist || !e.angemeldetAm || e.angemeldetAm <= frist;
  if (!fristOk) hinweise.push({ art: 'frist', text: `Zu spät angemeldet (Frist war der ${frist.split('-').reverse().join('.')}) – Beginn verschiebt sich, wenn der Betrieb nicht zustimmt` });
  if (e.angemeldetAm && heute && e.angemeldetAm > heute) hinweise.push({ art: 'datum', text: 'Anmeldedatum liegt in der Zukunft' });
  const laeuft = !!heute && e.von <= heute && heute <= e.bis;
  const bisEnde = heute ? tageZw(heute, e.bis) : null;
  return { frist, fristOk, kschutzAb, kschutzBis: e.bis, hinweise, laeuft, kommt: !!heute && e.von > heute, vorbei: !!heute && e.bis < heute, bisEnde, rueckkehr: plus(e.bis, 1) };
}

/** Volle Kalendermonate ohne Arbeit (ohne Teilzeit) in einem Jahr. */
export function volleMonate(liste = [], jahr) {
  let n = 0;
  for (let i = 1; i <= 12; i++) {
    const a = `${jahr}-${String(i).padStart(2, '0')}-01`;
    const b = plus(plusMonate(a, 1), -1);
    if ((liste || []).some((e) => (e.art === 'elternzeit' || e.art === 'pflegezeit') && !e.teilzeitStd && e.von <= a && e.bis >= b)) n++;
  }
  return n;
}

/** Vorschlag Urlaubskürzung: 1/12 des Jahresurlaubs je vollem Monat (auf halbe Tage gerundet). */
export function ezUrlaubsKuerzung(m, jahr) {
  const monate = volleMonate(m?.familienzeiten || [], jahr);
  const tage = Math.round(((zahl(m?.urlaubstage) * monate) / 12) * 2) / 2;
  return { monate, tage };
}

/** Abwesenheiten der Akte: Einträge ez-<id> (nur ohne Teilzeit) ersetzen. */
export function ezAbwesenheiten(abwesenheiten = [], liste = []) {
  const rest = (abwesenheiten || []).filter((a) => !String(a.id || '').startsWith('ez-'));
  const neu = (liste || []).filter((e) => !e.teilzeitStd).map((e) => ({
    id: `ez-${e.id}`, art: e.art === 'elternzeit' ? 'elternzeit' : 'pflegezeit', von: e.von, bis: e.bis, halb: false, notiz: EZ_ARTEN[e.art],
  }));
  return [...rest, ...neu];
}

/** Stand eines Mitarbeiters: laufender bzw. nächster Eintrag. */
export function ezStand(m, { heute, beschaeftigte = 0 } = {}) {
  const l = (m?.familienzeiten || []).slice().sort((a, b) => a.von.localeCompare(b.von));
  const mit = l.map((e) => ({ e, p: ezPruefung(e, { heute, beschaeftigte }) }));
  return { liste: mit, aktuell: mit.find((x) => x.p.laeuft) || mit.find((x) => x.p.kommt) || null };
}

/** Aufgaben für die Startseite. */
export function ezAufgaben(mitarbeiter = [], { heute, beschaeftigte = 0 } = {}) {
  const out = [];
  for (const m of mitarbeiter) {
    for (const { e, p } of ezStand(m, { heute, beschaeftigte }).liste) {
      if (p.vorbei) continue;
      if (p.laeuft && p.bisEnde <= 30) out.push({ m, e, art: 'rueckkehr', text: `${m.name} kommt am ${p.rueckkehr.split('-').reverse().join('.')} aus der ${EZ_ARTEN[e.art]} zurück – Einsatz planen` });
      if (p.kommt && tageZw(heute, e.von) <= 14) out.push({ m, e, art: 'beginn', text: `${EZ_ARTEN[e.art]} von ${m.name} beginnt am ${e.von.split('-').reverse().join('.')}` });
      if (e.art === 'elternzeit' && !e.teilzeitStd && !e.kuerzungErklaert && volleMonate([e], Number(e.von.slice(0, 4))) + volleMonate([e], Number(e.bis.slice(0, 4))) > 0) {
        out.push({ m, e, art: 'kuerzung', text: `Urlaubskürzung für die Elternzeit von ${m.name} erklären (1/12 je vollem Monat)` });
      }
    }
  }
  return out;
}
