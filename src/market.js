export function parseCandles(csv) {
  const grouped = Object.create(null);
  const lines = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  if (lines.shift() !== 'date,open,high,low,close,volume,symbol') throw new Error('Unexpected candle format');
  for (const line of lines) {
    const [date, o, h, l, c, v, symbol] = line.split(',');
    const [open, high, low, close, volume] = [o, h, l, c, v].map(Number);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol) ||
        ![open, high, low, close, volume].every(Number.isFinite) || Math.min(open, high, low, close) <= 0 ||
        volume < 0 || high < Math.max(open, close) || low > Math.min(open, close)) continue;
    (grouped[symbol] ??= []).push({ date, open, high, low, close, volume, symbol });
  }
  for (const candles of Object.values(grouped)) candles.sort((a, b) => a.date.localeCompare(b.date));
  return grouped;
}

export function selectRange(candles, range) {
  const count = { '1M': 22, '3M': 63, '6M': 126, '1Y': 252 }[range] ?? 22;
  return candles.slice(-count);
}

export function createAccount(cash = 100000) {
  if (!Number.isFinite(cash) || cash < 0) throw new Error('Invalid starting cash');
  return { cash, positions: {} };
}

export function executeOrder(account, symbol, side, quantity, price) {
  if (!/^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol) || !['buy', 'sell'].includes(side) ||
      !Number.isSafeInteger(quantity) || quantity <= 0 || !Number.isFinite(price) || price <= 0) {
    throw new Error('Enter a valid order quantity and price');
  }
  const positions = { ...account.positions };
  const current = positions[symbol] ?? { quantity: 0, avgCost: 0 };
  const total = quantity * price;
  if (!Number.isFinite(total)) throw new Error('Order value is too large');
  if (side === 'buy') {
    if (total > account.cash) throw new Error('Insufficient paper buying power');
    const nextQuantity = current.quantity + quantity;
    positions[symbol] = { quantity: nextQuantity, avgCost: (current.quantity * current.avgCost + total) / nextQuantity };
    return { cash: account.cash - total, positions };
  }
  if (quantity > current.quantity) throw new Error('You cannot sell more shares than you hold');
  if (quantity === current.quantity) delete positions[symbol];
  else positions[symbol] = { ...current, quantity: current.quantity - quantity };
  return { cash: account.cash + total, positions };
}

export function valueAccount(account, quotes) {
  let invested = 0;
  let cost = 0;
  for (const [symbol, position] of Object.entries(account.positions)) {
    invested += position.quantity * (quotes[symbol]?.price ?? position.avgCost);
    cost += position.quantity * position.avgCost;
  }
  return { equity: account.cash + invested, invested, unrealized: invested - cost };
}

export function createDemoSeries(anchor, date, symbol) {
  let seed = [...symbol].reduce((n, char) => (n * 31 + char.charCodeAt(0)) >>> 0, 17);
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const offset = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' })
    .formatToParts(new Date(date + 'T17:00:00Z')).find(part => part.type === 'timeZoneName').value;
  const hours = Number(offset.replace('GMT', '')) || -5;
  const start = Date.parse(date + 'T09:30:00Z') - hours * 3600000;
  const closes = [anchor];
  for (let i = 1; i < 78; i++) closes.unshift(closes[0] * (1 + (random() - 0.52) * 0.0019));
  return closes.map((close, i) => {
    const open = i ? closes[i - 1] : close * (1 + (random() - 0.5) * 0.001);
    const wick = close * (0.00012 + random() * 0.00045);
    return { time: start + i * 300000, open, close, high: Math.max(open, close) + wick,
      low: Math.min(open, close) - wick, volume: Math.round(500 + random() * 4500) };
  });
}

export function updateCandle(candles, tick, interval = 300000) {
  if (!Number.isFinite(tick.price) || tick.price <= 0 || !Number.isFinite(tick.time) || interval <= 0) return candles;
  const time = Math.floor(tick.time / interval) * interval;
  const volume = Number.isFinite(tick.volume) && tick.volume >= 0 ? tick.volume : 0;
  const last = candles.at(-1);
  if (last && time < last.time) return candles;
  if (!last || time > last.time) return [...candles, { time, open: tick.price, high: tick.price,
    low: tick.price, close: tick.price, volume }];
  return [...candles.slice(0, -1), { ...last, high: Math.max(last.high, tick.price),
    low: Math.min(last.low, tick.price), close: tick.price, volume: last.volume + volume }];
}

export function parseFinnhubTrades(message) {
  if (message?.type !== 'trade' || !Array.isArray(message.data)) return [];
  return message.data.filter(t => t && typeof t.s === 'string' && Number.isFinite(t.p) && t.p > 0 &&
    Number.isFinite(t.t) && t.t > 0).map(t => ({ symbol: t.s, price: t.p, time: t.t,
    volume: Number.isFinite(t.v) && t.v > 0 ? t.v : 0 }));
}
