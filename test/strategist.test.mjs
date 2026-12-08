import test from 'node:test';
import assert from 'node:assert/strict';
import { applyIcp, campaignCost, challenges, channels, makeFixture } from '../public/market.js';
import { prepareSimulation, simulate } from '../public/model.js';
import { challengeFromHash, challengeLink } from '../public/sharing.js';
import { searchStrategies } from '../public/strategist.js';

test('the strategist evaluates thousands of unique plans and reports its budget tradeoffs', () => {
  const challenge = challenges.launch;
  const market = applyIcp(makeFixture());
  const progress = [];
  const result = searchStrategies({ market, assumptions: challenge, current: challenge.initial }, item => progress.push(item));
  assert.ok(result.evaluated > 4000);
  assert.equal(result.exhaustive, false);
  assert.equal(progress.at(-1).stage, 'explain');
  assert.equal(progress.at(-1).evaluated, result.evaluated);
  assert.equal(new Set(result.strategies.map(row => row.key)).size, result.strategies.length);
  for (const row of result.strategies) {
    assert.ok(row.spent <= challenge.budget);
    assert.equal(row.floor, Math.min(...Object.values(row.stresses)));
    assert.equal(row.pipeline, simulate(row.moves, challenge, market).pipeline);
    assert.ok(row.decisions.every(decision => decision.due <= challenge.days));
  }
  const winner = result.strategies.find(row => row.categories.includes('pipeline'));
  const downside = result.strategies.find(row => row.categories.includes('resilient'));
  const lean = result.strategies.find(row => row.categories.includes('lean'));
  assert.ok(winner.pipeline > result.baseline.pipeline);
  assert.ok(downside.floor >= winner.floor);
  assert.ok(lean.spent <= winner.spent);
});

test('short challenges are exhaustive and keep commitments and reserves intact', () => {
  const challenge = challenges.ship;
  const market = applyIcp(makeFixture(), challenge.icp);
  const current = [['midtown', 'partner', 2]];
  const task = { challengeId: 'ship', market, current, assumptions: challenge, keep: true, reserve: 25 };
  const result = searchStrategies(task);
  assert.equal(result.exhaustive, true);
  assert.equal(result.reserve, 2000);
  assert.equal(result.lockCount, 1);
  assert.deepEqual(result, searchStrategies(task));
  for (const row of result.strategies) {
    assert.ok(row.spent <= 6000);
    assert.ok(row.moves.some(move => move.join('/') === current[0].join('/')));
    assert.equal(row.spent, row.moves.reduce((total, [, channel]) =>
      total + campaignCost(channels.find(item => item.id === channel), challenge), 0));
  }
  assert.throws(() => searchStrategies({ ...task, current: [['midtown', 'subway', 2]] }), /Locked campaigns/);
});

test('a per-wave capacity applies across districts and campaigns', () => {
  const challenge = challenges.finance;
  const market = applyIcp(makeFixture(), challenge.icp);
  const task = { challengeId: 'finance', market, assumptions: challenge, waveLimit: 1, current: challenge.presets.reach.moves };
  const result = searchStrategies(task, undefined, { evaluations: 450, beamWidth: 9 });
  assert.equal(result.baseline.moves.length, 2);
  for (const row of result.strategies) {
    assert.equal(row.moves.length, new Set(row.moves.map(move => move[2])).size);
  }
  assert.throws(() => searchStrategies({ ...task, keep: true }), /per-wave capacity/);
});

test('a sparse cohort still considers visitor campaigns in districts without local accounts', () => {
  const challenge = { ...challenges.ship, budget: 5000, presets: {}, initial: [],
    events: [{ district: 'midtown', name: 'Partner day', start: 4, end: 4, sectors: ['software'], guestRate: 1 }] };
  const market = applyIcp({ districts: { dumbo: { accounts: [{ id: 'buyer', sector: 'software' }] } } });
  const result = searchStrategies({ market, assumptions: challenge, challenge });
  const best = result.strategies.find(row => row.categories.includes('pipeline'));
  assert.deepEqual(best.moves, [['midtown', 'partner', 2]]);
  assert.equal(best.decisions[0].guests, 1);
});

test('a captured parent reduces opportunity counting without merging subsidiary audiences', () => {
  const account = { id: 'one', group: 'shared', evidence: [{ kind: 'intent', age: 0 }] };
  const market = { districts: { flatiron: { accounts: [account] }, fidi: { accounts: [{ ...account, id: 'two' }] } } };
  const plan = [['flatiron', 'dinner', 1], ['fidi', 'dinner', 1]];
  const prepared = prepareSimulation(market, {}, challenges.launch);
  const full = simulate(plan, challenges.launch, market, {}, { prepared });
  const fast = simulate(plan, challenges.launch, market, {}, { prepared, summary: true });
  assert.equal(full.pipeline, fast.pipeline);
  assert.equal(full.audience, 2);
  assert.equal(full.unique, 1);
  assert.ok(Math.abs(full.opportunities - (1 - 0.68 ** 2)) < 1e-9);
});

test('share payloads round-trip event assumptions and omit private fields', () => {
  const input = {
    source: 'fixture', challengeId: 'ship', assumptions: challenges.ship, profile: { sector: 'software', name: 'Confidential' },
    custom: { name: 'Confidential partner summit', district: 'midtown', sector: 'software', start: 3, end: 4, guests: 20 },
    moves: [['midtown', 'subway', 2]], seed: 84, market: { accounts: ['Confidential company'] },
  };
  const url = new URL(challengeLink(input, 'https://example.com/gtm-city/?private'));
  const decoded = challengeFromHash(url.hash);
  assert.equal(url.search, '');
  assert.deepEqual(decoded.moves, input.moves);
  assert.equal(decoded.seed, 84);
  assert.equal(decoded.custom.guests, 20);
  assert.doesNotMatch(JSON.stringify(decoded), /Confidential|accounts/);
  assert.equal(challengeLink({ ...input, source: 'zoominfo' }, url), null);
  assert.equal(challengeFromHash('#challenge=bad!'), null);
});
