// The teal delivery scooter and the rowboat: spawning, driving, boarding and landing, and drawing.

import { TAU, clamp, angleDiff, approach, dampFactor } from './math-utils.js';
import { VEHICLE_SPAWNS } from './world-layout.js';
import { canOccupy, moveEntity, surfaceSpeedFactor, findNearestStandable } from './collision.js';
import { probeSurface } from './terrain-grid.js';
import { spawnDust, spawnRipple, spawnSplash } from './particles.js';
import { drawFigure, COURIER_LOOK } from './character.js';

export const VEHICLE_USE_RADIUS = 66;
export const SCOOTER_TOP_SPEED = 480;
export const BOAT_TOP_SPEED = 165;
const SCOOTER_RADIUS = 15;
const BOAT_RADIUS = 17;

export function createVehicles() {
  return VEHICLE_SPAWNS.map((s) => ({
    id: s.id, kind: s.kind, x: s.x, y: s.y, heading: s.heading, speed: 0, lean: 0, rider: false,
    homeX: s.x, homeY: s.y, dustTimer: 0, rowPhase: 0,
  }));
}

export const vehicleLabel = (v) => (v.kind === 'scooter' ? 'Ride' : 'Row');
export const vehicleMode = (v) => (v.kind === 'scooter' ? 'scooter' : 'boat');

/** The closest unridden vehicle within reach of a point, or null. */
export function findUsableVehicle(vehicles, x, y) {
  let best = null;
  let bestDist = VEHICLE_USE_RADIUS;
  for (const v of vehicles) {
    if (v.rider) continue;
    const d = Math.hypot(v.x - x, v.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = v;
    }
  }
  return best;
}

/** A dry spot to step onto from a vehicle, or null when the shore is too far. */
export function findDryLanding(physics, x, y) {
  const probe = {};
  for (let ring = 22; ring <= 380; ring += 14) {
    const steps = Math.max(10, Math.round(ring / 5));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * TAU;
      const px = x + Math.cos(a) * ring;
      const py = y + Math.sin(a) * ring;
      if (!canOccupy(physics, px, py, 11, 'foot')) continue;
      probeSurface(physics.grid, px, py, probe);
      if (probe.water === 0) return { x: px, y: py };
    }
  }
  return null;
}

export function findScooterLanding(physics, v) {
  return findNearestStandable(physics, v.x + Math.cos(v.heading + 1.57) * 26, v.y + Math.sin(v.heading + 1.57) * 26, 11, 'foot', 160)
    || findDryLanding(physics, v.x, v.y);
}

/** Drives a ridden vehicle for dt seconds; unridden ones just settle. */
export function updateVehicle(v, controls, dt, physics, particles, events) {
  if (v.kind === 'scooter') updateScooter(v, controls, dt, physics, particles, events);
  else updateRowboat(v, controls, dt, physics, particles, events);
}

function updateScooter(v, controls, dt, physics, particles, events) {
  const wantsToMove = v.rider && (controls.moveX !== 0 || controls.moveY !== 0);
  const factor = surfaceSpeedFactor(physics, v.x, v.y, 'scooter');
  const surface = physics.scratch;
  const top = SCOOTER_TOP_SPEED * factor * (controls.sprint && v.rider ? 1.12 : 1);
  let turnRate = 0;

  if (wantsToMove) {
    const wanted = Math.atan2(controls.moveY, controls.moveX);
    const diff = angleDiff(v.heading, wanted);
    const maxTurn = (3.9 - 2.1 * clamp(v.speed / SCOOTER_TOP_SPEED, 0, 1)) * dt;
    const turn = clamp(diff, -maxTurn, maxTurn);
    v.heading += turn;
    turnRate = turn / dt;
    if (Math.abs(diff) > 2.1) v.speed = approach(v.speed, 0, 640 * dt);
    else v.speed = approach(v.speed, top, (v.speed < top ? 330 : 520) * dt);
  } else {
    v.speed = approach(v.speed, 0, (v.rider ? 300 : 520) * dt);
  }
  if (v.speed > top) v.speed = approach(v.speed, top, 420 * dt);

  const leanTarget = clamp(turnRate / 3.6, -1, 1) * clamp(v.speed / 300, 0, 1);
  v.lean += (leanTarget - v.lean) * dampFactor(8, dt);

  if (v.speed > 0.5) {
    const hit = moveEntity(physics, v, Math.cos(v.heading) * v.speed * dt, Math.sin(v.heading) * v.speed * dt, SCOOTER_RADIUS, 'scooter');
    if (hit.hitX || hit.hitY) {
      if (v.speed > 140) events.push({ type: 'bump' });
      v.speed *= hit.hitX && hit.hitY ? 0.2 : 0.55;
    }
  }

  if (v.rider && v.speed > 60) {
    v.dustTimer -= dt;
    if (v.dustTimer <= 0) {
      v.dustTimer = clamp(0.06 - v.speed / 9000, 0.02, 0.06);
      const bx = v.x - Math.cos(v.heading) * 24;
      const by = v.y - Math.sin(v.heading) * 24 + 4;
      const wet = surface.water === 1;
      const color = wet ? 'rgba(235,250,255,' : surface.road ? 'rgba(214,184,132,' : surface.sand ? 'rgba(236,216,160,' : 'rgba(150,190,100,';
      spawnDust(particles, bx + (particles.rng() - 0.5) * 8, by, -Math.cos(v.heading) * 40 + (particles.rng() - 0.5) * 30, -Math.sin(v.heading) * 40 - 14 + (particles.rng() - 0.5) * 20, 5 + particles.rng() * 4, color);
      if (wet) spawnSplash(particles, bx, by);
    }
  }
}

function updateRowboat(v, controls, dt, physics, particles) {
  const wantsToMove = v.rider && (controls.moveX !== 0 || controls.moveY !== 0);
  if (wantsToMove) {
    const wanted = Math.atan2(controls.moveY, controls.moveX);
    const diff = angleDiff(v.heading, wanted);
    v.heading += clamp(diff, -2.1 * dt, 2.1 * dt);
    const factor = surfaceSpeedFactor(physics, v.x, v.y, 'boat');
    const top = BOAT_TOP_SPEED * factor * (controls.sprint ? 1.2 : 1);
    v.speed = approach(v.speed, Math.abs(diff) > 1.9 ? 20 : top, 150 * dt);
  } else {
    v.speed = approach(v.speed, 0, 90 * dt);
  }
  v.lean = 0;
  if (v.speed > 0.5) {
    const hit = moveEntity(physics, v, Math.cos(v.heading) * v.speed * dt, Math.sin(v.heading) * v.speed * dt, BOAT_RADIUS, 'boat');
    if (hit.hitX || hit.hitY) v.speed *= 0.5;
  }
  v.rowPhase += v.speed * dt * 0.045 + (v.rider ? dt * 0.4 : 0);
  v.dustTimer -= dt;
  if (v.dustTimer <= 0 && v.speed > 25) {
    v.dustTimer = 0.28;
    spawnRipple(particles, v.x - Math.cos(v.heading) * 20, v.y - Math.sin(v.heading) * 20, 20, 1.3);
  }
}

// ---------------------------------------------------------------- drawing

function bodyBob(v, time) {
  return v.kind === 'rowboat' ? Math.sin(time * 1.7 + v.homeX * 0.01) * 1.6 : 0;
}

/** Draws the empty vehicle body (shadow, hull, details). */
export function drawVehicleBody(ctx, v, time) {
  if (v.kind === 'scooter') drawScooterBody(ctx, v);
  else drawRowboatBody(ctx, { x: v.x, y: v.y + bodyBob(v, time), heading: v.heading, color: '#a8672f', rowPhase: v.rowPhase, rider: v.rider, moored: false });
}

function drawScooterBody(ctx, v) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.fillStyle = 'rgba(30,40,20,0.3)';
  ctx.beginPath();
  ctx.ellipse(2, 5, 28, 11, v.heading, 0, TAU);
  ctx.fill();
  ctx.rotate(v.heading);
  ctx.scale(1, 1 - 0.1 * Math.abs(v.lean));
  // wheels
  ctx.fillStyle = '#2b2b33';
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-27, -5.5, 15, 11, 5) : ctx.rect(-27, -5.5, 15, 11); ctx.fill();
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(14, -5, 14, 10, 5) : ctx.rect(14, -5, 14, 10); ctx.fill();
  ctx.fillStyle = '#7a7a86';
  ctx.beginPath(); ctx.arc(-19.5, 0, 2.6, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(21, 0, 2.4, 0, TAU); ctx.fill();
  // body
  ctx.fillStyle = '#1f9d9a';
  ctx.strokeStyle = '#0f5e63';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-22, -8); ctx.quadraticCurveTo(-6, -11, 12, -6); ctx.lineTo(22, -3); ctx.lineTo(22, 3); ctx.lineTo(12, 6);
  ctx.quadraticCurveTo(-6, 11, -22, 8);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5fe0d6';
  ctx.beginPath();
  ctx.moveTo(-18, -6); ctx.quadraticCurveTo(-4, -9, 10, -5); ctx.lineTo(10, -2); ctx.quadraticCurveTo(-4, -5, -18, -3);
  ctx.closePath(); ctx.fill();
  // delivery box
  ctx.fillStyle = '#f3e4c4';
  ctx.strokeStyle = '#8a6a3a';
  ctx.beginPath(); ctx.rect(-26, -7, 12, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9473f';
  ctx.fillRect(-26, -1.5, 12, 3);
  // seat and handlebars
  ctx.fillStyle = '#3a2a38';
  ctx.beginPath(); ctx.ellipse(-7, 0, 8, 5, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#2b2b33';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(12, -10); ctx.lineTo(12, 10); ctx.stroke();
  ctx.fillStyle = '#fff3b0';
  ctx.strokeStyle = '#a58b2a';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(21.5, 0, 3.6, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}

/** Rowboat hull; also used for moored boats (set moored with a color). */
export function drawRowboatBody(ctx, boat) {
  ctx.save();
  ctx.translate(boat.x, boat.y);
  ctx.fillStyle = 'rgba(0,50,70,0.22)';
  ctx.beginPath();
  ctx.ellipse(2, 6, 30, 12, boat.heading, 0, TAU);
  ctx.fill();
  ctx.rotate(boat.heading);
  ctx.fillStyle = boat.color;
  ctx.strokeStyle = '#5a3418';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(22, -13, -8, -13);
  ctx.lineTo(-24, -9);
  ctx.lineTo(-24, 9);
  ctx.lineTo(-8, 13);
  ctx.quadraticCurveTo(22, 13, 30, 0);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e1b27a';
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.quadraticCurveTo(18, -8.5, -6, -8.5);
  ctx.lineTo(-19, -6); ctx.lineTo(-19, 6); ctx.lineTo(-6, 8.5);
  ctx.quadraticCurveTo(18, 8.5, 24, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a5a2c';
  ctx.fillRect(-4, -9, 5, 18);
  ctx.fillRect(-17, -7, 4, 14);
  if (boat.moored) {
    ctx.fillStyle = '#ffd36a';
    ctx.beginPath(); ctx.arc(10, 0, 3, 0, TAU); ctx.fill();
  }
  if (boat.rider) {
    const stroke = Math.sin(boat.rowPhase * 3);
    ctx.strokeStyle = '#7a4a22';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-1, side * 8);
      ctx.lineTo(-1 - stroke * 9, side * 24);
      ctx.stroke();
      ctx.fillStyle = '#5a3418';
      ctx.beginPath(); ctx.ellipse(-1 - stroke * 10, side * 26, 4.5, 2.4, 0.3, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

/** The courier seated on the vehicle; draw after the body. */
export function drawRider(ctx, v, time, phase) {
  const perpX = -Math.sin(v.heading);
  const perpY = Math.cos(v.heading);
  const lift = v.kind === 'scooter' ? 7 : 3;
  drawFigure(ctx, {
    x: v.x + perpX * v.lean * 5 + Math.cos(v.heading) * (v.kind === 'scooter' ? -5 : -1),
    y: v.y + perpY * v.lean * 5 - lift + bodyBob(v, time),
    facing: v.heading, phase: phase || 0, moving: clamp(v.speed / 300, 0, 0.7), look: COURIER_LOOK, time, seated: true, scale: 0.95,
  });
}

/** The scooter's headlamp cone, drawn additively when it gets dark (world space). */
export function drawHeadlampCone(ctx, v, intensity) {
  if (intensity <= 0.02) return;
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.heading);
  const g = ctx.createRadialGradient(22, 0, 4, 150, 0, 270);
  g.addColorStop(0, `rgba(255,240,170,${0.75 * intensity})`);
  g.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = g;
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(300, -120);
  ctx.quadraticCurveTo(340, 0, 300, 120);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
