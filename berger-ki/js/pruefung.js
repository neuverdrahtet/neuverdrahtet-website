// Prüfprotokolle für elektrische Anlagen: Erstprüfung (DIN VDE 0100-600) und
// Wiederholungsprüfung (DIN VDE 0105-100). Reine Logik ohne DOM.
//
// Die Bewertung ist eine Hilfe aus üblichen Grenzwerten. Maßgeblich bleibt das
// Urteil der prüfenden Elektrofachkraft; sie kann jeden Stromkreis von Hand
// auf „in Ordnung“ oder „Mangel“ setzen.

export const ARTEN = {
  erst: 'Erstprüfung (DIN VDE 0100-600)',
  wiederholung: 'Wiederholungsprüfung (DIN VDE 0105-100)',
  aenderung: 'Prüfung nach Änderung/Erweiterung (DIN VDE 0100-600)',
};
export const NETZFORMEN = ['TN-C-S', 'TN-S', 'TN-C', 'TT', 'IT'];
export const SCHUTZ = ['B', 'C', 'D', 'K', 'gG', 'NH'];
/** Abschaltstrom Ia als Vielfaches von In (obere Grenze des magnetischen Auslösers). */
const IA_FAKTOR = { B: 5, C: 10, D: 20, K: 14 };
export const RCD_TYPEN = ['A', 'F', 'B', 'AC', 'A-S', 'B-S'];

export const BESICHTIGUNG = [
  ['betriebsmittel', 'Auswahl und Errichtung der Betriebsmittel (Herstellerangaben, äußere Einflüsse)'],
  ['beruehrung', 'Basisschutz: keine aktiven Teile berührbar, Abdeckungen und Gehäuse vollständig'],
  ['schutzleiter', 'Schutzleiter, Neutralleiter und Leiterfarben richtig ausgeführt'],
  ['verbindungen', 'Leiterverbindungen und Klemmstellen fest und fachgerecht'],
  ['querschnitte', 'Leitungsquerschnitte passend zu Belastung, Absicherung und Spannungsfall'],
  ['schutzorgane', 'Schutz- und Überwachungseinrichtungen richtig ausgewählt und eingestellt'],
  ['rcd', 'Fehlerstromschutz (RCD) vorhanden, wo gefordert (z. B. Steckdosen bis 32 A, Bad)'],
  ['trennen', 'Trenn- und Schaltgeräte vorhanden und zugänglich'],
  ['potential', 'Schutzpotentialausgleich (Haupterdungsschiene) vorhanden und angeschlossen'],
  ['brandschutz', 'Brandschutz, Abschottungen und Wärmeabfuhr beachtet'],
  ['kennzeichnung', 'Stromkreise und Verteiler beschriftet, Warnhinweise vorhanden'],
  ['ueberspannung', 'Überspannungsschutz vorhanden, wo gefordert'],
  ['unterlagen', 'Schaltpläne und Dokumentation vorhanden'],
];
export const ERPROBUNG = [
  ['rcd-taste', 'RCD über Prüftaste ausgelöst'],
  ['funktion', 'Funktion von Schaltern, Steuerungen und Verriegelungen'],
  ['drehfeld', 'Rechtsdrehfeld an Drehstromsteckdosen'],
  ['not-aus', 'Not-Aus / Hauptschalter wirksam'],
];
export const ZUSTAENDE = { ok: 'in Ordnung', mangel: 'Mangel', entfaellt: 'entfällt' };

export const GRENZ = {
  risoMin: 1.0, // MΩ bei 500 V Messspannung (Anlagen bis 500 V)
  risoMinSelv: 0.5, // MΩ bei 250 V (SELV/PELV)
  zsFaktor: 2 / 3, // Messwert bei Raumtemperatur: Erwärmung der Leiter im Fehlerfall berücksichtigen
  rcdZeit: 300, // ms bei IΔn (unverzögert)
  rcdZeitS: [130, 500], // ms bei IΔn (selektiv)
  ub: 50, // V Berührungsspannung
  rpeHinweis: 1.0, // Ω, darüber Hinweis
};

/** Zahl aus Eingabe ("0,45" oder "0.45"); leer → null. */
export function zahl(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().replace(/\s/g, '').replace(',', '.');
  if (!s) return null;
  const n = Number(s.replace(/^[<>≤≥]/, ''));
  return Number.isFinite(n) ? n : null;
}

const fmt = (n, stellen = 2) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: stellen }).format(n);

/** Größte zulässige Schleifenimpedanz (Messwert) für die Abschaltung über das Schutzorgan. */
export function zsGrenze(sk, { u0 = 230 } = {}) {
  const f = IA_FAKTOR[sk.schutz];
  const inn = zahl(sk.in);
  if (!f || !inn) return null;
  const ia = f * inn;
  return { ia, zsMax: u0 / ia, zsMess: (u0 / ia) * GRENZ.zsFaktor };
}

/**
 * Bewertung eines Stromkreises aus den Messwerten.
 * Liefert { status: 'ok'|'mangel'|'offen', meldungen: [{art:'mangel'|'hinweis', text}], ik }.
 */
export function bewerteStromkreis(sk, { u0 = 230 } = {}) {
  const m = [];
  const mangel = (text) => m.push({ art: 'mangel', text });
  const hinweis = (text) => m.push({ art: 'hinweis', text });
  let gemessen = false;

  const riso = zahl(sk.riso);
  if (riso !== null) {
    gemessen = true;
    const min = sk.selv ? GRENZ.risoMinSelv : GRENZ.risoMin;
    if (riso < min) mangel(`Isolationswiderstand ${fmt(riso)} MΩ unter ${fmt(min)} MΩ`);
  }
  const rpe = zahl(sk.rpe);
  if (rpe !== null) {
    gemessen = true;
    if (rpe > GRENZ.rpeHinweis) hinweis(`Schutzleiterwiderstand ${fmt(rpe)} Ω auffällig hoch – Verbindung und Leitungslänge prüfen`);
  }
  const zs = zahl(sk.zs);
  const rcd = zahl(sk.rcd);
  let ik = null;
  if (zs !== null && zs > 0) {
    gemessen = true;
    ik = u0 / zs;
    const g = zsGrenze(sk, { u0 });
    if (g) {
      if (zs > g.zsMess) {
        if (rcd && zs * (rcd / 1000) <= u0) hinweis(`Zs ${fmt(zs)} Ω über ${fmt(g.zsMess)} Ω für ${sk.schutz}${fmt(zahl(sk.in), 1)} – Abschaltung nur über den RCD (${fmt(rcd, 0)} mA)`);
        else mangel(`Schleifenimpedanz ${fmt(zs)} Ω zu hoch (zulässig ${fmt(g.zsMess)} Ω für ${sk.schutz}${fmt(zahl(sk.in), 1)})`);
      }
    } else if (sk.schutz) {
      hinweis(`Schutzorgan ${sk.schutz}: Abschaltbedingung bitte nach Kennlinie prüfen`);
    }
  }
  const ta = zahl(sk.ta);
  const ia = zahl(sk.ia);
  const ub = zahl(sk.ub);
  if (rcd && (ta !== null || ia !== null || ub !== null)) {
    gemessen = true;
    const selektiv = /S$/.test(sk.rcdTyp || '');
    if (ta !== null) {
      if (selektiv && (ta < GRENZ.rcdZeitS[0] || ta > GRENZ.rcdZeitS[1])) mangel(`Auslösezeit ${fmt(ta, 0)} ms außerhalb ${GRENZ.rcdZeitS[0]}–${GRENZ.rcdZeitS[1]} ms (selektiver RCD)`);
      if (!selektiv && ta > GRENZ.rcdZeit) mangel(`Auslösezeit ${fmt(ta, 0)} ms über ${GRENZ.rcdZeit} ms`);
    }
    if (ia !== null && (ia > rcd || ia < rcd / 2)) mangel(`Auslösestrom ${fmt(ia, 1)} mA außerhalb ${fmt(rcd / 2, 1)}–${fmt(rcd, 0)} mA`);
    if (ub !== null && ub > GRENZ.ub) mangel(`Berührungsspannung ${fmt(ub, 1)} V über ${GRENZ.ub} V`);
  }
  if (sk.urteil === 'ok') return { status: 'ok', meldungen: m, ik, vonHand: true };
  if (sk.urteil === 'mangel') return { status: 'mangel', meldungen: m, ik, vonHand: true };
  const status = m.some((x) => x.art === 'mangel') ? 'mangel' : gemessen ? 'ok' : 'offen';
  return { status, meldungen: m, ik };
}

/** Gesamtbewertung: Mängel aus Besichtigung, Erprobung und Messungen. */
export function bewertePruefung(pr) {
  const u0 = zahl(pr.u0) || 230;
  const stromkreise = (pr.stromkreise || []).map((sk) => ({ sk, b: bewerteStromkreis(sk, { u0 }) }));
  const maengel = [];
  for (const [k, t] of BESICHTIGUNG) if (pr.besichtigung?.[k] === 'mangel') maengel.push(`Besichtigung: ${t}`);
  for (const [k, t] of ERPROBUNG) if (pr.erprobung?.[k] === 'mangel') maengel.push(`Erprobung: ${t}`);
  for (const { sk, b } of stromkreise) {
    if (b.status !== 'mangel') continue;
    const name = `Stromkreis ${sk.nr || ''}${sk.bezeichnung ? ` (${sk.bezeichnung})` : ''}`.replace(/\s+/g, ' ').trim();
    const texte = b.meldungen.filter((x) => x.art === 'mangel').map((x) => x.text);
    maengel.push(`${name}: ${texte.length ? texte.join('; ') : 'Mangel festgestellt'}`);
  }
  const pa = zahl(pr.potentialausgleich);
  if (pa !== null && pa > GRENZ.rpeHinweis) maengel.push(`Schutzpotentialausgleich: ${fmt(pa)} Ω auffällig hoch`);
  const offen = stromkreise.filter(({ b }) => b.status === 'offen').length;
  const besichtigt = BESICHTIGUNG.filter(([k]) => pr.besichtigung?.[k]).length;
  return { stromkreise, maengel, offen, besichtigt, ok: maengel.length === 0 };
}

let zaehler = 0;
const neueId = () => `sk${Date.now().toString(36)}${(zaehler++).toString(36)}`;

/** Leerer Stromkreis (optional Kopie der Stammdaten eines alten, ohne Messwerte). */
export function neuerStromkreis(vorlage = {}, idFn = neueId) {
  return {
    id: idFn(), nr: vorlage.nr || '', bezeichnung: vorlage.bezeichnung || '',
    leitung: vorlage.leitung || 'NYM-J', querschnitt: vorlage.querschnitt || '1,5', adern: vorlage.adern || '3',
    schutz: vorlage.schutz || 'B', in: vorlage.in || '16', rcd: vorlage.rcd ?? '30', rcdTyp: vorlage.rcdTyp || 'A',
    rpe: '', riso: '', zs: '', ta: '', ia: '', ub: '', urteil: '', selv: !!vorlage.selv,
  };
}

/** Neues Protokoll; mit `vorlage` (älteres Protokoll) werden Kopfdaten und Stromkreise ohne Messwerte übernommen. */
export function neuePruefung({ id, datum, pruefer = '', anlage = '', art = 'erst', vorlage = null, idFn = neueId } = {}) {
  return {
    id, art: vorlage ? 'wiederholung' : art, datum, pruefer: pruefer || vorlage?.pruefer || '',
    anlage: anlage || vorlage?.anlage || '', netz: vorlage?.netz || 'TN-C-S', u0: vorlage?.u0 || '230', spannung: vorlage?.spannung || '230/400 V',
    netzbetreiber: vorlage?.netzbetreiber || '', messgeraet: vorlage?.messgeraet || '', kalibriertBis: vorlage?.kalibriertBis || '',
    besichtigung: {}, erprobung: {}, potentialausgleich: '', erdung: '',
    stromkreise: (vorlage?.stromkreise || []).map((sk) => neuerStromkreis(sk, idFn)),
    maengel: '', naechste: '', abgeschlossen: false, unterschrift: null,
  };
}

/** Vorschlag für die nächste Prüfung (Jahre ab Prüfdatum). */
export function naechsterTermin(datum, jahre = 4) {
  const d = new Date(`${datum}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCFullYear(d.getUTCFullYear() + jahre);
  return d.toISOString().slice(0, 10);
}

/** Alle Protokolle der Projekte eines Kunden, neueste zuerst (für die Übernahme). */
export function fruehereProtokolle(projekte, { kundeId, ohneId = null } = {}) {
  return projekte
    .filter((p) => kundeId && p.kundeId === kundeId)
    .flatMap((p) => (p.pruefungen || []).filter((pr) => pr.id !== ohneId && (pr.stromkreise || []).length).map((pr) => ({ projekt: p, pr })))
    .sort((a, b) => String(b.pr.datum).localeCompare(String(a.pr.datum)));
}

/**
 * Fällige Wiederholungsprüfungen: je Kunde und Anlage zählt das neueste
 * abgeschlossene Protokoll; gemeldet, wenn dessen nächster Termin in den
 * kommenden `tage` Tagen liegt oder schon überschritten ist.
 */
export function faelligePruefungen(projekte, { heute, tage = 60 } = {}) {
  const grenze = new Date(`${heute}T12:00:00Z`);
  grenze.setUTCDate(grenze.getUTCDate() + tage);
  const bis = grenze.toISOString().slice(0, 10);
  const neueste = new Map();
  for (const p of projekte) {
    for (const pr of p.pruefungen || []) {
      if (!pr.abgeschlossen) continue;
      const key = `${p.kundeId || p.id}|${String(pr.anlage || '').trim().toLowerCase()}`;
      const alt = neueste.get(key);
      if (!alt || String(pr.datum) > String(alt.pr.datum)) neueste.set(key, { projekt: p, pr });
    }
  }
  return [...neueste.values()]
    .filter(({ pr }) => pr.naechste && pr.naechste <= bis)
    .map((x) => ({ ...x, ueberfaellig: x.pr.naechste < heute }))
    .sort((a, b) => a.pr.naechste.localeCompare(b.pr.naechste));
}
