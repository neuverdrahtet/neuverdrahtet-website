// Seiten des Bereichs „weitere“ – aus app.js ausgelagert (Runde 36), wird beim ersten Aufruf nachgeladen.
import { AUFSTELLUNG, BAUARTEN, BAUSTANDARDS, GEBIETE, NORMAUSSEN, VORLAUF, mitVerbraucher, mitWpPositionen, normAussenAusPlz, waermepumpe, wpEingabe, wpMaterial, wpProtokollWerte } from '../waermepumpe.js';
import { AUSSTATTUNGSWERTE, RWM_ARTIKEL, ausstattung, ausstattungAnwenden, mitRwmPositionen, rauchmelder } from '../raumplanung.js';
import { BR_ZUSCHLAEGE, bausteineNeuKalkulieren, brEingabe } from '../bausteinrechner.js';
import { DN_STANDARD, datennetz, dnOptionen, mitDnPositionen } from '../datennetz.js';
import { ART_NAME as FEST_ART, SAMMLUNG as FEST_SAMMLUNG, eintragFuer as festEintrag, journalPruefen } from '../festschreibung.js';
import { HAK_SICHERUNGEN, VERBRAUCHER as LBIL_VERBRAUCHER, lbilVorschlag, leistungsbilanz } from '../leistungsbilanz.js';
import { INNEN, RICHTUNGEN, SONNENSCHUTZ, klima, klimaEingabe, klimaMaterial, klimaProtokollWerte, klimaRaeumeAusLb, mitKlimaPositionen } from '../klima.js';
import { EREIGNISSE as JOURNAL_EREIGNISSE, SAMMLUNG as JOURNAL_SAMMLUNG, journalCsv, journalZeile } from '../journal.js';
import { KL_STANDARD, WB_STANDARD, WP_STANDARD, gesamtWirtschaftlichkeit, klWirtschaftlichkeit, wbWirtschaftlichkeit, wirtVorschlag, wpWirtschaftlichkeit } from '../wirtschaftlichkeit.js';
import { K_FELDNAMEN, K_GRUNDLAGEN, K_HINWEIS, K_PARTEIEN, K_STATUS, K_ZUGANG, MAT_STATUS, abrechnungsVorschlag, chronologie, exportPaket, fehlendeAngaben, kuendigungAendern, kuendigungAnlegen, kuendigungsStand, materialAusProjekt, materialSummen, materialZeile, uebergabeprotokoll } from '../kuendigung.js';
import { LEUCHTE_STANDARD, beleuchtungInLb, beleuchtungsplan, mitBlPositionen } from '../beleuchtung.js';
import { PROTOKOLL_ARTEN, letzteSitzungen, protokollFilter } from '../sitzung.js';
import { alsPruefStromkreise, alsSvg, artikelPreis, mitVpPositionen, verteilerAnsicht, verteilerPlan, schaltplan as vpSchaltplan, zaehlerschrankAnsicht } from '../verteilerplaner.js';
import { anlageAusEingabe, mitAnlage } from '../anlagen.js';
import { anzeigeTitel, formatDatum, formatEuro, formatMenge, heuteIso, kundenName, steuerFuer, summen } from '../logik.js';
import { artikelFuerMaterial } from '../datanorm.js';
import { baustein as bausteinAusEingabe, bausteinPreis } from '../bausteine.js';
import { bestaetigen, datei, esc, formularDaten, schliesseSheet, sheet, toast } from '../ui.js';
import { hakeRaumbuch, raumbuch } from '../raumbuch.js';
import { leitungsbedarf } from '../leitungsbedarf.js';
import { neuePruefung, neuerStromkreis } from '../pruefung.js';
import { plattform } from '../plattform.js';
import { protokoll, store, uid } from '../store.js';
import { textAusBase64url } from '../ids.js';
import { bausteinKontext, betrieb, brAusStundensatzRechner, brVorgaben, dateiName, eigeneKonten, geheZu, idsSitzungErledigt, idsSitzungen, istAdmin, katalogDaten, kopf, ladeBausteine, ladeProjekt, lbEntwuerfe, leistungsstandSheet, meinName, neuZeichnen, pdfSheet, planF2, planInsAngebot, planPreisZahl, planStueckliste, protokollAnlegen, route, speichereBetrieb, speichereKunde, speichereProjekt, view, warenkorbEmpfangen, werkoraTeam, zeitQuelle } from '../app.js';

const vpStand = new Map();

export async function renderVerteilerplan(projektId) {
  const p = projektId ? await ladeProjekt(projektId).catch(() => null) : null;
  const schl = p?.id || '';
  const eingabe = lbEntwuerfe.get(schl) || p?.leitungsbedarf?.eingabe;
  const zurueck = p ? `#/p/${encodeURIComponent(p.id)}` : '#/leitungsbedarf';
  if (!eingabe) {
    view.innerHTML = `${kopf({ zurueck })}<h1 class="h1">Verteiler und Zählerschrank</h1><p class="mute">Der Planer baut auf dem Leitungsbedarf auf. Trage dort zuerst Räume, Verteiler und Wallbox ein.</p><a class="btn block" href="#/leitungsbedarf/${p ? encodeURIComponent(p.id) : ''}">🧵 Zum Leitungsbedarf</a>`;
    return;
  }
  const eigenePreise = await store.list('preise').catch(() => []);
  const st = vpStand.get(schl) || { optionen: { ...(betrieb.vpVorgaben || {}), ...(p?.verteilerplan?.optionen || {}) }, namen: { ...(p?.verteilerplan?.namen || {}) }, ort: '', ansicht: 'ansicht', preise: {} };
  vpStand.set(schl, st);
  let plan;
  try { plan = verteilerPlan(eingabe, st.optionen, { namen: st.namen }); } catch (err) {
    view.innerHTML = `${kopf({ zurueck })}<h1 class="h1">Verteiler und Zählerschrank</h1><p class="mute">${esc(err.message)}</p><a class="btn block" href="#/leitungsbedarf/${p ? encodeURIComponent(p.id) : ''}">🧵 Zum Leitungsbedarf</a>`;
    return;
  }
  const o = plan.optionen;
  const ort = plan.orte.find((x) => x.id === st.ort) || plan.orte[0];
  for (const m of plan.material) if (st.preise[m.bezeichnung] === undefined) { const pr = artikelPreis(m.bezeichnung, { gespeichert: betrieb.verteilerPreise || {}, preise: eigenePreise }); if (pr) st.preise[m.bezeichnung] = pr; }
  const f2 = (v) => esc(String(v ?? '').replace('.', ','));
  const zeichnung = st.ansicht === 'schaltplan' ? vpSchaltplan(ort, o) : ort.art === 'zs' ? zaehlerschrankAnsicht(plan.zaehlerschrank, ort, o) : verteilerAnsicht(ort, o);
  const preisZahlen = () => Object.fromEntries(Object.entries(st.preise).map(([k, v]) => [k, Number(String(v).replace(',', '.')) || 0]));
  const summe = plan.material.reduce((n, m) => n + m.menge * (preisZahlen()[m.bezeichnung] || 0), 0);
  const check = (k, t) => `<label class="check"><input type="checkbox" name="${k}" ${o[k] ? 'checked' : ''}> <span>${t}</span></label>`;
  view.innerHTML = `
    ${kopf({ zurueck })}
    <h1 class="h1">Verteiler und Zählerschrank</h1>
    <p class="mute" style="margin-top:-12px">${p ? `${esc(anzeigeTitel(p))} · ` : ''}automatisch aus dem Leitungsbedarf geplant</p>
    <div class="karte vs-ergebnis">
      <p class="zahl-status"><span>Zählerschrank</span><b>${plan.zaehlerschrank.felder.length}-feldrig</b></p>
      ${plan.orte.map((x) => `<p class="zahl-status"><span>${esc(x.name)}${x.art === 'zs' ? ' (Verteilerfeld)' : ''}</span><b>${x.reihen.length} Reihen · ${x.kreise.length} Kreise · ${x.teBelegt}/${x.teGesamt} TE</b></p>`).join('')}
    </div>
    <div class="chips-wrap" style="margin-top:12px">${plan.orte.map((x) => `<button type="button" class="chip ${x.id === ort.id ? '' : 'grau'}" data-vp-ort="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>
    <div class="chips-wrap">${[['ansicht', 'Ansicht'], ['schaltplan', 'Schaltplan'], ['legende', 'Legende']].map(([k, t]) => `<button type="button" class="chip ${st.ansicht === k ? '' : 'grau'}" data-vp-ansicht="${k}">${t}</button>`).join('')}</div>
    ${st.ansicht === 'legende' ? `
      <div class="karte" id="vp-legende">${ort.kreise.map((k) => `<div class="zeile vp-kreis"><b class="vp-nr">${esc(k.kennz)}</b><span class="zeile-main"><input class="eingabe" data-vp-name="${esc(k.id)}" value="${esc(k.bezeichnung)}" maxlength="40" aria-label="Bezeichnung ${esc(k.kennz)}"><span class="zeile-sub">${esc([k.schutz, k.fi ? `${k.fi}` : 'ohne FI', k.phase, k.leitung].filter(Boolean).join(' · '))}</span></span></div>`).join('') || '<p class="mute" style="padding:12px">Keine Stromkreise.</p>'}</div>
      <p class="mute klein">Bezeichnungen hier ändern – sie erscheinen auf dem Beschriftungsstreifen, im Schaltplan und im PDF.</p>
      <p class="mute klein">Außenleiter: L1 ${ort.aussenleiter[0]} · L2 ${ort.aussenleiter[1]} · L3 ${ort.aussenleiter[2]} einphasige Kreise</p>`
    : `<div class="vp-zeichnung" aria-label="${esc(st.ansicht === 'schaltplan' ? 'Schaltplan' : 'Ansicht')} ${esc(ort.name)}">${alsSvg(zeichnung, { titel: `${ort.name}`, massstab: 1.5 })}</div>
      <p class="mute klein">Zum Vergrößern seitlich wischen oder das PDF öffnen.</p>`}
    ${plan.hinweise.map((h) => `<p class="hinweis-band" style="margin:8px 0">${esc(h)}</p>`).join('')}
    <details class="mehr-felder karte" style="margin-top:12px"><summary>Einstellungen</summary>
      <form id="vpf">
        <div class="reihe"><label class="feld"><span>Kreise je FI</span><input name="maxJeFi" inputmode="numeric" value="${o.maxJeFi}"></label><label class="feld"><span>Mindestens FI je Verteiler</span><input name="minFi" inputmode="numeric" value="${o.minFi}"></label></div>
        <div class="reihe"><label class="feld"><span>FI-Typ</span><select name="fiTyp">${['A', 'F', 'B'].map((t) => `<option ${o.fiTyp === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="feld"><span>Licht</span><select name="lichtIn"><option value="">wie Leitungsbedarf</option><option value="16" ${o.lichtIn === 16 ? 'selected' : ''}>B16</option><option value="10" ${o.lichtIn === 10 ? 'selected' : ''}>B10</option></select></label></div>
        <div class="reihe"><label class="feld"><span>TE je Reihe</span><select name="teReihe">${[12, 14, 18, 24].map((t) => `<option ${o.teReihe === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="feld"><span>Reserve (%)</span><input name="reserve" inputmode="numeric" value="${f2(o.reserve)}"></label></div>
        <label class="feld"><span>Zählerplätze (Haushalt)</span><input name="zaehler" inputmode="numeric" value="${o.zaehler}"></label>
        ${check('fiLs', 'FI/LS-Schalter je Stromkreis statt FI-Gruppen')}
        ${check('wallboxDc', 'Wallbox mit DC-Fehlerstromerkennung (sonst FI Typ B)')}
        ${check('wallboxZaehler', 'Eigener Zählerplatz für die Wallbox (§ 14a)')}
        ${check('spd', 'Überspannungsschutz')}
        ${check('rfz', 'Raum für Zusatzanwendungen')}
      </form>
    </details>
    <div class="label" style="margin-top:12px">Stückliste</div>
    <div class="karte">${plan.material.map((m) => `<div class="zeile lb-summe"><span class="zeile-main"><span class="zeile-titel">${esc(m.bezeichnung)}</span></span><b>${m.menge}×</b><label class="lb-preis"><input inputmode="decimal" data-vp-preis="${esc(m.bezeichnung)}" value="${f2(st.preise[m.bezeichnung] ?? '')}" placeholder="€/Stk." aria-label="Preis ${esc(m.bezeichnung)}"></label></div>`).join('')}
      <p class="zahl-status" style="padding:8px 12px"><span>${summe ? 'Material' : 'Preise je Stück eintragen'}</span><b>${summe ? esc(formatEuro(Math.round(summe * 100) / 100)) : ''}</b></p></div>
    ${p ? `<button type="button" class="btn block" id="vp-angebot" style="margin-top:12px">${(p.ergebnis?.positionen || []).some((x) => x.vpAus) ? '🔄 Im Angebot aktualisieren' : '➕ Stückliste ins Angebot'}</button>
      <button type="button" class="btn sekundaer block" id="vp-pruefung" style="margin-top:8px">🧾 ${esc(ort.name)} als Prüfprotokoll anlegen</button>
      <button type="button" class="btn sekundaer block" id="vp-speichern" style="margin-top:8px">Planung speichern</button>` : ''}
    <button type="button" class="btn sekundaer block" id="vp-pdf" style="margin-top:8px">📄 PDF: Ansicht, Schaltplan, Legende, Stückliste</button>
    <p class="mute klein">Planungshilfe: Zählerschrank vereinfacht nach VDE-AR-N 4100, Fehlerstromschutz nach DIN VDE 0100-410/-722, Überspannungsschutz nach DIN VDE 0100-443/-534. Selektivität, Kurzschlussfestigkeit, Herstellervorgaben und die TAB des Netzbetreibers sind gesondert zu prüfen.</p>`;
  view.querySelectorAll('[data-vp-ort]').forEach((b) => b.addEventListener('click', () => { st.ort = b.dataset.vpOrt; route(); }));
  view.querySelectorAll('[data-vp-ansicht]').forEach((b) => b.addEventListener('click', () => { st.ansicht = b.dataset.vpAnsicht; route(); }));
  view.querySelectorAll('[data-vp-name]').forEach((i) => i.addEventListener('change', () => { st.namen[i.dataset.vpName] = i.value.trim(); route(); }));
  view.querySelectorAll('[data-vp-preis]').forEach((i) => i.addEventListener('change', () => { st.preise[i.dataset.vpPreis] = i.value.trim(); route(); }));
  view.querySelector('#vpf').addEventListener('change', (e) => {
    const f = e.currentTarget;
    const d = formularDaten(f);
    for (const k of ['fiLs', 'wallboxDc', 'wallboxZaehler', 'spd', 'rfz']) d[k] = f.querySelector(`[name="${k}"]`).checked;
    st.optionen = d;
    route();
  });
  const speichern = async (meldung) => {
    const aktuell = await ladeProjekt(p.id);
    await speichereProjekt({ ...aktuell, verteilerplan: { optionen: o, namen: st.namen, am: new Date().toISOString() } });
    await speichereBetrieb({ vpVorgaben: o });
    if (meldung) toast(meldung, 'ok');
    return aktuell;
  };
  view.querySelector('#vp-speichern')?.addEventListener('click', async () => { await speichern('Planung gespeichert'); vpStand.delete(schl); route(); });
  view.querySelector('#vp-angebot')?.addEventListener('click', async () => {
    const preise = preisZahlen();
    await speichereBetrieb({ verteilerPreise: { ...(betrieb.verteilerPreise || {}), ...Object.fromEntries(Object.entries(preise).filter(([, v]) => v > 0)) } });
    await speichern(null);
    const aktuell = await ladeProjekt(p.id);
    await speichereProjekt({ ...aktuell, ergebnis: { ...aktuell.ergebnis, positionen: mitVpPositionen(aktuell.ergebnis?.positionen || [], plan.material, { preise, id: () => uid() }) } });
    const ohne = plan.material.filter((m) => !(preise[m.bezeichnung] > 0)).length;
    toast(`${plan.material.length} Positionen im Angebot${ohne ? ` – ${ohne} noch ohne Preis` : ''}`, 'ok');
    vpStand.delete(schl);
    geheZu(`#/p/${encodeURIComponent(p.id)}`);
  });
  view.querySelector('#vp-pruefung')?.addEventListener('click', async () => {
    await speichern(null);
    const aktuell = await ladeProjekt(p.id);
    const pr = neuePruefung({ id: uid(), datum: heuteIso(), pruefer: betrieb.inhaber || '', anlage: ort.name, art: 'erst', idFn: uid });
    pr.stromkreise = alsPruefStromkreise(ort).map((sk) => neuerStromkreis(sk, uid));
    await speichereProjekt({ ...aktuell, pruefungen: [...(aktuell.pruefungen || []), pr] });
    toast(`Prüfprotokoll mit ${pr.stromkreise.length} Stromkreisen angelegt`, 'ok');
    geheZu(`#/p/${encodeURIComponent(p.id)}/pruefung/${pr.id}`);
  });
  view.querySelector('#vp-pdf').addEventListener('click', async () => {
    const kunde = p?.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
    pdfSheet({ titel: 'Verteiler und Zählerschrank', untertitel: plan.zaehlerschrank.text, kunde, erzeuge: async () => (await import('../pdf.js')).verteilerplanPdf({ projekt: p, plan, betrieb, kunde, preise: preisZahlen() }) });
  });
}

async function planungsProjekt(projektId) {
  const p = await ladeProjekt(projektId).catch(() => null);
  if (!p) { view.innerHTML = `${kopf({ zurueck: '#/' })}<p class="mute">Projekt nicht gefunden.</p>`; return null; }
  if (!p.leitungsbedarf?.eingabe?.raeume?.length) {
    view.innerHTML = `${kopf({ zurueck: `#/planung/${encodeURIComponent(p.id)}` })}<h1 class="h1">Planung</h1><p class="mute">Diese Planung baut auf dem Leitungsbedarf auf. Trage dort zuerst die Räume ein (oder setze Symbole auf einem Plan).</p><a class="btn block" href="#/leitungsbedarf/${encodeURIComponent(p.id)}">🧵 Zum Leitungsbedarf</a>`;
    return null;
  }
  return p;
}

async function planLbAendern(p, fn) {
  const a = await ladeProjekt(p.id);
  const eingabe = fn(a.leitungsbedarf.eingabe);
  let gesamtMeter = a.leitungsbedarf.gesamtMeter;
  try { gesamtMeter = leitungsbedarf(eingabe).gesamtMeter; } catch { /* unvollständig */ }
  await speichereProjekt({ ...a, leitungsbedarf: { ...a.leitungsbedarf, eingabe, gesamtMeter, am: new Date().toISOString() } });
  lbEntwuerfe.delete(p.id);
}

export async function renderPlanung(projektId) {
  const p = await ladeProjekt(projektId).catch(() => null);
  if (!p) { view.innerHTML = `${kopf({ zurueck: '#/' })}<p class="mute">Projekt nicht gefunden.</p>`; return; }
  const lb = p.leitungsbedarf?.eingabe;
  const id = encodeURIComponent(p.id);
  let rb = null; try { rb = lb?.raeume?.length ? raumbuch(p) : null; } catch { rb = null; }
  let aus = null; try { aus = lb?.raeume?.length ? ausstattung(lb) : null; } catch { aus = null; }
  const zeile = (href, icon, titel, sub, an = true) => an ? `<a class="zeile" href="${href}"><span class="aufgabe-icon" aria-hidden="true">${icon}</span><span class="zeile-main"><span class="zeile-titel">${esc(titel)}</span><span class="zeile-sub">${esc(sub)}</span></span><span class="pfeil">›</span></a>` : `<div class="zeile grau"><span class="aufgabe-icon" aria-hidden="true">${icon}</span><span class="zeile-main"><span class="zeile-titel">${esc(titel)}</span><span class="zeile-sub">erst Räume im Leitungsbedarf eintragen</span></span></div>`;
  const hat = !!lb?.raeume?.length;
  view.innerHTML = `
    ${kopf({ zurueck: `#/p/${id}` })}
    <h1 class="h1">Elektroplanung</h1>
    <p class="mute" style="margin-top:-12px">${esc(anzeigeTitel(p))} · alles baut auf dem Leitungsbedarf auf</p>
    <div class="karte">
      ${zeile(`#/leitungsbedarf/${id}`, '🧵', 'Leitungsbedarf und Stromkreise prüfen', hat ? `${lb.raeume.length} Räume · ${p.leitungsbedarf.gesamtMeter || 0} m` : 'Räume, Verteiler, Wallbox eintragen')}
      ${zeile(`#/ausstattung/${id}`, '📏', 'Ausstattungswert', aus ? `${aus.name}${aus.unter ? ` · ${aus.unter} Räume darunter` : ' · erfüllt'}` : '', hat)}
      ${zeile(`#/verteilerplan/${id}`, '⚡', 'Verteiler und Zählerschrank', p.verteilerplan ? 'gespeichert' : 'noch nicht gespeichert', hat)}
      ${zeile(`#/leistungsbilanz/${id}`, '🔌', 'Leistungsbilanz Hausanschluss', p.leistungsbilanz ? `${String(p.leistungsbilanz.strom).replace('.', ',')} A` : 'noch nicht gerechnet', hat || !!p.pvRechnung || !!p.waermepumpe || !!p.klima)}
      ${zeile(`#/beleuchtung/${id}`, '💡', 'Beleuchtung (Lux)', p.beleuchtung ? `${p.beleuchtung.summe || 0} Leuchten` : 'Leuchten je Raum rechnen', hat)}
      ${zeile(`#/rauchmelder/${id}`, '🚨', 'Rauchwarnmelder', p.rauchmelder ? `${p.rauchmelder.anzahl || 0} Melder${p.rauchmelder.anlageId ? ' · Anlage angelegt' : ''}` : 'Pflichträume und Anzahl', hat)}
      ${zeile(`#/datennetz/${id}`, '🌐', 'Datennetz', p.datennetz ? `${p.datennetz.ports || 0} Ports · ${p.datennetz.schrank || ''} HE` : 'Patchfeld, Switch, Portplan', hat)}
      ${zeile(`#/waermepumpe/${id}`, '♨️', 'Wärmepumpe', p.waermepumpe?.nenn ? `${p.waermepumpe.nenn} kW · Heizlast ${String(p.waermepumpe.heizlast).replace('.', ',')} kW` : 'Heizlast, Gerät, Elektroanschluss, Schall')}
      ${zeile(`#/klima/${id}`, '❄️', 'Klimaanlage', p.klima?.geraete ? `${p.klima.geraete} Innengeräte · ${String(p.klima.kw).replace('.', ',')} kW` : 'Kühllast, Split/Multisplit, Leitungen')}
      ${zeile(`#/erdung/${id}`, '🌍', 'Erdungsanlage', p.erdung?.umfang ? `${p.erdung.ring ? 'Ringerder' : 'Fundamenterder'} · ${p.erdung.fahnen} Anschlussfahnen` : 'Fundament-/Ringerder nach DIN 18014')}
      ${zeile(`#/ueberspannung/${id}`, '🛡️', 'Überspannungsschutz', p.ueberspannung ? `${p.ueberspannung.pflicht} notwendig · ${p.ueberspannung.empfohlen} empfohlen` : 'Typ 1/2/3, PV, Wallbox, Sat, Daten')}
      ${zeile(`#/notstrom/${id}`, '🔋', 'Notstrom / Ersatzstrom', p.notstrom ? `${p.notstrom.stunden ? `ca. ${String(p.notstrom.stunden).replace('.', ',')} h Überbrückung` : 'gespeichert'}` : 'Kreise, Überbrückungszeit, Umschaltung')}
      ${zeile(`#/knx/${id}`, '🏠', 'KNX / Smart Home', p.knx ? `${p.knx.teilnehmer} Teilnehmer · ${p.knx.te} TE` : 'Aktoren, Linien, Gruppenadressen')}
      ${zeile(`#/altbau/${id}`, '🏚️', 'Altbau-Begehung', p.altbau ? `${p.altbau.gesamt ?? Object.values(p.altbau.befunde || {}).filter((b) => b.an).length} Befunde${p.altbau.aktiv ? ' · in der Mitarbeiter-App' : ''}` : 'Befunde, Sanierungsangebot, Bericht')}
      ${zeile(`#/wirtschaftlichkeit/${id}`, '💶', 'Wirtschaftlichkeit', p.wirtschaftlichkeit ? `1. Jahr ${formatEuro(Math.round(p.wirtschaftlichkeit.ersparnisJahr1 || 0))}${p.wirtschaftlichkeit.amortisation ? ` · Amortisation ca. ${String(Math.round(p.wirtschaftlichkeit.amortisation * 10) / 10).replace('.', ',')} Jahre` : ''}` : 'PV, Wärmepumpe, Wallbox, Klima – Ersparnis und Amortisation')}
      ${zeile(`#/raumbuch/${id}`, '📋', 'Raumbuch für die Baustelle', rb ? `${rb.erledigt}/${rb.gesamt} erledigt` : '', hat)}
      ${zeile(`#/p/${id}/plaene`, '📐', 'Pläne und Installationsplan', `${(p.plaene || []).length} Pläne`)}
    </div>
    <p class="mute klein">Alle Teile kommen auf Wunsch in die Projektmappe (Übergabe an den Kunden).</p>`;
}

export async function renderAusstattung(projektId) {
  const p = await planungsProjekt(projektId);
  if (!p) return;
  let wert = Number(p.leitungsbedarf.eingabe.ausstattungswert) || 2;
  const NAMEN = { steckdosen: 'Steckdosen', licht: 'Licht', daten: 'Daten', geraete: 'Geräte', herd: 'Herd' };
  const zeichne = () => {
    const a = ausstattung(p.leitungsbedarf.eingabe, { wert });
    view.innerHTML = `
      ${kopf({ zurueck: `#/planung/${encodeURIComponent(p.id)}` })}
      <h1 class="h1">Ausstattungswert</h1>
      <p class="mute" style="margin-top:-12px">${esc(anzeigeTitel(p))} · Richtwerte in Anlehnung an RAL-RG 678 / DIN 18015-2</p>
      <div class="chips">${Object.entries(AUSSTATTUNGSWERTE).map(([w, n]) => `<button type="button" class="chip ${Number(w) === wert ? '' : 'grau'}" data-aw="${w}">${'★'.repeat(Number(w))} ${esc(n)}</button>`).join('')}</div>
      <div class="karte" id="aw-liste">${a.raeume.map((r) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${r.ok ? '✓' : '⚠️'} ${esc(r.name)}</span><span class="zeile-sub">${esc(r.artName)}${r.flaeche ? ` · ${String(r.flaeche).replace('.', ',')} m²` : ''} · ${Object.keys(r.soll).map((f) => `${NAMEN[f]} ${r.ist[f]}/${r.soll[f]}`).join(' · ')}</span></span>${r.ok ? '' : `<b class="rot">+${Object.values(r.fehlt).reduce((x, y) => x + y, 0)}</b>`}</div>`).join('')}</div>
      <p class="zahl-status"><span>${a.unter ? `${a.unter} von ${a.raeume.length} Räumen unter ${esc(a.name)}` : `Alle Räume erfüllen ${esc(a.name)}`}</span><b>${a.unter ? '' : '✓'}</b></p>
      ${a.unter ? '<button type="button" class="btn block" id="aw-uebernehmen">Fehlende Dosen und Auslässe in den Leitungsbedarf übernehmen</button>' : ''}
      <button type="button" class="btn sekundaer block" id="aw-speichern" style="margin-top:8px">Ausstattungswert speichern</button>
      <button type="button" class="btn sekundaer block" id="aw-pdf" style="margin-top:8px">📄 Ausstattung für den Kunden (PDF)</button>
      <p class="mute klein">Geplant/Richtwert je Raum; Wohn- und Schlafräume über 20 m² mit Zuschlag. Die Werte sind Orientierung für das Beratungsgespräch – maßgeblich ist die vereinbarte Ausstattung. Räume ohne Maße zählen wie bis 20 m².</p>`;
    view.querySelectorAll('[data-aw]').forEach((b) => b.addEventListener('click', () => { wert = Number(b.dataset.aw); zeichne(); }));
    view.querySelector('#aw-uebernehmen')?.addEventListener('click', async () => {
      let n = 0;
      await planLbAendern(p, (e) => { const r = ausstattungAnwenden(e, wert); n = r.geaendert; return r.eingabe; });
      toast(`${n} Räume ergänzt – Meter, Stromkreise und Schalterprogramm sind neu gerechnet`, 'ok');
      renderAusstattung(p.id);
    });
    view.querySelector('#aw-speichern').addEventListener('click', async () => {
      await planLbAendern(p, (e) => ({ ...e, ausstattungswert: wert }));
      p.leitungsbedarf.eingabe.ausstattungswert = wert;
      toast('Gespeichert', 'ok');
    });
    view.querySelector('#aw-pdf').addEventListener('click', async () => {
      const kunde = p.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
      pdfSheet({ titel: 'Ausstattung', untertitel: a.name, kunde, erzeuge: async () => (await import('../pdf.js')).ausstattungPdf({ projekt: p, a: ausstattung(p.leitungsbedarf.eingabe, { wert }), betrieb, kunde }) });
    });
  };
  zeichne();
}

export async function renderRauchmelder(projektId) {
  const p = await planungsProjekt(projektId);
  if (!p) return;
  const eigenePreise = await store.list('preise').catch(() => []);
  const st = { land: betrieb.bundesland || 'NW', mitEmpfohlen: true, preis: '', inbetrieb: heuteIso(), ...(p.rauchmelder || {}) };
  if (!st.preis) st.preis = artikelPreis(RWM_ARTIKEL, { gespeichert: betrieb.rwmPreise || {}, preise: eigenePreise }) || '';
  const LAENDER = ['BW', 'BY', 'BE', 'BB', 'HB', 'HH', 'HE', 'MV', 'NI', 'NW', 'RP', 'SL', 'SN', 'ST', 'SH', 'TH'];
  const zeichne = () => {
    const r = rauchmelder(p.leitungsbedarf.eingabe, { land: st.land });
    const anzahl = r.pflicht + (st.mitEmpfohlen ? r.empfohlen : 0);
    view.innerHTML = `
      ${kopf({ zurueck: `#/planung/${encodeURIComponent(p.id)}` })}
      <h1 class="h1">Rauchwarnmelder</h1>
      <p class="mute" style="margin-top:-12px">${esc(anzeigeTitel(p))}</p>
      <div class="karte vs-gruppe">
        <div class="reihe"><label class="feld"><span>Bundesland</span><select id="rwm-land">${LAENDER.map((l) => `<option ${l === r.land ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="feld"><span>Preis je Melder</span><input id="rwm-preis" inputmode="decimal" value="${planF2(st.preis)}" placeholder="€"></label></div>
        <label class="check"><input type="checkbox" id="rwm-empf" ${st.mitEmpfohlen ? 'checked' : ''}> <span>Empfohlene Räume mitnehmen (Wohn-, Ess-, Arbeitszimmer)</span></label>
      </div>
      <div class="karte">${r.raeume.map((x) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${x.status === 'pflicht' ? '🚨' : '➕'} ${esc(x.name)}</span><span class="zeile-sub">${esc(x.grund)}</span></span><b>${x.anzahl}</b></div>`).join('') || '<p class="mute klein" style="padding:12px">Keine Schlafräume oder Flure erkannt – Raumnamen prüfen.</p>'}</div>
      <p class="zahl-status"><span>${r.pflicht} Pflicht${r.empfohlen ? ` + ${r.empfohlen} empfohlen` : ''}</span><b>${anzahl} Melder</b></p>
      <button type="button" class="btn block" id="rwm-angebot" ${anzahl ? '' : 'disabled'}>${(p.ergebnis?.positionen || []).some((x) => x.rwmAus) ? '🔄 Im Angebot aktualisieren' : '➕ Ins Angebot'}</button>
      ${p.kundeId ? `<div class="karte vs-gruppe" style="margin-top:10px"><label class="feld"><span>Montiert am</span><input type="date" id="rwm-datum" value="${esc(st.inbetrieb)}"></label>
        <button type="button" class="btn sekundaer block" id="rwm-anlage" ${anzahl ? '' : 'disabled'}>${st.anlageId ? '🔄 Anlage beim Kunden aktualisieren' : '🚨 Als Anlage beim Kunden anlegen (jährliche Wartung)'}</button></div>` : ''}
      <button type="button" class="btn sekundaer block" id="rwm-pdf" style="margin-top:8px">📄 Übergabeprotokoll Rauchwarnmelder</button>
      <p class="mute klein">Pflichträume nach den Landesbauordnungen: Schlafräume, Kinderzimmer und Flure, über die Rettungswege führen; in Berlin und Brandenburg zusätzlich Aufenthaltsräume außer Küchen. Je Raum bis 60 m² ein Melder, Flure über 15 m mehrere (DIN 14676). Bitte die aktuelle Landesbauordnung prüfen – keine Rechtsberatung.</p>`;
    view.querySelector('#rwm-land').addEventListener('change', (e) => { st.land = e.target.value; zeichne(); });
    view.querySelector('#rwm-empf').addEventListener('change', (e) => { st.mitEmpfohlen = e.target.checked; zeichne(); });
    view.querySelector('#rwm-preis').addEventListener('change', (e) => { st.preis = e.target.value.trim(); });
    view.querySelector('#rwm-datum')?.addEventListener('change', (e) => { st.inbetrieb = e.target.value; });
    const merke = async (extra = {}) => {
      const a = await ladeProjekt(p.id);
      const neu = { land: st.land, mitEmpfohlen: st.mitEmpfohlen, preis: st.preis, inbetrieb: st.inbetrieb, anzahl, anlageId: st.anlageId || '', ...extra };
      await speichereProjekt({ ...a, rauchmelder: neu });
      Object.assign(st, neu); p.rauchmelder = neu;
    };
    view.querySelector('#rwm-angebot').addEventListener('click', async () => {
      const preis = planPreisZahl(st.preis);
      if (preis > 0) await speichereBetrieb({ rwmPreise: { ...(betrieb.rwmPreise || {}), [RWM_ARTIKEL]: preis } });
      await planInsAngebot(p, (pos) => mitRwmPositionen(pos, r, { mitEmpfohlen: st.mitEmpfohlen, preis, stundensatz: Number(betrieb.stundensatz) || 0, id: () => uid() }));
      await merke();
      toast(`${anzahl} Rauchwarnmelder mit Montage im Angebot`, 'ok');
      geheZu(`#/p/${encodeURIComponent(p.id)}`);
    });
    view.querySelector('#rwm-anlage')?.addEventListener('click', async () => {
      const k = await store.get('kunden', p.kundeId);
      const alt = (k.anlagen || []).find((x) => x.id === st.anlageId) || {};
      const raeume = r.raeume.filter((x) => st.mitEmpfohlen || x.status === 'pflicht');
      const anl = anlageAusEingabe({ typ: 'rauchmelder', bezeichnung: `Rauchwarnmelder (${anzahl} Stück)`, standort: anzeigeTitel(p).slice(0, 80), inbetrieb: st.inbetrieb || heuteIso(), intervall: 12, notiz: `Räume: ${raeume.map((x) => `${x.name}${x.anzahl > 1 ? ` (${x.anzahl})` : ''}`).join(', ')}\nWartung jährlich nach DIN 14676.`, leistung: `${anzahl} Stück` }, { id: st.anlageId || uid(), alt });
      await speichereKunde(mitAnlage(k, anl));
      await merke({ anlageId: anl.id });
      toast(`Anlage angelegt – nächste Wartung ${formatDatum(anl.naechste)}`, 'ok');
      zeichne();
    });
    view.querySelector('#rwm-pdf').addEventListener('click', async () => {
      const kunde = p.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
      pdfSheet({ titel: 'Rauchwarnmelder', untertitel: `${anzahl} Melder`, kunde, erzeuge: async () => (await import('../pdf.js')).rauchmelderPdf({ projekt: p, r, mitEmpfohlen: st.mitEmpfohlen, datum: st.inbetrieb, betrieb, kunde }) });
    });
  };
  zeichne();
}

export async function renderBeleuchtung(projektId) {
  const p = await planungsProjekt(projektId);
  if (!p) return;
  const eigenePreise = await store.list('preise').catch(() => []);
  const st = structuredClone(p.beleuchtung?.eingabe || { leuchte: { ...LEUCHTE_STANDARD, ...(betrieb.blLeuchte || {}) }, raeume: {}, wf: 0.8, preis: '' });
  st.raeume ||= {};
  let plan = null;
  const vorschau = (r) => {
    if (!r.raster?.anzahl) return '';
    const W = 120;
    const H = Math.max(30, Math.round((W * Math.min(r.laenge, r.breite)) / Math.max(r.laenge, r.breite)));
    const pkt = [];
    for (let i = 0; i < r.raster.reihen; i++) for (let j = 0; j < r.raster.spalten; j++) pkt.push(`<circle cx="${((j + 0.5) * W) / r.raster.spalten}" cy="${((i + 0.5) * H) / r.raster.reihen}" r="3.2" fill="#d97706"/>`);
    return `<svg viewBox="-2 -2 ${W + 4} ${H + 4}" width="${W + 4}" height="${H + 4}" class="bl-raster" aria-hidden="true"><rect x="0" y="0" width="${W}" height="${H}" fill="#fff" stroke="#555"/>${pkt.join('')}</svg>`;
  };
  const rechne = () => {
    plan = beleuchtungsplan(p.leitungsbedarf.eingabe, st);
    const box = view.querySelector('#bl-ergebnis');
    box.innerHTML = `${plan.raeume.map((r) => `<div class="karte vs-gruppe bl-raum">
      <div class="zeile" style="padding:0"><span class="zeile-main"><span class="zeile-titel">${esc(r.name)}</span><span class="zeile-sub">${r.fehlt ? esc(r.fehlt) + ' – im Leitungsbedarf ergänzen' : `${esc(r.artName)} · ${String(r.flaeche).replace('.', ',')} m² · k ${String(r.k).replace('.', ',')} · η ${String(r.eta).replace('.', ',')}`}</span></span>${r.fehlt ? '' : `<b>${r.aus ? '–' : `${r.n} ×`}</b>`}</div>
      ${r.fehlt ? '' : `<div class="bl-zeile">${vorschau(r)}<div class="mute klein">${r.raster.reihen} × ${r.raster.spalten} · Abstand ${String(r.raster.abstandA).replace('.', ',')} / ${String(r.raster.abstandB).replace('.', ',')} m · Rand ${String(r.raster.randA).replace('.', ',')} / ${String(r.raster.randB).replace('.', ',')} m<br>Soll ${r.e} lx · erreicht ca. <b>${r.erreicht} lx</b> · ${String(r.wattGesamt).replace('.', ',')} W (${String(r.wProM2).replace('.', ',')} W/m²)${r.lichtIst !== r.n ? ` · Leitungsbedarf: ${r.lichtIst} Auslässe` : ''}</div></div>
      <div class="reihe"><label class="feld lb-klein"><span>Soll lx</span><input inputmode="decimal" data-bl="${esc(r.id)}" data-f="lux" value="${planF2(st.raeume[r.id]?.lux || '')}" placeholder="${r.e}"></label><label class="feld lb-klein"><span>Lumen je Leuchte</span><input inputmode="decimal" data-bl="${esc(r.id)}" data-f="lumen" value="${planF2(st.raeume[r.id]?.lumen || '')}" placeholder="${plan.leuchte.lumen}"></label><label class="check" style="align-self:end"><input type="checkbox" data-bl="${esc(r.id)}" data-f="aus" ${r.aus ? 'checked' : ''}> <span>nicht planen</span></label></div>`}
    </div>`).join('')}
    <p class="zahl-status"><span>Summe</span><b>${plan.summe} Leuchten · ${String(plan.watt).replace('.', ',')} W</b></p>`;
    box.querySelectorAll('[data-bl]').forEach((i) => i.addEventListener('change', () => {
      const r = (st.raeume[i.dataset.bl] ||= {});
      r[i.dataset.f] = i.type === 'checkbox' ? i.checked : i.value.trim();
      neuZeichnen(rechne);
    }));
  };
  view.innerHTML = `
    ${kopf({ zurueck: `#/planung/${encodeURIComponent(p.id)}` })}
    <h1 class="h1">Beleuchtung</h1>
    <p class="mute" style="margin-top:-12px">${esc(anzeigeTitel(p))} · Wirkungsgradverfahren</p>
    <form id="blf" class="karte vs-gruppe">
      <label class="feld"><span>Leuchte</span><input name="name" maxlength="60" value="${esc(st.leuchte.name)}"></label>
      <div class="reihe"><label class="feld"><span>Lichtstrom (lm)</span><input name="lumen" inputmode="decimal" value="${planF2(st.leuchte.lumen)}"></label><label class="feld"><span>Leistung (W)</span><input name="watt" inputmode="decimal" value="${planF2(st.leuchte.watt)}"></label></div>
      <div class="reihe"><label class="feld"><span>Wartungsfaktor</span><input name="wf" inputmode="decimal" value="${planF2(st.wf ?? 0.8)}"></label><label class="feld"><span>Preis je Leuchte (€)</span><input name="preis" inputmode="decimal" value="${planF2(st.preis || '')}"></label></div>
    </form>
    <div id="bl-ergebnis"></div>
    <button type="button" class="btn block" id="bl-lb">Lichtauslässe in den Leitungsbedarf übernehmen</button>
    <button type="button" class="btn sekundaer block" id="bl-angebot" style="margin-top:8px">➕ Leuchten ins Angebot</button>
    <button type="button" class="btn sekundaer block" id="bl-speichern" style="margin-top:8px">Speichern</button>
    <button type="button" class="btn sekundaer block" id="bl-pdf" style="margin-top:8px">📄 Beleuchtungsplanung als PDF</button>
    <p class="mute klein">n = E · A / (Φ · η · WF) mit η für LED-Direktleuchten bei heller Decke und Wänden; Sollwerte als Richtwerte in Anlehnung an DIN EN 12464-1 und ASR A3.4 (Arbeitsstätten verbindlich nach ASR, Wohnräume Empfehlung). Für Arbeitsstätten eine lichttechnische Berechnung mit Herstellerdaten machen.</p>`;
  const f = view.querySelector('#blf');
  if (!st.preis) { const pr = artikelPreis(`${st.leuchte.name} ${st.leuchte.lumen} lm, ${String(st.leuchte.watt).replace('.', ',')} W`, { gespeichert: betrieb.blPreise || {}, preise: eigenePreise }); if (pr) { st.preis = pr; f.preis.value = String(pr).replace('.', ','); } }
  f.addEventListener('input', () => {
    const d = formularDaten(f);
    st.leuchte = { name: String(d.name || LEUCHTE_STANDARD.name).trim(), lumen: planPreisZahl(d.lumen) || LEUCHTE_STANDARD.lumen, watt: planPreisZahl(d.watt) || LEUCHTE_STANDARD.watt };
    st.wf = Math.min(1, Math.max(0.5, planPreisZahl(d.wf) || 0.8));
    st.preis = d.preis;
    rechne();
  });
  const speichern = async () => {
    const a = await ladeProjekt(p.id);
    await speichereProjekt({ ...a, beleuchtung: { eingabe: structuredClone(st), summe: plan.summe, watt: plan.watt, am: new Date().toISOString() } });
    await speichereBetrieb({ blLeuchte: st.leuchte });
  };
  view.querySelector('#bl-lb').addEventListener('click', async () => {
    let n = 0;
    await speichern();
    await planLbAendern(p, (e) => { const r = beleuchtungInLb(e, plan); n = r.geaendert; return r.eingabe; });
    p.leitungsbedarf = (await ladeProjekt(p.id)).leitungsbedarf;
    toast(`${n} Räume angepasst – Meter und Raumbuch sind neu gerechnet`, 'ok');
    rechne();
  });
  view.querySelector('#bl-angebot').addEventListener('click', async () => {
    const preis = planPreisZahl(st.preis);
    await speichern();
    if (preis > 0) await speichereBetrieb({ blPreise: { ...(betrieb.blPreise || {}), [`${st.leuchte.name} ${st.leuchte.lumen} lm, ${String(st.leuchte.watt).replace('.', ',')} W`]: preis } });
    await planInsAngebot(p, (pos) => mitBlPositionen(pos, plan, { preis, id: () => uid() }));
    toast(`${plan.summe} Leuchten im Angebot`, 'ok');
    geheZu(`#/p/${encodeURIComponent(p.id)}`);
  });
  view.querySelector('#bl-speichern').addEventListener('click', async () => { await speichern(); toast('Gespeichert', 'ok'); });
  view.querySelector('#bl-pdf').addEventListener('click', async () => {
    const kunde = p.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
    pdfSheet({ titel: 'Beleuchtung', untertitel: `${plan.summe} Leuchten`, kunde, erzeuge: async () => (await import('../pdf.js')).beleuchtungPdf({ projekt: p, plan, betrieb, kunde }) });
  });
  rechne();
}

export async function renderDatennetz(projektId) {
  const p = await planungsProjekt(projektId);
  if (!p) return;
  const eigenePreise = await store.list('preise').catch(() => []);
  const st = { optionen: { ...DN_STANDARD, ...(p.datennetz?.optionen || {}) }, namen: { ...(p.datennetz?.namen || {}) }, preise: {} };
  let plan = null;
  const zeichne = () => {
    plan = datennetz(p.leitungsbedarf.eingabe, st.optionen, { namen: st.namen });
    for (const m of plan.material) if (st.preise[m.bezeichnung] === undefined) { const pr = artikelPreis(m.bezeichnung, { gespeichert: betrieb.dnPreise || {}, preise: eigenePreise }); if (pr) st.preise[m.bezeichnung] = pr; }
    const o = plan.optionen;
    const summe = plan.material.reduce((n, m) => n + m.menge * planPreisZahl(st.preise[m.bezeichnung]), 0);
    view.innerHTML = `
      ${kopf({ zurueck: `#/planung/${encodeURIComponent(p.id)}` })}
      <h1 class="h1">Datennetz</h1>
      <p class="mute" style="margin-top:-12px">${esc(anzeigeTitel(p))} · aus den Datendosen im Leitungsbedarf</p>
      <div class="kennzahlen pv-zahlen">
        <div><span class="zahl">${plan.belegt}</span><span>Ports belegt</span></div>
        <div><span class="zahl">${plan.switchAnzahl > 1 ? `${plan.switchAnzahl}×` : ''}${plan.switchGroesse}</span><span>Switch-Ports</span></div>
        <div><span class="zahl">${plan.schrank} HE</span><span>Schrank</span></div>
      </div>
      <form id="dnf" class="karte vs-gruppe" style="margin-top:12px">
        <div class="reihe"><label class="feld"><span>Datendose</span><select name="portsJeDose"><option value="2" ${o.portsJeDose === 2 ? 'selected' : ''}>2-fach</option><option value="1" ${o.portsJeDose === 1 ? 'selected' : ''}>1-fach</option></select></label><label class="feld"><span>Patchfeld</span><select name="patchfeldPorts"><option value="24" ${o.patchfeldPorts === 24 ? 'selected' : ''}>24 Ports</option><option value="12" ${o.patchfeldPorts === 12 ? 'selected' : ''}>12 Ports</option></select></label></div>
        <label class="check"><input type="checkbox" name="apJeGeschoss" ${o.apJeGeschoss ? 'checked' : ''}> <span>Ein WLAN-Access-Point je Geschoss</span></label>
        <div class="reihe">${o.apJeGeschoss ? '' : `<label class="feld"><span>Access-Points</span><input name="ap" inputmode="numeric" value="${o.ap}"></label>`}<label class="feld"><span>Weitere Ports (Router, Smart Home …)</span><input name="extraPorts" inputmode="numeric" value="${o.extraPorts}"></label><label class="feld"><span>Reserve Switch (%)</span><input name="reserve" inputmode="numeric" value="${o.reserve}"></label></div>
        <label class="check"><input type="checkbox" name="poe" ${o.poe ? 'checked' : ''}> <span>Switch mit PoE+</span></label>
      </form>
      <div class="label" style="margin-top:12px">Portplan (Bezeichnung änderbar)</div>
      <div class="karte">${plan.ports.map((x) => `<div class="zeile dn-port"><span class="vp-nr">P${x.feld}-${String(x.port).padStart(2, '0')}</span><input data-dn-name="${esc(x.key)}" value="${esc(x.bezeichnung)}" maxlength="40" aria-label="Bezeichnung Port ${x.feld}-${x.port}"><span class="mute klein">${esc(x.geschoss)}</span></div>`).join('') || '<p class="mute klein" style="padding:12px">Keine Datendosen eingetragen.</p>'}</div>
      <div class="label" style="margin-top:12px">Stückliste</div>
      <div class="karte">${plan.material.map((m) => `<div class="zeile lb-summe"><span class="zeile-main"><span class="zeile-titel">${esc(m.bezeichnung)}</span></span><b>${m.menge}×</b><label class="lb-preis"><input inputmode="decimal" data-dn-preis="${esc(m.bezeichnung)}" value="${planF2(st.preise[m.bezeichnung] ?? '')}" placeholder="€/Stk." aria-label="Preis ${esc(m.bezeichnung)}"></label></div>`).join('')}
        ${summe ? `<p class="zahl-status" style="padding:8px 12px"><span>Material</span><b>${esc(formatEuro(Math.round(summe * 100) / 100))}</b></p>` : ''}</div>
      ${plan.hinweise.map((h) => `<p class="hinweis-band">${esc(h)}</p>`).join('')}
      <button type="button" class="btn block" id="dn-angebot" ${plan.material.length ? '' : 'disabled'}>${(p.ergebnis?.positionen || []).some((x) => x.dnAus) ? '🔄 Im Angebot aktualisieren' : '➕ Stückliste ins Angebot'}</button>
      <button type="button" class="btn sekundaer block" id="dn-speichern" style="margin-top:8px">Speichern</button>
      <button type="button" class="btn sekundaer block" id="dn-pdf" style="margin-top:8px">📄 Portplan und Beschriftung (PDF)</button>
      <p class="mute klein">Höheneinheiten: Patchfeld und Kabelführung je Feld, Switch, Fachboden Router (2 HE), Steckdosenleiste, plus 20 % Reserve. Verlegekabel steht im Leitungsbedarf.</p>`;
    const f = view.querySelector('#dnf');
    f.addEventListener('change', () => {
      const d = formularDaten(f);
      st.optionen = { ...st.optionen, ...d, apJeGeschoss: f.apJeGeschoss.checked, poe: f.poe.checked };
      neuZeichnen(zeichne);
    });
    view.querySelectorAll('[data-dn-name]').forEach((i) => i.addEventListener('change', () => { st.namen[i.dataset.dnName] = i.value.trim(); }));
    view.querySelectorAll('[data-dn-preis]').forEach((i) => i.addEventListener('change', () => { st.preise[i.dataset.dnPreis] = i.value.trim(); neuZeichnen(zeichne); }));
    const speichern = async () => {
      const a = await ladeProjekt(p.id);
      const namen = Object.fromEntries(Object.entries(st.namen).filter(([, v]) => v));
      await speichereProjekt({ ...a, datennetz: { optionen: dnOptionen(st.optionen), namen, ports: plan.belegt, schrank: plan.schrank, am: new Date().toISOString() } });
      const pz = Object.fromEntries(Object.entries(st.preise).map(([k, v]) => [k, planPreisZahl(v)]).filter(([, v]) => v > 0));
      await speichereBetrieb({ dnPreise: { ...(betrieb.dnPreise || {}), ...pz } });
      return pz;
    };
    view.querySelector('#dn-angebot').addEventListener('click', async () => {
      const pz = await speichern();
      await planInsAngebot(p, (pos) => mitDnPositionen(pos, plan, { preise: pz, id: () => uid() }));
      toast(`${plan.material.length} Positionen Datennetz im Angebot`, 'ok');
      geheZu(`#/p/${encodeURIComponent(p.id)}`);
    });
    view.querySelector('#dn-speichern').addEventListener('click', async () => { await speichern(); toast('Gespeichert', 'ok'); });
    view.querySelector('#dn-pdf').addEventListener('click', async () => {
      const kunde = p.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
      const plan2 = datennetz(p.leitungsbedarf.eingabe, st.optionen, { namen: st.namen });
      pdfSheet({ titel: 'Datennetz', untertitel: `${plan2.belegt} Ports`, kunde, erzeuge: async () => (await import('../pdf.js')).datennetzPdf({ projekt: p, plan: plan2, betrieb, kunde }) });
    });
  };
  zeichne();
}

const planOpt = (obj, sel, name = (v) => v.name) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${String(k) === String(sel) ? 'selected' : ''}>${esc(name(v))}</option>`).join('');

async function planAnlage(p, { key, typ, bezeichnung, leistung, notiz }) {
  const k = await store.get('kunden', p.kundeId);
  const a = await ladeProjekt(p.id);
  const altId = a[key]?.anlageId;
  const alt = (k.anlagen || []).find((x) => x.id === altId) || {};
  const anl = anlageAusEingabe({ typ, bezeichnung, standort: anzeigeTitel(p).slice(0, 80), inbetrieb: alt.inbetrieb || heuteIso(), intervall: 12, leistung, notiz, hersteller: alt.hersteller, modell: alt.modell, seriennummer: alt.seriennummer }, { id: altId || uid(), alt });
  await speichereKunde(mitAnlage(k, anl));
  await speichereProjekt({ ...a, [key]: { ...(a[key] || {}), anlageId: anl.id } });
  toast(`Anlage beim Kunden ${altId ? 'aktualisiert' : 'angelegt'} – nächste Wartung ${formatDatum(anl.naechste)}`, 'ok');
  return anl.id;
}

async function planInLeistungsbilanz(p, v) {
  const a = await ladeProjekt(p.id);
  const basis = a.leistungsbilanz?.eingabe || { ...lbilVorschlag(a), hak: betrieb.lbilVorgaben?.hak || 63 };
  const eingabe = mitVerbraucher(basis, v);
  const e = leistungsbilanz(eingabe);
  await speichereProjekt({ ...a, leistungsbilanz: { ...(a.leistungsbilanz || {}), eingabe, strom: e.strom, summe: e.summe, am: new Date().toISOString() } });
  toast(`In der Leistungsbilanz: ${String(e.summe).replace('.', ',')} kW gleichzeitig, ${String(e.strom).replace('.', ',')} A`, 'ok');
}

export async function renderWaermepumpe(projektId) {
  const p = await ladeProjekt(projektId).catch(() => null);
  if (!p) { view.innerHTML = `${kopf({ zurueck: '#/' })}<p class="mute">Projekt nicht gefunden.</p>`; return; }
  const kunde = p.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
  const eigenePreise = await store.list('preise').catch(() => []);
  const lbR = p.leitungsbedarf?.eingabe?.raeume || [];
  const st = structuredClone(p.waermepumpe?.eingabe || { normAussen: normAussenAusPlz(kunde?.plz || betrieb.plz), personen: 4, ...(betrieb.wpVorgaben || {}) });
  const preise = {};
  let w = null;
  let stkSig = '';
  const id = encodeURIComponent(p.id);
  const e0 = wpEingabe(st);
  view.innerHTML = `
    ${kopf({ zurueck: `#/planung/${id}` })}
    <h1 class="h1">Wärmepumpe</h1>
    <p class="mute" style="margin-top:-12px">${esc(anzeigeTitel(p))} · überschlägige Auslegung und Elektroanschluss</p>
    <form id="wpf" class="karte vs-gruppe">
      <div class="label">Heizlast</div>
      <label class="feld"><span>Ermitteln aus</span><select name="methode"><option value="flaeche" ${e0.methode === 'flaeche' ? 'selected' : ''}>Wohnfläche und Baujahr</option><option value="verbrauch" ${e0.methode === 'verbrauch' ? 'selected' : ''}>bisherigem Verbrauch</option></select></label>
      <div class="reihe"><label class="feld"><span>Beheizte Fläche (m²)</span><input name="flaeche" inputmode="decimal" value="${planF2(st.flaeche || '')}" placeholder="${lbR.length ? 'aus Räumen' : 'm²'}"></label><label class="feld"><span>Normaußentemp.</span><select name="normAussen">${NORMAUSSEN.map((t) => `<option value="${t}" ${t === e0.normAussen ? 'selected' : ''}>${t} °C</option>`).join('')}</select></label></div>
      <label class="feld" data-wp-zeige="flaeche"><span>Baustandard</span><select name="baustandard">${planOpt(BAUSTANDARDS, e0.baustandard, (v) => `${v.name} (${v.w} W/m²)`)}</select></label>
      <div class="reihe" data-wp-zeige="verbrauch"><label class="feld"><span>Jahresverbrauch</span><input name="verbrauch" inputmode="decimal" value="${planF2(st.verbrauch || '')}" placeholder="Mittel 3 Jahre"></label><label class="feld"><span>Einheit</span><select name="energietraeger"><option value="gas" ${e0.energietraeger === 'gas' ? 'selected' : ''}>kWh Gas</option><option value="oel" ${e0.energietraeger === 'oel' ? 'selected' : ''}>Liter Heizöl</option><option value="strom" ${e0.energietraeger === 'strom' ? 'selected' : ''}>kWh Strom</option></select></label></div>
      <label class="check" data-wp-zeige="verbrauch"><input type="checkbox" name="wwImVerbrauch" ${e0.wwImVerbrauch ? 'checked' : ''}> <span>Warmwasser war im Verbrauch enthalten</span></label>
      <div class="reihe"><label class="feld"><span>Personen (Warmwasser)</span><input name="personen" inputmode="numeric" value="${e0.personen}"></label><label class="feld"><span>Zuschlag (kW)</span><input name="zuschlag" inputmode="decimal" value="${planF2(st.zuschlag || '')}" placeholder="z. B. Pool"></label></div>
      <div class="label" style="margin-top:6px">Anlage</div>
      <div class="reihe"><label class="feld"><span>Bauart</span><select name="bauart">${planOpt(BAUARTEN, e0.bauart, (v) => v)}</select></label><label class="feld"><span>Heizflächen</span><select name="vorlauf">${planOpt(VORLAUF, e0.vorlauf)}</select></label></div>
      <div class="reihe"><label class="feld"><span>Sperrzeit (h/Tag)</span><input name="sperrzeit" inputmode="decimal" value="${planF2(st.sperrzeit || '')}" placeholder="0"></label><label class="feld"><span>Zählung</span><select name="zaehler"><option value="gemeinsam" ${e0.zaehler === 'gemeinsam' ? 'selected' : ''}>über Haushaltszähler</option><option value="eigen" ${e0.zaehler === 'eigen' ? 'selected' : ''}>eigener WP-Zähler</option></select></label></div>
      <label class="feld"><span>Zuleitung Verteiler → Wärmepumpe (m)</span><input name="leitungLaenge" inputmode="decimal" value="${planF2(e0.leitungLaenge)}"></label>
      <label class="check"><input type="checkbox" name="geraet" ${e0.geraet === 'ja' ? 'checked' : ''}> <span>Wärmepumpe und Speicher mit anbieten (sonst nur Elektroanschluss)</span></label>
      <div class="label" style="margin-top:6px">Schall (Außengerät)</div>
      <div class="reihe"><label class="feld"><span>Schallleistung L<sub>WA</sub> dB(A)</span><input name="lwa" inputmode="decimal" value="${planF2(st.lwa || '')}" placeholder="Datenblatt"></label><label class="feld"><span>Abstand Nachbar (m)</span><input name="abstand" inputmode="decimal" value="${planF2(st.abstand || '')}"></label></div>
      <div class="reihe"><label class="feld"><span>Aufstellung</span><select name="aufstellung">${planOpt(AUFSTELLUNG, e0.aufstellung)}</select></label><label class="feld"><span>Gebiet</span><select name="gebiet">${planOpt(GEBIETE, e0.gebiet)}</select></label></div>
    </form>
    <div id="wp-erg"></div>
    <div class="label" style="margin-top:12px">Stückliste</div>
    <div id="wp-stk"></div>
    <button type="button" class="btn block" id="wp-angebot">➕ Ins Angebot</button>
    <button type="button" class="btn sekundaer block" id="wp-lbil" style="margin-top:8px">🔌 In die Leistungsbilanz übernehmen</button>
    ${p.kundeId ? '<button type="button" class="btn sekundaer block" id="wp-anlage" style="margin-top:8px">♨️ Als Anlage beim Kunden (jährliche Wartung)</button>' : ''}
    <button type="button" class="btn sekundaer block" id="wp-protokoll" style="margin-top:8px">📋 Inbetriebnahmeprotokoll anlegen</button>
    <button type="button" class="btn sekundaer block" id="wp-speichern" style="margin-top:8px">Speichern</button>
    <button type="button" class="btn sekundaer block" id="wp-pdf" style="margin-top:8px">📄 Auslegung für den Kunden (PDF)</button>
    <a class="btn sekundaer block" href="#/wirtschaftlichkeit/${id}" style="margin-top:8px">💶 Wirtschaftlichkeit rechnen</a>
    <p class="mute klein">Überschlägig: spezifische Heizlast nach Baustandard (bei −12 °C) bzw. Verbrauch ÷ 2000 Vollbenutzungsstunden, Warmwasser 0,25 kW je Person. Luft/Wasser-Leistung ca. 2 %/K unter A2, Auslegung monoenergetisch mit Bivalenzpunkt um −5 °C. Ersetzt keine raumweise Heizlastberechnung nach DIN EN 12831 und keine Herstellerauslegung.</p>`;
  const f = view.querySelector('#wpf');
  const zeigeFelder = () => view.querySelectorAll('[data-wp-zeige]').forEach((x) => { x.style.display = x.dataset.wpZeige === f.methode.value ? '' : 'none'; });
  const lies = () => {
    const d = formularDaten(f);
    Object.assign(st, d, { wwImVerbrauch: f.wwImVerbrauch.checked, geraet: f.geraet.checked ? 'ja' : 'nein' });
  };
  const rechne = () => {
    w = waermepumpe(st, { raeume: lbR });
    const material = wpMaterial(w);
    for (const m of material) if (preise[m.bezeichnung] === undefined && m.art !== 'arbeit') { const pr = artikelPreis(m.bezeichnung, { gespeichert: betrieb.wpPreise || {}, preise: eigenePreise }); if (pr) preise[m.bezeichnung] = pr; }
    const d = (v) => String(v).replace('.', ',');
    const el = w.elektro;
    view.querySelector('#wp-erg').innerHTML = !w.nenn ? `<p class="hinweis-band">${esc(w.hinweise[0] || 'Bitte Fläche oder Verbrauch eintragen.')}</p>` : `
      <div class="kennzahlen pv-zahlen" style="margin-top:12px">
        <div><span class="zahl">${d(w.heizlast)}</span><span>kW Heizlast</span></div>
        <div><span class="zahl">${w.nenn} kW</span><span>Wärmepumpe</span></div>
        <div><span class="zahl">${w.heizstab ? `${w.heizstab} kW` : '–'}</span><span>Heizstab</span></div>
      </div>
      <div class="karte vs-gruppe" style="margin-top:10px">
        <p class="klein">${esc(w.herleitung)} = <b>${d(w.heizlast)} kW</b>${w.flaeche ? ` (${w.spez} W/m²)` : ''}; + Warmwasser ${d(w.wwKw)} kW${w.eingabe.zuschlag ? ` + Zuschlag ${d(w.eingabe.zuschlag)} kW` : ''}${w.sperrFaktor > 1 ? ` × Sperrzeit ${d(w.sperrFaktor)}` : ''} = <b>${d(w.bedarf)} kW</b></p>
        <p class="klein">${esc(w.bauartName)} ${w.nenn} kW${w.eingabe.bauart !== 'sole' ? ' (bei A2/W35)' : ''} · Bivalenzpunkt <b>${d(w.biv)} °C</b> · bei ${w.eingabe.normAussen} °C ca. ${d(w.beiNat)} kW (${w.deckung} %)${w.heizstab ? `, Rest Heizstab ${w.heizstab} kW` : ''}</p>
        <p class="klein">Pufferspeicher ${w.puffer} l · Warmwasserspeicher ${w.wwSpeicher} l · JAZ ca. ${d(w.jaz)} · Wärme ${w.waermeJahr.toLocaleString('de-DE')} kWh/a → Strom ca. <b>${w.stromJahr.toLocaleString('de-DE')} kWh/a</b></p>
        <p class="klein">Elektro: Verdichter max. ${d(el.pVerdichter)} kW (${d(el.iVerdichter)} A) → C${el.sichV}, NYM-J 5×${d(el.qV)}${el.heizstab ? ` · Heizstab ${el.heizstab} kW (${d(el.iStab)} A) → B${el.sichS}, NYM-J 5×${d(el.qS)}` : ''} · zusammen ${d(el.pElektrisch)} kW</p>
        ${w.schall ? `<p class="klein ${w.schall.ok === false ? 'rot' : ''}">Schall: L<sub>WA</sub> ${d(w.schall.lwa)} dB(A) ${esc(AUFSTELLUNG[w.eingabe.aufstellung].name)} → nachts ${w.schall.grenze} dB(A) ab ca. <b>${d(w.schall.noetig)} m</b>${w.schall.beiAbstand !== null ? ` · bei ${d(w.eingabe.abstand)} m ca. ${d(w.schall.beiAbstand)} dB(A) ${w.schall.ok ? '✓' : '✗'}` : ''}</p>` : ''}
      </div>
      ${w.raeume.length ? `<div class="label" style="margin-top:12px">Heizlast je Raum (überschlägig)</div><div class="karte">${w.raeume.map((r) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(r.name)}</span><span class="zeile-sub">${d(r.flaeche)} m² · ${r.ti} °C</span></span><b>${r.w} W</b></div>`).join('')}</div>` : ''}
      ${w.hinweise.map((h) => `<p class="hinweis-band">${esc(h)}</p>`).join('')}`;
    const sig = JSON.stringify([material.map((m) => [m.bezeichnung, m.menge]), preise]);
    if (sig !== stkSig) {
      stkSig = sig;
      view.querySelector('#wp-stk').innerHTML = planStueckliste(material, preise, 'data-wp-preis');
      view.querySelectorAll('[data-wp-preis]').forEach((i) => i.addEventListener('change', () => { preise[i.dataset.wpPreis] = i.value.trim(); rechne(); }));
    }
    view.querySelector('#wp-angebot').disabled = !w.nenn;
  };
  f.addEventListener('input', () => { lies(); zeigeFelder(); rechne(); });
  f.addEventListener('change', () => { lies(); zeigeFelder(); rechne(); });
  const speichern = async () => {
    const a = await ladeProjekt(p.id);
    await speichereProjekt({ ...a, waermepumpe: { ...(a.waermepumpe || {}), eingabe: wpEingabe(st), nenn: w.nenn, heizlast: w.heizlast, heizstab: w.heizstab, pElektrisch: w.elektro.pElektrisch, am: new Date().toISOString() } });
    const pz = Object.fromEntries(Object.entries(preise).map(([k, v]) => [k, planPreisZahl(v)]).filter(([, v]) => v > 0));
    await speichereBetrieb({ wpPreise: { ...(betrieb.wpPreise || {}), ...pz } });
    return pz;
  };
  view.querySelector('#wp-angebot').addEventListener('click', async () => {
    const pz = await speichern();
    await planInsAngebot(p, (pos) => mitWpPositionen(pos, w, { preise: pz, stundensatz: Number(betrieb.stundensatz) || 0, id: () => uid() }));
    toast('Wärmepumpe im Angebot', 'ok');
    geheZu(`#/p/${id}`);
  });
  view.querySelector('#wp-lbil').addEventListener('click', async () => {
    await speichern();
    await planInLeistungsbilanz(p, { id: 'wp', typ: 'waermepumpe', name: `Wärmepumpe ${w.nenn} kW${w.heizstab ? ` + Heizstab ${w.heizstab} kW` : ''}`, anzahl: 1, kw: w.elektro.pElektrisch, g: 1, phasen: 3 });
  });
  view.querySelector('#wp-anlage')?.addEventListener('click', async () => {
    await speichern();
    await planAnlage(p, { key: 'waermepumpe', typ: 'waermepumpe', bezeichnung: `${w.bauartName}-Wärmepumpe ${w.nenn} kW`, leistung: `${w.nenn} kW`, notiz: `Heizlast ca. ${String(w.heizlast).replace('.', ',')} kW, Heizstab ${w.heizstab} kW, Puffer ${w.puffer} l, Warmwasser ${w.wwSpeicher} l.\nWartung jährlich nach Herstellerangabe.` });
  });
  view.querySelector('#wp-protokoll').addEventListener('click', async () => {
    await speichern();
    protokollAnlegen(p, 'waermepumpe', { vorlage: 'waermepumpe', werte: wpProtokollWerte(w) });
  });
  view.querySelector('#wp-speichern').addEventListener('click', async () => { await speichern(); toast('Gespeichert', 'ok'); });
  view.querySelector('#wp-pdf').addEventListener('click', () => {
    pdfSheet({ titel: 'Wärmepumpe', untertitel: `${w.nenn} kW`, kunde, erzeuge: async () => (await import('../pdf.js')).waermepumpePdf({ projekt: p, w, material: wpMaterial(w), betrieb, kunde }) });
  });
  zeigeFelder();
  rechne();
}

export async function renderKlima(projektId) {
  // Lazy Loading (Runde 36)
  const { KAELTEMITTEL } = await import('../protokolle.js');
  const p = await ladeProjekt(projektId).catch(() => null);
  if (!p) { view.innerHTML = `${kopf({ zurueck: '#/' })}<p class="mute">Projekt nicht gefunden.</p>`; return; }
  const kunde = p.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
  const eigenePreise = await store.list('preise').catch(() => []);
  const st = structuredClone(p.klima?.eingabe || { raeume: klimaRaeumeAusLb(p.leitungsbedarf?.eingabe), system: 'auto', kaeltemittel: 'R32' });
  const preise = {};
  let k = null;
  const id = encodeURIComponent(p.id);
  const zeichne = () => {
    k = klima(st);
    const d = (v) => String(v).replace('.', ',');
    const material = klimaMaterial(k);
    for (const m of material) if (preise[m.bezeichnung] === undefined && m.art !== 'arbeit') { const pr = artikelPreis(m.bezeichnung, { gespeichert: betrieb.klimaPreise || {}, preise: eigenePreise }); if (pr) preise[m.bezeichnung] = pr; }
    const sel = (i, f, obj, v) => `<select data-kl="${i}" data-f="${f}">${planOpt(obj, v)}</select>`;
    view.innerHTML = `
      ${kopf({ zurueck: `#/planung/${id}` })}
      <h1 class="h1">Klimaanlage</h1>
      <p class="mute" style="margin-top:-12px">${esc(anzeigeTitel(p))} · Kühllast überschlägig, Geräte, Leitungen, Elektro</p>
      <div class="karte vs-gruppe">
        <div class="reihe"><label class="feld"><span>System</span><select id="kl-system"><option value="auto" ${st.system === 'auto' ? 'selected' : ''}>automatisch</option><option value="single" ${st.system === 'single' ? 'selected' : ''}>Single-Split je Raum</option><option value="multi" ${st.system === 'multi' ? 'selected' : ''}>Multisplit</option></select></label>
        <label class="feld"><span>Kältemittel</span><select id="kl-km">${Object.keys(KAELTEMITTEL).map((x) => `<option ${x === k.eingabe.kaeltemittel ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
        <div class="reihe"><label class="feld"><span>Zuleitung Verteiler → Außengerät (m)</span><input id="kl-zul" inputmode="decimal" value="${planF2(k.eingabe.zuleitung)}"></label></div>
        <label class="check"><input type="checkbox" id="kl-geraet" ${k.eingabe.geraet === 'ja' ? 'checked' : ''}> <span>Geräte mit anbieten (sonst nur Montage und Material)</span></label>
      </div>
      ${k.raeume.map((r, i) => `<div class="karte vs-gruppe bl-raum">
        <div class="reihe"><label class="feld"><span>Raum</span><input data-kl="${i}" data-f="name" value="${esc(r.name)}" maxlength="40"></label><label class="feld lb-klein"><span>m²</span><input data-kl="${i}" data-f="flaeche" inputmode="decimal" value="${planF2(r.flaeche || '')}"></label><button type="button" class="btn sekundaer klein" data-kl-weg="${i}" aria-label="Raum entfernen" style="align-self:end">✕</button></div>
        <div class="reihe"><label class="feld lb-klein"><span>Fenster m²</span><input data-kl="${i}" data-f="fenster" inputmode="decimal" value="${planF2(r.fenster || '')}"></label><label class="feld"><span>Richtung</span>${sel(i, 'richtung', RICHTUNGEN, r.richtung)}</label><label class="feld"><span>Sonnenschutz</span>${sel(i, 'sonnenschutz', SONNENSCHUTZ, r.sonnenschutz)}</label></div>
        <div class="reihe"><label class="feld lb-klein"><span>Personen</span><input data-kl="${i}" data-f="personen" inputmode="numeric" value="${r.personen}"></label><label class="feld lb-klein"><span>Geräte W</span><input data-kl="${i}" data-f="geraete" inputmode="numeric" value="${r.geraete}"></label><label class="feld lb-klein"><span>Leitung m</span><input data-kl="${i}" data-f="leitung" inputmode="decimal" value="${planF2(r.leitung)}"></label></div>
        <div class="reihe"><label class="check"><input type="checkbox" data-kl="${i}" data-f="dach" ${r.dach ? 'checked' : ''}> <span>unter dem Dach</span></label><label class="check"><input type="checkbox" data-kl="${i}" data-f="pumpe" ${r.pumpe ? 'checked' : ''}> <span>Kondensatpumpe</span></label></div>
        <div class="zeile" style="padding:0"><span class="zeile-main"><span class="zeile-sub">Kühllast ${r.last.w} W (${r.last.wProM2} W/m²): Fläche ${r.last.grund}, Sonne ${r.last.sonne}, Personen ${r.last.personen}, Geräte ${r.last.geraete}</span></span>
          <label class="feld lb-klein"><span>Innengerät</span><select data-kl="${i}" data-f="innenKw"><option value="0">auto (${d(r.auto)} kW)</option>${INNEN.map((g) => `<option value="${g.kw}" ${r.innenKw === g.kw ? 'selected' : ''}>${d(g.kw)} kW</option>`).join('')}</select></label></div>
        ${r.zuKlein ? '<p class="rot klein">Innengerät kleiner als die Kühllast</p>' : ''}
      </div>`).join('')}
      <button type="button" class="btn sekundaer block" id="kl-neu">+ Raum</button>
      ${p.leitungsbedarf?.eingabe?.raeume?.length ? '<button type="button" class="btn sekundaer block" id="kl-lb" style="margin-top:8px">Räume aus dem Leitungsbedarf holen</button>' : ''}
      ${k.raeume.length ? `<div class="kennzahlen pv-zahlen" style="margin-top:12px">
        <div><span class="zahl">${d(Math.round(k.summeLast / 100) / 10)}</span><span>kW Kühllast</span></div>
        <div><span class="zahl">${k.aussen.length}</span><span>Außengerät${k.aussen.length === 1 ? '' : 'e'}</span></div>
        <div><span class="zahl">${d(k.pElektrisch)}</span><span>kW elektrisch</span></div>
      </div>
      <div class="karte">${k.aussen.map((a) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(a.art)}</span><span class="zeile-sub">${esc(k.raeume.filter((r) => a.raeume.includes(r.id)).map((r) => `${r.name} ${d(r.innen)} kW (${r.rohr})`).join(' · '))}<br>Füllung ca. ${d(a.fuellung)} kg ${esc(k.eingabe.kaeltemittel)}${a.nachfuellen ? ` (davon ${d(a.nachfuellen)} kg nachfüllen)` : ''}${a.co2 ? ` = ${d(a.co2.t)} t CO₂-Äq.` : ''} · ${a.phasen === 3 ? '400' : '230'} V ${d(a.strom)} A → C${a.sicherung}, NYM-J ${a.phasen === 3 ? 5 : 3}×${d(a.q)}</span></span></div>`).join('')}</div>
      ${k.hinweise.map((h) => `<p class="hinweis-band">${esc(h)}</p>`).join('')}
      <div class="label" style="margin-top:12px">Stückliste</div>
      ${planStueckliste(material, preise, 'data-kl-preis')}
      <button type="button" class="btn block" id="kl-angebot">➕ Ins Angebot</button>
      <button type="button" class="btn sekundaer block" id="kl-lbil" style="margin-top:8px">🔌 In die Leistungsbilanz übernehmen</button>
      ${p.kundeId ? '<button type="button" class="btn sekundaer block" id="kl-anlage" style="margin-top:8px">❄️ Als Anlage beim Kunden (jährliche Wartung)</button>' : ''}
      <button type="button" class="btn sekundaer block" id="kl-protokoll" style="margin-top:8px">📋 Inbetriebnahme- und Dichtheitsprotokoll anlegen</button>
      <button type="button" class="btn sekundaer block" id="kl-speichern" style="margin-top:8px">Speichern</button>
      <button type="button" class="btn sekundaer block" id="kl-pdf" style="margin-top:8px">📄 Klimaplanung für den Kunden (PDF)</button>
    <a class="btn sekundaer block" href="#/wirtschaftlichkeit/${id}" style="margin-top:8px">💶 Wirtschaftlichkeit rechnen</a>` : '<p class="mute">Noch keine Räume – „+ Raum“ tippen.</p>'}
      <p class="mute klein">Kühllast überschlägig: Fläche 30 W/m² (unter dem Dach 50), Fenster je Himmelsrichtung mit Sonnenschutz-Faktor, 100 W je Person, Geräte. Innengerät mit 10 % Reserve. Ersetzt keine Kühllastberechnung nach VDI 2078 und keine Herstellerauslegung (Leitungslängen, Höhenunterschied, Kombinationen).</p>`;
    const set = (i, f, v) => { st.raeume = k.eingabe.raeume.map((x, j) => (j === i ? { ...x, [f]: v } : x)); };
    view.querySelectorAll('[data-kl]').forEach((el) => el.addEventListener('change', () => { set(Number(el.dataset.kl), el.dataset.f, el.type === 'checkbox' ? el.checked : el.value.trim()); neuZeichnen(zeichne); }));
    view.querySelectorAll('[data-kl-weg]').forEach((b) => b.addEventListener('click', () => { st.raeume = k.eingabe.raeume.filter((_, j) => j !== Number(b.dataset.klWeg)); zeichne(); }));
    view.querySelector('#kl-neu').addEventListener('click', () => { st.raeume = [...k.eingabe.raeume, { id: uid(), name: `Raum ${k.raeume.length + 1}`, flaeche: 20, fenster: 3 }]; zeichne(); });
    view.querySelector('#kl-lb')?.addEventListener('click', () => {
      const da = new Set(k.eingabe.raeume.map((r) => r.id));
      const neu = klimaRaeumeAusLb(p.leitungsbedarf.eingabe).filter((r) => !da.has(r.id));
      st.raeume = [...k.eingabe.raeume, ...neu].slice(0, 12);
      toast(neu.length ? `${neu.length} Räume übernommen` : 'Keine weiteren Wohn-/Schlafräume gefunden');
      zeichne();
    });
    view.querySelector('#kl-system').addEventListener('change', (e) => { st.system = e.target.value; zeichne(); });
    view.querySelector('#kl-km').addEventListener('change', (e) => { st.kaeltemittel = e.target.value; zeichne(); });
    view.querySelector('#kl-zul').addEventListener('change', (e) => { st.zuleitung = e.target.value; neuZeichnen(zeichne); });
    view.querySelector('#kl-geraet').addEventListener('change', (e) => { st.geraet = e.target.checked ? 'ja' : 'nein'; zeichne(); });
    view.querySelectorAll('[data-kl-preis]').forEach((i) => i.addEventListener('change', () => { preise[i.dataset.klPreis] = i.value.trim(); neuZeichnen(zeichne); }));
    if (!k.raeume.length) return;
    const speichern = async () => {
      const a = await ladeProjekt(p.id);
      await speichereProjekt({ ...a, klima: { ...(a.klima || {}), eingabe: klimaEingabe(st), geraete: k.raeume.length, kw: Math.round(k.aussen.reduce((s, x) => s + x.kw, 0) * 10) / 10, pElektrisch: k.pElektrisch, am: new Date().toISOString() } });
      const pz = Object.fromEntries(Object.entries(preise).map(([x, v]) => [x, planPreisZahl(v)]).filter(([, v]) => v > 0));
      await speichereBetrieb({ klimaPreise: { ...(betrieb.klimaPreise || {}), ...pz } });
      return pz;
    };
    view.querySelector('#kl-angebot').addEventListener('click', async () => {
      const pz = await speichern();
      await planInsAngebot(p, (pos) => mitKlimaPositionen(pos, k, { preise: pz, stundensatz: Number(betrieb.stundensatz) || 0, id: () => uid() }));
      toast('Klimaanlage im Angebot', 'ok');
      geheZu(`#/p/${id}`);
    });
    view.querySelector('#kl-lbil').addEventListener('click', async () => {
      await speichern();
      await planInLeistungsbilanz(p, { id: 'klima', typ: 'klima', name: `Klimaanlage (${k.aussen.length} Außengerät${k.aussen.length === 1 ? '' : 'e'})`, anzahl: 1, kw: k.pElektrisch, g: 1, phasen: k.pElektrisch > 4.6 ? 3 : 1 });
    });
    view.querySelector('#kl-anlage')?.addEventListener('click', async () => {
      await speichern();
      await planAnlage(p, { key: 'klima', typ: 'klima', bezeichnung: `${k.system === 'multi' ? 'Multisplit' : 'Split'}-Klimaanlage ${k.raeume.length} Innengerät${k.raeume.length === 1 ? '' : 'e'}`, leistung: `${String(Math.round(k.aussen.reduce((s, x) => s + x.kw, 0) * 10) / 10).replace('.', ',')} kW`, notiz: `${k.raeume.map((r) => `${r.name}: ${String(r.innen).replace('.', ',')} kW`).join(', ')}\nKältemittel ${k.eingabe.kaeltemittel}, ca. ${String(k.fuellung).replace('.', ',')} kg. Wartung jährlich; Dichtheitskontrolle nach F-Gase-Verordnung, falls erforderlich.` });
    });
    view.querySelector('#kl-protokoll').addEventListener('click', async () => {
      await speichern();
      protokollAnlegen(p, 'klima', { vorlage: 'klima', werte: klimaProtokollWerte(k) });
    });
    view.querySelector('#kl-speichern').addEventListener('click', async () => { await speichern(); toast('Gespeichert', 'ok'); });
    view.querySelector('#kl-pdf').addEventListener('click', () => {
      pdfSheet({ titel: 'Klimaanlage', untertitel: `${k.raeume.length} Räume`, kunde, erzeuge: async () => (await import('../pdf.js')).klimaPdf({ projekt: p, k, material: klimaMaterial(k), betrieb, kunde }) });
    });
  };
  zeichne();
}

const WIRT_FELDER = {
  wp: {
    titel: '♨️ Wärmepumpe gegen alte Heizung',
    haupt: [['investition', 'Investition brutto', '€'], ['foerderProzent', 'Förderung', '%'], ['ohnehin', 'Ohnehin-Kosten neue Gas-/Ölheizung', '€'], ['waerme', 'Wärmebedarf (Heizung + Warmwasser)', 'kWh/a'], ['alt', 'Bisherige Heizung', '', [['gas', 'Gas'], ['oel', 'Öl']]], ['altPreis', 'Preis bisher', 'ct/kWh'], ['wpPreis', 'Strompreis Wärmepumpe', 'ct/kWh'], ['jaz', 'Jahresarbeitszahl', '']],
    mehr: [['foerderMax', 'Förderfähige Kosten max.', '€'], ['altNutzung', 'Nutzungsgrad alte Heizung', ''], ['altGrund', 'Grundpreis Gas/Tank', '€/a'], ['altWartung', 'Wartung, Schornsteinfeger alt', '€/a'], ['altSteigerung', 'Preissteigerung Gas/Öl', '%/a'], ['co2Plus', 'Anstieg CO₂-Preis', '€/t je Jahr'], ['wpGrund', 'Grundpreis WP-Zähler', '€/a'], ['wpWartung', 'Wartung Wärmepumpe', '€/a'], ['wpSteigerung', 'Strompreissteigerung', '%/a'], ['rabatt14a', 'Netzentgelt-Rabatt § 14a', '€/a'], ['pvAnteil', 'Anteil eigener PV-Strom', '%'], ['pvVerguetung', 'Entgangene Einspeisevergütung', 'ct/kWh']],
  },
  wb: {
    titel: '🚗 Wallbox gegen Verbrenner oder öffentliches Laden',
    haupt: [['investition', 'Investition brutto', '€'], ['foerderung', 'Förderung', '€'], ['vergleich', 'Vergleich mit', '', [['verbrenner', 'Verbrenner'], ['oeffentlich', 'nur öffentlich laden']]], ['km', 'Fahrleistung', 'km/a'], ['verbrauch', 'Verbrauch E-Auto', 'kWh/100 km'], ['anteilHeim', 'Anteil zu Hause geladen', '%'], ['heimPreis', 'Strompreis zu Hause', 'ct/kWh'], ['oeffentlichPreis', 'Preis öffentlich', 'ct/kWh']],
    mehr: [['kraftstoff', 'Kraftstoff', '', [['benzin', 'Benzin'], ['diesel', 'Diesel']]], ['lJe100', 'Verbrauch Verbrenner', 'l/100 km'], ['literPreis', 'Kraftstoffpreis', '€/l'], ['kraftstoffSteigerung', 'Preissteigerung Kraftstoff', '%/a'], ['stromSteigerung', 'Strompreissteigerung', '%/a'], ['wartungDiff', 'Mehrkosten Wartung Verbrenner', '€/a'], ['verluste', 'Ladeverluste', '%'], ['rabatt14a', 'Netzentgelt-Rabatt § 14a', '€/a'], ['pvAnteil', 'Anteil PV-Überschuss', '%'], ['pvVerguetung', 'Entgangene Einspeisevergütung', 'ct/kWh']],
  },
  kl: {
    titel: '❄️ Klimaanlage: Betriebskosten und Heizen',
    haupt: [['investition', 'Investition brutto', '€'], ['kw', 'Kälteleistung', 'kW'], ['kuehlStunden', 'Kühlstunden (Volllast)', 'h/a'], ['seer', 'SEER', ''], ['strompreis', 'Strompreis', 'ct/kWh'], ['pvAnteil', 'Kühlstrom aus PV', '%'], ['heizWaerme', 'Heizen in der Übergangszeit', 'kWh Wärme/a']],
    mehr: [['scop', 'SCOP', ''], ['heizAlt', 'Ersetzt beim Heizen', '', [['gas', 'Gas'], ['oel', 'Öl'], ['strom', 'Strom (Direkt)']]], ['heizAltPreis', 'Preis bisher', 'ct/kWh'], ['heizAltNutzung', 'Nutzungsgrad bisher', ''], ['wartung', 'Wartung', '€/a'], ['steigerung', 'Strompreissteigerung', '%/a'], ['pvVerguetung', 'Entgangene Einspeisevergütung', 'ct/kWh']],
  },
};

const WIRT_STD = { wp: WP_STANDARD, wb: WB_STANDARD, kl: KL_STANDARD };

const WIRT_RECHNE = { wp: wpWirtschaftlichkeit, wb: wbWirtschaftlichkeit, kl: klWirtschaftlichkeit };

const euroR = (n) => `${Math.round(Number(n) || 0).toLocaleString('de-DE')} €`;

const jahreText = (a, inv = 1) => (!inv ? 'Investition fehlt' : a === null ? 'nicht in 20 Jahren' : a === 0 ? 'sofort' : `ca. ${String(Math.round(a * 10) / 10).replace('.', ',')} Jahre`);

const jahreZahl = (a, inv = 1) => (!inv ? ['–', 'Investition eintragen'] : a === null ? ['–', 'keine Amortisation in 20 J.'] : [String(Math.round(a * 10) / 10).replace('.', ','), 'Jahre Amortisation']);

function wirtBalken(jahre) {
  const W = 340; const H = 90; const max = Math.max(...jahre.map((j) => Math.abs(j.kumuliert)), 1); const bw = W / jahre.length; const m = H / 2;
  return `<svg viewBox="0 0 ${W} ${H + 12}" class="wirt-balken" role="img" aria-label="Kumuliertes Ergebnis über 20 Jahre"><line x1="0" y1="${m}" x2="${W}" y2="${m}" stroke="#bbb"/>${jahre.map((j, i) => { const h = (Math.abs(j.kumuliert) / max) * (m - 2); return `<rect x="${i * bw + 1}" y="${j.kumuliert >= 0 ? m - h : m}" width="${bw - 2}" height="${h}" fill="${j.kumuliert >= 0 ? '#166534' : '#b91c1c'}"/>${(i + 1) % 5 === 0 ? `<text x="${i * bw + bw / 2}" y="${H + 10}" font-size="8" text-anchor="middle" fill="#666">${j.jahr}</text>` : ''}`; }).join('')}</svg>`;
}

export async function renderWirtschaftlichkeit(projektId) {
  const p = await ladeProjekt(projektId).catch(() => null);
  if (!p) { view.innerHTML = `${kopf({ zurueck: '#/' })}<p class="mute">Projekt nicht gefunden.</p>`; return; }
  const kunde = p.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
  const steuer = steuerFuer(betrieb, p);
  const summeAus = (flag) => { const pos = (p.ergebnis?.positionen || []).filter((x) => (typeof flag === 'function' ? flag(x) : x[flag])); return pos.length ? Math.round(summen(pos, steuer).brutto) : 0; };
  const vs = wirtVorschlag(p, { summeAus });
  const wbInv = summeAus((x) => /wallbox|ladestation|ladepunkt/i.test(x.bezeichnung || ''));
  if (vs.wb && wbInv) vs.wb.investition = wbInv;
  const alt = p.wirtschaftlichkeit || {};
  const st = {
    pv: { an: alt.pv?.an ?? !!vs.pv },
    wp: { an: alt.wp?.an ?? !!vs.wp, eingabe: { ...(vs.wp || {}), ...(alt.wp?.eingabe || {}) } },
    wb: { an: alt.wb?.an ?? !!vs.wb, eingabe: { ...(vs.wb || {}), ...(alt.wb?.eingabe || {}) } },
    kl: { an: alt.kl?.an ?? !!vs.kl, eingabe: { ...(vs.kl || {}), ...(alt.kl?.eingabe || {}) } },
  };
  const id = encodeURIComponent(p.id);
  const feld = (teil, [k, label, einheit, optionen]) => {
    const v = st[teil].eingabe[k] ?? WIRT_STD[teil][k];
    if (optionen) return `<label class="feld"><span>${esc(label)}</span><select name="${k}">${optionen.map(([o, n]) => `<option value="${o}" ${String(v) === o ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
    return `<label class="feld"><span>${esc(label)}${einheit ? ` (${esc(einheit)})` : ''}</span><input name="${k}" inputmode="decimal" value="${planF2(v)}"></label>`;
  };
  const paare = (teil, liste) => { const out = []; for (let i = 0; i < liste.length; i += 2) out.push(`<div class="reihe">${liste.slice(i, i + 2).map((f) => feld(teil, f)).join('')}</div>`); return out.join(''); };
  view.innerHTML = `
    ${kopf({ zurueck: `#/planung/${id}` })}
    <h1 class="h1">Wirtschaftlichkeit</h1>
    <p class="mute" style="margin-top:-12px">${esc(anzeigeTitel(p))} · Schätzung über 20 Jahre</p>
    <div class="karte vs-gruppe">
      <label class="check"><input type="checkbox" data-wirt-an="pv" ${st.pv.an ? 'checked' : ''} ${p.pvRechnung ? '' : 'disabled'}> <span>☀️ PV-Anlage aus dem PV-Rechner ${p.pvRechnung ? '' : '(noch nicht gerechnet)'}</span></label>
      <a class="klein" href="#/pv/${id}">PV-Rechner öffnen</a>
    </div>
    ${['wp', 'wb', 'kl'].map((teil) => `<form class="karte vs-gruppe" data-wirt="${teil}">
      <label class="check"><b><input type="checkbox" data-wirt-an="${teil}" ${st[teil].an ? 'checked' : ''}> ${esc(WIRT_FELDER[teil].titel)}</b></label>
      <div data-wirt-felder="${teil}" ${st[teil].an ? '' : 'style="display:none"'}>
        ${paare(teil, WIRT_FELDER[teil].haupt)}
        <details class="mehr-felder"><summary>Weitere Annahmen</summary>${paare(teil, WIRT_FELDER[teil].mehr)}</details>
        <div data-wirt-erg="${teil}"></div>
      </div>
    </form>`).join('')}
    <h2 class="h2">Gesamtbild</h2>
    <div id="wirt-gesamt"></div>
    <label class="check" style="margin-top:8px"><input type="checkbox" id="wirt-angebot" ${alt.imAngebot ? 'checked' : ''}> <span>Als Seite ins Angebot (PDF)</span></label>
    <button type="button" class="btn block" id="wirt-speichern" style="margin-top:8px">Speichern</button>
    <button type="button" class="btn sekundaer block" id="wirt-pdf" style="margin-top:8px">📄 Wirtschaftlichkeit für den Kunden (PDF)</button>
    <p class="mute klein">Vereinfachtes Modell ohne Zinsen über 20 Jahre mit Preissteigerung. Investitionen kommen, soweit vorhanden, aus den Angebotspositionen. Förderung bitte selbst eintragen – Sätze, Boni und Höchstbeträge ändern sich; den aktuellen Stand bei der Förderstelle prüfen. Unverbindliche Schätzung, keine Steuer- oder Förderberatung.</p>`;
  let g = null;
  const rechne = () => {
    const d = (v) => String(v).replace('.', ',');
    for (const teil of ['wp', 'wb', 'kl']) {
      const box = view.querySelector(`[data-wirt-erg="${teil}"]`);
      if (!st[teil].an) { box.innerHTML = ''; continue; }
      const r = WIRT_RECHNE[teil](st[teil].eingabe);
      const zeilen = teil === 'wp'
        ? [['Bisher pro Jahr', euroR(r.altJahr1)], ['Mit Wärmepumpe', euroR(r.wpJahr1)], ['Förderung', euroR(r.foerderung)], ['Eigenanteil', euroR(r.netto)], ['Stromverbrauch', `${r.stromWp.toLocaleString('de-DE')} kWh/a`], ['CO₂ weniger', `${(r.co2Ersparnis / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} t/a`]]
        : teil === 'wb'
          ? [[r.eingabe.vergleich === 'verbrenner' ? 'Verbrenner pro Jahr' : 'Nur öffentlich', euroR(r.vergleichJahr1)], ['Mit Wallbox', euroR(r.mitWbJahr1)], ['Je 100 km', `${d(r.je100.mitWb)} € statt ${d(r.je100.vergleich)} €`], ['Ladestrom zu Hause', `${r.heim.toLocaleString('de-DE')} kWh/a`]]
          : [['Kühlen pro Jahr', `${euroR(r.kuehlJahr1)} (${r.kuehlStrom} kWh)`], ['Pro Sommermonat', `ca. ${euroR(r.proMonatSommer)}`], ...(r.eingabe.heizWaerme ? [['Ersparnis Heizen', euroR(r.heizErsparnisJahr1)]] : []), ['Betrieb gesamt', `${euroR(r.betriebJahr1)}/a inkl. Wartung`]];
      box.innerHTML = `<div class="kennzahlen pv-zahlen" style="margin-top:8px">
          <div><span class="zahl">${euroR(r.ersparnisJahr1)}</span><span>${r.ersparnisJahr1 >= 0 ? 'Ersparnis 1. Jahr' : 'Kosten 1. Jahr'}</span></div>
          <div><span class="zahl">${esc(jahreZahl(r.amortisation, r.eingabe.investition)[0])}</span><span>${esc(jahreZahl(r.amortisation, r.eingabe.investition)[1])}</span></div>
          <div><span class="zahl">${euroR(r.summe)}</span><span>nach 20 Jahren</span></div></div>
        <div class="karte" style="margin-top:8px">${zeilen.map(([a, b]) => `<div class="zeile"><span class="zeile-main"><span class="zeile-sub">${esc(a)}</span></span><b>${esc(b)}</b></div>`).join('')}</div>
        ${teil === 'kl' && !r.eingabe.heizWaerme ? '<p class="mute klein">Kühlen ist Komfort und spart kein Geld – gezeigt werden die Betriebskosten. Mit Heizen in der Übergangszeit kann sich die Anlage teilweise bezahlt machen.</p>' : ''}`;
    }
    g = gesamtWirtschaftlichkeit({ pv: st.pv.an ? p.pvRechnung?.eingabe : null, wp: st.wp.an ? st.wp.eingabe : null, wb: st.wb.an ? st.wb.eingabe : null, kl: st.kl.an ? st.kl.eingabe : null });
    view.querySelector('#wirt-gesamt').innerHTML = !g.teile.length ? '<p class="mute">Mindestens einen Teil einbeziehen.</p>' : `
      <div class="kennzahlen pv-zahlen">
        <div><span class="zahl">${euroR(g.investition)}</span><span>Eigenanteil gesamt</span></div>
        <div><span class="zahl">${euroR(g.ersparnisJahr1)}</span><span>Ersparnis 1. Jahr</span></div>
        <div><span class="zahl">${esc(jahreZahl(g.amortisation, g.investition)[0])}</span><span>${esc(jahreZahl(g.amortisation, g.investition)[1])}</span></div>
      </div>
      <div class="karte" style="margin-top:8px">${g.teile.map((t) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(t.name)}</span><span class="zeile-sub">Eigenanteil ${euroR(t.investition)} · 1. Jahr ${euroR(t.ersparnisJahr1)} · ${esc(jahreText(t.amortisation, t.investition))}</span></span><b>${euroR(t.summe)}</b></div>`).join('')}
        <p class="zahl-status" style="padding:8px 12px"><span>Ergebnis nach 20 Jahren</span><b>${euroR(g.summe)}</b></p></div>
      ${g.pv && g.mehrVerbrauch ? `<p class="hinweis-band">Mit Wärmepumpe, Wallbox und Klima steigt der Eigenverbrauch der PV von ${g.pv.quoteVorher} % auf ${g.pv.quoteNachher} % (${g.pv.eigenVorher.toLocaleString('de-DE')} → ${g.pv.eigenNachher.toLocaleString('de-DE')} kWh). Im Gesamtbild zählt der PV-Strom nur bei der PV, nicht doppelt.</p>` : ''}
      ${wirtBalken(g.jahre)}
      <p class="mute klein">CO₂ weniger: ca. ${(g.co2 / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} t pro Jahr${g.foerderung ? ` · Förderung ${euroR(g.foerderung)} eingerechnet` : ''}</p>`;
  };
  view.querySelectorAll('form[data-wirt]').forEach((f) => {
    const teil = f.dataset.wirt;
    const lies = () => { const d = formularDaten(f); delete d[`an`]; st[teil].eingabe = Object.fromEntries(Object.entries(d).filter(([k]) => k in WIRT_STD[teil])); };
    f.addEventListener('input', () => { lies(); rechne(); });
    f.addEventListener('change', () => { lies(); rechne(); });
    f.addEventListener('submit', (e) => e.preventDefault());
  });
  view.querySelectorAll('[data-wirt-an]').forEach((c) => c.addEventListener('change', () => {
    const teil = c.dataset.wirtAn;
    st[teil].an = c.checked;
    const box = view.querySelector(`[data-wirt-felder="${teil}"]`);
    if (box) box.style.display = c.checked ? '' : 'none';
    rechne();
  }));
  const speichern = async () => {
    const a = await ladeProjekt(p.id);
    const daten = { pv: { an: st.pv.an }, imAngebot: view.querySelector('#wirt-angebot').checked, ersparnisJahr1: g?.ersparnisJahr1 ?? 0, amortisation: g?.amortisation ?? null, am: new Date().toISOString() };
    for (const teil of ['wp', 'wb', 'kl']) daten[teil] = { an: st[teil].an, eingabe: st[teil].eingabe };
    await speichereProjekt({ ...a, wirtschaftlichkeit: daten });
    p.wirtschaftlichkeit = daten;
  };
  view.querySelector('#wirt-speichern').addEventListener('click', async () => { await speichern(); toast(view.querySelector('#wirt-angebot').checked ? 'Gespeichert – kommt als Seite ins Angebot' : 'Gespeichert', 'ok'); });
  view.querySelector('#wirt-pdf').addEventListener('click', async () => {
    await speichern();
    pdfSheet({ titel: 'Wirtschaftlichkeit', untertitel: anzeigeTitel(p), kunde, erzeuge: async () => (await import('../pdf.js')).wirtschaftlichkeitPdf({ projekt: p, betrieb, kunde }) });
  });
  rechne();
}

export async function renderRaumbuch(projektId) {
  const p = await ladeProjekt(projektId).catch(() => null);
  if (!p) { view.innerHTML = `${kopf({ zurueck: '#/' })}<p class="mute">Projekt nicht gefunden.</p>`; return; }
  const rb = raumbuch(p);
  view.innerHTML = `
    ${kopf({ zurueck: `#/p/${encodeURIComponent(p.id)}` })}
    <h1 class="h1">Raumbuch</h1>
    <p class="mute" style="margin-top:-12px">${esc(anzeigeTitel(p))} · ${rb.erledigt} von ${rb.gesamt} Punkten erledigt</p>
    ${rb.raeume.length ? `${!p.verteilerplan ? `<p class="hinweis-band">Stromkreise und FI erscheinen, sobald der Verteilerplan gespeichert ist. <a href="#/verteilerplan/${encodeURIComponent(p.id)}">Verteiler planen</a></p>` : ''}
    ${rb.raeume.map((r) => `<details class="karte rb-raum" open><summary class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(r.name)}</span><span class="zeile-sub">${esc([r.geschoss, r.verteiler].filter(Boolean).join(' · '))}</span></span><b>${r.erledigt}/${r.punkte.length}</b></summary>
      ${r.punkte.map((pt) => `<label class="check zeile"><input type="checkbox" data-rb="${esc(pt.id)}" ${pt.erledigt ? 'checked' : ''}> <span><b>${pt.anzahl > 1 ? `${pt.anzahl} × ` : ''}${esc(pt.text)}</b><br><small class="mute">${esc([pt.hoehe, pt.stromkreis, pt.leitung, pt.hinweis].filter(Boolean).join(' · '))}${pt.am ? ` · erledigt ${esc(formatDatum(pt.am))}` : ''}</small></span></label>`).join('')}
    </details>`).join('')}
    <button type="button" class="btn block" id="rb-pdf" style="margin-top:12px">📄 Raumbuch als PDF</button>
    <p class="mute klein">Höhen bis Dosenmitte über Fertigfußboden, übliche Werte nach den Installationszonen der DIN 18015-3; Abweichungen nach Absprache mit dem Kunden. Die Monteure haken in der Mitarbeiter-App ab, sobald sie dem Projekt zugeordnet sind.</p>`
    : `<p class="mute">Das Raumbuch entsteht aus dem Leitungsbedarf. Trage dort Räume mit Steckdosen, Licht und Schaltern ein.</p><a class="btn block" href="#/leitungsbedarf/${encodeURIComponent(p.id)}">🧵 Zum Leitungsbedarf</a>`}`;
  view.querySelectorAll('[data-rb]').forEach((el) => el.addEventListener('change', async () => {
    try {
      const aktuell = await ladeProjekt(p.id);
      await speichereProjekt(hakeRaumbuch(aktuell, el.dataset.rb, el.checked));
      renderRaumbuch(p.id);
    } catch (err) { el.checked = !el.checked; if (err.code !== 'konflikt') toast(err.message, 'fehler'); }
  }));
  view.querySelector('#rb-pdf')?.addEventListener('click', async () => {
    const kunde = p.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
    pdfSheet({ titel: 'Raumbuch', untertitel: anzeigeTitel(p), kunde, erzeuge: async () => (await import('../pdf.js')).raumbuchPdf({ projekt: p, rb, betrieb, kunde }) });
  });
}

export async function renderLeistungsbilanz(projektId) {
  const p = projektId ? await ladeProjekt(projektId).catch(() => null) : null;
  const st = structuredClone(p?.leistungsbilanz?.eingabe || { ...lbilVorschlag(p || {}), hak: betrieb.lbilVorgaben?.hak || 63 });
  st.verbraucher ||= [];
  const f2 = (v) => esc(String(v ?? '').replace('.', ','));
  const de = (n) => String(n).replace('.', ',');
  const zahlFeld = (name, label, wert, einheit = '', ph = '') => `<label class="feld"><span>${label}${einheit ? ` (${einheit})` : ''}</span><input name="${name}" inputmode="decimal" value="${f2(wert)}" placeholder="${esc(ph)}"></label>`;
  const zeichne = () => {
    view.innerHTML = `
    ${kopf({ zurueck: p ? `#/p/${encodeURIComponent(p.id)}` : '#/profil' })}
    <h1 class="h1">Leistungsbilanz Hausanschluss</h1>
    <p class="mute" style="margin-top:-12px">${p ? esc(anzeigeTitel(p)) : 'Gleichzeitige Leistung und Hausanschlusssicherung'}</p>
    <form id="lbilf">
      <div class="karte vs-gruppe">
        <div class="reihe">${zahlFeld('wohnungen', 'Wohnungen', st.wohnungen ?? 1)}<label class="feld"><span>Hausanschlusssicherung</span><select name="hak">${HAK_SICHERUNGEN.map((h) => `<option value="${h}" ${Number(st.hak || 63) === h ? 'selected' : ''}>${h} A</option>`).join('')}</select></label></div>
        <label class="check"><input type="checkbox" name="dle" ${st.dle ? 'checked' : ''}> <span>Warmwasser mit Durchlauferhitzer</span></label>
        <div class="reihe">${zahlFeld('pvKwp', 'PV-Anlage', st.pvKwp, 'kWp', '0 = ohne')}${zahlFeld('wrKva', 'Wechselrichter', st.wrKva, 'kVA', 'leer = wie kWp')}</div>
      </div>
      <div class="label" style="margin-top:12px">Große Verbraucher</div>
      ${st.verbraucher.map((v, i) => `<div class="karte vs-gruppe" data-lbil-v="${i}">
        <div class="reihe"><label class="feld"><span>Art</span><select name="verbraucher.${i}.typ">${Object.entries(LBIL_VERBRAUCHER).map(([k, x]) => `<option value="${k}" ${v.typ === k ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label><label class="feld"><span>Bezeichnung</span><input name="verbraucher.${i}.name" value="${esc(v.name || '')}" maxlength="60"></label></div>
        <div class="reihe">${zahlFeld(`verbraucher.${i}.anzahl`, 'Anzahl', v.anzahl ?? 1)}${zahlFeld(`verbraucher.${i}.kw`, 'Leistung je Stück', v.kw, 'kW')}${zahlFeld(`verbraucher.${i}.g`, 'Gleichzeitigkeit', v.g ?? 1, '0–1')}</div>
        <div class="reihe"><label class="feld"><span>Anschluss</span><select name="verbraucher.${i}.phasen"><option value="3" ${Number(v.phasen) !== 1 ? 'selected' : ''}>dreiphasig</option><option value="1" ${Number(v.phasen) === 1 ? 'selected' : ''}>einphasig</option></select></label><button type="button" class="btn sekundaer" data-lbil-weg="${i}" style="align-self:end">Entfernen</button></div>
      </div>`).join('')}
      <div class="chips">${Object.entries(LBIL_VERBRAUCHER).map(([k, x]) => `<button type="button" class="chip" data-lbil-neu="${k}">+ ${esc(x.name)}</button>`).join('')}</div>
      <div class="karte vs-gruppe" style="margin-top:10px">
        <label class="check"><input type="checkbox" name="lastmanagement" ${st.lastmanagement ? 'checked' : ''}> <span>Lastmanagement für die Wallboxen</span></label>
        ${zahlFeld('lmGrenze', 'Grenze alle Wallboxen zusammen', st.lmGrenze, 'kW')}
      </div>
    </form>
    <div id="lbil-ergebnis"></div>
    ${p ? '<button type="button" class="btn block" id="lbil-speichern" style="margin-top:12px">Speichern</button>' : ''}
    <button type="button" class="btn sekundaer block" id="lbil-pdf" style="margin-top:8px">📄 PDF</button>
    <p class="mute klein">Richtwerte für Wohnungen in Anlehnung an DIN 18015-1, große Verbraucher mit eigenem Gleichzeitigkeitsfaktor, Strom bei 400 V und cos φ 0,95. Die verbindliche Bemessung des Hausanschlusses legt der Netzbetreiber fest. Keine Rechtsberatung.</p>`;
    binde();
    rechne();
  };
  let r = null;
  const lies = () => {
    for (const el of view.querySelector('#lbilf').elements) {
      if (!el.name) continue;
      const t = el.name.split('.');
      const wert = el.type === 'checkbox' ? el.checked : el.value;
      let ziel = st;
      for (let k = 0; k < t.length - 1; k++) ziel = ziel[t[k]] ||= {};
      ziel[t[t.length - 1]] = wert;
    }
  };
  const rechne = () => {
    r = leistungsbilanz(st);
    const box = view.querySelector('#lbil-ergebnis');
    const farbe = r.auslastung > 100 ? 'rot' : r.auslastung > 85 ? 'gelb' : 'gruen';
    box.innerHTML = `
      <h2 class="h2">Ergebnis</h2>
      <div class="kennzahlen pv-zahlen">
        <div><span class="zahl">${de(r.summe)}</span><span>kW gleichzeitig</span></div>
        <div><span class="zahl">${de(r.strom)} A</span><span>je Außenleiter</span></div>
        <div><span class="zahl ${farbe}">${r.auslastung} %</span><span>von ${r.eingabe.hak} A</span></div>
      </div>
      <div class="karte">${r.zeilen.map((z) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(z.name)}</span><span class="zeile-sub">${z.installiert !== null ? `${de(z.installiert)} kW installiert · g = ${de(z.g)}` : esc(z.hinweis || '')}</span></span><b>${de(z.kw)} kW</b></div>`).join('')}
        <p class="zahl-status" style="padding:8px 12px"><span>${r.auslastung > 100 ? `Reicht nicht – mindestens ${r.empfehlung ? `${r.empfehlung} A` : 'Sonderanschluss'}` : 'Hausanschlusssicherung reicht'}</span><b>${r.auslastung > 100 ? '⚠️' : '✓'}</b></p>
        ${r.pvEinspeisung ? `<p class="zahl-status" style="padding:0 12px 8px"><span>Einspeisung PV ${de(r.pvEinspeisung)} kVA</span><b>${de(r.iPv)} A</b></p>` : ''}
      </div>
      ${r.hinweise.map((h) => `<p class="hinweis-band">${esc(h)}</p>`).join('')}`;
  };
  const binde = () => {
    const form = view.querySelector('#lbilf');
    form.addEventListener('input', () => { lies(); rechne(); });
    form.addEventListener('change', (ev) => {
      lies();
      const m = ev.target.name?.match(/^verbraucher\.(\d+)\.typ$/);
      if (m) { const v = st.verbraucher[Number(m[1])]; const d = LBIL_VERBRAUCHER[v.typ]; Object.assign(v, { name: d.name, kw: d.kw, g: d.g }); zeichne(); return; }
      rechne();
    });
    form.addEventListener('submit', (e) => e.preventDefault());
    view.querySelectorAll('[data-lbil-neu]').forEach((b) => b.addEventListener('click', () => { lies(); const d = LBIL_VERBRAUCHER[b.dataset.lbilNeu]; st.verbraucher.push({ id: uid(), typ: b.dataset.lbilNeu, name: d.name, anzahl: 1, kw: d.kw, g: d.g, phasen: 3 }); zeichne(); }));
    view.querySelectorAll('[data-lbil-weg]').forEach((b) => b.addEventListener('click', () => { lies(); st.verbraucher.splice(Number(b.dataset.lbilWeg), 1); zeichne(); }));
    view.querySelector('#lbil-speichern')?.addEventListener('click', async () => {
      const aktuell = await ladeProjekt(p.id);
      await speichereProjekt({ ...aktuell, leistungsbilanz: { eingabe: structuredClone(st), summe: r.summe, strom: r.strom, am: new Date().toISOString() } });
      await speichereBetrieb({ lbilVorgaben: { hak: Number(st.hak) || 63 } });
      toast('Leistungsbilanz gespeichert', 'ok');
    });
    view.querySelector('#lbil-pdf').addEventListener('click', async () => {
      const kunde = p?.kundeId ? await store.get('kunden', p.kundeId).catch(() => null) : null;
      pdfSheet({ titel: 'Leistungsbilanz', untertitel: p ? anzeigeTitel(p) : '', kunde, erzeuge: async () => (await import('../pdf.js')).leistungsbilanzPdf({ projekt: p, ergebnis: r, betrieb, kunde }) });
    });
  };
  zeichne();
}

export async function renderKuendigung(id) {
  const p = await ladeProjekt(id).catch(() => null);
  if (!p) { view.innerHTML = `${kopf({ zurueck: '#/auftraege' })}<p class="leer">Auftrag nicht gefunden.</p>`; return; }
  const [kunden, bestellungen, zeiten] = await Promise.all([store.list('kunden'), store.list('bestellungen').catch(() => []), werkoraTeam() ? Promise.resolve([]) : zeitQuelle.liste().catch(() => [])]);
  const kunde = kunden.find((k) => k.id === p.kundeId);
  const k = p.kuendigung;
  const titel = anzeigeTitel(p);
  if (!k) {
    view.innerHTML = `${kopf({ zurueck: `#/p/${p.id}` })}
      <h1 class="h1">⚖ Auftrag gekündigt oder abgebrochen</h1>
      <p class="mute">${esc(titel)}${kunde ? ` · ${esc(kundenName(kunde))}` : ''}</p>
      <p class="hinweis-band">${esc(K_HINWEIS)}</p>
      <form id="kd-neu" class="karte stack" style="padding:14px">
        <div class="reihe"><label class="feld"><span>Kündigungsdatum (Datum der Erklärung)</span><input type="date" name="kuendigungsdatum" value="${esc(heuteIso())}"></label>
        <label class="feld"><span>Zugegangen am</span><input type="date" name="zugangAm"></label></div>
        <div class="reihe"><label class="feld"><span>Zugang per</span><select name="zugangArt">${Object.entries(K_ZUGANG).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label>
        <label class="feld"><span>Wer hat gekündigt?</span><select name="partei">${Object.entries(K_PARTEIEN).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label></div>
        <label class="feld"><span>Dokumentierter Grund (so wie mitgeteilt)</span><textarea name="grund" rows="3"></textarea></label>
        <button class="btn block" type="submit" id="kd-anlegen">Kündigungsakte anlegen</button>
        <p class="mute klein">Der Auftrag selbst, Rechnungen und Abschläge bleiben unverändert. Jede spätere Änderung an der Akte wird mit Datum und Person protokolliert.</p>
      </form>`;
    view.querySelector('#kd-neu').addEventListener('submit', async (e) => {
      e.preventDefault();
      const frisch = await ladeProjekt(p.id);
      try {
        const neu = kuendigungAnlegen(frisch, { ...formularDaten(e.target), material: materialAusProjekt(frisch, bestellungen) }, { von: meinName(), betrieb });
        await speichereProjekt({ ...frisch, kuendigung: neu });
        toast('Kündigungsakte angelegt', 'ok'); route();
      } catch (err) { toast(err.message); }
    });
    return;
  }
  const stand = kuendigungsStand(p, { betrieb, teamZeiten: zeiten });
  const v = abrechnungsVorschlag(p, stand, { betrieb });
  const chronik = chronologie(p, { teamZeiten: zeiten, bestellungen });
  const fehlt = fehlendeAngaben(k, stand);
  const zu = k.status === 'abgeschlossen';
  const dis = zu ? 'disabled' : '';
  const feld = (name, label, typ = 'text', extra = '') => `<label class="feld"><span>${esc(label)}</span>${typ === 'textarea' ? `<textarea name="${name}" rows="2" ${dis}>${esc(k[name] || '')}</textarea>` : `<input type="${typ}" name="${name}" value="${esc(k[name] ?? '')}" ${typ === 'number' ? 'step="any" min="0"' : ''} ${dis} ${extra}>`}</label>`;
  const wahl = (name, label, opt) => `<label class="feld"><span>${esc(label)}</span><select name="${name}" ${dis}>${Object.entries(opt).map(([o, t]) => `<option value="${o}" ${o === k[name] ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const euro = (n) => esc(formatEuro(n));
  const block = (id, t, zeilen, summe, klasse = '') => `<div class="karte kd-block ${klasse}" id="${id}" style="padding:12px 14px"><h3 style="margin:0 0 6px">${esc(t)}</h3>
    <table class="ba-tabelle">${zeilen.map((x) => `<tr><td>${esc(x.titel)}<br><small class="mute">${esc(x.formel)}</small>${x.hinweis ? `<br><small>${esc(x.hinweis)}</small>` : ''}</td><td style="text-align:right;white-space:nowrap">${euro(x.betrag)}</td></tr>`).join('')}
    <tr><td><b>Summe</b></td><td style="text-align:right"><b>${euro(summe)}</b></td></tr></table></div>`;
  view.innerHTML = `${kopf({ zurueck: `#/p/${p.id}` })}
    <h1 class="h1">⚖ Kündigungsakte</h1>
    <p class="mute">${esc(titel)}${kunde ? ` · ${esc(kundenName(kunde))}` : ''} · ${esc(K_STATUS[k.status])}</p>
    <p class="hinweis-band">${esc(K_HINWEIS)}</p>
    ${fehlt.length ? `<p class="hinweis-band" id="kd-fehlt">Noch nicht erfasst: ${esc(fehlt.join(', '))}</p>` : ''}
    <div class="chips-wrap" style="margin:10px 0">
      <button type="button" class="chip" id="kd-pdf">📄 Akte als PDF</button>
      <button type="button" class="chip" id="kd-export">⬇ Export mit Prüfsumme (JSON)</button>
      <button type="button" class="chip" id="kd-ls">📊 Leistungsstand pflegen</button>
      ${zu ? '<button type="button" class="chip" id="kd-oeffnen">Akte wieder öffnen</button>' : '<button type="button" class="chip" id="kd-abschliessen">✓ Akte abschließen</button>'}
    </div>
    <h2 class="h2">Vertrag und Kündigung</h2>
    <form id="kd-form" class="karte stack" style="padding:14px">
      <div class="reihe">${wahl('grundlage', 'Vertragsgrundlage', K_GRUNDLAGEN)}${feld('vertragsdokument', 'Vertragsdokument (z. B. Angebot AN-…, AGB)')}</div>
      <div class="reihe">${feld('auftragsdatum', 'Auftragsdatum', 'date')}${feld('auftragswert', 'Ursprünglicher Auftragswert (netto, €)', 'number')}</div>
      <div class="reihe">${feld('kuendigungsdatum', 'Kündigungsdatum', 'date')}${feld('zugangAm', 'Zugang der Kündigung', 'date')}</div>
      <div class="reihe">${wahl('zugangArt', 'Zugang per', K_ZUGANG)}${wahl('partei', 'Kündigende Partei', K_PARTEIEN)}</div>
      ${feld('grund', 'Dokumentierter Kündigungsgrund', 'textarea')}${feld('grundBeleg', 'Beleg zum Grund (z. B. Schreiben vom …)')}
      <div class="reihe">${feld('planungStunden', 'Planungsstunden', 'number')}${feld('planungText', 'Planungsleistungen')}</div>
      <h3>Übergabe</h3>
      ${feld('baustellenzustand', 'Baustellenzustand', 'textarea')}
      <div class="reihe">${feld('aufmassAm', 'Aufmaß am', 'date')}${feld('aufmassTeilnehmer', 'Teilnehmer')}</div>
      <label class="check"><input type="checkbox" name="aufmassGemeinsam" ${k.aufmassGemeinsam ? 'checked' : ''} ${dis}> Aufmaß gemeinsam mit dem Auftraggeber</label>
      <div class="reihe">${feld('schluesselAm', 'Schlüsselübergabe am', 'date')}${feld('schluesselAn', 'an')}</div>
      ${feld('schluesselText', 'Welche Schlüssel')}
      <div class="reihe">${feld('unterlagenAm', 'Unterlagen herausgegeben am', 'date')}${feld('unterlagenText', 'Welche Unterlagen')}</div>
      <label class="feld"><span>Notiz</span><textarea name="notiz" rows="2">${esc(k.notiz || '')}</textarea></label>
      <button class="btn block" type="submit" id="kd-speichern">Speichern</button>
    </form>
    <h2 class="h2">Leistungsstand</h2>
    <div class="karte" style="padding:12px 14px" id="kd-stand">
      <p><b>${esc(formatMenge(stand.leistungsstand))} %</b> erbracht = ${euro(stand.erbracht)} von ${euro(stand.auftragswert)} netto${stand.gepflegt ? '' : ' <span class="marke gelb">Leistungsstand noch nicht gepflegt</span>'}</p>
      <p class="klein">Arbeitsstunden: ${esc(formatMenge(stand.stunden))} · Planung: ${esc(formatMenge(stand.planungStunden))} Std. · Fotos: ${stand.fotos} · Schreiben: ${stand.schreiben} · Dokumente: ${stand.dokumente}</p>
      <details><summary>Ausgeführt (${stand.ausgefuehrt.length}) / nicht ausgeführt (${stand.offen.length})</summary>
        <table class="ba-tabelle"><tr><th>Position</th><th>erbracht</th><th>Wert</th></tr>${stand.ausgefuehrt.map((x) => `<tr><td>${esc(x.bezeichnung)}</td><td>${x.prozent} %</td><td>${euro(x.wert)}</td></tr>`).join('')}</table>
        <table class="ba-tabelle" style="margin-top:6px"><tr><th>Nicht ausgeführt</th><th>offen</th><th>Wert</th></tr>${stand.offen.map((x) => `<tr><td>${esc(x.bezeichnung)}</td><td>${x.prozent} %</td><td>${euro(x.wert)}</td></tr>`).join('')}</table>
      </details>
      <p class="klein">Nachträge freigegeben: ${stand.nachtraegeFrei.map((n) => `${esc(n.nummer)} (${euro(n.wert)}${n.online ? ', online' : ''})`).join(', ') || '–'} · offen: ${stand.nachtraegeOffen.map((n) => `${esc(n.nummer)} (${euro(n.wert)})`).join(', ') || '–'}</p>
      <p class="klein">Abschläge: ${stand.abschlaege.map((a) => `${esc(a.nummer)} ${euro(a.netto)}${a.bezahlt ? ' bezahlt' : ''}`).join(', ') || '–'}</p>
    </div>
    <h2 class="h2">Material</h2>
    <div class="karte" style="padding:12px 14px" id="kd-material">
      <table class="ba-tabelle"><tr><th>Material</th><th>Menge</th><th>EK</th><th>Status</th><th>rückgabefähig</th><th>Gebühr</th></tr>
      ${(k.material || []).map((m, i) => `<tr data-m="${i}"><td>${esc(m.bezeichnung)}<br><small class="mute">${esc(m.quelle)}</small></td><td>${esc(formatMenge(m.menge))} ${esc(m.einheit)}</td><td>${euro(m.ek)}</td>
        <td><select data-m-status="${i}" ${dis}>${Object.entries(MAT_STATUS).map(([o, t]) => `<option value="${o}" ${o === m.status ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></td>
        <td><input type="checkbox" data-m-rueck="${i}" ${m.rueckgabefaehig ? 'checked' : ''} ${dis}></td><td><input type="number" step="any" min="0" style="width:80px" data-m-geb="${i}" value="${esc(m.ruecknahmegebuehr || '')}" ${dis}></td></tr>`).join('')}</table>
      ${zu ? '' : '<div class="chips-wrap" style="margin-top:8px"><button type="button" class="chip" id="kd-m-speichern">Material speichern</button><button type="button" class="chip" id="kd-m-holen">Aus Bestellungen ergänzen</button><button type="button" class="chip" id="kd-m-neu">＋ Zeile</button></div>'}
    </div>
    <h2 class="h2">Kosten und Abrechnungsvorschlag</h2>
    ${block('kd-kosten', '1. Dokumentierte Kosten (eigene Kosten, belegt/erfasst)', v.kosten, v.kostenSumme)}
    ${block('kd-verguetung', '2. Vergütung für erbrachte Leistungen (vereinbarte Preise × Leistungsstand)', v.verguetung, v.verguetungSumme)}
    ${v.nachtraegeFreiInfo ? `<p class="mute klein">${esc(v.nachtraegeFreiInfo)}</p>` : ''}
    ${block('kd-pruefen', '3. Rechtlich zu prüfen – keine Forderung ohne Prüfung', v.pruefen, v.pruefenSumme, 'kd-warn')}
    <h2 class="h2">Chronologische Projektakte</h2>
    <div class="karte" style="padding:8px 14px" id="kd-chronik"><table class="ba-tabelle">${chronik.map((x) => `<tr><td style="white-space:nowrap">${esc(formatDatum(x.datum))}</td><td>${esc(x.text)}</td></tr>`).join('')}</table></div>
    <h2 class="h2">Übergabeprotokoll</h2>
    <div class="karte" style="padding:8px 14px" id="kd-uebergabe"><table class="ba-tabelle">${uebergabeprotokoll(k).map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table></div>
    <details class="karte" style="padding:10px 14px;margin-top:12px" id="kd-historie"><summary>Änderungshistorie (${(k.historie || []).length})</summary>
      <table class="ba-tabelle">${[...(k.historie || [])].reverse().map((h) => `<tr><td style="white-space:nowrap">${esc(new Date(h.am).toLocaleString('de-DE'))}</td><td>${esc(h.von || '–')}</td><td>${h.aktion === 'angelegt' ? 'Akte angelegt' : `${esc(K_FELDNAMEN[h.feld] || h.feld)}: ${esc(String(h.alt ?? '') || '–')} → ${esc(String(h.neu ?? '') || '–')}`}</td></tr>`).join('')}</table>
      <p class="mute klein">Die Historie wird nie gekürzt. Für die Beweissicherung zusätzlich den Export mit Prüfsumme sichern.</p></details>`;

  const aendern = async (e) => {
    const frisch = await ladeProjekt(p.id);
    await speichereProjekt({ ...frisch, kuendigung: kuendigungAendern(frisch.kuendigung, e, { von: meinName() }) });
  };
  view.querySelector('#kd-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await aendern(formularDaten(e.target)); toast('Gespeichert', 'ok'); route({ scroll: window.scrollY });
  });
  const materialAusTabelle = () => (k.material || []).map((m, i) => ({ ...m, status: view.querySelector(`[data-m-status="${i}"]`)?.value || m.status, rueckgabefaehig: !!view.querySelector(`[data-m-rueck="${i}"]`)?.checked, ruecknahmegebuehr: view.querySelector(`[data-m-geb="${i}"]`)?.value || 0 }));
  view.querySelector('#kd-m-speichern')?.addEventListener('click', async () => { await aendern({ material: materialAusTabelle() }); toast('Material gespeichert', 'ok'); route({ scroll: window.scrollY }); });
  view.querySelector('#kd-m-holen')?.addEventListener('click', async () => {
    const vorhanden = new Set((k.material || []).map((m) => m.id));
    const neu = materialAusProjekt(p, bestellungen).filter((m) => !vorhanden.has(m.id));
    if (!neu.length) { toast('Keine neuen Positionen aus Bestellungen oder Einkäufen.'); return; }
    await aendern({ material: [...materialAusTabelle(), ...neu] }); toast(`${neu.length} Zeile(n) ergänzt`, 'ok'); route({ scroll: window.scrollY });
  });
  view.querySelector('#kd-m-neu')?.addEventListener('click', () => {
    const s = sheet(`<h3>Materialzeile</h3><form id="f" class="stack">
      <label class="feld"><span>Bezeichnung</span><input name="bezeichnung" required></label>
      <div class="reihe"><label class="feld"><span>Menge</span><input type="number" step="any" min="0" name="menge" value="1"></label><label class="feld"><span>Einheit</span><input name="einheit" value="Stk."></label></div>
      <div class="reihe"><label class="feld"><span>EK je Einheit (€)</span><input type="number" step="any" min="0" name="ek"></label><label class="feld"><span>Status</span><select name="status">${Object.entries(MAT_STATUS).map(([o, t]) => `<option value="${o}">${esc(t)}</option>`).join('')}</select></label></div>
      <label class="check"><input type="checkbox" name="rueckgabefaehig"> rückgabefähig</label>
      <label class="feld"><span>Rücknahmegebühr (€)</span><input type="number" step="any" min="0" name="ruecknahmegebuehr"></label>
      <button class="btn block" type="submit">Hinzufügen</button></form>`);
    s.querySelector('#f').addEventListener('submit', async (e) => {
      e.preventDefault();
      await aendern({ material: [...materialAusTabelle(), materialZeile({ ...formularDaten(e.target), id: uid(), quelle: 'von Hand' })] });
      schliesseSheet(); route({ scroll: window.scrollY });
    });
  });
  view.querySelector('#kd-ls').addEventListener('click', () => leistungsstandSheet(p));
  view.querySelector('#kd-abschliessen')?.addEventListener('click', async () => {
    if (!(await bestaetigen('Akte abschließen? Danach sind nur noch Notizen möglich; alles bleibt in der Historie.', { ja: 'Abschließen', gefahr: false }))) return;
    await aendern({ status: 'abgeschlossen' }); route();
  });
  view.querySelector('#kd-oeffnen')?.addEventListener('click', async () => { await aendern({ status: 'offen' }); route(); });
  view.querySelector('#kd-export').addEventListener('click', async () => {
    const paket = exportPaket(p, { betrieb, teamZeiten: zeiten, bestellungen });
    paket.erstelltVon = meinName();
    const { sha256, kanonisch } = await import('../festschreibung.js');
    const pruefsumme = await sha256(kanonisch(paket));
    const blob = new Blob([JSON.stringify({ ...paket, pruefsumme: { verfahren: 'SHA-256 über den kanonischen Inhalt ohne dieses Feld', wert: pruefsumme } }, null, 2)], { type: 'application/json' });
    datei(blob, `Kuendigungsakte_${dateiName(titel)}_${heuteIso()}.json`);
    toast(`Export erstellt · SHA-256 ${pruefsumme.slice(0, 12)}…`, 'ok');
  });
  view.querySelector('#kd-pdf').addEventListener('click', () => {
    const z = (l) => l.map((x) => [x.titel + (x.hinweis ? `\n${x.hinweis}` : ''), x.formel, formatEuro(x.betrag)]);
    const ms = materialSummen(k.material || []);
    pdfSheet({
      titel: 'Kündigungsakte', untertitel: 'Dokumentation – keine Rechtsberatung', kunde,
      erzeuge: async () => (await import('../pdf.js')).berichtPdf({
        betrieb, titel: `Kündigungsakte: ${titel}`, untertitel: `${kunde ? `${kundenName(kunde)} · ` : ''}Stand ${formatDatum(heuteIso())}`,
        abschnitte: [
          { titel: 'Vertrag und Kündigung', kopf: ['Angabe', 'Inhalt'], zeilen: [['Vertragsgrundlage', K_GRUNDLAGEN[k.grundlage]], ['Vertragsdokument', k.vertragsdokument || '–'], ['Auftragsdatum', k.auftragsdatum ? formatDatum(k.auftragsdatum) : '–'], ['Auftragswert netto', formatEuro(stand.auftragswert)], ['Kündigungsdatum', k.kuendigungsdatum ? formatDatum(k.kuendigungsdatum) : '–'], ['Zugang', `${k.zugangAm ? formatDatum(k.zugangAm) : '–'} (${K_ZUGANG[k.zugangArt]})`], ['Kündigende Partei', K_PARTEIEN[k.partei]], ['Dokumentierter Grund', k.grund || '–']] },
          { titel: 'Leistungsstand', kopf: ['Position', 'erbracht', 'Wert'], zeilen: [...stand.ausgefuehrt.map((x) => [x.bezeichnung, `${x.prozent} %`, formatEuro(x.wert)]), ['Summe erbracht', `${formatMenge(stand.leistungsstand)} %`, formatEuro(stand.erbracht)]] },
          { titel: 'Nicht ausgeführte Leistungen', kopf: ['Position', 'offen', 'Wert'], zeilen: stand.offen.map((x) => [x.bezeichnung, `${x.prozent} %`, formatEuro(x.wert)]) },
          { titel: 'Materialübersicht', kopf: ['Material', 'Menge', 'EK', 'Status'], zeilen: [...(k.material || []).map((m) => [m.bezeichnung, `${formatMenge(m.menge)} ${m.einheit}`, formatEuro(m.ek), `${MAT_STATUS[m.status]}${m.rueckgabefaehig ? ', rückgabefähig' : ''}${m.ruecknahmegebuehr ? `, Gebühr ${formatEuro(m.ruecknahmegebuehr)}` : ''}`]), ['Summe EK', '', formatEuro(ms.gesamtEk), '']] },
          { titel: '1. Dokumentierte Kosten', kopf: ['Posten', 'Rechenweg', 'Betrag'], zeilen: [...z(v.kosten), ['Summe', '', formatEuro(v.kostenSumme)]] },
          { titel: '2. Vergütung für erbrachte Leistungen', kopf: ['Posten', 'Rechenweg', 'Betrag'], zeilen: [...z(v.verguetung), ['Summe', '', formatEuro(v.verguetungSumme)]] },
          { titel: '3. Rechtlich zu prüfen', kopf: ['Posten', 'Rechenweg', 'Betrag'], zeilen: z(v.pruefen) },
          { titel: 'Chronologische Projektakte', kopf: ['Datum', 'Ereignis'], zeilen: chronik.map((x) => [formatDatum(x.datum), x.text]) },
          { titel: 'Fotodokumentation', kopf: ['Nr.', 'Foto'], zeilen: [...(p.bilder || []), ...(p.fotos || [])].map((f, i) => [String(i + 1), f?.name || f?.titel || `Foto ${i + 1}`]) },
          { titel: 'Übergabeprotokoll', kopf: ['Punkt', 'Angabe'], zeilen: uebergabeprotokoll(k) },
          { titel: 'Änderungshistorie', kopf: ['Zeitpunkt', 'Person', 'Änderung'], zeilen: (k.historie || []).map((h) => [new Date(h.am).toLocaleString('de-DE'), h.von || '–', h.aktion === 'angelegt' ? 'Akte angelegt' : `${K_FELDNAMEN[h.feld] || h.feld}: ${h.alt || '–'} → ${h.neu || '–'}`]) },
        ],
        hinweis: K_HINWEIS, dateiname: `Kuendigungsakte_${dateiName(titel)}.pdf`,
      }),
    });
  });
}

export async function renderBausteinpreise() {
  const [liste, ctx, kat] = await Promise.all([ladeBausteine(), bausteinKontext(), katalogDaten().catch(() => ({ index: [] }))]);
  const kalkuliert = liste.filter((b) => b.kalkulation);
  const { v: vorgabe } = brVorgaben();
  const { v: ausRechner, rechner } = brAusStundensatzRechner();
  const zt = (n) => (n === '' || n == null ? '' : String(n).replace('.', ','));
  const EINHEIT = { kostensatz: '€/Std.', kmSatz: '€/km', mgk: '%', wagnis: '%', gewinn: '%' };
  const st = { auswahl: null, ergebnis: [] };
  view.innerHTML = `${kopf({ zurueck: '#/bausteine' })}
    <h1 class="h1">Bausteine neu berechnen</h1>
    <p class="mute" style="margin-top:-12px">Alle ${kalkuliert.length} mit dem Bausteinrechner erstellten Bausteine mit diesen Zuschlägen und – wo eine Artikelnummer hinterlegt ist – den aktuellen Einkaufspreisen aus deinen Preislisten. Zeiten und Mengen bleiben, wie sie sind. Erst die Vorschau prüfen, dann übernehmen.</p>
    ${kalkuliert.length ? `<form id="bpf">
      <div class="karte vs-gruppe">
        ${Object.entries(BR_ZUSCHLAEGE).map(([k, name]) => `<label class="feld vs-feld"><span>${esc(name)}</span><span class="vs-eingabe"><input name="${k}" inputmode="decimal" value="${esc(zt(vorgabe[k]))}"><small>${EINHEIT[k]}</small></span></label>`).join('')}
        ${rechner ? `<button type="button" class="mappe-link" id="bp-rechner" style="margin:4px 0 8px">Werte aus dem Stundensatz-Rechner einsetzen (Kostensatz ${esc(formatEuro(ausRechner.kostensatz))}/Std.)</button>` : '<p class="mute klein">Tipp: Im <a href="#/stundensatz">Stundensatz-Rechner</a> ermittelst du den Kostensatz je Lohnstunde.</p>'}
        ${kalkuliert.some((b) => b.kalkulation.lohngruppe) ? `<p class="mute klein">Bausteine mit Lohngruppe rechnen mit dem Kostensatz ihrer Gruppe aus dem Stundensatz-Rechner${(rechner?.lohngruppen || []).length ? ` (${esc(rechner.lohngruppen.map((g) => `${g.name} ${formatEuro(g.kostensatz)}`).join(', '))})` : ''}, nicht mit dem Kostensatz oben.</p>` : ''}
        <label class="check"><input type="checkbox" name="ek" checked> <span>Einkaufspreise aus den Preislisten aktualisieren (Material mit Artikelnummer)</span></label>
      </div>
      <div id="bp-vorschau" style="margin-top:14px"></div>
    </form>` : '<div class="leer"><p>Noch keine Bausteine aus dem Bausteinrechner. Nur diese lassen sich neu berechnen, weil nur bei ihnen Zeiten, Material-EK und Zuschläge gespeichert sind.</p><a class="btn sekundaer" href="#/bausteinrechner">Zum Bausteinrechner</a></div>'}`;
  const form = view.querySelector('#bpf');
  if (!form) return;
  const box = view.querySelector('#bp-vorschau');
  const artikel = (m) => artikelFuerMaterial(kat.index, m);
  const preisVon = (b) => bausteinPreis(b, ctx).gesamt;
  const lgs = rechner?.lohngruppen || [];
  const kostensatzFuer = (id) => lgs.find((g) => g.id === id) || null;
  const pm = (x) => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${formatEuro(Math.abs(x))}`;
  const zeichne = () => {
    const d = formularDaten(form);
    const vorgaben = Object.fromEntries(Object.keys(BR_ZUSCHLAEGE).map((k) => [k, d[k]]));
    st.ergebnis = bausteineNeuKalkulieren(kalkuliert, { vorgaben, artikel, ekAktualisieren: !!d.ek, preisVon, steuersatz: Number(betrieb.steuersatz) || 19, kostensatzFuer });
    if (!st.auswahl) st.auswahl = new Set(st.ergebnis.filter((x) => !x.fehler && x.geaendert).map((x) => x.id));
    const geaendert = st.ergebnis.filter((x) => !x.fehler && Math.abs(x.diff || 0) >= 0.005);
    const fehler = st.ergebnis.filter((x) => x.fehler);
    box.innerHTML = `<div class="label"><span>Vorschau</span><span>${geaendert.length} von ${st.ergebnis.length} mit neuem Preis</span></div>
      <div class="karte">${st.ergebnis.map((x) => x.fehler
        ? `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(x.titel)}</span><span class="zeile-sub warn-text">⚠ ${esc(x.fehler)}</span></span></div>`
        : `<label class="zeile"><input type="checkbox" data-bp="${esc(x.id)}" ${st.auswahl.has(x.id) ? 'checked' : ''} ${x.geaendert ? '' : 'disabled'}>
          <span class="zeile-main"><span class="zeile-titel">${esc(x.titel)}</span><span class="zeile-sub">${esc(formatEuro(x.alt))} → <b>${esc(formatEuro(x.neu))}</b> je ${esc(x.einheit)}${x.ekAenderungen.length ? ` · 🏬 ${x.ekAenderungen.length} EK neu` : ''}${x.zuschlagAenderungen.length ? ` · ${esc(x.zuschlagAenderungen.map((z) => z.name).join(', '))}` : ''}${x.lohngruppe && !x.zuschlagAenderungen.some((z) => z.feld === 'kostensatz') ? ` · ${esc(x.lohngruppe)}` : ''}${x.hinweis ? ` · ⚠ ${esc(x.hinweis)}` : ''}${x.geaendert ? '' : ' · unverändert'}</span></span>
          <b class="betrag ${x.diff > 0 ? '' : x.diff < 0 ? 'ok-text' : 'mute'}">${Math.abs(x.diff || 0) >= 0.005 ? `${esc(pm(x.diff))}${x.prozent != null ? `<small class="mute"> ${x.prozent > 0 ? '+' : ''}${esc(formatMenge(x.prozent))} %</small>` : ''}` : '–'}</b></label>`).join('')}</div>
      ${fehler.length ? `<p class="mute klein">${fehler.length} Baustein${fehler.length === 1 ? '' : 'e'} ließ${fehler.length === 1 ? '' : 'en'} sich nicht berechnen – im Bausteinrechner öffnen und prüfen.</p>` : ''}
      <button type="button" class="btn block" id="bp-uebernehmen" style="margin-top:12px" ${st.auswahl.size ? '' : 'disabled'}>${st.auswahl.size} Baustein${st.auswahl.size === 1 ? '' : 'e'} übernehmen</button>
      <p class="mute klein">Angebote, in denen ein Baustein schon steht, ändern sich nicht. Die Zuschläge werden für den Bausteinrechner gemerkt.</p>`;
    box.querySelectorAll('[data-bp]').forEach((c) => c.addEventListener('change', () => { if (c.checked) st.auswahl.add(c.dataset.bp); else st.auswahl.delete(c.dataset.bp); zeichne(); }));
    box.querySelector('#bp-uebernehmen').addEventListener('click', uebernehmen);
  };
  const uebernehmen = async () => {
    const wahl = st.ergebnis.filter((x) => !x.fehler && st.auswahl.has(x.id));
    if (!wahl.length) return;
    const btn = box.querySelector('#bp-uebernehmen');
    btn.disabled = true;
    try {
      const jetzt = new Date().toISOString();
      for (const x of wahl) {
        const alt = kalkuliert.find((b) => b.id === x.id);
        const b = bausteinAusEingabe({ titel: alt.titel, beschreibung: alt.beschreibung, einheit: alt.einheit, gruppe: alt.gruppe, teile: x.teile }, { alt, uidFn: uid, jetzt });
        b.kalkulation = x.eingabe;
        b.neuBerechnetAm = jetzt;
        await store.put('bausteine', b);
      }
      const d = formularDaten(form);
      const z = brEingabe(Object.fromEntries(Object.keys(BR_ZUSCHLAEGE).map((k) => [k, d[k]])));
      await speichereBetrieb({ bausteinrechner: { ...(betrieb.bausteinrechner || {}), kostensatz: z.kostensatz, kmSatz: z.kmSatz, mgk: z.mgk, wagnis: z.wagnis, gewinn: z.gewinn } }).catch(() => {});
      toast(`${wahl.length} Baustein${wahl.length === 1 ? '' : 'e'} neu berechnet`, 'ok');
      geheZu('#/bausteine');
    } catch (err) { btn.disabled = false; toast(err.message, 'fehler'); }
  };
  view.querySelector('#bp-rechner')?.addEventListener('click', () => {
    for (const k of Object.keys(BR_ZUSCHLAEGE)) if (k !== 'kmSatz') form[k].value = zt(ausRechner[k]);
    st.auswahl = null;
    zeichne();
  });
  let warte;
  form.addEventListener('input', (e) => {
    if (e.target.matches('[data-bp]')) return;
    clearTimeout(warte);
    warte = setTimeout(() => {
      try { st.auswahl = null; zeichne(); } catch (err) { box.innerHTML = `<p class="warn-text">${esc(err.message)}</p>`; }
    }, 250);
  });
  form.addEventListener('submit', (e) => e.preventDefault());
  try { zeichne(); } catch (err) { box.innerHTML = `<p class="warn-text">${esc(err.message)}</p>`; }
}

export async function renderFestschreibung() {
  view.innerHTML = `${kopf({ zurueck: '#/gobd' })}<h1 class="h1">Festschreibung prüfen</h1><p class="mute">Prüfe alle Rechnungsbelege …</p>`;
  let projekte; let journal;
  try { [projekte, journal] = await Promise.all([store.list('projekte'), store.list(FEST_SAMMLUNG)]); } catch (err) { view.querySelector('.mute').textContent = err.message || String(err); return; }
  const pr = await journalPruefen(projekte, journal);
  const zeile = (x, marke) => `<a class="zeile" href="#/p/${esc(x.projekt.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(FEST_ART[x.art] || x.art)} ${esc(x.beleg.nummer)}</span><span class="zeile-sub">${esc(formatDatum(x.beleg.datum))} · ${esc(anzeigeTitel(x.projekt))}${x.felder?.length ? ` · geändert: ${esc(x.felder.join(', '))}` : ''}</span></span>${marke}</a>`;
  const neueste = [...journal].sort((a, b) => String(b.am || '').localeCompare(String(a.am || ''))).slice(0, 30);
  view.innerHTML = `${kopf({ zurueck: '#/gobd' })}
    <h1 class="h1">Festschreibung prüfen</h1>
    <p class="mute">Jeder Rechnungsbeleg bekommt beim Erstellen einen Eintrag im Festschreibungs-Journal: Inhalt und SHA-256-Prüfsumme. Die Datenbank lässt diese Einträge nur anlegen – nicht ändern, nicht löschen. Hier siehst du, ob jeder Beleg noch seinem Eintrag entspricht.</p>
    <div class="kennzahlen" style="margin-bottom:12px"><div class="kennzahl ok"><span>Unverändert</span><b>${pr.ok}</b></div><div class="kennzahl"><span>Ohne Eintrag</span><b>${pr.fehlt.length}</b></div><div class="kennzahl ${pr.abweichung.length ? 'warn' : ''}"><span>Abweichung</span><b>${pr.abweichung.length}</b></div></div>
    ${pr.abweichung.length ? `<h2 class="h2">⚠️ Abweichungen</h2><p class="mute klein">Der Beleg im Projekt unterscheidet sich vom festgeschriebenen Stand. Maßgeblich ist der Eintrag im Journal; eine Korrektur geht nur per Storno oder Gutschrift.</p><div class="karte">${pr.abweichung.map((x) => zeile(x, '<span class="marke rot">Abweichung</span>')).join('')}</div>` : ''}
    ${pr.fehlt.length ? `<h2 class="h2">Ohne Eintrag (${pr.fehlt.length})</h2><p class="mute klein">Belege von vor der Festschreibung (oder aus einem Import). Nachträglich festschreiben legt den Eintrag mit dem heutigen Stand an und vermerkt ihn als „nachgetragen“ – der Beleg selbst bleibt unverändert.</p>
      <div class="karte">${pr.fehlt.slice(0, 50).map((x) => zeile(x, '<span class="marke grau">fehlt</span>')).join('')}</div>${pr.fehlt.length > 50 ? `<p class="mute klein">… und ${pr.fehlt.length - 50} weitere</p>` : ''}
      <button type="button" class="btn block" id="fs-nach" style="margin-top:10px">${pr.fehlt.length} Belege nachträglich festschreiben</button>` : ''}
    ${!pr.abweichung.length && !pr.fehlt.length ? '<p class="hinweis-band ok">✓ Alle Rechnungsbelege entsprechen ihrem festgeschriebenen Stand.</p>' : ''}
    <h2 class="h2">Zuletzt festgeschrieben</h2>
    <div class="karte">${neueste.map((e) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(FEST_ART[e.art] || e.art)} ${esc(e.nummer)}</span><span class="zeile-sub">${esc(formatDatum(e.datum))}${e.nachgetragen ? ' · nachgetragen' : ''} · Prüfsumme ${esc(String(e.pruefsumme || '').slice(0, 16))}…</span></span></div>`).join('') || '<p class="mute" style="padding:12px">Noch keine Einträge.</p>'}</div>
    <p class="mute klein" style="margin-top:12px">Technischer Nachweis, keine Zertifizierung: Ob das Verfahren insgesamt den GoBD genügt, bestätigt nur eine unabhängige Prüfung (keine Steuerberatung).</p>`;
  view.querySelector('#fs-nach')?.addEventListener('click', async (e) => {
    if (!(await bestaetigen(`${pr.fehlt.length} Belege jetzt festschreiben? Die Einträge lassen sich danach nicht mehr ändern oder löschen.`, { ja: 'Festschreiben' }))) return;
    e.target.disabled = true;
    try {
      const eintraege = [];
      for (const x of pr.fehlt) eintraege.push(await festEintrag({ beleg: x.beleg, art: x.art }, x.projekt, { nachgetragen: true }));
      const n = await store.festschreibenNach(eintraege);
      toast(`${n} Belege festgeschrieben`, 'ok');
    } catch (err) { toast(err.message || String(err), 'fehler'); }
    route();
  });
}

export async function renderBelegjournal() {
  view.innerHTML = `${kopf({ zurueck: '#/gobd' })}<h1 class="h1">Belegjournal</h1><p class="mute">Lade …</p>`;
  let liste;
  try { liste = await store.list(JOURNAL_SAMMLUNG); } catch (err) { view.querySelector('.mute').textContent = err.message || String(err); return; }
  const zeit = (am) => (am && typeof am.toDate === 'function' ? am.toDate().toISOString() : String(am || ''));
  liste = [...liste].sort((a, b) => zeit(b.am).localeCompare(zeit(a.am)));
  const zeichne = () => {
    const q = String(view.querySelector('#bj-suche')?.value || '').trim().toLowerCase();
    const art = view.querySelector('#bj-art')?.value || '';
    const treffer = liste.filter((e) => (!art || e.ereignis === art) && (!q || `${e.nummer} ${e.text} ${e.name}`.toLowerCase().includes(q)));
    view.querySelector('#bj-liste').innerHTML = treffer.slice(0, 300).map((e) => `<a class="zeile" href="#/p/${esc(e.projektId)}"><span class="zeile-main"><span class="zeile-titel">${esc(journalZeile(e))}</span><span class="zeile-sub">${esc(formatDatum(zeit(e.am).slice(0, 10)))} ${esc(zeit(e.am).slice(11, 16))}${e.betrag != null ? ` · ${esc(formatEuro(e.betrag))}` : ''}${e.text ? ` · ${esc(e.text)}` : ''}${e.name ? ` · ${esc(e.name)}` : ''}</span></span></a>`).join('') || '<p class="mute" style="padding:12px">Keine Einträge.</p>';
    view.querySelector('#bj-zahl').textContent = `${treffer.length} von ${liste.length} Einträgen${treffer.length > 300 ? ' (die neuesten 300 angezeigt)' : ''}`;
  };
  view.innerHTML = `${kopf({ zurueck: '#/gobd' })}
    <h1 class="h1">Belegjournal</h1>
    <p class="mute">Jedes Ereignis an einem Beleg – erstellt, angenommen, versendet, Teilzahlung, bezahlt, gemahnt, an die Buchhaltung übergeben – steht hier mit Zeit (Server) und Konto. Einträge lassen sich nur anlegen, nicht ändern oder löschen; erst nach Ablauf der Aufbewahrungsfrist (11 Jahre) darf ein Admin sie entfernen.</p>
    <div class="stack" style="margin-bottom:10px"><input id="bj-suche" type="search" placeholder="Nummer, Text oder Name suchen"><select id="bj-art"><option value="">Alle Ereignisse</option>${Object.entries(JOURNAL_EREIGNISSE).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></div>
    <p class="mute klein" id="bj-zahl"></p>
    <div class="karte" id="bj-liste"></div>
    <button type="button" class="btn sekundaer block" id="bj-csv" style="margin-top:12px">Belegjournal als CSV</button>
    <p class="mute klein" style="margin-top:12px">Ereignisse vor Runde 26b sind nicht enthalten. Keine Steuerberatung.</p>`;
  view.querySelector('#bj-suche').addEventListener('input', zeichne);
  view.querySelector('#bj-art').addEventListener('change', zeichne);
  view.querySelector('#bj-csv').addEventListener('click', () => plattform.speichere(new Blob([`\ufeff${journalCsv(liste)}`], { type: 'text/csv;charset=utf-8' }), `Belegjournal_${heuteIso()}.csv`));
  zeichne();
}

export async function renderIdsRueckweg() {
  const [, sitzung = '', daten = ''] = plattform.pfad().replace(/^#\/?/, '').split('/');
  const info = idsSitzungen()[sitzung] || null;
  let xml = '';
  try { xml = textAusBase64url(daten); } catch { /* kaputt */ }
  idsSitzungErledigt(sitzung);
  plattform.ersetze(info?.projektId ? `#/p/${encodeURIComponent(info.projektId)}` : '#/grosshandel', { ohneRoute: true });
  route();
  if (!xml) { toast('Der Warenkorb ist unterwegs verloren gegangen – bitte erneut holen.', 'fehler'); return; }
  setTimeout(() => warenkorbEmpfangen(xml, info || {}), 400);
}

let protokollWahl = { art: '', uid: '' };

export async function renderZugriffsprotokoll() {
  view.innerHTML = `${kopf({ zurueck: '#/sicherheit' })}<h1 class="h1">Zugriffsprotokoll</h1><p class="mute">Lade …</p>`;
  if (!eigeneKonten() || !istAdmin()) { view.querySelector('.mute').textContent = 'Das Zugriffsprotokoll sehen nur Admins (mit eigenen Konten).'; return; }
  let liste;
  try { liste = await protokoll.liste({ max: 500 }); } catch (err) { view.querySelector('.mute').textContent = err.message || String(err); return; }
  const konten = [...new Map(liste.map((e) => [e.uid, e.name || e.uid])).entries()];
  const sichtbar = protokollFilter(liste, protokollWahl);
  const zeit = (iso) => (iso ? new Date(iso).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '–');
  view.innerHTML = `${kopf({ zurueck: '#/sicherheit' })}
    <h1 class="h1">Zugriffsprotokoll</h1>
    <p class="mute" style="margin-top:-12px">Anmeldungen, Abmeldungen, Exporte, geöffnete Personalakten sowie Änderungen an Rollen und Zwei-Faktor-Anmeldung. Die Zeit setzt der Server, Einträge lassen sich nicht ändern und frühestens nach 400 Tagen löschen. Gerät ohne Versionsnummer, keine IP-Adresse.</p>
    <h2 class="h2">Letzte Anmeldungen je Gerät</h2>
    <div class="liste">${letzteSitzungen(liste).slice(0, 30).map((x) => `<div class="zeile"><strong>${esc(x.name || x.uid)}</strong> <span class="mute">${esc(x.geraet)}</span><span class="rechts">${esc(zeit(x.am))}</span></div>`).join('') || '<p class="mute">Noch keine Anmeldung protokolliert.</p>'}</div>
    <h2 class="h2">Alle Einträge</h2>
    <div class="reihe">
      <label class="feld"><span>Art</span><select id="zp-art"><option value="">alle</option>${Object.entries(PROTOKOLL_ARTEN).map(([k, t]) => `<option value="${k}" ${protokollWahl.art === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <label class="feld"><span>Konto</span><select id="zp-uid"><option value="">alle</option>${konten.map(([u, n]) => `<option value="${esc(u)}" ${protokollWahl.uid === u ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    </div>
    <table class="tabelle" id="zp-tabelle"><thead><tr><th>Zeit</th><th>Konto</th><th>Was</th><th>Detail</th><th>Gerät</th></tr></thead>
      <tbody>${sichtbar.map((e) => `<tr><td>${esc(zeit(e.am))}</td><td>${esc(e.name || e.uid)}</td><td>${esc(PROTOKOLL_ARTEN[e.art] || e.art)}</td><td>${esc(e.ziel || '')}</td><td>${esc(e.geraet || '')}</td></tr>`).join('') || '<tr><td colspan="5" class="mute">Keine Einträge.</td></tr>'}</tbody></table>
    <p class="mute klein">${sichtbar.length} von ${liste.length} geladenen Einträgen (höchstens 500, neueste zuerst).</p>`;
  view.querySelector('#zp-art').addEventListener('change', (e) => { protokollWahl = { ...protokollWahl, art: e.target.value }; renderZugriffsprotokoll(); });
  view.querySelector('#zp-uid').addEventListener('change', (e) => { protokollWahl = { ...protokollWahl, uid: e.target.value }; renderZugriffsprotokoll(); });
}
