import assert from 'node:assert/strict';
import test from 'node:test';
import { cityLeads, makeLivingMarket } from '../public/intelligence.js';
import { availableFollowups, closeWeek, compareWeek, draftWeek, newRun, restoreRun, runTerms, runTotals } from '../public/founder-run-model.js';

const market = makeLivingMarket();
const leads = cityLeads(market);
const opening = { moves: [['midtown', 'partner', 1]] };
const dinner = { moves: [['flatiron', 'dinner', 2]], follow: true };
const brooklyn = { moves: [['downtown', 'partner', 3]], follow: true };
const lastWeek = { moves: [['fidi', 'sprint', 4]], follow: true };
const settle = (run, action) => closeWeek(run, action, market, leads);

test('earned pipeline, booked contracts, and spendable cash settle in different weeks', () => {
  let run = settle(newRun('infrastructure'), opening);
  assert.equal(run.cash, 18000);
  assert.ok(runTotals(run).pipeline > 0);
  assert.equal(runTotals(run).customers, 0);
  run = settle(run, dinner);
  assert.equal(run.cash, 11800);
  assert.equal(runTotals(run).customers, 2);
  assert.equal(runTotals(run).booked, 72000);
  assert.equal(runTotals(run).receivables, 18000);
  assert.equal(runTotals(run).collected, 0);
  run = settle(run, brooklyn);
  assert.equal(run.history[2].collections, 18000);
  assert.equal(run.cash, 22800);
  run = settle(run, lastWeek);
  assert.equal(run.status, 'won');
  assert.equal(run.history.at(-1).collections, 9000);
  assert.equal(runTotals(run).receivables, 18000);
});

test('drafts protect operating reserves and a follow-up action competes with a launch', () => {
  const start = newRun('infrastructure');
  const impossible = draftWeek(start, { moves: [['midtown', 'partner', 2], ['flatiron', 'dinner', 1], ['flatiron', 'dinner', 1]], follow: true }, leads);
  assert.deepEqual(impossible.moves, [['flatiron', 'dinner', 1]]);
  assert.equal(impossible.follow, false);
  const run = settle(start, opening);
  const draft = draftWeek({ ...run, cash: 6500 }, { ...dinner, moves: [...dinner.moves, ['fidi', 'sprint', 2], ['hudson', 'subway', 2]] }, leads);
  assert.equal(draft.follow, true);
  assert.deepEqual(draft.moves, dinner.moves);
  assert.equal(compareWeek(run, draftWeek(run, dinner, leads), market, leads).status, 'noMove');
});

test('only previously opened pipeline can resolve and buying-path evidence is time-bound', () => {
  const run = settle(newRun('infrastructure', 17), { ...opening, follow: true });
  assert.equal(run.history[0].pursued, 0);
  const prospect = run.opportunities.find(item => leads.some(lead => lead.account.id === item.account && lead.account.roles?.includes('technical')));
  assert.ok(prospect);
  const draft = draftWeek(run, { follow: true, research: [{ account: prospect.account, day: 8, kind: 'path' },
    { account: 'midtown-2', day: 1, kind: 'timing' }] }, leads);
  assert.equal(draft.state.points, 3);
  assert.equal(draft.state.reports.length, 1);
  const candidate = availableFollowups(run, draft, leads).find(item => item.group === prospect.group);
  assert.equal(candidate.hasRole, true);
  assert.ok(candidate.chance > runTerms.baseClose);
  const updated = settle(run, draft);
  assert.ok(updated.history[1].pursued <= runTerms.batch);
});

test('runway can expire with unsigned or unpaid pipeline, and the history reproduces the close', () => {
  const actions = [{ moves: [['midtown', 'subway', 1]] }, dinner, brooklyn, lastWeek];
  const run = actions.reduce(settle, newRun('infrastructure'));
  const restored = restoreRun(market, { offer: run.offer, seed: run.seed, history: run.history.map(item => item.action) });
  assert.deepEqual(restored, run);
  assert.equal(run.status, 'runway');
  assert.equal(runTotals(run).customers, 2);
  assert.equal(runTotals(run).collected, 0);
  assert.equal(run.cash, 1800);
  assert.equal(settle(run, lastWeek), run);
  assert.equal(new Set(run.opportunities.map(item => item.group)).size, run.opportunities.length);
  for (const row of run.history) assert.equal(row.cash, row.startingCash - row.overhead - row.campaignSpend + row.collections);
});

test('the weekly strategist scores only current placements under the same capacity and cash constraints', () => {
  const run = settle(newRun('rollout', 17, 'software'), opening);
  const draft = draftWeek(run, { research: [{ account: 'fidi-2', day: 8, kind: 'timing' }] }, leads);
  assert.equal(draft.state.points, 6);
  const result = compareWeek(run, draft, market, leads);
  assert.ok(result.count > 0 && result.count <= 4 * 9);
  assert.equal(result.after.move[2], 2);
  assert.ok(result.after.cost <= run.cash - runTerms.overhead);
});
