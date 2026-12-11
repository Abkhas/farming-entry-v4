// Compose the farm: sky, ground, pond, orchard, field, buildings, lanterns,
// fireflies and the farmer, all under the camera. Also draws the little hover
// readout that tells a player what a crop needs.

import { FIELD, PAL, SIDEBAR_X } from './config.js';
import { ALL_CROPS, isRipe, stageOf } from './crops.js';
import { fieldIndexAt, ROWS, tileRect, treePos, TREE_FRUIT_BY_ROW } from './world.js';
import {
  drawBuildings, drawCropIcon, drawFarmer, drawFireflies, drawGround, drawLantern,
  drawOrchard, drawPlot, drawPond, drawSky,
} from './art.js';
import { applyCamera } from './camera.js';
import { hexA, roundRect, text } from './util.js';
import { LANTERNS } from './world.js';

/** The whole farm world, clipped to the play area left of the sidebar. */
export function drawWorld(ctx, state, player, ui, cam, t) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, SIDEBAR_X, 720);
  ctx.clip();
  ctx.save();
  applyCamera(ctx, cam);

  drawSky(ctx, state, t);
  drawGround(ctx);
  drawPond(ctx, state, t);
  drawOrchard(ctx, state, t);
  drawFieldSign(ctx, state);
  drawField(ctx, state, ui, t);
  drawBuildings(ctx, state, t);

  for (const [lx, ly] of LANTERNS) drawLantern(ctx, lx, ly, t, 0.9);
  drawFireflies(ctx, state, t);

  if (player) drawFarmer(ctx, player, t);
  drawLockedLabels(ctx, state);
  drawHoverCard(ctx, state, ui, t);

  ctx.restore();

  // soft vignette so the sidebar edge reads as a frame
  const vg = ctx.createLinearGradient(SIDEBAR_X - 60, 0, SIDEBAR_X, 0);
  vg.addColorStop(0, 'rgba(4,7,20,0)');
  vg.addColorStop(1, 'rgba(4,7,20,0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(SIDEBAR_X - 60, 0, 60, 720);
  ctx.restore();
}

function drawField(ctx, state, ui, t) {
  const fx = FIELD.x;
  const fy = FIELD.y;
  const fw = FIELD.cols * FIELD.tile;
  const fh = FIELD.rows * FIELD.tile;

  ctx.save();
  ctx.fillStyle = 'rgba(8,14,26,0.55)';
  roundRect(ctx, fx - 12, fy - 12, fw + 24, fh + 24, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,110,90,0.30)';
  ctx.lineWidth = 3;
  ctx.stroke();

  for (let i = 0; i < state.tiles.length; i++) drawPlot(ctx, state, state.tiles[i], t, ui, i);

  // corner stakes
  ctx.strokeStyle = '#3a3048';
  ctx.lineWidth = 4;
  for (const [sx, sy] of [[fx - 10, fy - 10], [fx + fw + 10, fy - 10], [fx - 10, fy + fh + 10], [fx + fw + 10, fy + fh + 10]]) {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy - 10);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFieldSign(ctx, state) {
  ctx.save();
  const x = FIELD.x + 6;
  const y = FIELD.y - 18;
  text(ctx, 'THE NIGHT FIELD', x, y, 14, 'rgba(200,210,235,0.55)', { weight: 700 });
  const planted = state.tiles.filter((t) => t.crop).length;
  text(ctx, `${planted}/30 planted`, x + 148, y, 14, 'rgba(160,170,205,0.45)', { weight: 600 });
  ctx.restore();
}

function drawLockedLabels(ctx, state) {
  for (let row = 2; row < ROWS.length; row++) {
    const info = state.orchard[row];
    if (!info || info.unlocked) continue;
    const spec = ROWS[row];
    const y = 196 + row * 74 + 40;
    const label = `${spec.name.split(' — ')[0]} · ${spec.cost}g · Lv ${spec.level}`;
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,32,0.82)';
    roundRect(ctx, 34, y - 20, 214, 26, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110,120,160,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, label, 44, y - 3, 14, 'rgba(190,198,225,0.85)', { weight: 700 });
    ctx.restore();
  }
}

/** A small floating card by the cursor: what is under it and what it needs. */
function drawHoverCard(ctx, state, ui, t) {
  const p = ui.hoverPlot;
  if (p === null || p === undefined) return;
  const tile = state.tiles[p];
  if (!tile) return;
  const r = tileRect(tile.col, tile.row);
  let line1 = 'Untilled plot';
  let line2 = 'Hoe to till (2 energy)';
  let colour = PAL.dim;
  if (tile.tilled && !tile.crop) {
    line1 = tile.water ? 'Tilled, watered' : 'Tilled, dry';
    line2 = 'Sow a seed here (1 energy)';
  } else if (tile.crop) {
    const crop = ALL_CROPS[tile.crop];
    const stage = stageOf(tile);
    line1 = crop.name;
    colour = crop.color;
    line2 = isRipe(tile)
      ? `Ripe! ${crop.sell}g base · pick it`
      : `${Math.max(0, Math.ceil(crop.days - tile.progress))} night${Math.ceil(crop.days - tile.progress) === 1 ? '' : 's'} left${tile.water ? ' · watered' : ' · needs water'}`;
  }
  const w = Math.max(190, 20 + Math.max(line1.length, line2.length) * 7.4);
  const x = Math.min(r.x + r.w + 12, FIELD.x + FIELD.cols * FIELD.tile + 40);
  const y = Math.max(96, r.y - 6);
  ctx.save();
  ctx.globalAlpha = 0.96;
  ctx.fillStyle = 'rgba(6,10,26,0.94)';
  roundRect(ctx, x, y, w, 48, 8);
  ctx.fill();
  ctx.strokeStyle = hexA(colour, 0.6);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, line1, x + 10, y + 20, 15, colour, { weight: 700 });
  text(ctx, line2, x + 10, y + 38, 14, 'rgba(200,208,232,0.85)');
  ctx.restore();
}

