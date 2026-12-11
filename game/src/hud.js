// The frame around the farm: the top strip (clock, moon, tonight's event,
// energy), the sidebar (prices, orders, animals, pace), the hotbar and the
// toast line. Everything here is read-only except the buy/sell buttons the
// panels own.

import { CLOCK, PAL, SIDEBAR_X, W } from './config.js';
import { ALL_CROPS, CROPS, CROP_ORDER, isRipe } from './crops.js';
import { animalCounts, animalIncome, dailyUpkeep } from './animals.js';
import { eventOn, nextEvent, SEASON } from './calendar.js';
import { formatClock, nightLeft } from './daycycle.js';
import { ledger } from './economy.js';
import { priceOf, priceTrend, satchelValue, spikeCrop } from './market.js';
import { levelOf, xpToNext } from './state.js';
import { hotbar } from './actions.js';
import { orderDueLabel, orderHave } from './orders.js';
import { nightsToFull } from './moon.js';
import { drawCropIcon } from './art.js';
import { addHit, button, divider, heading, bar, card, trendArrow } from './ui.js';
import { formatG, hexA, roundRect, text } from './util.js';

const PAD = 14;

export function drawHUD(ctx, state, ui, t) {
  drawTopBar(ctx, state, ui, t);
  drawSidebar(ctx, state, ui, t);
  if (!ui.drawer) drawHotbar(ctx, state, ui, t);
}

function drawTopBar(ctx, state, ui, t) {
  ctx.save();
  ctx.fillStyle = '#080c22';
  ctx.fillRect(0, 0, SIDEBAR_X, 76);
  ctx.fillStyle = 'rgba(90,100,150,0.35)';
  ctx.fillRect(0, 75, SIDEBAR_X, 1);

  // clock
  text(ctx, formatClock(state.time), 22, 40, 30, PAL.cream, { weight: 700 });
  const left = nightLeft(state);
  const closing = left < 90;
  text(ctx, closing ? `Closing in ${Math.ceil(left)} min` : `Night ${state.day} of ${SEASON.days}`, 22, 62, 14, closing ? PAL.amber : PAL.dim, { weight: 600 });

  // moon phase
  drawMoonGlyph(ctx, 168, 34, state.moon?.id ?? 'full', 15);
  text(ctx, state.moon?.name ?? 'Full Moon', 192, 32, 17, PAL.cream, { weight: 700 });
  text(ctx, state.moon?.note ?? '', 192, 51, 14, PAL.dim, { weight: 600 });
  if (nightsToFull(state.day) > 0) {
    text(ctx, `Full moon in ${nightsToFull(state.day)} night${nightsToFull(state.day) === 1 ? '' : 's'}`, 192, 67, 14, 'rgba(140,170,230,0.8)', { weight: 600 });
  } else {
    text(ctx, 'Full moon tonight', 192, 67, 14, '#a8d8ff', { weight: 700 });
  }

  // tonight's event
  const ev = eventOn(state.day);
  const bx = 420;
  if (ev) {
    ctx.fillStyle = hexA(ev.colour, 0.12);
    roundRect(ctx, bx, 14, 240, 48, 8);
    ctx.fill();
    ctx.strokeStyle = hexA(ev.colour, 0.5);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, `${ev.name} · 1 night left`, bx + 12, 36, 16, ev.colour, { weight: 700 });
    text(ctx, ev.id === 'market' ? '+40% sale prices tonight' : ev.id === 'harvest' ? '+60% prices, orders x2' : ev.id === 'meteor' ? 'all crops +1 night growth' : 'no pests, +20 energy', bx + 12, 54, 14, 'rgba(220,226,245,0.85)', { weight: 600 });
  } else {
    const next = nextEvent(state.day + 1);
    if (next) {
      const n = next.day - state.day;
      ctx.fillStyle = hexA(next.colour, 0.1);
      roundRect(ctx, bx, 14, 240, 48, 8);
      ctx.fill();
      ctx.strokeStyle = hexA(next.colour, 0.35);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(ctx, `${next.name} in ${n} night${n === 1 ? '' : 's'}`, bx + 12, 36, 16, next.colour, { weight: 700 });
      text(ctx, next.id === 'market' ? '+40% prices — hold stock for it' : next.id === 'harvest' ? '+60% prices and orders x2' : next.id === 'meteor' ? 'plant tonight: +1 night growth' : 'no pests, +20 energy that night', bx + 12, 54, 14, 'rgba(220,226,245,0.85)', { weight: 600 });
    } else {
      text(ctx, 'Quiet night on the farm', bx + 4, 40, 16, PAL.dim, { weight: 600 });
      text(ctx, 'No festival until the calendar turns', bx + 4, 58, 14, 'rgba(150,158,190,0.8)');
    }
  }

  // energy
  const ex = 690;
  text(ctx, 'ENERGY', ex, 26, 14, PAL.dim, { weight: 700 });
  text(ctx, `${Math.round(state.energy)}/${state.maxEnergy}`, ex + 214, 26, 14, state.energy < 25 ? PAL.bad : PAL.text, { weight: 700, align: 'right' });
  bar(ctx, ex, 32, 214, 12, state.energy / state.maxEnergy, state.energy < 25 ? PAL.bad : '#8ef0b0');
  text(ctx, state.energy < 25 ? 'Nearly out of energy — sleep when done' : 'Tilling, watering, picking cost energy', ex, 62, 14, 'rgba(150,158,190,0.9)');

  ctx.restore();
}

function drawMoonGlyph(ctx, x, y, phase, r) {
  ctx.save();
  ctx.fillStyle = PAL.moon;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (phase !== 'full') {
    ctx.globalCompositeOperation = 'destination-out';
    const shift = phase === 'waxing' ? r * 0.62 : phase === 'waning' ? -r * 0.62 : 0;
    const cut = phase === 'new' ? 0.95 : 0.62;
    ctx.beginPath();
    ctx.ellipse(x + shift, y, r * cut, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

function drawSidebar(ctx, state, ui, t) {
  const x = SIDEBAR_X + PAD;
  const w = W - SIDEBAR_X - PAD * 2;
  ctx.save();
  ctx.fillStyle = '#070b1e';
  ctx.fillRect(SIDEBAR_X, 0, W - SIDEBAR_X, 720);
  ctx.fillStyle = 'rgba(90,100,150,0.35)';
  ctx.fillRect(SIDEBAR_X, 0, 1, 720);

  // wordmark + purse
  text(ctx, 'MOONFIELD', x, 30, 24, PAL.cream, { weight: 700 });
  const lv = levelOf(state);
  text(ctx, `${state.seasonName} · Night ${state.day} · Lv ${lv}`, x, 49, 14, PAL.dim, { weight: 600 });
  const xp = Math.max(0, Math.min(1, 1 - xpToNext(state) / 140));
  bar(ctx, x, 57, w - 96, 5, xp, '#5b7fd6');
  text(ctx, `${state.coins.toLocaleString('en-US')}g`, x + w - 6, 34, 25, PAL.gold, { weight: 700, align: 'right' });
  text(ctx, 'PURSE', x + w - 6, 51, 13, PAL.dim, { weight: 700, align: 'right' });
  divider(ctx, x, 70, w);

  let y = 88;
  y = tonightCard(ctx, state, ui, x, y, w, t);
  y = marketCard(ctx, state, ui, x, y, w, t);
  y = ordersCard(ctx, state, ui, x, y, w, t);
  y = animalsCard(ctx, state, ui, x, y, w, t);
  paceCard(ctx, state, ui, x, y, w, t);
  ctx.restore();
}

function tonightCard(ctx, state, ui, x, y, w, t) {
  const h = 104;
  card(ctx, x - 6, y, w + 12, h);
  heading(ctx, 'TONIGHT', x + 6, y + 22, '#8f97c0', 14);
  const ev = eventOn(state.day);
  text(ctx, ev ? ev.name : 'Clear night', x + 6, y + 46, 18, ev ? ev.colour : PAL.cream, { weight: 700 });
  const blurb = ev ? ev.blurb : 'No festival. Prices drift with the moon and the hour.';
  wrap(ctx, blurb, x + 6, y + 64, w - 12, 14, 'rgba(206,214,240,0.9)', 2);
  const advice = ev && ev.priceMult ? `Sell tonight: +${Math.round((ev.priceMult - 1) * 100)}% on every crop.` : `Night market pays ${state.time >= CLOCK.night ? '+15%' : '+0%'} after 18:00.`;
  text(ctx, advice, x + 6, y + h - 8, 14, ev && ev.priceMult ? PAL.gold : PAL.dim, { weight: 600 });
  return y + h + 10;
}

function marketCard(ctx, state, ui, x, y, w, t) {
  const h = 166;
  card(ctx, x - 6, y, w + 12, h);
  heading(ctx, 'NIGHT MARKET', x + 6, y + 20, '#8f97c0', 14);
  text(ctx, 'price / unit', x + w - 6, y + 20, 14, 'rgba(140,148,180,0.9)', { align: 'right' });

  const spike = spikeCrop(state);
  let row = 0;
  for (const id of CROP_ORDER) {
    const crop = CROPS[id];
    const locked = levelOf(state) < crop.unlock;
    const ry = y + 44 + row * 25;
    ctx.globalAlpha = locked ? 0.42 : 1;
    drawCropIcon(ctx, x + 16, ry - 4, 16, id, 3);
    text(ctx, crop.name, x + 30, ry, 15, locked ? PAL.dim : PAL.text, { weight: 600 });
    const p = priceOf(state, id);
    text(ctx, `${p}g`, x + w - 22, ry, 16, locked ? PAL.dim : id === spike ? PAL.gold : PAL.cream, { weight: 700, align: 'right' });
    trendArrow(ctx, x + w - 16, ry - 8, priceTrend(state, id), 7);
    if (id === spike) {
      ctx.fillStyle = hexA(PAL.gold, 0.16);
      roundRect(ctx, x + 108, ry - 12, 40, 16, 4);
      ctx.fill();
      text(ctx, '+35%', x + 112, ry, 13, PAL.gold, { weight: 700 });
    }
    ctx.globalAlpha = 1;
    row++;
  }
  divider(ctx, x + 2, y + h - 34, w - 4);
  const inv = Object.values(state.inventory).reduce((a, b) => a + b, 0);
  text(ctx, `Satchel ${inv} item${inv === 1 ? '' : 's'}`, x + 6, y + h - 14, 14, PAL.dim, { weight: 600 });
  text(ctx, `${satchelValue(state)}g value`, x + w - 6, y + h - 14, 15, PAL.gold, { weight: 700, align: 'right' });
  return y + h + 10;
}

function ordersCard(ctx, state, ui, x, y, w, t) {
  const h = 112;
  card(ctx, x - 6, y, w + 12, h);
  heading(ctx, 'ORDER BOARD', x + 6, y + 20, '#8f97c0', 14);
  if (state.orders.length === 0) {
    text(ctx, 'No orders tonight', x + 6, y + 46, 15, PAL.dim);
  }
  state.orders.slice(0, 2).forEach((order, i) => {
    const oy = y + 44 + i * 32;
    const have = orderHave(state, order);
    const enough = have >= order.qty;
    drawCropIcon(ctx, x + 14, oy - 4, 14, order.crop, 3);
    text(ctx, `${order.qty} ${ALL_CROPS[order.crop].name}`, x + 28, oy, 15, PAL.text, { weight: 600 });
    text(ctx, enough ? 'READY' : `${have}/${order.qty}`, x + 196, oy, 14, enough ? PAL.good : PAL.dim, { weight: 700, align: 'right' });
    text(ctx, `${order.reward}g`, x + w - 6, oy, 16, PAL.gold, { weight: 700, align: 'right' });
    text(ctx, orderDueLabel(state, order), x + 28, oy + 13, 14, order.due - state.day <= 0 ? PAL.bad : 'rgba(150,158,190,0.9)', { weight: 600 });
  });
  return y + h + 10;
}

function animalsCard(ctx, state, ui, x, y, w, t) {
  const h = 108;
  card(ctx, x - 6, y, w + 12, h);
  heading(ctx, 'ANIMALS', x + 6, y + 20, '#8f97c0', 14);
  const inc = animalIncome(state);
  const rows = [
    ['Firefly Hives', state.animals.hives, `${inc.honey}g`, PAL.lantern],
    ['Barn Owls', state.animals.owls, state.animals.owls > 0 ? `${state.animals.owls * 10} plots` : 'none', '#c9b8ff'],
    ['Moonmoths', state.animals.moths, `${inc.thread}g`, '#a8f0e0'],
  ];
  rows.forEach(([name, n, note, colour], i) => {
    const ry = y + 42 + i * 20;
    text(ctx, name, x + 6, ry, 14, PAL.text, { weight: 600 });
    text(ctx, `x${n}`, x + 148, ry, 14, colour, { weight: 700, align: 'right' });
    text(ctx, note, x + w - 6, ry, 14, PAL.dim, { weight: 600, align: 'right' });
  });
  divider(ctx, x + 2, y + h - 32, w - 4);
  text(ctx, `Upkeep ${dailyUpkeep(state)}g a night`, x + 6, y + h - 12, 14, PAL.dim, { weight: 600 });
  text(ctx, `Net +${inc.net}g`, x + w - 6, y + h - 12, 15, inc.net >= 0 ? PAL.good : PAL.bad, { weight: 700, align: 'right' });
  return y + h + 10;
}

function paceCard(ctx, state, ui, x, y, w, t) {
  const h = 96;
  const led = ledger(state);
  card(ctx, x - 6, y, w + 12, h, { stroke: led.onPace ? 'rgba(142,240,176,0.5)' : PAL.border });
  heading(ctx, 'SEASON PACE', x + 6, y + 20, '#8f97c0', 14);
  text(ctx, `${Math.round(led.avg)}g`, x + 6, y + 48, 24, led.onPace ? PAL.good : PAL.cream, { weight: 700 });
  text(ctx, 'per day', x + 6 + 58, y + 48, 14, PAL.dim, { weight: 600 });
  text(ctx, `target ${led.target}g/day`, x + w - 6, y + 44, 14, PAL.dim, { weight: 700, align: 'right' });
  bar(ctx, x + 6, y + 56, w - 12, 9, led.avg / (led.target * 2), led.onPace ? PAL.good : PAL.amber, { tick: 0.5 });
  text(ctx, led.onPace ? 'On pace for the season goal' : `${led.target - Math.round(led.avg)}g/day short`, x + 6, y + 88, 14, led.onPace ? PAL.good : PAL.amber, { weight: 700 });
  text(ctx, `${formatG(led.seasonGross)} season`, x + w - 6, y + 88, 14, PAL.dim, { weight: 600, align: 'right' });
}

function drawHotbar(ctx, state, ui, t) {
  const items = hotbar(state);
  const slotW = 58;
  const gap = 5;
  const x0 = 16;
  const y0 = 654;
  const h = 52;

  ctx.save();
  ctx.fillStyle = 'rgba(6,10,26,0.82)';
  roundRect(ctx, x0 - 8, y0 - 10, items.length * (slotW + gap) + 16, h + 20, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,100,150,0.4)';
  ctx.stroke();

  items.forEach((item, i) => {
    const x = x0 + i * (slotW + gap);
    const selected = state.tool === i;
    const hot = ui.hover === `slot-${i}`;
    addHit(ui, { x, y: y0, w: slotW, h }, () => ui.selectSlot(i), `slot-${i}`);
    roundRect(ctx, x, y0, slotW, h, 7);
    ctx.fillStyle = selected ? 'rgba(255,207,107,0.18)' : hot ? 'rgba(60,68,110,0.8)' : 'rgba(20,26,52,0.9)';
    ctx.fill();
    ctx.strokeStyle = selected ? PAL.gold : 'rgba(90,100,150,0.45)';
    ctx.lineWidth = selected ? 2 : 1.2;
    ctx.stroke();

    if (item.kind === 'seed') {
      drawCropIcon(ctx, x + slotW / 2, y0 + 20, 20, item.id, 3);
      text(ctx, String(item.count), x + slotW - 6, y0 + 46, 14, item.locked ? PAL.bad : PAL.cream, { weight: 700, align: 'right' });
    } else {
      drawToolIcon(ctx, x + slotW / 2, y0 + 20, item.id, 18);
    }
    text(ctx, item.sub, x + 5, y0 + 44, 13, item.locked ? PAL.bad : PAL.dim, { weight: 700 });
    text(ctx, String(i + 1), x + 5, y0 + 13, 12, selected ? PAL.gold : 'rgba(150,158,190,0.7)', { weight: 700 });
    if (item.locked) {
      ctx.fillStyle = 'rgba(6,10,26,0.6)';
      roundRect(ctx, x, y0, slotW, h, 7);
      ctx.fill();
      text(ctx, `LV ${CROPS[item.id].unlock}`, x + slotW / 2, y0 + 32, 14, PAL.bad, { weight: 700, align: 'center' });
    }
  });

  // satchel
  const sx = x0 + items.length * (slotW + gap) + 18;
  const sw = 936 - sx;
  ctx.fillStyle = 'rgba(6,10,26,0.82)';
  roundRect(ctx, sx - 10, y0 - 10, sw + 10, h + 20, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,100,150,0.4)';
  ctx.stroke();
  text(ctx, 'SATCHEL', sx + 2, y0 + 12, 14, '#8f97c0', { weight: 700 });
  text(ctx, 'tap an item to sell one', sx + 78, y0 + 12, 13, 'rgba(140,148,180,0.75)', { weight: 600 });

  const stock = Object.entries(state.inventory).filter(([, n]) => n > 0);
  if (stock.length === 0) {
    text(ctx, 'Empty — harvest something to sell', sx + 2, y0 + 36, 14, 'rgba(140,148,180,0.9)');
  } else {
    let ix = sx + 2;
    for (const [id, n] of stock.slice(0, 6)) {
      addHit(ui, { x: ix - 6, y: y0 + 6, w: 50, h: 40 }, () => ui.sellOne(id), `satchel-${id}`);
      if (ui.hover === `satchel-${id}`) {
        ctx.fillStyle = 'rgba(255,207,107,0.14)';
        roundRect(ctx, ix - 6, y0 + 6, 50, 40, 6);
        ctx.fill();
      }
      drawCropIcon(ctx, ix + 10, y0 + 30, 18, id, 3);
      text(ctx, `${n}`, ix + 20, y0 + 40, 14, PAL.cream, { weight: 700 });
      ix += 54;
    }
  }

  button(ctx, ui, state, 'sellall', 752, y0 + 4, 176, 34, `SELL ALL · ${satchelValue(state)}g`, {
    variant: stock.length ? 'primary' : 'ghost',
    size: 15,
    onClick: () => ui.sellAll(),
  });
  ctx.restore();
}

function drawToolIcon(ctx, x, y, id, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 20;
  ctx.scale(s, s);
  if (id === 'hoe') {
    ctx.strokeStyle = '#8a6a4a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-4, 9);
    ctx.lineTo(4, -9);
    ctx.stroke();
    ctx.fillStyle = '#b9c4d8';
    ctx.beginPath();
    ctx.moveTo(2, -11);
    ctx.lineTo(9, -9);
    ctx.lineTo(8, -5);
    ctx.lineTo(1, -7);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'can') {
    ctx.fillStyle = '#9aa8c0';
    roundRect(ctx, -7, -4, 11, 11, 2);
    ctx.fill();
    ctx.strokeStyle = '#9aa8c0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(9, -5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, -5);
    ctx.lineTo(-1, -9);
    ctx.lineTo(2, -6);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#c9a15e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-7, 8);
    ctx.lineTo(4, -6);
    ctx.stroke();
    ctx.fillStyle = '#dfe6f2';
    ctx.beginPath();
    ctx.arc(6, -7, 5.5, 0.4, Math.PI * 1.9);
    ctx.fill();
  }
  ctx.restore();
}

export function drawToasts(ctx, ui, t) {
  if (!ui.toasts || ui.toasts.length === 0) return;
  const items = ui.toasts.slice(-3);
  ctx.save();
  items.forEach((toast, i) => {
    const age = t - toast.t0;
    const fade = Math.min(1, Math.max(0, (toast.life - age) / 0.5));
    const fromBottom = items.length - 1 - i;
    ctx.globalAlpha = fade;
    const w = Math.min(440, 28 + toast.text.length * 8);
    const x = 470 - w / 2;
    const y = (ui.drawer ? 466 : 604) - fromBottom * 34;
    ctx.fillStyle = 'rgba(6,10,26,0.9)';
    roundRect(ctx, x, y, w, 28, 14);
    ctx.fill();
    ctx.strokeStyle = toast.gold ? 'rgba(255,207,107,0.6)' : 'rgba(120,130,175,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    text(ctx, toast.text, x + w / 2, y + 19, 15, toast.gold ? PAL.gold : PAL.cream, { weight: 700, align: 'center' });
  });
  ctx.restore();
}

/** Wrap a paragraph to a pixel width, at most maxLines, ellipsis if cut. */
export function wrap(ctx, str, x, y, maxW, size, colour, maxLines = 2, weight = 600) {
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (fittedWidth(ctx, test, size, weight) > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines) shown[maxLines - 1] = `${shown[maxLines - 1].slice(0, -1)}…`;
  shown.forEach((l, i) => text(ctx, l, x, y + i * (size + 3), size, colour, { weight }));
  return y + shown.length * (size + 3);
}

function fittedWidth(ctx, str, size, weight) {
  ctx.save();
  ctx.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

