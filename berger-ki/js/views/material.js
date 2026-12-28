// Seiten des Bereichs „material“ – aus app.js ausgelagert (Runde 36), wird beim ersten Aufruf nachgeladen.
import { ARTIKEL_ARTEN, PLANER_PREISE, artVonArtikel, artikelAusKatalog, artikelDatensatz, artikelFilter, marge as artikelMarge, planerPreise, warengruppen } from '../artikel.js';
import { BAUSTEIN_BEISPIELE, baustein as bausteinAusEingabe, bausteinPreis } from '../bausteine.js';
import { BESTELL_STATUS, bestellUebersicht, nachbestellVorschlag, neueBestellung, offeneMenge } from '../bestellungen.js';
import { BONUS_HINWEIS, bonusAnforderungText, bonusUebersicht, staffelAusEingabe } from '../bonus.js';
import { IDS_VERSIONEN, idsBereit, idsEinstellungen } from '../ids.js';
import { KAUTION_HINWEIS, LEIH_HINWEIS, alsAbgerechnet, istLeihgeraet, kautionKasse, laufendeMiete, leihOffen, leihUebersicht, leihscheinText, verleihEinstellen, verleihen, zurueckgeben } from '../leihgeraete.js';
import { MIN_ABWEICHUNG, MIN_AUFTRAEGE, bausteinLernen, bausteinMitZeiten } from '../bausteinlernen.js';
import { RETOURE_FRIST, RETOURE_GRUENDE, RETOURE_STATUS_NAME, nurRetouren, ohneRetouren, retoureAusbuchen, retoureGutschrift, retoureStatus, retourenUebersicht } from '../retouren.js';
import { RUECKGABE_PUNKTE, VM_HINWEIS, geraetErloes, mietGesperrt, mietOffenJeKunde, mietPositionen, mietRechnungPositionen, mietSperreAufheben, rueckgabeAbschliessen, rueckgabePruefung, verleihStaffel } from '../vermietung.js';
import { WK_ARTEN, reparierenOderErsetzen, werkzeugBilanz, werkzeugKostenBuchen, werkzeugKostenEintrag, werkzeugRangliste } from '../werkzeugkosten.js';
import { aendereNachtrag, anzeigeTitel, entscheideNachtrag, formatDatum, formatEuro, formatMenge, heuteIso, kundenName, neuerNachtrag, neuesProjekt } from '../logik.js';
import { aufraeumen, belegung, istReservierbar, konflikte, reservieren, reservierungAusEingabe, stornieren } from '../reservierung.js';
import { auszugBestellgruppen, auszugGuenstigster, auszugProjekte, materialAuszug } from '../materialauszug.js';
import { bestaetigen, esc, formularDaten, schliesseSheet, sheet, toast } from '../ui.js';
import { besterLieferant, bewertungCsv } from '../lieferantenbewertung.js';
import { dateien, store, uid } from '../store.js';
import { kassenBuchung } from '../kassenbuch.js';
import { katalogPakete, suche as katalogSuche, leseDateien, lieferantDatensatz, normalisiere as normalisiereSuche } from '../datanorm.js';
import { mietUebersicht } from '../mietgeraete.js';
import { packliste } from '../packliste.js';
import { plattform } from '../plattform.js';
import { plusTageIso } from '../team.js';
import { pushMelde } from '../push.js';
import { unterschreibenLassen } from '../unterschrift.js';
import { zaehlListe, zaehlen } from '../inventur.js';
import { BESTELL_MARKE, PREISLISTE_KNOPF, WOCHENTAG_KURZ, bausteinEditor, bausteinKontext, bestellungSheet, betrieb, bindePreisliste, geheZu, idsOeffnen, idsPasswort, inventarAendern, inventurListe, kasseBuchen, katalogDaten, katalogNeu, kopf, ladeBausteine, ladeLieferantenBewertung, ladeProjekt, meinName, mengeText, mietgeraeteSheet, mitarbeiterModus, nurBuero, preisalarmPruefen, prozent, retoureNeuSheet, route, speichereBetrieb, speichereInventur, speichereProjekt, spiegleAlleReservierungen, tafel, teamZugangMoeglich, trefferZeile, view, zahlText, zeitQuelle } from '../app.js';

export async function renderArtikel(reiter = '') {
  const alle = (await store.list('preise')).filter((a) => !a._geloescht);
  const st = renderArtikel.st ||= { art: '', gruppe: '', suche: '' };
  const tab = ['material', 'leistung', 'planer'].includes(reiter) ? reiter : 'alle';
  st.art = tab === 'material' || tab === 'leistung' ? tab : '';
  const gruppen = warengruppen(alle);
  const pp = planerPreise(betrieb);
  const zahl = { alle: alle.length, material: alle.filter((a) => artVonArtikel(a) === 'material').length, leistung: alle.filter((a) => artVonArtikel(a) === 'leistung').length, planer: pp.length };
  view.innerHTML = `<div class="start-kopf"><div><h1 class="h1">Material & Leistungen</h1><p class="mute start-datum">Dein Artikelstamm. Die KI und alle Planer nehmen diese Preise zuerst; im Angebot mit einem Tipp einfügen.</p></div>
    <div class="start-aktionen"><a class="btn sekundaer" href="#/grosshandel">🏬 Aus dem Großhandel</a><button type="button" class="btn sekundaer" data-neu-art="leistung">＋ Leistung</button><button type="button" class="btn" data-neu-art="material">＋ Material</button></div></div>
    <div class="reiter" role="tablist">${[['alle', 'Alle'], ['material', 'Material'], ['leistung', 'Leistungen'], ['planer', 'Aus den Planern']].map(([k, t]) => `<a role="tab" href="#/artikel${k === 'alle' ? '' : `/${k}`}" class="${k === tab ? 'aktiv' : ''}" aria-selected="${k === tab}">${t} <small>${zahl[k]}</small></a>`).join('')}</div>
    ${tab === 'planer' ? `<p class="mute klein">Preise, die du in den Stücklisten der Planer eingetragen hast. Hier änderst du sie für alle Projekte; eine 0 löscht den Preis.</p>
      <div id="pp-liste">${PLANER_PREISE.filter(([k]) => pp.some((x) => x.schluessel === k)).map(([k, name]) => `<div class="label"><span>${esc(name)}</span></div><div class="karte">${pp.filter((x) => x.schluessel === k).map((x) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(x.bezeichnung)}</span></span><input class="pp-preis" type="number" min="0" step="0.01" inputmode="decimal" value="${x.preis}" data-pp="${esc(k)}" data-bez="${esc(x.bezeichnung)}" aria-label="Preis ${esc(x.bezeichnung)}"> €</div>`).join('')}</div>`).join('') || '<p class="mute">Noch keine Preise aus Planern – sie entstehen, wenn du in einer Stückliste Preise einträgst.</p>'}</div>`
    : `<div class="artikel-filter"><label class="suche"><span aria-hidden="true">🔍</span><input id="ar-suche" type="search" placeholder="Bezeichnung, Artikelnummer, Hersteller …" value="${esc(st.suche)}" autocomplete="off" aria-label="Artikel suchen"></label>
      ${gruppen.length ? `<select id="ar-gruppe" aria-label="Warengruppe"><option value="">Alle Warengruppen</option>${gruppen.map((g) => `<option ${st.gruppe === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}<option value="-" ${st.gruppe === '-' ? 'selected' : ''}>ohne Warengruppe</option></select>` : ''}</div>
      <div id="ar-liste"></div>
      ${PREISLISTE_KNOPF}`}`;
  if (tab === 'planer') {
    view.querySelectorAll('[data-pp]').forEach((i) => i.addEventListener('change', async () => {
      const k = i.dataset.pp;
      const neu = { ...(betrieb[k] || {}) };
      const wert = Number(String(i.value).replace(',', '.')) || 0;
      if (wert > 0) neu[i.dataset.bez] = wert; else delete neu[i.dataset.bez];
      try { await speichereBetrieb({ [k]: neu }); toast('Preis gespeichert', 'ok'); } catch (err) { toast(err.message, 'fehler'); }
    }));
  } else {
    bindePreisliste(view, 'preise');
    const host = view.querySelector('#ar-liste');
    const zeichne = () => {
      const liste = artikelFilter(alle, st);
      host.innerHTML = liste.length ? `<div class="karte al-tabelle artikel-tabelle">
        <div class="al-kopf nur-breit-block"><span>Bezeichnung</span><span>Art.-Nr. / Hersteller</span><span>Warengruppe</span><span class="al-betrag">EK</span><span class="al-betrag">VK netto</span></div>
        ${liste.map((a) => `<button type="button" class="al-zeile" data-id="${esc(a.id)}">
          <span class="al-titel"><b>${artVonArtikel(a) === 'leistung' ? '🛠 ' : ''}${esc(a.bezeichnung)}</b><small>${esc([a.einheit, artVonArtikel(a) === 'leistung' && a.minuten ? `${a.minuten} Min.` : ''].filter(Boolean).join(' · '))}</small></span>
          <span class="al-kunde">${esc([a.artikelnummer, a.hersteller].filter(Boolean).join(' · ') || '–')}</span>
          <span class="al-termin">${esc(a.warengruppe || '–')}</span>
          <span class="al-betrag mute">${a.ek > 0 ? esc(formatEuro(a.ek)) : '–'}</span>
          <span class="al-betrag"><b>${esc(formatEuro(a.preis))}</b>${artikelMarge(a) !== null ? `<small>${String(artikelMarge(a)).replace('.', ',')} % Spanne</small>` : ''}</span>
        </button>`).join('')}</div>`
        : `<div class="leer"><p>${st.suche || st.gruppe ? 'Nichts gefunden.' : 'Noch keine Artikel. Lege Material oder Leistungen an, übernimm Artikel aus dem Großhandel oder lies eine Preisliste mit der KI ein.'}</p></div>`;
      host.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => artikelSheet(alle.find((x) => x.id === b.dataset.id))));
    };
    zeichne();
    const feld = view.querySelector('#ar-suche');
    feld.addEventListener('input', () => { st.suche = feld.value; zeichne(); });
    view.querySelector('#ar-gruppe')?.addEventListener('change', (e) => { st.gruppe = e.target.value; zeichne(); });
  }
  view.querySelectorAll('[data-neu-art]').forEach((b) => b.addEventListener('click', () => artikelSheet(null, b.dataset.neuArt)));
}

function artikelSheet(a, neueArt = 'material') {
  const art = a ? artVonArtikel(a) : neueArt;
  const fest = a ? a.preisFest !== false : art === 'leistung';
  const s = sheet(`<h3>${a ? 'Artikel bearbeiten' : art === 'leistung' ? 'Neue Leistung' : 'Neues Material'}</h3>
    <form id="arf" class="stack">
      <div class="segment" role="radiogroup" aria-label="Art">${ARTIKEL_ARTEN.map(([k, t]) => `<label><input type="radio" name="art" value="${k}" ${k === art ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
      <label class="feld"><span>Bezeichnung</span><input name="bezeichnung" value="${esc(a?.bezeichnung || '')}" required placeholder="${art === 'leistung' ? 'z. B. Zählerschrank setzen und anschließen' : 'z. B. NYM-J 3×1,5 mm²'}"></label>
      <label class="feld"><span>Beschreibung (Langtext im Angebot)</span><textarea name="beschreibung" rows="2">${esc(a?.beschreibung || '')}</textarea></label>
      <div class="reihe"><label class="feld"><span>Einheit</span><input name="einheit" value="${esc(a?.einheit || (art === 'leistung' ? 'Std.' : 'Stk.'))}"></label><label class="feld"><span>Warengruppe</span><input name="warengruppe" value="${esc(a?.warengruppe || '')}" placeholder="z. B. Kabel, Schalter, Verteiler"></label></div>
      <div data-nur="material" ${art === 'material' ? '' : 'hidden'}>
        <div class="reihe"><label class="feld"><span>Artikelnummer</span><input name="artikelnummer" value="${esc(a?.artikelnummer || '')}"></label><label class="feld"><span>Hersteller</span><input name="hersteller" value="${esc(a?.hersteller || '')}"></label></div>
        <label class="feld"><span>Lieferant</span><input name="lieferant" value="${esc(a?.lieferant || '')}"></label>
        <div class="reihe"><label class="feld"><span>Einkaufspreis netto (€)</span><input name="ek" type="number" step="any" min="0" inputmode="decimal" value="${esc(a?.ek || '')}"></label><label class="feld"><span>Aufschlag (%)</span><input name="aufschlag" type="number" step="any" inputmode="decimal" value="${esc(a?.aufschlag ?? '')}" placeholder="${esc(String(betrieb.materialaufschlag ?? 0))} (Firmenwert)"></label></div>
      </div>
      <div data-nur="leistung" ${art === 'leistung' ? '' : 'hidden'}>
        <div class="reihe"><label class="feld"><span>Zeit (Minuten)</span><input name="minuten" type="number" min="0" step="1" inputmode="numeric" value="${esc(a?.minuten || '')}"></label><label class="feld"><span>Stundensatz (€)</span><input name="stundensatz" type="number" step="any" min="0" inputmode="decimal" value="${esc(a?.stundensatz ?? '')}" placeholder="${esc(String(betrieb.stundensatz ?? 0))} (Firmenwert)"></label></div>
      </div>
      <label class="check"><input type="checkbox" name="preisFest" ${fest ? 'checked' : ''}> <span>Fester Verkaufspreis (sonst aus <span data-nur="material" ${art === 'material' ? '' : 'hidden'}>Einkauf + Aufschlag</span><span data-nur="leistung" ${art === 'leistung' ? '' : 'hidden'}>Zeit × Stundensatz</span>)</span></label>
      <label class="feld" id="arf-preis"><span>Verkaufspreis netto (€)</span><input name="preis" type="number" step="any" min="0" inputmode="decimal" value="${esc(a?.preis ?? '')}"></label>
      <p class="mute klein" id="arf-vk"></p>
      <button class="btn block" type="submit">Speichern</button>
      ${a ? '<button type="button" class="btn gefahr block" id="arf-weg" style="margin-top:8px">Löschen</button>' : ''}
    </form>`);
  const form = s.querySelector('#arf');
  const opt = { stundensatz: Number(betrieb.stundensatz) || 0, aufschlag: Number(betrieb.materialaufschlag) || 0 };
  const vorschau = () => {
    const d = formularDaten(form);
    const artJetzt = form.art.value;
    s.querySelectorAll('[data-nur]').forEach((el) => { el.hidden = el.dataset.nur !== artJetzt; });
    const istFest = form.preisFest.checked;
    s.querySelector('#arf-preis').hidden = !istFest;
    let text = '';
    if (!istFest) { try { text = `Verkaufspreis: ${formatEuro(artikelDatensatz({ ...d, preisFest: false }, { id: 'x', alt: a || {}, ...opt }).preis)} netto`; } catch (err) { text = err.message; } }
    s.querySelector('#arf-vk').textContent = text;
  };
  form.addEventListener('input', vorschau);
  form.addEventListener('change', vorschau);
  vorschau();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const d = formularDaten(form);
      const neu = artikelDatensatz({ ...d, preisFest: form.preisFest.checked }, { id: uid(), alt: a || {}, ...opt });
      await store.put('preise', neu);
      schliesseSheet();
      toast('Gespeichert', 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#arf-weg')?.addEventListener('click', async () => {
    if (!(await bestaetigen(`„${a.bezeichnung}“ löschen?`, { ja: 'Löschen' }))) return;
    await store.remove('preise', a.id);
    schliesseSheet();
    route();
  });
}

export async function renderMaterialauszug() {
  const [projekte, inventar, bestellungen] = await Promise.all([store.list('projekte'), store.list('inventar').catch(() => []), store.list('bestellungen').then(ohneRetouren).catch(() => [])]);
  const st = renderMaterialauszug.stand ||= { tage: '14', ohneTermin: true, ab: new Set() };
  const heute = heuteIso();
  const bis = st.tage ? plusTageIso(heute, Number(st.tage)) : '';
  const auswahlProjekte = auszugProjekte(projekte, { heute, bis, ohneTermin: st.ohneTermin }).filter((p) => !st.ab.has(p.id));
  const alle = auszugProjekte(projekte, { heute, bis, ohneTermin: st.ohneTermin });
  let zeilen = materialAuszug(auswahlProjekte, { inventar, bestellungen });
  // Runde 19: Sammelbestellung zum besten Preis (gleiche EAN in mehreren Katalogen)
  let bp = null;
  const kat = await katalogDaten().catch(() => ({ lieferanten: [], index: [] }));
  if (st.bestpreis && kat.lieferanten.length > 1) { bp = auszugGuenstigster(zeilen, kat.index); zeilen = bp.zeilen; }
  const fehlend = zeilen.filter((z) => z.fehlt > 0);
  const summeEk = zeilen.reduce((n, z) => n + (z.ek || 0) * z.fehlt, 0);
  view.innerHTML = `
    ${kopf({ zurueck: '#/bestellungen' })}
    <h1 class="h1">Materialauszug</h1>
    <p class="mute" style="margin-top:-12px">Sammelbestellung: Material aller beauftragten Aufträge ohne Rechnung zusammengezählt. Abgehaktes und schon bestelltes Material fehlt, der freie Lagerbestand (ohne Reservierungen anderer Aufträge) wird abgezogen. Beim Wareneingang wird die Ware für die Aufträge reserviert.</p>
    <div class="chips-wrap">${[['7', '7 Tage'], ['14', '14 Tage'], ['30', '30 Tage'], ['', 'alle']].map(([v, t]) => `<button type="button" class="chip ${st.tage === v ? '' : 'grau'}" data-ma-tage="${v}">${t}</button>`).join('')}</div>
    ${st.tage ? `<label class="check"><input type="checkbox" id="ma-ohne" ${st.ohneTermin ? 'checked' : ''}> <span>Aufträge ohne Termin mitnehmen</span></label>` : ''}
    <div class="label" style="margin-top:12px">Aufträge (${auswahlProjekte.length} von ${alle.length})</div>
    <div class="karte">${alle.map((p) => { const t = (p.termine || []).map((x) => x.datum).filter((d) => d >= heute).sort()[0]; return `<label class="zeile"><input type="checkbox" data-ma-p="${esc(p.id)}" ${st.ab.has(p.id) ? '' : 'checked'}><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(p))}</span><span class="zeile-sub">${t ? `Termin ${esc(formatDatum(t))}` : 'ohne Termin'}</span></span></label>`; }).join('') || '<p class="mute" style="padding:12px">Keine passenden Aufträge.</p>'}</div>
    <div class="label" style="margin-top:14px">Material (${zeilen.length} Artikel, ${fehlend.length} zu bestellen)</div>
    <div class="karte">${zeilen.map((z) => `<div class="zeile ma-zeile ${z.fehlt > 0 ? '' : 'erledigt'}"><span class="zeile-main"><span class="zeile-titel">${esc(formatMenge(z.menge))} ${esc(z.einheit)} ${esc(z.bezeichnung)}</span>
      <span class="zeile-sub">${esc([z.lieferant ? `${z.lieferant}${z.artikelnummer ? ` · ${z.artikelnummer}` : ''}` : 'ohne Großhändler', z.vorher ? `statt ${z.vorher.lieferant} (${formatEuro(z.vorher.ek)} → ${formatEuro(z.ek)})` : '', `aus ${z.projekte.length} Auftr${z.projekte.length === 1 ? 'ag' : 'ägen'}`, z.lager ? `Lager frei ${formatMenge(z.lager)}` : '', z.reserviert ? `${formatMenge(z.reserviert)} für andere reserviert` : ''].filter(Boolean).join(' · '))}</span></span>
      <b>${z.fehlt > 0 ? `${esc(formatMenge(z.fehlt))} ${esc(z.einheit)}` : '✓ Lager'}</b></div>`).join('') || '<p class="mute" style="padding:12px">Kein offenes Material.</p>'}</div>
    ${kat.lieferanten.length > 1 ? `<label class="check"><input type="checkbox" id="ma-bestpreis" ${st.bestpreis ? 'checked' : ''}> <span>Je Artikel beim günstigsten Großhändler bestellen (gleiche EAN in mehreren Katalogen)</span></label>
      ${bp ? `<p class="zahl-status ${bp.ersparnis > 0 ? 'ok' : ''}" id="ma-ersparnis"><span>${bp.umgestellt} Artikel umgestellt</span><b>${bp.ersparnis > 0 ? `spart ${esc(formatEuro(bp.ersparnis))}` : 'schon überall am günstigsten'}</b></p>` : ''}` : ''}
    ${fehlend.length ? `<p class="zahl-status"><span>Einkauf geschätzt (EK, soweit bekannt)</span><b>${esc(formatEuro(Math.round(summeEk * 100) / 100))}</b></p>
      <button type="button" class="btn block" id="ma-bestellen">🚚 ${auszugBestellgruppen(zeilen).length} Bestellung${auszugBestellgruppen(zeilen).length === 1 ? '' : 'en'} anlegen (je Großhändler)</button>
      <button type="button" class="btn sekundaer block" id="ma-text" style="margin-top:8px">Liste kopieren / senden</button>` : ''}
    <p class="mute klein">Die Bestellungen entstehen als Entwurf – dort prüfen, senden und den Wareneingang buchen. Danach erscheint das Material hier nicht mehr.</p>`;
  view.querySelectorAll('[data-ma-tage]').forEach((b) => b.addEventListener('click', () => { st.tage = b.dataset.maTage; route(); }));
  view.querySelector('#ma-ohne')?.addEventListener('change', (e) => { st.ohneTermin = e.target.checked; route(); });
  view.querySelector('#ma-bestpreis')?.addEventListener('change', (e) => { st.bestpreis = e.target.checked; route(); });
  view.querySelectorAll('[data-ma-p]').forEach((c) => c.addEventListener('change', () => { if (c.checked) st.ab.delete(c.dataset.maP); else st.ab.add(c.dataset.maP); route(); }));
  view.querySelector('#ma-text')?.addEventListener('click', async () => {
    const text = ['Materialauszug', '', ...fehlend.map((z) => `${formatMenge(z.fehlt)} ${z.einheit}  ${z.artikelnummer ? `Art.-Nr. ${z.artikelnummer}  ` : ''}${z.bezeichnung}${z.lieferant ? ` (${z.lieferant})` : ''}`)].join('\n');
    try {
      if (navigator.share) await navigator.share({ title: 'Materialauszug', text });
      else { await navigator.clipboard.writeText(text); toast('Liste kopiert', 'ok'); }
    } catch (err) { if (err.name !== 'AbortError') toast('Teilen nicht möglich.', 'fehler'); }
  });
  view.querySelector('#ma-bestellen')?.addEventListener('click', async () => {
    const gruppen = auszugBestellgruppen(zeilen);
    try {
      for (const g of gruppen) {
        const neu = neueBestellung({ id: uid(), lieferant: g.lieferant, lieferantId: g.lieferantId, kommission: `Materialauszug ${formatDatum(heute)}`, positionen: g.positionen, quelle: 'auszug', uidFn: uid });
        await store.put('bestellungen', neu);
      }
      toast(`${gruppen.length} Bestellung${gruppen.length === 1 ? '' : 'en'} als Entwurf angelegt`, 'ok');
      geheZu('#/bestellungen');
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderBestellungen() {
  const [liste, projekte, inventar] = await Promise.all([store.list('bestellungen').then(ohneRetouren), store.list('projekte'), store.list('inventar').catch(() => [])]);
  const st = renderBestellungen.stand ||= { nurOffen: true };
  const pName = new Map(projekte.map((p) => [p.id, anzeigeTitel(p)]));
  const zeilen = bestellUebersicht(liste, heuteIso(), st);
  const offen = bestellUebersicht(liste, heuteIso(), { nurOffen: true }).length;
  const vorschlag = nachbestellVorschlag(inventar, { bestellungen: liste });
  view.innerHTML = `<h1 class="h1">Bestellungen</h1>
    <p class="mute">Bestellungen beim Großhandel mit Liefertermin und Wareneingang. Neue Bestellungen entstehen am schnellsten aus der Materialliste eines Projekts (🛒 Materialliste › Bestellung) oder aus dem Lager.</p>
    <div class="chips-wrap">
      <button type="button" class="chip ${st.nurOffen ? '' : 'grau'}" data-bo="1">Offen ${offen}</button>
      <button type="button" class="chip ${st.nurOffen ? 'grau' : ''}" data-bo="0">Alle ${liste.filter((b) => !b._geloescht).length}</button>
    </div>
    ${zeilen.length ? `<div class="karte" id="best-liste">${zeilen.map(({ b, status, verzug }) => {
      const pos = b.positionen || [];
      const geliefert = pos.filter((x) => offeneMenge(x) === 0).length;
      return `<button type="button" class="zeile" data-bestellung="${esc(b.id)}"><span class="aufgabe-icon" aria-hidden="true">🚚</span><span class="zeile-main"><span class="zeile-titel">${esc(b.nummer || 'Entwurf')} · ${esc(b.lieferant)}</span><span class="zeile-sub">${esc([b.projektId ? pName.get(b.projektId) || 'Projekt' : 'Lager', `${pos.length} Pos.${['teil'].includes(status) ? `, ${geliefert} da` : ''}`, b.liefertermin ? `Liefertermin ${formatDatum(b.liefertermin)}` : '', b.bestelltAm ? `bestellt ${formatDatum(b.bestelltAm)}` : ''].filter(Boolean).join(' · '))}</span></span><span class="marke ${verzug ? 'rot' : BESTELL_MARKE[status]}">${verzug ? 'überfällig' : esc(BESTELL_STATUS[status])}</span><span class="pfeil">›</span></button>`;
    }).join('')}</div>` : `<p class="mute">${st.nurOffen ? 'Keine offenen Bestellungen.' : 'Noch keine Bestellungen.'}</p>`}
    <button type="button" class="btn sekundaer block" id="best-neu" style="margin-top:12px">＋ Bestellung anlegen</button>
    <a class="btn sekundaer block" href="#/materialauszug" style="margin-top:8px">🧮 Materialauszug über alle anstehenden Aufträge</a>
    <a class="btn sekundaer block" href="#/retouren" id="best-retouren" style="margin-top:8px">↩ Retouren an den Großhändler</a>
    ${vorschlag.length ? `<div class="label" style="margin-top:18px">Lager unter Mindestbestand</div>
      <div class="karte">${vorschlag.map((g, i) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(g.lieferant)}</span><span class="zeile-sub">${esc(g.positionen.map((x) => x.bezeichnung).slice(0, 4).join(', '))}${g.positionen.length > 4 ? ' …' : ''}</span></span><button type="button" class="btn klein" data-nachbestellen="${i}">${g.positionen.length} nachbestellen</button></div>`).join('')}</div>` : ''}`;
  view.querySelectorAll('[data-bo]').forEach((b) => b.addEventListener('click', () => { st.nurOffen = b.dataset.bo === '1'; route(); }));
  view.querySelectorAll('[data-bestellung]').forEach((b) => b.addEventListener('click', () => bestellungSheet(b.dataset.bestellung)));
  view.querySelector('#best-neu').addEventListener('click', async () => {
    const neu = { ...neueBestellung({ id: uid(), lieferant: 'Großhandel' }), lieferant: '' };
    bestellungSheet(null, neu);
  });
  view.querySelectorAll('[data-nachbestellen]').forEach((b) => b.addEventListener('click', async () => {
    const g = vorschlag[Number(b.dataset.nachbestellen)];
    try {
      const neu = neueBestellung({ id: uid(), lieferant: g.lieferant === 'Ohne Lieferant' ? 'Großhandel' : g.lieferant, positionen: g.positionen, quelle: 'lager', uidFn: uid });
      await store.put('bestellungen', neu);
      bestellungSheet(neu.id);
    } catch (err) { toast(err.message, 'fehler'); }
  }));
}

function bausteinZeileHtml(b, pr, { knopf = 'data-baustein' } = {}) {
  const teile = [pr.material ? `Material ${formatEuro(pr.material)}` : '', pr.arbeit ? `Arbeit ${formatEuro(pr.arbeit)} (${formatMenge(pr.stunden)} Std.)` : '', pr.sonstiges ? `Sonstiges ${formatEuro(pr.sonstiges)}` : ''].filter(Boolean).join(' · ');
  return `<button type="button" class="zeile" ${knopf}="${esc(b.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(b.titel)}${b.gruppe ? ` <span class="marke grau">${esc(b.gruppe)}</span>` : ''}</span>
    <span class="zeile-sub">${esc(teile)}${pr.geaendert ? ` · <span class="bs-hinweis">🏬 ${pr.geaendert} EK geändert</span>` : ''}${pr.fehlt ? ` · <span class="bs-hinweis warn">⚠ ${pr.fehlt} Preis${pr.fehlt === 1 ? '' : 'e'} nicht mehr gefunden</span>` : ''}</span></span>
    <span class="betrag">${esc(formatEuro(pr.gesamt))}<small class="mute"> / ${esc(b.einheit || 'Stk.')}</small></span></button>`;
}

export async function renderBausteine() {
  const [liste, ctx, projekte, zeiten] = await Promise.all([ladeBausteine(), bausteinKontext(), store.list('projekte'), store.list('zeiten').catch(() => [])]);
  const gelernt = liste.length ? bausteinLernen({ projekte, zeiten, bausteine: liste }) : { vorschlaege: [], zuWenig: [], auftraege: 0 };
  view.innerHTML = `
    ${kopf({ zurueck: '#/profil', rechts: '<button type="button" class="rund primaer" id="bs-neu" aria-label="Neuer Baustein">＋</button>' })}
    <h1 class="h1">Leistungsbausteine</h1>
    <p class="mute" style="margin-top:-12px">Wiederkehrende Leistungen aus Material, Arbeitszeit und Sonstigem – im Projekt mit „🧱 Baustein einfügen“ und Anzahl ins Angebot. Material mit Großhandelsartikel folgt dem aktuellen Einkaufspreis (+ ${esc(formatMenge(betrieb.materialaufschlag || 0))} % Aufschlag), Arbeit deinem Stundensatz (${esc(formatEuro(ctx.stundensatz))}).</p>
    <a class="btn sekundaer block" href="#/bausteinrechner" style="margin-bottom:${liste.some((b) => b.kalkulation) ? 8 : 14}px">🧾 Neuen Baustein mit dem Bausteinrechner kalkulieren</a>
    ${gelernt.vorschlaege.length ? `<div class="karte" style="margin-bottom:14px"><button type="button" class="zeile" id="bs-lernen"><span class="zeile-main"><span class="zeile-titel">📈 Zeiten aus der Nachkalkulation: ${gelernt.vorschlaege.length} ${gelernt.vorschlaege.length === 1 ? 'Vorschlag' : 'Vorschläge'}</span><span class="zeile-sub">${esc(gelernt.vorschlaege.slice(0, 3).map((v) => `${v.baustein.titel} ${v.abweichung > 0 ? '+' : ''}${v.abweichung} %`).join(' · '))}</span></span><span class="chev">›</span></button></div>` : ''}
    ${liste.some((b) => b.kalkulation) ? `<a class="btn sekundaer block" href="#/bausteinpreise" style="margin-bottom:14px">🔄 Alle ${liste.filter((b) => b.kalkulation).length} kalkulierten Bausteine neu berechnen</a>` : ''}
    ${liste.length ? `<div class="karte">${liste.map((b) => bausteinZeileHtml(b, bausteinPreis(b, ctx))).join('')}</div>`
      : `<div class="karte" style="padding:14px"><p style="margin-top:0">Noch keine Bausteine.</p><button type="button" class="btn sekundaer block" id="bs-beispiele">Beispiele übernehmen (Steckdose, Lichtauslass, Netzwerkdose)</button><p class="mute klein">Preise in den Beispielen sind Platzhalter – bitte anpassen oder Artikel aus deinem Großhandelskatalog zuordnen.</p></div>`}`;
  view.querySelector('#bs-neu').addEventListener('click', () => bausteinEditor(null));
  view.querySelector('#bs-lernen')?.addEventListener('click', () => bausteinLernenSheet(gelernt));
  view.querySelector('#bs-beispiele')?.addEventListener('click', async () => {
    for (const e of BAUSTEIN_BEISPIELE) await store.put('bausteine', bausteinAusEingabe(e, { id: uid(), uidFn: uid }));
    toast(`${BAUSTEIN_BEISPIELE.length} Beispiele angelegt`, 'ok');
    route();
  });
  view.querySelectorAll('[data-baustein]').forEach((b) => b.addEventListener('click', () => bausteinEditor(liste.find((x) => x.id === b.dataset.baustein))));
}

function bausteinLernenSheet(g) {
  const std = (n) => `${formatMenge(n)} Std. (${Math.round(n * 60)} Min.)`;
  const s = sheet(`<h3>📈 Zeiten aus der Nachkalkulation</h3>
    <p class="mute klein" style="margin-top:-6px">Verglichen werden kalkulierte und tatsächlich erfasste Stunden aus ${g.auftraege} abgerechneten Aufträgen. Die Zeit wird je Auftrag erfasst, nicht je Position – die Abweichung eines Auftrags wird deshalb anteilig auf die Bausteine darin verteilt. Ein Vorschlag erscheint ab ${MIN_AUFTRAEGE} Aufträgen und ${MIN_ABWEICHUNG} % Abweichung; einzelne Ausreißer werden gedämpft. Prüfe jeden Wert, bevor du ihn übernimmst.</p>
    <form id="bslf"><div class="karte">${g.vorschlaege.map((v, i) => `
      <label class="zeile"><input type="checkbox" name="v${i}" ${v.kalkuliert ? '' : 'checked'} ${v.kalkuliert ? 'disabled' : ''}>
        <span class="zeile-main"><span class="zeile-titel">${esc(v.baustein.titel)} <span class="marke ${v.abweichung > 0 ? 'warn' : 'ok'}">${v.abweichung > 0 ? '+' : ''}${v.abweichung} %</span></span>
        <span class="zeile-sub">Arbeit ${esc(std(v.stundenAlt))} → <b>${esc(std(v.stundenNeu))}</b> · aus ${v.auftraege} Aufträgen${v.kalkuliert ? ' · im Bausteinrechner kalkuliert – dort anpassen' : ''}</span>
        <span class="zeile-sub">${esc(v.beispiele.slice(0, 3).map((b) => `${b.titel}: ${formatMenge(b.soll)} → ${formatMenge(b.ist)} Std.`).join(' · '))}</span></span></label>`).join('')}</div>
      ${g.zuWenig.length ? `<p class="mute klein">Noch zu wenig Aufträge: ${esc(g.zuWenig.slice(0, 6).map((x) => `${x.baustein.titel} (${x.auftraege})`).join(', '))}</p>` : ''}
      <button class="btn block" type="submit" style="margin-top:12px">Ausgewählte Zeiten übernehmen</button></form>`);
  s.querySelector('#bslf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = formularDaten(e.target);
    const wahl = g.vorschlaege.filter((v, i) => fd[`v${i}`] && !v.kalkuliert);
    if (!wahl.length) { toast('Nichts ausgewählt.'); return; }
    try {
      for (const v of wahl) await store.put('bausteine', bausteinMitZeiten(v.baustein, v));
      schliesseSheet();
      toast(`${wahl.length} ${wahl.length === 1 ? 'Baustein' : 'Bausteine'} angepasst – gilt für neue Angebote`, 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderGrosshandel() {
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}<h1 class="h1">Großhandel</h1><p class="mute">Lade …</p>`;
  const { lieferanten, index, anzahl } = await katalogDaten();
  lieferanten.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Großhandel</h1>
    <p class="mute" style="margin-top:-12px">Artikel und Einkaufspreise deiner Großhändler aus Datanorm-Dateien (oder CSV aus dem Webshop). Im Angebot suchst du Artikel direkt heraus; der Verkaufspreis ist dein EK plus Materialaufschlag (${esc(formatMenge(betrieb.materialaufschlag || 0))} %, unter Menü › Firma).</p>
    ${lieferanten.length ? `<div class="karte">${lieferanten.map((l) => `
      <button type="button" class="zeile" data-l="${esc(l.id)}">
        <span class="menue-icon" aria-hidden="true">🏬</span>
        <span class="zeile-main"><span class="zeile-titel">${esc(l.name)}</span>
        <span class="zeile-sub">${l.anzahl ? `${esc((l.anzahl || 0).toLocaleString('de-DE'))} Artikel · ${esc(l.format || '')}${l.stand ? ` · Stand ${esc(formatDatum(l.stand))}` : ''} · ${Object.keys(l.rabatte || {}).length} Rabattgruppen` : 'ohne Katalog'}${idsBereit(l) ? ' · 🛒 IDS-Connect' : ''}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : ''}
    ${lieferanten.some(idsBereit) ? `<div class="label" style="margin-top:14px"><span>Im Shop einkaufen (IDS-Connect)</span></div><div class="karte">${lieferanten.filter(idsBereit).map((l) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(l.name)}</span><span class="zeile-sub">Warenkorb im Shop zusammenstellen und hierher holen</span></span><button type="button" class="btn klein" data-ids-wke="${esc(l.id)}">🛒 Shop öffnen</button></div>`).join('')}</div>` : ''}
    <label class="btn block" style="margin-top:14px">⬆ Katalog einlesen (Datanorm, ZIP oder CSV)<input type="file" id="dn-datei" multiple hidden accept=".zip,.csv,.txt,.rab,.wrg,.RAB,.WRG,.001,.002,.003,.004,.005,.006,.007,.008,.009,.010,application/zip,text/csv,text/plain"></label>
    <button type="button" class="btn sekundaer block" id="gh-ohne">＋ Großhändler nur mit Shop (IDS-Connect)</button>
    ${PREISLISTE_KNOPF}
    <p class="mute klein">Alle Dateien der Lieferung auf einmal auswählen (z. B. DATANORM.001, DATANORM.RAB, DATANORM.WRG, DATPREIS.001) oder die ZIP-Datei. Datanorm 4 wird gelesen; Datanorm 5 bitte als Datanorm 4 beim Großhändler anfordern.</p>
    ${anzahl ? `<h2 class="h2">Artikel suchen</h2>
      <input class="eingabe" id="gs" type="search" placeholder="Bezeichnung, Artikelnummer oder EAN" autocomplete="off">
      <div class="karte treffer-liste" id="gt" style="margin-top:10px"></div>` : ''}`;
  view.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => lieferantSheet(lieferanten.find((l) => l.id === b.dataset.l))));
  view.querySelector('#dn-datei').addEventListener('change', (e) => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) katalogImport(f, lieferanten); });
  view.querySelector('#gh-ohne')?.addEventListener('click', () => lieferantOhneKatalog());
  bindePreisliste(view, 'katalog');
  view.querySelectorAll('[data-ids-wke]').forEach((b) => b.addEventListener('click', () => idsOeffnen(lieferanten.find((l) => l.id === b.dataset.idsWke), 'WKE')));
  const feld = view.querySelector('#gs');
  if (feld) {
    let t = null;
    feld.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const tr = katalogSuche(index, feld.value, { limit: 30 });
        const box = view.querySelector('#gt');
        box.innerHTML = feld.value.trim() ? (tr.map((a, i) => trefferZeile(a, { knopf: false }).replace('</div>', '') + `<button type="button" class="btn sekundaer klein-btn" data-uebernehmen="${i}" title="In Material & Leistungen übernehmen">＋ Übernehmen</button></div>`).join('') || '<p class="mute" style="padding:12px">Nichts gefunden.</p>') : '';
        box.querySelectorAll('[data-uebernehmen]').forEach((b) => b.addEventListener('click', async () => {
          const k = tr[Number(b.dataset.uebernehmen)];
          try {
            const vorhanden = (await store.list('preise')).find((x) => x.artikelnummer && x.artikelnummer === k.nr && (x.lieferant || '') === (k.lieferant || ''));
            await store.put('preise', { ...artikelAusKatalog(k, { id: vorhanden?.id || uid(), firmaAufschlag: betrieb.materialaufschlag }), ...(vorhanden ? { id: vorhanden.id, warengruppe: vorhanden.warengruppe || '' } : {}) });
            b.disabled = true;
            b.textContent = '✓ Übernommen';
            toast(vorhanden ? 'In Material & Leistungen aktualisiert' : 'In Material & Leistungen übernommen', 'ok');
          } catch (err) { toast(err.message, 'fehler'); }
        }));
      }, 150);
    });
  }
}

async function katalogImport(dateien, lieferanten) {
  const s = sheet('<h3>Katalog einlesen</h3><p class="mute">Lese Dateien …</p>');
  let gelesen;
  try {
    const roh = await Promise.all(dateien.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
    gelesen = await leseDateien(roh);
  } catch (err) {
    s.innerHTML = `<h3>Katalog einlesen</h3><p class="fehler">${esc(err.message || String(err))}</p>`;
    return;
  }
  const vorschlagName = gelesen.kopf.info || dateien[0].name.replace(/\.[^.]+$/, '');
  const beispiele = gelesen.artikel.slice(0, 3);
  s.innerHTML = `<h3>Katalog einlesen</h3>
    <p><b>${esc(gelesen.artikel.length.toLocaleString('de-DE'))} Artikel</b> · ${esc(gelesen.kopf.version === 'CSV' ? 'CSV' : `Datanorm ${Number(gelesen.kopf.version) || 4}`)}${gelesen.kopf.datum ? ` · Stand ${esc(formatDatum(gelesen.kopf.datum))}` : ''} · ${Object.keys(gelesen.rabatte).length} Rabattgruppen</p>
    <div class="karte" style="margin-bottom:12px">${beispiele.map((a) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(a.text)}</span><span class="zeile-sub">Art.-Nr. ${esc(a.nr)} · ${a.nettopreis != null ? `Netto ${esc(formatEuro(a.nettopreis))}` : `Liste ${esc(formatEuro(a.listenpreis || 0))}`}/${esc(a.einheit)}${a.rabattgruppe ? ` · Rabattgr. ${esc(a.rabattgruppe)}` : ''}</span></span></div>`).join('')}</div>
    <form id="kf">
      <label class="feld"><span>Großhändler</span><input name="name" value="${esc(vorschlagName)}" list="kf-l" required></label>
      <datalist id="kf-l">${lieferanten.map((l) => `<option value="${esc(l.name)}">`).join('')}</datalist>
      <p class="mute klein" id="kf-hinweis"></p>
      ${!Object.keys(gelesen.rabatte).length && gelesen.artikel.some((a) => a.nettopreis == null) ? '<p class="hinweis-band" style="margin:0 0 12px">Die Datei hat Listenpreise ohne Rabattgruppen. Deine Rabatte (z. B. aus der Datei DATANORM.RAB oder der Konditionsliste) trägst du danach beim Großhändler ein.</p>' : ''}
      <button class="btn block" type="submit">Speichern</button>
    </form>`;
  const f = s.querySelector('#kf');
  const hinweis = () => {
    const l = lieferanten.find((x) => x.name.toLowerCase() === f.name.value.trim().toLowerCase());
    s.querySelector('#kf-hinweis').textContent = l ? `Ersetzt den Katalog von ${l.name} (${(l.anzahl || 0).toLocaleString('de-DE')} Artikel). Deine Rabatte bleiben.` : 'Neuer Großhändler.';
  };
  f.name.addEventListener('input', hinweis);
  hinweis();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = f.querySelector('button[type=submit]');
    btn.disabled = true;
    const name = f.name.value.trim();
    const alt = lieferanten.find((x) => x.name.toLowerCase() === name.toLowerCase());
    try {
      const id = alt?.id || uid();
      const pakete = katalogPakete(id, gelesen.artikel);
      const l = lieferantDatensatz({ id, name, gelesen, alt: alt || {}, anzahl: gelesen.artikel.length, pakete: pakete.length });
      // zuerst als "wird eingelesen" markieren, dann Pakete, dann fertig
      await store.put('lieferanten', { ...l, _geloescht: !alt });
      for (let i = 0; i < pakete.length; i++) {
        btn.textContent = `Speichere … ${Math.round(((i + 1) / pakete.length) * 100)} %`;
        await store.put('katalog', pakete[i]);
      }
      if (alt) for (let i = pakete.length; i < (alt.pakete || 0); i++) await store.remove('katalog', `${id}-${String(i).padStart(4, '0')}`);
      await store.put('lieferanten', l);
      katalogNeu();
      toast(`${gelesen.artikel.length.toLocaleString('de-DE')} Artikel von ${name} gespeichert`, 'ok');
      schliesseSheet();
      route();
      setTimeout(() => preisalarmPruefen().catch(() => {}), 300);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Speichern';
      toast(err.message || String(err), 'fehler');
    }
  });
}

function lieferantSheet(l) {
  const gruppen = Object.keys(l.rabatte || {}).sort();
  const s = sheet(`<h3>${esc(l.name)}</h3>
    <p class="mute" style="margin-top:-8px">${l.anzahl ? `${esc((l.anzahl || 0).toLocaleString('de-DE'))} Artikel · ${esc(l.format || '')}${l.stand ? ` · Stand ${esc(formatDatum(l.stand))}` : ''} · eingelesen am ${esc(formatDatum(String(l.importiertAm).slice(0, 10)))}` : 'Ohne Katalog – Artikel kommen über den Shop (IDS-Connect).'}</p>
    <form id="lf">
      <label class="feld"><span>Name</span><input name="name" value="${esc(l.name)}" required></label>
      <label class="feld"><span>Standardrabatt auf Listenpreise (%)</span><input name="standardRabatt" inputmode="decimal" value="${esc(String(l.standardRabatt ?? 0).replace('.', ','))}"></label>
      <label class="feld"><span>E-Mail für Bestellungen (optional)</span><input name="bestellEmail" type="email" value="${esc(l.bestellEmail || '')}" placeholder="bestellung@grosshandel.de"></label>
      <p class="mute klein">Gilt für Artikel mit Listenpreis, deren Rabattgruppe unten nicht steht. Artikel mit Nettopreis bleiben unverändert.</p>
      <details class="karte" style="padding:10px 14px;margin-bottom:12px" ${idsBereit(l) || !l.anzahl ? 'open' : ''}><summary style="cursor:pointer;font-weight:600">🛒 Shop-Anbindung (IDS-Connect)${idsBereit(l) ? ' · eingerichtet' : ''}</summary>
        <p class="mute klein">Die IDS-Adresse und die Zugangsdaten bekommst du vom Großhändler (Shop-Kundenkonto oder Außendienst; oft „IDS-Connect-Schnittstelle für Handwerkersoftware“ freischalten lassen).</p>
        <label class="feld"><span>IDS-Adresse des Shops</span><input name="ids_url" type="url" inputmode="url" value="${esc(l.ids?.url || '')}" placeholder="https://…"></label>
        <div class="reihe"><label class="feld"><span>Kundennummer</span><input name="ids_kundennummer" value="${esc(l.ids?.kundennummer || '')}" autocomplete="off"></label>
          <label class="feld"><span>Benutzername</span><input name="ids_benutzer" value="${esc(l.ids?.benutzer || '')}" autocomplete="off"></label></div>
        <div class="reihe"><label class="feld"><span>Passwort</span><input name="ids_passwort" type="password" value="${esc(idsPasswort(l.id))}" autocomplete="new-password"></label>
          <label class="feld"><span>Version</span><select name="ids_version">${IDS_VERSIONEN.map((v) => `<option ${v === (l.ids?.version || '2.5') ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
        <p class="mute klein">Das Passwort bleibt nur auf diesem Gerät gespeichert, nicht in der Datenbank.</p>
        ${idsBereit(l) ? '<button type="button" class="btn sekundaer block" id="lf-ids-wke">🛒 Shop öffnen und Warenkorb holen</button>' : ''}
      </details>
      ${gruppen.length ? `<div class="label">Rabattgruppen (%)</div><div class="rabatt-raster">${gruppen.map((g) => `<label class="feld"><span>${esc(g)}${l.rabattTexte?.[g] ? ` · ${esc(l.rabattTexte[g])}` : ''}</span><input name="r_${esc(g)}" inputmode="decimal" value="${esc(String(l.rabatte[g]).replace('.', ','))}"></label>`).join('')}</div>` : ''}
      <button class="btn block" type="submit">Speichern</button>
      <button type="button" class="btn gefahr block" id="lf-weg" style="margin-top:10px">${l.anzahl ? 'Katalog löschen' : 'Großhändler löschen'}</button>
    </form>`);
  const prozent = (v) => {
    const n = Number(String(v ?? '').replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || n >= 100) throw new Error('Rabatte zwischen 0 und 99,99 %.');
    return n;
  };
  s.querySelector('#lf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const d = formularDaten(e.target);
      const rabatte = Object.fromEntries(gruppen.map((g) => [g, prozent(d[`r_${g}`])]));
      if (!String(d.name || '').trim()) throw new Error('Bitte einen Namen eingeben.');
      const ids = idsEinstellungen({ url: d.ids_url, kundennummer: d.ids_kundennummer, benutzer: d.ids_benutzer, version: d.ids_version });
      idsPasswort(l.id, d.ids_passwort);
      await store.put('lieferanten', { ...l, name: d.name.trim().slice(0, 80), standardRabatt: prozent(d.standardRabatt), bestellEmail: String(d.bestellEmail || '').trim().slice(0, 120), rabatte, ids });
      katalogNeu();
      toast('Gespeichert – neue Einkaufspreise gelten ab sofort für neu gewählte Artikel', 'ok');
      schliesseSheet();
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#lf-ids-wke')?.addEventListener('click', () => idsOeffnen(l, 'WKE'));
  s.querySelector('#lf-weg').addEventListener('click', async () => {
    if (!(await bestaetigen(`Katalog von ${l.name} löschen? Angebote und Rechnungen bleiben unverändert.`, { ja: 'Löschen' }))) return;
    try {
      await store.put('lieferanten', { ...l, _geloescht: true });
      for (let i = 0; i < (l.pakete || 0); i++) await store.remove('katalog', `${l.id}-${String(i).padStart(4, '0')}`);
      await store.remove('lieferanten', l.id);
      katalogNeu();
      toast('Katalog gelöscht', 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function lieferantOhneKatalog() {
  const s = sheet(`<h3>Großhändler ohne Katalog</h3>
    <p class="mute" style="margin-top:-8px">Für den Einkauf über den Webshop per IDS-Connect. Einen Datanorm-Katalog kannst du später trotzdem einlesen.</p>
    <form id="lok"><label class="feld"><span>Name des Großhändlers</span><input name="name" required placeholder="z. B. Elektro-Großhandel Muster"></label>
    <button class="btn block" type="submit">Weiter</button></form>`);
  s.querySelector('#lok').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const l = lieferantDatensatz({ id: uid(), name: e.target.name.value, anzahl: 0, pakete: 0 });
      await store.put('lieferanten', l);
      katalogNeu();
      schliesseSheet();
      await route();
      lieferantSheet(l);
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderRetouren() {
  const heute = heuteIso();
  const liste = nurRetouren(await store.list('bestellungen').catch(() => [])).sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  const ue = retourenUebersicht(liste, heute);
  const zeile = (r) => { const st = retoureStatus(r, heute); return `<button type="button" class="zeile" data-retoure="${esc(r.id)}">
      <span class="zeile-main"><span class="zeile-titel">${esc(r.lieferant)} · ${esc(formatEuro(r.betrag))} <span class="marke ${st === 'ueberfaellig' ? 'warn' : st === 'gutgeschrieben' ? 'ok' : st === 'abgeschrieben' ? 'grau' : ''}">${esc(RETOURE_STATUS_NAME[st])}</span></span>
      <span class="zeile-sub">${esc(formatDatum(r.datum))} · ${esc(r.positionen.map((x) => `${mengeText(x.menge)} ${x.einheit} ${x.text}`).join(', ').slice(0, 120))}</span></span><span class="pfeil">›</span></button>`; };
  view.innerHTML = `${kopf({ zurueck: '#/bestellungen' })}
    <h1 class="h1">↩ Retouren</h1>
    <p class="mute">Ware zurück an den Großhändler (Fehllieferung, Rest, Lagerhüter) – bis die Gutschrift da ist. Nach ${RETOURE_FRIST} Tagen erinnert die Startseite. Wird eine passende Eingangsrechnung bzw. Gutschrift erfasst, ordnet Crafturio sie zu.</p>
    ${ue.offen ? `<p class="hinweis-band ${ue.ueberfaellig ? 'warn' : ''}">${ue.offen} offen · ${esc(formatEuro(ue.summeOffen))} erwartet${ue.ueberfaellig ? ` · ${ue.ueberfaellig} überfällig` : ''}</p>` : ''}
    <button type="button" class="btn block" id="rt-neu">＋ Retoure erfassen</button>
    ${liste.length ? `<div class="karte" id="rt-liste" style="margin-top:12px">${liste.map(zeile).join('')}</div>` : '<div class="leer"><div class="leer-icon">↩</div><p>Noch keine Retouren.</p></div>'}`;
  view.querySelector('#rt-neu').addEventListener('click', () => retoureNeuSheet({}));
  view.querySelectorAll('[data-retoure]').forEach((b) => b.addEventListener('click', () => retoureSheet(liste.find((r) => r.id === b.dataset.retoure))));
}

function retoureSheet(r) {
  if (!r) return;
  const st = retoureStatus(r, heuteIso());
  const s = sheet(`<h3>↩ Retoure an ${esc(r.lieferant)}</h3>
    <div class="karte">${r.positionen.map((x) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(mengeText(x.menge))} ${esc(x.einheit)} ${esc(x.text)}</span></span><span>${esc(formatEuro(x.betrag))}</span></div>`).join('')}</div>
    <p class="klein">${esc((RETOURE_GRUENDE.find(([k]) => k === r.grund) || [, ''])[1])} · zurück am ${esc(formatDatum(r.datum))}${r.notiz ? ` · ${esc(r.notiz)}` : ''}</p>
    ${r.gutschrift ? `<p class="hinweis-band ok">Gutschrift ${esc(r.gutschrift.nummer || '')} vom ${esc(formatDatum(r.gutschrift.datum))}: ${esc(formatEuro(r.gutschrift.betrag))}${r.gutschrift.differenz ? ` (Differenz ${esc(formatEuro(r.gutschrift.differenz))})` : ''}</p>` : ''}
    ${r.abgeschrieben ? `<p class="hinweis-band">Ausgebucht: ${esc(r.abgeschrieben.grund)}</p>` : ''}
    ${['offen', 'ueberfaellig'].includes(st) ? `<form id="rtg-f" class="stack" style="margin-top:10px">
      <div class="reihe"><label class="feld"><span>Gutschrift am</span><input type="date" name="datum" value="${esc(heuteIso())}" required></label><label class="feld"><span>Betrag netto (€)</span><input name="betrag" inputmode="decimal" value="${esc(String(r.betrag).replace('.', ','))}" required></label></div>
      <label class="feld"><span>Gutschrift-Nr. (optional)</span><input name="nummer"></label>
      <button class="btn block" type="submit">✓ Gutschrift erhalten</button>
      <button type="button" class="btn sekundaer block" id="rt-aus">Ausbuchen (keine Gutschrift) …</button>
    </form>` : ''}
    <button type="button" class="btn gefahr block" id="rt-del" style="margin-top:10px">Löschen</button>`);
  const speichere = async (neu, text) => { await store.put('bestellungen', neu); schliesseSheet(); toast(text, 'ok'); route({ scroll: window.scrollY }); };
  s.querySelector('#rtg-f')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try { await speichere(retoureGutschrift(r, d), 'Gutschrift vermerkt'); } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#rt-aus')?.addEventListener('click', async () => {
    const g = window.prompt('Warum gibt es keine Gutschrift?', 'Händler hat Rücknahme abgelehnt');
    if (g == null) return;
    try { await speichere(retoureAusbuchen(r, g), 'Ausgebucht'); } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#rt-del').addEventListener('click', async () => {
    if (!(await bestaetigen('Diese Retoure löschen?', { ja: 'Löschen' }))) return;
    await store.remove('bestellungen', r.id);
    schliesseSheet();
    route({ scroll: window.scrollY });
  });
}

export async function renderLeihgeraete() {
  const heute = heuteIso();
  const inventar = (await store.list('inventar').catch(() => [])).filter((x) => !x._geloescht);
  const u = leihUebersicht(inventar, heute);
  const offen = leihOffen(inventar);
  const kandidaten = inventar.filter((w) => w.art === 'werkzeug' && !istLeihgeraet(w));
  const zeile = (w) => {
    const a = w.ausleihe;
    const ueber = a && a.bis < heute;
    return `<button type="button" class="zeile" data-leih="${esc(w.id)}"><span class="aufgabe-icon" aria-hidden="true">${a ? '🏠' : '🔌'}</span><span class="zeile-main"><span class="zeile-titel">${esc(w.name)} ${a ? `<span class="marke ${ueber ? 'warn' : ''}">${ueber ? 'überfällig' : 'verliehen'}</span>` : '<span class="marke ok">frei</span>'}</span>
      <span class="zeile-sub">${a ? `${esc(a.kundeName)} seit ${esc(formatDatum(a.von))} · zurück ${esc(formatDatum(a.bis))} · bisher ${esc(formatEuro(laufendeMiete(a, heute)))}` : `${esc(formatEuro(w.verleih.tagespreis))}/Tag${w.verleih.kaution ? ` · Kaution ${esc(formatEuro(w.verleih.kaution))}` : ''}${w.standort?.typ && w.standort.typ !== 'lager' ? ` · bei ${esc(w.standort.name)}` : ''}`}</span></span><span class="pfeil">›</span></button>`;
  };
  view.innerHTML = `${kopf({ zurueck: '#/inventar' })}
    <h1 class="h1">🔌 Leihgeräte</h1>
    <p class="mute">Bautrockner, Notstromaggregat, Heizlüfter, Baustromverteiler … an Kunden verleihen: Leihschein mit Unterschrift, Kaution, Rückgabe mit Zustand und Miete als Position auf die Rechnung.</p>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">frei</span><b>${u.frei.length}</b></div><div class="kachel"><span class="kachel-titel">verliehen</span><b>${u.verliehen.length}</b></div><div class="kachel"><span class="kachel-titel">Miete ${esc(heute.slice(0, 4))}</span><b>${esc(formatEuro(u.umsatzJahr))}</b></div></div>
    ${u.ueberfaellig.length ? `<p class="hinweis-band">⏰ ${u.ueberfaellig.map((x) => `${esc(x.w.name)} bei ${esc(x.a.kundeName)} (${x.tage} Tag${x.tage === 1 ? '' : 'e'} drüber)`).join(', ')}</p>` : ''}
    ${offen.length ? `<h2 class="h2">Abrechnen <small>${offen.length}</small></h2><div class="karte" id="leih-offen">${offen.map(({ w, e }) => `<button type="button" class="zeile" data-leih-abr="${esc(w.id)}|${esc(e.id)}"><span class="aufgabe-icon" aria-hidden="true">🧾</span><span class="zeile-main"><span class="zeile-titel">${esc(w.name)} · ${esc(e.kundeName)}</span><span class="zeile-sub">${esc(formatDatum(e.von))} – ${esc(formatDatum(e.zurueck))} · ${e.tage} Tage · ${esc(formatEuro(e.betrag))}${e.schaden ? ' · ⚠ Schaden' : ''}</span></span><span class="pfeil">›</span></button>`).join('')}</div>` : ''}
    <h2 class="h2">Geräte</h2>
    ${u.geraete.length ? `<div class="karte" id="leih-liste">${u.geraete.map(zeile).join('')}</div>` : '<p class="mute">Noch kein Gerät als Leihgerät freigegeben.</p>'}
    ${kandidaten.length ? `<button type="button" class="btn sekundaer block" id="leih-neu" style="margin-top:10px">＋ Gerät als Leihgerät freigeben</button>` : '<p class="mute klein">Geräte legst du unter Lager, Werkzeug & Fahrzeuge an.</p>'}
    <p class="mute klein">${esc(LEIH_HINWEIS)}</p>`;
  view.querySelector('#leih-neu')?.addEventListener('click', () => leihEinstellenSheet(null, kandidaten));
  view.querySelectorAll('[data-leih]').forEach((b) => b.addEventListener('click', () => {
    const w = inventar.find((x) => x.id === b.dataset.leih);
    if (w) leihgeraetSheet(w);
  }));
  view.querySelectorAll('[data-leih-abr]').forEach((b) => b.addEventListener('click', () => {
    const [wid, eid] = b.dataset.leihAbr.split('|');
    const w = inventar.find((x) => x.id === wid);
    const e = (w?.ausleihen || []).find((x) => x.id === eid);
    if (w && e) leihAbrechnenSheet(w, e);
  }));
}

function leihEinstellenSheet(w, kandidaten = []) {
  const s = sheet(`<h3>🔌 ${w ? esc(w.name) : 'Leihgerät freigeben'}</h3>
    <form id="leih-e" class="stack">
      ${w ? '' : `<label class="feld"><span>Gerät</span><select name="id">${kandidaten.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}${x.inventarnummer ? ` (${esc(x.inventarnummer)})` : ''}</option>`).join('')}</select></label>`}
      <div class="reihe"><label class="feld"><span>Miete pro Tag (€ netto)</span><input name="tagespreis" inputmode="decimal" required value="${w?.verleih ? esc(String(w.verleih.tagespreis).replace('.', ',')) : ''}"></label>
        <label class="feld"><span>Kaution (€)</span><input name="kaution" inputmode="decimal" value="${w?.verleih?.kaution ? esc(String(w.verleih.kaution).replace('.', ',')) : ''}"></label></div>
      <div class="reihe"><label class="feld"><span>Wochenmiete (€, optional)</span><input name="wochenpreis" inputmode="decimal" value="${w?.verleih?.wochenpreis ? esc(String(w.verleih.wochenpreis).replace('.', ',')) : ''}"></label>
        <label class="feld"><span>Reinigungspauschale (€)</span><input name="reinigung" inputmode="decimal" value="${w?.verleih?.reinigung ? esc(String(w.verleih.reinigung).replace('.', ',')) : ''}"></label></div>
      <button class="btn block" type="submit">Speichern</button>
      ${w?.verleih?.aktiv && !w.ausleihe ? '<button type="button" class="btn sekundaer block" id="leih-aus">Nicht mehr verleihen</button>' : ''}
    </form>`);
  s.querySelector('#leih-e').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      await inventarAendern(w?.id || d.id, (x) => verleihStaffel(verleihEinstellen(x, { aktiv: true, tagespreis: d.tagespreis, kaution: d.kaution }), { wochenpreis: d.wochenpreis, reinigung: d.reinigung }));
      schliesseSheet(); toast('Gespeichert', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#leih-aus')?.addEventListener('click', async () => {
    await inventarAendern(w.id, (x) => ({ ...x, verleih: { ...x.verleih, aktiv: false } }));
    schliesseSheet(); route({ scroll: window.scrollY });
  });
}

async function leihgeraetSheet(w) {
  const heute = heuteIso();
  const a = w.ausleihe;
  if (a) {
    const s = sheet(`<h3>🏠 ${esc(w.name)}</h3>
      <p class="mute" style="margin-top:-6px">An ${esc(a.kundeName)}${a.projektName ? ` · ${esc(a.projektName)}` : ''} seit ${esc(formatDatum(a.von))}</p>
      <div class="karte"><div class="zeile"><span class="zeile-main"><span class="zeile-sub">Geplante Rückgabe</span><span class="zeile-titel">${esc(formatDatum(a.bis))}${a.bis < heute ? ' ⚠' : ''}</span></span></div>
        <div class="zeile"><span class="zeile-main"><span class="zeile-sub">Miete bis heute</span><span class="zeile-titel">${esc(formatEuro(laufendeMiete(a, heute)))} (${esc(formatEuro(a.tagespreis))}/Tag)</span></span></div>
        ${a.kaution ? `<div class="zeile"><span class="zeile-main"><span class="zeile-sub">Kaution</span><span class="zeile-titel">${esc(formatEuro(a.kaution))}${a.kautionBar ? ' (bar erhalten)' : ''}</span></span></div>` : ''}
        ${a.zustand ? `<div class="zeile"><span class="zeile-main"><span class="zeile-sub">Zustand bei Ausgabe</span><span class="zeile-titel">${esc(a.zustand)}</span></span></div>` : ''}</div>
      <form id="leih-z" class="stack" style="margin-top:12px">
        <label class="feld"><span>Rückgabe am</span><input type="date" name="datum" value="${heute}"></label>
        <label class="feld"><span>Zustand bei Rückgabe</span><input name="zustand" maxlength="300" placeholder="z. B. sauber, funktioniert"></label>
        <fieldset class="stack" id="leih-pruefung" style="border:0;padding:0;margin:0"><legend class="mute klein">Rückgabeprüfung</legend>
          ${RUECKGABE_PUNKTE.map(([k, t]) => `<label class="check"><input type="checkbox" name="${k}" checked> ${esc(t)}</label>`).join('')}</fieldset>
        <label class="check"><input type="checkbox" name="schaden"> Gerät beschädigt / unvollständig</label>
        <div class="reihe"><label class="feld"><span>Mängel</span><input name="maengel" maxlength="300" placeholder="z. B. Leitung angescheuert"></label><label class="feld"><span>Instandsetzung berechnen (€)</span><input name="schadenBetrag" inputmode="decimal"></label></div>
        ${a.kautionBar ? '<label class="check"><input type="checkbox" name="kautionZurueck" checked> Kaution bar zurückgezahlt (Kassenbuch)</label>' : ''}
        <button class="btn block" type="submit">Zurückgenommen</button>
        <p class="mute klein">${esc(KAUTION_HINWEIS)}</p></form>`);
    s.querySelector('#leih-z').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const d = formularDaten(ev.target);
      try {
        const pruefung = rueckgabePruefung({ ...d, schadenBetrag: String(d.schadenBetrag || '').replace(',', '.') }, { datum: d.datum, wer: meinName() });
        const neu = await inventarAendern(w.id, (x) => rueckgabeAbschliessen(zurueckgeben(x, { datum: d.datum, zustand: d.zustand, schaden: !!d.schaden || !!d.maengel, wer: meinName() }), pruefung));
        if (pruefung.sperren) toast('Gerät gesperrt, bis es instand gesetzt und geprüft ist', 'info');
        if (d.kautionZurueck) await kasseBuchen(({ nr, ids, eintraege }) => [kassenBuchung(kautionKasse(w, a, { zurueck: true, datum: d.datum }), { id: ids[0], nr, eintraege, heute, von: meinName(), kleinunternehmer: !!betrieb.kleinunternehmer })]);
        const e = neu.ausleihen.at(-1);
        schliesseSheet();
        toast(`Zurück – ${e.tage} Tage, ${formatEuro(e.betrag)} Miete`, 'ok');
        leihAbrechnenSheet(neu, e);
      } catch (err) { toast(err.message, 'fehler'); }
    });
    return;
  }
  if (mietGesperrt(w)) {
    const g = sheet(`<h3>⛔ ${esc(w.name)}</h3><p class="hinweis-band warn">Gesperrt seit ${esc(formatDatum(w.mietSperre.datum))}: ${esc(w.mietSperre.grund)}</p><p class="mute">${esc(VM_HINWEIS)}</p><button type="button" class="btn block" id="leih-frei">Instand gesetzt und geprüft – freigeben</button>`);
    g.querySelector('#leih-frei').addEventListener('click', async () => { await inventarAendern(w.id, (x) => mietSperreAufheben(x)); schliesseSheet(); route({ scroll: window.scrollY }); });
    return;
  }
  const [kunden, projekte] = await Promise.all([store.list('kunden').catch(() => []), store.list('projekte').catch(() => [])]);
  const namen = kunden.filter((k) => !k._geloescht).map((k) => ({ k, n: `${kundenName(k)}${k.ort ? ` (${k.ort})` : ''}` })).sort((x, y) => x.n.localeCompare(y.n, 'de'));
  const offeneP = projekte.filter((p) => !p._geloescht && !p.rechnung && p.angebot && !['abgelehnt', 'bezahlt'].includes(p.status));
  const s = sheet(`<h3>🔌 ${esc(w.name)} verleihen</h3>
    <form id="leih-v" class="stack">
      <label class="feld"><span>Kunde</span><input name="kunde" list="leih-kunden" required autocomplete="off"><datalist id="leih-kunden">${namen.map((x) => `<option value="${esc(x.n)}">`).join('')}</datalist></label>
      <label class="feld"><span>Auftrag (Miete als Nachtrag, optional)</span><select name="projektId"><option value="">–</option>${offeneP.map((p) => `<option value="${esc(p.id)}" data-kunde="${esc(p.kundeId || '')}">${esc(anzeigeTitel(p))}</option>`).join('')}</select></label>
      <div class="reihe"><label class="feld"><span>Ab</span><input type="date" name="von" value="${heute}"></label><label class="feld"><span>Rückgabe geplant</span><input type="date" name="bis" value="${plusTageIso(heute, 6)}"></label></div>
      <div class="reihe"><label class="feld"><span>Miete/Tag (€)</span><input name="tagespreis" inputmode="decimal" value="${esc(String(w.verleih.tagespreis).replace('.', ','))}"></label><label class="feld"><span>Kaution (€)</span><input name="kaution" inputmode="decimal" value="${esc(String(w.verleih.kaution || '').replace('.', ','))}"></label></div>
      <label class="check"><input type="checkbox" name="kautionBar"> Kaution bar erhalten (Kassenbuch)</label>
      <label class="feld"><span>Zustand / Zubehör</span><input name="zustand" maxlength="300" placeholder="z. B. mit Schlauch 5 m, sauber"></label>
      <button class="btn block" type="submit">Leihschein unterschreiben lassen</button>
      <p class="mute klein">${esc(LEIH_HINWEIS)}</p></form>`);
  const form = s.querySelector('#leih-v');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    const k = namen.find((x) => x.n === d.kunde.trim())?.k || kunden.find((x) => kundenName(x).toLowerCase() === d.kunde.trim().toLowerCase());
    if (!k) { toast('Kunde nicht gefunden – bitte aus der Liste wählen.', 'fehler'); return; }
    const p = offeneP.find((x) => x.id === d.projektId);
    try {
      const probe = verleihen(w, { ...d, kundeId: k.id, kundeName: kundenName(k), projektName: p ? anzeigeTitel(p) : '' }, { id: 'probe', heute });
      const u = await unterschreibenLassen({ titel: `Leihschein ${w.name}`, text: leihscheinText(w, probe.ausleihe, betrieb), name: kundenName(k) });
      if (!u) return;
      const neu = await inventarAendern(w.id, (x) => verleihen(x, { ...d, kundeId: k.id, kundeName: kundenName(k), projektName: p ? anzeigeTitel(p) : '' }, { id: uid(), heute, wer: meinName(), unterschrift: u }));
      if (neu.ausleihe.kautionBar) await kasseBuchen(({ nr, ids, eintraege }) => [kassenBuchung(kautionKasse(neu, neu.ausleihe, { datum: neu.ausleihe.von }), { id: ids[0], nr, eintraege, heute, von: meinName(), kleinunternehmer: !!betrieb.kleinunternehmer })]);
      schliesseSheet();
      toast(`${w.name} an ${kundenName(k)} verliehen`, 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  if (!s.querySelector('#leih-v')) return;
  const knopf = document.createElement('button');
  knopf.type = 'button'; knopf.className = 'btn sekundaer block'; knopf.id = 'leih-preis'; knopf.textContent = 'Preise ändern / nicht mehr verleihen';
  knopf.style.marginTop = '8px';
  s.appendChild(knopf);
  knopf.addEventListener('click', () => leihEinstellenSheet(w));
}

async function leihAbrechnenSheet(w, e) {
  const p = e.projektId ? await store.get('projekte', e.projektId).catch(() => null) : null;
  const nachtragMoeglich = p && p.angebot && !p.rechnung;
  const posListe = mietPositionen(w, e, { neueId: uid });
  const s = sheet(`<h3>🧾 Miete abrechnen</h3>
    <p class="mute" style="margin-top:-6px">${esc(w.name)} · ${esc(e.kundeName)}</p>
    <div class="karte" id="leih-pos">${posListe.map((pos) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(pos.bezeichnung)}</span><span class="zeile-sub">${esc(pos.beschreibung)}</span></span><b>${esc(formatEuro(pos.menge * pos.einzelpreis))}</b></div>`).join('')}</div>
    ${e.schaden ? `<p class="hinweis-band">⚠ Schaden bei Rückgabe: ${esc(e.zustandZurueck || 'siehe Notiz')} – Kosten ggf. zusätzlich berechnen.</p>` : ''}
    ${nachtragMoeglich ? `<button type="button" class="btn block" id="leih-nt">➕ Als Nachtrag in „${esc(anzeigeTitel(p))}“</button><p class="mute klein">Der Nachtrag gilt als beauftragt (Leihschein unterschrieben) und kommt mit der Schlussrechnung.</p>` : '<p class="mute klein">Kein offener Auftrag zugeordnet – Miete bitte über einen Auftrag oder eine Rechnung abrechnen.</p>'}
    <button type="button" class="btn sekundaer block" id="leih-auftrag" style="margin-top:8px">🧾 Mietrechnung als eigener Auftrag (alle offenen Mieten des Kunden)</button>
    <button type="button" class="btn sekundaer block" id="leih-erl" style="margin-top:8px">Als abgerechnet markieren</button>`);
  s.querySelector('#leih-auftrag').addEventListener('click', () => { schliesseSheet(); mietAuftragAnlegen(e.kundeId); });
  s.querySelector('#leih-nt')?.addEventListener('click', async () => {
    try {
      const nid = uid();
      let q = neuerNachtrag(await ladeProjekt(p.id), { id: nid, titel: `Leihgerät ${w.name}`, grund: `Leihschein vom ${formatDatum(e.von)}` });
      q = aendereNachtrag(q, nid, (n) => ({ ...n, positionen: posListe }));
      q = entscheideNachtrag(q, nid, { angenommen: true, unterschrift: e.unterschrift || null });
      await speichereProjekt(q);
      await inventarAendern(w.id, (x) => alsAbgerechnet(x, e.id, { wie: 'nachtrag', heute: heuteIso() }));
      schliesseSheet(); toast('Als Nachtrag übernommen', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#leih-erl').addEventListener('click', async () => {
    await inventarAendern(w.id, (x) => alsAbgerechnet(x, e.id, { wie: 'manuell', heute: heuteIso() }));
    schliesseSheet(); route({ scroll: window.scrollY });
  });
}

export async function renderReservierung() {
  const heute = heuteIso();
  const inventar = (await store.list('inventar').catch(() => [])).filter((x) => !x._geloescht);
  const geraete = inventar.filter(istReservierbar);
  const kandidaten = inventar.filter((w) => w.art === 'werkzeug' && !istReservierbar(w));
  const tage = Array.from({ length: 14 }, (_, i) => plusTageIso(heute, i));
  view.innerHTML = `${kopf({ zurueck: '#/inventar' })}
    <h1 class="h1">📅 Gerätereservierung</h1>
    <p class="mute">Teure Geräte tageweise reservieren – mit Warnung bei Doppelbelegung. Reservierungen stehen in der Plantafel beim Mitarbeiter; Monteure reservieren selbst in der App.</p>
    ${geraete.length ? `<div class="karte res-raster" id="res-raster"><div class="res-kopf"><span></span>${tage.map((t) => `<span class="${t === heute ? 'heute' : ''}">${esc(WOCHENTAG_KURZ[new Date(`${t}T12:00:00`).getDay()])}<br>${esc(t.slice(8, 10))}</span>`).join('')}</div>
      ${geraete.map((w) => `<div class="res-zeile"><button type="button" class="res-name" data-res="${esc(w.id)}">${esc(w.name)}</button>${belegung(w, heute, 14).map((b) => `<span class="res-tag ${b.r ? 'belegt' : ''} ${b.verliehen ? 'verliehen' : ''}" title="${esc(b.r ? `${b.r.mitarbeiterName || 'Büro'}${b.r.projektName ? ` · ${b.r.projektName}` : ''}` : b.verliehen ? 'verliehen' : 'frei')}">${b.r ? esc((b.r.mitarbeiterName || 'B').slice(0, 2)) : b.verliehen ? '🏠' : ''}</span>`).join('')}</div>`).join('')}</div>` : '<p class="mute">Noch kein Gerät zum Reservieren freigegeben.</p>'}
    <div class="reihe" style="margin-top:10px">${geraete.length ? '<button type="button" class="btn" id="res-neu">＋ Reservieren</button>' : ''}${kandidaten.length ? '<button type="button" class="btn sekundaer" id="res-frei">Gerät freigeben …</button>' : ''}</div>
    ${geraete.some((w) => (w.reservierungen || []).some((r) => r.bis >= heute)) ? `<h2 class="h2">Anstehend</h2><div class="karte" id="res-liste">${geraete.flatMap((w) => (w.reservierungen || []).filter((r) => r.bis >= heute).map((r) => ({ w, r }))).sort((a, b) => a.r.von.localeCompare(b.r.von)).map(({ w, r }) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(w.name)} · ${esc(r.mitarbeiterName || 'Büro')}</span><span class="zeile-sub">${esc(formatDatum(r.von))}${r.bis !== r.von ? ` – ${esc(formatDatum(r.bis))}` : ''}${r.projektName ? ` · ${esc(r.projektName)}` : ''}${r.quelle === 'team' ? ' · aus der App' : ''}</span></span><button type="button" class="btn sekundaer klein" data-res-weg="${esc(w.id)}|${esc(r.id)}">Stornieren</button></div>`).join('')}</div>` : ''}`;
  view.querySelector('#res-neu')?.addEventListener('click', () => reservierungSheet(geraete));
  view.querySelectorAll('[data-res]').forEach((b) => b.addEventListener('click', () => reservierungSheet(geraete, b.dataset.res)));
  view.querySelector('#res-frei')?.addEventListener('click', () => {
    const s = sheet(`<h3>Gerät zum Reservieren freigeben</h3><form id="res-ff" class="stack"><label class="feld"><span>Gerät</span><select name="id">${kandidaten.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label><button class="btn block" type="submit">Freigeben</button></form>`);
    s.querySelector('#res-ff').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      await inventarAendern(formularDaten(ev.target).id, (x) => ({ ...x, reservierbar: true }));
      await spiegleAlleReservierungen();
      schliesseSheet(); route();
    });
  });
  view.querySelectorAll('[data-res-weg]').forEach((b) => b.addEventListener('click', async () => {
    const [wid, rid] = b.dataset.resWeg.split('|');
    if (!window.confirm('Reservierung stornieren?')) return;
    const w = geraete.find((x) => x.id === wid);
    const r = (w?.reservierungen || []).find((x) => x.id === rid);
    await inventarAendern(wid, (x) => stornieren(x, rid));
    await spiegleAlleReservierungen();
    if (r?.mitarbeiterId && teamZugangMoeglich()) pushMelde('einplanung', { titel: `📅 Reservierung storniert: ${w.name}`, text: `${formatDatum(r.von)}${r.bis !== r.von ? ` – ${formatDatum(r.bis)}` : ''}`, url: '#/reservieren', mitarbeiterIds: [r.mitarbeiterId] });
    route({ scroll: window.scrollY });
  }));
}

async function reservierungSheet(geraete, geraetId = '') {
  const heute = heuteIso();
  const ma = (await tafel.mitarbeiter().catch(() => [])).filter((m) => !m.ausgeschieden);
  const s = sheet(`<h3>📅 Gerät reservieren</h3>
    <form id="res-f" class="stack">
      <label class="feld"><span>Gerät</span><select name="geraetId">${geraete.map((w) => `<option value="${esc(w.id)}" ${w.id === geraetId ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label>
      <div class="reihe"><label class="feld"><span>Von</span><input type="date" name="von" value="${heute}" required></label><label class="feld"><span>Bis</span><input type="date" name="bis" value="${heute}"></label></div>
      <label class="feld"><span>Für</span><select name="maId"><option value="">Büro / allgemein</option>${ma.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select></label>
      <label class="feld"><span>Notiz / Baustelle</span><input name="notiz" maxlength="200"></label>
      <p class="mute klein" id="res-konflikt"></p>
      <button class="btn block" type="submit">Reservieren</button>
      ${geraetId ? '<button type="button" class="btn sekundaer block" id="res-sperr">Nicht mehr reservierbar</button>' : ''}</form>`);
  const form = s.querySelector('#res-f');
  const pruefe = () => {
    const w = geraete.find((x) => x.id === form.geraetId.value);
    const el = s.querySelector('#res-konflikt');
    try {
      const r = reservierungAusEingabe(formularDaten(form), { heute });
      const k = w ? konflikte(w, r) : [];
      el.textContent = k.length ? `⚠ ${k.map((x) => x.text).join(', ')}` : '✓ frei';
    } catch (err) { el.textContent = err.message; }
  };
  form.addEventListener('change', pruefe);
  pruefe();
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    const m = ma.find((x) => x.id === d.maId);
    try {
      const r = reservierungAusEingabe(d, { heute });
      await inventarAendern(d.geraetId, (x) => aufraeumen(reservieren(x, r, { id: uid(), mitarbeiterId: m?.id || '', mitarbeiterName: m?.name || '', wer: meinName() }), heute));
      await spiegleAlleReservierungen();
      const w = geraete.find((x) => x.id === d.geraetId);
      if (m && teamZugangMoeglich()) pushMelde('einplanung', { titel: `📅 Für dich reserviert: ${w?.name || 'Gerät'}`, text: `${formatDatum(r.von)}${r.bis !== r.von ? ` – ${formatDatum(r.bis)}` : ''}`, url: '#/reservieren', mitarbeiterIds: [m.id] });
      schliesseSheet(); toast('Reserviert', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
  s.querySelector('#res-sperr')?.addEventListener('click', async () => {
    await inventarAendern(geraetId, (x) => ({ ...x, reservierbar: false }));
    await spiegleAlleReservierungen();
    schliesseSheet(); route();
  });
}

export async function renderInventurOrt(ort) {
  const inventar = await store.list('inventar').catch(() => []);
  let inv = inventurListe().find((i) => i.status === 'offen');
  const o = inv?.orte.find((x) => x.id === ort);
  if (!inv || !o) { plattform.ersetze('#/inventur'); return; }
  let filter = '';
  let kette = Promise.resolve();
  const zeichne = () => {
    const liste = zaehlListe(inventar, inv, ort).filter((x) => !filter || normalisiereSuche(`${x.name} ${x.nr} ${x.lagerort}`).includes(normalisiereSuche(filter)));
    view.querySelector('#io-liste').innerHTML = liste.map((x) => `<div class="zeile io-zeile"><span class="zeile-main"><span class="zeile-titel">${esc(x.name)}</span><span class="zeile-sub">${esc([x.nr, x.lagerort, `laut App ${formatMenge(x.soll)} ${x.einheit}`].filter(Boolean).join(' · '))}</span></span><input class="eingabe io-menge ${x.gezaehlt ? 'gezaehlt' : ''}" data-art="${esc(x.artikelId)}" inputmode="decimal" value="${x.gezaehlt ? esc(formatMenge(x.ist)) : ''}" placeholder="${esc(x.einheit)}" aria-label="Menge ${esc(x.name)}"></div>`).join('') || '<p class="mute" style="padding:12px">Nichts gefunden.</p>';
    const z = zaehlListe(inventar, inv, ort);
    view.querySelector('#io-stand').textContent = `${z.filter((x) => x.gezaehlt).length} von ${z.length} gezählt`;
    view.querySelectorAll('.io-menge').forEach((el) => el.addEventListener('change', () => {
      const wert = el.value.trim();
      kette = kette.then(async () => {
        inv = zaehlen(inv, { artikelId: el.dataset.art, ort, menge: wert, wer: meinName() });
        await speichereInventur(inv);
        el.classList.toggle('gezaehlt', wert !== '');
        const z2 = zaehlListe(inventar, inv, ort);
        view.querySelector('#io-stand').textContent = `${z2.filter((x) => x.gezaehlt).length} von ${z2.length} gezählt`;
      }).catch((err) => toast(err.message, 'fehler'));
    }));
  };
  view.innerHTML = `${kopf({ zurueck: '#/inventur' })}
    <h1 class="h1">${ort === 'lager' ? '🏬' : '🚐'} ${esc(o.name)}</h1>
    <p class="mute" style="margin-top:-12px">Inventur zum ${esc(formatDatum(inv.stichtag))} · <span id="io-stand"></span></p>
    <input class="eingabe" id="io-suche" type="search" placeholder="Suchen: Bezeichnung, Nr., Lagerplatz …" style="margin-bottom:10px">
    <div class="karte" id="io-liste"></div>
    <p class="mute klein">Gezählte Menge eintragen; leer lassen = nicht gezählt. Wird sofort gespeichert.</p>`;
  view.querySelector('#io-suche').addEventListener('input', (e) => { filter = e.target.value; zeichne(); });
  zeichne();
}

export async function renderBonus() {
  const heute = heuteIso();
  const st = renderBonus.stand ||= { jahr: Number(heute.slice(0, 4)) };
  const [lieferanten, belege] = await Promise.all([store.list('lieferanten').catch(() => []), store.list('belege').catch(() => [])]);
  const liste = bonusUebersicht({ lieferanten, belege, jahr: st.jahr, heute });
  const ohne = lieferanten.filter((l) => !l._geloescht && !liste.some((x) => x.lieferant.id === l.id));
  const jahre = [Number(heute.slice(0, 4)), Number(heute.slice(0, 4)) - 1];
  const prozent = (n) => `${String(n).replace('.', ',')} %`;
  view.innerHTML = `${kopf({ zurueck: '#/' })}
    <h1 class="h1">🏷 Großhändler-Bonus</h1>
    <p class="mute">Einkaufsvolumen je Großhändler aus den Eingangsrechnungen, Bonusstaffel, was zur nächsten Stufe fehlt und Hochrechnung aufs Jahr. Im neuen Jahr erinnert die App, den Bonus anzufordern.</p>
    <div class="segment" role="radiogroup" aria-label="Jahr">${jahre.map((j) => `<label><input type="radio" name="jahr" value="${j}" ${j === st.jahr ? 'checked' : ''}><span>${j}</span></label>`).join('')}</div>
    <div id="bo-liste" style="margin-top:12px">${liste.map((x) => {
      const s = x.stand;
      const max = x.staffel.length ? Math.max(x.staffel.at(-1).ab, x.netto) : x.netto || 1;
      return `<div class="karte bo-karte" data-lief="${esc(x.lieferant.id)}" style="padding:12px;margin-bottom:10px">
        <div class="bo-kopf"><b>${esc(x.lieferant.name)}</b><span>${esc(formatEuro(x.netto))} netto · ${x.anzahl} Rechnungen</span></div>
        ${x.staffel.length ? `<div class="bo-balken"><span style="width:${Math.min(100, Math.round(x.netto / max * 100))}%"></span>${x.staffel.map((t) => `<i style="left:${Math.round(t.ab / max * 100)}%" title="${esc(formatEuro(t.ab))}: ${esc(prozent(t.prozent))}"></i>`).join('')}</div>
        <p class="klein" style="margin:6px 0 0">${s.stufe >= 0 ? `Stufe ${prozent(s.prozent)} erreicht → Bonus ca. <b>${esc(formatEuro(s.bonus))}</b>` : 'Noch keine Bonusstufe erreicht'}${s.naechste ? ` · noch <b>${esc(formatEuro(s.naechste.fehlt))}</b> bis ${prozent(s.naechste.prozent)}` : ''}</p>
        ${st.jahr === Number(heute.slice(0, 4)) && s.anteil < 1 ? `<p class="mute klein" style="margin:2px 0 0">Hochrechnung aufs Jahr: ${esc(formatEuro(s.hochrechnung))}${s.hochrechnungStufe > s.stufe ? ` → ${prozent(x.staffel[s.hochrechnungStufe].prozent)}` : ''}</p>` : ''}
        ${st.jahr < Number(heute.slice(0, 4)) && s.bonus > 0 ? (x.angefordert ? `<p class="mute klein">✓ Angefordert am ${esc(formatDatum(x.angefordert))}</p>` : '<button type="button" class="btn sekundaer block" data-anfordern style="margin-top:8px">✉️ Bonus anfordern</button>') : ''}`
        : '<p class="mute klein" style="margin:6px 0 0">Keine Bonusstaffel hinterlegt.</p>'}
        <button type="button" class="link-btn" data-staffel>Staffel bearbeiten</button>
      </div>`;
    }).join('') || '<p class="mute">Noch keine Eingangsrechnungen von Lieferanten in diesem Jahr.</p>'}</div>
    ${ohne.length ? `<h2 class="h2">Weitere Lieferanten</h2><div class="karte">${ohne.map((l) => `<button type="button" class="zeile" data-neu-staffel="${esc(l.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(l.name)}</span><span class="zeile-sub">kein Umsatz in ${st.jahr}</span></span><span class="btn klein">Staffel</span></button>`).join('')}</div>` : ''}
    <p class="mute klein">${esc(BONUS_HINWEIS)}</p>`;
  view.querySelectorAll('[name="jahr"]').forEach((r) => r.addEventListener('change', () => { st.jahr = Number(r.value); route(); }));
  const lief = (id) => lieferanten.find((l) => l.id === id);
  view.querySelectorAll('[data-staffel]').forEach((b) => b.addEventListener('click', () => bonusSheet(lief(b.closest('[data-lief]').dataset.lief))));
  view.querySelectorAll('[data-neu-staffel]').forEach((b) => b.addEventListener('click', () => bonusSheet(lief(b.dataset.neuStaffel))));
  view.querySelectorAll('[data-anfordern]').forEach((b) => b.addEventListener('click', async () => {
    const x = liste.find((y) => y.lieferant.id === b.closest('[data-lief]').dataset.lief);
    const t = bonusAnforderungText({ lieferant: x.lieferant, jahr: st.jahr, netto: x.netto, prozent: x.stand.prozent, bonus: x.stand.bonus, betrieb });
    const an = x.lieferant.bonusEmail || x.lieferant.bestellEmail || '';
    location.href = `mailto:${encodeURIComponent(an)}?subject=${encodeURIComponent(t.betreff)}&body=${encodeURIComponent(t.text)}`;
    await store.put('lieferanten', { ...x.lieferant, bonusAngefordert: { ...(x.lieferant.bonusAngefordert || {}), [st.jahr]: heute } });
    setTimeout(() => route({ scroll: window.scrollY }), 300);
  }));
}

function bonusSheet(l) {
  if (!l) return;
  const staffel = [...(l.bonusStaffel || []), {}, {}].slice(0, Math.max(3, (l.bonusStaffel || []).length + 1));
  const s = sheet(`<h3>🏷 Bonusstaffel ${esc(l.name)}</h3>
    <form id="bs-f" class="stack">
      ${staffel.map((t, i) => `<div class="reihe"><label class="feld"><span>ab Umsatz (€ netto)</span><input name="ab${i}" inputmode="decimal" value="${t.ab ? esc(String(t.ab).replace('.', ',')) : ''}"></label><label class="feld"><span>Bonus (%)</span><input name="pr${i}" inputmode="decimal" value="${t.prozent ? esc(String(t.prozent).replace('.', ',')) : ''}"></label></div>`).join('')}
      <label class="feld"><span>Weitere Namen auf den Rechnungen (Komma)</span><input name="namen" value="${esc((l.bonusNamen || []).join(', '))}" placeholder="z. B. Niederlassung Essen"></label>
      <label class="feld"><span>E-Mail für die Bonusabrechnung</span><input name="email" type="email" value="${esc(l.bonusEmail || '')}" placeholder="${esc(l.bestellEmail || '')}"></label>
      <button class="btn block" type="submit">Speichern</button>
      <p class="mute klein">Die Stufe gilt für den ganzen Jahresumsatz (z. B. ab 50.000 € → 1,5 % auf alles).</p>
    </form>`);
  s.querySelector('#bs-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      const st = staffelAusEingabe(staffel.map((_, i) => ({ ab: d[`ab${i}`], prozent: d[`pr${i}`] })));
      const aktuell = (await store.get('lieferanten', l.id)) || l;
      await store.put('lieferanten', { ...aktuell, bonusStaffel: st, bonusNamen: String(d.namen || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 5), bonusEmail: String(d.email || '').trim().slice(0, 120) });
      schliesseSheet(); toast('Gespeichert', 'ok'); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderLieferantenbewertung() {
  const b = await ladeLieferantenBewertung();
  const pz = (x) => (x === null || x === undefined ? '–' : `${formatMenge(x)} %`);
  const bester = besterLieferant(b);
  view.innerHTML = `${kopf({ zurueck: '#/profil/material' })}
    <h1 class="h1">⭐ Lieferantenbewertung</h1>
    <p class="mute">Aus deinen Daten der letzten 12 Monate: Liefertreue (Liefertermin gegen Wareneingang), Lieferzeit, Retouren, Abweichungen in der Rechnungsprüfung und Preisniveau aus Preisanfragen. Punkte 0–100, A ab 80, B ab 60.</p>
    ${bester ? `<p class="hinweis-band">💡 Vorschlag für neue Bestellungen: <b>${esc(bester.name)}</b> (${bester.punkte} Punkte)</p>` : ''}
    ${b.length ? `<div class="karte" id="lb-liste">${b.map((x) => `<div class="zeile lb-zeile">
      <span class="lb-punkte lb-${x.note || 'x'}">${x.punkte ?? '–'}</span>
      <span class="zeile-main"><span class="zeile-titel">${esc(x.name)}</span>
        <span class="zeile-sub">${x.bestellungen} Bestellung${x.bestellungen === 1 ? '' : 'en'} · pünktlich ${pz(x.liefertreue)}${x.schnittLieferzeit !== null ? ` · Ø ${esc(formatMenge(x.schnittLieferzeit))} Tage` : ''}${x.bestpreisQuote !== null ? ` · Bestpreis ${pz(x.bestpreisQuote)}` : ''}</span>
        ${x.hinweise.length ? `<span class="zeile-sub">${esc(x.hinweise.join(' · '))}</span>` : ''}</span></div>`).join('')}</div>` : '<p class="leer">Noch keine Bestellungen oder Eingangsrechnungen in den letzten 12 Monaten.</p>'}
    ${b.length ? '<div class="reihe" style="margin-top:10px"><button type="button" class="btn sekundaer" id="lb-csv">CSV</button></div>' : ''}
    <p class="mute klein">Ohne genug Daten (weniger als zwei Kennzahlen) gibt es keine Punkte. Gewichte: Liefertreue 35, Rechnungen 20, Lieferzeit 15, Retouren 15, Preis 15.</p>`;
  view.querySelector('#lb-csv')?.addEventListener('click', () => plattform.speichere(new Blob([bewertungCsv(b)], { type: 'text/csv;charset=utf-8' }), `Lieferantenbewertung_${heuteIso()}.csv`));
}

export async function renderPfand() {
  // Lazy Loading (Runde 36)
  const { PFAND_ARTEN, PFAND_ORTE, pfandAusEingabe, pfandUebersicht, pfandSpeichern, pfandLoeschen, pfandZurueck } = await import('../pfand.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const [lieferanten, projekte] = await Promise.all([store.list('lieferanten').catch(() => []), store.list('projekte')]);
  const u = pfandUebersicht(lieferanten, heute);
  const offen = u.zeilen.filter((z) => z.status !== 'erledigt');
  const e = (x) => esc(formatEuro(x));
  const statusText = (z) => (z.status === 'unterwegs' ? `seit ${z.seit} Tagen${z.erinnern ? ' – zurückgeben!' : ''}` : z.status === 'zurueck' ? `zurück seit ${z.seit} T., Gutschrift ${z.gutschriftFehlt ? 'fehlt' : 'abwarten'}` : z.differenz > 0 ? `Gutschrift ${formatEuro(z.differenz)} zu wenig` : 'erledigt');
  view.innerHTML = `${kopf({ zurueck: '#/profil/material' })}
    <h1 class="h1">🧵 Kabeltrommeln & Pfand</h1>
    <p class="mute">Trommeln, Paletten und Gitterboxen mit Pfand je Großhändler. Nach ${60} Tagen erinnert die App an die Rückgabe, nach der Rückgabe an die Gutschrift.</p>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">Gebundenes Pfand</span><b id="pf-gebunden">${e(u.gebunden)}</b><small class="mute">${offen.length} Stück</small></div>
      <div class="kachel"><span class="kachel-titel">Zurückgeben</span><b class="${u.zurueckgeben.length ? 'rot' : ''}">${u.zurueckgeben.length}</b><small class="mute">länger als 60 Tage</small></div>
      <div class="kachel"><span class="kachel-titel">Gutschrift fehlt</span><b class="${u.gutschriftFehlt.length ? 'rot' : ''}">${u.gutschriftFehlt.length}</b><small class="mute">${u.differenzen.length ? `${u.differenzen.length} mit Differenz` : 'über 30 Tage nach Rückgabe'}</small></div></div>
    ${u.jeLieferant.length ? `<div class="label" style="margin-top:12px">Je Großhändler</div><div class="karte">${u.jeLieferant.map((x) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(x.lieferant.name)}</span><span class="zeile-sub">${x.anzahl} Stück offen</span></span><b>${e(x.betrag)}</b><button type="button" class="btn klein sekundaer" data-pf-rueck="${esc(x.lieferant.id)}">Rückgabe buchen</button></div>`).join('')}</div>` : ''}
    <div class="label" style="margin-top:12px">Alle Einträge</div>
    <div class="karte" id="pf-liste">${u.zeilen.map((z) => `<button type="button" class="zeile" data-pf="${esc(z.l.id)}|${esc(z.e.id)}"><span class="aufgabe-icon" aria-hidden="true">${PFAND_ARTEN[z.e.art].icon}</span><span class="zeile-main"><span class="zeile-titel">${esc(PFAND_ARTEN[z.e.art].titel)}${z.e.nummer ? ` ${esc(z.e.nummer)}` : ''} · ${esc(z.l.name)}</span><span class="zeile-sub">${esc([PFAND_ORTE[z.e.ort], z.e.projektName, `erhalten ${formatDatum(z.e.erhaltenAm)}`, statusText(z)].filter(Boolean).join(' · '))}</span></span><b class="${z.erinnern || z.gutschriftFehlt || z.differenz > 0 ? 'rot' : ''}">${e(z.e.betrag)}</b></button>`).join('') || '<p class="mute" style="padding:12px">Noch nichts erfasst.</p>'}</div>
    <button type="button" class="btn block" id="pf-neu" style="margin-top:12px" ${lieferanten.filter((l) => !l._geloescht).length ? '' : 'disabled'}>＋ Trommel / Pfand erfassen</button>
    ${lieferanten.filter((l) => !l._geloescht).length ? '' : '<p class="mute klein">Zuerst unter <a href="#/grosshandel">Großhandel</a> einen Lieferanten anlegen.</p>'}`;
  const aktive = (projekte || []).filter((p) => !p._geloescht && p.status === 'angenommen' && !p.rechnung);
  const bearbeite = (l, alt = null) => {
    const x = alt || { art: 'trommel', ort: 'lager', erhaltenAm: heute };
    const s = sheet(`<h3>${alt ? 'Pfand bearbeiten' : 'Trommel / Pfand erfassen'}</h3>
      <form id="pff" class="stack">
        ${alt ? `<input type="hidden" name="lieferantId" value="${esc(l.id)}">` : `<label class="feld"><span>Großhändler</span><select name="lieferantId">${lieferanten.filter((y) => !y._geloescht).map((y) => `<option value="${esc(y.id)}">${esc(y.name)}</option>`).join('')}</select></label>`}
        <div class="reihe"><label class="feld"><span>Art</span><select name="art">${Object.entries(PFAND_ARTEN).map(([k, v]) => `<option value="${k}" ${x.art === k ? 'selected' : ''}>${v.titel}</option>`).join('')}</select></label>
          <label class="feld"><span>Nummer / Größe</span><input name="nummer" value="${esc(x.nummer || '')}" maxlength="40" placeholder="z. B. T-1234, Gr. 8"></label>
          <label class="feld"><span>Pfand €</span><input name="betrag" inputmode="decimal" value="${esc(x.betrag === undefined ? '' : zahlText(x.betrag))}" required></label></div>
        <div class="reihe"><label class="feld"><span>Erhalten am</span><input type="date" name="erhaltenAm" value="${esc(x.erhaltenAm || heute)}"></label>
          <label class="feld"><span>Wo?</span><select name="ort">${Object.entries(PFAND_ORTE).map(([k, v]) => `<option value="${k}" ${x.ort === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="feld"><span>Baustelle (optional)</span><select name="projektId"><option value="">–</option>${aktive.map((p) => `<option value="${esc(p.id)}" ${x.projektId === p.id ? 'selected' : ''}>${esc(anzeigeTitel(p))}</option>`).join('')}</select></label></div>
        ${alt ? `<div class="reihe"><label class="feld"><span>Zurückgegeben am</span><input type="date" name="zurueckAm" value="${esc(x.zurueckAm || '')}"></label>
          <label class="feld"><span>Gutschrift am</span><input type="date" name="gutschriftAm" value="${esc(x.gutschriftAm || '')}"></label>
          <label class="feld"><span>Gutschrift €</span><input name="gutschriftBetrag" inputmode="decimal" value="${esc(x.gutschriftBetrag === null || x.gutschriftBetrag === undefined ? '' : zahlText(x.gutschriftBetrag))}"></label></div>` : ''}
        <label class="feld"><span>Notiz</span><input name="notiz" value="${esc(x.notiz || '')}" maxlength="200"></label>
        <div class="reihe"><button class="btn" type="submit">Speichern</button>${alt ? '<button class="btn sekundaer gefahr" type="button" id="pf-loeschen">Löschen</button>' : ''}</div>
      </form>`);
    s.querySelector('#pff').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const d = formularDaten(ev.target);
        const ll = await store.get('lieferanten', d.lieferantId || l.id);
        const pr = aktive.find((p) => p.id === d.projektId);
        const neu = pfandAusEingabe({ ...d, projektName: pr ? anzeigeTitel(pr) : '' }, { id: uid(), alt: alt || {}, heute });
        await store.put('lieferanten', pfandSpeichern(ll, neu));
        schliesseSheet(); route();
      } catch (err) { toast(err.message, 'fehler'); }
    });
    s.querySelector('#pf-loeschen')?.addEventListener('click', async () => {
      if (!(await bestaetigen('Eintrag löschen?', { ja: 'Löschen', gefahr: true }))) return;
      await store.put('lieferanten', pfandLoeschen(await store.get('lieferanten', l.id), alt.id)); route();
    });
  };
  view.querySelector('#pf-neu').addEventListener('click', () => bearbeite(lieferanten.find((l) => !l._geloescht)));
  view.querySelectorAll('[data-pf]').forEach((b) => b.addEventListener('click', () => { const [lid, eid] = b.dataset.pf.split('|'); const l = lieferanten.find((x) => x.id === lid); bearbeite(l, (l.pfand || []).find((x) => x.id === eid)); }));
  view.querySelectorAll('[data-pf-rueck]').forEach((b) => b.addEventListener('click', () => {
    const l = lieferanten.find((x) => x.id === b.dataset.pfRueck);
    const liste = (l.pfand || []).filter((x) => !x.zurueckAm);
    const s = sheet(`<h3>Rückgabe an ${esc(l.name)}</h3><form id="pfr" class="stack"><label class="feld"><span>Zurückgegeben am</span><input type="date" name="am" value="${heute}"></label>
      <div class="karte">${liste.map((x) => `<label class="zeile"><input type="checkbox" name="id_${esc(x.id)}" checked><span class="zeile-main"><span class="zeile-titel">${esc(PFAND_ARTEN[x.art].titel)} ${esc(x.nummer || '')}</span><span class="zeile-sub">${esc(formatEuro(x.betrag))} · seit ${esc(formatDatum(x.erhaltenAm))}</span></span></label>`).join('')}</div>
      <button class="btn block" type="submit">Rückgabe buchen</button></form>`);
    s.querySelector('#pfr').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const d = formularDaten(ev.target);
      const ids = liste.filter((x) => d[`id_${x.id}`]).map((x) => x.id);
      await store.put('lieferanten', pfandZurueck(await store.get('lieferanten', l.id), ids, { am: d.am || heute }));
      toast(`${ids.length} zurückgebucht – Gutschrift im Blick behalten`, 'ok'); schliesseSheet(); route();
    });
  }));
}

export async function renderMietgeraete() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const projekte = await store.list('projekte');
  const u = mietUebersicht(projekte, heute);
  const e = (x) => esc(formatEuro(x));
  const ST = { ueberzogen: ['rot', 'überzogen'], laeuft: ['', 'läuft'], geplant: ['grau', 'geplant'], zurueck: ['gruen', 'zurück'] };
  const aktive = projekte.filter((p) => !p._geloescht && !p.archiviert && p.status === 'angenommen');
  view.innerHTML = `${kopf({ zurueck: '#/profil/material' })}
    <h1 class="h1">🏗 Mietgeräte vom Verleih</h1>
    <p class="mute">Gemietete Hebebühnen, Kernbohrgeräte, Bautrockner … je Auftrag. Die Mietkosten laufen ins Auftrags-Cockpit (Fremdkosten); zwei Tage vor Mietende erinnert die Startseite an die Rückgabe.</p>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">Laufend</span><b id="mg-laufend">${u.laufend}</b></div>
      <div class="kachel"><span class="kachel-titel">Kosten bisher</span><b id="mg-kosten">${e(u.kostenLaufend)}</b><small class="mute">laufende Mieten</small></div>
      <div class="kachel"><span class="kachel-titel">Überzogen</span><b class="${u.ueberzogen ? 'rot' : ''}">${u.ueberzogen}</b></div></div>
    <div class="label" style="margin-top:12px">Alle Mieten</div>
    <div class="karte" id="mg-liste">${u.zeilen.map((z) => `<button type="button" class="zeile" data-mg="${esc(z.p.id)}"><span class="aufgabe-icon" aria-hidden="true">🏗</span><span class="zeile-main"><span class="zeile-titel">${esc(z.m.geraet)}${z.m.verleiher ? ` · ${esc(z.m.verleiher)}` : ''}</span><span class="zeile-sub">${esc(anzeigeTitel(z.p))} · ${esc(formatDatum(z.m.beginn))}–${esc(formatDatum(z.m.zurueckAm || z.m.ende))} · ${z.k.tageIst} Tage · ${e(z.k.ist)}${z.k.ist !== z.k.gesamt ? ` (bis Ende ${e(z.k.gesamt)})` : ''}</span></span><span class="marke ${ST[z.status][0]}">${ST[z.status][1]}</span></button>`).join('') || '<p class="mute" style="padding:12px">Noch keine Mietgeräte.</p>'}</div>
    <label class="feld" style="margin-top:12px"><span>Mietgerät für Auftrag erfassen</span><select id="mg-projekt"><option value="">Auftrag wählen …</option>${aktive.map((p) => `<option value="${esc(p.id)}">${esc(anzeigeTitel(p))}</option>`).join('')}</select></label>`;
  view.querySelectorAll('[data-mg]').forEach((b) => b.addEventListener('click', () => mietgeraeteSheet(b.dataset.mg)));
  view.querySelector('#mg-projekt').addEventListener('change', (ev) => { if (ev.target.value) mietgeraeteSheet(ev.target.value, { neu: true }); });
}

export async function renderWerkzeugkosten() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const st = renderWerkzeugkosten.stand ||= { jahr: Number(heute.slice(0, 4)) };
  const inventar = (await store.list('inventar').catch(() => [])).filter((x) => !x._geloescht);
  const werkzeuge = inventar.filter((x) => x.art === 'werkzeug' && !x.ausgemustert);
  const satz = Number(betrieb.ausfallTagessatz) || 0;
  const rang = werkzeugRangliste(werkzeuge, { jahr: st.jahr, ausfallTagessatz: satz, heute });
  const e = (x) => esc(formatEuro(x));
  view.innerHTML = `${kopf({ zurueck: '#/profil/material' })}
    <h1 class="h1">🔧 Werkzeug: Reparieren oder ersetzen?</h1>
    <p class="mute">Reparaturen, Prüfungen, Ersatzteile und Ausfalltage je Gerät erfassen. Bei einem Kostenvoranschlag vergleicht die App mit Neupreis, Alter und den Kosten der letzten 24 Monate und empfiehlt Reparieren oder Ersetzen.</p>
    <div class="reihe"><label class="feld"><span>Was kostet ein Ausfalltag? (Miete/Stillstand €)</span><input id="wk-satz" inputmode="decimal" value="${esc(satz ? zahlText(satz) : '')}" placeholder="z. B. 35"></label></div>
    <div class="segment" role="radiogroup" aria-label="Jahr" style="margin-top:6px">${[st.jahr - 1, st.jahr].map((y) => `<label><input type="radio" name="wk-jahr" value="${y}" ${st.jahr === y ? 'checked' : ''}><span>${y}</span></label>`).join('')}</div>
    <div class="label" style="margin-top:12px">Teuerste Geräte ${st.jahr}</div>
    <div class="karte" id="wk-rang">${rang.slice(0, 15).map((x, i) => `<button type="button" class="zeile" data-wk="${esc(x.w.id)}"><span class="aufgabe-icon" aria-hidden="true">${i + 1}.</span><span class="zeile-main"><span class="zeile-titel">${esc(x.w.name)}</span><span class="zeile-sub">${x.eintraege} Einträge · ${e(x.kosten)}${x.tage ? ` · ${x.tage} Ausfalltage` : ''}${x.quote !== null ? ` · ${x.quote} % vom Neupreis` : ''}</span></span><b>${e(x.gesamt)}</b></button>`).join('') || '<p class="mute" style="padding:12px">Noch keine Kosten in diesem Jahr.</p>'}</div>
    <label class="feld" style="margin-top:12px"><span>Gerät wählen</span><select id="wk-geraet"><option value="">Werkzeug / Gerät …</option>${werkzeuge.sort((a, b) => String(a.name).localeCompare(String(b.name))).map((w) => `<option value="${esc(w.id)}">${esc(w.name)}${w.inventarnummer ? ` (${esc(w.inventarnummer)})` : ''}</option>`).join('')}</select></label>`;
  view.querySelectorAll('[name="wk-jahr"]').forEach((r) => r.addEventListener('change', () => { st.jahr = Number(r.value); route(); }));
  view.querySelector('#wk-satz').addEventListener('change', async (ev) => { await speichereBetrieb({ ausfallTagessatz: Math.max(0, Number(String(ev.target.value).replace(',', '.')) || 0) }); route({ scroll: window.scrollY }); });
  view.querySelectorAll('[data-wk]').forEach((b) => b.addEventListener('click', () => werkzeugKostenSheet(b.dataset.wk)));
  view.querySelector('#wk-geraet').addEventListener('change', (ev) => { if (ev.target.value) werkzeugKostenSheet(ev.target.value); });
}

async function werkzeugKostenSheet(id) {
  const w = await store.get('inventar', id);
  if (!w) return;
  const heute = heuteIso();
  const satz = Number(betrieb.ausfallTagessatz) || 0;
  const b = werkzeugBilanz(w, { heute, ausfallTagessatz: satz });
  const e = (x) => esc(formatEuro(x));
  const s = sheet(`<h3>🔧 ${esc(w.name)}</h3>
    <p class="mute" style="margin-top:-6px">${[w.hersteller, w.inventarnummer, w.kaufdatum ? `gekauft ${formatDatum(w.kaufdatum)}` : '', w.kaufpreis ? `für ${formatEuro(w.kaufpreis)}` : ''].filter(Boolean).map(esc).join(' · ')}</p>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">Kosten gesamt</span><b>${e(b.kosten)}</b><small class="mute">${b.ausfallTage} Ausfalltage</small></div>
      <div class="kachel"><span class="kachel-titel">Letzte 24 Monate</span><b id="wk-24">${e(b.kosten24 + b.ausfall24)}</b><small class="mute">${b.quote24 !== null ? `${b.quote24} % vom Neupreis` : 'Neupreis fehlt'}</small></div></div>
    <label class="feld"><span>Neupreis (Wiederbeschaffung) €</span><input id="wk-neupreis" inputmode="decimal" value="${esc(w.neupreis ? zahlText(w.neupreis) : '')}" placeholder="${esc(w.kaufpreis ? zahlText(w.kaufpreis) : '')}"></label>
    <div class="label">Kostenvoranschlag prüfen</div>
    <div class="reihe"><label class="feld"><span>Reparatur netto €</span><input id="wk-angebot" inputmode="decimal"></label><label class="feld"><span>Ausfalltage</span><input id="wk-tage" inputmode="numeric"></label></div>
    <div id="wk-empfehlung"></div>
    <div class="label" style="margin-top:10px">Kosten & Ausfälle</div>
    <div class="karte">${(w.werkzeugkosten || []).slice().reverse().map((x) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(WK_ARTEN[x.art])} · ${e(x.betrag)}</span><span class="zeile-sub">${esc(formatDatum(x.datum))}${x.ausfallTage ? ` · ${x.ausfallTage} Tage Ausfall` : ''}${x.notiz ? ` · ${esc(x.notiz)}` : ''}</span></span></div>`).join('') || '<p class="mute" style="padding:12px">Noch nichts erfasst.</p>'}</div>
    <form id="wkf" class="stack" style="margin-top:10px">
      <div class="reihe"><label class="feld"><span>Art</span><select name="art">${Object.entries(WK_ARTEN).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label><label class="feld"><span>Datum</span><input type="date" name="datum" value="${heute}"></label></div>
      <div class="reihe"><label class="feld"><span>Betrag netto €</span><input name="betrag" inputmode="decimal"></label><label class="feld"><span>Ausfalltage</span><input name="ausfallTage" inputmode="numeric"></label></div>
      <label class="feld"><span>Notiz</span><input name="notiz" maxlength="200"></label>
      <button class="btn block" type="submit">＋ Kosten buchen</button></form>`);
  const zeige = () => {
    const zahl = (v) => Number(String(v || '').replace(',', '.')) || 0;
    const neupreis = zahl(s.querySelector('#wk-neupreis').value) || w.neupreis || 0;
    const r = reparierenOderErsetzen({ ...w, neupreis }, { heute, angebot: zahl(s.querySelector('#wk-angebot').value), ausfallTage: zahl(s.querySelector('#wk-tage').value), ausfallTagessatz: satz });
    const kl = r.empfehlung === 'ersetzen' ? 'warn' : r.empfehlung === 'reparieren' ? 'ok' : '';
    s.querySelector('#wk-empfehlung').innerHTML = `<div class="hinweis-band ${kl}" id="wk-ergebnis"><b>${r.empfehlung === 'ersetzen' ? '🆕 Ersetzen' : r.empfehlung === 'reparieren' ? '🔧 Reparieren' : 'ℹ Prüfen'}</b><ul style="margin:4px 0 0 16px">${r.gruende.map((g) => `<li>${esc(g)}</li>`).join('')}</ul></div>`;
  };
  ['#wk-angebot', '#wk-tage', '#wk-neupreis'].forEach((sel) => s.querySelector(sel).addEventListener('input', zeige));
  zeige();
  s.querySelector('#wk-neupreis').addEventListener('change', async (ev) => {
    const n = Number(String(ev.target.value).replace(/\./g, '').replace(',', '.')) || 0;
    await store.put('inventar', { ...(await store.get('inventar', id)), neupreis: n > 0 ? Math.round(n * 100) / 100 : 0 });
  });
  s.querySelector('#wkf').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const eintrag = werkzeugKostenEintrag(formularDaten(ev.target), { id: uid() });
      await store.put('inventar', werkzeugKostenBuchen(await store.get('inventar', id), eintrag));
      toast('Gebucht', 'ok'); schliesseSheet(); route({ scroll: window.scrollY });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderKleinmaterial() {
  // Lazy Loading (Runde 36)
  const { KLEIN_HINWEIS, kleinmaterialCheck } = await import('../kleinmaterial.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const st = renderKleinmaterial.stand ||= { monate: 12 };
  const d = new Date(`${heute}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - st.monate);
  const von = d.toISOString().slice(0, 10);
  const [projekte, belege, kasse, ma, zeiten] = await Promise.all([store.list('projekte'), store.list('belege').catch(() => []), store.list('kasse').catch(() => []), store.list('mitarbeiter').catch(() => []), zeitQuelle.liste().catch(() => [])]);
  const auslagen = ma.flatMap((m) => m.auslagen || []);
  const c = kleinmaterialCheck({ projekte, belege, kasse, auslagen, zeiten, betrieb, von, bis: heute });
  const e = (x) => esc(formatEuro(x));
  view.innerHTML = `${kopf({ zurueck: '#/bausteine' })}
    <h1 class="h1">🔩 Kleinmaterial-Check</h1>
    <p class="mute">Kalkuliertes Kleinmaterial (Positionen wie „Kleinmaterial, Befestigung“) gegen das, was wirklich verbraucht wurde: Einkäufe und Lager-Entnahmen am Auftrag, erkannte Positionen in Eingangsrechnungen (Dübel, Wago, Kabelbinder …) sowie Kleinmaterial ohne Auftrag aus Rechnungen, Kasse und Auslagen – je Arbeitsstunde.</p>
    <div class="segment" role="radiogroup" aria-label="Zeitraum">${[3, 6, 12].map((m) => `<label><input type="radio" name="km-zeit" value="${m}" ${st.monate === m ? 'checked' : ''}><span>${m} Monate</span></label>`).join('')}</div>
    <div class="kacheln" style="margin-top:10px">
      <div class="kachel"><span class="kachel-titel">kalkuliert je Std. (${esc(formatMenge(c.soll.stunden))} Std.)</span><b id="km-soll">${c.soll.jeStunde === null ? '–' : e(c.soll.jeStunde)}</b></div>
      <div class="kachel"><span class="kachel-titel">tatsächlich je Std. (${e(c.ist.gesamt)} / ${esc(formatMenge(c.ist.stunden))} Std.)</span><b id="km-ist">${c.ist.jeStunde === null ? '–' : e(c.ist.jeStunde)}</b></div>
      <div class="kachel"><span class="kachel-titel">Vorschlag je Std. (+10 % Puffer)</span><b id="km-vorschlag">${c.vorschlag ? e(c.vorschlag.jeStunde) : '–'}</b></div>
    </div>
    ${c.vorschlag ? `<p class="hinweis-band ${c.vorschlag.abweichungProzent > 15 ? 'warn' : ''}" id="km-fazit">${esc(c.vorschlag.text)}${c.vorschlag.abweichungProzent !== null ? ` (${c.vorschlag.abweichungProzent > 0 ? '+' : ''}${esc(formatMenge(c.vorschlag.abweichungProzent))} %)` : ''}</p>` : ''}
    ${c.hinweise.map((h) => `<p class="mute">${esc(h)}</p>`).join('')}
    <h2 class="h2">Abgerechnete Aufträge <small>Soll · Ist am Auftrag</small></h2>
    <div class="karte" id="km-liste">${c.zeilen.slice(0, 40).map((z) => `<a class="zeile" href="#/p/${encodeURIComponent(z.p.id)}" data-km="${esc(z.p.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(z.p))}</span><span class="zeile-sub">kalkuliert ${e(z.soll.ek)} · am Auftrag ${e(z.ist.ek)} · ${esc(formatMenge(z.soll.stunden))} Std. kalkuliert, ${esc(formatMenge(z.stundenIst))} Std. gebucht</span></span><span class="pfeil">›</span></a>`).join('') || '<p class="mute" style="padding:10px">Keine abgerechneten Aufträge im Zeitraum.</p>'}</div>
    ${c.quellenBetrieb.length ? `<h2 class="h2">Ohne Auftrag <small>${e(c.ist.betrieb)}</small></h2><ul class="rc-liste" id="km-betrieb">${c.quellenBetrieb.slice(0, 20).map((q) => `<li>${esc(formatDatum(q.datum))} · ${esc(q.text)} · ${e(q.betrag)}</li>`).join('')}</ul>` : ''}
    <p class="mute klein">${esc(KLEIN_HINWEIS)} Den Satz in den <a href="#/bausteine">Leistungsbausteinen</a> (Kleinmaterial je Einheit) bzw. im Preisblatt anpassen.</p>`;
  view.querySelectorAll('[name="km-zeit"]').forEach((r) => r.addEventListener('change', () => { st.monate = Number(r.value); route(); }));
}

async function mietAuftragAnlegen(kundeId) {
  const inventar = await store.list('inventar').catch(() => []);
  const g = mietOffenJeKunde(inventar).find((x) => x.kundeId === kundeId);
  if (!g) { toast('Keine offene Miete für diesen Kunden.', 'fehler'); return; }
  if (!(await bestaetigen(`Mietrechnung für ${g.kundeName} als neuen Auftrag anlegen (${g.eintraege.length} Miete${g.eintraege.length === 1 ? '' : 'n'}, ${formatEuro(g.summe)} netto)?`, { ja: 'Anlegen' }))) return;
  const id = uid();
  const positionen = mietRechnungPositionen(g, { neueId: uid });
  const titel = `Gerätemiete ${g.kundeName}`.slice(0, 120);
  await speichereProjekt({ ...neuesProjekt({ id, beschreibung: titel, ort: '' }), titel, kundeId, status: 'angenommen', ergebnis: { betreff: titel, einleitung: 'Für die Miete unserer Geräte berechnen wir Ihnen:', positionen }, mietVon: g.eintraege.map(({ w, e }) => ({ geraetId: w.id, ausleiheId: e.id })) });
  for (const { w, e } of g.eintraege) await inventarAendern(w.id, (x) => alsAbgerechnet(x, e.id, { wie: 'auftrag', heute: heuteIso() }));
  toast('Auftrag angelegt – Positionen prüfen, dann Rechnung erstellen.', 'ok');
  geheZu(`#/p/${id}`);
}

export async function renderVermietung() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const jahr = Number(heute.slice(0, 4));
  const inventar = await store.list('inventar').catch(() => []);
  const er = geraetErloes(inventar, { jahr, heute });
  const offen = mietOffenJeKunde(inventar);
  const gesperrt = inventar.filter((w) => !w._geloescht && mietGesperrt(w));
  const summe = er.reduce((n, z) => n + z.erloes, 0);
  view.innerHTML = `${kopf({ zurueck: '#/leihgeraete' })}
    <h1 class="h1">💶 Gerätevermietung</h1>
    <p class="mute">Baustromverteiler, Bautrockner, Messgeräte: Erlös und Auslastung je Gerät, offene Mieten als eigene Rechnung. Ausgabe, Leihschein und Rückgabe laufen über „Leihgeräte an Kunden“.</p>
    <div class="kacheln">
      <div class="kachel"><span class="kachel-titel">Mieterlös ${jahr}</span><b id="vm-erloes">${esc(formatEuro(summe))}</b></div>
      <div class="kachel"><span class="kachel-titel">abzurechnen</span><b id="vm-offen">${esc(formatEuro(offen.reduce((n, g) => n + g.summe, 0)))}</b></div>
      <div class="kachel"><span class="kachel-titel">gesperrt</span><b id="vm-gesperrt">${gesperrt.length}</b></div>
    </div>
    ${offen.length ? `<h2 class="h2">Mietrechnung schreiben</h2><div class="karte" id="vm-kunden">${offen.map((g) => `<button type="button" class="zeile" data-vm-k="${esc(g.kundeId)}"><span class="aufgabe-icon">🧾</span><span class="zeile-main"><span class="zeile-titel">${esc(g.kundeName)}</span><span class="zeile-sub">${g.eintraege.map(({ w, e }) => `${esc(w.name)} (${e.tage} T.)`).join(', ')}</span></span><b>${esc(formatEuro(g.summe))}</b></button>`).join('')}</div>` : ''}
    ${gesperrt.length ? `<h2 class="h2">Gesperrt nach Rückgabe</h2><div class="karte" id="vm-sperren">${gesperrt.map((w) => `<button type="button" class="zeile" data-vm-frei="${esc(w.id)}"><span class="aufgabe-icon">⛔</span><span class="zeile-main"><span class="zeile-titel">${esc(w.name)}</span><span class="zeile-sub">${esc(formatDatum(w.mietSperre.datum))} · ${esc(w.mietSperre.grund)}</span></span><span class="btn sekundaer klein">Freigeben</span></button>`).join('')}</div>` : ''}
    <h2 class="h2">Erlös je Gerät ${jahr}</h2>
    <div class="karte" id="vm-geraete">${er.map((z) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(z.w.name)}${z.w.ausleihe ? ' <span class="chip">vermietet</span>' : ''}</span><span class="zeile-sub">${z.tage} Miettage · Auslastung ${z.auslastung} %${z.amortisiert !== null ? ` · ${z.amortisiert} % vom Kaufpreis eingespielt` : ''}${z.w.verleih?.wochenpreis ? ` · Woche ${esc(formatEuro(z.w.verleih.wochenpreis))}` : ''}</span></span><b>${esc(formatEuro(z.erloes))}</b></div>`).join('') || '<p class="mute" style="padding:10px 14px">Noch keine Geräte zur Vermietung freigegeben.</p>'}</div>
    <p class="mute klein">${esc(VM_HINWEIS)} ${esc(KAUTION_HINWEIS)}</p>`;
  view.querySelectorAll('[data-vm-k]').forEach((b) => b.addEventListener('click', () => mietAuftragAnlegen(b.dataset.vmK)));
  view.querySelectorAll('[data-vm-frei]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await bestaetigen('Gerät instand gesetzt und geprüft? Dann wieder zur Vermietung freigeben.', { ja: 'Freigeben' }))) return;
    await inventarAendern(b.dataset.vmFrei, (x) => mietSperreAufheben(x));
    route({ scroll: window.scrollY });
  }));
}

let zuladungWahl = {};

export async function renderZuladung() {
  // Lazy Loading (Runde 36)
  const { ZL_HINWEIS, ZL_STATUS, zuladungDaten, beladung } = await import('../zuladung.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const [inventar, projekte] = await Promise.all([store.list('inventar').catch(() => []), store.list('projekte').catch(() => [])]);
  const fahrzeuge = inventar.filter((x) => x.art === 'fahrzeug' && !x._geloescht && !x.ausgemustert);
  const auftraege = projekte.filter((p) => !p._geloescht && p.status === 'angenommen' && !p.rechnung);
  const karten = fahrzeuge.map((f) => {
    const w = zuladungWahl[f.id] || {};
    const p = auftraege.find((x) => x.id === w.projektId);
    const b = beladung(f, { inventar, packpunkte: p ? packliste(p, betrieb).punkte : [], mitfahrer: w.mitfahrer || 0 });
    const farbe = b.status === 'ueber' ? 'var(--warn, #c62828)' : b.status === 'knapp' ? '#ef6c00' : 'var(--akzent, #2e7d32)';
    return `<div class="karte" style="padding:12px 14px;margin-bottom:12px" data-zl="${esc(f.id)}">
      <div class="zeile" style="padding:0"><span class="zeile-main"><span class="zeile-titel">🚐 ${esc(f.name)}${f.modell ? ` · ${esc(f.modell)}` : ''}</span><span class="zeile-sub" data-zl-status>${esc(ZL_STATUS[b.status])}${b.max ? ` · ${esc(formatMenge(b.summe))} von ${esc(formatMenge(b.max))} kg (${b.anteil} %)` : ' – zGM und Leergewicht eintragen'}</span></span><button type="button" class="btn sekundaer klein" data-zl-edit="${esc(f.id)}">Gewichte</button></div>
      ${b.max ? `<div style="height:10px;border-radius:5px;background:var(--linie,#ddd);overflow:hidden;margin:8px 0"><div style="height:100%;width:${Math.min(100, b.anteil)}%;background:${farbe}"></div></div>` : ''}
      <div class="reihe"><label class="feld"><span>Auftrag (Packliste)</span><select data-zl-p="${esc(f.id)}"><option value="">– nur Fahrzeuglager –</option>${auftraege.map((x) => `<option value="${esc(x.id)}" ${x.id === w.projektId ? 'selected' : ''}>${esc(anzeigeTitel(x))}</option>`).join('')}</select></label>
        <label class="feld"><span>Mitfahrer</span><input type="number" min="0" max="8" value="${esc(w.mitfahrer || 0)}" data-zl-m="${esc(f.id)}"></label></div>
      <details><summary class="mute klein">Aufstellung (${b.zeilen.length} Posten${b.ohne.length ? `, ${b.ohne.length} ohne Gewicht` : ''})</summary>
        ${b.zeilen.map((z) => `<div class="summe"><span>${esc(z.text)}${z.quelle === 'kabel' ? ' (geschätzt)' : ''}</span><span>${esc(formatMenge(z.kg))} kg</span></div>`).join('')}
        ${b.ohne.length ? `<p class="mute klein" style="margin-top:6px">Ohne Gewicht: ${b.ohne.map((o) => o.id ? `<button type="button" class="mappe-link" data-zl-g="${esc(o.id)}">${esc(o.text)}</button>` : esc(o.text)).join(', ')}</p>` : ''}
      </details>
    </div>`;
  }).join('');
  view.innerHTML = `${kopf({ zurueck: '#/inventar' })}
    <h1 class="h1">⚖️ Zuladung & Ladungssicherung</h1>
    <p class="mute">Gewicht aus Grundbeladung, Fahrzeuglager, Werkzeug beim Fahrer und Packliste des Auftrags gegen die zulässige Zuladung (zGM − Leergewicht laut Zulassungsbescheinigung Teil I, Feld F.2 und G).</p>
    <div id="zl-liste">${karten || '<p class="mute">Noch keine Fahrzeuge im Inventar.</p>'}</div>
    <p class="mute klein">Ladungssicherung prüfen die Monteure in der Abfahrtskontrolle („Ladung gesichert, nichts lose“). ${esc(ZL_HINWEIS)}</p>`;
  view.querySelectorAll('[data-zl-p]').forEach((s) => s.addEventListener('change', () => { zuladungWahl[s.dataset.zlP] = { ...(zuladungWahl[s.dataset.zlP] || {}), projektId: s.value }; route({ scroll: window.scrollY }); }));
  view.querySelectorAll('[data-zl-m]').forEach((s) => s.addEventListener('change', () => { zuladungWahl[s.dataset.zlM] = { ...(zuladungWahl[s.dataset.zlM] || {}), mitfahrer: Number(s.value) || 0 }; route({ scroll: window.scrollY }); }));
  view.querySelectorAll('[data-zl-edit]').forEach((b) => b.addEventListener('click', () => {
    const f = fahrzeuge.find((x) => x.id === b.dataset.zlEdit);
    const s = sheet(`<h3>⚖️ ${esc(f.name)}</h3><form id="zl-form" class="stack">
      <div class="reihe"><label class="feld"><span>Zul. Gesamtmasse (kg, F.2)</span><input name="zulGesamtKg" inputmode="numeric" value="${esc(f.zulGesamtKg || '')}"></label><label class="feld"><span>Leergewicht (kg, G)</span><input name="leergewichtKg" inputmode="numeric" value="${esc(f.leergewichtKg || '')}"></label></div>
      <label class="feld"><span>Grundbeladung (kg): Regale, Einbauten, Stammwerkzeug</span><input name="grundlastKg" inputmode="numeric" value="${esc(f.grundlastKg || '')}"></label>
      <button class="btn block" type="submit">Speichern</button></form>`);
    s.querySelector('#zl-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try { await inventarAendern(f.id, (x) => zuladungDaten(x, formularDaten(ev.target))); schliesseSheet(); toast('Gespeichert', 'ok'); route({ scroll: window.scrollY }); } catch (err) { toast(err.message, 'fehler'); }
    });
  }));
  view.querySelectorAll('[data-zl-g]').forEach((b) => b.addEventListener('click', () => {
    const x = inventar.find((y) => y.id === b.dataset.zlG);
    const s = sheet(`<h3>${esc(x.name)}</h3><form id="zl-g" class="stack"><label class="feld"><span>Gewicht in kg ${x.art === 'lager' ? `je ${esc(x.einheit || 'Stk.')}` : ''}</span><input name="gewichtKg" inputmode="decimal" required value="${esc(String(x.gewichtKg || '').replace('.', ','))}"></label><button class="btn block" type="submit">Speichern</button></form>`);
    s.querySelector('#zl-g').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const g = Number(String(ev.target.gewichtKg.value).replace(',', '.'));
      if (!(g > 0 && g < 5000)) { toast('Bitte ein Gewicht in kg angeben.', 'fehler'); return; }
      await inventarAendern(x.id, (y) => ({ ...y, gewichtKg: Math.round(g * 1000) / 1000 }));
      schliesseSheet(); route({ scroll: window.scrollY });
    });
  }));
}
