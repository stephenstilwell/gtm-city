import { readFile } from 'node:fs/promises';
import { cityLeads, makeLivingMarket, offers } from '../public/intelligence.js';
import { evidencePlans } from '../public/founder-evidence.js';
import { draftFromEvidence, draftWeek, newRun, previewWeek, runEconomics } from '../public/founder-run-model.js';

const authorized = process.argv.includes('--private');
const market = authorized ? JSON.parse(await readFile(new URL('../.local/market.json', import.meta.url), 'utf8'))
  : makeLivingMarket({ commercial: true });
if (authorized && (market.source !== 'zoominfo' || (market.expiresAt && !(Date.parse(market.expiresAt) > Date.now())))) {
  throw new Error('An active authorized ZoomInfo snapshot is required.');
}

const leads = cityLeads(market);
const simulate = plan => {
  const run = newRun(plan.offer, 17, '', plan);
  const draft = draftWeek(run, draftFromEvidence(plan), leads);
  const result = previewWeek(run, draft, market, leads);
  return { annualValue: runEconomics(run).acv, expectedPipeline: Math.round(result.pipeline), researchPointsRemaining: draft.state.points };
};

console.log(JSON.stringify({ source: market.source, capturedAt: market.capturedAt,
  outcomes: 'Simulated pricing, conversion and pipeline',
  offers: Object.keys(offers).map(offer => {
    const plans = evidencePlans(leads, { offer });
    const withheld = evidencePlans(leads, { offer }, true);
    return { offer, withoutCommercialEvidence: withheld.length ? 'plan available' : 'hold',
      withCommercialEvidence: plans.map(plan => {
        const { district, groups, accounts, anchor, channel } = plan;
        return { district, groups, accounts,
          evidence: [...new Set(anchor.timing.map(event => event.kind).concat(anchor.intent ? 'intent' : []))],
          buyerRole: anchor.buyer, budgetRole: anchor.budget, technology: anchor.stack,
          price: anchor.price, channel, ...simulate(plan) };
      }) };
  }) }, null, 2));
