import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evidencePlans } from '../public/founder-evidence.js';
import { buildSnapshot } from '../scripts/zoominfo.mjs';
import { cityLeads, cityMarket, cityState } from '../public/intelligence.js';
import { draftFromEvidence, draftWeek, newRun, runChallenge, runEconomics, runTotals } from '../public/founder-run-model.js';

const launch = { offer: 'rollout' };
const dated = kind => ({ kind, day: 1, age: 5 });
const company = (id, account, events, district = 'hudson') => ({ district, account: { id, sector: 'software', ...account }, events });

test('commercial brief joins evidence on the account and counts known corporate relatives once', () => {
  const leads = [
    company('one', { group: 'parent', roles: ['operator', 'economic'] }, [dated('funding'), dated('hiring')]),
    company('two', { group: 'parent', roles: ['operator'] }, [dated('hiring')]),
    company('three', { group: 'other' }, [dated('partnership')]),
    company('four', { group: 'other', roles: ['operator', 'partner'] }, []),
    company('five', { roles: ['operator', 'partner'] }, [dated('partnership')], 'soho'),
  ];
  const [pilot, partnership] = evidencePlans(leads, launch);
  assert.deepEqual([pilot.district, pilot.groups, pilot.accounts, pilot.anchor.price, pilot.channel], ['hudson', 1, 4, 'pilot', 'sprint']);
  assert.deepEqual([partnership.district, partnership.anchor.price, partnership.channel], ['soho', 'discovery', 'partner']);
  assert.deepEqual(evidencePlans(leads, launch, true), []);
  const run = newRun(launch.offer, 17, '', partnership);
  const draft = draftWeek(run, draftFromEvidence(partnership), leads);
  assert.deepEqual(draft.moves, [['soho', 'partner', 1]]);
  assert.equal(draft.state.points, 1);
  assert.equal(runChallenge(run).acv, 24000);
  assert.equal(runEconomics(run).baseClose, .36);
  run.opportunities = [{ status: 'open' }, { status: 'won', collectionWeek: 2 }];
  assert.deepEqual(runTotals(run), { customers: 1, pipeline: 24000, booked: 24000, collected: 0, receivables: 6000 });
});

test('intent changes a decision only for configured offer matches in the active time window', () => {
  const now = new Date('2026-12-08T12:00:00Z');
  const records = [{ id: '12', attributes: { zipCode: '10001', primaryIndustryCode: 'software', employeeCount: 50 } }];
  const companySignals = [{ status: 'success', company: { zoominfoCompanyId: 12 }, signals: [
    { signalType: 'intent', date: '2026-12-01', details: { topic: 'Example CRM Topic' } },
    { signalType: 'intent', date: '2026-10-25', details: { topic: 'Example Cloud Topic' } },
  ] }];
  const options = { contactRecords: [{ attributes: { zoominfoCompanyId: 12, jobTitle: 'VP of Operations and Engineering' } }] };
  const withoutMapping = buildSnapshot(null, records, companySignals, now, [], options);
  assert.deepEqual(evidencePlans(cityLeads(withoutMapping), launch), []);

  const mapped = buildSnapshot(null, records, companySignals, now, [], {
    ...options, intentTopics: { 'Example CRM Topic': ['rollout'], 'Example Cloud Topic': ['infrastructure'] },
  });
  assert.doesNotMatch(JSON.stringify(mapped), /Example CRM Topic|VP of Operations/);
  const leads = cityLeads(mapped);
  const [plan] = evidencePlans(leads, launch);
  assert.equal(plan.anchor.intent.kind, 'intent');
  assert.deepEqual(evidencePlans(leads, { offer: 'infrastructure' }), []);
  const state = cityState({ offer: 'rollout', day: 1, reports: [{ account: plan.anchor.account, kind: 'timing', day: 1 }] }, leads);
  assert.deepEqual(cityMarket(mapped, leads, state).districts.hudson.accounts[0].timedSignals.map(item => item.kind), ['intent']);
});

test('a primary source review changes which offer gets credit for an observed development', () => {
  const now = new Date('2026-12-08T12:00:00Z');
  const records = [{ id: '12', attributes: { zipCode: '10001', recentFundingDate: '2026-12-04' } }];
  const contactRecords = [{ attributes: { zoominfoCompanyId: 12, jobTitle: 'VP of Operations and Engineering' } }];
  const unreviewed = cityLeads(buildSnapshot(null, records, [], now, [], { contactRecords }));
  assert.equal(evidencePlans(unreviewed, launch).length, 1);

  const signalReviews = [{ companyId: '12', kind: 'funding', date: '2026-12-04', offers: ['infrastructure'], sourceUrl: 'https://example.com/announcement' }];
  const reviewed = cityLeads(buildSnapshot(null, records, [], now, [], { contactRecords, signalReviews }));
  assert.equal(evidencePlans(reviewed, launch).length, 0);
  assert.equal(evidencePlans(reviewed, { offer: 'infrastructure' }).length, 1);
  assert.deepEqual(reviewed[0].events[0].sources, ['company', 'review']);
  assert.doesNotMatch(JSON.stringify(reviewed), /example\.com/);
});
