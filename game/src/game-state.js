// The live game: what exists, how it changes each frame, and how the courier's actions (ride, talk, light, collect)
// play out. Rendering and sound only read this state; sound is told what happened through game.events.

import { clamp } from './math-utils.js';
import { PLAYER_START, LANTERNS, regionNameAt, seaDepthAt, LANDMARKS } from './world-layout.js';
import { createPlayer, updatePlayer } from './character.js';
import {
  createVehicles, updateVehicle, findUsableVehicle, findDryLanding, findScooterLanding, vehicleLabel, SCOOTER_TOP_SPEED,
} from './vehicle.js';
import {
  createQuestState, beginQuest, tickQuestTimer, lanternInReach, lightLantern, collectNearbyPage, refreshQuestRoute,
  HOLD_SECONDS, litCount,
} from './quest-system.js';
import { createDialogueState, findTalkableNpc, startDialogue, advanceDialogue } from './npc-dialogue.js';
import { createCamera, updateCamera, visibleRect } from './camera.js';
import {
  createParticleSystem, updateParticles, spawnFlameBurst, spawnSparkle, spawnRocket, spawnConfetti,
} from './particles.js';
import { createWildlife, updateWildlife } from './wildlife.js';
import { createDaylight, advanceDaylight, nightFactor } from './daylight.js';
import { emptyControls } from './input.js';

const CROWD_LOOKS = [
  { shirt: '#d9473f', hair: '#3a2a22', hat: '#f2c14e' }, { shirt: '#2fa5a0', hair: '#7a4a2a', hat: '#e07a3f' },
  { shirt: '#f0b429', hair: '#222233', hat: '#6b8fd6' }, { shirt: '#6b8fd6', hair: '#a85d32', hat: '#fbf6ea' },
  { shirt: '#8f5fd6', hair: '#d8d8e0', hat: '#2fa5a0' }, { shirt: '#e07a3f', hair: '#4a2f1d', hat: '#d9473f' },
];

export function createGame(world, seed = 1) {
  const particles = createParticleSystem(seed);
  return {
    world, seed, mode: 'title', paused: false, atlasOpen: false, time: 0, uiTime: 0,
    daylight: createDaylight(),
    player: createPlayer(PLAYER_START.x, PLAYER_START.y),
    vehicles: createVehicles(),
    rider: null,
    quest: createQuestState(),
    dialogue: createDialogueState(),
    camera: createCamera(PLAYER_START.x, PLAYER_START.y),
    particles,
    wildlife: createWildlife(seed),
    events: [],
    toasts: [],
    banner: null,
    region: { name: '', pending: '', dwell: 0 },
    prompt: null,
    festival: { active: false, time: 0, rocketTimer: 0, crowd: [], crowdLights: null },
    audioLevel: { scooter: 0 },
  };
}

// ---------------------------------------------------------------- messages

export function addToast(game, text, kind = 'info', duration = 4.2) {
  game.toasts.push({ text, kind, age: 0, duration });
  if (game.toasts.length > 4) game.toasts.shift();
}

export function showBanner(game, text, subtitle = '') {
  game.banner = { text, subtitle, age: 0, duration: 3.4 };
}

// ---------------------------------------------------------------- the step

/** Moves the game on by dt seconds. controls: see input.js. */
export function stepGame(game, controls, dt) {
  game.uiTime += dt;
  if (game.mode !== 'play') return;

  if (controls.pausePressed) {
    if (game.atlasOpen) game.atlasOpen = false;
    else game.paused = !game.paused;
    game.events.push({ type: 'click' });
  }
  if (controls.mapPressed) {
    game.atlasOpen = !game.atlasOpen;
    game.events.push({ type: 'click' });
  }
  if (game.atlasOpen && controls.clickPressed) game.atlasOpen = false;
  if (game.paused || game.atlasOpen) {
    refreshQuestRoute(game.quest, game.world.routeGraph, game.player.x, game.player.y, dt);
    return;
  }

  game.time += dt;
  advanceDaylight(game.daylight, dt, game.particles.rng);
  if (game.festival.active) stepFestival(game, dt);

  const frozen = game.dialogue.active ? emptyControls() : controls;
  const physics = game.world.physics;
  const p = game.player;

  if (game.rider) {
    const v = game.rider;
    updateVehicle(v, frozen, dt, physics, game.particles, game.events);
    p.x = v.x;
    p.y = v.y;
    p.facing = v.heading;
    p.vx = Math.cos(v.heading) * v.speed;
    p.vy = Math.sin(v.heading) * v.speed;
    p.speed = v.speed;
    p.stepPhase += v.speed * dt * 0.05;
    p.swimming = false;
    if (v.kind === 'rowboat' && v.speed > 20) {
      const stroke = Math.floor((v.rowPhase * 3) / Math.PI);
      if (stroke !== v.lastStroke) {
        v.lastStroke = stroke;
        game.events.push({ type: 'oar' });
      }
    }
  } else {
    updatePlayer(p, frozen, dt, physics, game.particles, game.events);
  }
  game.audioLevel.scooter = game.rider && game.rider.kind === 'scooter' ? clamp(game.rider.speed / SCOOTER_TOP_SPEED, 0.08, 1) : 0;

  updateInteractions(game, controls, dt);
  updatePages(game);
  updateRegionBanner(game, dt);

  tickQuestTimer(game.quest, dt);
  refreshQuestRoute(game.quest, game.world.routeGraph, p.x, p.y, dt);

  const view = visibleRect(game.camera, 120);
  updateParticles(game.particles, dt);
  updateWildlife(game.wildlife, dt, p, physics, game.particles, view);
  const speedRatio = game.rider ? clamp(game.rider.speed / SCOOTER_TOP_SPEED, 0, 1) * (game.rider.kind === 'scooter' ? 1 : 0.25) : clamp(p.speed / 245, 0, 1) * 0.12;
  updateCamera(game.camera, dt, { x: p.x, y: p.y - 10, vx: p.vx, vy: p.vy, speedRatio });

  for (const t of game.toasts) t.age += dt;
  game.toasts = game.toasts.filter((t) => t.age < t.duration);
  if (game.banner) {
    game.banner.age += dt;
    if (game.banner.age > game.banner.duration) game.banner = null;
  }
}

// ---------------------------------------------------------------- interaction

function updateInteractions(game, controls, dt) {
  const p = game.player;
  const quest = game.quest;
  game.prompt = null;

  if (game.dialogue.active) {
    game.prompt = { key: 'E', text: game.dialogue.index + 1 < game.dialogue.lines.length ? 'Continue' : 'Close', hold: null };
    if (controls.interactPressed) {
      advanceDialogue(game.dialogue);
      game.events.push({ type: 'talk' });
    }
    return;
  }

  // lantern first: hold E where a lantern stands
  const reach = lanternInReach(p.x, p.y);
  let lanternActive = false;
  if (reach && !quest.lit[reach.index]) {
    if (!quest.started) {
      game.prompt = { key: '', text: 'The lantern is cold. Ask Keeper Orla about it first.', hold: null, plain: true };
    } else {
      lanternActive = true;
      const name = reach.lantern.name;
      game.prompt = { key: 'E', text: `Hold to light ${name}`, hold: quest.holdIndex === reach.index ? quest.holdProgress : 0 };
      if (controls.interactHeld) {
        if (quest.holdIndex !== reach.index) {
          quest.holdIndex = reach.index;
          quest.holdProgress = 0;
        }
        quest.holdProgress = Math.min(1, quest.holdProgress + dt / HOLD_SECONDS);
        if (game.particles.rng() < dt * 7) spawnSparkle(game.particles, reach.lantern.x, reach.lantern.y - 36, '#ffb23a');
        if (quest.holdProgress >= 1) completeLanternLighting(game, reach.index);
      } else {
        quest.holdProgress = Math.max(0, quest.holdProgress - dt * 1.8);
        if (quest.holdProgress === 0) quest.holdIndex = -1;
      }
    }
  } else {
    quest.holdProgress = Math.max(0, quest.holdProgress - dt * 3);
    if (quest.holdProgress === 0) quest.holdIndex = -1;
  }
  if (lanternActive) return;

  if (game.rider) {
    const v = game.rider;
    game.prompt = { key: 'E', text: v.kind === 'scooter' ? 'Dismount' : 'Step ashore', hold: null };
    if (controls.interactPressed) tryDismount(game);
    return;
  }

  const npc = findTalkableNpc(p.x, p.y);
  const vehicle = findUsableVehicle(game.vehicles, p.x, p.y);
  const npcDist = npc ? Math.hypot(npc.x - p.x, npc.y - p.y) : Infinity;
  const vehicleDist = vehicle ? Math.hypot(vehicle.x - p.x, vehicle.y - p.y) : Infinity;
  if (npc && npcDist <= vehicleDist) {
    game.prompt = { key: 'E', text: `Talk to ${npc.name}`, hold: null };
    if (controls.interactPressed) {
      const first = npc.id === 'keeper' && !quest.started;
      startDialogue(game.dialogue, npc, quest, first ? () => onQuestStarted(game) : null);
      game.events.push({ type: 'talk' });
    }
  } else if (vehicle) {
    game.prompt = { key: 'E', text: `${vehicleLabel(vehicle)} the ${vehicle.kind === 'scooter' ? 'teal scooter' : 'rowboat'}`, hold: null };
    if (controls.interactPressed) boardVehicle(game, vehicle);
  } else if (!game.prompt && reach && quest.lit[reach.index]) {
    game.prompt = { key: '', text: `${reach.lantern.name} burns bright`, hold: null, plain: true };
  }
}

function onQuestStarted(game) {
  beginQuest(game.quest);
  addToast(game, 'Quest: Light the seven Lanterns of the Coast', 'quest', 5);
  game.events.push({ type: 'click' });
}

function boardVehicle(game, vehicle) {
  vehicle.rider = true;
  vehicle.speed = 0;
  game.rider = vehicle;
  const p = game.player;
  p.x = vehicle.x;
  p.y = vehicle.y;
  p.vx = 0;
  p.vy = 0;
  game.events.push({ type: 'mount' });
}

function tryDismount(game) {
  const v = game.rider;
  const landing = v.kind === 'scooter' ? findScooterLanding(game.world.physics, v) : findDryLanding(game.world.physics, v.x, v.y);
  if (!landing) {
    addToast(game, 'No safe shore close enough to step out.', 'info', 2.6);
    return;
  }
  v.rider = false;
  v.speed = 0;
  v.lean = 0;
  game.rider = null;
  game.player.x = landing.x;
  game.player.y = landing.y;
  game.player.vx = 0;
  game.player.vy = 0;
  game.events.push({ type: 'dismount' });
}

function completeLanternLighting(game, index) {
  const lantern = LANTERNS[index];
  const finished = lightLantern(game.quest, index);
  spawnFlameBurst(game.particles, lantern.x, lantern.y - 40);
  game.events.push({ type: 'bell', index });
  addToast(game, `${lantern.name}: lantern lit  (${litCount(game.quest)}/7)`, 'lit', 4.6);
  if (finished) beginFestival(game);
}

function updatePages(game) {
  const page = collectNearbyPage(game.quest, game.player.x, game.player.y);
  if (!page) return;
  spawnSparkle(game.particles, page.x, page.y - 8);
  game.events.push({ type: 'page' });
  addToast(game, `Atlas Page ${game.quest.pagesFound.size}/12 · ${page.title}: ${page.lore}`, 'page', 6.5);
}

function updateRegionBanner(game, dt) {
  const name = regionNameAt(game.player.x, game.player.y);
  const region = game.region;
  if (name === region.name) {
    region.pending = '';
    region.dwell = 0;
    return;
  }
  if (name !== region.pending) {
    region.pending = name;
    region.dwell = 0;
  }
  region.dwell += dt;
  if (region.dwell > 0.6 || region.name === '') {
    region.name = name;
    region.pending = '';
    showBanner(game, name);
  }
}

// ---------------------------------------------------------------- festival

function beginFestival(game) {
  const festival = game.festival;
  festival.active = true;
  festival.time = 0;
  game.events.push({ type: 'festival' });
  addToast(game, 'All seven lanterns are lit!', 'lit', 5);
  populateFestivalCrowd(game);
}

/** A crowd at the harbor plaza with lanterns: used by the real finale and the festival screenshot. */
export function populateFestivalCrowd(game) {
  const rng = game.particles.rng;
  const crowd = [];
  const lights = [];
  for (let i = 0; i < 22; i++) {
    const a = rng() * Math.PI * 2;
    const d = 70 + Math.sqrt(rng()) * 190;
    const person = {
      x: 1150 + Math.cos(a) * d * 1.25, y: 2490 + Math.sin(a) * d * 0.8, look: { ...CROWD_LOOKS[i % CROWD_LOOKS.length], pants: '#3b3a52', skin: i % 3 === 0 ? '#c68a5e' : i % 3 === 1 ? '#f2c8a0' : '#8d5a3b', scarf: i % 4 === 0, satchel: i % 5 === 0 },
      phase: rng() * 6.28, facing: Math.PI / 2 + (rng() - 0.5) * 1.2, lantern: i % 2 === 0,
    };
    crowd.push(person);
    if (person.lantern) lights.push({ x: person.x + 10, y: person.y - 28 });
  }
  game.festival.crowd = crowd;
  game.festival.crowdLights = lights;
}

function stepFestival(game, dt) {
  const festival = game.festival;
  festival.time += dt;
  festival.rocketTimer -= dt;
  const rng = game.particles.rng;
  if (festival.rocketTimer <= 0) {
    festival.rocketTimer = 0.45 + rng() * 0.7;
    const colors = ['#ffd36a', '#ff7a59', '#6fd6d8', '#ff8fb3', '#b79bff', '#9df29c'];
    spawnRocket(game.particles, 900 + rng() * 520, 2520 + rng() * 80, 380 + rng() * 220, colors[Math.floor(rng() * colors.length)]);
  }
  spawnConfetti(game.particles, 1150, 2400);
  // the festival happens at night: skip quickly through the evening
  if (nightFactor(game.daylight.hour) < 0.95) game.daylight.hour = (game.daylight.hour + dt * 1.6) % 24;
}

// ---------------------------------------------------------------- helpers for others

/** How close the sea is, 0..1, for the ambience mix. */
export function seaProximity(x, y) {
  return clamp(1 + seaDepthAt(x, y) / 700, 0, 1);
}

/** The landmark whose name should float near the courier, within label range; or null. */
export function nearbyLandmark(x, y) {
  let best = null;
  let bestDist = 430;
  for (const landmark of LANDMARKS) {
    const d = Math.hypot(landmark.x - x, landmark.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = { landmark, dist: d };
    }
  }
  return best;
}
