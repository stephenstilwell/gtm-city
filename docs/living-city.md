# The Living City

[Open the public scenario](https://stephenstilwell.github.io/gtm-city/?living=1), then choose **Open intelligence desk**. The public city uses fictional companies, bulletins, and buyer-role clues. New bulletins arrive on days 1, 8, 15, and 22. Advancing commits earlier campaigns and shifts the available launch windows. The launch replay samples the schedule under the selected assumptions.

## Play the decision

1. Select an offer and scout a district. Company sector and size provide a free qualification pass. The wire shows dated development categories before any research spend.
2. Spend two of six simulated points to investigate timing, or three to check buying roles, known ownership and technology coverage. **Start a new run** resets the research and schedule for the current scenario.
3. **Compare next campaign** scores every feasible single additional campaign and wave using firmographics and known groups, then repeats it using the investigations. Both searches keep the current schedule, cohort, capital, capacity, and calendar. Each winning move is evaluated in both models. Outcomes can be **Intelligence changed the move**, **Same move still leads**, or **More evidence needed**. These verdicts describe the model and the available evidence.

For the public walkthrough, compare before investigating. Then select **Commercial systems rollout → Midtown West**, investigate the day-one partnership, and compare again. For a confirmation example, start a fresh run with **Risk and integration controls** and investigate the FiDi ownership change. For an irrelevant signal, use the Midtown partnership with **Infrastructure reliability**. All decisions come from the same scoring functions.

## Evidence and model rules

- Sandbox points stay separate from provider credit balances. The desk reads the selected snapshot without paid requests.
- The account counts and timing come from the analysis cohort. Private dated records are already historical at the start of the simulation. Advancing plays out a campaign calendar relative to the capture. It never generates a claim of new real-world news.
- Signals become usable on the later of the bulletin date and investigation date. Explicit offer-to-category rules control eligibility. Published dates, reported sources, and the inferred relevance question remain visible. The scenario uses decaying, bounded conversion assumptions. A buyer-role hint applies from the date it was learned. Known ownership groups stay in both comparisons to keep the buying-group count consistent.
- A captured funding record says something about capitalization. Supplier fit and available budget still require validation. An acquisition may open an integration review. Contraction and unmatched intent produce questions with no response boost. General news and undated analyst narratives stay outside the timing model.
- Company Search filtered by a resolved technology product can support a technical discovery question. The match describes a footprint at capture. A change announcement needs its own dated evidence. A technology tag never changes response probability.
- Buyer-role hints are inferred from professional titles. Preview gaps remain unknown. A role hint can inform dinner ordering. Budget ownership, sponsor access, and consent remain operator checks.

## Authorized MCP replay

Use the official ZoomInfo MCP plugin or a compatible Streamable HTTP client with browser OAuth. Authorize the tenant through the provider. This route uses the authenticated MCP client and requires no standalone REST token. Keep captures under `.local/` and use fields permitted by your agreement. [ZoomInfo MCP setup](https://docs.gtm.ai/docs/connect-to-zoominfo-mcp).

1. **Qualify the segment.** Use `lookup` for industry, metro, and product IDs. Preview `search_companies` with HQ scope, one exact ZIP, `redeem: false`, and a small page. Enrich only the selected IDs to verify returned HQ ZIP, headcount, industry, recent funding date, and available parent IDs. Use an operator-approved account list or the bounded scope in the [ZoomInfo runbook](zoominfo.md).
2. **Check why now.** Run `search_scoops` with dates, type, and location. For an already-qualified ID, use a narrowly scoped `enrich_company_signals` call when coverage matters. Preserve the event type, original publication date, and company ID. Corroborate important developments against dated primary sources before acting.
3. **Check the buying path.** Preview `search_contacts` with a small group of company IDs and relevant seniority. Keep company ID and title for role inference. Recommendations suggest roles to verify. Similar companies can seed a second, independent qualification pass. A technology capture contains a permitted `family` code and the filtered `data` rows. Supported families are `warehouse`, `crm`, `security`, and `cloud`.
4. **Escalate an open question.** In the private desk, download the research brief. Resolve the alias through `.local/guest-index.json`. When an unresolved question could change the campaign, run one `account_research` or `contact_research` in the authorized client. Ask for independently checkable facts, conflicting evidence, and a concrete next check. Keep generated prose and named contacts outside the snapshot.

```sh
npm run data:zoominfo -- --hq --mcp .local/companies.json --scoops .local/scoops.json --signals .local/signals.json --contacts .local/roles.json --technology .local/technology.json --guest-index
npm run demo:living -- --private
npm run dev -- --private
```

Repeat capture flags for additional files and omit optional flags when inputs are unavailable. Open `http://127.0.0.1:4173/?private&living=1` for the local desk. The comparison script evaluates a fixed set of sector and offer pairs and reports every result class, including cohorts with no covered events. The public script defaults to fictional data. Private output stays local until display rights are confirmed. The private game plan and points stay in the tab. The public challenge saves its state in browser storage.

The expansion run qualified up to four preview rows per ZIP with 20–3,000 employees and primary-industry filters. Use Lookup to confirm the codes before reproducing the sample. Choose recent, dated records with recognized business categories and reject ZIPs outside the playable map after enrichment.

| HQ ZIP | Industry filters |
| --- | --- |
| `11249` Williamsburg | `retail`, `software`, `bizservice`, `healthservices` |
| `10012` SoHo | `retail`, `healthservices`, `software.health` |
| `11101` Long Island City | `healthservices`, `retail`, `bizservice` |
| `11217` Atlantic Terminal | `healthservices`, `software.health`, `retail` |

For technology, use Lookup on the vendor followed by its product IDs. Run the positive technology filter against the qualified company IDs. Save just the `id` values as `data` rows under a supported `family`. Date media by its original publication where supplied. In the verification run, the capped Scoop previews covered funding and ownership, leadership and expansion, and partnership, product launch, and project categories. The selection considered at most eight signal-first candidates for HQ verification. Run paid enrichment only within the agreed budget. [ZoomInfo search and tool credits](https://docs.gtm.ai/docs/available-mcp-tools).

No balance surfaced through the available MCP tools. The published usage API requires a separately authorized bearer token and documents API usage and limits. Treat the tenant dashboard as the source for contest credit balances. Standard App credentials, Test API Access, and reviewed Partner OAuth remain separate paths. [Usage API](https://docs.gtm.ai/reference/userinterface_userusage), [Test API Access](https://docs.gtm.ai/docs/test-api-access), [Partner App](https://docs.gtm.ai/docs/partner-app).
