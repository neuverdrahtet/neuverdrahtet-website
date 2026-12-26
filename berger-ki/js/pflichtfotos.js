// Pflichtfotos je Auftragsart: Welche Fotos auf der Baustelle gemacht
// werden müssen (vorher, nachher, Typenschild …). Die Liste folgt der
// Auftragsart, ist im Projekt änderbar und je Betrieb anpassbar. Die
// Mitarbeiter-App zeigt sie als Checkliste; ein Foto mit Pflichtpunkt hakt
// ihn ab. Reine Logik (tests/pflichtfotos.test.mjs).

import { auftragsartVon, AUFTRAGSARTEN } from './auftragsart.js';

export const FOTOLISTEN = {
  zaehlerschrank: ['Vorher: Zählerschrank gesamt', 'Hausanschlusskasten mit Plombe', 'Zähler mit Zählernummer', 'Nachher: Zählerschrank offen (Verdrahtung)', 'Nachher: Zählerschrank geschlossen und beschriftet', 'Haupterdungsschiene / Potentialausgleich'],
  wallbox: ['Montageort vorher', 'Leitungsweg', 'Absicherung im Verteiler (RCD/LS)', 'Typenschild Wallbox', 'Wallbox montiert'],
  pv: ['Dachfläche / Module gesamt', 'Typenschild Wechselrichter', 'Typenschild Speicher', 'Überspannungsschutz DC/AC', 'Zählerplatz', 'Erdung / Potentialausgleich'],
  verteiler: ['Vorher', 'Nachher offen (Verdrahtung)', 'Nachher geschlossen und beschriftet'],
  bad: ['Leitungen vor dem Verputzen', 'Potentialausgleich', 'Fertig'],
  sanierung: ['Vorher: Verteilung', 'Leitungen vor dem Verschließen', 'Nachher: Verteilung offen', 'Nachher: Verteilung geschlossen und beschriftet'],
  smarthome: ['Verteilung mit Aktoren', 'Beschriftung der Busleitungen', 'Fertig'],
  installation: ['Leitungen vor dem Verschließen', 'Verteilung nachher', 'Fertig'],
  kundendienst: [],
};
export const MAX_PUNKTE = 20;

const txt = (v, n) => String(v ?? '').trim().slice(0, n);
// feste IDs aus dem Text, damit Fotos zugeordnet bleiben, wenn die Liste umsortiert wird
export const punktId = (titel) => `pf-${txt(titel, 80).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)}`;

/** Listen des Betriebs: eigene Fassung oder Standard. */
export function fotolisten(betrieb = {}) {
  const eigen = betrieb?.fotolisten || {};
  return Object.fromEntries(Object.keys(AUFTRAGSARTEN).map((id) => [id, Array.isArray(eigen[id]) ? eigen[id] : FOTOLISTEN[id] || []]));
}

/** Eigene Liste aus Textzeilen (eine Zeile = ein Foto). */
export function listeAusText(t) {
  return [...new Set(String(t || '').split(/\r?\n/).map((z) => txt(z.replace(/^[-•*\s]+/, ''), 80)).filter(Boolean))].slice(0, MAX_PUNKTE);
}

/** Welche Liste gilt: 'keine', eine Auftragsart oder automatisch erkannt. */
export function listeVon(p) {
  if (p?.fotoliste === 'keine') return 'keine';
  return AUFTRAGSARTEN[p?.fotoliste] ? p.fotoliste : auftragsartVon(p);
}

/**
 * Stand der Pflichtfotos eines Projekts. Liefert null ohne Liste, sonst
 * { liste, punkte: [{ id, titel, erledigt, foto }], fehlen, erledigt, gesamt }.
 * p.pflichtfotos: { punktId: { akteId?, am, von?, manuell? } }
 */
export function pflichtfotoStand(p, betrieb = {}) {
  const liste = listeVon(p);
  if (liste === 'keine') return null;
  const titel = fotolisten(betrieb)[liste] || [];
  if (!titel.length) return null;
  const da = p?.pflichtfotos || {};
  const punkte = titel.map((t) => { const id = punktId(t); return { id, titel: t, erledigt: !!da[id], foto: da[id] || null }; });
  const erledigt = punkte.filter((x) => x.erledigt).length;
  return { liste, punkte, erledigt, gesamt: punkte.length, fehlen: punkte.filter((x) => !x.erledigt) };
}

/** Für das Baustellenblatt der Mitarbeiter-App. */
export function pflichtfotosFuerBaustelle(p, betrieb = {}) {
  const s = pflichtfotoStand(p, betrieb);
  return s ? { liste: s.liste, punkte: s.punkte.map((x) => ({ id: x.id, titel: x.titel, erledigt: x.erledigt })) } : null;
}

/** Punkt abhaken (Foto aus der Meldung oder vom Büro zugeordnet) bzw. lösen. */
export function mitPflichtfoto(p, id, eintrag) {
  const neu = { ...(p.pflichtfotos || {}) };
  if (eintrag) neu[id] = eintrag; else delete neu[id];
  return { ...p, pflichtfotos: neu };
}

/** Hinweistext, wenn vor Rechnung oder Netzanmeldung noch Fotos fehlen ('' wenn vollständig). */
export function fehlendeFotosText(stand) {
  if (!stand || !stand.fehlen.length) return '';
  const namen = stand.fehlen.slice(0, 3).map((x) => x.titel).join(', ');
  return `${stand.fehlen.length} von ${stand.gesamt} ${stand.fehlen.length === 1 ? 'Pflichtfoto fehlt' : 'Pflichtfotos fehlen'}: ${namen}${stand.fehlen.length > 3 ? ' …' : ''}`;
}
