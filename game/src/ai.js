// The autopilot that stages screenshot scenes: it plays the real match forward from a
// fresh world with a fixed seed, so a scene is what a short real game looks like and
// the same seed always gives the same frame. Each fighter walks toward the other,
// attacks when in reach, jumps and blocks now and then, and casts its special when its
// meter is full — a hurried player, not a perfect one.

import { MOVES } from './config.js';

function emptyInput() {
  return { left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false };
}

/**
 * One autopilot decision for fighter `me` against `foe`, from the seeded world rng.
 * Returns a fresh input object for this step.
 */
export function autopilot(world, meIndex) {
  const me = world.fighters[meIndex];
  const foe = world.fighters[1 - meIndex];
  const input = emptyInput();
  const rng = world.rng;
  const gap = foe.x - me.x;
  const distance = Math.abs(gap);
  const toward = gap > 0 ? 'right' : 'left';

  if (me.state === 'ko' || me.state === 'win') return input;

  // Sometimes hold a block when the foe is winding up a heavy.
  if (foe.state === 'attack' && foe.move === 'heavy' && distance < 220 && rng() < 0.5) {
    input.block = true;
    return input;
  }

  if (distance > MOVES.jab.range + 10) {
    input[toward] = true;
    if (rng() < 0.02) input.jump = true;
    return input;
  }

  // In reach: mostly jab, sometimes heavy, special the moment the meter allows.
  if (me.meter >= MOVES.special.cost && rng() < 0.35) {
    input.special = true;
    return input;
  }
  const roll = rng();
  if (roll < 0.55) input.jab = true;
  else if (roll < 0.8) input.heavy = true;
  else if (roll < 0.88) input.block = true;
  else if (roll < 0.94) input.jump = true;
  return input;
}

/** Both fighters on autopilot: the pair of inputs for one step. */
export function autopilotPair(world) {
  return [autopilot(world, 0), autopilot(world, 1)];
}
