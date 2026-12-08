import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, opportunityDistribution, simulate, validAssumptions, validMoves } from '../public/model.js';
import { applyIcp, challenges, makeFixture, presets } from '../public/market.js';

test('validates saved plans, spends only available capital, and deduplicates placements', () => {
  const moves = [['flatiron', 'subway'], ['flatiron', 'subway'], ['bogus', 'sprint'], ['fidi', 'dinner'], ['dumbo', 'partner']];
  assert.deepEqual(validMoves(moves, 14500), [['flatiron', 'subway'], ['fidi', 'dinner']]);
  assert.deepEqual(validAssumptions({ budget: null, conversion: Infinity }), defaults);
  assert.equal(simulate([], defaults, makeFixture()).pipeline, 0);
});

test('presets are evaluated by the same budget and account rules as custom moves', () => {
  const market = makeFixture();
  const reach = simulate(presets.reach.moves, defaults, market);
  const layered = simulate(presets.layered.moves, defaults, market);
  assert.equal(reach.spent, 24000);
  assert.equal(layered.spent, 23000);
  assert.equal(layered.pipeline, simulate([...presets.layered.moves].reverse(), defaults, market).pipeline);
  assert.ok(layered.lower <= layered.pipeline && layered.pipeline <= layered.upper);
  assert.ok(reach.audience > layered.audience);
  assert.ok(layered.overlap > 0);
});

test('channel assumptions can reverse strategy rankings and suppress dependent lift', () => {
  const market = makeFixture();
  const inputs = { ...defaults, partner: 0, sprint: 0, dinner: 0 };
  const reach = simulate(presets.reach.moves, inputs, market);
  const layered = simulate(presets.layered.moves, inputs, market);
  const subway = simulate([['flatiron', 'subway']], inputs, market);
  assert.ok(reach.pipeline > layered.pipeline);
  assert.equal(layered.pipeline, subway.pipeline);
});

test('same company in multiple district assignments contributes no more than one opportunity', () => {
  const accounts = [{ id: 'same', signal: 'intent' }];
  const market = { districts: { flatiron: { accounts }, fidi: { accounts } } };
  const result = simulate([['flatiron', 'dinner'], ['fidi', 'dinner']], defaults, market);
  assert.ok(Math.abs(result.opportunities - (1 - 0.68 ** 2)) < 1e-9);
  assert.equal(result.pipeline, 26880);
  assert.equal(result.unique, 1);
});

test('campaign slots still count as planned reach at zero modeled response', () => {
  const market = applyIcp(makeFixture());
  const assumptions = { ...defaults, dinner: 0 };
  const plan = [['flatiron', 'dinner', 1]];
  const full = simulate(plan, assumptions, market);
  const fast = simulate(plan, assumptions, market, {}, { summary: true, countOnly: new Set(market.districts.flatiron.accounts.map(account => account.id)) });
  assert.equal(full.pipeline, 0);
  assert.equal(full.audience, full.campaigns[0].reached);
  assert.equal(fast.qualifiedAudience, full.campaigns[0].reached);
  assert.equal(fast.unique, 0);
});

test('MTA footfall changes the subway assumption without changing account counts', () => {
  const plan = [['flatiron', 'subway']];
  const market = makeFixture();
  const high = simulate(plan, defaults, market, { flatiron: { entries: 120000 } });
  const low = simulate(plan, defaults, market, { flatiron: { entries: 3500 } });
  assert.ok(high.pipeline > low.pipeline);
  assert.equal(high.spent, low.spent);
  assert.equal(market.districts.flatiron.count, 143);
});

test('exact opportunity distribution sums to one and preserves its expected count', () => {
  const distribution = [...opportunityDistribution([0.2, 0.5, 1, 0])];
  [0, 0.4, 0.5, 0.1, 0].forEach((probability, index) => assert.ok(Math.abs(distribution[index] - probability) < 1e-10));
  assert.ok(Math.abs(distribution.reduce((sum, value, index) => sum + value * index, 0) - 1.7) < 1e-10);
});

test('timing changes attendance overlap, available follow-up and response maturity', () => {
  const challenge = challenges.ship;
  const market = applyIcp(makeFixture(), challenge.icp);
  const context = { challenge, seed: 17 };
  const scheduled = simulate(challenge.presets.layered.moves, challenge, market, {}, context);
  assert.equal(scheduled.spent, 8000);
  assert.equal(scheduled.series[3].spent, 0);
  assert.equal(scheduled.series[4].spent, 5000);
  assert.equal(scheduled.series[4].pipeline, 0);
  assert.ok(scheduled.series[8].pipeline > 0);
  const sprint = scheduled.campaigns.find(campaign => campaign.channel.id === 'sprint');
  assert.ok(sprint.warm > 0);
  const early = simulate([['midtown', 'sprint', 1], ['midtown', 'partner', 2]], challenge, market, {}, context);
  assert.equal(early.campaigns[0].warm, 0);
  assert.ok(scheduled.pipeline > early.pipeline);
  const late = simulate([['midtown', 'subway', 4]], challenge, market, {}, context);
  assert.equal(late.pipeline, 0);
  assert.equal(late.spent, 8000);
});

test('replay is cumulative and reproducible, with the seed affecting only sampled results', () => {
  const market = applyIcp(makeFixture());
  const plan = presets.layered.moves;
  const first = simulate(plan, defaults, market, {}, { seed: 17 });
  assert.deepEqual(first.series, simulate(plan, defaults, market, {}, { seed: 17 }).series);
  const second = simulate(plan, defaults, market, {}, { seed: 18 });
  assert.equal(first.pipeline, second.pipeline);
  assert.notDeepEqual(first.series.map(day => day.realized), second.series.map(day => day.realized));
  assert.ok(first.series.every((day, i, all) => i === 0 ||
    (day.pipeline >= all[i - 1].pipeline && day.realized >= all[i - 1].realized && day.spent >= all[i - 1].spent)));
});

test('sector and trigger inputs change the audience and signal-blind replay isolates prioritization', () => {
  const market = applyIcp(makeFixture(), { sector: 'software', size: 'mid', trigger: 'expansion', strict: true });
  const flatiron = market.districts.flatiron;
  assert.ok(flatiron.count > 0 && flatiron.count < flatiron.available);
  assert.equal(flatiron.count, flatiron.signaled);
  const moves = [['flatiron', 'sprint', 1]];
  const options = { seed: 17 };
  const withTriggers = simulate(moves, defaults, market, {}, options);
  const blind = simulate(moves, defaults, market, {}, { ...options, signalBlind: true });
  assert.equal(withTriggers.audience, blind.audience);
  assert.ok(withTriggers.pipeline > blind.pipeline);
  assert.equal(blind.campaigns[0].matched, 0);
});

test('subway can outrank the Ship Week alternative in a weak-partner stress case', () => {
  const challenge = challenges.ship;
  const market = applyIcp(makeFixture(), challenge.icp);
  const options = { challenge };
  const assumptions = { ...challenge, partner: 35, sprint: 35, subway: 200 };
  const stations = { midtown: { entries: 160000 } };
  const subway = simulate(challenge.presets.reach.moves, assumptions, market, stations, options);
  const partner = simulate(challenge.presets.layered.moves, assumptions, market, stations, options);
  assert.ok(subway.campaigns[0].guestCount > 0);
  assert.ok(subway.pipeline > partner.pipeline);
});
