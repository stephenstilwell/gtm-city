# The Founder Run

[Start a Founder Run](https://stephenstilwell.github.io/gtm-city/founder-run.html). Pick an offer and a sector. Launch with $25,000, no customers, and four weeks to win two customers and end with $5,000 in cash.

## Four weeks in the city

| Week | Decision |
| --- | --- |
| Get in the room | Put the first campaign around Builders’ Week. Compare an $8,000 subway placement, a partner pop-up, or a narrower account sprint. |
| Turn interest into deals | Use one of your two actions to work the pipeline or spend it on a new campaign. The Flatiron roundtable creates a reason to convene buyers. A competing summit changes the FiDi timing. |
| Collect the first checks | See which signed contracts convert to available cash. Scout the Brooklyn operations forum or protect cash while invoices are pending. |
| Reinvest or protect cash | Decide how to use the final two actions, then review qualified pipeline, bookings, collections, and closing cash. |

The **Intelligence desk** uses the Living City wire and one pool of six research points. Spending on a dated trigger can change the most useful placement. Researching a buying path can change follow-up order. In the pipeline view, **Check buyer path** opens the account’s dossier, including for prospects met at an event outside their district. The **Strategist** compares this week’s affordable next move with and without the investigations. Its objective is marginal modeled qualified pipeline. The player decides how much follow-up and cash to reserve.

## Cash, time, and sales assumptions

- Each week reserves $2,000 for operations and gives the founder two actions. A campaign or a batch of up to three follow-ups uses one action. Campaign prices use the existing channel assumptions, including a $4,200 dinner and a $3,000 sprint.
- Campaigns use GTM City’s existing geography, qualification, event, timing, and buying-group rules. A seeded replay samples qualified opportunities. The same buying group can enter the pipeline once per run. Eligible opportunities become available for follow-up the next week.
- A follow-up batch works the highest modeled close chances first and breaks ties by opportunity age. The scenario starts at a 30% close chance. A relationship touch or a matching investigated buyer role each adds ten percentage points. These are scenario assumptions. A ZoomInfo role indicates a person to verify, and an installed technology suggests a discovery question.
- A simulated win books $36,000 of annual contract value. The first $9,000 invoice is collected at the following checkpoint. Closing cash equals opening cash, less overhead and campaign spend, plus collected invoices. Outstanding invoices cannot fund the current week. If closing cash cannot cover the next week’s overhead, the business runs out of runway. These terms make cash timing playable and are separate from real pricing and payment terms. [SBA guidance on business finances](https://www.sba.gov/counseling/manage-your-business/).
- Scene reports show sampled outcomes. The market panel and Strategist show modeled expectations. Payroll scale, financing, taxes, refunds, churn, and later collections are outside this scenario.

## Replay verification

In the public seed-17 walkthrough, pick Infrastructure reliability and All sectors. Run a Midtown partner pop-up in week one. Reserve a follow-up action in each subsequent week. Add a Flatiron dinner, a Downtown Brooklyn partner pop-up, and a FiDi sprint in weeks two through four. Week two signs two contracts and shows $0 in new collections. Week three collects $18,000 on those first invoices. The final report has five customers and $26,800 in cash. The browser smoke test executes the same sequence.

A fixed-policy check across seeds 17–56 used the same follow-up and weeks two through four for three Midtown openings. It measured the effect of changing just the opening campaign. The public fixture, pinned MTA snapshot, and game payment terms determine the figures.

| First campaign | Met both goals | Finished below at least one goal | Ran out of runway |
| --- | ---: | ---: | ---: |
| Subway takeover | 6 of 40 | 2 of 40 | 32 of 40 |
| Partner pop-up | 24 of 40 | 16 of 40 | 0 of 40 |
| Account sprint | 14 of 40 | 26 of 40 | 0 of 40 |

These are fixed plans and leave room for adaptation. For example, a founder with a signed contract and thin cash can defer a campaign while waiting for payment. Day-to-day decisions use the player’s own schedule and evidence.

## ZoomInfo and privacy

For the evidence-led start, open [Commercial Brief](https://stephenstilwell.github.io/gtm-city/founder-run.html?brief=1), or use `?private&brief=1` in the authorized loopback preview. The selected offer and evidence set the modeled price and first draft. Its separate public save tracks replay actions. [Commercial Brief workflow and assumptions](commercial-brief.md).

Use the authorized MCP capture workflow in [The Living City](living-city.md), then run `npm run dev -- --private` and open `http://127.0.0.1:4173/founder-run.html?private`. The run uses the snapshot’s verified HQ sample, dated categories, known company groups, inferred roles, and positive technology coverage. The research brief can frame an optional Account Research question about a specific follow-up slot. The browser sends no vendor requests.

One free taxonomy check resolved Partnership and Finance Executive job functions. This connection returned no buying-group taxonomy entries. Org Chart Enrich is a documented separately scoped option for a specific authorized company. The Founder Run uses existing role and group evidence, retaining uncertainty where the sample has gaps. [ZoomInfo scopes](https://docs.gtm.ai/docs/zoominfo-oauth-scopes), [Org Chart Enrich](https://docs.gtm.ai/reference/enrichinterface_enrichorgchart).

Public saves contain the offer, sector, seed, and player actions. The app rebuilds the cash and opportunity ledger from those actions. Private runs stay in the tab, and qualifications and research data stay outside the site artifact. **Planning studio** returns to the standalone tools and their separate data and saves.
