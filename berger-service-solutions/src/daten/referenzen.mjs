/**
 * Referenzprojekte.
 *
 * Nur Angaben, die durch eigene Fotos belegt sind. Ort (Stadt/Stadtteil), Dauer und
 * Jahr werden ausschließlich vom Inhaber geliefert – solange sie `null` sind, werden
 * sie auf der Website NICHT angezeigt (nichts erfinden). Fehlende Angaben erscheinen
 * beim Build unter „Offene Konfigurationspunkte“.
 *
 * Kundennamen und Hausnummern werden grundsätzlich nicht veröffentlicht.
 */
import { FOTO, VORHER_NACHHER, GEWERBE_FOTOS } from './fotos.mjs';

const GF = Object.fromEntries(GEWERBE_FOTOS.map((f) => [f.id, f]));

export const REFERENZEN = [
  {
    id: 'ladenlokal-umbau',
    titel: 'Umbau eines Ladenlokals',
    kunde: 'Gewerbe',
    art: 'Elektroinstallation und Innenausbau für ein leerstehendes Ladenlokal.',
    leistungen: ['elektroinstallation', 'trockenbau-innenausbau'],
    fotos: [GF['ladenlokal-vorher-eingang'], GF['ladenlokal-vorher-front']],
    fotoHinweis: 'Ausgangszustand vor Beginn der Arbeiten.',
    ort: null, // z. B. 'Essen-Rüttenscheid'
    dauer: null, // z. B. '3 Wochen'
    jahr: null,
  },
  {
    id: 'raum-sanierung',
    titel: 'Sanierung eines Wohnraums vom Rohbau bis zur Übergabe',
    art: 'Neue Elektroinstallation, Putz- und Trockenbauarbeiten aus einer Hand – vom entkernten Raum bis zur Übergabe für Boden und Anstrich.',
    leistungen: ['elektrosanierung', 'trockenbau-innenausbau', 'wohnungssanierung'],
    fotos: [{ ...VORHER_NACHHER.vorher, titel: 'Vorher' }, { ...VORHER_NACHHER.nachher, titel: 'Nachher' }],
    ort: null,
    dauer: null,
    jahr: null,
  },
  {
    id: 'zaehlerschrank-neuaufbau',
    titel: 'Neuaufbau eines Zählerschranks mit drei Zählerplätzen',
    art: 'Zählerschrank neu aufgebaut und verdrahtet: Unterverteilungen, Sammelschienen und Überspannungsschutz, anschließend abgedeckt und beschriftet.',
    leistungen: ['zaehlerschrank-unterverteilung', 'elektrosanierung'],
    fotos: [FOTO['zaehlerschrank-verdrahtung'], FOTO['zaehlerschrank-fertig']],
    ort: null,
    dauer: null,
    jahr: null,
  },
];

/** Liste der Referenzen, bei denen Angaben des Inhabers fehlen. */
export function offeneReferenzangaben() {
  return REFERENZEN.filter((r) => !r.ort || !r.dauer).map((r) => r.id);
}
