import { campaignCapacity, campaignCost, channels, districts, districtNotes, sectors } from './market.js';
import { offers } from './intelligence.js';
import { moveSpend, runTerms, runTotals, runWeeks, weekEnd, weekStart } from './founder-run-model.js';
import { dollars, number, text } from './format.js';

export function runBriefing(source, options = {}) {
  const ready = Boolean(source);
  return `<div class="run-brief-art" aria-hidden="true"></div><div class="run-brief-content">
    <p class="run-eyebrow">The Founder Run · New York City</p>
    <h1 id="run-title" tabindex="-1">Your first<br>28 days.</h1>
    <p>Start with <strong>${dollars(runTerms.capital)}</strong>, no customers, and six research points. Win ${runTerms.targetCustomers} customers and finish with ${dollars(runTerms.targetCash)} in cash.</p>
    <form id="run-start" class="input-grid">
      <label>What you sell<select name="offer">${Object.entries(offers).map(([id, offer]) =>
        `<option value="${id}"${id === options.offer ? ' selected' : ''}>${offer.name}</option>`).join('')}</select></label>
      <label>Who you sell to<select name="sector"><option value="">All sectors</option>${Object.entries(sectors).map(([id, label]) =>
        `<option value="${id}"${id === options.sector ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
      <button class="primary" type="submit"${ready ? '' : ' disabled'}>Begin week 1 <span aria-hidden="true">→</span></button>
    </form>
    <small>${source === 'zoominfo' ? 'Private ZoomInfo capture · Simulated contracts and payments' : ready ?
      'Real NYC geography · Fictional companies and outcomes' : 'Loading the city and your evidence source…'}</small>
  </div>`;
}

function runScore(title, value, detail) {
  return `<div class="score"><span>${title}</span><strong>${value}</strong><small>${detail}</small></div>`;
}

export function runHeader(run, draft, source) {
  const totals = runTotals(run);
  const week = runWeeks[run.week - 1];
  const ended = run.status !== 'open';
  return `<div class="run-overview"><div><p class="run-eyebrow">${ended ? 'Run complete' : `Week ${run.week} of ${runWeeks.length} · Days ${weekStart(run.week)}–${weekEnd(run.week)}`}</p>
    <h1 id="run-title" tabindex="-1">${ended ? 'Your month in New York.' : week.title}</h1>
    <p>${ended ? 'Review the result, then try a different offer, market, or opening campaign.' : week.brief}</p></div>
    <div class="run-scores" aria-label="Simulated business performance">${runScore('Cash in bank', dollars(run.cash), `${dollars(totals.collected)} collected`)}
      ${runScore('Open qualified pipeline', dollars(totals.pipeline), `${dollars(totals.booked)} contract value booked`)}
      ${runScore('Customers won', `${totals.customers} / ${runTerms.targetCustomers}`, `${dollars(totals.receivables)} first invoices pending`)}</div></div>
    <div class="run-route" aria-label="Four-week progress">${runWeeks.map((week, i) => {
      const historical = run.history.some(report => report.week === i + 1);
      const active = !ended && i + 1 === run.week;
      return historical ? `<button data-run="history" data-week="${i + 1}" class="run-stop run-stop-past"><span>Week ${i + 1} · Closed</span><strong>${week.title}</strong></button>` :
        `<div class="run-stop${active ? ' run-stop-current' : ''}"${active ? ' aria-current="step"' : ''}><span>Week ${i + 1}${active ? ' · Planning' : ''}</span><strong>${week.title}</strong></div>`;
    }).join('')}</div>
    <div class="run-toolbar"><div><strong>${offers[run.offer].name} · ${sectors[run.sector] ?? 'All sectors'}</strong>
      <span>${source === 'zoominfo' ? 'Private ZoomInfo snapshot' : 'Fictional company cohort'} · ${draft.state.points} research points left</span></div>
      <div class="command-actions">${ended ? '<button class="secondary" data-run="restart">Start another run</button><button class="primary" data-run="summary">View final report</button>' :
        '<button class="secondary" data-run="model">Model &amp; terms</button><button class="secondary" data-run="compare">Strategist</button><button class="primary" data-run="research">Investigate the city</button>'}</div>
    </div>`;
}

export function runDistrict({ selected, market, run, challenge, draft, station, ridershipDate, report, followups }) {
  const district = districts.find(item => item.id === selected);
  const row = market.districts[selected];
  const event = challenge.events.find(item => item.district === selected && item.start <= weekEnd(run.week) && item.end >= weekStart(run.week));
  const used = draft.moves.length + Number(draft.follow);
  const spent = moveSpend(draft.moves, challenge);
  const capital = Math.max(0, run.cash - runTerms.overhead - spent);
  const ended = run.status !== 'open';
  return `<div class="run-district-head"><label>Scout a district<select id="run-district">${districts.map(item =>
    `<option value="${item.id}"${selected === item.id ? ' selected' : ''}>${item.name}</option>`).join('')}</select></label>
    <p>${districtNotes[selected]}</p><p class="run-fit">${row.count} target accounts · ${row.signaled} investigated signals</p>
    ${station ? `<small>${text(station.name)}${station.entries == null ? '' : ` · ${number.format(station.entries)} estimated MTA entries${ridershipDate ? ` · ${text(ridershipDate)}` : ''}`}</small>` : ''}
    ${event ? `<div class="run-event${event.competing ? ' run-event-conflict' : ''}"><strong>${text(event.name)}</strong><span>Days ${event.start}–${event.end} · ${event.competing ? 'Competing event' : 'Scenario event'}</span></div>` : ''}</div>
    ${ended ? '<p class="run-district-head">Your campaign decisions are closed. Review a week to see its cash flow.</p>' :
      `<div class="run-placement"><h2>Add a campaign</h2>${channels.map(channel => {
        const placed = draft.moves.some(move => move[0] === selected && move[1] === channel.id);
        const committed = run.moves.some(move => move[0] === selected && move[1] === channel.id);
        const cost = campaignCost(channel, challenge);
        const reason = committed ? 'Already launched' : placed ? 'Remove from plan' : used >= runTerms.actionsPerWeek ? 'No action slots' : cost > capital ? 'Over cash limit' : 'Add to this week';
        return `<button class="run-channel" data-run="placement" data-channel="${channel.id}" aria-pressed="${placed}"
          ${committed || (!placed && (used >= runTerms.actionsPerWeek || cost > capital)) ? ' disabled' : ''}>
          <i style="--campaign-color:${channel.color}" aria-hidden="true"></i><span><strong>${channel.name}</strong><small>${dollars(cost)} · Up to ${campaignCapacity(channel, challenge)} accounts</small></span><small>${reason}</small></button>`;
      }).join('')}</div>
      <div class="run-choice"><div><strong>Work the pipeline</strong><small>${followups.length ? `${followups.length} open · Up to ${runTerms.batch} follow-ups for one action` : 'Qualified opportunities become available next week.'}</small></div>
        <button class="secondary" data-run="pipeline"${followups.length ? '' : ' disabled'}>${draft.follow ? 'Follow-up reserved' : 'Review follow-up'}</button></div>
      <p class="run-estimate">${dollars(report.series[weekEnd(run.week)].pipeline)} cumulative expected pipeline through this week</p>`}`;
}

export function runCommit(run, draft, challenge) {
  if (run.status !== 'open') return '';
  const spent = moveSpend(draft.moves, challenge);
  const slots = draft.moves.length + Number(draft.follow);
  return `<div><strong>${slots} / ${runTerms.actionsPerWeek} actions · ${dollars(spent)} campaign spend</strong>
    <span>${dollars(runTerms.overhead)} operations reserve · ${dollars(run.cash - runTerms.overhead - spent)} left before collections</span></div>
    <div class="command-actions">${draft.moves.length ? '<button class="secondary" data-run="draft">View this week’s plan</button>' : ''}<button class="primary" data-run="close-week">Close week ${run.week} →</button></div>`;
}

export function runPipeline(run, draft, followups) {
  const names = Object.fromEntries(districts.map(item => [item.id, item.name]));
  return `<p class="dialog-intro">A follow-up batch uses one founder action and resolves up to ${runTerms.batch} open opportunities. Highest modeled close chance goes first, then oldest opportunity.</p>
    <ol class="run-opportunities">${followups.map((item, index) => `<li><span class="run-opportunity-place"><strong>${text(names[item.district])}</strong><small>Qualified day ${item.day} · ${item.relationship ? 'Relationship touch' : 'Direct campaign'}${item.hasRole ? ' · Buyer role investigated' : ''}</small></span>
      <span><strong>${Math.round(item.chance * 100)}%</strong><small>${index < runTerms.batch ? 'This batch' : 'Waiting'}</small></span>
      ${item.hasRole ? '' : `<button class="secondary" data-run="check-path" data-index="${index}">Check buyer path</button>`}</li>`).join('')}</ol>
    <p class="dialog-note">Close chances are game assumptions. Signed contracts book contract value. The first invoice becomes cash at the following checkpoint.</p>
    <div class="dialog-actions"><button class="${draft.follow ? 'secondary' : 'primary'}" data-run="follow"${!draft.follow && draft.moves.length >= runTerms.actionsPerWeek ? ' disabled' : ''}>${draft.follow ? 'Release follow-up slot' : 'Reserve one follow-up slot'}</button></div>`;
}

export function weekReport(run, record, summary = false) {
  const totals = runTotals(run);
  const money = items => `<dl class="run-cashflow">${items.map(([label, amount]) => `<div><dt>${label}</dt><dd>${amount}</dd></div>`).join('')}</dl>`;
  if (summary) {
    const headings = { won: 'You built a foothold.', finished: 'The month is closed.', runway: 'The runway ran out.' };
    return `<div class="report-banner"><div><span>${run.history.length} weeks closed · Simulated results</span><h3>${headings[run.status] ?? 'Your run so far.'}</h3></div><strong>${dollars(run.cash)}</strong></div>
      ${money([['Customers signed', `${totals.customers} / ${runTerms.targetCustomers}`], ['Open qualified pipeline', dollars(totals.pipeline)],
        ['Annual contract value booked', dollars(totals.booked)], ['Cash collected', dollars(totals.collected)], ['First invoices still pending', dollars(totals.receivables)]])}
      <p class="dialog-note">The goal is two customers and at least ${dollars(runTerms.targetCash)} in closing cash. Replay with a different seed or change how much time you reserve for follow-up.</p>
      <div class="dialog-actions"><a class="secondary" href="./">Open planning studio</a><button class="primary" data-run="restart">Start another run</button></div>`;
  }
  return `<div class="report-banner"><div><span>Week ${record.week} · Simulated checkpoint</span><h3>${record.qualified ? `${record.qualified} new qualified ${record.qualified === 1 ? 'opportunity' : 'opportunities'}.` : 'No new qualified opportunities.'}</h3></div><strong>${dollars(record.cash)}</strong></div>
    ${money([['Opening cash', dollars(record.startingCash)], ['Operations', `−${dollars(record.overhead)}`], ['Campaigns', `−${dollars(record.campaignSpend)}`],
      ['Cash collected', `+${dollars(record.collections)}`], ['Closing cash', dollars(record.cash)]])}
    <p class="run-week-receipt">${record.pursued} followed up · ${record.won} ${record.won === 1 ? 'contract' : 'contracts'} won · ${dollars(record.won * runTerms.acv)} booked</p>
    <p class="dialog-note">${record.collections ? 'Collections are now available to reinvest.' : record.won ? 'The first invoices are due at the next checkpoint.' : 'Pipeline gives you accounts to work in the next planning window.'}</p>
    <div class="dialog-actions"><button class="primary" data-run="${run.status === 'open' ? 'dismiss' : 'summary'}">${run.status === 'open' ? 'Return to the city' : 'View final report'}</button></div>`;
}
