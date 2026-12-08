import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { districts } from '../public/market.js';

const origin = 'https://api.zoominfo.com';
const jsonApi = 'application/vnd.api+json';
const districtIds = new Set(districts.map(district => district.id));
const districtByZip = new Map(districts.map(district => [district.zip, district.id]));
const scoopKinds = new Map([
  ['facilities relocation / expansion', 'expansion'], ['executive move', 'leadership'],
  ['management move', 'leadership'], ['partnership', 'partnership'], ['product launch', 'launch'],
]);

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
  if (!credentials.accessToken && (!credentials.id || !credentials.secret)) throw new Error('Set Standard App client credentials or a temporary ZOOMINFO_ACCESS_TOKEN from Test API Access.');
  const basic = Buffer.from(`${credentials.id}:${credentials.secret}`).toString('base64');
  const token = credentials.accessToken ? { access_token: credentials.accessToken.trim() }
    : await send(request, '/gtm/oauth/v1/token', {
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

function collectRoles(records) {
  const results = new Map();
  for (const { attributes } of records) {
    const id = String(attributes?.zoominfoCompanyId ?? attributes?.company?.id);
    const title = attributes?.jobTitle ?? '';
    if (!/^-?\d+$/.test(id)) continue;
    const roles = [
      [/(chief financial|(?:^|\W)cfo(?:$|\W)|finance|financial planning|procurement|chief executive|(?:^|\W)ceo(?:$|\W)|founder)/i, 'economic'],
      [/(engineering|technology|information security|technical|architecture|(?:^|\W)(?:cto|cio|ciso)(?:$|\W))/i, 'technical'],
      [/(operations|enablement|customer success|program management|(?:^|\W)coo(?:$|\W))/i, 'operator'],
      [/(partnership|alliances|business development|ecosystem)/i, 'partner'],
    ].filter(([pattern]) => pattern.test(title)).map(([, role]) => role);
    if (roles.length) results.set(id, new Set([...(results.get(id) ?? []), ...roles]));
  }
  return results;
}

function profileOf(attributes) {
  const primary = attributes.primaryIndustryCode;
  const code = String(Array.isArray(primary) ? primary[0]?.id ?? '' : primary ?? '').toLowerCase();
  const count = Number(attributes.employeeCount);
  const sector = code.startsWith('financ') || code.startsWith('software.finance') || code.includes('fintech') ? 'finance'
    : code.startsWith('software') || code.startsWith('bizservice.techconsulting') ? 'software'
      : code.startsWith('bizservice') ? 'enterprise' : 'other';
  const size = count > 0 ? (count < 100 ? 'small' : count < 500 ? 'mid' : 'large') : 'unknown';
  return { sector, size };
}

function parentOf(attributes) {
  const value = String(attributes?.ultimateParentId || attributes?.parentId || '');
  return /^-?[1-9]\d*$/.test(value) ? value : null;
}

function collectEvidence(signalResults, scoopRecords, now) {
  const evidenceById = new Map();
  function append(id, kind, date) {
    if (!/^-?\d+$/.test(String(id))) return;
    const age = Math.floor((now.getTime() - Date.parse(date)) / 86400000);
    if (!kind || !Number.isInteger(age) || age < 0 || age > 90) return;
    if (!evidenceById.has(String(id))) evidenceById.set(String(id), new Map());
    const kinds = evidenceById.get(String(id));
    if (!kinds.has(kind) || age < kinds.get(kind)) kinds.set(kind, age);
  }
  function scoops(id, types, date) {
    for (const type of types ?? []) append(id, scoopKinds.get(String(type.type ?? type).toLowerCase()), date);
  }
  for (const record of signalResults) {
    if (record.status !== 'success' || !Array.isArray(record.signals)) continue;
    const id = record.company?.zoominfoCompanyId;
    for (const signal of record.signals) {
      if (signal.signalType === 'intent') append(id, 'intent', signal.date);
      if (signal.signalType === 'scoop') scoops(id, signal.details?.types, signal.date);
    }
  }
  for (const { attributes } of scoopRecords) {
    if (attributes) scoops(attributes.company?.id, attributes.types, attributes.publishedDate ?? attributes.originalPublishedDate);
  }
  return evidenceById;
}

export function buildSnapshot(assignments, records, signalResults = [], now = new Date(), scoopRecords = [], options = {}) {
  const matches = new Map();
  const detailsById = new Map();
  for (const record of records) {
    const domain = domainOf(record.attributes?.website);
    if (!/^-?\d+$/.test(String(record.id))) continue;
    const id = String(record.id);
    detailsById.set(id, { ...detailsById.get(id), ...record.attributes });
    if (!domain) continue;
    if (!matches.has(domain)) matches.set(domain, new Set());
    matches.get(domain).add(id);
  }
  const evidenceById = collectEvidence(signalResults, scoopRecords, now);
  const rolesById = collectRoles(options.contactRecords ?? []);
  const locations = assignments ?? [...detailsById].map(([id, attrs]) => ({
    id, district: districtByZip.get(String(attrs.zipCode ?? '').match(/^(\d{5})(?:-\d{4})?$/)?.[1]),
  }));
  const aliases = new Map();
  const parents = new Map([...detailsById].flatMap(([id, attrs]) => {
    const parent = parentOf(attrs);
    return parent && parent !== id ? [[id, parent]] : [];
  }));
  const referencedParents = new Set(parents.values());
  const groupAliases = new Map();
  function groupFor(id) {
    if (!parents.has(id) && !referencedParents.has(id)) return null;
    const visited = new Set();
    let root = id;
    while (parents.has(root) && !visited.has(root)) {
      visited.add(root);
      root = parents.get(root);
    }
    if (visited.has(root)) root = [...visited].sort()[0];
    if (!groupAliases.has(root)) groupAliases.set(root, `group-${groupAliases.size + 1}`);
    return groupAliases.get(root);
  }
  const seen = new Set();
  let missing = 0;
  const byDistrict = Object.fromEntries(districts.map(district => [district.id, { count: 0, signaled: 0, accounts: [] }]));
  for (const location of locations) {
    const { district } = location;
    const ids = location.id ? new Set([location.id]) : matches.get(location.domain);
    if (!district || ids?.size !== 1) { missing++; continue; }
    const [id] = ids;
    if (seen.has(`${district}/${id}`)) continue;
    seen.add(`${district}/${id}`);
    if (!aliases.has(id)) aliases.set(id, `private-${aliases.size + 1}`);
    const evidence = [...(evidenceById.get(id) ?? [])]
      .map(([kind, age]) => ({ kind, age })).sort((a, b) => a.age - b.age || a.kind.localeCompare(b.kind));
    const bucket = byDistrict[district];
    const group = groupFor(id);
    const alias = aliases.get(id);
    const roles = [...(rolesById.get(id) ?? [])].sort();
    const details = detailsById.get(id);
    if (options.guestIndex) options.guestIndex[alias] = { company: details?.name ?? '', domain: domainOf(details?.website) };
    bucket.accounts.push({ id: alias, ...profileOf(details), evidence, ...(group ? { group } : {}), ...(roles.length ? { roles } : {}) });
    bucket.count++;
    if (evidence.length) bucket.signaled++;
  }
  if (!aliases.size) throw new Error('No verified cohort assignments matched. Check the saved records and district ZIP list.');
  return {
    schema: 2, source: 'zoominfo', geography: assignments ? 'operator' : 'hq-zip',
    capturedAt: now.toISOString(), missing, unique: aliases.size, districts: byDistrict,
  };
}

export function unwrap(payload, key) {
  const values = Array.isArray(payload) ? payload : [payload];
  return values.flatMap(value => {
    const document = value?.content?.find?.(block => block.type === 'text');
    const parsed = document ? JSON.parse(document.text) : value;
    if (key === 'company' && Array.isArray(parsed?.data)) return parsed.data;
    if (key === 'company' && parsed?.totalEnriched != null) {
      return Object.entries(parsed).filter(([field, entry]) => /^company_\d+$/.test(field) && entry.success)
        .map(([, { data }]) => ({ id: data.id, attributes: { ...data, website: data.website ?? data.domain } }));
    }
    if (!Array.isArray(parsed?.[key])) throw new Error(`Expected a ZoomInfo response containing ${key}.`);
    return parsed[key];
  });
}

async function main() {
  const { values } = parseArgs({ options: {
    cohort: { type: 'string' }, mcp: { type: 'string', multiple: true }, signals: { type: 'string' },
    scoops: { type: 'string' }, hq: { type: 'boolean' }, contacts: { type: 'string', multiple: true },
    'guest-index': { type: 'boolean' }, 'auth-check': { type: 'string' },
  } });
  const credentials = { id: process.env.ZOOMINFO_CLIENT_ID, secret: process.env.ZOOMINFO_CLIENT_SECRET,
    accessToken: process.env.ZOOMINFO_ACCESS_TOKEN };
  if (values['auth-check']) {
    const domain = domainOf(values['auth-check']);
    if (!domain) throw new Error('Provide an exact business domain for the auth check.');
    await searchDomains([{ domain }], credentials);
    console.log('ZoomInfo authorized a Company Search request.');
    return;
  }
  if ((!values.cohort && !values.hq) || (values.hq && (!values.mcp || values.cohort))) {
    throw new Error('Use --cohort for domain assignments, or --hq --mcp for exact HQ ZIPs. Optional --signals and --scoops attach evidence.');
  }
  const json = async path => JSON.parse(await readFile(path, 'utf8'));
  const assignments = values.hq ? null : validateCohort(await json(values.cohort));
  const captures = async (paths, key) => (await Promise.all(paths.map(async path => unwrap(await json(path), key)))).flat();
  const records = values.mcp ? await captures(values.mcp, 'company') : await searchDomains(assignments, credentials);
  const signals = values.signals ? unwrap(await json(values.signals), 'results') : [];
  const scoops = values.scoops ? unwrap(await json(values.scoops), 'data') : [];
  const contactRecords = values.contacts ? await captures(values.contacts, 'data') : [];
  const guestIndex = values['guest-index'] ? {} : null;
  const snapshot = buildSnapshot(assignments, records, signals, new Date(), scoops, { contactRecords, guestIndex });
  const output = new URL('../.local/', import.meta.url);
  await mkdir(output, { recursive: true });
  const temp = new URL(`market-${process.pid}.json`, output);
  await writeFile(temp, JSON.stringify(snapshot, null, 2) + '\n', { flag: 'wx' });
  await rename(temp, new URL('market.json', output));
  if (guestIndex) await writeFile(new URL('guest-index.json', output), JSON.stringify(guestIndex, null, 2) + '\n');
  const triggers = Object.values(snapshot.districts).reduce((sum, district) => sum + district.signaled, 0);
  console.log(`Private snapshot created. ${snapshot.unique} unique matched accounts, ${triggers} district members with matched triggers, ${snapshot.missing} skipped.`);
  if (contactRecords.length) console.log(`${Object.values(snapshot.districts).flatMap(district => district.accounts).filter(account => account.roles?.length).length} district members have evidence of at least one buyer role.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
