# GTM City

GTM City is a strategy simulator for launching a B2B product in New York. Its flagship challenge gives you $25,000 and 30 days to build $1 million in modeled qualified pipeline.

[Play the field guide](https://stephenstilwell.github.io/gtm-city/?tour=1). Make the $8,000 subway decision in Midtown, review the launch debrief, then take on a competing event at The Founder’s Table. The guide runs alongside your saved workspace.

Choose a target profile, scout the city, schedule campaigns around events and replay the launch. NYC streets, building footprints, MTA service lines and station entries inform the map. In private mode, ZoomInfo firmographics and recent triggers determine which accounts qualify and where follow-up has leverage.

## Play locally

Requires Node.js 22 or later. The app has zero runtime dependencies.

```sh
npm run dev
```

Open http://127.0.0.1:4173. Choose **The $25K launch**, **The $8K subway bet**, **The finance wedge**, or **The Founder’s Table**. Select a wave to schedule a campaign. Use **Replay launch**, **Compare strategies**, or **Playbook** to download the operating plan. Plans and target profiles are saved per challenge in the current browser.

In **My launch plan**, enter your offer, buyer, dates, budget, channel costs, and team capacity. Import your own account cohort and aggregate CRM outcomes, or use an authorized local ZoomInfo snapshot. **Evidence lab** shows how firmographic qualification, known parents, trigger response, and account ranking affect the same plan. The [founder planning guide](docs/planning.md) has sample CSVs and the private cohort workflow.

Open **Strategist** to search affordable launch sequences, hold back capital, and compare candidate plans under three stress cases. Replan from the current playhead to preserve launched campaigns. Add an opportunity or a competing event through **Add custom event**, or share a public-fixture challenge from **Playbook**.

Try the $8K challenge first. Open the Events lens, select the Midtown event, and compare a one-station takeover with a partner pop-up and later account sprint. Change channel effectiveness or move the follow-up earlier to see how the decision shifts.

```sh
npm test
npm run test:browser
```

On Windows, use `npm.cmd` if PowerShell blocks the npm script shim. The browser check uses installed Edge on Windows and `chromium` elsewhere. Set `BROWSER_PATH` to point to another Chromium-based browser. Screenshots are saved to the ignored `.local/` directory.

## Deployment and data

The [public demo](https://stephenstilwell.github.io/gtm-city/) deploys `public/` as its site root through GitHub Pages. It uses the included NYC and MTA geometry and explicitly fictional account cohorts and signals. The application describes data and assumptions in **Data & model**.

The private replay supports eight HQ ZIP anchors, user-selected district assignments, triggers, hierarchy and inferred buyer roles. The [ZoomInfo runbook](docs/zoominfo.md) covers both the standalone REST path and the verified multi-company MCP import. Run `npm run demo:zoominfo` on a compiled local snapshot to reproduce the controlled decision checks.

## Project docs

- [Product vision and competitive research](docs/product.md)
- [Architecture and model](docs/architecture.md)
- [Strategist and challenge links](docs/strategist.md)
- [Founder planning, CRM calibration, and dinner economics](docs/planning.md)
- [Data inventory](docs/data-sources.md)
- [ZoomInfo integration](docs/zoominfo.md)
- [Credit usage](docs/credits.md)
- [Roadmap and demo](docs/roadmap.md)
- [Contest walkthrough and recording script](docs/contest-demo.md)
- [Launch quality audit](docs/launch-audit.md)
