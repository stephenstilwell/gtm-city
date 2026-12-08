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
| 2026-12-07 | ZoomInfo MCP | Lookup software industries, NYC metro, NY state, and Partnership | One free lookup request. |
| 2026-12-07 | ZoomInfo MCP | Six exact-ZIP company searches, four redeemed records each | 24 returned company records. One rate-limited request was retried. At most 24 company data credits on these responses, depending on management history. |
| 2026-12-07 | ZoomInfo MCP | Company Signals, Scoop-only | Six companies submitted, 24 signal records returned. At most six per-company data credits on this check. |
| 2026-12-07 | ZoomInfo MCP | Search Scoops, NYC software and IT services | 18 returned records, no documented data credit charge. |
| 2026-12-07 | ZoomInfo MCP | Enrich eight Scoop-first companies for HQ ZIP proof | Eight returned companies. At most eight company data credits. Five candidates fell outside the six supported ZIPs. |
| 2026-12-07 | Local | Replay 27 unique company matches across the six district anchors | Five matched companies have a recognized recent trigger. No additional provider requests. |
| 2026-12-07 | ZoomInfo MCP | Bounded intent-topic and technographic/funding lookups | No data credits. Intent lookups returned zero matches. One product lookup required a vendor/category and was followed by a successful vendor and funding taxonomy lookup. |
| 2026-12-07 | ZoomInfo MCP | Refresh four previously captured companies with parent and firmographic fields | Four companies returned, one with a populated parent reference. Up to four data credits depending on management history. No AI-credit tools invoked. |
| 2026-12-07 | Local and public app | Strategy search, playbook preparation, and challenge sharing | Zero ZoomInfo or AI requests. |
| 2026-12-07 | ZoomInfo MCP | Role lookup and 25-row non-redeemed contact preview for three known company IDs | One lookup and one preview. No documented data credit charge. Two accounts matched the supported title-to-role buckets in the compiled cohort. |
| 2026-12-07 | ZoomInfo MCP | Recommended contacts for one account and lookalike search for one seed | Three recommendations and four company suggestions. No documented data or AI credit charge for these preview calls. No contact enrichment, signal refresh, or commercial records added to the public demo. |
| 2026-12-07 | ZoomInfo MCP | Two taxonomy lookups and four non-redeemed company previews for SoHo, Downtown Brooklyn, FiDi and Hudson Yards | 12 preview rows. These calls have no documented credit charge. |
| 2026-12-07 | ZoomInfo MCP | Exact HQ and hierarchy verification on 12 selected companies | Two batches of six and one structured-capture retry of the same IDs. All 12 matched their requested ZIP. Up to one credit per newly managed company. Billing for this capture is unconfirmed. |
| 2026-12-07 | ZoomInfo MCP | Four successful non-redeemed executive contact previews, after rejected job-function filter attempts | 53 preview rows for nine companies. Retained title-derived role buckets only in the compiled cohort. Eight accounts have role evidence across the combined sample. No contact enrichment or AI-action calls. |
| 2026-12-07 | Local | Eight-district replay and decision check | Zero additional provider requests. |

Search before enriching. Run narrow account-level checks. The REST command makes one OAuth exchange and up to 30 company search requests, with no paid enrichment and no automatic retry. The public app makes zero ZoomInfo or AI calls.

Track any additional runs by date, surface, feature, request count, redeemed company count, returned signal records, documented charge, and provider-confirmed credit delta. [ZoomInfo company search usage](https://docs.gtm.ai/reference/searchinterface_searchcompany).
