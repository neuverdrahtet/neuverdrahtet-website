// Kleiner ZIP-Schreiber ohne Kompression (Methode "stored") für
// Exportpakete, z. B. die Jahresübergabe an den Steuerberater.
// Reine Logik (tests/runde14.test.mjs).

let tabelle = null;
function crcTabelle() {
  if (tabelle) return tabelle;
  tabelle = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabelle[n] = c >>> 0;
  }
  return tabelle;
}

/** CRC-32 (wie in ZIP/PNG). */
export function crc32(bytes) {
  const t = crcTabelle();
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const utf8 = (s) => new TextEncoder().encode(s);

function dosZeit(d) {
  const zeit = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const datum = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { zeit, datum };
}

/**
 * ZIP aus Dateien [{ name, daten: Uint8Array | string }] → Uint8Array.
 * Namen dürfen Ordner enthalten ("Belege/2026-01.pdf"); doppelte Namen
 * bekommen eine Nummer.
 */
export function zipStore(dateien, { jetzt = new Date() } = {}) {
  const { zeit, datum } = dosZeit(jetzt);
  const teile = [];
  const verzeichnis = [];
  const vergeben = new Set();
  let offset = 0;
  for (const d of dateien) {
    let name = String(d.name || 'datei').replace(/\\/g, '/').replace(/^\/+/, '').replace(/\.\.\//g, '');
    if (vergeben.has(name)) {
      const m = /^(.*?)(\.[^./]*)?$/.exec(name);
      let i = 2;
      while (vergeben.has(`${m[1]}_${i}${m[2] || ''}`)) i++;
      name = `${m[1]}_${i}${m[2] || ''}`;
    }
    vergeben.add(name);
    const daten = typeof d.daten === 'string' ? utf8(d.daten) : d.daten;
    const nameB = utf8(name);
    const crc = crc32(daten);
    const kopf = new DataView(new ArrayBuffer(30));
    kopf.setUint32(0, 0x04034b50, true);
    kopf.setUint16(4, 20, true);
    kopf.setUint16(6, 0x0800, true); // UTF-8-Namen
    kopf.setUint16(8, 0, true);
    kopf.setUint16(10, zeit, true);
    kopf.setUint16(12, datum, true);
    kopf.setUint32(14, crc, true);
    kopf.setUint32(18, daten.length, true);
    kopf.setUint32(22, daten.length, true);
    kopf.setUint16(26, nameB.length, true);
    kopf.setUint16(28, 0, true);
    teile.push(new Uint8Array(kopf.buffer), nameB, daten);
    const z = new DataView(new ArrayBuffer(46));
    z.setUint32(0, 0x02014b50, true);
    z.setUint16(4, 20, true);
    z.setUint16(6, 20, true);
    z.setUint16(8, 0x0800, true);
    z.setUint16(10, 0, true);
    z.setUint16(12, zeit, true);
    z.setUint16(14, datum, true);
    z.setUint32(16, crc, true);
    z.setUint32(20, daten.length, true);
    z.setUint32(24, daten.length, true);
    z.setUint16(28, nameB.length, true);
    z.setUint32(42, offset, true);
    verzeichnis.push(new Uint8Array(z.buffer), nameB);
    offset += 30 + nameB.length + daten.length;
  }
  const vzLaenge = verzeichnis.reduce((n, b) => n + b.length, 0);
  const ende = new DataView(new ArrayBuffer(22));
  ende.setUint32(0, 0x06054b50, true);
  ende.setUint16(8, dateien.length, true);
  ende.setUint16(10, dateien.length, true);
  ende.setUint32(12, vzLaenge, true);
  ende.setUint32(16, offset, true);
  const alle = [...teile, ...verzeichnis, new Uint8Array(ende.buffer)];
  const out = new Uint8Array(alle.reduce((n, b) => n + b.length, 0));
  let pos = 0;
  for (const b of alle) { out.set(b, pos); pos += b.length; }
  return out;
}
