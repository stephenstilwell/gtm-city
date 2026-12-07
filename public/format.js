const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
export const dollars = value => usd.format(value);
export const compact = value => value >= 1000000 ? `$${number.format(value / 1000000)}M` :
  value >= 10000 && value % 1000 === 0 ? `$${value / 1000}K` : dollars(value);
export const rounded = value => compact(value >= 10000 ? Math.round(value / 1000) * 1000 : value);
export const signed = value => `${value < 0 ? '−' : value > 0 ? '+' : ''}${dollars(Math.abs(value))}`;
export const chance = value => value >= 0.99 ? '≥99%' : value > 0 && value < 0.01 ? '<1%' : `${Math.round(value * 100)}%`;
export const text = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
