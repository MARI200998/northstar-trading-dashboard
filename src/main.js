import { parseCandles, selectRange, createAccount, executeOrder, valueAccount, createDemoSeries, updateCandle, parseFinnhubTrades } from './market.js';
import { icon, brandMark } from './icons.js';
import { MarketChart, sparkline } from './chart.js';

const assets = {
  AAPL: ['Apple Inc.', 'NASDAQ'], MSFT: ['Microsoft Corporation', 'NASDAQ'],
  NVDA: ['NVIDIA Corporation', 'NASDAQ'], AMZN: ['Amazon.com Inc.', 'NASDAQ'],
  GOOGL: ['Alphabet Inc.', 'NASDAQ'], TSLA: ['Tesla Inc.', 'NASDAQ'],
  JPM: ['JPMorgan Chase & Co.', 'NYSE'], META: ['Meta Platforms Inc.', 'NASDAQ']
};
const symbols = Object.keys(assets);
const $ = selector => document.querySelector(selector);
const main = $('#main'), dialog = $('#modal'), modalContent = $('#modal-content');
const money = n => Number.isFinite(n) ? n.toLocaleString('en-US', { style: 'currency', currency: 'USD' }) : '—';
const signedMoney = n => (n >= 0 ? '+' : '−') + money(Math.abs(n));
const percent = n => (n >= 0 ? '+' : '−') + Math.abs(n).toFixed(2) + '%';
const direction = n => n >= 0 ? 'positive' : 'negative';
const change = q => q && q.previous ? (q.price - q.previous) / q.previous * 100 : 0;
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const navItems = [['overview', 'Overview', 'overview'], ['markets', 'Markets', 'markets'],
  ['portfolio', 'Portfolio', 'portfolio'], ['activity', 'Activity', 'activity']];
const storageKey = 'northstar-paper-v1';
const state = { view: 'overview', symbol: 'AAPL', range: '1D', type: 'candles', mode: 'demo',
  connection: 'demo', history: {}, quotes: {}, intraday: {}, account: null, orders: [], socket: null };
let chart = null, demoStarted = Date.now(), demoBase = {}, toastTimer, connectionTimer, refreshFrame;

function toast(message) {
  const el = $('#toast'); el.textContent = message; el.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 3000);
}
function saveAccount() {
  try { localStorage.setItem(storageKey, JSON.stringify({ account: state.account, orders: state.orders })); } catch {}
}
function initializeAccount(reset = false) {
  if (!reset) {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved && Number.isFinite(saved.account.cash) && saved.account.cash >= 0 &&
        saved.account.positions && Object.entries(saved.account.positions).every(([s, p]) =>
          assets[s] && Number.isSafeInteger(p.quantity) && p.quantity > 0 && Number.isFinite(p.avgCost) && p.avgCost > 0) &&
        Array.isArray(saved.orders) && saved.orders.every(o => assets[o.symbol] && Number.isFinite(o.price) &&
          Number.isFinite(o.quantity) && Number.isFinite(o.time) && ['buy', 'sell', 'sample'].includes(o.side))) {
        state.account = saved.account; state.orders = saved.orders; return;
      }
    } catch {}
  }
  state.account = createAccount(); state.orders = [];
  for (const [symbol, quantity] of [['AAPL', 12], ['MSFT', 8], ['NVDA', 5]]) {
    const price = state.history[symbol].at(-22).close;
    state.account = executeOrder(state.account, symbol, 'buy', quantity, price);
    state.orders.push({ symbol, quantity, price, side: 'sample', time: Date.now() });
  }
  saveAccount();
}
function startDemo() {
  state.mode = 'demo'; state.connection = 'demo'; state.intraday = {}; state.quotes = {};
  demoStarted = Date.now();
  for (const symbol of symbols) {
    const candles = state.history[symbol], last = candles.at(-1);
    state.quotes[symbol] = { price: last.close, previous: candles.at(-2).close, time: 0 };
    state.intraday[symbol] = createDemoSeries(last.close, last.date, symbol);
    demoBase[symbol] = state.intraday[symbol].at(-1).time;
  }
}
function demoTick() {
  if (state.mode !== 'demo') return;
  for (const symbol of symbols) {
    const quote = state.quotes[symbol];
    const price = Math.max(.01, quote.price * (1 + (Math.random() - .5) * .00055));
    quote.price = price; quote.time = Date.now();
    const candles = state.intraday[symbol];
    state.intraday[symbol] = updateCandle(candles, { price, time: demoBase[symbol] + Date.now() - demoStarted,
      volume: Math.round(Math.random() * 100) }, 300000).slice(-100);
  }
  refreshData();
}
function disconnect() {
  clearTimeout(connectionTimer);
  const socket = state.socket; state.socket = null;
  if (socket) { socket.onclose = null; socket.onerror = null; socket.onmessage = null; socket.onopen = null; socket.close(); }
}
function connectLive(token) {
  disconnect();
  state.mode = 'live'; state.connection = 'connecting'; state.quotes = {}; state.intraday = {};
  for (const s of symbols) {
    const last = state.history[s].at(-1);
    state.quotes[s] = { price: last.close, previous: last.close, time: 0 };
    state.intraday[s] = [];
  }
  let socket;
  try { socket = new WebSocket('wss://ws.finnhub.io?token=' + encodeURIComponent(token)); }
  catch { state.connection = 'error'; refreshData(); toast('Could not open the live feed'); return; }
  state.socket = socket; refreshData();
  connectionTimer = setTimeout(() => {
    if (state.socket !== socket) return;
    disconnect(); state.connection = 'error'; refreshData(); toast('Live feed connection timed out');
  }, 12000);
  socket.onopen = () => {
    if (state.socket !== socket) return;
    clearTimeout(connectionTimer); state.connection = 'connected';
    symbols.forEach(s => socket.send(JSON.stringify({ type: 'subscribe', symbol: s })));
    refreshData(); toast('Live feed connected');
  };
  socket.onmessage = event => {
    if (state.socket !== socket) return;
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (message.type === 'error') {
      disconnect(); state.connection = 'error'; refreshData(); toast('Live feed rejected the connection'); return;
    }
    for (const tick of parseFinnhubTrades(message)) {
      if (!assets[tick.symbol]) continue;
      const quote = state.quotes[tick.symbol];
      if (tick.time < quote.time) continue;
      quote.price = tick.price; quote.time = tick.time;
      state.intraday[tick.symbol] = updateCandle(state.intraday[tick.symbol], tick).slice(-100);
    }
    scheduleRefresh();
  };
  socket.onerror = () => {
    if (state.socket !== socket) return;
    disconnect(); state.connection = 'error'; refreshData(); toast('Live feed unavailable. Check your token and connection.');
  };
  socket.onclose = () => {
    if (state.socket !== socket) return;
    disconnect(); state.connection = 'error'; refreshData(); toast('Live feed disconnected');
  };
}
function usableQuote(symbol) {
  const q = state.quotes[symbol];
  return q && (state.mode === 'demo' || (state.connection === 'connected' && q.time > 0 && Date.now() - q.time < 120000));
}
function renderNav() {
  $('#navigation').innerHTML = navItems.map(([id, label, glyph]) =>
    '<a href="#' + id + '" class="nav-item ' + (state.view === id ? 'active' : '') + '" ' +
    (state.view === id ? 'aria-current="page"' : '') + '>' + icon(glyph) + '<span>' + label + '</span></a>').join('');
  $('#crumb').textContent = navItems.find(n => n[0] === state.view)[1];
}
function feedLabel() {
  if (state.mode === 'demo') return 'Demo feed';
  return ({ connected: 'Live feed', connecting: 'Connecting', error: 'Feed offline' })[state.connection] || 'Feed offline';
}
function renderStatus() {
  const status = $('#feed-status');
  status.className = 'feed-status ' + (state.connection === 'error' ? 'offline' : state.mode === 'live' && state.connection === 'connected' ? 'live' : '');
  status.innerHTML = '<i></i> ' + feedLabel();
  $('#side-feed').textContent = state.mode === 'demo' ? 'Simulated market data' : state.connection === 'connected' ? 'Finnhub connection active' : feedLabel();
}
function metrics() {
  const value = valueAccount(state.account, state.quotes);
  const totalReturn = (value.equity - 100000) / 100000 * 100;
  const cards = [
    ['Portfolio value', money(value.equity), 'trend', 'indigo', percent(totalReturn) + ' since start', direction(totalReturn)],
    ['Unrealized P&L', signedMoney(value.unrealized), 'activity', 'mint', 'Across open positions', 'muted'],
    ['Buying power', money(state.account.cash), 'wallet', 'amber', 'Available paper cash', 'muted']
  ];
  return '<div class="metrics">' + cards.map(([label, val, glyph, color, note, tone], i) =>
    '<section class="metric-card"><div class="metric-top"><span>' + label + '</span><span class="metric-icon ' + color + '">' + icon(glyph, 19) +
    '</span></div><div class="metric-value ' + (i === 1 ? direction(value.unrealized) : '') + '">' + val +
    '</div><div class="metric-note ' + tone + '">' + (i === 0 ? '<span class="return-pill">' + icon('trend', 13) + ' ' + note + '</span>' : note) +
    '</div></section>').join('') + '</div>';
}
function chartCard() {
  return '<section class="panel chart-panel"><div class="chart-heading"><div class="asset-identity" id="chart-identity"></div>' +
    '<div class="quote-block" id="chart-quote"></div></div>' +
    '<div class="chart-toolbar"><div class="range-tabs" aria-label="Chart time range">' +
    ['1D', '1M', '3M', '6M', '1Y'].map(r => '<button data-range="' + r + '" class="' + (r === state.range ? 'selected' : '') + '" aria-pressed="' + (r === state.range) + '">' + r + '</button>').join('') +
    '</div><div class="chart-types" aria-label="Chart style">' + ['candles', 'line'].map(t =>
      '<button data-type="' + t + '" title="' + (t === 'candles' ? 'Candlestick chart' : 'Line chart') + '" aria-label="' + t +
      ' chart" aria-pressed="' + (state.type === t) + '" class="' + (state.type === t ? 'selected' : '') + '">' + icon(t, 17) + '</button>').join('') +
    '</div></div><div class="ohlc" id="ohlc"></div><div class="chart-canvas-wrap"><canvas id="chart" role="img" aria-label="Market price chart"></canvas></div>' +
    '<div class="chart-footer"><span id="chart-caption"></span><span>' + icon('clock', 14) + ' US Eastern</span></div></section>';
}
function watchRows(list, compact = false) {
  return list.map(s => {
    const q = state.quotes[s], delta = change(q), values = state.history[s].slice(-20).map(c => c.close);
    if (state.mode === 'demo') values.push(q.price);
    return '<button class="watch-row ' + (s === state.symbol ? 'chosen' : '') + '" data-select="' + s + '">' +
      brandMark(s) + '<span class="watch-name"><strong>' + s + '</strong><small>' + (compact ? assets[s][0] : assets[s][1]) + '</small></span>' +
      '<span class="watch-spark">' + sparkline(values, delta >= 0, 50, 23) + '</span>' +
      '<span class="watch-price"><strong>' + money(q.price) + '</strong><small class="' + direction(delta) + '">' +
      (state.mode === 'live' && !usableQuote(s) ? 'Last known' : percent(delta)) + '</small></span></button>';
  }).join('');
}
function watchCard() {
  return '<section class="panel watch-panel"><div class="panel-heading"><div><h2>Watchlist</h2><p>US equities</p></div><span class="count-badge">' +
    symbols.length + '</span></div><div id="watch-rows" class="watch-rows">' + watchRows(symbols.slice(0, 6)) +
    '</div><a class="panel-link" href="#markets">View all markets ' + icon('arrow', 16) + '</a></section>';
}
function positionsTable() {
  const entries = Object.entries(state.account.positions);
  if (!entries.length) return '<div class="empty-state">No open positions yet. Place a paper order to get started.</div>';
  return '<div class="table-scroll"><table><thead><tr><th>Asset</th><th>Shares</th><th>Avg. cost</th><th>Market value</th><th>Unrealized P&L</th><th></th></tr></thead><tbody>' +
    entries.map(([s, p]) => {
      const price = state.quotes[s].price, pnl = (price - p.avgCost) * p.quantity;
      return '<tr><td><button class="table-asset" data-select="' + s + '">' + brandMark(s) + '<span><strong>' + s +
        '</strong><small>' + escape(assets[s][0]) + '</small></span></button></td><td>' + p.quantity + '</td><td>' + money(p.avgCost) +
        '</td><td>' + money(price * p.quantity) + '</td><td class="' + direction(pnl) + '">' + signedMoney(pnl) +
        '</td><td><button class="text-button" data-trade="' + s + '">Trade</button></td></tr>';
    }).join('') + '</tbody></table></div>';
}
function positionsCard() {
  return '<section class="panel positions-panel"><div class="section-heading"><div><h2>Paper positions</h2><p>Your simulated holdings</p></div>' +
    '<button class="outline-button" data-trade="' + state.symbol + '">' + icon('plus', 16) + ' Paper order</button></div>' +
    '<div id="positions-table">' + positionsTable() + '</div></section>';
}
function renderView() {
  if (chart) { chart.destroy(); chart = null; }
  renderNav(); renderStatus();
  if (state.view === 'overview') {
    main.innerHTML = '<div class="page-heading"><div><div class="eyebrow"><span></span> MARKET TERMINAL</div><h1>Market overview</h1>' +
      '<p>Track markets and manage your paper portfolio.</p></div><button class="primary-button" data-feed>' + icon('radio', 18) +
      (state.mode === 'live' && state.connection === 'connected' ? ' Manage feed' : ' Connect live feed') + '</button></div>' +
      '<div id="metrics">' + metrics() + '</div><div class="dashboard-grid">' + chartCard() + watchCard() + '</div>' + positionsCard();
    chart = new MarketChart($('#chart'), candle => renderOhlc(candle));
    renderChart();
  } else if (state.view === 'markets') {
    main.innerHTML = '<div class="page-heading"><div><div class="eyebrow"><span></span> MARKET TERMINAL</div><h1>Markets</h1>' +
      '<p>Explore the assets in your market watchlist.</p></div></div><section class="panel market-list-panel">' +
      '<div class="section-heading"><div><h2>US equities</h2><p>Choose an asset to open its chart</p></div><span class="count-badge">' + symbols.length +
      '</span></div><div id="market-list">' + watchRows(symbols, true) + '</div></section>';
  } else if (state.view === 'portfolio') {
    main.innerHTML = '<div class="page-heading"><div><div class="eyebrow"><span></span> PAPER ACCOUNT</div><h1>Portfolio</h1>' +
      '<p>Review your simulated account and open positions.</p></div></div><div id="metrics">' + metrics() + '</div>' + positionsCard();
  } else {
    main.innerHTML = '<div class="page-heading"><div><div class="eyebrow"><span></span> PAPER ACCOUNT</div><h1>Activity</h1>' +
      '<p>Local history of your paper orders.</p></div></div><section class="panel"><div class="section-heading"><div><h2>Order history</h2>' +
      '<p>Most recent first</p></div></div><div class="table-scroll"><table><thead><tr><th>Asset</th><th>Type</th><th>Shares</th><th>Price</th><th>Time</th></tr></thead><tbody>' +
      [...state.orders].reverse().map(o => '<tr><td><strong>' + o.symbol + '</strong></td><td><span class="order-tag ' +
        (o.side === 'sell' ? 'negative' : 'positive') + '">' + (o.side === 'sample' ? 'Sample position' : o.side === 'buy' ? 'Buy' : 'Sell') +
        '</span></td><td>' + o.quantity + '</td><td>' + money(o.price) + '</td><td>' + new Date(o.time).toLocaleString() + '</td></tr>').join('') +
      '</tbody></table></div></section>';
  }
}
function renderOhlc(candle) {
  const el = $('#ohlc'); if (!el) return;
  const c = candle || (state.range === '1D' ? state.intraday[state.symbol]?.at(-1) : selectRange(state.history[state.symbol], state.range).at(-1));
  el.innerHTML = c ? ['open', 'high', 'low', 'close'].map(k => '<span>' + k[0].toUpperCase() + '<b>' + money(c[k]) + '</b></span>').join('') : '';
}
function renderChart() {
  if (!chart) return;
  const s = state.symbol, q = state.quotes[s], delta = change(q);
  $('#chart-identity').innerHTML = brandMark(s, 'large') + '<span><strong>' + s + '</strong><small>' + escape(assets[s][0]) + ' · ' + assets[s][1] + '</small></span>';
  $('#chart-quote').innerHTML = '<strong>' + money(q.price) + '</strong><span class="' + direction(delta) + '">' +
    (state.mode === 'live' && !usableQuote(s) ? 'Last known price' : percent(delta)) + '</span>';
  $('#chart-quote').title = state.mode === 'demo' ? 'Simulated price vs previous daily close' : 'Live price vs last dataset close';
  const intraday = state.range === '1D';
  const data = intraday ? state.intraday[s] : selectRange(state.history[s], state.range);
  chart.setData(data, { type: state.type, intraday });
  renderOhlc(null);
  $('#chart-caption').textContent = intraday ? (state.mode === 'demo' ? 'Simulated intraday · 5 min candles' : 'Live trades · 5 min candles') :
    'Historical daily candles · through ' + state.history[s].at(-1).date;
}
function scheduleRefresh() {
  if (!refreshFrame) refreshFrame = requestAnimationFrame(() => { refreshFrame = null; refreshData(); });
}
function refreshWatch(container) {
  if (!container) return;
  for (const row of container.querySelectorAll('[data-select]')) {
    const s = row.dataset.select, q = state.quotes[s], delta = change(q);
    row.querySelector('.watch-price strong').textContent = money(q.price);
    const note = row.querySelector('.watch-price small');
    note.textContent = state.mode === 'live' && !usableQuote(s) ? 'Last known' : percent(delta);
    note.className = direction(delta);
    const values = state.history[s].slice(-20).map(c => c.close);
    if (state.mode === 'demo' || q.time) values.push(q.price);
    row.querySelector('.watch-spark').innerHTML = sparkline(values, values.at(-1) >= values[0], 50, 23);
  }
}
function refreshData() {
  renderStatus();
  if (!state.account) return;
  if ($('#metrics')) $('#metrics').innerHTML = metrics();
  refreshWatch($('#watch-rows'));
  refreshWatch($('#market-list'));
  if ($('#positions-table') && !document.activeElement?.closest('#positions-table')) $('#positions-table').innerHTML = positionsTable();
  if (chart) renderChart();
}

function showModal(content) {
  modalContent.innerHTML = '<div class="modal-header"><span class="modal-mark">' + icon('layers', 20) +
    '</span><button class="icon-button" data-close aria-label="Close dialog">' + icon('close', 19) + '</button></div>' + content;
  if (!dialog.open) dialog.showModal();
  modalContent.querySelector('[autofocus]')?.focus();
}
function showFeed() {
  showModal('<h2 id="modal-title">Market data feed</h2><p class="modal-description">Use the built-in simulation or connect a Finnhub token for live US equity trades.</p>' +
    '<div class="feed-option"><div><strong>Demo feed</strong><small>Simulated prices, no API key needed</small></div>' +
    '<button class="outline-button" data-demo>' + (state.mode === 'demo' ? 'Use demo' : 'Switch to demo') + '</button></div>' +
    '<form id="feed-form"><label for="token">Finnhub API token</label><input id="token" name="token" type="password" autocomplete="off" placeholder="Enter your API token" required>' +
    '<p class="field-help">Your token stays in this browser session and is never saved. Live access depends on your Finnhub plan.</p>' +
    '<button class="primary-button full-button" type="submit">' + icon('radio', 17) + ' Connect live feed</button></form>' +
    '<div class="modal-divider"></div><button class="text-button" data-reset>Reset paper account</button>');
}
function showSearch() {
  showModal('<h2 id="modal-title">Search markets</h2><p class="modal-description">Find a symbol or company in your watchlist.</p>' +
    '<input id="market-search" type="search" placeholder="Search by symbol or company…" autocomplete="off" autofocus>' +
    '<div id="search-results" class="search-results"></div>');
  renderSearch('');
}
function renderSearch(query) {
  const matches = symbols.filter(s => (s + ' ' + assets[s][0]).toLowerCase().includes(query.toLowerCase().trim()));
  $('#search-results').innerHTML = matches.length ? matches.map(s => '<button class="search-result" data-pick="' + s + '">' +
    brandMark(s) + '<span><strong>' + s + '</strong><small>' + escape(assets[s][0]) + '</small></span>' + icon('chevron', 16) + '</button>').join('') :
    '<p class="empty-state">No matching markets.</p>';
}
function showTrade(symbol) {
  const q = state.quotes[symbol];
  if (!usableQuote(symbol)) { toast('A fresh quote is required for a paper order. Switch to demo if needed.'); return; }
  showModal('<h2 id="modal-title">Paper order</h2><p class="modal-description">Simulated order for ' + escape(assets[symbol][0]) + '.</p>' +
    '<form id="trade-form" data-symbol="' + symbol + '"><label for="side">Order side</label><select id="side" name="side"><option value="buy">Buy</option><option value="sell">Sell</option></select>' +
    '<label for="quantity">Shares</label><input id="quantity" name="quantity" type="number" min="1" step="1" value="1" required autofocus>' +
    '<div class="order-summary"><span>' + symbol + ' · quoted price</span><strong id="order-price">' + money(q.price) + '</strong></div>' +
    '<div class="order-summary"><span>Estimated order value</span><strong id="order-estimate">' + money(q.price) + '</strong></div>' +
    '<p class="form-error" id="order-error" role="alert"></p><button class="primary-button full-button" type="submit">Submit paper order</button></form>');
}
function updateEstimate() {
  const form = $('#trade-form'); if (!form) return;
  const q = state.quotes[form.dataset.symbol], quantity = Number($('#quantity').value);
  $('#order-price').textContent = money(q.price);
  $('#order-estimate').textContent = quantity > 0 ? money(q.price * quantity) : '—';
}
function navigate(view) {
  if (!navItems.some(n => n[0] === view)) return;
  if (location.hash !== '#' + view) { location.hash = view; return; }
  state.view = view; renderView(); window.scrollTo({ top: 0, behavior: 'instant' });
}
function selectSymbol(symbol) {
  if (!assets[symbol]) return;
  state.symbol = symbol;
  if (dialog.open) dialog.close();
  navigate('overview');
}
document.addEventListener('click', event => {
  const button = event.target.closest('button, a'); if (!button) return;
  if (button.hasAttribute('data-close')) { dialog.close(); return; }
  if (button.hasAttribute('data-feed') || button.id === 'feed-settings') { showFeed(); return; }
  if (button.id === 'search-button') { showSearch(); return; }
  if (button.hasAttribute('data-demo')) {
    disconnect(); startDemo(); dialog.close(); refreshData(); toast('Demo feed active'); return;
  }
  if (button.hasAttribute('data-reset')) {
    if (confirm('Reset your local paper account and order history?')) {
      initializeAccount(true); dialog.close(); renderView(); toast('Paper account reset');
    }
    return;
  }
  if (button.dataset.select || button.dataset.pick) { selectSymbol(button.dataset.select || button.dataset.pick); return; }
  if (button.dataset.trade) { showTrade(button.dataset.trade); return; }
  if (button.dataset.range) {
    state.range = button.dataset.range;
    document.querySelectorAll('[data-range]').forEach(b => {
      b.classList.toggle('selected', b.dataset.range === state.range); b.setAttribute('aria-pressed', String(b.dataset.range === state.range));
    });
    renderChart(); return;
  }
  if (button.dataset.type) {
    state.type = button.dataset.type;
    document.querySelectorAll('[data-type]').forEach(b => {
      b.classList.toggle('selected', b.dataset.type === state.type); b.setAttribute('aria-pressed', String(b.dataset.type === state.type));
    });
    renderChart();
  }
});
document.addEventListener('input', event => {
  if (event.target.id === 'market-search') renderSearch(event.target.value);
  if (event.target.id === 'quantity') updateEstimate();
});
document.addEventListener('submit', event => {
  if (event.target.id === 'feed-form') {
    event.preventDefault();
    const token = $('#token').value.trim(); if (!token) return;
    dialog.close(); connectLive(token); return;
  }
  if (event.target.id === 'trade-form') {
    event.preventDefault();
    const symbol = event.target.dataset.symbol, side = $('#side').value, quantity = Number($('#quantity').value);
    try {
      if (!usableQuote(symbol)) throw new Error('This quote is no longer fresh. Switch to demo or wait for a live trade.');
      const price = state.quotes[symbol].price;
      state.account = executeOrder(state.account, symbol, side, quantity, price);
      state.orders.push({ symbol, side, quantity, price, time: Date.now() });
      saveAccount(); dialog.close(); renderView(); toast('Paper order recorded');
    } catch (error) { $('#order-error').textContent = error.message; }
  }
});
document.addEventListener('keydown', event => {
  if (event.key === '/' && !dialog.open && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
    event.preventDefault(); showSearch();
  }
});
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
function route() {
  const view = location.hash.slice(1) || 'overview';
  state.view = navItems.some(n => n[0] === view) ? view : 'overview';
  renderView(); window.scrollTo({ top: 0, behavior: 'instant' });
}
async function boot() {
  $('#search-button').innerHTML = icon('search', 17) + '<span>Search markets</span><kbd>/</kbd>';
  try {
    const response = await fetch(new URL('../data/processed/demo_ohlcv.csv', import.meta.url));
    if (!response.ok) throw new Error('Could not load the market dataset');
    state.history = parseCandles(await response.text());
    if (symbols.some(s => !state.history[s] || state.history[s].length < 22)) throw new Error('Market dataset is incomplete');
    initializeAccount(); startDemo(); route();
    window.addEventListener('hashchange', route);
    setInterval(demoTick, 1800);
    setInterval(updateEstimate, 1000);
    setInterval(() => { if (state.mode === 'live') refreshData(); }, 15000);
  } catch (error) {
    main.innerHTML = '<div class="panel error-panel"><h1>Market data unavailable</h1><p>' + escape(error.message) +
      '. Serve the project using npm start or a static web host.</p><button class="primary-button" id="retry">Retry</button></div>';
    $('#retry').addEventListener('click', () => location.reload());
  }
}
boot();
