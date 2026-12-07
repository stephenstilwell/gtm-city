export const districts = [
  { id: 'midtown', name: 'Midtown West', short: 'Midtown', point: [-73.9882, 40.7580], station: [-73.9877, 40.7559], zip: '10036', color: '#ffbb50', total: 114, ready: 22, fit: 'Enterprise software', label: [13, -20], moment: 'Industry week' },
  { id: 'hudson', name: 'Hudson Yards', short: 'Hudson Yards', point: [-74.0027, 40.7526], station: [-74.0022, 40.7559], zip: '10001', color: '#ffd272', total: 82, ready: 18, fit: 'Financial services', label: [-13, 25], moment: 'Partner summit' },
  { id: 'flatiron', name: 'Flatiron', short: 'Flatiron', point: [-73.9896, 40.7409], station: [-73.9894, 40.7413], zip: '10010', color: '#ff8e46', total: 143, ready: 39, fit: 'Data & infrastructure', label: [14, -18], moment: 'Cloud infrastructure meetup' },
  { id: 'fidi', name: 'Financial District', short: 'FiDi', point: [-74.0095, 40.7087], station: [-74.0078, 40.7104], zip: '10038', color: '#eaa655', total: 122, ready: 32, fit: 'Fintech & risk', label: [-13, -14], moment: 'Risk leaders roundtable' },
  { id: 'dumbo', name: 'DUMBO', short: 'DUMBO', point: [-73.9894, 40.7037], station: [-73.9869, 40.7014], zip: '11201', color: '#de9755', total: 76, ready: 15, fit: 'Developer tools', label: [15, 6], moment: 'Developer meetup' },
  { id: 'lic', name: 'Long Island City', short: 'Long Island City', point: [-73.9438, 40.7473], station: [-73.9451, 40.7466], zip: '11101', color: '#db9b5c', total: 63, ready: 11, fit: 'Logistics technology', label: [15, -14], moment: 'Operations meetup' },
];

export const channels = [
  { id: 'subway', name: 'Subway takeover', cost: 8000, icon: 'train', color: '#ffc369', effect: 'Build familiarity near a transit hub, then convert it through follow-up.' },
  { id: 'partner', name: 'Partner pop-up', cost: 5000, icon: 'spark', color: '#f4a863', effect: 'Borrow a scenario event audience. Pair it with an account sprint.' },
  { id: 'dinner', name: 'Executive dinner', cost: 6500, icon: 'dinner', color: '#d0a2ee', effect: 'Focus a small event on accounts with a relevant buying signal.' },
  { id: 'sprint', name: 'Account sprint', cost: 3500, icon: 'target', color: '#80e1bc', effect: 'Use firmographic fit and signals to prioritize founder-led follow-up.' },
];

export const presets = {
  reach: { name: 'Broad reach', moves: [['midtown', 'subway'], ['hudson', 'subway'], ['fidi', 'subway']] },
  layered: { name: 'Layered launch', moves: [['flatiron', 'partner'], ['flatiron', 'sprint'], ['flatiron', 'subway'], ['fidi', 'dinner']] },
};

export function makeFixture() {
  return {
    source: 'fixture',
    districts: Object.fromEntries(districts.map(district => [district.id, {
      count: district.total, signaled: district.ready,
      accounts: Array.from({ length: district.total }, (_, i) => ({
        id: `${district.id}-${i + 1}`,
        signal: i < district.ready ? ['Intent', 'Expansion', 'Leadership change'][i % 3] : null,
      })),
    }])),
  };
}
