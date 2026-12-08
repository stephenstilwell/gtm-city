import { applyIcp, buyerRoles, challenges, channels, districts, sectors, sizeBands, triggers, validateIcp } from './market.js';
import { bounds, simulate } from './model.js';

const clean = (value, length) => typeof value === 'string' ? value.trim().slice(0, length) : '';
const integer = (value, [min, max]) => {
  const n = value === '' || value == null ? NaN : Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};
const sectorCodes = { software: ['software', 'bizservice.techconsulting'], finance: ['finance', 'software.finance'], enterprise: ['bizservice'],
  health: ['healthservices', 'software.health'], retail: ['retail'] };
const headcounts = { small: [1, 99], mid: [100, 499], large: [500, null] };

export function validLaunch(input) {
  const product = clean(input?.product, 70);
  const objective = clean(input?.objective, 220);
  const buyer = clean(input?.buyer, 80);
  const start = clean(input?.start, 10);
  const stamp = /^\d{4}-\d{2}-\d{2}$/.test(start) ? Date.parse(start + 'T00:00:00Z') : NaN;
  const days = integer(input?.days, [14, 90]);
  const budget = integer(input?.budget, bounds.budget);
  const target = integer(input?.target, bounds.target);
  const acv = integer(input?.acv, bounds.acv);
  const waveCapacity = integer(input?.waveCapacity, [1, 8]);
  const dinnerSeats = integer(input?.dinnerSeats, [1, 50]);
  const dinnerCost = integer(input?.dinnerCost, [500, 100000]);
  const costs = Object.fromEntries(channels.filter(channel => channel.id !== 'dinner').map(channel => [channel.id,
    integer(input?.costs?.[channel.id] ?? input?.[`${channel.id}Cost`] ?? channel.cost, [500, 100000])]));
  if (!product || !objective || !buyer || !Number.isFinite(stamp) ||
      new Date(stamp).toISOString().slice(0, 10) !== start ||
      [days, budget, target, acv, waveCapacity, dinnerSeats, dinnerCost, ...Object.values(costs)].includes(null)) return null;
  const profile = validateIcp(input?.profile ?? input);
  const role = Object.hasOwn(buyerRoles, input?.role) ? input.role : 'economic';
  const requireRole = input?.requireRole === true || input?.requireRole === 'on';
  return { product, objective, buyer, start, days, budget, target, acv, waveCapacity, dinnerSeats, dinnerCost, costs, profile, role, requireRole };
}

export function launchChallenge(plan) {
  const base = challenges.founder;
  return plan ? {
    ...base, brief: plan.objective, days: plan.days, start: plan.start, budget: plan.budget, target: plan.target, acv: plan.acv,
    waveCapacity: plan.waveCapacity, capacity: { dinner: plan.dinnerSeats }, costs: { ...plan.costs, dinner: plan.dinnerCost },
    guestRole: plan.role, requireGuestRole: plan.requireRole,
  } : base;
}

export function dateForDay(start, day) {
  if (!start || !day) return '';
  const date = Date.parse(start + 'T00:00:00Z') + (day - 1) * 86400000;
  return Number.isFinite(date) ? new Date(date).toISOString().slice(0, 10) : '';
}

export function marketAtLaunch(market, start) {
  if (market.source !== 'zoominfo' || !start || !market.capturedAt) return market;
  const offset = Math.floor((Date.parse(start + 'T00:00:00Z') - Date.parse(market.capturedAt.slice(0, 10) + 'T00:00:00Z')) / 86400000);
  if (!(offset > 0)) return market;
  return { ...market, districts: Object.fromEntries(Object.entries(market.districts).map(([district, row]) => [district, {
    ...row, accounts: row.accounts.map(account => ({ ...account, evidence: (account.evidence ?? []).map(signal => ({ ...signal, age: signal.age + offset })) })),
  }])) };
}

export function cohortRequest(launch, profile) {
  const [employeeRangeMinimum, employeeRangeMaximum] = headcounts[profile.size] ?? [];
  return {
    version: 1, product: launch.product, objective: launch.objective, buyer: launch.buyer, start: launch.start,
    role: launch.role, trigger: profile.trigger, locations: districts.map(({ id, zip }) => ({ district: id, zipCode: zip })),
    companyFilters: {
      locationSearchType: 'HQ', metroRegion: 'usa.newyork.newyork',
      ...(sectorCodes[profile.sector] ? { industryList: sectorCodes[profile.sector] } : {}),
      ...(employeeRangeMinimum ? { employeeRangeMinimum } : {}),
      ...(employeeRangeMaximum ? { employeeRangeMaximum } : {}),
    },
    limits: { companyRowsPerDistrict: 4, initiallyRedeem: false },
  };
}

const knownChannels = new Set(channels.map(channel => channel.id));
export const outcomesHeader = 'channel,accounts_reached,qualified_opportunities,closed_won,spend_usd';
export const cohortHeader = 'district,account_key,sector,size,group_key,trigger,age_days,role';

function csv(input, header, maxRows) {
  if (typeof input !== 'string' || input.length > 200000) throw new Error('Use a CSV under 200 KB.');
  const lines = input.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const columns = header.split(',');
  const normalize = line => line.split(',').map(value => value.trim().replace(/^"([^"]*)"$/, '$1'));
  if (normalize(lines.shift() ?? '').join(',') !== header || !lines.length || lines.length > maxRows) {
    throw new Error(`Use the required header and 1–${maxRows} data rows.`);
  }
  return lines.map((line, index) => {
    const parts = normalize(line);
    if (parts.length !== columns.length) throw new Error(`Check the columns in row ${index + 2}.`);
    return parts;
  });
}

export function parseOutcomes(input) {
  const totals = new Map();
  for (const [channel, reached, qualified, won, spent] of csv(input, outcomesHeader, 500)) {
    const n = integer(reached, [1, 10000000]);
    const q = integer(qualified, [0, n ?? 0]);
    const w = integer(won, [0, q ?? 0]);
    const cost = spent && /^\d+(?:\.\d{1,2})?$/.test(spent) ? Number(spent) : NaN;
    if (!knownChannels.has(channel) || n == null || q == null || w == null || !Number.isFinite(cost) || cost > 1000000000) {
      throw new Error('Check channel IDs, counts, or spend. Closed won must be within qualified, and qualified within reached.');
    }
    const previous = totals.get(channel) ?? { channel, n: 0, q: 0, won: 0, spend: 0 };
    totals.set(channel, { channel, n: previous.n + n, q: previous.q + q, won: previous.won + w, spend: previous.spend + cost });
  }
  return [...totals.values()];
}

export function calibrateOutcomes(observed, overallConversion = 100) {
  return observed.map(row => {
    const channel = channels.find(item => item.id === row.channel);
    const rate = row.q / row.n;
    const z = 1.959964;
    const center = rate + z ** 2 / (2 * row.n);
    const spread = z * Math.sqrt((rate * (1 - rate) + z ** 2 / (4 * row.n)) / row.n);
    const weight = 1 + z ** 2 / row.n;
    const prior = 30;
    const base = channel.rates[0];
    const effective = (row.q + prior * base) / (row.n + prior) / base;
    const applied = Math.min(250, Math.round(effective * 10000 / overallConversion));
    return { ...row, rate, lower: Math.max(0, (center - spread) / weight), upper: Math.min(1, (center + spread) / weight), applied };
  });
}

const opaque = /^[\w-]{1,42}$/;
export function parseCohort(input) {
  const accounts = new Map();
  const memberships = new Set();
  const groups = new Map();
  const market = { source: 'crm', districts: {} };
  for (const [district, key, sector, size, group, trigger, age, role] of csv(input, cohortHeader, 700)) {
    const days = integer(age, [0, 365]);
    if (!districts.some(item => item.id === district) || !opaque.test(key) ||
        !Object.hasOwn(sectors, sector) || !Object.hasOwn(sizeBands, size) ||
        (group && !opaque.test(group)) || (trigger && (!Object.hasOwn(triggers, trigger) || days == null)) ||
        (role && !Object.hasOwn(buyerRoles, role))) throw new Error('Use the documented district, sector, size, trigger, and role values.');
    const signature = [sector, size, group, trigger, age, role].join('/');
    if (!accounts.has(key)) {
      if (group && !groups.has(group)) groups.set(group, `crm-group-${groups.size + 1}`);
      accounts.set(key, { signature, value: {
        id: `crm-account-${accounts.size + 1}`, sector, size,
        evidence: trigger ? [{ kind: trigger, age: days }] : [],
        roles: role ? [role] : [], ...(group ? { group: groups.get(group) } : {}),
      } });
    }
    const account = accounts.get(key);
    if (account.signature !== signature) throw new Error('Repeated account keys must have consistent attributes.');
    const member = `${district}/${account.value.id}`;
    if (memberships.has(member)) continue;
    memberships.add(member);
    market.districts[district] ??= { accounts: [] };
    market.districts[district].accounts.push(account.value);
  }
  return market;
}

export function evidenceLab({ market, profile, moves, assumptions, challenge, stations }) {
  const qualified = applyIcp(market, profile);
  const countOnly = new Set(Object.values(qualified.districts).flatMap(row => row.accounts.map(account => account.id)));
  const open = applyIcp(market, { ...profile, sector: '', size: '' });
  const options = { challenge, summary: true, countOnly };
  return [
    { id: 'full', title: 'Active evidence', description: 'Current profile, known parents, trigger effects and account ranking.', market: qualified },
    { id: 'fit', title: 'Open the firmographic gate', description: 'Any sector and size can take a campaign slot. Pipeline still counts only accounts in your original target profile.', market: open },
    { id: 'group', title: 'Treat subsidiaries separately', description: 'Account opportunities and dinner seats are counted separately where parent IDs were available.', market: qualified, change: { ignoreHierarchy: true } },
    { id: 'signal', title: 'Remove signal response lift', description: 'Signals still inform account order. Qualified response uses cold rates before channel, event, and follow-up effects.', market: qualified, change: { signalResponse: false } },
    { id: 'priority', title: 'Use an unranked account order', description: 'A stable ordering replaces trigger, prior-touch and role priority. Response and audience assumptions stay on.', market: qualified, change: { prioritize: false } },
  ].map(row => ({ id: row.id, title: row.title, description: row.description, ...simulate(moves, assumptions, row.market, stations, { ...options, ...row.change }) }));
}
