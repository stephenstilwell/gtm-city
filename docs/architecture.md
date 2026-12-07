# Architecture

## Runtime

The public app is native HTML, CSS and ES modules. Canvas draws simplified land, streets and MTA stations from a pinned JSON snapshot. Accessible HTML map markers, a district selector and buttons handle interactions. The browser keeps campaign choices and numerical assumptions in local storage. The simulation is a pure function shared by the application and Node tests.

The public site runs from a static host with `public/` as the document root. The development server binds to loopback. With an explicit private flag it can read the pre-generated local snapshot. The public artifacts contain no private account data, API keys or live provider calls.

```text
NYC Planning + MTA -> public snapshot -> Canvas and transit evidence
ZoomInfo MCP/REST -> private exact-domain join -> optional local cohort
Campaigns + cohort + transit + assumptions -> model -> plan and comparisons
```

## Model

Each district is a planning anchor. Six overlapping commercial areas are represented as points. Closest station complex uses longitude scaled by 0.76 and a maximum distance of roughly 440 meters. Nearby stations are context for campaign planning. The dataset supplies station entry estimates for one historical day.

Moves cost fixed scenario amounts. A move can be used once per district. The model accepts moves in plan order up to available budget. For each distinct account and active channel, it looks up a base opportunity probability. A signal modifies that probability. Dinner preferentially allocates up to 18 seats to signaled accounts. Subway probability scales by the square root of station entries divided by 45,000, clamped between 0.55× and 1.35×. Missing ridership gives a neutral 1.0× multiplier.

The district combination is `1 - product(1 - p)` over channel probabilities, using an independence assumption for the base case. Per-channel effectiveness scales each base probability. Partner plus account sprint adds 4.2 percentage points for signaled accounts and 1.2 points for the others, scaled by the lower of the two effectiveness settings. The user’s overall conversion multiplier scales that result, with per-district probability capped at 0.85. The same union calculation combines district probabilities for duplicate account IDs. An expected number of qualified opportunities is the sum of each distinct account’s probability. Multiplying by ACV gives modeled pipeline.

The sensitivity interval is a deterministic 65%–135% valuation band. It has no statistical coverage interpretation. Qualification, ACV, and the same 30-day horizon are assumed for all plans. No campaign sequencing or actual opportunity creation is modeled. Channel coefficients are deliberately transparent scenario values and need first-party calibration before use for an actual spend approval.

## Verification

The unit suite covers budgets, invalid inputs, the two comparison strategies, overlap, transit influence, private joins and the OAuth request contract. The browser suite drives map controls, comparisons, budget enforcement, assumptions, persistence, mobile layout and the private read path. `npm run test:browser -- --private` requires a local snapshot.
