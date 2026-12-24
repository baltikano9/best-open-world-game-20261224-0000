// Small numeric and geometry helpers shared by every module.

export const TAU = Math.PI * 2;

export const clamp = (value, lo, hi) => (value < lo ? lo : value > hi ? hi : value);
export const lerp = (a, b, t) => a + (b - a) * t;
export const distance = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

export function smoothstep(edge0, edge1, value) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Frame-rate independent exponential smoothing factor for lerp(current, target, factor). */
export function dampFactor(rate, dt) {
  return 1 - Math.exp(-rate * dt);
}

/** Moves a value toward a target by at most maxDelta. */
export function approach(current, target, maxDelta) {
  if (current < target) return Math.min(target, current + maxDelta);
  return Math.max(target, current - maxDelta);
}

/** Signed shortest rotation from angle a to angle b. */
export function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function lerpAngle(a, b, t) {
  return a + angleDiff(a, b) * t;
}

export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

/** Catmull-Rom smoothing of [[x,y],...] control points into a denser polyline through every control point. */
export function smoothPolyline(points, stepsPerSegment = 8) {
  if (points.length < 3) return points.map((p) => [p[0], p[1]]);
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let s = 0; s < stepsPerSegment; s++) {
      const t = s / stepsPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, y]);
    }
  }
  const last = points[points.length - 1];
  out.push([last[0], last[1]]);
  return out;
}

/** Distance from a point to a segment. */
export function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

/** Nearest point on a polyline: { dist, x, y, index }. */
export function nearestOnPolyline(poly, px, py) {
  let best = { dist: Infinity, x: poly[0][0], y: poly[0][1], index: 0 };
  for (let i = 0; i < poly.length - 1; i++) {
    const ax = poly[i][0];
    const ay = poly[i][1];
    const dx = poly[i + 1][0] - ax;
    const dy = poly[i + 1][1] - ay;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq === 0 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
    const nx = ax + dx * t;
    const ny = ay + dy * t;
    const d = Math.hypot(px - nx, py - ny);
    if (d < best.dist) best = { dist: d, x: nx, y: ny, index: i };
  }
  return best;
}

export function distanceToPolyline(poly, px, py) {
  let best = Infinity;
  for (let i = 0; i < poly.length - 1; i++) {
    const d = distanceToSegment(px, py, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

/** Rotates a point into the local frame of an oriented rectangle: returns [localX, localY]. */
export function toLocalFrame(px, py, cx, cy, angle) {
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const dx = px - cx;
  const dy = py - cy;
  return [dx * cos - dy * sin, dx * sin + dy * cos];
}

/** "14:05" style clock text from fractional hours. */
export function formatClock(hours) {
  const total = Math.floor(((hours % 24) + 24) % 24 * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** "3:42" style duration text from seconds. */
export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Blends two [r,g,b] arrays. */
export function mixColor(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export const rgbString = (c, alpha = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha})`;
