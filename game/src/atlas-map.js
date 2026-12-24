// The full Atlas: a parchment chart painted from the same layout data as the world, plus a live overlay
// (lantern flames, player marker, dotted suggested route, found pages).

import { TAU } from './math-utils.js';
import { createRng, rangeOf } from './random.js';
import {
  WORLD_W, WORLD_H, westCoastX, southCoastY, HEADLANDS, LAKE, ISLET, RIVER, MOUNTAIN, WHEAT_FIELD, ROADS,
  BRIDGES, DOCKS, BUILDINGS, LANDMARKS, PAGE_DEFS, saltFlatBoundary, isSaltFlat, LANTERNS,
} from './world-layout.js';
import { FONT_SERIF, FONT_SANS, PALETTE, drawText, drawFlameIcon } from './ui-style.js';

export const ATLAS_FRAME = { x: 140, y: 36, w: 1000, h: 731 };
const K = ATLAS_FRAME.w / WORLD_W;
const INK = '#4a2f1d';
const SEA_WASH = '#a9c9c4';
const SEA_INK = '#5f8f98';

const LABELS = {
  harbor: { dx: 18, dy: 4, align: 'left' },
  lighthouse: { dx: 22, dy: -4, align: 'left' },
  windmill: { dx: 26, dy: -6, align: 'left' }, // east of the sails: clear of the lantern flame, the route and the You marker
  elder: { dx: 20, dy: -2, align: 'left' },
  falls: { dx: -20, dy: -12, align: 'right' },
  observatory: { dx: 22, dy: -4, align: 'left' },
  shrine: { dx: 0, dy: 32, align: 'center' },
  saltflats: { dx: 0, dy: 34, align: 'center' },
};

const mx = (x) => x * K;
const my = (y) => y * K;

function inkLabel(ctx, text, x, y, size, align = 'center', options = {}) {
  const { italic = true, weight = 700, color = INK, spacing = 0 } = options;
  ctx.save();
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${FONT_SERIF}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(244,228,186,0.92)';
  ctx.lineWidth = 5;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function polyPath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(mx(points[0][0]), my(points[0][1]));
  for (let i = 1; i < points.length; i++) ctx.lineTo(mx(points[i][0]), my(points[i][1]));
}

function westSeaPoints(offset) {
  const pts = [[-100, -100]];
  for (let y = -100; y <= WORLD_H + 100; y += 40) pts.push([westCoastX(y) + offset, y]);
  pts.push([-100, WORLD_H + 100]);
  return pts;
}

function southSeaPoints(offset) {
  const pts = [[-100, WORLD_H + 100]];
  for (let x = -100; x <= WORLD_W + 100; x += 40) pts.push([x, southCoastY(x) - offset]);
  pts.push([WORLD_W + 100, WORLD_H + 100]);
  return pts;
}

/** Builds the static parchment chart as a canvas the size of ATLAS_FRAME. */
export function buildAtlasTexture(scenery) {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_FRAME.w;
  canvas.height = ATLAS_FRAME.h;
  const ctx = canvas.getContext('2d');
  const rng = createRng(77);
  paintParchment(ctx, rng);
  paintSeaWash(ctx);
  paintLandFeatures(ctx, rng, scenery);
  paintRoadsAndPlaces(ctx);
  for (const landmark of LANDMARKS) drawLandmarkIcon(ctx, landmark.id, mx(landmark.x), my(landmark.y));
  paintLabels(ctx);
  paintCartouche(ctx);
  paintBorder(ctx);
  return canvas;
}

function paintParchment(ctx, rng) {
  const g = ctx.createRadialGradient(500, 365, 80, 500, 365, 640);
  g.addColorStop(0, '#f4e4b8');
  g.addColorStop(1, '#e0c48c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ATLAS_FRAME.w, ATLAS_FRAME.h);
  for (let i = 0; i < 16; i++) {
    const x = rng() * ATLAS_FRAME.w;
    const y = rng() * ATLAS_FRAME.h;
    const r = rangeOf(rng, 40, 140);
    const stain = ctx.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, 'rgba(150,100,40,0.11)');
    stain.addColorStop(1, 'rgba(150,100,40,0)');
    ctx.fillStyle = stain;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = `rgba(110,75,30,${rng() * 0.08})`;
    ctx.fillRect(rng() * ATLAS_FRAME.w, rng() * ATLAS_FRAME.h, rangeOf(rng, 1, 2.4), rangeOf(rng, 1, 2.4));
  }
}

function paintSeaWash(ctx) {
  const fillBand = (offset, color, alpha) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    for (const pts of [westSeaPoints(offset), southSeaPoints(offset)]) {
      ctx.beginPath();
      ctx.moveTo(mx(pts[0][0]), my(pts[0][1]));
      for (const p of pts) ctx.lineTo(mx(p[0]), my(p[1]));
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  fillBand(40, '#ecd9a8', 1);
  fillBand(0, SEA_WASH, 0.95);
  fillBand(-150, '#97bcba', 0.8);
  // ink ripple lines parallel to the coast
  ctx.strokeStyle = SEA_INK;
  ctx.lineJoin = 'round';
  [[0, 1.6, 0.8], [-60, 1, 0.5], [-130, 1, 0.38], [-220, 1, 0.26], [-330, 1, 0.16]].forEach(([offset, width, alpha]) => {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    for (const pts of [westSeaPoints(offset).slice(1, -1), southSeaPoints(offset).slice(1, -1)]) {
      polyPath(ctx, pts);
      ctx.stroke();
    }
  });
  ctx.globalAlpha = 1;
  // headland land
  for (const h of HEADLANDS) {
    ctx.fillStyle = '#ecd9a8';
    ctx.beginPath();
    ctx.arc(mx(h.x), my(h.y), mx(h.r + 10), 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = SEA_INK;
    ctx.globalAlpha = 0.6;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(mx(h.x), my(h.y), mx(h.r + 90), 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  // coastline ink
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  const coastWest = [];
  for (let y = 0; y <= WORLD_H; y += 40) coastWest.push([westCoastX(y), y]);
  polyPath(ctx, coastWest);
  ctx.stroke();
  const coastSouth = [];
  for (let x = 0; x <= WORLD_W; x += 40) coastSouth.push([x, southCoastY(x)]);
  polyPath(ctx, coastSouth);
  ctx.stroke();
  // headland covers the west coast ink
  for (const h of HEADLANDS) {
    ctx.fillStyle = '#ecd9a8';
    ctx.beginPath();
    ctx.arc(mx(h.x), my(h.y), mx(h.r + 6), 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function paintLandFeatures(ctx, rng, scenery) {
  // lake and islet
  ctx.fillStyle = SEA_WASH;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(mx(LAKE.x), my(LAKE.y), mx(LAKE.rx), my(LAKE.ry), 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = SEA_INK;
  ctx.lineWidth = 1;
  for (const s of [0.82, 0.62, 0.42]) {
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(mx(LAKE.x), my(LAKE.y), mx(LAKE.rx * s), my(LAKE.ry * s), 0, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ecd9a8';
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(mx(ISLET.x), my(ISLET.y), mx(ISLET.r), 0, TAU);
  ctx.fill();
  ctx.stroke();

  // river
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = SEA_INK;
  ctx.lineWidth = 7.5;
  polyPath(ctx, RIVER);
  ctx.stroke();
  ctx.strokeStyle = SEA_WASH;
  ctx.lineWidth = 5.2;
  polyPath(ctx, RIVER);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 7]);
  polyPath(ctx, RIVER);
  ctx.stroke();
  ctx.setLineDash([]);

  // wheat field
  const f = WHEAT_FIELD;
  ctx.fillStyle = 'rgba(236,205,120,0.85)';
  ctx.fillRect(mx(f.x), my(f.y), mx(f.w), my(f.h));
  ctx.strokeStyle = 'rgba(190,140,40,0.75)';
  ctx.lineWidth = 1;
  for (let x = f.x; x < f.x + f.w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(mx(x), my(f.y));
    ctx.lineTo(mx(x), my(f.y + f.h));
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(mx(f.x), my(f.y), mx(f.w), my(f.h));

  // salt flats
  const { edgeX, edgeY } = saltFlatBoundary;
  const salt = [];
  for (let y = -40; y <= 1760; y += 30) salt.push([edgeX(y), y]);
  for (let x = edgeX(1760); x <= WORLD_W + 40; x += 30) salt.push([x, edgeY(x)]);
  salt.push([WORLD_W + 40, -40]);
  polyPath(ctx, salt);
  ctx.closePath();
  ctx.fillStyle = '#f8f1dc';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([2, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 520; i++) {
    const x = rangeOf(rng, 3850, WORLD_W);
    const y = rangeOf(rng, 0, 1780);
    if (!isSaltFlat(x, y)) continue;
    ctx.fillStyle = 'rgba(120,95,60,0.45)';
    ctx.fillRect(mx(x), my(y), 1.3, 1.3);
  }
  for (let i = 0; i < 9; i++) {
    const x = rangeOf(rng, 4000, 5100);
    const y = rangeOf(rng, 200, 1600);
    if (!isSaltFlat(x, y)) continue;
    ctx.fillStyle = 'rgba(230,150,150,0.7)';
    ctx.beginPath();
    ctx.ellipse(mx(x), my(y), rangeOf(rng, 6, 12), rangeOf(rng, 3, 6), 0, 0, TAU);
    ctx.fill();
  }

  // mountain hachures
  const cx = mx(MOUNTAIN.x);
  const cy = my(MOUNTAIN.y);
  ctx.fillStyle = 'rgba(190,170,130,0.45)';
  ctx.beginPath();
  ctx.arc(cx, cy, mx(MOUNTAIN.radius), 0, TAU);
  ctx.fill();
  [[520, 0.9], [430, 0.9], [340, 1.1], [250, 1.2], [170, 1.4]].forEach(([r, w], i) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = w;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    for (let a = 0; a <= TAU + 0.05; a += 0.1) {
      const rr = mx(r) * (1 + 0.05 * Math.sin(a * 3 + i) + 0.03 * Math.sin(a * 7 + i * 2));
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.globalAlpha = 0.55;
    for (let a = 0.3; a < TAU; a += 0.17) {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * mx(r), cy + Math.sin(a) * mx(r));
      ctx.lineTo(cx + Math.cos(a) * (mx(r) - 6 - i), cy + Math.sin(a) * (mx(r) - 6 - i));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });

  // pine glyphs
  let counter = 0;
  for (const tree of scenery.trees) {
    if (tree.kind !== 'pine') continue;
    counter++;
    if (counter % 5 !== 0) continue;
    const x = mx(tree.x);
    const y = my(tree.y);
    ctx.fillStyle = '#7a9a58';
    ctx.strokeStyle = '#3f5a2c';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x + 4.5, y + 1);
    ctx.lineTo(x - 4.5, y + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5b3a1d';
    ctx.fillRect(x - 0.7, y + 1, 1.4, 2.2);
  }
}

function paintRoadsAndPlaces(ctx) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const r of ROADS) {
    if (r.kind === 'path') {
      ctx.strokeStyle = '#7a5530';
      ctx.lineWidth = 1.7;
      ctx.setLineDash([5, 4]);
      polyPath(ctx, r.smooth);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = '#7a5530';
      ctx.lineWidth = r.kind === 'switchback' ? 3.4 : 4.4;
      polyPath(ctx, r.smooth);
      ctx.stroke();
    }
  }
  for (const r of ROADS) {
    if (r.kind === 'path') continue;
    ctx.strokeStyle = '#f2e1b0';
    ctx.lineWidth = r.kind === 'switchback' ? 1.5 : 2.4;
    polyPath(ctx, r.smooth);
    ctx.stroke();
  }
  for (const b of BRIDGES) {
    ctx.save();
    ctx.translate(mx(b.x), my(b.y));
    ctx.rotate(b.angle);
    ctx.fillStyle = '#a8703c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.fillRect(-9, -4.5, 18, 9);
    ctx.strokeRect(-9, -4.5, 18, 9);
    ctx.restore();
  }
  for (const d of DOCKS) {
    ctx.fillStyle = '#a8703c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.fillRect(mx(d.x), my(d.y), mx(d.w), Math.max(3, my(d.h)));
    ctx.strokeRect(mx(d.x), my(d.y), mx(d.w), Math.max(3, my(d.h)));
  }
  for (const b of BUILDINGS) {
    const x = mx(b.x);
    const y = my(b.y);
    ctx.fillStyle = '#f3e4c4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.fillRect(x - 3, y - 3, 6, 4);
    ctx.strokeRect(x - 3, y - 3, 6, 4);
    ctx.fillStyle = b.roof;
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 3);
    ctx.lineTo(x, y - 7);
    ctx.lineTo(x + 4, y - 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawLandmarkIcon(ctx, id, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK;
  if (id === 'lighthouse') {
    ctx.fillStyle = '#f7f1e0';
    ctx.beginPath();
    ctx.moveTo(-6, 12); ctx.lineTo(-3.5, -12); ctx.lineTo(3.5, -12); ctx.lineTo(6, 12);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9473f';
    ctx.fillRect(-5, 1, 10, 4);
    ctx.fillRect(-4.2, -7, 8.4, 3.4);
    ctx.fillStyle = '#ffd36a';
    ctx.fillRect(-4, -17, 8, 5); ctx.strokeRect(-4, -17, 8, 5);
    ctx.fillStyle = '#7a2a22';
    ctx.beginPath(); ctx.moveTo(-5.5, -17); ctx.lineTo(0, -23); ctx.lineTo(5.5, -17); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (id === 'windmill') {
    ctx.fillStyle = '#f3e4c4';
    ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(-4, -6); ctx.lineTo(4, -6); ctx.lineTo(6, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a4b2a';
    ctx.beginPath(); ctx.moveTo(-5.5, -6); ctx.lineTo(0, -12); ctx.lineTo(5.5, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      const a = k * (TAU / 4) + 0.5;
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(Math.cos(a) * 14, -8 + Math.sin(a) * 14); ctx.stroke();
    }
  } else if (id === 'observatory') {
    ctx.fillStyle = '#e4d3ad';
    ctx.fillRect(-9, 0, 18, 11); ctx.strokeRect(-9, 0, 18, 11);
    ctx.fillStyle = '#3a9a8e';
    ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1, -9); ctx.lineTo(9, -16); ctx.stroke();
  } else if (id === 'shrine') {
    ctx.fillStyle = '#c9c3b2';
    ctx.fillRect(-9, -4, 4, 14); ctx.strokeRect(-9, -4, 4, 14);
    ctx.fillRect(5, -4, 4, 14); ctx.strokeRect(5, -4, 4, 14);
    ctx.fillRect(-11, -9, 22, 5); ctx.strokeRect(-11, -9, 22, 5);
    ctx.strokeStyle = SEA_INK;
    for (const dy of [12, 15]) { ctx.beginPath(); ctx.moveTo(-12, dy); ctx.quadraticCurveTo(-6, dy - 3, 0, dy); ctx.quadraticCurveTo(6, dy + 3, 12, dy); ctx.stroke(); }
  } else if (id === 'falls') {
    ctx.fillStyle = '#9d8f7c';
    ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(-9, -8); ctx.lineTo(9, -8); ctx.lineTo(12, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    for (const dx of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(dx, -7); ctx.lineTo(dx, 8); ctx.stroke(); }
    ctx.fillStyle = SEA_WASH;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, 10, 11, 4, 0, 0, TAU); ctx.fill(); ctx.stroke();
  } else if (id === 'elder') {
    ctx.fillStyle = '#6b4a2a';
    ctx.beginPath(); ctx.moveTo(-5, 12); ctx.lineTo(-3, -2); ctx.lineTo(3, -2); ctx.lineTo(5, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2b1c10';
    ctx.beginPath(); ctx.arc(0, 8, 2.6, Math.PI, 0); ctx.lineTo(2.6, 12); ctx.lineTo(-2.6, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6f9a4a';
    for (const [dx, dy, r] of [[-8, -6, 7], [8, -6, 7], [0, -12, 9], [0, -4, 8]]) { ctx.beginPath(); ctx.arc(dx, dy, r, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, -4, 6.5, 0, TAU); ctx.fill();
  } else if (id === 'harbor') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 9); ctx.moveTo(-5, -4); ctx.lineTo(5, -4); ctx.moveTo(-8, 3); ctx.quadraticCurveTo(0, 14, 8, 3); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -12, 2.2, 0, TAU); ctx.stroke();
  } else if (id === 'saltflats') {
    ctx.fillStyle = '#ffffff';
    for (const [dx, dy, s] of [[-9, 4, 8], [0, 0, 11], [9, 5, 7]]) {
      ctx.beginPath(); ctx.moveTo(dx - s, dy + s * 0.5); ctx.lineTo(dx, dy - s); ctx.lineTo(dx + s, dy + s * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}

function paintLabels(ctx) {
  for (const landmark of LANDMARKS) {
    const o = LABELS[landmark.id];
    inkLabel(ctx, landmark.name, mx(landmark.x) + o.dx, my(landmark.y) + o.dy, landmark.id === 'saltflats' ? 17 : 15, o.align);
  }
  inkLabel(ctx, 'Mount Ember', mx(MOUNTAIN.x) + 6, my(MOUNTAIN.y) + 78, 13, 'center', { color: '#6b4a2a' });
  // inside the lake's west half: the shrine's lantern circle sits above the islet, so keep well left of it
  inkLabel(ctx, 'Mirror Lake', mx(LAKE.x) - 58, my(LAKE.y) - 8, 14, 'center', { color: '#2f5f6a' });
  inkLabel(ctx, 'Whispering Pines', mx(1250), my(1210), 13, 'center', { color: '#3f5a2c' });
  inkLabel(ctx, 'Golden Wheat', mx(WHEAT_FIELD.x + WHEAT_FIELD.w / 2), my(WHEAT_FIELD.y + WHEAT_FIELD.h / 2), 12, 'center', { color: '#7a5a10' });
  inkLabel(ctx, 'River Meadow', mx(3000), my(2150), 14, 'center', { color: '#5b6a36', spacing: 3 });
  inkLabel(ctx, 'Lantern Point', mx(300), my(1730), 12, 'center', { color: '#6b4a2a' });
  ctx.save();
  ctx.translate(34, 420);
  ctx.rotate(-Math.PI / 2);
  inkLabel(ctx, 'T H E   S A L T   S E A', 0, 0, 16, 'center', { color: '#3f6f7a', weight: 600 });
  ctx.restore();
  // river name along its course
  inkLabel(ctx, 'Chime River', mx(2330), my(1560), 12, 'center', { color: '#3f6f7a' });
}

function paintCartouche(ctx) {
  // title banner in the south sea
  const x = 230;
  const y = 668;
  const w = 440;
  const h = 48;
  ctx.fillStyle = '#f1dfae';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w + 18, y + h / 2); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x - 18, y + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(74,47,29,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 6, y + 5, w - 12, h - 10);
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 24px ${FONT_SERIF}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
  ctx.fillText('SALTWIND ATLAS', x + w / 2, y + 19);
  ctx.font = `italic 600 13px ${FONT_SERIF}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
  ctx.fillText('The Lantern Coast · surveyed by couriers, mostly in good weather', x + w / 2, y + 37);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  // compass rose
  const cx = 905;
  const cy = 690;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#f1dfae';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill(); ctx.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU - Math.PI / 2;
    const len = k % 2 === 0 ? 34 : 20;
    ctx.fillStyle = k % 2 === 0 ? '#d9473f' : '#6b4a2a';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.35) * 7, Math.sin(a + 0.35) * 7);
    ctx.lineTo(Math.cos(a - 0.35) * 7, Math.sin(a - 0.35) * 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  ctx.font = `700 13px ${FONT_SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -43);
  ctx.restore();

  // scale bar
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 1.6;
  const sx = 720;
  const sy = 700;
  const len = mx(1000);
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + len, sy); ctx.moveTo(sx, sy - 4); ctx.lineTo(sx, sy + 4); ctx.moveTo(sx + len, sy - 4); ctx.lineTo(sx + len, sy + 4); ctx.stroke();
  ctx.font = `italic 600 12px ${FONT_SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText('1000 paces', sx + len / 2, sy + 16);

  // little ships in the west sea
  for (const [sxp, syp] of [[46, 560], [40, 150]]) {
    ctx.save();
    ctx.translate(sxp, syp);
    ctx.fillStyle = '#f3e4c4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(9, 2); ctx.lineTo(5, 8); ctx.lineTo(-5, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -12); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(1, -11); ctx.lineTo(8, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function paintBorder(ctx) {
  const v = ctx.createRadialGradient(500, 365, 330, 500, 365, 700);
  v.addColorStop(0, 'rgba(90,50,10,0)');
  v.addColorStop(1, 'rgba(90,50,10,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, ATLAS_FRAME.w, ATLAS_FRAME.h);
  ctx.strokeStyle = '#4a2f1d';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(8, 8, ATLAS_FRAME.w - 16, ATLAS_FRAME.h - 16);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(15, 15, ATLAS_FRAME.w - 30, ATLAS_FRAME.h - 30);
  ctx.fillStyle = '#4a2f1d';
  for (const [x, y] of [[8, 8], [ATLAS_FRAME.w - 8, 8], [8, ATLAS_FRAME.h - 8], [ATLAS_FRAME.w - 8, ATLAS_FRAME.h - 8]]) {
    ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill();
  }
}

// ---------------------------------------------------------------- live overlay

const toScreen = (x, y) => [ATLAS_FRAME.x + mx(x), ATLAS_FRAME.y + my(y)];

function drawDottedRoute(ctx, route, time) {
  if (!route || route.length < 2) return;
  const spacing = 11;
  let carry = (time * 14) % spacing;
  for (let i = 0; i < route.length - 1; i++) {
    const [ax, ay] = toScreen(route[i][0], route[i][1]);
    const [bx, by] = toScreen(route[i + 1][0], route[i + 1][1]);
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 0.01) continue;
    for (let t = carry; t < len; t += spacing) {
      const px = ax + ((bx - ax) * t) / len;
      const py = ay + ((by - ay) * t) / len;
      ctx.fillStyle = 'rgba(255,248,226,0.95)';
      ctx.beginPath(); ctx.arc(px, py, 3.6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c0392b';
      ctx.beginPath(); ctx.arc(px, py, 2.4, 0, TAU); ctx.fill();
    }
    carry = (carry - len) % spacing;
    if (carry < 0) carry += spacing;
  }
}

function drawStar(ctx, x, y, r, color) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const rr = k % 2 === 0 ? r : r * 0.45;
    const a = (k / 10) * TAU - Math.PI / 2;
    if (k === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/**
 * Draws the atlas over whatever is on screen. view: { lit: boolean[], player: {x,y,heading}, route, targetIndex,
 * pagesFound: Set of page ids, pageTotal, time }.
 */
export function drawAtlasOverlay(ctx, atlasTexture, view) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,14,26,0.74)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 8;
  ctx.drawImage(atlasTexture, ATLAS_FRAME.x, ATLAS_FRAME.y);
  ctx.restore();

  drawDottedRoute(ctx, view.route, view.time);

  // found pages
  for (const page of PAGE_DEFS) {
    if (!view.pagesFound.has(page.id)) continue;
    const [x, y] = toScreen(page.x, page.y);
    drawStar(ctx, x, y, 6, '#f6c443');
  }

  // lantern flames above each landmark icon
  LANTERNS.forEach((lantern, i) => {
    const [x, y] = toScreen(lantern.landmarkX, lantern.landmarkY);
    const fy = y - 32;
    const lit = view.lit[i];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x, fy + 9); ctx.lineTo(x, y - 20); ctx.stroke();
    if (!lit && i === view.targetIndex) {
      const pulse = (view.time * 1.4) % 1;
      ctx.strokeStyle = `rgba(217,71,63,${1 - pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, fy, 10 + pulse * 14, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = lit ? 'rgba(255,224,140,0.95)' : 'rgba(244,228,186,0.95)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, fy, 12, 0, TAU); ctx.fill(); ctx.stroke();
    drawFlameIcon(ctx, x, fy + 1, 8, lit, view.time + i);
  });

  // player marker
  const [px, py] = toScreen(view.player.x, view.player.y);
  const ping = (view.time * 0.9) % 1;
  ctx.strokeStyle = `rgba(217,71,63,${0.8 * (1 - ping)})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px, py, 6 + ping * 20, 0, TAU); ctx.stroke();
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(view.player.heading);
  ctx.beginPath();
  ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-3, 0); ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fillStyle = '#d9473f';
  ctx.fill();
  ctx.strokeStyle = '#fff4d6';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
  drawText(ctx, 'You', px + 16, py - 12, { font: `italic 700 14px ${FONT_SERIF}`, color: '#fff4d6', outline: 'rgba(60,20,10,0.9)', outlineWidth: 4 });

  // header and footer ribbons in the margins
  const litCount = view.lit.filter(Boolean).length;
  for (let i = 0; i < LANTERNS.length; i++) drawFlameIcon(ctx, 560 + i * 26, 20, 8, view.lit[i], view.time + i);
  drawText(ctx, `Lanterns lit ${litCount}/${LANTERNS.length}`, 540, 26, { font: `700 18px ${FONT_SERIF}`, align: 'right' });
  drawText(ctx, `Pages ${view.pagesFound.size}/${view.pageTotal}`, 760, 26, { font: `700 18px ${FONT_SERIF}`, align: 'left' });
  drawText(ctx, 'Click or press M to close the Atlas', 640, 787, { font: `italic 600 16px ${FONT_SERIF}`, align: 'center', color: PALETTE.soft });
  drawText(ctx, 'dotted line: suggested road route · off-road shortcuts are yours to find', 640, 776, { font: `600 11px ${FONT_SANS}`, align: 'center', color: 'rgba(255,244,214,0.5)', outlineWidth: 0 });
}
