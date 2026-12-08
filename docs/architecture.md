# Architecture

## Runtime

The public app is native HTML, CSS and ES modules. Canvas draws simplified land, streets, MTA service lines and stations from local snapshots. The pitched projection draws extruded public building footprints with scaled roof heights. A cached Canvas layer holds the static geometry between camera changes. Colored district columns show the selected lens metric. HTML map markers, a district selector, and a daily replay slider handle interactions. The browser keeps campaign choices, target profile, assumptions and replay seed per challenge in local storage. The Field Guide uses temporary campaign state and the same simulation before restoring the workspace. The simulation is a pure function shared by the app and Node tests.

The public site runs from a static host with `public/` as the document root. The development server binds to loopback. With an explicit private flag it can read the pre-generated local snapshot. The public artifacts contain no private account data, API keys or live provider calls.

```text
NYC Planning + MTA -> public snapshot -> Canvas and transit evidence
ZoomInfo MCP/REST -> exact HQ ZIP or domain join -> de-identified local cohort
First-party account CSV -> session aliases -> eligible account cohort
Aggregate CRM CSV -> observed rates and intervals -> optional channel input
Scheduled campaigns + cohort + events + transit + assumptions -> daily replay
Daily replay + forecast distribution -> comparison and Markdown playbook
```

## Model

Each district is a planning anchor. The nearest station complex uses longitude scaled by 0.76 and a maximum distance of roughly 440 meters. The dataset supplies station entry estimates for one historical day. An exact HQ ZIP maps a company to a district anchor. The analysis applies to that cohort and its capture date.

Each channel has a scenario price, response delay, account capacity, and values for an account without a relevant trigger and with a brand-new trigger. A move can be used once per district. The plan accepts moves in list order up to the capital limit and any team wave limit, then evaluates them in chronological order. Waves start on day 1 plus the floor of the challenge duration times the wave index divided by four. A founder launch date turns those days into calendar dates and ages captured ZoomInfo signals through launch.

The model sorts eligible accounts by a decaying recent-trigger score and, for account sprints, by prior touches within 12 days. It applies the channel capacity limit after sorting. Subway rate scales with the square root of station entries divided by 45,000 and clamps to 0.55×–1.35×. A compatible event increases response effectiveness for a campaign that occurs in its window. A subway flight is modeled as six days and earns that effect in proportion to overlap. Selected events also draw a deterministic sample of eligible accounts from the other districts using a stated scenario guest-rate assumption. Sprints may follow those earlier contacts. These guests are modeled, including in private mode.

For an eligible account, the rate interpolates between base and recent-trigger rates. Readiness is `max(0, 1 - (ageDays + deploymentDay - 1) / 90)`. It multiplies by geographic context, event affinity, earlier-touch warmth, and user conversion settings as applicable. The resulting per-touch probability is clamped to 0–0.85 and applied on its response day. For an account with cumulative opportunity probability `P`, each new touch of rate `p` adds `(1-P)p`. This handles duplicate accounts across channels and districts. Multiplying the sum of unique-account probabilities by ACV gives expected pipeline.

A 32-bit seeded hash provides one uniform draw per buying group or company. When the private snapshot has a shared de-identified parent key, related companies can still be targeted separately and contribute to one opportunity pool. A replay records an opportunity when its cumulative probability passes the draw. Reseeding changes only the sampled path. The comparison computes a Poisson-binomial distribution across modeled independent buying groups. The displayed interval uses its 10th and 90th percentiles. Goal chance is the probability of enough opportunities to reach the goal at the entered ACV. The signal-blind control keeps the ICP cohort fixed and removes trigger effects from selection and response. [Strategy search details](strategist.md).

The results depend on the scenario rates, event attendance model, and the independent-outcome assumption across companies. The Evidence Lab holds the schedule fixed while varying firmographic qualification, known-parent treatment, trigger response, or account order. Forecasts use an editable conversion input. Imported CRM outcomes remain visible separately from those forecasts. Shared event risk, correlated responses, observed sales-cycle timing, and buyer travel are outside the model. [Founder planning methods](planning.md).

The Living City joins dated entries by aliased account. It gates campaign knowledge at the later of the bulletin day and investigation day, while reported age drives decay. The next-campaign comparison scores the full feasible single-move set over the same already planned campaigns. Committed waves stay closed after the intelligence clock advances. The browser stores the fictional run and keeps the private run in memory. [Living City methods](living-city.md).

The Founder Run uses the same map, intelligence desk, one-move comparison, and campaign engine. The simulator optionally emits the first sampled qualification per buying group. A separate weekly settlement resolves follow-ups and posts collections after their due checkpoint. The public save stores the starting configuration and accepted action journal, then recomputes the ledger on load. An authorized private run uses an in-memory journal. [Run terms and verification](founder-run.md).

## Verification

The unit suite covers budgets, alternate strategy rankings, exact distribution, response maturity, event and follow-up timing, seeded replay, deduplication, live-response shapes, and the OAuth request contract. The browser suite drives maps, replay, comparisons, campaign scheduling, ICP editing, Markdown export, persistence, mobile layout and the private read path. `npm run test:browser -- --private` requires a local snapshot.
