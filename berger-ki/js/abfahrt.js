// Abfahrtskontrolle Fahrzeug: kurze Sichtprüfung vor der ersten Fahrt des
// Tages (Licht, Reifen, Ladung, Verbandkasten …). Der Monteur hakt in der
// Mitarbeiter-App ab, ein Mangel kommt mit Foto ins Büro und steht dort in
// den Fuhrpark-Fristen, bis er erledigt ist. Hilfe für die Praxis, keine
// Rechtsberatung – maßgeblich sind DGUV Vorschrift 70 und die Herstellerangaben.

const txt = (v, max = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const istDatum = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));

export const ABFAHRT_PUNKTE = [
  ['licht', 'Licht, Blinker, Bremslicht'],
  ['reifen', 'Reifen (Luftdruck, Profil, Schäden)'],
  ['bremse', 'Bremse und Warnleuchten im Cockpit'],
  ['sicht', 'Scheiben, Spiegel, Wischer'],
  ['ladung', 'Ladung gesichert, nichts lose'],
  ['verbandkasten', 'Verbandkasten vollständig, nicht abgelaufen'],
  ['warn', 'Warndreieck und Warnwesten an Bord'],
  ['loescher', 'Feuerlöscher (falls vorhanden) geprüft'],
];
export const ABFAHRT_TITEL = Object.fromEntries(ABFAHRT_PUNKTE);
export const ABFAHRT_HINWEIS = 'Hilfe für die tägliche Sichtprüfung, keine Rechtsberatung. Maßgeblich sind DGUV Vorschrift 70, die Betriebsanweisung und die Herstellerangaben.';
export const MAX_ABFAHRTEN = 60;

/** Eingabe der Mitarbeiter-App → geprüfte Kontrolle. punkte: { id: 'ok' | 'mangel' }. */
export function abfahrtKontrolle(e = {}, { heute } = {}) {
  const fahrzeugId = txt(e.fahrzeugId, 64);
  if (!fahrzeugId) throw new Error('Welches Fahrzeug?');
  const punkte = {};
  for (const [id] of ABFAHRT_PUNKTE) {
    const v = e.punkte?.[id];
    if (v !== 'ok' && v !== 'mangel') throw new Error(`Bitte „${ABFAHRT_TITEL[id]}“ prüfen.`);
    punkte[id] = v;
  }
  const maengel = ABFAHRT_PUNKTE.filter(([id]) => punkte[id] === 'mangel').map(([id]) => id);
  const notiz = txt(e.notiz, 500);
  if (maengel.length && notiz.length < 3) throw new Error('Bitte den Mangel kurz beschreiben.');
  const km = e.km === '' || e.km == null ? '' : Math.round(Number(String(e.km).replace(/\./g, '').replace(',', '.')));
  if (km !== '' && (!Number.isFinite(km) || km < 0 || km > 5e6)) throw new Error('Bitte den Kilometerstand als Zahl angeben.');
  return {
    fahrzeugId,
    fahrzeugName: txt(e.fahrzeugName, 80),
    datum: istDatum(e.datum) ? e.datum : heute,
    km,
    punkte,
    maengel,
    notiz,
    fotos: (Array.isArray(e.fotos) ? e.fotos : []).filter((f) => f && typeof f.url === 'string' && f.url).slice(0, 3).map((f) => ({ url: String(f.url).slice(0, 2000), pfad: txt(f.pfad, 300) })),
  };
}

export function abfahrtText(k) {
  const name = k.fahrzeugName || 'Fahrzeug';
  if (!k.maengel?.length) return `🚐 Abfahrtskontrolle ${name}: alles in Ordnung`;
  return `⚠ Abfahrtskontrolle ${name}: ${k.maengel.length === 1 ? 'Mangel' : `${k.maengel.length} Mängel`} – ${k.maengel.map((id) => ABFAHRT_TITEL[id] || id).join(', ')}${k.notiz ? ` (${k.notiz})` : ''}`;
}

/** Kontrolle ins Fahrzeug buchen: Verlauf der Kontrollen, offene Mängel für die Fuhrpark-Fristen. */
export function abfahrtBuchen(fahrzeug, meldung) {
  if (!fahrzeug || fahrzeug.art !== 'fahrzeug' || !meldung?.daten?.abfahrt) return null;
  // Inhalt aus der Mitarbeiter-App noch einmal prüfen und normalisieren
  let k;
  try { k = abfahrtKontrolle({ ...meldung.daten.abfahrt, fahrzeugId: fahrzeug.id }, { heute: String(meldung.am || '').slice(0, 10) }); } catch { return null; }
  if ((fahrzeug.abfahrten || []).some((x) => x.id === meldung.id)) return null;
  const eintrag = { id: meldung.id, datum: k.datum, km: k.km, maengel: k.maengel, notiz: k.notiz, von: txt(meldung.name, 80), mitarbeiterId: meldung.mitarbeiterId || '', am: meldung.am || '' };
  const neu = { ...fahrzeug, abfahrten: [eintrag, ...(fahrzeug.abfahrten || [])].slice(0, MAX_ABFAHRTEN) };
  if (k.km !== '' && k.km != null && (!fahrzeug.km || Number(k.km) > Number(fahrzeug.km))) neu.km = k.km;
  if (k.maengel.length) {
    neu.abfahrtMaengel = [...(fahrzeug.abfahrtMaengel || []), {
      id: meldung.id, datum: k.datum, text: [k.maengel.map((id) => ABFAHRT_TITEL[id] || id).join(', '), k.notiz].filter(Boolean).join(': ').slice(0, 300),
      fotos: k.fotos || [], von: txt(meldung.name, 80), erledigtAm: '',
    }];
  }
  return { fahrzeug: neu, mangel: k.maengel.length > 0 };
}

export const offeneAbfahrtMaengel = (fahrzeug) => (fahrzeug?.abfahrtMaengel || []).filter((m) => !m.erledigtAm);

export function abfahrtMangelErledigt(fahrzeug, id, heute) {
  return { ...fahrzeug, abfahrtMaengel: (fahrzeug.abfahrtMaengel || []).map((m) => (m.id === id && !m.erledigtAm ? { ...m, erledigtAm: heute } : m)) };
}

/** Letzte Kontrolle des Fahrzeugs an diesem Tag (oder null). */
export const abfahrtHeute = (fahrzeug, heute) => (fahrzeug?.abfahrten || []).find((x) => x.datum === heute) || null;
