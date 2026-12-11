// A handful of tiny synthesised sounds — a hoe thud, a coin chime, a soft
// night hum. No files, no network: everything is an oscillator envelope, and
// every call is wrapped so a browser that refuses audio simply stays quiet.

let ctx = null;
let master = null;

function ensure() {
  if (ctx) return ctx;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  master = ctx.createGain();
  master.gain.value = 0.16;
  master.connect(ctx.destination);
  return ctx;
}

function blip(freq, dur, type = 'sine', gain = 1, slideTo = null) {
  const ac = ensure();
  if (!ac || ac.state === 'suspended') return;
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env);
  env.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

const SOUNDS = {
  click: () => blip(520, 0.06, 'triangle', 0.5),
  hoe: () => blip(150, 0.14, 'sawtooth', 0.35, 90),
  water: () => blip(760, 0.16, 'sine', 0.3, 1180),
  sow: () => blip(420, 0.1, 'sine', 0.4, 560),
  pick: () => blip(880, 0.12, 'triangle', 0.4, 1240),
  coin: () => {
    blip(1046, 0.1, 'triangle', 0.45);
    setTimeout(() => blip(1568, 0.12, 'triangle', 0.35), 70);
  },
  sleep: () => blip(300, 0.5, 'sine', 0.25, 120),
  no: () => blip(220, 0.1, 'square', 0.2),
};

export function play(name) {
  try {
    const fn = SOUNDS[name];
    if (!fn) return;
    const ac = ensure();
    if (ac && ac.state === 'suspended') ac.resume();
    fn();
  } catch {
    // audio is a nicety; never let it break the game
  }
}

export function soundFor(action) {
  if (!action.ok) return 'no';
  return action.sound ?? 'click';
}
