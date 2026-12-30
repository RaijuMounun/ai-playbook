#!/usr/bin/env node
// Taxable gain (değer artışı) in TL on sales of foreign-listed securities, for a Turkish
// resident. Matches sales to buys first-in-first-out, converts each side at the TCMB USD
// buying rate of its own date, and indexes the cost by Yİ-ÜFE when the index rose 10% or
// more (GVK mükerrer 81: the month before the sale against the month before the purchase,
// as in example 14 of GİB's 2026 guide on other income).
// It does not compute the final tax: the bracket depends on the user's other income.
//
// Usage: node tax.js <input.json>
// {
//   "trades": [ { "type": "buy"|"sell", "symbol": "QQQ", "date": "YYYY-MM-DD",
//                 "qty": 1.5, "price_usd": 400, "fee_usd": 1.5 } ],
//   "ufe": { "YYYY-MM": 1234.56 },          // Yİ-ÜFE index values (needed months only)
//   "fx":  { "YYYY-MM-DD": 34.12 }          // optional; missing dates are fetched from TCMB
// }

const fs = require('fs');

const round = (x) => Math.round(x * 100) / 100;
const prevMonth = (date) => {
  const [y, m] = date.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};

function indexation(buyDate, sellDate, ufe) {
  const [fromMonth, toMonth] = [prevMonth(buyDate), prevMonth(sellDate)];
  if (toMonth <= fromMonth) {
    return { applied: false, ratio: null, note: 'sold in the month of purchase: no index change' };
  }
  const from = ufe?.[fromMonth];
  const to = ufe?.[toMonth];
  if (from == null || to == null) {
    const missing = [fromMonth, toMonth].filter((m) => ufe?.[m] == null);
    return { applied: false, ratio: null, missing, note: `Yİ-ÜFE for ${fromMonth} and ${toMonth} needed` };
  }
  // The yearly rise of Yİ-ÜFE peaked near 160% in 2022: tripling every year is no real figure.
  const months = (Number(sellDate.slice(0, 4)) - Number(buyDate.slice(0, 4))) * 12 + Number(sellDate.slice(5, 7)) - Number(buyDate.slice(5, 7));
  if (to < from * 0.9 || to > from * 3 ** Math.max(1, months / 12)) {
    throw new Error(`Yİ-ÜFE ${fromMonth}=${from} and ${toMonth}=${to} probably have a different base year; take both from one series`);
  }
  const rise = to / from - 1;
  return { applied: rise >= 0.1, ratio: to / from, rise_pct: round(rise * 100), from_month: fromMonth, to_month: toMonth };
}

// A quantity written as "1,5" would otherwise turn every figure into 0 or NaN in silence.
function checkInput({ trades, ufe, fx }) {
  const isNumber = Number.isFinite; // false for a string
  const must = (ok, what, value) => { if (!ok) throw new Error(`${what}, got ${JSON.stringify(value)}`); };
  for (const t of trades) {
    const which = `${t.type} ${t.symbol || '?'} ${t.date}`;
    must(/^\d{4}-\d{2}-\d{2}$/.test(t.date), `${which}: date must be YYYY-MM-DD`, t.date);
    must(isNumber(t.qty) && t.qty > 0, `${which}: qty must be a number above 0, such as 1.5`, t.qty);
    must(isNumber(t.price_usd) && t.price_usd >= 0, `${which}: price_usd must be a number, such as 412.5`, t.price_usd);
    must(t.fee_usd == null || (isNumber(t.fee_usd) && t.fee_usd >= 0), `${which}: fee_usd must be a number, such as 1.5`, t.fee_usd);
  }
  for (const [date, rate] of Object.entries(fx)) must(isNumber(rate) && rate > 0, `the rate for ${date} must be a number above 0`, rate);
  for (const [m, value] of Object.entries(ufe)) must(isNumber(value) && value > 0, `Yİ-ÜFE for ${m} must be a number above 0`, value);
}

// fx: { date: rate } must hold every trade date (the CLI fills it from TCMB).
function compute({ trades, ufe = {}, fx }) {
  checkInput({ trades, ufe, fx });
  const sorted = [...trades].sort((a, b) => a.date.localeCompare(b.date));
  const lots = {}; // symbol -> [{date, qty, price_usd, fee_per_unit_usd}]
  const sales = [];

  for (const t of sorted) {
    const rate = fx[t.date];
    if (rate == null) throw new Error(`no rate for ${t.date}`);
    const sym = t.symbol || '?';
    lots[sym] = lots[sym] || [];
    if (t.type === 'buy') {
      lots[sym].push({ date: t.date, qty: t.qty, price_usd: t.price_usd, fee_per_unit_usd: (t.fee_usd || 0) / t.qty });
      continue;
    }
    if (t.type !== 'sell') throw new Error(`trade type must be buy or sell, got "${t.type}"`);

    let remaining = t.qty;
    const sellFeePerUnit = (t.fee_usd || 0) / t.qty;
    const matched = [];
    while (remaining > 1e-9) {
      const lot = lots[sym][0];
      if (!lot) throw new Error(`${sym}: selling ${t.qty} on ${t.date} but not enough bought before it`);
      const qty = Math.min(lot.qty, remaining);
      const costTl = qty * (lot.price_usd + lot.fee_per_unit_usd) * fx[lot.date];
      const idx = indexation(lot.date, t.date, ufe);
      const costUsed = idx.applied ? costTl * idx.ratio : costTl;
      const proceedsTl = qty * (t.price_usd - sellFeePerUnit) * rate;
      matched.push({
        buy_date: lot.date,
        qty,
        buy_rate: fx[lot.date],
        cost_tl: round(costTl),
        indexation: idx,
        cost_used_tl: round(costUsed),
        proceeds_tl: round(proceedsTl),
        gain_tl: round(proceedsTl - costUsed),
        gain_usd: round(qty * (t.price_usd - sellFeePerUnit - lot.price_usd - lot.fee_per_unit_usd)),
      });
      lot.qty -= qty;
      remaining -= qty;
      if (lot.qty <= 1e-9) lots[sym].shift();
    }
    sales.push({
      symbol: sym,
      sell_date: t.date,
      qty: t.qty,
      sell_rate: rate,
      lots: matched,
      gain_tl: round(matched.reduce((a, m) => a + m.gain_tl, 0)),
      gain_usd: round(matched.reduce((a, m) => a + m.gain_usd, 0)),
    });
  }

  const byYear = {};
  for (const s of sales) {
    const y = s.sell_date.slice(0, 4);
    byYear[y] = round((byYear[y] || 0) + s.gain_tl);
  }
  const missing = [...new Set(sales.flatMap((s) => s.lots.flatMap((l) => l.indexation.missing || [])))].sort();
  return {
    complete: missing.length === 0,
    ...(missing.length ? {
      missing_ufe_months: missing,
      warning: `Not final: the cost could not be indexed without Yİ-ÜFE for ${missing.join(', ')}, so the taxable gain may be too high. Fetch these values and run again.`,
    } : {}),
    sales,
    net_gain_tl_by_year: byYear,
    method: 'FIFO; cost and proceeds at the TCMB USD buying rate of each date; cost indexed by Yİ-ÜFE when the rise from the month before the purchase to the month before the sale is 10% or more; commissions included.',
    note: 'Losses offset gains on foreign securities in the same year only. The final tax depends on the progressive tariff and other income: declare on the annual return (March); a mali müşavir for large or unusual cases.',
  };
}

async function run(argv) {
  if (!argv[0]) throw new Error('give the input JSON file');
  const input = JSON.parse(fs.readFileSync(argv[0], 'utf8'));
  const fx = { ...(input.fx || {}) };
  const missing = [...new Set(input.trades.map((t) => t.date))].filter((d) => fx[d] == null);
  if (missing.length) {
    const { fxTcmb } = require('./fetch.js');
    for (const d of missing) fx[d] = (await fxTcmb(d, 'USD')).forex_buying;
  }
  return { ...compute({ ...input, fx }), fx_used: fx };
}

module.exports = { compute, indexation, prevMonth };

if (require.main === module) {
  run(process.argv.slice(2))
    .then((out) => process.stdout.write(`${JSON.stringify(out, null, 2)}\n`))
    .catch((e) => {
      process.stderr.write(`tax.js: ${e.message}\n`);
      process.exit(1);
    });
}
