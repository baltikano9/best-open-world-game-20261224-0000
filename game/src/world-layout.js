// The shape of the Lantern Coast as pure data: coastline, lake, river, roads, landmarks, lanterns, pages, NPCs.
// Everything else (terrain grid, painter, minimap, atlas, quest) reads from here so the map always matches the world.

import { smoothPolyline, distanceToPolyline } from './math-utils.js';

export const WORLD_W = 5200;
export const WORLD_H = 3800;
export const SHALLOW_SEA_WIDTH = 150;
export const SHALLOW_LAKE_DEPTH = 90;
export const SHALLOW_RIVER_DEPTH = 28;

// ---------------------------------------------------------------- water bodies

/** x of the west coastline at height y; sea lies to the left of it. */
export const westCoastX = (y) => 520 + 140 * Math.sin(y * 0.0021 + 1) + 90 * Math.sin(y * 0.0063);
/** y of the south coastline at x; sea lies below it. */
export const southCoastY = (x) => 3350 + 110 * Math.sin(x * 0.0017) + 60 * Math.sin(x * 0.005);

/** Circles of land pushed out into the sea (the lighthouse headland). */
export const HEADLANDS = [{ id: 'lantern-point', x: 450, y: 1480, r: 190 }];

export const LAKE = { x: 3600, y: 2750, rx: 420, ry: 280 };
export const ISLET = { x: 3640, y: 2740, r: 85 };

const RIVER_CONTROL = [
  [2450, 1120], [2420, 1450], [2300, 1850], [2200, 2150], [2050, 2500],
  [1900, 2850], [1750, 3150], [1650, 3450], [1600, 3650],
];
export const RIVER = smoothPolyline(RIVER_CONTROL, 10);
export const RIVER_HALF_WIDTH = 42;

/** Positive when (x,y) is in the sea; the value is how far from shore (negative on land). */
export function seaDepthAt(x, y) {
  let depth = Math.max(westCoastX(y) - x, y - southCoastY(x));
  for (const headland of HEADLANDS) {
    const outside = Math.hypot(x - headland.x, y - headland.y) - headland.r;
    if (outside < depth) depth = outside;
  }
  return depth;
}

/** Positive inside the lake (units from shore); the shrine islet punches land through it. */
export function lakeDepthAt(x, y) {
  const q = Math.hypot((x - LAKE.x) / LAKE.rx, (y - LAKE.y) / LAKE.ry);
  let depth = (1 - q) * LAKE.ry;
  const outside = Math.hypot(x - ISLET.x, y - ISLET.y) - ISLET.r;
  if (depth > 0 && outside < depth) depth = outside;
  return depth;
}

/** Positive inside the river channel. */
export function riverDepthAt(x, y) {
  return RIVER_HALF_WIDTH - distanceToPolyline(RIVER, x, y);
}

// ---------------------------------------------------------------- land features

export const MOUNTAIN = { x: 3250, y: 680, radius: 560, summitRadius: 170, cliffInner: 300, cliffOuter: 345 };
export const FALLS_CLIFF = { x: 2330, y: 930, w: 240, h: 150 };
export const WHEAT_FIELD = { x: 1350, y: 1750, w: 600, h: 450 };
export const FOREST_ZONES = [
  { x: 1250, y: 1000, r: 520 }, { x: 880, y: 1280, r: 240 }, { x: 2050, y: 720, r: 340 }, { x: 4350, y: 2200, r: 330 },
];
export const SHEEP_MEADOW = { x: 3050, y: 1760, r: 330 };

const saltEdgeX = (y) => 3850 + 90 * Math.sin(y * 0.004);
const saltEdgeY = (x) => 1780 + 90 * Math.sin(x * 0.0031);
export const isSaltFlat = (x, y) => x > saltEdgeX(y) && y < saltEdgeY(x);
export const saltFlatBoundary = { edgeX: saltEdgeX, edgeY: saltEdgeY };

// ---------------------------------------------------------------- roads

const TOWN = [1150, 2480];
const JUNCTION_EAST = [2900, 1950];

function road(id, kind, width, points) {
  return { id, kind, width, points, smooth: smoothPolyline(points, 8) };
}

export const ROADS = [
  road('coastal-road', 'road', 54, [TOWN, [1060, 2280], [900, 2050], [760, 1840], [640, 1640], [520, 1530]]),
  road('windmill-road', 'road', 54, [TOWN, [1330, 2280], [1520, 2040], [1660, 1800], [1740, 1600], [1750, 1530]]),
  road('forest-path', 'path', 30, [[1750, 1530], [1620, 1300], [1450, 1130], [1300, 1000], [1260, 950]]),
  road('cliff-shortcut-path', 'path', 30, [[520, 1530], [700, 1330], [900, 1170], [1100, 1030], [1260, 950]]),
  road('east-road', 'road', 54, [TOWN, [1450, 2370], [1800, 2260], [2200, 2150], [2550, 2060], JUNCTION_EAST]),
  road('falls-road', 'road', 50, [JUNCTION_EAST, [2760, 1650], [2640, 1380], [2560, 1200]]),
  road('switchback-road', 'switchback', 40, [JUNCTION_EAST, [3020, 1600], [3080, 1250], [3120, 1080], [3300, 1000], [3000, 920], [3330, 830], [3050, 740], [3330, 665], [3270, 620]]),
  road('salt-road', 'road', 50, [JUNCTION_EAST, [3400, 1860], [3900, 1700], [4300, 1450], [4550, 1150]]),
  road('lake-road', 'road', 50, [JUNCTION_EAST, [3020, 2250], [3090, 2500], [3120, 2740]]),
  road('south-road', 'road', 54, [TOWN, [1230, 2750], [1450, 2920], [1900, 2850], [2350, 2790], [2800, 2760], [3120, 2760]]),
  road('harbor-road', 'road', 50, [TOWN, [950, 2500], [800, 2520]]),
];

/** Flat segment table [ax, ay, bx, by, halfWidth] for fast "how close is a road" queries. */
export const ROAD_SEGMENTS = (() => {
  const segments = [];
  for (const r of ROADS) {
    for (let i = 0; i < r.smooth.length - 1; i++) {
      segments.push([r.smooth[i][0], r.smooth[i][1], r.smooth[i + 1][0], r.smooth[i + 1][1], r.width / 2, r.kind]);
    }
  }
  return segments;
})();

export const BRIDGES = [
  { id: 'old-mill-bridge', x: 2200, y: 2150, angle: -0.28, length: 190, width: 74 },
  { id: 'south-ford-bridge', x: 1900, y: 2850, angle: -0.1, length: 190, width: 74 },
];

/** Planked piers: x,y is the top-left corner. */
export const DOCKS = [
  { id: 'harbor-pier-north', x: 430, y: 2535, w: 340, h: 40 },
  { id: 'harbor-pier-south', x: 440, y: 2640, w: 320, h: 36 },
  { id: 'lake-dock', x: 3110, y: 2742, w: 190, h: 34 },
];

// ---------------------------------------------------------------- landmarks and lanterns

export const LANDMARKS = [
  { id: 'harbor', name: 'Saltwind Harbor', x: 1100, y: 2500, lantern: { x: 770, y: 2500 }, blurb: 'Boats, bunting and the smell of tar.' },
  { id: 'lighthouse', name: 'Lantern Lighthouse', x: 430, y: 1450, lantern: { x: 490, y: 1520 }, blurb: 'The tall striped tower on Lantern Point.' },
  { id: 'windmill', name: 'Windmill Hill', x: 1750, y: 1470, lantern: { x: 1690, y: 1565 }, blurb: 'Sails turning above the wheat.' },
  { id: 'elder', name: 'The Elder Tree', x: 1250, y: 880, lantern: { x: 1275, y: 990 }, blurb: 'A hollow giant older than the road.' },
  { id: 'falls', name: 'Falls of Bells', x: 2450, y: 1080, lantern: { x: 2575, y: 1190 }, blurb: 'Water that rings as it falls.' },
  { id: 'observatory', name: 'Ember Observatory', x: 3320, y: 540, lantern: { x: 3250, y: 635 }, blurb: 'A copper dome above the clouds.' },
  { id: 'shrine', name: 'Sunken Shrine', x: 3640, y: 2715, lantern: { x: 3600, y: 2762 }, blurb: 'Reached only by rowboat.' },
  { id: 'saltflats', name: 'The Salt Flats', x: 4400, y: 1250, lantern: null, blurb: 'White ground, pink pools, endless sky.' },
];

export const LANTERNS = LANDMARKS.filter((l) => l.lantern).map((l) => ({
  id: l.id, name: l.name, x: l.lantern.x, y: l.lantern.y, landmarkX: l.x, landmarkY: l.y,
}));

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// ---------------------------------------------------------------- discovery

export const PAGE_DEFS = [
  { id: 'page-gull-cove', x: 700, y: 1250, title: 'Gull Cove', lore: 'The gulls here steer by the lighthouse, not the stars.' },
  { id: 'page-tide-pool', x: 1050, y: 3150, title: 'Tide Pools', lore: 'Fishers say a bell once rang under the south sand.' },
  { id: 'page-pine-edge', x: 1500, y: 1350, title: 'Pine Edge', lore: 'Pines lean toward the Elder Tree like children toward a fire.' },
  { id: 'page-north-meadow', x: 2000, y: 1250, title: 'North Meadow', lore: 'Seven lanterns, one for each wind the coast has a name for.' },
  { id: 'page-wheat-heart', x: 1850, y: 2000, title: 'Wheat Heart', lore: 'The miller grinds salt into the flour so the bread remembers the sea.' },
  { id: 'page-foothill', x: 2650, y: 830, title: 'Foothill Ledge', lore: 'The Falls were bells once. The river melted them down to music.' },
  { id: 'page-high-meadow', x: 3500, y: 1300, title: 'High Meadow', lore: 'Ember dome keeps no flame; it borrows the sunset and returns it at night.' },
  { id: 'page-brine-pool', x: 4100, y: 1000, title: 'Brine Pool', lore: 'Pink water, white earth: the salt flats paint themselves each dawn.' },
  { id: 'page-far-salt', x: 4700, y: 1650, title: 'Far Salt', lore: 'A courier crossed here in a day and a night and kept the map.' },
  { id: 'page-east-shore', x: 4350, y: 2450, title: 'East Shore', lore: 'Mirror Lake never ripples for wind, only for what is below.' },
  { id: 'page-lake-south', x: 3600, y: 3150, title: 'Lake South', lore: 'The shrine sank gently so it would not wake the carp.' },
  { id: 'page-river-mouth', x: 2700, y: 3150, title: 'Quiet Cove', lore: 'Every lantern lit shortens the festival night by one song.' },
];

/** Where a signpost stands and which landmarks its boards point toward. */
export const SIGNPOSTS = [
  { id: 'sign-plaza', x: 1255, y: 2410, targets: ['lighthouse', 'windmill', 'falls', 'shrine'] },
  { id: 'sign-coast-fork', x: 1010, y: 2205, targets: ['lighthouse', 'harbor', 'elder'] },
  { id: 'sign-windmill', x: 1700, y: 1620, targets: ['elder', 'harbor'] },
  { id: 'sign-lighthouse', x: 585, y: 1590, targets: ['elder', 'harbor'] },
  { id: 'sign-junction', x: 2945, y: 1905, targets: ['falls', 'observatory', 'shrine', 'saltflats'] },
  { id: 'sign-south-fork', x: 1275, y: 2700, targets: ['shrine', 'harbor'] },
  { id: 'sign-lake-dock', x: 3070, y: 2700, targets: ['shrine'] },
];

export const NPC_DEFS = [
  {
    id: 'keeper', name: 'Keeper Orla', x: 1075, y: 2455, shirt: '#1f6f8b', hair: '#d8d8e0', hat: '#f2c14e', scarf: false,
    lines: ['Seven lanterns, seven winds. Light them before the festival and the coast is yours to sail.', 'Mind the river: two bridges, or a very cold wade.'],
  },
  {
    id: 'fisher', name: 'Dunn the Fisher', x: 640, y: 2520, shirt: '#c8553d', hair: '#5b3a29', hat: '#3d5a80', scarf: false,
    lines: ['The rowboat is yours if you ask politely. The tide is not.', 'Row north along the coast and you skip the whole road to the lighthouse.', 'Fish bite best at dusk.'],
  },
  {
    id: 'miller', name: 'Wren the Miller', x: 1815, y: 1575, shirt: '#e0b84a', hair: '#8c5a3c', hat: '#f4ecd8', scarf: false,
    lines: ['Turn the sails and the whole hill hums.', 'There is a forest path north of here. Roots and shortcuts, no signposts.', 'I found a page in the wheat once. Or the wheat found me.'],
  },
  {
    id: 'stargazer', name: 'Ivo the Stargazer', x: 3285, y: 650, shirt: '#5a4fa8', hair: '#222233', hat: '#7f5af0', scarf: false,
    lines: ['From up here you can see every beacon, if the night is kind.', 'The switchback is gentle. Scrambling straight up is not.'],
  },
  {
    id: 'ranger', name: 'Moss the Ranger', x: 1185, y: 975, shirt: '#3f7d4e', hair: '#a85d32', hat: '#556b2f', scarf: false,
    lines: ['The Elder Tree breathes in and out, slowly. Listen.', 'Pages hide where roads do not go. Leave the road once in a while.'],
  },
];

export const BUILDINGS = [
  { x: 960, y: 2395, w: 110, h: 70, roof: '#d9473f', wall: '#f3e4c4' },
  { x: 870, y: 2300, w: 96, h: 66, roof: '#2fa5a0', wall: '#f6ead0' },
  { x: 1195, y: 2255, w: 100, h: 66, roof: '#6b8fd6', wall: '#f3e4c4' },
  { x: 1000, y: 2610, w: 110, h: 70, roof: '#f0b429', wall: '#f6ead0' },
  { x: 880, y: 2710, w: 100, h: 68, roof: '#e07a3f', wall: '#f3e4c4' },
  { x: 1060, y: 2720, w: 104, h: 66, roof: '#d9473f', wall: '#f6ead0' },
  { x: 1345, y: 2620, w: 112, h: 72, roof: '#2fa5a0', wall: '#f3e4c4' },
  { x: 1430, y: 2520, w: 100, h: 66, roof: '#f0b429', wall: '#f6ead0' },
  { x: 1500, y: 2660, w: 100, h: 64, roof: '#d9473f', wall: '#f3e4c4' },
  { x: 1320, y: 2770, w: 96, h: 64, roof: '#6b8fd6', wall: '#f6ead0' },
  { x: 800, y: 2420, w: 90, h: 62, roof: '#e07a3f', wall: '#f3e4c4' },
  { x: 585, y: 1430, w: 84, h: 58, roof: '#d9473f', wall: '#f6ead0' },
  { x: 1870, y: 1575, w: 96, h: 64, roof: '#f0b429', wall: '#f3e4c4' },
  { x: 1280, y: 1890, w: 140, h: 84, roof: '#a8483c', wall: '#e8d4aa' },
  { x: 1050, y: 3040, w: 84, h: 56, roof: '#d9473f', wall: '#f6ead0' },
  { x: 1190, y: 3090, w: 80, h: 54, roof: '#2fa5a0', wall: '#f3e4c4' },
  { x: 4380, y: 1235, w: 90, h: 60, roof: '#f4f1e8', wall: '#d8cfba' },
  { x: 3060, y: 2860, w: 86, h: 58, roof: '#6b8fd6', wall: '#f3e4c4' },
];

export const STALLS = [
  { x: 1235, y: 2565, color: '#d9473f' }, { x: 1085, y: 2580, color: '#2fa5a0' },
  { x: 1055, y: 2420, color: '#f0b429' }, { x: 1300, y: 2520, color: '#6b8fd6' },
];

export const WELL = { x: 1275, y: 2545 };

export const MOORED_BOATS = [
  { x: 440, y: 2490, angle: 0.15, color: '#d9473f' },
  { x: 410, y: 2610, angle: 1.5, color: '#f0b429' },
  { x: 430, y: 2725, angle: -0.1, color: '#6b8fd6' },
  { x: 3300, y: 2820, angle: 0.4, color: '#2fa5a0' },
];

export const VEHICLE_SPAWNS = [
  { id: 'scooter-town', kind: 'scooter', x: 1235, y: 2458, heading: -0.4 },
  { id: 'scooter-harbor', kind: 'scooter', x: 830, y: 2600, heading: Math.PI },
  { id: 'rowboat-harbor', kind: 'rowboat', x: 470, y: 2600, heading: Math.PI },
  { id: 'rowboat-lake', kind: 'rowboat', x: 3215, y: 2800, heading: 0 },
];

export const PLAYER_START = { x: 1120, y: 2525 };

// ---------------------------------------------------------------- named regions

const inCircle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) < r;

export const REGIONS = [
  { name: 'Lantern Point', test: (x, y) => inCircle(x, y, 540, 1500, 430) },
  { name: 'Saltwind Harbor', test: (x, y) => inCircle(x, y, 1000, 2540, 560) },
  { name: 'Whispering Pines', test: (x, y) => inCircle(x, y, 1250, 1000, 480) },
  { name: 'Windmill Hill', test: (x, y) => inCircle(x, y, 1750, 1480, 380) },
  { name: 'Golden Wheat', test: (x, y) => x > WHEAT_FIELD.x - 40 && x < WHEAT_FIELD.x + WHEAT_FIELD.w + 40 && y > WHEAT_FIELD.y - 40 && y < WHEAT_FIELD.y + WHEAT_FIELD.h + 40 },
  { name: 'Falls of Bells', test: (x, y) => inCircle(x, y, 2470, 1180, 330) },
  { name: 'Mount Ember', test: (x, y) => inCircle(x, y, MOUNTAIN.x, MOUNTAIN.y, 620) },
  { name: 'Mirror Lake', test: (x, y) => inCircle(x, y, LAKE.x, LAKE.y, 520) },
  { name: 'The Salt Flats', test: (x, y) => x > 3800 && y < 1850 },
];

/** Region banner name for a world position. */
export function regionNameAt(x, y) {
  for (const region of REGIONS) if (region.test(x, y)) return region.name;
  if (seaDepthAt(x, y) > 0) return 'The Salt Sea';
  if (x > 2100) return 'River Meadow';
  return 'Saltwind Coast';
}

export const WORLD_CENTER = { x: WORLD_W / 2, y: WORLD_H / 2 };
export const SOUTH_BEACH_RIVER_MOUTH = { x: 1620, y: 3500 };
