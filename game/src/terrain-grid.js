// Turns the analytic world layout into a coarse grid of terrain flags, plus fast queries for roads and surfaces.

import { clamp, distanceToSegment, toLocalFrame } from './math-utils.js';
import { valueNoise2d } from './random.js';
import {
  WORLD_W, WORLD_H, SHALLOW_SEA_WIDTH, SHALLOW_LAKE_DEPTH, SHALLOW_RIVER_DEPTH,
  seaDepthAt, lakeDepthAt, riverDepthAt, MOUNTAIN, FALLS_CLIFF, FOREST_ZONES,
  BRIDGES, DOCKS, ROAD_SEGMENTS,
} from './world-layout.js';

export const CELL = 20;
export const GRID_COLS = Math.ceil(WORLD_W / CELL);
export const GRID_ROWS = Math.ceil(WORLD_H / CELL);

export const TERRAIN_BIT = {
  SHALLOW: 1,
  DEEP: 2,
  CLIFF: 4,
  ROCK: 8,
  PLANK: 32,
  FOREST: 64,
  SAND: 128,
};

/** Classifies one world point from the analytic layout (used once per grid cell). */
function classifyPoint(x, y) {
  let bits = 0;
  let water = 0;
  const sea = seaDepthAt(x, y);
  if (sea > 0) water = sea > SHALLOW_SEA_WIDTH ? 2 : 1;
  const lake = lakeDepthAt(x, y);
  if (lake > 0) water = Math.max(water, lake > SHALLOW_LAKE_DEPTH ? 2 : 1);
  const river = riverDepthAt(x, y);
  if (river > 0) water = Math.max(water, river > SHALLOW_RIVER_DEPTH ? 2 : 1);

  let plank = false;
  for (const dock of DOCKS) {
    if (x >= dock.x && x <= dock.x + dock.w && y >= dock.y && y <= dock.y + dock.h) plank = true;
  }
  for (const bridge of BRIDGES) {
    const [lx, ly] = toLocalFrame(x, y, bridge.x, bridge.y, bridge.angle);
    if (Math.abs(lx) <= bridge.length / 2 && Math.abs(ly) <= bridge.width / 2) plank = true;
  }
  if (plank) {
    water = 0;
    bits |= TERRAIN_BIT.PLANK;
  }
  if (water === 1) bits |= TERRAIN_BIT.SHALLOW;
  if (water === 2) bits |= TERRAIN_BIT.DEEP;

  if (water === 0 && !plank) {
    if (sea > -50 || (lake > -40 && lake <= 0) || river > -30) bits |= TERRAIN_BIT.SAND;
    const fromPeak = Math.hypot(x - MOUNTAIN.x, y - MOUNTAIN.y);
    const edge = MOUNTAIN.radius + 90 * (valueNoise2d(x / 180, y / 180, 3) - 0.5);
    if (fromPeak < edge && fromPeak > MOUNTAIN.summitRadius) bits |= TERRAIN_BIT.ROCK;
    if (fromPeak >= MOUNTAIN.cliffInner && fromPeak <= MOUNTAIN.cliffOuter && valueNoise2d(x / 70, y / 70, 9) > 0.42) {
      bits |= TERRAIN_BIT.CLIFF | TERRAIN_BIT.ROCK;
    }
    if (x >= FALLS_CLIFF.x && x <= FALLS_CLIFF.x + FALLS_CLIFF.w && y >= FALLS_CLIFF.y && y <= FALLS_CLIFF.y + FALLS_CLIFF.h) {
      bits |= TERRAIN_BIT.CLIFF;
    }
    if (!(bits & TERRAIN_BIT.ROCK)) {
      for (const zone of FOREST_ZONES) {
        const reach = zone.r * (0.88 + 0.24 * valueNoise2d(x / 200, y / 200, 5));
        if (Math.hypot(x - zone.x, y - zone.y) < reach) bits |= TERRAIN_BIT.FOREST;
      }
    }
  }
  return bits;
}

/** Builds the terrain grid: one flag byte per CELL x CELL square. */
export function buildTerrainGrid() {
  const cells = new Uint8Array(GRID_COLS * GRID_ROWS);
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      cells[row * GRID_COLS + col] = classifyPoint((col + 0.5) * CELL, (row + 0.5) * CELL);
    }
  }
  return { cells, cols: GRID_COLS, rows: GRID_ROWS, cell: CELL };
}

export function terrainBitsAt(grid, x, y) {
  const col = clamp(Math.floor(x / CELL), 0, GRID_COLS - 1);
  const row = clamp(Math.floor(y / CELL), 0, GRID_ROWS - 1);
  return grid.cells[row * GRID_COLS + col];
}

/** How far (x,y) is outside the nearest road's edge; zero or negative means on a road. Also reports its kind. */
export function roadClearanceAt(x, y, out) {
  let best = Infinity;
  let kind = '';
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const s = ROAD_SEGMENTS[i];
    const d = distanceToSegment(x, y, s[0], s[1], s[2], s[3]) - s[4];
    if (d < best) {
      best = d;
      kind = s[5];
    }
  }
  if (out) out.kind = kind;
  return best;
}

/** What the ground is like at a point: water level, cliff, rock, forest, sand, planks and road. Fills and returns `out`. */
export function probeSurface(grid, x, y, out = {}) {
  const bits = terrainBitsAt(grid, x, y);
  out.water = bits & TERRAIN_BIT.DEEP ? 2 : bits & TERRAIN_BIT.SHALLOW ? 1 : 0;
  out.plank = (bits & TERRAIN_BIT.PLANK) !== 0;
  out.cliff = (bits & TERRAIN_BIT.CLIFF) !== 0;
  out.rock = (bits & TERRAIN_BIT.ROCK) !== 0;
  out.forest = (bits & TERRAIN_BIT.FOREST) !== 0;
  out.sand = (bits & TERRAIN_BIT.SAND) !== 0;
  out.road = false;
  out.roadKind = '';
  if (out.water === 0) {
    const info = { kind: '' };
    if (roadClearanceAt(x, y, info) <= 0) {
      out.road = true;
      out.roadKind = info.kind;
      out.cliff = false;
      out.rock = false;
      out.forest = false;
    }
  }
  return out;
}
