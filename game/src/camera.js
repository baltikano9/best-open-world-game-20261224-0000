// A smooth follow camera that leads toward where you are heading and pulls back a little at vehicle speed.

import { clamp, dampFactor } from './math-utils.js';
import { WORLD_W, WORLD_H } from './world-layout.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const FOOT_ZOOM = 0.95;
export const FAST_ZOOM = 0.7;

export function createCamera(x, y, zoom = FOOT_ZOOM) {
  return { x, y, zoom, leadX: 0, leadY: 0 };
}

export function snapCamera(camera, x, y, zoom = camera.zoom) {
  camera.x = x;
  camera.y = y;
  camera.zoom = zoom;
  camera.leadX = 0;
  camera.leadY = 0;
}

/** focus: { x, y, vx, vy, speedRatio } where speedRatio is 0..1 of the fastest the mover can go. */
export function updateCamera(camera, dt, focus) {
  const leadTargetX = clamp(focus.vx * 0.55, -210, 210);
  const leadTargetY = clamp(focus.vy * 0.55, -170, 170);
  const leadFollow = dampFactor(2.4, dt);
  camera.leadX += (leadTargetX - camera.leadX) * leadFollow;
  camera.leadY += (leadTargetY - camera.leadY) * leadFollow;

  const wantedZoom = FOOT_ZOOM + (FAST_ZOOM - FOOT_ZOOM) * clamp(focus.speedRatio, 0, 1);
  camera.zoom += (wantedZoom - camera.zoom) * dampFactor(1.5, dt);

  const follow = dampFactor(5.5, dt);
  camera.x += (focus.x + camera.leadX - camera.x) * follow;
  camera.y += (focus.y + camera.leadY - camera.y) * follow;

  const halfW = VIEW_W / 2 / camera.zoom;
  const halfH = VIEW_H / 2 / camera.zoom;
  camera.x = clamp(camera.x, halfW - 60, WORLD_W - halfW + 60);
  camera.y = clamp(camera.y, halfH - 60, WORLD_H - halfH + 60);
}

/** Puts the canvas into world coordinates for this camera. */
export function applyCamera(ctx, camera) {
  ctx.setTransform(camera.zoom, 0, 0, camera.zoom, VIEW_W / 2 - camera.x * camera.zoom, VIEW_H / 2 - camera.y * camera.zoom);
}

export function resetTransform(ctx) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** World-space rectangle currently on screen, with an optional margin in world units. */
export function visibleRect(camera, margin = 0) {
  const halfW = VIEW_W / 2 / camera.zoom + margin;
  const halfH = VIEW_H / 2 / camera.zoom + margin;
  return { x0: camera.x - halfW, y0: camera.y - halfH, x1: camera.x + halfW, y1: camera.y + halfH };
}

export function worldToScreen(camera, x, y) {
  return [VIEW_W / 2 + (x - camera.x) * camera.zoom, VIEW_H / 2 + (y - camera.y) * camera.zoom];
}
