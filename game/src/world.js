// The match: two fighters, projectiles, sparks and dust, the round timer and the
// best-of-three rounds. The world steps in fixed 1/60 slices and reports what happened
// as events, so the renderer and the sound layer only react, never simulate.

import { FIELD, FIGHTER, MOVES, PROJECTILE, ROUND, STEP } from './config.js';
import {
  STATE_ATTACK, STATE_HIT, STATE_IDLE, STATE_KO, STATE_WIN,
  applyHit, attackBox, bodiesOverlap, canAct, makeFighter, resetFighter,
  separateBodies, startJump, startMove, stepFighter,
} from './fighter.js';
import { makeRng, range } from './random.js';
import { sfxBell, sfxBlock, sfxBurst, sfxFireball, sfxHeavy, sfxIceShard, sfxJab, sfxKo, sfxWin } from './audio.js';

export const PHASE_TITLE = 'title';
export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_WIN = 8;

const START_X_LEFT = 380;
const START_X_RIGHT = 1280 - 380 - FIGHTER.width;

export function makeWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    phase: PHASE_TITLE,
    phaseTime: 0,
    round: 1,
    wins: [0, 0],
    timer: ROUND.timeSeconds,
    fighters: [
      makeFighter(0, 'EMBER', START_X_LEFT, 1, 'ember'),
      makeFighter(1, 'FROST', START_X_RIGHT, -1, 'frost'),
    ],
    projectiles: [],
    particles: [],
    floaters: [], // floating damage numbers
    shake: 0,
    hitstop: 0,
    slowmo: 0,
    banner: '',
    bannerSub: '',
    roundWinner: -1,
    matchWinner: -1,
    best: null,
    embers: [], // ambient drifting motes, purely decorative
    time: 0,
  };
  for (let i = 0; i < 46; i += 1) {
    world.embers.push({
      x: range(rng, 0, FIELD.width),
      y: range(rng, 60, FIELD.height - 80),
      size: range(rng, 1.5, 4),
      speed: range(rng, 6, 26),
      drift: range(rng, -8, 8),
      warm: rng() < 0.5,
      phase: range(rng, 0, Math.PI * 2),
    });
  }
  return world;
}

export function resetMatch(world) {
  world.round = 1;
  world.wins = [0, 0];
  world.roundWinner = -1;
  world.matchWinner = -1;
  world.projectiles = [];
  world.particles = [];
  world.floaters = [];
  world.shake = 0;
  world.hitstop = 0;
  world.slowmo = 0;
  resetRound(world);
  world.phase = PHASE_INTRO;
  world.phaseTime = 0;
  world.banner = `ROUND ${world.round}`;
  world.bannerSub = 'First to 2 round wins takes the duel';
}

export function resetRound(world) {
  resetFighter(world.fighters[0], START_X_LEFT, 1);
  resetFighter(world.fighters[1], START_X_RIGHT, -1);
  world.timer = ROUND.timeSeconds;
  world.projectiles = [];
  world.particles = [];
  world.floaters = [];
  world.shake = 0;
  world.hitstop = 0;
  world.slowmo = 0;
}

export function startMatch(world) {
  resetMatch(world);
  sfxBell();
}

/** One fixed simulation step. `inputs` is [p1Input, p2Input]; each is {left,right,jump,block,jab,heavy,special}. */
export function stepWorld(world, inputs, dt) {
  world.time += dt;
  world.phaseTime += dt;
  updateAmbient(world, dt);

  if (world.hitstop > 0) {
    world.hitstop -= dt;
    return 0;
  }
  const scale = world.slowmo > 0 ? 0.35 : 1;
  if (world.slowmo > 0) world.slowmo -= dt;
  const step = dt * scale;

  let events = 0;
  if (world.phase === PHASE_FIGHT) {
    events |= stepFight(world, inputs, step);
  } else if (world.phase === PHASE_INTRO) {
    if (world.phaseTime >= ROUND.introSeconds) {
      world.phase = PHASE_FIGHT;
      world.phaseTime = 0;
      world.banner = 'FIGHT!';
      world.bannerSub = '';
      sfxBell();
    }
  } else if (world.phase === PHASE_ROUND_END) {
    if (world.phaseTime >= ROUND.roundEndSeconds) {
      if (world.wins[world.roundWinner] >= ROUND.winsToTakeMatch) {
        endMatch(world);
      } else {
        world.round += 1;
        resetRound(world);
        world.phase = PHASE_INTRO;
        world.phaseTime = 0;
        world.banner = `ROUND ${world.round}`;
        world.bannerSub = '';
      }
    }
  }
  updateParticles(world, step);
  updateFloaters(world, step);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - step * 26);
  return events;
}

function stepFight(world, inputs, dt) {
  let events = 0;
  const [a, b] = world.fighters;

  // Face each other while both are standing.
  if (a.state !== STATE_KO && b.state !== STATE_KO) {
    a.facing = a.x < b.x ? 1 : -1;
    b.facing = b.x < a.x ? 1 : -1;
  }

  // Queued actions from held keys.
  for (let i = 0; i < 2; i += 1) {
    const f = world.fighters[i];
    const input = inputs[i];
    if (f.state === STATE_KO) continue;
    if (input.jump) startJump(f);
    if (input.jab) startMove(f, 'jab');
    else if (input.heavy) startMove(f, 'heavy');
    else if (input.special) {
      if (startMove(f, 'special')) {
        if (f.id === 0) sfxFireball();
        else sfxIceShard();
      }
    }
  }

  for (let i = 0; i < 2; i += 1) stepFighter(world.fighters[i], inputs[i], dt);
  if (bodiesOverlap(a, b)) separateBodies(a, b);

  // Melee hits: each attack lands once, in its active window.
  for (let i = 0; i < 2; i += 1) {
    const attacker = world.fighters[i];
    const victim = world.fighters[1 - i];
    if (attacker.state !== STATE_ATTACK || !attacker.move || attacker.moveHasHit) continue;
    if (attacker.move === 'special') continue; // specials land through their projectile
    const box = attackBox(attacker);
    if (!box) continue;
    if (box.x < victim.x + victim.width && box.x + box.w > victim.x && box.y < victim.y + victim.height && box.y + box.h > victim.y) {
      attacker.moveHasHit = true;
      events |= landHit(world, attacker, victim, MOVES[attacker.move], box);
    }
  }

  // Specials launch their projectile at the startup moment.
  for (let i = 0; i < 2; i += 1) {
    const f = world.fighters[i];
    if (f.state === STATE_ATTACK && f.move === 'special' && !f.moveFired && f.stateTime >= MOVES.special.startup) {
      f.moveFired = true;
      world.projectiles.push({
        owner: i,
        kind: f.id === 0 ? 'fire' : 'ice',
        x: f.facing === 1 ? f.x + f.width : f.x - PROJECTILE.width,
        y: f.y + 44,
        vx: f.facing * PROJECTILE.speed,
        life: PROJECTILE.lifeSeconds,
        w: PROJECTILE.width,
        h: PROJECTILE.height,
      });
    }
  }

  // Projectiles fly, fade, and burst on the foe (or on each other).
  for (let i = world.projectiles.length - 1; i >= 0; i -= 1) {
    const p = world.projectiles[i];
    p.x += p.vx * dt;
    p.life -= dt;
    spawnTrail(world, p);
    let dead = p.life <= 0 || p.x < -60 || p.x > FIELD.width + 60;
    if (!dead) {
      const victim = world.fighters[1 - p.owner];
      if (victim.state !== STATE_KO && p.x < victim.x + victim.width && p.x + p.w > victim.x && p.y < victim.y + victim.height && p.y + p.h > victim.y) {
        const move = { ...MOVES.special, damage: PROJECTILE.damage };
        events |= landHit(world, world.fighters[p.owner], victim, move, { x: p.x, y: p.y, w: p.w, h: p.h });
        sfxBurst();
        dead = true;
      }
      // Opposing projectiles cancel each other in a burst.
      for (let j = world.projectiles.length - 1; j >= 0 && !dead; j -= 1) {
        if (j === i) continue;
        const q = world.projectiles[j];
        if (q.owner !== p.owner && p.x < q.x + q.w && p.x + p.w > q.x && p.y < q.y + q.h && p.y + p.h > q.y) {
          burst(world, (p.x + q.x) / 2, (p.y + q.y) / 2, 14, '#ffffff');
          sfxBurst();
          world.projectiles.splice(j, 1);
          dead = true;
        }
      }
    }
    if (dead) {
      burst(world, p.x + p.w / 2, p.y + p.h / 2, 10, p.kind === 'fire' ? '#ff9a3d' : '#7ef0ff');
      world.projectiles.splice(i, 1);
    }
  }

  // The round timer.
  world.timer -= dt;
  if (world.timer <= 0) {
    world.timer = 0;
    const winner = world.fighters[0].health === world.fighters[1].health ? -1 : world.fighters[0].health > world.fighters[1].health ? 0 : 1;
    endRound(world, winner, 'TIME UP');
    return events | EVENT_ROUND_WIN;
  }

  // A knockout ends the round.
  for (let i = 0; i < 2; i += 1) {
    if (world.fighters[i].health <= 0 && world.fighters[i].state === STATE_KO) {
      endRound(world, 1 - i, 'K.O.!');
      return events | EVENT_KO | EVENT_ROUND_WIN;
    }
  }
  return events;
}

function landHit(world, attacker, victim, move, box) {
  const result = applyHit(victim, move, attacker.facing);
  const hx = victim.x + victim.width / 2 - attacker.facing * 10;
  const hy = victim.y + 52;
  if (result === 'block') {
    burst(world, hx, hy, 8, '#cfe8ff');
    sfxBlock();
    addFloater(world, hx, hy - 20, 'BLOCK', '#cfe8ff');
    return EVENT_BLOCK;
  }
  attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + move.meter);
  const colour = attacker.id === 0 ? '#ffb13d' : '#7ef0ff';
  burst(world, hx, hy, move.damage >= 13 ? 22 : 13, colour);
  world.shake = Math.min(14, world.shake + (move.damage >= 13 ? 9 : 5));
  world.hitstop = move.hitstop;
  addFloater(world, hx, hy - 26, `-${move.damage}`, '#ffffff');
  if (move.damage >= 13) sfxHeavy();
  else sfxJab();
  if (victim.health <= 0) {
    world.slowmo = ROUND.koSlowmoSeconds;
    sfxKo();
  }
  return EVENT_HIT;
}

function endRound(world, winner, banner) {
  world.phase = PHASE_ROUND_END;
  world.phaseTime = 0;
  world.banner = banner;
  if (winner >= 0) {
    world.wins[winner] += 1;
    world.roundWinner = winner;
    world.fighters[winner].state = STATE_WIN;
    world.fighters[winner].stateTime = 0;
    world.bannerSub = `${world.fighters[winner].name} takes Round ${world.round}`;
  } else {
    world.roundWinner = -1;
    world.bannerSub = 'A dead-even draw — the round is replayed';
  }
}

function endMatch(world) {
  world.phase = PHASE_MATCH_END;
  world.phaseTime = 0;
  world.matchWinner = world.roundWinner;
  world.banner = `${world.fighters[world.matchWinner].name} WINS!`;
  world.bannerSub = `Final score ${world.wins[0]} — ${world.wins[1]}  ·  Press Enter for a rematch`;
  sfxWin();
}

function spawnTrail(world, p) {
  if (world.rng() < 0.6) return;
  world.particles.push({
    x: p.x + p.w / 2 + (world.rng() - 0.5) * 10,
    y: p.y + p.h / 2 + (world.rng() - 0.5) * 10,
    vx: -p.vx * 0.06,
    vy: (world.rng() - 0.5) * 40,
    life: 0.35,
    maxLife: 0.35,
    size: 3 + world.rng() * 4,
    colour: p.kind === 'fire' ? '#ff8a2a' : '#8fe8ff',
    gravity: 0,
  });
}

export function burst(world, x, y, count, colour) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const speed = 90 + world.rng() * 320;
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.3 + world.rng() * 0.35,
      maxLife: 0.65,
      size: 2 + world.rng() * 5,
      colour: world.rng() < 0.3 ? '#ffffff' : colour,
      gravity: 700,
    });
  }
}

function addFloater(world, x, y, text, colour) {
  world.floaters.push({ x, y, text, colour, life: 0.8, maxLife: 0.8 });
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

function updateFloaters(world, dt) {
  for (let i = world.floaters.length - 1; i >= 0; i -= 1) {
    const f = world.floaters[i];
    f.life -= dt;
    f.y -= 42 * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
}

function updateAmbient(world, dt) {
  for (const m of world.embers) {
    m.y -= m.speed * dt;
    m.x += m.drift * dt + Math.sin(world.time * 0.8 + m.phase) * 6 * dt;
    if (m.y < 40) {
      m.y = FIELD.height - 90;
      m.x = range(world.rng, 0, FIELD.width);
    }
    if (m.x < 0) m.x = FIELD.width;
    if (m.x > FIELD.width) m.x = 0;
  }
}

export { STEP };
