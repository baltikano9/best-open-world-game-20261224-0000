// Builds the static world once at load: terrain grid, scenery, colliders, the baked ground texture, minimap and atlas.

import { buildTerrainGrid } from './terrain-grid.js';
import { placeScenery } from './scenery-placement.js';
import { createPhysicsWorld } from './collision.js';
import { bakeWorldTexture } from './terrain-painter.js';
import { buildMinimapTexture } from './minimap.js';
import { buildAtlasTexture } from './atlas-map.js';
import { buildRouteGraph } from './route-planner.js';

/** The world is the same every run: decoration depends on this fixed seed, not on the shot seed. */
export const WORLD_SEED = 1337;

export function buildWorld() {
  const grid = buildTerrainGrid();
  const scenery = placeScenery(grid, WORLD_SEED);
  const physics = createPhysicsWorld(grid, scenery.colliders);
  const texture = bakeWorldTexture(grid, WORLD_SEED);
  return {
    grid,
    scenery,
    physics,
    texture,
    minimapTexture: buildMinimapTexture(texture),
    atlasTexture: buildAtlasTexture(scenery),
    routeGraph: buildRouteGraph(),
  };
}
