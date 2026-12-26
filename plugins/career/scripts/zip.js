// The small part of the ZIP format a .docx needs, on Node's zlib only.
const zlib = require('node:zlib');

const MAX_ENTRY = 50 * 1024 * 1024; // a CV is far smaller; stops a zip bomb
const DOS_DATE = 0x21; // 1980-01-01, so the same input gives the same bytes

// files: [[name, string | Buffer], ...] → Buffer
function zip(files) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const [name, content] of files) {
    const data = Buffer.from(content);
    const packed = zlib.deflateRawSync(data);
    const n = Buffer.from(name, 'utf8');
    const head = Buffer.alloc(26);
    head.writeUInt16LE(20, 0); // version needed
    head.writeUInt16LE(0x0800, 2); // names are UTF-8
    head.writeUInt16LE(8, 4); // deflate
    head.writeUInt16LE(DOS_DATE, 8);
    head.writeUInt32LE(zlib.crc32(data), 10);
    head.writeUInt32LE(packed.length, 14);
    head.writeUInt32LE(data.length, 18);
    head.writeUInt16LE(n.length, 22);
    locals.push(Buffer.from('PK\x03\x04', 'latin1'), head, n, packed);
    const tail = Buffer.alloc(14); // comment, disk, attributes, then the offset
    tail.writeUInt32LE(offset, 10);
    central.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), head, tail, n);
    offset += 30 + n.length + packed.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(18);
  end.writeUInt16LE(files.length, 4);
  end.writeUInt16LE(files.length, 6);
  end.writeUInt32LE(dir.length, 8);
  end.writeUInt32LE(offset, 12);
  return Buffer.concat([...locals, dir, Buffer.from('PK\x05\x06', 'latin1'), end]);
}

// Buffer → Map of name → Buffer
function unzip(buf) {
  const end = buf.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  if (end < 0) throw new Error('not a .docx file (no ZIP directory found)');
  const out = new Map();
  let p = buf.readUInt32LE(end + 16);
  for (let i = buf.readUInt16LE(end + 10); i > 0; i -= 1) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('damaged ZIP directory');
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const packed = buf.subarray(start, start + size);
    if (method === 8) out.set(name, zlib.inflateRawSync(packed, { maxOutputLength: MAX_ENTRY }));
    else if (method === 0) out.set(name, packed);
    else throw new Error(`unsupported ZIP compression in ${name}`);
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out;
}

module.exports = { zip, unzip };
