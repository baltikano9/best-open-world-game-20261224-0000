// Vector drawing of the seven landmarks and the lantern posts. Every function draws with its base at the landmark's
// world position (so the caller y-sorts by that baseline) and takes `env` = { time, night } plus a lit flag.

import { TAU, lerp } from './math-utils.js';
import { drawFlameIcon } from './ui-style.js';

/** Where each landmark stands on the ground, for y-sorting. */
export const LANDMARK_BASE = {
  lighthouse: { x: 430, y: 1450 },
  windmill: { x: 1750, y: 1470 },
  observatory: { x: 3320, y: 540 },
  shrine: { x: 3640, y: 2715 },
  elder: { x: 1250, y: 905 },
  bells: { x: 2545, y: 1075 },
};

function longShadow(ctx, x, y, halfWidth, length) {
  ctx.fillStyle = 'rgba(20,32,36,0.22)';
  ctx.beginPath();
  ctx.moveTo(x - halfWidth, y);
  ctx.lineTo(x + halfWidth, y + 4);
  ctx.lineTo(x + length, y + length * 0.28);
  ctx.lineTo(x + length - halfWidth * 1.6, y + length * 0.2);
  ctx.closePath();
  ctx.fill();
}

function groundEllipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

export function drawLighthouse(ctx, env, lit) {
  const { x, y } = LANDMARK_BASE.lighthouse;
  const height = 190;
  longShadow(ctx, x, y, 30, 240);
  groundEllipse(ctx, x, y + 4, 50, 20, 'rgba(30,30,40,0.3)');
  groundEllipse(ctx, x, y, 46, 18, '#a9a39a');
  groundEllipse(ctx, x, y - 3, 40, 15, '#c4beb2');
  const bands = 6;
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands;
    const t1 = (i + 1) / bands;
    const w0 = lerp(70, 44, t0);
    const w1 = lerp(70, 44, t1);
    const y0 = y - height * t0;
    const y1 = y - height * t1;
    ctx.fillStyle = i % 2 === 0 ? '#d9473f' : '#fbf6ea';
    ctx.beginPath();
    ctx.moveTo(x - w0 / 2, y0); ctx.lineTo(x + w0 / 2, y0); ctx.lineTo(x + w1 / 2, y1); ctx.lineTo(x - w1 / 2, y1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(40,30,60,0.2)';
    ctx.beginPath();
    ctx.moveTo(x + w0 * 0.12, y0); ctx.lineTo(x + w0 / 2, y0); ctx.lineTo(x + w1 / 2, y1); ctx.lineTo(x + w1 * 0.12, y1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#6b3b34';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 35, y); ctx.lineTo(x - 22, y - height); ctx.moveTo(x + 35, y); ctx.lineTo(x + 22, y - height);
  ctx.stroke();
  ctx.fillStyle = '#3a2a1d';
  ctx.beginPath();
  ctx.moveTo(x - 9, y); ctx.lineTo(x - 9, y - 22); ctx.quadraticCurveTo(x, y - 34, x + 9, y - 22); ctx.lineTo(x + 9, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2f4458';
  for (const wy of [-70, -118]) ctx.fillRect(x - 3.5, y + wy, 7, 13);
  ctx.fillStyle = '#464250';
  ctx.fillRect(x - 33, y - height - 5, 66, 9);
  ctx.strokeStyle = '#2f2c38';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 33, y - height - 18); ctx.lineTo(x + 33, y - height - 18);
  for (let rx = -30; rx <= 30; rx += 10) { ctx.moveTo(x + rx, y - height - 18); ctx.lineTo(x + rx, y - height - 5); }
  ctx.stroke();
  const glow = lit ? 1 : 0.18 + env.night * 0.1;
  const lamp = ctx.createLinearGradient(0, y - height - 42, 0, y - height - 5);
  lamp.addColorStop(0, lit ? '#fff7c4' : '#c4d3dc');
  lamp.addColorStop(1, lit ? '#ffd36a' : '#8fa5b2');
  ctx.fillStyle = lamp;
  ctx.globalAlpha = 0.6 + glow * 0.4;
  ctx.fillRect(x - 17, y - height - 42, 34, 37);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#2f2c38';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x - 17, y - height - 42, 34, 37);
  ctx.beginPath(); ctx.moveTo(x, y - height - 42); ctx.lineTo(x, y - height - 5); ctx.stroke();
  ctx.fillStyle = '#7a2a22';
  ctx.beginPath();
  ctx.moveTo(x - 24, y - height - 42); ctx.lineTo(x, y - height - 72); ctx.lineTo(x + 24, y - height - 42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.moveTo(x - 24, y - height - 42); ctx.lineTo(x, y - height - 72); ctx.lineTo(x - 4, y - height - 42); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2f2c38';
  ctx.beginPath(); ctx.arc(x, y - height - 75, 4, 0, TAU); ctx.fill();
}

export function drawWindmill(ctx, env) {
  const { x, y } = LANDMARK_BASE.windmill;
  const towerH = 120;
  longShadow(ctx, x, y, 34, 190);
  groundEllipse(ctx, x, y + 3, 46, 16, 'rgba(30,30,20,0.25)');
  ctx.fillStyle = '#f1e7d0';
  ctx.beginPath();
  ctx.moveTo(x - 37, y); ctx.lineTo(x + 37, y); ctx.lineTo(x + 24, y - towerH); ctx.lineTo(x - 24, y - towerH);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b8ad96';
  ctx.beginPath();
  ctx.moveTo(x - 37, y); ctx.lineTo(x + 37, y); ctx.lineTo(x + 34, y - 26); ctx.lineTo(x - 34, y - 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(60,50,80,0.18)';
  ctx.beginPath();
  ctx.moveTo(x + 6, y); ctx.lineTo(x + 37, y); ctx.lineTo(x + 24, y - towerH); ctx.lineTo(x + 5, y - towerH);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6b4a2e';
  ctx.beginPath();
  ctx.moveTo(x - 9, y); ctx.lineTo(x - 9, y - 24); ctx.quadraticCurveTo(x, y - 36, x + 9, y - 24); ctx.lineTo(x + 9, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = env.night > 0.5 ? '#ffd68a' : '#7fb8d8';
  ctx.fillRect(x - 5, y - 74, 10, 14);
  ctx.strokeStyle = '#6b4a2e';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 5, y - 74, 10, 14);
  ctx.fillStyle = '#8a4b2a';
  ctx.beginPath();
  ctx.moveTo(x - 32, y - towerH + 2); ctx.lineTo(x, y - towerH - 42); ctx.lineTo(x + 32, y - towerH + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.moveTo(x - 32, y - towerH + 2); ctx.lineTo(x, y - towerH - 42); ctx.lineTo(x - 6, y - towerH + 2); ctx.closePath(); ctx.fill();

  // turning sails
  const hubX = x;
  const hubY = y - towerH + 10;
  const angle = env.time * 0.55;
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.translate(hubX, hubY);
    ctx.rotate(angle + (k * Math.PI) / 2);
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(96, 0); ctx.stroke();
    ctx.fillStyle = '#fbf3dc';
    ctx.strokeStyle = '#7a5a30';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.rect(24, -23, 70, 21); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    for (let s = 36; s < 92; s += 12) { ctx.moveTo(s, -23); ctx.lineTo(s, -2); }
    ctx.moveTo(24, -12); ctx.lineTo(94, -12);
    ctx.stroke();
    ctx.fillStyle = k % 2 ? '#d9473f' : '#2fa5a0';
    ctx.fillRect(24, -23, 70, 4);
    ctx.restore();
  }
  groundEllipse(ctx, hubX, hubY, 8, 8, '#4a2f1d');
  groundEllipse(ctx, hubX - 2, hubY - 2, 3, 3, '#8a6238');
}

export function drawObservatory(ctx, env, lit) {
  const { x, y } = LANDMARK_BASE.observatory;
  const bodyH = 62;
  longShadow(ctx, x, y, 52, 190);
  groundEllipse(ctx, x, y, 70, 22, 'rgba(30,30,30,0.28)');
  ctx.fillStyle = '#c9bfa6';
  ctx.beginPath(); ctx.ellipse(x, y, 60, 19, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d8cdb6';
  ctx.fillRect(x - 58, y - bodyH, 116, bodyH);
  ctx.fillStyle = '#c9bfa6';
  ctx.beginPath(); ctx.ellipse(x, y, 58, 18, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = 'rgba(60,50,70,0.2)';
  ctx.fillRect(x + 14, y - bodyH, 44, bodyH);
  ctx.strokeStyle = 'rgba(110,98,78,0.55)';
  ctx.lineWidth = 1.4;
  for (let sx = -48; sx <= 48; sx += 16) { ctx.beginPath(); ctx.moveTo(x + sx, y - bodyH); ctx.lineTo(x + sx, y + 6 - Math.abs(sx) * 0.05); ctx.stroke(); }
  ctx.fillStyle = '#e4d9c0';
  ctx.beginPath(); ctx.ellipse(x, y - bodyH, 58, 18, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a2a1d';
  ctx.beginPath();
  ctx.moveTo(x - 11, y + 4); ctx.lineTo(x - 11, y - 22); ctx.quadraticCurveTo(x, y - 36, x + 11, y - 22); ctx.lineTo(x + 11, y + 4);
  ctx.closePath(); ctx.fill();
  // dome
  const dome = ctx.createLinearGradient(x - 56, y - bodyH - 56, x + 56, y - bodyH);
  dome.addColorStop(0, '#59c2b0');
  dome.addColorStop(0.6, '#2f9a8c');
  dome.addColorStop(1, '#1c6f6e');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.ellipse(x, y - bodyH, 54, 54, 0, Math.PI, TAU);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,70,70,0.55)';
  ctx.lineWidth = 2;
  for (const f of [-0.6, -0.2, 0.2, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(x + f * 54, y - bodyH);
    ctx.quadraticCurveTo(x + f * 80, y - bodyH - 40, x, y - bodyH - 54);
    ctx.stroke();
  }
  ctx.fillStyle = '#16282e';
  ctx.beginPath();
  ctx.moveTo(x + 6, y - bodyH - 6); ctx.lineTo(x + 26, y - bodyH - 8); ctx.lineTo(x + 18, y - bodyH - 50); ctx.lineTo(x + 8, y - bodyH - 52);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.translate(x + 14, y - bodyH - 26);
  ctx.rotate(-0.85);
  ctx.fillStyle = '#7a6a52';
  ctx.fillRect(-4, -9, 62, 18);
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(54, -11, 8, 22);
  ctx.restore();
  ctx.strokeStyle = '#4a3a2a';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x - 40, y - bodyH - 14); ctx.lineTo(x - 40, y - bodyH - 76); ctx.stroke();
  ctx.fillStyle = lit ? '#ffd36a' : '#d9473f';
  ctx.beginPath(); ctx.moveTo(x - 40, y - bodyH - 76); ctx.lineTo(x - 12, y - bodyH - 68 + Math.sin(env.time * 4) * 2); ctx.lineTo(x - 40, y - bodyH - 58); ctx.closePath(); ctx.fill();
}

export function drawShrine(ctx, env, lit) {
  const { x, y } = LANDMARK_BASE.shrine;
  const pulse = 0.55 + 0.45 * Math.sin(env.time * 1.6);
  groundEllipse(ctx, x, y + 14, 80, 30, 'rgba(30,50,60,0.3)');
  groundEllipse(ctx, x, y + 8, 74, 27, '#b9b4a6');
  groundEllipse(ctx, x, y + 6, 66, 23, '#d0cbbd');
  ctx.strokeStyle = 'rgba(100,95,85,0.5)';
  ctx.lineWidth = 1.4;
  for (let a = 0; a < 6; a++) { ctx.beginPath(); ctx.ellipse(x, y + 6, 66 - a * 11, 23 - a * 4, 0, 0, TAU); ctx.stroke(); }
  // pillars: two whole, two broken
  const pillars = [[-44, 4, 86, false], [-16, 12, 92, false], [18, 12, 44, true], [46, 4, 30, true]];
  for (const [px, py, h, broken] of pillars) {
    ctx.fillStyle = '#9d9a96';
    ctx.fillRect(x + px - 9, y + py - h, 18, h);
    ctx.fillStyle = '#c4c0b8';
    ctx.fillRect(x + px - 9, y + py - h, 7, h);
    ctx.fillStyle = 'rgba(40,40,60,0.2)';
    ctx.fillRect(x + px + 2, y + py - h, 7, h);
    ctx.fillStyle = '#d8d4c8';
    if (broken) {
      ctx.beginPath();
      ctx.moveTo(x + px - 9, y + py - h); ctx.lineTo(x + px - 3, y + py - h - 7); ctx.lineTo(x + px + 2, y + py - h - 1); ctx.lineTo(x + px + 9, y + py - h - 6); ctx.lineTo(x + px + 9, y + py - h);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillRect(x + px - 12, y + py - h - 6, 24, 7);
    }
    ctx.fillStyle = 'rgba(80,140,70,0.5)';
    ctx.fillRect(x + px - 9, y + py - 16, 18, 16);
  }
  ctx.fillStyle = '#c4c0b8';
  ctx.fillRect(x - 56, y - 100, 58, 12);
  ctx.fillStyle = 'rgba(40,40,60,0.2)';
  ctx.fillRect(x - 56, y - 92, 58, 4);
  // glowing keystone sigil
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(110,255,224,${0.45 + 0.4 * pulse + (lit ? 0.2 : 0)})`;
  ctx.beginPath(); ctx.arc(x - 27, y - 94, 6, 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(110,255,224,${0.35 + 0.35 * pulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y + 8, 84 + pulse * 6, 31 + pulse * 2, 0, 0, TAU); ctx.stroke();
  ctx.restore();
  // water lapping at the foot
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x, y + 12, 78 + Math.sin(env.time * 1.2) * 2, 28, 0, 0.2, Math.PI - 0.2); ctx.stroke();
}

export function drawElderTree(ctx, env, lit) {
  const { x, y } = LANDMARK_BASE.elder;
  groundEllipse(ctx, x + 40, y + 14, 150, 36, 'rgba(10,30,20,0.3)');
  // roots
  ctx.fillStyle = '#5a3d25';
  for (const [dx, dy, ex, ey] of [[-50, 0, -120, 22], [-30, 4, -80, 38], [50, 0, 124, 18], [32, 6, 86, 38], [0, 6, 6, 44]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx - 12, y - 6); ctx.quadraticCurveTo(x + dx * 1.4, y + dy + 14, x + ex, y + ey);
    ctx.quadraticCurveTo(x + dx * 1.4 + 6, y + dy - 2, x + dx + 14, y - 14);
    ctx.closePath(); ctx.fill();
  }
  // trunk
  const bark = ctx.createLinearGradient(x - 64, 0, x + 64, 0);
  bark.addColorStop(0, '#85603a');
  bark.addColorStop(0.55, '#6b4a2e');
  bark.addColorStop(1, '#4a3220');
  ctx.fillStyle = bark;
  ctx.beginPath();
  ctx.moveTo(x - 66, y + 4); ctx.quadraticCurveTo(x - 52, y - 90, x - 44, y - 200);
  ctx.lineTo(x + 44, y - 200); ctx.quadraticCurveTo(x + 52, y - 90, x + 66, y + 4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,12,0.5)';
  ctx.lineWidth = 2;
  for (const bx of [-38, -16, 8, 30, 50]) {
    ctx.beginPath(); ctx.moveTo(x + bx, y - 4); ctx.quadraticCurveTo(x + bx * 0.9 + 6, y - 90, x + bx * 0.75, y - 196); ctx.stroke();
  }
  // the hollow
  const inner = ctx.createRadialGradient(x, y - 40, 4, x, y - 40, 44);
  inner.addColorStop(0, lit ? 'rgba(255,214,120,0.95)' : 'rgba(255,170,80,0.5)');
  inner.addColorStop(1, '#1b120a');
  ctx.fillStyle = '#1b120a';
  ctx.beginPath();
  ctx.moveTo(x - 27, y + 2); ctx.lineTo(x - 27, y - 50); ctx.quadraticCurveTo(x, y - 100, x + 27, y - 50); ctx.lineTo(x + 27, y + 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.moveTo(x - 22, y); ctx.lineTo(x - 22, y - 48); ctx.quadraticCurveTo(x, y - 88, x + 22, y - 48); ctx.lineTo(x + 22, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3a2615';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - 27, y + 2); ctx.lineTo(x - 27, y - 50); ctx.quadraticCurveTo(x, y - 100, x + 27, y - 50); ctx.lineTo(x + 27, y + 2); ctx.stroke();
  // canopy: three passes, shadow to light
  const blobs = [[-130, -250, 98], [118, -258, 104], [0, -340, 112], [-62, -205, 92], [74, -212, 98], [-182, -190, 72], [184, -200, 74], [0, -258, 104], [-96, -310, 82], [100, -320, 84]];
  const passes = [['#25603a', 0, 8], ['#357f48', -6, -4], ['#55a558', -14, -16], ['#8acb6a', -22, -28]];
  passes.forEach(([color, ox, oy], i) => {
    ctx.fillStyle = color;
    for (const [bx, by, r] of blobs) {
      const sway = Math.sin(env.time * 0.8 + bx * 0.05) * 1.5;
      ctx.beginPath();
      ctx.arc(x + bx + ox + sway, y + by + oy, r * (1 - i * 0.14), 0, TAU);
      ctx.fill();
    }
  });
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * 130 - 30, y - 270 + Math.sin(a * 1.3) * 90, 7 + (i % 4) * 2, 0, TAU); ctx.fill();
  }
}

/** The falls themselves: a pond above the cliff, falling water, mist at the foot. Drawn on the ground layer. */
export function drawWaterfall(ctx, env) {
  const t = env.time;
  ctx.fillStyle = '#6fd6d8';
  ctx.beginPath(); ctx.ellipse(2450, 985, 104, 32, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8fe6dc';
  ctx.beginPath(); ctx.ellipse(2446, 981, 86, 24, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(2450, 985, 104, 32, 0, 0.1, Math.PI - 0.1); ctx.stroke();
  const fall = ctx.createLinearGradient(0, 995, 0, 1112);
  fall.addColorStop(0, '#eaffff');
  fall.addColorStop(1, '#8fe6dc');
  ctx.fillStyle = fall;
  ctx.fillRect(2404, 995, 92, 112);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const sx = 2410 + i * 6.6;
    const off = (t * 150 + i * 37) % 118;
    ctx.moveTo(sx, 995 + off - 30);
    ctx.lineTo(sx, 995 + Math.min(off, 112));
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(80,170,200,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const sx = 2414 + i * 15;
    const off = (t * 110 + i * 53) % 118;
    ctx.moveTo(sx, 995 + off - 22);
    ctx.lineTo(sx, 995 + Math.min(off, 112));
  }
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const a = t * 0.9 + i * 0.7;
    ctx.fillStyle = `rgba(255,255,255,${0.2 + 0.12 * Math.sin(a * 2)})`;
    ctx.beginPath();
    ctx.arc(2450 + Math.cos(a) * 46 + (i - 4) * 6, 1110 + Math.sin(a * 1.4) * 8 - (i % 3) * 8, 14 + (i % 4) * 4, 0, TAU);
    ctx.fill();
  }
}

/** A wooden bell frame beside the falls; the bells swing harder once the lantern here is lit. */
export function drawBellFrame(ctx, env, lit) {
  const { x, y } = LANDMARK_BASE.bells;
  groundEllipse(ctx, x + 6, y + 4, 52, 12, 'rgba(20,30,20,0.28)');
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 38, y); ctx.lineTo(x - 30, y - 64); ctx.moveTo(x + 38, y); ctx.lineTo(x + 30, y - 64); ctx.moveTo(x - 36, y - 64); ctx.lineTo(x + 36, y - 64);
  ctx.stroke();
  const amp = lit ? 0.45 : 0.1;
  [-20, 0, 20].forEach((bx, i) => {
    ctx.save();
    ctx.translate(x + bx, y - 62);
    ctx.rotate(Math.sin(env.time * (lit ? 2.4 : 1.1) + i * 1.3) * amp);
    ctx.fillStyle = '#c98f2f';
    ctx.strokeStyle = '#7a531a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-3, 0); ctx.quadraticCurveTo(-4, 14, -11, 26); ctx.lineTo(11, 26); ctx.quadraticCurveTo(4, 14, 3, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f0c870';
    ctx.fillRect(-3, 4, 2, 16);
    ctx.fillStyle = '#5a3a14';
    ctx.beginPath(); ctx.arc(0, 28, 3, 0, TAU); ctx.fill();
    ctx.restore();
  });
}

/**
 * A stone lantern post. lit lanterns burn; unlit ones glint faintly. hold (0..1) draws the lighting progress ring;
 * highlighted marks the current quest target.
 */
export function drawLanternPost(ctx, lantern, env, lit, hold, highlighted) {
  const { x, y } = lantern;
  ctx.fillStyle = 'rgba(20,30,20,0.28)';
  ctx.beginPath(); ctx.ellipse(x + 4, y + 3, 17, 6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#9d9a96';
  ctx.beginPath(); ctx.moveTo(x - 13, y + 2); ctx.lineTo(x + 13, y + 2); ctx.lineTo(x + 9, y - 22); ctx.lineTo(x - 9, y - 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath(); ctx.moveTo(x - 13, y + 2); ctx.lineTo(x - 5, y + 2); ctx.lineTo(x - 3, y - 22); ctx.lineTo(x - 9, y - 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6a6672';
  ctx.fillRect(x - 12, y - 27, 24, 6);
  // cage
  ctx.strokeStyle = '#2f2c38';
  ctx.lineWidth = 2.2;
  ctx.fillStyle = lit ? 'rgba(255,214,110,0.55)' : 'rgba(140,160,170,0.25)';
  ctx.beginPath(); ctx.rect(x - 9, y - 50, 18, 24); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 9, y - 50); ctx.lineTo(x, y - 60); ctx.lineTo(x + 9, y - 50); ctx.stroke();
  ctx.fillStyle = '#2f2c38';
  ctx.beginPath(); ctx.arc(x, y - 62, 2.6, 0, TAU); ctx.fill();
  if (lit) {
    drawFlameIcon(ctx, x, y - 38, 10 + Math.sin(env.time * 8 + x) * 0.8, true, env.time);
  } else {
    const glint = 0.5 + 0.5 * Math.sin(env.time * 2.4 + x * 0.01);
    ctx.fillStyle = `rgba(255,160,70,${0.35 + 0.35 * glint})`;
    ctx.beginPath(); ctx.arc(x, y - 33, 3.2, 0, TAU); ctx.fill();
    if (highlighted) {
      ctx.strokeStyle = `rgba(255,214,110,${0.4 + 0.4 * glint})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y + 4, 26 + glint * 8, 10 + glint * 3, 0, 0, TAU); ctx.stroke();
    }
  }
  if (hold > 0) {
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(x, y - 36, 24, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ffd36a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y - 36, 24, -Math.PI / 2, -Math.PI / 2 + TAU * hold); ctx.stroke();
  }
}
