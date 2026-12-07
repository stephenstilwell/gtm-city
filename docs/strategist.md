# Strategy desk

GTM City searches the campaigns available to the active target profile. It can propose a schedule from scratch or expand a plan with its existing moves locked. The operator can also hold back capital or limit launches per wave to fit the team’s capacity. Loading a result puts its moves back on the map and timeline so the operator can inspect, edit, and replay it.

## Search and ranking

- A candidate is a set of district, channel, and wave placements. The solver applies the scenario's prices, launch horizon, and one placement per district and channel. It skips new placements that would mature after the deadline.
- The search starts from the current plan, challenge presets, and the empty or locked plan as applicable. When the budget supports at most two additional moves, it enumerates feasible placements up to the search cap. Larger plans use a deterministic beam covering expected pipeline, downside, and efficiency, with round-robin expansion and a cap of 6,500 unique candidates.
- **Highest pipeline** maximizes baseline expected pipeline among candidates evaluated. **Strongest downside** maximizes the minimum expected pipeline across three independent stress cases. **Capital efficient** spends the least while reaching the modeled goal. If no candidate reaches it, it spends the least among plans that achieve at least 75% of the highest expected pipeline.
- Three tests isolate a 25% reduction in conversion, loss of event lift and visiting audiences, and loss of trigger prioritization. The signal test keeps the account pool fixed, including any target-profile eligibility rules.
- The replay model scores every candidate. The search memoizes district, channel, and day inputs and skips sampling and daily output until it evaluates the finalists. It runs in a browser worker. Closing the strategy desk cancels the job.
- Campaign explanations compare the chosen plan with the move removed and with the move scheduled at each alternative valid wave. These effects can overlap. The results are comparative, model-conditional, and bounded by the search. Campaign prices, conversion, event guest rates, and the finance target are editable scenario assumptions.

## Contest walkthrough

On the default $25K scenario, the public fixture benchmark evaluated 4,868 plans with the pinned NYC snapshot. In one model comparison, the maximum-pipeline strategy used $24K for about $2.55M in expected pipeline, while the capital-efficient plan used $10K for about $1.01M. The stress panel exposes where these results depend on the assumed funnel, even when the baseline clears the goal. The $8K challenge completed 751 evaluations and produced different winners for the baseline and downside cases.

Demo the $8K challenge with the default plan and then run the strategist. Explain a move with its alternative wave. Follow with the private signal counterfactual if you have permission to display the evidence. Close by downloading the playbook and opening a shared public challenge.

## Design research

Into the Breach makes consequences visible before the next turn. GTM City applies that interaction to move removal and retiming. Frostpunk 2 connects choices to districts and shows how state changes in each part of the city. GTM City uses district launch pulses, timeline events, and editable local windows. The scenario comparisons draw from robust decision-making's emphasis on identifying where a plan becomes vulnerable. [Into the Breach](https://subsetgames.com/itb.html), [Frostpunk 2 district guide](https://www.youtube.com/watch?v=IAqJIRw9RHE), [RAND on robust decision-making](https://www.rand.org/content/dam/rand/pubs/reprints/2007/RAND_RP1244.pdf).

## Public challenge links

The URL fragment carries the versioned fixture challenge ID, typed planning inputs, scheduled moves, and replay seed. A custom event contributes its district, sector, window, and visitor assumption. The profile label, custom event name, company records, and results from the private ZoomInfo cohort stay out of the link. A recipient starts an empty plan against the shared benchmark under identical locked inputs. The shared session leaves existing browser plans intact.
