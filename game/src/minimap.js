// The round minimap (top-right): the real terrain, roads and water, with landmark flames, the suggested route and you.

import { TAU } from './math-utils.js';
import { WORLD_W, WORLD_H, LANTERNS, LANDMARKS } from './world-layout.js';
import { drawFlameIcon, PALETTE } from './ui-style.js';
import { nearestUnlitLantern } from './quest-system.js';

export const MINIMAP = { cx: 1136, cy: 138, r: 106, span: 1700 };
const MINI_SCALE = 0.2;

/** Downsizes the baked world into a small texture once, so the minimap is cheap to draw every frame. */
export function buildMinimapTexture(worldTexture) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(WORLD_W * MINI_SCALE);
  canvas.height = Math.ceil(WORLD_H * MINI_SCALE);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(worldTexture, 0, 0, worldTexture.width, worldTexture.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function drawMinimap(ctx, game, minimapTexture) {
  const { cx, cy, r, span } = MINIMAP;
  const scale = (r * 2) / span; // screen pixels per world unit
  const px = game.player.x;
  const py = game.player.y;
  const toMini = (x, y) => [cx + (x - px) * scale, cy + (y - py) * scale];
  const time = game.time;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#16324a';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  ctx.fillStyle = '#1d4f78';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const destScale = scale / MINI_SCALE;
  ctx.drawImage(minimapTexture, cx - px * scale, cy - py * scale, minimapTexture.width * destScale, minimapTexture.height * destScale);

  // dotted suggested route
  const route = game.quest.route;
  if (route && route.length > 1) {
    let carry = (time * 10) % 9;
    for (let i = 0; i < route.length - 1; i++) {
      const [ax, ay] = toMini(route[i][0], route[i][1]);
      const [bx, by] = toMini(route[i + 1][0], route[i + 1][1]);
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.01) continue;
      for (let t = carry; t < len; t += 9) {
        const x = ax + ((bx - ax) * t) / len;
        const y = ay + ((by - ay) * t) / len;
        ctx.fillStyle = '#fff4d6';
        ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d9473f';
        ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fill();
      }
      carry = (carry - len) % 9;
      if (carry < 0) carry += 9;
    }
  }

  // landmark badges
  for (const landmark of LANDMARKS) {
    const [x, y] = toMini(landmark.x, landmark.y);
    if (Math.hypot(x - cx, y - cy) > r - 6) continue;
    const index = LANTERNS.findIndex((l) => l.id === landmark.id);
    if (index >= 0) {
      const lit = game.quest.lit[index];
      ctx.fillStyle = 'rgba(18,30,46,0.82)';
      ctx.beginPath(); ctx.arc(x, y, 8.5, 0, TAU); ctx.fill();
      drawFlameIcon(ctx, x, y + 0.5, 6, lit, time + index);
    } else {
      ctx.fillStyle = '#fff4d6';
      ctx.strokeStyle = '#3a2a1d';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 6, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  // quest marker: a pulsing ring on the map, or a pointer on the rim when out of view
  const target = game.quest.started && !game.quest.finished ? nearestUnlitLantern(game.quest, px, py) : null;
  if (target) {
    const [tx, ty] = toMini(target.lantern.x, target.lantern.y);
    const d = Math.hypot(tx - cx, ty - cy);
    const pulse = (time * 1.1) % 1;
    if (d < r - 12) {
      ctx.strokeStyle = `rgba(255,214,110,${1 - pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(tx, ty, 9 + pulse * 12, 0, TAU); ctx.stroke();
    } else {
      const a = Math.atan2(ty - cy, tx - cx);
      const rx = cx + Math.cos(a) * (r - 8);
      const ry = cy + Math.sin(a) * (r - 8);
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(a);
      ctx.fillStyle = PALETTE.gold;
      ctx.strokeStyle = '#3a2a1d';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  // you
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(game.player.facing);
  ctx.fillStyle = '#d9473f';
  ctx.strokeStyle = '#fff4d6';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();

  // glass sheen
  const sheen = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
  sheen.addColorStop(0.4, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = '#f6c443';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(58,42,29,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#fff4d6';
  ctx.strokeStyle = '#3a2a1d';
  ctx.lineWidth = 3;
  ctx.font = '700 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('N', cx, cy - r - 14);
  ctx.fillText('N', cx, cy - r - 14);
}
