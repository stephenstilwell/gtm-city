import { buyerRoles, districts, phaseStarts, sectors, sizeBands, triggers } from './market.js';
import { chance, dollars } from './format.js';
import { stressCases } from './strategist.js';
import { dateForDay } from './planning.js';

function clean(value) {
  return String(value ?? '').replace(/[\r\n]/g, ' ').replace(/[<>]/g, '');
}

export function buildBrief({ challenge, market, report, stresses, assumptions, stations, date, launch, observed = [], intelligence }) {
  const profile = market.icp;
  const approver = profile.name ? clean(profile.name) : 'New York City target profile';
  const risks = [
    'Confirm account and office relevance before committing budget. Target eligibility is based on the selected cohort.',
    'Validate funnel rates with the first wave. Compare qualified meetings held and modeled pipeline against actual CRM outcomes.',
    'Confirm venue availability and written pricing. MTA station entries describe station activity and do not measure buyer exposure.',
  ];
  const campaigns = report.campaigns.map(campaign => {
    const district = districts.find(item => item.id === campaign.district);
    const station = stations[district.id];
    const evidence = [
      `${campaign.reached} account slots planned`,
      `${campaign.matched} with matching recent triggers at deployment`,
      campaign.warm ? `${campaign.warm} with earlier modeled touches` : '',
      campaign.guestCount ? `${campaign.guestCount} modeled cross-district guests or follow-ups` : '',
      campaign.event ? `${campaign.event.custom ? 'User-provided event' : 'Scenario event'} — ${clean(campaign.event.name)} (days ${campaign.event.start}–${campaign.event.end})` : '',
      campaign.competingEvent ? `Modeled attention conflict — ${clean(campaign.competingEvent.name)}` : '',
      campaign.channel.id === 'subway' && station?.entries != null ? `MTA: ${station.entries.toLocaleString('en-US')} estimated entries at ${station.name} on ${date}` : '',
    ].filter(Boolean).join(' · ');
    return {
      ...campaign, districtName: district.name, evidence,
      next: campaign.channel.id === 'subway' ? 'Confirm inventory, place a dedicated QR code, and check qualified visits after the flight.'
        : campaign.channel.id === 'partner' ? 'Agree on partner audience and an opt-in introduction process. Book follow-up and measure acceptance.'
          : campaign.channel.id === 'dinner' ? 'Validate the invite list, book a venue, and nominate someone to own discovery follow-up.'
            : 'Verify signal relevance, prepare account-specific hypotheses, and record held meetings in CRM.',
    };
  });
  const source = market.source === 'zoominfo'
    ? `Private ZoomInfo cohort, captured ${clean(market.capturedAt)}. The playbook contains district evidence counts and campaign assumptions.`
    : market.source === 'crm' ? 'First-party cohort. The planner supplied the evidence and geographic assignments.'
      : market.source === 'empty' ? 'No account evidence was loaded for this plan.'
        : 'Demonstration cohort. Company and signal data are fictional. The calendar contains scenario windows and any event supplied by the planner.';
  const floor = Math.min(...Object.values(stresses));
  const firstCheck = campaigns[0]?.due ?? phaseStarts(challenge)[1];
  const checkpoint = day => dateForDay(challenge.start, day) || `Day ${day}`;
  const md = [
    `# GTM City launch playbook — ${challenge.name}`, '',
    `**Target profile** — ${approver}`,
    ...(launch ? [`**Offer and buyer** — ${clean(launch.product)} · ${clean(launch.buyer)}`,
      `**Commercial objective** — ${clean(launch.objective)}`, `**Launch date** — ${launch.start} · up to ${launch.waveCapacity} team launches per wave`] : []),
    `**Segment** — ${sectors[profile.sector] ?? 'All sectors'} · ${sizeBands[profile.size] ?? 'All company sizes'} · ${triggers[profile.trigger] ?? 'Any supported trigger'}`,
    `**Window** — ${challenge.days} days · **Budget** — ${dollars(assumptions.budget)} · **Goal** — ${dollars(assumptions.target)}`,
    `**Commitment** — ${dollars(report.spent)} committed · ${dollars(report.remaining)} unallocated · ${dollars(assumptions.acv)} average contract value`,
    `**Modeled pipeline** — ${dollars(report.pipeline)} expected, ${dollars(report.lower)}–${dollars(report.upper)} model interval · ${chance(report.goalChance)} modeled goal chance`, '',
    source, '', '## Campaigns', '',
    ...campaigns.flatMap(campaign => [
      `### ${dateForDay(challenge.start, campaign.day) || `Day ${campaign.day}`} · ${campaign.channel.name} · ${campaign.districtName}`, '',
      `- Owner — ${campaign.channel.owner}`,
      `- Budget — ${dollars(campaign.cost)}`,
      `- Response checkpoint — ${dateForDay(challenge.start, campaign.due) || `day ${campaign.due}`}${campaign.due > challenge.days ? ' (outside this launch window)' : ''}`,
      `- Decision evidence — ${campaign.evidence}`,
      `- First action — ${campaign.next}`,
      `- Success metric — ${campaign.channel.metric}`,
      ...(campaign.invitees?.length ? [`- Buyer seat review — ${campaign.invitees.map((guest, index) =>
        `${market.source === 'fixture' ? `Demo seat ${index + 1}` : clean(guest.id)} (${guest.roles.map(role => buyerRoles[role]).filter(Boolean).join(', ') || 'verify role'} · ${triggers[guest.trigger] ?? 'confirm discussion trigger'})`).join(', ')}`] : []), '',
    ]),
    '## Stress tests', '',
    ...stressCases.map(({ id, label, description }) => `- **${label}** — ${dollars(stresses[id])}. ${description}`),
    ...(intelligence ? ['', '## Intelligence reviewed', '',
      `- ${clean(intelligence.offer)} · intelligence day ${intelligence.day} · ${intelligence.spent} simulated research points spent.`,
      `- ${intelligence.timing} timing checks and ${intelligence.paths} buying path checks. Verify dated triggers, current roles, and deal authority before releasing spend.`] : []),
    ...(observed.length ? ['', '## Observed CRM input', '', ...observed.map(row =>
      `- ${row.channel} — ${row.q} qualified of ${row.n} reached · ${row.won} closed won · ${dollars(row.spend)} reported spend · current model setting ${assumptions[row.channel]}% (suggested ${row.applied}%).`)] : []),
    '', '## Spend review', '',
    `- ${checkpoint(Math.min(firstCheck, challenge.days))} — review held meetings, verify the evidence and decide whether to release the next wave.`,
    ...phaseStarts(challenge).slice(1).map(day => `- ${checkpoint(day)} — modeled cumulative spend ${dollars(report.series[day].spent)} and pipeline ${dollars(report.series[day].pipeline)}.`),
    '', '## Validate before committing', '', ...risks.map(risk => '- ' + risk), '',
    '## Provenance', '',
    '- [MTA Subway Hourly Ridership](https://data.ny.gov/d/wujg-7c2s)',
    '- [NYC Open Data](https://opendata.cityofnewyork.us/)',
    '- [ZoomInfo API and MCP documentation](https://docs.gtm.ai/)', '',
  ].join('\n');
  return { campaigns, risks, source, md, floor };
}
