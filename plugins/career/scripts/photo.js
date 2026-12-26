// Prepares a photo for a CV without re-encoding it: keeps only the parts of the JPEG that are
// needed to show it, so the place and device details that phones store are gone.
const MAX_BYTES = 5 * 1024 * 1024;

const TURN = { 1: 0, 3: 180, 6: 90, 8: 270 }; // EXIF orientation → degrees clockwise
const MIRRORED = [2, 4, 5, 7];

// Reads the orientation from the content of an EXIF segment; 1 (upright) when it is damaged.
function orientation(exif) {
  const t = exif.subarray(6);
  const little = t.toString('latin1', 0, 2) === 'II';
  const u16 = (o) => (little ? t.readUInt16LE(o) : t.readUInt16BE(o));
  const u32 = (o) => (little ? t.readUInt32LE(o) : t.readUInt32BE(o));
  try {
    const dir = u32(4);
    for (let i = 0; i < u16(dir); i += 1) {
      const entry = dir + 2 + i * 12;
      if (u16(entry) === 0x112) return u16(entry + 8);
    }
  } catch (e) {
    if (!(e instanceof RangeError)) throw e;
  }
  return 1;
}

// Buffer → { data, width, height, turn }. `turn` is how far to turn the picture when showing
// it, because the mark that says so is dropped with the rest of the EXIF block.
function cleanJpeg(buf) {
  if (buf.length < 3 || buf.readUIntBE(0, 3) !== 0xffd8ff) throw new Error('the photo is not a JPEG; open it in a photo app and save it as a .jpg');
  if (buf.length > MAX_BYTES) throw new Error('the photo is larger than 5 MB; save a smaller copy');
  const cutOff = () => new Error('the photo file is cut off or damaged; export it again');

  const kept = [buf.subarray(0, 2)];
  let size = null;
  let scans = 0;
  let turn = 0;
  let exifSeen = false;
  let p = 2;
  for (;;) {
    while (buf[p] === 0xff && buf[p + 1] === 0xff) p += 1; // fill bytes
    if (p + 2 > buf.length || buf[p] !== 0xff) throw cutOff();
    const marker = buf[p + 1];
    if (marker === 0xd9) break; // end of the image: whatever follows is not part of it
    if (p + 4 > buf.length) throw cutOff();
    let end = p + 2 + buf.readUInt16BE(p + 2);
    if (end < p + 4 || end > buf.length) throw cutOff();
    const body = buf.subarray(p + 4, end);
    const starts = (text) => body.toString('latin1', 0, text.length) === text;

    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (body.length < 6) throw cutOff();
      if (body[0] !== 8) throw new Error('the photo is a rare kind of JPEG; save it again as a normal .jpg');
      size = { height: body.readUInt16BE(1), width: body.readUInt16BE(3) };
      if (!size.height || !size.width) throw cutOff();
      kept.push(buf.subarray(p, end));
    } else if (marker === 0xda) {
      // The picture data runs to the next marker; FF 00 and the restart marks belong to it.
      while (end < buf.length && !(buf[end] === 0xff && buf[end + 1] !== 0 && !(buf[end + 1] >= 0xd0 && buf[end + 1] <= 0xd7))) end += 1;
      kept.push(buf.subarray(p, end));
      scans += 1;
    } else if ([0xc4, 0xcc, 0xdb, 0xdd].includes(marker)) { // tables and restart interval
      kept.push(buf.subarray(p, end));
    } else if (marker === 0xe0 && starts('JFIF\0') && body.length >= 14) {
      const jfif = Buffer.from(buf.subarray(p, p + 18));
      jfif.writeUInt16BE(16, 2);
      jfif.fill(0, 16); // no thumbnail
      kept.push(jfif);
    } else if (marker === 0xe2 && starts('ICC_PROFILE\0')) {
      kept.push(buf.subarray(p, end));
    } else if (marker === 0xee && starts('Adobe') && body.length >= 12) {
      const adobe = Buffer.from(buf.subarray(p, p + 16)); // the marker has 12 bytes; more is not part of it
      adobe.writeUInt16BE(14, 2);
      kept.push(adobe);
    } else if (marker === 0xe1 && starts('Exif\0') && !exifSeen) {
      exifSeen = true;
      const mark = orientation(body);
      if (MIRRORED.includes(mark)) throw new Error('the photo is stored mirrored; open it in a photo app and save it again');
      turn = TURN[mark] ?? 0;
    } else if (marker >= 0xc3 && marker <= 0xdf) {
      throw new Error('the photo is a rare kind of JPEG; save it again as a normal .jpg');
    } // anything else is metadata and is left out
    p = end;
  }
  if (!size || !scans) throw cutOff();
  kept.push(Buffer.from([0xff, 0xd9]));
  return { data: Buffer.concat(kept), ...size, turn };
}

module.exports = { cleanJpeg, MAX_BYTES };
