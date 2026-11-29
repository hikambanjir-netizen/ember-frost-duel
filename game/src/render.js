// Everything the eye sees: the dusk arena, the two fighters drawn as bold vector
// characters, projectiles and sparks, the HUD and the screens. The renderer only
// draws the world's state; it never changes a rule.

import { FIELD, FIGHTER, FONT, FONT_DISPLAY, MOVES, PALETTE, ROUND } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END, PHASE_TITLE } from './world.js';
import { STATE_ATTACK, STATE_BLOCK, STATE_HIT, STATE_JUMP, STATE_KO, STATE_WALK, STATE_WIN } from './fighter.js';

/** Draw one frame. `view` is {scale, ox, oy} mapping the 1280x720 arena onto the canvas. */
export function drawWorld(ctx, world, view) {
  ctx.save();
  // Full-bleed backdrop so a short viewport never shows black bars: the same sky
  // gradient across the whole canvas, and the arena floor colour below the ground
  // line on the side strips, so the letterbox reads as a backdrop, not a void.
  const bleed = ctx.createLinearGradient(0, 0, 0, ctx.canvas.height);
  bleed.addColorStop(0, PALETTE.skyTop);
  bleed.addColorStop(0.45, PALETTE.skyMid);
  bleed.addColorStop(0.78, PALETTE.skyLow);
  bleed.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = bleed;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const groundScreenY = view.oy + FIELD.groundY * view.scale;
  const arenaScreenW = FIELD.width * view.scale;
  ctx.fillStyle = PALETTE.arenaStoneDark;
  ctx.fillRect(0, groundScreenY, view.ox, ctx.canvas.height - groundScreenY);
  ctx.fillRect(view.ox + arenaScreenW, groundScreenY, view.ox + 1, ctx.canvas.height - groundScreenY);
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.scale, view.scale);
  // Screen shake: a deterministic wobble from the match clock, so a staged frame is stable.
  if (world.shake > 0.2) {
    const t = world.time * 91;
    ctx.translate(Math.sin(t * 1.7) * world.shake * 0.6, Math.cos(t * 2.3) * world.shake * 0.4);
  }
  drawBackground(ctx, world);
  drawArena(ctx, world);
  drawMotes(ctx, world);
  for (const f of world.fighters) drawFighter(ctx, world, f);
  for (const p of world.projectiles) drawProjectile(ctx, p, world.time);
  drawParticles(ctx, world);
  drawFloaters(ctx, world);
  drawHud(ctx, world);
  drawBanner(ctx, world);
  if (world.phase === PHASE_TITLE) drawTitle(ctx, world);
  if (world.phase === PHASE_MATCH_END) drawMatchEnd(ctx, world);
  if (world.helpOpen) drawHelp(ctx, world);
  if (world.paused) drawPaused(ctx, world);
  drawVignette(ctx);
  ctx.restore();
}

function drawBackground(ctx, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.45, PALETTE.skyMid);
  sky.addColorStop(0.78, PALETTE.skyLow);
  sky.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // A low ember sun sinking between the peaks.
  const sunX = FIELD.width / 2;
  const sunY = 468;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.85)');
  glow.addColorStop(0.35, 'rgba(255, 120, 50, 0.35)');
  glow.addColorStop(1, 'rgba(255, 120, 50, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
  ctx.fill();

  // Two ridges of mountains, far and near, clipped to the arena so no peak
  // overshoots the edge and spills onto the backdrop strips.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, FIELD.width, FIELD.height);
  ctx.clip();
  drawRidge(ctx, 0, 470, 120, PALETTE.mountainFar, world.seed);
  drawRidge(ctx, 0, 520, 90, PALETTE.mountainNear, world.seed + 5);
  ctx.restore();

  // Early stars in the upper sky.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  for (let i = 0; i < 40; i += 1) {
    const x = ((i * 373) % 1280);
    const y = ((i * 197) % 180) + 8;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(world.time * 1.3 + i));
    ctx.globalAlpha = 0.25 * tw;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawRidge(ctx, x0, baseY, amp, colour, seed) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-10, FIELD.height);
  ctx.lineTo(-10, baseY);
  let x = -10;
  let i = 0;
  while (x < FIELD.width + 10) {
    const peak = baseY - ((seed * 31 + i * 97) % 100) / 100 * amp - 20;
    ctx.lineTo(x + 90, peak);
    ctx.lineTo(x + 180, baseY - ((seed * 17 + i * 53) % 60));
    x += 180;
    i += 1;
  }
  ctx.lineTo(FIELD.width + 10, FIELD.height);
  ctx.closePath();
  ctx.fill();
}

function drawArena(ctx, world) {
  // The stone duelling platform.
  ctx.fillStyle = PALETTE.arenaStone;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.arenaStoneDark;
  ctx.fillRect(0, FIELD.groundY + 34, FIELD.width, FIELD.height - FIELD.groundY - 34);
  ctx.strokeStyle = PALETTE.arenaTrim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY);
  ctx.lineTo(FIELD.width, FIELD.groundY);
  ctx.stroke();
  // Flagstones.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let x = 80; x < FIELD.width; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, FIELD.groundY + 4);
    ctx.lineTo(x - 24, FIELD.height);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY + 34);
  ctx.lineTo(FIELD.width, FIELD.groundY + 34);
  ctx.stroke();
  // The centre duel mark: a ring where the first clash happens.
  ctx.strokeStyle = PALETTE.floorLine;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(FIELD.width / 2, FIELD.groundY + 22, 150, 16, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.floorLine;
  ctx.beginPath();
  ctx.arc(FIELD.width / 2, FIELD.groundY + 22, 6, 0, Math.PI * 2);
  ctx.fill();

  // Torches at both ends, flames flickering with the match clock.
  drawTorch(ctx, 90, world.time);
  drawTorch(ctx, FIELD.width - 90, world.time);
}

function drawTorch(ctx, x, time) {
  const flick = Math.sin(time * 9 + x) * 4 + Math.sin(time * 17 + x * 2) * 2;
  ctx.fillStyle = '#241a12';
  ctx.fillRect(x - 5, FIELD.groundY - 96, 10, 96);
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(x - 11, FIELD.groundY - 100, 22, 10);
  const flame = ctx.createRadialGradient(x, FIELD.groundY - 128 + flick, 2, x, FIELD.groundY - 128 + flick, 34);
  flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
  flame.addColorStop(0.5, 'rgba(255, 120, 40, 0.6)');
  flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(x, FIELD.groundY - 126 + flick, 16, 26 + flick, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawMotes(ctx, world) {
  for (const m of world.embers) {
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(world.time * 1.6 + m.phase));
    ctx.globalAlpha = 0.5 * tw;
    ctx.fillStyle = m.warm ? '#ffb13d' : '#8fe8ff';
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- Fighters ----

function drawFighter(ctx, world, f) {
  const cx = f.x + f.width / 2;
  const ground = FIELD.groundY;
  const bob = f.state === STATE_WALK ? Math.abs(Math.sin(world.time * 11 + f.animSeed)) * 3 : Math.sin(world.time * 2.2 + f.animSeed) * 2;
  const isEmber = f.id === 0;

  ctx.save();
  ctx.translate(cx, ground);
  ctx.scale(f.facing, 1);

  // Ground shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 42, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (f.state === STATE_KO) {
    drawKoBody(ctx, f, isEmber);
    ctx.restore();
    return;
  }

  const jumpLift = f.onGround ? 0 : (ground - (f.y + f.height));
  ctx.translate(0, -jumpLift + bob * 0.4);

  const lean = f.state === STATE_HIT ? -0.22 : f.state === STATE_WALK ? 0.1 : 0.04;
  ctx.rotate(lean);

  drawLegs(ctx, world, f, isEmber);
  drawTorso(ctx, world, f, isEmber);
  drawArms(ctx, world, f, isEmber);
  drawHead(ctx, world, f, isEmber);

  // Block shield.
  if (f.state === STATE_BLOCK) {
    ctx.strokeStyle = isEmber ? 'rgba(255, 150, 60, 0.85)' : 'rgba(140, 230, 255, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(34, -66, 44, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.stroke();
    ctx.fillStyle = isEmber ? 'rgba(255, 120, 40, 0.12)' : 'rgba(120, 220, 255, 0.12)';
    ctx.beginPath();
    ctx.arc(34, -66, 44, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.lineTo(34, -66);
    ctx.closePath();
    ctx.fill();
  }

  // Hit flash: a brief coloured glint over the torso, never a white-out.
  if (f.flash > 0) {
    ctx.globalAlpha = Math.min(0.45, f.flash * 3);
    ctx.fillStyle = isEmber ? '#ffb13d' : '#8fe8ff';
    ctx.beginPath();
    ctx.ellipse(0, -72, 28, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawLegs(ctx, world, f, isEmber) {
  const swing = f.state === STATE_WALK ? Math.sin(world.time * 11 + f.animSeed) * 12 : 0;
  const dark = isEmber ? '#5a1408' : '#0e2a4d';
  const trim = isEmber ? '#e8501e' : '#3ec6ff';
  ctx.strokeStyle = dark;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  // Back leg.
  ctx.beginPath();
  ctx.moveTo(-6, -52);
  ctx.lineTo(-14 - swing, 0);
  ctx.stroke();
  // Front leg.
  ctx.beginPath();
  ctx.moveTo(6, -52);
  ctx.lineTo(16 + swing, 0);
  ctx.stroke();
  // Boots.
  ctx.fillStyle = trim;
  ctx.fillRect(-22 - swing, -6, 18, 7);
  ctx.fillRect(8 + swing, -6, 18, 7);
}

function drawTorso(ctx, world, f, isEmber) {
  const main = isEmber ? '#c22a1a' : '#1e6fd9';
  const light = isEmber ? '#ff7a2a' : '#5ec8ff';
  const dark = isEmber ? '#7a1608' : '#123a6e';
  // Torso: a bold armoured chest.
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(-20, -108);
  ctx.quadraticCurveTo(0, -116, 20, -108);
  ctx.lineTo(24, -52);
  ctx.lineTo(-24, -52);
  ctx.closePath();
  ctx.fill();
  // Chest plate highlight and belt.
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.moveTo(-20, -108);
  ctx.quadraticCurveTo(0, -116, 20, -108);
  ctx.lineTo(16, -88);
  ctx.lineTo(-16, -88);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = dark;
  ctx.fillRect(-24, -58, 48, 8);
  // Shoulder guards.
  ctx.fillStyle = isEmber ? '#ff9a3d' : '#b8f1ff';
  ctx.beginPath();
  ctx.arc(-20, -102, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(20, -102, 11, 0, Math.PI * 2);
  ctx.fill();
  // Ember's flame crest on the chest / Frost's ice crystal.
  if (isEmber) {
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    ctx.moveTo(0, -96);
    ctx.quadraticCurveTo(10, -82, 0, -70);
    ctx.quadraticCurveTo(-10, -82, 0, -96);
    ctx.fill();
  } else {
    ctx.fillStyle = '#dff8ff';
    ctx.beginPath();
    ctx.moveTo(0, -98);
    ctx.lineTo(8, -82);
    ctx.lineTo(0, -68);
    ctx.lineTo(-8, -82);
    ctx.closePath();
    ctx.fill();
  }
}

function drawArms(ctx, world, f, isEmber) {
  const main = isEmber ? '#c22a1a' : '#1e6fd9';
  const glove = isEmber ? '#ff9a3d' : '#b8f1ff';
  const t = f.stateTime;
  let front = { x: 26, y: -72 }; // front fist rest position
  let back = { x: -24, y: -70 };
  let frontLen = 30;
  if (f.state === STATE_ATTACK && f.move) {
    if (f.move === 'jab') {
      const extend = t < MOVES.jab.startup ? 0 : 1;
      front = { x: 26 + extend * 44, y: -76 };
      frontLen = 34;
    } else if (f.move === 'heavy') {
      if (t < MOVES.heavy.startup) {
        front = { x: 18, y: -122 };
        back = { x: -14, y: -120 };
      } else {
        front = { x: 34, y: -58 };
        back = { x: 26, y: -66 };
      }
      frontLen = 36;
    } else if (f.move === 'special') {
      front = { x: 40, y: -84 };
      back = { x: 30, y: -96 };
      frontLen = 30;
      // The gathering orb at the casting hand.
      const pulse = 0.7 + 0.3 * Math.sin(world.time * 14);
      const orb = ctx.createRadialGradient(front.x + 16, front.y, 2, front.x + 16, front.y, 22 * pulse);
      orb.addColorStop(0, isEmber ? 'rgba(255, 230, 150, 0.95)' : 'rgba(220, 250, 255, 0.95)');
      orb.addColorStop(0.5, isEmber ? 'rgba(255, 120, 40, 0.7)' : 'rgba(120, 220, 255, 0.7)');
      orb.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(front.x + 16, front.y, 22 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (f.state === STATE_WIN) {
    front = { x: 22, y: -128 };
    back = { x: -18, y: -100 };
  } else if (f.state === STATE_HIT) {
    front = { x: 30, y: -100 };
    back = { x: -26, y: -96 };
  } else if (f.state === STATE_JUMP) {
    front = { x: 28, y: -92 };
    back = { x: -24, y: -92 };
  } else if (f.state === STATE_BLOCK) {
    front = { x: 30, y: -78 };
    back = { x: 26, y: -62 };
  }
  // Back arm.
  ctx.strokeStyle = main;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, -96);
  ctx.lineTo(back.x, back.y);
  ctx.stroke();
  // Front arm.
  ctx.beginPath();
  ctx.moveTo(16, -96);
  ctx.lineTo(front.x, front.y);
  ctx.stroke();
  // Fists.
  ctx.fillStyle = glove;
  ctx.beginPath();
  ctx.arc(back.x, back.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(front.x, front.y, 9, 0, Math.PI * 2);
  ctx.fill();
  // A hot glow on the extended jab fist.
  if (f.state === STATE_ATTACK && f.move === 'jab' && t >= MOVES.jab.startup) {
    ctx.fillStyle = isEmber ? 'rgba(255, 160, 60, 0.5)' : 'rgba(140, 230, 255, 0.5)';
    ctx.beginPath();
    ctx.arc(front.x, front.y, 15, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHead(ctx, world, f, isEmber) {
  const skin = isEmber ? '#f2b28a' : '#dfe9f5';
  // Neck and head.
  ctx.fillStyle = skin;
  ctx.fillRect(-7, -128, 14, 14);
  ctx.beginPath();
  ctx.arc(2, -132, 17, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: a determined glare toward the foe.
  ctx.fillStyle = '#14101c';
  ctx.fillRect(8, -136, 6, 4);
  ctx.fillRect(8, -128, 6, 3);
  if (isEmber) {
    // Flame crest hair, flickering.
    const flick = Math.sin(world.time * 10 + f.animSeed) * 2;
    ctx.fillStyle = '#ff6a2a';
    ctx.beginPath();
    ctx.moveTo(-14, -138);
    ctx.quadraticCurveTo(-18, -162 + flick, -6, -152);
    ctx.quadraticCurveTo(-2, -166 + flick, 4, -152);
    ctx.quadraticCurveTo(12, -160 + flick, 16, -140);
    ctx.quadraticCurveTo(8, -148, 0, -146);
    ctx.quadraticCurveTo(-8, -148, -14, -138);
    ctx.fill();
    // Headband.
    ctx.fillStyle = '#ffd23d';
    ctx.fillRect(-15, -142, 32, 4);
  } else {
    // Hood and ice crown.
    ctx.fillStyle = '#123a6e';
    ctx.beginPath();
    ctx.arc(0, -134, 20, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(20, -118, 12, -112);
    ctx.lineTo(-14, -112);
    ctx.quadraticCurveTo(-20, -120, -19, -134);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b8f1ff';
    ctx.beginPath();
    ctx.moveTo(-8, -152);
    ctx.lineTo(-2, -166);
    ctx.lineTo(4, -152);
    ctx.lineTo(10, -164);
    ctx.lineTo(16, -150);
    ctx.lineTo(6, -146);
    ctx.lineTo(-6, -146);
    ctx.closePath();
    ctx.fill();
  }
}

function drawKoBody(ctx, f, isEmber) {
  // Lying flat on the stones, stars circling.
  const main = isEmber ? '#c22a1a' : '#1e6fd9';
  ctx.rotate(f.facing === 1 ? 0.12 : -0.12);
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.ellipse(-8, -12, 52, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isEmber ? '#ff9a3d' : '#b8f1ff';
  ctx.beginPath();
  ctx.arc(48, -14, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14101c';
  ctx.fillRect(44, -18, 5, 3);
  ctx.fillRect(52, -18, 5, 3);
  ctx.strokeStyle = isEmber ? '#5a1408' : '#0e2a4d';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-52, -10);
  ctx.lineTo(-64, 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-52, -14);
  ctx.lineTo(-66, -4);
  ctx.stroke();
}

function drawProjectile(ctx, p, time) {
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  ctx.save();
  if (p.kind === 'fire') {
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 40);
    glow.addColorStop(0, 'rgba(255, 230, 150, 0.95)');
    glow.addColorStop(0.45, 'rgba(255, 120, 40, 0.75)');
    glow.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    // Flame tongue trailing behind.
    ctx.fillStyle = 'rgba(255, 110, 40, 0.8)';
    ctx.beginPath();
    ctx.moveTo(cx - Math.sign(p.vx) * 14, cy);
    ctx.quadraticCurveTo(cx - Math.sign(p.vx) * 34, cy - 10 + Math.sin(time * 20) * 4, cx - Math.sign(p.vx) * 48, cy);
    ctx.quadraticCurveTo(cx - Math.sign(p.vx) * 34, cy + 10, cx - Math.sign(p.vx) * 14, cy);
    ctx.fill();
  } else {
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 36);
    glow.addColorStop(0, 'rgba(230, 250, 255, 0.95)');
    glow.addColorStop(0.5, 'rgba(120, 220, 255, 0.6)');
    glow.addColorStop(1, 'rgba(120, 220, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 36, 0, Math.PI * 2);
    ctx.fill();
    // A spinning ice shard.
    ctx.fillStyle = '#dff8ff';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * 6);
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 20);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.5 + p.life / p.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world) {
  ctx.textAlign = 'center';
  ctx.font = `900 26px ${FONT_DISPLAY}`;
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.colour;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// ---- HUD ----

function drawHud(ctx, world) {
  const [a, b] = world.fighters;
  drawHealthBar(ctx, 36, 28, a, false);
  drawHealthBar(ctx, FIELD.width - 36, 28, b, true);
  drawTimer(ctx, world);
  drawRoundPips(ctx, world);
}

function drawHealthBar(ctx, x, y, f, rightAligned) {
  const w = 480;
  const h = 26;
  const bx = rightAligned ? x - w : x;
  // Frame.
  ctx.fillStyle = 'rgba(10, 6, 20, 0.7)';
  ctx.fillRect(bx - 4, y - 4, w + 8, h + 8);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(bx - 4, y - 4, w + 8, h + 8);
  // Ghost of recent damage, then the live bar.
  const frac = Math.max(0, f.health / FIGHTER.maxHealth);
  const grad = ctx.createLinearGradient(bx, y, bx + w, y);
  grad.addColorStop(0, f.id === 0 ? '#ff8a2a' : '#3ec6ff');
  grad.addColorStop(1, f.id === 0 ? '#ffd23d' : '#b8f1ff');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(bx, y, w, h);
  ctx.fillStyle = frac < 0.25 ? PALETTE.healthLow : grad;
  if (rightAligned) ctx.fillRect(bx + w * (1 - frac), y, w * frac, h);
  else ctx.fillRect(bx, y, w * frac, h);
  // Name and meter.
  ctx.font = `900 22px ${FONT_DISPLAY}`;
  ctx.textAlign = rightAligned ? 'right' : 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(f.name, rightAligned ? bx + w : bx, y + h + 26);
  ctx.shadowBlur = 0;
  // Meter bar under the health.
  const mw = 260;
  const mx = rightAligned ? bx + w - mw : bx;
  const my = y + h + 34;
  ctx.fillStyle = 'rgba(10, 6, 20, 0.7)';
  ctx.fillRect(mx - 2, my - 2, mw + 4, 12);
  ctx.fillStyle = f.meter >= 25 ? PALETTE.meter : 'rgba(126, 240, 255, 0.45)';
  ctx.fillRect(mx, my, mw * (f.meter / FIGHTER.maxMeter), 8);
  ctx.font = `700 13px ${FONT}`;
  if (f.meter >= 25) {
    ctx.fillStyle = PALETTE.meter;
    ctx.fillText('SPECIAL READY', mx, my + 26);
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('METER', mx, my + 26);
  }
  ctx.textAlign = 'left';
}

function drawTimer(ctx, world) {
  const cx = FIELD.width / 2;
  const cy = 52;
  ctx.fillStyle = 'rgba(10, 6, 20, 0.75)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 34);
  ctx.lineTo(cx + 40, cy);
  ctx.lineTo(cx, cy + 34);
  ctx.lineTo(cx - 40, cy);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const seconds = Math.max(0, Math.ceil(world.timer));
  ctx.font = `900 30px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = seconds <= 10 && world.phase === PHASE_FIGHT ? '#ff5a4a' : PALETTE.text;
  ctx.fillText(String(seconds), cx, cy + 11);
}

function drawRoundPips(ctx, world) {
  const cx = FIELD.width / 2;
  const cy = 106;
  for (let i = 0; i < 2; i += 1) {
    for (let r = 0; r < ROUND.winsToTakeMatch; r += 1) {
      const x = cx + (i === 0 ? -26 - r * 22 : 26 + r * 22);
      ctx.fillStyle = world.wins[i] > r ? (i === 0 ? '#ff9a3d' : '#7ef0ff') : 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(x, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'center';
  ctx.fillText(`ROUND ${world.round}`, cx, cy + 26);
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const show =
    world.phase === PHASE_INTRO ||
    world.phase === PHASE_ROUND_END ||
    (world.phase === PHASE_FIGHT && world.phaseTime < 0.9 && world.banner === 'FIGHT!');
  // The match-end screen draws its own banner; the shared one would double up on it.
  if (!show || world.phase === PHASE_MATCH_END) return;
  const t = Math.min(1, world.phaseTime * 4);
  const scale = 0.8 + 0.2 * t;
  ctx.save();
  ctx.translate(FIELD.width / 2, 300);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, t * 1.4);
  ctx.font = `900 84px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = world.banner === 'K.O.!' ? '#ff2a1a' : 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = world.banner === 'K.O.!' ? '#ff3b30' : PALETTE.text;
  ctx.fillText(world.banner, 0, 0);
  ctx.shadowBlur = 0;
  if (world.bannerSub) {
    ctx.font = `700 26px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(world.bannerSub, 0, 44);
  }
  ctx.restore();
}

// ---- Screens ----

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10, 6, 24, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const cx = FIELD.width / 2;
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(cx, 218);
  ctx.font = `900 96px ${FONT_DISPLAY}`;
  ctx.shadowColor = 'rgba(255, 110, 40, 0.9)';
  ctx.shadowBlur = 34;
  const grad = ctx.createLinearGradient(-340, 0, 340, 0);
  grad.addColorStop(0, '#ff6a2a');
  grad.addColorStop(0.5, '#ffd23d');
  grad.addColorStop(1, '#3ec6ff');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER & FROST', 0, 0);
  ctx.shadowBlur = 0;
  ctx.font = `900 34px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('— TWIN FLAME DUEL —', 0, 48);
  ctx.restore();

  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Two players · One keyboard · First to 2 round wins', cx, 320);

  drawControlsCard(ctx, 300, 360, 'PLAYER 1 — EMBER', ['A / D — move', 'W — jump', 'S — block', 'F — jab   G — heavy', 'H — fireball (special)'], '#ff8a2a');
  drawControlsCard(ctx, 700, 360, 'PLAYER 2 — FROST', ['← / → — move', '↑ — jump', '↓ — block', 'K — jab   L — heavy', '; — ice shard (special)'], '#3ec6ff');

  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.font = `900 30px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffd23d';
  ctx.fillText('PRESS ENTER TO FIGHT', cx, 560);
  ctx.globalAlpha = 1;
  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('I — how to play · M — mute · P — pause', cx, 596);
  if (world.best) {
    ctx.font = `700 18px ${FONT}`;
    ctx.fillStyle = '#ffd23d';
    ctx.fillText(world.best, cx, 628);
  }
}

function drawControlsCard(ctx, x, y, title, lines, accent) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, 280, 154);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, 280, 154);
  ctx.textAlign = 'left';
  ctx.font = `900 19px ${FONT_DISPLAY}`;
  ctx.fillStyle = accent;
  ctx.fillText(title, x + 16, y + 30);
  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  lines.forEach((line, i) => ctx.fillText(line, x + 16, y + 58 + i * 22));
  ctx.textAlign = 'center';
}

function drawHelp(ctx, world) {
  ctx.fillStyle = 'rgba(8, 4, 18, 0.88)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const cx = FIELD.width / 2;
  ctx.textAlign = 'center';
  ctx.font = `900 44px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('HOW TO DUEL', cx, 120);
  const rows = [
    ['JAB', 'Fast, short reach, 6 damage. Mash it up close.'],
    ['HEAVY', 'Slow, long reach, 13 damage and big knockback.'],
    ['SPECIAL', 'A fireball / ice shard for 10 damage. Costs 25 meter —', 'meter grows as you deal and take hits.'],
    ['BLOCK', 'Hold to cut damage to a fifth. You cannot walk while blocking.'],
    ['ROUND', '60 seconds. Higher health wins a timeout. First to 2 rounds', 'takes the duel. Projectiles cancel each other out.'],
  ];
  ctx.font = `700 20px ${FONT}`;
  let y = 190;
  for (const row of rows) {
    ctx.fillStyle = '#ffd23d';
    ctx.textAlign = 'right';
    ctx.fillText(row[0], cx - 220, y);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.fillText(row[1], cx - 200, y);
    y += 30;
    if (row[2]) {
      ctx.fillText(row[2], cx - 200, y);
      y += 30;
    }
  }
  ctx.textAlign = 'center';
  ctx.font = `900 24px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffd23d';
  ctx.fillText('Press I or Enter to return to the fight', cx, y + 40);
}

function drawPaused(ctx, world) {
  ctx.fillStyle = 'rgba(8, 4, 18, 0.7)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.font = `900 56px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('PAUSED', FIELD.width / 2, 340);
  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P to resume · R to restart the match', FIELD.width / 2, 384);
}

function drawMatchEnd(ctx, world) {
  ctx.fillStyle = 'rgba(10, 6, 24, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const cx = FIELD.width / 2;
  ctx.textAlign = 'center';
  const winner = world.fighters[world.matchWinner];
  ctx.font = `900 30px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('THE DUEL IS DECIDED', cx, 170);
  ctx.font = `900 72px ${FONT_DISPLAY}`;
  ctx.fillStyle = winner && winner.id === 0 ? '#ff8a2a' : '#3ec6ff';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 24;
  ctx.fillText(`${winner ? winner.name : ''} WINS THE DUEL`, cx, 250);
  ctx.shadowBlur = 0;
  ctx.font = `700 26px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`Final score  ${world.wins[0]} — ${world.wins[1]}`, cx, 300);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.font = `900 28px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffd23d';
  ctx.fillText('PRESS ENTER FOR A REMATCH', cx, 380);
  ctx.globalAlpha = 1;
}

function drawVignette(ctx) {
  const v = ctx.createRadialGradient(640, 360, 320, 640, 360, 780);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(8, 4, 18, 0.45)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}
