# GTM City

You have $25,000, 30 days, and one market. Build a New York City launch plan that can model $1 million in qualified pipeline.

GTM City is an interactive strategy simulator. Decide where to spend, layer physical and account-based campaigns, and see how your choices change expected qualified opportunities. Real New York streets, shoreline, and transit data set the scene.

## Play locally

Requires Node.js 22 or later. The app has zero runtime dependencies.

```sh
npm run dev
```

Open http://127.0.0.1:4173. Flatiron starts with one partner pop-up so you can try pairing it with an account sprint immediately. Visit **Compare strategies** to load Broad reach or Layered launch. Use **Assumptions** to edit the budget, ACV, pipeline goal and conversion. Your plan saves in the current browser.

```sh
npm test
npm run test:browser
```

On Windows, use `npm.cmd` if PowerShell blocks the npm script shim. The browser check uses installed Edge on Windows and `chromium` elsewhere. Set `BROWSER_PATH` to point to another Chromium-based browser. Screenshots are saved to the ignored `.local/` directory.

## Deployment and data

Serve `public/` as the static site root. There is no build step or public API. The hosted demo uses the included NYC and MTA snapshot and explicitly fictional account cohorts, signals and event names. The application describes the provenance and model in **Data & model**.

The private replay imports user-selected account assignments, ZoomInfo search matches, and optional ZoomInfo signal evidence. The [ZoomInfo runbook](docs/zoominfo.md) covers the authenticated REST path and the verified MCP import route.

## Project docs

- [Product vision and competitive research](docs/product.md)
- [Architecture and model](docs/architecture.md)
- [Data inventory](docs/data-sources.md)
- [ZoomInfo integration](docs/zoominfo.md)
- [Credit usage](docs/credits.md)
- [Roadmap and demo](docs/roadmap.md)
