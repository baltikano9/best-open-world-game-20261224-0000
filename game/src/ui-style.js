// Shared look of every on-screen interface piece: fonts, palette, panels, outlined text, flame and compass icons.

import { TAU } from './math-utils.js';

export const FONT_SERIF = 'Georgia, "Palatino Linotype", "Book Antiqua", serif';
export const FONT_SANS = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

export const PALETTE = {
  cream: '#fff4d6',
  ink: '#3a2a1d',
  gold: '#f6c443',
  ember: '#ff8a2a',
  flame: '#ffd36a',
  teal: '#2fa5a0',
  scarf: '#d9473f',
  panel: 'rgba(18,30,46,0.74)',
  panelEdge: 'rgba(255,236,190,0.55)',
  soft: 'rgba(255,244,214,0.78)',
};

export function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** A translucent rounded panel with a warm edge. */
export function drawPanel(ctx, x, y, w, h, options = {}) {
  const { fill = PALETTE.panel, stroke = PALETTE.panelEdge, radius = 16, shadow = true } = options;
  ctx.save();
  if (shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;
  }
  roundedRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  roundedRectPath(ctx, x, y, w, h, radius);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Text with an optional dark outline, so it reads over any ground. */
export function drawText(ctx, text, x, y, options = {}) {
  const { font = `600 20px ${FONT_SANS}`, color = PALETTE.cream, align = 'left', baseline = 'alphabetic', outline = 'rgba(20,14,8,0.85)', outlineWidth = 4, alpha = 1 } = options;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.lineJoin = 'round';
  if (outline && outlineWidth > 0) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = outlineWidth;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Width of text in a font. */
export function measureText(ctx, text, font) {
  ctx.save();
  ctx.font = font;
  const width = ctx.measureText(text).width;
  ctx.restore();
  return width;
}

/** Word-wraps text to a pixel width; returns the lines. */
export function wrapText(ctx, text, font, maxWidth) {
  ctx.save();
  ctx.font = font;
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

/** A small flame icon: lit ones glow and flicker, unlit ones are an outline. */
export function drawFlameIcon(ctx, x, y, size, lit, time = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (lit) {
    const flicker = 1 + Math.sin(time * 9 + x) * 0.06;
    const glow = ctx.createRadialGradient(0, -size * 0.1, 1, 0, -size * 0.1, size * 1.3);
    glow.addColorStop(0, 'rgba(255,200,90,0.55)');
    glow.addColorStop(1, 'rgba(255,160,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -size * 0.1, size * 1.3, 0, TAU);
    ctx.fill();
    ctx.scale(flicker, flicker);
  }
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * 0.9, -size * 0.35, size * 0.8, size * 0.7, 0, size * 0.75);
  ctx.bezierCurveTo(-size * 0.8, size * 0.7, -size * 0.9, -size * 0.35, 0, -size);
  ctx.closePath();
  if (lit) {
    const g = ctx.createLinearGradient(0, -size, 0, size);
    g.addColorStop(0, '#fff2a8');
    g.addColorStop(0.5, '#ffb23a');
    g.addColorStop(1, '#ff6a1f');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, size * 0.28, size * 0.3, size * 0.4, 0, 0, TAU);
    ctx.fillStyle = '#fff8d0';
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,244,214,0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,244,214,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

/** A compass arrow pointing along `angle` (radians, 0 = east). */
export function drawCompassArrow(ctx, x, y, angle, size, color = PALETTE.gold) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.7, -size * 0.7);
  ctx.lineTo(-size * 0.35, 0);
  ctx.lineTo(-size * 0.7, size * 0.7);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,8,0.85)';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}
