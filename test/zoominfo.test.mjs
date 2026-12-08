import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSnapshot, searchDomains, unwrap, validateCohort } from '../scripts/zoominfo.mjs';

const accounts = [{ domain: 'https://www.example.net/', district: 'flatiron' }, { domain: 'example.com', district: 'fidi' }];
const records = [
  { id: '-123', attributes: { website: 'www.example.net', name: 'Example private record' } },
  { id: '2', attributes: { website: 'example.com' } },
  { id: '3', attributes: { website: 'example.com' } },
];

test('joins company and recent signal evidence by ID and omits raw ZoomInfo data', () => {
  const assignments = validateCohort({ accounts: [...accounts, { domain: 'example.net', district: 'midtown' }] });
  const signals = [{ status: 'success', company: { zoominfoCompanyId: -123 }, signals: [
    { date: '2026-06-01', signalType: 'intent' }, { date: '2026-12-03', signalType: 'scoop', summary: 'private', details: { types: [{ type: 'Executive Move' }] } },
  ] }];
  const snapshot = buildSnapshot(assignments, records, signals, new Date('2026-12-07'));
  assert.equal(snapshot.missing, 1);
  assert.equal(snapshot.districts.fidi.count, 0);
  assert.deepEqual(snapshot.districts.flatiron.accounts, [{ id: 'private-1', sector: 'other', size: 'unknown', evidence: [{ kind: 'leadership', age: 4 }],
    developments: [{ kind: 'leadership', date: '2026-12-03', sources: ['scoop'] }] }]);
  assert.deepEqual(snapshot.districts.midtown.accounts, snapshot.districts.flatiron.accounts);
  assert.doesNotMatch(JSON.stringify(snapshot), /-123|example|summary/);
});

test('exact ZIP replay ingests redeemed search and enrichment shapes, classifies and deduplicates Scoops', () => {
  const enriched = unwrap({
    totalEnriched: 1, company_1: { success: true, data: { id: 12, zipCode: '10001-4000', employeeCount: '250', primaryIndustryCode: [{ id: 'software.finance', name: 'Financial Software' }] } },
  }, 'company');
  const scoop = (date, type, id = 12) => ({ attributes: { company: { id }, types: [{ type }], publishedDate: date } });
  const snapshot = buildSnapshot(null, [...enriched, { id: '2', attributes: { zipCode: '10003' } }], [], new Date('2026-12-07'), [
    scoop('2026-12-03', 'Partnership'), scoop('2026-12-06', 'Partnership'), scoop('2026-12-01', 'Open Position'), scoop('2026-12-08', 'Product Launch'), scoop('2026-12-01', 'Executive Move', 11),
  ]);
  assert.equal(snapshot.missing, 1);
  assert.equal(snapshot.geography, 'hq-zip');
  const [account] = snapshot.districts.hudson.accounts;
  assert.equal(account.sector, 'finance');
  assert.deepEqual(account.evidence, [{ kind: 'partnership', age: 1 }, { kind: 'hiring', age: 6 }]);
  assert.equal(account.developments.filter(item => item.kind === 'partnership').length, 2);
});

test('the Living City capture deduplicates evidence, preserves dated provenance and omits source text', () => {
  const record = { id: '8', attributes: { name: 'Licensed company', zipCode: '11249', primaryIndustryCode: 'retail', recentFundingDate: '2026-12-01' } };
  const signals = [{ status: 'success', company: { zoominfoCompanyId: 8 }, signals: [
    { signalType: 'news', date: '2026-12-01', details: { categories: ['FUNDING'], title: 'Licensed article' } },
    { signalType: 'news', date: '2026-12-03', details: { categories: ['GENERAL_NEWS'] } },
    { signalType: 'intent', date: '2026-12-09', details: {} },
  ] }];
  const scoops = [{ attributes: { company: { id: 8 }, types: [{ type: 'Divestiture' }], originalPublishedDate: '2026-11-20', publishedDate: '2026-12-04' } }];
  const market = buildSnapshot(null, [record], signals, new Date('2026-12-07'), scoops, { technology: [{ family: 'warehouse', data: [{ id: '8' }, { id: '9' }] }] });
  const [account] = market.districts.williamsburg.accounts;
  assert.equal(account.sector, 'retail');
  assert.deepEqual(account.technology, ['warehouse']);
  assert.deepEqual(account.developments, [{ kind: 'funding', date: '2026-12-01', sources: ['company', 'news'] },
    { kind: 'acquisition', date: '2026-11-20', sources: ['scoop'] }]);
  assert.doesNotMatch(JSON.stringify(market), /Licensed|title|person/);
});

test('exchanges app credentials once and sends exact-domain searches through the documented path', async () => {
  const calls = [];
  const request = async (url, options) => {
    calls.push({ url, options });
    return Response.json(calls.length === 1 ? { access_token: 'test-token' } : { data: records.slice(0, 1) });
  };
  const assignments = validateCohort({ accounts: [accounts[0], { domain: 'example.net', district: 'midtown' }] });
  assert.deepEqual(await searchDomains(assignments, { id: 'test', secret: 'secret' }, request), records.slice(0, 1));
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url.pathname, '/gtm/oauth/v1/token');
  assert.equal(calls[0].options.body.get('scope'), 'api:data:company');
  assert.equal(calls[1].url.pathname, '/gtm/data/v1/companies/search');
  assert.equal(calls[1].options.headers.Authorization, 'Bearer test-token');
  assert.deepEqual(JSON.parse(calls[1].options.body).data.attributes, { companyWebsite: 'example.net' });
});

test('reports entitlement errors without including the remote response body', async () => {
  const request = async () => new Response('private data', { status: 403 });
  await assert.rejects(searchDomains(accounts, { id: 'test', secret: 'secret' }, request), error => {
    assert.match(error.message, /HTTP 403/);
    assert.doesNotMatch(error.message, /private data/);
    return true;
  });
});

test('private snapshots use a common alias for children and their matched parent', () => {
  const data = [
    { id: '19553202', attributes: { zipCode: '10036' } },
    { id: '59819368', attributes: { zipCode: '10001', ultimateParentId: 19553202 } },
    { id: '32877123', attributes: { zipCode: '10010', parentId: 19553202 } },
  ];
  const snapshot = buildSnapshot(null, data);
  const group = snapshot.districts.midtown.accounts[0].group;
  assert.match(group, /^group-\d+$/);
  assert.equal(snapshot.districts.hudson.accounts[0].group, group);
  assert.equal(snapshot.districts.flatiron.accounts[0].group, group);
  assert.doesNotMatch(JSON.stringify(snapshot), /19553202|59819368|32877123/);
});

test('contact preview yields role coverage without retaining names, contact IDs or titles', () => {
  const company = { id: '102', attributes: { zipCode: '10010', name: 'Example Company', website: 'https://example.com' } };
  const guestIndex = {};
  const roles = [
    { id: 'secret-contact', attributes: { company: { id: 102 }, firstName: 'Iris', jobTitle: 'VP of Engineering' } },
    { attributes: { zoominfoCompanyId: '102', jobTitle: 'Chief Financial Officer' } },
    { attributes: { company: { id: 103 }, jobTitle: 'VP of Partnerships' } },
  ];
  const snapshot = buildSnapshot(null, [company], [], new Date(), [], { contactRecords: roles, guestIndex });
  assert.deepEqual(snapshot.districts.flatiron.accounts[0].roles, ['economic', 'technical']);
  assert.doesNotMatch(JSON.stringify(snapshot), /Example Company|Engineering|secret-contact|Iris/);
  assert.equal(guestIndex['private-1'].domain, 'example.com');
});

test('a temporary test token can verify company access in one search request', async () => {
  let calls = 0;
  const result = await searchDomains([{ domain: 'example.com' }], { accessToken: ' sample-token ' }, async (url, options) => {
    calls++;
    assert.equal(url.pathname, '/gtm/data/v1/companies/search');
    assert.equal(options.headers.Authorization, 'Bearer sample-token');
    assert.equal(JSON.parse(options.body).data.attributes.companyWebsite, 'example.com');
    return Response.json({ data: [] });
  });
  assert.deepEqual(result, []);
  assert.equal(calls, 1);
});
