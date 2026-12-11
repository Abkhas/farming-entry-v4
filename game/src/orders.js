// The order board: two jobs a night, each with a due date and a reward on the
// front. They are the deadline pressure — a bird in the hand against a crop
// still in the ground.

import { CROPS } from './crops.js';
import { eventOrderMult } from './calendar.js';
import { levelOf } from './state.js';
import { randInt, rand01 } from './util.js';

const ASKABLE = ['moonbean', 'glowcap', 'paleclover', 'nightbloom'];

/** Only ask for crops the farmer can actually plant tonight. */
function askablePool(state) {
  const lv = levelOf(state);
  const pool = ASKABLE.filter((id) => CROPS[id].unlock <= lv);
  return pool.length ? pool : ['moonbean'];
}

export function makeOrders(state, day) {
  const orders = [];
  const count = 2;
  const pool = askablePool(state);
  for (let i = 0; i < count; i++) {
    const cropId = pool[Math.floor(rand01(state.seed, day, i, 'order') * pool.length)];
    const crop = CROPS[cropId];
    const qty = randInt(3, 7, state.seed, day, i, 'qty');
    // Long enough that a crop sown tonight is ripe before the order falls due.
    const due = day + crop.days + (rand01(state.seed, day, i, 'due') < 0.5 ? 0 : 1);
    const reward = Math.round(qty * crop.sell * 1.3 * eventOrderMult(day));
    orders.push({
      id: `d${day}-${i}`,
      crop: cropId,
      qty,
      due,
      reward,
      xp: 18 + qty * 2,
      from: ['The Lantern Inn', 'Night Market', 'Moonfield Co-op', 'The Owl Post'][Math.floor(rand01(state.seed, day, i, 'from') * 4)],
    });
  }
  return orders;
}

/** How many of an order's crop the satchel holds. */
export function orderHave(state, order) {
  return state.inventory[order.crop] ?? 0;
}

export function orderDueLabel(state, order) {
  const nights = order.due - state.day;
  if (nights <= 0) return 'DUE TONIGHT';
  if (nights === 1) return 'DUE TOMORROW';
  return `DUE IN ${nights} NIGHTS`;
}

/** Pay an order from the satchel. Returns a message for the toast. */
export function deliverOrder(state, order) {
  const have = orderHave(state, order);
  if (have < order.qty) return { ok: false, msg: `Not enough ${CROPS[order.crop].name}: ${have}/${order.qty}` };
  state.inventory[order.crop] = have - order.qty;
  state.coins += order.reward;
  state.xp += order.xp;
  state.stats.gross += order.reward;
  state.stats.deliveries += 1;
  const row = state.stats.ledger.find((l) => l.day === state.day);
  if (row) row.gross += order.reward;
  state.orders = state.orders.filter((o) => o !== order);
  return { ok: true, msg: `Order paid: +${order.reward}g, +${order.xp} XP` };
}
