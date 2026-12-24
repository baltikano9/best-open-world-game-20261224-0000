// Everything drawn on top of the world as interface: quest tracker, stamina, clock, prompts, toasts, banners,
// speech panel, finale panel, pause screen and the in-world landmark labels.

import { TAU, clamp, smoothstep, formatClock, formatDuration } from './math-utils.js';
import { LANTERNS, LANDMARKS, NPC_DEFS, PAGE_DEFS } from './world-layout.js';
import { FONT_SERIF, FONT_SANS, PALETTE, drawPanel, drawText, drawFlameIcon, drawCompassArrow, roundedRectPath, wrapText, measureText } from './ui-style.js';
import { nearestUnlitLantern, litCount } from './quest-system.js';
import { drawMinimap } from './minimap.js';
import { drawFigure } from './character.js';
import { nightFactor } from './daylight.js';
import { worldToScreen, VIEW_W, VIEW_H } from './camera.js';

const CONTROLS_HINT = 'WASD move  ·  Shift sprint  ·  E interact  ·  M atlas  ·  N mute  ·  P pause  ·  R restart';

/** Draws the whole interface for a play frame. */
export function drawHud(ctx, game) {
  drawQuestTracker(ctx, game);
  drawMinimap(ctx, game, game.world.minimapTexture);
  drawClockAndRegion(ctx, game);
  drawBanner(ctx, game);
  drawToasts(ctx, game);
  if (game.dialogue.active) drawDialoguePanel(ctx, game);
  else if (game.prompt) drawPrompt(ctx, game.prompt);
  if (game.quest.finished && game.festival.time > 0.8) drawFinalePanel(ctx, game);
  drawText(ctx, CONTROLS_HINT, VIEW_W / 2, 784, { font: `600 14px ${FONT_SANS}`, align: 'center', color: 'rgba(255,244,214,0.88)', outlineWidth: 4 });
}

// ---------------------------------------------------------------- tracker

function targetOf(game) {
  const quest = game.quest;
  const p = game.player;
  if (!quest.started) {
    const keeper = NPC_DEFS.find((n) => n.id === 'keeper');
    return { name: 'Keeper Orla at Saltwind Harbor', x: keeper.x, y: keeper.y, dist: Math.hypot(keeper.x - p.x, keeper.y - p.y), keeper: true };
  }
  const found = nearestUnlitLantern(quest, p.x, p.y);
  if (!found) return null;
  return { name: found.lantern.name, x: found.lantern.x, y: found.lantern.y, dist: found.dist };
}

function drawQuestTracker(ctx, game) {
  const x = 20;
  const y = 20;
  const w = 380;
  const h = 176;
  drawPanel(ctx, x, y, w, h);
  const quest = game.quest;
  const count = litCount(quest);
  drawText(ctx, 'Light the seven Lanterns of the Coast', x + 20, y + 30, { font: `italic 600 16px ${FONT_SERIF}`, color: PALETTE.soft, outlineWidth: 0 });
  drawText(ctx, `Lanterns lit ${count}/7`, x + 20, y + 68, { font: `700 30px ${FONT_SERIF}`, color: PALETTE.cream, outlineWidth: 0 });
  LANTERNS.forEach((lantern, i) => drawFlameIcon(ctx, x + 36 + i * 38, y + 102, 12, quest.lit[i], game.uiTime + i * 0.7));
  const target = quest.finished ? null : targetOf(game);
  if (quest.finished) {
    drawText(ctx, 'The Lantern Coast is lit!', x + 20, y + 146, { font: `700 20px ${FONT_SERIF}`, color: PALETTE.gold, outlineWidth: 0 });
  } else if (target) {
    const meters = Math.round(target.dist / 4);
    drawText(ctx, target.keeper ? `Talk to ${target.name}` : `Next: ${target.name}`, x + 20, y + 142, { font: `700 19px ${FONT_SERIF}`, color: PALETTE.gold, outlineWidth: 0 });
    drawText(ctx, `${meters.toLocaleString('en-US')} m away`, x + 20, y + 164, { font: `600 15px ${FONT_SANS}`, color: PALETTE.soft, outlineWidth: 0 });
    ctx.fillStyle = 'rgba(255,244,214,0.12)';
    ctx.beginPath();
    ctx.arc(x + w - 44, y + 134, 26, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,244,214,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawCompassArrow(ctx, x + w - 44, y + 134, Math.atan2(target.y - game.player.y, target.x - game.player.x), 15);
  }

  // stamina
  const sy = y + h + 12;
  drawPanel(ctx, x, sy, w, 38, { radius: 12 });
  drawText(ctx, 'STAMINA', x + 16, sy + 24, { font: `700 12px ${FONT_SANS}`, color: PALETTE.soft, outlineWidth: 0 });
  const bx = x + 96;
  const bw = w - 116;
  roundedRectPath(ctx, bx, sy + 11, bw, 16, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fill();
  const stamina = game.player.stamina;
  if (stamina > 0.01) {
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, game.player.exhausted ? '#d9473f' : '#7cc04f');
    g.addColorStop(1, game.player.exhausted ? '#f0b429' : '#d6e86a');
    ctx.save();
    roundedRectPath(ctx, bx, sy + 11, bw * stamina, 16, 8);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }
  if (game.player.exhausted) {
    ctx.strokeStyle = `rgba(217,71,63,${0.5 + 0.5 * Math.sin(game.uiTime * 10)})`;
    ctx.lineWidth = 2;
    roundedRectPath(ctx, bx, sy + 11, bw, 16, 8);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- clock and region

function drawClockAndRegion(ctx, game) {
  const cx = 1136;
  const y = 268;
  drawPanel(ctx, cx - 112, y, 224, 58, { radius: 14 });
  const hour = game.daylight.hour;
  const night = nightFactor(hour);
  // sun or moon
  ctx.save();
  ctx.translate(cx - 80, y + 29);
  if (night < 0.5) {
    ctx.fillStyle = '#ffd36a';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffd36a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + game.uiTime * 0.3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13); ctx.lineTo(Math.cos(a) * 17, Math.sin(a) * 17); ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#e8eefc';
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = '#16243a';
    ctx.beginPath(); ctx.arc(5, -3, 9, 0, TAU); ctx.fill();
  }
  ctx.restore();
  drawText(ctx, formatClock(hour), cx - 50, y + 27, { font: `700 24px ${FONT_SANS}`, color: PALETTE.cream, outlineWidth: 0 });
  drawText(ctx, game.region.name || '', cx - 50, y + 47, { font: `italic 600 15px ${FONT_SERIF}`, color: PALETTE.soft, outlineWidth: 0 });
}

// ---------------------------------------------------------------- prompt, toasts, banner

function drawPrompt(ctx, prompt) {
  ctx.save();
  ctx.font = `700 22px ${FONT_SANS}`;
  const textWidth = ctx.measureText(prompt.text).width;
  ctx.restore();
  const keyBox = prompt.plain ? 0 : 44;
  const w = textWidth + keyBox + 52;
  const h = prompt.hold !== null && prompt.hold !== undefined ? 66 : 50;
  const x = VIEW_W / 2 - w / 2;
  const y = 700 - h / 2;
  drawPanel(ctx, x, y, w, h, { radius: 16, fill: 'rgba(18,30,46,0.82)' });
  let textX = x + 26;
  if (!prompt.plain) {
    roundedRectPath(ctx, x + 16, y + 9, 32, 32, 8);
    ctx.fillStyle = PALETTE.cream;
    ctx.fill();
    ctx.strokeStyle = '#3a2a1d';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    drawText(ctx, prompt.key, x + 32, y + 33, { font: `800 21px ${FONT_SANS}`, color: '#3a2a1d', align: 'center', outlineWidth: 0 });
    textX = x + 62;
  }
  drawText(ctx, prompt.text, textX, y + 34, { font: `700 22px ${FONT_SANS}`, color: PALETTE.cream, outlineWidth: 0 });
  if (prompt.hold !== null && prompt.hold !== undefined) {
    roundedRectPath(ctx, x + 20, y + h - 17, w - 40, 8, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();
    if (prompt.hold > 0) {
      roundedRectPath(ctx, x + 20, y + h - 17, (w - 40) * prompt.hold, 8, 4);
      ctx.fillStyle = '#ffb23a';
      ctx.fill();
    }
  }
}

function toastAlpha(t) {
  return clamp(Math.min(t.age / 0.3, (t.duration - t.age) / 0.6), 0, 1);
}

function drawToasts(ctx, game) {
  let y = 24;
  const font = `600 18px ${FONT_SANS}`;
  const centerX = 660; // between the tracker panel and the minimap
  for (const t of game.toasts) {
    const lines = wrapText(ctx, t.text, font, 450);
    const h = 22 + lines.length * 24;
    const widest = Math.max(...lines.map((l) => { ctx.save(); ctx.font = font; const m = ctx.measureText(l).width; ctx.restore(); return m; }));
    const w = widest + 56;
    ctx.save();
    ctx.globalAlpha = toastAlpha(t);
    const x = centerX - w / 2;
    const accent = t.kind === 'lit' ? '#ffb23a' : t.kind === 'page' ? '#6fd6d8' : t.kind === 'quest' ? '#f6c443' : 'rgba(255,236,190,0.55)';
    drawPanel(ctx, x, y, w, h, { radius: 14, stroke: accent });
    if (t.kind === 'lit') drawFlameIcon(ctx, x + 24, y + h / 2, 9, true, game.uiTime);
    if (t.kind === 'page') {
      ctx.fillStyle = '#f6e7bd';
      ctx.fillRect(x + 16, y + h / 2 - 9, 14, 17);
      ctx.strokeStyle = '#8a6a3a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 16, y + h / 2 - 9, 14, 17);
    }
    lines.forEach((line, i) => drawText(ctx, line, centerX + (t.kind === 'lit' || t.kind === 'page' ? 10 : 0), y + 31 + i * 24, { font, align: 'center', color: PALETTE.cream, outlineWidth: 0 }));
    ctx.restore();
    y += h + 8;
  }
}

function drawBanner(ctx, game) {
  const b = game.banner;
  if (!b) return;
  const alpha = clamp(Math.min(b.age / 0.6, (b.duration - b.age) / 0.9), 0, 1);
  const rise = (1 - clamp(b.age / 0.6, 0, 1)) * 12;
  ctx.save();
  ctx.globalAlpha = alpha;
  drawText(ctx, b.text, VIEW_W / 2, 252 + rise, { font: `700 58px ${FONT_SERIF}`, align: 'center', color: '#fff4d6', outline: 'rgba(40,22,10,0.8)', outlineWidth: 9 });
  const flourish = 120 + b.text.length * 6;
  ctx.strokeStyle = 'rgba(255,236,190,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - flourish, 276 + rise); ctx.lineTo(VIEW_W / 2 - 14, 276 + rise);
  ctx.moveTo(VIEW_W / 2 + 14, 276 + rise); ctx.lineTo(VIEW_W / 2 + flourish, 276 + rise);
  ctx.stroke();
  ctx.fillStyle = '#f6c443';
  ctx.beginPath(); ctx.moveTo(VIEW_W / 2, 267 + rise); ctx.lineTo(VIEW_W / 2 + 8, 276 + rise); ctx.lineTo(VIEW_W / 2, 285 + rise); ctx.lineTo(VIEW_W / 2 - 8, 276 + rise); ctx.closePath(); ctx.fill();
  if (b.subtitle) drawText(ctx, b.subtitle, VIEW_W / 2, 310 + rise, { font: `italic 600 22px ${FONT_SERIF}`, align: 'center', color: PALETTE.soft });
  ctx.restore();
}

// ---------------------------------------------------------------- speech and finale

function drawDialoguePanel(ctx, game) {
  const d = game.dialogue;
  const x = 230;
  const y = 548;
  const w = 820;
  const h = 150;
  drawPanel(ctx, x, y, w, h, { fill: 'rgba(24,26,44,0.88)', radius: 20 });
  // portrait
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + 82, y + 76, 52, 0, TAU);
  ctx.fillStyle = 'rgba(111,214,216,0.25)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.clip();
  drawFigure(ctx, {
    x: x + 82, y: y + 126, facing: Math.PI / 2, phase: 0, moving: 0, time: game.uiTime, scale: 2.6,
    look: { shirt: d.npc.shirt, pants: '#3b3a52', skin: '#f2c8a0', hair: d.npc.hair, hat: d.npc.hat, scarf: d.npc.scarf, satchel: false },
  });
  ctx.restore();
  // name ribbon
  roundedRectPath(ctx, x + 150, y - 16, 280, 36, 10);
  ctx.fillStyle = PALETTE.gold;
  ctx.fill();
  ctx.strokeStyle = '#3a2a1d';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  drawText(ctx, d.npc.name, x + 164, y + 9, { font: `700 21px ${FONT_SERIF}`, color: '#3a2a1d', outlineWidth: 0 });
  const font = `600 21px ${FONT_SANS}`;
  const lines = wrapText(ctx, d.lines[d.index], font, w - 220);
  lines.forEach((line, i) => drawText(ctx, line, x + 160, y + 58 + i * 28, { font, color: PALETTE.cream, outlineWidth: 0 }));
  drawText(ctx, `${d.index + 1}/${d.lines.length}`, x + w - 24, y + 28, { font: `600 14px ${FONT_SANS}`, color: PALETTE.soft, align: 'right', outlineWidth: 0 });
  if (game.prompt) drawText(ctx, `[E] ${game.prompt.text}`, x + w - 24, y + h - 16, { font: `700 16px ${FONT_SANS}`, color: PALETTE.gold, align: 'right', outlineWidth: 0 });
}

function drawFinalePanel(ctx, game) {
  const quest = game.quest;
  const appear = clamp((game.festival.time - 0.8) / 0.9, 0, 1);
  // a slim, translucent banner so the fireworks and the lit harbor stay visible around it
  const x = 420;
  const y = 70;
  const w = 540;
  const h = 150;
  ctx.save();
  ctx.globalAlpha = appear;
  ctx.translate(0, (1 - appear) * -20);
  drawPanel(ctx, x, y, w, h, { fill: 'rgba(30,18,40,0.6)', stroke: PALETTE.gold, radius: 22 });
  // pennants along the top edge
  const colors = ['#d9473f', '#f0b429', '#2fa5a0', '#6b8fd6', '#fbf6ea', '#e07a3f'];
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = colors[i % colors.length];
    const px = x + 22 + i * ((w - 44) / 17);
    ctx.beginPath(); ctx.moveTo(px - 11, y - 2); ctx.lineTo(px + 11, y - 2); ctx.lineTo(px, y + 22 + Math.sin(game.uiTime * 3 + i) * 2); ctx.closePath(); ctx.fill();
  }
  drawText(ctx, 'The Lantern Coast is lit!', x + w / 2, y + 66, { font: `700 36px ${FONT_SERIF}`, align: 'center', color: '#ffe08a', outline: 'rgba(40,16,10,0.85)', outlineWidth: 7 });
  drawText(ctx, `Seven lanterns in ${formatDuration(quest.finishTime)}  ·  Atlas Pages ${quest.pagesFound.size}/${PAGE_DEFS.length}`, x + w / 2, y + 97, { font: `600 18px ${FONT_SERIF}`, align: 'center', color: PALETTE.cream, outlineWidth: 3, outline: 'rgba(20,10,30,0.7)' });
  const pulse = 0.75 + 0.25 * Math.sin(game.uiTime * 4);
  roundedRectPath(ctx, x + w / 2 - 105, y + 109, 210, 30, 15);
  ctx.fillStyle = `rgba(246,196,67,${pulse})`;
  ctx.fill();
  drawText(ctx, 'Play Again (R)', x + w / 2, y + 131, { font: `800 18px ${FONT_SANS}`, align: 'center', color: '#3a2a1d', outlineWidth: 0 });
  ctx.restore();
}

// ---------------------------------------------------------------- pause and in-world labels

export function drawPauseScreen(ctx, game) {
  ctx.fillStyle = 'rgba(8,14,26,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPanel(ctx, 380, 190, 520, 400, { radius: 24 });
  drawText(ctx, 'Paused', VIEW_W / 2, 262, { font: `700 56px ${FONT_SERIF}`, align: 'center', outlineWidth: 0 });
  const rows = [['WASD / Arrows', 'Walk'], ['Shift', 'Sprint (uses stamina)'], ['E', 'Ride · Row · Talk · hold to light a lantern'], ['M / Tab', 'Open the Atlas map'], ['N', game.muted ? 'Unmute sound' : 'Mute sound'], ['R', 'Restart the adventure'], ['P / Esc', 'Resume']];
  rows.forEach(([key, what], i) => {
    drawText(ctx, key, 420, 322 + i * 38, { font: `800 18px ${FONT_SANS}`, color: PALETTE.gold, outlineWidth: 0 });
    drawText(ctx, what, 580, 322 + i * 38, { font: `600 18px ${FONT_SANS}`, color: PALETTE.cream, outlineWidth: 0 });
  });
}

const LABEL_ANCHORS = {
  harbor: [1100, 2300], lighthouse: [430, 1130], windmill: [1750, 1250], elder: [1250, 410], falls: [2450, 930],
  observatory: [3320, 330], shrine: [3640, 2560], saltflats: [4400, 1180],
};

/** Names floating over landmarks as you approach: fade in at about 600 units, full at 380. */
export function drawLandmarkLabels(ctx, game) {
  if (game.shot && game.shot.hideLandmarkLabels) return;
  const p = game.player;
  for (const landmark of LANDMARKS) {
    const dist = Math.hypot(landmark.x - p.x, landmark.y - p.y);
    const alpha = 1 - smoothstep(380, 640, dist);
    if (alpha < 0.02) continue;
    const anchor = LABEL_ANCHORS[landmark.id];
    const [sx, sy] = worldToScreen(game.camera, anchor[0], anchor[1]);
    if (sx < -200 || sx > VIEW_W + 200 || sy < -60 || sy > VIEW_H + 60) continue;
    const lanternIndex = LANTERNS.findIndex((l) => l.id === landmark.id);
    ctx.save();
    ctx.globalAlpha = alpha;
    drawText(ctx, landmark.name, sx, sy, { font: `700 26px ${FONT_SERIF}`, align: 'center', color: '#fff4d6', outline: 'rgba(30,18,8,0.85)', outlineWidth: 7 });
    drawText(ctx, landmark.blurb, sx, sy + 24, { font: `italic 600 15px ${FONT_SERIF}`, align: 'center', color: 'rgba(255,244,214,0.9)', outlineWidth: 4 });
    if (lanternIndex >= 0) {
      const nameWidth = measureText(ctx, landmark.name, `700 26px ${FONT_SERIF}`);
      drawFlameIcon(ctx, sx - nameWidth / 2 - 24, sy - 9, 10, game.quest.lit[lanternIndex], game.uiTime);
    }
    ctx.restore();
  }
}
