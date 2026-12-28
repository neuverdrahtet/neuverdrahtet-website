// Anlagenverzeichnis & AfA-Liste aus Inventar (Werkzeug & Geräte, Fahrzeuge):
// Anschaffungskosten netto, Kaufdatum, Nutzungsdauer, Methode (linear
// monatsgenau, GWG bis 800 € sofort, Sammelposten 250–1.000 € über 5 Jahre,
// digitale Wirtschaftsgüter mit 1 Jahr), Restbuchwert, Abgang. Daten am
// Inventar-Eintrag (x.afa). Reine Logik (tests/runde22.test.mjs).
// Keine Steuerberatung.

export const AFA_HINWEIS = 'Vorschlag zur Vorbereitung für die Steuerberatung (Nutzungsdauern nach amtlichen AfA-Tabellen, GWG § 6 Abs. 2 EStG, Sammelposten § 6 Abs. 2a EStG, digitale Wirtschaftsgüter nach BMF-Schreiben vom 22.02.2022). Das Wahlrecht (GWG oder Sammelposten) gilt einheitlich für alle Anschaffungen eines Jahres. Keine Steuerberatung.';
export const GWG_GRENZE = 800;
export const SAMMEL_VON = 250;
export const SAMMEL_BIS = 1000;
export const AFA_KATEGORIEN = {
  pkw: { titel: 'PKW', nd: 6 },
  transporter: { titel: 'Transporter / LKW', nd: 9 },
  computer: { titel: 'Computer, Laptop, Tablet, Drucker, Software', nd: 1, digital: true },
  werkzeug: { titel: 'Werkzeug, Elektrowerkzeug, Messgeräte', nd: 5 },
  maschine: { titel: 'Maschinen, Stromerzeuger, Bautrockner', nd: 10 },
  buero: { titel: 'Büromöbel, Einrichtung', nd: 13 },
  sonstig: { titel: 'Sonstiges Anlagevermögen', nd: 5 },
};
export const AFA_METHODEN = { linear: 'linear (monatsgenau)', gwg: 'GWG – Sofortabschreibung', sammel: 'Sammelposten (5 Jahre)', digital: 'Digitales Wirtschaftsgut (1 Jahr)' };
const cent = (n) => Math.round((Number(n) || 0) * 100) / 100;
const iso = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '');
const zahl = (v) => (v === undefined || v === null || v === '' ? NaN : Number(String(v).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')));

/** Standard-Kategorie aus dem Inventar-Eintrag. */
export function afaKategorieVon(x = {}) {
  if (x.afa?.kategorie && AFA_KATEGORIEN[x.afa.kategorie]) return x.afa.kategorie;
  if (x.art === 'fahrzeug') return /pkw|kombi|golf|passat|octavia/i.test(`${x.modell} ${x.name}`) ? 'pkw' : 'transporter';
  if (/laptop|notebook|computer|pc\b|tablet|ipad|drucker|software|monitor/i.test(x.name || '')) return 'computer';
  if (/aggregat|stromerzeuger|bautrockner|kompressor|hebebühne/i.test(x.name || '')) return 'maschine';
  return 'werkzeug';
}

export function standardMethode(ak, kategorie) {
  if (AFA_KATEGORIEN[kategorie]?.digital) return 'digital';
  return ak <= GWG_GRENZE ? 'gwg' : 'linear';
}

/** Eingabe prüfen → x.afa */
export function afaAusEingabe(x, d = {}) {
  const kategorie = AFA_KATEGORIEN[d.kategorie] ? d.kategorie : afaKategorieVon(x);
  const kaufdatum = iso(d.kaufdatum);
  if (!kaufdatum) throw new Error('Bitte das Kaufdatum angeben.');
  const ak = cent(zahl(d.ak));
  if (!(ak > 0) || ak > 5e6) throw new Error('Bitte die Anschaffungskosten (netto) angeben.');
  const methode = AFA_METHODEN[d.methode] ? d.methode : standardMethode(ak, kategorie);
  if (methode === 'gwg' && ak > GWG_GRENZE) throw new Error(`Sofortabschreibung als GWG nur bis ${GWG_GRENZE} € netto.`);
  if (methode === 'sammel' && !(ak > SAMMEL_VON && ak <= SAMMEL_BIS)) throw new Error(`Sammelposten nur für ${SAMMEL_VON} – ${SAMMEL_BIS} € netto.`);
  const ndRoh = zahl(d.nd);
  const nd = methode === 'digital' ? 1 : Number.isFinite(ndRoh) && ndRoh > 0 ? Math.min(50, Math.round(ndRoh)) : AFA_KATEGORIEN[kategorie].nd;
  const abgang = iso(d.abgang);
  if (abgang && abgang < kaufdatum) throw new Error('Der Abgang kann nicht vor dem Kauf liegen.');
  const erloes = zahl(d.abgangErloes);
  return { ...x, afa: { kategorie, kaufdatum, ak, nd, methode, abgang, abgangErloes: Number.isFinite(erloes) && erloes > 0 ? cent(erloes) : 0, privatanteil: 0 } };
}

/** AfA-Daten (gespeichert oder aus kaufdatum/kaufpreis vorgeschlagen). */
export function afaVon(x) {
  if (x.afa?.kaufdatum && x.afa.ak > 0) return x.afa;
  if (iso(x.kaufdatum) && Number(x.kaufpreis) > 0) {
    const kategorie = afaKategorieVon(x);
    const ak = cent(x.kaufpreis);
    return { kategorie, kaufdatum: x.kaufdatum, ak, nd: AFA_KATEGORIEN[kategorie].nd, methode: standardMethode(ak, kategorie), abgang: x.ausgemustert && iso(x.ausgemustertAm) ? x.ausgemustertAm : '', abgangErloes: 0, vorschlag: true };
  }
  return null;
}

const monatIndex = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1;

/** Kumulierte AfA bis Ende des Jahres j. */
function kumuliert(a, j) {
  const kj = Number(a.kaufdatum.slice(0, 4));
  if (j < kj) return 0;
  if (a.methode === 'gwg' || a.methode === 'digital') return a.ak;
  if (a.methode === 'sammel') return cent(Math.min(a.ak, (a.ak / 5) * Math.min(5, j - kj + 1)));
  const rate = a.ak / (a.nd * 12);
  const start = monatIndex(a.kaufdatum);
  let ende = Math.min(start + a.nd * 12 - 1, j * 12 + 11);
  if (a.abgang) ende = Math.min(ende, monatIndex(a.abgang));
  const monate = Math.max(0, ende - start + 1);
  return cent(Math.min(a.ak, rate * monate));
}

/** Werte eines Wirtschaftsguts im Jahr j. */
export function afaJahr(a, j) {
  const kj = Number(a.kaufdatum.slice(0, 4));
  const vorher = kumuliert(a, j - 1);
  const bis = kumuliert(a, j);
  const afa = cent(bis - vorher);
  const zugang = kj === j ? a.ak : 0;
  const rbwAnfang = kj < j ? cent(a.ak - vorher) : 0;
  const abgangJahr = a.abgang && a.methode !== 'sammel' ? Number(a.abgang.slice(0, 4)) : null;
  const abgang = abgangJahr === j ? cent(a.ak - bis) : 0;
  const weg = abgangJahr !== null && abgangJahr < j;
  const rbwEnde = weg || abgangJahr === j ? 0 : cent(a.ak - bis);
  return { zugang, rbwAnfang: weg ? 0 : rbwAnfang, afa: weg ? 0 : afa, abgang, rbwEnde, weg, kumuliert: bis };
}

/** Anlagenverzeichnis eines Jahres. */
export function anlagenverzeichnis(inventar = [], jahr) {
  const j = Number(jahr);
  const zeilen = [];
  const ohne = [];
  for (const x of inventar) {
    if (x._geloescht || !(x.art === 'werkzeug' || x.art === 'fahrzeug')) continue;
    const a = afaVon(x);
    if (!a) { if (!x.ausgemustert) ohne.push(x); continue; }
    if (Number(a.kaufdatum.slice(0, 4)) > j) continue;
    const w = afaJahr(a, j);
    if (w.weg) continue;
    if ((a.methode === 'gwg' || a.methode === 'digital') && Number(a.kaufdatum.slice(0, 4)) < j) continue;
    zeilen.push({ x, a, ...w });
  }
  zeilen.sort((p, q) => p.a.kaufdatum.localeCompare(q.a.kaufdatum) || String(p.x.name).localeCompare(String(q.x.name), 'de'));
  const s = (k, f = () => true) => cent(zeilen.filter(f).reduce((n, z) => n + z[k], 0));
  return {
    jahr: j, zeilen, ohne,
    summen: { zugang: s('zugang'), afa: s('afa'), abgang: s('abgang'), rbwEnde: s('rbwEnde'), rbwAnfang: s('rbwAnfang'), gwg: s('afa', (z) => z.a.methode === 'gwg'), sammel: s('afa', (z) => z.a.methode === 'sammel'), digital: s('afa', (z) => z.a.methode === 'digital'), linear: s('afa', (z) => z.a.methode === 'linear') },
    wahlrechtKonflikt: (() => { const neu = zeilen.filter((z) => Number(z.a.kaufdatum.slice(0, 4)) === j); return neu.some((z) => z.a.methode === 'sammel') && neu.some((z) => z.a.methode === 'gwg' && z.a.ak > SAMMEL_VON); })(),
  };
}

const de = (n) => cent(n).toFixed(2).replace('.', ',');
const dat = (d) => (d ? d.split('-').reverse().join('.') : '');

export function afaCsv(v) {
  const kopf = ['Bezeichnung', 'Inventar-Nr.', 'Kategorie', 'Kaufdatum', 'AK netto', 'ND Jahre', 'Methode', `RBW 01.01.${v.jahr}`, 'Zugang', `AfA ${v.jahr}`, 'Abgang (RBW)', 'Abgangsdatum', `RBW 31.12.${v.jahr}`];
  const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const zeilen = v.zeilen.map((z) => [z.x.name, z.x.inventarnummer || '', AFA_KATEGORIEN[z.a.kategorie].titel, dat(z.a.kaufdatum), de(z.a.ak), z.a.nd, AFA_METHODEN[z.a.methode], de(z.rbwAnfang), de(z.zugang), de(z.afa), de(z.abgang), dat(z.a.abgang), de(z.rbwEnde)]);
  zeilen.push(['Summe', '', '', '', '', '', '', de(v.summen.rbwAnfang), de(v.summen.zugang), de(v.summen.afa), de(v.summen.abgang), '', de(v.summen.rbwEnde)]);
  return `\ufeff${[kopf, ...zeilen].map((r) => r.map(q).join(';')).join('\r\n')}\r\n`;
}

export function afaPdf(v) {
  return {
    abschnitte: [
      { titel: `Anlagenverzeichnis ${v.jahr}`, kopf: ['Bezeichnung', 'Kauf', 'AK netto', 'ND', 'Methode', 'RBW 01.01.', `AfA ${v.jahr}`, 'Abgang', 'RBW 31.12.'], zeilen: v.zeilen.map((z) => [z.x.name, dat(z.a.kaufdatum), de(z.a.ak), String(z.a.nd), AFA_METHODEN[z.a.methode], de(z.rbwAnfang), de(z.afa), z.abgang ? `${de(z.abgang)} (${dat(z.a.abgang)})` : '', de(z.rbwEnde)]) },
      { titel: 'Summen', kopf: ['Posten', 'Betrag €'], zeilen: [['Zugänge', de(v.summen.zugang)], ['AfA linear', de(v.summen.linear)], ['GWG (Sofortabschreibung)', de(v.summen.gwg)], ['Sammelposten (1/5)', de(v.summen.sammel)], ['Digitale Wirtschaftsgüter', de(v.summen.digital)], ['AfA gesamt', de(v.summen.afa)], ['Abgänge (Restbuchwert)', de(v.summen.abgang)], ['Restbuchwert 31.12.', de(v.summen.rbwEnde)]] },
    ],
  };
}
