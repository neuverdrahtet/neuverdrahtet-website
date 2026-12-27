// Mietgeräte vom Verleih (Hebebühne, Kernbohrgerät, Bautrockner …) je Auftrag:
// Mietbeginn/-ende, Tagespreis, Verleiher. Die Kosten laufen ins
// Auftrags-Cockpit (Fremdkosten), und rechtzeitig vor dem Mietende kommt eine
// Rückgabe-Erinnerung. Gespeichert am Projekt (p.mietgeraete). Reine Logik
// (tests/runde20.test.mjs). Gegenstück zu den Leihgeräten an Kunden.

export const MIET_MAX = 40;
export const MIET_VORSCHLAEGE = ['Hebebühne', 'Scherenbühne', 'Kernbohrgerät', 'Bautrockner', 'Mauernutfräse', 'Stemmhammer', 'Minibagger', 'Gerüst', 'Baustromverteiler', 'Notstromaggregat'];
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const iso = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '');
const txt = (s, n = 120) => String(s ?? '').trim().slice(0, n);
const zahl = (v) => Number(String(v ?? '').replace(/\./g, (m, i, s) => (s.includes(',') ? '' : m)).replace(',', '.'));
const tag = (s) => Date.parse(`${s}T12:00:00Z`);

export function mietgeraetAusEingabe(d = {}, { id, alt = {} } = {}) {
  const geraet = txt(d.geraet, 80);
  if (!geraet) throw new Error('Welches Gerät?');
  const beginn = iso(d.beginn);
  const ende = iso(d.ende);
  if (!beginn || !ende) throw new Error('Bitte Mietbeginn und geplantes Mietende angeben.');
  if (ende < beginn) throw new Error('Das Mietende liegt vor dem Beginn.');
  const tagespreis = zahl(d.tagespreis);
  if (!(tagespreis >= 0 && tagespreis <= 1e5)) throw new Error('Bitte den Tagespreis (netto) angeben.');
  const nebenkosten = d.nebenkosten === '' || d.nebenkosten == null ? 0 : zahl(d.nebenkosten);
  if (!(nebenkosten >= 0 && nebenkosten <= 1e5)) throw new Error('Nebenkosten (Transport, Versicherung) als Betrag angeben.');
  const zurueckAm = iso(d.zurueckAm);
  if (zurueckAm && zurueckAm < beginn) throw new Error('Die Rückgabe liegt vor dem Mietbeginn.');
  return {
    ...alt, id: alt.id || id, geraet, verleiher: txt(d.verleiher, 80), telefon: txt(d.telefon, 40), vertragsnummer: txt(d.vertragsnummer, 60),
    beginn, ende, zurueckAm, tagespreis: cent(tagespreis), nebenkosten: cent(nebenkosten),
    werktage: d.werktage === true || d.werktage === 'on' || d.werktage === '1', belegErfasst: d.belegErfasst === true || d.belegErfasst === 'on' || d.belegErfasst === '1',
    weiterberechnen: d.weiterberechnen === true || d.weiterberechnen === 'on' || d.weiterberechnen === '1', notiz: txt(d.notiz, 300),
  };
}

/** Miettage (einschließlich Beginn und Ende); werktage: ohne Sa/So. */
export function mietTage(von, bis, { werktage = false } = {}) {
  if (!von || !bis || bis < von) return 0;
  let n = 0;
  for (let t = tag(von); t <= tag(bis); t += 864e5) {
    const wd = new Date(t).getUTCDay();
    if (!werktage || (wd !== 0 && wd !== 6)) n++;
    if (n > 3660) break;
  }
  return n;
}

/** Kosten bis heute (ist) und bis zum geplanten bzw. tatsächlichen Ende (gesamt). */
export function mietKosten(m, heute) {
  const bisIst = m.zurueckAm || (heute < m.beginn ? '' : heute);
  const tageIst = bisIst ? mietTage(m.beginn, bisIst, m) : 0;
  const bisGesamt = m.zurueckAm || (heute > m.ende ? heute : m.ende);
  const tageGesamt = mietTage(m.beginn, bisGesamt, m);
  return { tageIst, tageGesamt, ist: tageIst ? cent(tageIst * m.tagespreis + m.nebenkosten) : 0, gesamt: cent(tageGesamt * m.tagespreis + m.nebenkosten), ueberzogen: !m.zurueckAm && heute > m.ende };
}

/** Summe für das Cockpit: ohne Geräte, deren Verleiher-Rechnung schon als Beleg am Auftrag hängt. */
export function mietSumme(p, heute) {
  let ist = 0;
  let gesamt = 0;
  for (const m of p?.mietgeraete || []) {
    if (m.belegErfasst) continue;
    const k = mietKosten(m, heute);
    ist += k.ist;
    gesamt += k.gesamt;
  }
  return { ist: cent(ist), gesamt: cent(gesamt) };
}

/** Rückgabe-Erinnerungen: Mietende in ≤ tage Tagen oder überzogen. */
export function mietErinnerungen(projekte = [], heute, { tage = 2 } = {}) {
  const grenze = new Date(tag(heute) + tage * 864e5).toISOString().slice(0, 10);
  const out = [];
  for (const p of projekte) {
    if (!p || p._geloescht) continue;
    for (const m of p.mietgeraete || []) {
      if (m.zurueckAm || m.ende > grenze || m.beginn > heute) continue;
      const rest = Math.round((tag(m.ende) - tag(heute)) / 864e5);
      out.push({ p, m, rest, ueberzogen: rest < 0, mehrkosten: rest < 0 ? cent(mietTage(new Date(tag(m.ende) + 864e5).toISOString().slice(0, 10), heute, m) * m.tagespreis) : 0 });
    }
  }
  return out.sort((a, b) => a.rest - b.rest);
}

/** Alle laufenden und vergangenen Mieten für die Übersicht. */
export function mietUebersicht(projekte = [], heute) {
  const zeilen = [];
  for (const p of projekte) {
    if (!p || p._geloescht) continue;
    for (const m of p.mietgeraete || []) zeilen.push({ p, m, k: mietKosten(m, heute), status: m.zurueckAm ? 'zurueck' : m.beginn > heute ? 'geplant' : heute > m.ende ? 'ueberzogen' : 'laeuft' });
  }
  const rang = { ueberzogen: 0, laeuft: 1, geplant: 2, zurueck: 3 };
  zeilen.sort((a, b) => rang[a.status] - rang[b.status] || a.m.ende.localeCompare(b.m.ende));
  const laufend = zeilen.filter((z) => z.status === 'laeuft' || z.status === 'ueberzogen');
  return { zeilen, laufend: laufend.length, kostenLaufend: cent(laufend.reduce((n, z) => n + z.k.ist, 0)), ueberzogen: zeilen.filter((z) => z.status === 'ueberzogen').length };
}

/** Position für die Weiterberechnung an den Kunden (mit Aufschlag in %). */
export function mietPosition(m, heute, { aufschlag = 0, id = '' } = {}) {
  const k = mietKosten(m, heute);
  const tage = m.zurueckAm ? k.tageGesamt : Math.max(k.tageIst, 1);
  const preis = cent(m.tagespreis * (1 + aufschlag / 100));
  return { id, art: 'sonstiges', bezeichnung: `Miete ${m.geraet}`, beschreibung: `${m.beginn.split('-').reverse().join('.')}–${(m.zurueckAm || m.ende).split('-').reverse().join('.')}${m.werktage ? ' (Werktage)' : ''}`, menge: tage, einheit: 'Tag', einzelpreis: preis };
}

export function mietSpeichern(p, m) {
  const liste = (p.mietgeraete || []).filter((x) => x.id !== m.id);
  if (liste.length >= MIET_MAX) throw new Error(`Höchstens ${MIET_MAX} Mietgeräte je Auftrag.`);
  return { ...p, mietgeraete: [...liste, m] };
}
export const mietLoeschen = (p, id) => ({ ...p, mietgeraete: (p.mietgeraete || []).filter((x) => x.id !== id) });
