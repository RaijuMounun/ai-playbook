// Run: node --test plugins/finance/scripts/
const test = require('node:test');
const assert = require('node:assert');
const m = require('./metrics.js');

// Business-day-ish series: one point per calendar day keeps the date math simple.
function series(values, start = '2020-01-01') {
  const t0 = new Date(`${start}T00:00:00Z`).getTime();
  return values.map((value, i) => ({ date: new Date(t0 + i * 86400000).toISOString().slice(0, 10), value }));
}

test('maxDrawdown: depth, dates and recovery', () => {
  const s = series([100, 120, 90, 60, 80, 121, 130]);
  const dd = m.maxDrawdown(s);
  assert.strictEqual(dd.depth_pct, -50);
  assert.strictEqual(dd.peak_date, '2020-01-02');
  assert.strictEqual(dd.trough_date, '2020-01-04');
  assert.strictEqual(dd.recovery_date, '2020-01-06');
  assert.strictEqual(dd.recovery_days, 2);
});

test('maxDrawdown: not recovered', () => {
  const dd = m.maxDrawdown(series([100, 80, 90]));
  assert.strictEqual(dd.depth_pct, -20);
  assert.strictEqual(dd.recovery_date, null);
});

test('maxDrawdown: a rising series has no drawdown', () => {
  assert.strictEqual(m.maxDrawdown(series([1, 2, 3])).depth_pct, 0);
});

test('rolling: window returns, worst, best, share positive', () => {
  const r = m.rolling(series([100, 110, 99, 120]), 1);
  assert.strictEqual(r.periods, 3);
  assert.strictEqual(r.worst_pct, -10);
  assert.strictEqual(r.best_pct, 21.21);
  assert.strictEqual(r.positive_share_pct, 66.67);
});

test('rolling: too short a history gives null', () => {
  assert.strictEqual(m.rolling(series([1, 2]), 5), null);
});

test('cagr: doubling over 2 years', () => {
  const s = [{ date: '2020-01-01', value: 1 }, { date: '2022-01-01', value: 2 }];
  assert.ok(Math.abs(m.cagr(s) - (Math.SQRT2 - 1)) < 0.001);
});

test('riskReturn: constant growth has zero volatility', () => {
  const s = series(Array.from({ length: 50 }, (_, i) => 100 * 1.001 ** i));
  assert.ok(m.riskReturn(s).vol < 1e-9);
});

test('movingAverageGap: price 10% above a flat average', () => {
  const s = series([...Array(199).fill(100), 120]);
  assert.ok(Math.abs(m.movingAverageGap(s) - 120 / 100.1 + 1) < 1e-9);
});

test('movingAverageGap: under 200 points gives null', () => {
  assert.strictEqual(m.movingAverageGap(series([1, 2, 3])), null);
});

test('correlation: identical moves are 1, opposite moves are -1 (daily and weekly)', () => {
  const up = Array.from({ length: 40 }, (_, i) => 100 + 10 * Math.sin(i / 3));
  const a = series(up);
  const b = series(up.map((v) => v / 2));
  const c = series(up.map((v) => 300 - v));
  assert.strictEqual(m.correlation(a, b).correlation_daily, 1);
  assert.strictEqual(m.correlation(a, b).correlation_weekly, 1);
  assert.ok(m.correlation(a, c).correlation_daily < -0.99);
  assert.ok(m.correlation(a, c).correlation_weekly < -0.99);
});

test('correlation: a one-day lag hides co-movement daily but not weekly', () => {
  const base = Array.from({ length: 120 }, (_, i) => 100 + 5 * Math.sin(i / 7) + (i % 3));
  const a = series(base);
  const lagged = series([base[0], ...base.slice(0, -1)]);
  const out = m.correlation(a, lagged);
  assert.ok(out.correlation_weekly > out.correlation_daily);
});

test('joinForward: carries the last FX rate over gaps', () => {
  const usd = series([10, 11, 12]);
  const fx = [{ date: '2020-01-01', value: 5 }, { date: '2020-01-03', value: 6 }];
  assert.deepStrictEqual(m.joinForward(usd, fx).map((p) => p.b), [5, 5, 6]);
});

test('analyse: TL return combines USD return and USD/TRY change', () => {
  const usd = [{ date: '2020-01-01', value: 100 }, { date: '2021-01-01', value: 95 }];
  const fx = [{ date: '2020-01-01', value: 40 }, { date: '2021-01-01', value: 50 }];
  const out = m.analyse({ usd, usdtry: fx, trInflation: 0.3 });
  assert.strictEqual(out.usd.total_return_pct, -5);
  assert.strictEqual(out.tl.total_return_pct, 18.75); // 0.95 * 1.25 - 1
  assert.ok(out.tl.real_yearly_return_pct < 0); // 18.75% does not beat 30% inflation
  assert.ok(out.limits.some((l) => l.includes('under 3 years')));
});

test('cpiYearly: 10% over one year', () => {
  const cpi = [{ date: '2020-01-01', value: 100 }, { date: '2021-01-01', value: 110 }];
  assert.ok(Math.abs(m.cpiYearly(cpi, '2020-01-15') - 0.1) < 0.001);
});

// A TL return over years against one yearly inflation figure (finding 4.1).
const line = (from, to, a, b) => [{ date: from, value: a }, { date: to, value: b }];
const fiveYears = { usd: line('2021-01-04', '2026-01-02', 100, 200), usdtry: line('2021-01-04', '2026-01-02', 7.5, 43) };

test('real TL return over a year: one yearly inflation figure is refused', () => {
  const out = m.analyse({ ...fiveYears, trInflation: 0.33 });
  assert.strictEqual(out.tl.real_yearly_return_pct, null);
  assert.deepStrictEqual(out.tl.cpi_needed, { from: '2021-01', to: '2026-01' });
  assert.ok(out.limits.some((l) => /--tr-inflation covers one year/.test(l) && /--tr-cpi 2021-01=/.test(l)));
});

test('real TL return uses the price index at both ends', () => {
  const trCpi = m.parseTrCpi('2021-01=500,2025-12=3500');
  const out = m.analyse({ ...fiveYears, trCpi });
  // 7x prices in 59 months is 48.6% a year; the TL return is 63% a year
  assert.strictEqual(out.tl.inflation_yearly_pct, 48.55);
  assert.strictEqual(out.tl.real_yearly_return_pct, 9.71);
  assert.strictEqual(out.tl.cpi_needed, undefined);
});

test('a yearly inflation figure still works up to one year', () => {
  const year = { usd: line('2025-01-02', '2026-01-02', 100, 110), usdtry: line('2025-01-02', '2026-01-02', 40, 40) };
  assert.strictEqual(m.analyse({ ...year, trInflation: 0.1 }).tl.real_yearly_return_pct, 0.01); // 365 days are just under a year
  assert.strictEqual(m.analyse({ ...year }).tl.real_yearly_return_pct, null);
});

test('an index that does not cover the period is refused', () => {
  for (const s of ['2022-01=700,2025-12=3500', '2021-01=500,2025-06=3000']) {
    const out = m.analyse({ ...fiveYears, trCpi: m.parseTrCpi(s) });
    assert.strictEqual(out.tl.real_yearly_return_pct, null, s);
    assert.ok(out.limits.some((l) => /does not cover/.test(l)), s);
  }
  // One month off at the start and two at the end (not published yet) are fine.
  assert.ok(m.analyse({ ...fiveYears, trCpi: m.parseTrCpi('2020-12=495,2025-11=3450') }).tl.real_yearly_return_pct);
});

test('parseTrCpi: two months with a positive index, the later one higher', () => {
  assert.deepStrictEqual(m.parseTrCpi('2021-01=513,30,2025-12=3500'), { from: '2021-01', to: '2025-12', yearly: (3500 / 513.3) ** (12 / 59) - 1 });
  for (const bad of ['', '2021-01=500', '2021-01=a,2025-12=3', '2021-1=5,2025-12=9', '2025-12=9,2021-01=5', '2021-13=5,2025-12=9', '2021-01=0,2025-12=9']) {
    assert.throws(() => m.parseTrCpi(bad), /--tr-cpi/, bad);
  }
  assert.throws(() => m.parseTrCpi('2021-01=500,2026-01=110'), /base year/);
});

// Funds with different histories (finding 4.2).
const fund = (symbol, start, days, daily) => ({
  symbol, name: symbol, currency: 'USD', source: 's', as_of: 'x',
  points: Array.from({ length: days }, (_, i) => ({
    date: new Date(Date.parse(start) + i * 86400000).toISOString().slice(0, 10), adjclose: 100 * daily(i), close: 1,
  })),
});
const sources = {
  fx: { source: 's', as_of: 'x', points: [{ date: '2019-01-01', close: 5 }, { date: '2024-01-01', close: 30 }] },
  cpi: { source: 's', as_of: 'x', rows: [{ date: '2019-01-01', value: 100 }, { date: '2024-01-01', value: 120 }] },
  tbill: { source: 's', as_of: 'x', rows: [{ date: '2024-01-01', value: 4 }] },
};

test('report: every fund is measured over the period they share', () => {
  const path = (i) => (i < 400 ? 1 + i / 100 : 5 + (i - 400) / 1000);
  const old = fund('OLD', '2019-01-01', 1000, path);
  const young = fund('NEW', '2020-02-05', 598, (i) => path(i + 400)); // same index, listed 400 days later
  const out = m.report({ funds: [old, young], ...sources });
  assert.deepStrictEqual(out.common_period, { from: '2020-02-05', to: '2021-09-24', set_by: { from: 'NEW', to: 'NEW' } });
  assert.strictEqual(out.results[0].period, out.results[1].period);
  assert.strictEqual(out.results[0].usd.yearly_return_pct, out.results[1].usd.yearly_return_pct);
  assert.ok(out.results[0].limits.some((l) => /own history is longer \(2019-01-01\.\.2021-09-26\)/.test(l)));
  assert.ok(!out.results[1].limits.some((l) => /own history/.test(l)));
});

test('report: one fund keeps its whole history, funds that never meet are an error', () => {
  const one = m.report({ funds: [fund('A', '2019-01-01', 300, (i) => 1 + i / 100)], ...sources });
  assert.strictEqual(one.results[0].period, '2019-01-01..2019-10-27');
  assert.strictEqual(one.common_period, undefined);
  assert.throws(() => m.report({ funds: [fund('A', '2019-01-01', 10, () => 1), fund('B', '2020-01-01', 10, () => 1)], ...sources }), /no common period/);
});

test('report: a fund in another currency has no TL figures; each pair is compared once', () => {
  const eur = { ...fund('E', '2019-01-01', 300, (i) => 1 + i / 100), currency: 'EUR' };
  const usd = ['A', 'B'].map((s) => fund(s, '2019-01-01', 300, (i) => 1 + i / 100));
  const out = m.report({ funds: [eur, ...usd], ...sources });
  assert.strictEqual(out.results[0].tl, undefined);
  assert.ok(out.results[1].tl);
  assert.deepStrictEqual(out.correlations.map((c) => c.pair.join('-')), ['E-A', 'E-B', 'A-B']);
});

test('report: one shared day is not a period', () => {
  const funds = [fund('A', '2019-01-01', 10, () => 1), fund('B', '2019-01-10', 10, () => 1)];
  assert.throws(() => m.report({ funds, ...sources }), /no common period: B starts on 2019-01-10, A ends on 2019-01-10/);
});

test('parseTrCpi: unchanged prices are 0%, the same month twice is an error', () => {
  assert.strictEqual(m.parseTrCpi('2021-01=500,2025-12=500').yearly, 0);
  assert.throws(() => m.parseTrCpi('2021-01=500,2021-01=600'), /earlier month first/);
});

test('parseArgs: symbols, defaults, decimals with a comma, and refused values', () => {
  assert.deepStrictEqual(m.parseArgs(['QQQ', 'VOO']), { symbols: ['QQQ', 'VOO'], years: 10, trInflation: null, trCpi: null });
  const out = m.parseArgs(['--years', '5', 'QQQ', '--tr-inflation', '32,5', 'VOO']);
  assert.deepStrictEqual(out, { symbols: ['QQQ', 'VOO'], years: 5, trInflation: 0.325, trCpi: null });
  assert.strictEqual(m.parseArgs(['QQQ', '--tr-cpi', '2021-01=500,2025-12=3500']).trCpi.to, '2025-12');
  assert.throws(() => m.parseArgs(['--years', '5']), /at least one symbol/);
  for (const bad of ['abc', '', ' ']) assert.throws(() => m.parseArgs(['QQQ', '--years', bad]), /--years needs a number/);
});

test('a figure that cannot be computed is null, not 0', () => {
  const out = m.report({ funds: [fund('OLD', '2019-01-01', 400, (i) => 1 + i / 100), fund('NEW', '2020-01-06', 30, (i) => 1 + i / 100)], ...sources });
  assert.strictEqual(out.results[0].vs_200_day_average_pct, null);
});

test('US inflation covers the measured period, not the time after it', () => {
  const cpi = [['2020-01-01', 100], ['2021-01-01', 110], ['2024-01-01', 220]].map(([date, value]) => ({ date, value }));
  assert.ok(Math.abs(m.cpiYearly(cpi, '2020-01-15', '2021-01-20') - 0.1) < 0.001);
  assert.strictEqual(m.cpiYearly(cpi, '2020-01-15', '2020-12-31'), null); // one month is no change
  assert.strictEqual(m.cpiYearly(cpi, '2024-02-01'), null);
  const path = (i) => 1.1 ** (i / 365.25);
  const out = m.report({ funds: [fund('A', '2020-01-01', 1400, path), fund('B', '2020-01-01', 367, path)], ...sources, cpi: { ...sources.cpi, rows: cpi } });
  assert.strictEqual(out.results[0].usd.real_yearly_return_pct, 0.02); // 366 days
});

test('parseTrCpi: figures from two series, or with a thousands separator, are refused', () => {
  assert.throws(() => m.parseTrCpi('2021-12=21.9,2026-11=4200'), /base year/);
  assert.throws(() => m.parseTrCpi('2021-01=100,2022-01=201'), /base year/);
  assert.strictEqual(m.parseTrCpi('2021-01=100,2022-01=200').yearly, 1);
  assert.ok(m.parseTrCpi('2021-11=100,2022-01=130')); // two bad months are not a mixed series
  assert.throws(() => m.parseTrCpi('2021-10=100,2022-01=201'), /base year/);
  assert.ok(m.parseTrCpi('2021-01=100,2021-03=99.5')); // prices can fall for a month or two
  assert.ok(m.parseTrCpi('2021-01=100,2021-03=90'));
  assert.throws(() => m.parseTrCpi('2021-01=100,2021-03=89'), /base year/);
  assert.throws(() => m.parseTrCpi('2022-12=1.128,2026-11=3513,50'), /thousands separator/);
  assert.throws(() => m.parseTrCpi('2022-12=1128,2026-11=3,513'), /thousands separator/);
});

test('common_period names a fund only when it shortened the period', () => {
  const same = ['A', 'B'].map((s) => fund(s, '2019-01-01', 300, (i) => 1 + i / 100));
  assert.deepStrictEqual(m.report({ funds: same, ...sources }).common_period.set_by, { from: null, to: null });
  const late = fund('C', '2019-02-01', 269, (i) => 1 + i / 100);
  assert.deepStrictEqual(m.report({ funds: [...same, late], ...sources }).common_period.set_by, { from: 'C', to: null });
});

test('parseArgs: an unknown option or --name=value is refused', () => {
  assert.throws(() => m.parseArgs(['--years=5', 'QQQ']), /--years=5/);
  assert.throws(() => m.parseArgs(['QQQ', '--inflation', '30']), /unknown option --inflation/);
});
