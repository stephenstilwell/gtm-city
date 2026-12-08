import { readFile } from 'node:fs/promises';
import { applyIcp, challenges, districts } from '../public/market.js';
import { stationMatches } from '../public/map.js';
import { simulate } from '../public/model.js';
import { searchStrategies } from '../public/strategist.js';

try {
  const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
  const snapshot = await read('../.local/market.json');
  if (snapshot.source !== 'zoominfo') throw new Error('Compile a private ZoomInfo cohort before running the demonstration.');
  const stations = stationMatches(await read('../public/data/nyc.json'));
  const challenge = { ...challenges.table, budget: 7200, initial: [], presets: {} };
  const market = applyIcp(snapshot);
  const withoutTriggers = { ...market, districts: Object.fromEntries(Object.entries(market.districts).map(([id, row]) => [id, {
    ...row, signaled: 0, accounts: row.accounts.map(account => ({ ...account, relevant: null })),
  }])) };
  const task = { stations, challenge, assumptions: challenge };
  const active = searchStrategies({ ...task, market });
  const blind = searchStrategies({ ...task, market: withoutTriggers });
  const project = (moves, evidence) => simulate(moves, challenge, evidence, stations, { challenge, summary: true });
  const route = result => result.strategies.find(strategy => strategy.categories.includes('pipeline'));
  const describe = result => {
    const winning = route(result);
    return {
      campaigns: winning.decisions.map(item => `${item.district}/${item.channel}/day-${item.day}`).join(', '),
      spend: winning.spent,
      signalAware: project(winning.moves, market).pipeline,
      signalBlind: project(winning.moves, withoutTriggers).pipeline,
      evaluated: result.evaluated,
    };
  };
  console.log('Private ZoomInfo decision check. Pipeline columns are simulated USD.');
  console.table(districts.map(({ id, name }) => {
    const row = market.districts[id];
    return { district: name, companies: row.count, recentTriggers: row.signaled,
      companyRoles: row.accounts.filter(account => account.roles?.length).length, sectors: new Set(row.accounts.map(account => account.sector)).size };
  }));
  console.table({ signalAwareSearch: describe(active), signalBlindSearch: describe(blind) });
  console.log(route(active).key === route(blind).key ? 'Both searches selected the same schedule for this snapshot.' :
    'Signal availability changes the recommended campaign schedule for this snapshot.');

  const finance = applyIcp(snapshot, { sector: 'finance' });
  const hostPolicy = { ...challenge, requireGuestRole: true };
  const rank = searchStrategies({ ...task, market: finance });
  const restrict = searchStrategies({ ...task, market: finance, challenge: hostPolicy });
  const hostSummary = result => {
    const chosen = route(result);
    return { campaigns: chosen.decisions.map(item => `${item.district}/${item.channel}/day-${item.day}`).join(', '),
      spend: chosen.spent, pipeline: chosen.pipeline };
  };
  console.log('Finance launch. Compare ranking budget owners with a host requirement for role evidence before seating.');
  console.table({ prioritizeBudgetOwners: hostSummary(rank), requireRoleEvidence: hostSummary(restrict) });
} catch (error) {
  console.error(error.code === 'ENOENT' ? 'Compile .local/market.json with the private ZoomInfo workflow first.' : error.message);
  process.exitCode = 1;
}
