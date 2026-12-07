import { channels, districts, makeFixture, presets } from './market.js';
import { bounds, defaults, simulate, validAssumptions, validMoves } from './model.js';
import { makeMap, stationMatches } from './map.js';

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
};
const icon = name => `<svg viewBox="0 0 21 21" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
const get = id => document.getElementById(id);
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const dollars = value => usd.format(value);
const compact = value => value >= 1000000 ? `$${number.format(value / 1000000)}M` : value >= 10000 && value % 1000 === 0 ? `$${value / 1000}K` : dollars(value);
const text = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const demo = makeFixture();
const storage = 'gtm-city.plan.v1';
const defaultMoves = [['flatiron', 'partner']];
let saved;
try { saved = JSON.parse(localStorage.getItem(storage)); } catch { /* Browser storage is optional. */ }
let assumptions = validAssumptions(saved?.assumptions);
let moves = validMoves(saved?.moves ?? defaultMoves, assumptions.budget);
let selected = 'flatiron';
let layer = 'accounts';
let market = demo;
let privateMarket;
let stationByDistrict = {};
let map;
let asOf;

document.querySelectorAll('[data-icon]').forEach(element => { element.innerHTML = icon(element.dataset.icon); });
const layers = { accounts: 'Account fit', signals: 'Buying signals', transit: 'Transit' };
get('layer-controls').innerHTML = Object.entries(layers).map(([id, name]) => `<button data-layer="${id}">${name}</button>`).join('');

function announce(message) { get('status').textContent = message; }
function current() { return simulate(moves, assumptions, market, stationByDistrict); }
function setPlan(next, message) {
  moves = validMoves(next, assumptions.budget);
  render();
  announce(message);
}

function render() {
  const result = current();
  const district = districts.find(candidate => candidate.id === selected);
  const cohort = market.districts[selected];
  const station = stationByDistrict[selected];
  const progress = Math.round(result.pipeline / assumptions.target * 100);
  const meter = Math.min(100, progress);
  const fixture = market.source === 'fixture';
  get('mission-copy').textContent = `You have ${dollars(assumptions.budget)} to build ${compact(assumptions.target)} in qualified pipeline.`;
  get('source-badge').textContent = fixture ? 'DEMO COHORTS' : 'PRIVATE ZOOMINFO';
  get('scoreboard').innerHTML = `
    <div class="score"><span>Budget remaining</span><strong>${dollars(result.remaining)}</strong><small>of ${dollars(assumptions.budget)} available</small></div>
    <div class="score score-pipeline"><span>Modeled pipeline</span><strong>${dollars(result.pipeline)}</strong><small>${dollars(result.lower)}–${dollars(result.upper)} sensitivity</small></div>
    <div class="score"><span>Goal progress</span><strong>${progress}%</strong><div class="progress" role="progressbar" aria-label="Pipeline goal progress" aria-valuenow="${meter}" aria-valuetext="${progress}% of goal" aria-valuemin="0" aria-valuemax="100"><i style="width:${meter}%"></i></div></div>`;

  const select = get('district-select');
  if (!select) get('district-detail').innerHTML = `
    <div class="district-kicker"><span class="status-dot"></span> DISTRICT INTELLIGENCE</div>
    <h2 id="district-heading"></h2>
    <label class="district-select"><span class="sr-only">Select district</span><select id="district-select">${districts.map(item => `<option value="${item.id}">${item.name}</option>`).join('')}</select>${icon('chevron')}</label>
    <div id="district-body"></div>`;
  get('district-heading').textContent = district.name;
  get('district-select').value = selected;
  const signalLabel = fixture ? 'With a buying signal' : 'With recent signals';
  const typeLabel = fixture ? district.fit + ' · scenario ICP' : 'User-assigned district · imported cohort';
  const evidence = fixture ? district.moment + ' · scenario event' : 'Account IDs deduplicated across the plan';
  get('district-body').innerHTML = `
    <p class="district-fit">${typeLabel}</p>
    <div class="district-stats"><div><strong>${cohort?.count ?? 0}</strong><span>${fixture ? 'ICP accounts' : 'Matched accounts'}</span></div><div><strong>${cohort?.signaled ?? 0}</strong><span>${signalLabel}</span></div></div>
    <div class="moment"><span>${icon('train')}</span><div><strong>${station ? text(station.name) : 'Subway data unavailable'}</strong><small>${station?.entries != null ? `${number.format(station.entries)} estimated entries · ${text(asOf)}` : 'Station context'} · MTA</small></div></div>
    <p class="district-note">${icon('spark')} ${evidence}</p>`;

  const focusedPlay = document.activeElement?.dataset.play;
  get('playbook').innerHTML = `<h3>Deploy a campaign</h3><div class="play-list">${channels.map(channel => {
    const deployed = moves.some(([districtId, channelId]) => districtId === selected && channelId === channel.id);
    const affordable = result.remaining >= channel.cost;
    const withMove = deployed ? moves.filter(([id, item]) => id !== selected || item !== channel.id) : [...moves, [selected, channel.id]];
    const delta = Math.abs(result.pipeline - simulate(withMove, assumptions, market, stationByDistrict).pipeline);
    const impact = deployed ? 'In plan' : affordable ? `+${compact(delta >= 10000 ? Math.round(delta / 1000) * 1000 : delta)}` : 'Over budget';
    const explanation = !deployed && affordable ? `Modeled pipeline lift: ${dollars(delta)}. ` : '';
    return `<button class="play" data-play="${channel.id}" aria-pressed="${deployed}" aria-disabled="${!deployed && !affordable}" title="${explanation}${channel.effect}">
      <span class="play-icon" style="--channel:${channel.color}">${icon(channel.icon)}</span>
      <span class="play-name">${channel.name}<small>${dollars(channel.cost)}</small></span>
      <span class="play-impact">${impact}</span>
      <span class="play-action" aria-hidden="true">${deployed ? '✓' : '+'}</span></button>`;
  }).join('')}</div>`;
  if (focusedPlay) document.querySelector(`[data-play="${focusedPlay}"]`)?.focus();

  get('move-count').textContent = `${moves.length} ${moves.length === 1 ? 'MOVE' : 'MOVES'}`;
  get('clear-button').disabled = moves.length === 0;
  get('campaigns').innerHTML = moves.length ? `<div class="campaign-list">${moves.map(([districtId, channelId], index) => {
    const { name, short } = districts.find(item => item.id === districtId);
    const channel = channels.find(item => item.id === channelId);
    return `<div class="campaign"><span class="play-icon" style="--channel:${channel.color}">${icon(channel.icon)}</span><div><strong>${channel.name}</strong><button class="inline-button" data-select="${districtId}" title="Select ${name}">${short}</button></div><span>${dollars(channel.cost)}</span><button class="icon-button remove" data-remove="${index}" aria-label="Remove ${channel.name} in ${name}">${icon('close')}</button></div>`;
  }).join('')}</div>` : '<p class="empty">Select a district, then deploy a campaign to start building your plan.</p>';

  document.querySelectorAll('[data-layer]').forEach(button => button.setAttribute('aria-pressed', String(layer === button.dataset.layer)));
  get('map-legend').innerHTML = layer === 'transit' ? '<i class="transit-key"></i> MTA station entries' :
    `<i${layer === 'signals' ? ' class="signal-key"' : ''}></i> ${layer === 'signals' ? 'Buying signal concentration' : 'Target account concentration'} <span>· ${fixture ? 'fixture' : 'private cohort'}</span>`;
  map?.update({ selected, layer, market, results: result });
  try { localStorage.setItem(storage, JSON.stringify({ assumptions, moves })); } catch { /* Browser storage is optional. */ }
}

function selectDistrict(id) {
  selected = id;
  render();
}

const dialog = get('dialog');
function openDialog(title, body) {
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2><button class="icon-button" data-close aria-label="Close dialog">${icon('close')}</button></div>${body}`;
  if (!dialog.open) dialog.showModal();
}
function showCompare() {
  const strategies = [['current', { name: 'Your plan', moves }], ...Object.entries(presets)];
  const forecasts = strategies.map(([id, plan]) => ({ id, ...plan, ...simulate(plan.moves, assumptions, market, stationByDistrict) }));
  const high = Math.max(assumptions.target, ...forecasts.map(row => row.pipeline));
  const goalPosition = Math.min(99.8, 100 * assumptions.target / high);
  openDialog('Compare strategies', `
    <p class="dialog-intro">Each plan uses the same account cohort, budget and conversion assumptions.</p>
    <div class="compare-list">${forecasts.map(row => `
      <article class="comparison"><div class="comparison-top"><strong>${row.name}</strong><span>${dollars(row.pipeline)}</span></div>
      <div class="comparison-track"><div class="progress"><i style="width:${100 * row.pipeline / high}%"></i></div><span style="left:${goalPosition}%"></span></div>
      <div class="comparison-bottom"><span>${dollars(row.spent)} spend · ${number.format(row.opportunities)} expected opportunities</span>
      ${row.id !== 'current' ? `<button class="secondary" data-preset="${row.id}">Load plan ${icon('arrow')}</button>` : ''}</div>
      </article>`).join('')}</div>
    <p class="dialog-note"><span class="goal-key"></span> ${dollars(assumptions.target)} goal. Campaigns share the same account pool. A partner pop-up paired with account follow-up receives an explicit lift assumption.</p>`);
}

function showAssumptions() {
  const labels = { budget: 'Starting budget ($)', target: 'Pipeline goal ($)', acv: 'Average contract value ($)', conversion: 'Overall conversion (%)' };
  const input = (key, label) => `<label>${label}<input required type="number" min="${key === 'budget' ? Math.max(bounds[key][0], current().spent) : bounds[key][0]}" max="${bounds[key][1]}" step="1" name="${key}" value="${assumptions[key]}"></label>`;
  openDialog('Scenario assumptions', `
    <p class="dialog-intro">Edit planning inputs. A budget below your current spend requires removing campaigns first.</p>
    <form id="assumptions-form"><div class="input-grid">${Object.entries(labels).map(([key, label]) => input(key, label)).join('')}</div>
    <details class="channel-inputs"><summary>Channel effectiveness</summary><p>100% uses the scenario’s base rates. Set a channel to 0% to model no contribution.</p>
    <div class="input-grid">${channels.map(channel => input(channel.id, `${channel.name} (%)`)).join('')}</div></details>
    <div class="dialog-actions"><button class="primary" type="submit">Apply assumptions</button></div></form>`);
}

function showSources() {
  openDialog('Data & model', `<dl class="sources">
    <dt>Verified public data</dt><dd>Land and street centerlines from <a href="https://opendata.cityofnewyork.us/" target="_blank" rel="noreferrer">NYC Open Data</a>. Stations and estimated entries from <a href="https://data.ny.gov/d/wujg-7c2s" target="_blank" rel="noreferrer">MTA open data</a>. The transit layer uses one fixed day. Entries measure station usage.</dd>
    <dt>${market.source === 'fixture' ? 'Demonstration fixtures' : 'Private ZoomInfo snapshot'}</dt><dd>${market.source === 'fixture' ? 'Account counts, buying signals, industry fit and event names are fictional scenario inputs. The documented ZoomInfo connector supplies company and signal inputs for a private replay.' : `Imported ${text(market.capturedAt)}. Accounts are matched by domain, then assigned to districts by the operator. Signals are optional observations.`}</dd>
    <dt>Geographic inference</dt><dd>District markers are planning anchors. The nearest MTA complex supplies local transit context. Account and signal counts come from the selected cohort.</dd>
    <dt>Planning assumptions and simulated outcomes</dt><dd>Campaign costs and conversion rates are scenario inputs. Expected qualified opportunities × contract value gives pipeline. The sensitivity range scales the result by 65% and 135%. It is a planning stress test.</dd>
    </dl>${privateMarket ? `<div class="dialog-actions"><button class="primary" data-toggle-market>${market === demo ? 'Use private ZoomInfo snapshot' : 'Use demo cohorts'}</button></div>` : ''}`);
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { play, remove, preset } = button.dataset;
  if (button.id === 'compare-button') showCompare();
  if (button.id === 'assumptions-button') showAssumptions();
  if (button.id === 'sources-button' || button.id === 'footer-sources') showSources();
  if (button.id === 'clear-button') setPlan([], 'Campaign plan cleared.');
  if ('close' in button.dataset) dialog.close();
  if ('toggleMarket' in button.dataset) {
    market = market === demo ? privateMarket : demo;
    dialog.close();
    render();
  }
  if (button.dataset.layer) { layer = button.dataset.layer; render(); }
  if (button.dataset.map) map?.navigate(button.dataset.map);
  if (button.dataset.select) selectDistrict(button.dataset.select);
  if (play && button.getAttribute('aria-disabled') !== 'true') {
    const deployed = button.getAttribute('aria-pressed') === 'true';
    const name = channels.find(item => item.id === play).name;
    setPlan(deployed ? moves.filter(([id, channel]) => id !== selected || channel !== play) : [...moves, [selected, play]],
      `${name} ${deployed ? 'removed' : 'deployed'}.`);
  }
  if (remove != null) {
    setPlan(moves.filter((_, index) => index !== Number(remove)), 'Campaign removed.');
    const fallback = get('clear-button').disabled ? get('compare-button') : get('clear-button');
    (document.querySelector(`[data-remove="${remove}"]`) ?? fallback).focus();
  }
  if (preset) {
    const plan = presets[preset];
    if (preset === 'layered') selected = 'flatiron';
    const accepted = validMoves(plan.moves, assumptions.budget);
    setPlan(accepted, accepted.length === plan.moves.length ? `${plan.name} loaded.` : `${plan.name} loaded with campaigns that fit the budget.`);
    dialog.close();
  }
});
document.addEventListener('change', event => {
  if (event.target.id === 'district-select') selectDistrict(event.target.value);
});
document.addEventListener('submit', event => {
  if (event.target.id !== 'assumptions-form') return;
  event.preventDefault();
  assumptions = validAssumptions(Object.fromEntries(new FormData(event.target)));
  render();
  dialog.close();
  announce('Assumptions updated.');
});

render();
fetch('./data/nyc.json').then(response => {
  if (!response.ok) throw new Error('NYC data unavailable');
  return response.json();
}).then(data => {
  asOf = data.period;
  stationByDistrict = stationMatches(data);
  map = makeMap(data, get('map-canvas'), get('map-markers'), selectDistrict);
  render();
}).catch(() => { get('map-error').hidden = false; });

if (['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) {
  fetch('./private/market', { cache: 'no-store' }).then(response => response.ok ? response.json() : null).then(snapshot => {
    if (snapshot?.source === 'zoominfo') privateMarket = snapshot;
    if (privateMarket && new URLSearchParams(location.search).has('private')) {
      market = privateMarket;
      render();
    }
  }).catch(() => {});
}
