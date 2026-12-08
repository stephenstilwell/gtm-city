import { applyIcp, campaignCost, challenges, channels, districts, makeFixture, phaseStarts, triggers } from './market.js';
import { prepareSimulation, simulate, validMoves } from './model.js';

export const pointBudget = 6;
export const investigationCosts = { timing: 2, path: 3 };
export const offers = {
  infrastructure: { name: 'Infrastructure reliability', signals: ['expansion', 'project', 'leadership', 'hiring'], role: 'technical', technology: ['warehouse', 'cloud'] },
  governance: { name: 'Risk and integration controls', signals: ['acquisition', 'project', 'leadership', 'expansion'], role: 'economic', technology: ['warehouse', 'security'] },
  rollout: { name: 'Commercial systems rollout', signals: ['funding', 'launch', 'partnership', 'hiring'], role: 'operator', technology: ['crm'] },
};
export const defaultOffer = 'infrastructure';
export const technologyNames = { warehouse: 'Data warehouse', crm: 'CRM', security: 'Security tooling', cloud: 'Cloud platform' };
export const sourceLabels = { scoop: 'ZoomInfo Scoop', news: 'ZoomInfo news', company: 'ZoomInfo company data', intent: 'ZoomInfo intent',
  capture: 'ZoomInfo capture', fixture: 'Scenario bulletin', review: 'Primary source reviewed' };
export const recencyWeights = { expansion: .8, project: .8, leadership: .6, hiring: .45, acquisition: .65, funding: .55, launch: .65, partnership: .6, intent: .5 };

const millisecondsPerDay = 86400000;
const story = {
  expansion: ['A new location can change operational requirements.', 'Confirm the local rollout owner and what must work on day one.'],
  project: ['A recorded project may create a review window.', 'Confirm its scope, owner, and whether the decision is still open.'],
  leadership: ['A leadership change can reopen priorities.', 'Ask which priorities are in review and who owns the budget.'],
  hiring: ['Hiring can point to a capability being built.', 'Check whether the team plans to buy, build, or defer.'],
  acquisition: ['An ownership change can create integration work.', 'Confirm the integration timetable and who has buying authority.'],
  funding: ['Funding can extend runway for a stated priority.', 'Verify the use of proceeds and whether the relevant budget is approved.'],
  launch: ['A product launch can create a tightly timed operational need.', 'Confirm the launch owner and whether a pilot would affect the critical path.'],
  partnership: ['A partnership may provide a route to buyers.', 'Check whether both sides will support introductions and follow-up.'],
  intent: ['Topic interest needs a match to the offer before it informs timing.', 'Verify the topic, date, and buyer team.'],
  contraction: ['A contraction can interrupt purchasing plans.', 'Confirm the account’s current mandate and ability to proceed.'],
};

export function makeLivingMarket({ commercial = false } = {}) {
  const market = makeFixture({ related: true });
  const slots = {
    midtown: [22, [[2, 'partnership', 1], [5, 'leadership', 8]]],
    hudson: [21, [[1, 'expansion', 1], [9, 'funding', 15]]],
    flatiron: [20, [[3, 'project', 1], [8, 'expansion', 8], [12, 'launch', 15]]],
    fidi: [21, [[1, 'acquisition', 1], [6, 'leadership', 8], [10, 'contraction', 15]]],
    dumbo: [17, [[2, 'funding', 8], [9, 'launch', 15]]],
    lic: [18, [[1, 'expansion', 1], [6, 'hiring', 8]]],
    soho: [17, [[1, 'partnership', 8], [8, 'acquisition', 15]]],
    downtown: [16, [[2, 'hiring', 1], [7, 'project', 15]]],
    williamsburg: [15, [[2, 'launch', 1], [5, 'expansion', 15], [8, 'partnership', 22]]],
  };
  const result = { ...market, districts: Object.fromEntries(Object.entries(slots).map(([id, [size, bulletins]]) => [id, {
    accounts: market.districts[id].accounts.slice(0, size).map((account, i) => ({
      ...account, evidence: [],
      technology: i % 4 === 0 ? ['warehouse'] : i % 7 === 0 ? ['crm'] : [],
      developments: bulletins.filter(([n]) => n === i + 1).map(([, kind, day]) => ({ kind, day, sources: ['fixture'] })),
    })),
  }])) };
  if (commercial) {
    const stories = [
      ['hudson', 0, ['funding', 'hiring'], ['operator', 'economic'], ['crm']],
      ['soho', 0, ['partnership', 'launch'], ['operator', 'partner'], ['crm']],
    ];
    for (const [district, index, kinds, roles, technology] of stories) {
      Object.assign(result.districts[district].accounts[index], { roles, technology,
        developments: kinds.map(kind => ({ kind, day: 1, sources: ['fixture'] })) });
    }
  }
  return result;
}

export function cityLeads(market) {
  const captured = Date.parse(market.capturedAt?.slice(0, 10) ?? '');
  return districts.flatMap(district => (market.districts[district.id]?.accounts ?? []).map(account => {
    const legacy = (account.evidence ?? []).filter(({ age }) => Number.isFinite(age) && age >= 0 && age <= 90 && Number.isFinite(captured));
    const history = (account.developments ?? legacy.map(({ kind, age }) => ({ kind, sources: ['capture'],
      date: new Date(captured - age * millisecondsPerDay).toISOString().slice(0, 10) })))
      .filter(item => Object.hasOwn(triggers, item.kind));
    const events = history.flatMap(item => {
      if (market.source === 'fixture') return Number.isInteger(item.day) && item.day >= 1 ? [{ ...item, age: 1 - item.day }] : [];
      const age = Math.floor((captured - Date.parse(item.date)) / millisecondsPerDay);
      return age >= 0 && age <= 90 ? [{ ...item, day: 1, age }] : [];
    });
    return { key: `${district.id}/${account.id}`, district: district.id, account, events };
  }));
}

export function cityState(input, leads, horizon = challenges.living.days) {
  const day = Number.isInteger(input?.day) ? Math.max(1, Math.min(horizon, input.day)) : 1;
  const offer = Object.hasOwn(offers, input?.offer) ? input.offer : defaultOffer;
  const accounts = new Set(leads.map(lead => lead.account.id));
  const used = new Set();
  const reports = [];
  let points = pointBudget;
  for (const entry of Array.isArray(input?.reports) ? input.reports : []) {
    const { account, kind, day: learned } = entry ?? {};
    const id = `${account}/${kind}`;
    if (!accounts.has(account) || !Object.hasOwn(investigationCosts, kind) || used.has(id) ||
        !Number.isInteger(learned) || learned < 1 || learned > day || points < investigationCosts[kind]) continue;
    reports.push({ account, kind, day: learned });
    used.add(id);
    points -= investigationCosts[kind];
  }
  return { day, offer, reports, points };
}

export function reportsOf(state, lead) {
  return Object.fromEntries(state.reports.filter(item => item.account === lead.account.id).map(item => [item.kind, item.day]));
}

export function qualifyLead(lead, profile) {
  return (!profile.sector || lead.account.sector === profile.sector) && (!profile.size || lead.account.size === profile.size);
}

export function matchesOffer(event, offer, day) {
  if (event.kind === 'intent') return event.age + day - 1 <= 30 && event.offers?.includes(offer);
  if (event.reviewedOffers) return event.reviewedOffers.includes(offer);
  return offers[offer].signals.includes(event.kind);
}

export function cityMarket(market, leads, state, blind = false) {
  const groups = {};
  for (const lead of leads) {
    const { account, district, events } = lead;
    const learned = blind ? {} : reportsOf(state, lead);
    const available = learned.timing ? events.filter(item => item.day <= state.day && matchesOffer(item, state.offer, state.day)) : [];
    // Date-of-knowledge differs from the reported date. A released bulletin never affects a past campaign.
    const timedSignals = available.map(item => ({ kind: item.kind, age: item.age, since: Math.max(item.day, learned.timing), strength: recencyWeights[item.kind] }));
    const evidence = timedSignals.map(item => ({ kind: item.kind, age: item.age + state.day - 1 }));
    groups[district] ??= { accounts: [] };
    groups[district].accounts.push({ ...account, roles: learned.path ? account.roles : [], rolesSince: learned.path,
      timedSignals, evidence });
  }
  return { ...market, districts: groups };
}

export function explainLead(lead, state, profile) {
  const offer = offers[state.offer];
  const checked = reportsOf(state, lead);
  const available = lead.events.filter(item => item.day <= state.day);
  const overlaps = item => matchesOffer(item, state.offer, state.day) && (!profile.trigger || profile.trigger === item.kind) && item.age + state.day - 1 <= 90;
  const relevance = item => recencyWeights[item.kind] * (1 - (item.age + state.day - 1) / 90);
  const relevant = available.filter(overlaps).sort((a, b) => relevance(b) - relevance(a))[0];
  const caution = available.find(item => item.kind === 'contraction' || item.kind === 'intent');
  const outcomes = checked.timing ? (relevant ? story[relevant.kind] : caution ? story[caution.kind] : available.length ?
    ['The available lead gives little support for this offer at this point in the run.', 'Look for an in-scope project or a current owner before allocating capital.'] :
    ['This capture has no available dated development for the account.', 'Watch the account. Check a fresh provider search or a primary source before using timing in a campaign.']) : null;
  const priorityRole = checked.path && lead.account.roles?.includes(offer.role);
  const technologyFit = checked.path ? (lead.account.technology ?? []).filter(item => offer.technology.includes(item)) : [];
  return { checked, available, relevant, outcomes, priorityRole, technologyFit };
}

export function nextBulletin(leads, day) {
  return Math.min(...leads.flatMap(lead => lead.events.filter(item => item.day > day).map(item => item.day)));
}

export function nextIntelligenceDay(leads, day, challenge = challenges.living) {
  return Math.min(nextBulletin(leads, day), ...phaseStarts(challenge).filter(start => start > day));
}

export function compareCityMoves({ raw, leads, state, profile, moves, assumptions, challenge, stations = {}, onlyWave }) {
  const candidates = [];
  const windows = phaseStarts(challenge);
  const locked = validMoves(moves, assumptions.budget, challenge);
  const eligible = { ...profile, strict: false };
  const active = applyIcp(cityMarket(raw, leads, state), eligible);
  const blind = applyIcp(cityMarket(raw, leads, state, true), eligible);
  const evaluate = (market, plan, prepared) => simulate(plan, assumptions, market, stations, { challenge, summary: true, prepared }).pipeline;
  const activeModel = prepareSimulation(active, stations, challenge);
  const blindModel = prepareSimulation(blind, stations, challenge);
  const activeBase = evaluate(active, locked, activeModel);
  const blindBase = evaluate(blind, locked, blindModel);
  for (const district of districts) {
    if (!active.districts[district.id].count && !challenge.events.some(event => event.district === district.id && event.guestRate && !event.competing)) continue;
    for (const channel of channels) for (const [i, day] of windows.entries()) {
      if ((onlyWave && i + 1 !== onlyWave) || day < state.day || day + channel.lag > challenge.days || !assumptions[channel.id]) continue;
      const move = [district.id, channel.id, i + 1];
      const plan = [...locked, move];
      if (validMoves(plan, assumptions.budget, challenge).length !== plan.length) continue;
      candidates.push({ move, day, cost: campaignCost(channel, challenge),
        blind: evaluate(blind, plan, blindModel) - blindBase, active: evaluate(active, plan, activeModel) - activeBase });
    }
  }
  const rank = key => [...candidates].sort((a, b) => b[key] - a[key] || a.cost - b.cost || a.day - b.day || a.move.join('/').localeCompare(b.move.join('/')))[0];
  const before = rank('blind');
  const after = rank('active');
  if (!after || !(after.active > 0)) return { status: 'noMove', count: candidates.length };
  const changes = candidates.some(item => item.blind !== item.active);
  const status = !changes ? 'needsEvidence' : before.move.join('/') === after.move.join('/') ? 'confirmed' : 'changed';
  return { status, before, after, activeBase, count: candidates.length };
}

export function researchRequest(lead, state, profile) {
  return { version: 1, accountAlias: lead.account.id, district: lead.district, offer: offers[state.offer].name,
    sector: profile.sector || lead.account.sector, headcountBand: lead.account.size,
    question: 'Does dated evidence support acting this wave, and what observation would change that decision?',
    workflow: ['Resolve this local alias using the private organizer index.', 'Verify the exact domain and current firmographic fit.',
      'Check recent Scoops or Company Signals for a dated development.', 'Preview the target buyer role without redeeming contacts.',
      'Use Account Research only if the uncertain decision justifies an AI Action. Return cited facts and open questions.'],
    limit: { companies: 1, contactPreviewRows: 5, accountResearchCalls: 1 },
  };
}
