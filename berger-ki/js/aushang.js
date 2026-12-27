// Aushang „Strom wird abgeschaltet“ für Treppenhaus und Hausverwaltung: Datum,
// Uhrzeit, betroffene Bereiche, Hinweise und Ansprechpartner – auf Wunsch in
// mehreren Sprachen. Als druckbare HTML-Seite (alle Schriften, auch Kyrillisch
// und Arabisch) plus Mailtext an die Hausverwaltung. Gespeichert am Projekt
// (p.aushang). Reine Logik (tests/runde20.test.mjs).

export const AUSHANG_SPRACHEN = { de: 'Deutsch', en: 'English', tr: 'Türkçe', ar: 'العربية', pl: 'Polski', ru: 'Русский', uk: 'Українська', ro: 'Română' };
export const AUSHANG_HINWEISE = ['kuehl', 'aufzug', 'pc', 'medizin', 'tuer', 'heizung'];

const T = {
  de: { titel: 'Stromabschaltung', satz: 'Am {datum} von {von} bis {bis} Uhr wird der Strom abgeschaltet.', grund: 'Grund', betroffen: 'Betroffen', bitte: 'Bitte beachten', fragen: 'Fragen', danke: 'Vielen Dank für Ihr Verständnis.',
    kuehl: 'Kühl- und Gefrierschrank geschlossen halten.', aufzug: 'Den Aufzug in dieser Zeit nicht benutzen.', pc: 'Computer und Fernseher vorher ausschalten.', medizin: 'Wer auf strombetriebene medizinische Geräte angewiesen ist, meldet sich bitte vorher bei uns.', tuer: 'Klingel und Türöffner funktionieren nicht.', heizung: 'Heizung und Warmwasser können ausfallen.' },
  en: { titel: 'Power outage', satz: 'On {datum} from {von} to {bis} the electricity will be switched off.', grund: 'Reason', betroffen: 'Affected', bitte: 'Please note', fragen: 'Questions', danke: 'Thank you for your understanding.',
    kuehl: 'Keep fridge and freezer closed.', aufzug: 'Do not use the lift during this time.', pc: 'Switch off computers and TVs beforehand.', medizin: 'If you depend on electrical medical equipment, please contact us in advance.', tuer: 'Doorbell and door opener will not work.', heizung: 'Heating and hot water may not work.' },
  tr: { titel: 'Elektrik kesintisi', satz: '{datum} tarihinde saat {von} ile {bis} arasında elektrik kesilecektir.', grund: 'Neden', betroffen: 'Etkilenen', bitte: 'Lütfen dikkat', fragen: 'Sorular', danke: 'Anlayışınız için teşekkür ederiz.',
    kuehl: 'Buzdolabı ve dondurucuyu kapalı tutun.', aufzug: 'Bu süre içinde asansörü kullanmayın.', pc: 'Bilgisayar ve televizyonu önceden kapatın.', medizin: 'Elektrikli tıbbi cihaza bağımlıysanız lütfen önceden bize haber verin.', tuer: 'Zil ve kapı otomatiği çalışmaz.', heizung: 'Isıtma ve sıcak su çalışmayabilir.' },
  ar: { titel: 'انقطاع الكهرباء', satz: 'سيتم قطع الكهرباء يوم {datum} من الساعة {von} حتى {bis}.', grund: 'السبب', betroffen: 'المتأثر', bitte: 'يرجى الانتباه', fragen: 'للاستفسار', danke: 'شكراً لتفهمكم.',
    kuehl: 'أبقوا الثلاجة والمجمد مغلقين.', aufzug: 'لا تستخدموا المصعد خلال هذا الوقت.', pc: 'أطفئوا الحاسوب والتلفاز مسبقاً.', medizin: 'إذا كنتم تعتمدون على أجهزة طبية كهربائية، يرجى التواصل معنا مسبقاً.', tuer: 'الجرس وفاتح الباب لن يعملا.', heizung: 'قد لا تعمل التدفئة والماء الساخن.' },
  pl: { titel: 'Wyłączenie prądu', satz: 'Dnia {datum} w godzinach {von}–{bis} prąd zostanie wyłączony.', grund: 'Powód', betroffen: 'Dotyczy', bitte: 'Prosimy pamiętać', fragen: 'Pytania', danke: 'Dziękujemy za zrozumienie.',
    kuehl: 'Nie otwierać lodówki i zamrażarki.', aufzug: 'W tym czasie nie korzystać z windy.', pc: 'Wcześniej wyłączyć komputer i telewizor.', medizin: 'Osoby korzystające z elektrycznych urządzeń medycznych prosimy o wcześniejszy kontakt.', tuer: 'Dzwonek i domofon nie będą działać.', heizung: 'Ogrzewanie i ciepła woda mogą nie działać.' },
  ru: { titel: 'Отключение электричества', satz: '{datum} с {von} до {bis} будет отключено электричество.', grund: 'Причина', betroffen: 'Затронуто', bitte: 'Пожалуйста, учтите', fragen: 'Вопросы', danke: 'Спасибо за понимание.',
    kuehl: 'Не открывайте холодильник и морозильник.', aufzug: 'Не пользуйтесь лифтом в это время.', pc: 'Заранее выключите компьютер и телевизор.', medizin: 'Если вы зависите от электрических медицинских приборов, сообщите нам заранее.', tuer: 'Звонок и домофон не работают.', heizung: 'Отопление и горячая вода могут не работать.' },
  uk: { titel: 'Відключення електроенергії', satz: '{datum} з {von} до {bis} буде відключено електроенергію.', grund: 'Причина', betroffen: 'Стосується', bitte: 'Будь ласка, зверніть увагу', fragen: 'Питання', danke: 'Дякуємо за розуміння.',
    kuehl: 'Не відкривайте холодильник і морозильник.', aufzug: 'Не користуйтеся ліфтом у цей час.', pc: 'Заздалегідь вимкніть комп’ютер і телевізор.', medizin: 'Якщо ви залежите від електричних медичних приладів, повідомте нас заздалегідь.', tuer: 'Дзвінок і домофон не працюють.', heizung: 'Опалення та гаряча вода можуть не працювати.' },
  ro: { titel: 'Întrerupere de curent', satz: 'Pe {datum}, între orele {von} și {bis}, curentul va fi oprit.', grund: 'Motiv', betroffen: 'Afectat', bitte: 'Vă rugăm', fragen: 'Întrebări', danke: 'Vă mulțumim pentru înțelegere.',
    kuehl: 'Țineți frigiderul și congelatorul închise.', aufzug: 'Nu folosiți liftul în acest timp.', pc: 'Opriți calculatorul și televizorul înainte.', medizin: 'Dacă depindeți de aparate medicale electrice, vă rugăm să ne anunțați din timp.', tuer: 'Soneria și interfonul nu funcționează.', heizung: 'Încălzirea și apa caldă pot să nu funcționeze.' },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const txt = (s, n = 200) => String(s ?? '').trim().slice(0, n);
const uhr = (s) => (/^\d{1,2}:\d{2}$/.test(String(s || '').trim()) ? String(s).trim().padStart(5, '0') : '');
const datumDe = (iso) => iso.split('-').reverse().join('.');

/** Formular → Aushang. */
export function aushangAusEingabe(d = {}) {
  const datum = /^\d{4}-\d{2}-\d{2}$/.test(d.datum || '') ? d.datum : '';
  if (!datum) throw new Error('Bitte das Datum der Abschaltung angeben.');
  const von = uhr(d.von);
  const bis = uhr(d.bis);
  if (!von || !bis) throw new Error('Bitte Beginn und Ende als Uhrzeit angeben (z. B. 08:00).');
  if (bis <= von) throw new Error('Das Ende muss nach dem Beginn liegen.');
  const sprachen = ['de', ...Object.keys(AUSHANG_SPRACHEN).filter((k) => k !== 'de' && (d[`sp_${k}`] || (Array.isArray(d.sprachen) && d.sprachen.includes(k))))];
  const hinweise = AUSHANG_HINWEISE.filter((k) => d[`h_${k}`] || (Array.isArray(d.hinweise) && d.hinweise.includes(k)));
  return { datum, von, bis, bereiche: txt(d.bereiche, 300), grund: txt(d.grund, 200), hinweise, zusatz: txt(d.zusatz, 400), kontakt: txt(d.kontakt, 120), telefon: txt(d.telefon, 40), sprachen };
}

/** Texte einer Sprache mit eingesetzten Werten. */
export function aushangTexte(a, sprache = 'de') {
  const t = T[sprache] || T.de;
  return { titel: t.titel, satz: t.satz.replace('{datum}', datumDe(a.datum)).replace('{von}', a.von).replace('{bis}', a.bis), grund: t.grund, betroffen: t.betroffen, bitte: t.bitte, fragen: t.fragen, danke: t.danke, hinweise: a.hinweise.map((h) => t[h]) };
}

/** Druckbare HTML-Seite (A4). Deutsch groß oben, weitere Sprachen darunter. */
export function aushangHtml(a, { betrieb = {}, adresse = '' } = {}) {
  const block = (sp, gross) => {
    const x = aushangTexte(a, sp);
    return `<section class="${gross ? 'gross' : 'klein'}" lang="${sp}" dir="${sp === 'ar' ? 'rtl' : 'ltr'}">
      <h${gross ? 1 : 2}>⚡ ${esc(x.titel)}</h${gross ? 1 : 2}>
      <p class="satz">${esc(x.satz)}</p>
      ${gross && a.bereiche ? `<p><b>${esc(x.betroffen)}:</b> ${esc(a.bereiche)}</p>` : ''}
      ${gross && a.grund ? `<p><b>${esc(x.grund)}:</b> ${esc(a.grund)}</p>` : ''}
      ${x.hinweise.length ? `<p><b>${esc(x.bitte)}:</b></p><ul>${x.hinweise.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
      ${gross && a.zusatz ? `<p>${esc(a.zusatz)}</p>` : ''}
      <p>${esc(x.danke)}</p>
    </section>`;
  };
  const kontakt = [a.kontakt, a.telefon, betrieb.firmenname, betrieb.telefon && betrieb.telefon !== a.telefon ? betrieb.telefon : ''].filter(Boolean).join(' · ');
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Aushang Stromabschaltung ${esc(datumDe(a.datum))}</title>
<style>@page{size:A4;margin:14mm}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","Noto Sans Arabic",Arial,sans-serif;color:#111;margin:0}
.gross h1{font-size:40px;margin:0 0 8px}.gross .satz{font-size:24px;font-weight:700;border:4px solid #e0a800;padding:12px;border-radius:8px}
.gross{font-size:17px}.klein{font-size:13px;border-top:1px solid #bbb;margin-top:10px;padding-top:6px;break-inside:avoid}.klein h2{font-size:17px;margin:0 0 4px}.klein .satz{font-weight:700}
ul{margin:4px 0 8px 20px}footer{margin-top:16px;font-size:14px;border-top:2px solid #111;padding-top:8px}.druck{position:fixed;top:8px;right:8px}@media print{.druck{display:none}}</style></head><body>
<button class="druck" onclick="print()">Drucken / als PDF speichern</button>
${adresse ? `<p style="margin:0 0 6px;color:#555">${esc(adresse)}</p>` : ''}
${a.sprachen.map((sp, i) => block(sp, i === 0)).join('')}
<footer><b>${esc(aushangTexte(a, 'de').fragen)}:</b> ${esc(kontakt)}</footer>
</body></html>`;
}

/** Mail an die Hausverwaltung. */
export function aushangMail(a, { betrieb = {}, adresse = '', anrede = 'Sehr geehrte Damen und Herren' } = {}) {
  const x = aushangTexte(a, 'de');
  return {
    betreff: `Stromabschaltung am ${datumDe(a.datum)}, ${a.von}–${a.bis} Uhr${adresse ? ` – ${adresse}` : ''}`,
    text: `${anrede},\n\n${x.satz.replace('wird der Strom abgeschaltet', `müssen wir${adresse ? ` im Objekt ${adresse}` : ''} den Strom abschalten`)}${a.bereiche ? `\nBetroffen: ${a.bereiche}` : ''}${a.grund ? `\nGrund: ${a.grund}` : ''}\n\nIm Anhang finden Sie einen Aushang für das Treppenhaus. Bitte informieren Sie die Bewohner und geben Sie uns Bescheid, falls jemand auf strombetriebene medizinische Geräte angewiesen ist oder der Aufzug besonders berücksichtigt werden muss.\n\nMit freundlichen Grüßen\n${betrieb.inhaber || betrieb.firmenname || ''}${a.telefon || betrieb.telefon ? `\nTel. ${a.telefon || betrieb.telefon}` : ''}`,
  };
}
