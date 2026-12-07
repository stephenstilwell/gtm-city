import { channels, districts } from './market.js';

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

export function validMoves(moves, budget) {
  let spent = 0;
  const seen = new Set();
  return (Array.isArray(moves) ? moves : []).filter(move => {
    if (!Array.isArray(move) || move.length !== 2) return false;
    const [district, channel] = move;
    const item = channels.find(candidate => candidate.id === channel);
    const key = `${district}/${channel}`;
    if (!item || !districts.some(candidate => candidate.id === district) || seen.has(key) || spent + item.cost > budget) return false;
    seen.add(key);
    spent += item.cost;
    return true;
  });
}

export function simulate(moves, assumptions, market, stationByDistrict = {}) {
  const inputs = validAssumptions(assumptions);
  const { budget, target, acv, conversion } = inputs;
  const accepted = validMoves(moves, budget);
  const spent = accepted.reduce((sum, [, channel]) => sum + channels.find(item => item.id === channel).cost, 0);
  const covered = new Map();
  const districtResults = {};
  let overlap = 0;
  for (const district of districts) {
    const active = new Set(accepted.filter(([id]) => id === district.id).map(([, channel]) => channel));
    const accounts = market.districts[district.id]?.accounts ?? [];
    let local = 0;
    if (active.size) {
      const footfall = stationByDistrict[district.id]?.entries;
      const stationFactor = Number.isFinite(footfall) ? Math.max(0.55, Math.min(1.35, Math.sqrt(footfall / 45000))) : 1;
      let dinnerSeats = 0;
      for (const account of [...accounts].sort((a, b) => Number(Boolean(b.signal)) - Number(Boolean(a.signal)))) {
        const ready = Boolean(account.signal);
        const subway = active.has('subway') ? (ready ? 0.020 : 0.009) * stationFactor * inputs.subway / 100 : 0;
        const partner = active.has('partner') ? (ready ? 0.096 : 0.037) * inputs.partner / 100 : 0;
        const dinner = active.has('dinner') && ready && dinnerSeats++ < 18 ? 0.29 * inputs.dinner / 100 : 0;
        const sprint = active.has('sprint') ? (ready ? 0.13 : 0.035) * inputs.sprint / 100 : 0;
        const combined = 1 - [subway, partner, dinner, sprint].reduce((unconverted, rate) => unconverted * (1 - rate), 1);
        overlap += subway + partner + dinner + sprint - combined;
        const followUp = sprint && partner ? (ready ? 0.042 : 0.012) * Math.min(inputs.partner, inputs.sprint) / 100 : 0;
        const probability = Math.min(0.85, (combined + followUp) * conversion / 100);
        local += probability;
        const previous = covered.get(account.id) ?? 0;
        overlap += previous * probability;
        covered.set(account.id, 1 - (1 - previous) * (1 - probability));
      }
    }
    districtResults[district.id] = { pipeline: local * acv, moves: active.size };
  }
  const opportunities = [...covered.values()].reduce((sum, probability) => sum + probability, 0);
  const pipeline = Math.round(opportunities * acv);
  return {
    spent, remaining: budget - spent, pipeline, opportunities, target, districtResults,
    lower: Math.round(pipeline * 0.65), upper: Math.round(pipeline * 1.35),
    overlap: Math.round(overlap * 10) / 10,
  };
}
