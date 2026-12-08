import { matchesOffer, offers } from './intelligence.js';
import { districts } from './market.js';

export const pilotTerms = {
  discovery: { name: 'Paid discovery', acv: 24000, firstInvoice: 6000, baseClose: .36 },
  pilot: { name: 'Fixed-scope pilot', acv: 36000, firstInvoice: 9000, baseClose: .30 },
};

const briefs = {
  infrastructure: ['Reliability assessment', 'Baseline incident and recovery costs, then prove one workload can meet its recovery target.', 'Fractional implementation engineer'],
  governance: ['Integration diagnostic', 'Map data ownership and audit gaps before proposing one integration control.', 'Fractional security or data specialist'],
  rollout: ['Commercial systems pilot', 'Prove a single handoff from lead routing to reporting before expanding to the rest of the team.', 'Fractional revenue operations specialist'],
};

export function evidencePlans(leads, profile, withhold = false) {
  const offer = offers[profile.offer];
  if (!offer) return [];
  const [name, positioning, firstHire] = briefs[profile.offer];
  return districts.flatMap(district => {
    const groups = new Map();
    const accounts = leads.filter(lead => lead.district === district.id &&
      (!profile.sector || lead.account.sector === profile.sector));
    for (const { account, events: observed } of accounts) {
      const events = withhold ? [] : observed;
      const relevant = events.filter(event => event.day <= 1 && event.age <= 90 && matchesOffer(event, profile.offer, 1));
      const timing = relevant.filter(event => event.kind !== 'intent');
      const intent = relevant.find(event => event.kind === 'intent');
      const stack = withhold ? [] : (account.technology ?? []).filter(family => offer.technology.includes(family));
      const roles = new Set(withhold ? [] : account.roles ?? []);
      const buyer = roles.has(offer.role);
      const budget = roles.has('economic');
      const fit = Number(Boolean(timing.length)) + Number(buyer) + Number(Boolean(stack.length)) + Number(Boolean(intent));
      if ((!timing.length && !intent) || (!buyer && !stack.length)) continue;
      const partner = roles.has('partner') && timing.some(event => event.kind === 'partnership');
      const financialChange = timing.some(event => event.kind === 'funding');
      const price = buyer && budget && (financialChange || stack.length) ? 'pilot' : 'discovery';
      const group = account.group ?? account.id;
      const score = fit * 4 + Number(partner) + Number(price === 'pilot');
      const candidate = { account: account.id, timing, intent, stack, buyer, budget, partner, price, score, group };
      if (!groups.has(group) || groups.get(group).score < score) groups.set(group, candidate);
    }
    const ranked = [...groups.values()].sort((a, b) => b.score - a.score || a.account.localeCompare(b.account));
    if (!ranked.length) return [];
    const anchor = ranked[0];
    return [{ district: district.id, offer: profile.offer, name, positioning, firstHire, anchor,
      groups: groups.size, accounts: accounts.length, channel: anchor.partner ? 'partner' : 'sprint' }];
  }).sort((a, b) => b.groups - a.groups || b.anchor.score - a.anchor.score || a.district.localeCompare(b.district));
}
