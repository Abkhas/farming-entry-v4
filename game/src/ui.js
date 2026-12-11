// Canvas widgets: buttons, chips, bars, headers, tooltips. Every widget that
// can be clicked registers itself in ui.hits so the input layer can dispatch
// with real mouse coordinates. Nothing here knows about farming.

import { PAL } from './config.js';
import { font, measure, panel, roundRect, text } from './util.js';

export function beginUI(ui) {
  ui.hits = [];
}

export function addHit(ui, rect, action, id) {
  ui.hits.push({ ...rect, action, id });
}

export function hitAt(ui, x, y) {
  for (let i = ui.hits.length - 1; i >= 0; i--) {
    const h = ui.hits[i];
    if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return h;
  }
  return null;
}

export function hoverAt(ui, x, y) {
  const h = hitAt(ui, x, y);
  return h ? h.id : null;
}

/**
 * A button. `opts.variant` is primary | secondary | ghost | danger.
 * `opts.disabled` dims it and blocks the click. Returns whether it was drawn.
 */
export function button(ctx, ui, state, id, x, y, w, h, label, opts = {}) {
  const hot = ui.hover === id;
  const disabled = Boolean(opts.disabled);
  const variant = opts.variant ?? 'secondary';
  const fill = disabled
    ? 'rgba(30,34,60,0.7)'
    : variant === 'primary'
      ? hot ? '#ffd98a' : '#ffcf6b'
      : hot ? 'rgba(58,66,110,0.95)' : 'rgba(26,33,64,0.92)';
  const ink = disabled ? '#6c7290' : variant === 'primary' ? '#241a08' : PAL.text;

  ctx.save();
  roundRect(ctx, x, y, w, h, opts.r ?? 7);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = disabled ? '#2c3252' : variant === 'primary' ? '#ffe6a8' : hot ? PAL.borderLit : PAL.border;
  ctx.stroke();
  if (!disabled && opts.glow) {
    ctx.shadowColor = opts.glow;
    ctx.shadowBlur = 12;
    ctx.stroke();
  }
  ctx.restore();

  const size = opts.size ?? 15;
  const cy = y + h / 2;
  text(ctx, label, x + w / 2, cy + size * 0.36, size, ink, {
    align: 'center',
    weight: opts.weight ?? 700,
  });
  if (opts.sub) {
    text(ctx, opts.sub, x + w / 2, y + h - 5, 12, disabled ? '#5b6180' : PAL.dim, { align: 'center', weight: 600 });
  }
  if (!disabled) addHit(ui, { x, y, w, h }, opts.onClick ?? null, id);
  return { hot, disabled };
}

/** Small rounded label, used for tags like LV 3, +40%, DUE TONIGHT. */
export function chip(ctx, x, y, w, h, label, colour, opts = {}) {
  ctx.save();
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = opts.fill ?? 'rgba(255,255,255,0.06)';
  ctx.fill();
  if (opts.stroke !== false) {
    ctx.strokeStyle = colour;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
  text(ctx, label, x + w / 2, y + h / 2 + (opts.size ?? 13) * 0.36, opts.size ?? 13, colour, {
    align: 'center',
    weight: 700,
  });
  return w;
}

/** A progress bar with an optional target tick. */
export function bar(ctx, x, y, w, h, frac, colour, opts = {}) {
  ctx.save();
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = opts.track ?? 'rgba(255,255,255,0.09)';
  ctx.fill();
  const f = Math.max(0, Math.min(1, frac));
  if (f > 0) {
    roundRect(ctx, x, y, Math.max(h, w * f), h, h / 2);
    ctx.fillStyle = colour;
    ctx.fill();
  }
  if (opts.tick !== undefined) {
    const tx = x + w * Math.max(0, Math.min(1, opts.tick));
    ctx.beginPath();
    ctx.moveTo(tx, y - 2);
    ctx.lineTo(tx, y + h + 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function divider(ctx, x, y, w, colour = PAL.border) {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + 0.5);
  ctx.lineTo(x + w, y + 0.5);
  ctx.stroke();
  ctx.restore();
}

export function card(ctx, x, y, w, h, opts = {}) {
  panel(ctx, x, y, w, h, {
    fill: opts.fill ?? PAL.panelSoft,
    stroke: opts.stroke ?? PAL.border,
    r: opts.r ?? 10,
    glow: opts.glow,
  });
}

/** Section heading: small caps, letter-spaced, dim. */
export function heading(ctx, label, x, y, colour = PAL.dim, size = 14) {
  ctx.save();
  ctx.font = font(size, 700);
  ctx.fillStyle = colour;
  const spacing = 1.2;
  let cursor = x;
  for (const ch of label) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + spacing;
  }
  ctx.restore();
  return cursor - x;
}

export function labelValue(ctx, label, value, x, y, valueColour = PAL.text, opts = {}) {
  text(ctx, label, x, y, opts.labelSize ?? 14, PAL.dim, { weight: 600 });
  text(ctx, value, x + (opts.gap ?? 96), y, opts.valueSize ?? 15, valueColour, { weight: 700, align: opts.align ?? 'left' });
}

/** A little up/down triangle for price trends. */
export function trendArrow(ctx, x, y, dir, size = 7) {
  if (!dir) return;
  ctx.save();
  ctx.fillStyle = dir > 0 ? PAL.good : PAL.bad;
  ctx.beginPath();
  if (dir > 0) {
    ctx.moveTo(x, y + size);
    ctx.lineTo(x + size * 0.9, y + size);
    ctx.lineTo(x + size * 0.45, y);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x + size * 0.9, y);
    ctx.lineTo(x + size * 0.45, y + size);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Text that shrinks to fit a width, so long crop names never clip. */
export function fitted(ctx, str, x, y, maxW, size, colour, opts = {}) {
  let s = size;
  while (s > 11 && measure(ctx, str, s, opts.weight ?? 700) > maxW) s -= 1;
  text(ctx, str, x, y, s, colour, opts);
  return s;
}
