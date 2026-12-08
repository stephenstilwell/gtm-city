import { campaignCost, challenges, channels, districts, phaseStarts } from './market.js';
import { prepareSimulation, seededDraw, simulate, validAssumptions, validMoves } from './model.js';

export const searchPolicy = { evaluations: 6500, beamWidth: 24 };
export const stressCases = [
  { id: 'slower', label: 'Weaker conversion', description: 'All per-touch conversion rates fall to 75% of their current values.' },
  { id: 'events', label: 'Events fall through', description: 'Event lift, audience overlap, and competition effects are removed.' },
  { id: 'signals', label: 'Signals lose relevance', description: 'Trigger priority and lift are removed. The selected account pool stays fixed.' },
];

const placement = ([district, channel]) => `${district}/${channel}`;
const keyFor = moves => moves.map(([district, channel, phase = 1]) => `${district}/${channel}/${phase}`).sort().join('|');
const byPipeline = (a, b) => b.pipeline - a.pipeline || a.spent - b.spent || a.key.localeCompare(b.key);
const byFloor = (a, b) => b.floor - a.floor || byPipeline(a, b);
const byCost = (a, b) => a.spent - b.spent || byFloor(a, b);

export function searchStrategies(task, progress = () => {}, policy = searchPolicy) {
  const { market, stations = {}, current = [], keep = false, reserve = 0, challengeId = 'launch' } = task;
  const challenge = task.challenge ?? challenges[challengeId];
  const waveLimit = Math.min(task.waveLimit || Infinity, challenge.waveCapacity || Infinity);
  const inputs = validAssumptions(task.assumptions);
  const moves = validMoves(current, inputs.budget, challenge);
  const guard = Math.floor(inputs.budget * Math.max(0, Math.min(25, reserve)) / 100);
  const usable = inputs.budget - guard;
  const hasSignals = Object.values(market.districts).some(row => row.signaled || row.accounts.some(account => account.relevant));
  const hasAccounts = Object.values(market.districts).some(row => row.accounts.length);
  const prepared = prepareSimulation(market, stations, challenge);
  const eventless = { ...challenge, events: [] };
  const noEvents = challenge.events.length ? prepareSimulation(market, stations, eventless) : prepared;
  const noSignals = hasSignals ? prepareSimulation(market, stations, challenge, true) : prepared;
  const options = { challenge, prepared, summary: true };
  const phases = phaseStarts(challenge);
  const costs = new Map(channels.map(channel => [channel.id, campaignCost(channel, challenge)]));
  const costOf = plan => plan.reduce((total, move) => total + costs.get(move[1]), 0);
  const after = task.after ?? 0;
  const isPast = move => phases[(move[2] ?? 1) - 1] <= after;
  const locked = keep ? moves : moves.filter(isPast);
  const lockedCost = costOf(locked);
  if (lockedCost > usable) throw new Error('Locked campaigns exceed the spend limit after the reserve.');
  const waveCounts = plan => plan.reduce((counts, move) => { counts[(move[2] ?? 1) - 1]++; return counts; }, [0, 0, 0, 0]);
  if (waveLimit && waveCounts(locked).some(count => count > waveLimit)) {
    throw new Error('Locked campaigns exceed the per-wave capacity. Change the capacity or unlock the plan.');
  }
  const lockedPlacements = new Set(locked.map(placement));
  const protectedKeys = new Set(locked.map(move => keyFor([move])));
  const optionsByPhase = hasAccounts ? districts.flatMap(district => channels.flatMap(channel => phases.flatMap((day, i) => {
    const move = [district.id, channel.id, i + 1];
    const canReach = market.districts[district.id]?.accounts.length || challenge.events.some(event =>
      event.district === district.id && !event.competing && event.guestRate);
    if (!canReach || !inputs[channel.id] || day <= after || day + channel.lag > challenge.days || lockedPlacements.has(placement(move)) ||
        costs.get(channel.id) > usable - lockedCost) return [];
    return [move];
  }))) : [];

  function score(plan, key = keyFor(plan)) {
    const evaluate = extra => simulate(plan, inputs, market, stations, { ...options, ...extra }).pipeline;
    const base = simulate(plan, inputs, market, stations, options);
    const stresses = {
      slower: evaluate({ rateMultiplier: 0.75 }),
      events: challenge.events.length ? evaluate({ challenge: eventless, prepared: noEvents }) : base.pipeline,
      signals: hasSignals ? evaluate({ prepared: noSignals }) : base.pipeline,
    };
    return { key, moves: plan, ...base, stresses, floor: Math.min(...Object.values(stresses)) };
  }

  const baseline = score(moves);
  const cache = new Map();
  const maxCount = policy.evaluations;
  function evaluate(plan) {
    if (plan.some(move => isPast(move) && !protectedKeys.has(keyFor([move])))) return null;
    if (Number.isFinite(waveLimit) && waveCounts(plan).some(count => count > waveLimit)) return null;
    const key = keyFor(plan);
    if (cache.has(key)) return cache.get(key);
    if (cache.size >= maxCount) return null;
    const result = score(plan, key);
    cache.set(key, result);
    if (cache.size % 350 === 0) progress({ stage: 'search', evaluated: cache.size, limit: maxCount });
    return result;
  }

  evaluate(locked);
  for (const preset of Object.values(challenge.presets)) {
    const plan = validMoves([...locked, ...preset.moves.filter(move => !isPast(move))], usable, challenge);
    evaluate(plan);
  }
  if (baseline.spent <= usable) evaluate(moves);
  const cheapest = Math.min(...optionsByPhase.map(move => costs.get(move[1])));
  const slots = Math.min(new Set(optionsByPhase.map(placement)).size, Math.floor((usable - lockedCost) / cheapest));
  const first = evaluate(locked);
  let frontier = first ? [first] : [];
  for (let depth = 1; depth <= slots && frontier.length && cache.size < maxCount; depth++) {
    const frontierLimit = depth === 1 || slots <= 2 ? Infinity : policy.beamWidth;
    const sources = frontier.slice(0, frontierLimit).map(row => ({
      row, used: new Set(row.moves.map(placement)),
      // Rotate deeper neighborhoods so a capped search considers the full map.
      offset: slots <= 2 ? 0 : Math.floor(seededDraw(depth, row.key) * optionsByPhase.length),
    }));
    const layer = new Map();
    const remaining = maxCount - cache.size;
    const quota = depth === 1 || slots <= 2 || depth === slots ? remaining :
      Math.min(remaining, Math.max(140, Math.ceil(remaining / (slots - depth + 1) * 1.27)));
    const stopAt = cache.size + quota;
    for (let i = 0; i < optionsByPhase.length && cache.size < stopAt; i++) {
      for (const { row, used, offset } of sources) {
        if (cache.size >= stopAt) break;
        const move = optionsByPhase[(i + offset) % optionsByPhase.length];
        if (used.has(placement(move)) || row.spent + costs.get(move[1]) > usable) continue;
        const next = evaluate([...row.moves, move]);
        if (next) layer.set(next.key, next);
      }
    }
    const evaluated = [...layer.values()];
    if (slots <= 2) frontier = evaluated;
    else {
      const window = Math.ceil(policy.beamWidth / 3);
      frontier = [...new Map([
        ...[...evaluated].sort(byPipeline).slice(0, window),
        ...[...evaluated].sort(byFloor).slice(0, window),
        ...[...evaluated].sort((a, b) => (b.pipeline / Math.max(1, b.spent)) - (a.pipeline / Math.max(1, a.spent)) || byPipeline(a, b)).slice(0, window),
      ].map(row => [row.key, row])).values()];
    }
  }

  const viable = [...cache.values()].sort(byPipeline);
  const best = viable[0];
  const robust = [...viable].sort(byFloor)[0];
  const reached = viable.filter(row => row.pipeline >= inputs.target);
  const lean = reached.length ? reached.sort(byCost)[0] : viable
    .filter(row => row.pipeline >= best.pipeline * 0.75).sort(byCost)[0];
  const winners = new Map();
  for (const [category, row] of [['pipeline', best], ['resilient', robust], ['lean', lean]]) {
    if (!winners.has(row.key)) winners.set(row.key, { ...row, categories: [] });
    winners.get(row.key).categories.push(category);
  }
  progress({ stage: 'explain', evaluated: cache.size, limit: maxCount });

  function detail(row) {
    const report = simulate(row.moves, inputs, market, stations, { challenge, prepared });
    const decisions = report.campaigns.map(campaign => {
      const without = row.moves.filter(move => placement(move) !== `${campaign.district}/${campaign.channel.id}`);
      const protectedMove = lockedPlacements.has(`${campaign.district}/${campaign.channel.id}`);
      const alternative = protectedMove ? null : scoreAlternative(campaign, without);
      return {
        day: campaign.day, due: campaign.due, channel: campaign.channel.id, district: campaign.district,
        reached: campaign.reached, matched: campaign.matched, warm: campaign.warm, guests: campaign.guestCount,
        cost: campaign.cost, event: campaign.event?.name, competition: campaign.competingEvent?.name, protected: protectedMove,
        lift: row.pipeline - simulate(without, inputs, market, stations, options).pipeline,
        alternative,
      };
    });
    return { ...row, lower: report.lower, upper: report.upper, goalChance: report.goalChance, decisions };
  }

  function scoreAlternative(campaign, rest) {
    const alternatives = phases.flatMap((day, i) => {
      if (day === campaign.day || day <= after || day + campaign.channel.lag > challenge.days) return [];
      const plan = [...rest, [campaign.district, campaign.channel.id, i + 1]];
      if (waveCounts(plan).some(count => count > waveLimit) || validMoves(plan, usable, challenge).length !== plan.length) return [];
      return [{ day, pipeline: simulate(plan, inputs, market, stations, options).pipeline }];
    });
    return alternatives.sort((a, b) => b.pipeline - a.pipeline || a.day - b.day)[0] ?? null;
  }

  return {
    evaluated: cache.size, exhaustive: slots <= 2 && cache.size < maxCount, usable, reserve: guard,
    source: market.source, signals: hasSignals, baseline, waveLimit: Number.isFinite(waveLimit) ? waveLimit : 0,
    strategies: [...winners.values()].map(detail), target: inputs.target, lockCount: locked.length, after,
  };
}
