import test from 'node:test';
import assert from 'node:assert/strict';
import { applyIcp, challenges, makeFixture, phaseStarts } from '../public/market.js';
import { defaults, seededDraw, simulate, validMoves } from '../public/model.js';
import { calibrateOutcomes, cohortHeader, cohortRequest, dateForDay, evidenceLab, launchChallenge, marketAtLaunch,
  outcomesHeader, parseCohort, parseOutcomes, validLaunch } from '../public/planning.js';
import { searchStrategies } from '../public/strategist.js';
import { challengeLink } from '../public/sharing.js';

const launch = {
  product: 'Risk analytics', buyer: 'Risk leader', objective: 'Qualify five pilots', start: '2028-02-29',
  budget: 10000, target: 450000, acv: 75000, days: 24, waveCapacity: 1, dinnerSeats: 2, dinnerCost: 3000,
  sprintCost: 1300, sector: 'finance', size: 'mid', role: 'economic',
};

test('founder plans validate dates and enforce all-in costs and launch capacity', () => {
  assert.equal(validLaunch({ ...launch, start: '2026-02-29' }), null);
  assert.equal(validLaunch({ ...launch, sprintCost: -1 }), null);
  const plan = validLaunch(launch);
  const challenge = launchChallenge(plan);
  assert.equal(dateForDay(plan.start, 2), '2028-03-01');
  assert.equal(challenge.costs.sprint, 1300);
  assert.equal(challenge.capacity.dinner, 2);
  const quote = cohortRequest(plan, plan.profile);
  assert.equal(quote.companyFilters.employeeRangeMinimum, 100);
  assert.equal(quote.limits.initiallyRedeem, false);
  assert.ok(quote.locations.some(item => item.district === 'flatiron' && item.zipCode === '10010'));
  const moves = [['flatiron', 'dinner', 1], ['midtown', 'sprint', 1], ['dumbo', 'sprint', 2], ['hudson', 'subway', 3]];
  assert.deepEqual(validMoves(moves, plan.budget, challenge), [moves[0], moves[2]]);
  assert.equal(challengeLink({ challengeId: 'founder', source: 'fixture', moves: [] }, 'https://example.com'), null);
});

test('first-party imports deduplicate accounts, resolve provided groups and hide input keys', () => {
  const rows = [cohortHeader, 'flatiron,Example-01,software,mid,Parent-A,expansion,12,economic',
    'flatiron,Example-01,software,mid,Parent-A,expansion,12,economic', 'dumbo,Example-01,software,mid,Parent-A,expansion,12,economic',
    'flatiron,Example-02,software,large,Parent-A,,,technical'];
  const market = parseCohort(rows.join('\n'));
  assert.equal(market.districts.flatiron.accounts.length, 2);
  assert.equal(market.districts.flatiron.accounts[0].id, market.districts.dumbo.accounts[0].id);
  assert.equal(market.districts.flatiron.accounts[0].group, market.districts.flatiron.accounts[1].group);
  assert.deepEqual(market.districts.flatiron.accounts[0].roles, ['economic']);
  assert.doesNotMatch(JSON.stringify(market), /Example-01|Parent-A/);
  assert.throws(() => parseCohort([...rows, 'lic,Example-01,finance,mid,Parent-A,expansion,12,economic'].join('\n')), /consistent/);
});

test('historical outcomes stay separate and update only the suggested channel multipliers', () => {
  const input = [outcomesHeader, 'dinner,40,6,1,5000.25', 'dinner,20,2,1,3200', 'sprint,80,0,0,4000'].join('\n');
  const rows = calibrateOutcomes(parseOutcomes(input));
  const [dinner, sprint] = rows;
  assert.equal(dinner.rate, 8 / 60);
  assert.equal(dinner.won, 2);
  assert.equal(dinner.spend, 8200.25);
  assert.ok(dinner.lower < dinner.rate && dinner.rate < dinner.upper);
  assert.ok(dinner.applied > 100 && dinner.applied < dinner.rate / 0.085 * 100);
  assert.equal(sprint.lower, 0);
  assert.ok(sprint.applied > 0 && sprint.applied < 100);
  const withGlobalMultiplier = calibrateOutcomes(parseOutcomes(input), 150)[0];
  assert.ok(Math.abs(withGlobalMultiplier.applied * 1.5 - dinner.applied) <= 1);
  assert.throws(() => parseOutcomes(outcomesHeader + '\ndinner,40,4,5,4000'), /Closed won/);
});

test('ZoomInfo signal ages reflect the planned date without mutating the captured source', () => {
  const market = { source: 'zoominfo', capturedAt: '2026-12-07T19:00:00Z', districts: { flatiron: { accounts: [
    { id: 'private-1', sector: 'software', evidence: [{ kind: 'expansion', age: 65 }] },
  ] } } };
  const future = marketAtLaunch(market, '2027-01-10');
  assert.equal(future.districts.flatiron.accounts[0].evidence[0].age, 99);
  assert.equal(applyIcp(future, { trigger: 'expansion', strict: true }).districts.flatiron.count, 0);
  assert.equal(market.districts.flatiron.accounts[0].evidence[0].age, 65);
});

test('the most recent in-scope signal wins regardless of import order', () => {
  const evidence = [{ kind: 'expansion', age: 55 }, { kind: 'intent', age: 10 }, { kind: 'expansion', age: 12 }];
  const market = { districts: { flatiron: { accounts: [{ id: 'test', evidence }] } } };
  assert.equal(applyIcp(market, { trigger: 'expansion' }).districts.flatiron.accounts[0].relevant.age, 12);
  assert.equal(applyIcp(market).districts.flatiron.accounts[0].relevant.age, 10);
});

test('the evidence lab isolates eligibility, group counting, response and ordering on one dinner plan', () => {
  const [neutral, subsidiary, preferred] = ['alpha', 'bravo', 'charlie'].sort((a, b) =>
    seededDraw(0, `unranked/${a}`) - seededDraw(0, `unranked/${b}`));
  const account = (id, sector, age, group) => ({ id, sector, size: 'mid', group,
    roles: age === 0 ? ['economic'] : [], evidence: age == null ? [] : [{ kind: 'expansion', age }] });
  const market = { source: 'crm', districts: { flatiron: { accounts: [
    account(preferred, 'finance', 2, 'p'), account(subsidiary, 'finance', 40, 'p'),
    account(neutral, 'finance', null), account('outside', 'software', 0),
  ] } } };
  const plan = validLaunch(launch);
  const cases = Object.fromEntries(evidenceLab({ market, profile: plan.profile, assumptions: defaults, challenge: launchChallenge(plan),
    moves: [['flatiron', 'dinner', 1]] }).map(row => [row.id, row]));
  assert.equal(cases.full.qualifiedAudience, 2);
  assert.equal(cases.fit.audience, 2);
  assert.equal(cases.fit.qualifiedAudience, 1);
  assert.ok(cases.group.pipeline > cases.full.pipeline);
  assert.ok(cases.signal.pipeline < cases.full.pipeline);
  assert.ok(cases.priority.pipeline < cases.full.pipeline);
  assert.equal(cases.signal.qualifiedAudience, cases.full.qualifiedAudience);
  assert.ok(Object.values(cases).every(row => row.spent === launch.dinnerCost));
});

test('dinner invitations honor capacity and competition changes only matching campaign windows', () => {
  const challenge = challenges.table;
  const market = applyIcp(makeFixture({ related: true }), challenge.icp);
  const moves = [['flatiron', 'dinner', 3]];
  const report = simulate(moves, defaults, market, {}, { challenge });
  const clear = simulate(moves, defaults, market, {}, { challenge: { ...challenge, events: challenge.events.filter(event => !event.competing) } });
  const dinner = report.campaigns[0];
  assert.equal(dinner.invitees.length, 12);
  assert.ok(dinner.invitees.some(guest => guest.roles.includes('economic')));
  const groupById = new Map(market.districts.flatiron.accounts.map(account => [account.id, account.group ?? account.id]));
  assert.equal(new Set(dinner.invitees.map(guest => groupById.get(guest.id))).size, 12);
  assert.equal(dinner.competingEvent.name, 'Competing operator summit');
  assert.ok(clear.pipeline > report.pipeline);
});

test('a founder can require role evidence for dinner, without excluding those accounts from other channels', () => {
  const market = applyIcp(parseCohort([cohortHeader, 'flatiron,A1,finance,mid,,,,economic',
    'flatiron,A2,finance,mid,,,,technical', 'flatiron,A3,finance,mid,,,,'].join('\n')));
  const challenge = launchChallenge(validLaunch({ ...launch, requireRole: 'on' }));
  const report = simulate([['flatiron', 'dinner', 1], ['flatiron', 'sprint', 2]], defaults, market, {}, { challenge });
  assert.deepEqual(report.campaigns[0].invitees.map(guest => guest.roles), [['economic']]);
  assert.equal(report.campaigns[1].reached, 3);
});

test('replanning keeps launched campaigns and only explains feasible retiming', () => {
  const plan = validLaunch(launch);
  const challenge = launchChallenge(plan);
  const market = applyIcp(makeFixture(), plan.profile);
  const committed = ['flatiron', 'dinner', 1];
  const result = searchStrategies({ market, challenge, current: [committed, ['flatiron', 'sprint', 3]], after: 8,
    assumptions: { ...defaults, budget: plan.budget } }, undefined, { evaluations: 350, beamWidth: 12 });
  assert.ok(result.strategies.length);
  const days = phaseStarts(challenge);
  for (const strategy of result.strategies) {
    assert.deepEqual(strategy.moves.filter(move => days[move[2] - 1] <= 8), [committed]);
    assert.equal(strategy.decisions[0].protected, true);
    for (const decision of strategy.decisions.filter(row => row.alternative)) {
      assert.ok(decision.alternative.day > 8);
      assert.ok(strategy.decisions.every(row => row.day !== decision.alternative.day));
    }
  }
});
