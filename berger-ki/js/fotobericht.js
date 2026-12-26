// Vorher/Nachher-Fotobericht für den Kunden: nach der Abnahme stellt die App
// aus den Baustellenfotos einen kurzen Bericht zusammen (PDF, auch im
// Kundenportal), auf Wunsch mit dem Link zur Bewertung.

const txt = (v, max = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const MAX_FOTOS = 8;
export const PHASEN = { vorher: 'Vorher', nachher: 'Nachher' };

const VORHER = /\b(vorher|alt|bestand|ausgangs|vor (dem|der)|demontage|befund)\b/i;
const NACHHER = /\b(nachher|fertig|montiert|danach|neu|ergebnis|abnahme|verschlossen)\b/i;

/** Phase eines Fotos: aus dem Namen, sonst aus dem Datum (erste vs. letzte Tage). */
export function fotoPhase(foto, { start = '', ende = '' } = {}) {
  const n = String(foto?.name || '');
  if (VORHER.test(n) && !NACHHER.test(n)) return 'vorher';
  if (NACHHER.test(n)) return 'nachher';
  const d = String(foto?.erstelltAm || foto?.am || '').slice(0, 10);
  if (d && start && d <= start) return 'vorher';
  if (d && ende && d >= ende) return 'nachher';
  return '';
}

/** Fotos des Projekts mit Vorschlag (vorher/nachher/–), höchstens MAX_FOTOS je Phase vorgeschlagen. */
export function fotoberichtVorschlag(projekt, fotos = []) {
  const liste = fotos.filter((f) => f && f.url && !f._geloescht && f.projektId === projekt.id && (f.art === 'foto' || /^image\//.test(f.mime || '')))
    .sort((a, b) => String(a.erstelltAm || '').localeCompare(String(b.erstelltAm || '')));
  const tage = [...new Set(liste.map((f) => String(f.erstelltAm || '').slice(0, 10)).filter(Boolean))].sort();
  const start = tage[0] || '';
  const ende = tage.length > 1 ? tage.at(-1) : '';
  const zaehler = { vorher: 0, nachher: 0 };
  return liste.map((f) => {
    let phase = fotoPhase(f, { start, ende });
    if (phase && zaehler[phase] >= MAX_FOTOS / 2) phase = '';
    if (phase) zaehler[phase] += 1;
    return { id: f.id, url: f.url, name: txt(f.name, 120), datum: String(f.erstelltAm || '').slice(0, 10), phase };
  });
}

/** Auswahl prüfen: mindestens ein Vorher- und ein Nachher-Foto, höchstens MAX_FOTOS. */
export function fotoberichtAuswahl(eintraege = []) {
  const gewaehlt = eintraege.filter((x) => x.phase === 'vorher' || x.phase === 'nachher');
  const vorher = gewaehlt.filter((x) => x.phase === 'vorher');
  const nachher = gewaehlt.filter((x) => x.phase === 'nachher');
  if (!vorher.length || !nachher.length) throw new Error('Bitte mindestens ein Vorher- und ein Nachher-Foto wählen.');
  if (gewaehlt.length > MAX_FOTOS) throw new Error(`Bitte höchstens ${MAX_FOTOS} Fotos wählen.`);
  return { vorher, nachher };
}

/** Kann ein Fotobericht angeboten werden? (Abnahme da, noch keiner erstellt) */
export const fotoberichtFaellig = (p) => !!p?.abnahme && !p.fotobericht && !p._geloescht;

/** Nummer/ID des Berichts fürs Portal (wie ein Beleg). */
export const fotoberichtNummer = (p) => `FB-${String(p.angebot?.nummer || p.id).replace(/[^\w-]/g, '').slice(0, 30)}`;

/** Gespeicherter Stand im Projekt. */
export function fotoberichtEintrag({ projekt, auswahl, text = '', mitBewertung = false, datum, akteId = '', url = '' }) {
  return {
    nummer: fotoberichtNummer(projekt), datum,
    text: txt(text, 600), mitBewertung: !!mitBewertung,
    fotos: [...auswahl.vorher, ...auswahl.nachher].map((f) => ({ id: f.id, url: f.url, name: f.name, phase: f.phase })),
    akteId, url,
  };
}
