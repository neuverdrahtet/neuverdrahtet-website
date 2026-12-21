// Auswahl der Bedarfs- und Alternativpositionen (Kundenseite und Büro):
// Bedarfspositionen zum Ankreuzen, Alternativen je Bezugsposition als
// Entweder-oder.
import { esc } from './ui.js';
import { VARIANTEN, alternativBezug, variantenPositionen, variantenBetrag, positionsBetrag, formatEuro, formatMenge } from './logik.js';

/** Gruppen der Auswahl: je Bezugsposition ihre Alternativen, dazu einzeln wählbare Positionen. */
export function wahlGruppen(positionen = []) {
  const varianten = variantenPositionen(positionen);
  const gruppen = new Map();
  const einzeln = [];
  for (const pos of varianten) {
    const bezug = alternativBezug(positionen, pos);
    if (!bezug) { einzeln.push(pos); continue; }
    if (!gruppen.has(bezug.id)) gruppen.set(bezug.id, { bezug, alternativen: [] });
    gruppen.get(bezug.id).alternativen.push(pos);
  }
  return { gruppen: [...gruppen.values()], einzeln };
}

const zeile = (pos, betrag) => `<span class="wahl-text"><b>${esc(pos.bezeichnung || 'Position')}</b>
  <span class="mute klein">${esc(formatMenge(pos.menge))} ${esc(pos.einheit || '')} × ${esc(formatEuro(pos.einzelpreis))} = ${esc(formatEuro(betrag))}${pos.beschreibung ? `<br>${esc(pos.beschreibung)}` : ''}</span></span>`;

/** HTML der Auswahl (leer, wenn es nichts zu wählen gibt). */
export function wahlHtml(positionen = [], wahl = []) {
  const { gruppen, einzeln } = wahlGruppen(positionen);
  if (!gruppen.length && !einzeln.length) return '';
  const gewaehlt = new Set(wahl || []);
  return `<div class="wahl">
    ${gruppen.map(({ bezug, alternativen }) => `
      <fieldset class="wahl-gruppe"><legend>Ausführung: ${esc(bezug.bezeichnung || 'Position')}</legend>
        <label class="wahl-zeile"><input type="radio" name="alt-${esc(bezug.id)}" value="" ${alternativen.some((a) => gewaehlt.has(a.id)) ? '' : 'checked'}>${zeile(bezug, positionsBetrag(bezug))}<span class="wahl-marke">wie angeboten</span></label>
        ${alternativen.map((a) => `<label class="wahl-zeile"><input type="radio" name="alt-${esc(bezug.id)}" value="${esc(a.id)}" ${gewaehlt.has(a.id) ? 'checked' : ''}>${zeile(a, variantenBetrag(a))}<span class="wahl-marke">Alternative</span></label>`).join('')}
      </fieldset>`).join('')}
    ${einzeln.length ? `<fieldset class="wahl-gruppe"><legend>Zusätzlich beauftragen (optional)</legend>
      ${einzeln.map((pos) => `<label class="wahl-zeile"><input type="checkbox" name="opt-${esc(pos.id)}" ${gewaehlt.has(pos.id) ? 'checked' : ''}>${zeile(pos, variantenBetrag(pos))}<span class="wahl-marke">${esc(VARIANTEN[pos.variante])}</span></label>`).join('')}
    </fieldset>` : ''}
  </div>`;
}

/** Gewählte Positionen (IDs) aus dem Formular mit wahlHtml. */
export function wahlAusFormular(form) {
  const ids = [];
  form.querySelectorAll('.wahl input').forEach((el) => {
    if (!el.checked) return;
    if (el.type === 'radio' && el.value) ids.push(el.value);
    if (el.type === 'checkbox' && el.name.startsWith('opt-')) ids.push(el.name.slice(4));
  });
  return ids;
}
