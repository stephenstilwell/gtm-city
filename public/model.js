import { campaignCapacity, campaignCost, challenges, channels, districts, matchedSignal, phaseStarts } from './market.js';

export const defaults = {
  budget: 25000, target: 1000000, acv: 50000, conversion: 100,
  subway: 100, partner: 100, dinner: 100, sprint: 100,
};
export const bounds = {
  budget: [1000, 250000], target: [1000, 20000000], acv: [1000, 500000], conversion: [25, 200],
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
  const scheduled = [0, 0, 0, 0];
  return (Array.isArray(moves) ? moves : []).filter(move => {
    if (!Array.isArray(move) || move.length < 2 || move.length > 3) return false;
    const [district, channel, phase = 1] = move;
    const item = channels.find(candidate => candidate.id === channel);
    const key = `${district}/${channel}`;
    if (!item || !districts.some(candidate => candidate.id === district) || seen.has(key) || !Number.isInteger(phase) || phase < 1 || phase > 4) return false;
    const cost = campaignCost(item, challenge);
    if (spent + cost > budget || (challenge.waveCapacity && scheduled[phase - 1] >= challenge.waveCapacity)) return false;
    seen.add(key);
    spent += cost;
    scheduled[phase - 1]++;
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

const eventLift = { subway: 0.65, partner: 0.8, dinner: 0.22, sprint: 0 };

function roleKnown(account, day, role) {
  return role && account.roles?.includes(role) && (!account.rolesSince || account.rolesSince <= day);
}

function signalReadiness(account, day, trigger) {
  const readiness = signal => clamp(1 - (signal.age + day - 1) / 90, 0, 1) * (signal.strength ?? 1);
  if (account.timedSignals) {
    return Math.max(0, ...account.timedSignals.filter(item => item.since <= day && (!trigger || trigger === item.kind)).map(readiness));
  }
  const signal = Object.hasOwn(account, 'relevant') ? account.relevant : matchedSignal(account);
  return signal ? readiness(signal) : 0;
}

export function prepareSimulation(market, stations, challenge, signalBlind = false, prioritize = true) {
  const accounts = new Map(Object.values(market.districts).flatMap(district =>
    district.accounts.map(account => [account.id, account])));
  const cache = new Map();
  const neutralRank = new Map();
  if (!prioritize) for (const account of accounts.values()) neutralRank.set(account.id, seededDraw(0, `unranked/${account.id}`));
  const rank = prioritize ? ((a, b) => b.priority + (b.rankWarmth ?? 0) - a.priority - (a.rankWarmth ?? 0) || a.account.id.localeCompare(b.account.id))
    : ((a, b) => neutralRank.get(a.account.id) - neutralRank.get(b.account.id) || a.account.id.localeCompare(b.account.id));
  const assess = (account, events, day, channel) => {
    const readiness = signalBlind ? 0 : signalReadiness(account, day, market.icp?.trigger);
    const affinity = Math.max(0, ...events.filter(event => !event.competing).map(event => eventAffinity(account, event, day, channel)));
    const competition = Math.max(0, ...events.filter(event => event.competing).map(event => eventAffinity(account, event, day, channel)));
    const roleFit = channel === 'dinner' && roleKnown(account, day, challenge.guestRole);
    return { account, readiness, affinity, competition, priority: readiness + (roleFit ? 0.25 : 0) };
  };
  return {
    accounts,
    rank,
    campaign(district, channel, day) {
      const key = `${district}/${channel}/${day}`;
      if (!cache.has(key)) {
        const events = challenge.events.filter(event => event.district === district);
        const entries = stations[district]?.entries;
        const stationFactor = Number.isFinite(entries) && entries >= 0 ? clamp(Math.sqrt(entries / 45000), 0.55, 1.35) : 1;
        const local = new Set((market.districts[district]?.accounts ?? []).map(account => account.id));
        const dinnerGate = channel === 'dinner' && challenge.requireGuestRole;
        const candidates = [...local].map(id => accounts.get(id))
          .filter(account => !dinnerGate || roleKnown(account, day, challenge.guestRole))
          .map(account => assess(account, events, day, channel));
        if (channel === 'subway' || channel === 'partner') {
          for (const account of accounts.values()) {
            if (local.has(account.id)) continue;
            if (events.some(event => !event.competing && event.guestRate && eventAffinity(account, event, day, channel) > 0 &&
                seededDraw(0, `${event.id ?? event.name}/${account.id}`) < event.guestRate)) {
              candidates.push(assess(account, events, day, channel));
            }
          }
        }
        candidates.sort(rank);
        const overlaps = item => channel === 'subway' ? day <= item.end && day + 5 >= item.start : day >= item.start && day <= item.end;
        const event = events.find(item => !item.competing && overlaps(item)) ?? null;
        const competingEvent = events.find(item => item.competing && overlaps(item)) ?? null;
        cache.set(key, { local, candidates, stationFactor, event, competingEvent, assess: account => assess(account, events, day, channel) });
      }
      return cache.get(key);
    },
  };
}

export function simulate(moves, assumptions, market, stationByDistrict = {}, options = {}) {
  const { challenge = challenges.launch, seed = 1, uncertainty = true, signalBlind = false, summary = false } = options;
  const prepared = options.prepared ?? prepareSimulation(market, stationByDistrict, challenge, signalBlind, options.prioritize);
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
  const audience = new Set();
  const qualified = options.countOnly ? new Set() : null;
  const covered = new Map();
  let opportunities = 0;
  let overlap = 0;
  function contribute(touch) {
    const previous = covered.get(touch.group) ?? 0;
    const increment = (1 - previous) * touch.rate;
    const next = previous + increment;
    covered.set(touch.group, next);
    opportunities += increment;
    overlap += previous * touch.rate;
    return { previous, increment, next };
  }

  for (const campaign of scheduled) {
    const { district, channel, day, due } = campaign;
    const { candidates, local, event, competingEvent, stationFactor, assess } = prepared.campaign(district, channel.id, day);
    let scored = candidates;
    const rateFactor = inputs[channel.id] * conversion / 10000 * (options.rateMultiplier ?? 1);
    if (channel.id === 'sprint' && engaged.size) {
      const guests = [...engaged].flatMap(([id, prior]) => !local.has(id) && prior.some(touch => touch.district === district &&
        day > touch.day && day - touch.day <= 12 && touch.channel !== channel.id) ? [assess(prepared.accounts.get(id))] : []);
      scored = [...candidates, ...guests].map(row => {
        let warmth = 0;
        let rankWarmth = 0;
        for (const touch of engaged.get(row.account.id) ?? []) {
          const age = day - touch.day;
          if (age > 0 && age <= 12 && touch.channel !== channel.id) {
            const recency = 1 - age / 13;
            warmth = Math.max(warmth, recency * Math.min(1, touch.rate * 9));
            rankWarmth = Math.max(rankWarmth, recency * Math.min(1, touch.priorityRate * 9));
          }
        }
        return { ...row, warmth, rankWarmth };
      }).sort(prepared.rank);
    }
    const seats = campaignCapacity(channel, challenge);
    const distinct = new Set();
    const reached = channel.id === 'dinner' && challenge.guestRole && !options.ignoreHierarchy ? scored.filter(row => {
      const key = row.account.group ?? row.account.id;
      if (distinct.has(key)) return false;
      distinct.add(key);
      return true;
    }).slice(0, seats) : scored.slice(0, seats);
    let warm = 0;
    let matched = 0;
    let eventMatched = 0;
    let competingMatches = 0;
    let guestCount = 0;
    for (const { account, readiness, warmth = 0, affinity, competition } of reached) {
      const [base, high] = channel.rates;
      const eventFactor = 1 + affinity * eventLift[channel.id];
      const geography = channel.id === 'subway' ? stationFactor : 1;
      const factor = geography * eventFactor * (1 - 0.35 * competition) * rateFactor;
      const withSignal = base + (high - base) * readiness;
      const rate = clamp((options.signalResponse === false ? base : withSignal) * factor * (1 + 0.65 * warmth), 0, 0.85);
      const priorityRate = options.signalResponse === false ? clamp(withSignal * factor, 0, 0.85) : rate;
      if (warmth > 0) warm++;
      if (readiness > 0) matched++;
      if (affinity > 0) eventMatched++;
      if (competition > 0) competingMatches++;
      if (!local.has(account.id)) guestCount++;
      audience.add(account.id);
      const inTarget = !options.countOnly || options.countOnly.has(account.id);
      if (inTarget) qualified?.add(account.id);
      if (rate === 0) continue;
      const touch = { group: options.ignoreHierarchy ? account.id : account.group ?? account.id, district, channel: channel.id, day, due, rate, priorityRate };
      if (inTarget) {
        if (!summary) touches.push(options.trackOpportunities ? { ...touch, account: account.id, warm: warmth > 0 } : touch);
        else if (due <= challenge.days) contribute(touch);
      }
      if (channel.id !== 'sprint') {
        if (!engaged.has(account.id)) engaged.set(account.id, []);
        engaged.get(account.id).push(touch);
      }
    }
    Object.assign(campaign, { reached: reached.length, matched, warm, eventMatched, competingMatches, guestCount, event, competingEvent });
    if (!summary && channel.id === 'dinner') campaign.invitees = reached.map(({ account, readiness }) => ({
      id: account.id, roles: account.rolesSince > day ? [] : account.roles ?? [], trigger: readiness ? account.relevant?.kind ?? null : null,
    }));
  }
  const qualifiedExposure = () => qualified?.size ?? audience.size;
  if (summary) return { pipeline: Math.round(opportunities * acv), spent, audience: audience.size, qualifiedAudience: qualifiedExposure(), unique: covered.size };
  touches.sort((a, b) => a.due - b.due || a.channel.localeCompare(b.channel) || a.district.localeCompare(b.district));
  const districtResults = Object.fromEntries(districts.map(({ id }) => [id, {
    pipeline: 0, moves: scheduled.filter(campaign => campaign.district === id).length,
  }]));
  const series = [{ day: 0, pipeline: 0, realized: 0, spent: 0, active: 0 }];
  const opportunityEvents = options.trackOpportunities ? [] : null;
  let realized = 0;
  let cursor = 0;
  for (let day = 1; day <= challenge.days; day++) {
    for (; touches[cursor]?.due === day; cursor++) {
      const touch = touches[cursor];
      const { previous, increment, next } = contribute(touch);
      const draw = seededDraw(seed, touch.group);
      if (draw >= previous && draw < next) {
        realized += acv;
        opportunityEvents?.push({ group: touch.group, account: touch.account, district: touch.district,
          channel: touch.channel, day, warm: touch.warm });
      }
      districtResults[touch.district].pipeline += increment * acv;
    }
    const active = scheduled.filter(campaign => campaign.day <= day);
    const actualSpend = active.reduce((sum, item) => sum + item.cost, 0);
    series.push({ day, pipeline: Math.round(opportunities * acv), realized, spent: actualSpend, active: active.length });
  }
  const distribution = uncertainty ? opportunityDistribution([...covered.values()]) : null;
  const goal = Math.ceil(target / acv);
  return {
    ...series.at(-1), spent, remaining: budget - spent, opportunities, target, districtResults, series,
    campaigns: scheduled, overlap: Math.round(overlap * 10) / 10, unique: covered.size, audience: audience.size, qualifiedAudience: qualifiedExposure(),
    ...(opportunityEvents ? { opportunityEvents } : {}),
    lower: distribution ? quantile(distribution, 0.1) * acv : null,
    upper: distribution ? quantile(distribution, 0.9) * acv : null,
    goalChance: distribution ? distribution.subarray(goal).reduce((sum, probability) => sum + probability, 0) : null,
  };
}
