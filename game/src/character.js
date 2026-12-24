// The courier on foot: movement with weight, sprint stamina, wading, footprints, and the figure renderer
// that also draws NPCs and the scooter rider.

import { TAU, clamp, lerp, lerpAngle } from './math-utils.js';
import { moveEntity, surfaceSpeedFactor } from './collision.js';
import { spawnDust, spawnFootprint, spawnRipple, spawnSplash } from './particles.js';

export const WALK_SPEED = 150;
export const SPRINT_SPEED = 245;
export const PLAYER_RADIUS = 11;
const FOOTSTEP_SPACING = 34;

export const COURIER_LOOK = { shirt: '#2a6f97', pants: '#3b3a52', skin: '#f2c8a0', hair: '#5b3a29', hat: '#f2a93b', scarf: true, satchel: true };

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, facing: Math.PI / 2, stamina: 1, exhausted: false, sprinting: false, swimming: false,
    stepPhase: 0, stepDistance: 0, stepSide: 1, speed: 0,
  };
}

/** Advances the courier by dt seconds. events receives { type: 'step' | 'splash' }. */
export function updatePlayer(player, controls, dt, physics, particles, events) {
  const wantsToMove = controls.moveX !== 0 || controls.moveY !== 0;
  let dirX = controls.moveX;
  let dirY = controls.moveY;
  const dirLength = Math.hypot(dirX, dirY);
  if (dirLength > 0) {
    dirX /= dirLength;
    dirY /= dirLength;
  }

  const factor = surfaceSpeedFactor(physics, player.x, player.y, 'foot');
  const wasSwimming = player.swimming;
  player.swimming = physics.scratch.water === 1;
  if (player.swimming && !wasSwimming) {
    spawnSplash(particles, player.x, player.y);
    events.push({ type: 'splash' });
  }

  const canSprint = wantsToMove && controls.sprint && !player.exhausted && !player.swimming && player.stamina > 0;
  player.sprinting = canSprint;
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - dt * 0.26);
    if (player.stamina <= 0) player.exhausted = true;
  } else {
    player.stamina = Math.min(1, player.stamina + dt * (wantsToMove ? 0.16 : 0.34));
    if (player.exhausted && player.stamina > 0.3) player.exhausted = false;
  }

  const maxSpeed = (player.sprinting ? SPRINT_SPEED : WALK_SPEED) * factor;
  const targetX = dirX * maxSpeed;
  const targetY = dirY * maxSpeed;
  const dx = targetX - player.vx;
  const dy = targetY - player.vy;
  const gap = Math.hypot(dx, dy);
  const push = (wantsToMove ? 1050 : 1500) * dt;
  if (gap <= push) {
    player.vx = targetX;
    player.vy = targetY;
  } else {
    player.vx += (dx / gap) * push;
    player.vy += (dy / gap) * push;
  }

  const hit = moveEntity(physics, player, player.vx * dt, player.vy * dt, PLAYER_RADIUS, 'foot');
  if (hit.hitX) player.vx = 0;
  if (hit.hitY) player.vy = 0;
  player.speed = Math.hypot(player.vx, player.vy);

  if (player.speed > 12) player.facing = lerpAngle(player.facing, Math.atan2(player.vy, player.vx), clamp(dt * 14, 0, 1));

  const stride = player.speed * dt;
  player.stepPhase += stride * (player.sprinting ? 0.07 : 0.08);
  player.stepDistance += stride;
  if (player.stepDistance >= FOOTSTEP_SPACING) {
    player.stepDistance -= FOOTSTEP_SPACING;
    player.stepSide *= -1;
    const px = player.x - Math.sin(player.facing) * player.stepSide * 4;
    const py = player.y + Math.cos(player.facing) * player.stepSide * 4 + 3;
    if (player.swimming) {
      spawnRipple(particles, player.x, player.y + 4, 18, 1.1);
    } else {
      spawnFootprint(particles, px, py, player.facing, physics.scratch.sand ? 0.34 : 0.2);
      if (player.sprinting) spawnDust(particles, player.x - player.vx * 0.05, player.y + 2, -player.vx * 0.1, -8, 4);
    }
    events.push({ type: 'step', swimming: player.swimming, sprinting: player.sprinting });
  }
}

/**
 * Draws a person standing with feet at (x,y).
 * figure: { x, y, facing, phase, moving (0..1), look, time, swimming, seated, scale, alpha }
 */
export function drawFigure(ctx, figure) {
  const { x, y, look, time = 0 } = figure;
  const scale = figure.scale || 1;
  const moving = clamp(figure.moving || 0, 0, 1);
  const q = Math.round((figure.facing ?? Math.PI / 2) / (Math.PI / 4)) * (Math.PI / 4);
  const fx = Math.cos(q);
  const fy = Math.sin(q);
  const px = -fy;
  const py = fx;
  const swing = Math.sin(figure.phase || 0) * moving;
  const bob = figure.seated ? 0 : -Math.abs(Math.sin(figure.phase || 0)) * 1.8 * moving + Math.sin(time * 2.2 + x) * 0.35 * (1 - moving);
  const facingUp = fy < -0.35;
  const facingDown = fy > 0.35;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (figure.alpha !== undefined) ctx.globalAlpha = figure.alpha;

  // soft shadow
  ctx.fillStyle = 'rgba(30,40,20,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 11, 5, 0, 0, TAU);
  ctx.fill();

  // legs
  if (!figure.seated && !figure.swimming) {
    for (const side of [-1, 1]) {
      const stride = swing * side * 6;
      const footX = px * side * 3.6 + fx * stride;
      const footY = py * side * 3.6 + fy * stride * 0.8;
      ctx.strokeStyle = look.pants;
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px * side * 3, -9 + bob + py * side * 1.5);
      ctx.lineTo(footX, footY - 1);
      ctx.stroke();
      ctx.fillStyle = '#2a2230';
      ctx.beginPath();
      ctx.ellipse(footX, footY, 4, 2.8, 0, 0, TAU);
      ctx.fill();
    }
  }

  const bodyY = -12 + bob;
  const drawSatchel = () => {
    if (!look.satchel) return;
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-px * 5, bodyY - 5 - py * 2);
    ctx.lineTo(px * 6, bodyY + 5 + py * 2);
    ctx.stroke();
    const sx = px * 8.5 + fx * -2;
    const sy = bodyY + 4 + py * 3.5;
    ctx.fillStyle = '#8a5a2c';
    ctx.strokeStyle = '#4e3018';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.rect(sx - 4.5, sy - 3.5, 9, 7.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(sx - 1.2, sy - 0.6, 2.4, 2.2);
  };

  const drawArms = () => {
    for (const side of [-1, 1]) {
      const sx = px * side * 8;
      const sy = bodyY - 3 + py * side * 3;
      let hx = sx + fx * -swing * side * 6;
      let hy = sy + 8 + fy * -swing * side * 5 + py * side * 0;
      if (figure.seated) {
        hx = sx + fx * 9;
        hy = sy + 5 + fy * 8;
      }
      ctx.strokeStyle = look.shirt;
      ctx.lineWidth = 4.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = look.skin;
      ctx.beginPath();
      ctx.arc(hx, hy, 2.5, 0, TAU);
      ctx.fill();
    }
  };

  if (facingUp) drawSatchel();

  // torso
  ctx.fillStyle = look.shirt;
  ctx.strokeStyle = 'rgba(20,20,40,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, bodyY, 7.8, 8.6, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.ellipse(-2, bodyY - 3, 4, 4.6, 0, 0, TAU);
  ctx.fill();

  if (!facingUp) drawSatchel();
  drawArms();

  // scarf: collar ring, then a tail that streams behind with the wind of motion
  const neckY = bodyY - 8.5;
  if (look.scarf) {
    ctx.fillStyle = '#d9473f';
    ctx.strokeStyle = '#8f2a24';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, neckY + 1, 7, 3.4, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    const backX = lerp(0, -fx, moving);
    const backY = lerp(1, -fy * 0.8, moving);
    const length = 3.4 + 2.2 * moving;
    const flutter = 0.6 + moving * 1.6;
    const pts = [[px * 4, neckY + 1]];
    for (let k = 1; k <= 6; k++) {
      pts.push([
        px * 4 + backX * k * length + px * Math.sin(time * 10 + k * 0.9 + x * 0.1) * k * 0.55 * flutter,
        neckY + 1 + backY * k * length + Math.sin(time * 9 + k * 1.1) * k * 0.45 * flutter + k * 0.8,
      ]);
    }
    for (const [width, color] of [[5.2, '#8f2a24'], [3.6, '#d9473f']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,200,180,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1] - 1);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1] - 1);
    ctx.stroke();
  }

  // head, hair, cap and face
  const headY = neckY - 8.2;
  ctx.fillStyle = look.skin;
  ctx.strokeStyle = 'rgba(60,30,20,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, headY, 7.4, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = look.hair;
  if (facingUp) {
    ctx.beginPath();
    ctx.arc(0, headY, 7.6, 0, TAU);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(-fx * 1.5, headY - 1 - fy * 0.5, 7.5, Math.PI * 1.02, Math.PI * 1.98);
    ctx.fill();
    if (!facingDown) {
      ctx.beginPath();
      ctx.arc(-fx * 3.4, headY, 5.4, 0, TAU);
      ctx.fill();
    }
  }
  ctx.fillStyle = look.hat;
  ctx.beginPath();
  ctx.arc(0, headY - 1.6, 7.8, Math.PI * 1.05, Math.PI * 1.95);
  ctx.closePath();
  ctx.fill();
  if (!facingUp) {
    ctx.beginPath();
    ctx.ellipse(fx * 5.2, headY - 2 + fy * 2.2, 5.6, 2.4, 0, 0, TAU);
    ctx.fill();
  }
  if (!facingUp) {
    ctx.fillStyle = '#2b2233';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(fx * 3.4 + px * side * 2.6, headY + 0.6 + fy * 2.4, 1.1, 0, TAU);
      ctx.fill();
    }
  }

  if (figure.swimming) {
    ctx.fillStyle = 'rgba(110,215,230,0.62)';
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -5, 12.5, 5.4, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws the player-controlled courier, with a soft cream ring on the ground so you never lose yourself. */
export function drawPlayer(ctx, player, time) {
  const ring = ctx.createRadialGradient(player.x, player.y, 6, player.x, player.y, 26);
  ring.addColorStop(0, 'rgba(255,244,214,0.38)');
  ring.addColorStop(1, 'rgba(255,244,214,0)');
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 2, 26, 12, 0, 0, TAU);
  ctx.fill();
  drawFigure(ctx, {
    x: player.x, y: player.y, facing: player.facing, phase: player.stepPhase,
    moving: clamp(player.speed / SPRINT_SPEED * 1.4, 0, 1), look: COURIER_LOOK, time, swimming: player.swimming,
  });
}
