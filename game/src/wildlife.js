// Gentle wildlife: flocking birds, grazing sheep that drift away from the courier, and fish ripples on the water.

import { TAU, clamp } from './math-utils.js';
import { createRng, rangeOf } from './random.js';
import { SHEEP_MEADOW } from './world-layout.js';
import { TERRAIN_BIT, terrainBitsAt } from './terrain-grid.js';
import { canOccupy } from './collision.js';
import { spawnRipple, spawnSplash } from './particles.js';

const FLOCK_HOMES = [
  { x: 800, y: 2300, rx: 520, ry: 380, speed: 0.09 },
  { x: 3000, y: 1500, rx: 700, ry: 420, speed: 0.07 },
  { x: 1500, y: 1000, rx: 480, ry: 300, speed: 0.11 },
  { x: 3600, y: 2900, rx: 420, ry: 260, speed: 0.08 },
];

export function createWildlife(seed) {
  const rng = createRng(seed + 99);
  const flocks = FLOCK_HOMES.map((home, i) => ({
    ...home,
    phase: rng() * TAU,
    birds: Array.from({ length: 6 + (i % 3) }, () => ({ ox: rangeOf(rng, -46, 46), oy: rangeOf(rng, -30, 30), flap: rng() * TAU, bob: rng() * TAU })),
  }));
  const sheep = Array.from({ length: 15 }, () => {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * SHEEP_MEADOW.r;
    const x = SHEEP_MEADOW.x + Math.cos(a) * d;
    const y = SHEEP_MEADOW.y + Math.sin(a) * d * 0.7;
    return { x, y, homeX: x, homeY: y, targetX: x, targetY: y, wait: rng() * 4, facing: rng() < 0.5 ? 1 : -1, graze: rng() * TAU, size: rangeOf(rng, 0.9, 1.15) };
  });
  return { flocks, sheep, fishTimer: 0.5, rng, time: 0 };
}

export function birdPosition(flock, bird, time) {
  const t = time * flock.speed + flock.phase;
  return {
    x: flock.x + Math.cos(t) * flock.rx + bird.ox + Math.sin(time * 0.6 + bird.bob) * 6,
    y: flock.y + Math.sin(t * 1.3) * flock.ry + bird.oy + Math.cos(time * 0.7 + bird.bob) * 5,
    heading: Math.atan2(Math.cos(t * 1.3) * flock.ry * 1.3, -Math.sin(t) * flock.rx),
  };
}

export function updateWildlife(wl, dt, player, physics, particles, view) {
  wl.time += dt;
  for (const s of wl.sheep) {
    s.graze += dt * 3;
    const dx = s.x - player.x;
    const dy = s.y - player.y;
    const fear = Math.hypot(dx, dy);
    if (fear < 110) {
      s.targetX = s.x + (dx / (fear + 1)) * 90;
      s.targetY = s.y + (dy / (fear + 1)) * 90;
      s.wait = 0;
    }
    if (s.wait > 0) {
      s.wait -= dt;
      if (s.wait <= 0) {
        s.targetX = clamp(s.homeX + rangeOf(wl.rng, -90, 90), 0, 5200);
        s.targetY = clamp(s.homeY + rangeOf(wl.rng, -70, 70), 0, 3800);
      }
      continue;
    }
    const tx = s.targetX - s.x;
    const ty = s.targetY - s.y;
    const dist = Math.hypot(tx, ty);
    if (dist < 5) {
      s.wait = rangeOf(wl.rng, 2, 6);
      continue;
    }
    const speed = fear < 110 ? 42 : 13;
    const nx = s.x + (tx / dist) * speed * dt;
    const ny = s.y + (ty / dist) * speed * dt;
    if (canOccupy(physics, nx, ny, 9, 'foot') && !(terrainBitsAt(physics.grid, nx, ny) & (TERRAIN_BIT.SHALLOW | TERRAIN_BIT.DEEP))) {
      s.x = nx;
      s.y = ny;
      if (Math.abs(tx) > 2) s.facing = tx > 0 ? 1 : -1;
    } else {
      s.wait = 1;
    }
  }

  // fish ripples in whatever water is on screen
  wl.fishTimer -= dt;
  if (wl.fishTimer <= 0) {
    wl.fishTimer = rangeOf(wl.rng, 0.25, 0.7);
    const x = rangeOf(wl.rng, view.x0, view.x1);
    const y = rangeOf(wl.rng, view.y0, view.y1);
    if (terrainBitsAt(physics.grid, x, y) & (TERRAIN_BIT.SHALLOW | TERRAIN_BIT.DEEP)) {
      if (wl.rng() < 0.25) spawnSplash(particles, x, y);
      else spawnRipple(particles, x, y, rangeOf(wl.rng, 10, 20), 1.6);
    }
  }
}

export function drawSheep(ctx, s, time) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(s.size * s.facing, s.size);
  ctx.fillStyle = 'rgba(30,50,20,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 2, 14, 5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a3340';
  for (const lx of [-6, 5]) ctx.fillRect(lx, -4, 2.6, 6);
  ctx.fillStyle = '#fbf6ea';
  ctx.strokeStyle = '#cfc6b0';
  ctx.lineWidth = 1.2;
  for (const [bx, by, r] of [[-7, -9, 7], [0, -11, 8], [7, -9, 7], [-1, -6, 8], [4, -6, 6.5]]) {
    ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#fbf6ea';
  for (const [bx, by, r] of [[-7, -9, 6], [0, -11, 7], [7, -9, 6], [-1, -6, 7]]) {
    ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fill();
  }
  const dip = Math.max(0, Math.sin(s.graze)) * 4;
  ctx.fillStyle = '#3a3340';
  ctx.beginPath(); ctx.ellipse(13, -8 + dip, 4.8, 4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fbf6ea';
  ctx.beginPath(); ctx.ellipse(11, -12 + dip, 2.4, 1.8, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

/** Birds high in the air with shadows on the ground below; call with the world transform active. */
export function drawBirds(ctx, wl, time, view) {
  for (const flock of wl.flocks) {
    for (const bird of flock.birds) {
      const p = birdPosition(flock, bird, time);
      if (p.x < view.x0 - 80 || p.x > view.x1 + 80 || p.y < view.y0 - 200 || p.y > view.y1 + 200) continue;
      ctx.fillStyle = 'rgba(20,40,30,0.16)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 78, 8, 3, 0, 0, TAU); ctx.fill();
      const flap = Math.sin(time * 9 + bird.flap) * 5;
      ctx.save();
      ctx.translate(p.x, p.y - 70);
      ctx.scale(Math.cos(p.heading) >= 0 ? 1 : -1, 1);
      ctx.strokeStyle = '#fffdf6';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, -flap * 0.8);
      ctx.quadraticCurveTo(-4, -4 + flap * 0.3, 0, 0);
      ctx.quadraticCurveTo(4, -4 + flap * 0.3, 9, -flap * 0.8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(80,90,110,0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }
}
