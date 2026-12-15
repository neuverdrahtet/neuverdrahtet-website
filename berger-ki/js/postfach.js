/**
 * Postfach (Gmail): Nachrichten aus der Gmail-API lesbar machen – Kopf,
 * Text, Anhänge – und Absender den Kunden zuordnen. Reine Funktionen,
 * die Abrufe stehen in mail.js.
 */

/** Kopfzeile einer Gmail-Nachricht (payload.headers), Groß/Klein egal. */
export function kopfWert(nachricht, name) {
  const h = (nachricht?.payload?.headers || []).find((x) => String(x.name).toLowerCase() === name.toLowerCase());
  return h ? String(h.value) : '';
}

/** "Erika Muster" <erika@x.de> → { name, email }. */
export function adresse(roh = '') {
  const s = String(roh).trim();
  const m = s.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1].trim(), email: m[2].trim().toLowerCase() };
  const e = s.match(/[^\s<>,;"]+@[^\s<>,;"]+/);
  return { name: '', email: e ? e[0].toLowerCase() : '' };
}

/** base64url → UTF-8-Text. */
export function base64urlText(daten = '') {
  const b64 = String(daten).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}

/** base64url → Bytes (Anhänge). */
export function base64urlBytes(daten = '') {
  const b64 = String(daten).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

const ENTITAETEN = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', euro: '€' };
/** Einfaches HTML → Text (für E-Mails ohne Text-Teil). */
export function htmlZuText(html = '') {
  return String(html)
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6]|table)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e) => {
      if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
      return ENTITAETEN[e] ?? m;
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function teileVon(payload) {
  const alle = [];
  const geh = (p) => { if (!p) return; alle.push(p); (p.parts || []).forEach(geh); };
  geh(payload);
  return alle;
}

/** Lesbarer Text: text/plain bevorzugt, sonst HTML umgewandelt. */
export function nachrichtText(nachricht) {
  const teile = teileVon(nachricht?.payload).filter((p) => !p.filename && p.body?.data);
  const plain = teile.find((p) => p.mimeType === 'text/plain');
  if (plain) return base64urlText(plain.body.data).replace(/\r\n/g, '\n').trim();
  const html = teile.find((p) => p.mimeType === 'text/html');
  if (html) return htmlZuText(base64urlText(html.body.data));
  return String(nachricht?.snippet || '');
}

/** Anhänge: [{ name, mime, groesse, anhangId, daten? }]. */
export function nachrichtAnhaenge(nachricht) {
  return teileVon(nachricht?.payload)
    .filter((p) => p.filename && (p.body?.attachmentId || p.body?.data))
    .map((p) => ({ name: p.filename, mime: p.mimeType || 'application/octet-stream', groesse: Number(p.body.size) || 0, anhangId: p.body.attachmentId || '', daten: p.body.data || '' }));
}

/** Kunde zu einer E-Mail-Adresse (E-Mail oder Rechnungs-E-Mail). */
export function kundeZuEmail(kunden = [], email = '') {
  const e = String(email).trim().toLowerCase();
  if (!e) return null;
  return kunden.find((k) => !k._geloescht && [k.email, k.rechnungEmail].some((x) => String(x || '').trim().toLowerCase() === e)) || null;
}

/** Eintrag für die Liste aus einer Nachricht (format=metadata oder full). */
export function listenEintrag(n, kunden = []) {
  const von = adresse(kopfWert(n, 'From'));
  const labels = n.labelIds || [];
  const datum = Number(n.internalDate) ? new Date(Number(n.internalDate)).toISOString() : '';
  return {
    id: n.id,
    threadId: n.threadId || n.id,
    vonName: von.name || von.email,
    von: von.email,
    an: adresse(kopfWert(n, 'To')).email,
    betreff: kopfWert(n, 'Subject') || '(kein Betreff)',
    datum,
    ungelesen: labels.includes('UNREAD'),
    gesendet: labels.includes('SENT'),
    snippet: htmlZuText(n.snippet || ''),
    kunde: kundeZuEmail(kunden, labels.includes('SENT') ? adresse(kopfWert(n, 'To')).email : von.email),
  };
}

/** Betreff für die Antwort. */
export function antwortBetreff(betreff = '') {
  return /^\s*(re|aw|antw)\s*:/i.test(betreff) ? betreff : `Re: ${betreff}`;
}

/** Zitat der Originalnachricht unter der Antwort. */
export function zitat(text = '', vonName = '', datumIso = '') {
  const wann = datumIso ? new Date(datumIso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  return `\n\nAm ${wann} schrieb ${vonName}:\n${String(text).split('\n').map((z) => `> ${z}`).join('\n')}`;
}

/** Gmail-Suche für die Filter im Postfach. */
export function postfachSuche(filter = 'eingang', suche = '') {
  const basis = { eingang: 'in:inbox', ungelesen: 'in:inbox is:unread', gesendet: 'in:sent', anhang: 'in:inbox has:attachment', alle: '' }[filter] ?? 'in:inbox';
  const s = String(suche).trim().replace(/[\r\n]/g, ' ').slice(0, 200);
  return [basis, s].filter(Boolean).join(' ');
}
