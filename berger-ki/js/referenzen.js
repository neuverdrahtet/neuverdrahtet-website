// Referenzen & Fotofreigabe: Der Kunde willigt per Unterschrift ein, dass Fotos
// seines Auftrags als Referenz gezeigt werden (widerrufbar). Nur mit aktiver
// Freigabe kann ein Projekt als Referenz markiert werden. kunde.fotofreigabe,
// p.referenz; Referenzliste als PDF (pdf.js referenzenPdf).

export const FREIGABE_UMFANG = [['angebote', 'In Angeboten und Unterlagen für andere Kunden'], ['website', 'Auf unserer Website'], ['social', 'In sozialen Netzwerken']];
export const FREIGABE_NAME = Object.fromEntries(FREIGABE_UMFANG);
export const REFERENZ_HINWEIS = 'Nur Fotos ohne erkennbare Personen, Kfz-Kennzeichen oder Hausnummern verwenden. Nach einem Widerruf die Fotos entfernen. Keine Rechtsberatung.';
export const MAX_REFERENZ_FOTOS = 6;
const text = (v, n = 200) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const istDatum = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

/** Einwilligungstext (DSGVO), den der Kunde unterschreibt. */
export function freigabeText(betrieb = {}, { umfang = [], anonym = true } = {}) {
  const wo = umfang.map((k) => FREIGABE_NAME[k]).filter(Boolean);
  return `Ich bin damit einverstanden, dass ${betrieb.firmenname || 'der Betrieb'} Fotos der bei mir ausgeführten Arbeiten als Referenz zeigt: ${wo.join('; ') || '—'}. `
    + `${anonym ? 'Mein Name und meine genaue Adresse werden nicht genannt (nur der Ort). ' : 'Mein Name bzw. Firmenname darf genannt werden, meine genaue Adresse nicht. '}`
    + 'Auf den Fotos sind keine Personen, Kfz-Kennzeichen oder Hausnummern erkennbar. '
    + 'Die Einwilligung ist freiwillig und kann jederzeit ohne Angabe von Gründen mit Wirkung für die Zukunft widerrufen werden (Art. 7 Abs. 3 DSGVO).';
}

/** Freigabe am Kunden speichern. */
export function freigabeErteilen(kunde, { umfang = [], anonym = true, unterschrift = null, text: einwilligung = '' }, { heute, wer = '' } = {}) {
  const u = (Array.isArray(umfang) ? umfang : [umfang]).filter((k) => FREIGABE_NAME[k]);
  if (!u.length) throw new Error('Bitte wählen, wo die Fotos gezeigt werden dürfen.');
  if (!unterschrift) throw new Error('Ohne Unterschrift keine Freigabe.');
  const verlauf = [...(kunde.fotofreigabe?.verlauf || []), { am: heute, art: 'erteilt', wer: text(wer, 80) }].slice(-20);
  return { ...kunde, fotofreigabe: { am: heute, umfang: u, anonym: !!anonym, unterschrift, text: text(einwilligung, 1500), widerrufenAm: '', verlauf } };
}

export function freigabeWiderrufen(kunde, { heute, wer = '', notiz = '' } = {}) {
  if (!freigabeAktiv(kunde)) throw new Error('Es gibt keine aktive Freigabe.');
  const f = kunde.fotofreigabe;
  return { ...kunde, fotofreigabe: { ...f, widerrufenAm: heute, verlauf: [...(f.verlauf || []), { am: heute, art: 'widerrufen', wer: text(wer, 80), notiz: text(notiz, 200) }].slice(-20) } };
}

export const freigabeAktiv = (kunde) => !!kunde?.fotofreigabe?.am && !kunde.fotofreigabe.widerrufenAm;
export const freigabeFuer = (kunde, umfang) => freigabeAktiv(kunde) && (kunde.fotofreigabe.umfang || []).includes(umfang);

/** Projekt als Referenz markieren (nur mit aktiver Freigabe des Kunden). */
export function referenzSetzen(p, kunde, d = {}, { heute } = {}) {
  const aktiv = d.aktiv !== false;
  if (aktiv && !freigabeAktiv(kunde)) throw new Error('Der Kunde hat keine Fotofreigabe erteilt – erst die Einwilligung einholen.');
  const fotos = (d.fotos || []).map((f) => ({ id: text(f.id, 64), phase: f.phase === 'vorher' ? 'vorher' : 'nachher' })).filter((f) => f.id).slice(0, MAX_REFERENZ_FOTOS);
  if (aktiv && !fotos.length) throw new Error('Bitte mindestens ein Foto auswählen.');
  const titel = text(d.titel, 100);
  if (aktiv && titel.length < 3) throw new Error('Bitte einen kurzen Titel angeben (z. B. „Zählerschrank erneuert“).');
  return { ...p, referenz: { aktiv, titel, text: text(d.text, 600), fotos, leistungen: text(d.leistungen, 200), am: p.referenz?.am || heute, geaendert: heute } };
}

export const referenzEntfernen = (p) => { const { referenz, ...rest } = p; return rest; };

/** Ortsangabe für die Referenz: nur Ort (anonym) bzw. Name + Ort. */
export function referenzOrt(kunde, { kundenName = (k) => k?.firma || [k?.vorname, k?.nachname].filter(Boolean).join(' ') } = {}) {
  const ort = text(kunde?.ort, 60);
  if (!kunde || kunde.fotofreigabe?.anonym !== false) return ort;
  return [kundenName(kunde), ort].filter(Boolean).join(', ');
}

/**
 * Referenzliste: nur aktive Referenzen mit aktiver Freigabe (optional für einen Umfang).
 * gesperrt: Referenzen, deren Freigabe widerrufen wurde (Fotos entfernen!).
 */
export function referenzListe(projekte = [], kunden = [], { umfang = '' } = {}) {
  const kundeVon = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const alle = projekte.filter((p) => p.referenz?.aktiv && !p._geloescht).map((p) => ({ p, kunde: kundeVon[p.kundeId] || null, ref: p.referenz }));
  const ok = (x) => (umfang ? freigabeFuer(x.kunde, umfang) : freigabeAktiv(x.kunde));
  return {
    liste: alle.filter(ok).sort((a, b) => String(b.p.abnahme?.datum || b.ref.am).localeCompare(String(a.p.abnahme?.datum || a.ref.am))),
    gesperrt: alle.filter((x) => !freigabeAktiv(x.kunde)),
  };
}

/** Kandidaten: abgenommene Projekte mit Fotos, Kunde mit Freigabe, noch keine Referenz. */
export function referenzKandidaten(projekte = [], kunden = [], fotosJeProjekt = {}) {
  const kundeVon = Object.fromEntries(kunden.map((k) => [k.id, k]));
  return projekte.filter((p) => !p._geloescht && !p.referenz && p.abnahme && (fotosJeProjekt[p.id] || 0) > 0 && freigabeAktiv(kundeVon[p.kundeId]));
}

/** Datum für die Referenz (Abnahme bzw. Markierung): "MM/JJJJ". */
export const referenzDatum = (p) => { const d = p.abnahme?.datum || p.referenz?.am || ''; return istDatum(d) ? `${d.slice(5, 7)}/${d.slice(0, 4)}` : ''; };
