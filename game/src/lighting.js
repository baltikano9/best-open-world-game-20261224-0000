// Light that adds to the scene: window and lantern glows, the lighthouse sweep, the scooter headlamp, and the
// sky beacons that rise from every lit lantern and can be seen from across the coast.

import { TAU, clamp } from './math-utils.js';
import { LANTERNS, BUILDINGS, DOCKS, MOORED_BOATS, STALLS } from './world-layout.js';
import { nightFactor, duskFactor } from './daylight.js';
import { houseWindowGlows } from './props-drawing.js';
import { drawHeadlampCone } from './vehicle.js';
import { worldToScreen, VIEW_W, VIEW_H } from './camera.js';
import { LANDMARK_BASE } from './landmark-drawing.js';
import { nearestUnlitLantern } from './quest-system.js';

function glow(ctx, x, y, radius, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(${color},${alpha})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

const inView = (view, x, y, pad) => x > view.x0 - pad && x < view.x1 + pad && y > view.y0 - pad && y < view.y1 + pad;

/** Warm world-space glows; call with the camera transform active. */
export function drawGlowLights(ctx, game, view) {
  const hour = game.daylight.hour;
  const night = nightFactor(hour);
  const dusk = duskFactor(hour);
  const evening = clamp(night + dusk * 0.6, 0, 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (evening > 0.05) {
    for (const b of BUILDINGS) {
      if (!inView(view, b.x, b.y, 120)) continue;
      for (const [wx, wy] of houseWindowGlows(b)) glow(ctx, wx, wy, 46, '255,200,110', 0.55 * evening);
      glow(ctx, b.x, b.y + 4, 70, '255,190,100', 0.16 * evening);
    }
    for (const s of STALLS) if (inView(view, s.x, s.y, 120)) glow(ctx, s.x, s.y - 40, 70, '255,210,120', 0.3 * evening);
    for (const d of DOCKS) {
      for (let x = d.x + 6; x < d.x + d.w; x += 130) if (inView(view, x, d.y, 100)) glow(ctx, x, d.y - 38, 70, '255,210,120', 0.4 * evening);
    }
    for (const boat of MOORED_BOATS) if (inView(view, boat.x, boat.y, 100)) glow(ctx, boat.x, boat.y - 10, 44, '255,200,110', 0.5 * evening);
    const beacon = LANDMARK_BASE.elder;
    glow(ctx, beacon.x, beacon.y - 40, 90, '255,190,90', 0.35 * evening);
  }

  const time = game.time;
  LANTERNS.forEach((lantern, i) => {
    if (!game.quest.lit[i] || !inView(view, lantern.x, lantern.y, 240)) return;
    const flicker = 1 + Math.sin(time * 9 + i * 2) * 0.06;
    glow(ctx, lantern.x, lantern.y - 38, 160 * flicker, '255,190,90', 0.28 + 0.38 * night);
    glow(ctx, lantern.x, lantern.y - 38, 46, '255,230,150', 0.75);
  });

  // lighthouse sweep: the beam turns once the lighthouse lantern is lit
  const lighthouseIndex = LANTERNS.findIndex((l) => l.id === 'lighthouse');
  if (game.quest.lit[lighthouseIndex]) {
    const lamp = LANDMARK_BASE.lighthouse;
    const lx = lamp.x;
    const ly = lamp.y - 218;
    glow(ctx, lx, ly, 120, '255,230,150', 0.5);
    const angle = time * 0.55;
    for (const flip of [0, Math.PI]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(angle + flip);
      const g = ctx.createLinearGradient(0, 0, 900, 0);
      g.addColorStop(0, `rgba(255,236,170,${0.32 + 0.3 * night})`);
      g.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -8); ctx.lineTo(900, -70); ctx.lineTo(900, 70); ctx.lineTo(0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  const darkness = clamp(night + dusk * 0.7, 0, 1);
  for (const v of game.vehicles) {
    if (v.kind === 'scooter' && v.rider) drawHeadlampCone(ctx, v, darkness);
  }
  if (game.festival.crowdLights) {
    for (const p of game.festival.crowdLights) if (inView(view, p.x, p.y, 80)) glow(ctx, p.x, p.y, 44, '255,200,120', 0.55);
  }
  ctx.restore();
}

/** Beacon beams in screen space: one tall shaft of light per lit lantern, plus a faint guide at the next target. */
export function drawBeacons(ctx, game, camera) {
  const time = game.time;
  const night = nightFactor(game.daylight.hour);
  // in daylight a beam is only a faint haze of light; it only becomes a real shaft once the sky darkens
  const strength = 0.2 + 0.8 * night;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const target = game.quest.started && !game.quest.finished ? nearestUnlitLantern(game.quest, game.player.x, game.player.y) : null;

  const edgeSlots = [];
  LANTERNS.forEach((lantern, i) => {
    const lit = game.quest.lit[i];
    const isTarget = target && target.index === i;
    if (!lit && !isTarget) return;
    let [sx, sy] = worldToScreen(camera, lantern.x, lantern.y - 60);
    const offscreen = sx < -40 || sx > VIEW_W + 40 || sy < 40;
    let distant = 1;
    if (offscreen) {
      // a lantern beyond the frame still shows as a distant beacon on the nearest edge, so far-off beams pull you on
      let ex = clamp(sx, 22, VIEW_W - 22);
      while (edgeSlots.some((used) => Math.abs(used - ex) < 17)) ex += sx < VIEW_W / 2 ? 17 : -17;
      edgeSlots.push(ex);
      sx = ex;
      sy = clamp(sy, 300, VIEW_H - 50);
      distant = 0.7;
    }
    const reach = 1300;
    const half = (lit ? 7 : 4) * camera.zoom * distant;
    const alpha = (lit ? 0.4 * strength : 0.07 + 0.04 * Math.sin(time * 2.5)) * distant;
    const g = ctx.createLinearGradient(0, sy, 0, sy - reach);
    g.addColorStop(0, `rgba(255,214,120,${alpha})`);
    g.addColorStop(0.25, `rgba(255,190,100,${alpha * 0.4})`);
    g.addColorStop(0.6, `rgba(255,180,90,${alpha * 0.1})`);
    g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(sx - half, sy);
    ctx.lineTo(sx - half * 0.35, sy - reach);
    ctx.lineTo(sx + half * 0.35, sy - reach);
    ctx.lineTo(sx + half, sy);
    ctx.closePath();
    ctx.fill();
    if (offscreen) {
      const dot = ctx.createRadialGradient(sx, sy, 0, sx, sy, 16);
      dot.addColorStop(0, lit ? 'rgba(255,240,190,0.95)' : 'rgba(255,214,120,0.6)');
      dot.addColorStop(1, 'rgba(255,190,100,0)');
      ctx.fillStyle = dot;
      ctx.beginPath();
      ctx.arc(sx, sy, 16, 0, TAU);
      ctx.fill();
    }
    if (lit) {
      const core = ctx.createLinearGradient(0, sy, 0, sy - reach * 0.5);
      core.addColorStop(0, `rgba(255,248,210,${0.4 * strength})`);
      core.addColorStop(1, 'rgba(255,248,210,0)');
      ctx.fillStyle = core;
      ctx.fillRect(sx - 1 * camera.zoom, sy - reach * 0.5, 2 * camera.zoom, reach * 0.5);
      for (let k = 0; k < 7; k++) {
        const rise = (time * 70 + k * 190) % reach;
        ctx.fillStyle = `rgba(255,230,160,${0.5 * strength * (1 - rise / reach)})`;
        ctx.beginPath();
        ctx.arc(sx + Math.sin(time + k * 2) * 9, sy - rise, 2.2, 0, TAU);
        ctx.fill();
      }
    }
  });
  ctx.restore();
}

/** Subtle sun glow at golden hour and a cool wash at night, over the whole frame. */
export function drawAtmosphere(ctx, hour) {
  const dusk = duskFactor(hour);
  if (dusk > 0.02) {
    const g = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
    g.addColorStop(0, `rgba(255,170,90,${0.22 * dusk})`);
    g.addColorStop(1, 'rgba(255,120,80,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }
}
