// Builds a graph from the road network and plans the suggested road route to a destination (shown as a dotted line).
// Off-road shortcuts are never suggested: finding those is the player's job.

import { ROADS } from './world-layout.js';

const SMOOTH_STEPS = 8; // must match the stepsPerSegment used by world-layout's road smoothing
const KIND_COST = { road: 1, path: 1.15, switchback: 1.4 };

export function buildRouteGraph() {
  const nodes = [];
  const edges = [];
  const index = new Map();
  const nodeFor = (p) => {
    const key = `${p[0]},${p[1]}`;
    if (!index.has(key)) {
      index.set(key, nodes.length);
      nodes.push({ x: p[0], y: p[1] });
      edges.push([]);
    }
    return index.get(key);
  };
  for (const road of ROADS) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = nodeFor(road.points[i]);
      const b = nodeFor(road.points[i + 1]);
      const path = road.smooth.slice(i * SMOOTH_STEPS, (i + 1) * SMOOTH_STEPS + 1);
      let length = 0;
      for (let k = 0; k < path.length - 1; k++) length += Math.hypot(path[k + 1][0] - path[k][0], path[k + 1][1] - path[k][1]);
      const cost = length * (KIND_COST[road.kind] ?? 1);
      edges[a].push({ to: b, cost, path });
      edges[b].push({ to: a, cost, path: path.slice().reverse() });
    }
  }
  return { nodes, edges };
}

function nearestNode(graph, x, y) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < graph.nodes.length; i++) {
    const d = Math.hypot(graph.nodes[i].x - x, graph.nodes[i].y - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

/** Points [[x,y],...] of the road route from one place to another, starting and ending at the given places. */
export function planRoute(graph, fromX, fromY, toX, toY) {
  const start = nearestNode(graph, fromX, fromY);
  const goal = nearestNode(graph, toX, toY);
  const count = graph.nodes.length;
  const cost = new Array(count).fill(Infinity);
  const previous = new Array(count).fill(-1);
  const viaEdge = new Array(count).fill(null);
  const done = new Array(count).fill(false);
  cost[start] = 0;
  for (let step = 0; step < count; step++) {
    let u = -1;
    for (let i = 0; i < count; i++) if (!done[i] && (u === -1 || cost[i] < cost[u])) u = i;
    if (u === -1 || cost[u] === Infinity) break;
    done[u] = true;
    if (u === goal) break;
    for (const edge of graph.edges[u]) {
      if (cost[u] + edge.cost < cost[edge.to]) {
        cost[edge.to] = cost[u] + edge.cost;
        previous[edge.to] = u;
        viaEdge[edge.to] = edge;
      }
    }
  }
  const legs = [];
  for (let at = goal; at !== start && at !== -1; at = previous[at]) legs.push(viaEdge[at].path);
  legs.reverse();
  const points = [[fromX, fromY]];
  for (const leg of legs) for (const p of leg) points.push(p);
  points.push([toX, toY]);
  return points;
}

/** Length of a polyline of [x,y] points. */
export function routeLength(points) {
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) total += Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
  return total;
}
