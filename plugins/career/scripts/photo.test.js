// Run: node --test plugins/career/scripts/photo.test.js
const test = require('node:test');
const assert = require('node:assert');
const { cleanJpeg, MAX_BYTES } = require('./photo.js');
const { UP, seg, exif, withSegments } = require('./photo-fixture.js');

const SECRET = Buffer.from('GPS 39.9334N 32.8597E');
const has = (buf, text) => buf.includes(Buffer.from(text));

test('a clean photo comes back byte for byte, with its size', () => {
  assert.deepStrictEqual(cleanJpeg(UP), { data: UP, width: 48, height: 64, turn: 0 });
});

test('everything that can hold a place is dropped; the picture data stays the same', () => {
  const dirty = Buffer.concat([
    withSegments(UP, exif(1, SECRET), seg(0xe1, 'http://ns.adobe.com/xap/1.0/\0', SECRET), seg(0xe2, 'MPF\0', SECRET), seg(0xed, 'Photoshop 3.0\0', SECRET), seg(0xfe, SECRET), seg(0xe5, SECRET), seg(0xe0, 'JFXX\0', SECRET)),
    withSegments(UP, exif(1, SECRET)), // the second picture of an MPF file
    SECRET,
  ]);
  assert.ok(has(dirty, 'GPS'));
  assert.ok(cleanJpeg(dirty).data.equals(UP));
});

test('a thumbnail inside JFIF is dropped, because it can show the picture before cropping', () => {
  const jfif = UP.subarray(2, 20);
  const big = Buffer.concat([Buffer.from([0xff, 0xe0, 0, 16 + 3]), jfif.subarray(4, 16), Buffer.from([1, 1]), Buffer.from('RGB')]);
  const { data } = cleanJpeg(Buffer.concat([UP.subarray(0, 2), big, UP.subarray(20)]));
  assert.ok(data.equals(UP));
});

test('colour profile and Adobe marker are kept: without them the colours change', () => {
  const icc = seg(0xe2, 'ICC_PROFILE\0', 'profile');
  const adobe = seg(0xee, 'Adobe', Buffer.alloc(7));
  const { data } = cleanJpeg(withSegments(UP, icc, adobe));
  assert.ok(data.includes(icc) && data.includes(adobe));
  assert.ok(!has(cleanJpeg(withSegments(UP, seg(0xee, 'Other'))).data, 'Other'));
});

test('an Adobe marker keeps only its 12 bytes; a longer or false one carries nothing out', () => {
  const real = seg(0xee, 'Adobe', Buffer.alloc(7));
  const { data } = cleanJpeg(withSegments(UP, seg(0xee, 'Adobe', Buffer.alloc(7), SECRET)));
  assert.ok(data.includes(real) && !has(data, 'GPS'));
  assert.ok(cleanJpeg(withSegments(UP, seg(0xee, 'Adobe_X'))).data.equals(UP));
});

test('restart marks, stuffed bytes and several scans belong to the picture', () => {
  const sos = UP.indexOf(Buffer.from([0xff, 0xda]));
  const scan = Buffer.concat([UP.subarray(sos, -2), Buffer.from([0xff, 0x00, 0xff, 0xd0, 0x12, 0xff, 0xd7, 0x34])]);
  const several = Buffer.concat([UP.subarray(0, sos), scan, seg(0xfe, SECRET), scan, Buffer.from([0xff, 0xd9])]);
  assert.ok(cleanJpeg(several).data.equals(Buffer.concat([UP.subarray(0, sos), scan, scan, Buffer.from([0xff, 0xd9])])));
});

test('fill bytes before a marker are allowed', () => {
  const filled = Buffer.concat([UP.subarray(0, 2), Buffer.from([0xff, 0xff]), UP.subarray(2)]);
  assert.ok(cleanJpeg(filled).data.equals(UP));
});

test('the orientation mark becomes a turn, in both byte orders; a mirrored photo is refused', () => {
  for (const little of [true, false]) {
    for (const [mark, turn] of [[1, 0], [3, 180], [6, 90], [8, 270]]) {
      assert.strictEqual(cleanJpeg(withSegments(UP, exif(mark, '', little))).turn, turn, `${mark}`);
    }
    for (const mark of [2, 4, 5, 7]) assert.throws(() => cleanJpeg(withSegments(UP, exif(mark, '', little))), /mirrored/);
  }
  assert.strictEqual(cleanJpeg(withSegments(UP, exif(9))).turn, 0, 'an unknown value is ignored');
});

test('a damaged EXIF block does not stop the photo', () => {
  for (const cut of [8, 12, 20]) {
    const whole = exif(6);
    const short = seg(0xe1, whole.subarray(4, 4 + cut));
    assert.strictEqual(cleanJpeg(withSegments(UP, short)).turn, 0);
  }
});

test('other formats, cut-off files and large files are refused with what to do', () => {
  assert.throws(() => cleanJpeg(Buffer.from('\x89PNG\r\n\x1a\n0000', 'latin1')), /not a JPEG.*save it as a \.jpg/i);
  assert.throws(() => cleanJpeg(Buffer.alloc(0)), /not a JPEG/);
  for (let n = 3; n < UP.length; n += 1) assert.throws(() => cleanJpeg(UP.subarray(0, n)), /cut off|damaged/, `first ${n} bytes`);
  assert.throws(() => cleanJpeg(Buffer.concat([UP, Buffer.alloc(MAX_BYTES)])), /5 MB/);
  assert.doesNotThrow(() => cleanJpeg(Buffer.concat([UP, Buffer.alloc(MAX_BYTES - UP.length)])));
});

test('a JPEG without a picture, or of a rare kind, is refused', () => {
  const marker = (m) => Buffer.from([0xff, m]);
  assert.throws(() => cleanJpeg(Buffer.concat([marker(0xd8), marker(0xd9)])), /damaged/);
  const sof = UP.indexOf(marker(0xc0));
  const sos = UP.indexOf(marker(0xda));
  assert.throws(() => cleanJpeg(Buffer.concat([UP.subarray(0, sos), marker(0xd9)])), /damaged/, 'no picture data');
  assert.ok(cleanJpeg(withSegments(UP, seg(0xe0, 'JFIF\0'))).data.equals(UP), 'a short JFIF block is dropped');
  const changed = (offset, value) => { const b = Buffer.from(UP); b[sof + offset] = value; return b; };
  assert.throws(() => cleanJpeg(changed(1, 0xc3)), /rare kind/);
  assert.throws(() => cleanJpeg(changed(4, 12)), /rare kind/);
  assert.throws(() => cleanJpeg(Buffer.concat([UP.subarray(0, sof + 5), Buffer.alloc(4), UP.subarray(sof + 9)])), /damaged/);
});
