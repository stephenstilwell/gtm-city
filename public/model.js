import { campaignCost, challenges, channels, districts, matchedSignal, phaseStarts } from './market.js';

export const defaults = {
  budget: 25000, target: 1000000, acv: 50000, conversion: 100,
  subway: 100, partner: 100, dinner: 100, sprint: 100,
};
export const bounds = {
  budget: [5000, 250000], target: [50000, 20000000], acv: [5000, 500000], conversion: [25, 200],
  subway: [0, 250], partner: [0, 250], dinner: [0, 250], sprint: [0, 250],
};

export function validAssumptions(input) {
  return Object.fromEntries(Object.entries(bounds).map(([key, [min, max]]) => {
    const value = input?.[key] == null || input[key] === '' ? NaN : Number(input[key]);
    return [key, Number.isFinite(value) && value >= min && value <= max ? value : defaults[key]];
  }));
}

export function validMoves(moves, budget, challenge = challenges.launch) {
  let spent = 0;
  const seen = new Set();
  return (Array.isArray(moves) ? moves : []).filter(move => {
    if (!Array.isArray(move) || move.length < 2 || move.length > 3) return false;
    const [district, channel, phase = 1] = move;
    const item = channels.find(candidate => candidate.id === channel);
    const key = `${district}/${channel}`;
    if (!item || !districts.some(candidate => candidate.id === district) || seen.has(key) || !Number.isInteger(phase) || phase < 1 || phase > 4) return false;
    const cost = campaignCost(item, challenge);
    if (spent + cost > budget) return false;
    seen.add(key);
    spent += cost;
    return true;
  });
}

function clamp(value, lower, upper) { return Math.max(lower, Math.min(upper, value)); }

export function seededDraw(seed, key) {
  let hash = 2166136261;
  for (const char of `${seed}/${key}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

export function opportunityDistribution(probabilities) {
  const distribution = new Float64Array(probabilities.length + 1);
  distribution[0] = 1;
  for (const [index, probability] of probabilities.entries()) {
    for (let total = index + 1; total >= 0; total--) {
      distribution[total] = distribution[total] * (1 - probability) + (total > 0 ? distribution[total - 1] * probability : 0);
    }
  }
  return distribution;
}

function quantile(distribution, threshold) {
  let sum = 0;
  for (const [k, probability] of distribution.entries()) {
    sum += probability;
    if (sum >= threshold) return k;
  }
  return distribution.length - 1;
}

function eventAffinity(account, event, day, channel) {
  if (!event.sectors.includes(account.sector)) return 0;
  if (channel === 'subway') return Math.max(0, Math.min(day + 5, event.end) - Math.max(day, event.start) + 1) / 6;
  return day >= event.start && day <= event.end ? 1 : 0;
}

export function simulate(moves, assumptions, market, stationByDistrict = {}, options = {}) {
  const { challenge = challenges.launch, seed = 1, uncertainty = true, signalBlind = false } = options;
  const inputs = validAssumptions(assumptions);
  const { budget, target, acv, conversion } = inputs;
  const phases = phaseStarts(challenge);
  const accepted = validMoves(moves, budget, challenge);
  const scheduled = accepted.map(([district, channelId, phase = 1]) => {
    const channel = channels.find(item => item.id === channelId);
    const day = phases[phase - 1];
    return { district, channel, phase, day, due: day + channel.lag, cost: campaignCost(channel, challenge) };
  }).sort((a, b) => a.day - b.day || a.channel.id.localeCompare(b.channel.id) || a.district.localeCompare(b.district));
  const spent = scheduled.reduce((sum, item) => sum + item.cost, 0);
  const touches = [];
  const engaged = new Map();
  const allAccounts = new Map(Object.values(market.districts).flatMap(district => district.accounts.map(account => [account.id, account])));
  const audience = new Set();
  for (const campaign of scheduled) {
    const { district, channel, day, due } = campaign;
    const events = challenge.events.filter(event => event.district === district);
    const footfall = stationByDistrict[district]?.entries;
    const stationFactor = Number.isFinite(footfall) && footfall >= 0 ? clamp(Math.sqrt(footfall / 45000), 0.55, 1.35) : 1;
    const local = new Map((market.districts[district]?.accounts ?? []).map(account => [account.id, account]));
    const candidates = new Map(local);
    for (const account of allAccounts.values()) {
      if (candidates.has(account.id)) continue;
      const guest = ['subway', 'partner'].includes(channel.id) && events.some(event =>
        event.guestRate && eventAffinity(account, event, day, channel.id) > 0 &&
        seededDraw(0, `${event.name}/${account.id}`) < event.guestRate);
      const previousGuest = channel.id === 'sprint' && engaged.get(account.id)?.some(touch => touch.district === district &&
        day > touch.day && day - touch.day <= 12 && touch.channel !== channel.id);
      if (guest || previousGuest) candidates.set(account.id, account);
    }
    const scored = [...candidates.values()].map(account => {
      const signal = signalBlind ? null : (Object.hasOwn(account, 'relevant') ? account.relevant : matchedSignal(account));
      const readiness = signal ? clamp(1 - (signal.age + day - 1) / 90, 0, 1) : 0;
      const prior = engaged.get(account.id) ?? [];
      const earlier = prior.filter(touch => day > touch.day && day - touch.day <= 12 && touch.channel !== channel.id);
      const warmth = channel.id === 'sprint' ? Math.max(0, ...earlier.map(touch => (1 - (day - touch.day) / 13) * Math.min(1, touch.rate * 9))) : 0;
      const event = events.find(item => eventAffinity(account, item, day, channel.id) > 0);
      return { account, readiness, warmth, affinity: event ? eventAffinity(account, event, day, channel.id) : 0 };
    }).sort((a, b) => b.readiness + b.warmth - a.readiness - a.warmth || a.account.id.localeCompare(b.account.id));
    const reached = scored.slice(0, channel.capacity);
    let warm = 0;
    let matched = 0;
    let eventMatched = 0;
    let guestCount = 0;
    for (const { account, readiness, warmth, affinity } of reached) {
      const [base, high] = channel.rates;
      const eventFactor = 1 + affinity * ({ subway: 0.65, partner: 0.8, dinner: 0.22, sprint: 0 }[channel.id]);
      const geography = channel.id === 'subway' ? stationFactor : 1;
      const rate = clamp((base + (high - base) * readiness) * geography * eventFactor *
        (1 + 0.65 * warmth) * inputs[channel.id] * conversion / 10000, 0, 0.85);
      if (warmth > 0) warm++;
      if (readiness > 0) matched++;
      if (affinity > 0) eventMatched++;
      if (!local.has(account.id)) guestCount++;
      if (rate === 0) continue;
      audience.add(account.id);
      const touch = { id: account.id, district, channel: channel.id, day, due, rate };
      touches.push(touch);
      if (!engaged.has(account.id)) engaged.set(account.id, []);
      engaged.get(account.id).push(touch);
    }
    Object.assign(campaign, { reached: reached.length, matched, warm, eventMatched, guestCount, event: events.find(event =>
      channel.id === 'subway' ? day <= event.end && day + 5 >= event.start : day >= event.start && day <= event.end) ?? null });
  }
  touches.sort((a, b) => a.due - b.due || a.channel.localeCompare(b.channel) || a.district.localeCompare(b.district));
  const districtResults = Object.fromEntries(districts.map(({ id }) => [id, {
    pipeline: 0, moves: scheduled.filter(campaign => campaign.district === id).length,
  }]));
  const covered = new Map();
  const series = [{ day: 0, pipeline: 0, realized: 0, spent: 0, active: 0 }];
  let opportunities = 0;
  let realized = 0;
  let overlap = 0;
  let cursor = 0;
  for (let day = 1; day <= challenge.days; day++) {
    for (; touches[cursor]?.due === day; cursor++) {
      const touch = touches[cursor];
      const previous = covered.get(touch.id) ?? 0;
      const increment = (1 - previous) * touch.rate;
      const next = previous + increment;
      const draw = seededDraw(seed, touch.id);
      if (draw >= previous && draw < next) realized += acv;
      opportunities += increment;
      overlap += previous * touch.rate;
      districtResults[touch.district].pipeline += increment * acv;
      covered.set(touch.id, next);
    }
    const active = scheduled.filter(campaign => campaign.day <= day);
    const actualSpend = active.reduce((sum, item) => sum + item.cost, 0);
    series.push({ day, pipeline: Math.round(opportunities * acv), realized, spent: actualSpend, active: active.length });
  }
  const distribution = uncertainty ? opportunityDistribution([...covered.values()]) : null;
  const goal = Math.ceil(target / acv);
  return {
    ...series.at(-1), spent, remaining: budget - spent, opportunities, target, districtResults, series,
    campaigns: scheduled, overlap: Math.round(overlap * 10) / 10, unique: covered.size, audience: audience.size,
    lower: distribution ? quantile(distribution, 0.1) * acv : null,
    upper: distribution ? quantile(distribution, 0.9) * acv : null,
    goalChance: distribution ? distribution.subarray(goal).reduce((sum, probability) => sum + probability, 0) : null,
  };
}
