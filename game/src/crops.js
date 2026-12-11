// Crop catalogue: the four field crops and the three orchard fruits, each with
// its seed price, nights to ripen, base market value and the trade it makes
// between waiting and earning. Growth is measured in nights, scaled by the moon.

import { rand01 } from './util.js';

/** Field crops, planted on tilled soil. `days` are base nights to ripen. */
export const CROPS = {
  moonbean: {
    id: 'moonbean', name: 'Moonbean', seed: 18, days: 2, sell: 42,
    color: '#9fe8ff', accent: '#dff9ff', shape: 'pod', unlock: 1,
    blurb: 'Quick cash: two nights to a pale blue pod.',
  },
  glowcap: {
    id: 'glowcap', name: 'Glowcap', seed: 36, days: 3, sell: 86,
    color: '#7affc8', accent: '#d8fff0', shape: 'cap', unlock: 1, regrow: 2,
    blurb: 'Mushroom log crop: keeps fruiting every two nights.',
  },
  paleclover: {
    id: 'paleclover', name: 'Paleclover', seed: 62, days: 4, sell: 158,
    color: '#c9a8ff', accent: '#efe4ff', shape: 'clover', unlock: 2,
    blurb: 'Slow, steady: four nights, nearly four times the seed.',
  },
  nightbloom: {
    id: 'nightbloom', name: 'Nightbloom', seed: 150, days: 6, sell: 430,
    color: '#ff86c8', accent: '#ffd9ee', shape: 'bloom', unlock: 3,
    blurb: 'Six nights for the richest flower on the farm.',
  },
};

/** Orchard fruits, borne by trees: no seed needed, but a slow bearing cycle. */
export const FRUITS = {
  lanternplum: {
    id: 'lanternplum', name: 'Lanternplum', days: 4, sell: 92, tree: true,
    color: '#ffb347', accent: '#ffe0a8', shape: 'plum', unlock: 1,
    blurb: 'Warm little lanterns of the plum row.',
  },
  starpear: {
    id: 'starpear', name: 'Starpear', days: 5, sell: 132, tree: true,
    color: '#a8d8ff', accent: '#e2f2ff', shape: 'pear', unlock: 1,
    blurb: 'Five nights between pickings.',
  },
  moonapple: {
    id: 'moonapple', name: 'Moonapple', days: 6, sell: 186, tree: true,
    color: '#ff6b6b', accent: '#ffc7c7', shape: 'apple', unlock: 2,
    blurb: 'The prize of the old orchard.',
  },
};

/** Animal produce, sold alongside the crops but never planted. */
export const SPECIALS = {
  honey: { id: 'honey', name: 'Firefly Honey', sell: 90, shape: 'jar', special: true, color: '#ffd27a', accent: '#fff2c4', days: 0 },
  thread: { id: 'thread', name: 'Moonthread', sell: 120, shape: 'spool', special: true, color: '#a8f0e0', accent: '#e6fffa', days: 0 },
};

/** Every crop-shaped thing the satchel can hold, keyed by id. */
export const ALL_CROPS = { ...CROPS, ...FRUITS, ...SPECIALS };

export const FIELD_CROPS = Object.values(CROPS);
export const TREE_FRUITS = Object.values(FRUITS);

/** Gold per day per tile, the number the seed cart sorts its advice on. */
export function goldPerDay(crop) {
  return Math.round(((crop.sell - (crop.seed ?? 0)) / crop.days) * 10) / 10;
}

/** The growth stage a crop shows: 0 seed, 1 sprout, 2 half, 3 ripe. */
export function stageOf(tile) {
  if (!tile.crop) return -1;
  const p = tile.progress / ALL_CROPS[tile.crop].days;
  if (p >= 1) return 3;
  if (p >= 0.62) return 2;
  if (p >= 0.28) return 1;
  return 0;
}

/** How far a tile's crop has come, 0..1, for the little growth ring. */
export function growthOf(tile) {
  if (!tile.crop) return 0;
  return Math.min(1, tile.progress / ALL_CROPS[tile.crop].days);
}

export function isRipe(tile) {
  return Boolean(tile.crop) && tile.progress >= ALL_CROPS[tile.crop].days;
}

/** Seed stock a new farm starts with, so the first night has something to sow. */
export const STARTING_SEEDS = { moonbean: 8, glowcap: 3 };

/** The order the story wants the crops in: quick to slow, cheap to rich. */
export const CROP_ORDER = ['moonbean', 'glowcap', 'paleclover', 'nightbloom'];

/** A weather-flavoured line for the day, stable for a given day. */
export function skyNote(state) {
  const r = rand01(state.seed, state.day, 'sky');
  if (state.moonId === 'full') return 'Clear sky, full moon';
  if (r < 0.3) return 'Thin cloud, drifting';
  if (r < 0.55) return 'Star-bright, still';
  return 'Cool mist over the rows';
}
