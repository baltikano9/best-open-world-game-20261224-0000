// Seeded placement of trees, grass tufts, boulders, reeds and the colliders for everything solid in the world.

import { createRng, rangeOf, valueNoise2d } from './random.js';
import { WORLD_W, WORLD_H, MOUNTAIN, isSaltFlat, LANDMARKS, LANTERNS, NPC_DEFS, VEHICLE_SPAWNS, PAGE_DEFS, SIGNPOSTS, BUILDINGS, STALLS, WELL, DOCKS } from './world-layout.js';
import { probeSurface, roadClearanceAt } from './terrain-grid.js';

export const buildingFootprintDepth = (building) => building.w * 0.55;

/** Circles (x,y,r) that decoration must stay out of: landmarks, lanterns, people, spawns, houses. */
function collectKeepClearCircles() {
  const circles = [{ x: 1150, y: 2480, r: 150 }];
  for (const l of LANDMARKS) circles.push({ x: l.x, y: l.y, r: l.id === 'elder' ? 220 : l.id === 'saltflats' ? 60 : 140 });
  for (const l of LANTERNS) circles.push({ x: l.x, y: l.y, r: 95 });
  for (const n of NPC_DEFS) circles.push({ x: n.x, y: n.y, r: 80 });
  for (const v of VEHICLE_SPAWNS) circles.push({ x: v.x, y: v.y, r: 70 });
  for (const p of PAGE_DEFS) circles.push({ x: p.x, y: p.y, r: 60 });
  for (const s of SIGNPOSTS) circles.push({ x: s.x, y: s.y, r: 55 });
  for (const b of BUILDINGS) circles.push({ x: b.x, y: b.y - buildingFootprintDepth(b) / 2, r: b.w / 2 + 60 });
  for (const s of STALLS) circles.push({ x: s.x, y: s.y, r: 60 });
  circles.push({ x: WELL.x, y: WELL.y, r: 60 });
  for (const d of DOCKS) circles.push({ x: d.x + d.w / 2, y: d.y + d.h / 2, r: Math.max(d.w, d.h) / 2 + 30 });
  return circles;
}

function isClearOf(circles, x, y, extra = 0) {
  for (const c of circles) if (Math.hypot(x - c.x, y - c.y) < c.r + extra) return false;
  return true;
}

/** Everything scattered across the world, deterministic for a seed. */
export function placeScenery(grid, seed) {
  const rng = createRng(seed);
  const keepClear = collectKeepClearCircles();
  const probe = {};
  const trees = [];
  const tufts = [];
  const rocks = [];
  const reeds = [];

  // Pines in forest zones, oaks sprinkled through meadows and the town, small pines on the lower mountain.
  for (let gy = 40; gy < WORLD_H - 40; gy += 54) {
    for (let gx = 40; gx < WORLD_W - 40; gx += 54) {
      const x = gx + rangeOf(rng, -24, 24);
      const y = gy + rangeOf(rng, -24, 24);
      const roll = rng();
      probe.water = 0;
      probeSurface(grid, x, y, probe);
      if (probe.water || probe.cliff || probe.sand || probe.plank) continue;
      if (isSaltFlat(x, y)) continue;
      const clearance = roadClearanceAt(x, y);
      if (clearance < 38) continue;
      if (probe.forest) {
        if (roll < 0.78 && isClearOf(keepClear, x, y)) {
          trees.push({ x, y, kind: 'pine', size: rangeOf(rng, 0.85, 1.35), phase: rng() * 6.28 });
        }
      } else if (probe.rock) {
        const fromPeak = Math.hypot(x - MOUNTAIN.x, y - MOUNTAIN.y);
        if (fromPeak > 430 && roll < 0.2 && isClearOf(keepClear, x, y)) {
          trees.push({ x, y, kind: 'pine', size: rangeOf(rng, 0.7, 1.0), phase: rng() * 6.28 });
        } else if (roll > 0.93) {
          rocks.push({ x, y, r: rangeOf(rng, 10, 24), tone: rng() });
        }
      } else {
        const meadowNoise = valueNoise2d(x / 380, y / 380, 21);
        if (roll < 0.05 + 0.1 * meadowNoise && gx % 108 < 54 && isClearOf(keepClear, x, y, 20)) {
          trees.push({ x, y, kind: 'oak', size: rangeOf(rng, 0.85, 1.25), phase: rng() * 6.28 });
        }
      }
    }
  }

  // Boulders on beaches and bushes of reed along water edges.
  for (let gy = 30; gy < WORLD_H - 30; gy += 46) {
    for (let gx = 30; gx < WORLD_W - 30; gx += 46) {
      const x = gx + rangeOf(rng, -20, 20);
      const y = gy + rangeOf(rng, -20, 20);
      const roll = rng();
      probeSurface(grid, x, y, probe);
      if (probe.water || probe.plank || probe.cliff) continue;
      if (probe.sand) {
        if (roll < 0.045 && isClearOf(keepClear, x, y) && roadClearanceAt(x, y) > 30) rocks.push({ x, y, r: rangeOf(rng, 9, 20), tone: rng() });
        else if (roll < 0.3 && roadClearanceAt(x, y) > 30 && isClearOf(keepClear, x, y, -30)) reeds.push({ x, y, h: rangeOf(rng, 14, 26), phase: rng() * 6.28 });
      }
    }
  }

  // Grass tufts: dense in meadows, sparse in forest, none on sand, rock, salt or roads.
  for (let gy = 20; gy < WORLD_H - 20; gy += 34) {
    for (let gx = 20; gx < WORLD_W - 20; gx += 34) {
      const x = gx + rangeOf(rng, -16, 16);
      const y = gy + rangeOf(rng, -16, 16);
      const roll = rng();
      const density = 0.35 + 0.5 * valueNoise2d(x / 260, y / 260, 4);
      if (roll > density) continue;
      probeSurface(grid, x, y, probe);
      if (probe.water || probe.sand || probe.rock || probe.cliff || probe.plank || isSaltFlat(x, y)) continue;
      if (roadClearanceAt(x, y) < 6) continue;
      tufts.push({ x, y, h: rangeOf(rng, 9, 17), phase: rng() * 6.28, tone: rng() });
    }
  }

  return { trees, tufts, rocks, reeds, colliders: buildColliderList(trees, rocks) };
}

/** Circles and rectangles that block walking and riding. */
function buildColliderList(trees, rocks) {
  const list = [];
  for (const t of trees) list.push({ type: 'circle', x: t.x, y: t.y, r: t.kind === 'pine' ? 9 * t.size : 11 * t.size });
  for (const r of rocks) list.push({ type: 'circle', x: r.x, y: r.y, r: r.r * 0.8 });
  for (const b of BUILDINGS) {
    const d = buildingFootprintDepth(b);
    list.push({ type: 'rect', x0: b.x - b.w / 2, y0: b.y - d, x1: b.x + b.w / 2, y1: b.y });
  }
  for (const s of STALLS) list.push({ type: 'rect', x0: s.x - 26, y0: s.y - 16, x1: s.x + 26, y1: s.y + 6 });
  list.push({ type: 'circle', x: WELL.x, y: WELL.y, r: 24 });
  list.push({ type: 'circle', x: 430, y: 1450, r: 42 }); // lighthouse tower
  list.push({ type: 'circle', x: 1750, y: 1470, r: 44 }); // windmill tower
  list.push({ type: 'circle', x: 3320, y: 540, r: 66 }); // observatory
  list.push({ type: 'circle', x: 1250, y: 880, r: 62 }); // elder tree trunk
  for (const l of LANTERNS) list.push({ type: 'circle', x: l.x, y: l.y, r: 14 });
  for (const s of SIGNPOSTS) list.push({ type: 'circle', x: s.x, y: s.y, r: 8 });
  return list;
}
