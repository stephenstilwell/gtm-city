import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { districts } from '../public/market.js';

const origin = 'https://api.zoominfo.com';
const jsonApi = 'application/vnd.api+json';
const districtIds = new Set(districts.map(district => district.id));

export function domainOf(value) {
  try {
    const raw = String(value ?? '').trim();
    const host = new URL(raw.includes('://') ? raw : 'https://' + raw).hostname.replace(/^www\./, '');
    return /^[\w-]+(?:\.[\w-]+)+$/.test(host) ? host : '';
  } catch { return ''; }
}

export function validateCohort(cohort) {
  if (!Array.isArray(cohort?.accounts) || cohort.accounts.length < 1 || cohort.accounts.length > 30) {
    throw new Error('Cohort must include 1–30 account assignments.');
  }
  const assignments = cohort.accounts.map(entry => ({ domain: domainOf(entry.domain), district: entry.district }));
  if (assignments.some(entry => !entry.domain || !districtIds.has(entry.district))) {
    throw new Error('Every account needs a valid domain and a supported district ID.');
  }
  return assignments;
}

async function send(request, path, options) {
  const response = await request(new URL(path, origin), {
    ...options, signal: AbortSignal.timeout(15000), redirect: 'error',
  });
  if (!response.ok) {
    const retryAfter = response.headers.get('retry-after');
    throw new Error(`ZoomInfo ${path.split('?')[0]} returned HTTP ${response.status}${retryAfter ? ` (Retry-After: ${retryAfter})` : ''}.`);
  }
  return response.json();
}

export async function searchDomains(assignments, credentials, request = fetch) {
  if (!credentials.id || !credentials.secret) throw new Error('Set ZOOMINFO_CLIENT_ID and ZOOMINFO_CLIENT_SECRET for your Standard App.');
  const basic = Buffer.from(`${credentials.id}:${credentials.secret}`).toString('base64');
  const token = await send(request, '/gtm/oauth/v1/token', {
    method: 'POST', headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'api:data:company' }),
  });
  if (typeof token.access_token !== 'string' || !token.access_token) throw new Error('ZoomInfo did not issue an access token.');
  const records = [];
  for (const companyWebsite of new Set(assignments.map(entry => entry.domain))) {
    const page = await send(request, '/gtm/data/v1/companies/search?page%5Bsize%5D=10', {
      method: 'POST', headers: { Authorization: `Bearer ${token.access_token}`, 'Content-Type': jsonApi, Accept: jsonApi },
      body: JSON.stringify({ data: { type: 'CompanySearch', attributes: { companyWebsite } } }),
    });
    if (!Array.isArray(page.data)) throw new Error('Unexpected ZoomInfo company search response.');
    records.push(...page.data);
  }
  return records;
}

export function buildSnapshot(assignments, records, signalResults = [], now = new Date()) {
  const matches = new Map();
  for (const record of records) {
    const domain = domainOf(record.attributes?.website);
    if (!domain || !/^-?\d+$/.test(String(record.id))) continue;
    if (!matches.has(domain)) matches.set(domain, new Set());
    matches.get(domain).add(String(record.id));
  }
  const signalsById = new Map();
  for (const record of signalResults) {
    if (record.status !== 'success' || !Array.isArray(record.signals)) continue;
    const valid = record.signals.find(entry => {
      const age = now.getTime() - Date.parse(entry.date);
      return ['intent', 'scoop', 'news'].includes(entry.signalType) && age >= 0 && age <= 90 * 86400000;
    });
    if (valid) signalsById.set(String(record.company?.zoominfoCompanyId), valid.signalType);
  }
  const aliases = new Map();
  const seen = new Set();
  let missing = 0;
  const byDistrict = Object.fromEntries(districts.map(district => [district.id, { count: 0, signaled: 0, accounts: [] }]));
  for (const { domain, district } of assignments) {
    const ids = matches.get(domain);
    if (ids?.size !== 1) { missing++; continue; }
    const [id] = ids;
    if (seen.has(`${district}/${id}`)) continue;
    seen.add(`${district}/${id}`);
    if (!aliases.has(id)) aliases.set(id, `private-${aliases.size + 1}`);
    const signal = signalsById.get(id) ?? null;
    const bucket = byDistrict[district];
    bucket.accounts.push({ id: aliases.get(id), signal });
    bucket.count++;
    if (signal) bucket.signaled++;
  }
  if (!aliases.size) throw new Error('No unambiguous domains matched. Check the cohort and search response.');
  return { source: 'zoominfo', capturedAt: now.toISOString(), missing, districts: byDistrict };
}

function unwrap(payload, key) {
  const values = Array.isArray(payload) ? payload : [payload];
  return values.flatMap(value => {
    const document = value?.content?.find?.(block => block.type === 'text');
    const parsed = document ? JSON.parse(document.text) : value;
    if (!Array.isArray(parsed?.[key])) throw new Error(`Expected a ZoomInfo response containing ${key}.`);
    return parsed[key];
  });
}

async function main() {
  const { values } = parseArgs({ options: {
    cohort: { type: 'string' }, mcp: { type: 'string' }, signals: { type: 'string' },
  } });
  if (!values.cohort) throw new Error('Usage: npm run data:zoominfo -- --cohort .local/cohort.json [--mcp .local/companies.json] [--signals .local/signals.json]');
  const json = async path => JSON.parse(await readFile(path, 'utf8'));
  const assignments = validateCohort(await json(values.cohort));
  const records = values.mcp ? unwrap(await json(values.mcp), 'data') : await searchDomains(assignments, {
    id: process.env.ZOOMINFO_CLIENT_ID, secret: process.env.ZOOMINFO_CLIENT_SECRET,
  });
  const signals = values.signals ? unwrap(await json(values.signals), 'results') : [];
  const snapshot = buildSnapshot(assignments, records, signals);
  const output = new URL('../.local/', import.meta.url);
  await mkdir(output, { recursive: true });
  const temp = new URL(`market-${process.pid}.json`, output);
  await writeFile(temp, JSON.stringify(snapshot, null, 2) + '\n', { flag: 'wx' });
  await rename(temp, new URL('market.json', output));
  console.log(`Private snapshot created. ${snapshot.missing} of ${assignments.length} assignments lacked an unambiguous match.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
