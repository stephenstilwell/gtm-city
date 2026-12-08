# ZoomInfo integration

GTM City consumes ZoomInfo company and signal evidence in the private mode. Codex’s connected ZoomInfo app supplies an authenticated MCP session for ingest during development. A standalone Standard App uses its own ZoomInfo client credentials and API permissions. [MCP authorization](https://docs.gtm.ai/docs/connect-to-zoominfo-mcp), [Standard App](https://docs.gtm.ai/docs/standard-app), [client credentials](https://docs.gtm.ai/docs/client-credentials-flow).

The [v0.8 Commercial Brief](commercial-brief.md) joins dated funding and hiring, Scoops, account hierarchy, contact-title role coverage, and positive technology evidence into launch decisions. It documents the tested authenticated path, hosted OAuth requirements, unresolved intent entitlement, and the post-contest permissions questions. The inventory below records earlier capture iterations.

## Capability inventory

| MCP capabilities inspected | Potential role |
| --- | --- |
| Company search and enrichment, company hierarchy, technographic filters | Build an ICP cohort, attach verified office context and decide whether subsidiaries represent separate buying groups. The slice uses exact-domain search and manual assignments. |
| Lookup, Search Intent, Search Scoops, Company Signals | Identify account-level activity and separate timing from firmographic fit. The slice consumes Company Signals when present. |
| Contact search, enrichment, recommended contacts | Free preview tested for three sampled companies. The importer retains inferred role buckets that affect dinner prioritization. Recommended contacts returned three suggestions for one account and stays an operator-side review tool. |
| Similar companies, audiences and GTM context | A four-company lookalike check returned four candidates. Exact HQ geography and ICP fit need independent checks before promoting a lookalike into a district cohort. |
| Engagement data, account research and conversation intelligence | Calibrate outcomes using an authorized tenant’s engagement history in a later iteration. The slice uses no AI-credit tools. |

### Living City capability evaluation

| Capability | What was checked | Where it fits |
| --- | --- | --- |
| Company Search and Enrich | Bounded company previews in four ZIPs, followed by exact HQ, industry, funding date, and hierarchy verification. Added Williamsburg and broader retail and healthcare coverage. | Firmographic qualification and known buying-group deduplication. |
| Search Scoops and Company Signals | Three metro-scoped Scoop previews and one already-enriched account’s signal capture. Metro previews returned ownership and funding categories. Only exact cohort matches qualified for ingest. The account-level request returned Scoop and news records. | Dated wire and provider provenance. Unsupported news categories stay outside timing. |
| Intent taxonomy | Targeted and default Lookup yielded no usable topic. The account signal bundle supplied zero intent records. | Coverage is unverified. Topic-to-offer relevance precedes any use of intent in timing. |
| Technographics | Resolved data warehouse vendor and products, then ran a positive product filter over bounded, qualified company IDs. | A discovery question. A positive result describes the captured footprint. |
| Contact previews and recommendations | Non-redeemed executive titles for role coverage. A bounded recommendation set yielded three candidates on one account. | Role inference and operator-led qualification. Buying authority remains open. |
| Similar companies | Four candidates returned under same-country, industry, and size constraints. | Candidate generation followed by exact geography and offer qualification. |
| Account Research | One offer-specific AI Action. It organized research questions and included source links, with no explicit dated facts suitable for automatic ingestion. | Drafting a human validation checklist. Corroborate dates before changing timing. |
| Contact Research | One offer-specific evaluation on a recommended candidate. The response covered relevant role categories, with authority still unconfirmed. | Evaluate an open buying-committee question after free previews. |

The private v0.6 replay covers nine ZIP anchors and retains aliased company membership and normalized facts. Private coverage counts, AI prose, raw capture files, and detailed comparison results stay outside the repository. [Reproduce the Living City capture](living-city.md).

A follow-up lookup verified that vendor names and funding taxonomy can seed a narrower provider-side cohort. Product lookups require a vendor or category filter. Three example intent lookups returned no topics for this session, so those keywords were kept out of live intent claims. A bounded enrichment of four previously captured companies supplied a nonzero parent reference on one of them. Where populated, `ultimateParentId` or `parentId` is converted to a local group alias. Cross-subsidiary campaigns can still address both companies, while the replay and optimizer count one possible opportunity for a known group. [ZoomInfo MCP capabilities](https://docs.gtm.ai/docs/available-mcp-tools), [ZoomInfo Search Intent](https://docs.gtm.ai/reference/searchinterface_searchintent).

A non-redeemed ZIP preview returned limited location fields. The geographic workflow checks the returned HQ ZIP explicitly before assigning a district. It treats each ZIP as a planning anchor and the results as a bounded sample. Neighborhood-level coverage needs verified office addresses and a separate sampling design.

## Reproduce the geographic replay

1. Run ZoomInfo MCP Lookup for industries and metro regions. The verification run resolved `software`, `bizservice.techconsulting`, and NYC metro ID `usa.newyork.newyork`.
2. Run Search Companies with HQ location, New York state, NYC metro, 20–1,500 employees, and the resolved industries. Repeat for ZIPs 10036, 10001, 10010, 10038, 11201 and 11101, using four rows per ZIP with `redeem: true`. Request `zipCode`, `primaryIndustryCode`, `employeeCount` and `website`. Review credit usage before redeeming. Save the company response envelopes as a JSON array under `.local/`.
3. Run Search Scoops with your selected trigger types, dates, and the resolved metro and industries. The verification run requested partnerships, product launches, relocation or expansion, and executive moves from October 1, 2026, with a page cap of 18. Save the Scoops response privately. To include signal-first candidates, verify HQ ZIP by company ID via Enrich Companies and append those response envelopes to the company input. You can also add the Company Signals response for a bounded set of selected IDs.
4. Import and replay.

```sh
npm run data:zoominfo -- --hq --mcp .local/nyc-companies.json --signals .local/nyc-signals.json --scoops .local/nyc-scoops.json
npm run dev -- --private
```

The importer recognizes Search Companies and Enrich Companies envelopes and optional Company Signals and Search Scoops responses. It joins by provider company ID, accepts only mapped ZIPs, then keeps broad sector, size band, normalized trigger age and kind, and a local account alias. Unsupported Scoops and dates outside the 90-day window are discarded. A missing trigger can mean incomplete coverage. The original verification run imported 27 accounts with five recognized recent triggers. In the simulator, a target-profile filter changes the eligible cohort and the signal-blind comparison isolates how trigger evidence contributes to the same campaign plan.

## Expand the authorized cohort

The v0.5 verification added SoHo (`10012`) and the Atlantic Terminal corridor (`11217`) and increased finance and business services coverage in two existing anchors. The complete local replay has 39 matched companies and eight with at least one inferred buyer role. The filter windows produce a small, nonrepresentative sample.

1. Use Lookup to confirm `finance`, `software.finance`, `bizservice`, `software`, state `usa.newyork`, and metro `usa.newyork.newyork`.
2. Use non-redeemed Company Search with HQ scope, 20–2,000 employees, primary industries, three rows per ZIP, and active companies. For `10012` use finance, financial software, and business services. For `11217` use business services, software, and finance. For `10038` use finance and financial software. For `10001` add business services to those two.
3. Enrich only the selected IDs in batches of up to ten. Request names and websites for the optional private index, exact HQ ZIP, primary industry code, employee count, and available parent fields. Exclude any out-of-ZIP results. Save the minimized official data shape locally.
4. Request non-redeemed contact previews in small company-ID groups with C-level or VP-level seniority. Capture only the company ID and job title. Classify the title into a broad role and retain the derived role in the private snapshot. Missing role evidence can reflect the sample or classifier coverage.

```sh
npm run data:zoominfo -- --hq --mcp .local/nyc-companies.json --mcp .local/expansion.json --signals .local/nyc-signals.json --scoops .local/nyc-scoops.json --contacts .local/roles.json --guest-index
npm run demo:zoominfo
```

Repeat `--mcp` and `--contacts` to join additional authorized captures. Omit optional inputs when you lack that evidence. The local decision check reports whether the signal-sensitive plan differs and how a host requirement for a known budget-owner role changes the recommended dinner schedule. [Decision check and recording script](contest-demo.md).

## Prepare a cohort

Create `.local/cohort.json` with user-selected domains and district assignments. Assignments express where you intend to work the account or have verified a relevant office. Use 1–30 rows per import. Supported IDs are `midtown`, `hudson`, `flatiron`, `fidi`, `dumbo`, `lic`, `soho`, `downtown`, and `williamsburg`.

```json
{
  "accounts": [
    { "domain": "example.com", "district": "flatiron" }
  ]
}
```

## Option A · Standard App OAuth

1. In GTM.ai Developer, or in the ZoomInfo Developer Portal, create a Standard App for the authorized tenant.
2. Enable the client credentials grant, select the integration user, and grant the `api:data:company` scope. Confirm the tenant is entitled to the API.
3. Copy `.env.example` to `.env` and set the app ID and secret in that local file or via your secret manager.
4. Run `npm run data:zoominfo -- --cohort .local/cohort.json`.

The importer exchanges credentials once and calls Search Companies for each unique supplied domain. It skips ambiguous and missing matches. The request path and JSON:API body follow published docs. The workspace has no Standard App client ID, secret or local credential file, so authenticated REST was verified with a stub only. For a one-off live check, the tenant operator can issue a temporary token through ZoomInfo Test API Access and validate the Company Search endpoint in the reference console. Credentials stored by the Codex plugin are scoped to that client. Direct REST intent calls additionally require the Intent SKU and the `api:data:intent` scope. [Search Companies reference](https://docs.gtm.ai/reference/searchinterface_searchcompany), [OAuth scopes](https://docs.gtm.ai/docs/zoominfo-oauth-scopes), [Test API Access](https://docs.gtm.ai/docs/test-api-access), [Search Intent reference](https://docs.gtm.ai/reference/searchinterface_searchintent).

## Option B · Connected MCP

1. In your authorized MCP client, call `search_companies` by `companyWebsite` with `pageSize: 10` and `redeem: false` for your selected domains.
2. Save the response JSON with a top-level `data` array in `.local/companies.json`. An array of those responses or Codex text response wrappers is accepted.
3. Optionally call `enrich_company_signals` for a small, credit-reviewed list of matched company IDs. Save the response containing a top-level `results` array in `.local/signals.json`. This optional signal file also works with Option A.
4. Run `npm run data:zoominfo -- --cohort .local/cohort.json --mcp .local/companies.json --signals .local/signals.json`. Omit `--signals` if you only have company results.

The MCP route was exercised against live company search, company enrichment, Company Signals, Search Scoops, and a 25-row non-redeemed contact preview. The local export assigns broad role buckets to two of the 27 companies. The preview supplies evidence for seat research. Buying authority, topical relevance, and current relationships need human review. See the [founder workflow](planning.md) for the optional role input and organizer index.

## Shortest standalone access check

Issue a temporary token with Company Search access in the authorized tenant’s Test API Access. Set `ZOOMINFO_ACCESS_TOKEN` in an ignored `.env`, then call a single free exact-domain search. The same command supports Standard App credentials. Successful authentication can return zero matches. The command prints only the returned count and a failure reports the HTTP status, without the response body.

```sh
npm run data:zoominfo -- --auth-check example.com
```

The CLI alternative documented by ZoomInfo uses customer sign-in via browser OAuth and provides a supported capture client without an application secret. The CLI and this repository’s REST client use separate authorization flows. This workspace has no issued test token or app credentials. Live testing covered the connected MCP and local replay. Tests for the direct REST requests use stub responses. For customer-facing authorization, the documented path is a reviewed Partner App with user consent and PKCE behind a licensed backend. [Test API Access](https://docs.gtm.ai/docs/test-api-access), [ZoomInfo CLI](https://docs.gtm.ai/docs/zoominfo-cli), [Partner App](https://docs.gtm.ai/docs/partner-app).

## Play the private replay

Run `npm run dev -- --private` and open http://127.0.0.1:4173/?private. The **Data & model** panel toggles back to demo mode. The URL works on your machine. Deploy the static `public/` directory for the public audience.

Private responses, snapshots, and credentials live outside the public directory and are Git-ignored. Retention and display are subject to the tenant’s agreement and contest terms. Use explicitly approved fields and permissions before any public display of private results, including in video. A multi-tenant commercial application would require the appropriate partner agreement, per-tenant entitlement checks, and Authorization Code Flow with PKCE. [Standard and Partner app overview](https://docs.gtm.ai/docs/overview).
