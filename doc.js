// Text-only reader for legacy Word 97–2003 (.doc) files (open source, MIT).
// A .doc is an OLE compound file ([MS-CFB]); its text is located through the piece table ([MS-DOC]).

const END_OF_CHAIN = 0xFFFFFFFA; // this value and anything above it is not a real sector

function openCompoundFile(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (o) => view.getUint16(o, true);
  const u32 = (o) => view.getUint32(o, true);
  if (bytes.length < 512 || u32(0) !== 0xE011CFD0 || u32(4) !== 0xE11AB1A1) throw new Error('This is not a Word 97–2003 document.');

  const sectorSize = 1 << u16(30);
  const miniSize = 1 << u16(32);
  const miniCutoff = u32(56);
  if (sectorSize !== 512 && sectorSize !== 4096) throw new Error('The document is damaged.');
  const maxSectors = Math.ceil(bytes.length / sectorSize);
  const sector = (n) => {
    const start = (n + 1) * sectorSize;
    if (start >= bytes.length) throw new Error('The document is damaged.');
    return bytes.subarray(start, start + sectorSize);
  };
  const toU32List = (data) => {
    const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const out = [];
    for (let i = 0; i + 4 <= data.length; i += 4) out.push(dv.getUint32(i, true));
    return out;
  };

  // Which sectors hold the FAT: 109 entries in the header, the rest in the DIFAT chain
  const fatSectors = [];
  for (let i = 0; i < 109; i++) fatSectors.push(u32(76 + i * 4));
  for (let next = u32(68), seen = 0; next < END_OF_CHAIN && seen < maxSectors; seen++) {
    const list = toU32List(sector(next));
    next = list.pop();
    fatSectors.push(...list);
  }
  const fat = [];
  for (const s of fatSectors.filter((n) => n < END_OF_CHAIN).slice(0, maxSectors)) fat.push(...toU32List(sector(s)));

  const readChain = (start, table, getSector, limit) => {
    const parts = [];
    for (let n = start, count = 0; n < END_OF_CHAIN; n = table[n], count++) {
      if (count > limit || n === undefined) throw new Error('The document is damaged.');
      parts.push(getSector(n));
    }
    const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  };

  const directory = readChain(u32(48), fat, sector, maxSectors);
  const dv = new DataView(directory.buffer);
  const entries = new Map();
  let root = null;
  for (let o = 0; o + 128 <= directory.length; o += 128) {
    const nameBytes = dv.getUint16(o + 64, true);
    const type = directory[o + 66];
    if (!type || nameBytes < 2 || nameBytes > 64) continue;
    const name = new TextDecoder('utf-16le').decode(directory.subarray(o, o + nameBytes - 2));
    const entry = { start: dv.getUint32(o + 116, true), size: dv.getUint32(o + 120, true) };
    if (type === 5) root = entry;
    else if (type === 2 && !entries.has(name)) entries.set(name, entry);
  }

  // Streams smaller than the cutoff live in 64-byte "mini sectors" inside the root entry
  let miniStream = null;
  let miniFat = null;
  const miniSector = (n) => miniStream.subarray(n * miniSize, (n + 1) * miniSize);

  return (name) => {
    const entry = entries.get(name);
    if (!entry) return null;
    if (entry.size >= miniCutoff) return readChain(entry.start, fat, sector, maxSectors).subarray(0, entry.size);
    if (!miniStream) {
      miniStream = readChain(root.start, fat, sector, maxSectors);
      miniFat = toU32List(readChain(u32(60), fat, sector, maxSectors));
    }
    return readChain(entry.start, miniFat, miniSector, miniFat.length).subarray(0, entry.size);
  };
}

// Word's control characters → plain text
function cleanText(raw) {
  let out = '';
  const fields = []; // one flag per open field: true while inside its instruction part
  for (const ch of raw) {
    const c = ch.charCodeAt(0);
    if (c === 0x13) { fields.push(true); continue; }
    if (c === 0x14) { if (fields.length) fields[fields.length - 1] = false; continue; }
    if (c === 0x15) { fields.pop(); continue; }
    if (fields.includes(true)) continue; // e.g. HYPERLINK "…": only the visible result is shown
    if (c === 0x0D || c === 0x0B || c === 0x0C) out += '\n';
    else if (c === 0x07) out += '\x07';
    else if (c === 0x1E) out += '-';
    else if (c === 0x09 || c === 0x0A || c >= 0x20) out += ch;
  }
  // A table cell ends with \x07; a row ends with one more
  return out.replace(/\x07\x07/g, '\n').replace(/\x07/g, '\t');
}

export function extractDocText(buffer) {
  const stream = openCompoundFile(new Uint8Array(buffer));
  const word = stream('WordDocument');
  if (!word || word.length < 0x1AA) throw new Error('This is not a Word 97–2003 document.');
  const fib = new DataView(word.buffer, word.byteOffset, word.byteLength);
  if (fib.getUint16(0, true) !== 0xA5EC) throw new Error('This Word format is too old to preview.');
  const flags = fib.getUint16(0x0A, true);
  if (flags & 0x0100) throw new Error('The document is password protected.');

  const table = stream(flags & 0x0200 ? '1Table' : '0Table');
  const mainLength = fib.getUint32(0x4C, true); // body text only: no footnotes, headers or comments
  const fcClx = fib.getUint32(0x1A2, true);
  const lcbClx = fib.getUint32(0x1A6, true);
  if (!table || !lcbClx || fcClx + lcbClx > table.length) throw new Error('The document is damaged.');

  const clx = new DataView(table.buffer, table.byteOffset + fcClx, lcbClx);
  let o = 0;
  while (o + 3 <= lcbClx && clx.getUint8(o) === 1) o += 3 + clx.getUint16(o + 1, true); // skip formatting blocks
  if (o + 5 > lcbClx || clx.getUint8(o) !== 2) throw new Error('The document is damaged.');
  const pieces = Math.floor((clx.getUint32(o + 1, true) - 4) / 12);
  const cps = o + 5;
  const pcds = cps + (pieces + 1) * 4;

  const latin = new TextDecoder('windows-1252');
  const utf16 = new TextDecoder('utf-16le');
  let text = '';
  for (let i = 0; i < pieces; i++) {
    const from = clx.getUint32(cps + i * 4, true);
    const to = Math.min(clx.getUint32(cps + (i + 1) * 4, true), mainLength);
    if (to <= from) continue;
    const fc = clx.getUint32(pcds + i * 8 + 2, true);
    const compressed = (fc & 0x40000000) !== 0;
    const start = compressed ? (fc & 0x3FFFFFFF) / 2 : fc & 0x3FFFFFFF;
    const bytes = word.subarray(start, start + (to - from) * (compressed ? 1 : 2));
    text += (compressed ? latin : utf16).decode(bytes);
  }
  return cleanText(text);
}
