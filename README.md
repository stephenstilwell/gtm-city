# GTM City

GTM City is a strategy simulator for launching a B2B product in New York. Its flagship challenge gives you $25,000 and 30 days to build $1 million in modeled qualified pipeline.

Choose a target profile, scout the city, schedule campaigns around events and replay the launch. NYC streets, building footprints, MTA service lines and station entries inform the map. In private mode, ZoomInfo firmographics and recent triggers determine which accounts qualify and where follow-up has leverage.

## Play locally

Requires Node.js 22 or later. The app has zero runtime dependencies.

```sh
npm run dev
```

Open http://127.0.0.1:4173. Use the challenge selector to switch between **The $25K launch**, **The $8K subway bet** and **The finance wedge**. Select a wave to schedule a campaign. Finish with **Replay launch**, **Compare strategies**, or **Playbook** to download the operating plan. Plans and target profiles are saved per challenge in the current browser.

Try the $8K challenge first. Open the Events lens, select the Midtown event, and compare a one-station takeover with a partner pop-up and later account sprint. Change channel effectiveness or move the follow-up earlier to see how the decision shifts.

```sh
npm test
npm run test:browser
```

On Windows, use `npm.cmd` if PowerShell blocks the npm script shim. The browser check uses installed Edge on Windows and `chromium` elsewhere. Set `BROWSER_PATH` to point to another Chromium-based browser. Screenshots are saved to the ignored `.local/` directory.

## Deployment and data

Serve `public/` as the static site root. There is no build step or public API. The hosted demo uses the included NYC and MTA snapshot and explicitly fictional account cohorts, signals and event names. The application describes the provenance and model in **Data & model**.

The private replay supports exact-HQ-ZIP cohorts, user-selected domain assignments, and optional ZoomInfo signal evidence. The [ZoomInfo runbook](docs/zoominfo.md) covers both the authenticated REST path and the verified multi-company MCP import.

## Project docs

- [Product vision and competitive research](docs/product.md)
- [Architecture and model](docs/architecture.md)
- [Data inventory](docs/data-sources.md)
- [ZoomInfo integration](docs/zoominfo.md)
- [Credit usage](docs/credits.md)
- [Roadmap and demo](docs/roadmap.md)
