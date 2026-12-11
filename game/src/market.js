// Prices: the night market pays a fluctuating price per crop, more after dark,
// more again at a festival. The seed cart sells seed at a fixed price, so the
// day's spread is the whole decision: sell cheap now or hold for the spike.

import { CLOCK } from './config.js';
import { ALL_CROPS } from './crops.js';
import { eventOn, eventPriceMult, holdAdvice } from './calendar.js';
import { rand01 } from './util.js';

/** The crop with a one-night price spike, deterministic per day. */
export function spikeCrop(state) {
  const ids = Object.keys(ALL_CROPS).filter((id) => !ALL_CROPS[id].special);
  return ids[Math.floor(rand01(state.seed, state.day, 'spike') * ids.length)];
}

export function isSpike(state, id) {
  return spikeCrop(state) === id;
}

/** Market value of one unit of `id` right now. */
export function priceOf(state, id) {
  const crop = ALL_CROPS[id];
  if (!crop) return 0;
  const wobble = 0.88 + rand01(state.seed, state.day, id) * 0.24;
  let mult = wobble;
  if (state.time >= CLOCK.night) mult *= state.upgrades.lanterns ? 1.25 : 1.15;
  if (isSpike(state, id)) mult *= 1.35;
  mult *= eventPriceMult(state.day);
  return Math.max(1, Math.round(crop.sell * mult));
}

/** Yesterday's price, for the little up/down arrow on the board. */
export function priceYesterday(state, id) {
  const y = { ...state, day: Math.max(1, state.day - 1), time: CLOCK.night };
  return priceOf(y, id);
}

export function priceTrend(state, id) {
  const now = priceOf(state, id);
  const before = priceYesterday(state, id);
  if (now > before * 1.06) return 1;
  if (now < before * 0.94) return -1;
  return 0;
}

/** The market panel's headline: which event to hold stock for, if any. */
export function marketAdvice(state) {
  const hold = holdAdvice(state.day);
  if (!hold) return 'No festival on the calendar: sell when the price peaks.';
  if (hold.nights === 0) return `${hold.event.name} is tonight: the best price of the month.`;
  return `${hold.event.name} in ${hold.nights} night${hold.nights === 1 ? '' : 's'}: hold stock for +${Math.round((hold.mult - 1) * 100)}%.`;
}

/** Value of the whole satchel at tonight's prices. */
export function satchelValue(state) {
  let total = 0;
  for (const [id, n] of Object.entries(state.inventory)) total += priceOf(state, id) * n;
  return total;
}

export function eventHeadline(state) {
  return eventOn(state.day)?.name ?? null;
}
