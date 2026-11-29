// The screenshot scenes behind ?shot=start|clash|special|end. Each one plays the real
// match forward from a fresh world for a fixed number of steps, steered by the
// autopilot, so the frame is what a short real game looks like and the same seed
// always gives the same frame.

import { FIELD, STEP } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_TITLE, makeWorld, resetMatch, stepWorld } from './world.js';
import { STATE_ATTACK, STATE_HIT } from './fighter.js';
import { autopilotPair } from './ai.js';

const IDLE = { left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false };

function runSteps(world, count, inputsForStep) {
  for (let i = 0; i < count; i += 1) {
    const inputs = inputsForStep ? inputsForStep(i) : [IDLE, IDLE];
    stepWorld(world, inputs, STEP);
  }
}

/**
 * Set `world` to the named scene and return the screen the renderer should draw over it.
 * Any unknown name is the title scene.
 */
export function stageShot(name, world) {
  if (name === 'clash') return stageClash(world);
  if (name === 'special') return stageSpecial(world);
  if (name === 'end') return stageEnd(world);
  return stageStart(world);
}

function stageStart(world) {
  resetMatch(world);
  world.phase = PHASE_TITLE;
  world.phaseTime = 0;
  world.banner = '';
  // Stand the fighters out by the torches, clear of the controls cards.
  world.fighters[0].x = 170;
  world.fighters[1].x = 1280 - 170 - world.fighters[1].width;
  // Let the idle fighters settle into their stances and the motes drift a little.
  runSteps(world, Math.floor(3 / STEP));
  return PHASE_TITLE;
}

function stageClash(world) {
  resetMatch(world);
  world.phase = PHASE_INTRO;
  world.phaseTime = 99; // skip the intro the moment the first step runs
  // Walk in and trade blows, and freeze on the impact beat: one fighter reeling
  // from a landed hit while the other is still mid-swing, both feet on the
  // ground, the FIGHT! banner already gone, so the contact reads clearly.
  const maxSteps = Math.floor(14 / STEP);
  let found = false;
  for (let i = 0; i < maxSteps; i += 1) {
    stepWorld(world, autopilotPair(world), STEP);
    const [a, b] = world.fighters;
    const gap = Math.abs(a.x - b.x);
    const impact =
      world.phaseTime > 1.5 && a.onGround && b.onGround &&
      ((a.state === STATE_HIT && b.state === STATE_ATTACK) ||
        (b.state === STATE_HIT && a.state === STATE_ATTACK));
    if (impact && gap < 150) {
      found = true;
      break;
    }
  }
  if (!found) {
    // Fall back to a fixed mid-brawl beat with sparks in the air.
    resetMatch(world);
    world.phase = PHASE_INTRO;
    world.phaseTime = 99;
    runSteps(world, Math.floor(9.5 / STEP), () => autopilotPair(world));
  }
  return PHASE_FIGHT;
}

function stageSpecial(world) {
  resetMatch(world);
  world.phase = PHASE_INTRO;
  world.phaseTime = 99;
  // Brawl briefly so both meters are honestly earned, then set the scene: the
  // fighters at mid-range, meters full, casting together. Freeze while the
  // fireball and the ice shard cross mid-arena.
  runSteps(world, Math.floor(6 / STEP), () => autopilotPair(world));
  const [a, b] = world.fighters;
  a.x = 430;
  b.x = 1280 - 430 - b.width;
  a.y = FIELD.groundY - a.height;
  b.y = FIELD.groundY - b.height;
  a.state = 'idle';
  b.state = 'idle';
  a.stateTime = 0;
  b.stateTime = 0;
  a.vx = 0;
  b.vx = 0;
  a.facing = 1;
  b.facing = -1;
  a.meter = 100;
  b.meter = 100;
  world.projectiles = [];
  world.particles = [];
  world.floaters = [];
  const cast = () => {
    const pair = [IDLE, IDLE];
    pair[0].special = true;
    pair[1].special = true;
    return pair;
  };
  runSteps(world, 1, cast);
  // Freeze a heartbeat before the two projectiles meet mid-arena and cancel
  // each other out: both orbs clear of their casters' hands, about to collide.
  runSteps(world, Math.floor(0.4 / STEP));
  return PHASE_FIGHT;
}

function stageEnd(world) {
  resetMatch(world);
  // Stage the deciding round: Ember already leads 1–0, Frost is one hit from the K.O.
  world.wins = [1, 0];
  world.round = 2;
  world.fighters[1].health = 8;
  world.phase = PHASE_INTRO;
  world.phaseTime = 99;
  // Brawl until the K.O. ends the match, then let the winner's pose and banner settle.
  let guard = 0;
  while (world.phase !== PHASE_MATCH_END && guard < Math.floor(14 / STEP)) {
    stepWorld(world, autopilotPair(world), STEP);
    guard += 1;
  }
  runSteps(world, Math.floor(1.2 / STEP));
  return world.phase === PHASE_MATCH_END ? PHASE_MATCH_END : PHASE_FIGHT;
}

export { makeWorld };
