import { channels, districts } from './market.js';
import { stressCases } from './strategist.js';
import { chance, dollars, number, signed, text } from './format.js';

const objectives = { pipeline: 'Highest pipeline', resilient: 'Strongest downside', lean: 'Capital efficient' };
const sources = { zoominfo: 'Private ZoomInfo cohort', fixture: 'Demo cohorts', crm: 'First-party cohort', empty: 'Add account evidence' };

export function strategySetup({ budget, source, accounts, reserve, keep, waveLimit, checkpoint }) {
  return `
    <p class="dialog-intro">Test campaign combinations across districts and launch waves. Compare the best plans found with your current plan under the same assumptions.</p>
    <div class="strategy-inputs"><span>${dollars(budget)} capital</span><span>${number.format(accounts)} eligible companies</span><span>${sources[source]}</span></div>
    <form id="strategy-form">
      <div class="input-grid"><label>Capital to hold in reserve
      <select name="reserve">${[0, 10, 20, 25].map(value => `<option value="${value}"${value === reserve ? ' selected' : ''}>${value}%</option>`).join('')}</select></label>
      <label>Campaigns your team can launch per wave
      <select name="waveLimit">${[0, 1, 2, 3].map(value => `<option value="${value}"${value === waveLimit ? ' selected' : ''}>${value || 'No added limit'}</option>`).join('')}</select></label></div>
      <label class="check-row"><input type="checkbox" name="keep"${keep ? ' checked' : ''}> Keep my scheduled campaigns in every candidate plan</label>
      ${checkpoint ? `<label class="check-row"><input type="checkbox" name="checkpoint"> Replan after day ${checkpoint} and keep launches through that day</label>` : ''}
      <details class="strategy-method"><summary>What the strategist tests</summary>
      <ul>${stressCases.map(item => `<li><strong>${item.label}.</strong> ${item.description}</li>`).join('')}</ul>
      <p>The search runs on this device and uses the existing campaign model. Results reflect your inputs, the active cohort, and the current event calendar.</p></details>
      <div class="dialog-actions"><button class="primary" type="submit">Run strategy search</button></div>
    </form>`;
}

export function strategyResults(result, active) {
  const chosen = result.strategies[active];
  const baseline = result.baseline;
  const cases = [{ label: 'Current assumptions', base: baseline.pipeline, value: chosen.pipeline },
    ...stressCases.map(({ id, label }) => ({ label, base: baseline.stresses[id], value: chosen.stresses[id] }))];
  const scale = Math.max(result.target, ...cases.flatMap(item => [item.base, item.value]));
  const noPlans = chosen.moves.length === 0;
  const route = chosen.decisions.map(move => {
    const district = districts.find(item => item.id === move.district);
    const channel = channels.find(item => item.id === move.channel);
    const evidence = [
      `${move.reached} account slots`, move.matched ? `${move.matched} with matching triggers` : '',
      move.warm ? `${move.warm} with an earlier touch` : '', move.guests ? `${move.guests} modeled visitors` : '',
      move.event ? text(move.event) : '', move.competition ? `Clash with ${text(move.competition)}` : '', move.protected ? 'Committed' : '',
    ].filter(Boolean).join(' · ');
    return `<li><span class="strategy-day" style="--channel:${channel.color}">DAY ${move.day}</span>
      <div><strong>${channel.name} · ${district.short}</strong><small>${evidence}</small></div>
      <div class="strategy-impact"><strong>${dollars(move.cost)}</strong><small>${signed(move.lift)} plan lift</small></div>
      ${move.alternative ? `<small class="strategy-retime">Best other wave starts on day ${move.alternative.day} · ${signed(move.alternative.pipeline - chosen.pipeline)} plan impact</small>` : ''}</li>`;
  }).join('');

  return `
    <div class="strategy-inputs"><span>${number.format(result.evaluated)} plans evaluated</span><span>${result.exhaustive ? 'Complete feasible search' : 'Bounded search'}</span><span>${sources[result.source]}</span>
      ${result.reserve ? `<span>${dollars(result.usable)} spend limit</span>` : ''}${result.lockCount ? `<span>${result.lockCount} locked</span>` : ''}
      ${result.waveLimit ? `<span>Up to ${result.waveLimit} launches per wave</span>` : ''}${result.after ? `<span>Replanned after day ${result.after}</span>` : ''}</div>
    ${noPlans ? '<p class="dialog-note">No campaign improved the modeled result within these inputs. Review the eligible cohort, conversion settings, or budget reserve.</p>' : ''}
    <div class="strategy-options" aria-label="Candidate strategies">${result.strategies.map((row, index) => `
      <button data-strategy-option="${index}" aria-pressed="${index === active}">
        <span>${row.categories.map(category => objectives[category]).join(' · ')}</span>
        <strong>${dollars(row.pipeline)}</strong><small>${dollars(row.spent)} spend · ${dollars(row.floor)} downside</small>
      </button>`).join('')}</div>
    <div class="strategy-columns">
      <section class="strategy-side"><h3>Stress test against your plan</h3>
        <div class="strategy-key"><span>Your plan</span><span>Selected strategy</span></div>
        ${cases.map(item => `<div class="strategy-stress">
          <div><span>${item.label}</span><strong>${signed(item.value - item.base)}</strong></div>
          <div class="strategy-track" aria-hidden="true"><i style="width:${item.base / scale * 100}%"></i><i style="width:${item.value / scale * 100}%"></i></div>
          <small>${dollars(item.base)} → ${dollars(item.value)}</small></div>`).join('')}
        <p class="dialog-note">At current rates, the selected plan has a ${text(chance(chosen.goalChance))} modeled chance of reaching ${dollars(result.target)}. It commits ${dollars(chosen.spent)} versus ${dollars(baseline.spent)} in your plan.${result.signals ? '' : ' The active cohort has no qualifying triggers.'}</p>
      </section>
      <section class="strategy-side"><h3>Why these moves</h3>
        ${route ? `<ol class="strategy-route">${route}</ol>` : '<p class="dialog-note">The selected strategy reserves its capital.</p>'}
        <p class="dialog-note">Move impact compares the full plan with that move removed. Effects can overlap. Downside is the lowest result across the three independent stress cases.</p>
      </section>
    </div>
    <div class="dialog-actions strategy-footer"><button class="secondary" data-strategy-settings>Change constraints</button>
      <button class="primary" data-strategy-load>Load selected plan</button></div>`;
}
