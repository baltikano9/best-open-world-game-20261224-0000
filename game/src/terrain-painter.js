// Paints the whole static ground of the world once into an offscreen texture: meadow, forest floor, wheat, mountain,
// salt flats, sea and shore, lake, river, flowers, cliffs, edge-stoned roads, plaza, bridges and docks.

import { TAU } from './math-utils.js';
import { createRng, rangeOf, pickFrom, valueNoise2d } from './random.js';
import {
  WORLD_W, WORLD_H, westCoastX, southCoastY, HEADLANDS, LAKE, ISLET, RIVER, MOUNTAIN, WHEAT_FIELD,
  FOREST_ZONES, ROADS, BRIDGES, DOCKS, isSaltFlat, saltFlatBoundary,
} from './world-layout.js';
import { CELL, GRID_COLS, GRID_ROWS, TERRAIN_BIT } from './terrain-grid.js';

export const TEXTURE_SCALE = 0.7;

const WATER_BANDS = [
  [-0, '#8fe6dc'], [-30, '#6fd6d8'], [-70, '#52bfd6'], [-110, '#3ea4cf'], [-150, '#2e8ac0'], [-300, '#2677b2'], [-600, '#1f6aa5'],
];

export function bakeWorldTexture(grid, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(WORLD_W * TEXTURE_SCALE);
  canvas.height = Math.ceil(WORLD_H * TEXTURE_SCALE);
  const ctx = canvas.getContext('2d');
  ctx.scale(TEXTURE_SCALE, TEXTURE_SCALE);
  const rng = createRng((seed ^ 0x9e3779b9) >>> 0);
  paintMeadowBase(ctx, rng);
  paintForestFloor(ctx, rng);
  paintWheatField(ctx, rng);
  paintMountain(ctx, rng);
  paintSaltFlats(ctx, rng);
  paintSeaAndShore(ctx, rng);
  paintHeadlands(ctx, rng);
  paintLake(ctx);
  paintRiver(ctx);
  paintGroundDetail(ctx, grid, rng);
  paintRoads(ctx, rng);
  paintTownGround(ctx, rng);
  paintBridgesAndDocks(ctx);
  return canvas;
}

// ---------------------------------------------------------------- helpers

function polygon(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function westSeaPolygon(offset) {
  const pts = [[-60, -60]];
  for (let y = -60; y <= WORLD_H + 60; y += 30) pts.push([westCoastX(y) + offset, y]);
  pts.push([-60, WORLD_H + 60]);
  return pts;
}

function southSeaPolygon(offset) {
  const pts = [[-60, WORLD_H + 60]];
  for (let x = -60; x <= WORLD_W + 60; x += 30) pts.push([x, southCoastY(x) - offset]);
  pts.push([WORLD_W + 60, WORLD_H + 60]);
  return pts;
}

function noisyDisc(cx, cy, radius, amplitude, salt) {
  const pts = [];
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * TAU;
    const n = valueNoise2d(Math.cos(a) * 2 + 10 + salt, Math.sin(a) * 2 + 10 + salt, salt) - 0.5;
    pts.push([cx + Math.cos(a) * (radius + amplitude * n), cy + Math.sin(a) * (radius + amplitude * n)]);
  }
  return pts;
}

// ---------------------------------------------------------------- ground layers

function paintMeadowBase(ctx, rng) {
  ctx.fillStyle = '#8ccb57';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  const tones = ['#7cc04f', '#9ad45f', '#86c853', '#a3d86a', '#74b848', '#b0dc72'];
  for (let i = 0; i < 760; i++) {
    ellipse(ctx, rng() * WORLD_W, rng() * WORLD_H, rangeOf(rng, 60, 230), rangeOf(rng, 40, 160), pickFrom(rng, tones), 0.32);
  }
  // sunlit golden meadow east of the river
  for (let i = 0; i < 90; i++) {
    ellipse(ctx, rangeOf(rng, 2500, 3900), rangeOf(rng, 1250, 2350), rangeOf(rng, 80, 220), rangeOf(rng, 50, 140), '#bfe07a', 0.3);
  }
}

function paintForestFloor(ctx, rng) {
  for (const zone of FOREST_ZONES) {
    const g = ctx.createRadialGradient(zone.x, zone.y, zone.r * 0.2, zone.x, zone.y, zone.r * 1.05);
    g.addColorStop(0, 'rgba(46,115,70,0.75)');
    g.addColorStop(0.7, 'rgba(60,130,72,0.55)');
    g.addColorStop(1, 'rgba(70,140,75,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.r * 1.05, 0, TAU);
    ctx.fill();
    const blobs = Math.floor(zone.r / 5);
    for (let i = 0; i < blobs; i++) {
      const a = rng() * TAU;
      const d = Math.sqrt(rng()) * zone.r * 0.9;
      ellipse(ctx, zone.x + Math.cos(a) * d, zone.y + Math.sin(a) * d, rangeOf(rng, 24, 70), rangeOf(rng, 18, 50), rng() < 0.5 ? '#2f7a44' : '#3b8a4c', 0.28);
    }
  }
}

function paintWheatField(ctx, rng) {
  const f = WHEAT_FIELD;
  roundedRect(ctx, f.x - 16, f.y - 16, f.w + 32, f.h + 32, 30);
  ctx.fillStyle = '#5fa646';
  ctx.fill();
  roundedRect(ctx, f.x, f.y, f.w, f.h, 18);
  ctx.save();
  ctx.clip();
  for (let x = f.x; x < f.x + f.w; x += 26) {
    ctx.fillStyle = Math.floor((x - f.x) / 26) % 2 === 0 ? '#e9c64e' : '#d8ab38';
    ctx.fillRect(x, f.y, 26, f.h);
  }
  ctx.strokeStyle = 'rgba(160,110,20,0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 2600; i++) {
    const x = f.x + rng() * f.w;
    const y = f.y + rng() * f.h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rangeOf(rng, -2, 2), y - rangeOf(rng, 5, 10));
    ctx.stroke();
  }
  ctx.restore();
}

function paintMountain(ctx, rng) {
  const rings = [
    [MOUNTAIN.radius + 10, '#b6a68c', '#a39378'], [470, '#c0b197', '#aea083'], [390, '#cabca3', '#b7a98e'],
    [310, '#d3c7b0', '#c0b49b'], [235, '#dcd2be', '#cdc2ab'], [MOUNTAIN.summitRadius, '#e8e0cf', '#d9cfba'],
  ];
  rings.forEach(([radius, light, dark], i) => {
    polygon(ctx, noisyDisc(MOUNTAIN.x + 8, MOUNTAIN.y + 12, radius, 50, 40 + i), dark);
    polygon(ctx, noisyDisc(MOUNTAIN.x - 4, MOUNTAIN.y - 6, radius - 6, 50, 40 + i), light);
  });
  ctx.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + rng() * 0.2;
    const r0 = rangeOf(rng, 180, 240);
    const r1 = rangeOf(rng, 380, 520);
    ctx.strokeStyle = 'rgba(120,102,82,0.28)';
    ctx.lineWidth = rangeOf(rng, 8, 16);
    ctx.beginPath();
    ctx.moveTo(MOUNTAIN.x + Math.cos(a) * r0, MOUNTAIN.y + Math.sin(a) * r0);
    ctx.lineTo(MOUNTAIN.x + Math.cos(a + 0.08) * r1, MOUNTAIN.y + Math.sin(a + 0.08) * r1);
    ctx.stroke();
  }
  ctx.fillStyle = '#e3dac6';
  ctx.beginPath();
  ctx.arc(MOUNTAIN.x, MOUNTAIN.y, MOUNTAIN.summitRadius - 24, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,135,110,0.45)';
  ctx.lineWidth = 2;
  for (let r = 40; r < MOUNTAIN.summitRadius - 24; r += 36) {
    ctx.beginPath();
    ctx.arc(MOUNTAIN.x, MOUNTAIN.y, r, 0, TAU);
    ctx.stroke();
  }
}

function paintSaltFlats(ctx, rng) {
  const { edgeX, edgeY } = saltFlatBoundary;
  const pts = [];
  for (let y = -40; y <= 1760; y += 30) pts.push([edgeX(y), y]);
  for (let x = edgeX(1760); x <= WORLD_W + 40; x += 30) pts.push([x, edgeY(x)]);
  pts.push([WORLD_W + 40, -40]);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(232,215,160,0.55)';
  ctx.lineWidth = 120;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts) ctx.lineTo(p[0], p[1]);
  ctx.stroke();
  ctx.restore();
  polygon(ctx, pts, '#f1ece0');
  ctx.strokeStyle = 'rgba(205,194,170,0.6)';
  ctx.lineWidth = 2;
  const size = 64;
  for (let cy = 0; cy < 1900; cy += size * 0.87) {
    for (let cx = 3700; cx < WORLD_W; cx += size) {
      const ox = Math.round(cy / (size * 0.87)) % 2 === 0 ? 0 : size / 2;
      const hx = cx + ox;
      if (!isSaltFlat(hx, cy)) continue;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + TAU / 12;
        const px = hx + Math.cos(a) * size * 0.55;
        const py = cy + Math.sin(a) * size * 0.55;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  for (let i = 0; i < 16; i++) {
    const x = rangeOf(rng, 3980, 5100);
    const y = rangeOf(rng, 150, 1650);
    if (!isSaltFlat(x, y)) continue;
    const rx = rangeOf(rng, 50, 130);
    const ry = rx * rangeOf(rng, 0.4, 0.7);
    ellipse(ctx, x, y, rx + 8, ry + 6, '#e3d8bf', 0.8);
    ellipse(ctx, x, y, rx, ry, i % 3 === 0 ? '#8fd6d0' : '#eaa6a0', 0.75);
    ellipse(ctx, x - rx * 0.15, y - ry * 0.2, rx * 0.6, ry * 0.5, i % 3 === 0 ? '#b6e8e2' : '#f5cbc4', 0.8);
  }
  for (let i = 0; i < 50; i++) {
    const x = rangeOf(rng, 3950, 5150);
    const y = rangeOf(rng, 100, 1700);
    if (!isSaltFlat(x, y)) continue;
    const s = rangeOf(rng, 10, 24);
    polygon(ctx, [[x - s, y + s * 0.4], [x, y - s], [x + s, y + s * 0.4]], '#fffdf6');
    polygon(ctx, [[x, y - s], [x + s, y + s * 0.4], [x, y + s * 0.4]], '#dcd5c4');
  }
}

function paintSeaAndShore(ctx, rng) {
  const band = (offset, color) => {
    polygon(ctx, westSeaPolygon(offset), color);
    polygon(ctx, southSeaPolygon(offset), color);
  };
  band(64, '#f0dfae');
  band(24, '#e6cf94');
  for (const [offset, color] of WATER_BANDS) band(offset, color);

  // foam line and faint swells
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let y = -60; y <= WORLD_H + 60; y += 30) {
    if (y === -60) ctx.moveTo(westCoastX(y) - 4, y);
    else ctx.lineTo(westCoastX(y) - 4, y);
  }
  ctx.stroke();
  ctx.beginPath();
  for (let x = -60; x <= WORLD_W + 60; x += 30) {
    if (x === -60) ctx.moveTo(x, southCoastY(x) + 4);
    else ctx.lineTo(x, southCoastY(x) + 4);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const x = rng() * 900;
    const y = rng() * WORLD_H;
    if (x > westCoastX(y) - 60) continue;
    ctx.beginPath();
    ctx.arc(x, y, rangeOf(rng, 12, 30), 3.6, 5.8);
    ctx.stroke();
  }
  for (let i = 0; i < 420; i++) {
    const x = rng() * WORLD_W;
    const y = 3300 + rng() * 500;
    if (y < southCoastY(x) + 60) continue;
    ctx.beginPath();
    ctx.arc(x, y, rangeOf(rng, 12, 30), 3.6, 5.8);
    ctx.stroke();
  }
}

/** Land pushed out into the sea (the lighthouse headland), painted over the foam line so it reads as solid ground. */
function paintHeadlands(ctx, rng) {
  for (const h of HEADLANDS) {
    const rings = [[h.r + 150, '#3ea4cf'], [h.r + 110, '#52bfd6'], [h.r + 70, '#6fd6d8'], [h.r + 30, '#8fe6dc'], [h.r + 8, '#e6cf94'], [h.r, '#f0dfae'], [h.r - 50, '#8ccb57']];
    for (const [radius, color] of rings) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(h.x, h.y, radius, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 40; i++) {
      const a = rng() * TAU;
      ellipse(ctx, h.x + Math.cos(a) * (h.r - 90 * rng()), h.y + Math.sin(a) * (h.r - 90 * rng()), rangeOf(rng, 20, 60), rangeOf(rng, 14, 40), '#7cc04f', 0.35);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r + 14, 0, TAU);
    ctx.stroke();
  }
}

function paintLake(ctx) {
  ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx + 58, LAKE.ry + 42, '#ecd9a0');
  ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, '#8fe6dc');
  ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx * 0.88, LAKE.ry * 0.88, '#6fd6d8');
  ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx * 0.78, LAKE.ry * 0.78, '#52bfd6');
  ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx * 0.679, LAKE.ry * 0.679, '#3a9ac4');
  ellipse(ctx, LAKE.x + 20, LAKE.y + 12, LAKE.rx * 0.5, LAKE.ry * 0.5, '#2e8ac0', 0.7);
  const ringColors = [[ISLET.r + 90, '#52bfd6'], [ISLET.r + 58, '#6fd6d8'], [ISLET.r + 26, '#8fe6dc'], [ISLET.r + 8, '#e6cf94'], [ISLET.r, '#ecd9a0'], [ISLET.r - 34, '#8ccb57']];
  for (const [radius, color] of ringColors) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ISLET.x, ISLET.y, radius, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(ISLET.x, ISLET.y, ISLET.r + 12, 0, TAU);
  ctx.stroke();
}

function strokeRiver(ctx, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(RIVER[0][0], RIVER[0][1]);
  for (let i = 1; i < RIVER.length; i++) ctx.lineTo(RIVER[i][0], RIVER[i][1]);
  ctx.stroke();
}

function paintRiver(ctx) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  strokeRiver(ctx, 132, '#ecd9a0');
  strokeRiver(ctx, 86, '#8fe6dc');
  strokeRiver(ctx, 66, '#6fd6d8');
  strokeRiver(ctx, 46, '#52bfd6');
  strokeRiver(ctx, 26, '#3a9ac4');
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([22, 30]);
  strokeRiver(ctx, 3, 'rgba(255,255,255,0.4)');
  ctx.setLineDash([]);
}

// ---------------------------------------------------------------- detail: flowers, speckle, rock, cliffs

function paintGroundDetail(ctx, grid, rng) {
  const blocked = TERRAIN_BIT.SHALLOW | TERRAIN_BIT.DEEP | TERRAIN_BIT.CLIFF | TERRAIN_BIT.ROCK | TERRAIN_BIT.SAND | TERRAIN_BIT.PLANK;
  const bitsAt = (x, y) => grid.cells[Math.floor(y / CELL) * GRID_COLS + Math.floor(x / CELL)] || 0;

  const petals = ['#ffffff', '#ffe14d', '#ff8fb3', '#b79bff', '#ff7a59', '#fff1a8'];
  for (let i = 0; i < 9500; i++) {
    const x = rng() * WORLD_W;
    const y = rng() * WORLD_H;
    if (bitsAt(x, y) & blocked || isSaltFlat(x, y)) continue;
    const cluster = valueNoise2d(x / 160, y / 160, 12);
    if (cluster < 0.45) continue;
    const color = pickFrom(rng, petals);
    ctx.fillStyle = color;
    const s = rangeOf(rng, 2.4, 3.8);
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(x + Math.cos(k * 1.57) * s * 0.8, y + Math.sin(k * 1.57) * s * 0.8, s * 0.7, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#f4a300';
    ctx.beginPath();
    ctx.arc(x, y, s * 0.55, 0, TAU);
    ctx.fill();
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < 9000; i++) {
    const x = rng() * WORLD_W;
    const y = rng() * WORLD_H;
    if (bitsAt(x, y) & blocked || isSaltFlat(x, y)) continue;
    ctx.strokeStyle = rng() < 0.5 ? 'rgba(80,150,60,0.55)' : 'rgba(190,225,110,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rangeOf(rng, -3, 3), y - rangeOf(rng, 5, 10));
    ctx.stroke();
  }

  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const bits = grid.cells[row * GRID_COLS + col];
      const x = col * CELL;
      const y = row * CELL;
      if (bits & TERRAIN_BIT.CLIFF) {
        paintCliffBlock(ctx, rng, x + CELL / 2, y + CELL / 2);
      } else if (bits & TERRAIN_BIT.ROCK) {
        if (rng() < 0.18) paintRockFacet(ctx, rng, x + rng() * CELL, y + rng() * CELL);
      } else if (bits & TERRAIN_BIT.SAND && !(bits & (TERRAIN_BIT.SHALLOW | TERRAIN_BIT.DEEP))) {
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = rng() < 0.5 ? 'rgba(190,160,100,0.65)' : 'rgba(255,248,215,0.8)';
          ctx.beginPath();
          ctx.arc(x + rng() * CELL, y + rng() * CELL, rangeOf(rng, 0.8, 1.9), 0, TAU);
          ctx.fill();
        }
      }
    }
  }
}

function paintCliffBlock(ctx, rng, cx, cy) {
  const w = rangeOf(rng, 22, 36);
  const h = rangeOf(rng, 22, 34);
  const x = cx + rangeOf(rng, -6, 6);
  const y = cy + rangeOf(rng, -6, 6);
  polygon(ctx, [[x - w / 2, y - h / 2 + 4], [x, y - h / 2 - 3], [x + w / 2, y - h / 2 + 5], [x + w / 2 + 2, y + h / 2], [x - w / 2 - 2, y + h / 2]], pickFrom(rng, ['#7a6c60', '#6f6258', '#857466']));
  polygon(ctx, [[x - w / 2, y - h / 2 + 4], [x, y - h / 2 - 3], [x + w / 2, y - h / 2 + 5], [x, y - h / 6]], pickFrom(rng, ['#b3a392', '#a89888', '#bfae9c']));
  polygon(ctx, [[x + w / 4, y - h / 6], [x + w / 2, y - h / 2 + 5], [x + w / 2 + 2, y + h / 2], [x + w / 6, y + h / 3]], '#5d5148');
}

function paintRockFacet(ctx, rng, x, y) {
  const s = rangeOf(rng, 7, 16);
  polygon(ctx, [[x - s, y + s * 0.5], [x - s * 0.2, y - s * 0.8], [x + s, y + s * 0.3], [x + s * 0.3, y + s * 0.8]], pickFrom(rng, ['#9c8e7c', '#a99b88', '#b6a894']));
  polygon(ctx, [[x - s * 0.2, y - s * 0.8], [x + s, y + s * 0.3], [x + s * 0.1, y + s * 0.1]], 'rgba(255,255,255,0.35)');
  polygon(ctx, [[x + s * 0.1, y + s * 0.1], [x + s, y + s * 0.3], [x + s * 0.3, y + s * 0.8]], 'rgba(60,45,35,0.35)');
}

// ---------------------------------------------------------------- roads, plaza, bridges, docks

const ROAD_COLORS = {
  road: { edge: '#9b7a50', body: '#dbb77f', center: '#e9cd9c' },
  path: { edge: '#8d7d4b', body: '#c9b074', center: '#d8c48a' },
  switchback: { edge: '#7d6b58', body: '#c8b69a', center: '#d8c9ae' },
};

function strokePolylineWide(ctx, poly, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
  ctx.stroke();
}

function paintRoads(ctx, rng) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const r of ROADS) strokePolylineWide(ctx, r.smooth.map((p) => [p[0] + 2, p[1] + 4]), r.width + 14, 'rgba(70,45,20,0.25)');
  for (const r of ROADS) strokePolylineWide(ctx, r.smooth, r.width + 8, ROAD_COLORS[r.kind].edge);
  for (const r of ROADS) strokePolylineWide(ctx, r.smooth, r.width, ROAD_COLORS[r.kind].body);
  for (const r of ROADS) strokePolylineWide(ctx, r.smooth, r.width * 0.55, ROAD_COLORS[r.kind].center);
  ctx.setLineDash([14, 20]);
  for (const r of ROADS) strokePolylineWide(ctx, r.smooth, 3, 'rgba(160,120,70,0.35)');
  ctx.setLineDash([]);

  const stones = ['#a8a49b', '#bdb8ac', '#8f8b84', '#cfc9bb'];
  for (const r of ROADS) {
    const half = r.width / 2;
    const spacing = r.kind === 'path' ? 40 : 24;
    let carried = 0;
    for (let i = 0; i < r.smooth.length - 1; i++) {
      const [ax, ay] = r.smooth[i];
      const [bx, by] = r.smooth[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      if (len === 0) continue;
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      for (let t = spacing - carried; t < len; t += spacing) {
        const px = ax + ((bx - ax) * t) / len;
        const py = ay + ((by - ay) * t) / len;
        for (const side of [-1, 1]) {
          if (rng() < 0.18) continue;
          const off = half + 3 + rangeOf(rng, -1.5, 2.5);
          const sx = px + nx * off * side;
          const sy = py + ny * off * side;
          const rx = rangeOf(rng, 3, r.kind === 'path' ? 4.5 : 6.5);
          ellipse(ctx, sx + 1, sy + 2, rx, rx * 0.7, 'rgba(50,40,30,0.35)');
          ellipse(ctx, sx, sy, rx, rx * 0.7, pickFrom(rng, stones));
          ellipse(ctx, sx - rx * 0.25, sy - rx * 0.25, rx * 0.4, rx * 0.25, 'rgba(255,255,255,0.5)');
        }
      }
      carried = (carried + len) % spacing;
    }
  }
}

function paintTownGround(ctx, rng) {
  // harbor quay along the coast
  const quay = [];
  for (let y = 2470; y <= 2730; y += 20) quay.push([westCoastX(y) + 8, y]);
  quay.push([670, 2730], [670, 2470]);
  polygon(ctx, quay, '#c9b79a');
  ctx.strokeStyle = 'rgba(120,100,75,0.5)';
  ctx.lineWidth = 2;
  for (let y = 2480; y < 2730; y += 22) {
    ctx.beginPath();
    ctx.moveTo(westCoastX(y) + 8, y);
    ctx.lineTo(670, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(90,70,50,0.6)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(670, 2470);
  ctx.lineTo(670, 2730);
  ctx.stroke();

  // cobbled plaza where five roads meet
  const px = 1150;
  const py = 2480;
  ellipse(ctx, px, py + 4, 112, 106, 'rgba(60,40,20,0.3)');
  ellipse(ctx, px, py, 108, 102, '#a69272');
  ellipse(ctx, px, py, 100, 94, '#cdbd9c');
  for (let i = 0; i < 160; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * 92;
    ellipse(ctx, px + Math.cos(a) * d, py + Math.sin(a) * d * 0.94, rangeOf(rng, 4, 8), rangeOf(rng, 3, 6), rng() < 0.5 ? '#b8a784' : '#dccfae', 0.7);
  }
  ctx.strokeStyle = '#efe3c6';
  ctx.lineWidth = 5;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(a) * 18, py + Math.sin(a) * 18);
    ctx.lineTo(px + Math.cos(a) * 68, py + Math.sin(a) * 68);
    ctx.stroke();
  }
  ellipse(ctx, px, py, 18, 18, '#efe3c6');
  ellipse(ctx, px, py, 10, 10, '#d9473f');
}

function paintBridgesAndDocks(ctx) {
  for (const b of BRIDGES) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = 'rgba(0,40,60,0.3)';
    ctx.fillRect(-b.length / 2 + 6, -b.width / 2 + 10, b.length, b.width);
    ctx.fillStyle = '#bfb7a5';
    ctx.fillRect(-b.length / 2 - 6, -b.width / 2 - 2, 22, b.width + 4);
    ctx.fillRect(b.length / 2 - 16, -b.width / 2 - 2, 22, b.width + 4);
    ctx.fillStyle = '#b07a45';
    ctx.fillRect(-b.length / 2 + 8, -b.width / 2, b.length - 16, b.width);
    ctx.strokeStyle = '#8a5a2c';
    ctx.lineWidth = 2;
    for (let x = -b.length / 2 + 14; x < b.length / 2 - 8; x += 11) {
      ctx.beginPath();
      ctx.moveTo(x, -b.width / 2);
      ctx.lineTo(x, b.width / 2);
      ctx.stroke();
    }
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#6e4526';
      ctx.fillRect(-b.length / 2 + 8, side * (b.width / 2) - 4, b.length - 16, 8);
      ctx.fillStyle = '#9a6a3a';
      ctx.fillRect(-b.length / 2 + 8, side * (b.width / 2) - 4, b.length - 16, 3);
      for (let x = -b.length / 2 + 12; x <= b.length / 2 - 12; x += 38) {
        ctx.fillStyle = '#5a361c';
        ctx.fillRect(x - 4, side * (b.width / 2) - 6, 9, 12);
      }
    }
    ctx.restore();
  }
  for (const d of DOCKS) {
    ctx.fillStyle = 'rgba(0,40,60,0.28)';
    ctx.fillRect(d.x + 6, d.y + 9, d.w, d.h);
    ctx.fillStyle = '#b88650';
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.strokeStyle = '#8e6234';
    ctx.lineWidth = 2;
    for (let x = d.x + 10; x < d.x + d.w; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, d.y);
      ctx.lineTo(x, d.y + d.h);
      ctx.stroke();
    }
    ctx.fillStyle = '#d8aa72';
    ctx.fillRect(d.x, d.y, d.w, 3);
    for (let x = d.x + 6; x < d.x + d.w; x += 44) {
      for (const y of [d.y, d.y + d.h]) {
        ctx.fillStyle = '#5a3a1e';
        ctx.beginPath();
        ctx.arc(x, y, 5.5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#8a6238';
        ctx.beginPath();
        ctx.arc(x - 1.2, y - 1.2, 2.4, 0, TAU);
        ctx.fill();
      }
    }
  }
}
