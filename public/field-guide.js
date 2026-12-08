import { channels, districts } from './market.js';
import { dollars, number, signed, text } from './format.js';

export const dinnerAtConflict = [['flatiron', 'dinner', 3]];
export const dinnerBeforeConflict = [['flatiron', 'dinner', 2]];

export function openingView() {
  return `<div class="intro-art" aria-hidden="true"><img src="./data/brooklyn-bridge.jpg" width="1280" height="960" alt="" fetchpriority="high"></div>
    <div class="intro-content">
      <span class="intro-kicker">New York City · Campaign simulator</span>
      <h1 id="guide-title" tabindex="-1">The city is your<br>market.</h1>
      <p>You have <strong>$8,000 and 14 days</strong> to build $210,000 in potential deals. Buy a subway takeover or borrow a partner’s audience. Then watch the city respond.</p>
      <div class="guide-actions">
        <button class="primary" data-guide="start">Make your first move <span aria-hidden="true">→</span></button>
        <button class="guide-link" data-guide="dismiss">Explore the map</button>
        <a class="guide-link" href="./founder-run.html">Play the Founder Run</a>
      </div>
      <p class="intro-disclosure">Real NYC map · Fictional companies · Simulated outcomes</p>
    </div><span class="intro-location">East River · Brooklyn Bridge</span>`;
}

export function stopView(stop, { choices, report, running, finished }) {
  const street = stop === 'ship' ? 'Midtown West' : 'Flatiron';
  const heading = stop === 'ship' ? 'The $8,000 subway bet' : 'The Founder’s Table';
  const brief = stop === 'ship'
    ? 'A builders’ meetup draws your buyers to Midtown. Spend the same $8,000 on broad reach or on introductions and follow-up.'
    : 'You have 12 buyer seats. A competing summit overlaps day 13. Try an earlier dinner, then see which evidence changes the guest list and forecast.';
  const buttons = choices.map(({ label, detail, selected, action }) => `<button class="guide-choice" data-guide="${action}" aria-pressed="${selected}">
    <strong>${label}</strong><span>${detail}</span></button>`).join('');
  return `<div class="guide-head">
      <nav class="guide-route" aria-label="Field guide stops"><span${stop === 'ship' ? ' aria-current="step"' : ''}>Midtown</span><i aria-hidden="true"></i><span${stop === 'table' ? ' aria-current="step"' : ''}>Flatiron</span></nav>
      <button class="utility" data-guide="exit">Leave field guide</button>
    </div>
    <div class="guide-stop-body">
      <div><h2 id="guide-title" tabindex="-1">${heading}</h2><p>${brief}</p></div>
      <div class="guide-choices" role="group" aria-label="${street} decision">${buttons}</div>
    </div>
    <div class="guide-bottom">
      <span>${report.campaigns.length ? `${dollars(report.spent)} committed · ${dollars(report.pipeline)} modeled pipeline` : 'Choose a campaign to see its projected trade-offs.'}</span>
      <div class="guide-actions">
        ${stop === 'table' ? '<button class="secondary" data-guide="evidence">Inspect evidence</button>' : ''}
        ${finished ? '<button class="primary" data-guide="debrief">Review results</button>' :
          `<button class="primary" data-guide="run"${report.campaigns.length ? '' : ' disabled'}>${running ? 'Pause replay' : 'Watch the launch'}</button>`}
      </div>
    </div>`;
}

export function debriefView({ report, horizon, target, alternate, guideStop }) {
  const actual = report.series[horizon];
  const reached = actual.realized >= target;
  const ratio = Math.min(100, Math.round(actual.pipeline / target * 100));
  const followups = report.campaigns.filter(campaign => campaign.due <= horizon).reduce((sum, campaign) => sum + campaign.warm, 0);
  const active = report.campaigns.filter(campaign => campaign.day <= horizon);
  const decisions = active.map(campaign => {
    const district = districts.find(item => item.id === campaign.district);
    const channel = channels.find(item => item.id === campaign.channel.id);
    const detail = campaign.due > horizon ? `Response checkpoint on day ${campaign.due}` :
      `${number.format(campaign.reached)} account slots${campaign.warm ? ` · ${campaign.warm} with earlier touches` : ''}`;
    return `<li><span class="report-day">Day ${campaign.day}</span><div><strong>${channel.name} · ${district.short}</strong>
      <small>${detail}${campaign.competingMatches ? ` · ${campaign.competingMatches} overlapping the competing event` : ''}</small></div><b>${dollars(campaign.cost)}</b></li>`;
  }).join('');
  return `<div class="report-banner">
      <div><span>Day ${horizon} results · one simulated run</span><h3>${reached ? 'Pipeline goal met.' : `${dollars(target - actual.realized)} short of goal.`}</h3></div>
      <strong>${dollars(actual.realized)}</strong>
    </div>
    <div class="report-metrics">
      <div><small>Expected pipeline</small><strong>${dollars(actual.pipeline)}</strong><div class="progress" role="meter" aria-label="Expected pipeline toward goal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${ratio}"><i style="width:${ratio}%"></i></div></div>
      <div><small>Capital spent</small><strong>${dollars(actual.spent)}</strong><small>${dollars(report.remaining)} unallocated</small></div>
      <div><small>Warm follow-up slots</small><strong>${number.format(followups)}</strong><small>Accounts reached after an earlier touch</small></div>
    </div>
    ${alternate ? `<p class="report-insight"><strong>${text(alternate.name)}</strong> would reach ${number.format(alternate.audience)} accounts with ${dollars(alternate.pipeline)} expected pipeline, ${signed(alternate.pipeline - actual.pipeline)} versus this plan.</p>` : ''}
    ${decisions ? `<h3 class="report-heading">Campaigns launched</h3><ul class="report-campaigns">${decisions}</ul>` : '<p>No campaigns were launched in this run.</p>'}
    <p class="dialog-note">Expected pipeline is an average across possible outcomes under the current assumptions. The replay samples one of those outcomes.</p>
    <div class="dialog-actions">
      <button class="secondary" data-guide="compare">Compare strategies</button>
      ${guideStop === 'ship' ? '<button class="primary" data-guide="table">Next stop · Founder’s Table</button>' :
        guideStop === 'table' ? '<button class="secondary" data-guide="playbook">Open playbook</button><button class="primary" data-guide="city">Explore the Living City</button>' :
          '<button class="primary" data-guide="playbook">Open playbook</button>'}
    </div>`;
}
