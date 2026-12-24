// The spine of the game: "Light the seven Lanterns of the Coast before the festival".

import { LANTERNS, PAGE_DEFS } from './world-layout.js';
import { planRoute } from './route-planner.js';

export const HOLD_SECONDS = 0.9;
export const LIGHT_RADIUS = 72;

export function createQuestState() {
  return {
    started: false, // set once the harbor keeper has been talked to
    finished: false,
    lit: LANTERNS.map(() => false),
    elapsed: 0,
    finishTime: 0,
    holdIndex: -1,
    holdProgress: 0,
    pagesFound: new Set(),
    route: null,
    routeTarget: -2,
    routeTimer: 0,
    finaleTime: 0,
  };
}

export const litCount = (quest) => quest.lit.filter(Boolean).length;
export const allLit = (quest) => quest.lit.every(Boolean);

export function beginQuest(quest) {
  quest.started = true;
}

export function tickQuestTimer(quest, dt) {
  if (quest.started && !quest.finished) quest.elapsed += dt;
  if (quest.finished) quest.finaleTime += dt;
}

/** Nearest unlit lantern to a point: { index, lantern, dist, angle } or null when all are lit. */
export function nearestUnlitLantern(quest, x, y) {
  let best = null;
  LANTERNS.forEach((lantern, index) => {
    if (quest.lit[index]) return;
    const dist = Math.hypot(lantern.x - x, lantern.y - y);
    if (!best || dist < best.dist) best = { index, lantern, dist, angle: Math.atan2(lantern.y - y, lantern.x - x) };
  });
  return best;
}

/** The lantern within lighting reach of a point, regardless of whether it is lit; or null. */
export function lanternInReach(x, y) {
  let found = null;
  let bestDist = LIGHT_RADIUS;
  LANTERNS.forEach((lantern, index) => {
    const d = Math.hypot(lantern.x - x, lantern.y - y);
    if (d < bestDist) {
      bestDist = d;
      found = { index, lantern, dist: d };
    }
  });
  return found;
}

/** Marks a lantern lit and reports whether that completed the set. */
export function lightLantern(quest, index) {
  quest.lit[index] = true;
  quest.holdIndex = -1;
  quest.holdProgress = 0;
  if (allLit(quest)) {
    quest.finished = true;
    quest.finishTime = quest.elapsed;
    quest.finaleTime = 0;
    return true;
  }
  return false;
}

/** Collects any page within reach; returns the page definition or null. */
export function collectNearbyPage(quest, x, y) {
  for (const page of PAGE_DEFS) {
    if (quest.pagesFound.has(page.id)) continue;
    if (Math.hypot(page.x - x, page.y - y) < 46) {
      quest.pagesFound.add(page.id);
      return page;
    }
  }
  return null;
}

/** Keeps the dotted road route to the target lantern fresh (recomputed about twice a second). */
export function refreshQuestRoute(quest, graph, x, y, dt) {
  quest.routeTimer -= dt;
  const target = nearestUnlitLantern(quest, x, y);
  const targetIndex = target ? target.index : -1;
  if (targetIndex !== quest.routeTarget || quest.routeTimer <= 0) {
    quest.routeTarget = targetIndex;
    quest.routeTimer = 0.5;
    quest.route = target ? planRoute(graph, x, y, target.lantern.x, target.lantern.y) : null;
  }
}

/** One-line objective for the tracker panel. */
export function objectiveText(quest, target) {
  if (!quest.started) return 'Talk to Keeper Orla in Saltwind Harbor';
  if (quest.finished) return 'The Lantern Coast is lit!';
  return target ? `Next: ${target.lantern.name}` : '';
}
