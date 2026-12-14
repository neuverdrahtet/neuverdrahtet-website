// Ansicht für Mitarbeiter (Werkora-Rolle „mitarbeiter“/„techniker“):
// nur die eigenen Baustellen, ohne Preise. Änderungen gehen als Meldung ans
// Büro (siehe baustelle.js), das sie ins Projekt übernimmt.
import { store, dateien, uid } from './store.js';
import { esc, toast, sheet, schliesseSheet, formularDaten, bildAlsBlob } from './ui.js';
import { formatDatum, formatMenge, heuteIso, WETTER } from './logik.js';
import { meldung, MELDUNG_ARTEN } from './baustelle.js';

const kopfzeile = (name) => `<div class="topbar team-kopf"><span class="mute klein">👷 ${esc(name || 'Mitarbeiter')}</span><button type="button" class="btn klein sekundaer" id="abmelden">Abmelden</button></div>`;

function naechsterTermin(b, heute = heuteIso()) {
  return (b.termine || []).filter((t) => t.datum >= heute).sort((x, y) => `${x.datum}${x.von}`.localeCompare(`${y.datum}${y.von}`))[0] || null;
}

const terminText = (t) => `${formatDatum(t.datum)}${t.von ? `, ${t.von}${t.bis ? `–${t.bis}` : ''} Uhr` : ''}${t.titel && t.titel !== 'Termin' ? ` · ${t.titel}` : ''}`;

export async function renderTeamZugang({ view, teile, nutzer, rolle, gemeinsam, abmelden }) {
  const maId = rolle?.mitarbeiterId;
  const name = rolle?.name || nutzer.email;
  if (!gemeinsam || !maId) {
    view.innerHTML = `${kopfzeile(name)}
      <div class="leer"><div class="leer-icon">👷</div>
      <p>${!maId ? 'Dein Konto ist in Werkora noch keinem Mitarbeiter zugeordnet. Bitte im Büro melden.' : 'Der Mitarbeiter-Zugang ist für diesen Betrieb nicht eingerichtet (gemeinsamer Datenbestand fehlt).'}</p></div>`;
    view.querySelector('#abmelden').addEventListener('click', abmelden);
    return;
  }
  if (teile[0] === 'b' && teile[1]) return renderBaustelle({ view, id: teile[1], nutzer, maId, name, abmelden });
  return renderListe({ view, maId, name, abmelden });
}

async function renderListe({ view, maId, name, abmelden }) {
  view.innerHTML = `${kopfzeile(name)}<h1 class="h1">Meine Baustellen</h1><p class="mute">Lade …</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  const liste = (await store.abfrage('baustellen', 'mitarbeiterIds', 'array-contains', maId))
    .map((b) => ({ b, t: naechsterTermin(b) }))
    .sort((x, y) => (x.t ? `${x.t.datum}${x.t.von}` : '9').localeCompare(y.t ? `${y.t.datum}${y.t.von}` : '9') || x.b.titel.localeCompare(y.b.titel));
  view.innerHTML = `${kopfzeile(name)}
    <h1 class="h1">Meine Baustellen</h1>
    ${liste.length ? `<div class="karte">${liste.map(({ b, t }) => `
      <a class="zeile" href="#/b/${encodeURIComponent(b.id)}" data-baustelle="${esc(b.id)}">
        <span class="zeile-main"><span class="zeile-titel">${esc(b.titel)}</span>
        <span class="zeile-sub">${esc([b.ort, t ? `📅 ${terminText(t)}` : ''].filter(Boolean).join(' · '))}</span></span><span class="pfeil">›</span></a>`).join('')}</div>`
      : '<div class="leer"><div class="leer-icon">🏗️</div><p>Dir ist gerade keine Baustelle zugeteilt.</p></div>'}
    <p class="mute klein">Du siehst nur die Baustellen, denen dich das Büro zugeteilt hat – ohne Preise und Rechnungen.</p>`;
  view.querySelector('#abmelden').addEventListener('click', abmelden);
}

async function renderBaustelle({ view, id, nutzer, maId, name, abmelden }) {
  let b;
  try { b = await store.get('baustellen', id); } catch { b = null; }
  if (!b || !(b.mitarbeiterIds || []).includes(maId)) {
    view.innerHTML = `${kopfzeile(name)}<div class="leer"><p>Diese Baustelle ist dir nicht (mehr) zugeteilt.</p><a class="btn" href="#/">Meine Baustellen</a></div>`;
    view.querySelector('#abmelden').addEventListener('click', abmelden);
    return;
  }
  const offen = (await store.abfrage('meldungen', 'mitarbeiterId', '==', maId).catch(() => [])).filter((m) => m.projektId === id)
    .sort((x, y) => String(y.am).localeCompare(String(x.am)));
  // Haken, die noch beim Büro liegen, schon anzeigen
  const checkOffen = {};
  for (const m of [...offen].reverse()) if (m.art === 'check') checkOffen[m.daten.punktId] = m.daten.an;
  const erledigtGemeldet = new Set(offen.filter((m) => m.art === 'mangelErledigt').map((m) => m.daten.mangelId));
  const k = b.kunde;
  const adresse = b.ort || [k?.strasse, [k?.plz, k?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const termine = (b.termine || []).filter((t) => t.datum >= heuteIso()).sort((x, y) => `${x.datum}${x.von}`.localeCompare(`${y.datum}${y.von}`));
  const maengelOffen = (b.maengel || []).filter((m) => m.status !== 'erledigt');

  view.innerHTML = `${kopfzeile(name)}
    <a href="#/" class="mute klein">‹ Meine Baustellen</a>
    <h1 class="h1 h1-detail">${esc(b.titel)}</h1>
    ${adresse ? `<p class="text">📍 <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}" target="_blank" rel="noopener">${esc(adresse)}</a></p>` : ''}
    ${k ? `<div class="chip-reihe">${k.telefon ? `<a class="chip" href="tel:${esc(String(k.telefon).replace(/[^\d+]/g, ''))}">📞 ${esc(k.ansprechpartner || k.name)}</a>` : `<span class="chip grau">👤 ${esc(k.name)}</span>`}</div>` : ''}
    ${b.beschreibung ? `<p class="text">${esc(b.beschreibung)}</p>` : ''}

    <div class="stack" style="margin:14px 0">
      <label class="btn block">📷 Foto aufnehmen<input type="file" accept="image/*" capture="environment" id="foto" hidden></label>
      <div class="reihe">
        <button type="button" class="btn sekundaer" id="tagebuch">📓 Tagebuch</button>
        <button type="button" class="btn sekundaer" id="mangel">⚠ Mangel</button>
        <button type="button" class="btn sekundaer" id="notiz">✎ Notiz</button>
      </div>
    </div>

    ${offen.length ? `<h2 class="h2">Gemeldet <small>${offen.length}</small></h2>
      <div class="karte">${offen.map((m) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(MELDUNG_ARTEN[m.art])}</span><span class="zeile-sub">${esc(meldungKurz(m, b))} · wartet auf Übernahme im Büro</span></span></div>`).join('')}</div>` : ''}

    <h2 class="h2">Termine</h2>
    ${termine.length ? `<div class="karte">${termine.map((t) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(terminText(t))}</span>${t.notiz ? `<span class="zeile-sub">${esc(t.notiz)}</span>` : ''}</span></div>`).join('')}</div>` : '<p class="mute">Keine kommenden Termine.</p>'}

    ${(b.leistungen || []).length ? `<h2 class="h2">Leistungen</h2><div class="karte">${b.leistungen.map((l) => `<div class="pos"><span class="pos-kopf"><span>${esc(l.bezeichnung)}</span><span>${esc(formatMenge(l.menge))} ${esc(l.einheit)}</span></span>${l.beschreibung ? `<span class="pos-sub">${esc(l.beschreibung)}</span>` : ''}</div>`).join('')}</div>` : ''}

    <h2 class="h2">Checkliste</h2>
    <div class="karte" id="checkliste">${(b.checkliste || []).map((c) => {
      const an = c.id in checkOffen ? checkOffen[c.id] : c.erledigt;
      return `<label class="check zeile"><input type="checkbox" data-check="${esc(c.id)}" ${an ? 'checked' : ''}> <span>${esc(c.text)}</span></label>`;
    }).join('')}</div>

    <h2 class="h2">Mängel <small>${maengelOffen.length || ''}</small></h2>
    ${maengelOffen.length ? `<div class="karte">${maengelOffen.map((m) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(m.text)}</span><span class="zeile-sub">${esc([m.ort, m.frist ? `bis ${formatDatum(m.frist)}` : ''].filter(Boolean).join(' · '))}</span></span>
      ${erledigtGemeldet.has(m.id) ? '<span class="mute klein">✓ gemeldet</span>' : `<button type="button" class="btn klein sekundaer" data-erledigt="${esc(m.id)}">Erledigt</button>`}</div>`).join('')}</div>` : '<p class="mute">Keine offenen Mängel.</p>'}

    <h2 class="h2">Bautagebuch</h2>
    ${(b.tagebuch || []).length ? `<div class="karte">${[...b.tagebuch].reverse().slice(0, 10).map((e) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(formatDatum(e.datum))}</span><span class="zeile-sub">${esc(e.arbeiten)}${e.besonderheiten ? ` · ${esc(e.besonderheiten)}` : ''}</span></span></div>`).join('')}</div>` : '<p class="mute">Noch keine Einträge.</p>'}`;

  const melde = async (art, daten, erfolg) => {
    const m = meldung({ id: uid(), projektId: id, mitarbeiterId: maId, uid: nutzer.uid, name, art, daten });
    await store.put('meldungen', m);
    toast(erfolg || 'Ans Büro gemeldet', 'ok');
  };
  const neu = () => { schliesseSheet(); return renderBaustelle({ view, id, nutzer, maId, name, abmelden }); };
  view.querySelector('#abmelden').addEventListener('click', abmelden);
  view.querySelectorAll('[data-check]').forEach((el) => el.addEventListener('change', async () => {
    try { await melde('check', { punktId: el.dataset.check, an: el.checked }, el.checked ? 'Abgehakt' : 'Haken entfernt'); } catch (err) { el.checked = !el.checked; toast(err.message, 'fehler'); }
  }));
  view.querySelectorAll('[data-erledigt]').forEach((el) => el.addEventListener('click', async () => {
    try { await melde('mangelErledigt', { mangelId: el.dataset.erledigt }, 'Als erledigt gemeldet'); neu(); } catch (err) { toast(err.message, 'fehler'); }
  }));
  const formular = (titel, felder, art, umwandeln) => {
    const s = sheet(`<h3>${titel}</h3><form id="mf">${felder}<button class="btn block" type="submit">Ans Büro senden</button></form>`);
    s.querySelector('#mf').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await melde(art, umwandeln(formularDaten(e.target))); neu(); } catch (err) { toast(err.message, 'fehler'); }
    });
  };
  view.querySelector('#tagebuch').addEventListener('click', () => formular('Bautagebuch', `
    <label class="feld"><span>Datum</span><input type="date" name="datum" value="${heuteIso()}" required></label>
    <label class="feld"><span>Was wurde gemacht?</span><textarea name="arbeiten" rows="4" required></textarea></label>
    <label class="feld"><span>Besonderheiten (optional)</span><textarea name="besonderheiten" rows="2"></textarea></label>
    <div class="reihe"><label class="feld"><span>Wetter</span><select name="wetter"><option value=""></option>${WETTER.map((w) => `<option>${esc(w)}</option>`).join('')}</select></label>
    <label class="feld"><span>Temperatur °C</span><input name="temperatur" inputmode="numeric"></label></div>`, 'tagebuch', (d) => d));
  view.querySelector('#mangel').addEventListener('click', () => formular('Mangel melden', `
    <label class="feld"><span>Was ist nicht in Ordnung?</span><textarea name="text" rows="3" required></textarea></label>
    <label class="feld"><span>Wo? (optional)</span><input name="ort" placeholder="z. B. Flur EG"></label>`, 'mangel', (d) => d));
  view.querySelector('#notiz').addEventListener('click', () => formular('Notiz ans Büro', `
    <label class="feld"><span>Notiz</span><textarea name="text" rows="4" required placeholder="z. B. Material fehlt, Kunde wünscht zusätzlich …"></textarea></label>`, 'notiz', (d) => d));
  view.querySelector('#foto').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      toast('Foto wird hochgeladen …');
      const blob = await bildAlsBlob(f, dateien.inline ? { maxSeite: 1024, qualitaet: 0.6 } : { maxSeite: 2000, qualitaet: 0.82 });
      const dateiId = uid();
      const dateiname = `Baustelle ${new Date().toISOString().slice(0, 16).replace('T', ' ')}.jpg`;
      const { pfad, url } = await dateien.hochladen(dateiId, dateiname, blob, 'image/jpeg');
      await melde('foto', { url, pfad, name: dateiname, mime: 'image/jpeg', groesse: blob.size }, 'Foto ans Büro geschickt');
      neu();
    } catch (err) { toast(err.message || 'Foto fehlgeschlagen', 'fehler'); }
  });
}

function meldungKurz(m, b) {
  const d = m.daten || {};
  if (m.art === 'tagebuch') return `${formatDatum(d.datum)}: ${d.arbeiten}`;
  if (m.art === 'mangel' || m.art === 'notiz') return d.text;
  if (m.art === 'mangelErledigt') return (b.maengel || []).find((x) => x.id === d.mangelId)?.text || 'Mangel';
  if (m.art === 'check') return `${(b.checkliste || []).find((c) => c.id === d.punktId)?.text || d.punktId}: ${d.an ? 'erledigt' : 'offen'}`;
  if (m.art === 'foto') return d.name;
  return '';
}
