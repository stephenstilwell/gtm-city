import { buyerRoles, channels, districts, sectors, sizeBands, triggers } from './market.js';
import { dollars, text } from './format.js';
import { explainLead, investigationCosts, nextIntelligenceDay, offers, pointBudget, qualifyLead, sourceLabels, technologyNames } from './intelligence.js';

const districtName = id => districts.find(item => item.id === id)?.name;
const dateLabel = item => item.date || `Day ${item.day}`;

export function intelligenceDesk({ raw, leads, state, profile, district, selected, founderRun = false }) {
  const offer = offers[state.offer];
  const next = nextIntelligenceDay(leads, state.day);
  const local = leads.filter(lead => lead.district === district);
  local.sort((a, b) => Number(b.events.some(item => item.day <= state.day)) - Number(a.events.some(item => item.day <= state.day)));
  const current = local.find(lead => lead.key === selected) ?? local[0];
  const available = leads.flatMap(lead => lead.events.filter(item => item.day <= state.day).map(item => ({ lead, item })))
    .sort((a, b) => b.item.day - a.item.day || (b.item.date ?? '').localeCompare(a.item.date ?? ''));
  const localEvents = available.filter(row => row.lead.district === district).slice(0, 7);
  const counts = new Map();
  for (const { lead } of available) counts.set(lead.district, (counts.get(lead.district) ?? 0) + 1);
  return `<div class="intel-toolbar"><div class="intel-budget"><span>Research budget</span><strong>${state.points}<small> / ${pointBudget} points</small></strong></div>
    <div class="intel-period"><span>${raw.source === 'zoominfo' ? 'Authorized ZoomInfo capture' : 'Fictional business developments'}</span>
      <strong>Intelligence day ${state.day}</strong>${raw.source === 'zoominfo' ? `<span>Captured ${text(raw.capturedAt?.slice(0, 10) || 'date unavailable')}</span>` : ''}</div>
    ${!founderRun && Number.isFinite(next) ? `<button class="secondary" data-intel="advance">Advance to day ${next} →</button>` : ''}</div>
    <p class="dialog-intro intel-intro">Check company fit for free. Spend simulated points on timing or buyer roles. ${founderRun ? 'Your six points last the full run.' : 'Advancing the day commits earlier waves.'}</p>
    <div class="input-grid intel-selects">
      <label>Your offer<select id="intel-offer"${founderRun ? ' disabled' : ''}>${Object.entries(offers).map(([key, row]) => `<option value="${key}"${key === state.offer ? ' selected' : ''}>${row.name}</option>`).join('')}</select></label>
      <label>Scout a district<select id="intel-district">${districts.map(row => `<option value="${row.id}"${row.id === district ? ' selected' : ''}>${row.name}${counts.get(row.id) ? ` · ${counts.get(row.id)} on wire` : ''}</option>`).join('')}</select></label>
    </div>
    <div class="intel-board"><section class="intel-feed"><h3>${text(districtName(district))} wire</h3>
      ${localEvents.map(({ lead, item }) => `<button class="intel-headline" data-intel-lead="${text(lead.key)}" aria-pressed="${lead.key === current?.key}">
        <small>${text(dateLabel(item))} · ${text(sourceLabels[item.sources?.[0]] ?? 'Recorded evidence')}</small><strong>${triggers[item.kind]}</strong>
        <span>${text(sectors[lead.account.sector])} · ${qualifyLead(lead, profile) ? 'Matches target' : 'Outside target'}</span></button>`).join('') || '<p>No dated development in this district for the available period. You can still scout the cohort.</p>'}
      <span class="intel-wire-count">${available.length} dated developments available across the city</span></section>
    <section class="intel-dossier">${current ? dossier(current, local, state, profile, offer, raw.source) : '<h3>No companies to scout</h3><p>The current capture has no companies assigned here.</p>'}</section></div>
    <div class="dialog-actions intel-actions">${(!founderRun && (state.day > 1 || state.reports.length)) ? '<button class="utility" data-intel="reset">Start a new run</button>' : ''}<button class="primary" data-intel="compare">${founderRun ? 'Compare this week' : 'Compare next campaign'}</button></div>`;
}

function dossier(lead, local, state, profile, offer, source) {
  const evidence = explainLead(lead, state, profile);
  const account = lead.account;
  const qualifies = qualifyLead(lead, profile);
  const offerCheck = offer.technology.map(item => technologyNames[item]).join(' or ');
  const roles = (account.roles ?? []).map(item => buyerRoles[item]).filter(Boolean);
  const button = (kind, label) => evidence.checked[kind]
    ? `<span class="intel-checked">${kind === 'path' ? 'Buying path' : 'Timing'} checked · day ${evidence.checked[kind]}</span>`
    : `<button class="secondary" data-intel="${kind}"${!qualifies || state.points < investigationCosts[kind] ? ' disabled' : ''}>${label} · ${investigationCosts[kind]} pts</button>`;
  return `<label class="intel-account-label">Company to investigate<select id="intel-account">${local.map(row =>
    `<option value="${text(row.key)}"${row.key === lead.key ? ' selected' : ''}>${text(row.account.id)} · ${text(sectors[row.account.sector])}</option>`).join('')}</select></label>
    <p class="intel-fit"><strong>${qualifies ? 'Fits the selected profile' : 'Outside the selected profile'}</strong><span>${text(sectors[account.sector])} · ${text(sizeBands[account.size] ?? sizeBands.unknown)}</span></p>
    <div class="intel-investigations">${button('timing', 'Investigate timing')}${button('path', 'Map buying path')}</div>
    ${evidence.outcomes ? `<article class="intel-result"><h4>${evidence.relevant ? `${triggers[evidence.relevant.kind]} · ${text(dateLabel(evidence.relevant))}` : 'Timing needs more evidence'}</h4>
      ${evidence.relevant ? `<small>${evidence.relevant.sources.map(item => text(sourceLabels[item] ?? 'Captured evidence')).join(' · ')}</small>` : ''}
      <p>${evidence.outcomes[0]}</p><p><strong>Next check</strong> ${evidence.outcomes[1]}</p></article>` : ''}
    ${evidence.checked.path ? `<article class="intel-result"><h4>Buying path</h4>
      ${roles.length ? `<small>${roles.join(' · ')}</small>` : ''}
      <p>${evidence.priorityRole ? `A ${buyerRoles[offer.role].toLowerCase()} role was inferred. Confirm authority and engagement.` : `Coverage for ${buyerRoles[offer.role].toLowerCase()} is unresolved. Check the current committee before booking a seat.`}</p>
      <p>${account.group ? 'A captured parent link is used to deduplicate buying groups.' : 'Parent group unconfirmed in this capture.'}</p>
      <p>${evidence.technologyFit.length ? `${evidence.technologyFit.map(item => technologyNames[item]).join(', ')} evidence supports a technical discovery question. Confirm ownership and integration access.` : `Check whether ${offerCheck} is in scope. Missing coverage leaves this open.`}</p></article>` : ''}
    ${source === 'zoominfo' && qualifies ? '<button class="utility" data-intel="request">Download authorized research brief ↓</button>' : ''}`;
}

const verdicts = {
  needsEvidence: ['More evidence needed', 'Investigations leave modeled pipeline unchanged for feasible next campaigns. Treat the result as a firmographic starting point.'],
  confirmed: ['Same move still leads', 'Investigated evidence changes at least one modeled return and the leading placement holds.'],
  changed: ['Intelligence changed the move', 'The strongest next placement changes when dated, offer-relevant evidence is included.'],
};

export function intelligenceDecision(result) {
  if (result.status === 'noMove') return '<p class="dialog-intro">There is no affordable next campaign with modeled response before the deadline. Review your calendar, remaining capital, and target profile.</p><div class="dialog-actions"><button class="secondary" data-intel="desk">Back to city wire</button></div>';
  const [title, copy] = verdicts[result.status];
  const card = (label, candidate, key, otherKey, otherLabel) => {
    const [district, channel] = candidate.move;
    return `<article><span>${label}</span><h4>${channels.find(row => row.id === channel).name} · ${text(districtName(district))}</h4>
      <p>Day ${candidate.day} · ${dollars(candidate.cost)} campaign cost</p><strong>${dollars(candidate[key])}</strong><small>Incremental modeled pipeline</small>
      <p class="intel-cross-score">${otherLabel} · ${dollars(candidate[otherKey])}</p></article>`;
  };
  return `<div class="intel-verdict"><span>${result.count} feasible placements compared</span><h3>${title}</h3><p>${copy}</p></div>
    <div class="intel-comparison">${card('Firmographics and known groups', result.before, 'blind', 'active', 'Same campaign with research')}${card('With your investigations', result.after, 'active', 'blind', 'Same campaign without research')}</div>
    <p class="dialog-note">Both searches preserve your plan, capital, cohort, and calendar. Signals and inferred roles inform the second model. Technology suggests discovery questions. All pipeline figures are modeled.</p>
    <div class="dialog-actions"><button class="secondary" data-intel="desk">Back to city wire</button><button class="primary" data-intel="load">Schedule this campaign</button></div>`;
}
