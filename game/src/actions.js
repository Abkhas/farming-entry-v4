// Every verb the farmer has: till, water, sow, pick, deliver, buy, sleep. Each
// one takes the state, checks it, spends energy or gold, and returns a line for
// the toast at the bottom of the screen. No rendering here.

import { CLOCK, ENERGY, FIELD } from './config.js';
import { ALL_CROPS, CROPS, CROP_ORDER, isRipe } from './crops.js';
import { levelOf } from './state.js';
import { priceOf } from './market.js';
import { deliverOrder } from './orders.js';
import { recordEarning, recordSpend } from './economy.js';
import { ANIMALS } from './animals.js';
import { ROWS } from './world.js';
import { rand01 } from './util.js';

export const TOOLS = [
  { id: 'hoe', name: 'Moon Hoe', key: '1', short: 'TILL' },
  { id: 'can', name: 'Watering Can', key: '2', short: 'WATER' },
  { id: 'sickle', name: 'Sickle', key: '3', short: 'PICK' },
];

/** The hotbar: three tools then the four kinds of seed. */
export function hotbar(state) {
  const lv = levelOf(state);
  const items = TOOLS.map((t) => ({ kind: 'tool', id: t.id, label: t.name, sub: t.short, locked: false }));
  for (const id of CROP_ORDER) {
    const crop = CROPS[id];
    items.push({
      kind: 'seed',
      id,
      label: crop.name,
      sub: `${crop.seed}g`,
      locked: lv < crop.unlock,
      count: state.seeds[id] ?? 0,
    });
  }
  return items;
}

export function selectedItem(state) {
  return hotbar(state)[state.tool] ?? null;
}

export function selectTool(state, index) {
  const bar = hotbar(state);
  if (index < 0 || index >= bar.length) return null;
  state.tool = index;
  return selectedItem(state);
}

function spends(state, amount) {
  if (state.energy < amount) return false;
  state.energy -= amount;
  return true;
}

function tickTime(state, minutes) {
  state.time = Math.min(CLOCK.close, state.time + minutes);
}

/** The main click-on-a-plot action, chosen by the selected hotbar slot. */
export function useOnTile(state, index) {
  const tile = state.tiles[index];
  if (!tile) return { ok: false };
  const item = selectedItem(state);
  if (!item) return { ok: false };
  if (state.energy <= 0) return { ok: false, msg: 'Out of energy — end the night (N)' };

  if (item.kind === 'tool') {
    if (item.id === 'hoe') return till(state, tile);
    if (item.id === 'can') return water(state, tile);
    if (item.id === 'sickle') return harvest(state, tile);
  }
  return sow(state, tile, item.id);
}

export function till(state, tile) {
  if (tile.tilled) return { ok: false, msg: 'Already tilled', quiet: true };
  if (!spends(state, ENERGY.till)) return { ok: false, msg: 'Not enough energy to till' };
  const wide = state.upgrades.hoe ? 3 : 1;
  let tilled = 0;
  for (let c = tile.col; c < Math.min(FIELD.cols, tile.col + wide); c++) {
    const t = state.tiles[tile.row * FIELD.cols + c];
    if (!t.tilled) {
      t.tilled = true;
      tilled++;
    }
  }
  tickTime(state, 4);
  return { ok: true, msg: `Tilled ${tilled} plot${tilled === 1 ? '' : 's'} (${ENERGY.till} energy)`, sound: 'hoe' };
}

export function water(state, tile) {
  if (!tile.tilled) return { ok: false, msg: 'Till the plot first', quiet: true };
  if (tile.water) return { ok: false, msg: 'Already watered', quiet: true };
  const wide = state.upgrades.can ? 3 : 1;
  const cost = state.upgrades.can ? 1 : ENERGY.water;
  if (!spends(state, cost)) return { ok: false, msg: 'Not enough energy to water' };
  const col = tile.col;
  let watered = 0;
  for (let c = col; c < Math.min(FIELD.cols, col + wide); c++) {
    const t = state.tiles[tile.row * FIELD.cols + c];
    if (t.tilled && !t.water) {
      t.water = true;
      watered++;
    }
  }
  tickTime(state, 3);
  return { ok: true, msg: `Watered ${watered} plot${watered === 1 ? '' : 's'} (${cost} energy)`, sound: 'water' };
}

export function sow(state, tile, cropId) {
  const crop = CROPS[cropId];
  if (!crop) return { ok: false };
  if (levelOf(state) < crop.unlock) return { ok: false, msg: `${crop.name} seed unlocks at level ${crop.unlock}` };
  if (!tile.tilled) return { ok: false, msg: 'Till the plot first', quiet: true };
  if (tile.crop) return { ok: false, msg: 'Something is already growing', quiet: true };
  if ((state.seeds[cropId] ?? 0) <= 0) return { ok: false, msg: `No ${crop.name} seed left — buy some at the cart` };
  if (!spends(state, ENERGY.plant)) return { ok: false, msg: 'Not enough energy to sow' };
  state.seeds[cropId] -= 1;
  tile.crop = cropId;
  tile.progress = 0;
  tickTime(state, 3);
  return { ok: true, msg: `Sowed ${crop.name} (${crop.days} nights)`, sound: 'sow' };
}

export function harvest(state, tile) {
  if (!tile.crop) return { ok: false, msg: 'Nothing to pick', quiet: true };
  if (!isRipe(tile)) return { ok: false, msg: 'Not ripe yet', quiet: true };
  const crop = ALL_CROPS[tile.crop];
  if (!spends(state, ENERGY.harvest)) return { ok: false, msg: 'Not enough energy to pick' };
  state.inventory[tile.crop] = (state.inventory[tile.crop] ?? 0) + 1;
  state.stats.harvested += 1;
  state.xp += 3 + crop.days * 2;
  if (crop.regrow) {
    tile.progress = crop.days - crop.regrow;
  } else {
    tile.crop = null;
    tile.progress = 0;
  }
  tickTime(state, 3);
  return { ok: true, msg: `Picked 1 ${crop.name}`, sound: 'pick' };
}

export function harvestTree(state, row, col) {
  const rankRow = state.orchard[row];
  if (!rankRow?.unlocked) return { ok: false, msg: 'That orchard row is still locked' };
  const tree = rankRow.trees[col];
  if (!tree) return { ok: false };
  const fruit = ALL_CROPS[tree.fruit];
  if (tree.progress < fruit.days) {
    return { ok: false, msg: `${fruit.name} not ready (${Math.ceil(fruit.days - tree.progress)} nights)`, quiet: true };
  }
  if (!spends(state, ENERGY.tree)) return { ok: false, msg: 'Not enough energy to climb' };
  const n = 1 + (state.upgrades.pruner ? 1 : 0);
  state.inventory[tree.fruit] = (state.inventory[tree.fruit] ?? 0) + n;
  state.stats.harvested += n;
  state.xp += 6;
  tree.progress = 0;
  tickTime(state, 5);
  return { ok: true, msg: `Picked ${n} ${fruit.name}`, sound: 'pick' };
}

export function sellStock(state, id, count = Infinity) {
  const have = state.inventory[id] ?? 0;
  const n = Math.min(have, count);
  if (n <= 0) return { ok: false, msg: 'Nothing of that in the satchel' };
  const unit = priceOf(state, id);
  const gold = unit * n;
  state.inventory[id] = have - n;
  state.coins += gold;
  state.xp += Math.max(1, Math.round(gold / 40));
  recordEarning(state, gold);
  tickTime(state, 5);
  return { ok: true, msg: `Sold ${n} ${ALL_CROPS[id].name} for ${gold}g`, sound: 'coin', gold };
}

export function sellEverything(state) {
  let gold = 0;
  let n = 0;
  const ids = Object.keys(state.inventory);
  for (const id of ids) {
    const have = state.inventory[id] ?? 0;
    if (have <= 0) continue;
    gold += priceOf(state, id) * have;
    n += have;
    state.inventory[id] = 0;
  }
  if (n === 0) return { ok: false, msg: 'The satchel is empty' };
  state.coins += gold;
  state.xp += Math.max(2, Math.round(gold / 40));
  recordEarning(state, gold);
  tickTime(state, 8);
  return { ok: true, msg: `Sold ${n} items for ${gold}g`, gold, sound: 'coin' };
}

export function buySeed(state, id, count = 1) {
  const crop = CROPS[id];
  if (!crop) return { ok: false };
  if (levelOf(state) < crop.unlock) return { ok: false, msg: `${crop.name} seed unlocks at level ${crop.unlock}` };
  const cost = crop.seed * count;
  if (state.coins < cost) return { ok: false, msg: `Need ${cost - state.coins}g more` };
  state.coins -= cost;
  state.seeds[id] = (state.seeds[id] ?? 0) + count;
  recordSpend(state, cost, 'seeds');
  tickTime(state, 2);
  return { ok: true, msg: `Bought ${count} ${crop.name} seed${count === 1 ? '' : 's'} for ${cost}g`, sound: 'coin' };
}

export function buyAnimal(state, id) {
  const spec = ANIMALS[id];
  if (!spec) return { ok: false };
  const held = id === 'hive' ? state.animals.hives : id === 'owl' ? state.animals.owls : state.animals.moths;
  if (held >= spec.max) return { ok: false, msg: `No room for another ${spec.name}` };
  if (state.coins < spec.cost) return { ok: false, msg: `Need ${spec.cost - state.coins}g more` };
  state.coins -= spec.cost;
  if (id === 'hive') state.animals.hives += 1;
  if (id === 'owl') state.animals.owls += 1;
  if (id === 'moth') state.animals.moths += 1;
  tickTime(state, 10);
  return { ok: true, msg: `${spec.name} joined the farm for ${spec.cost}g`, sound: 'coin' };
}

export function buyTool(state, id) {
  const costs = { can: 600, hoe: 500, pruner: 700, lanterns: 450 };
  const names = { can: 'Silver Watering Can', hoe: 'Deep Hoe', pruner: 'Moon Pruner', lanterns: 'Lantern Fence' };
  if (state.upgrades[id]) return { ok: false, msg: 'Already built' };
  const cost = costs[id];
  if (state.coins < cost) return { ok: false, msg: `Need ${cost - state.coins}g more` };
  state.coins -= cost;
  state.upgrades[id] = 1;
  tickTime(state, 15);
  return { ok: true, msg: `${names[id]} built for ${cost}g`, sound: 'coin' };
}

export function buyRow(state) {
  const row = state.orchard.find((r) => !r.unlocked);
  if (!row) return { ok: false, msg: 'Every orchard row is planted' };
  const spec = ROWS[row.row];
  const level = levelOf(state);
  if (level < spec.level) return { ok: false, msg: `${spec.name} needs level ${spec.level}` };
  if (state.coins < spec.cost) return { ok: false, msg: `Need ${spec.cost - state.coins}g more` };
  state.coins -= spec.cost;
  row.unlocked = true;
  for (const tree of row.trees) tree.progress = 0.5 + rand01(state.seed, row.row, 'start') * 0.5;
  tickTime(state, 20);
  return { ok: true, msg: `${spec.name} opened for ${spec.cost}g`, sound: 'coin' };
}

export function payOrder(state, order) {
  return deliverOrder(state, order);
}
