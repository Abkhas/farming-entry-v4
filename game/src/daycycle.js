// The night cycle: the clock creeps forward while the farmer works, and when
// the farmer sleeps the crops grow by the moon, the animals produce, the orders
// lapse or renew, and a new night starts. One place for all overnight rules.

import { CLOCK } from './config.js';
import { moonOf } from './moon.js';
import { SEASON, eventOn, nextEvent } from './calendar.js';
import { runAnimals } from './animals.js';
import { makeOrders } from './orders.js';
import { CROPS, FRUITS } from './crops.js';
import { levelOf } from './state.js';

export const SEASON_NAMES = ['Harvestmoon', 'Frostmoon', 'Thawmoon', 'Longsun'];

export function formatClock(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = Math.floor(m % 60);
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function nightLeft(state) {
  return Math.max(0, CLOCK.close - state.time);
}

/** Close the books on tonight's ledger row. */
export function closeBooks(state) {
  let row = state.stats.ledger.find((r) => r.day === state.day);
  if (!row) {
    row = { day: state.day, gross: 0, seeds: 0, upkeep: 0 };
    state.stats.ledger.push(row);
  }
  row.closed = true;
  return row;
}

/** Everything that happens when the farmer puts the tools down. */
export function endNight(state) {
  const notes = [];
  closeBooks(state);
  const sleptOn = state.day;
  const moon = state.moon;
  const meteor = eventOn(sleptOn)?.id === 'meteor';
  const longNight = eventOn(sleptOn)?.id === 'longnight';

  // Crops: watered plots take the full moon bonus, dry ones a fraction.
  let ripened = 0;
  for (const tile of state.tiles) {
    if (!tile.crop) continue;
    const crop = CROPS[tile.crop];
    const wet = tile.water ? 1 : 0.4;
    tile.progress = Math.min(crop.days, tile.progress + moon.bonus * wet + (meteor ? 1 : 0));
    if (tile.progress >= crop.days) ripened++;
    tile.water = false;
  }
  if (ripened > 0) notes.push(`${ripened} plot${ripened === 1 ? ' is' : 's are'} ready to pick`);

  // Trees bear on their own, no watering, slower than the field.
  let fruit = 0;
  for (const row of state.orchard) {
    if (!row.unlocked) continue;
    for (const tree of row.trees) {
      const days = FRUITS[tree.fruit].days;
      if (tree.progress < days) {
        tree.progress = Math.min(days, tree.progress + moon.bonus);
        if (tree.progress >= days) fruit++;
      }
    }
  }
  if (fruit > 0) notes.push(`${fruit} tree${fruit === 1 ? '' : 's'} laden with fruit`);

  notes.push(...runAnimals(state, sleptOn + 1));
  for (const key of ['honey', 'thread']) {
    if (state.animals[key] > 0) {
      state.inventory[key] = (state.inventory[key] ?? 0) + state.animals[key];
      state.animals[key] = 0;
    }
  }

  // Orders that came due tonight without a delivery.
  const lapsed = state.orders.filter((o) => o.due <= sleptOn);
  for (const o of lapsed) notes.push(`Order lapsed: ${CROPS[o.crop].name} x${o.qty}`);

  // A new night.
  state.day += 1;
  if (state.day > SEASON.days) {
    state.day = 1;
    state.season += 1;
    state.seasonName = SEASON_NAMES[(state.season - 1) % SEASON_NAMES.length];
    notes.push(`A new season: ${state.seasonName}`);
  }
  state.time = CLOCK.start;
  state.moon = moonOf(state.day);
  state.moonId = state.moon.id;
  state.energy = state.maxEnergy + (longNight ? 20 : 0);
  state.orders = makeOrders(state, state.day);
  state.stats.ledger.push({ day: state.day, gross: 0, seeds: 0, upkeep: 0 });
  state.flags.pestNote = null;

  const lv = levelOf(state);
  if (lv > state.stats.lastLevel) {
    notes.push(`Level ${lv}! Check the seed cart for new seed`);
    state.stats.lastLevel = lv;
  }

  state.log.push({ day: state.day, notes });
  if (state.log.length > 12) state.log.shift();

  return notes;
}

/** Called every frame: advance the clock, end the night when it runs out. */
export function tick(state, dtSeconds, paused) {
  if (paused) return null;
  state.time += dtSeconds * CLOCK.minutesPerSecond;
  if (state.time >= CLOCK.close) {
    state.time = CLOCK.close;
    return endNight(state);
  }
  return null;
}

/** The next thing worth planning around, for the sidebar. */
export function calendarLine(state) {
  const ev = eventOn(state.day);
  if (ev) return { text: `${ev.name} tonight`, colour: ev.colour, event: ev };
  const next = nextEvent(state.day + 1);
  if (!next) return { text: `Season ends in ${SEASON.days - state.day} nights`, colour: '#9aa0bf' };
  return { text: `${next.name} in ${next.day - state.day} nights`, colour: next.colour };
}
