// World state: one object holds the whole farm (plots, orchard, animals,
// stock, orders, money, the clock) so a save is a single JSON string.

import { CLOCK, ENERGY, FIELD, START } from './config.js';
import { CROPS, FRUITS, STARTING_SEEDS } from './crops.js';
import { SEASON } from './calendar.js';
import { moonOf } from './moon.js';
import { TREE_FRUIT_BY_ROW } from './world.js';

export const LEVELS = [0, 120, 320, 600, 900, 1350, 2000];

export function createState(seed = 1) {
  const tiles = [];
  for (let row = 0; row < FIELD.rows; row++) {
    for (let col = 0; col < FIELD.cols; col++) {
      tiles.push({ col, row, tilled: false, crop: null, progress: 0, water: false });
    }
  }

  // A few moonbeans are already up from the last planting, so the first night
  // has something to pick and sell before anything new has grown.
  for (let i = 0; i < 6; i++) {
    tiles[i].tilled = true;
    tiles[i].crop = 'moonbean';
    tiles[i].progress = CROPS.moonbean.days;
    tiles[i].water = true;
  }
  for (let i = 6; i < 10; i++) {
    tiles[i].tilled = true;
    tiles[i].crop = 'moonbean';
    tiles[i].progress = 1;
  }

  // Rows I and II are the old orchard: four trees in each, already grown.
  const orchard = TREE_FRUIT_BY_ROW.map((fruit, row) => ({
    row,
    unlocked: row < 2,
    trees: [0, 1, 2].map((col) => ({
      col,
      fruit,
      progress: FRUITS[fruit].days - 0.8 - row * 0.5,
    })),
  }));

  const state = {
    version: 1,
    seed,
    day: START.day,
    season: SEASON.number,
    seasonName: SEASON.name,
    time: CLOCK.start + 10,
    coins: START.coins,
    energy: START.energy,
    maxEnergy: ENERGY.max,
    xp: 60,
    tiles,
    orchard,
    animals: { hives: 1, owls: 0, moths: 0, honey: 0, thread: 0 },
    seeds: { ...STARTING_SEEDS },
    inventory: {},
    upgrades: { can: 0, hoe: 0, pruner: 0, lanterns: 0, rowhint: 0 },
    orders: [],
    log: [],
    stats: { gross: 0, seedSpend: 0, upkeep: 0, ledger: [], deliveries: 0, harvested: 0, lastLevel: 1 },
    flags: { meteornight: false, pestNote: null },
    tool: 0,
    fireflySeed: 7,
  };
  state.moon = moonOf(state.day);
  state.moonId = state.moon.id;
  return state;
}

/** Level from experience. Levels gate the richer seeds and orchard rows. */
export function levelOf(state) {
  let lv = 1;
  for (let i = 0; i < LEVELS.length; i++) if (state.xp >= LEVELS[i]) lv = i + 1;
  return lv;
}

export function xpToNext(state) {
  const lv = levelOf(state);
  const next = LEVELS[lv] ?? LEVELS[LEVELS.length - 1];
  return Math.max(0, next - state.xp);
}

/** All harvested stock as [cropId, count] pairs, richest first. */
export function stockList(state) {
  return Object.entries(state.inventory)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
}

export function totalTrees(state) {
  return state.orchard.filter((r) => r.unlocked).reduce((n, r) => n + r.trees.length, 0);
}

/** Trees whose fruit is ready tonight. */
export function ripeTrees(state) {
  const out = [];
  for (const row of state.orchard) {
    if (!row.unlocked) continue;
    for (const tree of row.trees) {
      if (tree.progress >= FRUITS[tree.fruit].days) out.push({ row: row.row, col: tree.col, fruit: tree.fruit });
    }
  }
  return out;
}

export function cropCount(state) {
  return state.tiles.filter((t) => t.crop).length;
}
