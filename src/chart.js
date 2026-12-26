export function sparkline(values, positive = true, width = 54, height = 25) {
  const data = values.filter(Number.isFinite);
  if (data.length < 2) return '';
  const min = Math.min(...data), span = Math.max(...data) - min || 1;
  const points = data.map((v, i) => (2 + i * (width - 4) / (data.length - 1)).toFixed(1) + ',' +
    (height - 3 - (v - min) / span * (height - 6)).toFixed(1)).join(' ');
  return '<svg class="sparkline ' + (positive ? 'positive' : 'negative') + '" viewBox="0 0 ' + width + ' ' + height +
    '" width="' + width + '" height="' + height + '" aria-hidden="true"><polyline points="' + points +
    '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}

const number = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export class MarketChart {
  constructor(canvas, onHover) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onHover = onHover;
    this.data = [];
    this.pointer = null;
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(canvas);
    canvas.addEventListener('pointermove', e => {
      this.pointer = e.clientX - canvas.getBoundingClientRect().left;
      this.draw();
    });
    canvas.addEventListener('pointerleave', () => { this.pointer = null; this.draw(); this.onHover(null); });
  }
  setData(data, { type = 'candles', intraday = false } = {}) {
    this.data = data;
    this.type = type;
    this.intraday = intraday;
    this.draw();
  }
  destroy() { this.observer.disconnect(); }
  draw() {
    const { canvas, ctx, data } = this;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.scale(dpr, dpr);
    ctx.font = '11px Inter, system-ui, sans-serif';
    if (!data.length) {
      ctx.fillStyle = '#8592aa'; ctx.textAlign = 'center';
      ctx.fillText('Waiting for market trades…', width / 2, height / 2);
      return;
    }
    const right = width < 450 ? 54 : 66, bottom = 28, volumeHeight = 38;
    const plot = width - right, priceBottom = height - bottom - volumeHeight - 7;
    const rawMin = Math.min(...data.map(c => c.low)), rawMax = Math.max(...data.map(c => c.high));
    const pad = (rawMax - rawMin || rawMax * .002) * .1;
    const min = rawMin - pad, max = rawMax + pad;
    const y = price => 8 + (max - price) / (max - min) * (priceBottom - 8);
    const step = plot / data.length;
    const x = i => (i + .5) * step;
    ctx.lineWidth = 1; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const yy = 8 + i * (priceBottom - 8) / 4;
      ctx.strokeStyle = '#26354f'; ctx.beginPath(); ctx.moveTo(0, Math.round(yy) + .5); ctx.lineTo(plot, Math.round(yy) + .5); ctx.stroke();
      ctx.fillStyle = '#8492aa';
      ctx.fillText(number.format(max - i * (max - min) / 4), plot + 9, yy);
    }
    const labels = width < 500 ? 4 : 6;
    for (let i = 0; i < labels; i++) {
      const index = Math.round(i * (data.length - 1) / (labels - 1));
      const xx = x(index);
      ctx.strokeStyle = '#203049'; ctx.setLineDash([3, 4]); ctx.beginPath();
      ctx.moveTo(xx, 8); ctx.lineTo(xx, height - bottom); ctx.stroke(); ctx.setLineDash([]);
      const candle = data[index];
      const label = this.intraday ? clock.format(new Date(candle.time)) : candle.date.slice(5).replace('-', '/');
      ctx.textAlign = i === 0 ? 'left' : i === labels - 1 ? 'right' : 'center';
      ctx.fillStyle = '#8492aa'; ctx.fillText(label, i === 0 ? 2 : i === labels - 1 ? plot - 2 : xx, height - 12);
    }
    const maxVolume = Math.max(1, ...data.map(c => c.volume || 0));
    data.forEach((c, i) => {
      const up = c.close >= c.open;
      const barWidth = Math.max(1, Math.min(11, step * .64));
      const vh = (c.volume || 0) / maxVolume * volumeHeight;
      ctx.fillStyle = up ? '#1e5f57' : '#713545';
      ctx.fillRect(x(i) - barWidth / 2, height - bottom - vh, barWidth, vh);
      if (this.type === 'candles') {
        ctx.strokeStyle = ctx.fillStyle = up ? '#36c8a4' : '#ef7088';
        ctx.beginPath(); ctx.moveTo(x(i), y(c.high)); ctx.lineTo(x(i), y(c.low)); ctx.stroke();
        ctx.fillRect(x(i) - barWidth / 2, Math.min(y(c.open), y(c.close)), barWidth, Math.max(1.5, Math.abs(y(c.open) - y(c.close))));
      }
    });
    if (this.type === 'line') {
      const gradient = ctx.createLinearGradient(0, 8, 0, priceBottom);
      gradient.addColorStop(0, '#4569ff38'); gradient.addColorStop(1, '#4569ff02');
      ctx.beginPath(); data.forEach((c, i) => i ? ctx.lineTo(x(i), y(c.close)) : ctx.moveTo(x(i), y(c.close)));
      ctx.lineTo(x(data.length - 1), priceBottom); ctx.lineTo(x(0), priceBottom); ctx.closePath();
      ctx.fillStyle = gradient; ctx.fill();
      ctx.beginPath(); data.forEach((c, i) => i ? ctx.lineTo(x(i), y(c.close)) : ctx.moveTo(x(i), y(c.close)));
      ctx.strokeStyle = '#4569ff'; ctx.lineWidth = 2; ctx.stroke();
    }
    const last = data.at(-1), ly = Math.max(8, Math.min(priceBottom, y(last.close)));
    ctx.strokeStyle = '#15977f'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(plot, ly); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#10856e'; ctx.beginPath(); ctx.roundRect(plot + 2, ly - 10, right - 4, 20, 4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(number.format(last.close), plot + right / 2, ly);
    if (this.pointer !== null && this.pointer >= 0 && this.pointer < plot) {
      const index = Math.min(data.length - 1, Math.floor(this.pointer / step));
      const xx = x(index), yy = y(data[index].close);
      ctx.strokeStyle = '#62718e'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(xx, 8); ctx.lineTo(xx, height - bottom); ctx.moveTo(0, yy); ctx.lineTo(plot, yy); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#4569ff'; ctx.beginPath(); ctx.arc(xx, yy, 3.5, 0, Math.PI * 2); ctx.fill();
      this.onHover(data[index]);
    } else this.onHover(null);
  }
}
