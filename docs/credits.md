# Credit ledger

Participant-provided opening limits are **2,500 data credits** and **5,000 AI credits**. Search requests can count toward separate rate limits. The provider’s account usage screen is authoritative for billed totals.

| Date | Surface | Action | Observed usage information |
| --- | --- | --- | --- |
| 2026-12-07 | ZoomInfo MCP | Search Companies, two rows, ZIP scope, redeem false | Non-redeemed preview, no documented data credit charge. One request. |
| 2026-12-07 | ZoomInfo MCP | Lookup one intent keyword | Zero results. One request. Lookup is documented as free. |
| 2026-12-07 | ZoomInfo MCP | Search Companies, one exact domain, redeem false | Non-redeemed preview, no documented data credit charge. One request. |
| 2026-12-07 | ZoomInfo MCP | Read GTM context | One read. No AI-generating tool invoked. |
| 2026-12-07 | ZoomInfo MCP | One company, Scoop-only signal enrichment | One company submitted, 30 signal records returned. A per-company credit may apply depending on account history and entitlement. The response supplied no billed-credit total. |
| 2026-12-07 | Local | Import captured MCP data, simulator, tests | Zero additional ZoomInfo requests. |

Search before enriching. Run narrow account-level checks. The REST command makes one OAuth exchange and up to 30 company search requests, with no paid enrichment and no automatic retry. The public app makes zero ZoomInfo or AI calls.

Track any additional runs by date, surface, feature, request count, redeemed company count, returned signal records, documented charge, and provider-confirmed credit delta. [ZoomInfo company search usage](https://docs.gtm.ai/reference/searchinterface_searchcompany).
