# ZoomInfo integration

GTM City consumes ZoomInfo company and signal evidence in the private mode. Codex’s connected ZoomInfo app supplies an authenticated MCP session for ingest during development. A standalone Standard App uses its own ZoomInfo client credentials and API permissions. [MCP authorization](https://docs.gtm.ai/docs/connect-to-zoominfo-mcp), [Standard App](https://docs.gtm.ai/docs/standard-app), [client credentials](https://docs.gtm.ai/docs/client-credentials-flow).

## Capability inventory

| MCP capabilities inspected | Potential role |
| --- | --- |
| Company search and enrichment, company hierarchy, technographic filters | Build an ICP cohort, attach verified office context and decide whether subsidiaries represent separate buying groups. The slice uses exact-domain search and manual assignments. |
| Lookup, Search Intent, Search Scoops, Company Signals | Identify account-level activity and separate timing from firmographic fit. The slice consumes Company Signals when present. |
| Contact search, enrichment, recommended contacts | Validate whether a pursued account has a plausible buying committee without exporting direct contact details. |
| Similar companies, audiences and GTM context | Start from a known segment or customer set, build a second cohort, and test whether a launch plan travels to another market. |
| Engagement data, account research and conversation intelligence | Calibrate outcomes using an authorized tenant’s engagement history in a later iteration. The slice uses no AI-credit tools. |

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

The importer recognizes Search Companies and Enrich Companies envelopes and optional Company Signals and Search Scoops responses. It joins by provider company ID, accepts only ZIPs assigned to the six anchors, then keeps broad sector, size band, normalized trigger age and kind, and a local account alias. Unsupported Scoops and dates outside the 90-day window are discarded. A missing trigger can mean incomplete coverage. The verification run imported **27 accounts**, with **five recognized recent triggers**. In the simulator, a target-profile filter changes the eligible cohort and the signal-blind comparison isolates how trigger evidence contributes to the same campaign plan.

## Prepare a cohort

Create `.local/cohort.json` with user-selected domains and district assignments. Assignments express where you intend to work the account or have verified a relevant office. Use 1–30 rows per import. Supported IDs are `midtown`, `hudson`, `flatiron`, `fidi`, `dumbo`, and `lic`.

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

The MCP route was exercised against live company search, company enrichment, Company Signals and Search Scoops. The resulting local snapshot was used in the browser verifier. The selected trigger type represents a planning hypothesis. Specific signals still need human review for relevance to an offer.

## Play the private replay

Run `npm run dev -- --private` and open http://127.0.0.1:4173/?private. The **Data & model** panel toggles back to demo mode. The URL works on your machine. Deploy the static `public/` directory for the public audience.

Private responses, snapshots, and credentials live outside the public directory and are Git-ignored. Retention and display are subject to the tenant’s agreement and contest terms. Use explicitly approved fields and permissions before any public display of private results, including in video. A multi-tenant commercial application would require the appropriate partner agreement, per-tenant entitlement checks, and Authorization Code Flow with PKCE. [Standard and Partner app overview](https://docs.gtm.ai/docs/overview).
