import { makeMap, stationMatches } from './map.js';
import { channels, districts } from './market.js';
import { cityLeads, makeLivingMarket, qualifyLead, researchRequest } from './intelligence.js';
import { intelligenceDecision, intelligenceDesk } from './intelligence-view.js';
import { evidencePlans } from './founder-evidence.js';
import { availableFollowups, closeWeek, compareWeek, draftFromEvidence, draftWeek, newRun, previewWeek, restoreRun, runChallenge,
  runEconomics, runMarket, runTerms, runWeeks, weekEnd, weekStart } from './founder-run-model.js';
import { commercialBrief, runBriefing, runCommit, runDistrict, runHeader, runPipeline, weekReport } from './founder-run-view.js';
import { dollars, text } from './format.js';

const get = id => document.getElementById(id);
const dialog = get('run-dialog');
const query = new URLSearchParams(location.search);
const commercial = query.has('brief');
const privateRequested = query.has('private');
const storage = commercial ? 'gtm-city.commercial-brief.v1' : 'gtm-city.founder-run.v1';
const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
let raw, leads, run, map, comparison, ridershipDate;
let stations = {};
let draftInput = {};
let draft;
let selected = 'midtown';
let intelDistrict = selected;
let intelLead;
let layer = 'accounts';
let briefing = { seed: 17, ...(commercial && { offer: 'rollout' }) };
let unavailable = false;
let launchPlan;

function announce(message) { get('run-status').textContent = message; }

function persist() {
  if (!run || raw.source !== 'fixture') return;
  const { offer, seed, sector, history } = run;
  try { localStorage.setItem(storage, JSON.stringify({ offer, seed, sector, launch: run.launch, history: history.map(row => row.action), draft: draftInput })); }
  catch { /* Browser storage is optional. */ }
}

function renderCommercialBrief() {
  const form = get('run-start');
  const withheld = get('founder-withhold')?.checked;
  const input = new FormData(form);
  const plans = raw && !unavailable ? evidencePlans(leads, { offer: input.get('offer'), sector: input.get('sector') }, withheld) : [];
  launchPlan = plans.find(plan => plan.district === briefing.district) ?? plans[0];
  get('founder-evidence').innerHTML = commercialBrief(plans, launchPlan, raw?.source, unavailable, withheld);
  form.querySelector('[type="submit"]').disabled = !launchPlan;
}

function render() {
  get('run-briefing').hidden = Boolean(run);
  get('run-workspace').hidden = !run;
  if (!run) {
    get('run-briefing').innerHTML = runBriefing(raw?.source, { ...briefing, commercial, unavailable });
    if (commercial) renderCommercialBrief();
    return;
  }
  const focus = document.activeElement;
  const challenge = runChallenge(run);
  draft = draftWeek(run, draftInput, leads);
  draftInput = { moves: draft.moves, follow: draft.follow, research: draft.research };
  const market = runMarket(run, raw, leads, draft);
  const report = previewWeek(run, draft, raw, leads, stations);
  get('run-header').innerHTML = runHeader(run, draft, raw.source);
  get('run-district-panel').innerHTML = runDistrict({ selected, market, run, challenge, draft, station: stations[selected], ridershipDate, report,
    followups: availableFollowups(run, draft, leads) });
  get('run-commit').hidden = run.status !== 'open';
  get('run-commit').innerHTML = runCommit(run, draft, challenge);
  const cursor = run.status === 'open' ? weekStart(run.week) - 1 : weekEnd(run.week);
  const legend = { accounts: 'Eligible account concentration', signals: 'Investigated relevant signals', events: 'Scenario event windows', transit: 'MTA service lines and station entries' };
  get('run-map-legend').textContent = legend[layer];
  map?.update({ selected, layer, market, result: report, events: challenge.events, cursor });
  for (const button of document.querySelectorAll('[data-layer]')) button.setAttribute('aria-pressed', String(button.dataset.layer === layer));
  if (focus && !focus.isConnected && focus.id === 'run-district') get('run-district').focus({ preventScroll: true });
  else if (focus && !focus.isConnected && focus.dataset.channel) document.querySelector(`[data-channel="${focus.dataset.channel}"]`)?.focus({ preventScroll: true });
  persist();
}

function openDialog(title, content, wide = false) {
  dialog.classList.toggle('wide-dialog', wide);
  dialog.innerHTML = `<div class="dialog-head"><h2 id="run-dialog-title" tabindex="-1">${title}</h2><button class="icon-button" data-run="dismiss" aria-label="Close dialog">×</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
  get('run-dialog-title').focus();
  dialog.scrollTop = 0;
}

function showResearch() {
  openDialog('Intelligence desk', intelligenceDesk({ raw, leads, state: draft.state, profile: run,
    district: intelDistrict, selected: intelLead, founderRun: true }), true);
}

function showModel() {
  const { acv, firstInvoice, baseClose } = runEconomics(run);
  openDialog('Model and terms', `<dl class="sources">
    <dt>Cash and time</dt><dd>${dollars(runTerms.capital)} starting cash, ${dollars(runTerms.overhead)} overhead each week and ${runTerms.actionsPerWeek} founder actions per week. If closing cash cannot cover the next week’s overhead, the run ends before future invoices are collected.</dd>
    <dt>Pipeline and wins</dt><dd>Shared GTM City campaign rates produce qualified opportunities. A follow-up action resolves up to ${runTerms.batch} previously qualified groups using a seeded ${baseClose * 100}% illustrative close rate. A relationship touch and an investigated target role can each add ten percentage points.</dd>
    <dt>Contracts and cash</dt><dd>A win books ${dollars(acv)} of annual contract value. The following checkpoint collects a first invoice of ${dollars(firstInvoice)}. Future invoices sit outside the run. The current run uses seed ${run?.seed ?? briefing.seed}.</dd>
    <dt>Evidence</dt><dd>${raw?.source === 'zoominfo' ? `Authorized snapshot captured ${text(raw.capturedAt?.slice(0, 10))}. Dated records and inferred roles support campaign planning. ` : 'Public companies, business events and roles are fictional. '}Research points are simulated. NYC geography and historical ridership come from <a href="https://opendata.cityofnewyork.us/">NYC Open Data</a> and <a href="https://data.ny.gov/d/wujg-7c2s">MTA ridership</a>.</dd>
    </dl>`);
}

function showComparison() {
  comparison = compareWeek(run, draft, raw, leads, stations);
  openDialog('Strategy Desk · This week', intelligenceDecision(comparison), true);
}

function chooseDistrict(id) {
  if (!districts.some(item => item.id === id)) return;
  selected = id;
  render();
}

function showDraft() {
  const rows = draft.moves.map(([district, channel], i) => `<li><strong>${channels.find(item => item.id === channel).name} · ${districts.find(item => item.id === district).name}</strong>
    <button class="secondary" data-run="remove" data-index="${i}">Remove</button></li>`);
  openDialog('This week’s plan', `<ul class="run-opportunities">${rows.join('')}</ul>`);
}

function runAction(action, control) {
  if (action === 'dismiss') { dialog.close(); return; }
  if (action === 'model') { showModel(); return; }
  if (!run) return;
  if (action === 'history' || action === 'summary') {
    const record = run.history.find(row => row.week === Number(control.dataset.week));
    if (record || action === 'summary') openDialog(record ? `Week ${record.week} report` : 'Founder Run report', weekReport(run, record, !record), true);
    return;
  }
  if (action === 'restart') {
    briefing = { offer: run.offer, seed: (run.seed + 1) % 2147483647, sector: run.sector };
    run = undefined;
    draftInput = {};
    if (raw.source === 'fixture') {
      try { localStorage.removeItem(storage); } catch { /* Browser storage is optional. */ }
    }
    dialog.close();
    render();
    get('run-title').focus();
    return;
  }
  if (run.status !== 'open') return;
  if (action === 'research') {
    intelDistrict = selected;
    intelLead = undefined;
    showResearch();
  } else if (action === 'compare') showComparison();
  else if (action === 'pipeline') openDialog('Work the pipeline', runPipeline(run, draft, availableFollowups(run, draft, leads)));
  else if (action === 'check-path') {
    const prospect = availableFollowups(run, draft, leads)[Number(control.dataset.index)];
    const matching = prospect ? leads.filter(item => item.account.id === prospect.account) : [];
    const lead = matching.find(item => item.district === prospect.district) ?? matching[0];
    if (lead) { intelDistrict = lead.district; intelLead = lead.key; showResearch(); }
  } else if (action === 'draft') showDraft();
  else if (action === 'follow') {
    draftInput = { ...draftInput, follow: !draft.follow };
    render();
    dialog.close();
    document.querySelector('[data-run="pipeline"]')?.focus();
  } else if (action === 'placement' || action === 'remove') {
    const channel = control.dataset.channel;
    const index = action === 'remove' ? Number(control.dataset.index) : draft.moves.findIndex(move => move[0] === selected && move[1] === channel);
    draftInput.moves = index >= 0 ? draft.moves.filter((_, i) => i !== index) : [...draft.moves, [selected, channel, run.week]];
    render();
    if (action === 'remove') showDraft();
    announce(`${draft.moves.length} campaigns planned for week ${run.week}.`);
  } else if (action === 'close-week' && !draft.moves.length && !draft.follow) {
    openDialog('Close a quiet week?', `<p class="dialog-intro">You’ll spend ${dollars(runTerms.overhead)} on operations and collect any invoices due this week. The current plan has no campaigns or sales follow-up.</p>
      <div class="dialog-actions"><button class="secondary" data-run="dismiss">Keep planning</button><button class="primary" data-run="close-idle">Close week ${run.week}</button></div>`);
  } else if (action === 'close-week' || action === 'close-idle') {
    run = closeWeek(run, draftInput, raw, leads, stations);
    draftInput = {};
    selected = runWeeks[run.week - 1].district;
    render();
    const record = run.history.at(-1);
    openDialog(`Week ${record.week} report`, weekReport(run, record), true);
  }
}

function intelAction(action) {
  if (action === 'desk') { showResearch(); return; }
  if (action === 'compare') { showComparison(); return; }
  if (action === 'load' && comparison?.after) {
    draftInput.moves = [...draft.moves, comparison.after.move];
    chooseDistrict(comparison.after.move[0]);
    dialog.close();
    announce('Strategist campaign added to this week.');
    return;
  }
  const lead = leads.find(item => item.key === get('intel-account')?.value);
  if (!lead || !qualifyLead(lead, run)) return;
  if (action === 'request' && raw.source === 'zoominfo') {
    const request = { ...researchRequest(lead, draft.state, run), planningWeek: run.week };
    if (run.opportunities.some(item => item.status === 'open' && item.account === lead.account.id)) {
      request.question = 'Would confirming the buyer or budget owner justify a follow-up slot this week? Identify the missing fact that could change that decision.';
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(request, null, 2)], { type: 'application/json' }));
    link.download = 'gtm-city-founder-research.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } else if (action === 'timing' || action === 'path') {
    draftInput.research = [...draft.research, { account: lead.account.id, kind: action, day: weekStart(run.week) }];
    intelLead = lead.key;
    layer = 'signals';
    render();
    showResearch();
  }
}

document.addEventListener('submit', event => {
  if (event.target.id !== 'run-start' || !raw) return;
  event.preventDefault();
  if (commercial && !launchPlan) return;
  const input = new FormData(event.target);
  run = newRun(input.get('offer'), briefing.seed, input.get('sector'), commercial ? launchPlan : null);
  selected = run.launch?.district ?? runWeeks[0].district;
  if (run.launch) draftInput = draftFromEvidence(launchPlan);
  render();
  get('run-title').focus();
});

document.addEventListener('click', event => {
  const control = event.target.closest('button');
  if (!control || control.disabled) return;
  const { run: action, intel, intelLead: news, layer: lens, map: navigation } = control.dataset;
  if (action) runAction(action, control);
  else if (intel) intelAction(intel);
  else if (news) { intelLead = news; showResearch(); }
  else if (lens) { layer = lens; render(); }
  else if (navigation && map) {
    document.querySelector('[data-map="pitch"]').setAttribute('aria-pressed', String(map.navigate(navigation)));
  }
});

document.addEventListener('change', event => {
  const { id, value } = event.target;
  if (commercial && event.target.form?.id === 'run-start') {
    if (id === 'founder-market') briefing.district = value;
    renderCommercialBrief();
    if (id === 'founder-market') get(id)?.focus({ preventScroll: true });
    return;
  }
  if (id === 'run-district') { chooseDistrict(value); return; }
  if (id === 'intel-district') { intelDistrict = value; intelLead = undefined; }
  else if (id === 'intel-account') intelLead = value;
  else return;
  showResearch();
  get(id)?.focus({ preventScroll: true });
});

async function json(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

render();
const [geography, routes, buildings, snapshot] = await Promise.all([
  json('./data/nyc.json').catch(() => null), json('./data/routes.json').catch(() => []), json('./data/buildings.json').catch(() => []),
  privateRequested && local ? json('./private/market').catch(() => null) : null,
]);
const authorized = snapshot?.source === 'zoominfo';
unavailable = commercial && privateRequested && !authorized;
raw = authorized ? snapshot : makeLivingMarket({ commercial });
leads = cityLeads(raw);
if (privateRequested && !authorized && !unavailable) announce('Private evidence is unavailable. The run uses the public fictional cohort.');
if (geography) {
  stations = stationMatches(geography);
  ridershipDate = geography.period;
  map = makeMap({ ...geography, routes, buildings }, get('run-map'), get('run-markers'), chooseDistrict);
  if (matchMedia('(min-width: 1050px)').matches && buildings.length) {
    document.querySelector('[data-map="pitch"]').setAttribute('aria-pressed', String(map.navigate('pitch')));
  }
} else get('run-map-error').hidden = false;

if (raw.source === 'fixture' && !unavailable) {
  try {
    const saved = JSON.parse(localStorage.getItem(storage));
    if (saved) {
      const plan = commercial ? evidencePlans(leads, saved).find(item => item.district === saved.launch?.district) : null;
      if (!commercial || plan) {
        run = restoreRun(raw, saved, stations, plan);
        draftInput = saved.draft ?? {};
        selected = run.week === 1 && plan ? plan.district : runWeeks[run.week - 1].district;
      }
    }
  } catch { /* An unreadable session starts fresh. */ }
}
render();
