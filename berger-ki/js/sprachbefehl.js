// Sprachbefehle für Monteure: „Zeit starten Baustelle Müller“, „Feierabend,
// 30 Minuten Pause“, „Notiz: Dose im Flur fehlt“, „Material: 3 Rollen NYM
// 3x1,5“, „Mangel: FI löst aus“, „Tagebuch: Leitungen im EG verlegt“,
// „Foto“, „Wo ist mein nächster Termin?“. Erkennt die App selbst (ohne KI,
// offline) – auf Deutsch und in der App-Sprache des Monteurs. Freie Texte
// bleiben in der gesprochenen Sprache; das Büro übersetzt sie beim Übernehmen.

const ZAHLWORTE = { ein: 1, eins: 1, eine: 1, einen: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, zwoelf: 12, fünfzehn: 15, zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50, hundert: 100, halbe: 0.5 };
const EINHEITEN = [
  [/^(rolle|rollen|ring|ringe|roll|rolls|rolka|rolki|rolek|rolă|role|rulo|рулон|рулона|рулонов|рулони|rola)$/iu, 'Rolle'],
  [/^(stück|stueck|stk\.?|teile?|pieces?|pcs|sztuk[ia]?|szt\.?|bucăți|bucati|buc\.?|adet|штук[аи]?|шт\.?|komada?|kom\.?)$/iu, 'Stk.'],
  [/^(meter|m|meters|metres?|metr[óy]w|metry|metri|metre|метр(ов|а)?|метрів|metara)$/iu, 'm'],
  [/^(packung|packungen|pack|päckchen|paket|pakete|packs?|packets?|opakowani[ae]|paczk[ia]|pachet|упаковк[аи]|пачк[аи]|pakiranje)$/iu, 'Pkg.'],
  [/^(karton|kartons|kiste|kisten|box|boxes|kartony?|cutie|cutii|kutu|коробк[аи]|kutija|kutije)$/iu, 'Karton'],
  [/^(beutel|tüte|tüten|bags?|worek|woreczek|pungă|torba|пакет|пакета|vrećica)$/iu, 'Beutel'],
];

// Schlüsselwörter je Sprache (klein geschrieben). Deutsch gilt immer zusätzlich.
const WORTE = {
  de: {
    zusatz: ['zusatz', 'zusatzarbeit', 'zusätzlich', 'zusaetzlich', 'nachtrag', 'extra'],
    notiz: ['notiz', 'notieren', 'merken', 'info'],
    mangel: ['mangel', 'mängel', 'maengel', 'problem', 'schaden', 'fehler'],
    material: ['material', 'bestellen', 'bestellung', 'brauche', 'wir brauchen', 'es fehlt', 'fehlt'],
    rest: ['restmaterial', 'rest', 'übrig', 'uebrig', 'zurück ins lager', 'zurück'],
    tagebuch: ['tagebuch', 'bautagebuch', 'heute gemacht', 'heute erledigt'],
    foto: ['foto', 'bild', 'kamera', 'fotografieren'],
    termin: ['nächster termin', 'naechster termin', 'nächsten termin', 'mein termin', 'meine termine', 'wo muss ich hin', 'wohin muss ich', 'wo geht es hin'],
    stopp: ['feierabend', 'schluss', 'stopp', 'stop', 'stoppen', 'beenden', 'beende', 'aufhören', 'ende', 'fertig'],
    start: ['starten', 'starte', 'start', 'beginnen', 'beginne', 'anfangen', 'fange', 'los', 'loslegen', 'einstempeln'],
    pause: ['pause'],
    fuell: ['zeit', 'arbeit', 'arbeitszeit', 'jetzt', 'an', 'ich', 'mit', 'der', 'die'],
  },
  en: {
    zusatz: ['extra work', 'additional work', 'additional', 'extra'],
    notiz: ['note', 'info'], mangel: ['defect', 'problem', 'fault', 'damage'], material: ['material', 'materials', 'order', 'we need', 'need'],
    rest: ['leftover', 'left over', 'return to stock', 'return'],
    tagebuch: ['diary', 'site diary', 'log', 'done today', 'today done'], foto: ['photo', 'picture', 'camera'],
    termin: ['next appointment', 'next job', 'where is my next', 'where do i go'],
    stopp: ['finish', 'finished', 'stop', 'clock out', 'end', 'done for today'], start: ['start', 'begin', 'clock in'], pause: ['break'], fuell: ['time', 'work', 'now', 'i', 'at', 'on', 'the'],
  },
  pl: {
    zusatz: ['dodatkowa praca', 'dodatkowo', 'dodatek'],
    notiz: ['notatka', 'notuj', 'zanotuj', 'info'], mangel: ['usterka', 'problem', 'wada', 'uszkodzenie', 'błąd'], material: ['materiał', 'material', 'potrzebujemy', 'potrzebuję', 'brakuje', 'zamów'],
    rest: ['resztki', 'reszta', 'zostało', 'zwrot'],
    tagebuch: ['dziennik budowy', 'dziennik', 'dzisiaj zrobione', 'zrobione dzisiaj'], foto: ['zdjęcie', 'foto', 'aparat'],
    termin: ['następny termin', 'gdzie jest mój następny', 'następne zlecenie', 'dokąd jadę'],
    stopp: ['koniec', 'fajrant', 'stop', 'kończę', 'zakończ'], start: ['start', 'zaczynam', 'rozpocznij', 'początek', 'zacznij'], pause: ['przerwa', 'przerwy'], fuell: ['czas', 'pracy', 'praca', 'teraz', 'na', 'w', 'u', 'budowa'],
  },
  ro: {
    zusatz: ['lucrare suplimentară', 'suplimentar', 'în plus'],
    notiz: ['notă', 'nota', 'notiță', 'info'], mangel: ['defect', 'problemă', 'problema', 'deteriorare', 'eroare'], material: ['material', 'materiale', 'avem nevoie', 'am nevoie', 'lipsește', 'comandă'],
    rest: ['rest', 'a rămas', 'au rămas', 'retur'],
    tagebuch: ['jurnal de șantier', 'jurnal', 'azi am făcut'], foto: ['poză', 'poza', 'fotografie', 'foto', 'cameră'],
    termin: ['următoarea programare', 'următorul termen', 'unde e următoarea', 'unde merg'],
    stopp: ['gata', 'stop', 'termin', 'sfârșit', 'final'], start: ['start', 'încep', 'pornește', 'începe'], pause: ['pauză', 'pauza'], fuell: ['timp', 'lucru', 'lucrul', 'acum', 'la', 'pe', 'șantier'],
  },
  tr: {
    zusatz: ['ek iş', 'ilave iş', 'ilave', 'ekstra'],
    notiz: ['not', 'bilgi'], mangel: ['arıza', 'ariza', 'sorun', 'problem', 'hasar', 'hata', 'kusur'], material: ['malzeme', 'ihtiyacım var', 'lazım', 'gerekli', 'eksik', 'sipariş'],
    rest: ['artan', 'kalan', 'iade'],
    tagebuch: ['şantiye günlüğü', 'günlük', 'bugün yapılan'], foto: ['fotoğraf', 'foto', 'resim', 'kamera'],
    termin: ['sonraki randevu', 'bir sonraki iş', 'sonraki termin', 'nereye gidiyorum'],
    stopp: ['bitir', 'bitti', 'paydos', 'dur', 'stop', 'mesai bitti'], start: ['başla', 'başlat', 'başlıyorum', 'start'], pause: ['mola'], fuell: ['zaman', 'iş', 'şimdi', 'de', 'da', 'şantiye'],
  },
  ru: {
    zusatz: ['дополнительная работа', 'дополнительно', 'доп работа'],
    notiz: ['заметка', 'записать', 'запиши', 'инфо'], mangel: ['дефект', 'проблема', 'неисправность', 'повреждение', 'ошибка'], material: ['материал', 'материалы', 'нужно', 'нужен', 'нужны', 'не хватает', 'заказать'],
    rest: ['остаток', 'осталось', 'возврат'],
    tagebuch: ['журнал', 'дневник', 'сегодня сделано'], foto: ['фото', 'фотография', 'снимок', 'камера'],
    termin: ['следующий термин', 'следующий выезд', 'следующая встреча', 'куда дальше', 'где следующий'],
    stopp: ['конец', 'стоп', 'закончить', 'заканчиваю', 'хватит'], start: ['старт', 'начать', 'начинаю', 'начало'], pause: ['перерыв'], fuell: ['время', 'работа', 'работу', 'сейчас', 'на', 'в', 'у', 'объект'],
  },
  uk: {
    zusatz: ['додаткова робота', 'додатково'],
    notiz: ['нотатка', 'записати', 'запиши', 'інфо'], mangel: ['дефект', 'проблема', 'несправність', 'пошкодження', 'помилка'], material: ['матеріал', 'матеріали', 'потрібно', 'потрібен', 'потрібні', 'не вистачає', 'замовити'],
    rest: ['залишок', 'залишилось', 'повернення'],
    tagebuch: ['журнал', 'щоденник', 'сьогодні зроблено'], foto: ['фото', 'фотографія', 'знімок', 'камера'],
    termin: ['наступний термін', 'наступний виїзд', 'наступна зустріч', 'куди далі', 'де наступний'],
    stopp: ['кінець', 'стоп', 'закінчити', 'закінчую', 'досить'], start: ['старт', 'почати', 'починаю', 'початок'], pause: ['перерва'], fuell: ['час', 'робота', 'роботу', 'зараз', 'на', 'в', 'у', 'об’єкт'],
  },
  hr: {
    zusatz: ['dodatni rad', 'dodatno', 'ekstra'],
    notiz: ['bilješka', 'biljeska', 'zabilježi', 'info'], mangel: ['kvar', 'problem', 'greška', 'greska', 'oštećenje', 'nedostatak'], material: ['materijal', 'trebamo', 'trebam', 'fali', 'nedostaje', 'naruči'],
    rest: ['ostatak', 'ostalo', 'povrat'],
    tagebuch: ['građevinski dnevnik', 'dnevnik', 'danas napravljeno'], foto: ['fotografija', 'slika', 'foto', 'kamera'],
    termin: ['sljedeći termin', 'slijedeći termin', 'sljedeći posao', 'gdje je sljedeći', 'kamo idem'],
    stopp: ['kraj', 'stop', 'gotovo', 'završi', 'završavam', 'fajrunt'], start: ['start', 'počni', 'počinjem', 'početak'], pause: ['pauza', 'pauze'], fuell: ['vrijeme', 'posao', 'rad', 'sada', 'na', 'u', 'kod', 'gradilište'],
  },
};

/** Beispiele fürs Ansagen in der jeweiligen Sprache. */
export const BEISPIELE = {
  de: ['Zeit starten Baustelle Müller', 'Feierabend, 30 Minuten Pause', 'Notiz: Dose im Flur fehlt', 'Material: 3 Rollen NYM 3x1,5', 'Mangel: FI löst aus', 'Tagebuch: Leitungen im EG verlegt', 'Foto', 'Wo ist mein nächster Termin?'],
  en: ['Start Müller site', 'Finish, 30 minutes break', 'Note: socket in hallway missing', 'Material: 3 rolls NYM 3x1.5', 'Defect: RCD trips', 'Diary: cables laid on ground floor', 'Photo', 'Where is my next appointment?'],
  pl: ['Start budowa Müller', 'Fajrant, 30 minut przerwy', 'Notatka: brakuje puszki w korytarzu', 'Materiał: 3 rolki NYM 3x1,5', 'Usterka: wybija różnicówkę', 'Dziennik: przewody na parterze położone', 'Zdjęcie', 'Gdzie jest mój następny termin?'],
  ro: ['Start șantier Müller', 'Gata, 30 minute pauză', 'Notă: lipsește doza pe hol', 'Material: 3 role NYM 3x1,5', 'Defect: sare diferențialul', 'Jurnal: cabluri trase la parter', 'Poză', 'Unde e următoarea programare?'],
  tr: ['Başla şantiye Müller', 'Paydos, 30 dakika mola', 'Not: koridorda buat eksik', 'Malzeme: 3 rulo NYM 3x1,5', 'Arıza: kaçak akım rölesi atıyor', 'Günlük: zemin katta kablolar çekildi', 'Fotoğraf', 'Sonraki randevu nerede?'],
  ru: ['Старт объект Мюллер', 'Конец, перерыв 30 минут', 'Заметка: в коридоре нет коробки', 'Материал: 3 рулона NYM 3x1,5', 'Дефект: выбивает УЗО', 'Журнал: на первом этаже проложены кабели', 'Фото', 'Где следующий выезд?'],
  uk: ['Старт об’єкт Мюллер', 'Кінець, перерва 30 хвилин', 'Нотатка: у коридорі немає коробки', 'Матеріал: 3 рулони NYM 3x1,5', 'Дефект: вибиває ПЗВ', 'Журнал: на першому поверсі прокладені кабелі', 'Фото', 'Де наступний виїзд?'],
  hr: ['Počni gradilište Müller', 'Kraj, 30 minuta pauze', 'Bilješka: fali kutija u hodniku', 'Materijal: 3 role NYM 3x1,5', 'Kvar: izbacuje FID sklopka', 'Dnevnik: položeni kablovi u prizemlju', 'Slika', 'Gdje je sljedeći termin?'],
};

const norm = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/[„“"«»]/g, '').replace(/\s+/g, ' ').trim();
const zahl = (w) => {
  const t = String(w || '').toLowerCase().replace(/[.,]+$/, '');
  if (/^\d+(?:[.,]\d+)?$/.test(t)) return Number(t.replace(',', '.'));
  return ZAHLWORTE[t] ?? null;
};
// Wortgrenzen auch für Umlaute, Kyrillisch usw. (\b kennt nur ASCII)
const GRENZE = '(?=$|[^\\p{L}\\p{N}])';
const VOR = '(?<![\\p{L}\\p{N}])';
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wortRe = (w, flags = 'u') => new RegExp(`${VOR}${escRe(w)}${GRENZE}`, flags);
const enthaelt = (t, liste) => liste.some((w) => wortRe(w).test(t));
const entferne = (t, liste) => liste.reduce((s, w) => s.replace(wortRe(w, 'gu'), ' '), t);

function worte(sprache) {
  const de = WORTE.de;
  const l = sprache && sprache !== 'de' ? WORTE[sprache] : null;
  if (!l) return de;
  return Object.fromEntries(Object.keys(de).map((k) => [k, [...(l[k] || []), ...de[k]]]));
}

/** Schlüsselwort am Anfang: liefert den Rest im Originaltext (oder null). */
function amAnfang(roh, liste) {
  const t = roh.toLowerCase();
  for (const w of [...liste].sort((a, b) => b.length - a.length)) {
    if (new RegExp(`^${escRe(w)}${GRENZE}`, 'u').test(t)) {
      const rest = roh.slice(0, w.length).toLowerCase() === w ? roh.slice(w.length) : t.slice(w.length);
      return rest.replace(/^[\s:,.\-–]+/, '').trim();
    }
  }
  return null;
}

/** Baustelle zu einem gesprochenen Namen: Titel-, Kunden- oder Ortsteil, beste Übereinstimmung. */
export function findeBaustelle(text, baustellen = []) {
  const woerter = norm(text).replace(/\b(baustelle|bei|auf|in|der|die|das|dem|den|beim|projekt|kunde|kundin|familie|herr|frau)\b/g, ' ').split(/[^\p{L}\d]+/u).filter((w) => w.length >= 3);
  if (!woerter.length) return null;
  let beste = null;
  for (const b of baustellen) {
    const ziel = norm([b.titel, b.kunde, b.kundeName, b.ort, b.adresse, b.strasse].filter(Boolean).join(' '));
    const treffer = woerter.filter((w) => ziel.includes(w)).length;
    if (treffer && (!beste || treffer > beste.treffer)) beste = { b, treffer };
  }
  return beste?.b || null;
}

/** Material „3 Rollen NYM 3x1,5“ → { menge, einheit, artikel }. */
export function materialAus(text) {
  const t = String(text || '').trim().replace(/[.!]+$/, '');
  const teile = t.split(/\s+/);
  let menge = zahl(teile[0]);
  let i = menge === null ? 0 : 1;
  if (menge === null) menge = 1;
  let einheit = 'Stk.';
  const e = EINHEITEN.find(([re]) => re.test(teile[i] || ''));
  if (e) { einheit = e[1]; i += 1; }
  const artikel = teile.slice(i).join(' ').replace(/^(x|mal)\s+/i, '').trim();
  return artikel ? { menge, einheit, artikel } : null;
}

/**
 * Befehl erkennen. Rückgabe { art, … } mit art:
 *  start (projektId|null, taetigkeit), stopp (pause|null), notiz/mangel/tagebuch (text),
 *  material / rest (menge, einheit, artikel), foto, termin, unbekannt.
 * Freie Texte tragen `sprache`, wenn die App nicht auf Deutsch läuft (das Büro übersetzt).
 */
export function befehlAus(roh, { baustellen = [], sprache = 'de' } = {}) {
  const text = String(roh || '').replace(/[„“"«»]/g, '').replace(/\s+/g, ' ').trim();
  const t = norm(text);
  if (!t) return { art: 'unbekannt' };
  const w = worte(sprache);
  const mitSprache = (b) => (sprache && sprache !== 'de' && WORTE[sprache] ? { ...b, sprache } : b);

  // Zusatzarbeit / Notiz / Mangel / Material / Tagebuch / Foto: Schlüsselwort am Anfang
  let x = amAnfang(text, w.zusatz || []);
  if (x !== null) return x ? mitSprache({ art: 'zusatz', text: x }) : { art: 'unbekannt' };
  x = amAnfang(text, w.notiz);
  if (x !== null) return x ? mitSprache({ art: 'notiz', text: x }) : { art: 'unbekannt' };
  x = amAnfang(text, w.mangel);
  if (x !== null) return x ? mitSprache({ art: 'mangel', text: x }) : { art: 'unbekannt' };
  x = amAnfang(text, w.rest);
  if (x !== null) {
    const mat = materialAus(x);
    return mat ? mitSprache({ art: 'rest', ...mat, text: x }) : { art: 'unbekannt' };
  }
  x = amAnfang(text, w.material);
  if (x !== null) {
    const mat = materialAus(x);
    return mat ? mitSprache({ art: 'material', ...mat, text: x }) : { art: 'unbekannt' };
  }
  x = amAnfang(text, w.tagebuch);
  if (x !== null) return x ? mitSprache({ art: 'tagebuch', text: x }) : { art: 'unbekannt' };
  if (amAnfang(text, w.foto) !== null) return { art: 'foto' };
  if (enthaelt(t, w.termin)) return { art: 'termin' };

  // Zeit stoppen
  if (enthaelt(t, w.stopp) && !enthaelt(t, w.start)) {
    let pause = null;
    if (enthaelt(t, w.pause)) {
      const z = t.split(/[^\p{L}\p{N},.]+/u).map(zahl).find((n) => n !== null);
      if (Number.isFinite(z)) pause = Math.round(z);
    }
    return { art: 'stopp', pause };
  }

  // Zeit starten (optional mit Baustelle oder Tätigkeit)
  if (enthaelt(t, w.start)) {
    const rest = entferne(entferne(t, w.start), w.fuell);
    const b = findeBaustelle(rest, baustellen);
    const taetigkeit = !b && /\b(fahrt|fahre)\b/.test(rest) ? 'Fahrt' : !b && /\b(lager|material holen|großhandel|grosshandel)\b/.test(rest) ? 'Material holen' : !b && /\bwerkstatt\b/.test(rest) ? 'Werkstatt' : '';
    return { art: 'start', projektId: b?.id || null, titel: b?.titel || '', taetigkeit };
  }
  return { art: 'unbekannt' };
}

/** Nächster Termin über alle Baustellen ab jetzt: { baustelle, termin } oder null. */
export function naechsterTermin(baustellen = [], jetzt = new Date()) {
  const zwei = (n) => String(n).padStart(2, '0');
  const heute = `${jetzt.getFullYear()}-${zwei(jetzt.getMonth() + 1)}-${zwei(jetzt.getDate())}`;
  const uhr = `${zwei(jetzt.getHours())}:${zwei(jetzt.getMinutes())}`;
  const liste = baustellen.flatMap((b) => (b.termine || []).map((t) => ({ baustelle: b, termin: t })))
    .filter(({ termin: t }) => t.datum > heute || (t.datum === heute && (t.bis || t.von || '23:59') >= uhr))
    .sort((a, b) => `${a.termin.datum}${a.termin.von || ''}`.localeCompare(`${b.termin.datum}${b.termin.von || ''}`));
  return liste[0] || null;
}

/** Text für die Vorschau / Bestätigung (deutsch; die App übersetzt die festen Teile). */
export function befehlBeschreibung(b) {
  if (b.art === 'start') return b.titel ? `Zeit starten auf „${b.titel}“` : b.taetigkeit ? `Zeit starten: ${b.taetigkeit}` : 'Zeit starten (ohne Baustelle)';
  if (b.art === 'stopp') return b.pause !== null ? `Zeit beenden, ${b.pause} Minuten Pause` : 'Zeit beenden (gesetzliche Mindestpause)';
  if (b.art === 'zusatz') return `Zusatzarbeit melden: ${b.text}`;
  if (b.art === 'notiz') return `Notiz ans Büro: ${b.text}`;
  if (b.art === 'mangel') return `Mangel melden: ${b.text}`;
  if (b.art === 'tagebuch') return `Bautagebuch: ${b.text}`;
  if (b.art === 'material') return `Material anfordern: ${String(b.menge).replace('.', ',')} ${b.einheit} ${b.artikel}`;
  if (b.art === 'rest') return `Restmaterial melden: ${String(b.menge).replace('.', ',')} ${b.einheit} ${b.artikel}`;
  if (b.art === 'foto') return 'Foto aufnehmen';
  if (b.art === 'termin') return 'Nächster Termin';
  return 'Nicht verstanden';
}
