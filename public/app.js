import { applyIcp, campaignCapacity, campaignCost, challenges, channels, districtNotes, districts, makeFixture, phaseStarts, sectors, sizeBands, triggers, validateCustomEvent, validateIcp } from './market.js';
import { bounds, simulate, validAssumptions, validMoves } from './model.js';
import { makeMap, stationMatches } from './map.js';
import { buildBrief } from './brief.js';
import { chance, compact, dollars, number, rounded, text } from './format.js';
import { strategyResults, strategySetup } from './strategy-view.js';
import { challengeFromHash, challengeLink } from './sharing.js';
import { calibrateOutcomes, cohortRequest, dateForDay, evidenceLab, launchChallenge, marketAtLaunch, parseCohort, parseOutcomes, validLaunch } from './planning.js';
import { guestView, importSetup, labView, launchSetup, outcomesView } from './planning-view.js';
import { debriefView, dinnerAtConflict, dinnerBeforeConflict, openingView, stopView } from './field-guide.js';
import { cityLeads, cityMarket, cityState, compareCityMoves, makeLivingMarket, nextIntelligenceDay, offers, pointBudget,
  qualifyLead, researchRequest } from './intelligence.js';
import { intelligenceDecision, intelligenceDesk } from './intelligence-view.js';

const icons = {
  map: '<path d="m3 6 5-2 5 2 5-2v13l-5 2-5-2-5 2zm5-2v13m5-11v13"/>',
  compare: '<path d="M3 7h14m-4-4 4 4-4 4M17 15H3m4-4-4 4 4 4"/>',
  ledger: '<rect x="4" y="3" width="13" height="16" rx="2"/><path d="M8 8h5m-5 4h5m-5 4h3"/>',
  train: '<rect x="5" y="3" width="11" height="13" rx="3"/><path d="M5 10h11M8 19l2-3m4 0 2 3M8 13h.1m5 0h.1"/>',
  spark: '<path d="m10 2 1.8 6.2L18 10l-6.2 1.8L10 18l-1.8-6.2L2 10l6.2-1.8zm7 0v5m-2.5-2.5h5"/>',
  dinner: '<path d="M2 16h17M4 14a6.5 6.5 0 0 1 13 0M10.5 6V4"/>',
  target: '<circle cx="10.5" cy="10.5" r="7.5"/><circle cx="10.5" cy="10.5" r="3"/><path d="M10.5 1v3m0 13v3M1 10.5h3m13 0h3"/>',
  chevron: '<path d="m6 8 4.5 4.5L15 8"/>',
  arrow: '<path d="M4 10.5h13m-5-5 5 5-5 5"/>',
  close: '<path d="m5 5 11 11M16 5 5 16"/>',
  clock: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="M10.5 6v5l3 2"/>',
  run: '<path d="m7 4 10 6.5L7 17z"/>',
};
const icon = name => `<svg viewBox="0 0 21 21" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
const get = id => document.getElementById(id);
const demo = makeFixture();
const tableDemo = makeFixture({ related: true });
const livingDemo = makeLivingMarket();
const emptyMarket = { source: 'empty', districts: {} };
const storage = 'gtm-city.plan.v2';
const introStorage = 'gtm-city.intro.v1';
const query = new URLSearchParams(location.search);
let saved;
let introSeen;
try {
  saved = JSON.parse(localStorage.getItem(storage));
  introSeen = localStorage.getItem(introStorage);
  if (!saved) {
    const legacy = JSON.parse(localStorage.getItem('gtm-city.plan.v1'));
    if (legacy) saved = { active: 'launch', plans: { launch: legacy } };
  }
} catch { /* Browser storage is optional. */ }
const plans = saved?.plans ?? {};
let challengeId;
let challenge;
let assumptions;
let profile;
let moves;
let selected;
let phase;
let cursor = 0;
let seed;
let replay;
let report;
let layer = 'accounts';
let rawMarket = demo;
let market;
let privateMarket;
let stationByDistrict = {};
let map;
let asOf;
let strategyWorker;
let strategyReport;
let strategyIndex = 0;
let strategySettings = { reserve: 0, keep: false, waveLimit: 0 };
let sharedChallenge = challengeFromHash(location.hash);
let customEvent;
let launchBrief;
let founderCohort;
let founderSource = 'crm';
let observed = [];
let mapReady = false;
let intro = !sharedChallenge && !query.has('private') && !query.has('living') && (query.has('tour') || (!saved && !introSeen));
let guideStop;
let guideReturn;
let publicIntelligence = plans.living?.intelligence;
let privateIntelligence;
let privateCityPlan;
let intelligence;
let intelDistrict = 'flatiron';
let intelLead;
let intelComparison;

document.querySelectorAll('[data-icon]').forEach(element => { element.innerHTML = icon(element.dataset.icon); });
const layers = { accounts: 'Account fit', signals: 'Signals', events: 'Events', transit: 'Transit' };
get('layer-controls').innerHTML = Object.entries(layers).map(([id, name]) => `<button data-layer="${id}">${name}</button>`).join('');
get('challenge-select').innerHTML = Object.entries(challenges).map(([id, item]) => `<option value="${id}">${item.name}</option>`).join('');

function announce(message) { get('status').textContent = message; }
function forecast(plan, extra = {}) {
  return simulate(plan, assumptions, market, stationByDistrict, { challenge, seed, ...extra });
}
function selectChallenge(id) {
  if (!Object.hasOwn(challenges, id)) return;
  stopReplay();
  if (sharedChallenge && sharedChallenge.challengeId !== id) closeSharedChallenge();
  challengeId = id;
  const savedPlan = id === 'living' && rawMarket === privateMarket ? privateCityPlan : plans[id];
  const plan = guideStop ? undefined : sharedChallenge ?? savedPlan;
  launchBrief = id === 'founder' ? validLaunch(plan?.launch) : null;
  challenge = id === 'founder' ? launchChallenge(launchBrief) : challenges[id];
  customEvent = validateCustomEvent(plan?.custom, challenge);
  setCalendar();
  assumptions = validAssumptions({ budget: challenge.budget, target: challenge.target, acv: challenge.acv, ...plan?.assumptions });
  profile = validateIcp(plan?.profile ?? launchBrief?.profile ?? challenge.icp);
  moves = sharedChallenge ? [] : validMoves(plan?.moves ?? (guideStop === 'table' ? dinnerAtConflict : challenge.initial), assumptions.budget, challenge);
  selected = challenge.focus;
  if (id === 'living') { intelDistrict = selected; intelLead = undefined; }
  phase = 2;
  cursor = 0;
  seed = Number.isSafeInteger(plan?.seed) ? plan.seed : 17;
  get('challenge-select').value = id;
  render();
}

function setCalendar() {
  let base = challengeId === 'founder' ? launchChallenge(launchBrief) : challenges[challengeId];
  if (challengeId === 'living' && intelligence) base = { ...base, guestRole: offers[intelligence.state.offer].role };
  challenge = customEvent ? { ...base, events: [...base.events, customEvent] } : base;
}

function activeMarket() {
  if (guideStop) return guideStop === 'table' ? tableDemo : demo;
  if (challengeId === 'living') return cityMarket(intelligence.raw, intelligence.leads, intelligence.state);
  if (challengeId === 'founder') return founderSource === 'zoominfo' && privateMarket ? marketAtLaunch(privateMarket, launchBrief?.start) : founderCohort ?? emptyMarket;
  return challengeId === 'table' && rawMarket === demo ? tableDemo : rawMarket;
}

const sourceNames = { fixture: 'Demo cohorts', zoominfo: 'Private ZoomInfo', crm: 'First-party cohort', empty: 'Add evidence' };

const guideChoices = {
  ship: [
    { label: 'Take over a subway station', detail: 'Day 4 · $8,000 · reach the commute', action: 'subway', plan: challenges.ship.presets.reach.moves },
    { label: 'Pop up and follow up', detail: 'Days 4 and 8 · $8,000 · borrow the meetup crowd', action: 'partner', plan: challenges.ship.presets.layered.moves },
  ],
  table: [
    { label: 'Keep the original date', detail: 'Day 13 · overlaps the operator summit', action: 'hold', plan: dinnerAtConflict },
    { label: 'Move the dinner earlier', detail: 'Day 7 · coincides with a finance roundtable', action: 'retime', plan: dinnerBeforeConflict },
  ],
};

function samePlan(left, right) {
  return left.map(move => move.join('/')).sort().join('|') === right.map(move => move.join('/')).sort().join('|');
}

function renderGuide() {
  const guide = get('field-guide');
  guide.hidden = Boolean(sharedChallenge) || (!intro && !guideStop);
  document.body.classList.toggle('intro-open', intro && !guide.hidden);
  if (guide.hidden) return;
  const focused = guide.contains(document.activeElement) ? document.activeElement : null;
  guide.className = intro ? 'city-intro' : 'guide-stop';
  guide.innerHTML = intro ? openingView() : stopView(guideStop, {
    choices: guideChoices[guideStop].map(choice => ({ ...choice, selected: samePlan(choice.plan, moves) })),
    report, running: Boolean(replay), finished: cursor >= challenge.days,
  });
  if (focused) (focused.dataset.guide ? guide.querySelector(`[data-guide="${focused.dataset.guide}"]`) : get('guide-title'))?.focus({ preventScroll: true });
}

function dismissIntro() {
  intro = false;
  try { localStorage.setItem(introStorage, '1'); } catch { /* Browser storage is optional. */ }
  if (query.has('tour')) {
    query.delete('tour');
    history.replaceState(null, '', location.pathname + (query.size ? `?${query}` : '') + location.hash);
  }
}

function enterGuide(stop) {
  dismissIntro();
  guideReturn ??= { challengeId, rawMarket, layer };
  guideStop = stop;
  layer = 'events';
  selectChallenge(stop);
  get('guide-title').focus();
}

function leaveGuide(next = guideReturn?.challengeId ?? challengeId) {
  dismissIntro();
  if (guideReturn) ({ rawMarket, layer } = guideReturn);
  guideReturn = undefined;
  guideStop = undefined;
  selectChallenge(next);
  get('main-workspace').focus();
}

function guideAction(action) {
  if (action === 'start') enterGuide('ship');
  else if (action === 'table') { dialog.close(); enterGuide('table'); }
  else if (action === 'exit' || action === 'dismiss') leaveGuide();
  else if (action === 'compare') showCompare();
  else if (action === 'playbook') showBrief();
  else if (action === 'city') { dialog.close(); leaveGuide('living'); }
  else if (action === 'evidence') showLab();
  else if (action === 'debrief') showDebrief();
  else if (action === 'run') {
    toggleReplay();
    document.querySelector('[data-guide="run"]')?.focus();
  } else {
    const selection = guideChoices[guideStop]?.find(choice => choice.action === action);
    if (!selection) return;
    cursor = 0;
    phase = selection.plan[0][2];
    setPlan(selection.plan, selection.label + ' scheduled.');
    document.querySelector(`[data-guide="${action}"]`)?.focus();
  }
}

function renderPlanningRail() {
  const rail = get('planning-rail');
  rail.hidden = !['founder', 'table', 'living'].includes(challengeId);
  if (rail.hidden) return;
  if (challengeId === 'living') {
    const { state, raw } = intelligence;
    rail.innerHTML = `<div><strong>Living City · ${state.points} of ${pointBudget} research points</strong>
      <small>${raw.source === 'zoominfo' ? 'Authorized snapshot · Dated ZoomInfo coverage' : `Day ${state.day} · Fictional companies and developments`}</small></div>
      <div class="command-actions"><a class="secondary" href="./founder-run.html${raw.source === 'zoominfo' ? '?private' : ''}">Play the Founder Run</a><button class="primary" data-intel="desk">Open intelligence desk</button></div>`;
    return;
  }
  if (challengeId === 'table') {
    rail.innerHTML = `<div><strong>12 buyer seats · 2 hosts</strong><small>${dollars(challenge.costs.dinner)} modeled dinner commitment. Your team can launch two campaigns per wave.</small></div>
      <div class="command-actions"><button class="secondary" data-plan-action="guests">Invitation brief</button><button class="secondary" data-plan-action="lab">Evidence lab</button></div>`;
    return;
  }
  rail.innerHTML = `<div><strong>${launchBrief ? text(launchBrief.product) : 'Start with a real launch brief'}</strong>
    <small>${launchBrief ? `${text(launchBrief.buyer)} · starts ${launchBrief.start} · ${text(sourceNames[market.source])}` : 'Set your buyer, dates, budget, and team capacity.'}</small></div>
    <div class="command-actions">
      <button class="${launchBrief ? 'secondary' : 'primary'}" data-plan-action="launch">${launchBrief ? 'Edit launch brief' : 'Create launch brief'}</button>
      ${launchBrief ? `<button class="secondary" data-plan-action="cohort">Account cohort</button><button class="secondary" data-plan-action="outcomes">CRM outcomes</button>
        <button class="secondary" data-plan-action="guests">Invitation brief</button><button class="secondary" data-plan-action="lab">Evidence lab</button>` : ''}
    </div>`;
}

function closeSharedChallenge() {
  sharedChallenge = null;
  history.replaceState(null, '', location.pathname + location.search);
}

function committedMove([, , wave = 1]) {
  return challengeId === 'living' && phaseStarts(challenge)[wave - 1] < intelligence.state.day;
}

function setPlan(next, message) {
  stopReplay();
  const plan = challengeId === 'living' ? [...moves.filter(committedMove), ...next.filter(move => !committedMove(move))] : next;
  moves = validMoves(plan, assumptions.budget, challenge);
  render();
  announce(message);
}

function render() {
  if (challengeId === 'living') {
    const raw = rawMarket === demo ? livingDemo : rawMarket;
    const leads = cityLeads(raw);
    const state = cityState(raw.source === 'zoominfo' ? privateIntelligence : publicIntelligence, leads);
    intelligence = { raw, leads, state };
    setCalendar();
  }
  market = applyIcp(activeMarket(), challengeId === 'living' ? { ...profile, strict: false } : profile);
  const result = forecast(moves);
  report = result;
  const district = districts.find(candidate => candidate.id === selected);
  const cohort = market.districts[selected];
  const station = stationByDistrict[selected];
  const progress = Math.round(result.pipeline / assumptions.target * 100);
  const meter = Math.min(100, progress);
  const fixture = market.source === 'fixture';
  get('mission-title').textContent = challenge.title;
  get('mission-days').textContent = `${challenge.days} DAYS`;
  get('mission-copy').textContent = `${dollars(assumptions.budget)} in capital. ${compact(assumptions.target)} in qualified pipeline.`;
  get('shared-note').hidden = !sharedChallenge;
  if (sharedChallenge) get('shared-note').innerHTML = '<span>Shared challenge · same setup for both plans</span> <button id="leave-challenge" class="inline-button">Leave challenge</button>';
  get('guide-button').disabled = Boolean(sharedChallenge);
  get('icp-button').disabled = Boolean(sharedChallenge || guideStop);
  get('assumptions-button').disabled = Boolean(sharedChallenge || guideStop);
  get('strategist-button').disabled = !mapReady || (challengeId === 'founder' && !Object.values(market.districts).some(row => row.count));
  get('source-badge').textContent = (sourceNames[market.source] ?? 'Model cohort').toUpperCase();
  renderPlanningRail();
  renderGuide();
  get('scoreboard').innerHTML = `
    <div class="score"><span>Budget remaining</span><strong>${dollars(result.remaining)}</strong><small>of ${dollars(assumptions.budget)} available</small></div>
    <div class="score score-pipeline"><span>Expected pipeline · day ${challenge.days}</span><strong>${rounded(result.pipeline)}</strong><small>${rounded(result.lower)}–${rounded(result.upper)} · model interval</small></div>
    <div class="score"><span>Goal progress</span><strong>${progress}%</strong><div class="progress" role="progressbar" aria-label="Pipeline goal progress" aria-valuenow="${meter}" aria-valuetext="${progress}% of goal" aria-valuemin="0" aria-valuemax="100"><i style="width:${meter}%"></i></div></div>`;

  const select = get('district-select');
  if (!select) get('district-detail').innerHTML = `
    <div class="district-kicker"><span class="status-dot"></span> DISTRICT INTELLIGENCE</div>
    <h2 id="district-heading"></h2>
    <label class="district-select"><span class="sr-only">Select district</span><select id="district-select">${districts.map(item => `<option value="${item.id}">${item.name}</option>`).join('')}</select>${icon('chevron')}</label>
    <div id="district-body"></div>`;
  get('district-heading').textContent = district.name;
  get('district-select').value = selected;
  const signalLabel = challengeId === 'living' ? 'Investigated signals' : profile.trigger ? triggers[profile.trigger] : 'Relevant triggers';
  const geography = market.geography === 'hq-zip' ? `HQ ZIP ${district.zip} · cohort sample` :
    market.source === 'empty' ? 'Add a cohort to model opportunities' : 'Operator-assigned geography';
  const typeLabel = profile.name || sectors[profile.sector] || (fixture ? district.fit + ' · scenario cohort' : geography);
  const districtEvents = challenge.events.filter(item => item.district === selected);
  const moment = districtEvents.find(item => cursor >= item.start && cursor <= item.end) ??
    districtEvents.find(item => item.custom) ?? districtEvents[0];
  get('district-body').innerHTML = `
    <p class="district-fit">${text(typeLabel)}</p>
    <p class="district-character">${districtNotes[selected]}</p>
    <div class="district-stats"><div><strong>${cohort.count}<small> / ${cohort.available}</small></strong><span>Target accounts</span></div><button id="evidence-button"><strong>${cohort.signaled}</strong><span>${signalLabel} ${icon('arrow')}</span></button></div>
    <div class="moment"><span>${icon('train')}</span><div><strong>${station ? text(station.name) : 'Subway data unavailable'}</strong><small>${station?.entries != null ? `${number.format(station.entries)} estimated entries · ${text(asOf)}` : 'Station context'} · MTA</small></div></div>
    <p class="district-note">${icon('spark')} ${moment ? `${text(moment.name)} · days ${moment.start}–${moment.end} · ${moment.custom ? 'user assumption' : 'scenario'}` : 'No event on the scenario calendar'}</p>`;

  const focusedPlay = document.activeElement?.dataset.play;
  get('playbook').innerHTML = `<h3>Deploy a campaign <span>Wave ${phase} · day ${phaseStarts(challenge)[phase - 1]}</span></h3><div class="play-list">${channels.map(channel => {
    const deployed = moves.find(([districtId, channelId]) => districtId === selected && channelId === channel.id);
    const cost = campaignCost(channel, challenge);
    const affordable = result.remaining >= cost;
    const waveFull = report.campaigns.filter(movement => movement.phase === phase).length >= (challenge.waveCapacity ?? Infinity);
    const needsBrief = challengeId === 'founder' && !launchBrief;
    const closedWave = committedMove([selected, channel.id, phase]);
    const locked = deployed && committedMove(deployed);
    const canAdd = affordable && !waveFull && !needsBrief && !closedWave;
    const added = !deployed && canAdd ? forecast([...moves, [selected, channel.id, phase]], { uncertainty: false }) : null;
    const delta = added ? added.pipeline - result.pipeline : 0;
    const completes = phaseStarts(challenge)[phase - 1] + channel.lag;
    const impact = locked ? 'Committed' : deployed ? 'In plan' : closedWave ? 'Wave closed' : needsBrief ? 'Create brief' : !affordable ? 'Over budget' : waveFull ? 'Wave full' : completes > challenge.days ? 'After deadline'
      : `${delta < 0 ? '−' : '+'}${rounded(Math.abs(delta))}`;
    const explanation = !deployed && canAdd ? `Response day ${completes}. Modeled pipeline lift: ${dollars(delta)}. ` : '';
    return `<button class="play" data-play="${channel.id}" aria-pressed="${Boolean(deployed)}" aria-disabled="${Boolean(locked || (!deployed && !canAdd))}" title="${explanation}${channel.effect}">
      <span class="play-icon" style="--channel:${channel.color}">${icon(channel.icon)}</span>
      <span class="play-name">${channel.name}<small>${dollars(cost)} · up to ${campaignCapacity(channel, challenge)} accounts</small></span>
      <span class="play-impact">${impact}</span>
      <span class="play-action" aria-hidden="true">${deployed ? '✓' : '+'}</span></button>`;
  }).join('')}</div>`;
  if (focusedPlay) document.querySelector(`[data-play="${focusedPlay}"]`)?.focus();

  get('move-count').textContent = `${moves.length} ${moves.length === 1 ? 'MOVE' : 'MOVES'}`;
  get('clear-button').disabled = !moves.some(move => !committedMove(move));
  get('clear-button').textContent = challengeId === 'living' && moves.some(committedMove) ? 'Clear future moves' : 'Clear plan';
  get('campaigns').innerHTML = moves.length ? `<div class="campaign-list">${moves.map(([districtId, channelId, wave = 1], index) => {
    const { name, short } = districts.find(item => item.id === districtId);
    const channel = channels.find(item => item.id === channelId);
    const locked = committedMove([districtId, channelId, wave]);
    const schedule = phaseStarts(challenge).map((day, i) => `<option value="${i + 1}"${i + 1 === wave ? ' selected' : ''}${committedMove([districtId, channelId, i + 1]) ? ' disabled' : ''}>Day ${day}</option>`).join('');
    return `<div class="campaign"><span class="play-icon" style="--channel:${channel.color}">${icon(channel.icon)}</span><div><strong>${channel.name}</strong><button class="inline-button" data-select="${districtId}" title="Select ${name}">${short}</button></div><label class="schedule-wave"><span class="sr-only">Wave for ${channel.name} in ${name}${locked ? ' · committed' : ''}</span><select data-schedule="${index}"${locked ? ' disabled' : ''}>${schedule}</select></label><span>${dollars(campaignCost(channel, challenge))}</span><button class="icon-button remove" data-remove="${index}" aria-label="Remove ${channel.name} in ${name}"${locked ? ' disabled' : ''}>${icon('close')}</button></div>`;
  }).join('')}</div>` : '<p class="empty">Select a district, then deploy a campaign to start building your plan.</p>';

  document.querySelectorAll('[data-layer]').forEach(button => button.setAttribute('aria-pressed', String(layer === button.dataset.layer)));
  get('map-legend').innerHTML = layer === 'transit' ? '<i class="transit-key"></i> MTA service lines &amp; station entries' :
    layer === 'events' ? `<i class="events-key"></i> Audience events${challenge.events.some(event => event.competing) ? ' <i class="competition-key"></i> Competing events' : ''}` :
      `<i${layer === 'signals' ? ' class="signal-key"' : ''}></i> ${layer === 'signals' ? 'Relevant buying signals' : 'Target account concentration'} <span>· ${text(sourceNames[market.source])}</span>`;
  renderTimeline();
  if (!sharedChallenge && !guideStop && !intro) {
    const plan = { assumptions, profile, moves, seed, custom: customEvent, ...(launchBrief ? { launch: launchBrief } : {}) };
    if (challengeId === 'living' && market.source === 'zoominfo') privateCityPlan = plan;
    else {
      plans[challengeId] = { ...plan, ...(challengeId === 'living' ? { intelligence: intelligence.state } : {}) };
      try { localStorage.setItem(storage, JSON.stringify({ active: challengeId, plans })); } catch { /* Browser storage is optional. */ }
    }
  }
}

function renderTimeline() {
  const waveButtons = phaseStarts(challenge).map((day, index, starts) => {
    const wave = index + 1;
    const last = (starts[index + 1] ?? challenge.days + 1) - 1;
    const count = report.campaigns.filter(item => item.phase === wave).length;
    const eventCount = challenge.events.filter(event => event.start <= last && event.end >= day).length;
    return `<button data-phase="${wave}" aria-pressed="${wave === phase}"><span>WAVE ${wave} <small>${challenge.start ? dateForDay(challenge.start, day) : `DAYS ${day}–${last}`}</small></span><strong>${count} ${count === 1 ? 'campaign' : 'campaigns'}</strong><small>${eventCount ? `${eventCount} event ${eventCount === 1 ? 'window' : 'windows'}` : 'Open window'}</small></button>`;
  });
  get('phases').innerHTML = waveButtons.join('');
  const range = get('day-range');
  range.max = challenge.days;
  get('timeline-events').innerHTML = challenge.events.map(event => `<button data-event="${event.district}" data-day="${event.start}" class="event-chip${event.competing ? ' event-competing' : ''}"${event.custom ? ' title="User-provided event assumption"' : ''}><b>${event.start}–${event.end}</b> ${text(event.name)}${event.custom ? ' · custom' : ''}</button>`).join('') +
    (sharedChallenge ? '' : `<button id="calendar-button" class="event-chip event-add">${customEvent ? 'Edit custom event' : '+ Add custom event'}</button>`);
  renderPlayhead();
}

function renderPlayhead() {
  const point = report.series[cursor];
  get('replay-day').textContent = challenge.start && cursor ? dateForDay(challenge.start, cursor) : `Day ${cursor} / ${challenge.days}`;
  get('day-range').value = cursor;
  get('replay-result').textContent = `${rounded(point.realized)} sampled · ${rounded(point.pipeline)} expected · ${rounded(point.spent)} spent`;
  get('replay-button').innerHTML = replay ? 'Pause replay' : `${icon('run')} Replay launch`;
  get('debrief-button').hidden = cursor < challenge.days;
  get('timeline-events').querySelectorAll('[data-event]').forEach((button, index) => {
    const event = challenge.events[index];
    button.classList.toggle('event-live', cursor >= event.start && cursor <= event.end);
  });
  map?.update({ selected, layer, market, result: report, events: challenge.events, cursor });
}

function stopReplay() {
  clearInterval(replay);
  replay = undefined;
}

function startReplay() {
  stopReplay();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finishReplay();
    return;
  }
  if (cursor >= challenge.days) cursor = 0;
  replay = setInterval(() => {
    if (++cursor >= challenge.days) finishReplay();
    else renderPlayhead();
  }, 180);
  renderPlayhead();
}

function finishReplay() {
  stopReplay();
  cursor = challenge.days;
  renderPlayhead();
  renderGuide();
  if (guideStop) showDebrief();
  else announce('Replay complete. Open Debrief to review the results.');
}

function toggleReplay() {
  if (replay) { stopReplay(); renderPlayhead(); }
  else startReplay();
  renderGuide();
}

function selectDistrict(id) {
  selected = id;
  render();
}

const dialog = get('dialog');
function openDialog(title, body) {
  dialog.classList.toggle('wide-dialog', ['Strategy desk', 'Evidence lab', 'Launch debrief', 'Intelligence desk', 'Intelligence comparison'].includes(title));
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title" tabindex="-1">${title}</h2><button class="icon-button" data-close aria-label="Close dialog">${icon('close')}</button></div>${body}`;
  if (dialog.open) get('dialog-title').focus();
  else dialog.showModal();
  dialog.scrollTop = 0;
}

function showIntelligence() {
  openDialog('Intelligence desk', intelligenceDesk({ ...intelligence, profile, district: intelDistrict, selected: intelLead }));
}

function updateIntelligence(next) {
  if (intelligence.raw.source === 'zoominfo') privateIntelligence = next;
  else publicIntelligence = next;
  render();
  showIntelligence();
}

function intelligenceAction(action) {
  if (challengeId !== 'living') return;
  const { raw, leads, state } = intelligence;
  if (action === 'desk') { showIntelligence(); return; }
  if (action === 'advance') {
    const next = nextIntelligenceDay(leads, state.day, challenge);
    if (Number.isFinite(next)) {
      stopReplay();
      cursor = next;
      phase = phaseStarts(challenge).indexOf(next) + 1 || phase;
      layer = 'signals';
      updateIntelligence({ ...state, day: next });
    }
    return;
  }
  if (action === 'reset') {
    stopReplay();
    cursor = 0;
    moves = [];
    updateIntelligence({ offer: state.offer });
    return;
  }
  if (action === 'compare') {
    intelComparison = compareCityMoves({ raw, leads, state, profile, moves, assumptions, challenge, stations: stationByDistrict });
    openDialog('Intelligence comparison', intelligenceDecision(intelComparison));
    return;
  }
  if (action === 'load' && intelComparison?.after) {
    const [district, , wave] = intelComparison.after.move;
    selected = district;
    phase = wave;
    setPlan([...moves, intelComparison.after.move], 'Campaign scheduled from the intelligence comparison.');
    dialog.close();
    return;
  }
  const key = get('intel-account')?.value;
  const lead = leads.find(row => row.key === key);
  if (!lead || !qualifyLead(lead, profile)) return;
  if (action === 'request' && raw.source === 'zoominfo') {
    download(JSON.stringify(researchRequest(lead, state, profile), null, 2), 'gtm-city-research-brief.json', 'application/json');
    return;
  }
  if (action !== 'timing' && action !== 'path') return;
  const next = cityState({ ...state, reports: [...state.reports, { account: lead.account.id, kind: action, day: state.day }] }, leads);
  if (next.reports.length > state.reports.length) {
    intelLead = lead.key;
    updateIntelligence(next);
    announce(`${next.points} research points remaining.`);
  }
}

function showDebrief() {
  const choices = guideChoices[guideStop];
  const other = choices?.some(choice => samePlan(choice.plan, moves)) && choices.find(choice => !samePlan(choice.plan, moves));
  const alternate = other ? { name: other.label, ...forecast(other.plan, { summary: true }) } : null;
  openDialog('Launch debrief', debriefView({ report, horizon: challenge.days, target: assumptions.target, alternate, guideStop }));
}
dialog.addEventListener('close', () => {
  if (!dialog.open) stopStrategy();
});

function stopStrategy() {
  strategyWorker?.terminate();
  strategyWorker = undefined;
}

function showStrategist() {
  stopReplay();
  renderPlayhead();
  stopStrategy();
  openDialog('Strategy desk', strategySetup({
    budget: assumptions.budget,
    source: market.source, checkpoint: cursor < challenge.days ? cursor : 0,
    accounts: new Set(Object.values(market.districts).flatMap(row => row.accounts.map(account => account.id))).size,
    ...strategySettings,
  }));
}

function showStrategyResults() {
  openDialog('Strategy desk', strategyResults(strategyReport, strategyIndex));
}

function runStrategist(form) {
  strategySettings = { reserve: Number(form.reserve), keep: form.keep === 'on', waveLimit: Number(form.waveLimit) };
  if (strategySettings.keep && report.spent > assumptions.budget - Math.floor(assumptions.budget * strategySettings.reserve / 100)) {
    get('strategy-form').insertAdjacentHTML('beforeend', '<p class="strategy-error" role="alert">Your scheduled campaigns exceed the available spend after reserve.</p>');
    return;
  }
  strategyReport = undefined;
  strategyIndex = 0;
  openDialog('Strategy desk', `
    <p id="strategy-progress" role="status" class="dialog-intro">Reading the active cohort and campaign calendar…</p>
    <progress id="search-meter" class="search-meter" aria-label="Strategy search budget used"></progress>
    <div class="dialog-actions"><button class="secondary" data-strategy-settings>Cancel search</button></div>`);
  function showError(message) {
    stopStrategy();
    openDialog('Strategy desk', `<p class="strategy-error" role="alert">${text(message)}</p>
      <div class="dialog-actions"><button class="secondary" data-strategy-settings>Back to constraints</button></div>`);
  }
  try {
    const worker = new Worker(new URL('./strategist-worker.js', import.meta.url), { type: 'module' });
    strategyWorker = worker;
    worker.addEventListener('error', () => {
      if (strategyWorker === worker && dialog.open) showError('The strategy search could not start. Reload the app and try again.');
    });
    worker.addEventListener('message', ({ data }) => {
      if (strategyWorker !== worker || !dialog.open) return;
      if (data.type === 'error') return showError(data.message);
      if (data.type === 'result') {
        strategyReport = data.result;
        stopStrategy();
        showStrategyResults();
        dialog.querySelector('[data-strategy-option="0"]')?.focus();
        return;
      }
      const { stage, evaluated, limit } = data.progress;
      const meter = get('search-meter');
      meter.max = limit;
      meter.value = evaluated;
      get('strategy-progress').textContent = stage === 'explain' ?
        `Testing the best plans found across ${number.format(evaluated)} candidates…` :
        `${number.format(evaluated)} campaign plans evaluated…`;
    });
    worker.postMessage({ challenge, challengeId, assumptions, market, stations: stationByDistrict, current: moves,
      after: Math.max(form.checkpoint === 'on' ? cursor : 0, challengeId === 'living' ? intelligence.state.day - 1 : 0), ...strategySettings });
  } catch {
    showError('The strategy search is unavailable in this browser.');
  }
}
function showCompare() {
  const strategies = [['current', { name: 'Your plan', moves }], ...Object.entries(challenge.presets)];
  if (sharedChallenge) strategies.splice(1, 0, ['shared', { name: 'Shared challenger plan', moves: sharedChallenge.moves }]);
  if (Object.values(market.districts).some(cohort => cohort.signaled)) strategies.push(['blind', { name: 'Your plan without signal prioritization', moves }]);
  const forecasts = strategies.map(([id, plan]) => ({ id, ...plan, ...forecast(plan.moves, { signalBlind: id === 'blind' }) }));
  const high = Math.max(assumptions.target, ...forecasts.map(row => row.pipeline));
  const goalPosition = Math.min(99.8, 100 * assumptions.target / high);
  openDialog('Compare strategies', `
    <p class="dialog-intro">${text(challenge.brief)} All rows use the same account cohort and conversion assumptions.</p>
    <div class="comparison-actions"><button class="secondary" data-plan-action="lab">Open evidence lab</button></div>
    <div class="compare-list">${forecasts.map(row => `
      <article class="comparison"><div class="comparison-top"><strong>${row.name}</strong><span>${dollars(row.pipeline)}</span></div>
      <div class="comparison-track"><div class="progress"><i style="width:${100 * row.pipeline / high}%"></i></div><span style="left:${goalPosition}%"></span></div>
      <div class="comparison-bottom"><span>${dollars(row.spent)} spend · ${row.audience} modeled accounts reached · ${text(chance(row.goalChance))} modeled goal chance</span>
      ${challenge.presets[row.id] ? `<button class="secondary" data-preset="${row.id}">Load plan ${icon('arrow')}</button>` : ''}</div>
      </article>`).join('')}</div>
    <p class="dialog-note"><span class="goal-key"></span> ${dollars(assumptions.target)} goal. Event fit, campaign date, capacity, and follow-up determine outcomes. Goal chance assumes independent outcomes across companies at these rates.</p>`);
}

function showLab() {
  if (!moves.length) {
    openDialog('Evidence lab', '<p class="dialog-intro">Schedule a campaign first. The lab compares the same plan under four changes to its evidence.</p>');
    return;
  }
  openDialog('Evidence lab', labView(evidenceLab({ market: activeMarket(), profile, moves, assumptions, challenge, stations: stationByDistrict }),
    sourceNames[market.source]));
}

function showCohort() {
  const detail = activeMarket().source === 'empty' ? 'Add a first-party cohort or compile a ZoomInfo snapshot in the authorized local workflow.' :
    `${sourceNames[activeMarket().source]} is active. Companies must meet the target profile before entering the plan.`;
  openDialog('Account cohort', `<p class="dialog-intro">${text(detail)}</p>
    <div class="planning-menu">
      <button class="secondary" data-plan-action="request">Download ZoomInfo cohort request</button>
      <button class="secondary" data-plan-action="cohort-import">Import first-party cohort CSV</button>
      ${privateMarket ? `<button class="secondary" data-toggle-market>${founderSource === 'zoominfo' ? 'Use first-party cohort' : 'Use local ZoomInfo snapshot'}</button>` : ''}
    </div><p class="dialog-note">The request includes district ZIPs, buyer role, and company filters. Run it in an authorized ZoomInfo client. <a href="https://github.com/stephenstilwell/gtm-city/blob/main/docs/planning.md" target="_blank" rel="noreferrer">Local integration guide</a></p>`);
}

function importPlanning(kind) {
  openDialog(kind === 'cohort' ? 'First-party account cohort' : 'Observed CRM outcomes',
    importSetup(kind, kind === 'cohort' ? Boolean(founderCohort) : observed.length > 0));
}

function observedRates() {
  return calibrateOutcomes(observed, assumptions.conversion);
}

function planningAction(action) {
  if (action === 'launch' && !sharedChallenge) openDialog('Launch brief', launchSetup(launchBrief && { ...launchBrief, profile }));
  if (action === 'lab') showLab();
  if (action === 'guests') openDialog('Invitation brief', guestView(report.campaigns.filter(item => item.invitees), challenge, market));
  if (action === 'cohort' && launchBrief) showCohort();
  if (action === 'cohort-import' && launchBrief) importPlanning('cohort');
  if (action === 'outcomes' && launchBrief) {
    if (observed.length) openDialog('Observed CRM outcomes', outcomesView(observedRates()));
    else importPlanning('outcomes');
  }
  if (action === 'outcomes-import' && launchBrief) importPlanning('outcomes');
  if (action === 'request' && launchBrief) {
    download(JSON.stringify(cohortRequest(launchBrief, profile), null, 2), 'gtm-city-zoominfo-request.json', 'application/json');
  }
  if (action === 'calibrate' && launchBrief && observed.length) {
    const rates = Object.fromEntries(observedRates().map(row => [row.channel, row.applied]));
    assumptions = validAssumptions({ ...assumptions, ...rates });
    render();
    dialog.close();
    announce('Applied the aggregate CRM conversion estimates.');
  }
  if (action === 'remove-cohort') {
    founderCohort = undefined;
    render();
    showCohort();
  }
  if (action === 'remove-outcomes') {
    observed = [];
    importPlanning('outcomes');
  }
}

function showCalendar() {
  const entry = customEvent ?? { name: '', district: selected, sector: profile.sector || 'software',
    start: phaseStarts(challenge)[phase - 1], end: Math.min(challenge.days, phaseStarts(challenge)[phase - 1] + 2), guests: 15 };
  openDialog('Custom event', `
    <p class="dialog-intro">Add an event window to your scenario. Audience assumptions affect subway and pop-up reach during that window.</p>
    <form id="calendar-form"><div class="input-grid">
      <label>Event name<input name="name" maxlength="64" value="${text(entry.name)}" placeholder="e.g. Partner summit"></label>
      <label>District<select name="district">${districts.map(item => `<option value="${item.id}"${entry.district === item.id ? ' selected' : ''}>${item.name}</option>`).join('')}</select></label>
      <label>Audience sector<select name="sector">${Object.entries(sectors).map(([id, label]) => `<option value="${id}"${entry.sector === id ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
      <label>Event effect<select name="competing"><option value="false">Audience opportunity</option><option value="true"${entry.competing ? ' selected' : ''}>Competing event</option></select></label>
      <label>Visiting share (%)<input name="guests" type="number" min="0" max="60" value="${entry.guests}" required></label>
      <label>Start day<input name="start" type="number" min="1" max="${challenge.days}" value="${entry.start}" required></label>
      <label>End day<input name="end" type="number" min="1" max="${challenge.days}" value="${entry.end}" required></label>
    </div><p class="dialog-note">Visiting share applies to audience opportunities. A competing event assumes a 35% qualified-response haircut at full overlap.</p>
    <div class="dialog-actions">${customEvent ? '<button type="button" class="secondary" data-remove-event>Remove event</button>' : ''}
      <button class="primary" type="submit">Apply event</button></div></form>`);
}

function showShare() {
  const url = challengeLink({ challengeId, assumptions, profile, moves, seed, custom: customEvent, source: market.source }, location.href);
  if (!url) return;
  openDialog('Share a challenge', `
    <p class="dialog-intro">Send a link so someone can beat your plan using the same budget, target profile, and calendar. The link includes planning inputs and campaign moves. It omits profile and custom event names.</p>
    <label class="share-url">Challenge link<input id="share-url" readonly value="${text(url)}"></label>
    <div class="dialog-actions"><button class="primary" data-copy-challenge>Copy link</button></div>
    <p id="share-status" role="status"></p>`);
}

function showAssumptions() {
  const labels = launchBrief ? { conversion: 'Overall conversion (%)' } :
    { budget: 'Starting budget ($)', target: 'Pipeline goal ($)', acv: 'Average contract value ($)', conversion: 'Overall conversion (%)' };
  const input = (key, label) => `<label>${label}<input required type="number" min="${key === 'budget' ? Math.max(bounds[key][0], report.spent) : bounds[key][0]}" max="${bounds[key][1]}" step="1" name="${key}" value="${assumptions[key]}"></label>`;
  openDialog('Scenario assumptions', `
    <p class="dialog-intro">${launchBrief ? 'Change conversion rates here. Edit the launch brief to change the budget, goal, or contract value.' :
      'Edit planning inputs. A budget below your current spend requires removing campaigns first.'}</p>
    <form id="assumptions-form"><div class="input-grid">${Object.entries(labels).map(([key, label]) => input(key, label)).join('')}</div>
    <details class="channel-inputs"><summary>Channel effectiveness</summary><p>100% uses the scenario’s base rates. Set a channel to 0% to model no contribution.</p>
    <div class="input-grid">${channels.map(channel => input(channel.id, `${channel.name} (%)`)).join('')}</div></details>
    <div class="dialog-actions"><button class="primary" type="submit">Apply assumptions</button></div></form>`);
}

function showIcp() {
  const options = (key, choices, label) => `<label>${label}<select name="${key}"><option value="">Any</option>${Object.entries(choices).map(([id, name]) => `<option value="${id}"${profile[key] === id ? ' selected' : ''}>${name}</option>`).join('')}</select></label>`;
  const eligible = Object.values(market.districts).reduce((sum, row) => sum + row.count, 0);
  openDialog('Target profile', `
    <p class="dialog-intro">Define which companies your campaigns can reach. A trigger type narrows what counts as timely evidence. ${eligible} district memberships currently match.</p>
    <form id="icp-form"><div class="input-grid">
      <label>Profile name<input name="name" maxlength="60" value="${text(profile.name)}" placeholder="e.g. Mid-market infrastructure"></label>
      ${options('sector', sectors, 'Sector')}${options('size', sizeBands, 'Employee band')}${options('trigger', triggers, 'Relevant trigger')}
    </div>${challengeId === 'living' ? '' : `<label class="check-row"><input name="strict" type="checkbox"${profile.strict ? ' checked' : ''}> Require a relevant recent trigger for account eligibility</label>`}
    <div class="dialog-actions"><button class="primary" type="submit">Apply profile</button></div></form>`);
}

function showEvidence() {
  if (challengeId === 'living') { intelDistrict = selected; intelLead = undefined; showIntelligence(); return; }
  const district = districts.find(item => item.id === selected);
  const cohort = market.districts[selected];
  const summaries = Object.entries(triggers).flatMap(([kind, label]) => {
    const ages = cohort.accounts.map(account => account.evidence?.find(item => item.kind === kind)?.age)
      .filter(age => Number.isFinite(age) && age >= 0 && age <= 90);
    return ages.length ? [{ kind, label, count: ages.length, recent: Math.min(...ages) }] : [];
  });
  openDialog(`${district.name} evidence`, `
    <p class="dialog-intro">${cohort.count} of ${cohort.available} district accounts match your profile. Campaign priority uses the newest qualifying trigger per account. ${text(sourceNames[market.source])}.</p>
    ${summaries.length ? `<ul class="trigger-list">${summaries.map(row =>
      `<li><strong>${row.label}</strong><span>${row.count} ${row.count === 1 ? 'account' : 'accounts'} · newest ${row.recent}d before capture${profile.trigger && profile.trigger !== row.kind ? ' · outside selected trigger' : ''}</span></li>`).join('')}</ul>`
      : '<p class="empty">No supported recent trigger appears in the selected cohort.</p>'}
    ${sharedChallenge ? '' : '<div class="dialog-actions"><button class="secondary" id="icp-button-dialog">Edit target profile</button></div>'}`);
}

function planBrief() {
  const stresses = {
    slower: forecast(moves, { rateMultiplier: 0.75, summary: true }).pipeline,
    events: forecast(moves, { challenge: { ...challenge, events: [] }, summary: true }).pipeline,
    signals: forecast(moves, { signalBlind: true, summary: true }).pipeline,
  };
  return buildBrief({ challenge, market, report, stresses, assumptions, stations: stationByDistrict, date: asOf,
    launch: launchBrief, observed: launchBrief ? observedRates() : [], intelligence: challengeId === 'living' ? {
      offer: offers[intelligence.state.offer].name, day: intelligence.state.day, spent: pointBudget - intelligence.state.points,
      timing: intelligence.state.reports.filter(item => item.kind === 'timing').length,
      paths: intelligence.state.reports.filter(item => item.kind === 'path').length,
    } : undefined });
}

function showBrief() {
  const brief = planBrief();
  openDialog('Launch playbook', `
    <p class="dialog-intro">${text(brief.source)} Expected pipeline ${dollars(report.pipeline)} · ${text(chance(report.goalChance))} modeled goal chance · ${dollars(brief.floor)} downside.</p>
    <div class="brief-campaigns">${brief.campaigns.length ? brief.campaigns.map(item => `<article>
      <span>${dateForDay(challenge.start, item.day) || `DAY ${item.day}`} · ${text(item.districtName)} · ${dollars(item.cost)}</span><strong>${item.channel.name}</strong>
      <p>${text(item.evidence)}</p><p><b>${item.channel.owner}</b> · ${item.next}</p><p><b>Measure</b> ${item.channel.metric}</p>
      </article>`).join('') : '<p>Add a campaign to produce a dated playbook.</p>'}</div>
    <div class="dialog-actions">${market.source === 'fixture' && challengeId !== 'living' ? '<button class="secondary" data-share-challenge>Share challenge</button>' : ''}
      <button class="primary" data-download>Download Markdown</button></div>`);
}

function download(content, filename, mime) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showSources() {
  const details = {
    fixture: 'Accounts, buying signals, industry mix and event windows are fictional scenario inputs.',
    crm: 'Account membership, role hints and trigger dates were supplied by the planner. The importer aliases account keys in this tab.',
    empty: 'No account evidence is loaded. Import a first-party cohort or use an authorized local ZoomInfo snapshot.',
    zoominfo: `Captured ${text(market.capturedAt)} · ${market.geography === 'hq-zip' ? 'mapped by exact company HQ ZIPs' : 'matched by domain with operator-assigned districts'}. Cohort results reflect the sample and its captured triggers.`,
  };
  const usePrivate = challengeId === 'founder' ? founderSource !== 'zoominfo' : rawMarket === demo;
  openDialog('Data & model', `<dl class="sources">
    <dt>Verified public data</dt><dd>NYC shoreline and streets, a sample of public building outlines and reported roof heights, and MTA service geometry, stations and historical estimated entries. Colored columns show the selected lens metric. <a href="https://data.ny.gov/d/wujg-7c2s" target="_blank" rel="noreferrer">MTA ridership data</a></dd>
    <dt>${sourceNames[market.source]}</dt><dd>${details[market.source]}</dd>
    <dt>Geographic inference</dt><dd>District markers are planning anchors. The nearest MTA complex supplies local transit context. Account and signal counts come from the selected cohort.</dd>
    <dt>Planning assumptions and simulated outcomes</dt><dd>Campaign rates, event windows, guest overlap and follow-up effects are assumptions. The 10th–90th percentile interval and goal chance assume independent outcomes across companies. A replay is one reproducible draw from those modeled outcomes.</dd>
    </dl>${privateMarket && !sharedChallenge && !guideStop ? `<div class="dialog-actions"><button class="primary" data-toggle-market>${usePrivate ? 'Use private ZoomInfo snapshot' : challengeId === 'founder' ? 'Use first-party cohort' : 'Use demo cohorts'}</button></div>` : ''}`);
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.guide) { guideAction(button.dataset.guide); return; }
  if (button.dataset.intel) { intelligenceAction(button.dataset.intel); return; }
  if (button.dataset.intelLead && challengeId === 'living') { intelLead = button.dataset.intelLead; showIntelligence(); return; }
  if (button.id === 'guide-button') {
    if (guideStop) leaveGuide();
    intro = true;
    renderGuide();
    get('guide-title').focus();
    return;
  }
  if (button.id === 'debrief-button') showDebrief();
  const { play, remove, preset } = button.dataset;
  if (button.dataset.planAction) planningAction(button.dataset.planAction);
  if (button.id === 'compare-button') showCompare();
  if (button.id === 'calendar-button' && !sharedChallenge) showCalendar();
  if ('removeEvent' in button.dataset) {
    customEvent = null;
    setCalendar();
    render();
    dialog.close();
    get('calendar-button')?.focus();
  }
  if (button.id === 'leave-challenge') {
    closeSharedChallenge();
    selectChallenge(challengeId);
  }
  if ('shareChallenge' in button.dataset) showShare();
  if ('copyChallenge' in button.dataset) {
    const input = get('share-url');
    input.select();
    get('share-status').textContent = 'Copy the selected link.';
    navigator.clipboard?.writeText(input.value).then(() => {
      const status = get('share-status');
      if (status) status.textContent = 'Challenge link copied.';
    }).catch(() => {
      const status = get('share-status');
      if (status) status.textContent = 'Copy the selected link.';
    });
  }
  if (button.id === 'strategist-button' || 'strategySettings' in button.dataset) showStrategist();
  if (button.dataset.strategyOption != null) {
    strategyIndex = Number(button.dataset.strategyOption);
    showStrategyResults();
    dialog.querySelector(`[data-strategy-option="${strategyIndex}"]`)?.focus();
  }
  if ('strategyLoad' in button.dataset && strategyReport) {
    const chosen = strategyReport.strategies[strategyIndex];
    if (chosen.decisions.length) {
      selected = chosen.decisions[0].district;
      phase = chosen.moves.find(move => move[0] === selected && move[1] === chosen.decisions[0].channel)?.[2] ?? 1;
    }
    setPlan(chosen.moves, 'Strategist plan loaded. Use replay to inspect timing.');
    dialog.close();
  }
  if (button.id === 'assumptions-button') showAssumptions();
  if ((button.id === 'icp-button' || button.id === 'icp-button-dialog') && !sharedChallenge && !guideStop) {
    if (challengeId === 'founder') planningAction('launch');
    else showIcp();
  }
  if (button.id === 'evidence-button') showEvidence();
  if (button.id === 'brief-button') showBrief();
  if ('download' in button.dataset) download(planBrief().md, `gtm-city-${challengeId}-playbook.md`, 'text/markdown;charset=utf-8');
  if (['sources-button', 'footer-sources', 'source-badge'].includes(button.id)) showSources();
  if (button.id === 'clear-button') setPlan([], challengeId === 'living' && moves.some(committedMove) ? 'Future campaigns cleared.' : 'Campaign plan cleared.');
  if ('close' in button.dataset) dialog.close();
  if ('toggleMarket' in button.dataset && !sharedChallenge) {
    if (challengeId === 'founder') founderSource = founderSource === 'zoominfo' ? 'crm' : 'zoominfo';
    else rawMarket = rawMarket === demo ? privateMarket : demo;
    dialog.close();
    if (challengeId === 'living') selectChallenge(challengeId);
    else render();
  }
  if (button.dataset.layer) { layer = button.dataset.layer; render(); }
  if (button.dataset.map) {
    const pitched = map?.navigate(button.dataset.map) ?? false;
    get('pitch-button').setAttribute('aria-pressed', String(pitched));
  }
  if (button.dataset.select) selectDistrict(button.dataset.select);
  if (button.dataset.phase) {
    stopReplay();
    phase = Number(button.dataset.phase);
    cursor = phaseStarts(challenge)[phase - 1];
    render();
    document.querySelector(`[data-phase="${phase}"]`)?.focus();
  }
  if (button.dataset.event) {
    stopReplay();
    cursor = Number(button.dataset.day);
    layer = 'events';
    selectDistrict(button.dataset.event);
    document.querySelector(`[data-event="${button.dataset.event}"][data-day="${button.dataset.day}"]`)?.focus();
  }
  if (button.id === 'replay-button') toggleReplay();
  if (button.id === 'seed-button') {
    stopReplay();
    seed = (seed + 1) % 2147483647;
    cursor = 0;
    render();
    announce(`Replay seed ${seed} selected.`);
  }
  if (play && button.getAttribute('aria-disabled') !== 'true') {
    const deployed = button.getAttribute('aria-pressed') === 'true';
    const name = channels.find(item => item.id === play).name;
    setPlan(deployed ? moves.filter(([id, channel]) => id !== selected || channel !== play) : [...moves, [selected, play, phase]],
      `${name} ${deployed ? 'removed' : 'scheduled for wave ' + phase}.`);
  }
  if (remove != null) {
    setPlan(moves.filter((_, index) => index !== Number(remove)), 'Campaign removed.');
    const fallback = get('clear-button').disabled ? get('compare-button') : get('clear-button');
    (document.querySelector(`[data-remove="${remove}"]`) ?? fallback).focus();
  }
  if (preset) {
    const plan = challenge.presets[preset];
    selected = plan.moves[0][0];
    const accepted = validMoves(plan.moves, assumptions.budget, challenge);
    setPlan(accepted, accepted.length === plan.moves.length ? `${plan.name} loaded.` : `${plan.name} loaded with campaigns that fit the budget.`);
    dialog.close();
  }
});
document.addEventListener('change', async event => {
  if (challengeId === 'living' && event.target.id.startsWith('intel-')) {
    if (event.target.id === 'intel-offer') updateIntelligence({ ...intelligence.state, offer: event.target.value });
    else {
      if (event.target.id === 'intel-district') { intelDistrict = event.target.value; intelLead = undefined; }
      if (event.target.id === 'intel-account') intelLead = event.target.value;
      showIntelligence();
    }
    get(event.target.id)?.focus({ preventScroll: true });
    return;
  }
  if (event.target.id === 'planning-file') {
    const form = event.target.form;
    const file = event.target.files[0];
    if (!file) return;
    form.querySelector('.strategy-error')?.remove();
    try {
      if (file.size > 200000) throw new Error('Select a CSV under 200 KB.');
      form.elements.csv.value = await file.text();
    } catch (error) {
      form.insertAdjacentHTML('beforeend', `<p class="strategy-error" role="alert">${text(error.message)}</p>`);
    }
    return;
  }
  if (event.target.id === 'district-select') selectDistrict(event.target.value);
  if (event.target.id === 'challenge-select') {
    if (guideStop || intro) leaveGuide(event.target.value);
    else selectChallenge(event.target.value);
  }
  if (event.target.dataset.schedule != null) {
    const index = Number(event.target.dataset.schedule);
    const next = moves.map((move, position) => position === index ? [move[0], move[1], Number(event.target.value)] : move);
    if (!committedMove(moves[index]) && !committedMove(next[index]) && validMoves(next, assumptions.budget, challenge).length === moves.length) setPlan(next, 'Campaign timing updated.');
    else { render(); announce('That wave is full. Choose another wave or remove a campaign.'); }
    document.querySelector(`[data-schedule="${index}"]`)?.focus();
  }
});
get('day-range').addEventListener('input', event => {
  stopReplay();
  cursor = Number(event.target.value);
  renderPlayhead();
  if (guideStop) renderGuide();
});

document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault();
  if (intro) leaveGuide();
  else get('main-workspace').focus();
});
document.addEventListener('submit', event => {
  if (event.target.id === 'launch-form' || event.target.id === 'planning-import') {
    event.preventDefault();
    const form = event.target;
    const input = Object.fromEntries(new FormData(form));
    form.querySelector('.strategy-error')?.remove();
    try {
      if (form.id === 'launch-form') {
        const plan = validLaunch({ ...input, name: profile.name });
        if (!plan) throw new Error('Check the launch date, commercial fields, and numeric limits.');
        const existing = plans.founder;
        const committed = existing?.moves ?? [];
        if (validMoves(committed, plan.budget, launchChallenge(plan)).length !== committed.length) {
          throw new Error('Existing campaigns exceed the new budget or team capacity. Adjust the plan first.');
        }
        plans.founder = { ...existing, launch: plan, profile: plan.profile,
          assumptions: { ...existing?.assumptions, budget: plan.budget, target: plan.target, acv: plan.acv } };
        selectChallenge('founder');
        dialog.close();
        announce('Launch brief saved.');
      } else if (form.dataset.kind === 'cohort') {
        founderCohort = parseCohort(input.csv);
        founderSource = 'crm';
        render();
        dialog.close();
        announce('First-party cohort imported for this tab.');
      } else {
        observed = parseOutcomes(input.csv);
        openDialog('Observed CRM outcomes', outcomesView(observedRates()));
      }
    } catch (error) {
      form.insertAdjacentHTML('beforeend', `<p class="strategy-error" role="alert">${text(error.message)}</p>`);
    }
    return;
  }
  if (event.target.id === 'calendar-form') {
    event.preventDefault();
    event.target.querySelector('.strategy-error')?.remove();
    const edited = validateCustomEvent(Object.fromEntries(new FormData(event.target)), challenge);
    if (!edited) {
      event.target.insertAdjacentHTML('beforeend', '<p class="strategy-error" role="alert">Enter an end day on or after the start day.</p>');
      return;
    }
    customEvent = edited;
    setCalendar();
    render();
    dialog.close();
    get('calendar-button')?.focus();
    return;
  }
  if (event.target.id === 'strategy-form') {
    event.preventDefault();
    event.target.querySelector('.strategy-error')?.remove();
    runStrategist(Object.fromEntries(new FormData(event.target)));
    return;
  }
  if (!['assumptions-form', 'icp-form'].includes(event.target.id)) return;
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.target));
  stopReplay();
  if (event.target.id === 'icp-form') profile = validateIcp(form);
  else assumptions = validAssumptions({ ...assumptions, ...form });
  render();
  dialog.close();
  announce('Planning inputs updated.');
});

selectChallenge(sharedChallenge?.challengeId ?? (query.has('living') ? 'living' : saved?.active && Object.hasOwn(challenges, saved.active) ? saved.active : 'launch'));
window.addEventListener('hashchange', () => {
  const incoming = challengeFromHash(location.hash);
  if (incoming || sharedChallenge) {
    sharedChallenge = incoming;
    if (incoming) {
      intro = false;
      guideStop = undefined;
      guideReturn = undefined;
      rawMarket = demo;
    }
    selectChallenge(incoming?.challengeId ?? challengeId);
  }
});
const geo = fetch('./data/nyc.json').then(response => {
  if (!response.ok) throw new Error('NYC data unavailable');
  return response.json();
});
const optionalMapData = path => fetch(path).then(response => response.ok ? response.json() : []).catch(() => []);
Promise.all([geo, optionalMapData('./data/routes.json'), optionalMapData('./data/buildings.json')]).then(([data, routes, buildings]) => {
  asOf = data.period;
  stationByDistrict = stationMatches(data);
  map = makeMap({ ...data, routes, buildings }, get('map-canvas'), get('map-markers'), selectDistrict);
  if (matchMedia('(min-width: 1050px)').matches && buildings.length) {
    get('pitch-button').setAttribute('aria-pressed', String(map.navigate('pitch')));
  }
  render();
}).catch(() => { get('map-error').hidden = false; }).finally(() => { mapReady = true; render(); });

if (!guideStop && query.has('private') && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) {
  fetch('./private/market', { cache: 'no-store' }).then(response => response.ok ? response.json() : null).then(snapshot => {
    if (snapshot?.source === 'zoominfo') privateMarket = snapshot;
    if (privateMarket && !sharedChallenge && !guideStop) {
      if (challengeId === 'founder') founderSource = 'zoominfo';
      else rawMarket = privateMarket;
      if (challengeId === 'living') selectChallenge(challengeId);
      else render();
    }
  }).catch(() => {});
}
