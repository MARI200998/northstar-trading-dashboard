# Trading dashboard dataset

This local dataset supports a historical, paper-trading dashboard demo. It contains daily US stock candles and company metadata. It has no live quotes, accounts, orders or executions.

## Files

| File | Contents |
| --- | --- |
| `sp500-kaggle-v269.zip` | Original Kaggle archive, retained locally |
| `raw/sp500_stocks.csv` | 2,958,948 daily rows, 503 symbols, 2000-01-03 through 2026-12-23 |
| `raw/sp500_companies.csv` | Company and sector metadata |
| `processed/demo_ohlcv.csv` | 5,984 rows for eight symbols from 2024-01-02 through 2026-12-23 |
| `processed/demo_companies.csv` | Metadata for the eight demo symbols |
| `processed/quality_report.json` | Results of the local validation checks |

The demo symbols are AAPL, AMZN, GOOGL, JPM, META, MSFT, NVDA and TSLA. Each has 748 rows. Dates are trading dates, not intraday timestamps.

## Columns

Stock candles contain `date`, `open`, `high`, `low`, `close`, `volume` and `symbol`. Prices are in USD and volume represents shares traded. Use `(symbol, date)` as the candle key. Company metadata contains `symbol`, `company`, `sector`, `sub_industry`, `headquarters`, `date_added` and `founded`.

## Source and use

Source is [DarkMatterNet's S&P 500 Stocks dataset on Kaggle](https://www.kaggle.com/datasets/darkmatternet/s-and-p-500-stocks-25-years-of-data-updated-daily/versions/269). Kaggle's API labels version 269 CC0 Public Domain. Retain the source credit in your portfolio. Verify any additional upstream market-data rights before commercial redistribution or a live data service.

Archive SHA-256

`6A1FFF981117FE75BEB3F30FF9EAA70EB4FDF71493B2C6CD3089DE3E229E9F08`

The source describes the universe as current index constituents. Historical tests can therefore have survivorship bias. Companies have different listing histories. The source does not specify price adjustment methodology in its API description. Verify split and dividend handling before using the data for returns analysis.

## Validation

The local scan found one OHLC bound violation, HUBB on 2021-05-05, where the reported low exceeds the open. The raw file is preserved unchanged. The demo selection excludes this row. The scan found no malformed rows, per-symbol date reversals or adjacent repeated keys. It did not verify prices against an exchange or check for missing trading sessions.

## Rebuild the demo files

With Node.js installed, run from the project root

```powershell
node scripts/prepare-data.mjs
```

If the raw files are absent, download version 269 from the source and extract the archive into `data/raw` first. The archive and raw CSV files are excluded from Git because of their size. The processed files and preparation script can be included in the portfolio repository.
