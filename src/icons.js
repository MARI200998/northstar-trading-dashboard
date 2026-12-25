const paths = {
  overview: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
  markets: '<path d="M3 18h18M5 14l5-5 4 3 6-8"/><path d="M16 4h4v4"/>',
  portfolio: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18M10 13v2h4v-2"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  wallet: '<path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h14v10H6a3 3 0 0 1-3-3V7"/><path d="M20 13h-5a2 2 0 0 0 0 4h5"/>',
  trend: '<path d="m3 17 6-6 4 4 8-10"/><path d="M15 5h6v6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  candles: '<path d="M6 3v4m0 8v6m6-18v8m0 6v4m6-18v3m0 7v8"/><rect x="4" y="7" width="4" height="8" rx="1"/><rect x="10" y="11" width="4" height="6" rx="1"/><rect x="16" y="6" width="4" height="7" rx="1"/>',
  line: '<path d="m3 17 5-6 4 3 8-9"/><circle cx="8" cy="11" r="1"/><circle cx="12" cy="14" r="1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  radio: '<circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7m7-7a5 5 0 0 1 0 7M5.5 5.5a9 9 0 0 0 0 13m13-13a9 9 0 0 1 0 13"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-3-5.5 3 1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
export function icon(name, size = 20) {
  return '<svg aria-hidden="true" width="' + size + '" height="' + size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    (paths[name] || '') + '</svg>';
}

const brands = {
  AAPL: ['#202737', '#ffffff', 'A'], MSFT: ['#eaf2ff', '#2563eb', 'M'],
  NVDA: ['#e7f4d6', '#518b12', 'N'], AMZN: ['#fff0d8', '#b56a09', 'a'],
  GOOGL: ['#e8efff', '#3469d9', 'G'], TSLA: ['#ffe7e8', '#d3424e', 'T'],
  JPM: ['#e3ebf5', '#34567b', 'J'], META: ['#e5f1ff', '#1877e9', '∞']
};
export function brandMark(symbol, size = '') {
  const [bg, fg, letter] = brands[symbol] || ['#e9edfa', '#455b9b', symbol[0]];
  const mark = symbol === 'MSFT'
    ? '<svg viewBox="0 0 20 20" width="21" height="21" aria-hidden="true"><path fill="#f25022" d="M1 1h8v8H1z"/><path fill="#7fba00" d="M11 1h8v8h-8z"/><path fill="#00a4ef" d="M1 11h8v8H1z"/><path fill="#ffb900" d="M11 11h8v8h-8z"/></svg>'
    : symbol === 'AAPL'
      ? '<svg viewBox="0 0 24 24" width="23" height="23" fill="currentColor" aria-hidden="true"><path d="M17.1 12.5c0-2 1.6-3 1.7-3.1-1-1.5-2.6-1.7-3.2-1.7-1.3-.1-2.5.8-3.2.8-.7 0-1.7-.8-2.8-.7-1.4 0-2.7.8-3.4 2-1.5 2.5-.4 6.1 1 8.1.7 1 1.5 2 2.6 2 1-.1 1.4-.7 2.7-.7s1.6.7 2.7.6c1.1 0 1.9-1 2.5-2 .8-1.1 1.1-2.2 1.1-2.3-.1 0-1.7-.7-1.7-3Zm-2.2-6.1c.6-.8 1-1.8.9-2.8-.9.1-2 .6-2.6 1.4-.6.7-1 1.7-.9 2.7 1 .1 2-.5 2.6-1.3Z"/></svg>'
      : letter;
  return '<span class="brand-mark ' + size + '" style="--mark-bg:' + bg + ';--mark-fg:' + fg + '">' + mark + '</span>';
}
