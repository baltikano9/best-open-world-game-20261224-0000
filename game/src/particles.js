// Short-lived visual particles: dust, footprints, ripples, sparks, bloom rings, fireworks and confetti.

import { TAU, clamp } from './math-utils.js';
import { createRng, rangeOf } from './random.js';

const MAX_PARTICLES = 1500;

export function createParticleSystem(seed) {
  return { list: [], rng: createRng(seed) };
}

function add(system, particle) {
  system.list.push(particle);
  if (system.list.length > MAX_PARTICLES) system.list.shift();
}

export function spawnDust(system, x, y, vx, vy, size = 7, color = 'rgba(214,184,132,') {
  add(system, { type: 'dust', x, y, vx, vy, life: 0, max: rangeOf(system.rng, 0.5, 0.9), size, color });
}

export function spawnFootprint(system, x, y, angle, shade = 0.28) {
  add(system, { type: 'print', x, y, vx: 0, vy: 0, life: 0, max: 6, size: 3.2, angle, shade });
}

export function spawnRipple(system, x, y, size = 16, max = 1.4) {
  add(system, { type: 'ripple', x, y, vx: 0, vy: 0, life: 0, max, size });
}

export function spawnSplash(system, x, y) {
  for (let i = 0; i < 4; i++) {
    const a = system.rng() * TAU;
    add(system, { type: 'drop', x, y, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40 - 30, life: 0, max: 0.5, size: 2.6 });
  }
  spawnRipple(system, x, y, 14, 0.9);
}

export function spawnSparkle(system, x, y, color = '#fff2a8') {
  for (let i = 0; i < 12; i++) {
    const a = system.rng() * TAU;
    const s = rangeOf(system.rng, 30, 120);
    add(system, { type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0, max: rangeOf(system.rng, 0.6, 1.2), size: rangeOf(system.rng, 2, 4), color, grav: 40 });
  }
}

export function spawnBloomRing(system, x, y, max = 1.2, size = 120) {
  add(system, { type: 'ring', x, y, vx: 0, vy: 0, life: 0, max, size });
}

export function spawnFlameBurst(system, x, y) {
  for (let i = 0; i < 36; i++) {
    const a = system.rng() * TAU;
    const s = rangeOf(system.rng, 40, 190);
    add(system, { type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, life: 0, max: rangeOf(system.rng, 0.8, 1.7), size: rangeOf(system.rng, 2.5, 5), color: system.rng() < 0.5 ? '#ffd36a' : '#ff8a2a', grav: -20 });
  }
  spawnBloomRing(system, x, y, 1.4, 150);
}

/** A rocket rising from (x,y) that bursts into colored sparks at the height `rise` pixels above. */
export function spawnRocket(system, x, y, rise, color) {
  add(system, { type: 'rocket', x, y, vx: rangeOf(system.rng, -14, 14), vy: -rise / 1.1, life: 0, max: 1.1, size: 3, color });
}

export function spawnBurst(system, x, y, color) {
  const count = 54;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + system.rng() * 0.1;
    const s = rangeOf(system.rng, 90, 190);
    add(system, { type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: rangeOf(system.rng, 1.2, 2.0), size: rangeOf(system.rng, 2.4, 4), color, grav: 70, trail: true });
  }
}

export function spawnConfetti(system, x, y) {
  const colors = ['#ffd36a', '#ff7a59', '#6fd6d8', '#ff8fb3', '#b79bff', '#ffffff'];
  for (let i = 0; i < 4; i++) {
    add(system, { type: 'confetti', x: x + rangeOf(system.rng, -300, 300), y: y - 300, vx: rangeOf(system.rng, -20, 20), vy: rangeOf(system.rng, 40, 100), life: 0, max: 5, size: rangeOf(system.rng, 4, 7), color: colors[Math.floor(system.rng() * colors.length)], spin: system.rng() * TAU });
  }
}

export function updateParticles(system, dt) {
  const list = system.list;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life += dt;
    if (p.life >= p.max) {
      if (p.type === 'rocket') spawnBurst(system, p.x, p.y, p.color);
      list.splice(i, 1);
      continue;
    }
    if (p.type === 'dust') {
      p.vx *= 1 - 2.2 * dt;
      p.vy *= 1 - 2.2 * dt;
      p.size += 10 * dt;
    } else if (p.type === 'spark') {
      p.vy += (p.grav || 0) * dt;
      p.vx *= 1 - 0.8 * dt;
    } else if (p.type === 'confetti') {
      p.spin += 6 * dt;
      p.x += Math.sin(p.spin) * 30 * dt;
    } else if (p.type === 'drop') {
      p.vy += 160 * dt;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

/** Marks and ripples that lie on the ground, drawn under people and objects (world space). */
export function drawGroundParticles(ctx, system, view) {
  for (const p of system.list) {
    if (p.x < view.x0 || p.x > view.x1 || p.y < view.y0 || p.y > view.y1) continue;
    const t = p.life / p.max;
    if (p.type === 'print') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = `rgba(70,50,30,${p.shade * (1 - t)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 2.6, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else if (p.type === 'ripple') {
      ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - t)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * (0.3 + t), p.size * (0.3 + t) * 0.55, 0, 0, TAU);
      ctx.stroke();
    }
  }
}

/** Airborne particles drawn above everything (world space). */
export function drawAirParticles(ctx, system, view) {
  for (const p of system.list) {
    if (p.type === 'print' || p.type === 'ripple') continue;
    if (p.x < view.x0 - 60 || p.x > view.x1 + 60 || p.y < view.y0 - 400 || p.y > view.y1 + 60) continue;
    const t = p.life / p.max;
    if (p.type === 'dust') {
      ctx.fillStyle = `${p.color}${0.42 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    } else if (p.type === 'drop') {
      ctx.fillStyle = `rgba(255,255,255,${1 - t})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    } else if (p.type === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.globalAlpha = clamp(1 - t * 0.3, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else if (p.type === 'ring') {
      ctx.strokeStyle = `rgba(255,214,120,${0.8 * (1 - t)})`;
      ctx.lineWidth = 6 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * Math.sqrt(t), 0, TAU);
      ctx.stroke();
    }
  }
  // additive glow pass for sparks and rockets
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of system.list) {
    if (p.type !== 'spark' && p.type !== 'rocket') continue;
    if (p.x < view.x0 - 60 || p.x > view.x1 + 60 || p.y < view.y0 - 400 || p.y > view.y1 + 60) continue;
    const t = p.life / p.max;
    ctx.globalAlpha = clamp(1 - t * t, 0, 1);
    ctx.fillStyle = p.color;
    if (p.trail) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * 0.7;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.06, p.y - p.vy * 0.06);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.type === 'rocket' ? 1 : 1 - t * 0.4), 0, TAU);
    ctx.fill();
    ctx.globalAlpha *= 0.3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * 3.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}
