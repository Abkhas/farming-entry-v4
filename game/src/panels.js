// The drawer along the bottom: seed cart, night market, workshop, order board
// and the season report. It slides up over the path (the camera lifts so the
// farm stays in view) and pauses the clock while it is open.

import { PAL, SIDEBAR_X } from './config.js';
import { ALL_CROPS, CROPS, CROP_ORDER, goldPerDay } from './crops.js';
import { buyAnimal, buyRow, buySeed, buyTool, sellEverything, sellStock, payOrder } from './actions.js';
import { animalCounts, dailyUpkeep } from './animals.js';
import { ledger, TARGET_PER_DAY } from './economy.js';
import { marketAdvice, priceOf, satchelValue } from './market.js';
import { orderDueLabel, orderHave } from './orders.js';
import { cropCount, levelOf, ripeTrees } from './state.js';
import { ROWS } from './world.js';
import { SEASON, eventOn } from './calendar.js';
import { moonOf } from './moon.js';
import { drawCropIcon } from './art.js';
import { button, chip, heading, bar, fitted } from './ui.js';
import { formatG, roundRect, text } from './util.js';

export const DRAWER = { x: 0, y: 512, w: SIDEBAR_X, h: 208 };

export const TABS = [
  { id: 'seeds', label: 'SEED CART', key: 'M' },
  { id: 'market', label: 'NIGHT MARKET', key: 'K' },
  { id: 'shop', label: 'WORKSHOP', key: 'U' },
  { id: 'orders', label: 'ORDERS', key: 'O' },
  { id: 'report', label: 'REPORT', key: 'R' },
];

export function drawDrawer(ctx, state, ui, t) {
  if (!ui.drawer) return;
  const { x, y, w, h } = DRAWER;

  ctx.save();
  const g = ctx.createLinearGradient(0, y, 0, y + 46);
  g.addColorStop(0, 'rgba(4,7,20,0.86)');
  g.addColorStop(1, 'rgba(4,7,20,0.99)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,207,107,0.5)';
  ctx.fillRect(x, y, w, 1.5);
  ctx.restore();

  let tx = 14;
  for (const tab of TABS) {
    const active = ui.drawer === tab.id;
    button(ctx, ui, state, `tab-${tab.id}`, tx, y + 6, 140, 26, `${tab.label} · ${tab.key}`, {
      variant: active ? 'primary' : 'ghost',
      size: 14,
      r: 5,
      onClick: () => ui.openDrawer(active ? null : tab.id),
    });
    tx += 146;
  }
  button(ctx, ui, state, 'tab-close', 850, y + 6, 80, 26, 'CLOSE ✕', {
    variant: 'ghost',
    size: 14,
    r: 5,
    onClick: () => ui.openDrawer(null),
  });

  if (ui.drawer === 'seeds') drawSeeds(ctx, state, ui, t);
  if (ui.drawer === 'market') drawMarket(ctx, state, ui, t);
  if (ui.drawer === 'shop') drawShop(ctx, state, ui, t);
  if (ui.drawer === 'orders') drawOrders(ctx, state, ui, t);
  if (ui.drawer === 'report') drawReport(ctx, state, ui, t);
}

// --- seed cart -------------------------------------------------------------

function drawSeeds(ctx, state, ui, t) {
  const y = DRAWER.y;
  text(ctx, 'SEED CART', 18, y + 58, 18, PAL.cream, { weight: 700 });
  text(ctx, 'Seed prices are fixed. Market prices float and rise after 18:00 and at festivals.', 18, y + 77, 14, PAL.dim);
  const moonLine = `${state.moon.name} · ${state.moon.note}${state.upgrades.lanterns ? ' · lantern fence lit' : ''}`;
  text(ctx, moonLine, 18, y + 95, 14, '#a8d8ff');

  const cols = { name: 18, cost: 208, nights: 274, sell: 340, gpd: 404, stock: 502, b1: 540, b2: 610 };
  const hy = y + 116;
  heading(ctx, 'SEED', cols.name, hy, '#8f97c0', 12);
  heading(ctx, 'COST', cols.cost, hy, '#8f97c0', 12);
  heading(ctx, 'NIGHTS', cols.nights, hy, '#8f97c0', 12);
  heading(ctx, 'SELLS', cols.sell, hy, '#8f97c0', 12);
  heading(ctx, 'PER NIGHT', cols.gpd, hy, '#8f97c0', 12);
  heading(ctx, 'STOCK', cols.stock, hy, '#8f97c0', 12);

  CROP_ORDER.forEach((id, i) => {
    const crop = CROPS[id];
    const ry = y + 138 + i * 20;
    const locked = levelOf(state) < crop.unlock;
    const stock = state.seeds[id] ?? 0;
    ctx.globalAlpha = locked ? 0.5 : 1;
    drawCropIcon(ctx, cols.name + 9, ry - 5, 16, id, 3);
    text(ctx, crop.name, cols.name + 22, ry, 15, PAL.text, { weight: 600 });
    text(ctx, `${crop.seed}g`, cols.cost, ry, 15, PAL.gold, { weight: 700 });
    text(ctx, `${crop.days}`, cols.nights, ry, 15, PAL.cream, { weight: 700 });
    text(ctx, `${crop.sell}g`, cols.sell, ry, 15, PAL.cream, { weight: 700 });
    text(ctx, `${goldPerDay(crop)}g/n`, cols.gpd, ry, 15, PAL.good, { weight: 700 });
    text(ctx, locked ? `LV ${crop.unlock}` : `${stock}`, cols.stock, ry, 15, stock === 0 && !locked ? PAL.bad : PAL.text, { weight: 700 });
    ctx.globalAlpha = 1;

    button(ctx, ui, state, `seed-${id}-1`, cols.b1, ry - 14, 64, 20, 'BUY 1', {
      size: 13, r: 4, disabled: locked || state.coins < crop.seed,
      onClick: () => run(ui, buySeed(state, id, 1)),
    });
    button(ctx, ui, state, `seed-${id}-5`, cols.b2, ry - 14, 64, 20, 'BUY 5', {
      size: 13, r: 4, disabled: locked || state.coins < crop.seed * 5,
      onClick: () => run(ui, buySeed(state, id, 5)),
    });
  });

  const tx = 704;
  ctx.fillStyle = 'rgba(16,22,50,0.92)';
  roundRect(ctx, tx, y + 40, 224, 158, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,130,175,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  heading(ctx, 'TIME VS MONEY', tx + 14, y + 62, '#8f97c0', 13);
  const ranked = CROP_ORDER.map((id) => ({ id, gpd: goldPerDay(CROPS[id]) })).sort((a, b) => b.gpd - a.gpd);
  ranked.forEach((r, i) => {
    const ry = y + 84 + i * 26;
    drawCropIcon(ctx, tx + 20, ry - 5, 13, r.id, 3);
    text(ctx, CROPS[r.id].name, tx + 32, ry, 14, PAL.text, { weight: 600 });
    text(ctx, `${r.gpd}g`, tx + 206, ry, 14, r.id === 'nightbloom' ? PAL.gold : PAL.good, { weight: 700, align: 'right' });
    bar(ctx, tx + 32, ry + 5, 174, 4, r.gpd / 48, r.id === 'nightbloom' ? PAL.gold : '#5b7fd6');
  });
  fitted(ctx, 'Moonbean pays fast; nightbloom pays most.', tx + 14, y + 192, 196, 13, PAL.dim);
}

// --- night market ----------------------------------------------------------

function drawMarket(ctx, state, ui, t) {
  const y = DRAWER.y;
  text(ctx, 'NIGHT MARKET', 18, y + 58, 18, PAL.cream, { weight: 700 });
  fitted(ctx, marketAdvice(state), 18, y + 78, 520, 15, PAL.dim, { weight: 600 });

  const night = state.time >= 18 * 60;
  chip(ctx, 556, y + 44, 96, 22, night ? 'NIGHT +15%' : 'DUSK', night ? PAL.gold : PAL.dim, { size: 13 });
  const ev = eventOn(state.day);
  if (ev?.priceMult) chip(ctx, 660, y + 44, 132, 22, `${ev.short} x${ev.priceMult}`, ev.colour, { size: 13 });

  const stock = Object.entries(state.inventory).filter(([, n]) => n > 0);
  if (stock.length === 0) {
    text(ctx, 'The satchel is empty. Pick a crop, then sell it here.', 18, y + 112, 15, PAL.dim);
  }
  stock.slice(0, 8).forEach(([id, n], i) => {
    const bx = 18 + (i < 4 ? 0 : 452);
    const ry = y + 118 + (i % 4) * 24;
    const price = priceOf(state, id);
    drawCropIcon(ctx, bx + 10, ry - 5, 16, id, 3);
    text(ctx, ALL_CROPS[id].name, bx + 24, ry, 15, PAL.text, { weight: 600 });
    text(ctx, `x${n}`, bx + 178, ry, 15, PAL.cream, { weight: 700, align: 'right' });
    text(ctx, `${price}g ea`, bx + 248, ry, 14, PAL.dim, { weight: 600, align: 'right' });
    text(ctx, `${price * n}g`, bx + 316, ry, 16, PAL.gold, { weight: 700, align: 'right' });
    button(ctx, ui, state, `sell-${id}`, bx + 328, ry - 15, 92, 20, 'SELL ALL', {
      size: 13, r: 4, variant: 'secondary',
      onClick: () => run(ui, sellStock(state, id, Infinity)),
    });
  });

  button(ctx, ui, state, 'sell-everything', 796, y + 40, 134, 28, `SELL ALL · ${satchelValue(state)}g`, {
    variant: stock.length ? 'primary' : 'ghost',
    size: 13,
    disabled: stock.length === 0,
    onClick: () => run(ui, sellEverything(state)),
  });
  text(ctx, 'Holding stock pays off on festival nights; the trend arrow in the sidebar shows which way prices are moving.', 18, y + 200, 13, PAL.dim);
}

// --- workshop --------------------------------------------------------------

function drawShop(ctx, state, ui, t) {
  const y = DRAWER.y;
  const led = ledger(state);

  ctx.fillStyle = 'rgba(255,207,107,0.07)';
  roundRect(ctx, 12, y + 34, 920, 44, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,207,107,0.22)';
  ctx.stroke();

  stat(ctx, 'TONIGHT', `${formatG(led.tonight.gross)}`, 24, y + 60, 19, PAL.cream);
  stat(ctx, 'SEASON AVERAGE', `${Math.round(led.avg)}g/day`, 176, y + 60, 19, led.onPace ? PAL.good : PAL.amber);
  stat(ctx, 'TARGET', `${TARGET_PER_DAY}g/day ${led.onPace ? '✓' : '…'}`, 388, y + 60, 19, led.onPace ? PAL.good : PAL.dim);
  stat(ctx, 'SEASON EARNED', `${formatG(led.seasonGross)}`, 588, y + 60, 19, PAL.gold);
  stat(ctx, 'SEED SPEND', `${formatG(state.stats.seedSpend)}`, 758, y + 60, 19, PAL.dim);
  stat(ctx, 'UPKEEP', `${formatG(state.stats.upkeep)}`, 872, y + 60, 19, PAL.dim);

  const cols = [
    { x: 16, w: 214, title: 'TOOLS & FARM' },
    { x: 240, w: 214, title: 'MORE TOOLS' },
    { x: 464, w: 214, title: 'ANIMALS' },
    { x: 688, w: 240, title: 'ORCHARD ROWS' },
  ];
  cols.forEach((c) => heading(ctx, c.title, c.x, y + 96, '#8f97c0', 13));

  const rowY = (i) => y + 114 + i * 29;

  toolRow(ctx, state, ui, cols[0], rowY(0), 'can', 'Silver Can', 600, 'waters 3 plots');
  toolRow(ctx, state, ui, cols[0], rowY(1), 'hoe', 'Deep Hoe', 500, 'tills 3 plots');

  toolRow(ctx, state, ui, cols[1], rowY(0), 'pruner', 'Moon Pruner', 700, '+1 fruit a pick');
  toolRow(ctx, state, ui, cols[1], rowY(1), 'lanterns', 'Lantern Fence', 450, 'night +10% price');

  const animals = [
    { id: 'hive', name: 'Firefly Hive', cost: 240, note: '+1 honey a night', max: 3 },
    { id: 'owl', name: 'Barn Owl', cost: 320, note: 'guards 10 plots', max: 3 },
    { id: 'moth', name: 'Moonmoth Tent', cost: 420, note: '1 thread / 2 nights', max: 2 },
  ];
  animals.forEach((a, i) => {
    const bx = cols[2].x;
    const ry = rowY(i);
    const held = heldOf(state, a.id);
    text(ctx, a.name, bx + 2, ry + 4, 14, PAL.text, { weight: 600 });
    text(ctx, a.note, bx + 2, ry + 20, 12.5, PAL.dim);
    button(ctx, ui, state, `animal-${a.id}`, bx + 132, ry - 12, 78, 22, held >= a.max ? 'MAX' : `${a.cost}g`,
      { size: 13, r: 4, disabled: held >= a.max || state.coins < a.cost, onClick: () => run(ui, buyAnimal(state, a.id)) });
  });

  const next = state.orchard.find((r) => !r.unlocked);
  ROWS.filter((r) => r.cost > 0).forEach((spec, i) => {
    const bx = cols[3].x;
    const ry = rowY(i);
    const info = state.orchard.find((o) => o.row === spec.index);
    text(ctx, spec.name, bx + 2, ry + 4, 14, PAL.text, { weight: 600 });
    text(ctx, `${info?.unlocked ? 'open' : `Lv ${spec.level}`} · +3 trees`, bx + 2, ry + 20, 12.5, PAL.dim);
    button(ctx, ui, state, `row-${spec.index}`, bx + 158, ry - 12, 78, 22,
      info?.unlocked ? 'OPEN' : `${spec.cost}g`,
      {
        size: 13, r: 4,
        disabled: Boolean(info?.unlocked) || state.coins < spec.cost || levelOf(state) < spec.level || next?.row !== spec.index,
        onClick: () => run(ui, buyRow(state)),
      });
  });
  text(ctx, `Upkeep ${dailyUpkeep(state)}g a night · production paid at dawn · upgrades last the season`, 16, y + 200, 13, PAL.dim);
}

function heldOf(state, id) {
  return animalCounts(state).find((a) => a.id === id)?.count ?? 0;
}

function stat(ctx, label, value, x, y, size, colour) {
  text(ctx, label, x, y - 15, 12, '#7d85ab', { weight: 700 });
  text(ctx, value, x, y + 8, size, colour, { weight: 700 });
}

function toolRow(ctx, state, ui, col, ry, id, name, cost, note) {
  text(ctx, name, col.x + 2, ry + 4, 14, PAL.text, { weight: 600 });
  text(ctx, note, col.x + 2, ry + 20, 12.5, PAL.dim);
  const owned = state.upgrades[id];
  button(ctx, ui, state, `tool-${id}`, col.x + 132, ry - 12, 78, 22, owned ? 'BUILT' : `${cost}g`, {
    size: 13, r: 4,
    disabled: Boolean(owned) || state.coins < cost,
    onClick: () => run(ui, buyTool(state, id)),
  });
}

// --- orders ----------------------------------------------------------------

function drawOrders(ctx, state, ui, t) {
  const y = DRAWER.y;
  text(ctx, 'ORDER BOARD', 18, y + 58, 18, PAL.cream, { weight: 700 });
  text(ctx, 'Deliver from the satchel before dawn. Each order pays well over market.', 18, y + 78, 14, PAL.dim);

  if (state.orders.length === 0) {
    text(ctx, 'No orders left tonight — the board fills again at dawn.', 18, y + 118, 15, PAL.dim);
    return;
  }
  state.orders.forEach((order, i) => {
    const bx = 18 + i * 456;
    const by = y + 92;
    const have = orderHave(state, order);
    ctx.fillStyle = 'rgba(16,22,50,0.92)';
    roundRect(ctx, bx, by, 436, 108, 8);
    ctx.fill();
    ctx.strokeStyle = have >= order.qty ? 'rgba(142,240,176,0.55)' : 'rgba(120,130,175,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    text(ctx, order.from, bx + 14, by + 20, 14, PAL.dim, { weight: 600 });
    drawCropIcon(ctx, bx + 25, by + 44, 20, order.crop, 3);
    text(ctx, `${order.qty} ${ALL_CROPS[order.crop].name}`, bx + 42, by + 50, 17, PAL.cream, { weight: 700 });
    text(ctx, `${order.reward}g`, bx + 250, by + 50, 22, PAL.gold, { weight: 700 });
    chip(ctx, bx + 42, by + 62, 140, 20, orderDueLabel(state, order), order.due - state.day <= 0 ? PAL.bad : PAL.amber, { size: 12 });
    text(ctx, `satchel ${have}/${order.qty}`, bx + 250, by + 74, 14, have >= order.qty ? PAL.good : PAL.dim, { weight: 600 });
    button(ctx, ui, state, `order-${order.id}`, bx + 306, by + 54, 118, 28, 'DELIVER', {
      size: 14, r: 5, variant: have >= order.qty ? 'primary' : 'secondary',
      disabled: have < order.qty,
      onClick: () => run(ui, payOrder(state, order)),
    });
    text(ctx, `pays ${Math.round(order.reward / order.qty)}g each · +${order.xp} XP`, bx + 14, by + 98, 13, PAL.dim);
  });
}

// --- season report ---------------------------------------------------------

export function seasonGoals(state) {
  const led = ledger(state);
  const rows = state.orchard.filter((r) => r.unlocked).length;
  return [
    { label: 'Average 300g a day', done: led.avg >= TARGET_PER_DAY, got: `${Math.round(led.avg)}g/day` },
    { label: 'Reach level 5', done: levelOf(state) >= 5, got: `Lv ${levelOf(state)}` },
    { label: 'Harvest 60 crops', done: state.stats.harvested >= 60, got: `${state.stats.harvested}` },
    { label: 'Open all 4 orchard rows', done: rows >= 4, got: `${rows}/4` },
    { label: 'Keep three kinds of animal', done: state.animals.hives > 0 && state.animals.owls > 0 && state.animals.moths > 0, got: `${animalCounts(state).reduce((n, a) => n + a.count, 0)} kept` },
    { label: 'Deliver 3 orders', done: state.stats.deliveries >= 3, got: `${state.stats.deliveries}` },
    { label: 'Hold a 1,000g purse', done: state.coins >= 1000, got: `${Math.round(state.coins)}g` },
  ];
}

function drawReport(ctx, state, ui, t) {
  const y = DRAWER.y;
  const goals = seasonGoals(state);
  const met = goals.filter((g) => g.done).length;
  const led = ledger(state);

  text(ctx, 'SEASON REPORT', 18, y + 58, 18, PAL.cream, { weight: 700 });
  text(ctx, `${state.seasonName} · Night ${state.day} of ${SEASON.days}`, 18, y + 77, 14, PAL.dim);
  chip(ctx, 18, y + 86, 176, 22, `${met} OF ${goals.length} GOALS MET`, met === goals.length ? PAL.good : PAL.amber, { size: 13 });

  goals.forEach((goal, i) => {
    const col = i < 4 ? 0 : 1;
    const row = i % 4;
    const gx = 18 + col * 252;
    const yy = y + 130 + row * 21;
    text(ctx, goal.done ? '✓' : '○', gx, yy, 15, goal.done ? PAL.good : PAL.dim, { weight: 700 });
    text(ctx, goal.label, gx + 18, yy, 14, goal.done ? PAL.cream : PAL.dim, { weight: 600 });
    text(ctx, goal.got, gx + 236, yy, 14, goal.done ? PAL.good : PAL.dim, { weight: 700, align: 'right' });
  });

  const bx = 536;
  const bw = 392;
  ctx.fillStyle = 'rgba(16,22,50,0.92)';
  roundRect(ctx, bx, y + 38, bw, 174, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,130,175,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  heading(ctx, 'NIGHTLY GROSS', bx + 14, y + 60, '#8f97c0', 13);
  text(ctx, `Net ${formatG(state.stats.gross - state.stats.seedSpend - state.stats.upkeep)}`, bx + bw - 14, y + 60, 13, led.onPace ? PAL.good : PAL.cream, { weight: 700, align: 'right' });

  // Revenue curve: one bar a night, the dashed line is the 300g/day goal.
  const rows = state.stats.ledger.filter((r) => r.day <= state.day).slice(-14);
  const gx0 = bx + 14;
  const gw = bw - 28;
  const gy = y + 70;
  const gh = 44;
  const peak = Math.max(TARGET_PER_DAY, ...rows.map((r) => r.gross));
  const step = gw / Math.max(1, rows.length);
  const barW = Math.max(4, step - 3);
  rows.forEach((r, i) => {
    const h = Math.max(1.5, (r.gross / peak) * gh);
    const full = moonOf(r.day).id === 'full';
    ctx.fillStyle = r.day === state.day ? 'rgba(255,210,122,0.32)' : full ? 'rgba(255,210,122,0.92)' : 'rgba(122,150,220,0.8)';
    roundRect(ctx, gx0 + i * step, gy + gh - h, barW, h, 2);
    ctx.fill();
    if (r.day === 12) text(ctx, '✦', gx0 + i * step + barW / 2, gy - 2, 10, PAL.gold, { weight: 700, align: 'center' });
  });
  const ty = gy + gh - (TARGET_PER_DAY / peak) * gh;
  ctx.save();
  ctx.strokeStyle = 'rgba(142,240,176,0.65)';
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(gx0, ty);
  ctx.lineTo(gx0 + gw, ty);
  ctx.stroke();
  ctx.restore();
  text(ctx, '300g target', gx0 + gw, ty - 3, 11, 'rgba(142,240,176,0.95)', { weight: 700, align: 'right' });

  const avgOf = (list) => (list.length ? list.reduce((s, r) => s + r.gross, 0) / list.length : 0);
  const fullRows = rows.filter((r) => moonOf(r.day).id === 'full' && r.gross > 0);
  const otherRows = rows.filter((r) => moonOf(r.day).id !== 'full' && r.gross > 0);
  const peakRow = rows.reduce((best, r) => (r.gross > (best?.gross ?? -1) ? r : best), null);
  const market = rows.find((r) => r.day === 12);
  text(ctx, `peak ${formatG(peakRow?.gross ?? 0)} on night ${peakRow?.day ?? '—'} · avg ${formatG(led.avg)}/night`, gx0, y + 130, 11, PAL.dim, { weight: 600 });
  text(ctx, `Gross ${formatG(state.stats.gross)}`, gx0, y + 150, 12, PAL.gold, { weight: 700 });
  text(ctx, `Seed ${formatG(state.stats.seedSpend)} · upkeep ${formatG(state.stats.upkeep)}`, bx + bw - 14, y + 150, 12, PAL.dim, { weight: 600, align: 'right' });
  text(ctx, `Full-moon nights avg ${formatG(avgOf(fullRows))}g`, gx0, y + 170, 11.5, '#a8d8ff', { weight: 600 });
  text(ctx, `other nights ${formatG(avgOf(otherRows))}g`, bx + bw - 14, y + 170, 11.5, PAL.dim, { weight: 600, align: 'right' });
  text(ctx, market ? `Market Night (+40%) paid ${formatG(market.gross)}g` : 'Market Night not played yet', gx0, y + 189, 11.5, PAL.gold, { weight: 600 });
}

// --- shared ----------------------------------------------------------------

function run(ui, result) {
  if (!result || result.quiet) return;
  if (!result.msg) return;
  ui.toast(result.msg, result.ok ? (result.gold ? 'gold' : 'plain') : 'bad');
}
