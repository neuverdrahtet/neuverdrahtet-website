// Formular für den Regiebericht (Büro und Mitarbeiter-App) mit anschließender
// Unterschrift des Kunden auf dem Gerät.
import { esc, toast, sheet } from './ui.js';
import { unterschreibenLassen } from './unterschrift.js';
import { regiebericht, stundenWert } from './regie.js';
import { formatDatum, formatMenge, heuteIso } from './logik.js';

const EINHEITEN = ['Stk.', 'm', 'Std.', 'Pauschal', 'Pkg.', 'kg', 'l'];

/** Text, den der Kunde vor dem Unterschreiben sieht (immer Deutsch). */
export function regieZusammenfassung(r) {
  const lohn = (r.lohn || []).map((z) => `${z.name}: ${formatMenge(z.stunden)} Std.`).join(', ');
  const mat = (r.material || []).map((z) => `${formatMenge(z.menge)} ${z.einheit} ${z.text}`).join(', ');
  return [`Am ${formatDatum(r.datum)} ausgeführt: ${r.arbeiten}`, lohn && `Arbeitszeit: ${lohn}.`, mat && `Material: ${mat}.`,
    'Mit der Unterschrift bestätigen Sie die Arbeitszeiten und das verbaute Material.'].filter(Boolean).join('\n');
}

/**
 * Öffnet das Formular. Liefert die Rohdaten inkl. Unterschrift (oder ohne,
 * wenn ohneUnterschriftErlaubt und so gewählt) – oder null bei Abbruch.
 * tx: Übersetzer (Mitarbeiter-App), sonst Deutsch.
 */
export function regieFormular({ vorgabe = {}, namen = [], material = [], tx = (s) => s, ohneUnterschriftErlaubt = false, kundeName = '', ort = '' } = {}) {
  return new Promise((resolve) => {
    let stand = {
      datum: vorgabe.datum || heuteIso(),
      arbeiten: vorgabe.arbeiten || '',
      lohn: vorgabe.lohn?.length ? vorgabe.lohn.map((z) => ({ name: z.name, stunden: typeof z.stunden === 'number' ? String(z.stunden).replace('.', ',') : z.stunden })) : [{ name: namen[0] || '', stunden: '' }],
      material: vorgabe.material?.length ? vorgabe.material.map((z) => ({ ...z, menge: typeof z.menge === 'number' ? String(z.menge).replace('.', ',') : z.menge })) : [],
    };
    const zeigen = () => {
      const s = sheet(`
        <h3>${esc(tx('Regiebericht'))}</h3>
        <form id="rgf" class="regie-form">
          <label class="feld"><span>${esc(tx('Datum'))}</span><input type="date" name="datum" value="${esc(stand.datum)}" required></label>
          <label class="feld"><span>${esc(tx('Was wurde gemacht?'))}</span><textarea name="arbeiten" rows="3" required>${esc(stand.arbeiten)}</textarea></label>
          <div class="label">${esc(tx('Arbeitszeit'))}</div>
          <div class="regie-zeilen" data-art="lohn">${stand.lohn.map((z, i) => `
            <div class="regie-zeile">
              <input name="lohn-name-${i}" value="${esc(z.name)}" placeholder="${esc(tx('Name'))}" list="rg-namen" aria-label="${esc(tx('Name'))}">
              <input name="lohn-std-${i}" value="${esc(z.stunden)}" placeholder="${esc(tx('Std.'))}" inputmode="decimal" class="regie-zahl" aria-label="${esc(tx('Stunden'))}">
              <button type="button" class="rund klein-rund" data-weg="lohn:${i}" aria-label="${esc(tx('Zeile entfernen'))}">✕</button>
            </div>`).join('')}</div>
          <button type="button" class="btn sekundaer klein" data-plus="lohn">＋ ${esc(tx('Person'))}</button>
          <datalist id="rg-namen">${namen.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
          <div class="label" style="margin-top:14px">${esc(tx('Material'))}</div>
          <div class="regie-zeilen" data-art="material">${stand.material.map((z, i) => `
            <div class="regie-zeile">
              <input name="mat-text-${i}" value="${esc(z.text)}" placeholder="${esc(tx('z. B. Steckdose UP'))}" list="rg-material" aria-label="${esc(tx('Material'))}">
              <input name="mat-menge-${i}" value="${esc(z.menge)}" placeholder="${esc(tx('Menge'))}" inputmode="decimal" class="regie-zahl" aria-label="${esc(tx('Menge'))}">
              <input name="mat-einheit-${i}" value="${esc(z.einheit || 'Stk.')}" list="rg-einheiten" class="regie-einheit" aria-label="${esc(tx('Einheit'))}">
              <button type="button" class="rund klein-rund" data-weg="material:${i}" aria-label="${esc(tx('Zeile entfernen'))}">✕</button>
            </div>`).join('')}</div>
          <button type="button" class="btn sekundaer klein" data-plus="material">＋ ${esc(tx('Material'))}</button>
          <datalist id="rg-material">${material.slice(0, 300).map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
          <datalist id="rg-einheiten">${EINHEITEN.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
          <button class="btn block" type="submit" style="margin-top:16px">✍ ${esc(tx('Kunde unterschreiben lassen'))}</button>
          ${ohneUnterschriftErlaubt ? `<button type="button" class="btn sekundaer block" id="rg-ohne" style="margin-top:8px">${esc(tx('Ohne Unterschrift speichern'))}</button>` : ''}
        </form>`);
      const f = s.querySelector('#rgf');
      const lies = () => {
        const v = (n) => f.elements[n]?.value ?? '';
        stand = {
          datum: v('datum'), arbeiten: v('arbeiten'),
          lohn: stand.lohn.map((_, i) => ({ name: v(`lohn-name-${i}`), stunden: v(`lohn-std-${i}`) })),
          material: stand.material.map((_, i) => ({ text: v(`mat-text-${i}`), menge: v(`mat-menge-${i}`), einheit: v(`mat-einheit-${i}`) })),
        };
      };
      s.querySelectorAll('[data-plus]').forEach((b) => b.addEventListener('click', () => {
        lies();
        if (b.dataset.plus === 'lohn') stand.lohn.push({ name: '', stunden: '' }); else stand.material.push({ text: '', menge: '', einheit: 'Stk.' });
        zeigen();
        const neu = document.querySelector(`.regie-zeilen[data-art="${b.dataset.plus}"] .regie-zeile:last-child input`);
        neu?.focus();
      }));
      s.querySelectorAll('[data-weg]').forEach((b) => b.addEventListener('click', () => {
        lies();
        const [art, i] = b.dataset.weg.split(':');
        stand[art].splice(Number(i), 1);
        zeigen();
      }));
      // Stunden gleich prüfen, damit "1:30" usw. sichtbar umgerechnet wird
      s.querySelectorAll('input[name^="lohn-std-"]').forEach((el) => el.addEventListener('change', () => {
        const h = stundenWert(el.value);
        if (h != null) el.value = String(h).replace('.', ',');
      }));
      const pruefe = () => {
        lies();
        try { return regiebericht(stand, { id: 'pruefung' }); } catch (err) { toast(tx(err.message), 'fehler'); return null; }
      };
      s.querySelector('#rg-ohne')?.addEventListener('click', () => {
        const r = pruefe();
        if (r) resolve({ ...stand, unterschrift: null });
        // Sheet bleibt offen, bis der Aufrufer es schließt
      });
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = pruefe();
        if (!r) return;
        const u = await unterschreibenLassen({ titel: 'Regiebericht unterschreiben', text: regieZusammenfassung(r), name: kundeName, ort });
        if (!u) { zeigen(); return; } // abgebrochen: Eingaben bleiben erhalten
        resolve({ ...stand, unterschrift: u });
      });
    };
    zeigen();
  });
}
