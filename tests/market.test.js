import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCandles, selectRange, createAccount, executeOrder, valueAccount,
  createDemoSeries, updateCandle, parseFinnhubTrades
} from '../src/market.js';

test('parses candles and sorts each symbol by date', () => {
  const data = parseCandles('date,open,high,low,close,volume,symbol\n2024-01-02,10,12,9,11,20,AAA\n2024-01-01,9,11,8,10,30,AAA\n');
  assert.equal(data.AAA[0].date, '2024-01-01');
  assert.equal(data.AAA[1].close, 11);
});

test('selects the requested number of daily candles', () => {
  const candles = Array.from({ length: 40 }, (_, i) => ({ close: i }));
  assert.equal(selectRange(candles, '1M').length, 22);
  assert.equal(selectRange(candles, '1M')[0].close, 18);
});

test('paper orders update cash and weighted cost, and reject overselling', () => {
  const first = executeOrder(createAccount(1000), 'AAA', 'buy', 2, 100);
  const second = executeOrder(first, 'AAA', 'buy', 2, 120);
  assert.equal(second.cash, 560);
  assert.equal(second.positions.AAA.avgCost, 110);
  assert.throws(() => executeOrder(second, 'AAA', 'sell', 5, 110));
  const sold = executeOrder(second, 'AAA', 'sell', 4, 130);
  assert.equal(sold.cash, 1080);
  assert.equal(sold.positions.AAA, undefined);
});

test('paper orders reject insufficient funds and invalid quantities', () => {
  const account = createAccount(100);
  assert.throws(() => executeOrder(account, 'AAA', 'buy', 2, 100));
  assert.throws(() => executeOrder(account, 'AAA', 'buy', -1, 10));
  assert.throws(() => executeOrder(account, 'AAA', 'buy', NaN, 10));
});

test('portfolio value uses current quotes and tracks unrealized P&L', () => {
  const account = executeOrder(createAccount(1000), 'AAA', 'buy', 2, 100);
  assert.deepEqual(valueAccount(account, { AAA: { price: 125 } }), {
    equity: 1050, invested: 250, unrealized: 50
  });
});

test('demo candles are reproducible, valid, and end at the anchor price', () => {
  const candles = createDemoSeries(150, '2025-01-02', 'AAA');
  assert.equal(candles.length, 78);
  assert.equal(candles.at(-1).close, 150);
  assert.deepEqual(candles, createDemoSeries(150, '2025-01-02', 'AAA'));
  assert.ok(candles.every(c => c.high >= Math.max(c.open, c.close) && c.low <= Math.min(c.open, c.close)));
});

test('trade ticks update OHLC and roll into a new time bucket', () => {
  const candles = [{ time: 0, open: 10, high: 11, low: 9, close: 10, volume: 2 }];
  const updated = updateCandle(candles, { price: 12, time: 60000, volume: 3 }, 300000);
  assert.equal(updated[0].high, 12);
  assert.equal(updated[0].volume, 5);
  const rolled = updateCandle(updated, { price: 8, time: 300000, volume: 1 }, 300000);
  assert.equal(rolled.length, 2);
  assert.equal(rolled[1].open, 8);
  assert.equal(candles[0].high, 11);
});

test('Finnhub parser ignores heartbeats and invalid trades', () => {
  assert.deepEqual(parseFinnhubTrades({ type: 'ping' }), []);
  assert.deepEqual(parseFinnhubTrades({ type: 'trade', data: [
    { s: 'AAA', p: 12, t: 1000, v: 2 }, { s: 'BAD', p: -1, t: 1000 }, null
  ] }), [{ symbol: 'AAA', price: 12, time: 1000, volume: 2 }]);
});
