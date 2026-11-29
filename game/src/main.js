// Ember & Frost — Twin Flame Duel: the boot, the loop and the screens.
// The canvas fills the window; the 1280x720 arena is letterboxed inside it.
// The simulation steps at a fixed 60 Hz whatever the display rate, and a staged
// screenshot (?shot=start|clash|special|end&seed=N) renders one deterministic frame.

import { BEST_KEY, FIELD, STEP } from './config.js';
import { attachInput, clearMenuFlags, makeInput, snapshotInput } from './input.js';
import { drawWorld } from './render.js';
import { ensureAudio, sfxClick, toggleMute } from './audio.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END, PHASE_TITLE, makeWorld, resetMatch, startMatch, stepWorld } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');

const world = makeWorld(seed);
world.best = readBest();
world.helpOpen = false;
world.paused = false;

const input = makeInput();
attachInput(input);

// A handle for live testing (headless play-tests drive the real game through this).
window.__duel = { world, input };

let view = { scale: 1, ox: 0, oy: 0 };
let lastTime = 0;
let accumulator = 0;
let announced = '';

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY);
  } catch {
    return null;
  }
}

function saveBest(text) {
  try {
    window.localStorage.setItem(BEST_KEY, text);
  } catch {
    // Private mode or no storage: the best line is a nicety, not a rule.
  }
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  const scale = Math.min(w / FIELD.width, h / FIELD.height);
  view = { scale, ox: (w - FIELD.width * scale) / 2, oy: (h - FIELD.height * scale) / 2 };
}
window.addEventListener('resize', resize);
resize();

if (shotName) {
  // A staged screenshot: one deterministic frame, no loop, no sound.
  const phase = stageShot(shotName, world);
  world.phase = phase;
  drawWorld(ctx, world, view);
  document.title = `Ember & Frost — shot ${shotName}`;
} else {
  window.requestAnimationFrame(frame);
}

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000 || 0);
  lastTime = now;
  handleMenuKeys();
  if (!world.paused && !world.helpOpen) {
    accumulator += dt;
    while (accumulator >= STEP) {
      stepWorld(world, snapshotInput(input), STEP);
      accumulator -= STEP;
    }
  } else {
    // While paused the inputs are dropped, so no key queues up behind the pause.
    snapshotInput(input);
  }
  drawWorld(ctx, world, view);
  announce();
  window.requestAnimationFrame(frame);
}

function handleMenuKeys() {
  if (input.mute) {
    ensureAudio();
    const muted = toggleMute();
    status.textContent = muted ? 'Sound off' : 'Sound on';
  }
  if (input.help) {
    if (world.phase !== PHASE_TITLE) world.helpOpen = !world.helpOpen;
    sfxClick();
  }
  if (input.pause) {
    if (world.phase === PHASE_FIGHT || world.phase === PHASE_INTRO || world.phase === PHASE_ROUND_END) {
      world.paused = !world.paused;
      sfxClick();
    }
  }
  if (input.restart) {
    if (world.phase !== PHASE_TITLE) {
      startMatch(world);
      world.helpOpen = false;
      world.paused = false;
      sfxClick();
    }
  }
  if (input.enter) {
    ensureAudio();
    if (world.helpOpen) {
      world.helpOpen = false;
    } else if (world.phase === PHASE_TITLE) {
      startMatch(world);
    } else if (world.phase === PHASE_MATCH_END) {
      startMatch(world);
    }
    sfxClick();
  }
  if (input.anyKey) ensureAudio();
  clearMenuFlags(input);
}

/** Keep the screen-reader status line in step with the match, without spamming it. */
function announce() {
  let text = '';
  if (world.phase === PHASE_TITLE) text = 'Ember and Frost, twin flame duel. Press Enter to fight.';
  else if (world.phase === PHASE_INTRO) text = `Round ${world.round}. Get ready.`;
  else if (world.phase === PHASE_FIGHT) text = `Round ${world.round}. Ember ${world.fighters[0].health} health, Frost ${world.fighters[1].health} health, ${Math.ceil(world.timer)} seconds left.`;
  else if (world.phase === PHASE_ROUND_END) text = world.bannerSub;
  else if (world.phase === PHASE_MATCH_END) text = `${world.fighters[world.matchWinner].name} wins the duel ${world.wins[0]} to ${world.wins[1]}. Press Enter for a rematch.`;
  if (text !== announced) {
    announced = text;
    status.textContent = text;
  }
  // Remember a match win for the title screen.
  if (world.phase === PHASE_MATCH_END && world.matchWinner === 0) {
    const line = `Last duel: Ember won ${world.wins[0]} — ${world.wins[1]}`;
    if (world.best !== line) {
      world.best = line;
      saveBest(line);
    }
  }
}
