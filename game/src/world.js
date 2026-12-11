// The farm itself: where the plots, orchard ranks, pond, lantern path and
// buildings sit. The renderer, the hit-tests and the walk-to checks all read
// these rectangles so nothing drifts out of place.

import { FIELD, ORCHARD, VIEW, W } from './config.js';

export const FARM = {
  skyBottom: 176,
  pathY: 508,
  walk: { x0: 24, x1: W - 24, y0: 196, y1: 632 },
};

export const BUILDINGS = [
  { id: 'barn', name: 'Barn', x: 24, y: 516, w: 158, h: 112, hit: { x: 24, y: 500, w: 158, h: 130 } },
  { id: 'board', name: 'Order Board', x: 196, y: 528, w: 84, h: 100, hit: { x: 190, y: 504, w: 96, h: 130 } },
  { id: 'cart', name: 'Night Seed Cart', x: 292, y: 520, w: 118, h: 108, hit: { x: 286, y: 500, w: 130, h: 134 } },
  { id: 'stall', name: 'Market Stall', x: 420, y: 520, w: 118, h: 108, hit: { x: 414, y: 500, w: 130, h: 134 } },
  { id: 'roost', name: 'Owl Roost', x: 700, y: 512, w: 86, h: 114, hit: { x: 694, y: 500, w: 98, h: 136 } },
  { id: 'tent', name: 'Moonmoth Tent', x: 802, y: 514, w: 128, h: 112, hit: { x: 796, y: 500, w: 140, h: 136 } },
];

// Three hives sit together along the path; each is its own little box.
export const HIVES = [
  { id: 'hive0', x: 556, y: 534, w: 46, h: 50 },
  { id: 'hive1', x: 612, y: 534, w: 46, h: 50 },
  { id: 'hive2', x: 668, y: 534, w: 46, h: 50 },
];

export const POND = { x: 838, y: 206, w: 92, h: 116 };

// Lanterns line the path and the walkway between orchard and field.
export const LANTERNS = [
  [36, 502], [126, 502], [216, 502], [306, 502], [396, 502], [486, 502],
  [576, 502], [666, 502], [756, 502], [846, 502], [912, 502],
  [444, 300], [444, 214], [444, 386],
  [70, 640], [330, 640], [600, 640], [870, 640],
];

/** The orchard rows: bought with gold and level, each with three trees. */
export const ROWS = [
  { index: 0, cost: 0, level: 1, name: 'Row I — Plum Walk' },
  { index: 1, cost: 0, level: 1, name: 'Row II — Pear Walk' },
  { index: 2, cost: 900, level: 3, name: 'Row III — Apple Walk' },
  { index: 3, cost: 1600, level: 4, name: 'Row IV — Lantern Row' },
];

export const TREE_FRUIT_BY_ROW = ['lanternplum', 'starpear', 'moonapple', 'moonapple'];

/** Screen rect of a field plot. */
export function tileRect(col, row) {
  return {
    x: FIELD.x + col * FIELD.tile,
    y: FIELD.y + row * FIELD.tile,
    w: FIELD.tile,
    h: FIELD.tile,
  };
}

/** The field plot index under a point, or -1. */
export function fieldIndexAt(x, y) {
  const col = Math.floor((x - FIELD.x) / FIELD.tile);
  const row = Math.floor((y - FIELD.y) / FIELD.tile);
  if (col < 0 || col >= FIELD.cols || row < 0 || row >= FIELD.rows) return -1;
  return row * FIELD.cols + col;
}

/** Centre of a field plot. */
export function tileCentre(index) {
  const col = index % FIELD.cols;
  const row = Math.floor(index / FIELD.cols);
  return { x: FIELD.x + col * FIELD.tile + FIELD.tile / 2, y: FIELD.y + row * FIELD.tile + FIELD.tile / 2 };
}

/** Tree geometry: the canopy centre and the trunk base. */
export function treePos(row, col) {
  const x = ORCHARD.x + col * ORCHARD.treeGap + 20;
  const y = ORCHARD.rowY0 + row * ORCHARD.rowGap + 34;
  return { x, y, canopyY: y - 44, r: 34 };
}

/** The tree under a point, as {row,col} or null. */
export function treeAt(x, y) {
  for (let row = 0; row < ROWS.length; row++) {
    for (let col = 0; col < ORCHARD.trees; col++) {
      const p = treePos(row, col);
      if (Math.hypot(x - p.x, y - p.canopyY) < p.r + 6 || (Math.abs(x - p.x) < 16 && Math.abs(y - p.y) < 18)) {
        return { row, col, ...p };
      }
    }
  }
  return null;
}

export function buildingAt(x, y) {
  for (const b of BUILDINGS) {
    if (x >= b.hit.x && x < b.hit.x + b.hit.w && y >= b.hit.y && y < b.hit.y + b.hit.h) return b;
  }
  for (let i = 0; i < HIVES.length; i++) {
    const h = HIVES[i];
    if (x >= h.x - 8 && x < h.x + h.w + 8 && y >= h.y - 14 && y < h.y + h.h) return { id: `hive${i}`, name: 'Beehive', hive: i };
  }
  return null;
}

/** Inside the painted field of view? Keeps clicks off the sky and the HUD. */
export function inView(x, y) {
  return x >= VIEW.x && x < VIEW.x + VIEW.w && y >= VIEW.y && y < VIEW.y + VIEW.h;
}
