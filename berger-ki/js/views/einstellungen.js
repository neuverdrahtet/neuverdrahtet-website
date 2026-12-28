// Seiten des Bereichs „einstellungen“ – aus app.js ausgelagert (Runde 36), wird beim ersten Aufruf nachgeladen.
import { ABMELDEN_STUFEN, abmeldenMinuten, abmeldenText, kiStandText } from '../sitzung.js';
import { CONFIG } from '../config.js';
import { EINLADUNG_TAGE, codeAnzeige, einladungsCode } from '../team.js';
import { KONTO_ROLLEN, PLATTFORM_SAMMLUNGEN, plattformDaten, protokoll, store, teamKonten, uid } from '../store.js';
import { RECHTE, profilAnwenden, profilName, profileFuerStufe, rechteSauber, profil as rollenProfil } from '../rollen.js';
import { VERBINDUNG_FELDER, setzeVerbindungen, verbindungenAusFormular, verbindungenAusWerkora } from '../verbindungen.js';
import * as auth from '../auth.js';
import { bestaetigen, esc, formularDaten, schliesseSheet, sheet, toast } from '../ui.js';
import { dekodiere } from '../datanorm.js';
import { formatDatum, formatEuro, heuteIso, kundenName } from '../logik.js';
import { kalender } from '../kalender.js';
import { ki } from '../ki.js';
import { plattform } from '../plattform.js';
import { werkora } from '../anbindung.js';
import { abmeldenSicher, autoAbmeldungStarten, betrieb, eigeneKonten, geheZu, istAdmin, kalEinst, kalEinstSetzen, kalenderAbgleich, kopf, meinName, mitarbeiterModus, nutzer, planeKalenderAbgleich, qrSvgCode, rolle, route, speichereBetrieb, speichereKunde, view } from '../app.js';

export async function renderKalender() {
  const e = kalEinst();
  const bereit = kalender.bereit();
  const eingerichtet = await kalender.vorbereiten().catch(() => false);
  const l = e.letzter;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Google Kalender</h1>
    <p class="mute">Alle Projekttermine – auch online gebuchte – erscheinen in deinem Google-Kalender, auf dem Handy wie am PC. Crafturio ist dabei führend: ändern oder löschen bitte in Crafturio, sonst wird es beim nächsten Abgleich zurückgesetzt. Deine eigenen Google-Termine bleiben unberührt und werden bei Terminvorschlägen als belegt berücksichtigt.</p>
    <div class="karte" style="padding:12px 14px">
      <p style="margin:0 0 10px"><b>${bereit ? '✓ Verbunden' : 'Nicht verbunden'}</b>${bereit && !kalender.demo ? '<span class="mute klein"> · Google meldet die Verbindung nach etwa einer Stunde ab; dann einmal neu verbinden.</span>' : ''}</p>
      ${eingerichtet ? `<button type="button" class="btn ${bereit ? 'sekundaer' : ''} block" id="kal-verbinden">${bereit ? '↻ Jetzt abgleichen' : '🗓 Mit Google Kalender verbinden'}</button>`
        : '<p class="fehler">Google ist noch nicht eingerichtet: Unter Benutzer & Rollen → Verbindungen die Google-Client-ID eintragen (dieselbe wie für Gmail). In der Google Cloud Console zusätzlich die „Google Calendar API“ aktivieren.</p>'}
      ${l?.zeit ? `<p class="mute klein" style="margin:8px 0 0">Letzter Abgleich: ${esc(new Date(l.zeit).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }))} · ${l.geschrieben ?? 0} übertragen, ${l.geloescht ?? 0} entfernt, ${l.unveraendert ?? 0} unverändert${(l.fehler || []).length ? ` · Fehler: ${esc(l.fehler.join('; '))}` : ''}</p>` : ''}
      ${l?.fehlerText ? `<p class="fehler klein">${esc(l.fehlerText)}</p>` : ''}
    </div>
    <form id="kal-form" class="karte" style="padding:12px 14px;margin-top:14px">
      <label class="check"><input type="checkbox" name="auto" ${e.auto ? 'checked' : ''}> Automatisch abgleichen, sobald Termine sich ändern</label>
      <label class="check"><input type="checkbox" name="belegt" ${e.belegt !== false ? 'checked' : ''}> Belegte Zeiten aus Google bei „Kunde wählt Termin“ auslassen</label>
      <label class="feld"><span>Kalender</span><input name="kalenderId" value="${esc(e.kalenderId === 'primary' ? '' : e.kalenderId)}" placeholder="leer = Hauptkalender; sonst Kalender-ID, z. B. …@group.calendar.google.com"></label>
      <p class="mute klein" style="margin-top:-4px">Für einen eigenen Firmenkalender: in Google Kalender → Einstellungen des Kalenders → „Kalender-ID“ kopieren. Übertragen werden Termine von 30 Tagen zurück bis ein Jahr voraus.</p>
      <button type="submit" class="btn sekundaer block">Speichern</button>
      ${bereit && !kalender.demo ? '<button type="button" class="btn sekundaer block" id="kal-trennen" style="margin-top:8px">Verbindung trennen</button>' : ''}
    </form>`;
  view.querySelector('#kal-verbinden')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    try {
      await kalender.verbinden();
      await kalenderAbgleich({ melden: true });
    } catch (err) { toast(err.message, 'fehler'); }
    route({ scroll: window.scrollY });
  });
  view.querySelector('#kal-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const id = f.kalenderId.value.trim();
    if (id && !/^[\w.@+-]{3,200}$/.test(id)) { toast('Die Kalender-ID sieht nicht richtig aus.', 'fehler'); return; }
    kalEinstSetzen({ auto: f.auto.checked, belegt: f.belegt.checked, kalenderId: id || 'primary' });
    toast('Gespeichert', 'ok');
    if (f.auto.checked && kalender.bereit()) planeKalenderAbgleich(100);
    route({ scroll: window.scrollY });
  });
  view.querySelector('#kal-trennen')?.addEventListener('click', () => { kalender.trennen(); toast('Google Kalender getrennt', 'ok'); route(); });
}

export async function renderBenutzer() {
  if (!eigeneKonten() || !istAdmin()) { view.innerHTML = `${kopf({ zurueck: '#/profil' })}<p class="mute">Nur für Admins.</p>`; return; }
  const [konten, einladungen, zugang, verb] = await Promise.all([
    teamKonten.konten().catch(() => []), teamKonten.einladungen().catch(() => []),
    teamKonten.einstellung('zugang'), teamKonten.einstellung('verbindungen'),
  ]);
  const werkoraAn = zugang?.werkoraLogin !== false;
  const jetzt = new Date().toISOString();
  const ich = nutzer.uid;
  const sortiert = [...konten].sort((a, b) => ['admin', 'buero', 'mitarbeiter'].indexOf(a.rolle) - ['admin', 'buero', 'mitarbeiter'].indexOf(b.rolle) || String(a.name || a.email).localeCompare(String(b.name || b.email), 'de'));
  const offen = einladungen.filter((e) => !e.eingeloestVon && String(e.ablaufAm) > jetzt && e.rolle && e.rolle !== 'mitarbeiter');
  const admins = konten.filter((k) => k.rolle === 'admin').length;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Benutzer & Rollen</h1>
    <p class="mute" style="margin-top:-12px">Wer ${esc(CONFIG.appName)} nutzen darf, steht hier – unabhängig von Werkora. Jede Rolle hat eine Grundstufe: <strong>Admin</strong> (alles inkl. Benutzer und Verbindungen), <strong>Büro</strong> (mit einstellbaren Rechten) oder <strong>Mitarbeiter</strong> (nur zugeteilte Baustellen, Termine und eigene Zeiten; Einladung unter Mitarbeiter › Name › App-Zugang). Die Personalakte (Steuer-ID, Lohn, Gesundheitsdaten …) sehen nur Konten mit dem Recht „Personalakte“ – das prüft auch der Server.</p>
    <div class="karte">${sortiert.map((k) => `
      <div class="zeile">
        <span class="zeile-main"><span class="zeile-titel">${esc(k.name || k.email || k.uid)}${k.uid === ich ? ' <small class="mute">(du)</small>' : ''}</span>
          <span class="zeile-sub">${esc([k.name ? k.email : '', k.quelle === 'werkora' ? 'aus Werkora übernommen' : 'per Einladung', `seit ${formatDatum(String(k.seit || '').slice(0, 10))}`].filter(Boolean).join(' · '))}</span></span>
        ${k.rolle === 'mitarbeiter' || k.uid === ich ? `<span class="chip">${esc(profilName(k, KONTO_ROLLEN))}</span>` : `<select data-rolle="${esc(k.uid)}" aria-label="Rolle von ${esc(k.name || k.email)}">${profilOptionen(k)}</select>${k.rolle === 'buero' ? `<button type="button" class="btn klein sekundaer" data-rechte="${esc(k.uid)}">Rechte${Array.isArray(k.rechte) ? ` (${k.rechte.length})` : ''}</button>` : ''}`}
        ${k.uid !== ich ? `<label class="check klein" title="Ohne Code aus der Authenticator-App kein Zugriff auf Betriebsdaten"><input type="checkbox" data-mfa="${esc(k.uid)}" ${k.mfaPflicht ? 'checked' : ''}> 2FA Pflicht</label>` : (k.mfaPflicht ? '<span class="chip">2FA Pflicht</span>' : '')}
        ${k.uid === ich ? '' : `<button type="button" class="rund" data-konto-weg="${esc(k.uid)}" aria-label="Zugang von ${esc(k.name || k.email)} entfernen">✕</button>`}
      </div>`).join('') || '<p class="mute" style="padding:14px 0">Noch keine Konten.</p>'}</div>

    <h2 class="h2">Einladen</h2>
    ${offen.length ? `<div class="karte">${offen.map((e) => `<div class="zeile"><span class="zeile-main"><span class="zeile-titel">${esc(e.name || 'Einladung')} · ${esc(KONTO_ROLLEN[e.rolle])}</span><span class="zeile-sub einladung-code">${esc(codeAnzeige(e.code))} · gültig bis ${esc(formatDatum(String(e.ablaufAm).slice(0, 10)))}</span></span>
      <button type="button" class="btn klein" data-teilen="${esc(e.code)}" data-name="${esc(e.name || '')}">Senden</button><button type="button" class="rund" data-einl-weg="${esc(e.code)}" aria-label="Einladung zurückziehen">✕</button></div>`).join('')}</div>` : ''}
    <form id="einl-form" class="karte" style="padding:14px">
      <div class="reihe">
        <label class="feld"><span>Name</span><input name="name" required maxlength="80" placeholder="z. B. Sabine (Büro)"></label>
        <label class="feld"><span>Rolle</span><select name="profil">${[...profileFuerStufe('buero'), ...profileFuerStufe('admin')].map((p) => `<option value="${p.k}">${esc(p.name)}</option>`).join('')}</select></label>
      </div>
      <button class="btn block" type="submit">✉ Einladung erstellen</button>
      <p class="mute klein" style="margin-bottom:0">Die Person öffnet den Link, legt mit ihrer E-Mail ein Konto an (oder meldet sich an) und ist freigeschaltet. Der Code gilt ${EINLADUNG_TAGE} Tage und nur einmal.</p>
    </form>

    <h2 class="h2">Anmeldung über Werkora</h2>
    <div class="karte" style="padding:14px">
      <label class="check"><input type="checkbox" id="werkora-login" ${werkoraAn ? 'checked' : ''} ${werkora.verfuegbar || !werkoraAn ? '' : 'disabled'}> <span>Werkora-Konten (Admin, Büro, Mitarbeiter) dürfen sich weiter anmelden und werden dabei als Konto übernommen</span></label>
      <p class="mute klein" style="margin-bottom:0">${werkoraAn
        ? 'Zum Abkoppeln von Werkora ausschalten – danach zählen nur noch die Konten oben. Wer noch fehlt, vorher einmal anmelden lassen oder einladen.'
        : 'Ausgeschaltet: Werkora-Rollen haben keinen Einfluss mehr auf den Zugang. Die Daten-Übernahme aus Werkora funktioniert weiter, solange dein Werkora-Konto lesen darf.'}</p>
    </div>

    <h2 class="h2">Verbindungen</h2>
    <form id="verb-form" class="karte" style="padding:14px">
      <p class="mute klein" style="margin-top:0">${verb?.uebernommenAm ? `Aus Werkora übernommen am ${esc(formatDatum(String(verb.uebernommenAm).slice(0, 10)))}. ` : ''}Diese Angaben nutzt ${esc(CONFIG.appName)} statt der Werkora-Einstellungen.</p>
      ${VERBINDUNG_FELDER.map(([feld, label, ph]) => feld === 'lexwareSecret'
        ? `<label class="feld"><span>${label}</span><input name="${feld}" type="password" autocomplete="new-password" placeholder="${verb?.lexwareSecret ? '•••••• (gespeichert – leer lassen zum Behalten)' : ''}"></label>`
        : `<label class="feld"><span>${label}</span><input name="${feld}" value="${esc(verb?.[feld] || '')}" placeholder="${esc(ph)}" ${feld.endsWith('Url') ? 'inputmode="url"' : ''}></label>`).join('')}
      <div class="reihe">
        <button class="btn" type="submit">Speichern</button>
        ${werkora.verfuegbar ? '<button type="button" class="btn sekundaer" id="verb-werkora">Aus Werkora übernehmen</button>' : ''}
      </div>
    </form>`;

  const fehler = (err) => toast(err.message || String(err), 'fehler');
  view.querySelectorAll('[data-rolle]').forEach((sel) => sel.addEventListener('change', async () => {
    const k = konten.find((x) => x.uid === sel.dataset.rolle);
    const aenderung = profilAnwenden(sel.value);
    if (k.rolle === 'admin' && aenderung.rolle !== 'admin' && admins <= 1) { toast('Es muss mindestens einen Admin geben.', 'fehler'); route(); return; }
    try { await teamKonten.aendereKonto(k.uid, aenderung); protokoll.schreibe('rechte', { ziel: `${k.name || k.email}: ${rollenProfil(sel.value).name}`, name: meinName() }); toast(`${k.name || k.email} ist jetzt ${rollenProfil(sel.value).name}`, 'ok'); route(); } catch (err) { fehler(err); route(); }
  }));
  view.querySelectorAll('[data-mfa]').forEach((c) => c.addEventListener('change', async () => {
    const k = konten.find((x) => x.uid === c.dataset.mfa);
    if (c.checked && !(await bestaetigen(`${k.name || k.email} kommt dann nur noch mit dem Code aus einer Authenticator-App an die Betriebsdaten. Ist die Zwei-Faktor-Anmeldung dort noch nicht eingerichtet, führt die App beim nächsten Start dorthin.`, { ja: '2FA verlangen' }))) { c.checked = false; return; }
    try { await teamKonten.setzeMfaPflicht(k.uid, c.checked); protokoll.schreibe('zweifaktor', { ziel: `${k.name || k.email}: Pflicht ${c.checked ? 'an' : 'aus'}`, name: meinName() }); toast(c.checked ? '2FA ist für dieses Konto Pflicht' : '2FA-Pflicht aufgehoben', 'ok'); } catch (err) { c.checked = !c.checked; fehler(err); }
  }));
  view.querySelectorAll('[data-rechte]').forEach((b) => b.addEventListener('click', () => rechteSheet(konten.find((x) => x.uid === b.dataset.rechte))));
  view.querySelectorAll('[data-konto-weg]').forEach((b) => b.addEventListener('click', async () => {
    const k = konten.find((x) => x.uid === b.dataset.kontoWeg);
    const hinweis = werkoraAn && k.quelle === 'werkora' ? ' Solange die Anmeldung über Werkora an ist, wird das Konto beim nächsten Login wieder übernommen – dafür in Werkora die Rolle entziehen oder die Werkora-Anmeldung ausschalten.' : '';
    if (!(await bestaetigen(`Zugang von ${k.name || k.email} entfernen?${hinweis}`, { ja: 'Entfernen' }))) return;
    try { await teamKonten.entferneKonto(k.uid); toast('Zugang entfernt', 'ok'); route(); } catch (err) { fehler(err); }
  }));
  const teilen = async (code, name) => {
    const link = `${location.origin}${location.pathname}?einladung=${code}`;
    const text = `Hallo ${name || ''}, hier ist dein Zugang zu ${CONFIG.appName} von ${betrieb.firmenname || 'uns'}: ${link}\nKonto mit deiner E-Mail anlegen oder anmelden – fertig. Falls nach dem Code gefragt wird: ${codeAnzeige(code)}. Er gilt ${EINLADUNG_TAGE} Tage und nur einmal.`;
    if (navigator.share) { try { await navigator.share({ title: 'Einladung', text }); return; } catch (err) { if (err?.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast('Einladung kopiert – jetzt per WhatsApp oder E-Mail schicken', 'ok'); } catch { toast(`Code: ${codeAnzeige(code)}`, 'ok'); }
  };
  view.querySelectorAll('[data-teilen]').forEach((b) => b.addEventListener('click', () => teilen(b.dataset.teilen, b.dataset.name)));
  view.querySelectorAll('[data-einl-weg]').forEach((b) => b.addEventListener('click', async () => {
    try { await teamKonten.entferneEinladung(b.dataset.einlWeg); route(); } catch (err) { fehler(err); }
  }));
  view.querySelector('#einl-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { name, profil: pk } = formularDaten(e.target);
    const vorgabe = profilAnwenden(pk);
    e.target.querySelector('button').disabled = true;
    try {
      const code = einladungsCode();
      await teamKonten.einladen({ code, name, rolle: vorgabe.rolle, profil: vorgabe.profil, rechte: vorgabe.rolle === 'buero' ? vorgabe.rechte : null, tage: EINLADUNG_TAGE });
      await teilen(code, name);
      route();
    } catch (err) { fehler(err); e.target.querySelector('button').disabled = false; }
  });
  view.querySelector('#werkora-login').addEventListener('change', async (e) => {
    const an = e.target.checked;
    if (!an && !(await bestaetigen(`Anmeldung über Werkora ausschalten? Danach haben nur noch die ${konten.length} Konten oben Zugang (${admins} Admin${admins === 1 ? '' : 's'}). Werkora-Konten ohne eigenes Konto werden ausgesperrt.`, { ja: 'Ausschalten' }))) { e.target.checked = true; return; }
    try { await teamKonten.setzeEinstellung('zugang', { werkoraLogin: an }); toast(an ? 'Werkora-Anmeldung wieder an' : 'Crafturio ist jetzt von Werkora-Rollen unabhängig', 'ok'); route(); } catch (err) { fehler(err); route(); }
  });
  const verbForm = view.querySelector('#verb-form');
  verbForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const v = verbindungenAusFormular(formularDaten(verbForm), verb || {});
      const gespeichert = await teamKonten.setzeEinstellung('verbindungen', { ...v, ...(verb?.uebernommenAm ? { uebernommenAm: verb.uebernommenAm } : {}) });
      setzeVerbindungen(gespeichert);
      toast('Verbindungen gespeichert', 'ok');
      route();
    } catch (err) { fehler(err); }
  });
  view.querySelector('#verb-werkora')?.addEventListener('click', async () => {
    const aus = verbindungenAusWerkora(await werkora.einstellungen(), { kiAnhang: CONFIG.kiApiUrlAusFirestore?.anhang || '' });
    if (!Object.keys(aus).length) { toast('In Werkora sind keine Verbindungen lesbar.', 'fehler'); return; }
    try {
      const gespeichert = await teamKonten.setzeEinstellung('verbindungen', { ...(verb || {}), ...aus, uebernommenAm: new Date().toISOString() });
      setzeVerbindungen(gespeichert);
      toast('Aus Werkora übernommen', 'ok');
      route();
    } catch (err) { fehler(err); }
  });
}

async function mitFrischerAnmeldung(aktion) {
  try { return await aktion(); } catch (err) {
    if (err.code !== 'neu-anmelden') throw err;
    await new Promise((ok, abbruch) => {
      const s = sheet(`<h3>Passwort bestätigen</h3>
        <p class="mute">Für diese Änderung verlangt die Anmeldung zur Sicherheit noch einmal dein Passwort.</p>
        <form id="reauth"><label class="feld"><span>Passwort</span><input name="passwort" type="password" autocomplete="current-password" required></label>
        <button class="btn block" type="submit">Bestätigen</button></form>`);
      let fertig = false;
      // Sheet ohne Bestätigen geschlossen (Hintergrund, Esc) → abbrechen
      const wache = setInterval(() => { if (!s.isConnected) { clearInterval(wache); if (!fertig) abbruch(Object.assign(new Error('Abgebrochen'), { code: 'abgebrochen' })); } }, 300);
      s.querySelector('#reauth').addEventListener('submit', async (e) => {
        e.preventDefault();
        try { await auth.zweiFaktor.erneutAnmelden(e.target.passwort.value); fertig = true; schliesseSheet(); ok(); } catch (er) { toast(er.message, 'fehler'); }
      });
    });
    return aktion();
  }
}

export async function renderSicherheit({ pflicht = false } = {}) {
  // Lazy Loading (Runde 36)
  const { schluesselGruppen } = await import('../zweifaktor.js');
  view.innerHTML = `${kopf({ zurueck: pflicht ? '#/' : '#/profil' })}<h1 class="h1">Sicherheit</h1><p class="mute">Lade …</p>`;
  let st;
  try { st = await auth.zweiFaktor.status(); } catch (err) { view.querySelector('.mute').textContent = err.message; return; }
  if (st.demo) {
    view.innerHTML = `${kopf({ zurueck: '#/profil' })}<h1 class="h1">Sicherheit</h1><p class="hinweis-band">Im Demo-Modus gibt es keine Anmeldung und damit keine Zwei-Faktor-Anmeldung.</p>${await sicherheitZusatz(null)}`;
    sicherheitZusatzBinden(null);
    return;
  }
  const f = st.faktor;
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">Sicherheit</h1>
    <p class="mute" style="margin-top:-12px">Angemeldet als ${esc(st.email)}</p>
    ${!st.verifiziert ? `<div class="karte" style="padding:16px;margin-bottom:16px">
      <h2 class="h2" style="margin-top:0">E-Mail-Adresse bestätigen</h2>
      <p class="mute">Vor der Zwei-Faktor-Anmeldung muss deine E-Mail-Adresse bestätigt sein. Du bekommst dazu eine E-Mail mit einem Link.</p>
      <div class="stack"><button type="button" class="btn block" id="tf-mail">Bestätigungs-E-Mail senden</button>
      <button type="button" class="btn sekundaer block" id="tf-neu">Ich habe bestätigt – aktualisieren</button></div>
    </div>` : ''}
    <div class="karte" style="padding:16px">
      <h2 class="h2" style="margin-top:0">🔐 Zwei-Faktor-Anmeldung</h2>
      <p class="mute">Zusätzlich zum Passwort fragt ${esc(CONFIG.appName)} bei der Anmeldung nach einem Code aus einer Authenticator-App (z. B. Google Authenticator, Microsoft Authenticator, 1Password). Wer nur dein Passwort kennt, kommt dann nicht an Kunden, Angebote und Rechnungen.</p>
      ${f ? `<p><span class="marke ok">✓ aktiv</span> ${esc(f.name)}${f.seit ? ` · seit ${esc(formatDatum(String(new Date(f.seit).toISOString()).slice(0, 10)))}` : ''}</p>
        <button type="button" class="btn gefahr block" id="tf-aus">Ausschalten</button>`
      : `<p><span class="marke grau">nicht aktiv</span></p>
        <button type="button" class="btn block" id="tf-an" ${st.verifiziert ? '' : 'disabled'}>Einrichten</button>`}
      <p class="mute klein" style="margin-top:12px">Gilt für dein Konto, also auch für andere Programme mit derselben Anmeldung (z. B. Werkora). Jeder im Team richtet sie für sein eigenes Konto ein.</p>
    </div>
    ${pflicht ? `<p class="hinweis-band" style="margin-top:16px">Nach dem Einrichten bitte <strong>abmelden und neu anmelden</strong> – mit dem Code aus der App. Erst dann gibt der Server die Daten frei.</p>
      <button type="button" class="btn sekundaer block" id="tf-neu-anmelden" style="margin-top:8px">Abmelden und neu anmelden</button>` : await sicherheitZusatz(f)}`;
  view.querySelector('#tf-neu-anmelden')?.addEventListener('click', () => abmeldenSicher());
  sicherheitZusatzBinden(f);
  view.querySelector('#tf-mail')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { await auth.zweiFaktor.sendeBestaetigung(); toast('E-Mail gesendet – bitte den Link darin öffnen und dann „aktualisieren“ tippen.', 'ok'); } catch (err) { toast(err.message, 'fehler'); }
    e.target.disabled = false;
  });
  view.querySelector('#tf-neu')?.addEventListener('click', async () => {
    try { await auth.zweiFaktor.aktualisiere(); } catch (err) { toast(err.message, 'fehler'); return; }
    const neu = await auth.zweiFaktor.status();
    toast(neu.verifiziert ? 'E-Mail-Adresse ist bestätigt.' : 'Noch nicht bestätigt – bitte zuerst den Link in der E-Mail öffnen.', neu.verifiziert ? 'ok' : 'fehler');
    route();
  });
  view.querySelector('#tf-aus')?.addEventListener('click', async () => {
    if (!await bestaetigen('Zwei-Faktor-Anmeldung ausschalten? Dein Konto ist dann nur noch durch das Passwort geschützt.', { ja: 'Ausschalten', gefahr: true })) return;
    if (rolle?.konto?.mfaPflicht) { toast('Für dein Konto ist die Zwei-Faktor-Anmeldung Pflicht. Ausschalten geht erst, wenn die Pflicht aufgehoben ist.', 'fehler'); return; }
    try { await mitFrischerAnmeldung(() => auth.zweiFaktor.deaktiviere(f.uid)); protokoll.schreibe('zweifaktor', { ziel: 'ausgeschaltet', name: rolle?.name || nutzer?.email || '' }); toast('Zwei-Faktor-Anmeldung ausgeschaltet', 'ok'); route(); } catch (err) { if (err.code !== 'abgebrochen') toast(err.message, 'fehler'); }
  });
  view.querySelector('#tf-an')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    let g;
    try { g = await mitFrischerAnmeldung(() => auth.zweiFaktor.starte(CONFIG.appName)); } catch (err) {
      e.target.disabled = false;
      if (err.code !== 'abgebrochen') toast(`Einrichtung nicht möglich: ${err.message}`, 'fehler');
      return;
    }
    e.target.disabled = false;
    const s = sheet(`<h3>Zwei-Faktor-Anmeldung einrichten</h3>
      <ol class="tf-schritte">
        <li>Authenticator-App öffnen (z. B. Google Authenticator) und „Konto hinzufügen“ bzw. ＋ tippen.</li>
        <li>Diesen QR-Code scannen. Auf dem Handy, mit dem du gerade arbeitest: den Schlüssel kopieren oder abtippen.</li>
        <li>Den 6-stelligen Code aus der App hier eingeben.</li>
      </ol>
      <div class="tf-qr-box">${qrSvgCode(g.uri, 'QR-Code für die Authenticator-App')}</div>
      <p class="mute klein" style="text-align:center">Schlüssel: <code id="tf-schluessel" style="user-select:all">${esc(schluesselGruppen(g.schluessel))}</code> <button type="button" class="link-knopf" id="tf-kopie">kopieren</button></p>
      <form id="tf-form"><label class="feld"><span>Code aus der App</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></label>
      <button class="btn block" type="submit">Einschalten</button></form>`);
    s.querySelector('#tf-kopie').addEventListener('click', async () => { try { await navigator.clipboard.writeText(g.schluessel); toast('Schlüssel kopiert', 'ok'); } catch { toast('Bitte den Schlüssel markieren und kopieren.'); } });
    s.querySelector('#tf-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const btn = ev.target.querySelector('button[type=submit]');
      btn.disabled = true;
      try {
        await mitFrischerAnmeldung(() => auth.zweiFaktor.bestaetige(ev.target.code.value));
        toast('Zwei-Faktor-Anmeldung ist eingeschaltet', 'ok');
        protokoll.schreibe('zweifaktor', { ziel: 'eingerichtet', name: rolle?.name || nutzer?.email || '' });
        schliesseSheet();
        route();
      } catch (err) { btn.disabled = false; if (err.code !== 'abgebrochen') toast(err.message, 'fehler'); }
    });
  });
}

const csvStand = { art: 'kunden', datei: '', tabelle: null, zuordnung: {}, modus: 'ueberspringen', kiLaeuft: false };

async function csvKiZuordnung(m, { meldenOhneTreffer = false } = {}) {
  const st = csvStand;
  const tab = st.tabelle;
  if (!tab || st.kiLaeuft || Object.keys(st.zuordnung).length >= tab.kopf.length) return;
  st.kiLaeuft = true;
  if (plattform.pfad().includes('csvimport')) route();
  try {
    const r = await ki.spalten(m.spaltenAnfrage(st.art, tab.kopf, tab.zeilen));
    if (st.tabelle !== tab) return; // inzwischen andere Datei
    const { zuordnung, dazu } = m.zuordnungZusammen(st.zuordnung, r.zuordnung);
    st.zuordnung = zuordnung;
    if (dazu) toast(`KI hat ${dazu} weitere Spalte${dazu === 1 ? '' : 'n'} zugeordnet – bitte kurz prüfen`, 'ok');
    else if (meldenOhneTreffer) toast('Die KI hat keine weiteren sicheren Zuordnungen gefunden.');
  } catch (err) {
    if (meldenOhneTreffer) toast(`KI nicht erreichbar: ${err.message}`, 'fehler');
  } finally {
    st.kiLaeuft = false;
    if (plattform.pfad().includes('csvimport')) route();
  }
}

export async function renderCsvImport() {
  const st = csvStand;
  const m = await import('../csvimport.js');
  const art = m.CSV_ARTEN[st.art];
  const vorhandene = st.tabelle ? (st.art === 'kunden' ? await store.list('kunden') : await store.list('preise')).filter((x) => !x._geloescht) : [];
  const vorschau = st.tabelle ? (st.art === 'kunden' ? m.kundenVorschau(st.tabelle.zeilen, st.zuordnung, vorhandene) : m.artikelVorschau(st.tabelle.zeilen, st.zuordnung, vorhandene)) : [];
  const neu = vorschau.filter((v) => !v.fehler && !v.dublette);
  const dubl = vorschau.filter((v) => v.dublette);
  const fehl = vorschau.filter((v) => v.fehler);
  const modi = st.art === 'kunden' ? { ueberspringen: 'Dubletten überspringen', ergaenzen: 'Leere Felder ergänzen' } : { ueberspringen: 'Dubletten überspringen', ergaenzen: 'Preise aktualisieren' };
  const anzeige = (v) => (st.art === 'kunden'
    ? [v.kunde.kundennummer, v.kunde.firma, [v.kunde.vorname, v.kunde.nachname].filter(Boolean).join(' '), [v.kunde.plz, v.kunde.ort].filter(Boolean).join(' '), v.kunde.email].filter(Boolean).join(' · ')
    : [v.artikel.artikelnummer, v.artikel.bezeichnung, v.artikel.preis >= 0 ? `${formatEuro(v.artikel.preis)}/${v.artikel.einheit}` : '', v.artikel.art === 'arbeit' ? 'Leistung' : 'Material'].filter(Boolean).join(' · '));
  const marke = (v) => (v.fehler ? `<span class="marke rot">${esc(v.fehler)}</span>`
    : v.dublette ? `<span class="marke warn">Dublette</span> <span class="mute klein">${esc(v.grund)}${v.dublette !== 'datei' ? ` – vorhanden: ${esc(st.art === 'kunden' ? kundenName(v.dublette) : v.dublette.bezeichnung)}` : ''}</span>`
      : `<span class="marke ok">neu</span>${v.nummerBelegt ? ' <span class="mute klein">Kundennummer schon vergeben – bekommt eine neue, die alte steht in der Akte</span>' : ''}`);
  view.innerHTML = `${kopf({ zurueck: '#/profil' })}
    <h1 class="h1">CSV-Import</h1>
    <p class="mute">Kunden oder Artikel/Leistungen aus einer Tabelle übernehmen, z. B. aus Excel („Speichern unter → CSV“), dem Mailprogramm oder einer anderen Handwerkersoftware. Die Spalten werden automatisch erkannt – über den Spaltennamen und, wenn der nichts hergibt, über den Inhalt (E-Mail, PLZ, Telefon, Preis). Vor dem Übernehmen siehst du eine Vorschau mit Dublettenprüfung.</p>
    <div class="segment" role="radiogroup" aria-label="Was importieren">
      ${Object.entries(m.CSV_ARTEN).map(([id, a]) => `<label><input type="radio" name="csv-art" value="${id}" ${id === st.art ? 'checked' : ''}><span>${esc(a.titel)}</span></label>`).join('')}
    </div>
    <label class="btn block" style="margin:12px 0 8px">📄 CSV-Datei wählen<input type="file" id="csv-datei" hidden accept=".csv,.txt,text/csv,text/plain"></label>
    <button type="button" class="btn sekundaer block" id="csv-vorlage">⬇ Vorlage herunterladen</button>
    ${st.tabelle ? `
      <p class="mute klein" style="margin-top:12px">${esc(st.datei)} · ${st.tabelle.zeilen.length} Zeile${st.tabelle.zeilen.length === 1 ? '' : 'n'}</p>
      <div class="label"><span>Spalten zuordnen</span><span>${Object.keys(st.zuordnung).length} erkannt</span></div>
      ${Object.keys(st.zuordnung).length < st.tabelle.kopf.length ? `<button type="button" class="btn sekundaer block" id="csv-ki" style="margin-bottom:8px" ${st.kiLaeuft ? 'disabled' : ''}>${st.kiLaeuft ? '✨ KI ordnet zu …' : '✨ Übrige Spalten mit KI zuordnen'}</button>` : ''}
      <div class="karte" style="padding:8px 14px">
        ${art.felder.map(([feld, titel]) => `<label class="feld" style="margin:6px 0"><span>${esc(titel)}</span><select data-csv-feld="${feld}">
          <option value="">– nicht übernehmen –</option>
          ${st.tabelle.kopf.map((k, i) => `<option value="${i}" ${st.zuordnung[feld] === i ? 'selected' : ''}>${esc(k || `Spalte ${i + 1}`)}${st.tabelle.zeilen[0]?.[i] ? ` (z. B. ${esc(String(st.tabelle.zeilen[0][i]).slice(0, 30))})` : ''}</option>`).join('')}
        </select></label>`).join('')}
      </div>
      <div class="kacheln" style="margin-top:14px">
        <div class="kachel"><span class="kachel-titel">Neu</span><b>${neu.length}</b></div>
        <div class="kachel ${dubl.length ? 'warn' : ''}"><span class="kachel-titel">Dubletten</span><b>${dubl.length}</b></div>
        <div class="kachel ${fehl.length ? 'warn' : ''}"><span class="kachel-titel">Fehlerhaft</span><b>${fehl.length}</b></div>
      </div>
      ${dubl.some((v) => v.dublette !== 'datei') ? `<div class="segment" role="radiogroup" aria-label="Dubletten" style="margin-top:10px">${Object.entries(modi).map(([id, t]) => `<label><input type="radio" name="csv-modus" value="${id}" ${id === st.modus ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>` : ''}
      <div class="label" style="margin-top:14px"><span>Vorschau</span><span>${vorschau.length > 100 ? 'erste 100' : vorschau.length}</span></div>
      <div class="karte">${vorschau.slice(0, 100).map((v) => `<div class="zeile" style="flex-wrap:wrap;gap:2px 8px"><span class="zeile-main" style="min-width:0;flex:1"><span class="zeile-titel">${esc(anzeige(v) || '–')}</span><span class="zeile-sub">Zeile ${v.zeile} · ${marke(v)}</span></span></div>`).join('')}</div>
      <button type="button" class="btn block" id="csv-los" style="margin-top:14px" ${neu.length || (st.modus === 'ergaenzen' && dubl.some((v) => v.dublette !== 'datei')) ? '' : 'disabled'}>✓ ${neu.length} ${st.art === 'kunden' ? `Kunde${neu.length === 1 ? '' : 'n'}` : `Artikel/Leistung${neu.length === 1 ? '' : 'en'}`} übernehmen${st.modus === 'ergaenzen' && dubl.some((v) => v.dublette !== 'datei') ? ` und ${dubl.filter((v) => v.dublette !== 'datei').length} Dubletten ${st.art === 'kunden' ? 'ergänzen' : 'aktualisieren'}` : ''}</button>`
    : '<div class="leer" style="margin-top:14px"><div class="leer-icon">📥</div><p>Noch keine Datei gewählt. Erste Zeile = Spaltennamen; Trennzeichen Semikolon, Komma oder Tab.</p></div>'}`;
  view.querySelectorAll('input[name="csv-art"]').forEach((r) => r.addEventListener('change', () => {
    st.art = r.value;
    st.zuordnung = st.tabelle ? m.spaltenZuordnen(st.tabelle.kopf, st.tabelle.zeilen, st.art) : {};
    route();
  }));
  view.querySelectorAll('input[name="csv-modus"]').forEach((r) => r.addEventListener('change', () => { st.modus = r.value; route(); }));
  view.querySelector('#csv-vorlage').addEventListener('click', async () => {
    try { await plattform.speichere(new Blob(['\uFEFF' + m.csvVorlage(st.art)], { type: 'text/csv' }), `Vorlage_${st.art === 'kunden' ? 'Kunden' : 'Artikel'}.csv`); } catch (err) { if (err.code !== 'declined') toast(err.message, 'fehler'); }
  });
  view.querySelector('#csv-datei').addEventListener('change', async (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f) return;
    try {
      if (f.size > 5 * 1024 * 1024) throw new Error('Die Datei ist zu groß (max. 5 MB).');
      const { dekodiere } = await import('../datanorm.js');
      const tabelle = m.leseTabelle(dekodiere(new Uint8Array(await f.arrayBuffer())));
      Object.assign(st, { datei: f.name, tabelle, zuordnung: m.spaltenZuordnen(tabelle.kopf, tabelle.zeilen, st.art), modus: 'ueberspringen' });
      route();
      csvKiZuordnung(m);
    } catch (err) { toast(err.message, 'fehler'); }
  });
  view.querySelector('#csv-ki')?.addEventListener('click', () => csvKiZuordnung(m, { meldenOhneTreffer: true }));
  view.querySelectorAll('[data-csv-feld]').forEach((sel) => sel.addEventListener('change', () => {
    const feld = sel.dataset.csvFeld;
    if (sel.value === '') delete st.zuordnung[feld];
    else {
      // Eine Spalte gehört zu genau einem Feld
      for (const [f, i] of Object.entries(st.zuordnung)) if (i === Number(sel.value)) delete st.zuordnung[f];
      st.zuordnung[feld] = Number(sel.value);
    }
    route();
  }));
  view.querySelector('#csv-los')?.addEventListener('click', async (ev) => {
    ev.currentTarget.disabled = true;
    const jetzt = new Date().toISOString();
    let angelegt = 0;
    let ergaenzt = 0;
    try {
      for (const v of neu) {
        if (st.art === 'kunden') {
          const { kundennummer, ...rest } = v.kunde;
          const k = { ...rest, id: uid(), erstelltAm: jetzt, quelle: 'csv', ...(kundennummer && !v.nummerBelegt ? { kundennummer } : {}), ...(kundennummer && v.nummerBelegt ? { altKundennummer: kundennummer } : {}) };
          await speichereKunde(k);
        } else await store.put('preise', { ...v.artikel, id: uid(), quelle: 'csv' });
        angelegt++;
      }
      if (st.modus === 'ergaenzen') {
        for (const v of dubl.filter((x) => x.dublette !== 'datei')) {
          if (st.art === 'kunden') {
            const e = m.kundeErgaenzen(v.dublette, v.kunde);
            if (e) { await store.put('kunden', e); ergaenzt++; }
          } else if (v.artikel.preis >= 0 && v.artikel.preis !== v.dublette.preis) {
            await store.put('preise', { ...v.dublette, preis: v.artikel.preis, ...(v.artikel.ek > 0 ? { ek: v.artikel.ek } : {}) });
            ergaenzt++;
          }
        }
      }
      toast(`${angelegt} übernommen${ergaenzt ? `, ${ergaenzt} ${st.art === 'kunden' ? 'ergänzt' : 'aktualisiert'}` : ''}`, 'ok');
      Object.assign(csvStand, { datei: '', tabelle: null, zuordnung: {} });
      geheZu(st.art === 'kunden' ? '#/kunden' : '#/preise');
    } catch (err) {
      toast(`${angelegt} übernommen, dann Fehler: ${err.message}`, 'fehler');
      route();
    }
  });
}

function profilOptionen(k) {
  const liste = [...profileFuerStufe('admin'), ...profileFuerStufe('buero')];
  const aktuell = rollenProfil(k.profil)?.k || '';
  const alt = !aktuell ? `<option value="" selected disabled>${esc(KONTO_ROLLEN[k.rolle] || k.rolle)}${k.rolle === 'buero' ? ' (alle Rechte)' : ''}</option>` : '';
  return alt + liste.map((p) => `<option value="${p.k}" ${p.k === aktuell ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
}

function rechteSheet(k) {
  if (!k) return;
  const hat = (r) => !Array.isArray(k.rechte) || k.rechte.includes(r);
  const s = sheet(`<h3>Rechte · ${esc(k.name || k.email)}</h3>
    <p class="mute klein">${esc(profilName(k, KONTO_ROLLEN))}. Häkchen = darf. „Personalakte“ prüft auch der Server; die übrigen Rechte blenden Menüpunkte und Seiten aus.</p>
    <form id="rechte-form">${RECHTE.map((r) => `<label class="check"><input type="checkbox" name="${r.k}" ${hat(r.k) ? 'checked' : ''}> <span><strong>${esc(r.name)}</strong>${r.server ? ' 🔒' : ''}<br><small class="mute">${esc(r.text)}</small></span></label>`).join('')}
      <button class="btn block" type="submit">Speichern</button></form>`);
  s.querySelector('#rechte-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const rechte = rechteSauber(RECHTE.map((r) => r.k).filter((x) => e.target[x].checked));
    try { await teamKonten.aendereKonto(k.uid, { rechte }); protokoll.schreibe('rechte', { ziel: `${k.name || k.email}: ${rechte.length} Rechte`, name: meinName() }); toast('Rechte gespeichert', 'ok'); schliesseSheet(); route(); } catch (err) { toast(err.message || String(err), 'fehler'); }
  });
}

async function sicherheitZusatz(faktor) {
  if (!eigeneKonten() || !rolle?.konto) return '';
  const mitFaktor = await auth.zweiterFaktorAktiv().catch(() => false);
  const pflicht = !!rolle.konto.mfaPflicht;
  const min = abmeldenMinuten(betrieb?.sicherheit?.abmeldenNachMinuten);
  return `
    <div class="karte" style="padding:16px;margin-top:16px">
      <h2 class="h2" style="margin-top:0">Pflicht für mein Konto</h2>
      <p class="mute">Ist die Pflicht an, prüft der Server bei jedem Zugriff, ob du mit dem Code angemeldet bist. Ein gestohlenes Passwort allein reicht dann nicht mehr.</p>
      ${faktor && mitFaktor ? `<label class="check"><input type="checkbox" id="mfa-eigen" ${pflicht ? 'checked' : ''}> Zwei-Faktor-Anmeldung für mein Konto verlangen</label>`
        : `<p class="mute klein">${pflicht ? '<span class="marke ok">✓ Pflicht</span> ' : ''}${faktor ? 'Ändern geht nur in einer Sitzung, die mit dem Code angemeldet wurde – einmal ab- und wieder anmelden.' : 'Erst die Zwei-Faktor-Anmeldung einrichten.'}</p>`}
    </div>
    ${istAdmin() && !mitarbeiterModus ? `<div class="karte" style="padding:16px;margin-top:16px">
      <h2 class="h2" style="margin-top:0">Automatisch abmelden</h2>
      <p class="mute">Für alle Büro- und Admin-Konten des Betriebs: Nach dieser Zeit ohne Bedienung meldet ${esc(CONFIG.appName)} ab und leert den Gerätespeicher. Nicht übertragene Änderungen gehen dabei nie verloren – dann wartet die Abmeldung.</p>
      <label class="feld"><span>Abmelden</span><select id="auto-ab">${ABMELDEN_STUFEN.map((m) => `<option value="${m}" ${m === min ? 'selected' : ''}>${esc(abmeldenText(m))}</option>`).join('')}</select></label>
      <a class="btn sekundaer block" href="#/zugriffsprotokoll">Zugriffsprotokoll ansehen</a>
    </div>
    <div class="karte" style="padding:16px;margin-top:16px" id="ki-budget">
      <h2 class="h2" style="margin-top:0">KI-Verbrauch und Budget</h2>
      <p class="mute">Der KI-Server zählt den Verbrauch je Betrieb und Monat. Ist das Budget erreicht, sperrt er weitere KI-Anfragen bis zum Monatsende. Zusätzlich gilt eine Grenze je Konto und Stunde.</p>
      <p id="ki-stand" class="mute">Lade …</p>
      <label class="feld"><span>Budget je Monat (Tokens, leer = ohne Grenze)</span><input id="ki-grenze" type="number" min="0" step="10000" inputmode="numeric" value="${Number(betrieb?.kiGrenze?.tokenProMonat) > 0 ? Number(betrieb.kiGrenze.tokenProMonat) : ''}"></label>
      <button class="btn sekundaer block" id="ki-grenze-sichern">Budget speichern</button>
    </div>` : ''}`;
}

function sicherheitZusatzBinden() {
  view.querySelector('#mfa-eigen')?.addEventListener('change', async (e) => {
    try {
      await teamKonten.setzeMfaPflicht(nutzer.uid, e.target.checked);
      rolle.konto = { ...rolle.konto, mfaPflicht: e.target.checked };
      protokoll.schreibe('zweifaktor', { ziel: `eigenes Konto: Pflicht ${e.target.checked ? 'an' : 'aus'}`, name: rolle?.name || nutzer.email || '' });
      toast(e.target.checked ? '2FA ist für dein Konto jetzt Pflicht' : '2FA-Pflicht aufgehoben', 'ok');
    } catch (err) { e.target.checked = !e.target.checked; toast(err.message || String(err), 'fehler'); }
  });
  if (view.querySelector('#ki-budget')) {
    const standZeigen = async () => {
      const el = view.querySelector('#ki-stand');
      if (!el) return;
      try {
        const t = kiStandText(await ki.stand());
        el.innerHTML = `${t.gesperrt ? '<span class="marke rot">Gesperrt</span> ' : t.warnung ? '<span class="marke warn">Bald erreicht</span> ' : ''}${esc(t.text)}`;
      } catch (err) { el.textContent = err.status === 404 ? 'Der KI-Server zählt den Verbrauch noch nicht (älterer Stand).' : (err.message || String(err)); }
    };
    standZeigen();
    view.querySelector('#ki-grenze-sichern').addEventListener('click', async () => {
      const roh = view.querySelector('#ki-grenze').value.trim();
      const n = roh === '' ? 0 : Math.round(Number(roh));
      if (!Number.isFinite(n) || n < 0) { toast('Bitte eine Zahl ab 0 eingeben', 'fehler'); return; }
      try {
        await speichereBetrieb({ kiGrenze: { tokenProMonat: n > 0 ? n : null } });
        protokoll.schreibe('rechte', { ziel: `KI-Budget: ${n > 0 ? `${n.toLocaleString('de-DE')} Tokens/Monat` : 'ohne Grenze'}`, name: meinName() });
        toast(n > 0 ? 'KI-Budget gespeichert' : 'KI-Budget aufgehoben', 'ok');
        standZeigen();
      } catch (err) { toast(err.message || String(err), 'fehler'); }
    });
  }
  view.querySelector('#auto-ab')?.addEventListener('change', async (e) => {
    const m = abmeldenMinuten(e.target.value);
    try { await speichereBetrieb({ sicherheit: { ...(betrieb.sicherheit || {}), abmeldenNachMinuten: m } }); await autoAbmeldungStarten(m); toast(`Automatisch abmelden: ${abmeldenText(m)}`, 'ok'); } catch (err) { toast(err.message || String(err), 'fehler'); }
  });
}

export async function renderPlattform() {
  // Lazy Loading (Runde 36)
  const SAAS = await import('../saas.js');
  if (!(await plattformDaten.istAdmin().catch(() => false))) {
    view.innerHTML = `${kopf({ zurueck: '#/menue' })}<h1>Plattformverwaltung</h1><div class="card"><p>Nur für Plattform-Admins des Softwarebetreibers. Die Freischaltung erfolgt über einen Eintrag <code>plattformAdmins/&lt;uid&gt;</code> in der Firebase-Konsole.</p></div>`;
    return;
  }
  const st = renderPlattform.stand ||= { tab: 'betriebe', wahl: '' };
  const jetzt = new Date();
  const heute = heuteIso();
  const ich = meinName() || 'Plattform-Admin';
  const [betriebeRoh, einst, tickets, zugriffe, wartung, versionen, fehler, rechnungen] = await Promise.all(PLATTFORM_SAMMLUNGEN.map((s) => plattformDaten.liste(s).catch(() => [])));
  const einstellungen = Object.fromEntries(einst.map((e) => [e.id, e]));
  let cfg;
  try { cfg = SAAS.tarife(einstellungen.tarife?.werte || {}); } catch (e) { cfg = SAAS.tarife(); toast(`Tarifkonfiguration fehlerhaft: ${e.message}`); }
  const betriebe = betriebeRoh.map((b) => SAAS.statusHeute(b, { heute })).sort((a, b) => String(a.firmenname).localeCompare(String(b.firmenname)));
  const sys = SAAS.systemZustand(einstellungen.system?.komponenten || {});
  const kostenSaetze = einstellungen.kosten || { kostenJeKi: 0, kostenJeGb: 0 };
  const euroOderOffen = (n) => (n === null || n === undefined ? '–' : esc(formatEuro(n)));
  const grenzeText = (g, e = '') => (SAAS.unbegrenzt(g) ? 'unbegrenzt' : `${g}${e ? ` ${e}` : ''}`);
  const speichereBetrieb = async (b) => { const { statusHinweis, ...rest } = b; await plattformDaten.put('betriebe', rest); };
  const tabs = { betriebe: `Betriebe (${betriebe.length})`, tarife: 'Tarife', kosten: 'Kosten & Rechnungen', support: `Support (${tickets.filter((t) => t.status !== 'geschlossen').length})`, system: 'System' };

  let inhalt = '';
  if (st.tab === 'betriebe') {
    const b = betriebe.find((x) => x.id === st.wahl);
    inhalt = `<div class="card"><h2>Betriebe</h2>
      <table class="tabelle" id="pf-betriebe"><thead><tr><th>Betrieb</th><th>Tarif</th><th>Status</th><th>Zahlung</th><th>Hinweis</th></tr></thead><tbody>
      ${betriebe.map((x) => `<tr data-pf-b="${esc(x.id)}" class="${x.id === st.wahl ? 'aktiv' : ''}" style="cursor:pointer"><td>${esc(x.firmenname)}<br><span class="mute klein">${esc(x.email)}</span></td><td>${esc(cfg[x.tarif]?.name || x.tarif)}</td><td>${esc(SAAS.BETRIEB_STATUS[x.status] || x.status)}</td><td>${esc(SAAS.ZAHLUNG_STATUS[x.zahlung] || '')}</td><td class="klein">${esc(x.statusHinweis)}</td></tr>`).join('') || '<tr><td colspan="5" class="mute">Noch keine Betriebe registriert.</td></tr>'}
      </tbody></table>
      <details style="margin-top:10px"><summary>➕ Betrieb von Hand anlegen</summary>
        <form id="pf-neu" class="formular"><label>Betriebskennung<input name="betriebId" required placeholder="b-…"></label><label>Firmenname<input name="firmenname"></label><label>E-Mail<input name="email" type="email" required></label>
        <label>Tarif<select name="tarif">${SAAS.TARIF_REIHENFOLGE.map((k) => `<option value="${k}">${esc(cfg[k].name)}</option>`).join('')}</select></label><button class="btn" type="submit">Anlegen</button></form></details></div>
      ${b ? `<div class="card" id="pf-detail"><h2>${esc(b.firmenname)}</h2>
        <p>${esc(SAAS.BETRIEB_STATUS[b.status] || b.status)} · ${esc(cfg[b.tarif]?.name || b.tarif)}${b.testBis ? ` · Test bis ${esc(b.testBis)}` : ''}${b.kuendigungZum ? ` · gekündigt zum ${esc(b.kuendigungZum)}` : ''}${b.loeschungFruehestens ? ` · Löschung frühestens ${esc(b.loeschungFruehestens)}` : ''}</p>
        <h3>Kontingente</h3><ul id="pf-kontingente">${SAAS.kontingente(b, cfg).map((k) => `<li class="pf-${k.stufe}">${esc(k.titel)}: ${esc(String(k.ist))}${k.einheit ? ` ${esc(k.einheit)}` : ''} von ${esc(grenzeText(k.grenze, k.einheit))}${k.prozent !== null ? ` (${k.prozent} %)` : ''}</li>`).join('')}</ul>
        <div class="knopfreihe">
          ${b.status === 'registriert' ? '<button class="btn sekundaer" data-pf-akt="bestaetigt">✉ E-Mail bestätigt → Testphase</button>' : ''}
          ${['test', 'bestaetigt', 'ueberfaellig', 'gesperrt'].includes(b.status) ? '<button class="btn sekundaer" data-pf-akt="aktivieren">✅ Lizenz aktivieren</button>' : ''}
          ${!['gekuendigt', 'loeschung', 'geloescht'].includes(b.status) ? '<button class="btn sekundaer" data-pf-akt="sperren">⛔ Sperren</button><button class="btn sekundaer" data-pf-akt="kuendigen">✖ Kündigen</button>' : ''}
          ${b.status === 'gekuendigt' ? '<button class="btn sekundaer" data-pf-akt="export">📦 Datenexport bereitgestellt</button><button class="btn sekundaer" data-pf-akt="loeschung">🗑 Löschung anfordern</button>' : ''}
          ${b.status === 'loeschung' ? '<button class="btn gefahr" data-pf-akt="freigeben">🗑 Löschung freigeben (zweite Person)</button>' : ''}
        </div>
        <label>Tarif wechseln<select id="pf-tarif">${SAAS.TARIF_REIHENFOLGE.map((k) => `<option value="${k}" ${k === b.tarif ? 'selected' : ''}>${esc(cfg[k].name)}</option>`).join('')}</select></label>
        <label>Zahlungsstatus (von Hand)<select id="pf-zahlung">${Object.entries(SAAS.ZAHLUNG_STATUS).map(([k, v]) => `<option value="${k}" ${k === b.zahlung ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
        <details><summary>♻ Wiederherstellung aus Datensicherung prüfen</summary><input type="file" id="pf-sicherung" accept="application/json"><div id="pf-plan"></div></details>
        <h3>Verlauf</h3><ul class="klein" id="pf-verlauf">${(b.verlauf || []).slice().reverse().map((v) => `<li>${esc(String(v.am).slice(0, 16).replace('T', ' '))} – ${esc(v.aktion)}${v.von ? ` (${esc(v.von)})` : ''}${v.grund ? ` – ${esc(v.grund)}` : ''}</li>`).join('')}</ul>
      </div>` : ''}`;
  } else if (st.tab === 'tarife') {
    inhalt = `<div class="card"><h2>Tarife (zentral)</h2><p class="mute klein">Preise sind netto je Monat. Leer = noch nicht festgelegt; Grenzen leer = unbegrenzt. Änderungen gelten sofort für Kontingentprüfung und Rechnungsentwürfe – nicht für bereits erstellte Entwürfe.</p>
      <form id="pf-tarife">${SAAS.TARIF_REIHENFOLGE.map((k) => { const t = cfg[k]; return `<fieldset class="pf-tarif"><legend>${esc(t.name)}</legend>
        <label>Name<input name="${k}.name" value="${esc(t.name)}"></label>
        <label>Preis Monat (€)<input name="${k}.preisMonat" inputmode="decimal" value="${t.preisMonat ?? ''}"></label>
        <label>Preis Jahr (€)<input name="${k}.preisJahr" inputmode="decimal" value="${t.preisJahr ?? ''}"></label>
        <label>Benutzer<input name="${k}.benutzer" inputmode="numeric" value="${t.benutzer ?? ''}"></label>
        <label>KI-Aufrufe/Monat<input name="${k}.kiMonat" inputmode="numeric" value="${t.kiMonat ?? ''}"></label>
        <label>Speicher (GB)<input name="${k}.speicherGb" inputmode="numeric" value="${t.speicherGb ?? ''}"></label>
        <label>Testtage<input name="${k}.testTage" inputmode="numeric" value="${t.testTage}"></label>
        <label>Funktionen (Komma)<input name="${k}.funktionen" value="${esc(t.funktionen.join(', '))}"></label></fieldset>`; }).join('')}
      <button class="btn" type="submit" id="pf-tarife-speichern">Tarife speichern</button></form></div>`;
  } else if (st.tab === 'kosten') {
    const kk = SAAS.kostenkontrolle(betriebe, cfg, kostenSaetze);
    inhalt = `<div class="card"><h2>Kostenkontrolle</h2>
      <div class="zeile2"><label>Kosten je KI-Aufruf (€)<input id="pf-k-ki" inputmode="decimal" value="${kostenSaetze.kostenJeKi || 0}"></label><label>Kosten je GB Speicher/Monat (€)<input id="pf-k-gb" inputmode="decimal" value="${kostenSaetze.kostenJeGb || 0}"></label></div>
      <button class="btn sekundaer" id="pf-k-speichern">Kostensätze speichern</button>
      <table class="tabelle" id="pf-kosten"><thead><tr><th>Betrieb</th><th>Kosten</th><th>Erlös</th><th>Marge</th></tr></thead><tbody>
      ${kk.map((x) => `<tr class="${x.marge !== null && x.marge < 0 ? 'pf-ueber' : ''}"><td>${esc(x.firmenname)}</td><td>${euroOderOffen(x.kosten)}</td><td>${euroOderOffen(x.erloes)}</td><td>${euroOderOffen(x.marge)}</td></tr>`).join('') || '<tr><td colspan="4" class="mute">Keine Betriebe.</td></tr>'}</tbody></table></div>
      <div class="card"><h2>Rechnungen an Softwarekunden (Entwürfe)</h2><p class="mute klein">${esc(SAAS.SAAS_HINWEIS)}</p>
      <label>Monat<input id="pf-monat" type="month" value="${heute.slice(0, 7)}"></label><button class="btn sekundaer" id="pf-entwuerfe">Entwürfe für aktive Betriebe erzeugen</button>
      <table class="tabelle" id="pf-rechnungen"><thead><tr><th>Monat</th><th>Betrieb</th><th>Netto</th><th>Brutto</th><th>Status</th></tr></thead><tbody>
      ${rechnungen.sort((a, b) => b.monat.localeCompare(a.monat)).map((r) => `<tr><td>${esc(r.monat)}</td><td>${esc(betriebe.find((x) => x.id === r.betriebId)?.firmenname || r.betriebId)}</td><td>${euroOderOffen(r.netto)}</td><td>${euroOderOffen(r.brutto)}</td><td>${esc(r.status)}</td></tr>`).join('') || '<tr><td colspan="5" class="mute">Noch keine Entwürfe.</td></tr>'}</tbody></table></div>`;
  } else if (st.tab === 'support') {
    inhalt = `<div class="card"><h2>Support-Tickets</h2>
      <form id="pf-ticket" class="formular"><label>Betrieb<select name="betriebId"><option value="">–</option>${betriebe.map((x) => `<option value="${esc(x.id)}">${esc(x.firmenname)}</option>`).join('')}</select></label>
      <label>Betreff<input name="betreff" required></label><label>Text<textarea name="text" rows="2"></textarea></label>
      <label>Priorität<select name="prio">${Object.entries(SAAS.TICKET_PRIO).map(([k, v]) => `<option value="${k}" ${k === 'normal' ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label><button class="btn" type="submit">Ticket anlegen</button></form>
      <ul class="liste" id="pf-tickets">${tickets.sort((a, b) => String(b.erstelltAm).localeCompare(String(a.erstelltAm))).map((t) => `<li data-pf-t="${esc(t.id)}"><b>${esc(t.betreff)}</b> · ${esc(SAAS.TICKET_STATUS[t.status])} · ${esc(SAAS.TICKET_PRIO[t.prio])}<br><span class="mute klein">${esc(betriebe.find((x) => x.id === t.betriebId)?.firmenname || '')} · ${(t.antworten || []).length} Antworten</span>
        <div class="knopfreihe"><button class="btn sekundaer klein" data-pf-antwort="${esc(t.id)}">Antworten / Status</button></div></li>`).join('') || '<li class="mute">Keine Tickets.</li>'}</ul></div>
      <div class="card"><h2>Dokumentierte Supportzugriffe</h2><p class="mute klein">Zugriff auf Betriebsdaten nur mit Grund und Zustimmung des Betriebs (oder als begründeter Notfall), zeitlich begrenzt. Diese Liste dokumentiert den Zugriff; sie öffnet selbst keine Daten.</p>
      <form id="pf-zugriff" class="formular"><label>Betrieb<select name="betriebId" required><option value="">–</option>${betriebe.map((x) => `<option value="${esc(x.id)}">${esc(x.firmenname)}</option>`).join('')}</select></label>
      <label>Grund<input name="grund" required></label><label>Zustimmung (wer, wann, wie)<input name="zustimmung"></label><label><input type="checkbox" name="notfall"> Notfall ohne Zustimmung (Begründung im Grund)</label>
      <label>Dauer (Minuten)<input name="minuten" inputmode="numeric" value="60"></label><button class="btn" type="submit">Zugriff dokumentieren</button></form>
      <ul class="liste klein" id="pf-zugriffe">${zugriffe.sort((a, b) => String(b.beginn).localeCompare(String(a.beginn))).map((z) => `<li>${esc(z.beginn.slice(0, 16).replace('T', ' '))}–${esc(z.ende.slice(11, 16))} · ${esc(betriebe.find((x) => x.id === z.betriebId)?.firmenname || z.betriebId)} · ${esc(z.von)} · ${esc(z.grund)}${z.notfall ? ' · ⚠ Notfall' : ` · Zustimmung: ${esc(z.zustimmung)}`}${SAAS.zugriffAktiv(z, jetzt) ? ' · <b>aktiv</b>' : ''}</li>`).join('') || '<li class="mute">Keine Zugriffe.</li>'}</ul></div>`;
  } else {
    const fg = SAAS.fehlerGruppen(fehler);
    inhalt = `<div class="card"><h2>Systemstatus: ${esc(SAAS.KOMPONENTEN_STATUS[sys.gesamt])}</h2>
      <table class="tabelle" id="pf-system"><tbody>${sys.liste.map((x) => `<tr><td>${esc(x.titel)}</td><td><select data-pf-sys="${x.k}">${Object.entries(SAAS.KOMPONENTEN_STATUS).map(([k, v]) => `<option value="${k}" ${k === x.status ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table>
      <p class="mute klein">Status wird von Hand gepflegt (keine automatische Überwachung angebunden).</p></div>
      <div class="card"><h2>Wartungsmeldungen</h2><form id="pf-wartung" class="formular"><label>Beginn<input type="datetime-local" name="von" required></label><label>Ende<input type="datetime-local" name="bis" required></label><label>Text<input name="text" required></label><button class="btn" type="submit">Meldung anlegen</button></form>
      <ul class="liste klein" id="pf-wartungen">${wartung.sort((a, b) => String(b.von).localeCompare(String(a.von))).map((w) => `<li>${esc(String(w.von).replace('T', ' ').slice(0, 16))} – ${esc(String(w.bis).replace('T', ' ').slice(0, 16))}: ${esc(w.text)}</li>`).join('') || '<li class="mute">Keine Meldungen.</li>'}</ul></div>
      <div class="card"><h2>Versionen</h2><form id="pf-version" class="formular"><label>Nummer<input name="nummer" placeholder="1.2.3" required></label><label>Cache-Stand<input name="cache" placeholder="kk-v130"></label><label>Änderungen<input name="text"></label>
      <label>Status<select name="status"><option value="geplant">geplant</option><option value="ausgerollt">ausgerollt</option><option value="zurueckgezogen">zurückgezogen</option></select></label><button class="btn" type="submit">Version speichern</button></form>
      <ul class="liste klein" id="pf-versionen">${versionen.sort((a, b) => b.nummer.localeCompare(a.nummer, undefined, { numeric: true })).map((v) => `<li><b>${esc(v.nummer)}</b> (${esc(v.datum)}, ${esc(v.status)}) ${esc(v.cache)} – ${esc(v.text)}</li>`).join('') || '<li class="mute">Keine Versionen.</li>'}</ul></div>
      <div class="card"><h2>Fehlermeldungen</h2><ul class="liste klein" id="pf-fehler">${fg.map((g) => `<li><b>${g.anzahl}×</b> ${esc(g.meldung)} (Version ${esc(g.version || '?')}, ${g.betriebe} Betriebe, zuletzt ${esc(String(g.zuletzt).slice(0, 16))})</li>`).join('') || '<li class="mute">Keine Fehlermeldungen gesammelt.</li>'}</ul></div>`;
  }

  view.innerHTML = `${kopf({ zurueck: '#/menue' })}<h1>🛰 Plattformverwaltung</h1>
    <p class="hinweis klein" id="pf-hinweis">${esc(SAAS.SAAS_HINWEIS)}</p>
    <div class="chips" id="pf-tabs">${Object.entries(tabs).map(([k, v]) => `<button type="button" class="chip ${k === st.tab ? 'aktiv' : ''}" data-pf-tab="${k}">${esc(v)}</button>`).join('')}</div>
    ${inhalt}`;

  const neu = () => renderPlattform();
  const fehlerToast = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message || String(e)); } };
  view.querySelectorAll('[data-pf-tab]').forEach((el) => el.addEventListener('click', () => { st.tab = el.dataset.pfTab; neu(); }));
  view.querySelectorAll('[data-pf-b]').forEach((el) => el.addEventListener('click', () => { st.wahl = el.dataset.pfB; neu(); }));
  view.querySelector('#pf-neu')?.addEventListener('submit', fehlerToast(async (ev) => {
    ev.preventDefault();
    const d = formularDaten(ev.target);
    if (betriebe.some((x) => x.id === d.betriebId)) throw new Error('Diese Betriebskennung gibt es schon.');
    await plattformDaten.put('betriebe', SAAS.betriebRegistrieren(d, { jetzt }));
    st.wahl = d.betriebId; toast('Betrieb angelegt'); neu();
  }));
  const b = betriebe.find((x) => x.id === st.wahl);
  if (b) {
    view.querySelectorAll('[data-pf-akt]').forEach((el) => el.addEventListener('click', fehlerToast(async () => {
      const a = el.dataset.pfAkt;
      let n;
      if (a === 'bestaetigt') n = SAAS.emailBestaetigt(b, cfg, { jetzt });
      else if (a === 'aktivieren') n = SAAS.lizenzAktivieren(b, { jetzt, von: ich, abrechnungFreigegeben: false });
      else if (a === 'sperren') {
        const s = sheet(`<h2>${esc(b.firmenname)} sperren</h2><form id="pf-sperre" class="formular"><label>Grund<input name="grund" required></label><button class="btn gefahr" type="submit">Sperren</button></form>`);
        s.querySelector('#pf-sperre').addEventListener('submit', fehlerToast(async (e2) => { e2.preventDefault(); await speichereBetrieb(SAAS.sperren(b, formularDaten(e2.target).grund, { jetzt, von: ich })); schliesseSheet(); toast('Gesperrt'); neu(); }));
        return;
      }
      else if (a === 'kuendigen') { if (!(await bestaetigen(`${b.firmenname} zum Monatsende kündigen?`))) return; n = SAAS.kuendigen(b, { jetzt, von: ich }); }
      else if (a === 'export') n = SAAS.exportBereitgestellt(b, { jetzt, von: ich });
      else if (a === 'loeschung') { if (!(await bestaetigen(`Löschung für ${b.firmenname} anfordern? Ausführung frühestens nach ${SAAS.LOESCH_FRIST_TAGE} Tagen und nur mit Freigabe einer zweiten Person.`))) return; n = SAAS.loeschungAnfordern(b, { jetzt, von: ich }); }
      else if (a === 'freigeben') { if (!(await bestaetigen(`Löschung von ${b.firmenname} endgültig freigeben? Die Daten werden serverseitig gelöscht.`))) return; n = SAAS.loeschungFreigeben(b, { jetzt, von: ich }); }
      if (n) { await speichereBetrieb(n); toast('Gespeichert'); neu(); }
    })));
    view.querySelector('#pf-tarif')?.addEventListener('change', fehlerToast(async (ev) => { try { await speichereBetrieb(SAAS.tarifWechseln(b, ev.target.value, cfg, { jetzt, von: ich })); toast('Tarif gewechselt'); } finally { neu(); } }));
    view.querySelector('#pf-zahlung')?.addEventListener('change', fehlerToast(async (ev) => { await speichereBetrieb(SAAS.zahlungSetzen(b, ev.target.value, { jetzt, von: ich })); toast('Zahlungsstatus gespeichert'); neu(); }));
    view.querySelector('#pf-sicherung')?.addEventListener('change', fehlerToast(async (ev) => {
      const f = ev.target.files?.[0]; if (!f) return;
      const plan = SAAS.wiederherstellungsPlan(JSON.parse(await f.text()), b.id);
      view.querySelector('#pf-plan').innerHTML = `<p>Sicherung vom ${esc(plan.erstellt || '?')}</p><ul>${plan.zeilen.map((z) => `<li>${esc(z.sammlung)}: ${z.anzahl}</li>`).join('')}</ul><ol>${plan.schritte.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`;
    }));
  }
  view.querySelector('#pf-tarife')?.addEventListener('submit', fehlerToast(async (ev) => {
    ev.preventDefault();
    const werte = {};
    for (const [k, v] of new FormData(ev.target)) { const [t, f] = k.split('.'); (werte[t] ||= {})[f] = v; }
    SAAS.tarife(werte); // prüft, wirft bei Fehlern
    await plattformDaten.put('einstellungen', { id: 'tarife', werte, geaendertAm: jetzt.toISOString(), geaendertVon: ich });
    toast('Tarife gespeichert'); neu();
  }));
  view.querySelector('#pf-k-speichern')?.addEventListener('click', fehlerToast(async () => {
    const z = (id) => Math.max(0, Number(String(view.querySelector(id).value).replace(',', '.')) || 0);
    await plattformDaten.put('einstellungen', { id: 'kosten', kostenJeKi: z('#pf-k-ki'), kostenJeGb: z('#pf-k-gb') });
    toast('Kostensätze gespeichert'); neu();
  }));
  view.querySelector('#pf-entwuerfe')?.addEventListener('click', fehlerToast(async () => {
    const monat = view.querySelector('#pf-monat').value;
    let n = 0; const probleme = [];
    for (const x of betriebe.filter((y) => y.status === 'aktiv')) {
      if (rechnungen.some((r) => r.betriebId === x.id && r.monat === monat)) continue;
      try { await plattformDaten.put('rechnungen', SAAS.rechnungsEntwurf(x, cfg, { monat })); n++; } catch (e) { probleme.push(`${x.firmenname}: ${e.message}`); }
    }
    toast(`${n} Entwürfe erzeugt${probleme.length ? ` – ${probleme.join('; ')}` : ''}`); neu();
  }));
  view.querySelector('#pf-ticket')?.addEventListener('submit', fehlerToast(async (ev) => { ev.preventDefault(); await plattformDaten.put('tickets', SAAS.ticket(formularDaten(ev.target), { jetzt, von: ich })); toast('Ticket angelegt'); neu(); }));
  view.querySelectorAll('[data-pf-antwort]').forEach((el) => el.addEventListener('click', () => {
    const t = tickets.find((x) => x.id === el.dataset.pfAntwort);
    const s = sheet(`<h2>${esc(t.betreff)}</h2><p class="klein">${esc(t.text)}</p><ul class="klein">${(t.antworten || []).map((a) => `<li>${esc(a.am.slice(0, 16).replace('T', ' '))} ${esc(a.von)}: ${esc(a.text)}</li>`).join('')}</ul>
      <form id="pf-ant" class="formular"><label>Antwort<textarea name="text" rows="3"></textarea></label><label>Status<select name="status">${Object.entries(SAAS.TICKET_STATUS).map(([k, v]) => `<option value="${k}" ${k === t.status ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label><button class="btn" type="submit">Speichern</button></form>`);
    s.querySelector('#pf-ant').addEventListener('submit', fehlerToast(async (ev) => { ev.preventDefault(); await plattformDaten.put('tickets', SAAS.ticketAntwort(t, { ...formularDaten(ev.target), von: ich, jetzt: new Date() })); schliesseSheet(); neu(); }));
  }));
  view.querySelector('#pf-zugriff')?.addEventListener('submit', fehlerToast(async (ev) => { ev.preventDefault(); await plattformDaten.put('supportzugriffe', SAAS.supportZugriff(formularDaten(ev.target), { jetzt, von: ich })); toast('Zugriff dokumentiert'); neu(); }));
  view.querySelectorAll('[data-pf-sys]').forEach((el) => el.addEventListener('change', fehlerToast(async () => {
    const komp = { ...(einstellungen.system?.komponenten || {}), [el.dataset.pfSys]: { status: el.value, seit: jetzt.toISOString() } };
    await plattformDaten.put('einstellungen', { id: 'system', komponenten: komp }); toast('Status gespeichert'); neu();
  })));
  view.querySelector('#pf-wartung')?.addEventListener('submit', fehlerToast(async (ev) => { ev.preventDefault(); const d = formularDaten(ev.target); await plattformDaten.put('wartung', SAAS.wartungsmeldung({ ...d, von: new Date(d.von).toISOString(), bis: new Date(d.bis).toISOString() })); toast('Wartungsmeldung angelegt'); neu(); }));
  view.querySelector('#pf-version')?.addEventListener('submit', fehlerToast(async (ev) => { ev.preventDefault(); const v = SAAS.version({ ...formularDaten(ev.target), datum: heute }); await plattformDaten.put('versionen', { id: v.nummer, ...v }); toast('Version gespeichert'); neu(); }));
}
