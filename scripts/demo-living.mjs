import { readFile } from 'node:fs/promises';
import { cityLeads, cityState, compareCityMoves, makeLivingMarket, offers } from '../public/intelligence.js';
import { challenges } from '../public/market.js';
import { stationMatches } from '../public/map.js';
import { validAssumptions } from '../public/model.js';

try {
  const privateMode = process.argv.includes('--private');
  const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
  const raw = privateMode ? await read('../.local/market.json') : makeLivingMarket();
  if (privateMode && raw.source !== 'zoominfo') throw new Error('Compile a private ZoomInfo snapshot before running this check.');
  const leads = cityLeads(raw);
  const stations = stationMatches(await read('../public/data/nyc.json'));
  const scopes = [['software', 'infrastructure'], ['finance', 'governance'], ['health', 'rollout'], ['retail', 'rollout'], ['enterprise', 'infrastructure']];
  const rows = scopes.map(([sector, offer]) => {
    const challenge = { ...challenges.living, guestRole: offers[offer].role };
    const assumptions = validAssumptions(challenge);
    const cohort = leads.filter(lead => lead.account.sector === sector && lead.events.length);
    const totals = { changed: 0, confirmed: 0, needsEvidence: 0, noMove: 0 };
    for (const lead of cohort) {
      const day = Math.min(...lead.events.map(item => item.day));
      const state = cityState({ day, offer, reports: [{ account: lead.account.id, kind: 'timing', day }] }, leads);
      const result = compareCityMoves({ raw, leads, state, profile: { sector }, moves: [], assumptions, challenge, stations });
      totals[result.status]++;
    }
    return { sector, offer, checked: cohort.length, ...totals };
  });
  console.log(`${privateMode ? 'Private ZoomInfo snapshot' : 'Public fictional scenario'} · One timing investigation per trial`);
  console.table(rows);
  if (privateMode) console.log('Private evaluation output. Confirm display permission before sharing.');
} catch (error) {
  console.error(error.code === 'ENOENT' ? 'Compile .local/market.json with the authorized MCP workflow first.' : error.message);
  process.exitCode = 1;
}
