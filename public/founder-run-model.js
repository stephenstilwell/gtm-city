import { applyIcp, campaignCost, challenges, channels, phaseStarts, sectors } from './market.js';
import { cityLeads, cityMarket, cityState, compareCityMoves, defaultOffer, offers, qualifyLead } from './intelligence.js';
import { seededDraw, simulate, validAssumptions, validMoves } from './model.js';
import { pilotTerms } from './founder-evidence.js';

export const runTerms = {
  capital: 25000, overhead: 2000, actionsPerWeek: 2, batch: 3, acv: 36000,
  firstInvoice: 9000, targetCustomers: 2, targetCash: 5000, baseClose: .30, relationshipLift: .10, roleLift: .10,
};

export const runWeeks = [
  { title: 'Get in the room', district: 'midtown', brief: 'Builders are coming to Midtown. Buy the commute, borrow an audience, or start with a targeted sprint.' },
  { title: 'Turn interest into deals', district: 'flatiron', brief: 'An executive roundtable opens in Flatiron. Reserve founder time for the opportunities you already earned.' },
  { title: 'Collect the first checks', district: 'downtown', brief: 'An operations gathering brings more buyers into Brooklyn. Check which contracts will pay before spending against them.' },
  { title: 'Reinvest or protect cash', district: 'fidi', brief: 'One week remains. Decide whether to fund another campaign, work your qualified pipeline, or protect your runway.' },
];

const baseChallenge = {
  ...challenges.living, name: 'The Founder Run', budget: runTerms.capital, target: runTerms.targetCustomers * runTerms.acv, acv: runTerms.acv,
  costs: { ...challenges.table.costs }, capacity: { ...challenges.table.capacity },
  events: [
    { district: 'midtown', name: 'Builders’ Week', start: 1, end: 5, sectors: ['software', 'enterprise'], guestRate: .35 },
    { district: 'flatiron', name: 'Founders & finance roundtable', start: 8, end: 11, sectors: ['software', 'finance'] },
    { district: 'fidi', name: 'Competing risk summit', start: 8, end: 12, sectors: ['finance'], competing: true },
    { district: 'downtown', name: 'Brooklyn operations forum', start: 15, end: 18, sectors: ['health', 'retail', 'enterprise'], guestRate: .25 },
  ],
};

export function newRun(offer, seed = 17, sector = '', plan = null) {
  return { offer: Object.hasOwn(offers, offer) ? offer : defaultOffer,
    sector: Object.hasOwn(sectors, sector) ? sector : '',
    seed: Number.isSafeInteger(seed) && seed >= 0 ? seed : 17,
    week: 1, cash: runTerms.capital, moves: [], opportunities: [], reports: [], history: [], status: 'open',
    ...(plan && { launch: { district: plan.district, price: plan.anchor.price, firstHire: plan.firstHire } }) };
}

export function runEconomics(run) {
  return pilotTerms[run?.launch?.price] ?? runTerms;
}

export function weekStart(week) {
  return phaseStarts(baseChallenge)[week - 1];
}

export function weekEnd(week) {
  return (weekStart(week + 1) ?? baseChallenge.days + 1) - 1;
}

export function draftFromEvidence({ district, channel, anchor }) {
  const day = weekStart(1);
  return { moves: [[district, channel, 1]], research: ['timing', ...(anchor.buyer ? ['path'] : [])]
    .map(kind => ({ account: anchor.account, kind, day })) };
}

export function runTotals(run) {
  const won = run.opportunities.filter(item => item.status === 'won');
  const { acv, firstInvoice } = runEconomics(run);
  return {
    customers: won.length,
    pipeline: run.opportunities.filter(item => item.status === 'open').length * acv,
    booked: won.length * acv,
    collected: run.history.reduce((total, item) => total + item.collections, 0),
    receivables: won.filter(item => item.collectionWeek > run.history.length).length * firstInvoice,
  };
}

export function runChallenge(run) {
  const { acv } = runEconomics(run);
  return { ...baseChallenge, acv, target: runTerms.targetCustomers * acv, guestRole: offers[run.offer].role };
}

export function moveSpend(moves, challenge) {
  return moves.reduce((total, [, channel]) => total + campaignCost(channels.find(item => item.id === channel), challenge), 0);
}

export function draftWeek(run, input, leads) {
  const day = weekStart(run.week);
  const before = cityState({ offer: run.offer, day, reports: run.reports }, leads);
  if (run.status !== 'open') return { moves: [], follow: false, research: [], state: before };
  const eligible = new Set(leads.filter(lead => qualifyLead(lead, run)).map(lead => lead.account.id));
  const research = (Array.isArray(input?.research) ? input.research : []).filter(entry => entry?.day === day && eligible.has(entry.account));
  const state = cityState({ ...before, reports: [...before.reports, ...research] }, leads);
  const follow = input?.follow === true && run.opportunities.some(item => item.status === 'open');
  const challenge = runChallenge(run);
  const priorSpend = moveSpend(run.moves, challenge);
  const limit = Math.max(0, run.cash - runTerms.overhead);
  const moves = (Array.isArray(input?.moves) ? input.moves : []).filter(move => Array.isArray(move) && move[2] === run.week);
  const accepted = validMoves([...run.moves, ...moves], priorSpend + limit, challenge).slice(run.moves.length);
  return { follow, state, research: state.reports.slice(before.reports.length), moves: accepted.slice(0, runTerms.actionsPerWeek - Number(follow)) };
}

export function runMarket(run, raw, leads, draft) {
  return applyIcp(cityMarket(raw, leads, draft.state), run);
}

export function availableFollowups(run, draft, leads) {
  const checked = new Set(draft.state.reports.filter(item => item.kind === 'path').map(item => item.account));
  const expectedRole = offers[run.offer].role;
  const roleMatches = new Set(leads.filter(lead => lead.account.roles?.includes(expectedRole)).map(lead => lead.account.id));
  return run.opportunities.filter(item => item.status === 'open').map(item => {
    const relationship = item.warm || item.channel === 'dinner' || item.channel === 'partner';
    const hasRole = checked.has(item.account) && roleMatches.has(item.account);
    return { ...item, relationship, hasRole,
      chance: runEconomics(run).baseClose + (relationship ? runTerms.relationshipLift : 0) + (hasRole ? runTerms.roleLift : 0) };
  }).sort((a, b) => b.chance - a.chance || a.day - b.day || a.group.localeCompare(b.group));
}

export function previewWeek(run, draft, raw, leads, stations = {}, options = {}) {
  const challenge = runChallenge(run);
  const assumptions = validAssumptions({ ...challenge, budget: 250000 });
  return simulate([...run.moves, ...draft.moves], assumptions, runMarket(run, raw, leads, draft), stations,
    { challenge, seed: run.seed, uncertainty: false, ...options });
}

export function closeWeek(run, input, raw, leads, stations = {}) {
  if (run.status !== 'open') return run;
  const draft = draftWeek(run, input, leads);
  const challenge = runChallenge(run);
  const forecast = previewWeek(run, draft, raw, leads, stations, { trackOpportunities: true });
  const carried = new Set(run.opportunities.map(item => item.group));
  const newOpportunities = forecast.opportunityEvents.filter(item => item.day <= weekEnd(run.week) && !carried.has(item.group));
  const pursued = draft.follow ? availableFollowups(run, draft, leads).slice(0, runTerms.batch) : [];
  const resolved = new Map(pursued.map(item => [item.group, seededDraw(run.seed, `founder-close/${item.group}`) < item.chance]));
  const opportunities = run.opportunities.map(item => {
    if (!resolved.has(item.group)) return item;
    return resolved.get(item.group) ? { ...item, status: 'won', collectionWeek: run.week + 1 } : { ...item, status: 'lost' };
  }).concat(newOpportunities.map(item => ({ ...item, status: 'open' })));
  const collections = opportunities.filter(item => item.collectionWeek === run.week).length * runEconomics(run).firstInvoice;
  const campaignSpend = moveSpend(draft.moves, challenge);
  const cash = run.cash - runTerms.overhead - campaignSpend + collections;
  const customers = opportunities.filter(item => item.status === 'won').length;
  const businessGoal = customers >= runTerms.targetCustomers && cash >= runTerms.targetCash;
  const status = run.week === runWeeks.length ? (businessGoal ? 'won' : 'finished') : cash < runTerms.overhead ? 'runway' : 'open';
  const record = {
    action: { moves: draft.moves, follow: draft.follow, research: draft.research },
    week: run.week, startingCash: run.cash, cash, campaignSpend, overhead: runTerms.overhead, collections,
    qualified: newOpportunities.length, pursued: pursued.length, won: [...resolved.values()].filter(Boolean).length,
  };
  return { ...run, status, cash, week: status === 'open' ? run.week + 1 : run.week, moves: [...run.moves, ...draft.moves],
    reports: draft.state.reports, opportunities, history: [...run.history, record] };
}

export function restoreRun(raw, payload, stations = {}, plan = null) {
  const leads = cityLeads(raw);
  const starting = newRun(payload?.offer, payload?.seed, payload?.sector, plan);
  const history = Array.isArray(payload?.history) ? payload.history.slice(0, runWeeks.length) : [];
  return history.reduce((run, action) => closeWeek(run, action, raw, leads, stations), starting);
}

export function compareWeek(run, draft, raw, leads, stations = {}) {
  const challenge = runChallenge(run);
  const drafted = [...run.moves, ...draft.moves];
  const balance = moveSpend(run.moves, challenge) + run.cash - runTerms.overhead;
  if (run.status !== 'open' || draft.moves.length + Number(draft.follow) >= runTerms.actionsPerWeek || balance < 1000) {
    return { status: 'noMove', count: 0 };
  }
  return compareCityMoves({ raw, leads, state: draft.state, profile: run, moves: drafted, stations,
    challenge, assumptions: validAssumptions({ ...challenge, budget: balance }), onlyWave: run.week });
}
