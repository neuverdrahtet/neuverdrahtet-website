// Digitaler Firmenausweis in der Mitarbeiter-App: Foto, Name, Firma,
// Ausweis-Nr., gültig bis, QR-Code mit Klartext (keine Daten-URL, kein
// Login). Das Büro stellt aus, verlängert und sperrt (bei Austritt
// automatisch als Hinweis). Gespeichert am Mitarbeiter (m.ausweis),
// gespiegelt nach urlaubskonten. Reine Logik (tests/runde22.test.mjs).

export const AW_HINWEIS = 'Der Firmenausweis ersetzt nicht den Personalausweis oder Pass: Im Baugewerbe muss jeder Beschäftigte ein Ausweisdokument mitführen (§ 2a SchwarzArbG). Keine Rechtsberatung.';
export const AW_JAHRE = 2;
const txt = (s, n = 120) => String(s ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const iso = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '');
const dat = (d) => (d ? d.split('-').reverse().join('.') : '');
const plusJahre = (d, n) => `${Number(d.slice(0, 4)) + n}${d.slice(4)}`;

/** Nächste Ausweisnummer (z. B. FA-2026-007). */
export function naechsteAusweisNr(mitarbeiter = [], heute) {
  const j = heute.slice(0, 4);
  const max = mitarbeiter.map((m) => String(m.ausweis?.nr || '').match(new RegExp(`^FA-${j}-(\\d+)$`))).filter(Boolean).reduce((n, x) => Math.max(n, Number(x[1])), 0);
  return `FA-${j}-${String(max + 1).padStart(3, '0')}`;
}

/** Ausweis ausstellen oder verlängern. */
export function ausweisAusstellen(m, d = {}, { heute, nr, wer = '' } = {}) {
  const gueltigBis = iso(d.gueltigBis) || plusJahre(heute, AW_JAHRE);
  if (gueltigBis < heute) throw new Error('„Gültig bis“ liegt in der Vergangenheit.');
  if (m.austrittsdatum && m.austrittsdatum < heute) throw new Error('Der Mitarbeiter ist ausgeschieden – kein Ausweis.');
  const bis = m.austrittsdatum && m.austrittsdatum < gueltigBis ? m.austrittsdatum : gueltigBis;
  const foto = d.foto === undefined ? (m.ausweis?.foto || null) : d.foto && (d.foto.url || d.foto.pfad) ? { url: txt(d.foto.url, 600), pfad: txt(d.foto.pfad, 300) } : null;
  return { ...m, ausweis: { nr: m.ausweis?.nr && !m.ausweis.gesperrt ? m.ausweis.nr : nr, ausgestelltAm: heute, gueltigBis: bis, funktion: txt(d.funktion ?? m.ausweis?.funktion ?? m.position ?? '', 60), foto, gesperrt: false, gesperrtAm: '', sperrGrund: '', von: txt(wer, 80) } };
}

export function ausweisSperren(m, { heute, grund = '' } = {}) {
  if (!m.ausweis) throw new Error('Kein Ausweis ausgestellt.');
  return { ...m, ausweis: { ...m.ausweis, gesperrt: true, gesperrtAm: heute, sperrGrund: txt(grund, 120) || 'gesperrt' } };
}

/** 'gueltig' | 'bald' | 'abgelaufen' | 'gesperrt' | 'keiner' */
export function ausweisStatus(a, heute) {
  if (!a) return 'keiner';
  if (a.gesperrt) return 'gesperrt';
  if (a.gueltigBis < heute) return 'abgelaufen';
  const in30 = new Date(Date.parse(`${heute}T00:00:00Z`) + 30 * 864e5).toISOString().slice(0, 10);
  return a.gueltigBis <= in30 ? 'bald' : 'gueltig';
}
export const AW_STATUS = { gueltig: '✓ gültig', bald: '⚠ läuft bald ab', abgelaufen: '⛔ abgelaufen', gesperrt: '⛔ gesperrt', keiner: '– kein Ausweis' };

/** Hinweise fürs Büro: Austritt ohne Sperre, ablaufend. */
export function ausweisAufgaben(mitarbeiter = [], heute) {
  const l = [];
  for (const m of mitarbeiter) {
    if (m._geloescht || !m.ausweis) continue;
    const s = ausweisStatus(m.ausweis, heute);
    if (!m.ausweis.gesperrt && m.austrittsdatum && m.austrittsdatum < heute) l.push({ m, art: 'sperren', text: `Firmenausweis sperren: ${m.name || ''} (ausgeschieden ${dat(m.austrittsdatum)})` });
    else if (s === 'bald' || (s === 'abgelaufen' && !(m.austrittsdatum && m.austrittsdatum < heute))) l.push({ m, art: 'verlaengern', text: `Firmenausweis ${s === 'bald' ? 'läuft ab' : 'abgelaufen'}: ${m.name || ''} (${dat(m.ausweis.gueltigBis)})` });
  }
  return l;
}

/** Klartext im QR-Code. */
export function ausweisQrText(m, betrieb = {}) {
  const a = m.ausweis || {};
  return [
    'FIRMENAUSWEIS',
    txt(betrieb.firmenname, 80),
    txt(m.name, 80),
    a.funktion ? txt(a.funktion, 60) : '',
    `Nr. ${a.nr || ''}`,
    a.gesperrt ? 'GESPERRT' : `gültig bis ${dat(a.gueltigBis)}`,
    betrieb.telefon ? `Rückfrage: ${txt(betrieb.telefon, 40)}` : '',
  ].filter(Boolean).join('\n');
}

/** Spiegel für urlaubskonten (Mitarbeiter-App). */
export function ausweisSpiegel(m, betrieb = {}) {
  const a = m.ausweis;
  if (!a) return { ausweis: null };
  return { ausweis: { nr: a.nr, name: txt(m.name, 80), firma: txt(betrieb.firmenname, 80), funktion: a.funktion || '', gueltigBis: a.gueltigBis, ausgestelltAm: a.ausgestelltAm, gesperrt: !!a.gesperrt, fotoUrl: a.foto?.url || '', telefon: txt(betrieb.telefon, 40), qr: ausweisQrText(m, betrieb) } };
}
