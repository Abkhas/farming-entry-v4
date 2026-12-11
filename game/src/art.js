// MOONFIELD's painter: every sprite on the farm is drawn from primitives — the
// sky, the moon, the orchard, the crops, the lanterns and the night market. No
// images are loaded; the whole picture is generated from the palette and a
// fixed seed so two runs look identical.

import { PAL } from './config.js';
import { FIELD, ORCHARD } from './config.js';
import { ALL_CROPS, growthOf, isRipe, stageOf } from './crops.js';
import { BUILDINGS, FARM, HIVES, LANTERNS, POND, ROWS, tileRect, treePos } from './world.js';
import { clamp, hexA, rand01, roundRect, TAU } from './util.js';

const VIEW_W = 944;
const VIEW_H = 644;
const SEED = 4242;

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function glow(ctx, x, y, r, colour, alpha = 0.5) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexA(colour, alpha));
  g.addColorStop(0.55, hexA(colour, alpha * 0.35));
  g.addColorStop(1, hexA(colour, 0));
  ctx.fillStyle = g;
  circle(ctx, x, y, r);
}

// --- sky -------------------------------------------------------------------

const STARS = Array.from({ length: 120 }, (_, i) => ({
  x: rand01(SEED, i, 'sx') * VIEW_W,
  y: rand01(SEED, i, 'sy') * 210,
  r: 0.5 + rand01(SEED, i, 'sr') * 1.3,
  phase: rand01(SEED, i, 'sp') * TAU,
  speed: 0.6 + rand01(SEED, i, 'ss') * 1.4,
}));

/** 0 at 17:00, 1 once it is properly dark. */
export function nightMix(time) {
  return clamp((time - 17 * 60 - 20) / 80, 0, 1);
}

export function drawSky(ctx, state, t) {
  const night = nightMix(state.time);
  const g = ctx.createLinearGradient(0, 0, 0, FARM.skyBottom + 40);
  g.addColorStop(0, '#060a20');
  g.addColorStop(0.45, '#0c1236');
  g.addColorStop(0.78, '#1b2350');
  g.addColorStop(1, night > 0.6 ? '#232c5e' : '#5a3f66');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, FARM.skyBottom + 42);

  for (const s of STARS) {
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * s.speed * 0.8 + s.phase));
    ctx.globalAlpha = tw * (0.35 + night * 0.65);
    ctx.fillStyle = PAL.star;
    circle(ctx, s.x, s.y, s.r);
  }
  ctx.globalAlpha = 1;

  // A warm line of dusk left over the horizon just after the lamps go up.
  if (night < 0.95) {
    const warm = (1 - night) * 0.5;
    const hg = ctx.createLinearGradient(0, 130, 0, 210);
    hg.addColorStop(0, 'rgba(255,150,90,0)');
    hg.addColorStop(1, `rgba(255,142,90,${warm * 0.5})`);
    ctx.fillStyle = hg;
    ctx.fillRect(0, 130, VIEW_W, 90);
  }

  drawHills(ctx);
  drawMoon(ctx, state, t);
}

function drawHills(ctx) {
  ctx.fillStyle = '#131a40';
  ctx.beginPath();
  ctx.moveTo(0, 172);
  ctx.quadraticCurveTo(150, 118, 300, 158);
  ctx.quadraticCurveTo(430, 190, 560, 148);
  ctx.quadraticCurveTo(700, 108, 944, 164);
  ctx.lineTo(944, 200);
  ctx.lineTo(0, 200);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0d1330';
  ctx.beginPath();
  ctx.moveTo(0, 196);
  ctx.quadraticCurveTo(180, 162, 380, 186);
  ctx.quadraticCurveTo(620, 212, 944, 182);
  ctx.lineTo(944, 226);
  ctx.lineTo(0, 226);
  ctx.closePath();
  ctx.fill();

  // pine silhouettes on the ridge
  for (let i = 0; i < 34; i++) {
    const x = rand01(SEED, i, 'px') * 944;
    const y = 176 + rand01(SEED, i, 'py') * 22;
    const h = 16 + rand01(SEED, i, 'ph') * 26;
    ctx.fillStyle = '#0a0f28';
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + h * 0.28, y);
    ctx.lineTo(x - h * 0.28, y);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawMoon(ctx, state, t) {
  const cx = 806;
  const cy = 92;
  const r = 44;
  const phase = state.moon?.id ?? 'full';

  ctx.save();
  glow(ctx, cx, cy, 150, PAL.moonGlow, 0.16);
  glow(ctx, cx, cy, 84, PAL.moonGlow, 0.22);

  const disc = ctx.createRadialGradient(cx - 12, cy - 16, 6, cx, cy, r);
  disc.addColorStop(0, '#fffaf0');
  disc.addColorStop(0.7, '#f6e7bd');
  disc.addColorStop(1, '#e6d09a');
  ctx.fillStyle = disc;
  circle(ctx, cx, cy, r);

  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#b39c6b';
  circle(ctx, cx - 12, cy - 8, 9);
  circle(ctx, cx + 14, cy + 12, 6);
  circle(ctx, cx + 4, cy - 22, 4.5);
  ctx.globalAlpha = 1;

  // shade the disc to the phase with the night sky itself, so the bite reads
  // as shadow instead of a hole in the canvas
  if (phase !== 'full') {
    const cut = { new: 0.95, waxing: 0.62, waning: 0.62 }[phase] ?? 0.5;
    const shift = phase === 'waxing' ? r * 0.62 : phase === 'waning' ? -r * 0.62 : 0;
    const night = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    night.addColorStop(0, '#0a1030');
    night.addColorStop(1, '#0d1638');
    ctx.beginPath();
    circle(ctx, cx, cy, r);
    ctx.clip();
    ctx.fillStyle = night;
    ctx.beginPath();
    ctx.ellipse(cx + shift, cy, r * cut, r, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// --- ground ----------------------------------------------------------------

const TUFTS = Array.from({ length: 340 }, (_, i) => ({
  x: rand01(SEED, i, 'gx') * 944,
  y: 178 + rand01(SEED, i, 'gy') * 456,
  h: 3 + rand01(SEED, i, 'gh') * 6,
  tilt: (rand01(SEED, i, 'gt') - 0.5) * 4,
  tint: rand01(SEED, i, 'gc'),
}));

const STONES = Array.from({ length: 74 }, (_, i) => ({
  x: rand01(SEED, i, 'stx') * 944,
  y: 500 + rand01(SEED, i, 'sty') * 34,
  w: 8 + rand01(SEED, i, 'stw') * 16,
  h: 4 + rand01(SEED, i, 'sth') * 5,
}));

export function drawGround(ctx) {
  const g = ctx.createLinearGradient(0, 176, 0, VIEW_H);
  g.addColorStop(0, '#16292c');
  g.addColorStop(0.5, '#132629');
  g.addColorStop(1, '#0d1c21');
  ctx.fillStyle = g;
  ctx.fillRect(0, 176, VIEW_W, VIEW_H - 176);

  for (const t of TUFTS) {
    ctx.strokeStyle = t.tint > 0.6 ? '#1f3b3d' : t.tint > 0.3 ? '#193233' : '#12282b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x + t.tilt, t.y - t.h);
    ctx.stroke();
  }

  // stone path across the farm and up the walkway to the field
  ctx.fillStyle = 'rgba(58,62,92,0.34)';
  roundRect(ctx, 0, 494, 944, 46, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(58,62,92,0.30)';
  roundRect(ctx, 392, 190, 62, 312, 6);
  ctx.fill();
  for (const s of STONES) {
    ctx.fillStyle = 'rgba(120,128,166,0.16)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.w, s.h, 0, 0, TAU);
    ctx.fill();
  }

  drawFence(ctx);
}

function drawFence(ctx) {
  ctx.strokeStyle = '#241f36';
  ctx.lineWidth = 3;
  for (let x = 8; x < 940; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, 636);
    ctx.lineTo(x, 660);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 642);
  ctx.lineTo(944, 642);
  ctx.moveTo(0, 652);
  ctx.lineTo(944, 652);
  ctx.stroke();
}

// --- crops -----------------------------------------------------------------

/** One crop, drawn as an icon: used on the plots, in the satchel and the shop. */
export function drawCropIcon(ctx, x, y, size, cropId, stage = 3) {
  const crop = ALL_CROPS[cropId];
  if (!crop) return;
  const s = size / 24;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  if (stage <= 1) {
    // A bushy sprout: a fan of small leaves over a soil mound, so the field
    // reads as growing plants instead of bare twigs at tile size.
    ctx.fillStyle = 'rgba(22,32,26,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 7.5, 7.5, 2.6, 0, 0, TAU);
    ctx.fill();
    const grow = stage === 0 ? 0.62 : 1;
    ctx.strokeStyle = '#3f7a52';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.lineTo(0, -6 * grow);
    ctx.stroke();
    const leafR = (stage === 0 ? 2.6 : 3.5);
    const spots = stage === 0
      ? [[-2.4, 1.5], [2.4, 0.4], [0, -4.4]]
      : [[-4.6, 2.2], [4.6, 1.2], [-3.4, -2.6], [3.4, -3.4], [0, -7.6], [0, 0.6]];
    ctx.fillStyle = stage === 0 ? '#3d8a55' : '#58a86a';
    for (const [x, y] of spots) {
      ctx.beginPath();
      ctx.arc(x, y, leafR * (stage === 0 ? 1 : 1 - Math.abs(x) * 0.03), 0, TAU);
      ctx.fill();
    }
    // A hint of the crop's own colour so the field does not look uniform.
    ctx.fillStyle = hexA(crop.color, 0.42);
    ctx.beginPath();
    ctx.arc(0, stage === 0 ? -4.4 : -7.6, leafR * 0.9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = stage === 0 ? 'rgba(120,200,150,0.35)' : 'rgba(150,225,170,0.4)';
    ctx.beginPath();
    ctx.arc(-1.4 * (stage === 0 ? 0.6 : 1), (stage === 0 ? -1.4 : -5.2), leafR * 0.62, 0, TAU);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (crop.shape === 'jar') {
    ctx.fillStyle = '#c8a06a';
    roundRect(ctx, -6, -4, 12, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#8a6a44';
    roundRect(ctx, -7, -7, 14, 4, 2);
    ctx.fill();
    ctx.fillStyle = crop.color;
    roundRect(ctx, -4.5, -1, 9, 7, 2);
    ctx.fill();
    glow(ctx, 0, 2, 15, crop.color, 0.5);
  } else if (crop.shape === 'spool') {
    ctx.fillStyle = '#6a5a7a';
    roundRect(ctx, -6, -7, 12, 3, 1.5);
    ctx.fill();
    roundRect(ctx, -6, 4, 12, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = crop.color;
    roundRect(ctx, -5, -5, 10, 10, 3);
    ctx.fill();
    ctx.strokeStyle = crop.accent;
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-5, -3 + i * 3);
      ctx.lineTo(5, -3 + i * 3);
      ctx.stroke();
    }
    glow(ctx, 0, 0, 14, crop.color, 0.45);
  } else if (crop.shape === 'pod') {
    ctx.fillStyle = '#2f6a4a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.2, 9.5, 0.25, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = crop.color;
      circle(ctx, -1 + i * 0.6, -5 + i * 4.6, 2.2);
    }
    glow(ctx, 0, 0, 13, crop.color, 0.4);
  } else if (crop.shape === 'cap') {
    ctx.fillStyle = '#cfc3a6';
    roundRect(ctx, -2.4, 2, 4.8, 7.5, 2);
    ctx.fill();
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.ellipse(0, 1, 8.5, 6, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = crop.accent;
    circle(ctx, -3, -2.4, 1.4);
    circle(ctx, 2.6, -1.6, 1.1);
    glow(ctx, 0, 1, 16, crop.color, 0.45);
  } else if (crop.shape === 'clover') {
    ctx.fillStyle = crop.color;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 4 + 0.3);
      ctx.beginPath();
      ctx.ellipse(0, -5.4, 3.6, 5.2, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = crop.accent;
    circle(ctx, 0, 0, 1.8);
    glow(ctx, 0, 0, 15, crop.color, 0.5);
  } else if (crop.shape === 'bloom') {
    ctx.fillStyle = '#2f6a4a';
    ctx.fillRect(-0.9, 2, 1.8, 8);
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7;
      ctx.fillStyle = i % 2 ? crop.accent : crop.color;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 5.4, Math.sin(a) * 5.4 - 1, 3.6, 2.6, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#fff6c4';
    circle(ctx, 0, -1, 2.4);
    glow(ctx, 0, -1, 17, crop.color, 0.55);
  } else if (crop.shape === 'plum' || crop.shape === 'pear' || crop.shape === 'apple') {
    ctx.strokeStyle = '#3a5c40';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(0.5, -4);
    ctx.stroke();
    ctx.fillStyle = crop.color;
    if (crop.shape === 'pear') {
      ctx.beginPath();
      ctx.ellipse(0, 0.5, 6.4, 8.6, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, -6.4, 4.2, 4.6, 0, 0, TAU);
      ctx.fill();
    } else if (crop.shape === 'apple') {
      circle(ctx, 0, 0.5, 7.6);
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0.5, 5.4, 7.4, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = hexA(crop.accent, 0.6);
    circle(ctx, -2.6, -3.2, 2.4);
    glow(ctx, 0, 0, 18, crop.color, 0.4);
  }
  ctx.restore();
}

export function drawPlot(ctx, state, tile, t, ui, index) {
  const r = tileRect(tile.col, tile.row);
  const hovered = ui.hoverPlot === index;
  const selected = ui.selectedPlot === index;

  ctx.save();
  roundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 7);
  ctx.fillStyle = tile.tilled ? (tile.water ? '#1f1411' : '#38261d') : '#1d2a28';
  ctx.fill();
  if (tile.tilled) {
    ctx.strokeStyle = 'rgba(0,0,0,0.30)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(r.x + 6, r.y + (r.h / 3) * i + 2);
      ctx.lineTo(r.x + r.w - 6, r.y + (r.h / 3) * i + 2);
      ctx.stroke();
    }
    if (tile.water) {
      ctx.fillStyle = 'rgba(80,140,200,0.14)';
      roundRect(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 5);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = 'rgba(90,140,130,0.22)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, r.x + 5, r.y + 5, r.w - 10, r.h - 10, 5);
    ctx.stroke();
  }

  if (hovered || selected) {
    ctx.strokeStyle = selected ? PAL.gold : 'rgba(255,255,255,0.5)';
    ctx.lineWidth = selected ? 2.5 : 1.5;
    roundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 7);
    ctx.stroke();
  }

  if (tile.crop) {
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2 + 2;
    const stage = stageOf(tile);
    const crop = ALL_CROPS[tile.crop];
    const ripe = isRipe(tile);
    const bob = ripe ? Math.sin(t * 2 + tile.col + tile.row) * 1.4 : 0;
    if (ripe) {
      glow(ctx, cx, cy, 26, crop.color, 0.35);
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3 + tile.col * 2 + tile.row);
      ctx.strokeStyle = hexA(crop.color, 0.7);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 21, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const jitter = ((tile.col * 7 + tile.row * 13) % 5) - 2;
    const size = (stage === 0 ? 13 : stage === 1 ? 20 : 30) * (1 + jitter * 0.05);
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.rotate(jitter * 0.045);
    drawCropIcon(ctx, 0, 0, size, tile.crop, stage);
    ctx.restore();
    if (ripe) {
      ctx.fillStyle = '#fff4c8';
      circle(ctx, cx + 9, cy - 12 + bob, 2);
      circle(ctx, cx - 11, cy - 6 + bob, 1.4);
    }
    drawGrowthRing(ctx, cx, cy, tile, crop);
  }
  ctx.restore();
}

function drawGrowthRing(ctx, cx, cy, tile, crop) {
  if (isRipe(tile)) return;
  const frac = growthOf(tile);
  const w = 28;
  const x = cx - w / 2;
  const y = cy + 16;
  ctx.save();
  if (frac > 0.02) {
    ctx.fillStyle = hexA(crop.color, 0.62);
    roundRect(ctx, x, y, Math.max(3, w * frac), 3, 1.5);
    ctx.fill();
  }
  ctx.restore();
}

// --- orchard ---------------------------------------------------------------

export function drawOrchard(ctx, state, t) {
  for (let row = 0; row < ROWS.length; row++) {
    const info = state.orchard[row];
    for (let col = 0; col < 3; col++) {
      const p = treePos(row, col);
      if (!info?.unlocked) {
        drawLockedPlot(ctx, p.x, p.y);
        continue;
      }
      const tree = info.trees[col];
      const crop = ALL_CROPS[tree.fruit];
      const ripe = tree.progress >= crop.days;
      drawTree(ctx, p.x, p.y, tree.fruit, ripe, t, col, row);
    }
  }
}

function drawLockedPlot(ctx, x, y) {
  ctx.save();
  ctx.strokeStyle = 'rgba(120,130,170,0.22)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 42, 16, 0, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(120,130,170,0.30)';
  ctx.beginPath();
  ctx.arc(x, y - 34, 4, 0, TAU);
  ctx.fill();
  ctx.fillRect(x - 9, y - 30, 18, 13);
  ctx.strokeStyle = 'rgba(120,130,170,0.4)';
  ctx.strokeRect(x - 9, y - 30, 18, 13);
  ctx.restore();
}

export function drawTree(ctx, x, y, fruitId, ripe, t, col = 0, row = 0) {
  const crop = ALL_CROPS[fruitId];
  const sway = Math.sin(t * 0.7 + col * 1.7 + row) * 1.6;
  ctx.save();
  // trunk
  ctx.fillStyle = '#3a2a24';
  ctx.beginPath();
  ctx.moveTo(x - 4, y + 10);
  ctx.quadraticCurveTo(x - 2, y - 16, x - 3 + sway * 0.4, y - 34);
  ctx.lineTo(x + 4 + sway * 0.4, y - 34);
  ctx.quadraticCurveTo(x + 2, y - 14, x + 5, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a1e1a';
  ctx.beginPath();
  ctx.ellipse(x, y + 11, 16, 5, 0, 0, TAU);
  ctx.fill();

  // canopy
  const cx = x + sway;
  const cy = y - 46;
  const canopy = [
    [-22, 6, 22], [0, -12, 26], [22, 4, 21], [0, 12, 22], [-8, -2, 24],
  ];
  ctx.fillStyle = '#183630';
  for (const [dx, dy, r] of canopy) {
    circle(ctx, cx + dx, cy + dy, r);
  }
  ctx.fillStyle = '#1f4238';
  for (const [dx, dy, r] of canopy) {
    circle(ctx, cx + dx - 2, cy + dy - 3, r * 0.72);
  }
  ctx.strokeStyle = 'rgba(140,220,200,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx - 4, cy - 4, 27, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();

  // fruit
  const spots = [[-20, 6], [-6, -8], [10, -4], [20, 8], [-2, 12], [12, 14], [-14, -6]];
  for (let i = 0; i < spots.length; i++) {
    const [dx, dy] = spots[i];
    if (!ripe && i % 2 === 1) continue;
    const r = ripe ? 4.4 : 2.4;
    const flicker = ripe ? 0.75 + 0.25 * Math.sin(t * 3 + i + col) : 0.5;
    ctx.globalAlpha = flicker;
    glow(ctx, cx + dx, cy + dy, r * 3.4, crop.color, ripe ? 0.5 : 0.16);
    ctx.fillStyle = ripe ? crop.color : hexA(crop.color, 0.55);
    circle(ctx, cx + dx, cy + dy, r);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawLockedRowSign(ctx, row, state) {
  const y = ORCHARD.rowY0 + row * ORCHARD.rowGap + 46;
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,38,0.75)';
  roundRect(ctx, 34, y - 16, 150, 22, 6);
  ctx.fill();
  ctx.restore();
}

// --- lanterns, pond, fireflies --------------------------------------------

export function drawLantern(ctx, x, y, t, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#2a2440';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -34);
  ctx.stroke();
  ctx.fillStyle = '#2a2440';
  roundRect(ctx, -7, -44, 14, 12, 3);
  ctx.fill();

  const flick = 0.78 + 0.22 * Math.sin(t * 4 + x * 0.13);
  ctx.globalAlpha = 0.35 * flick;
  glow(ctx, 0, -38, 52, PAL.lantern, 0.55);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffe6a4';
  roundRect(ctx, -5.5, -42.5, 11, 9, 3);
  ctx.fill();
  ctx.globalAlpha = flick;
  ctx.fillStyle = '#fff6cf';
  roundRect(ctx, -3.5, -40.5, 7, 5, 2);
  ctx.fill();
  ctx.restore();
}

export function drawPond(ctx, state, t) {
  const { x, y, w, h } = POND;
  ctx.save();
  ctx.fillStyle = '#0e1a33';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,180,230,0.30)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h / 2, w / 2 - 4, h / 2 - 4, 0, 0, TAU);
  ctx.clip();
  ctx.globalAlpha = 0.5;
  glow(ctx, x + w / 2 + 6, y + 32, 46, PAL.moonGlow, 0.45);
  ctx.globalAlpha = 1;
  for (let i = 0; i < 5; i++) {
    const ly = y + 34 + i * 12;
    const off = Math.sin(t * 1.1 + i) * 5;
    ctx.strokeStyle = `rgba(255,240,200,${0.30 - i * 0.04})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 18 + off, ly);
    ctx.lineTo(x + w - 18 + off * 0.5, ly);
    ctx.stroke();
  }
  ctx.restore();

  // reeds
  ctx.strokeStyle = '#254a44';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const rx = x - 2 + i * 5 + rand01(SEED, i, 'reed') * 4;
    const rh = 14 + rand01(SEED, i, 'reedh') * 14;
    ctx.beginPath();
    ctx.moveTo(rx, y + h - 12);
    ctx.quadraticCurveTo(rx - 3, y + h - 12 - rh * 0.6, rx + Math.sin(t + i) * 2, y + h - 12 - rh);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawFireflies(ctx, state, t) {
  const count = 30;
  for (let i = 0; i < count; i++) {
    const bx = 30 + rand01(SEED, i, 'ffx') * 880;
    const by = 200 + rand01(SEED, i, 'ffy') * 420;
    const x = bx + Math.sin(t * 0.5 + i * 1.3) * 26;
    const y = by + Math.cos(t * 0.4 + i * 0.9) * 16;
    const a = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.3 + i * 2.1));
    ctx.globalAlpha = a;
    glow(ctx, x, y, 11, '#ffe08a', 0.55);
    ctx.fillStyle = '#fff2bf';
    circle(ctx, x, y, 1.5);
  }
  ctx.globalAlpha = 1;
}

// --- animals & buildings ---------------------------------------------------

export function drawHive(ctx, hive, t, active = true) {
  const { x, y, w, h } = hive;
  ctx.save();
  ctx.fillStyle = '#3a2a1e';
  roundRect(ctx, x, y + 6, w, h - 6, 4);
  ctx.fill();
  ctx.fillStyle = '#4a3624';
  roundRect(ctx, x + 3, y, w - 6, 10, 3);
  ctx.fill();
  ctx.strokeStyle = '#2a1d14';
  ctx.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 8 + i * 13);
    ctx.lineTo(x + w - 2, y + 8 + i * 13);
    ctx.stroke();
  }
  if (active) {
    const flick = 0.7 + 0.3 * Math.sin(t * 3 + x);
    ctx.globalAlpha = 0.6 * flick;
    glow(ctx, x + w / 2, y + h * 0.72, 26, '#ffc96b', 0.6);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffd88a';
    roundRect(ctx, x + w / 2 - 4, y + h * 0.66, 8, 6, 3);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = t * 2.2 + i * 2.1 + x * 0.1;
      ctx.fillStyle = '#ffe6a4';
      circle(ctx, x + w / 2 + Math.cos(a) * 13, y + h * 0.6 + Math.sin(a) * 9, 1.4);
    }
  } else {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#111a2c';
    roundRect(ctx, x + w / 2 - 4, y + h * 0.66, 8, 6, 3);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawOwl(ctx, x, y, t, i = 0) {
  const bob = Math.sin(t * 0.9 + i) * 1.2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = '#4a4260';
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 12, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -11, 7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3a3350';
  ctx.beginPath();
  ctx.moveTo(-7, -14);
  ctx.lineTo(-2, -20);
  ctx.lineTo(-1, -13);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(7, -14);
  ctx.lineTo(2, -20);
  ctx.lineTo(1, -13);
  ctx.closePath();
  ctx.fill();
  const blink = Math.sin(t * 1.6 + i * 3) > -0.85;
  if (blink) {
    ctx.fillStyle = '#ffcf6b';
    circle(ctx, -3, -11, 2.1);
    circle(ctx, 3, -11, 2.1);
    ctx.fillStyle = '#20182a';
    circle(ctx, -3, -11, 0.9);
    circle(ctx, 3, -11, 0.9);
  }
  ctx.restore();
}

export function drawBuildings(ctx, state, t) {
  const night = nightMix(state.time);
  for (const b of BUILDINGS) {
    if (b.id === 'barn') drawBarn(ctx, b, t, night);
    if (b.id === 'board') drawBoard(ctx, b, t);
    if (b.id === 'cart') drawCart(ctx, b, t, night);
    if (b.id === 'stall') drawStall(ctx, b, t, night);
    if (b.id === 'roost') drawRoost(ctx, b, t, state.animals.owls);
    if (b.id === 'tent') drawTent(ctx, b, t, state.animals.moths);
  }
  HIVES.forEach((hive, i) => drawHive(ctx, hive, t, i < state.animals.hives));
}

function warmWindow(ctx, x, y, w, h, night, alpha = 1) {
  ctx.globalAlpha = 0.25 + night * 0.75;
  glow(ctx, x + w / 2, y + h / 2, w * 2.2, '#ffbf5f', 0.5 * alpha);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffcf82';
  roundRect(ctx, x, y, w, h, 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2a22';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();
}

function drawBarn(ctx, b, t, night) {
  ctx.save();
  ctx.fillStyle = '#4a2228';
  roundRect(ctx, b.x, b.y + 28, b.w, 84, 3);
  ctx.fill();
  ctx.fillStyle = '#5c2a30';
  ctx.beginPath();
  ctx.moveTo(b.x - 8, b.y + 32);
  ctx.lineTo(b.x + b.w / 2, b.y - 4);
  ctx.lineTo(b.x + b.w + 8, b.y + 32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#33161b';
  ctx.beginPath();
  ctx.moveTo(b.x + 4, b.y + 30);
  ctx.lineTo(b.x + b.w / 2, b.y + 2);
  ctx.lineTo(b.x + b.w - 4, b.y + 30);
  ctx.closePath();
  ctx.fill();
  // door
  ctx.fillStyle = '#2a1216';
  roundRect(ctx, b.x + b.w / 2 - 22, b.y + 62, 44, 50, 2);
  ctx.fill();
  ctx.strokeStyle = '#6b3438';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(b.x + b.w / 2 - 22, b.y + 62);
  ctx.lineTo(b.x + b.w / 2 + 22, b.y + 112);
  ctx.moveTo(b.x + b.w / 2 + 22, b.y + 62);
  ctx.lineTo(b.x + b.w / 2 - 22, b.y + 112);
  ctx.stroke();
  warmWindow(ctx, b.x + 14, b.y + 48, 22, 20, night);
  warmWindow(ctx, b.x + b.w - 36, b.y + 48, 22, 20, night);
  // rooster weather vane
  ctx.strokeStyle = '#2a2440';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(b.x + b.w / 2, b.y + 4);
  ctx.lineTo(b.x + b.w / 2, b.y - 14);
  ctx.stroke();
  ctx.restore();
}

function drawBoard(ctx, b, t) {
  ctx.save();
  ctx.strokeStyle = '#3a2a22';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(b.x + 12, b.y + 26);
  ctx.lineTo(b.x + 12, b.y + b.h);
  ctx.moveTo(b.x + b.w - 12, b.y + 26);
  ctx.lineTo(b.x + b.w - 12, b.y + b.h);
  ctx.stroke();
  ctx.fillStyle = '#3d2a20';
  roundRect(ctx, b.x, b.y - 4, b.w, 62, 3);
  ctx.fill();
  ctx.strokeStyle = '#56402e';
  ctx.stroke();
  const notes = ['#ffd27a', '#a8d8ff', '#ff86c8'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = notes[i];
    ctx.globalAlpha = 0.85;
    roundRect(ctx, b.x + 8 + (i % 2) * 34, b.y + 4 + Math.floor(i / 2) * 24, 24, 18, 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#2a2440';
  circle(ctx, b.x + b.w / 2, b.y - 10, 5);
  ctx.restore();
}

function drawCart(ctx, b, t, night) {
  ctx.save();
  ctx.fillStyle = '#3d2a20';
  roundRect(ctx, b.x, b.y + 34, b.w, 44, 3);
  ctx.fill();
  // awning
  ctx.fillStyle = '#7a4a2e';
  ctx.beginPath();
  ctx.moveTo(b.x - 8, b.y + 30);
  ctx.lineTo(b.x + b.w / 2, b.y - 6);
  ctx.lineTo(b.x + b.w + 8, b.y + 30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#a06a3e';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(b.x - 8 + (i * (b.w + 16)) / 4, b.y + 30);
    ctx.lineTo(b.x + b.w / 2, b.y - 6 + i * 3);
    ctx.stroke();
  }
  // seed sacks
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ['#8a7a52', '#9a8a5c', '#7a6a48'][i];
    roundRect(ctx, b.x + 10 + i * 30, b.y + 40, 24, 20, 4);
    ctx.fill();
    drawCropIcon(ctx, b.x + 22 + i * 30, b.y + 48, 12, ['moonbean', 'glowcap', 'paleclover'][i], 3);
  }
  ctx.fillStyle = '#2a1d14';
  circle(ctx, b.x + 26, b.y + 92, 9);
  circle(ctx, b.x + b.w - 26, b.y + 92, 9);
  warmWindow(ctx, b.x + b.w / 2 - 6, b.y + 58, 12, 14, night);
  ctx.restore();
}

function drawStall(ctx, b, t, night) {
  ctx.save();
  ctx.fillStyle = '#33241c';
  roundRect(ctx, b.x, b.y + 48, b.w, 58, 3);
  ctx.fill();
  // striped awning
  ctx.fillStyle = '#c8813a';
  ctx.beginPath();
  ctx.moveTo(b.x - 10, b.y + 34);
  ctx.lineTo(b.x + b.w / 2, b.y - 8);
  ctx.lineTo(b.x + b.w + 10, b.y + 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffdca8';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(b.x - 10 + i * ((b.w + 20) / 4) + 4, b.y + 34);
    ctx.lineTo(b.x + b.w / 2, b.y - 8);
    ctx.lineTo(b.x - 10 + (i + 1) * ((b.w + 20) / 4) - 4, b.y + 34);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.moveTo(b.x - 10, b.y + 34);
  ctx.lineTo(b.x + b.w + 10, b.y + 34);
  ctx.lineTo(b.x + b.w + 10, b.y + 40);
  ctx.lineTo(b.x - 10, b.y + 40);
  ctx.closePath();
  ctx.fill();
  // counter produce
  const produce = ['lanternplum', 'moonbean', 'glowcap', 'starpear'];
  for (let i = 0; i < 4; i++) {
    const px = b.x + 16 + (i % 2) * 52;
    const py = b.y + 60 + Math.floor(i / 2) * 22;
    ctx.fillStyle = '#2a1d14';
    roundRect(ctx, px - 4, py, 34, 18, 3);
    ctx.fill();
    drawCropIcon(ctx, px + 8, py + 4, 13, produce[i], 3);
    drawCropIcon(ctx, px + 20, py + 7, 10, produce[i], 3);
  }
  drawLantern(ctx, b.x + 6, b.y + 34, t, 0.7);
  drawLantern(ctx, b.x + b.w - 6, b.y + 34, t, 0.7);
  ctx.globalAlpha = 0.2 + night * 0.4;
  glow(ctx, b.x + b.w / 2, b.y + 70, 90, '#ffcf82', 0.35);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawRoost(ctx, b, t, owls) {
  ctx.save();
  ctx.fillStyle = '#2f2338';
  ctx.fillRect(b.x + b.w / 2 - 3, b.y + 20, 6, 92);
  ctx.fillRect(b.x + 8, b.y + 26, b.w - 16, 7);
  ctx.fillStyle = '#3d2f46';
  roundRect(ctx, b.x + 6, b.y - 6, b.w - 12, 26, 4);
  ctx.fill();
  ctx.strokeStyle = '#544064';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let i = 0; i < Math.max(0, owls); i++) {
    drawOwl(ctx, b.x + 22 + i * 21, b.y - 12, t, i);
  }
  if (owls === 0) {
    ctx.strokeStyle = 'rgba(180,170,220,0.35)';
    ctx.beginPath();
    ctx.arc(b.x + b.w / 2, b.y + 6, 8, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTent(ctx, b, t, moths) {
  ctx.save();
  ctx.fillStyle = '#2b3a4a';
  ctx.beginPath();
  ctx.moveTo(b.x, b.y + 58);
  ctx.lineTo(b.x + b.w / 2, b.y - 10);
  ctx.lineTo(b.x + b.w, b.y + 58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a4f62';
  ctx.beginPath();
  ctx.moveTo(b.x + 10, b.y + 58);
  ctx.lineTo(b.x + b.w / 2, b.y - 4);
  ctx.lineTo(b.x + b.w / 2 + 16, b.y + 58);
  ctx.closePath();
  ctx.fill();
  if (moths > 0) {
    const flick = 0.6 + 0.4 * Math.sin(t * 2.2);
    ctx.globalAlpha = 0.5 * flick;
    glow(ctx, b.x + b.w / 2, b.y + 40, 60, '#a8f0e0', 0.45);
    ctx.globalAlpha = flick;
    for (let i = 0; i < 4; i++) {
      const a = t * 1.4 + i * 1.6;
      ctx.fillStyle = '#d8fff6';
      ctx.beginPath();
      ctx.ellipse(b.x + b.w / 2 + Math.cos(a) * 22, b.y + 26 + Math.sin(a * 0.8) * 14, 3.4, 2.2, a, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = 'rgba(255,220,150,0.85)';
  roundRect(ctx, b.x + b.w / 2 - 4, b.y + 46, 8, 10, 3);
  ctx.fill();
  ctx.strokeStyle = '#4a5a6a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(b.x + b.w - 4, b.y + 58);
  ctx.lineTo(b.x + b.w - 4, b.y + 100);
  ctx.stroke();
  ctx.restore();
}

// --- the farmer ------------------------------------------------------------

export function drawFarmer(ctx, player, t) {
  const { x, y, moving, facing } = player;
  const step = moving ? Math.sin(t * 9) : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 10, 4, 0, 0, TAU);
  ctx.fill();
  // legs
  ctx.fillStyle = '#2f3350';
  roundRect(ctx, -6, -14, 5, 18 + step * 2, 2);
  ctx.fill();
  roundRect(ctx, 1, -14, 5, 18 - step * 2, 2);
  ctx.fill();
  // coat
  ctx.fillStyle = '#7a4a3a';
  roundRect(ctx, -8, -32, 16, 20, 5);
  ctx.fill();
  ctx.fillStyle = '#8d5a44';
  roundRect(ctx, -8, -32, 16, 7, 4);
  ctx.fill();
  // arms
  ctx.strokeStyle = '#6b4032';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(facing >= 0 ? 8 : -8, -28);
  ctx.lineTo(facing >= 0 ? 10 : -10, -18 + step * 3);
  ctx.stroke();
  // head
  ctx.fillStyle = '#e8c39a';
  circle(ctx, 0, -38, 6.5);
  // hat
  ctx.fillStyle = '#c9a15e';
  ctx.beginPath();
  ctx.ellipse(0, -42, 12, 4, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -46, 6.5, 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#a8834a';
  ctx.fillRect(-6.5, -45, 13, 3);
  ctx.restore();
}

export { BUILDINGS, HIVES };
