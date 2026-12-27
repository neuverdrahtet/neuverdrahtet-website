// Vier-Augen-Freigabe für Angebote: ab einem Betrag (netto) oder unter einer
// Marge (Deckungsbeitrag in %) muss der Chef (Admin) freigeben, bevor das
// Angebot rausgeht. Regel im Betrieb (betrieb.freigabeRegel), Stand am
// Projekt (p.angebotFreigabe). Ändert sich das Angebot nach der Freigabe,
// gilt sie nicht mehr (Kennung der Positionen). Reine Logik (tests/runde14.test.mjs).

const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const zahl = (v) => {
  if (v === undefined || v === null || v === '') return 0;
  const n = Number(String(v).replace(/\s|€|%/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};
const text = (v, n = 300) => String(v ?? '').trim().slice(0, n);
const euro = (n) => `${cent(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

/** Regel aus den Einstellungen (mit Standardwerten). */
export function freigabeRegel(betrieb = {}) {
  const r = betrieb.freigabeRegel || {};
  return { aktiv: !!r.aktiv, abBetrag: cent(r.abBetrag) || 0, unterMarge: Number(r.unterMarge) || 0, fuerAlle: !!r.fuerAlle };
}

/** Eingabe der Regel prüfen. */
export function freigabeRegelAusEingabe(e = {}) {
  const abBetrag = zahl(e.abBetrag);
  const unterMarge = zahl(e.unterMarge);
  if (Number.isNaN(abBetrag) || abBetrag < 0) throw new Error('Betrag bitte als Zahl angeben, z. B. 10.000.');
  if (Number.isNaN(unterMarge) || unterMarge < 0 || unterMarge > 90) throw new Error('Marge bitte in Prozent angeben (0 bis 90).');
  const aktiv = e.aktiv === true || e.aktiv === 'on' || e.aktiv === 'ja';
  if (aktiv && !abBetrag && !unterMarge) throw new Error('Bitte einen Betrag oder eine Marge angeben.');
  return { aktiv, abBetrag: cent(abBetrag), unterMarge: Math.round(unterMarge * 10) / 10, fuerAlle: e.fuerAlle === true || e.fuerAlle === 'on' || e.fuerAlle === 'ja' };
}

/** Warum braucht dieses Angebot eine Freigabe? (leere Liste = nicht nötig) */
export function freigabeGruende({ netto = 0, marge = null } = {}, regel) {
  if (!regel?.aktiv) return [];
  const g = [];
  if (regel.abBetrag > 0 && netto >= regel.abBetrag) g.push(`Betrag ${euro(netto)} netto ≥ ${euro(regel.abBetrag)}`);
  if (regel.unterMarge > 0 && marge !== null && marge !== undefined && marge < regel.unterMarge) g.push(`Marge ${String(marge).replace('.', ',')} % < ${String(regel.unterMarge).replace('.', ',')} %`);
  return g;
}

/**
 * Stand der Freigabe eines Angebots.
 * status: 'frei' (keine nötig) | 'noetig' | 'angefragt' | 'freigegeben' | 'abgelehnt' | 'veraltet'
 * istChef: Admins brauchen keine Freigabe, außer die Regel gilt für alle.
 */
export function freigabeStand(p, { regel, netto, marge, kennung, istChef = false } = {}) {
  const gruende = freigabeGruende({ netto, marge }, regel);
  const f = p?.angebotFreigabe || null;
  if (!gruende.length || (istChef && !regel.fuerAlle)) return { status: 'frei', gruende, f, darfSenden: true };
  if (!f) return { status: 'noetig', gruende, f, darfSenden: false };
  if (f.kennung && kennung && f.kennung !== kennung) return { status: 'veraltet', gruende, f, darfSenden: false };
  if (f.status === 'freigegeben') return { status: 'freigegeben', gruende, f, darfSenden: true };
  return { status: f.status === 'abgelehnt' ? 'abgelehnt' : 'angefragt', gruende, f, darfSenden: false };
}

/** Freigabe anfordern. */
export function freigabeAnfragen(p, { kennung, von = {}, notiz = '', netto = 0, marge = null, gruende = [], jetzt = new Date().toISOString() } = {}) {
  return {
    ...p,
    angebotFreigabe: {
      status: 'angefragt', kennung: String(kennung || ''), netto: cent(netto), marge: marge ?? null, gruende: gruende.slice(0, 4),
      angefragtVon: { uid: String(von.uid || ''), name: text(von.name, 80) }, angefragtAm: jetzt, notiz: text(notiz),
    },
  };
}

/** Darf diese Person entscheiden? Chef, und nicht der, der angefragt hat (außer im Einzelbetrieb ohne Konten). */
export function darfFreigeben(f, { uid, istChef = false, einzelnutzer = false } = {}) {
  if (!istChef || !f || f.status !== 'angefragt') return false;
  return einzelnutzer || !f.angefragtVon?.uid || f.angefragtVon.uid !== uid;
}

/** Freigeben oder ablehnen (mit Notiz). */
export function freigabeEntscheiden(p, { ja, von = {}, notiz = '', jetzt = new Date().toISOString() } = {}) {
  const f = p?.angebotFreigabe;
  if (!f || f.status !== 'angefragt') throw new Error('Für dieses Angebot ist keine Freigabe angefragt.');
  if (!ja && !text(notiz)) throw new Error('Bitte kurz begründen, was geändert werden soll.');
  return {
    ...p,
    angebotFreigabe: { ...f, status: ja ? 'freigegeben' : 'abgelehnt', entschieden: { uid: String(von.uid || ''), name: text(von.name, 80), am: jetzt, notiz: text(notiz) } },
  };
}

/** Offene Freigaben für die Startseite des Chefs (älteste zuerst). */
export function offeneFreigaben(projekte = []) {
  return projekte.filter((p) => !p._geloescht && p.angebotFreigabe?.status === 'angefragt' && !['angenommen', 'abgelehnt', 'berechnet', 'bezahlt'].includes(p.status))
    .sort((a, b) => String(a.angebotFreigabe.angefragtAm).localeCompare(String(b.angebotFreigabe.angefragtAm)));
}
