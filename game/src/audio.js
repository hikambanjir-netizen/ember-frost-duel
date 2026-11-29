// Synthesised sound only: every effect is built from oscillators and filtered noise
// in a WebAudio graph, so the game ships no audio files and makes no network request.
// The context is created lazily on the first user gesture (browsers require that).

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, filterFreq, slideTo) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, t0);
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
  filter.Q.value = 1.1;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

/** A quick jab thud: low sine punch plus a short noise slap. */
export function sfxJab() {
  tone(160, 0.09, 'sine', 0.5, 70);
  noise(0.06, 0.35, 900, 300);
}

/** A heavy slam: deeper boom with a longer tail. */
export function sfxHeavy() {
  tone(110, 0.22, 'sine', 0.7, 45);
  tone(55, 0.3, 'triangle', 0.5, 30);
  noise(0.16, 0.5, 500, 120);
}

/** A blocked hit: bright metallic clink. */
export function sfxBlock() {
  tone(880, 0.07, 'square', 0.16, 620);
  tone(1320, 0.1, 'sine', 0.2, 900);
  noise(0.05, 0.2, 3200, 1800);
}

/** A fireball launch: rising filtered whoosh. */
export function sfxFireball() {
  noise(0.35, 0.45, 300, 2400);
  tone(220, 0.3, 'sawtooth', 0.12, 520);
}

/** An ice shard launch: cold high ping and a glassy sweep. */
export function sfxIceShard() {
  tone(1560, 0.18, 'sine', 0.25, 980);
  noise(0.25, 0.25, 4200, 1200);
}

/** A projectile bursting on impact. */
export function sfxBurst() {
  noise(0.2, 0.5, 1400, 200);
  tone(320, 0.16, 'triangle', 0.3, 90);
}

/** The round bell: two warm strikes. */
export function sfxBell() {
  tone(660, 0.5, 'sine', 0.4, 640);
  tone(990, 0.4, 'sine', 0.22, 960);
  setTimeout(() => tone(660, 0.5, 'sine', 0.35, 640), 180);
}

/** The K.O. gong: a low, long toll. */
export function sfxKo() {
  tone(98, 1.1, 'sine', 0.7, 48);
  tone(147, 0.9, 'triangle', 0.4, 70);
  noise(0.5, 0.35, 300, 80);
}

/** A small UI click. */
export function sfxClick() {
  tone(740, 0.05, 'sine', 0.2, 700);
}

/** A short win jingle: rising arpeggio. */
export function sfxWin() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.3, f), i * 110));
}
