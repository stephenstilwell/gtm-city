export const districts = [
  { id: 'midtown', name: 'Midtown West', short: 'Midtown', point: [-73.9882, 40.7580], station: [-73.9877, 40.7559], zip: '10036', color: '#ffbb50', total: 114, ready: 22, fit: 'Enterprise software', label: [13, -20], moment: 'Industry week' },
  { id: 'hudson', name: 'Hudson Yards', short: 'Hudson Yards', point: [-74.0027, 40.7526], station: [-74.0022, 40.7559], zip: '10001', color: '#ffd272', total: 82, ready: 18, fit: 'Financial services', label: [-13, 25], moment: 'Partner summit' },
  { id: 'flatiron', name: 'Flatiron', short: 'Flatiron', point: [-73.9896, 40.7409], station: [-73.9894, 40.7413], zip: '10010', color: '#ff8e46', total: 143, ready: 39, fit: 'Data & infrastructure', label: [14, -18], moment: 'Cloud infrastructure meetup' },
  { id: 'fidi', name: 'Financial District', short: 'FiDi', point: [-74.0095, 40.7087], station: [-74.0078, 40.7104], zip: '10038', color: '#eaa655', total: 122, ready: 32, fit: 'Fintech & risk', label: [-13, -14], moment: 'Risk leaders roundtable' },
  { id: 'dumbo', name: 'DUMBO', short: 'DUMBO', point: [-73.9894, 40.7037], station: [-73.9869, 40.7014], zip: '11201', color: '#de9755', total: 76, ready: 15, fit: 'Developer tools', label: [15, 6], moment: 'Developer meetup' },
  { id: 'lic', name: 'Long Island City', short: 'Long Island City', point: [-73.9438, 40.7473], station: [-73.9451, 40.7466], zip: '11101', color: '#db9b5c', total: 63, ready: 11, fit: 'Logistics technology', label: [15, -25], moment: 'Operations meetup' },
  { id: 'soho', name: 'SoHo', short: 'SoHo', point: [-74.0000, 40.7250], station: [-74.0031, 40.7262], zip: '10012', color: '#ffc689', total: 52, ready: 10, fit: 'Financial software & services', label: [12, -10] },
  { id: 'downtown', name: 'Downtown Brooklyn', short: 'Downtown BK', point: [-73.9785, 40.6855], station: [-73.9775, 40.6844], zip: '11217', color: '#ffc689', total: 46, ready: 8, fit: 'Business services & IT', label: [12, -11] },
  { id: 'williamsburg', name: 'Williamsburg', short: 'Williamsburg', point: [-73.9615, 40.7188], station: [-73.9578, 40.7173], zip: '11249', color: '#f2bc84', total: 34, ready: 8, fit: 'Retail & software', label: [13, 4] },
];

export const channels = [
  { id: 'subway', name: 'Subway takeover', cost: 8000, icon: 'train', color: '#ffc369', capacity: 350, lag: 5, rates: [0.009, 0.021], owner: 'Growth lead', metric: 'Qualified visits from a placement-specific QR code', effect: 'Broad local reach. Strongest around a matching event and a high-entry station.' },
  { id: 'partner', name: 'Partner pop-up', cost: 5000, icon: 'spark', color: '#f4a863', capacity: 72, lag: 4, rates: [0.043, 0.115], owner: 'Partnerships lead', metric: 'Qualified introductions accepted by both sides', effect: 'Borrow an audience during its event window. Save a later wave for follow-up.' },
  { id: 'dinner', name: 'Executive dinner', cost: 6500, icon: 'dinner', color: '#d0a2ee', capacity: 18, lag: 5, rates: [0.085, 0.32], owner: 'Founder', metric: 'ICP attendees who agree to a discovery call', effect: 'Small capacity, with seats prioritized by the most recent matching signal.' },
  { id: 'sprint', name: 'Account sprint', cost: 3500, icon: 'target', color: '#80e1bc', capacity: 68, lag: 3, rates: [0.05, 0.16], owner: 'Sales lead', metric: 'Qualified meetings held with target accounts', effect: 'Prioritize matching signals and earlier campaign engagement.' },
];

export const presets = {
  reach: { name: 'Broad reach', moves: [['midtown', 'subway', 1], ['hudson', 'subway', 2], ['fidi', 'subway', 2]] },
  layered: { name: 'Layered launch', moves: [['flatiron', 'partner', 2], ['flatiron', 'sprint', 3], ['flatiron', 'subway', 1], ['fidi', 'dinner', 3]] },
};

export const sectors = { software: 'Software & IT', finance: 'Finance & fintech', enterprise: 'Business services', health: 'Healthcare & healthtech', retail: 'Retail', other: 'Other / unknown' };
export const sizeBands = { small: 'Under 100', mid: '100–499', large: '500+', unknown: 'Unknown' };
export const triggers = { intent: 'Research intent', expansion: 'Expansion', leadership: 'Leadership change', partnership: 'Partnership', launch: 'Product launch',
  funding: 'Funding', acquisition: 'Ownership change', project: 'Business project', hiring: 'Hiring', contraction: 'Contraction' };
export const buyerRoles = { economic: 'Budget owner', technical: 'Technical evaluator', operator: 'Operational champion', partner: 'Partner or introducer' };

export const districtNotes = {
  midtown: 'Times Square and the west side convention corridor.',
  hudson: 'The far west side between Penn Station and the Hudson.',
  flatiron: 'Broadway meets Fifth Avenue by Madison Square Park.',
  fidi: 'The city’s original street grid at the foot of Manhattan.',
  dumbo: 'Brooklyn’s waterfront between the Manhattan and Brooklyn bridges.',
  lic: 'Court Square and the Queens waterfront across the East River.',
  soho: 'Cast-iron blocks between Houston and Canal Streets.',
  downtown: 'Brooklyn’s Atlantic Terminal and the Flatbush Avenue corridor.',
  williamsburg: 'Bedford Avenue and Brooklyn’s north waterfront.',
};

export const challenges = {
  launch: {
    name: 'The $25K launch', title: 'Take on New York.', days: 30, focus: 'flatiron', budget: 25000, target: 1000000, acv: 65000,
    brief: 'Build a qualified pipeline across the city before your first month runs out.',
    initial: [['flatiron', 'partner', 2]], presets,
    events: [
      { district: 'midtown', name: 'Enterprise Tech Week', start: 1, end: 5, sectors: ['software', 'enterprise'], guestRate: 0.12 },
      { district: 'flatiron', name: 'Cloud Builders Forum', start: 8, end: 12, sectors: ['software'], guestRate: 0.1 },
      { district: 'fidi', name: 'Risk Leaders Roundtable', start: 15, end: 18, sectors: ['finance', 'enterprise'] },
    ],
  },
  ship: {
    name: 'The $8K subway bet', title: 'Own the commute.', days: 14, focus: 'midtown', budget: 8000, target: 210000, acv: 35000,
    brief: 'A partner is bringing builders into town. Decide how much of the audience you can borrow.',
    initial: [],
    icp: { sector: 'software' },
    costs: { sprint: 3000 },
    presets: {
      reach: { name: 'One station, one shot', moves: [['midtown', 'subway', 2]] },
      layered: { name: 'Partner and follow up', moves: [['midtown', 'partner', 2], ['midtown', 'sprint', 3]] },
    },
    events: [
      { district: 'midtown', name: 'Ship Week builders meetup', start: 4, end: 7, sectors: ['software'], guestRate: 0.45 },
      { district: 'dumbo', name: 'Developer demo night', start: 8, end: 10, sectors: ['software'] },
    ],
  },
  finance: {
    name: 'The finance wedge', title: 'Win the first room.', days: 21, focus: 'fidi', budget: 16000, target: 900000, acv: 85000,
    brief: 'Earn your first finance customers by turning a concentrated local audience into qualified meetings.',
    initial: [['fidi', 'dinner', 2]],
    icp: { sector: 'finance' },
    presets: {
      reach: { name: 'Transit-first launch', moves: [['fidi', 'subway', 2], ['hudson', 'subway', 2]] },
      layered: { name: 'Roundtable and follow-up', moves: [['fidi', 'dinner', 2], ['fidi', 'sprint', 3], ['hudson', 'partner', 3]] },
    },
    events: [
      { district: 'fidi', name: 'Finance Operators Roundtable', start: 6, end: 10, sectors: ['finance'] },
      { district: 'hudson', name: 'Fintech Partner Forum', start: 11, end: 15, sectors: ['finance', 'software'] },
    ],
  },
  table: {
    name: 'The Founder’s Table', title: 'Make every seat count.', days: 24, focus: 'flatiron',
    budget: 12000, target: 450000, acv: 75000, waveCapacity: 2,
    brief: 'Twelve buyer seats, two hosts and four launch waves. Commit only what your team can follow up.',
    initial: [['flatiron', 'dinner', 2]], icp: { sector: 'software' },
    costs: { dinner: 4200, sprint: 3000 }, capacity: { dinner: 12 }, guestRole: 'economic',
    presets: {
      reach: { name: 'Fill the room', moves: [['flatiron', 'dinner', 2], ['midtown', 'dinner', 3], ['fidi', 'sprint', 3]] },
      layered: { name: 'Invite and follow through', moves: [['flatiron', 'dinner', 2], ['flatiron', 'sprint', 3], ['midtown', 'sprint', 2]] },
    },
    events: [
      { district: 'flatiron', name: 'Founders & finance roundtable', start: 7, end: 11, sectors: ['software', 'finance'] },
      { district: 'flatiron', name: 'Competing operator summit', start: 13, end: 17, sectors: ['software'], competing: true },
      { district: 'midtown', name: 'Operators’ forum', start: 13, end: 16, sectors: ['software', 'enterprise'], guestRate: 0.12 },
    ],
  },
  living: {
    name: 'The Living City', title: 'Follow the city’s signals.', days: 28, focus: 'flatiron',
    budget: 15000, target: 350000, acv: 65000, waveCapacity: 2, guestRole: 'technical',
    brief: 'Spend six research points to qualify new developments before committing campaign capital.',
    initial: [], presets: {}, events: [],
  },
  founder: {
    name: 'My launch plan', title: 'Plan your NYC launch.', days: 30, focus: 'flatiron',
    budget: 25000, target: 1000000, acv: 50000, initial: [], presets: {}, events: [],
    brief: 'Plan against your own dates, spending limits, and evidence.',
  },
};

export function phaseStarts(challenge) {
  return Array.from({ length: 4 }, (_, index) => 1 + Math.floor(index * challenge.days / 4));
}

export function campaignCost(channel, challenge = challenges.launch) {
  return challenge.costs?.[channel.id] ?? channel.cost;
}

export function campaignCapacity(channel, challenge = challenges.launch) {
  return challenge.capacity?.[channel.id] ?? channel.capacity;
}

function allowed(value, choices) {
  return typeof value === 'string' && Object.hasOwn(choices, value) ? value : '';
}

export function validateIcp(input = {}) {
  return {
    name: typeof input?.name === 'string' ? input.name.trim().slice(0, 60) : '',
    sector: allowed(input?.sector, sectors),
    size: allowed(input?.size, sizeBands),
    trigger: allowed(input?.trigger, triggers),
    strict: input?.strict === true || input?.strict === 'on',
  };
}

export function validateCustomEvent(input, challenge) {
  if (!input || !districts.some(district => district.id === input.district) ||
      !Object.hasOwn(sectors, input.sector)) return null;
  const start = Number(input.start);
  const end = Number(input.end);
  const guests = Number(input.guests);
  const competing = input.competing === true || input.competing === 'true';
  if (![start, end, guests].every(Number.isInteger) ||
      start < 1 || start > end || end > challenge.days || guests < 0 || guests > 60) return null;
  return {
    id: `custom/${input.district}/${input.sector}/${start}/${end}/${guests}${competing ? '/competing' : ''}`,
    name: typeof input.name === 'string' && input.name.trim() ? input.name.trim().slice(0, 64) : 'Custom event',
    district: input.district, sector: input.sector, sectors: [input.sector], start, end, guests,
    guestRate: competing ? 0 : guests / 100, custom: true, competing,
  };
}

export function matchedSignal(account, trigger) {
  const records = account.evidence ?? (account.signal ? [{ kind: account.signal, age: 0 }] : []);
  return records.reduce((latest, signal) =>
    (!trigger || signal.kind === trigger) && signal.age >= 0 && signal.age <= 90 && (!latest || signal.age < latest.age)
      ? signal : latest, undefined);
}

export function applyIcp(market, profile = {}) {
  const icp = validateIcp(profile);
  return {
    ...market,
    icp,
    districts: Object.fromEntries(districts.map(({ id }) => {
      const original = market.districts[id]?.accounts ?? [];
      const accounts = original.filter(account =>
        (!icp.sector || icp.sector === (account.sector ?? 'other')) &&
        (!icp.size || icp.size === (account.size ?? 'unknown')))
        .map(account => ({ ...account, relevant: matchedSignal(account, icp.trigger) ?? null }))
        .filter(account => !icp.strict || account.relevant);
      return [id, { count: accounts.length, available: original.length, signaled: accounts.filter(account => account.relevant).length, accounts }];
    })),
  };
}

export function makeFixture({ related = false } = {}) {
  const mix = {
    midtown: ['software', 'software', 'enterprise', 'finance'],
    hudson: ['finance', 'finance', 'software', 'enterprise'],
    flatiron: ['software', 'software', 'software', 'enterprise'],
    fidi: ['finance', 'finance', 'finance', 'software', 'enterprise'],
    dumbo: ['software', 'software', 'enterprise'],
    lic: ['enterprise', 'enterprise', 'software', 'other'],
    soho: ['finance', 'enterprise', 'finance', 'software'],
    downtown: ['enterprise', 'enterprise', 'software', 'finance'],
    williamsburg: ['retail', 'software', 'enterprise', 'health'],
  };
  return {
    source: 'fixture',
    districts: Object.fromEntries(districts.map(district => [district.id, {
      count: district.total, signaled: district.ready,
      accounts: Array.from({ length: district.total }, (_, i) => ({
        id: `${district.id}-${i + 1}`,
        sector: mix[district.id][i % mix[district.id].length],
        size: ['small', 'mid', 'large'][(i * 7 + Math.floor(i / 4)) % 3],
        roles: [Object.keys(buyerRoles)[(i * 3 + Math.floor(i / 7)) % 4]],
        ...(related && i < 6 ? { group: `demo-parent-${Math.floor(i / 2)}` } : {}),
        evidence: i < district.ready ? [{
          kind: Object.keys(triggers)[i % 5],
          age: (i * 7 + 3) % 48,
        }] : [],
      })),
    }])),
  };
}
