// One fighter: position, facing, health, meter and a small state machine.
// A fighter is idle, walking, jumping, attacking (jab / heavy / special), blocking,
// reeling from a hit, or knocked out. Attacks have a startup, one active moment and a
// recovery; only the active moment can land, and each attack can land once.

import { FIELD, FIGHTER, MOVES, STEP } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

export function makeFighter(id, name, x, facing, colour) {
  return {
    id,
    name,
    colour,
    x,
    y: FIELD.groundY - FIGHTER.height,
    vx: 0,
    vy: 0,
    facing, // 1 = faces right, -1 = faces left
    width: FIGHTER.width,
    height: FIGHTER.height,
    health: FIGHTER.maxHealth,
    meter: 0,
    state: STATE_IDLE,
    stateTime: 0,
    move: null, // 'jab' | 'heavy' | 'special' while attacking
    moveHasHit: false,
    moveFired: false, // a special has launched its projectile
    onGround: true,
    blockHeld: false,
    flash: 0, // white hit-flash timer
    animSeed: id * 7.3,
  };
}

export function resetFighter(f, x, facing) {
  f.x = x;
  f.y = FIELD.groundY - FIGHTER.height;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.health = FIGHTER.maxHealth;
  f.meter = 0;
  f.state = STATE_IDLE;
  f.stateTime = 0;
  f.move = null;
  f.moveHasHit = false;
  f.moveFired = false;
  f.onGround = true;
  f.blockHeld = false;
  f.flash = 0;
}

/** Can this fighter start a new action right now? */
export function canAct(f) {
  return f.state === STATE_IDLE || f.state === STATE_WALK || f.state === STATE_JUMP;
}

export function startMove(f, moveName) {
  if (!canAct(f)) return false;
  if (moveName === 'special' && f.meter < MOVES.special.cost) return false;
  if (moveName === 'special') f.meter -= MOVES.special.cost;
  f.state = STATE_ATTACK;
  f.stateTime = 0;
  f.move = moveName;
  f.moveHasHit = false;
  f.moveFired = false;
  f.vx = 0;
  return true;
}

export function startJump(f) {
  if (!f.onGround || !canAct(f)) return false;
  f.vy = FIGHTER.jumpVelocity;
  f.onGround = false;
  f.state = STATE_JUMP;
  f.stateTime = 0;
  return true;
}

/** The attack box while a move is in its active window, or null. */
export function attackBox(f) {
  if (f.state !== STATE_ATTACK || !f.move) return null;
  const move = MOVES[f.move];
  if (f.stateTime < move.startup || f.stateTime > move.startup + 0.08) return null;
  const reach = move.range;
  const x0 = f.facing === 1 ? f.x + f.width - 6 : f.x + 6 - reach;
  return { x: x0, y: f.y + 18, w: reach, h: 76 };
}

/** Advance one fighter one fixed step from its held input. */
export function stepFighter(f, input, dt) {
  f.stateTime += dt;
  if (f.flash > 0) f.flash -= dt;

  if (f.state === STATE_KO || f.state === STATE_WIN) {
    f.vx = 0;
    return;
  }

  // Hit reel: a short stumble, then back to idle.
  if (f.state === STATE_HIT) {
    f.x += f.vx * dt;
    f.vx *= 0.86;
    if (f.stateTime >= 0.32) {
      f.state = STATE_IDLE;
      f.stateTime = 0;
      f.vx = 0;
    }
    clampToArena(f);
    return;
  }

  // An attack plays out on its own clock; the move ends when its duration is spent.
  if (f.state === STATE_ATTACK) {
    const move = MOVES[f.move];
    if (f.stateTime >= move.duration) {
      f.state = f.onGround ? STATE_IDLE : STATE_JUMP;
      f.stateTime = 0;
      f.move = null;
    }
    applyGravity(f, dt);
    clampToArena(f);
    return;
  }

  // Blocking: planted, facing the foe, no walking.
  f.blockHeld = !!input.block;
  if (f.blockHeld && f.onGround) {
    f.state = STATE_BLOCK;
    f.vx = 0;
  } else if (f.onGround) {
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) {
      f.state = STATE_WALK;
      f.vx = dir * FIGHTER.walkSpeed;
      f.facing = dir;
    } else {
      f.state = STATE_IDLE;
      f.vx = 0;
    }
  }

  f.x += f.vx * dt;
  applyGravity(f, dt);
  clampToArena(f);
}

function applyGravity(f, dt) {
  if (f.onGround && f.state !== STATE_JUMP) return;
  f.vy += FIGHTER.gravity * dt;
  f.y += f.vy * dt;
  if (f.y >= FIELD.groundY - FIGHTER.height) {
    f.y = FIELD.groundY - FIGHTER.height;
    f.vy = 0;
    f.onGround = true;
    if (f.state === STATE_JUMP) {
      f.state = STATE_IDLE;
      f.stateTime = 0;
    }
  } else {
    f.onGround = false;
  }
}

function clampToArena(f) {
  const minX = 24;
  const maxX = FIELD.width - 24 - f.width;
  if (f.x < minX) f.x = minX;
  if (f.x > maxX) f.x = maxX;
}

/** Apply a landed hit. Returns 'block' when it was blocked, 'hit' otherwise. */
export function applyHit(victim, move, attackerFacing) {
  const blocking = victim.state === STATE_BLOCK && victim.facing === -attackerFacing;
  if (blocking) {
    victim.health = Math.max(0, victim.health - Math.ceil(move.damage * 0.2));
    victim.meter = Math.min(FIGHTER.maxMeter, victim.meter + 4);
    victim.flash = 0.08;
    return 'block';
  }
  victim.health = Math.max(0, victim.health - move.damage);
  victim.meter = Math.min(FIGHTER.maxMeter, victim.meter + 4);
  victim.state = victim.health <= 0 ? STATE_KO : STATE_HIT;
  victim.stateTime = 0;
  victim.vx = attackerFacing * move.knockback;
  victim.flash = 0.14;
  return 'hit';
}

/** Do two fighters' bodies overlap? (Used to keep them from walking through each other.) */
export function bodiesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** Push two overlapping fighters apart so they stand shoulder to shoulder. */
export function separateBodies(a, b) {
  const overlap = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  if (overlap <= 0) return;
  const push = overlap / 2 + 1;
  if (a.x < b.x) {
    a.x -= push;
    b.x += push;
  } else {
    a.x += push;
    b.x -= push;
  }
  clampToArena(a);
  clampToArena(b);
}

export { STEP };
