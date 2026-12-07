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

A ZIP-based company preview returned a large count and limited location fields. Exact-domain matching with operator-provided district assignments produces inspectable inputs for the first scenario. Neighborhood-level coverage will need richer office addresses and verification.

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

The importer exchanges credentials once and calls Search Companies for each unique supplied domain. It skips ambiguous and missing matches. The request path and JSON:API body follow published docs. Live standalone credentials have yet to be configured for this workspace. The automated suite covers the request contract with a stub provider. [Search Companies reference](https://docs.gtm.ai/reference/searchinterface_searchcompany), [OAuth scopes](https://docs.gtm.ai/docs/zoominfo-oauth-scopes).

## Option B · Connected MCP

1. In your authorized MCP client, call `search_companies` by `companyWebsite` with `pageSize: 10` and `redeem: false` for your selected domains.
2. Save the response JSON with a top-level `data` array in `.local/companies.json`. An array of those responses or Codex text response wrappers is accepted.
3. Optionally call `enrich_company_signals` for a small, credit-reviewed list of matched company IDs. Save the response containing a top-level `results` array in `.local/signals.json`. This optional signal file also works with Option A.
4. Run `npm run data:zoominfo -- --cohort .local/cohort.json --mcp .local/companies.json --signals .local/signals.json`. Omit `--signals` if you only have company results.

The MCP route was exercised against live ZoomInfo company search and a company Scoop response. The resulting local snapshot was used in the browser verifier. The import keeps the presence and type of recent signals. Recent company news or a Scoop may still require subject-matter review for relevance.

## Play the private replay

Run `npm run dev -- --private` and open http://127.0.0.1:4173/?private. The **Data & model** panel toggles back to demo mode. The URL works on your machine. Deploy the static `public/` directory for the public audience.

Private responses, snapshots, and credentials live outside the public directory and are Git-ignored. Retention and display are subject to the tenant’s agreement and contest terms. Use explicitly approved fields and permissions before any public display of private results, including in video. A multi-tenant commercial application would require the appropriate partner agreement, per-tenant entitlement checks, and Authorization Code Flow with PKCE. [Standard and Partner app overview](https://docs.gtm.ai/docs/overview).
