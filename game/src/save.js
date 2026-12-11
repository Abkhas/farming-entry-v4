// Save and load: the whole farm is one JSON object in localStorage. Loading is
// defensive — anything malformed, or a version bump, falls back to a new farm
// rather than throwing into the game loop.

import { createState, levelOf } from './state.js';
import { CLOCK } from './config.js';
import { moonOf } from './moon.js';

const KEY = 'moonfield.save.v1';

export function saveGame(state) {
  try {
    const data = {
      v: 1,
      seed: state.seed,
      day: state.day,
      season: state.season,
      seasonName: state.seasonName,
      time: state.time,
      coins: state.coins,
      energy: state.energy,
      maxEnergy: state.maxEnergy,
      xp: state.xp,
      tiles: state.tiles,
      orchard: state.orchard,
      animals: state.animals,
      seeds: state.seeds,
      inventory: state.inventory,
      upgrades: state.upgrades,
      orders: state.orders,
      stats: state.stats,
      tool: state.tool,
    };
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.v !== 1) return null;
    const fresh = createState(data.seed ?? 1);
    const state = { ...fresh, ...data };
    state.moon = moonOf(state.day);
    state.moonId = state.moon.id;
    state.time = Math.min(Math.max(CLOCK.start, data.time ?? CLOCK.start), CLOCK.close);
    state.flags = { ...fresh.flags };
    state.log = [];
    state.stats = { lastLevel: levelOf(state), ...fresh.stats, ...data.stats };
    if (!Array.isArray(state.orders)) state.orders = [];
    if (!Array.isArray(state.stats.ledger)) state.stats.ledger = [];
    return state;
  } catch (err) {
    return null;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch (err) {
    /* private mode: nothing to clear */
  }
}

export function hasSave() {
  try {
    return Boolean(localStorage.getItem(KEY));
  } catch (err) {
    return false;
  }
}
