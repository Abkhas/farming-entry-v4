// MOONFIELD — screen layout, balance constants and the night palette.
// Everything here is plain numbers and colour strings so the renderer and the
// simulation agree on one source of truth.

export const W = 1280;
export const H = 720;

export const HUD_H = 76;
export const SIDEBAR_X = 944;
export const SIDEBAR_W = W - SIDEBAR_X;
export const VIEW = { x: 0, y: HUD_H, w: SIDEBAR_X, h: H - HUD_H };

// The crop field: six columns by five rows of tilled plots.
export const FIELD = { cols: 6, rows: 5, tile: 58, x: 468, y: 206 };

// Where the orchard ranks sit (row index -> top of the tree line).
export const ORCHARD = { x: 62, rowGap: 74, rowY0: 196, trees: 3, treeGap: 104 };

export const WORLD = { w: SIDEBAR_X, h: H - HUD_H };

export const CLOCK = {
  start: 18 * 60,     // 18:00 — lanterns lit, the night market open
  night: 18 * 60,     // the hour prices pick up
  close: 26 * 60,     // 02:00 — the night ends on its own
  minutesPerSecond: 2.4,
};

export const ENERGY = {
  max: 100,
  till: 2,
  water: 1,
  plant: 1,
  harvest: 1,
  tree: 2,
  fish: 4,
};

export const START = { coins: 240, energy: 100, day: 1 };

export const PAL = {
  skyTop: '#070b24',
  skyMid: '#101741',
  skyLow: '#222a5c',
  hillFar: '#161d44',
  hillNear: '#101736',
  moon: '#fff3cf',
  moonGlow: '#ffe9b0',
  star: '#e8eeff',

  grass: '#152a2c',
  grassDark: '#0f2024',
  grassLight: '#1d3838',
  soil: '#2a1d18',
  soilTilled: '#3d2a20',
  soilWet: '#241813',
  stone: '#2c3049',
  fence: '#2a2438',

  gold: '#ffd27a',
  amber: '#ffb347',
  lantern: '#ffcf6b',
  cream: '#f6ead2',
  text: '#e9e3d0',
  dim: '#9aa0bf',
  panel: 'rgba(10,14,38,0.9)',
  panelSoft: 'rgba(13,18,48,0.78)',
  border: '#39406b',
  borderLit: '#5b5f96',
  good: '#8ef0b0',
  bad: '#ff8b8b',
  water: '#213a63',
  waterLit: '#3d68a8',
};

export const CROP_TILE = FIELD.tile;
