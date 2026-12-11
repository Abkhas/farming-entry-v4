// MOONFIELD — a night orchard under a full moon. This file wires the pieces
// together: one state object, one canvas, one render loop, and the click and
// key handlers that turn real input into farm work.

import { H, W } from './config.js';
import { createState } from './state.js';
import { makeOrders } from './orders.js';
import { drawWorld } from './render.js';
import { DRAWER, drawDrawer } from './panels.js';
import { drawHUD, drawToasts } from './hud.js';
import { beginUI, hitAt } from './ui.js';
import { createCamera, setDrawerLift, toWorld, updateCamera, zoomBy } from './camera.js';
import { harvestTree, selectTool, sellEverything, sellStock, useOnTile } from './actions.js';
import { endNight, tick } from './daycycle.js';
import { loadGame, saveGame } from './save.js';
import { BUILDINGS, FARM, HIVES, fieldIndexAt, tileCentre, treePos } from './world.js';
import { play, soundFor } from './audio.js';
import { createInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });

const state = loadGame() ?? createState(20261211);
if (state.orders.length === 0) state.orders = makeOrders(state, state.day);

const cam = createCamera();

const player = {
  x: 702,
  y: 470,
  facing: 1,
  moving: false,
  targetX: 702,
  targetY: 470,
};

const ui = {
  drawer: null,
  hover: null,
  hoverPlot: null,
  selectedPlot: null,
  mouse: { x: -1, y: -1 },
  hits: [],
  toasts: [],

  toast(text, kind = 'plain') {
    if (!text) return;
    const last = this.toasts[this.toasts.length - 1];
    if (last && last.text === text) {
      last.t0 = performance.now() / 1000;
      return;
    }
    this.toasts.push({ text, t0: performance.now() / 1000, life: 2.6, gold: kind === 'gold' });
    if (this.toasts.length > 3) this.toasts.shift();
  },

  openDrawer(id) {
    const next = this.drawer === id ? null : id;
    if (next === this.drawer) return;
    this.drawer = next;
    setDrawerLift(cam, Boolean(next));
    play(next ? 'sow' : 'click');
  },

  selectSlot(i) {
    selectTool(state, i);
    play('click');
  },

  sellOne(id) {
    const result = sellStock(state, id, 1);
    play(soundFor(result));
    if (result.gold) ui.toast(`+${result.gold}g`, 'gold');
  },

  sellAll() {
    const result = sellEverything(state);
    ui.toast(result.msg, result.ok ? 'gold' : 'bad');
    play(soundFor(result));
  },
};

const BUILDING_TABS = { barn: 'shop', board: 'orders', cart: 'seeds', stall: 'market', roost: 'shop', tent: 'shop' };

const keys = new Set();

function report(result) {
  if (!result) return;
  if (result.msg && !result.quiet) ui.toast(result.msg, result.ok ? (result.gold ? 'gold' : 'plain') : 'bad');
  if (result.msg) play(soundFor(result));
}

function walkTo(x, y) {
  player.targetX = Math.max(FARM.walk.x0, Math.min(FARM.walk.x1, x));
  player.targetY = Math.max(FARM.walk.y0, Math.min(FARM.walk.y1, y));
  player.facing = player.targetX >= player.x ? 1 : -1;
}

function nearestBuilding() {
  let best = null;
  let bestD = 150;
  for (const b of BUILDINGS) {
    const cx = b.hit.x + b.hit.w / 2;
    const cy = b.hit.y + b.hit.h / 2;
    const d = Math.hypot(cx - player.x, cy - player.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function sleep() {
  const notes = endNight(state);
  saveGame(state);
  ui.toast(`Night ${state.day} · ${notes[0] ?? 'a new night'}`, 'plain');
  play('sleep');
  for (const note of notes.slice(1, 3)) ui.toast(note, 'plain');
}

function onDown(x, y) {
  play('click');
  const hit = hitAt(ui, x, y);
  if (hit?.action) {
    hit.action();
    return;
  }
  if (y >= DRAWER.y) return;

  const world = toWorld(cam, x, y);

  const plot = fieldIndexAt(world.x, world.y);
  if (plot >= 0) {
    ui.selectedPlot = plot;
    const c = tileCentre(plot);
    walkTo(c.x, c.y + 26);
    report(useOnTile(state, plot));
    return;
  }

  for (const row of state.orchard) {
    if (!row.unlocked) continue;
    for (const tree of row.trees) {
      const pos = treePos(row.row, tree.col);
      if (Math.hypot(pos.x - world.x, pos.canopyY - world.y) < 40) {
        walkTo(pos.x, pos.y + 4);
        report(harvestTree(state, row.row, tree.col));
        return;
      }
    }
  }

  for (const b of BUILDINGS) {
    const h = b.hit;
    if (world.x >= h.x && world.x < h.x + h.w && world.y >= h.y && world.y < h.y + h.h) {
      walkTo(h.x + h.w / 2, h.y + h.h - 10);
      const tab = BUILDING_TABS[b.id];
      if (tab) ui.openDrawer(tab);
      return;
    }
  }

  for (const hive of HIVES) {
    if (world.x >= hive.x && world.x < hive.x + hive.w && world.y >= hive.y && world.y < hive.y + hive.h) {
      ui.toast(state.animals.hives > 0 ? `${state.animals.hives} hive${state.animals.hives === 1 ? '' : 's'} humming · honey at dawn` : 'Empty hive stand — buy a hive in the workshop (U)', 'plain');
      return;
    }
  }

  walkTo(world.x, world.y);
}

function onKeyDown(key) {
  const k = key.toLowerCase();
  if (ui.drawer) {
    if (key === 'Escape') {
      ui.openDrawer(null);
      return true;
    }
    if (k === 'm') return ui.openDrawer('seeds'), true;
    if (k === 'k') return ui.openDrawer('market'), true;
    if (k === 'u') return ui.openDrawer('shop'), true;
    if (k === 'o') return ui.openDrawer('orders'), true;
    if (k === 'r') return ui.openDrawer('report'), true;
  }
  if (key === 'Escape') {
    ui.openDrawer(null);
    return true;
  }
  if (k === 'm') return ui.openDrawer('seeds'), true;
  if (k === 'k') return ui.openDrawer('market'), true;
  if (k === 'u') return ui.openDrawer('shop'), true;
  if (k === 'o') return ui.openDrawer('orders'), true;
  if (k === 'r') return ui.openDrawer('report'), true;
  if (k === 'n') {
    sleep();
    return true;
  }
  if (k === 'e') {
    const b = nearestBuilding();
    const tab = b && BUILDING_TABS[b.id];
    if (tab) ui.openDrawer(tab);
    return true;
  }
  if (/^[1-7]$/.test(key)) {
    ui.selectSlot(Number(key) - 1);
    return true;
  }
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
    keys.add(k);
    return true;
  }
  return false;
}

function onKeyUp(key) {
  keys.delete(key.toLowerCase());
}

createInput(canvas, {
  onMove(x, y) {
    ui.mouse.x = x;
    ui.mouse.y = y;
    const world = toWorld(cam, x, y);
    const plot = ui.drawer ? -1 : fieldIndexAt(world.x, world.y);
    ui.hoverPlot = plot >= 0 ? plot : null;
  },
  onLeave() {
    ui.mouse.x = -1;
    ui.mouse.y = -1;
    ui.hoverPlot = null;
  },
  onDown,
  onWheel(dir) {
    zoomBy(cam, dir * 0.06);
  },
  onKeyDown,
  onKeyUp,
  onBlur() {
    keys.clear();
  },
});

let last = performance.now();
let saveTimer = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  const speed = 210;
  let vx = 0;
  let vy = 0;
  if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
  if (keys.has('d') || keys.has('arrowright')) vx += 1;
  if (keys.has('w') || keys.has('arrowup')) vy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) vy += 1;
  if (vx || vy) {
    const len = Math.hypot(vx, vy) || 1;
    player.x = Math.max(FARM.walk.x0, Math.min(FARM.walk.x1, player.x + (vx / len) * speed * dt));
    player.y = Math.max(FARM.walk.y0, Math.min(FARM.walk.y1, player.y + (vy / len) * speed * dt));
    player.targetX = player.x;
    player.targetY = player.y;
    player.facing = vx > 0 ? 1 : vx < 0 ? -1 : player.facing;
    player.moving = true;
  } else {
    const dx = player.targetX - player.x;
    const dy = player.targetY - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 2) {
      const step = Math.min(d, speed * dt);
      player.x += (dx / d) * step;
      player.y += (dy / d) * step;
      player.moving = true;
    } else {
      player.moving = false;
    }
  }

  const ended = tick(state, dt, Boolean(ui.drawer));
  if (ended) {
    ui.toast(`Dawn: night ${state.day} begins`, 'plain');
    saveGame(state);
  }

  updateCamera(cam, dt);

  beginUI(ui);
  ui.hover = ui.mouse.x >= 0 ? hitAt(ui, ui.mouse.x, ui.mouse.y)?.id ?? null : null;

  ctx.fillStyle = '#05081a';
  ctx.fillRect(0, 0, W, H);

  drawWorld(ctx, state, player, ui, cam, t);
  drawDrawer(ctx, state, ui, t);
  drawHUD(ctx, state, ui, t);
  drawToasts(ctx, ui, t);

  saveTimer += dt;
  if (saveTimer > 8) {
    saveTimer = 0;
    saveGame(state);
  }

  requestAnimationFrame(frame);
}

window.MOONFIELD = { state, ui, player, cam };
requestAnimationFrame(frame);
