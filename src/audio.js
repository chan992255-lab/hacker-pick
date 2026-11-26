// Tiny WebAudio SFX engine — no assets, all synthesized.
let ctx = null;
let master = null;
let enabled = true;

function ac() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function setSoundEnabled(v) {
  enabled = v;
  if (v) ac();
}

export function unlockAudio() {
  ac();
}

function tone({ freq = 880, dur = 0.06, type = 'square', gain = 0.05, at = 0, slide = 0 }) {
  if (!enabled) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function sfx(kind) {
  switch (kind) {
    case 'key':
      tone({ freq: 1650, dur: 0.025, type: 'square', gain: 0.018 });
      break;
    case 'enter':
      tone({ freq: 520, dur: 0.05, type: 'square', gain: 0.03, slide: 180 });
      break;
    case 'out':
      tone({ freq: 1180, dur: 0.018, type: 'sine', gain: 0.012 });
      break;
    case 'ok':
      tone({ freq: 1046, dur: 0.07, type: 'triangle', gain: 0.05 });
      tone({ freq: 1568, dur: 0.09, type: 'triangle', gain: 0.045, at: 0.07 });
      break;
    case 'err':
      tone({ freq: 220, dur: 0.12, type: 'sawtooth', gain: 0.04, slide: -90 });
      break;
    case 'gameover':
      tone({ freq: 180, dur: 0.35, type: 'sawtooth', gain: 0.05, slide: -110 });
      break;
    case 'stage':
      [0, 0.09, 0.18].forEach((at, i) =>
        tone({ freq: [784, 1046, 1568][i], dur: 0.1, type: 'square', gain: 0.04, at }),
      );
      break;
    case 'grant':
      [0, 0.12, 0.24, 0.42].forEach((at, i) =>
        tone({ freq: [523, 659, 784, 1046][i], dur: 0.16, type: 'triangle', gain: 0.05, at }),
      );
      tone({ freq: 60, dur: 0.5, type: 'sine', gain: 0.06, at: 0 });
      break;
    case 'tick':
      tone({ freq: 2400, dur: 0.012, type: 'square', gain: 0.01 });
      break;
    default:
      break;
  }
}
