import { buyerRoles, channels, districts, sectors, sizeBands, triggers } from './market.js';
import { bounds } from './model.js';
import { cohortHeader, dateForDay, outcomesHeader } from './planning.js';
import { dollars, number, signed, text } from './format.js';

const pct = value => `${number.format(value * 100)}%`;
const options = (choices, selected, any = true) => (any ? '<option value="">Any</option>' : '') +
  Object.entries(choices).map(([key, value]) => `<option value="${key}"${key === selected ? ' selected' : ''}>${value}</option>`).join('');

export function launchSetup(launch) {
  const p = launch ?? { product: '', objective: '', buyer: '', start: new Date().toISOString().slice(0, 10),
    days: 30, budget: 25000, target: 1000000, acv: 50000, waveCapacity: 2, dinnerSeats: 12, dinnerCost: 4200, profile: {}, role: 'economic' };
  const field = (key, label, [min, max], value = p[key]) => `<label>${label}<input type="number" required min="${min}" max="${max}" name="${key}" value="${value}"></label>`;
  return `
    <p class="dialog-intro">Create a plan for an actual launch. Your brief stays in this browser. Add your account cohort and CRM outcomes before using the model for a spending decision.</p>
    <form id="launch-form"><div class="input-grid">
      <label>Product or offer<input name="product" required maxlength="70" value="${text(p.product)}" placeholder="e.g. Compliance automation"></label>
      <label>Buyer or champion<input name="buyer" required maxlength="80" value="${text(p.buyer)}" placeholder="e.g. VP of Risk"></label>
      <label class="input-wide">Commercial objective<textarea name="objective" required maxlength="220" rows="2" placeholder="e.g. Qualify five enterprise pilots in New York">${text(p.objective)}</textarea></label>
      <label>Launch date<input name="start" required type="date" value="${p.start}"></label>
      ${field('days', 'Planning window (days)', [14, 90])}
      ${field('budget', 'Budget (USD)', bounds.budget)}${field('target', 'Qualified pipeline goal (USD)', bounds.target)}
      ${field('acv', 'Average contract value (USD)', bounds.acv)}${field('waveCapacity', 'Team launches per wave', [1, 8])}
      <label>Target sector<select name="sector">${options(sectors, p.profile.sector)}</select></label>
      <label>Company size<select name="size">${options(sizeBands, p.profile.size)}</select></label>
      <label>Relevant trigger<select name="trigger">${options(triggers, p.profile.trigger)}</select></label>
      <label>Dinner buyer role<select name="role">${options(buyerRoles, p.role, false)}</select></label>
    </div>
    <label class="check-row"><input name="strict" type="checkbox"${p.profile.strict ? ' checked' : ''}> Require a matching trigger to join the target cohort</label>
    <details class="strategy-method"><summary>Campaign costs and dinner seats</summary>
      <p>Replace the model defaults with all-in estimates or written quotes in USD.</p>
      <div class="input-grid">${field('dinnerCost', 'Executive dinner', [500, 100000])}${field('dinnerSeats', 'Buyer seats after hosts', [1, 50])}
      ${channels.filter(channel => channel.id !== 'dinner').map(channel => field(`${channel.id}Cost`, channel.name, [500, 100000], p.costs?.[channel.id] ?? channel.cost)).join('')}</div>
      <label class="check-row"><input name="requireRole" type="checkbox"${p.requireRole ? ' checked' : ''}> Require buyer-role evidence for dinner seats</label>
    </details>
    <div class="dialog-actions"><button class="primary" type="submit">Save launch brief</button></div></form>`;
}

export function importSetup(kind, active) {
  const cohort = kind === 'cohort';
  const header = cohort ? cohortHeader : outcomesHeader;
  const examples = cohort ? 'flatiron,A101,software,mid,G8,expansion,12,economic' : 'dinner,60,8,2,12600';
  return `<p class="dialog-intro">${cohort
    ? 'Use first-party account keys and supported NYC district codes. Imported account membership stays in this tab.'
    : 'Use comparable, aggregate campaign cohorts and deduplicate accounts within each channel. Closed-won counts stay in the observed record. Qualified outcomes inform the conversion input when you apply calibration.'}</p>
    <form id="planning-import" data-kind="${kind}">
      <label class="import-label">Import CSV file<input id="planning-file" type="file" accept=".csv,text/csv"></label>
      <label class="import-label">Or paste CSV<textarea name="csv" rows="6" required placeholder="${header}&#10;${examples}"></textarea></label>
      <details class="strategy-method"><summary>CSV values</summary><p><code>${header}</code></p>
      <p>${cohort ? 'District IDs: ' + districts.map(district => district.id).join(', ') + '. Sector, size, trigger and role use the taxonomy in the cohort guide. Group, trigger, age and role can be empty if unknown.' :
        'Channels: ' + channels.map(channel => channel.id).join(', ') + '. Reached, qualified, and closed-won are counts. Spend is in USD.'}</p>
      </details>
      <div class="dialog-actions">${active ? `<button type="button" class="secondary" data-plan-action="remove-${kind}">Clear import</button>` : ''}
        <button type="submit" class="primary">Import ${cohort ? 'cohort' : 'outcomes'}</button></div></form>`;
}

export function outcomesView(rows) {
  return `
    <p class="dialog-intro">These are your observed counts. Suggested channel inputs blend the qualified rate with 30 equivalent accounts at the model’s cold conversion rate, then account for your overall conversion setting. The interval describes the imported qualified rate.</p>
    <div class="planning-table"><table><thead><tr><th scope="col">Channel</th><th scope="col">Qualified / reached</th><th scope="col">Observed rate · 95% interval</th><th scope="col">Closed won</th><th scope="col">Spend</th><th scope="col">Suggested input</th></tr></thead>
      <tbody>${rows.map(row => `<tr><th scope="row">${channels.find(channel => channel.id === row.channel).name}</th>
        <td>${row.q} / ${row.n}</td><td>${pct(row.rate)} · ${pct(row.lower)}–${pct(row.upper)}</td><td>${row.won}</td><td>${dollars(row.spend)}</td><td>${row.applied}%</td></tr>`).join('')}</tbody></table></div>
    <div class="dialog-actions"><button class="secondary" data-plan-action="outcomes-import">Replace CSV</button><button class="primary" data-plan-action="calibrate">Apply conversion inputs</button></div>`;
}

export function labView(rows, source) {
  const current = rows[0];
  const max = Math.max(1, ...rows.map(row => row.pipeline));
  return `
    <p class="dialog-intro">${text(source)} · Modeled qualified pipeline. Compare your plan with four versions that each change one evidence input. The schedule, spend and sales target stay fixed.</p>
    <div class="evidence-grid">${rows.map(row => `<article class="comparison" data-lab-case="${row.id}">
      <div class="comparison-top"><strong>${row.title}</strong><span>${dollars(row.pipeline)}</span></div>
      <div class="progress"><i style="width:${row.pipeline / max * 100}%"></i></div>
      <p>${row.description}</p>
      <small>${row.qualifiedAudience}/${row.audience} reached in target · ${row.unique} buyer units modeled by deadline · ${row.id === 'full' ? 'Benchmark' : signed(row.pipeline - current.pipeline) + ' vs. benchmark'}</small>
      </article>`).join('')}</div>
    <p class="dialog-note">Differences can overlap. A higher figure when treating subsidiaries separately can expose double-counting risk. This comparison measures effects in the model.</p>`;
}

export function guestView(campaigns, challenge, market) {
  const role = buyerRoles[challenge.guestRole] ?? 'Buyer';
  return `
    <p class="dialog-intro">${role} is ${challenge.requireGuestRole ? 'required for a dinner seat. Incomplete coverage can leave seats open' : 'the dinner priority'}. Each seat is an account to research. Confirm the actual decision-maker, a discussion topic, and a follow-up owner before invitations.</p>
    ${campaigns.length ? campaigns.map(campaign => {
      const district = districts.find(item => item.id === campaign.district);
      return `<article class="guest-table"><h3>${district.name} · ${dateForDay(challenge.start, campaign.day) || `day ${campaign.day}`}</h3>
        <p class="dialog-note">${campaign.invitees.length} buyer slots · ${dollars(campaign.cost)} modeled commitment</p>
        <div class="planning-table"><table><thead><tr><th scope="col">Account</th><th scope="col">Role evidence</th><th scope="col">Discussion trigger</th></tr></thead>
        <tbody>${campaign.invitees.map((guest, i) => `<tr><th scope="row">${market.source === 'fixture' ? `Demo seat ${i + 1}` : text(guest.id)}</th>
          <td>${guest.roles.map(role => buyerRoles[role]).filter(Boolean).join(', ') || 'Verify role'}</td>
          <td>${triggers[guest.trigger] ?? 'Confirm a current reason to meet'}</td></tr>`).join('')}</tbody></table></div>
        <p class="dialog-note">After the dinner, confirm next steps within 48 hours. Keep a follow-up wave open for accounts that opt in.</p></article>`;
    }).join('') : '<p class="dialog-note">Schedule an executive dinner to generate an invitation brief.</p>'}`;
}
