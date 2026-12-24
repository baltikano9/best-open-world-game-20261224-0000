// Everyday scenery drawn on the fly: houses, stalls, the well, signposts, trees, rocks, grass, reeds, page glints,
// water shimmer, dock lamps and festival bunting.

import { TAU, clamp, lerp } from './math-utils.js';
import { FONT_SANS } from './ui-style.js';
import { landmarkById } from './world-layout.js';
import { buildingFootprintDepth } from './scenery-placement.js';
import { TERRAIN_BIT, terrainBitsAt } from './terrain-grid.js';

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * factor), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * factor), 0, 255);
  const b = clamp(Math.round((n & 255) * factor), 0, 255);
  return `rgb(${r},${g},${b})`;
}

// ---------------------------------------------------------------- buildings

export function drawHouse(ctx, b, env) {
  const d = buildingFootprintDepth(b);
  const wallH = 36;
  const left = b.x - b.w / 2;
  const right = b.x + b.w / 2;
  const eaveY = b.y - wallH;
  const ridgeY = eaveY - d * 0.5 - 7;
  const backEaveY = eaveY - d * 0.98;

  ctx.fillStyle = 'rgba(20,32,24,0.24)';
  ctx.beginPath();
  ctx.moveTo(right, b.y); ctx.lineTo(right + 46, b.y + 18); ctx.lineTo(right + 46, b.y + 18 - d - 22); ctx.lineTo(right, b.y - wallH - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(20,32,24,0.2)';
  ctx.fillRect(left - 2, b.y - 2, b.w + 6, 9);

  ctx.fillStyle = b.wall;
  ctx.fillRect(left, eaveY, b.w, wallH);
  ctx.fillStyle = 'rgba(60,40,30,0.12)';
  ctx.fillRect(left, b.y - 5, b.w, 5);
  ctx.strokeStyle = 'rgba(90,70,50,0.5)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(left, eaveY, b.w, wallH);

  // back slope, chimney, front slope
  ctx.fillStyle = shade(b.roof, 0.72);
  ctx.beginPath();
  ctx.moveTo(left - 5, ridgeY); ctx.lineTo(right + 5, ridgeY); ctx.lineTo(right + 8, backEaveY); ctx.lineTo(left - 8, backEaveY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9a8a78';
  ctx.fillRect(right - 28, backEaveY + 2, 12, 22);
  ctx.fillStyle = '#5b4e44';
  ctx.fillRect(right - 29, backEaveY - 1, 14, 5);
  ctx.fillStyle = b.roof;
  ctx.beginPath();
  ctx.moveTo(left - 8, eaveY + 7); ctx.lineTo(right + 8, eaveY + 7); ctx.lineTo(right + 5, ridgeY); ctx.lineTo(left - 5, ridgeY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = shade(b.roof, 0.78);
  ctx.lineWidth = 1.6;
  for (let t = 0.2; t < 1; t += 0.2) {
    const yy = lerp(eaveY + 7, ridgeY, t);
    ctx.beginPath(); ctx.moveTo(left - 8 + t * 3, yy); ctx.lineTo(right + 8 - t * 3, yy); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath(); ctx.moveTo(left - 8, eaveY + 7); ctx.lineTo(right + 8, eaveY + 7); ctx.lineTo(right + 7, eaveY + 1); ctx.lineTo(left - 7, eaveY + 1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(30,20,40,0.28)';
  ctx.fillRect(left - 8, eaveY + 7, b.w + 16, 4);

  // door and windows (warm at night)
  ctx.fillStyle = '#7a4a2a';
  ctx.beginPath();
  ctx.moveTo(b.x - 8, b.y); ctx.lineTo(b.x - 8, b.y - 20); ctx.quadraticCurveTo(b.x, b.y - 28, b.x + 8, b.y - 20); ctx.lineTo(b.x + 8, b.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath(); ctx.arc(b.x + 4, b.y - 10, 1.5, 0, TAU); ctx.fill();
  const windowColor = env.night > 0.4 ? '#ffd68a' : '#a8dcf2';
  for (const side of [-1, 1]) {
    const wx = b.x + side * b.w * 0.3;
    ctx.fillStyle = windowColor;
    ctx.fillRect(wx - 7, b.y - 29, 14, 14);
    ctx.strokeStyle = '#7a5a3a';
    ctx.lineWidth = 2;
    ctx.strokeRect(wx - 7, b.y - 29, 14, 14);
    ctx.beginPath(); ctx.moveTo(wx, b.y - 29); ctx.lineTo(wx, b.y - 15); ctx.moveTo(wx - 7, b.y - 22); ctx.lineTo(wx + 7, b.y - 22); ctx.stroke();
    ctx.fillStyle = '#d9473f';
    ctx.fillRect(wx - 8, b.y - 14, 16, 3);
  }
}

/** Places of warm window glow for the night lighting pass. */
export function houseWindowGlows(b) {
  return [[b.x - b.w * 0.3, b.y - 22], [b.x + b.w * 0.3, b.y - 22]];
}

export function drawStall(ctx, s) {
  ctx.fillStyle = 'rgba(20,32,24,0.24)';
  ctx.beginPath(); ctx.ellipse(s.x + 8, s.y + 5, 34, 8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a5a2c';
  ctx.fillRect(s.x - 26, s.y - 14, 52, 20);
  ctx.fillStyle = '#a8703c';
  ctx.fillRect(s.x - 26, s.y - 14, 52, 5);
  ctx.strokeStyle = '#5a3a1a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(s.x - 25, s.y - 14); ctx.lineTo(s.x - 25, s.y - 50); ctx.moveTo(s.x + 25, s.y - 14); ctx.lineTo(s.x + 25, s.y - 50); ctx.stroke();
  const fruit = ['#e84a3c', '#f2b630', '#7cc04f'];
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = fruit[i % 3];
    ctx.beginPath(); ctx.arc(s.x - 20 + i * 6.8, s.y - 17, 3.4, 0, TAU); ctx.fill();
  }
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? s.color : '#fbf6ea';
    ctx.beginPath();
    ctx.moveTo(s.x - 30 + i * 10, s.y - 52); ctx.lineTo(s.x - 20 + i * 10, s.y - 52); ctx.lineTo(s.x - 20 + i * 10, s.y - 34);
    ctx.quadraticCurveTo(s.x - 25 + i * 10, s.y - 28, s.x - 30 + i * 10, s.y - 34);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(s.x - 30, s.y - 52, 60, 3);
}

export function drawWell(ctx, well) {
  ctx.fillStyle = 'rgba(20,32,24,0.26)';
  ctx.beginPath(); ctx.ellipse(well.x + 8, well.y + 6, 30, 10, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#a9a39a';
  ctx.beginPath(); ctx.ellipse(well.x, well.y, 24, 11, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c9c3b7';
  ctx.fillRect(well.x - 24, well.y - 16, 48, 16);
  ctx.beginPath(); ctx.ellipse(well.x, well.y - 16, 24, 11, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2d5f7a';
  ctx.beginPath(); ctx.ellipse(well.x, well.y - 16, 17, 7, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(well.x - 22, well.y - 14); ctx.lineTo(well.x - 22, well.y - 52); ctx.moveTo(well.x + 22, well.y - 14); ctx.lineTo(well.x + 22, well.y - 52); ctx.stroke();
  ctx.fillStyle = '#d9473f';
  ctx.beginPath(); ctx.moveTo(well.x - 30, well.y - 50); ctx.lineTo(well.x, well.y - 68); ctx.lineTo(well.x + 30, well.y - 50); ctx.closePath(); ctx.fill();
}

export function drawMooredBoatLantern(ctx, boat, env) {
  ctx.fillStyle = env.night > 0.4 ? 'rgba(255,214,110,0.95)' : 'rgba(255,240,200,0.6)';
  ctx.beginPath(); ctx.arc(boat.x + Math.cos(boat.angle) * 10, boat.y + Math.sin(boat.angle) * 10 - 10, 3.6, 0, TAU); ctx.fill();
}

// ---------------------------------------------------------------- signposts

export function drawSignpost(ctx, sign) {
  const count = sign.targets.length;
  ctx.fillStyle = 'rgba(20,32,24,0.26)';
  ctx.beginPath(); ctx.ellipse(sign.x + 6, sign.y + 3, 12, 4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(sign.x - 4, sign.y - 28 - count * 19, 8, 30 + count * 19);
  ctx.fillStyle = '#8a5a2c';
  ctx.fillRect(sign.x - 4, sign.y - 28 - count * 19, 3, 30 + count * 19);
  ctx.font = `700 12px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';
  sign.targets.forEach((targetId, i) => {
    const target = landmarkById(targetId);
    if (!target) return;
    const pointsRight = target.x >= sign.x;
    const label = target.name;
    const w = ctx.measureText(label).width + 26;
    const y = sign.y - 24 - i * 19;
    const x0 = pointsRight ? sign.x - 8 : sign.x + 8 - w;
    const x1 = x0 + w;
    ctx.fillStyle = '#c99a5a';
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (pointsRight) {
      ctx.moveTo(x0, y - 8); ctx.lineTo(x1 - 9, y - 8); ctx.lineTo(x1 + 4, y); ctx.lineTo(x1 - 9, y + 8); ctx.lineTo(x0, y + 8);
    } else {
      ctx.moveTo(x1, y - 8); ctx.lineTo(x0 + 9, y - 8); ctx.lineTo(x0 - 4, y); ctx.lineTo(x0 + 9, y + 8); ctx.lineTo(x1, y + 8);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2d1a0c';
    ctx.textAlign = pointsRight ? 'left' : 'right';
    ctx.fillText(label, pointsRight ? x0 + 8 : x1 - 8, y + 0.5);
  });
}

// ---------------------------------------------------------------- trees and rocks

export function drawTree(ctx, tree, time) {
  const s = tree.size;
  const sway = Math.sin(time * 1.1 + tree.phase) * 1.6 * s;
  ctx.fillStyle = 'rgba(14,32,20,0.26)';
  ctx.beginPath(); ctx.ellipse(tree.x + 16 * s, tree.y + 5, 26 * s, 8 * s, 0, 0, TAU); ctx.fill();
  if (tree.kind === 'pine') {
    ctx.fillStyle = '#5b3a1d';
    ctx.fillRect(tree.x - 3.5 * s, tree.y - 14 * s, 7 * s, 15 * s);
    const tiers = [[27, 31, 14], [22, 29, 36], [16, 26, 56]];
    tiers.forEach(([half, height, base], k) => {
      const bx = tree.x + sway * (k + 1) * 0.35;
      const by = tree.y - base * s;
      ctx.fillStyle = k === 0 ? '#276a3e' : k === 1 ? '#2f7d48' : '#3a8f52';
      ctx.beginPath();
      ctx.moveTo(bx - half * s, by); ctx.lineTo(bx, by - height * s); ctx.lineTo(bx + half * s, by);
      ctx.quadraticCurveTo(bx, by + 6 * s, bx - half * s, by);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(190,240,150,0.28)';
      ctx.beginPath();
      ctx.moveTo(bx - half * s, by); ctx.lineTo(bx, by - height * s); ctx.lineTo(bx - 2 * s, by);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(8,40,30,0.25)';
      ctx.beginPath();
      ctx.moveTo(bx + 2 * s, by); ctx.lineTo(bx, by - height * s); ctx.lineTo(bx + half * s, by);
      ctx.closePath();
      ctx.fill();
    });
  } else {
    ctx.fillStyle = '#6b4a2e';
    ctx.fillRect(tree.x - 4.5 * s, tree.y - 22 * s, 9 * s, 23 * s);
    const cx = tree.x + sway * 0.6;
    const cy = tree.y - 38 * s;
    const blobs = [[-15, 4, 17], [14, 4, 17], [0, -9, 20], [-8, 14, 15], [10, 14, 15]];
    ctx.fillStyle = '#3d8f4c';
    for (const [bx, by, r] of blobs) { ctx.beginPath(); ctx.arc(cx + bx * s, cy + by * s, r * s, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#58b05a';
    for (const [bx, by, r] of blobs) { ctx.beginPath(); ctx.arc(cx + (bx - 3) * s, cy + (by - 4) * s, r * 0.82 * s, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(220,255,160,0.35)';
    ctx.beginPath(); ctx.arc(cx - 8 * s, cy - 12 * s, 9 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd1dc';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(cx + Math.cos(i * 1.7 + tree.phase) * 15 * s, cy + Math.sin(i * 2.3 + tree.phase) * 12 * s, 2 * s, 0, TAU); ctx.fill(); }
  }
}

export function drawRock(ctx, rock) {
  const r = rock.r;
  ctx.fillStyle = 'rgba(20,30,24,0.25)';
  ctx.beginPath(); ctx.ellipse(rock.x + r * 0.4, rock.y + r * 0.35, r * 1.1, r * 0.4, 0, 0, TAU); ctx.fill();
  const base = rock.tone < 0.5 ? '#9a928a' : '#a8a095';
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.moveTo(rock.x - r, rock.y); ctx.lineTo(rock.x - r * 0.6, rock.y - r * 0.9); ctx.lineTo(rock.x + r * 0.2, rock.y - r * 1.1); ctx.lineTo(rock.x + r, rock.y - r * 0.4); ctx.lineTo(rock.x + r * 0.8, rock.y); ctx.lineTo(rock.x - r * 0.4, rock.y + r * 0.2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.beginPath(); ctx.moveTo(rock.x - r * 0.6, rock.y - r * 0.9); ctx.lineTo(rock.x + r * 0.2, rock.y - r * 1.1); ctx.lineTo(rock.x + r * 0.1, rock.y - r * 0.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(40,30,40,0.3)';
  ctx.beginPath(); ctx.moveTo(rock.x + r * 0.2, rock.y - r * 0.6); ctx.lineTo(rock.x + r, rock.y - r * 0.4); ctx.lineTo(rock.x + r * 0.8, rock.y); ctx.lineTo(rock.x + r * 0.1, rock.y - r * 0.1); ctx.closePath(); ctx.fill();
}

// ---------------------------------------------------------------- grass, reeds, glints

const TUFT_COLORS = ['#5fa23f', '#74b84a', '#4d9238'];

/** Grass tufts that sway and bend away from anything standing near (pushers: [{x,y}]). */
export function drawTufts(ctx, tufts, view, time, pushers) {
  for (let pass = 0; pass < 3; pass++) {
    ctx.strokeStyle = TUFT_COLORS[pass];
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < tufts.length; i++) {
      const t = tufts[i];
      if (t.x < view.x0 || t.x > view.x1 || t.y < view.y0 || t.y > view.y1) continue;
      if (Math.floor(t.tone * 3) !== pass) continue;
      let lean = Math.sin(time * 1.6 + t.phase) * 2.2;
      for (let p = 0; p < pushers.length; p++) {
        const dx = t.x - pushers[p].x;
        const dy = t.y - pushers[p].y;
        const d = Math.hypot(dx, dy);
        if (d < 40) lean += (dx / (d + 1)) * (1 - d / 40) * 14;
      }
      ctx.moveTo(t.x - 3, t.y);
      ctx.quadraticCurveTo(t.x - 3 + lean * 0.4, t.y - t.h * 0.6, t.x - 5 + lean, t.y - t.h);
      ctx.moveTo(t.x, t.y);
      ctx.quadraticCurveTo(t.x + lean * 0.5, t.y - t.h * 0.7, t.x + lean * 1.1, t.y - t.h * 1.15);
      ctx.moveTo(t.x + 3, t.y);
      ctx.quadraticCurveTo(t.x + 3 + lean * 0.4, t.y - t.h * 0.5, t.x + 5 + lean, t.y - t.h * 0.85);
    }
    ctx.stroke();
  }
}

export function drawReeds(ctx, reeds, view, time) {
  ctx.lineCap = 'round';
  for (const r of reeds) {
    if (r.x < view.x0 || r.x > view.x1 || r.y < view.y0 || r.y > view.y1) continue;
    const lean = Math.sin(time * 1.3 + r.phase) * 3;
    ctx.strokeStyle = '#7a9a3c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const dx of [-4, 0, 4]) { ctx.moveTo(r.x + dx, r.y); ctx.quadraticCurveTo(r.x + dx + lean * 0.4, r.y - r.h * 0.5, r.x + dx * 1.5 + lean, r.y - r.h); }
    ctx.stroke();
    ctx.strokeStyle = '#7a4a22';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(r.x + lean, r.y - r.h); ctx.lineTo(r.x + lean * 1.05, r.y - r.h - 6); ctx.stroke();
  }
}

/** A glinting Atlas Page lying in the grass. */
export function drawPageGlint(ctx, page, time) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3 + page.x * 0.01);
  ctx.save();
  ctx.translate(page.x, page.y);
  ctx.fillStyle = 'rgba(20,30,20,0.2)';
  ctx.beginPath(); ctx.ellipse(2, 3, 9, 4, 0, 0, TAU); ctx.fill();
  ctx.rotate(-0.25);
  ctx.fillStyle = '#f6e7bd';
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.rect(-7, -9, 14, 11); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(138,106,58,0.6)';
  ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(4, -6); ctx.moveTo(-4, -3); ctx.lineTo(2, -3); ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(page.x, page.y - 8);
  ctx.fillStyle = `rgba(255,236,150,${0.28 + 0.3 * pulse})`;
  ctx.beginPath(); ctx.arc(0, 0, 14 + pulse * 5, 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(255,250,210,${0.5 + 0.5 * pulse})`;
  ctx.lineWidth = 2;
  const len = 7 + pulse * 8;
  ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len, 0); ctx.moveTo(0, -len); ctx.lineTo(0, len); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- water, docks, bunting

/** Little white glints and wave arcs over any water on screen. */
export function drawWaterShimmer(ctx, grid, view, time) {
  const step = 80;
  const x0 = Math.floor(view.x0 / step) * step;
  const y0 = Math.floor(view.y0 / step) * step;
  ctx.lineCap = 'round';
  for (let gy = y0; gy < view.y1; gy += step) {
    for (let gx = x0; gx < view.x1; gx += step) {
      const ix = gx / step;
      const iy = gy / step;
      const h1 = Math.abs(Math.sin(ix * 12.9898 + iy * 78.233) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin(ix * 39.346 + iy * 11.135) * 24634.6345) % 1;
      const x = gx + h1 * step;
      const y = gy + h2 * step;
      const bits = terrainBitsAt(grid, x, y);
      if (!(bits & (TERRAIN_BIT.SHALLOW | TERRAIN_BIT.DEEP)) || bits & TERRAIN_BIT.PLANK) continue;
      const phase = (time * 0.35 + h1 * 3) % 1;
      const alpha = Math.sin(phase * Math.PI) * 0.38;
      ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(x, y, 12 + h2 * 10, 3.5, 5.9);
      ctx.stroke();
      if (h1 > 0.6) {
        const tw = 0.5 + 0.5 * Math.sin(time * 3 + h2 * 20);
        ctx.fillStyle = `rgba(255,255,255,${0.55 * tw})`;
        ctx.fillRect(x + 18, y - 6, 3, 3);
      }
    }
  }
}

export function drawDockLamp(ctx, x, y, env) {
  ctx.fillStyle = '#4a2f1d';
  ctx.fillRect(x - 2.5, y - 36, 5, 38);
  ctx.fillStyle = '#2f2c38';
  ctx.fillRect(x - 6, y - 46, 12, 12);
  ctx.fillStyle = env.night > 0.3 ? '#ffd36a' : '#e8dcb0';
  ctx.fillRect(x - 4, y - 44, 8, 8);
}

/** Strings of pennants across the plaza; more and brighter once the festival is on. */
export function drawBunting(ctx, time, festive) {
  const strands = [[1010, 2352, 1290, 2362, 28], [1090, 2610, 1260, 2600, 22]];
  const colors = ['#d9473f', '#f0b429', '#2fa5a0', '#6b8fd6', '#fbf6ea', '#e07a3f'];
  for (const [ax, ay, bx, by, sag] of strands) {
    ctx.strokeStyle = '#4a2f1d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag * 2, bx, by);
    ctx.stroke();
    const flags = festive ? 14 : 9;
    for (let i = 1; i < flags; i++) {
      const t = i / flags;
      const x = lerp(ax, bx, t);
      const y = lerp(ay, by, t) + sag * 2 * 2 * t * (1 - t) + Math.sin(time * 2 + i) * 1.2;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 13);
      ctx.closePath();
      ctx.fill();
    }
  }
  // wooden poles
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 5;
  for (const [x, y] of [[1010, 2352], [1290, 2362], [1090, 2610], [1260, 2600]]) {
    ctx.beginPath(); ctx.moveTo(x, y + 52); ctx.lineTo(x, y); ctx.stroke();
  }
}
