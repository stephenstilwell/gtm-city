import { challenges, validateCustomEvent, validateIcp } from './market.js';
import { validAssumptions, validMoves } from './model.js';

const prefix = '#challenge=';

function playable(input) {
  if (!input || typeof input.challengeId !== 'string' || ['founder', 'living'].includes(input.challengeId) || !Object.hasOwn(challenges, input.challengeId) ||
      !Array.isArray(input.moves) || input.moves.length > 32) return null;
  const challenge = challenges[input.challengeId];
  const assumptions = validAssumptions(input.assumptions);
  const { sector, size, trigger, strict } = validateIcp(input.profile);
  const custom = validateCustomEvent(input.custom, challenge);
  const event = custom && { district: custom.district, sector: custom.sector, start: custom.start, end: custom.end,
    guests: custom.guests, competing: custom.competing };
  return {
    challengeId: input.challengeId, assumptions, profile: { sector, size, trigger, strict },
    moves: validMoves(input.moves, assumptions.budget, challenge),
    seed: Number.isSafeInteger(input.seed) && input.seed >= 0 ? input.seed : 17,
    ...(event ? { custom: event } : {}),
  };
}

export function challengeLink(input, address) {
  const share = playable(input);
  if (!share || input.source !== 'fixture') return null;
  const url = new URL(address);
  url.search = '';
  url.hash = prefix + btoa(JSON.stringify({ v: 1, ...share })).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  return url.href;
}

export function challengeFromHash(hash) {
  if (!hash.startsWith(prefix) || hash.length > 6000) return null;
  const payload = hash.slice(prefix.length);
  if (!/^[A-Za-z0-9_-]+$/.test(payload)) return null;
  try {
    const input = JSON.parse(atob(payload.replaceAll('-', '+').replaceAll('_', '/')));
    return input.v === 1 ? playable(input) : null;
  } catch { return null; }
}
