// Animals: the second loop. Firefly bees pay honey every night against a small
// upkeep, barn owls keep pests off the plots, moonmoths spin a slow, valuable
// thread. Each has a cost, a nightly upkeep and a yield of its own.

import { rand01 } from './util.js';

export const ANIMALS = {
  hive: {
    id: 'hive', name: 'Firefly Hive', plural: 'hives', cost: 240, max: 3,
    upkeep: 15, yieldName: 'Firefly Honey', yieldId: 'honey', perNight: 1,
    colour: '#ffd27a',
    note: '1 honey a night, 15g upkeep',
  },
  owl: {
    id: 'owl', name: 'Barn Owl', plural: 'owls', cost: 320, max: 3,
    upkeep: 20, yieldName: null, yieldId: null, perNight: 0,
    colour: '#c9b8ff',
    note: 'guards 10 plots, 20g upkeep',
  },
  moth: {
    id: 'moth', name: 'Moonmoth Tent', plural: 'tents', cost: 420, max: 2,
    upkeep: 25, yieldName: 'Moonthread', yieldId: 'thread', perNight: 0.5,
    colour: '#a8f0e0',
    note: '1 Moonthread every 2 nights, 25g upkeep',
  },
};

export const HONEY_VALUE = 90;
export const THREAD_VALUE = 120;
export const OWL_COVERAGE = 10;

export function animalCounts(state) {
  return [
    { ...ANIMALS.hive, count: state.animals.hives, totalUpkeep: state.animals.hives * ANIMALS.hive.upkeep, totalYield: state.animals.hives },
    { ...ANIMALS.owl, count: state.animals.owls, totalUpkeep: state.animals.owls * ANIMALS.owl.upkeep, totalYield: state.animals.owls },
    { ...ANIMALS.moth, count: state.animals.moths, totalUpkeep: state.animals.moths * ANIMALS.moth.upkeep, totalYield: state.animals.moths },
  ];
}

export function dailyUpkeep(state) {
  return state.animals.hives * ANIMALS.hive.upkeep + state.animals.owls * ANIMALS.owl.upkeep + state.animals.moths * ANIMALS.moth.upkeep;
}

/** What the animals bring in on an average night, for the almanac panel. */
export function animalIncome(state) {
  const honey = state.animals.hives * HONEY_VALUE;
  const thread = (state.animals.moths / 2) * THREAD_VALUE;
  return { honey, thread, gross: honey + thread, net: honey + thread - dailyUpkeep(state) };
}

/** Overnight: production, upkeep, and whether pests got into the rows. */
export function runAnimals(state, nextDay) {
  const notes = [];
  const upkeep = dailyUpkeep(state);
  state.stats.upkeep += upkeep;
  state.coins = Math.max(0, state.coins - upkeep);
  if (upkeep > 0) notes.push(`Animal upkeep paid: ${upkeep}g`);

  if (state.animals.hives > 0) {
    state.animals.honey += state.animals.hives;
    notes.push(`Hives: +${state.animals.hives} Firefly Honey`);
  }
  if (state.animals.moths > 0 && nextDay % 2 === 0) {
    state.animals.thread += state.animals.moths;
    notes.push(`Moth tent: +${state.animals.moths} Moonthread`);
  }

  const guarded = state.animals.owls * OWL_COVERAGE;
  const planted = state.tiles.filter((t) => t.crop);
  if (planted.length > guarded) {
    const exposed = planted.slice(guarded);
    const hit = exposed.filter((t) => rand01(state.seed, nextDay, t.col, t.row, 'pest') < 0.32);
    for (const t of hit) t.progress = Math.max(0, t.progress - 0.6);
    if (hit.length > 0) {
      notes.push(`${hit.length} plot${hit.length === 1 ? '' : 's'} nibbled by moths — an owl would guard them`);
      state.flags.pestNote = nextDay;
    }
  } else if (state.animals.owls > 0) {
    notes.push('Owls kept the rows clear of pests');
  }
  return notes;
}
