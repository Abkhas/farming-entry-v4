// Camera: the farm is drawn at a fixed view, but a player can lean in with the
// wheel and shift the view a little with the arrow keys while a drawer is open.
// Everything is clamped so the farm can never be dragged off screen.

import { W } from './config.js';

export function createCamera() {
  return { zoom: 1, targetZoom: 1, panX: 0, panY: 0, targetPanY: 0, shake: 0 };
}

export function zoomBy(cam, delta) {
  cam.targetZoom = Math.max(0.85, Math.min(1.35, cam.targetZoom + delta));
}

export function setDrawerLift(cam, open) {
  cam.targetPanY = open ? -78 : 0;
}

export function updateCamera(cam, dt) {
  const k = Math.min(1, dt * 8);
  cam.zoom += (cam.targetZoom - cam.zoom) * k;
  cam.panY += (cam.targetPanY - cam.panY) * k;
  cam.panX += (0 - cam.panX) * k;
  cam.shake = Math.max(0, cam.shake - dt * 3);
}

/** Apply the camera to the context (call between save and restore). */
export function applyCamera(ctx, cam, canvasW = W) {
  const cx = canvasW / 2;
  const cy = 720 / 2;
  ctx.translate(cx, cy + cam.panY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cx, -cy);
}

/** Convert a canvas point into world space for hit tests. */
export function toWorld(cam, x, y, canvasW = W, canvasH = 720) {
  const cx = canvasW / 2;
  const cy = canvasH / 2;
  const wx = (x - cx) / cam.zoom + cx;
  const wy = (y - cy - cam.panY) / cam.zoom + cy;
  return { x: wx, y: wy };
}

export function worldToScreen(cam, x, y, canvasW = W, canvasH = 720) {
  const cx = canvasW / 2;
  const cy = canvasH / 2;
  return {
    x: (x - cx) * cam.zoom + cx,
    y: (y - cy) * cam.zoom + cy + cam.panY,
  };
}
