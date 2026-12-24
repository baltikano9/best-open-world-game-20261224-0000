// Frozen, fully staged scenes for the four screenshots (?shot=coast|atlas|ride|festival&seed=N). Each one sets up
// real game state, runs the real simulation for a moment with scripted input (so footprints, dust and fireworks
// are genuine), then places the camera and clock. The caller renders with the real renderer.

import { LANTERNS, ROADS, PAGE_DEFS } from './world-layout.js';
import { stepGame, populateFestivalCrowd } from './game-state.js';
import { emptyControls } from './input.js';
import { snapCamera } from './camera.js';
import { refreshQuestRoute, beginQuest } from './quest-system.js';

export const SHOT_NAMES = ['coast', 'atlas', 'ride', 'festival'];
const FRAME = 1 / 30;

function lightLanterns(game, ids) {
  for (const id of ids) game.quest.lit[LANTERNS.findIndex((l) => l.id === id)] = true;
}

function collectPages(game, count) {
  PAGE_DEFS.slice(0, count).forEach((page) => game.quest.pagesFound.add(page.id));
}

/** Runs the real simulation for `frames` frames; script(frame) returns the controls for that frame. */
function simulate(game, frames, script) {
  for (let f = 0; f < frames; f++) {
    const controls = script ? script(f) : emptyControls();
    stepGame(game, controls, FRAME);
    game.events.length = 0;
  }
}

function beginPlay(game, hour) {
  game.mode = 'play';
  game.paused = false;
  game.daylight.hour = hour;
  game.daylight.rain = 0;
  game.daylight.rainTimer = 9999;
  beginQuest(game.quest);
}

/** Freezes the clock and clears transient interface bits after a staged simulation. */
function settle(game, hour) {
  game.daylight.hour = hour;
  game.daylight.rain = 0;
  game.toasts = [];
  game.banner = null;
}

export function stageShot(game, name) {
  if (name === 'atlas') stageAtlas(game);
  else if (name === 'ride') stageRide(game);
  else if (name === 'festival') stageFestival(game);
  else stageCoast(game);
}

function stageCoast(game) {
  beginPlay(game, 17.9);
  lightLanterns(game, ['harbor', 'windmill']);
  game.quest.elapsed = 196;
  collectPages(game, 3);
  const p = game.player;
  // start on the coastal road a little south-east of the point and run up it toward the lighthouse
  p.x = 745;
  p.y = 1815;
  p.facing = Math.atan2(-0.86, -0.51);
  snapCamera(game.camera, 745, 1815, 0.7);
  game.region.name = 'Lantern Point';
  simulate(game, 14, () => ({ ...emptyControls(), moveY: -0.86, moveX: -0.51, sprint: true }));
  simulate(game, 4, null);
  refreshQuestRoute(game.quest, game.world.routeGraph, p.x, p.y, 1);
  // settle() leaves no banner and no toast: the HUD agrees with itself ("Next: Lantern Lighthouse") and nothing
  // covers the courier. Frame: lighthouse upper-left of centre (clear of the quest panel), courier on the road below
  // it, sea on the left, the point's cottage beside the tower.
  settle(game, 17.9);
  snapCamera(game.camera, 520, 1560, 0.7);
}

function stageAtlas(game) {
  beginPlay(game, 14.2);
  lightLanterns(game, ['harbor', 'lighthouse', 'windmill']);
  game.quest.elapsed = 412;
  collectPages(game, 5);
  game.player.x = 1765;
  game.player.y = 1610;
  game.player.facing = -Math.PI / 2.4;
  snapCamera(game.camera, 1765, 1610, 0.95);
  simulate(game, 6, null);
  game.atlasOpen = true;
  simulate(game, 2, null);
  refreshQuestRoute(game.quest, game.world.routeGraph, game.player.x, game.player.y, 1);
  settle(game, 14.2);
  game.uiTime = 3.3;
}

function stageRide(game) {
  beginPlay(game, 18.4);
  lightLanterns(game, ['harbor', 'lighthouse', 'windmill']);
  game.quest.elapsed = 301;
  collectPages(game, 4);
  const road = ROADS.find((r) => r.id === 'east-road').smooth;
  const scooter = game.vehicles.find((v) => v.id === 'scooter-town');
  const startIndex = road.findIndex((pt) => pt[0] > 1500);
  scooter.x = road[startIndex][0];
  scooter.y = road[startIndex][1];
  scooter.heading = Math.atan2(road[startIndex + 1][1] - scooter.y, road[startIndex + 1][0] - scooter.x);
  scooter.speed = 150;
  scooter.rider = true;
  game.rider = scooter;
  game.player.x = scooter.x;
  game.player.y = scooter.y;
  snapCamera(game.camera, scooter.x, scooter.y, 0.7);
  // steer along the road like a player would, until the bridge is reached
  let guard = 0;
  while (scooter.x < 2195 && guard++ < 140) {
    let nearest = 0;
    let best = Infinity;
    road.forEach((pt, i) => {
      const d = Math.hypot(pt[0] - scooter.x, pt[1] - scooter.y);
      if (d < best) {
        best = d;
        nearest = i;
      }
    });
    const ahead = road[Math.min(road.length - 1, nearest + 4)];
    const dx = ahead[0] - scooter.x;
    const dy = ahead[1] - scooter.y;
    const len = Math.hypot(dx, dy) || 1;
    simulate(game, 1, () => ({ ...emptyControls(), moveX: dx / len, moveY: dy / len }));
  }
  refreshQuestRoute(game.quest, game.world.routeGraph, scooter.x, scooter.y, 1);
  settle(game, 18.4);
  game.region.name = 'River Meadow';
  // rider just below the middle of the frame, on the bridge: the camera sits a little ahead (so the headlamp cone
  // has room) and a little above the scooter. The Dismount prompt stays at the bottom, well clear of the rider.
  snapCamera(game.camera, scooter.x + 100, scooter.y - 80, 0.78);
}

function stageFestival(game) {
  beginPlay(game, 22);
  lightLanterns(game, LANTERNS.map((l) => l.id));
  game.quest.finished = true;
  game.quest.finishTime = 754;
  game.quest.elapsed = 754;
  collectPages(game, 9);
  game.player.x = 1190;
  game.player.y = 2575;
  game.player.facing = -Math.PI / 2;
  game.festival.active = true;
  game.festival.time = 0;
  populateFestivalCrowd(game);
  snapCamera(game.camera, 1100, 2200, 0.66);
  simulate(game, 150, null);
  settle(game, 22.3);
  game.festival.time = Math.max(game.festival.time, 4);
  // the view sits high over the plaza so rocket bursts (about y 1900-2200) fall below the slim finale panel and the
  // harbor, boats, bunting and crowd fill the lower half; name labels would only collide in the crowd, so skip them
  game.shot = { hideNpcNames: true, hideLandmarkLabels: true };
  game.prompt = null;
  snapCamera(game.camera, 1100, 2200, 0.66);
}
