// Walkability, surface speed and axis-separated sliding collision for the courier, scooter and rowboat.

import { clamp } from './math-utils.js';
import { WORLD_W, WORLD_H } from './world-layout.js';
import { TERRAIN_BIT, terrainBitsAt, roadClearanceAt, probeSurface } from './terrain-grid.js';

const BUCKET = 160;
const bucketKey = (cx, cy) => cx * 512 + cy;

/** Index colliders into square buckets so a move only tests nearby shapes. */
export function createPhysicsWorld(grid, colliders) {
  const buckets = new Map();
  for (const c of colliders) {
    const x0 = c.type === 'circle' ? c.x - c.r : c.x0;
    const y0 = c.type === 'circle' ? c.y - c.r : c.y0;
    const x1 = c.type === 'circle' ? c.x + c.r : c.x1;
    const y1 = c.type === 'circle' ? c.y + c.r : c.y1;
    for (let cy = Math.floor(y0 / BUCKET); cy <= Math.floor(y1 / BUCKET); cy++) {
      for (let cx = Math.floor(x0 / BUCKET); cx <= Math.floor(x1 / BUCKET); cx++) {
        const key = bucketKey(cx, cy);
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(c);
      }
    }
  }
  return { grid, buckets, scratch: {} };
}

function circleHitsCollider(c, x, y, r) {
  if (c.type === 'circle') return Math.hypot(x - c.x, y - c.y) < c.r + r;
  const nx = clamp(x, c.x0, c.x1);
  const ny = clamp(y, c.y0, c.y1);
  return Math.hypot(x - nx, y - ny) < r;
}

/** True when a solid object overlaps the circle (x,y,r). */
export function blockedByObject(world, x, y, r) {
  const cx0 = Math.floor((x - r) / BUCKET);
  const cx1 = Math.floor((x + r) / BUCKET);
  const cy0 = Math.floor((y - r) / BUCKET);
  const cy1 = Math.floor((y + r) / BUCKET);
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const list = world.buckets.get(bucketKey(cx, cy));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) if (circleHitsCollider(list[i], x, y, r)) return true;
    }
  }
  return false;
}

/** Whether one point of ground can be occupied by the given mover ('foot', 'scooter' or 'boat'). */
export function passableGround(world, x, y, mode) {
  if (x < 30 || y < 30 || x > WORLD_W - 30 || y > WORLD_H - 30) return false;
  const bits = terrainBitsAt(world.grid, x, y);
  if (mode === 'boat') {
    return (bits & (TERRAIN_BIT.SHALLOW | TERRAIN_BIT.DEEP)) !== 0 && (bits & TERRAIN_BIT.PLANK) === 0;
  }
  if (bits & TERRAIN_BIT.DEEP) return false;
  if (bits & (TERRAIN_BIT.CLIFF | TERRAIN_BIT.ROCK)) {
    // Roads (the switchback) cut a way through cliffs and rock.
    if (roadClearanceAt(x, y) <= 0) return true;
    if (bits & TERRAIN_BIT.CLIFF) return false;
    if (mode === 'scooter') return false;
  }
  return true;
}

const PROBE_ANGLES = [0, 1.5708, 3.1416, 4.7124];

/** Whether a circular mover fits at (x,y). */
export function canOccupy(world, x, y, radius, mode) {
  if (!passableGround(world, x, y, mode)) return false;
  const reach = radius * 0.85;
  for (let i = 0; i < PROBE_ANGLES.length; i++) {
    if (!passableGround(world, x + Math.cos(PROBE_ANGLES[i]) * reach, y + Math.sin(PROBE_ANGLES[i]) * reach, mode)) return false;
  }
  if (mode !== 'boat' && blockedByObject(world, x, y, radius * 0.8)) return false;
  return true;
}

/** Speed multiplier for the ground under (x,y). Returns the surface description through world.scratch. */
export function surfaceSpeedFactor(world, x, y, mode) {
  const s = probeSurface(world.grid, x, y, world.scratch);
  if (mode === 'boat') return s.water === 1 ? 0.8 : 1;
  if (mode === 'scooter') {
    if (s.plank) return 0.8;
    if (s.water === 1) return 0.3;
    if (s.road) return s.roadKind === 'road' ? 1 : s.roadKind === 'path' ? 0.8 : 0.72;
    if (s.sand) return 0.52;
    if (s.forest) return 0.45;
    return 0.62;
  }
  if (s.plank) return 1;
  if (s.water === 1) return 0.45;
  if (s.road) return 1.18;
  if (s.rock) return 0.55;
  if (s.sand) return 0.95;
  if (s.forest) return 0.85;
  return 1;
}

/** Moves entity {x,y} by (dx,dy), sliding along obstacles. Returns { hitX, hitY }. */
export function moveEntity(world, entity, dx, dy, radius, mode) {
  let hitX = false;
  let hitY = false;
  if (dx !== 0) {
    if (canOccupy(world, entity.x + dx, entity.y, radius, mode)) entity.x += dx;
    else hitX = true;
  }
  if (dy !== 0) {
    if (canOccupy(world, entity.x, entity.y + dy, radius, mode)) entity.y += dy;
    else hitY = true;
  }
  return { hitX, hitY };
}

/** Closest standable spot to (x,y) for the mover, searching outward in rings; null when none is found. */
export function findNearestStandable(world, x, y, radius, mode, maxRing = 360) {
  if (canOccupy(world, x, y, radius, mode)) return { x, y };
  for (let ring = 16; ring <= maxRing; ring += 16) {
    const steps = Math.max(8, Math.round(ring / 6));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const px = x + Math.cos(a) * ring;
      const py = y + Math.sin(a) * ring;
      if (canOccupy(world, px, py, radius, mode)) return { x: px, y: py };
    }
  }
  return null;
}
