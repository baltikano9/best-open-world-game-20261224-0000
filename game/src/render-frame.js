// Composes one frame: baked ground, animated water, y-sorted things that stand in the world, light and weather,
// then the interface. Shot scenes and the title screen reuse renderWorldFrame with their own cameras.

import { clamp } from './math-utils.js';
import { applyCamera, resetTransform, visibleRect, VIEW_W, VIEW_H } from './camera.js';
import { TEXTURE_SCALE } from './terrain-painter.js';
import {
  BUILDINGS, STALLS, WELL, SIGNPOSTS, NPC_DEFS, LANTERNS, MOORED_BOATS, DOCKS, PAGE_DEFS,
} from './world-layout.js';
import { drawPlayer, drawFigure } from './character.js';
import { drawVehicleBody, drawRider, drawRowboatBody } from './vehicle.js';
import { drawSheep, drawBirds } from './wildlife.js';
import {
  drawLighthouse, drawWindmill, drawObservatory, drawShrine, drawElderTree, drawWaterfall, drawBellFrame, drawLanternPost, LANDMARK_BASE,
} from './landmark-drawing.js';
import {
  drawHouse, drawStall, drawWell, drawSignpost, drawTree, drawRock, drawTufts, drawReeds, drawPageGlint, drawWaterShimmer,
  drawDockLamp, drawBunting, drawMooredBoatLantern,
} from './props-drawing.js';
import { drawGroundParticles, drawAirParticles } from './particles.js';
import { drawDaylightTint, drawVignette, drawStars, drawRain, nightFactor } from './daylight.js';
import { drawGlowLights, drawBeacons, drawAtmosphere } from './lighting.js';
import { drawHud, drawPauseScreen, drawLandmarkLabels } from './hud.js';
import { drawAtlasOverlay } from './atlas-map.js';
import { nearestUnlitLantern } from './quest-system.js';
import { drawText, FONT_SANS } from './ui-style.js';

const SORT_Y_PAD_BELOW = 420;
const SORT_X_PAD = 220;

function lanternLit(game, id) {
  const index = LANTERNS.findIndex((l) => l.id === id);
  return index >= 0 && game.quest.lit[index];
}

/** Everything in the world, no interface: used for play, the title vista and the staged shots. */
export function renderWorldFrame(ctx, game) {
  const world = game.world;
  const camera = game.camera;
  const time = game.time;
  const hour = game.daylight.hour;
  const env = { time, night: nightFactor(hour) };

  resetTransform(ctx);
  ctx.fillStyle = '#1f6aa5';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  applyCamera(ctx, camera);
  const view = visibleRect(camera, 0);
  paintGround(ctx, world.texture, view);

  drawWaterShimmer(ctx, world.grid, view, time);
  drawGroundParticles(ctx, game.particles, view);
  drawWaterfall(ctx, env);
  const pushers = [{ x: game.player.x, y: game.player.y }];
  drawTufts(ctx, world.scenery.tufts, view, time, pushers);
  drawReeds(ctx, world.scenery.reeds, view, time);
  for (const page of PAGE_DEFS) {
    if (!game.quest.pagesFound.has(page.id) && inRange(view, page.x, page.y, 60)) drawPageGlint(ctx, page, time);
  }

  drawSortedThings(ctx, game, view, env);

  for (const d of DOCKS) {
    for (let x = d.x + 6; x < d.x + d.w; x += 130) if (inRange(view, x, d.y, 80)) drawDockLamp(ctx, x, d.y, env);
  }
  drawBunting(ctx, time, game.festival.active);
  drawBirds(ctx, game.wildlife, time, view);
  drawAirParticles(ctx, game.particles, view);

  // light, weather and the painted frame
  resetTransform(ctx);
  drawDaylightTint(ctx, hour, game.daylight.rain);
  applyCamera(ctx, camera);
  drawGlowLights(ctx, game, view);
  resetTransform(ctx);
  drawBeacons(ctx, game, camera);
  drawAtmosphere(ctx, hour);
  drawStars(ctx, hour, game.uiTime);
  drawVignette(ctx, hour);
  drawRain(ctx, game.daylight.rain, game.uiTime);
}

function inRange(view, x, y, pad) {
  return x > view.x0 - pad && x < view.x1 + pad && y > view.y0 - pad && y < view.y1 + pad;
}

function paintGround(ctx, texture, view) {
  const S = TEXTURE_SCALE;
  const sx0 = Math.max(0, view.x0 * S);
  const sy0 = Math.max(0, view.y0 * S);
  const sx1 = Math.min(texture.width, view.x1 * S);
  const sy1 = Math.min(texture.height, view.y1 * S);
  if (sx1 <= sx0 || sy1 <= sy0) return;
  ctx.drawImage(texture, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 / S, sy0 / S, (sx1 - sx0) / S, (sy1 - sy0) / S);
}

// ---------------------------------------------------------------- y-sorted things

const DRAWERS = {
  tree: (ctx, o, g) => drawTree(ctx, o, g.env.time),
  rock: (ctx, o) => drawRock(ctx, o),
  house: (ctx, o, g) => drawHouse(ctx, o, g.env),
  stall: (ctx, o) => drawStall(ctx, o),
  well: (ctx, o) => drawWell(ctx, o),
  sign: (ctx, o) => drawSignpost(ctx, o),
  boat: (ctx, o, g) => {
    drawRowboatBody(ctx, { x: o.x, y: o.y + Math.sin(g.env.time * 1.5 + o.x) * 1.4, heading: o.angle, color: o.color, moored: true, rider: false, rowPhase: 0 });
    drawMooredBoatLantern(ctx, o, g.env);
  },
  lighthouse: (ctx, o, g) => drawLighthouse(ctx, g.env, lanternLit(g.game, 'lighthouse')),
  windmill: (ctx, o, g) => drawWindmill(ctx, g.env),
  observatory: (ctx, o, g) => drawObservatory(ctx, g.env, lanternLit(g.game, 'observatory')),
  shrine: (ctx, o, g) => drawShrine(ctx, g.env, lanternLit(g.game, 'shrine')),
  elder: (ctx, o, g) => drawElderTree(ctx, g.env, lanternLit(g.game, 'elder')),
  bells: (ctx, o, g) => drawBellFrame(ctx, g.env, lanternLit(g.game, 'falls')),
  lantern: (ctx, o, g) => {
    const quest = g.game.quest;
    const target = quest.started && !quest.finished ? nearestUnlitLantern(quest, g.game.player.x, g.game.player.y) : null;
    drawLanternPost(ctx, o.lantern, g.env, quest.lit[o.index], quest.holdIndex === o.index ? quest.holdProgress : 0, target && target.index === o.index);
  },
  npc: (ctx, o, g) => {
    const p = g.game.player;
    const dist = Math.hypot(o.x - p.x, o.y - p.y);
    const toward = Math.atan2(p.y - o.y, p.x - o.x);
    drawFigure(ctx, {
      x: o.x, y: o.y, facing: dist < 200 ? toward : Math.PI / 2, phase: 0, moving: 0, time: g.env.time,
      look: { shirt: o.shirt, pants: '#3b3a52', skin: '#f2c8a0', hair: o.hair, hat: o.hat, scarf: o.scarf, satchel: false },
    });
    const namesHidden = g.game.shot && g.game.shot.hideNpcNames;
    if (dist < 260 && !namesHidden) drawText(ctx, o.name, o.x, o.y - 52, { font: `700 14px ${FONT_SANS}`, align: 'center', alpha: clamp((260 - dist) / 120, 0, 1), outlineWidth: 4 });
  },
  crowd: (ctx, o, g) => {
    const hop = Math.abs(Math.sin(g.env.time * 3 + o.phase)) * 3;
    drawFigure(ctx, { x: o.x, y: o.y - hop, facing: o.facing, phase: g.env.time * 6 + o.phase, moving: 0.15, time: g.env.time, look: o.look });
    if (o.lantern) {
      ctx.strokeStyle = '#4a2f1d';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(o.x + 10, o.y - 18 - hop); ctx.lineTo(o.x + 10, o.y - 30 - hop); ctx.stroke();
      ctx.fillStyle = '#ffd36a';
      ctx.strokeStyle = '#a85d1a';
      ctx.beginPath(); ctx.ellipse(o.x + 10, o.y - 36 - hop, 5, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  },
  vehicle: (ctx, o, g) => {
    drawVehicleBody(ctx, o, g.env.time);
    if (o.rider) drawRider(ctx, o, g.env.time, g.game.player.stepPhase);
  },
  player: (ctx, o, g) => drawPlayer(ctx, o, g.env.time),
  sheep: (ctx, o, g) => drawSheep(ctx, o, g.env.time),
};

function drawSortedThings(ctx, game, view, env) {
  const world = game.world;
  const things = [];
  const push = (kind, y, obj, x) => {
    if (x < view.x0 - SORT_X_PAD || x > view.x1 + SORT_X_PAD || y < view.y0 - 60 || y > view.y1 + SORT_Y_PAD_BELOW) return;
    things.push({ kind, y, obj });
  };

  for (const t of world.scenery.trees) push('tree', t.y, t, t.x);
  for (const r of world.scenery.rocks) push('rock', r.y, r, r.x);
  for (const b of BUILDINGS) push('house', b.y, b, b.x);
  for (const s of STALLS) push('stall', s.y, s, s.x);
  push('well', WELL.y, WELL, WELL.x);
  for (const s of SIGNPOSTS) push('sign', s.y, s, s.x);
  for (const b of MOORED_BOATS) push('boat', b.y, b, b.x);
  for (const key of ['lighthouse', 'windmill', 'observatory', 'shrine', 'elder', 'bells']) push(key, LANDMARK_BASE[key].y, null, LANDMARK_BASE[key].x);
  LANTERNS.forEach((lantern, index) => push('lantern', lantern.y, { lantern, index }, lantern.x));
  for (const n of NPC_DEFS) push('npc', n.y, n, n.x);
  for (const person of game.festival.crowd) push('crowd', person.y, person, person.x);
  for (const v of game.vehicles) push('vehicle', v.y, v, v.x);
  if (!game.rider) push('player', game.player.y, game.player, game.player.x);
  for (const s of game.wildlife.sheep) push('sheep', s.y, s, s.x);

  things.sort((a, b) => a.y - b.y);
  const context = { env, game };
  for (const thing of things) DRAWERS[thing.kind](ctx, thing.obj, context);
}

// ---------------------------------------------------------------- full frames

/** The atlas data for the overlay, from live game state. */
export function atlasViewOf(game) {
  const target = nearestUnlitLantern(game.quest, game.player.x, game.player.y);
  return {
    lit: game.quest.lit,
    player: { x: game.player.x, y: game.player.y, heading: game.player.facing },
    route: game.quest.route,
    targetIndex: target ? target.index : -1,
    pagesFound: game.quest.pagesFound,
    pageTotal: PAGE_DEFS.length,
    time: game.uiTime,
  };
}

/** Faint streaks along the direction of travel once the scooter is really moving. */
function drawSpeedLines(ctx, game) {
  const rider = game.rider;
  if (!rider || rider.kind !== 'scooter') return;
  const ratio = clamp(rider.speed / 480, 0, 1);
  if (ratio < 0.55) return;
  const strength = (ratio - 0.55) / 0.45;
  const dx = Math.cos(rider.heading);
  const dy = Math.sin(rider.heading);
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${0.17 * strength})`;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const baseX = (Math.sin(i * 12.9898) * 0.5 + 0.5) * VIEW_W;
    const baseY = (Math.sin(i * 78.233 + 1.7) * 0.5 + 0.5) * VIEW_H;
    if (Math.hypot(baseX - VIEW_W / 2, baseY - VIEW_H / 2) < 250) continue;
    const slide = ((game.uiTime * 1100 + i * 131) % 1500) - 500;
    const x = baseX - dx * slide;
    const y = baseY - dy * slide;
    const length = 50 + (i % 5) * 18;
    ctx.moveTo(x, y);
    ctx.lineTo(x - dx * length, y - dy * length);
  }
  ctx.stroke();
  ctx.restore();
}

/** A complete play frame: world, landmark names, interface, and the atlas or pause screen when open. */
export function renderPlayFrame(ctx, game) {
  renderWorldFrame(ctx, game);
  resetTransform(ctx);
  if (game.atlasOpen) {
    drawAtlasOverlay(ctx, game.world.atlasTexture, atlasViewOf(game));
    return;
  }
  drawSpeedLines(ctx, game);
  drawLandmarkLabels(ctx, game);
  drawHud(ctx, game);
  if (game.paused) drawPauseScreen(ctx, game);
}
