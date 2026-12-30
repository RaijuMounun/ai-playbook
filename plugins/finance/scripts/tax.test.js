// Run: node --test plugins/finance/scripts/
const test = require('node:test');
const assert = require('node:assert');
const { compute, indexation, prevMonth } = require('./tax.js');

test('prevMonth: January wraps to December', () => {
  assert.strictEqual(prevMonth('2026-01-15'), '2025-12');
  assert.strictEqual(prevMonth('2026-11-20'), '2026-10');
});

test('USD loss can be a TL gain', () => {
  const out = compute({
    trades: [
      { type: 'buy', symbol: 'X', date: '2025-01-10', qty: 1, price_usd: 100 },
      { type: 'sell', symbol: 'X', date: '2025-12-10', qty: 1, price_usd: 95 },
    ],
    fx: { '2025-01-10': 40, '2025-12-10': 50 },
  });
  const s = out.sales[0];
  assert.strictEqual(s.gain_usd, -5);
  assert.strictEqual(s.gain_tl, 750); // 95*50 - 100*40
  assert.strictEqual(s.lots[0].indexation.applied, false); // no ÜFE given
});

test('ÜFE indexation applies at a 10% rise and lowers the gain', () => {
  const out = compute({
    trades: [
      { type: 'buy', symbol: 'X', date: '2025-01-10', qty: 1, price_usd: 100 },
      { type: 'sell', symbol: 'X', date: '2025-12-10', qty: 1, price_usd: 100 },
    ],
    fx: { '2025-01-10': 40, '2025-12-10': 50 },
    ufe: { '2024-12': 100, '2025-11': 120 },
  });
  const lot = out.sales[0].lots[0];
  assert.strictEqual(lot.indexation.applied, true);
  assert.strictEqual(lot.cost_used_tl, 4800);
  assert.strictEqual(out.sales[0].gain_tl, 200);
});

test('ÜFE rise under 10% is not applied', () => {
  const idx = indexation('2025-01-10', '2025-12-10', { '2024-12': 100, '2025-11': 109.9 });
  assert.strictEqual(idx.applied, false);
});

test('FIFO across lots, commissions included', () => {
  const out = compute({
    trades: [
      { type: 'buy', symbol: 'Q', date: '2025-01-02', qty: 1, price_usd: 100, fee_usd: 1 },
      { type: 'buy', symbol: 'Q', date: '2025-02-03', qty: 1, price_usd: 200, fee_usd: 1 },
      { type: 'sell', symbol: 'Q', date: '2025-03-03', qty: 1.5, price_usd: 300, fee_usd: 1.5 },
    ],
    fx: { '2025-01-02': 10, '2025-02-03': 10, '2025-03-03': 10 },
  });
  const [first, second] = out.sales[0].lots;
  assert.strictEqual(first.qty, 1);
  assert.strictEqual(first.cost_tl, 1010);
  assert.strictEqual(second.qty, 0.5);
  assert.strictEqual(second.cost_tl, 1005);
  // proceeds per unit 300 - 1 fee = 299
  assert.strictEqual(out.sales[0].gain_tl, 2990 + 1495 - 1010 - 1005);
  assert.deepStrictEqual(out.net_gain_tl_by_year, { 2025: 2470 });
});

test('selling more than bought is an error', () => {
  assert.throws(() => compute({
    trades: [{ type: 'sell', symbol: 'Q', date: '2025-01-02', qty: 1, price_usd: 1 }],
    fx: { '2025-01-02': 10 },
  }), /not enough bought/);
});

test('a missing rate is an error', () => {
  assert.throws(() => compute({ trades: [{ type: 'buy', symbol: 'Q', date: '2025-01-02', qty: 1, price_usd: 1 }], fx: {} }), /no rate/);
});

const buySell = (over = {}, sell = {}) => ({
  trades: [
    { type: 'buy', symbol: 'X', date: '2025-01-10', qty: 1.5, price_usd: 100, ...over },
    { type: 'sell', symbol: 'X', date: '2025-12-10', qty: 1.5, price_usd: 100, ...sell },
  ],
  fx: { '2025-01-10': 40, '2025-12-10': 50 },
});

test('a missing price index marks the whole result incomplete (finding 4.8)', () => {
  const out = compute({ ...buySell(), ufe: { '2024-12': 100 } });
  assert.strictEqual(out.complete, false);
  assert.deepStrictEqual(out.missing_ufe_months, ['2025-11']);
  assert.match(out.warning, /2025-11/);
  assert.strictEqual(Object.keys(out)[0], 'complete');
  const full = compute({ ...buySell(), ufe: { '2024-12': 100, '2025-11': 120 } });
  assert.strictEqual(full.complete, true);
  assert.strictEqual(full.warning, undefined);
  assert.deepStrictEqual(compute(buySell()).missing_ufe_months, ['2024-12', '2025-11']);
});

test('the index runs from the month before the purchase to the month before the sale (GİB guide 2026, example 14)', () => {
  const idx = indexation('2022-09-12', '2025-04-21', { '2022-08': 1780.05, '2022-09': 1865.09, '2025-03': 4017.30, '2025-04': 4128.19 });
  assert.strictEqual(idx.from_month, '2022-08');
  assert.strictEqual(idx.to_month, '2025-03');
  assert.strictEqual(idx.rise_pct, 125.68);
  assert.strictEqual(idx.applied, true);
});

test('a sale in the month of purchase needs no index', () => {
  const near = (date) => compute({ ...buySell({}, { date }), fx: { '2025-01-10': 40, [date]: 41 } });
  assert.strictEqual(near('2025-01-20').complete, true);
  assert.strictEqual(near('2025-02-10').complete, false);
  assert.strictEqual(near('2025-03-10').complete, false);
});

test('a figure that is not a plain number is refused (finding 4.9)', () => {
  for (const qty of ['1,5', '1.5', 0, -1, NaN, null, undefined]) assert.throws(() => compute(buySell({ qty })), /qty/, String(qty));
  assert.throws(() => compute(buySell({}, { qty: '1,5' })), /sell X 2025-12-10: qty/);
  for (const price_usd of ['100', -1, undefined]) assert.throws(() => compute(buySell({ price_usd })), /price_usd/);
  for (const fee_usd of ['1', -1]) assert.throws(() => compute(buySell({ fee_usd })), /fee_usd/);
  assert.throws(() => compute(buySell({ date: '10.01.2025' })), /date/);
  assert.throws(() => compute({ ...buySell(), fx: { '2025-01-10': '40', '2025-12-10': 50 } }), /rate for 2025-01-10/);
  assert.throws(() => compute({ ...buySell(), ufe: { '2024-12': '100', '2025-11': 120 } }), /Yİ-ÜFE for 2024-12/);
  assert.ok(compute(buySell({ fee_usd: 0 }, { price_usd: 0 }))); // sold for nothing is possible
});

test('a zero rate or index is refused; missing months are listed in order', () => {
  assert.throws(() => compute({ ...buySell(), fx: { '2025-01-10': 0, '2025-12-10': 50 } }), /rate for 2025-01-10/);
  assert.throws(() => compute({ ...buySell(), ufe: { '2024-12': 0, '2025-11': 120 } }), /Yİ-ÜFE for 2024-12/);
  const t = (type, symbol, date) => ({ type, symbol, date, qty: 1, price_usd: 1 });
  const trades = [t('buy', 'X', '2025-03-03'), t('sell', 'X', '2025-12-10'), t('buy', 'Y', '2025-01-10'), t('sell', 'Y', '2026-01-09')];
  const fx = Object.fromEntries(trades.map((x) => [x.date, 40]));
  assert.deepStrictEqual(compute({ trades, fx }).missing_ufe_months, ['2024-12', '2025-02', '2025-11', '2025-12']);
});

test('index values from two base years are refused', () => {
  const at = (from, to) => compute({ ...buySell(), ufe: { '2024-12': from, '2025-11': to } });
  assert.throws(() => at(3000, 130), /2024-12.*2025-11.*base year/);
  assert.throws(() => at(70, 4500), /base year/);
  assert.throws(() => at(100, 301), /base year/);
  assert.strictEqual(at(100, 300).complete, true);
  assert.strictEqual(at(100, 90).complete, true); // it can fall a little
  assert.throws(() => at(100, 89), /base year/);
  // 13 months from December 2023 to January 2025: the limit is about 329, not the 300 of one year.
  const year = { ...buySell({ date: '2024-01-10' }, { date: '2025-02-10' }), fx: { '2024-01-10': 30, '2025-02-10': 36 } };
  assert.strictEqual(compute({ ...year, ufe: { '2023-12': 100, '2025-01': 320 } }).complete, true);
  // Over several years a large rise is real.
  const long = { ...buySell({ date: '2022-01-10' }), fx: { '2022-01-10': 13, '2025-12-10': 42 } };
  assert.strictEqual(compute({ ...long, ufe: { '2021-12': 100, '2025-11': 450 } }).complete, true);
});
