// Seiten des Bereichs „planung“ – aus app.js ausgelagert (Runde 36), wird beim ersten Aufruf nachgeladen.
import { GESCHOSSE, STANDARD as LB_STANDARD, RAUM_VORLAGEN, SF_ENDE, lbPositionen, lbVorschlaegeAnwenden, leitungsPreis, leitungsbedarf, mitLbPositionen } from '../leitungsbedarf.js';
import { P14A_ARTEN, P14A_HINWEIS, p14aRelevant, p14aStand, p14aVorschlag } from '../paragraf14a.js';
import { STATUS, anzeigeTitel, formatEuro, formatMenge, kundenName, steuerFuer, suche, summen } from '../logik.js';
import { artikelPreis } from '../verteilerplaner.js';
import { esc, formularDaten, toast } from '../ui.js';
import { store, uid } from '../store.js';
import { PLANER, PLANER_OHNE_PROJEKT, auftragNeuSheet, betrieb, geheZu, kopf, ladeProjekt, lbEntwuerfe, mitarbeiterModus, nurBuero, p14aSheet, pdfSheet, route, speichereBetrieb, speichereProjekt, view } from '../app.js';

export async function renderElektroplanung(planerKey = '') {
  const planer = PLANER.find(([k]) => k === planerKey) || null;
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
  const kById = Object.fromEntries(kunden.map((k) => [k.id, k]));
  const liste = projekte.filter((p) => !p._geloescht && !p.archiviert && p.status !== 'abgelehnt')
    .sort((a, b) => String(b.geaendertAm || '').localeCompare(String(a.geaendertAm || '')));
  const st = renderElektroplanung.st ||= { suche: '' };
  view.innerHTML = `${kopf({ zurueck: planer ? '#/elektroplanung' : '#/' })}
    <h1 class="h1">${planer ? `${planer[1]} ${esc(planer[2])}` : 'Elektroplanung'}</h1>
    <p class="mute" style="margin-top:-12px">${planer ? 'Für welches Projekt?' : 'Planer wählen – danach das Projekt. Alles baut auf dem Leitungsbedarf auf und landet auf Wunsch im Angebot und in der Projektmappe.'}</p>
    ${planer ? '' : `<div class="planer-kacheln">${PLANER.filter(([k]) => k !== 'planung').map(([k, icon, titel, sub]) => `<a class="planer-kachel" href="#/elektroplanung/${k}"><span class="pk-icon" aria-hidden="true">${icon}</span><b>${esc(titel)}</b><span>${esc(sub)}</span></a>`).join('')}</div>
      <h2 class="h2">Oder erst das Projekt wählen</h2>`}
    <label class="suche"><span aria-hidden="true">🔍</span><input id="ep-suche" type="search" placeholder="Projekt oder Kunde suchen …" value="${esc(st.suche)}" autocomplete="off" aria-label="Projekt suchen"></label>
    <div class="karte" id="ep-liste" style="margin-top:10px"></div>
    <div class="reihe" style="margin-top:12px">${planer && PLANER_OHNE_PROJEKT.has(planer[0]) ? `<a class="btn sekundaer" href="#/${planer[0]}">Ohne Projekt rechnen</a>` : ''}<button type="button" class="btn sekundaer" data-ep-neu="angebot">＋ Neues Projekt (Angebot)</button><button type="button" class="btn sekundaer" data-ep-neu="auftrag">＋ Neuer Auftrag</button></div>`;
  const ziel = (p) => `#/${planer ? planer[0] : 'planung'}/${encodeURIComponent(p.id)}`;
  const host = view.querySelector('#ep-liste');
  const zeichne = () => {
    const q = st.suche.trim();
    const treffer = q ? suche(q, { projekte: liste, kunden }).projekte : liste;
    host.innerHTML = treffer.slice(0, 15).map((p) => `<a class="zeile" href="${ziel(p)}"><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(p))}</span><span class="zeile-sub">${esc([kundenName(kById[p.kundeId]), p.ort, STATUS[p.status]].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></a>`).join('')
      || `<p class="mute" style="padding:14px">${q ? `Kein Projekt zu „${esc(q)}“.` : 'Noch keine Projekte – lege unten eins an.'}</p>`;
  };
  zeichne();
  const feld = view.querySelector('#ep-suche');
  feld.addEventListener('input', () => { st.suche = feld.value; zeichne(); });
  view.querySelectorAll('[data-ep-neu]').forEach((b) => b.addEventListener('click', () => auftragNeuSheet(b.dataset.epNeu, { danach: (p) => geheZu(ziel(p)) })));
}

export async function renderLeitungsbedarf(projektId) {
  // Lazy Loading (Runde 36)
  const { GRUPPIERUNG, schalterprogramm, mitSpPositionen } = await import('../schalterprogramm.js');
  const p = projektId ? await ladeProjekt(projektId).catch(() => null) : null;
  const schl = p?.id || '';
  const eigenePreise = await store.list('preise').catch(() => []);
  const st = lbEntwuerfe.get(schl) || structuredClone(p?.leitungsbedarf?.eingabe || {
    ...LB_STANDARD, ...(betrieb.lbVorgaben || {}),
    zaehlerschrank: { geschoss: 0, hakEntfernung: '', hakAbsicherung: 63 }, verteiler: [], raeume: [], wallboxen: [],
  });
  st.preise ||= {};
  lbEntwuerfe.set(schl, st);
  const f2 = (v) => esc(String(v ?? '').replace('.', ','));
  const zahlFeld = (name, label, wert, { einheit = '', ph = '', klein = false } = {}) => `<label class="feld${klein ? ' lb-klein' : ''}"><span>${label}${einheit ? ` (${einheit})` : ''}</span><input name="${name}" inputmode="decimal" value="${f2(wert)}" placeholder="${esc(ph)}"></label>`;
  const geschossWahl = (name, wert) => `<label class="feld"><span>Geschoss</span><select name="${name}">${GESCHOSSE.map(([g, t]) => `<option value="${g}" ${Number(wert || 0) === g ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const vonWahl = (name, wert, label) => `<label class="feld"><span>${label}</span><select name="${name}"><option value="">Zählerschrank</option>${st.verteiler.map((v) => `<option value="${esc(v.id)}" ${v.id === wert ? 'selected' : ''}>${esc(v.name || 'Verteiler')}</option>`).join('')}</select></label>`;
  const ZAHLEN = [['steckdosen', 'Steckdosen'], ['licht', 'Lichtauslässe'], ['schalter', 'Schalter/Taster'], ['wechsel', 'davon Wechsel/Kreuz'], ['rollladen', 'Rollläden'], ['herd', 'Herd 400 V'], ['geraete', 'Geräte 230 V (eigener Kreis)'], ['daten', 'Datendosen']];
  const zeichne = () => {
    view.innerHTML = `
    ${kopf({ zurueck: p ? `#/p/${encodeURIComponent(p.id)}` : '#/profil' })}
    <h1 class="h1">Leitungsbedarf nach Aufmaß</h1>
    <p class="mute" style="margin-top:-12px">${p ? esc(anzeigeTitel(p)) : 'Meter je Leitung aus Räumen und Standorten'} · Abstände waagerecht in Metern, Steigungen rechnet die App über die Geschosse.</p>
    <form id="lbf">
      <div class="label">Hausanschluss und Zählerschrank</div>
      <div class="karte vs-gruppe">
        <div class="reihe">${geschossWahl('zaehlerschrank.geschoss', st.zaehlerschrank.geschoss)}${zahlFeld('zaehlerschrank.hakEntfernung', 'Hausanschluss → Zählerschrank', st.zaehlerschrank.hakEntfernung, { einheit: 'm', ph: '0 = im selben Raum' })}</div>
        <label class="feld"><span>Hausanschlusssicherung</span><select name="zaehlerschrank.hakAbsicherung">${[35, 50, 63, 80, 100].map((a) => `<option ${Number(st.zaehlerschrank.hakAbsicherung) === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
      </div>
      <div class="label" style="margin-top:12px">Unterverteiler</div>
      ${st.verteiler.map((v, i) => `<div class="karte vs-gruppe lb-karte">
        <div class="reihe"><label class="feld"><span>Name</span><input name="verteiler.${i}.name" value="${esc(v.name || '')}" placeholder="z. B. UV OG"></label>${geschossWahl(`verteiler.${i}.geschoss`, v.geschoss)}</div>
        <div class="reihe">${zahlFeld(`verteiler.${i}.entfernung`, 'Entfernung zum Zählerschrank', v.entfernung, { einheit: 'm' })}<label class="feld"><span>Absicherung (A)</span><select name="verteiler.${i}.absicherung">${[25, 32, 35, 40, 50, 63].map((a) => `<option ${Number(v.absicherung || 35) === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label></div>
        <button type="button" class="link-btn gefahr-text" data-lb-del="verteiler.${i}">Verteiler entfernen</button></div>`).join('')}
      <button type="button" class="btn sekundaer block" data-lb-add="verteiler">＋ Unterverteiler</button>
      <div class="label" style="margin-top:12px">Räume (${st.raeume.length})</div>
      ${st.raeume.map((x, i) => `<details class="karte lb-karte" ${x.offen === false ? '' : 'open'} data-lb-raum="${i}"><summary><b>${esc(x.name || `Raum ${i + 1}`)}</b> <span class="mute klein" data-lb-raumsumme="${i}"></span></summary>
        <div class="reihe"><label class="feld"><span>Raum</span><input name="raeume.${i}.name" value="${esc(x.name || '')}"></label>${geschossWahl(`raeume.${i}.geschoss`, x.geschoss)}</div>
        <div class="reihe">${vonWahl(`raeume.${i}.verteilerId`, x.verteilerId, 'Versorgt von')}${zahlFeld(`raeume.${i}.entfernung`, 'Weg Verteiler → Raum', x.entfernung, { einheit: 'm' })}</div>
        <div class="reihe">${zahlFeld(`raeume.${i}.laenge`, 'Länge', x.laenge, { einheit: 'm' })}${zahlFeld(`raeume.${i}.breite`, 'Breite', x.breite, { einheit: 'm' })}${zahlFeld(`raeume.${i}.hoehe`, 'Höhe', x.hoehe, { einheit: 'm', ph: f2(st.raumhoehe) })}</div>
        <div class="lb-zahlen">${ZAHLEN.map(([k, t]) => zahlFeld(`raeume.${i}.${k}`, t, x[k] || '', { ph: '0', klein: true })).join('')}</div>
        <div class="reihe"><label class="feld"><span>Steckdosenleitung</span><select name="raeume.${i}.sdQ"><option value="">wie Annahmen</option>${['1.5', '2.5', '4'].map((q) => `<option value="${q}" ${String(x.sdQ || '') === q ? 'selected' : ''}>NYM-J 3x${q.replace('.', ',')}</option>`).join('')}</select></label><label class="feld"><span>Lichtleitung</span><select name="raeume.${i}.lichtQ">${['1.5', '2.5'].map((q) => `<option value="${q}" ${String(x.lichtQ || '1.5') === q ? 'selected' : ''}>NYM-J 3x${q.replace('.', ',')}</option>`).join('')}</select></label></div>
        <div class="reihe"><button type="button" class="link-btn" data-lb-kopie="${i}">Raum kopieren</button><button type="button" class="link-btn gefahr-text" data-lb-del="raeume.${i}">Raum entfernen</button></div>
      </details>`).join('')}
      <div class="lb-vorlagen">${Object.keys(RAUM_VORLAGEN).map((n) => `<button type="button" class="chip" data-lb-raumneu="${esc(n)}">＋ ${esc(n)}</button>`).join('')}<button type="button" class="chip grau" data-lb-raumneu="">＋ leer</button></div>
      <div class="label" style="margin-top:12px">Wallbox</div>
      ${st.wallboxen.map((w, i) => `<div class="karte vs-gruppe lb-karte">
        <div class="reihe"><label class="feld"><span>Name</span><input name="wallboxen.${i}.name" value="${esc(w.name || '')}" placeholder="z. B. Garage"></label>${geschossWahl(`wallboxen.${i}.geschoss`, w.geschoss)}</div>
        <div class="reihe">${vonWahl(`wallboxen.${i}.von`, w.von, 'Abgang von')}${zahlFeld(`wallboxen.${i}.entfernung`, 'Entfernung', w.entfernung, { einheit: 'm' })}</div>
        <div class="reihe"><label class="feld"><span>Leistung</span><select name="wallboxen.${i}.leistung"><option value="11" ${Number(w.leistung) !== 22 ? 'selected' : ''}>11 kW (16 A)</option><option value="22" ${Number(w.leistung) === 22 ? 'selected' : ''}>22 kW (32 A)</option></select></label><label class="check" style="align-self:end"><input type="checkbox" name="wallboxen.${i}.daten" ${w.daten ? 'checked' : ''}> <span>Datenleitung</span></label></div>
        <button type="button" class="link-btn gefahr-text" data-lb-del="wallboxen.${i}">Wallbox entfernen</button></div>`).join('')}
      <button type="button" class="btn sekundaer block" data-lb-add="wallboxen">＋ Wallbox</button>
      <details class="mehr-felder karte" style="margin-top:12px"><summary>Annahmen</summary>
        <div class="reihe">${zahlFeld('geschosshoehe', 'Geschosshöhe', st.geschosshoehe, { einheit: 'm, inkl. Decke' })}${zahlFeld('raumhoehe', 'Raumhöhe', st.raumhoehe, { einheit: 'm' })}</div>
        <div class="reihe">${zahlFeld('reserve', 'Reserve im Verteiler', st.reserve, { einheit: 'm je Ende' })}${zahlFeld('verschnitt', 'Verschnitt', st.verschnitt, { einheit: '%' })}</div>
        <div class="reihe">${zahlFeld('maxSteckdosen', 'Steckdosen je Stromkreis', st.maxSteckdosen)}<label class="feld"><span>Steckdosenleitung</span><select name="steckdosenQ"><option value="1.5" ${String(st.steckdosenQ) !== '2.5' ? 'selected' : ''}>NYM-J 3x1,5</option><option value="2.5" ${String(st.steckdosenQ) === '2.5' ? 'selected' : ''}>NYM-J 3x2,5</option></select></label></div>
        <div class="reihe"><label class="feld"><span>Licht-Absicherung</span><select name="lichtIn"><option value="16" ${Number(st.lichtIn || 16) === 16 ? 'selected' : ''}>B16</option><option value="10" ${Number(st.lichtIn) === 10 ? 'selected' : ''}>B10</option></select></label>${zahlFeld('zNetz', 'Schleifenimpedanz Hausanschluss', st.zNetz ?? 0.3, { einheit: 'Ω' })}</div>
        ${zahlFeld('verlegezeit', 'Verlegezeit für Arbeitsposition', st.verlegezeit, { einheit: 'min je m, 0 = keine', ph: '0' })}
      </details>
    </form>
    <div id="lb-ergebnis" style="margin-top:14px"></div>`;
    binde();
    rechne();
  };
  const lies = () => {
    const form = view.querySelector('#lbf');
    for (const el of form.elements) {
      if (!el.name) continue;
      const teil = el.name.split('.');
      const wert = el.type === 'checkbox' ? el.checked : el.value;
      let ziel = st;
      for (let k = 0; k < teil.length - 1; k++) ziel = ziel[teil[k]] ||= {};
      ziel[teil[teil.length - 1]] = wert;
    }
    view.querySelectorAll('[data-lb-raum]').forEach((d) => { const x = st.raeume[Number(d.dataset.lbRaum)]; if (x) x.offen = d.open; });
  };
  let r = null;
  const rechne = () => {
    const box = view.querySelector('#lb-ergebnis');
    try { r = leitungsbedarf(st); } catch (err) { r = null; box.innerHTML = `<p class="mute">${esc(err.message)}</p>`; return; }
    for (const s of r.summen) if (st.preise[s.key] === undefined) { const pr = leitungsPreis(s.key, { leitungsPreise: betrieb.leitungsPreise || {}, preise: eigenePreise }); if (pr) st.preise[s.key] = pr; }
    const betrag = r.summen.reduce((n, s) => n + s.mitVerschnitt * (Number(String(st.preise[s.key] ?? '').replace(',', '.')) || 0), 0);
    st.spPreise ||= {};
    const sp = schalterprogramm(st, { serie: st.serie, gruppierung: st.gruppierung });
    for (const x of sp) if (st.spPreise[x.bezeichnung] === undefined) { const pr = artikelPreis(x.bezeichnung, { gespeichert: betrieb.schalterPreise || {}, preise: eigenePreise }); if (pr) st.spPreise[x.bezeichnung] = pr; }
    const spZahlen = () => Object.fromEntries(Object.entries(st.spPreise).map(([k, v]) => [k, Number(String(v).replace(',', '.')) || 0]));
    const spSumme = sp.reduce((n, x) => n + x.menge * (spZahlen()[x.bezeichnung] || 0), 0);
    r.raeume.forEach((x, i) => { const el = view.querySelector(`[data-lb-raumsumme="${i}"]`); if (el) el.textContent = `· ${x.stromkreise} Kreis${x.stromkreise === 1 ? '' : 'e'} · ${formatMenge(Object.values(x.leitungen).reduce((a, b) => a + b, 0))} m`; });
    box.innerHTML = `
      <div class="label">Leitungen inkl. ${f2(r.eingabe.verschnitt)} % Verschnitt</div>
      <div class="karte">${r.summen.map((s) => `<div class="zeile lb-summe"><span class="zeile-main"><span class="zeile-titel">${esc(s.key)}</span><span class="zeile-sub">gerechnet ${esc(formatMenge(s.meter))} m</span></span>
        <b>${s.mitVerschnitt} m</b><label class="lb-preis"><input inputmode="decimal" data-lb-preis="${esc(s.key)}" value="${f2(st.preise[s.key] ?? '')}" placeholder="€/m" aria-label="Preis je Meter ${esc(s.key)}"></label></div>`).join('')}
        <p class="zahl-status" style="padding:8px 12px"><span>Gesamt ${r.gesamtMeter} m${betrag ? '' : ' · Preise je Meter eintragen'}</span><b>${betrag ? esc(formatEuro(Math.round(betrag * 100) / 100)) : ''}</b></p></div>
      ${r.strecken.length ? `<div class="label" style="margin-top:12px">Zuleitungen und Querschnitte</div><div class="karte">${r.strecken.map((x) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(x.name)}</span><span class="zeile-sub">${esc(formatMenge(x.meter))} m · ${x.absicherung} A · Spannungsfall ${f2(x.prozent)} % (max. ${f2(x.grenze)} %)</span></span><b class="${x.prozent > x.grenze ? 'rot' : ''}">${esc(x.key)}</b></div>`).join('')}</div>` : ''}
      ${r.endstromkreise.length ? `<div class="label" style="margin-top:12px">Stromkreise prüfen</div>
      <div class="karte" id="lb-pruefung">${r.endstromkreise.filter((k) => !k.ok).map((k) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">⚠️ ${esc(k.name)}</span><span class="zeile-sub">${esc(formatMenge(k.laenge))} m mit ${f2(k.q)} mm² · ΔU ${f2(k.du)} % (max. ${SF_ENDE} %) · Zs ${f2(k.zs)} Ω (max. ${f2(k.zsMax)} Ω) · zulässig ca. ${k.maxLaenge} m</span></span><b class="rot">${k.vorschlagQ ? `${f2(k.vorschlagQ)} mm²` : k.grund}</b></div>`).join('')}
        <p class="zahl-status" style="padding:8px 12px"><span>${r.endstromkreise.filter((k) => k.ok).length} von ${r.endstromkreise.length} Stromkreisen in Ordnung</span><b>${r.endstromkreise.every((k) => k.ok) ? '✓' : ''}</b></p>
        <details class="lb-alle"><summary class="mute klein">Alle Stromkreise</summary>${r.endstromkreise.map((k) => `<p class="mute klein" style="margin:2px 12px">${k.ok ? '✓' : '⚠️'} ${esc(k.name)}: ${esc(formatMenge(k.laenge))} m, ${f2(k.q)} mm², ΔU ${f2(k.du)} %, Zs ${f2(k.zs)} Ω</p>`).join('')}</details>
      </div>
      ${r.endstromkreise.some((k) => !k.ok && k.vorschlagQ && ['steckdosen', 'licht'].includes(k.art)) ? '<button type="button" class="btn sekundaer block" id="lb-vorschlaege" style="margin-top:8px">Vorgeschlagene Querschnitte übernehmen</button>' : ''}
      <p class="mute klein">Spannungsfall beim Nennstrom des Schutzorgans ab Zähler (DIN 18015-1), Schleifenimpedanz mit warmem Leiter gegen U0/Ia (B: Ia = 5 × In). Die Schleifenimpedanz am Hausanschluss nennt der Netzbetreiber.</p>` : ''}
      <div class="kennzahlen pv-zahlen" style="margin-top:12px">
        <div><span class="zahl">${r.stromkreiseGesamt}</span><span>Stromkreise</span></div>
        <div><span class="zahl">${r.dosen.geraete}</span><span>Gerätedosen</span></div>
        <div><span class="zahl">${r.dosen.abzweig}</span><span>Abzweigdosen</span></div>
      </div>
      <div class="karte vs-ergebnis">${Object.entries(r.stromkreise).map(([n, k]) => `<p class="zahl-status"><span>Stromkreise ${esc(n)}</span><b>${k}</b></p>`).join('')}
        ${r.arbeitStunden ? `<p class="zahl-status"><span>Verlegezeit</span><b>${esc(formatMenge(r.arbeitStunden))} Std.</b></p>` : ''}</div>
      ${r.hinweise.map((h) => `<p class="hinweis-band" style="margin:8px 0">${esc(h)}</p>`).join('')}
      <div class="label" style="margin-top:14px">Schalterprogramm</div>
      <div class="karte vs-gruppe">
        <div class="reihe"><label class="feld"><span>Serie und Farbe</span><input id="sp-serie" value="${esc(st.serie || '')}" maxlength="60" placeholder="z. B. Serie, reinweiß glänzend"></label><label class="feld"><span>Steckdosen</span><select id="sp-gruppierung">${Object.entries(GRUPPIERUNG).map(([k, g]) => `<option value="${k}" ${(st.gruppierung || 'paarweise') === k ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label></div>
        ${sp.map((x) => `<div class="zeile lb-summe"><span class="zeile-main"><span class="zeile-titel">${esc(x.bezeichnung)}</span><span class="zeile-sub">${esc(x.gruppe)}</span></span><b>${x.menge}×</b><label class="lb-preis"><input inputmode="decimal" data-sp-preis="${esc(x.bezeichnung)}" value="${f2(st.spPreise[x.bezeichnung] ?? '')}" placeholder="€/Stk." aria-label="Preis ${esc(x.bezeichnung)}"></label></div>`).join('') || '<p class="mute klein">Keine Steckdosen, Schalter oder Datendosen eingetragen.</p>'}
        ${spSumme ? `<p class="zahl-status" style="padding:8px 0 0"><span>Schalterprogramm</span><b>${esc(formatEuro(Math.round(spSumme * 100) / 100))}</b></p>` : ''}
      </div>
      ${p && sp.length ? `<button type="button" class="btn sekundaer block" id="sp-angebot" style="margin-top:8px">${(p.ergebnis?.positionen || []).some((x) => x.spAus) ? '🔄 Schalterprogramm im Angebot aktualisieren' : '➕ Schalterprogramm ins Angebot'}</button>` : ''}
      ${p ? `<label class="check" style="margin-top:10px"><input type="checkbox" id="lb-dosen" checked> <span>Dosen mit ins Angebot</span></label>
        <button type="button" class="btn block" id="lb-angebot">${(p.ergebnis?.positionen || []).some((x) => x.lbAus) ? '🔄 Im Angebot aktualisieren' : '➕ Ins Angebot übernehmen'}</button>
        <button type="button" class="btn sekundaer block" id="lb-speichern" style="margin-top:8px">Aufmaß im Projekt speichern</button>` : '<p class="mute klein">Aus einem Projekt geöffnet, kannst du das Ergebnis direkt ins Angebot übernehmen.</p>'}
      <button type="button" class="btn sekundaer block" id="lb-pdf" style="margin-top:8px">📄 Leitungsbedarf als PDF</button>
      <button type="button" class="btn sekundaer block" id="lb-verteiler" style="margin-top:8px">⚡ Verteiler und Zählerschrank planen</button>
      <p class="mute klein">Richtwerte zur Kalkulation: Installationszone 30 cm unter der Decke, Steckdosen auf 30 cm, Schalter auf 105 cm, Reserve je Leitungsende im Verteiler. Querschnitte nach Mindestquerschnitt und Spannungsfall (Hauptleitung 0,5 %, Unterverteiler 1 %, Wallbox 3 % ab Zähler); Strombelastbarkeit, Häufung und Verlegeart nach DIN VDE 0298-4 sowie Herstellerangaben gesondert prüfen.</p>`;
    box.querySelectorAll('[data-lb-preis]').forEach((i) => i.addEventListener('change', () => { st.preise[i.dataset.lbPreis] = i.value.trim(); rechne(); }));
    box.querySelector('#sp-serie').addEventListener('change', (ev) => { st.serie = ev.target.value.trim(); rechne(); });
    box.querySelector('#sp-gruppierung').addEventListener('change', (ev) => { st.gruppierung = ev.target.value; rechne(); });
    box.querySelectorAll('[data-sp-preis]').forEach((i) => i.addEventListener('change', () => { st.spPreise[i.dataset.spPreis] = i.value.trim(); rechne(); }));
    box.querySelector('#sp-angebot')?.addEventListener('click', async () => {
      const preise = spZahlen();
      await speichereBetrieb({ schalterPreise: { ...(betrieb.schalterPreise || {}), ...Object.fromEntries(Object.entries(preise).filter(([, v]) => v > 0)) } });
      await speichern(null, (aktuell) => ({ ergebnis: { ...aktuell.ergebnis, positionen: mitSpPositionen(aktuell.ergebnis?.positionen || [], sp, { preise, id: () => uid() }) } }));
      const ohne = sp.filter((x) => !(preise[x.bezeichnung] > 0)).length;
      toast(`${sp.length} Positionen Schalterprogramm im Angebot${ohne ? ` – ${ohne} noch ohne Preis` : ''}`, 'ok');
      geheZu(`#/p/${encodeURIComponent(p.id)}`);
    });
    box.querySelector('#lb-vorschlaege')?.addEventListener('click', () => {
      const neu = lbVorschlaegeAnwenden(st, r);
      st.raeume = neu.raeume;
      zeichne();
      toast('Querschnitte übernommen – Meter und Prüfung sind neu gerechnet', 'ok');
    });
    box.querySelector('#lb-pdf')?.addEventListener('click', async () => {
      const kunde = p?.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
      pdfSheet({ titel: 'Leitungsbedarf', untertitel: `${r.gesamtMeter} m Leitung`, kunde, erzeuge: async () => (await import('../pdf.js')).leitungsbedarfPdf({ projekt: p, r, betrieb, kunde, preise: preisZahlen() }) });
    });
    box.querySelector('#lb-speichern')?.addEventListener('click', () => speichern('Aufmaß gespeichert'));
    box.querySelector('#lb-verteiler')?.addEventListener('click', async () => {
      if (p) { await speichern(null); lbEntwuerfe.delete(schl); }
      geheZu(p ? `#/verteilerplan/${encodeURIComponent(p.id)}` : '#/verteilerplan');
    });
    box.querySelector('#lb-angebot')?.addEventListener('click', async () => {
      const preise = preisZahlen();
      const neu = lbPositionen(r, { preise, dosen: box.querySelector('#lb-dosen').checked, stundensatz: betrieb.stundensatz, id: () => uid() });
      const ohnePreis = neu.filter((x) => !(x.einzelpreis > 0) && x.art === 'material').length;
      await speichereBetrieb({ leitungsPreise: { ...(betrieb.leitungsPreise || {}), ...Object.fromEntries(Object.entries(preise).filter(([, v]) => v > 0)) } });
      await speichern(null, (aktuell) => ({ ergebnis: { ...aktuell.ergebnis, positionen: mitLbPositionen(aktuell.ergebnis?.positionen || [], neu) } }));
      toast(`${neu.length} Positionen im Angebot${ohnePreis ? ` – ${ohnePreis} noch ohne Preis` : ''}`, 'ok');
      geheZu(`#/p/${encodeURIComponent(p.id)}`);
    });
  };
  const preisZahlen = () => Object.fromEntries(Object.entries(st.preise).map(([k, v]) => [k, Number(String(v).replace(',', '.')) || 0]));
  const speichern = async (meldung, extra = () => ({})) => {
    const aktuell = await ladeProjekt(p.id);
    const { preise, ...eingabe } = st;
    await speichereProjekt({ ...aktuell, leitungsbedarf: { eingabe: structuredClone({ ...eingabe, preise }), gesamtMeter: r?.gesamtMeter || 0, am: new Date().toISOString() }, ...extra(aktuell) });
    await speichereBetrieb({ lbVorgaben: Object.fromEntries(['geschosshoehe', 'raumhoehe', 'reserve', 'verschnitt', 'maxSteckdosen', 'steckdosenQ', 'verlegezeit', 'lichtIn', 'zNetz'].map((k) => [k, st[k]])) });
    lbEntwuerfe.delete(schl);
    if (meldung) { toast(meldung, 'ok'); route(); }
  };
  const binde = () => {
    const form = view.querySelector('#lbf');
    form.addEventListener('input', () => { lies(); rechne(); });
    form.addEventListener('change', () => {
      lies();
      view.querySelectorAll('[data-lb-raum] > summary > b').forEach((b, i) => { b.textContent = st.raeume[i]?.name || `Raum ${i + 1}`; });
      for (const v of st.verteiler) view.querySelectorAll(`option[value="${CSS.escape(v.id)}"]`).forEach((o) => { o.textContent = v.name || 'Verteiler'; });
      rechne();
    });
    form.addEventListener('submit', (e) => e.preventDefault());
    view.querySelectorAll('[data-lb-add]').forEach((b) => b.addEventListener('click', () => {
      lies();
      const liste = b.dataset.lbAdd;
      if (liste === 'verteiler') st.verteiler.push({ id: uid(), name: `UV ${st.verteiler.length + 1}`, geschoss: 1, entfernung: '', absicherung: 35 });
      else st.wallboxen.push({ id: uid(), name: 'Wallbox', geschoss: 0, von: '', entfernung: '', leistung: 11, daten: true });
      zeichne();
    }));
    view.querySelectorAll('[data-lb-raumneu]').forEach((b) => b.addEventListener('click', () => {
      lies();
      const n = b.dataset.lbRaumneu;
      const letzter = st.raeume[st.raeume.length - 1];
      st.raeume.forEach((x) => { x.offen = false; });
      st.raeume.push({ id: uid(), name: n || `Raum ${st.raeume.length + 1}`, geschoss: letzter?.geschoss ?? 0, verteilerId: letzter?.verteilerId || '', entfernung: '', laenge: '', breite: '', hoehe: '', ...(RAUM_VORLAGEN[n] || {}) });
      zeichne();
      view.querySelector(`[name="raeume.${st.raeume.length - 1}.entfernung"]`)?.focus();
    }));
    view.querySelectorAll('[data-lb-kopie]').forEach((b) => b.addEventListener('click', () => {
      lies();
      const x = st.raeume[Number(b.dataset.lbKopie)];
      st.raeume.splice(Number(b.dataset.lbKopie) + 1, 0, { ...structuredClone(x), id: uid(), name: `${x.name} (Kopie)` });
      zeichne();
    }));
    view.querySelectorAll('[data-lb-del]').forEach((b) => b.addEventListener('click', () => {
      lies();
      const [liste, i] = b.dataset.lbDel.split('.');
      const weg = st[liste].splice(Number(i), 1)[0];
      if (liste === 'verteiler') { for (const x of st.raeume) if (x.verteilerId === weg.id) x.verteilerId = ''; for (const w of st.wallboxen) if (w.von === weg.id) w.von = ''; }
      zeichne();
    }));
  };
  zeichne();
}

export async function renderPv(projektId) {
  // Lazy Loading (Runde 36)
  const { AUSRICHTUNGEN, pvRechnung } = await import('../pv.js');
  const p = projektId ? await ladeProjekt(projektId).catch(() => null) : null;
  const vorgabe = p?.pvRechnung?.eingabe || betrieb.pvVorgaben || {};
  const kwpAusPos = p ? (p.ergebnis?.positionen || []).map((x) => String(`${x.bezeichnung} ${x.beschreibung || ''}`).match(/(\d+(?:[.,]\d+)?)\s*kWp/i)).find(Boolean) : null;
  const invest = p ? summen(p.ergebnis?.positionen || [], steuerFuer(betrieb, p)).brutto : '';
  const w = { ausrichtung: 'sued', neigung: 30, spezErtrag: 950, verbrauch: 4000, speicher: 0, strompreis: 35, verguetung: 7.9, preissteigerung: 2, betriebskosten: 1, ...vorgabe };
  if (!p?.pvRechnung) { if (kwpAusPos) w.kwp = kwpAusPos[1]; if (invest) w.investition = invest; }
  const f2 = (v) => esc(String(v ?? '').replace('.', ','));
  const feld = (name, label, einheit, ph = '') => `<label class="feld"><span>${label}${einheit ? ` (${einheit})` : ''}</span><input name="${name}" inputmode="decimal" value="${f2(w[name])}" placeholder="${esc(ph)}"></label>`;
  view.innerHTML = `
    ${kopf({ zurueck: p ? `#/p/${encodeURIComponent(p.id)}` : '#/profil' })}
    <h1 class="h1">PV- und Speicher-Rechner</h1>
    <p class="mute" style="margin-top:-12px">${p ? esc(anzeigeTitel(p)) : 'Schätzung für ein Beratungsgespräch oder Angebot'}</p>
    <form id="pvf" class="karte vs-gruppe">
      <div class="reihe">${feld('kwp', 'Anlagengröße', 'kWp', 'z. B. 9,8')}${feld('investition', 'Investition brutto', '€')}</div>
      <div class="reihe"><label class="feld"><span>Ausrichtung</span><select name="ausrichtung">${Object.entries(AUSRICHTUNGEN).map(([k, a]) => `<option value="${k}" ${k === w.ausrichtung ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>${feld('neigung', 'Neigung', '°')}</div>
      <div class="reihe">${feld('verbrauch', 'Jahresverbrauch', 'kWh')}${feld('speicher', 'Speicher', 'kWh, 0 = ohne')}</div>
      <div class="reihe">${feld('strompreis', 'Strompreis', 'ct/kWh')}${feld('verguetung', 'Einspeisevergütung', 'ct/kWh')}</div>
      <details class="mehr-felder"><summary>Weitere Annahmen</summary>
        <div class="reihe">${feld('spezErtrag', 'Spez. Ertrag', 'kWh/kWp')}${feld('preissteigerung', 'Strompreis-Steigerung', '%/Jahr')}</div>
        ${feld('betriebskosten', 'Betriebskosten', '% der Investition/Jahr')}
      </details>
    </form>
    <div id="pv-ergebnis"></div>
    ${p ? `<a class="btn sekundaer block" href="#/wirtschaftlichkeit/${encodeURIComponent(p.id)}" style="margin-top:12px">💶 Gesamtbild mit Wärmepumpe, Wallbox, Klima</a>` : ''}
    ${p ? `<button type="button" class="btn block" id="pv-speichern" style="margin-top:12px">${p.pvRechnung ? 'Im Angebot aktualisieren' : 'Als Seite ins Angebot'}</button>${p.pvRechnung ? '<button type="button" class="btn gefahr block" id="pv-weg" style="margin-top:8px">Aus dem Angebot entfernen</button>' : ''}` : ''}
    <p class="mute klein">Vereinfachtes Modell ohne Lastprofil und Wetterdaten: Ertrag aus spezifischem Ertrag × Ausrichtung × Neigung, Eigenverbrauch und Autarkie aus dem Verhältnis Ertrag/Verbrauch und der Speichergröße, 0,5 % Minderleistung pro Jahr. Einspeisevergütung bitte mit dem aktuell gültigen Satz eintragen. Unverbindliche Schätzung – keine Steuer- oder Finanzberatung.</p>`;
  const f = view.querySelector('#pvf');
  const box = view.querySelector('#pv-ergebnis');
  let letzte = null;
  const zeichne = () => {
    const d = formularDaten(f);
    if (!String(d.kwp || '').trim() || !String(d.investition || '').trim()) { box.innerHTML = '<p class="mute">Anlagengröße und Investition eintragen.</p>'; letzte = null; return; }
    let r;
    try { r = pvRechnung(d); } catch (err) { box.innerHTML = `<p class="hinweis-band">${esc(err.message)}</p>`; letzte = null; return; }
    letzte = d;
    const de = (n, st = 0) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: st }).format(n);
    const max = Math.max(...r.jahre.map((j) => Math.abs(j.kumuliert)), 1);
    box.innerHTML = `
      <h2 class="h2">Ergebnis (Schätzung)</h2>
      <div class="kennzahlen pv-zahlen">
        <div><span class="zahl">${esc(de(r.ertrag))}</span><span>kWh Ertrag/Jahr</span></div>
        <div><span class="zahl">${r.autarkie} %</span><span>Autarkie</span></div>
        <div><span class="zahl">${r.eigenverbrauchsquote} %</span><span>Eigenverbrauch</span></div>
      </div>
      <div class="karte vs-ergebnis">
        <p class="zahl-status"><span>Ersparnis im 1. Jahr</span><b>${esc(formatEuro(r.ersparnisJahr1))}</b></p>
        <p class="zahl-status"><span>Amortisation</span><b>${r.amortisation ? `ca. ${esc(de(r.amortisation, 1))} Jahre` : 'nicht in 20 Jahren'}</b></p>
        <p class="zahl-status"><span>Ergebnis nach 20 Jahren</span><b class="${r.gewinn20 < 0 ? 'rot' : ''}">${esc(formatEuro(r.gewinn20))}</b></p>
        <div class="pv-balken" aria-label="Kumuliertes Ergebnis je Jahr">${r.jahre.map((j) => `<span title="Jahr ${j.jahr}: ${esc(formatEuro(j.kumuliert))}" class="${j.kumuliert >= 0 ? 'plus' : 'minus'}" style="height:${Math.max(2, Math.round((Math.abs(j.kumuliert) / max) * 100))}%"></span>`).join('')}</div>
        <p class="mute klein">Eigenverbrauch ${esc(de(r.eigen))} kWh · Einspeisung ${esc(de(r.einspeisung))} kWh · ca. ${esc(de(r.co2))} kg CO₂ weniger pro Jahr</p>
      </div>`;
  };
  f.addEventListener('input', zeichne);
  f.addEventListener('change', zeichne);
  zeichne();
  view.querySelector('#pv-speichern')?.addEventListener('click', async () => {
    if (!letzte) { toast('Bitte zuerst die Angaben vervollständigen.', 'fehler'); return; }
    const { kwp, investition, ...vorgaben } = letzte;
    await speichereBetrieb({ pvVorgaben: vorgaben });
    const aktuell = await ladeProjekt(p.id);
    await speichereProjekt({ ...aktuell, pvRechnung: { eingabe: letzte, am: new Date().toISOString() } });
    toast('PV-Wirtschaftlichkeit kommt als eigene Seite ins Angebot', 'ok');
    geheZu(`#/p/${p.id}`);
  });
  view.querySelector('#pv-weg')?.addEventListener('click', async () => {
    const { pvRechnung: _weg, ...rest } = await ladeProjekt(p.id);
    await speichereProjekt(rest);
    toast('PV-Seite entfernt', 'ok');
    geheZu(`#/p/${p.id}`);
  });
}

export async function renderParagraf14a() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const projekte = (await store.list('projekte')).filter((p) => !p._geloescht && !p.archiviert && ['angenommen', 'rechnung', 'angebot', 'offen'].includes(p.status) && p14aRelevant(p));
  view.innerHTML = `${kopf({ zurueck: '#/netzanmeldung' })}
    <h1 class="h1">🎚 Steuerbare Geräte nach § 14a EnWG</h1>
    <p class="mute">Wallboxen, Wärmepumpen, Klimaanlagen und Speicher über 4,2 kW (Inbetriebnahme ab 2024): Checkliste für Anmeldung, Zählerplatz, Steuerung und Modulwahl – und ein Infoblatt für den Kunden zu den Netzentgelt-Modulen.</p>
    <div class="karte" id="p14-liste">${projekte.map((p) => { const st = p.paragraf14a ? p14aStand(p.paragraf14a) : null; const vor = p14aVorschlag(p); return `<button type="button" class="zeile" data-p14="${esc(p.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(p))}</span><span class="zeile-sub">${esc((st ? st.geraete : vor.map((g) => ({ titel: P14A_ARTEN[g.art].titel }))).map((g) => g.titel).join(', '))}${st ? ` · ${st.offen ? `${st.offen} Punkte offen` : '✓ alles erledigt'}${st.pflichtig.length ? '' : ' · nicht steuerbar'}` : ' · noch nicht geprüft'}</span></span><span class="pfeil">›</span></button>`; }).join('') || '<p class="mute" style="padding:10px">Keine Aufträge mit Wallbox, Wärmepumpe, Klimaanlage oder Speicher.</p>'}</div>
    <p class="mute klein">${esc(P14A_HINWEIS)}</p>`;
  view.querySelectorAll('[data-p14]').forEach((b) => b.addEventListener('click', () => p14aSheet(b.dataset.p14)));
}
