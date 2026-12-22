// Schreiben an den Auftraggeber: Bedenkenanzeige, Behinderungsanzeige (und
// Wegfall der Behinderung), Mehrkostenanzeige – je Projekt, nach VOB/B oder
// BGB, mit Versand, Frist, Antwort und Erinnerungen. Reine Logik
// (tests/vob.test.mjs). Vorlagen, keine Rechtsberatung.

export const SCHREIBEN_ARTEN = {
  bedenken: { titel: 'Bedenkenanzeige', icon: '⚠️', kurz: 'BA', frist: 7 },
  behinderung: { titel: 'Behinderungsanzeige', icon: '⛔', kurz: 'BH', frist: 0 },
  wegfall: { titel: 'Wegfall der Behinderung', icon: '▶️', kurz: 'WB', frist: 0 },
  mehrkosten: { titel: 'Mehrkostenanzeige', icon: '➕', kurz: 'MK', frist: 7 },
};

export const BEDENKEN_GEGEN = {
  ausfuehrung: 'die vorgesehene Art der Ausführung',
  stoffe: 'die Güte der vom Auftraggeber gelieferten Stoffe oder Bauteile',
  vorleistung: 'die Leistungen anderer Unternehmer (Vorleistungen)',
  sicherheit: 'die vorgesehene Art der Ausführung wegen der Sicherung gegen Unfallgefahren',
};

export const VERSANDARTEN = { mail: 'E-Mail', einschreiben: 'Einschreiben', bote: 'Bote / persönlich übergeben', fax: 'Fax', post: 'Brief' };

export const NACHHAKEN_TAGE = 3;
export const BEHINDERUNG_ERINNERN_TAGE = 14;

const istDatum = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const txt = (v, max) => String(v ?? '').trim().slice(0, max);
const de = (iso) => (istDatum(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');
const tageZwischen = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
export const plusTage = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const euro = (n) => `${Number(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

/** VOB/B, wenn die Gewährleistung des Projekts nach VOB läuft. */
export const grundlageVon = (p) => (String(p?.gewaehrleistung?.art || '').startsWith('vob') ? 'vob' : 'bgb');

/** Neues/geändertes Schreiben aus dem Formular. */
export function schreiben(e = {}, { alt = null, id, art, p = {}, heute }) {
  const a = alt?.art || art;
  if (!SCHREIBEN_ARTEN[a]) throw new Error('Unbekannte Art des Schreibens.');
  const datum = istDatum(e.datum) ? e.datum : (alt?.datum || heute);
  const s = {
    ...(alt || {}),
    id: alt?.id || id,
    art: a,
    grundlage: e.grundlage === 'vob' || e.grundlage === 'bgb' ? e.grundlage : (alt?.grundlage || grundlageVon(p)),
    datum,
    frist: istDatum(e.frist) ? e.frist : (e.frist === '' ? '' : (alt?.frist ?? (SCHREIBEN_ARTEN[a].frist ? plusTage(datum, SCHREIBEN_ARTEN[a].frist) : ''))),
    empfaenger: e.empfaengerArt === 'anders' ? {
      firma: txt(e.empfFirma, 120), name: txt(e.empfName, 80), strasse: txt(e.empfStrasse, 120), plz: txt(e.empfPlz, 10), ort: txt(e.empfOrt, 80),
    } : null,
  };
  if (s.empfaenger && !s.empfaenger.firma && !s.empfaenger.name) throw new Error('Bitte den Empfänger angeben (Firma oder Name).');
  if (a === 'bedenken') {
    Object.assign(s, { gegen: BEDENKEN_GEGEN[e.gegen] ? e.gegen : 'ausfuehrung', leistung: txt(e.leistung, 500), gruende: txt(e.gruende, 3000), vorschlag: txt(e.vorschlag, 2000), zurueckstellen: !!e.zurueckstellen });
    if (!s.leistung || !s.gruende) throw new Error('Bitte die betroffene Leistung und die Bedenken beschreiben.');
  } else if (a === 'behinderung') {
    Object.assign(s, { seit: istDatum(e.seit) ? e.seit : datum, ursache: txt(e.ursache, 2000), betroffen: txt(e.betroffen, 1000), dauer: txt(e.dauer, 120), bitte: txt(e.bitte, 1000) });
    if (!s.ursache) throw new Error('Bitte die Ursache der Behinderung beschreiben.');
  } else if (a === 'wegfall') {
    Object.assign(s, { bezugId: alt?.bezugId || txt(e.bezugId, 64), ende: istDatum(e.ende) ? e.ende : datum, wiederaufnahme: istDatum(e.wiederaufnahme) ? e.wiederaufnahme : (istDatum(e.ende) ? e.ende : datum) });
    if (s.wiederaufnahme < s.ende) throw new Error('Die Wiederaufnahme liegt vor dem Ende der Behinderung.');
  } else if (a === 'mehrkosten') {
    const kosten = String(e.kosten ?? '').trim() === '' ? '' : Number(String(e.kosten).replace(/\./g, '').replace(',', '.'));
    if (kosten !== '' && !(kosten >= 0)) throw new Error('Bitte die geschätzten Mehrkosten als Zahl angeben.');
    Object.assign(s, { anlass: e.anlass === 'aenderung' ? 'aenderung' : 'zusatz', leistung: txt(e.leistung, 1000), angeordnetVon: txt(e.angeordnetVon, 120), angeordnetAm: istDatum(e.angeordnetAm) ? e.angeordnetAm : '', kosten: kosten === '' ? '' : Math.round(kosten * 100) / 100 });
    if (!s.leistung) throw new Error('Bitte die zusätzliche oder geänderte Leistung beschreiben.');
  }
  return s;
}

export function nummerFuer(p, s) {
  const gleicheArt = (p.schreiben || []).filter((x) => x.art === s.art);
  const i = gleicheArt.findIndex((x) => x.id === s.id);
  return `${SCHREIBEN_ARTEN[s.art].kurz}-${i === -1 ? gleicheArt.length + 1 : i + 1}`;
}

/** Betreff und Absätze des Schreibens. */
export function schreibenText(s, { p = {}, betrieb = {} } = {}) {
  const vob = s.grundlage === 'vob';
  const bv = p.titel || 'Ihr Bauvorhaben';
  const gruss = ['Mit freundlichen Grüßen', '', betrieb.inhaber || '', betrieb.firmenname || ''].filter((z, i) => z || i === 1);
  let betreff = '';
  const abs = [];
  if (s.art === 'bedenken') {
    betreff = vob ? `Bedenkenanzeige gemäß § 4 Abs. 3 VOB/B – ${bv}` : `Bedenkenhinweis – ${bv}`;
    abs.push(`bei dem oben genannten Bauvorhaben haben wir Bedenken gegen ${BEDENKEN_GEGEN[s.gegen]}. Betroffen ist folgende Leistung: ${s.leistung}`);
    abs.push(`Unsere Bedenken begründen wir wie folgt: ${s.gruende}`);
    if (s.vorschlag) abs.push(`Wir schlagen stattdessen vor: ${s.vorschlag}`);
    abs.push([s.frist ? `Bitte teilen Sie uns bis zum ${de(s.frist)} schriftlich mit, wie die Leistung ausgeführt werden soll.` : 'Bitte teilen Sie uns umgehend schriftlich mit, wie die Leistung ausgeführt werden soll.', s.zurueckstellen ? 'Bis zu Ihrer Entscheidung stellen wir die betroffenen Arbeiten zurück.' : ''].filter(Boolean).join(' '));
    abs.push(vob
      ? 'Sollten Sie an der vorgesehenen Ausführung festhalten, führen wir die Leistung auf Ihre Anordnung aus. Für Mängel, die auf die angezeigten Umstände zurückgehen, sind wir in diesem Fall gemäß § 13 Abs. 3 VOB/B von der Haftung befreit.'
      : 'Sollten Sie an der vorgesehenen Ausführung festhalten, führen wir die Leistung auf Ihre Anweisung aus. Für Mängel, die auf die angezeigten Umstände zurückgehen, übernehmen wir in diesem Fall keine Haftung.');
  } else if (s.art === 'behinderung') {
    betreff = vob ? `Behinderungsanzeige gemäß § 6 Abs. 1 VOB/B – ${bv}` : `Behinderungsanzeige – ${bv}`;
    abs.push(`hiermit zeigen wir an, dass wir seit dem ${de(s.seit)} in der ordnungsgemäßen Ausführung unserer Leistungen behindert sind.`);
    abs.push(`Ursache der Behinderung: ${s.ursache}`);
    if (s.betroffen || s.dauer) abs.push([s.betroffen ? `Betroffen sind folgende Arbeiten: ${s.betroffen}` : '', s.dauer ? `Nach unserer Einschätzung dauert die Behinderung voraussichtlich ${s.dauer}.` : ''].filter(Boolean).join(' '));
    abs.push(vob
      ? 'Die Ausführungsfristen verlängern sich gemäß § 6 Abs. 2 und 4 VOB/B um die Dauer der Behinderung zuzüglich eines angemessenen Zuschlags für die Wiederaufnahme der Arbeiten. Ansprüche auf Ersatz der durch die Behinderung entstehenden Mehrkosten (§ 6 Abs. 6 VOB/B, § 642 BGB) behalten wir uns ausdrücklich vor.'
      : 'Die vereinbarten Ausführungsfristen verlängern sich entsprechend. Ansprüche auf Ersatz der durch die Behinderung entstehenden Mehrkosten (§ 642 BGB) behalten wir uns ausdrücklich vor.');
    abs.push(`Wir bitten Sie, die Behinderung umgehend zu beseitigen${s.bitte ? `: ${s.bitte}` : '.'} Sobald sie entfällt, nehmen wir die Arbeiten unverzüglich wieder auf und teilen Ihnen dies mit.`.replace(/\.\./g, '.'));
  } else if (s.art === 'wegfall') {
    betreff = `Wegfall der Behinderung – ${bv}`;
    const bezug = (p.schreiben || []).find((x) => x.id === s.bezugId);
    abs.push(`${bezug ? `unter Bezug auf unsere Behinderungsanzeige vom ${de(bezug.datum)} teilen wir mit` : 'wir teilen mit'}, dass die Behinderung seit dem ${de(s.ende)} nicht mehr besteht. Wir haben die Arbeiten am ${de(s.wiederaufnahme)} wieder aufgenommen${vob ? ' (§ 6 Abs. 3 VOB/B)' : ''}.`);
    if (bezug?.seit) {
      const tage = tageZwischen(bezug.seit, s.ende);
      if (tage >= 0) abs.push(`Die Behinderung dauerte damit vom ${de(bezug.seit)} bis zum ${de(s.ende)} (${tage} Kalendertage). Die Ausführungsfristen verlängern sich entsprechend${vob ? ' (§ 6 Abs. 4 VOB/B)' : ''}; unsere Ansprüche aus der Behinderung bleiben vorbehalten.`);
    }
  } else if (s.art === 'mehrkosten') {
    betreff = vob ? `Ankündigung einer Mehrvergütung gemäß § 2 Abs. ${s.anlass === 'aenderung' ? '5' : '6'} VOB/B – ${bv}` : `Mehrkostenanzeige – ${bv}`;
    const wer = [s.angeordnetAm ? `am ${de(s.angeordnetAm)}` : '', s.angeordnetVon ? `durch ${s.angeordnetVon}` : ''].filter(Boolean).join(' ');
    abs.push(`${wer ? `${wer} wurden wir` : 'Wir wurden'} ${s.anlass === 'aenderung' ? 'angewiesen, die vertraglich vereinbarte Leistung wie folgt zu ändern' : 'aufgefordert, folgende Leistung auszuführen'}: ${s.leistung}`);
    abs.push(s.anlass === 'aenderung'
      ? (vob ? 'Dadurch ändern sich die Grundlagen der Preise für die vertraglich vereinbarte Leistung. Gemäß § 2 Abs. 5 VOB/B ist ein neuer Preis unter Berücksichtigung der Mehr- und Minderkosten zu vereinbaren.' : 'Dadurch ändern sich die Grundlagen der vereinbarten Vergütung. Die Mehrkosten werden gesondert berechnet.')
      : (vob ? 'Diese Leistung ist im Vertrag nicht vorgesehen. Gemäß § 2 Abs. 6 VOB/B kündigen wir hiermit vor Beginn der Ausführung unseren Anspruch auf besondere Vergütung an.' : 'Diese Leistung ist im vereinbarten Leistungsumfang nicht enthalten und wird zusätzlich vergütet.'));
    abs.push([s.kosten !== '' && s.kosten != null ? `Die Mehrkosten betragen nach vorläufiger Schätzung rund ${euro(s.kosten)} netto.` : '', s.nachtragNummer ? `Unser Nachtragsangebot ${s.nachtragNummer} liegt bei bzw. folgt gesondert.` : 'Ein Nachtragsangebot reichen wir kurzfristig nach.'].filter(Boolean).join(' '));
    abs.push(s.frist ? `Bitte bestätigen Sie uns die Beauftragung bis zum ${de(s.frist)} schriftlich.` : 'Bitte bestätigen Sie uns die Beauftragung schriftlich.');
  }
  return { betreff, absaetze: abs, gruss };
}

/** Empfänger als „Kunde“ für die Anschrift im PDF. */
export function empfaengerAlsKunde(s, kunde) {
  if (!s.empfaenger) return kunde;
  return { firma: s.empfaenger.firma, nachname: s.empfaenger.name, vorname: '', strasse: s.empfaenger.strasse, plz: s.empfaenger.plz, ort: s.empfaenger.ort };
}

export function schreibenStatus(s, heute) {
  if (s.antwort) return { id: 'beantwortet', text: 'beantwortet', farbe: 'ok' };
  if (s.art === 'behinderung' && s.beendetAm) return { id: 'beendet', text: 'beendet', farbe: 'ok' };
  if (!s.versendetAm) return { id: 'entwurf', text: 'Entwurf', farbe: 'grau' };
  if (s.frist && s.frist < heute && (s.art === 'bedenken' || s.art === 'mehrkosten')) return { id: 'frist', text: 'Frist abgelaufen', farbe: 'rot' };
  if (s.art === 'behinderung') return { id: 'laeuft', text: 'Behinderung läuft', farbe: 'warn' };
  if (s.art === 'wegfall') return { id: 'versendet', text: 'versendet', farbe: 'ok' };
  return { id: 'versendet', text: 'versendet, Antwort offen', farbe: 'warn' };
}

/** Erinnerungen für „Braucht dich“. */
export function vobAufgaben(projekte = [], heute) {
  const out = [];
  for (const p of projekte) {
    if (p._geloescht) continue;
    for (const s of p.schreiben || []) {
      const name = SCHREIBEN_ARTEN[s.art]?.titel || 'Schreiben';
      if (!s.versendetAm && !s.antwort && tageZwischen(s.datum, heute) >= 1) {
        out.push({ art: 'vob', projekt: p, titel: `${name} noch nicht versendet`, sub: `vom ${de(s.datum)}` });
      } else if (s.versendetAm && !s.antwort && s.frist && (s.art === 'bedenken' || s.art === 'mehrkosten') && tageZwischen(s.frist, heute) >= 1) {
        out.push({ art: 'vob', projekt: p, titel: `${name}: keine Antwort`, sub: `Frist ${de(s.frist)} abgelaufen – nachhaken` });
      } else if (s.art === 'behinderung' && s.versendetAm && !s.beendetAm && tageZwischen(s.seit || s.datum, heute) >= BEHINDERUNG_ERINNERN_TAGE) {
        out.push({ art: 'vob', projekt: p, titel: 'Behinderung dauert an', sub: `seit ${de(s.seit || s.datum)} – Wegfall melden, sobald es weitergeht` });
      }
    }
  }
  return out;
}

/** Behinderungstage je Projekt (für Fristen und Nachweis). */
export function behinderungsTage(p, heute) {
  return (p.schreiben || []).filter((s) => s.art === 'behinderung' && s.versendetAm)
    .reduce((n, s) => n + Math.max(0, tageZwischen(s.seit || s.datum, s.beendetAm || heute)), 0);
}
