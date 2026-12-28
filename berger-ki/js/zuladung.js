// Zuladung je Fahrzeug: Gewicht aus Grundbeladung (Regale, Einbauten),
// Fahrzeuglager, Werkzeug beim Fahrer, Packliste des Auftrags und
// Mitfahrern gegen die zulässige Zuladung (zGM − Leergewicht).
// Gewichte stehen an den Artikeln/Geräten (gewichtKg je Einheit); Kabel
// werden aus dem Querschnitt geschätzt. Reine Logik (tests/runde22.test.mjs).
// Keine Rechtsberatung.

export const ZL_HINWEIS = 'Schätzung aus hinterlegten Gewichten. Maßgeblich ist das tatsächliche Gewicht (im Zweifel wiegen). Überladung ist eine Ordnungswidrigkeit und gefährdet Bremsweg und Fahrverhalten; Ladung zusätzlich gegen Verrutschen sichern (§ 22 StVO). Keine Rechtsberatung.';
export const PERSON_KG = 75;
const rund = (n, s = 1) => Math.round((Number(n) || 0) * 10 ** s) / 10 ** s;
const zahl = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0; };

/** Zulässige Zuladung in kg (Feld zuladungKg oder zGM − Leergewicht). */
export function zuladungVon(f = {}) {
  if (zahl(f.zuladungKg)) return zahl(f.zuladungKg);
  const z = zahl(f.zulGesamtKg) - zahl(f.leergewichtKg);
  return z > 0 ? z : 0;
}

/** Fahrzeugdaten für die Zuladung prüfen. */
export function zuladungDaten(f, d = {}) {
  const zg = zahl(d.zulGesamtKg); const leer = zahl(d.leergewichtKg); const grund = zahl(d.grundlastKg);
  if (zg && leer && leer >= zg) throw new Error('Das Leergewicht muss unter der zulässigen Gesamtmasse liegen.');
  if (zg > 60000 || leer > 60000 || grund > 20000) throw new Error('Bitte die Gewichte in kg angeben.');
  return { ...f, zulGesamtKg: zg, leergewichtKg: leer, grundlastKg: grund };
}

/** Kabelgewicht je Meter aus der Bezeichnung schätzen (z. B. NYM-J 5x2,5). */
export function kabelKgJeMeter(bez = '') {
  const m = String(bez).match(/(\d{1,2})\s*[x×]\s*(\d{1,3}(?:[.,]\d{1,2})?)/i);
  if (!m) return 0;
  const adern = Number(m[1]); const qmm = Number(m[2].replace(',', '.'));
  if (!(adern > 0 && adern <= 61 && qmm > 0 && qmm <= 400)) return 0;
  return rund(0.0089 * adern * qmm * (qmm >= 6 ? 1.6 : 2.5) + 0.02, 3);
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();

/** Gewicht einer Packlisten-/Material-Position (kg) – aus dem Lager-Artikel oder Kabel-Schätzung. */
export function positionGewicht(pos, artikel = []) {
  const menge = Number(pos.menge) || 0;
  const n = norm(pos.text || pos.bezeichnung);
  const a = artikel.find((x) => zahl(x.gewichtKg) && ((pos.artikelnummer && x.artikelnummer === pos.artikelnummer) || norm(x.name) === n));
  if (a) return { kg: rund(menge * zahl(a.gewichtKg)), quelle: 'artikel' };
  if (/^(m|meter|lfm)\.?$/i.test(String(pos.einheit || '').trim())) {
    const k = kabelKgJeMeter(pos.text || pos.bezeichnung);
    if (k) return { kg: rund(menge * k), quelle: 'kabel' };
  }
  return { kg: 0, quelle: '' };
}

/**
 * Beladung berechnen. f: Fahrzeug, inventar: alles, packpunkte: Punkte aus
 * packliste(p).punkte (optional), mitfahrer: Personen zusätzlich zum Fahrer.
 */
export function beladung(f, { inventar = [], packpunkte = [], mitfahrer = 0 } = {}) {
  const zeilen = [];
  const ohne = [];
  const artikel = inventar.filter((x) => x.art === 'lager' && !x._geloescht);
  if (zahl(f.grundlastKg)) zeilen.push({ gruppe: 'grund', text: 'Grundbeladung (Regale, Einbauten, Stammwerkzeug)', kg: zahl(f.grundlastKg) });
  for (const a of artikel) {
    const menge = Number(a.fahrzeugBestand?.[f.id]) || 0;
    if (!(menge > 0)) continue;
    const g = zahl(a.gewichtKg) || (/^m$/i.test(a.einheit || '') ? kabelKgJeMeter(a.name) : 0);
    if (g) zeilen.push({ gruppe: 'lager', id: a.id, text: `${String(menge).replace('.', ',')} ${a.einheit || 'Stk.'} ${a.name}`, kg: rund(menge * g) });
    else ohne.push({ gruppe: 'lager', id: a.id, text: a.name });
  }
  const fahrer = f.fahrerId || (f.standort?.typ === 'mitarbeiter' ? f.standort.id : '');
  for (const w of inventar) {
    if (w.art !== 'werkzeug' || w._geloescht || w.ausgemustert) continue;
    const imFahrzeug = (fahrer && w.standort?.typ === 'mitarbeiter' && w.standort.id === fahrer) || (w.standort?.typ === 'fahrzeug' && w.standort.id === f.id);
    if (!imFahrzeug) continue;
    if (zahl(w.gewichtKg)) zeilen.push({ gruppe: 'werkzeug', id: w.id, text: w.name, kg: zahl(w.gewichtKg) });
    else ohne.push({ gruppe: 'werkzeug', id: w.id, text: w.name });
  }
  for (const p of packpunkte) {
    if (p.gruppe !== 'material') continue;
    const g = positionGewicht(p, artikel);
    if (g.kg) zeilen.push({ gruppe: 'pack', text: `${String(p.menge).replace('.', ',')} ${p.einheit || ''} ${p.text}`.replace(/\s+/g, ' '), kg: g.kg, quelle: g.quelle });
    else ohne.push({ gruppe: 'pack', text: p.text });
  }
  const pers = Math.max(0, Math.min(8, Math.round(Number(mitfahrer) || 0)));
  if (pers) zeilen.push({ gruppe: 'person', text: `${pers} Mitfahrer à ${PERSON_KG} kg`, kg: pers * PERSON_KG });
  const summe = rund(zeilen.reduce((n, z) => n + z.kg, 0));
  const max = zuladungVon(f);
  const anteil = max ? Math.round((summe / max) * 100) : null;
  const status = !max ? 'unbekannt' : summe > max ? 'ueber' : anteil >= 90 ? 'knapp' : 'ok';
  return { zeilen, ohne, summe, max, anteil, rest: max ? rund(max - summe) : null, status };
}

export const ZL_STATUS = { ok: '✓ im Rahmen', knapp: '⚠ knapp (ab 90 %)', ueber: '⛔ überladen', unbekannt: '– Zuladung fehlt' };
