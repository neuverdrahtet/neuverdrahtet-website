// Seiten des Bereichs „belege“ – aus app.js ausgelagert (Runde 36), wird beim ersten Aufruf nachgeladen.
import { BA_HINWEIS, bauabzugKunde, bauabzugUebersicht, eigeneFreistellung } from '../bauabzug.js';
import { FORDERUNG_HINWEIS, forderungsaufstellung } from '../forderung.js';
import { GUTSCHEIN_ANLASS, GUTSCHEIN_HINWEIS, GUTSCHEIN_STATUS_NAME, gutscheinCode, gutscheinKasse, gutscheinStatus, gutscheinStornieren, gutscheinUebersicht, neuerGutschein, restwert, standardGueltigBis } from '../gutscheine.js';
import { MAHNLAUF_MODI, mahnlaufEinstellungen, mahnlaufGesperrt, mahnlaufListe } from '../mahnlauf.js';
import { MAHNSTUFEN, anzeigeTitel, formatDatum, formatEuro, formatMenge, heuteIso, kundenName, offenePosten, projektAusVorlage, summen } from '../logik.js';
import { MANDAT_ARTEN, einzugsDatum, glaeubigerIdGueltig, lastschriftKandidaten, painXml } from '../sepa.js';
import { P35A_HINWEIS, jahresbescheinigung, zeige35a } from '../paragraph35a.js';
import { RE_FILTER, ausgangsrechnungen, rechnungenCsv } from '../rechnungsliste.js';
import { SCHLUSS_FUER, SCHLUSS_VORSCHLAEGE, rechtstexte, schlusstexte, schlusstexteUpdate } from '../texte.js';
import { artikelFuerMaterial } from '../datanorm.js';
import { bestaetigen, datei, esc, formularDaten, schliesseSheet, sheet, toast } from '../ui.js';
import { freigabeRegel, freigabeRegelAusEingabe, offeneFreigaben } from '../angebotsfreigabe.js';
import { ibanGueltig } from '../girocode.js';
import { kassenBuchung } from '../kassenbuch.js';
import { mail } from '../mail.js';
import { plattform } from '../plattform.js';
import { store, uid } from '../store.js';
import { aktuelleRechtstexte, betrieb, dokumentSheet, forderungSheet, freistellungSenden, geheZu, gutscheinListe, istAdmin, kasseBuchen, katalogDaten, kopf, mahnlaufEintrag, meinName, mitBeleg, mitarbeiterModus, nurBuero, p35aPdf, pdfSheet, route, speichereBetrieb, speichereProjekt, tabelleHtml, view, zahlText } from '../app.js';

const RE_STAND_MARKE = { offen: ['warn', 'offen'], teilbezahlt: ['warn', 'teilbezahlt'], ueberfaellig: ['rot', 'überfällig'], bezahlt: ['ok', 'bezahlt'], storniert: ['grau', 'storniert'], gutschrift: ['grau', 'Gutschrift'], storno: ['grau', 'Storno'] };

const RE_ART = { rechnung: 'Rechnung', abschlag: 'Abschlag', gutschrift: 'Gutschrift', storno: 'Storno' };

export async function renderAusgangsrechnungen() {
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
  const st = renderAusgangsrechnungen.stand ||= { stand: 'offen', jahr: '', suche: '' };
  const heute = heuteIso();
  const zeichne = () => {
    const { zeilen, summen, jahre } = ausgangsrechnungen(projekte, kunden, { betrieb, heute, ...st });
    const liste = view.querySelector('#re-liste');
    liste.innerHTML = zeilen.length ? `<div class="karte">${zeilen.map((z, i) => {
      const m = RE_STAND_MARKE[z.stand];
      const info = (z.stand === 'bezahlt' ? (z.bezahltAm ? `bezahlt ${formatDatum(z.bezahltAm)}` : '') : z.stand === 'ueberfaellig' ? `seit ${z.tageUeber} Tag${z.tageUeber === 1 ? '' : 'en'} fällig${z.mahnstufe ? ` · ${z.mahnstufe}. Mahnung` : ''}` : z.stand === 'offen' && z.faelligAm ? `fällig ${formatDatum(z.faelligAm)}` : '')
      + (z.beleg.lastschrift?.einzugAm ? ` · 🏦 Lastschrift ${formatDatum(z.beleg.lastschrift.einzugAm)}` : '');
      return `<button type="button" class="zeile" data-re="${i}">
        <span class="zeile-main"><span class="zeile-titel">${esc(RE_ART[z.typ])} ${esc(z.nummer)} · ${esc(z.kunde || 'ohne Kunde')}</span>
        <span class="zeile-sub">${esc([formatDatum(z.datum), anzeigeTitel(z.projekt), info].filter(Boolean).join(' · '))}</span></span>
        <span class="beleg-rechts"><span>${esc(formatEuro(z.offen && z.offen !== z.betrag ? z.offen : z.betrag))}</span><span class="marke ${m[0]}">${esc(m[1])}</span></span>
      </button>`;
    }).join('')}</div>` : `<p class="mute">${st.suche ? 'Nichts gefunden.' : st.stand === 'offen' ? 'Keine offenen Rechnungen – alles bezahlt.' : 'Keine Rechnungen.'}</p>`;
    view.querySelector('#re-zahlen').innerHTML = `
      <div><span class="zahl ${summen.offen ? 'warn' : ''}">${esc(formatEuro(summen.offen))}</span><span>offen (${summen.anzahl.offen})</span></div>
      <div><span class="zahl ${summen.ueberfaellig ? 'rot' : ''}">${esc(formatEuro(summen.ueberfaellig))}</span><span>überfällig (${summen.anzahl.ueberfaellig})</span></div>
      <div><span class="zahl">${esc(formatEuro(summen.bezahlt))}</span><span>bezahlt ${esc(st.jahr || '')}</span></div>`;
    view.querySelectorAll('[data-rf]').forEach((b) => {
      b.classList.toggle('grau', b.dataset.rf !== st.stand);
      b.textContent = `${RE_FILTER[b.dataset.rf]} ${summen.anzahl[b.dataset.rf === 'ueberfaellig' ? 'ueberfaellig' : b.dataset.rf] ?? ''}`;
    });
    const jahrWahl = view.querySelector('#re-jahr');
    if (jahrWahl.options.length !== jahre.length + 1) jahrWahl.innerHTML = `<option value="">Alle Jahre</option>${jahre.map((j) => `<option value="${j}" ${st.jahr === j ? 'selected' : ''}>${j}</option>`).join('')}`;
    liste.querySelectorAll('[data-re]').forEach((b) => b.addEventListener('click', async () => {
      const z = zeilen[Number(b.dataset.re)];
      const voll = (await store.get('projekte', z.projekt.id)) || z.projekt;
      dokumentSheet(voll, z.typ === 'gutschrift' ? 'storno' : z.typ, z.beleg);
    }));
    view.querySelector('#re-csv').onclick = async () => {
      try { await plattform.speichere(new Blob([`\ufeff${rechnungenCsv(zeilen)}`], { type: 'text/csv;charset=utf-8' }), `Ausgangsrechnungen_${st.jahr || 'alle'}_${RE_FILTER[st.stand]}.csv`); } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
    };
  };
  view.innerHTML = `<h1 class="h1">Ausgangsrechnungen</h1>
    <p class="mute">Alle Rechnungen, Abschlags- und Stornorechnungen aus deinen Projekten. Antippen öffnet die Rechnung – dort senden, als bezahlt markieren oder mahnen.</p>
    <div class="kennzahlen" id="re-zahlen"></div>
    <div class="chips-wrap" style="margin:12px 0 8px">${Object.keys(RE_FILTER).map((k) => `<button type="button" class="chip" data-rf="${k}">${esc(RE_FILTER[k])}</button>`).join('')}</div>
    <div class="reihe" style="align-items:end">
      <label class="feld"><span>Suche</span><input type="search" id="re-suche" placeholder="Nummer, Kunde, Projekt" value="${esc(st.suche)}"></label>
      <label class="feld" style="max-width:150px"><span>Jahr</span><select id="re-jahr"></select></label>
    </div>
    <div id="re-liste"></div>
    <a class="btn sekundaer block" href="#/mahnlauf" style="margin-top:14px">🔁 Mahnlauf${mahnlaufEinstellungen(betrieb).modus === 'aus' ? '' : ` (${esc(MAHNLAUF_MODI[mahnlaufEinstellungen(betrieb).modus].split(/[,–]/)[0].trim())})`}</a>
    <button type="button" class="btn sekundaer block" id="re-csv" style="margin-top:8px">⬇ Liste als CSV (Excel, Steuerberater)</button>
    ${kunden.some((k) => k.sepa?.aktiv) ? '<button type="button" class="btn sekundaer block" id="re-lastschrift" style="margin-top:8px">🏦 SEPA-Lastschrift einreichen</button>' : ''}`;
  view.querySelector('#re-lastschrift')?.addEventListener('click', () => lastschriftSheet());
  view.querySelectorAll('[data-rf]').forEach((b) => b.addEventListener('click', () => { st.stand = b.dataset.rf; zeichne(); }));
  view.querySelector('#re-suche').addEventListener('input', (e) => { st.suche = e.target.value; zeichne(); });
  view.querySelector('#re-jahr').addEventListener('change', (e) => { st.jahr = e.target.value; zeichne(); });
  zeichne();
}

export async function renderMahnlauf() {
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
  const heute = heuteIso();
  const e = mahnlaufEinstellungen(betrieb);
  const liste = mahnlaufListe(projekte, kunden, { betrieb, heute });
  const gesperrt = mahnlaufGesperrt(projekte, kunden, { betrieb, heute });
  const kannMail = mail.verfuegbar;
  view.innerHTML = `${kopf({ zurueck: '#/rechnungen' })}
    <h1 class="h1">🔁 Mahnlauf</h1>
    <p class="mute">Überfällige Rechnungen und Abschläge, für die heute die nächste Stufe dran ist: Zahlungserinnerung ${e.tage[0]} Tage nach Fälligkeit, 1. Mahnung ${e.tage[1]} Tage danach, letzte Mahnung nach weiteren ${e.tage[2]} Tagen${e.bisStufe < 3 ? ` (bis „${esc(MAHNSTUFEN[e.bisStufe - 1].titel)}“)` : ''} – frühestens nach Ablauf der letzten Frist. Teilzahlungen und Gutschriften sind abgezogen.</p>
    ${e.modus === 'aus' ? '<p class="hinweis-band">Der Mahnlauf ist aus. Einschalten unter <a href="#/automatik">Automatik › Mahnlauf</a> – die Liste unten zeigt trotzdem, was fällig wäre.</p>' : ''}
    ${liste.length ? `<div class="label"><span>Heute fällig</span><span>${liste.length}</span></div>
    <form id="mlf"><div class="karte">${liste.map((x, i) => `<label class="zeile">
      <input type="checkbox" name="w" value="${i}" checked>
      <span class="zeile-main"><span class="zeile-titel">${esc(x.f.titel)} · ${esc(x.posten.beleg.nummer)} · ${esc(formatEuro(x.posten.betrag))}</span>
      <span class="zeile-sub">${esc(kundenName(x.kunde) || anzeigeTitel(x.posten.projekt))} · fällig seit ${esc(formatDatum(x.posten.beleg.faelligAm))}${x.posten.gezahlt > 0 ? ` · ${esc(formatEuro(x.posten.gezahlt))} angezahlt` : ''}${x.posten.gutschrift > 0 ? ` · Gutschrift ${esc(formatEuro(x.posten.gutschrift))}` : ''} · ${x.f.an ? `✉️ ${esc(x.f.an)}` : 'keine E-Mail – PDF'}</span></span></label>`).join('')}</div>
      ${kannMail ? `<label class="check" style="margin-top:10px"><input type="checkbox" name="senden" checked> <span>Per E-Mail mit PDF senden (über dein Google-Konto${mail.bereit() ? '' : ', wird gleich abgefragt'}); ohne E-Mail-Adresse gibt es das PDF zum Herunterladen</span></label>` : ''}
      <p class="mute klein">Gebühr wie im Mahndialog vorgeschlagen (Firmenkunden einmalig 40 € Pauschale ab der 1. Mahnung, Privatkunden ${esc(formatEuro(Number(String(betrieb.mahngebuehr ?? 2.5).replace(',', '.')) || 0))})${e.zinsen ? ', Verzugszinsen ab der 1. Mahnung' : ''}, Frist ${esc(String(betrieb.mahnFristTage ?? 7))} Tage. Keine Rechtsberatung.</p>
      <button class="btn block" type="submit">Ausgewählte freigeben</button>
    </form>` : '<div class="leer"><p>✓ Heute ist keine Mahnung fällig.</p></div>'}
    <div id="ml-ergebnis"></div>
    ${gesperrt.length ? `<div class="label" style="margin-top:18px"><span>Mahnsperre</span><span>${gesperrt.length}</span></div>
    <div class="karte">${gesperrt.map((x) => `<a class="zeile" href="#/p/${encodeURIComponent(x.posten.projekt.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(x.posten.beleg.nummer)} · ${esc(formatEuro(x.posten.betrag))}</span><span class="zeile-sub">${esc(kundenName(x.kunde) || anzeigeTitel(x.posten.projekt))} · ${esc(x.f.grund)}</span></span><span class="pfeil">›</span></a>`).join('')}</div>` : ''}
    <a class="btn sekundaer block" href="#/automatik" style="margin-top:16px">Einstellungen ändern</a>`;
  const form = view.querySelector('#mlf');
  form?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const gewaehlt = [...form.querySelectorAll('input[name="w"]:checked')].map((c) => liste[Number(c.value)]);
    if (!gewaehlt.length) { toast('Nichts ausgewählt.', 'info'); return; }
    const senden = !!form.querySelector('input[name="senden"]')?.checked;
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      if (senden && gewaehlt.some((x) => x.f.an) && !mail.bereit()) await mail.verbinden();
      const erg = [];
      for (const x of gewaehlt) {
        try {
          const r = await mahnlaufEintrag(x.posten.projekt.id, x.posten.beleg.nummer, { senden });
          if (r) erg.push(r);
        } catch (err) { toast(`${x.posten.beleg.nummer}: ${err.message}`, 'fehler'); break; }
      }
      const gesendet = erg.filter((r) => r.gesendet).length;
      toast(`${erg.length} Mahnung${erg.length === 1 ? '' : 'en'} erstellt${gesendet ? `, ${gesendet} per E-Mail gesendet` : ''}`, 'ok');
      form.remove();
      const ohne = erg.filter((r) => !r.gesendet);
      view.querySelector('#ml-ergebnis').innerHTML = `<div class="label"><span>Erledigt</span><span>${erg.length}</span></div><div class="karte">${erg.map((r, i) => {
        return `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(r.mahnung.titel)} · ${esc(formatEuro(r.mahnung.gesamt))}</span><span class="zeile-sub">${esc(kundenName(r.kunde) || anzeigeTitel(r.projekt))} · ${r.gesendet ? `✓ gesendet an ${esc(r.mahnung.versendetAn)}` : 'PDF herunterladen und versenden'}</span></span>${r.gesendet ? '' : `<button type="button" class="btn sekundaer klein-btn" data-ml-pdf="${i}">PDF</button>`}</div>`;
      }).join('')}</div>${ohne.length ? '<p class="mute klein">Ohne E-Mail: PDF herunterladen und per Post oder WhatsApp schicken.</p>' : ''}`;
      view.querySelectorAll('[data-ml-pdf]').forEach((b) => b.addEventListener('click', async () => {
        const r = erg[Number(b.dataset.mlPdf)];
        b.disabled = true;
        try {
          const dok = [r.projekt.rechnung, ...(r.projekt.abschlaege || [])].find((d) => d && (d.mahnungen || []).some((m) => m.datum === r.mahnung.datum && m.stufe === r.mahnung.stufe && m.gesamt === r.mahnung.gesamt));
          const { blob, dateiname } = await (await import('../pdf.js')).mahnungPdf({ projekt: r.projekt, betrieb, kunde: r.kunde, beleg: dok, mahnung: r.mahnung });
          await plattform.speichere(blob, dateiname);
        } catch (err) { toast(err.message || 'PDF fehlgeschlagen', 'fehler'); } finally { b.disabled = false; }
      }));
    } catch (err) {
      toast(err.message || 'Mahnlauf fehlgeschlagen', 'fehler');
    } finally { btn.disabled = false; }
  });
}

export async function renderVorlagen() {
  const id = decodeURIComponent(plattform.pfad().replace(/^#\/?/, '').split('/')[1] || '');
  if (id) return renderVorlage(id);
  const vorlagen = (await store.list('vorlagen')).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  view.innerHTML = `
    ${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Vorlagen</h1>
    <p class="mute">Im Projekt über „…“ → „★ Als Vorlage speichern“ anlegen. Neue Projekte dann unter „Neu“ → „📋 Aus Vorlage“. Tippe auf eine Vorlage, um Positionen und Preise zu bearbeiten.</p>
    <div class="karte">${vorlagen.map((v) => `
      <a class="zeile" href="#/vorlagen/${encodeURIComponent(v.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(v.name)}</span><span class="zeile-sub">${v.positionen.length} Positionen · ${esc(formatEuro(summen(v.positionen, betrieb).netto))} netto${v.preiseAktualisiertAm ? ` · Preise vom ${esc(formatDatum(v.preiseAktualisiertAm.slice(0, 10)))}` : ''}</span></span>
        <span class="pfeil">›</span>
      </a>`).join('') || '<p class="mute" style="padding:14px 0">Noch keine Vorlagen.</p>'}</div>`;
}

const VORLAGE_ARTEN = [['arbeit', 'Arbeit'], ['material', 'Material'], ['sonstiges', 'Sonstiges']];

async function renderVorlage(id) {
  // Lazy Loading (Runde 36)
  const { vorlagePosition, vorlageKopf, vorlageMitPosition, vorlageOhnePosition, vorlageVerschieben, vorlagePreisVorschlaege, vorlagePreiseAnwenden } = await import('../vorlagen.js');
  let v = await store.get('vorlagen', id);
  if (!v) { toast('Vorlage nicht gefunden.', 'fehler'); geheZu('#/vorlagen'); return; }
  const speichern = async (neu, meldung) => { v = neu; await store.put('vorlagen', v); if (meldung) toast(meldung, 'ok'); zeichne(); };
  const zeichne = () => {
    const sm = summen(v.positionen, betrieb);
    view.innerHTML = `
      ${kopf({ zurueck: '#/vorlagen' })}
      <h1 class="h1">${esc(v.name)}</h1>
      <form id="vlf" class="karte">
        <label class="feld"><span>Name der Vorlage</span><input name="name" value="${esc(v.name)}" required></label>
        <label class="feld"><span>Betreff im Angebot</span><input name="betreff" value="${esc(v.betreff || '')}"></label>
        <label class="feld"><span>Einleitung (optional)</span><textarea name="einleitung" rows="2">${esc(v.einleitung || '')}</textarea></label>
        <button class="btn sekundaer block" type="submit">Name und Texte speichern</button>
      </form>
      <div class="label"><span>Positionen</span><span>${esc(formatEuro(sm.netto))} netto</span></div>
      <div class="karte">${v.positionen.map((ps, i) => `
        <div class="zeile vl-pos">
          <button type="button" class="zeile-main vl-pos-text" data-vl-pos="${i}"><span class="zeile-titel">${esc(ps.bezeichnung)}</span>
            <span class="zeile-sub">${esc(formatMenge(ps.menge))} ${esc(ps.einheit || '')} × ${esc(formatEuro(ps.einzelpreis))}${ps.artikelnummer ? ` · 🏬 ${esc(ps.artikelnummer)}` : ''} · ${esc((VORLAGE_ARTEN.find(([k]) => k === (ps.art || 'material')) || [, ''])[1])}</span></button>
          <span class="vl-pfeile"><button type="button" class="rund klein-rund" data-vl-hoch="${i}" aria-label="nach oben" ${i ? '' : 'disabled'}>↑</button><button type="button" class="rund klein-rund" data-vl-runter="${i}" aria-label="nach unten" ${i < v.positionen.length - 1 ? '' : 'disabled'}>↓</button></span>
        </div>`).join('')}</div>
      <div class="stack" style="margin-top:10px">
        <button type="button" class="btn sekundaer block" id="vl-neu">＋ Position</button>
        <button type="button" class="btn sekundaer block" id="vl-preise">🔄 Preise auf den aktuellen Stand bringen</button>
        <button type="button" class="btn block" id="vl-projekt">📋 Neues Projekt aus dieser Vorlage</button>
        <button type="button" class="btn gefahr block" id="vl-del">Vorlage löschen</button>
      </div>
      <p class="mute klein">${v.preiseAktualisiertAm ? `Preise zuletzt aktualisiert am ${esc(formatDatum(v.preiseAktualisiertAm.slice(0, 10)))}. ` : ''}Änderungen gelten für neue Projekte aus dieser Vorlage; bestehende Angebote bleiben, wie sie sind.</p>`;
    view.querySelector('#vlf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await speichern({ ...vorlageKopf(v, formularDaten(e.target)), geaendertAm: new Date().toISOString() }, 'Vorlage gespeichert'); } catch (err) { toast(err.message, 'fehler'); }
    });
    view.querySelectorAll('[data-vl-pos]').forEach((b) => b.addEventListener('click', () => vorlagePositionSheet(Number(b.dataset.vlPos))));
    view.querySelectorAll('[data-vl-hoch]').forEach((b) => b.addEventListener('click', () => speichern(vorlageVerschieben(v, Number(b.dataset.vlHoch), -1))));
    view.querySelectorAll('[data-vl-runter]').forEach((b) => b.addEventListener('click', () => speichern(vorlageVerschieben(v, Number(b.dataset.vlRunter), 1))));
    view.querySelector('#vl-neu').addEventListener('click', () => vorlagePositionSheet(null));
    view.querySelector('#vl-preise').addEventListener('click', () => vorlagePreiseSheet());
    view.querySelector('#vl-projekt').addEventListener('click', async () => {
      const p = projektAusVorlage(v, { id: uid() });
      await speichereProjekt(p);
      toast('Projekt aus Vorlage erstellt – Kunde und Ort im Projekt ergänzen', 'ok');
      geheZu(`#/p/${p.id}`);
    });
    view.querySelector('#vl-del').addEventListener('click', async () => {
      if (!(await bestaetigen(`Vorlage „${v.name}“ löschen?`, { ja: 'Löschen' }))) return;
      await store.remove('vorlagen', v.id);
      geheZu('#/vorlagen');
    });
  };
  const vorlagePositionSheet = (index) => {
    const ps = index === null ? { art: 'material', menge: 1, einheit: 'Stk.', einzelpreis: 0 } : v.positionen[index];
    const zahlText = (n) => String(n ?? '').replace('.', ',');
    const s = sheet(`
      <h3>${index === null ? 'Neue Position' : 'Position bearbeiten'}</h3>
      <form id="vpf">
        <label class="feld"><span>Bezeichnung</span><input name="bezeichnung" value="${esc(ps.bezeichnung || '')}" required></label>
        <label class="feld"><span>Beschreibung (optional)</span><textarea name="beschreibung" rows="2">${esc(ps.beschreibung || '')}</textarea></label>
        <div class="reihe">
          <label class="feld"><span>Menge</span><input name="menge" inputmode="decimal" value="${esc(zahlText(ps.menge))}" required></label>
          <label class="feld"><span>Einheit</span><input name="einheit" value="${esc(ps.einheit || '')}"></label>
        </div>
        <div class="reihe">
          <label class="feld"><span>Einzelpreis netto</span><input name="einzelpreis" inputmode="decimal" value="${esc(zahlText(ps.einzelpreis))}" required></label>
          <label class="feld"><span>Art</span><select name="art">${VORLAGE_ARTEN.map(([k, t]) => `<option value="${k}" ${k === (ps.art || 'material') ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        </div>
        ${ps.artikelnummer ? `<p class="mute klein">🏬 Katalogartikel ${esc(ps.artikelnummer)}${ps.lieferant ? ` (${esc(ps.lieferant)})` : ''} – „Preise aktualisieren“ holt den aktuellen Einkaufspreis.</p>` : ''}
        <button class="btn block" type="submit">Übernehmen</button>
      </form>
      ${index === null ? '' : '<button type="button" class="btn gefahr block" id="vp-del" style="margin-top:10px">Position entfernen</button>'}`);
    s.querySelector('#vpf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const pos = vorlagePosition(formularDaten(e.target), index === null ? {} : ps);
        await speichern(vorlageMitPosition(v, index, pos), index === null ? 'Position hinzugefügt' : 'Position geändert');
        schliesseSheet();
      } catch (err) { toast(err.message, 'fehler'); }
    });
    s.querySelector('#vp-del')?.addEventListener('click', async () => {
      try { await speichern(vorlageOhnePosition(v, index), 'Position entfernt'); schliesseSheet(); } catch (err) { toast(err.message, 'fehler'); }
    });
  };
  const vorlagePreiseSheet = async () => {
    const [{ index }, eigenePreise] = await Promise.all([katalogDaten().catch(() => ({ index: [] })), store.list('preise').catch(() => [])]);
    const aufschlag = Number(betrieb.materialaufschlag) || 0;
    const vorschlaege = vorlagePreisVorschlaege(v, {
      stundensatz: Number(betrieb.stundensatz) || 0, aufschlag, eigenePreise,
      artikel: (pos) => artikelFuerMaterial(index, { artikelNr: pos.artikelnummer, lieferantId: pos.lieferantId, lieferant: pos.lieferant }),
    });
    const pm = (x) => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${formatEuro(Math.abs(x))}`;
    if (!vorschlaege.length) {
      sheet(`<h3>Preise aktuell</h3><p>Alle Preise entsprechen schon deinem Stundensatz (${esc(formatEuro(Number(betrieb.stundensatz) || 0))}), deinen eigenen Preisen und – bei Katalogartikeln – dem aktuellen Einkaufspreis + ${esc(formatMenge(aufschlag))} % Aufschlag.</p>
        <p class="mute klein">Positionen ohne Artikelnummer, eigenen Preis oder Stunden-Einheit prüft die App nicht; ihre Preise änderst du direkt an der Position.</p>`);
      return;
    }
    const s = sheet(`
      <h3>Preise aktualisieren</h3>
      <p class="mute" style="margin-top:-8px">Vorschläge aus Stundensatz, eigenen Preisen und Großhandelskatalog (EK + ${esc(formatMenge(aufschlag))} % Materialaufschlag). Abwählen, was bleiben soll.</p>
      <div class="karte" id="vp-liste">${vorschlaege.map((x) => `
        <label class="zeile check-zeile"><input type="checkbox" data-vp="${x.index}" checked>
          <span class="zeile-main"><span class="zeile-titel">${esc(x.bezeichnung)}</span><span class="zeile-sub">${esc(formatEuro(x.alt))} → <b>${esc(formatEuro(x.neu))}</b> je ${esc(x.einheit || 'Einheit')} · ${esc(x.grund)}</span></span>
          <b class="${x.diff < 0 ? 'rot' : ''}">${esc(pm(x.diff))}</b></label>`).join('')}</div>
      <p class="klein" id="vp-summe"></p>
      <button type="button" class="btn block" id="vp-ok"></button>`);
    const auswahl = () => new Set([...s.querySelectorAll('[data-vp]:checked')].map((c) => Number(c.dataset.vp)));
    const aktualisiere = () => {
      const a = auswahl();
      const neuSumme = summen(vorlagePreiseAnwenden(v, vorschlaege, { auswahl: a }).vorlage.positionen, betrieb).netto;
      const alt = summen(v.positionen, betrieb).netto;
      s.querySelector('#vp-summe').innerHTML = `Vorlage netto ${esc(formatEuro(alt))} → <b>${esc(formatEuro(neuSumme))}</b> (${esc(pm(Math.round((neuSumme - alt) * 100) / 100))})`;
      const btn = s.querySelector('#vp-ok');
      btn.textContent = `${a.size} Preis${a.size === 1 ? '' : 'e'} übernehmen`;
      btn.disabled = !a.size;
    };
    s.querySelectorAll('[data-vp]').forEach((c) => c.addEventListener('change', aktualisiere));
    s.querySelector('#vp-ok').addEventListener('click', async () => {
      const r = vorlagePreiseAnwenden(v, vorschlaege, { auswahl: auswahl() });
      await speichern(r.vorlage, `${r.anzahl} Preis${r.anzahl === 1 ? '' : 'e'} aktualisiert`);
      schliesseSheet();
    });
    aktualisiere();
  };
  zeichne();
}

async function lastschriftSheet() {
  const heute = heuteIso();
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
  const { zeilen } = ausgangsrechnungen(projekte, kunden, { betrieb, heute, stand: 'offen' });
  const { posten, hinweise } = lastschriftKandidaten(zeilen, kunden, heute);
  const ok = glaeubigerIdGueltig(betrieb.glaeubigerId) && ibanGueltig(betrieb.iban);
  const s = sheet(`<h3>🏦 SEPA-Lastschrift einreichen</h3>
    ${ok ? '' : '<p class="hinweis-band">Bitte zuerst in den Firmendaten IBAN und Gläubiger-ID eintragen.</p>'}
    ${posten.length ? `<form id="lsf">
      <div class="karte">${posten.map((p, i) => `<label class="zeile ls-zeile"><input type="checkbox" name="p${i}" checked>
        <span class="zeile-main"><span class="zeile-titel">${esc(RE_ART[p.zeile.typ])} ${esc(p.zeile.nummer)} · ${esc(p.zeile.kunde || kundenName(p.kunde))}</span>
        <span class="zeile-sub">${esc([p.zeile.faelligAm ? `fällig ${formatDatum(p.zeile.faelligAm)}` : '', `Mandat ${p.mandat.referenz}`, MANDAT_ARTEN[p.mandat.art]].filter(Boolean).join(' · '))}</span></span>
        <b>${esc(formatEuro(p.betrag))}</b></label>`).join('')}</div>
      <div class="reihe" style="margin-top:10px">
        <label class="feld"><span>Einziehen am</span><input type="date" name="einzugAm" value="${esc(einzugsDatum(heute))}" min="${esc(einzugsDatum(heute, 1))}" required></label>
        <div class="feld"><span>Summe</span><b id="ls-summe" style="font-size:1.2rem;padding-top:8px"></b></div>
      </div>
      <label class="check"><input type="checkbox" name="bezahlt" checked> <span>Rechnungen zum Einzugstag als bezahlt buchen (bei Rücklastschrift wieder öffnen)</span></label>
      <p class="mute klein">Die Datei (pain.008) lädst du im Online-Banking unter „SEPA-Lastschrift / Sammler-Datei“ hoch. Der Kunde muss den Einzug vorher kennen – die Rechnung nennt ihn, sonst mindestens 14 Tage vorher informieren.</p>
      <button class="btn block" type="submit" ${ok ? '' : 'disabled'}>⬇ Lastschriftdatei erstellen</button>
    </form>` : '<p class="mute">Keine offenen Rechnungen von Kunden mit aktivem Lastschriftmandat.</p>'}
    ${hinweise.length ? `<p class="mute klein" style="margin-top:10px">Nicht einziehbar: ${hinweise.map((h) => `${esc(h.zeile.nummer)} (${esc(h.grund)})`).join(', ')}</p>` : ''}`);
  const form = s.querySelector('#lsf');
  if (!form) return;
  const gewaehlt = () => posten.filter((_, i) => form[`p${i}`].checked);
  const summe = () => { s.querySelector('#ls-summe').textContent = formatEuro(gewaehlt().reduce((n, p) => n + p.betrag, 0)); };
  form.addEventListener('change', summe);
  summe();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const liste = gewaehlt();
    const einzugAm = form.einzugAm.value;
    try {
      const msgId = `LS-${heute.replace(/-/g, '')}-${uid().slice(0, 8)}`;
      const datei = painXml({ betrieb, posten: liste.map((p) => ({ betrag: p.betrag, mandat: p.mandat, nummer: p.zeile.nummer, endToEnd: p.zeile.nummer, zweck: `${RE_ART[p.zeile.typ]} ${p.zeile.nummer}${p.kunde.kundennummer ? ` Kd-Nr. ${p.kunde.kundennummer}` : ''}` })), einzugAm, msgId });
      await plattform.speichere(new Blob([datei], { type: 'application/xml' }), `${msgId}.xml`);
      const lastschrift = { eingereichtAm: heute, einzugAm, datei: msgId };
      const zahlung = { art: 'lastschrift', datei: msgId };
      for (const p of liste) {
        const pr = await store.get('projekte', p.zeile.projekt.id);
        if (!pr) continue;
        if (p.zeile.typ === 'rechnung') {
          const re = { ...pr.rechnung, lastschrift, ...(form.bezahlt.checked ? { bezahltAm: einzugAm, zahlung } : {}) };
          await speichereProjekt({ ...pr, rechnung: re, ...(form.bezahlt.checked ? { status: 'bezahlt' } : {}) });
        } else {
          const a = (pr.abschlaege || []).find((x) => x.nummer === p.zeile.nummer);
          if (a) await speichereProjekt(mitBeleg(pr, a, (x) => ({ ...x, lastschrift, ...(form.bezahlt.checked ? { bezahlt: true, bezahltAm: einzugAm, zahlung } : {}) })));
        }
      }
      for (const kid of new Set(liste.map((p) => p.kunde.id))) {
        const k = await store.get('kunden', kid);
        if (k?.sepa) await store.put('kunden', { ...k, sepa: { ...k.sepa, letzteNutzung: einzugAm } });
      }
      schliesseSheet();
      toast(`${liste.length} Lastschrift${liste.length === 1 ? '' : 'en'} über ${formatEuro(liste.reduce((n, p) => n + p.betrag, 0))} – Datei im Online-Banking hochladen`, 'ok');
      route({ scroll: window.scrollY });
    } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
  });
}

export async function renderTexte() {
  const liste = schlusstexte(betrieb);
  const texte = await aktuelleRechtstexte().catch(() => rechtstexte(betrieb, null));
  const quelle = (q) => (q === 'eigen' ? 'Eigener Text' : q === 'werkora' ? 'Aus Werkora übernommen (Werkora → Einstellungen)' : 'Mustertext von Crafturio');
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Schlusstexte, AGB & Widerruf</h1>
    <p class="mute">Lege mehrere Schlusstexte an und wähle beim Angebot oder bei der Rechnung, welcher darunter steht. AGB und Widerrufsbelehrung hängst du dort mit einem Haken als eigene Seiten an.</p>
    ${Object.entries(SCHLUSS_FUER).map(([fuer, name]) => {
      const eigene = liste.filter((t) => t.fuer === fuer);
      const vorschlaege = SCHLUSS_VORSCHLAEGE.filter((v) => v.fuer === fuer && !eigene.some((t) => t.text === v.text));
      return `<h2 class="h2">Schlusstexte für ${name} <small>${eigene.length || ''}</small></h2>
        ${eigene.length ? `<div class="karte">${eigene.map((t) => `
          <div class="zeile schluss-zeile">
            <button type="button" class="zeile-main" data-bearbeiten="${esc(t.id)}"><span class="zeile-titel">${esc(t.titel)}${t.standard ? ' <span class="badge">Standard</span>' : ''}</span><span class="zeile-sub">${esc(t.text)}</span></button>
            ${t.standard ? '' : `<button type="button" class="btn klein sekundaer" data-standard="${esc(t.id)}">Als Standard</button>`}
            <button type="button" class="rund" data-weg="${esc(t.id)}" aria-label="Schlusstext ${esc(t.titel)} löschen">✕</button>
          </div>`).join('')}</div>` : '<p class="mute">Noch keine Schlusstexte – dann steht nur der Pflichttext (z. B. Zahlungshinweis) im Beleg.</p>'}
        <div class="chip-reihe" style="margin-top:8px">
          <button type="button" class="chip" data-neu="${fuer}">＋ Eigener Text</button>
          ${vorschlaege.map((v) => `<button type="button" class="chip" data-vorschlag="${esc(SCHLUSS_VORSCHLAEGE.indexOf(v))}">＋ ${esc(v.titel)}</button>`).join('')}
        </div>`;
    }).join('')}

    <h2 class="h2">Anhänge</h2>
    <form id="af" class="karte" style="padding:14px">
      <label class="check"><input type="checkbox" name="agbBeiAngebot" ${betrieb.agbBeiAngebot !== false ? 'checked' : ''}> <span>AGB bei Angeboten, Nachträgen und Auftragsbestätigungen vorausgewählt</span></label>
      <label class="check"><input type="checkbox" name="abAutomatisch" ${betrieb.abAutomatisch !== false ? 'checked' : ''}> <span>Nach Online-Annahme automatisch eine Auftragsbestätigung (PDF) in die Projektablage legen und zum Senden vorschlagen</span></label>
      <label class="check"><input type="checkbox" name="agbBeiRechnung" ${betrieb.agbBeiRechnung ? 'checked' : ''}> <span>AGB bei Rechnungen vorausgewählt</span></label>
      <label class="check"><input type="checkbox" name="widerrufBeiPrivat" ${betrieb.widerrufBeiPrivat !== false ? 'checked' : ''}> <span>Widerrufsbelehrung bei Angeboten an Privatkunden vorausgewählt</span></label>
      <p class="mute klein">Die Vorauswahl lässt sich bei jedem Beleg ändern. Eine Widerrufsbelehrung brauchen Privatkunden, wenn der Vertrag außerhalb deiner Geschäftsräume (z. B. beim Kunden vor Ort) oder per E-Mail, Telefon oder Link geschlossen wird.</p>

      <label class="feld"><span>Allgemeine Geschäftsbedingungen <small class="mute">· ${esc(quelle(texte.agb.quelle))}</small></span>
        <textarea name="agbText" rows="8" placeholder="Leer lassen = ${esc(quelle(texte.agb.quelle === 'eigen' ? 'standard' : texte.agb.quelle))}">${esc(betrieb.agbText || '')}</textarea></label>
      <div class="reihe">
        <button type="button" class="btn klein sekundaer" data-einfuegen="agb">Aktuellen Text zum Bearbeiten einfügen</button>
        <button type="button" class="btn klein sekundaer" data-ansehen="agb">PDF-Vorschau</button>
      </div>

      <label class="feld" style="margin-top:14px"><span>Widerrufsbelehrung mit Muster-Formular <small class="mute">· ${esc(quelle(texte.widerruf.quelle))}</small></span>
        <textarea name="widerrufText" rows="8" placeholder="Leer lassen = ${esc(quelle(texte.widerruf.quelle === 'eigen' ? 'standard' : texte.widerruf.quelle))}">${esc(betrieb.widerrufText || '')}</textarea></label>
      <div class="reihe">
        <button type="button" class="btn klein sekundaer" data-einfuegen="widerruf">Aktuellen Text zum Bearbeiten einfügen</button>
        <button type="button" class="btn klein sekundaer" data-ansehen="widerruf">PDF-Vorschau</button>
      </div>
      <p class="mute klein">Zeilen, die mit „## “ beginnen, werden im PDF als Zwischenüberschrift gesetzt. Platzhalter im Mustertext ({firma}, {anschrift}, {telefon}, {email}) füllt die App mit deinen Firmendaten. Die Mustertexte sind keine Rechtsberatung – bitte vor dem ersten Einsatz von Kammer, Innung oder Anwalt prüfen lassen.</p>
      <button class="btn block" type="submit">Speichern</button>
    </form>`;

  const speichereListe = async (neu) => {
    await speichereBetrieb(schlusstexteUpdate(neu));
    route();
  };
  const textDialog = (vorlage) => {
    const s = sheet(`<h3>${vorlage.id ? 'Schlusstext bearbeiten' : `Neuer Schlusstext für ${SCHLUSS_FUER[vorlage.fuer]}`}</h3>
      <form id="stf">
        <label class="feld"><span>Name (nur für dich)</span><input name="titel" maxlength="80" required value="${esc(vorlage.titel || '')}" placeholder="z. B. Mit Termin"></label>
        <label class="feld"><span>Text</span><textarea name="text" rows="5" maxlength="2000" required>${esc(vorlage.text || '')}</textarea></label>
        <label class="check"><input type="checkbox" name="standard" ${vorlage.standard || !liste.some((t) => t.fuer === vorlage.fuer) ? 'checked' : ''}> <span>Standard für neue ${SCHLUSS_FUER[vorlage.fuer]}</span></label>
        <button class="btn block" type="submit">Speichern</button>
      </form>`);
    s.querySelector('#stf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = formularDaten(e.target);
      const eintrag = { id: vorlage.id || uid(), fuer: vorlage.fuer, titel: d.titel, text: d.text, standard: !!d.standard };
      let neu = vorlage.id ? liste.map((t) => (t.id === vorlage.id ? eintrag : t)) : [...liste, eintrag];
      if (eintrag.standard) neu = neu.map((t) => (t.fuer === eintrag.fuer && t.id !== eintrag.id ? { ...t, standard: false } : t));
      await speichereListe(neu);
    });
  };
  view.querySelectorAll('[data-neu]').forEach((b) => b.addEventListener('click', () => textDialog({ fuer: b.dataset.neu })));
  view.querySelectorAll('[data-vorschlag]').forEach((b) => b.addEventListener('click', () => textDialog({ ...SCHLUSS_VORSCHLAEGE[Number(b.dataset.vorschlag)], standard: false })));
  view.querySelectorAll('[data-bearbeiten]').forEach((b) => b.addEventListener('click', () => textDialog(liste.find((t) => t.id === b.dataset.bearbeiten))));
  view.querySelectorAll('[data-standard]').forEach((b) => b.addEventListener('click', async () => {
    const t = liste.find((x) => x.id === b.dataset.standard);
    await speichereListe(liste.map((x) => (x.fuer === t.fuer ? { ...x, standard: x.id === t.id } : x)));
  }));
  view.querySelectorAll('[data-weg]').forEach((b) => b.addEventListener('click', async () => {
    const t = liste.find((x) => x.id === b.dataset.weg);
    if (!(await bestaetigen(`Schlusstext „${t.titel}“ löschen? Bereits erstellte Rechnungen behalten ihren Text.`, { ja: 'Löschen' }))) return;
    await speichereListe(liste.filter((x) => x.id !== t.id));
  }));
  const form = view.querySelector('#af');
  view.querySelectorAll('[data-einfuegen]').forEach((b) => b.addEventListener('click', () => {
    const feld = form[b.dataset.einfuegen === 'agb' ? 'agbText' : 'widerrufText'];
    if (feld.value.trim()) { toast('Das Feld enthält schon einen eigenen Text.'); return; }
    feld.value = texte[b.dataset.einfuegen].text;
    feld.focus();
  }));
  view.querySelectorAll('[data-ansehen]').forEach((b) => b.addEventListener('click', () => {
    const art = b.dataset.ansehen;
    const feld = form[art === 'agb' ? 'agbText' : 'widerrufText'];
    const text = feld.value.trim() || texte[art].text;
    const titel = art === 'agb' ? 'Allgemeine Geschäftsbedingungen' : 'Widerrufsbelehrung';
    pdfSheet({ titel, erzeuge: async () => (await import('../pdf.js')).anhangPdf({ betrieb, anhaenge: [{ titel, text }] }) });
  }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formularDaten(form);
    await speichereBetrieb({
      abAutomatisch: !!d.abAutomatisch, agbBeiAngebot: !!d.agbBeiAngebot, agbBeiRechnung: !!d.agbBeiRechnung, widerrufBeiPrivat: !!d.widerrufBeiPrivat,
      agbText: String(d.agbText || '').trim(), widerrufText: String(d.widerrufText || '').trim(),
    });
    toast('Gespeichert', 'ok');
    route();
  });
}

export async function renderGutscheine() {
  const heute = heuteIso();
  const liste = [...gutscheinListe()].sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  const ue = gutscheinUebersicht(liste, heute);
  const marke = { offen: 'ok', teilweise: 'warn', eingeloest: 'grau', abgelaufen: 'rot', storniert: 'grau' };
  view.innerHTML = `${kopf({ zurueck: '#/rechnungen' })}
    <h1 class="h1">🎁 Gutscheine</h1>
    <p class="mute">Wertgutscheine mit Code verkaufen oder verschenken (z. B. zu Weihnachten), als PDF ausgeben und auf Rechnungen anrechnen. Eingelöst wird im Rechnungsbeleg über „Zahlung erfassen“ → „Gutschein einlösen“.</p>
    <div class="kacheln"><div class="kachel"><span class="kachel-titel">offener Restwert</span><b>${esc(formatEuro(ue.offenSumme))}</b><span class="kachel-sub">${ue.zaehler.offen + ue.zaehler.teilweise} Gutscheine</span></div><div class="kachel"><span class="kachel-titel">eingelöst</span><b>${ue.zaehler.eingeloest}</b></div></div>
    <button type="button" class="btn block" id="gs-neu">＋ Gutschein ausstellen</button>
    ${liste.length ? `<div class="karte" id="gs-liste" style="margin-top:12px">${liste.map((g) => { const st = gutscheinStatus(g, heute); return `<button type="button" class="zeile" data-gs="${esc(g.id)}"><span class="aufgabe-icon" aria-hidden="true">🎁</span><span class="zeile-main"><span class="zeile-titel">${esc(g.code)} · ${esc(formatEuro(g.wert))} <span class="marke ${marke[st]}">${esc(GUTSCHEIN_STATUS_NAME[st])}</span></span><span class="zeile-sub">${esc(formatDatum(g.datum))}${g.kaeufer ? ` · ${esc(g.kaeufer)}` : ''}${g.fuer ? ` → ${esc(g.fuer)}` : ''}${st === 'teilweise' ? ` · Rest ${esc(formatEuro(restwert(g)))}` : ''} · gültig bis ${esc(formatDatum(g.gueltigBis))}</span></span><span class="pfeil">›</span></button>`; }).join('')}</div>` : ''}
    <p class="mute klein" style="margin-top:12px">${esc(GUTSCHEIN_HINWEIS)}</p>`;
  view.querySelector('#gs-neu').addEventListener('click', () => gutscheinNeuSheet());
  view.querySelectorAll('[data-gs]').forEach((b) => b.addEventListener('click', () => gutscheinSheet(liste.find((g) => g.id === b.dataset.gs))));
}

function gutscheinNeuSheet() {
  const heute = heuteIso();
  const s = sheet(`<h3>🎁 Gutschein ausstellen</h3><form id="gsn-f" class="stack">
    <div class="reihe"><label class="feld"><span>Wert (€)</span><input name="wert" inputmode="decimal" required placeholder="50"></label><label class="feld"><span>Datum</span><input type="date" name="datum" value="${esc(heute)}" max="${esc(heute)}"></label></div>
    <label class="feld"><span>Käufer (optional)</span><input name="kaeufer" maxlength="120"></label>
    <label class="feld"><span>Für (steht auf dem Gutschein, optional)</span><input name="fuer" maxlength="120" placeholder="z. B. Familie Meier"></label>
    <label class="feld"><span>Anlass</span><select name="anlass">${GUTSCHEIN_ANLASS.map((a) => `<option>${esc(a)}</option>`).join('')}</select></label>
    <label class="feld"><span>Text auf dem Gutschein (optional)</span><input name="text" maxlength="300" placeholder="z. B. für einen Smart-Home-Check"></label>
    <label class="feld"><span>Gültig bis</span><input type="date" name="gueltigBis" value="${esc(standardGueltigBis(heute))}"></label>
    <div class="label">Bezahlt</div>
    <div class="chips-wrap">${[['bar', 'bar (Kassenbuch)'], ['ueberweisung', 'per Überweisung'], ['geschenkt', 'verschenkt (Werbung)']].map(([k, t], i) => `<label class="chip-radio"><input type="radio" name="bezahlt" value="${k}" ${i === 0 ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>
    <button class="btn block" type="submit">Ausstellen</button>
    <p class="mute klein">${esc(GUTSCHEIN_HINWEIS)}</p></form>`);
  s.querySelector('#gsn-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    try {
      const vorhanden = new Set(gutscheinListe().map((g) => g.code));
      let code = gutscheinCode();
      while (vorhanden.has(code)) code = gutscheinCode();
      const g = neuerGutschein(d, { id: uid(), code, heute, wer: meinName() });
      if (g.bezahlt === 'bar') {
        await kasseBuchen(({ nr, ids, eintraege }) => [kassenBuchung(gutscheinKasse(g), { id: ids[0], nr, eintraege, heute, von: meinName(), kleinunternehmer: !!betrieb.kleinunternehmer })]);
      }
      await speichereBetrieb({ gutscheine: [...gutscheinListe(), g].slice(-1000) });
      schliesseSheet();
      toast(`Gutschein ${g.code} ausgestellt`, 'ok');
      route();
      gutscheinSheet(g);
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

function gutscheinSheet(g) {
  if (!g) return;
  const heute = heuteIso();
  const st = gutscheinStatus(g, heute);
  const s = sheet(`<h3>🎁 ${esc(g.code)}</h3>
    <p class="mute" style="margin-top:-6px">${esc(formatEuro(g.wert))} · ${esc(GUTSCHEIN_STATUS_NAME[st])} · Rest ${esc(formatEuro(restwert(g)))}</p>
    ${(g.einloesungen || []).length ? `<div class="karte">${g.einloesungen.map((e) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(formatDatum(e.datum))} · ${esc(formatEuro(e.betrag))}</span><span class="zeile-sub">${esc(e.beleg || '')}</span></span></div>`).join('')}</div>` : ''}
    <button type="button" class="btn block" id="gs-pdf">📄 Gutschein als PDF</button>
    ${st === 'offen' ? '<button type="button" class="btn sekundaer block" id="gs-storno" style="margin-top:8px">Stornieren …</button>' : ''}`);
  s.querySelector('#gs-pdf').addEventListener('click', () => {
    pdfSheet({
      titel: `Gutschein ${g.code}`, untertitel: formatEuro(g.wert), kunde: null,
      erzeuge: async () => (await import('../pdf.js')).gutscheinPdf({ gutschein: g, betrieb }),
      mail: { betreff: `Ihr Gutschein über ${formatEuro(g.wert)}`, text: `Guten Tag,\n\nanbei Ihr Gutschein ${g.code} über ${formatEuro(g.wert)}. Einfach bei der nächsten Beauftragung den Code nennen.\n\nViele Grüße\n${betrieb.firmenname || ''}` },
    });
  });
  s.querySelector('#gs-storno')?.addEventListener('click', async () => {
    const grund = window.prompt('Grund für die Stornierung:', '');
    if (grund == null) return;
    try {
      await speichereBetrieb({ gutscheine: gutscheinStornieren(gutscheinListe(), g.id, { heute, grund }) });
      schliesseSheet();
      toast('Storniert – eine Bar-Einnahme ggf. im Kassenbuch stornieren', 'ok');
      route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderFreigaben() {
  const regel = freigabeRegel(betrieb);
  const projekte = (await store.list('projekte')).filter((p) => !p._geloescht);
  const offen = offeneFreigaben(projekte);
  const entschieden = projekte.filter((p) => p.angebotFreigabe?.entschieden).sort((a, b) => String(b.angebotFreigabe.entschieden.am).localeCompare(String(a.angebotFreigabe.entschieden.am))).slice(0, 10);
  const zeile = (p) => {
    const f = p.angebotFreigabe;
    return `<a class="zeile" href="#/p/${encodeURIComponent(p.id)}"><span class="aufgabe-icon" aria-hidden="true">${f.status === 'freigegeben' ? '✅' : f.status === 'abgelehnt' ? '✖' : '⏳'}</span><span class="zeile-main"><span class="zeile-titel">${esc(anzeigeTitel(p))}</span><span class="zeile-sub">${esc([formatEuro(f.netto) + ' netto', f.angefragtVon?.name, ...(f.gruende || [])].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></a>`;
  };
  view.innerHTML = `${kopf({ zurueck: '#/' })}
    <h1 class="h1">👀 Vier-Augen-Freigabe</h1>
    <p class="mute">Große oder knapp kalkulierte Angebote gibt der Chef frei, bevor sie rausgehen. Bis dahin sind Senden, PDF und Online-Link gesperrt; ändert sich das Angebot danach, braucht es eine neue Freigabe.</p>
    <form id="fr-f" class="karte stack" style="padding:12px">
      <label class="check"><input type="checkbox" name="aktiv" ${regel.aktiv ? 'checked' : ''} ${istAdmin() ? '' : 'disabled'}> Freigabe einschalten</label>
      <div class="reihe"><label class="feld"><span>ab Angebotssumme (netto, €)</span><input name="abBetrag" inputmode="decimal" value="${regel.abBetrag ? esc(String(regel.abBetrag).replace('.', ',')) : ''}" placeholder="z. B. 10.000" ${istAdmin() ? '' : 'disabled'}></label>
      <label class="feld"><span>oder Marge unter (%)</span><input name="unterMarge" inputmode="decimal" value="${regel.unterMarge ? esc(String(regel.unterMarge).replace('.', ',')) : ''}" placeholder="z. B. 15" ${istAdmin() ? '' : 'disabled'}></label></div>
      <label class="check"><input type="checkbox" name="fuerAlle" ${regel.fuerAlle ? 'checked' : ''} ${istAdmin() ? '' : 'disabled'}> Auch Angebote von Admins brauchen eine Freigabe (durch einen anderen Admin)</label>
      ${istAdmin() ? '<button class="btn block" type="submit">Speichern</button>' : '<p class="mute klein">Nur Admins können die Regel ändern.</p>'}
      <p class="mute klein">Marge = Deckungsbeitrag laut Kalkulation (Erlös minus Material, Lohnkosten aus den Firmendaten und Fremdleistung).</p>
    </form>
    <h2 class="h2">Wartet auf Freigabe <small>${offen.length || ''}</small></h2>
    ${offen.length ? `<div class="karte" id="fr-offen">${offen.map(zeile).join('')}</div>` : '<p class="mute">Nichts offen.</p>'}
    ${entschieden.length ? `<h2 class="h2">Zuletzt entschieden</h2><div class="karte">${entschieden.map(zeile).join('')}</div>` : ''}`;
  view.querySelector('#fr-f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const d = formularDaten(ev.target);
      await speichereBetrieb({ freigabeRegel: freigabeRegelAusEingabe({ ...d, aktiv: !!d.aktiv, fuerAlle: !!d.fuerAlle }) });
      toast('Gespeichert', 'ok'); route();
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderPreisblatt() {
  // Lazy Loading (Runde 36)
  const { preisblattEinstellungen, preisblattAusEingabe, preisblattAbschnitte } = await import('../preisblatt.js');
  if (mitarbeiterModus) { nurBuero(); return; }
  const pb = preisblattEinstellungen(betrieb);
  const zeile = (pr, i, x = {}, einheit = false) => `<div class="reihe pb-zeile"><label class="feld" style="flex:3"><span>${i ? '' : 'Bezeichnung'}</span><input name="${pr}name${i}" value="${esc(x.name || '')}" maxlength="120"></label>
    ${einheit ? `<label class="feld" style="flex:1"><span>${i ? '' : 'Einheit'}</span><input name="${pr}einheit${i}" value="${esc(x.einheit || '')}" maxlength="30" placeholder="pauschal"></label>` : ''}
    <label class="feld" style="flex:1"><span>${i ? '' : 'Preis netto €'}</span><input name="${pr}preis${i}" inputmode="decimal" value="${esc(x.preis === undefined ? '' : zahlText(x.preis))}"></label></div>`;
  const abs = preisblattAbschnitte(betrieb, { pb });
  view.innerHTML = `${kopf({ zurueck: '#/profil/belege' })}
    <h1 class="h1">🏷 Preisblatt für Kunden</h1>
    <p class="mute">Deine Preise auf einer Seite – für Hausverwaltungen, Gewerbekunden und als Anhang zum Angebot. Anfahrt und Zuschläge kommen aus <a href="#/firma">Anfahrtszonen</a> und <a href="#/notdienst">Notdienst</a>.</p>
    <form id="pbf" class="stack">
      <h2 class="h2">Stundensätze</h2>
      <div id="pb-saetze">${[...pb.saetze, {}].map((x, i) => zeile('s', i, x)).join('')}</div>
      <h2 class="h2">Pauschalen</h2>
      <div id="pb-pauschalen">${[...pb.pauschalen, {}, {}].map((x, i) => zeile('p', i, x, true)).join('')}</div>
      <div class="reihe">
        <label class="feld"><span>Abrechnungstakt (Min.)</span><input name="takt" inputmode="numeric" value="${esc(String(pb.takt))}"></label>
        <label class="feld"><span>Mindestzeit je Einsatz (Min.)</span><input name="mindest" inputmode="numeric" value="${esc(String(pb.mindest))}"></label>
        <label class="feld"><span>Gültig ab</span><input type="date" name="gueltigAb" value="${esc(pb.gueltigAb)}"></label>
      </div>
      <label class="feld"><span>Material</span><input name="material" value="${esc(pb.material)}" maxlength="300"></label>
      <label class="feld"><span>Weitere Hinweise (optional)</span><textarea name="hinweis" rows="2" maxlength="600">${esc(pb.hinweis)}</textarea></label>
      ${betrieb.kleinunternehmer ? '' : `<label class="check"><input type="checkbox" name="brutto" ${pb.brutto ? 'checked' : ''}> Preise inkl. ${esc(String(betrieb.steuersatz ?? 19))} % USt. zeigen (für Privatkunden)</label>`}
      <div class="reihe"><button class="btn" type="submit">Speichern</button><button class="btn sekundaer" type="button" id="pb-pdf">📄 Preisblatt als PDF</button></div>
    </form>
    <h2 class="h2">Vorschau</h2>
    ${abs.abschnitte.map((ab, i) => tabelleHtml(ab, i === 0 ? 'pb-vorschau' : '')).join('')}
    <ul class="mute klein">${abs.regeln.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`;
  const f = view.querySelector('#pbf');
  const speichern = async () => { const neu = preisblattAusEingabe(formularDaten(f)); await speichereBetrieb({ preisblatt: neu }); return neu; };
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await speichern(); toast('Preisblatt gespeichert', 'ok'); route({ scroll: window.scrollY }); } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelector('#pb-pdf').addEventListener('click', async () => {
    try {
      const neu = await speichern();
      const a = preisblattAbschnitte(betrieb, { pb: preisblattEinstellungen({ ...betrieb, preisblatt: neu }) });
      pdfSheet({ titel: 'Preisblatt', untertitel: a.untertitel, kunde: null, erzeuge: async () => (await import('../pdf.js')).berichtPdf({ betrieb, titel: a.titel, untertitel: a.untertitel, abschnitte: a.abschnitte, texte: a.regeln, dateiname: `Preisblatt_${heuteIso()}.pdf` }) });
    } catch (err) { toast(err.message, 'fehler'); }
  });
}

export async function renderForderungen() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden').catch(() => [])]);
  const km = new Map(kunden.map((k) => [k.id, k]));
  const posten = offenePosten(projekte.filter((p) => !p._geloescht), heute).filter((o) => o.ueberfaellig > 0);
  const zeilen = posten.map((o) => {
    const kunde = km.get(o.projekt.kundeId) || null;
    const auf = forderungsaufstellung(o.projekt, o.beleg, { betrieb, kunde, heute });
    return { o, kunde, auf };
  });
  const e = (x) => esc(formatEuro(x));
  view.innerHTML = `${kopf({ zurueck: '#/mahnlauf' })}
    <h1 class="h1">⚖️ Verzugszinsen & Mahnbescheid</h1>
    <p class="mute">Tagesgenaue Verzugszinsen je überfälliger Rechnung – mit Wechsel des Basiszinssatzes, Teilzahlungen (§ 367 BGB) und 40-€-Pauschale bei Firmen. Dazu die Forderungsaufstellung als PDF und die Angaben für den <b>Online-Mahnantrag</b>.</p>
    <div class="kacheln">
      <div class="kachel"><span class="kachel-titel">überfällig</span><b id="fo-anzahl">${zeilen.length}</b></div>
      <div class="kachel"><span class="kachel-titel">Zinsen bis heute</span><b id="fo-zinsen">${e(zeilen.reduce((n, z) => n + z.auf.zinsen, 0))}</b></div>
      <div class="kachel"><span class="kachel-titel">Forderung gesamt</span><b id="fo-gesamt">${e(zeilen.reduce((n, z) => n + z.auf.gesamt, 0))}</b></div>
    </div>
    <div class="karte" id="fo-liste" style="margin-top:12px">${zeilen.map(({ o, kunde, auf }, i) => `<button type="button" class="zeile" data-fo="${i}"><span class="zeile-main"><span class="zeile-titel">${esc(o.beleg.nummer || 'Rechnung')} · ${esc(kunde ? kundenName(kunde) : anzeigeTitel(o.projekt))}</span><span class="zeile-sub">${e(auf.offen.haupt)} offen · ${o.ueberfaellig} Tage überfällig · ${auf.verzugAb ? `Verzug ab ${esc(formatDatum(auf.verzugAb))} · Zinsen ${e(auf.zinsen)}` : 'noch kein Verzug (erst mahnen)'}${o.mahnstufe ? ` · ${o.mahnstufe}. Stufe` : ''}</span></span><span class="pfeil">›</span></button>`).join('') || '<p class="mute" style="padding:10px">Keine überfälligen Rechnungen. 🎉</p>'}</div>
    <p class="mute klein">${esc(FORDERUNG_HINWEIS)} Basiszinssatz: <a href="#/firma">Betrieb</a> (sonst eingebaute Tabelle der Bundesbank-Werte).</p>`;
  view.querySelectorAll('[data-fo]').forEach((b) => b.addEventListener('click', () => { const z = zeilen[Number(b.dataset.fo)]; forderungSheet(z.o.projekt, z.o.beleg, z.kunde); }));
}

export async function renderBauabzug() {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const jahr = Number(heute.slice(0, 4));
  const [projekte, kunden] = await Promise.all([store.list('projekte'), store.list('kunden')]);
  const fs = eigeneFreistellung(betrieb, heute);
  const u = bauabzugUebersicht(projekte, kunden, { betrieb, jahr });
  const u1 = bauabzugUebersicht(projekte, kunden, { betrieb, jahr: jahr - 1 });
  const firmen = kunden.filter((k) => !k._geloescht && bauabzugKunde(k));
  const aktiveIds = new Set(projekte.filter((p) => !p._geloescht && ['angenommen', 'berechnet'].includes(p.status)).map((p) => p.kundeId));
  const ohneMail = firmen.filter((k) => aktiveIds.has(k.id) && (!k.freistellungGesendet || (fs.n?.gueltigBis && k.freistellungGesendet.gueltigBis !== fs.n.gueltigBis)));
  const st = { ok: '✅ gültig', bald: '🟠 läuft bald ab', abgelaufen: '🔴 abgelaufen', fehlt: '🔴 nicht hinterlegt' };
  view.innerHTML = `${kopf({ zurueck: '#/forderungen' })}
    <h1 class="h1">🏗 Bauabzugsteuer (§ 48 EStG)</h1>
    <p class="mute">Unternehmer als Auftraggeber müssen 15 % von Bauleistungen einbehalten, wenn ihnen keine gültige Freistellungsbescheinigung vorliegt. Hier: eigene Bescheinigung, Versand an Firmenkunden und gebuchte Einbehalte.</p>
    <div class="karte" id="ba-eigen"><div class="zeile"><span class="zeile-main"><span class="zeile-titel">Eigene Freistellungsbescheinigung: ${st[fs.status]}</span><span class="zeile-sub">${fs.n ? `${fs.n.nummer ? `Nr. ${esc(fs.n.nummer)} · ` : ''}${fs.n.aussteller ? `${esc(fs.n.aussteller)} · ` : ''}${fs.n.gueltigBis ? `gültig bis ${esc(formatDatum(fs.n.gueltigBis))}` : 'ohne Ablauf'}` : 'Beim Finanzamt beantragen (Formular „Antrag auf Erteilung einer Freistellungsbescheinigung“) und als Firmennachweis hinterlegen.'}</span></span><a class="btn sekundaer klein" href="#/firmennachweise">Firmennachweise</a></div></div>
    <div class="kacheln" style="margin-top:12px">
      <div class="kachel"><span class="kachel-titel">Einbehalt ${jahr}</span><b id="ba-summe">${esc(formatEuro(u.einbehalt))}</b></div>
      <div class="kachel"><span class="kachel-titel">Einbehalt ${jahr - 1}</span><b>${esc(formatEuro(u1.einbehalt))}</b></div>
      <div class="kachel"><span class="kachel-titel">ohne Freistellung offen</span><b id="ba-risiko">${u.risiko.length}</b></div>
    </div>
    ${ohneMail.length ? `<h2 class="h2">Freistellung schicken <small>${ohneMail.length}</small></h2><div class="karte" id="ba-senden-liste">${ohneMail.map((k) => `<button type="button" class="zeile" data-ba-k="${esc(k.id)}"><span class="aufgabe-icon">✉️</span><span class="zeile-main"><span class="zeile-titel">${esc(kundenName(k))}</span><span class="zeile-sub">${k.freistellungGesendet ? `zuletzt ${esc(formatDatum(k.freistellungGesendet.datum))} – neue Bescheinigung schicken` : 'laufender Auftrag, noch nicht geschickt'}</span></span><span class="chev">›</span></button>`).join('')}</div>` : ''}
    <h2 class="h2">Rechnungen an Firmenkunden ${jahr}</h2>
    <div class="karte" id="ba-liste">${u.zeilen.map((z) => `<a class="zeile" href="#/p/${esc(z.p.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(z.beleg.nummer || '')} · ${esc(kundenName(z.kunde))}</span><span class="zeile-sub">${esc(formatDatum(z.beleg.datum))} · ${esc(formatEuro(z.betrag))}${z.einbehalt ? ` · einbehalten ${esc(formatEuro(z.einbehalt))}` : ''}${z.freigestellt ? ' · freigestellt' : ''}${z.risiko ? ' · <b class="warn-text">ohne Freistellung – Einbehalt möglich</b>' : ''}</span></span><span class="chev">›</span></a>`).join('') || '<p class="mute" style="padding:10px 14px">Keine Rechnungen an Firmenkunden in diesem Jahr.</p>'}</div>
    <p class="mute klein">Den Einbehalt bucht man an der Rechnung („🏗 15 % Einbehalt“). Kunden, die keine Unternehmer sind, behalten nichts ein; einzelne Kunden lassen sich in der Kundenakte ausnehmen. ${esc(BA_HINWEIS)}</p>`;
  view.querySelectorAll('[data-ba-k]').forEach((b) => b.addEventListener('click', () => freistellungSenden(kunden.find((k) => k.id === b.dataset.baK))));
}

export async function renderP35a(jahrRoh) {
  if (mitarbeiterModus) { nurBuero(); return; }
  const heute = heuteIso();
  const jahr = /^\d{4}$/.test(jahrRoh || '') ? Number(jahrRoh) : Number(heute.slice(0, 4)) - (heute.slice(5) <= '03-31' ? 1 : 0);
  const [kunden, projekte] = await Promise.all([store.list('kunden'), store.list('projekte')]);
  const liste = kunden.filter((k) => !k._geloescht && zeige35a(k, betrieb)).map((k) => ({ k, j: jahresbescheinigung(projekte, k, jahr) })).filter((x) => x.j.zeilen.length).sort((a, b) => kundenName(a.k).localeCompare(kundenName(b.k), 'de'));
  view.innerHTML = `${kopf({ zurueck: '#/rechnungen' })}
    <h1 class="h1">🏠 Lohnanteil § 35a ${jahr}</h1>
    <p class="mute">Auf Rechnungen an Privatkunden weist die App die Arbeits-, Fahrt- und Maschinenkosten automatisch aus. Hier gibt es die Jahresbescheinigung je Kunde – z. B. für Hausverwaltungen (Nebenkosten) oder auf Nachfrage.</p>
    <div class="reihe" style="gap:6px;margin-bottom:10px"><a class="btn sekundaer klein" href="#/p35a/${jahr - 1}">‹ ${jahr - 1}</a><a class="btn sekundaer klein" href="#/p35a/${jahr + 1}">${jahr + 1} ›</a></div>
    <div class="karte" id="p35a-liste">${liste.length ? liste.map(({ k, j }) => `<button type="button" class="zeile" data-p35a="${esc(k.id)}"><span class="zeile-main"><span class="zeile-titel">${esc(kundenName(k))}</span><span class="zeile-sub">${j.zeilen.length} Rechnung${j.zeilen.length === 1 ? '' : 'en'} · Arbeitskosten ${esc(formatEuro(j.summe))}${j.bar ? ` · ${j.bar} bar bezahlt (nicht begünstigt)` : ''}</span></span><span class="zeile-wert">${esc(formatEuro(j.abzug))}<small class="mute">Steuerermäßigung</small></span></button>`).join('') : '<p class="leer">Keine bezahlten Rechnungen an Privatkunden im Jahr.</p>'}</div>
    <label class="check" style="margin-top:12px"><input type="checkbox" id="p35a-aus" ${betrieb.p35aAus ? '' : 'checked'}> Lohnanteil auf Rechnungen an Privatkunden ausweisen</label>
    <p class="mute klein">Firmenkunden (z. B. WEG-Verwaltung) bekommen den Ausweis, wenn am Kunden „§ 35a ausweisen“ an ist. Als Arbeitskosten zählen Positionen der Art „Arbeit“ sowie Anfahrt, Maschinen und Entsorgung. ${esc(P35A_HINWEIS)}</p>`;
  view.querySelector('#p35a-aus').addEventListener('change', async (ev) => { await speichereBetrieb({ p35aAus: !ev.target.checked }); toast('Gespeichert', 'ok'); });
  view.querySelectorAll('[data-p35a]').forEach((b) => b.addEventListener('click', () => p35aPdf(liste.find((x) => x.k.id === b.dataset.p35a))));
}
