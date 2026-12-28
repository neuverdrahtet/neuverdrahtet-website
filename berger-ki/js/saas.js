// Runde 35 – Plattformverwaltung für den Softwarebetreiber (SaaS).
// Reine Logik ohne DOM und ohne Zahlungsanbieter – in Node testbar
// (tests/saas.test.mjs).
//
// Grundsätze:
// - Tarife, Preise und Grenzen stehen zentral in einer Konfiguration
//   (plattform/daten/einstellungen/tarife) und lassen sich ändern, ohne Code.
// - Es werden KEINE echten Abonnements oder Zahlungen ausgelöst. Rechnungen an
//   Softwarekunden entstehen nur als Entwurf; der Zahlungsstatus wird von Hand
//   gepflegt. Echte Abrechnung braucht eine gesonderte Freigabe.
// - Löschung eines Betriebs nur kontrolliert: Kündigung → Datenexport angeboten
//   → Frist → Freigabe durch eine zweite Person.
// - Supportzugriffe werden immer mit Grund, Person, Zeitraum und Zustimmung
//   des Betriebs dokumentiert.

export const SAAS_HINWEIS = 'Plattformverwaltung ohne echte Zahlungen: Abonnements und Rechnungen sind Entwürfe, bis die Abrechnung gesondert freigegeben ist.';

/** Vorschlagswerte – Preise bewusst nicht festgelegt (null = noch offen). */
export const TARIFE_STANDARD = {
  solo: { name: 'Crafturio Solo', preisMonat: null, preisJahr: null, benutzer: 1, kiMonat: 50, speicherGb: 5, testTage: 30, funktionen: ['Angebote', 'Rechnungen', 'Kunden', 'Zeiten'] },
  team: { name: 'Crafturio Team', preisMonat: null, preisJahr: null, benutzer: 5, kiMonat: 300, speicherGb: 25, testTage: 30, funktionen: ['Alles aus Solo', 'Mitarbeiter-App', 'Plantafel', 'Lager'] },
  business: { name: 'Crafturio Business', preisMonat: null, preisJahr: null, benutzer: 20, kiMonat: 1000, speicherGb: 100, testTage: 30, funktionen: ['Alles aus Team', 'Chef-Cockpit', 'Schnittstellen', 'Rollenprofile'] },
  enterprise: { name: 'Crafturio Enterprise', preisMonat: null, preisJahr: null, benutzer: null, kiMonat: null, speicherGb: null, testTage: 30, funktionen: ['Alles aus Business', 'Individuelle Grenzen', 'Eigene Verträge'] },
};
export const TARIF_REIHENFOLGE = ['solo', 'team', 'business', 'enterprise'];

export const BETRIEB_STATUS = {
  registriert: 'Registriert – E-Mail nicht bestätigt',
  bestaetigt: 'E-Mail bestätigt',
  test: 'Testphase',
  aktiv: 'Aktiv',
  ueberfaellig: 'Zahlung überfällig',
  gesperrt: 'Gesperrt',
  gekuendigt: 'Gekündigt',
  loeschung: 'Löschung angefordert',
  geloescht: 'Gelöscht',
};
export const ZAHLUNG_STATUS = { keine: 'Keine Abrechnung', offen: 'Offen', bezahlt: 'Bezahlt', ueberfaellig: 'Überfällig', erlassen: 'Erlassen' };
export const TICKET_STATUS = { neu: 'Neu', bearbeitung: 'In Bearbeitung', wartet: 'Wartet auf Kunde', geschlossen: 'Geschlossen' };
export const TICKET_PRIO = { niedrig: 'Niedrig', normal: 'Normal', hoch: 'Hoch', kritisch: 'Kritisch' };
export const SYSTEM_KOMPONENTEN = { app: 'App (PWA)', worker: 'KI-Worker', datenbank: 'Datenbank (Firestore)', speicher: 'Dateispeicher', mail: 'E-Mail-Versand', push: 'Push-Nachrichten' };
export const KOMPONENTEN_STATUS = { ok: 'Betriebsbereit', gestoert: 'Gestört', wartung: 'Wartung', unbekannt: 'Unbekannt' };
export const LOESCH_FRIST_TAGE = 30;

const txt = (v, n = 500) => String(v ?? '').trim().slice(0, n);
const num = (v) => { if (v === null || v === '' || v === undefined) return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };
const iso = (d) => (d instanceof Date ? d.toISOString() : String(d || ''));
const tag = (d) => iso(d).slice(0, 10);
const plusTage = (d, n) => new Date(Date.parse(`${tag(d)}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const neuId = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// ---------------------------------------------------------------------------
// Tarife
// ---------------------------------------------------------------------------
/** Einen Tarif prüfen/normalisieren. Fehler werfen bei unsinnigen Werten. */
export function tarifNormal(t = {}, schluessel = '') {
  const name = txt(t.name, 60);
  if (!name) throw new Error(`Tarif ${schluessel}: Name fehlt.`);
  const preisMonat = num(t.preisMonat);
  const preisJahr = num(t.preisJahr);
  if (preisJahr !== null && preisMonat !== null && preisJahr > preisMonat * 12) throw new Error(`Tarif ${name}: Jahrespreis über 12 Monatspreisen.`);
  const grenze = (v) => (v === null || v === '' || v === undefined || v === 'unbegrenzt' ? null : Math.round(num(v) ?? 0));
  const benutzer = grenze(t.benutzer);
  if (benutzer !== null && benutzer < 1) throw new Error(`Tarif ${name}: mindestens 1 Benutzer.`);
  return {
    name, preisMonat, preisJahr, benutzer, kiMonat: grenze(t.kiMonat), speicherGb: grenze(t.speicherGb),
    testTage: Math.max(0, Math.min(90, Math.round(num(t.testTage) ?? 30))),
    funktionen: (Array.isArray(t.funktionen) ? t.funktionen : String(t.funktionen || '').split(/[,\n]/)).map((f) => txt(f, 60)).filter(Boolean).slice(0, 30),
    aktiv: t.aktiv !== false,
  };
}

/** Konfiguration aus Standard + gespeicherten Änderungen. */
export function tarife(gespeichert = {}) {
  const out = {};
  for (const k of TARIF_REIHENFOLGE) out[k] = tarifNormal({ ...TARIFE_STANDARD[k], ...(gespeichert[k] || {}) }, k);
  return out;
}

export const unbegrenzt = (x) => x === null || x === undefined;
export const preisText = (t) => (t.preisMonat === null ? 'Preis noch nicht festgelegt' : `${t.preisMonat.toFixed(2).replace('.', ',')} € / Monat netto`);

// ---------------------------------------------------------------------------
// Betriebe: Lebenszyklus
// ---------------------------------------------------------------------------
export function betriebRegistrieren({ betriebId, firmenname, email, tarif = 'solo' } = {}, { jetzt = new Date() } = {}) {
  if (!/^[A-Za-z0-9_-]{6,60}$/.test(String(betriebId || ''))) throw new Error('Ungültige Betriebskennung.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email || ''))) throw new Error('Bitte eine gültige E-Mail-Adresse angeben.');
  if (!TARIFE_STANDARD[tarif]) throw new Error('Unbekannter Tarif.');
  return {
    id: betriebId, firmenname: txt(firmenname, 120) || 'Neuer Betrieb', email: txt(email, 120).toLowerCase(), tarif,
    status: 'registriert', registriertAm: iso(jetzt), zahlung: 'keine', nutzung: { benutzer: 1, kiMonat: 0, speicherMb: 0 },
    verlauf: [{ am: iso(jetzt), aktion: 'registriert' }],
  };
}

function mitVerlauf(b, aktion, extra = {}, { jetzt = new Date(), von = '' } = {}) {
  return { ...b, ...extra, verlauf: [...(b.verlauf || []), { am: iso(jetzt), aktion, ...(von ? { von } : {}), ...(extra.grund ? { grund: extra.grund } : {}) }] };
}

/** E-Mail bestätigt (Bestätigung kommt aus Firebase Auth emailVerified) → Testphase startet. */
export function emailBestaetigt(b, cfg, { jetzt = new Date() } = {}) {
  if (b.status !== 'registriert') return b;
  const t = cfg[b.tarif] || cfg.solo;
  return mitVerlauf(b, 'E-Mail bestätigt, Testphase gestartet', { status: 'test', bestaetigtAm: iso(jetzt), testBis: plusTage(jetzt, t.testTage) }, { jetzt });
}

/** Lizenz aktivieren (nach Testphase). Ohne Freigabe der Abrechnung: Zahlung bleibt „keine“. */
export function lizenzAktivieren(b, { abrechnungFreigegeben = false, jetzt = new Date(), von = '' } = {}) {
  if (!['test', 'bestaetigt', 'ueberfaellig', 'gesperrt'].includes(b.status)) throw new Error(`Aktivieren aus „${BETRIEB_STATUS[b.status]}“ nicht möglich.`);
  return mitVerlauf(b, 'Lizenz aktiviert', { status: 'aktiv', aktivSeit: b.aktivSeit || tag(jetzt), zahlung: abrechnungFreigegeben ? 'offen' : 'keine' }, { jetzt, von });
}

/** Status aus Datum ableiten (Testphase abgelaufen, Kündigung wirksam, Zahlung überfällig). */
export function statusHeute(b, { heute }) {
  if (b.status === 'test' && b.testBis && heute > b.testBis) return { ...b, statusHinweis: 'Testphase abgelaufen – Lizenz aktivieren oder sperren.' };
  if (b.status === 'gekuendigt' && b.kuendigungZum && heute > b.kuendigungZum) return { ...b, statusHinweis: `Vertrag endete am ${b.kuendigungZum} – Datenexport anbieten, danach Löschung.` };
  if (b.status === 'aktiv' && b.zahlung === 'ueberfaellig') return { ...b, statusHinweis: 'Zahlung überfällig.' };
  return { ...b, statusHinweis: '' };
}

/** Kontingente prüfen: Anteil je Grenze, Warnung ab 80 %, über 100 % gesperrt. */
export function kontingente(b, cfg) {
  const t = cfg[b.tarif] || cfg.solo;
  const n = b.nutzung || {};
  const eintrag = (titel, ist, grenze, einheit) => {
    if (unbegrenzt(grenze)) return { titel, ist, grenze: null, einheit, prozent: null, stufe: 'ok' };
    const prozent = grenze > 0 ? Math.round((ist / grenze) * 100) : 100;
    return { titel, ist, grenze, einheit, prozent, stufe: prozent > 100 ? 'ueber' : prozent >= 80 ? 'warn' : 'ok' };
  };
  return [
    eintrag('Benutzer', n.benutzer || 0, t.benutzer, ''),
    eintrag('KI-Aufrufe diesen Monat', n.kiMonat || 0, t.kiMonat, ''),
    eintrag('Speicher', Math.round(((n.speicherMb || 0) / 1024) * 10) / 10, t.speicherGb, 'GB'),
  ];
}

/** Tarifwechsel: Herabstufung nur, wenn die Nutzung in die neuen Grenzen passt. */
export function tarifWechseln(b, neu, cfg, { jetzt = new Date(), von = '' } = {}) {
  if (!cfg[neu]) throw new Error('Unbekannter Tarif.');
  if (neu === b.tarif) return b;
  const probe = kontingente({ ...b, tarif: neu }, cfg).filter((k) => k.stufe === 'ueber');
  if (probe.length) throw new Error(`Wechsel zu ${cfg[neu].name} nicht möglich: ${probe.map((k) => `${k.titel} ${k.ist}${k.einheit ? ` ${k.einheit}` : ''} > ${k.grenze}`).join(', ')}.`);
  const richtung = TARIF_REIHENFOLGE.indexOf(neu) > TARIF_REIHENFOLGE.indexOf(b.tarif) ? 'Hochstufung' : 'Herabstufung';
  return mitVerlauf(b, `${richtung}: ${cfg[b.tarif]?.name || b.tarif} → ${cfg[neu].name}`, { tarif: neu, tarifSeit: tag(jetzt) }, { jetzt, von });
}

export function zahlungSetzen(b, status, { jetzt = new Date(), von = '', grund = '' } = {}) {
  if (!ZAHLUNG_STATUS[status]) throw new Error('Unbekannter Zahlungsstatus.');
  return mitVerlauf(b, `Zahlungsstatus: ${ZAHLUNG_STATUS[status]}`, { zahlung: status, ...(grund ? { grund: txt(grund, 200) } : {}) }, { jetzt, von });
}

export function sperren(b, grund, { jetzt = new Date(), von = '' } = {}) {
  if (!txt(grund)) throw new Error('Bitte einen Grund für die Sperre angeben.');
  return mitVerlauf(b, 'Gesperrt', { status: 'gesperrt', grund: txt(grund, 200) }, { jetzt, von });
}

/** Kündigung zum Monatsende (frühestens zum Ende des laufenden Monats). */
export function kuendigen(b, { zum = '', jetzt = new Date(), von = '', grund = '' } = {}) {
  if (['gekuendigt', 'loeschung', 'geloescht'].includes(b.status)) throw new Error('Bereits gekündigt.');
  const h = tag(jetzt);
  const monatsende = new Date(Date.UTC(Number(h.slice(0, 4)), Number(h.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const datum = /^\d{4}-\d{2}-\d{2}$/.test(zum) && zum >= monatsende ? zum : monatsende;
  return mitVerlauf(b, `Gekündigt zum ${datum}`, { status: 'gekuendigt', kuendigungZum: datum, ...(grund ? { grund: txt(grund, 200) } : {}) }, { jetzt, von });
}

export function exportBereitgestellt(b, { jetzt = new Date(), von = '' } = {}) {
  return mitVerlauf(b, 'Datenexport bereitgestellt', { exportAm: iso(jetzt) }, { jetzt, von });
}

/** Löschung anfordern: nur nach Kündigung und Vertragsende, mit Frist. */
export function loeschungAnfordern(b, { jetzt = new Date(), von = '' } = {}) {
  if (b.status !== 'gekuendigt') throw new Error('Löschen nur nach Kündigung.');
  if (b.kuendigungZum && tag(jetzt) <= b.kuendigungZum) throw new Error(`Der Vertrag läuft noch bis ${b.kuendigungZum}.`);
  if (!b.exportAm) throw new Error('Vor der Löschung den Datenexport bereitstellen.');
  return mitVerlauf(b, 'Löschung angefordert', { status: 'loeschung', loeschungAngefordertAm: iso(jetzt), loeschungAngefordertVon: von, loeschungFruehestens: plusTage(jetzt, LOESCH_FRIST_TAGE) }, { jetzt, von });
}

/** Löschung freigeben: zweite Person, Frist abgelaufen. Liefert den Löschauftrag (Ausführung serverseitig). */
export function loeschungFreigeben(b, { jetzt = new Date(), von = '' } = {}) {
  if (b.status !== 'loeschung') throw new Error('Keine Löschung angefordert.');
  if (!von || von === b.loeschungAngefordertVon) throw new Error('Die Freigabe muss eine zweite Person erteilen.');
  if (tag(jetzt) < b.loeschungFruehestens) throw new Error(`Löschung frühestens ab ${b.loeschungFruehestens}.`);
  return mitVerlauf(b, 'Löschung freigegeben', { status: 'geloescht', geloeschtAm: iso(jetzt), loeschFreigabeVon: von }, { jetzt, von });
}

// ---------------------------------------------------------------------------
// Rechnungen an Softwarekunden (nur Entwürfe)
// ---------------------------------------------------------------------------
export function rechnungsEntwurf(b, cfg, { monat, steuersatz = 19 } = {}) {
  const t = cfg[b.tarif];
  if (!t) throw new Error('Unbekannter Tarif.');
  if (t.preisMonat === null) throw new Error(`Für ${t.name} ist noch kein Preis festgelegt.`);
  if (!/^\d{4}-\d{2}$/.test(String(monat || ''))) throw new Error('Monat im Format JJJJ-MM angeben.');
  if (['test', 'registriert', 'bestaetigt', 'geloescht'].includes(b.status)) throw new Error('Für diesen Status wird nichts berechnet.');
  const netto = Math.round(t.preisMonat * 100) / 100;
  const ust = Math.round(netto * steuersatz) / 100;
  return {
    id: `sr-${b.id}-${monat}`, betriebId: b.id, monat, positionen: [{ text: `${t.name} – ${monat}`, netto }],
    netto, steuersatz, ust, brutto: Math.round((netto + ust) * 100) / 100, status: 'entwurf', hinweis: 'Entwurf – Versand und Einzug erst nach Freigabe der Abrechnung.',
  };
}

// ---------------------------------------------------------------------------
// Kostenkontrolle
// ---------------------------------------------------------------------------
/** Kosten je Betrieb aus KI-Aufrufen und Speicher, gegen den Tarifpreis. Kostensätze vom Betreiber. */
export function kostenkontrolle(betriebe = [], cfg, { kostenJeKi = 0, kostenJeGb = 0 } = {}) {
  return betriebe.filter((b) => b.status !== 'geloescht').map((b) => {
    const n = b.nutzung || {};
    const kosten = Math.round(((n.kiMonat || 0) * kostenJeKi + ((n.speicherMb || 0) / 1024) * kostenJeGb) * 100) / 100;
    const erloes = cfg[b.tarif]?.preisMonat;
    return { id: b.id, firmenname: b.firmenname, tarif: b.tarif, kosten, erloes: erloes ?? null, marge: erloes === null || erloes === undefined ? null : Math.round((erloes - kosten) * 100) / 100 };
  }).sort((a, b) => (a.marge ?? Infinity) - (b.marge ?? Infinity));
}

// ---------------------------------------------------------------------------
// Support: Tickets und dokumentierte Zugriffe
// ---------------------------------------------------------------------------
export function ticket(e = {}, { id, jetzt = new Date(), von = '' } = {}) {
  if (!txt(e.betreff)) throw new Error('Bitte einen Betreff angeben.');
  return {
    id: id || neuId('t'), betriebId: txt(e.betriebId, 60), betreff: txt(e.betreff, 160), text: txt(e.text, 4000),
    prio: TICKET_PRIO[e.prio] ? e.prio : 'normal', status: 'neu', erstelltAm: iso(jetzt), erstelltVon: txt(von, 80), antworten: [],
  };
}

export function ticketAntwort(t, { text, status, von = '', jetzt = new Date() } = {}) {
  if (!txt(text) && !status) throw new Error('Antwort oder Status angeben.');
  return {
    ...t, status: TICKET_STATUS[status] ? status : t.status, geaendertAm: iso(jetzt),
    antworten: [...(t.antworten || []), { am: iso(jetzt), von: txt(von, 80), text: txt(text, 4000), ...(status && status !== t.status ? { status } : {}) }],
  };
}

/** Supportzugriff: nur mit Grund, Zustimmung des Betriebs (oder Notfall mit Begründung) und begrenzter Dauer. */
export function supportZugriff(e = {}, { id, jetzt = new Date(), von = '' } = {}) {
  if (!txt(e.betriebId)) throw new Error('Betrieb fehlt.');
  if (!txt(e.grund)) throw new Error('Bitte den Grund des Zugriffs angeben.');
  if (!von) throw new Error('Person fehlt.');
  const notfall = e.notfall === true || e.notfall === 'true';
  if (!e.zustimmung && !notfall) throw new Error('Zugriff nur mit Zustimmung des Betriebs (oder als begründeter Notfall).');
  const minuten = Math.max(5, Math.min(480, Math.round(num(e.minuten) ?? 60)));
  return {
    id: id || neuId('s'), betriebId: txt(e.betriebId, 60), ticketId: txt(e.ticketId, 60), grund: txt(e.grund, 500),
    zustimmung: txt(e.zustimmung, 200), notfall, von: txt(von, 80), beginn: iso(jetzt), ende: new Date(Date.parse(iso(jetzt)) + minuten * 6e4).toISOString(), minuten,
  };
}
export const zugriffAktiv = (z, jetzt = new Date()) => iso(jetzt) >= z.beginn && iso(jetzt) < z.ende && !z.beendetAm;

// ---------------------------------------------------------------------------
// System: Status, Fehler, Wartung, Versionen
// ---------------------------------------------------------------------------
export function systemZustand(komponenten = {}) {
  const liste = Object.keys(SYSTEM_KOMPONENTEN).map((k) => ({ k, titel: SYSTEM_KOMPONENTEN[k], status: KOMPONENTEN_STATUS[komponenten[k]?.status] ? komponenten[k].status : 'unbekannt', seit: komponenten[k]?.seit || '', text: komponenten[k]?.text || '' }));
  const gesamt = liste.some((x) => x.status === 'gestoert') ? 'gestoert' : liste.some((x) => x.status === 'wartung') ? 'wartung' : liste.every((x) => x.status === 'ok') ? 'ok' : 'unbekannt';
  return { liste, gesamt };
}

export function wartungsmeldung(e = {}, { id } = {}) {
  const von = iso(e.von), bis = iso(e.bis);
  if (!von || !bis || bis <= von) throw new Error('Bitte Beginn und Ende der Wartung angeben (Ende nach Beginn).');
  if (!txt(e.text)) throw new Error('Bitte einen Text für die Meldung angeben.');
  return { id: id || neuId('w'), von, bis, text: txt(e.text, 500), komponenten: (e.komponenten || []).filter((k) => SYSTEM_KOMPONENTEN[k]) };
}
export const aktiveWartungen = (liste = [], jetzt = new Date()) => liste.filter((w) => iso(jetzt) < w.bis && Date.parse(w.von) - Date.parse(iso(jetzt)) < 7 * 864e5);

/** Fehlermeldungen gruppieren (gleiche Meldung + Version). */
export function fehlerGruppen(fehler = []) {
  const m = new Map();
  for (const f of fehler) {
    const k = `${txt(f.meldung, 200)}|${txt(f.version, 20)}`;
    const g = m.get(k) || { meldung: txt(f.meldung, 200), version: txt(f.version, 20), anzahl: 0, betriebe: new Set(), zuletzt: '' };
    g.anzahl += 1; if (f.betriebId) g.betriebe.add(f.betriebId); if (String(f.am) > g.zuletzt) g.zuletzt = String(f.am);
    m.set(k, g);
  }
  return [...m.values()].map((g) => ({ ...g, betriebe: g.betriebe.size })).sort((a, b) => b.anzahl - a.anzahl || b.zuletzt.localeCompare(a.zuletzt));
}

export function version(e = {}) {
  if (!/^\d+\.\d+\.\d+$/.test(String(e.nummer || ''))) throw new Error('Version im Format 1.2.3 angeben.');
  return { nummer: e.nummer, datum: tag(e.datum || new Date()), text: txt(e.text, 2000), cache: txt(e.cache, 40), status: ['geplant', 'ausgerollt', 'zurueckgezogen'].includes(e.status) ? e.status : 'geplant' };
}

// ---------------------------------------------------------------------------
// Wiederherstellung einzelner Betriebe
// ---------------------------------------------------------------------------
/** Prüft eine Datensicherung (Export der App) gegen den Betrieb und liefert den Wiederherstellungsplan. */
export function wiederherstellungsPlan(sicherung, betriebId, { sammlungen = [] } = {}) {
  if (!sicherung || typeof sicherung !== 'object') throw new Error('Keine lesbare Datensicherung.');
  const quelle = sicherung.betrieb || sicherung.betriebId || sicherung.uid || '';
  if (quelle && quelle !== betriebId) throw new Error(`Die Sicherung gehört zu einem anderen Betrieb (${quelle}).`);
  const daten = sicherung.daten || sicherung.sammlungen || {};
  const zeilen = Object.entries(daten).map(([s, inhalt]) => ({ sammlung: s, anzahl: Array.isArray(inhalt) ? inhalt.length : Object.keys(inhalt || {}).length, bekannt: !sammlungen.length || sammlungen.includes(s) }));
  return {
    betriebId, erstellt: sicherung.erstelltAm || sicherung.datum || '', zeilen, unbekannt: zeilen.filter((z) => !z.bekannt).map((z) => z.sammlung),
    schritte: ['Supportzugriff mit Zustimmung des Betriebs dokumentieren', 'Aktuellen Stand des Betriebs zusätzlich sichern', 'Sicherung über „Datensicherung einspielen“ im Betrieb einspielen', 'Ergebnis mit dem Betrieb prüfen und im Ticket festhalten'],
  };
}
