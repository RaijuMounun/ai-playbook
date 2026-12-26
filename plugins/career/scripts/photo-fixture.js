// A made-up 48 x 64 photo for the tests: green stripe on the left, red above, blue below.
const UP = Buffer.from('/9j/4AAQSkZJRgABAgAAAQABAAD/2wBDAAgYGBwYHCEhISEhISckJygoKCcnJycoKCgrKyszMzMrKysoKCsrMDAzMzc5NzQ0MzQ5OTw8PEhIRUVUVFdnZ3z/xABPAAEBAQAAAAAAAAAAAAAAAAAABwUBAAMBAAAAAAAAAAAAAAAAAAAIBwYQAQAAAAAAAAAAAAAAAAAAAAARAQAAAAAAAAAAAAAAAAAAAAD/wAARCABAADADASIAAhEAAxEA/9oADAMBAAIRAxEAPwDVASpE02Aak9YAApIDLEUTYBqT1gACkgMsRRBwDqKuAALwAStKEHAOoq4AA//Z', 'base64');

const seg = (marker, ...parts) => {
  const body = Buffer.concat(parts.map((p) => Buffer.from(p)));
  const head = Buffer.from([0xff, marker, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([head, body]);
};

// An EXIF block with only the orientation mark, followed by `extra`.
function exif(orientation, extra = '', little = true) {
  const t = Buffer.alloc(26);
  const u16 = (v, o) => (little ? t.writeUInt16LE(v, o) : t.writeUInt16BE(v, o));
  const u32 = (v, o) => (little ? t.writeUInt32LE(v, o) : t.writeUInt32BE(v, o));
  t.write(little ? 'II' : 'MM', 0, 'latin1');
  u16(42, 2); u32(8, 4); u16(1, 8);
  u16(0x112, 10); u16(3, 12); u32(1, 14); u16(orientation, 18);
  return seg(0xe1, 'Exif\0\0', t, extra);
}

// Puts segments right after the JFIF block, which ends at byte 20 here.
const withSegments = (jpeg, ...segments) => Buffer.concat([jpeg.subarray(0, 20), ...segments, jpeg.subarray(20)]);

module.exports = { UP, seg, exif, withSegments };
