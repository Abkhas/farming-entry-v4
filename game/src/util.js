// Small shared helpers: maths, a deterministic hash (so two runs of the same
// save show the same weather and prices), and canvas drawing conveniences.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;

/** A 32-bit hash of any list of numbers or strings. Deterministic across runs. */
export function hash32(...parts) {
  let h = 2166136261 >>> 0;
  for (const part of parts) {
    const text = String(part);
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    h ^= 0x9e3779b9;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Deterministic value in [0,1) from a seed list. */
export function rand01(...parts) {
  return hash32(...parts) / 4294967296;
}

/** Deterministic integer in [lo, hi]. */
export function randInt(lo, hi, ...parts) {
  return lo + Math.floor(rand01(...parts) * (hi - lo + 1));
}

export function rectHit(rect, x, y) {
  return x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h;
}

export function pointIn(rect, p) {
  return rectHit(rect, p.x, p.y);
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** A panel with an indigo fill and a lit border; the game's one card style. */
export function panel(ctx, x, y, w, h, opts = {}) {
  ctx.save();
  roundRect(ctx, x, y, w, h, opts.r ?? 10);
  ctx.fillStyle = opts.fill ?? 'rgba(10,14,38,0.90)';
  ctx.fill();
  ctx.lineWidth = opts.lw ?? 2;
  ctx.strokeStyle = opts.stroke ?? '#39406b';
  ctx.stroke();
  if (opts.glow) {
    ctx.shadowColor = opts.glow;
    ctx.shadowBlur = 14;
    ctx.strokeStyle = opts.stroke ?? '#5b5f96';
    ctx.stroke();
  }
  ctx.restore();
}

const FONT = 'Segoe UI", "Trebuchet MS", system-ui, sans-serif';

export function font(size, weight = 600) {
  return `${weight} ${size}px "${FONT}`;
}

/** Canvas text with no layout surprises: baseline top, optional shadow. */
export function text(ctx, str, x, y, size, color, opts = {}) {
  ctx.save();
  ctx.font = opts.mono ? `${opts.weight ?? 600} ${size}px "Consolas", monospace` : font(size, opts.weight ?? 600);
  ctx.fillStyle = color;
  ctx.textAlign = opts.align ?? 'left';
  ctx.textBaseline = opts.baseline ?? 'alphabetic';
  if (opts.shadow) {
    ctx.shadowColor = opts.shadow;
    ctx.shadowBlur = opts.blur ?? 8;
  }
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function measure(ctx, str, size, weight = 600) {
  ctx.save();
  ctx.font = font(size, weight);
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

export function formatG(n) {
  return `${Math.round(n).toLocaleString('en-US')}g`;
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
