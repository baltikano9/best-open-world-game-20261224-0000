// The title screen: the real renderer looking down the coast at golden hour, with the name of the game over it.

import { VIEW_W, VIEW_H } from './camera.js';
import { renderWorldFrame } from './render-frame.js';
import { FONT_SERIF, FONT_SANS, PALETTE, drawPanel, drawText, drawFlameIcon, roundedRectPath } from './ui-style.js';

const TITLE_HOUR = 17.7;

const CONTROL_ROWS = [
  ['WASD / Arrows', 'Walk'], ['Shift', 'Sprint'], ['E', 'Ride · Row · Talk'], ['Hold E', 'Light a lantern'],
  ['M / Tab', 'Atlas map'], ['N', 'Mute'], ['P / Esc', 'Pause'], ['R', 'Restart'],
];

/** Puts the game's camera and clock where the title vista wants them (call before rendering the title). */
export function stageTitleVista(game) {
  const t = game.uiTime;
  game.time = t;
  game.daylight.hour = TITLE_HOUR;
  game.daylight.rain = 0;
  game.camera.x = 880 + Math.sin(t * 0.11) * 70;
  game.camera.y = 1850 + Math.cos(t * 0.09) * 40;
  game.camera.zoom = 0.6;
}

export function renderTitleScreen(ctx, game) {
  stageTitleVista(game);
  renderWorldFrame(ctx, game);

  // soft dark wash behind the lettering
  const top = ctx.createLinearGradient(0, 0, 0, 380);
  top.addColorStop(0, 'rgba(12,22,40,0.72)');
  top.addColorStop(1, 'rgba(12,22,40,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, VIEW_W, 380);
  const bottom = ctx.createLinearGradient(0, 520, 0, VIEW_H);
  bottom.addColorStop(0, 'rgba(12,22,40,0)');
  bottom.addColorStop(1, 'rgba(12,22,40,0.8)');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, 520, VIEW_W, VIEW_H - 520);

  const t = game.uiTime;
  drawText(ctx, 'SALTWIND ATLAS', VIEW_W / 2, 142, { font: `800 92px ${FONT_SERIF}`, align: 'center', color: '#fff4d6', outline: 'rgba(60,24,8,0.85)', outlineWidth: 14 });
  drawText(ctx, 'The Lantern Coast', VIEW_W / 2, 206, { font: `italic 700 46px ${FONT_SERIF}`, align: 'center', color: '#ffd36a', outline: 'rgba(60,24,8,0.85)', outlineWidth: 9 });
  for (let i = 0; i < 7; i++) drawFlameIcon(ctx, VIEW_W / 2 - 108 + i * 36, 252, 13, i < 3 || Math.sin(t * 1.5 + i) > 0.1, t + i);
  drawText(ctx, 'An open-world journey: light the seven Lanterns of the Coast before the festival.', VIEW_W / 2, 306, { font: `italic 600 22px ${FONT_SERIF}`, align: 'center', color: '#fff4d6', outlineWidth: 6 });

  // press enter
  const pulse = 0.82 + 0.18 * Math.sin(t * 3.2);
  roundedRectPath(ctx, VIEW_W / 2 - 220, 548, 440, 62, 31);
  ctx.fillStyle = `rgba(246,196,67,${pulse})`;
  ctx.fill();
  ctx.strokeStyle = '#3a2a1d';
  ctx.lineWidth = 3;
  ctx.stroke();
  drawText(ctx, 'Press Enter to explore', VIEW_W / 2, 590, { font: `800 30px ${FONT_SANS}`, align: 'center', color: '#3a2a1d', outlineWidth: 0 });

  // controls
  drawPanel(ctx, 190, 640, 900, 124, { radius: 20 });
  drawText(ctx, 'CONTROLS', VIEW_W / 2, 664, { font: `800 13px ${FONT_SANS}`, align: 'center', color: PALETTE.soft, outlineWidth: 0 });
  CONTROL_ROWS.forEach(([key, what], i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 214 + col * 218;
    const y = 696 + row * 42;
    drawText(ctx, key, x, y, { font: `800 16px ${FONT_SANS}`, color: PALETTE.gold, outlineWidth: 0 });
    drawText(ctx, what, x, y + 20, { font: `600 15px ${FONT_SANS}`, color: PALETTE.cream, outlineWidth: 0 });
  });

  // a gull or two against the sky
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const x = ((t * 22 + i * 340) % (VIEW_W + 200)) - 100;
    const y = 360 + Math.sin(t * 0.6 + i) * 20 + i * 18;
    const flap = Math.sin(t * 5 + i) * 5;
    ctx.beginPath();
    ctx.moveTo(x - 12, y - flap); ctx.quadraticCurveTo(x - 5, y - 6, x, y); ctx.quadraticCurveTo(x + 5, y - 6, x + 12, y - flap);
    ctx.stroke();
  }
}
