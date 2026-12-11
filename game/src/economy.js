// Money math: upgrades for sale, the season ledger and the 300g-a-day pace the
// farm is aiming at. Kept apart from the market so prices and bookkeeping stay
// two separate jobs.

import { ANIMALS } from './animals.js';
import { ROWS } from './world.js';

export const TARGET_PER_DAY = 300;

export const UPGRADES = [
  { id: 'can', name: 'Silver Watering Can', cost: 600, max: 1, tag: 'TOOL', blurb: 'Waters a 3-plot row for 1 energy instead of 2.' },
  { id: 'hoe', name: 'Deep Hoe', cost: 500, max: 1, tag: 'TOOL', blurb: 'Tills 3 plots in a line at once.' },
  { id: 'pruner', name: 'Moon Pruner', cost: 700, max: 1, tag: 'TOOL', blurb: '+1 fruit from every orchard pick.' },
  { id: 'lanterns', name: 'Lantern Fence', cost: 450, max: 1, tag: 'FARM', blurb: 'Night market pays +10% more (stacking with the +15% night rate).' },
  { id: 'hive', name: 'Add a Firefly Hive', cost: 240, max: 2, tag: 'ANIMAL', blurb: '+1 Firefly Honey a night, 15g upkeep.' },
  { id: 'owl', name: 'Add a Barn Owl', cost: 320, max: 3, tag: 'ANIMAL', blurb: 'Guards 10 more plots from pests, 20g upkeep.' },
  { id: 'moth', name: 'Add a Moonmoth Tent', cost: 420, max: 1, tag: 'ANIMAL', blurb: '1 Moonthread every 2 nights, 25g upkeep.' },
];

export function upgradeById(id) {
  if (id === 'hive' || id === 'owl' || id === 'moth') return UPGRADES.find((u) => u.id === id);
  return UPGRADES.find((u) => u.id === id);
}

export function upgradeOwned(state, up) {
  if (up.id === 'hive') return state.animals.hives - 1;
  if (up.id === 'owl') return state.animals.owls;
  if (up.id === 'moth') return state.animals.moths;
  return state.upgrades[up.id] ?? 0;
}

export function canBuyUpgrade(state, up) {
  if (upgradeOwned(state, up) >= up.max) return { ok: false, why: 'Owned' };
  if (state.coins < up.cost) return { ok: false, why: `Need ${up.cost - state.coins}g` };
  return { ok: true, why: 'Buy' };
}

export function orchardRows(state) {
  return ROWS.map((row) => ({
    ...row,
    unlocked: state.orchard[row.index]?.unlocked ?? false,
  }));
}

/** Buy the next locked orchard row, if the level and the purse allow it. */
export function nextRow(state, level) {
  const row = state.orchard.find((r) => !r.unlocked);
  if (!row) return null;
  const spec = ROWS[row.row];
  return {
    index: row.row,
    ...spec,
    levelOk: level >= spec.level,
    goldOk: state.coins >= spec.cost,
  };
}

/** Tonight's takings and the season's running pace. */
export function ledger(state) {
  const rows = state.stats.ledger;
  const tonight = rows.find((r) => r.day === state.day) ?? { day: state.day, gross: 0, seeds: 0, upkeep: 0 };
  const played = Math.max(1, state.day);
  const seasonGross = state.stats.gross;
  const avg = seasonGross / played;
  const week = rows.slice(-7);
  const weekAvg = week.length > 0 ? week.reduce((s, r) => s + r.gross, 0) / week.length : 0;
  return {
    tonight,
    seasonGross,
    avg,
    weekAvg,
    pace: avg / TARGET_PER_DAY,
    target: TARGET_PER_DAY,
    onPace: avg >= TARGET_PER_DAY,
  };
}

/** Record a sale or an order payout against tonight's row. */
export function recordEarning(state, gold, kind = 'sale') {
  state.stats.gross += gold;
  let row = state.stats.ledger.find((r) => r.day === state.day);
  if (!row) {
    row = { day: state.day, gross: 0, seeds: 0, upkeep: 0 };
    state.stats.ledger.push(row);
  }
  row.gross += gold;
  row.lastKind = kind;
  return row;
}

export function recordSpend(state, gold, kind = 'seeds') {
  state.stats.seedSpend += kind === 'seeds' ? gold : 0;
  state.stats.upkeep += kind === 'upkeep' ? gold : 0;
  let row = state.stats.ledger.find((r) => r.day === state.day);
  if (!row) {
    row = { day: state.day, gross: 0, seeds: 0, upkeep: 0 };
    state.stats.ledger.push(row);
  }
  if (kind === 'seeds') row.seeds += gold;
  else row.upkeep += gold;
  return row;
}

export function animalSummary() {
  return [ANIMALS.hive, ANIMALS.owl, ANIMALS.moth];
}
