import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, simulate, validAssumptions, validMoves } from '../public/model.js';
import { makeFixture, presets } from '../public/market.js';

test('validates saved plans, spends only available capital, and deduplicates placements', () => {
  const moves = [['flatiron', 'subway'], ['flatiron', 'subway'], ['bogus', 'sprint'], ['fidi', 'dinner'], ['dumbo', 'partner']];
  assert.deepEqual(validMoves(moves, 14500), [['flatiron', 'subway'], ['fidi', 'dinner']]);
  assert.deepEqual(validAssumptions({ budget: null, conversion: Infinity }), defaults);
  assert.equal(simulate([], defaults, makeFixture()).pipeline, 0);
});

test('the fixture makes channel stacking a business decision', () => {
  const market = makeFixture();
  const reach = simulate(presets.reach.moves, defaults, market);
  const layered = simulate(presets.layered.moves, defaults, market);
  assert.equal(reach.spent, 24000);
  assert.equal(layered.spent, 23000);
  assert.ok(layered.pipeline > defaults.target);
  assert.ok(layered.lower < defaults.target);
  assert.ok(reach.pipeline < layered.pipeline / 2);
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
  assert.ok(Math.abs(result.opportunities - (1 - 0.71 ** 2)) < 1e-9);
  assert.equal(result.pipeline, 24795);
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
