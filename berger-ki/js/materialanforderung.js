// Materialanforderungen von der Baustelle: Monteure sagen oder tippen
// „Material: 3 Rollen NYM 3x1,5“. Die Mitarbeiter-App schickt das als Notiz
// mit festem Anfang (Meldungsarten bleiben unverändert), das Büro legt daraus
// einen Eintrag in projekt.materialanforderungen an und kann ihn bestellen.

export const MATERIAL_PRAEFIX = '📦 Material: ';
export const ANFORDERUNG_STATUS = { offen: 'Offen', bestellt: 'Bestellt', geliefert: 'Geliefert', erledigt: 'Erledigt' };

const zahlText = (n) => String(n).replace('.', ',');

/** Text der Notiz (immer deutsch, damit das Büro ihn erkennt). */
export function materialText({ menge, einheit, artikel }) {
  return `${MATERIAL_PRAEFIX}${zahlText(menge)} ${einheit} ${artikel}`.slice(0, 500);
}

/** Notiztext → { menge, einheit, artikel } oder null. */
export function materialAusNotiz(text) {
  const t = String(text || '');
  if (!t.startsWith(MATERIAL_PRAEFIX)) return null;
  const m = t.slice(MATERIAL_PRAEFIX.length).trim().match(/^(\d+(?:[.,]\d+)?)\s+(\S+)\s+(.+)$/s);
  if (!m) return null;
  const menge = Number(m[1].replace(',', '.'));
  return menge > 0 ? { menge, einheit: m[2].slice(0, 12), artikel: m[3].trim().slice(0, 200) } : null;
}

/** Eintrag fürs Projekt aus einer Meldung. */
export function anforderung(m, mat) {
  return { id: String(m.id), menge: mat.menge, einheit: mat.einheit, artikel: mat.artikel, von: String(m.name || '').slice(0, 80), am: String(m.am || ''), status: 'offen' };
}

/** Alle Anforderungen über Projekte: [{ projekt, a }], offene zuerst, dann neueste. */
export function anforderungen(projekte = [], { nurOffen = false } = {}) {
  const rang = { offen: 0, bestellt: 1, geliefert: 2, erledigt: 3 };
  return projekte.filter((p) => !p._geloescht)
    .flatMap((p) => (p.materialanforderungen || []).map((a) => ({ projekt: p, a })))
    .filter((x) => !nurOffen || x.a.status === 'offen')
    .sort((x, y) => (rang[x.a.status] ?? 3) - (rang[y.a.status] ?? 3) || String(y.a.am).localeCompare(String(x.a.am)));
}

/** Status ändern (gibt neues Projekt zurück). */
export function mitStatus(projekt, ids, status, extra = {}) {
  const set = new Set(ids);
  return { ...projekt, materialanforderungen: (projekt.materialanforderungen || []).map((a) => (set.has(a.id) ? { ...a, status, ...extra } : a)) };
}

/** Bestellpositionen aus den offenen Anforderungen eines Projekts. */
export function bestellPositionen(projekt) {
  return (projekt.materialanforderungen || []).filter((a) => a.status === 'offen')
    .map((a) => ({ bezeichnung: a.artikel, menge: a.menge, einheit: a.einheit }));
}

/** Für das Baustellenblatt (Mitarbeiter-App): die letzten 30, ohne Bestell-Interna. */
export function anforderungenFuerTeam(projekt) {
  return (projekt.materialanforderungen || []).slice(-30).map((a) => ({ id: a.id, menge: a.menge, einheit: a.einheit, artikel: a.artikel, von: a.von || '', status: a.status, am: a.am || '' }));
}

const woerter = (t) => String(t || '').toLowerCase().replace(/[(),;]/g, ' ').replace(/(\d),(\d)/g, '$1.$2').split(/\s+/).filter((w) => w.length > 1);

/**
 * Lagerartikel nach Ähnlichkeit zum angeforderten Text sortiert (passendster
 * zuerst); bei gleichem Treffer der mit mehr Bestand im Fahrzeug.
 */
export function passendeArtikel(lager = [], artikelText = '', fahrzeugId = '') {
  const such = new Set(woerter(artikelText));
  const imWagen = (x) => Number(x.fahrzeugBestand?.[fahrzeugId]) || 0;
  return lager.filter((x) => x.art === 'lager' && !x._geloescht && !x.ausgemustert)
    .map((x) => ({ x, treffer: woerter(`${x.name} ${x.artikelnummer || ''}`).filter((w) => such.has(w)).length }))
    .sort((a, b) => b.treffer - a.treffer || imWagen(b.x) - imWagen(a.x) || String(a.x.name).localeCompare(String(b.x.name), 'de'))
    .map(({ x, treffer }) => ({ ...x, treffer, imFahrzeug: imWagen(x) }));
}

// ---------------------------------------------------------------------------
// Restmaterial: Monteure melden übrig gebliebenes Material („Rest: 2 Rollen
// NYM“) als Notiz mit festem Anfang; das Büro bucht es ins Lager oder
// Fahrzeug zurück und entlastet die Nachkalkulation des Auftrags.
// ---------------------------------------------------------------------------
export const REST_PRAEFIX = '↩️ Rest: ';
export const REST_STATUS = { offen: 'Offen', gebucht: 'Zurückgebucht', verworfen: 'Verworfen' };

export function restText({ menge, einheit, artikel }) {
  return `${REST_PRAEFIX}${zahlText(menge)} ${einheit} ${artikel}`.slice(0, 500);
}

export function restAusNotiz(text) {
  const t = String(text || '');
  if (!t.startsWith(REST_PRAEFIX)) return null;
  return materialAusNotiz(MATERIAL_PRAEFIX + t.slice(REST_PRAEFIX.length));
}

/** Eintrag fürs Projekt (projekt.restmaterial) aus einer Meldung. */
export function restEintrag(m, mat) {
  return { id: String(m.id), menge: mat.menge, einheit: mat.einheit, artikel: mat.artikel, von: String(m.name || '').slice(0, 80), am: String(m.am || ''), status: 'offen' };
}

/** Offene Restmeldungen über alle Projekte: [{ projekt, r }], neueste zuerst. */
export function offeneReste(projekte = []) {
  return projekte.filter((p) => !p._geloescht)
    .flatMap((p) => (p.restmaterial || []).filter((r) => r.status === 'offen').map((r) => ({ projekt: p, r })))
    .sort((x, y) => String(y.r.am).localeCompare(String(x.r.am)));
}

export function mitRestStatus(projekt, id, status, extra = {}) {
  return { ...projekt, restmaterial: (projekt.restmaterial || []).map((r) => (r.id === id ? { ...r, status, ...extra } : r)) };
}
