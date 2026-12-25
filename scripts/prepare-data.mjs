import { createReadStream } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = path.join(root, 'data', 'raw');
const output = path.join(root, 'data', 'processed');
const symbols = new Set(['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'TSLA', 'JPM', 'META']);
const sampleStart = '2024-01-01';
await mkdir(output, { recursive: true });

const lines = createInterface({ input: createReadStream(path.join(raw, 'sp500_stocks.csv')), crlfDelay: Infinity });
const sample = ['date,open,high,low,close,volume,symbol'];
const lastDate = new Map();
const sampleCounts = {};
const issues = { malformed: 0, invalidPricesOrVolume: 0, outOfOrder: 0, repeatedAdjacentKeys: 0 };
const invalidExamples = [];
let rows = 0;
let minDate = null;
let maxDate = null;
let sampleMin = null;
let sampleMax = null;
let header = true;
for await (const line of lines) {
  if (header) {
    if (line.replace(/^\uFEFF/, '') !== sample[0]) throw new Error('Unexpected stock CSV header');
    header = false;
    continue;
  }
  if (!line) continue;
  rows++;
  const fields = line.split(',');
  const [date, openText, highText, lowText, closeText, volumeText, symbol] = fields;
  if (fields.length !== 7 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !symbol || fields.slice(1, 6).some(v => !v)) {
    issues.malformed++;
    continue;
  }
  const [open, high, low, close, volume] = fields.slice(1, 6).map(Number);
  const epsilon = 1e-8 * Math.max(1, Math.abs(high));
  if (![open, high, low, close, volume].every(Number.isFinite) || Math.min(open, high, low, close) <= 0 || volume < 0 || high + epsilon < Math.max(open, close, low) || low - epsilon > Math.min(open, close, high)) {
    issues.invalidPricesOrVolume++;
    if (invalidExamples.length < 10) invalidExamples.push({ date, symbol, open, high, low, close, volume });
  }
  const previous = lastDate.get(symbol);
  if (previous === date) issues.repeatedAdjacentKeys++;
  if (previous && previous > date) issues.outOfOrder++;
  lastDate.set(symbol, date);
  if (!minDate || date < minDate) minDate = date;
  if (!maxDate || date > maxDate) maxDate = date;
  if (symbols.has(symbol) && date >= sampleStart) {
    sample.push(line);
    sampleCounts[symbol] = (sampleCounts[symbol] ?? 0) + 1;
    if (!sampleMin || date < sampleMin) sampleMin = date;
    if (!sampleMax || date > sampleMax) sampleMax = date;
  }
}
const companies = (await readFile(path.join(raw, 'sp500_companies.csv'), 'utf8')).replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
const sampleCompanies = [companies[0], ...companies.slice(1).filter(line => symbols.has(line.split(',')[0]))];
const report = {
  source: 'DarkMatterNet / Kaggle, dataset version 269',
  full: { rows, symbols: lastDate.size, minDate, maxDate, issues, invalidExamples },
  sample: { rows: sample.length - 1, symbols: Object.keys(sampleCounts).length, minDate: sampleMin, maxDate: sampleMax, counts: sampleCounts },
  checks: 'Numeric and OHLC bounds, nonnegative volume, per-symbol date ordering and adjacent repeated keys. No exchange calendar or upstream price verification.'
};
await writeFile(path.join(output, 'demo_ohlcv.csv'), sample.join('\n') + '\n');
await writeFile(path.join(output, 'demo_companies.csv'), sampleCompanies.join('\n') + '\n');
await writeFile(path.join(output, 'quality_report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
