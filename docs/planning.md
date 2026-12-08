# Founder planning

Choose **My launch plan**. Describe the offer, buyer, objective, launch date, budget, contract value, and qualified pipeline target. Set a hard limit on team launches in each of the four waves. Replace default channel costs with written quotes or all-in estimates and set buyer seats after accounting for hosts. If a co-host requires a known role before seating, select **Require buyer-role evidence for dinner seats** under campaign costs. The brief, planned moves, and model settings are saved in this browser. Imported account and outcomes data last for the current tab session. Founder plans have no public challenge link.

## Build the account cohort

Open **Account cohort** to import first-party data or download the ZoomInfo cohort request. Start with one priority segment. Check district coverage and eligibility on the map before running Strategist. Empty cohorts start at zero.

### First-party CSV

```csv
district,account_key,sector,size,group_key,trigger,age_days,role
flatiron,A101,software,mid,G08,expansion,12,economic
flatiron,A102,finance,small,,,,technical
fidi,A103,finance,large,,leadership,20,economic
```

| Field | Accepted values |
| --- | --- |
| `district` | `midtown`, `hudson`, `flatiron`, `fidi`, `dumbo`, `lic`, `soho`, `downtown`, `williamsburg` |
| `account_key` | Opaque account identifier, up to 42 letters, numbers, underscores, or hyphens |
| `sector` | `software`, `finance`, `enterprise`, `health`, `retail`, `other` |
| `size` | `small` (under 100), `mid` (100–499), `large` (500+), `unknown` |
| `group_key` | Optional parent group using the same key format |
| `trigger` | Optional `intent`, `expansion`, `leadership`, `partnership`, `launch`, `funding`, `acquisition`, `project`, `hiring`, or `contraction` |
| `age_days` | Signal age at launch, 0–365. The model uses signals up to 90 days old. |
| `role` | Optional `economic`, `technical`, `operator`, or `partner` |

Keep names, emails, and phone numbers out of the import. Repeated keys can span districts with identical attributes. File rows are limited to 700. The browser replaces keys with session aliases. Retain your original key list separately when you need to identify a seat after exporting.

### Authorized ZoomInfo workflow

1. Download the cohort request. It carries the founder’s criteria, nine HQ ZIP anchors, suggested filters, and a four-row per-district cap. Resolve ambiguous industry labels in Lookup. Estimate coverage with non-redeemed Company Search before requesting exact HQ ZIP and company details. Review available credits and capture only the fields you need.
2. Build the verified ZIP-based snapshot using the [ZoomInfo runbook](zoominfo.md). Enrich selected IDs with parent fields where available. Use a targeted Search Scoops or Company Signals request for relevant trigger types and confirm the relevance of actual records before using them in planning. Verified ZIPs describe headquarters locations. They do not establish where a decision-maker works.
3. Optionally capture a small, non-redeemed `search_contacts` preview for those IDs, requesting job title and company ID. Minimize the local file to `attributes.company.id` (or `attributes.zoominfoCompanyId`) and `attributes.jobTitle`. The importer infers broad role buckets by title text and stores those buckets only. Role coverage describes the preview sample, and authority needs confirmation. A missing bucket can reflect limited sampling. `get_recommended_contacts` and `find_similar_companies` were also exercised as possible ways to review buying roles and expand a cohort.
4. Run the private preview, then choose **Use local ZoomInfo snapshot** in the founder cohort dialog. Trigger ages advance from the snapshot date to a future launch date. A snapshot captured later than a proposed launch is suitable for rehearsal only. Role, firmographic, and ownership data remain as captured.

```sh
npm run data:zoominfo -- --hq --mcp .local/companies.json --signals .local/signals.json --scoops .local/scoops.json --contacts .local/roles.json --guest-index
npm run dev -- --private
```

Omit optional signal, Scoop, or contact arguments if you have no corresponding file. `--guest-index` creates an optional local organizer index of account aliases, company names, and domains. It is Git-ignored and never served. Resolve only the accounts indicated by the invitation brief within your authorized workflow. Review the applicable license before retaining or displaying provider records, including in a demo recording.

## Campaign economics and historical outcomes

The Founder’s Table budgets **$4,200** for a 14-seat room with 12 buyer seats and two hosts, with a hard cap of two campaign launches per wave. Hawksmoor’s New York venue publishes a capacity of 14 for Lord Bronx and advertises a $2,500 food and beverage minimum in its brochure. The scenario adds a $1,700 assumed allowance for service, tax, and logistics. Obtain a current, all-in quote and validate attendance before committing. King publishes an alternative NYC group-dining layout for comparing room sizes. [Hawksmoor private dining](https://thehawksmoor.com/us/locations/new-york/private-dining/), [Hawksmoor event brochure](https://thehawksmoor.com/us/wp-content/uploads/sites/2/PDR-NYC-brochure-091124.pdf#page=14), [King group dining](https://kingrestaurant.nyc/group-dining).

Set the campaign success metric before the launch. For a dinner, review seats by target-account fit and buyer role, assign follow-up owners, and record qualified discovery meetings held plus actual spend. The application uses synthetic scenarios by default and exposes estimated conversion separately from imported results. Event measurement guides informed the operating checklist. [Cvent event measurement](https://www.cvent.com/en/blog/events/experiential-marketing-metrics).

Open **CRM outcomes** to paste or upload aggregate channel cohorts. Use comparable periods and count a distinct account once per channel. Up to 500 rows are accepted. The importer sums repeated channel rows, so they should represent disjoint sets within the channel. Cross-channel attribution belongs in the source CRM.

```csv
channel,accounts_reached,qualified_opportunities,closed_won,spend_usd
dinner,60,8,2,12600
sprint,90,6,1,5000
```

Channels are `subway`, `partner`, `dinner`, and `sprint`. Reported qualified-rate bounds use the Wilson 95% interval for a binomial proportion. The suggested channel multiplier is `(qualified + 30 × cold rate) / (reached + 30) / cold rate / overall multiplier`, expressed as a percentage and capped at 250%. Applying it explicitly updates the channel setting. The prior weight and conversion mapping are modeling assumptions. Small samples, concurrent channels, sales cycles, and selection effects can limit transferability. Closed-won counts and past spend stay in the observed evidence section. [NIST proportion intervals](https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm).

## Compare evidence and adapt the schedule

| Evidence Lab case | Changed input |
| --- | --- |
| Open the firmographic gate | All sectors and size bands can consume capacity. Qualified pipeline keeps the original target cohort. |
| Treat subsidiaries separately | Each company counts as a buyer and can take an independent dinner seat. Review the size and direction of the apparent change. |
| Remove signal response lift | Keep the cohort and ordering. Replace response lift from signals with the cold rate. |
| Use an unranked account order | Keep the cohort and response model. Replace prioritization with a stable neutral order. |

The lab holds the campaign schedule, pricing, and qualified target fixed. The differences can overlap. They quantify model sensitivity and should not be summed or read as measured ZoomInfo ROI.

Add a custom calendar window for an audience opportunity or competitive conflict. The competing-event scenario applies a 35% response reduction at full overlap for the matching district and sector. Confirm the real overlap before using this assumption. Move the playhead, choose **Replan after day …** in Strategist, and compare future moves while campaigns already launched stay committed. The playbook records planned launch dates, costs, source evidence, stress tests, and review checkpoints.
