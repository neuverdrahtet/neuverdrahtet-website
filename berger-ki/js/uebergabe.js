// Schichtübergabe zwischen Monteuren: Übergabenotiz (Stand, offene Punkte,
// wo liegt was) mit Fotos. Der nächste Monteur sieht sie oben auf der
// Baustelle und bestätigt mit „Gelesen“. Läuft über Meldungen (notiz) und das
// Baustellenblatt. Reine Logik (tests/runde9.test.mjs).

export const UEBERGABE_PRAEFIX = '🤝 Übergabe';
export const GELESEN_PRAEFIX = '👀 Übergabe gelesen';

const t = (v, n) => String(v ?? '').trim().slice(0, n);

/** Übergabe aus der Eingabe prüfen. */
export function uebergabe(d = {}) {
  const stand = t(d.stand, 1000);
  const offen = (Array.isArray(d.offen) ? d.offen : String(d.offen || '').split('\n')).map((x) => t(x, 200)).filter(Boolean).slice(0, 20);
  const wo = t(d.wo, 600);
  if (!stand && !offen.length && !wo) throw new Error('Bitte mindestens den Stand eintragen.');
  const fotos = (Array.isArray(d.fotos) ? d.fotos : []).filter((f) => f?.url && /^https?:|^data:image\//.test(f.url)).slice(0, 6)
    .map((f) => ({ url: String(f.url), pfad: String(f.pfad || '') }));
  return { stand, offen, wo, fotos };
}

export const uebergabeText = (u) => `${UEBERGABE_PRAEFIX}: ${u.stand || u.offen[0] || u.wo}`.slice(0, 300);

/** Eintrag fürs Projekt (p.uebergaben) aus einer Meldung. */
export function uebergabeEintrag(meld, u) {
  return { id: meld.id, am: meld.am, von: meld.name || '', mitarbeiterId: meld.mitarbeiterId || '', ...u, gelesen: [] };
}

/** „Gelesen“ eintragen (einmal je Person, nicht vom Verfasser selbst). */
export function alsGelesen(p, uebergabeId, { mitarbeiterId, name = '', am }) {
  const liste = (p.uebergaben || []).map((u) => {
    if (u.id !== uebergabeId || u.mitarbeiterId === mitarbeiterId || (u.gelesen || []).some((g) => g.mitarbeiterId === mitarbeiterId)) return u;
    return { ...u, gelesen: [...(u.gelesen || []), { mitarbeiterId, name: t(name, 80), am }] };
  });
  return { ...p, uebergaben: liste };
}

/** Fürs Baustellenblatt: die letzten 3 Übergaben, neueste zuerst. */
export function uebergabenFuerTeam(p) {
  return (p.uebergaben || []).slice(-3).reverse().map((u) => ({
    id: u.id, am: u.am, von: u.von, mitarbeiterId: u.mitarbeiterId, stand: u.stand, offen: u.offen || [], wo: u.wo || '',
    fotos: (u.fotos || []).map((f) => ({ url: f.url })), gelesen: (u.gelesen || []).map((g) => g.mitarbeiterId),
  }));
}

/** Übergabe, die ich noch bestätigen soll (neueste von jemand anderem, nicht gelesen) oder null. */
export function offeneUebergabe(baustelle, mitarbeiterId) {
  const u = (baustelle?.uebergaben || [])[0];
  return u && u.mitarbeiterId !== mitarbeiterId && !(u.gelesen || []).includes(mitarbeiterId) ? u : null;
}
