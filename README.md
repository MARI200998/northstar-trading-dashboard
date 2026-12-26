# Northstar Market Terminal

A responsive stock-market dashboard with a streaming demo feed, historical charts, a watchlist and a local paper-trading account. Connect a Finnhub API token to receive live US equity trades over WebSocket.

## Preview locally

Install Node.js 20 or newer, then run

~~~powershell
npm start
~~~

Open [http://localhost:3000](http://localhost:3000). No dependency installation is needed. Run the test suite with

~~~powershell
npm test
~~~

## Features

- Responsive overview, markets, portfolio and activity pages
- Candlestick and line charts with hover details and five time ranges
- Streaming simulated prices out of the box
- Optional Finnhub WebSocket connection for live stock trades
- Paper buy and sell orders with cash and holdings validation
- Local browser storage for paper positions and order history
- Market search with the / keyboard shortcut

## Live quotes

Select **Connect live feed** and enter your Finnhub API token. The browser connects directly to Finnhub. The token is held in memory and is never saved to local storage or included in this repository. Live availability and data entitlements depend on your plan and market hours.

The 1D live chart builds five-minute candles from trades received after connecting. Historical ranges use the bundled daily dataset. Live percentage changes compare with the last bundled daily close, which may be older than the current session. Quotes without a recent trade are labeled as last known and cannot be used for paper orders. Switch to the demo feed to explore the order flow at any time.

See the [Finnhub API documentation](https://api.finnhub.io/docs/api) for access details. Review the provider's data licensing terms before displaying live data publicly or commercially.

## Data and limitations

The app uses eight symbols from [DarkMatterNet's S&P 500 dataset on Kaggle](https://www.kaggle.com/datasets/darkmatternet/s-and-p-500-stocks-25-years-of-data-updated-daily/versions/269), which Kaggle lists as CC0. See [dataset notes](data/README.md) for provenance, checks and limitations. The bundled sample is in data/processed. The large original archive and raw CSV files are excluded from Git.

The demo intraday candles and price updates are simulated. Paper orders execute locally at the displayed quote without fees, slippage or exchange routing. No brokerage account is connected. The portfolio and activity are specific to the browser and can be reset in **Manage feed**.

## Publish on Vercel

The repository includes `vercel.json` for a static production build:

- Build command: `npm run build`
- Output directory: `dist`
- Runtime: no environment variables are required for the demo
- Live Finnhub tokens are entered in the browser and are never persisted

In Vercel, import the GitHub repository and keep the project root at the repository root. The checked-in configuration is sufficient; no framework preset is required. Pushes to the connected production branch trigger a deployment.

The current production URL is [northstar-trading-dashboard-three.vercel.app](https://northstar-trading-dashboard-three.vercel.app).

## Publish on GitHub

Push this repository to your GitHub repository. The app is static and can be hosted with GitHub Pages.

1. Open the repository on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Select your branch and **/(root)**, then save.

GitHub will show the published URL when deployment finishes. Relative asset paths support project-site URLs. The demo works without a token on the published site.

If this folder already has a Git remote, check it with **git remote -v** before pushing. For a new repository, the usual commands are

~~~powershell
git add .
git commit -m "Build Northstar market terminal"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
~~~

Replace the repository URL with your own. Do not commit API tokens.

## Project layout

~~~text
index.html                 App entry point
src/main.js                Interface, feed connection and interactions
src/market.js              Candle and paper-account logic
src/chart.js               Canvas charts and sparklines
src/styles.css             Responsive styling
data/processed/            Bundled sample and validation report
scripts/prepare-data.mjs    Rebuild sample from extracted source data
scripts/build.mjs          Create the static Vercel build in dist/
tests/                     Automated tests
server.mjs                 Local static server
vercel.json                Vercel build and security headers
~~~
