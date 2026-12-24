// The day cycle (morning, noon, golden dusk, brief starry night), its light tints, and passing rain showers.

import { clamp, smoothstep, lerp, TAU } from './math-utils.js';
import { VIEW_W, VIEW_H } from './camera.js';

export const START_HOUR = 8;

const TINT_KEYS = [
  [0, [70, 85, 150]], [5, [85, 100, 165]], [6.5, [250, 190, 170]], [8, [255, 238, 212]], [12, [255, 255, 252]],
  [16, [255, 246, 224]], [17.8, [255, 214, 160]], [18.8, [255, 178, 128]], [19.8, [200, 130, 150]], [21, [85, 95, 160]], [24, [70, 85, 150]],
];

export function createDaylight(hour = START_HOUR) {
  return { hour, rain: 0, rainTarget: 0, rainTimer: 55, rainLeft: 0 };
}

/** Game hours per real second: slow by day, quicker through dusk, brisk through the brief night. */
function hoursPerSecond(hour) {
  if (hour >= 21 || hour < 5.5) return 1 / 5.5;
  if (hour >= 19) return 1 / 18;
  return 1 / 30;
}

export function advanceDaylight(daylight, dt, rng) {
  daylight.hour = (daylight.hour + hoursPerSecond(daylight.hour) * dt) % 24;
  // occasional passing shower, never at night
  daylight.rainTimer -= dt;
  if (daylight.rainTimer <= 0 && daylight.rainLeft <= 0) {
    daylight.rainLeft = 24 + rng() * 22;
    daylight.rainTimer = 170 + rng() * 140;
  }
  if (daylight.rainLeft > 0) {
    daylight.rainLeft -= dt;
    daylight.rainTarget = nightFactor(daylight.hour) > 0.5 ? 0 : 1;
  } else {
    daylight.rainTarget = 0;
  }
  daylight.rain += (daylight.rainTarget - daylight.rain) * clamp(dt * 0.5, 0, 1);
}

/** 0 in daylight, 1 in deep night. */
export function nightFactor(hour) {
  if (hour >= 12) return smoothstep(18.8, 21.2, hour);
  return 1 - smoothstep(5, 6.8, hour);
}

/** 1 around golden hour, 0 otherwise. */
export function duskFactor(hour) {
  return smoothstep(16.5, 18.2, hour) * (1 - smoothstep(19.2, 20.4, hour));
}

export function lightTint(hour) {
  for (let i = 0; i < TINT_KEYS.length - 1; i++) {
    const [h0, c0] = TINT_KEYS[i];
    const [h1, c1] = TINT_KEYS[i + 1];
    if (hour >= h0 && hour <= h1) {
      const t = (hour - h0) / (h1 - h0);
      return [lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t)];
    }
  }
  return [255, 255, 255];
}

/** Multiplies the whole frame by the light of the hour (screen space). */
export function drawDaylightTint(ctx, hour, rain) {
  const [r, g, b] = lightTint(hour);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (rain > 0.01) {
    ctx.fillStyle = `rgba(${Math.round(255 - 70 * rain)},${Math.round(255 - 50 * rain)},${Math.round(255 - 25 * rain)},1)`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  ctx.restore();
}

/** Soft edge darkening, stronger at night and dusk, giving the picture a painted frame. */
export function drawVignette(ctx, hour) {
  const strength = 0.22 + 0.2 * nightFactor(hour) + 0.08 * duskFactor(hour);
  const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
  g.addColorStop(0, 'rgba(10,18,36,0)');
  g.addColorStop(1, `rgba(10,18,36,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

/** Twinkling stars over the whole frame once it is properly dark. */
export function drawStars(ctx, hour, time) {
  const night = nightFactor(hour);
  if (night < 0.45) return;
  const alpha = (night - 0.45) / 0.55;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 90; i++) {
    const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * VIEW_W;
    const y = (Math.sin(i * 53.3 + 2) * 0.5 + 0.5) * VIEW_H;
    const twinkle = 0.45 + 0.55 * Math.sin(time * (1.2 + (i % 5) * 0.4) + i);
    ctx.globalAlpha = alpha * twinkle * 0.7;
    ctx.fillStyle = i % 7 === 0 ? '#ffe9b0' : '#dfeaff';
    const s = 1 + (i % 3) * 0.7;
    ctx.fillRect(x - s / 2, y - s / 2, s, s);
    if (i % 9 === 0) {
      ctx.fillRect(x - s * 3, y - 0.5, s * 6, 1);
      ctx.fillRect(x - 0.5, y - s * 3, 1, s * 6);
    }
  }
  ctx.restore();
}

/** Rain streaks and puddle rings over the frame. */
export function drawRain(ctx, rain, time) {
  if (rain < 0.02) return;
  ctx.save();
  ctx.strokeStyle = `rgba(215,232,255,${0.45 * rain})`;
  ctx.lineWidth = 1.5;
  const count = Math.floor(220 * rain);
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const x = ((i * 137.5 + time * 140) % (VIEW_W + 80)) - 40;
    const y = ((i * 71.3 + time * 1250 + (i % 7) * 90) % (VIEW_H + 100)) - 50;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 22);
  }
  ctx.stroke();
  ctx.strokeStyle = `rgba(235,245,255,${0.35 * rain})`;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < Math.floor(26 * rain); i++) {
    const phase = (time * 1.6 + i * 0.37) % 1;
    const x = (Math.sin(i * 12.9 + Math.floor(time * 1.6 + i * 0.37) * 3.1) * 0.5 + 0.5) * VIEW_W;
    const y = (Math.sin(i * 7.7 + Math.floor(time * 1.6 + i * 0.37) * 1.9) * 0.5 + 0.5) * VIEW_H;
    ctx.globalAlpha = 1 - phase;
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + phase * 12, (4 + phase * 12) * 0.5, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}
