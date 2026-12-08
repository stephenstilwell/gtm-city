import assert from 'node:assert/strict';
import test from 'node:test';
import { cityLeads, cityMarket, cityState, compareCityMoves, explainLead, makeLivingMarket, nextBulletin, qualifyLead } from '../public/intelligence.js';
import { applyIcp, challenges } from '../public/market.js';
import { simulate, validAssumptions } from '../public/model.js';
import { challengeLink } from '../public/sharing.js';

const raw = makeLivingMarket();
const leads = cityLeads(raw);
const challenge = challenges.living;
const assumptions = validAssumptions(challenge);
const brief = (account, kind, day) => ({ account, kind, day });

test('investigations require cohort membership, cannot be double booked, and consume a distinct point budget', () => {
  const state = cityState({ day: 8, offer: 'infrastructure', reports: [brief('flatiron-3', 'timing', 1),
    brief('flatiron-3', 'timing', 8), brief('fidi-6', 'path', 8), brief('soho-1', 'timing', 8), brief('unknown', 'path', 1),
    brief('hudson-1', 'timing', 10)] }, leads);
  assert.equal(state.points, 1);
  assert.equal(state.reports.length, 2);
  assert.equal(nextBulletin(leads, state.day), 15);
  assert.equal(challengeLink({ challengeId: 'living', source: 'fixture', moves: [] }, 'https://example.com'), null);
});

test('news timing and role knowledge cannot change campaigns launched before the investigation', () => {
  const state = cityState({ day: 8, reports: [brief('flatiron-3', 'timing', 8), brief('flatiron-1', 'path', 8)] }, leads);
  const active = applyIcp(cityMarket(raw, leads, state));
  const blind = applyIcp(cityMarket(raw, leads, state, true));
  const first = [['flatiron', 'dinner', 1]];
  const later = [['flatiron', 'dinner', 2]];
  const run = (moves, market) => simulate(moves, assumptions, market, {}, { challenge });
  assert.equal(run(first, active).pipeline, run(first, blind).pipeline);
  assert.ok(run(later, active).pipeline > run(later, blind).pipeline);
  assert.ok(run(first, active).campaigns[0].invitees.every(guest => guest.roles.length === 0));
});

test('bulletins stay outside the forecast before release even if the company was researched earlier', () => {
  const investigation = { reports: [brief('flatiron-8', 'timing', 1)] };
  const current = cityState({ ...investigation, day: 1 }, leads);
  const later = cityState({ ...investigation, day: 8 }, leads);
  const from = state => cityMarket(raw, leads, state).districts.flatiron.accounts.find(account => account.id === 'flatiron-8');
  assert.equal(from(current).timedSignals.length, 0);
  assert.equal(from(later).timedSignals[0].since, 8);
});

test('the next-campaign comparison can change, confirm, or ask for evidence under identical economics', () => {
  const evaluate = (day, account, offer = 'infrastructure') => compareCityMoves({ raw, leads, profile: {}, moves: [], assumptions, challenge,
    state: cityState({ day, offer, reports: account ? [brief(account, 'timing', day)] : [] }, leads) });
  assert.equal(evaluate(1).status, 'needsEvidence');
  assert.equal(evaluate(1, 'midtown-2').status, 'needsEvidence');
  assert.equal(evaluate(8, 'fidi-6').status, 'confirmed');
  const changed = evaluate(8, 'midtown-5');
  assert.equal(changed.status, 'changed');
  assert.equal(changed.after.move[0], 'midtown');
  assert.ok(changed.after.active >= changed.before.active);
  assert.ok(changed.after.day >= 8);
  assert.equal(evaluate(28).status, 'noMove');
});

test('technology and a missing trigger create discovery questions without automatically increasing response', () => {
  const lead = leads.find(item => item.key === 'flatiron/flatiron-1');
  const state = cityState({ reports: [brief('flatiron-1', 'timing', 1), brief('flatiron-1', 'path', 1)] }, leads);
  const report = explainLead(lead, state, {});
  assert.deepEqual(report.technologyFit, ['warehouse']);
  assert.match(report.outcomes[0], /no available dated development/);
  assert.equal(qualifyLead(lead, { sector: 'retail' }), false);
});
