import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const edge = process.env.BROWSER_PATH ?? (process.platform === 'win32' ?
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' : 'chromium');
const root = fileURLToPath(new URL('..', import.meta.url));
const local = join(root, '.local');
const port = Number(process.env.SMOKE_PORT ?? 4174);
const remote = process.env.SMOKE_URL;
const website = remote ?? `http://127.0.0.1:${port}/`;
const privateMode = process.argv.includes('--private');
const siteFile = path => new URL(path, website);
const privatePath = siteFile('private/market');
const children = [];
let socket;

function start(binary, args, extra = {}) {
  const child = spawn(binary, args, { cwd: root, windowsHide: true, stdio: 'ignore', ...extra });
  child.on('error', error => { console.error(error.message); process.exitCode = 1; });
  children.push(child);
  return child;
}

async function until(operation, description) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const result = await operation().catch(() => null);
    if (result) return result;
    await delay(125);
  }
  throw new Error(`Timed out waiting for ${description}`);
}

async function run() {
  await mkdir(local, { recursive: true });
  const profile = await mkdtemp(join(local, 'browser-'));
  if (remote && privateMode) throw new Error('Private smoke checks require the local preview.');
  if (!remote) start(process.execPath, ['scripts/serve.mjs', ...(privateMode ? ['--private'] : [])], { env: { ...process.env, PORT: String(port) } });
  await until(async () => (await fetch(website)).ok, 'app preview');
  if (!privateMode) assert.equal((await fetch(privatePath)).status, 404);
  assert.equal((await fetch(siteFile('.local/market.json'))).status, 404);
  start(edge, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-background-networking',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank']);
  const debugPort = await until(async () => (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)[0], 'Edge debugging port');
  const tab = await until(async () => {
    const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then(response => response.json());
    return targets.find(target => target.type === 'page');
  }, 'browser tab');
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  const pending = new Map();
  const errors = [];
  let id = 0;
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
    const waiting = pending.get(message.id);
    if (!waiting) return;
    pending.delete(message.id);
    if (message.error) waiting.reject(new Error(message.error.message));
    else waiting.resolve(message.result);
  });
  function cdp(method, params = {}) {
    return new Promise((resolve, reject) => {
      pending.set(++id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async function evaluate(expression) {
    const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const choose = (selector, value) => evaluate(`{
    const control = document.querySelector(${JSON.stringify(selector)});
    control.value = ${JSON.stringify(value)};
    control.dispatchEvent(new Event('change', { bubbles: true }));
  }`);
  const submitCsv = csv => evaluate(`{
    document.querySelector('#planning-import textarea').value = ${JSON.stringify(csv)};
    document.querySelector('#planning-import').requestSubmit();
  }`);
  async function capture(name) {
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(local, name + '.png'), Buffer.from(data, 'base64'));
  }
  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 980, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: website });
  await until(() => evaluate("Boolean(document.querySelector('[data-guide=start]'))"), 'first-visit opening');
  await until(() => evaluate("document.querySelector('.intro-art img').naturalWidth > 0"), 'opening photograph decoded');
  assert.match(await evaluate("document.querySelector('#field-guide').textContent"), /\$8,000 and 14 days/);
  assert.equal((await fetch(siteFile('data/brooklyn-bridge.jpg'))).headers.get('content-type'), 'image/jpeg');
  await capture('city-opening');
  await click('[data-guide="start"]');
  assert.equal(await evaluate('document.activeElement.id'), 'guide-title');
  assert.equal(await evaluate("document.querySelector('#challenge-select').value"), 'ship');
  await click('[data-guide="subway"]');
  assert.match(await evaluate("document.querySelector('.guide-bottom').textContent"), /\$8,000 committed/);
  assert.equal(await evaluate("document.querySelector('[data-guide=subway]').getAttribute('aria-pressed')"), 'true');
  await capture('city-first-move');
  await click('[data-guide="run"]');
  await until(() => evaluate("document.querySelector('#dialog-title')?.textContent === 'Launch debrief'"), 'guided replay debrief');
  assert.match(await evaluate("document.querySelector('.report-insight').textContent"), /Pop up and follow up/);
  await capture('launch-debrief');
  await click('[data-guide="table"]');
  const withConflict = await evaluate("document.querySelector('.score-pipeline strong').textContent");
  assert.equal(await evaluate("document.querySelector('[data-guide=hold]').getAttribute('aria-pressed')"), 'true');
  await click('[data-guide="retime"]');
  assert.notEqual(await evaluate("document.querySelector('.score-pipeline strong').textContent"), withConflict);
  await click('[data-guide="evidence"]');
  assert.equal(await evaluate("document.querySelectorAll('[data-lab-case]').length"), 5);
  await click('[data-close]');
  await click('[data-guide="exit"]');
  assert.equal(await evaluate("document.querySelector('#challenge-select').value"), 'launch');
  assert.equal(await evaluate("Boolean(JSON.parse(localStorage.getItem('gtm-city.plan.v2')).plans.ship)"), false);
  await evaluate('window.scrollTo(0, 0)');
  await until(() => evaluate("document.querySelectorAll('.market-marker').length === 9 && document.querySelector('.moment small').textContent.includes('estimated entries')"), 'street map and nine MTA anchors');
  const buildings = await evaluate("fetch('./data/buildings.json').then(response => response.json())");
  assert.ok(buildings.length >= 400);
  await capture('desktop');
  await until(() => evaluate("!document.querySelector('#strategist-button').disabled"), 'strategist data ready');
  await click('#strategist-button');
  await evaluate("document.querySelector('#strategy-form').requestSubmit()");
  await until(() => evaluate("document.querySelectorAll('.strategy-options button').length > 1"), 'ranked strategy candidates');
  assert.match(await evaluate("document.querySelector('.strategy-inputs').textContent"), /[4-6],\d\d\d plans evaluated/);
  assert.equal(await evaluate("document.querySelectorAll('.strategy-stress').length"), 4);
  await click('[data-strategy-option="1"]');
  assert.equal(await evaluate("document.querySelector('[data-strategy-option=\"1\"]').getAttribute('aria-pressed')"), 'true');
  assert.ok(await evaluate("document.querySelectorAll('.strategy-route li').length > 1"));
  await capture('strategist');
  await click('[data-strategy-load]');
  assert.ok(await evaluate("document.querySelectorAll('.campaign').length > 1"));
  await click('[data-layer="transit"]');
  assert.match(await evaluate("document.querySelector('#map-legend').textContent"), /MTA service lines/);
  if (await evaluate("document.querySelector('#pitch-button').getAttribute('aria-pressed')") !== 'true') await click('#pitch-button');
  assert.equal(await evaluate("document.querySelector('#pitch-button').getAttribute('aria-pressed')"), 'true');
  await click('[data-layer="accounts"]');
  await until(() => evaluate("[...document.querySelectorAll('.marker-label')].some(label => label.textContent.includes('143'))"), '3D account columns');
  await capture('columns');
  await click('[data-map="in"]');
  await click('[data-map="reset"]');
  await click('[data-layer="signals"]');
  const districtName = await evaluate("document.querySelector('#district-heading').textContent");
  await click('#evidence-button');
  assert.equal(await evaluate("document.querySelector('#dialog-title').textContent"), `${districtName} evidence`);
  assert.ok(await evaluate("document.querySelectorAll('.trigger-list li').length > 0"));
  await click('[data-close]');
  await click('#compare-button');
  assert.equal(await evaluate("document.querySelectorAll('.comparison').length"), 4);
  await capture('comparison');
  await click('[data-preset="layered"]');
  assert.match(await evaluate("document.querySelector('#move-count').textContent"), /4 MOVES/);
  assert.ok(Number.parseInt(await evaluate("document.querySelector('.score:last-child strong').textContent")) > 0);
  await click('[data-phase="3"]');
  assert.match(await evaluate("document.querySelector('#replay-day').textContent"), /Day 16/);
  await click('#replay-button');
  await until(() => evaluate("Number(document.querySelector('#day-range').value) > 16"), 'progressing launch replay');
  await click('#replay-button');
  await evaluate(`const wave = document.querySelector('[data-schedule="0"]'); wave.value = '4'; wave.dispatchEvent(new Event('change', { bubbles: true }))`);
  assert.equal(await evaluate(`document.querySelector('[data-schedule="0"]').value`), '4');
  await click('[data-play="dinner"]');
  assert.match(await evaluate("document.querySelector('#move-count').textContent"), /4 MOVES/);
  await click('[data-remove="2"]');
  assert.match(await evaluate("document.querySelector('#move-count').textContent"), /3 MOVES/);
  await click('#assumptions-button');
  await evaluate("document.querySelector('[name=acv]').value = '70000'; document.querySelector('[name=sprint]').value = '80'; document.querySelector('#assumptions-form').requestSubmit()");
  await cdp('Page.reload');
  await until(() => evaluate("document.querySelector('#move-count').textContent.includes('3 MOVES')"), 'persisted plan');
  await click('#assumptions-button');
  assert.equal(await evaluate("document.querySelector('[name=acv]').value"), '70000');
  assert.equal(await evaluate("document.querySelector('[name=sprint]').value"), '80');
  await click('[data-close]');
  await click('#icp-button');
  await evaluate("document.querySelector('[name=name]').value = 'Smoke profile'; document.querySelector('[name=sector]').value = 'software'; document.querySelector('#icp-form').requestSubmit()");
  assert.match(await evaluate("document.querySelector('.district-fit').textContent"), /Smoke profile/);
  await click('#brief-button');
  assert.equal(await evaluate("document.querySelectorAll('.brief-campaigns article').length"), 3);
  await evaluate("window.downloadHref = null; HTMLAnchorElement.prototype.click = function() { window.downloadHref = this.href; };");
  await click('[data-download]');
  const exported = await evaluate("fetch(window.downloadHref).then(response => response.text())");
  assert.match(exported, /GTM City launch playbook/);
  assert.match(exported, /Smoke profile/);
  assert.match(exported, /Stress tests/);
  await click('[data-close]');
  await evaluate("const scenario = document.querySelector('#challenge-select'); scenario.value = 'ship'; scenario.dispatchEvent(new Event('change', { bubbles: true }))");
  assert.match(await evaluate("document.querySelector('#mission-copy').textContent"), /\$8,000/);
  assert.match(await evaluate("document.querySelector('#move-count').textContent"), /0 MOVES/);
  await click('[data-event="midtown"]');
  assert.match(await evaluate("document.querySelector('#replay-day').textContent"), /Day 4/);
  await click('#compare-button');
  await click('[data-preset="layered"]');
  assert.match(await evaluate("document.querySelector('#move-count').textContent"), /2 MOVES/);
  await capture('subway-challenge');
  await evaluate("const resetScenario = document.querySelector('#challenge-select'); resetScenario.value = 'launch'; resetScenario.dispatchEvent(new Event('change', { bubbles: true }))");
  assert.match(await evaluate("document.querySelector('#move-count').textContent"), /3 MOVES/);
  await click('#calendar-button');
  await evaluate("document.querySelector('#calendar-form [name=name]').value = 'Smoke Summit'; document.querySelector('#calendar-form').requestSubmit()");
  assert.match(await evaluate("document.querySelector('#timeline-events').textContent"), /Smoke Summit/);
  await click('#brief-button');
  await click('[data-share-challenge]');
  const share = await evaluate("document.querySelector('#share-url').value");
  assert.match(share, /#challenge=/);
  await cdp('Page.navigate', { url: share });
  await until(() => evaluate("!document.querySelector('#shared-note').hidden"), 'shared challenge view');
  assert.match(await evaluate("document.querySelector('#move-count').textContent"), /0 MOVES/);
  assert.match(await evaluate("document.querySelector('#timeline-events').textContent"), /Custom event/);
  assert.equal(await evaluate("document.querySelector('#assumptions-button').disabled"), true);
  await click('#compare-button');
  assert.match(await evaluate("document.querySelector('#dialog').textContent"), /Shared challenger plan/);
  await click('[data-close]');
  await click('#leave-challenge');
  assert.match(await evaluate("document.querySelector('#move-count').textContent"), /3 MOVES/);
  assert.equal(await evaluate("document.querySelector('#assumptions-button').disabled"), false);

  await choose('#challenge-select', 'table');
  await capture('founders-table');
  await click('[data-plan-action="guests"]');
  assert.equal(await evaluate("document.querySelectorAll('.guest-table tbody tr').length"), 12);
  await capture('invitation-brief');
  await click('[data-close]');
  await click('[data-plan-action="lab"]');
  assert.equal(await evaluate("document.querySelectorAll('[data-lab-case]').length"), 5);
  assert.notEqual(await evaluate("document.querySelector('[data-lab-case=full] .comparison-top span').textContent"),
    await evaluate("document.querySelector('[data-lab-case=signal] .comparison-top span').textContent"));
  await capture('evidence-lab');
  await click('[data-close]');

  await choose('#challenge-select', 'founder');
  await click('[data-plan-action="launch"]');
  await capture('launch-brief');
  await evaluate(`{
    const form = document.querySelector('#launch-form');
    form.elements.product.value = 'Risk analytics';
    form.elements.buyer.value = 'Risk leader';
    form.elements.objective.value = 'Qualify five pilots';
    form.elements.start.value = '2027-01-11';
    form.elements.dinnerCost.value = '3800';
    form.elements.requireRole.checked = true;
    form.requestSubmit();
  }`);
  assert.match(await evaluate("document.querySelector('#planning-rail').textContent"), /Risk analytics.*2027-01-11/s);
  assert.equal(await evaluate("document.querySelector('#strategist-button').disabled"), true);
  await click('[data-plan-action="cohort"]');
  await click('[data-plan-action="request"]');
  const request = await evaluate("fetch(window.downloadHref).then(response => response.json())");
  assert.equal(request.product, 'Risk analytics');
  assert.equal(request.limits.initiallyRedeem, false);
  await click('[data-plan-action="cohort-import"]');
  await submitCsv('district,account_key,sector,size,group_key,trigger,age_days,role\nflatiron,A101,software,mid,,expansion,12,economic\nflatiron,A102,finance,mid,,,,technical\nflatiron,A103,finance,mid,,,,economic');
  assert.equal(await evaluate("document.querySelector('#source-badge').textContent"), 'FIRST-PARTY COHORT');
  assert.equal(await evaluate("document.querySelector('#strategist-button').disabled"), false);
  await click('[data-plan-action="outcomes"]');
  await submitCsv('channel,accounts_reached,qualified_opportunities,closed_won,spend_usd\ndinner,60,8,2,12600');
  assert.match(await evaluate("document.querySelector('.planning-table').textContent"), /8 \/ 60.*13\.3%/s);
  await click('[data-plan-action="calibrate"]');
  await click('[data-phase="1"]');
  await click('[data-play="dinner"]');
  await click('[data-plan-action="guests"]');
  assert.equal(await evaluate("document.querySelectorAll('.guest-table tbody tr').length"), 2);
  await click('[data-close]');
  await click('#brief-button');
  assert.equal(await evaluate("Boolean(document.querySelector('[data-share-challenge]'))"), false);
  await click('[data-download]');
  const founderExport = await evaluate("fetch(window.downloadHref).then(response => response.text())");
  assert.match(founderExport, /2027-01-11 · Executive dinner/);
  assert.match(founderExport, /\$3,800/);
  assert.match(founderExport, /Observed CRM input.*8 qualified of 60 reached/s);
  assert.doesNotMatch(founderExport, /A101|A102|A103/);
  await click('[data-close]');

  await choose('#challenge-select', 'living');
  await click('[data-intel="desk"]');
  assert.match(await evaluate("document.querySelector('.intel-period').textContent"), /Fictional business developments/);
  await click('[data-intel="compare"]');
  assert.equal(await evaluate("document.querySelector('.intel-verdict h3').textContent"), 'More evidence needed');
  await click('[data-intel="desk"]');
  await choose('#intel-offer', 'rollout');
  await choose('#intel-district', 'midtown');
  await click('[data-intel="timing"]');
  assert.match(await evaluate("document.querySelector('.intel-budget strong').textContent"), /^4/);
  assert.match(await evaluate("document.querySelector('.intel-result').textContent"), /Partnership.*Next check/s);
  await capture('living-city-desk');
  await click('[data-intel="compare"]');
  assert.equal(await evaluate("document.querySelector('.intel-verdict h3').textContent"), 'Intelligence changed the move');
  await capture('living-city-decision');
  await click('[data-intel="load"]');
  assert.match(await evaluate("document.querySelector('#move-count').textContent"), /1 MOVE/);
  await click('[data-intel="desk"]');
  await click('[data-intel="advance"]');
  assert.match(await evaluate("document.querySelector('.intel-period').textContent"), /Intelligence day 8/);
  await click('[data-close]');
  assert.equal(await evaluate(`document.querySelector('[data-remove="0"]').disabled`), true);
  assert.equal(await evaluate(`document.querySelector('[data-schedule="0"]').disabled`), true);
  await choose('#challenge-select', 'launch');

  if (privateMode) {
    const blocked = await fetch(privatePath, { headers: { 'Sec-Fetch-Site': 'cross-site' } });
    assert.equal(blocked.status, 404);
    assert.equal((await fetch(privatePath, { headers: { Origin: 'https://example.com' } })).status, 404);
    await cdp('Page.navigate', { url: siteFile('?private').href });
    await until(() => evaluate("document.querySelector('#source-badge').textContent === 'PRIVATE ZOOMINFO'"), 'private ZoomInfo cohort');
    const cohort = await evaluate("fetch('/private/market').then(response => response.json())");
    assert.equal(cohort.source, 'zoominfo');
    assert.ok(Object.values(cohort.districts).some(district => district.count));
    assert.equal((await fetch(siteFile('.local/guest-index.json'))).status, 404);
    await click('#brief-button');
    assert.equal(await evaluate("Boolean(document.querySelector('[data-share-challenge]'))"), false);
    await click('[data-close]');
    const withSignals = Object.entries(cohort.districts).find(([, district]) => district.signaled)?.[0];
    if (withSignals) {
      await click('#icp-button');
      await evaluate("document.querySelector('[name=sector]').value = ''; document.querySelector('#icp-form').requestSubmit()");
      await evaluate(`const district = document.querySelector('#district-select'); district.value = ${JSON.stringify(withSignals)}; district.dispatchEvent(new Event('change', { bubbles: true }))`);
      await click('#clear-button');
      await click('[data-phase="1"]');
      await click('[data-play="sprint"]');
      await click('#compare-button');
      assert.match(await evaluate("document.querySelector('#dialog').textContent"), /without signal prioritization/);
      const forecasts = await evaluate("[...document.querySelectorAll('.comparison-top span')].map(span => span.textContent)");
      assert.notEqual(forecasts[0], forecasts.at(-1));
      await capture('private-comparison');
      await click('[data-close]');
      await until(() => evaluate("!document.querySelector('#strategist-button').disabled"), 'private strategist ready');
      await click('#strategist-button');
      await evaluate("document.querySelector('#strategy-form').requestSubmit()");
      await until(() => evaluate("Boolean(document.querySelector('.strategy-options button'))"), 'private strategy candidates');
      assert.match(await evaluate("document.querySelector('.strategy-inputs').textContent"), /Private ZoomInfo cohort/);
      assert.match(await evaluate("document.querySelector('.strategy-columns').textContent"), /Signals lose relevance/);
      await capture('strategist-private');
      await click('[data-close]');
    }
    await click('#sources-button');
    await click('[data-toggle-market]');
    await choose('#challenge-select', 'founder');
    await click('[data-plan-action="cohort"]');
    await click('[data-toggle-market]');
    assert.equal(await evaluate("document.querySelector('#source-badge').textContent"), 'PRIVATE ZOOMINFO');
    await click('[data-plan-action="lab"]');
    assert.match(await evaluate("document.querySelector('#dialog .dialog-intro').textContent"), /Private ZoomInfo · Modeled qualified pipeline/);
    await click('[data-close]');
    await cdp('Page.navigate', { url: siteFile('?private&living=1').href });
    await until(() => evaluate("document.querySelector('#source-badge').textContent === 'PRIVATE ZOOMINFO'"), 'private Living City');
    await click('[data-intel="desk"]');
    assert.match(await evaluate("document.querySelector('.intel-period').textContent"), /Authorized ZoomInfo capture/);
    assert.match(await evaluate("document.querySelector('.intel-budget strong').textContent"), /^6/);
    await click('[data-intel="timing"]');
    await evaluate("window.downloadHref = null; HTMLAnchorElement.prototype.click = function() { window.downloadHref = this.href; };");
    await click('[data-intel="request"]');
    const brief = await evaluate("fetch(window.downloadHref).then(response => response.json())");
    assert.match(brief.accountAlias, /^private-/);
    assert.equal(brief.limit.accountResearchCalls, 1);
    assert.doesNotMatch(JSON.stringify(brief), /zoominfoCompanyId|contactName|email/);
    await click('[data-close]');
    await click('#sources-button');
    await click('[data-toggle-market]');
    assert.match(await evaluate("document.querySelector('#planning-rail').textContent"), /4 of 6 research points/);
    await choose('#challenge-select', 'launch');
  }

  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  if (await evaluate("document.querySelector('#pitch-button').getAttribute('aria-pressed')") === 'true') await click('[data-map="reset"]');
  await evaluate('window.scrollTo(0, 0)');
  await until(() => evaluate("document.documentElement.scrollWidth === innerWidth && innerWidth === 390"), 'mobile layout without overflow').catch(async error => {
    const overflows = await evaluate(`({ viewport: innerWidth, elements: [...document.querySelectorAll('body *')]
      .filter(element => element.getBoundingClientRect().right > 391)
      .slice(0, 12).map(element => element.id || element.getAttribute('class') || element.tagName) })`);
    await capture('mobile-overflow');
    throw new Error(error.message + ' ' + JSON.stringify(overflows));
  });
  await until(() => evaluate(`[...document.querySelectorAll('.marker-label')].every(label => {
    const bounds = label.getBoundingClientRect();
    const map = document.querySelector('.map-panel').getBoundingClientRect();
    return bounds.left >= map.left && bounds.right <= map.right;
  })`), 'map labels fitting the mobile layout');
  await capture('mobile');
  await click('#strategist-button');
  await evaluate("document.querySelector('#strategy-form').requestSubmit()");
  await until(() => evaluate("Boolean(document.querySelector('.strategy-options button'))"), 'mobile strategy comparison');
  assert.ok(await evaluate("document.querySelector('[data-strategy-load]').getBoundingClientRect().bottom <= innerHeight"));
  await capture('strategist-mobile');
  await click('[data-close]');
  await choose('#challenge-select', 'founder');
  await click('[data-plan-action="launch"]');
  assert.ok(await evaluate("document.querySelector('#dialog').scrollWidth <= document.querySelector('#dialog').clientWidth + 2"));
  await capture('launch-mobile');
  await click('[data-close]');
  await choose('#challenge-select', 'living');
  await click('[data-intel="desk"]');
  assert.ok(await evaluate("document.querySelector('#dialog').scrollWidth <= document.querySelector('#dialog').clientWidth + 2"));
  await capture('living-city-mobile');
  await click('[data-close]');
  await choose('#challenge-select', 'founder');
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await cdp('Page.navigate', { url: siteFile('?tour=1').href });
  await until(() => evaluate("Boolean(document.querySelector('[data-guide=start]'))"), 'returning visitor tour deep link');
  await until(() => evaluate("document.querySelector('.intro-art img').naturalWidth > 0"), 'mobile opening photograph decoded');
  await capture('city-opening-mobile');
  await click('[data-guide="start"]');
  await click('[data-guide="partner"]');
  await click('[data-guide="run"]');
  assert.equal(await evaluate("document.querySelector('#dialog-title').textContent"), 'Launch debrief');
  await click('[data-close]');
  await click('[data-guide="exit"]');
  assert.equal(await evaluate("document.querySelector('#challenge-select').value"), 'founder');

  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 980, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: siteFile('founder-run.html').href });
  await until(() => evaluate("document.querySelector('#run-start button')?.disabled === false"), 'founder run ready');
  await capture('founder-run-opening');
  await click('#run-start button');
  assert.match(await evaluate("document.querySelector('.run-scores').textContent"), /Cash in bank\$25,000/);
  await click('[data-run="close-week"]');
  assert.equal(await evaluate("document.querySelector('#run-dialog-title').textContent"), 'Close a quiet week?');
  await click('#run-dialog [aria-label="Close dialog"]');
  await click('[data-run="research"]');
  await click('[data-intel="timing"]');
  assert.match(await evaluate("document.querySelector('.intel-budget').textContent"), /4 \/ 6/);
  assert.match(await evaluate("document.querySelector('.intel-result h4').textContent"), /Timing needs more evidence/);
  await click('[data-intel="compare"]');
  assert.match(await evaluate("document.querySelector('.intel-comparison').textContent"), /Partner pop-up · Midtown West/);
  await click('[data-intel="load"]');
  assert.match(await evaluate("document.querySelector('#run-commit').textContent"), /1 \/ 2 actions/);
  await capture('founder-run-week');
  const closeWeek = () => click('[data-run="close-week"]');
  const dismissRunDialog = () => click('#run-dialog [aria-label="Close dialog"]');
  await closeWeek();
  assert.match(await evaluate("document.querySelector('#run-dialog').textContent"), /5 new qualified opportunities/);
  await dismissRunDialog();
  await click('[data-run="pipeline"]');
  await click('[data-run="check-path"]');
  assert.match(await evaluate("document.querySelector('#run-dialog-title').textContent"), /Intelligence desk/);
  await dismissRunDialog();
  await click('[data-run="pipeline"]');
  await click('[data-run="follow"]');
  await click('[data-channel="dinner"]');
  assert.equal(await evaluate("document.querySelector('[data-channel=subway]').disabled"), true);
  await closeWeek();
  assert.match(await evaluate("document.querySelector('.run-week-receipt').textContent"), /2 contracts won.*\$72,000 booked/);
  assert.match(await evaluate("document.querySelector('.run-cashflow').textContent"), /Cash collected\+\$0/);
  await dismissRunDialog();
  await cdp('Page.reload');
  await until(() => evaluate("document.querySelector('#run-header').textContent.includes('Week 3 of 4')"), 'saved founder run restored');
  assert.match(await evaluate("document.querySelector('.run-scores').textContent"), /\$18,000 first invoices pending/);
  await click('[data-run="pipeline"]');
  await click('[data-run="follow"]');
  await click('[data-channel="partner"]');
  await closeWeek();
  assert.match(await evaluate("document.querySelector('.run-cashflow').textContent"), /Cash collected\+\$18,000/);
  await capture('founder-run-collections');
  await dismissRunDialog();
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await evaluate('window.scrollTo(0, 0)');
  await until(() => evaluate('innerWidth === 390 && document.documentElement.scrollWidth === 390'), 'founder run mobile layout');
  await capture('founder-run-mobile');
  await click('[data-run="pipeline"]');
  await click('[data-run="follow"]');
  await click('[data-channel="sprint"]');
  await closeWeek();
  await click('#run-dialog [data-run="summary"]');
  assert.match(await evaluate("document.querySelector('#run-dialog').textContent"), /You built a foothold/);
  await capture('founder-run-finale');
  await dismissRunDialog();

  if (privateMode) {
    await cdp('Page.navigate', { url: siteFile('founder-run.html?private').href });
    await until(() => evaluate("document.querySelector('#run-briefing').textContent.includes('Private ZoomInfo capture')"), 'private Founder Run');
    await click('#run-start button');
    assert.match(await evaluate("document.querySelector('.run-toolbar').textContent"), /Private ZoomInfo snapshot/);
    await click('[data-run="research"]');
    assert.match(await evaluate("document.querySelector('.intel-period').textContent"), /Authorized ZoomInfo capture/);
    await click('[data-intel="timing"]');
    assert.equal(await evaluate("JSON.parse(localStorage.getItem('gtm-city.founder-run.v1')).history.length"), 4);
    await dismissRunDialog();
  }
  assert.deepEqual(errors, []);
  console.log('Browser smoke passed for the Founder Run, Living City, field guide, map, optimizer, founder planning, exports, and mobile.');
}

try {
  await Promise.race([run(), delay(65000, undefined, { ref: false }).then(() => { throw new Error('Browser smoke timed out'); })]);
} finally {
  socket?.close();
  for (const child of children.reverse()) child.kill();
}
