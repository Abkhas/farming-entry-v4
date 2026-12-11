// Raw browser input: pointer position, clicks, wheel and keys. It knows the
// canvas scale (the game is always 1280x720 internally) and nothing about
// farming, so the simulation only ever sees clean events.

import { H, W } from './config.js';

export function createInput(canvas, handlers) {
  const rectOf = () => canvas.getBoundingClientRect();
  const toCanvas = (e) => {
    const r = rectOf();
    return {
      x: ((e.clientX - r.left) / r.width) * W,
      y: ((e.clientY - r.top) / r.height) * H,
    };
  };

  const onMove = (e) => {
    const p = toCanvas(e);
    handlers.onMove?.(p.x, p.y);
  };
  const onDown = (e) => {
    if (e.button !== 0) return;
    const p = toCanvas(e);
    canvas.focus?.();
    handlers.onDown?.(p.x, p.y, e);
  };
  const onWheel = (e) => {
    e.preventDefault();
    handlers.onWheel?.(Math.sign(e.deltaY));
  };
  const onKeyDown = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const handled = handlers.onKeyDown?.(e.key, e);
    if (handled) e.preventDefault();
  };
  const onKeyUp = (e) => handlers.onKeyUp?.(e.key, e);
  const onBlur = () => handlers.onBlur?.();

  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('pointerleave', () => handlers.onLeave?.());
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    detach() {
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}
